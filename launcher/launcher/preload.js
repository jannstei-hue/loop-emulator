const { contextBridge, ipcRenderer } = require('electron'), api = {};
for (const n of ['start', 'finde', 'waehle', 'uebernimm', 'ohneDaten', 'suche', 'lade', 'ordner', 'sicherungen', 'zurueckholen', 'seite', 'spiele']) api[n] = async (...a) => { const r = await ipcRenderer.invoke(n, ...a); if (r.fehler) throw new Error(r.fehler); return r.ok; };
for (const n of ['kopie', 'update']) api['bei_' + n] = f => ipcRenderer.on(n, (_, d) => f(d));
contextBridge.exposeInMainWorld('box', api);
