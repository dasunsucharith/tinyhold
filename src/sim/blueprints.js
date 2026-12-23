// Every building is a list of tiny blocks. Villagers place them one at a time,
// and repairs or upgrades are simply "whatever differs from the plan".
import { Rng } from '../core/noise.js';
import { B } from '../world/blocks.js';
import { STYLE, ROLES } from './ages.js';
import { styleOf, landHome } from './lands.js';
import { lanka } from './lanka.js';
import { castle } from './castles.js';

const NAT = new Uint8Array(256), SOFTB = new Uint8Array(256); for (const k of ['PATH', 'PAVE', 'GRASS', 'ROADCOB']) NAT[B[k]] = 1; for (const k of ['LEAF', 'LEAF2', 'JLEAF', 'JLEAF2', 'BLOSSOM', 'BUSH', 'GRASS', 'GRASS2']) SOFTB[B[k]] = 1;
class Plan {
  constructor(w, d) { this.w = w; this.d = d; this.m = new Map(); this.own = new Map(); this.parts = []; this.cur = 0; this.smoke = []; this.crops = []; this.spin = null; this.glow = null; this.open = false; }
  set(x, y, z, id) { if (y >= 56) return; const k = x + 64 + (z + 64) * 256 + (y + 8) * 65536; this.m.set(k, id); if (this.cur) this.own.set(k, this.cur); else this.own.delete(k); }
  // Blocks placed inside `fn` are drawn as one real shape instead (see world/arch.js). The blocks themselves stay the same.
  shape(t, o, fn) { if (this.cur) return fn(); this.parts.push({ t, ...o }); this.cur = this.parts.length; fn(); this.cur = 0; }
  get(x, y, z) { return this.m.get(x + 64 + (z + 64) * 256 + (y + 8) * 65536) || 0; }
  box(x0, y0, z0, x1, y1, z1, id) { for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) this.set(x, y, z, id); }
  ring(x0, y, z0, x1, z1, id) { for (let x = x0; x <= x1; x++) { this.set(x, y, z0, id); this.set(x, y, z1, id); } for (let z = z0; z <= z1; z++) { this.set(x0, y, z, id); this.set(x1, y, z, id); } }
  disc(cx, y, cz, r, id, hollow) {
    if (this.cur || (y < 0 && NAT[id]) || SOFTB[id]) return this.disc0(cx, y, cz, r, id, hollow); const l = this.parts.at(-1);
    if (l?.t === 'lathe' && l.cx === cx && l.cz === cz && l.rings.at(-1)[0] === y - 1) { l.rings.push([y, r, id, hollow ? 1 : 0]); this.cur = this.parts.length; this.disc0(cx, y, cz, r, id, hollow); this.cur = 0; } else this.shape('lathe', { cx, cz, rings: [[y, r, id, hollow ? 1 : 0]] }, () => this.disc0(cx, y, cz, r, id, hollow));
  }
  disc0(cx, y, cz, r, id, hollow) { const R = Math.ceil(r); for (let z = -R; z <= R; z++) for (let x = -R; x <= R; x++) { const d = Math.hypot(x, z); if (d <= r && (!hollow || d > r - 1.1)) this.set(cx + x, y, cz + z, id); } }
  dome(cx, y, cz, r, id, squash = 1) { if (SOFTB[id]) return this.dome0(cx, y, cz, r, id, squash); this.shape('dome', { cx, y, cz, r, id, squash }, () => this.dome0(cx, y, cz, r, id, squash)); }
  dome0(cx, y, cz, r, id, squash) { for (let k = 0; k <= Math.ceil(r * squash); k++) { const q = r * Math.sqrt(Math.max(0, 1 - (k / (r * squash + 0.3)) ** 2)); this.disc(cx, y + k, cz, q + 0.2, id); } }
  gable(x0, z0, x1, z1, y, id, wall, alongX) { this.shape('gable', { x0, z0, x1, z1, y, id, wall, alongX: !!alongX }, () => this.gable0(x0, z0, x1, z1, y, id, wall, alongX)); }
  gable0(x0, z0, x1, z1, y, id, wall, alongX) {
    for (let k = 0; ; k++) {
      const a = (alongX ? z0 : x0) - 1 + k, b = (alongX ? z1 : x1) + 1 - k; if (a > b) break;
      if (alongX) { for (let x = x0 - 1; x <= x1 + 1; x++) { this.set(x, y + k, a, id); this.set(x, y + k, b, id); } for (let z = a + 1; z < b; z++) { this.set(x0, y + k, z, wall); this.set(x1, y + k, z, wall); } }
      else { for (let z = z0 - 1; z <= z1 + 1; z++) { this.set(a, y + k, z, id); this.set(b, y + k, z, id); } for (let x = a + 1; x < b; x++) { this.set(x, y + k, z0, wall); this.set(x, y + k, z1, wall); } }
    }
  }
  hip(x0, z0, x1, z1, y, id) { this.shape('hip', { x0, z0, x1, z1, y, id }, () => this.hip0(x0, z0, x1, z1, y, id)); }
  hip0(x0, z0, x1, z1, y, id) { for (let k = 0; x0 - 1 + k <= x1 + 1 - k && z0 - 1 + k <= z1 + 1 - k; k++) { const a = x0 - 1 + k, b = x1 + 1 - k, c = z0 - 1 + k, d = z1 + 1 - k; this.box(a, y + k, c, b, y + k, d, id); } }
}

