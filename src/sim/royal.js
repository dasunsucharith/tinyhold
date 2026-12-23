// Life at court: the ruler's family moves into the palace, a household serves them, and the year has its royal days.
// Coronations, weddings, births and mourning come when they come. Every nation also keeps three traditions of its own.
import { GOVS } from './history.js';
import { BLOCKED } from '../world/world.js';
import { findPath } from './path.js';

export const crownland = (v) => !!GOVS[v.gov]?.heir;
export const palace = (v) => v.buildings.find((b) => b.role === 'court' && b.done && !b.fire && !b.raze);
export const kept = (v) => crownland(v) && !!palace(v);

// s: season. d: day of the season. h: the hour it begins. len: how long, in days. The shape of it is `form`.
export const TRADITIONS = {
  lanka: [
    { k: 'oath', name: 'Oath of the Chiefs', s: 0, d: 2, h: 9, len: 0.3, form: 'homage', tell: 'The chiefs come to the audience hall and bow to' },
    { k: 'perahera', name: 'Royal Perahera', s: 2, d: 1, h: 15.5, len: 0.6, form: 'procession', beast: 'isleelephant', torch: 1, tell: 'Drums at the palace gate. The great elephant walks tonight before' },
    { k: 'rice', name: 'Aluth Sahal Mangallaya', s: 3, d: 2, h: 9, len: 0.3, form: 'offer', tell: 'The first new rice is brought in and blessed by' }],
  temperate: [
    { k: 'maundy', name: 'Royal Maundy', s: 0, d: 2, h: 10, len: 0.3, form: 'gift', tell: 'A small purse for everyone who needs one, from the hand of' },
    { k: 'colour', name: 'Trooping the Colour', s: 1, d: 0, h: 10, len: 0.45, form: 'procession', beast: 'horse', tell: 'Flags, drums and polished boots for the birthday of' },
    { k: 'twelfth', name: 'Twelfth Night', s: 3, d: 2, h: 16, len: 0.28, form: 'feast', tell: 'Whoever finds the bean in the cake sits beside' }],
  cold: [
    { k: 'thing', name: 'The Thing', s: 1, d: 0, h: 10, len: 0.3, form: 'homage', tell: 'Every free voice is heard on the grass, and then they hail' },
    { k: 'progress', name: 'Royal Progress', s: 2, d: 0, h: 10, len: 0.45, form: 'procession', beast: 'horse', tell: 'Horns on the hill. Out ride the hirdmen and' },
    { k: 'yule', name: 'Yule Toasts', s: 3, d: 2, h: 16, len: 0.28, form: 'feast', tell: 'One horn for good harvests, one for peace, and one for' }],
  dry: [
    { k: 'homage', name: 'Homage at the Throne', s: 0, d: 2, h: 9, len: 0.3, form: 'homage', tell: 'From both ends of the river they come to kneel before' },
    { k: 'sed', name: 'Sed Festival', s: 1, d: 0, h: 9, len: 0.35, form: 'run', tell: 'Between the two markers, to show that the years weigh nothing, runs' },
    { k: 'opet', name: 'Opet Procession', s: 2, d: 0, h: 10, len: 0.45, form: 'procession', tell: 'Fans, flowers and music from the palace to the square, led by' }],
  savanna: [
    { k: 'council', name: 'Council under the Tree', s: 0, d: 2, h: 9, len: 0.3, form: 'homage', tell: 'The elders sit down in the shade to hear' },
    { k: 'spears', name: 'Walk of the Spears', s: 1, d: 0, h: 10, len: 0.45, form: 'procession', tell: 'The old spears leave the royal house, carried behind' },
    { k: 'grain', name: 'First Grain', s: 2, d: 2, h: 15, len: 0.3, form: 'offer', tell: 'Nobody eats of the new harvest before' }],
  tropical: [
    { k: 'divino', name: 'Festa do Divino', s: 0, d: 2, h: 10, len: 0.45, form: 'procession', child: 1, tell: 'For one day a child wears the silver crown, and behind the red flags walks' },
    { k: 'hand', name: 'Beija-mão', s: 1, d: 0, h: 9, len: 0.3, form: 'homage', tell: 'The doors are open, and anyone may kiss the hand of' },
    { k: 'ball', name: 'Court Ball', s: 3, d: 2, h: 16, len: 0.28, form: 'feast', tell: 'Fiddles by candlelight. The first dance belongs to' }],
  east: [
    { k: 'hanami', name: 'Blossom Viewing', s: 0, d: 0, h: 11, len: 0.3, form: 'feast', tell: 'Poems and rice cakes under the cherry trees, with' },
    { k: 'lord', name: 'Procession of the Lord', s: 1, d: 0, h: 10, len: 0.45, form: 'procession', beast: 'horse', tell: 'Make way, make way! Down the road come the retainers of' },
    { k: 'niiname', name: 'Niiname-sai', s: 2, d: 2, h: 15, len: 0.3, form: 'offer', tell: 'The first rice of the year is offered at dusk by' }],
};
const LIFE = { // the days nobody can plan
  crown: { name: 'Coronation', len: 0.32, form: 'homage', tell: 'The crown is lowered, and the whole town shouts for' }, wed: { name: 'Royal Wedding', len: 0.45, form: 'procession', petals: 1, tell: 'Bells and flowers for' }, birth: { name: 'Royal Naming Day', len: 0.26, form: 'feast', tell: 'A cradle at the palace. The town drinks the health of' },
  mourn: { name: 'Day of Mourning', len: 0.24, form: 'mourn', tell: 'No hammer is heard today. The square is quiet for' }, feast: { name: 'Royal Feast', len: 0.28, form: 'feast', tell: 'Long tables and open doors, by order of' },
};
const tale = (v, k) => LIFE[k] ?? (TRADITIONS[v.land] ?? TRADITIONS.temperate).find((t) => t.k === k);
export const riteName = (v) => v.rite && tale(v, v.rite.k)?.name;
export const rite = (v) => (v.rite ? { ...tale(v, v.rite.k), ...v.rite } : null);

