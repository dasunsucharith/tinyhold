// Railways and shipping lines: where they run, how the land is cut and banked for them, and the trains and ships that keep them busy.
// Everything here is plain data (saved with the game); src/render/lines.js draws it.
import { WL, FREE, RESERVED, BLOCKED } from '../world/world.js';
import { B } from '../world/blocks.js';
import { findPath } from './path.js';
import { AIR, AIRCOST, findField, fly, inside, pave, plan } from './air.js';

export const STEP = 2, PLATFORM = 40; // distance between two points of a line, length of a platform
export const RAILCOST = { wood: 120, stone: 160 }, SHIPCOST = { wood: 90, stone: 20 };
const TOP = [0, 0, 0, 0, 0, 13, 17, 24, 30], SAIL = [0, 3.6, 4.2, 4.8, 5.4, 6.4, 7.2, 8.4, 11], RAIL = 5, LONG = 640, SEA = 760;
const NEAR = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
const hyp = Math.hypot;

// Cheapest way over a coarse grid. Cells are [i, j]; `cost` returns a price per unit of length, or Infinity.
function grid(starts, goal, guess, cost, most) {
  const K = (i, j) => (i + 4096) * 8192 + j + 4096, best = new Map(), from = new Map(), shut = new Set(), H = [];
  const push = (f, i, j) => { let n = H.length; H.push([f, i, j]); while (n) { const p = (n - 1) >> 1; if (H[p][0] <= H[n][0]) break; [H[p], H[n]] = [H[n], H[p]]; n = p; } };
  const pop = () => { const r = H[0], l = H.pop(); if (H.length) { H[0] = l; let n = 0; for (;;) { let c = 2 * n + 1; if (c >= H.length) break; if (c + 1 < H.length && H[c + 1][0] < H[c][0]) c++; if (H[c][0] >= H[n][0]) break; [H[c], H[n]] = [H[n], H[c]]; n = c; } } return r; };
  for (const [i, j] of starts) { best.set(K(i, j), 0); push(guess(i, j), i, j); }
  for (let n = 0; H.length && n < most;) {
    const [, i, j] = pop(), k = K(i, j); if (shut.has(k)) continue; shut.add(k); n++;
    if (goal(i, j)) { const o = [[i, j]]; let c = k; while (from.has(c)) { const [p, a, b] = from.get(c); o.push([a, b]); c = p; } return o.reverse(); }
    for (const [a, b] of NEAR) { const I = i + a, J = j + b, q = K(I, J); if (shut.has(q)) continue; const m = cost(I, J, i, j); if (m === Infinity) continue; const g = best.get(k) + m * (a && b ? 1.414 : 1); if (g < (best.get(q) ?? Infinity)) { best.set(q, g); from.set(q, [k, i, j]); push(g + guess(I, J), I, J); } }
  }
  return null;
}
// Corners become curves; then points at even steps.
function curve(P, times) { for (let n = 0; n < times; n++) { const o = [P[0]]; for (let i = 0; i + 1 < P.length; i++) { const [a, b] = P[i], [c, d] = P[i + 1]; if (i) o.push([a * 0.75 + c * 0.25, b * 0.75 + d * 0.25]); if (i + 2 < P.length) o.push([a * 0.25 + c * 0.75, b * 0.25 + d * 0.75]); } o.push(P.at(-1)); P = o; } return P; }
function even(P, step) { let L = 0; for (let i = 1; i < P.length; i++) L += hyp(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); const n = Math.max(2, Math.round(L / step)), d = L / n, o = [P[0].slice()]; let i = 1, left = d, [x, z] = P[0]; while (o.length < n && i < P.length) { const [a, b] = P[i], l = hyp(a - x, b - z); if (l < left) { left -= l; x = a; z = b; i++; } else { x += (a - x) / l * left; z += (b - z) / l * left; o.push([x, z]); left = d; } } o.push(P.at(-1).slice()); return o; }

