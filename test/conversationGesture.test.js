import test from 'node:test';
import assert from 'node:assert/strict';
import { createConversationGesture } from '../src/conversationGesture.js';

test('speech gestures settle between phrases and stop on interruption', () => {
  const gesture = createConversationGesture();
  gesture.start(0);
  assert.equal(gesture.sample(750), 1);
  gesture.boundary(900);
  assert.equal(gesture.sample(1600), 0);
  gesture.boundary(3000);
  assert.equal(gesture.sample(3750), 1);
  gesture.stop();
  assert.equal(gesture.sample(3800), 0);
  gesture.boundary(6000);
  assert.equal(gesture.sample(6750), 0);
});

test('boundary-free speech gets spaced gestures rather than a permanently held arm', () => {
  const gesture = createConversationGesture(); gesture.start(0);
  assert.equal(gesture.sample(2000), 0);
  assert.equal(gesture.sample(4000), 0);
  assert.equal(gesture.sample(4750), 1);
  assert.equal(gesture.sample(5600), 0);
  gesture.stop(); assert.equal(gesture.sample(10000), 0);
});
