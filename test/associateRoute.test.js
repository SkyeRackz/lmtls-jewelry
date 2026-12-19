import { test } from 'node:test';
import assert from 'node:assert/strict';
import { associateRoute } from '../src/associateRoute.js';

test('associate routes around a case rather than moving through it', () => {
  const valid = (x, z) => Math.abs(x) < 4 && Math.abs(z) < 4 && !(Math.abs(x) < 0.9 && Math.abs(z) < 1.3);
  const route = associateRoute({ x: -2, z: 0 }, { x: 2, z: 0 }, valid);
  assert.ok(route.length > 0); assert.ok(route.every(p => valid(p.x, p.z)));
  assert.ok(route.some(p => Math.abs(p.z) >= 1.3));
  assert.ok(Math.hypot(route.at(-1).x - 2, route.at(-1).z) <= 0.41);
  const points = [{ x: -2, z: 0 }, ...route];
  for (let i = 1; i < points.length; i++) {
    for (let t = 0; t <= 1; t += 0.05) {
      assert.ok(valid(points[i - 1].x * (1 - t) + points[i].x * t, points[i - 1].z * (1 - t) + points[i].z * t), 'Simplified segments must not cut through a case');
    }
  }
});
test('unreachable destinations return no path', () => {
  assert.deepEqual(associateRoute({ x: 0, z: 0 }, { x: 4, z: 4 }, (x, z) => Math.abs(x) < 1 && Math.abs(z) < 1), []);
});
