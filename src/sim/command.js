// Leading the first village yourself: where to build, what to study, who does what, and armies that go where they are told.
// It only adds choices. While nobody commands (`v.led` is off) the council decides everything, as it always has.
import { flies, strike as bombers, STRIKECOST } from './sorties.js';
import { labelOf } from './nations.js';
import { crownland } from './royal.js';
import { BLOCKED } from '../world/world.js';
import { AGES, ROLES, TECH } from './ages.js';
import { ARMS } from './history.js';
import { findPath } from './path.js';

export const MOST = { home: 34, farm: 9, store: 3, craft: 3, learn: 4, hall: 1, court: 1, clinic: 2, police: 2, guard: 3, trade: 3, park: 4, green: 3, power: 2, wonder: 9 };
export const WORKS = { food: 'Farm', wood: 'Cut wood', stone: 'Dig stone', build: 'Build', learn: 'Study', guard: 'Keep watch' };
const REACH = 95, ARMIES = 3;

// ---- building
// Everything this age can build, and why something cannot be built yet.
export function menu(v) {
  const o = []; for (const [role, R] of Object.entries(ROLES)) {
    if (v.age < R.min) continue; const cost = v.costOf(role), have = v.count(role), label = labelOf(role, v.age, v.land); let why = '';
    if (R.tech && !v.has(R.tech)) why = `Study ${TECH[R.tech].name.toLowerCase()} first`;
    else if (role === 'wonder' && v.buildings.some((b) => b.wage === v.age)) why = 'You already have this one';
    else if (role === 'wonder' && v.openTechs().length > 1) why = 'Study almost everything in this age first';
    else if (role === 'court' && !crownland(v)) why = 'Only a chief, a king, a queen or an emperor needs one';
    else if (have >= MOST[role]) why = 'You have as many as the village needs';
    else if (v.wood < cost.wood || v.stone < cost.stone) why = `Needs ${cost.wood} wood and ${cost.stone} stone`;
    o.push({ role, label, cost, have, why });
  } return o;
}
// The plot under the pointer. `rot` null turns the door towards the square.
export function plot(v, role, x, z, rot = null) {
  const R = ROLES[role], dx = v.x - x, dz = v.z - z; rot ??= Math.abs(dz) > Math.abs(dx) ? (dz > 0 ? 0 : 2) : dx > 0 ? 1 : 3;
  const w = rot % 2 ? R.d : R.w, d = rot % 2 ? R.w : R.d, s = { x: Math.round(x) - (w >> 1), z: Math.round(z) - (d >> 1), w, d, rot, why: '' };
  if (Math.hypot(dx, dz) > REACH) s.why = 'Too far from the village'; else if (v.siteOk(s.x, s.z, w, d, role === 'wonder' || role === 'court' ? 12 : 7) === null) s.why = 'The ground must be dry, free and fairly level'; return s;
}
export function place(v, role, x, z, rot) {
  const m = menu(v).find((o) => o.role === role); if (!m || m.why) return m?.why || 'Not in this age'; const s = plot(v, role, x, z, rot); if (s.why) return s.why;
  const at = [[s.w >> 1, s.d], [s.w, s.d >> 1], [s.w >> 1, -1], [-1, s.d >> 1]][s.rot]; s.road = findPath(v.w, v.x, v.z, s.x + at[0], s.z + at[1], v.x, v.z, { road: true, near: 4, limit: 40000 });
  if (!s.road) return 'No road can reach that place'; const b = v.start(role, s); if (b && role === 'wonder') v.log(`Work begins on the ${m.label}.`, true); return '';
}
export function pullDown(v, b) { if (b.role === 'wonder') return 'Nobody would dare'; if (b.raze) return 'It is already coming down'; if (!b.done && b.first) { v.abandon(b); return ''; } if (b.fire) return 'It is on fire'; v.raze(b, 'asked'); return ''; }
export function rebuild(v, b) { const c = v.costOf(b.role); if (!b.done || b.age >= v.age || b.role === 'wonder' || b.twin !== undefined) return 'It cannot be rebuilt now'; if (v.wood < c.wood / 2 || v.stone < c.stone / 2) return `Needs ${Math.round(c.wood / 2)} wood and ${Math.round(c.stone / 2)} stone`; v.renew(b); return ''; }

