// Nuzlocke-Fangregel: Nur das erste wilde Pokémon eines Ortes darf gefangen werden. Danach sind dort in jedem Kampf die Bälle weg.
// Gesperrt wird nur in den Beuteln, mit denen der Kampf rechnet. Der Beutel im Spielstand behält seine Bälle. Weil das Spiel nach dem Kampf den Beutel zurückkopiert, legt die App sie danach wieder hinein.
// Die Stellen im Kampf stammen aus Diamant/Perl (BattleSetup und BattleSystem), alles wird vor dem Schreiben am Beutel des Spielstands geprüft.
(function (G) {
  const Z = G.Zugriff || require('./zugriff.js').Zugriff, RAM = 0x400000, at = p => p & RAM - 1;
  const BAELLE = 431, PLAETZE = 15, FEST = [165, 315]; // in Worten: Bälle, davor Basis-Items und TMs, die sich im Kampf nie ändern
  const O = { ergebnis: 0x14, beutel: 0x108, ort: 0x158, zone: 0x15C }, SYSTEM_BEUTEL = 0x58, GEFANGEN = 4;
  const TRAINER = 1, ZU_ZWEIT = 1 << 3, SAFARI = 1 << 5, KEIN_FANG = TRAINER | 1 << 2 | 1 << 7 | 1 << 9 | 1 << 10; // Verbindung, Kampfzone, Park der Freunde, Vorführung

  // Was für ein Kampf läuft, wo und gegen wen? p ist die Stelle aus Welt.kampf
  function lesen(s, f, p) { const art = s.u32(p), gegner = [], teams = [s.u32(p + 8), ...(art & ZU_ZWEIT ? [s.u32(p + 16)] : [])]; for (const t of teams) if (s.zeiger(t)) for (const m of Z.mitglieder(s, t, 'gen4') || []) gegner.push({ pv: m.pv, art: m.art, name: m.name, lv: m.lv });
    const zone = s.u32(p + O.zone), hier = s.u32(s.u32(f.a + 0x1C)), nr = s.u32(p + O.ort); return { art, wild: !(art & KEIN_FANG), safari: !!(art & SAFARI), gegner, zone, hier, nr: zone === hier && nr > 0 && nr < 2000 ? nr : 0 }; }

  // ---- Beutel
  const baelle = (s, b) => Array.from(s.w.subarray((at(b) >> 2) + BAELLE, (at(b) >> 2) + BAELLE + PLAETZE)), leer = l => l.every(x => !(x >>> 16)), sinnvoll = l => l.every(x => (x & 65535) <= 16 && x >>> 16 <= 999);
  const gleich = (s, a, b) => { const x = at(a) >> 2, y = at(b) >> 2; for (let i = FEST[0]; i < FEST[1]; i++) if (s.w[x + i] !== s.w[y + i]) return false; return true; };
  const passt = (s, b, q) => s.zeiger(q) && q !== b && at(q) + 1908 <= RAM && gleich(s, b, q) && sinnvoll(baelle(s, q));
  // Beide Kopien des Kampfs. Stehen sie nicht dort, wo sie sein sollten, wird nach Doppelgängern des Beutels gesucht.
  function kopien(s, f, p, b, suchen) { const app = s.u32(s.u32(f.a) + 4), l = [s.u32(p + O.beutel), s.u32(s.u32(app + 0x1C) + SYSTEM_BEUTEL)].filter(q => passt(s, b, q)); if (l.length > 1 || !suchen) return { l: [...new Set(l)], weg: 'direkt' };
    const w = s.w, a = at(b) >> 2; let k = FEST[0]; while (k < FEST[1] && !w[a + k]) k++; if (k < FEST[1]) { let i = k - 1, n = 0; while ((i = w.indexOf(w[a + k], i + 1)) !== -1 && n++ < 20000) { const q = 0x02000000 + (i - k) * 4; if (passt(s, b, q)) l.push(q); } } return { l: [...new Set(l)], weg: 'gesucht' }; }
  const setze = (s, b, l) => s.w.set(l, (at(b) >> 2) + BAELLE);

  // ---- Verbrauchte Orte, gemeinsam mit den von Hand eingetragenen in challenge.faenge
  const kurz = t => String(t).toLowerCase().normalize('NFKC').replace(/[\s.\-_]+/g, '');
  // Mehrere Karten tragen oft denselben Namen, sie zählen als ein Ort
  function ort(nr, zone, orte) { const n = orte?.[nr]; if (!nr) return { nr: 0, zone, ort: 'Gebiet ' + zone }; return { nr: n ? orte.indexOf(n) : nr, ort: n || 'Ort ' + nr }; }
  const finde = (l, o) => l.find(f => o.nr ? f.nr === o.nr : f.zone !== undefined && f.zone === o.zone) || l.find(f => !f.nr && kurz(f.ort) === kurz(o.ort));
  // Entscheidet über einen wilden Kampf: „erster“, „wieder“ (dasselbe Pokémon nach dem Laden), „doppelt“ oder „gesperrt“
  function urteil(l, o, gegner, besitz) { const f = finde(l, o); if (f) return { f, was: f.status !== 'gefangen' && gegner.some(m => f.pv?.includes(m.pv)) ? 'wieder' : 'gesperrt' }; return { f: null, was: besitz && gegner.every(m => besitz.has(m.art)) ? 'doppelt' : 'erster' }; }
  const eintrag = (o, gegner, status) => ({ ...o, name: gegner.map(m => m.name).join(' oder '), pv: gegner.map(m => m.pv), status });
  // Was vor dieser Version gefangen wurde, verbraucht seinen Ort auch. Starter, Geschenke, Eier und Getauschte nicht.
  function ausBestand(l, mons, orte) { const echte = mons.filter(m => !m.ei && !m.eiOrt), erst = Math.min(...echte.map(m => m.tag)), start = echte.some(m => m.gelaende >= 12) ? null : echte.find(m => m.fangLv === 5 && m.tag === erst), neu = [];
    for (const m of echte.sort((a, b) => a.tag - b.tag)) { if (m === start || m.gelaende >= 12 || !(m.ort > 0 && m.ort < 2000)) continue; const o = ort(m.ort, 0, orte); if (finde(l, o)) continue; const e = eintrag(o, [m], 'gefangen'); l.push(e); neu.push(e); } return neu; }
  G.Fangregel = { O, SYSTEM_BEUTEL, GEFANGEN, lesen, baelle, leer, kopien, setze, ort, finde, urteil, eintrag, ausBestand };
})(typeof window === 'undefined' ? module.exports : window);

