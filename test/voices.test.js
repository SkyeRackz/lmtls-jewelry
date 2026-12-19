import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assignVoices } from '../src/voices.js';
import { consultants } from '../shared/catalog.js';
import { spokenBrand } from '../shared/brand.js';

test('all branded utterances expand LMTLS to Limitless', () => {
  assert.equal(spokenBrand('Welcome to LMTLS Jewelry. Explore LMTLS.'), 'Welcome to Limitless Jewelry. Explore Limitless.');
});
test('Azure voice choice is deterministic, respects overrides and rejects missing languages', () => {
  const voices = Array.from({ length: 6 }, (_, i) => ({ voiceURI: `voice-${i}`, name: `Voice ${i}`, lang: 'en-US' }));
  const assigned = assignVoices(voices, 'en', consultants);
  assert.equal(Object.keys(assigned).length, 1);
  assert.deepEqual(assigned, assignVoices([...voices].reverse(), 'en', consultants));
  const overridden = assignVoices(voices, 'en', consultants, { 'azure:en': 'voice-5' });
  assert.equal(overridden.azure.voiceURI, 'voice-5');
  assert.equal(assignVoices(voices, 'ar', consultants).azure, null);
});
