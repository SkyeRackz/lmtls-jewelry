import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { disposeScene } from './jewelry';
import { productModel } from './productModel';

export default function JewelView({ kind, product, variant, compact = false }) {
  const host = useRef(), api = useRef();
  const [status, setStatus] = useState('Loading design…'), [attempt, setAttempt] = useState(0);
  const [faithful, setFaithful] = useState(false);
  useEffect(() => {
    const el = host.current; let renderer, stopped = false;
    setStatus('Loading design…');
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); }
    catch { setStatus('3D preview unavailable on this device.'); return; }
    renderer.setPixelRatio(Math.min(devicePixelRatio, compact ? 1 : 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1;
    renderer.setSize(Math.max(1, el.clientWidth), Math.max(1, el.clientHeight)); el.appendChild(renderer.domElement);
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(35, 1, 0.01, 100);
    camera.position.set(0, 0, 4);
    const pmrem = new THREE.PMREMGenerator(renderer), room = new RoomEnvironment(), env = pmrem.fromScene(room, 0.04);
    scene.environment = env.texture; room.dispose(); pmrem.dispose();
    scene.add(new THREE.HemisphereLight('#fff8ee', '#333940', 1.4));
    const light = new THREE.DirectionalLight('#ffffff', 2.5); light.position.set(2, 4, 3); scene.add(light);
    const controls = new OrbitControls(camera, renderer.domElement); controls.enablePan = false; controls.enableZoom = !compact; controls.enableRotate = !compact; controls.enableDamping = true;
    const holder = new THREE.Group(); scene.add(holder);
    let radius = 1, loaded = false;
    function frame(direction = new THREE.Vector3(0.35, 0.22, 1)) {
      const fov = Math.min(THREE.MathUtils.degToRad(camera.fov), 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * camera.aspect));
      const distance = radius / Math.sin(fov / 2) * 1.08;
      camera.position.copy(direction.normalize().multiplyScalar(distance)); controls.target.set(0, 0, 0);
      controls.minDistance = radius * 1.05; controls.maxDistance = radius * 12; camera.near = radius / 100; camera.updateProjectionMatrix(); controls.update();
    }
    const model = productModel(faithful && import.meta.env.DEV ? { ...product, assetUrl: `/models/${product.id}-verified.glb` } : product || { kind }, variant === 'White gold', asset => {
      if (stopped) return;
      const bounds = new THREE.Box3().setFromObject(asset), center = bounds.getCenter(new THREE.Vector3());
      radius = Math.max(0.01, bounds.getBoundingSphere(new THREE.Sphere()).radius);
      asset.position.sub(center); loaded = true; frame(); setStatus(''); el.dataset.modelLoaded = 'true';
    }, error => !stopped && setStatus(error)); holder.add(model);
    api.current = { frame };
    const resize = new ResizeObserver(() => { if (!el.clientWidth || !el.clientHeight) return; renderer.setSize(el.clientWidth, el.clientHeight); camera.aspect = el.clientWidth / el.clientHeight; camera.updateProjectionMatrix(); if (loaded) frame(); }); resize.observe(el);
    let visible = true; const observer = new IntersectionObserver(entries => visible = entries[0].isIntersecting); observer.observe(el);
    renderer.setAnimationLoop(() => { if (!visible || document.hidden) return; controls.update(); renderer.render(scene, camera); });
    return () => { stopped = true; renderer.setAnimationLoop(null); resize.disconnect(); observer.disconnect(); controls.dispose(); disposeScene(scene); env.dispose(); renderer.dispose(); renderer.domElement.remove(); api.current = null; };
  }, [kind, product?.assetUrl, variant, compact, attempt, faithful]);
  return <>{!compact && import.meta.env.DEV && product?.assetUrl && <div className="notice"><button className="outline-button" onClick={() => setFaithful(v => !v)}>{faithful ? "Return to lightweight display" : "Inspect evaluated Blender geometry"}</button><p>{faithful ? "No decimation; original evaluated mesh and split normals. Material rendering still differs from Blender." : "Lightweight showroom copy. Detailed geometry download is 186–318 MiB and requires substantial memory."}</p></div>}<div style={{ position: 'relative', width: '100%', height: compact ? '100%' : undefined }}><div className={`jewel-view ${compact ? 'compact' : ''}`} ref={host} aria-label="Jewelry inspection"/>{status && <span role="status" style={{ position: 'absolute', left: 12, top: 12, fontSize: 11 }}>{status}{status.includes('could not') && <button onClick={() => setAttempt(a => a + 1)}>Retry</button>}</span>}</div>{!compact && <div className="capture-actions">{[['Front', [0, 0, 1]], ['Side', [1, 0, 0]], ['Top', [0, 1, 0.01]], ['Reset view', [0.35, 0.22, 1]]].map(([name, direction]) => <button className="text-button" key={name} onClick={() => api.current?.frame(new THREE.Vector3(...direction))}>{name}</button>)}</div>}</>;
}
