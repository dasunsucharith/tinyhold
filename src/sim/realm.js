// The wider world: what villages think of each other, who walks between them, and what happens when talking stops.
import { ranged, trail } from './embody.js';
import { NATIONS } from './nations.js';
import { clamp } from '../core/noise.js';
import { WL } from '../world/world.js';
import { B } from '../world/blocks.js';
import { wayAt } from './streets.js';
import { AGES, TECH, ROAD, LANES } from './ages.js';
import { ARMS, SHOT, BLAST, ENGINES, REASONS, TEMPERS, GOVS } from './history.js';
import { findPath } from './path.js';
import { trip, clear, pace, wheels, streeted, census } from './haul.js';
import { airwar, scramble } from './sorties.js';
import { camp, chase, ranks, lay } from './command.js';
const key = (a, b) => (a < b ? a + '-' + b : b + '-' + a), pick = (r, l) => l[Math.floor(r.next() * l.length)];
export const TOWNS = 14; // the most settlements the world has room for
export const mood = (r) => (!r?.met ? 'Unknown' : r.war ? 'At war' : r.pact === 'ally' ? 'Allies' : r.pact === 'trade' ? 'Trading' : r.trust > 60 ? 'Friendly' : r.trust > 38 ? 'Polite' : r.trust > 20 ? 'Cold' : 'Hostile');

const LINKED = 5; // from the Industrial Age on, wires and wireless reach everybody
export class Realm {
  constructor(game, d) { this.game = game; this.rel = {}; this.bands = []; this.battles = []; this.next = 1; this.tPol = 4; this.strife = 'natural'; this.meek = false; if (d) Object.assign(this, structuredClone(d)); }
  get rng() { return this.game.rng; }
  of(a, b) { return (this.rel[key(a.id, b.id)] ??= { met: false, trust: 48, pact: '', war: null, truce: 0, wars: 0, tCar: 0 }); }
  save() { const { game, ways, dt, ...o } = this, d = structuredClone(o); for (const q of d.bands) if (q.kind !== 'army') for (const m of q.men) if (m.hand) { m.hand = null; q.stray = true; } return d; }
  say(a, b, text, big) { this.game.log(a.id === 0 || !b ? a : b.id === 0 ? b : a, text, big && (a.id === 0 || b?.id === 0)); }
  // World news reaches your own people only if they know somebody involved.
  news(text, ...who) { const h = this.game.home; if (who.some((v) => v === h || this.of(h, v).met)) this.game.log(h, text, true); else this.game.log(who[0], text); }
  owner(v) { return this.game.villages[v.flag] ?? v; }
  towns(flag) { return this.game.villages.filter((v) => v.flag === flag); }
  near(a, b) { return a.flag === b.flag || (a.age >= LINKED && b.age >= LINKED) || Math.hypot(a.x - b.x, a.z - b.z) < 330 + Math.max(a.age, b.age) * 75; }
  trust(a, b, n) { const r = this.of(a, b); r.trust = clamp(r.trust + n, 0, 100); return r; }
  power(v) { let n = 0; for (const p of v.people) if (!v.isChild(p) && v.ageOf(p) < 60) n++; return Math.max(1, Math.min(22, n * 0.3)) * (1 + v.armAge() * 0.42) * (v.engineAge() ? 1.25 : 1) * (1 + 0.15 * Math.min(4, this.towns(v.flag).length - 1)); }

