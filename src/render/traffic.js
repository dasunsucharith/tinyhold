// Traffic: wagons, then cars, vans and buses, then pods, at their true size beside people. They keep to their own lane,
// speed up and brake with weight, wait their turn at junctions and stop for anyone on a crossing. Also draws the paint,
// kerbs and signals of the streets, and the furniture of parks.
import * as THREE from 'three';
import { mat, root, joint } from './rig.js';
import { U } from './materials.js';
import { clamp } from '../core/noise.js';
import { built, span, wayAt, LANE, ROADWAY, SIDE } from '../sim/streets.js';
import { CAR_STOP, BUS_STOP } from './cabins.js';

const K = (h) => new THREE.Color(h), PAINT = K(0xf1efe6), KERB = K(0xb9b6ae), POLE = K(0x3a3f47), GLOW = K(0x7ff4ff), RED = K(0xff4a3c), GREEN = K(0x5df08a), WOOD = K(0x9a6b42), IRON = K(0x3f454d), STEEL = K(0xb8c0c8), BLUE = K(0x3b78c4), YEL = K(0xf4c93e), CLOTH = K(0xd8443a), CREAM = K(0xf4eee0);
const M = mat(), N = mat();
const BOX = 5.5, HALT = 9.4, SPEED = [0, 1.8, 2, 2.3, 2.6, 3, 8, 9, 10.5], ACC = 3.2, BRAKE = 7;
export const SIZE = { car: 1.26, bus: 1.4, van: 1.45, pod: 1.32 };
export const kind = (c, age) => (age < 6 ? 'wagon' : age > 7 ? 'pod' : c.svc ? (c.svc === 'police' ? 'car' : 'van') : c.id < 0.2 ? 'bus' : c.id < 0.34 ? 'van' : 'car');
const HALF = { wagon: 3.6, car: 2.28, bus: 3.35, van: 2.45, pod: 2.3 };

