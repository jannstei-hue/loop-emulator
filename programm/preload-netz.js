const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('leitung', { melden: e => ipcRenderer.send('leitung', e), befehl: f => { ipcRenderer.on('leitung', (_, b) => f(b)); ipcRenderer.send('leitung', { art: 'bereit' }); } });
