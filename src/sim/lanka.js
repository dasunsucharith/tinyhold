// Sri Lanka in blocks: verandah houses under clay tiles, stupas, bo tree terraces and nine great works from the island's own past.
// Shapes named here (stupa, rock, kandyan, court, viaduct, lotus...) are drawn by world/isle.js.
import { B } from '../world/blocks.js';
const lerp = (a, b, t) => a + (b - a) * t;
// Any turned shape: a profile of [radius, height, block, sharp?] around the middle of block (cx, cz).
export function turned(p, cx, cz, pts, sides = 24) {
  p.shape('turned', { cx, cz, pts, sides }, () => { for (let i = 0; i < pts.length - 1; i++) { const [r0, y0, id] = pts[i], [r1, y1] = pts[i + 1]; for (let y = Math.round(y0); y < Math.max(Math.round(y0) + (y1 > y0 + 0.4 ? 1 : 0), Math.round(y1)); y++) p.disc0(cx, y, cz, Math.max(0.4, lerp(r0, r1, (y - y0) / Math.max(0.5, y1 - y0)) - 0.3), id, true); } });
}
export function stupa(p, cx, y, cz, r, o = {}) {
  p.shape('stupa', { cx, y, cz, r, ...o }, () => { for (let k = 0; k < r * 1.4; k++) p.disc0(cx, y + k, cz, k < r * 0.42 ? r : r * Math.sqrt(Math.max(0.05, 1 - ((k - r * 0.42) / r) ** 2)), B.WHITE, true); for (let k = Math.round(r * 1.4); k < r * 2.8; k++) p.set(cx, y + k, cz, k > r * 2.2 ? B.GOLD : B.WHITE); });
}
export const kandyan = (p, x0, z0, x1, z1, y, o = {}) => p.shape('kandyan', { x0, z0, x1, z1, y, id: B.TERRA, ...o }, () => p.hip0(x0, z0, x1, z1, y, o.id ?? B.TERRA));
export const pillar = (p, x, z, y, h, id = B.TIMBER, r = 0.2) => p.shape('pole', { x, y, z, h, r0: r + 0.04, r1: r, id }, () => p.box(x, y, z, x, y + h - 1, z, id));
export const flags = (p, a, b, n = 9) => p.shape('pennants', { a, b, n }, () => { p.set(Math.round(a[0]), Math.round(a[1]) - 1, Math.round(a[2]), B.CLOTH); });
const rock = (p, o) => p.shape('rock', o, () => { for (let y = 0; y < o.h; y++) p.disc0(o.cx, o.y + y, o.cz, o.r * (1 - 0.18 * y / o.h), (y + (y >> 2)) % 3 ? o.id : o.id2, y < o.h - 1); });
// Half a circle of carved stone at the foot of the steps.
export const moonstone = (p, x, z, r) => turned(p, x, z, [[r, -0.1, B.STONE, 1], [r, 0.06, B.STONE, 1], [r * 0.82, 0.07, B.CONCRETE, 1], [r * 0.62, 0.075, B.STONE, 1], [r * 0.42, 0.08, B.CONCRETE, 1], [0.02, 0.085, B.CONCRETE, 1]], 18);

const homes = (p, a, S, r, body) => {
  if (a === 0) { // woven coconut leaves on a frame of sticks
    p.box(1, -1, 1, 7, -1, 7, B.CLAY); for (let y = 0; y < 3; y++) p.ring(1, y, 1, 7, 6, y === 1 ? B.HAY : B.THATCH); for (const x of [1, 7]) for (const z of [1, 6]) p.box(x, 0, z, x, 2, z, B.LOG); p.box(4, 0, 6, 4, 1, 6, B.PLANKD); p.gable(1, 1, 7, 6, 3, B.THATCH, B.HAY, true); p.set(2, 0, 7, B.LOG); p.smoke.push([4, 6, 4]);
    p.room = { x0: 1, z0: 1, x1: 7, z1: 6, y0: 0, fh: 3, floors: 1, door: 4 }; return;
  }
  const floors = a > 4 ? 2 : 1, h = body(p, S, r, 1, 1, 7, 5, floors, { shape: 'none' }), top = h.top, white = a > 4; p.box(0, -1, 0, 8, -1, 7, S.base);
  // the pila: a deep shaded verandah where half of life happens
  for (const x of [1, 3, 5, 7]) if (white) pillar(p, x, 7, 0, top, B.MARBLE, 0.22); else pillar(p, x, 7, 0, top, B.TIMBER, 0.14);
  if (white) { p.box(1, S.fh - 1, 6, 7, S.fh - 1, 7, B.PLANKD); for (const x of [2, 4, 6]) p.set(x, S.fh, 7, B.POST); } else for (const x of [1, 2, 6, 7]) if (a > 2) p.set(x, 0, 7, h.wall); else if (x === 2 || x === 6) p.set(x, 0, 6, h.wall);
  if (a > 2 && r.chance(0.35)) kandyan(p, 1, 1, 7, 7, top); else if (a > 2 && r.chance(0.4)) p.gable(1, 1, 7, 7, top, h.roof, h.wall, true); else p.hip(1, 1, 7, 7, top, h.roof);
  if (a > 2) p.set(3, Math.min(2, S.fh - 2), 6, B.LAMP); if (a < 3) { p.set(8, 0, 6, B.TERRA); p.set(0, 0, 6, B.HAY); }
};

