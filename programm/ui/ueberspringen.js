// Dialoge überspringen: Ein Druck lässt die ganze laufende Szene durchlaufen. Texte laufen sofort durch, weitergedrückt wird nur, wo das Spiel wirklich auf A wartet.
// Bei Ja/Nein, Menüs, Namen, Kämpfen und am Ende der Szene hört es von selbst auf. Ausgewählt wird nie etwas.
// Auch hier steht keine Adresse fest: Das laufende Skript des Spiels nennt seine Befehlstabelle. In den Befehlen steht, worauf sie warten, damit ist jede Pause zu erkennen, in jeder Sprache.
(function (G) {
  // Nummern der Skriptbefehle, gleich in Diamant/Perl und Platin. Die Zahl dahinter: So viele Wörter weit darf im Befehl die Adresse seiner Wartefunktion stehen.
  const ART = [['taste', [0x30, 0x31, 0x32], 8], ['taste', [0x3B], 9], ['text', [0x2C], 24], ['wahl', [0x43, 0x47], 16], ['wahl', [0x3E], 48], ['schild', [0x3A], 64], ['zeit', [0x03, 0x4B, 0x4D, 0x4F, 0x5F], 24], ['unter', [0x14], 32]];
  const FENSTER = 0x14, SKRIPTE = 0x38, PUFFER = 0x44, TABELLE = 0x5C, WARTET = 2, RAM = 0x400000, DAUER = 5;
  // Worauf wartet dieses Skript? taste: auf A, text: bis der Text fertig ist, schild: dasselbe bei Schildern, wahl: auf eine Auswahl, zeit: auf Bewegung, Ton oder Zeit, unter: auf ein anderes Skript, sonst: unbekannt, läuft: gar nicht
  function pause(s, c) { if (s.u8(c + 1) !== WARTET) return 'läuft'; const f = s.u32(c + 4), t = s.u32(c + TABELLE), n = s.u32(c + TABELLE + 4); if (!f || !s.zeiger(t) || n < 0x100 || n > 0x500) return 'sonst';
    for (const [art, l, weit] of ART) for (const nr of l) { const b = s.u32(t + nr * 4) & ~3; if (!s.zeiger(b)) continue; for (let i = 0; i < weit; i++) if (s.u32(b + i * 4) === f) return art; } return 'sonst'; }
  // Der Text, der gerade in die Textbox geschrieben wird. Er kennt sein Fenster, bei Schildern zählt, dass er aus dem Textpuffer des Skripts liest.
  const gut = (s, p) => s.u8(p + 0x23) === 1 && s.u8(p + 0x24) <= 6 && s.u32(p) >>> 22 === 8;
  function drucker(s, w, schild, alt) { const F = w + FENSTER, puf = s.u32(w + PUFFER), passt = p => gut(s, p) && (schild ? s.zeiger(puf) && s.u32(p) > puf && s.u32(p) < puf + 0x810 && s.zeiger(s.u32(p + 4)) : s.u32(p + 4) === F); if (alt && passt(alt)) return alt;
    if (!schild) { let i = 0; while ((i = s.w.indexOf(F, i + 1)) !== -1) { const p = 0x02000000 + (i - 1) * 4; if (i * 4 + 0x2C < RAM && passt(p)) return p; } return 0; }
    if (s.zeiger(puf)) for (let i = 0; i + 12 < s.w.length; i++) { const v = s.w[i]; if (v > puf && v < puf + 0x810 && passt(0x02000000 + i * 4)) return 0x02000000 + i * 4; } return 0; }
  // Stand der Szene. wartet: Das Spiel braucht jetzt A. wahl: Der Spieler muss entscheiden. spur ändert sich, solange es vorangeht.
  function lage(s, w, alt = 0) { const l = [0, 4].map(o => s.u32(w + SKRIPTE + o)).filter(c => s.zeiger(c)), arten = l.map(c => pause(s, c)), r = { arten, wahl: arten.includes('wahl'), wartet: arten.includes('taste'), p: 0, spur: l.map(c => s.u32(c + 8) + '/' + s.u32(c + 4)).join() };
    if (!r.wahl && !r.wartet && (arten.includes('text') || arten.includes('schild'))) { r.p = drucker(s, w, !arten.includes('text'), alt); if (r.p) { const z = s.u8(r.p + 0x24); r.wartet = z >= 1 && z <= 3; r.spur += '/' + s.u32(r.p) + '/' + z; } } return r; }
  // Buchstaben ohne Pause schreiben, genau wie wenn man A hält. Ohne Tastendruck, sonst könnte der noch in einer Ja/Nein-Frage landen, die direkt nach dem Text aufgeht.
  const eilig = (s, p) => { const o = p + 0x25 & RAM - 1; s.b[o] &= 0x80; };
  // Drückt A nur, solange das Spiel darauf wartet, und lässt dazwischen lange genug los
  class Druecker { constructor(druck) { this.druck = druck; this.an = false; this.seit = -99; } tick(wartet, bild) { if (bild < this.seit) this.seit = bild; if (bild - this.seit < DAUER || !this.an && !wartet) return; this.an = !this.an; this.seit = bild; this.druck(this.an ? 1 : 0); } los() { if (this.an) this.druck(0); this.an = false; } }
  G.Ueberspringen = { pause, drucker, lage, eilig, Druecker, DAUER };
})(typeof window === 'undefined' ? module.exports : window);

