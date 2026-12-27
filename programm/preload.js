const { contextBridge, ipcRenderer, webUtils } = require('electron');
const api = {};
for (const n of ['liste', 'spiel', 'import', 'importPfade', 'aendern', 'zeit', 'loeschen', 'patch', 'savLesen', 'savSchreiben', 'backup', 'sicherungLoeschen', 'vonVorn', 'verloreneWeg', 'ruhm', 'ruhmEintragen', 'ruhmWeg', 'erfolge', 'bildTeilen', 'savImport', 'savExport', 'romExport', 'states', 'stateSchreiben', 'stateLesen', 'autoListe', 'autoOffen', 'autoSchreiben', 'autoLesen', 'autoWeg', 'ordner', 'cover', 'vollbild', 'beenden', 'version', 'launcher', 'einst', 'einstSetzen', 'netzStatus', 'netzHosten', 'netzBeitreten', 'netzTrennen', 'netzSenden', 'netzInfo', 'netzStart', 'linkFern', 'linkLos', 'gemAnlegen', 'figurBild', 'monBild', 'pokedex', 'wachstum', 'laufNeu', 'laufLoeschen', 'laufKopieren', 'ortsNamen', 'trainerKlassen', 'protokoll', 'protokollZeigen', 'buchLesen', 'buchNeu', 'buchFremd', 'buchBildFremd', 'buchBild', 'linkAn', 'linkNeu', 'linkLesen', 'linkSeite', 'links', 'vorlagen', 'vorlageSichern', 'vorlageLoeschen', 'testInfo', 'testStaende', 'testPunkte', 'testStarten', 'testLage', 'testFenster', 'testMeldet', 'testTun'])
  api[n] = async (...a) => { const r = await ipcRenderer.invoke(n, ...a); if (r.fehler) throw new Error(r.fehler); return r.ok; };
api.beimNetz = f => ipcRenderer.on('netz', (_, e) => f(e));
api.beimTest = f => ipcRenderer.on('test', (_, e) => f(e));
api.pfad = f => webUtils.getPathForFile(f);
api.beimSchliessen = f => ipcRenderer.on('schliessen', async () => { try { await f(); } finally { ipcRenderer.send('gesichert'); } });
contextBridge.exposeInMainWorld('box', api);