// A generic house body: walls, windows, floors and a roof in the style of its age. Front is +z.
function body(p, S, r, x0, z0, x1, z1, floors, o = {}) {
  const wall = o.wall ?? r.pick(S.walls), roof = o.roof ?? r.pick(S.roofs), fh = S.fh, top = floors * fh, shape = o.shape ?? S.roof;
  const door = o.door ?? Math.floor((x0 + x1) / 2), curtain = wall === B.GLASS || wall === B.GLASSD;
  p.room ??= { x0, z0, x1, z1, y0: 0, fh, floors, door }; p.box(x0, -1, z0, x1, -1, z1, S.base);
  for (let y = 0; y < top; y++) {
    const f = Math.floor(y / fh), q = y % fh, line = q === fh - 1;
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
      const ex = x === x0 || x === x1, ez = z === z0 || z === z1;
      if (!ex && !ez) { if (line) p.set(x, y, z, B.PLANK); continue; }
      let id = wall;
      const along = ez ? x - x0 : z - z0, len = ez ? x1 - x0 : z1 - z0;
      if (ex && ez) id = S.trim; else if (line && floors > 1) id = S.trim; else if (y === 0) id = S.base;
      else if (curtain) id = along % 3 === 0 ? S.trim : wall;
      else if (S.win && q >= 1 && q <= fh - 2 && along % 2 === (len % 4 === 0 ? 0 : 1) && along > 0 && along < len && !(f === 0 && ez && z === z1 && Math.abs(x - door) < 2)) id = S.win;
      if (f === 0 && z === z1 && x === door && y < 3) id = y < 2 || fh > 4 ? S.door : id;
      p.set(x, y, z, id);
    }
  }
  const mx = Math.floor((x0 + x1) / 2), mz = Math.floor((z0 + z1) / 2);
  if (shape === 'none') { /* whoever asked will roof it */ }
  else if (shape === 'gable') p.gable(x0, z0, x1, z1, top, roof, wall, o.alongX ?? r.chance(0.5));
  else if (shape === 'hip') p.hip(x0, z0, x1, z1, top, roof);
  else if (shape === 'low') p.shape('hip', { x0, z0, x1, z1, y: top, id: roof, rise: 2.7 }, () => { p.box(x0 - 1, top, z0 - 1, x1 + 1, top, z1 + 1, roof); p.box(x0 + 1, top + 1, z0 + 1, x1 - 1, top + 1, z1 - 1, roof); if (x1 - x0 > 5) p.box(x0 + 3, top + 2, z0 + 3, x1 - 3, top + 2, z1 - 3, roof); });
  else if (shape === 'tiers') { // sweeping eaves, then a smaller roof riding above them
    const s = Math.min(x1 - x0, z1 - z0); p.shape('skirt', { x0, z0, x1, z1, y: top, id: roof }, () => { p.box(x0 - 1, top, z0 - 1, x1 + 1, top, z1 + 1, roof); p.box(x0, top + 1, z0, x1, top + 1, z1, roof); }); if (s < 5) p.hip(x0 + 2, z0 + 2, x1 - 2, z1 - 2, top + 2, roof); else { for (let y = 2; y < 4; y++) p.ring(x0 + 2, top + y, z0 + 2, x1 - 2, z1 - 2, y === 2 ? wall : S.trim); p.hip(x0 + 2, z0 + 2, x1 - 2, z1 - 2, top + 4, roof); }
  }
  else if (shape === 'dome') { p.box(x0, top, z0, x1, top, z1, roof); p.ring(x0, top + 1, z0, x1, z1, wall); if (r.chance(0.55)) p.dome(mx, top + 1, mz, Math.min(x1 - x0, z1 - z0) / 2 - 0.9, r.pick([B.ROOFBLUE, B.COPPER, B.TERRA])); else { p.box(x0 + 1, top + 1, z0 + 1, x0 + 2, top + 3, z0 + 2, wall); p.set(x1 - 1, top + 1, z1 - 1, B.BUSH); } }
  else if (shape === 'parapet') { p.box(x0, top, z0, x1, top, z1, roof); p.ring(x0, top + 1, z0, x1, z1, wall); for (let x = x0 + 1; x < x1; x += 2) p.set(x, top - 1, z1 + 1, S.trim); }
  else {
    p.box(x0, top, z0, x1, top, z1, roof); p.ring(x0, top + 1, z0, x1, z1, S.trim);
    if (shape === 'flat') { const id = r.chance(0.5) ? B.PLANKD : B.STEEL; p.shape(id === B.STEEL ? 'vents' : 'cistern', { x: mx - 1, z: mz - 1, y: top + 1 }, () => p.box(mx - 1, top + 1, mz - 1, mx, top + 3, mz, id)); p.box(x1 - 2, top + 1, z0 + 1, x1 - 1, top + 1, z0 + 2, B.IRON); }
    if (shape === 'garden') { p.box(x0 + 1, top + 1, z0 + 1, mx, top + 1, z1 - 1, B.GRASS); p.set(x0 + 2, top + 2, z0 + 2, B.LEAF); p.set(x0 + 2, top + 3, z0 + 2, B.LEAF); p.set(x0 + 1, top + 2, z1 - 2, B.BUSH); p.box(mx + 1, top + 1, z0 + 1, x1 - 1, top + 1, z1 - 1, B.SOLAR); }
    if (shape === 'terrace') { p.box(x0 + 1, top + 1, z0 + 1, x1 - 1, top + 1, z1 - 1, B.GRASS); p.dome(mx, top + 2, mz, 1.8, B.LEAF2); p.set(mx, top + 5, mz, B.GLOW); }
  }
  return { top, wall, roof, mx, mz, door };
}
function chimney(p, x, z, h, id = B.COBBLE, w = 0) { p.shape('stack', { x, z, h: h + 1, w: w + 1, id }, () => p.box(x, 0, z, x + w, h, z + w, id)); p.smoke.push([x + w / 2, h + 1, z + w / 2]); }
function garden(p, r, w, d, S, age) {
  if (age === 0) return;
  for (let x = 0; x < w; x++) for (const z of [0, d - 1]) if (!p.get(x, 0, z) && Math.abs(x - (w >> 1)) > 1) { if (r.chance(0.35)) p.set(x, 0, z, r.pick([B.FLOWERR, B.FLOWERY, B.FLOWERW, B.FLOWERB, B.BUSH])); }
}

