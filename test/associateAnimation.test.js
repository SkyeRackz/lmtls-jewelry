import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createAssociateAnimation } from '../src/associateAnimation.js';

test('clerk transitions between walking, carrying and held presentation without stale pose weights', () => {
  const object = new THREE.Object3D(), mixer = new THREE.AnimationMixer(object), actions = {};
  for (const name of ['Idle','Walk','CarryWalk','Present','Point']) actions[name] = mixer.clipAction(new THREE.AnimationClip(name,2,[new THREE.NumberKeyframeTrack('.rotation[x]',[0,1,2],[0,0.2,0])]));
  const controller = createAssociateAnimation(mixer,actions);
  const tick = patch => controller.update({walking:false,presenting:false,pointing:false,speed:1,dt:0.1,...patch});
  assert.equal(tick({walking:true}),'Walk');
  assert.equal(tick({walking:true,presenting:true}),'CarryWalk');
  for(let i=0;i<15;i++) tick({presenting:true});
  assert.equal(actions.Present.paused,true);
  for(let i=0;i<8;i++) tick({});
  assert.equal(actions.Present.isScheduled(),false);
  tick({presenting:true});
  assert.equal(actions.Present.paused,false);
  assert.ok(actions.Present.time < 0.2);
  assert.equal(tick({pointing:true}),'Point');
  assert.equal(actions.Point.loop,THREE.LoopOnce);
});

test('one missed movement frame does not restart the walk cycle', () => {
  const mixer = new THREE.AnimationMixer(new THREE.Object3D());
  const actions = Object.fromEntries(['Idle', 'Walk'].map(name => [name, mixer.clipAction(new THREE.AnimationClip(name, 2, []))]));
  const controller = createAssociateAnimation(mixer, actions);
  for (let i = 0; i < 30; i++) controller.update({ walking: true, speed: 1, dt: 1 / 60 });
  const phase = actions.Walk.time;
  assert.equal(controller.update({ walking: false, speed: 0.05, dt: 1 / 60 }), 'Walk');
  controller.update({ walking: true, speed: 1, dt: 1 / 60 });
  assert.ok(actions.Walk.time > phase);
});
