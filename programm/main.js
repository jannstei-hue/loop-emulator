'use strict';
const { app, clipboard, ClipboardItem, BrowserWindow, protocol, ipcMain, dialog, shell, Menu, session, nativeImage, nativeTheme } = require('electron');
const fs = require('fs'), fsp = fs.promises, path = require('path'), crypto = require('crypto'), { Readable } = require('stream');
const Bilder = require('./lib/bilder'), Orte = require('./lib/orte'), Dex = require('./lib/pokedex'), Ruhm = require('./lib/ruhm'), { anwenden } = require('./lib/patch'), { wuerfeln } = require('./lib/randomizer'), { Profile } = require('./ui/profile');
const SYS = { nds: 'nds', gba: 'gba', gb: 'gb', gbc: 'gb', sfc: 'snes', smc: 'snes', nes: 'nes', n64: 'n64', z64: 'n64', v64: 'n64' };
const EXTS = Object.keys(SYS);

function datenOrdner() {
  if (process.env.MODULBOX_DATEN) return process.env.MODULBOX_DATEN;
  const nah = path.join(path.dirname(process.execPath), 'Daten');
  try { fs.mkdirSync(nah, { recursive: true }); fs.accessSync(nah, fs.constants.W_OK); return nah; } catch { return path.join(app.getPath('appData'), 'Modulbox'); }
}
const DIR = datenOrdner(), D = n => path.join(DIR, n);
for (const n of ['roms', 'saves', 'states', 'backups', 'bilder', 'intern']) fs.mkdirSync(D(n), { recursive: true });
app.setPath('userData', D('intern'));
app.commandLine.appendSwitch('disable-component-update'); app.commandLine.appendSwitch('disable-features', 'WebRtcHideLocalIpsWithMdns'); // sonst finden sich PCs mit IPv6 oder im selben WLAN oft nicht direkt

const DB = D('bibliothek.json'); let db = { spiele: [] };
// DB2 ist der Stand vom letzten gelungenen Start. Ist die Bibliothek nach einem Absturz unlesbar, geht es damit weiter, sonst wären alle Spielstände aus der Liste verschwunden.
const DB2 = D('bibliothek-letzter-start.json'), dbLesen = p => { const d = JSON.parse(fs.readFileSync(p, 'utf8')); if (!Array.isArray(d?.spiele)) throw new Error('Keine Bibliothek'); return d; };
try { db = dbLesen(DB); fs.copyFileSync(DB, DB2); } catch (e) { if (fs.existsSync(DB)) fs.copyFileSync(DB, DB + '.defekt-' + Date.now()); try { db = dbLesen(DB2); } catch {} }
function schreib(ziel, daten) { const t = ziel + '.tmp', fd = fs.openSync(t, 'w'); try { fs.writeFileSync(fd, daten); fs.fsyncSync(fd); } finally { fs.closeSync(fd); } fs.renameSync(t, ziel); } // fsync: Sonst kann nach einem Stromausfall eine leere Datei dastehen
const sichern = () => schreib(DB, JSON.stringify(db, null, 1));
const spiel = id => { const g = db.spiele.find(x => x.id === String(id).split(':')[0]); if (!g) throw new Error('Spiel nicht gefunden.'); return g; };
// Jedes Spiel hat 6 Plätze für „Alleine“ (g.laeufe) und 6 eigene für „Zusammen spielen“ (g.online).
// Ein Durchlauf heißt "spielId:0" bis "spielId:5", online "spielId:o0" bis "spielId:o5", seine Dateien heißen nach lauf.datei.
const PLAETZE = 6, platz = (g, n) => { const m = /^(o?)([0-5])$/.exec(String(n)); if (!m) throw new Error('Ungültiger Spielstand.'); return [m[1] ? g.online : g.laeufe, +m[2]]; };
const alleLaeufe = g => [...g.laeufe, ...g.online].filter(Boolean);
const lauf = id => { const g = spiel(id), [r, n] = platz(g, String(id).split(':')[1]), l = r[n]; if (!l) throw new Error('Diesen Spielstand gibt es nicht.'); return l; };
const romPfad = g => path.join(D('roms'), g.id + '.' + g.ext);
const laufRom = (g, l) => l.rand ? path.join(D('roms'), l.datei + '.' + g.ext) : romPfad(g);
const savPfad = id => path.join(D('saves'), lauf(id).datei + '.sav');
const slotOk = s => { if (!Number.isInteger(s) || s < 1 || s > 5) throw new Error('Ungültiger Slot.'); return s; };
const statePfad = (id, s, e = 'state') => path.join(D('states'), `${lauf(id).datei}-${slotOk(s)}.${e}`);

