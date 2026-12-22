// Great works of the last two ages, and the goals a player can choose to follow.
// A great work takes goods from the stores for a few days. Rockets grow on a launch pad outside the town, and one day they fly.
import { AGES } from './ages.js';
import { BLOCKED, RESERVED } from '../world/world.js';
import { B } from '../world/blocks.js';
import { findPath } from './path.js';

export const GREAT = {
  wild: { name: 'Bring back the wild', age: 7, need: { wood: 260, stone: 160, food: 420 }, note: 'Woods and meadows return to the hills around the town', done: 'The old forest comes back. There are deer at the edge of the town again.' },
  sat: { name: 'Launch a satellite', age: 7, tech: 'satellites', rocket: 1, need: { wood: 320, stone: 620 }, note: 'Every people on the map becomes known, and study goes faster', done: 'A small new star crosses the sky every evening. We made that one.' },
  moon: { name: 'A home on the moon', age: 8, after: 'sat', rocket: 2, need: { wood: 700, stone: 1150, food: 500 }, note: 'Study goes faster still, and all peoples think more of you', done: 'Twelve people wake up on the moon and look at us through a window.' },
  star: { name: 'The first starship', age: 8, after: 'moon', rocket: 3, need: { wood: 1300, stone: 2100, food: 1200 }, note: 'The greatest thing anyone has ever tried', done: 'They wave until we cannot see them. Somewhere out there, six people will stop beside a river.' },
};
export const LIFT = 10, GONE = 34; // seconds of countdown, and when the sky is empty again

export class Works {
  constructor(game, d) { this.game = game; this.done = []; this.now = null; this.got = {}; this.fly = null; this.pad = null; this.calm = 0; this.goal = 'age'; this.t = 0; if (d) Object.assign(this, structuredClone(d)); }
  save() { const { game, ...o } = this; void game; return structuredClone(o); }
  list() { const h = this.game.home; return Object.entries(GREAT).filter(([k, g]) => h.age >= g.age && !this.done.includes(k)).map(([k, g]) => ({ k, ...g, why: this.why(k) })); }
  why(k) { const h = this.game.home, g = GREAT[k]; return h.age < g.age ? `Reach the ${AGES[g.age].name} first` : g.tech && !h.has(g.tech) ? 'Study weather satellites first' : g.after && !this.done.includes(g.after) ? `First: ${GREAT[g.after].name.toLowerCase()}` : this.now && this.now !== k ? 'One great work at a time' : ''; }
  part() { const g = GREAT[this.now]; if (!g) return 0; let a = 0, b = 0; for (const k in g.need) { a += this.got[k] || 0; b += g.need[k]; } return a / b; }
  begin(k) { const g = GREAT[k], h = this.game.home, why = this.why(k); if (why) return why; if (this.now) return ''; if (g.rocket && !this.pad && !this.clear(h)) return 'There is no level ground for a launch pad near the town'; this.now = k; this.got = {}; h.log(`The town begins its greatest work yet: ${g.name.toLowerCase()}.`, true); return ''; }
  // A round launch pad, away from the houses.
  clear(v) {
    const W = this.game.world; for (let d = 62; d < 230; d += 7) for (let i = 0; i < 24; i++) { const a = i * 0.262 + d, x = Math.round(v.x + Math.sin(a) * d), z = Math.round(v.z + Math.cos(a) * d); if (v.siteOk(x - 9, z - 9, 19, 19, d < 150 ? 5 : 8) === null || this.game.lines.rails.some((l) => l.P.some((p) => Math.hypot(p[0] - x, p[1] - z) < 18))) continue;
      let y = 0; for (const [p, q] of [[0, 0], [8, 0], [-8, 0], [0, 8], [0, -8]]) y += W.groundAt(x + p, z + q) / 5; y = Math.round(y); for (let p = -10; p <= 10; p++) for (let q = -10; q <= 10; q++) { const r = Math.hypot(p, q); if (r > 10.2) continue; for (const t of [...W.treesNear(x + p, z + q, 0)]) if (t.alive) this.game.fell(t, 1, 0); if (W.groundAt(x + p, z + q) !== y) W.setColumn(x + p, z + q, y); if (r < 9.2) W.set(x + p, y, z + q, r > 8 ? B.PAVE : B.CONCRETE); W.setOcc(x + p, z + q, r < 5 ? BLOCKED : RESERVED); }
      const g = [Math.round(x + (v.x - x) / d * 11), Math.round(z + (v.z - z) / d * 11)], way = findPath(W, v.x, v.z, v.x, v.z, ...g, { road: true, near: 3, limit: 26000 }); if (way) v.roadQ.push(...way); this.pad = { x, z, y }; return true; } return false;
  }
  step(dt) {
    const G = this.game, h = G.home; if (this.fly) { this.fly.t += dt; if (this.fly.t > GONE) { const k = this.fly.k; this.fly = null; this.finish(k); } return; }
    if ((this.t -= dt) > 0) return; this.t = 1; const g = GREAT[this.now]; if (!g) { if (h.age > 6 && G.tick % 200 < 10 && !(G.leading && !h.helper) && h.wood > 260 && h.stone > 260 && h.food > h.pop * 6) { const n = this.list().find((q) => !q.why); if (n) this.begin(n.k); } return; }
    let full = true; for (const k in g.need) { const left = g.need[k] - (this.got[k] || 0), n = Math.max(0, Math.min(left, g.need[k] / 150, h[k] - (k === 'food' ? h.pop * 4 : 50))); this.got[k] = (this.got[k] || 0) + n; h[k] -= n; if (left - n > 0.01) full = false; } if (!full) return;
    if (g.rocket) { if (G.hour < 7 || G.hour > 20.5 || G.weather.rain > 0.3 || G.weather.wind > 0.7) return; this.fly = { k: this.now, t: 0 }; h.gather('parade', 0.5); G.emit({ t: 'launch', x: this.pad.x, y: this.pad.y, z: this.pad.z, name: g.name }); } else this.finish(this.now);
  }
  finish(k) {
    const G = this.game, h = G.home, R = G.realm; this.done.push(k); this.now = null; this.got = {}; h.log(GREAT[k].done, true); h.unrest = Math.max(0, h.unrest - 25); G.emit({ t: 'great', k, name: GREAT[k].name, line: GREAT[k].done }); for (const v of G.villages) if (v !== h) { const r = R.of(h, v); if (k === 'sat') r.met = true; if (k === 'moon' || k === 'star') r.trust = Math.min(100, r.trust + 12); } h.effects();
    if (k === 'wild') for (let i = 0; i < 46; i++) { const a = i * 2.4, d = 66 + (i * 37) % 90; G.brush(i % 3 ? 'forest' : 'flowers', Math.round(h.x + Math.sin(a) * d), Math.round(h.z + Math.cos(a) * d)); }
  }
  // A goal reached: a day off, and something for the stores.
  reach() { const h = this.game.home; for (const k of ['food', 'wood', 'stone']) h[k] = Math.min(h.room(), h[k] + 160); h.gather('parade', 0.3); h.unrest = Math.max(0, h.unrest - 20); }
}
