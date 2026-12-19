import { createHash, randomBytes, randomUUID, randomInt } from 'node:crypto';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { Chess } from 'chess.js';
import { installMemberAccounts, tierRank } from './memberAccounts.js';

const hash = value => createHash('sha256').update(value).digest('hex');
const gameType = z.enum(['chess', 'memory', 'quiz']);
const offerSchema = z.object({ title: z.string().trim().min(3).max(100), terms: z.string().trim().min(10).max(1500), game: z.enum(['member', 'chess', 'memory', 'quiz']), threshold: z.number().int().min(0).max(100), active: z.boolean(), expires: z.string().datetime() }).strict();
const questions = [
  { question: 'Which gemstone is rated 10 on the Mohs hardness scale?', options: ['Emerald', 'Diamond', 'Sapphire'], answer: 1 },
  { question: 'What does a gemstone carat measure?', options: ['Weight', 'Diameter', 'Color'], answer: 0 },
  { question: 'Which metal is naturally white?', options: ['Copper', 'Yellow gold', 'Platinum'], answer: 2 },
  { question: 'What is a solitaire setting?', options: ['A single featured stone', 'A chain clasp', 'A metal finish'], answer: 0 },
  { question: 'Can an uncalibrated hand photograph establish exact ring size?', options: ['Yes', 'No', 'Only in daylight'], answer: 1 },
];
const shuffle = values => { for (let i = values.length - 1; i > 0; i--) { const j = randomInt(i + 1); [values[i], values[j]] = [values[j], values[i]]; } return values; };
const paymentLink = value => { try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password ? url.href : null; } catch { return null; } };

