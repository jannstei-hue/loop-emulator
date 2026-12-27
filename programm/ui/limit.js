// Level-Limit: Hat ein Pokémon das Limit erreicht, bekommt es keine Erfahrung mehr, bis der nächste Orden da ist. Darunter läuft alles normal, nur über das Limit hinaus geht es nicht.
// Das Spiel schreibt die neue Erfahrung in das Team, mit dem der Kampf rechnet, zeigt „… erhält EP“ an und schaut erst danach, ob sie für ein Level reicht. In dieser Pause nimmt die App weg, was zu viel ist.
// Level und Werte rührt sie nie an. Wer schon über dem Limit ist, bleibt, wie er ist. Das Spielstand-Team bekommt nach dem Kampf wie immer die Kopie aus dem Kampf.
(function (G) {
  const T = G.Team || require('./team.js').Team, RAM = 0x400000, at = p => p & RAM - 1, L = 236, W = 36; // Bis Wort 36 stehen Erfahrung, Level und Lebenspunkte
  const FOLGE = ['ABCD','ABDC','ACBD','ACDB','ADBC','ADCB','BACD','BADC','BCAD','BCDA','BDAC','BDCA','CABD','CADB','CBAD','CBDA','CDAB','CDBA','DABC','DACB','DBAC','DBCA','DCAB','DCBA'];
  const kette = (b, k) => { for (let i = 8; i < 136; i += 2) { k = (Math.imul(k, 0x41C64E6D) + 0x6073) >>> 0; b[i] ^= k >>> 16 & 255; b[i + 1] ^= k >>> 24; } };
  // Dasselbe Pokémon mit anderer Erfahrung, null wenn etwas nicht stimmt
  function mitEp(roh, ep) { const alt = T.lesen(roh, 0, 'gen4'); if (!alt || !Number.isInteger(ep) || ep < 0) return null; const b = roh.slice(0, L); kette(b, b[6] | b[7] << 8); const a = 8 + FOLGE[(alt.pv >>> 13 & 31) % 24].indexOf('A') * 32 + 8; for (let i = 0; i < 4; i++) b[a + i] = ep >>> i * 8 & 255;
    let s = 0; for (let i = 8; i < 136; i += 2) s = s + (b[i] | b[i + 1] << 8) & 65535; b[6] = s & 255; b[7] = s >> 8; kette(b, s); const neu = T.lesen(b, 0, 'gen4'); return neu && neu.ep === ep && neu.key === alt.key && neu.lv === alt.lv ? b : null; }
  // Mehr Erfahrung darf es nicht haben, Infinity heißt ohne Grenze. alt ist, was vorher gemerkt wurde, kurve die Wachstumsart dieser Art
  function grenze(m, level, kurve, alt) { if (m.ei || !level) return Infinity; if (m.lv >= level) return alt?.lv === m.lv ? Math.min(alt.ep, m.ep) : m.ep; return alt?.gut ? T.abLevel(kurve, level) : Infinity; }

  class Waechter {
    constructor() { this.neu(); }
    neu() { this.mons = new Map(); this.bild = []; this.wache = []; }
    // Läuft nach jedem gerechneten Bild. party: das Team, mit dem der Kampf rechnet. regel(m) liefert { level, kurve } oder { ep } oder null
    // Zurück kommt, wem etwas abgezogen wurde: [{ m, von, auf }]
    schauen(s, party, regel) { const n = s.u32(party + 4), l = []; this.hueten(s); if (s.u32(party) !== 6 || n < 1 || n > 6 || at(party) + 8 + 6 * L > RAM) return l;
      for (let i = 0; i < n; i++) { const p = at(party) + 8 + i * L, w = p >> 2, b = this.bild[i]; if (b?.fertig) { let k = 0; while (k < W && s.w[w + k] === b.w[k]) k++; if (k === W) continue; }
        const m = T.lesen(s.b, p, 'gen4'); if (!m) continue; const r = regel(m); if (!r) { this.bild[i] = null; continue; } let alt = this.mons.get(m.pv); const g = r.ep !== undefined ? r.ep : grenze(m, r.level, r.kurve, alt = this.alt(m, r, alt));
        if (alt && r.level && alt.lv < r.level && m.lv > r.level) this.durch = m; // sollte nie vorkommen, fürs Protokoll
        if (m.ep > g) { // Erst schreiben, wenn der Wert ein Bild lang steht. Dann ist das Spiel mit dem Pokémon fertig und zeigt seinen Text.
          if (b?.ep !== m.ep) { this.bild[i] = { ep: m.ep }; this.merken(m, alt); continue; }
          const neu = mitEp(s.b.slice(p, p + L), g); if (!neu) continue; s.b.set(neu, p); this.wache.push({ p, pv: m.pv, roh: neu, noch: 300, faul: 0 }); l.push({ m, von: m.ep, auf: g }); m.ep = g; }
        this.merken(m, alt); this.bild[i] = { fertig: true, w: s.w.slice(w, w + W) }; } return l; }
    alt(m, r, a = { lv: m.lv, ep: m.ep, gut: false }) { return a.gut ? a : { ...a, gut: T.fortschritt(a.ep, a.lv, r.kurve) !== null }; }
    // Die Grenze gilt nur, solange das Level gleich bleibt. Ob die Kurve zu diesem Pokémon passt, zeigt sich am ersten Wert, danach kann die Erfahrung kurz vorauslaufen.
    merken(m, alt) { if (alt) this.mons.set(m.pv, { lv: m.lv, ep: alt.lv === m.lv ? Math.min(alt.ep, m.ep) : m.ep, gut: alt.gut }); }
    // Hätte das Spiel genau beim Schreiben selbst an diesem Pokémon gearbeitet, wäre es danach unlesbar. Dann kommt sofort die heile Fassung zurück.
    hueten(s) { this.wache = this.wache.filter(w => { if ((s.w[w.p >> 2] >>> 0) !== w.pv || !--w.noch) return false; if (T.lesen(s.b, w.p, 'gen4')) { w.faul = 0; return true; } if (++w.faul < 3) return true; s.b.set(w.roh, w.p); this.gerettet = (this.gerettet || 0) + 1; return false; }); }
  }
  // Wie viele Ziele sind mit so vielen Orden geschafft? Bei einer selbst geänderten Liste zählen die Namen, null heißt: nicht zu sagen
  function ziele(caps, vorlage, orden, champ) { if (champ && caps.length) return caps.length; if (caps.length === vorlage.length) return Math.min(orden, caps.length); const namen = new Set(vorlage.slice(0, orden).map(x => x.name)); let n = null; caps.forEach((x, i) => { if (namen.has(x.name)) n = i + 1; }); return orden ? n : 0; }
  // Welches Ziel gilt jetzt? war: das bisher aus den Orden abgeleitete. Von Hand Abgehaktes bleibt, ein geladener älterer Stand nimmt nur zurück, was die App selbst weitergeschaltet hat.
  const stufe = (jetzt, war, neu) => neu > (war ?? 0) ? Math.max(jetzt, neu) : war !== undefined && neu < war && jetzt === war ? neu : jetzt;
  G.LimitKern = { mitEp, grenze, Waechter, ziele, stufe };
})(typeof window === 'undefined' ? module.exports : window);

