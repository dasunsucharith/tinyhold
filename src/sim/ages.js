// The long road from the first campfire to the future: ages, what each one teaches, and how it looks.
import { B } from '../world/blocks.js';

export const AGES = [
  { name: 'Stone Age', from: -8000, to: -3000, pop: 8, wonder: 'Standing Stones' },
  { name: 'Bronze Age', from: -3000, to: -600, pop: 14, wonder: 'Ziggurat' },
  { name: 'Classical Age', from: -600, to: 600, pop: 22, wonder: 'Great Temple' },
  { name: 'Medieval Age', from: 600, to: 1450, pop: 32, wonder: 'Castle' },
  { name: 'Renaissance', from: 1450, to: 1760, pop: 44, wonder: 'Domed Cathedral' },
  { name: 'Industrial Age', from: 1760, to: 1900, pop: 58, wonder: 'Grand Station' },
  { name: 'Electric Age', from: 1900, to: 1975, pop: 72, wonder: 'Skyscraper' },
  { name: 'Present Day', from: 1975, to: 2026, pop: 88, wonder: 'Glass Spire' },
  { name: 'Future Age', from: 2026, to: 2200, pop: 100, wonder: 'Sky Beacon' },
];

// Effects multiply work rates, or reduce harm (`resist`). `after` marks what a disaster makes urgent.
const T = (key, name, age, cost, fx, note) => ({ key, name, age, cost, fx, note });
export const TECHS = [
  T('fire', 'Fire keeping', 0, 22, { resist: { blizzard: 0.3 } }, 'Warm nights, fewer lost to the cold'),
  T('tools', 'Stone tools', 0, 30, { wood: 1.3, stone: 1.3 }, 'Faster chopping and digging'),
  T('sowing', 'Sowing', 0, 40, { food: 1.15 }, 'Unlocks farms'),
  T('bronze', 'Bronze casting', 1, 70, { wood: 1.25, stone: 1.35 }, 'Better axes and picks'),
  T('wheel', 'The wheel', 1, 75, { speed: 1.12, build: 1.15 }, 'Loads move faster'),
  T('irrigation', 'Irrigation', 1, 80, { food: 1.2, resist: { drought: 0.5 } }, 'Fields survive dry years'),
  T('writing', 'Writing', 1, 90, { learn: 1.3 }, 'Knowledge outlives its keeper'),
  T('concrete', 'Concrete', 2, 130, { build: 1.2, resist: { quake: 0.35 } }, 'Walls that ride out tremors'),
  T('aqueduct', 'Aqueducts', 2, 135, { health: 1.3, resist: { fire: 0.35 } }, 'Clean water, and water for fires'),
  T('iron', 'Iron ploughs', 2, 140, { food: 1.3, wood: 1.2 }, 'Heavier soil, bigger harvests'),
  T('philosophy', 'Philosophy', 2, 150, { learn: 1.3 }, 'Better questions'),
  T('frames', 'Braced frames', 3, 210, { resist: { hurricane: 0.4 } }, 'Houses that bend, not break'),
  T('mills', 'Windmills', 3, 220, { food: 1.3 }, 'Grain ground by the wind'),
  T('guilds', 'Guilds', 3, 230, { build: 1.35 }, 'Masters teach apprentices'),
  T('watch', 'Fire watch', 3, 220, { resist: { fire: 0.4 } }, 'Buckets ready at every corner'),
  T('printing', 'Printing press', 4, 320, { learn: 1.45 }, 'Books for everyone'),
  T('rods', 'Lightning rods', 4, 300, { resist: { storm: 0.7 } }, 'The sky strikes metal instead of thatch'),
  T('medicine', 'Medicine', 4, 330, { health: 1.5 }, 'Fewer die young'),
  T('glass', 'Clear glass', 4, 310, { resist: { blizzard: 0.4 }, learn: 1.1 }, 'Light without the cold'),
  T('steam', 'Steam engine', 5, 460, { wood: 1.4, stone: 1.5, build: 1.25 }, 'Muscle from boiling water'),
  T('steel', 'Steel', 5, 480, { build: 1.2, resist: { quake: 0.4, hurricane: 0.35 } }, 'Buildings with bones'),
  T('sanitation', 'Sanitation', 5, 440, { health: 1.4 }, 'Clean streets'),
  T('railways', 'Railways', 5, 470, { speed: 1.15, food: 1.2 }, 'Food from far away'),
  T('electric', 'Electricity', 6, 640, { learn: 1.3, build: 1.2 }, 'The night gives way'),
  T('motor', 'Motor cars', 6, 620, { speed: 1.15 }, 'Streets fill with traffic'),
  T('fertiliser', 'Fertiliser', 6, 630, { food: 1.4 }, 'Twice the grain from one field'),
  T('antibiotics', 'Antibiotics', 6, 650, { health: 1.5 }, 'Old killers become small worries'),
  T('computers', 'Computers', 7, 860, { learn: 1.5 }, 'Machines that calculate'),
  T('satellites', 'Weather satellites', 7, 820, { resist: { hurricane: 0.4, storm: 0.4 } }, 'Storms seen days ahead'),
  T('renewables', 'Clean power', 7, 840, { build: 1.2, health: 1.2 }, 'Sun and wind on every roof'),
  T('dampers', 'Quake dampers', 7, 830, { resist: { quake: 0.5 } }, 'Towers that dance'),
  T('fusion', 'Fusion', 8, 1200, { build: 1.4, learn: 1.3 }, 'A small sun in a bottle'),
  T('shield', 'Weather shield', 8, 1250, { resist: { hurricane: 0.6, storm: 0.6, drought: 0.6, blizzard: 0.6 } }, 'The sky asks permission'),
  T('vertical', 'Vertical farms', 8, 1150, { food: 1.6 }, 'Harvests stacked to the clouds'),
];
export const TECH = Object.fromEntries(TECHS.map((t) => [t.key, t]));

