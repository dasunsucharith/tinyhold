// The wider world: what villages think of each other, who walks between them, and what happens when talking stops.
import { clamp } from '../core/noise.js';
import { WL } from '../world/world.js';
import { AGES, TECH } from './ages.js';
import { ARMS, SHOT, BLAST, ENGINES, REASONS, TEMPERS, GOVS } from './history.js';
import { findPath } from './path.js';
const key = (a, b) => (a < b ? a + '-' + b : b + '-' + a), pick = (r, l) => l[Math.floor(r.next() * l.length)];
export const mood = (r) => (!r?.met ? 'Unknown' : r.war ? 'At war' : r.pact === 'ally' ? 'Allies' : r.pact === 'trade' ? 'Trading' : r.trust > 60 ? 'Friendly' : r.trust > 38 ? 'Polite' : r.trust > 20 ? 'Cold' : 'Hostile');

export class Realm {
  constructor(game, d) { this.game = game; this.rel = {}; this.bands = []; this.battles = []; this.next = 1; this.tPol = 4; this.strife = 'natural'; this.meek = false; if (d) Object.assign(this, structuredClone(d)); }
  get rng() { return this.game.rng; }
  of(a, b) { return (this.rel[key(a.id, b.id)] ??= { met: false, trust: 48, pact: '', war: null, truce: 0, wars: 0, tCar: 0 }); }
  save() { const { game, ...o } = this; return structuredClone(o); }
  say(a, b, text, big) { this.game.log(a.id === 0 || !b ? a : b.id === 0 ? b : a, text, big && (a.id === 0 || b?.id === 0)); }
  trust(a, b, n) { const r = this.of(a, b); r.trust = clamp(r.trust + n, 0, 100); return r; }
  power(v) { let n = 0; for (const p of v.people) if (!v.isChild(p) && v.ageOf(p) < 60) n++; return Math.max(1, Math.min(22, n * 0.3)) * (1 + v.armAge() * 0.42) * (v.engineAge() ? 1.25 : 1); }

