// Everything that moves: people, animals, traffic, clouds, fire, debris. All of it is little boxes,
// rebuilt every frame into a few instanced batches.
import * as THREE from 'three';
import { B } from '../world/blocks.js';
import { WL } from '../world/world.js';
import { blueprint } from '../sim/blueprints.js';
import { U, blockColor, actorMaterial } from './materials.js';
import { hash2, clamp } from '../core/noise.js';

class Batch {
  constructor(scene, cap, mat, shadow = true) { this.cap = cap; this.n = 0; this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, cap); this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage); this.mesh.frustumCulled = false; this.mesh.castShadow = shadow; this.mesh.receiveShadow = shadow; this.m = this.mesh.instanceMatrix.array; this.k = this.mesh.instanceColor.array; scene.add(this.mesh); }
  // Root at (x,y,z) turned by dir and scaled by s; pivot (px,py,pz); pitch about X; box centre offset (oy,oz) from the pivot.
  part(x, y, z, dir, s, px, py, pz, pitch, oy, oz, sx, sy, sz, col, mul = 1) {
    if (this.n >= this.cap) return; const i = this.n++ * 16, m = this.m, c = Math.cos(dir), q = Math.sin(dir), cp = Math.cos(pitch), sp = Math.sin(pitch), ly = py + cp * oy - sp * oz, lz = pz + sp * oy + cp * oz;
    sx *= s; sy *= s; sz *= s; m[i] = c * sx; m[i + 1] = 0; m[i + 2] = -q * sx; m[i + 3] = 0; m[i + 4] = q * sp * sy; m[i + 5] = cp * sy; m[i + 6] = c * sp * sy; m[i + 7] = 0; m[i + 8] = q * cp * sz; m[i + 9] = -sp * sz; m[i + 10] = c * cp * sz; m[i + 11] = 0;
    m[i + 12] = x + s * (c * px + q * lz); m[i + 13] = y + s * ly; m[i + 14] = z + s * (-q * px + c * lz); m[i + 15] = 1; const j = (i / 16) * 3; this.k[j] = col.r * mul; this.k[j + 1] = col.g * mul; this.k[j + 2] = col.b * mul;
  }
  box(x, y, z, sx, sy, sz, col, dir = 0, pitch = 0, mul = 1) { this.part(x, y, z, dir, 1, 0, 0, 0, pitch, 0, 0, sx, sy, sz, col, mul); }
  end() { this.mesh.count = this.n; this.mesh.instanceMatrix.clearUpdateRanges(); this.mesh.instanceMatrix.addUpdateRange(0, this.n * 16); this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor.clearUpdateRanges(); this.mesh.instanceColor.addUpdateRange(0, this.n * 3); this.mesh.instanceColor.needsUpdate = true; this.n = 0; }
}
const K = (h) => new THREE.Color(h), many = (...h) => h.map(K);
const SKIN = many(0xf2cda8, 0xe0ac7e, 0xc68a5c, 0x9c6540, 0x7a4b2e, 0x5a3622), HAIR = many(0x2a1d17, 0x4a2f1d, 0x7a4a24, 0xb8803c, 0xd9b36a, 0x9a3f22, 0x3a3a42), GREY = K(0xcfcfd2);
const CLOTH = [many(0x8a6239, 0x9c7448, 0x6f4d2e, 0xa98556), many(0xd8b27a, 0xb5653c, 0xe6d6b0, 0x7a8f5a, 0xc99040), many(0xf3eee0, 0xe9dcc4, 0xb8433a, 0x4f74a8, 0xf7f2e6), many(0x4f7a45, 0x9a3d33, 0x3f5f8f, 0x8a6a3a, 0x6f4a7a, 0xb08a4a), many(0x7a2f4f, 0x2f5f7a, 0xc9963a, 0x4a7a5a, 0xa8452f, 0x5a3f7f), many(0x3d4048, 0x5a4636, 0x6f3a34, 0x3f5560, 0x7a7468, 0x2f3a4f), many(0xd86a4a, 0x4a86b8, 0xe2b84a, 0x5a9a6f, 0xc9c4b8, 0x8a4a6a), many(0xf25f5c, 0x247ba0, 0xffe066, 0x70c1b3, 0x50514f, 0xf7a1c4, 0xffffff), many(0xf4f8fa, 0x9fe8ee, 0xd8ccff, 0xb8f5d0, 0xffffff, 0x7fd4e8)];
const LEGS = [K(0x6b4a2e), K(0xc99a68), K(0xe9dcc4), K(0x5a4632), K(0x4a3a4a), K(0x2f2f36), K(0x3a4a6a), K(0x34506f), K(0xdfe8ee)];
const W = K(0xffffff), INK = K(0x22252c), WOODC = K(0x7a5334), IRONC = K(0xb9c0c8), STRAW = K(0xdcb85f), FOODC = K(0xe8a33d), STONEC = K(0x9aa0a6), WATERC = K(0x6fc3e0), FIRE = many(0xff5a1c, 0xff8f2c, 0xffc84a, 0xffe9a0), SMOKE = many(0x8b8d92, 0xa8a9ad, 0x6d6f75), GLOW = K(0x7ff4ff), WARM = K(0xffd27a), RED = K(0xe5483d), CLOUD = K(0xffffff);