const works = {
  store(p, a, S, r, body, base) { if (a < 5) return base(1); if (a > 5) return base(a); body(p, S, r, 1, 1, 7, 7, 3, { wall: B.WHITE, roof: B.ROOFGREEN, shape: 'gable', alongX: true }); p.set(0, 0, 8, B.HAY); p.set(8, 0, 8, B.PLANKD); p.set(8, 1, 8, B.PLANKD); },
  farm(p, a, S, r, body, base) {
    if (a > 6) return base(a); base(2); for (let x = 1; x < 12; x++) p.set(x, -1, 4, B.SKY); // water runs through the middle of the field
    for (const [x, z] of [[10, 1], [12, 1], [10, 3], [12, 3]]) p.box(x, 0, z, x, 3, z, B.LOG); p.box(10, 3, 1, 12, 3, 3, B.PLANK); p.hip(10, 1, 12, 3, 5, B.THATCH); p.box(10, 4, 1, 12, 4, 1, B.HAY); // the watch hut that keeps elephants honest
    p.crops = p.crops.filter(([x, , z]) => z !== 4 && !(x > 9 && z < 4));
  },
  learn(p, a, S, r, body, base) {
    if (a < 2) return base(a); const h = body(p, S, r, 4, 1, 9, 6, a > 6 ? 3 : 1, { door: 5, shape: a > 6 ? undefined : 'none' }); if (a < 7) kandyan(p, 4, 1, 9, 6, h.top, { id: a < 3 ? B.THATCH : B.TERRA });
    p.box(0, -1, 1, 3, -1, 7, B.SAND); stupa(p, 1, 0, 4, 1.5, a === 8 ? { tip: B.GLOW } : {}); moonstone(p, 5, 7, 1); for (const z of [1, 7]) p.set(1, 0, z, r.pick([B.FLOWERW, B.FLOWERP])); if (a > 2) flags(p, [4, h.top, 7], [1.5, 3.8, 4.5], 6);
  },
  hall(p, a, S, r, body, base) {
    if (a < 2 || a > 6) return base(a); const court = a > 4, h = body(p, S, r, 1, court ? 0 : 1, 9, 5, 1, { shape: 'none' }); p.box(0, -1, 0, 10, -1, 8, S.base);
    for (let x = 1; x <= 9; x += 2) if (x !== 5) pillar(p, x, 7, 0, h.top, a > 3 ? B.MARBLE : B.PLANKD, 0.24); for (const x of [4, 6]) pillar(p, x, 7, 0, h.top, a > 3 ? B.MARBLE : B.PLANKD, 0.2);
    if (court) { p.shape('court', { x0: 1, z0: 0, x1: 9, z1: 7, ix: 2, iz: 1.1, y: h.top, id: B.TERRA }, () => { p.box(1, h.top, 0, 9, h.top, 7, B.TERRA); p.ring(3, h.top + 1, 2, 7, 5, B.TERRA); }); p.box(4, h.top, 3, 6, h.top, 4, B.GRASS); p.set(4, h.top + 1, 3, B.FERN); p.set(6, h.top + 1, 4, B.ORCHID); } else kandyan(p, 1, 1, 9, 7, h.top, { grand: 1 });
    moonstone(p, 5, 8, 1.3); for (const x of [3, 7]) { p.set(x, 0, 8, B.LAMPPOST); p.set(x, 1, 8, B.LAMP); }
  },
  park(p, a, S, r) { // the bo tree in its white-walled terrace
    p.open = true; p.box(0, -1, 0, 8, -1, 8, B.SAND); p.box(4, -1, 7, 4, -1, 8, B.PAVE); p.box(1, 0, 1, 7, 0, 7, B.WHITE); p.box(2, 1, 2, 6, 1, 6, B.WHITE); p.box(3, 1, 3, 5, 1, 5, B.SAND); p.set(4, 0, 8, B.CONCRETE); p.set(4, 0, 7, B.CONCRETE); p.set(4, 1, 6, B.CONCRETE);
    for (let i = 1; i < 8; i++) { p.set(i, 1, 1, i % 2 ? B.POST : 0); if (Math.abs(i - 4) > 1) p.set(i, 1, 7, i % 2 ? B.POST : 0); p.set(1, 1, i, i % 2 ? B.POST : 0); p.set(7, 1, i, i % 2 ? B.POST : 0); }
    p.box(4, 2, 4, 4, 6, 4, B.LOG); for (const [x, z] of [[3, 4], [5, 4], [4, 3], [4, 5]]) { p.set(x, 5, z, B.LOG); p.set(x, 2, z, B.LOG); } for (const [x, y, z, q] of [[4, 7, 4, 2.9], [2, 6, 3, 2], [6, 6, 5, 2.1], [5, 6, 2, 1.9], [3, 6, 6, 1.8]]) p.dome0(x, y, z, q, r.chance(0.6) ? B.JLEAF2 : B.JLEAF, 0.75);
    for (const [x, z] of [[0.5, 0.5], [8.5, 0.5], [0.5, 8.5], [8.5, 8.5]]) { p.set(x | 0, 0, z | 0, B.LAMPPOST); p.set(x | 0, 1, z | 0, B.LAMPPOST); p.set(x | 0, 2, z | 0, a === 8 ? B.GLOW : B.LAMP); flags(p, [x, 3, z], [4.5, 6.2, 4.5], 7); }
    for (const x of [2, 3, 5, 6]) p.set(x, 0, 8, r.pick([B.FLOWERW, B.FLOWERP, B.FLOWERW, B.ORCHID]));
  },
};

