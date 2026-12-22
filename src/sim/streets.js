// Streets: a small grid laid over each town, wide enough for two lanes of traffic, with pavements, kerbs and crossings.
// The plan is drawn early, so new buildings keep clear of it and line up along it. Whatever still stands in the way is
// built again somewhere better and then pulled down. People keep to pavements, crossings and the old lanes.
import { B } from '../world/blocks.js';
import { WL, FREE, BLOCKED, RESERVED } from '../world/world.js';
import { clamp } from '../core/noise.js';
import { findPath } from './path.js';

export const LANE = 1.75, ROADWAY = 3, SIDE = 5; // lane centre, half the roadway, half the whole street
export const CAR = 1, WALK = 2, CROSS = 3; // what a tile of street is for
const TOP = [0, 0, 0, 0, B.ROADCOB, B.ROADCOB, B.ASPHALT, B.ASPHALT, B.ASPHALT], FOOT = B.PAVE, FIRST = 4;
export const tileKey = (x, z) => (x + 32768) * 65536 + z + 32768;
export const wayAt = (W, x, z) => W.way?.get(tileKey(x, z)) ?? 0;

const across = (E, S) => (E.ax ? S.xs[E.i] : S.zs[E.j]), from = (E, S) => (E.ax ? S.zs[E.j] : S.xs[E.i]), to = (E, S) => (E.ax ? S.zs[E.j + 1] : S.xs[E.i + 1]);
export const span = (E, S) => ({ o: across(E, S), a: from(E, S), b: to(E, S) });
const box = (E, S) => { const { o, a, b } = span(E, S); return E.ax ? [o - SIDE, a - SIDE, o + SIDE, b + SIDE] : [a - SIDE, o - SIDE, b + SIDE, o + SIDE]; };
const hits = (b, [x0, z0, x1, z1]) => b.x <= x1 && b.x + b.w > x0 && b.z <= z1 && b.z + b.d > z0;
const node = (i, j) => i * 4 + j;
const ends = (E) => [node(E.i, E.j), E.ax ? node(E.i, E.j + 1) : node(E.i + 1, E.j)];
const dry = (W, x, z) => { const g = W.groundAt(x, z); return g < WL || W.get(x, WL - 1, z) === B.WATER ? WL + 1 : g; };
const wet = (W, x, z) => W.groundAt(x, z) < WL || W.get(x, WL - 1, z) === B.WATER;
const mid = (l) => l.sort((a, b) => a - b)[l.length >> 1];

// The height of a street from end to end: as the land goes, but never steeper than one step in three.
function profile(W, ax, a, b, o, y0, y1) {
  const L = b - a, raw = [], low = [], high = []; let sea = 0;
  for (let t = 0; t <= L; t++) { const g = []; let w = 0; for (const l of [-5, -3, 0, 3, 5]) { const x = ax ? o + l : a + t, z = ax ? a + t : o + l; if (wet(W, x, z)) w++; g.push(dry(W, x, z)); } if (w > 2) sea++; raw.push(mid(g)); }
  if (sea > L * 0.62) return null;
  for (let t = 0; t <= L; t++) { let u = -99, l = 999; for (let k = 0; k <= L; k++) { const s = Math.abs(k - t) / 3; u = Math.max(u, raw[k] - s); l = Math.min(l, raw[k] + s); } high.push(u); low.push(l); }
  const h = []; for (let t = 0; t <= L; t++) {
    const d0 = Math.max(0, t - 9) / 3, d1 = Math.max(0, L - t - 9) / 3, lo = Math.max(y0 - d0, y1 - d1), hi = Math.min(y0 + d0, y1 + d1); if (lo > hi + 0.01) return null;
    const y = Math.max(WL + 1, Math.round(clamp((high[t] + low[t]) / 2, lo, hi))); if (Math.abs(y - raw[t]) > 7) return null; h.push(y);
  } return h;
}

