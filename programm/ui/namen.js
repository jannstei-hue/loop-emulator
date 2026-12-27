// Namen direkt auf der PC-Tastatur tippen, wenn das Spiel nach einem Namen fragt (Figur, Rivale, Pokémon, Box ...).
// Jedes Verfahren findet den Namensbildschirm im Arbeitsspeicher des DS an seinem Aufbau, nicht an festen Adressen. So klappt es in jeder Sprache.
// Das Spiel trägt die Buchstaben selbst ein: mit seiner Schrift, seinen Tönen und seiner Längengrenze.
(function (G) {
  const RAMZ = 0x02000000, ENDE = 0x02400000;
  const setz16 = (s, p, v) => { const i = (p & 0x3FFFFF) >> 2, h = (p & 2) * 8; s.w[i] = (s.w[i] & ~(65535 << h) | (v & 65535) << h) >>> 0; };
  const setz32 = (s, p, v) => { s.w[(p & 0x3FFFFF) >> 2] = v >>> 0; };
  // Zeichen ab 0x121 in Generation 4
  const ZEICHEN4 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyzÀÁÂ_Ä__ÇÈÉÊËÌÍÎÏ_ÑÒÓÔ_Ö×_ÙÚÛÜ__ßàáâ_ä__çèéêëìíîï_ñòóô_ö÷_ùúûü___Œœ__ªº__ʳ¥¡¿!?,.…·/‘’“”„«»()♂♀+-*#=_~:;', AUS = { "'": '’', '"': '”', '`': '‘', '´': '’' };
  const code4 = c => { c = AUS[c] || c; if (c === ' ') return 0x1DE; const i = c === '_' ? -1 : ZEICHEN4.indexOf(c); return i < 0 ? 0 : 0x121 + i; };
  const code5 = c => { c = AUS[c] || c; return /^[0-9A-Za-zÀÁÂÄÇÈÉÊËÌÍÎÏÑÒÓÔÖÙÚÛÜßàáâäçèéêëìíîïñòóôöùúûüŒœ !?,.\/‘’”()+\-*#=~:;]$/.test(c) ? c.charCodeAt(0) : 0; };

  // Diamant, Perl, Platin, HeartGold und SoulSilver: Die sichtbare Tastatur liegt als Tabelle im Speicher. Unter dem Cursor steht kurz das getippte Zeichen, dann wird A gedrückt.
  const gen4 = { code: code4, OK: 0xE008, WEG: 0xE007,
    suche(s) { const w = s.w; let i = 0; while ((i = w.indexOf(0xE003E002, i + 1)) !== -1) { if (w[i + 1] !== 0xE004E003 || w[i + 2] !== 0xD004E004 || w[i + 3] !== 0xE007D004 || w[i + 4] !== 0xE007E007 || w[i + 5] !== 0xE008E008) continue; const n = RAMZ + i * 4 - 0x3C; if (n >= RAMZ && this.gut(s, n)) return n; } return 0; },
    gut(s, n) { const max = s.u32(n + 12); if (s.u32(n + 0x3C) !== 0xE003E002 || s.u32(n) > 7 || max < 1 || max > 16 || s.u32(n + 0x1C) > 12 || s.u32(n + 0x20) > 5 || s.u16(n + 0x158) > max || s.u16(n + 0x38) > 400) return false; for (let k = 13; k < 78; k++) { const c = s.u16(n + 0x3A + k * 2); if (!c || c === 0xFFFF) return false; } return true; },
    puls: (s, n) => s.u16(n + 0x38), // läuft weiter, solange der Bildschirm Eingaben annimmt
    laenge: (s, n) => s.u16(n + 0x158), max: (s, n) => s.u32(n + 12),
    schritt(s, n, z, bild, druck) { // z: Zustand der laufenden Taste. Liefert true, wenn sie erledigt ist.
      if (!z.stufe) { z.p = n + 0x3A + s.u32(n + 0x20) * 26 + s.u32(n + 0x1C) * 2; z.alt = s.u16(z.p); z.len = this.laenge(s, n); setz16(s, z.p, z.c); druck(1); z.stufe = 1; z.seit = bild; return false; }
      if (z.stufe === 1) { const da = this.laenge(s, n) !== z.len; if (!da && bild - z.seit < 8) return false; if (s.u16(z.p) === z.c) setz16(s, z.p, z.alt); druck(0); z.stufe = 2; z.seit = bild; z.da = da; return false; }
      if (bild - z.seit < 3) return false; if (!z.da && z.c !== this.OK && !z.nochmal) { z.nochmal = true; z.stufe = 0; return false; } return true; }, // nach Mausklicks blendet das erste A nur den Cursor ein
    abbruch(s, n, z, druck) { if (z.stufe === 1) { if (s && s.u16(z.p) === z.c) setz16(s, z.p, z.alt); druck(0); } } };

  // Schwarz/Weiß: Die Bildschirmtastatur meldet dem Eingabefeld „Zeichen“, „Löschen“ oder „Fertig“. Genau diese Meldung wird geschrieben.
  const ANFANG5 = [0xB082B5F8, 0x1C061C14, 0x30FC1C20]; // Beginn der Eingabeschleife im Spiel, gleich in jeder Sprache
  const gen5 = { code: code5, OK: 7, WEG: 5,
    suche(s) { const w = s.w, d = 0x2AC >> 2; for (let i = d; i + 8 < w.length; i++) if (w[i] === RAMZ + (i - d) * 4 && this.gut(s, w[i])) return w[i]; return 0; },
    gut(s, n) { const f = s.u32(n + 0x2A0), max = s.u16(n + 0x8A); if (s.u32(n + 0x2AC) !== n || !(f & 1) || f < RAMZ || f >= ENDE - 64 || max < 1 || max > 16 || s.u16(n + 0x86) > max || s.u32(n + 0x1E4) > 11 || !s.zeiger(s.u32(n + 0x2C4))) return false; const a = f - 1; for (let k = 0; k < 12; k += 2) if (s.u16(a + k) !== (ANFANG5[k >> 2] >>> (k & 2) * 8 & 65535)) return false; return true; },
    puls: null, laenge: (s, n) => s.u16(n + 0x86), max: (s, n) => s.u16(n + 0x8A),
    schritt(s, n, z, bild) { if (z.stufe) return s.u32(n + 0x1E4) !== z.art && bild !== z.seit || bild - z.seit > 20; if (s.u32(n + 0x1E4)) return false; z.art = z.c === this.OK || z.c === this.WEG ? z.c : 1; if (z.art === 1) setz16(s, n + 0x1F8, z.c); setz32(s, n + 0x1E4, z.art); z.stufe = 1; z.seit = bild; return false; },
    abbruch() {} };

  const VERFAHREN = { gen4, gen5 };
  class Namensfeld {
    constructor(g, druck) { this.v = VERFAHREN[G.Profile.von(g)?.namen] || null; this.code = g.code; this.druck = druck; this.reihe = []; this.z = null; this.n = 0; this.aktiv = false; this.naechste = 0; }
    // Bei jedem Bild aufrufen. bild: laufende Nummer des Spielbilds
    tick(heap, jetzt, bild) { const v = this.v; if (!v) return;
      if (this.puffer !== heap.buffer) { this.puffer = heap.buffer; this.s = null; this.n = 0; this.naechste = 0; }
      if (this.n && !v.gut(this.s, this.n)) this.n = 0;
      if (!this.n && jetzt >= this.naechste) { this.naechste = jetzt + 300; for (const b of G.Welt.lebend(heap, this.code, jetzt)) { const s = new G.Welt.Speicher(heap, b), n = v.suche(s); if (n) { /* Die Tastatur sieht auch in einem verschobenen Fenster echt aus. Festlegen darf sich die App nur auf das, was welt.js über Zeiger prüft. */ this.s = s; this.n = n; this.p = v.puls?.(s, n); this.pBild = -1e9; break; } } }
      let an = !!this.n; if (an && v.puls) { const p = v.puls(this.s, this.n); if (p !== this.p) { this.p = p; this.pBild = bild; } an = bild - this.pBild < 12 && bild >= this.pBild; }
      if (an !== this.aktiv) { this.aktiv = an; if (!an) { if (this.z) v.abbruch(this.n ? this.s : null, this.n, this.z, this.druck); this.z = null; this.reihe = []; } }
      if (!an) return; if (!this.z) { const c = this.reihe.shift(); if (c === undefined) return; const l = v.laenge(this.s, this.n); if (c === v.WEG ? !l : c !== v.OK && l >= v.max(this.s, this.n)) return; this.z = { c, stufe: 0 }; }
      if (v.schritt(this.s, this.n, this.z, bild, this.druck)) this.z = null; }
    // Liefert true, wenn die Taste zum Namen gehört und nicht als Spieltaste gelten soll
    taste(e) { if (!this.aktiv || /^(Escape|F\d+|Arrow.*)$/.test(e.code)) return false; const altgr = e.getModifierState?.('AltGraph'); if ((e.ctrlKey || e.altKey || e.metaKey) && !altgr) return false; const v = this.v;
      const c = e.key === 'Backspace' ? v.WEG : e.key === 'Enter' ? e.repeat ? 0 : v.OK : e.key.length === 1 && !e.repeat ? v.code(e.key) : 0; if (c && this.reihe.length < 32) this.reihe.push(c); return true; }
  }
  Object.assign(G, { Namensfeld, NamenVerfahren: VERFAHREN });
})(typeof window === 'undefined' ? module.exports : window);
