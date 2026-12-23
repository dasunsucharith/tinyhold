// Two ways for a village to think: a built-in council, or any language model through OpenRouter.
// Both choose from the same list of valid options, so a model can be wise or foolish but never break the rules.
import { KINDS, seasonName } from './sky.js';
import { AGES, TECH } from './ages.js';
import { HOME_CAP } from './ages.js';

export function localDecide(v) {
  const opts = v.options(), days = v.food / Math.max(1, v.pop), room = v.buildings.reduce((n, b) => n + (b.role === 'home' ? HOME_CAP[b.age] : 0), 0) - v.pop, score = {};
  for (const o of opts) {
    let s = 0;
    switch (o.id) {
      case 'home': s = room < 1 ? 9 : room < 4 ? 6.5 : room < 8 ? 2.5 : 0.2; if (v.pop >= v.limit() - 2 && room > 1) s = 0; break;
      case 'farm': s = o.have === 0 ? 10 : days < 5 ? 7 : v.pop / o.have > 13 ? 5.5 : 0.4; break;
      case 'store': s = o.have === 0 ? 7 : v.pop / o.have > 45 ? 3 : 0; break;
      case 'craft': s = o.have === 0 ? 5 : v.pop / o.have > 35 ? 3 : 0; break;
      case 'learn': s = o.have === 0 ? 6.5 : v.pop / o.have > 26 ? 4 : 0; break;
      case 'guard': s = o.have === 0 ? 3.5 + (v.scars.fire ? 3 : 0) : v.pop / o.have > 45 ? 2 : 0; break;
      case 'hall': s = o.have === 0 && v.pop > 11 ? 4.4 : 0; break;
      case 'court': s = o.have === 0 && v.pop > 13 && !v.buildings.some((b) => b.role === 'wonder' && !b.done) ? 4.3 : 0; break;
      case 'clinic': s = v.pop < 16 ? 0 : o.have === 0 ? 3.6 : v.pop / o.have > 80 ? 1.6 : 0; break;
      case 'police': s = v.pop < 20 ? 0 : o.have === 0 ? (v.unrest > 40 ? 4.4 : 3.2) : v.pop / o.have > 90 ? 1.5 : 0; break;
      case 'trade': s = o.have === 0 ? 4 : v.pop / o.have > 40 ? 2 : 0; break;
      case 'park': s = o.have === 0 ? 3 : v.pop / o.have > 28 ? 1.8 : 0; break;
      case 'green': s = o.have === 0 ? (v.pop > 22 ? 5 : 1) : v.pop / o.have > 42 ? 3.2 : 0; break;
      case 'power': s = o.have === 0 ? 5 : v.pop > 80 && o.have < 2 ? 2 : 0; break;
      case 'wonder': s = 6; break;
      case 'upgrade': s = 4.6; break;
      case 'wait': s = 1; break;
    }
    if (!o.afford) s *= 0.8; score[o.id] = s;
  }
  const best = opts.slice().sort((a, b) => score[b.id] - score[a.id])[0], c = best.cost;
  const study = v.openTechs().slice().sort((a, b) => v.techCost(a) - v.techCost(b))[0]?.key;
  const focus = days < 4 ? 'food' : v.wood < c.wood ? 'wood' : v.stone < c.stone ? 'stone' : 'balanced';
  return { build: best.afford ? best.id : 'wait', study, focus, say: '' };
}

export function promptFor(v, game) {
  const state = {
    village: v.name, age: AGES[v.age].name, year: v.year(), population: v.pop, beds: v.beds(), food_days: +(v.food / Math.max(1, v.pop)).toFixed(1), wood: Math.round(v.wood), stone: Math.round(v.stone),
    season: seasonName(v.land, game.season), weather: KINDS[game.sky.kind].name, happening_now: game.disasters.map((d) => d.type), survived: v.scars, knows: v.techs.map((k) => TECH[k].name), needed_for_next_age: v.age < 8 ? { all_inventions: v.openTechs().map((t) => t.name), population: AGES[v.age].pop, wonder: AGES[v.age].wonder } : 'nothing, explore the unknown',
  };
  const build = v.options().map((o) => ({ id: o.id, what: o.label, wood: o.cost.wood, stone: o.cost.stone, affordable: o.afford, already_have: o.have })), study = v.openTechs().map((t) => ({ id: t.key, what: t.name, helps: t.note }));
  return [
    { role: 'system', content: 'You are the council of a small settlement in a simulation game. Guide it from the Stone Age to the future. Reply with one JSON object only, no other text: {"build": <build id>, "study": <study id>, "focus": "balanced"|"food"|"wood"|"stone"|"learn"|"build", "say": <one short sentence to your people, under 16 words, no emojis>}. Pick an affordable build, or "wait".' },
    { role: 'user', content: JSON.stringify({ state, build_options: build, study_options: study, ...(v.whisper ? { a_voice_from_the_sky_says: v.whisper } : {}) }) },
  ];
}
export function parseDecision(text) {
  const m = /\{[\s\S]*\}/.exec(text || ''); if (!m) return null;
  try { const d = JSON.parse(m[0]); return { build: String(d.build), study: String(d.study), focus: String(d.focus), say: typeof d.say === 'string' ? d.say.slice(0, 140) : '' }; } catch { return null; }
}
