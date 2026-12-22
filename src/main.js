import { snows, seasonName } from './sim/sky.js';
import * as THREE from 'three';
import { Game } from './sim/game.js';
import { Stage } from './render/stage.js';
import { Terrain } from './render/terrain.js';
import { Actors } from './render/actors.js';
import { ANIMALS, LANDS } from './render/animals.js';
import { U } from './render/materials.js';
import { Player, raycast } from './player.js';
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
    this.input(); this.linkMind(); readSave().then((s) => { this.saved = s; this.ui.title(!!s); }).catch(() => this.ui.title(false)); for (let i = 0; i < 40; i++) this.game.step(STEP); requestAnimationFrame((t) => { this.t0 = t; this.loop(t); });
  }
  // ---- sessions
  use(game) { this.game = game; this.terrain.setWorld(game.world); this.actors.game = game; this.actors.wild.clear(); this.actors.rooms.clear(); this.actors.cars = []; this.actors.parts = []; this.actors.phys.clear(); this.actors.war.clear(); this.linkMind(); }
  begin(mode, seedText, home) { let seed = 0; if (seedText) for (const c of seedText) seed = (Math.imul(seed, 31) + c.charCodeAt(0)) | 0; else seed = 1 + Math.floor(Math.random() * 99999); this.use(new Game(Math.abs(seed) || 7, null, home)); this.sound.start(); this.setMode(mode); this.ui.start(); this.ui.toast('Tinyhold', this.game.home.year()); }
  resume() { try { this.use(new Game(0, this.saved)); this.sound.start(); this.setMode(this.saved.mode === 'player' ? 'player' : 'god'); this.ui.start(); this.ui.toast(this.game.home.name, `${AGES[this.game.home.age].name}, ${this.game.home.year()}`); } catch (e) { console.error(e); this.ui.toast('That save could not be opened', 'It is untouched. You can still start a new village.'); this.use(new Game(7)); } }
  async save() { if (this.mode === 'title') return false; try { const d = this.game.save(); d.player = this.player?.save(); d.mode = this.mode; await writeSave(d); this.lastSave = performance.now(); return true; } catch (e) { console.error(e); return false; } }
  linkMind() { this.game.askMind = mind.on && mind.model ? (v) => mind.decide(v, this.game) : null; }
  setMode(m) {
    this.mode = m; this.tool = null; this.select(null); const c = this.cam;
    if (m === 'player') { if (!this.player || this.player.game !== this.game) this.player = new Player(this.game, this.game.player); this.speed = Math.min(1, this.speed) || 1; c.tdist = 46; c.tpitch = 0.72; } else { if (m === 'god') { c.tdist = Math.max(c.tdist, 95); c.tpitch = 0.72; } if (m === 'watch') { this.speed = 4; this.shotT = 0; } }
    this.ui.mode(); this.ui.dock();
  }
  setSpeed(v) { this.speed = v; }
  // Look inside a building. Its walls open towards the camera; `quiet` leaves the camera where the player put it.
  enter(v, b, floor, quiet) { const R = this.actors.rooms; if (!R.open(v, b, floor)) return false; if (!quiet) { const c = this.cam; this.wasDist ??= c.tdist; this.follow = false; c.tx = b.x + b.w / 2; c.tz = b.z + b.d / 2; c.tdist = 25; c.tpitch = 0.98; } this.ui.room(); return true; }
  leave() { const R = this.actors.rooms; if (!R.now) return; R.shut(); if (this.cam.tdist < 46) this.cam.tdist = Math.max(62, Math.min(this.wasDist ?? 80, 120)); this.cam.tpitch = Math.min(this.cam.tpitch, 0.72); this.wasDist = undefined; this.ui.room(); }
  buildingAt(x, z) { for (const v of this.game.villages) if (Math.hypot(v.x - x, v.z - z) < 170) for (const b of v.buildings) if (x >= b.x && z >= b.z && x < b.x + b.w && z < b.z + b.d) return this.actors.rooms.can(v, b) ? { v, b } : null; return null; }
  indoors(dt, title) {
    const R = this.actors.rooms, N = R.now, c = this.cam; if (title || this.mode === 'player') { if (N) R.shut(); return; }
    if (this.follow && this.sel) { const { p, v } = this.sel, b = v.building(p.hidden ? p.home : p.in); if (b && N?.b !== b && R.can(v, b)) { this.enter(v, b); this.follow = true; c.tpitch = 0.98; } else if (!b && N && !N.shut) { this.leave(); this.follow = true; c.tdist = 44; } }
    if (N && !N.shut) { if (this.mode === 'god' && !(this.follow && this.sel) && (c.tdist > 48 || (N.mid && Math.hypot(c.tx - N.mid[0], c.tz - N.mid[1]) > 13))) { R.shut(); this.wasDist = undefined; this.ui.room(); } }
    else if (!N && this.mode === 'god' && !this.tool && c.tdist < 27) { const q = this.buildingAt(Math.floor(c.tx), Math.floor(c.tz)); if (q) { this.enter(q.v, q.b, undefined, true); c.tpitch = Math.max(c.tpitch, 0.9); } }
    if ((this.roomT = (this.roomT ?? 0) - dt) < 0) { this.roomT = 0.6; this.ui.room(); }
  }
  look(x, z, dist = 90) { if (this.mode === 'player') return; this.follow = false; Object.assign(this.cam, { tx: x, tz: z, tdist: dist, tpitch: 0.5 }); if (Math.hypot(this.cam.x - x, this.cam.z - z) > 160) Object.assign(this.cam, { x, z }); if (this.speed > 2) this.speed = 2; }
  cinema(on) { document.body.classList.toggle('cinema', on); if (on) this.ui.caption('Press H to bring the interface back'); }
  quality(q) { localStorage.setItem('th.quality', q); this.stage.setQuality(q); this.terrain.decoDist = this.stage.q.deco; }
  select(s) { this.sel = s; this.follow = false; this.ui?.who(s); }
  power(k) { const g = this.game; if (k === 'food' || k === 'wood' || k === 'stone') g.gift(k); else if (k.startsWith('season')) g.setSeason(+k[6]); else if (k.startsWith('sky:')) { const s = k.slice(4); g.disasters = g.disasters.filter((d) => !['storm', 'hurricane', 'blizzard', 'drought'].includes(d.type)); g.setSky(s === 'snow' && !snows(g.land) ? 'rain' : s, g.DAY); } else if (k === 'auto') g.home.decree = null; else if (k.endsWith('!')) g.home.decree = k.slice(0, -1); else g[k](); }

  // ---- input
  input() {
    const m = this.mouse; let drag = null; canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); m.x = e.clientX; m.y = e.clientY; drag = { b: e.button, x: e.clientX, y: e.clientY, moved: 0 }; if (this.mode === 'player') { if (e.button === 0) this.digging = true; if (e.button === 2) { const h = this.aim(); if (h && this.player.place(h)) this.ui.bag(); } } else if (this.mode === 'god' && this.tool && e.button === 0) { this.painting = true; this.brushT = 0; } else if (this.mode === 'watch') this.shotT = Math.max(this.shotT, 12); });
    canvas.addEventListener('pointermove', (e) => { const dx = e.clientX - m.x, dy = e.clientY - m.y; m.x = e.clientX; m.y = e.clientY; if (!drag) return; drag.moved += Math.abs(dx) + Math.abs(dy); const c = this.cam; if (this.mode === 'title') return; if (drag.b === 1 || (drag.b === 2 && this.mode !== 'player')) { c.tyaw -= dx * 0.006; c.tpitch = clamp(c.tpitch + dy * 0.004, 0.28, 1.42); } else if (drag.b === 0 && this.mode !== 'player' && !this.painting) { const k = c.dist * 0.00115; c.tx -= (Math.cos(c.yaw) * dx + Math.sin(c.yaw) * dy / Math.sin(c.pitch)) * k; c.tz -= (-Math.sin(c.yaw) * dx + Math.cos(c.yaw) * dy / Math.sin(c.pitch)) * k; this.follow = false; } });
    const up = (e) => { if (drag && drag.moved < 6 && this.mode === 'god') { if (e.button === 2 && this.tool) { this.tool = null; this.ui.dock(); } else if (e.button === 0 && !this.tool) this.clickPerson(); } drag = null; this.digging = false; this.painting = false; if (this.player) this.player.dig = null; }; canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); if (this.mode === 'title') return; const c = this.cam; if (this.mode === 'player' && e.shiftKey) { const n = this.player.slots().length; if (n) { this.player.slot = (this.player.slot + Math.sign(e.deltaY || e.deltaX) + n) % n; this.ui.bag(); } return; } c.tdist = clamp(c.tdist * (1 + Math.sign(e.deltaY) * 0.11), 18, this.mode === 'player' ? 110 : 290); }, { passive: false });
    addEventListener('keydown', (e) => {
      if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return; const k = e.key.toLowerCase(); this.keys.add(k); if (k === ' ') e.preventDefault(); if (e.repeat || this.mode === 'title') return;
      if (k === 'h') this.cinema(!document.body.classList.contains('cinema')); else if (k === 'escape') { if (this.mode === 'watch') this.setMode('god'); else this.ui.menu(this.ui.$.menu.classList.contains('hidden')); } else if (k === 'p') this.speed = this.speed ? 0 : 1;
      if (this.mode === 'player') { if (k >= '1' && k <= '9' && this.player.slots()[+k - 1]) { this.player.slot = +k - 1; this.ui.bag(); } if (k === 'f') { const r = this.player.give(); this.ui.caption(!r ? 'Go closer to a village to give' : r.none ? 'You have no wood or stone to give' : `${r.v.name} thanks you for ${[r.wood && r.wood + ' wood', r.stone && r.stone + ' stone'].filter(Boolean).join(' and ')}`); this.ui.bag(); } }
    });
    addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase())); addEventListener('blur', () => { this.keys.clear(); this.digging = this.painting = false; });
  }
  aim() {
    const c = this.stage.camera, v = new THREE.Vector3(this.mouse.x / innerWidth * 2 - 1, 1 - this.mouse.y / innerHeight * 2, 0.5).unproject(c).sub(c.position).normalize(), cx = U.uCenter.value.x, cz = U.uCenter.value.y, r = U.uRadius.value, p = this.mode === 'player' ? this.player : null, o = c.position.clone(); let skip = 0;
    if (p) skip = Math.max(0, o.distanceTo(new THREE.Vector3(p.x, p.y + 1.5, p.z)) - 10); o.addScaledVector(v, skip); return raycast(this.game.world, o, v, 700, (x, z) => Math.hypot(x + 0.5 - cx, z + 0.5 - cz) <= r);
  }
  project(x, y, z) { const v = new THREE.Vector3(x, y, z).project(this.stage.camera); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, z: v.z }; }
  clickPerson() { let best = null, bd = 34; for (const q of this.actors.picks) { const s = this.project(q.x, q.y + 1.5, q.z), d = Math.hypot(s.x - this.mouse.x, s.y - this.mouse.y); if (d < bd) { bd = d; best = q; } } if (!best) { const h = this.aim(), q = h && this.buildingAt(h.x, h.z); if (q && this.actors.rooms.now?.b !== q.b) this.enter(q.v, q.b); } this.select(best); }

  // ---- the self-running story camera
  director(dt) {
    const g = this.game, v = g.home, c = this.cam; this.shotT -= dt; const ev = this.focus; this.focus = null;
    if (ev || this.shotT < 0) {
      const site = v.buildings.find((b) => !b.done), dis = g.disasters[0], fight = g.realm.battles[0], out = v.people.filter((p) => !p.hidden), r = Math.random(); this.track = null; this.spin = (Math.random() < 0.5 ? -1 : 1) * (0.03 + Math.random() * 0.03);
      if (ev?.t === 'age') Object.assign(c, { tx: v.x, tz: v.z, tdist: 170, tpitch: 0.62 }), (this.shotT = 13); else if (fight) Object.assign(c, { tx: fight.x, tz: fight.z, tdist: 46 + Math.random() * 30, tpitch: 0.42 + Math.random() * 0.2 }), (this.shotT = 9); else if (dis) Object.assign(c, { tx: lerp(v.x, dis.px ?? dis.x, 0.5), tz: lerp(v.z, dis.pz ?? dis.z, 0.5), tdist: 130, tpitch: 0.5 }), (this.shotT = 12);
      else if (this.actors.rooms.now) { this.actors.rooms.shut(); Object.assign(c, { tdist: 90, tpitch: 0.6 }); this.shotT = 7; } else if (r < 0.2) { const busy = v.buildings.filter((b) => this.actors.rooms.can(v, b) && v.people.some((p) => (p.hidden ? p.home : p.in) === b.id)), b = busy[(Math.random() * busy.length) | 0]; if (b) { this.enter(v, b); this.spin *= 0.6; } this.shotT = b ? 14 : 0.1; }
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
      if (e.t === 'age' && e.v === 0 && !title) { this.ui.toast(AGES[e.age].name, `${g.home.name} steps into a new era`, 7); this.focus = e; } else if (e.t === 'disaster' || e.t === 'battle' || e.t === 'revolt') { this.focus = e; if (!title && e.t === 'battle' && (e.a === 0 || e.b === 0)) this.ui.notice('A battle begins', `${g.villages[e.a].name} against ${g.villages[e.b].name}`, 'Watch', () => this.look(e.x, e.z, 62)); } else if (!title && (e.t === 'war' || e.t === 'peace') && (e.a === 0 || e.b === 0)) { const o = g.villages[e.a || e.b]; this.ui.toast(e.t === 'war' ? 'War' : g.realm.of(g.home, o).pact === 'ally' ? 'An alliance' : 'Peace', `with ${o.name}`, 6); } else if (e.t === 'feast' && !title) this.ui.toast(e.name, e.line, 6); else if (e.t === 'season' && !title) { this.ui.toast(seasonName(g.land, e.s), '', 4); if (this.ui.tab === 'Seasons') this.ui.dock(); }
    } this.actors.events(ev, title ? null : this.sound, this.terrain);
    // camera
    const kx = (K.has('d') || K.has('arrowright') ? 1 : 0) - (K.has('a') || K.has('arrowleft') ? 1 : 0), kz = (K.has('w') || K.has('arrowup') ? 1 : 0) - (K.has('s') || K.has('arrowdown') ? 1 : 0); if (!title) c.tyaw += ((K.has('q') ? 1 : 0) - (K.has('e') ? 1 : 0)) * dt * 1.7;
    if (title) c.tyaw += dt * 0.045;
    if (this.mode === 'player' && this.player) { const p = this.player; if (!this.paused) { const N = Math.ceil(dt / 0.02); for (let i = 0; i < N; i++) p.update(dt / N, { f: kz, s: kx, jump: K.has(' '), run: K.has('shift') }, c.yaw); } c.tx = p.x; c.tz = p.z; if (this.digging && !this.paused) { const h = this.aim(); if (h) { const was = p.slots().length, pr = p.mine(h, dt); if (pr === 0 || was !== p.slots().length) this.ui.bag(); this.digP = pr; } } } else if (this.mode === 'watch') this.director(dt); else if (this.mode === 'god') { const s = c.dist * 0.75 * dt; if (kx || kz) { this.follow = false; c.tx += (Math.cos(c.yaw) * kx - Math.sin(c.yaw) * kz) * s; c.tz += (-Math.sin(c.yaw) * kx - Math.cos(c.yaw) * kz) * s; } if (this.follow && this.sel && !this.actors.rooms.now) { c.tx = this.sel.p.x; c.tz = this.sel.p.z; } } this.indoors(dt, title);
    if (this.sel && !this.sel.v.people.includes(this.sel.p)) this.select(null);
    const e = 1 - Math.exp(-dt * (this.mode === 'player' ? 9 : this.mode === 'watch' ? 1.5 : 7)); c.x += (c.tx - c.x) * e; c.z += (c.tz - c.z) * e; c.dist += (c.tdist - c.dist) * e; c.yaw += (c.tyaw - c.yaw) * e; c.pitch += (c.tpitch - c.pitch) * e;
    const inY = this.actors.rooms.y, gy = inY !== null ? inY + 1 : this.mode === 'player' ? this.player.y + 1 : Math.max(24, g.world.groundAt(Math.floor(c.x), Math.floor(c.z))) + 2; c.y += (gy - c.y) * (1 - Math.exp(-dt * 4));
    const sh = this.actors.shake, j = () => (Math.random() - 0.5) * sh * c.dist * 0.012, cp = Math.cos(c.pitch), cam = st.camera, tx = c.x + j(), ty = c.y + j(), tz = c.z + j(); cam.position.set(tx + Math.sin(c.yaw) * cp * c.dist, ty + Math.sin(c.pitch) * c.dist, tz + Math.cos(c.yaw) * cp * c.dist); { const wy = g.world.topAt(Math.floor(cam.position.x), Math.floor(cam.position.z)) + 3; if (inY === null && c.dist < 90 && cam.position.y < wy) cam.position.y = wy; } cam.lookAt(tx, ty, tz); if (title) cam.setViewOffset(innerWidth, innerHeight, -innerWidth * 0.17, 0, innerWidth, innerHeight); else if (cam.view?.enabled) cam.clearViewOffset(); cam.updateMatrixWorld();
    const r = clamp(c.dist * 0.56 + 14, 52, st.q.maxR); this.terrain.towns = g.villages; this.terrain.update(c.x, c.z, r, c.dist);
    // seasons and sky
    const s = U.uSeason.value, k = 1 - Math.exp(-dt * 0.5 * Math.max(1, sp * 0.6)); const w = g.weather, cl = g.world.climate(c.x, c.z), warm = clamp((cl.t - 0.64) / 0.08, 0, 1), want = [0, 1, 2, 3].map((i) => (g.season === i ? 1 : 0) * (1 - warm)); want[g.season === 0 ? 0 : 1] += warm; // hot lands stay green, then turn gold in the dry months
    ['x', 'y', 'z', 'w'].forEach((a, i) => (s[a] += (want[i] - s[a]) * k)); const lie = Math.max(w.snow * (1 - warm), clamp(0.8 - cl.t * 4, 0, 0.5) * (g.season === 1 ? 0 : 1), w.cold > 0.6 ? 0.7 : 0); U.uSnow.value = clamp(U.uSnow.value + (lie - U.uSnow.value) * k, 0, 1); const parch = warm * (cl.m < 0.62 ? [0.1, 0, 0.22, 0.42][g.season] : 0); U.uLush.value += (warm * [0.35, 0.6, 0.1, 0][g.season] - U.uLush.value) * k; this.parch = (this.parch ?? parch) + (parch - (this.parch ?? parch)) * k; U.uHeat.value = Math.max(clamp((w.heat - 0.3) / 0.7, 0, 1), this.parch); U.uWet.value = U.uSnow.value > 0.3 ? 0 : w.wet; U.uRainy.value = w.rain; U.uWind.value = w.wind; U.uCloud.value = w.cloud; U.uTime.value += dt * Math.min(2, Math.max(0.35, sp)); U.uFlash.value = this.actors.flash;
    const p = this.mode === 'player' ? this.player : null; if (p) U.uCut.value.set(p.x, p.y, p.z, 1); else if (!title && c.dist < 60 && !this.actors.rooms.now) U.uCut.value.set(c.x, c.y - 1, c.z, 2); else U.uCut.value.w = 0;
    st.light(title ? 9.4 : g.sunHour, w, U.uCenter.value.x, c.y, U.uCenter.value.y, U.uRadius.value, this.actors.flash, c.dist, s.w); this.actors.update(this.paused ? 0.0001 : dt, { speed: sp, dist: c.dist, y: c.y, camY: st.camera.position.y, yaw: c.yaw, selected: this.sel?.p, player: p });
    this.cursor(dt, p); st.lens.uniforms.uBlur.value = st.q.blur * (p ? 0.55 : 1); this.ui.frame((x, y, z) => this.project(x, y, z), dt); this.sound.update(g, U.uNight.value > 0.5, c, dt); if (!title) this.discover(dt); this.actors.phys.rip.step(st.renderer, this.paused ? 0 : dt * Math.min(2, sp), c.x, c.z, g.world); st.render(p ?? (this.follow && this.sel && !this.actors.rooms.now ? { x: this.sel.p.x, y: g.world.groundAt(Math.floor(this.sel.p.x), Math.floor(this.sel.p.z)) + 1, z: this.sel.p.z } : null)); st.reflect(this.terrain);
    if (!title && performance.now() - this.lastSave > 180000) { this.lastSave = performance.now(); this.save(); }
  }
  // The journal fills itself with whatever you come across.
  discover(dt) {
    if ((this.discT = (this.discT ?? 6) - dt) > 0) return; this.discT = 1; const s = this.game.seen, W = this.game.world, x = Math.floor(this.cam.x), z = Math.floor(this.cam.z), k = this.actors.wild.near; let land = W.biome(x, z);
    for (const f of W.fallsNear(x, z, 60)) if (!s.l.falls) land = 'falls';
    if (LANDS[land] && !s.l[land]) { s.l[land] = 1; this.ui.found(LANDS[land], Object.keys(s.l).length, Object.keys(LANDS).length, true); } else if (k && !s.a[k]) { s.a[k] = 1; this.ui.found(ANIMALS[k].name, Object.keys(s.a).length, Object.keys(ANIMALS).length); } else return;
    this.discT = 7; this.sound.discover(); this.ui.journal(null);
  }
  cursor(dt, p) {
    this.ring.visible = this.disc.visible = false; if (p) { const h = this.aim(); if (p.reach(h)) { this.ring.visible = true; this.ring.position.set(h.x + 0.5, h.y + 0.5, h.z + 0.5); this.ring.material.opacity = this.digging ? 0.3 + (this.digP || 0) * 0.5 : 0.28; } return; }
    if (this.mode !== 'god' || !this.tool) return; const h = this.aim(); if (!h) return; const land = ['raise', 'lower', 'forest', 'flowers'].includes(this.tool); this.disc.visible = true; this.disc.position.set(h.x + 0.5, this.game.world.groundAt(h.x, h.z) + 1.3, h.z + 0.5); this.disc.scale.setScalar(land ? 4.6 : 9);
    if (this.painting && (this.brushT -= dt) <= 0) { if (land) { this.game.brush(this.tool, h.x, h.z); this.brushT = this.tool === 'forest' ? 0.3 : 0.14; } else { this.game.unleash(this.tool, h.x, h.z); this.painting = false; this.tool = null; this.ui.dock(); } }
  }
}
window.app = new App();
