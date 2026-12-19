import * as THREE from 'three';
import { scannedHand } from './scannedHand';

export function doorElbow(shoulder, wrist, bendDirection, upperLength = 0.35, lowerLength = 0.35) {
  const direction = wrist.clone().sub(shoulder);
  const distance = Math.max(direction.length(), 0.001);
  direction.normalize();
  if (distance >= upperLength + lowerLength) return shoulder.clone().addScaledVector(direction, upperLength);
  const along = (upperLength ** 2 - lowerLength ** 2 + distance ** 2) / (2 * distance);
  const bend = bendDirection.clone().addScaledVector(direction, -bendDirection.dot(direction));
  if (bend.lengthSq() < 1e-8) bend.set(1, 0, 0).addScaledVector(direction, -direction.x);
  if (bend.lengthSq() < 1e-8) bend.set(0, 0, 1).addScaledVector(direction, -direction.z);
  return shoulder.clone().addScaledVector(direction, along)
    .addScaledVector(bend.normalize(), Math.sqrt(Math.max(0, upperLength ** 2 - along ** 2)));
}

export function createDoorHand(scene) {
  const root = new THREE.Group(); root.visible = false; root.userData.firstPersonOnly = true; scene.add(root);
  const cloth = new THREE.MeshPhysicalMaterial({ color: '#181818', roughness: 0.86, sheen: 0.45, sheenColor: '#42403d', sheenRoughness: 0.8 });
  const hand = new THREE.Group(); root.add(hand);
  const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.066, 1, 20), cloth);
  const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.052, 1, 20), cloth);
  const elbowCover = new THREE.Mesh(new THREE.SphereGeometry(0.052, 20, 12), cloth);
  root.add(upper, forearm, elbowCover);
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.037, 0.039, 0.065, 24), cloth);
  root.add(cuff);
  for (const mesh of [upper, forearm, elbowCover, cuff]) { mesh.castShadow = true; mesh.receiveShadow = true; }
  let scan = null, previousGrip = 0, released = false;
  const releaseContact = new THREE.Vector3(), wristOffset = new THREE.Vector3(0, 0.065, -0.025);
  const releaseRotation = new THREE.Quaternion();
  const axis = new THREE.Vector3(0, 1, 0), delta = new THREE.Vector3();
  const restRotation = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.45, 0.15, -0.25));
  const graspRotation = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.08, -0.12, -0.08));
  const segment = (mesh, start, end) => {
    delta.copy(end).sub(start); mesh.position.copy(start).add(end).multiplyScalar(0.5);
    mesh.scale.y = delta.length(); mesh.quaternion.setFromUnitVectors(axis, delta.normalize());
  };
  return {
    setScan(source) {
      scan?.dispose(); scan = source ? scannedHand(source) : null;
      previousGrip = 0; released = false;
      if (scan) hand.add(scan.root);
    },
    hide() { root.visible = false; previousGrip = 0; released = false; },
    update(camera, contact, reach, grip, handleRotation = new THREE.Quaternion()) {
      root.visible = !!scan && reach > 0.015;
      const viewRotation = camera.getWorldQuaternion(new THREE.Quaternion());
      const shoulder = camera.localToWorld(new THREE.Vector3(0.23, -0.3, 0.02));
      const resting = camera.localToWorld(new THREE.Vector3(0.28, -0.58, -0.22));
      // Release in world space rather than chasing the opening door with the wrist.
      if (!released && previousGrip > 0.5 && grip < previousGrip) { released = true; releaseContact.copy(contact); releaseRotation.copy(handleRotation); }
      previousGrip = grip;
      const restingRotation = viewRotation.clone().multiply(restRotation);
      const heldRotation = (released ? releaseRotation : handleRotation).clone().multiply(graspRotation);
      hand.quaternion.copy(restingRotation).slerp(heldRotation, reach);
      const wristTarget = (released ? releaseContact : contact).clone().sub(wristOffset.clone().applyQuaternion(hand.quaternion));
      hand.position.copy(resting).lerp(wristTarget, reach);
      hand.position.add(new THREE.Vector3(0.035, -0.07, 0).applyQuaternion(viewRotation).multiplyScalar(Math.sin(reach * Math.PI)));
      delta.copy(hand.position).sub(shoulder).clampLength(0.12, 0.69);
      hand.position.copy(shoulder).add(delta);
      scan?.grip(grip, true);
      const bend = new THREE.Vector3(0.5, -1, 0.12).applyQuaternion(viewRotation);
      const elbow = doorElbow(shoulder, hand.position, bend);
      segment(upper, shoulder, elbow); segment(forearm, elbow, hand.position);
      cuff.position.copy(hand.position).lerp(elbow, 0.055); cuff.quaternion.copy(forearm.quaternion);
      elbowCover.position.copy(elbow);
    },
  };
}
