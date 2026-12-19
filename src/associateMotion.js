export function associateMotion({ yaw, moveYaw, customerYaw, distance, speed, canMove, dt }) {
  const wrap = angle => Math.atan2(Math.sin(angle), Math.cos(angle));
  const navigating = canMove && distance > 0.1;
  const turn = wrap((navigating ? moveYaw : customerYaw) - yaw);
  const desiredSpeed = navigating ? Math.min(1.05, distance * 1.8) * Math.max(0, Math.cos(turn)) ** 2 : 0;
  const acceleration = desiredSpeed > speed ? 1.1 : 2.2;
  const nextSpeed = speed + Math.max(-acceleration * dt, Math.min(acceleration * dt, desiredSpeed - speed));
  const turnStep = turn * (1 - Math.exp(-4 * dt));
  return { speed: nextSpeed, yaw: yaw + Math.max(-1.8 * dt, Math.min(1.8 * dt, turnStep)) };
}