// ---- research: a queue the scholars work through
export function wanted(v) { const open = v.openTechs(), L = (v.agenda ??= []); while (L.length) { const t = open.find((q) => q.key === L[0]); if (t) return t; L.shift(); } return null; }
export function nextStudy(v) { if (v.study || v.trial) return; const t = wanted(v); if (t) { v.study = { key: t.key, got: 0 }; v.agenda.shift(); } else if (v.age === 8 && !v.openTechs().length) v.study = { key: 'beyond', got: 0 }; }
export function queue(v, key) {
  const L = (v.agenda ??= []); if (v.study?.key === key) return; const i = L.indexOf(key); if (i >= 0) L.splice(i, 1); else L.push(key); nextStudy(v);
}

// ---- work
export function counts(v) { const n = Object.fromEntries(Object.keys(WORKS).map((k) => [k, 0])); for (const p of v.people) if (n[p.job] !== undefined && !p.band && !v.isChild(p)) n[p.job]++; return n; }
export function shift(v, k, by) { const s = (v.staff ??= counts(v)), n = v.people.filter((p) => !v.isChild(p) && !p.band && !p.dept).length, all = Object.values(s).reduce((a, b) => a + b, 0); if (by > 0 && all >= n) { const from = Object.keys(s).filter((q) => q !== k && s[q] > 0).sort((a, b) => s[b] - s[a])[0]; if (!from) return; s[from]--; } s[k] = Math.max(0, s[k] + by); v.tAlloc = 0; }
export function share(v, n) { const want = {}; let left = n; for (const k of ['food', 'wood', 'stone', 'build', 'learn', 'guard']) { want[k] = Math.min(left, v.staff[k] ?? 0); left -= want[k]; } want.food += left; return want; }

