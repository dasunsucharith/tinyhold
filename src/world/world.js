// Endless seeded world, stored in 32x32 column chunks. Chunks are generated on demand;
// only chunks someone changed need saving. Drawing is handled elsewhere (render/terrain.js).
import { hash2, noise2, fbm, clamp, lerp, smooth } from '../core/noise.js';
import { B, SOLID, DECO, isLeaf, isLog } from './blocks.js';
import { treeBlocks, TREE_VARIANTS } from './trees.js';

export const CS = 32, H = 96, WL = 24;
const TREE_CELL = 5;
export const FREE = 0, BLOCKED = 1, RESERVED = 2;
const FC = 160; // one possible waterfall per cell of this size
import { HOMES } from '../sim/lands.js';
export const GEN = 2; // land recipe; saves remember theirs so their untouched land never changes shape
const key = (cx, cz) => (cx + 32768) * 65536 + (cz + 32768);

export class World {
  constructor(seed, gen = GEN, home = 'temperate') {
    this.seed = seed | 0; this.gen = gen; this.home = HOMES[home] ? home : 'temperate'; this.hc = HOMES[this.home].c; this.falls = new Map();
    this.chunks = new Map();
    this.last = null;
    this.onDirty = null; // called with a chunk whose blocks changed
  }

  // ---- land shape
  height(x, z) {
    const h = this.baseHeight(x, z); if (this.gen < 2) return h;
    const f = this.fallAt(x, z); return f ? this.fallShape(f, x, z, h).h : h;
  }
  // Waterfalls: a hill with two terraces, a stream along the top, and a lake below. At most one per cell,
  // always wholly inside its cell. Every home has one within sight of the first campfire.
  fallAt(x, z) {
    if (z < -44 && z > -144 && Math.abs(x) < 56) return this.homeFall();
    const gx = Math.floor(x / FC), gz = Math.floor(z / FC), k = gx + ',' + gz; let f = this.falls.get(k);
    if (f === undefined) {
      const s = this.seed, X = gx * FC + 52 + Math.floor(hash2(gx, gz, s + 700) * 56), Z = gz * FC + 52 + Math.floor(hash2(gx, gz, s + 701) * 56); f = null;
      if (Math.hypot(X, Z) > 215 && hash2(gx, gz, s + 702) < 0.62) { const h = this.baseHeight(X, Z); if (h > WL && h < 42 && this.climate(X, Z).m > 0.3) f = this.makeFall(X, Z, Math.floor(hash2(gx, gz, s + 703) * 4), hash2(gx, gz, s + 704), Math.max(h, WL + 4)); }
      this.falls.set(k, f);
    }
    return f;
  }
  homeFall() { const s = this.seed; return (this.hf ??= this.makeFall(Math.round((hash2(1, 1, s + 705) - 0.5) * 24), -92, 0, 0.45 + hash2(2, 2, s) * 0.3, 28)); }
  makeFall(x, z, dir, r, base) { const l1 = Math.min(56, base + 5 + Math.round(r * 5)); return { x, z, dir, l1, l2: Math.min(64, l1 + 6 + Math.round(r * 5)), w: r > 0.45 ? 3 : 2 }; }
  *fallsNear(x, z, r) {
    const seen = new Set(); if (this.gen < 2) return;
    for (let j = z - r; j <= z + r + FC; j += FC / 2) for (let i = x - r; i <= x + r + FC; i += FC / 2) { const f = this.fallAt(Math.min(i, x + r), Math.min(j, z + r)); if (f && !seen.has(f)) { seen.add(f); if (Math.hypot(f.x - x, f.z - z) < r) yield f; } }
  }
  // u runs downstream with the lip at 0, v runs across.
  fallShape(f, x, z, base) {
    const dx = x - f.x, dz = z - f.z, [u, v] = f.dir === 0 ? [dz, dx] : f.dir === 1 ? [dx, -dz] : f.dir === 2 ? [-dz, -dx] : [-dx, dz], a = Math.abs(v), o = { h: base, water: 0, from: 0, to: 0, u, v };
    if (u < -52 || u > 26 || a > 44) return o;
    const bend = u < -12 ? Math.round(2.6 * Math.sin((u + 12) * 0.24)) : 0, stream = u < 0 && u >= -32 && Math.abs(v - bend) <= f.w - (u < -26 ? 1 : 0), pond = u < -27 && Math.hypot(u + 32, v - 2) < 4.6;
    if (u < 0) {
      const jag = a > f.w + 1 ? Math.round((noise2(v / 5, f.x, this.seed + 710) - 0.35) * Math.min(7, (a - f.w) * 0.7)) : 0, k = smooth(42, 13, a) * smooth(-52, -39, u);
      if (u >= -Math.max(0, jag)) { const r = Math.hypot((u - 8) / 11, v / 14); o.h = r < 1.15 ? WL + 1 : Math.round(lerp(WL + 1, base, smooth(1.15, 1.9, r))); return o; }
      const top = u < -11 - (a > f.w + 1 ? Math.max(0, jag >> 1) : 0) ? f.l2 : f.l1, bump = a > f.w + 2 ? (noise2(x / 7, z / 7, this.seed + 711) - 0.4) * 3 : 0;
      o.h = clamp(Math.round(lerp(base, top + bump, k)), WL - 6, 76);
      if (stream || pond) { o.h = top - 1; o.water = top; if (u === -11) { o.from = f.l1 + 1; o.to = f.l2; o.h = f.l1 - 1; o.water = f.l1; } } else if (Math.abs(v - bend) <= f.w + 2 && u >= -34) o.h = Math.max(o.h, top); else if (u < -25 && Math.hypot(u + 32, v - 2) < 6.6) o.h = Math.max(o.h, top);
      return o;
    }
    const r = Math.hypot((u - 8) / 11, v / 14) + (noise2(x / 6, z / 6, this.seed + 712) - 0.5) * 0.24;
    if (r < 1 || (u < 3 && a <= f.w + 1)) o.h = WL - 1 - Math.round(3 * (1 - Math.min(1, r))); else if (r < 1.9) o.h = Math.round(lerp(WL + 1, base, smooth(1.1, 1.9, r)));
    if (u === 0 && a <= f.w) { o.from = WL + 1; o.to = f.l1; }
    return o;
  }
  baseHeight(x, z) {
    const s = this.seed, home = Math.hypot(x, z);
    let h = 28 + (fbm(x / 240, z / 240, s, 3) - 0.4) * 30 + (fbm(x / 46, z / 46, s + 50, 2) - 0.5) * 7;
    const far = smooth(70, 170, home);
    const m = smooth(0.52, 0.74, noise2(x / 210 + 0.37, z / 210 - 0.21, s + 90)) * far;
    if (m > 0) { const r = 1 - Math.abs(2 * fbm(x / 62, z / 62, s + 91, 4) - 1); h += m * r * r * 52; }
    h = lerp(28 + (noise2(x / 18, z / 18, s + 5) - 0.5) * 1.6, h, smooth(26, 85, home));
    if (this.gen > 1 && home > 62) { // painted canyons: stepped mesas with flat tops
      const { t, m: wet } = this.climate(x, z); if (t > 0.68 && wet < 0.4) { const k = clamp(Math.min((t - 0.68) / 0.05, (0.4 - wet) / 0.05, (noise2(x / 90, z / 90, s + 312) - 0.5) / 0.05), 0, 1), soft = this.home === 'temperate' ? 1 : smooth(62, 120, home), n = noise2(x / 27, z / 27, s + 316) * 0.75 + noise2(x / 9, z / 9, s + 317) * 0.25; if (k > 0) h += k * soft * (smooth(0.49, 0.52, n) * 8 + smooth(0.59, 0.62, n) * 8 + smooth(0.7, 0.73, n) * 7); }
    }
    if (this.home === 'lanka' && home < 230) h = this.lankaShape(x, z, h);
    // the great river that every settlement remembers, plus wandering side rivers
    const dr = Math.abs(z - (47 + 13 * Math.sin(x / 37 + s % 7) + 6 * Math.sin(x / 17)));
    if (dr < 22) h = lerp(WL - 4, h, smooth(3.5, 21, dr));
    const wr = Math.abs(fbm(x / 210, z / 210, s + 200, 2) - 0.5);
    if (home > 60 && wr < 0.045) h = lerp(WL - 3, h, Math.max(smooth(0.008, 0.045, wr), m * 0.7));
    return clamp(Math.round(h), 9, 82);
  }
  // The homeland of Sri Lanka in small: rice terraces to the west, tea hills to the north, a great rock to the east, a palm coast to the south.
  lankaAt(x, z) {
    const s = this.seed, n = noise2(x / 23, z / 23, s + 820) - 0.5; return { n, tea: Math.max(smooth(48, 26, Math.hypot(x - 90, z + 84) + n * 22), smooth(44, 24, Math.hypot(x + 96, z + 80) + n * 22)), paddy: Math.hypot((x + 88) / 33, (z + 5) / 24) + n * 0.35, rock: Math.hypot(x - 102, z + 8) / 12.5 + (noise2(x / 5, z / 5, s + 822) - 0.5) * 0.3, bay: Math.hypot(x / 86, (z - 128) / 38) + n * 0.28 };
  }
  lankaShape(x, z, h) {
    const o = this.lankaAt(x, z), s = this.seed;
    if (o.tea > 0) h = lerp(h, 30 + noise2(x / 25, z / 25, s + 821) * 19 + noise2(x / 9, z / 9, s + 823) * 3, o.tea);
    if (o.paddy < 1.35) h = lerp(29 + clamp(Math.floor((-x - 56) / 8 + o.n * 2.4), 0, 8), h, smooth(1, 1.35, o.paddy));
    if (o.rock < 1.7) { const k = o.rock + 0.05 * Math.sin(Math.atan2(z + 8, x - 102) * 9 + s % 5); h = k < 0.84 ? 61 - k * k * 5 : k < 1.16 ? lerp(57.5, 37, ((k - 0.84) / 0.32) ** 0.8) : lerp(37, h, smooth(1.16, 1.7, k)); }
    if (o.bay < 1) h = lerp(WL - 8, WL + 1, smooth(0.5, 1, o.bay)); else if (o.bay < 1.75) h = lerp(WL + 1, h, smooth(1.22, 1.75, o.bay));
    return h;
  }
  climate(x, z) {
    if (this.gen > 1) { const s = this.seed, f = this.home === 'lanka' ? smooth(190, 300, Math.hypot(x, z)) : smooth(62, 150, Math.hypot(x, z)), n = (k) => clamp((noise2(x / 165, z / 165, s + k) - 0.5) * 1.55 + 0.5, 0, 1); return { t: lerp(this.hc[0], n(300), f), m: lerp(this.hc[1], n(301), f) }; }
    const s = this.seed, f = smooth(90, 230, Math.hypot(x, z));
    return { t: lerp(0.5, noise2(x / 300, z / 300, s + 300), f), m: lerp(0.52, noise2(x / 260, z / 260, s + 301), f) };
  }
  biome(x, z) {
    if (this.home === 'lanka' && Math.hypot(x, z) < 215) { const o = this.lankaAt(x, z); if (o.bay < 1.75) return 'coast'; if (o.paddy < 1) return 'paddy'; if (o.tea > 0.4) return 'tea'; if (Math.hypot(x, z) < 130) return 'jungle'; }
    const { t, m } = this.climate(x, z), s = this.seed;
    if (this.gen > 1) {
      if (t < 0.22) return 'snow';
      if (t > 0.68) return m < 0.4 ? (noise2(x / 90, z / 90, s + 312) > 0.5 ? 'badlands' : 'desert') : m < 0.6 ? 'savanna' : 'jungle';
      const p = noise2(x / 58, z / 58, s + 310); if (this.home === 'east' && Math.hypot(x, z) < 90) return p > 0.62 ? 'cherry' : 'bamboo';
      if (p > 0.76) return 'cherry';
      if (t < 0.4 && m > 0.36) return 'maple';
      if (p < 0.2) return 'lavender';
      if (m > 0.68 && t > 0.5) return noise2(x / 50, z / 50, s + 313) > 0.45 ? 'bamboo' : 'forest';
      const q = noise2(x / 44, z / 44, s + 311) + (m - 0.5); return q > 0.55 ? 'forest' : q < 0.27 ? 'meadow' : 'plains';
    }
    if (t < 0.27) return 'snow';
    if (t > 0.72 && m < 0.6) return 'desert';
    if (noise2(x / 58, z / 58, this.seed + 310) > 0.76) return 'cherry';
    return noise2(x / 44, z / 44, this.seed + 311) + (m - 0.5) > 0.55 ? 'forest' : 'plains';
  }
  treeAtCell(gx, gz) {
    const s = this.seed, r = hash2(gx, gz, s + 400);
    const x = gx * TREE_CELL + Math.floor(hash2(gx, gz, s + 401) * TREE_CELL), z = gz * TREE_CELL + Math.floor(hash2(gx, gz, s + 402) * TREE_CELL);
    const home = Math.hypot(x, z);
    if (home < 17) return null;
    const b = this.biome(x, z);
    let p = { snow: 0.34, desert: 0.05, cherry: 0.4, forest: 0.66, plains: 0.075, jungle: noise2(x / 26, z / 26, s + 314) > 0.5 ? 0.34 : 0.04, bamboo: noise2(x / 22, z / 22, s + 314) > 0.4 ? 0.85 : 0.1, savanna: 0.055, maple: 0.55, meadow: 0.03, lavender: 0.035, badlands: 0.025, coast: 0.52, paddy: 0, tea: 0.07 }[b];
    if (this.home !== 'temperate' && home < 150 && p < 0.14 && !['jungle', 'bamboo', 'paddy', 'tea'].includes(b)) p = b === 'badlands' ? 0.1 : 0.16; // a green belt around dry homes
    if (home < 45) p *= 0.45; if (this.gen > 1 && b === 'snow') p = noise2(x / 34, z / 34, s + 315) > 0.52 ? 0.36 : 0.04;
    if (r > p) return null;
    let h = this.baseHeight(x, z); const f = this.gen > 1 && this.fallAt(x, z);
    if (f) { const o = this.fallShape(f, x, z, h); if (o.u > -38 && o.u < 5 && Math.abs(o.v) < 8) return null; h = o.h; }
    if (h <= WL + 1 || h > 60) return null;
    const q = hash2(gx, gz, s + 403), v = Math.floor(hash2(gx, gz, s + 404) * TREE_VARIANTS);
    let type = 'oak'; const isle = this.home === 'lanka' && home < 230; if (isle && this.lankaAt(x, z).rock < 1.35) return null;
    if (isle) type = b === 'coast' ? 'palm' : b === 'tea' ? (q < 0.7 ? 'great' : 'oak') : q < 0.45 ? 'jungle' : q < 0.84 ? 'palm' : 'great';
    else if (b === 'snow' || h > 46) type = 'pine';
    else if (b === 'jungle') type = q < 0.7 ? 'jungle' : q < 0.85 ? 'palm' : 'great';
    else if (b === 'bamboo') type = q < 0.93 ? 'bamboo' : 'cherry';
    else if (b === 'savanna') type = q < 0.86 ? 'acacia' : 'baobab';
    else if (b === 'maple') type = q < 0.74 ? 'maple' : q < 0.9 ? 'birch' : 'pine';
    else if (b === 'badlands') type = this.home === 'dry' && home < 150 && q < 0.8 ? 'palm' : 'cactus';
    else if (b === 'desert') type = h < WL + 5 || (this.home === 'dry' && home < 150 && q < 0.8) ? 'palm' : 'cactus';
    else if (b === 'cherry') type = q < 0.8 ? 'cherry' : 'birch';
    else if (b === 'forest') type = q < 0.42 ? 'oak' : q < 0.66 ? 'birch' : q < 0.88 ? 'pine' : 'great';
    else type = q < 0.6 ? 'oak' : q < 0.85 ? 'birch' : 'cherry';
    return { x, z, y: h, type, v, alive: true, t: 0 };
  }