// Die Verbindung zum laufenden Spiel
if (typeof window !== 'undefined') Object.assign(window.Ueberspringen, { an: false, schnell: false, TEMPO: 5,
  // Das laufende Skript, null wenn keins läuft oder das Spiel es nicht verrät
  szene() { const L = schirm?.leser, heap = emu.Module.HEAPU8, z = L?.fund && L.s?.b.buffer === heap.buffer && L.welt.art === 'gen4' ? L.szene(heap) : null; return z ? { s: L.s, w: z.w, nr: z.zone + '.' + z.nr, L, heap } : null; },
  kann: () => ['diamantperl', 'platin'].includes(Welt.weltVon(g)?.id),
  // Liefert true, wenn der Druck etwas bewirkt hat. leise: ohne Hinweis, falls es nichts zu überspringen gibt
  druck(leise) { if (this.an) { this.aus(); return true; } const sag = t => { if (!leise) melde(t); return false; }; if (!this.kann()) return sag('Dialoge überspringen geht bisher nur in Diamant, Perl und Platin.'); if (Duell.sperrt() || namen?.aktiv) return false;
    const z = this.szene(); if (!z || z.L.kampf(z.heap, 0)) return sag('Hier läuft gerade kein Dialog.'); if (this.lage(z.s, z.w).wahl) return sag('Hier musst du selbst wählen.');
    this.an = true; this.p = 0; this.arten = []; this.nr = z.nr; this.spur = ''; this.weg = this.fort = this.karte = this.bild(); this.taste = new this.Druecker(v => gm().simulateInput(0, Eingabe.karte(g).ok, v || +Eingabe.aktiv.has(Eingabe.karte(g).ok))); this.tempo(); return true; },
  bild: () => gm().functions.getFrameNum(),
  // Steht im Protokoll, falls es im echten Spiel an einer Stelle hängt oder zu früh aufhört
  aus(grund = 'Taste') { if (!this.an) return; this.an = false; Protokoll.sag('Überspringen', { ende: grund, szene: this.nr, pausen: this.arten, text: !!this.p }); this.taste.los(); this.tempo(); },
  // Schneller läuft das Spiel dabei nur, wenn man allein spielt. Mit Freunden bleibt das Tempo, das ihr ausgemacht habt.
  tempo() { this.schnell = this.an && !Tempofrage.mit().length; tempoSetzen(); },
  // Läuft bei jedem Bild mit
  schauen() { if (!this.an) return; const f = this.bild(); if (emu.paused || Duell.sperrt() || namen?.aktiv) return this.aus('Pause, Name oder gemeinsamer Kampf'); const z = this.szene(); if (!z) { if (f - this.weg > 8 || f < this.weg) this.aus('Szene vorbei'); return; } this.weg = f;
    // Karte weg: Ein Kampf oder ein eigener Bildschirm wie Beutel und Starterwahl. Beim Gebietswechsel ist sie nur kurz weg.
    if (z.L.welt.lies(z.s, z.L.fund.f)) this.karte = f; else if (f - this.karte > 120 || z.L.kampf(z.heap, 0)) return this.aus('Kampf oder anderer Bildschirm');
    const l = this.lage(z.s, z.w, this.p); this.p = l.p; this.arten = l.arten; if (l.wahl) return this.aus('Auswahl'); if (l.spur !== this.spur) { this.spur = l.spur; this.fort = f; } if (f - this.fort > (l.arten.some(a => ['taste', 'text', 'schild', 'zeit'].includes(a)) ? 900 : 240)) return this.aus('Es geht nicht weiter');
    if (l.p) this.eilig(z.s, l.p); this.taste.tick(l.wartet, f); if (this.schnell !== !Tempofrage.mit().length) this.tempo(); } });