export class Actors {
  constructor(scene, game) {
    this.game = game; this.scene = scene; this.b = new Batch(scene, 9000, actorMaterial()); this.g = new Batch(scene, 3200, actorMaterial(true), false);
    const cm = new THREE.MeshLambertMaterial({ transparent: true, opacity: 0.9 }); this.cloudMat = cm; this.c = new Batch(scene, 1600, cm, false); this.c.mesh.renderOrder = 5;
    this.smooth = new WeakMap(); this.parts = []; this.critters = []; this.cars = []; this.birds = Array.from({ length: 16 }, (_, i) => ({ a: i * 0.7, r: 22 + (i % 5) * 7, h: 50 + (i % 4) * 5, s: 0.18 + (i % 3) * 0.05 })); this.t = 0; this.shake = 0; this.flash = 0; this.bolts = [];
    this.weather(scene);
  }
  weather(scene) {
    const n = 5200, g = new THREE.InstancedBufferGeometry(), box = new THREE.BoxGeometry(1, 1, 1); g.index = box.index; g.setAttribute('position', box.attributes.position); const r = new Float32Array(n * 4); for (let i = 0; i < r.length; i++) r[i] = Math.random(); g.setAttribute('aR', new THREE.InstancedBufferAttribute(r, 4)); g.instanceCount = n;
    this.rainU = { uTime: U.uTime, uCenter: U.uCenter, uRadius: U.uRadius, uWind: U.uWind, uAmt: { value: 0 }, uSnowy: { value: 0 }, uFall: { value: 0 }, uY: { value: 30 } };
    this.rain = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.rainU, vertexShader: `attribute vec4 aR; uniform vec2 uCenter; uniform float uRadius,uWind,uAmt,uSnowy,uFall,uY; varying float a; void main(){ float H=58.; float an=aR.x*6.283,rr=sqrt(aR.y)*uRadius*.99; float y=H*fract(aR.z-uFall*(uSnowy>.5?.11+.05*aR.w:1.25+.4*aR.w)); vec3 s=uSnowy>.5?vec3(.26):vec3(.055,2.1,.055); vec3 p=position*s; float lean=uWind*(uSnowy>.5?.9:.35); p.x+=(p.y+0.)*lean*.6; vec3 c=vec3(cos(an)*rr,y+uY-6.,sin(an)*rr); c.x+=(y-H*.5)*-lean*.5; if(uSnowy>.5){ c.x+=sin(uFall*2.+aR.w*30.)*1.2; c.z+=cos(uFall*1.7+aR.x*30.)*1.2; } if(length(c.xz)>uRadius) c.y=-900.; if(aR.w>uAmt) c.y=-900.; a=uSnowy>.5?.95:.34; gl_Position=projectionMatrix*viewMatrix*vec4(p+c+vec3(uCenter.x,0.,uCenter.y),1.); }`, fragmentShader: 'uniform float uSnowy; varying float a; void main(){ gl_FragColor=vec4(uSnowy>.5?vec3(.95,.97,1.):vec3(.72,.84,.95),a); }' })); this.rain.frustumCulled = false; this.rain.renderOrder = 4; scene.add(this.rain);
  }
  inside(x, z, m = 1) { return Math.hypot(x - U.uCenter.value.x, z - U.uCenter.value.y) < U.uRadius.value - m; }
  puff(x, y, z, n, col, o = {}) { for (let i = 0; i < n && this.parts.length < 1500; i++) this.parts.push({ x: x + (Math.random() - 0.5) * (o.spread ?? 1), y: y + Math.random() * (o.tall ?? 0.5), z: z + (Math.random() - 0.5) * (o.spread ?? 1), vx: (Math.random() - 0.5) * (o.v ?? 3) + (o.wx ?? 0), vy: (o.up ?? 3) * (0.5 + Math.random()), vz: (Math.random() - 0.5) * (o.v ?? 3), g: o.g ?? -12, s: (o.s ?? 0.3) * (0.6 + Math.random() * 0.8), grow: o.grow ?? 0, t: 0, life: (o.life ?? 1) * (0.7 + Math.random() * 0.6), col: Array.isArray(col) ? col[(Math.random() * col.length) | 0] : col, glow: o.glow, mul: o.mul ?? 1 }); }
  events(list, sound) {
    for (const e of list) {
      if (e.x !== undefined && !this.inside(e.x, e.z, -20)) continue;
      switch (e.t) {
        case 'place': this.puff(e.x + 0.5, e.y + 0.5, e.z + 0.5, 1, blockColor[e.id], { s: 0.2, life: 0.5 }); sound?.tick('place'); break;
        case 'debris': this.puff(e.x + 0.5, e.y + 0.5, e.z + 0.5, 2, blockColor[e.id], { s: 0.6, v: e.wind ? 14 : 5, up: e.wind ? 14 : 5, life: e.wind ? 2.2 : 1.2 }); sound?.tick('crack'); break;
        case 'dust': this.puff(e.x + 0.5, e.y + 1, e.z + 0.5, 4, STONEC, { s: 0.22 }); sound?.tick('dig'); break;
        case 'break': this.puff(e.x + 0.5, e.y + 0.5, e.z + 0.5, 7, blockColor[e.id], { s: 0.28, v: 4 }); sound?.tick('dig'); break;
        case 'fell': this.puff(e.x + 0.5, e.y + 6, e.z + 0.5, 26, e.type === 'pine' ? blockColor[B.PINE] : e.type === 'cherry' ? blockColor[B.BLOSSOM] : blockColor[B.LEAF], { s: 0.6, spread: 5, tall: 5, v: e.wind ? 16 : 3, up: e.wind ? 9 : 1, life: 1.4 }); sound?.tick('fell'); break;
        case 'splash': this.puff(e.x + 0.5, e.y, e.z + 0.5, 8, WATERC, { s: 0.25, up: 4, spread: 4 }); break;
        case 'soul': this.puff(e.x, e.y + 1, e.z, 8, WARM, { g: 1, up: 2, s: 0.18, life: 2.4, glow: 1, v: 0.6 }); break;
        case 'done': this.puff(e.x, e.y, e.z, 26, [WARM, W, STRAW], { spread: 9, tall: 5, up: 5, s: 0.22, life: 1.3 }); sound?.chime(); break;
        case 'tech': sound?.chime(2); break;
        case 'age': this.fireworks = 14; this.fwAt = e; sound?.fanfare(); break;
        case 'bolt': this.bolts.push({ ...e, t: 0, j: Array.from({ length: 15 }, () => (Math.random() - 0.5) * 5) }); this.flash = 1; this.puff(e.x, e.y + 1, e.z, 16, FIRE, { glow: 1, v: 9, up: 7, mul: 2 }); sound?.thunder(); break;
        case 'boom': this.flash = 1.2; this.shake = 1.4; this.puff(e.x, e.y + 1, e.z, 160, [...FIRE, INK, STONEC], { v: 26, up: 17, s: 0.8, life: 2, spread: 5 }); this.puff(e.x, e.y + 2, e.z, 50, SMOKE, { g: 2, up: 4, grow: 1.4, s: 1.4, life: 4, spread: 9 }); sound?.thunder(); break;
      }
    }
  }
  human(p, x, y, z, o) {
    const b = this.b, d = p.dir, kid = o.kid, s = kid ? 0.5 + 0.3 * clamp(o.age / 11, 0, 1) : p.sex === 'f' ? 0.95 : 1, a = o.era, P = CLOTH[a], shirt = P[p.tint % P.length], leg = LEGS[a], skin = SKIN[p.skin], hair = o.age > 62 ? GREY : HAIR[p.hair], t = this.t + p.phase, act = o.act;
    let sw = o.moving ? Math.sin(t * 9.5) * 0.75 : 0, al = -sw, ar = sw, bob = o.moving ? Math.abs(Math.sin(t * 9.5)) * 0.09 : 0, lean = 0;
    if (act === 'hammer') { ar = -1.2 + Math.sin(t * 9) * 0.75; al = -0.4; } else if (act === 'chop') { ar = al = -1.35 + Math.sin(t * 6) * 0.95; } else if (act === 'dig') { ar = al = -0.8 + Math.sin(t * 5.5) * 0.6; lean = 0.32; } else if (act === 'pour') { ar = al = -1.5 + Math.sin(t * 7) * 0.4; } else if (act === 'talk') { ar = -0.4 + Math.sin(t * 3.1) * 0.5; } else if (act === 'think') { ar = -2.1; } else if (act === 'mine') { ar = -1.1 + Math.sin(t * 16) * 0.7; }
    if (act === 'cheer' || p.cheer > 0) { ar = al = -2.7 + Math.sin(t * 10) * 0.35; bob += Math.abs(Math.sin(t * 7)) * 0.45; } if (p.carry || o.carry) ar = al = -1.25;
    y += bob; const robe = (p.sex === 'f' && a < 7) || a === 2 || (a === 0 && p.id % 3 === 0), Q = (px, py, pz, pitch, oy, oz, sx, sy, sz, c, m) => b.part(x, y, z, d, s, px, py, pz, pitch, oy, oz, sx, sy, sz, c, m);
    Q(-0.21, 0.82, 0, sw, -0.4, 0, 0.32, 0.84, 0.36, leg); Q(0.21, 0.82, 0, -sw, -0.4, 0, 0.32, 0.84, 0.36, leg);
    if (robe) Q(0, 0.85, 0, lean * 0.4, -0.18, 0, 0.92, 0.62, 0.58, shirt, 0.94);
    Q(0, 0.8, 0, lean, 0.46, 0, 0.84, 0.94, 0.48, shirt); Q(0, 0.8, 0, lean, 0.08, 0, 0.88, 0.14, 0.52, a >= 7 ? INK : WOODC);
    Q(-0.55, 1.66, 0, al, -0.36, 0, 0.26, 0.82, 0.3, a === 0 || a === 2 ? skin : shirt, 0.9); Q(0.55, 1.66, 0, ar, -0.36, 0, 0.26, 0.82, 0.3, a === 0 || a === 2 ? skin : shirt, 0.9);
    const hz = lean * 0.9; Q(0, 1.74, hz, 0, 0.38, 0, 0.74, 0.72, 0.7, skin); Q(0, 1.74, hz, 0, 0.72, -0.04, 0.8, 0.2, 0.78, hair); Q(0, 1.74, hz, 0, p.sex === 'f' ? 0.28 : 0.46, -0.33, 0.8, p.sex === 'f' ? 0.86 : 0.46, 0.16, hair);
    Q(-0.18, 1.74, hz, 0, 0.36, 0.355, 0.1, 0.15, 0.03, INK); Q(0.18, 1.74, hz, 0, 0.36, 0.355, 0.1, 0.15, 0.03, INK); if (p.sex === 'm' && p.id % 3 === 0 && !kid) Q(0, 1.74, hz, 0, 0.1, 0.33, 0.6, 0.24, 0.12, hair);
    if (!kid) { // hats tell the job and the century
      if (p.job === 'food' && a < 6) { Q(0, 2.5, hz, 0, 0, 0, 1.25, 0.1, 1.25, STRAW); Q(0, 2.6, hz, 0, 0, 0, 0.7, 0.2, 0.7, STRAW, 0.92); } else if (p.job === 'build' && a >= 5) Q(0, 2.54, hz, 0, 0, 0.04, 0.86, 0.26, 0.9, K_YEL); else if (p.job === 'learn' && a >= 3 && a < 7) { Q(0, 2.52, hz, 0, 0, 0, 0.98, 0.08, 0.98, INK); Q(0, 2.44, hz, 0, 0, 0, 0.78, 0.12, 0.78, INK); } else if (p.job === 'guard') Q(0, 2.5, hz, 0, 0, 0, 0.84, 0.3, 0.84, a < 5 ? IRONC : RED); else if (a === 5 && p.sex === 'm') { Q(0, 2.5, hz, 0, 0, 0, 1.0, 0.08, 1.0, INK); Q(0, 2.74, hz, 0, 0, 0, 0.66, 0.42, 0.66, INK); }
    }
    if (act === 'hammer' || act === 'chop' || act === 'dig' || act === 'mine') { Q(0.55, 1.66, 0, ar, -0.8, 0.4, 0.1, 0.1, 1.1, WOODC); Q(0.55, 1.66, 0, ar, -0.72, 0.9, act === 'hammer' ? 0.22 : 0.12, 0.5, 0.24, a === 0 ? STONEC : IRONC); }
    if (act === 'pour') Q(0, 1.66, 0, ar, -0.85, 0.1, 0.5, 0.42, 0.5, WATERC);
    const c = p.carry?.k; if (c) { if (c === 'wood') for (let i = 0; i < 3; i++) Q((i - 1) * 0.27, 1.32 + (i === 1 ? 0.25 : 0), 0.62, 0, 0, 0, 0.25, 0.25, 1.4, WOODC, 0.9 + i * 0.1); else Q(0, 1.4, 0.62, 0, 0, 0, 0.72, 0.6, 0.6, c === 'stone' ? STONEC : FOODC); }
    if (act === 'think' && Math.sin(t * 1.5) > 0.2) this.g.box(x, y + 3.6 * s, z, 0.28, 0.28, 0.28, WARM, t, 0, 1.2);
  }
  update(dt, view) {
    const G = this.game, w = G.weather, t = (this.t += dt), sp = Math.max(1, view.speed), k = 1 - Math.exp(-dt * 11 * sp), cx = U.uCenter.value.x, cz = U.uCenter.value.y, R = U.uRadius.value, b = this.b, g = this.g, night = U.uNight.value;
    this.flash = Math.max(0, this.flash - dt * 3.2); this.shake = Math.max(w.quake * 0.8, this.shake - dt * 1.2); this.picks = [];
    for (const v of G.villages) {
      if (Math.hypot(v.x - cx, v.z - cz) > R + 170) continue;
      for (const p of v.people) {
        if (p.hidden) continue; let q = this.smooth.get(p); if (!q) this.smooth.set(p, (q = { x: p.x, y: p.y, z: p.z, dir: p.dir })); q.x += (p.x - q.x) * k; q.y += (p.y - q.y) * k; q.z += (p.z - q.z) * k; let dd = p.dir - q.dir; dd = Math.atan2(Math.sin(dd), Math.cos(dd)); q.dir += dd * k; if (!this.inside(q.x, q.z)) continue;
        this.human({ ...p, dir: q.dir, cheer: p.cheer }, q.x, q.y, q.z, { era: v.age, age: v.ageOf(p), kid: v.isChild(p), moving: p.moving, act: p.act }); this.picks.push({ p, v, x: q.x, y: q.y, z: q.z });
        if (night > 0.6 && v.age < 6 && p.moving && p.id % 3 === 0) g.box(q.x + 0.5, q.y + 1.8, q.z, 0.25, 0.35, 0.25, FIRE[2], 0, 0, 1.6);
        if (view.selected === p) { const h = q.y + 4 + Math.sin(t * 4) * 0.2; g.box(q.x, h, q.z, 0.5, 0.5, 0.5, WARM, t * 2, 0, 1.4); }
      }
      for (const B1 of v.buildings) {
        const mx = B1.x + B1.w / 2, mz = B1.z + B1.d / 2; if (!this.inside(mx, mz, -4)) continue; const bp = blueprint(B1.role, B1.age, B1.seed, B1.rot);
        if (B1.done && !B1.fire && bp.smoke.length && Math.random() < dt * (B1.role === 'home' ? 1.2 + night : 4)) { const s = bp.smoke[(Math.random() * bp.smoke.length) | 0]; this.puff(B1.x + s[0] + 0.5, B1.y + 1 + s[1], B1.z + s[2] + 0.5, 1, SMOKE, { g: 0.5, up: 1.7, v: 0.4, wx: 0.5 + w.wind * 5, s: B1.role === 'home' ? 0.4 : 0.95, grow: 0.5, life: 3.2 }); }
        if (bp.spin && B1.done) { const s = bp.spin, X = B1.x + s.x + 0.5, Y = B1.y + 1 + s.y, Z = B1.z + s.z + 0.5, dir = B1.rot * Math.PI / 2, a0 = t * (0.5 + w.wind * 2.5); for (let n = 0; n < s.n; n++) { const a = a0 + n * 6.283 / s.n; for (let i = 1; i <= s.r; i++) { const h = Math.cos(a) * i, l = Math.sin(a) * i; b.part(X, Y, Z, dir, 1, l, h, 0.6, 0, 0, 0, s.n === 4 ? 1.15 : 0.62 - i * 0.03, s.n === 4 ? 1.15 : 1.05, 0.2, s.n === 4 && i % 2 ? WOODC : blockColor[s.id]); } } }
        if (bp.glow && B1.done) { const s = bp.glow, X = B1.x + s.x + 0.5, Y = B1.y + 1 + s.y, Z = B1.z + s.z + 0.5; for (let i = 0; i < 26; i++) { const a = i * 2.4 + t * 0.8, h = Math.sin(i * 1.7 + t) * s.r, r = Math.sqrt(Math.max(0, s.r * s.r - h * h)); g.box(X + Math.cos(a) * r, Y + h, Z + Math.sin(a) * r, 0.4, 0.4, 0.4, GLOW, a, 0, 1.5); } }
        if (!B1.done && B1.ops && B1.oi < B1.ops.length && B1.age < 7) { const h = Math.max(2, (B1.ops[B1.oi]?.[1] ?? B1.y) - B1.y + 1); for (const [X, Z] of [[-0.3, -0.3], [B1.w + 0.3, -0.3], [-0.3, B1.d + 0.3], [B1.w + 0.3, B1.d + 0.3]]) b.box(B1.x + X, B1.y + 1 + h / 2, B1.z + Z, 0.22, h, 0.22, WOODC); }
      }
      if (v.age < 2 && this.inside(v.x, v.z) && Math.random() < dt * 26) { this.puff(v.x + 0.5, v.y + 1.8, v.z + 0.5, 1, FIRE, { g: 2, up: 2.4, v: 0.7, s: 0.4, life: 0.6, glow: 1, mul: 1.5 }); if (Math.random() < 0.18) this.puff(v.x + 0.5, v.y + 4, v.z + 0.5, 1, SMOKE, { g: 0.4, up: 1.8, v: 0.4, wx: 0.6 + w.wind * 4, s: 0.45, grow: 0.5, life: 3.4 }); }
    }
    if (view.player) { const p = view.player; this.human(p, p.x, p.y, p.z, { era: G.home.age, age: 25, moving: p.moving, act: p.act }); g.box(p.x, p.y + 3.5 + Math.sin(t * 3) * 0.1, p.z, 0.22, 0.22, 0.22, WARM, t * 2, 0, 1.3); }
    for (const f of G.fires) if (this.inside(f.x, f.z)) { const n = f.b ? 5 : 2; if (Math.random() < dt * 34) this.puff(f.x + 0.5, f.y + 1 + Math.random() * 5, f.z + 0.5, n, FIRE, { g: 5, up: 3.5, v: 1.2, wx: w.wind * 4, spread: f.b ? 7 : 3.5, s: 0.65, life: 0.7, glow: 1, mul: 1.7 }); if (Math.random() < dt * 9) this.puff(f.x + 0.5, f.y + 8, f.z + 0.5, 1, [INK, SMOKE[2]], { g: 1, up: 3, v: 1, wx: 1 + w.wind * 6, s: 1, grow: 0.9, life: 3.5, spread: 4 }); }
    this.critter(dt * Math.min(sp, 2), cx, cz, R); this.traffic(dt * Math.min(sp, 2.5)); this.sky(dt, cx, cz, R, w, night, view);
    for (const d of G.disasters) {
      if (d.type === 'hurricane') { const gy = G.world.groundAt(Math.round(d.px), Math.round(d.pz)); for (let i = 0; i < 330; i++) { const h = (i / 330) ** 0.8, y = gy + h * 44, r = 1.6 + h * h * 15 + Math.sin(i * 7.3) * 1.2, a = i * 2.399 + t * (9 - h * 4.5), ox = Math.sin(t * 1.3 + h * 4) * h * 4; const X = d.px + ox + Math.cos(a) * r, Z = d.pz + Math.sin(a) * r; if (this.inside(X, Z)) b.box(X, y, Z, 0.5 + h * 1.3, 0.4 + h, 0.5 + h * 1.3, SMOKE[i % 3], a, 0, 0.55 + h * 0.4); } if (Math.random() < dt * 30) this.puff(d.px, gy + 1, d.pz, 3, [blockColor[B.DIRT], blockColor[B.LEAF]], { v: 18, up: 9, s: 0.45, spread: 7 }); }
      if (d.type === 'meteor' && d.t < 3) { const q = 1 - d.t / 3, y = G.world.groundAt(Math.round(d.x), Math.round(d.z)), X = d.x + q * 70, Y = y + q * 110, Z = d.z - q * 40; g.box(X, Y, Z, 3, 3, 3, FIRE[1], t * 5, t * 4, 2); b.box(X, Y, Z, 3.2, 2, 3.2, INK, t * 5, t * 4); this.puff(X, Y, Z, 4, FIRE, { g: 0, up: 1, v: 2, s: 1.3, life: 0.9, glow: 1, mul: 1.7 }); }
    }
    for (const o of this.bolts) { o.t += dt; let x = o.x, z = o.z, y = o.y; for (let i = 0; i < 15; i++) { const nx = o.x + o.j[i] * (i / 6), nz = o.z + o.j[(i + 5) % 15] * (i / 6), ny = o.y + i * 4.4; const m = Math.hypot(nx - x, ny - y, nz - z), dir = Math.atan2(nx - x, nz - z), pit = Math.acos(clamp((ny - y) / (m || 1), -1, 1)); if (m > 0.1) g.box((x + nx) / 2, (y + ny) / 2, (z + nz) / 2, 0.45, m + 0.3, 0.45, W, dir, pit, 3.5); x = nx; y = ny; z = nz; } } this.bolts = this.bolts.filter((o) => o.t < 0.2);
    if (this.fireworks > 0) { this.fireworks -= dt; if (Math.random() < dt * 3.2) { const e = this.fwAt, c = [FIRE[2], GLOW, K(0xff7fb0), K(0x9dff8a), WARM]; this.puff(e.x + (Math.random() - 0.5) * 46, e.y + 26 + Math.random() * 16, e.z + (Math.random() - 0.5) * 46, 46, c[(Math.random() * 5) | 0], { v: 20, up: 7, g: -9, s: 0.42, life: 1.5, glow: 1, mul: 2 }); } }
    this.particles(dt); this.rainU.uAmt.value = w.rain; this.rain.visible = w.rain > 0.02; this.rainU.uSnowy.value = G.season === 3 || w.cold > 0.5 ? 1 : 0; this.rainU.uFall.value = t; this.rainU.uY.value = view.y;
    b.end(); g.end(); this.c.end();
  }
  particles(dt) {
    const W0 = this.game.world; this.parts = this.parts.filter((p) => (p.t += dt) < p.life);
    for (const p of this.parts) { p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.g < -5) { const gy = W0.groundAt(Math.floor(p.x), Math.floor(p.z)) + 1.1; if (p.y < gy && p.vy < 0) { p.y = gy; p.vy *= -0.3; p.vx *= 0.6; p.vz *= 0.6; } } const q = p.t / p.life, s = (p.s + p.grow * p.t) * (q > 0.6 ? (1 - q) / 0.4 : 1); if (s > 0.02 && this.inside(p.x, p.z, 0)) (p.glow ? this.g : this.b).box(p.x, p.y, p.z, s, s, s, p.col, p.t * 3, 0, p.mul); }
  }
  critter(dt, cx, cz, R) {
    const G = this.game, W0 = G.world, b = this.b, t = this.t;
    this.critters = this.critters.filter((c) => Math.hypot(c.x - cx, c.z - cz) < R + 6);
    for (let i = 0; i < 2 && this.critters.length < 34; i++) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * R * 0.95, x = Math.floor(cx + Math.cos(a) * r), z = Math.floor(cz + Math.sin(a) * r); if (!W0.peek(x >> 5, z >> 5)?.mesh || W0.occAt(x, z) || W0.isWater(x, z) || W0.groundAt(x, z) > 60) continue; let near = false; for (const v of G.villages) if (Math.hypot(v.x - x, v.z - z) < 30) near = true; this.critters.push({ k: near ? (Math.random() < 0.5 ? 'hen' : 'sheep') : ['deer', 'deer', 'rabbit', 'sheep', 'fox'][(Math.random() * 5) | 0], x: x + 0.5, z: z + 0.5, y: W0.groundAt(x, z) + 1, dir: Math.random() * 6, w: Math.random() * 4, go: false, ph: Math.random() * 6 }); }
    for (const c of this.critters) {
      if ((c.w -= dt) < 0) { c.go = !c.go; c.w = c.go ? 1 + Math.random() * 2.5 : 2 + Math.random() * 5; if (c.go) c.dir += (Math.random() - 0.5) * 3; }
      if (c.go) { const s = (c.k === 'deer' ? 3.2 : c.k === 'rabbit' ? 3.6 : 1.7) * dt, nx = c.x + Math.sin(c.dir) * s, nz = c.z + Math.cos(c.dir) * s, X = Math.floor(nx), Z = Math.floor(nz); if (W0.occAt(X, Z) === 1 || W0.isWater(X, Z) || Math.abs(W0.groundAt(X, Z) + 1 - c.y) > 1.6) c.dir += 1.7; else { c.x = nx; c.z = nz; } }
      const gy = W0.groundAt(Math.floor(c.x), Math.floor(c.z)) + 1; c.y += (gy - c.y) * Math.min(1, dt * 9); if (!this.inside(c.x, c.z)) continue; const hop = c.go ? Math.abs(Math.sin(t * (c.k === 'rabbit' ? 9 : 7) + c.ph)) : 0, sw = c.go ? Math.sin(t * 10 + c.ph) * 0.6 : 0, eat = !c.go && Math.sin(t * 0.7 + c.ph) > 0.2 ? 0.55 : 0, Q = (s, px, py, pz, pit, oy, oz, sx, sy, sz, col, m) => b.part(c.x, c.y + (c.k === 'rabbit' ? hop * 0.5 : 0), c.z, c.dir, s, px, py, pz, pit, oy, oz, sx, sy, sz, col, m);
      const legs = (s, h, w, l, th, col) => { for (const [a, e, q] of [[-w, l, 1], [w, l, -1], [-w, -l, -1], [w, -l, 1]]) Q(s, a, h, e, sw * q, -h / 2, 0, th, h, th, col); };
      if (c.k === 'sheep') { legs(1, 0.6, 0.3, 0.42, 0.2, INK); Q(1, 0, 0.98, 0, 0, 0, 0, 0.98, 0.86, 1.36, W, 0.93); Q(1, 0, 1.2, 0.75, eat, 0, 0.15, 0.5, 0.5, 0.52, INK); }
      else if (c.k === 'deer') { legs(1, 1.05, 0.25, 0.5, 0.18, DEER); Q(1, 0, 1.4, 0, 0, 0, 0, 0.7, 0.72, 1.5, DEER); Q(1, 0, 1.6, 0.6, eat * 2, 0.45, 0.15, 0.32, 1, 0.34, DEER); Q(1, 0, 1.6, 0.6, eat * 2, 0.98, 0.35, 0.4, 0.4, 0.62, DEER, 1.1); Q(1, -0.2, 1.6, 0.6, eat * 2, 1.4, 0.1, 0.08, 0.6, 0.08, WOODC); Q(1, 0.2, 1.6, 0.6, eat * 2, 1.4, 0.1, 0.08, 0.6, 0.08, WOODC); Q(1, 0, 1.55, -0.8, 0, 0, 0, 0.24, 0.3, 0.14, W); }
      else if (c.k === 'hen') { Q(1, 0, 0.45, 0, 0, 0, 0, 0.44, 0.44, 0.6, c.ph > 3 ? W : DEER); Q(1, 0, 0.7, 0.26, eat * 1.6, 0.1, 0.05, 0.26, 0.34, 0.26, c.ph > 3 ? W : DEER); Q(1, 0, 0.7, 0.26, eat * 1.6, 0.31, 0.05, 0.08, 0.12, 0.2, RED); Q(1, 0, 0.7, 0.26, eat * 1.6, 0.1, 0.23, 0.1, 0.08, 0.14, STRAW); }
      else if (c.k === 'rabbit') { Q(1, 0, 0.32, 0, 0, 0, 0, 0.4, 0.42, 0.6, STONEC, 1.1); Q(1, 0, 0.6, 0.32, 0, 0, 0, 0.34, 0.34, 0.34, STONEC, 1.15); Q(1, -0.09, 0.9, 0.28, -0.2, 0, 0, 0.1, 0.4, 0.08, STONEC); Q(1, 0.09, 0.9, 0.28, -0.2, 0, 0, 0.1, 0.4, 0.08, STONEC); }
      else { legs(1, 0.45, 0.18, 0.35, 0.14, INK); Q(1, 0, 0.66, 0, 0, 0, 0, 0.48, 0.46, 1.1, FOX); Q(1, 0, 0.9, 0.62, 0, 0, 0, 0.42, 0.4, 0.44, FOX); Q(1, 0, 0.82, 0.9, 0, 0, 0, 0.18, 0.16, 0.24, W); Q(1, 0, 0.7, -0.75, -0.4, 0, 0, 0.26, 0.26, 0.8, FOX, 1.1); }
    }
  }
  traffic(dt) {
    const G = this.game, b = this.b, g = this.g; for (const v of G.villages) {
      const want = v.age < 1 || v.roads.length < 30 || !this.inside(v.x, v.z, -60) ? 0 : v.age < 6 ? 2 + (v.pop > 40 ? 2 : 0) : Math.min(13, 4 + (v.pop / 12 | 0)), mine = this.cars.filter((c) => c.v === v);
      if (mine.length < want) { if (v._rn !== v.roads.length) { v._rn = v.roads.length; this.maps ??= new Map(); this.maps.set(v.id, new Set(v.roads.map((r) => r[0] + ',' + r[1]))); } const r = v.roads[(Math.random() * v.roads.length) | 0]; this.cars.push({ v, x: r[0] + 0.5, z: r[1] + 0.5, tx: r[0], tz: r[1], dx: 1, dz: 0, y: G.world.groundAt(r[0], r[1]) + 1, dir: 0, c: (Math.random() * 8) | 0, id: Math.random() }); } else if (mine.length > want) this.cars.splice(this.cars.indexOf(mine[0]), 1);
    }
    for (const c of this.cars) {
      const v = c.v, S = this.maps?.get(v.id); if (!S) continue; const sp = [1.8, 1.8, 2, 2.2, 2.4, 2.8, 6, 7, 10][v.age] * dt, dx = c.tx + 0.5 - c.x, dz = c.tz + 0.5 - c.z, d = Math.hypot(dx, dz);
      if (d < sp) { c.x = c.tx + 0.5; c.z = c.tz + 0.5; const o = [[c.dx, c.dz], [c.dz, c.dx], [-c.dz, -c.dx], [-c.dx, -c.dz]]; if (Math.random() < 0.12) o.unshift(o.splice(1 + (Math.random() < 0.5 ? 1 : 0), 1)[0]); for (const [a, e] of o) if (S.has(c.tx + a + ',' + (c.tz + e))) { c.dx = a; c.dz = e; c.tx += a; c.tz += e; break; } } else { c.x += dx / d * sp; c.z += dz / d * sp; }
      const gy = G.world.groundAt(Math.floor(c.x), Math.floor(c.z)) + 1; c.y += (gy - c.y) * Math.min(1, dt * 8); let q = Math.atan2(c.dx, c.dz) - c.dir; q = Math.atan2(Math.sin(q), Math.cos(q)); c.dir += q * Math.min(1, dt * 7); if (!this.inside(c.x, c.z, 2)) continue;
      const col = CLOTH[7][c.c % 7], P = (px, py, pz, sx, sy, sz, k, m) => b.part(c.x, c.y, c.z, c.dir, 1, px, py, pz, 0, 0, 0, sx, sy, sz, k, m), L = (px, py, pz, s, k, m) => g.part(c.x, c.y, c.z, c.dir, 1, px, py, pz, 0, 0, 0, s, s, 0.08, k, m), n = U.uNight.value;
      if (v.age < 6) { for (const [x, z] of [[-0.75, -1.3], [0.75, -1.3], [-0.75, 0.1], [0.75, 0.1]]) P(x, 0.5, z, 0.18, 0.95, 0.95, WOODC, 0.7); P(0, 0.95, -0.6, 1.3, 0.2, 2.4, WOODC); if (v.age === 5) { P(0, 1.7, -0.6, 1.2, 1.3, 1.7, INK, 1.4); } else for (let i = 0; i < 4; i++) P((i % 2) * 0.55 - 0.28, 1.35, -1.1 + (i >> 1) * 0.8, 0.5, 0.55, 0.6, i % 3 ? STRAW : FOODC); const s = Math.sin(this.t * 7 + c.id * 9) * 0.5; for (const [x, z, k] of [[-0.25, 1.6, 1], [0.25, 1.6, -1], [-0.25, 2.7, -1], [0.25, 2.7, 1]]) b.part(c.x, c.y, c.z, c.dir, 1, x, 0.8, z, s * k, -0.4, 0, 0.2, 0.85, 0.22, DEER, 0.7); P(0, 1.2, 2.15, 0.78, 0.8, 1.6, DEER, 0.8); P(0, 1.85, 3.0, 0.42, 0.95, 0.5, DEER, 0.8); P(0, 2.15, 3.3, 0.38, 0.4, 0.8, DEER, 0.75); }
      else if (v.age < 8) { for (const [x, z] of [[-0.8, -1], [0.8, -1], [-0.8, 1], [0.8, 1]]) P(x, 0.34, z, 0.28, 0.62, 0.62, INK); const bus = c.id < 0.2; P(0, 0.8, 0, 1.7, 0.62, bus ? 4.4 : 3.3, col); P(0, bus ? 1.7 : 1.4, bus ? 0 : -0.25, 1.5, bus ? 1.3 : 0.68, bus ? 4.2 : 1.8, blockColor[B.GLASSD]); P(0, bus ? 2.4 : 1.8, bus ? 0 : -0.25, 1.52, 0.12, bus ? 4.3 : 1.7, col); if (n > 0.3) { const z = bus ? 2.24 : 1.7; L(-0.55, 0.85, z, 0.3, WARM, 2.4); L(0.55, 0.85, z, 0.3, WARM, 2.4); L(-0.55, 0.85, -z, 0.24, RED, 1.8); L(0.55, 0.85, -z, 0.24, RED, 1.8); } }
      else { const h = 0.9 + Math.sin(this.t * 2 + c.id * 9) * 0.12; P(0, h, 0, 1.6, 0.6, 3, W); P(0, h + 0.5, 0.1, 1.25, 0.55, 1.8, blockColor[B.GLASS]); g.part(c.x, c.y, c.z, c.dir, 1, 0, h - 0.4, 0, 0, 0, 0, 1.1, 0.1, 2.3, GLOW, 1.5); }
    }
    for (const v of G.villages) if (v.age >= 8 && this.inside(v.x, v.z)) for (let i = 0; i < 12; i++) { const a = this.t * (0.12 + (i % 4) * 0.05) * (i % 2 ? 1 : -1) + i * 1.9, r = 14 + (i % 6) * 6, x = v.x + Math.cos(a) * r, z = v.z + Math.sin(a) * r, y = v.y + 30 + (i % 5) * 5; if (!this.inside(x, z)) continue; b.box(x, y, z, 1.5, 0.45, 2.5, W, -a + (i % 2 ? 0 : Math.PI)); g.box(x, y - 0.3, z, 0.9, 0.14, 1.8, GLOW, -a, 0, 1.7); }
  }
  sky(dt, cx, cz, R, w, night, view) {
    const t = this.t, G = this.game, b = this.b, g = this.g, warm = night < 0.5;
    if (w.rain < 0.3 && night < 0.6) for (const q of this.birds) { const a = q.a + t * q.s, x = cx + Math.cos(a) * q.r + Math.sin(t * 0.05) * R * 0.4, z = cz + Math.sin(a) * q.r, y = q.h + Math.sin(t + q.a) * 1.5, f = Math.sin(t * 9 + q.a * 5) * 0.55; if (!this.inside(x, z)) continue; const d = -a; b.box(x, y, z, 0.22, 0.2, 0.7, INK, d); for (const s of [-1, 1]) b.part(x, y, z, d, 1, s * 0.42, f * 0.32, 0, 0, 0, 0, 0.72, 0.07, 0.34, W); }
    if (G.season < 2 && night < 0.4 && w.rain < 0.2) for (let i = 0; i < 26; i++) { const x = cx + (hash2(i, 1, 3) - 0.5) * R * 1.4 + Math.sin(t * 0.7 + i) * 3, z = cz + (hash2(i, 2, 3) - 0.5) * R * 1.4 + Math.cos(t * 0.6 + i * 2) * 3; if (!this.inside(x, z)) continue; const y = G.world.groundAt(Math.floor(x), Math.floor(z)) + 2.4 + Math.sin(t * 2 + i) * 0.6, f = Math.abs(Math.sin(t * 12 + i)) * 0.25 + 0.06; for (const s of [-1, 1]) b.box(x + s * f * 0.6, y, z, f, 0.22, 0.24, CLOTH[7][i % 6]); }
    if (night > 0.5 && G.season < 3 && w.rain < 0.2) for (let i = 0; i < 90; i++) { const x = cx + (hash2(i, 4, 9) - 0.5) * R * 1.7 + Math.sin(t * 0.4 + i) * 2, z = cz + (hash2(i, 5, 9) - 0.5) * R * 1.7 + Math.cos(t * 0.5 + i) * 2, s = Math.max(0, Math.sin(t * 1.6 + i * 2.1)); if (s < 0.2 || !this.inside(x, z)) continue; g.box(x, G.world.groundAt(Math.floor(x), Math.floor(z)) + 2.2 + Math.sin(t * 0.8 + i), z, 0.17, 0.17, 0.17, FIREFLY, 0, 0, s * 1.8); }
    const fall = G.season === 2 ? [0xd9742a, 0xc23b22, 0xe0a030].map(K) : G.season === 0 ? [blockColor[B.BLOSSOM]] : null; if (fall && Math.random() < dt * (12 + w.wind * 50)) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * R * 0.9; this.puff(cx + Math.cos(a) * r, view.y + 14 + Math.random() * 6, cz + Math.sin(a) * r, 1, fall, { g: -0.7, up: -0.6, v: 1.5, wx: 1 + w.wind * 12, s: 0.24, life: 6 }); }
    const far = clamp((view.dist - 70) / 60, 0, 1); this.cloudMat.opacity = 0.35 + 0.5 * far; const n = Math.round(6 + w.cloud * 26), dark = 1 - clamp(w.cloud - 0.35, 0, 1) * 0.62, cy = view.y + 58; if (far > 0.02 || w.cloud > 0.5)
      for (let i = 0; i < n; i++) { const sx = ((hash2(i, 7, 1) * 2 + t * (0.006 + w.wind * 0.05)) % 2) - 1, x = cx + sx * R * 1.05, z = cz + (hash2(i, 8, 1) * 2 - 1) * R * 0.98, e = clamp((R - Math.hypot(x - cx, z - cz)) / 14, 0, 1); if (e <= 0) continue; const s = (3.5 + hash2(i, 9, 1) * 4.5) * e * (0.35 + 0.65 * Math.max(far, w.cloud - 0.3)); for (let j = 0; j < 9; j++) { const a = hash2(i, j, 21), q = hash2(i, j, 22), h = hash2(i, j, 23); this.c.box(x + (a - 0.5) * s * 3.2, cy + i % 4 * 2 + h * s * 0.5, z + (q - 0.5) * s * 1.9, s * (0.6 + h * 0.6), s * 0.42, s * (0.5 + a * 0.5), CLOUD, 0, 0, dark * (0.93 + h * 0.1)); } }
  }
}
const DEER = K(0xa8703f), FOX = K(0xd9682a), K_YEL = K(0xf5c22e), FIREFLY = K(0xd8ff7a);