const homes = (p, a, S, r, land) => {
  if (land !== 'temperate' && landHome(p, a, S, r, land)) return;
  if (a === 0) { // round hide hut
    p.disc(4, -1, 4, 3.4, B.PATH);
    for (let y = 0; y < 6; y++) p.disc(4, y, 4, 3.6 - y * 0.62, r.chance(0.3) ? B.HIDED : B.HIDE, true);
    p.set(4, 6, 4, B.LOG); p.set(3, 6, 4, B.LOG); p.set(4, 7, 5, B.LOG);
    p.set(4, 0, 7, B.TIMBER); p.set(4, 1, 7, B.TIMBER); p.set(4, 1, 6, B.TIMBER); p.smoke.push([4, 7, 4]); return;
  }
  let floors = S.floors[0]; if (a >= 3) floors = Math.max(1, floors + r.int(-1, a >= 6 ? 2 : 0));
  const inset = a === 8 ? 0 : 0, h = body(p, S, r, 1 + inset, 1, 7 - inset, 7, floors);
  if (a === 2 && land === 'temperate') { for (const x of [1, 3, 5, 7]) p.box(x, 0, 8, x, S.fh - 1, 8, B.MARBLE); p.box(0, S.fh, 8, 8, S.fh, 8, h.roof); }
  if (a === 3 && (land === 'temperate' || land === 'east')) { for (const z of [1, 7]) for (let x = 1; x <= 7; x += 3) p.box(x, S.fh, z, x, h.top - 1, z, B.TIMBER); }
  if (a >= 3 && a <= 5 && (land === 'temperate' || land === 'cold')) chimney(p, 6, 2, h.top + (a === 5 ? 5 : 4), a === 5 ? B.BRICKD : B.COBBLE);
  if (a === 6 && floors > 2) for (let f = 1; f < floors; f++) { p.box(3, f * 4, 8, 5, f * 4, 8, B.CONCRETE); p.set(3, f * 4 + 1, 8, B.POST); }
  if (a === 8) for (let f = 2; f < floors; f += 2) { p.box(0, f * 4, 2, 0, f * 4, 6, B.WHITE); p.box(0, f * 4 + 1, 2, 0, f * 4 + 1, 6, B.LEAF2); p.box(8, f * 4 + 2, 2, 8, f * 4 + 2, 6, B.WHITE); p.box(8, f * 4 + 3, 2, 8, f * 4 + 3, 6, B.LEAF); }
  if (a >= 3 && a <= 6) p.set(h.door + 1, 2, 8, B.LAMP);
};

