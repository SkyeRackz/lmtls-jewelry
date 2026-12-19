import * as THREE from 'three';

// A pole-controlled elbow keeps relaxed reaches from flaring sideways.
export function solveRelaxedArm(upper, lower, hand, target, pole) {
  if (!upper || !lower || !hand) return null;
  upper.updateWorldMatrix(true, true);
  const shoulder = upper.getWorldPosition(new THREE.Vector3());
  const elbow = lower.getWorldPosition(new THREE.Vector3());
  const wrist = hand.getWorldPosition(new THREE.Vector3());
  const a = shoulder.distanceTo(elbow), b = elbow.distanceTo(wrist);
  if (a < 1e-6 || b < 1e-6) return null;
  const axis = target.clone().sub(shoulder);
  if (axis.lengthSq() < 1e-12) return null;
  const distance = THREE.MathUtils.clamp(axis.length(), Math.abs(a - b) + 1e-5, a + b - 1e-5);
  axis.normalize();
  const bend = pole.clone().addScaledVector(axis, -pole.dot(axis));
  if (bend.lengthSq() < 1e-10) return null;
  bend.normalize();
  const along = (a * a - b * b + distance * distance) / (2 * distance);
  const elbowTarget = shoulder.clone().addScaledVector(axis, along).addScaledVector(bend, Math.sqrt(Math.max(0, a * a - along * along)));
  const wristTarget = shoulder.clone().addScaledVector(axis, distance);
  for (const [bone, child, goal] of [[upper, lower, elbowTarget], [lower, hand, wristTarget]]) {
    bone.updateWorldMatrix(true, true);
    const pivot = bone.getWorldPosition(new THREE.Vector3());
    const from = child.getWorldPosition(new THREE.Vector3()).sub(pivot).normalize();
    const to = goal.clone().sub(pivot).normalize();
    const world = bone.getWorldQuaternion(new THREE.Quaternion());
    const parentWorld = bone.parent.getWorldQuaternion(new THREE.Quaternion());
    bone.quaternion.copy(parentWorld.invert().multiply(new THREE.Quaternion().setFromUnitVectors(from, to)).multiply(world));
  }
  hand.updateWorldMatrix(true, false);
  return hand.getWorldPosition(new THREE.Vector3()).distanceTo(target);
}

// Small CCD corrections layered over the authored pose; does not change bone lengths.
export function solveArmContact(chain, hand, target, iterations = 4) {
  if (!hand || chain.some(bone => !bone)) return null;
  const pivot = new THREE.Vector3(), end = new THREE.Vector3();
  const from = new THREE.Vector3(), to = new THREE.Vector3();
  const axis = new THREE.Vector3(), world = new THREE.Quaternion();
  const delta = new THREE.Quaternion();
  for (let iteration = 0; iteration < iterations; iteration++) {
    for (const bone of chain) {
      bone.updateWorldMatrix(true, true);
      bone.getWorldPosition(pivot); hand.getWorldPosition(end);
      from.copy(end).sub(pivot); to.copy(target).sub(pivot);
      if (from.lengthSq() < 1e-12 || to.lengthSq() < 1e-12) continue;
      from.normalize(); to.normalize(); axis.crossVectors(from, to);
      if (axis.lengthSq() < 1e-12) continue;
      const angle = Math.min(0.12, Math.acos(THREE.MathUtils.clamp(from.dot(to), -1, 1)));
      bone.getWorldQuaternion(world);
      axis.normalize().applyQuaternion(world.invert());
      delta.setFromAxisAngle(axis, angle);
      bone.quaternion.multiply(delta).normalize();
      bone.updateWorldMatrix(false, true);
    }
  }
  hand.getWorldPosition(end);
  return end.distanceTo(target);
}
