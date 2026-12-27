'use strict';
// Liest Spielfiguren und Pokémon-Bilder aus der eigenen ROM. Es liegen keine Bilder in der App.
// Geht bei Diamant/Perl, Platin, Schwarz/Weiß und Schwarz 2/Weiß 2, bei HeartGold/SoulSilver nur die Pokémon. Passt etwas nicht, kommt null zurück und die App zeigt ihre eigene Figur.
// Ein Bild ist { b, h, px }, px sind Farben in RGBA.
const fs = require('fs');
const LAGE = { // figuren: Archiv der Texturen. schalter: Liste, die sagt, welche Textur zu welcher Figur gehört
  diamantperl: { gen: 4, mon: 'poketool/pokegra/pokegra.narc', rueckwaerts: true, figuren: 'data/mmodel/mmodel.narc', namen: ['hero', 'heroine'] },
  platin: { gen: 4, mon: 'poketool/pokegra/pl_pokegra.narc', figuren: 'data/mmodel/mmodel.narc', namen: ['pl_boy01c', 'pl_girl01c'] },
  hgss: { gen: 4, mon: 'a/0/0/4' }, // nur Pokémon, wo die Spielfiguren liegen, ist nicht bekannt
  schwarzweiss: { gen: 5, mon: 'a/0/0/4', liste: 'a/0/4/8', figuren: 'a/0/4/9' },
  schwarzweiss2: { gen: 5, mon: 'a/0/0/4', liste: 'a/0/4/7', figuren: 'a/0/4/8' } };

class Rom { // liest nur die Stellen, die gebraucht werden
  constructor(pfad) { this.fd = fs.openSync(pfad, 'r'); const k = this.lies(0, 0x200); this.fnt = this.lies(k.readUInt32LE(0x40), Math.min(k.readUInt32LE(0x44), 1 << 22)); this.fat = this.lies(k.readUInt32LE(0x48), Math.min(k.readUInt32LE(0x4C), 1 << 22)); this.narcs = new Map(); }
  lies(o, n) { const b = Buffer.alloc(n), l = fs.readSync(this.fd, b, 0, n, o); return b.subarray(0, l); }
  zu() { fs.closeSync(this.fd); }
  datei(pfad) { let ordner = 0; const teile = pfad.split('/'); for (let t = 0; t < teile.length; t++) { let p = this.fnt.readUInt32LE(ordner * 8), nr = this.fnt.readUInt16LE(ordner * 8 + 4), da = -1; for (;;) { const k = this.fnt[p++]; if (!k) break; const n = this.fnt.toString('latin1', p, p + (k & 127)); p += k & 127; if (k & 128) { const id = this.fnt.readUInt16LE(p) & 0xFFF; p += 2; if (n === teile[t] && t < teile.length - 1) { da = id; break; } } else { if (n === teile[t] && t === teile.length - 1) { da = nr; break; } nr++; } } if (da < 0) throw new Error('Nicht in der ROM: ' + pfad); ordner = da; }
    return [this.fat.readUInt32LE(ordner * 8), this.fat.readUInt32LE(ordner * 8 + 4)]; }
  narc(pfad) { let n = this.narcs.get(pfad); if (n) return n; const [von] = this.datei(pfad), k = this.lies(von, 0x1C); if (k.toString('latin1', 0, 4) !== 'NARC') throw new Error('Kein Archiv: ' + pfad);
    const zahl = k.readUInt16LE(0x18), fatb = k.readUInt32LE(0x14), fat = this.lies(von + 0x1C, zahl * 8), fntb = this.lies(von + 0x10 + fatb, 8).readUInt32LE(4); n = { zahl, fat, daten: von + 0x10 + fatb + fntb + 8 }; this.narcs.set(pfad, n); return n; }
  teil(pfad, i) { const n = this.narc(pfad); if (!(i >= 0 && i < n.zahl)) return Buffer.alloc(0); const a = n.fat.readUInt32LE(i * 8), e = n.fat.readUInt32LE(i * 8 + 4); return e > a && e - a < 1 << 22 ? entpackt(this.lies(n.daten + a, e - a)) : Buffer.alloc(0); }
}
// LZ10 und LZ11, wie der DS sie verwendet
function entpackt(b) { const art = b[0]; if (b.length < 5 || art !== 0x10 && art !== 0x11) return b; const n = b.readUIntLE(1, 3); if (!n || n > 1 << 22) return b; const a = Buffer.alloc(n); let p = 4, o = 0;
  while (o < n && p < b.length) { const f = b[p++]; for (let i = 7; i >= 0 && o < n && p < b.length; i--) { if (!(f >> i & 1)) { a[o++] = b[p++]; continue; } let l, d; const x = b[p] >> 4;
    if (art === 0x10 || x > 1) { l = x + (art === 0x10 ? 3 : 1); d = (b[p] & 15) << 8 | b[p + 1]; p += 2; } else if (x === 0) { l = ((b[p] & 15) << 4 | b[p + 1] >> 4) + 0x11; d = (b[p + 1] & 15) << 8 | b[p + 2]; p += 3; } else { l = ((b[p] & 15) << 12 | b[p + 1] << 4 | b[p + 2] >> 4) + 0x111; d = (b[p + 2] & 15) << 8 | b[p + 3]; p += 4; }
    if (++d > o) return b; while (l-- && o < n) { a[o] = a[o - d]; o++; } } } return a; }