// ---- the household
const POSTS = ['guard', 'steward', 'bearer', 'night', 'music', 'maid', 'cook', 'music', 'garden'];
const CALLED = {
  guard: { lanka: 'Palace guard', temperate: 'Yeoman of the guard', cold: 'Hirdman', dry: 'Medjay guard', savanna: 'Royal spearman', tropical: 'Palace guard', east: 'Samurai' },
  steward: { lanka: 'Adigar', temperate: 'Lord chamberlain', cold: 'Steward of the hall', dry: 'Vizier', savanna: 'Royal elder', tropical: 'Mordomo', east: 'Karo' },
  bearer: { lanka: 'Parasol bearer', temperate: 'Page', cold: 'Cup bearer', dry: 'Fan bearer', savanna: 'Parasol bearer', tropical: 'Page', east: 'Parasol bearer' },
  music: { lanka: 'Palace drummer', temperate: 'Minstrel', cold: 'Skald', dry: 'Court musician', savanna: 'Royal drummer', tropical: 'Court musician', east: 'Court musician' },
};
export const post = (p) => (POSTS[p.post] === 'night' ? 'guard' : POSTS[p.post] ?? 'maid');
export const called = (v, p) => CALLED[post(p)]?.[v.land] ?? { maid: p.sex === 'f' ? 'Lady-in-waiting' : 'Chamber servant', cook: 'Royal cook', garden: 'Royal gardener' }[post(p)] ?? 'Servant';
export const staff = (v, n) => (!kept(v) || n < 9 ? 0 : Math.min(POSTS.length, Math.max(3, Math.round(n / 7))));
export const nightly = (i) => POSTS[i] === 'night';
export const household = (v) => v.people.filter((p) => p.dept === 'court').length;