// How each age builds. fh = floor height, floors = [home, workplace].
export const STYLE = [
  { base: B.LOG, walls: [B.HIDE, B.HIDED], trim: B.LOG, roofs: [B.THATCH], win: 0, door: B.TIMBER, fh: 4, floors: [1, 1], roof: 'gable' },
  { base: B.CLAY, walls: [B.MUD, B.MUDL], trim: B.PLANKD, roofs: [B.MUDL], win: B.TIMBER, door: B.PLANKD, fh: 4, floors: [1, 1], roof: 'parapet' },
  { base: B.SANDSTONE, walls: [B.MARBLE, B.CLOTH], trim: B.MARBLE, roofs: [B.TERRA], win: B.WINDOW, door: B.BLUE, fh: 5, floors: [1, 1], roof: 'low' },
  { base: B.COBBLE, walls: [B.PLASTER, B.PLASTER, B.OCHRE], trim: B.TIMBER, roofs: [B.ROOFRED, B.THATCH, B.SLATE], win: B.WINDOW, door: B.DOOR, fh: 4, floors: [2, 1], roof: 'gable' },
  { base: B.SANDSTONE, walls: [B.OCHRE, B.ROSE, B.PLASTER, B.SKY], trim: B.CLOTH, roofs: [B.ROOFRED, B.ROOFBLUE, B.TERRA], win: B.WINDOW, door: B.ROOFGREEN, fh: 4, floors: [2, 2], roof: 'hip' },
  { base: B.COBBLE, walls: [B.BRICK, B.BRICKD, B.BRICK], trim: B.SANDSTONE, roofs: [B.SLATE], win: B.WINDOW, door: B.ROOFGREEN, fh: 4, floors: [3, 2], roof: 'gable' },
  { base: B.CONCRETE, walls: [B.BRICK, B.OCHRE, B.CONCRETE, B.SKY], trim: B.CONCRETE, roofs: [B.CONCRETE], win: B.GLASS, door: B.RED, fh: 4, floors: [4, 2], roof: 'flat' },
  { base: B.CONCRETE, walls: [B.GLASS, B.WHITE, B.GLASSD], trim: B.STEEL, roofs: [B.STEEL], win: B.GLASSD, door: B.IRON, fh: 4, floors: [6, 3], roof: 'garden' },
  { base: B.WHITE, walls: [B.WHITE, B.WHITE, B.GLASS], trim: B.WHITE, roofs: [B.WHITE], win: B.GLOW, door: B.GLOW, fh: 4, floors: [8, 4], roof: 'terrace' },
];
export const ROAD = [B.PATH, B.PATH, B.PAVE, B.ROADCOB, B.ROADCOB, B.ROADCOB, B.ASPHALT, B.ASPHALT, B.ROADGLOW];

