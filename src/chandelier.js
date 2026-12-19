import * as THREE from 'three';

export function createCrystalChandelier() {
  const root = new THREE.Group(); root.name = 'Central crystal chandelier';
  root.position.set(0, 4.65, 0);
  const brass = new THREE.MeshStandardMaterial({ color: '#bfa16a', metalness: 1, roughness: 0.23 });
  const crystal = new THREE.MeshPhysicalMaterial({ color: '#f1f5ff', metalness: 0, roughness: 0.025, transmission: 0.86, thickness: 0.045, ior: 1.55, envMapIntensity: 1.7, clearcoat: 1 });
  const bulb = new THREE.MeshStandardMaterial({ color: '#fff4df', emissive: '#ffdfad', emissiveIntensity: 1.1, roughness: 0.25 });
  function mesh(geometry, material, position) {
    const object = new THREE.Mesh(geometry, material); object.position.set(...position); root.add(object); return object;
  }
  const rods = [];
  function rod(from, to, radius = 0.008) {
    const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to);
    const object = new THREE.Object3D(); object.position.copy(a).add(b).multiplyScalar(0.5);
    object.scale.set(radius, a.distanceTo(b), radius);
    object.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize());
    object.updateMatrix(); rods.push(object.matrix.clone());
  }
  mesh(new THREE.CylinderGeometry(0.23, 0.27, 0.09, 40), brass, [0, 1.19, 0]);
  rod([0, 1.15, 0], [0, 0.22, 0], 0.024);
  const tiers = [[1.42, 0, 60], [1.12, -0.35, 48], [0.79, -0.7, 36], [0.45, -1.03, 24]];
  const drops = [], beads = [];
  for (const [radius, y, count] of tiers) {
    const ring = mesh(new THREE.TorusGeometry(radius, 0.023, 10, 96), brass, [0, y, 0]); ring.rotation.x = Math.PI / 2;
    for (let i = 0; i < count; i++) {
      const angle = i / count * Math.PI * 2;
      const x = Math.cos(angle) * radius, z = Math.sin(angle) * radius;
      const length = 0.22 + (i % 3) * 0.025;
      rod([x, y, z], [x, y - 0.07, z], 0.0025);
      beads.push([x, y - 0.045, z]);
      drops.push({ x, y: y - 0.07 - length / 2, z, length, angle });
    }
  }
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2;
    rod([0, 0.24, 0], [Math.cos(a) * 1.42, 0, Math.sin(a) * 1.42], 0.012);
    mesh(new THREE.SphereGeometry(0.045, 12, 12), bulb, [Math.cos(a) * 1.2, 0.07, Math.sin(a) * 1.2]);
    // Draped bead strands connect the crown to the outside frame.
    for (let j = 1; j <= 16; j++) {
      const t = j / 16;
      beads.push([Math.cos(a) * 1.42 * t, 0.68 * (1 - t) - Math.sin(t * Math.PI) * 0.16, Math.sin(a) * 1.42 * t]);
    }
  }
  const profile = [[0,-0.5],[0.35,-0.35],[0.5,0.27],[0.27,0.5],[0,0.5]].map(([x,y]) => new THREE.Vector2(x,y));
  const geometry = new THREE.LatheGeometry(profile, 8).toNonIndexed(); geometry.computeVertexNormals();
  const pendants = new THREE.InstancedMesh(geometry, crystal, drops.length);
  const transform = new THREE.Object3D();
  drops.forEach((drop, i) => { transform.position.set(drop.x, drop.y, drop.z); transform.rotation.set(0,drop.angle,0); transform.scale.set(0.085,drop.length,0.085); transform.updateMatrix(); pendants.setMatrixAt(i,transform.matrix); });
  root.add(pendants);
  const beadMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.018,0), crystal, beads.length);
  transform.scale.setScalar(1); transform.rotation.set(0,0,0);
  beads.forEach((position,i) => { transform.position.set(...position); transform.updateMatrix(); beadMesh.setMatrixAt(i,transform.matrix); }); root.add(beadMesh);
  rod([0,0.24,0],[0,-1.35,0],0.014);
  const supports = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 8), brass, rods.length);
  rods.forEach((matrix, index) => supports.setMatrixAt(index, matrix)); root.add(supports);
  mesh(new THREE.OctahedronGeometry(0.10,0),crystal,[0,-1.43,0]);
  const light = new THREE.PointLight('#fff1dc', 2.5, 5, 2); light.position.set(0,-0.3,0); root.add(light);
  root.userData.crystalDrops = drops.length; root.userData.beads = beads.length;
  return root;
}
