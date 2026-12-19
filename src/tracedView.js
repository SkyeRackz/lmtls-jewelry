import * as THREE from 'three';
import { WebGLPathTracer } from 'three-gpu-pathtracer';

// A stationary, progressively refined view of the current boutique, not a prerecorded image.
export function createTracedView(renderer, scene, camera) {
  let tracer, snapshot;
  const ownedMaterials = [];
  let environment;
  return {
    start() {
      snapshot = scene.clone(true);
      const remove = [];
      snapshot.traverse(o => {
        if (!o.visible || o.isReflector || o.isCamera || o.userData.firstPersonOnly) remove.push(o);
        if (o.isMesh && !o.isReflector) {
          const convert = mat => {
            if (mat.isShaderMaterial) { const m = new THREE.MeshStandardMaterial({ color: '#08090a', roughness: 0.23 }); ownedMaterials.push(m); return m; }
            if (mat.isMeshBasicMaterial) { const m = new THREE.MeshStandardMaterial({ color: mat.color, map: mat.map, transparent: mat.transparent, opacity: mat.opacity, emissive: mat.map ? '#000000' : mat.color, emissiveIntensity: mat.map ? 0 : 1 }); ownedMaterials.push(m); return m; }
            return mat;
          };
          o.material = Array.isArray(o.material) ? o.material.map(convert) : convert(o.material);
        }
      });
      remove.forEach(o => o.removeFromParent());
      const pixels = new Float32Array(32 * 16 * 4);
      for (let i = 0; i < pixels.length; i += 4) { pixels[i] = 0.025; pixels[i+1] = 0.028; pixels[i+2] = 0.035; pixels[i+3] = 1; }
      environment = new THREE.DataTexture(pixels, 32, 16, THREE.RGBAFormat, THREE.FloatType);
      environment.mapping = THREE.EquirectangularReflectionMapping; environment.needsUpdate = true;
      snapshot.environment = environment;
      tracer = new WebGLPathTracer(renderer);
      tracer.renderScale = 0.6;
      tracer.minSamples = 1;
      tracer.renderDelay = 0;
      tracer.fadeDuration = 300;
      tracer.bounces = 6;
      tracer.textureSize.set(512, 512);
      tracer.setScene(snapshot, camera);
    },
    render() { tracer?.renderSample(); return Math.floor(tracer?.samples || 0); },
    stop() { tracer?.dispose(); tracer = null; ownedMaterials.splice(0).forEach(m => m.dispose()); environment?.dispose(); snapshot = null; },
  };
}
