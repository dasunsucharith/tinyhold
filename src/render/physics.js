// Things that fall. Loose pieces are true rigid bodies: they spin, strike the ground on a corner, slide,
// settle, sink or float. Felled trees swing over their stump like the great pendulums they are.
// All of it is for the eye only; the simulation never waits for it.
import * as THREE from 'three';
import { B, OPAQUE, isLeaf, isLog } from '../world/blocks.js';
import { WL } from '../world/world.js';
import { surfaceY } from '../world/surface.js';
import { treeBlocks } from '../world/trees.js';
import { blockColor, toppleMaterial, U } from './materials.js';
import { Ripples } from './ripples.js';
const G = 15, TOP = WL + 0.82, CAP = 460, TREES = 10, rnd = (a = 1) => (Math.random() - 0.5) * 2 * a;
const LIGHT = new Uint8Array(256); for (const k in B) if (/LOG|BIRCH|PLANK|TIMBER|THATCH|HIDE|LEAF|PALM|CLOTH|WOOD/.test(k)) LIGHT[B[k]] = 1;
const RING = new THREE.Color(0xd9b27c), M = new Float32Array(12);
export class Physics {
  constructor(actors) {
    this.a = actors; this.bodies = []; this.trees = []; this.stumps = []; this.rip = new Ripples(); this.fr = 1;
    this.slots = Array.from({ length: TREES }, () => ({ home: { value: new THREE.Matrix4() }, turn: { value: new THREE.Matrix4() }, busy: false })); for (const s of this.slots) { s.solid = toppleMaterial(false, s.home, s.turn); s.leaf = toppleMaterial(true, s.home, s.turn); }
  }
  clear() { for (const t of this.trees) this.drop(t); this.trees = []; this.bodies = []; this.stumps = []; }
  get world() { return this.a.game.world; }
  ring(x, z, s = 0.4) { this.rip.drop(x, z, 0.32 + s * 0.4, s * 0.9); }
  // Whatever moves through water pushes it aside, every frame; the bow wave and the wake follow by themselves.
  wake(x, z, r = 0.42, w = 0.05) { if (this.a.dist < 130) this.rip.drop(x, z, r, w * this.fr); }
  splash(x, z, s = 1) { this.ring(x, z, Math.min(1, 0.45 * s)); this.a.puff(x, TOP, z, Math.round(10 + 14 * s), DROP, { s: 0.09 + 0.05 * s, up: 3 + 2.4 * s, v: 2.2 + 1.6 * s, spread: 0.4 * s, tall: 0.1, life: 1.2, g: -G }); if (s > 0.7) { this.a.puff(x, TOP, z, Math.round(5 * s), DROP, { s: 0.12 * s, up: 6.5 * s, v: 0.5, spread: 0.25, tall: 0.2, life: 1.6, g: -G }); this.a.puff(x, TOP + 0.2, z, 3, DROP, { k: 0, g: 0.1, up: 1.2, v: 1.6 * s, s: 0.4 * s, grow: 0.7, life: 1, a: 0.5 }); } }
  // ---- loose pieces
  add(x, y, z, sx, sy, sz, id, o = {}) {
    if (this.bodies.length >= CAP) { const i = this.bodies.findIndex((b) => b.sleep); if (i < 0) return null; this.bodies.splice(i, 1); }
    const s = o.spin ?? 5, b = { x, y, z, vx: o.vx ?? rnd(2), vy: o.vy ?? 2 + Math.random() * 2, vz: o.vz ?? rnd(2), wx: rnd(s), wy: rnd(s), wz: rnd(s), q: o.q ?? [rnd(0.5), rnd(0.5), rnd(0.5), 1], h: [sx / 2, sy / 2, sz / 2], col: o.col ?? blockColor[id], mul: o.mul ?? 0.9 + Math.random() * 0.2, light: LIGHT[id], log: o.log, t: 0, slab: o.slab, life: o.life ?? 5 + Math.random() * 4, still: 0, sleep: false, wet: false, e: o.e ?? 0.28, hits: 0 };
    norm(b.q); b.I = 3 / (sx * sx + sy * sy + sz * sz); b.m = Math.max(0.004, sx * sy * sz) * (b.light ? 0.6 : 1.6); b.R = Math.hypot(sx, sy, sz) / 2; b.M = new Float32Array(12); b.on = 0; turn(b.q, b.M); this.bodies.push(b); return b;
  }
  // The height something would land on: the ground, or a solid block just below it.
  under(x, y, z) { const W = this.world, X = Math.floor(x), Z = Math.floor(z), Y = Math.floor(y), id = W.get(X, Y, Z); let f = surfaceY(W, x, z); if (OPAQUE[id] && !isLeaf(id) && !isLog(id) && Y + 1 - y < 0.7) f = Math.max(f, Y + 1); return f; }
  step(b, dt) {
    if ((b.t += dt) > b.life) return false; if (b.sleep) return true; const W = this.world, M = b.M; b.on = Math.max(0, b.on - dt); turn(b.q, M);
    b.vy -= G * dt; const X = Math.floor(b.x), Z = Math.floor(b.z), water = b.y < TOP + b.h[1] && W.isWater(X, Z);
    if (water) {
      if (!b.wet) { b.wet = true; const big = Math.min(1.6, (b.h[0] + b.h[1] + b.h[2]) * 0.8); if (b.vy < -2) { if (big > 0.35) this.splash(b.x, b.z, big); else this.ring(b.x, b.z, 0.2); } }
      const deep = Math.min(1, (TOP + b.h[1] * 0.6 - b.y) / (b.h[1] * 2)), drag = Math.exp(-dt * (b.light ? 2.4 : 3.4)); b.vy += dt * G * deep * (b.light ? 1.75 : 0.62); b.vx *= drag; b.vy *= drag; b.vz *= drag; b.wx *= drag; b.wy *= drag; b.wz *= drag; if (b.light) { b.vx += Math.sin(b.t * 0.9 + b.x) * dt * 0.3; b.wz += Math.sin(b.t * 1.7) * dt * 0.8; }
    }
    // walls turn it back
    const ax = b.x + Math.sign(b.vx) * (b.h[0] + 0.05), az = b.z + Math.sign(b.vz) * (b.h[2] + 0.05), wall = (x, z) => { const id = W.get(Math.floor(x), Math.floor(b.y + 0.4), Math.floor(z)); return OPAQUE[id] && !isLeaf(id); }; if (!wall(b.x, b.z)) { if (wall(ax, b.z)) { b.vx *= -0.35; b.wz += b.vy * 0.4; } if (wall(b.x, az)) { b.vz *= -0.35; b.wx -= b.vy * 0.4; } }
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; spin(b.q, b.wx, b.wy, b.wz, dt);
    const f = this.under(b.x, b.y, b.z), R = b.h[0] + b.h[1] + b.h[2]; if (b.y - R > f) return true;
    // find the lowest corner against the slope of the land, and push back through it
    const e = 0.45, nx = f - this.under(b.x + e, b.y, b.z), nz = f - this.under(b.x, b.y, b.z + e); let ny = e, l = Math.hypot(nx, ny, nz); const N = Math.abs(nx) > 1 || Math.abs(nz) > 1 ? [0, 1, 0] : [nx / l, ny / l, nz / l]; turn(b.q, M);
    const see = (x, y, z) => { const d = x * N[0] + (b.y + y - f) * N[1] + z * N[2]; if (d < 0) { const w = -d; px += x * w; py += y * w; pz += z * w; n += w; if (w > deep) deep = w; } };
    let deep = 0, n = 0, px = 0, py = 0, pz = 0; if (b.log) { const ax = M[1], ay = M[5], az = M[9], c = ax * N[0] + ay * N[1] + az * N[2]; let rx = c * ax - N[0], ry = c * ay - N[1], rz = c * az - N[2]; const q = Math.hypot(rx, ry, rz) || 1, r = b.h[0] / q; rx *= r; ry *= r; rz *= r; for (const e of [-1, 1]) see(ax * b.h[1] * e + rx, ay * b.h[1] * e + ry, az * b.h[1] * e + rz); } else for (let i = 0; i < 8; i++) { const hx = i & 1 ? b.h[0] : -b.h[0], hy = i & 2 ? b.h[1] : -b.h[1], hz = i & 4 ? b.h[2] : -b.h[2], x = M[0] * hx + M[1] * hy + M[2] * hz, y = M[4] * hx + M[5] * hy + M[6] * hz, z = M[8] * hx + M[9] * hy + M[10] * hz; see(x, y, z); }
    if (!n) return true; px /= n; py /= n; pz /= n; b.y += deep * 0.8 * N[1];
    const vx = b.vx + b.wy * pz - b.wz * py, vy = b.vy + b.wz * px - b.wx * pz, vz = b.vz + b.wx * py - b.wy * px, vn = vx * N[0] + vy * N[1] + vz * N[2];
    if (vn < 0) {
      const hit = -vn, cx = py * N[2] - pz * N[1], cy = pz * N[0] - px * N[2], cz = px * N[1] - py * N[0], j = (1 + (hit > 1.2 ? b.e : 0)) * hit / (1 + (cx * cx + cy * cy + cz * cz) * b.I * 4); this.push(b, px, py, pz, N[0] * j, N[1] * j, N[2] * j);
      const tx = vx - vn * N[0], ty = vy - vn * N[1], tz = vz - vn * N[2], s = Math.hypot(tx, ty, tz); if (s > 0.01) { const k = Math.min(0.6 * j, s * 0.45) / s; this.push(b, px, py, pz, -tx * k, -ty * k, -tz * k); }
      if (hit > 4 && b.hits++ < 2 && R > 0.5) this.a.puff(b.x, f + 0.1, b.z, 2, DUST, { g: 0.2, up: 0.7, v: 1.6, s: 0.35, grow: 0.8, life: 1 });
    }
    b.on = 0.1; const damp = Math.exp(-dt * (b.log ? 0.7 : 2.6)); b.wx *= damp; b.wy *= damp; b.wz *= damp; b.vx *= Math.exp(-dt * (b.log ? 0.35 : 1)); b.vz *= Math.exp(-dt * (b.log ? 0.35 : 1)); return true;
  }
  // Loose pieces strike, push and come to rest on one another. Each looks for the other's corners inside its own box.
  meet(dt) {
    const L = this.bodies, grid = this.grid ??= new Map(); grid.clear(); for (const b of L) if (b.R > 0.2) { const k = Math.floor(b.x / 1.5) * 73856093 ^ Math.floor(b.y / 1.5) * 19349663 ^ Math.floor(b.z / 1.5) * 83492791; (grid.get(k) ?? grid.set(k, []).get(k)).push(b); b.seen = 0; }
    let tag = 0; for (const a of L) { if (a.sleep || a.R <= 0.2) continue; a.seen = ++tag; const X = Math.floor(a.x / 1.5), Y = Math.floor(a.y / 1.5), Z = Math.floor(a.z / 1.5); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) for (const b of grid.get((X + i) * 73856093 ^ (Y + j) * 19349663 ^ (Z + k) * 83492791) ?? []) { if (b === a || (b.seen && !b.sleep && b.seen < a.seen)) continue; const d = a.R + b.R, x = a.x - b.x, y = a.y - b.y, z = a.z - b.z; if (x * x + y * y + z * z < d * d) { this.hit(a, b); this.hit(b, a); } } }
    for (const b of L) { if (b.sleep) continue; if (b.on > 0 && Math.hypot(b.vx, b.vy, b.vz) < 0.55 && Math.hypot(b.wx, b.wy, b.wz) < 0.7) { if ((b.still += dt) > 0.35) { b.sleep = true; b.vx = b.vy = b.vz = b.wx = b.wy = b.wz = 0; } } else b.still = 0; }
  }
  hit(a, b) { // corners of a inside b
    const A = a.M, C = b.M; let n = 0, px = 0, py = 0, pz = 0, best = 9, nx = 0, ny = 0, nz = 0; for (let i = 0; i < 9; i++) {
      const k = a.log ? 0.72 : 1, hx = i === 8 ? 0 : (i & 1 ? a.h[0] : -a.h[0]) * k, hy = i === 8 ? 0 : i & 2 ? a.h[1] : -a.h[1], hz = i === 8 ? 0 : (i & 4 ? a.h[2] : -a.h[2]) * k, x = a.x + A[0] * hx + A[1] * hy + A[2] * hz, y = a.y + A[4] * hx + A[5] * hy + A[6] * hz, z = a.z + A[8] * hx + A[9] * hy + A[10] * hz, dx = x - b.x, dy = y - b.y, dz = z - b.z;
      const u = C[0] * dx + C[4] * dy + C[8] * dz, v = C[1] * dx + C[5] * dy + C[9] * dz, w = C[2] * dx + C[6] * dy + C[10] * dz, pu = b.h[0] - Math.abs(u), pv = b.h[1] - Math.abs(v), pw = b.h[2] - Math.abs(w); if (pu <= 0 || pv <= 0 || pw <= 0) continue; n++; px += x; py += y; pz += z;
      const c = pu < pv && pu < pw ? 0 : pv < pw ? 1 : 2, p = [pu, pv, pw][c], s = Math.sign([u, v, w][c]) || 1; if (p < best) { best = p; nx = C[c] * s; ny = C[4 + c] * s; nz = C[8 + c] * s; }
    }
    if (!n) return; px /= n; py /= n; pz /= n; const ax = px - a.x, ay = py - a.y, az = pz - a.z, bx = px - b.x, by = py - b.y, bz = pz - b.z, vx = a.vx + a.wy * az - a.wz * ay - (b.vx + b.wy * bz - b.wz * by), vy = a.vy + a.wz * ax - a.wx * az - (b.vy + b.wz * bx - b.wx * bz), vz = a.vz + a.wx * ay - a.wy * ax - (b.vz + b.wx * by - b.wy * bx), vn = vx * nx + vy * ny + vz * nz;
    if (vn < -0.9) { for (const o of [a, b]) if (o.sleep) { o.sleep = false; o.still = 0; } } const ia = a.sleep ? 0 : 1 / a.m, ib = b.sleep ? 0 : 1 / b.m, sum = ia + ib; if (!sum) return; const fix = Math.min(0.12, best * 0.45) / sum; a.x += nx * fix * ia; a.y += ny * fix * ia; a.z += nz * fix * ia; b.x -= nx * fix * ib; b.y -= ny * fix * ib; b.z -= nz * fix * ib; if (ny > 0.3) a.on = 0.1; else if (ny < -0.3) b.on = 0.1;
    if (vn >= 0) return; const arm = (o, x, y, z) => { const p = y * nz - z * ny, q = z * nx - x * nz, r = x * ny - y * nx; return (p * p + q * q + r * r) * o.I * 4; }, j = -vn * (vn < -1.4 ? 1.2 : 1) / (ia * (1 + arm(a, ax, ay, az)) + ib * (1 + arm(b, bx, by, bz))), tx = vx - vn * nx, ty = vy - vn * ny, tz = vz - vn * nz, s = Math.hypot(tx, ty, tz), k = s > 0.01 ? Math.min(0.55 * j, s * 0.35 / sum) / s : 0, X = nx * j - tx * k, Y = ny * j - ty * k, Z = nz * j - tz * k;
    if (ia) this.push(a, ax, ay, az, X * ia, Y * ia, Z * ia); if (ib) this.push(b, bx, by, bz, -X * ib, -Y * ib, -Z * ib);
  }
  // A roof gives way: rafters and tiles come down through the house and pile up inside it.
  collapse(b, q) { const n = Math.min(26, 6 + (q.cells.length / 5 | 0)); for (let i = 0; i < n; i++) { const [x, y, z, id] = q.cells[(Math.random() * q.cells.length) | 0], X = b.x + x + 0.5, Y = b.y + y + 1.6, Z = b.z + z + 0.5; if (i % 3 === 0) this.add(X, Y, Z, 0.18, 0.18, 1.3 + Math.random() * 1.2, B.TIMBER, { vy: 0.4, vx: rnd(1.2), vz: rnd(1.2), spin: 2.5, life: 10 + Math.random() * 6 }); else this.add(X, Y, Z, 0.5 + Math.random() * 0.4, 0.12, 0.45 + Math.random() * 0.35, id, { vy: 0.5, vx: rnd(1.8), vz: rnd(1.8), spin: 4, life: 9 + Math.random() * 6, slab: true }); if (i % 2) this.a.puff(X, Y - 1, Z, 1, DUST, { g: 0.3, up: 0.8, v: 1.8, s: 0.7, grow: 1.2, life: 2.2 }); } if (this.a.dist < 120) this.a.shake = Math.max(this.a.shake, 0.1); }
  push(b, px, py, pz, jx, jy, jz) { const k = b.I * 4; b.vx += jx; b.vy += jy; b.vz += jz; b.wx += (py * jz - pz * jy) * k; b.wy += (pz * jx - px * jz) * k; b.wz += (px * jy - py * jx) * k; }
  shatter(x, y, z, id, wind) {
    const o = () => ({ vx: rnd(wind ? 9 : 2.6), vy: (wind ? 6 : 1) + Math.random() * (wind ? 8 : 3), vz: rnd(wind ? 9 : 2.6), spin: wind ? 11 : 6 }), long = LIGHT[id]; this.add(x, y, z, long ? 0.34 : 0.62, long ? 0.24 : 0.5, long ? 1.1 : 0.58, id, o()); for (let i = 0; i < 2; i++) this.add(x + rnd(0.3), y + rnd(0.3), z + rnd(0.3), 0.16 + Math.random() * 0.2, 0.14 + Math.random() * 0.16, 0.2 + Math.random() * 0.24, id, o());
    this.a.puff(x, y, z, 2, DUST, { g: 0.4, up: 0.9, v: 1.6, s: 0.5, grow: 0.9, life: 1.5 });
  }
  chips(x, y, z, id, n, o = {}) { for (let i = 0; i < n; i++) this.add(x + rnd(0.25), y + rnd(0.2), z + rnd(0.25), 0.1 + Math.random() * 0.2, 0.09 + Math.random() * 0.13, 0.1 + Math.random() * 0.22, id, { vx: rnd(2.6), vz: rnd(2.6), vy: 2 + Math.random() * 2.4, spin: 9, life: 2.5 + Math.random() * 2, ...o }); }
  // ---- trees
  fell(e, terrain, sound) {
    const s = this.slots.find((q) => !q.busy), type = e.sap ? 'sapling' : e.type, blocks = treeBlocks(type, e.sap ? 0 : e.v ?? 0); let L = 1, crown = 99, wide = 0, log = 0, fat = 0; const leafy = new Set(); for (const [x, y, z, id] of blocks) if (isLeaf(id)) { crown = Math.min(crown, y); wide = Math.max(wide, Math.hypot(x, z)); leafy.add(id); L = Math.max(L, y); } else { if (y > L) L = y; if (!log) log = id; if (y === 2) fat++; }
    const cols = leafy.size ? [...leafy].map((i) => blockColor[i]) : [blockColor[log || B.LEAF]]; if (!s || e.sap || !terrain || L < 3) { this.a.puff(e.x + 0.5, e.y + 1 + L * 0.5, e.z + 0.5, 14, cols, { s: 0.3, spread: 2.4, tall: L * 0.6, v: 3, up: 1, life: 1.4 }); return; }
    // fall away from the axe, towards the clearest ground
    const W = this.world, a0 = e.dx || e.dz ? Math.atan2(e.dz, e.dx) : Math.random() * 6.283; let a = a0, best = 1e9; if (!e.wind) for (const d of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.4, -2.4, 3.1]) { let c = Math.abs(d) * 1.2; for (let i = 3; i <= L; i += 1.5) { const x = Math.floor(e.x + 0.5 + Math.cos(a0 + d) * i), z = Math.floor(e.z + 0.5 + Math.sin(a0 + d) * i); if (W.occAt(x, z)) c += 2; c += Math.max(0, W.groundAt(x, z) - e.y - 1) * 0.6; } if (c < best) { best = c; a = a0 + d; } }
    s.busy = true; const mid = fat > 2 ? 1 : 0.5, t = { s, x: e.x + mid, y: e.y + 1.55, z: e.z + mid, dx: Math.cos(a), dz: Math.sin(a), L, crown, wide, log: log || B.LOG, fat: fat > 2 ? 2 : 1, cols, th: 0.025, w: e.wind ? 0.9 : 0.12, hits: 0, rest: 0, shrink: 0, wind: e.wind, meshes: [], sound, creak: 0, floors: null, ready: false };
    this.trees.push(t); this.stumps.push({ x: t.x, y: e.y + 1, z: t.z, r: 0.42 * t.fat, col: blockColor[t.log], t: 0 }); if (this.stumps.length > 40) this.stumps.shift(); this.chips(t.x, t.y, t.z, B.PLANK, 5); sound?.tick('creak');
    terrain.topple(e, blocks, (d) => { if (!s.busy || !this.trees.includes(t)) return; for (const k of ['solid', 'leaf']) { if (!d[k].n) continue; const m = terrain.meshOf(d[k], s[k], k); s.home.value.makeScale(1 / 64, 1 / 64, 1 / 64).setPosition(e.x - 20, -4, e.z - 20); m.matrix.copy(s.home.value); m.matrixAutoUpdate = false; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.customDepthMaterial = k === 'leaf' ? terrain.leafDepth : terrain.depth; terrain.group.add(m); t.meshes.push([k, m]); } t.ready = true; });
  }
  drop(t) { t.s.busy = false; for (const [, m] of t.meshes) { m.parent?.remove(m); m.geometry.index = null; m.geometry.dispose(); } t.meshes = []; }
  tree(t, dt) {
    if (!t.ready) return true; const W = this.world, S = Math.sin(t.th), C = Math.cos(t.th), at = (s) => [t.x + t.dx * S * s, t.y + C * s, t.z + t.dz * S * s];
    if (t.rest === 0) {
      // a tall rod on a hinge, held back a little by the air in its leaves
      const air = 0.05 + t.wide * 0.035; t.w += (1.5 * G / t.L * S - air * t.w * Math.abs(t.w)) * dt; t.th += t.w * dt; if (t.th > 0.12 && t.creak++ === 0) t.sound?.tick('creak', t.x, t.z);
      if (t.w > 0.5 && t.crown < 50 && Math.random() < dt * 34) { const [x, y, z] = at(t.crown + Math.random() * (t.L - t.crown)); this.leaves(t, x, y, z, 1, 1.4); }
      let deep = 0, where = t.L; for (const k of [0.35, 0.55, 0.75, 0.9, 1]) { const s = t.L * k, [x, y, z] = at(s), wet = W.isWater(Math.floor(x), Math.floor(z)), g = wet ? TOP - 0.2 : surfaceY(W, x, z), pad = s >= t.crown ? Math.min(1.7, t.wide * 0.42) : 0.4, d = (g + pad - y) / s; if (d > deep) { deep = d; where = s; } }
      if (deep > 0 && t.w > 0) {
        const v = t.w * t.L; t.th -= Math.min(0.06, deep); if (t.hits++ < 3 && v > 1.4) this.crash(t, at, Math.min(1, v / 14)); t.w *= t.hits > 4 ? 0 : -(t.crown < 50 ? 0.24 : 0.16); if (Math.abs(t.w) < 0.12) t.rest = 0.001;
      }
      if (t.th > 2.3) t.rest = 0.001;
    } else {
      t.rest += dt; if (t.rest > 4) { const k = Math.min(1, (t.rest - 4) / 1.6); t.shrink = k * k; if (t.crown < 50 && Math.random() < dt * 26) { const [x, y, z] = at(t.crown + Math.random() * (t.L - t.crown)); this.leaves(t, x + rnd(1.4), y + rnd(0.6), z + rnd(1.4), 1, 1); } if (k >= 1) { this.saw(t, at); this.drop(t); return false; } }
    }
    const P = V.set(t.x, t.y, t.z), R = t.s.turn.value.makeRotationAxis(AX.set(t.dz, 0, -t.dx), t.th), sq = 1 - t.shrink * 0.93; for (const [k, m] of t.meshes) { m.matrix.makeTranslation(P.x, P.y, P.z).multiply(R); if (k === 'leaf' && sq < 1) m.matrix.multiply(Q.makeScale(sq, 1, sq)); m.matrix.multiply(Q.makeTranslation(-P.x, -P.y, -P.z)).multiply(t.s.home.value); m.matrixWorldNeedsUpdate = true; } return true;
  }
  leaves(t, x, y, z, n, v) { this.a.puff(x, y, z, n, t.cols, { s: 0.2, v: 2.4 * v, up: 1.2 * v, g: -5.2, spread: 1.6, tall: 1, life: 1.8, flutter: 1 }); }
  crash(t, at, p) {
    const A = this.a; let wet = 0; for (let s = 1.5; s <= t.L; s += 1.5) { const [x, , z] = at(s); if (this.world.isWater(Math.floor(x), Math.floor(z))) { if (wet++ % 2 === 0) this.splash(x, z, 1.5 * p); } else A.puff(x, surfaceY(this.world, x, z) + 0.2, z, Math.ceil(4 * p), DUST, { g: 0.25, up: 0.9 * p, v: 5 * p, s: 0.6, grow: 1.3, life: 1.9, spread: 1.2 }); }
    if (t.crown < 50) for (let i = 0; i < 9 * p + 2; i++) { const [x, y, z] = at(t.crown + Math.random() * (t.L - t.crown)); this.leaves(t, x + rnd(t.wide * 0.6), y + 0.4, z + rnd(t.wide * 0.6), 4, 1 + p * 1.7); }
    for (let i = 0; i < 4 * p; i++) { const [x, y, z] = at(t.L * (0.4 + Math.random() * 0.6)); this.add(x, y + 0.4, z, 0.1, 0.1, 0.7 + Math.random() * 0.5, t.log, { vx: rnd(3), vz: rnd(3), vy: 2.5 + Math.random() * 3 * p, life: 4 }); }
    if (A.dist < 130) A.shake = Math.max(A.shake, 0.16 * p); t.sound?.tick(t.hits < 2 ? 'fell' : 'thud', t.x, t.z);
  }
  // The trunk is sawn where it lies, and the logs roll apart.
  saw(t, at) { const n = Math.max(1, Math.min(6, Math.round((Math.min(t.L, 14) - 1) / 2.1))), h = t.th / 2, sn = Math.sin(h), q = [t.dz * sn, 0, -t.dx * sn, Math.cos(h)]; for (let i = 0; i < n; i++) { const [x, y, z] = at(1.2 + i * 2.1); this.add(x, y + 0.1, z, 0.7 * t.fat, 1.95, 0.7 * t.fat, t.log, { q: q.slice(), vx: rnd(0.7) + t.dz * (i % 2 ? 0.9 : -0.9), vz: rnd(0.7) - t.dx * (i % 2 ? 0.9 : -0.9), vy: 1.1, spin: 0.7, log: true, life: 7 + Math.random() * 3, e: 0.15 }); } }
  update(dt, sp) {
    this.fr = Math.min(3, dt * 60);
    const A = this.a, h = Math.min(0.05, dt) * Math.min(2, sp), n = h > 0.017 ? Math.ceil(h / 0.017) : 1; for (let i = 0; i < n; i++) { this.trees = this.trees.filter((t) => this.tree(t, h / n)); const m = this.bodies.length; this.bodies = this.bodies.filter((b) => this.step(b, h / n) || (this.gone = b, false)); if (this.bodies.length < m) for (const b of this.bodies) if (b.sleep && b.t < b.life && Math.hypot(b.x - this.gone.x, b.y - this.gone.y, b.z - this.gone.z) < b.R + this.gone.R + 0.2) { b.sleep = false; b.still = 0; } this.meet(h / n); }
    for (const b of this.bodies) { if (!A.inside(b.x, b.z, 0.5)) continue; const k = Math.min(1, (b.life - b.t) / 0.7); turn(b.q, M); M[3] = b.x; M[7] = b.y; M[11] = b.z; if (b.log) { A.l.put(M, 0, 0, 0, b.h[0] * 2 * k, b.h[1] * 2 * k, b.h[2] * 2 * k, b.col, b.mul); for (const s of [-1, 1]) A.l.put(M, 0, s * b.h[1] * k, 0, b.h[0] * 1.7 * k, 0.03, b.h[2] * 1.7 * k, RING); } else (b.light || b.slab ? A.b : A.c).put(M, 0, 0, 0, b.h[0] * 2 * k, b.h[1] * 2 * k, b.h[2] * 2 * k, b.col, b.mul); }
    this.stumps = this.stumps.filter((s) => (s.t += h) < 75); for (const s of this.stumps) { if (!A.inside(s.x, s.z, 1)) continue; const k = Math.min(1, (75 - s.t) / 6), r = s.r * 2; A.l.box(s.x, s.y + 0.27 * k, s.z, r * 1.12, 0.62 * k, r * 1.12, s.col); A.l.box(s.x, s.y + 0.59 * k, s.z, r * 0.94, 0.04, r * 0.94, RING); }
  }
}
const V = new THREE.Vector3(), AX = new THREE.Vector3(), Q = new THREE.Matrix4(), DROP = [new THREE.Color(0xdff2f8), new THREE.Color(0xa9d8e6)], DUST = [new THREE.Color(0xc9b797), new THREE.Color(0xb5a78d)];
function norm(q) { const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1; q[0] /= l; q[1] /= l; q[2] /= l; q[3] /= l; }
function spin(q, x, y, z, dt) { const [a, b, c, d] = q, h = dt / 2; q[0] += h * (x * d + y * c - z * b); q[1] += h * (y * d + z * a - x * c); q[2] += h * (z * d + x * b - y * a); q[3] -= h * (x * a + y * b + z * c); norm(q); }
function turn([x, y, z, w], m) { m[0] = 1 - 2 * (y * y + z * z); m[1] = 2 * (x * y - z * w); m[2] = 2 * (x * z + y * w); m[4] = 2 * (x * y + z * w); m[5] = 1 - 2 * (x * x + z * z); m[6] = 2 * (y * z - x * w); m[8] = 2 * (x * z - y * w); m[9] = 2 * (y * z + x * w); m[10] = 1 - 2 * (x * x + y * y); }
for (const c of DROP) c.drop = true;
