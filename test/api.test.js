import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../server/store.js';
import { createApp } from '../server/app.js';

let store, server, base;
before(async () => {
  delete process.env.OPENAI_API_KEY;
  process.env.ADMIN_TOKEN = 'test-only-owner-token-with-32-characters';
  store = createStore(':memory:');
  server = createApp(store).listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => { await new Promise(resolve => server.close(resolve)); store.db.close(); });
async function request(path, { cookie, token, ...options } = {}) {
  const res = await fetch(base + '/api' + path, { ...options, headers: { 'Content-Type': 'application/json', ...(cookie && { Cookie: cookie }), ...(token && { Authorization: `Bearer ${token}` }), ...options.headers } });
  return { status: res.status, cookie: res.headers.get('set-cookie')?.split(';')[0], body: await res.json() };
}
test('server prices cart, rejects unavailable variants and aggregate overselling', async () => {
  const { cookie } = await request('/cart');
  const item = { productId: 'aureole', variant: 'Yellow gold', quantity: 1, size: '7', price: 1 };
  const cart = await request('/cart', { cookie, method: 'PUT', body: JSON.stringify({ items: [item] }) });
  assert.equal(cart.status, 200); assert.equal(cart.body.subtotal, 680000);
  const persisted = await request('/cart', { cookie }); assert.equal(persisted.body.items.length, 1);
  const invalid = await request('/cart', { cookie, method: 'PUT', body: JSON.stringify({ items: [{ ...item, variant: 'Free platinum' }] }) }); assert.equal(invalid.status, 400);
  const oversold = await request('/cart', { cookie, method: 'PUT', body: JSON.stringify({ items: [{ ...item, quantity: 2 }, { ...item, variant: 'White gold', quantity: 2 }] }) }); assert.equal(oversold.status, 409);
  const stranger = await request('/cart'); assert.equal(stranger.body.items.length, 0);
});
test('payments fail closed without creating successful orders', async () => {
  const result = await request('/checkout', { method: 'POST', body: '{}' }); assert.equal(result.status, 503); assert.match(result.body.error, /No order/);
});

test('original Ice collection is in the ring case and requires a quote', async () => {
  const products = (await request('/products')).body;
  const originals = products.filter(p => p.assetUrl);
  assert.equal(originals.length, 5);
  assert.ok(originals.every(p => p.showcase === 'rings' && p.price === null && p.quoteOnly));
  const { cookie } = await request('/cart');
  const result = await request('/cart', { cookie, method: 'PUT', body: JSON.stringify({ items: [{ productId: 'queen-1kt', variant: 'Original gold appearance', quantity: 1 }] }) });
  assert.equal(result.status, 409);
  assert.match(result.body.error, /price on request/);
});
test('bespoke consent is required and briefs are scoped to the guest session', async () => {
  const { cookie } = await request('/cart');
  const brief = { name: 'Test Customer', email: 'test@example.com', idea: 'An original gold ring with an architectural setting.', metal: 'Yellow gold', budget: '5000', consent: false };
  assert.equal((await request('/bespoke', { cookie, method: 'POST', body: JSON.stringify(brief) })).status, 400);
  const result = await request('/bespoke', { cookie, method: 'POST', body: JSON.stringify({ ...brief, consent: true }) }); assert.equal(result.status, 201); assert.equal(result.body.feePaid, false);
  assert.equal((await request('/bespoke', { cookie })).body.length, 1);
  assert.equal((await request('/bespoke')).body.length, 0);
});
test('owner authorization protects modifications and unpublishing removes storefront products', async () => {
  const product = store.get('nocturne');
  assert.equal((await request('/admin/products')).status, 401);
  assert.equal((await request('/admin/products/nocturne', { method: 'PUT', body: JSON.stringify(product) })).status, 401);
  const result = await request('/admin/products/nocturne', { token: process.env.ADMIN_TOKEN, method: 'PUT', body: JSON.stringify({ ...product, published: false }) }); assert.equal(result.status, 200);
  assert.equal((await request('/products')).body.some(p => p.id === 'nocturne'), false);
  assert.equal(store.db.prepare('SELECT COUNT(*) AS n FROM audit').get().n, 1);
});
test('guided consultant uses actual records, supports Arabic and remembers session conversation', async () => {
  const { cookie } = await request('/cart');
  const result = await request('/consultant', { cookie, method: 'POST', body: JSON.stringify({ consultant: 'azure', message: 'خاتم', language: 'ar' }) });
  assert.equal(result.status, 200); assert.equal(result.body.mode, 'guided'); assert.ok(result.body.productIds.every(id => store.get(id))); assert.match(result.body.text, /[\u0600-\u06ff]/);
  assert.equal((await request('/conversation/azure', { cookie })).body.length, 2);
  assert.equal((await request('/conversation/azure')).body.length, 0);
  await request('/conversation/azure', { cookie, method: 'DELETE' }); assert.equal((await request('/conversation/azure', { cookie })).body.length, 0);
});
test('foreign origins cannot submit state changes', async () => {
  const result = await request('/cart', { method: 'PUT', headers: { Origin: 'https://unrelated.example' }, body: JSON.stringify({ items: [] }) }); assert.equal(result.status, 403);
});

test('local preview does not force asset requests onto unavailable HTTPS', async () => {
  const response = await fetch(base + '/api/health');
  assert.ok(!response.headers.get('content-security-policy').includes('upgrade-insecure-requests'));
  assert.equal(response.headers.get('strict-transport-security'), null);
  assert.match(response.headers.get('content-security-policy'), /connect-src 'self' blob:/);
});