// Lanes between the houses are for feet; from the age of coaches on, traffic has streets of its own (see streets.js).
export const LANES = [B.PATH, B.PATH, B.PAVE, B.ROADCOB, B.PAVE, B.PAVE, B.PAVE, B.PAVE, B.PAVE];

export const ROLES = {
  home: { w: 9, d: 9, min: 0, wood: 14, stone: 4, label: ['Hide hut', 'Mud house', 'Villa', 'Timber house', 'Townhouse', 'Brick terrace', 'Apartments', 'Glass tower', 'Sky garden tower'] },
  store: { w: 9, d: 9, min: 0, wood: 18, stone: 4, label: ['Food store', 'Granary', 'Granary', 'Tithe barn', 'Warehouse', 'Warehouse', 'Cold store', 'Supermarket', 'Matter bank'] },
  farm: { w: 13, d: 9, min: 0, tech: 'sowing', wood: 10, stone: 0, label: ['First field', 'Field', 'Grain field', 'Strip field', 'Orchard field', 'Farm', 'Farm', 'Greenhouses', 'Vertical farm'] },
  craft: { w: 11, d: 9, min: 0, wood: 16, stone: 10, label: ['Toolmaker', 'Bronze foundry', 'Workshop', 'Smithy', 'Workshops', 'Factory', 'Factory', 'Maker lab', 'Assembler'] },
  learn: { w: 11, d: 9, min: 1, wood: 16, stone: 14, label: ['', 'Scribe house', 'Academy', 'Scriptorium', 'University', 'College', 'Institute', 'Research lab', 'Mind garden'] },
  guard: { w: 7, d: 7, min: 2, wood: 12, stone: 16, label: ['', '', 'Watch post', 'Watchtower', 'Bell tower', 'Fire station', 'Fire station', 'Rescue centre', 'Drone tower'] },
  trade: { w: 11, d: 9, min: 2, wood: 18, stone: 10, label: ['', '', 'Forum stalls', 'Market', 'Exchange', 'Arcade', 'Department store', 'Mall', 'Bazaar of light'] },
  park: { w: 9, d: 9, min: 2, wood: 6, stone: 12, label: ['', '', 'Fountain garden', 'Village green', 'Formal garden', 'Public park', 'Public park', 'Eco park', 'Floating garden'] },
  green: { w: 19, d: 15, min: 3, wood: 14, stone: 14, label: ['', '', '', 'Village common', 'Pleasure garden', 'City park', 'City park', 'Eco park', 'Sky meadow'] },
  hall: { w: 11, d: 9, min: 0, wood: 16, stone: 8, label: ['Elders\' lodge', 'Chief\'s house', 'Senate house', 'Great hall', 'Guildhall', 'Town hall', 'City hall', 'Civic centre', 'Assembly dome'] },
  clinic: { w: 9, d: 9, min: 2, wood: 14, stone: 12, label: ['', '', 'House of healing', 'Infirmary', 'Hospital', 'Hospital', 'Hospital', 'Medical centre', 'Clinic of light'] },
  police: { w: 9, d: 9, min: 4, wood: 12, stone: 14, label: ['', '', '', '', 'Watch house', 'Police station', 'Police station', 'Police station', 'Peace house'] },
  power: { w: 11, d: 9, min: 5, wood: 20, stone: 26, label: ['', '', '', '', '', 'Steam works', 'Power station', 'Solar field', 'Fusion core'] },
  court: { w: 17, d: 17, min: 1, wood: 40, stone: 44, label: ['', 'Royal hall', 'Palace', 'Castle', 'Palace', 'Palace', 'Palace', 'Palace', 'Palace'] },
  wonder: { w: 17, d: 17, min: 0, wood: 50, stone: 60, label: AGES.map((a) => a.wonder) },
};
export const HOME_CAP = [4, 5, 5, 6, 7, 8, 10, 12, 14];

export function yearText(age, progress) {
  const a = AGES[age], y = Math.round(a.from + (a.to - a.from) * progress);
  return y < 0 ? `${-Math.round(y / 10) * 10} BCE` : `${y}`;
}
