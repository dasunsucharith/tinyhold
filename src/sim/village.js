// One settlement: its people, buildings, stores, inventions and decisions.
import { WORK, HEARTH, YIELD, LINES, snows } from './sky.js';
import { Rng, clamp } from '../core/noise.js';
import { B, SOLID, DECO, OPAQUE, isLog } from '../world/blocks.js';
import { WL, FREE, BLOCKED, RESERVED } from '../world/world.js';
import { HURRY, allot, rest, nights, serve, custom, stolen } from './society.js';
import { AGES, TECHS, TECH, ROLES, HOME_CAP, ROAD, LANES, yearText } from './ages.js';
import { blueprint } from './blueprints.js';
import { findPath } from './path.js';
import { meet, converse } from './talk.js';
import { localDecide } from './minds.js';
import { babies, isBaby } from './babies.js';
import { crownland, reign, marching, celebrate, audience, stopRite } from './royal.js';
import { GOVS, RULES, TEMPERS, ARMS, MOMENTS, FAILS, FIERY } from './history.js';

const HER = 'Ada Mira Elin Suri Nala Tamsin Isla Wren Kavya Odile Runa Zara Fern Leota Amaya Noor Petra Sable Yara Dilini Hana Ines Maeve Oona'.split(' ');
const HIM = 'Bram Oren Tavi Hugo Kiran Aldo Finn Joss Milo Nuwan Rafe Sten Theo Ugo Viggo Amal Corin Dario Emre Idris Kasun Leif Otis Rowan'.split(' ');
const KIN = 'Alder Brook Cobble Dell Ember Fenn Hollow Larch Marsh Oakes Pebble Quill Reed Stone Thorne Vale Wick Yarrow Barley Heath Moss Perch'.split(' ');
export const JOBS = { build: 'Builder', wood: 'Woodcutter', stone: 'Quarry worker', food: 'Farmer', learn: 'Scholar', guard: 'Watch', child: 'Child', serve: 'Town service' };
import { TURF } from './lands.js';
import { tick } from './embody.js';
import { MOST, wanted, nextStudy, obey, share } from './command.js';
import { mingle, open, redo, coming, out, force } from './crowd.js';
import { NATIONS, labelOf } from './nations.js';
import { planTown, built, span, wayAt, tileKey } from './streets.js';
const ROADSET = new Set([...ROAD, ...LANES]);

export class Village {
  constructor(game, o) {
    this.game = game; this.id = o.id; this.name = o.name; this.x = o.x; this.z = o.z; this.cap = o.cap; this.hue = o.hue; this.land = o.land ?? 'temperate'; this.nation = o.nation;
    this.seed = o.seed; this.rng = new Rng(o.seed);
    this.food = 40; this.wood = 34; this.stone = 14; this.age = 0; this.techs = []; this.study = null; this.focus = 'balanced'; this.decree = null; this.whisper = '';
    this.people = []; this.buildings = []; this.roads = []; this.roadQ = []; this.lamps = []; this.nextId = 1; this.scars = {}; this.pit = null;
    this.tAlloc = 0; this.tCouncil = 6; this.tDay = 0; this.lostAt = -99; this.mindBusy = false; this.lastSay = ''; this.beyond = 0; this.fx = null; this.births = 0; this.deaths = 0;
    this.gov = 'elders'; this.lead = 0; this.temper = ''; this.unrest = 8; this.voteAt = 0; this.arms = 0; this.armsGot = 0; this.trial = null; this.rally = null; this.told = [];
    this.flag = o.flag ?? o.id; this.lag = 0; this.lore = []; // whose banner flies here, how far behind its friends it is, and what those friends could teach it
  }
  get w() { return this.game.world; }
  get pop() { return this.people.length; }
  get turf() { return TURF[this.land] ?? B.GRASS; }
  plansOf(b, was = b) { return blueprint(b.role, was.age, was.seed, b.rot, this.land); }
  log(text, big = false) { if (!this.quiet) this.game.log(this, text, big); }

