// The whole simulation: time, weather, disasters, villages and divine meddling. Knows nothing about drawing.
import { Rng, clamp, hash2 } from '../core/noise.js';
import { World, WL, CS, FREE } from '../world/world.js';
import { B, DECO } from '../world/blocks.js';
import { Village } from './village.js';
import { Realm } from './realm.js';
import { TECHS } from './ages.js';
import { RULES } from './history.js';
import { Lines } from './lines.js';
import { Works } from './works.js';

export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
export const DISASTERS = {
  storm: { name: 'Thunderstorm', dur: 34 }, hurricane: { name: 'Hurricane', dur: 36 }, blizzard: { name: 'Blizzard', dur: 48 }, drought: { name: 'Drought', dur: 110 }, quake: { name: 'Earthquake', dur: 7 }, wildfire: { name: 'Wildfire', dur: 4 }, meteor: { name: 'Meteor', dur: 5 },
};
import { modernise, chart } from './streets.js';
import { landOf } from './lands.js';
import { KINDS, YIELD, feastsOf, pickSky, snows } from './sky.js';
import { NATIONS, nationFor } from './nations.js';
const NAMES = ['Tinyhold', 'Mossford', 'Larkmere', 'Copperdell', 'Wrenfield', 'Alderwick', 'Pebblebrook', 'Thistledown', 'Harrowgate', 'Silverfen', 'Oakhollow', 'Duskwater', 'Marrowby', 'Hollin Cross', 'Eastmarch', 'Fernhythe', 'Stonewell', 'Goldmoor', 'Kettlebay', 'Ravenscar'];
const PEOPLES = 6; // how many begin; others are founded along the way

export class Game {
  constructor(seed, load, home, nation) {
    this.DAY = 60; this.SEASON_DAYS = 3;
    this.nation = NATIONS[nation] ? nation : undefined; this.world = load ? World.load(load.world) : new World(seed, undefined, NATIONS[nation]?.land ?? home);
    this.time = this.DAY * 0.3; this.season = 0; this.seasonT = 0; this.events = []; this.fires = []; this.disasters = []; this.chronicle = [];
    this.weather = { rain: 0, wind: 0.15, cloud: 0.15, cold: 0, heat: 0, quake: 0, fog: 0, dust: 0, snow: 0, wet: 0, snowing: false }; this.sky = { kind: 'fair', left: this.DAY * 0.7, bow: 0 }; this.snowmen = []; this.feast = null; this.feasted = -1;
    this.trouble = 'calm'; this.seen = { a: {}, l: {} }; this.mindEvery = 45; this.askMind = null; this.villages = []; this.rng = new Rng((seed || 1) * 7 + 3); this.tick = 0; this.lockSeason = false;
    this.realm = new Realm(this, load?.realm); this.lines = new Lines(this, load?.lines); this.works = new Works(this, load?.works);
    if (load) this.restore(load); else this.settle(seed);
  }
  get day() { return this.time / this.DAY; }
  get hour() { return (this.day % 1) * 24; }
  get home() { return this.villages[0]; }
  // The town the player is giving orders to. Any town under the same flag will do.
  get seat() { const v = this.leading && this.villages[this.seatId]; return v && v.flag === this.home.flag ? v : this.home; }
  ours(v) { return !!v && v.flag === this.home.flag; }
  // In the towns that joined later the council goes on helping, until the player says otherwise.
  lead(on = this.leading) { this.leading = !!on; for (const v of this.villages) { const own = this.leading && this.ours(v); if (own && !v.led) v.helper ??= v.id > 0 || v.age > 0; if (v.led && !own) v.staff = null; v.led = own; } }
  emit(e) { if (this.events.length < 600) this.events.push(e); }
  // Down comes a tree: the world forgets it, and whoever is watching sees which way it went.
  fell(t, dx = 0, dz = 0, wind = false) { if (!t.alive) return; this.emit({ t: 'fell', x: t.x, y: t.y, z: t.z, type: t.type, v: t.v, sap: t.sapling, dx, dz, wind }); this.world.fellTree(t); }
  log(v, text, big) { const e = { id: (this.chronicle.at(-1)?.id ?? 0) + 1, v: v?.id ?? 0, year: v ? v.year() : '', text, big }; this.chronicle.push(e); if (this.chronicle.length > 260) { const i = this.chronicle.findIndex((q) => q.v !== 0); this.chronicle.splice(i < 0 || i > 200 ? 0 : i, 1); } if (!v || v.id === 0) this.emit({ t: 'log', e }); }

