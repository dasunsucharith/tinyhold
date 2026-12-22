// Every animal in the world, as plain data, plus how they live and how they are drawn.
// To add one: give it a name, sizes, colours and the landscapes it likes. Nothing else needs to change.
import * as THREE from 'three';
import { WL } from '../world/world.js';
import { U } from './materials.js';
import { clamp } from '../core/noise.js';
import { mat, root, joint } from './rig.js';
const R0 = mat(), J1 = mat(), J2 = mat(), J3 = mat();
const K = (h) => new THREE.Color(h), INK = 0x25262c, WHITE = 0xe6e3da, CREAM = 0xf1e4c8;
// h leg height, l/w/b body length, width, depth, nl/np neck length and lean, hd head [w,h,l], sn snout or beak [w,h,l,colour],
// ear [w,h,gap], tail [w,h,l,pitch,colour], herd [min,max], sp speed, move: walk | hop | swim | fish
const S = (name, where, col, h, l, w, b, o = {}) => ({ name, where, col: K(col), h, l, w, b, th: w * 0.28, nl: 0.3, np: 0.7, hd: [w * 0.62, w * 0.6, w * 0.7], sp: 1.5, herd: [1, 2], move: 'walk', leg: K(o.lc ?? col), ...o, sn: o.sn && [...o.sn.slice(0, 3), K(o.sn[3])], tail: o.tail && [...o.tail.slice(0, 4), K(o.tail[4] ?? col)], c2: K(o.c2 ?? INK), face: o.face !== undefined ? K(o.face) : null, earc: K(o.earc ?? col), hornc: K(o.hornc ?? 0xe9dcc0) });
export const ANIMALS = {
  // around people
  hen: S('Hen', ['village'], WHITE, 0.24, 0.55, 0.42, 0.42, { two: 1, lc: 0xe0a030, nl: 0.22, np: 0.2, hd: [0.25, 0.26, 0.26], sn: [0.1, 0.08, 0.14, 0xe8a53a], crest: 0xe5483d, tail: [0.12, 0.34, 0.12, -0.5], herd: [2, 4], alt: 0xb06a3c, sp: 1.3 }),
  cow: S('Cow', ['village', 'plains', 'meadow'], 0xf4efe6, 0.7, 1.7, 0.92, 0.92, { pat: 'patch', c2: 0x3a2f2c, hd: [0.52, 0.52, 0.62], sn: [0.46, 0.28, 0.2, 0xe6b0a0], ear: [0.24, 0.12, 0.34], horn: 'short', tail: [0.08, 0.8, 0.08, 0.15], herd: [2, 5], sp: 1.1 }),
  pig: S('Pig', ['village', 'forest'], 0xf0a8a4, 0.36, 1.15, 0.72, 0.66, { nl: 0.05, np: 1.3, hd: [0.5, 0.48, 0.42], sn: [0.26, 0.2, 0.16, 0xe08a88], ear: [0.16, 0.18, 0.17], tail: [0.07, 0.16, 0.07, -0.8], herd: [1, 4], sp: 1.3 }),
  sheep: S('Sheep', ['village', 'plains', 'meadow'], 0xe6e1d6, 0.56, 1.36, 0.98, 0.86, { lc: INK, face: INK, earc: INK, nl: 0.12, np: 1, hd: [0.46, 0.5, 0.52], ear: [0.18, 0.1, 0.28], wool: 1, herd: [3, 7], sp: 1.2 }),
  goat: S('Goat', ['village', 'badlands'], 0xe8dcc8, 0.62, 1.1, 0.55, 0.6, { hd: [0.32, 0.36, 0.5], horn: 'back', ear: [0.18, 0.08, 0.2], beard: 1, tail: [0.1, 0.2, 0.1, -0.7], herd: [2, 4], alt: 0x8a6a4c }),
  dog: S('Dog', ['village'], 0xc98a4a, 0.42, 0.92, 0.4, 0.4, { hd: [0.36, 0.36, 0.36], sn: [0.2, 0.18, 0.22, CREAM], ear: [0.1, 0.24, 0.14], tail: [0.1, 0.42, 0.1, -0.7], wag: 1, sp: 2.4, alt: 0x4a4040 }),
  cat: S('Cat', ['village'], 0xe0964a, 0.28, 0.7, 0.28, 0.28, { hd: [0.3, 0.28, 0.27], ear: [0.09, 0.12, 0.09], tail: [0.08, 0.5, 0.08, -0.25], sp: 1.6, alt: 0x55555e }),
  // open country
  horse: S('Horse', ['plains', 'meadow', 'lavender'], 0x8f5a34, 1.05, 1.7, 0.7, 0.8, { nl: 0.95, np: 0.6, hd: [0.34, 0.4, 0.78], ear: [0.09, 0.2, 0.1], mane: 0x3a2a22, tail: [0.16, 0.85, 0.16, 0.2, 0x3a2a22], herd: [2, 5], sp: 3, alt: 0xe4d6bc }),
  rabbit: S('Rabbit', ['plains', 'meadow', 'forest', 'lavender', 'cherry'], 0xb09a80, 0.14, 0.58, 0.38, 0.38, { nl: 0.1, np: 0.8, hd: [0.32, 0.32, 0.32], ear: [0.09, 0.4, 0.08], tail: [0.16, 0.16, 0.14, 0, WHITE], move: 'hop', herd: [2, 5], sp: 3.2, alt: 0xf4f0ea }),
  hedgehog: S('Hedgehog', ['plains', 'lavender', 'forest'], 0x6a5140, 0.1, 0.5, 0.4, 0.34, { nl: 0.02, np: 1.5, hd: [0.24, 0.22, 0.22], sn: [0.1, 0.1, 0.12, INK], face: 0xd8b48c, spikes: 1, sp: 0.6 }),
  alpaca: S('Alpaca', ['lavender', 'meadow'], 0xf2e2c4, 0.72, 1.15, 0.7, 0.72, { nl: 0.95, np: 0.12, nw: 0.4, hd: [0.42, 0.44, 0.44], sn: [0.24, 0.2, 0.16, CREAM], ear: [0.09, 0.24, 0.13], wool: 1, herd: [2, 5], alt: 0xb98458 }),
  // woods
  deer: S('Deer', ['plains', 'forest', 'cherry', 'maple'], 0xb0733f, 0.95, 1.35, 0.6, 0.66, { nl: 0.7, np: 0.45, hd: [0.32, 0.34, 0.54], ear: [0.2, 0.1, 0.2], horn: 'antler', hornc: 0x7a5334, tail: [0.2, 0.26, 0.1, 0.2, WHITE], pat: 'dots', c2: 0xf0d8b0, herd: [2, 5], sp: 3 }),
  fox: S('Fox', ['forest', 'meadow', 'maple'], 0xe0702c, 0.4, 1, 0.42, 0.42, { lc: INK, hd: [0.4, 0.36, 0.36], sn: [0.18, 0.16, 0.26, WHITE], ear: [0.12, 0.2, 0.12], earc: INK, tail: [0.26, 0.85, 0.26, 1.15], tip: WHITE, sp: 2.4 }),
  bear: S('Brown bear', ['forest', 'maple'], 0x6f4a30, 0.62, 1.7, 1.05, 1, { nl: 0.2, np: 1, hd: [0.66, 0.6, 0.56], sn: [0.32, 0.26, 0.26, 0xb08a62], ear: [0.18, 0.18, 0.22], sp: 1.2 }),
  wolf: S('Wolf', ['forest', 'snow'], 0x858a94, 0.62, 1.3, 0.48, 0.54, { hd: [0.42, 0.4, 0.4], sn: [0.2, 0.2, 0.3, 0xc9ccd2], ear: [0.12, 0.2, 0.13], tail: [0.2, 0.7, 0.2, 0.7], herd: [2, 4], sp: 2.4 }),
  boar: S('Wild boar', ['forest', 'bamboo'], 0x5a4438, 0.42, 1.25, 0.66, 0.72, { nl: 0.05, np: 1.4, hd: [0.46, 0.5, 0.5], sn: [0.24, 0.22, 0.24, 0x8a6a5c], ear: [0.12, 0.18, 0.16], tusk: 0.14, mane: 0x2f2622, herd: [1, 4], sp: 1.8 }),
  squirrel: S('Squirrel', ['forest', 'maple', 'cherry'], 0xb5562c, 0.12, 0.4, 0.24, 0.26, { hd: [0.24, 0.24, 0.24], ear: [0.06, 0.14, 0.07], tail: [0.2, 0.65, 0.24, -0.35], move: 'hop', sp: 3 }),
  moose: S('Moose', ['maple', 'snow'], 0x5a4030, 1.3, 1.9, 0.85, 1, { lc: 0x9a8468, nl: 0.45, np: 0.9, hd: [0.42, 0.5, 0.95], ear: [0.22, 0.12, 0.24], horn: 'palm', hornc: 0xc8a878, beard: 1, sp: 1.6 }),
  raccoon: S('Raccoon', ['maple', 'forest'], 0x8a8a90, 0.24, 0.75, 0.42, 0.42, { hd: [0.4, 0.34, 0.32], sn: [0.16, 0.14, 0.16, WHITE], mask: 1, ear: [0.12, 0.12, 0.14], tail: [0.2, 0.62, 0.2, 1], ring: 1, sp: 1.6 }),
  redpanda: S('Red panda', ['bamboo', 'cherry', 'maple'], 0xc4552a, 0.26, 0.85, 0.42, 0.42, { lc: INK, face: 0xf4dcc0, hd: [0.44, 0.38, 0.32], ear: [0.15, 0.17, 0.16], earc: WHITE, tail: [0.24, 0.85, 0.24, 1.1], ring: 1, sp: 1.3 }),
  panda: S('Giant panda', ['bamboo'], 0xe6e3da, 0.5, 1.4, 1, 0.98, { lc: INK, nl: 0.1, np: 1, hd: [0.72, 0.64, 0.54], sn: [0.28, 0.22, 0.16, WHITE], mask: 1, ear: [0.2, 0.2, 0.26], earc: INK, pat: 'yoke', herd: [1, 3], sp: 0.8 }),
  crane: S('Crane', ['bamboo', 'cherry'], WHITE, 1.05, 0.85, 0.42, 0.44, { two: 1, lc: INK, th: 0.08, nl: 0.95, np: 0.18, nw: 0.13, neckc: INK, hd: [0.2, 0.2, 0.26], sn: [0.07, 0.07, 0.42, 0x8a8a70], crest: 0xe5483d, tail: [0.34, 0.4, 0.16, 0.9, INK], herd: [2, 4], sp: 1 }),
  // rainforest
  tiger: S('Tiger', ['jungle', 'bamboo'], 0xf08a2c, 0.6, 1.75, 0.62, 0.68, { pat: 'stripes', hd: [0.54, 0.5, 0.46], sn: [0.28, 0.22, 0.18, WHITE], ear: [0.14, 0.14, 0.18], tail: [0.12, 0.95, 0.12, 0.8], tip: INK, sp: 1.7 }),
  gorilla: S('Gorilla', ['jungle'], 0x33343c, 0.72, 1.1, 1, 0.95, { th: 0.34, nl: 0.15, np: 0.7, hd: [0.56, 0.62, 0.5], sn: [0.34, 0.24, 0.12, 0x5a5a62], pat: 'back', c2: 0x9a9ca4, herd: [2, 4], sp: 1 }),
  monkey: S('Monkey', ['jungle'], 0x8a5a38, 0.36, 0.6, 0.36, 0.4, { face: 0xe8c09a, hd: [0.36, 0.36, 0.3], ear: [0.12, 0.14, 0.22], tail: [0.08, 0.9, 0.08, -0.5], herd: [3, 6], sp: 2.4 }),
  capybara: S('Capybara', ['jungle', 'water-edge'], 0x9a6a42, 0.28, 1.15, 0.62, 0.62, { nl: 0.05, np: 1.1, hd: [0.42, 0.46, 0.58], ear: [0.1, 0.08, 0.14], herd: [3, 6], sp: 0.7 }),
  peacock: S('Peacock', ['jungle', 'cherry'], 0x1f66b8, 0.4, 0.7, 0.36, 0.4, { two: 1, lc: 0x8a7a60, th: 0.07, nl: 0.55, np: 0.1, nw: 0.17, hd: [0.2, 0.22, 0.24], sn: [0.07, 0.07, 0.14, 0xd8c8a0], crest: 0x2fae8a, fan: 1, sp: 0.9 }),
  // grassland giants
  elephant: S('Elephant', ['savanna', 'jungle'], 0x8f949c, 1.45, 2.7, 1.7, 1.75, { th: 0.52, nl: 0.1, np: 1, hd: [1.05, 1.1, 0.95], trunk: 1, bigear: 1, tusk: 0.6, tail: [0.09, 0.9, 0.09, 0.15], herd: [2, 5], sp: 1.1 }),
  giraffe: S('Giraffe', ['savanna'], 0xf0c468, 2, 1.7, 0.8, 0.95, { th: 0.2, nl: 2.7, np: 0.22, nw: 0.36, hd: [0.38, 0.4, 0.75], ear: [0.2, 0.1, 0.2], horn: 'knob', hornc: 0x5a3a26, pat: 'spots', c2: 0xa8602c, tail: [0.08, 0.9, 0.08, 0.1], herd: [2, 4], sp: 1.6 }),
  zebra: S('Zebra', ['savanna'], 0xe6e3da, 0.95, 1.55, 0.66, 0.74, { pat: 'stripes', nl: 0.75, np: 0.6, hd: [0.32, 0.38, 0.66], sn: [0.26, 0.24, 0.14, INK], ear: [0.09, 0.2, 0.1], mane: INK, tail: [0.1, 0.65, 0.1, 0.15], herd: [3, 7], sp: 2.6 }),
  lion: S('Lion', ['savanna'], 0xdca14e, 0.66, 1.65, 0.62, 0.7, { hd: [0.52, 0.5, 0.46], sn: [0.28, 0.22, 0.2, CREAM], ruff: 0x9a5a28, tail: [0.1, 0.95, 0.1, 0.6], tip: 0x6a3a20, herd: [2, 4], sp: 1.5 }),
  rhino: S('Rhino', ['savanna'], 0x9a958e, 0.7, 2.1, 1.15, 1.15, { th: 0.36, nl: 0.1, np: 1.3, hd: [0.6, 0.62, 0.95], ear: [0.14, 0.2, 0.2], horn: 'nose', herd: [1, 3], sp: 1.1 }),
  gazelle: S('Gazelle', ['savanna', 'desert'], 0xd9a05c, 0.9, 1.05, 0.44, 0.5, { th: 0.1, nl: 0.6, np: 0.4, hd: [0.26, 0.28, 0.44], ear: [0.16, 0.09, 0.15], horn: 'back', hornc: INK, tail: [0.12, 0.24, 0.08, 0.2, WHITE], herd: [4, 8], sp: 3.6 }),
  ostrich: S('Ostrich', ['savanna'], 0x2c2c32, 1.15, 0.95, 0.72, 0.7, { two: 1, lc: 0xd8a898, th: 0.13, nl: 1.15, np: 0.12, nw: 0.15, neckc: 0xd8a898, face: 0xd8a898, hd: [0.24, 0.22, 0.28], sn: [0.14, 0.08, 0.2, 0xc09070], tail: [0.5, 0.44, 0.2, 0.7, WHITE], herd: [2, 4], sp: 3.4 }),
  // dry country
  camel: S('Camel', ['desert'], 0xd2a262, 1.25, 1.6, 0.76, 0.8, { nl: 1, np: 0.7, hd: [0.36, 0.38, 0.62], ear: [0.1, 0.14, 0.13], hump: 2, tail: [0.08, 0.6, 0.08, 0.15], herd: [2, 5], sp: 1.3 }),
  fennec: S('Fennec fox', ['desert'], 0xf0d09a, 0.24, 0.6, 0.28, 0.28, { hd: [0.3, 0.28, 0.26], sn: [0.12, 0.1, 0.16, WHITE], ear: [0.17, 0.42, 0.15], tail: [0.18, 0.5, 0.18, 1], tip: INK, herd: [2, 3], sp: 2.4 }),
  tortoise: S('Tortoise', ['desert', 'badlands', 'savanna'], 0x9a9a5c, 0.16, 0.95, 0.75, 0.3, { shell: 0x7a5c34, nl: 0.2, np: 1.2, hd: [0.24, 0.22, 0.28], sp: 0.3 }),
  bison: S('Bison', ['badlands', 'plains'], 0x6a4630, 0.7, 1.9, 1.05, 1.1, { nl: 0.05, np: 1.4, hd: [0.62, 0.7, 0.6], face: 0x3a2a20, horn: 'short', beard: 1, hump: 1, humpc: 0x3f2c20, tail: [0.08, 0.6, 0.08, 0.15], herd: [3, 7], sp: 1.2 }),
  kangaroo: S('Kangaroo', ['badlands', 'savanna'], 0xc07a48, 0.5, 0.75, 0.55, 0.85, { two: 1, th: 0.2, nl: 0.35, np: 0.25, hd: [0.32, 0.34, 0.44], ear: [0.11, 0.3, 0.1], tail: [0.18, 1.1, 0.18, 1.1], move: 'hop', hop: 1, herd: [2, 5], sp: 4 }),
  armadillo: S('Armadillo', ['badlands', 'desert'], 0xb8967a, 0.14, 0.62, 0.4, 0.36, { pat: 'stripes', c2: 0x8f6e58, nl: 0.05, np: 1.4, hd: [0.18, 0.18, 0.32], ear: [0.07, 0.15, 0.06], tail: [0.08, 0.45, 0.08, 1.2], sp: 0.8 }),
  // cold country
  polarbear: S('Polar bear', ['snow'], 0xe4e0d4, 0.68, 1.95, 1.08, 1, { nl: 0.35, np: 1, hd: [0.56, 0.52, 0.56], sn: [0.3, 0.24, 0.26, WHITE], ear: [0.14, 0.14, 0.2], herd: [1, 3], sp: 1.2 }),
  penguin: S('Penguin', ['snow'], 0x2b3140, 0.1, 0.46, 0.56, 0.95, { two: 1, lc: 0xf0a030, th: 0.18, nl: 0, np: 0, hd: [0.42, 0.38, 0.4], sn: [0.12, 0.09, 0.2, 0xf0a030], pat: 'bib', c2: WHITE, herd: [4, 9], sp: 0.8, waddle: 1 }),
  reindeer: S('Reindeer', ['snow'], 0x8a7460, 0.9, 1.4, 0.62, 0.7, { nl: 0.55, np: 0.6, neckc: 0xe8e0d2, hd: [0.32, 0.34, 0.55], ear: [0.18, 0.1, 0.18], horn: 'antler', hornc: 0xc8b090, tail: [0.18, 0.22, 0.1, 0.2, WHITE], herd: [3, 7], sp: 2.2 }),
  arcticfox: S('Arctic fox', ['snow'], 0xe8e8e6, 0.32, 0.85, 0.4, 0.4, { hd: [0.38, 0.34, 0.32], sn: [0.16, 0.14, 0.2, WHITE], ear: [0.12, 0.14, 0.12], tail: [0.26, 0.75, 0.26, 1.1], sp: 2.2 }),
  // water and shore
  duck: S('Duck', ['water'], 0x9a7a58, 0, 0.62, 0.4, 0.3, { two: 1, nl: 0.24, np: 0.1, nw: 0.15, neckc: 0x2f7a4a, face: 0x2f7a4a, hd: [0.25, 0.24, 0.27], sn: [0.16, 0.07, 0.18, 0xf0b030], tail: [0.2, 0.2, 0.1, -0.9], move: 'swim', herd: [2, 6], sp: 0.8 }),
  swan: S('Swan', ['water'], WHITE, 0, 1, 0.6, 0.44, { two: 1, nl: 0.85, np: 0.1, nw: 0.16, hd: [0.24, 0.22, 0.32], sn: [0.13, 0.1, 0.2, 0xf08a30], tail: [0.3, 0.3, 0.14, -0.9], move: 'swim', herd: [1, 3], sp: 0.7 }),
  otter: S('Otter', ['water'], 0x7a5236, 0, 0.95, 0.36, 0.26, { nl: 0.08, np: 0.9, hd: [0.3, 0.26, 0.3], sn: [0.18, 0.14, 0.1, 0xd8b48c], ear: [0.07, 0.07, 0.12], tail: [0.16, 0.5, 0.12, 1.5], move: 'swim', herd: [1, 3], sp: 1.6 }),
  koi: S('Koi', ['water'], 0xff7a2c, 0, 0.62, 0.22, 0.24, { move: 'fish', c2: WHITE, herd: [4, 8], sp: 1.3, alt: 0xfff2e6 }),
  flamingo: S('Flamingo', ['water-edge-warm'], 0xff8fa8, 1.1, 0.7, 0.4, 0.42, { two: 1, lc: 0xe0708a, th: 0.07, nl: 0.95, np: 0.12, nw: 0.12, hd: [0.2, 0.22, 0.24], sn: [0.1, 0.1, 0.22, INK], herd: [4, 9], sp: 0.7 }),
  frog: S('Frog', ['water-edge'], 0x5fae3c, 0.08, 0.36, 0.34, 0.2, { nl: 0, np: 0, hd: [0.32, 0.16, 0.2], ear: [0.09, 0.1, 0.1], move: 'hop', herd: [1, 3], sp: 2.2 }),
};
export const LANDS = { plains: 'Plains', meadow: 'Wildflower meadow', forest: 'Forest', cherry: 'Cherry grove', lavender: 'Lavender hills', maple: 'Maple woods', bamboo: 'Bamboo grove', jungle: 'Rainforest', savanna: 'Savanna', desert: 'Desert', badlands: 'Painted canyons', snow: 'Snowfields', falls: 'Waterfall' };
const byLand = {}; for (const [k, a] of Object.entries(ANIMALS)) for (const w of a.where) (byLand[w] ??= []).push(k);
const pick = (a) => a[(Math.random() * a.length) | 0];

