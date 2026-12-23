// Seasons and weather. Each land has its own year: snow in the pines, long rains on the savanna, a brief bloom in the desert.
export const KINDS = { // what the air does during each spell
  clear: { name: 'Clear sky', cloud: 0.05, wind: 0.1 }, fair: { name: 'Fair', cloud: 0.32, wind: 0.18 }, breeze: { name: 'Windy', cloud: 0.4, wind: 0.6 }, grey: { name: 'Overcast', cloud: 0.68, wind: 0.2 },
  drizzle: { name: 'Drizzle', cloud: 0.6, wind: 0.12, rain: 0.2 }, rain: { name: 'Rain', cloud: 0.75, wind: 0.28, rain: 0.55 }, shower: { name: 'Thundershower', cloud: 0.95, wind: 0.5, rain: 0.92, thunder: 1 },
  fog: { name: 'Mist', cloud: 0.4, wind: 0.03, fog: 0.9 }, hot: { name: 'Hot and still', cloud: 0, wind: 0.05, heat: 0.3 }, dust: { name: 'Dusty wind', cloud: 0.1, wind: 0.75, fog: 0.55, dust: 1 },
  frost: { name: 'Clear and frosty', cloud: 0.05, wind: 0.08, cold: 0.35 }, flurry: { name: 'Light snow', cloud: 0.5, wind: 0.12, rain: 0.22, cold: 0.3, snow: 1 }, snow: { name: 'Snowfall', cloud: 0.75, wind: 0.22, rain: 0.6, cold: 0.38, snow: 1 },
};
const MILD = [
  { fair: 4, clear: 3, drizzle: 3, rain: 2, breeze: 2, fog: 1.5 }, { clear: 5, fair: 4, hot: 2, shower: 1.4, breeze: 1 },
  { fair: 3, breeze: 3, grey: 2, rain: 2, fog: 2.5, clear: 2 }, { frost: 3, flurry: 3, snow: 2.4, grey: 2, fair: 2 }];