function kopf(buf, sys) { if (sys !== 'nds') return ''; return buf.toString('latin1', 12, 16).replace(/[^A-Z0-9]/g, ''); }
const erkenne = (buf, sys) => { const profil = Profile.ausKopf(buf, sys); return { profil, gen: Profile.von({ profil })?.gen || 0 }; };
const bildPfad = (id, a) => path.join(D('bilder'), `${id}-${a}.png`);
// DS-Spiele bringen Icon und deutschen Titel selbst mit (Banner in der ROM)
function dsBanner(lies) {
  const o = lies(0x68, 4).readUInt32LE(0); if (!o) return null; const b = lies(o, 0x840); if (b.length < 0x840 || ![1, 2, 3, 0x103].includes(b.readUInt16LE(0))) return null;
  const px = Buffer.alloc(32 * 32 * 4); for (let i = 0; i < 1024; i++) { const t = i >> 6, x = (t % 4) * 8 + (i & 7), y = (t >> 2) * 8 + (i >> 3 & 7), v = b[0x20 + (i >> 1)] >> (i & 1 ? 4 : 0) & 15, c = b.readUInt16LE(0x220 + v * 2), q = (y * 32 + x) * 4; if (v) { px[q] = (c >> 10 & 31) * 255 / 31; px[q + 1] = (c >> 5 & 31) * 255 / 31; px[q + 2] = (c & 31) * 255 / 31; px[q + 3] = 255; } }
  const titel = n => b.toString('utf16le', 0x240 + n * 256, 0x340 + n * 256).split('\0')[0].split('\n').map(z => z.trim()).filter(Boolean), z = titel(3).length ? titel(3) : titel(1);
  return { icon: nativeImage.createFromBitmap(px, { width: 32, height: 32 }).toPNG(), titel: (z.length > 1 ? z.slice(0, -1) : z).join(' ').replace(/[\x00-\x1f]/g, '') };
}
function iconAnlegen(g, buf) { if (g.sys !== 'nds' || g.icon !== undefined) return null; let fd; try { if (!buf) fd = fs.openSync(romPfad(g), 'r'); const r = dsBanner((o, n) => { if (buf) return buf.subarray(o, o + n); const x = Buffer.alloc(n), l = fs.readSync(fd, x, 0, n, o); return x.subarray(0, l); }); g.icon = !!r; if (r) fs.writeFileSync(bildPfad(g.id, 'icon'), r.icon); return r; } catch { g.icon = false; return null; } finally { if (fd !== undefined) fs.closeSync(fd); } }
async function neuesSpiel(buf, ext, name, extra = {}) {
  const sys = SYS[ext], hash = crypto.createHash('sha1').update(buf).digest('hex');
  const da = db.spiele.find(g => g.hash === hash); if (da) return { doppelt: da.name };
  const g = { id: crypto.randomBytes(8).toString('hex'), name, ext, sys, hash, code: kopf(buf, sys), groesse: buf.length, neu: Date.now(), zeit: 0, cheats: [], ...erkenne(buf, sys), laeufe: Array(PLAETZE).fill(null), online: Array(PLAETZE).fill(null), ...extra };
  await fsp.writeFile(romPfad(g), buf); const ban = iconAnlegen(g, buf); if (ban?.titel && !extra.basis) g.name = ban.titel; db.spiele.push(g); sichern(); return { spiel: g };
}
// Stand von Version 2.1 übernehmen: Der bisherige Spielstand wird Platz 1 und behält seine Dateien.
function umziehen() {
  if (db.spiele.some(g => !g.laeufe) && fs.existsSync(DB)) fs.copyFileSync(DB, D('bibliothek-vor-2.2.json'));
  db.links = db.links || {}; db.vorlagen = db.vorlagen || [];
  for (const g of db.spiele) {
    if (g.profil === undefined) { try { const fd = fs.openSync(romPfad(g), 'r'), b = Buffer.alloc(0x200); fs.readSync(fd, b, 0, 0x200, 0); fs.closeSync(fd); Object.assign(g, erkenne(b, g.sys)); } catch { g.profil = ''; g.gen = 0; } }
    g.online ||= Array(PLAETZE).fill(null); if (g.laeufe) continue; g.laeufe = Array(PLAETZE).fill(null);
    const da = fs.existsSync(path.join(D('saves'), g.id + '.sav')) || [1, 2, 3, 4, 5].some(s => fs.existsSync(path.join(D('states'), `${g.id}-${s}.state`)));
    if (da || g.zeit || g.challenge?.aktiv) g.laeufe[0] = { datei: g.id, name: 'Bisheriger Stand', vorlage: '', werte: null, challenge: g.challenge || null, rand: null, link: null, seite: null, zeit: g.zeit || 0, neu: g.neu, zuletzt: g.zuletzt };
    delete g.challenge;
  }
  const genutzt = new Set(db.spiele.flatMap(alleLaeufe).map(l => l.link)); for (const id in db.links) if (!genutzt.has(id)) delete db.links[id];
  // Bis 2.9 gab es nur einen Mitspieler, fern war seine Kennung. Jetzt steht dort zu jeder Seite eine.
  for (const k of Object.values(db.links)) if (typeof k.fern === 'string') { const eigene = eigeneSeiten(k.id), s = ['A', 'B'].find(x => !eigene.includes(x)); if (s) k.fern = { [s]: k.fern }; else delete k.fern; }
}
async function importieren(pfade) {
  const erg = { neu: 0, meldungen: [] };
  for (const p of pfade) {
    const base = path.basename(p), ext = path.extname(p).slice(1).toLowerCase();
    if (!SYS[ext]) { erg.meldungen.push(`${base}: Diesen Dateityp kann ich nicht laden${['zip', '7z', 'rar'].includes(ext) ? ', bitte erst entpacken' : ''}.`); continue; }
    try { const buf = await fsp.readFile(p); if (buf.length < 512) throw new Error('Datei ist leer oder kaputt.');
      const r = await neuesSpiel(buf, ext, path.basename(p, path.extname(p))); if (r.doppelt) erg.meldungen.push(`${base}: Ist schon da („${r.doppelt}“).`); else erg.neu++; }
    catch (e) { erg.meldungen.push(`${base}: ${e.message}`); }
  }
  return erg;
}
let win;
// Beim Seitenwechsel läuft die alte Seite manchmal noch einen Moment weiter. Springt der Testmodus zu einem Testpunkt, darf sie nichts mehr schreiben.
const veraltet = ev => { const f = ev.senderFrame, m = ev.sender.mainFrame; return f.detached || f.processId !== m.processId || f.routingId !== m.routingId; };
const h = (n, f) => ipcMain.handle(n, async (ev, ...a) => { if (!ev.senderFrame || !ev.senderFrame.url.startsWith('app://modulbox/')) throw new Error('Nicht erlaubt'); if (testet && veraltet(ev)) throw new Error('Diese Seite ist schon weg.'); try { return { ok: await f(...a) }; } catch (e) { return { fehler: e.message }; } });
const bildZeit = id => fs.existsSync(bildPfad(id, 'cover')) ? Math.round(fs.statSync(bildPfad(id, 'cover')).mtimeMs) : 0;
const laufInfo = l => l && { ...l, hatSave: fs.existsSync(path.join(D('saves'), l.datei + '.sav')), cover: bildZeit(l.datei) };
h('liste', () => db.spiele.map(g => ({ ...g, cover: bildZeit(g.id), laeufe: g.laeufe.map(laufInfo), online: g.online.map(laufInfo) })));
h('spiel', id => { const g = spiel(id), l = lauf(id); return { ...g, lauf: l, zusammen: g.online.includes(l), challenge: l.challenge, rom: `/rom/${l.rand ? l.datei : g.id}.${g.ext}` }; });
// ---- Durchläufe
let wuerfelt = false;
h('laufNeu', async (gid, n, e) => {
  const g = spiel(gid), [reihe, i] = platz(g, n); if (reihe[i]) throw new Error('Dieser Platz ist schon belegt.'); if (wuerfelt) throw new Error('Es wird gerade schon ein Spielstand erstellt.');
  if (e.link && (!db.links[e.link] || !SEITEN.includes(e.seite))) throw new Error('Diese Soul-Link-Verbindung gibt es nicht mehr.');
  if (e.link && linkFrei(e.link) !== e.seite) throw new Error('In dieser Soul-Link-Verbindung ist kein Platz mehr frei.');
  const l = { datei: crypto.randomBytes(8).toString('hex'), name: String(e.name || '').slice(0, 60) || 'Spielstand ' + (i + 1), vorlage: String(e.vorlage || ''), werte: e.werte || null, basis: e.basis || null, challenge: e.challenge || null, rand: null, link: e.link || null, seite: e.link ? e.seite : null, gem: gemOk(e.gem) ? { id: e.gem, fertig: [], fern: [] } : null, zeit: 0, neu: Date.now() };
  if (e.auftrag) { if (!g.gen) throw new Error('Der Randomizer geht nur bei Pokémon-Spielen der Generationen 1 bis 5.');
    wuerfelt = true; try { const seed = Number.isSafeInteger(e.seed) && e.seed > 0 && e.seed < 2 ** 47 ? e.seed : crypto.randomInt(1, 2 ** 47), r = await wuerfeln({ rom: romPfad(g), ziel: path.join(D('roms'), l.datei + '.' + g.ext), arbeit: D('intern'), seed, auftrag: e.auftrag }); l.rand = { seed, auftrag: e.auftrag, pruef: r.pruef, unveraendert: r.unveraendert }; } finally { wuerfelt = false; } }
  if (e.link) db.links[e.link].spieler[e.seite] = { name: String(e.spieler || '').slice(0, 30), spielName: g.name, faenge: [], team: [] };
  reihe[i] = l; sichern(); return `${g.id}:${n}`;
});
// Verlorene Läufe verschwinden, sobald man sie verlassen hat. Vorher kommt der Spielstand samt allen Angaben zum Lauf nach backups.
h('verloreneWeg', async () => { const weg = []; for (const g of db.spiele) for (const reihe of [g.laeufe, g.online]) for (const [i, l] of (reihe || []).entries()) { if (!l?.challenge?.verloren) continue; Ruhm.eintragen(db, g, l); const ziel = path.join(D('backups'), `verloren-${l.datei}-${Date.now()}`), p = path.join(D('saves'), l.datei + '.sav');
    try { if (fs.existsSync(p)) fs.copyFileSync(p, ziel + '.sav'); fs.writeFileSync(ziel + '.json', JSON.stringify({ spiel: g.name, ...l })); } catch (e) { console.error('Verlorener Lauf nicht gesichert, er bleibt:', e.message); continue; }
    await laufWeg(g, l).catch(e => console.error('Dateien des verlorenen Laufs:', e.message)); reihe[i] = null; weg.push(l.name); } if (weg.length) sichern(); return weg; });
