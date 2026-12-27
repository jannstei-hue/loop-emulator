// Attacken-Hilfe: zeigt im Attackenmenü von Diamant/Perl und Platin an jeder Attacke, wie gut sie gegen den Gegner wirkt.
// Alles stammt aus dem laufenden Kampf: Typen der Attacken und Pokémon, Fähigkeiten und die Tabelle der Stärken und Schwächen. So stimmt es auch, wenn der Randomizer sie geändert hat.
// Die Stellen im Speicher (BattleSystem, BattleContext, BattleSubscreen) sind in Diamant/Perl und Platin gleich, nur das Menü unten liegt anders.
(function (G) {
  const RAM = 0x400000, at = p => p & RAM - 1;
  const O = { typ: 0x2C, kampf: 0x30, zahl: 0x44, feld: 0x180, attacken: 0x3DE, mons: 0x2D40 }, LEN = 0xC0, MENUE = { diamantperl: { nr: 0x69F, faehrt: 0x6A2, daten: 0x18 }, platin: { nr: 0x66B, faehrt: 0x66E, daten: 0x1C } }, ATTACKEN = 11;
  const T = { normal: 0, kampf: 1, flug: 2, gift: 3, boden: 4, gestein: 5, geist: 7, frage: 9, feuer: 10, wasser: 11, elektro: 13, eis: 15, unlicht: 17 };
  const F = { voltabsorber: 10, h2oabsorber: 11, feuerfaenger: 18, wunderwache: 25, schwebe: 26, laermschutz: 43, starthilfe: 78, trockenheit: 87, regulierung: 96, ueberbrueckung: 104, rauflust: 113 };
  const LAERM = new Set([45, 46, 47, 48, 103, 173, 253, 304, 319, 320, 405, 448]), OHNE_TYP = new Set([117, 165, 248, 353, 363, 449]); // Geduld, Verzweifler, Seher und Kismetwunsch wirken auf alle gleich. Bei Beerenkräfte und Urteilskraft entscheidet das Item.
  const FEST = new Set([12, 32, 49, 68, 69, 82, 90, 101, 149, 162, 243, 283, 329, 368]), KRAFTRESERVE = 237, METEOROLOGE = 311, EISENKUGEL = 278; // FEST: Schaden hängt nicht vom Typ ab, wirkungslos können sie trotzdem sein

  // Der laufende Kampf, null wenn er noch aufgebaut wird. p ist die Stelle aus Welt.kampf
  function system(s, f, p) { const app = s.u32(s.u32(f.a) + 4), y = s.u32(app + 0x1C), c = s.u32(y + O.kampf), n = s.u32(y + O.zahl); return p && s.zeiger(app) && s.zeiger(y) && s.zeiger(c) && at(c) + 0x3200 < RAM && (n === 2 || n === 4) && s.u32(y + O.typ) === s.u32(p) ? { y, c, n } : null; }
  function name(s, a) { const Z = (G.Team || require('./team.js').Team).ZEICHEN4; let t = ''; for (let i = 0; i < 11; i++) { const c = s.u16(a + i * 2); if (c === 0xFFFF || !c) break; t += Z[c - 0x121] || '?'; } return t; }
  function kaempfer(s, k, i) { const a = k.c + O.mons + i * LEN, m = { platz: i, eigen: !(i & 1), art: s.u16(a), lv: s.u8(a + 0x34), hp: s.u32(a + 0x4C), max: s.u32(a + 0x50), pv: s.u32(a + 0x68), typen: [s.u8(a + 0x24), s.u8(a + 0x25)], faehigkeit: s.u8(a + 0x27), item: s.u16(a + 0x78), attacken: [0, 1, 2, 3].map(j => s.u16(a + 0xC + j * 2)), werte: s.u32(a + 0x14), fluechtig: s.u32(a + 0x70), effekte: s.u32(a + 0x80), magnet: s.u32(a + 0x8C) >>> 13 & 7 };
    if (!m.art || m.art > 493 || !m.lv || m.lv > 100 || !m.max || m.max > 999 || m.hp > m.max || m.typen.some(t => t > 17) || m.attacken.some(t => t > 467)) return null; m.name = name(s, a + 0x36) || '#' + m.art; return m; }
  // Wer steht gerade auf dem Feld? [{ platz, eigen, pv, art, name, lv, hp, max, ... }], Plätze 0 und 2 sind die eigene Seite, 1 und 3 die Gegner. Besiegte bleiben mit hp 0 stehen, bis das nächste kommt.
  function aktive(s, f, p) { const k = system(s, f, p); return k ? Array.from({ length: k.n }, (_, i) => kaempfer(s, k, i)).filter(Boolean) : null; }

  // ---- Stärken und Schwächen: Dreiergruppen Angriff, Verteidigung, Wirkung (0, 5, 20). FE trennt die Immunität der Geister ab, FF beendet die Liste.
  function tafel(s) { const b = s.b, gut = i => i >= 0 && b[i] < 18 && b[i + 1] < 18 && (b[i + 2] === 0 || b[i + 2] === 5 || b[i + 2] === 10 || b[i + 2] === 20); let i = -1;
    while ((i = b.indexOf(0xFE, i + 1)) !== -1) { if (b[i + 1] !== 0xFE || b[i + 2]) continue; let a = i, e = i + 3; const paare = new Set(), neu = q => { const k = b[q] * 18 + b[q + 1]; return !paare.has(k) && !!paare.add(k); }; while (i - a < 400 && gut(a - 3) && neu(a - 3)) a -= 3; // kein Paar steht zweimal da
      while (e - i < 400 && gut(e)) e += 3; if (b[e] !== 0xFF || b[e + 1] !== 0xFF || (i - a) / 3 < 40) continue;
      const l = []; for (let q = a; q < e; q += 3) if (q !== i) l.push([b[q], b[q + 1], b[q + 2] / 10, q > i]); return l; } return null; }

  const faehig = (m, feld) => m.effekte & 1 << 21 || m.faehigkeit === F.schwebe && (feld & 0x7000 || m.effekte & 1 << 10) ? 0 : m.faehigkeit;
  function typ(nr, grund, ich, feld, wetter) { if (faehig(ich, feld) === F.regulierung) return T.normal;
    if (nr === KRAFTRESERVE) { let v = 0; for (let i = 0; i < 6; i++) v |= (ich.werte >>> i * 5 & 1) << i; v = Math.floor(v * 15 / 63) + 1; return v >= T.frage ? v + 1 : v; }
    if (nr === METEOROLOGE && wetter) return feld & 0x3 ? T.wasser : feld & 0xC ? T.gestein : feld & 0x30 ? T.feuer : feld & 0xC0 ? T.eis : grund; return grund; }
  // Wirkung einer Attacke auf ein Ziel als Faktor: 0, 0.25, 0.5, 1, 2, 4. null heißt, dass sich nichts Sinnvolles sagen lässt
  // atk: { nr, klasse, kraft, typ }, Klasse 2 sind Attacken ohne Schaden
  function wirkung(l, atk, ich, ziel, feld = 0, wetter = true) { const nr = atk.nr; if (!nr || atk.klasse > 1 || !atk.kraft || atk.typ > 17 || OHNE_TYP.has(nr)) return null; const t = typ(nr, atk.typ, ich, feld, wetter), a = faehig(ich, feld), z = a === F.ueberbrueckung ? 0 : faehig(ziel, feld), schwer = ziel.item === EISENKUGEL || ziel.effekte & 1 << 10, unten = schwer || feld & 0x7000;
    if (t === T.boden && ziel.item !== EISENKUGEL && (z === F.schwebe || ziel.magnet && !(ziel.effekte & 1 << 10) && !(feld & 0x7000))) return 0;
    if (t === T.elektro && (z === F.voltabsorber || z === F.starthilfe) || t === T.wasser && (z === F.h2oabsorber || z === F.trockenheit) || t === T.feuer && z === F.feuerfaenger || z === F.laermschutz && LAERM.has(nr)) return 0;
    let v = 1; for (const [an, ab, w, geist] of l) { if (an !== t || ab !== ziel.typen[0] && ab !== ziel.typen[1]) continue; if (geist && (ziel.fluechtig & 1 << 29 || a === F.rauflust)) continue; if (!w && (ab === T.flug && unten || ab === T.unlicht && ziel.effekte & 1 << 22)) continue; v *= w; }
    if (z === F.wunderwache && v <= 1) return 0; return FEST.has(nr) && v ? 1 : v; }

  // Ist gerade das Attackenmenü offen? Liefert das eigene Pokémon, sonst null
  function menue(s, k, welt) { const M = MENUE[welt]; if (!M) return null; let u = 0; for (const o of [0x19C, 0x194, 0x198, 0x1A0, 0x1A4, 0x1A8]) { const p = s.u32(k.y + o); if (s.zeiger(p) && s.u32(p) === k.y) { u = p; break; } } if (!u || s.u8(u + M.nr) !== ATTACKEN || s.u8(u + M.faehrt) === 1) return null;
    const seite = s.u8(u + M.daten + 0x10), ich = seite < 5 && !(seite & 1) ? kaempfer(s, k, seite === 4 ? 2 : 0) : null; return ich && ich.attacken.every((a, i) => a === s.u16(u + M.daten + i * 2)) ? ich : null; }
  // Je Attacke eine Liste der Ziele: [[{ platz, wert }, ...], ...], null solange kein Attackenmenü offen ist. l ist die Tafel aus tafel()
  function hilfe(s, f, p, welt, l) { const k = system(s, f, p), ich = k && menue(s, k, welt); if (!ich) return null; const alle = [0, 1, 2, 3].slice(0, k.n).map(i => kaempfer(s, k, i)), feld = s.u32(k.c + O.feld), wetter = !alle.some(m => m?.hp && [13, 76].includes(faehig(m, feld))), ziele = alle.filter(m => m && !m.eigen && m.hp); // 13 und 76: Wolke Sieben und Klimaschutz
    return ich.attacken.map(nr => { const a = k.c + O.attacken + nr * 16, atk = { nr, klasse: s.u8(a + 2), kraft: s.u8(a + 3), typ: s.u8(a + 4) }; return ziele.map(z => ({ platz: z.platz, wert: wirkung(l, atk, ich, z, feld, wetter) })).filter(x => x.wert !== null); }); }
  const text = w => w === 0 ? 'wirkungslos' : w > 2 ? 'sehr effektiv ×4' : w > 1 ? 'sehr effektiv' : w === 1 ? 'normal' : w < .5 ? 'wenig effektiv ×¼' : 'wenig effektiv', farbe = w => w === 0 ? '#b9bdcc' : w > 1 ? '#6be38a' : w === 1 ? '#ffffff' : '#ffb35c';
  G.Attacken = { aktive, system, tafel, wirkung, hilfe, text, farbe, O, LEN };
})(typeof window === 'undefined' ? module.exports : window);

