'use strict';
// Weiche: Mit --spiel=<Version> startet diese EXE den Emulator selbst, sonst den Launcher.
const { app } = require('electron'), fs = require('fs'), path = require('path');
const { ort, DATEN, programmOrdner } = require('./lib/orte');
const wahl = (process.argv.find(a => a.startsWith('--spiel=')) || '').slice(8);
if (!wahl) require('./launcher');
else {
  // Der Launcher wartet auf diese Datei: Sie sagt ihm, ob die Version wirklich hochkommt.
  const melde = (art, text) => { const z = (process.argv.find(a => /^--zeichen=[0-9a-f]+$/.test(a)) || '').slice(10); if (z) try { fs.writeFileSync(path.join(ort('launcher'), 'zeichen-' + z), art + '\n' + (text || '')); } catch {} };
  const kaputt = e => { melde('fehler', String(e?.stack || e)); app.exit(1); };
  process.on('uncaughtException', kaputt);
  try {
    const dir = programmOrdner(wahl); if (!dir) throw new Error('Version ' + wahl + ' ist nicht installiert.');
    process.env.MODULBOX_DATEN ||= DATEN();
    app.on('browser-window-created', (_, w) => w.webContents.once('did-finish-load', () => { melde('ok'); process.off('uncaughtException', kaputt); }));
    require(path.join(dir, 'main.js'));
  } catch (e) { kaputt(e); }
}
