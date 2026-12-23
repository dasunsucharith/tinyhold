// Wheels: how goods wagons, lorries and marching columns get about. Inside a town they drive along the streets, on the
// right-hand lane, turn at junctions and park at a kerb. They brake for people, wait for the vehicle in front and give way
// at junctions. In the country they follow the road, and go round whatever has grown or been built in the way.
import { BLOCKED } from '../world/world.js';
import { findPath } from './path.js';
import { built, span, wayAt, LANE } from './streets.js';
import { clamp } from '../core/noise.js';

const BOX = 5.5, KERB = 0.42, STOP = 9.4;
export const wheels = (q) => q.kind === 'caravan' || q.kind === 'settlers';
export const front = (q) => (q.age > 5 ? 3.2 : 2.2), rear = (q) => (q.age > 5 ? 3.1 : 5);
const right = (l) => [-l.dz, l.dx];

// The lanes of a town: one each way along every finished street. Points are places in the world, not tiles.
function lanes(v) {
  const E = built(v), S = v.streets, sig = E.length + ':' + E.reduce((n, e) => n + e.i * 7 + e.j * 31 + e.ax * 101, 0); if (cache.get(v)?.sig === sig) return cache.get(v);
  const at = (n) => [S.xs[n[0]] + 0.5, S.zs[n[1]] + 0.5], L = [], out = {}; for (const e of E) {
    const A = [e.i, e.j], B = e.ax ? [e.i, e.j + 1] : [e.i + 1, e.j], { a, b } = span(e, S), dx = e.ax ? 0 : 1, dz = e.ax ? 1 : 0;
    for (const [p, q, s] of [[A, B, 1], [B, A, -1]]) { const [x, z] = at(p), l = { from: p.join(), to: q.join(), len: b - a, dx: dx * s, dz: dz * s, x: x - dz * s * LANE, z: z + dx * s * LANE, mid: [x + dx * s * (b - a) / 2, z + dz * s * (b - a) / 2] }; L.push(l); (out[l.from] ??= []).push(l); }
  }
  const nodes = Object.keys(out).map((k) => ({ k, p: at(k.split(',').map(Number)) })); let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const { p } of nodes) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
  const n = { sig, L, out, nodes, box: [x0 - 12, z0 - 12, x1 + 12, z1 + 12] }; cache.set(v, n); return n;
}
const cache = new WeakMap();
export const streeted = (v) => !!v?.streets && built(v).length > 0;
const on = (l, s, side = 0) => { const [rx, rz] = right(l); return [l.x + l.dx * s + rx * side, l.z + l.dz * s + rz * side]; };
// A smooth turn from the end of one lane into the start of the next.
function turn(A, l, D, m) {
  const w = Math.hypot(D[0] - A[0], D[1] - A[1]), dot = l.dx * m.dx + l.dz * m.dz, h = dot < -0.5 ? 5.4 : dot > 0.5 ? w / 3 : w * 0.4, B = [A[0] + l.dx * h, A[1] + l.dz * h], C = [D[0] - m.dx * h, D[1] - m.dz * h], o = [];
  for (let i = 1; i < 10; i++) { const t = i / 10, s = 1 - t; o.push([0, 1].map((k) => s * s * s * A[k] + 3 * s * s * t * B[k] + 3 * s * t * t * C[k] + t * t * t * D[k])); } return o;
}
// The shortest way over the lanes, from the lane a vehicle is on (or from a junction) to a lane (or a junction).
function over(n, from, to) {
  const start = from.lane ? [from.lane] : n.out[from.node] ?? [], cost = new Map(), prev = new Map(), open = []; for (const l of start) { cost.set(l, l.len); open.push(l); } const same = from.lane && to.lane === from.lane && to.s > from.s; if (same) return [from.lane];
  while (open.length) { let i = 0; for (let k = 1; k < open.length; k++) if (cost.get(open[k]) < cost.get(open[i])) i = k; const l = open.splice(i, 1)[0]; if ((to.node ? l.to === to.node : l === to.lane) && !(from.lane && to.lane === l && !prev.has(l))) { const o = [l]; for (let p = prev.get(l); p; p = prev.get(p)) { if (o.length > 60) break; o.unshift(p); if (p === from.lane) break; } return o; }
    const next = n.out[l.to], ahead = next.filter((m) => m.to !== l.from); for (const m of ahead.length ? ahead : next) { const c = cost.get(l) + m.len + (m.dx * l.dx + m.dz * l.dz < 0.5 ? 6 : 0); if (c < (cost.get(m) ?? 1e9) || (m === from.lane && !prev.has(m))) { if (m === from.lane && to.lane !== m) continue; cost.set(m, c); prev.set(m, l); if (!open.includes(m)) open.push(m); } } } return null;
}
// Lanes as a line to drive along, from s0 on the first to s1 on the last.
function line(L, s0, s1, parkedA, parkedB) {
  const o = []; L.forEach((l, i) => { const a = i ? BOX : s0, last = i === L.length - 1, b = last ? s1 : l.len - BOX; if (i) o.push(...turn(on(L[i - 1], L[i - 1].len - BOX), L[i - 1], on(l, BOX), l)); const n = Math.max(1, Math.round((b - a) / 3)); for (let k = 0; k <= n; k++) { const s = a + (b - a) * k / n, side = Math.max(parkedA && !i ? KERB * clamp(1 - (s - s0) / 8, 0, 1) : 0, parkedB && last ? KERB * clamp(1 - (s1 - s) / 8, 0, 1) : 0); o.push(on(l, s, side)); } }); return o;
}
const tile = (p) => [p[0] - 0.5, p[1] - 0.5]; // a route is kept as tiles, and walked half a tile further along

