import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveContext } from '../server/azureContext.js';
import { seedProducts } from '../shared/catalog.js';
import { iceCollection } from '../shared/iceCollection.js';

test('variant and try-on follow the current verified product', () => {
  const first = resolveContext('Tell me about The Auréole', seedProducts);
  const second = resolveContext('the white gold one', seedProducts, first.context);
  assert.equal(second.context.variant, 'White gold');
  assert.equal(second.response.variant, 'White gold');
  const third = resolveContext('can I try it on', seedProducts, second.context);
  assert.deepEqual(third.response.productIds, ['aureole']);
  assert.match(third.response.text, /White gold/);
});
test('unknown variants and invalid client product IDs cannot fabricate catalog options', () => {
  const result = resolveContext('what about platinum?', iceCollection, { productId: 'queen-2kt' }, { productId: 'fake', variant: 'Free platinum' });
  assert.equal(result.context.productId, 'queen-2kt');
  assert.equal(result.response.action, 'bespoke');
  assert.notEqual(result.context.variant, 'Free platinum');
});
