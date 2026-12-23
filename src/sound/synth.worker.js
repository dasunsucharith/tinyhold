import { make } from './synth.js';
onmessage = (e) => { const r = make(e.data); postMessage(r, r.list.map((o) => o.data.buffer)); };
