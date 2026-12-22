// Checks the land: which landscapes appear, and that no waterfall leaks through its banks. Usage: node tools/landcheck.mjs
import { World, WL } from '../src/world/world.js';
import { B, SOLID } from '../src/world/blocks.js';
const count = {}, first = {}; let leaks = 0, falls = 0, bad = [];
for (const seed of [7, 23, 101, 4242, 777]) {
  const w = new World(seed);
  for (let z = -900; z <= 900; z += 12) for (let x = -900; x <= 900; x += 12) { const b = w.biome(x, z), d = Math.hypot(x, z); count[b] = (count[b] || 0) + 1; (first[b] ??= {})[seed] = Math.min(first[b][seed] ?? 1e9, Math.round(d)); }
  for (const f of w.fallsNear(0, 0, 420)) {
    falls++; let l = 0;
    for (let z = f.z - 46; z <= f.z + 46; z++) for (let x = f.x - 46; x <= f.x + 46; x++) for (let y = WL + 1; y <= f.l2 + 1; y++) if (w.get(x, y, z) === B.WATER) for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = w.get(x + a, y, z + c); if (!SOLID[n] && n !== B.WATER && n !== B.FALLS) l++; }
    if (l) bad.push([seed, f.x, f.z, f.dir, l]); leaks += l;
  }
}
console.log('landscapes', count); for (const b in first) console.log(b.padEnd(9), 'nearest to home per seed', Object.values(first[b]).join(' ')); console.log(`falls ${falls}, leaking faces ${leaks}`, JSON.stringify(bad.slice(0, 8)));
const w = new World(7), f = w.homeFall(); console.log(f); for (let z = f.z - 40; z < f.z + 24; z += 2) { let s = ''; for (let x = f.x - 40; x < f.x + 40; x++) { const g = w.groundAt(x, z); s += w.get(x, f.l1 + 1, z) === B.FALLS || w.get(x, f.l1, z) === B.FALLS ? '#' : w.isWater(x, z) ? '~' : w.get(x, g + 1, z) === B.WATER ? '=' : String.fromCharCode(97 + Math.min(25, Math.max(0, g - WL))); } console.log(s); }
const t = performance.now(); for (let i = 0; i < 60; i++) w.generate(i, 40); console.log('ms per chunk', ((performance.now() - t) / 60).toFixed(2));
