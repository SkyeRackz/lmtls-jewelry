import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../server/app.js';
import { createStore } from '../server/store.js';

test('member passes isolate access, validate game scores and redeem each reward once', async () => {
  const previous = process.env.ADMIN_TOKEN;
  process.env.ADMIN_TOKEN = 'test-members-owner-secret-123456';
  const store = createStore(':memory:');
  const server = createApp(store).listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}/api`;
  const call = async (path, body, cookie, owner = false, method) => {
    const response = await fetch(base + path, { method: method || (body ? 'POST' : 'GET'), headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}), ...(owner ? { Authorization: `Bearer ${process.env.ADMIN_TOKEN}` } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
    return { status: response.status, data: await response.json(), cookie: response.headers.get('set-cookie')?.split(';')[0] };
  };
  try {
    const guest = await call('/member'), other = await call('/member');
    assert.equal(guest.data.member, null);
    assert.deepEqual(guest.data.offers, []);
    assert.equal((await call('/member/games', { type: 'chess' }, guest.cookie)).status, 403);
    assert.equal((await call('/admin/members')).status, 401);
    const pass = await call('/admin/members/passes', { label: 'Test member' }, null, true);
    assert.equal(pass.status, 201);
    assert.equal((await call('/member/activate', { code: pass.data.code }, guest.cookie)).status, 200);
    assert.equal((await call('/member/activate', { code: pass.data.code }, other.cookie)).status, 403);
    const offer = { title: 'Member design special', terms: 'One design consultation, redeem with staff.', game: 'quiz', threshold: 100, active: true, expires: new Date(Date.now() + 86400000).toISOString() };
    const published = await call('/admin/members/offers', offer, null, true);
    assert.equal(published.status, 201);
    assert.equal((await call('/admin/members/offers', { ...offer, threshold: 101 }, null, true)).status, 400);
    const quiz = await call('/member/games', { type: 'quiz' }, guest.cookie);
    assert.equal(quiz.data.question.answer, undefined);
    assert.equal((await call(`/member/games/${quiz.data.id}/move`, { answer: 0 }, other.cookie)).status, 403);
    assert.equal((await call(`/member/games/${quiz.data.id}/move`, { answer: 0, score: 100 }, guest.cookie)).status, 400);
    const answers = { Diamond: true, Weight: true, Platinum: true, 'A single featured stone': true, No: true };
    let current = quiz.data;
    while (!current.done) {
      const answer = current.question.options.findIndex(value => answers[value]);
      const next = await call(`/member/games/${current.id}/move`, { answer }, guest.cookie);
      assert.equal(next.status, 200); current = next.data;
    }
    assert.equal(current.score, 100);
    assert.equal(current.rewards.length, 1);
    assert.equal((await call(`/member/games/${current.id}/move`, { answer: 0 }, guest.cookie)).status, 409);
    const reward = current.rewards[0];
    assert.equal((await call(`/admin/members/rewards/${reward.id}/redeem`, {}, null, true)).status, 200);
    assert.equal((await call(`/admin/members/rewards/${reward.id}/redeem`, {}, null, true)).status, 409);
    const chess = await call('/member/games', { type: 'chess' }, guest.cookie);
    assert.equal((await call(`/member/games/${chess.data.id}/move`, { from: 'e2', to: 'e5' }, guest.cookie)).status, 400);
    const moved = await call(`/member/games/${chess.data.id}/move`, { from: 'e2', to: 'e4' }, guest.cookie);
    assert.equal(moved.data.moves.length, 2);
    assert.equal(moved.data.score, 0);
    assert.equal((await call('/member/games', { type: 'chess' }, guest.cookie)).data.id, chess.data.id);
    const memory = await call('/member/games', { type: 'memory' }, guest.cookie);
    assert.ok(memory.data.cards.every(card => card === null));
    // Discover pairs through the public game view, without reading the hidden deck.
    const known = new Map();
    for (let card = 0; card < 12; card++) {
      const flipped = await call(`/member/games/${memory.data.id}/move`, { card }, guest.cookie);
      assert.equal(flipped.status, 200);
      const value = flipped.data.cards[card];
      known.set(value, [...(known.get(value) || []), card]);
      current = flipped.data;
    }
    for (const pair of known.values()) {
      if (current.matched.includes(pair[0])) continue;
      for (const card of pair) current = (await call(`/member/games/${memory.data.id}/move`, { card }, guest.cookie)).data;
    }
    assert.equal(current.done, true);
    assert.ok(current.score >= 10 && current.score <= 100);
    assert.equal((await call('/admin/members/passes/' + pass.data.id, { active: false }, null, true, 'PATCH')).status, 200);
    assert.equal((await call('/member', null, guest.cookie)).data.member, null);
    assert.equal((await call('/member/games', { type: 'quiz' }, guest.cookie)).status, 403);
    const brief = { name: 'Test Member', email: 'member@example.com', idea: 'An original gold ring with a delicate star setting.', metal: 'Gold', budget: 'Discuss', references: ['https://example.com/jewelry'], consent: true };
    assert.equal((await call('/bespoke', brief, guest.cookie)).status, 201);
    assert.deepEqual((await call('/bespoke', null, guest.cookie)).data[0].references, brief.references);
    assert.equal((await call('/bespoke', { ...brief, references: ['javascript:alert(1)'] }, guest.cookie)).status, 400);
  } finally {
    await new Promise(resolve => server.close(resolve)); store.db.close();
    if (previous === undefined) delete process.env.ADMIN_TOKEN; else process.env.ADMIN_TOKEN = previous;
  }
});
