import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { solveArmContact, solveRelaxedArm } from '../src/armContact.js';

test('contact corrections move the hand toward its target without stretching the arm', () => {
  const root = new THREE.Group(), upper = new THREE.Bone(), lower = new THREE.Bone(), hand = new THREE.Bone();
  root.add(upper); upper.add(lower); lower.add(hand);
  lower.position.y = 0.3; hand.position.y = 0.25;
  root.rotation.y = 0.7; root.position.set(2, 0, 1); root.updateMatrixWorld(true);
  const target = root.localToWorld(new THREE.Vector3(0.18, 0.45, 0.05));
  const initial = hand.getWorldPosition(new THREE.Vector3()).distanceTo(target);
  const remaining = solveArmContact([lower, upper], hand, target, 16);
  assert.ok(remaining < initial * 0.5);
  assert.equal(lower.position.y, 0.3); assert.equal(hand.position.y, 0.25);
  assert.ok(Number.isFinite(remaining));
});

test('missing rig joints fail without affecting the existing pose', () => {
  assert.equal(solveArmContact([null], null, new THREE.Vector3()), null);
});

test('relaxed elbow follows its pole with fixed limb lengths in a rotated, scaled rig', () => {
  const root = new THREE.Group(), upper = new THREE.Bone(), lower = new THREE.Bone(), hand = new THREE.Bone();
  root.add(upper); upper.add(lower); lower.add(hand);
  lower.position.y = -0.3; hand.position.y = -0.25;
  root.rotation.y = 0.8; root.scale.setScalar(0.8); root.position.set(2, 1, -3); root.updateMatrixWorld(true);
  const target = root.localToWorld(new THREE.Vector3(0.05, -0.43, 0.15));
  const pole = new THREE.Vector3(0, 0, -1).transformDirection(root.matrixWorld);
  const error = solveRelaxedArm(upper, lower, hand, target, pole);
  assert.ok(error < 1e-6);
  const elbow = root.worldToLocal(lower.getWorldPosition(new THREE.Vector3()));
  assert.ok(elbow.z < 0);
  assert.equal(lower.position.y, -0.3); assert.equal(hand.position.y, -0.25);
  assert.equal(solveRelaxedArm(null, lower, hand, target, pole), null);
});
