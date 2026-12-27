'use strict';
// Liest alles für den Pokédex aus der eigenen ROM: Namen, Typen, Werte, Entwicklungen, Attacken und Beschreibungen in der Sprache des Spiels.
// In der App selbst liegen keine Daten. Bilder kommen aus bilder.js. Fehlt ein Teil, bleibt er leer und die Seite lässt ihn weg.
const { Rom } = require('./bilder'), { texte4, texte5 } = require('./orte');
const DP = { gen: 4, evo: 'poketool/personal/evo.narc', lernt: 'poketool/personal/wotbl.narc', atk: 'poketool/waza/waza_tbl.narc', text: 'msgdata/msg.narc', mass: ['application/zukanlist/zkn_data/zukan_data.narc'], mon: 362, item: 344, zug: 588, zugText: 587, kann: 552 };
// Nummern der Bälle unter den Items. Den Parkball gibt es nur im Park, dort klappt jeder Wurf.
const BAELLE = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16], NUR = { hgss: [492, 493, 494, 495, 496, 497, 498, 499], schwarzweiss: [576], schwarzweiss2: [576] };
const SW = { gen: 5, werte: ['a/0/1/6'], evo: 'a/0/1/9', lernt: 'a/0/1/8', atk: 'a/0/2/1', text: 'a/0/0/2', mon: 70, item: 54, zug: 203, zugText: 202, kann: 182 };
const LAGE = { diamantperl: { ...DP, werte: ['poketool/personal/personal.narc', 'poketool/personal_pearl/personal.narc'] },
  platin: { ...DP, werte: ['poketool/personal/pl_personal.narc'], atk: 'poketool/waza/pl_waza_tbl.narc', text: 'msgdata/pl_msg.narc', mon: 412, item: 392, zug: 647, zugText: 646, kann: 610 },
  hgss: { gen: 4, werte: ['a/0/0/2'], evo: 'a/0/3/4', lernt: 'a/0/3/3', atk: 'a/0/1/1', text: 'a/0/2/7', mon: 237, item: 222, zug: 750, zugText: 749, kann: 720 },
  schwarzweiss: SW, schwarzweiss2: { ...SW, mon: 90, item: 64, zug: 403, zugText: 402, kann: 374 } };
// Typen der App: Normal, Kampf, Flug, Gift, Boden, Gestein, Käfer, Geist, Stahl, Feuer, Wasser, Pflanze, Elektro, Psycho, Eis, Drache, Unlicht. Generation 4 hat an Stelle 9 noch „???“.
const typ = (gen, t) => gen === 5 ? (t < 17 ? t : -1) : t < 9 ? t : t > 9 && t < 18 ? t - 1 : -1;
// Arten der Entwicklung. Generation 5 hat an Stelle 7 den Tausch gegen ein bestimmtes Pokémon dazwischen.
const ARTEN = ['', 'freund', 'tag', 'nacht', 'level', 'tausch', 'tauschItem', 'item', 'angriff', 'gleich', 'abwehr', 'zufall', 'zufall', 'level', 'extra', 'schoen', 'itemM', 'itemW', 'itemTag', 'itemNacht', 'zug', 'team', 'levelM', 'levelW', 'magnet', 'moos', 'eis'];
const art = (gen, n) => gen === 4 ? ARTEN[n] : n === 7 ? 'tauschMon' : ARTEN[n > 7 ? n - 1 : n];