  // ---- time
  step(dt) {
    const G = this.game; for (const b of this.bands) this.march(b, dt); for (const f of this.battles) this.fight(f, dt);
    if (this.bands.some((b) => b.gone)) this.bands = this.bands.filter((b) => !b.gone); if (this.battles.some((f) => f.done)) this.battles = this.battles.filter((f) => !f.done);
    if ((this.tPol -= dt) > 0) return; const step = 4 - this.tPol; this.tPol = 4; const V = G.villages; for (let i = 0; i < V.length; i++) for (let j = i + 1; j < V.length; j++) this.politics(V[i], V[j], step / G.DAY);
  }
  chance(perDay, day) { return this.rng.next() < 1 - Math.exp(-perDay * day); }
  busy(a, b, kind) { return this.bands.some((q) => (!kind || q.kind === kind) && ((q.from === a.id && q.to === b.id) || (q.from === b.id && q.to === a.id))); }
  politics(a, b, day) {
    const G = this.game, r = this.of(a, b), R = this.rng, age = Math.min(a.age, b.age), calm = this.strife === 'peace', T = (v) => TEMPERS[v.temper] ?? TEMPERS.busy;
    if (!r.met) { if (G.day > 1.2 && this.chance(0.35 + age * 0.4, day) && !this.busy(a, b)) this.send('envoy', a, b, { mission: 'meet' }); return; }
    if (r.war) return this.warfare(a, b, r, day);
    // old anger fades, hunger sharpens it, and character decides the rest
    const hunger = (v) => (v.food < v.pop * 2 ? 1 : 0), gap = Math.max(this.power(a), this.power(b)) / Math.min(this.power(a), this.power(b)), base = 50 + (r.pact === 'ally' ? 26 : r.pact ? 12 : 0) - r.wars * 2; r.trust += (base - r.trust) * 0.05 * day * (T(a).trust + T(b).trust) / 2;
    if (!calm) r.trust -= day * (hunger(a) + hunger(b)) * 2.2;
    const heat = calm ? 0 : this.strife === 'stormy' ? 2.2 : 1;
    if (heat && this.chance(0.3 * heat * (T(a).anger + T(b).anger) / 2, day)) { const [x, y] = R.next() < 0.5 ? [a, b] : [b, a], why = pick(R, REASONS[age]); r.why = why; const d = 9 + R.next() * 12; this.trust(a, b, -d); this.say(a, b, pick(R, [`${x.name} and ${y.name} argue over ${why}.`, `Hard words between ${x.name} and ${y.name} about ${why}.`, age > 1 && x.id === 0 ? `A spy from ${y.name} is caught copying our plans.` : `${y.name} accuses ${x.name} over ${why}.`]), r.trust < 25); }
    if (this.chance(0.22 * (T(a).trust + T(b).trust) / 2, day)) { this.trust(a, b, 6 + R.next() * 7); this.say(a, b, pick(R, [`A wedding joins a family from ${a.name} and one from ${b.name}.`, `${a.name} and ${b.name} hold games together. Everyone claims to have won.`, `Musicians from ${b.name} play in ${a.name} until morning.`, age > 4 ? `Scholars from ${a.name} and ${b.name} publish together.` : `${b.name} sends seeds after a hard season.`])); }
    if (!r.pact && r.trust > 46 && age >= 1 && !this.busy(a, b) && this.chance(0.7, day)) this.send('envoy', R.next() < 0.5 ? a : b, null, { mission: 'trade', pair: [a, b] }); else if (r.pact === 'trade' && r.trust > 72 && !this.busy(a, b, 'envoy') && this.chance(0.35, day)) this.send('envoy', R.next() < 0.5 ? a : b, null, { mission: 'ally', pair: [a, b] });
    if (r.pact && r.trust < 26) { this.say(a, b, `${a.name} and ${b.name} tear up their ${r.pact === 'ally' ? 'alliance' : 'trade agreement'}.`, true); r.pact = ''; }
    if (r.pact && G.day > r.tCar && G.hour > 7 && G.hour < 15 && !G.danger(a) && !G.danger(b)) { r.tCar = G.day + 0.9 + R.next() * 0.8; const [x, y] = R.next() < 0.5 ? [a, b] : [b, a]; this.send('caravan', x, y); }
    // cold war: once both sides hold rockets, they stare more and shoot less
    const fear = a.armAge() >= 7 && b.armAge() >= 7 ? 0.3 : 1; if (heat && fear < 1 && r.trust < 34 && this.chance(0.25, day)) { if (R.next() < 0.5) { this.trust(a, b, 16); this.say(a, b, `A summit between ${a.name} and ${b.name}. They sign a promise to store fewer rockets.`, true); } else this.say(a, b, `${a.name} and ${b.name} put their rockets on alert, and nobody sleeps.`, true); }
    if (heat && age >= (heat > 2 ? 0 : 1) && r.trust < 20 + heat * 2 && G.day > r.truce && a.pop > 9 && b.pop > 9 && this.chance(0.55 * heat * fear, day)) {
      let [x, y] = this.power(a) * T(a).anger > this.power(b) * T(b).anger ? [a, b] : [b, a]; if (this.meek && x.id === 0) [x, y] = [y, x]; if (this.power(x) * 2 < this.power(y)) return; this.declare(x, y);
    }
  }
  declare(x, y, why) {
    const r = this.of(x, y); if (r.war || x.pop < 6 || y.pop < 6) return false; r.war = { by: x.id, since: this.game.day, score: 0, battles: 0, next: this.game.day + 0.12, why: why ?? r.why ?? pick(this.rng, REASONS[Math.min(x.age, y.age)]) }; r.met = true; r.pact = ''; r.trust = Math.min(r.trust, 12); r.wars++;
    this.say(x, y, `${x.name} declares war on ${y.name} over ${r.war.why}.`, true); this.game.emit({ t: 'war', a: x.id, b: y.id }); for (const z of this.game.villages) if (z !== x && z !== y) { if (this.of(y, z).pact === 'ally') { this.trust(x, z, -24); this.say(z, y, `${z.name} stands by its ally and sends supplies to ${y.name}.`, true); this.send('caravan', z, y, { gift: 1 }); } } return true;
  }
  warfare(a, b, r, day) {
    const W = r.war, G = this.game, x = W.by === a.id ? a : b, y = x === a ? b : a; if (this.busy(a, b, 'army') || this.battles.some((f) => f.pair === key(a.id, b.id))) return;
    if (this.strife === 'peace' || W.battles >= 3 || Math.abs(W.score) >= 2 || G.day - W.since > 5 || a.pop < 7 || b.pop < 7) return this.treaty(a, b);
    if (W.battles && this.chance(0.45, day) && !this.busy(a, b, 'envoy')) { const l = W.score < 0 ? x : y; this.send('envoy', l, l === a ? b : a, { mission: 'peace' }); return; }
    if (G.day > W.next && G.hour > 6 && G.hour < 13 && !G.danger(a) && !G.danger(b)) { W.next = G.day + 0.8; const from = W.battles && W.score < 0 && this.rng.next() < 0.6 ? y : x, to = from === x ? y : x; if (!this.muster(from, to)) W.score += from === x ? -1 : 1; }
  }
  treaty(a, b) {
    const r = this.of(a, b), W = r.war; if (!W) return; r.war = null; r.trust = 34; r.truce = this.game.day + 7 + this.rng.next() * 6; const x = W.by === a.id ? a : b, y = x === a ? b : a, win = W.score > 0 ? x : W.score < 0 ? y : null, lose = win === x ? y : x;
    if (win) { const n = Math.round(Math.min(lose.wood, 60 + 30 * lose.age) * 0.4); lose.wood -= n; win.wood += n; this.say(a, b, `Peace. ${lose.name} gives up ${W.why} and pays ${win.name} ${n} wood.`, true); } else this.say(a, b, `Peace between ${a.name} and ${b.name}. Nobody remembers who started it.`, true);
    this.game.emit({ t: 'peace', a: a.id, b: b.id }); for (const v of [a, b]) { v.unrest = Math.max(0, v.unrest - 12); v.gather('parade', 0.25); } for (const q of this.bands) if (q.kind === 'army' && [a.id, b.id].includes(q.from) && [a.id, b.id].includes(q.to) && q.state !== 'back') this.home(q);
  }

