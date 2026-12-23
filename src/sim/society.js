// Who looks after everybody else: when people sleep and who is up at night, the crews of a town (watch, fire, health,
// streets, letters), and how a tribe or a kingdom is ordered from its leader down to its children.
import { BLOCKED } from '../world/world.js';
import { attendCourt, called, staff, nightly } from './royal.js';
import { CREWS, TITLES, WORKING } from './ranks.js';

const j = (id, n) => { const q = Math.sin(id * 12.9898 + n * 78.233) * 43758.5453; return q - Math.floor(q); };
const within = (h, a, b) => (a < b ? h >= a && h < b : h >= a || h < b);

// ---- sleep
export const HURRY = 1.65; // how much faster everybody walks when bed is calling
// When this person goes to bed and gets up again, in hours by the sun.
export function bed(v, p) {
  const a = j(p.id, 1), b = j(p.id, 2); if (p.shift === 'night' && !v.isChild(p)) return [7 + a, 15 + b]; const kid = v.isChild(p), old = v.ageOf(p) > 50;
  return [(kid ? 19.8 : old ? 20.3 : 20.7 + a * 1.1) - (v.age < 2 ? 0.4 : 0) + (v.age > 5 && !kid ? b * 0.8 : 0), 5.2 + b * 1.1 + (kid ? 0.6 : p.job === 'food' ? -0.4 : 0)];
}
// Should they be at home now, and asleep? Whoever has far to go sets out early enough to be in bed on time.
export function rest(v, p, hour) {
  const [to, up] = bed(v, p), late = p.task?.talk?.t0 && !p.path ? 0.8 : 0, G = v.game, b = p.hidden || p.homing ? null : v.building(p.home), far = b ? Math.hypot(b.x + b.w / 2 - p.x, b.z + b.d / 2 - p.z) : 0;
  const lead = p.hidden || p.homing ? 5.5 : Math.min(5.5, far * 1.5 / (4.6 * HURRY * v.fx.speed ** 0.5) / G.DAY * 24); return { home: within(hour, to - lead + late, up + 0.35), sleep: within(hour, to + 0.25, up) };
}
export const onDuty = (p, hour) => (p.shift === 'night' ? within(hour, 19, 6.6) : within(hour, 7, 18.6));

// ---- who is who
export function calling(v, p) {
  if (v.isChild(p)) return 'Child'; if (p.id === v.lead) return v.title(); if (p.dept === 'court') return called(v, p); if (p.dept) return CREWS[p.dept].name[v.age]; if (p.tier === 1) return TITLES[v.age]; const w = WORKING[p.job]?.[v.age] ?? 'Villager'; return p.shift === 'night' ? `${w}, night shift` : w;
}
// Hand out crews, shifts and standing. Runs with the sharing of work, every few seconds.
export function allot(v) {
  const all = v.people.filter((p) => !v.isChild(p) && !p.band), n = all.length, own = (p) => (v.led || p.order?.you) && p.order?.job;
  for (const p of all) { if (p.dept && (own(p) || v.age < CREWS[p.dept].min || p.id === v.lead)) p.dept = null; if (!p.dept && p.job === 'serve') p.job = 'food'; }
  for (const k in CREWS) {
    const C = CREWS[k], mine = all.filter((p) => p.dept === k), want = k === 'court' ? staff(v, n) : v.age < C.min || n < C.from ? 0 : Math.max(1, Math.round(n / C.per)); while (mine.length > want) { const p = mine.pop(); p.dept = null; p.job = 'food'; }
    if (mine.length < want) { const free = all.filter((p) => !p.dept && !own(p) && !p.hand && p.id !== v.lead && v.ageOf(p) < 60 && !v.heads?.includes(p.id)).sort((p, q) => j(p.id, C.per) - j(q.id, C.per)); while (mine.length < want && free.length) { const p = free.pop(); p.dept = k; p.task = null; mine.push(p); } }
    mine.sort((p, q) => p.id - q.id).forEach((p, i) => { p.job = 'serve'; if (k === 'court') { p.post = i; p.shift = nightly(i) ? 'night' : ''; return; } p.shift = C.night && (i % 2 === (k === 'police' ? 0 : 1)) ? 'night' : ''; });
  }
  const mill = v.age > 3 && v.buildings.some((b) => (b.role === 'craft' || b.role === 'power') && b.done); for (const p of all) if (!p.dept) p.shift = mill && n > 16 && p.id !== v.lead && !p.order && p.id % 15 === 4 && v.ageOf(p) < 50 ? 'night' : '';
  // the council: the leader's grown family where power is inherited, then the oldest heads, or the best known ones
  const L = v.person(v.lead), size = n < 8 ? 0 : Math.min(6, Math.max(1, Math.round(n / 9))), keep = (v.heads ?? []).filter((id) => all.some((p) => p.id === id && !p.dept && id !== v.lead)).slice(0, size);
  if (keep.length < size) for (const p of all.filter((q) => !q.dept && q.id !== v.lead && !keep.includes(q.id)).sort((p, q) => (v.age < 5 && L ? (q.kin === L.kin) - (p.kin === L.kin) : 0) || (v.age < 3 ? v.ageOf(q) - v.ageOf(p) : j(q.id, 9) - j(p.id, 9)))) { if (keep.length >= size) break; keep.push(p.id); }
  v.heads = keep;
  for (const p of v.people) {
    const kid = v.isChild(p); if (p.young && !kid) { p.cheer = 5; if (v.age < 4) v.log(`${p.name} ${p.kin} is a child no more${v.age < 2 ? ', and is given a place by the fire' : ''}.`); } p.young = kid;
    p.tier = p.id === v.lead ? 0 : keep.includes(p.id) ? 1 : kid ? 4 : p.dept || p.job === 'learn' || p.job === 'guard' ? 2 : 3;
  }
}
// How the town is ordered, for the panel.
export function order(v) {
  const hour = v.game.sunHour, A = v.people.filter((p) => !v.isChild(p)), crews = Object.entries(CREWS).map(([k, C]) => { const L = A.filter((p) => p.dept === k && !p.band); return { k, name: C.dept[v.age], n: L.length, now: L.filter((p) => onDuty(p, hour) && !p.hidden).length }; }).filter((q) => q.n && q.name);
  return { council: v.heads?.length ?? 0, title: TITLES[v.age], crews, asleep: v.people.filter((p) => p.asleep).length, up: A.filter((p) => p.shift === 'night').length, kids: v.people.length - A.length, work: A.filter((p) => p.tier === 3).length };
}

