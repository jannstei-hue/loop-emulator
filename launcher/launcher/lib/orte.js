'use strict';
// Alles, was bleiben soll, liegt fest unter %LOCALAPPDATA%\Loop Emulator, egal wo die EXE steht:
//   Daten       Spielstände, ROM-Kopien, Sicherungen (fasst kein Update an)
//   versionen   geladene Programmversionen
//   sicherungen Spielstände vor dem ersten Start einer neuen Version
//   launcher    Einstellungen des Launchers
const { app } = require('electron'), fs = require('fs'), path = require('path');
const WURZEL = process.env.LOOP_ORT || path.join(process.env.LOCALAPPDATA || app.getPath('appData'), 'Loop Emulator');
const ort = n => { const p = path.join(WURZEL, n); fs.mkdirSync(p, { recursive: true }); return p; };
const DATEN = () => path.join(WURZEL, 'Daten');
const MIT = process.env.LOOP_MIT || path.join(__dirname, '..', 'programm'); // Version, die in der ZIP steckt
const istVersion = v => typeof v === 'string' && /^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(v);
const vergleich = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); return x[0] - y[0] || x[1] - y[1] || x[2] - y[2]; };
const lies = p => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return null; } };
function installiert() {
  const l = new Map(), dazu = (d, soll) => { const m = lies(path.join(d, 'version.json')); if (m && istVersion(m.version) && (!soll || soll === m.version) && !l.has(m.version) && fs.existsSync(path.join(d, 'main.js'))) l.set(m.version, { version: m.version, ordner: d, dateien: m.dateien || {}, neu: m.neu || [], datum: m.datum || '' }); };
  for (const n of fs.readdirSync(ort('versionen'))) if (istVersion(n)) dazu(path.join(ort('versionen'), n), n);
  dazu(MIT); return [...l.values()].sort((a, b) => vergleich(b.version, a.version));
}
const programmOrdner = v => istVersion(v) ? installiert().find(x => x.version === v)?.ordner : null;
// Virenscanner halten frisch geschriebene Ordner unter Windows manchmal kurz fest
async function umbenennen(a, b) { for (let i = 0; ; i++) try { return await fs.promises.rename(a, b); } catch (e) { if (i >= 15 || !['EPERM', 'EACCES', 'EBUSY'].includes(e.code)) throw e; await new Promise(r => setTimeout(r, 200)); } }
module.exports = { umbenennen, WURZEL, ort, DATEN, MIT, istVersion, vergleich, lies, installiert, programmOrdner };