async function laufWeg(g, l) { Auto.alleWeg(l); await buchWeg(l); for (const [o, f] of [['saves', l.datei + '.sav'], ...(l.rand ? [['roms', l.datei + '.' + g.ext]] : []), ...(l.datei !== g.id ? [['bilder', l.datei + '-cover.png']] : []), ...[1, 2, 3, 4, 5].flatMap(s => [['states', `${l.datei}-${s}.state`], ['states', `${l.datei}-${s}.jpg`]])]) { const p = path.join(D(o), f); if (fs.existsSync(p)) await shell.trashItem(p); }
  if (l.link) { const nochDa = db.spiele.some(x => alleLaeufe(x).some(y => y !== l && y.link === l.link)); if (!nochDa) delete db.links[l.link]; else if (db.links[l.link]) db.links[l.link].spieler[l.seite] = { name: '', spielName: '', faenge: [], team: [] }; } }
h('laufLoeschen', async id => { const g = spiel(id), l = lauf(id), [reihe, i] = platz(g, String(id).split(':')[1]); await laufWeg(g, l); reihe[i] = null; sichern(); return true; });
// Kopiert einen Spielstand auf einen freien Platz, zum Beispiel von „Alleine“ nach „Zusammen spielen“. Danach haben beide nichts mehr miteinander zu tun.
h('laufKopieren', async (id, n) => {
  const g = spiel(id), l = lauf(id), [reihe, i] = platz(g, n); if (reihe[i]) throw new Error('Dieser Platz ist schon belegt.');
  const neu = { ...structuredClone(l), gem: null, datei: crypto.randomBytes(8).toString('hex'), neu: Date.now() }, paare = [['saves', '.sav'], ['bilder', '-cover.png'], ...[1, 2, 3, 4, 5].flatMap(s => [['states', `-${s}.state`], ['states', `-${s}.jpg`]]), ...(l.rand ? [['roms', '.' + g.ext]] : [])];
  for (const [o, e] of paare) { const p = path.join(D(o), l.datei + e); if (fs.existsSync(p)) await fsp.copyFile(p, path.join(D(o), neu.datei + e)); }
  Buch.kopieren(l, neu);
  if (l.link && db.links[l.link]) { const k = structuredClone(db.links[l.link]), fremd = eigeneSeiten(l.link).filter(s => s !== l.seite); k.id = neu.link = crypto.randomBytes(8).toString('hex'); for (const s of fremd) k.spieler[s] = leereSeite(); db.links[k.id] = k; }
  if (reihe[i]) throw new Error('Dieser Platz ist schon belegt.'); reihe[i] = neu; sichern(); return `${g.id}:${n}`;
});
// ---- Gemeinsamer Spielstand: Jeder PC hat seinen Teil unter derselben Kennung. fertig sind die Story-Szenen, die man selbst hinter sich hat, fern die, die mindestens ein Freund hinter sich hat.
const gemOk = v => typeof v === 'string' && /^[0-9a-f]{16}$/.test(v);
h('gemAnlegen', (id, gem) => { const g = spiel(id), l = lauf(id); if (!g.online.includes(l)) throw new Error('Das geht nur bei Spielständen für „Zusammen spielen“.'); if (gem === undefined ? !l.gem : gemOk(gem) && l.gem?.id !== gem) { l.gem = { id: gem || crypto.randomBytes(8).toString('hex'), fertig: [], fern: [] }; sichern(); } return l.gem; });
h('figurBild', (id, frau) => { const g = spiel(id); return Bilder.figur(romPfad(g), g.profil, frau); });
h('ortsNamen', id => { const g = spiel(id); return Orte.orte(romPfad(g), g.profil); });
h('trainerKlassen', id => { const g = spiel(id); return Orte.klassen(romPfad(g), g.profil); });
h('monBild', (id, art, frau, schiller) => { const g = spiel(id); return Bilder.mon(romPfad(g), g.profil, art, frau, schiller); });
// Mit einer Spielnummer das Original, mit einem Spielstand dessen eigene, gemischte Fassung
h('pokedex', id => { const g = spiel(id); return Dex.pokedex(String(id).includes(':') ? laufRom(g, lauf(id)) : romPfad(g), g.profil); });
h('wachstum', id => { const g = spiel(id), l = lauf(id); return Bilder.wachstum(laufRom(g, l), g.profil); });
// ---- Soul Link: Jede Seite gehört genau einem Durchlauf oder einem Mitspieler von außen
const SEITEN = ['A', 'B', 'C', 'D'], leereSeite = () => ({ name: '', spielName: '', faenge: [], team: [] });
function eigeneSeiten(id) { return db.spiele.flatMap(alleLaeufe).filter(l => l.link === id).map(l => l.seite); }
const linkFrei = id => { const k = db.links[id]; if (!k) return null; const eigene = eigeneSeiten(id); return SEITEN.find(s => !eigene.includes(s) && !k.fern?.[s] && !k.spieler[s]?.name && !k.spieler[s]?.faenge.length) || null; };
h('linkNeu', () => { const id = crypto.randomBytes(8).toString('hex'); db.links[id] = { id, spieler: { A: leereSeite(), B: leereSeite() } }; sichern(); return id; });
// Schaltet Soul Link für einen Spielstand ein, der ohne angelegt wurde
h('linkAn', (id, spieler) => { const g = spiel(id), l = lauf(id); if (!l.link || !db.links[l.link]) { const k = crypto.randomBytes(8).toString('hex'); db.links[k] = { id: k, spieler: { A: { ...leereSeite(), name: String(spieler || '').slice(0, 30), spielName: g.name }, B: leereSeite() } }; l.link = k; l.seite = 'A'; sichern(); } return { link: l.link, seite: l.seite }; });
h('linkLesen', id => db.links[id] || null);
h('linkSeite', (id, s, d) => { const k = db.links[id]; if (!k || !SEITEN.includes(s) || !d || !Array.isArray(d.faenge)) throw new Error('Diese Soul-Link-Verbindung gibt es nicht mehr.'); k.spieler[s] = { name: String(d.name || ''), spielName: String(d.spielName || ''), faenge: d.faenge, team: Array.isArray(d.team) ? d.team : [], loescht: !!d.loescht, ohneBaelle: !!d.ohneBaelle }; sichern(); return k; });
// Online: Jeder Mitspieler füllt eine eigene Seite, die auf diesem PC niemand spielt. fern merkt sich, zu welchem Spielstand beim Freund sie gehört.
// Nachfragen soll es nie geben: Hat jemand einen neuen Spielstand, ersetzt er seinen alten. Sind alle Plätze vergeben, weicht einer, der nicht da ist.
// Verloren geht dabei nichts, denn jeder schickt seine Seite immer komplett. da: Kennungen der Spielstände, die gerade verbunden sind.
h('linkFern', (id, fern, d, da) => { const k = db.links[id]; if (!k || typeof fern !== 'string' || !fern || fern === id || !d || !Array.isArray(d.faenge)) return { stand: 'weg' };
  const eigene = eigeneSeiten(id), F = k.fern ||= {}, weg = Object.keys(F).filter(x => !eigene.includes(x) && !(da || []).includes(F[x])), s = SEITEN.find(x => F[x] === fern && !eigene.includes(x)) || weg.find(x => k.spieler[x]?.name === d.name) || linkFrei(id) || weg.at(-1); if (!s) return { stand: 'voll' };
  const neu = F[s] !== fern; F[s] = fern; k.spieler[s] = { name: d.name, spielName: d.spielName, faenge: d.faenge, team: d.team, loescht: !!d.loescht, ohneBaelle: !!d.ohneBaelle }; sichern(); return { stand: 'an', seite: s, neu }; });