const SLEEPERS = /^(bear|hedgehog|frog|snake|turtle|tortoise|lizard|badger|marmot)/; // these sleep through the cold
export class Wildlife {
  constructor(actors) { this.a = actors; this.list = []; }
  clear() { this.list = []; }
  spawn(cx, cz, R) {
    const G = this.a.game, W = G.world, a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * R * 0.93, x = Math.floor(cx + Math.cos(a) * r), z = Math.floor(cz + Math.sin(a) * r); if (!W.peek(x >> 5, z >> 5)?.mesh) return;
    let where = W.biome(x, z); const wet = W.isWater(x, z), g = W.groundAt(x, z);
    if (wet) { if (U.uSnow.value > 0.45 || where === 'snow') return; where = 'water'; } else {
      if (W.occAt(x, z) || g > 66) return; for (const v of G.villages) if (Math.hypot(v.x - x, v.z - z) < 30) where = 'village';
      if (where !== 'village' && where !== 'snow' && Math.random() < 0.6 && (W.isWater(x + 3, z) || W.isWater(x - 3, z) || W.isWater(x, z + 3) || W.isWater(x, z - 3))) where = ['jungle', 'savanna', 'desert'].includes(where) && Math.random() < 0.6 ? 'water-edge-warm' : 'water-edge';
    }
    const o = byLand[where]; if (!o) return; const k = pick(o), s = ANIMALS[k]; if (this.a.chilly && where !== 'snow' && SLEEPERS.test(k)) return; const n = s.herd[0] + ((Math.random() * (s.herd[1] - s.herd[0] + 1)) | 0), herd = { x: x + 0.5, z: z + 0.5, dir: Math.random() * 6.283 }; if (this.list.filter((c) => c.k === k).length > 12) return;
    for (let i = 0; i < n; i++) for (let t = 0; t < 5; t++) {
      const X = x + Math.round((Math.random() - 0.5) * (3 + s.l * 3)), Z = z + Math.round((Math.random() - 0.5) * (3 + s.l * 3)); if (W.occAt(X, Z) || W.isWater(X, Z) !== wet || (!wet && Math.abs(W.groundAt(X, Z) - g) > 2)) continue;
      const baby = i > 1 && s.move !== 'fish' && Math.random() < (G.season === 0 ? 0.55 : G.season === 3 ? 0.12 : 0.32); this.list.push({ k, s, herd, x: X + 0.5, z: Z + 0.5, y: wet ? WL + 0.8 : W.groundAt(X, Z) + 1, dir: Math.random() * 6, w: Math.random() * 5, go: false, ph: Math.random() * 6.283, size: baby ? 0.55 : 0.93 + Math.random() * 0.14, born: 0, col: s.alt && Math.random() < 0.4 ? (s.altc ??= K(s.alt)) : s.col }); break;
    }
  }
  update(dt, cx, cz, R, view) {
    const G = this.a.game, W = G.world, t = this.a.t, night = U.uNight.value > 0.6, cosy = this.a.chilly || (G.weather.rain > 0.4), want = clamp(R * 0.62, 34, 92) * (this.a.chilly ? 0.75 : 1), ice = U.uSnow.value > 0.55; this.near = null;
    this.list = this.list.filter((c) => Math.hypot(c.x - cx, c.z - cz) < R + 10 && !(ice && (c.s.move === 'swim' || c.s.move === 'fish')));
    for (let i = 0; i < 2 && this.list.length < want; i++) this.spawn(cx, cz, R);
    for (const c of this.list) {
      const s = c.s, water = s.move === 'swim' || s.move === 'fish'; c.born = Math.min(1, c.born + dt * 1.4);
      if ((c.w -= dt) < 0) {
        c.go = !c.go && !(night && !water); c.w = c.go ? 1.2 + Math.random() * 3 : 2.5 + Math.random() * 6; if (night && !water) c.w = 6; else if (cosy && !water && !c.go) c.w *= 1.9;
        if (c.go) { const far = Math.hypot(c.herd.x - c.x, c.herd.z - c.z); if (far > 7) c.dir = Math.atan2(c.herd.x - c.x, c.herd.z - c.z); else c.dir += (Math.random() - 0.5) * 2.6; if (Math.random() < 0.08) { c.herd.x += (Math.random() - 0.5) * 22; c.herd.z += (Math.random() - 0.5) * 22; } }
      }
      if (c.go || s.move === 'fish') {
        const v = s.sp * (c.size < 0.7 ? 0.8 : 1) * dt * (c.go ? 1 : 0.35), nx = c.x + Math.sin(c.dir) * v, nz = c.z + Math.cos(c.dir) * v, X = Math.floor(nx), Z = Math.floor(nz);
        if (water ? !W.isWater(X, Z) || W.occAt(X, Z) === 1 : W.occAt(X, Z) === 1 || W.isWater(X, Z) || Math.abs(W.groundAt(X, Z) + 1 - c.y) > 1.6) { c.dir += 1.4 + Math.random(); c.block = (c.block || 0) + 1; } else { c.x = nx; c.z = nz; }
      }
      const gy = water ? WL + (s.move === 'fish' ? 0.42 : 0.72) + Math.sin(t * 1.5 + c.ph) * 0.05 : W.groundAt(Math.floor(c.x), Math.floor(c.z)) + 1; if (water || c.y === undefined) c.y += (gy - c.y) * Math.min(1, dt * 9);
      if (!water) { const e = s.l * 0.4 * c.size, fx = Math.sin(c.face ?? c.dir) * e, fz = Math.cos(c.face ?? c.dir) * e, hy = e > 0.4 ? (this.a.floor(c.x + fx, c.z + fz, c.y) + this.a.floor(c.x - fx, c.z - fz, c.y)) / 2 : this.a.floor(c.x, c.z, c.y); c.y = Math.abs(hy - (c.y ?? hy)) > 1 ? hy : c.y + (hy - c.y) * Math.min(1, dt * 10); } const mv = Math.hypot(c.x - (c.ox ?? c.x), c.z - (c.oz ?? c.z)) / Math.max(dt, 0.001); c.ox = c.x; c.oz = c.z; c.vel = (c.vel ?? 0) + (mv - (c.vel ?? 0)) * Math.min(1, dt * 7); c.wk = clamp(c.vel / s.sp * 1.3, 0, 1); c.gait = (c.gait ?? c.ph) + Math.min(16, c.vel / (Math.max(0.3, s.h) * 1.75 * c.size) * 6.283) * dt; c.hopP = (c.hopP ?? 0) + dt * (s.hop ? 7 : 11);
      let q = c.dir - (c.face ??= c.dir); q = Math.atan2(Math.sin(q), Math.cos(q)); c.face += q * Math.min(1, dt * 5);
      if (!this.a.inside(c.x, c.z, 1 + s.l / 2)) continue; if (s.move === 'swim' && c.go) this.a.phys.wake(c.x, c.z); if (s.move === 'fish') this.fish(c, t); else this.draw(c, t, night && !water && !c.go);
      if (view.dist < 135 && c.born === 1 && !G.seen.a[c.k] && Math.hypot(c.x - cx, c.z - cz) < 42) this.near = c.k;
    }
    for (const f of W.fallsNear(cx, cz, R + 10)) { // mist where the water lands
      const [dx, dz] = [[0, 1], [1, 0], [0, -1], [-1, 0]][f.dir]; if (!this.a.inside(f.x, f.z)) continue; const wx = f.x + 0.5 + dx * 1.4, wz = f.z + 0.5 + dz * 1.4, off = () => (Math.random() - 0.5) * (f.w * 2 + 1); if (Math.random() < dt * 16) this.a.puff(wx + dz * off(), WL + 0.7, wz + dx * off(), 1, MIST, { spread: 0.8, up: 1.1, v: 1, g: 0.1, s: 0.5, grow: 0.75, life: 2.4 }); if (Math.random() < dt * 24) this.a.puff(wx + dz * off(), WL + 0.9, wz + dx * off(), 2, MIST, { spread: 0.6, up: 3.2, v: 2.4, g: -13, s: 0.07, life: 0.9 }); if ((f.rt = (f.rt ?? 0) - dt) < 0) { f.rt = 0.8; this.a.phys.ring(wx + dz * off() * 0.6, wz + dx * off() * 0.6, 0.55); }
      if (Math.random() < dt * 9) this.a.puff(f.x + 0.5 - dx * 10, f.l1 + 0.8, f.z + 0.5 - dz * 10, 1, MIST, { spread: 3, up: 0.8, v: 0.8, g: 0.1, s: 0.35, grow: 0.5, life: 1.5 });
    }
  }
  fish(c, t) {
    const b = this.a.r, w = Math.sin(t * 7 + c.ph), leap = Math.max(0, Math.sin(t * 0.33 + c.ph * 3) - 0.985) * 90, y = c.y + leap, P = (px, py, pz, sx, sy, sz, col) => b.part(c.x, y, c.z, c.face + w * 0.12, c.born * c.size, px, py, pz, 0, 0, 0, sx, sy, sz, col);
    P(0, 0, 0, 0.22, 0.22, 0.6, c.col); P(0, 0.02, 0.06, 0.23, 0.23, 0.18, c.s.c2); P(w * 0.08, 0, -0.4, 0.06, 0.24, 0.24, c.col);
  }
  // Four real legs with two joints each. Walking lands them one after another; hurrying pairs them up diagonally.
  legs(c, s, y, face, sc, sleep, col, t) {
    const { h, l, w, b: d, th } = s; if (h <= 0) return; const v = c.vel ?? 0, k = c.wk ?? 0, trot = v / Math.sqrt(h) > 2.6, hop = s.move === 'hop'; root(R0, c.x, y, c.z, face, sc); const up = h * 0.52, lo = h * 0.5, b = this.a.r;
    for (const [e, f, ph] of s.two ? [[-1, 0, 0], [1, 0, 0.5]] : [[-1, 1, 0.25], [1, 1, trot ? 0.75 : 0.75], [-1, -1, trot ? 0.75 : 0], [1, -1, trot ? 0.25 : 0.5]]) {
      const q = (c.gait ?? 0) + ph * 6.283, a = Math.sin(q), sw = Math.max(0, Math.cos(q)); let hip = -0.46 * a * k, knee = (0.06 + 0.95 * sw ** 1.3 * k); const air = hop && c.go ? Math.max(0, Math.sin(c.hopP ?? 0)) : 0; if (hop) { hip = f > 0 ? -0.5 * air : 0.7 * air - 0.35 * (1 - air); knee = 0.5 * (1 - air); } if (sleep) { hip = f > 0 ? -1.35 : -1.2; knee = 2.4; }
      const back = f < 0 || s.two, x = s.two ? e * w * 0.24 : e * (w / 2 - th * 0.55), z = s.two ? 0 : f * (l / 2 - th * 0.7), rest = back && !s.waddle ? 0.22 : 0; joint(J1, R0, x, h + (sleep ? h * 0.1 : 0.03), z, hip - rest * 0.8 + (back ? 0 : 0.06)); joint(J2, J1, 0, -up, 0, (back ? knee * 0.75 + rest * 2 : -knee * 0 + knee) * 1); joint(J3, J2, 0, -lo, 0, -(hip + knee) * 0.7 - rest);
      if (!s.two) b.put(J1, 0, -up * 0.12, 0, th * 1.35, up * 1.25, th * (back ? 1.9 : 1.55), col); b.put(J1, 0, -up * 0.55, 0, th * 1.02, up * 1.12, th * 1.1, s.two ? s.leg : col === s.col ? s.leg : col, 0.97); b.put(J2, 0, -lo * 0.5, 0, th * 0.74, lo * 1.16, th * 0.76, s.leg, 0.94); b.put(J3, 0, th * 0.1, th * 0.22, th * (s.two ? 1.5 : 0.98), th * 0.5, th * (s.two ? 2 : 1.25), s.two ? s.leg : HOOF);
    }
  }
  draw(c, t, sleep) {
    const s = c.s, b = this.a.r, hop = s.move === 'hop' && c.go ? Math.max(0, Math.sin(c.hopP ?? 0)) * (s.hop ? 1.0 : 0.38) : 0, sc = c.size * c.born, rate = 9 / Math.sqrt(Math.max(0.35, s.h)), sw = c.go && s.move === 'walk' ? Math.sin(t * rate + c.ph) * 0.5 : 0, y = c.y + hop - (sleep ? s.h * 0.82 * sc : 0), eat = !c.go && !sleep && s.move === 'walk' && !s.waddle && Math.sin(t * 0.55 + c.ph) > 0.15, face = c.face + (s.waddle && c.go ? Math.sin(t * 8 + c.ph) * 0.16 : 0), breathe = 1 + Math.sin(t * 1.6 + c.ph) * 0.012;
    const Q = (px, py, pz, pit, oy, oz, sx, sy, sz, col, m) => b.part(c.x, y, c.z, face, sc, px, py, pz, pit, oy, oz, sx, sy, sz, col, m), { h, l, w, b: d, th } = s, my = h + d / 2, col = c.col;
    this.legs(c, s, y, face, sc, sleep, col, t);
    const g2 = s.two || l < 0.75, lift = s.wool ? 1.1 : 1, lean = g2 || s.wool || s.shell ? 0 : clamp((s.sp - 0.9) / 1.3, 0, 1); Q(0, my + lean * d * 0.07, 0, 0, 0, 0, w * breathe * (0.98 - lean * 0.17) * lift, d * breathe * (0.98 - lean * 0.2) * lift, l * (1.04 - lean * 0.1) * lift, col, s.wool ? 0.97 : 1); // quick animals have a tucked waist
    if (!g2) { Q(0, my + d * (0.03 - lean * 0.03), l * 0.27, lean * 0.16, 0, 0, w * 1.03, d * (1.08 + lean * 0.08), l * (0.52 - lean * 0.04), col); Q(0, my + d * (0.02 + lean * 0.03), -l * 0.28, lean * -0.2, 0, 0, w * 1.05, d * (1.03 - lean * 0.04), l * (0.5 - lean * 0.06), col); } if (s.wool) for (let i = 0; i < 14; i++) { const a = i * 2.4, q = (i / 13 - 0.5) * l * 0.95; Q(Math.cos(a) * w * 0.4, my + Math.sin(a) * d * 0.36 + 0.06, q, 0, 0, 0, w * 0.42, d * 0.42, w * 0.42, col, 0.96 + (i % 3) * 0.04); }
    const bulge = (v) => (1 - Math.min(0.99, Math.abs(v)) ** 2.7) ** (1 / 2.7), at = (q) => Math.max(bulge(q / (l * 0.52)), g2 ? 0 : 1.05 * bulge((Math.abs(q) - l * 0.27) / (l * 0.26))); // how thick the body is along its length
    if (s.pat === 'stripes') for (let i = -4; i <= 4; i++) { const q = i * l * 0.112, k = at(q) * 1.06; Q(0, my + d * 0.05, q, 0.12, 0, 0, w * k, d * k, l * 0.055, s.c2); }
    else if (s.pat === 'patch') { Q(-w * 0.12, my + d * 0.14, l * 0.14, 0, 0, 0, w * 0.92, d * 0.86, l * 0.32, s.c2); Q(w * 0.2, my + d * 0.16, -l * 0.27, 0, 0, 0, w * 0.76, d * 0.8, l * 0.3, s.c2); }
    else if (s.pat === 'spots' || s.pat === 'dots') { const k = s.pat === 'spots' ? 0.2 : 0.07; for (let i = 0; i < 10; i++) for (const e of [-1, 1]) { const q = (i / 9 - 0.5) * l * 0.82, v = [0.24, -0.12, 0.05][i % 3]; Q(e * w * 0.5 * at(q) * (1 - v * v), my + v * d, q, 0, 0, 0, 0.09, k * d * 0.95, k * l * 0.5, s.c2); } if (k > 0.1) for (let i = 0; i < 3; i++) Q(0, h + d * 0.98, (i - 1) * l * 0.28, 0, 0, 0, w * 0.5, 0.12, l * 0.16, s.c2); }
    else if (s.pat === 'yoke') Q(0, my + d * 0.03, l * 0.24, 0, 0, 0, w * 1.08, d * 1.13, l * 0.34, s.c2); else if (s.pat === 'back') Q(0, my + 0.08, -l * 0.2, 0, 0, 0, w + 0.04, d * 0.9, l * 0.5, s.c2); else if (s.pat === 'bib') Q(0, my - 0.03, l / 2, 0, 0, 0, w * 0.72, d * 0.84, 0.06, s.c2);
    if (s.shell) { const q = (s.shc ??= K(s.shell)); Q(0, my + 0.16, -0.04, 0, 0, 0, w * 1.12, 0.34, l * 0.95, q); Q(0, my + 0.38, -0.04, 0, 0, 0, w * 0.72, 0.18, l * 0.6, q, 1.2); }
    if (s.spikes) for (let i = 0; i < 6; i++) Q((i % 2 - 0.5) * 0.2, h + d, -0.2 + (i >> 1) * 0.16, -0.4, 0.06, 0, 0.06, 0.18, 0.06, s.leg, 0.7);
    if (s.hump) { const q = s.humpc ? (s.huc ??= K(s.humpc)) : col; if (s.hump === 2) for (const z of [-0.36, 0.34]) Q(0, h + d + 0.12, z, 0, 0, 0, w * 0.6, 0.46, 0.46, q, 0.95); else Q(0, my + 0.2, l * 0.24, 0, 0, 0, w + 0.06, d + 0.14, l * 0.46, q); }
    if (s.two && !s.waddle && !s.hop) for (const e of [-1, 1]) Q(e * (w / 2 + 0.02), my + 0.03, -0.04, 0, 0, 0, 0.07, d * 0.62, l * 0.7, col, 0.9); if (s.waddle) for (const e of [-1, 1]) Q(e * (w / 2 + 0.03), my + 0.25, 0, 0, -0.22, 0, 0.09, 0.6, 0.24, col);
    if (s.fan) { const open = Math.sin(t * 0.25 + c.ph) > 0 && !sleep; if (open) { for (let i = -3; i <= 3; i++) { const a = i * 0.36; Q(Math.sin(a) * 0.75, my + 0.2 + Math.cos(a) * 0.75, -l * 0.42, 0, 0, 0, 0.3, 0.62, 0.05, s.f1 ??= K(0x2fae7a), 0.85 + (i & 1) * 0.2); Q(Math.sin(a) * 1.02, my + 0.2 + Math.cos(a) * 1.02, -l * 0.38, 0, 0, 0, 0.17, 0.17, 0.05, s.f2 ??= K(0x3f5fe0)); } } else Q(0, my - 0.05, -l * 0.5, 0, 0, -0.6, 0.34, 0.12, 1.3, s.f1 ??= K(0x2fae7a)); }
    if (s.tail) { const [tw, tl, tz, tp, tc] = s.tail, wag = s.wag ? Math.sin(t * 11) * 0.35 : Math.sin(t * 1.7 + c.ph) * 0.08, up = tp < 0 ? 1 : -1, pit = tp < 0 ? tp + wag * 0.4 : tp + wag, tcol = s.tail[4].equals(s.col) ? col : tc; const ay = h + d * 0.86, az = -l / 2 + 0.04, two = tl > 0.45, p2 = two ? pit * (tp < 0 ? 0.55 : 0.5) + Math.sin(t * (s.wag ? 11 : 1.7) + c.ph - 0.9) * 0.22 : pit, a1 = two ? tl * 0.52 : 0, by = ay + Math.cos(pit) * up * a1, bz = az + Math.sin(pit) * up * a1, rest = tl - a1; if (two) Q(0, ay, az, pit, up * tl * 0.27, 0, tw, tl * 0.6, tz, tcol); Q(0, by, bz, p2, up * rest / 2, 0, tw * (two ? 0.9 : 1), rest * 1.1, tz * (two ? 0.9 : 1), tcol); if (s.tip !== undefined) Q(0, by, bz, p2, up * rest * 0.94, 0, tw * 1.35, tl * 0.24, tz * 1.35, s.tipc ??= K(s.tip)); if (s.ring) for (let i = 1; i < 4; i++) Q(0, h + d * 0.86, -l / 2 + 0.04, pit, up * tl * i * 0.25, 0, tw * 1.05, tl * 0.09, tz * 1.05, s.rc ??= K(0x3a2420)); }
    // neck and head: a grazing animal lowers its neck until the head meets the grass
    const reach = Math.max(0, h + d * 0.8 - 0.15), low = s.nl > 0.4 ? Math.PI / 2 + Math.asin(clamp((reach - s.hd[1] * 0.5) / Math.max(0.1, s.nl), 0, 0.85)) : s.np + 0.5; c.nk = (c.nk ?? s.np) + ((sleep ? Math.max(s.np, 1.25) : eat && !s.trunk && h > 0 ? low : s.np) - (c.nk ?? s.np)) * 0.06;
    const np = c.nk + (c.go && s.move === 'walk' ? Math.sin((c.gait ?? 0) * 2) * 0.05 : 0), ny = h + d * (s.two ? 0.82 : 0.8), nz = l / 2 - w * 0.1, nw = s.nw ?? w * 0.46, hx = s.hd, ncol = s.neckc !== undefined ? (s.nc ??= K(s.neckc)) : col, fc = s.face ?? col, ty = ny + Math.cos(np) * s.nl, tz = nz + Math.sin(np) * s.nl, hp = clamp((np - s.np) * 0.5, 0, 0.8), H = (px, oy, oz, sx, sy, sz, cc, m) => Q(px, ty, tz, hp, oy, oz, sx, sy, sz, cc, m);
    if (s.nl > 0.08) { Q(0, ny, nz, np, s.nl * 0.22, 0, nw * 1.35, s.nl * 0.75 + nw * 0.7, nw * 1.45, ncol); Q(0, ny, nz, np, s.nl * 0.62, 0, nw, s.nl * 0.95 + nw * 0.4, nw * 1.05, ncol); if (s.pat === 'spots') for (let i = 0; i < 8; i++) Q((i % 2 - 0.5) * nw * 0.95, ny, nz, np, s.nl * (0.12 + i * 0.105), (i % 3 - 1) * nw * 0.22, 0.09, 0.2, 0.17, s.c2); if (s.pat === 'stripes' && s.nl > 0.5) for (let i = 0; i < 4; i++) Q(0, ny, nz, np, s.nl * (0.2 + i * 0.2), 0, nw * 1.16, 0.06, nw * 1.22, s.c2); } if (s.mane) Q(0, ny, nz, np, s.nl / 2 + 0.1, -nw / 2, 0.12, s.nl + 0.4, 0.14, s.mc ??= K(s.mane));
    const hz = hx[2] * 0.35, hy = hx[1] * 0.25; if (s.ruff) { const q = s.rf ??= K(s.ruff); H(0, hy - hx[1] * 0.1, hz - hx[2] * 0.45, hx[0] * 1.5, hx[1] * 1.55, hx[2] * 0.8, q); for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283, v = 0.88 + (i * 7 % 5) * 0.06; H(Math.sin(a) * hx[0] * 0.62, hy - hx[1] * 0.08 + Math.cos(a) * hx[1] * 0.66, hz - hx[2] * (0.28 + (i % 2) * 0.16), hx[0] * 0.62, hx[1] * 0.66, hx[2] * 0.62, q, v); } Q(0, my + d * 0.02, l * 0.42, 0.2, 0, 0, w * 0.84, d * 1.12, l * 0.3, q, 0.9); } H(0, hy, hz, hx[0], hx[1], hx[2] * 0.96, fc); if (!s.two) H(0, hy - hx[1] * 0.1, hz + hx[2] * 0.3, hx[0] * 0.68, hx[1] * 0.66, hx[2] * 0.62, fc, 0.99);
    const front = hz + hx[2] / 2; if (s.sn) H(0, hy - hx[1] * 0.2, front + s.sn[2] / 2 - 0.02, s.sn[0], s.sn[1], s.sn[2], s.sn[3]);
    const ex = hx[0] / 2, ey = hy + hx[1] * 0.16, ez = front - hx[2] * 0.24, es = clamp(hx[1] * 0.17, 0.045, 0.12); if (s.mask) for (const e of [-1, 1]) H(e * ex * 0.62, ey, front, ex * 0.62, es * 2.2, 0.05, INKC); if (!sleep) for (const e of [-1, 1]) H(e * (ex * 0.86), ey, ez + hx[2] * 0.06, 0.07, es, es, s.face && s.face.r < 0.1 ? WHITEC : INKC);
    if (s.ear) { const [ew, eh, gap] = s.ear; for (const e of [-1, 1]) H(e * gap, hy + hx[1] / 2 + eh * 0.42, hz - hx[2] * 0.26, ew, eh, 0.07, s.earc.equals(s.col) ? col : s.earc, 0.95); } if (s.bigear) for (const e of [-1, 1]) H(e * (ex + 0.3 + Math.sin(t * 1.4 + c.ph) * 0.06), hy + 0.05, hz - 0.28, 0.72, 1.15, 0.12, col, 0.92);
    if (s.crest !== undefined) H(0, hy + hx[1] / 2 + 0.05, hz - 0.02, 0.07, 0.13, hx[2] * 0.7, s.cc ??= K(s.crest)); if (s.beard) H(0, hy - hx[1] * 0.75, front - 0.14, 0.12, 0.26, 0.12, col, 0.75); if (s.tusk) for (const e of [-1, 1]) H(e * ex * 0.7, hy - hx[1] * 0.42, front + s.tusk * 0.3, 0.09, 0.1, s.tusk, s.hornc);
    if (s.trunk) { const sway = Math.sin(t * 0.8 + c.ph) * 0.22 - 0.1; Q(0, ty + hy * 0.6, tz + front - 0.05, sway, -0.5, 0, 0.36, 1.1, 0.36, col, 0.97); Q(0, ty + hy * 0.6 - Math.cos(sway) * 1, tz + front - 0.05 - Math.sin(sway) * 1, sway * 1.8 - 0.25, -0.4, 0, 0.27, 0.85, 0.27, col, 0.94); }
    if (s.horn && c.size > 0.7) { const q = s.hornc, top = hy + hx[1] / 2; for (const e of [-1, 1]) {
      if (s.horn === 'antler') { H(e * 0.15, top + 0.28, hz - 0.12, 0.08, 0.6, 0.08, q); H(e * 0.27, top + 0.42, hz - 0.12, 0.24, 0.07, 0.07, q); H(e * 0.37, top + 0.6, hz - 0.12, 0.07, 0.36, 0.07, q); H(e * 0.17, top + 0.32, hz + 0.05, 0.06, 0.06, 0.28, q); }
      else if (s.horn === 'palm') { H(e * 0.34, top + 0.12, hz - 0.1, 0.4, 0.1, 0.1, q); H(e * 0.68, top + 0.34, hz - 0.1, 0.34, 0.44, 0.1, q); H(e * 0.8, top + 0.62, hz - 0.1, 0.08, 0.22, 0.08, q); H(e * 0.6, top + 0.64, hz - 0.1, 0.08, 0.22, 0.08, q); }
      else if (s.horn === 'short') { H(e * (ex + 0.1), top - 0.06, hz - 0.1, 0.24, 0.1, 0.1, q); H(e * (ex + 0.2), top + 0.06, hz - 0.1, 0.09, 0.2, 0.09, q); } else if (s.horn === 'back') { H(e * 0.1, top + 0.16, hz - 0.12, 0.08, 0.36, 0.1, q); H(e * 0.11, top + 0.34, hz - 0.24, 0.08, 0.1, 0.28, q); } else if (s.horn === 'knob') H(e * 0.11, top + 0.12, hz - 0.12, 0.09, 0.26, 0.09, q); }
      if (s.horn === 'nose') { H(0, top + 0.1, front - 0.16, 0.18, 0.62, 0.2, q); H(0, top + 0.02, front - 0.44, 0.14, 0.3, 0.16, q); } }
  }
}
const MIST = [K(0xffffff), K(0xdff4fa), K(0xc4e9f4)], INKC = K(0x17181c), HOOF = K(0x3a322c), WHITEC = K(0xffffff);