// Gentle bends: corners are rounded off, then the line is bent like a steel ruler that is held firmly at both stations.
function ruler(P, keep, soft) {
  const n = P.length, a = keep, b = n - 1 - keep; if (b - a < 6) return P; const X = P.map((p) => p[0]), Z = P.map((p) => p[1]);
  for (const V of [X, Z]) { for (let k = 0; k < Math.min(40, soft); k++) for (let i = a; i <= b; i++) V[i] = (V[i - 1] + 2 * V[i] + V[i + 1]) / 4; const D = new Float64Array(n); for (let k = 0; k < soft; k++) { for (let i = a - 1; i <= b + 1; i++) D[i] = V[i - 1] - 2 * V[i] + V[i + 1]; for (let i = a; i <= b; i++) V[i] -= 0.06 * (D[i - 1] - 2 * D[i] + D[i + 1]); } }
  return X.map((x, i) => [x, Z[i]]);
}

// Where something is after `s` units along a line: x, y, z, heading, slope.
export function along(l, s) { const P = l.P, d = l.L / (P.length - 1), f = Math.max(0, Math.min(P.length - 1.0001, s / d)), i = f | 0, u = f - i, a = P[i], b = P[i + 1], h = (p) => p[2] ?? 0; return { x: a[0] + (b[0] - a[0]) * u, z: a[1] + (b[1] - a[1]) * u, y: h(a) + (h(b) - h(a)) * u, dir: Math.atan2(b[0] - a[0], b[1] - a[1]), up: Math.atan2(h(b) - h(a), d) }; }

export class Lines {
  constructor(game, d) { this.game = game; this.rails = []; this.ships = []; this.piers = {}; this.airs = []; this.fields = {}; this.next = 1; this.wait = {}; this.t = 6; if (d) Object.assign(this, structuredClone(d)); }
  save() { const { game, ...o } = this; void game; return structuredClone(o); }
  of(kind, a, b) { return this[kind].find((l) => (l.a === a.id && l.b === b.id) || (l.a === b.id && l.b === a.id)); }
  // Every town that can be reached from this one without changing the kind of transport.
  joined(kind, v) { const S = new Set([v.id]); for (let more = true; more;) { more = false; for (const l of this[kind]) if (l.done && S.has(l.a) !== S.has(l.b)) { S.add(l.a); S.add(l.b); more = true; } } return S; }

