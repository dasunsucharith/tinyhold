// Turns a chunk into fine geometry off the main thread. The simulation's cells go in; out come
// quarter-size ground blocks that follow the slope of the land, leaf clusters, round trunks,
// grass blades, pitched roofs and inset windows. Equal neighbouring faces merge into one.
import { OPAQUE, DECO, B, BLOCKS, isLeaf, isLog } from './blocks.js';
import { corner } from './surface.js';
const CS = 32, P = 34, G = 36, S = 16, BIAS = 64; // positions are 1/16 of a cell, shifted so nothing goes below zero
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
    const i = this.n++ * 4; this.pos[i] = x + BIAS + 0.5; this.pos[i + 1] = y + BIAS + 0.5; this.pos[i + 2] = z + BIAS + 0.5; this.pos[i + 3] = nn; this.dat[i] = a; this.dat[i + 1] = b; this.dat[i + 2] = c; this.dat[i + 3] = d;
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
const wob = (x, z, s) => { const f = (a, b, c) => { const X = Math.floor(a), Z = Math.floor(b), u = a - X, v = b - Z, r = (i, j) => (h3(X + i, c, Z + j) & 1023) / 1023; return (r(0, 0) * (1 - u) + r(1, 0) * u) * (1 - v) + (r(0, 1) * (1 - u) + r(1, 1) * u) * v; }; return f(x * 0.55, z * 0.55, s) * 0.7 + f(x * 1.9, z * 1.9, s + 1) * 0.3; };
const SOFT = new Uint8Array(256); for (const k of ['GRASS', 'GRASS2', 'GRASSDRY', 'SNOWGRASS', 'SAND', 'GRAVEL', 'REDSAND', 'DIRT', 'MOSS', 'STONE']) SOFT[B[k]] = 1;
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
  const top = maxY + 1, O = SZ + SX, N = lod ? 2 : 4, U = S / N, MW = P * N, gi = (x, z) => (z + 2) * G + x + 2; // cell coordinates run from -2 to 33
  const hAt = (x, z) => gnd[gi(x, z)] + 1, hardAt = (x, z) => hard[gi(x, z)];
  // ---- what shape each block takes: 1 full cube, 2 leaves, 3 round post, 4 roof, 5 window
  const kind = new Uint8Array(vox.length), full = (i) => kind[i] === 1;
  for (let y = 0; y <= top; y++) for (let z = 0; z < P; z++) for (let x = 0; x < P; x++) {
    const p = y * SY + z * SZ + x, id = vox[p]; if (!OPAQUE[id]) continue; let k = 1;
    if (LEAFY[id]) k = 2; else if (id === B.LAMP) { k = 6; if (x > 0 && x < 33 && z > 0 && z < 33) { box(solid, x - 1, y, z - 1, 5, 4, 5, 6, 7, 6, id); box(solid, x - 1, y, z - 1, 4, 11, 4, 8, 1.5, 8, B.IRON); box(solid, x - 1, y, z - 1, 4.4, 3, 4.4, 7.2, 1, 7.2, B.IRON); if (vox[p - SY] !== B.LAMPPOST) { const q = OPAQUE[vox[p - SZ]] ? 1 : 0; box(solid, x - 1, y, z - 1, 7.4, 12, q ? 0 : 7.4, 1.2, 1.2, q ? 8 : 1.2, B.IRON); } } }
    else if (id === B.WINDOW) k = 5; else if (ROOF[id] && !(OPAQUE[vox[p + SY]] && !LEAFY[vox[p + SY]]) && y > gnd[gi(x - 1, z - 1)]) k = 4;
    else if (LOGGY[id] || ((id === B.PLANK || id === B.MARBLE || id === B.TIMBER) && y > gnd[gi(x - 1, z - 1)] && (vox[p + SY] === id || vox[p - SY] === id || vox[p + SY] === B.PALM))) {
      const near = (i) => { const q = vox[i]; return OPAQUE[q] && !LEAFY[q] && !LOGGY[q]; }; if (y > gnd[gi(x - 1, z - 1)] && !((x > 0 && near(p - SX)) || (x < 33 && near(p + SX)) || (z > 0 && near(p - SZ)) || (z < 33 && near(p + SZ)))) k = 3;
    }
    kind[p] = k;
  }
  // ---- the ground, in quarter blocks
  const Q = new Float32Array(MW * MW), MH = new Int16Array(MW * MW), MI = new Uint8Array(MW * MW), AO = new Uint8Array(MW * MW), wall = new Uint8Array(P * P);
  const cs = [0, 0, 0, 0];
  for (let z = -1; z <= CS; z++) for (let x = -1; x <= CS; x++) {
    const g = gnd[gi(x, z)], hd = hard[gi(x, z)], id = srf[gi(x, z)], h = g + 1, p = O + h * SY + z * SZ + x; wall[(z + 1) * P + x + 1] = kind[p] === 1 || kind[p] === 5 ? 1 : 0; let near = hd;
    for (let k = 0; k < 4; k++) { cs[k] = hd ? h : corner(hAt, hardAt, x, z, k & 1, k >> 1); }
    if (!near) near = hardAt(x + 1, z) || hardAt(x - 1, z) || hardAt(x, z + 1) || hardAt(x, z - 1) || hardAt(x + 1, z + 1) || hardAt(x - 1, z - 1) || hardAt(x + 1, z - 1) || hardAt(x - 1, z + 1);
    const wet = vox[p] === B.WATER || vox[p] === B.FALLS, road = id === B.PATH || id === B.ROADCOB || id === B.PAVE || id === B.ASPHALT || id === B.ROADGLOW, rough = near || road || wet ? 0 : id === B.STONE || id === B.MOSS || id >= B.REDROCK && id <= B.REDROCK3 ? 7 : id === B.SNOWGRASS || id === B.SAND || id === B.REDSAND ? 1.5 : 2.6;
    const fall = (i, j) => (wet || hd ? 0 : Math.max(0, h - hAt(x + i, z + j) - 2)), e = [fall(-1, 0), fall(1, 0), fall(0, -1), fall(0, 1)];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const u = (i + 0.5) / N, v = (j + 0.5) / N, k = ((z + 1) * N + j) * MW + (x + 1) * N + i; let y = ((cs[0] * (1 - u) + cs[1] * u) * (1 - v) + (cs[2] * (1 - u) + cs[3] * u) * v) * S; Q[k] = y;
      if (rough) { const wx = (ox + x) * N + i, wz = (oz + z) * N + j, f = 8 / N; y += ((h3(Math.floor(wx * f / 3), 7, Math.floor(wz * f / 3)) & 255) / 255 - 0.5) * rough * 1.3 + ((h3(wx, 5, wz) & 255) / 255 - 0.5) * rough * 0.5; }
      const ej = (d, t) => { if (t > 0 && d < 2) { const q = h3((ox + x) * N + i, 11, (oz + z) * N + j) & 255; y -= Math.min(t, 3) * (d ? 2.5 : 7) * (q / 255); } }; ej(i, e[0]); ej(N - 1 - i, e[1]); ej(j, e[2]); ej(N - 1 - j, e[3]);
      let gid = id; if (!hd && !road) { const wx = ox + x + u, wz = oz + z + v, qx = Math.floor(x + u + (wob(wx, wz, 21) - 0.5) * 2.6), qz = Math.floor(z + v + (wob(wx, wz, 87) - 0.5) * 2.6); if (Math.abs(hAt(qx, qz) - h) <= 1 && !hardAt(qx, qz)) { const n = srf[gi(qx, qz)]; if (SOFT[n]) gid = n; } }
      MH[k] = hd ? h * S : Math.round(y / 2) * 2; MI[k] = hd ? 0 : gid;
    }
  }
  for (let j = N; j < MW - N; j++) for (let i = N; i < MW - N; i++) { // soft contact shade: beside walls and in hollows
    const k = j * MW + i, h = MH[k]; let c = 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) { const q = k + b * MW + a, w = wall[(((j + b) / N) | 0) * P + (((i + a) / N) | 0)]; if (w) c += 2; else if (MH[q] - h > 3) c++; } AO[k] = c > 4 ? 1 : c > 1 ? 2 : 3;
  }
  const nx = (k) => { const c = (d) => Math.max(-3.5, Math.min(3.5, d)) / U; return [-c(Q[k + 1] - Q[k - 1]) / 2, -c(Q[k + MW] - Q[k - MW]) / 2]; }, normAt = (i, j) => { const k = j * MW + i, [a, b] = nx(k); return pack(a, 1, b); };
  const seen = new Uint8Array(MW * MW), E = N + CS * N, at = (i) => (i - N) * U;
  for (let j = N; j < E; j++) for (let i = N; i < E; i++) {
    const k = j * MW + i, id = MI[k], h = MH[k]; if (!id) continue;
    if (!seen[k]) {
      const same = (q) => !seen[q] && MI[q] === id && MH[q] === h && AO[q] === AO[k]; let w = 1, d = 1; while (i + w < E && w < 12 && same(k + w)) w++; grow: while (j + d < E && d < 12) { for (let a = 0; a < w; a++) if (!same(k + d * MW + a)) break grow; d++; } for (let b = 0; b < d; b++) seen.fill(1, k + b * MW, k + b * MW + w);
      const x0 = at(i), x1 = at(i + w), z0 = at(j), z1 = at(j + d), a = AO[k]; solid.v(x0, h, z0, id, 2, a, 0, normAt(i, j)); solid.v(x0, h, z1, id, 2, a, 0, normAt(i, j + d - 1)); solid.v(x1, h, z1, id, 2, a, 0, normAt(i + w - 1, j + d - 1)); solid.v(x1, h, z0, id, 2, a, 0, normAt(i + w - 1, j));
    }
    // sides, down to whatever is next to it
    for (const [dir, n, along, a, b] of [[0, 1, MW, 1, 0], [1, -1, MW, 0, 0], [4, MW, 1, 0, 1], [5, -MW, 1, 0, 0]]) {
      const lo = MH[k + n]; if (lo >= h) continue; const prev = k - along, first = along === 1 ? i === N : j === N; if (!first && MI[prev] === id && MH[prev] === h && MH[prev + n] === lo) continue;
      let w = 1; const lim = along === 1 ? E - i : E - j; while (w < lim && MI[k + w * along] === id && MH[k + w * along] === h && MH[k + w * along + n] === lo) w++;
      const x0 = at(i + a), z0 = at(j + b), x1 = along === 1 ? x0 + w * U : x0, z1 = along === 1 ? z0 : z0 + w * U, [sx, sz] = nx(k), fx = dir === 0 ? 1 : dir === 1 ? -1 : 0, fz = dir === 4 ? 1 : dir === 5 ? -1 : 0, small = h - lo <= 8, nn = small ? pack(sx + fx * 0.5, 1, sz + fz * 0.5) : 0;
      const seg = (y0, y1, q, s0, s1) => { solid.v(x0, y0, z0, q, dir, s0, 0, nn); solid.v(x1, y0, z1, q, dir, s0, 0, nn); solid.v(x1, y1, z1, q, dir, s1, 0, nn); solid.v(x0, y1, z0, q, dir, s1, 0, nn); };
      if (small) { seg(lo, h, id, 2, 3); continue; } const cx = (i / N) | 0, cz = (j / N) | 0; let y1 = h - 4; seg(y1, h, id, 3, 3);
      while (y1 > lo) { const cell = Math.ceil(y1 / S) - 1, q = vox[cell * SY + cz * SZ + cx], qq = OPAQUE[q] ? q : B.DIRT; let y0 = cell * S; while (y0 > lo && vox[(y0 / S - 1) * SY + cz * SZ + cx] === q) y0 -= S; y0 = Math.max(y0, lo); seg(y0, y1, qq, y0 === lo ? 2 : 3, 3); y1 = y0; }
    }
  }
  // ---- whole blocks: buildings, and the walls of anything dug
  const mask = new Int32Array(CS * 97), aos = new Uint8Array(CS * 97 * 4), dim = [CS, top, CS], st = [SX, SY, SZ];
  for (const [dir, n, us, vs, a, u, v, sign] of AX) {
    const dn = dim[a], du = dim[u], dv = dim[v];
    for (let k = 0; k < dn; k++) {
      if (dir === 3 && k === 0) continue; let any = false;
      for (let j = 0; j < dv; j++) for (let i = 0; i < du; i++) {
        const p = O + k * st[a] + i * st[u] + j * st[v], mi = j * du + i; mask[mi] = 0; if (kind[p] !== 1) continue; const q = p + n; if (kind[q] === 1) continue;
        o[a] = k; o[u] = i; o[v] = j; const [x, y, z] = o, g = gi(x, z); if (y <= gnd[g] && !hard[g]) { const nb = gi(x + (dir === 0 ? 1 : dir === 1 ? -1 : 0), z + (dir === 4 ? 1 : dir === 5 ? -1 : 0)), ny = y + (dir === 2 ? 1 : 0); if (dir !== 3 && ny > gnd[nb]) continue; }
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
  // ---- everything with a shape of its own
  const roofTop = (x, z, y) => { if (x < -1 || z < -1 || x > CS || z > CS) return -1; for (const d of [0, 1, -1, 2, -2]) if (y + d > 0 && kind[O + (y + d) * SY + z * SZ + x] === 4) return y + d + 1; return -1; };
  for (let y = 0; y < top; y++) for (let z = 0; z < CS; z++) for (let x = 0; x < CS; x++) {
    const p = O + y * SY + z * SZ + x, id = vox[p], X = x * S, Y = y * S, Z = z * S; if (!id) continue; const k = kind[p];
    if (k === 2) {
      let gx = 0, gy = 0, gz = 0, open = 0; for (const [n, a, b, c] of [[SX, 1, 0, 0], [-SX, -1, 0, 0], [SY, 0, 1, 0], [-SY, 0, -1, 0], [SZ, 0, 0, 1], [-SZ, 0, 0, -1]]) if (kind[p + n] !== 2) { open++; gx += a; gy += b; gz += c; }
      if (!open) continue;
      seed = h3(ox + x, y, oz + z) | 1; for (let a = -1; a <= 1; a += 2) { if (kind[p + a * SX + SY] !== 2) gx += a * 0.5; if (kind[p + a * SZ + SY] !== 2) gz += a * 0.5; } gy += 0.7; const pine = id === B.PINE || id === B.PALM, n = lod ? (pine ? 2 : 1) : id === B.BUSH ? 5 : pine ? 5 : 3, lit = pack(gx + (rnd() - 0.5) * 0.9, gy + (rnd() - 0.5) * 0.5, gz + (rnd() - 0.5) * 0.9), dark = kind[p - SY] === 2 && kind[p + SY] === 2 ? 2 : 3;
      for (let i = 0; i < n; i++) card(leaf, X + 8 + (rnd() - 0.5) * 9, Y + 8 + (rnd() - 0.5) * 8 + (id === B.BUSH ? OY : 0), Z + 8 + (rnd() - 0.5) * 9, (pine ? (lod ? 12 : 9.5) : lod ? 17 : 13) * (0.8 + rnd() * 0.35), gx + (rnd() - 0.5) * 2.6, gy * (pine ? 1.6 : 1) + (rnd() - 0.5) * 2, gz + (rnd() - 0.5) * 2.6, lit, id, pine ? M.FROND : M.LEAF, dark, 3);
      if (open < 4 && !lod) for (const [dir, n, , , a, u, v, sign] of AX) if (kind[p + n] === 2) { let e = 0; for (const q of [SX, -SX, SY, -SY, SZ, -SZ]) if (kind[p + n + q] !== 2) e = 1; if (e) continue; const b = [X, Y, Z]; if (sign > 0) b[a] += S; quad(leaf, dir, u, v, sign, b, S, S, id, [0, 0, 0, 0], M.CORE); }
    } else if (k === 3) {
      let n = 0, u = 0; while (n < 14 && kind[p - (n + 1) * SY] === 3 && vox[p - (n + 1) * SY] === id) n++; while (u < 14 && vox[p + (u + 1) * SY] === id) u++;
      const T = n + u + 1, sides = lod ? 5 : 8, tree = LOGGY[id] || (id === B.PLANK), rad = (q) => (id === B.BAMBOO ? 2.6 : id === B.MARBLE ? 6.4 - q / T * 0.9 : id === B.TIMBER ? 3.6 : id === B.CACTUS ? 6.6 : id === B.PLANK ? 3.6 : (q === 0 ? 9 : 6.2 - 3 * q / T)); const base = n === 0 && y === gnd[gi(x, z)] + 1 ? -10 : 0;
      tube(solid, X + 8, Z + 8, Y + base, Y + S, rad(n), tree || id === B.MARBLE ? rad(n + 1) : rad(n), id, sides); if (id === B.BAMBOO) tube(solid, X + 8, Z + 8, Y + 14, Y + 15.6, 3.2, 3.2, id, sides); if (u === 0) tube(solid, X + 8, Z + 8, Y + S - 0.1, Y + S + (id === B.CACTUS ? 4 : 0.6), rad(n + 1), 0.2, id, sides);
      if (id === B.MARBLE && n === 0) box(solid, x, y, z, 0.5, 0, 0.5, 15, 3, 15, id); if (id === B.MARBLE && u === 0) box(solid, x, y, z, 0.5, 13, 0.5, 15, 3, 15, id);
    } else if (k === 4) {
      const c = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([a, b]) => { let s = y + 1, n = 1; const i = a ? 1 : -1, j = b ? 1 : -1; for (const [q, w] of [[x + i, z], [x, z + j], [x + i, z + j]]) { const t = roofTop(q, w, y); if (t > 0) { s += t; n++; } } return s / n * S; });
      const nn = pack(-((c[1] + c[2] - c[0] - c[3]) / 2) / S, 1, -((c[2] + c[3] - c[0] - c[1]) / 2) / S), below = kind[p - SY] === 1 || kind[p - SY] === 5, bot = (i) => (below ? Math.min(Y, c[i] - 5) : c[i] - 5), cx = [0, S, S, 0], cz = [0, 0, S, S];
      for (const i of [0, 3, 2, 1]) solid.v(X + cx[i], c[i], Z + cz[i], id, 2, 3, 0, nn);
      if (!below) for (const i of [0, 1, 2, 3]) solid.v(X + cx[i], bot(i), Z + cz[i], B.PLANKD, 3, 2, 0, 0);
      for (const [i, j, n, dir] of [[0, 1, -SZ, 5], [1, 2, SX, 0], [2, 3, SZ, 4], [3, 0, -SX, 1]]) { if (kind[p + n] === 1) continue; if (kind[p + n] === 4 && !below) continue; const q = below ? vox[p - SY] : id, qq = q === B.WINDOW ? B.PLASTER : q; solid.v(X + cx[i], bot(i), Z + cz[i], qq, dir, 2, 0, 0); solid.v(X + cx[j], bot(j), Z + cz[j], qq, dir, 2, 0, 0); solid.v(X + cx[j], c[j], Z + cz[j], qq, dir, 3, 0, 0); solid.v(X + cx[i], c[i], Z + cz[i], qq, dir, 3, 0, 0); }
    } else if (k === 5) {
      for (const [dir, n, , , a, u, v, sign] of AX) { if (dir === 3 || dir === 2 || kind[p + n] === 1 || kind[p + n] === 5) continue; const b = [X, Y, Z]; b[a] += sign > 0 ? S - 3 : 3; quad(solid, dir, u, v, sign, b, S, S, id, FULL, 0); if (!lod && kind[p - SY] === 1) { if (a === 0) box(solid, 0, 0, 0, X + (sign > 0 ? S - 3 : -1.5), Y - 0.5, Z - 1, 4.5, 1.6, S + 2, B.CLOTH); else box(solid, 0, 0, 0, X - 1, Y - 0.5, Z + (sign > 0 ? S - 3 : -1.5), S + 2, 1.6, 4.5, B.CLOTH); } }
    } else if (id === B.FALLS) { // falling water: only the sides you can see, plus the lip on top
      for (const [n, x0, z0, x1, z1] of [[p + SX, 1, 1, 1, 0], [p - SX, 0, 0, 0, 1], [p + SZ, 0, 1, 1, 1], [p - SZ, 1, 0, 0, 0]]) {
        if (vox[n] === B.WATER || vox[n] === B.FALLS || full(n)) continue; const f = vox[p - SY] === B.WATER ? 255 : 0; water.v((x + x0) * S, Y, (z + z0) * S, 32, 2, f, 1); water.v((x + x1) * S, Y, (z + z1) * S, 32, 2, f, 1); water.v((x + x1) * S, Y + 16, (z + z1) * S, 32, 2, 0, 1); water.v((x + x0) * S, Y + 16, (z + z0) * S, 32, 2, 0, 1);
      }
      if (vox[p + SY] !== B.FALLS) for (const [a, b] of [[0, 0], [0, 1], [1, 1], [1, 0]]) water.v((x + a) * S, Y + 14, (z + b) * S, 32, 2, 255, 0);
    } else if (id === B.WATER) {
      if (vox[p + SY] === B.WATER || full(p + SY)) continue;
      const L = (i) => (vox[i] === B.FALLS || (vox[i] !== B.WATER && full(i)) ? 1 : 0), w = L(p - 1), e = L(p + 1), s = L(p - SZ), n = L(p + SZ), f = [w | s | L(p - 1 - SZ), w | n | L(p - 1 + SZ), e | n | L(p + 1 + SZ), e | s | L(p + 1 - SZ)], cx = [0, 0, 1, 1], cz = [0, 1, 1, 0];
      for (let k = 0; k < 4; k++) water.v((x + cx[k]) * S, Y + 13, (z + cz[k]) * S, deepAt(p, cx[k], cz[k]), 2, f[k] ? 255 : 0, 0);
    } else if (DECO[id]) { const g = gi(x, z), mk = ((z + 1) * N + (N >> 1)) * MW + (x + 1) * N + (N >> 1); OY = y === gnd[g] + 1 && !hard[g] ? MH[mk] - Y - 1 : 0; plant(deco, id, x, y, z, ox + x, oz + z); OY = 0; }
  }
  // water laps over the first bit of shore, so the edge follows the land and not the grid; grass fills every bare green cell
  for (let z = 0; z < CS; z++) for (let x = 0; x < CS; x++) {
    const g = gnd[gi(x, z)], id = srf[gi(x, z)], p = O + g * SY + z * SZ + x; if (hard[gi(x, z)]) continue;
    if (vox[p + SY] !== B.WATER) for (const y of [g + 1, g, g - 1]) { const q = O + y * SY + z * SZ + x; let wet = 0; for (const n of [SX, -SX, SZ, -SZ, SX + SZ, SX - SZ, SZ - SX, -SX - SZ]) if (vox[q + n] === B.WATER && vox[q + n + SY] !== B.WATER) wet = 1; if (!wet) continue; for (const [a, b] of [[0, 0], [0, 1], [1, 1], [1, 0]]) water.v((x + a) * S, y * S + 13, (z + b) * S, deepAt(q, a, b), 2, 255, 0); break; }
    if (GRASSY[id] && (vox[p + SY] === 0 || DECO[vox[p + SY]])) { seed = h3(ox + x, 3, oz + z) | 1; const n = lod ? 3 : 8; for (let i = 0; i < n; i++) { const a = rnd() * 16, b = rnd() * 16, k = ((z + 1) * N + ((b / U) | 0)) * MW + (x + 1) * N + ((a / U) | 0); blade(deco, x * S + a, MH[k] - 0.5, z * S + b, (lod ? 6 : 4.6) * (0.7 + rnd() * 0.8), lod ? 2.4 : 1.3, 3 * rnd() + 1, rnd() * 6.283, id, 0, 6); } }
  }
  const r = { key: m.key, lod, solid: solid.out(), deco: deco.out(), water: water.out(), leaf: leaf.out() };
  self.postMessage(r, ['solid', 'deco', 'water', 'leaf'].flatMap((k) => [r[k].pos.buffer, r[k].dat.buffer]));
};