if (typeof window !== 'undefined') window.Limit = { w: new LimitKern.Waechter(), p: 0, gesagt: new Set(), fehler: 0,
  moeglich: () => ['diamantperl', 'platin'].includes(Welt.weltVon(g)?.id),
  ziel() { const c = C(); return c?.cap && c.caps[c.orden] || null; },
  // Im gemeinsamen Kampf rechnet der Host für alle. Für die Pokémon des Freundes gilt dessen Limit, siehe fuerFreund.
  regel(m, z, D) { if (D?.m.gast.some(x => x.pv === m.pv)) { const ep = D.m.grenzen?.get(m.pv); return ep === undefined ? null : { ep }; } return z && { level: z.level, kurve: wachstum?.[m.art] }; },
  schauen() { const D = Duell.jetzt?.art === 'kampf' ? Duell.jetzt : null, z = this.ziel(), v = z?.level; if (v !== this.level) { this.level = v; this.w.neu(); } if (!z && !D || !this.moeglich()) return; const W = Fang.welt(); if (!W) return;
    const p = Welt.kampf(W.s, W.f, 'gen4', this.p); if (p !== this.p) { this.p = p; this.w.neu(); } if (!p) return; const k = Attacken.system(W.s, W.f, p), team = k && W.s.u32(k.y + DuellKern.K.team); if (!k || !W.s.zeiger(team)) return;
    for (const x of this.w.schauen(W.s, team, m => this.regel(m, z, D))) { this.balken(W.s, k, x); Protokoll.sag('Level-Limit', { name: x.m.name, lv: x.m.lv, von: x.von, auf: x.auf, limit: v ?? 'Freund' }); const s = x.m.key + '/' + v; if (z && !this.gesagt.has(s) && !D?.m.gast.some(q => q.pv === x.m.pv)) { this.gesagt.add(s); melde(`Level-Limit ${v}: Mehr EP bekommt ${x.m.name} erst nach „${z.name}“.`, false, 6000); } }
    if (this.w.durch) { Protokoll.sag('Level-Limit', 'trotzdem über das Limit gestiegen', { name: this.w.durch.name, lv: this.w.durch.lv, ep: this.w.durch.ep, kurve: wachstum?.[this.w.durch.art] ?? null }); this.w.durch = null; }
    if (this.w.gerettet) { Protokoll.sag('Level-Limit', 'Pokémon wiederhergestellt', this.w.gerettet); this.w.gerettet = 0; } },
  // Der Balken unten im Kampf liest aus einer eigenen Kopie
  balken(s, k, x) { for (let i = 0; i < k.n; i += 2) { const a = k.c + Attacken.O.mons + i * Attacken.LEN; if (s.u32(a + 0x68) === x.m.pv && s.u32(a + 0x64) === x.von) s.w[(a & 0x3FFFFF) + 0x64 >> 2] = x.auf; } },
  neu() { this.w.neu(); this.p = 0; },
  // Für den Host: höchste erlaubte Erfahrung je Pokémon, -1 ohne Grenze
  fuerFreund(l) { const z = this.ziel(); return l.map(b => { const m = z && this.moeglich() && DuellKern.lesen(b), k = m && wachstum?.[m.art], e = m ? LimitKern.grenze(m, z.level, k, { lv: m.lv, ep: m.ep, gut: Team.fortschritt(m.ep, m.lv, k) !== null }) : Infinity; return Number.isFinite(e) ? e : -1; }); },
  vomFreund(mons, x) { return new Map(Array.isArray(x) && x.length === mons.length ? mons.map((b, i) => [DuellKern.pvVon(b), x[i]]).filter(([, e]) => Number.isInteger(e) && e >= 0) : []); },
  // Orden und Sieg über den Champ schalten das Limit weiter
  orden(n, champ) { const c = C(); if (!c?.cap || !this.moeglich()) return; const neu = LimitKern.ziele(c.caps, Profile.caps(g), n, champ); if (neu === null || neu === c.capOrden) return; const o = LimitKern.stufe(c.orden, c.capOrden, neu), auf = o > c.orden, war = o !== c.orden; Object.assign(c, { capOrden: neu, orden: o }); merke(); if (!war) return;
    wegGewarnt.clear(); const z = this.ziel(); Protokoll.sag('Level-Limit', { orden: n, limit: z?.level ?? 'keins' }); melde(z ? `${auf ? 'Neuer Orden!' : 'Älterer Stand:'} Das Level-Limit ist jetzt ${z.level}, bis ${z.name}.` : 'Alles geschafft, es gibt kein Level-Limit mehr.', false, 6000); rand(); } };
