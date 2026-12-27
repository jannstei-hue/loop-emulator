// Lauf-Rückblick: Spielzeit, Orden, Fänge und alle Toten, dazu bei jedem, wo und gegen wen. Er steht am Ende eines Laufs und jederzeit im Menü unter „Challenge“.
// Die Stellen im Speicher stammen aus Diamant/Perl (PlayerProfile, BattleSetup, BattleSystem). Passt etwas nicht zusammen, bleibt die Angabe weg.
(function (G) {
  const Z = G.Zugriff || require('./zugriff.js').Zugriff, T = G.Team || require('./team.js').Team;
  // Orden und Abspann stehen im Spielerteil, das ist Eintrag 1 im Verzeichnis des Spielstands
  function spieler(s, f) { const d = f.d || s.u32(f.a + 0x0C); if (s.zeiger(d)) for (const o of [0x14, 0x214]) { const e = d + o + 0x20010 + 16; if (s.u32(e) !== 1 || s.u32(e - 16) !== 0 || s.u32(e + 16) !== 2 || s.u32(e + 4) !== 44 || s.u32(e + 8) >= 0x20000) continue; const p = d + o + s.u32(e + 8) + 4, b = s.u8(p + 0x1A); if (s.u8(p + 0x18) > 1 || s.u8(p + 0x19) > 8) return null; let n = 0; for (let i = 0; i < 8; i++) n += b >> i & 1; return { orden: n, fertig: !!(s.u8(p + 0x1D) & 1) }; } return null; }
  // Namen und Klassen der gegnerischen Trainer, p ist die Stelle aus Welt.kampf
  const text = (s, p) => { let t = ''; for (let i = 0; i < 8; i++) { const c = s.u8(p + i * 2) | s.u8(p + i * 2 + 1) << 8; if (c === 0xFFFF) return t; t += c === 0x1DE ? ' ' : T.ZEICHEN4[c - 0x121] || '?'; } return ''; };
  const trainer = (s, p) => [1, 3].filter(i => { const nr = s.u32(p + 0x18 + i * 4); return nr > 0 && nr < 2000; }).map(i => { const q = p + 0x28 + i * 0x34, n = text(s, q + 0x14); return { klasse: s.u8(q + 1), name: /[?_]/.test(n) ? '' : n.trim() }; });
  // Wer vom gegnerischen Team im Kampf noch steht. Die Teams im Kampf sind Kopien, nur sie kennen die Lebenspunkte. null: nicht zu erkennen
  function stehende(s, f, pv) { const y = s.u32(s.u32(s.u32(f.a) + 4) + 0x1C), l = []; if (!s.zeiger(y)) return null; for (const o of [0x6C, 0x74]) { const q = s.u32(y + o), t = s.zeiger(q) && Z.mitglieder(s, q, 'gen4'); if (t && t.every(m => pv.has(m.pv))) l.push(...t); } return l.length ? [...new Map(l.map(m => [m.pv, m])).values()].filter(m => m.hp > 0) : null; }
  // „Rowdy Kevin“: Die Klassen kommen aus der ROM, ohne sie bleibt der Name
  const wer = (l, klassen) => l.map(t => [klassen?.[t.klasse], t.name].filter(Boolean).join(' ')).filter(Boolean).join(' und ');
  function woran(t) { const v = t.von; if (t.wegen) return `mit ${t.wegen} gestorben`; if (!v) return ''; if (v.draussen) return 'außerhalb eines Kampfs gestorben'; const o = v.ort ? `${v.ort}: ` : '', gegen = v.wer || (v.trainer ? 'einem Trainer' : ''); return v.mon ? `${o}besiegt von ${v.mon}, Lv. ${v.lv}${gegen ? ` (${gegen})` : ''}` : gegen ? `${o}besiegt im Kampf gegen ${gegen}` : `${o}im Kampf besiegt`; }
  // Kommt über das Netz, deshalb wird alles geprüft
  function sauber(d) { if (!d || typeof d !== 'object') return null; const S = (v, n) => typeof v === 'string' ? v.replace(/[\x00-\x1f]/g, '').slice(0, n) : '', N = (v, m) => Number.isFinite(v) ? Math.max(0, Math.min(m, Math.floor(v))) : 0; return { orden: Number.isInteger(d.orden) ? N(d.orden, 8) : null, faenge: N(d.faenge, 999), tote: (Array.isArray(d.tote) ? d.tote : []).slice(0, 200).filter(t => t && typeof t === 'object').map(t => ({ name: S(t.name, 24), lv: N(t.lv, 100), art: N(t.art, 649), text: S(t.text, 140) })) }; }
  G.Rueck = { spieler, trainer, stehende, wer, woran, sauber };
})(typeof window === 'undefined' ? module.exports : window);

