// Liest live aus dem Arbeitsspeicher des DS, wo die eigene Figur steht und wie die Kamera schaut.
// Jedes Spiel hat unten einen eigenen Eintrag in WELTEN, die id ist die aus profile.js. Neue Spiele kommen dort dazu, der Rest bleibt gleich.
// Die Stellen werden nicht fest eingetragen, sondern über Zeiger gesucht, die aufeinander zeigen müssen. So klappt es in jeder Sprache.
(function (G) {
  const RAM = 0x400000, fx = v => v / 4096;
  class Speicher { // 4 MB Hauptspeicher des DS innerhalb des Emulators
    constructor(heap, basis) { this.w = new Uint32Array(heap.buffer, heap.byteOffset + basis, RAM >> 2); this.b = new Uint8Array(heap.buffer, heap.byteOffset + basis, RAM); }
    zeiger(p) { return p >= 0x02000000 && p < 0x02400000 && !(p & 3); }
    u32(p) { return this.zeiger(p) ? this.w[(p & RAM - 1) >> 2] : 0; }
    i32(p) { return this.u32(p) | 0; }
    u16(p) { return this.u32(p & ~3) >>> (p & 2) * 8 & 65535; }
    u8(p) { return this.u32(p & ~3) >>> (p & 3) * 8 & 255; }
    vek(p) { return [fx(this.i32(p)), fx(this.i32(p + 4)), fx(this.i32(p + 8))]; }
  }
  // Der DS legt den Kopf der ROM am Ende des Hauptspeichers ab. Daran erkennt man ihn.
  function basen(heap, code) { const n = [...code].reduceRight((a, c) => a << 8 | c.charCodeAt(0), 0) >>> 0, w = new Uint32Array(heap.buffer, heap.byteOffset, heap.length >> 2), f = []; let i = -1; while ((i = w.indexOf(n, i + 1)) !== -1 && f.length < 40) { const b = i * 4 - 12 - 0x3FFE00; if (b >= 0 && b + RAM <= heap.length) f.push(b); } return f; }
  // Speicherslots und „Noch mal umkehren“ hinterlassen vollständige Kopien des Hauptspeichers im Emulator. Sie sehen echt aus, ändern sich aber nicht.
  // Deshalb zählt nur, was sich bei jedem Blick geändert hat. Ist der echte Speicher einmal gefunden, bleibt es dabei, denn er zieht nie um.
  const Basis = { fest: 0, alle: [], bis: -1, wann: -1e9, blick: new Map() };
  function lebend(heap, code, jetzt) { const B = Basis, w = new Uint32Array(heap.buffer, heap.byteOffset, heap.length >> 2), n = [...code].reduceRight((a, c) => a << 8 | c.charCodeAt(0), 0) >>> 0; if (B.fest && w[B.fest + 0x3FFE0C >> 2] === n) return [B.fest]; B.fest = 0;
    if (jetzt - B.wann > 250) { B.wann = jetzt; if (jetzt > B.bis || !B.alle.length) { B.alle = basen(heap, code); B.bis = jetzt + 15000; for (const b of B.blick.keys()) if (!B.alle.includes(b)) B.blick.delete(b); }
      // Die Fenster überlappen sich im echten Spiel stark, deshalb wird jeder Block nur einmal gerechnet
      const da = new Map(), block = n => { let h = da.get(n); if (h === undefined) { h = 0; for (let i = n * 16384, e = Math.min(w.length, i + 16384); i < e; i++) h = (Math.imul(h, 31) ^ w[i]) | 0; da.set(n, h); } return h; };
      for (const b of B.alle) { let h = 0; for (let n = Math.ceil(b / 65536), e = Math.floor((b + RAM) / 65536); n < e; n++) h = (Math.imul(h, 31) ^ block(n)) | 0; const a = B.blick.get(b); B.blick.set(b, { h, n: a && a.h !== h ? a.n + 1 : 0 }); } }
    return B.alle.filter(b => B.blick.get(b)?.n >= 2); }
  function kamera(s, p, bild, blick, ziel, hoch) { // bild: sin, cos, Seitenverhältnis
    if (!s.zeiger(p)) return null; const [sin, cos, asp] = s.vek(p + bild); if (!(sin > .01 && cos > 0) || Math.abs(sin * sin + cos * cos - 1) > .02 || asp < 1.2 || asp > 1.5) return null;
    const k = { cot: cos / sin, asp, auge: s.vek(p + blick), ziel: s.vek(p + ziel), hoch: s.vek(p + hoch) }; return Math.hypot(...k.hoch) > .5 && Math.hypot(...k.hoch) < 2 && Math.hypot(...minus(k.ziel, k.auge)) > 1 ? k : null; }
  const quer = (s, p, n) => { let h = 2166136261; for (let i = 0; i < n; i++) h = Math.imul(h ^ s.u32(p + i * 4), 16777619); return h >>> 0; };

  // Läuft gerade ein Skript des Spiels? Beide Generationen legen dafür denselben Kennwert ab. Es zählt das äußerste Skript, von dort werden andere aufgerufen.
  // ziel ist die Figur, die man selbst angesprochen hat. Bei Szenen, die von allein losgehen, steht dort nichts.
  const SKRIPT = 0x3643F, skripte = (s, p, vor, holen) => { let r = null; for (let i = 0; i < 8 && s.zeiger(p); i++, p = s.u32(p + vor)) { const w = holen(s.u32(p + 0x0C)); if (s.zeiger(w) && s.u32(w) === SKRIPT) r = w; } return r; };
  // Welche Szenen starten auf dieser Karte von allein? Das Spiel hat dafür zwei Listen: Felder, auf die man tritt, und Szenen beim Betreten der Karte.
  // Beide nennen das Skript, einen Story-Zähler und seinen Wert. Nach der Szene steht der Zähler höher, daran erkennt man, wer schon weiter ist. Zähler unter 0x4020 gelten nur bis zum Verlassen der Karte.
  const DAUER = 0x4020, ZAEHLER = v => v >= DAUER && v < 0x41B0, ausloeser = (s, werk, l) => ({ l: l.filter(x => ZAEHLER(x.v)), wert: v => ZAEHLER(v) ? s.u16(werk + (v - 0x4000) * 2) : -1 });
  const u16 = (s, p) => s.u8(p) | s.u8(p + 1) << 8, reihe = (s, p) => { const l = []; for (let i = 0; i < 64; i++, p += 6) { const v = u16(s, p); if (!v) break; l.push({ v, w: u16(s, p + 2), nr: u16(s, p + 4) }); } return l; };
  const gen5 = o => ({ art: 'gen5', // Schwarz/Weiß und Schwarz 2/Weiß 2
    ausloeser(s, { gs, gd }) { if (s.u32(gs + 0x1C) !== gd) return null; const zone = s.u16(gd + 0x114), z = new Set(); let da = null; for (let i = 0; i < 0x400; i += 4) { const p = s.u32(gd + i); if (s.zeiger(p)) z.add(p); }
      let werk = 0; for (let i = 0; i < 0x3E0 && !werk; i += 4) { const p = s.u32(gd + i), q = s.u32(gd + i + 0x18); if (s.zeiger(p) && s.zeiger(q) && s.u32(p) === 6 && s.u32(p + 4) <= 6 && q - p === o.werk) werk = q; } if (!werk) return null;
      for (const p of z) { const a = s.u32(p + 0x1C), n = [0, 1, 2, 3].map(i => s.u8(a - 4 + i)); if (s.u16(p + 0x10) !== zone || a <= p + 0x40 || a > p + 0x400 || n.some((n, i) => s.u16(p + 0x2C + i * 2) !== n) || s.u32(p + 0x20) !== a + n[0] * 0x14 || s.u32(p + 0x24) !== a + n[0] * 0x14 + n[1] * 0x24) continue; const t = s.u32(p + 0x24) + n[2] * 0x14; if (s.u32(p + 0x28) === t) { da = { a, t, n: n[3] }; break; } } if (!da) return null;
      const l = Array.from({ length: da.n }, (_, i) => da.t + i * 0x16).map(p => ({ nr: s.u16(p), w: s.u16(p + 2), v: s.u16(p + 4) })); let p = s.u32(da.a - 12); if (p > da.a - 4 && p < da.a + 0x1000) for (let i = 0; i < 32; i++, p += 6) { const art = u16(s, p); if (!art) break; if (art !== 1) continue; const weit = u16(s, p + 2) | u16(s, p + 4) << 16; if (weit) l.push(...reihe(s, p + 6 + weit)); break; }
      return ausloeser(s, werk, l); },
    szene(s, { gs, gd }) { if (s.u32(gs + 0x1C) !== gd) return undefined; const w = skripte(s, s.u32(gs + 0x18), 0, p => s.u32(p)); return w && s.u32(w + 0x10) === gs ? { w, nr: s.u16(w + 4), ziel: s.u32(w + 8) !== 0, zone: s.u16(gd + 0x114) } : null; },
    suche(s) { const w = s.w, z = 0x02000000; for (let i = 0; i + 80 < w.length; i++) { const gs = w[i + 1], gd = w[i + 2]; if (gs >>> 22 !== 8 || gd >>> 22 !== 8 || gs & 3 || gd & 3) continue; const a = z + i * 4; if (s.u32(gs + 0x20) === a && s.u32(gs + 0x1C) === gd) return { gs, gd, a }; } return null; },
    lies(s, f) { const { gs, gd, a } = f; if (s.u32(gs + 0x20) !== a || s.u32(a + 4) !== gs || s.u32(a + 8) !== gd) return null; const ich = gd + 0x114;
      let kam = null; for (let o2 = 0x9C; o2 < 0x120 && !kam; o2 += 4) { const p = s.u32(a + o2); if (s.zeiger(p) && s.u32(p) === 0) kam = kamera(s, p, 4, 0x20, 0x38, 0x2C); } if (!kam) return null;
      const sp = s.u32(a + o.figur), kern = s.u32(sp + 4), m = s.u32(kern + 0x1C), ok = s.zeiger(m) && s.u32(sp) === a && s.u32(kern + 8) === a;
      const pos = s.vek(ok ? m + 0x44 : ich + 4), dir = ok ? s.u16(m + 0x18) : [0, 2, 1, 3][s.u16(ich + 0x18) >> 14], k = a + o.karte, b = s.u16(k + 0x14), h = s.u16(k + 0x16), gitter = s.u32(k + 0x1C);
      return { kam, pos, dir: dir & 3, zone: s.u16(ich), karte: b && h && b * h <= 4096 && s.zeiger(gitter) ? quer(s, gitter, b * h) ^ b << 8 ^ h : 0, gross: b * h >= 64, frau: ok && s.u32(kern + 0x18) === 1, belegt: s.u32(gs + 0x18) !== 0 }; } });
  const gen4 = o => ({ art: 'gen4', save: o.save, // Diamant/Perl und Platin
    ausloeser(s, { a }) { const d = s.u32(a + 0x0C), m = s.u32(a + 0x14), e = d + o.save + 0x20010 + 4 * 16; if (!s.zeiger(d) || !s.zeiger(m) || s.u32(e) !== 4 || s.u32(e - 16) !== 3 || s.u32(e + 4) < 0x3A0 || s.u32(e + 4) > 0x3C0 || s.u32(e + 8) >= 0x20000) return null;
      const n = s.u32(m + 0x0C), t = s.u32(m + 0x1C), l = []; if (n > 128 || n && (t < m + 0x20 || t + n * 16 > m + 0x820)) return null; for (let i = 0; i < n; i++) l.push({ nr: s.u16(t + i * 16), w: s.u16(t + i * 16 + 12), v: s.u16(t + i * 16 + 14) });
      let p = m + 0x820; for (let i = 0; i < 32; i++, p += 5) { const art = s.u8(p); if (!art) break; if (art !== 1) continue; const weit = u16(s, p + 1) | u16(s, p + 3) << 16; if (weit && weit < 0x100) l.push(...reihe(s, p + 5 + weit).filter(x => x.w < 0x4000)); break; }
      const werk = d + o.save + s.u32(e + 8), v = ausloeser(s, werk, l); v.besiegt = nr => !!(s.u8(werk + 0x240 + (0x550 + nr >> 3)) >> (0x550 + nr & 7) & 1); return v; }, // Hinter den Zählern liegen die Schalter, ab Nummer 550 einer je besiegtem Trainer
    szene(s, { a }) { const ort = s.u32(a + 0x1C); if (!s.zeiger(ort) || !s.zeiger(s.u32(a + 0x0C))) return undefined; const w = skripte(s, s.u32(a + 0x10), 0, p => p); return w ? { w, nr: s.u16(w + 0x0A), ziel: s.u32(w + 0x2C) !== 0, zone: s.u32(ort) & 65535 } : null; },
    suche(s) { const w = s.w, z = 0x02000000; const vor = o.figuren >> 2; for (let i = vor; i + 14 < w.length; i++) { const v = w[i], av = w[i + 1]; if (v >>> 22 !== 8 || av >>> 22 !== 8 || v & 3 || av & 3) continue; const m = s.u32(av + o.figur); if (!s.zeiger(m) || s.u32(m + 0xB4) !== v) continue; const a = z + (i - vor) * 4; if (s.zeiger(s.u32(a + 0x1C)) && s.zeiger(s.u32(a + 0x0C))) return { a, v }; } return null; },
    lies(s, f) { const { a, v } = f, av = s.u32(a + o.figuren + 4), m = s.u32(av + o.figur); if (s.u32(a + o.figuren) !== v || !s.zeiger(m) || s.u32(m + 0xB4) !== v) return null; if (s.u32(a + o.figuren + 0x30) !== 1) return null; // Karte läuft nicht: Kampf, Menü, Wechsel
      const kam = kamera(s, s.u32(a + o.kam), 0, 0x14, 0x20, 0x2C); if (!kam) return null; const mx = s.u32(a + o.karte), b = s.u8(mx), h = s.u8(mx + 1);
      return { kam, pos: s.vek(m + 0x70), dir: s.u32(m + 0x28) & 3, zone: s.u32(s.u32(a + 0x1C)) & 65535, karte: b && h ? 1 + (s.u8(mx + 2) << 16 | b << 8 | h) : 0, gross: b * h >= 64, frau: s.u32(av + o.frau) === 1, belegt: s.u32(a + 0x10) !== 0 }; } });
  // Läuft gerade ein Kampf? Das Spiel übergibt ihm die Teams aller Seiten, zwei verschiedene gültige direkt hintereinander gibt es sonst nirgends.
  // Liefert die Stelle dieser Übergabe, sonst 0. bekannt: die Stelle vom letzten Mal, dann muss nicht noch einmal alles stimmen.
  const teams = (s, p, art) => { const a = s.u32(p), b = s.u32(p + 4), Z = G.Zugriff; return a !== b && s.zeiger(a) && s.zeiger(b) && !!Z.mitglieder(s, a, art) && !!Z.mitglieder(s, b, art); };
  function kampf(s, f, art, bekannt) {
    if (art === 'gen4') { const app = s.u32(s.u32(f.a) + 4), arg = s.u32(app + 0x18); return s.zeiger(app) && s.zeiger(arg) && (arg === bekannt || teams(s, arg + 4, art)) ? arg : 0; }
    let proc = s.u32(s.u32(f.gs + 8) + 8); for (let i = 0; i < 4 && s.zeiger(proc); i++, proc = s.u32(proc + 0x18)) { const arg = s.u32(proc + 0x10); if (!s.zeiger(arg)) continue; if (arg === bekannt) return arg;
      for (const p of [arg, ...[0, 4, 8, 12].map(o => s.u32(arg + o))]) if (s.zeiger(p)) for (let o = 0x10; o < 0x50; o += 4) if (teams(s, p + o, art)) return arg; }
    return 0; }
  const WELTEN = [
    { id: 'schwarzweiss', ...gen5({ figur: 0x8C, karte: 0x50, werk: 0x7300 }) },
    { id: 'schwarzweiss2', ...gen5({ figur: 0x94, karte: 0x58, werk: 0x7100 }) },
    { id: 'diamantperl', ...gen4({ figur: 0x2C, kam: 0x20, karte: 0x28, frau: 0x1C, save: 0x214, figuren: 0x34 }) },
    { id: 'platin', ...gen4({ figur: 0x30, kam: 0x24, karte: 0x2C, frau: 0x20, save: 0x14, figuren: 0x38 }) }];
  const weltVon = g => WELTEN.find(w => w.id === g.profil) || null;

  class Leser { // Ein Aufruf von lies() kostet fast nichts, gesucht wird nur, wenn die Karte weg war
    constructor(g) { this.welt = weltVon(g); this.code = g.code; this.fund = null; this.naechsteSuche = 0; this.fehlt = 0; }
    lies(heap, jetzt) {
      if (!this.welt) return null; if (this.puffer !== heap.buffer) { this.puffer = heap.buffer; this.s = this.fund && new Speicher(heap, this.fund.basis); }
      if (this.fund && Basis.fest && this.fund.basis !== Basis.fest) this.fund = null;
      if (this.fund) { const r = this.welt.lies(this.s, this.fund.f); if (r) { this.fehlt = 0; return r; } if (++this.fehlt < 5) return null; }
      if (jetzt < this.naechsteSuche) return null; this.naechsteSuche = jetzt + (Basis.fest ? 700 : 260);
      for (const basis of lebend(heap, this.code, jetzt)) { const s = new Speicher(heap, basis), f = this.welt.suche(s); if (f) { const r = this.welt.lies(s, f); if (r || Basis.fest) { this.s = s; this.fund = { basis, f }; } if (r) { Basis.fest = basis; this.fehlt = 0; return r; } } }
      return null; }
    kampf(heap, bekannt) { return this.fund && this.s?.b.buffer === heap.buffer ? kampf(this.s, this.fund.f, this.welt.art, bekannt) : 0; }
    // Das laufende Skript, null wenn keins läuft, undefined wenn es sich gerade nicht sagen lässt
    szene(heap) { return this.fund && this.s?.b.buffer === heap.buffer ? this.welt.szene(this.s, this.fund.f) : undefined; }
    // Die Szenen dieser Karte mit ihren Story-Zählern, null wenn sie sich nicht sicher finden lassen
    ausloeser(heap) { return this.fund && this.s?.b.buffer === heap.buffer ? this.welt.ausloeser(this.s, this.fund.f) : null; }
  }
  const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mal = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], kreuz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); };
  // Weltpunkt -> Stelle auf dem oberen Bildschirm (256x192) und Bildpunkte pro Welteinheit
  function aufBild(k, p) { const v = norm(minus(k.ziel, k.auge)), r = norm(kreuz(v, k.hoch)), h = kreuz(r, v), d = minus(p, k.auge), t = mal(d, v); if (t < 1) return null; return { x: 128 + 128 * mal(d, r) * k.cot / k.asp / t, y: 96 - 96 * mal(d, h) * k.cot / t, g: 96 * k.cot / t }; }

  // Häuser teilen sich oft denselben Grundriss. Nur auf der großen Außenkarte zählt die Karte allein.
  const zusammen = (a, b) => a.karte === b.karte && (a.zone === b.zone || a.karte !== 0 && a.gross && b.gross);
  // Der eigene Weg für die Mitspieler: eine Stützstelle je Bewegung, jede mit der Zeit, zu der das Spiel sie gerechnet hat. post() macht daraus wenige Punkte mit ihrem Alter in ms.
  // Jede Meldung enthält die letzte gute Sekunde. Geht eine verloren oder fasst der Umweg mehrere zusammen, fehlt deshalb nichts.
  class Pfad { constructor() { this.l = []; }
    // schritt: So lange dauert eine Bewegung im Spiel höchstens. Stand die Figur länger, kommt vorher ein Haltepunkt dazu, sonst sähe das Loslaufen wie Kriechen aus.
    dazu(t, pos, dir, schritt = 34) { const a = this.l.at(-1); if (a && t <= a.t) return; if (a && a.dir === dir && Math.hypot(...minus(a.pos, pos)) < .01) return; if (a && t - a.t > schritt * 1.5) this.l.push({ ...a, t: t - schritt }); this.l.push({ t, pos: [...pos], dir }); while (this.l.length > 2 && this.l[1].t < t - 1200) this.l.shift(); }
    post(t) { const l = this.l.filter((p, i) => p.t >= t - 1200 || !this.l[i + 1] || this.l[i + 1].t >= t - 1200), e = l.at(-1); if (!e) return []; if (t - e.t > 50) l.push({ ...e, t }); const aus = [l[0]];
      for (let i = 0; i < l.length - 1;) { let j = i + 1; for (let k = j + 1; k < l.length && k - i < 80; k++) { const a = l[i], b = l[k]; if (b.dir !== l[i + 1].dir || !l.slice(i + 1, k).every(m => { const f = (m.t - a.t) / (b.t - a.t); return m.pos.every((v, c) => Math.abs(a.pos[c] + (b.pos[c] - a.pos[c]) * f - v) < .7); })) break; j = k; } aus.push(l[j]); i = j; }
      return aus.slice(-30).map(p => [Math.min(9999, Math.round(t - p.t)), ...p.pos.map(v => Math.round(v * 16) / 16), p.dir]); } }
  // Spielt den Weg eines Mitspielers ab. Seine Uhr läuft anders als unsere, deshalb zählt die schnellste Meldung der letzten Sekunden als pünktlich. Gezeigt wird nur so spät, wie die Meldungen schwanken.
  // Fehlt die nächste Meldung, läuft die Figur ihr angefangenes Feld zu Ende, das tut sie im Spiel auch immer. Kleine Abweichungen danach gleicht sie weich aus, statt zu springen.
  class Spur { constructor() { this.l = []; this.uhr = []; this.takt = 50; this.wackeln = 15; this.weg = 0; this.rest = [0, 0, 0]; }
    get spaeter() { return Math.min(700, this.takt + this.wackeln + 8); }
    // t: Ankunft bei uns, s: Uhr des anderen beim Absenden, v: sein Weg aus Pfad.post. Ohne s und v zählt nur die Ankunft.
    dazu(p, t, s, v) { const eigen = Number.isFinite(s), dt = t - (this.an ?? -1e9), vor = this.zeit === undefined ? null : this.ort(this.zeit).pos; this.an = t; if (dt < 400) this.takt += (dt - this.takt) * .1; if (!eigen) s = t;
      const d = t - s; if (this.uhr.length && Math.abs(d - this.ab) > 5000) { this.uhr = []; this.l = []; this.zeit = undefined; } this.uhr.push({ t, d }); while (this.uhr[0].t < t - 10000) this.uhr.shift(); this.ab = Math.min(...this.uhr.map(u => u.d)); this.wackeln = Math.max(d - this.ab, this.wackeln * .985);
      let neu = eigen && v?.length ? v.map(([alt, x, y, z, dir]) => ({ t: s - alt, p: { ...p, pos: [x, y, z], dir } })) : null; const a = this.l.at(-1);
      if (!neu) { neu = [{ t: s, p }]; if (a && s - a.t > Math.max(150, this.takt * 1.8) && Math.hypot(...minus(a.p.pos, p.pos)) > .1) neu.unshift({ t: s - this.takt, p: a.p }); } if (a && neu.at(-1).t < a.t) return;
      this.l = this.l.filter(q => q.t < neu[0].t - .5); const b = this.l.at(-1); if (b && !zusammen(b.p, p)) this.l = []; this.l.push(...neu); let ab = 0; for (let i = 1; i < this.l.length; i++) { const w = Math.hypot(...minus(this.l[i].p.pos, this.l[i - 1].p.pos)); if (w > 96 && w / Math.max(1, this.l[i].t - this.l[i - 1].t) > 1.5) ab = i; } if (ab) this.l = this.l.slice(ab); if (this.l.length > 90) this.l = this.l.slice(-90);
      if (vor) { const n = this.ort(this.zeit).pos, r = vor.map((v, i) => v + this.rest[i] - n[i]); this.rest = Math.hypot(...r) < 24 ? r : [0, 0, 0]; } }
    // Wo war er zu dieser Zeit seiner Uhr?
    ort(z) { const l = this.l; let i = l.length - 1; while (i > 0 && l[i].t > z) i--; const a = l[i], b = l[i + 1]; if (z <= a.t) return { ...a.p, geht: false };
      if (b) { const f = (z - a.t) / (b.t - a.t), w = Math.hypot(...minus(b.p.pos, a.p.pos)); return { ...(w > .1 ? b.p : a.p), pos: a.p.pos.map((v, k) => v + (b.p.pos[k] - v) * f), geht: w > .1 }; }
      const c = l[i - 1]; if (c && a.t > c.t) { const r = minus(a.p.pos, c.p.pos), k = Math.abs(r[0]) > Math.abs(r[2]) ? 0 : 2, tempo = r[k] / (a.t - c.t); if (Math.abs(r[k]) > .1 && Math.abs(r[2 - k]) < .1) { const m = ((a.p.pos[k] - 8) % 16 + 16) % 16, bis = m < .1 || m > 15.9 ? 0 : tempo > 0 ? 16 - m : m, w = Math.min(bis, Math.abs(tempo) * (z - a.t)); if (bis) { const pos = [...a.p.pos]; pos[k] += Math.sign(tempo) * w; return { ...a.p, pos, geht: w < bis }; } } }
      return { ...a.p, geht: false }; }
    bei(t) { if (!this.l.length) return null; const soll = t - this.ab - this.spaeter, dt = Math.max(0, t - (this.war ?? t)); this.war = t; if (this.zeit === undefined || Math.abs(soll - this.zeit) > 1500) this.zeit = soll; else { this.zeit += dt; this.zeit += Math.max(-dt * .25, Math.min(dt * .5, (soll - this.zeit) * .1)); }
      const o = this.ort(this.zeit), k = Math.exp(-dt / 70); this.rest = this.rest.map(v => Math.abs(v) < .02 ? 0 : v * k); const pos = o.pos.map((v, i) => v + this.rest[i]); if (o.geht) this.ging = t; const geht = o.geht || t - (this.ging ?? -1e9) < 60; if (this.alt) this.weg += Math.min(8, Math.hypot(...minus(pos, this.alt))); this.alt = pos; return { ...o, pos, geht, weg: this.weg }; } }

  // Eigene kleine Spielfigur, komplett im Code gezeichnet
  const FARBEN = [['#2f6fe0', '#1d4aa3'], ['#e04438', '#9c241c'], ['#2fa65a', '#1c6f3a'], ['#e8a21c', '#a86f0c'], ['#9b4fd6', '#66309a'], ['#e86aa6', '#a83d73']], fig = {};
  function figur(farbe, dir, schritt, frau) { const id = [farbe, dir, schritt, frau].join(); if (fig[id]) return fig[id]; const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 20; c.height = 26; const [f, fd] = FARBEN[farbe] || FARBEN[0], haar = frau ? '#7a4422' : '#3b2a20', haut = '#f6c9a0', hose = '#39415a', schuh = '#e9ecf5', R = (c, X, Y, W, H) => { x.fillStyle = c; x.fillRect(X, Y, W, H); };
    if (dir === 3) { x.translate(20, 0); x.scale(-1, 1); } const seit = dir > 1, a = schritt === 1 ? 1 : 0, b = schritt === 3 ? 1 : 0;
    if (seit) { R(hose, 8, 18, 4, 5); R(schuh, 7, 23, 4, 2); if (a || b) { R(hose, 6, 18, 3, 4); R(schuh, 5, 22, 3, 2); R(hose, 11, 18, 3, 4); R(schuh, 11, 22, 3, 2); } R(f, 7, 12, 6, 7); R(fd, 9, 13 + a - b, 3, 5); R(haut, 9, 17 + a - b, 3, 2); R(haar, 7, 4, 8, 7); R(haut, 5, 6, 6, 6); R(f, 5, 2, 10, 4); R(fd, 2, 5, 6, 2); R('#1c1826', 6, 8, 1, 3); if (frau) R(haar, 13, 8, 3, 8); }
    else { R(hose, 6, 18, 3, 5 - a); R(hose, 11, 18, 3, 5 - b); R(schuh, 6, 23 - a, 3, 2); R(schuh, 11, 23 - b, 3, 2); R(f, 6, 12, 8, 7); R(fd, 4, 12, 2, 6 - a); R(fd, 14, 12, 2, 6 - b); R(haut, 4, 17 - a, 2, 2); R(haut, 14, 17 - b, 2, 2); R(haar, 4, 5, 12, 7);
      if (dir === 1) { R(haut, 5, 6, 10, 6); R('#1c1826', 7, 8, 1, 3); R('#1c1826', 12, 8, 1, 3); R('#ffffff', 9, 12, 2, 6); R(f, 4, 2, 12, 3); R(f, 6, 1, 8, 1); R(fd, 5, 5, 10, 2); } else { R(f, 4, 2, 12, 5); R(f, 6, 1, 8, 1); R('#ffffff', 9, 3, 2, 2); R(fd, 7, 13, 6, 5); } if (frau) { R(haar, 3, 7, 2, 8); R(haar, 15, 7, 2, 8); } }
    const d = x.getImageData(0, 0, 20, 26), v = d.data, voll = (X, Y) => X >= 0 && Y >= 0 && X < 20 && Y < 26 && v[(Y * 20 + X) * 4 + 3] === 255, rand = []; for (let Y = 0; Y < 26; Y++) for (let X = 0; X < 20; X++) if (!voll(X, Y) && (voll(X - 1, Y) || voll(X + 1, Y) || voll(X, Y - 1) || voll(X, Y + 1))) rand.push([X, Y]); for (const [X, Y] of rand) v.set([28, 24, 38, 255], (Y * 20 + X) * 4); x.putImageData(d, 0, 0); return fig[id] = c; }
  // Zeichnet einen Mitspieler in das Rechteck r, in dem gerade der obere Bildschirm liegt. Die Figur entsteht erst auf einem Blatt im Raster des Spiels (256 mal 192, bei höherer Auflösung n mal so fein), damit sie genauso grob aussieht wie alles andere und im selben Raster sitzt.
  // ab ist der Abgleich mit der eigenen Figur, n die Auflösung des Spiels, eigen ihr Bild, punkte ihre Punkte auf dem Bildschirm, davor: sie steht vor dem Freund und verdeckt ihn, voll die Größe des Spielbilds in der Leinwand des Emulators
  // Der Schatten ist an einem Bild aus Diamant ausgemessen: jede Zeile von/bis, Mitte unter der Figur, 5 Zeilen über der Sohle beginnend, Farbe zu 57 % deckend
  const SCHATTEN = [[2, 14], [1, 15], [0, 16], [0, 16], [0, 16], [0, 16], [1, 15], [2, 14], [5, 11]], SG = 1.05;
  function schatten(y, fx, fy, g, k) { const m = g / SG, H = Math.round(9 * m), oben = Math.round(fy - 5 * m), mitte = Math.round(fx - 8.5 * m); y.fillStyle = k ? `rgba(${[58, 60, 57].map((v, i) => Math.round(v * Math.min(1, k[i])))},.57)` : '#000'; for (let i = 0; i < H; i++) { const [a, b] = SCHATTEN[Math.min(8, Math.floor((i + .5) / m))], l = Math.round(a * m); y.fillRect(mitte + l, oben + i, Math.round((b + 1) * m) - l, 1); } }
  let blatt = null, gross = null; const NULL = { k: [1, 1, 1], dx: 0, dy: 0, s: 1 };
  function zeichne(x, r, ich, er, ab = NULL, n = 1, eigen = null, punkte = null, davor = false, voll = null) { const s = r.w / 256, b = aufBild(ich.kam, er.pos); if (!b) return 'weg'; x.save(); x.beginPath(); x.rect(r.x, r.y, r.w, ich.belegt ? r.h * .7 : r.h); x.clip(); x.translate(r.x, r.y); x.scale(s, r.h / 192);
    const px = Math.max(9, Math.min(24, 5 * s)), schild = (X, Y, t) => { x.font = `${px * 1.25 / s}px Pixel, sans-serif`; x.textBaseline = 'middle'; x.textAlign = 'center'; const w = x.measureText(t).width + 8 / s * 1.6, h = px * 1.5 / s; X = Math.max(w / 2 + 2, Math.min(254 - w / 2, X)); Y = Math.max(h / 2 + 2, Math.min(190 - h / 2, Y)); x.fillStyle = 'rgba(20,18,31,.82)'; x.fillRect(X - w / 2, Y - h / 2, w, h); x.fillStyle = (FARBEN[er.farbe] || FARBEN[0])[0]; x.fillRect(X - w / 2, Y + h / 2 - 2 / s, w, 2 / s); x.fillStyle = '#fff'; x.fillText(t, X, Y); return Y; };
    const drin = b.x > -8 && b.x < 264 && b.y > 0 && b.y < 214;
    if (drin) { const g = b.g, e = er.echt, B = blatt ||= document.createElement('canvas'); if (B.width !== 256 * n) { B.width = 256 * n; B.height = 192 * n; } const y = B.getContext('2d'); y.clearRect(0, 0, B.width, B.height); y.imageSmoothingEnabled = false;
      const R = v => Math.round(v * n), weg = () => { if (punkte) for (let i = 0; i < punkte.l.length; i += 5) y.clearRect((punkte.x + punkte.l[i]) * n, (punkte.y + punkte.l[i + 1]) * n, n, n); }, h = g * ab.s, fx = b.x + ab.dx * g, fy = b.y + (1 + ab.dy) * g;
      // Beide Figuren stehen mit den Sohlen auf derselben Linie, auch wenn die Bilder in der ROM verschieden tief reichen
      const fuss = e && (eigen?.sohle && e.sohle ? eigen.fuss + e.sohle - eigen.sohle : e.fuss); schatten(y, fx * n, fy * n, g * n, ab.k);
      // Zwei Schatten werden zusammen nicht dunkler, wie im Spiel. er.schatten sammelt, wo schon einer liegt, der erste gehört der eigenen Figur
      y.globalCompositeOperation = 'destination-out'; for (const [X, Y, G] of er.schatten || []) schatten(y, X, Y, G); y.globalCompositeOperation = 'source-over'; er.schatten?.push([fx * n, fy * n, g * n]); weg();
      if (e) y.drawImage(e.px && ab.bild ? ab.bild(e) : e, (er.dir * 4 + (er.geht ? Math.floor(er.weg / 8) % 4 : 0)) * 32, 0, 32, 32, R(fx - 16 * h), R(fy - fuss * h), R(32 * h), R(32 * h)); else y.drawImage(figur(er.farbe, er.dir, er.geht ? Math.floor(er.weg / 8) % 4 : 0, er.frau), R(fx - 10 * h), R(fy - 25.5 * h), R(20 * h), R(26 * h));
      if (davor) weg();
      x.restore(); x.save(); x.beginPath(); x.rect(r.x, r.y, r.w, ich.belegt ? r.h * .7 : r.h); x.clip(); // Das Spielbild kommt in voller Größe und mit harten Kanten aus dem Emulator. Das Blatt wird erst genauso hart auf diese Größe gebracht und dann wie das Spielbild verkleinert oder vergrößert, sonst wäre der Freund unscharf. Mit dem Filter „Weich“ ist voll leer, dann wird beides geglättet.
      let Q = B; const u = Math.max(0, R(fx - 20 * g)), v = Math.max(0, R(fy - 36 * g)), br = Math.min(B.width, R(fx + 20 * g)) - u, ho = Math.min(B.height, R(fy + 6 * g)) - v;
      if (br > 0 && ho > 0) { let kx = 1, ky = 1; if (voll && (voll.w !== B.width || voll.h !== B.height)) { Q = gross ||= document.createElement('canvas'); const qh = Math.ceil(voll.h); if (Q.width !== voll.w || Q.height !== qh) { Q.width = voll.w; Q.height = qh; } kx = voll.w / B.width; ky = voll.h / B.height; const z = Q.getContext('2d'); z.imageSmoothingEnabled = false; z.clearRect(0, 0, Q.width, Q.height); z.drawImage(B, 0, 0, voll.w, voll.h); }
        const x0 = Math.floor(u * kx), y0 = Math.floor(v * ky), w = Math.min(Q.width, Math.ceil((u + br) * kx)) - x0, h2 = Math.min(Q.height, Math.ceil((v + ho) * ky)) - y0, mx = Math.round(r.w) / (B.width * kx), my = Math.round(r.h) / (B.height * ky); x.drawImage(Q, x0, y0, w, h2, Math.round(r.x) + x0 * mx, Math.round(r.y) + y0 * my, w * mx, h2 * my); }
      x.translate(r.x, r.y); x.scale(s, r.h / 192);
      schild(fx, fy - (e ? (fuss - e.kopf) * h + 3 * g : 28 * g) - px * .5 / s, er.name); }
    else { const w = Math.atan2(b.y - 96, b.x - 128), pf = ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗'][(Math.round(w / (Math.PI / 4)) + 8) % 8]; schild(128 + 170 * Math.cos(w), 96 + 130 * Math.sin(w), pf + ' ' + er.name); }
    x.restore(); return drin ? 'da' : 'rand'; }
  Object.assign(G, { Welt: { kampf, WELTEN, weltVon, Leser, Speicher, Basis, basen, lebend, aufBild, Pfad, Spur, zusammen, FARBEN, figur, zeichne } });
})(typeof window === 'undefined' ? module.exports : window);