const works = {
  store(p, a, S, r) {
    if (a <= 1) { // raised round store
      for (const [x, z] of [[2, 2], [6, 2], [2, 6], [6, 6]]) p.box(x, 0, z, x, 1, z, B.LOG);
      p.disc(4, 2, 4, 3.2, B.PLANK); for (let y = 3; y < 6; y++) p.disc(4, y, 4, 3, a ? B.MUD : B.HIDED, true); for (let k = 0; k < 4; k++) p.disc(4, 6 + k, 4, 3.8 - k, B.THATCH); return;
    }
    const h = body(p, S, r, 1, 1, 7, 7, a > 5 ? 2 : 1, { wall: a === 3 ? B.PLANK : a === 5 ? B.BRICKD : undefined, roof: a === 3 ? B.ROOFRED : undefined, shape: a > 5 ? 'flat' : undefined });
    p.set(0, 0, 8, B.HAY); p.set(1, 0, 8, B.PLANKD); p.set(7, 0, 8, B.PLANKD); p.set(7, 1, 8, B.PLANKD); p.set(8, 0, 8, B.HAY);
    if (a === 7) p.box(1, h.top - 1, 8, 7, h.top, 8, B.ROOFGREEN); if (a === 8) p.dome(4, h.top + 1, 4, 3, B.GLOW, 0.8);
  },
  craft(p, a, S, r) {
    const h = body(p, S, r, 1, 1, a < 5 ? 7 : 9, 6, S.floors[1], { alongX: true, wall: a === 0 ? B.LOG : undefined });
    if (a < 5) { p.box(8, -1, 2, 10, -1, 6, B.COBBLE); p.box(9, 0, 3, 10, 0, 4, B.COBBLE); p.set(9, 1, 3, B.EMBER); p.set(9, 0, 6, B.IRON); p.set(8, 0, 6, B.LOG); chimney(p, 10, 2, h.top + 2); } else if (a < 7) { chimney(p, 8, 2, h.top + 9, B.BRICKD, 1); chimney(p, 2, 2, h.top + 7, B.BRICKD, 1); p.box(2, 0, 7, 4, 0, 8, B.PLANK); p.set(8, 0, 8, B.IRON); } else { p.shape('solar', { x0: 2, x1: 8, z0: 2, z1: 3, y: h.top + 1 }, () => p.box(2, h.top + 1, 2, 8, h.top + 2, 3, B.SOLAR)); p.set(9, h.top + 2, 5, a === 8 ? B.GLOW : B.STEEL); }
  },
  learn(p, a, S, r) {
    const h = body(p, S, r, 1, 1, 9, 6, Math.max(1, S.floors[1]), { alongX: true, roof: a === 4 ? B.ROOFBLUE : undefined });
    if (a === 2 || a === 4) { for (let x = 1; x <= 9; x += 2) p.box(x, 0, 8, x, S.fh - 1, 8, B.MARBLE); p.box(0, S.fh, 7, 10, S.fh, 8, h.roof); }
    if (a >= 3 && a <= 6) { const y = h.top + 3; p.box(4, h.top, 2, 6, y + 3, 4, h.wall); p.box(5, y + 1, 4, 5, y + 2, 4, B.BELL); p.hip(4, 2, 6, 4, y + 4, a === 6 ? B.COPPER : B.ROOFBLUE); }
    if (a >= 7) { p.dome(5, h.top + 1, 3, 2.6, a === 8 ? B.GLOW : B.WHITE); }
  },
  guard(p, a, S, r) {
    const hh = [0, 0, 11, 13, 16, 12, 12, 14, 22][a], wall = a === 3 ? B.COBBLE : S.walls[0];
    p.box(1, -1, 1, 5, -1, 5, S.base);
    for (let y = 0; y < hh; y++) { p.ring(1, y, 1, 5, 5, y % 5 === 4 ? S.trim : wall); if (y % 5 === 2) for (const [x, z] of [[3, 1], [3, 5], [1, 3], [5, 3]]) p.set(x, y, z, S.win); }
    p.box(3, 0, 5, 3, 1, 5, S.door); p.box(0, hh, 0, 6, hh, 6, S.trim); p.ring(0, hh + 1, 0, 6, 6, wall);
    if (a < 6) { for (const [x, z] of [[1, 1], [5, 1], [1, 5], [5, 5]]) p.box(x, hh + 1, z, x, hh + 3, z, S.trim); p.set(3, hh + 2, 3, B.BELL); p.hip(1, 1, 5, 5, hh + 4, S.roofs[0]); } else { p.box(3, hh + 1, 3, 3, hh + 5, 3, B.STEEL); p.set(3, hh + 6, 3, a === 8 ? B.GLOW : B.RED); }
  },
  hall(p, a, S, r) {
    const h = body(p, S, r, 1, 1, 9, 6, a < 4 ? 1 : a < 7 ? 2 : 3, { alongX: true, wall: a === 0 ? B.LOG : a === 3 ? B.COBBLE : undefined, roof: a === 4 ? B.ROOFBLUE : undefined });
    if (a < 2) { for (const x of [1, 9]) { p.box(x, 0, 8, x, 4, 8, B.LOG); p.set(x, 5, 8, a ? B.YELLOW : B.RED); p.set(x, 2, 8, B.CLOTH); } p.set(4, h.top - 1, 7, B.RED); p.set(6, h.top - 1, 7, B.RED); }
    else if (a === 2 || (a > 3 && a < 7)) { for (let x = 1; x <= 9; x += 2) if (x !== 5) p.box(x, 0, 8, x, S.fh - 1, 8, B.MARBLE); p.box(0, S.fh, 7, 10, S.fh, 8, a === 2 ? B.MARBLE : S.trim); if (a > 3) { const y = h.top + 3; p.box(4, h.top, 2, 6, y + 4, 4, h.wall); p.box(5, y + 2, 5, 5, y + 2, 5, B.WHITE); p.hip(4, 2, 6, 4, y + 5, B.COPPER); } }
    else if (a === 3) for (const [x, z] of [[1, 1], [9, 1], [1, 6], [9, 6]]) { p.box(x, 0, z, x, h.top + 4, z, B.COBBLE); p.set(x, h.top + 5, z, B.RED); }
    else { p.dome(5, h.top + 1, 3, 3, a === 8 ? B.WHITE : B.COPPER, 0.8); if (a === 8) p.set(5, h.top + 4, 3, B.GLOW); for (const x of [2, 8]) p.box(x, 0, 8, x, 5, 8, B.STEEL); p.set(2, 6, 8, B.BLUE); p.set(8, 6, 8, B.BLUE); }
  },
  clinic(p, a, S, r) {
    body(p, S, r, 1, 1, 7, 7, a < 4 ? 1 : a < 7 ? 2 : 3, { wall: a < 4 ? undefined : a === 5 ? B.CLOTH : B.WHITE });
    const y = a < 4 ? S.fh - 1 : S.fh, sign = a < 4 ? B.ROOFGREEN : B.RED; for (let i = -1; i < 2; i++) for (let k = -1; k < 2; k++) p.set(4 + i, y + 1 + k, 8, i && k ? B.WHITE : sign); // a cross over the door, green while herbs do the healing
    if (a > 5) { p.box(2, 0, 8, 2, 1, 8, B.LEAF); p.box(6, 0, 8, 6, 1, 8, B.LEAF); }
  },
  police(p, a, S, r) {
    const h = body(p, S, r, 1, 1, 7, 7, 2, { wall: a < 6 ? B.BRICKD : undefined }); p.box(2, S.fh - 1, 8, 6, S.fh - 1, 8, B.BLUE); for (const x of [2, 6]) { p.box(x, 0, 8, x, 1, 8, B.IRON); p.set(x, 2, 8, a === 8 ? B.GLOW : B.LAMP); } if (a > 5 && S.roof === 'flat') { p.box(4, h.top + 1, 4, 4, h.top + 5, 4, B.STEEL); p.set(4, h.top + 6, 4, B.BLUE); }
  },
  trade(p, a, S, r) {
    if (a <= 3) { // open stalls
      p.open = true; p.box(0, -1, 0, 10, -1, 8, a === 2 ? B.PAVE : B.ROADCOB);
      for (const [x, z, c] of [[1, 1, B.RED], [7, 1, B.BLUE], [1, 5, B.YELLOW], [7, 5, B.ROOFGREEN]]) {
        for (const [i, j] of [[0, 0], [2, 0], [0, 2], [2, 2]]) p.box(x + i, 0, z + j, x + i, 2, z + j, B.TIMBER);
        p.shape('canopy', { x0: x, z0: z, x1: x + 2, z1: z + 2, y: 3, id: c }, () => { for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) p.set(x + i, 3, z + j, i % 2 ? B.CLOTH : c); });
        p.set(x + 1, 0, z, B.PLANK); p.set(x + 1, 1, z, r.pick([B.TERRA, B.HAY, B.BERRY, B.BUSH]));
      } return;
    }
    const h = body(p, S, r, 1, 1, 9, 6, S.floors[1], { alongX: true });
    p.shape('awning', { x0: 1, x1: 9, z: 7, y: 3, id: a === 8 ? B.GLOW : B.RED }, () => { for (let x = 1; x <= 9; x++) { p.set(x, 3, 7, x % 2 ? B.CLOTH : a === 8 ? B.GLOW : B.RED); p.set(x, 3, 8, x % 2 ? B.CLOTH : a === 8 ? B.GLOW : B.RED); } });
    if (a >= 6) p.shape('sign', { x0: 2, x1: 9, z: 6.3, y: h.top + 2 }, () => p.box(2, h.top + 1, 6, 8, h.top + 2, 6, B.LAMP));
  },
  park(p, a, S, r) {
    p.open = true; p.box(0, -1, 0, 8, -1, 8, B.GRASS); p.box(4, -1, 0, 4, -1, 8, B.PAVE); p.box(0, -1, 4, 8, -1, 4, B.PAVE);
    p.disc(4, 0, 4, 2.3, B.MARBLE, true); p.disc(4, 0, 4, 1.2, B.SKY); p.box(4, 0, 4, 4, 3, 4, B.MARBLE); p.set(4, 4, 4, a === 8 ? B.GLOW : B.GOLD);
    for (const [x, z] of [[1, 1], [7, 1], [1, 7], [7, 7]]) { if (a % 2) { p.box(x, 0, z, x, 2, z, B.LOG); p.dome(x, 3, z, 1.4, r.chance(0.4) ? B.BLOSSOM : B.LEAF2); } else { p.set(x, 0, z, B.BUSH); p.set(x, 1, z, B.LEAF); } }
    for (const [x, z] of [[2, 0], [0, 2], [6, 8], [8, 6], [6, 0], [0, 6], [2, 8], [8, 2]]) p.set(x, 0, z, r.pick([B.FLOWERR, B.FLOWERY, B.FLOWERB, B.FLOWERP]));
  },
  // A real park: lawns, paths, trees, a pond, a bandstand, flower beds, benches and somewhere to swing.
  green(p, a, S, r) {
    const path = a > 3 ? B.PAVE : B.PATH, put = (k, x, z, d) => p.props.push({ k, x, z, d }); p.open = true; p.props = []; p.box(0, -1, 0, 18, -1, 14, B.GRASS);
    p.box(9, -1, 0, 9, -1, 14, path); p.box(0, -1, 7, 18, -1, 7, path); p.ring(3, -1, 3, 15, 11, path); p.disc(9, -1, 7, 2.6, path);
    for (let x = 0; x <= 18; x++) for (const z of [0, 14]) if (Math.abs(x - 9) > 1) p.set(x, 0, z, B.BUSH); for (let z = 1; z < 14; z++) for (const x of [0, 18]) if (Math.abs(z - 7) > 1) p.set(x, 0, z, B.BUSH);
    p.disc(6, 0, 5, 1.7, B.MARBLE, true); p.disc(6, 0, 5, 0.9, B.SKY); // the pond, and the ducks know it
    if (a < 7) { for (const [x, z] of [[8, 6], [10, 6], [8, 8], [10, 8]]) p.box(x, 0, z, x, 3, z, a > 4 ? B.IRON : B.TIMBER); p.hip(8, 6, 10, 8, 4, a > 4 ? B.COPPER : B.ROOFRED); } else { p.box(9, 0, 7, 9, 3, 7, B.WHITE); p.disc(9, 4, 7, 2.4, B.SOLAR); if (a === 8) p.set(9, 5, 7, B.GLOW); }
    const leaf = () => r.pick([B.LEAF, B.LEAF2, B.LEAF2, B.BLOSSOM]); for (const [x, z] of [[1, 2], [17, 2], [1, 12], [17, 12], [5, 13], [13, 1]]) { p.box(x, 0, z, x, 3, z, r.chance(0.3) ? B.BIRCH : B.LOG); p.dome(x, 3, z, 1.7, leaf()); }
    for (const [x, z] of [[5, 9], [6, 9], [7, 9], [5, 10], [6, 10], [7, 10], [2, 5], [2, 9], [16, 5], [16, 9], [11, 13], [7, 1]]) p.set(x, 0, z, r.pick([B.FLOWERR, B.FLOWERY, B.FLOWERB, B.FLOWERP, B.LAVENDER, B.FLOWERW]));
    if (a > 3) p.box(11, -1, 4, 14, -1, 6, B.SAND); if (a > 3) { put('swing', 12, 4, 0); put('swing', 13, 4, 0); put('slide', 13, 6, 1); }
    put('bench', 8, 3, 0); put('bench', 4, 7, 2); put('bench', 14, 8, 0); put('bench', 12, 11, 2); put('bench', 3, 10, 1); put('bench', 15, 4, 3);
    for (const [x, z] of [[7, 12], [11, 2]]) { p.box(x, 0, z, x, 2, z, B.LAMPPOST); p.set(x, 3, z, a === 8 ? B.GLOW : B.LAMP); }
  },
  power(p, a, S, r) {
    if (a === 5 || a === 6) { const h = body(p, S, r, 1, 1, 9, 5, 2, { alongX: true, wall: B.BRICK, roof: B.SLATE, shape: 'gable' }); for (const x of [2, 6]) chimney(p, x, 6, h.top + 14, B.BRICKD, 1); } else if (a === 7) {
      p.open = true; for (const z of [1, 4, 7]) p.shape('solar', { x0: 1, x1: 6, z0: z, z1: z + 1, y: 0 }, () => { for (let x = 1; x < 7; x++) { p.set(x, 0, z, B.STEEL); p.set(x, 1, z, B.SOLAR); p.set(x, 0, z + 1, B.SOLAR); } });
      p.shape('pole', { x: 9, y: 0, z: 4, h: 18.6, r0: 0.62, r1: 0.34, id: B.WHITE }, () => p.box(9, 0, 4, 9, 18, 4, B.WHITE)); p.spin = { x: 9, y: 18, z: 5, r: 8, id: B.WHITE, n: 3 };
    } else { p.disc(5, -1, 4, 4.3, B.WHITE); p.disc(5, 0, 4, 4.2, B.WHITE, true); for (const [x, z] of [[1, 4], [9, 4], [5, 0], [5, 8]]) p.box(x, 0, z, x, 7, z, B.WHITE); p.glow = { x: 5, y: 5, z: 4, r: 2.4 }; }
  },
  farm(p, a, S, r) {
    p.open = true;
    if (a <= 6) {
      const x1 = a >= 5 ? 8 : 12;
      for (let z = 1; z < 8; z++) for (let x = 1; x < x1; x++) if (x % 6 === 0) p.set(x, -1, z, a ? B.SKY : B.SOIL); else { p.set(x, -1, z, B.SOIL); p.crops.push([x, 0, z]); }
      for (let x = 0; x <= x1; x += 2) { p.set(x, 0, 0, B.POST); p.set(x, 0, 8, x === 6 ? 0 : B.POST); }
      if (a === 3 || a === 4) { p.shape('pole', { x: 12, y: 0, z: 4, h: 10, r0: 1.5, r1: 0.85, id: B.PLANKD, cap: B.THATCH }, () => p.box(12, 0, 4, 12, 9, 4, B.PLANKD)); p.spin = { x: 12, y: 9, z: 5, r: 5, id: B.CLOTH, n: 4 }; }
      if (a >= 5) { for (let y = 0; y < 5; y++) p.ring(9, y, 1, 12, 5, y === 4 ? B.CLOTH : B.RED); p.hip(9, 1, 12, 5, 5, B.SLATE); p.box(10, 0, 5, 11, 2, 5, B.CLOTH); p.shape('silo', { x: 11, z: 8, h: 8, r: 1.35, id: B.STEEL, cap: B.RED }, () => { p.box(10, 0, 7, 11, 7, 8, B.STEEL); p.box(10, 8, 7, 11, 8, 8, B.RED); }); }
    } else if (a === 7) for (const z of [0, 5]) { p.shape('tunnel', { x0: 0, x1: 12, z0: z, z1: z + 3, y: 0 }, () => { for (let x = 0; x < 13; x++) { p.set(x, -1, z + 1, B.SOIL); p.set(x, -1, z + 2, B.SOIL); for (let k = 0; k < 4; k++) if (x % 3 === 0) p.set(x, k === 0 || k === 3 ? 0 : 0, z + k, B.STEEL); p.set(x, 1, z, B.GLASS); p.set(x, 1, z + 3, B.GLASS); p.set(x, 2, z + 1, x % 3 ? B.GLASS : B.STEEL); p.set(x, 2, z + 2, x % 3 ? B.GLASS : B.STEEL); if (x % 3) { p.crops.push([x, 0, z + 1], [x, 0, z + 2]); } } }); }
    else for (let f = 0; f < 6; f++) { const y = f * 4; p.box(2, y - 1, 1, 10, y - 1, 7, B.WHITE); for (const [x, z] of [[2, 1], [10, 1], [2, 7], [10, 7]]) p.box(x, y, z, x, y + 2, z, B.WHITE); p.box(6, y, 4, 6, y + 2, 4, B.GLOW); for (let z = 1; z < 8; z++) for (let x = 3; x < 10; x++) if ((x !== 6 || z !== 4) && (z === 1 || z === 7 || z === 3 || z === 5)) p.crops.push([x, y, z]); }
  },
};