const bild = (b, h) => ({ b, h, px: new Uint8Array(b * h * 4) }), farbe = (px, q, c) => { px[q] = (c & 31) * 255 / 31; px[q + 1] = (c >> 5 & 31) * 255 / 31; px[q + 2] = (c >> 10 & 31) * 255 / 31; px[q + 3] = 255; };

// ---- Texturen (BTX0)
function texturen(b) { if (b.toString('latin1', 0, 4) !== 'BTX0') return null; const t = b.readUInt32LE(0x10); if (b.toString('latin1', t, t + 4) !== 'TEX0') return null;
  const tafel = o => { const n = b[o + 1], e = o + b.readUInt16LE(o + 6), g = b.readUInt16LE(e), m = e + b.readUInt16LE(e + 2); return Array.from({ length: n }, (_, i) => ({ o: e + 4 + i * g, name: b.toString('latin1', m + i * 16, m + i * 16 + 16).split('\0')[0] })); };
  const daten = t + b.readUInt32LE(t + 0x14), pal = t + b.readUInt32LE(t + 0x38);
  return { tex: tafel(t + b.readUInt16LE(t + 0x0E)).map(({ o, name }) => { const p = b.readUInt32LE(o); return { name, o: daten + (p & 0xFFFF) * 8, b: 8 << (p >> 20 & 7), h: 8 << (p >> 23 & 7), art: p >> 26 & 7 }; }), pal: tafel(t + b.readUInt32LE(t + 0x34)).map(({ o, name }) => ({ name, o: pal + b.readUInt16LE(o) * 8 })) }; }
// Schneidet die gewünschten Kästchen aus. l nennt sie als [Textur, x, y], das Ergebnis liegt nebeneinander.
function streifen(b, T, l) { const g = 32, r = bild(g * l.length, g), pal = T.pal[0].o; l.forEach(([t, X, Y], i) => { const bit = { 2: 2, 3: 4, 4: 8 }[t.art]; if (!bit || X + g > t.b || Y + g > t.h) throw new Error('Unbekannte Textur'); for (let y = 0; y < g; y++) for (let x = 0; x < g; x++) { const p = (Y + y) * t.b + X + x, v = b[t.o + (p * bit >> 3)] >> p * bit % 8 & (1 << bit) - 1; if (v) farbe(r.px, (y * r.b + i * g + x) * 4, b.readUInt16LE(pal + v * 2)); } });
  let voll = 0; for (let q = 3; q < r.px.length; q += 4) voll += r.px[q] > 0; const anteil = voll / (r.px.length / 4); return anteil > .08 && anteil < .9 ? r : null; }

// 16 Bilder: für oben, unten, links, rechts jeweils stehen, Schritt, stehen, Schritt
function figur(rom, L, frau) { if (!L.figuren) return null;
  if (L.gen === 4) { const n = L.namen[frau ? 1 : 0], passt = b => { const T = texturen(b); if (!T?.tex.length || !T.pal.length) return null; const k = T.tex.map(t => ({ t, m: new RegExp(`^${n}(?:\\.?(\\d+))?$`).exec(t.name) })); return k.every(x => x.m) ? { b, T, l: k.sort((a, b) => (a.m[1] | 0) - (b.m[1] | 0)).flatMap(({ t }) => Array.from({ length: t.h >> 5 }, (_, i) => [t, 0, i * 32])) } : null; };
    const z = rom.narc(L.figuren).zahl; for (const i of [90 + (frau ? 1 : 0), ...Array(z).keys()]) { const f = passt(rom.teil(L.figuren, i)); if (f && f.l.length >= 16) return streifen(f.b, f.T, f.l.slice(0, 16)); } return null; }
  const liste = rom.teil(L.liste, 0), code = frau ? 4 : 1; let e = 4 + code * 0x1C; if (liste.readUInt16LE(e) !== code) for (e = 4; e + 0x1C <= liste.length && liste.readUInt16LE(e) !== code; e += 0x1C); if (e + 0x1C > liste.length || liste[e + 7] !== 0) return null;
  const b = rom.teil(L.figuren, liste.readUInt16LE(e + 0x10)), T = texturen(b); if (!T?.tex.length || !T.pal.length) return null; const t = T.tex[0], zeile = t.b >> 5; return streifen(b, T, [0, 1, 2, 3].flatMap(r => [0, 1, 0, 2].map(s => r * 3 + s)).map(i => [t, i % zeile * 32, Math.floor(i / zeile) * 32]));
}

