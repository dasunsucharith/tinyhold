// Flying: where airfields lie, how a flight is planned, and the machines on their way.
// A field with a runway serves aeroplanes. Where the land is too rough for one there is a landing ground, for airships, helicopters and what comes after.
import { WL, FREE, RESERVED, BLOCKED } from '../world/world.js';
import { B } from '../world/blocks.js';
import { findPath } from './path.js';

export const AIRCOST = { wood: 140, stone: 180 }, AIR = 1500, CLIMB = 0.26;
const hyp = Math.hypot, STEP = 3, FAST = { run: [0, 0, 0, 0, 0, 0, 21, 32, 38], pad: [0, 0, 0, 0, 0, 0, 9, 17, 27] };
export const side = (f, i, o) => [f.x + f.ux * i + f.uz * o, f.z + f.uz * i - f.ux * o]; // i along the runway, o across it, towards the terminal
export const stand = (f, k) => (f.half ? side(f, (k - 1) * 17, 14) : [f.x, f.z]);

// The best level place at the edge of town: a long runway, a short one, or a round landing ground.
export function findField(L, v) {
  const W = L.game.world, V = L.game.villages, memo = new Map(), land = (x, z) => { const k = x * 65536 + z; let g = memo.get(k); if (g === undefined) memo.set(k, (g = L.land(x, z))); return g; };
  for (const [half, o0, o1, most, far] of [[46, -8, 34, 14, 360], [36, -8, 34, 16, 360], [0, -13, 27, 13, 260]]) {
    let best = null, bs = 1e9; for (let d = 62; d <= far; d += 9) for (let n = 0; n < 24; n++) {
      const a = n * 0.262 + d * 0.013, x = Math.round(v.x + Math.sin(a) * d), z = Math.round(v.z + Math.cos(a) * d); if (d * 0.3 >= bs || V.some((o) => o !== v && hyp(o.x - x, o.z - z) < 110)) continue;
      for (let t = 0; t < 8; t++) {
        const q = t * 0.785 + a, f = { x, z, ux: Math.sin(q), uz: Math.cos(q), half }, H = half ? half + 4 : 13; let lo = 99, hi = 0, sum = 0, c = 0, bad = false;
        for (let i = -H; i <= H && !bad; i += 6) for (let o = o0; o <= o1; o += 6) { const p = side(f, i, o), X = Math.round(p[0]), Z = Math.round(p[1]), g = land(X, Z), oc = L.use(X, Z); if (g <= WL || oc === RESERVED || (oc === BLOCKED && ![...W.treesNear(X, Z, 0)].some((e) => e.alive))) { bad = true; break; } lo = Math.min(lo, g); hi = Math.max(hi, g); sum += g; c++; if (hi - lo > most) { bad = true; break; } }
        if (bad) continue; const s = d * 0.3 + (hi - lo) * 4; if (s >= bs || L.rails.some((l) => l.P.some((p) => inside(f, p[0], p[1], 7)))) continue; bs = s; best = { ...f, y: Math.round(sum / c), v: v.id, t: 0 };
      }
    } if (best) return best;
  } return null;
}
export function inside(f, x, z, m = 0) { const a = x - f.x, b = z - f.z, i = a * f.ux + b * f.uz, o = a * f.uz - b * f.ux, H = f.half ? f.half + 4 : 13; return Math.abs(i) < H + m && o > (f.half ? -8 : -13) - m && o < (f.half ? 34 : 27) + m; }

// Level ground with banks that run out softly, and a path from the town to the door.
export function pave(L, f) {
  const G = L.game, W = G.world, v = G.villages[f.v], H = f.half ? f.half + 4 : 13, o0 = f.half ? -8 : -13, o1 = f.half ? 34 : 27, E = 9, done = new Set();
  for (let i = -H - E; i <= H + E; i += 0.6) for (let o = o0 - E; o <= o1 + E; o += 0.6) {
    const p = side(f, i, o), x = Math.floor(p[0]), z = Math.floor(p[1]), k = x * 65536 + z; if (done.has(k)) continue; done.add(k); const oc = W.occAt(x, z), out = Math.max(0, Math.abs(i) - H, o0 - o, o - o1), g = W.groundAt(x, z); if (oc === RESERVED || g <= WL) continue;
    if (out > 0) { const y = Math.round(f.y + (g - f.y) * (out / E)); if (y !== g && y > WL) { for (const t of [...W.treesNear(x, z, 0)]) if (t.alive) G.fell(t, 1, 0); W.setColumn(x, z, y); } continue; }
    for (const t of [...W.treesNear(x, z, 1)]) if (t.alive) G.fell(t, 1, 0); if (g !== f.y) W.setColumn(x, z, f.y); for (let h = 1; h < 3; h++) if (W.get(x, f.y + h, z)) W.set(x, f.y + h, z, 0); const strip = f.half ? Math.abs(o) < 4.6 && Math.abs(i) <= f.half + 2 : hyp(i, o) < 9.5, apron = f.half ? o > 4 && o < 30 && i > -34 && i < 29 : o > 5 && o < 25 && Math.abs(i) < 9; if (strip) W.set(x, f.y, z, f.half ? B.ASPHALT : B.CONCRETE); else if (apron) W.set(x, f.y, z, B.PAVE); W.setOcc(x, z, strip || apron ? BLOCKED : RESERVED);
  }
  const [X, Z] = side(f, 0, o1 + 3).map(Math.floor), way = findPath(W, v.x, v.z, v.x, v.z, X, Z, { road: true, near: 5, limit: 30000 }); if (way) v.roadQ.push(...way);
}

