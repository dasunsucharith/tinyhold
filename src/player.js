// Walking among them: a person with a pick, pockets and gravity, seen from above.
import { B, SOLID, DECO, BLOCKS, isLeaf, isLog } from './world/blocks.js';
import { WL, H, FREE } from './world/world.js';
import { clamp } from './core/noise.js';
const through = (id) => !SOLID[id] || isLeaf(id);
export const DROPS = { [B.GRASS]: B.DIRT, [B.GRASS2]: B.DIRT, [B.GRASSDRY]: B.DIRT, [B.STONE]: B.COBBLE, [B.DEEP]: B.COBBLE };
export const RECIPES = [['Planks', B.LOG, 1, B.PLANK, 4], ['Plaster', B.SAND, 2, B.PLASTER, 2], ['Glass', B.SAND, 1, B.WINDOW, 1], ['Brick', B.DIRT, 2, B.BRICK, 1], ['Red roof', B.PLANK, 2, B.ROOFRED, 2], ['Timber', B.PLANK, 1, B.TIMBER, 1], ['Lamp', B.PLANK, 2, B.LAMP, 1], ['Marble', B.COBBLE, 2, B.MARBLE, 1]];

export class Player {
  constructor(game, d) { this.game = game; Object.assign(this, { id: 1, sex: 'm', skin: 1, hair: 1, tint: 2, phase: 0, job: 'you', x: 6.5, z: 9.5, y: 40, vy: 0, dir: 0, bag: { [B.PLANK]: 48, [B.COBBLE]: 32, [B.WINDOW]: 8, [B.LAMP]: 4 }, slot: 0, given: 0 }, d); if (!d) this.y = game.world.groundAt(6, 9) + 1; this.dig = null; this.swing = 0; this.moving = false; this.act = null; }
  get w() { return this.game.world; }
  slots() { return Object.keys(this.bag).filter((k) => this.bag[k] > 0).map(Number); }
  add(id, n = 1) { this.bag[id] = (this.bag[id] || 0) + n; }
  hit(x, y, z) { const r = 0.34, W = this.w; for (let j = Math.floor(y + 0.01); j <= Math.floor(y + 2.35); j++) for (const a of [-r, r]) for (const b of [-r, r]) if (!through(W.get(Math.floor(x + a), j, Math.floor(z + b)))) return true; return false; }
  update(dt, input, yaw) {
    const W = this.w, f = input.f, s = input.s, l = Math.hypot(f, s), wet = W.get(Math.floor(this.x), Math.floor(this.y + 0.6), Math.floor(this.z)) === B.WATER; this.moving = l > 0.1; this.swing = Math.max(0, this.swing - dt); this.act = this.swing > 0 ? 'mine' : null;
    if (l > 0.1) {
      const sp = (input.run ? 11.5 : 7) * (wet ? 0.55 : 1) * dt, sy = Math.sin(yaw), cy = Math.cos(yaw), dx = (-sy * f + cy * s) / l, dz = (-cy * f - sy * s) / l; this.dir = Math.atan2(dx, dz);
      for (const [ax, az] of [[dx * sp, 0], [0, dz * sp]]) { const nx = this.x + ax, nz = this.z + az; if (!this.hit(nx, this.y, nz)) { this.x = nx; this.z = nz; } else if ((this.ground || wet) && !this.hit(nx, this.y + 1.02, nz)) { this.x = nx; this.z = nz; this.y += 1.02; } }
    }
    if (wet) { this.vy += ((input.jump ? 5 : -1.6) - this.vy) * Math.min(1, dt * 5); if (W.get(Math.floor(this.x), Math.floor(this.y + 1.6), Math.floor(this.z)) === B.WATER) this.vy = Math.max(this.vy, 3); } else { this.vy -= 30 * dt; if (input.jump && this.ground) this.vy = 11.6; }
    this.vy = Math.max(-40, this.vy); let ny = this.y + this.vy * dt; this.ground = false;
    if (this.hit(this.x, ny, this.z)) { if (this.vy < 0) { ny = Math.floor(ny) + 1; for (let i = 0; i < 4 && this.hit(this.x, ny, this.z); i++) ny++; this.ground = true; } else ny = this.y; this.vy = 0; } this.y = clamp(ny, 2, H - 4);
  }
  reach(h) { return h && Math.hypot(h.x + 0.5 - this.x, h.y - this.y - 1.4, h.z + 0.5 - this.z) < 9.5; }
  touch(x, z) { const W = this.w; if (W.occAt(x, z) === FREE) W.refreshColumn(x, z); else for (const v of this.game.villages) for (const b of v.buildings) if (b.done && x >= b.x && z >= b.z && x < b.x + b.w && z < b.z + b.d) b.hurt = true; }
  mine(h, dt) {
    if (!this.reach(h)) { this.dig = null; return 0; } const W = this.w, id = W.get(h.x, h.y, h.z); this.swing = 0.15; this.dir = Math.atan2(h.x + 0.5 - this.x, h.z + 0.5 - this.z);
    if (!this.dig || this.dig.x !== h.x || this.dig.y !== h.y || this.dig.z !== h.z) this.dig = { x: h.x, y: h.y, z: h.z, t: 0 }; this.dig.t += dt * (1 + this.game.home.age * 0.35); const need = BLOCKS[id].hard * 0.26; if (this.dig.t < need) return this.dig.t / need;
    this.dig = null; this.game.emit({ t: 'break', x: h.x, y: h.y, z: h.z, id });
    if (isLog(id)) for (const t of W.treesNear(h.x, h.z, 1)) if (t.alive && h.y > t.y) { this.game.emit({ t: 'fell', x: t.x, y: t.y, z: t.z, type: t.type }); W.fellTree(t); this.add(B.LOG, 6); return 0; }
    const floor = h.y === W.groundAt(h.x, h.z) && h.y <= WL; W.set(h.x, h.y, h.z, floor && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => W.get(h.x + a, h.y, h.z + b) === B.WATER) ? B.WATER : 0); const up = W.get(h.x, h.y + 1, h.z); if (DECO[up]) W.set(h.x, h.y + 1, h.z, 0); if (!DECO[id]) this.add(DROPS[id] ?? id); else if (id === B.CROP3 || id === B.BERRY) this.food = (this.food || 0) + 1; this.touch(h.x, h.z); return 0;
  }
  place(h) {
    const id = this.slots()[this.slot]; if (!id || !this.reach(h)) return false; const W = this.w, deco = DECO[W.get(h.x, h.y, h.z)], x = deco ? h.x : h.x + h.nx, y = deco ? h.y : h.y + h.ny, z = deco ? h.z : h.z + h.nz, cur = W.get(x, y, z); if (cur && !DECO[cur] && cur !== B.WATER) return false;
    if (Math.abs(x + 0.5 - this.x) < 0.85 && Math.abs(z + 0.5 - this.z) < 0.85 && y >= Math.floor(this.y) && y <= this.y + 2.3) return false; W.set(x, y, z, id); this.bag[id]--; if (!this.bag[id]) delete this.bag[id]; this.slot = Math.min(this.slot, Math.max(0, this.slots().length - 1)); this.swing = 0.2; this.touch(x, z); this.game.emit({ t: 'place', x, y, z, id }); return true;
  }
  craft(i) { const [, a, n, b, m] = RECIPES[i]; if ((this.bag[a] || 0) < n) return false; this.bag[a] -= n; if (!this.bag[a]) delete this.bag[a]; this.add(b, m); return true; }
  // Hand materials to the nearest village.
  give() {
    const v = this.game.nearest(this.x, this.z); if (Math.hypot(v.x - this.x, v.z - this.z) > 34) return null; let wood = 0, stone = 0; const eat = (id, n, k) => { const c = this.bag[id] || 0; if (!c) return; if (k === 'w') wood += c * n; else stone += c * n; delete this.bag[id]; }; eat(B.LOG, 2, 'w'); eat(B.PLANK, 0.5, 'w'); eat(B.COBBLE, 1, 's'); eat(B.STONE, 1, 's'); if (!wood && !stone) return { v, none: true }; v.wood += wood; v.stone += stone; this.given += wood + stone; this.slot = 0; for (const p of v.people) if (Math.hypot(p.x - this.x, p.z - this.z) < 26) p.cheer = 5; return { v, wood: Math.round(wood), stone: Math.round(stone) };
  }
  save() { const { game, dig, ...o } = this; return { ...o }; }
}
export function raycast(w, o, d, max, inside) {
  let x = Math.floor(o.x), y = Math.floor(o.y), z = Math.floor(o.z); const sx = Math.sign(d.x), sy = Math.sign(d.y), sz = Math.sign(d.z), ix = Math.abs(1 / d.x), iy = Math.abs(1 / d.y), iz = Math.abs(1 / d.z); let tx = (sx > 0 ? x + 1 - o.x : o.x - x) * ix, ty = (sy > 0 ? y + 1 - o.y : o.y - y) * iy, tz = (sz > 0 ? z + 1 - o.z : o.z - z) * iz, t = 0, nx = 0, ny = 0, nz = 0;
  while (t < max) { if (tx < ty && tx < tz) { x += sx; t = tx; tx += ix; nx = -sx; ny = nz = 0; } else if (ty < tz) { y += sy; t = ty; ty += iy; ny = -sy; nx = nz = 0; } else { z += sz; t = tz; tz += iz; nz = -sz; nx = ny = 0; } if (y < 1) return null; if (y >= H || !inside(x, z) || !w.peek(x >> 5, z >> 5)) continue; const id = w.get(x, y, z); if (id) return { x, y, z, nx, ny, nz, id, t }; }
  return null;
}
