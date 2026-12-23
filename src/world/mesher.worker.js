// Turns a chunk into geometry off the main thread. The simulation's cells go in; out come a smooth
// land, leaf clusters, round trunks, grass blades and buildings with real roofs, windows and doors.
import { OPAQUE, DECO, B, BLOCKS, isLeaf, isLog } from './blocks.js';
import { land, NAT } from './surface.js';
import { Arch } from './arch.js';
import PALM from '../models/palm.json';
const CS = 32, P = 34, G = 36, S = 16, BIAS = 64; // shapes are thought out in 1/16 of a cell and stored in 1/64, shifted so nothing goes below zero
const SX = 1, SZ = P, SY = P * P;
const AX = [[0, SX, SY, SZ, 0, 1, 2, 1], [1, -SX, SY, SZ, 0, 1, 2, -1], [2, SY, SZ, SX, 1, 2, 0, 1], [3, -SY, SZ, SX, 1, 2, 0, -1], [4, SZ, SX, SY, 2, 0, 1, 1], [5, -SZ, SX, SY, 2, 0, 1, -1]];
const ROOF = new Uint8Array(256); for (const k of ['THATCH', 'ROOFRED', 'ROOFBLUE', 'ROOFGREEN', 'SLATE', 'TERRA', 'HIDE', 'HIDED', 'COPPER', 'PALM']) ROOF[B[k]] = 1; ROOF[B.PALM] = 0;
const LEAFY = new Uint8Array(256), LOGGY = new Uint8Array(256), GRASSY = new Uint8Array(256); for (const b of BLOCKS) { LEAFY[b.id] = +(isLeaf(b.id) || b.id === B.BUSH); LOGGY[b.id] = +isLog(b.id); } GRASSY[B.GRASS] = GRASSY[B.GRASS2] = GRASSY[B.GRASSDRY] = 1;
// what the shader cuts out of a card: 0 nothing, 1 broad leaves, 2 needles and fronds, 3 flower, 4 seed head, 5 shaded heart of a tree
const M = { SOLID: 0, LEAF: 1, FROND: 2, FLOWER: 3, SEED: 4, CORE: 5 };
// A unit normal squeezed into 16 bits (octahedral, y up). 0 means "use the face direction".
function pack(x, y, z) { const l = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; let a = x / l, b = z / l; if (y < 0) { const q = a; a = (1 - Math.abs(b)) * (a < 0 ? -1 : 1); b = (1 - Math.abs(q)) * (b < 0 ? -1 : 1); } return (Math.round(a * 127 + 128) << 8) | Math.round(b * 127 + 128); }
const UP = pack(0, 1, 0);
class Buf {
  constructor() { this.cap = 8192; this.pos = new Uint16Array(this.cap * 4); this.dat = new Uint8Array(this.cap * 4); this.n = 0; }
  v(x, y, z, a, b, c, d, nn = 0) {
    if (this.n === this.cap) { this.cap *= 2; const p = new Uint16Array(this.cap * 4), q = new Uint8Array(this.cap * 4); p.set(this.pos); q.set(this.dat); this.pos = p; this.dat = q; }
    const i = this.n++ * 4; this.pos[i] = (x + BIAS) * 4 + 0.5; this.pos[i + 1] = (y + BIAS) * 4 + 0.5; this.pos[i + 2] = (z + BIAS) * 4 + 0.5; this.pos[i + 3] = nn; this.dat[i] = a; this.dat[i + 1] = b; this.dat[i + 2] = c; this.dat[i + 3] = d;
  }
  out() { return { pos: this.pos.slice(0, this.n * 4), dat: this.dat.slice(0, this.n * 4), n: this.n }; }
}
const c4 = [[0, 0], [1, 0], [1, 1], [0, 1]], o = [0, 0, 0], FULL = [3, 3, 3, 3];
function quad(buf, dir, u, v, sign, base, w, h, id, ao, extra, nn) {
  let ord = sign > 0 ? [0, 1, 2, 3] : [0, 3, 2, 1]; if (ao[ord[0]] + ao[ord[2]] < ao[ord[1]] + ao[ord[3]]) ord = [ord[1], ord[2], ord[3], ord[0]];
  for (const k of ord) { o[0] = base[0]; o[1] = base[1]; o[2] = base[2]; o[u] += c4[k][0] * w; o[v] += c4[k][1] * h; buf.v(o[0], o[1], o[2], id, dir, ao[k], extra, nn); }
}
let OY = 0;
function box(buf, x, y, z, bx, by, bz, sx, sy, sz, id, sway = 0) {
  const b = [x * S + bx, y * S + by + OY, z * S + bz], s = [sx, sy, sz];
  for (const [dir, , , , a, u, v, sign] of AX) { if (dir === 3) continue; const q = b.slice(); if (sign > 0) q[a] += s[a]; quad(buf, dir, u, v, sign, q, s[u], s[v], id, FULL, sway << 4); }
}
const h3 = (x, y, z) => { let h = Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791); h = Math.imul(h ^ (h >>> 13), 1274126177); return (h ^ (h >>> 16)) >>> 0; };
const vnoise = (x, z, s) => { const X = Math.floor(x), Z = Math.floor(z); let u = x - X, v = z - Z; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const r = (i, j) => (h3(X + i, s, Z + j) & 1023) / 1023; return (r(0, 0) * (1 - u) + r(1, 0) * u) * (1 - v) + (r(0, 1) * (1 - u) + r(1, 1) * u) * v; };
const setOf = (...k) => { const a = new Uint8Array(256); for (const q of k) a[B[q]] = 1; return a; };
const RELIEF = setOf('TIMBER', 'MARBLE', 'SANDSTONE', 'COBBLE', 'CONCRETE', 'STEEL'), ROUND = setOf('PLANK', 'MARBLE', 'TIMBER', 'STEEL', 'IRON', 'WHITE', 'SANDSTONE', 'CLOTH', 'BIRCH'), STRAIGHT = setOf('PAVE', 'ASPHALT', 'ROADGLOW', 'SOIL', 'ROADCOB'), ORB = setOf('GOLD', 'GLOW', 'BELL', 'EMBER', 'SKY', 'RED'), SHUT = [B.ROOFGREEN, B.ROOFBLUE, B.DOOR, B.PLANKD];
let seed = 1; const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
// One tapering blade: a ribbon in two bends, so it arches instead of standing like a stick.
function blade(buf, x, y, z, len, wid, lean, a, id, mode = 0, sway = 9, ao = 3) {
  const c = Math.cos(a), s = Math.sin(a), px = -s * wid / 2, pz = c * wid / 2, mx = x + c * lean * 0.35, mz = z + s * lean * 0.35, my = y + len * 0.62, tx = x + c * lean, tz = z + s * lean, ty = y + len, nn = pack(-c * 0.35 * (lean > 0 ? 1 : 0), 1, -s * 0.35);
  buf.v(x - px, y, z - pz, id, 2, Math.max(1, ao - 1), mode, nn); buf.v(x + px, y, z + pz, id, 2, Math.max(1, ao - 1), mode, nn); buf.v(mx + px * 0.8, my, mz + pz * 0.8, id, 2, ao, mode | (sway >> 1) << 4, nn); buf.v(mx - px * 0.8, my, mz - pz * 0.8, id, 2, ao, mode | (sway >> 1) << 4, nn);
  if (len > 5) { buf.v(mx - px * 0.8, my, mz - pz * 0.8, id, 2, ao, mode | (sway >> 1) << 4, nn); buf.v(mx + px * 0.8, my, mz + pz * 0.8, id, 2, ao, mode | (sway >> 1) << 4, nn); buf.v(tx + px * 0.1, ty, tz + pz * 0.1, id, 2, 3, mode | sway << 4, nn); buf.v(tx - px * 0.1, ty, tz - pz * 0.1, id, 2, 3, mode | sway << 4, nn); }
}
// A square card centred on a point, facing (nx,ny,nz), lit as if its normal were (lx,ly,lz).
function card(buf, x, y, z, r, nx, ny, nz, lit, id, mode, ao, sway) {
  let l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; let ux, uy, uz; if (Math.abs(ny) > 0.9) { ux = 1; uy = 0; uz = 0; } else { ux = nz; uy = 0; uz = -nx; } const d = ux * nx + uy * ny + uz * nz; ux -= d * nx; uy -= d * ny; uz -= d * nz; l = Math.hypot(ux, uy, uz) || 1; ux *= r / l; uy *= r / l; uz *= r / l;
  const vx = ny * uz - nz * uy, vy = nz * ux - nx * uz, vz = nx * uy - ny * ux, e = mode | sway << 4;
  buf.v(x - ux - vx, y - uy - vy, z - uz - vz, id, 2, ao, e, lit); buf.v(x + ux - vx, y + uy - vy, z + uz - vz, id, 2, ao, e, lit); buf.v(x + ux + vx, y + uy + vy, z + uz + vz, id, 2, ao, e, lit); buf.v(x - ux + vx, y - uy + vy, z - uz + vz, id, 2, ao, e, lit);
}
function tube(buf, x, z, y0, y1, r0, r1, id, sides, ao = 3) {
  for (let i = 0; i < sides; i++) { const a = i / sides * 6.2832, b = (i + 1) / sides * 6.2832, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), na = pack(ca, 0.05, sa), nb = pack(cb, 0.05, sb), d = Math.abs(Math.cos((a + b) / 2)) > 0.7 ? 0 : 4;
    buf.v(x + ca * r0, y0, z + sa * r0, id, d, ao, 0, na); buf.v(x + ca * r1, y1, z + sa * r1, id, d, ao, 0, na); buf.v(x + cb * r1, y1, z + sb * r1, id, d, ao, 0, nb); buf.v(x + cb * r0, y0, z + sb * r0, id, d, ao, 0, nb); }
}
// A root flaring out of the foot of a trunk, and a bough climbing into the crown.
function limb(buf, ax, ay, az, bx, by, bz, r0, r1, id, sides) { const dx = bx - ax, dy = by - ay, dz = bz - az, l = Math.hypot(dx, dy, dz) || 1, h = Math.hypot(dx, dz) || 1, ux = -dz / h, uz = dx / h, vx = -dy * uz / l, vy = (dx * dx + dz * dz) / (h * l), vz = dy * ux / l, wx = -dx * dy / (h * l), wy = h / l, wz = -dz * dy / (h * l); void vx; void vy; void vz; for (let i = 0; i < sides; i++) { const f = (t) => { const c = Math.cos(t), s = Math.sin(t); return [ux * c + wx * s, wy * s, uz * c + wz * s]; }, n = f(i / sides * 6.2832), m = f((i + 1) / sides * 6.2832), a = pack(...n), b = pack(...m); buf.v(ax + n[0] * r0, ay + n[1] * r0, az + n[2] * r0, id, 0, 3, 0, a); buf.v(ax + m[0] * r0, ay + m[1] * r0, az + m[2] * r0, id, 0, 3, 0, b); buf.v(bx + m[0] * r1, by + m[1] * r1, bz + m[2] * r1, id, 0, 3, 0, b); buf.v(bx + n[0] * r1, by + n[1] * r1, bz + n[2] * r1, id, 0, 3, 0, a); } }
const root5 = (buf, x, y, z, a, len, id) => limb(buf, x, y + 7, z, x + Math.cos(a) * len, y - 2, z + Math.sin(a) * len, 4, 1, id, 5);
// The crown of a palm, modelled in Blender (tools/blender/palm.py): young fronds on top, full ones around, old ones hanging, nuts between.
function crown(leaf, solid, X, Y, Z, lod) {
  const put = (buf, Q, turn, tilt, k, id, ao, every = 1) => { const c = Math.cos(turn), s = Math.sin(turn), ct = Math.cos(tilt), st = Math.sin(tilt), f = k / 4, R = (x, y, z) => { const a = x * ct - y * st, b = x * st + y * ct; return [a * c - z * s, b, a * s + z * c]; }; for (let i = 0; i < Q.length; i++) { if (every > 1 && i > 5 && ((i - 6) >> 1) % every) continue; const q = Q[i], n = R(q[12], q[13], q[14]), nn = pack(...n); for (let j = 0; j < 12; j += 3) { const p = R(q[j], q[j + 1], q[j + 2]), far = Math.abs(q[j]) > 90 ? 6 : 2; buf.v(X + p[0] * f, Y + p[1] * f, Z + p[2] * f, id, 2, i < 6 ? 2 : ao, buf === leaf ? far << 4 : 0, nn); } } };
  const e = lod ? 2 : 1, ring = (Q, n, id, ao, at) => { const o = rnd() * 6.283; for (let i = 0; i < n; i++) put(leaf, Q, o + (i + (rnd() - 0.5) * 0.45) / n * 6.283, (rnd() - 0.5) * 0.36 + at, 0.88 + rnd() * 0.14, id, ao, e); };
  ring(PALM.young, lod ? 2 : 4, B.JLEAF2, 3, 0); ring(PALM.full, lod ? 6 : 7, B.PALM, 3, 0); ring(PALM.old, lod ? 3 : 5, B.ACACIA, 2, 0.05); if (!lod) put(solid, PALM.nuts, rnd() * 6, 0, 1, B.SAFFRON, 3);
}
function plant(buf, id, x, y, z, wx, wz) {
  const r = h3(wx, y, wz), a = r & 7, b = (r >> 3) & 7, X = x * S, Y = y * S + OY, Z = z * S; seed = r | 1; const at = () => 2 + rnd() * 12, turn = () => rnd() * 6.283;
  const tuft = (n, len, wid, lean, k = id, mode = 0) => { for (let i = 0; i < n; i++) blade(buf, X + at(), Y, Z + at(), len * (0.7 + rnd() * 0.6), wid, lean * (0.4 + rnd()), turn(), k, mode); };
  const flower = (px, pz, h, sz, k) => { const q = turn(), l = 1.5 * rnd(); blade(buf, X + px, Y, Z + pz, h, 1.1, l, q, B.TUFT2, 0, 7); card(buf, X + px + Math.cos(q) * l, Y + h, Z + pz + Math.sin(q) * l, sz, (rnd() - 0.5) * 0.9, 1, (rnd() - 0.5) * 0.9, UP, k, M.FLOWER, 3, 7); };
  switch (id) {
    case B.TUFT: case B.TUFT2: case B.DEADTUFT: tuft(9, 9, 1.4, 5); break;
    case B.TALLGRASS: tuft(11, 16, 1.3, 7); for (let i = 0; i < 2; i++) blade(buf, X + at(), Y + 9, Z + at(), 10, 2.2, 3, turn(), id, M.SEED, 13); break;
    case B.FERN: for (let i = 0; i < 7; i++) blade(buf, X + 8, Y, Z + 8, 6 + rnd() * 4, 5, 9 + rnd() * 3, i * 0.9 + rnd() * 0.5, id, M.FROND, 6); break;
    case B.LAVENDER: for (let i = 0; i < 6; i++) { const px = at(), pz = at(), h = 6 + rnd() * 4, q = turn(); blade(buf, X + px, Y, Z + pz, h, 0.9, 0.5, q, B.TUFT2, 0, 6); blade(buf, X + px, Y + h - 2, Z + pz, 7, 3, 1, q, id, M.SEED, 10); blade(buf, X + px, Y + h - 2, Z + pz, 7, 3, 1, q + 1.57, id, M.SEED, 10); } break;
    case B.SUNFLOWER: { const h = 15 + b, q = turn(); blade(buf, X + 8, Y, Z + 8, h, 1.6, 1, q, B.TUFT2, 0, 7); for (let i = 0; i < 3; i++) blade(buf, X + 8, Y + 3 + i * 3, Z + 8, 2, 4, 6, i * 2.1, B.TUFT2, 0, 5); card(buf, X + 8, Y + h, Z + 9, 5.4, 0.2, 0.75, 0.65, UP, id, M.FLOWER, 3, 7); break; }
    case B.FLOWERR: case B.FLOWERY: case B.FLOWERB: case B.FLOWERW: case B.FLOWERP: case B.ORCHID: tuft(3, 6, 1.2, 4, B.TUFT); for (let i = 0; i < 2 + (a & 1) + (b > 4 ? 1 : 0); i++) flower(at(), at(), 5 + rnd() * 6, id === B.ORCHID ? 3.1 : 2.3 + rnd() * 0.7, id); break;
    case B.REED: tuft(8, 19, 1.4, 4); for (let i = 0; i < 2; i++) { const px = at(), pz = at(); tube(buf, X + px, Z + pz, Y, Y + 18, 0.6, 0.5, id, 3); tube(buf, X + px, Z + pz, Y + 17, Y + 22, 1.3, 1.2, B.PLANKD, 5); } break;
    case B.SHROOM: for (let i = 0; i < 2 + (a & 1); i++) { const px = at(), pz = at(), h = 2 + rnd() * 3; tube(buf, X + px, Z + pz, Y, Y + h, 0.9, 0.8, B.CLOTH, 5); tube(buf, X + px, Z + pz, Y + h, Y + h + 1.6, 2.6, 0.5, id, 7); } break;
    case B.PEBBLE: for (let i = 0; i < 3; i++) { const px = at(), pz = at(), q = 1.5 + rnd() * 2; tube(buf, X + px, Z + pz, Y - 1, Y + q * 0.6, q, q * 0.8, id, 6); tube(buf, X + px, Z + pz, Y + q * 0.6, Y + q, q * 0.8, 0.2, id, 6); } break;
    case B.LILY: card(buf, X + 8, Y + 0.6, Z + 8, 6.5, 0, 1, 0, UP, id, M.FLOWER, 3, 0); if (r & 256) card(buf, X + 9, Y + 3, Z + 7, 3, 0.2, 1, 0.2, UP, B.FLOWERP, M.FLOWER, 3, 0); break;
    case B.CROP1: tuft(8, 5, 1.3, 2); break;
    case B.CROP2: tuft(14, 12, 1.5, 3); break;
    case B.CROP3: for (let i = 0; i < 9; i++) { const px = at(), pz = at(), q = turn(), h = 11 + rnd() * 3; blade(buf, X + px, Y, Z + pz, h, 1, 1, q, id, 0, 7); blade(buf, X + px, Y + h - 2, Z + pz, 6, 2.6, 2.5, q, id, M.SEED, 12); } break;
    case B.POST: tube(buf, X + 8, Z + 8, Y, Y + 14, 1.6, 1.5, id, 6); box(buf, x, y, z, 0, 5, 7.4, 16, 1.4, 1, id); box(buf, x, y, z, 0, 10, 7.4, 16, 1.4, 1, id); break;
    case B.LAMPPOST: tube(buf, X + 8, Z + 8, Y, Y + 3, 2, 1.2, id, 8); tube(buf, X + 8, Z + 8, Y + 3, Y + 16, 0.9, 0.8, id, 6); break;
    default: box(buf, x, y, z, 4, 0, 4, 8, 8, 8, id);
  }
}
self.onmessage = ({ data: m }) => {
  const { vox, maxY, ox, oz, gnd, srf, hard, lod } = m, solid = new Buf(), deco = new Buf(), water = new Buf(), leaf = new Buf();
  // depth in 1/16 blocks, averaged over the four cells that meet at a corner, so the bed slopes away smoothly
  const deep1 = (i) => { if (vox[i] !== B.WATER) return vox[i] === B.FALLS ? 2 : 0; let d = 1; while (d < 8 && vox[i - d * SY] === B.WATER) d++; return d; }, deepAt = (p, a, b) => { const i = p + (a - 1) * SX + (b - 1) * SZ; return Math.round((deep1(i) + deep1(i + SX) + deep1(i + SZ) + deep1(i + SX + SZ)) * 4); };
  const top = maxY + 1, O = SZ + SX, N = lod ? 2 : 3, gi = (x, z) => (z + 2) * G + x + 2; // cell coordinates run from -2 to 33
  const hAt = (x, z) => gnd[gi(x, z)] + 1, hardAt = (x, z) => hard[gi(x, z)];
  // ---- what shape each block takes: 1 full cube, 2 leaves, 3 round post, 4 roof, 5 window
  const kind = new Uint8Array(vox.length), full = (i) => kind[i] === 1, wallAt = (i) => OPAQUE[vox[i]] && !ROOF[vox[i]] && !LEAFY[vox[i]];
  for (let y = 0; y <= top; y++) for (let z = 0; z < P; z++) for (let x = 0; x < P; x++) {
    const p = y * SY + z * SZ + x, id = vox[p]; if (!OPAQUE[id]) continue; let k = 1;
    if (LEAFY[id]) k = 2; else if (id === B.LAMP) { k = 6; if (x > 0 && x < 33 && z > 0 && z < 33) { box(solid, x - 1, y, z - 1, 5, 4, 5, 6, 7, 6, id); box(solid, x - 1, y, z - 1, 4, 11, 4, 8, 1.5, 8, B.IRON); box(solid, x - 1, y, z - 1, 4.4, 3, 4.4, 7.2, 1, 7.2, B.IRON); if (vox[p - SY] !== B.LAMPPOST) { const q = OPAQUE[vox[p - SZ]] ? 1 : 0; box(solid, x - 1, y, z - 1, 7.4, 12, q ? 0 : 7.4, 1.2, 1.2, q ? 8 : 1.2, B.IRON); } } }
    else if (id === B.WINDOW) k = 5; else if (id === B.DOOR || (id === B.ROOFGREEN && x > 0 && x < 33 && z > 0 && z < 33 && ((wallAt(p - SX) && wallAt(p + SX)) || (wallAt(p - SZ) && wallAt(p + SZ))) && (vox[p + SX] === 0 || vox[p - SX] === 0 || vox[p + SZ] === 0 || vox[p - SZ] === 0))) k = 8; else if (id === B.HAY && !(OPAQUE[vox[p + SY]])) k = 9; else if (ROOF[id] && !(OPAQUE[vox[p + SY]] && !LEAFY[vox[p + SY]]) && y > gnd[gi(x - 1, z - 1)]) k = 4;
    else if (LOGGY[id] || (ROUND[id] && y > gnd[gi(x - 1, z - 1)] && (vox[p + SY] === id || vox[p - SY] === id || vox[p + SY] === B.PALM))) {
      const near = (i) => { const q = vox[i]; return OPAQUE[q] && !LEAFY[q] && !LOGGY[q]; }; if (y > gnd[gi(x - 1, z - 1)] && !((x > 0 && near(p - SX)) || (x < 33 && near(p + SX)) || (z > 0 && near(p - SZ)) || (z < 33 && near(p + SZ)))) k = 3;
    }
    if (k === 1 && ORB[id] && y > gnd[gi(x - 1, z - 1)] && x > 0 && x < 33 && z > 0 && z < 33) { let c = 0; for (const n of [SX, -SX, SZ, -SZ]) if (OPAQUE[vox[p + n]]) c++; if (c < 2 && !(OPAQUE[vox[p + SY]] && vox[p + SY] === id)) k = 7; }
    kind[p] = k;
  }
  for (let y = 5; y <= top; y++) for (let z = 0; z < P; z++) for (let x = 1; x < 33; x++) { const p = y * SY + z * SZ + x; if (vox[p] !== B.LOG || vox[p + SX] !== B.TIMBER || vox[p - SX] !== B.TIMBER || vox[p + SY] || vox[p + SX - SY] || vox[p - SX - SY]) continue; kind[p + SX] = kind[p - SX] = 10; for (let q = p; vox[q] === B.LOG && q > SY; q -= SY) kind[q] = 10; }
  // ---- the land: one height for every corner of a fine grid, shared by all that touch it
  const V = CS * N + 3, VH = new Float32Array(V * V), VA = new Uint8Array(V * V), vi = (i, j) => (j + 1) * V + i + 1;
  const tall = (x, z) => { const p = O + hAt(x, z) * SY + z * SZ + x; return x >= -1 && z >= -1 && x <= CS && z <= CS && (kind[p] === 1 || kind[p] === 5 || kind[p] === 8); };
  const lift = (h, x, z, slope) => { const wx = ox + x, wz = oz + z, a = 0.05 + 0.75 * Math.min(1, Math.max(0, (slope - 0.7) / 1.8)); return h + (vnoise(wx * 0.6, wz * 0.6, 7) - 0.5) * a * 1.6 + (vnoise(wx * 1.7, wz * 1.7, 9) - 0.5) * a * 0.7; };
  for (let j = -1; j <= CS * N + 1; j++) for (let i = -1; i <= CS * N + 1; i++) {
    // on a border, soft ground speaks for the corner
    let x = Math.floor(i / N), z = Math.floor(j / N); const bx = i % N === 0, bz = j % N === 0; let best = hardAt(x, z), X = x, Z = z; if (best) for (const [a, b] of [[bx ? -1 : 0, 0], [0, bz ? -1 : 0], [bx ? -1 : 0, bz ? -1 : 0]]) if (!hardAt(x + a, z + b)) { X = x + a; Z = z + b; best = 0; break; }
    const u = i / N - X, v = j / N - Z; let h = land(hAt, hardAt, X, Z, u, v), a = 3;
    if (!best) { let near = 9; for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) if (hardAt(X + c, Z + b)) { const dx = c < 0 ? u : c > 0 ? 1 - u : 0, dz = b < 0 ? v : b > 0 ? 1 - v : 0, d = Math.hypot(dx, dz); if (d < near) near = d; if (d < 0.99 && tall(X + c, Z + b)) a = Math.min(a, d < 0.34 ? 1 : 2); }
      if (near > 0.999) h = lift(h, i / N, j / N, slopeAt(i / N, j / N)); }
    VH[vi(i, j)] = h * S; VA[vi(i, j)] = a;
  }
  function slopeAt(x, z) { const e = 0.5, f = (a, b) => { const X = Math.floor(a), Z = Math.floor(b); return X < -1 || Z < -1 || X > CS || Z > CS ? hAt(Math.max(-1, Math.min(CS, X)), Math.max(-1, Math.min(CS, Z))) : land(hAt, hardAt, X, Z, a - X, b - Z); }; return Math.hypot(f(x + e, z) - f(x - e, z), f(x, z + e) - f(x, z - e)); }
  const ground = (x, z) => { const a = Math.max(0, Math.min(CS * N - 0.001, x / S * N)), b = Math.max(0, Math.min(CS * N - 0.001, z / S * N)), i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, k = vi(i, j); return (VH[k] * (1 - u) + VH[k + 1] * u) * (1 - v) + (VH[k + V] * (1 - u) + VH[k + V + 1] * u) * v; };
  const NQ = new Uint16Array(V * V), step = 2 * S / N; for (let j = 0; j <= CS * N; j++) for (let i = 0; i <= CS * N; i++) { const k = vi(i, j); NQ[k] = pack(-(VH[k + 1] - VH[k - 1]) / step, 1, -(VH[k + V] - VH[k - V]) / step); }
  // what the ground is made of at each corner: borders wander a little, except along paved streets
  const VI = new Uint8Array(V * V); for (let j = 0; j <= CS * N; j++) for (let i = 0; i <= CS * N; i++) { const wx = ox + i / N, wz = oz + j / N, a = i / N + (vnoise(wx * 0.9, wz * 0.9, 21) - 0.5) * 1.5, b = j / N + (vnoise(wx * 0.9, wz * 0.9, 22) - 0.5) * 1.5, id = srf[gi(Math.floor(a), Math.floor(b))]; let own = 0; for (const [c, d] of [[-0.01, -0.01], [0.01, -0.01], [-0.01, 0.01], [0.01, 0.01]]) { const q = srf[gi(Math.floor(i / N + c), Math.floor(j / N + d))]; if (STRAIGHT[q]) own = q; } VI[vi(i, j)] = own || (NAT[id] && !STRAIGHT[id] ? id : 0); }
  const T = 6; for (let z = 0; z < CS; z++) for (let x = 0; x < CS; x++) {
    const g = gi(x, z), id = srf[g], hd = hard[g]; if (!NAT[id] || hd === 3) continue; const X = x * S, Z = z * S, W = S / N;
    if (hd) { const h = hAt(x, z) * S; solid.v(X, h, Z, id, 2, 3, T, UP); solid.v(X, h, Z + S, id, 2, 3, T, UP); solid.v(X + S, h, Z + S, id, 2, 3, T, UP); solid.v(X + S, h, Z, id, 2, 3, T, UP); continue; }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = vi(x * N + i, z * N + j), q = [[k, 0, 0], [k + V, 0, 1], [k + V + 1, 1, 1], [k + 1, 1, 0]], flip = Math.abs(VH[k] - VH[k + V + 1]) > Math.abs(VH[k + 1] - VH[k + V]); for (let e = 0; e < 4; e++) { const [m, a, b] = q[(e + (flip ? 1 : 0)) & 3]; solid.v(X + (i + a) * W, VH[m], Z + (j + b) * W, VI[m] || id, 2, VA[m], T, NQ[m]); } }
    // the sheer rock behind a waterfall, and the banks under a bridge
    for (const [a, b, dir] of [[1, 0, 0], [-1, 0, 1], [0, 1, 4], [0, -1, 5]]) { if (hardAt(x + a, z + b) < 2) continue; const lo = hardAt(x + a, z + b) === 3 ? hAt(x, z) - 5 : hAt(x + a, z + b), n = pack(a, 0.12, b); for (let i = 0; i < N; i++) { const P = (t) => (a ? [x * N + (a > 0 ? N : 0), z * N + t] : [x * N + t, z * N + (b > 0 ? N : 0)]), [i0, j0] = P(i), [i1, j1] = P(i + 1), y0 = VH[vi(i0, j0)], y1 = VH[vi(i1, j1)]; if (Math.max(y0, y1) <= lo * S) continue; solid.v(i0 * W, lo * S, j0 * W, id, dir, 2, T, n); solid.v(i1 * W, lo * S, j1 * W, id, dir, 2, T, n); solid.v(i1 * W, y1, j1 * W, id, dir, 3, T, n); solid.v(i0 * W, y0, j0 * W, id, dir, 3, T, n); } }
  }
  // ---- whole blocks: buildings, and the walls of anything dug
  const mask = new Int32Array(CS * 97), aos = new Uint8Array(CS * 97 * 4), dim = [CS, top, CS], st = [SX, SY, SZ];
  for (const [dir, n, us, vs, a, u, v, sign] of AX) {
    const dn = dim[a], du = dim[u], dv = dim[v];
    for (let k = 0; k < dn; k++) {
      if (dir === 3 && k === 0) continue; let any = false;
      for (let j = 0; j < dv; j++) for (let i = 0; i < du; i++) {
        const p = O + k * st[a] + i * st[u] + j * st[v], mi = j * du + i; mask[mi] = 0; if (kind[p] !== 1) continue; const q = p + n; if (kind[q] === 1) continue;
        o[a] = k; o[u] = i; o[v] = j; const [x, y, z] = o, g = gi(x, z); if (dir === 2 && y === gnd[g] && NAT[vox[p]] && hard[g] !== 3) continue; if (y <= gnd[g] && !hard[g]) { const nb = gi(x + (dir === 0 ? 1 : dir === 1 ? -1 : 0), z + (dir === 4 ? 1 : dir === 5 ? -1 : 0)), ny = y + (dir === 2 ? 1 : 0); if (dir !== 3 && ny > gnd[nb]) continue; }
        const id = vox[p], l = +full(q - us), r = +full(q + us), d = +full(q - vs), t = +full(q + vs), f = (x, y, c) => (x && y ? 0 : 3 - x - y - c);
        const a0 = f(l, d, +full(q - us - vs)), a1 = f(r, d, +full(q + us - vs)), a2 = f(r, t, +full(q + us + vs)), a3 = f(l, t, +full(q - us + vs)); aos[mi * 4] = a0; aos[mi * 4 + 1] = a1; aos[mi * 4 + 2] = a2; aos[mi * 4 + 3] = a3; mask[mi] = a0 === a1 && a1 === a2 && a2 === a3 ? id | (a0 << 8) : -id; any = true;
      }
      if (!any) continue;
      for (let j = 0; j < dv; j++) for (let i = 0; i < du;) {
        const mi = j * du + i, c = mask[mi]; if (c === 0) { i++; continue; } let w = 1, h = 1;
        if (c > 0) { while (i + w < du && mask[mi + w] === c) w++; grow: while (j + h < dv) { for (let e = 0; e < w; e++) if (mask[mi + e + h * du] !== c) break grow; h++; } }
        const b = [0, 0, 0]; b[a] = (k + (sign > 0 ? 1 : 0)) * S; b[u] = i * S; b[v] = j * S; quad(solid, dir, u, v, sign, b, w * S, h * S, c > 0 ? c & 255 : -c, aos.subarray(mi * 4, mi * 4 + 4), 0);
        for (let y = 0; y < h; y++) mask.fill(0, mi + y * du, mi + y * du + w); i += w;
      }
    }
  }
  // ---- buildings: their real roofs, towers and trimmings
  const arch = new Arch(solid, pack, lod); for (const b of m.builds ?? []) { arch.at(b.x, b.y, b.z, b.rot, b.W, b.D); for (const [q, f] of b.parts) arch.draw(q, f, b.role); }
  // timber, stone corners and string courses stand a little proud of the wall
  if (!lod) for (let y = 1; y < top; y++) for (let z = 0; z < CS; z++) for (let x = 0; x < CS; x++) {
    const p = O + y * SY + z * SZ + x, id = vox[p]; if (!RELIEF[id] || kind[p] !== 1 || y <= gnd[gi(x, z)]) continue;
    for (const [dir, n, al, a, sign] of [[0, SX, SZ, 0, 1], [1, -SX, SZ, 0, -1], [4, SZ, SX, 2, 1], [5, -SZ, SX, 2, -1]]) { if (kind[p + n] === 1 || kind[p + n] === 5) continue; const pl = (i) => (kind[i] === 1 || kind[i] === 5) && kind[i + n] !== 1 && !RELIEF[vox[i]]; if (!pl(p + SY) && !pl(p - SY) && !pl(p + al) && !pl(p - al) && !pl(p + SY + al) && !pl(p + SY - al) && !pl(p - SY + al) && !pl(p - SY - al)) continue; const d = 1.6, X = x * S, Y = y * S, Z = z * S; if (a === 0) box(solid, 0, 0, 0, sign > 0 ? X + S : X - d, Y, Z, d, S, S, id); else box(solid, 0, 0, 0, X, Y, sign > 0 ? Z + S : Z - d, S, S, d, id); }
  }
  // A window or a door: set back into the wall, with a frame around the whole opening, a sill and sometimes shutters.
  function opening(p, id, x, y, z, X, Y, Z, K) {
    const frame = K === 8 ? B.PLANKD : B.CLOTH, bx = (a, u0, u1, y0, y1, d0, d1, sign, q) => { const o = sign > 0 ? S + d0 : -d1, w = d1 - d0; a === 0 ? box(solid, 0, 0, 0, X + o, Y + y0, Z + u0, w, y1 - y0, u1 - u0, q) : box(solid, 0, 0, 0, X + u0, Y + y0, Z + o, u1 - u0, y1 - y0, w, q); };
    for (const [dir, n, , , a, u, v, sign] of AX) {
      if (dir === 3 || dir === 2 || kind[p + n] === 1 || kind[p + n] === 5 || kind[p + n] === 8) continue; const b = [X, Y, Z]; b[a] += sign > 0 ? S - 3 : 3; quad(solid, dir, u, v, sign, b, S, S, id === B.ROOFGREEN ? B.PAINTG : id, FULL, 0); if (lod) continue; const al = a === 0 ? SZ : SX, same = (i) => kind[p + i] === K, wallish = (i) => kind[p + i] === 1 && kind[p + i + n] !== 1;
      const L = !same(-al), R = !same(al), D = !same(-SY), T1 = !same(SY); if (L) bx(a, 0, 1.6, 0, S, -3, 0.8, sign, frame); if (R) bx(a, S - 1.6, S, 0, S, -3, 0.8, sign, frame); if (T1) { bx(a, 0, S, S - 1.6, S, -3, 0.8, sign, frame); if (wallish(SY)) bx(a, L ? -1.5 : 0, R ? S + 1.5 : S, S, S + 1.8, 0, 1.6, sign, frame); }
      if (K === 8) { bx(a, 7.4, 8.6, 0, S, -3, -2, sign, frame); if (D) { bx(a, -1, S + 1, -1, 1.4, 0, 6, sign, B.COBBLE); bx(a, 11, 12.4, 12, 13.6, -3, -1, sign, B.GOLD); } else bx(a, 2, S - 2, 0, 1.4, -3, -1.8, sign, frame); continue; }
      if (D) { bx(a, 0, S, 0, 1.4, -3, 0.8, sign, frame); if (kind[p - SY] === 1) bx(a, -1.4, S + 1.4, -1.6, 0.2, 0, 2.8, sign, frame); } const q = h3((ox + x) >> 3, 3, (oz + z) >> 3); if (q % 5 < 3 && wallish(al) && wallish(-al) && /PLASTER|OCHRE|ROSE|PLANK|MUD|BRICK/.test(BLOCKS[vox[p + al]].name)) { const c = SHUT[q % 4]; bx(a, -6.5, -0.6, T1 ? -0.5 : 0, T1 ? S : S, 0, 1.2, sign, c); bx(a, S + 0.6, S + 6.5, 0, S, 0, 1.2, sign, c); }
    }
  }
  // ---- everything with a shape of its own
  const roofTop = (x, z, y) => { if (x < -1 || z < -1 || x > CS || z > CS) return -1; for (const d of [0, 1, -1, 2, -2]) if (y + d > 0 && kind[O + (y + d) * SY + z * SZ + x] === 4) return y + d + 1; return -1; };
  for (let y = 0; y < top; y++) for (let z = 0; z < CS; z++) for (let x = 0; x < CS; x++) {
    const p = O + y * SY + z * SZ + x, id = vox[p], X = x * S, Y = y * S, Z = z * S; if (!id) continue; const k = kind[p], g0 = gi(x, z), foot = y === gnd[g0] + 1 && !hard[g0] && (k === 2 || k === 3 || DECO[id]) ? ground(X + 8, Z + 8) - Y : 0;
    if (id === B.PALM) { if (vox[p - SY] === B.PLANK) { seed = h3(ox + x, y, oz + z) | 1; crown(leaf, solid, X + 8, Y + 2, Z + 8, lod); } continue; }
    if (k === 2) {
      let gx = 0, gy = 0, gz = 0, open = 0; for (const [n, a, b, c] of [[SX, 1, 0, 0], [-SX, -1, 0, 0], [SY, 0, 1, 0], [-SY, 0, -1, 0], [SZ, 0, 0, 1], [-SZ, 0, 0, -1]]) if (kind[p + n] !== 2) { open++; gx += a; gy += b; gz += c; }
      if (!open) continue;
      seed = h3(ox + x, y, oz + z) | 1; for (let a = -1; a <= 1; a += 2) { if (kind[p + a * SX + SY] !== 2) gx += a * 0.5; if (kind[p + a * SZ + SY] !== 2) gz += a * 0.5; } gy += 0.7; const pine = id === B.PINE || id === B.PALM, n = lod ? (pine ? 2 : 1) : id === B.BUSH ? 5 : pine ? 5 : 3, lit = pack(gx + (rnd() - 0.5) * 0.9, gy + (rnd() - 0.5) * 0.5, gz + (rnd() - 0.5) * 0.9), dark = kind[p - SY] === 2 && kind[p + SY] === 2 ? 2 : 3;
      for (let i = 0; i < n; i++) card(leaf, X + 8 + (rnd() - 0.5) * 9, Y + 8 + (rnd() - 0.5) * 8 + (id === B.BUSH ? foot : 0), Z + 8 + (rnd() - 0.5) * 9, (pine ? (lod ? 12 : 9.5) : lod ? 17 : 13) * (0.8 + rnd() * 0.35), gx + (rnd() - 0.5) * 2.6, gy * (pine ? 1.6 : 1) + (rnd() - 0.5) * 2, gz + (rnd() - 0.5) * 2.6, lit, id, pine ? M.FROND : M.LEAF, dark, 3);
      if (open < 4 && !lod) for (const [dir, n, , , a, u, v, sign] of AX) if (kind[p + n] === 2) { let e = 0; for (const q of [SX, -SX, SY, -SY, SZ, -SZ]) if (kind[p + n + q] !== 2) e = 1; if (e) continue; const b = [X, Y, Z]; if (sign > 0) b[a] += S; quad(leaf, dir, u, v, sign, b, S, S, id, [0, 0, 0, 0], M.CORE); }
    } else if (k === 3) {
      let n = 0, u = 0; while (n < 14 && kind[p - (n + 1) * SY] === 3 && vox[p - (n + 1) * SY] === id) n++; while (u < 14 && vox[p + (u + 1) * SY] === id) u++;
      const T = n + u + 1, sides = lod ? 5 : 8, tree = LOGGY[id] || (id === B.PLANK), rad = (q) => (id === B.BAMBOO ? 2.6 : id === B.MARBLE ? 6.4 - q / T * 0.9 : id === B.TIMBER ? 3.6 : id === B.CACTUS ? 6.6 : id === B.PLANK ? 3.6 : !LOGGY[id] ? 4.2 : (q === 0 ? 8 : 6.2 - 3 * q / T)); const base = n === 0 && y === gnd[gi(x, z)] + 1 ? Math.min(0, foot) - 8 : 0;
      tube(solid, X + 8, Z + 8, Y + base, Y + S, rad(n), tree || id === B.MARBLE ? rad(n + 1) : rad(n), id, sides); if (id === B.BAMBOO) tube(solid, X + 8, Z + 8, Y + 14, Y + 15.6, 3.2, 3.2, id, sides); if (n === 0 && LOGGY[id] && T > 3 && id !== B.BAMBOO && id !== B.CACTUS && !lod && y === gnd[g0] + 1) { seed = h3(ox + x, 5, oz + z) | 1; for (let i = 0; i < 5; i++) root5(solid, X + 8, Y + Math.min(0, foot), Z + 8, i * 1.257 + rnd() * 0.7, 7 + rnd() * 4, id); } if (u === 0) tube(solid, X + 8, Z + 8, Y + S - 0.1, Y + S + (id === B.CACTUS ? 4 : 0.6), rad(n + 1), 0.2, id, sides);
      if (LOGGY[id] && u === 0 && T > 3 && !lod && kind[p + SY] === 2) { seed = h3(ox + x, 6, oz + z) | 1; for (let i = 0; i < 5; i++) { const a = i * 1.257 + rnd(), l = 20 + rnd() * 18, y0 = Y - 4 - rnd() * 14; limb(solid, X + 8, y0, Z + 8, X + 8 + Math.cos(a) * l, y0 + 12 + rnd() * 14, Z + 8 + Math.sin(a) * l, 2.6, 0.9, id, 5); } } if (id === B.MARBLE && n === 0) box(solid, x, y, z, 0.5, 0, 0.5, 15, 3, 15, id); if (id === B.MARBLE && u === 0) box(solid, x, y, z, 0.5, 13, 0.5, 15, 3, 15, id);
    } else if (k === 10) { // a telegraph pole: a slim mast, a cross-arm, two glass insulators
      if (id === B.LOG) { tube(solid, X + 8, Z + 8, Y - (vox[p - SY] === B.LOG ? 0 : 8), Y + S, 1.9, 1.75, B.PLANKD, 6); if (vox[p + SY] !== B.LOG) box(solid, x, y, z, -9, 7, 6.8, 34, 2.2, 2.4, B.PLANKD); }
      else tube(solid, X + 8, Z + 8, Y + 9, Y + 12.4, 1.5, 0.9, B.GLASS, 6);
    } else if (k === 4) {
      const c = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([a, b]) => { let s = y + 1, n = 1; const i = a ? 1 : -1, j = b ? 1 : -1; for (const [q, w] of [[x + i, z], [x, z + j], [x + i, z + j]]) { const t = roofTop(q, w, y); if (t > 0) { s += t; n++; } } return s / n * S; });
      const nn = pack(-((c[1] + c[2] - c[0] - c[3]) / 2) / S, 1, -((c[2] + c[3] - c[0] - c[1]) / 2) / S), below = kind[p - SY] === 1 || kind[p - SY] === 5 || kind[p - SY] === 8, bot = (i) => (below ? Math.min(Y, c[i] - 5) : c[i] - 5), cx = [0, S, S, 0], cz = [0, 0, S, S];
      for (const i of [0, 3, 2, 1]) solid.v(X + cx[i], c[i], Z + cz[i], id, 2, 3, 0, nn);
      if (!below) for (const i of [0, 1, 2, 3]) solid.v(X + cx[i], bot(i), Z + cz[i], B.PLANKD, 3, 2, 0, 0);
      for (const [i, j, n, dir] of [[0, 1, -SZ, 5], [1, 2, SX, 0], [2, 3, SZ, 4], [3, 0, -SX, 1]]) { if (kind[p + n] === 1) continue; if (kind[p + n] === 4 && !below) continue; const q = below ? vox[p - SY] : id, qq = q === B.WINDOW ? B.PLASTER : q; solid.v(X + cx[i], bot(i), Z + cz[i], qq, dir, 2, 0, 0); solid.v(X + cx[j], bot(j), Z + cz[j], qq, dir, 2, 0, 0); solid.v(X + cx[j], c[j], Z + cz[j], qq, dir, 3, 0, 0); solid.v(X + cx[i], c[i], Z + cz[i], qq, dir, 3, 0, 0); }
    } else if (k === 5) {
      opening(p, id, x, y, z, X, Y, Z, 5);
    } else if (k === 8) { opening(p, id, x, y, z, X, Y, Z, 8);
    } else if (k === 9) { tube(solid, X + 8, Z + 8, Y, Y + 13, 7.6, 7.6, id, lod ? 8 : 12); tube(solid, X + 8, Z + 8, Y + 13, Y + 14, 7.6, 0.2, id, lod ? 8 : 12); for (const h of [3.5, 8.5]) tube(solid, X + 8, Z + 8, Y + h, Y + h + 1, 7.9, 7.9, B.PLANKD, lod ? 8 : 12);
    } else if (k === 7) { const r = id === B.GOLD || id === B.GLOW ? 6 : 7, m = lod ? 6 : 10; for (let i = 0; i < 5; i++) { const a = -1.5 + i * 0.6, b = a + 0.6; for (let j = 0; j < m; j++) { const c = j / m * 6.2832, d = (j + 1) / m * 6.2832, P = (t, q) => { const h = Math.cos(t), nx = h * Math.cos(q), ny = Math.sin(t), nz = h * Math.sin(q); solid.v(X + 8 + nx * r, Y + 7 + ny * r, Z + 8 + nz * r, id, 2, 3, 0, pack(nx, ny, nz)); }; P(a, c); P(a, d); P(b, d); P(b, c); } }
    } else if (id === B.FALLS) { // falling water: only the sides you can see, plus the lip on top
      for (const [n, x0, z0, x1, z1] of [[p + SX, 1, 1, 1, 0], [p - SX, 0, 0, 0, 1], [p + SZ, 0, 1, 1, 1], [p - SZ, 1, 0, 0, 0]]) {
        if (vox[n] === B.WATER || vox[n] === B.FALLS || full(n)) continue; const f = vox[p - SY] === B.WATER ? 255 : 0; water.v((x + x0) * S, Y, (z + z0) * S, 32, 2, f, 1); water.v((x + x1) * S, Y, (z + z1) * S, 32, 2, f, 1); water.v((x + x1) * S, Y + 16, (z + z1) * S, 32, 2, 0, 1); water.v((x + x0) * S, Y + 16, (z + z0) * S, 32, 2, 0, 1);
      }
      if (vox[p + SY] !== B.FALLS) for (const [a, b] of [[0, 0], [0, 1], [1, 1], [1, 0]]) water.v((x + a) * S, Y + 14, (z + b) * S, 32, 2, 255, 0);
    } else if (id === B.WATER) {
      if (vox[p + SY] === B.WATER || full(p + SY)) continue;
      const L = (i) => (vox[i] === B.FALLS || (vox[i] !== B.WATER && full(i)) ? 1 : 0), w = L(p - 1), e = L(p + 1), s = L(p - SZ), n = L(p + SZ), f = [w | s | L(p - 1 - SZ), w | n | L(p - 1 + SZ), e | n | L(p + 1 + SZ), e | s | L(p + 1 - SZ)], cx = [0, 0, 1, 1], cz = [0, 1, 1, 0];
      for (let k = 0; k < 4; k++) water.v((x + cx[k]) * S, Y + 13, (z + cz[k]) * S, deepAt(p, cx[k], cz[k]), 2, f[k] ? 255 : 0, 0);
    } else if (DECO[id]) { OY = foot - (foot ? 0.6 : 0); plant(deco, id, x, y, z, ox + x, oz + z); OY = 0; }
  }
  // water laps over the first bit of shore, so the edge follows the land and not the grid; grass fills every bare green cell
  for (let z = 0; z < CS; z++) for (let x = 0; x < CS; x++) {
    const g = gnd[gi(x, z)], id = srf[gi(x, z)], p = O + g * SY + z * SZ + x; if (hard[gi(x, z)]) continue;
    if (vox[p + SY] !== B.WATER) for (const y of [g + 1, g, g - 1]) { const q = O + y * SY + z * SZ + x; let wet = 0; for (const n of [SX, -SX, SZ, -SZ, SX + SZ, SX - SZ, SZ - SX, -SX - SZ]) if (vox[q + n] === B.WATER && vox[q + n + SY] !== B.WATER) wet = 1; if (!wet) continue; for (const [a, b] of [[0, 0], [0, 1], [1, 1], [1, 0]]) water.v((x + a) * S, y * S + 13, (z + b) * S, deepAt(q, a, b), 2, 255, 0); break; }
    if (GRASSY[id] && (vox[p + SY] === 0 || DECO[vox[p + SY]])) { seed = h3(ox + x, 3, oz + z) | 1; const n = lod ? 3 : 8; for (let i = 0; i < n; i++) { const a = rnd() * 16, b = rnd() * 16; blade(deco, x * S + a, ground(x * S + a, z * S + b) - 0.6, z * S + b, (lod ? 6 : 4.6) * (0.7 + rnd() * 0.8), lod ? 2.4 : 1.3, 3 * rnd() + 1, rnd() * 6.283, id, 0, 6); } }
  }
  const L1 = CS * N + 1, hf = new Float32Array(L1 * L1); for (let j = 0; j < L1; j++) for (let i = 0; i < L1; i++) hf[j * L1 + i] = VH[vi(i, j)] / S;
  const r = { key: m.key, lod, hf, hn: N, solid: solid.out(), deco: deco.out(), water: water.out(), leaf: leaf.out() };
  self.postMessage(r, ['solid', 'deco', 'water', 'leaf'].flatMap((k) => [r[k].pos.buffer, r[k].dat.buffer]).concat(hf.buffer));
};
