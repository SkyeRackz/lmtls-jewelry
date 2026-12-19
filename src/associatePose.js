import * as THREE from 'three';

export function gazeAngles(targetInParent, headInParent) {
  const delta = targetInParent.clone().sub(headInParent);
  return {
    yaw: THREE.MathUtils.clamp(Math.atan2(delta.x, delta.z), -0.4, 0.4),
    pitch: THREE.MathUtils.clamp(-Math.atan2(delta.y, Math.hypot(delta.x, delta.z)), -0.22, 0.22),
  };
}

export function handSupportedTray(left, right, parent) {
  const midpoint = left.clone().add(right).multiplyScalar(0.5);
  parent.worldToLocal(midpoint);
  // Remain level; hand-center offset is a reviewable approximation, not solved finger contact.
  midpoint.y += 0.025;
  return midpoint;
}
