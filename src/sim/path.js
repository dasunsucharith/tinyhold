// A* over the block columns around a settlement.
import { B, SOLID } from '../world/blocks.js';
import { WL, BLOCKED, RESERVED } from '../world/world.js';
const N = 384, seen = new Int32Array(N * N), cost = new Float32Array(N * N), from = new Int32Array(N * N), done = new Int32Array(N * N);
let stamp = 0;
const heapK = new Float32Array(80000), heapV = new Int32Array(80000); let hn = 0;
function push(k, v) { if (hn >= 79990) return; let i = hn++; while (i > 0) { const p = (i - 1) >> 1; if (heapK[p] <= k) break; heapK[i] = heapK[p]; heapV[i] = heapV[p]; i = p; } heapK[i] = k; heapV[i] = v; }
function pop() { const v = heapV[0], k = heapK[--hn], x = heapV[hn]; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= hn) break; if (c + 1 < hn && heapK[c + 1] < heapK[c]) c++; if (heapK[c] >= k) break; heapK[i] = heapK[c]; heapV[i] = heapV[c]; i = c; } heapK[i] = k; heapV[i] = x; return v; }
const ROADS = new Set([B.PATH, B.PAVE, B.ROADCOB, B.ASPHALT, B.ROADGLOW, B.PLANK]);
const D = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.42], [1, -1, 1.42], [-1, 1, 1.42], [-1, -1, 1.42]];

// opts.wheels: keep clear of walls and prefer the roadway. opts.any: may pass blocked tiles at a price, for the lost.
// opts.near: stop within this distance of the goal. opts.road: plan a road (may bridge water, avoids steep ground).
export function findPath(w, cx, cz, x0, z0, x1, z1, opts = {}) {
  const ox = cx - N / 2, oz = cz - N / 2, near = opts.near ?? 0, road = !!opts.road, wheels = !!opts.wheels, any = opts.any, limit = opts.limit ?? 9000;
  const idx = (x, z) => (z - oz) * N + (x - ox), inside = (x, z) => x > ox && z > oz && x < ox + N - 1 && z < oz + N - 1;
  x0 |= 0; z0 |= 0; x1 |= 0; z1 |= 0;
  if (!inside(x0, z0) || !inside(x1, z1)) return null;
  stamp++; hn = 0;
  const h = (x, z) => { const a = Math.abs(x - x1), b = Math.abs(z - z1); return (Math.max(a, b) + 0.42 * Math.min(a, b)) * (road ? 0.7 : 0.6); };
  const s = idx(x0, z0); seen[s] = stamp; cost[s] = 0; from[s] = -1; push(h(x0, z0), s);
  let n = 0, goal = -1;
  while (hn > 0 && n++ < limit) {
    const c = pop(); if (done[c] === stamp) continue; done[c] = stamp;
    const x = (c % N) + ox, z = ((c / N) | 0) + oz;
    if (Math.max(Math.abs(x - x1), Math.abs(z - z1)) <= near || (road && n > 1 && w.way?.has((x + 32768) * 65536 + z + 32768))) { goal = c; break; }
    const g = w.groundAt(x, z);
    for (let k = 0; k < (road ? 4 : 8); k++) {
      const nx = x + D[k][0], nz = z + D[k][1]; if (!inside(nx, nz)) continue;
      const e = idx(nx, nz); if (done[e] === stamp) continue;
      const occ = w.occAt(nx, nz), end = nx === x1 && nz === z1;
      const shut = occ === BLOCKED && !end; if (shut && !any) continue;
      const way = occ === RESERVED && w.way ? w.way.get((nx + 32768) * 65536 + nz + 32768) : 0; // 1 traffic, 2 pavement, 3 crossing
      if (road && occ && !end && !way) continue;
      if (k > 3 && !any && (w.occAt(x, nz) === BLOCKED || w.occAt(nx, z) === BLOCKED)) continue;
      const ng = w.groundAt(nx, nz), wet = ng < WL && w.get(nx, WL, nz) === B.WATER;
      let m = 1;
      if (wet) { if (!road && !any) continue; m = 9; } if (shut) m += any(nx, nz);
      const dh = Math.abs((wet ? WL + 1 : ng) - (g < WL ? WL + 1 : g));
      if (dh > 2 && !any) continue; m += dh * (road ? 3 : 1);
      if (ROADS.has(w.get(nx, ng, nz))) m *= road ? 0.35 : 0.6;
      if (wheels) { if (way === 2) m += 5; for (let q = 0; q < 4; q++) if (w.occAt(nx + D[q][0], nz + D[q][1]) === BLOCKED) { m += 5; break; } } else if (way === 1 && !road) m += 13;
      if (!road && SOLID[w.get(nx, ng + 1, nz)] && SOLID[w.get(nx, ng + 2, nz)]) m += 1.5;
      const nc = cost[c] + m * D[k][2];
      if (seen[e] !== stamp || nc < cost[e]) { seen[e] = stamp; cost[e] = nc; from[e] = c; push(nc + h(nx, nz), e); }
    }
  }
  if (goal < 0) return null;
  const out = []; for (let c = goal; c >= 0; c = from[c]) out.push([(c % N) + ox, ((c / N) | 0) + oz]);
  return out.reverse();
}
