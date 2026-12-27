'use strict';
// Findet alte Ordner „Daten“ und kopiert sie an den festen Ort. Das Original wird nur gelesen.
const { app } = require('electron'), fs = require('fs'), fsp = fs.promises, path = require('path');
const { umbenennen, ort, DATEN, lies } = require('./orte');
const CACHE = /^(cache|code cache|gpucache|dawn.*cache|shadercache|grshadercache|graphitedawncache|blob_storage|crashpad|lockfile|singleton.*|.*\.tmp)$/i;
const gibt = p => { try { return fs.statSync(p); } catch { return null; } };
function beschreibe(p) {
  const db = lies(path.join(p, 'bibliothek.json')); if (!Array.isArray(db?.spiele)) return null;
  const l = db.spiele.flatMap(g => [...(g.laeufe || []), ...(g.online || [])]).filter(Boolean);
  return { pfad: p, spiele: db.spiele.length, staende: l.length || db.spiele.filter(g => gibt(path.join(p, 'saves', g.id + '.sav'))).length, zeit: db.spiele.reduce((s, g) => s + (g.zeit || 0), 0), zuletzt: Math.max(0, ...db.spiele.map(g => g.zuletzt || g.neu || 0), ...l.map(x => x.zuletzt || 0)) };
}
const gleich = (a, b) => path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase();
async function finde() {
  const exe = path.dirname(process.execPath), wurzeln = process.env.LOOP_SUCHE ? process.env.LOOP_SUCHE.split(path.delimiter) : [exe, path.dirname(exe), path.dirname(path.dirname(exe)), ...['downloads', 'desktop', 'documents'].map(n => { try { return app.getPath(n); } catch { return null; } }).filter(Boolean)];
  const orte = new Set(process.env.LOOP_SUCHE ? [] : [path.join(app.getPath('appData'), 'Modulbox')]), gesehen = new Set(); let rest = 6000;
  const geh = async (d, t) => { if (gesehen.has(d) && t < 3 || rest-- <= 0) return; gesehen.add(d); let l; try { l = await fsp.readdir(d, { withFileTypes: true }); } catch { return; }
    for (const e of l) if (e.isDirectory() && !/^(\.|\$|node_modules$|appdata$|windows$)/i.test(e.name)) { const p = path.join(d, e.name); if (e.name.toLowerCase() === 'daten') orte.add(p); else if (t > 0) await geh(p, t - 1); } };
  for (const w of new Set(wurzeln)) await geh(w, 3);
  return [...orte].filter(p => !gleich(p, DATEN()) && gibt(path.join(p, 'bibliothek.json'))).map(beschreibe).filter(x => x?.spiele).sort((a, b) => b.zuletzt - a.zuletzt);
}
const vonHand = p => beschreibe(p) || beschreibe(path.join(p, 'Daten'));
// Solange der Emulator läuft, hält Windows diese Datei zum Schreiben gesperrt
function laeuft(d) { const p = path.join(d, 'intern', 'lockfile'); if (process.platform !== 'win32') return false; try { fs.closeSync(fs.openSync(p, 'r+')); return false; } catch (e) { return e.code !== 'ENOENT'; } }
async function liste(d, rel = '') { const erg = []; for (const e of await fsp.readdir(path.join(d, rel), { withFileTypes: true })) { const r = path.join(rel, e.name); if (CACHE.test(e.name)) continue; if (e.isDirectory()) erg.push(...await liste(d, r)); else if (e.isFile()) { const s = await fsp.stat(path.join(d, r)); erg.push([r, s.size, s.mtimeMs]); } } return erg; }
async function uebernimm(quelle, fortschritt = () => {}) {
  const ziel = DATEN(), neu = ziel + '.neu'; if (gleich(quelle, ziel)) throw new Error('Dieser Ordner wird schon benutzt.'); if (!beschreibe(quelle)) throw new Error('In diesem Ordner liegen keine Spielstände vom Loop Emulator.');
  if (laeuft(quelle) || laeuft(ziel)) throw new Error('Der Loop Emulator läuft noch. Beende ihn und versuch es dann noch einmal.');
  ort('.'); await fsp.rm(neu, { recursive: true, force: true }); await fsp.mkdir(neu);
  const l = await liste(quelle), ges = l.reduce((s, x) => s + x[1], 0); let n = 0;
  try { for (const [r, g, zeit] of l) { const z = path.join(neu, r); await fsp.mkdir(path.dirname(z), { recursive: true }); await fsp.copyFile(path.join(quelle, r), z); if ((await fsp.stat(z)).size !== g) throw new Error('Beim Kopieren ging etwas schief: ' + r); await fsp.utimes(z, new Date(), new Date(zeit)); n += g; fortschritt(n, ges); }
    if (!beschreibe(neu)) throw new Error('Die Kopie ist nicht lesbar.'); }
  catch (e) { await fsp.rm(neu, { recursive: true, force: true }).catch(() => {}); if (e.code === 'ENOSPC') throw new Error('Auf der Festplatte ist nicht genug Platz für die Kopie.'); throw e; }
  // Was vorher am festen Ort lag, wird beiseitegelegt und nicht gelöscht
  let weg = null; if (gibt(ziel)) { weg = `${ziel}-vorher-${new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19)}`; await umbenennen(ziel, weg); }
  try { await umbenennen(neu, ziel); } catch (e) { if (weg) await umbenennen(weg, ziel); throw e; } return beschreibe(ziel);
}
// Sicherung des ganzen Stands ohne Zwischenspeicher. Die App ersetzt Dateien immer durch neue, statt hineinzuschreiben.
// Deshalb reichen für die großen Teile (ROMs, Speicherslots, Bilder) harte Links, die keinen Platz kosten.
const TEILE = ['saves', 'states', 'bilder', 'roms'];
async function teil(von, nach, n) { if (!gibt(path.join(von, n))) return; await fsp.mkdir(path.join(nach, n), { recursive: true });
  for (const e of await fsp.readdir(path.join(von, n), { withFileTypes: true })) { if (!e.isFile() || e.name.endsWith('.tmp')) continue; const a = path.join(von, n, e.name), z = path.join(nach, n, e.name); if (n === 'saves') await fsp.copyFile(a, z); else try { await fsp.link(a, z); } catch { await fsp.copyFile(a, z); } } }