export class Traffic {
  constructor(a) { this.a = a; this.nets = new WeakMap(); }
  // The streets of a town as lanes that lead into each other.
  net(v) {
    const S = v.streets, E = built(v), sig = E.length * 100 + v.age; let n = this.nets.get(v); if (n?.sig === sig) return n;
    const at = (i, j) => ({ x: S.xs[i] + 0.5, z: S.zs[j] + 0.5 }), out = {}, lanes = []; for (const e of E) { const A = [e.i, e.j], B = e.ax ? [e.i, e.j + 1] : [e.i + 1, e.j], { a, b } = span(e, S), len = b - a, dx = e.ax ? 0 : 1, dz = e.ax ? 1 : 0; for (const [p, q, s] of [[A, B, 1], [B, A, -1]]) { const P = at(...p), l = { from: p.join(), to: q.join(), len, dx: dx * s, dz: dz * s, x: P.x - dz * s * LANE, z: P.z + dx * s * LANE }; lanes.push(l); (out[l.from] ??= []).push(l); } }
    n = { sig, lanes, out, marks: this.paint(v, S, E, out, at) }; this.nets.set(v, n); return n;
  }
  paint(v, S, E, out, at) {
    const L = [], W = this.a.game.world, y = (x, z) => W.groundAt(Math.floor(x), Math.floor(z)) + 1, put = (k, x, z, dir, w, l) => L.push([k, x, y(x, z), z, dir, w, l]);
    const line = (ax, o, t, k, l, w, d) => (ax ? put(k, o + l, t, 0, w, d) : put(k, t, o + l, Math.PI / 2, w, d));
    for (const e of E) {
      const { o: o0, a: a0, b: b0 } = span(e, S), o = o0 + 0.5, a = a0 + 0.5, b = b0 + 0.5, len = b - a; if (v.age > 5) { for (let t = 11.5; t < len - 10.5; t += 4) line(e.ax, o, a + t, v.age > 7 ? 2 : 0, 0, 0.17, 1.9); for (const t of [7, len - 7]) for (let l = -3; l <= 3; l++) line(e.ax, o, a + t, 0, l, 0.52, 2.7); }
      const f = e.ax ? -1 : 1; if (v.age > 5) { line(!e.ax, a + len - 9, o + LANE * f, 0, 0, 0.32, 3.1); line(!e.ax, a + 9, o - LANE * f, 0, 0, 0.32, 3.1); } // where to stop
      for (const s of [-1, 1]) { for (const [p, q] of [[3.5, 5.6], [len - 5.6, len - 3.5]]) line(e.ax, o, a + (p + q) / 2, 1, s * 3.5, 0.26, q - p); for (let t = 8.5; t < len - 8.5; t += 3) { const d = Math.min(3, len - 8.5 - t); line(e.ax, o, a + t + d / 2, v.age > 7 ? 3 : 1, s * 3.5, 0.26, d); } }
    }
    for (const k in out) { const [i, j] = k.split(',').map(Number), P = at(i, j), arms = out[k]; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!arms.some((l) => l.dx === dx && l.dz === dz)) put(1, P.x + dx * 3.5, P.z + dz * 3.5, dx ? 0 : Math.PI / 2, 0.26, 7.2); if (arms.length > 2 && v.age > 5) for (const l of arms) { const x = P.x + l.dx * 9 + l.dz * 4.3, z = P.z + l.dz * 9 - l.dx * 4.3; L.push([4, x, y(x, z), z, Math.atan2(l.dx, l.dz), k, `${l.dx},${l.dz}`]); } }
    return L;
  }
  streets(v, n, view) {
    const a = this.a, b = a.b, near = view.dist < 270, wh = PAINT, snow = U.uSnow.value > 0.55; for (const [k, x, y, z, dir, w, l] of n.marks) {
      if (!a.inside(x, z, 1.5)) continue; if (k === 4) { if (view.dist > 190) continue; const h = v.hold?.[w], go = h && `${-h.dx},${-h.dz}` === l; root(M, x, y, z, dir, 1); b.put(M, 0, 1.9, 0, 0.13, 3.8, 0.13, POLE); b.put(M, 0, 3.5, 0.02, 0.36, 0.95, 0.3, POLE, 0.8); a.g.put(M, 0, 3.74, 0.18, 0.2, 0.2, 0.06, RED, go ? 0.25 : 1.9); a.g.put(M, 0, 3.27, 0.18, 0.2, 0.2, 0.06, GREEN, go ? 1.9 : 0.25); continue; }
      if (k === 1 || k === 3) b.box(x, y + 0.03, z, w, 0.2, l, KERB, dir); else if (!snow && near) b.box(x, y - 0.025, z, w, 0.1, l, wh, dir, 0, k === 2 ? 0.9 : 1); if (k === 3 && near) a.g.box(x, y + 0.14, z, 0.06, 0.03, l, GLOW, dir, 0, 0.7 + U.uNight.value);
    }
  }
  step(dt, view) {
    const a = this.a, G = a.game; for (const v of G.villages) {
      const here = a.inside(v.x, v.z, -75); v.net = null; v.hold = null; v.autos = null; if (!here || !v.streets) { a.cars = a.cars.filter((c) => c.v !== v || !c.lane); continue; } const n = built(v).length ? this.net(v) : null; if (!n) continue; v.net = n; this.streets(v, n, view);
      this.crews(v, n); const mine = a.cars.filter((c) => c.v === v && !c.svc), want = Math.round((1 - 0.6 * U.uNight.value) * Math.min(v.age < 6 ? 5 : 14, Math.round(n.lanes.length * (v.age < 6 ? 0.25 : 0.62)), 2 + (v.pop / 9 | 0)));
      if (mine.length < want) { const l = n.lanes[(Math.random() * n.lanes.length) | 0], s = 12 + Math.random() * (l.len - 24); if (!a.cars.some((c) => c.v === v && c.lane === l && Math.abs(c.s - s) < 11) && !(v.trucks ?? []).some((t) => Math.hypot(t.x - l.x - l.dx * s, t.z - l.z - l.dz * s) < 13)) a.cars.push({ v, lane: l, s, u: 0, x: l.x + l.dx * s, z: l.z + l.dz * s, dir: Math.atan2(l.dx, l.dz), side: 0, c: (Math.random() * 8) | 0, id: Math.random(), y: undefined }); } else if (mine.length > want + 1) a.cars.splice(a.cars.indexOf(mine[0]), 1);
      // whoever is on the road, or about to step on to a crossing
      const W = G.world, feet = []; for (const p of v.people) { if (p.hidden || p.in || p.band) continue; if (p.part) { feet.push(p); continue; } const X = Math.floor(p.x), Z = Math.floor(p.z), nx = p.path?.[p.pi + 1] ?? p.path?.[p.pi]; if (wayAt(W, X, Z) % 2 || (nx && !(p.look > 0) && wayAt(W, nx[0], nx[1]) % 2)) feet.push(p); } v.feet = feet;
      v.hold = {}; for (const c of a.cars) if (c.v === v && c.hold) v.hold[c.hold] = c.lane;
      // lorries on a journey claim the junction they are coming to, and the lights with it
      for (const T of v.trucks ?? []) { if (T.park) continue; const queue = a.cars.some((c) => { if (c.v !== v || !c.lane || c.turn) return false; const ox = c.x - T.x, oz = c.z - T.z, f = ox * T.dx + oz * T.dz; return f > 0 && f < 17 && Math.abs(ox * T.dz - oz * T.dx) < 2 && Math.sin(c.dir) * T.dx + Math.cos(c.dir) * T.dz > 0.5; }); for (const k in n.out) { if (v.hold[k]) continue; const [i, j] = k.split(',').map(Number), ox = v.streets.xs[i] + 0.5 - T.x, oz = v.streets.zs[j] + 0.5 - T.z, f = ox * T.dx + oz * T.dz; if (Math.hypot(ox, oz) < 9 || (!queue && f > 0 && f < 17 && Math.abs(ox * T.dz - oz * T.dx) < 4)) v.hold[k] = { truck: T.id, dx: Math.round(T.dx), dz: Math.round(T.dz) }; } }
    }
    for (const c of a.cars) if (c.lane) this.drive(c, dt);
    for (const v of G.villages) if (v.net) v.autos = a.cars.filter((c) => c.v === v && c.lane).map((c) => ({ x: c.x, z: c.z, dx: Math.sin(c.dir), dz: Math.cos(c.dir), u: c.u ?? 0, half: HALF[kind(c, v.age)], wait: c.tired ?? 0 }));
  }
  // An engine, a patrol car, an ambulance and a sweeper: one of each, once the town has a crew for it. They hurry where they are needed.
  crews(v, n) {
    const a = this.a, G = a.game; if (v.age < 6) return; for (const [k, dept] of [['fire', 'fire'], ['police', 'police'], ['health', 'health'], ['works', 'works']]) {
      let c = a.cars.find((o) => o.v === v && o.svc === k); if (!v.people.some((p) => p.dept === dept)) { if (c) c.gone = true; continue; }
      if (!c) { const l = n.lanes[(Math.random() * n.lanes.length) | 0], s = 13 + Math.random() * (l.len - 26); if (l.len > 30 && !a.cars.some((o) => o.v === v && o.lane === l && Math.abs(o.s - s) < 12)) a.cars.push(c = { v, svc: k, lane: l, s, u: 0, x: l.x + l.dx * s, z: l.z + l.dz * s, dir: Math.atan2(l.dx, l.dz), side: 0, c: 0, id: 0.4 + Math.random() * 0.09, y: undefined }); if (!c) continue; }
      const q = k === 'fire' ? G.fires.find((f) => f.v === v.id) : k === 'police' ? v.crime && v.person(v.crime.who) : k === 'health' ? v.people.find((p) => p.hp < 0.5 && !p.band && !p.hidden) : null; c.goal = q ? { x: q.x, z: q.z, y: q.y } : null;
    }
  }
  // How far this car may go before it meets something.
  gap(c, half) {
    const hx = Math.sin(c.dir), hz = Math.cos(c.dir); let g = 60, held = false; for (const p of c.v.feet ?? []) { const ox = p.x - c.x, oz = p.z - c.z, f = ox * hx + oz * hz; if (f > half * 0.6 && f < half + 9 && Math.abs(ox * hz - oz * hx) < 2.5) { g = Math.min(g, Math.max(0, f - half - 1)); held = true; } } c.held = held && g < 1.5;
    for (const T of c.v.trucks ?? []) { const ox = T.x - c.x, oz = T.z - c.z, f = ox * hx + oz * hz; if (f > 0 && f < 26 && Math.abs(ox * hz - oz * hx) < 2.3) g = Math.min(g, Math.max(0, f - half - (T.dx * hx + T.dz * hz > -0.3 ? T.rear : T.front) - 1.3)); }
    for (const o of this.a.cars) { if (o === c || o.v !== c.v || !o.lane) continue; const oh = HALF[kind(o, c.v.age)]; if (o.lane === c.lane && !o.turn === !c.turn && !c.turn && o.s > c.s) g = Math.min(g, o.s - c.s - oh - half - 1.3); else if ((c.turn || c.next) && o.lane === (c.turn ? c.lane : c.next) && !o.turn && c.turn) g = Math.min(g, c.turn.len - c.turn.s + o.s - BOX - oh - half - 1.3); }
    return g;
  }
  drive(c, dt) {
    const v = c.v, n = v.net; if (!n) return; if (!n.lanes.includes(c.lane)) { const l = n.lanes.find((q) => q.from === c.lane.from && q.to === c.lane.to); if (!l) { c.gone = true; return; } c.lane = l; c.next = null; }
    const k = kind(c, v.age), half = HALF[k], top = SPEED[v.age] * (k === 'bus' ? 0.85 : c.svc === 'works' ? 0.45 : 0.92 + c.id * 0.16) * (c.goal ? 1.45 : 1), l = c.lane; let room = this.gap(c, half); c.tired = c.held && c.u < 0.5 ? (c.tired ?? 0) + dt : Math.max(0, (c.tired ?? 0) - dt * 2); let lim = c.turn ? Math.min(top, c.turn.v) : top;
    if (!c.turn) {
      const end = l.len - HALT - half - c.s; if (!c.next) { const o = n.out[l.to].filter((q) => q.to !== l.from); const to = (q) => Math.hypot(q.x + q.dx * q.len * 0.6 - c.goal.x, q.z + q.dz * q.len * 0.6 - c.goal.z); c.next = o.length ? (c.goal ? o.sort((p, q) => to(p) - to(q))[0] : o[(Math.random() * o.length) | 0]) : n.out[l.to][0]; }
      if (c.goal && !c.hold && c.s > 12 && c.s < l.len - 13) { const f = (c.goal.x - c.x) * l.dx + (c.goal.z - c.z) * l.dz, d = Math.hypot(c.goal.x - c.x, c.goal.z - c.z); if (d < 26 && f < 3) room = 0; }
      if (!c.hold && end < 14) { const clear = !this.a.cars.some((o) => o !== c && o.v === v && o.lane === c.next && (o.turn || o.s < 9 + half * 2 + HALF[kind(o, v.age)])); if (!v.hold[l.to] && clear && end < 9 && !c.at) { c.hold = l.to; v.hold[l.to] = l; } else room = Math.min(room, Math.max(0, end)); }
      if (c.next.dx * l.dx + c.next.dz * l.dz < 0.5 && c.hold) lim = Math.min(lim, Math.sqrt(16 + 2 * 3 * Math.max(0, l.len - BOX - c.s)));
      if (c.stop > 0) { c.stop -= dt; room = 0; if (c.stop <= 0) c.at = null; } else if (c.at) { const d = c.at - c.s; room = Math.min(room, Math.max(0, d)); if (d < 0.25 && c.u < 0.4) c.stop = k === 'bus' ? BUS_STOP : CAR_STOP; }
    }
    const aim = Math.min(lim, Math.sqrt(2 * BRAKE * 0.7 * room)); const was = c.u; c.u = aim > c.u ? Math.min(aim, c.u + ACC * (v.age < 6 ? 0.5 : 1) * dt) : Math.max(aim, c.u - BRAKE * 1.6 * dt); if (room < 0.05) c.u = 0; c.acc = (c.acc ?? 0) + ((c.u - was) / Math.max(dt, 0.004) - (c.acc ?? 0)) * Math.min(1, dt * 7); let go = c.u * dt; c.moved = go;
    const pull = c.at && (c.stop > 0 || c.at - c.s < 9) ? 0.42 : 0; c.side += (pull - c.side) * Math.min(1, dt * 1.6);
    if (c.turn) { const T = c.turn; T.s += go; if (T.s >= T.len) { c.s = BOX + T.s - T.len; c.turn = null; } } else { c.s += go; if (c.s >= l.len - BOX) { const m = c.next, over = c.s - (l.len - BOX); c.turn = this.bend(l, m); c.turn.s = over; c.lane = m; c.next = null; c.at = k !== 'wagon' && m.len > 2 * half + 26 && Math.random() < (k === 'bus' ? 0.4 : 0.16) ? 12 + half + Math.random() * (m.len - 2 * half - 24) : null; } }
    if (c.hold && !c.turn && c.lane.from === c.hold && c.s - half > 8.8) { delete v.hold[c.hold]; c.hold = null; }
    let x, z, dx, dz; if (c.turn) { const P = c.turn.p, q = clamp(c.turn.s / c.turn.len, 0, 1) * (P.length - 1), i = Math.min(P.length - 2, q | 0), f = q - i; x = P[i][0] + (P[i + 1][0] - P[i][0]) * f; z = P[i][1] + (P[i + 1][1] - P[i][1]) * f; const j = Math.min(P.length - 2, i + (f > 0.5 ? 1 : 0)); dx = P[j + 1][0] - P[j][0]; dz = P[j + 1][1] - P[j][1]; } else { const q = c.lane; x = q.x + q.dx * c.s - q.dz * c.side; z = q.z + q.dz * c.s + q.dx * c.side; dx = q.dx; dz = q.dz; }
    c.x = x; c.z = z; let d = Math.atan2(dx, dz) - c.dir; d = Math.atan2(Math.sin(d), Math.cos(d)); c.spin = d * Math.min(1, dt * (c.turn ? 9 : 5)); c.dir += c.spin;
  }
  bend(l, m) {
    const A = [l.x + l.dx * (l.len - BOX), l.z + l.dz * (l.len - BOX)], D = [m.x + m.dx * BOX, m.z + m.dz * BOX], w = Math.hypot(D[0] - A[0], D[1] - A[1]), dot = l.dx * m.dx + l.dz * m.dz, h = dot < -0.5 ? 5.4 : dot > 0.5 ? w / 3 : w * 0.4, B = [A[0] + l.dx * h, A[1] + l.dz * h], C = [D[0] - m.dx * h, D[1] - m.dz * h], raw = [];
    for (let i = 0; i <= 40; i++) { const t = i / 40, s = 1 - t; raw.push([0, 1].map((q) => s * s * s * A[q] + 3 * s * s * t * B[q] + 3 * s * t * t * C[q] + t * t * t * D[q])); }
    const at = [0]; for (let i = 1; i <= 40; i++) at.push(at[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1])); const len = at[40], p = []; for (let i = 0, j = 0; i <= 24; i++) { const s = len * i / 24; while (j < 39 && at[j + 1] < s) j++; const f = clamp((s - at[j]) / Math.max(1e-6, at[j + 1] - at[j]), 0, 1); p.push([raw[j][0] + (raw[j + 1][0] - raw[j][0]) * f, raw[j][1] + (raw[j + 1][1] - raw[j][1]) * f]); }
    return { p, len, s: 0, v: dot > 0.5 ? 99 : dot < -0.5 ? 2.6 : w < 6 ? 3.4 : 4.6 };
  }

  // ---- parks
  busy(v) { const m = new Map(); for (const p of v.people) if (p.act && p.task?.seat !== undefined) m.set(p.task.seat, p); return m; }
  sway(key, on) { return Math.sin(this.a.t * 2.15 + key * 1.7) * (on ? 0.62 : 0.05); }
  // Where someone using park furniture really is: on the seat, in the air, or halfway down.
  ride(p, v, q) {
    if (p.act !== 'bench' && p.act !== 'swing' && p.act !== 'slide') return null; const dir = Math.atan2(p.task.face[0] + 0.5 - p.x, p.task.face[1] + 0.5 - p.z), fx = Math.round(Math.sin(dir)), fz = Math.round(Math.cos(dir)), x = Math.floor(p.x) + 0.5, z = Math.floor(p.z) + 0.5; if (Math.hypot(q.x - p.x, q.z - p.z) > 0.6) return null;
    if (p.act === 'bench') return { x: x + fx * 0.12, y: q.fy, z: z + fz * 0.12, dir, act: 'sit', seat: 0.52 };
    if (p.act === 'swing') { const s = this.sway(p.task.seat, true); return { x: x + fx * Math.sin(s) * 2.3, y: q.fy + 2.95 - Math.cos(s) * 2.35 - 0.02, z: z + fz * Math.sin(s) * 2.3, dir, act: 'ride', seat: 0.3 }; }
    const t = (this.a.t * 0.32 + p.id * 0.37) % 1, up = t < 0.45, u = up ? t / 0.45 : (t - 0.45) / 0.4; if (t > 0.85) return { x: x + fx * 1.9, y: q.fy, z: z + fz * 1.9, dir, act: 'cheer' }; const k = clamp(u, 0, 1), e = k * k; return up ? { x: x - fx * (1.5 - 0.35 * k), y: q.fy + k * 1.75, z: z - fz * (1.5 - 0.35 * k), dir, moving: true } : { x: x + fx * (-1 + e * 2.7), y: q.fy + 1.75 - e * 1.6, z: z + fz * (-1 + e * 2.7), dir, act: 'ride', seat: 0.12 };
  }
  parks(v) {
    const a = this.a, b = a.b, l = a.l; let use = null; for (const B1 of v.buildings) {
      const P = v.plansOf(B1).props; if (!P || !B1.done || !a.inside(B1.x + B1.w / 2, B1.z + B1.d / 2, -12)) continue; use ??= this.busy(v); const old = v.age < 5, W0 = v.age > 6 ? CREAM : WOOD, m = v.age > 6 ? STEEL : IRON;
      P.forEach((q, i) => {
        const x = B1.x + q.x + 0.5, z = B1.z + q.z + 0.5; if (!a.inside(x, z)) return; const y = a.floor(x, z, B1.y + 1), key = B1.id * 64 + i; root(M, x, y, z, q.d * Math.PI / 2, 1);
        if (q.k === 'bench') { for (const e of [-1, 0, 1]) b.put(M, 0, 0.49, 0.1 + e * 0.17, 1.9, 0.07, 0.14, W0); for (const e of [0, 1]) b.put(M, 0, 0.78 + e * 0.22, -0.2 - e * 0.05, 1.9, 0.15, 0.06, W0, 0.95); for (const e of [-1, 1]) { b.put(M, e * 0.78, 0.23, 0.22, 0.1, 0.46, 0.1, old ? WOOD : m); b.put(M, e * 0.78, 0.5, -0.24, 0.1, 1.0, 0.1, old ? WOOD : m); b.put(M, e * 0.88, 0.72, 0.04, 0.09, 0.06, 0.56, old ? WOOD : m); } }
        else if (q.k === 'swing') { const s = this.sway(key, use.has(key)); for (const e of [-1, 1]) for (const f of [-1, 1]) { joint(N, M, e * 0.62, 1.52, f * 0.5, -f * 0.32); b.put(N, 0, 0, 0, 0.1, 3.2, 0.1, YEL, 0.95); } b.put(M, 0, 3.02, 0, 1.4, 0.11, 0.11, CLOTH); joint(N, M, 0, 2.98, 0, -s); for (const e of [-1, 1]) b.put(N, e * 0.27, -1.1, 0, 0.03, 2.25, 0.03, STEEL); b.put(N, 0, -2.24, 0, 0.62, 0.07, 0.32, BLUE); }
        else { for (const e of [-1, 1]) { joint(N, M, e * 0.3, 0.95, -1.4, 0.16); b.put(N, 0, 0, 0, 0.08, 2.1, 0.08, YEL); b.put(M, e * 0.32, 2.1, -1.0, 0.07, 0.75, 0.07, YEL); joint(N, M, e * 0.34, 1.0, 0.35, 0.56); b.put(N, 0, 0.1, 0, 0.06, 0.24, 3.0, CLOTH, 0.9); } for (let i1 = 0; i1 < 5; i1++) b.put(M, 0, 0.3 + i1 * 0.34, -1.52 + i1 * 0.055, 0.56, 0.06, 0.1, STEEL); b.put(M, 0, 1.76, -1.0, 0.68, 0.08, 0.6, BLUE); joint(N, M, 0, 0.94, 0.35, 0.56); b.put(N, 0, 0, 0, 0.62, 0.06, 3.0, STEEL); b.put(M, 0, 0.14, 1.85, 0.62, 0.06, 0.5, STEEL); }
      });
    } void l;
  }
}