const cell = (b, q) => [b.x + q[0], b.z + q[1]];
export function attendCourt(v, p, hour, set, go) {
  const b = palace(v), r = v.rng, say = (...L) => { p.thought = r.pick(L); return true; }; if (!b) return false; const bp = v.plansOf(b), yard = () => cell(b, r.pick(bp.yard)), k = post(p), L = v.person(v.lead), out = L && !L.in && !L.hidden && !L.band && !L.path && Math.hypot(L.x - p.x, L.z - p.z) < 70;
  if (k === 'guard') { const q = cell(b, bp.posts[p.post ? 1 : 0]), f = cell(b, bp.gateway), g = cell(b, bp.door); return set({ k: 'idle', t: 9 + r.next() * 6, act: r.chance(0.12) ? 'salute' : 'watch', face: [q[0] + (f[0] - g[0]), q[1] + (f[1] - g[1])] }, q[0], q[1], 0) && say('Nobody passes', 'Chin up, shoulders back', 'An itch. Now, of all times', 'The gate is safe'); }
  if ((k === 'bearer' || k === 'steward') && out && r.chance(0.8)) { const e = k === 'bearer' ? 1 : -1; if (set({ k: 'idle', t: 2.5, act: null, face: [Math.floor(L.x), Math.floor(L.z)] }, Math.floor(L.x) + e, Math.floor(L.z), 1)) return say(k === 'bearer' ? 'Mind the sun' : 'If I may, there is a small matter', 'One step behind, always'); }
  if (k === 'music' && hour > 9 && r.chance(0.6)) { const q = yard(); if (set({ k: 'idle', t: 7 + r.next() * 5, act: 'drum', face: cell(b, bp.gateway) }, q[0], q[1], 1)) return say('Softly, they are talking', 'From the top', 'Boom, ba-boom'); }
  if ((k === 'maid' || k === 'garden') && r.chance(0.6)) { const q = yard(), f = yard(); if (set({ k: 'idle', t: 4 + r.next() * 3, act: k === 'garden' ? (r.chance(0.5) ? 'water' : 'dig') : 'sweep', face: f }, q[0], q[1], 1)) return say(...(k === 'garden' ? ['These were a gift from far away', 'Not a leaf out of place'] : ['Guests before noon', 'You could dine on these stones'])); }
  return go(b, 12 + r.next() * 8, r.pick({ steward: ['Three letters and one complaint', 'Who let the dog in?', 'The keys, where are the keys?'], cook: ['More salt? For a king?', 'Fourteen pies by sundown', 'Taste this'], bearer: ['Standing very still', 'My arms!'], music: ['Tuning up'] }[k] ?? ['Fresh linen for the high bed', 'Silver first, then the floors']));
}
// Mornings on the throne, and whoever has something to ask.
export function audience(v, p, hour, go) {
  if (v.rite || v.isChild(p) || p.band) return false; const b = palace(v); if (!b || !crownland(v)) return false; const r = v.rng, open = hour > 8.2 && hour < 16.5;
  if (p.id === v.lead) return (open || (hour > 6.4 && hour < 9 && Math.floor(v.game.day) % 2)) && r.chance(0.9) && go(b, 9 + r.next() * 6, r.pick(['Let the next one in', 'I will think about it', 'And what does your neighbour say?', 'This crown is heavy']));
  if (p.partner === v.lead && p.partner && r.chance(0.25)) return go(b, 12 + r.next() * 8, r.pick(['Letters from the other towns', 'Somebody has to run this house', 'Tell the cook: fish today']));
  return open && !p.dept && r.chance(0.035) && go(b, 6 + r.next() * 5, r.pick(['What do I do with my hands?', 'It is about a goat', 'Bow first, then speak']));
}