// Nimmt einen Mitspieler aus der Verbindung, der nicht mehr dabei ist
h('linkLos', (id, s) => { const k = db.links[id]; if (!k?.fern?.[s] || eigeneSeiten(id).includes(s)) return false; delete k.fern[s]; k.spieler[s] = leereSeite(); sichern(); return true; });
h('links', () => Object.values(db.links).map(k => ({ ...k, frei: linkFrei(k.id) })).filter(k => k.frei && db.spiele.some(g => g.laeufe.some(l => l?.link === k.id))));
// ---- Eigene Voreinstellungen
h('vorlagen', () => db.vorlagen);
h('vorlageSichern', v => { if (!v?.name?.trim() || !v.werte) throw new Error('Der Name fehlt noch.'); const n = { id: 'v' + crypto.randomBytes(6).toString('hex'), name: v.name.trim().slice(0, 40), werte: v.werte }; db.vorlagen.push(n); sichern(); return n; });
h('vorlageLoeschen', id => { db.vorlagen = db.vorlagen.filter(v => v.id !== id); sichern(); });
h('import', async () => { const r = await dialog.showOpenDialog(win, { title: 'ROMs hinzufügen', properties: ['openFile', 'multiSelections'], filters: [{ name: 'Spiele', extensions: EXTS }] }); return r.canceled ? null : importieren(r.filePaths); });
h('importPfade', p => importieren(p.filter(x => typeof x === 'string')));
h('aendern', (id, neu) => { const g = spiel(id); if (String(id).includes(':')) { const l = lauf(id); if (l.gem && neu.gem?.id === l.gem.id) for (const k of ['fertig', 'fern', 'siege', 'ohne', 'kaempfe', 'kaempfeWahl']) l.gem[k] = k === 'ohne' || k === 'kaempfeWahl' ? !!neu.gem[k] : k === 'kaempfe' ? [0, 1, 2].includes(neu.gem.kaempfe) ? neu.gem.kaempfe : 1 : (Array.isArray(neu.gem[k]) ? neu.gem[k] : []).filter(s => typeof s === 'string').slice(-3000); for (const k of ['challenge', 'laufName']) if (k in neu) l[k === 'laufName' ? 'name' : k] = neu[k]; }
  for (const k of ['name', 'cheats', 'kern', 'threads', 'schirm']) if (k in neu) g[k] = neu[k]; sichern(); return g; });
