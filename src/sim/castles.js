// Where a ruler lives: a castle or palace for every nation, in three steps from the first chiefs to the last emperors.
// A plan stands on 17 x 17 with its gate at the front (+z). The hall is at the back, a courtyard lies between.
import { B } from '../world/blocks.js';
import { turned, kandyan, pillar, flags, moonstone } from './lanka.js';

const cloth = (p, x, y, z, w = 1, h = 3, id = B.RED) => p.shape('banner', { x, y, z, w, h, id }, () => p.set(x, y, z, id));
const slope = (p, o) => p.shape('slope', o, () => { for (let k = 0; k < o.h; k++) { const i = Math.floor(k / o.h * o.inset); p.ring(o.x0 + i, o.y + k, o.z0 + i, o.x1 - i, o.z1 - i, o.id); } p.box(o.x0 + Math.floor(o.inset), o.y + o.h - 1, o.z0 + Math.floor(o.inset), o.x1 - Math.floor(o.inset), o.y + o.h - 1, o.z1 - Math.floor(o.inset), o.id); });
const palm = (p, x, z, h = 7) => { p.box(x, 0, z, x, h, z, B.PLANK); p.set(x, h + 1, z, B.PALM); };
const tree = (p, x, z, id, h = 3, r = 1.8) => { p.box(x, 0, z, x, h, z, B.LOG); p.dome(x, h, z, r, id); };
// A round stone tower: a wider top storey with teeth, and a pointed roof if it has one.
function tower(p, x, z, r, h, id, cap, o = {}) {
  const t = [[r + 0.35, 0, o.foot ?? id, 1], [r, 1.6, id, 1], [r, h, id, 1], [r + 0.5, h + 0.7, id, 1], [r + 0.5, h + 2, id, 1]]; if (cap) t.push([r + 0.95, h + 1.9, cap, 1], [r * 0.45, h + 2 + r * 1.7, cap], [0.1, h + 2 + r * 3, B.GOLD, 1], [0.03, h + 3.2 + r * 3, B.GOLD]); else t.push([r - 0.1, h + 1.2, id, 1], [0.05, h + 1.2, id, 1]);
  turned(p, x, z, t, o.sides ?? 22); if (!cap) for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; p.set(Math.round(x + Math.cos(a) * r), Math.round(h + 2), Math.round(z + Math.sin(a) * r), id); }
}
// Walls round a courtyard: the two sides and the front, with teeth along the top and a gateway in the middle.
function walls(p, x0, x1, z0, z1, h, id, foot, teeth = true, gap = 1, head = 4) {
  for (let y = 0; y < h; y++) { const m = y ? id : foot; for (let z = z0; z <= z1; z++) { p.set(x0, y, z, m); p.set(x1, y, z, m); } for (let x = x0; x <= x1; x++) if (Math.abs(x - 8) > gap || y >= head) p.set(x, y, z1, m); }
  if (teeth) { for (let z = z0; z < z1; z += 2) { p.set(x0, h, z, id); p.set(x1, h, z, id); } for (let x = x0; x <= x1; x += 2) p.set(x, h, z1, id); }
}
const water = (p, z = 16) => { p.box(0, -1, z, 16, -1, z, B.SKY); p.box(7, -1, z, 9, -1, z, B.PLANKD); };
const beds = (p, r, L, set = [B.FLOWERR, B.FLOWERY, B.FLOWERW, B.FLOWERP]) => { for (const [x, z] of L) p.set(x, 0, z, r.pick(set)); };