const wonders = [
  (p) => { // Standing Stones
    p.open = true; p.disc(8, -1, 8, 8, B.PATH); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283, x = Math.round(8 + Math.cos(a) * 6), z = Math.round(8 + Math.sin(a) * 6); p.shape('stone', { x: 8.5 + Math.cos(a) * 6, z: 8.5 + Math.sin(a) * 6, h: 6, a, s: i, id: B.STONE }, () => p.box(x, 0, z, x, 5, z, B.STONE)); if (i % 2 === 0) p.shape('lintel', { a: 8.5 + Math.cos(a) * 6, b: 8.5 + Math.sin(a) * 6, c: 8.5 + Math.cos(a + 0.6283) * 6, d: 8.5 + Math.sin(a + 0.6283) * 6, y: 6, id: B.MOSS }, () => { const b = (i + 1) / 10 * 6.283; for (let t = 0; t <= 1; t += 0.2) p.set(Math.round(8 + Math.cos(a + (b - a) * t) * 6), 6, Math.round(8 + Math.sin(a + (b - a) * t) * 6), B.MOSS); }); }
    p.box(7, 0, 7, 9, 0, 9, B.COBBLE); p.set(8, 1, 8, B.EMBER);
  },
  (p) => { for (let k = 0; k < 5; k++) { const a = k * 1.5 | 0, y = k * 3; p.box(a, y, a, 16 - a, y + 2, 16 - a, k % 2 ? B.MUDL : B.MUD); p.ring(a, y + 2, a, 16 - a, 16 - a, B.CLAY); } for (let i = 0; i < 15; i++) p.box(7, 0, 17 - Math.ceil(i / 2) - 1, 9, i, 17 - Math.ceil(i / 2) - 1, B.SANDSTONE); p.box(7, 15, 7, 9, 17, 9, B.ROOFBLUE); p.box(7, 18, 7, 9, 18, 9, B.GOLD); p.set(8, 19, 8, B.EMBER); },
  (p) => { p.box(0, -1, 0, 16, 0, 16, B.MARBLE); p.box(1, 1, 1, 15, 1, 15, B.MARBLE); for (let i = 2; i <= 14; i += 2) for (const e of [2, 14]) { p.box(i, 2, e, i, 9, e, B.MARBLE); p.box(e, 2, i, e, 9, i, B.MARBLE); } p.box(5, 2, 5, 11, 9, 11, B.CLOTH); p.box(8, 2, 11, 8, 5, 11, B.GOLD); p.box(1, 10, 1, 15, 10, 15, B.MARBLE); p.gable(2, 2, 14, 14, 11, B.TERRA, B.MARBLE, false); p.box(8, 13, 14, 8, 14, 14, B.GOLD); },
  (p) => { p.box(0, -1, 0, 16, -1, 16, B.COBBLE); for (let y = 0; y < 8; y++) p.ring(1, y, 1, 15, 15, y === 0 ? B.COBBLE : B.STONE); for (let i = 1; i <= 15; i += 2) for (const e of [1, 15]) { p.set(i, 8, e, B.STONE); p.set(e, 8, i, B.STONE); } for (const [x, z] of [[2, 2], [14, 2], [2, 14], [14, 14]]) { for (let y = 0; y < 13; y++) p.disc(x, y, z, 2.2, y % 4 === 3 ? B.COBBLE : B.STONE, true); for (let k = 0; k < 5; k++) p.disc(x, 13 + k, z, 3 - k * 0.6, B.ROOFBLUE); p.box(x, 18, z, x, 20, z, B.TIMBER); p.set(x + 1, 20, z, B.RED); } for (let y = 0; y < 18; y++) p.ring(5, y, 4, 11, 10, y % 6 === 5 ? B.COBBLE : B.STONE); for (const y of [4, 10, 15]) for (const x of [6, 8, 10]) p.set(x, y, 10, B.WINDOW); p.hip(5, 4, 11, 10, 18, B.ROOFBLUE); p.box(7, 0, 15, 9, 3, 15, B.TIMBER); p.box(6, 6, 15, 10, 9, 15, B.COBBLE); p.box(7, 5, 16, 9, 7, 16, B.RED); },
  (p) => { p.box(0, -1, 0, 16, -1, 16, B.PAVE); for (let y = 0; y < 10; y++) { p.ring(3, y, 1, 13, 15, y === 9 ? B.CLOTH : B.SANDSTONE); p.ring(1, y, 4, 15, 11, y === 9 ? B.CLOTH : B.SANDSTONE); } for (let i = 5; i < 12; i += 2) { p.box(i, 2, 15, i, 6, 15, B.WINDOW); p.box(1, 2, i, 1, 6, i, B.GLASS); p.box(15, 2, i, 15, 6, i, B.GLASS); } p.box(2, 10, 2, 14, 10, 14, B.TERRA); for (let y = 11; y < 14; y++) p.disc(8, y, 8, 5.2, y === 12 ? B.WINDOW : B.CLOTH, true); p.dome(8, 14, 8, 5.4, B.TERRA, 1.25); p.box(8, 21, 8, 8, 23, 8, B.CLOTH); p.set(8, 24, 8, B.GOLD); p.box(7, 0, 15, 9, 3, 15, B.DOOR); for (const x of [2, 14]) { p.box(x - 1, 0, 14, x, 15, 15, B.SANDSTONE); p.hip(x - 1, 14, x, 15, 16, B.ROOFBLUE); } },
  (p) => { p.box(0, -1, 0, 16, -1, 16, B.ROADCOB); for (let y = 0; y < 9; y++) for (let x = 0; x <= 16; x++) for (const z of [4, 15]) p.set(x, y, z, y === 8 ? B.SANDSTONE : x % 3 === 1 && y > 1 && y < 7 ? B.WINDOW : B.BRICK); for (let y = 0; y < 9; y++) for (let z = 4; z <= 15; z++) for (const x of [0, 16]) p.set(x, y, z, y === 8 ? B.SANDSTONE : B.BRICK); p.shape('vault', { x0: 0, x1: 16, z0: 4, z1: 15, y: 9, h: 5.4 }, () => { for (let z = 5; z < 15; z++) for (let x = 0; x <= 16; x++) p.set(x, 9 + Math.round(5 * Math.sin(x / 16 * Math.PI)), z, z % 3 ? B.GLASS : B.IRON); }); p.box(6, 0, 13, 10, 20, 16, B.BRICK); p.box(6, 14, 16, 10, 18, 16, B.CLOTH); p.box(8, 16, 16, 8, 18, 16, B.IRON); p.box(8, 16, 16, 9, 16, 16, B.IRON); p.hip(6, 13, 10, 16, 21, B.COPPER); p.box(7, 0, 16, 9, 4, 16, B.TIMBER); p.box(0, 0, 1, 16, 0, 1, B.IRON); p.box(0, 0, 3, 16, 0, 3, B.IRON); p.shape('loco', {}, () => { p.box(2, 1, 1, 9, 3, 3, B.BRICKD); p.box(10, 1, 1, 13, 2, 3, B.IRON); p.box(12, 3, 2, 12, 4, 2, B.IRON); }); p.smoke.push([12, 5, 2]); },
  (p) => { p.box(0, -1, 0, 16, -1, 16, B.PAVE); const step = [[2, 0, 14], [3, 14, 26], [4, 26, 37], [6, 37, 43]]; for (const [i, a, b] of step) for (let y = a; y < b; y++) { for (let k = i; k <= 16 - i; k++) for (const e of [i, 16 - i]) { const id = k % 2 === 0 || k === i || k === 16 - i ? B.SANDSTONE : y % 3 === 2 ? B.CONCRETE : B.GLASSD; p.set(k, y, e, id); p.set(e, y, k, id); } if (y === b - 1) p.box(i, y, i, 16 - i, y, 16 - i, B.CONCRETE); } p.hip(7, 7, 9, 9, 43, B.COPPER); p.box(8, 45, 8, 8, 53, 8, B.STEEL); p.set(8, 54, 8, B.EMBER); p.box(7, 0, 14, 9, 3, 14, B.GOLD); },
  (p) => { p.box(0, -1, 0, 16, -1, 16, B.PAVE); p.shape('twist', { cx: 8, cz: 8, h: 48 }, () => { for (let y = 0; y < 48; y++) { const r = 6.6 - y * 0.1, t = y * 0.07; const R = Math.ceil(r) + 1; for (let z = -R; z <= R; z++) for (let x = -R; x <= R; x++) { const u = Math.abs(x * Math.cos(t) - z * Math.sin(t)), v = Math.abs(x * Math.sin(t) + z * Math.cos(t)), m = Math.max(u, v, (u + v) * 0.75); if (m <= r && m > r - 1.25) p.set(8 + x, y, 8 + z, y % 6 === 5 ? B.WHITE : (x + z + y) % 7 === 0 ? B.STEEL : B.GLASS); } if (y % 12 === 11) p.disc(8, y, 8, r - 0.5, B.GRASS); } }); p.box(8, 48, 8, 8, 54, 8, B.STEEL); p.set(8, 55, 8, B.GLOW); },
  (p) => { p.disc(8, -1, 8, 8.2, B.WHITE); p.disc(8, 0, 8, 8, B.GLOW, true); p.shape('helix', { cx: 8, cz: 8, h: 52 }, () => { for (let y = 0; y < 52; y++) { for (let k = 0; k < 3; k++) { const a = y * 0.13 + k * 2.094, r = 6 * (1 - y / 70); const x = Math.round(8 + Math.cos(a) * r), z = Math.round(8 + Math.sin(a) * r); p.box(x, y, z, x + 1, y, z + 1, B.WHITE); } p.set(8, y, 8, B.GLOW); if (y % 13 === 12) { p.disc(8, y, 8, 5.5 - y * 0.05, B.WHITE); p.disc(8, y + 1, 8, 4.5 - y * 0.05, B.LEAF2, true); } } }); p.glow = { x: 8, y: 54, z: 8, r: 2.2 }; },
];