// A place to stop at the kerb, near the middle of town, that nobody else has taken.
function park(G, v, q) {
  const n = lanes(v), used = new Set(G.realm.bands.filter((o) => o !== q && !o.gone && o.bay?.v === v.id).map((o) => o.bay.k)); let best = null, bs = 1e9; for (const l of n.L) { if (l.len < 27) continue; const k = l.from + '>' + l.to, s = Math.hypot(l.mid[0] - v.x, l.mid[1] - v.z) + (used.has(k) ? 60 : 0); if (s < bs) { bs = s; best = { v: v.id, k }; } } return best;
}
const bayAt = (n, bay) => { const l = n.L.find((o) => o.from + '>' + o.to === bay?.k); return l && { lane: l, s: l.len / 2 }; };
const gateway = (n, [x, z]) => n.nodes.reduce((b, o) => { const d = Math.hypot(o.p[0] - x, o.p[1] - z); return d < b.d ? { d, k: o.k, p: o.p } : b; }, { d: 1e9 });
// A way over open ground that keeps its distance from walls and trees, with the corners taken off.
function cross(W, v, a, b, near = 1) {
  const P = findPath(W, Math.floor(v.x), Math.floor(v.z), Math.floor(a[0]), Math.floor(a[1]), Math.floor(b[0]), Math.floor(b[1]), { near, wheels: true, limit: 30000 }); if (!P) return []; const o = []; for (let i = 0; i < P.length; i++) { if (i % 2 && i < P.length - 1) continue; let x = 0, z = 0, n = 0; for (let k = -2; k <= 2; k++) { const p = P[clamp(i + k, 0, P.length - 1)]; x += p[0]; z += p[1]; n++; } x /= n; z /= n; o.push(W.occAt(Math.floor(x + 0.5), Math.floor(z + 0.5)) === BLOCKED ? P[i] : [x, z]); } return o;
}
const beyond = (n, P) => { const [x0, z0, x1, z1] = n.box; let i = 0; P.forEach(([x, z], k) => { if (x > x0 && x < x1 && z > z0 && z < z1) i = k + 1; }); return P.slice(Math.min(i, P.length - 1)); };