// ---- a thief in the night, now and then. Only the watch can stop them, and nobody is ever hurt.
export function nights(v, dt) {
  const G = v.game; if ((v.tNight = (v.tNight ?? 5) - dt) > 0) return; v.tNight = 5; const c = v.crime, p = c && v.person(c.who);
  if (c) { if (!p || p.band || p.hand || G.time - c.at > 26) { if (p) p.sneak = false; v.crime = null; } return; }
  if (v.age < 1 || v.pop < 18 || !within(G.sunHour, 22.8, 2.6) || G.feast || G.danger(v) || v.rng.next() > 0.035 + v.unrest / 700) return;
  const L = v.people.filter((q) => q.asleep && !v.isChild(q) && !q.dept && q.tier === 3), s = v.buildings.find((b) => b.role === 'store' && b.done && !b.fire); if (!L.length || !s) return; const q = v.rng.pick(L); q.sneak = true; q.hidden = false; q.asleep = false; q.task = null; q.wait = 0; v.crime = { who: q.id, b: s.id, at: G.time, got: false };
}
const steal = (v, p, set) => {
  const c = v.crime, b = v.building(c.b); if (!b) { p.sneak = false; v.crime = null; return false; } p.thought = c.got ? 'Quick, quick...' : 'Nobody will notice';
  if (c.got) { p.sneak = false; v.crime = null; v.log('Something is missing from the store this morning.'); v.unrest = Math.min(100, v.unrest + 2); return false; } const d = v.plansOf(b).door; return set({ k: 'steal', t: 3, act: 'dig', face: [b.x + (b.w >> 1), b.z + (b.d >> 1)] }, b.x + d[0], b.z + d[1], 1);
};
export function stolen(v) { if (!v.crime) return; v.crime.got = true; v.food = Math.max(0, v.food - 8); }
function chase(v, p, set) {
  const c = v.crime, q = v.person(c.who); if (!q || q.hidden) return false; const d = Math.hypot(q.x - p.x, q.z - p.z);
  if (d < 4.5) { q.sneak = false; q.path = null; q.task = { k: 'idle', t: 2.5, act: 'honor', face: [Math.floor(p.x), Math.floor(p.z)] }; q.wait = 0; q.penance = v.game.day + 0.7; q.thought = 'I am sorry. I was hungry'; p.thought = 'Put it back, and go home'; v.crime = null; if (c.got) v.food += 8; v.unrest = Math.max(0, v.unrest - 2); v.log(`${p.name} catches ${q.name} ${q.kin} at the store. The punishment: a day with a broom.`); p.task = { k: 'idle', t: 2.5, act: 'talk', face: [Math.floor(q.x), Math.floor(q.z)] }; return true; }
  if (d > 60) return false; p.thought = 'Stop right there!'; return set({ k: 'idle', t: 0.1 }, Math.floor(q.x), Math.floor(q.z), 2);
}