  // ---- asking for a line. Returns why not, or ''.
  can(kind, a, b) {
    const G = this.game, r = G.realm.of(a, b), rail = kind === 'rails', air = kind === 'airs', c = rail ? RAILCOST : air ? AIRCOST : SHIPCOST; if (this.of(kind, a, b)) return 'There is one already'; if (r.war) return 'Not in the middle of a war'; if (!r.pact && a.flag !== b.flag) return 'Agree to trade first';
    if (rail && !(a.has('railways') && b.has('railways'))) return `${a.has('railways') ? b.name : a.name} must study railways first`; if (air) { const no = [a, b].find((v) => v.age < 6 || !v.has('motor')); if (no) return `${no.name} must study motor cars before anyone can fly`; const full = [a, b].find((v) => this.airs.filter((l) => l.a === v.id || l.b === v.id).length > 2); if (full) return `The airfield of ${full.name} is full`; if (a.pop < 12) return 'Too few people for an airfield'; } else if (!rail && (a.age < 1 || b.age < 1)) return 'Nobody knows how to build ships yet';
    if (hyp(a.x - b.x, a.z - b.z) > (rail ? LONG : air ? AIR : SEA)) return 'It is too far away'; if ((this.wait[kind + a.id + '-' + b.id] ?? 0) > G.day) return rail ? 'The surveyors found no way through' : air ? 'There is no level ground for an airfield' : 'No open water joins the two towns'; if (a.wood < c.wood || a.stone < c.stone) return `Needs ${c.wood} wood and ${c.stone} stone`; return '';
  }
  // An airfield is laid out once, when its town first needs it.
  field(v) { const f = this.fields[v.id]; if (f && !f.no) return f; if (f && f.no > this.game.day) return null; const n = findField(this, v); this.fields[v.id] = n ?? { no: this.game.day + 12 }; if (n) pave(this, n); return n; }
  openAir(a, b) {
    const why = this.can('airs', a, b); if (why) return why; const fa = this.field(a), fb = fa && this.field(b), free = (v) => [0, 1, 2].find((k) => !this.airs.some((l) => (l.a === v.id && l.ka === k) || (l.b === v.id && l.kb === k))), ka = free(a), kb = free(b), l = fa && fb && plan(this, a, b, fa, fb, ka, kb); if (!l) { this.wait['airs' + a.id + '-' + b.id] = this.wait['airs' + b.id + '-' + a.id] = this.game.day + 7; return 'There is no level ground for an airfield'; }
    a.wood -= AIRCOST.wood; a.stone -= AIRCOST.stone; Object.assign(l, { id: this.next++, a: a.id, b: b.id, ka, kb, done: true, T: { s: 0, u: 0, dir: 1, wait: 32, n: 0 } }); this.airs.push(l); this.say(a, b, `${a.name} and ${b.name} are now joined through the air.`); this.game.emit({ t: 'line', kind: 'airs', a: a.id, b: b.id, x: fa.x, z: fa.z }); return '';
  }
  open(kind, a, b) {
    if (kind === 'airs') return this.openAir(a, b);
    const why = this.can(kind, a, b); if (why) return why; const rail = kind === 'rails', c = rail ? RAILCOST : SHIPCOST, l = rail ? this.survey(a, b) : this.chartSea(a, b); if (!l) { this.wait[kind + a.id + '-' + b.id] = this.wait[kind + b.id + '-' + a.id] = this.game.day + 7; return rail ? 'The surveyors found no way through' : 'No open water joins the two towns'; }
    a.wood -= c.wood; a.stone -= c.stone; Object.assign(l, { id: this.next++, a: a.id, b: b.id, i: 0, done: !rail, T: { s: rail ? PLATFORM / 2 : 0, u: 0, dir: 1, wait: 9, n: 0 } }); this[kind].push(l);
    this.say(a, b, rail ? `Work begins on a railway from ${a.name} to ${b.name}.` : `A ship now sails between ${a.name} and ${b.name}.`); return '';
  }
  say(a, b, t) { this.game.realm.news(t, a, b); }

