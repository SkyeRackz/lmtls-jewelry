import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Only batch explicitly tagged fixed fixtures; doors and interactive objects stay separate.
export function batchArchitecture(scene, excluded = []) {
  const groups = new Map();
  for (const object of scene.children) {
    if (!object.userData.staticArchitecture || excluded.includes(object) || object.material.transparent) continue;
    const key = object.material;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(object);
  }
  for (const [material, objects] of groups) {
    if (objects.length < 2) continue;
    const geometries = objects.map(object => {
      object.updateMatrix();
      const geometry = object.geometry.index ? object.geometry.toNonIndexed() : object.geometry.clone();
      return geometry.applyMatrix4(object.matrix);
    });
    const geometry = mergeGeometries(geometries);
    geometries.forEach(item => item.dispose());
    if (!geometry) continue;
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = 'Batched fixed boutique fixtures';
    mesh.castShadow = objects.some(object => object.castShadow);
    mesh.receiveShadow = objects.some(object => object.receiveShadow);
    scene.add(mesh);
    for (const object of objects) { scene.remove(object); object.geometry.dispose(); }
  }
}
