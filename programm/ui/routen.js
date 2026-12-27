// Routen-Übersicht: Wo ist noch ein Fang frei, was wurde wo gefangen? Beim Soul Link mit den Fängen der Partner.
(function (G) {
  const SL = G.SoulLink || require('./soullink.js').SoulLink, FR = G.Fangregel || require('./fangregel.js').Fangregel;
  // Alle Orte mit wilden Pokémon in Diamant und Perl: Nummer des Fangorts, dahinter die Karten, die dazugehören. Beide Editionen und alle Sprachen sind hier gleich.
  const KARTEN = '1:411;5:442;7:33;9:65;11:120;13:150;15:172;16:342;17:343;18:344;19:345,346;20:347,349;21:350;22:353;23:354;24:356-361;25:362,363;26:365,366;27:367,371;28:373;29:380;30:382;31:383;32:385;33:388;34:391;35:467;36:392;37:395;38:468;39:399;40:400;41:469;42:403;43:406;44:407;45:471;46:198,199;47:200;48:203;49:204;50:207-219;52:504-509;53:225,227-242,515;54:244-249;57:254;59:258,259;61:267;62:271-273,518-531;64:278-283;65:284,285;66:286,512;67:513;68:287;69:288-294;70:295-303;73:336;74:340;76:311,312;77:315;78:318;83:457;84:262-264';
  const NUR_WASSER = new Set([1, 5, 7, 9, 11, 13, 15, 34, 35, 38, 83]); // dort gibt es nur mit Angel oder Surfer etwas
  const ORTE = KARTEN.split(';').map(x => { const [nr, k] = x.split(':'); return { nr: +nr, karten: k.split(',').flatMap(b => { const [a, e = a] = b.split('-').map(Number); return Array.from({ length: e - a + 1 }, (_, i) => a + i); }) }; });
  // Erst die Routen, dann alles andere, so wie das Spiel sie zählt
  const REIHE = [...ORTE.filter(o => o.nr >= 16 && o.nr <= 45), ...ORTE.filter(o => o.nr > 45), ...ORTE.filter(o => o.nr < 16)];
  // d: { orte: Namen aus der ROM, faenge: aus der Challenge, ich: Fänge aus dem Soul Link oder null, er: Liste mit den Fängen jedes Partners oder null, tote: Friedhof, karte: wo man gerade steht }
  // Jede Seite ist null (noch frei) oder { name, status }, status ist gefangen, tot, verpasst oder offen
  function liste({ orte, faenge = [], ich, er, tote = [], karte = -1 }) {
    const zeilen = [], tot = f => tote.some(t => f.pv?.some(p => t.key?.startsWith(p.toString(16) + '-')) || !f.pv && t.name === f.name);
    const vonLink = f => f && { name: f.status === 'verpasst' ? '' : f.name, status: f.status === 'lebt' ? 'gefangen' : f.status }, vonHier = f => f && { name: f.name, status: f.status === 'verpasst' || f.status === 'offen' ? f.status : tot(f) ? 'tot' : 'gefangen' };
    const inLink = (l, o) => l?.find(f => f.ortId === SL.kennung(o.ort, o.nr, o.n, o.geschenk) || !f.nr && !f.geschenk && !o.geschenk && !(f.n > 1) && !(o.n > 1) && SL.ortId(f.ort) === SL.ortId(o.ort)), benutzt = new Set();
    const zeile = (o, hier, wasser) => { const a = o.n > 1 || o.geschenk ? null : FR.finde(faenge, o), b = inLink(ich, o), c = (er || []).map(l => inLink(l, o)); for (const x of [a, b, ...c]) if (x) benutzt.add(x); return { ort: SL.ortText(o), nr: o.nr, hier, wasser, ich: vonLink(b) || vonHier(a) || null, er: c.map(f => vonLink(f) || null) }; };
    for (const { nr, karten } of REIHE) { const o = FR.ort(nr, 0, orte), hier = karten.includes(karte), schon = zeilen.find(z => z.nr === o.nr); if (schon) { schon.hier ||= hier; schon.wasser &&= NUR_WASSER.has(nr); continue; } zeilen.push(zeile(o, hier, NUR_WASSER.has(nr))); }
    // Feste Begegnungen und von Hand Eingetragenes stehen an Orten, die oben fehlen
    for (const f of [...faenge, ...(ich || []), ...(er || []).flat()]) if (!benutzt.has(f) && f.ortId !== 'starter') zeilen.push(zeile({ nr: f.nr || 0, zone: f.zone, ort: f.ort, n: f.n, geschenk: f.geschenk }, false, false));
    return zeilen; }
  G.Routen = { ORTE, liste };
})(typeof window === 'undefined' ? module.exports : window);

if (typeof window !== 'undefined') Object.assign(window.Routen, { filter: 'Alle',
  mitLink: () => !!(link && C()?.soullink), da() { return g?.profil === 'diamantperl' && (Fang.an() || this.mitLink()); },
  daten() { const c = C(), w = Fang.welt(), L = this.mitLink(); return this.liste({ orte: Seelen.orte, faenge: c.einFang ? c.faenge : [], ich: L ? link.spieler[ich()].faenge : null, er: L ? partner().alle.map(p => p.faenge) : null, tote: c.tote, karte: w ? w.s.u32(w.s.u32(w.f.a + 0x1C)) : -1 }); },
  seite() { const z = this.daten(), L = this.mitLink(), frei = z.filter(x => !x.ich), P = L ? partner().alle.map(p => p.name || 'Partner') : [], FILTER = { Alle: () => true, Frei: x => !x.ich, Verbraucht: x => x.ich }, hier = z.find(x => x.hier);
    const wer = f => f ? el('span', { className: f.status === 'tot' ? 'aus' : f.status === 'verpasst' ? 'leise' : '', textContent: f.status === 'verpasst' ? (f.name ? f.name + ', nicht gefangen' : 'Nichts gefangen') : f.name + (f.status === 'offen' ? ', noch offen' : '') }) : el('span', { className: 'frei', textContent: 'Frei' });
    const zeigen = z.filter(FILTER[this.filter]), reiter = el('div', { className: 'reiter', role: 'tablist' }, ...Object.keys(FILTER).map(n => { const b = el('button', { role: 'tab', textContent: `${n} ${z.filter(FILTER[n]).length}`, onclick: () => { this.filter = n; this.seite(); $('#fenster [aria-selected=true]').focus(); } }); b.setAttribute('aria-selected', n === this.filter); return b; }));
    seite('Routen', reiter, el('div', { className: 'seite' }, hier && el('p', {}, 'Du bist hier: ', el('b', { textContent: hier.ort }), hier.ich ? ', schon verbraucht.' : ', noch ein Fang frei.'), el('p', { className: 'leise', textContent: `Noch ${frei.length} von ${z.length} Orten frei. „Nur Wasser“ heißt, dort brauchst du Angel oder Surfer.` }),
      zeigen.length ? el('div', { className: 'routen' + (P.length ? ' zwei' : ''), style: `--n:${P.length + 1}` }, el('b', { textContent: 'Ort' }), el('b', { textContent: L ? 'Du' : 'Pokémon' }), ...P.map(n => el('b', { textContent: n })), ...zeigen.flatMap(x => [el('span', { className: x.hier ? 'hier' : '' }, x.ort, x.wasser && el('small', { textContent: 'Nur Wasser' })), wer(x.ich), ...x.er.map(wer)].filter(Boolean))) : el('p', { textContent: this.filter === 'Frei' ? 'Alle Orte sind verbraucht.' : 'Noch kein Ort ist verbraucht.' })));
    $('#fenster [aria-selected=true]').focus(); } });