  settle(seed) {
    const home = new Village(this, { id: 0, name: NATIONS[this.nation]?.towns[0] ?? NAMES[0], x: 0, z: 0, cap: 150, hue: 0, land: this.world.home, nation: this.nation, seed: seed * 13 + 1 }); this.villages.push(home); home.found(6);
    this.peoples(PEOPLES);
    this.log(home, 'Six people stop walking. This place, they say. Here.', true);
  }

  // Neighbours beyond the hills: two close by, the rest further out.
  peoples(want, age = 0) {
    const seed = this.world.seed; for (let t = 0; t < 900 && this.villages.length < want; t++) {
      const near = this.villages.length < 3, a = hash2(t, 5, seed) * 6.283, d = near ? 210 + hash2(t, 6, seed) * 90 : 260 + hash2(t, 6, seed) * 230, x = Math.round(Math.cos(a) * d), z = Math.round(Math.sin(a) * d); if (this.landFit(x, z)) this.townAt(x, z, { age: Math.max(0, age - (t % 2)), n: age ? 12 : 6 });
    }
  }
  // Open, dry, fairly level, and not on anybody's doorstep.
  landFit(x, z, gap = 170) {
    if (this.villages.some((v) => Math.hypot(v.x - x, v.z - z) < gap)) return false; const W = this.world, g = W.height(x, z); if (g <= WL + 1 || g > 44) return false;
    let ok = 0; for (let k = 0; k < 24; k++) { const q = k / 24 * 6.283, r = 8 + (k % 3) * 9, h = W.height(Math.round(x + Math.cos(q) * r), Math.round(z + Math.sin(q) * r)); if (h > WL && Math.abs(h - g) < 6) ok++; } if (ok < 20) return false;
    return true;
  }
  townAt(x, z, { age = 0, n = 6, from = null } = {}) {
    const i = this.villages.length, seed = this.world.seed, biome = this.world.biome(x, z), nation = from ? from.nation : this.home.nation && nationFor(biome, this.villages.map((v) => v.nation), hash2(i, 21, seed)), own = NATIONS[nation]?.towns ?? [], open = (L) => L.filter((q) => !this.villages.some((v) => v.name === q)), free = open(own).length ? open(own) : open(NAMES), v = new Village(this, { id: i, name: free[Math.floor(hash2(i, 8, seed) * free.length)] ?? `New ${NAMES[i % NAMES.length]}`, x, z, cap: 46, hue: i, land: NATIONS[nation]?.land ?? landOf(biome), nation, seed: seed * 17 + i, flag: from ? from.flag : i });
    if (from) { v.techs = [...from.techs]; age = from.age; v.arms = from.arms; v.gov = from.gov; } else if (age) { v.techs = TECHS.filter((t) => t.age < age).map((t) => t.key); v.arms = age * 2; v.gov = RULES[age][0]; }
    v.age = age; v.food += age * 40; v.wood += age * 70; v.stone += age * 70; this.villages.push(v); v.found(n); return v;
  }