  generate(cx, cz) {
    const c = { cx, cz, key: key(cx, cz), vox: new Uint8Array(CS * CS * H), ground: new Uint8Array(CS * CS), occ: new Uint8Array(CS * CS), trees: [], maxY: 0, edited: false, dirty: true };
    const s = this.seed, ox = cx * CS, oz = cz * CS, W = CS + 2, hs = new Uint8Array(W * W);
    for (let z = -1; z <= CS; z++) for (let x = -1; x <= CS; x++) hs[(z + 1) * W + x + 1] = this.height(ox + x, oz + z);
    let maxY = WL; const isle = this.home === 'lanka' && Math.hypot(ox + 16, oz + 16) < 240;
    for (let z = 0; z < CS; z++) for (let x = 0; x < CS; x++) {
      const wx = ox + x, wz = oz + z, i = z * CS + x, p = (z + 1) * W + x + 1, h = hs[p];
      const slope = Math.max(Math.abs(h - hs[p - 1]), Math.abs(h - hs[p + 1]), Math.abs(h - hs[p - W]), Math.abs(h - hs[p + W]));
      const b = this.biome(wx, wz), r = hash2(wx, wz, s + 500);
      let top = B.GRASS, sub = B.DIRT;
      if (h <= WL + (r < 0.4 ? 1 : 0)) { top = h < WL - 1 && r < 0.4 ? B.GRAVEL : B.SAND; sub = B.SAND; }
      else if (b === 'badlands') { top = slope >= 2 ? B.REDROCK : B.REDSAND; sub = B.REDROCK; }
      else if (b === 'desert') { top = B.SAND; sub = B.SANDSTONE; }
      else if (h > 56 + r * 5 || (b === 'snow' && slope < 3)) { top = B.SNOWGRASS; if (h > 50) sub = B.STONE; }
      else if (slope >= 3 || h > 48 + r * 6) { top = r < 0.25 ? B.MOSS : B.STONE; sub = B.STONE; }
      else if (b === 'forest') top = B.GRASS2;
      else if (b === 'jungle' || b === 'bamboo') top = B.GRASS2; else if (b === 'savanna' || (this.gen < 2 && this.climate(wx, wz).t > 0.66)) top = B.GRASSDRY;
      let bund = false, wet = false, crop = 0; const rock = isle && this.lankaAt(wx, wz).rock < 1.12;
      if (rock) { top = h > 57 && r < 0.7 ? B.GRASS2 : r < 0.5 ? B.HONEY : B.HONEY2; sub = B.HONEY; }
      else if (isle && b === 'paddy' && h > WL + 2) { // flooded and planted fields between low banks
        const fz = Math.floor((wz + 400) / 11), f = hash2(h, fz, s + 824); bund = (wz + 400) % 11 === 0 || Math.min(hs[p - 1], hs[p + 1], hs[p - W], hs[p + W]) < h || slope > 1; if (bund) top = B.GRASS2; else { top = B.SOIL; wet = f < 0.3; crop = f < 0.55 ? B.CROP1 : f < 0.85 ? B.CROP2 : B.CROP3; } }
      const v = c.vox, bad = b === 'badlands' && h > WL + 1, fall = this.gen > 1 && this.fallAt(wx, wz), fs = fall ? this.fallShape(fall, wx, wz, h) : null;
      if (fs?.water) { top = r < 0.5 ? B.GRAVEL : B.SAND; sub = B.STONE; }
      for (let y = 0; y <= h; y++) {
        const d = h - y;
        v[(y * CS + z) * CS + x] = d === 0 ? top : bad && y > WL - 6 ? [B.REDROCK, B.REDROCK2, B.REDROCK, B.REDROCK3, B.REDROCK2, B.TERRA][(y + Math.floor(noise2(wx / 30, wz / 30, s + 505) * 3)) % 6] : d < 4 ? sub : y < 7 ? B.DEEP : rock && y > WL + 3 ? (noise2((wx + wz) / 9, y / 4, s + 825) > 0.52 ? B.HONEY : B.HONEY2) : hash2(wx * 3 + y * 131, wz * 5 + y * 17, s) < 0.02 ? B.ORE : B.STONE;
      }
      for (let y = h + 1; y <= WL; y++) v[(y * CS + z) * CS + x] = B.WATER;
      c.ground[i] = h;
      if (fs?.water || fs?.to) { // running water: nobody builds or walks here
        c.occ[i] = BLOCKED; if (fs.water) v[(fs.water * CS + z) * CS + x] = B.WATER; for (let y = fs.from; y <= fs.to && fs.to; y++) v[(y * CS + z) * CS + x] = B.FALLS;
        maxY = Math.max(maxY, fs.water, fs.to); continue;
      }
      if (wet) { v[(h * CS + z) * CS + x] = B.WATER; c.ground[i] = h - 1; c.occ[i] = BLOCKED; maxY = Math.max(maxY, h); continue; }
      // undergrowth
      const q = hash2(wx, wz, s + 501), meadow = noise2(wx / 13, wz / 13, s + 502);
      let d = 0;
      if (crop) d = q < 0.94 ? crop : 0;
      else if (isle && b === 'tea' && h > WL + 2 && slope < 3 && Math.floor(wx * 0.75 + wz * 0.66 + meadow * 9 + 900) % 3) d = q < 0.96 ? B.BUSH : 0;
      else if (h < WL) { if (h > WL - 3 && q < 0.05) v[((WL + 1) * CS + z) * CS + x] = B.LILY; }
      else if (top === B.SAND && b !== 'desert' && h <= WL + 1) { if (q < 0.13) d = B.REED; else if (q > 0.97) d = B.PEBBLE; }
      else if (top === B.GRASS || top === B.GRASS2 || top === B.GRASSDRY) {
        const dense = b === 'jungle' ? 0.6 : top === B.GRASS2 ? 0.44 : 0.3;
        if (b === 'lavender' && q < 0.9) d = q < 0.84 ? B.LAVENDER : B.TUFT;
        else if (b === 'savanna' && q < 0.5) d = q < 0.4 ? B.TALLGRASS : B.DEADTUFT;
        else if (b === 'jungle' && q > 0.93) d = q > 0.965 ? B.ORCHID : B.BUSH;
        else if (b === 'meadow' && q < 0.62) d = q < 0.2 ? B.TUFT : noise2(wx / 16, wz / 16, s + 506) > 0.68 ? B.SUNFLOWER : [B.FLOWERR, B.FLOWERY, B.FLOWERB, B.FLOWERW, B.FLOWERP, B.ORCHID][Math.floor(noise2(wx / 7, wz / 7, s + 503) * 5.99)];
        else if (q < dense) d = top === B.GRASSDRY ? B.DEADTUFT : top === B.GRASS2 ? (q < 0.16 ? B.FERN : B.TUFT2) : B.TUFT;
        else if (meadow > 0.56 && q < dense + 0.24) d = [B.FLOWERR, B.FLOWERY, B.FLOWERB, B.FLOWERW, B.FLOWERP][Math.floor(noise2(wx / 9, wz / 9, s + 503) * 4.99)];
        else if (q > 0.994) d = B.BUSH; else if (q > 0.988) d = B.PEBBLE; else if (q > 0.98 && top === B.GRASS2) d = B.SHROOM;
      } else if (top === B.STONE && q < 0.02) d = B.PEBBLE; else if (this.gen > 1 && (top === B.REDSAND || top === B.SAND) && q < 0.03) d = q < 0.018 ? B.DEADTUFT : B.PEBBLE;
      if (d) v[((h + 1) * CS + z) * CS + x] = d;
      if (h + 1 > maxY) maxY = h + 1;
    }
    // trees: walk every tree cell that could reach into this chunk
    const put = (wx, y, wz, id, force) => {
      const x = wx - ox, z = wz - oz;
      if (x < 0 || z < 0 || x >= CS || z >= CS || y >= H - 1) return;
      const i = (y * CS + z) * CS + x, cur = c.vox[i];
      if (cur === 0 || DECO[cur] || (force && !isLog(cur) && y > c.ground[z * CS + x])) { c.vox[i] = id; if (y > maxY) maxY = y; }
    };
    const g0x = Math.floor((ox - 8) / TREE_CELL), g1x = Math.floor((ox + CS + 8) / TREE_CELL), g0z = Math.floor((oz - 8) / TREE_CELL), g1z = Math.floor((oz + CS + 8) / TREE_CELL);
    for (let gz = g0z; gz <= g1z; gz++) for (let gx = g0x; gx <= g1x; gx++) {
      const t = this.treeAtCell(gx, gz); if (!t) continue;
      for (const [dx, dy, dz, id] of treeBlocks(t.type, t.v)) put(t.x + dx, t.y + dy, t.z + dz, id, isLog(id));
      const lx = t.x - ox, lz = t.z - oz;
      if (lx >= 0 && lz >= 0 && lx < CS && lz < CS) { c.trees.push(t); c.occ[lz * CS + lx] = BLOCKED; }
    }
    c.maxY = maxY;
    return c;
  }