const wonders = [
  (p) => { // Rock Shelter, where the first people of the island lived
    p.open = true; p.disc(8, -1, 8, 8, B.PATH); rock(p, { cx: 8, cz: 4, y: 0, r: 5.6, h: 9, id: B.HONEY, id2: B.HONEY2, lean: 3.4, s: 3 }); rock(p, { cx: 2, cz: 6, y: 0, r: 2.3, h: 5, id: B.STONE, id2: B.HONEY2, s: 5 }); rock(p, { cx: 14, cz: 5, y: 0, r: 2.6, h: 4, id: B.HONEY2, id2: B.HONEY, s: 8 });
    for (const [x, z] of [[7, 12], [9, 12], [8, 11], [8, 13]]) p.set(x, 0, z, B.STONE); p.set(8, 0, 12, B.EMBER); p.smoke.push([8, 3, 12]); for (const x of [4, 12]) p.box(x, 0, 11, x, 3, 11, B.LOG); p.box(5, 0, 14, 6, 0, 14, B.LOG); p.box(11, 0, 13, 11, 0, 14, B.LOG); p.set(4, 0, 9, B.FERN); p.set(13, 0, 9, B.FERN);
  },
  (p) => { // Stone Tombs: slabs on edge under great capstones, with clay jars beside them
    p.open = true; p.disc(8, -1, 8, 8, B.SAND); const T = [[8, 8, 1.55], [3, 4, 1], [13, 4, 1.05], [3, 12, 0.95], [13, 12, 1], [8, 2, 0.8], [8, 14, 0.8]];
    for (const [i, [x, z, k]] of T.entries()) { p.shape('tomb', { x: x + 0.5, z: z + 0.5, k, s: i }, () => { const h = Math.round(2.4 * k); for (const e of [-1, 1]) p.box(x + e, 0, z - 1, x + e, h - 1, z + 1, B.STONE); p.box(x - 1, h, z - 1, x + 1, h, z + 1, B.MOSS); }); turned(p, x + (i % 2 ? 2 : -2), z + (i ? 1 : 3), [[0.22, 0, B.TERRA], [0.5, 0.35, B.TERRA], [0.42, 0.75, B.TERRA], [0.2, 0.95, B.TERRA], [0.3, 1.05, B.TERRA, 1], [0.05, 1.05, B.CHAR, 1]], 10); }
  },
  (p) => { // Sky Rock Palace
    p.box(0, -1, 0, 16, -1, 16, B.SAND); p.box(0, 0, 0, 16, 0, 11, B.GRASS2); rock(p, { cx: 8, cz: 6, y: 0, r: 7, h: 27, id: B.HONEY, id2: B.HONEY2, lean: 1.2, s: 1, flat: 1 });
    p.shape('fresco', { cx: 8, cz: 6, r: 6.9, y: 12 }, () => p.set(13, 12, 11, B.OCHRE)); p.shape('paws', { x: 8.5, z: 13.2, y: 0 }, () => { p.box(4, 0, 12, 6, 1, 14, B.HONEY); p.box(10, 0, 12, 12, 1, 14, B.HONEY); }); p.shape('climb', { cx: 8, cz: 6, r: 7.1, h: 27 }, () => { for (let i = 0; i < 13; i++) p.set(8, i * 2, 13, B.IRON); });
    p.box(5, 27, 3, 11, 27, 9, B.LATERITE); p.box(6, 28, 4, 10, 30, 7, B.PLASTER); for (const x of [7, 9]) p.set(x, 29, 7, B.WINDOW); kandyan(p, 6, 4, 10, 7, 31); p.box(5, 28, 8, 7, 28, 9, B.SKY); p.set(11, 28, 9, B.LEAF2); p.set(11, 28, 3, B.LEAF2);
    for (const e of [0, 11]) { p.box(e, -1, 15, e + 5, -1, 16, B.SKY); p.box(e, 0, 14, e + 5, 0, 14, B.LATERITE); } p.box(7, -1, 12, 9, -1, 16, B.LATERITE);
  },
  (p) => { // Golden Stupa
    p.box(0, -1, 0, 16, 0, 16, B.WHITE); p.ring(0, 1, 0, 16, 16, B.WHITE); for (let i = 1; i < 16; i += 2) for (const e of [0, 16]) { p.set(i, 1, e, B.CONCRETE); p.set(e, 1, i, B.CONCRETE); } p.box(1, 1, 1, 15, 1, 15, B.SAND); p.box(7, 0, 16, 9, 1, 16, B.CONCRETE); stupa(p, 8, 2, 8, 6.1, { grand: 1 });
    for (const [x, z, sx, sz] of [[7, 15, 2, 0], [7, 1, 2, 0], [1, 7, 0, 2], [15, 7, 0, 2]]) { p.box(x, 2, z, x + sx, 4, z + sz, B.MARBLE); p.set(x + sx / 2, 5, z + sz / 2, B.GOLD); } // the four altars facing the four winds
    for (const x of [1, 15]) for (const z of [1, 15]) { p.box(x, 2, z, x, 4, z, B.LAMPPOST); p.set(x, 5, z, B.LAMP); flags(p, [x + 0.5, 5.6, z + 0.5], [8.5 + (x < 8 ? -1.1 : 1.1), 12.4, 8.5 + (z < 8 ? -1.1 : 1.1)], 11); } moonstone(p, 8, 17, 1.8);
  },
  (p) => { // Lakeside Temple
    p.box(0, -1, 0, 16, -1, 16, B.PAVE); p.box(0, -1, 13, 16, -1, 16, B.SKY); p.box(7, -1, 13, 9, 0, 16, B.CONCRETE); p.box(1, 0, 1, 15, 1, 11, B.WHITE); for (let y = 2; y < 7; y++) for (let x = 2; x <= 11; x++) for (const z of [2, 9]) p.set(x, y, z, x % 3 === 0 && y > 2 && y < 5 ? (z === 9 ? B.WINDOW : B.WHITE) : B.WHITE); for (let y = 2; y < 7; y++) for (let z = 2; z <= 9; z++) for (const x of [2, 11]) p.set(x, y, z, z % 3 === 0 && y > 2 && y < 5 ? B.WINDOW : B.WHITE);
    p.box(6, 2, 9, 7, 4, 9, B.TIMBER); kandyan(p, 2, 2, 11, 9, 7, { grand: 1 }); for (let y = 11; y < 14; y++) p.ring(5, y, 4, 8, 7, y === 12 ? B.TIMBER : B.WHITE); kandyan(p, 5, 4, 8, 7, 14, { id: B.GOLD, grand: 1 }); for (let x = 3; x <= 11; x += 2) pillar(p, x, 10, 2, 5, B.TIMBER, 0.2); p.shape('skirt', { x0: 2, z0: 9, x1: 11, z1: 11, y: 6, id: B.TERRA }, () => p.box(2, 6, 10, 11, 6, 11, B.TERRA));
    turned(p, 13, 9, [[2.7, 0, B.WHITE, 1], [2.7, 4.6, B.WHITE, 1], [3, 4.7, B.CONCRETE, 1], [3, 5, B.WHITE, 1], [2.3, 5, B.TIMBER, 1], [2.3, 7.4, B.TIMBER, 1], [3.6, 7.1, B.TERRA, 1], [2.1, 8.4, B.TERRA], [0.15, 11, B.GOLD], [0.26, 11.4, B.GOLD], [0.03, 12.4, B.GOLD]], 8);
    p.shape('cloudwall', { x0: 0, x1: 17, z: 12.3, y: 0 }, () => p.box(0, 0, 12, 16, 1, 12, B.WHITE)); p.set(8, 0, 12, 0); p.set(8, 1, 12, 0); for (const x of [6, 10]) { p.set(x, 1, 14, B.LAMP); p.set(x, 0, 14, B.LAMPPOST); } for (const x of [2, 4, 13, 15]) p.set(x, 0, 15, B.LILY);
  },
  (p) => { // Clock Lighthouse
    p.box(0, -1, 0, 16, -1, 16, B.PAVE); for (const [x0, x1] of [[0, 5], [11, 16]]) { for (let y = 0; y < 8; y++) for (let x = x0; x <= x1; x++) for (let z = 3; z <= 13; z++) if (x === x0 || x === x1 || z === 3 || z === 13) p.set(x, y, z, y === 7 || y === 3 ? B.CLOTH : (x + z) % 2 === 0 && y % 4 > 0 ? (y < 4 ? B.TIMBER : B.WINDOW) : B.OCHRE); p.hip(x0, 3, x1, 13, 8, B.TERRA); }
    p.box(5, 0, 5, 11, 1, 11, B.CONCRETE); for (let y = 2; y < 20; y++) p.ring(6, y, 6, 10, 10, y % 6 === 5 ? B.CLOTH : B.WHITE); p.box(8, 2, 10, 8, 4, 10, B.DOOR); for (const y of [8, 13]) for (const [x, z] of [[8, 6], [8, 10], [6, 8], [10, 8]]) p.set(x, y, z, B.WINDOW); p.box(5, 20, 5, 11, 20, 11, B.CLOTH); p.shape('clock', { cx: 8.5, cz: 8.5, y: 17.6, r: 1.6, o: 2.56 }, () => p.set(8, 17, 10, B.WHITE));
    turned(p, 8, 8, [[2.4, 21, B.WHITE, 1], [2.1, 24, B.WHITE, 1], [2.9, 24.1, B.CLOTH, 1], [2.9, 24.5, B.IRON, 1], [1.7, 24.5, B.LAMP, 1], [1.7, 27, B.LAMP, 1], [2.1, 27, B.ROOFGREEN, 1], [1.5, 28.4, B.ROOFGREEN], [0.2, 29.3, B.GOLD], [0.03, 31, B.GOLD]], 20); p.glow = { x: 8, y: 26, z: 8, r: 1.1 };
  },
  (p) => { // Nine Arch Bridge
    p.open = true; for (let z = 0; z <= 16; z++) for (let x = 0; x <= 16; x++) p.set(x, -1, z, B.GRASS2); for (const [x, s] of [[0.6, 2], [15.4, 6]]) { rock(p, { cx: x, cz: 7.6, y: 0, r: 2.9, h: 11, id: B.GRASS2, id2: B.MOSS, s }); rock(p, { cx: x, cz: 12, y: 0, r: 2.5, h: 4, id: B.GRASS2, id2: B.MOSS, s: s + 1 }); rock(p, { cx: x, cz: 3.4, y: 0, r: 2.5, h: 5, id: B.GRASS2, id2: B.MOSS, s: s + 2 }); }
    p.shape('viaduct', { n: 9, h: 13, z: 7, bow: 3 }, () => { for (let x = 0; x <= 16; x++) { p.box(x, 10, 7, x, 12, 9, B.LATERITE); if (x % 2 === 0) p.box(x, 0, 7, x, 9, 9, B.STONE); } }); p.shape('hilltrain', { h: 13, z: 7, bow: 3 }, () => p.box(3, 13, 8, 13, 14, 8, B.BLUE));
    for (const [x, z] of [[2, 12], [5, 14], [12, 13], [14, 11], [4, 2], [12, 2], [9, 14]]) { p.box(x, 0, z, x, 4, z, B.LOG); p.dome0(x, 5, z, 1.9, B.JLEAF2, 0.8); } for (const [x, z] of [[7, 12], [10, 12], [6, 3], [9, 3], [8, 15]]) p.set(x, 0, z, B.BUSH);
  },
  (p) => { // Lotus Tower
    p.disc(8, -1, 8, 8.4, B.PAVE); turned(p, 8, 8, [[7.6, 0, B.WHITE, 1], [7.2, 2.4, B.GLASSD, 1], [7.6, 2.5, B.WHITE, 1], [6.8, 3.4, B.WHITE], [3, 4, B.PAINTG, 1], [2, 8, B.PAINTG], [1.6, 20, B.PAINTG], [1.5, 34, B.PAINTG], [2.2, 36, B.PAINTG], [3.6, 37.4, B.GLASSD, 1], [4.2, 39.6, B.GLASSD, 1], [3.6, 41.6, B.WHITE, 1], [1.4, 43, B.WHITE], [0.5, 45, B.STEEL], [0.32, 50, B.RED], [0.2, 54, B.STEEL], [0.05, 55.5, B.STEEL]], 28);
    p.shape('lotus', { cx: 8, cz: 8, y: 35.6, r: 4.9, h: 8.6, n: 9, id: B.LOTUS, id2: B.LOTUSL, shut: 0.8 }, () => { for (let y = 36; y < 44; y++) p.disc0(8, y, 8, 4.6 - Math.abs(y - 40) * 0.5, B.LOTUS, true); }); p.shape('lotus', { cx: 8, cz: 8, y: 0.2, r: 8.3, h: 3.4, n: 12, id: B.LOTUSL, id2: B.WHITE, shut: 0.15 }, () => p.set(15, 1, 8, B.LOTUSL)); p.glow = { x: 8, y: 46, z: 8, r: 0.7 };
  },
  (p) => { // Lotus of Light
    p.disc(8, -1, 8, 8.4, B.WHITE); p.disc(8, 0, 8, 7.4, B.SKY); turned(p, 8, 8, [[2.2, 0, B.WHITE], [1.1, 4, B.WHITE], [0.8, 20, B.GLOW, 1], [0.9, 21, B.WHITE], [1.4, 24, B.WHITE]], 18); for (const [y, r, h, n, id, s] of [[1, 8, 4, 12, B.LOTUSL, 0.1], [22, 8.2, 8, 10, B.LOTUS, 0.25], [23, 6.6, 10, 9, B.LOTUSL, 0.5], [24, 4.4, 11, 7, B.WHITE, 0.75]]) p.shape('lotus', { cx: 8, cz: 8, y, r, h, n, id, id2: B.WHITE, shut: s }, () => { for (let k = 0; k < h; k++) p.disc0(8, Math.round(y + k), 8, r * (0.5 + 0.4 * k / h), id, true); });
    p.glow = { x: 8, y: 32, z: 8, r: 2.4 }; for (const [x, z] of [[3, 4], [13, 5], [4, 13], [12, 12]]) p.set(x, 1, z, B.LILY);
  },
];
// Returns true when Sri Lanka has its own way of building this.
export function lanka(role, p, a, S, r, body, base) {
  if (role === 'home') { if (a > 6) return false; homes(p, a, S, r, body); return true; }
  if (role === 'wonder') { wonders[a](p, r); return true; } if (!works[role]) return false; works[role](p, a, S, r, body, base); return true;
}