// The whole journey. `raw` is the country road between two places; its ends inside a town with streets are driven along
// the streets instead. `fresh`: it sets out from a parking place now.
export function trip(G, q, raw, A, B, fresh) {
  const W = G.world; let P = raw.slice(), head = [], tail = [];
  if (streeted(A)) {
    const n = lanes(A); if (fresh) q.bay = park(G, A, q); const at = q.bay?.v === A.id && bayAt(n, q.bay), p = at && on(at.lane, at.s, KERB);
    if (p && (fresh || Math.hypot(p[0] - q.x, p[1] - q.z) < 12)) { P = beyond(n, P); const g = gateway(n, P[0]), L = over(n, at, { node: g.k }); if (L) { const l = L.at(-1); head = line(L, at.s, l.len - BOX, true).map(tile); head.push(...cross(W, A, on(l, l.len - 3), P[0])); } }
  }
  if (streeted(B)) {
    const n = lanes(B), bay = park(G, B, q), at = bayAt(n, bay); if (at) { P = beyond(n, P.reverse()).reverse(); const g = gateway(n, P.at(-1)), L = over(n, { node: g.k }, at); if (L) { q.bay = bay; tail = [...cross(W, B, P.at(-1), [g.p[0] - 0.5, g.p[1] - 0.5], 4), ...line(L, L.length > 1 || at.s > BOX ? BOX : 0, at.s, false, true).map(tile)]; } }
  }
  return [...head, ...P, ...tail];
}
// Out to the side of the parked vehicle where the pavement is.
export const kerbside = (q) => !!q.bay && !q.moving;

// Something stands on the route ahead: find a way round it, and join the route again further on.
export function clear(G, q) {
  if (q.sure > 0) { q.sure--; return; } const W = G.world, p = q.path[q.pi]; if (!p) return; const dx = p[0] + 0.5 - q.x, dz = p[1] + 0.5 - q.z, L = Math.hypot(dx, dz), wide = wheels(q) && !(wayAt(W, Math.floor(p[0] + 0.5), Math.floor(p[1] + 0.5)) & 1) ? 1.1 : 0; if (L < 0.01) return;
  const hit = (x, z) => W.occAt(Math.floor(x), Math.floor(z)) === BLOCKED; let bad = false; for (let s = 0.5; s <= L + 0.4 && !bad; s += 0.8) { const x = q.x + dx / L * s, z = q.z + dz / L * s; bad = hit(x, z) || (wide > 0 && (hit(x + dz / L * wide, z - dx / L * wide) || hit(x - dz / L * wide, z + dx / L * wide))); } if (!bad) return;
  let j = q.pi; for (; j < q.path.length - 1; j++) if (Math.hypot(q.path[j][0] - q.x, q.path[j][1] - q.z) > 15 && !hit(q.path[j][0] + 0.5, q.path[j][1] + 0.5)) break; const t = q.path[j], P = findPath(W, Math.floor(q.x), Math.floor(q.z), Math.floor(q.x), Math.floor(q.z), Math.floor(t[0] + 0.5), Math.floor(t[1] + 0.5), { near: 1, wheels: true, limit: 5000 });
  if (P && P.length > 1) { q.path = [...P.slice(1), ...q.path.slice(j)]; q.pi = 0; q.sure = P.length - 1; } else q.sure = 6;
}