h('zeit', (id, s) => { const g = spiel(id), l = lauf(id), t = Math.max(0, Math.min(120, s | 0)); g.zeit += t; l.zeit += t; g.zuletzt = l.zuletzt = Date.now(); sichern(); });
h('loeschen', async id => { const g = spiel(id); for (const l of alleLaeufe(g)) await laufWeg(g, l);
  for (const [o, f] of [['roms', g.id + '.' + g.ext], ['bilder', g.id + '-cover.png'], ['bilder', g.id + '-icon.png']]) { const p = path.join(D(o), f); if (fs.existsSync(p)) await shell.trashItem(p); }
  db.spiele = db.spiele.filter(x => x !== g); sichern(); return true; });
h('patch', async id => { const g = spiel(id); const r = await dialog.showOpenDialog(win, { title: 'Patch auswählen', filters: [{ name: 'Patches', extensions: ['ips', 'ups', 'bps', 'xdelta', 'xdelta3', 'vcdiff', 'delta'] }] }); if (r.canceled) return null;
  return patchen(g, r.filePaths[0]); });
async function patchen(g, p) { const out = anwenden(await fsp.readFile(romPfad(g)), await fsp.readFile(p)); const n = await neuesSpiel(out, g.ext, `${g.name} + ${path.basename(p, path.extname(p))}`, { basis: g.name }); if (n.doppelt) throw new Error(`Diese Version hast du schon: „${n.doppelt}“.`); return n.spiel; }
h('savLesen', id => { const p = savPfad(id); return fs.existsSync(p) ? fs.readFileSync(p) : null; });
h('savSchreiben', (id, b) => { const n = Buffer.from(b || []), p = savPfad(id); if (!n.length || (n[0] === 0 || n[0] === 255) && n.every(x => x === n[0])) return false; schreib(p, n); return true; }); // Ein leerer Speicherchip ersetzt nie einen Spielstand
function backup(id) { const p = savPfad(id), d = lauf(id).datei; if (!fs.existsSync(p)) return; const o = D('backups'); fs.copyFileSync(p, path.join(o, `${d}-${Date.now()}.sav`)); const a = fs.readdirSync(o).filter(f => f.startsWith(d + '-')).sort(); for (const f of a.slice(0, -10)) fs.unlinkSync(path.join(o, f)); }
h('backup', backup);
// Eigene Reihe von Sicherungen, damit normale Starts sie nicht verdrängen
h('sicherungLoeschen', id => { const p = savPfad(id), d = 'vor-loeschen-' + lauf(id).datei + '-', o = D('backups'); if (!fs.existsSync(p)) return false; fs.copyFileSync(p, path.join(o, `${d}${Date.now()}.sav`)); const a = fs.readdirSync(o).filter(f => f.startsWith(d)).sort(); for (const f of a.slice(0, -20)) fs.unlinkSync(path.join(o, f)); return true; });
h('savImport', async id => { const r = await dialog.showOpenDialog(win, { title: 'Spielstand laden', filters: [{ name: 'Spielstände', extensions: ['sav', 'srm', 'dsv'] }] }); if (r.canceled) return false; const b = await fsp.readFile(r.filePaths[0]); if (!b.length) throw new Error('Die Datei ist leer.'); backup(id); schreib(savPfad(id), b); return true; });
h('savExport', async id => { const g = spiel(id), p = savPfad(id); if (!fs.existsSync(p)) throw new Error('Für dieses Spiel gibt es noch keinen Spielstand.'); const r = await dialog.showSaveDialog(win, { defaultPath: `${g.name} ${lauf(id).name}`.replace(/[\\/:*?"<>|]/g, '') + '.sav' }); if (r.canceled) return false; await fsp.copyFile(p, r.filePath); return true; });
h('romExport', async id => { const g = spiel(id); const r = await dialog.showSaveDialog(win, { defaultPath: g.name.replace(/[\\/:*?"<>|]/g, '') + '.' + g.ext }); if (r.canceled) return false; await fsp.copyFile(romPfad(g), r.filePath); return true; });
h('states', id => [1, 2, 3, 4, 5].map(s => { const p = statePfad(id, s); if (!fs.existsSync(p)) return null; const j = statePfad(id, s, 'jpg'); return { zeit: fs.statSync(p).mtimeMs, bild: fs.existsSync(j) ? 'data:image/jpeg;base64,' + fs.readFileSync(j).toString('base64') : '' }; }));
h('stateSchreiben', (id, s, b, bild) => { schreib(statePfad(id, s), Buffer.from(b)); if (typeof bild === 'string' && bild.startsWith('data:image/jpeg;base64,')) schreib(statePfad(id, s, 'jpg'), Buffer.from(bild.slice(23), 'base64')); });
// Nach einer verlorenen Nuzlocke: derselbe Spielstand mit denselben Regeln noch einmal von vorn. Der alte bleibt als Sicherung liegen.
h('vonVorn', async (id, challenge) => { const l = lauf(id), p = savPfad(id); Ruhm.eintragen(db, spiel(id), l); if (fs.existsSync(p)) { fs.copyFileSync(p, path.join(D('backups'), `vor-neuanfang-${l.datei}-${Date.now()}.sav`)); fs.writeFileSync(path.join(D('backups'), `vor-neuanfang-${l.datei}-${Date.now()}.json`), JSON.stringify(l.challenge)); await shell.trashItem(p).catch(() => fs.unlinkSync(p)); if (fs.existsSync(p)) fs.unlinkSync(p); }
  for (const s of [1, 2, 3, 4, 5]) for (const e of ['state', 'jpg']) { const q = path.join(D('states'), `${l.datei}-${s}.${e}`); if (fs.existsSync(q)) await shell.trashItem(q).catch(() => fs.unlinkSync(q)); }
  await buchWeg(l); Auto.alleWeg(l); l.challenge = challenge; l.zeit = 0; if (l.gem) Object.assign(l.gem, { fertig: [], fern: [], siege: [] }); const k = db.links[l.link]; for (const s of k ? [l.seite, ...Object.keys(k.fern || {})] : []) if (k.spieler[s]) Object.assign(k.spieler[s], { faenge: [], team: [] }); sichern(); });
h('stateLesen', (id, s) => fs.readFileSync(statePfad(id, s)));
h('cover', (id, b) => { if (typeof b === 'string' && b.startsWith('data:image/png;base64,') && b.length < 2e6) for (const d of new Set([spiel(id).id, lauf(id).datei])) schreib(bildPfad(d, 'cover'), Buffer.from(b.slice(22), 'base64')); });
// ---- Ruhmeshalle und Erfolge, siehe lib/ruhm.js und ui/erfolge.js
h('ruhm', () => ({ laeufe: db.ruhm || [], erfolge: db.erfolge || {} }));
h('ruhmEintragen', (id, team) => { const e = Ruhm.eintragen(db, spiel(id), lauf(id), team); if (e) sichern(); return !!e; });
h('ruhmWeg', id => { db.ruhm = (db.ruhm || []).filter(e => e.id !== id); sichern(); });
h('erfolge', neu => { db.erfolge ||= {}; for (const [k, wo] of Array.isArray(neu) ? neu : []) if (/^[a-z]+\d*$/.test(k) && !Object.hasOwn(db.erfolge, k)) db.erfolge[k] = { am: Date.now(), wo: String(wo || '').slice(0, 120) }; sichern(); return db.erfolge; });
h('bildTeilen', async (b, name, wohin) => { if (typeof b !== 'string' || !b.startsWith('data:image/png;base64,') || b.length > 4e7) throw new Error('Das Bild konnte nicht erstellt werden.'); const png = Buffer.from(b.slice(22), 'base64');
  if (wohin === 'ablage') { await clipboard.write([new ClipboardItem({ 'image/png': new Blob([png], { type: 'image/png' }) })]); return true; }
  const r = await dialog.showSaveDialog(win, { title: 'Bild speichern', defaultPath: path.join(app.getPath('pictures'), String(name).replace(/[\\/:*?"<>|\x00-\x1f]/g, '').trim().slice(0, 80) + '.png'), filters: [{ name: 'Bild', extensions: ['png'] }] }); if (r.canceled) return false; await fsp.writeFile(r.filePath, png); return true; });
const Auto = require('./lib/sicherung')(h, { ordner: D('auto'), spiel, lauf, savPfad });
const Buch = require('./lib/tagebuch')(h, { ordner: D('tagebuch'), lauf, link: id => db.links[id], laeufe: () => db.spiele.flatMap(alleLaeufe) });
// Das Tagebuch gehört zum Lauf und geht mit ihm in den Papierkorb
const buchWeg = async l => { const p = Buch.dir(l); if (fs.existsSync(p)) await shell.trashItem(p).catch(() => fs.rmSync(p, { recursive: true, force: true })); };
const PROTOKOLL = path.join(DIR, 'protokoll.txt');
h('protokoll', l => { if (!Array.isArray(l) || !l.length) return; if (fs.existsSync(PROTOKOLL) && fs.statSync(PROTOKOLL).size > 2e6) { const t = fs.readFileSync(PROTOKOLL, 'utf8'); fs.writeFileSync(PROTOKOLL, t.slice(t.indexOf('\n', t.length - 1e6) + 1)); } fs.appendFileSync(PROTOKOLL, l.slice(0, 1000).map(z => String(z).replace(/[\r\n]+/g, ' ').slice(0, 1000)).join('\n') + '\n'); });
h('protokollZeigen', () => { if (!fs.existsSync(PROTOKOLL)) throw new Error('Es gibt noch kein Protokoll. Spiel zuerst ein bisschen.'); shell.showItemInFolder(PROTOKOLL); });
h('ordner', () => shell.openPath(DIR));
h('vollbild', an => { win.setFullScreen(typeof an === 'boolean' ? an : !win.isFullScreen()); });
h('beenden', () => app.quit());
h('version', () => require('./package.json').version);
// Dieselbe EXE ohne --spiel ist der Launcher. Er sucht beim Start nach Updates.
h('launcher', () => { if (test) throw new Error('Im Testmodus gibt es keine Updates. Schließ ihn dafür.'); app.relaunch({ args: process.argv.slice(1).filter(a => !/^--(spiel|zeichen)=/.test(a)) }); app.quit(); });
h('einst', () => db.einstellungen || {});
h('einstSetzen', e => { if (e && typeof e === 'object') { db.einstellungen = e; sichern(); } });
const Test = require('./lib/testmodus'), testet = !!Test.stand(DIR), online = require('./lib/online')(h, () => win, testet && Test);
// Versteckter Testmodus, siehe lib/testmodus.js. Er läuft als eigenes Programm mit eigenem Datenordner.
const testFenster = () => { const f = new BrowserWindow({ width: 460, height: 860, minWidth: 380, minHeight: 400, backgroundColor: '#071a21', title: 'Testmenü', icon: path.join(__dirname, 'ui', process.platform === 'win32' ? 'icon.ico' : 'icon.png'), webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, spellcheck: false, nodeIntegration: false, backgroundThrottling: false } }); f.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); f.webContents.on('will-navigate', e => e.preventDefault()); f.loadURL('app://modulbox/ui/testmenue.html'); return f; };
const test = testet ? Test.betreiben(h, { dir: DIR, db: () => db, netz: online.netz, fenster: () => win, oeffnen: testFenster, neustart: () => { app.relaunch(); app.exit(0); }, version: require('./package.json').version }) : void Test.anmelden(h, { dir: DIR, db: () => db, spiel, lauf });

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
const MIME = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json', wasm: 'application/wasm', woff2: 'font/woff2', svg: 'image/svg+xml', png: 'image/png' };
const CSP = "default-src 'self'; script-src 'self' blob: 'wasm-unsafe-eval' 'unsafe-eval'; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; media-src 'self' blob: data:; connect-src 'self' blob: data:; font-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'none'";
async function liefern(req) {
  const u = new URL(req.url); let p;
  if (u.host !== 'modulbox') return new Response('', { status: 404 });
  const w = decodeURIComponent(u.pathname);
  if (w.startsWith('/rom/')) { for (const g of db.spiele) { if (`/rom/${g.id}.${g.ext}` === w) p = romPfad(g); for (const l of alleLaeufe(g)) if (l.rand && `/rom/${l.datei}.${g.ext}` === w) p = laufRom(g, l); } if (!p) return new Response('', { status: 404 }); }
  else if (w.startsWith('/bild/')) { const g = db.spiele.find(x => w === `/bild/${x.id}-cover.png` || w === `/bild/${x.id}-icon.png` || alleLaeufe(x).some(l => w === `/bild/${l.datei}-cover.png`)); if (!g) return new Response('', { status: 404 }); p = path.join(D('bilder'), w.slice(6)); }
  else { p = path.join(__dirname, path.normalize(w)); const ok = [path.join(__dirname, 'ui') + path.sep, path.join(__dirname, 'vendor') + path.sep].some(b => p.startsWith(b)); if (!ok) return new Response('', { status: 404 }); }
  let st; try { st = await fsp.stat(p); if (!st.isFile()) throw 0; } catch { return new Response('', { status: 404 }); }
  const headers = { 'content-type': MIME[path.extname(p).slice(1)] || 'application/octet-stream', 'content-length': String(st.size), 'content-security-policy': CSP, 'cross-origin-opener-policy': 'same-origin', 'cross-origin-embedder-policy': 'require-corp', 'cache-control': 'no-store' };
  return new Response(req.method === 'HEAD' ? null : Readable.toWeb(fs.createReadStream(p)), { headers });
}
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(() => {
    session.defaultSession.setSpellCheckerEnabled(false); umziehen(); Ruhm.nachtragen(db, D('backups')); for (const g of db.spiele) iconAnlegen(g); sichern(); protocol.handle('app', liefern); Menu.setApplicationMenu(null); nativeTheme.themeSource = 'dark';
    win = new BrowserWindow({ width: 1280, height: 820, minWidth: 820, minHeight: 560, backgroundColor: '#071a21', title: 'Loop Emulator', icon: path.join(__dirname, 'ui', process.platform === 'win32' ? 'icon.ico' : 'icon.png'), webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, spellcheck: false, nodeIntegration: false, backgroundThrottling: false } });
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('app://modulbox/')) e.preventDefault(); });
    let fertig = false; win.on('close', e => { if (wuerfelt) { e.preventDefault(); return; } if (fertig || !win.webContents.getURL().includes('spielen.html')) return; e.preventDefault(); fertig = true; const zu = () => { if (win && !win.isDestroyed()) win.destroy(); }; ipcMain.once('gesichert', zu); win.webContents.send('schliessen'); setTimeout(zu, 12000); });
    win.on('closed', () => { win = null; test?.ende(); online.ende(); });
    win.loadURL('app://modulbox/ui/' + (test ? 'spielen.html?id=' + test.id : 'index.html')); if (test) win.webContents.once('did-finish-load', () => { test.tafelAuf(); test.los().catch(e => console.error('Testmodus:', e)); });
  });
  app.on('before-quit', () => online.ende()); app.on('window-all-closed', () => app.quit());
}
