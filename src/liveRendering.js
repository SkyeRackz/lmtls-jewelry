import * as THREE from 'three';

export function liveRendering(renderer, scene, camera, element) {
  // Walking uses a single pass. Stationary path tracing remains explicitly opt-in.
  return {
    resize() {},
    render() { renderer.render(scene, camera); },
    dispose() {},
  };
}

export function photographicBlackMarble(white = false) {
  const texture = new THREE.TextureLoader().load('/materials/marble_01-color.jpg', loaded => {
    const canvas = document.createElement('canvas'); canvas.width = loaded.image.width; canvas.height = loaded.image.height;
    const context = canvas.getContext('2d'); context.drawImage(loaded.image, 0, 0);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const v = (pixels.data[i] * 0.2126 + pixels.data[i+1] * 0.7152 + pixels.data[i+2] * 0.0722) / 255;
      const vein = Math.pow(1 - v, 4);
      if (white) {
        pixels.data[i] = 241 - vein * 116; pixels.data[i+1] = 240 - vein * 115; pixels.data[i+2] = 237 - vein * 112;
      } else {
        pixels.data[i] = 9 + vein * 116; pixels.data[i+1] = 9 + vein * 84; pixels.data[i+2] = 9 + vein * 43;
      }
    }
    context.putImageData(pixels, 0, 0); loaded.image = canvas; loaded.needsUpdate = true;
  });
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  const material = new THREE.MeshPhysicalMaterial({ map: texture, roughness: 0.29, metalness: 0, clearcoat: 0.3, clearcoatRoughness: 0.2, envMapIntensity: 0.3 });
  // Retain the photograph's irregular mineral structure, graded to black with fine warm veins.
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 stonePosition; varying vec3 stoneNormal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nstonePosition = (modelMatrix * vec4(position, 1.0)).xyz; stoneNormal = normalize(mat3(modelMatrix) * normal);');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 stonePosition; varying vec3 stoneNormal;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
      vec3 weights = pow(abs(normalize(stoneNormal)), vec3(8.0));
      weights /= max(dot(weights, vec3(1.0)), 0.0001);
      vec3 mineral = texture2D(map, stonePosition.yz * 0.32).rgb * weights.x
        + texture2D(map, stonePosition.xz * 0.32).rgb * weights.y
        + texture2D(map, stonePosition.xy * 0.32).rgb * weights.z;
      diffuseColor.rgb *= mineral;
    `);
  };
  material.customProgramCacheKey = () => `photographic-marble-${white ? 'white' : 'black'}-v2`;
  return material;
}