export function plan(L, a, b, fa, fb, ka, kb) { const hop = hyp(a.x - b.x, a.z - b.z) < 235 || ka === 2 || kb === 2; return (fa.half && fb.half && !hop && route(L, a, b, fa, fb, ka, kb, true)) || route(L, a, b, fa, fb, ka, kb, false); }

// From stand to stand: taxi out, turn, run, climb, and the same the other way round, so one route serves both directions.
// Everything tall that stands in a town: middle, half width and the height of the roof.
export function roofs(W, v) { return v.buildings.map((b) => { const w = b.w ?? 1, d = b.d ?? 1, x = Math.floor(b.x + w / 2), z = Math.floor(b.z + d / 2); let t = 0; for (let i = 0; i < w; i += 2) for (let j = 0; j < d; j += 2) t = Math.max(t, W.topAt(Math.floor(b.x) + i, Math.floor(b.z) + j)); return [x, z, Math.max(w, d) / 2, t]; }); }
const built = (G) => G.villages.reduce((s, v) => s + v.buildings.length * 7 + v.age, 0);

function route(L, a, b, fa, fb, ka, kb, run) {
  let best = null; const V = L.game.villages, R = V.map((v) => null), roof1 = (x, z) => { let h = 0; for (const v of V) { if (hyp(v.x - x, v.z - z) > 150) continue; for (const q of (R[v.id] ??= roofs(L.game.world, v))) if (q[3] > h && Math.abs(q[0] - x) < q[2] + 7 && Math.abs(q[1] - z) < q[2] + 7) h = q[3]; } return h; };
  const ground = (f, k, s) => { if (!run) return [stand(f, k)]; const h = f.half, i = (k - 1) * 17, o = [stand(f, k), side(f, i - s * 9, 5), side(f, i - s * 15, 2.2), side(f, -s * (h - 5), 2.2)]; for (let q = 1; q < 6; q++) { const t = q / 6 * Math.PI; o.push(side(f, -s * (h - 5 + Math.sin(t) * 3), 0.2 + Math.cos(t) * 2)); } o.push(side(f, -s * (h - 7), 0)); return o; };
  const len = (P) => P.slice(1).reduce((s, p, i) => s + hyp(p[0] - P[i][0], p[1] - P[i][1]), 0);
  for (const sa of run ? [1, -1] : [1]) for (const sb of run ? [1, -1] : [1]) {
    const A = ground(fa, ka, sa), Z = ground(fb, kb, sb), P = A.slice(); let mid = []; if (run) { const lead = Math.min(110, hyp(a.x - b.x, a.z - b.z) * 0.3); mid = [side(fa, sa * fa.half, 0), side(fa, sa * (fa.half + lead), 0), side(fb, sb * (fb.half + lead), 0), side(fb, sb * fb.half, 0)]; for (let n = 0; n < 5; n++) { const o = [mid[0]]; for (let i = 0; i + 1 < mid.length; i++) { const p = mid[i], q = mid[i + 1]; if (i) o.push([p[0] * 0.75 + q[0] * 0.25, p[1] * 0.75 + q[1] * 0.25]); if (i + 2 < mid.length) o.push([p[0] * 0.25 + q[0] * 0.75, p[1] * 0.25 + q[1] * 0.75]); } o.push(mid.at(-1)); mid = o; } }
    P.push(...mid, ...Z.slice().reverse()); const s0 = run ? len(A) : 0, s3 = len(P) - (run ? len(Z) : 0), l = len(P), n = Math.ceil(l / STEP), Q = []; let i = 0, at = 0, seg = hyp(P[1][0] - P[0][0], P[1][1] - P[0][1]);
    for (let k = 0; k <= n; k++) { const s = Math.min(l - 1e-6, k * l / n); while (s > at + seg && i + 2 < P.length) { at += seg; i++; seg = hyp(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]); } const t = seg ? (s - at) / seg : 0; Q.push([P[i][0] + (P[i + 1][0] - P[i][0]) * t, P[i][1] + (P[i + 1][1] - P[i][1]) * t, 0]); }
    const d = l / n, s1 = run ? s0 + fa.half * 1.15 : 0, s2 = run ? s3 - fb.half * 1.15 : l, up = (run ? CLIMB : 1.1) * d, y = Q.map(([x, z], k) => { const s = k * d; return s <= s1 ? fa.y : s >= s2 ? fb.y : Math.max(L.land(Math.round(x), Math.round(z)) + (run ? 27 : 20), roof1(x, z) + 9); }), roof = y.map((q, k) => Math.min(fa.y + Math.max(0, k * d - s1) / d * up, fb.y + Math.max(0, s2 - k * d) / d * up));
    for (let k = 1; k <= n; k++) y[k] = Math.max(y[k], y[k - 1] - up * 0.8); for (let k = n - 1; k >= 0; k--) y[k] = Math.max(y[k], y[k + 1] - up * 0.8); let low = 99, high = 99; for (let k = 0; k <= n; k++) y[k] = Math.min(y[k], roof[k]);
    for (let r = 0; r < (run ? 12 : 3); r++) for (let k = 1; k < n; k++) if (k * d > s1 && k * d < s2) y[k] = (y[k - 1] + 2 * y[k] + y[k + 1]) / 4; for (let k = 0; k <= n; k++) { const s = k * d; if (s > s1 + 6 && s < s2 - 6) { const over = y[k] - Math.max(L.land(Math.round(Q[k][0]), Math.round(Q[k][1])), roof1(Q[k][0], Q[k][1])); low = Math.min(low, over); if (s > s1 + 48 && s < s2 - 48) high = Math.min(high, over); } Q[k][2] = Math.round(y[k] * 100) / 100; Q[k][0] = Math.round(Q[k][0] * 100) / 100; Q[k][1] = Math.round(Q[k][1] * 100) / 100; }
    const cost = l + (low < 1 || high < 6 ? 4000 : high < 11 ? 400 : 0); if (!best || cost < best.cost) best = { P: Q, L: l, m: [s0, s1, s2, s3], run, seen: built(L.game), cost, low: Math.round(high), bad: low < 1 || high < 6 };
  }
  if (best.bad) return null; delete best.cost; delete best.bad; return best;
}

