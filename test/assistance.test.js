import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../server/store.js';
import { createApp } from '../server/app.js';

test('assistance requests require consent, isolate sessions and accept authenticated owner replies', async () => {
  const store = createStore(':memory:');
  const secret = 'test-only-assistance-owner-token-123'; process.env.ADMIN_TOKEN = secret;
  const server = createApp(store).listen(0, '127.0.0.1'); await new Promise(r => server.once('listening', r));
  const base = `http://127.0.0.1:${server.address().port}/api`;
  const call = async (path, options = {}) => { const response = await fetch(base + path, options); return { response, data: await response.json() }; };
  try {
    const session = await call('/assistance'); const cookie = session.response.headers.get('set-cookie').split(';')[0];
    const headers = { Cookie: cookie, 'Content-Type': 'application/json' };
    const body = { message: 'Please help with the Queen 2kt design', email: '', consent: false };
    assert.equal((await call('/assistance', { method: 'POST', headers, body: JSON.stringify(body) })).response.status, 400);
    const submission = { ...body, consent: true, productId: 'queen-2kt', requestKey: 'b3c51ec0-6c11-4f53-a203-35a01f4b278f' };
    const created = await call('/assistance', { method: 'POST', headers, body: JSON.stringify(submission) });
    assert.equal(created.response.status, 201);
    const duplicate = await call('/assistance', { method: 'POST', headers, body: JSON.stringify(submission) });
    assert.equal(duplicate.data.id, created.data.id);
    assert.equal(created.data.delivery.dashboard, 'delivered');
    assert.equal((await call('/assistance')).data.length, 0);
    assert.equal((await call('/admin/assistance')).response.status, 401);
    const ownerHeaders = { 'Content-Type': 'application/json', Authorization: `Bearer ${secret}` };
    assert.equal((await call(`/admin/assistance/${created.data.id}`, { method: 'PATCH', headers: ownerHeaders, body: JSON.stringify({ status: 'accepted' }) })).response.status, 200);
    assert.equal((await call('/assistance', { headers })).data[0].status, 'accepted');
    const reply = await call(`/admin/assistance/${created.data.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${secret}` }, body: JSON.stringify({ reply: 'I can help with your design question.', status: 'answered' }) });
    assert.equal(reply.response.status, 200);
    assert.equal((await call('/assistance', { headers })).data[0].reply, 'I can help with your design question.');
    assert.equal((await call(`/admin/assistance/${created.data.id}`, { method: 'PATCH', headers: ownerHeaders, body: JSON.stringify({ status: 'closed', reply: 'Resolved.' }) })).response.status, 200);
    assert.equal((await call(`/assistance/${created.data.id}`, { method: 'DELETE' })).response.status, 404);
    assert.equal((await call(`/assistance/${created.data.id}`, { method: 'DELETE', headers })).response.status, 200);
  } finally { await new Promise(r => server.close(r)); store.db.close(); delete process.env.ADMIN_TOKEN; }
});
