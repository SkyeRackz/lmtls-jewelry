import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { disposeScene } from './jewelry';

// Derive a hand from the already locally loaded scan; no vendor assets are uploaded.
export function scannedHand(source) {
  const rig = clone(source);
  rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0); rig.scale.setScalar(1);
  const meshes = [];
  let wrist, finger;
  rig.traverse(o => {
    if (o.isBone) { if (o.name === 'hand_r') wrist = o; if (o.name === 'middle_01_r') finger = o; }
    if (o.isMesh) meshes.push(o);
  });
  if (!wrist || !finger) return null;
  for (const mesh of meshes) {
    const geo = mesh.geometry;
    const weights = geo.getAttribute('skinWeight'), joints = geo.getAttribute('skinIndex');
    if (!mesh.isSkinnedMesh || !weights || !joints) { mesh.visible = false; continue; }
    const allowed = new Set(mesh.skeleton.bones.map((b, i) => /^(hand|thumb|index|middle|ring|pinky).*_r$/.test(b.name) ? i : -1));
    const accepted = vertex => {
      let total = 0;
      for (let k = 0; k < 4; k++) if (allowed.has(joints.getComponent(vertex, k))) total += weights.getComponent(vertex, k);
      return total > 0.35;
    };
    const indices = [], count = geo.index?.count || geo.getAttribute('position').count;
    for (let i = 0; i < count; i += 3) {
      const triangle = [0, 1, 2].map(k => geo.index ? geo.index.getX(i + k) : i + k);
      if (triangle.every(accepted)) indices.push(...triangle);
    }
    mesh.geometry = geo.clone(); mesh.geometry.setIndex(indices); mesh.geometry.clearGroups();
    // Preserve material assignments when the scan includes separate skin and nails.
    let outputStart = 0;
    for (const group of geo.groups.length ? geo.groups : [{ start: 0, count, materialIndex: 0 }]) {
      let kept = 0;
      for (let i = group.start; i < Math.min(count, group.start + group.count); i += 3) {
        if ([0, 1, 2].every(k => accepted(geo.index ? geo.index.getX(i + k) : i + k))) kept += 3;
      }
      if (kept) mesh.geometry.addGroup(outputStart, kept, group.materialIndex);
      outputStart += kept;
    }
    mesh.frustumCulled = false;
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(m => m.clone()) : mesh.material.clone();
    mesh.visible = indices.length > 0;
  }
  rig.updateMatrixWorld(true);
  const origin = wrist.getWorldPosition(new THREE.Vector3());
  const direction = finger.getWorldPosition(new THREE.Vector3()).sub(origin).normalize();
  const orient = new THREE.Quaternion().setFromUnitVectors(direction, new THREE.Vector3(0, 1, 0));
  const distance = finger.getWorldPosition(new THREE.Vector3()).distanceTo(origin);
  const scale = 0.075 / Math.max(distance, 0.001);
  const pivot = new THREE.Group(); pivot.quaternion.copy(orient); pivot.scale.setScalar(scale);
  rig.position.copy(origin).negate(); pivot.add(rig);
  const root = new THREE.Group(); root.add(pivot);
  const fingers = [];
  const restPositions = new Map();
  rig.traverse(o => { if (o.isBone) restPositions.set(o.name,o.position.clone()); });
  rig.traverse(o => {
    const match = o.isBone && o.name.match(/^(thumb|index|middle|ring|pinky)_0([123])_r$/);
    if (match) fingers.push({ bone: o, rest: o.quaternion.clone(), digit: match[1], joint: Number(match[2]) });
  });
  return {
    root,
    ringAnchor(selected = 'ring') {
      let bone; rig.traverse(o => { if (o.isBone && o.name === `${selected}_01_r`) bone = o; });
      root.updateWorldMatrix(true, true);
      return bone ? root.worldToLocal(bone.getWorldPosition(new THREE.Vector3())) : new THREE.Vector3(-0.02, 0.08, 0);
    },
    handLength() {
      let base, tip;
      rig.traverse(o => { if(o.isBone && o.name === 'hand_r') base=o; if(o.isBone && o.name === 'middle_end_r') tip=o; });
      root.updateWorldMatrix(true,true);
      return base && tip ? root.worldToLocal(base.getWorldPosition(new THREE.Vector3())).distanceTo(root.worldToLocal(tip.getWorldPosition(new THREE.Vector3()))) : null;
    },
    fingerAxis(selected = 'ring') {
      let base, next;
      rig.traverse(o => { if(o.isBone && o.name === `${selected}_01_r`) base=o; if(o.isBone && o.name === `${selected}_02_r`) next=o; });
      root.updateWorldMatrix(true,true);
      if(!base || !next) return new THREE.Vector3(0,1,0);
      const a=root.worldToLocal(base.getWorldPosition(new THREE.Vector3()));
      const b=root.worldToLocal(next.getWorldPosition(new THREE.Vector3()));
      return b.sub(a).normalize();
    },
    tint(color) { for (const mesh of meshes) if (mesh.isSkinnedMesh) for (const mat of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) mat.color.set(color); },
    personalize(ratios = {}) {
      const nominal = { thumb:0.7,index:0.95,middle:1.05,ring:0.98,pinky:0.75 };
      rig.traverse(o => {
        if (!o.isBone) return;
        const match = o.name.match(/^(thumb|index|middle|ring|pinky)_0[23]_r$/);
        if (match && ratios[match[1]]) o.position.copy(restPositions.get(o.name)).multiplyScalar(THREE.MathUtils.clamp(ratios[match[1]] / nominal[match[1]],0.8,1.2));
      });
    },
    grip(amount, cylindrical = false) {
      const closed = THREE.MathUtils.clamp(amount, 0, 1);
      for (const { bone, rest, digit, joint } of fingers) {
        if (!cylindrical) {
          bone.quaternion.copy(rest);
          if (digit !== 'thumb') bone.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), closed * 0.45));
          continue;
        }
        const curl = digit === 'thumb' ? [0.25, 0.48, 0.38][joint - 1] : [0.68, 1.12, 0.72][joint - 1];
        const stagger = { index: 0, middle: 0.03, ring: 0.06, pinky: 0.09, thumb: 0.12 }[digit];
        const weight = THREE.MathUtils.smoothstep(closed, stagger, 1);
        bone.quaternion.copy(rest).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), weight * curl));
      }
    },
    dispose() {
      // Texture maps belong to the source scan, so only release cloned geometry/materials.
      root.traverse(o => { if (o.isMesh && meshes.includes(o) && o.isSkinnedMesh) { o.geometry.dispose(); (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose()); } });
      root.removeFromParent();
    },
  };
}