// One machine on one route. Nobody starts while another machine is moving to or from the same field.
export function fly(L, l, dt) {
  const G = L.game, T = l.T, a = G.villages[l.a], b = G.villages[l.b], w = G.weather, age = Math.max(6, Math.min(a.age, b.age));
  if (T.wait > 0) { T.u = 0; T.wait -= dt; if (T.wait > 0) return; if (G.realm.of(a, b).war || w.wind > 0.8 || w.rain > 0.85 || L.airs.some((o) => o !== l && !(o.T.wait > 0) && [o.a, o.b].some((q) => q === l.a || q === l.b))) { T.wait = 3; return; } T.n++; const p = l.P[T.dir > 0 ? 0 : l.P.length - 1]; G.emit({ t: 'depart', kind: 'airs', run: l.run, age, x: p[0], z: p[1] }); return; }
  const V = (l.run ? FAST.run : FAST.pad)[age], v1 = V * 0.62, m = T.dir > 0 ? l.m : [l.L - l.m[3], l.L - l.m[2], l.L - l.m[1], l.L - l.m[0]], q = T.dir > 0 ? T.s : l.L - T.s, left = l.L - q; let aim, acc = 2.4;
  if (!l.run) aim = Math.min(V, 0.7 + Math.sqrt(2.2 * Math.min(q, left))); else if (q < m[0]) aim = 5.5; else if (q < m[2]) { aim = Math.min(V, Math.sqrt(v1 * v1 + 3.4 * (m[2] - q))); acc = q < m[1] ? (v1 * v1 - 25) / (2 * (m[1] - m[0])) : 2; } else if (q < m[3]) aim = Math.sqrt(30 + (v1 * v1 - 30) * (m[3] - q) / (m[3] - m[2])); else aim = Math.min(5.5, 0.4 + Math.sqrt(1.6 * left));
  T.u = aim > T.u ? Math.min(aim, T.u + acc * dt) : aim; T.s += T.dir * Math.min(left, T.u * dt); if (left > 0.12) return; T.s = T.dir > 0 ? l.L : 0; T.u = 0; T.wait = 17; if (l.seen !== built(G)) { l.seen = built(G); const n = plan(L, a, b, L.fields[l.a], L.fields[l.b], l.ka, l.kb); if (n && n.run === l.run) { l.P = n.P; l.L = n.L; l.m = n.m; T.s = T.dir > 0 ? l.L : 0; } } const [x, y] = T.dir > 0 ? [a, b] : [b, a]; T.dir = -T.dir; G.emit({ t: 'arrive2', kind: 'airs', id: l.id, at: y.id }); L.swap(x, y, 16 + x.age * 3, T.n);
}
export { FREE };