// Try a few layouts and keep the one that serves the most of the town.
function draw(v) {
  let win = null, top = -1; for (const p of [19, 16, 24]) for (const q of [19, 16, 24]) for (const far of [36, 43]) { const S = sketch(v, p, q, far), n = S.e.reduce((m, E) => { const { o, a, b } = span(E, S), c = (a + b) / 2, x = E.ax ? o : c, z = E.ax ? c : o; return m + 1 + Math.max(0, 1 - Math.hypot(x - v.x, z - v.z) / 70) + Math.min(1, v.buildings.filter((g) => Math.hypot(g.x + g.w / 2 - x, g.z + g.d / 2 - z) < 24).length * 0.2) - v.buildings.filter((g) => hits(g, box(E, S))).length * 0.25; }, 0); if (n > top) { top = n; win = S; } } return win;
}
function sketch(v, wx, wz, wide) {
  const W = v.w, c = [v.x, v.z];
  const price = (ax, o) => { // what it would cost to run a street along this line
    let n = 0; for (const b of v.buildings) { const lo = ax ? b.x : b.z, w = ax ? b.w : b.d; if (lo - SIDE <= o && lo + w + SIDE > o) n += b.role === 'wonder' ? 60 : b.age < v.age ? 3 : 4; }
    let last = null; for (let t = -58; t <= 58; t += 6) { const x = ax ? o : v.x + t, z = ax ? v.z + t : o, g = dry(W, x, z); if (wet(W, x, z)) n += 1.2; if (Math.abs(g - v.y) > 6) n += 1.5; if (last !== null) n += Math.max(0, Math.abs(g - last) - 1) * 0.8; last = g; } return n;
  };
  const best = (ax, lo, hi, want) => { let q = lo, s = 1e9; for (let o = lo; o <= hi; o++) { const n = price(ax, o) + Math.abs(o - want) * 0.5; if (n < s) { s = n; q = o; } } return q; };
  const lines = (ax) => { const m = c[ax ? 0 : 1], w = ax ? wx : wz, a = best(ax, m - 26, m - 15, m - w), b = best(ax, m + 15, m + 26, m + w); return [best(ax, a - 46, a - 32, a - wide), a, b, best(ax, b + 32, b + 46, b + wide)]; };
  const S = { xs: lines(1), zs: lines(0), ys: [], e: [], n: 0 };
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const g = []; for (let q = -4; q <= 4; q += 2) for (let r = -4; r <= 4; r += 2) g.push(dry(W, S.xs[i] + q, S.zs[j] + r)); S.ys.push(mid(g)); }
  const pits = [v.pit, v.oldPit].filter(Boolean); let all = [];
  for (const ax of [0, 1]) for (let i = 0; i < 4 - (ax ? 0 : 1); i++) for (let j = 0; j < 4 - ax; j++) {
    const E = { ax, i, j, s: 0 }, [p, q] = ends(E), { o, a, b } = span(E, S), R = box(E, S); if (v.buildings.some((g) => g.role === 'wonder' && hits(g, R)) || pits.some((g) => hits({ x: g.x - 9, z: g.z - 9, w: 19, d: 19 }, R))) continue;
    E.h = profile(W, ax, a, b, o, S.ys[p], S.ys[q]); if (E.h) all.push(E);
  }
  // keep the largest joined-up part, and drop dead ends while a proper loop remains
  const part = (l) => { let win = []; const left = new Set(l); while (left.size) { const g = [left.values().next().value], seen = new Set(ends(g[0])); left.delete(g[0]); for (let more = true; more;) { more = false; for (const E of left) if (ends(E).some((n) => seen.has(n))) { g.push(E); left.delete(E); for (const n of ends(E)) seen.add(n); more = true; } } if (g.length > win.length) win = g; } return win; };
  all = part(all); for (let l = all; ;) { const deg = {}; for (const E of l) for (const n of ends(E)) deg[n] = (deg[n] ?? 0) + 1; const m = l.filter((E) => ends(E).every((n) => deg[n] > 1)); if (m.length === l.length) { if (m.length >= 4) all = m; break; } l = m; if (!l.length) break; }
  const far = (E) => { const { o, a, b } = span(E, S), m = (a + b) / 2; return Math.hypot((E.ax ? o : m) - v.x, (E.ax ? m : o) - v.z); };
  S.e = all.sort((p, q) => far(p) - far(q)); return S;
}