// ---- what a crew does with its hours
function spot(v, p, set, t, far = 34) { // beside a street lamp, or on a round of the houses
  const r = v.rng, W = v.w; for (let i = 0; i < 6; i++) { const l = v.lamps.length && r.chance(0.8) ? r.pick(v.lamps) : null, a = r.next() * 6.283, d = 8 + r.next() * 18, x = l ? l[0] + r.int(-1, 1) : Math.round(v.x + Math.cos(a) * d), z = l ? l[1] + r.int(-1, 1) : Math.round(v.z + Math.sin(a) * d); if (Math.hypot(x - p.x, z - p.z) > far || W.occAt(x, z) === BLOCKED || W.isWater(x, z)) continue; if (set({ ...t, face: l ? [l[0], l[1]] : [x + r.int(-3, 3), z + 3] }, x, z, 1)) return true; } return false;
}
export function serve(v, p, hour, set, go, at) {
  const r = v.rng, say = (...L) => { p.thought = r.pick(L); return true; }, night = p.shift === 'night', e = v.age; if (p.penance > v.game.day) return spot(v, p, set, { k: 'idle', t: 5, act: 'sweep' }) && say('Never again', 'I said I was sorry', 'One more street');
  if (v.crime?.who === p.id) return steal(v, p, set); p.duty = !!p.dept && onDuty(p, hour); if (!p.dept) { if (p.shift !== 'night' || !onDuty(p, hour)) return false; return go(at(p.id % 2 ? 'craft' : 'power') ?? at('craft'), 14 + r.next() * 10, r.pick(['The night shift is quiet', 'Tea at two', 'Home when the sun is up'])); }
  if (!p.duty) return false;
  if (p.dept === 'court') return attendCourt(v, p, hour, set, go);
  if (p.dept === 'police') { if (v.crime && chase(v, p, set)) return true; if (r.chance(night ? 0.12 : 0.24) && go(at('police') ?? at('guard'), 7 + r.next() * 6, r.pick(['Writing it all down', 'Warm feet for a minute']))) return true; return spot(v, p, set, { k: 'idle', t: 2 + r.next() * 2.5, act: r.chance(0.2) ? 'salute' : 'watch' }) && say(...(night ? ['All is well', 'Sleep, everyone. I am here', 'Only a cat', 'A light still on, at this hour?'] : ['Good day to you', 'Mind how you go', 'Quiet, the way I like it'])); }
  if (p.dept === 'health') {
    const q = v.people.filter((o) => o !== p && !o.band && o.hp < 0.66 && !(o.nursed > v.game.time)).sort((a, b) => a.hp - b.hp)[0]; if (q) { q.nursed = v.game.time + 30; const b = v.building(q.home), ok = q.hidden && b ? go(b, 6, `Rest now, ${q.name}`, 'heal') : set({ k: 'heal', t: 3.5, act: 'tend', face: [Math.floor(q.x), Math.floor(q.z)] }, Math.floor(q.x), Math.floor(q.z), 1); if (ok) { p.task.who = q.id; p.thought = `Rest now, ${q.name}`; return true; } }
    if (r.chance(0.7) && go(at('clinic'), 10 + r.next() * 8, r.pick(['Say ah', 'Clean hands first', 'Somebody count the bandages']))) return true; if (night) return go(v.building(p.home), 10, 'Listening for a knock'); return spot(v, p, set, e < 4 ? { k: 'idle', t: 3.5, act: 'dig' } : { k: 'idle', t: 3, act: 'watch' }) && say(...(e < 4 ? ['This leaf is good for fever', 'My grandmother used this one'] : ['How is the knee?', 'Plenty of water, and walk more']));
  }
  if (p.dept === 'fire') { const s = at('guard'); if (s && !night && r.chance(0.3)) { const d = v.plansOf(s).door, dx = Math.sign(d[0] < 0 ? -1 : d[0] >= s.w ? 1 : 0), dz = Math.sign(d[1] < 0 ? -1 : d[1] >= s.d ? 1 : 0), x = s.x + d[0] + dx * 2 + r.int(-1, 1), z = s.z + d[1] + dz * 2 + r.int(-1, 1); if (set({ k: 'idle', t: 5, act: e > 4 ? 'hose' : 'pour', face: [x + dx * 6, z + dz * 6] }, x, z, 1)) return say('Faster this time', 'Drill, everyone', 'And... water!'); } if (go(s, 10 + r.next() * 8, r.pick(night ? ['One ear on the bell', 'Cards again?'] : ['Boots by the door', 'She shines like new']))) return true; return spot(v, p, set, { k: 'idle', t: 3, act: 'watch' }) && say('No smoke. Good', 'Whose chimney is that?'); }
  if (p.dept === 'works') { const lamp = (e === 3 || e === 4 || e === 5) && (hour > 17 || hour < 6.5); return spot(v, p, set, { k: 'idle', t: lamp ? 2.2 : 5, act: lamp ? 'light' : 'sweep' }) && say(...(lamp ? ['One more lamp', 'There. Better'] : ['Clean by morning', 'Leaves. Always leaves', 'You could eat off this street'])); }
  if (p.dept === 'post') { if (r.chance(0.18) && go(at('hall'), 6, 'Sorting the bags')) return true; const L = v.buildings.filter((b) => b.done && !b.fire && b.role !== 'farm' && b.role !== 'park' && b.role !== 'green' && b.role !== 'wonder' && Math.hypot(b.x - p.x, b.z - p.z) < 55); if (!L.length) return false; const b = r.pick(L), d = v.plansOf(b).door, o = v.people.find((q) => q.home === b.id); return set({ k: 'idle', t: 1.8, act: 'post', face: [b.x + (b.w >> 1), b.z + (b.d >> 1)] }, b.x + d[0], b.z + d[1], 0) && say(o ? `News for ${o.name}` : e < 4 ? 'A message from the square' : 'Sign here, please'); }
  return false;
}

