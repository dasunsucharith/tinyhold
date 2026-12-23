// Every animal in the world, as plain data, plus how they live and how they are drawn.
// To add one: give it a name, sizes, colours and the landscapes it likes. Nothing else needs to change.
import * as THREE from 'three';
import { WL } from '../world/world.js';
import { U } from './materials.js';
import { clamp } from '../core/noise.js';
import { wayAt } from '../sim/streets.js';
import { mat, root, joint } from './rig.js';
import { coat } from './sculpt.js';
const R0 = mat(), J1 = mat(), J2 = mat(), J3 = mat(), J4 = mat(), J5 = mat();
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
  peacock: S('Peacock', ['jungle', 'cherry', 'ceylon', 'paddy'], 0x1f66b8, 0.4, 0.7, 0.36, 0.4, { two: 1, lc: 0x8a7a60, th: 0.07, nl: 0.55, np: 0.1, nw: 0.17, hd: [0.2, 0.22, 0.24], sn: [0.07, 0.07, 0.14, 0xd8c8a0], crest: 0x2fae8a, fan: 1, sp: 0.9 }),
  // grassland giants
  elephant: S('Elephant', ['savanna', 'jungle'], 0x8f949c, 1.45, 2.7, 1.7, 1.75, { th: 0.52, nl: 0.1, np: 1, hd: [1.05, 1.1, 0.95], trunk: 1, bigear: 1, tusk: 0.6, tail: [0.09, 0.9, 0.09, 0.15], herd: [2, 5], sp: 1.1 }),
  giraffe: S('Giraffe', ['savanna'], 0xf0c468, 2, 1.7, 0.8, 0.95, { th: 0.2, nl: 2.7, np: 0.22, nw: 0.36, hd: [0.38, 0.4, 0.75], ear: [0.2, 0.1, 0.2], horn: 'knob', hornc: 0x5a3a26, pat: 'spots', c2: 0xa8602c, tail: [0.08, 0.9, 0.08, 0.1], herd: [2, 4], sp: 1.6 }),
  zebra: S('Zebra', ['savanna'], 0xe6e3da, 0.95, 1.55, 0.66, 0.74, { pat: 'stripes', nl: 0.75, np: 0.6, hd: [0.32, 0.38, 0.66], sn: [0.26, 0.24, 0.14, INK], ear: [0.09, 0.2, 0.1], mane: INK, tail: [0.1, 0.65, 0.1, 0.15], herd: [3, 7], sp: 2.6 }),
  lion: S('Lion', ['savanna'], 0xdca14e, 0.66, 1.65, 0.62, 0.7, { hd: [0.52, 0.5, 0.46], sn: [0.28, 0.22, 0.2, CREAM], ruff: 0x9a5a28, tail: [0.1, 0.95, 0.1, 0.6], tip: 0x6a3a20, herd: [2, 4], sp: 1.5 }),
  rhino: S('Rhino', ['savanna'], 0x9a958e, 0.7, 2.1, 1.15, 1.15, { th: 0.36, nl: 0.1, np: 1.3, hd: [0.6, 0.62, 0.95], ear: [0.14, 0.2, 0.2], horn: 'nose', herd: [1, 3], sp: 1.1 }),
  gazelle: S('Gazelle', ['savanna', 'desert'], 0xd9a05c, 0.9, 1.05, 0.44, 0.5, { th: 0.1, nl: 0.6, np: 0.4, hd: [0.26, 0.28, 0.44], ear: [0.16, 0.09, 0.15], horn: 'back', hornc: INK, tail: [0.12, 0.24, 0.08, 0.2, WHITE], herd: [4, 8], sp: 3.6 }),
  ostrich: S('Ostrich', ['savanna'], 0x2c2c32, 1.15, 0.95, 0.72, 0.7, { two: 1, lc: 0xd8a898, th: 0.13, nl: 1.15, np: 0.12, nw: 0.15, neckc: 0xd8a898, face: 0xd8a898, hd: [0.24, 0.22, 0.28], sn: [0.14, 0.08, 0.2, 0xc09070], tail: [0.5, 0.44, 0.2, 0.7, WHITE], herd: [2, 4], sp: 3.4 }),
  // the island of Sri Lanka
  isleelephant: S('Sri Lankan elephant', ['ceylon', 'paddy'], 0x6f6a6c, 1.35, 2.6, 1.68, 1.72, { th: 0.5, nl: 0.1, np: 1, hd: [1.0, 1.12, 0.92], trunk: 1, bigear: 0.62, tail: [0.09, 0.95, 0.09, 0.15], herd: [2, 5], sp: 1 }),
  buffalo: S('Water buffalo', ['paddy', 'village-isle'], 0x3c3a40, 0.66, 1.85, 1.0, 0.98, { hd: [0.5, 0.5, 0.66], sn: [0.42, 0.26, 0.18, 0x57525a], ear: [0.26, 0.12, 0.3], horn: 'back', hornc: 0x6a6460, tail: [0.08, 0.8, 0.08, 0.15], herd: [2, 4], sp: 0.9 }),
  isleleopard: S('Leopard', ['ceylon', 'tea'], 0xd9a24c, 0.56, 1.5, 0.5, 0.56, { pat: 'spots', c2: 0x33241c, hd: [0.44, 0.42, 0.4], sn: [0.24, 0.18, 0.18, CREAM], ear: [0.12, 0.12, 0.16], tail: [0.1, 1.05, 0.1, 0.7], herd: [1, 1], sp: 2.2 }),
  slothbear: S('Sloth bear', ['ceylon'], 0x25211f, 0.5, 1.35, 0.9, 0.86, { nl: 0.16, np: 1, hd: [0.52, 0.5, 0.46], sn: [0.26, 0.2, 0.3, 0xcbb89a], ear: [0.18, 0.18, 0.22], herd: [1, 2], sp: 1.1 }),
  macaque: S('Toque macaque', ['ceylon', 'tea', 'village-isle'], 0xb07a44, 0.32, 0.52, 0.32, 0.36, { face: 0xe0a890, hd: [0.32, 0.32, 0.28], ear: [0.11, 0.13, 0.2], tail: [0.07, 0.8, 0.07, -0.5], herd: [3, 7], sp: 2.4 }),
  chital: S('Spotted deer', ['ceylon', 'tea', 'coast'], 0xb87238, 0.85, 1.2, 0.52, 0.58, { nl: 0.62, np: 0.45, hd: [0.28, 0.3, 0.48], ear: [0.18, 0.1, 0.18], horn: 'antler', hornc: 0x7a5334, tail: [0.16, 0.26, 0.1, 0.2, WHITE], pat: 'dots', c2: 0xfaf0dc, herd: [3, 7], sp: 3 }),
  junglefowl: S('Jungle fowl', ['ceylon', 'tea', 'village-isle'], 0xc85a24, 0.26, 0.56, 0.38, 0.4, { two: 1, lc: 0xe0b060, nl: 0.24, np: 0.2, neckc: 0xf0a83c, hd: [0.22, 0.24, 0.24], sn: [0.09, 0.07, 0.13, 0xd8c8a0], crest: 0xe5383d, tail: [0.14, 0.5, 0.14, -0.6, 0x23305a], herd: [1, 3], sp: 1.6 }),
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
for (const s of Object.values(ANIMALS)) { s.hoof = /^(Cow|Pig|Sheep|Goat|Horse|Alpaca|Deer|Wild boar|Moose|Giraffe|Zebra|Rhino|Gazelle|Camel|Bison|Reindeer|Water buffalo|Spotted deer)$/.test(s.name); s.long = s.hoof && s.name !== 'Pig' || /^(Kangaroo|Capybara|Armadillo)$/.test(s.name); }
export const LANDS = { plains: 'Plains', meadow: 'Wildflower meadow', forest: 'Forest', cherry: 'Cherry grove', lavender: 'Lavender hills', maple: 'Maple woods', bamboo: 'Bamboo grove', jungle: 'Rainforest', savanna: 'Savanna', desert: 'Desert', badlands: 'Painted canyons', snow: 'Snowfields', falls: 'Waterfall', coast: 'Palm coast', paddy: 'Rice terraces', tea: 'Tea hills' };
// Places and animals only Sri Lanka has are only counted there.
const ISLE = new Set(['coast', 'paddy', 'tea', 'isleelephant', 'buffalo', 'isleleopard', 'slothbear', 'macaque', 'chital', 'junglefowl']);
export const here = (T, home) => (home === 'lanka' ? T : Object.fromEntries(Object.entries(T).filter(([k]) => !ISLE.has(k))));
const byLand = {}; for (const [k, a] of Object.entries(ANIMALS)) for (const w of a.where) (byLand[w] ??= []).push(k);
const pick = (a) => a[(Math.random() * a.length) | 0];