const HOUSES = {
  temperate(p, a, S, r, body) {
    if (a < 3) { // a timber hall behind a palisade, then a pillared one under tiles
      const fine = a === 2; p.box(0, -1, 0, 16, -1, 16, fine ? B.PAVE : B.PATH); p.box(1, -1, 9, 6, -1, 14, B.GRASS); p.box(10, -1, 9, 15, -1, 14, B.GRASS);
      const h = body(p, S, r, 2, 1, 14, 7, 1, { wall: fine ? B.MARBLE : B.PLANK, roof: fine ? B.TERRA : B.THATCH, shape: 'gable', alongX: true }); for (const x of [2, 5, 11, 14]) p.box(x, 0, 8, x, h.top - 1, 8, fine ? B.MARBLE : B.LOG); p.box(2, h.top, 8, 14, h.top, 8, fine ? B.MARBLE : B.TIMBER);
      if (fine) { walls(p, 1, 15, 8, 14, 3, B.CLOTH, B.SANDSTONE, false); for (const x of [1, 6, 10, 15]) p.box(x, 0, 14, x, 5, 14, B.MARBLE); p.box(6, 6, 14, 10, 6, 14, B.TERRA); p.disc(4, 0, 11, 1.6, B.MARBLE, true); p.disc(4, 0, 11, 0.8, B.SKY); tree(p, 12, 11, B.LEAF2); }
      else { for (let x = 0; x <= 16; x++) if (Math.abs(x - 8) > 1) p.box(x, 0, 15, x, 3 + (x % 2), 15, B.LOG); for (let z = 3; z < 15; z++) for (const x of [0, 16]) p.box(x, 0, z, x, 3 + (z % 2), z, B.LOG); for (const x of [6, 10]) { p.box(x, 0, 15, x, 7, 15, B.LOG); cloth(p, x, 6, 16); } p.box(6, 5, 15, 10, 5, 15, B.TIMBER); p.box(12, 0, 11, 13, 1, 12, B.HAY); p.set(4, 0, 11, B.EMBER); }
      return;
    }
    if (a === 3) { // the stone castle: curtain walls, four towers, a keep and a moat
      p.box(0, -1, 0, 16, -1, 15, B.COBBLE); water(p); p.box(3, -1, 9, 6, -1, 12, B.GRASS); p.box(10, -1, 9, 13, -1, 12, B.GRASS); const h = body(p, S, r, 3, 1, 13, 7, 2, { wall: B.STONE, shape: 'none' });
      for (let x = 3; x <= 13; x += 2) { p.set(x, h.top + 1, 7, B.STONE); p.set(x, h.top + 1, 1, B.STONE); } p.box(3, h.top, 1, 13, h.top, 7, B.COBBLE); body(p, S, r, 6, 2, 10, 6, 0, { shape: 'none' }); for (let y = h.top + 1; y < h.top + 6; y++) p.ring(5, y, 2, 11, 6, y === h.top + 3 ? B.COBBLE : B.STONE); for (const x of [6, 8, 10]) p.set(x, h.top + 4, 6, B.WINDOW); p.hip(5, 2, 11, 6, h.top + 6, B.SLATE);
      walls(p, 1, 15, 4, 14, 6, B.STONE, B.COBBLE); for (const x of [2, 14]) { tower(p, x, 2, 1.9, h.top + 3, B.STONE, B.ROOFBLUE, { foot: B.COBBLE }); tower(p, x, 14, 1.9, 9, B.STONE, B.ROOFBLUE, { foot: B.COBBLE }); }
      for (const x of [6, 10]) { p.box(x, 0, 13, x, 8, 15, B.STONE); p.set(x, 9, 13, B.STONE); p.set(x, 9, 15, B.STONE); } p.box(7, 4, 13, 9, 7, 14, B.COBBLE); cloth(p, 8, 7, 15, 2, 3); p.box(4, 0, 9, 4, 1, 9, B.COBBLE); p.box(12, 0, 9, 13, 0, 9, B.HAY); return;
    }
    // red brick, white corners and a knot garden
    p.box(0, -1, 0, 16, -1, 16, B.PAVE); const h = body(p, S, r, 3, 1, 13, 7, 2, { wall: B.BRICK, roof: B.SLATE, shape: 'hip' }); for (const x of [0, 14]) { const top = 2 * S.fh; for (let y = 0; y < top; y++) for (let z = 1; z <= 12; z++) for (const q of [x, x + 2]) p.set(q, y, z, y === S.fh ? B.CLOTH : z % 3 === 2 && y % S.fh > 0 && y % S.fh < S.fh - 1 ? B.WINDOW : B.BRICK); for (let y = 0; y < top; y++) p.set(x + 1, y, 12, y % S.fh === 1 || y % S.fh === 2 ? B.WINDOW : B.BRICK); p.hip(x, 1, x + 2, 12, top, B.SLATE); }
    for (const x of [6, 10]) turned(p, x, 8, [[1.35, 0, B.SANDSTONE, 1], [1.2, 1, B.BRICK, 1], [1.2, h.top + 2, B.BRICK, 1], [1.45, h.top + 2.2, B.CLOTH, 1], [1.45, h.top + 2.7, B.CLOTH, 1], [1.2, h.top + 2.7, B.COPPER], [1.25, h.top + 3.7, B.COPPER], [0.5, h.top + 4.9, B.COPPER], [0.12, h.top + 5.8, B.GOLD], [0.03, h.top + 7, B.GOLD]], 8);
    p.box(5, -1, 9, 6, -1, 14, B.GRASS); p.box(10, -1, 9, 11, -1, 14, B.GRASS); for (const x of [4, 12]) p.box(x, 0, 13, x, 0, 14, B.BUSH); beds(p, r, [[5, 10], [5, 12], [11, 10], [11, 12], [6, 14], [10, 14]]); for (let x = 0; x <= 16; x += 1) if (Math.abs(x - 8) > 1) p.set(x, 0, 15, x % 4 === 0 ? B.CLOTH : B.POST); for (const x of [6, 10]) { p.box(x, 0, 15, x, 2, 15, B.CLOTH); p.set(x, 3, 15, B.LAMP); }
  },
  cold(p, a, S, r, body) {
    p.box(0, -1, 0, 16, -1, 16, a < 4 ? B.PATH : B.COBBLE);
    if (a < 4) { // the long hall of a northern king
      const h = body(p, S, r, 2, 1, 14, 7, 1, { wall: a > 2 ? B.PLANKD : B.PLANK, shape: 'none' }), t = h.top; p.gable(2, 1, 14, 7, t, a > 1 ? B.ROOFGREEN : B.THATCH, B.PLANKD, true); for (const z of [1, 7]) for (let x = 2; x <= 14; x += 3) if (x !== 8) p.box(x, 0, z === 1 ? 0 : 8, x, t - 1, z === 1 ? 0 : 8, B.TIMBER);
      for (const e of [-1, 1]) p.shape('dragon', { x: e < 0 ? 1.2 : 15.8, y: t + 3.9, z: 4.5, d: e }, () => p.set(e < 0 ? 1 : 15, t + 5, 4, B.TIMBER)); for (const x of [4, 6, 10, 12]) p.shape('roundel', { x: x + 0.5, y: 2.1, z: 8.12, r: 0.55, id: x % 4 ? B.RED : B.YELLOW, id2: x % 4 ? B.CLOTH : B.BLUE }, () => p.set(x, 2, 8, B.RED));
      if (a === 3) { p.gable(6, 3, 10, 5, t + 4, B.ROOFGREEN, B.PLANKD, true); for (const x of [0, 16]) { p.box(x === 0 ? 0 : 14, 0, 13, x === 0 ? 2 : 16, 6, 15, B.PLANKD); p.hip(x === 0 ? 0 : 14, 13, x === 0 ? 2 : 16, 15, 7, B.SLATE); } }
      for (let x = 0; x <= 16; x++) if (Math.abs(x - 8) > 1 && !(a === 3 && (x < 3 || x > 13))) p.box(x, 0, 15, x, 2 + (x % 2), 15, B.LOG); for (let z = 2; z < 15; z++) for (const x of [0, 16]) if (a < 3 || z < 13) p.box(x, 0, z, x, 2 + (z % 2), z, B.LOG); for (const x of [6, 10]) { p.box(x, 0, 15, x, 6, 15, B.TIMBER); cloth(p, x, 5, 16, 1, 3, B.BLUE); } p.box(6, 5, 15, 10, 5, 15, B.TIMBER);
      p.box(4, 0, 11, 5, 0, 12, B.COBBLE); p.set(4, 1, 11, B.EMBER); p.smoke.push([8, t + 5, 4]); return;
    }
    const h = body(p, S, r, 3, 1, 13, 7, 2, { wall: B.OCHRE, roof: B.SLATE, shape: 'hip' }); for (const x of [1, 15]) { tower(p, x, 4, 1.7, h.top + 1, B.STONE, B.COPPER, { foot: B.COBBLE, sides: 8 }); } walls(p, 1, 15, 6, 14, 3, B.STONE, B.COBBLE, false); for (const x of [6, 10]) { p.box(x, 0, 14, x, 4, 14, B.STONE); p.set(x, 5, 14, B.LAMP); }
    p.box(6, h.top, 6, 10, h.top + 2, 8, B.OCHRE); p.set(8, h.top + 1, 8, B.WINDOW); p.gable(6, 6, 10, 8, h.top + 3, B.SLATE, B.OCHRE, false); for (const x of [6, 10]) p.box(x, 0, 8, x, h.top - 1, 8, B.CLOTH); for (const x of [4, 12]) { p.box(x, 0, 11, x, 1, 11, B.PINELOG); for (let k = 0; k < 4; k++) p.disc(x, 1 + k, 11, 1.7 - k * 0.42, B.PINE); }
  },
  dry(p, a, S, r, body) {
    p.box(0, -1, 0, 16, -1, 16, B.SANDSTONE);
    if (a < 3) { // Pharaoh's house: a gate between two great sloping towers, and a court of papyrus columns
      const h = body(p, S, r, 2, 1, 14, 7, 1, { wall: B.SANDSTONE, shape: 'parapet', roof: B.SANDSTONE }); p.box(2, h.top - 1, 8, 14, h.top - 1, 8, B.ROOFBLUE); for (let z = 8; z < 13; z++) for (const x of [1, 15]) p.box(x, 0, z, x, 4, z, B.SANDSTONE);
      for (const [x0, x1] of [[0, 5], [11, 16]]) { slope(p, { x0, x1, z0: 13, z1: 15, y: 0, h: a === 2 ? 11 : 9, inset: 0.9, id: B.SANDSTONE, top: B.GOLD }); cloth(p, x0 + 2.5, a === 2 ? 8 : 6.5, 15.75, 1.4, 3.4, x0 ? B.BLUE : B.RED); } p.box(6, 5, 13, 10, 6, 14, B.SANDSTONE); p.box(6, 7, 13, 10, 7, 14, B.GOLD); for (const x of [6, 10]) p.box(x, 0, 13, x, 4, 14, B.SANDSTONE);
      for (const x of [3, 5, 11, 13]) for (const z of [9, 11]) turned(p, x, z, [[0.5, 0, B.SANDSTONE, 1], [0.42, 0.3, B.CLOTH, 1], [0.4, 3, B.CLOTH], [0.34, 3.1, B.ROOFBLUE, 1], [0.38, 3.5, B.ROOFGREEN], [0.62, 4.4, B.ROOFGREEN, 1], [0.05, 4.5, B.GOLD, 1]], 12);
      for (const z of [9, 11]) for (const x of [3, 11]) p.box(x, 4, z, x + 2, 4, z, B.SANDSTONE); return;
    }
    // the citadel: battlements, a blue dome and slender towers
    const h = body(p, S, r, 3, 1, 13, 7, a > 3 ? 2 : 1, { wall: B.SANDSTONE, shape: 'none' }), t = h.top; p.box(3, t, 1, 13, t, 7, B.SANDSTONE); for (let x = 3; x <= 13; x += 2) p.set(x, t + 1, 7, B.MARBLE); turned(p, 8, 4, [[3.1, t + 1, B.MARBLE, 1], [2.9, t + 2.6, B.MARBLE, 1], [3.05, t + 2.7, B.ROOFBLUE], [3.1, t + 3.6, B.ROOFBLUE], [2.6, t + 5, B.ROOFBLUE], [1.5, t + 6.2, B.ROOFBLUE], [0.3, t + 6.9, B.GOLD], [0.18, t + 7.6, B.GOLD], [0.03, t + 8.8, B.GOLD]], 26);
    for (const x of [4, 12]) turned(p, x, 4, [[1.1, t + 1, B.MARBLE, 1], [1.05, t + 1.6, B.ROOFBLUE], [0.7, t + 2.5, B.ROOFBLUE], [0.1, t + 3, B.GOLD], [0.03, t + 3.8, B.GOLD]], 16); walls(p, 1, 15, 4, 14, 5, B.SANDSTONE, B.SANDSTONE); for (const x of [1, 15]) turned(p, x, 14, [[1.5, 0, B.SANDSTONE, 1], [1.2, 8, B.SANDSTONE, 1], [1.7, 8.7, B.MARBLE, 1], [1.7, 9.4, B.MARBLE, 1], [0.9, 9.4, B.MARBLE, 1], [0.85, 12, B.MARBLE, 1], [1.1, 12.1, B.ROOFBLUE, 1], [0.7, 13.4, B.ROOFBLUE], [0.08, 14.4, B.GOLD], [0.03, 15.4, B.GOLD]], 14);
    for (const x of [6, 10]) p.box(x, 0, 13, x, 7, 15, B.SANDSTONE); p.box(7, 4, 13, 9, 7, 14, B.SANDSTONE); p.box(6, 8, 13, 10, 8, 15, B.MARBLE); cloth(p, 8, 7.4, 15, 2, 2.6, B.ROOFGREEN); p.box(4, -1, 10, 6, -1, 12, B.SKY); p.ring(3, 0, 9, 3, 9, B.MARBLE); palm(p, 12, 11, 6); beds(p, r, [[3, 13], [6, 9], [13, 13], [11, 9]]);
  },
  savanna(p, a, S, r, body) {
    if (a < 4) { // the royal enclosure: a ring of mud wall, a great thatched council hall and round houses
      p.box(0, -1, 0, 16, -1, 16, B.PATH); p.shape('arcwall', { cx: 8.5, cz: 8.5, r: 8, h: 3, t: 0.7, gap: 0.27, id: a > 2 ? B.COBBLE : B.MUD, id2: B.OCHRE }, () => { for (let i = 0; i < 90; i++) { const q = i / 90 * 6.283, x = Math.floor(8.5 + Math.cos(q) * 7.9), z = Math.floor(8.5 + Math.sin(q) * 7.9); if (Math.abs(x - 8) < 2 && z > 8) continue; p.box(x, 0, z, x, 2, z, B.MUD); } });
      const h = body(p, S, r, 3, 2, 13, 8, 1, { wall: B.OCHRE, shape: 'none' }); turned(p, 8, 5, [[7.1, h.top - 0.5, B.THATCH, 1], [6.3, h.top + 0.4, B.THATCH, 1], [3.7, h.top + 3.6, B.THATCH, 1], [3.9, h.top + 3.7, B.THATCH, 1], [0.5, h.top + 6.8, B.THATCH], [0.35, h.top + 7.2, B.TIMBER, 1], [0.05, h.top + 8.6, B.TIMBER]], 34);
      for (const [x, z] of [[3, 12], [13, 12]]) turned(p, x, z, [[1.5, 0, B.MUD, 1], [1.5, 2.2, B.OCHRE, 1], [2.1, 2, B.THATCH, 1], [0.15, 4.4, B.THATCH], [0.03, 5, B.TIMBER]], 18); for (const x of [6, 10]) { p.box(x, 0, 16, x, 5, 16, B.TIMBER); p.shape('horns', { x: x + 0.5, y: 6, z: 16.5 }, () => p.set(x, 6, 16, B.CLOTH)); p.shape('roundel', { x: x + 0.5, y: 3.2, z: 17.1, r: 0.6, id: B.RED, id2: B.CLOTH, tall: 1.6 }, () => p.set(x, 3, 16, B.RED)); } return;
    }
    // a palace of the coast: white coral walls, arcades and a steep palm-leaf roof
    p.box(0, -1, 0, 16, -1, 16, B.SAND); const h = body(p, S, r, 3, 1, 13, 7, 2, { wall: B.WHITE, shape: 'none' }); p.shape('hip', { x0: 3, z0: 1, x1: 13, z1: 8, y: h.top, id: B.THATCH }, () => p.hip0(3, 1, 13, 8, h.top, B.THATCH)); for (let x = 3; x <= 13; x += 2) if (x !== 8) pillar(p, x, 8, 0, h.top, B.WHITE, 0.24); p.box(3, S.fh - 1, 8, 13, S.fh - 1, 8, B.PLANKD); walls(p, 1, 15, 3, 14, 4, B.WHITE, B.CLOTH); for (const x of [6, 10]) p.box(x, 0, 13, x, 6, 15, B.WHITE); p.box(7, 4, 13, 9, 6, 15, B.WHITE); p.box(7, 4, 15, 9, 4, 15, B.TIMBER); cloth(p, 8, 6.7, 16, 1.6, 2, B.ROOFGREEN); palm(p, 3, 11, 7); palm(p, 13, 12, 6); beds(p, r, [[4, 13], [5, 10], [11, 10], [12, 9]]);
  },
  tropical(p, a, S, r, body) {
    if (a < 4) { // the great house of the forest, open wide under a mountain of palm leaf
      p.box(0, -1, 0, 16, -1, 16, B.PATH); const h = body(p, S, r, 2, 1, 14, 7, 1, { wall: a > 2 ? B.PLANK : B.HAY, shape: 'none' }); p.shape('hip', { x0: 1, z0: 0, x1: 15, z1: 8, y: h.top, id: B.THATCH, rise: 7 }, () => { for (let k = 0; k < 7; k++) p.ring(k, h.top + k, k >> 1, 16 - k, 9 - k, B.THATCH); });
      for (let x = 2; x <= 14; x += 3) if (x !== 8) p.box(x, 0, 8, x, h.top - 1, 8, B.LOG); for (let x = 0; x <= 16; x++) if (Math.abs(x - 8) > 1) p.box(x, 0, 15, x, 2 + (x * 7 % 3 ? 1 : 0), 15, B.BAMBOO); for (let z = 8; z < 15; z++) for (const x of [0, 16]) p.box(x, 0, z, x, 2 + (z * 5 % 3 ? 1 : 0), z, B.BAMBOO);
      for (const x of [6, 10]) turned(p, x, 15, [[0.5, 0, B.TIMBER, 1], [0.42, 1, B.RED, 1], [0.42, 1.8, B.CLOTH, 1], [0.42, 2.5, B.CHAR, 1], [0.42, 3.2, B.YELLOW, 1], [0.6, 3.7, B.TIMBER, 1], [0.6, 4.8, B.RED, 1], [0.25, 5, B.BLUE, 1], [0.6, 6.6, B.BLUE, 1], [0.04, 6.7, B.YELLOW, 1]], 9); palm(p, 3, 12, 7); p.box(12, 0, 11, 13, 0, 12, B.COBBLE); p.set(12, 1, 11, B.EMBER); beds(p, r, [[2, 10], [5, 13], [14, 13], [11, 14]], [B.ORCHID, B.FERN, B.FLOWERR]); return;
    }
    // the summer palace of an emperor: rose walls, white stone and tall palms
    p.box(0, -1, 0, 16, -1, 16, B.PAVE); const h = body(p, S, r, 2, 1, 14, 7, 2, { wall: B.ROSE, roof: B.SLATE, shape: 'hip', }), t = h.top; for (const x of [5, 7, 9, 11]) p.box(x, 0, 9, x, t - 1, 9, B.MARBLE); p.box(5, S.fh - 1, 8, 11, S.fh - 1, 9, B.CLOTH); p.box(5, t, 7, 11, t, 9, B.CLOTH); p.gable(5, 6, 11, 9, t + 1, B.SLATE, B.ROSE, false); p.shape('roundel', { x: 8.5, y: t + 2.6, z: 10.1, r: 0.8, id: B.GOLD, id2: B.BLUE }, () => p.set(8, t + 2, 9, B.GOLD));
    p.box(1, -1, 11, 6, -1, 14, B.GRASS); p.box(10, -1, 11, 15, -1, 14, B.GRASS); for (const x of [2, 5, 11, 14]) palm(p, x, 12, 8); for (let x = 0; x <= 16; x++) if (Math.abs(x - 8) > 1) p.set(x, 0, 16, x % 3 ? B.POST : B.CLOTH); for (const x of [6, 10]) { p.box(x, 0, 16, x, 3, 16, B.CLOTH); p.set(x, 4, 16, B.LAMP); } beds(p, r, [[3, 14], [4, 11], [12, 14], [13, 11], [1, 13], [15, 12]]);
  },
  east(p, a, S, r, body) {
    if (a < 3) { // white gravel, a red gate, and a hall of plain wood
      p.box(0, -1, 0, 16, -1, 16, B.GRAVEL); p.box(7, -1, 8, 9, -1, 16, B.PAVE); const h = body(p, S, r, 2, 1, 14, 7, 1, { wall: B.PLASTER, shape: 'none' }); p.shape('skirt', { x0: 1, z0: 0, x1: 15, z1: 8, y: h.top, id: a === 2 ? B.SLATE : B.THATCH }, () => p.box(0, h.top, 0, 16, h.top, 9, B.THATCH)); p.gable(3, 2, 13, 6, h.top + 1, a === 2 ? B.SLATE : B.THATCH, B.PLASTER, true); for (let x = 2; x <= 14; x += 2) if (x !== 8) p.box(x, 0, 8, x, h.top - 1, 8, B.RED);
      for (const x of [6, 10]) pillar(p, x, 15, 0, 6, B.RED, 0.3); p.shape('torii', { x0: 4.4, x1: 12.6, y: 5.8, z: 15.5 }, () => { p.box(5, 6, 15, 11, 6, 15, B.RED); p.box(6, 4, 15, 10, 4, 15, B.RED); }); for (const x of [0, 16]) for (let z = 0; z < 16; z++) p.box(x, 0, z, x, 1, z, B.PLASTER); p.box(0, 0, 15, 4, 1, 15, B.PLASTER); p.box(12, 0, 15, 16, 1, 15, B.PLASTER); tree(p, 3, 11, B.BLOSSOM, 3, 2.1); tree(p, 13, 12, B.PINE, 3, 1.5); p.set(5, 0, 13, B.STONE); p.set(12, 0, 9, B.STONE); return;
    }
    // the tower castle: three white storeys on a sloping foot of stone
    p.box(0, -1, 0, 16, -1, 15, B.GRAVEL); water(p); const h = body(p, S, r, 2, 1, 14, 7, 1, { wall: B.WHITE, shape: 'none' }); let y = h.top; const roof = a > 3 ? B.ROOFBLUE : B.SLATE; p.box(1, 0, 0, 15, 0, 0, B.COBBLE); for (const x of [1, 15]) p.box(x, 0, 0, x, 0, 8, B.COBBLE);
    for (const [i, x0, z0, x1, z1, hh] of [[0, 2, 1, 14, 7, 3], [1, 4, 2, 12, 6, 3], [2, 6, 2, 10, 6, 0]]) { p.shape(i < 2 ? 'skirt' : 'skirt', { x0, z0, x1, z1, y, id: roof }, () => p.box(x0 - 1, y, z0 - 1, x1 + 1, y, z1 + 1, roof)); if (i === 2) { p.gable(x0, z0, x1, z1, y + 1, roof, B.WHITE, true); for (const e of [-1, 1]) p.shape('shachi', { x: e < 0 ? x0 - 0.1 : x1 + 1.1, y: y + 4.1, z: (z0 + z1 + 1) / 2, d: e }, () => p.set(e < 0 ? x0 : x1, y + 4, z0 + 2, B.GOLD)); break; } const n = [[4, 2, 12, 6], [6, 2, 10, 6]][i]; for (let k = 1; k <= hh; k++) { p.ring(n[0], y + k, n[1], n[2], n[3], k === hh ? B.TIMBER : B.WHITE); if (k === 2) for (let x = n[0] + 1; x < n[2]; x += 2) { p.set(x, y + k, n[3], B.WINDOW); p.set(x, y + k, n[1], B.WINDOW); } } if (!i) p.gable(6, 5, 10, 7, y + 1, roof, B.WHITE, false); y += hh + 1; }
    for (const [x0, x1] of [[0, 6], [10, 16]]) { slope(p, { x0, x1, z0: 13, z1: 15, y: 0, h: 3, inset: 0.45, id: B.STONE }); p.box(x0 + 1, 3, 14, x1 - 1, 4, 14, B.WHITE); p.shape('skirt', { x0: x0 + 1, z0: 14, x1: x1 - 1, z1: 14, y: 5, id: roof }, () => p.box(x0, 5, 13, x1, 5, 15, roof)); } p.box(6, 5, 13, 10, 5, 15, B.TIMBER); p.shape('skirt', { x0: 6, z0: 13, x1: 10, z1: 15, y: 6, id: roof }, () => p.box(5, 6, 12, 11, 6, 16, roof)); p.gable(6, 13, 10, 15, 7, roof, B.WHITE, true); for (const x of [0, 16]) for (let z = 5; z < 13; z++) p.box(x, 0, z, x, 2, z, z % 4 ? B.WHITE : B.TIMBER); tree(p, 3, 11, B.BLOSSOM, 3, 2.1); tree(p, 13, 11, B.BLOSSOM, 3, 2);
  },
  lanka(p, a, S, r, body) {
    if (a < 3) { // the citadel of the first cities: brick terraces, stone pillars and still ponds
      p.box(0, -1, 0, 16, -1, 16, B.SAND); p.box(7, -1, 8, 9, -1, 16, B.LATERITE); const h = body(p, S, r, 3, 1, 13, 7, 1, { wall: a > 1 ? B.PLASTER : B.MUDL, shape: 'none' }); kandyan(p, 2, 1, 14, 8, h.top, { id: a > 1 ? B.TERRA : B.THATCH, grand: 1 }); for (let x = 3; x <= 13; x += 2) if (x !== 7 && x !== 9) pillar(p, x, 8, 0, h.top, B.STONE, 0.24);
      for (const x of [1, 15]) for (let z = 2; z < 15; z++) p.box(x, 0, z, x, 2, z, B.LATERITE); for (let x = 1; x <= 15; x++) if (Math.abs(x - 8) > 1) p.box(x, 0, 14, x, 2, 14, B.LATERITE); for (const x of [6, 10]) { p.box(x, 0, 14, x, 4, 14, B.STONE); p.set(x, 5, 14, B.WHITE); } for (const [x0, x1] of [[3, 6], [10, 13]]) { p.box(x0, -1, 10, x1, -1, 12, B.SKY); p.set(x0, 0, 11, B.LILY); p.set(x1, 0, 10, B.LILY); } moonstone(p, 8, 9, 1.4); flags(p, [6.5, 6, 14.5], [10.5, 6, 14.5], 7); return;
    }
    // the hill palace: a wall of clouds, a lake at its foot and the hall where the chiefs are heard
    p.box(0, -1, 0, 16, -1, 13, B.SAND); p.box(0, -1, 14, 16, -1, 16, B.SKY); p.box(7, -1, 8, 9, -1, 16, B.CONCRETE); const two = a > 3, h = body(p, S, r, 2, 1, 14, 6, two ? 2 : 1, { wall: B.WHITE, shape: 'none' }); kandyan(p, 2, 1, 14, 7, h.top, { grand: 1 }); for (let x = 2; x <= 14; x += 2) if (x !== 8) pillar(p, x, 7, 0, h.top, B.TIMBER, 0.2);
    p.shape('cloudwall', { x0: 0, x1: 17, z: 13.3, y: 0 }, () => { p.box(0, 0, 13, 6, 1, 13, B.WHITE); p.box(10, 0, 13, 16, 1, 13, B.WHITE); }); for (const [x, z] of [[2, 9], [4, 9], [6, 9], [2, 11], [4, 11], [6, 11]]) pillar(p, x, z, 0, 3, B.TIMBER, 0.19); kandyan(p, 2, 9, 6, 11, 3, { grand: 1 }); // the carved audience pavilion
    turned(p, 13, 10, [[2.3, 0, B.WHITE, 1], [2.3, 2.6, B.WHITE, 1], [2.6, 2.7, B.CONCRETE, 1], [2.6, 3, B.WHITE, 1], [1.9, 3, B.TIMBER, 1], [1.9, 5, B.TIMBER, 1], [3, 4.7, B.TERRA, 1], [1.7, 6, B.TERRA], [0.12, 8.4, B.GOLD], [0.22, 8.8, B.GOLD], [0.03, 9.8, B.GOLD]], 8); for (const x of [6, 10]) { p.box(x, 0, 13, x, 2, 13, B.WHITE); p.set(x, 3, 13, B.LAMP); } moonstone(p, 8, 8, 1.3); for (const x of [2, 4, 12, 15]) p.set(x, 0, 15, B.LILY); flags(p, [6.5, 4.2, 13.5], [10.5, 4.2, 13.5], 7);
  },
};

export function castle(p, age, S, r, body, land) {
  (HOUSES[land] ?? HOUSES.temperate)(p, age, S, r, body, land); const R = p.room; p.court = true; p.front = R.z1 + 1; while (p.get(8, 0, p.front) && p.front < 12) p.front++; // where the hall door opens on the courtyard
  p.yard = []; for (let z = p.front + 1; z < 14; z++) for (let x = 2; x < 15; x++) if (!p.get(x, 0, z) && !p.get(x, 1, z) && p.get(x, -1, z) !== B.SKY) p.yard.push([x, z]);
  p.posts = [[6, 17], [10, 17], [7, p.front], [9, p.front]];
}