async function sichere(grund, version = '') {
  const d = DATEN(); if (!gibt(path.join(d, 'bibliothek.json'))) return null; const S = ort('sicherungen'), name = new Date().toISOString().replace(/[:.]/g, '-'), z = path.join(S, name), t = z + '.neu';
  for (const n of fs.readdirSync(S)) if (n.endsWith('.neu')) await fsp.rm(path.join(S, n), { recursive: true, force: true });
  await fsp.mkdir(t); await fsp.copyFile(path.join(d, 'bibliothek.json'), path.join(t, 'bibliothek.json')); for (const n of TEILE) await teil(d, t, n);
  await fsp.writeFile(path.join(t, 'sicherung.json'), JSON.stringify({ grund, version, zeit: Date.now() })); await umbenennen(t, z);
  for (const x of sicherungen().slice(5)) await fsp.rm(path.join(S, x.name), { recursive: true, force: true }); return name;
}
const sicherungen = () => fs.readdirSync(ort('sicherungen')).filter(n => /^[\dTZ-]+$/.test(n)).map(name => { const p = path.join(ort('sicherungen'), name), i = lies(path.join(p, 'sicherung.json')), b = beschreibe(p); return i && b && { ...b, ...i, name, pfad: undefined }; }).filter(Boolean).sort((a, b) => b.zeit - a.zeit);
// Der jetzige Stand wird vorher selbst gesichert, damit sich auch das Zurückholen rückgängig machen lässt.
async function zurueckholen(name) {
  const d = DATEN(); if (!sicherungen().some(x => x.name === name)) throw new Error('Diese Sicherung gibt es nicht mehr.'); if (laeuft(d)) throw new Error('Der Loop Emulator läuft noch. Beende ihn und versuch es dann noch einmal.');
  const neu = d + '.neu', quelle = path.join(ort('sicherungen'), name); await fsp.rm(neu, { recursive: true, force: true }); await fsp.mkdir(neu);
  await fsp.copyFile(path.join(quelle, 'bibliothek.json'), path.join(neu, 'bibliothek.json')); for (const n of TEILE) { await fsp.mkdir(path.join(neu, n), { recursive: true }); await teil(quelle, neu, n); }
  await sichere('zurueck'); const alt = d + '.alt'; await fsp.rm(alt, { recursive: true, force: true });
  // Einstellungen und die eigenen Sicherungen der App bleiben, wie sie sind
  for (const e of await fsp.readdir(d)) if (![...TEILE, 'bibliothek.json'].includes(e)) await fsp.cp(path.join(d, e), path.join(neu, e), { recursive: true, filter: p => !CACHE.test(path.basename(p)) });
  await umbenennen(d, alt); try { await umbenennen(neu, d); } catch (e) { await umbenennen(alt, d); throw e; } await fsp.rm(alt, { recursive: true, force: true }).catch(() => {}); return beschreibe(d);
}
module.exports = { finde, vonHand, uebernimm, sichere, sicherungen, zurueckholen, beschreibe };