// ---- Texte
const sauber = t => t.replace(/[\n\r\ufffe]+/g, ' ').replace(/ {2,}/g, ' ').trim(), heil = t => !!t && !/[\x00-\x1f\ue000-\uffff]/.test(t);
class Texte {
  constructor(rom, L) { this.rom = rom; this.L = L; }
  datei(i) { try { const b = this.rom.teil(this.L.text, i); return b.length > 16 ? (this.L.gen === 4 ? texte4 : texte5)(b)?.map(sauber) || null : null; } catch { return null; } }
  // Nur die Zahl der Texte, ohne die Datei zu entschlüsseln
  zahl(i) { const n = this.rom.narc(this.L.text), a = n.fat.readUInt32LE(i * 8), k = n.fat.readUInt32LE(i * 8 + 4) - a > 16 ? this.rom.lies(n.daten + a, 4) : null; return k ? k.readUInt16LE(this.L.gen === 4 ? 0 : 2) : 0; }
  mitZahl(von, bis) { return Array.from({ length: this.rom.narc(this.L.text).zahl }, (_, i) => i).filter(i => { const z = this.zahl(i); return z >= von && z <= bis; }); }
  // Zwei Namen sind in allen Sprachen Europas gleich, daran ist die Liste sicher zu erkennen, auch wenn sie woanders liegt
  namen(max) { const gut = l => l && l.length > max && /^pikachu$/i.test(l[25]) && /^mew$/i.test(l[151]) ? l : null; const da = gut(this.datei(this.L.mon)); if (da) return da; for (const i of this.mitZahl(max + 1, max + 120)) { const l = gut(this.datei(i)); if (l) return l; } return null; }
  liste(i, von, bis) { const l = this.datei(i); return l && l.length >= von && l.length <= bis && l.filter(heil).length > l.length * .7 ? l : null; }
  // Die Spiele enthalten Pokédex-Texte in mehreren Sprachen. Richtig ist die, deren Wörter auch in den Beschreibungen der Attacken vorkommen.
  dex(max, zuege) { const w = t => t.toLowerCase().match(/\p{L}{2,}/gu) || [], wort = new Set((this.datei(this.L.zugText) || []).flatMap(w)); const r = { text: null, m: null, kg: null }; let hoch = .25;
    const mass = (l, einheit, a, b) => { const z = l.map(t => { const m = new RegExp(`^\\D*(\\d+)[.,](\\d)\\D*${einheit}\\D*$`).exec(t); return m ? +`${m[1]}.${m[2]}` : null; }); return z[1] === a && z[25] === b ? z : null; };
    for (const i of this.mitZahl(max + 1, max + 120)) { const l = this.datei(i); if (!l) continue; const p = l.slice(1, max + 1), lang = p.reduce((s, t) => s + t.length, 0) / max;
      if (lang < 14 && this.L.gen === 4) { r.m ||= mass(l, 'm', .7, .4); r.kg ||= mass(l, 'kg', 6.9, 6); }
      if (lang < 40 || !wort.size) continue; const alle = p.flatMap(w), q = alle.filter(x => wort.has(x)).length / (alle.length || 1); if (q > hoch) { hoch = q; r.text = l; } }
    return r; }
}

// Größe in Dezimetern und Gewicht in hundert Gramm als Zahlen, geprüft an zwei bekannten Pokémon
function masse(rom, ort) { const l = i => { const b = rom.teil(ort, i); return Array.from({ length: b.length >> 2 }, (_, k) => b.readUInt32LE(k * 4)); }, m = l(0), kg = l(1); return m[1] === 7 && m[25] === 4 && kg[1] === 69 && kg[25] === 60 && kg.length > 493 ? { m, kg } : null; }

