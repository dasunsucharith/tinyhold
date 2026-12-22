// Conversations. People meet, greet, take turns to speak while the others listen and look at them, and part again.
// Nothing here is saved: a conversation lives only as long as the people stand together.
import { WL, BLOCKED } from '../world/world.js';
import { LINES } from './sky.js';
import { AGES, TECH } from './ages.js';
const TALKS = new WeakMap(), SPOT = [[-1, 0], [1, 0], [0, -1], [0, 1]];
// A leading * makes everyone laugh. {a} is who speaks first, {b} who answers.
const KIDS = [
  ['Bet you cannot catch me', 'Bet I can!', '*You run like a goose!'], ['I found a beetle', 'Let me see!', 'He is called {a}, like me'], ['When I grow up I will build a tower', 'How tall?', 'Up to the clouds'],
  ['Do you know a secret?', 'Tell me!', 'It is not a secret then'], ['My tooth fell out', 'Did it hurt?', '*Only when I ate the apple'], ['You be the bear', 'Why am I always the bear?', '*Because you growl so well!'],
];
const ANY = [
  ['Morning, {b}. Sleep well?', 'Like a stone', 'Lucky you. The owl kept me up'], ['Your roof looks good', 'It only leaks on one side now', '*Then sleep on the other!'], ['Have you eaten?', 'Not since dawn', 'Come by later. There is plenty'],
  ['How is the family?', 'Growing. And loud', '*Mine too!'], ['My back is not what it was', 'Mine neither', 'We should sit down more'], ['Could you lend me a hand tomorrow?', 'Of course. What is it?', 'Something heavy, I am afraid'],
  ['I had the strangest dream', 'Go on', 'We were all very small, and someone was watching', 'I have that one too'], ['Did you hear that noise last night?', 'That was me, singing', '*I thought it was a fox!'],
  ['You look pleased, {b}', 'I finished what I started', 'That is a rare thing'], ['What is that smell?', 'Supper. Mine, I hope', 'I will walk you home, then'], ['I saw a deer by the trees', 'Did it see you?', 'We both stood very still'],
];
const ERA = [
  [['The fire must not go out', 'I will watch it first', 'Wake me when the moon is high'], ['This stone holds an edge', 'Show me how you struck it', 'Slowly. Like so']],
  [['The clay cracked again', 'Dry it in the shade', 'I will try that'], ['Two pots for that hide?', 'Three', 'Two, and a good story', 'Done']],
  [['The new road goes far', 'As far as the sea, they say', 'I would like to see that'], ['They argue in the square again', 'About what?', '*About who may argue!']],
  [['The bell rang twice today', 'A wedding, or a fire?', 'A wedding. Mostly'], ['The miller wants more', 'He always wants more', 'We could build our own mill']],
  [['I read a whole page today', 'What did it say?', 'That the world is round', '*Then why am I not dizzy?'], ['A ship came in', 'Carrying what?', 'Spices. And news']],
  [['The engine never sleeps', 'Neither do we', 'My cousin says it will change everything'], ['There is soot on your nose', 'And on yours', '*Then we match!']],
  [['We have light after dark now', 'I still go to bed at nine', 'Old habits'], ['I heard a voice from far away today', 'On the wire?', 'As clear as you are now']],
  [['Did you get my message?', 'I was on the other line', 'That is why I walked over'], ['Coffee?', 'Always', 'My treat this time'], ['The bus was late again', 'So walk with me', 'You walk too fast']],
  [['Do you miss the old days?', 'Which ones?', 'The ones with weather in them'], ['My car drove itself to the lake', 'Without you?', '*It said it needed a rest!']],
];
export function script(v, a, b, kid) {
  const G = v.game, r = v.rng, w = G.weather, pool = [], fill = (l) => l.map((s) => s.replace('{a}', a.name).replace('{b}', b.name)); if (kid) return fill(r.pick(KIDS));
  const sky = r.pick(LINES(G, v.land)); pool.push([sky, r.pick(['It is, isn\'t it?', 'I was just thinking that', 'You say that every year', 'Mm. I noticed']), r.pick(['Well. Back to it', 'Take care, {b}', 'Enjoy it while it lasts'])]);
  if (v.study) { const n = TECH[v.study.key]?.name.toLowerCase(); if (n) pool.push([`Have you heard about ${n}?`, r.pick(['Will it work?', 'Who came up with that?', 'My grandmother would laugh']), r.pick(['They are close, I think', 'Give it a season', 'I have seen the drawings'])]); }
  const up = v.buildings.find((q) => !q.done); if (up) pool.push([`They are building again, ${b.name}`, 'I carried half of those stones', r.pick(['It will be worth it', 'And it shows. Good work'])]);
  const far = G.villages.filter((o) => o !== v); if (far.length) { const o = r.pick(far); pool.push([`Any news from ${o.name}?`, `They live like in the ${AGES[o.age].name}`.replace('the The', 'the'), r.pick(['We should visit', 'Send them something warm', 'Good people, mostly'])]); }
  if (v.food < v.pop * 1.5) pool.push(['The stores are low', 'We will share what we have', 'We always do']); if (w.cold > 0.4) pool.push(['Cold enough for you?', 'I cannot feel my nose', '*It is still there. I checked!']);
  if (G.fires.length) pool.push(['Is that smoke?', 'Get the buckets!']); if (a.partner === b.id) pool.push(['I looked for you all day', 'You found me', 'I always do'], ['Walk with me a little', 'Where to?', 'It does not matter']); if (a.id === v.lead) pool.push([`How are things, ${b.name}?`, 'Better than last year', 'That is all I ask']);
  return fill(r.chance(0.5) ? r.pick(pool) : r.chance(0.5) ? r.pick(ERA[v.age]) : r.pick(ANY));
}
// Find someone to talk to, or stand where others will come. Returns true when the walk there has begun.
export function meet(v, p, kid, set) {
  let L = TALKS.get(v); if (!L) TALKS.set(v, (L = [])); const G = v.game, W = v.w, r = v.rng, T0 = G.time; for (let i = L.length; i--;) if (L[i].over || T0 - L[i].born > 60) L.splice(i, 1);
  const free = (x, z, y) => W.occAt(x, z) !== BLOCKED && !W.isWater(x, z) && W.groundAt(x, z) > WL - 1 && (y === undefined || Math.abs(W.groundAt(x, z) - y) < 2);
  const join = (T) => { const i = T.who.length, x = T.x + SPOT[i][0], z = T.z + SPOT[i][1]; if (!free(x, z, T.y) || !set({ k: 'chat', t: 9, face: [T.x, T.z], talk: T, i }, x, z, 0)) return false; T.who.push(p); return true; };
  const near = L.filter((T) => T.kid === kid && !T.t0 && T.who.length < T.max && Math.hypot(T.x - p.x, T.z - p.z) < 30).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; if (near && join(near)) return true;
  for (let n = 0; n < 6; n++) { const a = r.next() * 6.283, d = 4 + r.next() * (kid ? 10 : 8), x = Math.round(v.x + Math.cos(a) * d), z = Math.round(v.z + Math.sin(a) * d); if (!free(x, z) || !SPOT.every(([i, j]) => free(x + i, z + j, W.groundAt(x, z))) || L.some((T) => Math.hypot(T.x - x, T.z - z) < 4)) continue; const T = { x, z, y: W.groundAt(x, z), who: [], here: [], kid, max: r.chance(0.6) ? 2 : r.chance(0.6) ? 3 : 4, born: T0, t0: 0, over: false }; if (join(T)) { L.push(T); return true; } }
  return false;
}
// One tick of standing together. Only ever changes how the person looks and what they say, and how long they stay.
export function converse(v, p) {
  const T = p.task.talk, now = v.game.time, i = p.task.i; T.here[i] = now; const on = T.who.filter((q, j) => now - (T.here[j] ?? -9) < 0.45 && q.task?.talk === T), look = (q) => { p.dir = Math.atan2(q.x - p.x, q.z - p.z); };
  if (T.over || (T.t0 && on.length < 2)) { p.act = null; T.over = true; p.wait = 0; return; }
  if (!T.t0) { p.act = null; if (on.length > 1 && (on.length >= T.who.length || p.wait < 2)) { T.t0 = now; T.on = on.slice(); T.lines = script(v, on[0], on[1], T.kid); T.hands = !T.kid && v.rng.chance(0.4); } return; }
  p.wait = 1; const q = now - T.t0 - 1.1, on2 = T.on, me = on2.indexOf(p); if (me < 0) { p.act = 'listen'; return; }
  if (q < 0) { look(on2[me ? 0 : 1]); p.act = T.hands && me < 2 ? 'shake' : 'wave'; p.thought = ''; return; }
  let s = q, n = 0; const len = (l) => 1.35 + l.length * 0.045; while (n < T.lines.length && s > len(T.lines[n])) s -= len(T.lines[n++]);
  if (n >= T.lines.length) { p.act = 'wave'; if (s > 0.9) { T.over = true; p.wait = 0; if (T.lines.at(-1)[0] === '*') p.cheer = Math.max(p.cheer ?? 0, 0.6); } return; }
  const who = on2[n % Math.min(2, on2.length)] ?? on2[0], l = T.lines[n], fun = l[0] === '*'; if (who === p) { look(on2[me ? 0 : 1]); p.act = 'talk'; p.thought = fun ? l.slice(1) : l; } else { look(who); p.act = fun && s > len(l) * 0.45 ? 'laugh' : 'listen'; }
}
