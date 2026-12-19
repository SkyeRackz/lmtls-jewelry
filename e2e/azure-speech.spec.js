import { test, expect } from '@playwright/test';

test('real Samantha synthesis produces ordered audio cues and rejects unavailable voices', async ({ request }) => {
  test.setTimeout(60000);
  const capability = await (await request.get('/api/speech/capability')).json();
  test.skip(!capability.aligned, 'Local macOS voice and Rhubarb are not installed.');
  const response = await request.post('/api/speech', { data: { text: 'Welcome to Limitless Jewelry. I am Azure.', voice: 'Samantha', language: 'en', rate: 0.92 } });
  expect(response.ok()).toBeTruthy();
  const speech = await response.json();
  expect(speech.voice).toBe('Samantha'); expect(speech.duration).toBeGreaterThan(1);
  const wav = Buffer.from(speech.audio, 'base64'); expect(wav.subarray(0, 4).toString()).toBe('RIFF');
  expect(new Set(speech.cues.map(c => c.value)).size).toBeGreaterThan(3);
  speech.cues.forEach((cue, index) => { expect(cue.end).toBeGreaterThan(cue.start); if (index) expect(cue.start).toBeGreaterThanOrEqual(speech.cues[index - 1].end); });
  const invalid = await request.post('/api/speech', { data: { text: 'Test', voice: 'Not an installed voice', language: 'en' } });
  expect(invalid.status()).toBe(503);
});
