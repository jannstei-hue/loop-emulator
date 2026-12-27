// Was macht der Freund gerade? Jeder schickt seinen Ort und was er tut, sobald sich daran etwas ändert. Zu sehen ist das unter seinem Namen im Spiel und in der Lobby.
(function (G) {
  const TEXT = { frei: '', kampf: 'im Kampf', trainer: 'im Trainerkampf', zusammen: 'im gemeinsamen Kampf', menue: 'im Menü', wartet: 'wartet', pause: 'macht Pause' };
  const sauber = d => d && typeof d === 'object' && Object.hasOwn(TEXT, d.a) ? { a: d.a, o: typeof d.o === 'string' ? d.o.replace(/[\x00-\x1f\x7f\u200b-\u200f\u2028-\u202f\u2066-\u2069]/g, '').trim().slice(0, 40) : '' } : null;
  const inWorten = (l, viele) => { if (!l) return ''; const t = [l.o, TEXT[l.a] + (l.a === 'wartet' && !viele ? ' auf dich' : '')].filter(Boolean).join(', ') || 'unterwegs'; return t[0].toUpperCase() + t.slice(1); };
  // Zu welchem Ort gehört eine Karte? Diamant und Perl haben dafür eine Tabelle im Speicher, 24 Byte je Karte, eins davon ist die Nummer des Ortsnamens.
  // Wo sie liegt, hängt von Sprache und Edition ab. Gesucht wird sie deshalb mit den Orten, die schon bekannt sind. b: Hauptspeicher, orte: Routen.ORTE. Liefert den Anfang oder -1.
  const BREIT = 24, KARTEN = 559;
  function tabelle(b, orte) { const paare = orte.flatMap(o => o.karten.map(k => [k * BREIT, o.nr])), n = paare.length, probe = paare.filter((_, i) => i % Math.ceil(n / 12) === 0); let bester = -1, treffer = n * .85;
    for (let p = 0, ende = Math.min(0x180000, b.length - KARTEN * BREIT); p < ende; p++) { let fehlt = 0; for (const [w, nr] of probe) if (b[p + w] !== nr && ++fehlt > 3) break; if (fehlt > 3) continue; let t = 0; for (const [w, nr] of paare) if (b[p + w] === nr) t++; if (t > treffer) { treffer = t; bester = p; } }
    return bester; }
  // Die Nummer des Orts, 0 wenn sie sich nicht sagen lässt
  const ortNr = (b, anfang, zone, orte) => anfang >= 0 && zone >= 0 && zone < KARTEN ? b[anfang + zone * BREIT] : orte.find(o => o.karten.includes(zone))?.nr || 0;
  G.Lage = { TEXT, sauber, inWorten, tabelle, ortNr };
})(typeof window === 'undefined' ? module.exports : window);

if (typeof window !== 'undefined') Object.assign(window.Lage, { leute: new Map(), meine: { a: 'menue', o: '' }, gesendet: '', anfang: -1, versuche: 0, naechste: 0, stelle: 0, weg: 0,
  start() { setInterval(() => { try { if (!laeuft || !Online.verbunden) return; this.meine = this.lesen(); this.sagen(); } catch (e) { console.error(e); } }, 1000); },
  // Ort und Tätigkeit aus dem eigenen Spiel. Beim Wechsel zwischen zwei Bildschirmen bleibt kurz stehen, was vorher galt.
  lesen() { const alt = this.meine, o = this.ort() ?? alt.o, D = Duell.jetzt?.art, j = performance.now(); if (D === 'wartet' || Story.jetzt) return { a: 'wartet', o }; if (D) return { a: 'zusammen', o }; if (emu.paused || $('#fenster').open) return { a: 'pause', o };
    if (Online.ich) { this.weg = 0; this.stelle = 0; return { a: 'frei', o }; } const L = Online.leser, k = this.stelle = L?.fund ? L.kampf(emu.Module.HEAPU8, this.stelle) : 0; if (k) { this.weg = j; return { a: L.welt.art === 'gen4' && L.s.u32(k) & 1 ? 'trainer' : 'kampf', o }; }
    this.weg ||= j; return { a: j - this.weg > 2500 ? 'menue' : alt.a === 'pause' ? 'frei' : alt.a, o }; },
  ort() { const z = Online.ich?.zone, L = Online.leser, namen = Seelen.orte; if (z === undefined || L?.welt.id !== 'diamantperl' || !namen || !L.s) return undefined; const j = performance.now();
    if (this.anfang < 0 && this.versuche < 5 && j > this.naechste) { this.versuche++; this.naechste = j + 15000; this.anfang = this.tabelle(L.s.b, Routen.ORTE); Protokoll.stand('Ortstabelle', this.anfang < 0 ? 'nicht gefunden' : this.anfang.toString(16)); } return namen[this.ortNr(L.s.b, this.anfang, z, Routen.ORTE)] || ''; },
  sagen(immer) { if (!g?.zusammen || !Online.verbunden) return; const k = JSON.stringify(this.meine); if (!immer && k === this.gesendet) return; this.gesendet = k; box.netzSenden('sicher', { t: 'lage', ...this.meine }).catch(e => console.error(e)); },
  nehmen(von, d) { const l = this.sauber(d); if (!l) return; this.leute.set(von, l); this.malen(); },
  aufraeumen() { for (const id of this.leute.keys()) { const p = Online.st.spieler.find(p => p.id === id); if (!p?.da) this.leute.delete(id); } },
  text(id) { const p = Online.st.spieler.find(p => p.id === id); return p?.da && p.info.lage === 'spielt' ? this.inWorten(this.leute.get(id), Online.da.length > 1) : ''; },
  zeile(id, art, davor = '') { const e = el(art, { className: 'lage', textContent: davor + this.text(id) }); e.dataset.lage = id; return e; },
  malen() { Online.marke(); for (const e of document.querySelectorAll('.spieler [data-lage],#freund [data-lage]')) e.textContent = this.text(e.dataset.lage); } });