// ---- telling people what to do
// What a click on the land means for somebody standing about.
export function orderAt(v, x, z) {
  const W = v.w; if (Math.hypot(x - v.x, z - v.z) > 120) return { why: 'Too far to walk. An army can go further.' };
  const b = v.buildings.find((o) => x >= o.x && z >= o.z && x < o.x + o.w && z < o.z + o.d);
  if (b) { const name = labelOf(b.role, b.age, v.land).toLowerCase(); if (!b.done) return { k: 'site', job: 'build', b: b.id, say: b.raze ? `Pulling down the ${name}` : `Building the ${name}` }; if (b.role === 'farm') return { k: 'job', job: 'food', b: b.id, say: `Working the ${name}` }; if (b.role === 'learn') return { k: 'job', job: 'learn', say: `Studying at the ${name}` }; if (b.role === 'guard') return { k: 'job', job: 'guard', say: 'Keeping watch' }; }
  const P = v.pit; if (P && Math.hypot(P.x - x, P.z - z) < 8.5) return { k: 'job', job: 'stone', say: 'Digging stone' };
  if (W.isWater(x, z)) { let at = null, bd = 99; for (let j = -7; j <= 7; j++) for (let i = -7; i <= 7; i++) { const d = Math.hypot(i, j); if (d < bd && !W.isWater(x + i, z + j) && !W.occAt(x + i, z + j)) { bd = d; at = [x + i, z + j]; } } return at ? { k: 'fish', job: 'food', x: at[0], z: at[1], w: [x, z], say: 'Fishing here' } : { why: 'They cannot stand on water' }; }
  for (const t of W.treesNear(x, z, 3)) if (t.alive && !t.sapling) return { k: 'wood', job: 'wood', x, z, say: 'Cutting trees here' };
  return { k: 'go', x, z, say: 'Going there' };
}
export function give(v, ids, o, you = false) {
  const W = v.w; let n = 0, k = 0; for (const p of v.people) { if (!ids.includes(p.id) || v.isChild(p) || p.band || p.hand) continue; const q = { k: o.k, job: o.job, b: o.b, x: o.x, z: o.z, w: o.w, you };
    if (o.k === 'go' || o.k === 'fish') for (; k < 90; k++) { const a = k * 2.4, d = Math.sqrt(k) * 1.25, x = Math.round(o.x + Math.cos(a) * d), z = Math.round(o.z + Math.sin(a) * d); if (W.occAt(x, z) === BLOCKED || W.isWater(x, z)) continue; q.x = x; q.z = z; k++; break; }
    p.order = q; if (o.job) p.job = o.job; p.path = p.task = null; p.wait = 0; p.homing = false; n++; } v.deadEnds?.clear(); return n;
}
export function release(v, ids) { for (const p of v.people) if (ids.includes(p.id) && p.order) { p.order = null; if (!p.band) { p.path = p.task = null; p.wait = 0; } } v.tAlloc = 0; }
// One step of an order. False means: carry on with the ordinary work of the job.
export function obey(v, p, set) {
  const o = p.order, W = v.w, r = v.rng, drop = (t) => { p.order = null; p.thought = t; return false; };
  if (o.k === 'follow') { // stay close, and help with whatever is being done
    const L = v.person(o.id), t = L?.task; if (!L?.hand) return drop('Back to work, then'); const as = t?.k === 'build' ? { k: 'site', b: t.b } : t?.k === 'chop' ? { k: 'wood', x: t.tree[0], z: t.tree[1] } : null; if (t?.k === 'dig') { const c = v.pitCell(); if (c && set({ k: 'dig', t: 5 / Math.sqrt(v.fx.stone), act: 'mine', cell: c, face: c }, c[0], c[1], 1)) { p.thought = 'Solid stone down here'; return true; } }
    if (t?.k === 'tend') { const b = v.building(t.b), c = b?.done && r.pick(v.plansOf(b).crops); if (c && set({ k: 'tend', t: 3, act: b.grow >= 1 ? 'reap' : 'hoe', b: b.id }, b.x + c[0], b.z + c[2], 1)) { p.thought = 'I will take this row'; return true; } }
    if (as) { p.order = as; const ok = obey(v, p, set); p.order = o; if (ok) return true; }
    if (Math.hypot(L.x - p.x, L.z - p.z) > 4.5) { p.thought = 'Right behind you'; const a = L.dir + Math.PI + (o.i - 2.5) * 0.5; return set({ k: 'idle', t: 0.2 }, Math.floor(L.x + Math.sin(a) * 2.5), Math.floor(L.z + Math.cos(a) * 2.5), 1) || set({ k: 'idle', t: 0.4 }, Math.floor(L.x), Math.floor(L.z), 2); }
    p.path = null; p.task = { k: 'idle', t: 0.5, face: [L.x, L.z] }; p.wait = 0.5; return true;
  }
  if (o.k === 'go') { if (Math.hypot(p.x - o.x - 0.5, p.z - o.z - 0.5) > 2.2) { p.thought = 'On my way'; return set({ k: 'idle', t: 1 }, o.x, o.z, 0) || drop('I cannot get there'); } p.thought = 'Here, as you asked'; return set({ k: 'idle', t: 4 }, Math.floor(p.x), Math.floor(p.z), 0); }
  if (o.k === 'fish') { p.thought = 'Quiet, they are biting'; return set({ k: 'fish', t: 5, act: 'fish', face: o.w }, o.x, o.z, 0) || drop('I cannot get there'); }
  if (o.k === 'site') { const b = v.building(o.b); if (!b || b.done) return drop('That is finished. What next?'); if (b.fire) return false; for (let i = 0; i < 8; i++) { const s = r.int(0, 3), x = s === 0 ? b.x - 1 : s === 1 ? b.x + b.w : b.x + r.int(0, b.w - 1), z = s === 2 ? b.z - 1 : s === 3 ? b.z + b.d : b.z + r.int(0, b.d - 1); if (W.occAt(x, z) !== BLOCKED && set({ k: 'build', t: 7, act: 'hammer', b: b.id, face: [b.x + (b.w >> 1), b.z + (b.d >> 1)] }, x, z, 1)) { p.thought = 'As you say'; return true; } } return false; }
  if (o.k === 'wood') { let best = null, bd = 28; for (const t of W.treesNear(o.x, o.z, 26)) { if (!t.alive || t.sapling || (t.by && t.by > v.game.time)) continue; const d = Math.hypot(t.x - o.x, t.z - o.z) + Math.hypot(t.x - p.x, t.z - p.z) * 0.3; if (d < bd) { bd = d; best = t; } } if (!best) return drop('No trees left here'); best.by = v.game.time + 30; p.thought = 'This one will do'; return set({ k: 'chop', t: 4.5 / Math.sqrt(v.fx.wood), act: 'chop', tree: [best.x, best.z], face: [best.x, best.z] }, best.x, best.z, 1); }
  return false;
}

