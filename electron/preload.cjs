const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('tinyhold', { hasKey: () => ipcRenderer.invoke('key:has'), setKey: (k) => ipcRenderer.invoke('key:set', k), chat: (b) => ipcRenderer.invoke('mind:chat', b) });
