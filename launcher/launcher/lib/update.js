'use strict';
// Holt neue Versionen. neueste.json nennt Version, Commit und die Prüfsumme jeder Datei. Geladen wird nur,
// was sich geändert hat, der Rest kommt aus einer schon vorhandenen Version. Erst wenn alles stimmt, zählt die Version als installiert.
const fs = require('fs'), fsp = fs.promises, path = require('path'), crypto = require('crypto');
const { umbenennen, ort, istVersion, vergleich, installiert } = require('./orte');
const FORMAT = 1, SPERRE = /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i;
const pfadOk = p => p.length < 200 && p.split('/').every(t => /^[\w.+@ -]+$/.test(t) && !/^\.+$/.test(t) && !/[. ]$/.test(t) && !SPERRE.test(t));
const pruef = b => crypto.createHash('sha256').update(b).digest('hex');
const basisVon = q => process.env.LOOP_QUELLE || (/^[\w-]+\/[\w.-]+$/.test(q?.repo || '') ? 'https://raw.githubusercontent.com/' + q.repo : null);

async function hole(url, max, signal, frist = 20000) {
  // Die Frist gilt für Stillstand, nicht für die ganze Datei, damit langsames Internet reicht
  const a = new AbortController(), ab = () => a.abort(); signal?.addEventListener('abort', ab); if (signal?.aborted) ab(); let t = setTimeout(ab, frist);
  try {
    const r = await fetch(url, { signal: a.signal, cache: 'no-store', redirect: 'error' }); if (!r.ok) throw Object.assign(new Error('Antwort ' + r.status), { status: r.status });
    const teile = []; let n = 0; for await (const c of r.body) { clearTimeout(t); t = setTimeout(ab, frist); n += c.length; if (n > max) throw new Error('Datei ist größer als angekündigt'); teile.push(c); } return Buffer.concat(teile);
  } finally { clearTimeout(t); signal?.removeEventListener('abort', ab); }
}
function pruefeListe(m) {
  if (!m || !istVersion(m.version) || !/^[0-9a-f]{40}$/.test(m.commit || '') || typeof m.dateien !== 'object' || !m.dateien || !m.dateien['main.js']) throw new Error('Die Update-Liste ist unvollständig.');
  const klein = new Set(); for (const [p, d] of Object.entries(m.dateien)) { if (!pfadOk(p) || p === 'version.json' || klein.has(p.toLowerCase()) || !/^[0-9a-f]{64}$/.test(d?.h || '') || !Number.isSafeInteger(d.g) || d.g < 0 || d.g > 1e8) throw new Error('Die Update-Liste enthält einen ungültigen Eintrag.'); klein.add(p.toLowerCase()); }
  m.neu = Array.isArray(m.neu) ? m.neu.filter(x => typeof x === 'string').slice(0, 20).map(x => x.slice(0, 300)) : []; m.datum = String(m.datum || '').slice(0, 20); return m;
}
// Ergebnis: { stand: 'aus' | 'aktuell' | 'neu' | 'launcher', liste }
async function suche(q, signal) {
  const b = basisVon(q); if (!b) return { stand: 'aus' };
  const roh = JSON.parse((await hole(`${b}/${encodeURIComponent(q.zweig || 'main')}/neueste.json?t=${Date.now()}`, 5e6, signal, 8000)).toString('utf8'));
  if (roh?.format > FORMAT) return { stand: 'launcher' };
  const liste = pruefeListe(roh), da = installiert()[0]; return { stand: da && vergleich(da.version, liste.version) >= 0 ? 'aktuell' : 'neu', liste };
}
async function lade(q, m, signal, fortschritt = () => {}) {
  const b = basisVon(q), V = ort('versionen'), ziel = path.join(V, m.version), bau = path.join(V, '.neu-' + m.version);
  for (const n of fs.readdirSync(V)) if (n.startsWith('.neu-') && n !== '.neu-' + m.version) fs.rmSync(path.join(V, n), { recursive: true, force: true });
  fs.mkdirSync(bau, { recursive: true });
  const vorhanden = new Map(); for (const v of installiert()) for (const [p, d] of Object.entries(v.dateien)) { if (!vorhanden.has(d.h)) vorhanden.set(d.h, []); vorhanden.get(d.h).push(path.join(v.ordner, ...p.split('/'))); }
  const stimmt = async (p, d) => { try { return (await fsp.stat(p)).size === d.g && pruef(await fsp.readFile(p)) === d.h; } catch { return false; } };
  const fehlt = [];
  for (const [p, d] of Object.entries(m.dateien)) {
    if (signal?.aborted) throw new Error('Abgebrochen'); const z = path.join(bau, ...p.split('/')); if (await stimmt(z, d)) continue; // schon beim letzten Versuch geladen
    await fsp.rm(z, { force: true }); await fsp.mkdir(path.dirname(z), { recursive: true }); let ok = false;
    for (const alt of vorhanden.get(d.h) || []) if (await stimmt(alt, d)) { try { await fsp.link(alt, z); } catch { await fsp.copyFile(alt, z); } ok = true; break; }
    if (!ok) fehlt.push([p, d, z]);
  }
  const ges = fehlt.reduce((s, [, d]) => s + d.g, 0); let geladen = 0; fortschritt(0, ges);
  const stopp = new AbortController(), ab = () => stopp.abort(); signal?.addEventListener('abort', ab); if (signal?.aborted) ab();
  const arbeiter = async () => { for (let x; (x = fehlt.shift());) { const [p, d, z] = x; let r;
    for (let i = 0; ; i++) { try { r = await hole(`${b}/${m.commit}/programm/${p.split('/').map(encodeURIComponent).join('/')}`, d.g, stopp.signal); if (r.length !== d.g || pruef(r) !== d.h) throw new Error(`${p} kam beschädigt an.`); break; } catch (e) { if (i >= 3 || stopp.signal.aborted) throw e; await new Promise(w => setTimeout(w, 600 * 3 ** i)); } }
    await fsp.writeFile(z + '.teil', r); await umbenennen(z + '.teil', z); geladen += d.g; fortschritt(geladen, ges); } };
  try { await Promise.all(Array.from({ length: 6 }, () => arbeiter().catch(e => { stopp.abort(); throw e; }))); } finally { signal?.removeEventListener('abort', ab); }
  fs.writeFileSync(path.join(bau, 'version.json'), JSON.stringify({ version: m.version, datum: m.datum, neu: m.neu, dateien: m.dateien }));
  fs.rmSync(ziel, { recursive: true, force: true }); await umbenennen(bau, ziel); return m.version;
}
// Behält die neueste Version und die davor
function aufraeumen() { const V = ort('versionen'); for (const v of installiert().slice(2)) if (path.dirname(v.ordner) === V) try { fs.rmSync(v.ordner, { recursive: true, force: true }); } catch {} }
module.exports = { suche, lade, aufraeumen, basisVon, pruefeListe };
