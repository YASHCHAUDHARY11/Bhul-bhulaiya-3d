export const N = 17;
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
  const r = rng(seed);
  const grid = Array.from({ length: N }, () => Array(N).fill(1));
  const stack = [[1, 1]];
  grid[1][1] = 0;
  while (stack.length) {
    const [x, z] = stack.at(-1);
    const next = [[2, 0], [-2, 0], [0, 2], [0, -2]].map(([a, b]) => [x + a, z + b])
      .filter(([a, b]) => a > 0 && b > 0 && a < N - 1 && b < N - 1 && grid[b][a]);
    if (!next.length) { stack.pop(); continue; }
    const [a, b] = next[(r() * next.length) | 0];
    grid[(z + b) / 2][(x + a) / 2] = 0;
    grid[b][a] = 0;
    stack.push([a, b]);
  }
  for (let n = 0; n < 16; ) { // extra loops for flanking
    const x = 1 + ((r() * (N - 2)) | 0), z = 1 + ((r() * (N - 2)) | 0);
    if (grid[z][x] && (x + z) % 2) { grid[z][x] = 0; n++; }
  }
  const open = [];
  grid.forEach((row, z) => row.forEach((w, x) => { if (!w) open.push({ x, z }); }));
  const spots = open.filter(p => p.x + p.z > 6 && p.x + p.z < 2 * N - 8);
  const kinds = ['chai', 'swap', 'banana', 'ghost', 'freeze'];
  const traps = [...kinds, kinds[(r() * 5) | 0], kinds[(r() * 5) | 0]]
    .map(type => ({ type, ...spots.splice((r() * spots.length) | 0, 1)[0] }));
  return { grid, open, traps, r };
}
