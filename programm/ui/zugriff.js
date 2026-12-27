// Greift im Arbeitsspeicher des DS auf Team, Boxen und das offene Team-Menü des Spiels zu. Ohne DOM, damit es testbar bleibt.
// Auch hier steht keine Adresse fest: Gesucht wird von den Fundstellen aus welt.js, und geschrieben wird nur, wenn alles nachweislich zusammenpasst.
(function (G) {
  const T = G.Team || require('./team.js').Team, RAM = 0x400000, BOX = 136, LEN = { gen4: 236, gen5: 220 }, BOXEN = { gen4: 18, gen5: 24 }, at = p => p & RAM - 1;
  // So sieht ein leerer Platz aus: lauter Nullen, verschlüsselt mit der Startzahl 0
  const leer = n => { const b = new Uint8Array(n); for (const [a, e] of [[8, BOX], [BOX, n]]) { let x = 0; for (let i = a; i < e; i += 2) { x = (Math.imul(x, 0x41C64E6D) + 0x6073) >>> 0; b[i] = x >>> 16 & 255; b[i + 1] = x >>> 24; } } return b; };
  const LEER = { gen4: leer(236), gen5: leer(220) }, istLeer = (b, p) => { for (let i = 0; i < BOX; i++) if (b[p + i] !== LEER.gen5[i]) return false; return true; };
  const mitglieder = (s, p, art) => { const n = s.u32(p + 4); if (s.u32(p) !== 6 || n < 1 || n > 6 || at(p) + 8 + 6 * LEN[art] > RAM) return null; const t = []; for (let i = 0; i < n; i++) { const m = T.lesen(s.b, at(p) + 8 + i * LEN[art], art); if (!m) return null; t.push(m); } return t; };
  // Anfang des Spielstands im Speicher von Generation 4, aus der Spielwelt oder, wenn die nicht zu finden ist, aus sucheStand
  const stand = (s, f) => f.d || s.u32(f.a + 0x0C);
  // Reserve ohne Spielwelt: Das Verzeichnis des Spielstands verrät sich selbst, jeder Eintrag beginnt dort, wo der vorige endet. Zeiger braucht es dafür nicht.
  function sucheStand(s, versatz) { const w = s.w; aussen: for (let i = (versatz + 0x20010) >> 2; i + 40 < w.length; i++) { if (w[i] || w[i + 2] || w[i + 4] !== 1 || w[i + 8] !== 2 || w[i + 12] !== 3 || !w[i + 1]) continue; for (let k = 1; k < 9; k++) if (w[i + k * 4] !== k || w[i + k * 4 + 2] !== w[i + k * 4 - 2] + w[i + k * 4 - 3]) continue aussen; return 0x02000000 + i * 4 - 0x20010 - versatz; } return 0; }
  // Das Team, das das Spiel selbst benutzt und speichert, nicht eine der Kopien im Kampf
  function party(s, f, art) { const l = new Set(), d4 = art === 'gen4' ? stand(s, f) : 0;
    // Diamant, Perl und Platin führen ein Verzeichnis des Spielstands, das Team ist der Eintrag 2
    for (const o of [0x14, 0x214]) { const e = d4 + o + 0x20010 + 2 * 16; if (s.zeiger(d4) && s.u32(e) === 2 && s.u32(e - 16) === 1 && s.u32(e + 16) === 3 && s.u32(e + 8) < 0x20000 && mitglieder(s, d4 + o + s.u32(e + 8), art)) return d4 + o + s.u32(e + 8); }
    if (art === 'gen5') for (let o = 0; o < 0x400; o += 4) { const p = s.u32(f.gd + o); if (s.zeiger(p) && mitglieder(s, p, art)) l.add(p); }
    if (art === 'gen4') { const d = d4; if (s.zeiger(d)) for (let o = 0x14; o < 0x400; o += 4) if (mitglieder(s, d + o, art)) l.add(d + o); }
    return l.size === 1 ? [...l][0] : 0; }
  // Hat der Spieler Pokébälle? Der Beutel ist Eintrag 3 im Verzeichnis des Spielstands, die Bälle liegen hinter Items, Basis-Items, TMs, Briefen, Medizin und Beeren. null: nicht zu erkennen
  function beutel(s, f) { const d = stand(s, f); if (s.zeiger(d)) for (const o of [0x14, 0x214]) { const e = d + o + 0x20010 + 3 * 16; if (s.u32(e) === 3 && s.u32(e - 16) === 2 && s.u32(e + 16) === 4 && s.u32(e + 4) >= 1900 && s.u32(e + 4) <= 2000 && s.u32(e + 8) < 0x20000) return d + o + s.u32(e + 8); } return 0; }
  function baelle(s, f, art) { const b = art === 'gen4' ? beutel(s, f) : 0; if (!b) return null;
      let da = false; for (let i = 0, p = b + (165 + 50 + 100 + 12 + 40 + 64) * 4; i < 15; i++, p += 4) { const x = s.u32(p), nr = x & 65535, n = x >>> 16; if (nr > 16 || n > 999) return null; if (nr && n) da = true; } return da; }
  // Fürs Protokoll: Was liegt dort, wo das Team sein müsste?
  const befund = (s, f, art) => { const l = [], schau = p => { const n = s.u32(p + 4); if (s.u32(p) === 6 && n <= 6) l.push(n + ' Plätze, lesbar: ' + Array.from({ length: n }, (_, i) => at(p) + 8 + (i + 1) * LEN[art] <= RAM && T.lesen(s.b, at(p) + 8 + i * LEN[art], art) ? 'ja' : 'nein').join(' ')); }; if (art === 'gen5') for (let o = 0; o < 0x400; o += 4) { const p = s.u32(f.gd + o); if (s.zeiger(p)) schau(p); } else { const d = stand(s, f); if (s.zeiger(d)) for (let o = 0x14; o < 0x400; o += 4) schau(d + o); } return l.slice(0, 6); };
  // Fürs Protokoll: Welcher Schritt der Menü-Erkennung schlägt fehl? Leer heißt, es ist kein passendes Menü offen
  function menueBefund(s, f, art, p) { if (art === 'gen4') { const app = s.u32(s.u32(f.a) + 4), arg = s.u32(app + 0x18); return s.zeiger(app) && s.u32(app + 0x10) === 2 && s.zeiger(arg) && s.u32(arg) === p ? `Team-Menü, Art ${s.u8(arg + 0x21)}, Karte passt: ${s.u32(arg + 0x1C) === f.a}` : ''; }
    const proc = s.u32(s.u32(f.gs + 8) + 8), arg = s.u32(proc + 0x10); return s.zeiger(proc) && s.zeiger(arg) && s.u32(arg) === p ? `Fenster mit dem Team, Schritt ${s.u32(proc + 8)}, Overlay ${s.u32(proc + 4)}` : ''; }
  // Alle Plätze aller Boxen müssen leer oder gültig sein, sonst gilt die Stelle nicht
  const gueltig = (s, l) => { for (const p of l) if (p + BOX > RAM || !istLeer(s.b, p) && !T.box(s.b, p, 'gen4')) return false; return true; };
  const plaetze = (basis, art) => { const l = []; for (let b = 0; b < BOXEN[art]; b++) for (let i = 0; i < 30; i++) l.push(art === 'gen5' ? at(basis) + b * 0x1000 + i * BOX : at(basis) + (b * 30 + i) * BOX); return l; };
  function boxen(s, f, art, p) {
    if (art === 'gen5') { const l = plaetze(p - 0x18E00 + 0x400, art); return p - 0x18E00 >= 0x02000000 && gueltig(s, l) ? l : null; } // Im Speicher liegt alles wie in der Speicherdatei
    const d = s.u32(f.a + 0x0C), l = []; if (!s.zeiger(d)) return null;
    for (let o = 0x14; o < 0x20600 && at(d) + o + 4 + 540 * BOX <= RAM; o += 4) { if (s.u32(d + o) >= 18) continue; const q = at(d) + o + 4; if (!istLeer(s.b, q) && !T.box(s.b, q, art)) continue; const k = plaetze(q, art); if (gueltig(s, k)) l.push(k); }
    return l.length === 1 ? l[0] : null; }
  // Wie das Spiel selbst: Die hinteren rücken nach, der letzte Platz wird geleert
  function ausTeam(s, p, art, key) { const t = mitglieder(s, p, art), i = t ? t.findIndex(m => m.key === key) : -1; if (i < 0 || t.length < 2) return null; const L = LEN[art], a = at(p) + 8, roh = s.b.slice(a + i * L, a + (i + 1) * L); s.b.copyWithin(a + i * L, a + (i + 1) * L, a + t.length * L); s.b.set(LEER[art], a + (t.length - 1) * L); s.b[at(p) + 4] = t.length - 1; return roh; }
  // Diamant, Perl und Platin speichern die Boxen nur, wenn das Spiel weiß, dass sich etwas geändert hat
  const plaetzeImTeam = (s, f) => { const d = stand(s, f); for (const o of [0x14, 0x214]) { const e = d + o + 0x20010 + 32; if (s.u32(e) === 2 && s.u32(e - 16) === 1 && s.u32(d + o + s.u32(e + 8)) === 6) return s.u32(d + o + s.u32(e + 8) + 4); } return -1; };
  const boxGeaendert = (s, f, art) => { if (art === 'gen4') s.w[at(s.u32(f.a + 0x0C)) + 0x0C >> 2] = 1; };
  function ausBox(s, f, art, platz) { const roh = s.b.slice(platz, platz + BOX); s.b.set(LEER.gen5.subarray(0, BOX), platz); boxGeaendert(s, f, art); return roh; }
  const inTeam = (s, p, art, roh) => { const t = mitglieder(s, p, art); if (!t || t.length > 5 || roh.length !== LEN[art]) return false; s.b.set(roh, at(p) + 8 + t.length * LEN[art]); s.b[at(p) + 4] = t.length + 1; return true; };
  const inBox = (s, f, art, l, roh) => { const p = l?.find(q => istLeer(s.b, q)); if (p === undefined) return false; s.b.set(roh.subarray(0, BOX), p); boxGeaendert(s, f, art); return true; };
  // Ist gerade die Team-Liste des Spiels offen? Liefert, auf welchem Bildschirm und wo die Felder liegen (in DS-Bildpunkten)
  const FELDER = { gen4: [[0, 0], [16, 1], [0, 6], [16, 7], [0, 12], [16, 13]], gen5: [[0, 1], [16, 2], [0, 7], [16, 8], [0, 13], [16, 14]] };
  function menue(s, f, art, p) { if (!p) return null; const felder = () => FELDER[art].map(([x, y]) => ({ x: x * 8, y: y * 8 }));
    if (art === 'gen4') { const app = s.u32(s.u32(f.a) + 4), arg = s.u32(app + 0x18); return s.zeiger(app) && s.u32(app + 0x10) === 2 && s.zeiger(arg) && s.u32(arg) === p && s.u32(arg + 0x1C) === f.a && s.u8(arg + 0x21) === 0 ? { schirm: 'oben', felder: felder() } : null; }
    const proc = s.u32(s.u32(f.gs + 8) + 8), arg = s.u32(proc + 0x10), work = s.u32(proc + 0x14); if (!s.zeiger(proc) || s.u32(proc + 8) !== 2 || !s.zeiger(arg) || s.u32(arg) !== p || !s.zeiger(work)) return null;
    const n = s.u32(p + 4), platte = (q, i) => s.zeiger(q) && s.u8(q + 4) === i && s.u32(q) === (i < n ? p + 8 + i * LEN.gen5 : 0); let da = false; for (let o = 0; o < 0x400 && !da; o += 4) { da = true; for (let i = 0; i < 6 && da; i++) da = platte(s.u32(work + o + i * 4), i); }
    return da ? { schirm: 'unten', felder: felder() } : null; }
  G.Zugriff = { baelle, beutel, sucheStand, plaetzeImTeam, LEN, BOX, LEER, mitglieder, party, boxen, ausTeam, ausBox, inTeam, inBox, menue, menueBefund, befund, istLeer };
})(typeof window === 'undefined' ? module.exports : window);
