// Sound: the mixing desk. Music lives in sound/score.js and sound/tunes.js, the sounds of the world in sound/world.js,
// and every instrument and effect is made from scratch in sound/synth.js. Your own tracks go in src/music.
import { Bank } from './sound/bank.js';
import { Score } from './sound/score.js';
import { WorldSound } from './sound/world.js';
const hz = (n) => 440 * 2 ** ((n - 69) / 12), num = (k, d) => { const v = parseFloat(localStorage.getItem(k)); return v >= 0 && v <= 1 ? v : d; };
export class Sound {
  constructor() { this.on = localStorage.getItem('th.sound') !== '0'; this.vol = { music: num('th.music', 0.7), nature: num('th.nature', 0.7), life: num('th.life', num('th.nature', 0.7)) }; this.last = {}; }
  start() {
    if (this.ctx) return; const C = (this.ctx = new AudioContext()), G = (v, to) => { const g = C.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }; const cp = C.createDynamicsCompressor(); cp.connect(C.destination); this.master = G(this.on ? 0.75 : 0, cp);
    this.bus = G(this.vol.music, this.master); this.song = G(3, this.bus);
    // everything outdoors goes through one filter, which closes when a building is entered
    this.outG = G(1, this.master); this.out = C.createBiquadFilter(); this.out.type = 'lowpass'; this.out.frequency.value = 19000; this.out.Q.value = 0.3; this.out.connect(this.outG); this.fx = G(this.vol.nature, this.out); this.life = G(this.vol.life, this.out); this.inner = G(this.vol.life, this.master); this.hands = G(2.6, this.life); this.room = G(2.6, this.inner);
    const n = C.createBuffer(1, C.sampleRate * 3, C.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.noise = n;
    // a large, soft hall
    const len = Math.floor(C.sampleRate * 4.5), ir = C.createBuffer(2, len, C.sampleRate); for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); let lp = 0; for (let i = 0; i < len; i++) { const k = i / len; lp += (Math.random() * 2 - 1 - lp) * (0.5 - 0.42 * k); q[i] = lp * (1 - k) ** 3; } } const hall = C.createConvolver(); hall.buffer = ir; hall.connect(this.bus); this.hall = G(1.5, hall); const fxHall = C.createConvolver(); fxHall.buffer = ir; fxHall.connect(G(0.5, this.life)); this.echo = fxHall;
    this.bank = new Bank(C); this.score = new Score(this); this.world = new WorldSound(this);
  }
  toggle() { this.on = !this.on; localStorage.setItem('th.sound', this.on ? '1' : '0'); if (this.master) this.master.gain.setTargetAtTime(this.on ? 0.75 : 0, this.ctx.currentTime, 0.1); this.level(); return this.on; }
  setVol(k, v) { this.vol[k] = v; localStorage.setItem('th.' + k, v); if (!this.ctx) return; const t = this.ctx.currentTime; for (const [n, g] of [['music', this.bus], ['nature', this.fx], ['life', this.life], ['life', this.inner]]) if (n === k) g.gain.setTargetAtTime(v, t, 0.1); this.level(); }
  level(x, z, ref) { if (x !== undefined) return this.world.ear(x, z, ref).g; const m = this.score?.now; if (m?.el) m.el.volume = this.on ? this.vol.music * (m.f ?? 0) : 0; }
  get playing() { return this.score?.now?.name ?? null; }
  get key() { const m = this.score?.now; return m?.ready ? 48 + (((m.t.key + m.shift) % 12) + 12) % 12 : 48; }
  at(name, x, z, o) { if (this.ctx && this.on) this.world.play(name, { x, z, ...o }); }
  // ---- effects
  tone(f, t, len, vol, type = 'sine', echo = true) { const C = this.ctx, o = C.createOscillator(), g = C.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(0.03, len * 0.2)); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g); g.connect(this.life); if (echo) g.connect(this.echo); o.start(t); o.stop(t + len + 0.05); return o; }
  hit(f, len, vol, type = 'bandpass') { const C = this.ctx, t = C.currentTime, s = C.createBufferSource(); s.buffer = this.noise; const b = C.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = 1.2; const g = C.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(b).connect(g).connect(this.life); s.start(t, Math.random() * 2); s.stop(t + len + 0.02); }
  tick(k, x, z) { if (!this.ctx || !this.on) return; const g = { place: 0.2, dig: 0.26, crack: 0.36, fell: 0.75, thud: 0.4, splash: 0.3, creak: 0.28, crash: 0.6 }[k] ?? 0.2; this.world.play(k, { ...(x === undefined ? { g: g * 0.3 } : { x, z, g }), ref: k === 'fell' || k === 'thud' ? 40 : 24, gap: k === 'creak' || k === 'fell' ? 60 : 85, wet: k === 'fell' ? 0.35 : 0.1 }); }
  // Battle, kept low and soft: distant rather than frightening.
  war(k, near = 1) {
    if (!this.ctx || !this.on || near < 0.03) return; const now = performance.now(), key = 'w' + k; if (now - (this.last[key] || 0) < (k === 'horn' ? 900 : 70)) return; this.last[key] = now; const t = this.ctx.currentTime, v = 0.25 + near * 0.75;
    if (k === 'clash') this.world.play('anvil', { g: 0.07 * v, rate: 1.15 + Math.random() * 0.5 }); else if (k === 'knock') this.hit(650, 0.08, 0.09 * v); else if (k === 'arrow') this.hit(2300, 0.16, 0.022 * v); else if (k === 'musket') { this.hit(900, 0.22, 0.17 * v); this.hit(180, 0.35, 0.16 * v, 'lowpass'); } else if (k === 'bullet') this.hit(1300, 0.09, 0.1 * v);
    else if (k === 'ball' || k === 'shell' || k === 'boom') this.world.play('boom', { g: 0.5 * v, wet: 0.4 }); else if (k === 'rocket') this.hit(800, 0.9, 0.09 * v); else if (k === 'beam') { const o = this.tone(1500, t, 0.24, 0.018 * v, 'triangle'); o.frequency.exponentialRampToValueAtTime(420, t + 0.2); } else if (k === 'thud') this.hit(150, 0.45, 0.3 * v, 'lowpass'); else if (k === 'horn') [0, 7, 12].forEach((n, i) => { this.tone(hz(43 + n), t + i * 0.42, i === 2 ? 1.7 : 0.55, 0.035 * v, 'triangle'); this.tone(hz(43 + n) * 2, t + i * 0.42, i === 2 ? 1.5 : 0.5, 0.012 * v, 'triangle'); }); else if (k === 'crowd') for (let i = 0; i < 3; i++) this.world.play('cheer', { g: 0.2, wait: i * 0.8, pan: i * 0.4 - 0.4 });
  }
  // Trains and ships: soft enough to live beside.
  rail(k, near = 1) {
    if (!this.ctx || !this.on || near < 0.05) return; const now = performance.now(); if (now - (this.last['r' + k] || 0) < 90) return; this.last['r' + k] = now; const t = this.ctx.currentTime;
    if (k === 'chuff' || k === 'clack') this.world.play(k, { g: 0.16 * near }); else if (k === 'whistle') this.world.play('whistle', { g: 0.1 * near, wet: 0.5 }); else if (k === 'horn') for (const f of [98, 147]) this.tone(f, t, 1.7, 0.05 * near, 'triangle'); else if (k === 'bell') for (const n of [0, 0.5]) this.tone(988, t + n, 1.2, 0.02 * near); else if (k === 'prop') { this.hit(190, 0.3, 0.03 * near); this.tone(82, t, 0.4, 0.012 * near, 'sawtooth'); } else if (k === 'jet') { this.hit(900, 1.6, 0.03 * near); this.hit(180, 1.6, 0.05 * near, 'lowpass'); } else if (k === 'rotor') this.hit(130, 0.1, 0.07 * near, 'lowpass'); else if (k === 'hum') for (const f of [110, 165]) this.tone(f, t, 1.2, 0.012 * near, 'sine'); else if (k === 'chime') this.bells([76, 72, 79], 0.02 * near, 0.22);
  }
  bells(list, vol, gap) { if (!this.ctx || !this.on) return; const t = this.ctx.currentTime; list.forEach((n, i) => { this.tone(hz(n), t + i * gap, 1.9, vol); this.tone(hz(n + 12), t + i * gap, 0.9, vol * 0.25); }); }
  chime(n = 1) { const k = this.key; this.bells([24, 28, 31, 36].slice(0, 2 + n).map((s) => s + k), 0.035, 0.13); }
  discover() { const k = this.key; this.bells([k + 24, k + 31, k + 33, k + 40], 0.04, 0.16); }
  fanfare() { const k = this.key; this.bells([12, 19, 24, 28, 31, 36].map((s) => s + k), 0.055, 0.26); }
  thunder(v = 1) { if (!this.ctx || !this.on) return; if (v === 1) this.hit(700, 0.3, 0.16); this.world.play('thunder', { g: 0.75 * v, wait: 0.12 + (1 - v) * 0.9, rate: v < 1 ? 0.85 : 1, wet: 0.3, nature: true }); }
  update(g, night, cam, dt, a, speed, title) {
    const C = this.ctx; if (!C || !this.on) return; const m = this.score.now; if (m?.el && m.f < 1) { m.f = Math.min(1, m.f + dt / 4); this.level(); } this.world.update(g, a, cam, dt, speed, night, title); this.score.update(g, night, title);
  }
}