  // ---- access
  peek(cx, cz) { return this.chunks.get(key(cx, cz)); }
  chunk(cx, cz) {
    const l = this.last;
    if (l && l.cx === cx && l.cz === cz) return l;
    const k = key(cx, cz);
    let c = this.chunks.get(k);
    if (!c) { c = this.generate(cx, cz); this.chunks.set(k, c); }
    return (this.last = c);
  }
  at(x, z) { return this.chunk(x >> 5, z >> 5); }
  get(x, y, z) { return y < 0 || y >= H ? 0 : this.at(x, z).vox[(y * CS + (z & 31)) * CS + (x & 31)]; }
  groundAt(x, z) { return this.at(x, z).ground[(z & 31) * CS + (x & 31)]; }
  occAt(x, z) { return this.at(x, z).occ[(z & 31) * CS + (x & 31)]; }
  setGround(x, z, y) { const c = this.at(x, z), i = (z & 31) * CS + (x & 31); c.ground[i] = y; c.edited = true; c.hf = null; if (c.kinds) c.kinds[i] = 9; }
  setOcc(x, z, v) { const c = this.at(x, z); c.occ[(z & 31) * CS + (x & 31)] = v; c.edited = true; }
  mark(cx, cz) { const c = this.peek(cx, cz); if (c && !c.dirty) { c.dirty = true; this.onDirty?.(c); } }
  set(x, y, z, id) {
    if (y < 1 || y >= H - 1) return;
    const c = this.at(x, z), lx = x & 31, lz = z & 31, i = (y * CS + lz) * CS + lx;
    if (c.vox[i] === id) return;
    c.vox[i] = id; c.edited = true; if (c.kinds) c.kinds[lz * CS + lx] = 9;
    if (id && y > c.maxY) c.maxY = y;
    this.mark(c.cx, c.cz);
    if (lx < 2) this.mark(c.cx - 1, c.cz); if (lx > 29) this.mark(c.cx + 1, c.cz);
    if (lz < 2) this.mark(c.cx, c.cz - 1); if (lz > 29) this.mark(c.cx, c.cz + 1);
  }
  isWater(x, z) { const g = this.groundAt(x, z); return g < WL && this.get(x, WL, z) === B.WATER; }
  // Recompute a column's walkable top after free-form edits.
  refreshColumn(x, z) {
    let y = H - 2;
    for (; y > 0; y--) { const id = this.get(x, y, z); if (SOLID[id] && !isLeaf(id) && !isLog(id)) break; }
    this.setGround(x, z, y);
  }
  // Highest thing you can stand on or see, for cameras and falling objects.
  topAt(x, z) { let y = this.at(x, z).maxY; while (y > 0 && !SOLID[this.get(x, y, z)] && this.get(x, y, z) !== B.WATER) y--; return y; }

