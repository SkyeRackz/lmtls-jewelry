import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSpeechMotion } from '../src/speechMotion.js';

test('mouth motion follows boundaries and stops immediately on interruption', () => {
  const motion = createSpeechMotion();
  motion.start(100); assert.equal(motion.sample(100), 0);
  motion.boundary(100); assert.ok(motion.sample(190) > 0);
  motion.boundary(350); motion.stop(); assert.equal(motion.sample(400), 0);
  motion.boundary(450); assert.equal(motion.sample(500), 0);
  motion.start(550); assert.equal(motion.sample(550), 0);
});

test('voices without timing events articulate only during active playback', () => {
  const motion = createSpeechMotion();
  assert.equal(motion.sample(1000), 0);
  motion.start(1000);
  const samples = Array.from({ length: 120 }, (_, i) => motion.sample(1000 + i * 1000 / 60));
  assert.ok(samples.some(value => value > 0.05));
  assert.ok(samples.some(value => value === 0));
  assert.ok(samples.every(value => value >= 0 && value <= 0.085));
  motion.stop();
  assert.equal(motion.sample(3100), 0);
});
