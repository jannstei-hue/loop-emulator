// Tempo beim Zusammenspielen: Wer umschalten will, fragt. Nehmen alle an, wechselt es bei allen, lehnt einer ab oder antwortet er nicht, bleibt es, wie es ist.
// Gefragt wird erst, wenn man mit dem Durchschalten fertig ist. Das Spiel läuft dabei weiter. Geantwortet wird mit den Tasten für Tempo und Turbo, die im Spiel selbst nichts tun.
const Tempofrage = { wunsch: null, meine: null, ihre: null, RUHE: 1200, FRIST: 12000, uhr: 0,
  mit: () => g?.zusammen ? Online.da.filter(p => p.info.lage === 'spielt') : [],
  sende(a, id, n, mehr) { box.netzSenden('sicher', { t: 'tempofrage', a, id, n, ...mehr }).catch(e => console.error(e)); },
  stelle(n) { tempo = n; tempoSetzen(); Online.tempoSagen(true); this.zeigen(); },
  // r: 1 schneller, -1 langsamer
  weiter(r = 1) { if (C()?.keinTurbo) return melde('Tempo ist in deiner Challenge gesperrt.'); const n = ((this.wunsch ?? this.meine?.n ?? tempo) - 1 + r + 5) % 5 + 1; if (!this.mit().length) return this.stelle(n);
    if (this.meine) { this.sende('weg', this.meine.id, this.meine.n); this.meine = null; } this.wunsch = n; clearTimeout(this.uhr); this.uhr = setTimeout(() => this.fragen(), this.RUHE); this.zeigen(); },
  fragen() { const n = this.wunsch; this.wunsch = null; if (n === null || n === tempo) return this.zeigen(); const zu = this.mit().filter(p => Online.tempo.freunde.get(p.id)?.kein).map(p => p.name); if (zu.length) { melde(`Bei ${undListe(zu)} ist das Tempo gesperrt.`, true); return this.zeigen(); }
    if (this.ihre) { if (this.ihre.n === n) return this.antworten(true, true); melde(`Beantworte zuerst die Anfrage von ${Online.wer(this.ihre.von)}.`, true); return this.zeigen(); }
    this.meine = { id: Math.random().toString(36).slice(2, 12), n, ja: new Set(), bis: Date.now() + this.FRIST }; this.sende('frage', this.meine.id, n); this.pruefen(); this.zeigen(); },
  fehlt() { return this.mit().filter(p => !this.meine.ja.has(p.id)); },
  pruefen() { const m = this.meine; if (this.ihre && !Online.da.some(p => p.id === this.ihre.von)) this.ihre = null; if (m && !this.fehlt().length) { this.meine = null; this.stelle(m.n); melde(`Alle sind dabei, Tempo x${m.n}.`); } },
  schluss(text) { const m = this.meine; this.meine = null; this.sende('weg', m.id, m.n); melde(`${text} Es bleibt bei x${tempo}.`, true); this.zeigen(); },
  nehmen(von, d) { if (!laeuft || !g.zusammen || typeof d.id !== 'string' || !/^[a-z0-9]{1,12}$/.test(d.id) || !Number.isInteger(d.n) || d.n < 1 || d.n > 5) return; const m = this.meine, N = Online.wer(von), nein = warum => this.sende('nein', d.id, d.n, { warum });
    if (d.a === 'frage') { if (C()?.keinTurbo) return nein('gesperrt'); if (this.wunsch === d.n) { clearTimeout(this.uhr); this.wunsch = null; this.sende('ja', d.id, d.n); return this.zeigen(); } if (m?.n === d.n || d.n === tempo) return this.sende('ja', d.id, d.n); if (m || this.wunsch !== null || this.ihre && this.ihre.von !== von) return nein('andere'); this.ihre = { von, id: d.id, n: d.n, seit: Date.now(), bis: Date.now() + this.FRIST }; Klang.spiel('ok'); }
    else if (d.a === 'weg') { if (this.ihre?.id === d.id && this.ihre.von === von) this.ihre = null; }
    else if (m?.id === d.id && d.a === 'ja') { m.ja.add(von); this.pruefen(); }
    else if (m?.id === d.id && d.a === 'nein') return this.schluss({ gesperrt: `Bei ${N} ist das Tempo gesperrt.`, andere: 'Ihr habt gleichzeitig etwas anderes angefragt.' }[d.warum] || `${N} hat x${m.n} abgelehnt.`); this.zeigen(); },
  // Kommt das neue Tempo, ist die Anfrage erledigt
  fertig(von) { if (this.ihre?.von === von) this.ihre = null; if (this.meine?.n === tempo) { this.sende('weg', this.meine.id, this.meine.n); this.meine = null; } this.zeigen(); },
  // Liefert true, wenn es etwas zu beantworten gab. Direkt nach dem Erscheinen zählt der Druck noch nicht, er war wohl für etwas anderes gedacht.
  antworten(ja, sofort) { const f = this.ihre; if (!f) return false; if (!sofort && Date.now() - f.seit < 500) return true; if (ja) f.ja = true; else this.ihre = null; this.sende(ja ? 'ja' : 'nein', f.id, f.n); this.zeigen(); return true; },
  tick() { const t = Date.now(); if (this.meine && t > this.meine.bis) { const l = this.fehlt().map(p => p.name); this.schluss(`${undListe(l)} ${l.length > 1 ? 'haben' : 'hat'} nicht geantwortet.`); } if (this.ihre && t > this.ihre.bis + 3000) this.ihre = null; this.zeigen(); },
  zeigen() { let e = $('#tempofrage'); const m = this.meine, f = this.ihre, w = $('#fenster .tempo i'); if (w) w.textContent = `◀ x${this.wunsch ?? m?.n ?? tempo} ▶`; if (this.wunsch === null && !m && !f) { e?.remove(); this.bild = ''; return; } if (!e) { e = el('div', { id: 'tempofrage', role: 'status' }); this.bild = ''; }
    const wo = $('dialog[open]') || document.body; if (e.parentNode !== wo) wo.append(e); const rest = t => Math.max(0, Math.ceil((t - Date.now()) / 1000)), T = f && !f.ja, bild = JSON.stringify([this.wunsch, m?.n, m && this.fehlt().map(p => p.name), f?.id, f?.ja, rest((m || f || {}).bis || 0), Eingabe.geraet, Eingabe.name('tempo'), Eingabe.name('turbo')]); if (bild === this.bild) return; this.bild = bild;
    const knopf = (k, t, ja) => el('button', { className: ja ? 'haupt' : '', tabIndex: -1, onmousedown: x => x.preventDefault(), onclick: () => this.antworten(ja, true) }, el('kbd', { textContent: Eingabe.name(k) }), ' ' + t);
    e.replaceChildren(...(this.wunsch !== null ? [el('b', { textContent: `Tempo x${this.wunsch}` }), el('span', { textContent: this.wunsch === tempo ? 'Das läuft gerade.' : 'Wird gleich angefragt.' })]
      : m ? [el('b', { textContent: `Tempo x${m.n}` }), el('span', { textContent: `Warte auf ${undListe(this.fehlt().map(p => p.name))}, noch ${rest(m.bis)} s` })]
      : [el('b', { textContent: `${Online.wer(f.von)} möchte Tempo x${f.n}` }), ...(T ? [el('div', { className: 'reihe' }, knopf('tempo', 'Annehmen', true), knopf('turbo', 'Ablehnen', false))] : [el('span', { textContent: 'Angenommen. Warte auf die anderen.' })])])); } };
setInterval(() => { if (Tempofrage.meine || Tempofrage.ihre || Tempofrage.wunsch !== null) Tempofrage.tick(); }, 400);
