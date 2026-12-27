'use strict';
// Tagebuch eines Laufs auf der Platte: ein Ordner je Lauf mit buch.json und den kleinen Bildern. Was darin steht, entscheidet ui/tagebuch.js.
// eigen: die eigenen Einträge, fortlaufend nummeriert (nr). fremd: die Bücher der Freunde nach ihrer Kennung. still: was die App schon kennt, ohne dass es im Buch steht.
// bild: 1 heißt, der Besitzer hat eins, 2 heißt, es liegt hier.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const MAX = 2000, BILDER = 200, BUECHER = 8, GROSS = 60000, istK = k => typeof k === 'string' && /^[0-9a-f]{16}$/.test(k), istNr = n => Number.isSafeInteger(n) && n > 0 && n < 1e9;
const leer = () => ({ k: crypto.randomBytes(8).toString('hex'), eigen: [], fremd: {}, still: [], n: 0 });
function bildDaten(b) { if (typeof b !== 'string' || !b || b.length > GROSS || !/^[A-Za-z0-9+/]+={0,2}$/.test(b)) return null; const d = Buffer.from(b, 'base64'); return d.length > 16 && d.toString('latin1', 0, 4) === 'RIFF' && d.toString('latin1', 8, 12) === 'WEBP' ? d : null; }

module.exports = (h, { ordner, lauf, link, laeufe }) => {
  const dir = l => path.join(ordner, l.datei), datei = l => path.join(dir(l), 'buch.json'), bild = (l, B, k, nr) => path.join(dir(l), `${k === B.k ? '' : k + '-'}${nr}.webp`);
  function lies(l) { const p = datei(l); if (!fs.existsSync(p)) return null; try { const B = JSON.parse(fs.readFileSync(p, 'utf8')); if (istK(B.k) && Array.isArray(B.eigen) && B.fremd && Array.isArray(B.still)) return B; } catch (e) { console.error('Tagebuch nicht lesbar:', e.message); } fs.renameSync(p, p + '.defekt-' + Date.now()); return null; }
  function schreib(l, B) { const p = datei(l); fs.mkdirSync(dir(l), { recursive: true }); fs.writeFileSync(p + '.tmp', JSON.stringify(B)); fs.renameSync(p + '.tmp', p); }
  // Hält Einträge und Bilder in Grenzen. Zuerst gehen die ältesten Bilder von Fängen, Tode und Orden behalten ihre am längsten.
  function kuerzen(l, B, k, L) { const weg = e => { if (e.bild === 2) fs.rmSync(bild(l, B, k, e.nr), { force: true }); delete e.bild; }, mit = L.filter(e => e.bild === 2); if (mit.length > BILDER) for (const e of [...mit.filter(e => e.art === 'fang'), ...mit.filter(e => e.art !== 'fang')].slice(0, mit.length - BILDER)) weg(e);
    for (const e of L.splice(0, Math.max(0, L.length - MAX))) { weg(e); if (k === B.k && e.s) B.still.push(...e.s); } }
  h('buchLesen', id => { const l = lauf(id), B = lies(l); if (!B) return null; const hier = {};
    // Spielt der Partner am selben PC, liegt sein Buch schon hier
    if (l.link) for (const x of laeufe()) if (x !== l && x.link === l.link) { const b = lies(x); if (b && b.k !== B.k) hier[b.k] = { name: link(l.link)?.spieler[x.seite]?.name || 'Partner', l: b.eigen, hier: true }; }
    return { ...B, fremd: { ...B.fremd, ...hier } }; });
  // l: Liste mit [Eintrag, Bild oder leer], still: weitere Merkmale, die schon bekannt sind. Das Buch entsteht mit dem ersten Aufruf.
  h('buchNeu', (id, neu, still = []) => { const l = lauf(id), B = lies(l) || leer(), da = []; for (const [e, b] of neu) { const d = bildDaten(b), x = { ...e, nr: ++B.n }; delete x.bild; if (d) { fs.mkdirSync(dir(l), { recursive: true }); fs.writeFileSync(bild(l, B, B.k, x.nr), d); x.bild = 2; } B.eigen.push(x); da.push(x); }
    B.still = [...new Set([...B.still, ...still])]; kuerzen(l, B, B.k, B.eigen); schreib(l, B); return { k: B.k, neu: da }; });
  h('buchFremd', (id, k, name, neu) => { const l = lauf(id), B = lies(l); if (!B || !istK(k) || k === B.k || !Array.isArray(neu)) return null; if (!B.fremd[k] && Object.keys(B.fremd).length >= BUECHER) return null;
    const F = B.fremd[k] ||= { name: '', l: [] }; F.name = String(name).slice(0, 30); let hoch = F.l.at(-1)?.nr || 0; for (const e of neu) if (istNr(e?.nr) && e.nr > hoch) { hoch = e.nr; F.l.push({ ...e, bild: e.bild ? 1 : undefined }); } kuerzen(l, B, k, F.l); schreib(l, B); return F; });
  h('buchBildFremd', (id, k, nr, b) => { const l = lauf(id), B = lies(l), F = istK(k) && B?.fremd[k], e = F && F.l.find(e => e.nr === nr); if (!e || e.bild === 2) return null; const d = bildDaten(b); if (d) { fs.writeFileSync(bild(l, B, k, e.nr), d); e.bild = 2; } else delete e.bild; kuerzen(l, B, k, F.l); schreib(l, B); return F; });
  h('buchBild', (id, k, nr) => { if (!istK(k) || !istNr(nr)) return ''; let l = lauf(id), B = lies(l); if (!B) return ''; if (k !== B.k && !B.fremd[k] && l.link) for (const x of laeufe()) { const b = x.link === l.link && x !== l && lies(x); if (b && b.k === k) { l = x; B = b; break; } } const p = bild(l, B, k, nr); return fs.existsSync(p) ? fs.readFileSync(p).toString('base64') : ''; });
  // Eine Kopie eines Laufs bekommt ihr eigenes Buch mit neuer Kennung, sonst hielten die Freunde beide für dasselbe
  function kopieren(l, neu) { const B = lies(l); if (!B) return; fs.cpSync(dir(l), dir(neu), { recursive: true }); schreib(neu, { ...B, k: leer().k }); }
  return { dir, kopieren };
};