// Die Verbindung zum laufenden Spiel. schauen() läuft bei jedem Bild, damit die Bälle weg sind, bevor sich der Beutel öffnen lässt.
if (typeof window !== 'undefined') window.Fang = { k: null, leihe: null, ende: null, fehler: 0,
  moeglich: () => g?.profil === 'diamantperl',
  an() { const c = C(); return !!(c?.nuzlocke && c.einFang) && this.moeglich(); },
  welt() { const L = schirm?.leser; return L?.fund?.f.a && L.s?.b.buffer === emu.Module.HEAPU8.buffer ? { s: L.s, f: L.fund.f } : null; },
  // Nach dem Laden eines Slots gilt nur noch, was jetzt im Speicher steht
  geladen() { Limit.neu(); this.k = this.leihe = this.ende = null; Protokoll.sag('Fangregel', 'Slot geladen oder neu gestartet, alles wird neu geprüft'); hud(); },
  alle(w) { const p = Zugriff.party(w.s, w.f, 'gen4'), team = p && Zugriff.mitglieder(w.s, p, 'gen4') || [], l = p ? Zugriff.boxen(w.s, w.f, 'gen4', p) : null, box = (l || []).filter(q => !Zugriff.istLeer(w.s.b, q)).map(q => Team.box(w.s.b, q, 'gen4')).filter(Boolean); return { team, boxen: !!l, mons: [...team, ...box] }; },
  lernen(w) { const c = C(); c.faenge = c.faenge || []; if (c.fangBestand) return; const a = this.alle(w); if (!a.team.length) return; const tot = c.tote.filter(t => t.roh).map(t => Team.box(Uint8Array.from(atob(t.roh), x => x.charCodeAt(0)), 0, 'gen4')).filter(Boolean), neu = Fangregel.ausBestand(c.faenge, [...a.mons, ...tot], this.orte());
    c.fangBestand = true; Protokoll.sag('Fangregel', 'Bestand übernommen', { boxen: a.boxen, pokemon: a.mons.length, tote: tot.length, orte: neu.map(f => `${f.ort}: ${f.name}`) }); merke(); if (neu.length) { rand(); melde(neu.length === 1 ? `Fangregel: ${neu[0].ort} ist durch ${neu[0].name} schon verbraucht.` : `Fangregel: ${neu.length} Orte sind durch deine bisherigen Fänge schon verbraucht.`); } },
  orte: () => Seelen.orte || null,
  gilt(w) { const c = C(); return c.abBaelle === false || !!c.baelle || Zugriff.baelle(w.s, w.f, 'gen4') === true; },
  schauen() { if (!this.moeglich()) return; const w = this.welt(); if (!w) return; const p = Welt.kampf(w.s, w.f, 'gen4', this.k?.p || 0);
    if (this.k && (p !== this.k.p || w.s.u32(p + 8) !== this.k.gegner)) this.vorbei(w); if (p && !this.k) this.beginn(w, p); if (this.k) this.sperre(w); if (this.leihe && !this.k) this.zurueck(w); },
  beginn(w, p) { if (this.an() && Seelen.orte === undefined) return; const k = Fangregel.lesen(w.s, w.f, p); if (!k.gegner.length) return; this.ende = null; this.k = { ...k, p, gegner: w.s.u32(p + 8), mons: k.gegner, seit: performance.now(), sperren: false, gesperrt: 0 }; this.k.o = Fangregel.ort(k.nr, k.hier, this.orte());
    Protokoll.sag('Begegnung', { wild: k.wild, art: k.art, ort: this.k.o.ort, nr: k.nr, karte: k.zone, karteWelt: k.hier, gegner: k.gegner.map(m => `${m.name} (Nr. ${m.art}, Lv. ${m.lv})`) });
    if (!this.an()) return Protokoll.stand('Fangregel', 'aus'); if (!k.wild) return; this.lernen(w); if (!this.gilt(w)) return Protokoll.sag('Fangregel', 'zählt noch nicht, keine Pokébälle');
    const c = C(), durch = this.verpasst(this.k.o); if (durch && !Fangregel.finde(c.faenge, this.k.o)) { c.faenge.push({ ...this.k.o, name: '', pv: [], status: 'verpasst', durch }); merke(); }
    const doppelt = c.regeln.includes(Vorlagen.NACH.r_doppelt.regel), besitz = doppelt ? new Set([...this.alle(w).mons.map(m => m.art), ...c.tote.map(t => t.art)]) : null, u = Fangregel.urteil(c.faenge, this.k.o, k.gegner, besitz), O = this.k.o.ort, wer = k.gegner.map(m => m.name).join(' oder ');
    Protokoll.sag('Fangregel', u.was, u.f ? { eintrag: u.f.name, status: u.f.status } : {}); this.k.was = u.was; this.k.f = u.f;
    if (u.was === 'erster') { c.faenge.push(this.k.f = { ...Fangregel.eintrag(this.k.o, k.gegner, 'offen'), zeit: Date.now() }); merke(); rand(); melde(`Erster Encounter, ${O}: Nur ${wer} darfst du hier fangen.`, false, 7000); }
    else if (u.was === 'wieder') melde(`${O}: ${wer} ist dein erster Encounter und darf gefangen werden.`, false, 6000);
    else if (u.was === 'doppelt') melde(`${O}: ${wer} hast du schon. Doppelte zählen nicht, der Ort bleibt offen.`, false, 7000);
    else { this.k.sperren = true; const v = u.f.durch ? `, weil ${u.f.durch} dort nichts gefangen hat` : u.f.name ? ` (${u.f.name})` : ''; melde(k.safari ? `${O} ist schon verbraucht${v}. Safaribälle kann die App nicht sperren, wirf hier bitte keine.` : `${O} ist schon verbraucht${v}. In diesem Kampf hast du keine Bälle.`, true); } hud(); },
  // Beim Soul Link gilt streng: Hat einer der Freunde seinen ersten Encounter hier verpasst, ist der Ort für alle verbraucht. Liefert, wer es war, solange man hier selbst noch nichts hat.
  verpasst(o) { if (!link || !C()?.soullink) return ''; const k = SoulLink.kennung(o.ort, o.nr); if (link.spieler[ich()].faenge.some(f => f.ortId === k)) return ''; return undListe(partner().alle.filter(p => p.faenge.some(f => f.ortId === k && f.status === 'verpasst')).map(p => p.name)); },
  // Kommt diese Nachricht mitten im Kampf, sind die Bälle ab sofort weg
  nachsehen() { const k = this.k; if (!this.an() || !k?.wild || k.safari || k.sperren || !k.was) return; const durch = this.verpasst(k.o); if (!durch) return; const l = C().faenge; if (k.f && l.includes(k.f)) Object.assign(k.f, { status: 'verpasst', durch }); else l.push(k.f = { ...k.o, name: '', pv: [], status: 'verpasst', durch }); Object.assign(k, { sperren: true, was: 'gesperrt', suche: 0, offen: false }); Protokoll.sag('Fangregel', 'mitten im Kampf gesperrt', durch); merke(); rand(); melde(`${durch} hat in ${k.o.ort} nichts gefangen. Der Ort ist für euch alle verbraucht, du hast in diesem Kampf keine Bälle mehr.`, true); },
  // Den eigenen verpassten Encounter erfahren die Freunde über den Soul Link. Ihr Pokémon von dort muss dann weg.
  verpasstMelden(o) { if (!link || !C()?.soullink || !SoulLink.ortId(o.ort) || link.spieler[ich()].faenge.some(f => f.ortId === SoulLink.kennung(o.ort, o.nr))) return; const war = partner().faenge.filter(f => f.ortId === SoulLink.kennung(o.ort, o.nr) && f.status === 'lebt').map(f => f.name); SoulLink.fang(link, ich(), { ort: o.ort, nr: o.nr, status: 'verpasst' }); linkSichern(); return war; },
  // Hält die Bälle während des ganzen Kampfs weg und gibt sie zurück, wenn der Ort mitten im Kampf freigegeben wird
  sperre(w) { const k = this.k, b = Zugriff.beutel(w.s, w.f); if (!k.wild || k.safari || !b) { if (k.sperren && !k.safari) this.klappt(false, 'Beutel nicht gefunden'); return; } const hat = Fangregel.baelle(w.s, b), t = performance.now(); if (Fangregel.leer(hat)) return;
    if (!k.sperren) { if (k.offen || !this.an() && !k.gesperrt && t - k.seit > 3000) return; const sucht = k.gesperrt > 0 && t - (k.suche || 0) > 500; if (sucht) k.suche = t; const { l } = Fangregel.kopien(w.s, w.f, k.p, b, sucht); for (const q of l) if (Fangregel.leer(Fangregel.baelle(w.s, q))) { Fangregel.setze(w.s, q, hat); Protokoll.sag('Fangsperre', 'Bälle im Kampf zurückgegeben'); } this.leihe = null; if (l.length > 1) k.offen = true; return; }
    const suchen = t - (k.suche || k.seit) > 1500 && k.gesperrt < 2; if (suchen) k.suche = t; const { l, weg } = Fangregel.kopien(w.s, w.f, k.p, b, suchen); let neu = 0; for (const q of l) if (!Fangregel.leer(Fangregel.baelle(w.s, q))) { Fangregel.setze(w.s, q, new Array(15).fill(0)); neu++; }
    if (neu) Protokoll.sag('Fangsperre', { gesperrt: neu, beutel: l.length, weg, baelle: hat.filter(x => x >>> 16).map(x => `${x >>> 16}x Nr. ${x & 65535}`) }); if (l.length) this.leihe = hat; k.gesperrt = Math.max(k.gesperrt, l.length); this.klappt(k.gesperrt > 1, 'Beutel des Kampfs nicht gefunden'); },
  klappt(ja, warum) { const k = this.k; if (ja || k.gewarnt || performance.now() - k.seit < 6000) return; k.gewarnt = true; Protokoll.sag('Fangsperre', 'klappt nicht:', warum); melde(`Die App konnte deine Bälle nicht sperren. ${k.o.ort} ist verbraucht, fang hier bitte nichts mehr.`, true); },
  vorbei(w) { const k = this.k; this.k = null; Protokoll.sag('Kampf vorbei', { ergebnis: w.s.u32(k.p + Fangregel.O.ergebnis), sekunden: Math.round((performance.now() - k.seit) / 1000) }); if (k.was) this.ende = k; hud(); },
  // Das Spiel hat den leeren Beutel aus dem Kampf in den Spielstand kopiert, also sofort wieder auffüllen
  zurueck(w) { const b = Zugriff.beutel(w.s, w.f); if (!b || !Fangregel.leer(Fangregel.baelle(w.s, b))) return; Fangregel.setze(w.s, b, this.leihe); Protokoll.sag('Fangsperre', 'Bälle zurück im Beutel'); this.leihe = null; },
  // Einmal pro Sekunde, sobald man wieder frei herumläuft: Wurde es gefangen?
  pruefen(z) { if (!this.an() || !z?.frei) return; const w = this.welt(), c = C(); if (!w || Seelen.orte === undefined) return; if (Seelen.ruhe > 1) { this.lernen(w); if (!this.k) this.leihe = null; } if (Seelen.ruhe < 2 || this.k) return; const alt = c.faenge.find(f => f.status === 'offen'), k = this.ende || alt && { was: 'erster', f: alt, o: alt, mons: alt.pv.map(pv => ({ pv })) }; if (!k) return; this.ende = null;
    const m = this.alle(w).mons.find(m => k.mons.some(x => x.pv === m.pv)), O = k.o.ort; Protokoll.sag('Fang geprüft', { ort: O, gefangen: m?.name || false, war: k.was });
    if (k.was === 'gesperrt') { if (m) alarm('Nicht erlaubt', `${O} war schon verbraucht. ${m.name} darf nicht mitkämpfen, lass es bitte frei oder leg es in die Box.`); return; }
    if (k.was === 'doppelt') { if (!m) return; if (!Fangregel.finde(c.faenge, k.o)) c.faenge.push(Fangregel.eintrag(k.o, [m], 'gefangen')); } else { if (!c.faenge.includes(k.f)) return; k.f.status = m ? 'gefangen' : 'verpasst'; if (m) k.f.name = m.name; }
    const mit = !m && this.verpasstMelden(k.f || k.o); merke(); rand(); melde(m ? `${m.name} gefangen. ${O} ist damit verbraucht.` : mit?.length ? `${O} ist jetzt für euch alle verbraucht. ${undListe(mit)} von dort ${mit.length > 1 ? 'müssen' : 'muss'} auch weg.` : `${O} ist jetzt ${link && C().soullink ? 'für euch alle ' : ''}verbraucht, hier ${link && C().soullink ? 'könnt ihr' : 'kannst du'} nichts mehr fangen.`, false, 7000); },
  weg(i) { const c = C(), [f] = c.faenge.splice(i, 1), l = link?.spieler[ich()].faenge, e = l?.findIndex(x => x.status === 'verpasst' && x.ortId === SoulLink.kennung(f.ort, f.nr)); if (e >= 0) { l.splice(e, 1); linkSichern(); } if (this.k?.wild && Fangregel.finde([f], this.k.o)) Object.assign(this.k, { suche: 0, sperren: false, offen: false, was: 'doppelt' }); Protokoll.sag('Fangregel', 'freigegeben', f.ort); },
  text: f => `${f.ort}: ${f.name || 'nichts'}` + (f.durch ? `, ${f.durch} hat dort nichts gefangen` : f.status === 'verpasst' ? ', nicht gefangen' : f.status === 'offen' ? ', noch offen' : ''),
  zeile() { const k = this.k; return this.an() && k?.was && el('small', { className: k.sperren ? 'zuhoch' : '', textContent: k.sperren ? `${k.o.ort}: verbraucht` : `${k.o.ort}: Fang erlaubt` }); } };
