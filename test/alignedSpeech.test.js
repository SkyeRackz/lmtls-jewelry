import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAlignedSpeech } from '../src/alignedSpeech.js';

test('aligned playback follows audio clock and cancellation releases audio and URLs', async () => {
  const original = { fetch: globalThis.fetch, Audio: globalThis.Audio, raf: globalThis.requestAnimationFrame, cancel: globalThis.cancelAnimationFrame, create: URL.createObjectURL, revoke: URL.revokeObjectURL };
  let audio, frame, revoked = 0, starts = 0, ends = 0, failPlayback = false;
  const samples = [];
  try {
    globalThis.fetch = async () => ({ ok: true, json: async () => ({ audio: btoa('audio'), mime: 'audio/wav', cues: [{ start: 0, end: 0.2, value: 'A' }, { start: 0.2, end: 0.4, value: 'D' }] }) });
    globalThis.Audio = class { constructor() { audio = this; this.currentTime = 0; } async play() { if (failPlayback) { this.onerror(); throw new Error('Playback failed'); } } pause() { this.paused = true; } load() {} removeAttribute() {} };
    globalThis.requestAnimationFrame = callback => { frame = callback; return 1; };
    globalThis.cancelAnimationFrame = () => { frame = null; };
    URL.createObjectURL = () => 'blob:test'; URL.revokeObjectURL = () => revoked++;
    const speech = createAlignedSpeech();
    await speech.speak({}, { start: () => starts++, end: () => ends++, sample: v => samples.push(v), fallback: () => assert.fail('unexpected fallback') });
    assert.equal(starts, 1); assert.equal(samples.at(-1), 'A');
    audio.currentTime = 0.25; frame(); assert.equal(samples.at(-1), 'D');
    speech.stop(); assert.equal(audio.paused, true); assert.equal(frame, null); assert.equal(revoked, 1); assert.equal(ends, 0);
    failPlayback = true; let fallbacks = 0;
    await speech.speak({}, { start: () => assert.fail('failed audio started'), end() {}, sample() {}, fallback: () => fallbacks++ });
    assert.equal(fallbacks, 1, 'error event and rejected play promise must not queue duplicate browser speech');
  } finally {
    globalThis.fetch = original.fetch; globalThis.Audio = original.Audio; globalThis.requestAnimationFrame = original.raf; globalThis.cancelAnimationFrame = original.cancel; URL.createObjectURL = original.create; URL.revokeObjectURL = original.revoke;
  }
});
