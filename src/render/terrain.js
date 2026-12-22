// Streams the world as a disc: only chunks touching the visible circle are generated, meshed and drawn.
import * as THREE from 'three';
import { CS, H, WL } from '../world/world.js';
import { B } from '../world/blocks.js';
import { isHard, corner } from '../world/surface.js';
import { U, solidMaterial, leafMaterial, depthMaterial, waterMaterial, strataMaterial } from './materials.js';
const P = 34, BASE = 11, MAXQ = 120000, KINDS = ['solid', 'leaf', 'deco', 'water'];
const index = new THREE.BufferAttribute(new Uint32Array(MAXQ * 6), 1);
for (let i = 0; i < MAXQ; i++) index.array.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);

export class Terrain {
  constructor(scene, world) {
    this.scene = scene; this.world = world; this.group = new THREE.Group(); scene.add(this.group);
    const cut = leafMaterial(); this.mats = { solid: solidMaterial(), leaf: cut, deco: cut, water: waterMaterial() }; this.depth = depthMaterial(); this.leafDepth = depthMaterial(true); this.lod = 0;
    this.active = new Map(); this.queue = []; this.inflight = 0; this.cx = 1e9; this.cz = 1e9; this.r = 0; this.decoDist = 90;
    const n = Math.max(2, Math.min(4, (navigator.hardwareConcurrency || 4) - 2));
    this.workers = Array.from({ length: n }, () => { const w = new Worker(new URL('../world/mesher.worker.js', import.meta.url), { type: 'module' }); w.busy = 0; w.onmessage = (e) => { w.busy--; this.inflight--; this.receive(e.data); }; return w; });
    const mk = (mat) => { const m = new THREE.Mesh(new THREE.BufferGeometry(), mat); m.frustumCulled = false; scene.add(m); return m; };
    this.wall = mk(strataMaterial()); this.wall.receiveShadow = true; this.waterWall = mk(waterMaterial(true)); this.waterWall.renderOrder = 2; this.waterWall.layers.set(1);
    this.quads = 0;
  }
  setWorld(w) { for (const c of this.active.values()) this.drop(c); this.active.clear(); this.world = w; this.cx = 1e9; }
  drop(c) { if (!c.mesh) return; for (const k of KINDS) if (c.mesh[k]) { this.group.remove(c.mesh[k]); c.mesh[k].geometry.index = null; c.mesh[k].geometry.dispose(); } c.mesh = null; c.dirty = true; }
  // focus: centre of the disc, r: radius in blocks
  update(fx, fz, r, camDist) {
    const X = Math.floor(fx), Z = Math.floor(fz); r = Math.round(r);
    if (X !== this.cx || Z !== this.cz || r !== this.r) {
      this.cx = X; this.cz = Z; this.r = r; U.uCenter.value.set(X + 0.5, Z + 0.5); U.uRadius.value = r + 0.25; this.wallDirty = true;
      const want = new Map();
      for (let cz = (Z - r - 1) >> 5; cz <= (Z + r + 1) >> 5; cz++) for (let cx = (X - r - 1) >> 5; cx <= (X + r + 1) >> 5; cx++) {
        const dx = Math.max(cx * CS - X, 0, X - (cx + 1) * CS), dz = Math.max(cz * CS - Z, 0, Z - (cz + 1) * CS); if (dx * dx + dz * dz > (r + 1) * (r + 1)) continue; want.set(cx + ',' + cz, [cx, cz]);
      }
      this.want = want;
      for (const [k, c] of this.active) if (!want.has(k)) { const far = Math.hypot(c.cx * CS + 16 - X, c.cz * CS + 16 - Z); if (far > r + 80) { this.drop(c); this.active.delete(k); } else this.show(c, false); }
      for (const k of want.keys()) { const c = this.active.get(k); if (c) this.show(c, true); }
    }
    // fine detail up close, half as fine once the whole valley is in view
    const lod = camDist > (this.lod ? 135 : 155) ? 1 : 0; if (lod !== this.lod) { this.lod = lod; for (const c of this.active.values()) c.dirty = true; }
    // hand out work, nearest first
    const jobs = []; for (const [k, [cx, cz]] of this.want) { const c = this.active.get(k); if (!c || (c.dirty && !c.busy)) jobs.push([Math.hypot(cx * CS + 16 - X, cz * CS + 16 - Z) + (c?.mesh ? 0 : 20), cx, cz, k]); }
    jobs.sort((a, b) => a[0] - b[0]); const t0 = performance.now();
    for (const [, cx, cz, k] of jobs) { if (this.inflight >= this.workers.length * 2 || performance.now() - t0 > 7) break; const c = this.world.chunk(cx, cz); this.active.set(k, c); this.send(c); }
    this.loading = jobs.length;
    if (this.wallDirty || (this.wallT = (this.wallT || 0) + 1) > 20) { this.wallDirty = false; this.wallT = 0; this.buildWall(); }
    for (const c of this.active.values()) if (c.mesh?.deco) c.mesh.deco.visible = c.shown && camDist < this.decoDist * 2.4;
  }
  show(c, on) { c.shown = on; if (c.mesh) for (const k of KINDS) if (c.mesh[k]) c.mesh[k].visible = on; }
  send(c) {
    const maxY = Math.min(H - 3, c.maxY + 1), W = this.world, out = new Uint8Array(P * P * (maxY + 3)), nc = [];
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) nc.push(i || j ? W.chunk(c.cx + i, c.cz + j) : c); const n = nc.map((q) => q.vox);
    for (let y = 0; y <= maxY + 1; y++) {
      const a = y * P * P, s = y * CS * CS;
      for (let z = 0; z < CS; z++) { const o = a + (z + 1) * P, q = s + z * CS; out.set(c.vox.subarray(q, q + CS), o + 1); out[o] = n[3][q + 31]; out[o + 33] = n[5][q]; }
      out.set(n[1].subarray(s + 31 * CS, s + 32 * CS), a + 1); out.set(n[7].subarray(s, s + CS), a + 33 * P + 1);
      out[a] = n[0][s + 1023]; out[a + 33] = n[2][s + 31 * CS]; out[a + 33 * P] = n[6][s + 31]; out[a + 33 * P + 33] = n[8][s];
    }
    const G = 36, gnd = new Uint8Array(G * G), srf = new Uint8Array(G * G), hard = new Uint8Array(G * G), X = c.cx * CS, Z = c.cz * CS;
    for (let z = -2; z < 34; z++) for (let x = -2; x < 34; x++) { const q = nc[((z >> 5) + 1) * 3 + (x >> 5) + 1], j = (z & 31) * CS + (x & 31), g = q.ground[j], k = (z + 2) * G + x + 2; gnd[k] = g; srf[k] = q.vox[g * CS * CS + j]; hard[k] = isHard(srf[k], q.vox[(g + 1) * CS * CS + j]); }
    c.dirty = false; c.busy = true; this.inflight++; const w = this.workers.reduce((a, b) => (b.busy < a.busy ? b : a)); w.busy++;
    w.postMessage({ key: c.cx + ',' + c.cz, vox: out, maxY, ox: X, oz: Z, gnd, srf, hard, lod: this.lod }, [out.buffer]);
  }
  // A lone tree, built exactly as it stood, for the physics to swing over.
  topple(t, blocks, done) {
    let hi = 0; for (const b of blocks) hi = Math.max(hi, b[1]); const maxY = Math.min(H - 3, t.y + hi + 1), vox = new Uint8Array(P * P * (maxY + 3)); for (const [x, y, z, id] of blocks) { const Y = t.y + y, X = x + 17, Z = z + 17; if (Y <= maxY && X > 0 && X < 33 && Z > 0 && Z < 33) vox[(Y * P + Z) * P + X] = id; }
    const key = 'tree' + (this.job = (this.job ?? 0) + 1); (this.jobs ??= new Map()).set(key, done); this.inflight++; const w = this.workers.reduce((a, b) => (b.busy < a.busy ? b : a)); w.busy++; w.postMessage({ key, vox, maxY, ox: t.x - 16, oz: t.z - 16, gnd: new Uint8Array(1296).fill(t.y), srf: new Uint8Array(1296), hard: new Uint8Array(1296), lod: this.lod }, [vox.buffer]);
  }
  meshOf(d, mat) { const g = new THREE.BufferGeometry(), ib = new THREE.InterleavedBuffer(d.pos, 4); g.setAttribute('position', new THREE.InterleavedBufferAttribute(ib, 3, 0)); g.setAttribute('aNq', new THREE.InterleavedBufferAttribute(ib, 1, 3)); g.setAttribute('aData', new THREE.BufferAttribute(d.dat, 4)); g.setIndex(index); g.setDrawRange(0, Math.min(MAXQ, d.n / 4) * 6); return new THREE.Mesh(g, mat); }
  receive(m) {
    const job = this.jobs?.get(m.key); if (job) { this.jobs.delete(m.key); job(m); return; }
    const c = this.active.get(m.key); if (!c) return; c.busy = false; const fresh = !c.dirty; this.drop(c); c.dirty = !fresh; c.mesh = {}; c.shown = this.want.has(m.key);
    for (const k of KINDS) {
      const d = m[k]; if (!d.n) continue; const g = new THREE.BufferGeometry(); const ib = new THREE.InterleavedBuffer(d.pos, 4); g.setAttribute('position', new THREE.InterleavedBufferAttribute(ib, 3, 0)); g.setAttribute('aNq', new THREE.InterleavedBufferAttribute(ib, 1, 3)); g.setAttribute('aData', new THREE.BufferAttribute(d.dat, 4)); g.setIndex(index); g.setDrawRange(0, Math.min(MAXQ, d.n / 4) * 6);
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(320, c.maxY * 8 + 64, 320), Math.hypot(400, c.maxY * 8 + 64));
      const o = new THREE.Mesh(g, this.mats[k]); if (k === 'water') o.layers.set(1); o.scale.setScalar(1 / 16); o.position.set(c.cx * CS - 4, -4, c.cz * CS - 4); o.updateMatrix(); o.matrixAutoUpdate = false; o.visible = c.shown;
      if (k === 'solid') { o.castShadow = o.receiveShadow = true; o.customDepthMaterial = this.depth; } else if (k === 'leaf') { o.castShadow = o.receiveShadow = true; o.customDepthMaterial = this.leafDepth; } else if (k === 'deco') o.receiveShadow = true; else { o.receiveShadow = true; o.renderOrder = 1; }
      this.group.add(o); c.mesh[k] = o;
    }
  }
  // The cut edge of the diorama: one tall quad per exposed column side.
  buildWall() {
    const W = this.world, hAt = (x, z) => W.groundAt(x, z) + 1, hardAt = (x, z) => { const g = W.groundAt(x, z); return isHard(W.get(x, g, z), W.get(x, g + 1, z)); }, R = this.r + 0.25, pos = [], nor = [], dat = [], wp = [], wn = [], wd = [];
    const inn = (x, z) => Math.hypot(x - this.cx, z - this.cz) <= R;
    const face = (x, z, nx, nz) => {
      const c = W.peek(x >> 5, z >> 5); if (!c) return; const g = W.groundAt(x, z), id = W.get(x, g, z), x0 = nx > 0 ? x + 1 : x, z0 = nz > 0 ? z + 1 : z, x1 = nx ? x0 : x + 1, z1 = nz ? z0 : z + 1;
      const cy = (a, b) => corner(hAt, hardAt, x, z, a, b) + 0.1, t0 = cy(nx > 0 ? 1 : 0, nz > 0 ? 1 : 0), t1 = cy(nx ? (nx > 0 ? 1 : 0) : 1, nz ? (nz > 0 ? 1 : 0) : 1);
      const q = (p, n, d, a, b, da, b1 = b) => { p.push(x0, a, z0, x1, a, z1, x1, b1, z1, x0, b, z0); for (let i = 0; i < 4; i++) { n.push(nx, 0, nz); d.push(...da); } };
      q(pos, nor, dat, BASE, t0, [id, g, 0, 0], t1); if (g < WL && W.get(x, WL, z) === B.WATER) q(wp, wn, wd, g - 0.6, WL + 0.82, [(WL - g) * 16, 0, 0, 0]);
    };
    for (let j = -this.r - 1; j <= this.r + 1; j++) { const h = Math.floor(Math.sqrt(Math.max(-1, R * R - j * j))); if (!(h >= 0)) continue; face(this.cx + h, this.cz + j, 1, 0); face(this.cx - h, this.cz + j, -1, 0); face(this.cx + j, this.cz + h, 0, 1); face(this.cx + j, this.cz - h, 0, -1); }
    const put = (m, p, n, d) => { m.geometry.index = null; m.geometry.dispose(); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aN', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('aData', new THREE.Float32BufferAttribute(d, 4)); g.setIndex(index); g.setDrawRange(0, p.length / 12 * 6); m.geometry = g; m.visible = p.length > 0; };
    put(this.wall, pos, nor, dat); put(this.waterWall, wp, wn, wd);
  }
}
export { BASE };
