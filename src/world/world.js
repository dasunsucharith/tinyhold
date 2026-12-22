// Endless seeded world, stored in 32x32 column chunks. Chunks are generated on demand;
// only chunks someone changed need saving. Drawing is handled elsewhere (render/terrain.js).
import { hash2, noise2, fbm, clamp, lerp, smooth } from '../core/noise.js';
import { B, SOLID, DECO, isLeaf, isLog } from './blocks.js';
import { treeBlocks, TREE_VARIANTS } from './trees.js';

export const CS = 32, H = 96, WL = 24;
const TREE_CELL = 5;
export const FREE = 0, BLOCKED = 1, RESERVED = 2;
const key = (cx, cz) => (cx + 32768) * 65536 + (cz + 32768);

export class World {
  constructor(seed) {
    this.seed = seed | 0;
    this.chunks = new Map();
    this.last = null;
    this.onDirty = null; // called with a chunk whose blocks changed
  }

  // ---- land shape
  height(x, z) {
    const s = this.seed, home = Math.hypot(x, z);
    let h = 28 + (fbm(x / 240, z / 240, s, 3) - 0.4) * 30 + (fbm(x / 46, z / 46, s + 50, 2) - 0.5) * 7;
    const far = smooth(70, 170, home);
    const m = smooth(0.52, 0.74, noise2(x / 210 + 0.37, z / 210 - 0.21, s + 90)) * far;
    if (m > 0) { const r = 1 - Math.abs(2 * fbm(x / 62, z / 62, s + 91, 4) - 1); h += m * r * r * 52; }
    h = lerp(28 + (noise2(x / 18, z / 18, s + 5) - 0.5) * 1.6, h, smooth(26, 85, home));
    // the great river that every settlement remembers, plus wandering side rivers
    const dr = Math.abs(z - (47 + 13 * Math.sin(x / 37 + s % 7) + 6 * Math.sin(x / 17)));
    if (dr < 22) h = lerp(WL - 4, h, smooth(3.5, 21, dr));
    const wr = Math.abs(fbm(x / 210, z / 210, s + 200, 2) - 0.5);
    if (home > 60 && wr < 0.045) h = lerp(WL - 3, h, Math.max(smooth(0.008, 0.045, wr), m * 0.7));
    return clamp(Math.round(h), 9, 82);
  }
  climate(x, z) {
    const s = this.seed, f = smooth(90, 230, Math.hypot(x, z));
    return { t: lerp(0.5, noise2(x / 300, z / 300, s + 300), f), m: lerp(0.52, noise2(x / 260, z / 260, s + 301), f) };
  }
  biome(x, z) {
    const { t, m } = this.climate(x, z);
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
    let p = { snow: 0.34, desert: 0.05, cherry: 0.4, forest: 0.66, plains: 0.075 }[b];
    if (home < 45) p *= 0.45;
    if (r > p) return null;
    const h = this.height(x, z);
    if (h <= WL + 1 || h > 60) return null;
    const q = hash2(gx, gz, s + 403), v = Math.floor(hash2(gx, gz, s + 404) * TREE_VARIANTS);
    let type = 'oak';
    if (b === 'snow' || h > 46) type = 'pine';
    else if (b === 'desert') type = h < WL + 5 ? 'palm' : 'cactus';
    else if (b === 'cherry') type = q < 0.8 ? 'cherry' : 'birch';
    else if (b === 'forest') type = q < 0.42 ? 'oak' : q < 0.66 ? 'birch' : q < 0.88 ? 'pine' : 'great';
    else type = q < 0.6 ? 'oak' : q < 0.85 ? 'birch' : 'cherry';
    return { x, z, y: h, type, v, alive: true, t: 0 };
  }

