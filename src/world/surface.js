// The visible ground. The simulation thinks in whole cells; what you see is a smooth land
// carved from quarter-size blocks. Everything that stands on the ground asks here how high it is.
import { B, OPAQUE, isLeaf, isLog } from './blocks.js';
export const NAT = new Uint8Array(256);
for (const k of ['GRASS', 'GRASS2', 'GRASSDRY', 'SNOWGRASS', 'DIRT', 'STONE', 'DEEP', 'SAND', 'GRAVEL', 'MOSS', 'ORE', 'SNOW', 'CHAR', 'REDSAND', 'REDROCK', 'REDROCK2', 'REDROCK3', 'PATH', 'ROADCOB', 'PAVE', 'ASPHALT', 'ROADGLOW']) NAT[B[k]] = 1;
export const isHard = (top, above) => (!NAT[top] || (OPAQUE[above] && !isLeaf(above) && !isLog(above)) ? 1 : 0);
// Height of one corner (dx, dz in {0,1}) of a cell, blended with the cells that share it. Real cliffs stay cliffs.
export function corner(hAt, hardAt, x, z, dx, dz) {
  const h = hAt(x, z); if (hardAt(x, z)) return h; let s = h, n = 1, hs = 0, hn = 0; const i = dx ? 1 : -1, j = dz ? 1 : -1;
  for (const [a, b] of [[x + i, z], [x, z + j], [x + i, z + j]]) { const q = hAt(a, b); if (Math.abs(q - h) > 2) continue; if (hardAt(a, b)) { hs += q; hn++; } s += q; n++; }
  return hn ? hs / hn : s / n;
}
export function surfaceY(W, x, z) {
  const X = Math.floor(x), Z = Math.floor(z), h = (a, b) => W.groundAt(a, b) + 1, hard = (a, b) => { const g = W.groundAt(a, b); return isHard(W.get(a, g, b), W.get(a, g + 1, b)); };
  if (hard(X, Z)) return h(X, Z); const u = x - X, v = z - Z, c = (i, j) => corner(h, hard, X, Z, i, j);
  return (c(0, 0) * (1 - u) + c(1, 0) * u) * (1 - v) + (c(0, 1) * (1 - u) + c(1, 1) * u) * v;
}
