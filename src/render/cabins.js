// The insides of vehicles: seats, wheel, dashboard, who is driving, and the doors when somebody gets out.
import * as THREE from 'three';
import { mat, joint } from './rig.js';
import { drawPerson } from './people.js';
import { clamp, smooth } from '../core/noise.js';
import { U } from './materials.js';

const K = (h) => new THREE.Color(h), DARK = K(0x2b2d33), GREY = K(0x6a6f78), LIGHT = K(0xd9dbd8), INK = K(0x1c1e23), STEEL = K(0xb8c0c8), CREAM = K(0xe6dcc6), WOOD = K(0x8a5f3a), GLOW = K(0x7ff4ff), WARM = K(0xffd27a), RED = K(0xe5483d), AMBER = K(0xffa02c), MAPC = K(0x4f9fd0), SEATS = [K(0x9a4a3a), K(0x3f5f7f), K(0x6b5a48), K(0x4b6b55), K(0x3a3c44)], BAGS = [K(0xb8433a), K(0xd9a032), K(0x4f7a55), K(0x8a5f3a)];
const D = mat(), H = mat(), P = {};
export const CAR_STOP = 12, BUS_STOP = 7;

const ROUND = [[0.36, -0.12], [1.32, -0.1], [1.32, 2.4], [-1.55, 2.4], [-1.95, 0.7]]; for (let i = 0, n = 0; i < ROUND.length; i++) { if (i) n += Math.hypot(ROUND[i][0] - ROUND[i - 1][0], ROUND[i][1] - ROUND[i - 1][1]); ROUND[i].push(n); }

// Someone from this town, borrowed for the ride so that they dress as their neighbours do.
function rider(c, v, i) { c.folk ??= []; if (!c.folk[i]) { const L = v.people.filter((p) => !v.isChild(p)), p = L[(c.id * 7919 + i * 13 | 0) % Math.max(1, L.length)]; if (!p) return null; c.folk[i] = { p: { ...p, id: p.id + 7 + i, carry: null, cheer: 0, phase: (c.id * 50 + i * 2.7) % 9 }, S: {} }; } return c.folk[i]; }
function sit(a, c, v, M, i, x, y, z, dt, o = {}) {
  const f = rider(c, v, i); if (!f) return; const X = M[0] * x + M[1] * y + M[2] * z + M[3], Y = M[4] * x + M[5] * y + M[6] * z + M[7], Z = M[8] * x + M[9] * y + M[10] * z + M[11]; Object.assign(P, f.p); P.dir = c.dir + (o.turn ?? 0); f.S.v = o.moving ? 2 : 0;
  drawPerson(a.kit, a.r, a.k, a.g, P, X, Y, Z, { era: v.age, land: v.land, age: 32, kid: false, moving: !!o.moving, act: o.act ?? 'sit', seat: o.stand ? undefined : o.seat ?? 0.42, scale: (o.scale ?? 0.55) * (c.scale ?? 1), steer: o.steer, lead: false, cold: false, wet: 0, indoors: true }, f.S, dt, a.t);
}
function seat(a, M, x, y, z, w, col) { const b = a.b; b.put(M, x, y + 0.1, z, w, 0.16, 0.44, col); b.put(M, x, y + 0.36, z - 0.24, w, 0.5, 0.13, col, 0.92); b.put(M, x, y + 0.66, z - 0.25, w * 0.55, 0.14, 0.1, col, 0.85); }
function wheel(a, M, x, y, z, r, turn) { joint(D, M, x, y, z, -0.95); joint(H, D, 0, 0, 0, 0, turn, 0); for (let i = 0; i < 8; i++) { const q = i * 0.785; a.b.put(H, Math.cos(q) * r, 0, Math.sin(q) * r, 0.045, 0.045, r * 0.8, INK); } a.b.put(H, 0, 0, 0, r * 1.9, 0.03, 0.05, INK); a.b.put(D, 0, -0.14, 0, 0.05, 0.28, 0.05, GREY); }

// Blades that sweep the glass while it rains.
function wipers(a, M, y, z, tilt, l, xs) { if (!(a.wetNow > 0.08)) return; const q = Math.sin(a.t * 4.6) * 0.75; for (const x of xs) { joint(D, M, x, y, z, tilt); joint(H, D, 0, 0, 0, 0, 0, q); a.q.put(H, 0, l / 2, 0.02, 0.025, l, 0.02, INK); } }

