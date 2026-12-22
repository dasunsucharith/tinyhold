// Everything that moves: people, animals, traffic, clouds, fire, debris. All of it is little boxes,
// rebuilt every frame into a few instanced batches.
import * as THREE from 'three';
import { B } from '../world/blocks.js';
import { WL } from '../world/world.js';
import { surfaceY } from '../world/surface.js';
import { drawPerson, CLOTH } from './people.js';
import { softBox, cone, mat, root, joint } from './rig.js';
import { U, blockColor, actorMaterial } from './materials.js';
import { hash2, clamp } from '../core/noise.js';
import { Wildlife } from './animals.js';

class Batch {
  constructor(scene, cap, mat, shadow = true, geo = new THREE.BoxGeometry(1, 1, 1)) { this.cap = cap; this.n = 0; this.mesh = new THREE.InstancedMesh(geo, mat, cap); this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage); this.mesh.frustumCulled = false; this.mesh.castShadow = shadow; this.mesh.receiveShadow = shadow; this.m = this.mesh.instanceMatrix.array; this.k = this.mesh.instanceColor.array; scene.add(this.mesh); }
  // Root at (x,y,z) turned by dir and scaled by s; pivot (px,py,pz); pitch about X; box centre offset (oy,oz) from the pivot.
  part(x, y, z, dir, s, px, py, pz, pitch, oy, oz, sx, sy, sz, col, mul = 1) {
    if (this.n >= this.cap) return; const i = this.n++ * 16, m = this.m, c = Math.cos(dir), q = Math.sin(dir), cp = Math.cos(pitch), sp = Math.sin(pitch), ly = py + cp * oy - sp * oz, lz = pz + sp * oy + cp * oz;
    sx *= s; sy *= s; sz *= s; m[i] = c * sx; m[i + 1] = 0; m[i + 2] = -q * sx; m[i + 3] = 0; m[i + 4] = q * sp * sy; m[i + 5] = cp * sy; m[i + 6] = c * sp * sy; m[i + 7] = 0; m[i + 8] = q * cp * sz; m[i + 9] = -sp * sz; m[i + 10] = c * cp * sz; m[i + 11] = 0;
    m[i + 12] = x + s * (c * px + q * lz); m[i + 13] = y + s * ly; m[i + 14] = z + s * (-q * px + c * lz); m[i + 15] = 1; const j = (i / 16) * 3; this.k[j] = col.r * mul; this.k[j + 1] = col.g * mul; this.k[j + 2] = col.b * mul;
  }
  box(x, y, z, sx, sy, sz, col, dir = 0, pitch = 0, mul = 1) { this.part(x, y, z, dir, 1, 0, 0, 0, pitch, 0, 0, sx, sy, sz, col, mul); }
  // One part of a jointed body: matrix, centre, size.
  put(j, ox, oy, oz, sx, sy, sz, col, mul = 1) {
    if (this.n >= this.cap) return; const i = this.n++ * 16, m = this.m; m[i] = j[0] * sx; m[i + 1] = j[4] * sx; m[i + 2] = j[8] * sx; m[i + 3] = 0; m[i + 4] = j[1] * sy; m[i + 5] = j[5] * sy; m[i + 6] = j[9] * sy; m[i + 7] = 0; m[i + 8] = j[2] * sz; m[i + 9] = j[6] * sz; m[i + 10] = j[10] * sz; m[i + 11] = 0;
    m[i + 12] = j[0] * ox + j[1] * oy + j[2] * oz + j[3]; m[i + 13] = j[4] * ox + j[5] * oy + j[6] * oz + j[7]; m[i + 14] = j[8] * ox + j[9] * oy + j[10] * oz + j[11]; m[i + 15] = 1; const k = (i / 16) * 3; this.k[k] = col.r * mul; this.k[k + 1] = col.g * mul; this.k[k + 2] = col.b * mul;
  }
  end() { this.mesh.count = this.n; this.mesh.instanceMatrix.clearUpdateRanges(); this.mesh.instanceMatrix.addUpdateRange(0, this.n * 16); this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor.clearUpdateRanges(); this.mesh.instanceColor.addUpdateRange(0, this.n * 3); this.mesh.instanceColor.needsUpdate = true; this.n = 0; }
}
const K = (h) => new THREE.Color(h), many = (...h) => h.map(K);
const W = K(0xffffff), INK = K(0x22252c), WOODC = K(0x7a5334), IRONC = K(0xb9c0c8), STRAW = K(0xdcb85f), FOODC = K(0xe8a33d), STONEC = K(0x9aa0a6), WATERC = K(0x6fc3e0), FIRE = many(0xff5a1c, 0xff8f2c, 0xffc84a, 0xffe9a0), SMOKE = many(0x8b8d92, 0xa8a9ad, 0x6d6f75), GLOW = K(0x7ff4ff), WARM = K(0xffd27a), RED = K(0xe5483d), CLOUD = K(0xffffff);