// ---- Pokémon von vorn
const palette = b => b.length >= 0x48 && b.toString('latin1', 0, 4) === 'RLCN' ? b.subarray(0x28) : null, kacheln = b => b.length > 0x30 && b.toString('latin1', 0, 4) === 'RGCN' ? b.subarray(0x30) : null;
function zuschnitt(r) { let x0 = r.b, y0 = r.h, x1 = -1, y1 = -1, n = 0; for (let y = 0; y < r.h; y++) for (let x = 0; x < r.b; x++) if (r.px[(y * r.b + x) * 4 + 3]) { n++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } if (n < 40 || n > r.b * r.h * .97) return null; const a = bild(x1 - x0 + 1, y1 - y0 + 1); for (let y = 0; y < a.h; y++) for (let x = 0; x < a.b * 4; x++) a.px[y * a.b * 4 + x] = r.px[((y + y0) * r.b + x0) * 4 + x]; return a; }
function mon(rom, L, art, frau, schiller) {
  if (!(art >= 1 && art <= (L.gen === 4 ? 493 : 649))) return null;
  if (L.gen === 4) { const n = art * 6, d = [frau ? 2 : 3, frau ? 3 : 2].map(i => kacheln(rom.teil(L.mon, n + i))).find(d => d?.length >= 6400), p = palette(rom.teil(L.mon, n + (schiller ? 5 : 4))); if (!d || !p) return null;
    const w = new Uint16Array(3200), N = 3200; for (let i = 0; i < N; i++) w[i] = d.readUInt16LE(i * 2); let k = w[L.rueckwaerts ? N - 1 : 0]; for (let j = 0; j < N; j++) { const i = L.rueckwaerts ? N - 1 - j : j; w[i] ^= k & 0xFFFF; k = Math.imul(k, 0x41C64E6D) + 0x6073 >>> 0; }
    const r = bild(80, 80); for (let y = 0; y < 80; y++) for (let x = 0; x < 80; x++) { const q = y * 160 + x, v = w[q >> 2] >> (q & 3) * 4 & 15; if (v) farbe(r.px, (y * 80 + x) * 4, p.readUInt16LE(v * 2)); } return zuschnitt(r); }
  const n = art * 20, d = [frau ? 1 : 0, 0].map(i => kacheln(rom.teil(L.mon, n + i))).find(d => d?.length >= 0x1200), p = palette(rom.teil(L.mon, n + (schiller ? 19 : 18))); if (!d || !p) return null;
  const r = bild(96, 96); let o = 0; for (const [X, Y, B, H] of [[0, 0, 8, 8], [8, 0, 4, 8], [0, 8, 8, 4], [8, 8, 4, 4]]) for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < B; tx++, o += 32) for (let i = 0; i < 64; i++) { const v = d[o + (i >> 1)] >> (i & 1) * 4 & 15; if (v) farbe(r.px, (((Y + ty) * 8 + (i >> 3)) * 96 + (X + tx) * 8 + (i & 7)) * 4, p.readUInt16LE(v * 2)); }
  return zuschnitt(r); }

// ---- Wie schnell welches Pokémon Level aufsteigt: eine Zahl je Nummer, sie steht in den Grunddaten der Art
const GRUND = { diamantperl: ['poketool/personal/personal.narc', 'poketool/personal_pearl/personal.narc'], platin: ['poketool/personal/pl_personal.narc'], hgss: ['a/0/0/2'], schwarzweiss: ['a/0/1/6'], schwarzweiss2: ['a/0/1/6'] };
function wachstum(pfad, profil) { let rom; try { rom = new Rom(pfad); const perl = rom.lies(0x0C, 3).toString('latin1') === 'APA', gen5 = /^schwarzweiss/.test(profil), [ort] = [...GRUND[profil] || []].sort((a, b) => perl ? b.includes('pearl') - a.includes('pearl') : 0); if (!ort) return null;
    const n = Math.min(rom.narc(ort).zahl, gen5 ? 650 : 494), l = []; for (let i = 0; i < n; i++) { const b = rom.teil(ort, i), w = b[gen5 ? 0x15 : 0x13]; l.push(b.length >= 0x2C && w < 6 ? w : -1); } return l; } catch (e) { console.error('Wachstum aus der ROM:', e.message); return null; } finally { rom?.zu(); } }
const merk = new Map(); // was schon gelesen wurde
function hole(pfad, profil, was, ...a) { const L = LAGE[profil], k = [pfad, profil, was, ...a].join('|'); if (!L) return null; if (!merk.has(k)) { let rom, r = null; try { rom = new Rom(pfad); r = (was === 'figur' ? figur : mon)(rom, L, ...a); } catch (e) { console.error('Bild aus der ROM:', e.message); } finally { rom?.zu(); } if (merk.size > 400) merk.clear(); merk.set(k, r); } return merk.get(k); }
module.exports = { wachstum, figur: (pfad, profil, frau) => hole(pfad, profil, 'figur', !!frau), mon: (pfad, profil, art, frau, schiller) => hole(pfad, profil, 'mon', art | 0, !!frau, !!schiller), Rom, entpackt, texturen, LAGE };