  // ---- founding
  found(n) {
    const g = this.w.groundAt(this.x, this.z); this.y = g;
    for (let z = -5; z <= 5; z++) for (let x = -5; x <= 5; x++) if (Math.hypot(x, z) < 5.4) { this.clearTrees(this.x + x, this.z + z, 0); this.w.setColumn(this.x + x, this.z + z, g); }
    this.plaza();
    for (let i = 0; i < n; i++) { const a = i / n * 6.28; this.addPerson({ x: this.x + Math.cos(a) * 9, z: this.z + Math.sin(a) * 9 + 4, age: 14 + this.rng.next() * 12, sex: i % 2 ? 'm' : 'f' }); }
    for (let i = 0; i + 1 < n; i += 2) { const a = this.people[i], b = this.people[i + 1]; a.partner = b.id; b.partner = a.id; b.kin = a.kin; }
    this.effects();
  }
  plaza() {
    const { x: cx, z: cz, y: g } = this, w = this.w, a = this.age;
    for (let z = -4; z <= 4; z++) for (let x = -4; x <= 4; x++) if (Math.hypot(x, z) < 4.5) {
      w.set(cx + x, g, cz + z, LANES[a]); for (let y = 1; y < 9; y++) w.set(cx + x, g + y, cz + z, 0);
      w.setOcc(cx + x, cz + z, Math.hypot(x, z) < 1.6 ? BLOCKED : RESERVED);
    }
    if (a < 2) { for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) w.set(cx + x, g + 1, cz + z, B.STONE); w.set(cx, g + 1, cz, B.EMBER); for (const [x, z] of [[3, 0], [-3, 0], [0, -3]]) { w.set(cx + x, g + 1, cz + z, B.LOG); w.set(cx + x + (x ? 0 : 1), g + 1, cz + z + (x ? 1 : 0), B.LOG); } } else {
      for (let z = -1; z <= 1; z++) for (let x = -1; x <= 1; x++) w.set(cx + x, g + 1, cz + z, a > 6 ? B.WHITE : B.MARBLE);
      w.set(cx, g + 2, cz, a > 6 ? B.STEEL : B.MARBLE); w.set(cx, g + 3, cz, B.MARBLE); w.set(cx, g + 4, cz, B.GOLD); w.set(cx, g + 5, cz, a > 6 ? B.GLOW : B.GOLD); w.set(cx + 1, g + 2, cz, B.SKY); w.set(cx - 1, g + 2, cz, B.SKY); w.set(cx, g + 2, cz + 1, B.SKY); w.set(cx, g + 2, cz - 1, B.SKY);
    }
  }

  // ---- people
  addPerson(o) {
    const r = this.rng, sex = o.sex ?? (r.chance(0.5) ? 'f' : 'm');
    const N = NATIONS[this.nation], p = { id: this.nextId++, sex, name: r.pick(sex === 'f' ? N?.her ?? HER : N?.him ?? HIM), kin: o.kin ?? r.pick(N?.kin ?? KIN), born: this.game.day - (o.age ?? 0), span: 75 + r.next() * 45, x: o.x, z: o.z, y: 0, dir: 0, job: 'build', partner: 0, home: 0, hp: 1, wait: 0, path: null, pi: 0, task: null, carry: null, hidden: false, moving: false, act: null, skin: N ? r.pick(N.skin) : r.int(0, 5), hair: N ? r.pick(N.hair) : r.int(0, 6), tint: r.int(0, 7), nextKid: this.game.day + 2 + r.next() * 4, thought: '', phase: r.next() * 6 };
    p.y = this.w.groundAt(Math.floor(p.x), Math.floor(p.z)) + 1; this.people.push(p); return p;
  }
  person(id) { return this.people.find((p) => p.id === id); }
  // A name and an age for somebody who left on the road.
  christen(m) { const L = m.sex === 'f' ? HER : HIM; m.name = L[m.id % L.length]; m.kin = KIN[(m.id * 5) % KIN.length]; m.born = this.game.day - 17 - m.id % 19; }
  ageOf(p) { return this.game.day - p.born; }
  isChild(p) { return this.ageOf(p) < 11; }
  building(id) { return this.buildings.find((b) => b.id === id); }
  limit() { return Math.min(this.cap, 28 + this.age * 17); }
  beds() { let n = 0; for (const b of this.buildings) if (b.role === 'home' && b.done) n += HOME_CAP[b.age]; return n; }
  residents(b) { let n = 0; for (const p of this.people) if (p.home === b.id) n++; return n; }
  count(role, done = false) { let n = 0; for (const b of this.buildings) if (b.role === role && !b.raze && (!done || b.done)) n++; return n; }
  findHome(p) {
    const q = this.person(p.partner) ?? this.people.find((o) => o.id !== p.id && o.kin === p.kin && o.home);
    if (q?.home) { const b = this.building(q.home); if (b?.done && this.residents(b) < HOME_CAP[b.age] + 1) { p.home = b.id; return; } }
    let least = null, n = 9; for (const b of this.buildings) if (b.role === 'home' && b.done && !b.fire) { const k = this.residents(b); if (k < HOME_CAP[b.age]) { p.home = b.id; return; } if (k / HOME_CAP[b.age] < n) { n = k / HOME_CAP[b.age]; least = b; } }
    if (least && this.age > 0 && n < 1.5) p.home = least.id; // no room anywhere: the neighbours take them in, on a mattress
  }
  die(p, why) {
    this.people = this.people.filter((o) => o !== p); const q = this.person(p.partner); if (q) q.partner = 0; this.deaths++;
    this.log(`${p.name} ${p.kin} ${why}.`); this.game.emit({ t: 'soul', x: p.x, y: p.y, z: p.z });
  }

  // ---- effects of everything learned
  effects() {
    const fx = { food: 1, wood: 1, stone: 1, build: 1, learn: 1, health: 1, speed: 1, resist: {} };
    for (const k of this.techs) for (const [e, v] of Object.entries(TECH[k].fx)) if (e === 'resist') for (const [d, r] of Object.entries(v)) fx.resist[d] = 1 - (1 - (fx.resist[d] || 0)) * (1 - r); else fx[e] *= v;
    fx.build *= 1 + this.count('craft', true) * 0.15; fx.learn *= 1 + this.count('learn', true) * 0.25; fx.food *= 1 + this.beyond * 0.02; if (this.id === 0) fx.learn *= 1 + 0.15 * (this.game?.works?.done.length ?? 0);
    fx.health *= 1 + this.count('park', true) * 0.1 + this.count('green', true) * 0.15; if (this.count('power', true)) fx.build *= 1.2;
    fx.health *= 1 + this.count('clinic', true) * 0.12; fx.build *= 1 + this.count('hall', true) * 0.05;
    if (this.count('guard', true)) fx.resist.fire = 1 - (1 - (fx.resist.fire || 0)) * 0.7;
    for (const m of [GOVS[this.gov]?.fx, TEMPERS[this.temper]?.law.fx]) for (const k in m) fx[k] *= m[k]; if (this.unrest > 60) fx.build *= 0.85; fx.build *= 1 + this.lag * 0.35; fx.wood *= 1 + this.lag * 0.2; // friends send builders and tools
    this.fx = fx;
  }
  resist(d) { return this.fx.resist[d] || 0; }
  has(k) { return this.techs.includes(k); }
  techCost(t) { const urgent = t.fx.resist && Object.keys(t.fx.resist).some((d) => this.scars[d]); return t.cost * (1.25 + t.age * 0.6) * (urgent ? 0.6 : 1) * (this.lore.includes(t.key) ? 0.55 : 1); }
  openTechs() { return TECHS.filter((t) => t.age === this.age && !this.has(t.key)); }
  progress() {
    const all = TECHS.filter((t) => t.age === this.age), known = all.filter((t) => this.has(t.key)).length, w = this.buildings.find((b) => b.role === 'wonder' && b.wage === this.age);
    return clamp((known + (this.study && TECH[this.study.key] ? this.study.got / this.techCost(TECH[this.study.key]) : 0) + (w ? (w.done ? 1 : 0.4) : 0) + Math.min(1, this.pop / AGES[this.age].pop)) / (all.length + 2), 0, 1);
  }
  year() { return yearText(this.age, this.progress()); }
  learn(n) {
    if (!this.study || this.trial) return;
    this.study.got += n;
    if (this.study.key === 'beyond') { if (this.study.got > 5200 + this.beyond * 900) { this.beyond++; this.study = null; this.log(`Breakthrough ${this.beyond}: the unknown gets a little smaller.`, true); } return; }
    const t = TECH[this.study.key]; if (this.study.got < this.techCost(t)) return;
    if (this.id === 0 && !this.proven) { this.tryOut(t.key); return; } this.proven = false;
    this.techs.push(t.key); this.study = null; this.effects(); this.log(`${this.name} has learned ${t.name.toLowerCase()}. ${t.note}.`, true); this.game.emit({ t: 'tech', v: this.id, name: t.name });
    for (const p of this.people) if (this.rng.chance(0.25)) p.cheer = 4;
  }
  // Nothing works the first time. A new idea is taken outside and tried where everyone can see it.
  tryOut(key) {
    const W = this.w, r = this.rng; let at = null; for (let i = 0; i < 60 && !at; i++) { const a = r.next() * 6.283, d = 9 + i * 0.3, x = Math.round(this.x + Math.cos(a) * d), z = Math.round(this.z + Math.sin(a) * d); let ok = !W.isWater(x, z); for (let j = -2; j <= 2 && ok; j++) for (let k = -2; k <= 2 && ok; k++) if (W.occAt(x + j, z + k) || Math.abs(W.groundAt(x + j, z + k) - W.groundAt(x, z)) > 1) ok = false; if (ok) at = [x, z]; }
    at ??= [this.x + 6, this.z + 2]; const who = this.people.find((p) => p.job === 'learn' && !p.hidden && !p.band) ?? this.people.find((p) => !this.isChild(p) && !p.band); this.trial = { key, x: at[0], z: at[1], y: W.groundAt(at[0], at[1]), t: 0, dur: 11, who: who?.id ?? 0, n: (this.trialN ?? 0) + 1 }; const nm = key.startsWith('arm:') ? ARMS[+key.slice(4)].name : TECH[key].name; this.log(`${who?.name ?? 'Somebody'} is ready to try out ${nm.toLowerCase()}${this.trialN ? ' again' : ''}.`); this.game.emit({ t: 'trial', x: at[0], y: this.trial.y, z: at[1] });
  }
  stepTrial(dt) {
    const T = this.trial; T.t += dt; if (T.t < T.dur) return; const arm = T.key.startsWith('arm:'), good = this.rng.next() < (arm ? 0.75 : 0.56) + (T.n - 1) * 0.28 + this.count('learn', true) * 0.03; this.trial = null; this.game.emit({ t: 'tried', ok: good, key: T.key, x: T.x, y: T.y, z: T.z, hot: arm || FIERY.has(T.key) });
    if (!good) { this.trialN = T.n; const p = this.person(T.who); if (p) p.cheer = 0; if (arm) { this.armsGot = this.armsCost() * 0.85; this.log(`The first ${ARMS[this.arms].name.toLowerCase()} fail their test. Nobody is hurt, except in pride.`); } else { if (this.study) this.study.got = this.techCost(TECH[T.key]) * 0.84; this.log(`${FAILS[T.key] ?? 'It does not work.'} They will try again.`, true); } return; }
    this.trialN = 0; if (arm) this.armed(); else { this.proven = true; this.learn(0.001); }
  }
  // ---- arms: studied quietly by the watch, faster when the neighbours are frightening
  armAge() { return Math.min(this.age, this.arms ? (this.arms - 1) >> 1 : 0); }
  engineAge() { return this.arms > 3 ? Math.min(this.age, (this.arms >> 1) - 1) : 0; }
  armsCost() { const a = ARMS[this.arms]; return a ? a.cost * (1.1 + a.age * 0.5) : 1e9; }
  armed() { const a = ARMS[this.arms++]; this.armsGot = 0; this.log(`${this.name} now has ${a.name.toLowerCase()}. ${a.note}.`, true); this.game.emit({ t: 'arms', v: this.id, name: a.name }); }
  armory(dt) { const a = ARMS[this.arms]; if (!a || a.age > this.age || this.trial?.key.startsWith('arm:')) return; const R = this.game.realm, fear = R.strife === 'peace' ? 0.35 : this.game.villages.some((v) => v !== this && R.of(this, v).war) ? 2 : this.game.villages.some((v) => v !== this && R.of(this, v).met && R.of(this, v).trust < 34) ? 1.4 : 0.8; this.armsGot += dt * 0.0085 * this.pop * this.fx.learn * fear * (GOVS[this.gov].war ? 1.25 : 1); if (this.armsGot < this.armsCost()) return; if (this.id === 0) { if (!this.trial) this.tryOut('arm:' + this.arms); } else this.armed(); }

  // ---- who rules
  title() { const p = this.person(this.lead); return GOVS[this.gov].title[p?.sex === 'f' ? 1 : 0]; }
  leaderName() { const p = this.person(this.lead); return p ? `${this.title()} ${p.name}` : 'The council'; }
  gather(kind, days) { this.rally = { kind, till: this.game.time + days * this.game.DAY }; }
  crowned(p, how) { this.lead = p.id; const K = Object.keys(TEMPERS); this.temper = K[(p.id * 7 + this.seed + this.age) % K.length]; this.voteAt = this.game.day + 6 + this.rng.next() * 4; this.effects(); p.cheer = 6; if (how) this.log(`${how} ${this.leaderName()} ${p.kin} is ${TEMPERS[this.temper].name}, and promises: ${TEMPERS[this.temper].law.name.toLowerCase()}.`, true); }
  heir(old) { const g = this.people.filter((p) => !this.isChild(p) && !p.band && p.id !== old?.id); if (!g.length) return null; const by = (f) => g.slice().sort((a, b) => f(b) - f(a))[0]; if (this.gov === 'elders') return by((p) => this.ageOf(p)); if (GOVS[this.gov].heir && old) return g.filter((p) => p.kin === old.kin).sort((a, b) => this.ageOf(b) - this.ageOf(a))[0] ?? by((p) => (p.id * 13) % 17); return g[Math.floor(this.rng.next() * g.length)]; }
  rule(day) {
    const G = this.game, r = this.rng, gov = GOVS[this.gov], p = this.person(this.lead); if (!p) { const o = this.heir(this.lastLead); if (o) { const same = this.lastLead && this.lastLead.kin === o.kin && gov.heir; this.crowned(o, this.lastLead ? (gov.vote ? 'The people choose again.' : same ? 'The next in line steps forward.' : 'After a long night of talking, someone new.') : 'They need someone to settle arguments.'); if (this.lastLead && gov.heir && !same) this.unrest += 14; } } else this.lastLead = { id: p.id, kin: p.kin };
    // contentment
    const war = G.villages.some((v) => v !== this && G.realm.of(this, v).war), days = this.food / Math.max(1, this.pop), homeless = this.people.filter((q) => !q.home).length / Math.max(1, this.pop); const want = 16 + (days < 2 ? 40 : days < 4 ? 14 : 0) + homeless * 40 + (war ? 14 : 0) + (gov.vote ? -4 : this.age > 4 ? 20 : 8) - Math.min(20, this.count('park', true) * 4 + this.count('green', true) * 7) - (this.count('hall', true) ? 4 : 0) - Math.min(6, this.count('police', true) * 4) - (this.heads?.length ? 2 : 0) - (this.temper === 'kind' ? 6 : 0) + (this.temper === 'bold' ? 9 : 0) + Math.sin(G.day * 0.31 + this.seed) * 16; this.unrest = clamp(this.unrest + (want - this.unrest) * day * 0.22, 0, 100);
    if (this.id !== 0 && r.next() > 0.4) return; const once = (n) => r.next() < 1 - Math.exp(-n * day);
    if (once(0.45)) { const l = MOMENTS[this.age].filter(([t]) => !this.told.includes(t)); if (l.length) { const [t, n] = r.pick(l); this.told.push(t); if (this.told.length > 40) this.told.shift(); this.unrest = clamp(this.unrest + n, 0, 100); this.log(t, true); if (n > 10) this.gather('sign', 0.2); } }
    if (gov.vote && G.day > this.voteAt && G.hour > 9 && G.hour < 15 && !this.rally && p) { this.voteAt = G.day + 7 + r.next() * 4; this.gather('vote', 0.16); const o = this.heir(p); if (o) { const stay = this.unrest < 45 && r.next() < 0.5; if (stay) this.log(`Election day. ${this.leaderName()} keeps the seat.`, true); else { const share = 51 + Math.floor(r.next() * 14); this.crowned(o, `Election day. With ${share} votes in every hundred, the town turns a page.`); } this.unrest = Math.max(0, this.unrest - 10); } }
    if (this.unrest > 50 && !this.rally && once(0.7)) { this.gather('sign', 0.3); this.log(r.pick(['The square fills with people and signs.', 'Work stops. People want to be heard.', `"Enough!" is painted on ${this.leaderName()}'s door.`]), true); }
    if (this.unrest > 64 && G.day > (this.calmTill ?? 0) && once(0.7)) { const opts = RULES[this.age].filter((g) => g !== this.gov); this.gov = opts.length ? r.pick(opts) : this.gov; const o = this.people.filter((q) => !this.isChild(q) && !q.band && q.id !== this.lead); this.unrest = 18; this.calmTill = G.day + 14; this.log(`Revolution in ${this.name}. By morning it is ${/^[AEIOU]/.test(GOVS[this.gov].name) ? 'an' : 'a'} ${GOVS[this.gov].name.toLowerCase()}.`, true); this.game.emit({ t: 'revolt', x: this.x, y: this.y, z: this.z }); if (o.length) this.crowned(r.pick(o), 'A voice from the crowd takes the chair.'); this.gather('parade', 0.25); }
  }
  tryAdvance() {
    if (this.age >= 8 || this.openTechs().length || this.pop < AGES[this.age].pop * this.cap / 150) return;
    if (!this.buildings.some((b) => b.role === 'wonder' && b.wage === this.age && b.done)) return;
    this.age++; this.plaza(); this.roadQ.push(...this.roads); this.study = null; this.effects();
    this.log(`A new era begins. ${this.name} enters the ${AGES[this.age].name}.`, true); this.game.emit({ t: 'age', v: this.id, age: this.age, x: this.x, y: this.y, z: this.z });
    for (const p of this.people) p.cheer = 8;
    this.unrest = Math.min(100, this.unrest + 10); if (!RULES[this.age].includes(this.gov)) { this.gov = this.rng.pick(RULES[this.age]); const p = this.heir(this.lastLead) ?? this.person(this.lead); this.log(`New times, new rule. ${this.name} becomes ${/^[AEIOU]/.test(GOVS[this.gov].name) ? 'an' : 'a'} ${GOVS[this.gov].name.toLowerCase()}.`, true); if (p) this.crowned(p, ''); this.gather('speech', 0.2); }
  }

  // ---- placing buildings
  // A dry spot at the water's edge.
  bank() {
    const W = this.w, r = this.rng; if (!this.shore || this.game.time > this.shore.till) { const at = []; for (let i = 0; i < 260 && at.length < 14; i++) { const a = r.next() * 6.283, d = 8 + r.next() * 40, x = Math.round(this.x + Math.cos(a) * d), z = Math.round(this.z + Math.sin(a) * d); if (W.occAt(x, z) || W.isWater(x, z)) continue; for (const [i1, j1] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (W.isWater(x + i1, z + j1) && W.isWater(x + i1 * 2, z + j1 * 2)) { at.push({ x, z, w: [x + i1 * 2, z + j1 * 2] }); break; } } this.shore = { at, till: this.game.time + 240 }; }
    return this.shore.at.length ? r.pick(this.shore.at) : null;
  }
  // When the woods thin out, whoever fells a tree plants two more.
  replant(old) {
    const W = this.w, r = this.rng; let n = 0; for (const t of W.treesNear(this.x, this.z, 70)) if (t.alive && ++n > 90) return;
    for (let i = 0, put = 0; i < 14 && put < 2; i++) { const x = old.x + r.int(-9, 9), z = old.z + r.int(-9, 9), g = W.groundAt(x, z); if (Math.hypot(x - this.x, z - this.z) < 22 || g <= WL + 1 || W.occAt(x, z)) continue; let near = false; for (const t of W.treesNear(x, z, 3)) near = true; if (near) continue; W.plantTree(x, z, old.type, true, r.int(0, 9)); put++; }
  }
  clearTrees(x, z, r) { for (const t of [...this.w.treesNear(x, z, r)]) if (t.alive) { this.game.fell(t, t.x - x, t.z - z); this.wood += 3; } }
  siteOk(x, z, w, d, max = 4) {
    let lo = 99, hi = 0; const W = this.w;
    for (let j = -1; j <= d; j++) for (let i = -1; i <= w; i++) {
      const g = W.groundAt(x + i, z + j), o = W.occAt(x + i, z + j);
      if (o === RESERVED || g <= WL) return null; if (g < lo) lo = g; if (g > hi) hi = g; if (hi - lo > max) return null;
      if (o === BLOCKED) { const id = W.get(x + i, g + 1, z + j); if (!isLog(id) && id !== B.PLANK) return null; }
      if (ROADSET.has(W.get(x + i, g, z + j)) || W.plot?.has(tileKey(x + i, z + j))) return null;
    }
    return hi - lo;
  }
  findSite(role) {
    const R = ROLES[role], r = this.rng, top = []; let bs = 1e9;
    const reach = 13 + Math.sqrt(this.buildings.length + 1) * 9;
    const big = role === 'wonder' || role === 'court', k = Math.min(5, this.tight?.[role] ?? 0), tries = (big ? 1500 : 420) + k * 700; // every failed search makes the next one bolder
    const row = this.streets?.e.filter((E) => !E.no) ?? [], front = row.length && this.age > 2 && !['farm', 'power', 'wonder', 'court'].includes(role);
    for (let n = 0; n < tries; n++) {
      if (front && n % 2) { // a plot on the street, facing it
        const E = row[Math.floor(r.next() * row.length)], { o, a, b } = span(E, this.streets), plus = r.next() < 0.5, rot = E.ax ? (plus ? 3 : 1) : plus ? 2 : 0, w = rot % 2 ? R.d : R.w, d = rot % 2 ? R.w : R.d, t = Math.round(a + 7 + r.next() * Math.max(0, b - a - 13 - (E.ax ? d : w))), q = plus ? o + 7 : o - 6 - (E.ax ? w : d), x = E.ax ? q : t, z = E.ax ? t : q;
        let s = Math.hypot(x + w / 2 - this.x, z + d / 2 - this.z) - 16; if (s >= bs) continue; const range = this.siteOk(x, z, w, d, n > 260 ? 6 : 4); if (range === null) continue;
        s += range * 3; if (s < bs) { top.push({ s, x, z, rot, w, d }); top.sort((p, q) => p.s - q.s); if (top.length > 7) { top.pop(); bs = top[6].s; } } continue;
      }
      const a = r.next() * 6.283, far = (n > 900 ? 2.1 : n > 260 ? 1.5 : 1) + (n > 400 ? k * 0.45 : 0), dist = 9 + r.next() * reach * far, tx = Math.round(this.x + Math.cos(a) * dist), tz = Math.round(this.z + Math.sin(a) * dist);
      const dx = this.x - tx, dz = this.z - tz, rot = Math.abs(dz) > Math.abs(dx) ? (dz > 0 ? 0 : 2) : (dx > 0 ? 1 : 3);
      const w = rot % 2 ? R.d : R.w, d = rot % 2 ? R.w : R.d, x = tx - (w >> 1), z = tz - (d >> 1);
      let s = role === 'farm' ? Math.abs(dist - 34) * 0.7 : role === 'power' ? Math.abs(dist - 48) : big ? Math.abs(dist - 26) : role === 'home' ? dist : dist * 1.1;
      if (s >= bs) continue; const range = this.siteOk(x, z, w, d, (big ? 4 + Math.floor(Math.min(n, 1500) / 190) : n > 300 ? 6 : 4) + (n > 400 ? k * 3 : 0)); if (range === null) continue;
      s += range * 4; if (s < bs) { top.push({ s, x, z, rot, w, d }); top.sort((p, q) => p.s - q.s); if (top.length > 7) { top.pop(); bs = top[6].s; } }
    }
    // only build where a road can go
    let best = null; for (const c of top) { const at = [[c.w >> 1, c.d], [c.w, c.d >> 1], [c.w >> 1, -1], [-1, c.d >> 1]][c.rot]; c.road = findPath(this.w, this.x, this.z, c.x + at[0], c.z + at[1], this.x, this.z, { road: true, near: 4, limit: 16000 * (1 + k) }); if (!c.road) continue; if (!big) return c;
      const walk = findPath(this.w, this.x, this.z, this.x, this.z, c.x + at[0], c.z + at[1], { near: 1, limit: 60000 }), far = walk ? walk.length : 400 + c.road.length; if (far < 90) return c; if (!best || far < best.far) best = Object.assign(c, { far }); } // a great building goes where people can walk to it, and the shorter the walk the better
    return best;
  }
  costOf(role) { const R = ROLES[role], k = 1 + this.age * 0.55; return { wood: Math.round(R.wood * k), stone: Math.round(R.stone * k) }; }
  start(role, s = this.findSite(role)) {
    if (!s) { (this.noRoom ??= {})[role] = this.game.time + 90; (this.tight ??= {})[role] = (this.tight?.[role] ?? 0) + 1; return null; } if (this.tight) this.tight[role] = 0;
    const c = this.costOf(role); this.wood -= c.wood; this.stone -= c.stone;
    const W = this.w, hs = []; for (let j = 0; j < s.d; j++) for (let i = 0; i < s.w; i++) hs.push(W.groundAt(s.x + i, s.z + j)); hs.sort((a, b) => a - b);
    const y = Math.max(WL + 1, hs[hs.length >> 1]);
    for (const t of [...W.treesNear(s.x + (s.w >> 1), s.z + (s.d >> 1), Math.max(s.w, s.d))]) if (t.alive && t.x >= s.x - 4 && t.z >= s.z - 4 && t.x < s.x + s.w + 4 && t.z < s.z + s.d + 4) { this.game.fell(t, t.x - s.x - s.w / 2, t.z - s.z - s.d / 2); this.wood += 3; }
    for (let j = -1; j <= s.d; j++) for (let i = -1; i <= s.w; i++) { const inn = i >= 0 && j >= 0 && i < s.w && j < s.d, g = W.groundAt(s.x + i, s.z + j); W.setColumn(s.x + i, s.z + j, inn ? y : clamp(g, y - 1, y + 1)); if (inn) W.set(s.x + i, y + 1, s.z + j, 0); }
    const b = { id: this.nextId++, role, age: this.age, wage: role === 'wonder' ? this.age : -1, seed: this.rng.int(1, 9), x: s.x, z: s.z, y, rot: s.rot, w: s.w, d: s.d, done: false, first: true, grow: 0, stage: 0, fire: 0, prev: null, ...(role === 'court' && { ease: 0.3 }) };
    this.buildings.push(b); this.plan(b); this.reserve(b);
    b.moved = this.game.time; this.roadQ.push(...s.road);
    return b;
  }
  // Give up on a site nobody has managed to work on for days.
  abandon(b) {
    const W = this.w; for (const [x, y, z] of this.plansOf(b).blocks) W.set(b.x + x, b.y + 1 + y, b.z + z, y < 0 ? this.turf : 0);
    for (let j = 0; j < b.d; j++) for (let i = 0; i < b.w; i++) W.setOcc(b.x + i, b.z + j, FREE); const c = this.costOf(b.role); this.wood += c.wood; this.stone += c.stone; this.buildings = this.buildings.filter((o) => o !== b);
  }
  reserve(b) {
    const bp = this.plansOf(b), W = this.w;
    for (let j = 0; j < b.d; j++) for (let i = 0; i < b.w; i++) W.setOcc(b.x + i, b.z + j, RESERVED);
    for (const [x, y, z, id] of bp.blocks) if (y >= 0 && y < 3 && SOLID[id] && W.occAt(b.x + x, b.z + z) !== BLOCKED) W.setOcc(b.x + x, b.z + z, BLOCKED);
    if (bp.inner) for (const [i, j] of bp.inner) W.setOcc(b.x + i, b.z + j, BLOCKED); else if (!bp.open && b.role !== 'wonder') for (let j = 1; j < b.d - 1; j++) for (let i = 1; i < b.w - 1; i++) W.setOcc(b.x + i, b.z + j, BLOCKED);
  }
  // Work left = every block that differs from the plan. Used for new builds, repairs and upgrades alike.
  plan(b) {
    if (b.raze) return this.planRaze(b); const W = this.w, bp = this.plansOf(b), ops = [], want = new Set();
    for (const [x, y, z, id] of bp.blocks) { want.add(x + 64 + (z + 64) * 256 + (y + 8) * 65536); if (W.get(b.x + x, b.y + 1 + y, b.z + z) !== id) ops.push([b.x + x, b.y + 1 + y, b.z + z, id]); }
    if (b.prev) for (const [x, y, z] of this.plansOf(b, b.prev).blocks) if (!want.has(x + 64 + (z + 64) * 256 + (y + 8) * 65536)) { const t = y < 0 ? this.turf : 0; if (W.get(b.x + x, b.y + 1 + y, b.z + z) !== t) ops.push([b.x + x, b.y + 1 + y, b.z + z, t]); }
    ops.sort((p, q) => p[1] - q[1]);
    b.ease = b.role === 'court' ? 0.3 : 1; if (b.clear && b.prev) { const same = ops.length, down = []; for (const [x, y, z] of this.plansOf(b, b.prev).blocks) if (y >= 0 && W.get(b.x + x, b.y + 1 + y, b.z + z)) down.push([b.x + x, b.y + 1 + y, b.z + z, 0]); down.reverse(); const up = ops.filter((o) => o[3]); for (const [x, y, z, id] of bp.blocks) if (y >= 0 && W.get(b.x + x, b.y + 1 + y, b.z + z) === id && id) up.push([b.x + x, b.y + 1 + y, b.z + z, id]); up.sort((p, q) => p[1] - q[1]); ops.length = 0; ops.push(...down, ...up); b.ease = Math.min(1, same / Math.max(1, down.length * 0.3 + up.length)); } // the whole job takes no more work than changing the old one would
    b.ops = ops; b.oi = 0; return ops.length;
  }
  // Pulling a building down, from the roof to the ground, so that something better can use the land.
  planRaze(b) { const W = this.w, ops = []; for (const [x, y, z] of this.plansOf(b).blocks) { const t = y < 0 ? this.turf : 0; if (W.get(b.x + x, b.y + 1 + y, b.z + z) !== t) ops.push([b.x + x, b.y + 1 + y, b.z + z, t]); } ops.sort((p, q) => q[1] - p[1]); b.ops = ops; b.oi = 0; return ops.length; }
  raze(b, next) {
    this.setStage(b, 0); b.raze = true; b.done = false; b.first = false; b.repair = false; b.prev = null; b.moved = this.game.time; const c = this.costOf(b.role); this.wood += c.wood * 0.25; this.stone += c.stone * 0.25;
    let room = next?.role === 'home' ? HOME_CAP[next.age] - this.residents(next) : 0; for (const p of this.people) if (p.home === b.id) { p.home = room-- > 0 ? next.id : 0; if (p.hidden) { p.hidden = false; p.task = null; p.path = null; } if (!p.home) this.findHome(p); }
    this.plan(b); if (b.role === 'home' || b.role === 'learn' || b.role === 'trade' || b.role === 'court') this.log(`The old ${labelOf(b.role, b.age, this.land).toLowerCase()} comes down${next === 'asked' ? '' : ' to make room for a street'}.`); this.effects();
  }
  // Do all the work on a building at once.
  hasten(b) { for (let t = 0; t < 4 && !b.done && this.buildings.includes(b); t++) { for (const [x, y, z, id] of b.ops.slice(b.oi)) this.w.set(x, y, z, id); b.oi = b.ops.length; this.complete(b); } }
  renew(b) { const c = this.costOf(b.role); this.wood -= c.wood * 0.5; this.stone -= c.stone * 0.5; this.setStage(b, 0); b.prev = { age: b.age, seed: b.seed }; b.clear = b.role !== 'farm'; b.age = this.age; b.done = false; this.plan(b); this.reserve(b); }
  damage(b, n, how = 'break') {
    // knock n random blocks out of a building, highest first
    const W = this.w, bp = this.plansOf(b), r = this.rng; let k = 0;
    for (let t = 0; t < n * 4 && k < n; t++) {
      const [x, y, z] = bp.blocks[Math.min(bp.blocks.length - 1, Math.floor((1 - r.next() * r.next()) * bp.blocks.length))]; if (y < 0) continue;
      const X = b.x + x, Y = b.y + 1 + y, Z = b.z + z, id = W.get(X, Y, Z); if (!id) continue;
      W.set(X, Y, Z, how === 'fire' && OPAQUE[id] && id !== B.CHAR && r.chance(0.5) ? B.CHAR : 0); this.game.emit({ t: 'debris', x: X, y: Y, z: Z, id, wind: how === 'wind' }); k++;
    }
    if (k) { b.hurt = true; this.lostAt = this.game.day; }
  }
  setStage(b, s) {
    if (b.role !== 'farm' || b.stage === s) return; b.stage = s;
    const id = [0, B.CROP1, B.CROP2, B.CROP3][s]; for (const [x, y, z] of this.plansOf(b).crops) this.w.set(b.x + x, b.y + 1 + y, b.z + z, id);
  }
  layRoad(dt) {
    this.rq = (this.rq || 0) + dt * (6 + this.pop * 0.25);
    while (this.rq >= 1 && this.roadQ.length) {
      this.rq--; const [x, z] = this.roadQ.shift(), mat = LANES[this.age], known = this.roads.some((r) => r[0] === x && r[1] === z);
      const tile = (tx, tz, m) => this.pave(tx, tz, m);
      if (tile(x, z, mat)) {
        if (!known) this.roads.push([x, z]);
        if (this.age >= 2) { tile(x + 1, z, mat); tile(x, z + 1, mat); }
        if (this.age >= 6) { tile(x - 1, z, mat); tile(x, z - 1, mat); }
        if (this.age >= 3 && (x * 7 + z * 13) % 11 === 0) this.lamp(x + (this.age > 5 ? 2 : -1), z + (this.age > 5 ? 2 : -1));
      }
    }
  }
  // One tile of road, or of bridge. Returns false where something already stands.
  pave(x, z, m) {
    const W = this.w; if (W.occAt(x, z) !== FREE) return false; const g = W.groundAt(x, z);
    if (W.isWater(x, z)) { W.set(x, WL, z, B.PLANKD); W.set(x, WL + 1, z, this.age > 5 ? m : B.PLANK); W.setGround(x, z, WL + 1); return true; }
    if (g === WL + 1 && W.get(x, WL - 1, z) === B.WATER) { W.set(x, g, z, this.age > 5 ? m : B.PLANK); return true; }
    W.set(x, g, z, m); if (DECO[W.get(x, g + 1, z)]) W.set(x, g + 1, z, 0); return true;
  }
  lamp(x, z) {
    const W = this.w; if (W.occAt(x, z) !== FREE || W.isWater(x, z) || this.lamps.some((l) => Math.hypot(l[0] - x, l[1] - z) < 8)) return;
    const g = W.groundAt(x, z); if (ROADSET.has(W.get(x, g, z))) return;
    for (let y = 1; y <= 3; y++) W.set(x, g + y, z, B.LAMPPOST); W.set(x, g + 4, z, this.age === 8 ? B.GLOW : B.LAMP); W.setOcc(x, z, BLOCKED); this.lamps.push([x, z, g]);
  }

  // ---- council
  options() {
    const o = [], can = (r) => { const c = this.costOf(r); return this.wood >= c.wood && this.stone >= c.stone; };
    for (const role of Object.keys(ROLES)) {
      const R = ROLES[role]; if (this.noRoom?.[role] > this.game.time || this.age < R.min || (R.tech && !this.has(R.tech))) continue;
      if (role === 'wonder' && (this.buildings.some((b) => b.wage === this.age) || this.openTechs().length > 1)) continue;
      if (this.count(role) >= MOST[role] || (role === 'court' && !crownland(this))) continue;
      const c = this.costOf(role); o.push({ id: role, label: labelOf(role, this.age, this.land), cost: c, afford: can(role), have: this.count(role) });
    }
    const old = this.buildings.filter((b) => b.done && b.twin === undefined && b.age < this.age && b.role !== 'wonder' && !(b.role === 'court' && (b.age > 4 || !crownland(this)))).sort((a, b) => a.age - b.age)[0];
    if (old) { const c = this.costOf(old.role); o.push({ id: 'upgrade', label: `Rebuild a ${AGES[old.age].name} ${old.role} in today's style`, cost: { wood: Math.round(c.wood / 2), stone: Math.round(c.stone / 2) }, afford: this.wood >= c.wood / 2 && this.stone >= c.stone / 2, target: old.id }); }
    o.push({ id: 'wait', label: 'Save resources', cost: { wood: 0, stone: 0 }, afford: true }); return o;
  }
  council() {
    if (this.mindBusy) return; const llm = this.game.askMind && this.id === 0;
    if (!llm || this.game.time - (this.tMind ?? -999) < this.game.mindEvery) return this.apply(localDecide(this), false);
    this.mindBusy = true; this.tMind = this.game.time;
    this.game.askMind(this).then((d) => { this.mindBusy = false; if (this.game.over) return; this.apply(d ?? localDecide(this), !!d); }).catch(() => { this.mindBusy = false; this.apply(localDecide(this), false); });
  }
  apply(d, fromMind) {
    const opt = this.options().find((o) => o.id === d.build && o.afford);
    if (opt && opt.id === 'upgrade') { const b = this.building(opt.target); if (b) this.renew(b); } else if (opt && opt.id !== 'wait') { const b = this.start(opt.id); if (b && opt.id === 'wonder') this.log(`Work begins on the ${labelOf('wonder', this.age, this.land)}.`, true); }
    if (!this.study && this.led && wanted(this)) nextStudy(this); if (!this.study) { const t = this.openTechs().find((q) => q.key === d.study) ?? this.openTechs()[0]; if (t) this.study = { key: t.key, got: 0 }; else if (this.age === 8) this.study = { key: 'beyond', got: 0 }; }
    if (['balanced', 'food', 'wood', 'stone', 'learn', 'build'].includes(d.focus)) this.focus = d.focus;
    if (d.say && d.say !== this.lastSay) { this.lastSay = d.say; if (fromMind) this.log(`Council: "${d.say}"`); }
  }
  allocate() {
    const sent = (p) => (this.led || p.order?.you) && p.order?.job; for (const p of this.people) if (sent(p) && !p.band) p.job = p.order.job; const grown = this.people.filter((p) => !this.isChild(p) && !p.band && !p.dept && !sent(p)), n = grown.length, f = this.decree ?? this.focus, days = this.food / Math.max(1, this.pop), sites = this.buildings.filter((b) => !b.done || b.hurt).length;
    const w = { build: sites ? 0.24 + Math.min(0.2, sites * 0.04) : 0.05, food: days < 3 ? 0.55 : days < 8 ? 0.32 : days < 16 ? 0.18 : days < 30 ? 0.08 : 0.02, wood: this.wood < 30 + this.age * 25 ? 0.24 : this.wood > 260 + this.age * 90 ? 0.04 : 0.14, stone: this.stone < 20 + this.age * 25 ? 0.2 : this.stone > 260 + this.age * 90 ? 0.03 : 0.11, learn: 0.17 + this.count('learn', true) * 0.03, guard: this.count('guard', true) ? 0.03 : 0 };
    const yr = WORK(this.land, this.game.season); for (const k in yr) if (days > 3 || yr[k] > 1) w[k] *= yr[k]; if (this.wood < this.pop * 1.5 && HEARTH(this.land, 3, this.age)) w.wood *= 1.8;
    if (f !== 'balanced' && w[f] !== undefined) w[f] *= 2;
    const own = this.led && this.staff, sum = Object.values(w).reduce((a, b) => a + b, 0), want = own ? share(this, n) : {}; let left = own ? 0 : n;
    if (!own) for (const k in w) { want[k] = Math.floor(n * w[k] / sum); left -= want[k]; }
    for (const k of ['food', 'learn', 'build', 'wood', 'stone', 'food']) if (left > 0) { want[k]++; left--; }
    if (!own) while (left-- > 0) want.food++;
    const free = []; for (const p of grown) if (want[p.job] > 0) want[p.job]--; else free.push(p);
    for (const p of free) for (const k in want) if (want[k] > 0) { want[k]--; p.job = k; p.task = null; break; }
    for (const p of this.people) if (this.isChild(p)) p.job = 'child'; else if (p.job === 'child') p.job = 'food';
  }

  // ---- time
  step(dt) {
    const G = this.game, day = dt / G.DAY;
    this.layRoad(dt); if ((this.tTown = (this.tTown ?? 3) - dt) < 0) { this.tTown = 1; planTown(this); }
    if ((this.tAlloc -= dt) < 0) { this.tAlloc = 5; allot(this); this.allocate(); this.tryAdvance(); const lost = this.buildings.find((b) => !b.done && b.first && !b.fire && G.time - (b.moved ?? G.time) > 4 * G.DAY); if (lost) this.abandon(lost); this.effects(); for (const p of this.people) if (!p.hidden && !p.homing && !this.building(p.home)?.done) { const was = this.building(p.home) ? p.home : 0; p.home = 0; this.findHome(p); p.home ||= was; } const full = this.buildings.find((b) => b.role === 'home' && b.done && this.residents(b) > HOME_CAP[b.age] + 1), free = full && this.buildings.find((b) => b.role === 'home' && b.done && !b.fire && this.residents(b) < HOME_CAP[b.age]), guest = free && this.people.findLast((p) => p.home === full.id && !p.hidden && !p.homing && !p.band); if (guest) guest.home = free.id; }
    if ((this.tCouncil -= dt) < 0) { this.tCouncil = this.led && !this.helper ? 1 : 7; if (this.led && !this.helper) nextStudy(this); else if (this.buildings.filter((b) => !b.done).length < 1 + Math.floor(this.pop / 14)) this.council(); else if (!this.study) this.apply({ build: 'wait', study: localDecide(this).study }, false); }
    if ((this.tDay -= dt) < 0) { this.tDay = G.DAY; this.daily(); }
    for (const p of this.people) this.eat(p, day);
    if (this.trial) this.stepTrial(dt); this.armory(dt); if ((this.tRule = (this.tRule ?? 2) - dt) < 0) { this.tRule = 5; this.rule(5 / G.DAY); } if (this.rally && G.time > this.rally.till) this.rally = null;
    this.learn(dt * 0.012 * this.pop * this.fx.learn * (1 + this.lag * 0.6));
    for (const b of this.buildings) if (b.role === 'farm' && b.done) this.farmStep(b, dt);
    nights(this, dt); reign(this, dt); this.asking = 0; for (const p of [...this.people]) this.stepPerson(p, dt); babies(this, dt); mingle(this, dt);
  }
  farmStep(b) { const s = b.grow <= 0.02 ? 0 : b.grow < 0.35 ? 1 : b.grow < 0.8 ? 2 : 3; if (s !== b.stage && !b.fire) this.setStage(b, s); }
  eat(p, day) {
    const need = (this.isChild(p) ? 0.55 : 1) * day;
    if (this.food > 0) { this.food = Math.max(0, this.food - need); const burn = HEARTH(this.land, this.game.season, this.age) * day; p.chill = burn > 0 && this.wood <= 0; if (burn) this.wood = Math.max(0, this.wood - burn); if (!p.chill) p.hp = Math.min(1, p.hp + day * 0.35 * this.fx.health); else if (p.hp > 0.4) p.hp -= day * 0.08; } else p.hp -= day * 0.3;
    if (this.game.weather.cold > 0.5 && !p.home) p.hp -= day * 0.35 * (1 - this.resist('blizzard'));
    if (p.hp <= 0 && this.pop > 3) this.die(p, this.food <= 0 ? 'was lost to hunger' : 'was lost to the hard times');
  }
  daily() {
    const G = this.game, r = this.rng, beds = this.beds(), free = beds - this.pop, days = this.food / Math.max(1, this.pop);
    for (const p of [...this.people]) if (this.ageOf(p) > p.span * Math.min(1.6, Math.sqrt(this.fx.health)) && this.pop > 5) this.die(p, 'died of old age, well remembered');
    const single = this.people.filter((p) => !p.partner && !this.isChild(p) && this.ageOf(p) < 60);
    for (const p of single) if (!p.partner && r.chance(0.35)) { const q = single.find((o) => o !== p && !o.partner && o.kin !== p.kin && (o.sex !== p.sex || r.chance(0.1))); if (q) { p.partner = q.id; q.partner = p.id; q.kin = p.kin; q.home = p.home = 0; p.cheer = q.cheer = 6; this.log(`${p.name} and ${q.name} are now a family.`); } }
    let room = Math.min(free, this.limit() - this.pop);
    for (const p of [...this.people]) if (room > 0 && days > 2.5 && p.sex === 'f' && p.partner && G.day >= p.nextKid && this.ageOf(p) < 48 && this.person(p.partner)?.sex === 'm') { p.nextKid = G.day + 5 + r.next() * 5; const c = this.addPerson({ x: p.x, z: p.z, age: 0, kin: p.kin }); c.home = p.home; c.hidden = p.hidden; room--; this.births++; this.log(`${c.name} ${c.kin} was born.`); }
    if (room >= 2 && days > 3 && G.day > 2 && r.chance(0.3 + this.count('trade', true) * 0.12)) { const n = Math.min(room, r.int(2, 4)); this.arrive(n); }
    if (this.pop < 4) this.arrive(4);
  }
  arrive(n) {
    const r = this.rng; for (let t = 0; t < 40; t++) { const a = r.next() * 6.283, x = Math.round(this.x + Math.cos(a) * 52), z = Math.round(this.z + Math.sin(a) * 52); if (this.w.groundAt(x, z) <= WL || this.w.occAt(x, z)) continue; if (!findPath(this.w, this.x, this.z, x, z, this.x, this.z, { near: 6 })) continue; const kin = r.pick(KIN); let a0 = null; for (let i = 0; i < n; i++) { const p = this.addPerson({ x: x + (i % 2), z: z + (i >> 1), kin, age: i < 2 ? 13 + r.next() * 14 : 2 + r.next() * 6, sex: i === 0 ? 'f' : i === 1 ? 'm' : undefined }); if (i === 0) a0 = p; if (i === 1) { p.partner = a0.id; a0.partner = p.id; } this.go(p, this.x, this.z, 5); } this.log(`The ${kin} family has arrived from beyond the hills.`); this.game.emit({ t: 'arrive', x, z, p: a0.id, v: this.id }); return; }
  }

  // ---- what each person is doing
  go(p, x, z, near = 1) { // a place counts as out of reach only from about where somebody failed to reach it
    const k = (x >> 2) + ',' + (z >> 2) + ',' + (Math.floor(p.x) >> 4) + ',' + (Math.floor(p.z) >> 4), far = (this.deadEnds ??= new Map()), now = this.game.time; if (far.get(k) > now) return false;
    const path = findPath(this.w, this.x, this.z, Math.floor(p.x), Math.floor(p.z), x, z, { near, limit: 7000 + Math.hypot(p.x - x, p.z - z) * 90 }); if (!path) { if (far.size > 400) far.clear(); far.set(k, now + 90); return false; } if (this.streets) while (path.length > 1 && wayAt(this.w, ...path.at(-1)) % 2) path.pop(); // nobody stops in the road
     p.path = path; p.forced = false; p.pi = Math.min(1, path.length - 1); return true; }
  // A far building site: the way there is worked out once with great patience, and everybody shares it. Each builder joins it at the nearest point.
  trek(p, x, z, b) {
    if (!b || Math.hypot(p.x - x, p.z - z) < 45) return false; const now = this.game.time, all = (this.treks ??= new Map()); let w = all.get(b.id);
    if (!w || w.till < now) { w = { till: now + 60, path: findPath(this.w, this.x, this.z, this.x, this.z, x, z, { near: 1, limit: 60000 }) }; if (!w.path) w.till = now + 15; if (all.size > 20) all.clear(); all.set(b.id, w); }
    if (!w.path) return false; let i = 0, bd = 1e9; for (let k = 0; k < w.path.length; k++) { const d = Math.hypot(w.path[k][0] - p.x, w.path[k][1] - p.z); if (d < bd) { bd = d; i = k; } }
    if (!this.go(p, w.path[i][0], w.path[i][1], 1)) return false; p.path.push(...w.path.slice(i + 1).map((q) => [q[0], q[1]])); return true;
  }
  // Home for the night, however far. Whoever cannot find a way at first waits a little, then takes the least bad way, through trees and shallows if need be.
  homeward(p, x, z) {
    const now = this.game.time; if (p.lost > now) return false; const px = Math.floor(p.x), pz = Math.floor(p.z); let path = findPath(this.w, this.x, this.z, px, pz, x, z, { near: 1, limit: 45000 });
    if (!path) { p.lost = now + 6 + (p.id % 5); if ((p.astray = (p.astray ?? 0) + 1) < 3) return false; path = force(this, p, x, z); if (!path) return false; p.forced = true; } else p.forced = false;
    p.astray = 0; p.path = path; p.pi = Math.min(1, path.length - 1); return true;
  }
  stepPerson(p, dt) {
    if (p.band || isBaby(this, p)) return;
    const G = this.game, hour = G.sunHour, W = this.w, air = G.weather;
    if (p.cheer > 0) p.cheer -= dt; if (p.hand) return tick(this, p, dt); if (this.march && marching(this, p, dt)) return;
    const danger = G.danger(this), feast = G.feast && !danger && this.food > this.pop * 2, bed = rest(this, p, hour), called = this.fires > 0 && !this.isChild(p) && (p.dept === 'fire' || p.id % 3 === 0), night = (feast && p.shift !== 'night') || (this.march && !danger && !p.hidden && !this.isChild(p) && (this.march.by.has(p.id) || p.id % 3)) || called || this.crime?.who === p.id ? false : bed.home, soaked = air.rain > 0.42 && !feast && (this.isChild(p) || this.ageOf(p) > 60), seek = night || danger || (soaked && !!p.home);
    if (p.hidden) { if (!seek && !this.building(p.home)?.fire) { p.hidden = false; p.asleep = false; p.path = null; p.task = !called && !danger && (hour < 9 || p.shift === 'night') && p.id % 3 ? { k: 'idle', t: 1.7, act: 'yawn' } : null; p.thought = p.task ? 'Good morning' : p.thought; p.wait = 0; } else { p.asleep = night && bed.sleep; if (p.asleep) p.thought = ''; return; } }
    p.moving = false; p.act = null; p.in = 0; p.asleep = false;
    if (p.path) {
      const sp = 4.6 * (0.94 + (p.id * 7 % 9) * 0.015) * (p.task?.k === 'chat' && !danger ? 0.72 : 1) * this.fx.speed ** 0.5 * (danger || this.fires || this.crime?.who === p.id || (this.crime && p.dept === 'police' && p.duty) ? 1.5 : p.homing ? HURRY : 1) * (this.isChild(p) ? 1.05 : 1) * (1 - air.cold * 0.3) * (1 - air.snow * 0.08 - air.wet * 0.05) * dt;
      p.moving = true; let left = sp; // far villages take longer steps, so one step may pass several corners
      while (p.path && left > 0) { const [tx, tz] = p.path[p.pi]; if (!open(this, p, tx, tz)) { redo(this, p); if (p.path && !open(this, p, ...p.path[p.pi])) p.path = null; continue; } if (coming(this, p, tx, tz)) { p.moving = false; p.look = (p.look ?? 0) + dt; if (p.look < 6) break; } else p.look = 0; const dx = tx + 0.5 - p.x, dz = tz + 0.5 - p.z, d = Math.hypot(dx, dz); if (d > 0.001) p.dir = Math.atan2(dx, dz); if (p.bump > 0 && d < 0.95 && p.pi < p.path.length - 1 && W.occAt(Math.floor(p.x), Math.floor(p.z)) !== BLOCKED) { p.pi++; continue; } if (d <= left) { left -= d; p.x = tx + 0.5; p.z = tz + 0.5; if (++p.pi >= p.path.length) p.path = null; } else { p.x += dx / d * left; p.z += dz / d * left; left = 0; } }
      const gy = W.groundAt(Math.floor(p.x), Math.floor(p.z)) + 1; p.y += clamp(gy - p.y, -8 * dt, 8 * dt); if (Math.abs(gy - p.y) > 4) p.y = gy;
      if (seek && !p.homing && !p.near) { p.path = null; p.task = null; }
      return;
    }
    p.y = W.groundAt(Math.floor(p.x), Math.floor(p.z)) + 1;
    if (this.streets && wayAt(W, Math.floor(p.x), Math.floor(p.z)) % 2) { const x = Math.floor(p.x), z = Math.floor(p.z); let at = null, bd = 99; for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) { const d = Math.hypot(i, j); if (d < bd && wayAt(W, x + i, z + j) % 2 === 0 && W.occAt(x + i, z + j) !== BLOCKED && !W.isWater(x + i, z + j)) { bd = d; at = [x + i, z + j]; } } if (at) { p.path = [at]; p.pi = 0; return; } }
    if (!p.homing && !p.in && p.task?.seat === undefined && !(p.wait > 0 && p.task?.in)) { const at = out(this, p); if (at) { p.path = [at]; p.pi = 0; return; } }
    if (seek) {
      const b = this.building(p.home); p.thought = danger ? 'Get inside!' : soaked && !night ? 'In before we are soaked!' : 'Heading home';
      if (b && b.done && !b.fire) { if (p.homing) { p.homing = false; p.hidden = true; return; } const bp = this.plansOf(b); p.task = null; if (this.homeward(p, b.x + bp.door[0], b.z + bp.door[1])) p.homing = true; else p.act = 'rest'; return; }
      if (!p.near) { const a = p.id * 2.4, d = 3.8 + (p.id % 3) * 1.9; p.near = true; if (this.go(p, Math.round(this.x + Math.cos(a) * d), Math.round(this.z + Math.sin(a) * d), 0) || this.go(p, this.x + (p.id % 5) - 2, this.z + 3, 2)) return; } p.dir = Math.atan2(this.x + 0.5 - p.x, this.z + 0.5 - p.z); p.asleep = !danger && night && bed.sleep; p.act = p.asleep ? 'sleep' : 'rest'; p.thought = p.asleep ? '' : 'Under the stars tonight'; return; // no roof yet: a blanket by the fire
    }
    p.homing = false; p.near = false;
    if (p.wait > 0) return this.work(p, dt);
    if (p.task) { this.arriveAt(p); return; }
    if (++this.asking > 8) return; // a few at a time: finding the way is hard work, and a whole town wakes at once
    if (!this.choose(p, hour)) { p.wait = 1 + this.rng.next() * 2; p.task = { k: 'idle' }; }
  }
  // An hour in the park: a bench, a walk round the flower beds, a picnic; swings and the slide for the children.
  toPark(p, kid, set) {
    const r = this.rng, W = this.w, L = this.buildings.filter((b) => (b.role === 'green' || b.role === 'park') && b.done && !b.fire); if (!L.length) return false; const big = L.filter((b) => b.role === 'green'), b = big.length && r.chance(0.8) ? r.pick(big) : r.pick(L), bp = this.plansOf(b);
    const free = (bp.props ?? []).map((q, i) => ({ ...q, key: b.id * 64 + i })).filter((q) => (kid ? q.k === 'swing' || q.k === 'slide' || q.k === 'bench' : q.k === 'bench') && !this.people.some((o) => o.task?.seat === q.key)), toy = kid ? free.filter((q) => q.k !== 'bench') : [], q = toy.length ? r.pick(toy) : free.length && r.chance(0.55) ? r.pick(free) : null;
    if (q) { p.thought = q.k === 'swing' ? r.pick(['Higher!', 'Push me!']) : q.k === 'slide' ? r.pick(['Again! Again!', 'My turn']) : r.pick(['Just five minutes', 'Listen to those birds', 'Best seat in town', 'The ducks look well']); const f = [[0, 9], [9, 0], [0, -9], [-9, 0]][q.d]; return set({ k: 'park', t: (kid ? 7 : 9) + r.next() * 8, act: q.k, seat: q.key, face: [b.x + q.x + f[0], b.z + q.z + f[1]] }, b.x + q.x, b.z + q.z, 0); }
    for (let i = 0; i < 8; i++) { const x = b.x + r.int(1, b.w - 2), z = b.z + r.int(1, b.d - 2); if (W.occAt(x, z) === BLOCKED) continue; const lawn = W.get(x, W.groundAt(x, z), z) === B.GRASS, rest = lawn && r.chance(0.6); p.thought = kid ? 'Race you to the pond' : rest ? r.pick(['Pass the bread', 'What a day for a picnic']) : r.pick(['Smell those roses', 'Once more around the pond', 'A breath of air']); return set({ k: rest ? 'picnic' : 'park', t: rest ? 8 + r.next() * 8 : 1.5 + r.next() * 2, act: rest ? 'rest' : kid ? 'cheer' : 'think' }, x, z, 0); }
    return false;
  }
  room() { return 260 + this.pop * 14 + this.count('store', true) * 500 + this.age * 260; }
  // One tick of whatever is being done on the spot.
  work(p, dt) { p.wait -= dt; p.act = p.task?.act ?? null; if (p.task?.in) { const b = this.building(p.task.in); if (b?.done && !b.fire) p.in = b.id; } if (p.task?.face) p.dir = Math.atan2(p.task.face[0] + 0.5 - p.x, p.task.face[1] + 0.5 - p.z); if (p.task?.k === 'build') this.doBuild(p, dt); else if (p.task?.talk) converse(this, p); if (p.wait <= 0) this.finish(p); }
  drop(p) { const c = p.carry; if (!c) return; this[c.k] = Math.max(this[c.k], Math.min(this[c.k] + c.n, this.room())); p.carry = null; }
  choose(p, hour) {
    const r = this.rng, W = this.w, set = (t, x, z, near) => { if (!(t.k === 'build' && this.trek(p, x, z, this.building(t.b))) && !this.go(p, x, z, near)) return false; p.task = t; return true; };
    if (p.carry) { const s = this.buildings.find((b) => b.role === 'store' && b.done); let x = this.x, z = this.z, n = 4; if (s) { const d = this.plansOf(s).door; x = s.x + d[0]; z = s.z + d[1]; n = 1; } p.thought = `Carrying ${p.carry.k} home`; if (set({ k: 'drop', t: 0.6 }, x, z, n)) return true; this.drop(p); }
    if (this.game.fires.length && !this.isChild(p)) { const f = this.game.fires.find((q) => q.v === this.id); if (f && set({ k: 'douse', t: 1.2, act: 'pour', fire: f, face: [f.x, f.z] }, f.x, f.z, f.b ? 6 : 3)) { if (p.dept === 'fire' && this.age > 4) p.task.act = 'hose'; p.thought = p.dept === 'fire' ? 'Stand back! We have it' : 'Water! Bring water!'; return true; } }
    const G = this.game, air = G.weather, kid = this.isChild(p), duty = p.order && (this.led || p.order.you) && !kid && (hour < 19.5 || p.order.k === 'follow'); if (duty && obey(this, p, set)) return true;
    const go = (b, t, thought, k = 'idle') => { if (!b?.done || b.fire || !this.plansOf(b).room) return false; const d = this.plansOf(b).door; if (!set({ k, t, act: 'think', in: b.id }, b.x + d[0], b.z + d[1], 1)) return false; p.thought = thought; return true; }, at = (role) => { const L = this.buildings.filter((b) => b.role === role && b.done && !b.fire); return L.length ? L[p.id % L.length] : null; };
    if (this.rite && (!duty || !p.order) && celebrate(this, p, hour, set)) return true; if (!kid && !duty && audience(this, p, hour, go)) return true;
    if (!kid && (!duty || !p.order) && !(G.feast && p.id % 3) && serve(this, p, hour, set, go, at)) return true;
    if ((!duty || !p.order) && !G.feast && !this.rally && custom(this, p, hour, set)) return true;
    if (!duty || !p.order) {
    if (G.feast && this.food > this.pop * 2 && p.id % 6) { // everyone gathers in a ring
      const n = p.id * 2.4, d = 4 + (p.id % 4) * 1.7, x = Math.round(this.x + Math.cos(n) * d), z = Math.round(this.z + Math.sin(n) * d); p.thought = r.pick([`Happy ${G.feast.name}!`, 'Dance with me', 'Eat, eat!', 'Sing it again']);
      if (W.occAt(x, z) !== BLOCKED && set({ k: 'feast', t: 3 + r.next() * 3, act: r.chance(0.6) ? 'dance' : r.chance(0.5) ? 'cheer' : 'talk', face: [this.x, this.z] }, x, z, 1)) return true;
    }
    if (this.trial && !kid && (p.id === this.trial.who || (p.id % 9 === 0 && hour < 19))) { const T = this.trial, me = p.id === T.who, a = p.id * 2.4, x = me ? T.x + 2 : Math.round(T.x + Math.cos(a) * 4.5), z = me ? T.z + 1 : Math.round(T.z + Math.sin(a) * 4.5); p.thought = me ? r.pick(['This time...', 'Stand back, please', 'I checked it twice']) : r.pick(['Will it work?', 'I am standing behind you', 'Is it meant to smoke?']); if (W.occAt(x, z) !== BLOCKED && set({ k: 'watch', t: 2.5, act: me ? 'hammer' : 'talk', face: [T.x, T.z] }, x, z, 1)) return true; }
    if (this.rally && !kid && p.id % 4 && hour < 20) { // the whole town comes to the square
      const K = this.rally.kind, me = p.id === this.lead, n = p.id * 2.4, d = me ? 3 : 5 + (p.id % 4) * 1.6, x = Math.round(this.x + (me ? 0 : Math.cos(n) * d)), z = Math.round(this.z + (me ? 3 : Math.sin(n) * d)); p.thought = K === 'sign' ? r.pick(['We want to be heard!', 'Fair is fair', 'Bread first!']) : K === 'vote' ? r.pick(['One person, one vote', 'I am not telling you', 'They all promise bridges']) : K === 'parade' ? r.pick(['They are home!', 'Peace at last', 'Wave! Wave!']) : r.pick(['What did they say?', 'Louder at the front!']);
      if (W.occAt(x, z) !== BLOCKED && set({ k: 'rally', t: 3 + r.next() * 3, act: me ? 'speech' : K === 'sign' ? (p.id % 3 ? 'sign' : 'cheer') : K === 'vote' ? 'vote' : K === 'parade' ? (r.chance(0.6) ? 'cheer' : 'dance') : 'talk', face: me ? [this.x, this.z + 9] : [this.x, this.z] }, x, z, 1)) return true;
    }
    if (air.rain < 0.25 && air.cold < 0.3 && hour < 20 && r.chance(kid ? 0.34 : hour > 16.5 ? 0.3 : hour > 11.5 && hour < 14 ? 0.16 : 0.05) && this.toPark(p, kid, set)) return true;
    if (kid && r.chance(0.55)) { // children play with whatever the season brings
      const a = r.next() * 6.283, d = 6 + r.next() * 9, x = Math.round(this.x + Math.cos(a) * d), z = Math.round(this.z + Math.sin(a) * d), open = !W.occAt(x, z) && !W.isWater(x, z);
      if (air.snow > 0.55) { const m = G.snowmen.find((o) => o.v === this.id && o.n < 1); if (m && set({ k: 'snowman', t: 4, act: 'pack', at: m, face: [m.x, m.z] }, m.x, m.z, 1)) { p.thought = 'He needs a nose'; return true; } if (open && r.chance(0.5) && G.snowmen.length < 9 && !G.snowmen.some((o) => Math.hypot(o.x - x, o.z - z) < 4) && set({ k: 'snowman', t: 4, act: 'pack', fresh: 1, face: [x, z] }, x, z, 1)) { p.thought = 'Let us make a snowman'; return true; } if (open && set({ k: 'idle', t: 3, act: 'throw', face: [this.x, this.z] }, x, z, 1)) { p.thought = 'Got you!'; return true; } }
      else if (air.wind > 0.4 && air.rain < 0.1 && open && this.age > 0 && set({ k: 'idle', t: 7, act: 'kite' }, x, z, 1)) { p.thought = 'Higher! Higher!'; return true; }
      else if (G.season === 1 && air.rain < 0.1 && r.chance(0.6)) { const s = this.bank(); if (s && set({ k: 'splash', t: 4, act: 'cheer', face: s.w }, s.x, s.z, 0)) { p.thought = 'Last one in!'; return true; } }
      else if (G.season === 2 && open && snows(this.land) && set({ k: 'leaves', t: 3, act: 'cheer' }, x, z, 1)) { p.thought = 'Leaves!'; return true; }
    }
    if (!kid && air.heat > 0.2 && hour > 11.5 && hour < 15 && p.id % 3) { let q = null, bd = 1e9; for (const t of W.treesNear(this.x, this.z, 24)) if (t.alive && !t.sapling) { const e = Math.hypot(t.x - p.x, t.z - p.z) + ((t.x * 7 + t.z * 3 + p.id * 5) % 11); if (e < bd) { bd = e; q = t; } } if (q && set({ k: 'idle', t: 4, act: 'rest', face: [q.x - 9, q.z] }, q.x, q.z, 1)) { p.thought = 'Just until it cools down'; return true; } }
    if (hour > 18.4 || (this.isChild(p) && r.chance(0.7)) || r.chance(0.05)) {
      if (!(this.age < 3 && air.cold > 0.15) && r.chance(kid ? 0.5 : 0.85) && meet(this, p, kid, set)) return true;
      const a = r.next() * 6.283, d = 2.5 + r.next() * (this.isChild(p) ? 9 : 3), x = Math.round(this.x + Math.cos(a) * d), z = Math.round(this.z + Math.sin(a) * d); p.thought = this.isChild(p) ? r.pick(['Catch me!', 'I found a beetle', 'When I grow up...']) : r.pick(['Good evening', 'Did you hear the news?', 'My feet hurt', ...LINES(this.game, this.land), ...LINES(this.game, this.land)]); if (p.chill) p.thought = 'We are out of firewood';
      if (W.occAt(x, z) !== BLOCKED && set({ k: 'chat', t: 2 + r.next() * 5, act: !kid && this.age < 3 && air.cold > 0.15 ? 'warm' : r.chance(0.3) ? 'cheer' : 'talk', face: [this.x, this.z] }, x, z, 0)) return true;
    }
    }
    // work and rest under a roof: a bite at home at noon, a turn at the bench, the counter or the watch room
    if (!p.order && this.age > 0 && hour > 11.8 && hour < 13.4 && r.chance(0.16) && go(this.building(p.home), 9 + r.next() * 6, r.pick(['Home for a bite', 'Something smells good', 'Put the pot on']))) return true;
    if (!kid && !p.order && r.chance(0.07) && go(at(['store', 'trade', 'craft', 'power'][p.id % 4]), 12 + r.next() * 8, ['Counting the stores', 'Who is next?', 'It only needs sanding', 'Keep the pressure up'][p.id % 4])) return true;
    switch (p.job) {
      case 'build': {
        const hurt = this.buildings.find((b) => b.hurt && !b.fire && b.done); if (hurt) { hurt.hurt = false; if (this.plan(hurt)) { hurt.done = false; hurt.repair = true; } }
        const sites = this.buildings.filter((b) => !b.done && !b.fire); if (!sites.length) { if (r.chance(0.35) && go(at('craft'), 12 + r.next() * 6, 'Better tools make better walls')) return true; break; } const b = sites[p.id % sites.length];
        for (let i = 0; i < 6; i++) { const side = r.int(0, 3), x = side === 0 ? b.x - 1 : side === 1 ? b.x + b.w : b.x + r.int(0, b.w - 1), z = side === 2 ? b.z - 1 : side === 3 ? b.z + b.d : b.z + r.int(0, b.d - 1); if (W.occAt(x, z) === BLOCKED) continue; if (set({ k: 'build', t: 7, act: 'hammer', b: b.id, face: [b.x + (b.w >> 1), b.z + (b.d >> 1)] }, x, z, 1)) { p.thought = b.raze || b.clear ? r.pick(['Down it comes', 'Mind the dust', 'Something better goes here']) : b.repair ? 'We rebuild' : `Building the ${ROLES[b.role].label[b.age].toLowerCase()}`; return true; } } break;
      }
      case 'wood': {
        let best = null, bd = 1e9; for (const t of W.treesNear(this.x, this.z, 70)) { if (!t.alive || t.sapling || (t.by && t.by > this.game.time)) continue; const d = Math.hypot(t.x - p.x, t.z - p.z) * 0.6 + Math.hypot(t.x - this.x, t.z - this.z); if (d < bd) { bd = d; best = t; } }
        if (!best) { const a = r.next() * 6.283, d = 16 + r.next() * 26; p.thought = 'No trees left. Branches, then'; if (set({ k: 'sticks', t: 4, act: 'dig' }, Math.round(this.x + Math.cos(a) * d), Math.round(this.z + Math.sin(a) * d), 2)) return true; break; } best.by = this.game.time + 30; if (set({ k: 'chop', t: 4.5 / Math.sqrt(this.fx.wood), act: 'chop', tree: [best.x, best.z], face: [best.x, best.z] }, best.x, best.z, 1)) { p.thought = 'This one will do'; return true; } break;
      }
      case 'stone': { const c = this.pitCell(); if (c && set({ k: 'dig', t: 5 / Math.sqrt(this.fx.stone), act: 'mine', cell: c, face: c }, c[0], c[1], 1)) { p.thought = 'Solid stone down here'; return true; } break; }
      case 'learn': {
        const inn = at('learn'); if (inn && r.chance(0.75) && go(inn, 11, this.study ? `What if... ${TECH[this.study.key]?.name.toLowerCase() ?? 'the stars'}?` : 'Quiet, please', 'learn')) { p.task.n = 1.9; return true; }
        const b = this.buildings.filter((q) => q.role === 'learn' && q.done); let x = this.x + r.int(-4, 4), z = this.z + r.int(-4, 4), n = 0; if (b.length) { const q = r.pick(b), d = this.plansOf(q).door; x = q.x + d[0] + r.int(-2, 2); z = q.z + d[1]; n = 1; }
        if (W.occAt(x, z) === BLOCKED) return false; p.thought = this.study ? `What if... ${TECH[this.study.key]?.name.toLowerCase() ?? 'the stars'}?` : 'Watching the stars'; return set({ k: 'learn', t: 5, act: 'think' }, x, z, n);
      }
      case 'guard': { if (r.chance(0.3) && go(at('guard'), 10 + r.next() * 8, 'A minute out of the wind')) return true; const a = r.next() * 6.283, d = 12 + r.next() * 20; p.thought = 'All quiet'; return set({ k: 'idle', t: 2 }, Math.round(this.x + Math.cos(a) * d), Math.round(this.z + Math.sin(a) * d), 2); }
    }
    // food is everyone's fallback
    const farms = this.buildings.filter((b) => b.role === 'farm' && b.done && !b.fire && (YIELD[this.land][this.game.season] > 0.3 || b.age >= 7 || b.grow >= 1));
    if (farms.length && r.chance(0.9)) { const b = (duty && farms.find((q) => q.id === p.order?.b)) || farms[(p.id + r.int(0, 1)) % farms.length], cs = this.plansOf(b).crops, c = r.pick(cs); p.thought = b.grow > 0.8 ? 'Harvest time' : 'Tending the rows'; if (set({ k: 'tend', t: 3, act: b.grow >= 1 ? 'reap' : b.grow < 0.12 ? 'sow' : r.chance(0.5) ? 'hoe' : 'water', b: b.id }, b.x + c[0], b.z + c[2], 1)) return true; }
    if (this.age < 6 && r.chance(farms.length ? 0.35 : 0.6)) { const s = this.bank(); if (s && set({ k: 'fish', t: 5, act: 'fish', face: s.w }, s.x, s.z, 0)) { p.thought = air.snow > 0.45 ? 'Fishing through the ice' : r.pick(['Quiet, they are biting', 'A big one this time']); return true; } }
    for (let i = 0; i < 5; i++) { const a = r.next() * 6.283, d = 14 + r.next() * 26, x = Math.round(this.x + Math.cos(a) * d), z = Math.round(this.z + Math.sin(a) * d); if (W.occAt(x, z) || W.isWater(x, z)) continue; p.thought = 'Berries, mushrooms, anything'; if (set({ k: 'forage', t: 3.5, act: 'dig' }, x, z, 1)) return true; }
    return false;
  }
  arriveAt(p) { const t = p.task; if (t.k === 'idle' && !t.t) { p.task = null; return; } p.wait = t.t ?? 1; }
  doBuild(p, dt) {
    const b = this.building(p.task.b); if (!b || b.done || b.fire) { p.wait = 0; return; }
    b.moved = this.game.time; b.acc = (b.acc || 0) + dt * 2.3 * this.fx.build * (1 + this.age * 0.12) * (b.repair ? 1.6 : 1);
    while (b.acc >= 1) { const op = b.ops[b.oi++]; b.acc -= (op && !op[3] ? 0.3 : 1) * (b.raze ? 0.4 : b.ease ?? 1); if (op?.[3]) b.clear = false; if (!op) { this.complete(b); p.wait = 0; return; } const [x, y, z, id] = op, was = this.w.get(x, y, z); this.w.set(x, y, z, id); if (b.oi % 3 === 0) this.game.emit({ t: 'place', x, y, z, id: id || was }); }
  }
  complete(b) {
    b.clear = false; if (b.raze) { if (this.plan(b) && (b.tries = (b.tries || 0) + 1) < 3) return; for (let j = 0; j < b.d; j++) for (let i = 0; i < b.w; i++) this.w.setOcc(b.x + i, b.z + j, FREE); this.buildings = this.buildings.filter((o) => o !== b); return; }
    if (this.plan(b)) { if ((b.tries = (b.tries || 0) + 1) < 3) return; } b.tries = 0; b.done = true; b.prev = null; const wasRepair = b.repair; b.repair = false; this.effects();
    const label = labelOf(b.role, b.age, this.land).toLowerCase(); this.game.emit({ t: 'done', x: b.x + b.w / 2, y: b.y + 5, z: b.z + b.d / 2, role: b.role, v: this.id });
    if (b.role === 'wonder' && b.first) { this.log(`The ${labelOf('wonder', b.wage, this.land)} ${b.wage ? 'stands' : 'stand'} complete.`, true); for (const p of this.people) p.cheer = 8; } else if (b.first && (b.role !== 'home' || this.count('home') <= 2)) this.log(`The people finished a ${label}.`); else if (wasRepair) this.log(`The ${label} stands again.`);
    b.first = false;
  }
  pitCell() {
    const W = this.w;
    if (!this.pit) { for (let t = 0; t < 80; t++) { const a = this.rng.next() * 6.283, d = 34 + t * 0.4, x = Math.round(this.x + Math.cos(a) * d), z = Math.round(this.z + Math.sin(a) * d); if (this.siteOk(x - 7, z - 7, 15, 15) === null || !findPath(W, this.x, this.z, this.x + 3, this.z, x, z, { near: 7 })) continue; for (const q of [...W.treesNear(x, z, 9)]) W.fellTree(q); for (let j = -7; j <= 7; j++) for (let i = -7; i <= 7; i++) if (Math.hypot(i, j) < 7.4) W.setOcc(x + i, z + j, RESERVED); const cells = []; for (let l = 0; l < 6; l++) for (let j = -7; j <= 7; j++) for (let i = -7; i <= 7; i++) if (Math.hypot(i, j) < 7 - l * 1.05) cells.push([x + i, z + j, l]); this.pit = { x, z, y: W.groundAt(x, z), cells, i: 0 }; break; } if (!this.pit) { const o = this.oldPit; if (!o) return null; const c = this.rng.pick(o.cells); return [c[0], c[1], -1]; } }
    const P = this.pit; if (P.i >= P.cells.length) { this.oldPit = P; this.pit = null; return this.pitCell(); } return P.cells[P.i++];
  }
  finish(p) {
    const t = p.task, r = this.rng, G = this.game, W = this.w; p.task = null; if (!t) return;
    switch (t.k) {
      case 'drop': this.drop(p); break;
      case 'chop': { let tr = null; for (const q of W.treesNear(t.tree[0], t.tree[1], 0)) tr = q; if (tr?.alive) { G.fell(tr, tr.x + 0.5 - p.x, tr.z + 0.5 - p.z); p.carry = { k: 'wood', n: 7 * this.fx.wood }; this.replant(tr); } break; }
      case 'dig': { const [x, z, l] = t.cell; if (l < 0) { G.emit({ t: 'dust', x, y: W.groundAt(x, z) + 1, z }); p.carry = { k: 'stone', n: 5 * this.fx.stone }; break; } const y = (this.pit?.y ?? W.groundAt(x, z)) - l - 1; if (this.pit && W.groundAt(x, z) > y) W.setColumn(x, z, y, l < 1 ? B.DIRT : (x * 3 + z * 5) % 7 === 0 ? B.GRAVEL : B.STONE, true); G.emit({ t: 'dust', x, y: y + 1, z }); p.carry = { k: 'stone', n: 5 * this.fx.stone }; break; }
      case 'tend': { const b = this.building(t.b); if (!b) break; if (b.grow >= 1) { b.grow = 0; p.carry = { k: 'food', n: 40 * this.fx.food }; } else b.grow += 0.05 * G.growth(this, b); break; }
      case 'sticks': p.carry = { k: 'wood', n: 3 * this.fx.wood }; break;
      case 'forage': p.carry = { k: 'food', n: snows(this.land) && G.season === 3 ? 2.6 : 5 }; break;
      case 'fish': p.carry = { k: 'food', n: G.weather.rain > 0.1 ? 5.5 : 4.2 }; G.emit({ t: 'splash', x: t.face[0], y: WL + 0.8, z: t.face[1], small: 1 }); break;
      case 'splash': G.emit({ t: 'splash', x: t.face[0], y: WL + 0.8, z: t.face[1] }); p.cheer = 2; break;
      case 'leaves': G.emit({ t: 'leaves', x: p.x, y: p.y, z: p.z }); break;
      case 'snowman': { let m = t.at; if (t.fresh) { m = { x: t.face[0], z: t.face[1], v: this.id, n: 0 }; G.snowmen.push(m); } m.n = Math.min(1, m.n + 0.34); if (m.n === 1) p.cheer = 4; break; }
      case 'learn': this.learn(1.15 * (t.n ?? 1) * this.fx.learn); break;
      case 'heal': { const q = this.person(t.who); if (q) { q.hp = Math.min(1, q.hp + 0.3); q.cheer = Math.max(q.cheer ?? 0, 1.5); } break; }
      case 'idle': if (t.act === 'heed' || t.act === 'story') this.learn(0.9 * this.fx.learn); break; /* what is told by the fire is not forgotten */
      case 'steal': stolen(this); break;
      case 'douse': if (t.fire) { t.fire.str -= (0.09 + this.resist('fire') * 0.16) * (p.dept === 'fire' ? 2.5 : 1); G.emit({ t: 'splash', x: t.fire.x, y: t.fire.y + 2, z: t.fire.z }); } break;
    }
  }

  // ---- saving
  save() {
    const { game, fx, rng, deadEnds, treks, noRoom, shore, paving, trucks, autos, hold, feet, net, march, ...o } = this; const d = structuredClone({ ...o, mindBusy: false, people: this.people.map((p) => ({ ...p, hand: null, part: null, path: null, task: null, wait: 0, homing: false })), buildings: this.buildings.map(({ ops, ...b }) => b) }); d.rs = rng.s; return d;
  }
  static load(game, d) { const v = new Village(game, d); const { rs, ...o } = d; Object.assign(v, o); if (d.arms === undefined) { v.arms = Math.max(0, v.age * 2); v.gov = RULES[v.age][0]; } v.rng.s = rs; v.effects(); for (const b of v.buildings) if (!b.done) v.plan(b); return v; }
}
