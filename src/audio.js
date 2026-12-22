// All sound is synthesised, so the game ships without audio files.
export class Sound {
  constructor() { this.on = localStorage.getItem('th.sound') !== '0'; this.last = {}; }
  start() {
    if (this.ctx) return; const C = (this.ctx = new AudioContext()), m = (this.master = C.createGain()); m.gain.value = this.on ? 0.5 : 0; const cp = C.createDynamicsCompressor(); m.connect(cp).connect(C.destination);
    const n = C.createBuffer(1, C.sampleRate * 3, C.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.noise = n;
    const loop = (type, f, q) => { const s = C.createBufferSource(); s.buffer = n; s.loop = true; const b = C.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = C.createGain(); g.gain.value = 0; s.connect(b).connect(g).connect(m); s.start(); return { b, g }; };
    this.wind = loop('bandpass', 320, 0.7); this.rain = loop('highpass', 2600, 0.3); this.fire = loop('bandpass', 900, 1.2);
    const dl = C.createDelay(1), fb = C.createGain(), wet = C.createGain(); dl.delayTime.value = 0.42; fb.gain.value = 0.45; wet.gain.value = 0.5; dl.connect(fb).connect(dl); dl.connect(wet).connect(m); this.echo = dl; this.nextNote = C.currentTime + 1; this.step = 0;
  }
  toggle() { this.on = !this.on; localStorage.setItem('th.sound', this.on ? '1' : '0'); if (this.master) this.master.gain.setTargetAtTime(this.on ? 0.5 : 0, this.ctx.currentTime, 0.1); return this.on; }
  tone(f, t, len, vol, type = 'triangle', echo = true) { const C = this.ctx, o = C.createOscillator(), g = C.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(0.03, len * 0.2)); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g); g.connect(this.master); if (echo) g.connect(this.echo); o.start(t); o.stop(t + len + 0.05); }
  hit(f, len, vol, type = 'bandpass') { const C = this.ctx, t = C.currentTime, s = C.createBufferSource(); s.buffer = this.noise; const b = C.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = 1.4; const g = C.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(b).connect(g).connect(this.master); s.start(t, Math.random() * 2); s.stop(t + len + 0.02); }
  tick(k) { if (!this.ctx || !this.on) return; const t = performance.now(); if (t - (this.last[k] || 0) < 90) return; this.last[k] = t; if (k === 'place') this.hit(900 + Math.random() * 500, 0.06, 0.1); else if (k === 'dig') this.hit(420 + Math.random() * 200, 0.1, 0.16); else if (k === 'crack') this.hit(300, 0.16, 0.22); else if (k === 'fell') { this.hit(200, 0.5, 0.25, 'lowpass'); this.hit(1800, 0.4, 0.06); } }
  chime(n = 1) { if (!this.ctx || !this.on) return; const t = this.ctx.currentTime; [523, 659, 784, 1047].slice(0, 2 + n).forEach((f, i) => this.tone(f, t + i * 0.09, 0.9, 0.06)); }
  fanfare() { if (!this.ctx || !this.on) return; const t = this.ctx.currentTime; [[262, 0], [330, 0.18], [392, 0.36], [523, 0.54], [659, 0.9], [784, 0.9], [1047, 1.3]].forEach(([f, d]) => this.tone(f, t + d, 1.8, 0.08)); }
  thunder() { if (!this.ctx || !this.on) return; this.hit(1200, 0.25, 0.4); setTimeout(() => this.hit(110, 2.6, 1, 'lowpass'), 120); }
  update(g, night) {
    if (!this.ctx || !this.on) return; const C = this.ctx, t = C.currentTime, w = g.weather, snowy = g.season === 3; this.wind.g.gain.setTargetAtTime(0.02 + w.wind * 0.22, t, 0.5); this.wind.b.frequency.setTargetAtTime(260 + w.wind * 380 + Math.sin(t * 0.7) * 80, t, 0.5); this.rain.g.gain.setTargetAtTime(snowy ? 0 : w.rain * 0.09, t, 0.5); this.fire.g.gain.setTargetAtTime(Math.min(0.12, g.fires.length * 0.025), t, 0.4);
    if (!night && !snowy && w.rain < 0.2 && Math.random() < 0.006) { const f = 2200 + Math.random() * 1600; for (let i = 0; i < 3; i++) this.tone(f * (1 + (i % 2) * 0.12), t + i * 0.09, 0.08, 0.018, 'sine'); } if (night && !snowy && Math.random() < 0.02) this.tone(4200, t, 0.05, 0.006, 'square', false);
    // slow music that changes colour with the ages
    if (t > this.nextNote) { const S = [[0, 3, 5, 7, 10], [0, 2, 5, 7, 10], [0, 2, 4, 7, 9], [0, 2, 3, 7, 9], [0, 2, 4, 7, 11], [0, 3, 5, 7, 8], [0, 4, 7, 9, 11], [0, 2, 4, 7, 11], [0, 2, 6, 7, 11]][g.home.age], root = [110, 116.5, 130.8, 123.5, 130.8, 110, 116.5, 130.8, 138.6][g.home.age], n = this.step++; if (n % 8 === 0) for (const k of [0, 2, 3]) this.tone(root * 2 ** ((S[(k + (n >> 3) % 3) % 5]) / 12), t, 6.5, 0.028, 'sine'); if (Math.random() < 0.62) this.tone(root * 2 ** ((S[(Math.random() * 5) | 0] + 12 * (1 + ((Math.random() * 2) | 0))) / 12), t, 2.2, 0.032, g.home.age > 5 ? 'sine' : 'triangle'); this.nextNote = t + 0.62; }
  }
}
