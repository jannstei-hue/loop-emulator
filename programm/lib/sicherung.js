'use strict';
// Automatische Sicherungen beim Spielen: genauer Moment (Speicherabbild) samt dem Spielstand von da, gepackt unter Daten/auto. Der normale Spielstand in saves bleibt unberührt.
// Bei Nuzlocke, Soul Link, gesperrten Slots und „Zusammen spielen“ gibt es nur die neueste, sonst ließe sich damit ein Tod zurückdrehen oder die Hälften liefen auseinander.
const fs = require('fs'), fsp = fs.promises, path = require('path'), zlib = require('zlib'), { promisify } = require('util');
const packen = promisify(zlib.gzip), entpacken = promisify(zlib.gunzip);
const JE_LAUF = 10, ALLES = 150e6, NAME = /^([0-9a-f]+)-(\d+)\.([a-z0-9_]+)\.auto$/;
module.exports = (h, { ordner, spiel, lauf, savPfad }) => {
  fs.mkdirSync(ordner, { recursive: true });
  const P = n => path.join(ordner, n), offenPfad = l => P(l.datei + '.offen'), bildVon = p => p.replace(/\.auto$/, '.jpg');
  const alle = () => fs.readdirSync(ordner).map(n => { const m = NAME.exec(n); return m && { datei: m[1], zeit: +m[2], kern: m[3], pfad: P(n) }; }).filter(Boolean).sort((a, b) => b.zeit - a.zeit);
  const von = l => alle().filter(s => s.datei === l.datei), weg = s => { for (const p of [s.pfad, bildVon(s.pfad)]) fs.rmSync(p, { force: true }); };
  const streng = id => { const c = lauf(id).challenge; return !!spiel(id).online.includes(lauf(id)) || !!(c?.aktiv && (c.nuzlocke || c.soullink || c.keineSlots)); };
  const verloren = l => !!l.challenge?.verloren, sichtbar = id => { const l = lauf(id); return verloren(l) ? [] : von(l).slice(0, streng(id) ? 1 : JE_LAUF); };
  function aufraeumen(id) { for (const s of von(lauf(id)).slice(streng(id) ? 1 : JE_LAUF)) weg(s); let n = 0; const neueste = new Set(); // Wird es insgesamt zu viel, gehen die ältesten zuerst, die neueste jedes Spielstands bleibt
    for (const s of alle()) { n += fs.statSync(s.pfad).size; if (!neueste.has(s.datei)) neueste.add(s.datei); else if (n > ALLES) weg(s); } }
  const alleWeg = l => { for (const s of von(l)) weg(s); fs.rmSync(offenPfad(l), { force: true }); };
  // Beim Batteriespeicher von Game Boy und Konsolen schreibt das Spiel ständig, dort sagt die Zeit der Datei nichts. Dann zählt, ob die App zuletzt richtig beendet wurde.
  h('autoListe', id => { const l = lauf(id), p = savPfad(id), sav = fs.existsSync(p) ? Math.round(fs.statSync(p).mtimeMs) : 0, liste = sichtbar(id).map(s => ({ zeit: s.zeit, kern: s.kern, bild: fs.existsSync(bildVon(s.pfad)) ? 'data:image/jpeg;base64,' + fs.readFileSync(bildVon(s.pfad)).toString('base64') : '' }));
    const absturz = fs.existsSync(offenPfad(l)) && !['nds', 'gba'].includes(spiel(id).sys); return { streng: streng(id), liste, sav, offen: fs.existsSync(offenPfad(l)), neuer: !!liste.length && (liste[0].zeit > sav || absturz) }; });
  h('autoOffen', (id, an) => { const p = offenPfad(lauf(id)); if (an) fs.writeFileSync(p, ''); else fs.rmSync(p, { force: true }); });
  h('autoSchreiben', async (id, kern, state, sav, bild) => {
    const l = lauf(id); if (!/^[a-z0-9_]+$/.test(kern) || !state?.length || verloren(l)) return false; const k = Buffer.alloc(4); k.writeUInt32LE(sav?.length || 0);
    const zeit = Date.now(), ziel = P(`${l.datei}-${zeit}.${kern}.auto`), daten = await packen(Buffer.concat([k, Buffer.from(sav || []), Buffer.from(state)]), { level: 1 });
    try { await fsp.writeFile(ziel + '.tmp', daten); } catch (e) { fs.rmSync(ziel + '.tmp', { force: true }); throw e; }
    // Inzwischen kann der Lauf gelöscht, verloren oder neu angefangen sein
    let noch; try { noch = lauf(id) === l && !verloren(l); } catch { noch = false; } if (!noch) { fs.rmSync(ziel + '.tmp', { force: true }); return false; }
    if (typeof bild === 'string' && bild.startsWith('data:image/jpeg;base64,')) fs.writeFileSync(bildVon(ziel), Buffer.from(bild.slice(23), 'base64'));
    fs.renameSync(ziel + '.tmp', ziel); aufraeumen(id); return zeit; });
  h('autoLesen', async (id, zeit) => { const s = sichtbar(id).find(s => s.zeit === zeit); if (!s) throw new Error('Diese Sicherung gibt es nicht mehr.');
    let b; try { b = await entpacken(await fsp.readFile(s.pfad)); } catch { throw new Error('Diese Sicherung ist beschädigt.'); } const n = b.readUInt32LE(0); return { kern: s.kern, sav: n ? b.subarray(4, 4 + n) : null, state: b.subarray(4 + n) }; });
  h('autoWeg', id => alleWeg(lauf(id)));
  for (const n of fs.readdirSync(ordner)) if (n.endsWith('.tmp')) fs.rmSync(P(n), { force: true });
  return { alleWeg };
};
