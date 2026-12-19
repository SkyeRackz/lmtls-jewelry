// Browser voices may omit word boundaries. The active-speech fallback is
// approximate articulation; audio-aligned visemes take precedence in the rig.
export function createSpeechMotion() {
  let active = false, boundaryTime = -Infinity, startedAt = 0;
  return {
    start(now = performance.now()) { active = true; boundaryTime = -Infinity; startedAt = now; },
    boundary(now) { if (active) boundaryTime = now; },
    stop() { active = false; boundaryTime = -Infinity; },
    sample(now) {
      if (!active || now < startedAt) return 0;
      const elapsed = now - boundaryTime;
      if (elapsed >= 0 && elapsed < 240) return Math.sin(elapsed / 240 * Math.PI) * 0.085;
      const time = (now - startedAt) / 1000;
      const syllable = Math.max(0, Math.sin(time * Math.PI * 7.2));
      const variation = 0.75 + 0.25 * Math.sin(time * Math.PI * 1.3);
      return syllable * variation * 0.085 * Math.min(1, time / 0.1);
    },
  };
}