// Tell the world which tiles are street, and which are only promised to be. Neither list is saved; both follow from the plan.
export function chart(v) {
  const S = v.streets, W = v.w; if (!S) return; W.way ??= new Map(); W.plot ??= new Set();
  for (const E of S.e) { if (E.no) continue; const [x0, z0, x1, z1] = box(E, S); for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) W.plot.add(tileKey(x, z)); if (E.s === 2) for (const [x, z, k] of tiles(E, S)) mark(W, x, z, k); }
}
function mark(W, x, z, k) { const q = tileKey(x, z), was = W.way.get(q); if (was && k === WALK) return was; W.way.set(q, k); return k; }
function* tiles(E, S) {
  const { o, a, b } = span(E, S), L = b - a;
  for (let t = -SIDE; t <= L + SIDE; t++) for (let l = -SIDE; l <= SIDE; l++) { const n = Math.min(t, L - t), k = Math.abs(l) > ROADWAY || n < -ROADWAY ? WALK : n >= 6 && n <= 8 ? CROSS : CAR; yield E.ax ? [o + l, a + t, k, clamp(t, 0, L), l] : [a + t, o + l, k, clamp(t, 0, L), l]; }
}
function lay(v, E, [x, z, kind, t, l]) {
  const W = v.w, y = E.h[t], k = mark(W, x, z, kind), top = k === WALK || (k === CROSS && v.age < 6) ? FOOT : TOP[v.age];
  for (let i = 1; i < 12; i++) W.set(x, y + i, z, 0);
  if (wet(W, x, z)) { if (W.groundAt(x, z) === WL + 1 && y > WL + 1) W.set(x, WL + 1, z, 0); W.set(x, WL, z, y > WL + 1 ? B.WATER : B.PLANKD); if (y > WL + 1) W.set(x, y - 1, z, B.COBBLE); W.setGround(x, z, y); if (Math.abs(l) === 4 && t % 9 === 4) for (let i = y - 2; i > 4 && (W.get(x, i, z) === B.WATER || !W.get(x, i, z)); i--) W.set(x, i, z, B.COBBLE); } else W.setColumn(x, z, y);
  W.set(x, y, z, top); W.setOcc(x, z, RESERVED);
}
// The ground beside a street meets it gently.
function ease(v, E) {
  const W = v.w, { o, a, b } = span(E, v.streets); for (let t = -SIDE; t <= b - a + SIDE; t++) for (const e of [-1, 1]) for (const q of [1, 2, 3]) { const l = e * (SIDE + q), x = E.ax ? o + l : a + t, z = E.ax ? a + t : o + l, y = E.h[clamp(t, 0, b - a)]; if (W.occAt(x, z) !== FREE || wet(W, x, z) || W.way.has(tileKey(x, z))) continue; const g = W.groundAt(x, z), n = clamp(g, y - q, y + q); if (n !== g) W.setColumn(x, z, n); }
}
function light(v, E) {
  const W = v.w, { o, a, b } = span(E, v.streets); let e = 1; for (let t = 12; t <= b - a - 12; t += 11) { e = -e; const l = e * SIDE, x = E.ax ? o + l : a + t, z = E.ax ? a + t : o + l, g = W.groundAt(x, z); for (let y = 1; y <= 3; y++) W.set(x, g + y, z, B.LAMPPOST); W.set(x, g + 4, z, v.age === 8 ? B.GLOW : B.LAMP); W.setOcc(x, z, BLOCKED); v.lamps.push([x, z, g]); }
}

const target = (v) => (v.age < FIRST || v.pop < 14 ? 0 : 4 + Math.floor((v.pop - 14) / 8) + (v.age - FIRST) * 2);
const useful = (v, E) => { const { o, a, b } = span(E, v.streets), m = (a + b) / 2, x = E.ax ? o : m, z = E.ax ? m : o; return Math.hypot(x - v.x, z - v.z) < 34 || v.buildings.some((q) => !q.raze && Math.hypot(q.x + q.w / 2 - x, q.z + q.d / 2 - z) < 30); };
export const built = (v) => v.streets?.e.filter((E) => E.s === 2) ?? [];