  // Reshape one column to a new ground height, keeping its surface block.
  setColumn(x, z, y, surface, dry = false) {
    const g = this.groundAt(x, z), top = surface ?? this.get(x, g, z);
    y = clamp(y, 6, H - 8);
    if (y > g) for (let i = g; i <= y; i++) this.set(x, i, z, i === y ? top : y - i < 4 ? B.DIRT : B.STONE);
    else for (let i = g + 1; i > y; i--) this.set(x, i, z, i <= WL && !dry ? B.WATER : 0);
    if (y < g) { this.set(x, y, z, y < WL && !dry ? B.SAND : top); const d = this.get(x, g + 1, z); if (DECO[d]) this.set(x, g + 1, z, 0); }
    this.setGround(x, z, y);
  }

  // ---- trees
  *treesNear(x, z, r) {
    for (let cz = (z - r) >> 5; cz <= (z + r) >> 5; cz++) for (let cx = (x - r) >> 5; cx <= (x + r) >> 5; cx++)
      for (const t of this.chunk(cx, cz).trees) if (Math.abs(t.x - x) <= r && Math.abs(t.z - z) <= r) yield t;
  }
  drawTree(t, on) {
    for (const [dx, dy, dz, id] of treeBlocks(t.sapling ? 'sapling' : t.type, t.sapling ? 0 : t.v)) {
      const x = t.x + dx, y = t.y + dy, z = t.z + dz, cur = this.get(x, y, z);
      if (on) { if (cur === 0 || DECO[cur]) this.set(x, y, z, id); } else if (cur === id || (cur === B.CHAR)) this.set(x, y, z, 0);
    }
  }
  fellTree(t) {
    if (!t.alive) return;
    this.drawTree(t, false); t.alive = false; t.t = 0; t.sapling = false;
    if (this.occAt(t.x, t.z) === BLOCKED) this.setOcc(t.x, t.z, FREE);
    this.at(t.x, t.z).edited = true;
  }
  plantTree(x, z, type, sapling = false, v = Math.floor(Math.random() * TREE_VARIANTS)) {
    if (this.occAt(x, z) !== FREE || this.isWater(x, z)) return null;
    const c = this.at(x, z), t = { x, z, y: this.groundAt(x, z), type, v, alive: true, t: 0, sapling };
    c.trees = c.trees.filter((o) => o.x !== x || o.z !== z); c.trees.push(t);
    this.setOcc(x, z, BLOCKED); this.drawTree(t, true); return t;
  }
  // Felled trees come back as saplings, then as full trees.
  regrow(cx, cz, dt, rate) {
    const c = this.peek(cx, cz); if (!c) return;
    for (const t of c.trees) {
      if (t.alive && !t.sapling) continue;
      t.t += dt * rate;
      if (!t.alive && t.t > 150) {
        const g = this.get(t.x, this.groundAt(t.x, t.z), t.z);
        if (this.occAt(t.x, t.z) === FREE && [B.GRASS, B.GRASS2, B.GRASSDRY, B.SNOWGRASS, B.SAND, B.REDSAND].includes(g) && !this.isWater(t.x, t.z)) {
          t.y = this.groundAt(t.x, t.z); t.alive = true; t.sapling = true; t.t = 0; this.setOcc(t.x, t.z, BLOCKED); this.drawTree(t, true); c.edited = true;
        } else t.t = 60;
      } else if (t.alive && t.t > 170) {
        this.drawTree(t, false); t.sapling = false; t.t = 0; this.drawTree(t, true);
      }
    }
  }