// ---- armies. A led army is a band like any other, but it stays where you put it.
export const mine = (G) => G.realm.bands.filter((q) => q.led && !q.gone);
export const able = (v) => v.people.filter((p) => !v.isChild(p) && !p.band && !p.hand && v.ageOf(p) < 58 && p.id !== v.lead && p.hp > 0.55);
export function raise(v, n, ids) {
  const G = v.game, L = G.realm; if (mine(G).length >= ARMIES) return 'Three armies are all you can lead at once'; const fit = able(v).filter((p) => !ids || ids.includes(p.id)).sort((p, q) => (q.job === 'guard') - (p.job === 'guard') || (p.id * 7) % 11 - (q.id * 7) % 11).slice(0, Math.min(22, n)); if (fit.length < 3) return 'At least three healthy grown-ups are needed';
  let at = null; for (let i = 0; i < 160 && !at; i++) { const a = v.rng.next() * 6.283, d = 24 + i * 0.35, x = Math.round(v.x + Math.cos(a) * d), z = Math.round(v.z + Math.sin(a) * d); if (v.siteOk(x - 5, z - 5, 11, 11, 4) !== null) at = [x, z]; } at ??= [v.x + 5, v.z + 6];
  const used = mine(G).map((q) => q.no), no = [1, 2, 3].find((i) => !used.includes(i)), q = { id: L.next++, kind: 'army', led: true, no, from: v.id, to: v.id, men: [], n: 0, path: [], pi: 0, trail: [], state: 'camp', t: 0, age: v.age, arm: v.armAge(), eng: null, side: 0, stance: 'charge', x: v.x + 5, z: v.z + 3, dir: 0 };
  enlist(v, q, fit); q.path = lay(G, q, at[0], at[1]); L.bands.push(q); v.log(`${fit.length} people take up arms.`, true); G.emit({ t: 'horn', x: v.x, y: v.y, z: v.z }); return '';
}
function enlist(v, q, men) {
  for (const p of men) { if (p.carry) v.drop(p); p.join = findPath(v.w, v.x, v.z, p.x, p.z, v.x + 5, v.z + 3, { near: 5, limit: 9000 }) ?? null; p.band = q.id; p.hidden = true; p.path = p.task = p.act = null; p.wait = 0; p.homing = false; p.down = 0; q.men.push(p.id); }
  q.n = q.men.length; q.arm = v.armAge(); const e = v.engineAge(); q.eng = e && q.n >= 5 ? { k: e, n: q.n > 13 ? 2 : 1 } : null; q.age = v.age; v.tAlloc = 0;
}
export function reinforce(v, q) { if (q.battle) return 'Not in the middle of a battle'; if (Math.hypot(q.x - v.x, q.z - v.z) > 75) return 'Bring the army closer to the village first'; const m = able(v).slice(0, Math.min(4, 22 - q.n)); if (!m.length) return q.n >= 22 ? 'This army is full' : 'Nobody else can go'; enlist(v, q, m); return ''; }
// A way across any distance: careful near towns, straight over the hills between them.
export function lay(G, q, x, z) {
  const W = G.world, far = Math.hypot(x - q.x, z - q.z), step = (o, x0, z0, x1, z1) => { const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 6)); for (let i = 1; i <= n; i++) o.push([Math.round(x0 + (x1 - x0) * i / n), Math.round(z0 + (z1 - z0) * i / n)]); }, X = Math.floor(q.x), Z = Math.floor(q.z);
  if (far < 170) { const p = findPath(W, (X + x) >> 1, (Z + z) >> 1, X, Z, x, z, { near: 3, limit: 30000 }); if (p) return p; }
  const out = [], edge = (v, tx, tz) => { const L = Math.hypot(tx - v.x, tz - v.z) || 1; return [Math.round(v.x + (tx - v.x) / L * 84), Math.round(v.z + (tz - v.z) / L * 84)]; }, a = G.nearest(X, Z), b = G.nearest(x, z); let sx = X, sz = Z, last = null;
  if (far > 110 && Math.hypot(a.x - X, a.z - Z) < 80) { const e = edge(a, x, z), p = findPath(W, a.x, a.z, X, Z, e[0], e[1], { near: 9, limit: 26000 }); if (p) { out.push(...p); [sx, sz] = p.at(-1); } }
  if (far > 110 && Math.hypot(b.x - x, b.z - z) < 80) { const e = edge(b, sx, sz), p = findPath(W, b.x, b.z, x, z, e[0], e[1], { near: 9, limit: 26000 }); if (p) last = p.reverse(); }
  const [ex, ez] = last ? last[0] : [x, z]; step(out, sx, sz, ex, ez); if (last) out.push(...last); return out;
}
const free = (q) => Object.assign(q, { to: q.from, state: 'camp', goal: null, foe: 0, hunt: 0, wait: 0, tail: 0, met: false, ready: false, fought: false, won: false, side: 0, path: [], pi: 0, moving: false });
export function camp(G, q) { const v = G.villages[q.from]; if (q.load) { let n = 0; for (const k in q.load) { v[k] += q.load[k]; n += q.load[k]; } q.load = null; if (n) v.log(`Wagons bring home ${Math.round(n)} worth of supplies.`); } q.battle = 0; free(q); }
export function march(G, q, x, z) { if (q.battle) return 'They are fighting'; camp(G, q); q.path = lay(G, q, x, z); return ''; }
export function strike(G, q, t) { if (q.battle) return 'They are fighting'; const v = G.villages[q.from], W = G.realm.cause(v, t); if (!W) return 'You are not at war'; if (W.ask || (G.realm.side(W, v) ? W.score : -W.score) >= 2) return 'They are beaten, and will ask for peace'; camp(G, q); q.path = lay(G, q, t.x + 5, t.z + 3); q.to = t.id; q.state = 'out'; v.log(`${q.n} soldiers march on ${t.name}.`, true); G.emit({ t: 'horn', x: q.x, y: 0, z: q.z }); return ''; }
export function hunt(G, q, e) { if (q.battle) return 'They are fighting'; if (!G.realm.cause(G.villages[q.from], G.villages[e.from])) return 'You are not at war'; camp(G, q); q.hunt = e.id; q.look = 0; return ''; }
export function dismiss(G, q) { if (q.battle) return 'They are fighting'; const v = G.villages[q.from]; camp(G, q); q.quit = true; q.state = 'back'; q.path = lay(G, q, v.x + 5, v.z + 3); return ''; }
const side = (f, q) => (f.a === q.id ? 0 : 1);
export function stance(G, q, s) { q.stance = s; const f = q.battle && G.realm.battles.find((o) => o.id === q.battle); if (f) (f.hold ??= [false, false])[side(f, q)] = s === 'hold'; }
// Three bombers in a row, once in each battle.
export function airstrike(G, q) { const f = q.battle && G.realm.battles.find((o) => o.id === q.battle), v = G.villages[q.from]; if (!f || f.end > 0) return 'There is no battle to help in'; const s = side(f, q); if (!flies(v)) return `${v.name} must study motor cars before anyone can fly`; if (f.called?.[s]) return 'The bombers have already been called'; if (v.wood < STRIKECOST.wood || v.stone < STRIKECOST.stone) return `Bombers need ${STRIKECOST.wood} wood and ${STRIKECOST.stone} stone`; v.wood -= STRIKECOST.wood; v.stone -= STRIKECOST.stone; bombers(f, v, s); G.emit({ t: 'horn', x: f.x, y: 0, z: f.z }); return ''; }
export function fallBack(G, q) { const f = q.battle && G.realm.battles.find((o) => o.id === q.battle); if (!f || f.end > 0) return; f.won = 1 - side(f, q); f.end = 5; G.emit({ t: 'horn', x: f.x, y: 0, z: f.z }); }
// Chasing an enemy column. Returns the enemy once it is close enough to fight.
export function chase(G, q, dt) {
  const e = G.realm.bands.find((o) => o.id === q.hunt); if (!e || e.gone || e.battle || e.state === 'back' || !G.realm.crew(e).length) { q.hunt = 0; q.path = []; q.pi = 0; return null; }
  const d = Math.hypot(e.x - q.x, e.z - q.z); if (d < 17) return e; if ((q.look -= dt) <= 0) { q.look = d < 60 ? 1.2 : 3; q.path = d < 34 ? [[Math.floor(e.x), Math.floor(e.z)]] : lay(G, q, Math.floor(e.x), Math.floor(e.z)); q.pi = Math.min(1, q.path.length - 1); } return null;
}
// Ranks: how a waiting army stands, with its machines behind it.
export function ranks(q, i) { const c = Math.cos(q.dir), s = Math.sin(q.dir); let a, b; if (i < q.n) { const w = Math.min(8, Math.max(3, Math.ceil(q.n / 2))); a = ((i % w) - (Math.min(w, q.n) - 1) / 2) * 1.7; b = -Math.floor(i / w) * 1.8; } else { a = i > q.n + 5 ? 7 : -7; b = -5; } return [q.x + a * c + b * s, q.z - a * s + b * c, q.dir]; }
export const weapon = (v) => (v.arms ? ARMS[v.arms - 1].name.toLowerCase() : 'clubs and stones');

