import * as THREE from 'three';

export function createAssociateAnimation(mixer, actions) {
  let current = null;
  let locomotion = false, stoppedFor = 0;
  return {
    update({ walking, presenting, pointing, speed, dt }) {
      stoppedFor = walking ? 0 : stoppedFor + dt;
      if (walking && speed > 0.08) locomotion = true;
      if (stoppedFor > 0.18) locomotion = false;
      const name = locomotion ? presenting && actions.CarryWalk ? 'CarryWalk' : 'Walk' : presenting ? 'Present' : pointing ? 'Point' : 'Idle';
      const next = actions[name] || actions.Idle;
      if (next && next !== current) {
        const phase = current && ['Walk', 'CarryWalk'].includes(current.getClip().name) ? current.time / current.getClip().duration : 0;
        // Keep a fading action's current pose when an interruption brings it back.
        if (!next.isScheduled()) next.reset();
        next.paused = false;
        next.setEffectiveWeight(1).setEffectiveTimeScale(1);
        if (['Walk', 'CarryWalk'].includes(name)) next.time = phase * next.getClip().duration;
        next.setLoop(name === 'Point' ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
        next.clampWhenFinished = name === 'Point';
        next.play();
        if (current) next.crossFadeFrom(current, 0.45, false);
        current = next;
      }
      for (const state of ['Walk', 'CarryWalk']) actions[state]?.setEffectiveTimeScale(THREE.MathUtils.clamp(speed / 1.2, 0.2, 1.4));
      if (name === 'Present' && current) {
        const hold = current.getClip().duration * 0.5;
        if (current.time + dt >= hold) { current.time = hold; current.paused = true; }
      }
      mixer.update(dt);
      // Retired actions must stop applying bindings once their fade is complete.
      for (const action of Object.values(actions)) {
        if (action !== current && action.isScheduled() && action.getEffectiveWeight() < 0.001) action.stop();
      }
      return name;
    },
  };
}
