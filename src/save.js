// One save slot in IndexedDB; works the same in the desktop app and in a browser.
const open = () => new Promise((ok, no) => { const r = indexedDB.open('tinyhold', 1); r.onupgradeneeded = () => r.result.createObjectStore('saves'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
async function run(mode, f) { const db = await open(); try { return await new Promise((ok, no) => { const t = db.transaction('saves', mode), r = f(t.objectStore('saves')); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error); }); } finally { db.close(); } }
export const writeSave = (d) => run('readwrite', (s) => s.put(d, 'main'));
export const readSave = () => run('readonly', (s) => s.get('main'));
