'use strict';
// Liest die Ortsnamen aus der eigenen ROM, in der Sprache des Spiels. Die Nummer in der Liste ist dieselbe, die jedes Pokémon als Fangort trägt.
// Passt etwas nicht, kommt null zurück und die App schreibt „Ort 12“.
const { Rom } = require('./bilder'), { ZEICHEN4 } = require('../ui/team').Team;
const LAGE = { diamantperl: { gen: 4, archiv: 'msgdata/msg.narc', teil: 382 }, platin: { gen: 4, archiv: 'msgdata/pl_msg.narc', teil: 433 }, schwarzweiss: { gen: 5, archiv: 'a/0/0/2', teil: 0x59 }, schwarzweiss2: { gen: 5, archiv: 'a/0/0/2', teil: 0x6D } };
function texte4(b) { const n = b.readUInt16LE(0), saat = b.readUInt16LE(2), l = []; for (let i = 0; i < n; i++) { let k = Math.imul(saat * 765 & 0xFFFF, i + 1) & 0xFFFF; k = (k | k << 16) >>> 0; const o = (b.readUInt32LE(4 + i * 8) ^ k) >>> 0, len = (b.readUInt32LE(8 + i * 8) ^ k) >>> 0; if (len > 1000 || o + len * 2 > b.length) return null;
    let s = Math.imul(596947, i + 1) & 0xFFFF, t = ''; for (let j = 0; j < len; j++, s = s + 18749 & 0xFFFF) { const c = b.readUInt16LE(o + j * 2) ^ s; if (c === 0xFFFF) break; t += c === 0x1DE ? ' ' : c === 0xE000 || c === 0x25BC || c === 0x25BD ? '\n' : ZEICHEN4[c - 0x121] || '?'; } l.push(t); } return l; }
// Jeder Text ist mit einem eigenen Schlüssel verdreht, der sich aus dem Endzeichen 0xFFFF ergibt. Steht 0xF100 davor, sind die Zeichen zu je 9 Bit gepackt.
function texte5(b) { const n = b.readUInt16LE(2), a = b.readUInt32LE(12), l = []; for (let i = 0; i < n; i++) { const o = a + b.readUInt32LE(a + 4 + i * 8), len = b.readUInt16LE(a + 8 + i * 8); if (!len || len > 1000 || o + len * 2 > b.length) return null;
    let k = b.readUInt16LE(o + (len - 1) * 2) ^ 0xFFFF, z = []; for (let j = len - 1; j >= 0; j--) { z[j] = b.readUInt16LE(o + j * 2) ^ k; k = (k >>> 3 | k << 13) & 0xFFFF; }
    if (z[0] === 0xF100) { const p = []; let v = 0, bits = 0; for (const c of z.slice(1)) { v |= (c & 0x7FFF) << bits; bits += 15; while (bits >= 9) { const x = v & 0x1FF; v >>>= 9; bits -= 9; p.push(x === 0x1FF ? 0xFFFF : x); } } z = p; }
    const e = z.indexOf(0xFFFF); l.push(String.fromCharCode(...(e < 0 ? z : z.slice(0, e)))); } return l; }
const merk = new Map();
function orte(pfad, profil) { const L = LAGE[profil], k = pfad + '|' + profil; if (!L) return null; if (merk.has(k)) return merk.get(k); let rom, l = null;
  try { rom = new Rom(pfad); const b = rom.teil(L.archiv, L.teil); l = b.length > 16 ? (L.gen === 4 ? texte4 : texte5)(b) : null; } catch (e) { console.error('Ortsnamen aus der ROM:', e.message); } finally { try { rom?.zu(); } catch {} }
  const sauber = t => t.length < 40 && !/[\x00-\x1f?\ue000-\uffff]/.test(t); if (l && !(l.length >= 100 && l.length < 400 && l.filter(t => t && sauber(t)).length > l.length * .8)) l = null;
  l = l && l.map(t => sauber(t) ? t.trim() : ''); merk.set(k, l); return l; }
// Namen der Trainerklassen, zum Beispiel „Rowdy“, für den Rückblick. Nur für Diamant und Perl, dort ist die Stelle bekannt.
const klassenMerk = new Map();
function klassen(pfad, profil) { if (profil !== 'diamantperl') return null; if (klassenMerk.has(pfad)) return klassenMerk.get(pfad); let rom, l = null; try { rom = new Rom(pfad); const b = rom.teil(LAGE[profil].archiv, 560); l = b.length > 16 ? texte4(b) : null; } catch (e) { console.error('Trainerklassen aus der ROM:', e.message); } finally { try { rom?.zu(); } catch {} }
  l = l && l.length >= 60 && l.length < 200 ? l.map(t => t.length < 30 && !/[\x00-\x1f?_]/.test(t) ? t.trim() : '') : null; klassenMerk.set(pfad, l); return l; }
module.exports = { orte, klassen, texte4, texte5, LAGE };
