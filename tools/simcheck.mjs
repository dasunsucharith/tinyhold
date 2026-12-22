// Fast-forwards the simulation without graphics, to check balance. Usage: npm run simcheck -- [minutes] [seed] [brief] [trouble] [home land]
import { Game } from '../src/sim/game.js';
const brief = process.argv[4] === 'brief', reached = [];
const mins = +(process.argv[2] || 60), g = new Game(+(process.argv[3] || 7), null, process.argv[6]); if (process.argv[5]) g.trouble = process.argv[5];
let last = 0, t0 = performance.now();
const wall = performance.now();
for (let i = 0; i < mins * 600; i++) {
  if (i % 600 === 0 && performance.now() - wall > 50000) { console.log(`stopped at minute ${i / 600} after 50 s`); break; }
  g.step(0.1); g.events.length = 0;
  if (g.home.age >= reached.length) reached.push(Math.round(i / 600));
  if (i % 3000 === 0 && !brief) { const v = g.home, jobs = {}; for (const p of v.people) jobs[p.job] = (jobs[p.job] || 0) + 1; console.log(`${(i / 600).toFixed(0).padStart(4)}m age ${v.age} ${v.year().padStart(8)} pop ${v.pop}/${v.beds()} food ${v.food | 0} wood ${v.wood | 0} stone ${v.stone | 0} bld ${v.buildings.filter((b) => b.done).length}/${v.buildings.length} roads ${v.roads.length} tech ${v.techs.length} study ${v.study?.key ?? '-'} d${v.deaths} b${v.births} | nb ${g.villages.slice(1).map((q) => `${q.name} ${q.pop} a${q.age}`)} | ${JSON.stringify(jobs)} ${((performance.now() - t0) / 300).toFixed(1)}ms/s`); t0 = performance.now(); }
}
const v = g.home, w = v.buildings.filter((b) => b.role === 'wonder');
console.log(`seed ${process.argv[3] || 7}: ages reached at minute ${reached.join(', ')} | now ${v.year()} pop ${v.pop} buildings ${v.buildings.length} wonders ${w.filter((b) => b.done).length}/${w.length} days of food ${(v.food / v.pop) | 0}`);
for (const b of w.filter((q) => !q.done)) console.log(`  unfinished wonder of age ${b.wage}: ${b.repair ? 'under repair' : 'first build'}, ${b.ops.length - b.oi} blocks left, fire ${b.fire}, disasters so far ${JSON.stringify(v.scars)}`);
