const ease = (time, start, end) => {
  const t = Math.max(0, Math.min(1, (time - start) / (end - start)));
  return t * t * (3 - 2 * t);
};

export const DOOR_APPROACH_Z = 12.55;
export const DOOR_ENTRY_DURATION = 2.35;

export function doorMotion(time) {
  return {
    reach: ease(time, 0.08, 0.72) * (1 - ease(time, 1.48, 2.25)),
    grip: ease(time, 0.52, 0.84) * (1 - ease(time, 1.38, 1.68)),
    open: 0.28 * ease(time, 0.88, 1.48) + 0.72 * ease(time, 1.68, 2.35),
    releasing: time >= 1.38,
  };
}
