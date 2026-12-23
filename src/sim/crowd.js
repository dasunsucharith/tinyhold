// Room for everybody: people step aside for each other, keep out of walls and out from under wheels, and look before they cross.
import { BLOCKED, WL } from '../world/world.js';
import { B } from '../world/blocks.js';
import { findPath } from './path.js';
import { wayAt } from './streets.js';

const solid = (W, x, z) => W.occAt(Math.floor(x), Math.floor(z)) === BLOCKED;
// May somebody be moved from here to there? Never into a wall, into water, over a ledge or out into the traffic.
function may(W, p, x, z) {
  const X = Math.floor(x), Z = Math.floor(z), X0 = Math.floor(p.x), Z0 = Math.floor(p.z); if (X === X0 && Z === Z0) return true; if (W.occAt(X, Z) === BLOCKED) return false; const g = W.groundAt(X, Z); if (g < WL && W.get(X, WL, Z) === B.WATER) return false; return Math.abs(g - W.groundAt(X0, Z0)) < 2 && !(wayAt(W, X, Z) & 1 && !(wayAt(W, X0, Z0) & 1));
}
function shove(W, p, dx, dz) { const x = p.x + dx, z = p.z + dz, sx = Math.sign(dx) * 0.22, sz = Math.sign(dz) * 0.22; if (may(W, p, x + sx, z + sz)) { p.x = x; p.z = z; } else if (may(W, p, x + sx, p.z)) p.x = x; else if (may(W, p, p.x, z + sz)) p.z = z; else return; p.bump = 0.5; }
const fixed = (p) => p.task?.seat !== undefined || p.act === 'hammer' || !!p.hand;

// Called once a step for each town.
export function mingle(v, dt) {
  const W = v.w, cells = new Map(), L = []; for (const p of v.people) { if (p.bump > 0) p.bump -= dt; if (p.hidden || p.in || p.band || p.part || p.held) continue; L.push(p); const k = (Math.floor(p.x / 2.5) + 32768) * 65536 + Math.floor(p.z / 2.5) + 32768, c = cells.get(k); if (c) c.push(p); else cells.set(k, [p]); }
  for (const T of [...(v.trucks ?? []), ...(v.autos ?? [])]) for (const p of L) { // nobody is ever under the wheels
    const ox = p.x - T.x, oz = p.z - T.z; if (Math.abs(ox) > 7 || Math.abs(oz) > 7 || p.hand) continue; const f = ox * T.dx + oz * T.dz, s = ox * T.dz - oz * T.dx, car = !T.front, m = (car ? 1.05 : T.half) + 0.42; if (f > (car ? T.half : T.front) + 0.6 || f < -(car ? T.half : T.rear) - 0.3 || Math.abs(s) >= m) continue; const e = s < 0 ? -1 : 1, go = Math.min(m - Math.abs(s) + 0.05, 6 * dt); const x = p.x, z = p.z; for (const w of [e, -e]) { const nx = p.x + T.dz * w * go, nz = p.z - T.dx * w * go; if (!solid(W, nx, nz)) { p.x = nx; p.z = nz; p.bump = 0.8; break; } } if (x === p.x && z === p.z) { p.x += T.dx * go; p.z += T.dz * go; }
  }
  const most = Math.min(0.5, 3 * dt); for (const p of L) {
    const X = Math.floor(p.x / 2.5), Z = Math.floor(p.z / 2.5), hx = Math.sin(p.dir), hz = Math.cos(p.dir); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const c = cells.get((X + i + 32768) * 65536 + Z + j + 32768); if (c) for (const o of c) {
      if (o.id <= p.id && o !== p) { /* each pair once, seen from the higher number */ } else continue; let dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz); const r = p.asleep && o.asleep ? 1.7 : p.asleep || o.asleep ? 1.15 : 0.8;
      if (d < r) { if (d < 0.02) { const a = p.id * 2.4; dx = Math.cos(a); dz = Math.sin(a); d = 1; } else { dx /= d; dz /= d; } const lack = Math.min(most, (r - Math.min(r, Math.hypot(p.x - o.x, p.z - o.z))) * 0.6), a = fixed(p) ? 0 : p.moving && !o.moving ? 0.8 : 0.5, b = fixed(o) ? 0 : o.moving && !p.moving ? 0.8 : 0.5; if (a) shove(W, p, dx * lack * a * 2, dz * lack * a * 2); if (b) shove(W, o, -dx * lack * b * 2, -dz * lack * b * 2); continue; }
      if (d > 2.6 || p.asleep || o.asleep) continue; // about to meet: each keeps a little to the right
      const pass = (a, b, ex, ez) => { if (!a.moving || a.hand) return; const ax = Math.sin(a.dir), az = Math.cos(a.dir), f = ex * ax + ez * az, s = ex * az - ez * ax; if (f < 0.3 || Math.abs(s) > 0.85) return; const facing = b.moving ? Math.sin(b.dir) * ax + Math.cos(b.dir) * az : 0; if (facing > 0.6) return; const e = facing < -0.3 ? -1 : s > 0 ? -1 : 1, g = Math.min(0.3, 1.7 * dt); shove(W, a, az * e * g, -ax * e * g); };
      pass(p, o, -dx, -dz); pass(o, p, dx, dz);
    } } void hx; void hz;
  }
}

