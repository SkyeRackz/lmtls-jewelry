import * as THREE from 'three';
import { jewelry, disposeScene } from './jewelry';
import { productModel } from './productModel';
import { scannedHand } from './scannedHand';

export function createTryOn(camera) {
  const root = new THREE.Group(); root.userData.firstPersonOnly = true; camera.add(root); root.visible = false;
  let model, photo, frame, hand, phase = 'idle';
  let scanSource = null, scan = null;
  let assembly = null;
  let calibratedHandScale = 1;
  let currentSettings = null, currentProduct = null;
  const clear = () => { scan?.dispose(); scan = null; for (const child of [...root.children]) { root.remove(child); disposeScene(child); } model = photo = frame = hand = assembly = null; root.visible = false; phase = 'idle'; };
  const material = new THREE.MeshStandardMaterial({ color: '#b8805e', roughness: 0.8 });
  function start(product, variant) {
    currentProduct = product;
    clear(); root.visible = true; phase = 'approaching';
    model = productModel(product, variant === 'White gold'); model.scale.setScalar(product.kind === 'necklace' ? 0.1 : 0.023); root.add(model); model.visible = false;
    hand = new THREE.Group(); root.add(hand); hand.visible = false;
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.075, 20, 16), material.clone()); palm.scale.set(0.85, 1.25, 0.28); palm.position.set(-0.08, -0.23, -0.48); hand.add(palm);
    for (let i = 0; i < 4; i++) { const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.085 - Math.abs(i - 1) * 0.012, 6, 12), material.clone()); finger.position.set(-0.132 + i * 0.034, -0.12, -0.48); hand.add(finger); }
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.019, 0.065, 6, 12), material.clone()); thumb.rotation.z = -0.7; thumb.position.set(-0.16, -0.23, -0.47); hand.add(thumb);
    const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.039, 0.044, 0.22, 16), material.clone()); wrist.position.set(-0.08, -0.4, -0.48); hand.add(wrist);
    hand.children.forEach(o => { o.visible = false; });
    scan = scanSource ? scannedHand(scanSource) : null;
    if (scan) { scan.root.position.set(-0.08, -0.28, -0.48); hand.add(scan.root); }
    model.position.set(-0.098, -0.12, -0.455); model.rotation.x = Math.PI / 2;
    if (product.kind === 'necklace') {
      model.position.set(0, -0.06, -0.53); model.rotation.set(0, 0, 0);
      const shape = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.64), new THREE.MeshStandardMaterial({ color: '#44524d', metalness: 0.75, roughness: 0.25 })); shape.position.set(0, 0, -0.56); root.add(shape); frame = shape; frame.visible = false;
    }
  }
  return {
    start, clear,
    switchRing(product, variant) {
      if (!assembly) throw new Error('Create your hand preview before switching rings.');
      const previous = model;
      model = productModel(product, variant === 'White gold');
      model.position.copy(previous.position); model.quaternion.copy(previous.quaternion); model.scale.copy(previous.scale);
      assembly.add(model); assembly.remove(previous); disposeScene(previous); currentProduct = product;
    },
    similarHand({ width, length, color, fingerRatios, handedness = 'right', estimatedLengthMm }) {
      if (!scan || !hand || !model) throw new Error('Load Azure’s approved scanned model first to use its detailed hand template. Photo overlay is still available.');
      if (photo) { root.remove(photo); disposeScene(photo); photo = null; }
      if (frame) frame.visible = false;
      assembly = new THREE.Group(); root.add(assembly); assembly.position.set(0, -0.13, -0.52);
      hand.remove(scan.root); scan.root.position.set(0, -0.075, 0); assembly.add(scan.root);
      scan.root.scale.set(width, length, 1); scan.tint(color);
      scan.personalize(fingerRatios);
      const templateLength = scan.handLength();
      calibratedHandScale = estimatedLengthMm && templateLength ? (estimatedLengthMm / 1000) / templateLength : 1;
      scan.root.scale.set(width * calibratedHandScale * (handedness === 'left' ? -1 : 1), length * calibratedHandScale, calibratedHandScale);
      const anchor = scan.ringAnchor();
      assembly.add(model); model.position.copy(anchor.multiply(scan.root.scale)).add(scan.root.position);
      model.rotation.set(Math.PI / 2, 0, 0); model.scale.setScalar(0.018); model.visible = true;
      return true;
    },
    rotateHand({ tilt = 0, turn = 0, roll = 0, width = 1, length = 1, color, ringSize = 0.018, ringOffset = 0, finger = 'ring', handedness = 'right', bend = 0, zoom = 0.52 }) {
      if (!assembly || !scan) return;
      assembly.rotation.set(tilt, turn, roll);
      assembly.position.z = -zoom;
      scan.grip(bend);
      scan.root.scale.set(width * calibratedHandScale * (handedness === 'left' ? -1 : 1), length * calibratedHandScale, calibratedHandScale); if (color) scan.tint(color);
      model.scale.setScalar(ringSize);
      model.position.copy(scan.ringAnchor(finger).multiply(scan.root.scale)).add(scan.root.position);
      const axis = scan.fingerAxis(finger).multiply(new THREE.Vector3(scan.root.scale.x, length, 1)).normalize();
      model.position.addScaledVector(axis, ringOffset);
      // Source rings have their bore along local Z; align by rotation, never deform the ring.
      model.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1), axis);
    },
    setScan(source) { clear(); scanSource = source; },
    present() { phase = 'presented'; },
    wear(kind) { phase = 'wearing'; model.visible = true; hand.visible = kind !== 'necklace' && !photo; if (frame) frame.visible = true; },
    photo(canvas) {
      if (assembly) {
        root.attach(model); hand.attach(scan.root);
        scan.root.position.set(-0.08, -0.28, -0.48);
        root.remove(assembly); assembly = null;
      }
      if (photo) { root.remove(photo); disposeScene(photo); }
      const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
      const aspect = canvas.width / canvas.height;
      const height = aspect > 1 ? 0.5 / aspect : 0.5;
      photo = new THREE.Mesh(new THREE.PlaneGeometry(height * aspect, height), new THREE.MeshBasicMaterial({ map: texture }));
      photo.position.set(0, 0, -0.56); root.add(photo); if (hand) hand.visible = false; if (frame) frame.visible = false;
      model.position.set(0, -0.03, -0.5); model.rotation.set(0, 0, 0);
    },
    removePhoto() {
      if (photo) { root.remove(photo); disposeScene(photo); photo = null; }
      if (assembly) {
        root.attach(model); hand.attach(scan.root);
        scan.root.position.set(-0.08, -0.28, -0.48); scan.root.scale.setScalar(1); scan.tint('#ffffff');
        hand.visible = true; model.position.set(-0.098, -0.12, -0.455); model.rotation.set(Math.PI / 2,0,0); model.scale.setScalar(0.023);
        root.remove(assembly); assembly = null;
      }
    },
    adjust({ x, y, scale, rotation, tilt = 0, turn = 0 }) { if (!model) return; model.position.x = x; model.position.y = y; model.scale.setScalar(scale); model.rotation.set(tilt, turn, rotation); },
    get phase() { return phase; },
    dispose() { clear(); material.dispose(); camera.remove(root); },
  };
}