// ---- a royal day
export function hold(v, k) {
  const T = tale(v, k), G = v.game, L = v.person(v.lead); if (!T || !L || v.rite) return false; v.rite = { k, from: G.time, till: G.time + T.len * G.DAY }; v.rally = null; v.unrest = Math.max(0, v.unrest - (k === 'mourn' ? 1 : 5)); v.food = Math.max(0, v.food - (T.form === 'feast' ? v.pop * 0.5 : 0));
  v.log(`${T.name}. ${T.tell} ${k === 'mourn' ? (v.gone ?? 'the one who is gone') : v.leaderName()}.`, true); for (const p of v.people) { if (k !== 'mourn' && v.rng.chance(0.4)) p.cheer = 4; if (p.dept === 'court' || p.id === v.lead || v.rng.chance(0.5)) if (!p.band && !p.hand && !p.carry && !p.hidden && p.task?.k !== 'build') { p.task = null; p.wait = 0; p.in = 0; p.path = null; p.homing = false; } }
  if (k === 'crown') v.crownDay = G.day; if (T.form === 'procession') line(v, T); G.emit({ t: 'rite', v: v.id, k, form: T.form, x: v.x, y: v.y, z: v.z }); return true;
}
// The player can order a feast at any time, if the stores allow it.
export function feastNow(v) { if (!kept(v)) return 'Only a ruler with a palace can do that'; if (v.rite) return `Today is already the ${riteName(v)}`; if (v.food < v.pop * 2.5) return 'There is not enough food for a feast'; const h = v.game.hour; if (h < 8 || h > 17) return 'Better to begin in daylight'; hold(v, 'feast'); return ''; }
export function nextRite(v) {
  if (!kept(v)) return null; const G = v.game, now = G.season * G.SEASON_DAYS + G.seasonT / G.DAY, Y = 4 * G.SEASON_DAYS; return (TRADITIONS[v.land] ?? TRADITIONS.temperate).map((t) => ({ name: t.name, days: ((t.s * G.SEASON_DAYS + t.d + 0.5 - now) % Y + Y) % Y })).sort((a, b) => a.days - b.days)[0];
}