export function installMembers(app, store, session, admin) {
  const db = store.db;
  db.exec(`
    CREATE TABLE IF NOT EXISTS member_passes (id TEXT PRIMARY KEY, hash TEXT NOT NULL UNIQUE, label TEXT NOT NULL, session TEXT UNIQUE, active INTEGER NOT NULL DEFAULT 1, created TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS member_offers (id TEXT PRIMARY KEY, body TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS member_games (id TEXT PRIMARY KEY, member TEXT NOT NULL, type TEXT NOT NULL, body TEXT NOT NULL, created INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS member_rewards (id TEXT PRIMARY KEY, member TEXT NOT NULL, offer TEXT NOT NULL, body TEXT NOT NULL, created TEXT NOT NULL, redeemed TEXT, UNIQUE(member,offer));
  `);
  const accounts = installMemberAccounts(app, db, admin);
  const memberFor = req => {
    const account = accounts.accountFor(req);
    if (account) return account.access ? account : null;
    const pass = db.prepare('SELECT id,label FROM member_passes WHERE session=? AND active=1').get(req.session);
    return pass ? { ...pass, tier: 'basic', legacyPass: true } : null;
  };
  const member = (req, res, next) => { req.member = memberFor(req); if (!req.member) return res.status(403).json({ error: 'Sign in with an active membership to continue.' }); next(); };
  const offers = () => db.prepare('SELECT id,body FROM member_offers').all().map(r => ({ id: r.id, ...JSON.parse(r.body) }));
  const activeOffers = () => offers().filter(o => o.active && Date.parse(o.expires) > Date.now());
  const eligibleOffers = id => activeOffers().filter(o => tierRank(accounts.tierFor(id)) >= tierRank(o.minimumTier));
  const rewards = id => db.prepare('SELECT id,body,created,redeemed FROM member_rewards WHERE member=? ORDER BY created DESC').all(id).map(r => ({ ...r, offer: JSON.parse(r.body), body: undefined }));
  const award = (id, type, score) => {
    for (const offer of eligibleOffers(id).filter(o => o.game === type && score >= o.threshold)) {
      db.prepare('INSERT OR IGNORE INTO member_rewards(id,member,offer,body,created) VALUES (?,?,?,?,?)').run(randomUUID(), id, offer.id, JSON.stringify(offer), new Date().toISOString());
    }
  };
  const view = (row, data) => {
    const base = { id: row.id, type: row.type, done: data.done, score: data.score || 0 };
    if (row.type === 'chess') return { ...base, fen: data.fen, moves: data.moves, result: data.result };
    if (row.type === 'memory') return { ...base, cards: data.deck.map((v, i) => data.matched.includes(i) || data.shown.includes(i) ? v : null), matched: data.matched, attempts: data.attempts };
    const q = questions[data.order[data.index]];
    return { ...base, index: data.index, total: data.order.length, question: q && !data.done ? { question: q.question, options: q.options } : null, feedback: data.feedback };
  };
  app.get('/api/member', session, (req, res) => {
    const found = memberFor(req);
    if (found) award(found.id, 'member', 0);
    res.json({ account: accounts.accountFor(req), tiers: accounts.tiers().filter(t=>t.active), member: found || null, offers: found ? eligibleOffers(found.id) : [], rewards: found ? rewards(found.id) : [], payments: found ? { tip: paymentLink(process.env.MEMBER_TIP_URL), coffee: paymentLink(process.env.MEMBER_COFFEE_URL) } : {} });
  });
  app.post('/api/member/activate', session, rateLimit({ windowMs: 60000, limit: 8 }), (req, res) => {
    const { code } = z.object({ code: z.string().trim().min(16).max(120) }).parse(req.body);
    const pass = db.prepare('SELECT * FROM member_passes WHERE hash=? AND active=1').get(hash(code));
    if (!pass || pass.session && pass.session !== req.session) return res.status(403).json({ error: 'That pass is invalid, revoked, or already linked to another browser.' });
    const existing = memberFor(req);
    if (existing && existing.id !== pass.id) return res.status(409).json({ error: 'This browser already has an active membership.' });
    db.prepare('UPDATE member_passes SET session=NULL WHERE session=? AND active=0').run(req.session);
    db.prepare('UPDATE member_passes SET session=? WHERE id=?').run(req.session, pass.id);
    award(pass.id, 'member', 0); res.json({ activated: true });
  });
  app.get('/api/member/games', session, member, (req, res) => res.json(db.prepare('SELECT * FROM member_games WHERE member=? ORDER BY created DESC LIMIT 3').all(req.member.id).map(row => view(row, JSON.parse(row.body)))));
  app.post('/api/member/games', session, member, rateLimit({ windowMs: 60000, limit: 15 }), (req, res) => {
    const { type } = z.object({ type: gameType }).parse(req.body);
    const existing = db.prepare('SELECT * FROM member_games WHERE member=? AND type=? ORDER BY created DESC LIMIT 1').get(req.member.id, type);
    if (existing && !JSON.parse(existing.body).done) return res.json(view(existing, JSON.parse(existing.body)));
    const data = type === 'chess' ? { fen: new Chess().fen(), moves: [], done: false } : type === 'memory' ? { deck: shuffle([0,1,2,3,4,5,0,1,2,3,4,5]), matched: [], shown: [], attempts: 0, done: false } : { order: shuffle([0,1,2,3,4]), index: 0, score: 0, done: false };
    db.prepare('DELETE FROM member_games WHERE member=? AND type=?').run(req.member.id, type);
    const row = { id: randomUUID(), type };
    db.prepare('INSERT INTO member_games VALUES (?,?,?,?,?)').run(row.id, req.member.id, type, JSON.stringify(data), Date.now());
    res.status(201).json(view(row, data));
  });
  app.post('/api/member/games/:id/move', session, member, rateLimit({ windowMs: 60000, limit: 120 }), (req, res) => {
    const row = db.prepare('SELECT * FROM member_games WHERE id=? AND member=?').get(req.params.id, req.member.id);
    if (!row) return res.status(404).json({ error: 'Game not found.' });
    const data = JSON.parse(row.body);
    if (data.done) return res.status(409).json({ error: 'This game is finished. Start a new game.' });
    if (row.type === 'chess') {
      const move = z.object({ from: z.string().regex(/^[a-h][1-8]$/), to: z.string().regex(/^[a-h][1-8]$/), promotion: z.enum(['q','r','b','n']).default('q') }).strict().parse(req.body);
      const chess = new Chess(); for (const san of data.moves) chess.move(san);
      try { chess.move(move); } catch { return res.status(400).json({ error: 'That is not a legal chess move.' }); }
      if (!chess.isGameOver()) {
        const moves = chess.moves({ verbose: true });
        const captures = moves.filter(m => m.captured);
        const pool = captures.length ? captures : moves;
        const selected = pool[randomInt(pool.length)]; chess.move({ from: selected.from, to: selected.to, promotion: selected.promotion });
      }
      data.fen = chess.fen(); data.moves = chess.history(); data.done = chess.isGameOver();
      data.score = data.moves.length >= 20 ? 20 : 0;
      if (data.done) { data.result = chess.isCheckmate() ? chess.turn() === 'b' ? 'You won by checkmate' : 'The boutique opponent won' : 'Draw'; data.score = chess.isCheckmate() && chess.turn() === 'b' ? 100 : chess.isDraw() ? 50 : data.score; }
    } else if (row.type === 'memory') {
      const { card } = z.object({ card: z.number().int().min(0).max(11) }).strict().parse(req.body);
      if (data.shown.length === 2) data.shown = [];
      if (data.matched.includes(card) || data.shown.includes(card)) return res.status(400).json({ error: 'Choose a face-down card.' });
      data.shown.push(card);
      if (data.shown.length === 2) { data.attempts++; if (data.deck[data.shown[0]] === data.deck[data.shown[1]]) data.matched.push(...data.shown); }
      data.done = data.matched.length === 12; data.score = data.done ? Math.max(10, 100 - Math.max(0, data.attempts - 6) * 5) : 0;
    } else {
      const { answer } = z.object({ answer: z.number().int().min(0).max(2) }).strict().parse(req.body);
      const correct = answer === questions[data.order[data.index]].answer;
      if (correct) data.score += 20;
      data.feedback = correct ? 'Correct.' : 'Not quite. Keep learning!'; data.index++; data.done = data.index === data.order.length;
    }
    db.prepare('UPDATE member_games SET body=? WHERE id=?').run(JSON.stringify(data), row.id);
    if (data.done || row.type === 'chess' && data.score >= 20) award(req.member.id, row.type, data.score);
    res.json({ ...view(row, data), rewards: rewards(req.member.id) });
  });
  app.get('/api/admin/members', admin, (req, res) => res.json({ passes: db.prepare('SELECT id,label,active,created,session IS NOT NULL AS claimed FROM member_passes ORDER BY created DESC').all(), offers: offers(), rewards: db.prepare('SELECT id,member,body,created,redeemed FROM member_rewards ORDER BY created DESC LIMIT 200').all().map(r => ({ ...r, offer: JSON.parse(r.body), body: undefined })) }));
  app.post('/api/admin/members/passes', admin, (req, res) => {
    const { label } = z.object({ label: z.string().trim().min(2).max(100) }).parse(req.body);
    const id = randomUUID(), code = randomBytes(24).toString('base64url');
    db.prepare('INSERT INTO member_passes(id,hash,label,created) VALUES (?,?,?,?)').run(id, hash(code), label, new Date().toISOString());
    res.status(201).json({ id, code, label });
  });
  app.patch('/api/admin/members/passes/:id', admin, (req, res) => {
    const { active } = z.object({ active: z.boolean() }).parse(req.body);
    const result = db.prepare('UPDATE member_passes SET active=? WHERE id=?').run(Number(active), req.params.id);
    res.status(result.changes ? 200 : 404).json({ saved: !!result.changes });
  });
  app.post('/api/admin/members/offers', admin, (req, res) => {
    const offer = offerSchema.extend({ minimumTier: z.enum(['basic','gold','platinum']).default('basic') }).parse(req.body); const id = randomUUID();
    if (Date.parse(offer.expires) <= Date.now()) return res.status(400).json({ error: 'Choose a future expiration.' });
    if (offer.game === 'member' && offer.threshold !== 0) return res.status(400).json({ error: 'Member offers must use a zero threshold.' });
    db.prepare('INSERT INTO member_offers VALUES (?,?)').run(id, JSON.stringify(offer)); res.status(201).json({ id, ...offer });
  });
  app.patch('/api/admin/members/offers/:id', admin, (req, res) => {
    const { active } = z.object({ active: z.boolean() }).parse(req.body);
    const offer = offers().find(o => o.id === req.params.id);
    if (!offer) return res.status(404).json({ error: 'Special not found.' });
    db.prepare('UPDATE member_offers SET body=? WHERE id=?').run(JSON.stringify({ ...offer, active }), offer.id); res.json({ saved: true });
  });
  app.post('/api/admin/members/rewards/:id/redeem', admin, (req, res) => {
    const reward = db.prepare('SELECT * FROM member_rewards WHERE id=?').get(req.params.id);
    if (!reward || reward.redeemed || !accounts.accessFor(reward.member) || !eligibleOffers(reward.member).some(o => o.id === reward.offer)) return res.status(409).json({ error: 'Reward is missing, expired, disabled, already redeemed, or requires an active qualifying membership.' });
    db.prepare('UPDATE member_rewards SET redeemed=? WHERE id=?').run(new Date().toISOString(), req.params.id); res.json({ redeemed: true });
  });
}