export class Actors {
  constructor(scene, game) {
    this.game = game; this.scene = scene; this.b = new Batch(scene, 9000, actorMaterial()); this.g = new Batch(scene, 3200, actorMaterial(true), false, softBox(2.4, 2)); const flesh = new THREE.MeshLambertMaterial({ vertexColors: true }); this.r = new Batch(scene, 16000, flesh, true, softBox(2.7, 3)); this.k = new Batch(scene, 2500, flesh, true, cone(0.6)); this.feet = new Map();
    const cm = new THREE.MeshLambertMaterial({ transparent: true, opacity: 0.9 }); this.cloudMat = cm; this.c = new Batch(scene, 1600, cm, false, softBox(2, 4)); this.c.mesh.renderOrder = 5;
    // smoke, dust and mist: soft balls that thin out towards their edge and fade with age
    const sm = new THREE.MeshLambertMaterial({ transparent: true, depthWrite: false }); sm.onBeforeCompile = (h) => { h.vertexShader = h.vertexShader.replace('#include <common>', '#include <common>\nattribute float aFade; varying float vFade; varying vec3 vVw;').replace('#include <project_vertex>', '#include <project_vertex>\n vFade=aFade; vVw=mvPosition.xyz;'); h.fragmentShader = h.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFade; varying vec3 vVw;').replace('#include <opaque_fragment>', 'float rim=abs(dot(normalize(vNormal),normalize(-vVw))); diffuseColor.a*=vFade*rim*rim*rim;\n#include <opaque_fragment>'); };
    this.s = new Batch(scene, 1500, sm, false, softBox(2, 4)); this.fade = new Float32Array(1500); this.s.mesh.geometry.setAttribute('aFade', new THREE.InstancedBufferAttribute(this.fade, 1).setUsage(THREE.DynamicDrawUsage)); this.s.mesh.renderOrder = 6;
    this.smooth = new WeakMap(); this.parts = []; this.wild = new Wildlife(this); this.cars = []; this.birds = Array.from({ length: 16 }, (_, i) => ({ a: i * 0.7, r: 22 + (i % 5) * 7, h: 50 + (i % 4) * 5, s: 0.18 + (i % 3) * 0.05 })); this.t = 0; this.shake = 0; this.flash = 0; this.bolts = [];
    this.weather(scene);
  }
  weather(scene) {
    const n = 5200, g = new THREE.InstancedBufferGeometry(), box = new THREE.BoxGeometry(1, 1, 1); g.index = box.index; g.setAttribute('position', box.attributes.position); const r = new Float32Array(n * 4); for (let i = 0; i < r.length; i++) r[i] = Math.random(); g.setAttribute('aR', new THREE.InstancedBufferAttribute(r, 4)); g.instanceCount = n;
    this.rainU = { uTime: U.uTime, uCenter: U.uCenter, uRadius: U.uRadius, uWind: U.uWind, uAmt: { value: 0 }, uSnowy: { value: 0 }, uFall: { value: 0 }, uY: { value: 30 } };
    this.rain = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.rainU, vertexShader: `attribute vec4 aR; uniform vec2 uCenter; uniform float uRadius,uWind,uAmt,uSnowy,uFall,uY; varying float a; void main(){ float H=58.; float an=aR.x*6.283,rr=sqrt(aR.y)*uRadius*.99; float y=H*fract(aR.z-uFall*(uSnowy>.5?.11+.05*aR.w:1.25+.4*aR.w)); vec3 s=uSnowy>.5?vec3(.26):vec3(.055,2.1,.055); vec3 p=position*s; float lean=uWind*(uSnowy>.5?.9:.35); p.x+=(p.y+0.)*lean*.6; vec3 c=vec3(cos(an)*rr,y+uY-6.,sin(an)*rr); c.x+=(y-H*.5)*-lean*.5; if(uSnowy>.5){ c.x+=sin(uFall*2.+aR.w*30.)*1.2; c.z+=cos(uFall*1.7+aR.x*30.)*1.2; } if(length(c.xz)>uRadius) c.y=-900.; if(aR.w>uAmt) c.y=-900.; a=uSnowy>.5?.95:.34; gl_Position=projectionMatrix*viewMatrix*vec4(p+c+vec3(uCenter.x,0.,uCenter.y),1.); }`, fragmentShader: 'uniform float uSnowy; varying float a; void main(){ gl_FragColor=vec4(uSnowy>.5?vec3(.95,.97,1.):vec3(.72,.84,.95),a); }' })); this.rain.frustumCulled = false; this.rain.renderOrder = 4; scene.add(this.rain);
  }
  // How high the visible ground is here, for things standing on it.
  floor(x, z, y) { const s = surfaceY(this.game.world, x, z); return y !== undefined && Math.abs(s - y) > 1.6 ? y : s; }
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
        case 'fell': this.puff(e.x + 0.5, e.y + 6, e.z + 0.5, 26, e.type === 'pine' ? blockColor[B.PINE] : e.type === 'cherry' ? blockColor[B.BLOSSOM] : e.type === 'maple' ? blockColor[B.MAPLE] : ['jungle', 'bamboo'].includes(e.type) ? blockColor[B.JLEAF] : blockColor[B.LEAF], { s: 0.6, spread: 5, tall: 5, v: e.wind ? 16 : 3, up: e.wind ? 9 : 1, life: 1.4 }); sound?.tick('fell'); break;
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
  update(dt, view) {
    const G = this.game, w = G.weather, t = (this.t += dt), sp = Math.max(1, view.speed), k = 1 - Math.exp(-dt * 11 * sp), cx = U.uCenter.value.x, cz = U.uCenter.value.y, R = U.uRadius.value, b = this.b, g = this.g, night = U.uNight.value;
    this.flash = Math.max(0, this.flash - dt * 3.2); this.shake = Math.max(w.quake * 0.8, this.shake - dt * 1.2); this.picks = [];
    for (const v of G.villages) {
      if (Math.hypot(v.x - cx, v.z - cz) > R + 170) continue;
      for (const p of v.people) {
        if (p.hidden) continue; let q = this.smooth.get(p); if (!q) this.smooth.set(p, (q = { x: p.x, y: p.y, z: p.z, dir: p.dir })); const ox = q.x, oz = q.z; q.x += (p.x - q.x) * k; q.y += (p.y - q.y) * k; q.z += (p.z - q.z) * k; let dd = p.dir - q.dir; dd = Math.atan2(Math.sin(dd), Math.cos(dd)); q.dir += dd * Math.min(1, dt * 7 * sp); q.v = (q.v ?? 0) + (Math.hypot(q.x - ox, q.z - oz) / Math.max(dt, 0.001) - (q.v ?? 0)) * Math.min(1, dt * 8); if (!this.inside(q.x, q.z)) continue; const fy = this.floor(q.x, q.z, q.y); q.fy = (q.fy ?? fy) + (fy - (q.fy ?? fy)) * Math.min(1, dt * 14 * sp);
        this.pp ??= {}; Object.assign(this.pp, p, { dir: q.dir }); this.pp.carry = p.carry; this.pp.cheer = p.cheer; drawPerson(this.r, this.k, g, this.pp, q.x, q.fy, q.z, { era: v.age, land: v.land, age: v.ageOf(p), kid: v.isChild(p), moving: p.moving, act: p.act }, q, dt, t); this.picks.push({ p, v, x: q.x, y: q.y, z: q.z });
        if (night > 0.6 && v.age < 6 && p.moving && p.id % 3 === 0) g.box(q.x + 0.5, q.y + 1.8, q.z, 0.25, 0.35, 0.25, FIRE[2], 0, 0, 1.6);
        if (view.selected === p) { const h = q.y + 4 + Math.sin(t * 4) * 0.2; g.box(q.x, h, q.z, 0.5, 0.5, 0.5, WARM, t * 2, 0, 1.4); }
      }
      for (const B1 of v.buildings) {
        const mx = B1.x + B1.w / 2, mz = B1.z + B1.d / 2; if (!this.inside(mx, mz, -4)) continue; const bp = v.plansOf(B1);
        if (B1.done && !B1.fire && bp.smoke.length && Math.random() < dt * (B1.role === 'home' ? 1.2 + night : 4)) { const s = bp.smoke[(Math.random() * bp.smoke.length) | 0]; this.puff(B1.x + s[0] + 0.5, B1.y + 1 + s[1], B1.z + s[2] + 0.5, 1, SMOKE, { g: 0.5, up: 1.7, v: 0.4, wx: 0.5 + w.wind * 5, s: B1.role === 'home' ? 0.4 : 0.95, grow: 0.5, life: 3.2 }); }
        if (bp.spin && B1.done) { const s = bp.spin, X = B1.x + s.x + 0.5, Y = B1.y + 1 + s.y, Z = B1.z + s.z + 0.5, dir = B1.rot * Math.PI / 2, a0 = t * (0.5 + w.wind * 2.5); for (let n = 0; n < s.n; n++) { const a = a0 + n * 6.283 / s.n; const [A, B0] = (this.sm ??= [mat(), mat()]); joint(B0, root(A, X, Y, Z, dir, 1), 0, 0, 0.6, 0, s.n === 4 ? 0.12 : 0.3, -a); const col = blockColor[s.id]; if (!n) this.r.put(A, 0, 0, 0.5, 0.9, 0.9, 0.8, s.n === 4 ? WOODC : col);
          if (s.n === 4) { b.put(B0, 0, s.r / 2, 0, 0.2, s.r, 0.16, WOODC); b.put(B0, 0.62, s.r * 0.58, -0.03, 1.05, s.r * 0.78, 0.04, col); b.put(B0, 1.16, s.r * 0.58, 0, 0.08, s.r * 0.8, 0.1, WOODC); for (let i = 0; i < 6; i++) b.put(B0, 0.58, s.r * (0.2 + i * 0.152), 0.02, 1.2, 0.07, 0.09, WOODC); } else { this.r.put(B0, 0, s.r * 0.3, 0, 0.55, s.r * 0.62, 0.2, col); this.r.put(B0, 0.04, s.r * 0.62, 0, 0.34, s.r * 0.8, 0.12, col); } } }
        if (bp.glow && B1.done) { const s = bp.glow, X = B1.x + s.x + 0.5, Y = B1.y + 1 + s.y, Z = B1.z + s.z + 0.5; for (let i = 0; i < 26; i++) { const a = i * 2.4 + t * 0.8, h = Math.sin(i * 1.7 + t) * s.r, r = Math.sqrt(Math.max(0, s.r * s.r - h * h)); g.box(X + Math.cos(a) * r, Y + h, Z + Math.sin(a) * r, 0.4, 0.4, 0.4, GLOW, a, 0, 1.5); } }
        if (!B1.done && B1.ops && B1.oi < B1.ops.length && B1.age < 7) { const h = Math.max(2, (B1.ops[B1.oi]?.[1] ?? B1.y) - B1.y + 1); for (const [X, Z] of [[-0.3, -0.3], [B1.w + 0.3, -0.3], [-0.3, B1.d + 0.3], [B1.w + 0.3, B1.d + 0.3]]) b.box(B1.x + X, B1.y + 1 + h / 2, B1.z + Z, 0.22, h, 0.22, WOODC); }
      }
      if (v.age < 2 && this.inside(v.x, v.z) && Math.random() < dt * 26) { this.puff(v.x + 0.5, v.y + 1.8, v.z + 0.5, 1, FIRE, { g: 2, up: 2.4, v: 0.7, s: 0.4, life: 0.6, glow: 1, mul: 1.5 }); if (Math.random() < 0.18) this.puff(v.x + 0.5, v.y + 4, v.z + 0.5, 1, SMOKE, { g: 0.4, up: 1.8, v: 0.4, wx: 0.6 + w.wind * 4, s: 0.45, grow: 0.5, life: 3.4 }); }
    }
    if (view.player) { const p = view.player; const q = (this.me ??= { x: p.x, z: p.z }), fy = p.ground ? this.floor(p.x, p.z, p.y) : p.y; q.v = (q.v ?? 0) + (Math.hypot(p.x - q.x, p.z - q.z) / Math.max(dt, 0.001) - (q.v ?? 0)) * Math.min(1, dt * 12); q.x = p.x; q.z = p.z; q.fy = (q.fy ?? fy) + (fy - (q.fy ?? fy)) * Math.min(1, dt * 22); if (Math.abs(q.fy - p.y) > 1.4) q.fy = p.y; let dd = p.dir - (q.dir ?? p.dir); dd = Math.atan2(Math.sin(dd), Math.cos(dd)); q.dir = (q.dir ?? p.dir) + dd * Math.min(1, dt * 12); drawPerson(this.r, this.k, g, { ...p, id: 5, dir: q.dir, carry: null }, p.x, q.fy, p.z, { era: G.home.age, land: G.home.land, age: 25, moving: p.moving, act: p.act }, q, dt, t); g.box(p.x, p.y + 3.5 + Math.sin(t * 3) * 0.1, p.z, 0.22, 0.22, 0.22, WARM, t * 2, 0, 1.3); }
    for (const f of G.fires) if (this.inside(f.x, f.z)) { const n = f.b ? 5 : 2; if (Math.random() < dt * 34) this.puff(f.x + 0.5, f.y + 1 + Math.random() * 5, f.z + 0.5, n, FIRE, { g: 5, up: 3.5, v: 1.2, wx: w.wind * 4, spread: f.b ? 7 : 3.5, s: 0.65, life: 0.7, glow: 1, mul: 1.7 }); if (Math.random() < dt * 9) this.puff(f.x + 0.5, f.y + 8, f.z + 0.5, 1, [INK, SMOKE[2]], { g: 1, up: 3, v: 1, wx: 1 + w.wind * 6, s: 1, grow: 0.9, life: 3.5, spread: 4 }); }
    this.wild.update(dt * Math.min(sp, 2), cx, cz, R, view); this.traffic(dt * Math.min(sp, 2.5)); this.sky(dt, cx, cz, R, w, night, view);
    for (const d of G.disasters) {
      if (d.type === 'hurricane') { const gy = G.world.groundAt(Math.round(d.px), Math.round(d.pz)); for (let i = 0; i < 330; i++) { const h = (i / 330) ** 0.8, y = gy + h * 44, r = 1.6 + h * h * 15 + Math.sin(i * 7.3) * 1.2, a = i * 2.399 + t * (9 - h * 4.5), ox = Math.sin(t * 1.3 + h * 4) * h * 4; const X = d.px + ox + Math.cos(a) * r, Z = d.pz + Math.sin(a) * r; if (this.inside(X, Z)) b.box(X, y, Z, 0.5 + h * 1.3, 0.4 + h, 0.5 + h * 1.3, SMOKE[i % 3], a, 0, 0.55 + h * 0.4); } if (Math.random() < dt * 30) this.puff(d.px, gy + 1, d.pz, 3, [blockColor[B.DIRT], blockColor[B.LEAF]], { v: 18, up: 9, s: 0.45, spread: 7 }); }
      if (d.type === 'meteor' && d.t < 3) { const q = 1 - d.t / 3, y = G.world.groundAt(Math.round(d.x), Math.round(d.z)), X = d.x + q * 70, Y = y + q * 110, Z = d.z - q * 40; g.box(X, Y, Z, 3, 3, 3, FIRE[1], t * 5, t * 4, 2); b.box(X, Y, Z, 3.2, 2, 3.2, INK, t * 5, t * 4); this.puff(X, Y, Z, 4, FIRE, { g: 0, up: 1, v: 2, s: 1.3, life: 0.9, glow: 1, mul: 1.7 }); }
    }
    for (const o of this.bolts) { o.t += dt; let x = o.x, z = o.z, y = o.y; for (let i = 0; i < 15; i++) { const nx = o.x + o.j[i] * (i / 6), nz = o.z + o.j[(i + 5) % 15] * (i / 6), ny = o.y + i * 4.4; const m = Math.hypot(nx - x, ny - y, nz - z), dir = Math.atan2(nx - x, nz - z), pit = Math.acos(clamp((ny - y) / (m || 1), -1, 1)); if (m > 0.1) g.box((x + nx) / 2, (y + ny) / 2, (z + nz) / 2, 0.45, m + 0.3, 0.45, W, dir, pit, 3.5); x = nx; y = ny; z = nz; } } this.bolts = this.bolts.filter((o) => o.t < 0.2);
    if (this.fireworks > 0) { this.fireworks -= dt; if (Math.random() < dt * 3.2) { const e = this.fwAt, c = [FIRE[2], GLOW, K(0xff7fb0), K(0x9dff8a), WARM]; this.puff(e.x + (Math.random() - 0.5) * 46, e.y + 26 + Math.random() * 16, e.z + (Math.random() - 0.5) * 46, 46, c[(Math.random() * 5) | 0], { v: 20, up: 7, g: -9, s: 0.42, life: 1.5, glow: 1, mul: 2 }); } }
    this.particles(dt); this.rainU.uAmt.value = w.rain; this.rain.visible = w.rain > 0.02; this.rainU.uSnowy.value = G.season === 3 || w.cold > 0.5 || G.world.climate(view.x ?? this.game.home.x, view.z ?? this.game.home.z).t < 0.24 ? 1 : 0; this.rainU.uFall.value = t; this.rainU.uY.value = view.y;
    b.end(); g.end(); this.c.end(); this.s.mesh.geometry.attributes.aFade.needsUpdate = true; this.s.end(); this.r.end(); this.k.end();
  }
  particles(dt) {
    const W0 = this.game.world; this.parts = this.parts.filter((p) => (p.t += dt) < p.life);
    for (const p of this.parts) { p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.g < -5) { const gy = W0.groundAt(Math.floor(p.x), Math.floor(p.z)) + 1.1; if (p.y < gy && p.vy < 0) { p.y = gy; p.vy *= -0.3; p.vx *= 0.6; p.vz *= 0.6; } } const q = p.t / p.life, soft = p.g >= 0 && !p.glow, s = soft ? (p.s + p.grow * p.t) * 1.9 : (p.s + p.grow * p.t) * (q > 0.6 ? (1 - q) / 0.4 : 1); if (soft) { if (this.inside(p.x, p.z, 0) && this.s.n < 1500) { this.fade[this.s.n] = 0.62 * Math.min(1, q * 6) * (1 - q); this.s.box(p.x, p.y, p.z, s, s, s, p.col, p.x); } continue; } if (s > 0.02 && this.inside(p.x, p.z, 0)) (p.glow ? this.g : this.r).box(p.x, p.y, p.z, s, s, s, p.col, p.t * 3, 0, p.mul); }
  }
  traffic(dt) {
    const G = this.game, b = this.b, g = this.g; for (const v of G.villages) {
      const want = v.age < 1 || v.roads.length < 30 || !this.inside(v.x, v.z, -60) ? 0 : v.age < 6 ? 2 + (v.pop > 40 ? 2 : 0) : Math.min(13, 4 + (v.pop / 12 | 0)), mine = this.cars.filter((c) => c.v === v);
      if (mine.length < want) { if (v._rn !== v.roads.length) { v._rn = v.roads.length; this.maps ??= new Map(); this.maps.set(v.id, new Set(v.roads.map((r) => r[0] + ',' + r[1]))); } const r = v.roads[(Math.random() * v.roads.length) | 0]; this.cars.push({ v, x: r[0] + 0.5, z: r[1] + 0.5, tx: r[0], tz: r[1], dx: 1, dz: 0, y: G.world.groundAt(r[0], r[1]) + 1, dir: 0, c: (Math.random() * 8) | 0, id: Math.random() }); } else if (mine.length > want) this.cars.splice(this.cars.indexOf(mine[0]), 1);
    }
    for (const c of this.cars) {
      const v = c.v, S = this.maps?.get(v.id); if (!S) continue; const sp = [1.8, 1.8, 2, 2.2, 2.4, 2.8, 6, 7, 10][v.age] * dt, dx = c.tx + 0.5 - c.x, dz = c.tz + 0.5 - c.z, d = Math.hypot(dx, dz);
      if (d < sp) { c.x = c.tx + 0.5; c.z = c.tz + 0.5; const o = [[c.dx, c.dz], [c.dz, c.dx], [-c.dz, -c.dx], [-c.dx, -c.dz]]; if (Math.random() < 0.12) o.unshift(o.splice(1 + (Math.random() < 0.5 ? 1 : 0), 1)[0]); for (const [a, e] of o) if (S.has(c.tx + a + ',' + (c.tz + e))) { c.dx = a; c.dz = e; c.tx += a; c.tz += e; break; } } else { c.x += dx / d * sp; c.z += dz / d * sp; }
      const gy = G.world.groundAt(Math.floor(c.x), Math.floor(c.z)) + 1; c.y += (this.floor(c.x, c.z, gy) - c.y) * Math.min(1, dt * 8); let q = Math.atan2(c.dx, c.dz) - c.dir; q = Math.atan2(Math.sin(q), Math.cos(q)); c.dir += q * Math.min(1, dt * 7); if (!this.inside(c.x, c.z, 2)) continue;
      const col = CLOTH[7][c.c % 7], P = (px, py, pz, sx, sy, sz, k, m) => b.part(c.x, c.y, c.z, c.dir, 1, px, py, pz, 0, 0, 0, sx, sy, sz, k, m), L = (px, py, pz, s, k, m) => g.part(c.x, c.y, c.z, c.dir, 1, px, py, pz, 0, 0, 0, s, s, 0.08, k, m), n = U.uNight.value;
      if (v.age < 6) { for (const [x, z] of [[-0.75, -1.3], [0.75, -1.3], [-0.75, 0.1], [0.75, 0.1]]) P(x, 0.5, z, 0.18, 0.95, 0.95, WOODC, 0.7); P(0, 0.95, -0.6, 1.3, 0.2, 2.4, WOODC); if (v.age === 5) { P(0, 1.7, -0.6, 1.2, 1.3, 1.7, INK, 1.4); } else for (let i = 0; i < 4; i++) P((i % 2) * 0.55 - 0.28, 1.35, -1.1 + (i >> 1) * 0.8, 0.5, 0.55, 0.6, i % 3 ? STRAW : FOODC); const s = Math.sin(this.t * 7 + c.id * 9) * 0.5; for (const [x, z, k] of [[-0.25, 1.6, 1], [0.25, 1.6, -1], [-0.25, 2.7, -1], [0.25, 2.7, 1]]) b.part(c.x, c.y, c.z, c.dir, 1, x, 0.8, z, s * k, -0.4, 0, 0.2, 0.85, 0.22, DEER, 0.7); P(0, 1.2, 2.15, 0.78, 0.8, 1.6, DEER, 0.8); P(0, 1.85, 3.0, 0.42, 0.95, 0.5, DEER, 0.8); P(0, 2.15, 3.3, 0.38, 0.4, 0.8, DEER, 0.75); }
      else if (v.age < 8) { for (const [x, z] of [[-0.8, -1], [0.8, -1], [-0.8, 1], [0.8, 1]]) P(x, 0.34, z, 0.28, 0.62, 0.62, INK); const bus = c.id < 0.2; P(0, 0.8, 0, 1.7, 0.62, bus ? 4.4 : 3.3, col); P(0, bus ? 1.7 : 1.4, bus ? 0 : -0.25, 1.5, bus ? 1.3 : 0.68, bus ? 4.2 : 1.8, blockColor[B.GLASSD]); P(0, bus ? 2.4 : 1.8, bus ? 0 : -0.25, 1.52, 0.12, bus ? 4.3 : 1.7, col); if (n > 0.3) { const z = bus ? 2.24 : 1.7; L(-0.55, 0.85, z, 0.3, WARM, 2.4); L(0.55, 0.85, z, 0.3, WARM, 2.4); L(-0.55, 0.85, -z, 0.24, RED, 1.8); L(0.55, 0.85, -z, 0.24, RED, 1.8); } }
      else { const h = 0.9 + Math.sin(this.t * 2 + c.id * 9) * 0.12; P(0, h, 0, 1.6, 0.6, 3, W); P(0, h + 0.5, 0.1, 1.25, 0.55, 1.8, blockColor[B.GLASS]); g.part(c.x, c.y, c.z, c.dir, 1, 0, h - 0.4, 0, 0, 0, 0, 1.1, 0.1, 2.3, GLOW, 1.5); }
    }
    for (const v of G.villages) if (v.age >= 8 && this.inside(v.x, v.z)) for (let i = 0; i < 12; i++) { const a = this.t * (0.12 + (i % 4) * 0.05) * (i % 2 ? 1 : -1) + i * 1.9, r = 14 + (i % 6) * 6, x = v.x + Math.cos(a) * r, z = v.z + Math.sin(a) * r, y = v.y + 30 + (i % 5) * 5; if (!this.inside(x, z)) continue; b.box(x, y, z, 1.5, 0.45, 2.5, W, -a + (i % 2 ? 0 : Math.PI)); g.box(x, y - 0.3, z, 0.9, 0.14, 1.8, GLOW, -a, 0, 1.7); }
  }
  // Wings in two parts: the tip trails the shoulder, and every few beats the bird just glides.
  bird(x, y, z, dir, ph, col, tip) {
    const r = this.r, [A, B0, C0] = (this.bm ??= [mat(), mat(), mat()]), beat = clamp(Math.sin(ph * 0.13) * 2 + 1.1, 0.12, 1), up = Math.sin(ph) * 0.75 * beat, late = Math.sin(ph - 0.9) * 0.6 * beat; root(A, x, y - up * 0.1, z, dir, 1.05); r.put(A, 0, 0, 0, 0.2, 0.19, 0.66, col); r.put(A, 0, 0.05, 0.36, 0.15, 0.15, 0.2, col); this.k.put(joint(B0, A, 0, 0.04, 0.5, 1.57), 0, 0, 0, 0.06, 0.16, 0.06, BEAK); r.put(A, 0, 0, -0.42, 0.2, 0.03, 0.34, tip);
    for (const s of [-1, 1]) { joint(B0, A, s * 0.07, 0.06, 0.06, 0, 0, s * (up + 0.12)); r.put(B0, s * 0.27, 0, 0, 0.58, 0.05, 0.32, col); joint(C0, B0, s * 0.52, 0, -0.02, 0, s * 0.35, s * (late - 0.1)); r.put(C0, s * 0.27, 0, -0.03, 0.6, 0.035, 0.23, tip); }
  }
  sky(dt, cx, cz, R, w, night, view) {
    const t = this.t, G = this.game, b = this.b, g = this.g, warm = night < 0.5;
    const flock = FLOCK[G.world.biome(Math.floor(cx), Math.floor(cz))] ?? FLOCK.other; if (w.rain < 0.3 && night < 0.6) for (const [n, q] of this.birds.entries()) { const a = q.a + t * q.s, x = cx + Math.cos(a) * q.r + Math.sin(t * 0.05) * R * 0.4, z = cz + Math.sin(a) * q.r, y = q.h + Math.sin(t + q.a) * 1.5, f = Math.sin(t * 9 + q.a * 5) * 0.55; if (!this.inside(x, z)) continue; const d = -a; this.bird(x, y, z, d, t * (6 + q.s * 8) + q.a * 5, flock[n % flock.length], flock === FLOCK.other ? INK : flock[(n + 1) % flock.length]); }
    if (G.season < 2 && night < 0.4 && w.rain < 0.2) for (let i = 0; i < 26; i++) { const x = cx + (hash2(i, 1, 3) - 0.5) * R * 1.4 + Math.sin(t * 0.7 + i) * 3, z = cz + (hash2(i, 2, 3) - 0.5) * R * 1.4 + Math.cos(t * 0.6 + i * 2) * 3; if (!this.inside(x, z)) continue; const y = G.world.groundAt(Math.floor(x), Math.floor(z)) + 2.4 + Math.sin(t * 2 + i) * 0.6, f = Math.sin(t * (13 + i % 5) + i) * 0.95 + 0.25, wc = CLOTH[7][i % 6], [A, B0] = (this.fm ??= [mat(), mat()]); root(A, x, y, z, Math.atan2(Math.cos(t * 0.7 + i), -Math.sin(t * 0.6 + i * 2)), 0.72); this.r.put(A, 0, 0, 0, 0.05, 0.05, 0.3, INK); for (const s of [-1, 1]) { joint(B0, A, 0, 0.02, 0, 0, s * 0.2, s * f); this.r.put(B0, s * 0.15, 0, 0.08, 0.3, 0.02, 0.24, wc); this.r.put(B0, s * 0.12, 0, -0.1, 0.22, 0.02, 0.19, wc, 0.8); } }
    if (night > 0.5 && G.season < 3 && w.rain < 0.2) for (let i = 0; i < 90; i++) { const x = cx + (hash2(i, 4, 9) - 0.5) * R * 1.7 + Math.sin(t * 0.4 + i) * 2, z = cz + (hash2(i, 5, 9) - 0.5) * R * 1.7 + Math.cos(t * 0.5 + i) * 2, s = Math.max(0, Math.sin(t * 1.6 + i * 2.1)); if (s < 0.2 || !this.inside(x, z)) continue; g.box(x, G.world.groundAt(Math.floor(x), Math.floor(z)) + 2.2 + Math.sin(t * 0.8 + i), z, 0.17, 0.17, 0.17, FIREFLY, 0, 0, s * 1.8); }
    const fall = G.season === 2 ? [0xd9742a, 0xc23b22, 0xe0a030].map(K) : G.season === 0 ? [blockColor[B.BLOSSOM]] : null; if (fall && Math.random() < dt * (12 + w.wind * 50)) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * R * 0.9; this.puff(cx + Math.cos(a) * r, view.y + 14 + Math.random() * 6, cz + Math.sin(a) * r, 1, fall, { g: -0.7, up: -0.6, v: 1.5, wx: 1 + w.wind * 12, s: 0.24, life: 6 }); }
    const far = clamp((view.dist - 70) / 60, 0, 1); this.cloudMat.opacity = 0.35 + 0.5 * far; const n = Math.round(6 + w.cloud * 26), dark = 1 - clamp(w.cloud - 0.35, 0, 1) * 0.62, cy = view.y + 58; if (far > 0.02 || w.cloud > 0.5)
      for (let i = 0; i < n; i++) { const sx = ((hash2(i, 7, 1) * 2 + t * (0.006 + w.wind * 0.05)) % 2) - 1, x = cx + sx * R * 1.05, z = cz + (hash2(i, 8, 1) * 2 - 1) * R * 0.98, e = clamp((R - Math.hypot(x - cx, z - cz)) / 14, 0, 1); if (e <= 0) continue; const s = (3.5 + hash2(i, 9, 1) * 4.5) * e * (0.35 + 0.65 * Math.max(far, w.cloud - 0.3)); for (let j = 0; j < 9; j++) { const a = hash2(i, j, 21), q = hash2(i, j, 22), h = hash2(i, j, 23); this.c.box(x + (a - 0.5) * s * 3.2, cy + i % 4 * 2 + h * s * 0.5, z + (q - 0.5) * s * 1.9, s * (0.6 + h * 0.6), s * 0.42, s * (0.5 + a * 0.5), CLOUD, 0, 0, dark * (0.93 + h * 0.1)); } }
  }
}
const FLOCK = { other: [W], jungle: many(0xe5383b, 0x2b7de0, 0xffc02e, 0x2fae5a), savanna: many(0xff9fb5, 0xffffff), desert: many(0x7a5a40), badlands: many(0x7a4a34), snow: many(0xffffff, 0xd8dde4), maple: many(0x6a5a4c, 0xd8cbb8), lavender: many(0x5f8fe0, 0xffffff) };
const DEER = K(0xa8703f), K_YEL = K(0xf5c22e), FIREFLY = K(0xd8ff7a), BEAK = K(0xe8a53a);
