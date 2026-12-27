// Liest das Team aus Pokémon-Spielen für den DS. Verfahren (siehe profile.js): "gen5" für Schwarz/Weiß und Nachfolger, "gen4" für Diamant, Perl, Platin, HeartGold und SoulSilver.
// Erst aus dem Spielstand, danach wird dieselbe Stelle live im Arbeitsspeicher gesucht.
(function (g) {
  const LEN = 220, OFF = 0x18E08, LAENGE = { gen4: 236, gen5: LEN };
  // Zeichen ab 0x121 in Generation 4, _ steht für unbenutzte
  const ZEICHEN4 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyzÀÁÂ_Ä__ÇÈÉÊËÌÍÎÏ_ÑÒÓÔ_Ö×_ÙÚÛÜ__ßàáâ_ä__çèéêëìíîï_ñòóô_ö÷_ùúûü___Œœ__ªº__ʳ¥¡¿!?,.…·/‘\'“”„«»()♂♀+-*#=_~:;♠♣♥♦★◎○□△◇@♪%☀☁☂☃____⤴⤵_ ';
  const ORD = ['ABCD','ABDC','ACBD','ACDB','ADBC','ADCB','BACD','BADC','BCAD','BCDA','BDAC','BDCA','CABD','CADB','CBAD','CBDA','CDAB','CDBA','DABC','DACB','DBAC','DBCA','DCAB','DCBA'];
  function lesen(m, p, art_ = 'gen5') {
    const LEN = LAENGE[art_]; if (p < 0 || p + LEN > m.length) return null;
    const u16 = o => m[o] | m[o + 1] << 8, u32 = o => (u16(o) | u16(o + 2) << 16) >>> 0;
    const pv = u32(p), chk = u16(p + 6); if (!pv || u16(p + 4)) return null;
    const d = new Uint8Array(LEN); let s = chk, sum = 0;
    const next = x => (Math.imul(x, 0x41C64E6D) + 0x6073) >>> 0;
    for (let i = 8; i < 136; i += 2) { s = next(s); const v = u16(p + i) ^ (s >>> 16); d[i] = v & 255; d[i + 1] = v >> 8; sum = (sum + v) & 65535; }
    if (sum !== chk) return null;
    s = pv; for (let i = 136; i < LEN; i += 2) { s = next(s); const v = u16(p + i) ^ (s >>> 16); d[i] = v & 255; d[i + 1] = v >> 8; }
    const ord = ORD[((pv >>> 13) & 31) % 24], bl = c => 8 + ord.indexOf(c) * 32, r = o => d[o] | d[o + 1] << 8;
    const A = bl('A'), B = bl('B'), C = bl('C'), art = r(A), lv = d[0x8C], hp = r(0x8E), max = r(0x90);
    if (!art || art > 649 || lv < 1 || lv > 100 || !max || max > 999 || hp > max) return null;
    let name = ''; for (let i = 0; i < 11; i++) { const c = r(C + i * 2); if (c === 0xFFFF || !c) break; name += art_ === 'gen4' ? ZEICHEN4[c - 0x121] || '?' : String.fromCharCode(c); }
    const D = bl('D'), nr = (o, neu) => art_ === 'gen4' && r(o) === 3002 && r(neu) || r(o); // Platin legt neue Orte an anderer Stelle ab
    return { ort: nr(D + 0x18, B + 0x1E), eiOrt: nr(D + 0x16, B + 0x1C), tag: d[D + 0x13] << 16 | d[D + 0x14] << 8 | d[D + 0x15], fangLv: d[D + 0x1C] & 127, gelaende: d[D + 0x1D], key: pv.toString(16) + '-' + r(A + 4).toString(16), pv, art, lv, hp, max, ep: (r(A + 8) | r(A + 10) << 16) >>> 0, name: name || '#' + art, ei: !!(d[B + 0x13] & 0x40), frau: !!(d[B + 0x18] & 2), schiller: (r(A + 4) ^ r(A + 6) ^ pv >>> 16 ^ pv & 0xFFFF) < 8 };
  }
  // Erfahrung, ab der ein Level erreicht ist, für die sechs Wachstumsarten der Spiele in deren Reihenfolge
  const KURVEN = [n => n ** 3,
    n => n <= 50 ? n ** 3 * (100 - n) / 50 : n <= 68 ? n ** 3 * (150 - n) / 100 : n <= 98 ? n ** 3 * Math.floor((1911 - 10 * n) / 3) / 500 : n ** 3 * (160 - n) / 100,
    n => n <= 15 ? n ** 3 * (Math.floor((n + 1) / 3) + 24) / 50 : n <= 36 ? n ** 3 * (n + 14) / 50 : n ** 3 * (Math.floor(n / 2) + 32) / 50,
    n => 6 * n ** 3 / 5 - 15 * n * n + 100 * n - 140, n => 4 * n ** 3 / 5, n => 5 * n ** 3 / 4];
  const abLevel = (art, n) => n < 2 ? 0 : Math.floor(KURVEN[art](n) + 1e-6);
  // Fortschritt zum nächsten Level von 0 bis 1, null wenn er sich nicht sagen lässt
  function fortschritt(ep, lv, art) { if (!KURVEN[art] || !(ep >= 0)) return null; if (lv >= 100) return 1; const a = abLevel(art, lv), b = abLevel(art, lv + 1); return ep < a || ep > b ? null : (ep - a) / (b - a); }
  // Ein Pokémon ohne die Kampfwerte dahinter, so wie es in der Box liegt
  function box(m, p, art_ = 'gen5') { const b = new Uint8Array(LAENGE[art_]); b.set(m.subarray(p, p + 136)); const pv = (b[0] | b[1] << 8 | b[2] << 16 | b[3] << 24) >>> 0; let s = pv; for (let i = 136; i < b.length; i += 2) { s = (Math.imul(s, 0x41C64E6D) + 0x6073) >>> 0; const v = s >>> 16 ^ (i === 0x8C ? 1 : i === 0x90 ? 1 : 0); b[i] = v & 255; b[i + 1] = v >> 8; } const x = lesen(b, 0, art_); return x && { key: x.key, pv, art: x.art, name: x.name, ei: x.ei, ort: x.ort, eiOrt: x.eiOrt, tag: x.tag, fangLv: x.fangLv, gelaende: x.gelaende, lv: x.fangLv }; }
  const anzahl = (m, p) => p >= 8 && m[p - 8] === 6 && m[p - 4] >= 1 && m[p - 4] <= 6 && !m[p - 3] ? m[p - 4] : 0;
  function team(m, p, v = 'gen5') { const t = [], n = anzahl(m, p) || 6; for (let i = 0; i < n; i++) { const x = lesen(m, p + i * LAENGE[v], v); if (!x) break; t.push(x); } return t; }
  // Generation 4 speichert abwechselnd in zwei Hälften. Am Ende jedes Blocks stehen seine Größe und ein Zähler, der höhere ist der neuere.
  function ausSave4(s) { const u32 = o => (s[o] | s[o + 1] << 8 | s[o + 2] << 16 | s[o + 3] << 24) >>> 0; let beste = [], hoch = -1;
    for (const h of [0, 0x40000]) { const ende = [0xC100, 0xCF2C, 0xF628, 0xF700].find(e => u32(h + e - 12) === e), z = ende ? u32(h + ende - 16) : 0; if (z === 0xFFFFFFFF) continue;
      for (let p = h + 0x80; p <= h + 0xC0; p += 4) { const n = s[p - 4]; if (n < 1 || n > 6 || s[p - 3] || !lesen(s, p, 'gen4')) continue; const t = []; for (let i = 0; i < n; i++) { const x = lesen(s, p + i * 236, 'gen4'); if (!x) break; t.push(x); } if (t.length === n && z > hoch) { hoch = z; beste = t; } break; } }
    return beste; }
  const ausSave = (s, v = 'gen5') => v === 'gen4' ? s && s.length >= 0x80000 ? ausSave4(s) : [] : s && s.length >= 0x40000 ? team(s, OFF) : [];
  function finden(heap, t, v = 'gen5') { const LEN = LAENGE[v];
    if (!t.length) return []; const w = new Uint32Array(heap.buffer, heap.byteOffset, heap.length >> 2), f = [];
    let i = -1; while ((i = w.indexOf(t[0].pv, i + 1)) !== -1 && f.length < 24) { const p = i * 4; let ok = true; for (let k = 0; k < t.length && ok; k++) { const x = lesen(heap, p + k * LEN, v); ok = !!x && x.pv === t[k].pv; } if (ok) f.push(p); }
    const g = f.filter(p => anzahl(heap, p)); return g.length ? g : f;
  }
  g.Team = { abLevel, fortschritt, ZEICHEN4, lesen, box, team, ausSave, finden, LEN, OFF };
})(typeof window === 'undefined' ? module.exports : window);
