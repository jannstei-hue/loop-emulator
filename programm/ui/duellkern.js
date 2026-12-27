// Trainerkämpfe zu zweit, der Teil ohne DOM, damit er testbar bleibt. Bisher nur Diamant/Perl.
// Kurz vor jedem Trainerkampf legt das Spiel eine Übergabe an: Kampfart, vier Teams, Trainer. Der Kampf rechnet nur mit Kopien daraus.
// Auf dem PC des Hosts wird daraus ein Doppelkampf gegen zwei Trainer, wie ihn das Spiel selbst kennt: Der Gegner steht zweimal da, einmal mit dem Team aus dem Spiel des Hosts und einmal mit dem aus dem des Gasts, gegen ein gemischtes Team. Auf dem des Gasts wird der Kampf übersprungen und das Ergebnis eingetragen.
// Der Spielcode bleibt unberührt, und keine Stelle steht fest: Alles wird über die Aufgabenliste der Spielwelt gefunden.
(function (G) {
  const Z = G.Zugriff || require('./zugriff.js').Zugriff, T = G.Team || require('./team.js').Team, RAM = 0x400000, at = p => p & RAM - 1, L = 236, MAX = 6, NUMMERN = 1000, BEUTEL = 1908, WAHL_FERTIG = 13, WAHL_ITEM = 6;
  const U = { art: 0, team: 4, ergebnis: 0x14, nummer: 0x18, trainer: 0x28, trainerLen: 0x34, profil: 0xF8, beutel: 0x108 }, K = { beutel: 0x58, team: 0x68, feld: 0x219C }, ZWEI_TRAINER = 0x12, MIT_PARTNER = 0x4B, SIEG = 1, GELD = 0x14;
  const hex = b => Array.from(b, x => x.toString(16).padStart(2, '0')).join(''), ausHex = (h, n = L) => typeof h === 'string' && h.length === n * 2 && /^[0-9a-f]+$/.test(h) ? Uint8Array.from(h.match(/../g), x => parseInt(x, 16)) : null;
  const pvVon = b => (b[0] | b[1] << 8 | b[2] << 16 | b[3] << 24) >>> 0, lesen = b => T.lesen(b, 0, 'gen4');
  const roh = (s, p) => { const t = Z.mitglieder(s, p, 'gen4'); return t ? t.map((m, i) => s.b.slice(at(p) + 8 + i * L, at(p) + 8 + (i + 1) * L)) : null; };
  // Ein ganzes Team schreiben. Leere Plätze sehen so aus, wie das Spiel sie selbst anlegt.
  const setzen = (s, p, l) => { for (let i = 0; i < 6; i++) s.b.set(l[i] || Z.LEER.gen4, at(p) + 8 + i * L); s.b[at(p) + 4] = l.length; };
  const w32 = (s, p, v) => { s.w[at(p) >> 2] = v; };

  // Kämpfe der Geschichte nach der Nummer des Trainers, in der Schreibweise [Name, Nummern, ...]. Es sind alle, die ein Skript startet. Beim Rivalen hängt die Nummer vom Starter ab, deshalb gehören mehrere zusammen.
  const STORY = new Map(), dazu = (art, ...l) => { for (const n of l) for (const nr of [].concat(n)) STORY.set(nr, { key: 's' + [].concat(n)[0], art }); };
  dazu('rivale', [247, 248, 249], [470, 471, 472], [473, 474, 475], [476, 477, 478], [479, 480, 481], [837, 838, 839, 840, 841, 842]); dazu('arena', 246, 250, 315, 316, 317, 318, 319, 320); dazu('liga', 261, 262, 263, 264, 267);
  dazu('galaktik', 295, 296, 297, 403, 404, 405, 406, 408, 409, 416, 843, 847, [414, 415], [848, 849], [521, 527], [835, 836], [528, 407]);
  const GEGEN = { rivale: 'den Rivalen', arena: 'die Arenaleitung', liga: 'die Pokémon-Liga', galaktik: 'Team Galaktik', trainer: 'diesen Trainer' };

  // Sucht den Trainerkampf, der gerade beginnt oder läuft. auf ist die Aufgabe (Schritt bei +8), u die Übergabe
  // Kampfart 1 ist ein Einzelkampf, 3 ein Doppelkampf gegen einen Trainer, 13 gegen zwei, 4B dasselbe mit einem Partner, den das Spiel steuert. Kampfzone und Kabelkämpfe haben andere.
  function finde(s, a) { let p = s.u32(a + 0x10); for (let i = 0; i < 8 && s.zeiger(p); i++, p = s.u32(p)) { const e = s.u32(p + 0x0C), schritt = s.u32(p + 8); if (schritt > 5 || !s.zeiger(e)) continue; const u = s.u32(e + 0x10); if (!s.zeiger(u)) continue; const t = [0, 1, 2, 3].map(i => s.u32(u + U.team + i * 4)), flags = s.u32(u), [, n1, n2, n3] = [0, 1, 2, 3].map(i => s.u32(u + U.nummer + i * 4)), zwei = flags > 3;
      if (![1, 3, 1 | ZWEI_TRAINER, MIT_PARTNER].includes(flags) || new Set(t).size !== 4 || !t.every(q => s.zeiger(q) && s.u32(q) === 6) || !n1 || n1 >= NUMMERN || !!n2 !== (flags === MIT_PARTNER) || zwei && (!n3 || n3 >= NUMMERN) || s.u32(u + U.ergebnis) > 6) continue;
      if (!Z.mitglieder(s, t[0], 'gen4') || !Z.mitglieder(s, t[1], 'gen4') || zwei && !Z.mitglieder(s, t[3], 'gen4')) continue; const nr = zwei ? [n1, n3] : [n1], S = STORY.get(n1) || STORY.get(nr.at(-1)); return { auf: p, schritt, u, t, ziel: s.u32(e), nr, story: !!S, art: S?.art || 'trainer', key: S?.key || 't' + [...nr].sort((a, b) => a - b).join('.') }; } return null; }

  // Fürs Protokoll, falls ein Trainerkampf läuft, den finde nicht erkennt: Was steht in der Aufgabenliste?
  function befund(s, a) { const l = []; let p = s.u32(a + 0x10); for (let i = 0; i < 8 && s.zeiger(p); i++, p = s.u32(p)) { const e = s.u32(p + 0x0C), u = s.zeiger(e) ? s.u32(e + 0x10) : 0; l.push(s.zeiger(u) ? { schritt: s.u32(p + 8), art: s.u32(u), ergebnis: s.u32(u + U.ergebnis), nr: [0, 1, 2, 3].map(i => s.u32(u + U.nummer + i * 4)), teams: [0, 1, 2, 3].map(i => { const q = s.u32(u + U.team + i * 4); return s.zeiger(q) ? [s.u32(q), s.u32(q + 4), Z.mitglieder(s, q, 'gen4') ? 'gut' : 'unlesbar'].join('/') : '-'; }) } : { schritt: s.u32(p + 8) }); } return l; }

  // ---- Fremde Pokémon gehorchen ab einem gewissen Level nicht und bekommen mehr Erfahrung. Für den Kampf gehören sie deshalb dem Host, danach wieder ihrem Trainer.
  const ORD = ['ABCD','ABDC','ACBD','ACDB','ADBC','ADCB','BACD','BADC','BCAD','BCDA','BDAC','BDCA','CABD','CADB','CBAD','CBDA','CDAB','CDBA','DABC','DACB','DBAC','DBCA','DCAB','DCBA'];
  function schluessel(b) { const o = b.slice(); let k = b[6] | b[7] << 8; for (let i = 8; i < 136; i += 2) { k = (Math.imul(k, 0x41C64E6D) + 0x6073) >>> 0; o[i] ^= k >>> 16 & 255; o[i + 1] ^= k >>> 24; } return o; }
  const besitz = b => { const d = schluessel(b), o = ORD[((pvVon(b) >>> 13) & 31) % 24], A = 8 + o.indexOf('A') * 32, D = 8 + o.indexOf('D') * 32; return { d, A, D }; };
  const besitzer = b => { const { d, A, D } = besitz(b); return { id: [...d.slice(A + 4, A + 8)], name: [...d.slice(D, D + 16)], frau: d[D + 0x1C] >> 7 }; };
  function gehoert(b, w) { const { d, A, D } = besitz(b); d.set(w.id, A + 4); d.set(w.name, D); d[D + 0x1C] = d[D + 0x1C] & 127 | w.frau << 7; let c = 0; for (let i = 8; i < 136; i += 2) c = c + (d[i] | d[i + 1] << 8) & 65535; d[6] = c & 255; d[7] = c >> 8; return schluessel(d); }
  const spieler = (s, u) => { const p = s.u32(u + U.profil); if (!s.zeiger(p)) return null; const b = s.b.slice(at(p), at(p) + 0x20); if (b[0x18] > 1) return null; return { id: [...b.slice(0x10, 0x14)], name: [...b.slice(0, 16)], frau: b[0x18] }; };

  // ---- Beutel: 476 Fächer aus Nummer und Anzahl, am Ende das Item auf der Schnelltaste
  const zahl = (b, o, n = 2) => { let v = 0; for (let i = n; i--;) v = v * 256 + b[o + i]; return v; };
  const inhalt = b => { const m = new Map(); for (let o = 0; o < BEUTEL - 4; o += 4) { const nr = zahl(b, o); if (nr) m.set(nr, (m.get(nr) || 0) + zahl(b, o + 2)); } return m; };
  const beutelGut = b => { if (!b || b.length !== BEUTEL || zahl(b, BEUTEL - 4, 4) > 600) return false; for (let o = 0; o < BEUTEL - 4; o += 4) if (zahl(b, o) > 600 || zahl(b, o + 2) > 999) return false; return true; };
  const beutelAn = (s, q) => { if (!s.zeiger(q)) return null; const b = s.b.slice(at(q), at(q) + BEUTEL); return beutelGut(b) ? b : null; }, beutel = (s, k) => beutelAn(s, s.u32(k.u + U.beutel));
  // Im Kampf kann ein Beutel nur leerer werden
  const nurWeniger = (neu, alt) => { const a = inhalt(alt); return [...inhalt(neu)].every(([nr, n]) => n <= (a.get(nr) || 0)); };

  // Die Gegner, ein oder zwei Trainer: Nummer, Angaben zum Trainer (Klasse, Items, Name) und sein Team
  const trainerAn = (k, platz) => at(k.u + U.trainer + platz * U.trainerLen), gegner = (s, k) => k.nr.map((nr, i) => { const p = i * 2 + 1, o = trainerAn(k, p); return { nr, trainer: s.b.slice(o, o + U.trainerLen), mons: roh(s, k.t[p]) }; });
  const gegnerGut = g => !!g && Number.isInteger(g.nr) && g.nr > 0 && g.nr < NUMMERN && !!g.trainer && g.trainer.length === U.trainerLen && g.trainer[1] < 128 && [4, 6, 8, 10].every(o => zahl(g.trainer, o) <= 600) && Array.isArray(g.mons) && g.mons.length > 0 && g.mons.length <= 6 && g.mons.every(b => b && b.length === L && lesen(b));

  // Wer kämpft mit? Alle, die stehen können. Sechs passen auf einmal ins Team, die übrigen rücken nach.
  const auswahl = l => l.filter(b => { const m = lesen(b); return m && !m.ei && m.hp > 0; }).slice(0, MAX);
  const abwechselnd = (a, b) => { const l = []; for (let i = 0; i < Math.max(a.length, b.length); i++) l.push(...[a[i], b[i]].filter(Boolean)); return l; };

  // Zwei Trainer auf einmal bringen je beide Teams mit. Mehr als sechs passen nicht zu einem, dann bleiben die hinteren, dort stehen die stärksten.
  function vereint(a, b) { let n = a.length, m = b.length; while (n + m > 6) if (n >= m) n--; else m--; return abwechselnd(a.slice(a.length - n), b.slice(b.length - m)); }

  // ---- Host: aus dem Kampf wird ein Doppelkampf für zwei. gast: { mons, gegner, beutel }
  // Liefert, was man zum Auseinandernehmen braucht, oder null, wenn etwas nicht passt. Dann ist nichts verändert.
  function mischen(s, k, gast) { const alle = roh(s, k.t[0]), E = gegner(s, k), ich = spieler(s, k.u), G = gast.mons, R = gast.gegner; if (!alle || !E.every(gegnerGut) || !ich || !beutel(s, k) || !G.length || G.length > MAX || !G.every(b => b && b.length === L && lesen(b)) || !Array.isArray(R) || R.length !== E.length || !R.every(gegnerGut) || !beutelGut(gast.beutel)) return null;
    const eigene = auswahl(alle), pv = new Set(alle.map(pvVon)); if (!eigene.length || G.some(b => pv.has(pvVon(b))) || new Set(G.map(pvVon)).size !== G.length) return null;
    const reihe = abwechselnd(eigene, G.map(b => gehoert(b, ich))), drin = reihe.slice(0, 6), warten = reihe.slice(6); setzen(s, k.t[0], drin); const stelle = (platz, g) => { s.b.set(g.trainer, trainerAn(k, platz)); s.b[trainerAn(k, platz) + 3] = g.mons.length; w32(s, k.u + U.nummer + platz * 4, g.nr); setzen(s, k.t[platz], g.mons); };
    const F = E.length < 2 ? [E[0], R[0]] : E.map((e, i) => ({ ...e, mons: vereint(e.mons, (R.find(x => x.nr === e.nr) || R[i]).mons) })); stelle(1, F[0]); stelle(3, F[1]);
    // Statt des Partners, den das Spiel steuert, kämpft der Freund mit
    setzen(s, k.t[2], []); s.b.fill(0, trainerAn(k, 2), trainerAn(k, 3)); w32(s, k.u + U.nummer + 8, 0); w32(s, k.u, 1 | ZWEI_TRAINER);
    return { alle, dabei: eigene.map(pvVon), gast: G.map(b => ({ pv: pvVon(b), wer: besitzer(b) })), platz: drin.map(pvVon), warten, fertig: [], beutel: gast.beutel, meiner: null, geld: s.u32(s.u32(k.u + U.profil) + GELD), viele: F[0].mons.length + F[1].mons.length }; }

  // Jeder benutzt seinen eigenen Beutel. Das Spiel kennt im Kampf nur einen, deshalb liegt darin immer der von dem, der gerade wählt.
  // Abgezogen wird ein Item schon beim Auswählen. Danach kommt sofort wieder der des Hosts hinein, denn den schreibt das Spiel am Ende in dessen Spielstand.
  function beutelFuer(s, y, m, gast) { const q = s.u32(y + K.beutel); if (gast === !!m.meiner) return true; const jetzt = beutelAn(s, q); if (!jetzt) return false; if (gast) { m.meiner = jetzt; s.b.set(m.beutel, at(q)); } else { m.beutel = jetzt; s.b.set(m.meiner, at(q)); m.meiner = null; } return true; }

  // Wer besiegt ist und nicht mehr auf dem Feld steht, macht seinen Platz frei für das nächste wartende Pokémon desselben Spielers. Hat der keins mehr, rückt eins vom anderen nach.
  // Das darf nur passieren, während das Spiel auf eine Eingabe im Hauptmenü des Kampfs wartet.
  function nachruecken(s, y, c, m) { if (!m.warten.length) return 0; const p = s.u32(y + K.team), l = roh(s, p), feld = [s.u8(c + K.feld), s.u8(c + K.feld + 2)]; if (!l || l.length !== m.platz.length || l.some((b, i) => pvVon(b) !== m.platz[i])) return 0; let n = 0; const seins = b => m.gast.some(g => g.pv === pvVon(b));
    l.forEach((b, i) => { if (feld.includes(i) || !m.warten.length || lesen(b).hp > 0) return; const j = Math.max(0, m.warten.findIndex(x => seins(x) === seins(b))), [neu] = m.warten.splice(j, 1); m.fertig.push(b); m.platz[i] = pvVon(neu); s.b.set(neu, at(p) + 8 + i * L); n++; }); return n; }

  // Steht das gemischte Team schon im Spielstand? Dann ist der Kampf vorbei.
  const gemischt = (s, p, m) => { const l = p && roh(s, p); return !!l && l.length === m.platz.length && l.every((b, i) => pvVon(b) === m.platz[i]); };
  // Jeder bekommt seine zurück: der Host in seinen Spielstand, an dieselben Plätze wie vorher, der Gast über die Verbindung
  function trennen(s, p, m) { const l = roh(s, p); if (!l || m.meiner) return null; const da = new Map([...m.fertig, ...m.warten, ...l].map(b => [pvVon(b), b])), gast = m.gast.map(g => da.has(g.pv) ? gehoert(da.get(g.pv), g.wer) : null); if (gast.some(b => !b) || m.dabei.some(v => !da.has(v))) return null; setzen(s, p, m.alle.map(b => m.dabei.includes(pvVon(b)) ? da.get(pvVon(b)) : b)); return gast; }
  const geld = (s, k) => s.u32(s.u32(k.u + U.profil) + GELD), ergebnis = (s, k) => s.u32(k.u + U.ergebnis);

  // ---- Gast: Ergebnis eintragen und den eigenen Kampf überspringen
  function eintragen(s, k, mons, erg, plus, neuerBeutel) { const alle = roh(s, k.t[0]), neu = new Map(mons.map(b => [pvVon(b), b])); if (!alle || ![1, 2, 3].includes(erg) || !mons.every(b => lesen(b)) || !mons.every(b => alle.some(x => pvVon(x) === pvVon(b)))) return false; const alt = beutel(s, k); if (!alt || !beutelGut(neuerBeutel) || !nurWeniger(neuerBeutel, alt)) return false;
    s.b.set(neuerBeutel, at(s.u32(k.u + U.beutel))); setzen(s, k.t[0], alle.map(b => neu.get(pvVon(b)) || b)); const p = s.u32(k.u + U.profil); w32(s, p + GELD, Math.max(0, Math.min(999999, s.u32(p + GELD) + plus))); w32(s, k.u + U.ergebnis, erg); return true; }
  // Schritt 2 heißt: Die Spielwelt wird gerade abgebaut, danach käme der Kampf. Mit 3 macht das Spiel so weiter, als wäre er schon vorbei.
  const ueberspringen = (s, k) => { if (s.u32(k.auf + 8) !== 2) return false; w32(s, k.auf + 8, 3); return true; };

  // Wer ist gerade dran? Es zählt, wem das Pokémon gehört, nicht wo es steht. Läuft nur Text, dürfen beide weiterdrücken.
  // stand: die Schritte der Befehlswahl von Platz 0 und 2, aktiv: die Pokémon auf dem Feld
  // reserve: wer noch lebt und nicht auf dem Feld steht. Ohne Reserve gibt es nach einer Niederlage nichts zu wählen.
  function dran(stand, aktiv, gastPv, reserve) { const wem = m => gastPv.includes(m.pv) ? 'gast' : 'host', platz = i => aktiv.find(m => m.platz === i);
    for (const [j, i] of [[0, 0], [1, 2]]) { const m = platz(i); if (stand[j] && stand[j] !== WAHL_FERTIG && m?.hp) return wem(m); }
    if (!stand[0] || !stand[1]) return 'alle';
    const tot = new Set(aktiv.filter(m => m.eigen && !m.hp).map(wem).filter(w => reserve.some(pv => wem({ pv }) === w))); return tot.size === 1 ? [...tot][0] : 'alle'; } // Nur wer gerade eins verloren hat, wählt das nächste
  G.DuellKern = { befund, finde, roh, hex, ausHex, pvVon, lesen, besitzer, gehoert, spieler, auswahl, beutel, beutelGut, beutelFuer, nachruecken, gegner, gegnerGut, GEGEN, vereint, mischen, gemischt, trennen, geld, ergebnis, eintragen, ueberspringen, dran, setzen, U, K, L, MAX, NUMMERN, BEUTEL, SIEG, WAHL_FERTIG, WAHL_ITEM };
})(typeof window === 'undefined' ? module.exports : window);
