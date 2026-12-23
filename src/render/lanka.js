// How Sri Lankans dress. The Kandyan centuries follow what is recorded of them; the earliest ones are partly a reconstruction from carvings and paintings.
import * as THREE from 'three';
const K = (h) => new THREE.Color(h), many = (...h) => h.map(K);
const WHITE = many(0xf6f1e4, 0xf1e8d4, 0xf8f5ec), PLAIN = many(0xf4eee0, 0xe6d3a8, 0xc9803c, 0xa8432f, 0xf1e8d4, 0xb8862c), SARONG = many(0x2f5f8f, 0x8a2f3a, 0x3f7a5a, 0x5a4a8a, 0xb0702c), SAREE = many(0xc23a54, 0x2f7f7a, 0xe0962c, 0x7a3a86, 0x2f5fa0, 0x5a9a4a, 0xd8587a, 0xf1ead8), JACKET = many(0xf4eee0, 0xb8433a, 0x3f7a6a, 0xd9a032, 0x8a3a6a, 0x2f5f8f), GOLD = many(0xe0b040, 0xd9a032, 0xf0c860), VELVET = many(0x8d153a, 0x1f4a5a, 0x5a1f4a, 0xf2ecdc), SAFFRON = many(0xe08a1e, 0xd4761a, 0xc8621c), SKINLEG = K(0xf1e8d4);
const base = { lanka: 1, leg: SKINLEG, bare: 1, wrap: 1 };
const LOOKS = {
  oldman: { ...base, cloth: PLAIN, low: PLAIN, trim: many(0xc9803c, 0xa8432f, 0xd9a032), long: 0.7, top: 0 }, oldwoman: { ...base, cloth: many(0xb5553c, 0x9a3a46, 0xd9a032, 0x4f7a6a), low: PLAIN, trim: GOLD, long: 0.96, slv: 0, jewel: 1 },
  man: { ...base, cloth: WHITE, low: WHITE, trim: WHITE, long: 0.94, top: 0 }, villager: { ...base, cloth: JACKET, low: WHITE, trim: WHITE, long: 0.94 }, sarong: { ...base, cloth: many(0xf6f1e4, 0xdfe8ea, 0xe9dcc4, 0x9ab8c8), low: SARONG, trim: SARONG, long: 0.92 },
  redda: { ...base, cloth: JACKET, low: SAREE, trim: SAREE, long: 0.97 }, osariya: { ...base, cloth: SAREE, low: SAREE, trim: GOLD, long: 1, fall: 1, frill: 1, jewel: 1 }, saree: { ...base, cloth: SAREE, low: SAREE, trim: GOLD, long: 1, fall: 1 },
  noble: { ...base, cloth: VELVET, low: WHITE, trim: GOLD, long: 0.98, frill: 2, hat4: 1 }, monk: { ...base, cloth: SAFFRON, low: SAFFRON, trim: SAFFRON, long: 0.98, monk: 1, fall: 1 },
};
export const LANKAMOD = { cloth: many(0xf25f5c, 0x2f7f7a, 0xffe066, 0x247ba0, 0xf6f1e4, 0xd8587a), trim: GOLD };
// `e` is the age of the world; null means they dress like everyone else in the world today.
export function lankaDress(p, e, kid) {
  const fem = p.sex === 'f', q = (p.id * 7 + (p.tint | 0)) % 10; if (!fem && !kid && p.job === 'learn' && p.id % 3 === 0) return LOOKS.monk; if (e > 5) return kid ? null : fem ? (q < 4 ? LOOKS[q < 2 ? 'osariya' : 'saree'] : null) : q < 2 ? LOOKS.sarong : null;
  if (e < 3) return fem ? LOOKS.oldwoman : LOOKS.oldman; if (!kid && !fem && p.tier === 1) return LOOKS.noble; if (fem) return !kid && (p.tier === 1 || q < (e > 3 ? 5 : 3)) ? LOOKS.osariya : LOOKS.redda; return e === 5 ? (q < 7 ? LOOKS.sarong : LOOKS.villager) : q < 5 || kid ? LOOKS.man : LOOKS.villager;
}
