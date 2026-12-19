import * as THREE from 'three';

function brilliantGeometry(radius) {
  const rings = [[0.53, 0.46], [1, 0.12], [1, 0.04], [0.04, -0.85]];
  const vertices = [], faces = [], sides = 16;
  rings.forEach(([r, y]) => { for (let i = 0; i < sides; i++) { const a = i / sides * Math.PI * 2; vertices.push(Math.cos(a) * r * radius, y * radius, Math.sin(a) * r * radius); } });
  for (let row = 0; row < rings.length - 1; row++) for (let i = 0; i < sides; i++) {
    const a = row * sides + i, b = row * sides + (i + 1) % sides, c = a + sides, d = b + sides;
    faces.push(a, b, c, b, d, c);
  }
  for (let i = 1; i < sides - 1; i++) faces.push(0, i + 1, i);
  const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3)); geometry.setIndex(faces);
  const flat = geometry.toNonIndexed(); flat.computeVertexNormals(); geometry.dispose(); return flat;
}

export function jewelry(kind = 'ring', white = false) {
  const group = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: white ? '#dddfe0' : '#d7b46c', metalness: 1, roughness: 0.17 });
  const stone = new THREE.MeshPhysicalMaterial({ color: '#ecf5ff', metalness: 0.05, roughness: 0.03, transmission: 0.65, thickness: 0.35, ior: 2.42, clearcoat: 1 });
  const add = (geo, mat, x = 0, y = 0, z = 0) => { const mesh = new THREE.Mesh(geo, mat); mesh.position.set(x, y, z); mesh.castShadow = true; group.add(mesh); return mesh; };
  const hoop = (radius, tube, x = 0, y = 0) => add(new THREE.TorusGeometry(radius, tube, 16, 80), metal, x, y);
  if (kind === 'necklace') {
    const chain = hoop(0.83, 0.028); chain.scale.y = 1.2;
    hoop(0.105, 0.025, 0, -0.95);
    add(new THREE.OctahedronGeometry(0.23, 0), stone, 0, -1.2);
  } else if (kind === 'earrings') {
    for (const x of [-0.48, 0.48]) { hoop(0.25, 0.035, x, 0.3); add(new THREE.OctahedronGeometry(0.2), stone, x, -0.2); add(new THREE.CylinderGeometry(0.025, 0.025, 0.3), metal, x, 0); }
  } else {
    hoop(0.7, kind === 'signet' ? 0.16 : kind === 'bracelet' ? 0.06 : 0.075);
    if (kind === 'ring') {
      add(brilliantGeometry(0.25), stone, 0, 0.91);
      const basket = hoop(0.19, 0.016, 0, 0.78); basket.rotation.x = Math.PI / 2;
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; add(new THREE.CylinderGeometry(0.018, 0.023, 0.3, 8), metal, Math.cos(a) * 0.19, 0.76, Math.sin(a) * 0.19); }
    }
    if (kind === 'band') for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2; add(new THREE.OctahedronGeometry(0.075), stone, Math.cos(a) * 0.72, Math.sin(a) * 0.72, 0.04); }
    if (kind === 'signet') {
      const face = add(new THREE.CylinderGeometry(0.3, 0.26, 0.13, 32), metal, 0, 0.68); face.scale.z = 0.8;
      const enamel = add(new THREE.CylinderGeometry(0.245, 0.245, 0.015, 32), new THREE.MeshStandardMaterial({ color: '#101d1b', roughness: 0.12 }), 0, 0.755); enamel.scale.z = 0.8;
    }
  }
  return group;
}

export function disposeScene(scene) {
  scene.userData.disposed = true;
  const geometries = new Set(), materials = new Set(), textures = new Set();
  scene.traverse(obj => {
    obj.userData.disposed = true;
    if (obj.geometry && !obj.userData.sharedGeometry) geometries.add(obj.geometry);
    for (const material of Array.isArray(obj.material) ? obj.material : obj.material ? [obj.material] : []) {
      materials.add(material);
      for (const value of Object.values(material)) if (value?.isTexture) textures.add(value);
    }
  });
  geometries.forEach(g => g.dispose()); materials.forEach(m => m.dispose()); textures.forEach(t => t.dispose());
}