const YEAR = {
  temperate: MILD,
  cold: [{ fair: 3, flurry: 2, drizzle: 2, breeze: 2, clear: 2, fog: 1 }, { clear: 4, fair: 4, drizzle: 1.5, breeze: 1.5 }, { grey: 3, flurry: 3, fog: 2, breeze: 2, fair: 2 }, { snow: 4, flurry: 3, frost: 4, breeze: 1 }],
  dry: [{ fair: 4, clear: 3, drizzle: 1.5, breeze: 2 }, { hot: 6, clear: 3, dust: 2 }, { clear: 4, breeze: 2, fair: 2, dust: 1 }, { clear: 4, fair: 3, fog: 1, breeze: 1 }],
  savanna: [{ fair: 3, drizzle: 2, shower: 1.5, clear: 2 }, { shower: 3, rain: 3, fair: 3, clear: 2 }, { clear: 4, fair: 3, breeze: 2 }, { hot: 4, clear: 4, dust: 1.5, breeze: 1 }],
  tropical: [{ fair: 3, fog: 2, drizzle: 2, clear: 2 }, { rain: 4, shower: 4, grey: 2, fair: 2 }, { fair: 3, rain: 2, fog: 2, clear: 2 }, { clear: 4, fair: 4, hot: 1, fog: 1 }],
  east: [{ fair: 4, clear: 2, fog: 3, drizzle: 2.5 }, { rain: 3, clear: 3, fair: 3, shower: 1.5, fog: 1 }, { clear: 4, fair: 3, breeze: 2, fog: 2 }, { frost: 3, flurry: 3, grey: 2, fair: 3, fog: 1 }],
};
YEAR.lanka = [{ fair: 4, clear: 3, drizzle: 1.5, fog: 1 }, { rain: 4, shower: 3, fair: 3, breeze: 2 }, { fair: 3, rain: 2.5, fog: 2, clear: 2 }, { clear: 4, fair: 4, breeze: 2, fog: 1.5 }];
const NAMES = { lanka: ['Avurudu time', 'Yala monsoon', 'Late rains', 'Maha season'], dry: ['The bloom', 'High summer', 'The cooling', 'The mild months'], savanna: ['First rains', 'The long rains', 'Golden months', 'The dry season'], tropical: ['The greening', 'Monsoon', 'Late rains', 'The dry months'] };
export const seasonName = (land, s) => NAMES[land]?.[s] ?? ['Spring', 'Summer', 'Autumn', 'Winter'][s];
export const snows = (land) => !NAMES[land];
export const YIELD = { temperate: [1, 1.25, 1.05, 0.12], east: [1, 1.25, 1.05, 0.2], cold: [0.85, 1.25, 0.85, 0.06], dry: [1.2, 0.85, 1, 0.75], savanna: [1.1, 1.3, 1, 0.6], tropical: [1.1, 1.1, 1.1, 0.95], lanka: [1.15, 1.1, 1.15, 1] };
// How much each kind of work matters through the year.
export const WORK = (land, s) => (snows(land) ? [{ food: 1.15, build: 1.2 }, { build: 1.2, stone: 1.1 }, { food: 1.7, wood: 1.5, learn: 0.8 }, { learn: 1.5, build: 0.65, wood: 1.15, stone: 0.7 }] : [{ food: 1.2 }, { build: 0.75, learn: 1.25 }, { food: 1.4, build: 1.2 }, { wood: 1.2, build: 1.15 }])[s];
// Firewood each person burns in a day.
export const HEARTH = (land, s, age) => (age > 5 || !snows(land) ? 0 : s === 3 ? (land === 'cold' ? 0.4 : 0.25) : land === 'cold' && s !== 1 ? 0.12 : 0);
export const FEASTS = [['Blossom Day', 'Petals in every cup.'], ['Midsummer', 'Nobody wants to sleep.'], ['Harvest Home', 'The stores are full. Come and eat.'], ['Lantern Night', 'A light for every window.']], WARMFEASTS = [['First Flowers', 'The land wakes up.'], ['Festival of Rain', 'Dance until you are soaked.'], ['Harvest Home', 'The stores are full. Come and eat.'], ['Night of Stars', 'The clearest sky of the year.']];
const LANKAFEASTS = [['Avurudu', 'New year. Milk rice on every table.'], ['Vesak', 'A paper lantern for every door.'], ['Esala Perahera', 'Drums, dancers and a hundred torches.'], ['Thai Pongal', 'The sweet rice boils over, and everybody cheers.']];
export const feastsOf = (land) => (land === 'lanka' ? LANKAFEASTS : snows(land) ? FEASTS : WARMFEASTS);
export function pickSky(land, s, rng, last) { const t = YEAR[land]?.[s] ?? MILD[s], e = Object.entries(t).filter(([k]) => k !== last); let q = rng.next() * e.reduce((a, [, n]) => a + n, 0); for (const [k, n] of e) if ((q -= n) <= 0) return k; return e[0][0]; }
export const LINES = (g, land) => { // what people say about it
  const w = g.weather, s = g.season; if (w.dust > 0.4) return ['Sand in my teeth again', 'Cover your face!']; if (w.rain > 0.3) return w.snowing ? ['It is really coming down', 'Catch one on your tongue', 'My nose is frozen'] : ['Good for the fields', 'My shoes are soaked', 'Listen to it on the roof']; if (w.fog > 0.4) return ['I can barely see the well', 'So quiet in the mist']; if (w.heat > 0.2) return ['Too hot to think', 'Is there any shade?'];
  if (g.sky.bow > 0) return ['Look! A rainbow!']; if (w.wind > 0.45) return ['Hold on to your hat', 'The wind has turned'];
  return snows(land) ? [['The first flowers are out', 'Mild today', 'Time to sow'], ['Long days, short nights', 'Let us go down to the water'], ['The leaves are turning', 'We need more firewood', 'Best apples in years'], ['Come closer to the fire', 'Spring will come', 'Good night for a story']][s] : [['Everything is in flower', 'The land wakes up'], ['The river is high', 'Mangoes are ripe'], ['Good light this evening', 'The grass has gone to gold'], ['So many stars', 'The wells are holding']][s];
};