export function carCabin(a, c, v, M, col, steer, near, dt) {
  const b = a.q, g = a.g, t = c.stop > 0 ? CAR_STOP - c.stop : 0, out = c.stop > 0, near2 = Math.min(t, c.stop), open = out ? smooth(0, 0.6, near2) * (1 - smooth(1.5, 2.2, near2)) : 0, k = out ? clamp((near2 - 0.6) / 3, 0, 1) : 0;
  b.put(M, 0, 0.32, -0.34, 1.6, 0.06, 2.05, DARK); joint(D, M, 0.86, 0, 0.55, 0, -open * 1.15); a.kit.put('cardoor', D, col); b.put(D, -0.08, 0.6, -0.42, 0.05, 0.46, 0.8, GREY); // the driver's door, hung at its front edge
  b.put(M, -0.74, 0.6, -0.34, 0.06, 0.5, 2.0, GREY); b.put(M, 0.74, 0.6, -0.82, 0.06, 0.5, 1.0, GREY); b.put(M, 0, 0.62, 0.66, 1.4, 0.58, 0.06, DARK); b.put(M, 0, 0.6, -1.05, 1.4, 0.52, 0.06, DARK); if (!near) return;
  const sc = SEATS[(c.id * 100 | 0) % 5], old = v.age < 7, n0 = U.uNight.value, bend = clamp((c.sr ?? 0) * 3, -0.5, 0.5); b.put(D, -0.12, 0.72, -0.42, 0.05, 0.05, 0.34, INK); b.put(D, -0.1, 0.45, -0.42, 0.08, 0.12, 0.5, DARK); b.put(D, 0.035, 0.76, -0.74, 0.03, 0.035, 0.16, STEEL);
  b.put(M, 0, 0.93, 0.56, 1.28, 0.1, 0.3, DARK); b.put(M, 0, 0.8, 0.47, 1.28, 0.2, 0.14, GREY); g.put(M, 0.36, 0.95, 0.4, 0.3, 0.07, 0.01, WARM, 0.8); g.put(M, 0, 0.86, 0.395, 0.24, 0.13, 0.01, GLOW, 0.6); b.put(M, 0, 0.46, 0.0, 0.18, 0.2, 0.8, DARK); b.put(M, 0, 0.62, 0.12, 0.03, 0.2, 0.03, STEEL); b.put(M, 0, 1.4, 0.3, 0.24, 0.07, 0.03, INK);
  for (const e of [-1, 1]) seat(a, M, e * 0.36, 0.36, -0.12, 0.5, sc); b.put(M, 0, 0.47, -0.78, 1.36, 0.18, 0.42, sc); b.put(M, 0, 0.75, -1.0, 1.36, 0.46, 0.12, sc, 0.92); wheel(a, M, 0.36, 0.88, 0.3, 0.15, -steer * 3);
  for (const e of [-1, 1]) { b.put(M, e * 0.9, 0.98, 0.56, 0.16, 0.1, 0.07, col); b.put(M, e * 0.9, 0.98, 0.522, 0.13, 0.075, 0.01, STEEL, 1.2); if (steer * e > 0.07 && Math.sin(a.t * 9) > 0) { g.put(M, e * 0.72, 0.63, 1.62, 0.1, 0.1, 0.1, AMBER, 1.6); g.put(M, e * 0.74, 0.78, -1.64, 0.1, 0.1, 0.08, AMBER, 1.6); } } // mirrors, and lights that say which way
  if (old) { b.put(M, 0, 0.93, 0.405, 1.26, 0.03, 0.02, WOOD); for (const x of [0.28, 0.44]) g.put(M, x, 0.945, 0.398, 0.09, 0.09, 0.012, WARM, 0.7 + n0 * 0.5); } else { g.put(M, -0.02, 0.98, 0.41, 0.3, 0.17, 0.012, MAPC, 0.7); g.put(M, -0.02 + 0.08 * Math.sin(a.t * 0.4), 0.98, 0.4, 0.02, 0.13, 0.01, GLOW, 1.1); }
  joint(D, M, 0, 1.36, 0.34, -c.sp * 5, 0, -bend); b.put(D, 0, -0.06, 0, 0.008, 0.12, 0.008, INK); b.put(D, 0, -0.14, 0, 0.055, 0.075, 0.02, BAGS[c.c % 4], 1.3); // a charm on the mirror
  b.put(M, 0.06, 0.6, -0.12, 0.07, 0.12, 0.07, CREAM); b.put(M, -0.06, 0.6, -0.12, 0.07, 0.1, 0.07, BAGS[(c.c + 1) % 4]); joint(D, M, 0, 0.58, -0.26, -0.5); b.put(D, 0, 0.08, 0, 0.04, 0.2, 0.05, INK); for (const x of [0.28, 0.42]) b.put(M, x, 0.42, 0.52, 0.08, 0.1, 0.03, STEEL); // cups, handbrake, pedals
  for (const e of [-1, 1]) { joint(D, M, e * 0.36 + 0.12 * e, 0.8, -0.08, 0, 0, e * 0.5); b.put(D, 0, 0, 0, 0.035, 0.55, 0.02, INK); } b.put(M, 0, 0.99, -1.18, 1.1, 0.03, 0.22, DARK); if (c.id < 0.3) { b.put(M, -0.3, 1.04, -1.18, 0.36, 0.08, 0.18, BAGS[(c.c + 2) % 4]); } // belts, and a blanket on the shelf
  if (n0 > 0.4 && out) g.put(M, 0, 1.42, -0.2, 0.2, 0.03, 0.12, WARM, 1.3); wipers(a, M, 0.99, 0.78, -0.95, 0.42, [-0.34, 0.2]);
  if (c.id >= 0.5 && c.id < 0.56) { const F = BAGS[3], p = Math.sin(a.t * 7) * 0.012; a.r.put(M, -0.2, 0.72, -0.78, 0.26, 0.34, 0.4, F); a.r.put(M, -0.24, 0.98 + p, -0.62, 0.21, 0.2, 0.24, F, 1.08); a.r.put(M, -0.24, 0.95 + p, -0.49, 0.1, 0.09, 0.13, F, 1.2); a.r.put(M, -0.24, 0.97 + p, -0.42, 0.04, 0.035, 0.03, INK); for (const e of [-1, 1]) a.r.put(M, -0.24 + e * 0.1, 0.99 + p, -0.64, 0.05, 0.16, 0.09, F, 0.7); } // the dog comes along
  if (k < 0.02) sit(a, c, v, M, 0, 0.36, 0.3, -0.12, dt, { act: 'drive', steer });
  else { // out of the door, round the front of the car and up on to the pavement; later the same way back
    const e = smooth(0, 0.14, k), w = clamp((k - 0.1) / 0.9, 0, 1) * ROUND.at(-1)[2]; let i = 1; while (i < ROUND.length - 1 && ROUND[i][2] < w) i++; const p = ROUND[i - 1], q = ROUND[i], f = clamp((w - p[2]) / (q[2] - p[2]), 0, 1), there = k > 0.99, back = t > c.stop, dir = Math.atan2(q[0] - p[0], q[1] - p[1]); sit(a, c, v, M, 0, p[0] + (q[0] - p[0]) * f, 0.3 * (1 - e) + (i === 4 ? 0.08 * f : 0), p[1] + (q[1] - p[1]) * f, dt, { stand: true, moving: !there, scale: (0.55 * (1 - e) + 0.76 * e), act: there ? (c.id > 0.6 ? 'think' : 'wave') : null, turn: there ? -1.57 : back ? dir + Math.PI : dir });
  }
  if (c.id > 0.55) sit(a, c, v, M, 1, -0.36, 0.3, -0.12, dt, { act: c.id > 0.8 ? 'read' : 'sit' }); if (c.id > 0.75) sit(a, c, v, M, 2, 0.34, 0.3, -0.78, dt); else if (c.id < 0.5) { b.put(M, -0.3, 0.68, -0.78, 0.34, 0.24, 0.3, BAGS[c.c % 4]); b.put(M, 0.2, 0.66, -0.8, 0.26, 0.2, 0.24, CREAM); }
}

