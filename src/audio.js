// Sound. Nature and effects are synthesised, and the game composes its own quiet music as you play.
// Put your own tracks in src/music and they replace the composed music (see src/music/README.md).
const TRACKS = Object.values(import.meta.glob('./music/*.{mp3,ogg,m4a,wav,flac}', { eager: true, query: '?url', import: 'default' }));
const hz = (n) => 440 * 2 ** ((n - 69) / 12), pick = (a) => a[(Math.random() * a.length) | 0], num = (k, d) => { const v = parseFloat(localStorage.getItem(k)); return v >= 0 && v <= 1 ? v : d; };
// Chords as semitones above the key. Every set loops gently and never insists on resolving.
const SONGS = [
  [[0, 7, 16, 23], [9, 16, 24, 28], [5, 12, 21, 24], [7, 14, 19, 26]], [[0, 7, 16, 19], [5, 12, 16, 21], [9, 16, 19, 24], [5, 12, 21, 28]],
  [[9, 16, 24, 26], [5, 12, 21, 28], [0, 7, 16, 23], [7, 14, 19, 24]], [[0, 7, 14, 16], [4, 11, 19, 26], [5, 12, 21, 28], [7, 12, 19, 26]], [[5, 12, 21, 28], [7, 14, 19, 28], [4, 11, 19, 26], [9, 16, 24, 31]],
];
const PENTA = [0, 2, 4, 7, 9];
// Overtones and ring time: the instrument grows up with the village.
const VOICE = [{ h: [1, 0.05, 0.22, 0.02], r: 1.9 }, { h: [1, 0.4, 0.12, 0.05], r: 2.6 }, { h: [1, 0.28, 0.1, 0.06, 0.02], r: 3.8 }, { h: [1, 0.08, 0.02, 0.1], r: 4.4 }];
export class Sound {
  constructor() { this.on = localStorage.getItem('th.sound') !== '0'; this.vol = { music: num('th.music', 0.7), nature: num('th.nature', 0.7) }; this.last = {}; }
  start() {
    if (this.ctx) return; const C = (this.ctx = new AudioContext()), G = (v, to) => { const g = C.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }; const cp = C.createDynamicsCompressor(); cp.connect(C.destination); this.master = G(this.on ? 0.6 : 0, cp);
    this.fx = G(this.vol.nature, this.master); this.bus = G(this.vol.music, this.master); const soft = C.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = 3200; soft.connect(this.bus); this.song = soft;
    const n = C.createBuffer(1, C.sampleRate * 3, C.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.noise = n;
    // a large, soft hall
    const len = Math.floor(C.sampleRate * 4.5), ir = C.createBuffer(2, len, C.sampleRate); for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); let lp = 0; for (let i = 0; i < len; i++) { const k = i / len; lp += (Math.random() * 2 - 1 - lp) * (0.5 - 0.42 * k); q[i] = lp * (1 - k) ** 3; } } const hall = C.createConvolver(); hall.buffer = ir; hall.connect(this.bus); this.hall = G(0.55, hall); const fxHall = C.createConvolver(); fxHall.buffer = ir; fxHall.connect(G(0.5, this.fx)); this.echo = fxHall;
    this.waves = VOICE.map((v) => C.createPeriodicWave(new Float32Array(v.h.length + 1), new Float32Array([0, ...v.h])));
    const loop = (type, f, q) => { const s = C.createBufferSource(); s.buffer = n; s.loop = true; const b = C.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = G(0, this.fx); s.connect(b).connect(g); s.start(0, Math.random() * 2); return { b, g }; };
    this.wind = loop('bandpass', 300, 0.6); this.rain = loop('highpass', 2400, 0.3); this.fire = loop('bandpass', 900, 1.2); this.falls = loop('lowpass', 900, 0.4); this.leaves = loop('bandpass', 2600, 0.5);
    this.nextBar = C.currentTime + 2.5; this.bar = 0; this.compose(); if (TRACKS.length) this.playTrack();
  }
  toggle() { this.on = !this.on; localStorage.setItem('th.sound', this.on ? '1' : '0'); if (this.master) this.master.gain.setTargetAtTime(this.on ? 0.6 : 0, this.ctx.currentTime, 0.1); this.level(); return this.on; }
  setVol(k, v) { this.vol[k] = v; localStorage.setItem('th.' + k, v); if (this.ctx) (k === 'music' ? this.bus : this.fx).gain.setTargetAtTime(v, this.ctx.currentTime, 0.1); this.level(); }
  level() { if (this.track) this.track.volume = this.on ? this.vol.music * (this.fade ?? 1) : 0; }
  // ---- your own tracks
  playTrack() {
    if (!this.queue?.length) this.queue = [...TRACKS].sort(() => Math.random() - 0.5); const a = (this.track = new Audio(this.queue.pop())); this.fade = 0; this.level(); a.play().catch(() => {});
    const again = (s) => { clearTimeout(this.gap); this.gap = setTimeout(() => this.playTrack(), s * 1000); }; a.onended = () => again(12 + Math.random() * 25); a.onerror = () => again(30);
  }
  // ---- the composer: pick a key, chords and one small tune, play it with variations, then let nature have a while
  compose() {
    this.key = pick([48, 50, 51, 53, 55, 45]); this.chords = pick(SONGS); this.bars = 16 + 4 * ((Math.random() * 3) | 0); this.bar = 0; const phrase = () => { let p = 5 + ((Math.random() * 4) | 0); return [0, 1.5, 2, 3, 4, 5, 6, 7].filter((_, i) => i === 0 || Math.random() < 0.46).map((b) => { p = Math.max(3, Math.min(12, p + pick([-2, -1, -1, 0, 1, 1, 2]))); return [b, p]; }); }; const A = phrase(), B1 = phrase(), C1 = phrase(); this.tune = [A, B1, A, C1];
  }
  note(n, t, vol, voice, long = 1) { const C = this.ctx, v = VOICE[voice], o = C.createOscillator(), g = C.createGain(), len = v.r * long; o.setPeriodicWave(this.waves[voice]); o.frequency.value = hz(n); o.detune.value = Math.random() * 6 - 3; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.014); g.gain.exponentialRampToValueAtTime(vol * 0.32, t + len * 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g); g.connect(this.song); g.connect(this.hall); o.start(t); o.stop(t + len + 0.05); }
  pad(n, t, len, vol) { const C = this.ctx; for (const d of [-5, 5]) { const o = C.createOscillator(), g = C.createGain(); o.type = 'sine'; o.frequency.value = hz(n); o.detune.value = d; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + len * 0.4); g.gain.linearRampToValueAtTime(vol * 0.75, t + len * 0.8); g.gain.linearRampToValueAtTime(0, t + len * 1.35); o.connect(g); g.connect(this.song); g.connect(this.hall); o.start(t); o.stop(t + len * 1.4); } }
  music(g, night) {
    const C = this.ctx, t = Math.max(this.nextBar, C.currentTime + 0.05), beat = night ? 1.02 : g.season === 3 ? 0.94 : 0.86, len = beat * 8, a = g.home.age, voice = night || g.season === 3 ? 3 : a < 2 ? 0 : a < 5 ? 1 : 2, ch = this.chords[this.bar % 4], end = this.bar >= this.bars - 2, intro = this.bar < 2;
    ch.forEach((s, i) => this.pad(this.key + s - (i ? 0 : 12), t, len, i ? 0.016 : 0.026));
    // slow broken chord under the tune
    const arp = [0, 1, 2, 3, 2, 1]; if (!end) for (let i = 0; i < 6; i++) if (i < 2 || Math.random() < (night ? 0.45 : 0.75)) this.note(this.key + ch[arp[i]], t + beat * (i * 1.33) + Math.random() * 0.03, 0.03, voice); if (end) this.note(this.key + ch[0], t, 0.035, voice, 1.6);
    if (!intro && !end && this.bar % 8 !== 7) for (const [b, p] of this.tune[this.bar % 4]) { if (night && Math.random() < 0.3) continue; const q = p + (this.bar >= 8 && Math.random() < 0.2 ? 1 : 0); this.note(this.key + 12 + PENTA[q % 5] + 12 * ((q / 5) | 0) - 12, t + b * beat + Math.random() * 0.025, b ? 0.045 : 0.055, voice, 1.25); }
    this.bar++; this.nextBar = t + len; if (this.bar >= this.bars) { this.compose(); this.nextBar += 14 + Math.random() * 16; }
  }
  // ---- effects
  tone(f, t, len, vol, type = 'sine', echo = true) { const C = this.ctx, o = C.createOscillator(), g = C.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(0.03, len * 0.2)); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g); g.connect(this.fx); if (echo) g.connect(this.echo); o.start(t); o.stop(t + len + 0.05); return o; }
  hit(f, len, vol, type = 'bandpass') { const C = this.ctx, t = C.currentTime, s = C.createBufferSource(); s.buffer = this.noise; const b = C.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = 1.2; const g = C.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(b).connect(g).connect(this.fx); s.start(t, Math.random() * 2); s.stop(t + len + 0.02); }
  tick(k) { if (!this.ctx || !this.on) return; const t = performance.now(); if (t - (this.last[k] || 0) < 110) return; this.last[k] = t; if (k === 'place') this.hit(700 + Math.random() * 350, 0.07, 0.06); else if (k === 'dig') this.hit(380 + Math.random() * 160, 0.1, 0.09); else if (k === 'crack') this.hit(300, 0.16, 0.14); else if (k === 'fell') { this.hit(120, 0.9, 0.3, 'lowpass'); this.hit(1500, 0.7, 0.05); this.hit(420, 0.25, 0.08); } else if (k === 'thud') this.hit(110, 0.4, 0.12, 'lowpass'); else if (k === 'splash') { this.hit(900, 0.35, 0.05); this.hit(2400, 0.5, 0.02); } else if (k === 'creak') for (let i = 0; i < 5; i++) setTimeout(() => this.hit(240 + i * 46 + Math.random() * 60, 0.09, 0.035), i * 130 + Math.random() * 60); }
  // Battle, kept low and soft: distant rather than frightening.
  war(k, near = 1) {
    if (!this.ctx || !this.on || near < 0.03) return; const now = performance.now(), key = 'w' + k; if (now - (this.last[key] || 0) < (k === 'horn' ? 900 : 70)) return; this.last[key] = now; const t = this.ctx.currentTime, v = 0.25 + near * 0.75;
    if (k === 'clash') { this.hit(3200 + Math.random() * 1500, 0.09, 0.05 * v); this.tone(1500 + Math.random() * 900, t, 0.22, 0.008 * v, 'triangle'); } else if (k === 'knock') this.hit(650, 0.08, 0.09 * v); else if (k === 'arrow') this.hit(2300, 0.16, 0.022 * v); else if (k === 'musket') { this.hit(900, 0.22, 0.17 * v); this.hit(180, 0.35, 0.16 * v, 'lowpass'); } else if (k === 'bullet') this.hit(1300, 0.09, 0.1 * v);
    else if (k === 'ball' || k === 'shell' || k === 'boom') { this.hit(95, 1.1, 0.5 * v, 'lowpass'); this.hit(500, 0.25, 0.1 * v); } else if (k === 'rocket') this.hit(800, 0.9, 0.09 * v); else if (k === 'beam') { const o = this.tone(1500, t, 0.24, 0.018 * v, 'triangle'); o.frequency.exponentialRampToValueAtTime(420, t + 0.2); } else if (k === 'thud') this.hit(150, 0.45, 0.3 * v, 'lowpass'); else if (k === 'horn') [0, 7, 12].forEach((n, i) => { this.tone(hz(43 + n), t + i * 0.42, i === 2 ? 1.7 : 0.55, 0.035 * v, 'triangle'); this.tone(hz(43 + n) * 2, t + i * 0.42, i === 2 ? 1.5 : 0.5, 0.012 * v, 'triangle'); }); else if (k === 'crowd') for (let i = 0; i < 6; i++) setTimeout(() => this.hit(480 + Math.random() * 400, 0.8, 0.05), i * 170);
  }
  // Trains and ships: soft enough to live beside.
  rail(k, near = 1) {
    if (!this.ctx || !this.on || near < 0.05) return; const now = performance.now(); if (now - (this.last['r' + k] || 0) < 90) return; this.last['r' + k] = now; const t = this.ctx.currentTime;
    if (k === 'chuff') { this.hit(420, 0.16, 0.05 * near); this.hit(1500, 0.1, 0.012 * near); } else if (k === 'clack') { this.hit(300, 0.06, 0.05 * near); setTimeout(() => this.hit(340, 0.06, 0.04 * near), 120); } else if (k === 'whistle') for (const [n, d] of [[0, 0.28], [0.36, 0.9]]) for (const f of [587, 740, 880]) this.tone(f, t + n, d, 0.012 * near, 'triangle'); else if (k === 'horn') for (const f of [98, 147]) this.tone(f, t, 1.7, 0.05 * near, 'triangle'); else if (k === 'bell') for (const n of [0, 0.5]) this.tone(988, t + n, 1.2, 0.02 * near); else if (k === 'prop') { this.hit(190, 0.3, 0.03 * near); this.tone(82, t, 0.4, 0.012 * near, 'sawtooth'); } else if (k === 'jet') { this.hit(900, 1.6, 0.03 * near); this.hit(180, 1.6, 0.05 * near, 'lowpass'); } else if (k === 'rotor') this.hit(130, 0.1, 0.07 * near, 'lowpass'); else if (k === 'hum') for (const f of [110, 165]) this.tone(f, t, 1.2, 0.012 * near, 'sine'); else if (k === 'chime') this.bells([76, 72, 79], 0.02 * near, 0.22);
  }
  bells(list, vol, gap) { if (!this.ctx || !this.on) return; const t = this.ctx.currentTime; list.forEach((n, i) => { this.tone(hz(n), t + i * gap, 1.9, vol); this.tone(hz(n + 12), t + i * gap, 0.9, vol * 0.25); }); }
  chime(n = 1) { const k = this.key ?? 48; this.bells([24, 28, 31, 36].slice(0, 2 + n).map((s) => s + k), 0.035, 0.13); }
  discover() { const k = this.key ?? 48; this.bells([k + 24, k + 31, k + 33, k + 40], 0.04, 0.16); }
  fanfare() { const k = this.key ?? 48; this.bells([12, 19, 24, 28, 31, 36].map((s) => s + k), 0.055, 0.26); }
  thunder(v = 1) { if (!this.ctx || !this.on) return; if (v === 1) this.hit(700, 0.3, 0.16); setTimeout(() => this.hit(v < 1 ? 80 : 100, 3 + (1 - v) * 2, 0.7 * v, 'lowpass'), 160 + (1 - v) * 900); }
  update(g, night, cam, dt) {
    const C = this.ctx; if (!C || !this.on) return; const t = C.currentTime, w = g.weather, cold = w.snow > 0.4, set = (n, v, s = 0.8) => n.g.gain.setTargetAtTime(v, t, s);
    set(this.wind, 0.012 + w.wind * 0.15); this.wind.b.frequency.setTargetAtTime(240 + w.wind * 340 + Math.sin(t * 0.3) * 60, t, 0.8); set(this.rain, w.snowing ? 0 : w.rain * 0.06); set(this.fire, Math.min(0.09, g.fires.length * 0.02)); set(this.leaves, cold ? 0 : (0.004 + w.wind * 0.02) * (1 + Math.sin(t * 0.23)));
    if ((this.fallT = (this.fallT ?? 0) - dt) < 0) { this.fallT = 0.5; let v = 0; for (const f of g.world.fallsNear(cam.x, cam.z, 120)) v = Math.max(v, 1 - Math.hypot(f.x - cam.x, f.z - cam.z) / 120); set(this.falls, v * v * 0.16 * Math.min(1, 110 / cam.dist)); }
    if (!night && !cold && w.rain < 0.2 && Math.random() < dt * 0.3) { const f = 2000 + Math.random() * 1500, n = 2 + ((Math.random() * 4) | 0), up = Math.random() < 0.5 ? 1.12 : 0.9, pan = Math.random() * 0.012 + 0.004; for (let i = 0; i < n; i++) { const o = this.tone(f * (i % 2 ? up : 1), t + i * 0.13, 0.1, pan); o.frequency.linearRampToValueAtTime(f * 1.08, t + i * 0.13 + 0.09); } }
    if (night && !cold && Math.random() < dt * 0.9) for (let i = 0; i < 3; i++) this.tone(3900, t + i * 0.055, 0.04, 0.0035, 'triangle', false); if (night && Math.random() < dt * 0.03) { this.tone(415, t, 0.4, 0.014); this.tone(370, t + 0.55, 0.7, 0.014); }
    if (this.track) { if (this.fade < 1) { this.fade = Math.min(1, this.fade + dt / 5); this.level(); } } else if (t > this.nextBar - 0.25) this.music(g, night);
  }
}
