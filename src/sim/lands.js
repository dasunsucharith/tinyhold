// Six kinds of homeland. Each has its own climate, building traditions and ground; dress lives in render/people.js.
import { B } from '../world/blocks.js';
export const HOMES = { // climate at the founding fire: warmth, wetness
  temperate: { name: 'River meadows', c: [0.5, 0.52] }, cold: { name: 'Snowy pines', c: [0.12, 0.5] }, dry: { name: 'Desert oasis', c: [0.86, 0.22] },
  savanna: { name: 'Golden savanna', c: [0.82, 0.5] }, tropical: { name: 'Rainforest', c: [0.86, 0.82] }, east: { name: 'Bamboo hills', c: [0.6, 0.86] }, lanka: { name: 'Palm coast and tea hills', c: [0.86, 0.78] },
};
const OF = { snow: 'cold', maple: 'cold', desert: 'dry', badlands: 'dry', savanna: 'savanna', jungle: 'tropical', bamboo: 'east', cherry: 'east' };
export const landOf = (biome) => OF[biome] ?? 'temperate';
export const TURF = { temperate: B.GRASS, cold: B.SNOWGRASS, dry: B.SAND, savanna: B.GRASSDRY, tropical: B.GRASS2, east: B.GRASS2, lanka: B.GRASS2 };
// Building style by land for the Bronze Age to the Electric Age. After that the whole world trades the same glass and steel.
const LOOK = {
  cold: (a) => ({ base: B.COBBLE, walls: a < 3 ? [B.PLANKD, B.TIMBER] : a < 5 ? [B.PLANKD, B.PLANK, B.BRICKD] : [B.BRICKD, B.PLANKD, B.OCHRE], trim: B.TIMBER, roofs: a < 3 ? [B.THATCH] : [B.SLATE, B.ROOFGREEN, B.SLATE], win: a < 2 ? B.TIMBER : B.WINDOW, door: B.DOOR, roof: 'gable' }),
  dry: (a) => ({ base: B.SANDSTONE, walls: a < 3 ? [B.MUD, B.MUDL] : [B.MUDL, B.SANDSTONE, B.PLASTER, B.PLASTER], trim: a < 4 ? B.SANDSTONE : B.MARBLE, roofs: [B.MUDL], win: a < 2 ? B.TIMBER : B.WINDOW, door: B.BLUE, roof: a > 2 ? 'dome' : 'parapet' }),
  savanna: (a) => ({ base: B.CLAY, walls: [B.MUD, B.OCHRE, B.CLAY], trim: a < 5 ? B.MUDL : B.PLASTER, roofs: a < 5 ? [B.THATCH] : [B.THATCH, B.TERRA], win: a < 2 ? B.TIMBER : B.WINDOW, door: B.PLANKD, roof: 'hip' }),
  tropical: (a) => ({ base: B.PLANKD, walls: a < 5 ? [B.PLANK, B.HAY, B.PLANK] : [B.SKY, B.ROSE, B.OCHRE, B.PLASTER], trim: a < 5 ? B.TIMBER : B.CLOTH, roofs: a < 5 ? [B.THATCH] : [B.TERRA, B.ROOFGREEN], win: a < 2 ? B.TIMBER : B.WINDOW, door: B.PLANKD, roof: 'hip' }),
  east: (a) => ({ base: B.COBBLE, walls: a < 2 ? [B.MUDL, B.PLANK] : [B.PLASTER, B.CLOTH, B.PLASTER], trim: B.TIMBER, roofs: a < 2 ? [B.THATCH] : [B.ROOFBLUE, B.SLATE, B.ROOFGREEN], win: a < 2 ? B.TIMBER : B.WINDOW, door: B.PLANKD, roof: a < 2 ? 'hip' : 'tiers' }),
  // wattle and thatch first, then whitewashed walls under clay tiles
  lanka: (a) => ({ base: a < 3 ? B.CLAY : B.LATERITE, walls: a < 3 ? [B.MUD, B.MUDL, B.CLAY] : a < 5 ? [B.PLASTER, B.MUDL, B.PLASTER] : [B.PLASTER, B.WHITE, B.OCHRE, B.PLASTER], trim: a < 5 ? B.TIMBER : B.CLOTH, roofs: a < 3 ? [B.THATCH] : [B.TERRA], win: a < 2 ? B.TIMBER : B.WINDOW, door: B.PLANKD, roof: 'hip' }),
};
export const styleOf = (S, age, land) => (LOOK[land] && age > 0 && age < 7 ? { ...S, ...LOOK[land](age) } : S);
// Homes with a shape of their own. Returns false when the ordinary house will do.
export function landHome(p, a, S, r, land) {
  const tent = (y, R, id) => p.disc(4, y, 4, R, id, true);
  if (a === 0) {
    if (land === 'cold') { for (let y = 0; y < 5; y++) tent(y, [3.6, 3.6, 3.1, 2.3, 1.2][y], y < 2 ? B.HIDED : r.chance(0.5) ? B.HIDE : B.HIDED); p.box(3, 0, 7, 5, 1, 8, B.HIDED); p.set(4, 0, 8, B.TIMBER); p.set(4, 1, 8, B.TIMBER); p.smoke.push([4, 5, 4]); }
    else if (land === 'dry') { p.shape('drape', { y: 3 }, () => { for (let z = 1; z < 8; z++) for (let x = 0; x < 9; x++) { const y = 3 - Math.abs((x + 2) % 4 - 2) * 0.5 - Math.abs(z - 4) * 0.35 | 0; p.set(x, Math.max(1, y), z, x % 3 === 0 ? B.HIDE : B.HIDED); if (z === 1 || ((x === 0 || x === 8) && z < 7)) p.set(x, 0, z, B.HIDED); } }); for (const x of [0, 4, 8]) p.box(x, 0, 7, x, 1, 7, B.POST); }
    else if (land === 'savanna') { for (let y = 0; y < 5; y++) tent(y, [3.5, 3.5, 3.2, 2.5, 1.4][y], y < 2 ? B.MUD : B.THATCH); p.set(4, 0, 7, B.TIMBER); p.set(4, 1, 7, B.TIMBER); p.smoke.push([4, 5, 4]); }
    else if (land === 'tropical') { for (const [x, z] of [[1, 1], [7, 1], [1, 7], [7, 7]]) p.box(x, 0, z, x, 3, z, B.LOG); p.box(1, 1, 1, 7, 1, 7, B.PLANK); p.box(1, 2, 1, 7, 3, 1, B.HAY); p.hip(1, 1, 7, 7, 4, B.THATCH); }
    else { for (let y = 0; y < 6; y++) tent(y, 3.7 - y * 0.62, B.THATCH); p.set(4, 0, 7, B.TIMBER); p.set(4, 1, 7, B.TIMBER); p.smoke.push([4, 6, 4]); }
    return true;
  }
  if (land === 'savanna' && a < 5) { // round house, painted band, tall thatched cone
    const w = r.pick(S.walls), band = r.pick([B.MUDL, B.RED, B.CLOTH, B.TERRA]), h = a < 3 ? 3 : 4; p.disc(4, -1, 4, 3.6, B.CLAY); for (let y = 0; y < h; y++) tent(y, 3.2, y === 1 ? band : w); for (const [x, z] of [[1, 4], [7, 4]]) p.set(x, 2, z, S.win); p.box(4, 0, 7, 4, 1, 7, B.PLANKD); for (let k = 0; k < 5; k++) p.disc(4, h + k, 4, 4.1 - k * 0.85, B.THATCH); p.smoke.push([4, h + 5, 4]); return true;
  }
  if (land === 'tropical' && a < 6) { // on stilts, above the floods, with a shady porch
    const w = r.pick(S.walls), roof = r.pick(S.roofs), h = a < 3 ? 3 : 4; for (const x of [1, 4, 7]) for (const z of [1, 4, 7]) if (x !== 4 || z !== 4) p.box(x, 0, z, x, 1, z, B.LOG); p.box(0, 2, 0, 8, 2, 8, B.PLANK);
    for (let y = 3; y < 3 + h; y++) { p.ring(1, y, 1, 7, 6, w); for (const [x, z] of [[1, 1], [7, 1], [1, 6], [7, 6]]) p.set(x, y, z, S.trim); } for (const [x, z] of [[1, 3], [7, 3], [3, 1], [5, 1], [2, 6], [6, 6]]) p.set(x, 4, z, S.win); p.box(4, 3, 6, 4, 4, 6, S.door); for (const x of [0, 8]) p.box(x, 3, 8, x, 2 + h, 8, B.TIMBER); for (const x of [1, 2, 6, 7]) p.set(x, 3, 8, B.POST);
    p.hip(1, 1, 7, 7, 3 + h, roof); p.box(4, 0, 8, 4, 0, 8, B.PLANKD); p.box(4, 1, 8, 4, 1, 8, B.PLANKD); if (a > 2) p.set(3, 5, 7, B.LAMP); return true;
  }
  return false;
}
