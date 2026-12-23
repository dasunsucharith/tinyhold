// Asks the workers for sounds the first time they are wanted, and lets go of instruments that have not been played for a while.
export class Bank {
  constructor(ctx) {
    this.ctx = ctx; this.have = new Map(); this.wait = new Map(); this.queue = []; this.free = Array.from({ length: 2 }, () => { const w = new Worker(new URL('./synth.worker.js', import.meta.url), { type: 'module' }); w.onmessage = (e) => { this.take(e.data); this.free.push(w); this.next(); }; w.onerror = () => { const q = this.wait.get(w.job); if (q) { q.done(null); this.wait.delete(w.job); } this.free.push(w); this.next(); }; return w; });
  }
  take(r) { const o = { loop: r.loop, list: r.list.map(({ root, data }) => { const b = this.ctx.createBuffer(1, data.length, r.rate); b.copyToChannel(data, 0); return { root, b }; }) }; this.have.set(r.name, o); this.wait.get(r.name)?.done(o); this.wait.delete(r.name); }
  next() { while (this.free.length && this.queue.length) { const w = this.free.pop(); w.job = this.queue.shift(); w.postMessage(w.job); } }
  ask(name, soon = false) { if (this.have.has(name)) return Promise.resolve(this.have.get(name)); let q = this.wait.get(name); if (!q) { q = {}; q.p = new Promise((r) => (q.done = r)); this.wait.set(name, q); if (soon) this.queue.unshift(name); else this.queue.push(name); this.next(); } return q.p; }
  get(name) { const o = this.have.get(name); if (!o) this.ask(name); return o; }
  drop(names) { for (const n of names) this.have.delete(n); }
}
