import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { disposeScene } from './jewelry';
import { createSpeechMotion } from './speechMotion';
import { gazeAngles, handSupportedTray } from './associatePose';
import { solveArmContact, solveRelaxedArm } from './armContact';
import { createAssociateAnimation } from './associateAnimation';
import { createAzureIdle } from './azureIdle';
import { createConversationGesture } from './conversationGesture';

export function loadHumanConsultant(parent, ready, identifier = 'elena', onError = () => {}, localUrl = null) {
  // Rejected generated characters must never be used as a loading or error fallback.
  if (!localUrl) return {
    point() {}, cancelGesture() {}, contactTray() { return null; },
    trayPosition() { return null; }, speech() {}, update() {}, dispose() {},
  };
  let model, disposed = false, mixer, animation;
  const actions = {};
  const speech = createSpeechMotion();
  const idle = createAzureIdle();
  const conversationGesture = createConversationGesture();
  let pointUntil = 0;
  let relaxedArms = 0;
  let viseme = null;
  let talking = false, expression = 0;
  const relaxedPose = {};
  const restingFingers = [];
  const bones = {}, rests = {}, poseRotations = {}, overlayBases = {};
  new GLTFLoader().load(localUrl, gltf => {
    if (disposed) { disposeScene(gltf.scene); return; }
    model = gltf.scene;
    const bounds = new THREE.Box3().setFromObject(model), size = bounds.getSize(new THREE.Vector3());
    model.scale.setScalar(1.72 / size.y);
    const scaled = new THREE.Box3().setFromObject(model); model.position.y -= scaled.min.y;
    model.traverse(o => {
      if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
      if (o.isBone) { const name = o.name.replace(/\./g, ''); bones[name] = o; rests[name] = o.quaternion.clone(); }
      if (o.isBone && /^(index|middle|ring|pinky)_0[123]_[lr]$/.test(o.name)) restingFingers.push(o.name);
    });
    if (localUrl) {
      mixer = new THREE.AnimationMixer(model);
      gltf.animations.forEach(clip => {
        if (!['Idle', 'Walk', 'Present', 'Point'].includes(clip.name)) return;
        const bodyClip = clip.clone();
        bodyClip.tracks = bodyClip.tracks.filter(track => !/jaw|eyelid|eye_|mouth_|eyebrow/.test(track.name));
        actions[clip.name] = mixer.clipAction(bodyClip);
        if (clip.name === 'Walk') {
          const carry = bodyClip.clone(); carry.name = 'CarryWalk';
          const presentation = gltf.animations.find(c => c.name === 'Present');
          if (presentation) {
            const upperBody = /shoulder|upperarm|lowerarm|hand_|thumb|index_|middle_|ring_|pinky/;
            carry.tracks = carry.tracks.filter(t => !upperBody.test(t.name));
            for (const track of presentation.tracks.filter(t => upperBody.test(t.name))) {
              const value = Array.from(track.createInterpolant().evaluate(presentation.duration * 0.5));
              carry.tracks.push(new track.constructor(track.name, [0, carry.duration], [...value, ...value]));
            }
            actions.CarryWalk = mixer.clipAction(carry);
          }
        }
      });
      animation = createAssociateAnimation(mixer, actions);
      animation.update({ walking:false, presenting:false, pointing:false, speed:0, dt:0 });
    }
    parent.add(model); ready(model);
  }, undefined, onError);
  const rotation = new THREE.Quaternion(), euler = new THREE.Euler();
  function pose(name, x, y, z, dt, response = 7) {
    name = name.replace(/\./g, '');
    if (!bones[name]) return;
    rotation.setFromEuler(euler.set(x, y, z)); rotation.premultiply(rests[name]);
    const smoothed = poseRotations[name] ||= rests[name].clone();
    smoothed.slerp(rotation, 1 - Math.exp(-response * dt));
    bones[name].quaternion.copy(smoothed);
  }
  return {
    point(duration = 2200) { pointUntil = performance.now() + duration; },
    cancelGesture() { pointUntil = 0; },
    contactTray(center) {
      if (!mixer || !model) return null;
      parent.updateWorldMatrix(true, true);
      const errors = [];
      for (const [side, sign] of [['l', 1], ['r', -1]]) {
        const target = parent.localToWorld(center.clone().add(new THREE.Vector3(sign * 0.20, -0.025, 0)));
        errors.push(solveArmContact([bones['lowerarm_' + side], bones['upperarm_' + side]], bones['hand_' + side], target));
      }
      return errors;
    },
    trayPosition() {
      if (!mixer || !bones.hand_l || !bones.hand_r) return null;
      parent.updateWorldMatrix(true, true);
      return handSupportedTray(bones.hand_l.getWorldPosition(new THREE.Vector3()), bones.hand_r.getWorldPosition(new THREE.Vector3()), parent);
    },
    speech(event) {
      if (typeof event === 'object' && event.type === 'viseme') { viseme = event.value; return; }
      if (event === 'start') { talking = true; speech.start(); conversationGesture.start(performance.now()); }
      else if (event === 'boundary') { speech.boundary(performance.now()); conversationGesture.boundary(performance.now()); }
      else {
        talking = false; speech.stop(); conversationGesture.stop(); viseme = null;
        for (const name of ['jaw', 'mouth_l', 'mouth_r']) {
          if (bones[name]) bones[name].quaternion.copy(rests[name]);
          if (poseRotations[name]) poseRotations[name].copy(rests[name]);
        }
      }
    },
    update(time, dt, walking, presenting, visible, customerPosition = null, speed = 1.2) {
      if (!model) return;
      model.visible = visible;
      if (!visible) return;
      if (mixer) {
        // Remove last frame's procedural offsets before evaluating the next pose.
        for (const [name, base] of Object.entries(overlayBases)) bones[name].quaternion.copy(base);
        const gesture = performance.now() < pointUntil && !walking && !presenting;
        const state = animation.update({ walking, presenting, pointing:gesture, speed, dt });
        for (const name of ['spine_01', 'spine_03', 'head', 'upperarm_l', 'lowerarm_l', 'upperarm_r', 'lowerarm_r', 'hand_l', 'hand_r', ...restingFingers]) {
          if (bones[name]) (overlayBases[name] ||= new THREE.Quaternion()).copy(bones[name].quaternion);
        }
        relaxedArms = THREE.MathUtils.damp(relaxedArms, !walking && !presenting && !gesture ? 1 : 0, 5, dt);
        expression = THREE.MathUtils.damp(expression, talking && !walking && !presenting && !gesture ? conversationGesture.sample(performance.now()) : 0, 6, dt);
        // A small settled torso offset avoids a square, military-straight posture.
        if (bones.spine_01) {
          bones.spine_01.rotateY(0.012 * relaxedArms);
          bones.spine_01.rotateZ(0.025 * relaxedArms);
        }
        for (const name of restingFingers) {
          const joint = Number(name.split('_')[1]);
          bones[name].rotateZ((name.endsWith('_l') ? 1 : -1) * [0.10, 0.16, 0.09][joint - 1] * relaxedArms);
        }
        if (relaxedArms > 0.001) {
          parent.updateWorldMatrix(true, true);
          for (const [side, sign] of [['l', 1], ['r', -1]]) {
            const chain = [bones['lowerarm_' + side], bones['upperarm_' + side]];
            if (chain.some(bone => !bone) || !bones['hand_' + side]) continue;
            const authored = chain.map(bone => bone.quaternion.clone());
            const emphasis = expression * (side === 'r' ? 1 : 0.12);
            const drift = Math.sin(time / 4200 + sign * 0.8);
            const target = parent.localToWorld(new THREE.Vector3(
              sign * (0.065 + emphasis * 0.14 + drift * 0.0015),
              (side === 'l' ? 1.10 : 1.065) + emphasis * 0.07,
              (side === 'l' ? 0.27 : 0.23) + emphasis * 0.10,
            ));
            const pole = new THREE.Vector3(sign * 0.65, 0, -1).transformDirection(parent.matrixWorld);
            solveRelaxedArm(chain[1], chain[0], bones['hand_' + side], target, pole);
            if (!relaxedPose[side]) relaxedPose[side] = authored.map(value => value.clone());
            chain.forEach((bone, index) => {
              relaxedPose[side][index].slerp(bone.quaternion, 1 - Math.exp(-8 * dt));
              bone.quaternion.slerpQuaternions(authored[index], relaxedPose[side][index], relaxedArms);
            });
            // Loose overlapping hands at waist height; the speaking hand opens away.
            const hand = bones['hand_' + side];
            hand.updateWorldMatrix(true, false);
            const fingers = new THREE.Vector3(-sign, -0.65 - emphasis * 0.2, emphasis * 0.6).normalize();
            const palm = new THREE.Vector3(0, -0.55, -1);
            palm.addScaledVector(fingers, -palm.dot(fingers)).normalize();
            // The right hand's bone axes are mirrored: fingers extend along -X.
            fingers.multiplyScalar(sign); palm.multiplyScalar(sign);
            const across = new THREE.Vector3().crossVectors(fingers, palm).normalize();
            const orientation = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(fingers, palm, across));
            orientation.premultiply(parent.getWorldQuaternion(new THREE.Quaternion()));
            orientation.premultiply(hand.parent.getWorldQuaternion(new THREE.Quaternion()).invert());
            const key = 'wrist_' + side;
            if (!relaxedPose[key]) relaxedPose[key] = hand.quaternion.clone();
            relaxedPose[key].slerp(orientation, 1 - Math.exp(-7 * dt));
            hand.quaternion.slerp(relaxedPose[key], relaxedArms);
          }
        }
        const micro = idle.sample(time);
        const blink = micro.blink;
        pose('eyelid_l', blink, 0, 0, dt);
        pose('eyelid_r', blink, 0, 0, dt);
        if (customerPosition && bones.head) {
          parent.updateWorldMatrix(true, true);
          const headPosition = parent.worldToLocal(bones.head.getWorldPosition(new THREE.Vector3()));
          const target = parent.worldToLocal(customerPosition.clone());
          const gaze = gazeAngles(target, headPosition);
          pose('head', gaze.pitch * 0.6 + 0.025 * expression, gaze.yaw * 0.6, Math.sin(time / 3100) * 0.008, dt, 4);
          pose('eye_l', gaze.pitch * 0.4, gaze.yaw * 0.4 + micro.gazeYaw, 0, dt, 16);
          pose('eye_r', gaze.pitch * 0.4, gaze.yaw * 0.4 + micro.gazeYaw, 0, dt, 16);
        }
        if (bones.spine_03) bones.spine_03.rotateX(micro.breath);
        const mouthShapes = { X: [0,0], A: [0,0], B: [0.02,0.008], C: [0.055,0.012], D: [0.085,0.012], E: [0.04,-0.012], F: [0.025,-0.018], G: [0.012,0.006], H: [0.04,0.008] };
        const mouthShape = viseme && mouthShapes[viseme];
        const jawOpening = talking ? (mouthShape ? mouthShape[0] : speech.sample(performance.now())) : 0;
        const mouthWidth = talking ? (mouthShape ? mouthShape[1] : jawOpening * 0.14) : 0;
        // Carla's hinge is local -Z (world +X), not local X.
        pose('jaw', 0, 0, -jawOpening, dt, 24);
        pose('mouth_l', 0, mouthWidth, 0, dt, 20);
        pose('mouth_r', 0, -mouthWidth, 0, dt, 20);
        model.userData.jawOpening = jawOpening;
        model.userData.animationState = state;
        return;
      }
      const stride = walking ? Math.sin(time / 260) * 0.25 : 0;
      for (const [side, sign] of [['L', 1], ['R', -1]]) {
        pose(`upperarm01.${side}`, presenting ? -0.65 : stride * -sign * 0.45, 0, sign * 0.18, dt);
        pose(`lowerarm01.${side}`, presenting ? -0.8 : -0.12, 0, 0, dt);
        pose(`upperleg01.${side}`, stride * sign, 0, 0, dt);
        pose(`lowerleg01.${side}`, Math.max(0, -stride * sign) * 0.6, 0, 0, dt);
      }
      pose('spine03', 0.006 * Math.sin(time / 1600), 0, 0, dt);
    },
    dispose() { disposed = true; mixer?.stopAllAction(); if (model) { mixer?.uncacheRoot(model); parent.remove(model); disposeScene(model); model = null; } },
  };
}
