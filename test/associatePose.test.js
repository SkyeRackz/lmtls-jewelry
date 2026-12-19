import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { gazeAngles, handSupportedTray } from '../src/associatePose.js';

test('gaze stays bounded and neutral for a customer straight ahead', () => {
  const head = new THREE.Vector3(0, 1.6, 0);
  const straight = gazeAngles(new THREE.Vector3(0, 1.6, 2), head);
  assert.equal(Math.abs(straight.pitch), 0); assert.equal(straight.yaw, 0);
  const extreme = gazeAngles(new THREE.Vector3(100, 50, 0.1), head);
  assert.ok(Math.abs(extreme.yaw) <= 0.4 && Math.abs(extreme.pitch) <= 0.22);
});
test('tray midpoint is transformed into the moving associate coordinate system', () => {
  const parent = new THREE.Group(); parent.position.set(5, 0, 8); parent.rotation.y = Math.PI / 2; parent.updateMatrixWorld(true);
  const left = parent.localToWorld(new THREE.Vector3(-0.2, 1.1, 0.4));
  const right = parent.localToWorld(new THREE.Vector3(0.2, 1.1, 0.4));
  const tray = handSupportedTray(left, right, parent);
  assert.ok(tray.distanceTo(new THREE.Vector3(0, 1.125, 0.4)) < 1e-8);
});