  danger(v) { return this.disasters.some((d) => ['hurricane', 'blizzard', 'storm'].includes(d.type) && Math.hypot(d.x - v.x, d.z - v.z) < 130 && d.t > 2 && !(d.type === 'storm' && this.fires.some((f) => f.v === v.id))); }
  growth(v, b) { if (b.age >= 7) return 1.2; const s = (YIELD[v.land] ?? YIELD.temperate)[this.season]; return s * (this.weather.heat > 0.4 ? 0.12 + 0.88 * v.resist('drought') : 1) * (this.weather.rain > 0.2 ? 1.35 : 1) * (this.blessed > this.time ? 2 : 1); }

  step(dt) {
    this.time += dt; this.tick++;
    if (!this.lockSeason) { this.seasonT += dt; if (this.seasonT > this.DAY * this.SEASON_DAYS) { this.seasonT = 0; this.season = (this.season + 1) % 4; this.sky.left = Math.min(this.sky.left, 6); this.emit({ t: 'season', s: this.season }); } }
    this.stepWeather(dt); this.stepDisasters(dt); this.stepFires(dt);
    for (const v of this.villages) if (v.id === 0 || v === this.seat) v.step(dt); else if ((this.tick + v.id) % 4 === 0) v.step(dt * 4);
    this.realm.step(dt); this.lines.step(dt); this.works.step(dt); if (this.leading && this.tick % 50 === 0) this.lead();
    if (this.tick % 20 === 0) { const v = this.home; const k = (this.tick / 20) % 81, cx = (v.x >> 5) + (k % 9 | 0) - 4, cz = (v.z >> 5) + Math.floor(k / 9) - 4; this.world.regrow(cx, cz, dt * 20 * 81, this.season === 3 ? 0.3 : 1);
      // the neighbours' woods grow back too: one patch at a time, village after village
      const n = this.villages.length - 1; if (n) { const q = this.tick / 20, o = this.villages[1 + q % n], j = Math.floor(q / n) % 25; this.world.regrow((o.x >> 5) + j % 5 - 2, (o.z >> 5) + Math.floor(j / 5) - 2, dt * 20 * 25 * n, this.season === 3 ? 0.3 : 1); } }
    if (this.trouble !== 'calm' && this.day > 5 && !this.disasters.length && this.tick % 100 === 0 && this.rng.chance(dt * 100 / this.DAY * (this.trouble === 'harsh' ? 0.4 : 0.11))) { const s = this.season, pool = s === 3 ? ['blizzard', 'blizzard', 'quake'] : s === 1 ? ['drought', 'wildfire', 'storm', 'hurricane'] : ['storm', 'hurricane', 'quake', 'storm']; this.unleash(this.rng.pick(pool)); }
  }
  stepWeather(dt) {
    const w = this.weather, D = (t) => this.disasters.find((d) => d.type === t), winter = this.season === 3;
    const sky = this.sky, land = this.land, cold = snows(land), k = KINDS[sky.kind], still = !this.disasters.some((d) => ['storm', 'hurricane', 'blizzard', 'drought'].includes(d.type));
    if ((sky.left -= dt) < 0) { const was = k; this.setSky(pickSky(land, this.season, this.rng, sky.kind)); if (was.rain && !was.snow && !KINDS[sky.kind].rain && this.hour > 7 && this.hour < 17.5) sky.bow = 16; } sky.bow = Math.max(0, sky.bow - dt);
    if (k.thunder && still && this.rng.chance(dt * 0.07)) this.emit({ t: 'rumble' });
    const to = (n, v, r) => { w[n] += clamp(v - w[n], -r * dt, r * dt); }, q = still ? k : {};
    to('rain', D('storm') || D('hurricane') ? 1 : D('blizzard') ? 1 : D('drought') ? 0 : q.rain ?? 0, 0.16); to('cloud', D('storm') || D('hurricane') ? 1 : D('blizzard') ? 0.85 : D('drought') ? 0 : q.cloud ?? 0.2, 0.14);
    to('wind', D('hurricane') ? 1 : D('blizzard') ? 0.75 : D('storm') ? 0.55 : q.wind ?? 0.15, 0.2); to('cold', D('blizzard') ? 1 : q.cold ?? (winter && cold ? 0.22 : 0), 0.2); to('heat', D('drought') ? 1 : q.heat ?? 0, 0.12); to('quake', D('quake') ? 1 : 0, 1.5); to('fog', q.fog ?? 0, 0.12); to('dust', q.dust ?? 0, 0.12);
    // what stays on the ground: snow that builds up and melts, mud that dries
    if (w.rain < 0.04 || D('storm') || D('hurricane')) w.snowing = false; if (D('blizzard') || (still && k.snow)) w.snowing = true; else if (q.rain) w.snowing = false;
    const least = !cold ? 0 : winter ? 0.42 : land === 'cold' && this.season !== 1 ? 0.2 : 0, fall = w.snowing ? w.rain : 0; w.snow = clamp(w.snow + (fall ? fall * 0.035 * dt : 0) + (w.snow < least ? 0.06 * dt : fall ? 0 : -(winter && cold ? 0.004 : 0.05) * dt), 0, 1);
    to('wet', !w.snowing && w.rain > 0.1 ? 1 : 0, w.rain > 0.1 ? 0.07 : 0.018 + w.heat * 0.05);
    for (const m of this.snowmen) if (w.snow < 0.36) m.n -= dt * 0.03; if (this.snowmen.some((m) => m.n <= 0)) this.snowmen = this.snowmen.filter((m) => m.n > 0);
    // one feast in the middle of every season
    const sd = this.seasonT / this.DAY, h = this.hour; if (!this.feast && !this.lockSeason && this.feasted !== this.season && sd >= 1 && h > 15 && h < 17 && still && !this.fires.length && this.day > 1.5) { this.feasted = this.season; const [name, line] = feastsOf(this.land)[this.season]; this.feast = { name, s: this.season }; this.log(this.home, `${name}. ${line}`, true); this.emit({ t: 'feast', name, line, x: this.home.x, y: this.home.y, z: this.home.z }); }
    if (this.feast && (h > 22.6 || h < 14 || !still)) this.feast = null;
  }
  get land() { return this.world.home ?? 'temperate'; }
  // The hour by the sun: winter days are short, summer days long.
  get sunHour() { const K = snows(this.land) ? [1, 0.9, 1.02, 1.15] : [1, 0.96, 1, 1.05], s = this.season, f = clamp(this.seasonT / (this.DAY * this.SEASON_DAYS), 0, 1), m = f < 0.5 ? (K[(s + 3) % 4] + K[s]) / 2 + (K[s] - K[(s + 3) % 4]) * f : K[s] + (K[(s + 1) % 4] - K[s]) * (f - 0.5); return clamp(12 + (this.hour - 12) * m, 0, 23.999); }
  setSky(kind, left) { const same = kind === this.sky.kind; this.sky.kind = kind; this.sky.left = left ?? this.DAY * (0.35 + this.rng.next() * 0.65) * (['shower', 'dust', 'fog'].includes(kind) ? 0.55 : 1); if (!same) this.emit({ t: 'sky', kind }); }

