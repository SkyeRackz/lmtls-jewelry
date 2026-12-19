import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';

export function stoneReflection() {
  const shader = {
    ...Reflector.ReflectorShader,
    uniforms: THREE.UniformsUtils.clone(Reflector.ReflectorShader.uniforms),
    vertexShader: Reflector.ReflectorShader.vertexShader
      .replace('varying vec4 vUv;', 'varying vec4 vUv; varying vec3 eyeDirection; varying vec3 surfaceNormal;')
      .replace('vUv = textureMatrix', 'eyeDirection = -(modelViewMatrix * vec4(position, 1.0)).xyz; surfaceNormal = normalize(normalMatrix * normal); vUv = textureMatrix'),
    fragmentShader: Reflector.ReflectorShader.fragmentShader
      .replace('varying vec4 vUv;', 'varying vec4 vUv; varying vec3 eyeDirection; varying vec3 surfaceNormal;')
      .replace('gl_FragColor = vec4( blendOverlay( base.rgb, color ), 1.0 );', `
        float facing = abs(dot(normalize(eyeDirection), normalize(surfaceNormal)));
        float fresnel = 0.035 + 0.28 * pow(1.0 - facing, 5.0);
        gl_FragColor = vec4(base.rgb, fresnel);
      `),
  };
  const reflection = new Reflector(new THREE.PlaneGeometry(17.6, 23.5), {
    textureWidth: 768, textureHeight: 768, multisample: 0, clipBias: 0.003, shader,
  });
  reflection.rotation.x = -Math.PI / 2;
  reflection.position.set(0, -0.021, 0);
  reflection.material.transparent = true;
  reflection.material.depthWrite = false;
  reflection.renderOrder = 1;
  const update = reflection.onBeforeRender;
  reflection.onBeforeRender = function(renderer, scene, camera) {
    // Camera-attached try-on props should not appear as floating objects in the floor.
    const props = [];
    scene.traverse(o => { if (o.userData.firstPersonOnly && o.visible) { props.push(o); o.visible = false; } });
    try { update.call(this, renderer, scene, camera); }
    finally { props.forEach(o => o.visible = true); }
  };
  return reflection;
}
