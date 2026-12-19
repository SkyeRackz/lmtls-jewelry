// Grid routing for the associate only; customer movement remains unchanged.
export function associateRoute(start, goal, valid, step = 0.4) {
  const cell = p => [Math.round(p.x / step), Math.round(p.z / step)];
  const key = ([x, z]) => `${x},${z}`;
  const [sx, sz] = cell(start), [gx, gz] = cell(goal);
  const startKey = key([sx, sz]);
  const queue = [[sx, sz]], previous = new Map([[startKey, null]]);
  let end = null;
  for (let cursor = 0; cursor < queue.length && cursor < 12000; cursor++) {
    const [x, z] = queue[cursor];
    if (Math.hypot(x - gx, z - gz) <= 1 && valid(x * step, z * step)) { end = key([x, z]); break; }
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, nz = z + dz, next = key([nx, nz]);
      if (previous.has(next) || !valid(nx * step, nz * step)) continue;
      previous.set(next, key([x, z])); queue.push([nx, nz]);
    }
  }
  if (!end) return [];
  const path = [];
  while (end !== startKey) {
    const [x, z] = end.split(',').map(Number); path.push({ x: x * step, z: z * step }); end = previous.get(end);
  }
  path.reverse();
  // Remove collinear grid nodes so speed does not reset at every 40 cm cell.
  return path.filter((point, index) => {
    if (index === 0 || index === path.length - 1) return true;
    const before = path[index - 1], after = path[index + 1];
    return (point.x - before.x) * (after.z - point.z) !== (point.z - before.z) * (after.x - point.x);
  });
}