  // ---- saving: run-length encode only the chunks that changed
  save() {
    const out = [];
    for (const c of this.chunks.values()) if (c.edited) {
      const rle = []; let run = 1;
      for (let i = 1; i <= c.vox.length; i++) { if (i < c.vox.length && c.vox[i] === c.vox[i - 1] && run < 65535) run++; else { rle.push(c.vox[i - 1], run); run = 1; } }
      out.push({ cx: c.cx, cz: c.cz, maxY: c.maxY, vox: new Uint16Array(rle), ground: c.ground.slice(), occ: c.occ.slice(), trees: c.trees.map((t) => ({ ...t })) });
    }
    return { seed: this.seed, gen: this.gen, home: this.home, chunks: out };
  }
  static load(d) {
    const w = new World(d.seed, d.gen ?? 1, d.home);
    for (const s of d.chunks) {
      const vox = new Uint8Array(CS * CS * H); let p = 0;
      for (let i = 0; i < s.vox.length; i += 2) { vox.fill(s.vox[i], p, p + s.vox[i + 1]); p += s.vox[i + 1]; }
      const c = { cx: s.cx, cz: s.cz, key: key(s.cx, s.cz), vox, ground: s.ground, occ: s.occ, trees: s.trees, maxY: s.maxY, edited: true, dirty: true };
      w.chunks.set(c.key, c);
    }
    return w;
  }
  // Forget untouched chunks far from everything that matters.
  prune(x, z, keep) {
    for (const [k, c] of this.chunks) if (!c.edited && !c.mesh && Math.hypot(c.cx * CS - x, c.cz * CS - z) > keep) { this.chunks.delete(k); if (this.last === c) this.last = null; }
  }
}
