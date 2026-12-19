import test from 'node:test';
import assert from 'node:assert/strict';
import { doorMotion, DOOR_ENTRY_DURATION } from '../src/doorMotion.js';

test('the door waits for a complete grip before opening', () => {
  for (let time = 0; time < 0.84; time += 0.01) assert.equal(doorMotion(time).open, 0);
  assert.equal(doorMotion(0.88).grip, 1);
  assert.equal(doorMotion(0.88).reach, 1);
});

test('the hand holds contact through the push and releases before the door clears', () => {
  for (let time = 0.88; time < 1.38; time += 0.01) {
    const pose = doorMotion(time);
    assert.equal(pose.reach, 1);
    assert.equal(pose.grip, 1);
    assert.ok(pose.open <= 0.28);
  }
  assert.equal(doorMotion(1.68).grip, 0);
  assert.equal(doorMotion(DOOR_ENTRY_DURATION).reach, 0);
  assert.equal(doorMotion(DOOR_ENTRY_DURATION).open, 1);
});

test('entrance motion is bounded and door movement is monotonic at varied frame steps', () => {
  for (const step of [1 / 120, 1 / 30, 0.1]) {
    let previous = 0;
    for (let t = 0; t <= 3; t += step) {
      const pose = doorMotion(t);
      for (const key of ['reach', 'grip', 'open']) assert.ok(pose[key] >= 0 && pose[key] <= 1);
      assert.ok(pose.open >= previous); previous = pose.open;
    }
  }
});
