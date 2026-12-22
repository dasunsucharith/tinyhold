// Turns a chunk's blocks into compact geometry off the main thread.
// Neighbouring faces with the same block and even shading merge into one (greedy meshing);
// the shader still draws every individual tiny block.
import { OPAQUE, DECO, B } from './blocks.js';
const CS = 32, P = 34, S = 16; // positions are stored in 1/16 block units
const SX = 1, SZ = P, SY = P * P;
const AX = [ // dir, normal stride, u stride, v stride, axis ids (0=x 1=y 2=z)
  [0, SX, SY, SZ, 0, 1, 2, 1], [1, -SX, SY, SZ, 0, 1, 2, -1], [2, SY, SZ, SX, 1, 2, 0, 1],
  [3, -SY, SZ, SX, 1, 2, 0, -1], [4, SZ, SX, SY, 2, 0, 1, 1], [5, -SZ, SX, SY, 2, 0, 1, -1],
];
class Buf {
  constructor() { this.cap = 4096; this.pos = new Uint16Array(this.cap * 4); this.dat = new Uint8Array(this.cap * 4); this.n = 0; }
  v(x, y, z, a, b, c, d) {
    if (this.n === this.cap) { this.cap *= 2; const p = new Uint16Array(this.cap * 4), q = new Uint8Array(this.cap * 4); p.set(this.pos); q.set(this.dat); this.pos = p; this.dat = q; }
    const i = this.n++ * 4; this.pos[i] = x; this.pos[i + 1] = y; this.pos[i + 2] = z; this.pos[i + 3] = 0;
    this.dat[i] = a; this.dat[i + 1] = b; this.dat[i + 2] = c; this.dat[i + 3] = d;
  }
  out() { return { pos: this.pos.slice(0, this.n * 4), dat: this.dat.slice(0, this.n * 4), n: this.n }; }
}
const c4 = [[0, 0], [1, 0], [1, 1], [0, 1]], o = [0, 0, 0];
function quad(buf, dir, a, u, v, sign, base, w, h, id, ao, extra) {
  // base in 1/16 units, w/h along u/v
  let ord = sign > 0 ? [0, 1, 2, 3] : [0, 3, 2, 1];
  if (ao[ord[0]] + ao[ord[2]] < ao[ord[1]] + ao[ord[3]]) ord = [ord[1], ord[2], ord[3], ord[0]];
  for (const k of ord) { o[0] = base[0]; o[1] = base[1]; o[2] = base[2]; o[u] += c4[k][0] * w; o[v] += c4[k][1] * h; buf.v(o[0], o[1], o[2], id, dir, ao[k], extra); }
}
const FULL = [3, 3, 3, 3], LOW = [2, 2, 3, 3];
function box(buf, x, y, z, bx, by, bz, sx, sy, sz, id, top) {
  const b = [x * S + bx, y * S + by, z * S + bz], s = [sx, sy, sz];
  for (const [dir, , , , a, u, v, sign] of AX) { if (dir === 3) continue; const q = b.slice(); if (sign > 0) q[a] += s[a]; quad(buf, dir, a, u, v, sign, q, s[u], s[v], id, FULL, top); }
}
const h3 = (x, y, z) => { let h = Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791); h = Math.imul(h ^ (h >>> 13), 1274126177); return (h ^ (h >>> 16)) >>> 0; };
function decoBoxes(buf, id, x, y, z, wx, wz) {
  const r = h3(wx, y, wz), a = r & 7, b = (r >> 3) & 7, c = (r >> 6) & 7;
  switch (id) {
    case B.TUFT: case B.TUFT2: case B.DEADTUFT:
      box(buf, x, y, z, 1 + a, 0, 2 + b, 2, 7 + c, 2, id, 1); box(buf, x, y, z, 8 + (b >> 1), 0, 4 + (a >> 1), 2, 5 + (a >> 1), 2, id, 1); box(buf, x, y, z, 4 + (c >> 1), 0, 10 + (a >> 2), 2, 6 + (b >> 1), 2, id, 1); break;
    case B.FERN: box(buf, x, y, z, 2, 3 + (a >> 1), 6, 12, 2, 3, id, 1); box(buf, x, y, z, 6, 5, 2, 3, 2, 12, id, 1); box(buf, x, y, z, 7, 0, 7, 2, 6, 2, id, 0); break;
    case B.TALLGRASS: for (let i = 0; i < 4; i++) box(buf, x, y, z, 1 + (i & 1) * 7 + (a >> 1), 0, 1 + (i >> 1) * 7 + (b >> 1), 2, 9 + ((r >> i * 2) & 7), 2, id, 1); break;
    case B.LAVENDER: for (let i = 0; i < 2; i++) { const X = 2 + i * 7 + (a >> 2), Z = 2 + ((r >> i * 3) & 7), hh = 4 + ((r >> i * 2) & 3); box(buf, x, y, z, X, 0, Z, 1, hh, 1, B.TUFT2, 0); box(buf, x, y, z, X - 1, hh, Z - 1, 4, 7, 4, id, 1); } break;
    case B.SUNFLOWER: { const hh = 11 + (c >> 1); box(buf, x, y, z, 7, 0, 7, 2, hh, 2, B.TUFT2, 0); box(buf, x, y, z, 3, hh - 1, 6, 10, 9, 3, id, 1); box(buf, x, y, z, 6, hh + 2, 9, 4, 4, 1, B.PLANKD, 1); box(buf, x, y, z, 9, 5, 6, 4, 2, 3, B.TUFT2, 1); break; }
    case B.ORCHID: box(buf, x, y, z, 7, 0, 7, 2, 9, 2, B.TUFT2, 0); box(buf, x, y, z, 4, 8, 6, 8, 5, 4, id, 1); box(buf, x, y, z, 6, 7, 4, 4, 7, 8, id, 1); break;
    case B.FLOWERR: case B.FLOWERY: case B.FLOWERB: case B.FLOWERW: case B.FLOWERP:
      box(buf, x, y, z, 3 + a, 0, 4 + b, 2, 7 + (c >> 1), 2, B.TUFT, 0); box(buf, x, y, z, 1 + a, 7 + (c >> 1), 2 + b, 6, 4, 6, id, 1);
      if (r & 512) { box(buf, x, y, z, 11 - (a >> 1), 0, 11 - b, 2, 5, 2, B.TUFT, 0); box(buf, x, y, z, 10 - (a >> 1), 5, 10 - b, 4, 3, 4, id, 1); } break;
    case B.REED: box(buf, x, y, z, 2 + a, 0, 3 + b, 2, 15, 2, id, 1); box(buf, x, y, z, 9, 0, 10, 2, 11 + a, 2, id, 1); box(buf, x, y, z, 2 + a, 14, 3 + b, 3, 6, 3, B.PLANKD, 1); break;
    case B.SHROOM: box(buf, x, y, z, 6, 0, 6, 3, 5, 3, B.CLOTH, 0); box(buf, x, y, z, 4, 5, 4, 7, 4, 7, id, 0); break;
    case B.PEBBLE: box(buf, x, y, z, 3 + (a >> 1), 0, 3, 6, 4, 7, id, 0); box(buf, x, y, z, 10, 0, 9, 4, 3, 4, id, 0); break;
    case B.LILY: box(buf, x, y, z, 2, 0, 3, 11, 1, 10, id, 0); if (r & 256) box(buf, x, y, z, 6, 1, 6, 4, 3, 4, B.FLOWERP, 0); break;
    case B.CROP1: for (let i = 0; i < 4; i++) box(buf, x, y, z, 2 + (i & 1) * 8, 0, 2 + (i >> 1) * 8, 2, 4 + (r >> i & 1), 2, id, 1); break;
    case B.CROP2: for (let i = 0; i < 4; i++) box(buf, x, y, z, 1 + (i & 1) * 8, 0, 1 + (i >> 1) * 8, 4, 9 + (r >> i & 3), 4, id, 1); break;
    case B.CROP3: for (let i = 0; i < 4; i++) { const hh = 11 + (r >> i & 3); box(buf, x, y, z, 2 + (i & 1) * 8, 0, 2 + (i >> 1) * 8, 2, hh, 2, B.CROP2, 0); box(buf, x, y, z, 1 + (i & 1) * 8, hh - 4, 1 + (i >> 1) * 8, 4, 6, 4, id, 1); } break;
    case B.POST: box(buf, x, y, z, 6, 0, 6, 4, 14, 4, id, 0); box(buf, x, y, z, 0, 8, 7, 16, 2, 2, id, 0); break;
    case B.LAMPPOST: box(buf, x, y, z, 6, 0, 6, 3, 16, 3, id, 0); break;
    default: box(buf, x, y, z, 4, 0, 4, 8, 8, 8, id, 0);
  }
}
self.onmessage = ({ data: m }) => {
  const { vox, maxY, ox, oz } = m, solid = new Buf(), deco = new Buf(), water = new Buf();
  const top = maxY + 1, mask = new Int32Array(CS * 97), aos = new Uint8Array(CS * 97 * 4), dim = [CS, top, CS], st = [SX, SY, SZ];
  const O = SY * 0 + SZ + SX, op = (i) => OPAQUE[vox[i]] | 0;
  for (const [dir, n, us, vs, a, u, v, sign] of AX) {
    const dn = dim[a], du = dim[u], dv = dim[v];
    for (let k = 0; k < dn; k++) {
      if (dir === 3 && k === 0) continue;
      let any = false;
      for (let j = 0; j < dv; j++) for (let i = 0; i < du; i++) {
        const p = O + k * st[a] + i * st[u] + j * st[v], id = vox[p], mi = j * du + i;
        mask[mi] = 0;
        if (!OPAQUE[id]) continue;
        const q = p + n; if (op(q)) continue;
        const l = op(q - us), r = op(q + us), d = op(q - vs), t = op(q + vs);
        const f = (x, y, c) => (x && y ? 0 : 3 - x - y - c);
        const a0 = f(l, d, op(q - us - vs)), a1 = f(r, d, op(q + us - vs)), a2 = f(r, t, op(q + us + vs)), a3 = f(l, t, op(q - us + vs));
        aos[mi * 4] = a0; aos[mi * 4 + 1] = a1; aos[mi * 4 + 2] = a2; aos[mi * 4 + 3] = a3;
        mask[mi] = a0 === a1 && a1 === a2 && a2 === a3 ? id | (a0 << 8) : -id; any = true;
      }
      if (!any) continue;
      for (let j = 0; j < dv; j++) for (let i = 0; i < du;) {
        const mi = j * du + i, c = mask[mi];
        if (c === 0) { i++; continue; }
        let w = 1, h = 1;
        if (c > 0) {
          while (i + w < du && mask[mi + w] === c) w++;
          grow: while (j + h < dv) { for (let e = 0; e < w; e++) if (mask[mi + e + h * du] !== c) break grow; h++; }
        }
        const b = [0, 0, 0]; b[a] = (k + (sign > 0 ? 1 : 0)) * S; b[u] = i * S; b[v] = j * S;
        quad(solid, dir, a, u, v, sign, b, w * S, h * S, c > 0 ? c & 255 : -c, aos.subarray(mi * 4, mi * 4 + 4), 0);
        for (let y = 0; y < h; y++) mask.fill(0, mi + y * du, mi + y * du + w);
        i += w;
      }
    }
  }
  for (let y = 0; y < top; y++) for (let z = 0; z < CS; z++) for (let x = 0; x < CS; x++) {
    const p = O + y * SY + z * SZ + x, id = vox[p];
    if (id === B.FALLS) { // falling water: only the sides you can see, plus the lip on top
      for (const [n, nx, nz, x0, z0, x1, z1] of [[p + SX, 1, 0, 1, 1, 1, 0], [p - SX, 0, 0, 0, 0, 0, 1], [p + SZ, 4, 0, 0, 1, 1, 1], [p - SZ, 5, 0, 1, 0, 0, 0]]) {
        if (vox[n] === B.WATER || vox[n] === B.FALLS || op(n)) continue; const f = vox[p - SY] === B.WATER ? 255 : 0;
        water.v((x + x0) * S, y * S, (z + z0) * S, 2, 2, f, 1); water.v((x + x1) * S, y * S, (z + z1) * S, 2, 2, f, 1); water.v((x + x1) * S, y * S + 16, (z + z1) * S, 2, 2, 0, 1); water.v((x + x0) * S, y * S + 16, (z + z0) * S, 2, 2, 0, 1);
      }
      if (vox[p + SY] !== B.FALLS) for (const [a, b] of [[0, 0], [0, 1], [1, 1], [1, 0]]) water.v((x + a) * S, y * S + 14, (z + b) * S, 2, 2, 255, 0);
    } else if (id === B.WATER) {
      if (vox[p + SY] === B.WATER || op(p + SY)) continue;
      let dep = 1; while (dep < 8 && vox[p - dep * SY] === B.WATER) dep++;
      // foam flags: which corners touch land
      const L = (i) => (vox[i] !== B.WATER && op(i) ? 1 : 0), w = L(p - 1), e = L(p + 1), s = L(p - SZ), n = L(p + SZ);
      const f = [w | s | L(p - 1 - SZ), w | n | L(p - 1 + SZ), e | n | L(p + 1 + SZ), e | s | L(p + 1 - SZ)];
      const cx = [0, 0, 1, 1], cz = [0, 1, 1, 0];
      for (let k = 0; k < 4; k++) water.v((x + cx[k]) * S, y * S + 13, (z + cz[k]) * S, dep, 2, f[k] ? 255 : 0, 0);
    } else if (DECO[id]) decoBoxes(deco, id, x, y, z, ox + x, oz + z);
  }
  const r = { key: m.key, ver: m.ver, solid: solid.out(), deco: deco.out(), water: water.out() };
  self.postMessage(r, [r.solid.pos.buffer, r.solid.dat.buffer, r.deco.pos.buffer, r.deco.dat.buffer, r.water.pos.buffer, r.water.dat.buffer]);
};
