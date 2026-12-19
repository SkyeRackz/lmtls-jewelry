import { randomBytes, randomUUID, createHash, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';

const derive = promisify(scrypt);
const hash = value => createHash('sha256').update(value).digest('hex');
const tierId = z.enum(['basic', 'gold', 'platinum']);
export const tierRank = id => ({ basic: 0, gold: 1, platinum: 2 }[id] ?? 0);
const credentials = z.object({ email: z.string().trim().email().max(254).transform(v => v.toLowerCase()), password: z.string().min(12).max(128) });
const cookieName = 'lmtls_member';
const duration = 30 * 86400000;

export function installMemberAccounts(app, db, admin) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS member_accounts (id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, password TEXT NOT NULL, subscribed INTEGER NOT NULL, consent_at TEXT NOT NULL, tier TEXT NOT NULL DEFAULT 'basic', paid_until TEXT, created TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS member_logins (hash TEXT PRIMARY KEY, member TEXT NOT NULL REFERENCES member_accounts(id), expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS membership_tiers (id TEXT PRIMARY KEY, body TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS membership_payments (id TEXT PRIMARY KEY, member TEXT NOT NULL, tier TEXT NOT NULL, reference TEXT NOT NULL UNIQUE, expires TEXT NOT NULL, created TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS member_email_consents (id TEXT PRIMARY KEY, member TEXT NOT NULL, subscribed INTEGER NOT NULL, created TEXT NOT NULL);
  `);
  for (const [id, name] of [['basic', 'Basic'], ['gold', 'Gold'], ['platinum', 'Platinum']]) {
    db.prepare('INSERT OR IGNORE INTO membership_tiers VALUES (?,?)').run(id, JSON.stringify({ name, price: id === 'basic' ? 'Free' : '', benefits: id === 'basic' ? ['Private lounge access', 'Member games and eligible rewards', 'Basic member specials'] : [], active: id === 'basic', paymentUrl: '' }));
  }
  const tiers = () => db.prepare('SELECT * FROM membership_tiers').all().map(r => ({ ...JSON.parse(r.body), id: r.id })).sort((a,b) => tierRank(a.id)-tierRank(b.id));
  const effective = account => account.tier !== 'basic' && Date.parse(account.paid_until) > Date.now() ? account.tier : 'basic';
  const publicAccount = row => row && ({ id: row.id, label: row.email, email: row.email, subscribed: !!row.subscribed, tier: effective(row), paidUntil: row.paid_until, access: !!row.subscribed || effective(row) !== 'basic' });
  const token = req => req.headers.cookie?.split(';').map(s=>s.trim()).find(s=>s.startsWith(cookieName+'='))?.slice(cookieName.length+1);
  const accountFor = req => {
    const value = token(req);
    return value ? publicAccount(db.prepare('SELECT a.* FROM member_accounts a JOIN member_logins l ON l.member=a.id WHERE l.hash=? AND l.expires>?').get(hash(value), Date.now())) || null : null;
  };
  const options = { httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV === 'production', path: '/' };
  const login = (req, res, id) => {
    if (token(req)) db.prepare('DELETE FROM member_logins WHERE hash=?').run(hash(token(req)));
    db.prepare('DELETE FROM member_logins WHERE expires<=?').run(Date.now());
    const value = randomBytes(32).toString('base64url');
    db.prepare('INSERT INTO member_logins VALUES (?,?,?)').run(hash(value), id, Date.now()+duration);
    res.cookie(cookieName, value, { ...options, maxAge: duration });
  };
  const authLimit = rateLimit({ windowMs: 60000, limit: 10 });
  app.post('/api/member/signup', authLimit, async (req, res) => {
    const body = credentials.extend({ subscribed: z.literal(true) }).strict().parse(req.body);
    const salt = randomBytes(16).toString('hex');
    const key = await derive(body.password, salt, 64);
    const id = randomUUID(), now = new Date().toISOString();
    const result = db.prepare('INSERT OR IGNORE INTO member_accounts(id,email,password,subscribed,consent_at,created) VALUES (?,?,?,1,?,?)').run(id, body.email, salt+':'+key.toString('hex'), now, now);
    if (!result.changes) return res.status(409).json({ error: 'An account already exists for this email. Please sign in.' });
    db.prepare('INSERT INTO member_email_consents VALUES (?,?,1,?)').run(randomUUID(), id, now);
    login(req,res,id); res.status(201).json({ created: true });
  });
  app.post('/api/member/login', authLimit, async (req,res) => {
    const body = credentials.strict().parse(req.body);
    const row = db.prepare('SELECT * FROM member_accounts WHERE email=?').get(body.email);
    const [salt, stored] = (row?.password || 'invalid:'+ '0'.repeat(128)).split(':');
    const key = await derive(body.password, salt, 64);
    if (!row || !timingSafeEqual(key, Buffer.from(stored,'hex'))) return res.status(401).json({ error: 'Email or password is incorrect.' });
    login(req,res,row.id); res.json({ signedIn: true });
  });
  app.post('/api/member/logout', (req,res) => {
    if (token(req)) db.prepare('DELETE FROM member_logins WHERE hash=?').run(hash(token(req)));
    res.clearCookie(cookieName, options); res.json({ signedOut: true });
  });
  app.patch('/api/member/subscription', (req,res) => {
    const account = accountFor(req);
    if (!account) return res.status(401).json({ error: 'Please sign in.' });
    const { subscribed } = z.object({ subscribed: z.boolean() }).strict().parse(req.body);
    const now = new Date().toISOString();
    db.prepare('UPDATE member_accounts SET subscribed=?,consent_at=? WHERE id=?').run(Number(subscribed),now,account.id);
    db.prepare('INSERT INTO member_email_consents VALUES (?,?,?,?)').run(randomUUID(),account.id,Number(subscribed),now);
    res.json({ subscribed });
  });
  app.get('/api/admin/member-accounts', admin, (req,res) => res.json({ tiers: tiers(), accounts: db.prepare('SELECT * FROM member_accounts ORDER BY created DESC').all().map(r=>({...publicAccount(r), created:r.created, consentAt:r.consent_at})) }));
  app.put('/api/admin/membership-tiers/:id', admin, (req,res) => {
    const id = tierId.parse(req.params.id);
    const body = z.object({ name:z.string().trim().min(2).max(60), price:z.string().trim().max(100), benefits:z.array(z.string().trim().min(2).max(250)).max(12), active:z.boolean(), paymentUrl:z.union([z.literal(''), z.string().url().max(2000).refine(v=> { const u=new URL(v);return u.protocol==='https:'&&!u.username&&!u.password; })]) }).strict().parse(req.body);
    if (id==='basic') { body.price='Free'; body.active=true; body.paymentUrl=''; }
    if (id!=='basic' && body.active && (!body.price || !body.benefits.length)) return res.status(400).json({ error:'Set a price including billing interval and at least one benefit before publishing.' });
    db.prepare('UPDATE membership_tiers SET body=? WHERE id=?').run(JSON.stringify(body),id);res.json({ saved:true });
  });
  app.post('/api/admin/member-accounts/:id/paid-access', admin, (req,res) => {
    const body=z.object({ tier:z.enum(['gold','platinum']), expires:z.string().datetime(), paymentReference:z.string().trim().min(3).max(200), paymentVerified:z.literal(true) }).strict().parse(req.body);
    if (!db.prepare('SELECT id FROM member_accounts WHERE id=?').get(req.params.id)) return res.status(404).json({error:'Account not found.'});
    if (Date.parse(body.expires)<=Date.now() || !tiers().some(t=>t.id===body.tier&&t.active)) return res.status(400).json({error:'Choose a published tier and future expiry.'});
    const result=db.prepare('INSERT OR IGNORE INTO membership_payments VALUES (?,?,?,?,?,?)').run(randomUUID(),req.params.id,body.tier,body.paymentReference,body.expires,new Date().toISOString());
    if(!result.changes)return res.status(409).json({error:'That payment reference has already been used.'});
    db.prepare('UPDATE member_accounts SET tier=?,paid_until=? WHERE id=?').run(body.tier,body.expires,req.params.id);res.json({saved:true});
  });
  app.delete('/api/admin/member-accounts/:id/paid-access',admin,(req,res)=>{
    const result=db.prepare("UPDATE member_accounts SET tier='basic',paid_until=NULL WHERE id=?").run(req.params.id);
    res.status(result.changes?200:404).json({saved:!!result.changes});
  });
  const tierFor = id => { const row=db.prepare('SELECT * FROM member_accounts WHERE id=?').get(id); return row ? effective(row) : 'basic'; };
  const accessFor = id => { const row=db.prepare('SELECT * FROM member_accounts WHERE id=?').get(id); return row ? publicAccount(row).access : !!db.prepare('SELECT id FROM member_passes WHERE id=? AND active=1').get(id); };
  return { accountFor, tiers, tierFor, accessFor };
}