function lies(pfad, profil) {
  const L = LAGE[profil]; if (!L) return null; const rom = new Rom(pfad);
  try {
    const { gen } = L, max = gen === 4 ? 493 : 649, perl = rom.lies(0x0C, 3).toString('latin1') === 'APA', ort = perl && L.werte[1] || L.werte[0], T = new Texte(rom, L);
    if (rom.narc(ort).zahl <= max || rom.narc(L.evo).zahl <= max) return null;
    const gesagt = new Set(), versuch = f => { try { return f(); } catch (e) { if (!gesagt.has(e.message)) console.error('Pokédex:', e.message); gesagt.add(e.message); return null; } };
    const namen = versuch(() => T.namen(max)), zug = versuch(() => T.liste(L.zug, 400, 700)), item = versuch(() => T.liste(L.item, 400, 900)), kann = versuch(() => T.liste(L.kann, 100, 200)), dex = versuch(() => T.dex(max)) || {}, mass = L.mass && versuch(() => masse(rom, L.mass[0]));
    const name = (l, i) => l && heil(l[i]) ? l[i] : '', mons = [null];
    for (let nr = 1; nr <= max; nr++) {
      const b = rom.teil(ort, nr); if (b.length < 0x2C) { mons.push(null); continue; } const g5 = gen === 5, t = [...new Set([typ(gen, b[6]), typ(gen, b[7])])].filter(x => x >= 0);
      const m = { nr, name: name(namen, nr) || 'Nr. ' + nr, typen: t, werte: [b[0], b[1], b[2], b[4], b[5], b[3]], fang: b[8], frau: b[g5 ? 0x12 : 0x10], ei: b[g5 ? 0x13 : 0x11], kann: [...new Set(g5 ? [b[0x18], b[0x19], b[0x1A]] : [b[0x16], b[0x17]])].filter(Boolean).map(i => ({ name: name(kann, i), versteckt: g5 && i === b[0x1A] && i !== b[0x18] && i !== b[0x19] })).filter(k => k.name),
        m: g5 ? b.readUInt16LE(0x24) / 100 : mass ? mass.m[nr] / 10 : dex.m?.[nr] || null, kg: g5 ? b.readUInt16LE(0x26) / 10 : mass ? mass.kg[nr] / 10 : dex.kg?.[nr] || null, text: name(dex.text, nr), wird: [], zuege: [] };
      const e = rom.teil(L.evo, nr); for (let i = 0; i + 6 <= e.length && i < 42; i += 6) { const a = art(gen, e.readUInt16LE(i)), x = e.readUInt16LE(i + 2), nach = e.readUInt16LE(i + 4); if (!a || nach < 1 || nach > max) continue;
        m.wird.push({ nach, art: a, wert: x, name: /item/i.test(a) ? name(item, x) : a === 'zug' ? name(zug, x) : a === 'team' ? name(namen, x) : '' }); }
      versuch(() => { const z = rom.teil(L.lernt, nr); for (let i = 0; i + (g5 ? 4 : 2) <= z.length; i += g5 ? 4 : 2) { const v = z.readUInt16LE(i); if (v === 0xFFFF) break; const n = g5 ? v : v & 511, lv = g5 ? z.readUInt16LE(i + 2) : v >> 9; if (n) m.zuege.push([lv, n]); } });
      mons.push(m);
    }
    // Zu jeder Attacke, die jemand lernt: Name, Typ, Art (0 physisch, 1 speziell, 2 Status), Stärke, Genauigkeit, AP
    const zuege = {}; for (const n of new Set(mons.flatMap(m => m ? m.zuege.map(z => z[1]) : []))) { const b = versuch(() => rom.teil(L.atk, n)); if (!b || b.length < 8) { zuege[n] = { name: name(zug, n) || 'Attacke ' + n }; continue; }
      const [t, a, k, g, p] = gen === 5 ? [b[0], (b[2] + 2) % 3, b[3], b[4], b[5]] : [b[4], b[2], b[3], b[5], b[6]]; zuege[n] = { name: name(zug, n) || 'Attacke ' + n, typ: typ(gen, t), art: a, kraft: k, genau: g > 100 ? 0 : g, ap: p }; }
    const baelle = Object.fromEntries([...BAELLE, ...NUR[profil] || []].map(i => [i, name(item, i)]));
    return { gen, max, hgss: profil === 'hgss', namen: !!namen, mons, zuege, baelle };
  } finally { rom.zu(); }
}
const merk = new Map(); // die letzten ROMs, einmal lesen reicht
function pokedex(pfad, profil) { const k = pfad + '|' + profil; if (!merk.has(k)) { let r = null; try { r = lies(pfad, profil); } catch (e) { console.error('Pokédex aus der ROM:', e.message); } if (merk.size > 3) merk.delete(merk.keys().next().value); merk.set(k, r); } return merk.get(k); }
module.exports = { pokedex, LAGE };