if (typeof window !== 'undefined') window.Rueckblick = { kampf: null, klassen: undefined,
  // Einmal pro Sekunde
  takt(z) { const c = C(); if (!c || !z || z.art !== 'gen4') return; if (this.klassen === undefined) { this.klassen = null; box.trainerKlassen(id).then(l => this.klassen = l).catch(e => console.error(e)); }
    const s = Rueck.spieler(z.s, z.f); if (s && z.frei && Seelen.ruhe > 1) { if (s.orden !== c.abzeichen) { c.abzeichen = s.orden; merke(); Protokoll.sag('Orden', s.orden); } if (c.abspann === undefined) { c.abspann = s.fertig; merke(); } else if (s.fertig && !c.abspann) { c.abspann = true; c.geschafft = Date.now(); merke(); this.geschafft(); } }
    const k = window.Fang?.k; if (!k) { if (this.kampf && !this.kampf.ende) this.kampf.ende = performance.now(); return; }
    if (this.kampf?.k !== k) this.kampf = { k, trainer: Rueck.trainer(z.s, k.p) }; const feld = Attacken.jetzt()?.filter(m => !m.eigen), steht = feld?.filter(m => m.hp > 0), da = feld?.length ? steht.length ? steht : feld : Rueck.stehende(z.s, z.f, new Set(k.mons.map(m => m.pv))); if (da?.length || !this.kampf.da) this.kampf.da = da?.length ? da : k.mons; },
  // Wer hat das Pokémon besiegt? Genannt wird nur, wer eindeutig ist, sonst der Trainer.
  von() { const K = this.kampf; if (!K || K.ende && performance.now() - K.ende > 6000) return window.Fang?.moeglich() ? { draussen: true } : undefined; const m = K.da.length === 1 ? K.da[0] : null; return { ort: K.k.o.ort, ...(m ? { mon: m.name, lv: m.lv, art: m.art } : {}), ...(K.trainer.length ? { trainer: true, wer: Rueck.wer(K.trainer, this.klassen) } : {}) }; },
  // Was der Freund von mir sieht
  meiner() { const c = C(); return { orden: c.abzeichen ?? null, faenge: this.gefangen(c), tote: c.tote.slice(-200).map(t => ({ name: t.name, lv: t.lv || 0, art: t.art || 0, text: Rueck.woran(t) })) }; },
  gefangen: c => Math.max(c.faenge.filter(f => !f.status || f.status === 'gefangen').length, typeof link !== 'undefined' && link && c.soullink ? link.spieler[ich()].faenge.filter(f => f.status !== 'verpasst').length : 0),
  zeit: s => `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}`,
  // spiel: Kennung für die Bilder. c: Challenge. er: { name, … } vom Freund, sonst null
  bauen(spiel, c, er) { const zahl = (w, t) => el('div', {}, el('div', { className: 'zahl', textContent: w }), el('small', { textContent: t })), orden = c.abzeichen ?? null;
    const liste = (titel, l) => l.length > 0 && el('div', { className: 'tote' }, el('h3', { textContent: titel }), el('ul', {}, ...l.map(t => el('li', {}, t.art ? Figuren.mini(spiel, t) : null, el('b', { textContent: t.name }), t.lv ? el('span', { textContent: 'Lv. ' + t.lv }) : null, t.text ? el('small', { textContent: t.text }) : null))));
    return el('div', { className: 'rueckblick' }, el('div', { className: 'zahlen' }, zahl(this.zeit(c.zeit), 'Spielzeit'), orden !== null && zahl(orden, 'Orden'), zahl(this.gefangen(c), 'gefangen'), zahl(c.tote.length, c.tote.length === 1 ? 'Toter' : 'Tote'), c.anlauf > 0 && zahl(c.anlauf + 1 + '.', 'Versuch')),
      el('div', { className: 'listen' }, liste(er ? 'Deine Toten' : 'Friedhof', c.tote.map(t => ({ ...t, text: Rueck.woran(t) })).reverse()), er && liste(`Tote von ${er.name}`, [...er.tote].reverse()))); },
  freund(c) { if (!c.soullink || typeof link === 'undefined' || !link || !partner().name) return null; const v = c.verloren?.freund, l = v?.tote || partner().faenge.filter(f => f.status === 'tot').map(f => ({ name: f.name, lv: f.lv, art: f.art, text: f.ort ? 'gefangen: ' + f.ort : '' })); return { name: partner().name, tote: l }; },
  geschafft() { const c = C(); if (c.verloren || !(c.nuzlocke || c.soullink)) return; if ($('#fenster').open) $('#fenster').close(); alarm((c.nuzlocke ? 'Nuzlocke' : 'Soul Link') + ' geschafft', [el('p', { textContent: 'Du hast den Champ besiegt.' }), this.bauen(id, c, this.freund(c))]); $('#alarm').classList.add('gewonnen'); Klang.spiel('ok'); Protokoll.sag('Geschafft', { orden: c.abzeichen, tote: c.tote.length }); },
  seite() { const c = C(); seite('Rückblick', el('div', { className: 'seite' }, this.bauen(id, c, this.freund(c)))); } };
