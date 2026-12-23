// The visible ground. The simulation thinks in whole cells; what you see is one continuous land laid
// smoothly over them. Everything that stands on the ground asks here how high it is.
import { B, OPAQUE, isLeaf, isLog } from './blocks.js';
export const NAT = new Uint8Array(256);
for (const k of ['GRASS', 'GRASS2', 'GRASSDRY', 'SNOWGRASS', 'DIRT', 'STONE', 'DEEP', 'SAND', 'GRAVEL', 'MOSS', 'ORE', 'SNOW', 'CHAR', 'REDSAND', 'REDROCK', 'REDROCK2', 'REDROCK3', 'PATH', 'ROADCOB', 'PAVE', 'ASPHALT', 'ROADGLOW', 'SOIL', 'HONEY', 'HONEY2']) NAT[B[k]] = 1;
// What a column is to the land around it: 0 soft earth, 1 level under something built, 2 the foot of a waterfall (its cliff stays sheer), 3 a bridge.
export function columnKind(get, g) {
  const top = get(g), above = get(g + 1); if (get(g - 1) === B.WATER || get(g - 2) === B.WATER) return 3;
  for (let y = g + 1, id = above; id === B.WATER || id === B.FALLS; id = get(++y)) if (id === B.FALLS) return 2;
  return !NAT[top] || (OPAQUE[above] && above !== B.BUSH && !isLeaf(above) && !isLog(above)) ? 1 : 0;
}
// Height of the land at (u, v) inside cell (x, z): a quadratic spline over nine cells, pulled level beside anything built.
export function land(hAt, kindAt, x, z, u, v) {
  const own = kindAt(x, z); if (own) return hAt(x, z);
  const wx = [(1 - u) * (1 - u) / 2, 0.75 - (u - 0.5) * (u - 0.5), u * u / 2], wz = [(1 - v) * (1 - v) / 2, 0.75 - (v - 0.5) * (v - 0.5), v * v / 2]; let s = 0, n = 0, k = 0, ks = 0, kn = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const t = kindAt(x + i, z + j); if (t > 1) continue; const h = hAt(x + i, z + j), w = wx[i + 1] * wz[j + 1]; s += h * w; n += w;
    if (t) { const dx = i < 0 ? u : i > 0 ? 1 - u : 0, dz = j < 0 ? v : j > 0 ? 1 - v : 0, d = 1 - Math.sqrt(dx * dx + dz * dz); if (d > 0) { const e = d * d * (3 - 2 * d); ks += h * e; kn += e; if (e > k) k = e; } }
  }
  s /= n; return kn ? s + (ks / kn - s) * k : s;
}
export function kindOf(W, x, z) { const c = W.at(x, z), i = (z & 31) * 32 + (x & 31), m = (c.kinds ??= new Uint8Array(1024).fill(9)); return m[i] === 9 ? (m[i] = columnKind((y) => (y < 0 ? 0 : c.vox[y * 1024 + i]), c.ground[i])) : m[i]; }
// The height of what is really drawn at (x, z). Once a chunk has a mesh, its own fine grid gives the answer.
export function surfaceY(W, x, z) {
  const X = Math.floor(x), Z = Math.floor(z), c = W.at(X, Z); if (kindOf(W, X, Z)) return W.groundAt(X, Z) + 1; const u = x - X, v = z - Z;
  if (c.hf) { const N = c.hn, V = 32 * N + 1, a = ((X & 31) + u) * N, b = ((Z & 31) + v) * N, i = Math.min(V - 2, Math.floor(a)), j = Math.min(V - 2, Math.floor(b)), p = a - i, q = b - j, k = j * V + i, h = c.hf; return (h[k] * (1 - p) + h[k + 1] * p) * (1 - q) + (h[k + V] * (1 - p) + h[k + V + 1] * p) * q; }
  return land((a, b) => W.groundAt(a, b) + 1, (a, b) => kindOf(W, a, b), X, Z, u, v);
}