// ---- what there is to play for
export function aims(G) {
  const h = G.home, L = G.realm, o = G.villages.filter((v) => v !== h), one = o.filter((v) => v.flag === h.flag || (L.of(h, v).pact === 'ally' && !L.of(h, v).war)).length;
  return [{ k: 'age', text: `Reach the ${AGES[8].name}`, have: h.age, need: 8 }, { k: 'one', text: 'Bring every people together, as allies or under your flag', have: one, need: o.length }, { k: 'pop', text: 'Be home to 100 people', have: h.pop, need: 100 }, { k: 'towns', text: 'Hold five towns', have: L.towns(h.flag).length, need: 5 },
    { k: 'rail', text: 'Join five towns by rail', have: G.lines.joined('rails', h).size, need: 5 }, { k: 'air', text: 'Join four towns by air', have: G.lines.joined('airs', h).size, need: 4 }, { k: 'peace', text: 'Keep the peace for 40 days', have: Math.floor(G.day - G.works.calm), need: 40 }, { k: 'space', text: 'Finish the four great works', have: G.works.done.length, need: 4 }, { k: 'wise', text: 'Make five breakthroughs in the Future', have: h.beyond, need: 5 }, { k: 'seen', text: 'Write 40 places and animals in the journal', have: Object.keys(G.seen.l).length + Object.keys(G.seen.a).length, need: 40 }];
}
