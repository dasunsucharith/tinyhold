// Planes that go to war: fighters and bombers over a battle, patrols over towns, and what happens to one that is hit.
import * as THREE from 'three';
import { mat, root, joint } from './rig.js';
import { TEAM } from './people.js';
import { flies, spot, FALL } from '../sim/sorties.js';
import { side } from '../sim/air.js';
import { clamp, hash2 } from '../core/noise.js';

const K = (h) => new THREE.Color(h), OLIVE = K(0x6b7048), BELLY = K(0x9aa68c), GREY = K(0x8b959e), DUSK = K(0x4a525c), INK = K(0x23272e), GLASS = K(0x8fb8c8), STEEL = K(0xb4bcc4), GLOW = K(0x7ff4ff), WARM = K(0xffd27a), FIRE = [K(0xff5a1c), K(0xff8f2c), K(0xffc84a)], SMOKE = [K(0x4a4a4e), K(0x6b6b70), K(0x37373b)], VAPOUR = [K(0xf6f7f8), K(0xe6eaee)], DIRT = [K(0x7d5c3e), K(0x9a7a55)], CLOTH = [K(0xf4efe0), K(0xe08a3a)];
const M = mat(), N = mat(), P = mat(), D = mat();
FIRE[0].fire = true;
const at = (m, x, y, z) => [m[0] * x + m[1] * y + m[2] * z + m[3], m[4] * x + m[5] * y + m[6] * z + m[7], m[8] * x + m[9] * y + m[10] * z + m[11]];

