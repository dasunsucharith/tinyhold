// Desktop shell. The page is sandboxed; only three narrow calls cross over, all about the optional OpenRouter mind.
const { app, BrowserWindow, ipcMain, protocol, net, safeStorage, shell } = require('electron');
const path = require('node:path'), fs = require('node:fs'), { pathToFileURL } = require('node:url');
protocol.registerSchemesAsPrivileged([{ scheme: 'game', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
app.commandLine.appendSwitch('force_high_performance_gpu');
const root = path.join(__dirname, '..', 'dist'), keyFile = () => path.join(app.getPath('userData'), 'mind.key'); let memKey = '';
const loadKey = () => { if (memKey) return memKey; try { return (memKey = safeStorage.decryptString(fs.readFileSync(keyFile()))); } catch { return ''; } };
if (!app.requestSingleInstanceLock()) app.quit();
app.whenReady().then(() => {
  protocol.handle('game', (req) => { const p = path.normalize(path.join(root, decodeURIComponent(new URL(req.url).pathname))); if (p !== root && !p.startsWith(root + path.sep)) return new Response('Not found', { status: 404 }); return net.fetch(pathToFileURL(p).toString()); });
  const own = (e) => e.senderFrame?.url.startsWith('game://app/');
  ipcMain.handle('key:has', (e) => own(e) && !!loadKey());
  ipcMain.handle('key:set', (e, k) => { if (!own(e) || typeof k !== 'string') return false; memKey = k; if (!k) { fs.rmSync(keyFile(), { force: true }); return true; } if (!safeStorage.isEncryptionAvailable()) return false; fs.writeFileSync(keyFile(), safeStorage.encryptString(k)); return true; });
  ipcMain.handle('mind:chat', async (e, body) => {
    if (!own(e)) return { error: 'Refused' }; const key = loadKey(); if (!key) return { error: 'No key saved' };
    try { const r = await fetch('https://openrouter.ai/api/v1/chat/completions', { method: 'POST', signal: AbortSignal.timeout(45000), headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key }, body: JSON.stringify({ model: String(body.model), messages: body.messages, max_tokens: 1500, temperature: 0.7 }) }); const j = await r.json().catch(() => ({})); if (!r.ok) return { error: j.error?.message || 'OpenRouter answered ' + r.status }; return { text: j.choices?.[0]?.message?.content ?? '' }; } catch (x) { return { error: x.name === 'TimeoutError' ? 'The model took too long' : 'Could not reach OpenRouter' }; }
  });
  const win = new BrowserWindow({ width: 1600, height: 900, minWidth: 960, minHeight: 600, backgroundColor: '#243042', autoHideMenuBar: true, show: false, webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false } });
  win.removeMenu(); win.once('ready-to-show', () => { win.maximize(); win.show(); }); win.webContents.setWindowOpenHandler(({ url }) => { if (url.startsWith('https://')) shell.openExternal(url); return { action: 'deny' }; }); win.webContents.on('will-navigate', (e, u) => { if (!u.startsWith('game://app/')) e.preventDefault(); });
  win.webContents.on('before-input-event', (e, i) => { if (i.type === 'keyDown' && i.key === 'F11') win.setFullScreen(!win.isFullScreen()); }); win.loadURL('game://app/index.html');
});
app.on('window-all-closed', () => app.quit());