  // The land as it is where somebody has been, and as it will be elsewhere: looking should not cost the time of making it.
  land(x, z) { const W = this.game.world; return W.peek(x >> 5, z >> 5) ? W.groundAt(x, z) : W.height(x, z); }
  use(x, z) { const W = this.game.world; return W.peek(x >> 5, z >> 5) ? W.occAt(x, z) : FREE; }
  // ---- a railway
  // A flat, free strip at the edge of town that points the right way.
  site(v, to) {
    const W = this.game.world, t0 = Math.atan2(to.x - v.x, to.z - v.z); let best = null, bs = 1e9;
    for (const da of [0, 0.25, -0.25, 0.5, -0.5, 0.8, -0.8, 1.15, -1.15, 1.6, -1.6, 2.1, -2.1, 2.7, -2.7]) for (let d = 58; d <= 222; d += 8) for (const turn of [0, 0.6, -0.6, 1.2, -1.2]) {
      const a = t0 + da, x = v.x + Math.sin(a) * d, z = v.z + Math.cos(a) * d, q = a + turn, ux = Math.sin(q), uz = Math.cos(q); if (this.rails.some((l) => [l.A, l.B].some((s) => hyp(s.x - x, s.z - z) < 50))) continue; let s = Math.abs(da) * 14 + (d - 58) * 0.35 + Math.abs(turn) * 6; if (s >= bs) continue; let lo = 99, hi = 0, sum = 0, n = 0, bad = false;
      for (let i = -24; i <= 24 && !bad; i += 4) for (let o = -5; o <= 11; o += 4) { const X = Math.round(x + ux * i + uz * o), Z = Math.round(z + uz * i - ux * o), g = this.land(X, Z), oc = this.use(X, Z); if (g <= WL || oc === RESERVED || (oc === BLOCKED && ![...W.treesNear(X, Z, 0)].some((t) => t.alive))) { bad = true; break; } lo = Math.min(lo, g); hi = Math.max(hi, g); sum += g; n++; if (hi - lo > 12) { bad = true; break; } }
      if (bad || this.taken(x + ux * 34, z + uz * 34) || this.taken(x + ux * 44, z + uz * 44)) continue; s += (hi - lo) * 5; if (s < bs) { bs = s; best = { x, z, ux, uz, y: Math.round(sum / n) }; }
    } return best;
  }
  survey(a, b) {
    const W = this.game.world, V = this.game.villages, hits = (P) => Object.values(this.fields).some((f) => !f.no && P.some((p) => inside(f, p[0], p[1], 5))) || V.some((v) => P.some((p) => hyp(p[0] - v.x, p[1] - v.z) < 230) && v.buildings.some((o) => P.some(([x, z]) => x > o.x - 3 && z > o.z - 3 && x < o.x + o.w + 3 && z < o.z + o.d + 3))), A = this.site(a, b), Z = A && this.site(b, a); if (!Z) return null; const C = 10, end = (s, d) => [s.x + s.ux * d, s.z + s.uz * d], [ax, az] = end(A, 34), [bx, bz] = end(Z, 34), gi = Math.round(bx / C), gj = Math.round(bz / C), hs = new Map(), H = (i, j) => { const k = i + ',' + j; let h = hs.get(k); if (h === undefined) hs.set(k, (h = W.height(i * C, j * C))); return h; };
    const far = hyp(ax - bx, az - bz) * 1.35 + 160, S = [Math.round(ax / C), Math.round(az / C)], R = grid([S], (i, j) => i === gi && j === gj, (i, j) => hyp(i - gi, j - gj), (i, j, p, q) => { const x = i * C, z = j * C; if (hyp(x - ax, z - az) + hyp(x - bx, z - bz) > far) return Infinity; if (!(i === gi && j === gj)) for (const v of V) { const d = hyp(v.x - x, v.z - z); if (d < (v === a || v === b ? 50 : 70) || (d < 210 && this.taken(x, z)) || (d < 230 && v.buildings.some((o) => [[x, z], [(x + p * C) / 2, (z + q * C) / 2]].some(([X, Z]) => X > o.x - 5 && Z > o.z - 5 && X < o.x + o.w + 5 && Z < o.z + o.d + 5)))) return Infinity; } if (hyp(x - A.x, z - A.z) < 26 || hyp(x - Z.x, z - Z.z) < 26) return Infinity; const h = H(i, j), d = Math.abs(h - H(p, q)); let side = 0; for (const s of [A, Z]) { const r = hyp(x - s.x, z - s.z); if (r < 90 && ((x - s.x) * s.ux + (z - s.z) * s.uz) < r * 0.6) side += 5; } return side + 1 + d * d * 0.045 + (h <= WL ? 1.6 : 0) + Math.max(0, h - 40) * 0.12; }, 9000); if (!R) return null;
    const mid = R.slice(1, -1).map(([i, j]) => [i * C, j * C]), P0 = even([...even([end(A, -20), end(A, 24)], 2).slice(0, -1), ...curve([end(A, 24), [ax, az], ...mid, [bx, bz], end(Z, 24)], 4), ...even([end(Z, 24), end(Z, -20)], 2).slice(1)], STEP), P = [9000, 2500, 600, 120].map((k) => () => even(ruler(P0, 20, k), STEP)).reduce((o, f) => o ?? (hits(f = f()) ? null : f), null), n = P?.length; if (!P) return null;
    // heights: gentle slopes, over water on a bridge
    const y = P.map(([x, z]) => { const g = this.land(Math.floor(x), Math.floor(z)); return g <= WL ? WL + 3 : g; }), flat = Math.ceil(46 / STEP), wet = P.map(([x, z]) => this.land(Math.floor(x), Math.floor(z)) <= WL), top = 0.16; const pin = () => { for (let i = 0; i < flat; i++) { y[i] = A.y; y[n - 1 - i] = Z.y; } }; pin();
    for (let k = 0; k < 70; k++) { for (let i = 1; i < n - 1; i++) y[i] = (y[i - 1] + 2 * y[i] + y[i + 1]) / 4; pin(); } for (let i = 0; i < n; i++) if (wet[i]) y[i] = Math.max(y[i], WL + 2.6);
    const hi = y.slice(), lo = y.slice(); for (let i = 1; i < n; i++) { hi[i] = Math.max(hi[i], hi[i - 1] - top); lo[i] = Math.min(lo[i], lo[i - 1] + top); } for (let i = n - 2; i >= 0; i--) { hi[i] = Math.max(hi[i], hi[i + 1] - top); lo[i] = Math.min(lo[i], lo[i + 1] + top); } for (let i = 0; i < n; i++) y[i] = hi[i] * 0.4 + lo[i] * 0.6; // half dug, half banked
    for (let i = 0; i < n; i++) if (wet[i]) y[i] = Math.max(y[i], WL + 2.6); for (let i = 1; i < n; i++) if (y[i] > WL && y[i - 1] - top > y[i] && wet[i - 1]) y[i] = y[i - 1] - top; for (let i = n - 2; i >= 0; i--) if (y[i + 1] - top > y[i] && wet[i + 1]) y[i] = y[i + 1] - top; pin(); // from each station outwards no slope is steeper than a train can climb, whatever has to be dug or bridged
    for (let i = flat; i < n; i++) y[i] = Math.min(y[i - 1] + top, Math.max(y[i - 1] - top, y[i])); for (let i = n - 1 - flat; i >= 0; i--) y[i] = Math.min(y[i + 1] + top, Math.max(y[i + 1] - top, y[i])); for (let i = 1; i < n; i++) if (Math.abs(y[i] - y[i - 1]) > 0.3 || (wet[i] && y[i] < WL + 1.2)) return null;
    for (let i = 0; i < n; i++) P[i][2] = Math.round(y[i] * 100) / 100; let L = 0; for (let i = 1; i < n; i++) L += hyp(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (L > LONG * 1.7) return null;
    // the platform is on the side of the houses
    const st = (s, v) => ({ x: s.x, z: s.z, y: s.y, ux: s.ux, uz: s.uz, side: 1, v: v.id }), K = { P, L, A: st(A, a), B: st(Z, b) }; for (const s of [K.A, K.B]) this.ground(s); return K;
  }
  // Houses, fields and yards within a few steps?
  taken(x, z) { const W = this.game.world; for (let a = -4; a <= 4; a += 2) for (let b = -4; b <= 4; b += 2) { const o = this.use(x + a, z + b); if (o === RESERVED || (o === BLOCKED && ![...W.treesNear(x + a, z + b, 0)].some((t) => t.alive))) return true; } return false; }
  // The station's own ground: level, and a path that leads to it.
  ground(s) {
    const W = this.game.world, v = this.game.villages[s.v]; for (let i = -23; i <= 23; i += 0.5) for (let o = -3; o <= 12; o += 0.5) { const x = Math.floor(s.x + s.ux * i + s.uz * o), z = Math.floor(s.z + s.uz * i - s.ux * o), g = W.groundAt(x, z); if (W.occAt(x, z) === RESERVED) continue; for (const t of [...W.treesNear(x, z, 1)]) if (t.alive) this.game.fell(t, 1, 0); if (g !== s.y) W.setColumn(x, z, s.y); if (o > 2 && o < 11) W.set(x, s.y, z, B.PAVE); W.setOcc(x, z, o > 5.6 && o < 10.5 && Math.abs(i) < 6 ? BLOCKED : RESERVED); }
    const X = Math.floor(s.x + s.uz * 14), Z = Math.floor(s.z - s.ux * 14), p = findPath(W, v.x, v.z, v.x, v.z, X, Z, { road: true, near: 3, limit: 30000 }); if (p) v.roadQ.push(...p); s.gate = [X, Z];
  }
  // One more length of track: trees go, hills are cut, dips are banked. High bridges and tunnels leave the land as it is.
  lay(l) {
    const W = this.game.world, i = l.i++, p = l.P[i], q = l.P[Math.min(i + 1, l.P.length - 1)], o = l.P[Math.max(0, i - 1)], d = hyp(q[0] - o[0], q[1] - o[1]) || 1, nx = -(q[1] - o[1]) / d, nz = (q[0] - o[0]) / d, Y = Math.round(p[2]), done = new Set();
    for (let e = -4; e <= 4; e += 0.5) for (const f of [0, 0.5]) {
      const x = Math.floor(p[0] + (q[0] - p[0]) * f + nx * e), z = Math.floor(p[1] + (q[1] - p[1]) * f + nz * e), k = x + ',' + z; if (done.has(k)) continue; done.add(k); if (W.occAt(x, z) !== FREE && !(W.occAt(x, z) === RESERVED && this.game.villages.every((v) => hyp(v.x - x, v.z - z) > 70))) { const t = [...W.treesNear(x, z, 0)].find((t) => t.alive); if (!t) continue; if (W.groundAt(x, z) - Y < 14) this.game.fell(t, nx, nz); else continue; }
      const g = W.groundAt(x, z), a = Math.abs(e), h = g - Y; if (W.isWater(x, z) || h > 14 || h < -3) { if (h <= 1 && a < 2) W.setOcc(x, z, RESERVED); continue; }
      if (a <= 2.5) { if (h) W.setColumn(x, z, Y); W.set(x, Y, z, B.GRAVEL); const u = W.get(x, Y + 1, z); if (u && u !== B.WATER) W.set(x, Y + 1, z, 0); W.setOcc(x, z, RESERVED); } else { const m = Math.ceil((a - 2.5) * 2); if (h > m) W.setColumn(x, z, Y + m); else if (h < -m) W.setColumn(x, z, Y - m); }
    }
    if (l.i >= l.P.length) { l.done = true; const G = this.game, a = G.villages[l.a], b = G.villages[l.b]; this.say(a, b, `The railway from ${a.name} to ${b.name} is open. Everybody wants to be on the first train.`); G.emit({ t: 'line', kind: 'rails', a: l.a, b: l.b, x: l.A.x, z: l.A.z }); for (const v of [a, b]) v.gather('parade', 0.2); }
  }

  // ---- shipping
  deep(i, j) { const W = this.game.world, x = i * 4, z = j * 4, k = (i + 4096) * 8192 + j + 4096, M = (this.game.sea ??= new Map()); let d = M.get(k); if (d === undefined) { d = true; for (const [a, b] of [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]]) if (W.height(x + a, z + b) > WL - 1) { d = false; break; } M.set(k, d); } return d && !this.bridged(x, z); }
  bridged(x, z) { const W = this.game.world; for (const [a, b] of [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]]) { const c = W.peek((x + a) >> 5, (z + b) >> 5); if (c && (W.groundAt(x + a, z + b) >= WL || W.get(x + a, WL + 1, z + b))) return true; } return false; }
  // Places in deep water next to a dry, free bank, the nearest first.
  shores(v) {
    const W = this.game.world, o = []; for (let i = Math.round((v.x - 112) / 4); i <= (v.x + 112) / 4; i++) for (let j = Math.round((v.z - 112) / 4); j <= (v.z + 112) / 4; j++) { const d = hyp(i * 4 - v.x, j * 4 - v.z); if (d > 112 || d < 24 || !this.deep(i, j)) continue; let at = null; for (const [a, b] of NEAR) { for (let r = 4; r <= 13 && !at; r++) { const l = hyp(a, b), x = Math.round(i * 4 + a / l * r), z = Math.round(j * 4 + b / l * r), h = W.height(x, z); if (h > WL && h < WL + 5) { at = { x, z, r }; break; } } if (at) break; } if (at) o.push({ i, j, lx: at.x, lz: at.z, s: d + at.r * 3 }); } return o.sort((a, b) => a.s - b.s).slice(0, 40);
  }
  // Each town by the water gets one pier, with a few boats that go out to fish.
  pier(v) {
    const id = v.id, had = this.piers[id]; if (had !== undefined) return had; const W = this.game.world; for (const c of this.shores(v)) {
      const dx = c.i * 4 - c.lx, dz = c.j * 4 - c.lz, d = hyp(dx, dz), ux = dx / d, uz = dz / d, X = c.lx - Math.round(ux * 2), Z = c.lz - Math.round(uz * 2); if (W.occAt(c.lx, c.lz) || W.groundAt(c.lx, c.lz) <= WL) continue; const p = findPath(W, v.x, v.z, v.x + 5, v.z + 3, X, Z, { near: 3, limit: 14000 }); if (!p) continue;
      const cells = [[c.i, c.j]], S = new Set([cells[0].join()]); for (let n = 0; n < cells.length && cells.length < 90; n++) for (const [a, b] of NEAR) { const i = cells[n][0] + a, j = cells[n][1] + b, k = i + ',' + j; if (!S.has(k) && hyp(i - c.i, j - c.j) < 9 && this.deep(i, j)) { S.add(k); cells.push([i, j]); } } if (cells.length < 5) continue;
      for (const [x, z] of p) { if (W.occAt(x, z) === FREE) v.roadQ.push([x, z]); } return (this.piers[id] = { x: c.lx, z: c.lz, ux, uz, len: Math.min(9, d + 1), i: c.i, j: c.j, cells, y: Math.max(WL + 1, W.groundAt(c.lx, c.lz)) });
    } return (this.piers[id] = null);
  }
  chartSea(a, b) {
    const A = this.pier(a), Z = this.pier(b); if (!A || !Z) return null; const R = grid([[A.i, A.j]], (i, j) => i === Z.i && j === Z.j, (i, j) => hyp(i - Z.i, j - Z.j), (i, j) => (this.deep(i, j) ? (NEAR.every(([p, q]) => this.deep(i + p, j + q)) ? 1 : 1.7) : Infinity), 12000); if (!R || R.length < 6) return null;
    const P = even(curve(R.map(([i, j]) => [i * 4, j * 4]), 3), STEP); let L = 0; for (let i = 1; i < P.length; i++) L += hyp(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); return { P: P.map(([x, z]) => [Math.round(x * 100) / 100, Math.round(z * 100) / 100]), L };
  }

  // ---- time
  step(dt) {
    const G = this.game; for (const l of this.rails) if (l.done) this.run(l, dt, l.T, TOP, PLATFORM / 2, 1.5); else { l.d = (l.d ?? 0) + dt; while (l.d > 0.42 && !l.done) { l.d -= 0.42; this.lay(l); } } for (const l of this.ships) this.run(l, dt, l.T, SAIL, 0, 0.5); for (const l of this.airs) fly(this, l, dt); for (const k in this.fields) { const f = this.fields[k]; if (f.t < 30) f.t += dt; }
    if ((this.t -= dt) > 0) return; this.t = 5; const V = G.villages, n = V.length, k = (this.k = ((this.k ?? -1) + 1) % n), v = V[k]; if (v.age > 0 && v.pop > 7 && this.piers[v.id] === undefined) this.pier(v); const P = this.piers[v.id]; if (P) v.food = Math.min(v.room(), v.food + (0.5 + v.age * 0.25) * n / 4); // the day's catch
    for (const l of this.ships) if (l.a === v.id && !l.shut && l.P.some(([x, z], i) => i % 3 === 0 && this.bridged(Math.round(x), Math.round(z)))) l.shut = true; if (this.ships.some((l) => l.shut && l.T.wait > 0)) { for (const l of this.ships) if (l.shut) this.say(V[l.a], V[l.b], `A bridge now closes the water between ${V[l.a].name} and ${V[l.b].name}, and the ship is sold.`); this.ships = this.ships.filter((l) => !l.shut); }
    if ((v.led && !v.helper) || v.age < 1 || G.day < 3) return; // the council plans lines by itself, one at a time
    const busy = this.rails.some((l) => !l.done), rail = !busy && this.joined('rails', v), sea = this.joined('ships', v); if (v.age > 5 && this.k % 2 === (G.day | 0) % 2 && v.wood > AIRCOST.wood * 2 && v.stone > AIRCOST.stone * 1.8) { const sky = this.joined('airs', v), o = V.filter((q) => q !== v && !sky.has(q.id) && hyp(q.x - v.x, q.z - v.z) > 240 && !this.can('airs', v, q)).sort((p, q) => hyp(p.x - v.x, p.z - v.z) - hyp(q.x - v.x, q.z - v.z))[0]; if (o) { this.open('airs', v, o); return; } } for (const o of V.slice().sort((p, q) => hyp(p.x - v.x, p.z - v.z) - hyp(q.x - v.x, q.z - v.z))) { if (o === v) continue; if (rail && !rail.has(o.id) && v.wood > RAILCOST.wood * 1.8 && v.stone > RAILCOST.stone * 1.6 && !this.can('rails', v, o)) { this.open('rails', v, o); return; } if (!sea.has(o.id) && v.wood > SHIPCOST.wood * 2 && !this.can('ships', v, o)) { this.open('ships', v, o); return; } }
  }
  // There and back again: speed up, brake in time, stand still, and swap what each side has too much of.
  run(l, dt, T, V, end, acc) {
    const G = this.game, a = G.villages[l.a], b = G.villages[l.b]; if (T.wait > 0) { T.u = 0; T.wait -= dt; if (T.wait <= 0) { if (G.realm.of(a, b).war) T.wait = 6; else { T.n++; G.emit({ t: 'depart', kind: end ? 'rails' : 'ships', age: Math.min(a.age, b.age), ...along(l, T.s) }); } } return; }
    const goal = T.dir > 0 ? l.L - end : end, left = Math.abs(goal - T.s), top = V[Math.min(a.age, b.age)] || V[RAIL], aim = Math.min(top, Math.sqrt(2 * acc * 0.8 * left) + 0.25); T.u = aim > T.u ? Math.min(aim, T.u + acc * dt) : aim; T.s += T.dir * Math.min(left, T.u * dt); if (left > 0.12) return;
    T.s = goal; T.u = 0; T.wait = (end ? 13 : 11) + (G.hour < 5 || G.hour > 21 ? 9 : 0); const [x, y] = T.dir > 0 ? [a, b] : [b, a]; T.dir = -T.dir; G.emit({ t: 'arrive2', kind: end ? 'rails' : 'ships', id: l.id, at: y.id });
    this.swap(x, y, (end ? 22 : 12) + x.age * 4, T.n);
  }
  // Each side sends what it has too much of, and people come home with ideas.
  swap(x, y, most, trips) {
    const G = this.game, more = ['food', 'wood', 'stone'].sort((p, q) => x[q] / (y[q] + 30) - x[p] / (y[p] + 30))[0], n = Math.min(most, Math.max(0, x[more] - 90) * 0.12); x[more] -= n; y[more] = Math.min(y.room(), y[more] + n * 1.3); G.realm.trust(x, y, 0.5); if (trips % 3 === 0) G.realm.teach(x, y); for (const v of [x, y]) v.unrest = Math.max(0, v.unrest - 0.3);
  }
  // Is a train about to pass this point? People on the road wait for it.
  passing(x, z) { for (const l of this.rails) { if (!l.done || l.T.wait > 0) continue; const T = l.T, c = along(l, T.s); if (hyp(c.x - x, c.z - z) > T.u * 3 + 40) continue; let near = 99, inside = false; for (let k = -20; k <= 20 + T.u * 2.6; k += 2) { const p = along(l, T.s + T.dir * k), d = hyp(p.x - x, p.z - z); if (d < near) near = d; if (d < 3) inside = true; } if (!inside && near < 5.5) return true; } return false; }
}
