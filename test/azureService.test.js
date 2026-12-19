import { test } from 'node:test';
import assert from 'node:assert/strict';
import { guidedReply } from '../server/consultant.js';
import { iceCollection } from '../shared/iceCollection.js';
import { consultants } from '../shared/catalog.js';

test('Azure is the sole clerk and answers original-design questions without inventing a price', () => {
  assert.equal(consultants.length, 1);
  assert.equal(consultants[0].name, 'Azure Rossi');
  const reply = guidedReply('Can I try Queen 2 kt?', 'en', iceCollection);
  assert.deepEqual(reply.productIds, ['queen-2kt']);
  assert.match(reply.text, /owner quote/);
  assert.match(reply.text, /Try on with your consultant/);
  assert.equal(reply.action, 'rings');
});
test('Azure offers tour and fitting guidance in guided mode', () => {
  assert.equal(guidedReply('Show me around', 'en', iceCollection).action, 'featured');
  assert.match(guidedReply('Can I try it?', 'en', iceCollection).text, /Which piece/);
});
