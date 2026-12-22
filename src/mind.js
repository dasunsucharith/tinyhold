// Optional OpenRouter mind. On desktop the key lives in the main process, encrypted by the
// operating system, and never reaches this page. In a browser it is kept for this tab only.
import { promptFor, parseDecision } from './sim/minds.js';
const desk = window.tinyhold;
export const mind = {
  on: localStorage.getItem('th.mind') === '1', model: localStorage.getItem('th.model') || '', status: '', calls: 0,
  async hasKey() { return desk ? desk.hasKey() : !!sessionStorage.getItem('th.key'); },
  async setKey(k) { if (desk) return desk.setKey(k); if (k) sessionStorage.setItem('th.key', k); else sessionStorage.removeItem('th.key'); },
  setModel(m) { this.model = m.trim(); localStorage.setItem('th.model', this.model); },
  setOn(v) { this.on = v; localStorage.setItem('th.mind', v ? '1' : '0'); },
  async models() { const r = await fetch('https://openrouter.ai/api/v1/models'); if (!r.ok) throw new Error('OpenRouter answered ' + r.status); return (await r.json()).data.map((m) => ({ id: m.id, name: m.name, free: +m.pricing?.prompt === 0 && +m.pricing?.completion === 0 })); },
  async chat(messages) {
    const body = { model: this.model, messages, max_tokens: 1500, temperature: 0.7 }; if (desk) return desk.chat(body);
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), 45000);
    try { const r = await fetch('https://openrouter.ai/api/v1/chat/completions', { method: 'POST', signal: ac.signal, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + sessionStorage.getItem('th.key') }, body: JSON.stringify(body) }); const j = await r.json().catch(() => ({})); if (!r.ok) return { error: j.error?.message || 'OpenRouter answered ' + r.status }; return { text: j.choices?.[0]?.message?.content ?? '' }; } catch (e) { return { error: e.name === 'AbortError' ? 'The model took too long' : 'Could not reach OpenRouter' }; } finally { clearTimeout(t); }
  },
  async decide(v, game) { const r = await this.chat(promptFor(v, game)); this.calls++; if (r.error) { this.status = r.error + '. The built-in council decided instead.'; return null; } const d = parseDecision(r.text); this.status = d ? `Last decision by ${this.model}` : 'The reply was unreadable. The built-in council decided instead.'; return d; },
};
