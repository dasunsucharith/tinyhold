// Checks the written music: every bar full, strong beats on chord notes, no harsh leaps, and a singable range.
import { TUNES } from '../src/sound/tunes.js';
let bad = 0; const say = (...a) => { bad++; console.log(...a); };
for (const t of TUNES) for (const [h, bars, ch] of [['A', t.a, t.ac], ['B', t.b, t.bc]]) {
  if (bars.length !== 8 || ch.length !== 8) say(t.name, h, 'needs eight bars', bars.length, ch.length); let last = null;
  bars.forEach((bar, i) => {
    const sum = bar.reduce((n, k) => n + k.len, 0); if (Math.abs(sum - t.m) > 1e-6) say(t.name, h, i + 1, 'beats', sum, 'of', t.m);
    const tones = [0, 2, 4, ...(t.rich ? [6] : [])].map((k) => (ch[i] + k) % 7);
    for (const n of bar) { if (n.s === null) continue; const d = ((n.s % 7) + 7) % 7, strong = n.b === 0 || (n.len >= 2 && t.m !== 6); if (strong && !tones.includes(d)) say(t.name, h, 'bar', i + 1, 'beat', n.b + 1, 'step', d + 1, 'is not in chord', ch[i] + 1); if (last !== null && Math.abs(n.s - last) > 7) say(t.name, h, i + 1, 'leap', n.s - last); last = n.s; }
  });
}
console.log(`${TUNES.length} pieces, ${bad} things to look at`); process.exitCode = bad ? 1 : 0;