// The next step of a walk. False: something has been built there since, or a vehicle is coming.
export function open(v, p, x, z) { return p.forced || v.w.occAt(x, z) !== BLOCKED || !!(p.path && p.pi >= p.path.length - 1); }
export function redo(v, p) {
  const t = p.path.at(-1), P = findPath(v.w, v.x, v.z, Math.floor(p.x), Math.floor(p.z), t[0], t[1], { near: 1, limit: 12000 }); if (P && P.length > 1) { p.path = P; p.pi = 1; return true; } p.path = null; if (p.homing) p.homing = false; else p.task = null; return false;
}
// Look before you cross: is anything coming that could not stop in time, or has a driver waited long enough?
export function coming(v, p, x, z) {
  const W = v.w; if (!(wayAt(W, x, z) & 1) || wayAt(W, Math.floor(p.x), Math.floor(p.z)) & 1) return false; const X = x + 0.5, Z = z + 0.5, see = (c, nose) => { const ox = X - c.x, oz = Z - c.z, f = ox * c.dx + oz * c.dz; return f > -1 && ((c.u > 1.2 && f < nose + 1.5 + c.u * 0.9) || (c.wait > 5 && f < nose + 9)) && Math.abs(ox * c.dz - oz * c.dx) < 3.4; };
  return (v.autos ?? []).some((c) => see(c, c.half)) || (v.trucks ?? []).some((c) => see(c, c.front));
}
// Whoever ended up inside something solid takes the nearest way out.
export function out(v, p) {
  const W = v.w, x = Math.floor(p.x), z = Math.floor(p.z); if (W.occAt(x, z) !== BLOCKED) return null; let at = null, bd = 99; for (let j = -9; j <= 9; j++) for (let i = -9; i <= 9; i++) { const d = Math.hypot(i, j); if (d < bd && W.occAt(x + i, z + j) !== BLOCKED && !W.isWater(x + i, z + j) && !(wayAt(W, x + i, z + j) & 1)) { bd = d; at = [x + i, z + j]; } } return at;
}
// The least bad way when there is no good one: through trees and shallow water, but not through houses.
export function force(v, p, x, z) {
  const B1 = v.buildings, cost = (X, Z) => (B1.some((b) => X >= b.x && X < b.x + b.w && Z >= b.z && Z < b.z + b.d) ? 60 : 7); return findPath(v.w, v.x, v.z, Math.floor(p.x), Math.floor(p.z), x, z, { near: 1, limit: 60000, any: cost });
}