  // ---- walking between villages. Everyone follows the leader's footsteps, so a group becomes a column.
  route(a, b, stop = 5) {
    const W = this.game.world, L = Math.hypot(b.x - a.x, b.z - a.z), ux = (b.x - a.x) / L, uz = (b.z - a.z) / L, out = []; const edge = (v, s) => { for (const d of [74, 66, 58, 84]) for (const o of [0, 9, -9, 20, -20]) { const x = Math.round(v.x + s * (ux * d) - uz * o), z = Math.round(v.z + s * (uz * d) + ux * o); if (W.occAt(x, z) || W.isWater(x, z)) continue; const p = findPath(W, v.x, v.z, v.x + 5, v.z + 3, x, z, { near: 5, limit: 16000 }); if (p) return p; } return [[Math.round(v.x + s * ux * 6), Math.round(v.z + s * uz * 6)], [Math.round(v.x + s * ux * 74), Math.round(v.z + s * uz * 74)]]; };
    const p = edge(a, 1), q = edge(b, -1).slice().reverse(), [x0, z0] = p.at(-1), [x1, z1] = q[0], n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 6)); out.push(...p); for (let i = 1; i < n; i++) { const t = i / n, s = Math.sin(t * Math.PI) * Math.sin(t * 9 + a.id) * 7; out.push([Math.round(x0 + (x1 - x0) * t - uz * s), Math.round(z0 + (z1 - z0) * t + ux * s)]); } out.push(...q); return stop ? out : out;
  }
  send(kind, a, b, o = {}) {
    if (o.pair) { b = o.pair[0] === a ? o.pair[1] : o.pair[0]; delete o.pair; } if (this.bands.length > 9) return null; const age = a.age, n = kind === 'envoy' ? 3 : 3 + (age < 6 ? 1 : 0), R = this.rng, men = Array.from({ length: n }, (_, i) => ({ id: 9000 + Math.floor(R.next() * 900) * 6 + i, sex: R.next() < 0.5 ? 'f' : 'm', skin: R.int(0, 5), hair: R.int(0, 6), tint: R.int(0, 7), phase: R.next() * 6, lead: kind === 'envoy' && i === 0 }));
    const q = { id: this.next++, kind, from: a.id, to: b.id, men, n, path: this.route(a, b), pi: 0, trail: [], state: 'out', t: 0, age, load: null, ...o }; [q.x, q.z] = q.path[0]; if (kind === 'caravan') { const k = 14 + age * 12; const spare = ['food', 'wood', 'stone'].sort((p, s) => a[s] / (b[s] + 20) - a[p] / (b[p] + 20))[0]; const m = Math.min(k, Math.max(0, (a[spare] - 60) * 0.15)); a[spare] -= m; q.load = { k: spare, n: m }; } this.bands.push(q); return q;
  }
  muster(a, b, field) {
    const R = this.rng, fit = a.people.filter((p) => !a.isChild(p) && !p.band && a.ageOf(p) < 58 && p.id !== a.lead && p.hp > 0.55).sort((p, q) => (q.job === 'guard') - (p.job === 'guard') || (p.id * 7) % 11 - (q.id * 7) % 11), n = Math.min(22, Math.max(3, Math.round(fit.length * 0.36)), fit.length); if (n < 3) return null;
    const men = fit.slice(0, n), arm = a.armAge(), eng = a.engineAge(), q = { id: this.next++, kind: 'army', from: a.id, to: b.id, men: men.map((p) => p.id), n, path: null, pi: 0, trail: [], state: field ? 'field' : 'out', t: 0, age: a.age, arm, eng: eng ? { k: eng, n: n > 13 ? 2 : 1 } : null, side: field ? 1 : 0 };
    if (field) { const p = findPath(this.game.world, a.x, a.z, a.x + 5, a.z + 3, field.x, field.z, { near: 6, limit: 16000 }); q.path = p ?? [[a.x + 5, a.z + 3], [field.x, field.z]]; } else q.path = this.route(a, b); [q.x, q.z] = q.path[0];
    for (const p of men) { p.band = q.id; p.hidden = true; p.path = p.task = null; p.wait = 0; p.homing = false; p.act = null; p.down = 0; if (p.carry) a.drop(p); } this.bands.push(q); this.say(a, b, field ? `${a.name} calls everyone who can hold ${['a spear', 'a sword', 'a shield', 'a bow', 'a musket', 'a rifle', 'a rifle', 'the line', 'the line'][arm]}.` : `${n} ${n === 1 ? 'soldier leaves' : 'soldiers leave'} ${a.name} for ${b.name}.`, true); this.game.emit({ t: 'horn', x: a.x, y: a.y, z: a.z }); return q;
  }
  crew(q) { const v = this.game.villages[q.from], o = []; for (const id of q.men) { const p = v.person(id); if (p) o.push(p); } return o; }
  // Where the i-th walker is: some steps back along the trail.
  slot(q, i) { const back = q.kind === 'army' ? (i >> 1) * 1.7 + 1 : i * 2.3, T = q.trail; let d = 0, x = q.x, z = q.z, nx = x, nz = z; for (let k = T.length - 1; k >= 0; k--) { nx = T[k][0]; nz = T[k][1]; const l = Math.hypot(nx - x, nz - z); if (d + l >= back) { const u = (back - d) / (l || 1); nx = x + (nx - x) * u; nz = z + (nz - z) * u; break; } d += l; x = nx; z = nz; } const dir = Math.atan2(x - nx, z - nz) || q.dir || 0, s = q.kind === 'army' ? (i % 2 - 0.5) * 1.5 : 0; return [nx + Math.cos(dir) * s, nz - Math.sin(dir) * s, x === nx && z === nz ? q.dir ?? 0 : dir]; }
  march(q, dt) {
    const G = this.game; q.t += dt; if (q.battle) return; const A = G.villages[q.from], B = G.villages[q.to];
    if (q.wait > 0) { q.wait -= dt; q.moving = false; if (q.state === 'raid') this.raid(q, A, B, dt); if (q.wait <= 0) { q.state === 'raid' || q.state === 'visit' ? this.home(q) : 0; } this.follow(q); return; }
    const p = q.path[q.pi]; if (!p) return this.arrive(q, A, B); const dx = p[0] + 0.5 - q.x, dz = p[1] + 0.5 - q.z, d = Math.hypot(dx, dz), wet = G.world.height(Math.floor(q.x), Math.floor(q.z)) < WL, sp = (q.kind === 'army' ? 5.6 : q.age > 5 ? 9 : 5) * (wet ? 0.75 : 1) * (q.state === 'back' ? 1.25 : 1) * (q.kind === 'army' && q.arm > 5 ? 1.35 : 1) * dt; q.moving = true;
    if (d <= sp) { q.x = p[0] + 0.5; q.z = p[1] + 0.5; q.pi++; } else { q.x += dx / d * sp; q.z += dz / d * sp; q.dir = Math.atan2(dx, dz); } const l = q.trail.at(-1); if (!l || Math.hypot(l[0] - q.x, l[1] - q.z) > 1) { q.trail.push([q.x, q.z]); if (q.trail.length > 46) q.trail.shift(); }
    this.follow(q);
    if (q.kind === 'army' && q.state === 'out' && !q.met && Math.hypot(q.x - B.x, q.z - B.z) < 135) { q.met = true; const f = this.field(q, B); q.goal = f; const df = this.muster(B, A, f); if (df) { df.foe = q.id; q.foe = df.id; q.path = [[Math.round(q.x), Math.round(q.z)], [f.x, f.z]]; q.pi = 0; } else q.goal = null; }
    if (q.kind === 'army' && q.goal && q.state === 'out' && Math.hypot(q.x - q.goal.x, q.z - q.goal.z) < 13) { const df = this.bands.find((o) => o.id === q.foe); if (df?.ready) this.begin(q, df, q.goal); else q.wait = 0.5; if (!df) q.pi = q.path.length; }
  }
  follow(q) { if (q.kind !== 'army') return; const C = this.crew(q); C.forEach((p, i) => { [p.x, p.z, p.dir] = this.slot(q, i); p.moving = q.moving; p.act = q.state === 'raid' ? 'cheer' : null; }); }
  // Open ground on the way in, where both sides can stand.
  field(q, B) { const W = this.game.world, L = Math.hypot(q.x - B.x, q.z - B.z), ux = (q.x - B.x) / L, uz = (q.z - B.z) / L; let best = null, bs = 1e9; for (let d = 46; d < 104; d += 6) for (const o of [0, 12, -12, 24, -24]) { const x = Math.round(B.x + ux * d - uz * o), z = Math.round(B.z + uz * d + ux * o), g = W.groundAt(x, z); let s = Math.abs(d - 62) * 0.12 + Math.abs(o) * 0.1; for (let k = 0; k < 16; k++) { const a = k * 0.393, r = 5 + (k % 3) * 5, X = Math.round(x + Math.cos(a) * r), Z = Math.round(z + Math.sin(a) * r); if (W.occAt(X, Z)) s += 1.5; if (W.isWater(X, Z)) s += 3; s += Math.min(3, Math.abs(W.groundAt(X, Z) - g) * 0.35); } if (s < bs) { bs = s; best = { x, z, ux, uz }; } } return best; }
  home(q) { const A = this.game.villages[q.from]; q.state = 'back'; q.battle = 0; q.wait = 0; q.goal = null; q.pi = 0; const W = this.game.world, d = Math.hypot(q.x - A.x, q.z - A.z); if (d < 150) { const p = findPath(W, A.x, A.z, q.x, q.z, A.x + 5, A.z + 3, { near: 4, limit: 26000 }); q.path = p ?? [[Math.round(q.x), Math.round(q.z)], [A.x + 5, A.z + 3]]; } else { const r = this.route(A, this.game.villages[q.to]).reverse(); let b = 0, bd = 1e9; r.forEach(([x, z], i) => { const e = Math.hypot(x - q.x, z - q.z); if (e < bd) { bd = e; b = i; } }); q.path = r.slice(b); } }
  arrive(q, A, B) {
    const G = this.game; q.moving = false; if (q.state === 'back') { for (const p of q.kind === 'army' ? this.crew(q) : []) { p.band = 0; p.hidden = false; p.act = null; p.down = 0; p.cheer = q.won ? 8 : 0; const g = G.world.groundAt(Math.floor(p.x), Math.floor(p.z)); p.y = g + 1; if (G.world.occAt(Math.floor(p.x), Math.floor(p.z)) === 1 || Math.hypot(p.x - A.x, p.z - A.z) > 24) { p.x = A.x + 5 + (p.id % 3); p.z = A.z + 3 + (p.id % 2); } } if (q.kind === 'army') { if (q.load) for (const k in q.load) A[k] += q.load[k]; if (q.won) { A.gather('parade', 0.2); this.say(A, B, `${A.name} welcomes its soldiers home.`); } } else if (q.load) A[q.load.k] += q.load.n; q.gone = true; return; }
    if (q.kind === 'army') { if (q.state === 'field') { q.ready = true; q.wait = 0.5; if (!this.bands.some((o) => o.id === q.foe && o.state === 'out')) this.home(q); return; } if (q.goal) { q.wait = 0.5; const df = this.bands.find((o) => o.id === q.foe); if (df?.ready) this.begin(q, df, q.goal); else if (!df) { q.goal = null; q.path = findPath(G.world, B.x, B.z, q.x, q.z, B.x, B.z, { near: 15, limit: 20000 }) ?? []; q.pi = 0; } return; } if (!q.foe && !q.fought) { const W = this.of(A, B).war; if (W) { W.battles++; W.score += A.id === W.by ? 1 : -1; } this.say(A, B, `Nobody stands in the way of ${A.name}.`); } q.won = true; q.state = 'raid'; q.wait = 13; q.hit = 1.5; q.hits = 0; return; }
    if (q.kind === 'caravan') { if (q.load) { B[q.load.k] += q.load.n * 1.3; const back = ['food', 'wood', 'stone'].filter((k) => k !== q.load.k).sort((x, y) => B[y] - B[x])[0], n = q.gift ? 0 : Math.min(q.load.n, Math.max(0, B[back] - 60) * 0.12); B[back] -= n; this.say(A, B, q.gift ? `Supplies from ${A.name} reach ${B.name}.` : `Traders from ${A.name} swap ${q.load.k} for ${back} in ${B.name}.`); q.load = { k: back, n: n * 1.3 }; } this.trust(A, B, 3); this.teach(A, B); this.teach(B, A); } else this.embassy(q, A, B);
    q.state = 'visit'; q.wait = 7;
  }
  // Ideas travel with the wagons.
  teach(a, b) { if (this.rng.next() > 0.4) return; const t = b.openTechs().find((x) => a.has(x.key)); if (!t || b.trial) return; if (!b.study || b.study.key !== t.key) b.study = { key: t.key, got: 0 }; b.study.got = Math.max(b.study.got, 0) + b.techCost(t) * 0.4; this.say(a, b, `${b.name} learns the secret of ${TECH[t.key].name.toLowerCase()} from ${a.name}.`); }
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
    const f = { id: this.next++, x: g.x, z: g.z, ux: g.ux, uz: g.uz, t: 0, a: q.id, b: d.id, va: q.from, vb: d.from, pair: key(q.from, d.from), men: [], eng: [], end: 0 };
    for (const [b, s] of [[q, 0], [d, 1]]) { b.battle = f.id; const far = b.arm > 3 || b.arm === 0 ? 10 : 8, C = this.crew(b), k = s ? -1 : 1; b.start = C.length; C.forEach((p, i) => { const w = Math.min(C.length, 11), row = Math.floor(i / 11), col = (i % 11) - (w - 1) / 2; f.men.push({ p: p.id, v: b.from, s, hp: 3.4 + b.arm * 0.32, cd: 0.4 + this.rng.next() * 1.6, gx: g.x + g.ux * k * (far + row * 2.4) - g.uz * col * 1.7, gz: g.z + g.uz * k * (far + row * 2.4) + g.ux * col * 1.7, arm: b.arm }); }); if (b.eng) for (let i = 0; i < b.eng.n; i++) f.eng.push({ k: b.eng.k, s, x: g.x + g.ux * k * (far + 9) - g.uz * (i ? 8 : -6), z: g.z + g.uz * k * (far + 9) + g.ux * (i ? 8 : -6), cd: 2.5 + i, dir: Math.atan2(-g.ux * k, -g.uz * k), hp: 1 }); }
    this.battles.push(f); const A = this.game.villages[f.va], B = this.game.villages[f.vb]; this.say(A, B, `The armies of ${A.name} and ${B.name} face each other.`, true); this.game.emit({ t: 'battle', x: g.x, z: g.z, y: this.game.world.groundAt(g.x, g.z), a: f.va, b: f.vb });
  }
  fight(f, dt) {
    const G = this.game, R = this.rng; f.t += dt; const A = G.villages[f.va], B = G.villages[f.vb], alive = [0, 0], P = []; for (const m of f.men) { const p = G.villages[m.v].person(m.p); P.push(p); if (p && !m.out) alive[m.s]++; }
    const turn = (p, x, z) => { let d = Math.atan2(x - p.x, z - p.z) - p.dir; d = Math.atan2(Math.sin(d), Math.cos(d)); p.dir += d * Math.min(1, dt * 7); };
    const go = (p, x, z, sp) => { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (d < 0.25) { p.moving = false; return true; } p.moving = true; turn(p, x, z); const s = Math.min(d, sp * dt); p.x += dx / d * s; p.z += dz / d * s; return false; };
    if (f.end > 0) { // one side breaks; the other raises its flags
      f.end -= dt; for (const [i, m] of f.men.entries()) { const p = P[i]; if (!p) continue; if (m.out) { p.moving = false; continue; } if (m.s === f.won) { p.moving = false; p.act = 'cheer'; } else { p.act = null; const k = m.s ? -1 : 1; go(p, p.x + f.ux * k * 9, p.z + f.uz * k * 9, 7); } } if (f.end <= 0) this.settle(f, A, B); return;
    }
    const ready = f.t > 3.2; for (const [i, m] of f.men.entries()) {
      const p = P[i]; if (!p) continue; if (m.out) { p.down = Math.min(1, (p.down || 0) + dt * 2); p.moving = false; p.act = null; continue; } p.act = null; if (!ready) { if (go(p, m.gx, m.gz, 6.5)) { const k = m.s ? -1 : 1; turn(p, p.x - f.ux * k, p.z - f.uz * k); } continue; }
      let e = null, ei = -1, bd = 1e9; for (const [j, n] of f.men.entries()) if (n.s !== m.s && !n.out && P[j]) { const d = Math.hypot(P[j].x - p.x, P[j].z - p.z) + ((j * 7 + i * 3) % 5) * 0.6; if (d < bd) { bd = d; e = P[j]; ei = j; } } if (!e) continue; const dist = Math.hypot(e.x - p.x, e.z - p.z), shot = m.arm > 3 || (m.arm === 3 && p.id % 3 === 0) || (m.arm === 0 && p.id % 4 === 0 && G.villages[m.v].arms > 1), reach = shot ? 17 : 1.7; m.cd -= dt;
      if (dist > reach) go(p, e.x, e.z, m.arm === 1 ? 5.4 : 4.6); else { p.moving = false; turn(p, e.x, e.z); if (dist < 1.1) { p.x -= (e.x - p.x) * dt; p.z -= (e.z - p.z) * dt; } p.act = shot ? (m.arm === 3 ? 'bow' : m.arm === 0 ? 'throw' : 'aim') : (m.arm === 1 && p.id % 2 === 0) || m.arm === 3 ? 'swing' : 'stab'; }
      // spread out rather than pile up
      for (const [j, n] of f.men.entries()) if (j !== i && n.s === m.s && !n.out && P[j]) { const dx = p.x - P[j].x, dz = p.z - P[j].z, d = Math.hypot(dx, dz); if (d < 1.25 && d > 0.01) { p.x += dx / d * dt * 1.5; p.z += dz / d * dt * 1.5; } }
      if (dist <= reach + 0.4 && m.cd <= 0) { m.cd = shot ? 2.2 + R.next() * 1.2 : 0.8 + R.next() * 0.5; const n = f.men[ei], hit = R.next() < (shot ? 0.42 : 0.6) + (m.arm - n.arm) * 0.07; if (shot) G.emit({ t: 'shot', k: SHOT[m.arm], x: p.x, z: p.z, tx: e.x + (hit ? 0 : (R.next() - 0.5) * 5), tz: e.z + (hit ? 0 : (R.next() - 0.5) * 5), hit }); else G.emit({ t: 'clash', x: (p.x + e.x) / 2, z: (p.z + e.z) / 2, arm: m.arm }); if (hit) this.hurt(n, 1 + m.arm * 0.1 + (m.s && 0.12)); }
    }
    if (ready) for (const g of f.eng) { if (g.k === 1 || g.k === 6 || g.k === 8) { const k = g.s ? -1 : 1, adv = Math.sin(f.t * (g.k === 1 ? 0.9 : 0.25)) * (g.k === 1 ? 9 : 4); g.ox ??= g.x; g.oz ??= g.z; const nx = g.ox - f.ux * k * (4 + adv), nz = g.oz - f.uz * k * (4 + adv); if (g.k === 1 && Math.hypot(nx - g.x, nz - g.z) > 0.01) g.dir = Math.atan2(nx - g.x, nz - g.z); g.x = nx; g.z = nz; g.go = true; } if ((g.cd -= dt) > 0) continue; g.cd = g.k === 1 ? 2.4 : 5 + R.next() * 2; const t = f.men.map((n, j) => [n, P[j]]).filter(([n, p]) => n.s !== g.s && !n.out && p); if (!t.length) continue; const [, e] = pick(R, t), tx = e.x + (R.next() - 0.5) * 3, tz = e.z + (R.next() - 0.5) * 3; if (g.k !== 1) { G.emit({ t: 'fire', k: BLAST[g.k], e: g.k, x: g.x, z: g.z, tx, tz }); g.shot = f.t; } for (const [n, p] of t) if (Math.hypot(p.x - (g.k === 1 ? g.x : tx), p.z - (g.k === 1 ? g.z : tz)) < 3) this.hurt(n, 1.5); }
    const men = [0, 1].map((s) => f.men.filter((m) => m.s === s).length); for (const s of [0, 1]) if (alive[s] <= men[s] * 0.42 || (f.t > 75 && alive[s] <= alive[1 - s])) { f.won = 1 - s; f.end = 5; G.emit({ t: 'horn', x: f.x, y: 0, z: f.z }); break; }
  }
  hurt(n, k) { n.hp -= k; if (n.hp <= 0) n.out = true; }
  settle(f, A, B) {
    f.done = true; const G = this.game, r = this.of(A, B), W = r.war, sides = [A, B], win = sides[f.won], lose = sides[1 - f.won], lost = [0, 0]; if (W) { W.battles++; W.score += win.id === W.by ? 1 : -1; W.next = G.day + 0.5 + this.rng.next() * 0.6; }
    for (const m of f.men) { const v = G.villages[m.v], p = v.person(m.p); if (!p) continue; p.act = null; p.down = 0; if (m.out) { if (this.rng.next() < 0.34 / v.fx.health && v.pop > 8) { lost[m.s]++; const q = this.bands.find((b) => b.id === p.band); if (q) q.men = q.men.filter((id) => id !== p.id); v.fallen = (v.fallen || 0) + 1; v.die(p, `fell in the battle against ${v === A ? B.name : A.name}`); } else p.hp = Math.min(p.hp, 0.5); } }
    this.say(win, lose, `${win.name} wins the field. ${lost[0] + lost[1] ? `${lost[0] + lost[1]} did not come home.` : 'By some grace, everyone lives.'}`, true); lose.unrest += 14; win.unrest = Math.max(0, win.unrest - 6);
    for (const [id, s] of [[f.a, 0], [f.b, 1]]) { const q = this.bands.find((b) => b.id === id); if (!q) continue; q.battle = 0; q.trail = []; const C = this.crew(q); if (C.length) { q.x = C[0].x; q.z = C[0].z; } q.won = s === f.won; if (s === 0 && q.won) { const p = findPath(G.world, B.x, B.z, q.x, q.z, B.x, B.z, { near: 15, limit: 20000 }); if (p) { q.path = p; q.pi = 0; q.state = 'out'; q.goal = null; q.met = true; q.foe = 0; q.fought = true; continue; } } this.home(q); }
  }
  // The winners reach the streets: some damage, some loot, then home before dark.
  raid(q, A, B, dt) {
    if ((q.hit -= dt) > 0 || q.hits >= 3) { if (q.hits >= 3 && !q.load) { q.load = {}; for (const k of ['food', 'wood', 'stone']) { const n = Math.round(B[k] * 0.16); B[k] -= n; q.load[k] = n; } this.say(A, B, `${A.name} leaves ${B.name} with what it can carry.`, true); B.unrest += 8; } return; }
    q.hit = 2.6; q.hits++; const l = B.buildings.filter((b) => b.done && !b.fire && b.role !== 'farm' && b.role !== 'park' && b.role !== 'wonder').sort((a, b) => Math.hypot(a.x - q.x, a.z - q.z) - Math.hypot(b.x - q.x, b.z - q.z)), b = l[q.hits - 1]; if (!b) return; const wall = B.count('guard', true) ? 0.6 : 1; this.game.emit({ t: 'fire', k: BLAST[q.eng?.k ?? 0] || 'torch', e: q.eng?.k ?? 0, x: q.x, z: q.z, tx: b.x + b.w / 2, tz: b.z + b.d / 2, wall: 1 }); B.damage(b, Math.round((8 + b.age * 5) * wall)); if (q.arm < 6 && this.rng.next() < 0.3) this.game.ignite({ v: B, b });
  }
  // ---- what the player asks for
  order(k, id) {
    const G = this.game, a = G.home, b = G.villages[id], r = this.of(a, b); if (!b) return ''; if (k === 'war') return r.war ? 'You are already at war' : this.declare(a, b) ? '' : 'There are too few people to fight'; if (this.busy(a, b, 'envoy')) return 'An envoy is already on the road';
    if (k === 'gift') { if (a.food < 60) return 'There is not enough food to give'; a.food -= 40; } this.send('envoy', a, b, { mission: k }); return `An envoy sets out for ${b.name}`;
  }
}
export { ARMS, ENGINES, GOVS, AGES };