// ---- a tribe and its fire: council at dawn, lessons by day, stories and drums at night, and a bow for the chief
export function custom(v, p, hour, set) {
  const G = v.game, r = v.rng, W = v.w, kid = v.isChild(p), air = G.weather, e = v.age, now = G.time; if (e > 4) return false;
  const L = p.tier > 1 && !kid && !(p.bowed > now) && v.person(v.lead); if (L && !L.hidden && !L.in && !L.band && Math.hypot(L.x - p.x, L.z - p.z) < 5 && r.chance(0.5)) { p.bowed = now + 50; p.path = null; p.task = { k: 'idle', t: 1.5, act: 'honor', face: [Math.floor(L.x), Math.floor(L.z)] }; p.thought = v.leaderName(); return true; }
  if (e > 3 || air.rain > 0.3 || air.cold > 0.75) return false; const ring = (d, act, t) => { const a = p.id * 2.4, x = Math.round(v.x + Math.cos(a) * d), z = Math.round(v.z + Math.sin(a) * d); return W.occAt(x, z) !== BLOCKED && !W.isWater(x, z) && set({ k: 'idle', t, act, face: [v.x, v.z] }, x, z, 0); }, d = 4.4 + (p.id % 3) * 1.5, old = v.heads?.[0];
  if (within(hour, 6.2, 8.4) && p.tier < 2 && r.chance(0.6) && ring(p.tier ? d : 3, p.tier ? (r.chance(0.7) ? 'heed' : 'talk') : 'speech', 6 + r.next() * 3)) { p.thought = p.tier ? r.pick(['The stores are low', 'The river is rising', 'My knees say rain']) : r.pick(['Who builds today, who gathers?', 'We share what there is', 'I have heard you all']); return true; }
  if (within(hour, 9, 16) && e < 3) { if (p.tier === 1 && r.chance(0.2) && ring(3, 'story', 11)) { v.lesson = now + 13; p.thought = r.pick(['This is how you hold a flint', 'Listen, and I will tell you', 'Three stars point the way home']); return true; } if (kid && v.lesson > now + 3 && r.chance(0.7) && ring(d, 'heed', 6)) { p.thought = r.pick(['Why?', 'Tell the one with the bear', 'I knew that']); return true; } }
  if (e < 3 && within(hour, 17.6, 22) && r.chance(0.7)) {
    const kind = Math.floor(G.day) % 3; if (kind === 2) return false; const lead = p.id === (old ?? v.lead);
    if (kind === 0) { if (!ring(lead ? 3 : d, lead ? 'story' : 'heed', 6 + r.next() * 5)) return false; p.thought = lead ? r.pick(['Long ago there was only water', 'And the wolf said nothing at all', 'My mother saw it with her own eyes']) : r.pick(['And then?', 'I remember this one', 'Is it true?', 'Shh, the best part']); return true; }
    const drum = p.id % 7 === 1 || lead; if (!ring(drum ? 3.6 : d, drum ? 'drum' : r.chance(0.6) ? 'dance' : 'heed', 5 + r.next() * 4)) return false; p.thought = drum ? 'Boom, ba-boom' : r.pick(['Around the fire!', 'Faster!', 'My feet know this one']); return true;
  }
  return false;
}
