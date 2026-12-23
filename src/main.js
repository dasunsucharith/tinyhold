import { snows, seasonName } from './sim/sky.js';
import * as THREE from 'three';
import { Game } from './sim/game.js';
import { Stage } from './render/stage.js';
import { Terrain } from './render/terrain.js';
import { Actors } from './render/actors.js';
import { ANIMALS, LANDS, here } from './render/animals.js';
import { NATIONS } from './sim/nations.js';
import { U } from './render/materials.js';
import { baked } from './render/bake.js';
import { raycast } from './core/ray.js';
import * as E from './sim/embody.js';
import { SOLID, isLeaf, isLog } from './world/blocks.js';
import * as C from './sim/command.js';
import { Sound } from './audio.js';
import { UI } from './ui/ui.js';
import { mind } from './mind.js';
import { readSave, writeSave } from './save.js';
import { AGES } from './sim/ages.js';
import { clamp, lerp } from './core/noise.js';

const STEP = 0.1, canvas = document.getElementById('view');
class App {
  constructor() {
    this.stage = new Stage(canvas); const q = localStorage.getItem('th.quality'); if (q && q !== 'high') this.stage.setQuality(q);
    this.mode = 'title'; this.speed = 1; this.acc = 0; this.keys = new Set(); this.mouse = { x: innerWidth / 2, y: innerHeight / 2 }; this.tool = null; this.cam = { x: 0, z: 0, y: 28, dist: 165, yaw: 0.6, pitch: 0.62, tx: 0, tz: 0, tdist: 165, tyaw: 0.6, tpitch: 0.62 }; this.sound = new Sound(); this.lastSave = performance.now();
    this.game = new Game(7); this.terrain = new Terrain(this.stage.scene, this.game.world); this.terrain.decoDist = this.stage.q.deco; this.actors = new Actors(this.stage.scene, this.game); this.terrain.onfall = (b, q) => this.actors.phys.collapse(b, q); this.ui = new UI(this);
    this.ring = new THREE.Mesh(new THREE.BoxGeometry(1.03, 1.03, 1.03), new THREE.MeshBasicMaterial({ color: 0xfff2c8, transparent: true, opacity: 0.35, depthWrite: false })); this.ring.visible = false; this.stage.scene.add(this.ring);
    this.disc = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffe29a, transparent: true, opacity: 0.85, depthTest: false })); this.disc.visible = false; this.disc.renderOrder = 9; this.stage.scene.add(this.disc);
    // leading: who is chosen, the plot being placed, and where the last order went
    this.did = new Set(); this.base = 'god'; this.squad = []; this.army = 0; this.site = 0; this.rot = null; const flat = (o) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, ...o });
    this.marks = new THREE.InstancedMesh(new THREE.RingGeometry(0.62, 0.82, 28).rotateX(-Math.PI / 2), flat({ color: 0xffe29a, opacity: 0.9, depthTest: false }), 90); this.marks.count = 0; this.marks.frustumCulled = false; this.marks.renderOrder = 8; this.ghost = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), flat({ opacity: 0.34 })); this.door = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), flat({ color: 0xffe29a, opacity: 0.75 })); this.flagged = new THREE.Mesh(this.disc.geometry, flat({ color: 0x9dff8a, opacity: 0, depthTest: false })); this.flagged.renderOrder = 9; for (const m of [this.ghost, this.door, this.flagged]) { m.visible = false; this.stage.scene.add(m); } this.stage.scene.add(this.marks);
    this.input(); { const wake = () => { removeEventListener('pointerdown', wake); removeEventListener('keydown', wake); this.sound.start(); }; addEventListener('pointerdown', wake); addEventListener('keydown', wake); if (/Electron/.test(navigator.userAgent)) wake(); } this.linkMind(); readSave().then((s) => { this.saved = s; this.ui.title(!!s); }).catch(() => this.ui.title(false)); this.wake();
  }
  // The menu is up at once. Behind it the textures are painted, the shaders are made ready, and only then does the land fade in.
  async wake() {
    const nap = () => new Promise((r) => setTimeout(r)), paint = baked(), hush = (e) => console.warn('Start-up:', e); await nap(); for (let i = 0; i < 40; i++) { this.game.step(STEP); if (i % 8 === 7) await nap(); }
    await Promise.all([paint.catch(hush), Promise.race([this.stage.warm(this.terrain).catch(hush), new Promise((r) => setTimeout(r, 4000))])]); requestAnimationFrame((t) => { this.t0 = t - 16; this.loop(t); requestAnimationFrame(() => document.body.classList.add('awake')); });
  }
  // ---- sessions
  get playing() { return this.mode === 'god' || this.mode === 'lead'; }
  use(game) { this.me = null; this.top = false; this.game = game; this.squad = []; this.army = 0; this.site = 0; this.terrain.setWorld(game.world); this.actors.game = game; this.actors.wild.clear(); this.actors.rooms.clear(); this.actors.cars = []; this.actors.parts = []; this.actors.phys.clear(); this.actors.war.clear(); this.linkMind(); }
  begin(mode, seedText, nation) { let seed = 0; if (seedText) for (const c of seedText) seed = (Math.imul(seed, 31) + c.charCodeAt(0)) | 0; else seed = 1 + Math.floor(Math.random() * 99999); this.use(new Game(Math.abs(seed) || 7, null, undefined, nation)); if (mode === 'god') this.game.realm.strife = 'peace'; this.did.clear(); this.sound.start(); this.setMode(mode); this.ui.start(); this.ui.toast(this.game.home.name, `${NATIONS[nation]?.name ?? 'Tinyhold'}, ${this.game.home.year()}`); }
  resume() { try { this.use(new Game(0, this.saved)); this.sound.start(); this.setMode(this.saved.mode === 'player' || this.saved.mode === 'lead' ? 'lead' : 'god'); this.ui.start(); this.ui.toast(this.game.home.name, `${AGES[this.game.home.age].name}, ${this.game.home.year()}`); } catch (e) { console.error(e); this.ui.toast('That save could not be opened', 'It is untouched. You can still start a new village.'); this.use(new Game(7)); } }
  async save() { if (this.mode === 'title') return false; try { const d = this.game.save(); d.mode = this.mode === 'watch' ? this.base : this.mode; await writeSave(d); this.lastSave = performance.now(); return true; } catch (e) { console.error(e); return false; } }
  linkMind() { this.game.askMind = mind.on && mind.model ? (v) => mind.decide(v, this.game) : null; }
  setMode(m) {
    this.leaveBody(true); this.mode = m; this.tool = null; this.choose({}); const c = this.cam, h = this.game.home; this.game.lead(m === 'lead'); if (m === 'god') for (const q of C.mine(this.game)) C.dismiss(this.game, q);
    if (m === 'watch') { this.speed = 4; this.shotT = 0; } else if (m !== 'title') { if (this.speed > 4 || this.base !== m) this.speed = 1; this.base = m; c.tdist = m === 'lead' ? clamp(c.tdist, 60, 110) : Math.max(c.tdist, 95); c.tpitch = 0.72; }
    this.ui.mode(); this.ui.dock();
  }
  // ---- ways of seeing: at an angle, straight down, or over the shoulder of one of your people
  setTop(on) { if (this.me) this.leaveBody(); const c = this.cam; this.top = on; if (on) { if (this.actors.rooms.now) this.leave(); c.tdist = Math.max(c.tdist, 70); } else c.tpitch = 0.72; this.ui.views(); }
  embody(p, v = this.sel && (!p || p === this.sel.p) ? this.sel.v : this.game.seat) {
    if (!this.playing) return; this.did.add('body'); const Q = this.troop(); if (!p) p = this.squad.find((q) => E.fit(v, q)) ?? (this.sel && E.fit(v, this.sel.p) ? this.sel.p : null) ?? (Q ? v.people.find((q) => q.band === Q.id) : null) ?? v.people.filter((q) => !q.band && !v.isChild(q)).sort((a, b) => (a.hidden - b.hidden) || Math.hypot(a.x - this.cam.x, a.z - this.cam.z) - Math.hypot(b.x - this.cam.x, b.z - this.cam.z))[0]; if (!p || !E.fit(v, p)) return this.tell('Nobody is here right now');
    const c = this.cam, was = this.me; if (was) E.leave(this.mv, was); else this.back = c.tdist; if (this.actors.rooms.now) this.leave(); this.top = false; this.tool = null; this.choose({}); E.take(v, p); this.me = p; this.mv = v; this.told = null; if (Math.hypot(c.x - p.x, c.z - p.z) > 120) { c.x = p.x; c.z = p.z; } this.sel = { p, v }; this.follow = true; this.can = null; if (!was || !p.band !== !was.band) { this.wd = p.band ? 19 : 13; this.wp = p.band ? 0.5 : 0.3; } { c.tyaw = p.dir + Math.PI; c.yaw = c.tyaw + Math.atan2(Math.sin(c.yaw - c.tyaw), Math.cos(c.yaw - c.tyaw)); } if (this.speed > 2) this.speed = 1; this.ui.views(); this.ui.dock(); this.tell(`You are ${p.name} ${p.kin}${v.id ? ` of ${v.name}` : ''}`);
  }
  leaveBody(quiet) { const p = this.me; if (!p) return; this.me = null; this.told = null; E.leave(this.mv, p); if (this.actors.rooms.now) this.leave(); const c = this.cam; c.tdist = clamp(this.back ?? 80, 50, 120); c.tpitch = 0.72; if (!quiet) { this.choose({}); this.ui.dock(); } this.ui.views(); }
  nextBody(d = 1) { this.did.add('next'); const v = this.mv, L = [...v.people, ...E.roaming(v)]; if (L.length > 1) this.embody(L[(L.indexOf(this.me) + d + L.length) % L.length], v); }
  // Orders given on foot: right-click a person to speak to them, then right-click where they should go.
  bid() {
    const p = this.me, v = this.mv, q = this.nearest(40), h = this.aim(), b = E.bandOf(v, p); if (b) { if (!h) return; if (b.led) return this.sendArmy(b, h); return this.tell(p.road ? 'Press F to follow the road, or walk there yourself' : 'This army has its own orders'); }
    if (q && q.p !== p && q.v === v && q.p.order?.k !== 'follow') { this.told = q.p; this.did.add('told'); return this.ui.walkDock(true); } const S = this.told ? [this.told] : v.people.filter((o) => o.order?.k === 'follow'); if (!S.length) return this.tell('Right-click a person first, or press F to gather people'); if (!h) return; const o = C.orderAt(v, h.x, h.z); this.flag(h.x, h.z, !o.why); if (o.why) return this.tell(o.why); this.charge(S, o); }
  charge(S, o) { const v = this.mv, n = C.give(v, S.map((p) => p.id), o, true); this.tell(n ? `${S.length === 1 ? S[0].name : n + ' people'}: ${o.say}` : 'Children and soldiers cannot take this work'); this.ui.walkDock(true); }
  act() { const p = this.me, a = p && E.near(this.mv, p); if (p?.task?.in) { p.task = null; p.wait = 0; } else if (a) { this.did.add('act'); a.do(); if (a.who) this.told = a.who; } else if (p?.task && (p.task.k === 'build' || p.task.loop)) { p.task = null; p.wait = 0; } }
  body(dt, kx, kz, sp) {
    const v = this.mv, p = this.me, c = this.cam, K = this.keys; if (p.road) this.party = E.bandOf(v, p) ?? this.party; if (!E.fit(v, p)) { const n = p.road && this.game.villages[this.party?.grew]; if (n?.people.length) { this.embody(n.people[0], n); return this.tell(`${n.name} begins with you`); } this.leaveBody(); return this.tell(p.road ? `${p.name} is home, and the journey is over` : `${p.name} is no longer with us`); } if (this.told && !E.fit(v, this.told)) this.told = null; if (kx || kz) this.did.add('walk');
    const inside = !!this.actors.rooms.now; this.follow = true; if (this.sel?.p !== p) this.sel = { p, v };
    E.walk(v, p, Math.cos(c.yaw) * kx - Math.sin(c.yaw) * kz, -Math.sin(c.yaw) * kx - Math.cos(c.yaw) * kz, dt * Math.min(sp, 2), K.has('shift'));
    if (p.hand.go && !this.turning) { const d = p.dir + Math.PI - c.tyaw; if (Math.cos(d) > -0.75) c.tyaw += Math.sin(d) * dt * 1.1; } if (p.hand.got) { this.tell(p.hand.got); p.hand.got = null; }
    if (!inside) { c.tdist = this.wd; c.tpitch = this.wp; } if ((this.canT = (this.canT ?? 0) - dt) < 0) { this.canT = 0.15; this.can = E.near(v, p)?.text ?? null; this.ui.walkDock(); }
  }
  setSpeed(v) { this.speed = v; }
  // Look inside a building. Its walls open towards the camera; `quiet` leaves the camera where the player put it.
  enter(v, b, floor, quiet) { const R = this.actors.rooms; if (!R.open(v, b, floor)) return false; this.did.add('room'); if (!quiet) { const c = this.cam; this.wasDist ??= c.tdist; this.follow = false; c.tx = b.x + b.w / 2; c.tz = b.z + b.d / 2; c.tdist = 25; c.tpitch = 0.98; } this.ui.room(); return true; }
  leave() { const R = this.actors.rooms; if (!R.now) return; R.shut(); if (this.cam.tdist < 46) this.cam.tdist = Math.max(62, Math.min(this.wasDist ?? 80, 120)); this.cam.tpitch = Math.min(this.cam.tpitch, 0.72); this.wasDist = undefined; this.ui.room(); }
  buildingAt(x, z) { for (const v of this.game.villages) if (Math.hypot(v.x - x, v.z - z) < 170) for (const b of v.buildings) if (x >= b.x && z >= b.z && x < b.x + b.w && z < b.z + b.d) return this.actors.rooms.can(v, b) ? { v, b } : null; return null; }
  indoors(dt, title) {
    const R = this.actors.rooms, N = R.now, c = this.cam; if (title) { if (N) R.shut(); return; }
    if (this.follow && this.sel) { const { p, v } = this.sel, b = v.building(p.band ? 0 : p.hidden ? p.home : p.in); if (b && N?.b !== b && R.can(v, b)) { this.enter(v, b); this.follow = true; c.tpitch = 0.98; } else if (!b && N && !N.shut) { this.leave(); this.follow = true; c.tdist = 44; } }
    if (N && !N.shut) { if (this.playing && !(this.follow && this.sel) && (c.tdist > 48 || (N.mid && Math.hypot(c.tx - N.mid[0], c.tz - N.mid[1]) > 13))) { R.shut(); this.wasDist = undefined; this.ui.room(); } }
    else if (!N && this.mode === 'god' && !this.tool && c.tdist < 27) { const q = this.buildingAt(Math.floor(c.tx), Math.floor(c.tz)); if (q) { this.enter(q.v, q.b, undefined, true); c.tpitch = Math.max(c.tpitch, 0.9); } }
    if ((this.roomT = (this.roomT ?? 0) - dt) < 0) { this.roomT = 0.6; this.ui.room(); }
  }
  look(x, z, dist = 90) { this.follow = false; Object.assign(this.cam, { tx: x, tz: z, tdist: dist, tpitch: 0.5 }); if (Math.hypot(this.cam.x - x, this.cam.z - z) > 160) Object.assign(this.cam, { x, z }); if (this.speed > 2) this.speed = 2; }
  cinema(on) { document.body.classList.toggle('cinema', on); if (on) this.ui.caption('Press H to bring the interface back'); }
  quality(q) { localStorage.setItem('th.quality', q); this.stage.setQuality(q); this.terrain.decoDist = this.stage.q.deco; }
  select(s) { if (s) this.did.add('person'); this.choose({ sel: s }); }
  // What is chosen: one person to look at, a group of your people, an army, or a building.
  choose({ sel = null, squad = [], army = 0, site = 0 }) { this.sel = sel; this.squad = squad; this.army = army; this.site = site; this.follow = false; this.ui?.who(sel); }
  troop() { const q = this.army && this.game.realm.bands.find((b) => b.id === this.army && b.led && !b.gone); if (!q) this.army = 0; return q || null; }
  pickArmy(q) { this.tool = null; this.choose({ army: q.id }); this.ui.dock(); }
  tell(text) { if (text) this.ui.caption(text); }
  flag(x, z, ok = true) { this.flagged.position.set(x + 0.5, this.game.world.groundAt(x, z) + 1.25, z + 0.5); this.flagged.material.color.set(ok ? 0x9dff8a : 0xff8a6a); this.flagT = 1; }
  nearest(r = 34) { let best = null, bd = r; for (const q of this.actors.picks) { const s = this.project(q.x, q.y + 1.5, q.z), d = Math.hypot(s.x - this.mouse.x, s.y - this.mouse.y); if (d < bd) { bd = d; best = q; } } return best; }
  // A click while leading.
  pickOne(add) {
    const q = this.nearest(30); if (q) { if (!this.game.ours(q.v)) return this.choose({ sel: q }); this.sit(q.v); const b = q.p.band && C.mine(this.game).find((o) => o.id === q.p.band); if (b) return this.pickArmy(b); if (q.p.band || q.v.isChild(q.p)) return this.choose({ sel: q }); const S = add ? (this.squad.includes(q.p) ? this.squad.filter((p) => p !== q.p) : [...this.squad, q.p]) : [q.p]; return this.choose({ squad: S, sel: S.length === 1 ? { p: S[0], v: this.game.seat } : null }); }
    if (this.stroke()) return; const h = this.aim(); if (h) for (const v of this.game.villages) if (this.game.ours(v)) { const b = v.buildings.find((o) => h.x >= o.x && h.z >= o.z && h.x < o.x + o.w && h.z < o.z + o.d); if (b) { this.sit(v); return this.choose({ site: b.id }); } } const f = h && this.buildingAt(h.x, h.z); if (f) this.enter(f.v, f.b); this.choose({});
  }
  // Everyone inside the dragged frame.
  pickBox(b) {
    const x0 = Math.min(b.x0, b.x1), x1 = Math.max(b.x0, b.x1), y0 = Math.min(b.y0, b.y1), y1 = Math.max(b.y0, b.y1), S = new Set(), A = new Map(); for (const q of this.actors.picks) { if (q.v !== this.game.seat || q.p.road) continue; const s = this.project(q.x, q.y + 1, q.z); if (s.z > 1 || s.x < x0 || s.x > x1 || s.y < y0 || s.y > y1) continue; if (q.p.band) A.set(q.p.band, (A.get(q.p.band) || 0) + 1); else if (!q.v.isChild(q.p)) S.add(q.p); }
    const q = C.mine(this.game).filter((o) => A.has(o.id)).sort((s, t) => A.get(t.id) - A.get(s.id))[0]; if (q && A.get(q.id) >= S.size) return this.pickArmy(q); this.choose({ squad: [...S], sel: S.size === 1 ? { p: [...S][0], v: this.game.seat } : null });
  }
  // Right-click: whoever is chosen goes and does it.
  send() {
    const h = this.aim(), g = this.game, v = g.seat; if (!h) return; const q = this.troop(); if (q) return this.sendArmy(q, h); if (!this.squad.length) return this.tell('Choose people first: click one, or drag a frame around several');
    const o = C.orderAt(v, h.x, h.z); if (o.why) { this.flag(h.x, h.z, false); return this.tell(o.why); } this.did.add('order'); C.give(v, this.squad.map((p) => p.id), o); this.flag(h.x, h.z); this.sound.discover?.(); this.tell(g.sunHour > 20.6 || g.sunHour < 5.6 ? `${o.say}, in the morning` : o.say); this.ui.who(this.sel);
  }
  sendArmy(q, h) {
    const g = this.game, v = g.home, L = g.realm, e = this.nearest(30), foe = e && !g.ours(e.v) && e.p.band && L.bands.find((b) => b.id === e.p.band); this.flag(h.x, h.z);
    if (foe && L.of(v, e.v).war) return this.tell(C.hunt(g, q, foe) || 'After them!'); const t = g.villages.find((o) => o.id !== 0 && o.flag !== v.flag && Math.hypot(o.x - h.x, o.z - h.z) < 70); if (t) return this.attack(q, t); this.tell(C.march(g, q, h.x, h.z) || 'The army marches');
  }
  attack(q, t) {
    const g = this.game, L = g.realm; if (L.of(g.home, t).war) return this.tell(C.strike(g, q, t) || `To ${t.name}!`); if (L.strife === 'peace') return this.tell('Wars are switched off in Settings');
    this.ui.notice(t.name, L.of(g.home, t).pact ? 'You have an agreement with them. Attack anyway?' : 'You are not at war. Attack?', 'Declare war', () => { const w = L.order('war', t.id); this.tell(w || C.strike(g, q, t) || `To ${t.name}!`); });
  }
  // Give orders to another of your towns. Looking at a town is enough, as long as nothing is chosen.
  sit(v) { const g = this.game; if (g.seat === v || !g.ours(v)) return; g.seatId = v.id; this.tool = null; this.squad = []; this.army = 0; this.site = 0; g.lead(); this.ui.dock(); }
  nearSeat() { if (this.mode !== 'lead' || this.me || this.tool || this.squad.length || this.army || this.site || this.box) return; const g = this.game, c = this.cam, d = (v) => Math.hypot(v.x - c.x, v.z - c.z); if (d(g.seat) < 120) return; const v = g.villages.find((o) => g.ours(o) && d(o) < 100); if (v) this.sit(v); }
  plan(role) { this.choose({}); this.tool = this.tool === 'build:' + role ? null : 'build:' + role; this.rot = null; this.ui.dock(); }
  putDown(keep) { const h = this.aim(); if (!h) return; const why = C.place(this.game.seat, this.tool.slice(6), h.x, h.z, this.rot); this.flag(h.x, h.z, !why); if (why) return this.tell(why); this.did.add('place'); if (!keep) this.tool = null; this.ui.dock(); }
  power(k) { this.did.add('gift'); const g = this.game; if (k === 'food' || k === 'wood' || k === 'stone') g.gift(k); else if (k.startsWith('season')) g.setSeason(+k[6]); else if (k.startsWith('sky:')) { const s = k.slice(4); g.disasters = g.disasters.filter((d) => !['storm', 'hurricane', 'blizzard', 'drought'].includes(d.type)); g.setSky(s === 'snow' && !snows(g.land) ? 'rain' : s, g.DAY); } else if (k === 'auto') g.home.decree = null; else if (k.endsWith('!')) g.home.decree = k.slice(0, -1); else g[k](); }

  // ---- input
  input() {
    const m = this.mouse; let drag = null; canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); m.x = e.clientX; m.y = e.clientY; drag = { b: e.button, x: e.clientX, y: e.clientY, moved: 0 }; if (this.mode === 'god' && this.tool && e.button === 0) { this.painting = true; this.brushT = 0; } else if (this.me) this.turning = true; else if (this.mode === 'watch') this.shotT = Math.max(this.shotT, 12); });
    canvas.addEventListener('pointermove', (e) => { const dx = e.clientX - m.x, dy = e.clientY - m.y; m.x = e.clientX; m.y = e.clientY; if (!drag) return; drag.moved += Math.abs(dx) + Math.abs(dy); const c = this.cam; if (this.mode === 'title') return; if (this.me) { c.tyaw -= dx * 0.006; if (this.actors.rooms.now) c.tpitch = clamp(c.tpitch + dy * 0.004, 0.4, 1.42); else this.wp = clamp(this.wp + dy * 0.004, 0.04, 1.2); return; } const lead = this.mode === 'lead'; if (lead && drag.b === 0) { if (!this.tool && drag.moved > 7) this.ui.frameBox((this.box = { x0: drag.x, y0: drag.y, x1: m.x, y1: m.y })); return; } if (drag.b === 2 || (drag.b === 1 && !lead)) { c.tyaw -= dx * 0.006; c.tpitch = clamp(c.tpitch + dy * 0.004, 0.28, 1.42); } else if (drag.b === (lead ? 1 : 0) && !this.painting) { this.did.add('look'); const k = c.dist * 0.00115; c.tx -= (Math.cos(c.yaw) * dx + Math.sin(c.yaw) * dy / Math.sin(c.pitch)) * k; c.tz -= (-Math.sin(c.yaw) * dx + Math.cos(c.yaw) * dy / Math.sin(c.pitch)) * k; this.follow = false; } });
    const up = (e) => { this.turning = false; if (this.me) { if (drag && drag.moved < 6 && e.type === 'pointerup') { if (e.button === 2) this.bid(); else this.act(); } } else if (this.box) { if (e.type === 'pointerup') this.pickBox(this.box); this.box = null; this.ui.frameBox(null); } else if (drag && drag.moved < 8 && this.mode === 'lead' && e.type === 'pointerup') { if (e.button === 2) { if (this.tool) { this.tool = null; this.ui.dock(); } else this.send(); } else if (e.button === 0) { if (this.tool) this.putDown(e.shiftKey); else this.pickOne(e.shiftKey); } } else if (drag && drag.moved < 6 && this.mode === 'god') { if (e.button === 2 && this.tool) { this.tool = null; this.ui.dock(); } else if (e.button === 0 && !this.tool) this.clickPerson(); } drag = null; this.painting = false; }; canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); if (this.mode === 'title') return; const c = this.cam; if (this.me && !this.actors.rooms.now) { this.wd = clamp(this.wd * (1 + Math.sign(e.deltaY) * 0.11), 6, 30); return; } c.tdist = clamp(c.tdist * (1 + Math.sign(e.deltaY) * 0.11), 18, 290); }, { passive: false });
    addEventListener('keydown', (e) => {
      if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return; const k = e.key.toLowerCase(); this.keys.add(k); if (k === ' ' || (k === 'tab' && this.me)) e.preventDefault(); if (e.repeat || this.mode === 'title') return;
      if (this.playing && k === 't') this.setTop(!this.top); else if (this.playing && k === 'v') { if (this.me) this.leaveBody(); else this.embody(); } else if (this.me && 'e f tab escape'.split(' ').includes(k)) { if (k === 'e') this.act(); else if (k === 'f') { this.did.add('call'); this.tell(E.call(this.mv, this.me)); } else if (k === 'tab') this.nextBody(e.shiftKey ? -1 : 1); else this.leaveBody(); } else if (k === 'h') this.cinema(!document.body.classList.contains('cinema')); else if (k === 'escape') { if (this.mode === 'watch') this.setMode(this.base); else if (this.mode === 'lead' && (this.tool || this.sel || this.squad.length || this.army || this.site)) { this.tool = null; this.choose({}); this.ui.dock(); } else this.ui.menu(this.ui.$.menu.classList.contains('hidden')); } else if (k === 'p') this.speed = this.speed ? 0 : 1; else if (this.mode === 'lead') { if (k === 'r' && this.tool) this.rot = ((this.autoRot ?? 0) + 1) % 4; else if (k >= '1' && k <= '3') { const q = C.mine(this.game).find((o) => o.no === +k); if (q) { if (this.army === q.id) this.look(q.x, q.z, 60); this.pickArmy(q); } } }
    });
    addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase())); addEventListener('blur', () => { this.keys.clear(); this.painting = false; });
  }
  aim() {
    const c = this.stage.camera, v = new THREE.Vector3(this.mouse.x / innerWidth * 2 - 1, 1 - this.mouse.y / innerHeight * 2, 0.5).unproject(c).sub(c.position).normalize(), cx = U.uCenter.value.x, cz = U.uCenter.value.y, r = U.uRadius.value, o = c.position.clone(); return raycast(this.game.world, o, v, 700, (x, z) => Math.hypot(x + 0.5 - cx, z + 0.5 - cz) <= r);
  }
  project(x, y, z) { const v = new THREE.Vector3(x, y, z).project(this.stage.camera); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, z: v.z }; }
  // Stroke the animal under the pointer.
  stroke() { let best = null, bd = 26; if (this.cam.dist > 130) return false; for (const c of this.actors.wild.list) { if (c.s.move === 'fish' || c.born < 1 || !this.actors.inside(c.x, c.z)) continue; const s = this.project(c.x, c.y + c.s.h * 0.6 + 0.3, c.z), d = Math.hypot(s.x - this.mouse.x, s.y - this.mouse.y); if (d < bd) { bd = d; best = c; } } if (!best) return false; this.actors.wild.pet(best, this.cam.yaw); if (this.sound.ctx && this.sound.on) this.sound.world.greet(best); this.tell(`The ${best.s.name.toLowerCase()} likes that`); return true; }
  clickPerson() { const best = this.nearest(); if (!best && this.stroke()) return; if (!best) { const h = this.aim(), q = h && this.buildingAt(h.x, h.z); if (q && this.actors.rooms.now?.b !== q.b) this.enter(q.v, q.b); } this.select(best); }

  // ---- the self-running story camera
  director(dt) {
    const g = this.game, v = g.home, c = this.cam; this.shotT -= dt; const ev = this.focus; this.focus = null;
    if (ev || this.shotT < 0) {
      const site = v.buildings.find((b) => !b.done), dis = g.disasters[0], fight = g.realm.battles[0], out = v.people.filter((p) => !p.hidden), r = Math.random(); this.track = null; this.spin = (Math.random() < 0.5 ? -1 : 1) * (0.03 + Math.random() * 0.03);
      if (ev?.t === 'age') Object.assign(c, { tx: v.x, tz: v.z, tdist: 170, tpitch: 0.62 }), (this.shotT = 13); else if (fight) Object.assign(c, { tx: fight.x, tz: fight.z, tdist: 46 + Math.random() * 30, tpitch: 0.42 + Math.random() * 0.2 }), (this.shotT = 9); else if (dis) Object.assign(c, { tx: lerp(v.x, dis.px ?? dis.x, 0.5), tz: lerp(v.z, dis.pz ?? dis.z, 0.5), tdist: 130, tpitch: 0.5 }), (this.shotT = 12);
      else if (this.actors.rooms.now) { this.actors.rooms.shut(); Object.assign(c, { tdist: 90, tpitch: 0.6 }); this.shotT = 7; } else if (r < 0.2) { const busy = v.buildings.filter((b) => this.actors.rooms.can(v, b) && v.people.some((p) => (p.band ? 0 : p.hidden ? p.home : p.in) === b.id)), b = busy[(Math.random() * busy.length) | 0]; if (b) { this.enter(v, b); this.spin *= 0.6; } this.shotT = b ? 14 : 0.1; }
      else if (r < 0.42 && out.length) { this.track = out[(Math.random() * out.length) | 0]; Object.assign(c, { tdist: 34 + Math.random() * 14, tpitch: 0.52 }); this.shotT = 10; } else if (r < 0.62 && site) { Object.assign(c, { tx: site.x + site.w / 2, tz: site.z + site.d / 2, tdist: 58, tpitch: 0.6 }); this.shotT = 11; } else { Object.assign(c, { tx: v.x + (Math.random() - 0.5) * 30, tz: v.z + (Math.random() - 0.5) * 30, tdist: 110 + Math.random() * 90, tpitch: 0.48 + Math.random() * 0.35 }); this.shotT = 13; }
    }
    if (this.track) { if (this.track.hidden || !v.people.includes(this.track)) this.shotT = Math.min(this.shotT, 0.5); else { c.tx = this.track.x; c.tz = this.track.z; } } c.tyaw += (this.spin ?? 0.04) * dt; this.speed = g.realm.battles.length ? 1 : g.disasters.length || (this.track && this.shotT > 0) ? 2 : 6;
  }
  loop(t) {
    requestAnimationFrame((n) => this.loop(n)); const dt = Math.min(0.1, (t - this.t0) / 1000); this.t0 = t; if (dt <= 0) return; this.frame(dt);
  }
  frame(dt) {
    const g = this.game, c = this.cam, K = this.keys, st = this.stage, title = this.mode === 'title'; const sp = this.paused ? 0 : title ? 1 : this.speed;
    this.acc += dt * sp; const t0 = performance.now(); let n = 0; while (this.acc >= STEP) { g.step(STEP); this.acc -= STEP; if (++n > 24 || performance.now() - t0 > 14) { this.acc = Math.min(this.acc, STEP); break; } }
    const ev = g.events.splice(0); for (const e of ev) {
      if (e.t === 'log' && e.e.big && !title) { if (this.mode === 'watch' || document.body.classList.contains('cinema')) this.ui.caption(e.e.text); }
      if (e.t === 'age' && e.v === 0 && !title) { this.ui.toast(AGES[e.age].name, `${g.home.name} steps into a new era`, 7); this.focus = e; } else if (e.t === 'disaster' || e.t === 'battle' || e.t === 'revolt') { this.focus = e; if (!title && e.t === 'battle' && (e.a === 0 || e.b === 0)) this.ui.notice('A battle begins', `${g.villages[e.a].name} against ${g.villages[e.b].name}`, 'Watch', () => this.look(e.x, e.z, 62)); } else if (!title && (e.t === 'war' || e.t === 'peace') && (e.a === 0 || e.b === 0)) { const o = g.villages[e.a || e.b]; this.ui.toast(e.t === 'war' ? 'War' : g.realm.of(g.home, o).pact === 'ally' ? 'An alliance' : 'Peace', `with ${o.name}`, 6); } else if (e.t === 'terms' && this.mode === 'lead') this.ui.terms(g.villages[e.v]); else if (e.t === 'attack' && this.mode === 'lead') { const q = g.realm.bands.find((b) => b.id === e.band); if (q) this.ui.notice(`${g.villages[e.v].name} is marching on us`, `${q.n} soldiers`, 'Look', () => this.look(q.x, q.z, 70)); } else if (e.t === 'launch' && !title) this.ui.notice(e.name, 'The countdown has begun', 'Watch the launch', () => { this.look(e.x, e.z, 92); this.cam.tpitch = 0.3; if (this.speed > 1) this.speed = 1; }); else if (e.t === 'great' && !title) this.ui.toast(e.name, e.line, 10); else if (e.t === 'line' && !title && (g.ours(g.villages[e.a]) || g.ours(g.villages[e.b]))) this.ui.notice(e.kind === 'airs' ? 'A new airfield' : 'A new railway', `${g.villages[e.a].name} to ${g.villages[e.b].name}`, e.kind === 'airs' ? 'See the airfield' : 'See the station', () => this.look(e.x, e.z, e.kind === 'airs' ? 105 : 70)); else if (e.t === 'feast' && !title) this.ui.toast(e.name, e.line, 6); else if (e.t === 'season' && !title) { this.ui.toast(seasonName(g.land, e.s), '', 4); if (this.ui.tab === 'Seasons') this.ui.dock(); }
    } this.actors.events(ev, title ? null : this.sound, this.terrain);
    // camera
    const kx = (K.has('d') || K.has('arrowright') ? 1 : 0) - (K.has('a') || K.has('arrowleft') ? 1 : 0), kz = (K.has('w') || K.has('arrowup') ? 1 : 0) - (K.has('s') || K.has('arrowdown') ? 1 : 0); if (!title && !this.me) c.tyaw += ((K.has('q') ? 1 : 0) - (K.has('e') ? 1 : 0)) * dt * 1.7;
    if (title) c.tyaw += dt * 0.045;
    if (this.mode === 'watch') this.director(dt); else if (this.me) this.body(dt, kx, kz, sp); else if (this.playing) { const s = c.dist * 0.75 * dt; if (kx || kz) { this.did.add('look'); this.follow = false; c.tx += (Math.cos(c.yaw) * kx - Math.sin(c.yaw) * kz) * s; c.tz += (-Math.sin(c.yaw) * kx - Math.cos(c.yaw) * kz) * s; } if (this.follow && this.sel && !this.actors.rooms.now) { c.tx = this.sel.p.x; c.tz = this.sel.p.z; } } this.indoors(dt, title);
    if (this.sel && !this.me && !E.fit(this.sel.v, this.sel.p)) this.select(null); if (this.top && this.playing && !this.actors.rooms.now) c.tpitch = 1.5;
    const me = this.me && !this.actors.rooms.now ? this.me : null, ms = me && this.actors.seen(this.mv, me); if (ms) { c.tx = ms.x; c.tz = ms.z; const k = 1 - Math.exp(-dt * 16); c.x += (c.tx - c.x) * k; c.z += (c.tz - c.z) * k; }
    const e = 1 - Math.exp(-dt * (this.mode === 'watch' ? 1.5 : 7)); c.x += (c.tx - c.x) * e; c.z += (c.tz - c.z) * e; c.dist += (c.tdist - c.dist) * e; c.yaw += (c.tyaw - c.yaw) * e; c.pitch += (c.tpitch - c.pitch) * e;
    const inY = this.actors.rooms.y, gy = inY !== null ? inY + 1 : ms ? ms.y + 2.1 : Math.max(24, g.world.groundAt(Math.floor(c.x), Math.floor(c.z))) + 2; c.y += (gy - c.y) * (1 - Math.exp(-dt * (ms ? 8 : 4))); { const f = 30 + 18 * (this.wide = (this.wide ?? 0) + ((me ? 1 : 0) - (this.wide ?? 0)) * (1 - Math.exp(-dt * 4))); if (Math.abs(st.camera.fov - f) > 0.02) { st.camera.fov = f; st.camera.updateProjectionMatrix(); } }
    const sh = this.actors.shake, j = () => (Math.random() - 0.5) * sh * c.dist * 0.012, cp = Math.cos(c.pitch), cam = st.camera, D = me ? this.reach(c, cp, dt) : c.dist, tx = c.x + j(), ty = c.y + j(), tz = c.z + j(); cam.position.set(tx + Math.sin(c.yaw) * cp * D, ty + Math.sin(c.pitch) * D, tz + Math.cos(c.yaw) * cp * D); { const wy = g.world.topAt(Math.floor(cam.position.x), Math.floor(cam.position.z)) + 3; if (inY === null && !me && c.dist < 90 && cam.position.y < wy) cam.position.y = wy; } cam.lookAt(tx, ty, tz); if (title) cam.setViewOffset(innerWidth, innerHeight, -innerWidth * 0.17, 0, innerWidth, innerHeight); else if (cam.view?.enabled) cam.clearViewOffset(); cam.updateMatrixWorld();
    const r = me ? Math.min(120, st.q.maxR) : clamp(c.dist * 0.56 + 14, 52, st.q.maxR); this.terrain.towns = g.villages; this.terrain.update(c.x, c.z, r, c.dist);
    // seasons and sky
    const s = U.uSeason.value, k = 1 - Math.exp(-dt * 0.5 * Math.max(1, sp * 0.6)); const w = g.weather, cl = g.world.climate(c.x, c.z), warm = clamp((cl.t - 0.64) / 0.08, 0, 1), want = [0, 1, 2, 3].map((i) => (g.season === i ? 1 : 0) * (1 - warm)); want[g.season === 0 ? 0 : 1] += warm; // hot lands stay green, then turn gold in the dry months
    ['x', 'y', 'z', 'w'].forEach((a, i) => (s[a] += (want[i] - s[a]) * k)); const lie = Math.max(w.snow * (1 - warm), clamp(0.8 - cl.t * 4, 0, 0.5) * (g.season === 1 ? 0 : 1), w.cold > 0.6 ? 0.7 : 0); U.uSnow.value = clamp(U.uSnow.value + (lie - U.uSnow.value) * k, 0, 1); const parch = warm * (cl.m < 0.62 ? [0.1, 0, 0.22, 0.42][g.season] : 0); U.uLush.value += (warm * [0.35, 0.6, 0.1, 0][g.season] - U.uLush.value) * k; this.parch = (this.parch ?? parch) + (parch - (this.parch ?? parch)) * k; U.uHeat.value = Math.max(clamp((w.heat - 0.3) / 0.7, 0, 1), this.parch); U.uWet.value = U.uSnow.value > 0.3 ? 0 : w.wet; U.uRainy.value = w.rain; U.uWind.value = w.wind; U.uCloud.value = w.cloud; U.uTime.value += dt * Math.min(2, Math.max(0.35, sp)); U.uFlash.value = this.actors.flash;
    if (!title && c.dist < 60 && !this.actors.rooms.now) U.uCut.value.set(c.x, c.y - (me ? 2.8 : 1), c.z, me ? 3 : 2); else U.uCut.value.w = 0;
    st.light(title ? 9.4 : g.sunHour, w, U.uCenter.value.x, c.y, U.uCenter.value.y, U.uRadius.value, this.actors.flash, c.dist, s.w); this.actors.update(this.paused ? 0.0001 : dt, { speed: sp, dist: c.dist, y: c.y, camY: st.camera.position.y, eye: st.camera.position, yaw: c.yaw, selected: this.me ? null : this.sel?.p });
    if (me) { U.uMist.value.x *= 0.4; U.uMist.value.w *= 0.5; } this.cursor(dt); st.lens.uniforms.uBlur.value = st.q.blur * (me ? 0.3 : this.top && this.playing ? 0.35 : 1); this.ui.frame((x, y, z) => this.project(x, y, z), dt); this.sound.update(g, U.uNight.value > 0.5, c, dt, this.actors, sp, title); if (!title) this.discover(dt); this.actors.phys.rip.step(st.renderer, this.paused ? 0 : dt * Math.min(2, sp), c.x, c.z, g.world); st.render(this.follow && this.sel && !this.actors.rooms.now ? { x: this.sel.p.x, y: g.world.groundAt(Math.floor(this.sel.p.x), Math.floor(this.sel.p.z)) + 1, z: this.sel.p.z } : null, this.actors.rooms.now ? null : this.actors.flying.fast, c.dist); st.reflect(this.terrain);
    if (!title && performance.now() - this.lastSave > 180000) { this.lastSave = performance.now(); this.save(); }
  }
  // How far back the camera can stand without a wall or a hillside in between.
  reach(c, cp, dt) { const W = this.game.world, ux = Math.sin(c.yaw) * cp, uy = Math.sin(c.pitch), uz = Math.cos(c.yaw) * cp; let L = c.dist; for (let s = 1.2; s < c.dist; s += 0.3) { const id = W.get(Math.floor(c.x + ux * s), Math.floor(c.y + uy * s - 0.35), Math.floor(c.z + uz * s)); if (id && SOLID[id] && !isLeaf(id) && !isLog(id)) { L = Math.max(3.2, s - 0.5); break; } } this.arm = L < (this.arm ?? L) ? L : (this.arm ?? L) + (L - (this.arm ?? L)) * (1 - Math.exp(-dt * 5)); return this.arm; }
  // The journal fills itself with whatever you come across.
  discover(dt) {
    if ((this.discT = (this.discT ?? 6) - dt) > 0) return; this.discT = 1; const s = this.game.seen, W = this.game.world, x = Math.floor(this.cam.x), z = Math.floor(this.cam.z), k = this.actors.wild.near; let land = W.biome(x, z);
    for (const f of W.fallsNear(x, z, 60)) if (!s.l.falls) land = 'falls';
    if (LANDS[land] && !s.l[land]) { s.l[land] = 1; this.ui.found(LANDS[land], Object.keys(s.l).length, Object.keys(here(LANDS, this.game.world.home)).length, true); } else if (k && !s.a[k]) { s.a[k] = 1; this.ui.found(ANIMALS[k].name, Object.keys(s.a).length, Object.keys(here(ANIMALS, this.game.world.home)).length); } else return;
    this.discT = 7; this.sound.discover(); this.ui.journal(null);
  }
  // Rings under everyone chosen, and the plot under the pointer.
  leading(dt) {
    const M = this.marks, on = this.mode === 'lead', q = on ? this.troop() : null, S = on ? new Set(this.squad) : null, m = (this.m4 ??= new THREE.Matrix4()); let n = 0; const hero = this.me?.band ? this.me : null; if (hero || (on && (S.size || q))) for (const k of this.actors.picks) if (n < 90 && (k.p === hero || (on && this.game.ours(k.v) && (S.has(k.p) || (q && k.p.band === q.id))))) { m.makeScale(q ? 0.72 : 1, 1, q ? 0.72 : 1).setPosition(k.x, k.y + 0.1, k.z); M.setMatrixAt(n++, m); } M.count = n; M.material.opacity = q ? 0.55 : 0.9; if (n) M.instanceMatrix.needsUpdate = true;
    if (on && this.squad.length) { const P = this.game.seat.people, L = this.squad.filter((p) => P.includes(p) && !p.band); if (L.length !== this.squad.length) this.squad = L; }
    this.flagT = Math.max(0, (this.flagT ?? 0) - dt * 1.3); this.flagged.visible = this.flagT > 0; this.flagged.material.opacity = this.flagT * 0.9; this.flagged.scale.setScalar(1.2 + (1 - this.flagT) * 2.4);
    const role = on && this.tool?.startsWith('build:') ? this.tool.slice(6) : null, h = role && this.aim(), G = this.ghost; G.visible = this.door.visible = !!h; if (!h) return; const key = [h.x, h.z, role, this.rot].join(); if (key !== this.plotKey) { this.plotKey = key; this.plot = C.plot(this.game.seat, role, h.x, h.z, this.rot); this.autoRot = this.plot.rot; }
    const s = this.plot, y = this.game.world.groundAt(h.x, h.z) + 1, t = role === 'farm' || role === 'green' || role === 'park' ? 1.2 : 6; G.material.color.set(s.why ? 0xff6a4a : 0x8dff9a); G.scale.set(s.w, t, s.d); G.position.set(s.x + s.w / 2, y + t / 2, s.z + s.d / 2); const f = [[0, 1], [1, 0], [0, -1], [-1, 0]][s.rot]; this.door.scale.set(f[0] ? 0.5 : 2, 2.6, f[0] ? 2 : 0.5); this.door.position.set(G.position.x + f[0] * (s.w / 2 + 0.3), y + 1.3, G.position.z + f[1] * (s.d / 2 + 0.3));
  }
  cursor(dt) {
    this.ring.visible = this.disc.visible = false; this.nearSeat(); this.leading(dt);
    if (this.mode !== 'god' || !this.tool) return; const h = this.aim(); if (!h) return; const land = ['raise', 'lower', 'forest', 'flowers'].includes(this.tool); this.disc.visible = true; this.disc.position.set(h.x + 0.5, this.game.world.groundAt(h.x, h.z) + 1.3, h.z + 0.5); this.disc.scale.setScalar(land ? 4.6 : 9);
    if (this.painting && (this.brushT -= dt) <= 0) { if (land) { this.game.brush(this.tool, h.x, h.z); this.brushT = this.tool === 'forest' ? 0.3 : 0.14; } else { this.game.unleash(this.tool, h.x, h.z); this.painting = false; this.tool = null; this.ui.dock(); } }
  }
}
window.app = new App();
