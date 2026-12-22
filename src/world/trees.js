import { Rng } from '../core/noise.js';
import { B } from './blocks.js';
const cache = new Map();
export const TREE_VARIANTS = 10;
function blob(out, r, cx, cy, cz, rx, ry, leaf, alt) {
  for (let y = -Math.ceil(ry); y <= Math.ceil(ry); y++) for (let z = -Math.ceil(rx); z <= Math.ceil(rx); z++) for (let x = -Math.ceil(rx); x <= Math.ceil(rx); x++) {
    const d = (x * x + z * z) / (rx * rx) + (y * y) / (ry * ry);
    if (d < 1 - r.next() * 0.28) out.set(`${cx + x},${cy + y},${cz + z}`, r.chance(0.16) ? alt : leaf);
  }
}
// Returns [dx, dy, dz, id][] with dy starting at 1 (first block above ground).
export function treeBlocks(type, variant) {
  const key = type + variant;
  if (cache.has(key)) return cache.get(key);
  const r = new Rng(variant * 7919 + type.length * 131 + type.charCodeAt(0) * 17);
  const m = new Map();
  const trunk = (h, id) => { for (let y = 1; y <= h; y++) m.set(`0,${y},0`, id); };
  if (type === 'oak') {
    const h = r.int(5, 8); blob(m, r, 0, h + 1, 0, r.range(2.8, 3.8), r.range(2.2, 3), B.LEAF, B.LEAF2);
    blob(m, r, r.int(-2, 2), h, r.int(-2, 2), 2.4, 1.9, B.LEAF, B.LEAF2); trunk(h, B.LOG);
  } else if (type === 'great') {
    const h = r.int(9, 12);
    for (let i = 0; i < 5; i++) { const a = i * 1.26 + r.next(); blob(m, r, Math.round(Math.cos(a) * 3), h + r.int(-2, 2), Math.round(Math.sin(a) * 3), 3.1, 2.4, B.LEAF, B.LEAF2); }
    blob(m, r, 0, h + 3, 0, 3.6, 2.6, B.LEAF2, B.LEAF); trunk(h, B.LOG);
    for (const [x, z] of [[1, 0], [0, 1], [1, 1]]) for (let y = 1; y <= h - 2; y++) m.set(`${x},${y},${z}`, B.LOG);
  } else if (type === 'birch') {
    const h = r.int(7, 10); blob(m, r, 0, h, 0, 2.3, 3.2, B.LEAF2, B.LEAF); trunk(h, B.BIRCH);
  } else if (type === 'pine') {
    const h = r.int(9, 15);
    for (let y = 3; y <= h + 1; y++) {
      const t = (h + 1 - y) / (h - 2), rad = Math.max(0.6, t * 3.5 * ((y % 3) === 0 ? 1.1 : (y % 3) === 1 ? 0.8 : 0.55));
      for (let z = -4; z <= 4; z++) for (let x = -4; x <= 4; x++) if (x * x + z * z <= rad * rad + 0.3) m.set(`${x},${y},${z}`, B.PINE);
    }
    trunk(h, B.PINELOG);
  } else if (type === 'cherry') {
    const h = r.int(4, 6); blob(m, r, 0, h + 1, 0, 3.7, 2.1, B.BLOSSOM, B.BLOSSOM); blob(m, r, r.int(-2, 2), h + 2, r.int(-2, 2), 2.4, 1.7, B.BLOSSOM, B.BLOSSOM); trunk(h, B.LOG);
  } else if (type === 'palm') {
    const h = r.int(6, 9); trunk(h, B.PLANK);
    for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) for (let i = 0; i < 4; i++) m.set(`${x * i},${h + 1 - (i > 2 ? 1 : 0)},${z * i}`, B.PALM);
  } else if (type === 'cactus') {
    const h = r.int(3, 5); trunk(h, B.CACTUS); m.set(`1,${h - 1},0`, B.CACTUS); m.set(`-1,2,0`, B.CACTUS);
  } else { // sapling
    m.set('0,1,0', B.LOG); m.set('0,2,0', B.LEAF); m.set('0,3,0', B.LEAF2);
  }
  const out = [...m].map(([k, id]) => [...k.split(',').map(Number), id]);
  cache.set(key, out);
  return out;
}
