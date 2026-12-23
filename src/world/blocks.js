// Block palette. `kind` tells the shader how a block reacts to seasons, night and wind:
// 0 plain, 1 grass, 2 leaves, 3 evergreen, 4 window, 5 plant, 6 always glowing, 7 blossom, 8 lamp (glows at night)
const defs = [];
const B = {};
function def(name, hex, kind = 0, o = {}) {
  const id = defs.length;
  defs.push({ id, name, hex, kind, opaque: true, solid: true, deco: false, hard: 1, ...o });
  B[name] = id;
}
const deco = { opaque: false, solid: false, deco: true, hard: 0.1 };
def('AIR', 0, 0, { opaque: false, solid: false });
def('GRASS', 0x86b05c, 1); def('GRASS2', 0x6a9a55, 1); def('GRASSDRY', 0xb5b45a, 1); def('SNOWGRASS', 0xcddae6);
def('DIRT', 0x8a6242); def('STONE', 0x8f9399, 0, { hard: 3 }); def('DEEP', 0x5d626d, 0, { hard: 4 });
def('SAND', 0xe8d6a0); def('SANDSTONE', 0xd9bd84, 0, { hard: 2 }); def('GRAVEL', 0xa39c93); def('CLAY', 0xb5785a);
def('MOSS', 0x6d9050, 0, { hard: 2 }); def('ORE', 0xc98a58, 0, { hard: 4 }); def('SNOW', 0xf6fafd);
def('LOG', 0x7d5a3e, 0, { hard: 1.6 }); def('BIRCH', 0xe6e0d2, 0, { hard: 1.6 }); def('PINELOG', 0x6b4d3a, 0, { hard: 1.6 });
def('LEAF', 0x5c9750, 2, { hard: 0.3 }); def('LEAF2', 0x82ae58, 2, { hard: 0.3 }); def('PINE', 0x3f7a5c, 3, { hard: 0.3 });
def('BLOSSOM', 0xf6a9c4, 7, { hard: 0.3 }); def('CACTUS', 0x5f9a50); def('PALM', 0x5fae4a, 3, { hard: 0.3 });
def('BUSH', 0x5c9f44, 2, { hard: 0.3 }); def('BERRY', 0xc83f4f, 0, { hard: 0.3 });
def('PLANK', 0xb98a55); def('PLANKD', 0x7a5334); def('TIMBER', 0x4f3626); def('THATCH', 0xd6b361); def('HIDE', 0xc49a6c);
def('HIDED', 0x94694a); def('MUD', 0xcf9f6c); def('MUDL', 0xe3bd8b); def('MARBLE', 0xf1ede2, 0, { hard: 2 });
def('TERRA', 0xc8643e); def('COBBLE', 0x9b9890, 0, { hard: 2 }); def('PLASTER', 0xf3e9d2); def('OCHRE', 0xe9b85f);
def('ROSE', 0xe49a84); def('SKY', 0x9dc3d6); def('ROOFRED', 0xb1402f); def('ROOFBLUE', 0x3f6796); def('ROOFGREEN', 0x3f7f69);
def('SLATE', 0x4c5564); def('BRICK', 0xa14f3c, 0, { hard: 2 }); def('BRICKD', 0x743a32, 0, { hard: 2 }); def('IRON', 0x565d66, 0, { hard: 3 });
def('STEEL', 0xaab4bd, 0, { hard: 3 }); def('CONCRETE', 0xcdc9c0, 0, { hard: 2 }); def('GLASS', 0x7fb4cf, 4); def('GLASSD', 0x3f6f96, 4);
def('WINDOW', 0x86a9b5, 4); def('DOOR', 0x8c4b2c); def('GOLD', 0xf2bc3d, 0, { hard: 2 }); def('COPPER', 0x5fae98); def('WHITE', 0xf4f7f9);
def('SOLAR', 0x233a72); def('RED', 0xd8443a); def('BLUE', 0x3b78c4); def('YELLOW', 0xf4c93e); def('CLOTH', 0xf4eee0);
def('HAY', 0xe2bd4f); def('SOIL', 0x64432d); def('PATH', 0xc7a877); def('ROADCOB', 0xaeaaa2); def('ASPHALT', 0x4b4f57);
def('PAVE', 0xbdbbb5); def('ROADGLOW', 0xdfeaf0); def('CHAR', 0x2e2a29); def('EMBER', 0xff8a2c, 6); def('GLOW', 0x63f0ff, 6);
def('LAMP', 0xffd98a, 8); def('BELL', 0xd9a032);
def('WATER', 0x3f9fc0, 0, { opaque: false, solid: false });
def('TUFT', 0x93bb62, 5, deco); def('TUFT2', 0x5fa045, 5, deco); def('FLOWERR', 0xe5484d, 5, deco); def('FLOWERY', 0xffd34d, 5, deco);
def('FLOWERB', 0x6f7ff0, 5, deco); def('FLOWERW', 0xffffff, 5, deco); def('FLOWERP', 0xe079d0, 5, deco); def('FERN', 0x4b8f4a, 5, deco);
def('REED', 0xa3a85a, 5, deco); def('SHROOM', 0xd85a45, 0, deco); def('PEBBLE', 0x9da0a3, 0, deco); def('LILY', 0x4fa65a, 0, deco);
def('CROP1', 0x9acb57, 5, deco); def('CROP2', 0x7fb544, 5, deco); def('CROP3', 0xe8bd45, 5, deco);
def('POST', 0x6a4b33, 0, deco); def('LAMPPOST', 0x3d4148, 0, deco); def('DEADTUFT', 0xc0a45c, 5, deco);
// Added after 0.1.0. New blocks always go last, so ids in old saves keep their meaning.
def('JLEAF', 0x2f8a45, 3, { hard: 0.3 }); def('JLEAF2', 0x58a83c, 3, { hard: 0.3 }); def('ACACIA', 0x9aa83e, 3, { hard: 0.3 });
def('MAPLE', 0xe0582b, 3, { hard: 0.3 }); def('MAPLE2', 0xf09a35, 3, { hard: 0.3 }); def('BAMBOO', 0x9cba4a, 0, { hard: 0.8 });
def('REDSAND', 0xd98850); def('REDROCK', 0xc0603a, 0, { hard: 2 }); def('REDROCK2', 0xdd9a5e, 0, { hard: 2 }); def('REDROCK3', 0x96473a, 0, { hard: 2 });
def('LAVENDER', 0x9a78e0, 5, deco); def('SUNFLOWER', 0xffc02e, 5, deco); def('TALLGRASS', 0xd8bd62, 5, deco); def('ORCHID', 0xff6fa8, 5, deco);
def('FALLS', 0xbfeaf5, 0, { opaque: false, solid: false });
export const BLOCKS = defs;
def('PAINTG', 0x3f7a5c);
// 0.22.0: clay stone, lotus pinks, saffron cloth and the honey-coloured rock
def('LATERITE', 0xa8593c, 0, { hard: 2 }); def('LOTUS', 0xb8408a); def('LOTUSL', 0xec9ac4); def('SAFFRON', 0xf0902c); def('HONEY', 0xc98f58, 0, { hard: 3 }); def('HONEY2', 0xa87245, 0, { hard: 3 }); def('LAGOON', 0x5fb0ae);
export { B };
export const OPAQUE = new Uint8Array(256), SOLID = new Uint8Array(256), DECO = new Uint8Array(256);
for (const d of defs) { OPAQUE[d.id] = +d.opaque; SOLID[d.id] = +d.solid; DECO[d.id] = +d.deco; }
export const isLeaf = (id) => { const k = defs[id].kind; return (k === 2 || k === 3 || k === 7) && id !== B.BUSH; };
export const isLog = (id) => id === B.LOG || id === B.BIRCH || id === B.PINELOG || id === B.CACTUS || id === B.BAMBOO;
