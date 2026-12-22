// Living as one of your people: the player moves them, and they do what lies in front of them.
import { B } from '../world/blocks.js';
import { WL, BLOCKED } from '../world/world.js';
import { ROLES } from './ages.js';
import { lay } from './command.js';

export const fit = (v, p) => v.people.includes(p);
export const bandOf = (v, p) => (p.band ? v.game.realm.bands.find((q) => q.id === p.band) : null);
const fightOf = (v, p) => { const q = bandOf(v, p); return q?.battle ? v.game.realm.battles.find((f) => f.id === q.battle) : null; };
export function take(v, p) { p.hand = { go: false }; if (p.band) { p.join = null; p.moving = false; return; } p.order = null; p.path = p.task = p.act = null; p.wait = p.cheer = 0; p.homing = p.near = p.hidden = false; p.in = 0; p.y = v.w.groundAt(Math.floor(p.x), Math.floor(p.z)) + 1; }
export function leave(v, p) { if (!p) return; p.hand = null; p.moving = false; const b = bandOf(v, p); if (b?.tail === p.id) b.tail = 0; if (!p.band) { p.path = p.task = null; p.wait = 0; } for (const q of v.people) if (q.order && (q.order.k === 'follow' || !v.led)) { q.order = null; if (!q.band) { q.path = q.task = null; q.wait = 0; } } v.tAlloc = 0; }

// Moving, once per frame. Slides along walls, climbs what a person can climb, and stays out of deep water.
export function walk(v, p, mx, mz, dt, run) {
  const W = v.w, L = Math.hypot(mx, mz), h = p.hand; h.go = L > 0.01 && !(p.down > 0); if (!h.go) { if (p.band) p.moving = false; return; }
  mx /= L; mz /= L; p.dir = Math.atan2(mx, mz); p.path = p.task = p.act = null; p.wait = 0; p.in = 0; p.moving = true;
  const d = (p.band ? 5.6 : 4.9) * (run ? 1.7 : 1) * (v.isChild(p) ? 0.95 : 1) * (1 - v.game.weather.snow * 0.1) * Math.min(dt, 0.1), n = Math.ceil(d / 0.3), at = (x, z) => W.groundAt(Math.floor(x), Math.floor(z)), stuck = W.occAt(Math.floor(p.x), Math.floor(p.z)) === BLOCKED;
  const ok = (x, z) => { const X = Math.floor(x), Z = Math.floor(z); return (stuck || W.occAt(X, Z) !== BLOCKED) && (p.band || W.groundAt(X, Z) >= WL || W.get(X, WL, Z) !== B.WATER) && Math.abs(at(x, z) - at(p.x, p.z)) <= 2; };
  for (let i = 0; i < n; i++) { const x = p.x + mx * d / n, z = p.z + mz * d / n; if (ok(x + Math.sign(mx) * 0.25, p.z)) p.x = x; if (ok(p.x, z + Math.sign(mz) * 0.25)) p.z = z; }
  p.y = at(p.x, p.z) + 1;
}
// One tick of the village clock for the person being played.
export function tick(v, p, dt) {
  const h = p.hand; p.hidden = false; p.homing = false; p.down = 0; if (h.go) { p.moving = true; p.in = 0; } else { p.moving = false; p.act = null; p.in = 0; if (p.task && p.wait > 0) v.work(p, dt); }
  if (p.carry && !p.task) { const s = store(v), n = p.carry; if (Math.hypot(p.x - s.x, p.z - s.z) < s.r) { h.got = `${Math.round(n.n)} ${n.k} brought home`; v.drop(p); } }
}
// Where things are brought: the door of the food store, or the fire in the middle.
export function store(v) { const s = v.buildings.find((b) => b.role === 'store' && b.done); if (!s) return { x: v.x, z: v.z, r: 6 }; const d = v.plansOf(s).door; return { x: s.x + d[0] + 0.5, z: s.z + d[1] + 0.5, r: 4.5 }; }