// Die Verbindung zum laufenden Spiel und das Zeichnen auf dem unteren Bildschirm
if (typeof window !== 'undefined') Object.assign(window.Attacken, { l: null, p: 0, suche: -1e9, FELDER: [[2, 24], [130, 24], [2, 88], [130, 88]],
  // Wer steht gerade auf dem Feld? Siehe aktive() oben, null außerhalb eines Kampfs
  jetzt() { const w = this.welt(); return w && w.p ? this.aktive(w.s, w.f, w.p) : null; },
  welt() { const L = schirm?.leser; if (!L?.fund?.f.a || L.welt.art !== 'gen4' || L.s?.b.buffer !== emu.Module.HEAPU8.buffer) return null; const p = Welt.kampf(L.s, L.fund.f, 'gen4', this.p); if (p !== this.p) { this.p = p; this.l = null; this.suche = -1e9; } return { s: L.s, f: L.fund.f, p, id: L.welt.id }; },
  malen(...a) { try { this.zeichnen(...a); } catch (e) { if (!this.fehler) { this.fehler = true; console.error(e); Protokoll.sag('Attacken-Hilfe', 'Fehler:', e.message); } } },
  zeichnen(x, r, welcher) { if (welcher !== 'unten' || EINST.wirkung === 'aus') return; const w = this.welt(); if (!w?.p) return; const t = performance.now(); if (!this.l) { if (t - this.suche < 2000 || !this.system(w.s, w.f, w.p)) return; this.suche = t; this.l = this.tafel(w.s); Protokoll.stand('Attacken-Hilfe', this.l ? `Tabelle mit ${this.l.length} Einträgen` : 'Tabelle nicht gefunden'); if (!this.l) return; }
    const h = this.hilfe(w.s, w.f, w.p, w.id, this.l); if (!h) return; x.save(); x.translate(r.x, r.y); x.scale(r.w / 256, r.h / 192); x.font = '8px Pixel, sans-serif'; x.textBaseline = 'middle'; x.textAlign = 'center';
    // Im Doppelkampf steht der linke Gegner links. Auf dem Knopf bleibt der Name der Attacke frei, das Schild sitzt auf dem oberen Rand.
    h.forEach((z, i) => { const [X, Y] = this.FELDER[i], l = [...z].sort((a, b) => b.platz - a.platz), b = l.length > 1 ? 61 : 82; l.forEach((q, j) => { const mitte = X + 62 + (l.length > 1 ? j ? 31 : -31 : 0), T = this.text(q.wert), t = l.length < 2 ? T : j ? T + ' ›' : '‹ ' + T; x.fillStyle = 'rgba(20,18,31,.94)'; x.fillRect(mitte - b / 2, Y - 7, b, 12); x.fillStyle = this.farbe(q.wert); x.fillRect(mitte - b / 2, Y + 4, b, 1); x.fillText(t, mitte, Y - 1, b - 4); }); }); x.restore(); } });