  generate(cx, cz) {
    const c = { cx, cz, key: key(cx, cz), vox: new Uint8Array(CS * CS * H), ground: new Uint8Array(CS * CS), occ: new Uint8Array(CS * CS), trees: [], maxY: 0, edited: false, dirty: true };
    const s = this.seed, ox = cx * CS, oz = cz * CS, W = CS + 2, hs = new Uint8Array(W * W);
    for (let z = -1; z <= CS; z++) for (let x = -1; x <= CS; x++) hs[(z + 1) * W + x + 1] = this.height(ox + x, oz + z);
    let maxY = WL;
    for (let z = 0; z < CS; z++) for (let x = 0; x < CS; x++) {
      const wx = ox + x, wz = oz + z, i = z * CS + x, p = (z + 1) * W + x + 1, h = hs[p];
      const slope = Math.max(Math.abs(h - hs[p - 1]), Math.abs(h - hs[p + 1]), Math.abs(h - hs[p - W]), Math.abs(h - hs[p + W]));
      const b = this.biome(wx, wz), r = hash2(wx, wz, s + 500);
      let top = B.GRASS, sub = B.DIRT;
      if (h <= WL + (r < 0.4 ? 1 : 0)) { top = h < WL - 1 && r < 0.4 ? B.GRAVEL : B.SAND; sub = B.SAND; }
      else if (b === 'desert') { top = B.SAND; sub = B.SANDSTONE; }
      else if (h > 56 + r * 5 || (b === 'snow' && slope < 3)) { top = B.SNOWGRASS; if (h > 50) sub = B.STONE; }
      else if (slope >= 3 || h > 48 + r * 6) { top = r < 0.25 ? B.MOSS : B.STONE; sub = B.STONE; }
      else if (b === 'forest') top = B.GRASS2;
      else if (this.climate(wx, wz).t > 0.66) top = B.GRASSDRY;
      const v = c.vox;
      for (let y = 0; y <= h; y++) {
        const d = h - y;
        v[(y * CS + z) * CS + x] = d === 0 ? top : d < 4 ? sub : y < 7 ? B.DEEP : hash2(wx * 3 + y * 131, wz * 5 + y * 17, s) < 0.02 ? B.ORE : B.STONE;
      }
      for (let y = h + 1; y <= WL; y++) v[(y * CS + z) * CS + x] = B.WATER;
      c.ground[i] = h;
      // undergrowth
      const q = hash2(wx, wz, s + 501), meadow = noise2(wx / 13, wz / 13, s + 502);
      let d = 0;
      if (h < WL) { if (h > WL - 3 && q < 0.05) v[((WL + 1) * CS + z) * CS + x] = B.LILY; }
      else if (top === B.SAND && b !== 'desert' && h <= WL + 1) { if (q < 0.13) d = B.REED; else if (q > 0.97) d = B.PEBBLE; }
      else if (top === B.GRASS || top === B.GRASS2 || top === B.GRASSDRY) {
        const dense = top === B.GRASS2 ? 0.44 : 0.3;
        if (q < dense) d = top === B.GRASSDRY ? B.DEADTUFT : top === B.GRASS2 ? (q < 0.16 ? B.FERN : B.TUFT2) : B.TUFT;
        else if (meadow > 0.56 && q < dense + 0.24) d = [B.FLOWERR, B.FLOWERY, B.FLOWERB, B.FLOWERW, B.FLOWERP][Math.floor(noise2(wx / 9, wz / 9, s + 503) * 4.99)];
        else if (q > 0.994) d = B.BUSH; else if (q > 0.988) d = B.PEBBLE; else if (q > 0.98 && top === B.GRASS2) d = B.SHROOM;
      } else if (top === B.STONE && q < 0.02) d = B.PEBBLE;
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
  setGround(x, z, y) { const c = this.at(x, z); c.ground[(z & 31) * CS + (x & 31)] = y; c.edited = true; }
  setOcc(x, z, v) { const c = this.at(x, z); c.occ[(z & 31) * CS + (x & 31)] = v; c.edited = true; }
  mark(cx, cz) { const c = this.peek(cx, cz); if (c && !c.dirty) { c.dirty = true; this.onDirty?.(c); } }
  set(x, y, z, id) {
    if (y < 1 || y >= H - 1) return;
    const c = this.at(x, z), lx = x & 31, lz = z & 31, i = (y * CS + lz) * CS + lx;
    if (c.vox[i] === id) return;
    c.vox[i] = id; c.edited = true;
    if (id && y > c.maxY) c.maxY = y;
    this.mark(c.cx, c.cz);
    if (lx === 0) this.mark(c.cx - 1, c.cz); if (lx === 31) this.mark(c.cx + 1, c.cz);
    if (lz === 0) this.mark(c.cx, c.cz - 1); if (lz === 31) this.mark(c.cx, c.cz + 1);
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
        if (this.occAt(t.x, t.z) === FREE && [B.GRASS, B.GRASS2, B.GRASSDRY, B.SNOWGRASS, B.SAND].includes(g) && !this.isWater(t.x, t.z)) {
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
    return { seed: this.seed, chunks: out };
  }
  static load(d) {
    const w = new World(d.seed);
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