// What can be done from here: { text, do } or null. The nearest thing in front wins.
export function near(v, p) {
  if (p.band) { const f = fightOf(v, p), m = f?.men.find((n) => n.p === p.id && n.v === v.id); if (!m || m.out || f.end > 0) return null; return { text: ranged(v, p, m) ? 'Shoot' : 'Strike', do: () => { p.hand.hit = v.game.time + 0.7; } }; }
  if (p.task || p.hand?.go === undefined) return null; const W = v.w, G = v.game, px = p.x, pz = p.z, kid = v.isChild(p), full = !!p.carry; let best = null, bs = 1e9;
  const see = (x, z, r, text, task, bias = 0, also, who) => { const dx = x - px, dz = z - pz, d = Math.hypot(dx, dz); if (d > r) return; const s = d + bias + (d > 0.4 ? (1 - Math.cos(Math.atan2(dx, dz) - p.dir)) * 1.3 : 0); if (s < bs) { bs = s; best = { text, who, do: () => { also?.(); p.task = task; p.wait = task.t; } }; } }, edge = (b) => [Math.max(b.x, Math.min(px, b.x + b.w)), Math.max(b.z, Math.min(pz, b.z + b.d))];
  for (const f of G.fires) if (f.v === v.id) see(f.x, f.z, f.b ? 8 : 5, 'Throw water on the fire', { k: 'douse', t: 1.2, act: 'pour', fire: f, face: [f.x, f.z] }, -9);
  for (const q of v.people) { if (q === p || q.hidden || q.in || q.band) continue; see(q.x, q.z, 2.8, `Talk to ${q.name}`, { k: 'idle', t: 3.5, act: 'talk', face: [q.x - 0.5, q.z - 0.5] }, 0.6, () => { if (q.task?.talk) q.task.talk.over = true; q.path = null; q.task = { k: 'idle', t: 3.5, act: 'talk', face: [px - 0.5, pz - 0.5] }; q.wait = 3.5; p.thought = `Good to see you, ${q.name}`; q.thought = q.carry ? `This ${q.carry.k} is heavy` : v.food < v.pop * 2 ? 'We need more food' : !q.home ? 'I still have no home' : v.buildings.some((b) => !b.done) ? 'We could use more builders' : `Hello, ${p.name}. A good day`; }, q); }
  for (const b of v.buildings) {
    if (px < b.x - 6 || pz < b.z - 6 || px > b.x + b.w + 6 || pz > b.z + b.d + 6 || b.fire) continue; const name = ROLES[b.role].label[b.age].toLowerCase(), e = edge(b);
    if (!b.done) { if (!kid) see(...e, 3, b.raze ? `Help pull down the ${name}` : `Help build the ${name}`, { k: 'build', t: 600, act: 'hammer', b: b.id, face: [b.x + (b.w >> 1), b.z + (b.d >> 1)] }); continue; }
    if (b.role === 'farm') { if (full) continue; let c = null, cd = 3.2; for (const q of v.plansOf(b).crops ?? []) { const d = Math.hypot(b.x + q[0] + 0.5 - px, b.z + q[2] + 0.5 - pz); if (d < cd) { cd = d; c = q; } } if (c) see(b.x + c[0] + 0.5, b.z + c[2] + 0.5, 3.4, b.grow >= 1 ? 'Bring in the harvest' : 'Tend the rows', { k: 'tend', t: 3, act: b.grow >= 1 ? 'reap' : b.grow < 0.12 ? 'sow' : 'hoe', b: b.id, face: [b.x + c[0], b.z + c[2]] }); continue; }
    const P = v.plansOf(b); if (P.room) { const d = P.door, x = b.x + d[0] + 0.5, z = b.z + d[1] + 0.5; see(x, z, 3, b.role === 'learn' ? `Study in the ${name}` : `Go into the ${name}`, { k: b.role === 'learn' ? 'learn' : 'idle', t: b.role === 'learn' ? 11 : 600, n: 1.9, act: 'think', in: b.id }); }
  }
  if (!full && !kid) {
    for (const t of W.treesNear(Math.floor(px), Math.floor(pz), 4)) if (t.alive && !t.sapling) see(t.x + 0.5, t.z + 0.5, 3.2, 'Cut this tree', { k: 'chop', t: 4 / Math.sqrt(v.fx.wood), act: 'chop', tree: [t.x, t.z], face: [t.x, t.z] });
    const Q = v.pit; if (Q && Math.hypot(Q.x - px, Q.z - pz) < 9) { const c = Q.cells[Math.min(Q.i, Q.cells.length - 1)]; if (c) see(px, pz, 1, 'Dig stone', { k: 'dig', t: 4.5 / Math.sqrt(v.fx.stone), act: 'mine', cell: c, face: [c[0], c[1]] }, 1.5, () => { p.task = null; if (Q.i < Q.cells.length) Q.i++; }); }
  }
  if (!full) { for (let r = 1; r <= 3; r++) { const x = Math.floor(px + Math.sin(p.dir) * r), z = Math.floor(pz + Math.cos(p.dir) * r); if (W.isWater(x, z)) { see(x + 0.5, z + 0.5, 4, 'Fish here', { k: 'fish', t: 5, act: 'fish', face: [x, z] }, 0.4); break; } } }
  return best;
}
// Bows, slings and guns reach further than a spear.
export const ranged = (v, p, m) => m.arm > 3 || (m.arm === 3 && p.id % 3 === 0) || (m.arm === 0 && p.id % 4 === 0 && v.arms > 1);
// An army that follows the soldier being played.
export function trail(G, q, dt) { const v = G.villages[q.from], p = v.person(q.tail); if (!p?.hand || q.state !== 'camp') { q.tail = 0; return; } if ((q.look -= dt) > 0) return; q.look = 1; const d = Math.hypot(p.x - q.x, p.z - q.z); if (d > 7) { q.path = lay(G, q, Math.floor(p.x), Math.floor(p.z)); q.pi = Math.min(1, q.path.length - 1); } else { q.path = []; q.pi = 0; } }
// The nearest free grown-ups come along, and lend a hand with whatever you do.
export function call(v, p) {
  if (p.band) { const q = bandOf(v, p); if (!q?.led) return 'This army has its own orders'; if (q.battle) return 'They are fighting'; if (q.tail) { q.tail = 0; q.path = []; q.pi = 0; return 'The army waits here'; } if (q.state !== 'camp') return 'They are already on their way'; q.hunt = 0; q.tail = p.id; q.look = 0; return 'The army follows you'; }
  const on = v.people.filter((q) => q.order?.k === 'follow'); if (on.length) { for (const q of on) { q.order = null; q.path = q.task = null; q.wait = 0; } return 'You go on alone'; }
  const L = v.people.filter((q) => q !== p && !v.isChild(q) && !q.band && !q.hidden && Math.hypot(q.x - p.x, q.z - p.z) < 32).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)).slice(0, 6);
  for (const q of L) { q.order = { k: 'follow', id: p.id, i: L.indexOf(q), you: true }; if (q.task?.talk) q.task.talk.over = true; q.path = q.task = null; q.wait = 0; q.homing = false; q.thought = 'Coming!'; } return L.length ? `${L.length} ${L.length === 1 ? 'person comes' : 'people come'} with you` : 'Nobody is close enough to hear you';
}
