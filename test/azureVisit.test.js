import { test } from 'node:test';
import assert from 'node:assert/strict';
import { claimGreeting, saveVisit, greeting, localIntent } from '../src/azureVisit.js';
import { assignVoices } from '../src/voices.js';
import { consultants, zones } from '../shared/catalog.js';

test('visit greeting is claimed once across rerenders and controllers', () => {
  const data = new Map(); const storage = { getItem: k => data.get(k), setItem: (k, v) => data.set(k, v) };
  saveVisit(storage, { service: 'quiet' }); assert.equal(claimGreeting(storage), true); assert.equal(claimGreeting(storage), false);
  assert.match(greeting('en', true), /give you some space/); assert.match(greeting('ar', false), /مرحباً/);
});
test('local actions resolve only verified scene and product context', () => {
  assert.deepEqual(localIntent('Can I try it on?', { id: 'queen-2kt' }, zones), { type: 'tryon', productId: 'queen-2kt' });
  assert.equal(localIntent('Can I try it on?', null, zones), null);
  assert.equal(localIntent('show me the rings', null, zones).zone, 'rings');
  assert.equal(localIntent('I want a real person', null, zones).type, 'human');
});
test('Samantha has priority over alphabetically earlier fallback voices', () => {
  const voices = [{ name: 'Karen', voiceURI: 'a', lang: 'en-AU' }, { name: 'Samantha', voiceURI: 'z', lang: 'en-US' }];
  assert.equal(assignVoices(voices, 'en', consultants).azure.name, 'Samantha');
});
