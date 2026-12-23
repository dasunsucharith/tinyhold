// The very young. Somebody in the family always has them: carried when there is work, a road or a crowd,
// and set down to crawl on the grass only when it is quiet and warm and the grown-up is staying put.
import { B } from '../world/blocks.js';
export const BABY = 2; // days old
export const isBaby = (v, p) => v.ageOf(p) < BABY;
const LAWN = new Set([B.GRASS, B.GRASS2, B.GRASSDRY]);
const CALM = new Set([null, undefined, 'talk', 'listen', 'rest', 'watch', 'sit', 'think', 'read', 'laugh', 'sign']);
function carer(v, p, taken) {
  const fit = (q) => q && !q.band && !v.isChild(q) && !taken.has(q.id), was = v.person(p.nurse); if (fit(was)) return was;
  const score = (q) => (q.kin === p.kin ? 40 : 0) + (q.home && q.home === p.home ? 30 : 0) + (q.sex === 'f' ? 8 : 0) - (q.id === v.lead ? 25 : 0) - (q.dept ? 12 : 0) - (v.ageOf(q) > 62 ? 3 : 0) - Math.min(20, Math.hypot(q.x - p.x, q.z - p.z) * 0.2);
  let best = null, bs = -1e9; for (const q of v.people) if (fit(q)) { const s = score(q); if (s > bs) { bs = s; best = q; } } p.nurse = best?.id ?? 0; return best;
}
export function babies(v, dt) {
  const L = []; for (const p of v.people) { if (p.babe) p.babe = null; if (isBaby(v, p)) L.push(p); else if (p.held || p.crawl) { p.held = false; p.crawl = null; } } if (!L.length) return;
  const G = v.game, W = v.w, air = G.weather, fair = G.sunHour > 7.5 && G.sunHour < 18 && air.rain < 0.12 && air.cold < 0.3 && air.snow < 0.2 && !G.danger(v), taken = new Set();
  const lawn = (x, z, y) => { const X = Math.floor(x), Z = Math.floor(z), g = W.groundAt(X, Z); return g + 1 === y && LAWN.has(W.get(X, g, Z)); };
  for (const p of L) {
    const c = carer(v, p, taken); if (!c) { p.held = false; p.moving = false; if (p.home) p.hidden = p.asleep = true; continue; } taken.add(c.id);
    p.home = c.home; p.path = null; p.task = null; p.carry = null; p.act = null; p.moving = false; p.job = 'child';
    let ok = fair && !c.hidden && !c.in && !c.moving && !c.carry && !c.hand && CALM.has(c.act) && lawn(c.x, c.z, c.y); if (ok) { let n = 0; for (const q of v.people) if (q !== c && q !== p && !q.hidden && !q.held && Math.hypot(q.x - c.x, q.z - c.z) < 8) n++; ok = n < 2; }
    c.calm = ok ? (c.calm ?? 0) + dt : 0;
    if (c.calm < 1.2) { p.held = true; p.crawl = null; p.x = c.x; p.y = c.y; p.z = c.z; p.dir = c.dir; p.hidden = c.hidden; p.asleep = c.asleep; p.in = c.in; c.babe = { id: p.id, sex: p.sex, skin: p.skin, hair: p.hair, tint: p.tint, age: v.ageOf(p) }; p.thought = ''; continue; }
    if (p.held !== false || !p.crawl) { p.held = false; p.hidden = p.asleep = false; p.in = 0; p.x = c.x + Math.sin(c.dir) * 0.9; p.z = c.z + Math.cos(c.dir) * 0.9; if (!lawn(p.x, p.z, c.y)) { p.x = c.x; p.z = c.z; } p.y = c.y; p.crawl = { t: 1.5 }; }
    const k = p.crawl; k.t -= dt; p.thought = 'Ba ba ba'; if (k.x === undefined) { if (k.t < 0) { const a = v.rng.next() * 6.283, d = 0.8 + v.rng.next() * 1.8, x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d; if (lawn(x, z, c.y)) { k.x = x; k.z = z; } else k.t = 0.5; } continue; }
    const dx = k.x - p.x, dz = k.z - p.z, d = Math.hypot(dx, dz), s = 0.55 * dt; if (d < s + 0.03) { k.x = undefined; k.t = 2 + v.rng.next() * 4; continue; } p.x += dx / d * s; p.z += dz / d * s; p.dir = Math.atan2(dx, dz); p.moving = true;
  }
}