const SLEEPERS = /^(bear|hedgehog|frog|snake|turtle|tortoise|lizard|badger|marmot)/; // these sleep through the cold
const PINK = K(0xff7fa8);
export class Wildlife {
  constructor(actors) { this.a = actors; this.list = []; }
  clear() { this.list = []; }
  spawn(cx, cz, R) {
    const G = this.a.game, W = G.world, a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * R * 0.93, x = Math.floor(cx + Math.cos(a) * r), z = Math.floor(cz + Math.sin(a) * r); if (!W.peek(x >> 5, z >> 5)?.mesh) return;
    let where = W.biome(x, z); const wet = W.isWater(x, z), g = W.groundAt(x, z);
    if (wet) { if (U.uSnow.value > 0.45 || where === 'snow') return; where = 'water'; } else {
      if (W.occAt(x, z) || g > 66) return; for (const v of G.villages) if (Math.hypot(v.x - x, v.z - z) < 30) where = 'village';
      if (where !== 'village' && where !== 'snow' && Math.random() < 0.6 && (W.isWater(x + 3, z) || W.isWater(x - 3, z) || W.isWater(x, z + 3) || W.isWater(x, z - 3))) where = ['jungle', 'savanna', 'desert', 'coast', 'paddy'].includes(where) && Math.random() < 0.6 ? 'water-edge-warm' : 'water-edge';
    }
    if (W.home === 'lanka' && Math.hypot(x, z) < 330) { if (where === 'jungle') where = 'ceylon'; else if (where === 'village' && Math.random() < 0.45) where = 'village-isle'; }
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
        if (water ? !W.isWater(X, Z) || W.occAt(X, Z) === 1 : W.occAt(X, Z) === 1 || W.isWater(X, Z) || Math.abs(W.groundAt(X, Z) + 1 - c.y) > 1.6 || (wayAt(W, X, Z) && !wayAt(W, Math.floor(c.x), Math.floor(c.z)))) { c.dir += 1.4 + Math.random(); c.block = (c.block || 0) + 1; } else { c.x = nx; c.z = nz; }
      }
      const gy = water ? WL + (s.move === 'fish' ? 0.42 : 0.72) + Math.sin(t * 1.5 + c.ph) * 0.05 : W.groundAt(Math.floor(c.x), Math.floor(c.z)) + 1; if (water || c.y === undefined) c.y += (gy - c.y) * Math.min(1, dt * 9);
      if (!water) { const e = s.l * 0.4 * c.size, fx = Math.sin(c.face ?? c.dir) * e, fz = Math.cos(c.face ?? c.dir) * e, hy = e > 0.4 ? (this.a.floor(c.x + fx, c.z + fz, c.y) + this.a.floor(c.x - fx, c.z - fz, c.y)) / 2 : this.a.floor(c.x, c.z, c.y); c.y = Math.abs(hy - (c.y ?? hy)) > 1 ? hy : c.y + (hy - c.y) * Math.min(1, dt * 10); } const mv = Math.hypot(c.x - (c.ox ?? c.x), c.z - (c.oz ?? c.z)) / Math.max(dt, 0.001); c.ox = c.x; c.oz = c.z; c.vel = (c.vel ?? 0) + (mv - (c.vel ?? 0)) * Math.min(1, dt * 7); c.wk = clamp(c.vel / s.sp * 1.3, 0, 1); c.gait = (c.gait ?? c.ph) + Math.min(16, c.vel / (Math.max(0.3, s.h) * 1.75 * c.size) * 6.283) * dt; c.hopP = (c.hopP ?? 0) + dt * (s.hop ? 7 : 11);
      let q = c.dir - (c.face ??= c.dir); q = Math.atan2(Math.sin(q), Math.cos(q)); c.face += q * Math.min(1, dt * 5);
      if (!this.a.inside(c.x, c.z, 1 + s.l / 2) || this.a.rooms.over(c.x, c.z)) continue; if (s.move === 'swim' && c.go) this.a.phys.wake(c.x, c.z); if (s.move === 'fish') this.fish(c, t); else { const y = c.y; if (c.pet > 0) { c.pet -= dt; this.hearts(c); if (!water && s.h < 1.2) c.y += 0.16 * Math.abs(Math.sin(c.pet * 7)) * Math.min(1, c.pet); } this.draw(c, t, night && !water && !c.go); c.y = y; }
      if (view.dist < 135 && c.born === 1 && !G.seen.a[c.k] && Math.hypot(c.x - cx, c.z - cz) < 42) this.near = c.k;
    }
    for (const f of W.fallsNear(cx, cz, R + 10)) { // mist where the water lands
      const [dx, dz] = [[0, 1], [1, 0], [0, -1], [-1, 0]][f.dir]; if (!this.a.inside(f.x, f.z)) continue; const wx = f.x + 0.5 + dx * 1.4, wz = f.z + 0.5 + dz * 1.4, off = () => (Math.random() - 0.5) * (f.w * 2 + 1); if (Math.random() < dt * 16) this.a.puff(wx + dz * off(), WL + 0.7, wz + dx * off(), 1, MIST, { spread: 0.8, up: 1.1, v: 1, g: 0.1, s: 0.5, grow: 0.75, life: 2.4 }); if (Math.random() < dt * 24) this.a.puff(wx + dz * off(), WL + 0.9, wz + dx * off(), 2, MIST, { spread: 0.6, up: 3.2, v: 2.4, g: -13, s: 0.07, life: 0.9 }); if ((f.rt = (f.rt ?? 0) - dt) < 0) { f.rt = 0.8; this.a.phys.ring(wx + dz * off() * 0.6, wz + dx * off() * 0.6, 0.55); } for (let n = 0; n < 2; n++) this.a.phys.wake(wx + dz * off() * 0.9 + (Math.random() - 0.5) * 0.8, wz + dx * off() * 0.9 + (Math.random() - 0.5) * 0.8, 0.45, 0.13 * Math.random());
      if (Math.random() < dt * 9) this.a.puff(f.x + 0.5 - dx * 10, f.l1 + 0.8, f.z + 0.5 - dz * 10, 1, MIST, { spread: 3, up: 0.8, v: 0.8, g: 0.1, s: 0.35, grow: 0.5, life: 1.5 });
    }
  }
  // Stroked by the player: it stops, turns to look, and is pleased about it.
  pet(c, yaw) { c.go = false; c.w = 3.5; c.pet = 1.8; if (c.s.move !== 'swim') c.dir = yaw; c.turn = yaw; }
  // Three small hearts, one after another, rising over its back.
  hearts(c) { for (let i = 0; i < 3; i++) { const u = (1.8 - c.pet) / 1.1 - i * 0.28; if (u <= 0 || u >= 1) continue; const k = Math.sin(Math.PI * Math.min(1, u * 1.15)) ** 0.5 * (0.2 + 0.05 * i), y = c.y + (c.s.h + c.s.b + c.s.nl * 0.6) * c.size + 0.35 + u * 1.2, a = (i - 1) * 0.42 + Math.sin(u * 6 + i) * 0.1; root(R0, c.x + Math.cos(c.turn) * a, y, c.z - Math.sin(c.turn) * a, c.turn, k); for (const e of [-1, 1]) { joint(J1, R0, e * 0.24, 0, 0, 0, 0, e * -0.72); this.a.r.put(J1, 0, 0, 0, 0.62, 1.12, 0.42, PINK, 1.25); } } }
  fish(c, t) {
    const k = this.a.kit, w = Math.sin(t * 7 + c.ph), leap = Math.max(0, Math.sin(t * 0.33 + c.ph * 3) - 0.985) * 90; root(R0, c.x, c.y + leap, c.z, c.face + w * 0.1, c.born * c.size); k.put('afish', R0, c.col, 1, 0.24, 0.26, 0.62); this.a.r.put(R0, 0, 0.03, 0.07, 0.235, 0.24, 0.17, c.s.c2); this.a.r.put(R0, 0, 0.05, -0.15, 0.16, 0.18, 0.1, c.s.c2);
    joint(J1, R0, 0, 0, -0.26, 0, w * 0.5); k.put('afin', J1, c.col, 1.05, 0.2, 0.3, 0.26); for (const e of [-1, 1]) { joint(J1, R0, e * 0.09, -0.05, 0.1, 0, e * (0.8 + w * 0.25), 0); k.put('afin', J1, c.col, 0.95, 0.12, 0.12, 0.16); }
  }
  // Four real legs with two joints each. Walking lands them one after another; hurrying pairs them up diagonally.
  legs(c, s, y, face, sc, sleep, col, t) {
    const { h, l, w, b: d, th } = s; if (h <= 0) return; const v = c.vel ?? 0, k = c.wk ?? 0, trot = v / Math.sqrt(h) > 2.6, hop = s.move === 'hop'; root(R0, c.x, y, c.z, face, sc); const up = h * 0.52, lo = h * 0.5, b = this.a.r;
    for (const [e, f, ph] of s.two ? [[-1, 0, 0], [1, 0, 0.5]] : [[-1, 1, 0.25], [1, 1, trot ? 0.75 : 0.75], [-1, -1, trot ? 0.75 : 0], [1, -1, trot ? 0.25 : 0.5]]) {
      const q = (c.gait ?? 0) + ph * 6.283, a = Math.sin(q), sw = Math.max(0, Math.cos(q)); let hip = -0.46 * a * k, knee = (0.06 + 0.95 * sw ** 1.3 * k); const air = hop && c.go ? Math.max(0, Math.sin(c.hopP ?? 0)) : 0; if (hop) { hip = f > 0 ? -0.5 * air : 0.7 * air - 0.35 * (1 - air); knee = 0.5 * (1 - air); } if (sleep) { hip = f > 0 ? -1.35 : -1.2; knee = 2.4; }
      const back = f < 0 || s.two, x = s.two ? e * w * 0.24 : e * (w / 2 - th * 0.7), z = s.two ? 0 : f * (l / 2 - th * 0.7), rest = back && !s.waddle ? 0.22 : 0; joint(J1, R0, x, h + (sleep ? h * 0.1 : 0.03), z, hip - rest * 0.8 + (back ? 0 : 0.06)); joint(J2, J1, 0, -up, 0, (back ? knee * 0.75 + rest * 2 : -knee * 0 + knee) * 1); joint(J3, J2, 0, -lo, 0, -(hip + knee) * 0.7 - rest);
      const kt = this.a.kit, tk = s.two ? 1 : back ? 1.75 : 1.45; kt.put('ahaunch', J1, s.two ? s.leg : col, 0.98, th * tk * (s.two ? 0.95 : 0.76), up * 1.02, th * tk * (th > 0.22 ? 0.98 : 1.12)); kt.put('ashank', J2, s.leg.equals(s.col) ? col : s.leg, 0.95, th * 1.25, lo, th * 1.28); if (s.two) { b.put(J3, 0, th * 0.1, th * 0.22, th * 1.5, th * 0.5, th * 2, s.leg); if (!s.waddle && !s.hop) for (const q of [-0.5, 0, 0.5]) b.put(J3, q * th * 1.3, th * 0.02, th * 0.95, th * 0.4, th * 0.3, th * 1.3, s.leg, 0.9); } else if (s.hoof) kt.put('ahoof', J3, HOOF, 1, th * 1.1, th * 0.62, th * 1.3, 0, th * 0.16, th * 0.14); else kt.put('apaw', J3, s.leg.equals(s.col) ? col : s.leg, 0.96, th * 1.3, th * 0.6, th * 1.75, 0, th * 0.14, th * 0.3);
    }
  }
  draw(c, t, sleep) {
    const s = c.s, b = this.a.r, hop = s.move === 'hop' && c.go ? Math.max(0, Math.sin(c.hopP ?? 0)) * (s.hop ? 1.0 : 0.38) : 0, sc = c.size * c.born, rate = 9 / Math.sqrt(Math.max(0.35, s.h)), sw = c.go && s.move === 'walk' ? Math.sin(t * rate + c.ph) * 0.5 : 0, y = c.y + hop - (sleep ? s.h * 0.82 * sc : 0), eat = !c.go && !sleep && s.move === 'walk' && !s.waddle && Math.sin(t * 0.55 + c.ph) > 0.15, face = c.face + (s.waddle && c.go ? Math.sin(t * 8 + c.ph) * 0.16 : 0), breathe = 1 + Math.sin(t * 1.6 + c.ph) * 0.012;
    const Q = (px, py, pz, pit, oy, oz, sx, sy, sz, col, m) => b.part(c.x, y, c.z, face, sc, px, py, pz, pit, oy, oz, sx, sy, sz, col, m), { h, l, w, b: d, th } = s, my = h + d / 2, col = c.col;
    this.legs(c, s, y, face, sc, sleep, col, t);
    const kt = this.a.kit, BD = root(R0, c.x, y, c.z, face, sc), g2 = s.two || l < 0.75, lift = s.wool ? 1.14 : 1, shape = s.waddle || s.hop ? 'apear' : s.two ? 'afowl' : s.wool ? 'awool' : g2 || s.shell || s.move === 'swim' ? 'aplump' : 'abody', marked = s.pat && s.pat !== 'bib'; if (marked && !s.skin) { const S2 = [w * 1.05, d * 1.05, l * 1.06], id = s.name; s.skin = 'abody:' + id; kt.more[s.skin] = () => coat('abody', s.pat, S2, s.col, s.c2); if (/spots|stripes/.test(s.pat) && s.nl > 0.5) { s.nskin = 'aneck:' + id; const nw = s.nw ?? w * 0.46; kt.more[s.nskin] = () => coat('aneck', s.pat, [nw, s.nl, nw], s.col, s.c2); } } kt.put(marked ? s.skin : shape, BD, col, 1, w * 1.05 * breathe * lift, d * 1.05 * breathe * lift, l * (s.two ? 1.16 : 1.06) * lift, 0, my, 0);
    if (s.pat === 'bib') kt.put('abib', BD, s.c2, 1, w * 1.02, d * 1.02, l * 1.12, 0, my, 0);
    if (s.shell) { const q = (s.shc ??= K(s.shell)); kt.put('ashell', BD, q, 1.15, w * 1.16, 0.56, l * 1.0, 0, my + 0.2, -0.04); }
    if (s.spikes) for (let i = 0; i < 26; i++) { const a = ((i * 0.618) % 1 - 0.5) * 2.4, q = (i / 25 - 0.62) * l * 0.8; joint(J5, BD, Math.sin(a) * w * 0.4, my + Math.cos(a) * d * 0.4, q, -0.7, 0, -a); this.a.k.put(J5, 0, 0.06, 0, 0.055, 0.17, 0.055, s.leg, 0.6 + (i % 3) * 0.2); }
    if (s.hump) { const q = s.humpc ? (s.huc ??= K(s.humpc)) : col; if (s.hump === 2) for (const z of [-0.36, 0.34]) kt.put('ahump', BD, q, 0.97, w * 0.72, 0.62, 0.66, 0, h + d + 0.12, z); else Q(0, my + 0.2, l * 0.24, 0, 0, 0, w + 0.06, d + 0.14, l * 0.46, q); }
    if (s.two && !s.waddle && !s.hop) for (const e of [-1, 1]) kt.put('bfold', BD, s.name === 'Ostrich' || s.name === 'Peacock' ? col : col, 0.93, 1.9 * w, d * 4.4, l * 1.45, e * w * 0.45, my + d * 0.1, -l * 0.02); if (s.waddle) for (const e of [-1, 1]) { joint(J5, BD, e * w * 0.42, my + d * 0.22, 0, 0, 0, e * (0.22 + (c.go ? 0.2 + Math.sin(t * 8 + c.ph) * 0.12 : 0))); b.put(J5, 0, -0.26, 0, 0.08, 0.6, 0.25, col); }
    if (s.fan) { const open = Math.sin(t * 0.25 + c.ph) > 0 && !sleep; if (open) { for (let i = -3; i <= 3; i++) { const a = i * 0.36; joint(J5, BD, 0, my + 0.1, -l * 0.42, -0.12, 0, -a); kt.put('afan', J5, s.f1 ??= K(0x2fae7a), 0.85 + (i & 1) * 0.2, 0.42, 1.25, 0.06); Q(Math.sin(a) * 1.02, my + 0.2 + Math.cos(a) * 1.02, -l * 0.38, 0, 0, 0, 0.17, 0.17, 0.05, s.f2 ??= K(0x3f5fe0)); } } else Q(0, my - 0.05, -l * 0.5, 0, 0, -0.6, 0.34, 0.12, 1.3, s.f1 ??= K(0x2fae7a)); }
    if (s.tail) { const [tw, tl, tz, tp, tc] = s.tail, wag = s.wag ? Math.sin(t * 11) * 0.35 : Math.sin(t * 1.7 + c.ph) * 0.08, up = tp < 0 ? 1 : -1, pit = tp < 0 ? tp + wag * 0.4 : tp + wag, tcol = s.tail[4].equals(s.col) ? col : tc; const ay = h + d * (s.two ? 0.74 : 0.8), az = -l / 2 + (s.two ? 0.02 : 0.07), long = tl > 0.45 && tz < 0.14, a1 = long ? tl * 0.5 : tl; joint(J1, BD, 0, ay, az, up > 0 ? pit : pit + Math.PI); if (long) { kt.put('atail', J1, tcol, 1, tw * 1.25, a1, tz * 1.25); joint(J2, J1, 0, a1, 0, Math.sin(t * (s.wag ? 11 : 1.7) + c.ph - 0.9) * 0.22 + (tp < 0 ? -0.35 : pit > 0.4 ? -0.45 : 0.1)); kt.put('atail', J2, tcol, 0.98, tw, tl - a1, tz); if (s.hoof || s.ruff) kt.put('atuft', J2, s.tip !== undefined ? s.tipc ??= K(s.tip) : tcol, 0.7, tw * 2.6, -tl * 0.34, tz * 2.6, 0, tl - a1 + tl * 0.22, 0); else if (s.tip !== undefined) b.put(J2, 0, tl - a1, 0, tw * 1.15, tl * 0.16, tz * 1.15, s.tipc ??= K(s.tip)); } else if (s.two) { joint(J1, BD, 0, ay, az, pit); kt.put('afan', J1, tcol, 1, tw * 1.5, up * tl * 1.2, tz * 0.6); } else { kt.put(tl > 0.4 || tl < 0.3 ? 'abush' : 'atail', J1, tcol, 1, tw * 1.25, tl * 1.05, tz * 1.25); if (s.tip !== undefined) b.put(J1, 0, tl * 0.9, -tz * 0.12, tw * 0.62, tl * 0.26, tz * 0.62, s.tipc ??= K(s.tip)); }
      if (s.ring) for (let i = 1; i < 4; i++) b.put(J1, 0, tl * (0.12 + i * 0.2), -tz * 0.03, tw * [0, 1.02, 1.3, 1.16][i], tl * 0.09, tz * [0, 1.08, 1.38, 1.22][i], s.rc ??= K(0x3a2420)); }
    // neck and head: a grazing animal lowers its neck until the head meets the grass
    const reach = Math.max(0, h + d * 0.8 - 0.15), low = s.nl > 0.4 ? Math.PI / 2 + Math.asin(clamp((reach - s.hd[1] * 0.5) / Math.max(0.1, s.nl), 0, 0.85)) : s.np + 0.5; c.nk = (c.nk ?? s.np) + ((sleep ? Math.max(s.np, 1.25) : eat && !s.trunk && h > 0 ? low : s.np) - (c.nk ?? s.np)) * 0.06;
    const np = c.nk + (c.go && s.move === 'walk' ? Math.sin((c.gait ?? 0) * 2) * 0.05 : 0), ny = h + d * (s.two ? 0.82 : 0.8), nz = l / 2 - w * 0.1, nw = s.nw ?? w * 0.46, hx = s.hd, ncol = s.neckc !== undefined ? (s.nc ??= K(s.neckc)) : col, fc = s.face ?? col, ty = ny + Math.cos(np) * s.nl, tz = nz + Math.sin(np) * s.nl, hp = clamp((np - s.np) * 0.5, 0, 0.8), H = (px, oy, oz, sx, sy, sz, cc, m) => Q(px, ty, tz, hp, oy, oz, sx, sy, sz, cc, m);
    if (s.nl > 0.08) { joint(J1, root(R0, c.x, y, c.z, face, sc), 0, ny, nz, np); kt.put(s.nskin ?? 'aneck', J1, ncol, 1, nw, s.nl, nw * 1.05); } if (s.mane) { joint(J1, root(R0, c.x, y, c.z, face, sc), 0, ny, nz, np); kt.put('amane', J1, s.mc ??= K(s.mane), 1, Math.max(0.1, nw * 0.4), s.nl + 0.4, Math.max(0.16, nw * 0.6), 0, -0.08, -nw * 0.52); }
    const hz = hx[2] * 0.35, hy = hx[1] * 0.25, HD = joint(J4, root(R0, c.x, y, c.z, face, sc), 0, ty, tz, hp), long = s.long;
    if (s.ruff) { const q = s.rf ??= K(s.ruff); kt.put('aruff', HD, q, 1, hx[0] * 1.95, hx[1] * 2.05, hx[2] * 1.25, 0, hy - hx[1] * 0.12, hz - hx[2] * 0.42); kt.put('aruff', root(R0, c.x, y, c.z, face, sc), q, 0.88, w * 1.06, d * 1.2, l * 0.4, 0, my + d * 0.02, l * 0.36); }
    kt.put(long ? 'ahead' : 'around', HD, fc, 1, hx[0] * 1.06, hx[1] * 1.06, hx[2] * (long ? 1.12 : 1.04), 0, hy, hz);
    const front = hz + hx[2] / 2; if (s.sn) { const [a, e, f, q] = s.sn, sy = hy - hx[1] * (long ? 0.24 : 0.16); if (s.two) kt.put('abeak', HD, q, 1, a * 1.15, e * 1.2, f * 1.25, 0, sy + hx[1] * 0.06, front + f * 0.42); else { kt.put('asnout', HD, q, 1, a * 1.06, e * 1.08, f * 1.3, 0, sy, front + f * 0.34 - 0.03); if (!s.hoof) H(0, sy + e * 0.3, front + f * 0.9, a * 0.42, e * 0.36, a * 0.26, INKC); } } else if (!long && !s.two) H(0, hy - hx[1] * 0.06, front - 0.01, hx[0] * 0.18, hx[1] * 0.12, 0.05, INKC);
    const ex = hx[0] / 2 * (long ? 0.86 : s.two ? 0.8 : 0.74), ey = hy + hx[1] * 0.17, ez = long ? hz + hx[2] * 0.02 : hz + hx[2] * (s.two ? 0.2 : 0.29), es = clamp(hx[1] * 0.17, 0.045, 0.12), eye = this.a.r, near = this.a.dist < 45;
    if (s.mask) for (const e of [-1, 1]) eye.put(HD, e * ex * 0.86, ey - es * 0.3, ez - es * 0.1, ex * 0.72, es * 2.6, es * 2, INKC); if (!sleep) for (const e of [-1, 1]) { const X = e * (ex + (s.mask ? 0.03 : 0)); eye.put(HD, X, ey, ez + (s.mask ? es * 0.5 : 0), es * 0.85, es * 1.12, es * 1.12, s.face && s.face.r < 0.03 ? WHITEC : INKC); if (near) eye.put(HD, X + e * es * 0.3, ey + es * 0.26, ez + es * 0.34, es * 0.34, es * 0.34, es * 0.34, WHITEC, 1.6); }
    if (s.ear) { const [ew, eh, gap] = s.ear, side = ew > eh * 1.2, twitch = Math.sin(t * 0.9 + c.ph * 5) > 0.93 ? Math.sin(t * 22) * 0.18 : 0; for (const e of [-1, 1]) { joint(J5, HD, e * Math.min(gap, hx[0] * (side ? 0.42 : 0.34)), hy + hx[1] * (side ? 0.3 : 0.38), hz - hx[2] * 0.22, -0.12, e * 0.3, e * (side ? -1.25 : -0.22) + twitch); kt.put('aear', J5, s.earc.equals(s.col) ? col : s.earc, 1, (side ? eh * 1.25 : ew * 1.3), (side ? ew * 1.35 : eh * 1.25), Math.max(0.07, Math.min(ew, eh) * 0.55)); } }
    if (s.bigear) for (const e of [-1, 1]) { joint(J5, HD, e * hx[0] * 0.44, hy + 0.08, hz - 0.26, 0, -e * (0.55 + Math.sin(t * 1.4 + c.ph) * 0.28), 0); kt.put('abigear', J5, col, 0.94, 1.05 * s.bigear, 1.4 * s.bigear, 0.13, e * 0.48 * s.bigear, -0.05, 0); }
    if (s.crest !== undefined) kt.put('amane', HD, s.cc ??= K(s.crest), 1, 0.08, 0.2, hx[2] * 0.62, 0, hy + hx[1] * 0.4, hz + 0.02); if (s.beard) kt.put('atuft', HD, col, 0.75, 0.16, 0.34, 0.16, 0, hy - hx[1] * 0.95, front - 0.16); if (s.tusk) for (const e of [-1, 1]) kt.put('atusk', HD, s.hornc, 1.1, s.tusk * 1.3 + 0.1, s.tusk * 1.3 + 0.1, s.tusk * 1.3 + 0.1, e * hx[0] * 0.3, hy - hx[1] * 0.3, front - 0.1);
    if (s.trunk) { const sway = Math.sin(t * 0.8 + c.ph) * 0.2 - 0.12, curl = Math.sin(t * 0.5 + c.ph * 2) * 0.25; joint(J5, HD, 0, hy - hx[1] * 0.06, front - 0.14, sway); kt.put('atrunk', J5, col, 1, 0.5, 0.85, 0.5); joint(J1, J5, 0, -0.84, 0, -0.2 + curl * 0.6); kt.put('atrunk', J1, col, 0.98, 0.35, 0.7, 0.35); joint(J2, J1, 0, -0.69, 0, -0.45 + curl); kt.put('atrunk', J2, col, 0.96, 0.245, 0.5, 0.245); }
    if (s.horn && c.size > 0.7) { const q = s.hornc, top = hy + hx[1] / 2; if (s.horn === 'nose') { kt.put('arhino', HD, q, 1, 0.7, 0.7, 0.7, 0, top - hx[1] * 0.38, front - 0.1); kt.put('arhino', HD, q, 0.95, 0.38, 0.38, 0.38, 0, top - hx[1] * 0.2, front - 0.42); } else for (const e of [-1, 1]) {
      if (s.horn === 'antler') kt.put(e > 0 ? 'antlr' : 'antll', HD, q, 1, 1.05, 1.05, 1.05, e * hx[0] * 0.2, top - 0.05, hz - 0.12); else if (s.horn === 'palm') kt.put(e > 0 ? 'palmr' : 'palml', HD, q, 1, 1.15, 1.15, 1.15, e * hx[0] * 0.2, top - 0.05, hz - 0.12);
      else if (s.horn === 'short') { joint(J5, HD, e * hx[0] * 0.4, top - 0.1, hz - 0.12, -0.1, e * 0.2, -e * 1.0); kt.put('ahorn', J5, q, 1, 0.38, 0.38, 0.38); } else if (s.horn === 'back') { joint(J5, HD, e * 0.1, top - 0.04, hz - 0.1, 0, 0, -e * 0.16); kt.put('ahornb', J5, q, 1, 0.5, 0.5, 0.5); } else if (s.horn === 'knob') kt.put('aknob', HD, q, 1, 0.12, 0.3, 0.12, e * 0.11, top - 0.04, hz - 0.12); } }
  }
}
const MIST = [K(0xffffff), K(0xdff4fa), K(0xc4e9f4)], INKC = K(0x17181c), HOOF = K(0x3a322c), WHITEC = K(0xffffff);
