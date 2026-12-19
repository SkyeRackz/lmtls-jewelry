import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { XRControllerModelFactory } from 'three/addons/webxr/XRControllerModelFactory.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { jewelry, disposeScene } from './jewelry';
import { zones, casePoint } from '../shared/catalog';
import { createTryOn } from './firstPersonTryOn';
import { productModel } from './productModel';
import { stoneReflection } from './stoneReflection';
import { associateMotion } from './associateMotion';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { loadHumanConsultant } from './humanConsultant';
import { azureAsset } from './azureAsset';
import { associateRoute } from './associateRoute';
import { createAzureBehavior } from './azureBehavior';
import { createCrystalChandelier } from './chandelier';
import { liveRendering, photographicBlackMarble } from './liveRendering';
import { batchArchitecture } from './staticArchitecture';

function marbleTexture() {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext('2d'); ctx.fillStyle = '#08090a'; ctx.fillRect(0, 0, 1024, 1024);
  let seed = 42; const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  for (let j = 0; j < 15; j++) {
    const start = random() * 1600 - 500, phase = random() * 6;
    const path = new Path2D();
    for (let y = -20; y < 1050; y += 5) {
      const x = start + y * 0.48 + Math.sin(y * 0.012 + phase) * 38 + Math.sin(y * 0.047 + phase) * 9;
      if (y === -20) path.moveTo(x, y); else path.lineTo(x, y);
    }
    for (const [width, color] of [[9, '#71604b12'], [2.3, '#ac895a70'], [0.75, j % 3 ? '#c2a16c95' : '#e2c08fe0']]) {
      ctx.lineWidth = width; ctx.strokeStyle = color; ctx.stroke(path);
    }
    const y = 150 + random() * 650;
    const x = start + y * 0.48 + Math.sin(y * 0.012 + phase) * 38 + Math.sin(y * 0.047 + phase) * 9;
    ctx.beginPath(); ctx.moveTo(x, y);
    ctx.bezierCurveTo(x - 17, y + 40, x - 55, y + 60, x - 80, y + 125);
    ctx.strokeStyle = '#b89b6655'; ctx.lineWidth = 0.65; ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.repeat.set(3, 3); return texture;
}

function label(text, size = 1, color = '#dfc896') {
  const canvas = document.createElement('canvas'); canvas.width = 1024; canvas.height = 160;
  const ctx = canvas.getContext('2d'); ctx.fillStyle = color; ctx.font = '48px Georgia'; ctx.textAlign = 'center'; ctx.fillText(text, 512, 94);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size * 6.4, size), new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false })); return mesh;
}