export class AirForce {
  constructor(a, art) { this.a = a; this.art = art; this.clear(); }
  clear() { this.seen = new Map(); this.leaving = []; this.falling = []; }
  update(dt, cx, cz, R, sp) {
    const a = this.a, G = a.game; this.dt = dt * Math.max(0, sp); this.real = dt; const now = new Set();
    for (const f of G.realm.battles) for (const [i, p] of (f.air ?? []).entries()) {
      const id = f.id + '/' + i; if (p.out !== undefined) { const o = this.seen.get(id); if (o) { this.seen.delete(id); this.falling.push({ ...o, t: 0, home: G.villages[p.s ? f.vb : f.va], n: 300 + i }); } continue; }
      const s = spot(f, p, f.t); now.add(id); const team = TEAM[G.villages[p.s ? f.vb : f.va].flag % 6], o = this.move(id, s.x, s.z, s.h, s.vx, s.vz, f.y ?? G.world.groundAt(f.x | 0, f.z | 0)); Object.assign(o, { k: p.k, age: p.age, team, run: s.low }); this.draw(o, cx, cz, R);
    }
    // the battle is over: they carry on the way they were going and climb out of sight
    for (const [id, o] of this.seen) if (!now.has(id) && !o.patrol) { this.seen.delete(id); if (a.inside(o.x, o.z, -30)) this.leaving.push(o); }
    this.leaving = this.leaving.filter((o) => { o.x += o.vx * this.dt; o.z += o.vz * this.dt; o.y += 5 * this.dt; o.bank *= 1 - Math.min(1, this.dt); o.pitch += (0.16 - o.pitch) * Math.min(1, this.dt); o.run = 0; this.draw(o, cx, cz, R); return a.inside(o.x, o.z, -30); });
    this.falling = this.falling.filter((o) => this.fall(o)); for (const v of G.villages) if (flies(v) && Math.hypot(v.x - cx, v.z - cz) < R + 170) this.patrol(v, cx, cz, R);
  }
  move(id, x, z, h, vx, vz, base) {
    const W = this.a.game.world, dt = Math.max(1e-4, this.dt), v = Math.hypot(vx, vz) || 1, want = Math.max(base + h, W.topAt(Math.floor(x), Math.floor(z)) + 7, W.topAt(Math.floor(x + vx * 0.7), Math.floor(z + vz * 0.7)) + 7); let o = this.seen.get(id);
    const dir = Math.atan2(vx, vz); if (!o) this.seen.set(id, (o = { id, x, z, y: want, dir, bank: 0, pitch: 0 })); const k = 1 - Math.exp(-this.real * 14 * Math.max(1, this.dt / Math.max(1e-4, this.real))), turn = Math.atan2(Math.sin(dir - o.dir), Math.cos(dir - o.dir)); o.x += (x - o.x) * k; o.z += (z - o.z) * k; if (Math.hypot(x - o.x, z - o.z) > 25) { o.x = x; o.z = z; }
    const y0 = o.y; o.y += (want - o.y) * Math.min(1, dt * 1.7); o.dir += turn * k; if (this.dt > 1e-4) { o.bank += (clamp(-(turn * k / dt) * 1.1, -1.15, 1.15) - o.bank) * Math.min(1, dt * 3); o.pitch += (clamp(Math.atan2((o.y - y0) / dt, v), -0.4, 0.4) - o.pitch) * Math.min(1, dt * 3); } o.vx = vx; o.vz = vz; return o;
  }
  draw(o, cx, cz, R) {
    const a = this.a; if (!a.inside(o.x, o.z, 1)) return; root(M, o.x, o.y, o.z, o.dir, a.rim(o.x, o.z)); joint(P, M, 0, 0, 0, -o.pitch, 0, o.bank); o.k === 'bomber' ? this.bomber(P, o.age, o.team) : this.fighter(P, o.age, o.team); const v = Math.hypot(o.vx, o.vz); this.art.quick(o.id, o.x, o.y, o.z, o.k === 'bomber' ? 9 : 6, v);
    const tip = o.k === 'bomber' ? 7 : 3.6; if (Math.abs(o.bank) > 0.5 && o.age > 6 && Math.random() < this.dt * 40) for (const e of [-1, 1]) { const w = at(P, e * tip, 0, -1); a.puff(w[0], w[1], w[2], 1, VAPOUR, { g: 0, up: 0, v: 0.05, s: 0.16, grow: 0.12, life: 1.6, a: 0.5, spread: 0.05 }); }
    if (o.age === 7 && o.k === 'fighter' && o.run > 0 && o.run < 0.55 && o.run > 0.35 && Math.random() < this.dt * 14) a.puff(o.x, o.y - 0.6, o.z, 1, WARM, { g: -4, up: 0.4, v: 5, s: 0.35, life: 1.5, glow: 1, mul: 2.4 }); // flares
    if ((o.sing = (o.sing ?? 0) - this.real) < 0) { o.sing = o.age > 6 ? 1 : 0.3; a.snd?.rail(o.age > 7 ? 'hum' : o.age > 6 ? 'jet' : 'prop', clamp(1 - Math.hypot(o.x - cx, o.z - cz) / 130, 0, 1) * clamp(120 / a.dist, 0.2, 1)); } void R;
  }
  // The bomb leaves the plane and falls along with it; guns stitch a line across the ground.
  event(e, war) {
    if (e.t !== 'drop' || !this.a.inside(e.tx, e.tz, -20)) return; const o = this.seen.get(e.f + '/' + e.i), x = o?.x ?? e.x, z = o?.z ?? e.z, y = o?.y ?? this.a.game.world.groundAt(e.x | 0, e.z | 0) + e.h, ty = war.stand(e.tx, e.tz)[0] + 0.1;
    if (e.k === 'bomber') for (let i = 0; i < 2; i++) war.shots.push({ k: e.age > 7 ? 'rocket' : 'shell', big: true, x, z, y: y - 0.8, tx: e.tx + i * 2.4 * Math.sin(o?.dir ?? 0), tz: e.tz + i * 2.4 * Math.cos(o?.dir ?? 0), ty, t: -i * 0.12, dur: FALL, arc: (y - ty) / 4 });
    else { const dx = Math.sin(o?.dir ?? 0), dz = Math.cos(o?.dir ?? 0); for (let i = 0; i < 9; i++) { const f = (i - 6) * 1.5; war.shots.push({ k: e.age > 7 ? 'beam' : 'bullet', x: x + dx * i * 1.6, z: z + dz * i * 1.6, y: y - 0.3, tx: e.tx + dx * f + (i % 2 ? 0.5 : -0.5) * dz, tz: e.tz + dz * f - (i % 2 ? 0.5 : -0.5) * dx, ty, t: -i * 0.07, dur: e.age > 7 ? 0.16 : 0.32, arc: 0 }); } war.sound?.war(e.age > 7 ? 'beam' : 'bullet', war.near(e.tx, e.tz)); }
  }
  // Hit: it trails smoke and spins down past the field, and the pilot floats to the ground and walks home.
  fall(o) {
    const a = this.a, dt = this.dt, W = a.game.world; o.t += dt; if (!o.down) {
      o.x += o.vx * dt * 0.8; o.z += o.vz * dt * 0.8; o.fy = (o.fy ?? 2) - 11 * dt; o.y += o.fy * dt; const g = a.floor(o.x, o.z); root(M, o.x, o.y, o.z, o.dir, a.rim(o.x, o.z)); joint(P, M, 0, 0, 0, clamp(o.t * 0.35, 0, 0.9), 0, o.bank + o.t * 2.4); if (a.inside(o.x, o.z, 1)) { o.k === 'bomber' ? this.bomber(P, o.age, o.team) : this.fighter(P, o.age, o.team); this.art.quick(o.id, o.x, o.y, o.z, 7, 20); if (Math.random() < dt * 45) { a.puff(o.x, o.y, o.z, 2, SMOKE, { g: 0.2, up: 0.5, v: 0.7, s: 0.8, grow: 0.9, life: 3, a: 0.8 }); a.puff(o.x, o.y, o.z, 1, FIRE, { g: 0, up: 0.3, v: 1, s: 0.5, life: 0.35, glow: 1, mul: 2 }); } }
      if (o.y <= g + 0.6) { o.down = true; if (a.inside(o.x, o.z, 1)) { a.puff(o.x, g + 0.6, o.z, 50, FIRE, { v: 12, up: 9, s: 0.5, life: 1, glow: 1, mul: 2, spread: 2 }); a.puff(o.x, g + 1, o.z, 26, SMOKE, { g: 0.5, up: 2.4, v: 3, s: 1.1, grow: 1.4, life: 4, spread: 2 }); a.puff(o.x, g + 0.5, o.z, 20, DIRT, { v: 8, up: 9, s: 0.3, life: 1.3 }); a.shake = Math.max(a.shake, 0.5); a.war.sound?.war('boom', a.war.near(o.x, o.z)); } }
    }
    const q = (o.pilot ??= { x: o.x, y: o.y + 1, z: o.z, d: o.dir }), g = a.floor(q.x, q.z), up = q.y - g; if (up > 0.05) { const open = clamp((o.t - 0.6) * 1.6, 0, 1), k = Math.exp(-o.t * 1.2); q.x += (o.vx * 0.35 * k + 0.7) * dt; q.z += o.vz * 0.35 * k * dt; q.y = Math.max(g, q.y - (open > 0.5 ? 3.1 : 5) * dt); if (a.inside(q.x, q.z, 1)) { const sw = Math.sin(o.t * 1.9) * 0.16; root(M, q.x, q.y + 1.2, q.z, q.d, a.rim(q.x, q.z)); joint(P, M, 0, 0, 0, sw * 0.5, 0, sw); for (const [n, c] of [['planebaga', CLOTH[0]], ['planebagb', CLOTH[1]]]) a.kit.put(n, P, c, 1, 0.62 * open, 0.3, 0.62 * open, 0, 2.2, 0); for (const [x, z] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) a.q.put(joint(N, P, x * 0.7, 1.9, z * 0.7, z * 0.36, 0, -x * 0.36), 0, 0, 0, 0.03, 3.6, 0.03, INK); a.lines.person(o.home, o.n, q.x, q.y, q.z, q.d, { act: 'wave', key: 'para' + o.id, dry: true }); } return true; }
    q.walk = (q.walk ?? 0) + dt; if (!a.inside(q.x, q.z, 1) || q.walk > 90 || Math.hypot(o.home.x - q.x, o.home.z - q.z) < 12) return !o.down; const d = Math.atan2(o.home.x - q.x, o.home.z - q.z), go = q.walk > 1.4; if (go) { const nx = q.x + Math.sin(d) * 3.4 * dt, nz = q.z + Math.cos(d) * 3.4 * dt; q.x = nx; q.z = nz; q.d = d; } q.y = a.floor(q.x, q.z); a.lines.person(o.home, o.n, q.x, q.y, q.z, q.d, { moving: go, key: 'para' + o.id }); void W; return true;
  }
  // A pair of fighters passes over town now and then, and on every lap while the town is at war. The far side of the ring is out of sight.
  patrol(v, cx, cz, R) {
    const G = this.a.game, r = 150, sp = [26, 42, 50][clamp(v.age - 6, 0, 2)], war = G.villages.some((o) => o !== v && G.realm.of(v, o).war), out = v.id * 2.4 + 0.7, X = v.x + Math.sin(out) * r, Z = v.z + Math.cos(out) * r; for (let i = 0; i < 2; i++) { const id = 'p' + v.id + i, q = this.a.t * sp / r + v.id * 1.9 - i * 0.055, lap = Math.floor(q / 6.283); if (!war && hash2(lap, v.id, 61) > 0.45) { this.seen.delete(id); continue; } const u = out + q, rr = r + i * 6, x = X + Math.sin(u) * rr, z = Z + Math.cos(u) * rr; if (Math.hypot(x - cx, z - cz) > R + 20) { this.seen.delete(id); continue; } const o = this.move(id, x, z, 34 + i * 2, Math.cos(u) * sp, -Math.sin(u) * sp, v.y); Object.assign(o, { patrol: true, k: 'fighter', age: v.age, team: TEAM[v.flag % 6], run: 0 }); this.draw(o, cx, cz, R); }
  }
  parked(v, f, m, grow) { if (!f.half || grow < 0.95 || !flies(v)) return; const [x, z] = side(f, -29, 12); if (!this.a.inside(x, z, 1)) return; joint(P, m, 12, 1.05, -29, 0, Math.PI / 2 * -1); this.fighter(P, v.age, TEAM[v.flag % 6], true); for (const [px, pz] of [[0, 2.1], [0.9, -0.5], [-0.9, -0.5]]) { this.a.l.put(P, px, -0.5, pz, 0.08, 0.7, 0.08, STEEL); this.a.l.put(joint(N, P, px, -0.82, pz, 0, 0, Math.PI / 2), 0, 0, 0, 0.44, 0.16, 0.44, INK); } }
  // ---- machines, nose along +z, centred on the body
  fighter(m, age, team, still) {
    const a = this.a, w = this.art, t = a.t; if (age < 7) {
      a.kit.put('planebody', m, OLIVE, 1, 0.5, 0.52, 0.46); w.wings(m, -0.2, 0.7, 3.5, 0.2, 1.7, OLIVE, 0.09, 'planestraight'); w.wings(m, 0.3, -2.8, 1.1, 0.1, 0.8, OLIVE, 0, 'planestraight'); a.kit.put('planefin', m, team, 1, 0.12, 1.2, 1, 0, 0.35, -2.7); a.r.put(m, 0, 0.66, 0.1, 0.66, 0.5, 1.5, GLASS); a.l.put(joint(N, m, 0, -0.1, 3.3, Math.PI / 2), 0, 0, 0, 0.5, 0.5, 0.5, team); w.disc(m, 0, -0.1, 3.45, 1.25, still ? 0.4 : t * 34, 3); for (const e of [-1, 1]) { a.l.put(joint(N, m, e * 2.7, 0.09, 0.6, 0, 0, e * 0.09), 0, 0, 0, 0.85, 0.05, 0.85, team); a.l.put(joint(N, m, e * 1.7, -0.1, 1.6, Math.PI / 2), 0, 0, 0, 0.09, 0.9, 0.09, INK); }
    } else if (age < 8) {
      a.kit.put('planebody', m, GREY, 1, 0.5, 0.42, 0.56); a.kit.put('planenose', m, INK, 1.1, 0.44, 0.36, 0.58); w.wings(m, -0.05, -0.6, 3.2, 0.16, 3.1, GREY, -0.03); w.wings(m, 0, -3.4, 1.4, 0.1, 1.5, GREY, 0); a.r.put(m, 0, 0.6, 1.5, 0.62, 0.5, 1.9, GLASS); for (const e of [-1, 1]) { a.kit.put('planefin', joint(N, m, e * 0.55, 0.3, -2.7, 0, 0, -e * 0.24), team, 1, 0.1, 1.45, 1.3); a.b.put(m, e * 0.62, -0.18, 0.4, 0.5, 0.62, 2.4, GREY, 0.92); a.b.put(m, e * 0.62, -0.18, 1.62, 0.42, 0.5, 0.05, INK); a.l.put(joint(N, m, e * 0.34, 0, -4, Math.PI / 2), 0, 0, 0, 0.6, 0.7, 0.6, INK); if (!still) a.g.put(m, e * 0.34, 0, -4.7 - Math.random() * 0.2, 0.36, 0.36, 1.2, FIRE[2], 2.6); a.l.put(joint(N, m, e * 2.2, -0.3, -0.3, Math.PI / 2), 0, 0, 0, 0.18, 1.9, 0.18, STEEL); a.l.put(m, e * 2.1, 0.09, -0.9, 0.7, 0.05, 0.7, team); }
    } else { a.kit.put('planesky', m, DUSK, 1, 0.42, 0.55, 0.52); w.wings(m, 0, -0.6, 3, 0.14, 2.6, DUSK, -0.1); for (const e of [-1, 1]) { a.kit.put('planefin', joint(N, m, e * 0.7, 0.1, -2, 0, 0, -e * 0.6), team, 1, 0.08, 1, 1); a.g.put(m, e * 0.86, 0.08, 0.5, 0.05, 0.07, 3.4, GLOW, 1.8); } a.g.put(m, 0, 0.04, -2.85, 1.1, 0.16, 0.12, GLOW, still ? 0.5 : 3); a.g.put(m, 0, 0.12, 3.5, 0.3, 0.12, 0.2, team, 2); }
  }
  bomber(m, age, team) {
    const a = this.a, w = this.art, t = a.t; if (age < 7) {
      a.kit.put('planebody', m, OLIVE, 1, 0.8, 0.85, 0.95); a.kit.put('planenose', m, GLASS, 0.9, 0.8, 0.85, 0.96); w.wings(m, 0.2, 1.2, 7, 0.34, 2.3, OLIVE, 0.05, 'planestraight'); w.wings(m, 0.4, -5.4, 2.6, 0.14, 1.2, OLIVE, 0, 'planestraight'); for (const e of [-1, 1]) { a.kit.put('planefin', m, team, 1, 0.16, 1.7, 1.4, e * 2.6, 0.4, -5.2); for (const x of [2.5, 4.6]) { a.l.put(joint(N, m, e * x, 0.25, 2.2, Math.PI / 2), 0, 0, 0, 0.8, 1.6, 0.8, BELLY); w.disc(m, e * x, 0.25, 3.1, 1.05, t * 30 + x, 3); } a.l.put(m, e * 6.2, 0.62, 1.1, 1.2, 0.05, 1.2, team); } a.r.put(m, 0, 1.15, -1.4, 0.9, 0.6, 1, GLASS); for (const e of [-0.15, 0.15]) a.l.put(joint(N, m, e, 1.25, -2.2, Math.PI / 2), 0, 0, 0, 0.07, 1.2, 0.07, INK);
    } else { const col = age > 7 ? DUSK : INK; a.kit.put('planesky', m, col, 1.25, 0.8, 0.9, 0.7); w.wings(m, 0, 0.6, 7.6, 0.4, 4.2, col, 0.02); a.r.put(m, 0, 0.7, 2.2, 1.3, 0.36, 1, GLASS); for (const e of [-1, 1]) { a.r.put(m, e * 1.7, 0.45, 0.2, 0.9, 0.5, 2.2, col, 1.5); a.g.put(m, e * 1.7, 0.42, -2.3, 0.8, 0.14, 0.16, age > 7 ? GLOW : FIRE[1], 2); a.q.put(m, e * 4, 0.24, -0.6, 1.4, 0.03, 0.4, team); } if (age > 7) a.g.put(m, 0, -0.45, 0, 1.6, 0.05, 4, GLOW, 1.4); }
  }
}