// How fast it may go right now. It slows for bends, and stops for people, for whoever is in front, and at a taken junction.
export function pace(G, q, top, dt) {
  const W = G.world, X = Math.floor(q.x), Z = Math.floor(q.z), hx = Math.sin(q.dir ?? 0), hz = Math.cos(q.dir ?? 0), nose = front(q); let lim = top, room = 60, soft = 60, near = 60;
  const v = G.villages.find((o) => Math.abs(o.x - q.x) < 100 && Math.abs(o.z - q.z) < 100); if (v && q.age > 5) lim = Math.min(lim, 7);
  let d = 0, a = null; for (let i = q.pi, x = q.x, z = q.z; i < q.path.length && d < 6; i++) { const p = q.path[i], ex = p[0] + 0.5 - x, ez = p[1] + 0.5 - z, l = Math.hypot(ex, ez); if (l < 0.05) continue; d += l; x += ex; z += ez; a = [ex / l, ez / l]; const c = a[0] * hx + a[1] * hz; if (c < 0.86) lim = Math.min(lim, q.age > 5 ? 4.2 : 3); }
  if (v) {
    let end = 0; for (let i = q.pi, x = q.x, z = q.z; i < q.path.length && end < 12; i++) { end += Math.hypot(q.path[i][0] + 0.5 - x, q.path[i][1] + 0.5 - z); x = q.path[i][0] + 0.5; z = q.path[i][1] + 0.5; if (i === q.path.length - 1) room = Math.min(room, end + 0.4); }
    for (const p of v.people) { if (p.hidden || p.in || p.band) continue; const ox = p.x - q.x, oz = p.z - q.z, f = ox * hx + oz * hz; if (f > nose * 0.5 && f < nose + 9 && Math.abs(ox * hz - oz * hx) < 1.75) soft = Math.min(soft, Math.max(0, f - nose - 1.1)); }
    for (const c of v.autos ?? []) { const ox = c.x - q.x, oz = c.z - q.z, f = ox * hx + oz * hz; if (f > 0 && f < 24 && Math.abs(ox * hz - oz * hx) < 2 && c.dx * hx + c.dz * hz > 0.3) near = Math.min(near, Math.max(0, f - nose - c.half - 1.3)); }
    if (streeted(v) && wayAt(W, X, Z)) for (const { k, p } of lanes(v).nodes) { const f = (p[0] - q.x) * hx + (p[1] - q.z) * hz, s = Math.abs((p[0] - q.x) * hz - (p[1] - q.z) * hx), h = v.hold?.[k]; if (f > nose + 6 && f < 24 && s < 4 && h && h.truck !== q.id) soft = Math.min(soft, Math.max(0, f - STOP - nose)); }
  }
  for (const o of G.realm.bands) { if (o === q || o.gone || !wheels(o)) continue; const ox = o.x - q.x, oz = o.z - q.z; if (Math.abs(ox) > 26 || Math.abs(oz) > 26) continue; const f = ox * hx + oz * hz, s = Math.abs(ox * hz - oz * hx), c = Math.sin(o.dir ?? 0) * hx + Math.cos(o.dir ?? 0) * hz; if (f > 0 && s < 2 && (c > 0.4 || (c > -0.5 && o.id < q.id))) near = Math.min(near, Math.max(0, f - nose - rear(o) - 1.3)); }
  q.stuck = near < 0.3 ? (q.stuck ?? 0) + dt : 0; if (q.stuck < 40) room = Math.min(room, near); q.held = soft < 0.3 ? (q.held ?? 0) + dt : Math.max(0, (q.held ?? 0) - dt * 0.5); if (q.held < 9) room = Math.min(room, soft); else lim = Math.min(lim, 1.6); // nobody waits for ever: at a crawl, people step aside
  const aim = Math.min(lim, Math.sqrt(9 * room) + (room > 0.3 ? 0.35 : 0)), u = q.u ?? 0; q.u = aim > u ? Math.min(aim, u + 3.4 * dt) : Math.max(aim, u - 12 * dt); if (room < 0.05) q.u = 0; return q.u;
}
// Every town knows which wheels are in it, so that people and other traffic can keep clear.
export function census(G) {
  for (const v of G.villages) v.trucks = []; for (const q of G.realm.bands) { if (q.gone || !wheels(q)) continue; const v = G.villages.find((o) => Math.abs(o.x - q.x) < 110 && Math.abs(o.z - q.z) < 110); if (v) v.trucks.push({ id: q.id, x: q.x, z: q.z, dx: Math.sin(q.dir ?? 0), dz: Math.cos(q.dir ?? 0), front: front(q), rear: rear(q), u: q.moving ? q.u ?? 5 : 0, half: 1.45, park: q.wait > 0, wait: q.held ?? 0 }); }
}