  // ---- time
  step(dt) {
    this.dt = dt; const G = this.game; for (const b of this.bands) this.march(b, dt); census(G); for (const f of this.battles) this.fight(f, dt);
    if (this.bands.some((b) => b.gone)) this.bands = this.bands.filter((b) => !b.gone); if (this.battles.some((f) => f.done)) this.battles = this.battles.filter((f) => !f.done);
    // politics goes round the table: one village at a time, everybody once in four seconds
    if ((this.tPol -= dt) > 0) return; const V = G.villages, day = 4 / G.DAY, n = V.length, i = (this.turn = ((this.turn ?? -1) + 1) % n), v = V[i]; this.tPol += 4 / n; if (this.tPol < -4) this.tPol = 0; if (!i) { this.laying = 0; this.lore(); }
    for (let j = i + 1; j < n; j++) if (this.near(v, V[j])) this.politics(v, V[j], day); this.spread(v, day); this.loyal(v, day);
  }
  // Nobody stays behind for long: whatever your friends already know is easier to learn, and the further behind you are the more they help.
  lore() {
    const V = this.game.villages; for (const v of V) { const known = new Set(); let lag = 0; for (const o of V) { if (o === v) continue; const r = this.of(v, o); if (!r.met || r.war) continue; const wired = v.age >= LINKED && o.age >= LINKED; if (!r.pact && !wired && r.trust < 34) continue; for (const k of o.techs) known.add(k); lag = Math.max(lag, (o.age - v.age) * (r.pact ? 1 : 0.6)); } const l = Math.min(4, lag); if (l !== v.lag) { v.lag = l; v.effects(); } v.lore = [...known].filter((k) => !v.has(k)); }
  }
  // A crowded village sends a few families over the hills to begin another one.
  ready(v) { return v.age > 0 && v.pop >= 26 && v.food > v.pop * 3 && v.wood > 60 && this.game.villages.length + this.bands.filter((b) => b.kind === 'settlers').length < TOWNS && this.towns(v.flag).length < 5 && !this.bands.some((b) => b.kind === 'settlers' && b.from === v.id); }
  spread(v, day) {
    const G = this.game; if (v.led && v.id === 0) return; v.nextTown ??= G.day + 3 + this.rng.next() * 8; if (G.day < v.nextTown || !this.ready(v) || G.danger(v) || G.hour < 7 || G.hour > 14 || !this.chance(0.8, day)) return; if (this.settlers(v)) return; v.nextTown = G.day + 4;
  }
  settlers(v) {
    const G = this.game, R = this.rng; let at = null, bs = 1e9; for (let i = 0; i < 90; i++) { const a = R.next() * 6.283, d = 155 + R.next() * 130, x = Math.round(v.x + Math.cos(a) * d), z = Math.round(v.z + Math.sin(a) * d); if (!G.landFit(x, z, 145) || this.bands.some((b) => b.site && Math.hypot(b.site.x - x, b.site.z - z) < 150)) continue; const s = d + R.next() * 40; if (s < bs) { bs = s; at = { x, z, id: -1, flag: v.flag }; } } if (!at) { v.cramped = G.day + 6; return false; }
    const go = v.people.filter((p) => !v.isChild(p) && !p.band && p.id !== v.lead && v.ageOf(p) < 45 && p.id !== v.trial?.who).slice(-5); if (go.length < 4) return false; const ids = new Set(go.map((p) => p.id)); v.people = v.people.filter((p) => !ids.has(p.id)); for (const p of v.people) if (ids.has(p.partner)) p.partner = 0;
    v.food -= Math.min(60, v.food * 0.2); v.wood -= 40; v.nextTown = G.day + 9 + R.next() * 9; const q = { id: this.next++, kind: 'settlers', from: v.id, to: -1, site: at, men: go.map((p) => ({ id: p.id, name: p.name, kin: p.kin, born: p.born, sex: p.sex, skin: p.skin, hair: p.hair, tint: p.tint, phase: p.phase })), n: go.length, path: null, pi: 0, trail: [], state: 'out', t: 0, age: v.age, load: null }; q.path = trip(G, q, this.route(v, at), v, null, true); [q.x, q.z] = q.path[0].map((n) => n + 0.5); this.bands.push(q);
    this.news(`${go.length} people leave ${v.name} with seeds and tools, to begin a new town.`, v); return true;
  }
  found(q, A) {
    const G = this.game, s = q.site; q.gone = true; if (!G.landFit(s.x, s.z, 120) || G.villages.length >= TOWNS) { this.news(`The settlers from ${A.name} find the land taken, and turn back.`, A); for (const m of q.men) { const p = A.addPerson({ x: A.x + 5, z: A.z + 3, age: 20, sex: m.sex }); A.findHome(p); const b = A.building(p.home), d = b?.done && A.plansOf(b).door; if (d) { p.x = b.x + d[0] + 0.5; p.z = b.z + d[1] + 0.5; p.y = b.y + 1; p.hidden = true; } } return; } // back in their own beds
    const v = G.townAt(s.x, s.z, { from: A }); q.grew = v.id; const r = this.of(A, v); Object.assign(r, { met: true, trust: 80, pact: 'ally', tCar: G.day + 0.5 }); if (A.id !== 0 && this.of(G.home, A).met) this.of(G.home, v).met = true; v.nextTown = G.day + 25;
    this.news(`${v.name} is founded by people from ${A.name}.`, A, v); G.emit({ t: 'met', a: A.id, b: v.id });
    for (const o of G.villages) if (o !== v && o.flag !== v.flag && Math.hypot(o.x - v.x, o.z - v.z) < 260) { const e = this.of(o, A); if (e.met && !e.war) { this.trust(o, A, e.pact ? -7 : -14); e.why = 'the land between them'; this.say(o, A, `${o.name} says the land around ${v.name} was theirs.`, true); } }
  }
  // Towns under another's flag stay while life is good.
  loyal(v, day) {
    if (v.id === 0 || v.flag === v.id) return; const O = this.owner(v), old = v.taken ? 0.03 : 0.004; if (!this.chance(old + Math.max(0, v.unrest - 46) * 0.004, day) || this.busy(v, O, 'army')) return;
    v.flag = v.id; v.taken = false; v.unrest = 10; const r = this.of(v, O); r.pact = ''; r.trust = 30; r.truce = this.game.day + 4; this.news(`${v.name} takes down the flag of ${O.name} and declares independence.`, v, O); v.gather('parade', 0.25); this.game.emit({ t: 'revolt', x: v.x, y: v.y, z: v.z });
  }
  // What winning a war is about: a town changes hands. Your first village is never taken, but its towns can be.
  conquer(win, lose) {
    const prize = lose.id === 0 ? this.towns(0).filter((v) => v.id !== 0 && v.flag !== win.flag).sort((a, b) => Math.hypot(a.x - win.x, a.z - win.z) - Math.hypot(b.x - win.x, b.z - win.z))[0] : lose; if (!prize || prize.flag === win.flag || this.towns(win.flag).length > 6) return false;
    const O = this.owner(win); prize.flag = win.flag; prize.taken = true; prize.unrest = 40; for (const t of this.towns(win.flag)) if (t !== prize) { const r = this.of(t, prize); r.met = true; r.war = null; r.pact = 'ally'; r.trust = 55; } this.news(`${prize.name} now flies the flag of ${O.name}.`, prize, win); return true;
  }
  // Friends join their towns with a road, laid a little at a time, and from the Industrial Age with a wire beside it.
  link(a, b, r) {
    const age = Math.min(a.age, b.age), tier = age < 2 ? 1 : age < 5 ? 2 : age < 7 ? 3 : 4; let L = r.link; if (!L) { if (Math.hypot(a.x - b.x, a.z - b.z) > 460 || this.laying > 0) return; const P = this.route(a, b), T = []; let wet = 0; for (let i = 1; i < P.length; i++) { const [x0, z0] = P[i - 1], [x1, z1] = P[i], n = Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0)); for (let k = 0; k < n; k++) { const x = Math.round(x0 + (x1 - x0) * k / n), z = Math.round(z0 + (z1 - z0) * k / n); T.push([x, z]); if (this.game.world.height(x, z) < WL) wet++; } } L = r.link = { path: P, i: 0, tier: 0, sea: wet > 46, n: T.length }; }
    if (L.sea || L.tier >= tier) return; this.laying = (this.laying || 0) + 1; const v = a.age <= b.age ? a : b, W = this.game.world, m = ROAD[Math.min(8, age)]; let k = 0, done = true, dry = 26;
    for (let i = 1; i < L.path.length && dry; i++) { const [x0, z0] = L.path[i - 1], [x1, z1] = L.path[i], n = Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0)); for (let j = 0; j < n; j++, k++) { if (k < L.i) continue; if (!dry) { done = false; break; } dry--; L.i++; const x = Math.round(x0 + (x1 - x0) * j / n), z = Math.round(z0 + (z1 - z0) * j / n); for (const t of [...W.treesNear(x, z, 2)]) if (t.alive) this.game.fell(t, 1, 0); const M = Math.min(Math.hypot(x - a.x, z - a.z), Math.hypot(x - b.x, z - b.z)) < 90 ? LANES[Math.min(8, age)] : m; v.pave(x, z, M); v.pave(x + 1, z, M); if (age > 3) v.pave(x, z + 1, M);
      if (tier === 3 && k % 13 === 6) { const X = x + 3, Z = z + 2, g = W.groundAt(X, Z); if (!W.occAt(X, Z) && !W.isWater(X, Z)) { for (let y = 1; y < 8; y++) W.set(X, g + y, Z, B.LOG); for (const o of [-1, 1]) W.set(X + o, g + 7, Z, B.TIMBER); W.setOcc(X, Z, 1); } } } }
    if (!dry) done = false; if (done || L.i >= L.n) { L.i = 0; L.tier = tier; const T = [a.name, b.name]; this.say(a, b, tier === 3 ? `A telegraph line now joins ${T[0]} and ${T[1]}. News arrives before the person who made it.` : tier === 1 ? `A path now joins ${T[0]} and ${T[1]}.` : tier === 2 ? `A paved road now joins ${T[0]} and ${T[1]}.` : `A fast road now joins ${T[0]} and ${T[1]}.`, true); }
  }
  // Planning a way through two towns is slow, so it is remembered for a while.
  way(a, b) { const k = key(a.id, b.id), M = (this.ways ??= new Map()), fwd = a.id < b.id, L = this.rel[k]?.link; let w = M.get(k); if (!w || w.till < this.game.day) M.set(k, (w = { till: this.game.day + 6, path: L && !L.sea ? L.path : fwd ? this.route(a, b) : this.route(b, a) })); const p = w.path, near = Math.hypot(p[0][0] - a.x, p[0][1] - a.z) < Math.hypot(p[0][0] - b.x, p[0][1] - b.z); return near ? p.slice() : p.slice().reverse(); }
  chance(perDay, day) { return this.rng.next() < 1 - Math.exp(-perDay * day); }
  busy(a, b, kind) { return this.bands.some((q) => (!kind || q.kind === kind) && ((q.from === a.id && q.to === b.id) || (q.from === b.id && q.to === a.id))); }
  politics(a, b, day) {
    const G = this.game, r = this.of(a, b), R = this.rng, age = Math.min(a.age, b.age), calm = this.strife === 'peace', T = (v) => TEMPERS[v.temper] ?? TEMPERS.busy;
    if (!r.met && age >= LINKED) { r.met = true; r.trust = 46; this.say(a, b, `The first message by wire: ${a.name} and ${b.name} say hello.`, true); return; }
    if (!r.met) { if (G.day > 1.2 && this.chance(0.35 + age * 0.4, day) && !this.busy(a, b)) this.send('envoy', a, b, { mission: 'meet' }); return; }
    const kin = a.flag === b.flag; if (kin && r.war) { r.war.score = 0; return this.treaty(a, b); } if (r.war) return this.warfare(a, b, r, day); if (r.pact) this.link(a, b, r);
    if (kin) { r.pact = 'ally'; r.trust = Math.max(r.trust, 55); if (G.day > r.tCar && G.hour > 7 && G.hour < 15 && !G.danger(a) && !G.danger(b)) { r.tCar = G.day + 1.2 + R.next() * 1.4; const [x, y] = a.lag < b.lag || (a.lag === b.lag && R.next() < 0.5) ? [a, b] : [b, a]; this.send('caravan', x, y); } return; }
    // old anger fades, hunger sharpens it, and character decides the rest
    const hunger = (v) => (v.food < v.pop * 2 ? 1 : 0), gap = Math.max(this.power(a), this.power(b)) / Math.min(this.power(a), this.power(b)), base = 50 + (r.pact === 'ally' ? 26 : r.pact ? 12 : 0) - r.wars * 2; r.trust += (base - r.trust) * 0.05 * day * (T(a).trust + T(b).trust) / 2;
    if (!calm) r.trust -= day * (hunger(a) + hunger(b)) * 2.2;
    const crowd = Math.min(1, 3.4 / (G.villages.length - 1)), heat = calm ? 0 : this.strife === 'stormy' ? 2.2 : 1, land = (v) => (v.cramped > G.day ? 1.6 : 1);
    if (heat && this.chance(0.3 * heat * crowd * land(a) * land(b) * (T(a).anger + T(b).anger) / 2, day)) { const [x, y] = R.next() < 0.5 ? [a, b] : [b, a], why = pick(R, REASONS[age]); r.why = why; const d = 9 + R.next() * 12; this.trust(a, b, -d); this.say(a, b, pick(R, [`${x.name} and ${y.name} argue over ${why}.`, `Hard words between ${x.name} and ${y.name} about ${why}.`, age > 1 && x.id === 0 ? `A spy from ${y.name} is caught copying our plans.` : `${y.name} accuses ${x.name} over ${why}.`]), r.trust < 25); }
    if (this.chance(0.22 * (T(a).trust + T(b).trust) / 2, day)) { this.trust(a, b, 6 + R.next() * 7); this.say(a, b, pick(R, [`A wedding joins a family from ${a.name} and one from ${b.name}.`, `${a.name} and ${b.name} hold games together. Everyone claims to have won.`, `Musicians from ${b.name} play in ${a.name} until morning.`, age > 4 ? `Scholars from ${a.name} and ${b.name} publish together.` : `${b.name} sends seeds after a hard season.`])); }
    if (!r.pact && r.trust > 46 && age >= 1 && !this.busy(a, b) && this.chance(0.7, day)) this.send('envoy', R.next() < 0.5 && !a.led ? a : b, null, { mission: 'trade', pair: [a, b] }); else if (r.pact === 'trade' && r.trust > 72 && !this.busy(a, b, 'envoy') && this.chance(0.35, day)) this.send('envoy', R.next() < 0.5 && !a.led ? a : b, null, { mission: 'ally', pair: [a, b] });
    if (r.pact && r.trust < 26) { this.say(a, b, `${a.name} and ${b.name} tear up their ${r.pact === 'ally' ? 'alliance' : 'trade agreement'}.`, true); r.pact = ''; }
    if (r.pact && G.day > r.tCar && G.hour > 7 && G.hour < 15 && !G.danger(a) && !G.danger(b)) { r.tCar = G.day + 0.9 + R.next() * 0.8; const [x, y] = R.next() < 0.5 ? [a, b] : [b, a]; this.send('caravan', x, y); }
    // cold war: once both sides hold rockets, they stare more and shoot less
    const fear = a.armAge() >= 7 && b.armAge() >= 7 ? 0.3 : 1; if (heat && fear < 1 && r.trust < 34 && this.chance(0.25, day)) { if (R.next() < 0.5) { this.trust(a, b, 16); this.say(a, b, `A summit between ${a.name} and ${b.name}. They sign a promise to store fewer rockets.`, true); } else this.say(a, b, `${a.name} and ${b.name} put their rockets on alert, and nobody sleeps.`, true); }
    if (heat && age >= (heat > 2 ? 0 : 1) && r.trust < 20 + heat * 2 && G.day > r.truce && a.pop > 9 && b.pop > 9 && Object.values(this.rel).filter((q) => q.war).length < 3 && this.chance(0.55 * heat * fear, day)) {
      let [x, y] = this.power(a) * T(a).anger > this.power(b) * T(b).anger ? [a, b] : [b, a]; if ((this.meek || a.led) && x.id === 0) [x, y] = [y, x]; if (this.power(x) * 2 < this.power(y)) return; this.declare(x, y);
    }
  }
  declare(x, y, why) {
    const r = this.of(x, y); if (r.war || x.flag === y.flag || x.pop < 6 || y.pop < 6) return false; if (x.id === 0 || y.id === 0) this.game.works.calm = this.game.day; r.war = { by: x.id, since: this.game.day, score: 0, battles: 0, next: this.game.day + (x.led && x.id === 0 ? 1.5 : 0.12), why: why ?? r.why ?? pick(this.rng, REASONS[Math.min(x.age, y.age)]) }; r.met = true; r.pact = ''; r.trust = Math.min(r.trust, 12); r.wars++;
    this.say(x, y, `${x.name} declares war on ${y.name} over ${r.war.why}.`, true); this.game.emit({ t: 'war', a: x.id, b: y.id }); for (const z of this.game.villages) if (z !== x && z !== y) { if (this.of(y, z).pact === 'ally') { this.trust(x, z, -24); this.say(z, y, `${z.name} stands by its ally and sends supplies to ${y.name}.`, true); this.send('caravan', z, y, { gift: 1 }); } } return true;
  }
  warfare(a, b, r, day) {
    const W = r.war, G = this.game, x = W.by === a.id ? a : b, y = x === a ? b : a; if (this.busy(a, b, 'army') || this.battles.some((f) => f.pair === key(a.id, b.id))) return;
    if (a.led && a.id === 0 && this.strife !== 'peace') return this.led(a, b, W);
    if (this.strife === 'peace' || W.battles >= 3 || Math.abs(W.score) >= 2 || G.day - W.since > 5 || a.pop < 7 || b.pop < 7) return this.treaty(a, b);
    if (W.battles && this.chance(0.45, day) && !this.busy(a, b, 'envoy')) { const l = W.score < 0 ? x : y; this.send('envoy', l, l === a ? b : a, { mission: 'peace' }); return; }
    if (G.day > W.next && G.hour > 6 && G.hour < 13 && !G.danger(a) && !G.danger(b)) { W.next = G.day + 0.8; const from = W.battles && W.score < 0 && this.rng.next() < 0.6 ? y : x, to = from === x ? y : x; if (!this.muster(from, to)) W.score += from === x ? -1 : 1; }
  }
  // A war the player leads. The enemy comes when it is ready, and nothing ends behind the player's back.
  led(a, b, W) {
    const G = this.game, up = W.by === a.id ? W.score : -W.score; if (up >= 2 || b.pop < 7) { if (!W.ask) { W.ask = G.day; this.say(a, b, `${b.name} asks for peace. The terms are yours.`, true); G.emit({ t: 'terms', v: b.id }); } else if (G.day - W.ask > 2) this.treaty(a, b, 'tribute'); return; }
    if (up <= -2 || a.pop < 7 || G.day - W.since > 16) return this.treaty(a, b); if (up > 0 && W.battles && this.rng.next() < 0.02 && !this.busy(a, b, 'envoy')) { this.send('envoy', b, a, { mission: 'peace' }); return; }
    if (G.day > W.next && G.hour > 6 && G.hour < 13 && !G.danger(a) && !G.danger(b)) { W.next = G.day + 2; const q = this.muster(b, a); if (q) G.emit({ t: 'attack', v: b.id, band: q.id }); }
  }
  // Towns under your flag fight your wars: an army raised in any of them can end the one you began at home.
  cause(a, b) { const h = this.game.home, r = this.of(a, b); if (r.war) return r.war; const o = a.flag === h.flag ? b : b.flag === h.flag ? a : null; return o && o.flag !== h.flag ? this.of(h, o).war : null; }
  side(W, v) { return this.game.villages[W.by].flag === v.flag; }
  terms(id, how) { const G = this.game, b = G.villages[id], W = this.of(G.home, b).war; if (W?.ask) this.treaty(G.home, b, how); }
  treaty(a, b, how) {
    const r = this.of(a, b), W = r.war; if (!W) return; r.war = null; r.trust = 34; r.truce = this.game.day + 7 + this.rng.next() * 6; const x = W.by === a.id ? a : b, y = x === a ? b : a, win = W.score > 0 ? x : W.score < 0 ? y : null, lose = win === x ? y : x;
    if (win && how === 'mercy') { r.trust = 62; this.say(a, b, `Peace. ${win.name} asks for nothing, and ${lose.name} will not forget it.`, true); } else if (win) { const n = Math.round(Math.min(lose.wood, 60 + 30 * lose.age) * 0.4); lose.wood -= n; win.wood += n; this.say(a, b, `Peace. ${lose.name} gives up ${W.why} and pays ${win.name} ${n} wood.`, true); if (how === 'town' ? !this.conquer(win, lose) : !how && Math.abs(W.score) >= 2 && this.rng.next() < 0.75 && this.conquer(win, lose) && 0) this.say(a, b, `${win.name} cannot hold any more towns.`, true); } else this.say(a, b, `Peace between ${a.name} and ${b.name}. Nobody remembers who started it.`, true);
    this.game.emit({ t: 'peace', a: a.id, b: b.id }); for (const v of [a, b]) { v.unrest = Math.max(0, v.unrest - 12); v.gather('parade', 0.25); } for (const q of this.bands) if (q.kind === 'army' && (([a.id, b.id].includes(q.from) && [a.id, b.id].includes(q.to)) || (q.led && q.to === b.id && this.game.villages[q.from].flag === a.flag)) && q.state !== 'back' && !(q.led && q.state === 'camp')) this.home(q);
  }

  // ---- walking between villages. Everyone follows the leader's footsteps, so a group becomes a column.
  route(a, b, stop = 5) {
    const W = this.game.world, L = Math.hypot(b.x - a.x, b.z - a.z), ux = (b.x - a.x) / L, uz = (b.z - a.z) / L, out = []; let tries = 0; const edge = (v, s) => { tries = 0; for (const d of [74, 66, 58, 84]) for (const o of [0, 9, -9, 20, -20]) { const x = Math.round(v.x + s * (ux * d) - uz * o), z = Math.round(v.z + s * (uz * d) + ux * o); if (W.occAt(x, z) || W.isWater(x, z)) continue; if (++tries > 6) break; const p = findPath(W, v.x, v.z, v.x + 5, v.z + 3, x, z, { near: 5, limit: 16000 }); if (p) return p; } return [[Math.round(v.x + s * ux * 6), Math.round(v.z + s * uz * 6)], [Math.round(v.x + s * ux * 74), Math.round(v.z + s * uz * 74)]]; };
    const p = edge(a, 1), q = edge(b, -1).slice().reverse(), [x0, z0] = p.at(-1), [x1, z1] = q[0], n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 6)); out.push(...p); for (let i = 1; i < n; i++) { const t = i / n, s = Math.sin(t * Math.PI) * Math.sin(t * 9 + a.id) * 7; out.push([Math.round(x0 + (x1 - x0) * t - uz * s), Math.round(z0 + (z1 - z0) * t + ux * s)]); } out.push(...q); return stop ? out : out;
  }
  send(kind, a, b, o = {}) {
    if (o.pair) { b = o.pair[0] === a ? o.pair[1] : o.pair[0]; delete o.pair; } if (this.bands.length > (a.id && b?.id ? 11 : 16)) return null; const age = a.age, n = kind === 'envoy' ? 3 : 3 + (age < 6 ? 1 : 0), R = this.rng, men = Array.from({ length: n }, (_, i) => ({ id: 9000 + Math.floor(R.next() * 900) * 6 + i, sex: R.next() < 0.5 ? 'f' : 'm', skin: NATIONS[a.nation] ? R.pick(NATIONS[a.nation].skin) : R.int(0, 5), hair: NATIONS[a.nation] ? R.pick(NATIONS[a.nation].hair) : R.int(0, 6), tint: R.int(0, 7), phase: R.next() * 6, lead: kind === 'envoy' && i === 0 }));
    const q = { id: this.next++, kind, from: a.id, to: b.id, men, n, path: null, pi: 0, trail: [], state: 'out', t: 0, age, load: null, ...o }; q.path = trip(this.game, q, this.way(a, b), a, b, true); [q.x, q.z] = q.path[0].map((n) => n + 0.5); if (kind === 'caravan') { const k = 14 + age * 12; const spare = ['food', 'wood', 'stone'].sort((p, s) => a[s] / (b[s] + 20) - a[p] / (b[p] + 20))[0]; const m = Math.min(k, Math.max(0, (a[spare] - 60) * 0.15)); a[spare] -= m; q.load = { k: spare, n: m }; } this.bands.push(q); return q;
  }
  muster(a, b, field, all) {
    const R = this.rng, fit = a.people.filter((p) => !a.isChild(p) && !p.band && !p.hand && a.ageOf(p) < 58 && p.id !== a.lead && p.hp > 0.55).sort((p, q) => (q.job === 'guard') - (p.job === 'guard') || (p.id * 7) % 11 - (q.id * 7) % 11), n = Math.min(22, Math.max(3, Math.round(fit.length * (all ? 0.62 : 0.36))), fit.length); if (n < 3) return null;
    const men = fit.slice(0, n), arm = a.armAge(), eng = a.engineAge(), q = { id: this.next++, kind: 'army', from: a.id, to: b.id, men: men.map((p) => p.id), n, path: null, pi: 0, trail: [], state: field ? 'field' : 'out', t: 0, age: a.age, arm, eng: eng ? { k: eng, n: n > 13 ? 2 : 1 } : null, side: field ? 1 : 0 };
    if (field) { const p = findPath(this.game.world, a.x, a.z, a.x + 5, a.z + 3, field.x, field.z, { near: 6, limit: 16000 }); q.path = p ?? [[a.x + 5, a.z + 3], [field.x, field.z]]; } else q.path = trip(this.game, q, this.way(a, b), a, null, true); [q.x, q.z] = q.path[0].map((n) => n + 0.5);
    for (const p of men) { p.band = q.id; p.hidden = true; p.path = p.task = null; p.wait = 0; p.homing = false; p.act = null; p.down = 0; if (p.carry) a.drop(p); } this.bands.push(q); this.say(a, b, field ? `${a.name} calls everyone who can hold ${['a spear', 'a sword', 'a shield', 'a bow', 'a musket', 'a rifle', 'a rifle', 'the line', 'the line'][arm]}.` : `${n} ${n === 1 ? 'soldier leaves' : 'soldiers leave'} ${a.name} for ${b.name}.`, true); this.game.emit({ t: 'horn', x: a.x, y: a.y, z: a.z }); return q;
  }
  crew(q) { const v = this.game.villages[q.from], o = []; for (const id of q.men) { const p = v.person(id); if (p) o.push(p); } return o; }
  // Where the i-th walker is: some steps back along the trail.
  slot(q, i) { if (q.led && !q.moving) return ranks(q, i); const back = q.kind === 'army' ? (i >> 1) * 1.7 + 1 : i * 2.3, T = q.trail; let d = 0, x = q.x, z = q.z, nx = x, nz = z; for (let k = T.length - 1; k >= 0; k--) { nx = T[k][0]; nz = T[k][1]; const l = Math.hypot(nx - x, nz - z); if (d + l >= back) { const u = (back - d) / (l || 1); nx = x + (nx - x) * u; nz = z + (nz - z) * u; break; } d += l; x = nx; z = nz; } const dir = Math.atan2(x - nx, z - nz) || q.dir || 0, s = q.kind === 'army' ? (i % 2 - 0.5) * 1.5 : 0; return [nx + Math.cos(dir) * s, nz - Math.sin(dir) * s, x === nx && z === nz ? q.dir ?? 0 : dir]; }
  march(q, dt) {
    const G = this.game; q.t += dt; if (q.battle) return; const A = G.villages[q.from], B = G.villages[q.to];
    if (q.led) { const n = this.crew(q).length; if (!n) { q.gone = true; return; } q.n = n; if (q.tail) trail(G, q, dt); if (q.hunt) { const e = chase(G, q, dt); if (e) { const L = Math.hypot(q.x - e.x, q.z - e.z) || 1, d = [(q.x - e.x) / L, (q.z - e.z) / L]; e.goal = null; return this.begin(q, e, { x: (q.x + e.x) / 2, z: (q.z + e.z) / 2, ux: d[0], uz: d[1] }); } } }
    if (q.wait > 0) { q.wait -= dt; q.moving = false; if (q.state === 'raid') this.raid(q, A, B, dt); if (q.wait <= 0) { q.state === 'raid' || q.state === 'visit' ? this.home(q) : 0; } this.follow(q); return; }
    if (q.kind !== 'army') { const m = q.men.find((n) => n.hand); if (m && this.drive(q, m)) return; if (q.stray) this.onward(q); else if (!q.bay && !q.fit && wheels(q) && q.path?.length) { q.fit = true; const to = q.state === 'back' ? A : B, rest = q.path.slice(q.pi); if (streeted(to) && rest.length) { q.path = trip(G, q, rest, null, to); q.pi = 0; } } /* on its way since before there were lanes */ }
    const p = q.path[q.pi]; if (!p) return this.arrive(q, A, B); if (!q.battle && G.tick % 3 === 0) q.halt = G.lines.passing(q.x, q.z); if (q.halt) { q.moving = false; q.u = 0; return this.follow(q); } /* a train is coming */ const wet = G.world.height(Math.floor(q.x), Math.floor(q.z)) < WL, sp = (q.kind === 'army' ? 5.6 : q.age > 5 ? 9 : 5) * (wet ? 0.75 : 1) * (q.state === 'back' ? 1.25 : 1) * (q.kind === 'army' && q.arm > 5 ? 1.35 : 1); if (!wet) clear(G, q); let left = (wheels(q) ? pace(G, q, sp, dt) : sp) * dt; q.moving = left > 0.004;
    while (left > 0 && q.pi < q.path.length) { const t = q.path[q.pi], dx = t[0] + 0.5 - q.x, dz = t[1] + 0.5 - q.z, d = Math.hypot(dx, dz); if (d > 0.05) q.dir = Math.atan2(dx, dz); if (d <= left) { left -= d; q.x = t[0] + 0.5; q.z = t[1] + 0.5; q.pi++; if (!wet && left > 0) clear(G, q); } else { q.x += dx / d * left; q.z += dz / d * left; left = 0; } } const l = q.trail.at(-1); if (!l || Math.hypot(l[0] - q.x, l[1] - q.z) > 1) { q.trail.push([q.x, q.z]); if (q.trail.length > 46) q.trail.shift(); }
    this.follow(q);
    if (q.kind === 'army' && q.state === 'out' && !q.met && Math.hypot(q.x - B.x, q.z - B.z) < 135) { q.met = true; const f = this.field(q, B); q.goal = f; const own = (B.led || null) && this.bands.filter((o) => o.led && o.from === B.id && o.state === 'camp' && !o.hunt && !o.battle && !o.gone && o.n > 2 && Math.hypot(o.x - B.x, o.z - B.z) < 150).sort((s, t) => Math.hypot(s.x - f.x, s.z - f.z) - Math.hypot(t.x - f.x, t.z - f.z))[0]; if (own) { Object.assign(own, { state: 'field', side: 1, ready: false, pi: 0, wait: 0, path: lay(G, own, f.x, f.z) }); this.say(B, A, 'Our army goes to meet them.', true); } const df = own ?? this.muster(B, A, f, q.led); if (df) { df.foe = q.id; q.foe = df.id; q.path = [[Math.round(q.x), Math.round(q.z)], [f.x, f.z]]; q.pi = 0; } else q.goal = null; }
    if (q.kind === 'army' && q.goal && q.state === 'out' && Math.hypot(q.x - q.goal.x, q.z - q.goal.z) < 13) { const df = this.bands.find((o) => o.id === q.foe); if (df?.ready) this.begin(q, df, q.goal); else q.wait = 0.5; if (!df) q.pi = q.path.length; }
  }
  // A traveller being played goes in front, and the others keep up.
  drive(q, m) {
    const h = m.hand; if (!h.go && h.auto) return false; q.stray = true; q.moving = h.go; if (h.go) { q.x = m.x; q.z = m.z; q.dir = m.dir; const l = q.trail.at(-1); if (!l || Math.hypot(l[0] - q.x, l[1] - q.z) > 1) { q.trail.push([q.x, q.z]); if (q.trail.length > 46) q.trail.shift(); } } this.follow(q); return true;
  }
  // Back to the road from wherever they stand.
  onward(q) { const A = this.game.villages[q.from], to = q.state === 'back' ? A : q.kind === 'settlers' ? q.site : this.game.villages[q.to]; q.stray = false; q.path = trip(this.game, q, lay(this.game, q, to.x + 5, to.z + 3), null, to.id >= 0 ? to : null); q.pi = Math.min(1, q.path.length - 1); }
  // Traders walk beside the wagon, messengers one behind the other. Where they stop, they stand in a ring.
  walkers(q) {
    const cart = q.kind !== 'envoy', k = q.men.findIndex((m) => m.hand), v = this.game.villages[q.from], o = q.state === 'visit' || q.wait > 0; q.men.forEach((m, j) => {
      if (!m.name) v.christen(m); m.band = q.id; m.road = 'b' + q.id + '-' + j; m.moving = q.moving; m.act = o ? 'talk' : null; if (m.hand && m.x !== undefined && (o || m.hand.go || !m.hand.auto)) { m.moving = m.hand.go; if (m.hand.go) m.act = null; return; }
      const i = k < 0 ? j : j === k ? 0 : j < k ? j + 1 : j, [x, z, d] = this.slot(q, cart && i ? i + 2 : i), W = this.game.world, way = wayAt(W, Math.floor(x), Math.floor(z)); if (cart && o && q.bay && way & 1) { const D = q.dir ?? 0, u = (j - (q.men.length - 1) / 2) * 1.25, s = 2.5 + (j % 2) * 0.95; m.x = q.x - Math.cos(D) * s + Math.sin(D) * u; m.z = q.z + Math.sin(D) * s + Math.cos(D) * u; m.dir = Math.atan2(-Math.cos(D) * (j % 2 ? -1 : 1), Math.sin(D) * (j % 2 ? -1 : 1)); m.y = W.groundAt(Math.floor(m.x), Math.floor(m.z)) + 1; return; } /* on the pavement beside it */
      let e = cart && i ? (way & 1 ? -1 : i % 2 ? 1.6 : -1.6) : 0; if (e && W.occAt(Math.floor(x + e * Math.cos(d)), Math.floor(z - e * Math.sin(d))) === 1) e = 0; m.x = x + e * Math.cos(d) + (o ? Math.sin(i * 2.1) * 1.6 : 0); m.z = z - e * Math.sin(d) + (o ? Math.cos(i * 2.1) * 1.6 : 0); m.dir = o ? d + (i % 2 ? 1.2 : -1.2) : d; m.y = this.game.world.groundAt(Math.floor(m.x), Math.floor(m.z)) + 1; });
  }
  follow(q) { if (q.kind !== 'army') return this.walkers(q); const C = this.crew(q); if (q.led) return this.fallIn(q, C); C.forEach((p, i) => { if (p.hand) { p.act = null; return; } [p.x, p.z, p.dir] = this.slot(q, i); p.moving = q.moving; p.act = q.state === 'raid' ? 'cheer' : null; }); }
  // Soldiers of a led army walk to their place in the line, from wherever they were called up.
  fallIn(q, C) {
    const dt = this.dt ?? 0.1, st = 7.6 * (q.arm > 5 ? 1.35 : 1) * dt; C.forEach((p, i) => { if (p.hand) { p.act = null; return; } let tx, tz, dir; const J = p.join; if (J?.length) { [tx, tz] = [J[0][0] + 0.5, J[0][1] + 0.5]; dir = p.dir; } else [tx, tz, dir] = this.slot(q, i);
      const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz); p.moving = d > 0.3; p.act = q.state === 'raid' ? 'cheer' : null; if (d <= st) { p.x = tx; p.z = tz; if (J?.length) { J.shift(); if (!J.length) p.join = null; } else if (!q.moving) p.dir = dir; else p.moving = true; } else { p.x += dx / d * st; p.z += dz / d * st; p.dir = Math.atan2(dx, dz); } });
  }
  // Open ground on the way in, where both sides can stand.
  field(q, B) { const W = this.game.world, L = Math.hypot(q.x - B.x, q.z - B.z), ux = (q.x - B.x) / L, uz = (q.z - B.z) / L; let best = null, bs = 1e9; for (let d = 46; d < 104; d += 6) for (const o of [0, 12, -12, 24, -24]) { const x = Math.round(B.x + ux * d - uz * o), z = Math.round(B.z + uz * d + ux * o), g = W.groundAt(x, z); let s = Math.abs(d - 62) * 0.12 + Math.abs(o) * 0.1; for (let k = 0; k < 16; k++) { const a = k * 0.393, r = 5 + (k % 3) * 5, X = Math.round(x + Math.cos(a) * r), Z = Math.round(z + Math.sin(a) * r); if (W.occAt(X, Z)) s += 1.5; if (W.isWater(X, Z)) s += 3; s += Math.min(3, Math.abs(W.groundAt(X, Z) - g) * 0.35); } if (s < bs) { bs = s; best = { x, z, ux, uz }; } } return best; }
  home(q) { const A = this.game.villages[q.from]; if (q.led) return camp(this.game, q); q.state = 'back'; q.battle = 0; q.wait = 0; q.goal = null; q.pi = 0; const W = this.game.world, d = Math.hypot(q.x - A.x, q.z - A.z); if (d < 150 && streeted(A)) q.path = trip(this.game, q, [[q.x - 0.5, q.z - 0.5]], null, A); else if (d < 150) { const p = findPath(W, A.x, A.z, q.x, q.z, A.x + 5, A.z + 3, { near: 4, limit: 26000 }); q.path = p ?? [[Math.round(q.x), Math.round(q.z)], [A.x + 5, A.z + 3]]; } else { const r = this.way(this.game.villages[q.to], A); let b = 0, bd = 1e9; r.forEach(([x, z], i) => { const e = Math.hypot(x - q.x, z - q.z); if (e < bd) { bd = e; b = i; } }); const T = this.game.villages[q.to]; q.path = trip(this.game, q, streeted(T) && q.bay?.v === T.id ? r : r.slice(b), T, A); } }
  arrive(q, A, B) {
    const G = this.game; q.moving = false; if (q.led && q.state === 'camp') return this.follow(q); if (q.kind === 'army' && q.led) this.follow(q); if (q.state === 'back') { for (const p of q.kind === 'army' ? this.crew(q) : []) { p.band = 0; p.join = null; p.hidden = false; p.act = null; p.down = 0; p.cheer = q.won ? 8 : 0; const g = G.world.groundAt(Math.floor(p.x), Math.floor(p.z)); p.y = g + 1; if (!p.hand && Math.hypot(p.x - A.x, p.z - A.z) > 90) { p.x = A.x + 5 + (p.id % 3); p.z = A.z + 3 + (p.id % 2); } } if (q.kind === 'army') { if (q.load) for (const k in q.load) A[k] += q.load[k]; if (q.won) { A.gather('parade', 0.2); this.say(A, B, `${A.name} welcomes its soldiers home.`); } } else if (q.load) A[q.load.k] += q.load.n; q.gone = true; return; }
    if (q.kind === 'settlers') return this.found(q, A);
    if (q.kind === 'army') { if (q.state === 'field') { q.ready = true; q.wait = 0.5; if (!this.bands.some((o) => o.id === q.foe && o.state === 'out')) this.home(q); return; } if (q.goal) { q.wait = 0.5; const df = this.bands.find((o) => o.id === q.foe); if (df?.ready) this.begin(q, df, q.goal); else if (!df) { q.goal = null; q.path = findPath(G.world, B.x, B.z, q.x, q.z, B.x, B.z, { near: 15, limit: 20000 }) ?? []; q.pi = 0; } return; } if (!q.foe && !q.fought) { const W = this.cause(A, B); if (W) { W.battles++; W.score += this.side(W, A) ? 1 : -1; } this.say(A, B, `Nobody stands in the way of ${A.name}.`); } q.won = true; q.state = 'raid'; q.wait = 13; q.hit = 1.5; q.hits = 0; return; }
    if (q.kind === 'caravan') { if (q.load) { B[q.load.k] += q.load.n * 1.3; const back = ['food', 'wood', 'stone'].filter((k) => k !== q.load.k).sort((x, y) => B[y] - B[x])[0], n = q.gift ? 0 : Math.min(q.load.n, Math.max(0, B[back] - 60) * 0.12); B[back] -= n; this.say(A, B, q.gift ? `Supplies from ${A.name} reach ${B.name}.` : `Traders from ${A.name} swap ${q.load.k} for ${back} in ${B.name}.`); q.load = { k: back, n: n * 1.3 }; } this.trust(A, B, 3); this.teach(A, B); this.teach(B, A); } else this.embassy(q, A, B);
    q.state = 'visit'; q.wait = 7;
  }
  // Ideas travel with the wagons.
  teach(a, b) { if (this.rng.next() > 0.4 + b.lag * 0.2) return; const t = b.openTechs().find((x) => a.has(x.key)); if (!t || b.trial) return; if (!b.study || b.study.key !== t.key) b.study = { key: t.key, got: 0 }; b.study.got = Math.max(b.study.got, 0) + b.techCost(t) * Math.min(0.9, 0.4 + b.lag * 0.15); this.say(a, b, `${b.name} learns the secret of ${TECH[t.key].name.toLowerCase()} from ${a.name}.`); }
  embassy(q, A, B) {
    const r = this.of(A, B), R = this.rng, lead = (v) => v.leaderName();
    if (q.mission === 'meet') { if (!r.met) { r.met = true; r.trust = 42 + R.next() * 18; this.say(A, B, `Travellers from ${A.name} reach ${B.name}. ${lead(B)} offers them bread.`, true); this.game.emit({ t: 'met', a: A.id, b: B.id }); } }
    else if (q.mission === 'gift') { this.trust(A, B, 15); B.food += 30; this.say(A, B, `${B.name} accepts a gift from ${A.name}, and sends back a song.`, true); }
    else if (q.mission === 'trade') { if (r.war) return; if (r.trust > 36) { r.pact ||= 'trade'; r.tCar = this.game.day + 0.1; this.trust(A, B, 6); this.say(A, B, `${A.name} and ${B.name} agree to trade.`, true); } else { this.trust(A, B, 2); this.say(A, B, `${lead(B)} of ${B.name} says no to trade, for now.`, true); } }
    else if (q.mission === 'ally') { if (r.war) return; if (r.trust > 64) { r.pact = 'ally'; this.trust(A, B, 8); this.say(A, B, `${A.name} and ${B.name} swear to stand together.`, true); this.game.emit({ t: 'peace', a: A.id, b: B.id }); } else this.say(A, B, `${B.name} wants friendship before an alliance.`, true); }
    else if (q.mission === 'peace' && r.war) { const W = r.war; if (W.battles || R.next() < 0.4) this.treaty(A, B); else this.say(A, B, `${lead(B)} sends the peace envoy home. Too early.`, true); }
  }

  // ---- battle. Short, readable, and most of the fallen get up again.
  begin(q, d, g) {
    const f = { id: this.next++, x: g.x, z: g.z, ux: g.ux, uz: g.uz, t: 0, a: q.id, b: d.id, va: q.from, vb: d.from, pair: key(q.from, d.from), men: [], eng: [], end: 0, luck: [0, 1].map(() => (this.rng.next() + this.rng.next() - 1) * 0.16), hold: [q.led && q.stance === 'hold', d.led && d.stance === 'hold'] };
    for (const [b, s] of [[q, 0], [d, 1]]) { b.battle = f.id; const far = b.arm > 3 || b.arm === 0 ? 10 : 8, C = this.crew(b), k = s ? -1 : 1; b.start = C.length; C.forEach((p, i) => { const w = Math.min(C.length, 11), row = Math.floor(i / 11), col = (i % 11) - (w - 1) / 2; f.men.push({ p: p.id, v: b.from, s, n: i, hp: 6 + b.arm * 0.4, cd: 0.4 + this.rng.next() * 1.6, gx: g.x + g.ux * k * (far + row * 2.4) - g.uz * col * 1.7, gz: g.z + g.uz * k * (far + row * 2.4) + g.ux * col * 1.7, arm: b.arm }); }); if (b.eng) for (let i = 0; i < b.eng.n; i++) f.eng.push({ k: b.eng.k, s, x: g.x + g.ux * k * (far + 9) - g.uz * (i ? 8 : -6), z: g.z + g.uz * k * (far + 9) + g.ux * (i ? 8 : -6), cd: 2.5 + i, dir: Math.atan2(-g.ux * k, -g.uz * k), hp: 1 }); }
    this.battles.push(f); const A = this.game.villages[f.va], B = this.game.villages[f.vb]; scramble(f, A, 0); scramble(f, B, 1); this.say(A, B, `The armies of ${A.name} and ${B.name} face each other.`, true); this.game.emit({ t: 'battle', x: g.x, z: g.z, y: this.game.world.groundAt(g.x, g.z), a: f.va, b: f.vb });
  }
  fight(f, dt) {
    const G = this.game, R = this.rng; f.t += dt; const A = G.villages[f.va], B = G.villages[f.vb], alive = [0, 0], P = []; for (const m of f.men) { const p = G.villages[m.v].person(m.p); P.push(p); if (p && !m.out) alive[m.s]++; }
    const turn = (p, x, z) => { let d = Math.atan2(x - p.x, z - p.z) - p.dir; d = Math.atan2(Math.sin(d), Math.cos(d)); p.dir += d * Math.min(1, dt * 7); };
    const go = (p, x, z, sp) => { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (d < 0.25) { p.moving = false; return true; } p.moving = true; turn(p, x, z); const s = Math.min(d, sp * dt); p.x += dx / d * s; p.z += dz / d * s; return false; };
    if (f.end > 0) { // one side breaks; the other raises its flags
      f.end -= dt; for (const [i, m] of f.men.entries()) { const p = P[i]; if (!p) continue; if (m.out) { p.moving = false; continue; } if (p.hand) { p.act = m.s === f.won && !p.hand.go ? 'cheer' : null; continue; } if (m.s === f.won) { p.moving = false; p.act = 'cheer'; } else { p.act = null; const k = m.s ? -1 : 1; go(p, p.x + f.ux * k * 9, p.z + f.uz * k * 9, 7); } } if (f.end <= 0) this.settle(f, A, B); return;
    }
    const ready = f.t > 3.2; for (const [i, m] of f.men.entries()) {
      const p = P[i]; if (!p) continue; if (m.out) { p.down = Math.min(1, (p.down || 0) + dt * 2); p.moving = false; p.act = null; continue; } p.act = null; if (p.hand) { this.hero(f, m, p, P, dt); continue; } if (!ready) { if (go(p, m.gx, m.gz, 6.5)) { const k = m.s ? -1 : 1; turn(p, p.x - f.ux * k, p.z - f.uz * k); } continue; }
      let e = null, ei = -1, bd = 1e9; for (const [j, n] of f.men.entries()) if (n.s !== m.s && !n.out && P[j]) { const d = Math.hypot(P[j].x - p.x, P[j].z - p.z) + (((n.n ?? j) * 7 + (m.n ?? i) * 3) % 5) * 0.6; if (d < bd) { bd = d; e = P[j]; ei = j; } } if (!e) continue; const dist = Math.hypot(e.x - p.x, e.z - p.z), shot = m.arm > 3 || (m.arm === 3 && p.id % 3 === 0) || (m.arm === 0 && p.id % 4 === 0 && G.villages[m.v].arms > 1), reach = shot ? 17 : 1.7; m.cd -= dt;
      if (dist > reach && f.hold?.[m.s] && dist > (shot ? 26 : 4.5) && f.t < 60) { p.moving = false; turn(p, e.x, e.z); } else if (dist > reach) go(p, e.x, e.z, m.arm === 1 ? 5.4 : 4.6); else { p.moving = false; turn(p, e.x, e.z); if (dist < 1.1) { p.x -= (e.x - p.x) * dt; p.z -= (e.z - p.z) * dt; } p.act = shot ? (m.arm === 3 ? 'bow' : m.arm === 0 ? 'throw' : 'aim') : (m.arm === 1 && p.id % 2 === 0) || m.arm === 3 ? 'swing' : 'stab'; }
      // spread out rather than pile up
      for (const [j, n] of f.men.entries()) if (j !== i && n.s === m.s && !n.out && P[j]) { const dx = p.x - P[j].x, dz = p.z - P[j].z, d = Math.hypot(dx, dz); if (d < 1.25 && d > 0.01) { p.x += dx / d * dt * 1.5; p.z += dz / d * dt * 1.5; } }
      // a charge has its first fury; a line stands firmer
      if (dist <= reach + 0.4 && m.cd <= 0) { m.cd = shot ? 2.2 + R.next() * 1.2 : 0.8 + R.next() * 0.5; const n = f.men[ei], hit = R.next() < (shot ? 0.42 : 0.6) + (m.arm - n.arm) * 0.03 - (f.hold?.[n.s] ? 0.05 : 0) + (!f.hold?.[m.s] && f.t < 11 ? 0.06 : 0) + (f.luck?.[m.s] ?? 0); if (shot) G.emit({ t: 'shot', k: SHOT[m.arm], x: p.x, z: p.z, tx: e.x + (hit ? 0 : (R.next() - 0.5) * 5), tz: e.z + (hit ? 0 : (R.next() - 0.5) * 5), hit }); else G.emit({ t: 'clash', x: (p.x + e.x) / 2, z: (p.z + e.z) / 2, arm: m.arm }); if (hit) this.hurt(n, (1 + m.arm * 0.07) * (m.arm > 3 ? 2.5 : shot ? 1.5 : 1)); }
    }
    if (ready) for (const g of f.eng) { if (g.k === 1 || g.k === 6 || g.k === 8) { const k = g.s ? -1 : 1, adv = Math.sin(f.t * (g.k === 1 ? 0.9 : 0.25)) * (g.k === 1 ? 9 : 4); g.ox ??= g.x; g.oz ??= g.z; const nx = g.ox - f.ux * k * (4 + adv), nz = g.oz - f.uz * k * (4 + adv); if (g.k === 1 && Math.hypot(nx - g.x, nz - g.z) > 0.01) g.dir = Math.atan2(nx - g.x, nz - g.z); g.x = nx; g.z = nz; g.go = true; } if ((g.cd -= dt) > 0) continue; g.cd = g.k === 1 ? 2.4 : 5 + R.next() * 2; const t = f.men.map((n, j) => [n, P[j]]).filter(([n, p]) => n.s !== g.s && !n.out && p); if (!t.length) continue; const [, e] = pick(R, t), tx = e.x + (R.next() - 0.5) * 3, tz = e.z + (R.next() - 0.5) * 3; if (g.k !== 1) { G.emit({ t: 'fire', k: BLAST[g.k], e: g.k, x: g.x, z: g.z, tx, tz }); g.shot = f.t; } for (const [n, p] of t) if (Math.hypot(p.x - (g.k === 1 ? g.x : tx), p.z - (g.k === 1 ? g.z : tz)) < 3) this.hurt(n, 1.5); }
    if (f.air) airwar(G, f, P, dt, (n, k) => this.hurt(n, k));
    const men = [0, 1].map((s) => f.men.filter((m) => m.s === s).length); for (const s of [0, 1]) if (alive[s] <= men[s] * 0.42 || (f.t > 75 && alive[s] <= alive[1 - s])) { f.won = 1 - s; f.end = 5; G.emit({ t: 'horn', x: f.x, y: 0, z: f.z }); break; }
  }
  // The soldier being played: strikes when told to, at whoever is in reach.
  hero(f, m, p, P, dt) {
    const G = this.game, h = p.hand, shot = ranged(G.villages[m.v], p, m), R = this.rng; if (!m.hero) { m.hero = 1; m.hp *= 2.8; } m.cd -= dt; if (h.swing > 0) { h.swing -= dt; if (!h.go) p.act = shot ? (m.arm === 3 ? 'bow' : m.arm === 0 ? 'throw' : 'aim') : m.arm === 3 || (m.arm === 1 && p.id % 2 === 0) ? 'swing' : 'stab'; }
    if (!(h.hit > G.time) || m.cd > 0) return; h.hit = 0; h.swing = 0.7; m.cd = shot ? 1.3 : 0.6; let n = null, e = null, bs = 1e9; f.men.forEach((o, j) => { if (o.s === m.s || o.out || !P[j]) return; const dx = P[j].x - p.x, dz = P[j].z - p.z, d = Math.hypot(dx, dz), s = d + (1 - Math.cos(Math.atan2(dx, dz) - p.dir)) * (shot ? 7 : 1.2); if (d <= (shot ? 24 : 2.8) && s < bs) { bs = s; n = o; e = P[j]; } });
    if (!n) return; p.dir = Math.atan2(e.x - p.x, e.z - p.z); const hit = R.next() < (shot ? 0.66 : 0.88); if (shot) G.emit({ t: 'shot', k: SHOT[m.arm], x: p.x, z: p.z, tx: e.x + (hit ? 0 : 2), tz: e.z + (hit ? 0 : -2), hit }); else G.emit({ t: 'clash', x: (p.x + e.x) / 2, z: (p.z + e.z) / 2, arm: m.arm }); if (hit) this.hurt(n, (1.4 + m.arm * 0.07) * (m.arm > 3 ? 2 : 1));
  }
  hurt(n, k) { n.hp -= k; if (n.hp <= 0) n.out = true; }
  settle(f, A, B) {
    f.done = true; const G = this.game, W = this.cause(A, B), sides = [A, B], win = sides[f.won], lose = sides[1 - f.won], lost = [0, 0]; if (W) { W.battles++; W.score += this.side(W, win) ? 1 : -1; W.next = G.day + 0.5 + this.rng.next() * 0.6; }
    for (const m of f.men) { const v = G.villages[m.v], p = v.person(m.p); if (!p) continue; p.act = null; p.down = 0; if (m.out) { if (this.rng.next() < 0.34 / v.fx.health && v.pop > 8) { lost[m.s]++; const q = this.bands.find((b) => b.id === p.band); if (q) q.men = q.men.filter((id) => id !== p.id); v.fallen = (v.fallen || 0) + 1; v.die(p, `fell in the battle against ${v === A ? B.name : A.name}`); } else p.hp = Math.min(p.hp, 0.5); } }
    this.say(win, lose, `${win.name} wins the field. ${lost[0] + lost[1] ? `${lost[0] + lost[1]} did not come home.` : 'By some grace, everyone lives.'}`, true); lose.unrest += 14; win.unrest = Math.max(0, win.unrest - 6);
    for (const [id, s] of [[f.a, 0], [f.b, 1]]) { const q = this.bands.find((b) => b.id === id); if (!q) continue; q.battle = 0; q.trail = []; const C = this.crew(q); if (C.length) { const c = C.find((p) => !p.hand) ?? C[0]; q.x = c.x; q.z = c.z; } q.won = s === f.won; if (q.led && !q.won) { q.battle = 0; camp(G, q); const T = G.villages[q.from], L = Math.hypot(q.x - T.x, q.z - T.z); if (L > 60) q.path = lay(G, q, Math.round(q.x + (T.x - q.x) * Math.min(1, 45 / L)), Math.round(q.z + (T.z - q.z) * Math.min(1, 45 / L))); continue; } if (s === 0 && q.won && !q.hunt) { const p = findPath(G.world, B.x, B.z, q.x, q.z, B.x, B.z, { near: 15, limit: 20000 }) ?? (q.led ? lay(G, q, B.x + 9, B.z + 9) : null); if (p) { q.path = p; q.pi = 0; q.state = 'out'; q.goal = null; q.met = true; q.foe = 0; q.fought = true; continue; } } this.home(q); }
  }
  // The winners reach the streets: some damage, some loot, then home before dark.
  raid(q, A, B, dt) {
    if ((q.hit -= dt) > 0 || q.hits >= 3) { if (q.hits >= 3 && !q.load) { q.load = {}; for (const k of ['food', 'wood', 'stone']) { const n = Math.round(B[k] * 0.16); B[k] -= n; q.load[k] = n; } this.say(A, B, `${A.name} leaves ${B.name} with what it can carry.`, true); B.unrest += 8; } return; }
    q.hit = 2.6; q.hits++; const l = B.buildings.filter((b) => b.done && !b.fire && b.role !== 'farm' && b.role !== 'park' && b.role !== 'green' && b.role !== 'wonder').sort((a, b) => Math.hypot(a.x - q.x, a.z - q.z) - Math.hypot(b.x - q.x, b.z - q.z)), b = l[q.hits - 1]; if (!b) return; const wall = B.count('guard', true) ? 0.6 : 1; this.game.emit({ t: 'fire', k: BLAST[q.eng?.k ?? 0] || 'torch', e: q.eng?.k ?? 0, x: q.x, z: q.z, tx: b.x + b.w / 2, tz: b.z + b.d / 2, wall: 1 }); B.damage(b, Math.round((8 + b.age * 5) * wall)); if (q.arm < 6 && this.rng.next() < 0.3) this.game.ignite({ v: B, b });
  }
  // ---- what the player asks for
  order(k, id) {
    const G = this.game, a = k === 'settle' || k === 'gift' ? G.seat : G.home; if (k === 'rail' || k === 'ship' || k === 'air') { const v = G.seat, o = G.villages[id], e = G.lines.open(k + 's', v, o); return e || (k === 'rail' ? `Work begins on the railway to ${o.name}` : k === 'air' ? `The first flight to ${o.name} is getting ready` : `A ship sets sail for ${o.name}`); } if (k === 'settle') return !this.ready(a) ? (G.villages.length >= TOWNS || this.towns(a.flag).length > 4 ? 'There is no room for another town' : 'You need 26 people, spare food and 60 wood first') : this.settlers(a) ? '' : 'Nobody has found good land yet'; const b = G.villages[id], r = this.of(a, b); if (!b) return ''; if (k === 'war') return r.war ? 'You are already at war' : this.declare(a, b) ? '' : 'There are too few people to fight'; if (this.busy(a, b, 'envoy')) return 'An envoy is already on the road';
    if (k === 'gift') { if (a.food < 60) return 'There is not enough food to give'; a.food -= 40; } this.send('envoy', a, b, { mission: k }); return `An envoy sets out for ${b.name}`;
  }
}
export { ARMS, ENGINES, GOVS, AGES };