// One round of town planning. Returns false when there is nothing left to do. `now` does each job at once.
export function planTown(v, now = false) {
  if (v.age < 1) return false; if (!v.streets) { v.streets = draw(v); chart(v); }
  const S = v.streets, W = v.w; let E = S.e.find((q) => q.s === 1);
  if (!E) {
    E = S.e.find((q) => q.s === 2 && q.m !== v.age && TOP[q.m] !== TOP[v.age]); if (E) E.s = 1;
    else {
      if (S.e.filter((q) => q.s === 2).length >= target(v)) return false; E = S.e.find((q) => !q.s && !q.no && useful(v, q)); if (!E) return false;
      const R = box(E, S), block = v.buildings.filter((b) => hits(b, R)); if (block.length) return clear(v, E, block, now);
      E.s = 1;
    }
    const R = box(E, S), cx = (R[0] + R[2]) >> 1, cz = (R[1] + R[3]) >> 1; for (const t of [...W.treesNear(cx, cz, 34)]) if (t.alive && t.x >= R[0] - 2 && t.x <= R[2] + 2 && t.z >= R[1] - 2 && t.z <= R[3] + 2) { v.game.fell(t, t.x - cx, t.z - cz); v.wood += 3; }
    v.lamps = v.lamps.filter((q) => !(q[0] >= R[0] && q[0] <= R[2] && q[1] >= R[1] && q[1] <= R[3])); v.paving = null;
  }
  const Q = (v.paving ??= { l: [...tiles(E, S)], i: 0 }), n = now ? 1e9 : 12 + v.pop * 0.5; for (let i = 0; i < n && Q.i < Q.l.length; i++) lay(v, E, Q.l[Q.i++]);
  if (Q.i < Q.l.length) return true;
  const fresh = E.m === undefined; v.paving = null; E.s = 2; E.m = v.age; S.n++; ease(v, E); light(v, E);
  const { o, a, b } = span(E, S), m = (a + b) >> 1, road = findPath(W, v.x, v.z, v.x, v.z, E.ax ? o : m, E.ax ? m : o, { road: true, limit: 24000 }); if (road) v.roadQ.push(...road);
  if (fresh && !now && built(v).length === 1) v.log(`${v.name} lays its first real street, with a side for walking.`, true); return true;
}
// Something stands where the street should go: first its replacement, in today's style, then the old one comes down.
function clear(v, E, block, now) {
  let busy = false, k = 0; for (const b of block) {
    if (b.role === 'wonder') { E.no = 1; return true; } if (b.raze || b.fire) { busy = true; if (now && b.raze) v.hasten(b); continue; } if (!b.done && b.first) { v.abandon(b); continue; } if (++k > 3) break;
    if (b.twin === undefined) { const c = v.costOf(b.role), was = [v.wood, v.stone]; const n = v.start(b.role); if (n) { v.wood = Math.max(0, was[0] - c.wood * 0.4); v.stone = Math.max(0, was[1] - c.stone * 0.4); b.twin = n.id; n.first = false; if (now) v.hasten(n); } else if ((b.asked = (b.asked ?? 0) + 1) > (now ? 1 : 3)) b.twin = 0; }
    const n = b.twin && v.building(b.twin); if (b.twin === 0 || (b.twin && (!n || n.done))) { v.raze(b, n); if (now) v.hasten(b); } busy = true;
  } return busy || !!block.length;
}
// An older town, met for the first time by this plan, is brought up to date in one go.
export function modernise(v) {
  if (v.streets || v.age < FIRST) return; const W = v.w; v.quiet = true; for (let i = 0; i < 400 && planTown(v, true); i++); 
  for (let z = v.z - 90; z <= v.z + 90; z++) for (let x = v.x - 90; x <= v.x + 90; x++) { const c = W.peek(x >> 5, z >> 5); if (!c) continue; const g = W.groundAt(x, z), id = W.get(x, g, z); if ((id === B.ASPHALT || id === B.ROADGLOW) && !wayAt(W, x, z)) W.set(x, g, z, FOOT); }
  for (let i = 0; i < 4 && !v.count('green'); i++) { const b = v.start('green'); if (b) v.hasten(b); } v.layRoad(400); v.wood = Math.max(20, v.wood); v.stone = Math.max(20, v.stone); v.quiet = false;
  if (built(v).length) v.log(`${v.name} has new streets. Old houses made way for them, and new ones went up.`, true);
}