export function busCabin(a, c, v, M, col, van, steer, near, dt) {
  const b = a.q, g = a.g, z = van ? 0.72 : 1, W = van ? 0.92 : 1, h = van ? 0.86 : 1, t = c.stop > 0 ? BUS_STOP - c.stop : 0, open = c.stop > 0 ? smooth(0, 0.7, t) * smooth(0, 0.7, c.stop) : 0, y0 = 0.4;
  b.put(M, 0, 0.36, 0, 1.74 * W, 0.08, 4.4 * z, DARK); b.put(M, 0.86 * W, 0.86 * h, 0, 0.06, 0.96 * h, 4.3 * z, LIGHT, 0.85); b.put(M, -0.86 * W, 0.86 * h, -0.6 * z, 0.06, 0.96 * h, 3.24 * z, LIGHT, 0.85); b.put(M, 0, 0.86 * h, 2.18 * z, 1.6 * W, 0.96 * h, 0.08, DARK); b.put(M, 0, 1.4 * h, -2.24 * z, 1.7 * W, 2 * h, 0.06, DARK);
  for (const s of [-1, 1]) { const q = z * (1.375 + s * (0.165 + open * 0.3)); b.put(M, (-0.95 - open * 0.05) * W, 0.75 * h, q, 0.05, 0.86 * h, 0.31 * z, col, 0.9); a.kit.put('glasspane', M, STEEL, 0.6, 0.03, 1.0 * h, 0.26 * z, (-0.95 - open * 0.05) * W, 1.68 * h, q); b.put(M, (-0.95 - open * 0.05) * W, 2.22 * h, q, 0.05, 0.1, 0.31 * z, col, 0.9); b.put(M, (-0.96 - open * 0.05) * W, 1.3 * h, q - s * 0.14 * z, 0.05, 1.9 * h, 0.035, INK); }
  if (!near) return; const sc = SEATS[(c.id * 100 | 0) % 5], S = van ? 0.56 : 0.6;
  b.put(M, 0, 1.12 * h, 1.98 * z, 1.6 * W, 0.2, 0.34, DARK); g.put(M, 0.42, 1.2 * h, 1.8 * z, 0.34, 0.08, 0.02, WARM, 0.8); wheel(a, M, 0.42, 1.12 * h, 1.62 * z, 0.2, -steer * 3); seat(a, M, 0.42, y0 + 0.05, 1.1 * z, 0.52, DARK); sit(a, c, v, M, 0, 0.42, y0, 1.1 * z, dt, { act: 'drive', steer, scale: S, seat: 0.5 });
  if (van) { b.put(M, 0, 1.2 * h, 0.72 * z, 1.6 * W, 1.6 * h, 0.05, GREY); for (let i = 0; i < 6; i++) { const q = (c.id * 1000 + i * 37) % 10 / 10; b.put(M, (i % 2 ? 1 : -1) * 0.38, 0.4 + 0.25 + (i > 3 ? 0.52 : 0), (-1.75 + (i % 4 >> 1) * 0.8) * 1, 0.62, 0.5, 0.62, i % 3 ? WOOD : CREAM, 0.9 + q * 0.2); b.put(M, (i % 2 ? 1 : -1) * 0.38, 0.65 + (i > 3 ? 0.52 : 0), -1.75 + (i % 4 >> 1) * 0.8, 0.1, 0.51, 0.63, CREAM, 0.75); } b.put(M, 0, 0.95, -0.55, 0.06, 1.1, 0.06, RED); b.put(M, 0, 0.46, -0.45, 0.4, 0.04, 0.26, STEEL); b.put(M, -0.3, 1.24, 1.9, 0.3, 0.02, 0.22, CREAM, 1.1); wipers(a, M, 1.06, 1.63, -0.12, 0.5, [-0.36, 0.3]); return; }
  const lit = v.age > 6 ? 0.7 : 0.5; g.put(M, 0, 2.42, -0.3, 0.16, 0.03, 3, WARM, lit); for (const e of [-1, 1]) b.put(M, e * 0.34, 2.1, -0.5, 0.03, 0.03, 3.2, STEEL); // a rail to hold on to
  const sway = clamp((c.sr ?? 0) * 3.5, -0.6, 0.6); for (const e of [-1, 1]) for (let i = 0; i < 6; i++) { joint(D, M, e * 0.34, 2.09, 0.7 - i * 0.5, -(c.sp ?? 0) * 6, 0, -sway + 0.03 * Math.sin(a.t * 3 + i)); b.put(D, 0, -0.09, 0, 0.018, 0.17, 0.018, INK); b.put(D, 0, -0.2, 0, 0.1, 0.02, 0.02, CREAM); b.put(D, -0.045, -0.24, 0, 0.018, 0.08, 0.018, CREAM); b.put(D, 0.045, -0.24, 0, 0.018, 0.08, 0.018, CREAM); }
  for (const e of [-1, 1]) for (let i = 0; i < 4; i++) { b.put(M, e * 0.86, 2.2, 0.45 - i * 0.75, 0.03, 0.2, 0.6, BAGS[(i + c.c + (e > 0 ? 2 : 0)) % 4], 1.15); b.put(M, e * 0.842, 2.2, 0.35 - i * 0.75, 0.01, 0.09, 0.26, CREAM); } // notices over the windows
  b.put(M, 0.02, 0.98, 1.32, 0.05, 1.1, 0.5, GREY); b.put(M, -0.06, 1.0, 1.42, 0.16, 0.3, 0.16, WARM, 0.9); for (const [x, z1] of [[0.34, -0.66], [-0.34, -1.38], [0.34, -1.9]]) { b.put(M, x, 1.3, z1, 0.035, 1.6, 0.035, WARM); g.put(M, x, 1.42, z1 + 0.03, 0.05, 0.07, 0.02, RED, 0.9); } // the driver's screen, the fare box, bells to ring
  b.put(M, 0.3, 0.52, -0.4, 0.2, 0.2, 0.14, BAGS[c.c % 4]); b.put(M, -0.26, 0.5, -1.0, 0.24, 0.16, 0.16, CREAM); g.put(M, 0, 2.33, 2.27, 1.1, 0.16, 0.02, INK, 0.6); for (let i = 0; i < 7; i++) if ((c.id * 997 * (i + 1) | 0) % 5) g.put(M, -0.42 + i * 0.14, 2.33, 2.285, 0.08, 0.1, 0.01, AMBER, 1.3); wipers(a, M, 1.25, 2.26, -0.05, 0.62, [-0.4, 0.35]);
  let n = 1; for (let r = 0; r < 4; r++) for (const e of [-1, 1]) { const Z = 0.42 - r * 0.72; if (r === 0 && e < 0) { b.put(M, -0.3, 1.3, 0.95, 0.045, 1.85, 0.045, WARM); continue; } seat(a, M, e * 0.55, y0 + 0.05, Z, 0.56, sc); n++; if ((c.id * 1e4 + n * 31) % 10 < 5.5) sit(a, c, v, M, n, e * 0.55, y0, Z, dt, { scale: 0.58, act: n % 3 ? 'sit' : 'read' }); }
  if ((c.id * 1e5) % 10 < 6) sit(a, c, v, M, 12, 0, y0, -0.1, dt, { stand: true, scale: 0.68, act: 'rest' }); // someone always stands
  if (c.stop > 0) { const k = clamp((t - 0.9) / 2.6, 0, 1), u = clamp((k - 0.45) / 0.55, 0, 1), away = k * 2.6; if (k < 1 || c.stop > 1) { sit(a, c, v, M, 13, -0.5 - away, k < 0.25 ? y0 * (1 - k * 4) : 0.02, 1.38 - u * 0.8, dt, { stand: true, moving: k > 0 && k < 1, scale: 0.68, act: k < 1 ? null : 'think', turn: -1.57 }); } }
}