const cache = new Map();
// → { w, d, blocks: [x, y, z, id][], door, smoke, crops, spin, glow, open } already turned to face `rot` (0 +z, 1 +x, 2 -z, 3 -x)
export function blueprint(role, age, seed, rot, land = 'temperate') {
  const k = `${role}|${age}|${seed}|${rot}|${land}`; if (cache.has(k)) return cache.get(k);
  const R = ROLES[role], p = new Plan(R.w, R.d), r = new Rng(seed * 977 + age * 31 + role.length), S = styleOf(STYLE[age], age, land);
  if (role === 'court') { const a = Math.min(age, 5); castle(p, a, styleOf(STYLE[a], a, land), r, body, land); } else if (land === 'lanka' && lanka(role, p, age, S, r, body, (a) => works[role](p, a, S, r))) { /* built the island's way */ } else if (role === 'home') homes(p, age, S, r, land); else if (role === 'wonder') wonders[age](p, r); else works[role](p, age, S, r);
  if (land !== 'dry' && (role === 'home' || (role === 'learn' && land !== 'lanka') || role === 'store')) garden(p, r, R.w, R.d, S, age);
  // where people can be inside it, if there is an inside (drawn by render/rooms.js)
  if (role === 'home' && land !== 'lanka') { if (age === 0 ? land !== 'dry' && land !== 'tropical' : land === 'savanna' && age < 5) p.room = { round: [4.5, 4.5, 2.35], y0: 0, fh: 4, floors: 1 }; else if (land === 'tropical' && age && age < 6) p.room = { x0: 1, z0: 1, x1: 7, z1: 6, y0: 3, fh: 4, floors: 1, door: 4 }; else if (p.room && age >= 3 && age <= 5 && (land === 'temperate' || land === 'cold')) p.room.flue = true; } else if (role === 'guard') p.room = { x0: 1, z0: 1, x1: 5, z1: 5, y0: 0, fh: 5, floors: Math.max(1, Math.floor([0, 0, 11, 13, 16, 12, 12, 14, 22][age] / 5)), door: 3 };
  const w = R.w, d = R.d, turn = (x, z) => (rot === 0 ? [x, z] : rot === 1 ? [z, w - 1 - x] : rot === 2 ? [w - 1 - x, d - 1 - z] : [d - 1 - z, x]);
  const t3 = ([x, y, z]) => { const [a, b] = turn(x, z); return [a, y, b]; };
  const blocks = [], parts = p.parts.map((q) => ({ ...q, cells: [] }));
  for (const [key, id] of p.m) { const [x, z] = turn((key & 255) - 64, ((key >> 8) & 255) - 64), b = [x, (key >> 16) - 8, z, id], o = p.own.get(key); blocks.push(b); if (o && id) parts[o - 1].cells.push(b); }
  blocks.sort((a, b) => a[1] - b[1] || a[2] - b[2] || a[0] - b[0]);
  const side = rot % 2 === 1, spin = p.spin && { ...p.spin, ...(([x, y, z]) => ({ x, y, z }))(t3([p.spin.x, p.spin.y, p.spin.z])), rot }, glow = p.glow && { ...p.glow, ...(([x, y, z]) => ({ x, y, z }))(t3([p.glow.x, p.glow.y, p.glow.z])) };
  const out = { w: side ? d : w, d: side ? w : d, W: w, D: d, rot, role, blocks, parts: parts.filter((q) => q.cells.length), door: turn(w >> 1, p.front ?? d), front: p.front, yard: p.yard?.map(([x, z]) => turn(x, z)), posts: p.posts?.map(([x, z]) => turn(x, z)), inner: p.court ? Array.from({ length: (p.room.x1 - p.room.x0 + 1) * (p.room.z1 - p.room.z0 + 1) }, (_, i) => turn(p.room.x0 + i % (p.room.x1 - p.room.x0 + 1), p.room.z0 + Math.floor(i / (p.room.x1 - p.room.x0 + 1)))) : undefined, gateway: p.yard ? turn(w >> 1, d) : undefined, smoke: p.smoke.map(t3), crops: p.crops.map(t3), spin, glow, open: p.open, room: p.room, props: p.props?.map((q) => { const [x, z] = turn(q.x, q.z); return { ...q, x, z, d: (q.d + rot) % 4 }; }) };
  cache.set(k, out); return out;
}
