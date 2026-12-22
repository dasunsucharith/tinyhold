// Planes over a battle. Each one comes in straight and low, does its work above the middle of the field, swings round and comes again.
export const LAP = [0, 0, 0, 0, 0, 0, 20, 13, 11], FALL = 0.9, STRIKECOST = { wood: 80, stone: 80 };
const REACH = 78, WIDE = 34, TAU = Math.PI * 2;

export const flies = (v) => v.age > 5 && v.has('motor');
export function scramble(f, v, s) { if (!flies(v)) return; f.air ??= []; for (let i = 0; i < 2; i++) f.air.push({ s, i, k: i ? 'bomber' : 'fighter', age: v.age, c: 7 + s * 3.4 + i * 1.6, n: -1 }); }
export function strike(f, v, s) { f.air ??= []; for (let i = 0; i < 3; i++) f.air.push({ s, i, k: 'bomber', age: v.age, c: f.t + 5.5 + i * 0.7, n: -1, once: true }); (f.called ??= [false, false])[s] = true; }

// Where a plane is at time t: across the field in a figure of eight, with a straight run in from far away before the first pass.
export function spot(f, p, t) {
  const w = TAU / LAP[p.age], u = (t - p.c) * w, line = u < 0 || p.once, a = f.id * 1.7 + p.s * 2.1 + (p.once ? 0.6 : 0), X = line ? u * REACH : Math.sin(u) * REACH, Y = (line ? u * WIDE : Math.sin(2 * u) * WIDE / 2) + (p.i - 0.5) * 5, dX = line ? REACH : Math.cos(u) * REACH, dY = line ? WIDE : Math.cos(2 * u) * WIDE, c = Math.cos(a), s = Math.sin(a), away = line ? Math.min(1, Math.abs(u)) : Math.abs(Math.sin(u));
  return { x: f.x + X * c - Y * s, z: f.z + X * s + Y * c, vx: (dX * c - dY * s) * w, vz: (dX * s + dY * c) * w, h: (p.k === 'bomber' ? 19 : 13) + p.i + away * 13, low: 1 - away };
}
export function airwar(G, f, P, dt, hurt) {
  void dt; const R = G.realm.rng; for (const [i, p] of f.air.entries()) {
    if (p.hit && f.t >= p.hit.t) { for (const [j, m] of f.men.entries()) if (m.s !== p.s && !m.out && P[j] && Math.hypot(P[j].x - p.hit.x, P[j].z - p.hit.z) < (p.k === 'bomber' ? 3.6 : 2.2)) hurt(m, p.k === 'bomber' ? 1.7 : 1.4); p.hit = null; }
    if (p.out !== undefined || (p.once && p.n === 0)) continue; const n = Math.floor((f.t + FALL - p.c) / (LAP[p.age] / 2)); if (n <= p.n || n < 0) continue; p.n = n;
    const foes = f.men.map((m, j) => [m, P[j]]).filter(([m, q]) => q && m.s !== p.s && !m.out).map(([, q]) => q); if (!foes.length) continue; const e = foes[Math.floor(R.next() * foes.length)], tx = e.x + (R.next() - 0.5) * 3, tz = e.z + (R.next() - 0.5) * 3, at = spot(f, p, f.t); p.hit = { t: f.t + FALL, x: tx, z: tz }; G.emit({ t: 'drop', f: f.id, i, k: p.k, age: p.age, x: at.x, z: at.z, h: at.h, tx, tz });
    const prey = f.air.filter((o) => o.s !== p.s && o.out === undefined && !(o.once && o.n === 0) && f.t > o.c - 2); if (prey.length && R.next() < (p.k === 'fighter' ? 0.22 : 0.06)) { const o = prey[Math.floor(R.next() * prey.length)]; o.out = f.t; }
  }
}
