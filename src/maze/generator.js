export const N = 56; // world size in units
export const newSeed = () => crypto.getRandomValues(new Uint32Array(1))[0];
export function rng(a) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function buildMaze(seed) {
  const r = rng(seed), mid = N / 2, boxes = [], roads = [];
  const circles = [{ x: mid, z: mid, r: 0.9, type: 'well' }];
  const box = (type, x, z, w, d, h) => boxes.push({ type, x, z, w, d, h });
  const turn = r() * 6.28, skip = (r() * 8) | 0;
  const compounds = [...Array(8).keys()].filter(i => i !== skip).map(i => ({
    x: mid + Math.cos(turn + i * 0.785) * (19 + r() * 2), z: mid + Math.sin(turn + i * 0.785) * (19 + r() * 2) }));
  compounds.forEach(c => {
    const dx = mid - c.x, dz = mid - c.z;
    const gate = Math.abs(dx) > Math.abs(dz)
      ? { x: c.x + Math.sign(dx) * 5.5, z: c.z } : { x: c.x, z: c.z + Math.sign(dz) * 5.5 };
    roads.push([{ x: mid, z: mid }, { x: (mid + gate.x) / 2 + r() * 4 - 2, z: (mid + gate.z) / 2 + r() * 4 - 2 }, gate, c]);
    for (const side of [-5, 5]) for (const part of [-3.25, 3.25]) { // low walls with a gate on each side
      box('wall', c.x + part, c.z + side, 3.5, 0.3, 0.7);
      box('wall', c.x + side, c.z + part, 0.3, 3.5, 0.7);
    }
    const corners = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
    corners.splice((r() * 4) | 0, 1).forEach(([a, b]) =>
      box(r() < 0.5 ? 'crate' : 'hay', c.x + a * 3, c.z + b * 3, 0.9, 0.9, 0.8));
    corners.forEach(([a, b]) => box(r() < 0.5 ? 'flat' : 'hut', c.x + a * 3, c.z + b * 3,
      2.3 + r() * 0.8, 2.3 + r() * 0.8, 1.8 + r() * 0.7));
  });
  const free = (x, z, m) => x > 1 && z > 1 && x < N - 1 && z < N - 1 &&
    !boxes.some(b => Math.abs(x - b.x) < b.w / 2 + m && Math.abs(z - b.z) < b.d / 2 + m) &&
    !circles.some(c => Math.hypot(x - c.x, z - c.z) < c.r + m);
  const nearRoad = (x, z) => roads.some(path => path.slice(1).some((b, i) => {
    const a = path[i], vx = b.x - a.x, vz = b.z - a.z;
    const t = Math.max(0, Math.min(1, ((x - a.x) * vx + (z - a.z) * vz) / (vx * vx + vz * vz)));
    return Math.hypot(x - a.x - vx * t, z - a.z - vz * t) < 2;
  }));
  for (let n = 0, tries = 0; n < 75 && tries < 900; tries++) {
    const x = 2 + r() * (N - 4), z = 2 + r() * (N - 4);
    if (!free(x, z, 1.4) || nearRoad(x, z) || compounds.some(c => Math.hypot(x - c.x, z - c.z) < 8)) continue;
    circles.push({ x, z, r: 0.3, type: 'tree' }); n++;
  }
  const open = [];
  for (let x = 2; x < N - 2; x += 1.5) for (let z = 2; z < N - 2; z += 1.5) if (free(x, z, 0.6)) open.push({ x, z });
  const far = c => Math.hypot(c.x - compounds[0].x, c.z - compounds[0].z);
  const spawns = [compounds[0], [...compounds].sort((a, b) => far(b) - far(a))[0]];
  const spots = open.filter(p => spawns.every(s => Math.hypot(p.x - s.x, p.z - s.z) > 7));
  const take = () => spots.splice((r() * spots.length) | 0, 1)[0];
  const kinds = ['chai', 'swap', 'banana', 'ghost', 'freeze'];
  const traps = [...kinds, kinds[(r() * 5) | 0], kinds[(r() * 5) | 0]].map(type => ({ type, ...take() }));
  const diyas = Array.from({ length: 16 }, take);
  return { boxes, circles, roads, compounds, open, spawns, traps, diyas };
}
