import * as P from './paint.js';
self.onmessage = ({ data: [k, ...a] }) => { const d = P[k](...a); self.postMessage(d, [d.buffer]); };