export function podCabin(a, c, v, M, near, dt, steer) {
  const b = a.q; b.put(M, 0, 0.1, -0.06, 0.94, 0.04, 1.0, INK); if (!near) return; b.put(M, 0, 0.18, -0.12, 0.44, 0.12, 0.4, SEATS[1]); b.put(M, 0, 0.36, -0.36, 0.4, 0.4, 0.1, SEATS[1], 0.92); b.put(M, 0, 0.26, 0.42, 0.7, 0.12, 0.12, LIGHT); a.g.put(M, 0, 0.36, 0.36, 0.5, 0.13, 0.02, GLOW, 0.8); for (const e of [-1, 1]) { a.g.put(M, e * 0.42, 0.24, -0.05, 0.02, 0.03, 0.9, GLOW, 0.9); a.g.put(M, e * 0.27, 0.42, 0.3, 0.14, 0.1, 0.012, MAPC, 0.8); } b.put(M, 0.3, 0.24, -0.1, 0.08, 0.1, 0.08, LIGHT); b.put(M, -0.3, 0.2, -0.3, 0.16, 0.16, 0.2, BAGS[c.c % 4]); a.g.put(M, 0.03 * Math.sin(a.t), 0.52 + 0.01 * Math.sin(a.t * 2), 0.32, 0.12, 0.1, 0.01, WARM, 0.7); sit(a, c, v, M, 0, 0, 0.02, -0.12, dt, { act: 'type', scale: 0.4, seat: 0.5, steer });
}