export default function Boutique({ products, entered, consultant, service, command, speaking, sensitivity, paused, memberAccess = false, onLounge, onInside, onWelcomeReady, onGuideArrive, onTryOnStage, onProduct, onAssociate, onReady, onError, onPosition, apiRef }) {
  const host = useRef(); const state = useRef({});
  state.current = { products, entered, consultant, service, speaking, sensitivity, paused, memberAccess, onLounge, onInside, onWelcomeReady, onGuideArrive, onTryOnStage, onProduct, onAssociate, onPosition };
  const runtime = useRef();
  useEffect(() => {
    const el = host.current;
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' }); }
    catch { onError('3D rendering is unavailable on this device. The accessible collections remain available.'); return; }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1)); renderer.setSize(Math.max(1, el.clientWidth), Math.max(1, el.clientHeight));
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.92; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.xr.enabled = true;
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene(); scene.background = new THREE.Color('#07080a'); scene.fog = new THREE.Fog('#07080a', 30, 70);
    const camera = new THREE.PerspectiveCamera(58, el.clientWidth / el.clientHeight, 0.05, 100);
    const rig = new THREE.Group(); scene.add(rig); rig.add(camera); rig.position.set(0, 0, 19); camera.position.y = 1.68;
    const fitting = createTryOn(camera); let fittingProduct = null;
    let entryPhase = 'idle', greeted = false, welcomePending = false, guideArrival = null;
    let associateSpeed = 0, guidePointPending = false, associateWaiting = false;
    let associateWaypoints = [], routeKey = '', routeFailed = false;
    const behavior = createAzureBehavior(state.current.service);
    let escorting = false, gazeProduct = null, escortGoal = null;
    const pmrem = new THREE.PMREMGenerator(renderer); const room = new RoomEnvironment(); const env = pmrem.fromScene(room, 0.04); scene.environment = env.texture; room.dispose(); pmrem.dispose();
    scene.environmentIntensity = 0.14;
    RectAreaLightUniformsLib.init();
    scene.add(new THREE.HemisphereLight('#e5eaf2', '#090a0b', 0.10));
    const gold = new THREE.MeshStandardMaterial({ color: '#c3a16a', metalness: 0.93, roughness: 0.29, envMapIntensity: 1.6 });
    const marble = photographicBlackMarble();
    const whiteMarble = photographicBlackMarble(true);
    const velvet = new THREE.MeshPhysicalMaterial({ color: '#161616', roughness: 0.92, sheen: 1, sheenColor: '#777777', sheenRoughness: 0.85 });
    const leather = new THREE.MeshPhysicalMaterial({ color: '#202020', roughness: 0.48, clearcoat: 0.22 });
    const materialLoader = new THREE.TextureLoader();
    const photographed = (id, channel, repeat) => {
      const texture = materialLoader.load(`/materials/${id}-${channel}.jpg`);
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
      texture.repeat.set(repeat, repeat);
      texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      if (channel === 'color') texture.colorSpace = THREE.SRGBColorSpace;
      return texture;
    };
    // Black stone with sparse authored gold veins; photographic maps retain surface detail.
    marble.normalMap = photographed('marble_01', 'normal', 4);
    marble.normalScale.set(0.08, 0.08);
    marble.roughnessMap = photographed('marble_01', 'roughness', 4);
    marble.roughness = 0.55;
    whiteMarble.normalMap = marble.normalMap;
    whiteMarble.normalScale.copy(marble.normalScale);
    whiteMarble.roughnessMap = marble.roughnessMap;
    whiteMarble.roughness = 0.38;
    leather.normalMap = photographed('fabric_leather_01', 'normal', 3);
    leather.normalScale.set(0.18, 0.18);
    leather.roughnessMap = photographed('fabric_leather_01', 'roughness', 3);
    velvet.normalMap = photographed('velour_velvet', 'normal', 4);
    velvet.normalScale.set(0.09, 0.09);
    velvet.roughnessMap = photographed('velour_velvet', 'roughness', 4);
    const black = new THREE.MeshStandardMaterial({ color: '#08090a', roughness: 0.5, envMapIntensity: 0.25 });
    const glass = new THREE.MeshPhysicalMaterial({ color: '#ffffff', transmission: 0, transparent: true, opacity: 0.12, depthWrite: false, roughness: 0.06, metalness: 0.12, clearcoat: 0.5 });
    const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff0c8').multiplyScalar(0.4) });
    const showcaseGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff4df').multiplyScalar(2.5) });
    const colliders = [], pickables = [], floorTargets = [];
    let disposed = false;
    let traced = null, tracing = false;
    function box(w, h, d, x, y, z, mat, solid = false, parent = scene) {
      const geometry = Math.min(w, h, d) > 0.07 ? new RoundedBoxGeometry(w, h, d, 2, Math.min(0.035, Math.min(w, h, d) / 5)) : new THREE.BoxGeometry(w, h, d);
      const mesh = new THREE.Mesh(geometry, mat); mesh.position.set(x, y, z); mesh.receiveShadow = true; mesh.castShadow = mat !== glass && mat !== glow && mat !== showcaseGlow; parent.add(mesh);
      mesh.userData.staticArchitecture = parent === scene;
      if (solid) colliders.push({ minX: x - w / 2 - 0.32, maxX: x + w / 2 + 0.32, minZ: z - d / 2 - 0.32, maxZ: z + d / 2 + 0.32 }); return mesh;
    }
    const floor = box(24, 0.15, 42, 0, -0.1, 4, marble); floorTargets.push(floor);
    const floorReflection = stoneReflection(); scene.add(floorReflection);
    for (let x = -8; x <= 8; x += 2) box(0.004, 0.002, 24, x, -0.018, 0, black);
    for (let z = -12; z <= 12; z += 2) box(18, 0.002, 0.004, 0, -0.018, z, black);
    box(0.3, 5.8, 24, -9, 2.9, 0, whiteMarble, true); box(0.3, 5.8, 24, 9, 2.9, 0, whiteMarble, true); box(18, 5.8, 0.3, 0, 2.9, -12, whiteMarble, true);
    box(18, 0.2, 24, 0, 5.9, 0, black);
    // Recessed ceiling coffers and concealed warm perimeter lighting.
    for (const z of [-8, 0, 8]) {
      box(15.8, 0.12, 0.14, 0, 5.65, z - 3.5, gold);
      box(15.8, 0.12, 0.14, 0, 5.65, z + 3.5, gold);
      for (const x of [-7.9, 7.9]) {
        box(0.14, 0.12, 7, x, 5.65, z, gold);
        box(0.035, 0.02, 6.8, x * 0.98, 5.7, z, glow);
      }
    }
    const keyLight = new THREE.SpotLight('#f4f0e8', 16, 22, Math.PI / 3, 0.7, 1.5);
    keyLight.position.set(1, 5.55, 6); keyLight.target.position.set(0, 0, -2); keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024); keyLight.shadow.bias = -0.0003; keyLight.shadow.normalBias = 0.03;
    scene.add(keyLight, keyLight.target);
    for (const x of [-8.75, 8.75]) for (const y of [0.2, 4.6, 5.4]) box(0.06, 0.04, 23.5, x, y, 0, gold);
    for (let x = -8; x <= 8; x += 4) {
      box(0.055, 4.7, 0.06, x, 2.65, -11.78, gold);
      box(3.4, 0.04, 0.06, x, 4.98, -11.78, gold);
    }
    for (const x of [-8.7, 8.7]) for (let z = -10; z < 11; z += 4) {
      box(0.09, 4.5, 0.06, x, 2.5, z, gold);
      box(0.1, 1.1, 0.06, x * 0.985, 3, z + 1.8, glow);
      const light = new THREE.PointLight('#ffedcc', 0.35, 2.5, 2); light.position.set(x * 0.92, 3.2, z + 1.8); scene.add(light);
    }
    // The facade leaves a wide, collision-aware central doorway.
    for (const x of [-5.8, 5.8]) {
      box(6.4, 5.8, 0.35, x, 2.9, 12, marble, true);
      box(4.8, 2.6, 0.06, x, 2.2, 12.22, gold);
      box(4.55, 2.38, 0.07, x, 2.2, 12.27, black);
      box(3.9, 0.1, 0.6, x, 1.12, 12.55, marble);
      box(3.9, 0.025, 0.025, x, 3.25, 12.4, glow);
      for (let i = -9; i <= 9; i++) box(0.018, 2.2, 0.02, x + i * 0.22, 2.2, 12.32, gold);
      const display = jewelry(x < 0 ? 'ring' : 'necklace'); display.scale.setScalar(0.8); display.position.set(x, 2.15, 12.4); scene.add(display);
      const spot = new THREE.PointLight('#fff0d9', 12, 6, 2); spot.position.set(x, 3.5, 14); scene.add(spot);
    }
    box(5.2, 1, 0.5, 0, 5.3, 12, marble); const facadeSign = label('L M T L S', 0.85); facadeSign.position.set(0, 5.35, 12.3); scene.add(facadeSign);
    const subSign = label('J E W E L R Y', 0.25); subSign.position.set(0, 4.8, 12.32); scene.add(subSign);
    box(5.6, 0.16, 1.15, 0, 5.95, 12.5, black);
    box(5.45, 0.025, 0.04, 0, 5.84, 12.95, glow);
    box(4.8, 0.025, 1.5, 0, 0.002, 13.2, velvet);
    const welcomeMat = label('L I M I T L E S S', 0.32); welcomeMat.rotation.x = -Math.PI / 2; welcomeMat.position.set(0, 0.019, 13.25); scene.add(welcomeMat);
    for (const x of [-2.5, 2.5]) box(0.07, 4.8, 0.12, x, 2.4, 12, gold);
    const doors = [];
    for (const side of [-1, 1]) {
      const door = new THREE.Group(); door.position.set(side * 2.45, 0, 12); scene.add(door); doors.push({ door, side });
      box(2.43, 4.6, 0.055, -side * 1.215, 2.3, 0, glass, false, door);
      for (const dx of [0, -side * 2.43]) box(0.045, 4.6, 0.09, dx, 2.3, 0, gold, false, door);
      box(2.43, 0.045, 0.09, -side * 1.215, 4.6, 0, gold, false, door);
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.72, 24), gold);
      handle.position.set(-side * 2.15, 1.7, 0.14); handle.castShadow = true; door.add(handle);
      for (const y of [1.4, 2.0]) {
        const mount = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.14, 16), gold);
        mount.rotation.x = Math.PI / 2; mount.position.set(-side * 2.15, y, 0.07); door.add(mount);
      }
    }
    const sign = label('L M T L S', 0.9); sign.position.set(0, 3.4, -11.78); scene.add(sign);
    const motto = label('THE ART OF BECOMING', 0.23); motto.position.set(0, 2.7, -11.75); scene.add(motto);
    const displays = new THREE.Group(); scene.add(displays);
    function showcase(x, z, name) {
      const caseHeight = name === 'Fine rings' ? 0.85 : 0.63;
      const caseTop = 1.01 + caseHeight;
      const gasket = new THREE.MeshStandardMaterial({ color: '#080808', roughness: 0.8 });
      box(2.3, 0.9, 1.35, x, 0.45, z, marble, true); box(2.34, 0.035, 1.39, x, 0.92, z, gold);
      box(2.15, 0.08, 1.2, x, 0.06, z, gold);
      for (const side of [-1, 1]) box(0.006, 0.65, 0.008, x + side * 1.02, 0.45, z + 0.68, gold);
      box(2.13, 0.08, 1.18, x, 1, z, velvet); box(2.3, 0.025, 1.35, x, caseTop, z, glass);
      for (const side of [-1, 1]) {
        box(2.3, caseHeight, 0.025, x, 1.01 + caseHeight / 2, z + side * 0.665, glass);
        box(0.025, caseHeight, 1.35, x + side * 1.135, 1.01 + caseHeight / 2, z, glass);
        for (const depth of [-1, 1]) box(0.027, caseHeight + 0.07, 0.027, x + side * 1.135, 1.01 + caseHeight / 2, z + depth * 0.665, gold);
        box(2.24, 0.012, 0.014, x, 1.025, z + side * 0.65, gasket);
        for (const depth of [-1, 1]) {
          box(0.065, 0.08, 0.035, x + side * 1.09, caseTop - 0.08, z + depth * 0.66, gold);
        }
      }
      if (name === 'Fine rings') {
        box(0.012, caseHeight - 0.07, 0.016, x, 1.01 + caseHeight / 2, z - 0.675, gasket);
        for (const side of [-1, 1]) box(0.11, 0.025, 0.045, x + side * 0.11, 1.28, z - 0.695, gold);
        box(1.8, 0.008, 0.016, x, 0.3, z + 0.68, gasket);
      }
      for (const side of [-1, 1]) {
        box(2.1, 0.018, 0.025, x, caseTop - 0.04, z + side * 0.58, showcaseGlow);
        const strip = new THREE.RectAreaLight('#fff5e8', 11, 2.05, 0.08);
        strip.position.set(x, caseTop - 0.05, z + side * 0.55); strip.lookAt(x, 1.05, z); scene.add(strip);
      }
      const light = new THREE.PointLight('#fff4e6', 9, 2.2, 2); light.position.set(x, 1.52, z); scene.add(light);
      // Concealed plinth lighting gives the floor a local pool instead of washing the walls gold.
      box(2.05, 0.012, 0.02, x, 0.1, z + 0.61, showcaseGlow);
      const plinthLight = new THREE.RectAreaLight('#ffe9c9', 1.2, 2, 0.08);
      plinthLight.position.set(x, 0.11, z + 0.63); plinthLight.lookAt(x, -0.1, z + 1.25); scene.add(plinthLight);
      const title = label(name.toUpperCase(), 0.16); title.position.set(x, 0.65, z + 0.69); scene.add(title);
    }
    const caseZones = zones.filter(z => !['vip', 'studio', 'checkout'].includes(z.id));
    for (const zone of caseZones) {
      const before = new Set(scene.children), colliderStart = colliders.length;
      showcase(zone.x, zone.z, zone.name);
      const fixture = new THREE.Group(); fixture.position.set(zone.x, 0, zone.z); scene.add(fixture); scene.updateMatrixWorld(true);
      for (const child of [...scene.children]) if (!before.has(child) && child !== fixture) fixture.attach(child);
      fixture.rotation.y = zone.rotation || 0;
      for (const c of colliders.slice(colliderStart)) {
        const points = [[c.minX,c.minZ],[c.minX,c.maxZ],[c.maxX,c.minZ],[c.maxX,c.maxZ]].map(([x,z])=>casePoint(zone,x-zone.x,z-zone.z));
        c.minX=Math.min(...points.map(p=>p.x)); c.maxX=Math.max(...points.map(p=>p.x));
        c.minZ=Math.min(...points.map(p=>p.z)); c.maxZ=Math.max(...points.map(p=>p.z));
      }
    }
    // Continuous counter sections link the individual cases into a U, open toward the entrance.
    for (const x of [-6, 6]) for (const [z, length] of [[0.5,2.7],[-5.1,3.9]]) {
      box(1.35,0.94,length,x,0.47,z,marble,true);
      box(1.39,0.035,length,x,0.957,z,gold);
    }
    for (const [x,width] of [[0,3.7],[-5.4,2.5],[5.4,2.5]]) {
      box(width,0.94,1.35,x,0.47,-7,marble,true);
      box(width,0.035,1.39,x,0.957,-7,gold);
    }
    scene.add(createCrystalChandelier());
    el.dataset.chandeliers = '1';
    box(3.8, 1.1, 1.3, 5.5, 0.55, 7, marble, true); box(3.85, 0.08, 1.35, 5.5, 1.12, 7, gold);
    const counterSign = label('L M T L S', 0.26); counterSign.position.set(5.5, 0.66, 7.68); scene.add(counterSign);
    box(0.85, 0.055, 0.55, 5.5, 1.2, 7.1, velvet);
    for (const x of [4.65, 6.35]) {
      box(0.32, 0.11, 0.26, x, 1.25, 7.05, black);
      box(0.325, 0.02, 0.265, x, 1.31, 7.05, gold);
    }
    for (const x of [-3.2, 3.2]) box(0.06, 3.8, 4, x, 1.9, -10, glass, true);
    for (const [x, text] of [[-5.8, 'ATELIER / BESPOKE'], [5.8, 'THE PRIVATE SALON']]) {
      const l = label(text, 0.25); l.position.set(x, 3.2, -11.75); scene.add(l);
      box(2.6, 0.28, 0.95, x, 0.35, -10.9, leather, true);
      box(2.6, 0.78, 0.23, x, 0.86, -11.24, leather);
      for (const side of [-1, 1]) {
        box(0.2, 0.62, 0.96, x + side * 1.22, 0.64, -10.9, leather);
        box(0.07, 0.22, 0.07, x + side * 1.05, 0.11, -10.6, gold);
        box(1.02, 0.17, 0.75, x + side * 0.54, 0.57, -10.83, velvet);
        const pillow = box(0.46, 0.44, 0.16, x + side * 0.7, 0.91, -11.04, velvet); pillow.rotation.z = side * 0.15;
      }
      box(1.4, 0.12, 0.8, x, 0.7, -9, marble, true); box(0.12, 0.65, 0.5, x, 0.32, -9, gold);
      box(0.42, 0.025, 0.29, x - 0.2, 0.78, -9, black);
      const book = label('LMTLS', 0.055); book.rotation.x = -Math.PI / 2; book.position.set(x - 0.2, 0.795, -9); scene.add(book);
    }
    const loungeFurniture = new THREE.Group(); scene.add(loungeFurniture);
    new GLTFLoader().load('/furniture/mid_century_lounge_chair/mid_century_lounge_chair.gltf', gltf => {
      if (disposed) { disposeScene(gltf.scene); return; }
      const model = gltf.scene;
      const bounds = new THREE.Box3().setFromObject(model);
      const size = bounds.getSize(new THREE.Vector3());
      model.scale.setScalar(0.95 / size.y);
      const scaled = new THREE.Box3().setFromObject(model), center = scaled.getCenter(new THREE.Vector3());
      model.position.set(-center.x, -scaled.min.y, -center.z);
      model.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      for (const [x, z, rotation] of [[4.3, -7.4, Math.PI], [7.3, -7.4, Math.PI]]) {
        const chair = new THREE.Group(); chair.add(model.clone(true)); chair.position.set(x, 0, z); chair.rotation.y = rotation; loungeFurniture.add(chair);
        colliders.push({ minX: x - 0.75, maxX: x + 0.75, minZ: z - 0.75, maxZ: z + 0.75 });
      }
      el.dataset.loungeAsset = 'loaded';
    }, undefined, () => { el.dataset.loungeAsset = 'unavailable'; });
    // Original low-detail stand-ins: realistic rigged characters are a separate asset task.
    const associateHome = new THREE.Vector3(-1.6, 0, 6.3);
    const person = new THREE.Group(); scene.add(person); person.position.copy(associateHome); person.rotation.y = 0;
    const associateHitbox = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.25, 0.45), new THREE.MeshBasicMaterial({ visible: false }));
    associateHitbox.position.y = 1.12; person.add(associateHitbox);
    const skin = new THREE.MeshStandardMaterial({ color: state.current.consultant.skin, roughness: 0.85 });
    const suit = new THREE.MeshStandardMaterial({ color: '#242424', roughness: 0.8 });
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 20), skin); head.position.y = 1.57; head.scale.y = 1.23; person.add(head);
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.137, 16, 16, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: state.current.consultant.hair })); hair.position.y = 1.63; person.add(hair);
    box(0.37, 0.57, 0.22, 0, 1.16, 0, suit, false, person); box(0.10, 0.25, 0.015, 0, 1.36, 0.12, gold, false, person);
    const limbs = [];
    for (const side of [-1, 1]) {
      limbs.push(box(0.13, 0.8, 0.15, side * 0.11, 0.47, 0, suit, false, person));
      const arm = box(0.105, 0.58, 0.12, side * 0.255, 1.12, 0, suit, false, person); limbs.push(arm);
      box(0.09, 0.13, 0.10, side * 0.255, 0.78, 0, skin, false, person);
    }
    // Rounded facial details and garment shaping, still an original stylized stand-in.
    const detail = (geo, mat, x, y, z) => { const mesh = new THREE.Mesh(geo, mat); mesh.position.set(x, y, z); person.add(mesh); return mesh; };
    for (const side of [-1, 1]) {
      detail(new THREE.SphereGeometry(0.026, 12, 12), skin, side * 0.125, 1.56, 0);
      const eye = detail(new THREE.SphereGeometry(0.018, 12, 12), new THREE.MeshStandardMaterial({ color: '#e6ddd0' }), side * 0.046, 1.595, 0.114); eye.scale.set(1, 0.55, 0.4);
      detail(new THREE.SphereGeometry(0.007, 10, 10), new THREE.MeshStandardMaterial({ color: '#30251d' }), side * 0.046, 1.595, 0.123);
      detail(new THREE.SphereGeometry(0.075, 16, 12), suit, side * 0.18, 1.38, 0);
      const shoe = detail(new THREE.SphereGeometry(0.085, 16, 12), new THREE.MeshStandardMaterial({ color: '#151615', roughness: 0.3 }), side * 0.11, 0.065, 0.025); shoe.scale.set(0.7, 0.6, 1.5);
    }
    const nose = detail(new THREE.SphereGeometry(0.025, 12, 12), skin, 0, 1.565, 0.123); nose.scale.set(0.65, 1.1, 1);
    const mouth = detail(new THREE.SphereGeometry(0.026, 12, 12), new THREE.MeshStandardMaterial({ color: '#785046', roughness: 0.85 }), 0, 1.515, 0.109); mouth.scale.set(1, 0.16, 0.2);
    const tray = box(0.5, 0.025, 0.32, 0, 1.03, 0.38, velvet, false, person); tray.visible = false;
    let trayJewel = null;
    let nameplate = label(state.current.consultant.name, 0.15); nameplate.position.y = 1.99; person.add(nameplate);
    const placeholderParts = person.children.filter(o => o !== tray && o !== nameplate && o !== associateHitbox);
    let humanReady = false;
    let localCharacterUrl = ['127.0.0.1', 'localhost'].includes(location.hostname) ? `/api/local-azure-model?quality=${el.clientWidth < 900 ? 'mobile' : 'desktop'}` : null;
    let characterResolved = !localCharacterUrl;
    const localCharacters = new Map();
    const loadPerson = () => {
      humanReady = false; el.dataset.humanAsset = localCharacterUrl ? 'loading' : 'awaiting-approved-scan';
      el.dataset.characterSource = localCharacterUrl ? 'local-scan-loading' : 'none';
      return loadHumanConsultant(person, model => { fitting.setScan(model); humanReady = true; characterResolved = true; behavior.dispatch('READY'); el.dataset.humanAsset = 'loaded'; el.dataset.humanId = state.current.consultant.id; el.dataset.characterSource = 'local-scan'; }, state.current.consultant.id, () => { characterResolved = true; behavior.dispatch('READY'); el.dataset.humanAsset = 'failed'; onError('Azure could not load from this workstation. Text service and collections remain available; reload her approved local model to recover.'); }, localCharacterUrl);
    };
    let human = loadPerson();
    placeholderParts.forEach(o => o.visible = false);
    const clerkLight = new THREE.RectAreaLight('#fff3e6', 4.5, 0.9, 1.1);
    clerkLight.position.set(0.7, 2.5, 1.5); clerkLight.lookAt(0, 1.4, 0);
    const clerkFill = new THREE.RectAreaLight('#f5f7ff', 1.2, 0.7, 1);
    clerkFill.position.set(-0.9, 1.9, 1.1); clerkFill.lookAt(0, 1.4, 0);
    person.add(clerkLight, clerkFill);
    const keys = new Set(), ray = new THREE.Raycaster(), pointer = new THREE.Vector2(), direction = new THREE.Vector3();
    let yaw = 0, pitch = -0.02, target = null, agentTarget = associateHome.clone(), dragging = false, moved = 0, lastPointer = null, lastTime = 0, doorOpen = 0, tick = 0, currentConsultant = consultant.id;
    const joystick = { x: 0, y: 0 }; let lastProducts = null;
    function refreshProducts() {
      for (const child of [...displays.children]) { displays.remove(child); disposeScene(child); }
      pickables.length = 0;
      const counts = {};
      for (const product of state.current.products) {
        const zone = zones.find(z => z.id === product.showcase) || zones[0]; const index = counts[zone.id] || 0; const offset = (index % 3 - 1) * 0.72; const depth = Math.floor(index / 3) * 0.6 - 0.3; counts[zone.id] = index + 1;
        const enlarged = product.assetUrl && product.showcase === 'rings';
        const spot = casePoint(zone, offset, depth);
        const seatOnStand = model => {
          model.scale.setScalar(1);
          model.updateWorldMatrix(true, true);
          const designSize = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());
          // Display magnification only: use measured bounds so export normalization cannot inflate the ring.
          const displayExtent = enlarged ? 0.16 : 0.20;
          model.scale.setScalar(displayExtent / Math.max(designSize.x, designSize.y, designSize.z, 0.001));
          model.rotation.y = (zone.rotation || 0) + (product.placement?.rotation || 0) * Math.PI / 180;
          model.position.set(spot.x, 0, spot.z);
          model.updateWorldMatrix(true, true);
          const bounds = new THREE.Box3().setFromObject(model);
          // Bed top 1.04 + stand height 0.045; a slight inset avoids a light gap.
          model.position.y += 1.0845 - bounds.min.y;
          if (product.assetUrl) {
            const loaded = new Set((el.dataset.loadedRings || '').split(',').filter(Boolean));
            loaded.add(product.id); el.dataset.loadedRings = [...loaded].join(',');
          }
        };
        const jewel = productModel(product, false, seatOnStand, undefined, true);
        jewel.userData.productId = product.id; jewel.userData.displayJewel = true; jewel.traverse(child => { child.userData.productId = product.id; }); displays.add(jewel); pickables.push(jewel);
        const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.045, 32), velvet.clone()); stand.position.set(spot.x, 1.0625, spot.z); stand.receiveShadow = true; stand.castShadow = true; displays.add(stand);
        const cardSpot = casePoint(zone, offset, depth + 0.25);
        const card = label(product.name, 0.055); card.position.set(cardSpot.x, 1.045, cardSpot.z); card.rotation.set(-Math.PI / 3, 0, 0); card.rotateOnWorldAxis(new THREE.Vector3(0,1,0),zone.rotation || 0); displays.add(card);
        const selection = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.25, 0.3), new THREE.MeshBasicMaterial({ visible: false }));
        selection.position.set(spot.x, 1.18, spot.z); selection.userData.productId = product.id; displays.add(selection); pickables.push(selection);
      }
      lastProducts = state.current.products;
    }
    function valid(x, z) { return x > -8.55 && x < 8.55 && z > -11.5 && z < 20 && !(z > 11.5 && z < 12.55 && Math.abs(x) > 2.1) && !colliders.some(c => x > c.minX && x < c.maxX && z > c.minZ && z < c.maxZ); }
    const associateValid = (x, z) => valid(x, z) && [[0.18,0],[-0.18,0],[0,0.18],[0,-0.18]].every(([dx,dz]) => valid(x+dx,z+dz));
    const loungeArea = (x, z) => x > 3 && z < -7.8;
    let loungePrompted = false;
    function move(dx, dz) {
      if (!state.current.memberAccess && loungeArea(rig.position.x, rig.position.z)) {
        rig.position.set(2.5, 0, -7); target = null; state.current.onLounge?.(); return;
      }
      if (!state.current.memberAccess && loungeArea(rig.position.x + dx, rig.position.z + dz)) {
        if (!loungePrompted) { loungePrompted = true; target = null; state.current.onLounge?.(); }
        return;
      }
      loungePrompted = false;
      if (valid(rig.position.x + dx, rig.position.z)) rig.position.x += dx;
      if (valid(rig.position.x, rig.position.z + dz)) rig.position.z += dz;
    }
    function keydown(e) { if (state.current.paused || /INPUT|TEXTAREA|SELECT|BUTTON/.test(e.target.tagName)) return; if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) { e.preventDefault(); keys.add(e.code); target = null; } }
    const keyup = e => keys.delete(e.code); const blur = () => { keys.clear(); dragging = false; joystick.x = joystick.y = 0; };
    const down = e => { dragging = true; moved = 0; lastPointer = { x: e.clientX, y: e.clientY }; renderer.domElement.setPointerCapture(e.pointerId); };
    const look = e => { if (!dragging && document.pointerLockElement !== renderer.domElement) return; const dx = document.pointerLockElement ? e.movementX : e.clientX - lastPointer.x, dy = document.pointerLockElement ? e.movementY : e.clientY - lastPointer.y; moved += Math.abs(dx) + Math.abs(dy); yaw -= dx * 0.002 * state.current.sensitivity; pitch = THREE.MathUtils.clamp(pitch - dy * 0.002 * state.current.sensitivity, -1.1, 1.1); lastPointer = { x: e.clientX, y: e.clientY }; };
    const up = e => {
      dragging = false; if (moved > 7 || !state.current.entered) return;
      const rect = renderer.domElement.getBoundingClientRect(); pointer.set((e.clientX - rect.left) / rect.width * 2 - 1, -(e.clientY - rect.top) / rect.height * 2 + 1); ray.setFromCamera(pointer, camera);
      const hit = ray.intersectObjects(pickables, true)[0];
      const associateHit = humanReady && ray.intersectObject(associateHitbox)[0];
      if (associateHit && (!hit || associateHit.distance < hit.distance)) { target = null; state.current.onAssociate?.(); return; }
      if (hit && hit.distance < 6) { state.current.onProduct(hit.object.userData.productId); return; }
      const ground = ray.intersectObjects(floorTargets)[0]; if (ground && valid(ground.point.x, ground.point.z)) target = ground.point;
    };
    window.addEventListener('keydown', keydown); window.addEventListener('keyup', keyup); window.addEventListener('blur', blur);
    renderer.domElement.addEventListener('pointerdown', down); renderer.domElement.addEventListener('pointermove', look); renderer.domElement.addEventListener('pointerup', up);
    const pipeline = liveRendering(renderer, scene, camera, el);
    const observer = new ResizeObserver(() => { if (!el.clientWidth || !el.clientHeight) return; camera.aspect = el.clientWidth / el.clientHeight; camera.updateProjectionMatrix(); renderer.setSize(el.clientWidth, el.clientHeight); pipeline.resize(); }); observer.observe(el);
    const controllerFactory = new XRControllerModelFactory();
    for (let i = 0; i < 2; i++) {
      const controller = renderer.xr.getController(i); rig.add(controller);
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -8)]), new THREE.LineBasicMaterial({ color: '#d1b16e' })); controller.add(line);
      controller.addEventListener('selectstart', () => {
        const rotation = new THREE.Matrix4().extractRotation(controller.matrixWorld); ray.ray.origin.setFromMatrixPosition(controller.matrixWorld); ray.ray.direction.set(0, 0, -1).applyMatrix4(rotation);
        const hit = ray.intersectObjects(pickables, true)[0];
        const associateHit = humanReady && ray.intersectObject(associateHitbox)[0];
        if (associateHit && (!hit || associateHit.distance < hit.distance)) { target = null; state.current.onAssociate?.(); return; }
        if (hit && hit.distance < 5) { state.current.onProduct(hit.object.userData.productId); return; }
        const point = ray.intersectObjects(floorTargets)[0]?.point;
        if (point && valid(point.x, point.z)) {
          if (!state.current.memberAccess && loungeArea(point.x, point.z)) { state.current.onLounge?.(); return; }
          rig.position.set(point.x, 0, point.z); target = null;
        }
      });
      const grip = renderer.xr.getControllerGrip(i); grip.add(controllerFactory.createControllerModel(grip)); rig.add(grip);
    }
    const api = {
      screenshot() {
        pipeline.render();
        renderer.domElement.toBlob(blob => {
          if (!blob) return;
          const url = URL.createObjectURL(blob), link = document.createElement('a');
          link.href = url; link.download = 'LMTLS-try-on-preview.png'; link.click();
          setTimeout(()=>URL.revokeObjectURL(url),1000);
        }, 'image/png');
      },
      cancelGesture() { human.cancelGesture(); },
      behavior(event, payload) { behavior.dispatch(event, payload); },
      service(mode) { if (behavior.snapshot().service === mode) return; behavior.dispatch('SERVICE', { service: mode }); if (mode === 'quiet') api.space(); },
      welcome() {
        if (!humanReady) { state.current.onWelcomeReady?.(); return; }
        const spot = [[-0.7, -1.8], [0.7, -1.8], [-1.8, 0], [1.8, 0]]
          .map(([x, z]) => new THREE.Vector3(rig.position.x + x, 0, rig.position.z + z))
          .find(p => associateValid(p.x, p.z));
        if (!spot) { state.current.onWelcomeReady?.(); return; }
        welcomePending = true; associateWaiting = false; agentTarget.copy(spot); behavior.dispatch('WALK');
      },
      present(product) { const zone = zones.find(z => z.id === product.showcase); gazeProduct = zone ? new THREE.Vector3(zone.x, 1.2, zone.z) : null; human.point(); behavior.dispatch('PRESENT'); },
      wait() { associateWaiting = true; associateSpeed = 0; target = null; human.cancelGesture(); behavior.dispatch('IDLE'); },
      resume() { associateWaiting = false; behavior.dispatch(escorting ? 'GUIDE' : 'WALK'); },
      speech(event) { human.speech(event); if (event === 'start') behavior.dispatch('SPEECH_START'); else if (event === 'stop') behavior.dispatch('SPEECH_END'); },
      localCharacter(file, remember = true) {
        if (file.name !== 'rp_carla_rigged_001.glb') throw new Error('Azure uses the approved Carla scanned model: rp_carla_rigged_001.glb.');
        if (tracing) throw new Error('Resume walking before loading a local associate.');
        fitting.setScan(null); human.dispose();
        const id = state.current.consultant.id;
        if (localCharacters.has(id)) URL.revokeObjectURL(localCharacters.get(id));
        localCharacterUrl = URL.createObjectURL(file); localCharacters.set(id, localCharacterUrl); human = loadPerson();
        if (remember) azureAsset(file).catch(() => onError('Azure loaded for this visit, but browser storage could not remember her.'));
      },
      async trace() {
        if (tracing) { traced?.stop(); traced = null; tracing = false; el.dataset.traceState = 'off'; return false; }
        if (renderer.xr.isPresenting) throw new Error('Exit VR before opening the stationary path-traced view.');
        el.dataset.traceState = 'preparing';
        try {
          const { createTracedView } = await import('./tracedView');
          if (disposed) return false;
          traced = createTracedView(renderer, scene, camera);
          traced.start(); tracing = true; el.dataset.traceState = 'active'; return true;
        } catch (error) { traced?.stop(); traced = null; el.dataset.traceState = 'off'; throw error; }
      },
      tryOn(product, variant) {
        escorting = false; associateWaiting = false; behavior.dispatch('WALK');
        if (!humanReady) { fitting.start(product, variant); fittingProduct = product; fitting.wear(product.kind); behavior.dispatch('TRY_ON'); state.current.onTryOnStage?.('wearing'); return; }
        fitting.start(product, variant); fittingProduct = product;
        if (trayJewel) { person.remove(trayJewel); disposeScene(trayJewel); }
        trayJewel = productModel(product, variant === 'White gold'); trayJewel.scale.setScalar(0.09); trayJewel.position.set(0, 1.13, 0.38); person.add(trayJewel); tray.visible = true;
        target = null;
        const front = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
        agentTarget.copy(rig.position).addScaledVector(front, 1.5); agentTarget.y = 0;
        if (!valid(agentTarget.x, agentTarget.z)) { agentTarget.set(rig.position.x - 1.4, 0, rig.position.z); }
        const displayZone = caseZones.find(zone => zone.id === product.showcase);
        if (displayZone) {
          const staff = casePoint(displayZone,0,-1.4), visitor = casePoint(displayZone,0,1.35);
          agentTarget.set(staff.x,0,staff.z);
          // Keep the clerk on the staff side; customers can approach using normal navigation.
          yaw = displayZone.rotation || 0;
        }
      },
      wear() { if (!fittingProduct) return; behavior.dispatch('TRY_ON'); fitting.wear(fittingProduct.kind); tray.visible = false; if (trayJewel) trayJewel.visible = false; state.current.onTryOnStage?.('wearing'); },
      fittingPhoto(canvas) { fitting.photo(canvas); },
      fittingRemovePhoto() { fitting.removePhoto(); },
      fittingSimilarHand(settings) { return fitting.similarHand(settings); },
      fittingRotateHand(settings) { fitting.rotateHand(settings); },
      fittingSwitchRing(product, variant) { fitting.switchRing(product, variant); },
      fittingAdjust(value) { fitting.adjust(value); },
      endFitting() { fitting.clear(); fittingProduct = null; tray.visible = false; if (trayJewel) trayJewel.visible = false; behavior.dispatch('IDLE'); },
      guide(id) {
        if (id === 'vip' && !state.current.memberAccess) { state.current.onLounge?.(); return; }
        const zone = zones.find(z => z.id === id); if (!zone) return;
        const beside = casePoint(zone, 1.5, 1.6);
        target = null; gazeProduct = new THREE.Vector3(zone.x, 1.2, zone.z);
        escortGoal = new THREE.Vector3(beside.x, 0, beside.z);
        if (person.position.distanceTo(rig.position) > 4) {
          const approach = [[-1.5,0],[1.5,0],[0,-1.5],[0,1.5]].map(([x,z]) => new THREE.Vector3(rig.position.x+x,0,rig.position.z+z)).find(p => associateValid(p.x,p.z));
          agentTarget.copy(approach || escortGoal);
        } else { agentTarget.copy(escortGoal); escortGoal = null; }
        welcomePending = false; guideArrival = id;
        associateWaiting = false; guidePointPending = true; escorting = true; behavior.dispatch('GUIDE');
      },
      enter() { entryPhase = 'done'; target = new THREE.Vector3(0, 0, 8.6); yaw = 0; pitch = 0; },
      entrance() { entryPhase = 'done'; rig.position.set(0, 0, 9); yaw = 0; pitch = 0; target = null; },
      exterior() { behavior.dispatch('EXIT'); escorting = false; greeted = false; welcomePending = false; guideArrival = null; entryPhase = 'idle'; rig.position.set(0, 0, 19); yaw = 0; pitch = -0.02; target = null; },
      call() { escorting=false; behavior.dispatch('WALK'); const closest = [...caseZones].sort((a,b)=>Math.hypot(a.x-rig.position.x,a.z-rig.position.z)-Math.hypot(b.x-rig.position.x,b.z-rig.position.z))[0]; const staff=casePoint(closest,0,-1.4); associateWaiting=false; agentTarget.set(staff.x,0,staff.z); },
      space() { welcomePending = false; guideArrival = null; escorting = false; escortGoal = null; target = null; gazeProduct = null; associateWaiting = false; human.cancelGesture(); guidePointPending = false; api.endFitting(); agentTarget.copy(associateHome); behavior.dispatch('RETURN'); },
      joystick(x, y) { joystick.x = x; joystick.y = y; target = null; },
      lock() { renderer.domElement.requestPointerLock?.(); },
      async vr() {
        if (!navigator.xr || !await navigator.xr.isSessionSupported('immersive-vr')) throw new Error('WebXR VR is not available here. Open this boutique over HTTPS in a compatible headset browser.');
        const session = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'hand-tracking'] });
        renderer.xr.setReferenceSpaceType('local-floor'); await renderer.xr.setSession(session);
      },
    };
    apiRef.current = api; runtime.current = api;
    batchArchitecture(scene, floorTargets);
    azureAsset().then(file => { if (file && !disposed && !localCharacterUrl) api.localCharacter(file, false); }).catch(() => {});
    renderer.setAnimationLoop(time => {
      if (document.hidden) { lastTime = time; return; }
      if (tracing) { el.dataset.traceSamples = String(traced.render()); lastTime = time; return; }
      const dt = Math.min((time - lastTime) / 1000 || 0, 0.1); lastTime = time; tick++;
      // A single planar reflection is reserved for larger non-XR viewports.
      floorReflection.visible = false;
      if (characterResolved && lastProducts !== state.current.products) refreshProducts();
      if (currentConsultant !== state.current.consultant.id) {
        localCharacterUrl = localCharacters.get(state.current.consultant.id) || null;
        fitting.setScan(null); human.dispose(); human = loadPerson();
        currentConsultant = state.current.consultant.id; skin.color.set(state.current.consultant.skin); hair.material.color.set(state.current.consultant.hair);
        person.remove(nameplate); disposeScene(nameplate); nameplate = label(state.current.consultant.name, 0.15); nameplate.position.y = 1.99; person.add(nameplate);
      }
      const opening = state.current.entered && entryPhase === 'done';
      if (!state.current.paused) doorOpen = THREE.MathUtils.damp(doorOpen, opening ? 1 : 0, 2.2, dt);
      doors.forEach(({ door, side }) => door.rotation.y = side * doorOpen * Math.PI * 0.48);
      if (state.current.paused) keys.clear();
      if (state.current.entered && !state.current.paused && !fittingProduct && entryPhase !== 'reach' && !renderer.xr.isPresenting) {
        let forward = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - joystick.y;
        let right = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) + joystick.x;
        const length = Math.max(1, Math.hypot(forward, right)); forward /= length; right /= length;
        move((-Math.sin(yaw) * forward + Math.cos(yaw) * right) * dt * 3.2, (-Math.cos(yaw) * forward - Math.sin(yaw) * right) * dt * 3.2);
        if (target) {
          direction.copy(target).sub(rig.position); direction.y = 0;
          if (direction.length() < 0.12) target = null;
          else { const step = Math.min(direction.length(), dt * 2.7); direction.normalize(); const before = rig.position.clone(); move(direction.x * step, direction.z * step); if (before.distanceTo(rig.position) < 0.0001) target = null; }
        }
      }
      const nearbyCase = caseZones.find(zone => { const front=casePoint(zone,0,1.35); return Math.hypot(rig.position.x-front.x,rig.position.z-front.z)<0.8; });
      if (nearbyCase && !dragging && !document.pointerLockElement && Math.abs(yaw-(nearbyCase.rotation||0)) < 0.65 && !fittingProduct) {
        const down = -Math.atan2(1.68 - 1.3, Math.hypot(rig.position.x-nearbyCase.x,rig.position.z-nearbyCase.z));
        pitch = THREE.MathUtils.damp(pitch, down, 2, dt);
      }
      camera.rotation.set(pitch, yaw, 0, 'YXZ');
      if (escortGoal && person.position.distanceTo(agentTarget) < 0.5) { agentTarget.copy(escortGoal); escortGoal = null; routeKey = ''; }
      const nextRouteKey = `${agentTarget.x.toFixed(2)},${agentTarget.z.toFixed(2)}`;
      if (nextRouteKey !== routeKey) {
        routeKey = nextRouteKey;
        associateWaypoints = associateRoute(person.position, agentTarget, associateValid);
        routeFailed = !associateWaypoints.length && person.position.distanceTo(agentTarget) > 0.5;
        if (routeFailed) onError('Azure cannot reach that position. You can still open the product directly from Collections.');
        if (associateWaypoints.length) { const last = associateWaypoints.at(-1); agentTarget.set(last.x, 0, last.z); routeKey = `${agentTarget.x.toFixed(2)},${agentTarget.z.toFixed(2)}`; }
      }
      while (associateWaypoints.length && Math.hypot(person.position.x - associateWaypoints[0].x, person.position.z - associateWaypoints[0].z) < 0.12) associateWaypoints.shift();
      const waypoint = associateWaypoints[0];
      const destination = waypoint ? new THREE.Vector3(waypoint.x, 0, waypoint.z) : routeFailed ? person.position : agentTarget;
      const diff = destination.clone().sub(person.position);
      const remaining = diff.length();
      const moveYaw = Math.atan2(diff.x, diff.z);
      const followingDistance = person.position.distanceTo(rig.position);
      const waitingForCustomer = escorting && !escortGoal && followingDistance > 4.5;
      const canMove = behavior.snapshot().canMove && !associateWaiting && !state.current.paused && !waitingForCustomer;
      const routeDistance = associateWaypoints.slice(1).reduce((total, p, i) => total + Math.hypot(p.x - associateWaypoints[i].x, p.z - associateWaypoints[i].z), remaining);
      const customerYaw = Math.atan2(rig.position.x - person.position.x, rig.position.z - person.position.z);
      const motion = associateMotion({ yaw: person.rotation.y, moveYaw, customerYaw, distance: routeDistance, speed: associateSpeed, canMove, dt });
      associateSpeed = motion.speed;
      person.rotation.y = motion.yaw;
      let walking = false;
      if (canMove && remaining > 0.1 && associateSpeed > 0.015) {
        diff.normalize(); const step = Math.min(remaining, associateSpeed * dt);
        const nx = person.position.x + diff.x * step, nz = person.position.z + diff.z * step;
        if (associateValid(nx, nz) && Math.hypot(nx-rig.position.x,nz-rig.position.z) > 0.85) { person.position.set(nx, 0, nz); walking = true; }
        else associateSpeed = 0;
      }
      const arrived = remaining <= 0.1 && !associateWaypoints.length && !routeFailed;
      if (arrived && behavior.snapshot().canMove) behavior.dispatch('ARRIVE');
      const facingCustomer = Math.abs(Math.atan2(Math.sin(customerYaw - person.rotation.y), Math.cos(customerYaw - person.rotation.y))) < 0.2;
      if (welcomePending && (arrived || routeFailed) && facingCustomer && !state.current.paused) {
        welcomePending = false; state.current.onWelcomeReady?.();
      }
      if (guideArrival && arrived && followingDistance < 3.2 && facingCustomer && !state.current.paused && !state.current.speaking) {
        const id = guideArrival; guideArrival = null; escorting = false;
        if (guidePointPending) { human.point(); guidePointPending = false; }
        state.current.onGuideArrive?.(id);
      }
      if (fitting.phase === 'approaching' && person.position.distanceTo(agentTarget) < 0.15) { fitting.present(); state.current.onTryOnStage?.('presented'); }
      head.rotation.z = 0;
      limbs.forEach((limb, i) => limb.rotation.x = walking ? Math.sin(time / 230 + i * Math.PI) * 0.12 : 0);
      if (tray.visible) { limbs[1].rotation.x = -0.7; limbs[3].rotation.x = -0.7; }
      mouth.scale.y = 0.16;
      const useHuman = humanReady;
      if (!greeted && state.current.entered && rig.position.z < 10.8 && !target && characterResolved && !state.current.paused) {
        greeted = true; state.current.onInside?.();
      }
      person.visible = useHuman;
      placeholderParts.forEach(o => o.visible = false);
      human.update(time, dt, walking, tray.visible, useHuman, walking ? null : gazeProduct && state.current.speaking && Math.floor(time / 3000) % 2 ? gazeProduct : camera.getWorldPosition(new THREE.Vector3()), walking ? associateSpeed : 0);
      el.dataset.azureState = behavior.snapshot().state;
      el.dataset.waitingForCustomer = String(waitingForCustomer);
      el.dataset.associatePosition = `${person.position.x.toFixed(2)},${person.position.z.toFixed(2)}`;
      el.dataset.associateFacingCustomer = String(facingCustomer);
      el.dataset.associateAnimation = person.children.find(o => o.userData.animationState)?.userData.animationState || 'loading';
      el.dataset.associateMotion = walking ? 'walking' : remaining > 0.1 ? 'turning-or-blocked' : tray.visible ? 'presenting' : 'idle';
      if (tray.visible) {
        const supported = human.trayPosition();
        if (supported) {
          human.contactTray(supported);
          tray.position.copy(supported);
          if (trayJewel) trayJewel.position.copy(supported).add(new THREE.Vector3(0, 0.1, 0));
          el.dataset.traySupport = 'hands';
        } else {
          tray.position.set(0, 1.03, 0.38);
          if (trayJewel) trayJewel.position.set(0, 1.13, 0.38);
          el.dataset.traySupport = 'fixed';
        }
      }
      if (tick % 5 === 0) { state.current.onPosition?.({ x: rig.position.x, z: rig.position.z }); el.dataset.entryPhase = entryPhase; el.dataset.positionZ = rig.position.z.toFixed(2); }
      for (const object of displays.children) {
        if (object.userData.displayJewel) object.visible = Math.hypot(object.position.x - rig.position.x, object.position.z - rig.position.z) < 7;
      }
      pipeline.render();
      if (tick % 60 === 0) { el.dataset.renderTriangles = String(renderer.info.render.triangles); el.dataset.renderCalls = String(renderer.info.render.calls); }
    });
    onReady();
    return () => {
      disposed = true;
      localCharacters.forEach(url => URL.revokeObjectURL(url)); localCharacters.clear();
      traced?.stop();
      renderer.setAnimationLoop(null); observer.disconnect(); window.removeEventListener('keydown', keydown); window.removeEventListener('keyup', keyup); window.removeEventListener('blur', blur);
      renderer.domElement.removeEventListener('pointerdown', down); renderer.domElement.removeEventListener('pointermove', look); renderer.domElement.removeEventListener('pointerup', up);
      pipeline.dispose(); human.dispose(); fitting.dispose(); floorReflection.dispose(); disposeScene(scene); env.dispose(); renderer.dispose(); renderer.domElement.remove(); apiRef.current = null;
    };
  }, []);
  useEffect(() => { if (entered) runtime.current?.enter(); }, [entered]);
  useEffect(() => { if (command) runtime.current?.guide(command.zone); }, [command]);
  return <div ref={host} className="boutique-canvas" aria-label="Interactive three-dimensional LMTLS boutique. Use WASD to move, drag to look, or use the accessible Collections button." />;
}
