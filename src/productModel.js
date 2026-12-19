import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'meshoptimizer';
import { jewelry, disposeScene } from './jewelry';

const models = new Map();
let loadQueue = Promise.resolve();
function cachedModel(url) {
  if (!models.has(url)) {
    const pending = loadQueue.then(() => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url)).then(gltf => {
      gltf.scene.traverse(o => {
        if (!o.isMesh) return;
        o.userData.sharedGeometry = true;
        o.geometry.computeBoundingBox(); o.geometry.computeBoundingSphere();
      });
      return gltf.scene;
    }).catch(error => { models.delete(url); throw error; });
    models.set(url, pending);
    // Decode one dense CAD model at a time to limit peak allocations.
    loadQueue = pending.catch(() => {});
  }
  return models.get(url);
}

export function productModel(product, white = false, onLoaded, onError, display = false) {
  if (!product?.assetUrl) { const model = jewelry(product?.kind, white); onLoaded?.(model); return model; }
  const root = new THREE.Group(); root.userData.loading = true;
  const originalRing = /^(queen-[1-4]kt|king-1kt)$/.test(product.id || '');
  // Full evaluated CAD alternates are ~160–710 MB and are not shipped in the production repo.
  const detailed = import.meta.env.DEV && !display;
  const assetUrl = originalRing ? `/models/${product.id}${detailed ? '-verified' : ''}.glb${detailed ? '?v=visible-assembly-2' : ''}` : product.assetUrl;
  cachedModel(assetUrl).then(template => {
    if (root.userData.disposed) return;
    const instance = template.clone(true);
    instance.traverse(o => {
      if (!o.isMesh) return;
      o.material = Array.isArray(o.material) ? o.material.map(m => m.clone()) : o.material.clone();
      o.castShadow = !originalRing; o.receiveShadow = true;
      o.userData.productId = product.id;
      if (o.material?.name === 'stone') {
        o.material.dispose();
        o.material = display
          ? new THREE.MeshPhysicalMaterial({ color: '#eef5ff', roughness: 0.08, metalness: 0.2, clearcoat: 1 })
          : new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.025, metalness: 0, transmission: 0.92, ior: 2.417, thickness: 0.006, clearcoat: 0 });
      } else if (white && o.material?.color) o.material.color.set('#dfe1e1');
    });
    root.add(instance); root.userData.loading = false;
    onLoaded?.(root);
  }).catch(error => { root.userData.loadError = true; console.error('Jewelry load failed', product.id, error.message); onError?.('The jewelry model could not load. Please retry.'); });
  return root;
}

export function detailedCaseModel(product, onLoaded) {
  const holder = new THREE.Group();
  let asset = null;
  holder.userData.detailState = 'unloaded';
  holder.userData.setDetailVisible = visible => {
    if (visible && !asset) {
      holder.userData.detailState = 'loading';
      asset = productModel(product, false, () => {
        if (holder.userData.disposed || !asset) return;
        holder.userData.detailState = 'loaded'; onLoaded(holder);
      }, () => { holder.userData.detailState = 'failed'; });
      holder.add(asset);
    } else if (!visible && asset && holder.userData.detailState !== 'loading') {
      holder.remove(asset); disposeScene(asset); asset = null; holder.userData.detailState = 'unloaded';
    }
  };
  return holder;
}
