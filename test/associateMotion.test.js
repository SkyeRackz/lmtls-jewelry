import test from 'node:test';
import assert from 'node:assert/strict';
import { associateMotion } from '../src/associateMotion.js';

test('an interrupted associate turns toward the customer even with a route remaining', () => {
  let yaw = Math.PI, speed = 1;
  for (let i = 0; i < 180; i++) ({ yaw, speed } = associateMotion({ yaw, speed, moveYaw: Math.PI, customerYaw: 0, distance: 10, canMove: false, dt: 1 / 60 }));
  assert.ok(Math.abs(yaw) < 0.05);
  assert.equal(speed, 0);
});

test('navigation accelerates smoothly and turns the short way across the angle boundary', () => {
  const result = associateMotion({ yaw: Math.PI - 0.1, moveYaw: -Math.PI + 0.1, customerYaw: 0, distance: 4, speed: 0, canMove: true, dt: 1 / 60 });
  assert.ok(result.speed > 0 && result.speed < 0.02);
  assert.ok(result.yaw > Math.PI - 0.1);
});
