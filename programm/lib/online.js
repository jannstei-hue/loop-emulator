'use strict';
// Verbindet lib/netz.js mit den Fenstern: unsichtbares Verbindungsfenster und Hauptfenster.
const { ipcMain, BrowserWindow } = require('electron'), path = require('path'), { Netz } = require('./netz'), VERSION = require('../package.json').version;
// test: Im Testmodus ersetzt lib/testmodus.js Treffpunkt und direkte Verbindung, dann geht nichts ins Internet.
module.exports = function online(h, hauptfenster, test) {
  let fenster = null, bereit = false, warte = [];
  const an = b => { if (bereit && fenster && !fenster.isDestroyed()) fenster.webContents.send('leitung', b); else if (b.was !== 'senden') warte.push(b); };
  function oeffnen() { if (fenster && !fenster.isDestroyed()) return; bereit = false; fenster = new BrowserWindow({ show: false, width: 200, height: 100, skipTaskbar: true, webPreferences: { preload: path.join(__dirname, '..', 'preload-netz.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false } });
    fenster.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); fenster.webContents.on('will-navigate', e => e.preventDefault()); fenster.webContents.on('render-process-gone', () => { schliessen(); for (const id of netz.str.keys()) netz.rtcEreignis({ id, art: 'zu' }); }); fenster.loadURL('app://modulbox/ui/netz.html'); }
  function schliessen() { const f = fenster; fenster = null; bereit = false; warte = []; if (f && !f.isDestroyed()) f.destroy(); }
  const netz = new Netz(test ? test.leitung.rtc : { start: (id, rolle) => { oeffnen(); an({ was: 'start', id, rolle }); }, signal: (id, sdp) => an({ was: 'signal', id, sdp }), senden: (id, kanal, text) => an({ was: 'senden', id, kanal, text }), stopp: id => { if (fenster) an({ was: 'stopp', id }); } }, test ? { WS: test.WS, server: ['test'] } : {}); if (test) test.leitung.netz = netz;
  ipcMain.on('leitung', (ev, e) => { if (!fenster || fenster.isDestroyed() || ev.sender !== fenster.webContents || !e) return; if (e.art === 'bereit') { bereit = true; for (const b of warte.splice(0)) an(b); } else netz.rtcEreignis(e); });
  const melden = (art, wert) => { const w = hauptfenster(); if (w && !w.isDestroyed()) w.webContents.send('netz', { art, wert }); };
  netz.on('status', s => melden('status', s)); netz.on('daten', d => melden('daten', d));
  h('netzStatus', () => ({ ...netz.status(), test: !!test })); h('netzHosten', (name, code) => netz.hosten(name, code)); h('netzBeitreten', (code, name, wieder) => netz.beitreten(code, name, wieder)); h('netzTrennen', () => netz.trennen()); h('netzInfo', (info, wahl) => netz.infoSetzen({ ...info, version: VERSION }, wahl)); h('netzStart', an => netz.startSetzen(an)); h('netzSenden', (kanal, d) => netz.senden(kanal === 'schnell' ? 'schnell' : 'sicher', d));
  return { netz, ende() { netz.trennen(true); setTimeout(schliessen, 150); } };
};
