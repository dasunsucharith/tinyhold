// Babies: on a hip, against a chest, tied on a back, in a pram, or crawling on the grass. The holds come from tools/blender/carry.py.
import * as THREE from 'three';
import { mat, root, joint } from './rig.js';
const N = ['pel', 'ab', 'ch', 'nk', 'hd', 'ual', 'fal', 'hal', 'fgl', 'uar', 'far', 'har', 'fgr', 'tl', 'sl', 'fl', 'tol', 'tr', 'sr', 'fr', 'tor'], K = Object.fromEntries(N.map((k) => [k, mat()])), KIDS = N.map((k) => K[k]), PR = mat(), Q = mat(), RIG = Array.from({ length: 5 }, mat), WARE = [0, 1, 2, 3, 4].map((n) => RIG[n]);
const WRAP = [0xb8583a, 0xd9a441, 0x3f6f8a, 0x8a3a5a, 0x5a7a4a, 0xe6d6b0].map((h) => new THREE.Color(h));
const SOFT = [0xe8c9a0, 0xb9cfe0, 0xf0ead8, 0xe3b3ae, 0xb7ceaa, 0xe9d58c].map((h) => new THREE.Color(h));
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => mul(a, 1 / (Math.hypot(...a) || 1));
const spot = (m, x, y, z) => [m[0] * x + m[1] * y + m[2] * z + m[3], m[4] * x + m[5] * y + m[6] * z + m[7], m[8] * x + m[9] * y + m[10] * z + m[11]], way = (m, x, y, z) => unit([m[0] * x + m[1] * y + m[2] * z, m[4] * x + m[5] * y + m[6] * z, m[8] * x + m[9] * y + m[10] * z]), long = (m, c) => Math.hypot(m[c], m[c + 4], m[c + 8]);
const put = (o, p, a, rx = 0, ry = 0, rz = 0) => joint(o, p, a[0], a[1], a[2], rx, ry, rz);
// An arm finds a place in the world: the wrist goes there, the elbow points at the pole. lay: where the hand points, and where its palm faces.
export function reach(M, at, q, hand, pole, palm = 0, grip = 0.3, lay) {
  const e = q === 'l' ? -1 : 1, U = M['ua' + q], F = M['fa' + q], H = M['ha' + q], S = [long(M.ch, 0), long(M.ch, 1), long(M.ch, 2)], set = (m, x, y, z, o) => { for (let r = 0; r < 3; r++) { m[r * 4] = x[r] * S[0]; m[r * 4 + 1] = y[r] * S[1]; m[r * 4 + 2] = z[r] * S[2]; m[r * 4 + 3] = o[r]; } };
  const s = [U[3], U[7], U[11]], a = Math.hypot(...at['fa' + q]) * S[1], b = Math.hypot(...at['ha' + q]) * S[1], d = sub(hand, s), l = Math.max(Math.abs(a - b) * 1.02, Math.min(Math.hypot(...d), (a + b) * 0.995)), u = unit(d), c = Math.max(-1, Math.min(1, (a * a + l * l - b * b) / (2 * a * l))); let p = sub(pole, s); p = unit(sub(p, mul(u, dot(p, u))));
  const el = add(s, mul(add(mul(u, c), mul(p, Math.sqrt(1 - c * c))), a)), up = unit(sub(el, s)), fo = unit(sub(add(s, mul(u, l)), el)), z = unit(sub(fo, mul(up, dot(fo, up)))), x = cross(mul(up, -1), z), fy = mul(fo, -1); set(U, x, mul(up, -1), z, s); set(F, x, fy, cross(x, fy), el); put(H, F, at['ha' + q], 0, palm, 0);
  if (lay) { const h = unit(lay[0]), n = unit(sub(lay[1], mul(h, dot(lay[1], h)))), hx = mul(n, -e), hy = mul(h, -1); set(H, hx, hy, cross(hx, hy), [H[3], H[7], H[11]]); } put(M['fg' + q], H, at['fg' + q], 0, 0, -e * grip);
}
function child(at, t, flex, spread, knee, back, look, hands) { // limbs of a baby whose hips are already in place
  put(K.ab, K.pel, at.ab, back * 0.5); put(K.ch, K.ab, at.ch, back * 0.5 + 0.015 * Math.sin(t * 2.6)); put(K.nk, K.ch, at.nk, look[0] * 0.4, look[1] * 0.4); put(K.hd, K.nk, at.hd, look[0] * 0.6 + 0.05 * Math.sin(t * 1.3), look[1] * 0.6 + 0.12 * Math.sin(t * 0.8), 0.06 * Math.sin(t * 1.1));
  for (const [q, e] of [['l', -1], ['r', 1]]) {
    put(K['t' + q], K.pel, at['t' + q], -flex, 0, e * spread); put(K['s' + q], K['t' + q], at['s' + q], knee + 0.12 * Math.sin(t * 2.2 + e)); put(K['f' + q], K['s' + q], at['f' + q], 0.25); put(K['to' + q], K['f' + q], at['to' + q]); put(K['ua' + q], K.ch, at['ua' + q], -0.7, 0, e * 0.3); put(K['fa' + q], K['ua' + q], at['fa' + q], -0.9); put(K['ha' + q], K['fa' + q], at['ha' + q]); put(K['fg' + q], K['ha' + q], at['fg' + q]);
    if (hands) reach(K, at, q, spot(K.ch, ...hands[q]), spot(K.ch, e * 0.5, -0.4, 0));
  }
}
const LOOK = {}, grow = (age) => 0.86 + 0.12 * Math.min(2, age);
function show(kit, body, b, tone, hair, t, asleep) { const w = ((t * 0.29 + b.id * 0.41) % 1) * 3.4; LOOK.skin = tone; LOOK.hair = hair; LOOK.top = LOOK.low = SOFT[b.id % 6]; LOOK.hue = 0; LOOK.off = 0; LOOK.shade = 1; LOOK.blink = asleep ? 1 : w < 0.16 ? Math.sin(w / 0.16 * Math.PI) : 0; LOOK.smile = asleep ? 0.2 : 0.6 + 0.3 * Math.sin(t * 0.5 + b.id); LOOK.talk = asleep ? 0 : Math.max(0, Math.sin(t * 6) * Math.sin(t * 0.9 + b.id) - 0.5); kit.folk.put(body, KIDS, LOOK); }
const swell = (m, k) => { for (let r = 0; r < 12; r += 4) { m[r] *= k; m[r + 1] *= k; m[r + 2] *= k; } return m; };
// A grown-up with a baby. free: both arms have nothing else to do.
export function tend(kit, R, M, body, p, o, S, dt, t, free, tone, hair) {
  const b = p.babe, B = kit.folk.body(o.land, o.era, 'baby'), at = body.at; if (!B) return; const k = grow(b.age), fem = p.sex === 'f', wheels = o.era >= 5 && !o.indoors && !o.seat && !o.down && b.id % 3 && !p.carry, w = (x, y, z) => spot(M.ab, x, y, z), dir = (x, y, z) => way(M.ab, x, y, z);
  if (o.down) { joint(K.pel, M.ch, 0.46, -0.1, 0.02, 0, -0.3, 0); swell(K.pel, k); child(B.at, t * 0.3, 0.5, 0.35, 0.7, 0.1, [0.1, -0.4]); }
  else if (wheels) { // the pram rolls ahead, or stands by while there is work to do
    const pz = 1.13; S.roll4 = (S.roll4 ?? 0) + (S.v ?? 0) * dt / (0.25 * long(M.r, 1)); joint(PR, M.r, free ? 0 : -1.05, 0, free ? pz : 0.35, 0, free ? 0 : 0.5, 0); const bob = 0.004 * Math.sin(S.roll4 * 2.2), P = kit.folk.body(o.land, o.era, 'pram'); if (P) { joint(RIG[0], PR, 0, bob, 0); for (let n = 1; n < 5; n++) joint(RIG[n], PR, P.o[n * 3], P.o[n * 3 + 1], P.o[n * 3 + 2], free ? S.roll4 : 0); LOOK.skin = LOOK.hair = LOOK.top = LOOK.low = null; LOOK.hue = [0, 1.9, 3, -0.9][b.id % 4]; LOOK.off = 0; LOOK.blink = LOOK.smile = LOOK.talk = 0; LOOK.shade = 1; kit.folk.put(P, WARE, LOOK); }
    joint(K.pel, PR, 0, 0.8 + bob, -0.1, -0.22); swell(K.pel, k * 0.95); child(B.at, t, 1.75, 0.1, 0.12, 0.1, [0.12, 0.25]); if (free) for (const [q, e] of [['l', -1], ['r', 1]]) reach(M, at, q, spot(PR, e * 0.17, 1.375, -0.94), spot(M.r, e * 0.8, 0.9, -0.4), e * 0.5, 0.9);
  } else if (!free) { // hands full: tied on the back with a cloth
    joint(K.pel, M.ab, 0, 0.13, fem ? -0.2 : -0.23, 0.1); swell(K.pel, k * 0.95); child(B.at, t, 1.15, 0.75, 1.3, 0.12, [0.05, 0.7]); const c = WRAP[p.id % 6]; for (let n = 0; n < 3; n++) R.put(M.ab, 0, 0.09 + n * 0.062, (fem ? -0.2 : -0.23) - 0.008 * n, 0.36 - 0.015 * n, 0.1, 0.235 - 0.012 * n, c, 1 - 0.07 * n); joint(Q, M.ab, 0, 0.2, 0.0, 0, 0, 0.62); R.put(Q, 0, 0.05, 0, 0.09, 0.66, fem ? 0.36 : 0.4, c, 0.94);
  } else if (fem) { // astride the hip
    joint(Q, M.ab, -0.25, 0.03, 0.03, 0, 1.12, 0); joint(K.pel, Q, 0, 0, 0, 0.08); swell(K.pel, k); child(B.at, t, 1.0, 0.72, 1.05, 0.02, [-0.05, -0.75], { l: [0.02, 0.1, 0.2], r: [0.1, 0.06, 0.17] }); reach(M, at, 'l', w(-0.375, -0.09, 0.1), w(-1.8, -0.5, -0.5), 0.2, 0.35, [dir(0.85, 0.05, 0.5), dir(0, 1, 0)]); const g = 0.5 + 0.5 * Math.sin(t * 0.7); joint(M.nk, M.nk, 0, 0, 0, 0.08 * g, -0.35 * g); put(M.hd, M.nk, at.hd, 0.02, -0.12, 0.05);
  } else { // against the chest, its head at his shoulder
    joint(Q, M.ab, -0.05, 0.12, 0.335, 0, Math.PI - 0.12, 0); joint(K.pel, Q, 0, 0, 0, 0.16); swell(K.pel, k); child(B.at, t, 1.05, 0.6, 1.2, 0.05, [-0.1, 0.9], { l: [-0.16, 0.13, 0.15], r: [0.16, 0.12, 0.15] }); reach(M, at, 'r', w(0.1, -0.02, 0.36), w(1.2, -0.5, -0.1), -0.5, 0.35, [dir(-1, 0, 0.1), dir(0, 1, -0.35)]); reach(M, at, 'l', w(-0.19, 0.25, 0.44), w(-1.2, -0.5, 0.4), 0, 0.25, [dir(1, 0.12, 0.08), dir(0, 0, -1)]);
  }
  show(kit, B, b, tone, hair, t, !!o.down);
}
// A baby by itself on the grass: hands and knees while it goes somewhere, sitting up when it has arrived.
export function infant(kit, p, x, y, z, o, S, dt, t, tone, hair) {
  const B = kit.folk.body(o.land, o.era, 'baby'); if (!B) return; const at = B.at, s = grow(o.age) * (o.scale ?? 1), g = (S.on = (S.on ?? 0) + ((o.moving ? 1 : 0) - (S.on ?? 0)) * Math.min(1, dt * 5)); S.ph = (S.ph ?? 0) + (S.v ?? 0) * dt / (0.34 * s); root(PR, x, y, z, p.dir, s); let low;
  if (o.down) { joint(K.pel, PR, 0, 0.1, 0, -1.5); child(at, t * 0.3, 0.5, 0.35, 0.7, 0.1, [0.1, 0.3]); low = 0; }
  else if (g < 0.5) { joint(K.pel, PR, 0, 0.085, 0, -0.05 + g * 1.2); child(at, t, 1.45, 0.42, 0.5, 0.1, [0, 0.3 * Math.sin(t * 0.6)]); low = 0; }
  else { // hands and knees, the opposite ones moving together
    const u = S.ph, T = 6.28319, P = 1.38, w = Math.sin(u * T); joint(K.pel, PR, 0.012 * w, 0.3, 0, P, 0, 0.07 * w); put(K.ab, K.pel, at.ab, 0.08, 0.05 * w, -0.05 * w); put(K.ch, K.ab, at.ch, 0.05, 0.07 * w, -0.05 * w); put(K.nk, K.ch, at.nk, -0.55); put(K.hd, K.nk, at.hd, -0.85 + 0.06 * Math.sin(t * 1.7), 0.25 * Math.sin(t * 0.9), 0.08 * Math.sin(t * 1.1));
    for (const [q, e, f] of [['l', -1, 0], ['r', 1, 0.5]]) { const v = (u - f) * T, sw = Math.cos(v), up = Math.max(0, -Math.sin(v)), ua = Math.max(0, Math.sin(v)); put(K['t' + q], K.pel, at['t' + q], -P - 0.34 * sw - 0.1 * up, 0, e * 0.1); put(K['s' + q], K['t' + q], at['s' + q], 1.47 + 0.34 * sw + 0.16 * up); put(K['f' + q], K['s' + q], at['f' + q], 1.25); put(K['to' + q], K['f' + q], at['to' + q], 0.1); put(K['ua' + q], K.ch, at['ua' + q], -P - 0.13 + 0.36 * sw - 0.1 * ua, -e * 0.5, e * 0.12); put(K['fa' + q], K['ua' + q], at['fa' + q], -0.06 - 0.5 * ua, -e * 0.9, -e * 0.06); put(K['ha' + q], K['fa' + q], at['ha' + q], 0, 0, e * (1.4 + 0.36 * sw - 0.5 * ua)); put(K['fg' + q], K['ha' + q], at['fg' + q], 0, 0, e * 0.25); }
    low = Math.min(K.sl[7] - 0.045 * s, K.sr[7] - 0.045 * s, K.hal[7] - 0.02 * s, K.har[7] - 0.02 * s) - y;
  }
  for (const m of KIDS) m[7] -= low; show(kit, B, p, tone, hair, t + p.phase, !!o.down);
}