  // ---- disasters
  unleash(type, x, z) {
    if (!DISASTERS[type]) return; const v = this.home, r = this.rng; x ??= v.x + r.range(-22, 22); z ??= v.z + r.range(-22, 22);
    this.disasters = this.disasters.filter((d) => d.type !== type); const near = this.nearest(x, z);
    const d = { type, x, z, t: 0, dur: DISASTERS[type].dur, a: r.next() * 6.283, next: 2 }; if (type === 'hurricane') { d.px = x + Math.cos(d.a) * 75; d.pz = z + Math.sin(d.a) * 75; } this.disasters.push(d);
    const line = { storm: 'Dark clouds gather.', hurricane: 'The wind begins to scream.', blizzard: 'A white wall rolls in from the hills.', drought: 'The rain stops coming. The river runs low.', quake: 'The ground shakes.', wildfire: 'Smoke above the treetops.', meteor: 'A new star is falling.' }[type];
    this.log(near, line, true); this.emit({ t: 'disaster', type, x, z });
    if (near) { const k = type === 'wildfire' || type === 'meteor' ? 'fire' : type; near.scars[k] = (near.scars[k] || 0) + 1; }
    if (type === 'wildfire') { let n = 0; for (const t of this.world.treesNear(Math.round(x), Math.round(z), 40)) if (t.alive && n < 5) { this.ignite({ tree: t }); n++; } }
  }
  nearest(x, z) { let b = null, bd = 1e9; for (const v of this.villages) { const d = Math.hypot(v.x - x, v.z - z); if (d < bd) { bd = d; b = v; } } return b; }
  buildingsNear(x, z, r) { const o = []; for (const v of this.villages) if (Math.hypot(v.x - x, v.z - z) < r + 110) for (const b of v.buildings) if (Math.hypot(b.x + b.w / 2 - x, b.z + b.d / 2 - z) < r) o.push([v, b]); return o; }
  stepDisasters(dt) {
    const r = this.rng;
    for (const d of this.disasters) {
      d.t += dt;
      if (d.type === 'storm' && (d.next -= dt) < 0 && d.t < d.dur - 4) { d.next = 1.6 + r.next() * 3.4; this.lightning(d.x + r.range(-45, 45), d.z + r.range(-45, 45)); }
      if (d.type === 'hurricane') {
        const k = d.t / d.dur; d.px = d.x + Math.cos(d.a) * 75 * (1 - 2 * k) + Math.sin(d.t * 0.5) * 12; d.pz = d.z + Math.sin(d.a) * 75 * (1 - 2 * k) + Math.cos(d.t * 0.43) * 12;
        if ((d.next -= dt) < 0) { d.next = 0.35; for (const [v, b] of this.buildingsNear(d.px, d.pz, 13)) if (!r.chance(v.resist('hurricane'))) v.damage(b, 5 + b.age, 'wind'); for (const t of this.world.treesNear(Math.round(d.px), Math.round(d.pz), 7)) if (t.alive && r.chance(0.14)) this.fell(t, d.pz - t.z, t.x - d.px, true); }
      }
      if (d.type === 'quake' && (d.next -= dt) < 0) { d.next = 0.5; for (const [v, b] of this.buildingsNear(d.x, d.z, 75)) if (!r.chance(v.resist('quake')) && r.chance(0.5)) v.damage(b, 3 + b.age); }
      if (d.type === 'meteor' && d.t >= 3 && !d.hit) { d.hit = true; this.crater(Math.round(d.x), Math.round(d.z)); }
      if (d.t > d.dur) { d.over = true; const v = this.nearest(d.x, d.z); if (['storm', 'hurricane', 'blizzard', 'drought'].includes(d.type)) this.log(v, { storm: 'The storm has passed.', hurricane: 'The wind drops. People step outside and start counting.', blizzard: 'The snow stops. Doors are dug free.', drought: 'Rain at last.' }[d.type]); if (d.type === 'drought') this.setSky('rain', 40); }
    }
    if (this.disasters.some((d) => d.over)) this.disasters = this.disasters.filter((d) => !d.over);
  }
  lightning(x, z) {
    const r = this.rng; x = Math.round(x); z = Math.round(z); const bs = this.buildingsNear(x, z, 16); let y = this.world.topAt(x, z);
    if (bs.length && r.chance(0.55)) { const [v, b] = r.pick(bs); x = b.x + (b.w >> 1); z = b.z + (b.d >> 1); y = this.world.topAt(x, z); if (r.chance(v.resist('storm'))) { this.emit({ t: 'bolt', x, y, z, safe: true }); return; } v.damage(b, 4); this.ignite({ v, b }); } else { for (const t of this.world.treesNear(x, z, 6)) if (t.alive) { x = t.x; z = t.z; y = t.y + 9; if (r.chance(0.45)) this.ignite({ tree: t }); break; } }
    this.emit({ t: 'bolt', x, y, z });
  }
  crater(x, z) {
    const W = this.world, R = 6, g = W.groundAt(x, z); this.emit({ t: 'boom', x, y: g, z });
    for (const [v, b] of this.buildingsNear(x, z, R + 7)) { v.damage(b, 60, 'fire'); this.ignite({ v, b }); }
    for (const t of [...W.treesNear(x, z, R + 3)]) if (t.alive) { if (Math.hypot(t.x - x, t.z - z) < R) this.fell(t, t.x - x, t.z - z, true); else this.ignite({ tree: t }); }
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const d = Math.hypot(i, j); if (d > R || W.occAt(x + i, z + j) !== FREE || W.isWater(x + i, z + j)) continue; W.setColumn(x + i, z + j, Math.max(WL - 6, W.groundAt(x + i, z + j) - Math.round((1 - (d / R) ** 2) * 5)), d < 2 ? B.EMBER : this.rng.chance(0.5) ? B.CHAR : B.DEEP, true); }
  }
  ignite(o) {
    if (this.fires.length > 40) return;
    if (o.b) { if (o.b.fire || o.b.role === 'park' || o.b.role === 'green' || o.b.raze || !o.b.done && o.b.oi < 40) return; o.b.fire = 1; this.fires.push({ v: o.v.id, b: o.b.id, x: o.b.x + (o.b.w >> 1), z: o.b.z + (o.b.d >> 1), y: o.b.y, str: 1, t: 0, next: 0, life: 40 }); o.v.scars.fire = (o.v.scars.fire || 0) + 1; } else { const t = o.tree; if (this.fires.some((f) => f.tx === t.x && f.tz === t.z)) return; const v = this.nearest(t.x, t.z); this.fires.push({ v: Math.hypot(v.x - t.x, v.z - t.z) < 55 ? v.id : -1, tx: t.x, tz: t.z, x: t.x, z: t.z, y: t.y + 3, str: 0.5, t: 0, next: 0, life: 14 }); }
  }
  stepFires(dt) {
    for (const v of this.villages) v.fires = 0; if (!this.fires.length) return; const r = this.rng;
    for (const f of this.fires) {
      f.t += dt; f.str -= dt * this.weather.rain * 0.03; const v = this.villages[f.v]; if (v) v.fires++;
      if ((f.next -= dt) < 0) {
        f.next = 0.7;
        if (f.b) { const b = v?.building(f.b); if (b) v.damage(b, r.chance(v.resist('fire') * 0.8) ? 0 : 2 + (b.age < 4 ? 2 : 0), 'fire'); }
        if (r.chance(this.weather.rain > 0.3 ? 0.012 : 0.04 + this.weather.heat * 0.05)) { const R = 9 + this.weather.wind * 6, near = this.buildingsNear(f.x, f.z, R).filter(([, b]) => !b.fire); if (near.length && r.chance(0.5)) { const [q, b] = r.pick(near); if (!r.chance(q.resist('fire'))) this.ignite({ v: q, b }); } else for (const t of this.world.treesNear(f.x, f.z, 8)) if (t.alive && r.chance(0.3)) { this.ignite({ tree: t }); break; } }
      }
      if (f.str <= 0 || f.t > f.life) { f.out = true; if (f.b) { const b = v?.building(f.b); if (b) { b.fire = 0; b.hurt = true; if (!b.done) v.plan(b); } } else for (const t of this.world.treesNear(f.tx, f.tz, 0)) if (t.alive && f.str > 0) this.fell(t); }
    }
    if (this.fires.some((f) => f.out)) this.fires = this.fires.filter((f) => !f.out);
  }

  // ---- the hand of god
  gift(k) { const v = this.home, n = k === 'food' ? 80 + v.pop * 3 : 70 + v.age * 40; v[k] += n; this.log(v, `A gift from the sky: ${Math.round(n)} ${k}.`); for (const p of v.people) p.cheer = 5; }
  bless() { this.setSky('rain', 26); this.blessed = this.time + this.DAY; this.disasters = this.disasters.filter((d) => d.type !== 'drought'); for (const v of this.villages) for (const p of v.people) p.hp = 1; this.log(this.home, 'Warm rain falls, and everything grows.'); }
  calm() { this.disasters = []; this.setSky('clear', this.DAY); for (const f of this.fires) f.str = 0; this.log(this.home, 'The sky clears all at once.'); }
  inspire() { const v = this.home; if (!v.study) return; const c = v.study.key === 'beyond' ? 300 : 0.3 * v.techCost(v.openTechs().find((t) => t.key === v.study.key)); v.learn(c); this.log(v, 'Somebody wakes in the night with an idea.'); }
  setSeason(s) { this.season = s; this.seasonT = 0; this.sky.left = Math.min(this.sky.left, 2); this.emit({ t: 'season', s }); }
  brush(kind, x, z, R = 4) {
    const W = this.world; x = Math.round(x); z = Math.round(z);
    if (kind === 'forest') { for (let i = 0; i < 6; i++) { const a = this.rng.next() * 6.283, d = this.rng.next() * R * 1.6, X = Math.round(x + Math.cos(a) * d), Z = Math.round(z + Math.sin(a) * d); let near = false; for (const t of W.treesNear(X, Z, 3)) if (t.alive) near = true; if (!near) W.plantTree(X, Z, this.rng.pick(['oak', 'birch', 'pine', 'cherry', 'oak'])); } return; }
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const d = Math.hypot(i, j); if (d > R || W.occAt(x + i, z + j) !== FREE) continue; const g = W.groundAt(x + i, z + j); if (kind === 'flowers') { if (!W.isWater(x + i, z + j) && this.rng.chance(0.5) && !W.get(x + i, g + 1, z + j)) W.set(x + i, g + 1, z + j, this.rng.pick([B.FLOWERR, B.FLOWERY, B.FLOWERB, B.FLOWERW, B.FLOWERP])); continue; } const k = kind === 'raise' ? 1 : -1; if (d > R * 0.5 && this.rng.chance(d / R * 0.7)) continue; const y = g + k, top = W.get(x + i, g, z + j); if (y < 10 || y > 78) continue; const wasWater = W.isWater(x + i, z + j); W.setColumn(x + i, z + j, y, kind === 'raise' && wasWater && y >= WL ? B.GRASS : top === B.SAND && y > WL + 1 ? B.GRASS : undefined); }
  }
  welcome() { const v = this.home; v.arrive(3); }

  save() { const o = { world: this.world.save(), villages: this.villages.map((v) => v.save()), realm: this.realm.save(), lines: this.lines.save(), works: this.works.save() }; for (const k of ['time', 'season', 'seasonT', 'trouble', 'chronicle', 'sky', 'weather', 'snowmen', 'feasted', 'seen']) o[k] = this[k]; return structuredClone(o); }
  restore(d) { for (const k of ['time', 'season', 'seasonT', 'trouble', 'chronicle', 'sky', 'weather', 'snowmen', 'feasted', 'seen']) if (d[k] !== undefined) this[k] = d[k]; this.villages = d.villages.map((v) => Village.load(this, v)); const at = new Set(this.realm.bands.map((b) => b.id)); if (this.villages.length < PEOPLES) this.peoples(PEOPLES, Math.max(0, this.home.age - 1)); for (const v of this.villages) for (const p of v.people) if (p.band && !at.has(p.band)) { p.band = 0; p.hidden = false; } for (const v of this.villages) for (const b of v.buildings) if (b.fire) { b.fire = 0; b.hurt = true; } for (const v of this.villages) if (v.streets) chart(v); else modernise(v); }
}
