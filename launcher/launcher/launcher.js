'use strict';
const { app, BrowserWindow, ipcMain, dialog, shell, Menu } = require('electron'), fs = require('fs'), path = require('path'), crypto = require('crypto'), { spawn } = require('child_process');
const O = require('./lib/orte'), U = require('./lib/update'), T = require('./lib/daten');
const quelle = O.lies(path.join(__dirname, 'quelle.json')) || {}, L = O.ort('launcher'), STAND = path.join(L, 'stand.json');
app.setPath('userData', path.join(L, 'intern')); app.commandLine.appendSwitch('disable-component-update');
let win, stand = O.lies(STAND) || {}, laden = null, beschaeftigt = false; const merke = x => { Object.assign(stand, x); fs.writeFileSync(STAND + '.tmp', JSON.stringify(stand)); fs.renameSync(STAND + '.tmp', STAND); };
const sende = (n, d) => { if (win && !win.isDestroyed()) win.webContents.send(n, d); };
const h = (n, f) => ipcMain.handle(n, async (_, ...a) => { try { return { ok: await f(...a) }; } catch (e) { return { fehler: e.message }; } });
const alt = p => ({ ...p, ordner: undefined, dateien: undefined });
const einzeln = f => async (...a) => { if (beschaeftigt) throw new Error('Einen Moment, es läuft noch etwas.'); beschaeftigt = true; try { return await f(...a); } finally { beschaeftigt = false; } };
let fund = [];
h('start', async () => { const daten = T.beschreibe(O.DATEN()); if (!daten && !stand.ohneDaten) fund = await T.finde(); return { versionen: O.installiert().map(alt), daten, fund: daten || stand.ohneDaten ? [] : fund, gesehen: stand.gesehen || '' }; });
h('finde', async () => fund = await T.finde());
h('waehle', async () => { const r = await dialog.showOpenDialog(win, { title: 'Ordner „Daten“ der alten Version auswählen', properties: ['openDirectory'] }); if (r.canceled) return null; const b = T.vonHand(r.filePaths[0]); if (!b) throw new Error('In diesem Ordner liegen keine Spielstände vom Loop Emulator. Wähl den Ordner „Daten“ der alten Version.'); fund = [b, ...fund.filter(x => x.pfad !== b.pfad)]; return b; });
// Kopiert wird nur, was die Suche oder die Auswahl von Hand ergeben hat
h('uebernimm', einzeln(async p => { if (!fund.some(x => x.pfad === p)) throw new Error('Diesen Ordner kenne ich nicht.'); let z = 0; return T.uebernimm(p, (n, g) => { if (Date.now() - z > 80 || n === g) { z = Date.now(); sende('kopie', [n, g]); } }); }));
h('ohneDaten', () => merke({ ohneDaten: true }));
h('suche', async () => { const r = await U.suche(quelle); return { stand: r.stand, version: r.liste?.version, neu: r.liste?.neu }; });
h('lade', async () => { if (laden) return laden.p; const a = new AbortController(); laden = { a, p: (async () => { try { const r = await U.suche(quelle, a.signal); if (r.stand !== 'neu') return null; let z = 0; const v = await U.lade(quelle, r.liste, a.signal, (n, g) => { if (Date.now() - z > 80 || n === g) { z = Date.now(); sende('update', [n, g]); } }); U.aufraeumen(); return v; } catch (e) { if (e.code === 'ENOSPC') throw new Error('Auf der Festplatte ist nicht genug Platz für das Update.'); throw e; } finally { laden = null; } })() }; return laden.p; });
h('sicherungen', () => T.sicherungen());
h('zurueckholen', einzeln(n => T.zurueckholen(n)));
h('ordner', () => { fs.mkdirSync(O.DATEN(), { recursive: true }); return shell.openPath(O.DATEN()); });
h('seite', () => { if (/^[\w-]+\/[\w.-]+$/.test(quelle.repo || '')) return shell.openExternal('https://github.com/' + quelle.repo); });
h('spiele', einzeln(async v => {
  if (!O.programmOrdner(v)) throw new Error('Diese Version ist nicht installiert.'); if (laden) { laden.a.abort(); await laden?.p.catch(() => {}); }
  if (stand.gestartet !== v) await T.sichere('update', v);
  const z = crypto.randomBytes(8).toString('hex'), datei = path.join(L, 'zeichen-' + z), mit = process.env.LOOP_ARGS ? process.env.LOOP_ARGS.split(' ') : [];
  const k = spawn(process.execPath, [...(app.isPackaged ? [] : [app.getAppPath()]), '--spiel=' + v, '--zeichen=' + z, ...mit], { detached: true, stdio: 'ignore' }); let aus; k.on('exit', c => aus = c ?? 1); k.on('error', e => aus = e.message); k.unref();
  // Warten, bis das Fenster steht. Beendet sich der Start mit 0, lief der Emulator schon und ist jetzt vorne.
  const ende = Date.now() + 60000; let text; for (;;) { try { text = fs.readFileSync(datei, 'utf8'); } catch {} if (text || aus !== undefined || Date.now() > ende) break; await new Promise(r => setTimeout(r, 100)); }
  try { fs.unlinkSync(datei); } catch {}
  if (text?.startsWith('fehler') || !text && aus !== undefined && aus !== 0) { fs.appendFileSync(path.join(L, 'fehler.txt'), `${new Date().toISOString()} ${v} ${text || 'Ende mit ' + aus}\n`); throw new Error(`Version ${v} startet nicht.`); }
  merke({ gestartet: v, gesehen: v }); setTimeout(() => app.quit(), 200); return true;
}));
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(() => {
    for (const n of fs.readdirSync(L)) if (n.startsWith('zeichen-')) try { fs.unlinkSync(path.join(L, n)); } catch {}
    Menu.setApplicationMenu(null);
    win = new BrowserWindow({ width: 900, height: 640, minWidth: 720, minHeight: 500, maximizable: false, fullscreenable: false, backgroundColor: '#14121f', title: 'Loop Emulator', icon: path.join(__dirname, 'ui', process.platform === 'win32' ? 'icon.ico' : 'icon.png'), webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false } });
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); win.webContents.on('will-navigate', e => e.preventDefault());
    win.on('close', e => { if (beschaeftigt) e.preventDefault(); }); win.on('closed', () => { win = null; laden?.a.abort(); });
    win.loadFile(path.join(__dirname, 'ui', 'index.html'));
  });
  app.on('window-all-closed', () => app.quit());
}