// The way a procession takes: out of the gate, to the square, and once around it.
function line(v, T) {
  const b = palace(v), W = v.w, r = v.rng, P = []; if (!b) return; const bp = v.plansOf(b), g = cell(b, bp.gateway), d = cell(b, bp.door), way = findPath(W, v.x, v.z, g[0], g[1], v.x, v.z, { near: 9, limit: 30000 }) ?? []; if (!way.length) return;
  P.push([d[0] + 0.5, d[1] + 0.5]); for (const c of way) P.push([c[0] + 0.5, c[1] + 0.5]); while (P.length > 34) P.shift(); const e = P.at(-1), a0 = Math.atan2(e[1] - v.z, e[0] - v.x); for (let i = 1; i <= 32; i++) { const a = a0 + i / 32 * 6.4, R = 6.8; let x = v.x + 0.5 + Math.cos(a) * R, z = v.z + 0.5 + Math.sin(a) * R; for (let q = R; q > 5 && (W.occAt(Math.floor(x), Math.floor(z)) === BLOCKED || W.isWater(Math.floor(x), Math.floor(z))); q -= 0.6) { x = v.x + 0.5 + Math.cos(a) * q; z = v.z + 0.5 + Math.sin(a) * q; } P.push([x, z]); }
  const at = [0]; for (let i = 1; i < P.length; i++) at.push(at[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  // who walks where: music first, then the flag, the beast, the ruler under a parasol, the family, the nobles, the dancers
  const C = way[Math.floor(way.length * 0.55)], away = (p) => Math.hypot(p.x - C[0], p.z - C[1]), free = v.people.filter((p) => !p.band && !p.hand && !p.hidden && !p.homing && p.id !== v.lead && !['fire', 'health', 'police'].includes(p.dept) && away(p) < 42).sort((p, q) => away(p) - away(q)), kids = free.filter((p) => v.isChild(p)), big = free.filter((p) => !v.isChild(p)), take = (f) => { const i = big.findIndex(f); return i < 0 ? null : big.splice(i, 1)[0]; }, L = v.person(v.lead), slots = []; let s = 0; const row = (part, ...ps) => { ps.forEach((p, i) => p && slots.push({ id: p.id, s, o: ps.length > 1 ? (i - (ps.length - 1) / 2) * 1.7 : 0, part })); s += 1.9; };
  row('drum', take((p) => post(p) === 'music' && p.dept === 'court') ?? take((p) => p.tier === 3), take((p) => p.tier === 3)); row(T.torch ? 'torch' : 'dance', take((p) => p.tier === 3), take((p) => p.tier === 3)); row('flag', take((p) => p.dept === 'court') ?? take(() => true)); let beast = 0; if (T.beast) { s += T.beast === 'horse' ? 1.2 : 2; beast = s; s += T.beast === 'horse' ? 2.4 : 3.4; } if (T.child && kids.length) row('child', kids.shift());
  const mate = v.person(L?.partner), bearer = take((p) => p.dept === 'court' && post(p) === 'bearer') ?? take(() => true); if (mate) { const i = big.indexOf(mate); if (i >= 0) big.splice(i, 1); } if (L && !L.band && !L.hand) row('lead', L, mate && free.includes(mate) ? mate : null); s -= 0.9; row(v.land === 'dry' ? 'fan' : 'parasol', bearer);
  row('spear', take((p) => p.dept === 'court') ?? take((p) => p.job === 'guard') ?? take(() => true), take((p) => p.dept === 'court') ?? take(() => true)); row('walk', take((p) => p.tier === 1), take((p) => p.tier === 1)); row(T.petals ? 'petals' : T.torch ? 'torch' : 'dance', take(() => true), take(() => true)); row('petals', ...kids.slice(0, 2));
  v.march = { P, at, len: at.at(-1), s: 0, slots, by: new Map(slots.map((q) => [q.id, q])), on: new Set(), wait: 13, long: s, beast: T.beast ? { kind: T.beast, s: beast } : null, k: v.rite.k };
  for (const q of slots) { const p = v.person(q.id); v.drop(p); p.task = null; p.wait = 0; p.in = 0; p.path = null; }
}
// Off they go: whoever did not come in time is left out, and the line closes up.
function setOff(m) {
  m.wait = 0; m.slots = m.slots.filter((q) => m.on.has(q.id)); m.by = new Map(m.slots.map((q) => [q.id, q])); let last = null, s = -1.9, beast = m.beast?.s ?? -1; for (const q of [...m.slots].sort((a, b) => a.s - b.s)) { if (last === null || q.s !== last) { const jump = last === null ? 1.9 : Math.min(1.9, q.s - last); if (beast >= 0 && q.s > beast) { const r = m.beast.kind === 'horse' ? 2.4 : 3.4; m.beast.s = s + r; s += r * 2 - jump; beast = -1; } last = q.s; s += jump; } q.s = s; }
}
export function along(m, s, o = 0) { // a point on the way, and which way it faces
  const { P, at } = m, u = Math.max(0, Math.min(m.len, s)); let i = 1; while (i < at.length - 1 && at[i] < u) i++; const f = (u - at[i - 1]) / Math.max(1e-6, at[i] - at[i - 1]), a = P[i - 1], b = P[i], c = P[Math.min(P.length - 1, i + 1)], z0 = P[Math.max(0, i - 2)], dx = (b[0] - a[0]) * 2 + (c[0] - b[0]) * f + (a[0] - z0[0]) * (1 - f), dz = (b[1] - a[1]) * 2 + (c[1] - b[1]) * f + (a[1] - z0[1]) * (1 - f), l = Math.hypot(dx, dz) || 1; return { x: a[0] + (b[0] - a[0]) * f - dz / l * o, z: a[1] + (b[1] - a[1]) * f + dx / l * o, dir: Math.atan2(dx, dz) };
}
export const placeIn = (m, q) => along(m, m.long + m.s - q.s, q.o);
// One step of somebody in the procession. True when the procession has them.
export function marching(v, p, dt) {
  const m = v.march, q = m?.by.get(p.id); if (!q || p.band || p.hand) return false; const t = placeIn(m, q); if (!m.on.has(p.id)) { if (p.hidden || Math.hypot(t.x - p.x, t.z - p.z) > 2.6) return false; m.on.add(p.id); p.path = null; p.task = null; p.wait = 0; p.homing = false; p.in = 0; }
  const d = Math.hypot(t.x - p.x, t.z - p.z), k = Math.min(1, 6 * dt / Math.max(0.01, d)); p.x += (t.x - p.x) * k; p.z += (t.z - p.z) * k; p.dir = t.dir; p.y = v.w.groundAt(Math.floor(p.x), Math.floor(p.z)) + 1; p.part = q.part; p.moving = m.wait <= 0 || d > 0.3; p.act = null; p.asleep = false; p.thought = q.part === 'lead' ? 'Smile. Wave. Smile' : q.part === 'drum' ? 'Left, right, boom' : 'Do not trip, do not trip'; return true;
}
export function stopRite(v) { v.rite = null; v.march = null; for (const p of v.people) if (p.part) p.part = null; }

// Called every step of the town.
export function reign(v, dt) {
  const G = v.game, m = v.march; if (m) { if (m.wait > 0) { m.wait -= dt; if (m.wait <= 0 || (m.wait < 9 && m.on.size >= m.slots.length)) { if (!m.late && m.by.has(v.lead) && !m.on.has(v.lead)) { m.late = 1; m.wait = 7; return; } if (m.on.size < 3) { stopRite(v); return; } setOff(m); } } else m.s += 3.8 * dt; if (m.s > m.len - m.long + 1) { for (const p of v.people) if (p.part) p.part = null; v.march = null; } }
  if ((v.tRoyal = (v.tRoyal ?? 1) - dt) > 0) return; v.tRoyal = 1; if (v.rite) { if (G.danger(v) || (G.time > v.rite.till && !v.march) || G.time > v.rite.till + G.DAY * 0.4) stopRite(v); return; }
  if (v.people.some((p) => p.part)) for (const p of v.people) p.part = null; const b = palace(v); lodge(v, b); const L = v.person(v.lead), R = (v.reign ??= { lead: 0, mate: 0, last: 0, due: [] }); if (!b || !crownland(v)) { R.lead = 0; R.due = []; return; } if (!L) { if (R.lead) { v.gone = v.lastTitle; if (!R.due.includes('mourn')) R.due.push('mourn'); R.lead = 0; } return; }
  if (R.lead !== L.id) { if (R.lead && !v.person(R.lead)) { v.gone = v.lastTitle; if (!R.due.includes('mourn')) R.due.push('mourn'); } R.lead = L.id; R.mate = L.partner; R.last = v.nextId; R.due = R.due.filter((k) => k === 'mourn'); R.due.push('crown'); } v.lastTitle = v.leaderName();
  if (L.partner && L.partner !== R.mate && !R.due.includes('wed')) R.due.push('wed'); R.mate = L.partner; for (const p of v.people) if (p.id >= R.last) { if (p.home === b.id && v.ageOf(p) < 1 && !R.due.includes('birth')) R.due.push('birth'); } R.last = v.nextId;
  if (G.danger(v) || v.rally || v.trial || v.fires || G.weather.rain > 0.45) return; const h = G.hour, sd = Math.floor(G.seasonT / G.DAY), T = (TRADITIONS[v.land] ?? TRADITIONS.temperate).find((t) => t.s === G.season && t.d === sd && h >= t.h && h < t.h + 2), key = Math.floor(G.day);
  if (T && v.kept !== key) { v.kept = key; hold(v, T.k); return; } if (!G.feast && h > 8.5 && h < 14.5 && R.due.length) hold(v, R.due.shift());
}
// The family lives in the palace while there is a crown. When it falls, the rooms are shown to visitors.
function lodge(v, b) {
  if (!b) return; const L = crownland(v) && v.person(v.lead), kin = (p) => L && (p.id === L.id || p.id === L.partner || (p.kin === L.kin && (v.isChild(p) || p.home === b.id))); const go = v.people.filter((p) => p.home === b.id && !kin(p) && !p.hidden && !p.homing); for (const p of go) p.home = 0; for (const p of go) v.findHome(p);
  if (!L || L.home === b.id) { const q = L && v.person(L.partner); if (q && q.home !== b.id && !q.hidden && !q.homing) q.home = b.id; return; } if (L.hidden || L.homing) return; const was = L.home; L.home = b.id; for (const p of v.people) if (p !== L && !p.hidden && !p.homing && (p.id === L.partner || (was && p.home === was && p.kin === L.kin && v.isChild(p)))) p.home = b.id;
}

// What everybody else does on such a day.
export function celebrate(v, p, hour, set) {
  const R = rite(v), W = v.w, r = v.rng, X = v.x, Z = v.z; if (!R || p.dept === 'fire' || p.dept === 'health' || (p.dept === 'police' && p.duty)) return false; const kid = v.isChild(p), m = v.march, q = m?.by.get(p.id), F = R.form, at = (x, z, t, act, face, near = 0) => W.occAt(Math.round(x), Math.round(z)) !== BLOCKED && !W.isWater(Math.round(x), Math.round(z)) && set({ k: 'rite', t, act, face: face ?? [X, Z + 3] }, Math.round(x), Math.round(z), near);
  if (q && !m.on.has(p.id)) { const t = placeIn(m, q); if (m.wait > 0 && set({ k: 'rite', t: 0.4, act: null }, Math.floor(t.x), Math.floor(t.z), 0)) { p.thought = 'Where do I stand?'; return true; } }
  if (p.id === v.lead) {
    if (F === 'procession') return at(X, Z + 3, 2, 'wave', [X, Z + 9]); if (F === 'run') { const e = p.lap = p.lap ? 0 : 1; p.thought = r.pick(['Still quick!', 'Once more around', 'Who said old?']); return at(X + (e ? 5 : -5), Z + 5, 0.25, 'cheer', [X, Z + 9], 1); }
    if (F === 'gift') { const L = v.people.filter((o) => o !== p && !o.hidden && !o.in && !o.path && Math.hypot(o.x - X, o.z - Z) < 13); if (L.length) { const o = r.pick(L); p.thought = `For you, ${o.name}`; if (set({ k: 'rite', t: 1.6, act: 'post', face: [Math.floor(o.x), Math.floor(o.z)] }, Math.floor(o.x), Math.floor(o.z), 1)) return true; } }
    p.thought = F === 'mourn' ? 'They taught me everything' : r.pick(['My people!', 'Thank you. Thank you all', 'To good years']); return at(X, Z + 3, 3 + r.next() * 2, F === 'offer' || F === 'mourn' ? 'honor' : F === 'feast' ? r.pick(['wave', 'dance', 'speech']) : r.chance(0.6) ? 'speech' : 'wave', [X, Z + 9]);
  }
  if (p.dept === 'court') { const k = post(p), n = p.post ?? 0; p.thought = r.pick(['Everything must be perfect', 'So many people']); if (k === 'music' && F !== 'mourn') return at(X + (n > 5 ? -4 : 4), Z - 1, 6, 'drum'); if (k === 'bearer') return at(X + 1, Z + 2, 4, null, [X, Z + 9]); if (k === 'guard') return at(X + (n ? 3 : -3), Z + 4, 5, F === 'homage' ? 'salute' : 'watch', [X + (n ? 3 : -3), Z + 12]); }
  if (p.id % 6 === 5 || (kid && p.id % 3 === 0 && F === 'mourn')) return false; const a = p.id * 2.4, d = (F === 'procession' ? 10 : 6) + (p.id % 4) * 1.5, x = X + Math.cos(a) * d, z = Z + 1 + Math.sin(a) * d, t = 2.5 + r.next() * 3;
  p.thought = F === 'mourn' ? r.pick(['I remember that laugh', 'A good life', 'Quiet now']) : F === 'gift' ? r.pick(['For me? Truly?', 'I shall never spend it']) : F === 'run' ? r.pick(['Go on, go on!', 'Faster than my donkey']) : F === 'offer' ? r.pick(['Smell that. New rice', 'A good year', 'Hush now']) : r.pick([`Long live ${v.leaderName()}!`, 'I can see the crown from here', 'Lift me up, I cannot see', `Happy ${R.name}!`]);
  const act = F === 'mourn' ? (r.chance(0.6) ? 'honor' : 'heed') : F === 'homage' ? (r.chance(0.5) ? 'honor' : 'cheer') : F === 'offer' ? (r.chance(0.6) ? 'honor' : 'heed') : F === 'gift' ? (r.chance(0.4) ? 'honor' : 'talk') : F === 'run' ? 'cheer' : F === 'procession' ? r.pick(['wave', 'cheer', 'cheer']) : r.pick(['dance', 'dance', 'cheer', 'eat', 'talk']); return at(x, z, t, act, F === 'homage' || F === 'offer' || F === 'mourn' ? [X, Z + 3] : [X, Z], 1);
}
