// The launch pad: a tower, a rocket that grows with the goods that arrive, the people who build it, and the day it flies.
import * as THREE from 'three';
import { mat, root, joint } from './rig.js';
import { U } from './materials.js';
import { clamp, smooth } from '../core/noise.js';
import { GREAT, LIFT } from '../sim/works.js';

const K = (h) => new THREE.Color(h), WHITE = K(0xf1f2f0), DARK = K(0x2b2f36), STEEL = K(0xaeb6bd), RED = K(0xd8443a), GOLD = K(0xe0a83c), BLUE = K(0x4a86c8), GLOW = K(0x7ff4ff), WARM = K(0xffe2a0), GLASS = K(0x6fa3c0), ORANGE = K(0xe8853a), STEAM = [K(0xf4f5f6), K(0xdcdfe3)], HOT = K(0xffa53c); const FIRE = [K(0xffd070), K(0xff8a2c), K(0xfff0c0)]; for (const f of FIRE) f.fire = true;
const M = mat(), N = mat();
// [first stage height, width, upper height, trim, boosters]
const SHAPE = { 1: [8.5, 2, 4.5, BLUE, 0], 2: [11.5, 2.7, 6, ORANGE, 2], 3: [14, 3.6, 9, GOLD, 4] };

export class PadArt {
  constructor(a) { this.a = a; this.vy = 0; }
  update(dt, cx, cz, R, view) {
    const a = this.a, W = a.game.works, p = W?.pad; if (!p || Math.hypot(p.x - cx, p.z - cz) > R + 14) return; const b = a.b, near = view.dist < 170, y = p.y + 1, X = p.x + 0.5, Z = p.z + 0.5, k = W.fly?.k ?? W.now, g = GREAT[k], n = U.uNight.value, v = a.game.home, ok = a.inside(X, Z, 4); if (!ok) return;
    root(M, X, y, Z, 0.4, 1); a.l.put(M, 0, 0.12, 0, 11, 0.5, 11, STEEL, 0.8); a.l.put(M, 0, 0.4, 0, 6.6, 0.4, 6.6, DARK); for (let i = 0; i < 8; i++) { joint(N, M, 0, 0, 0, 0, i * 0.785); a.q.put(N, 0, 0.4, 4.6, 0.9, 0.05, 1.4, i % 2 ? RED : WHITE); a.g.put(N, 0, 0.5, 7.4, 0.2, 0.2, 0.2, i % 2 ? RED : WARM, 0.5 + n * 1.5 * (0.6 + 0.4 * Math.sin(a.t * 3 + i))); }
    const S = SHAPE[g?.rocket ?? 1], H = S[0] + S[2] + 4, fly = W.fly, ft = fly ? (this.ft = Math.abs((this.ft ?? fly.t) - fly.t) > 1.5 ? fly.t : (this.ft ?? fly.t) + (fly.t - (this.ft ?? fly.t)) * Math.min(1, dt * 14)) : (this.ft = undefined), away = fly ? smooth(LIFT - 3.5, LIFT - 0.6, ft) : 0;
    // the tower, with arms that swing aside before the start
    for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.put(M, -5.6 + x * 0.95, H / 2, z * 0.95, 0.22, H, 0.22, RED); for (let h = 0.8; h < H; h += 2) { for (const s of [-1, 1]) { a.q.put(M, -5.6, h, s * 0.95, 1.9, 0.12, 0.12, RED); a.q.put(M, -5.6 + s * 0.95, h, 0, 0.12, 0.12, 1.9, RED); joint(N, M, -5.6, h + 1, s * 0.95, 0, 0, s * 0.8); a.q.put(N, 0, 0, 0, 2.6, 0.08, 0.08, RED, 0.9); } } b.put(M, -5.6, H + 0.1, 0, 2.3, 0.2, 2.3, STEEL); a.l.put(M, -5.6, H + 1.5, 0, 0.1, 2.8, 0.1, STEEL); a.g.put(M, -5.6, H + 3, 0, 0.3, 0.3, 0.3, RED, 0.6 + (Math.sin(a.t * 2.4) > 0 ? 1.4 : 0));
    const lift = (a.t * 0.05) % 2, le = (lift < 1 ? lift : 2 - lift) * (H - 3); b.put(M, -5.6, 1.4 + le, 0, 1.5, 2, 1.5, STEEL, 1.05); a.g.put(M, -5.6, 2.2 + le, 0.78, 0.9, 0.5, 0.05, WARM, 0.5 + n);
    if (g?.rocket) { for (const h of [S[0] * 0.55, S[0] + S[2] * 0.4]) { joint(N, M, -4.6, h + 0.5, 0, 0, -away * 1.7); const l = 4.6 - S[1] / 2; b.put(N, l / 2, 0, 0, l, 0.24, 0.7, STEEL); a.q.put(N, l / 2, 0.55, 0.32, l, 0.05, 0.05, STEEL); a.q.put(N, l / 2, 0.55, -0.32, l, 0.05, 0.05, STEEL); }
      this.rocket(S, fly ? 1 : W.part(), fly, ft, dt, X, y, Z, near); }
    if (near) { // fuel, crates, a hut for the engineers, and the people at work
      for (const [x, z] of [[6.4, -3.2], [6.4, -1.2]]) { joint(N, M, x, 1.1, z, 0, 0, Math.PI / 2); a.l.put(N, 0, 0, 0, 1.5, 3, 1.5, WHITE); for (const e of [-1, 1]) a.l.put(N, 0, e * 0.9, 0, 1.55, 0.1, 1.55, BLUE); } for (let i = 0; i < 5; i++) b.put(M, 5.2 + (i % 3) * 0.95, 0.42 + (i > 2 ? 0.84 : 0), 4 + (i % 2) * 0.4, 0.85, 0.82, 0.85, i % 2 ? GOLD : STEEL, 0.9);
      if (W.now && !fly) for (let i = 0; i < 6; i++) { const q = i * 1.05 + 0.5, r = 4.3 + (i % 3) * 1.1; a.lines.person(v, 30 + i, X + Math.sin(q) * r, y + (r < 5.6 ? 0.36 : 0), Z + Math.cos(q) * r, q + Math.PI, { act: ['hammer', 'think', 'hammer', 'write', 'hammer', 'talk'][i], key: 'w' + i }); } }
    if (n > 0.3) { a.lamp(X + 4, y + 6, Z + 4, WARM, 34 * n, 1); }
  }
  rocket([h1, w, h2, trim, boost], part, fly, ft, dt, X, Y, Z, near) {
    const a = this.a, H = h1 + h2, built = part * (H + 1), up = fly && ft > LIFT ? 0.55 * (ft - LIFT) ** 2 * (1 + (ft - LIFT) * 0.05) : 0, sh = fly && ft > LIFT - 2.5 && up < 60 ? 0.04 : 0; root(N, X + (Math.random() - 0.5) * sh, Y + 1.7 + up, Z + (Math.random() - 0.5) * sh, 0.4, 1); if (up > 260) return;
    const ring = (y, hh, ww, col, m = 1) => { const t = clamp((built - y) / hh, 0, 1); if (t > 0.02) a.l.put(N, 0, y + hh * t / 2, 0, ww, hh * t, ww, col, m); };
    for (let i = 0; i < 3; i++) a.l.put(N, Math.sin(i * 2.09) * w * 0.26, -0.35, Math.cos(i * 2.09) * w * 0.26, w * 0.34, 0.8, w * 0.34, DARK, 1.2); for (let i = 0; i < 4; i++) ring(i * h1 / 4, h1 / 4 + 0.01, w, WHITE, i % 2 ? 1 : 0.97); ring(h1 * 0.24, 0.35, w * 1.02, trim); ring(h1 * 0.9, 0.5, w * 1.02, DARK); for (let i = 0; i < 2; i++) ring(h1 + i * h2 * 0.28, h2 * 0.28, w * 0.92, WHITE); ring(h1 + h2 * 0.2, 0.3, w * 0.94, trim);
    if (built > H * 0.86) { a.kit.put('rocketnose', N, WHITE, 1, w * 0.92, h2 * 0.44, w * 0.92, 0, h1 + h2 * 0.56, 0); a.l.put(N, 0, H + 0.5, 0, 0.08, 1.1, 0.08, trim); a.g.put(N, 0, h1 + h2 * 0.42, w * 0.44, w * 0.26, w * 0.26, 0.12, GLASS, 0.8 + U.uNight.value); }
    if (built > h1 * 0.4) for (let i = 0; i < 4; i++) { joint(M2, N, 0, 0, 0, 0, i * 1.571 + 0.4); a.b.put(M2, 0, 0.9, w * 0.62, 0.16, 2, w * 0.5, trim); a.b.put(M2, 0, 0.2, w * 0.78, 0.16, 1.1, w * 0.3, trim); }
    for (let i = 0; i < boost; i++) { const t = clamp((built - 1 - i) / (h1 * 0.6), 0, 1), q = i * 6.283 / boost + 1.57, x = Math.sin(q) * w * 0.72, z = Math.cos(q) * w * 0.72; if (t < 0.05) continue; const l = h1 * 0.62 * t; a.l.put(N, x, l / 2, z, w * 0.42, l, w * 0.42, WHITE, 0.94); a.l.put(N, x, l * 0.3, z, w * 0.44, 0.4, w * 0.44, trim); if (t > 0.95) a.kit.put('rocketnose', N, trim, 1, w * 0.42, w * 0.7, w * 0.42, x, l, z); a.l.put(N, x, -0.25, z, w * 0.3, 0.6, w * 0.3, DARK); }
    if (built < H && part > 0 && near) for (const e of [-1, 1]) a.b.put(N, e * (w / 2 + 0.5), Math.min(built, H) - 0.6, 0, 0.9, 0.12, w + 1.2, GOLD);
    if (!fly) { if (part > 0.98 && Math.random() < dt * 6) a.puff(X, Y + 2, Z, 1, STEAM, { g: -0.2, up: 0.3, v: 1.6, s: 0.5, grow: 0.9, life: 2.4, a: 0.5 }); return; }
    const by = Y + 1.2 + up; if (ft > LIFT - 5 && ft < LIFT - 1) { if (Math.random() < dt * 26) a.puff(X, Y + 1.2, Z, 2, STEAM, { g: 0, up: 0.2, v: 5, s: 0.5, grow: 0.9, life: 2.4, a: 0.4 }); }
    if (ft > LIFT - 1.6 && up < 170) { if (!this.lit) { this.lit = true; a.snd?.thunder(0.6); } const on = clamp(ft - LIFT + 1.6, 0, 1), m = Math.max(1, Math.round(dt * 130)); a.puff(X, by, Z, m * 2, FIRE, { g: -9, up: -7 * on, v: 1.6, s: 0.5 + w * 0.17, grow: 0.5, life: 0.5, glow: 1, mul: 1.9, spread: w * 0.5 }); a.fx.put(4, X, by - 1.4, Z, 16 + w * 5 + Math.random() * 2, HOT, on, 0, 0, 0.9); const F = (px, pz, r) => { for (let i = 0; i < 9; i++) { const u = i / 8, len = (3 + r * 5) * on * (0.92 + Math.random() * 0.16), yy = by + 0.2 - u * len; if (yy < Y - 0.2) break; a.fx.put(4, X + px, yy, Z + pz, r * (4.2 - u * 2) * (0.9 + Math.random() * 0.2), FIRE[i < 3 ? 2 : i < 6 ? 0 : 1], on * (0.8 - u * 0.5), 0, 0, 1.7); } }; F(0, 0, w * 0.42); for (let i = 0; i < boost; i++) { const q = i * 6.283 / boost + 1.57 + 0.4; F(Math.sin(q) * w * 0.72, Math.cos(q) * w * 0.72, w * 0.26); } if (up < 60) a.lamp(X, Math.max(Y + 2, by - 2), Z, HOT, 260 * on, 2);
      const low = up < 26; for (let i = 0; i < (low ? 2 : 1); i++) if (Math.random() < dt * 45) { const q = Math.random() * 6.283; low ? a.puff(X + Math.cos(q) * 6, Y + 0.5, Z + Math.sin(q) * 6, 1, STEAM, { g: 0.1, up: 0.35, v: 11, s: 0.9, grow: 1.4, life: 4.5, a: 0.55 }) : a.puff(X, by - 3, Z, 2, STEAM, { g: 0, up: -0.5, v: 1, s: 1.1, grow: 1.3, life: 8, a: 0.8, spread: 1 }); } a.shake = Math.max(a.shake, up < 80 ? 0.22 * on : 0); } else this.lit = false;
  }
}
const M2 = mat();
