// Bildregie: baut aus dem Emulatorbild ein 16:9-Bild und entscheidet, welcher DS-Bildschirm groß ist.
const Abdruck = { // kleine Fingerabdrücke der Bildschirme
  B: 16, H: 12,
  aus(d, y0) { const f = new Uint8Array(this.B * this.H * 3), L = new Float32Array(64 * 48); let detail = 0, hell = 0;
    for (let y = 0; y < 48; y++) for (let x = 0; x < 64; x++) { const i = ((y + y0) * 64 + x) * 4, l = d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11; L[y * 64 + x] = l; hell += l; if (x) detail += Math.abs(l - L[y * 64 + x - 1]); }
    for (let y = 0; y < 12; y++) for (let x = 0; x < 16; x++) for (let c = 0; c < 3; c++) { let s = 0; for (let v = 0; v < 4; v++) for (let u = 0; u < 4; u++) s += d[((y * 4 + v + y0) * 64 + x * 4 + u) * 4 + c]; f[(y * 16 + x) * 3 + c] = s / 16; }
    return { f, detail: detail / 3024, hell: hell / 3072 }; },
  abstand(a, b) { let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return s / a.length; }
};
class Automatik { // Entscheidet aus Bildern und Eingaben. Ohne DOM, damit es testbar bleibt.
  constructor(bilder) { this.bilder = (bilder || []).map(b => ({ f: Uint8Array.from(b.f), z: b.z, fest: !!b.fest })); this.haupt = 'oben'; this.wunsch = 'oben'; this.wunschSeit = 0; this.neu = false; this.hand = null; this.maxDetail = 0; this.lauf = null; this.zwang = false; this.weltBekannt = false; this.ort = null; this.letzterDruck = -1e9; this.probe = null; this.ruhe = { o: 0, u: 0 }; this.unruhe = 99; this.gegen = 0; }
  naechstes(f) { let b = null, d = 7; for (const x of this.bilder) { const a = Abdruck.abstand(x.f, f); if (a < d) { d = a; b = x; } } return b; }
  // fest: vom Spieler selbst gewählt, das überstimmt die Automatik nie
  merken(f, z, fest = false) { const n = this.naechstes(f); if (n) { if (n.fest && !fest || n.z === z && n.fest === fest) return; n.z = z; n.f = f; n.fest = fest; } else { this.bilder.push({ f, z, fest }); if (this.bilder.length > 60) this.bilder.shift(); } this.neu = true; }
  wechseln() { if (!this.unten) return; this.haupt = this.haupt === 'oben' ? 'unten' : 'oben'; if (!this.zwang) this.merken(this.unten.f, this.haupt, true); this.hand = this.unten.f; this.wunsch = this.haupt; }
  // Nach jedem Tastendruck: Bewegt sich nur unten etwas, steuert der Spieler unten. Bewegt sich zweimal nur oben etwas, braucht er unten nicht.
  beweis(t, o, u, dO, dU, alt, letzteEingabe) {
    this.ruhe.o = dO < .25 ? this.ruhe.o + 1 : 0; this.ruhe.u = dU < .25 ? this.ruhe.u + 1 : 0; const druck = t - letzteEingabe;
    if (druck > this.letzterDruck + 20) { this.letzterDruck = druck; this.probe = alt.o && letzteEingabe < 200 && alt.ro >= 3 && alt.ru >= 3 ? { t: druck, o: alt.o.f, u: alt.u.f } : null; }
    const p = this.probe; if (!p) return; const a = Abdruck.abstand(p.o, o.f), b = Abdruck.abstand(p.u, u.f); if (a > 4 && b > 4) { this.probe = null; return; } if (t - p.t < 280) return; this.probe = null; if (u.detail < 1.2) return;
    if (b > .5 && a < .25) { this.gegen = 0; this.merken(p.u, 'unten'); } else if (a > .5 && b < .25) { if (this.gegenBild && Abdruck.abstand(this.gegenBild, u.f) > 7) this.gegen = 0; this.gegenBild = u.f; if (++this.gegen >= 2) { this.gegen = 0; this.merken(u.f, 'oben'); } } }
  // welt: Stand der Spielwelt aus welt.js, null in Kampf und Menü, undefined wenn das Spiel sie nicht verrät
  schritt(t, o, u, richtung, letzteEingabe, welt) {
    const alt = { o: this.oben, u: this.unten, ro: this.ruhe.o, ru: this.ruhe.u }, dO = this.oben ? Abdruck.abstand(this.oben.f, o.f) : 0, dU = this.unten ? Abdruck.abstand(this.unten.f, u.f) : 0; this.oben = o; this.unten = u; this.unruhe += (dO - this.unruhe) * .3; if (dU > 5) this.aendAt = t;
    if (this.zwang) { this.lauf = this.probe = this.hand = null; this.ruhe = { o: 0, u: 0 }; this.wunsch = 'unten'; this.wunschSeit = t; this.tastatur = u.f; return this.haupt = 'unten'; }
    if (o.hell < 5 && u.hell < 5) { this.lauf = null; return this.haupt; }
    if (this.tastatur && Abdruck.abstand(this.tastatur, u.f) > 7) { this.tastatur = null; this.wunsch = 'oben'; this.wunschSeit = t; } // Namenseingabe ist vorbei
    this.beweis(t, o, u, dO, dU, alt, letzteEingabe);
    // Laufen erkannt: Die Figur bewegt sich in der Spielwelt, oder oben scrollt, während unten stillsteht. Dann ist dieses untere Bild unwichtig.
    let geht = false; if (welt) { this.weltBekannt = true; const p = welt.pos; geht = !!this.ort && Math.abs(p[0] - this.ort[0]) + Math.abs(p[2] - this.ort[2]) > 1; this.ort = p; } else this.ort = null;
    if (richtung && (welt || !this.weltBekannt)) { if (!this.lauf) this.lauf = { t, f: u.f, weg: 0, schritte: 0 }; if (Abdruck.abstand(this.lauf.f, u.f) > 1.2) this.lauf = { t, f: u.f, weg: 0, schritte: 0 }; if (dO > 1.5) this.lauf.weg++; if (geht) this.lauf.schritte++; if (u.detail >= 1.2 && (this.lauf.schritte >= 3 || !this.weltBekannt && t - this.lauf.t > 600 && this.lauf.weg >= 4 && !this.naechstes(u.f))) this.merken(u.f, 'oben'); } else this.lauf = null;
    if (this.hand) { if (Abdruck.abstand(this.hand, u.f) < 7) return this.haupt; this.hand = null; }
    const n = this.naechstes(u.f), kennt = this.weltBekannt || this.bilder.some(b => b.z === 'oben'); let w;
    if (u.detail < 1.2) w = 'oben'; else if (n) w = n.z;
    else if (welt && !this.bilder.some(b => b.z === 'oben')) w = 'oben'; // zum ersten Mal in der Spielwelt: oben bleiben, bis das untere Bild beim Laufen gelernt ist
    else if (kennt) { this.maxDetail = Math.max(this.maxDetail, u.detail); w = u.detail < this.maxDetail * .4 && dO > .5 ? 'oben' : u.detail < this.maxDetail * .4 ? this.wunsch : 'unten'; }
    // Ganz am Anfang, etwa im Vorspann: Unten ist ein unbekanntes Bild, und beide Bildschirme stehen still. Dann wartet das Spiel wohl auf eine Eingabe.
    else w = this.letzterDruck > 0 && t - (this.aendAt ?? t) > 250 && this.unruhe < 1 ? 'unten' : this.wunsch;
    if (n && n.z === 'oben') this.maxDetail = 0;
    if (w !== this.wunsch) { this.wunsch = w; this.wunschSeit = t; }
    if (this.wunsch !== this.haupt && t - this.wunschSeit >= (this.wunsch === 'unten' ? 200 : 350)) this.haupt = this.wunsch;
    return this.haupt; }
  export() { return this.bilder.map(b => ({ f: [...b.f], z: b.z, fest: b.fest })); }
}
class Kampfwahl { // Entscheidet im Kampf, wann unten etwas zu wählen ist. Solange nur Text läuft, zeigen die Spiele unten immer dasselbe Ruhebild, und das ist auch das erste im Kampf.
  constructor(ruhe) { this.ruhe = (ruhe || []).map(f => Uint8Array.from(f)); this.an = 0; this.zeigt = false; this.neu = false; }
  // frisch: Der Kampf beginnt gerade erst. Nach dem Laden eines Slots könnte unten schon das Menü offen sein.
  start(t, stelle, frisch) { Object.assign(this, { an: stelle, zeigt: false, wunsch: false, wunschSeit: t, sucht: frisch, still: 0, leer: 0, unten: null, hand: null, probe: null, letzterDruck: t }); }
  ende() { this.an = 0; this.zeigt = false; }
  istRuhe(f) { return this.ruhe.some(r => Abdruck.abstand(r, f) < 4); }
  lerne(f) { this.sucht = false; if (this.istRuhe(f)) return; this.ruhe.push(f); if (this.ruhe.length > 12) this.ruhe.shift(); this.neu = true; }
  wechseln() { const u = this.unten; if (!u) return; this.zeigt = this.wunsch = !this.zeigt; this.hand = u.f; if (!this.zeigt && !this.ruhe.length) this.lerne(u.f); }
  schritt(t, u, letzteEingabe, tempo = 1) {
    const alt = this.unten, stand = this.still, dU = alt ? Abdruck.abstand(alt.f, u.f) : 99; this.unten = u; this.still = dU < .6 ? this.still + 1 : 0; const leer = u.detail < 1.2 || u.hell < 5; this.leer = leer && this.still ? this.leer + 1 : 0;
    // Ist das Ruhebild ganz leer, gibt es nichts zu lernen, leere Bilder zählen immer als Ruhe
    if (this.sucht) { if (u.hell >= 5 && u.detail >= .3 && this.still >= 3) this.lerne(u.f); else if (this.leer >= Math.max(3, 15 / tempo)) this.sucht = false; }
    // Bewegt sich nach einem Tastendruck unten nur ein Rahmen, ist das doch ein Menü und nicht das Ruhebild
    const druck = t - letzteEingabe; if (druck > this.letzterDruck + 20) { this.letzterDruck = druck; this.probe = stand >= 3 && this.istRuhe(alt.f) ? { t: druck, f: alt.f } : null; }
    if (this.probe && t - this.probe.t > 280 && this.still >= 2) { const b = Abdruck.abstand(this.probe.f, u.f); this.probe = null; if (b > .2 && b < 4) { this.ruhe = this.ruhe.filter(r => Abdruck.abstand(r, u.f) >= 4); this.neu = true; } }
    if (this.hand) { if (Abdruck.abstand(this.hand, u.f) < 4) return this.zeigt; this.hand = null; }
    const ruht = this.istRuhe(u.f), w = !leer && !this.sucht && !ruht; if (w !== this.wunsch) { this.wunsch = w; this.wunschSeit = t; } const seit = t - this.wunschSeit;
    // Beim Ein- und Ausblenden ändert sich das Bild laufend, das ist noch kein Menü. Zwischen Menü und Beutel ist es kurz schwarz, da bleibt das Overlay stehen.
    if (w && !this.zeigt && (seit > 80 && dU < 2 || seit > 350)) this.zeigt = true; else if (!w && this.zeigt && seit > (leer && !ruht ? 900 : 180)) this.zeigt = false;
    return this.zeigt; }
  export() { return this.ruhe.map(f => [...f]); }
}
class Schirm {
  constructor(emu, g) {
    this.emu = emu; this.g = g; this.ds = g.sys === 'nds'; this.c = document.querySelector('#bild'); this.x = this.c.getContext('2d', { alpha: false }); this.feld = document.querySelector('#spielfeld');
    const k = (w, h, o) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', o)]; };
    [this.r1, this.r1x] = k(12, 7); [this.r2, this.r2x] = k(120, 68); [this.w1, this.w1x] = k(48, 36); [this.ov, this.ovx] = k(2, 2); this.zy = 1; [this.p1, this.p1x] = k(64, 96); [this.p2, this.p2x] = k(64, 96, { willReadFrequently: true });
    this.auto = new Automatik(g.schirm?.v === 2 ? g.schirm.bilder : []); this.kampf = new Kampfwahl(g.schirm?.v === 2 ? g.schirm.ruhe : []); this.weltAt = -1e9; this.leser = window.Welt && Welt.weltVon(g) && new Welt.Leser(g); this.zeig = { u: .5, v: .5, bis: 0, ab: false }; this.m = null; this.n = null; this.letzteProbe = 0;
    this.groesse(); addEventListener('resize', () => this.groesse()); addEventListener('einst', () => { this.groesse(); this.farben(); }); this.farben(); this.maus(); document.body.classList.add('laeuft');
    const lauf = t => { try { this.malen(t); } catch (e) { console.error(e); } requestAnimationFrame(lauf); }; requestAnimationFrame(lauf);
  }
  groesse() { const d = devicePixelRatio || 1; this.W = this.c.width = Math.round(innerWidth * d); this.H = this.c.height = Math.round(innerHeight * d); this.d = d;
    this.asp = this.ds ? 4 / 3 : (this.emu.gameManager.getVideoDimensions('aspect') || { gba: 1.5, gb: 10 / 9 }[this.g.sys] || 4 / 3);
    const nh = this.ds ? 192 : { gba: 160, gb: 144, nes: 240, snes: 224, n64: 240 }[this.g.sys] || 240, z = Math.max(1, Math.min(this.ds ? 4 : 5, Math.ceil(this.H / nh))), h = nh * z * (this.ds ? 2 : 1), w = this.ds ? 256 * z : Math.round(h * this.asp);
    Object.assign(this.feld.style, { width: w / d + 'px', height: h / d + 'px' }); this.m = null; if (!this.meldetGroesse) { this.meldetGroesse = true; dispatchEvent(new Event('resize')); this.meldetGroesse = false; } }
  farben() { const e = EINST; this.c.style.filter = e.hell === 100 && e.kontrast === 100 && e.farbe === 100 ? '' : `brightness(${e.hell}%) contrast(${e.kontrast}%) saturate(${e.farbe}%)`; }
  welt(j) { // Nur in der freien Welt zoomen, Menüs und Kämpfe bleiben ganz sichtbar
    if (EINST.breit !== 'zoom' || this.imKampf()) return false; if (!this.ds) return true; if (this.haupt === 'unten' || EINST.schirm === 'beide') return false; const u = this.auto.unten; return !!u && this.auto.naechstes(u.f)?.z === 'oben'; }
  // Im Kampf bleibt oben groß, und die Auswahl liegt darüber. Fragt das Spiel nach einem Namen, geht der untere Bildschirm vor.
  imKampf() { return !!this.kampf.an && !this.auto.zwang; }
  // Das Menü liegt zwischen der KP-Anzeige des Gegners (oben, bis etwa Zeile 50 von 192) und der Textleiste (ab Zeile 144). Links verdeckt es so nur das eigene Pokémon von hinten.
  tafel(m) { const { W, H } = this, p = Math.round(H * .016), rand = 2 * Math.max(3, Math.round(H / 240)), rechts = EINST.kampf === 'rechts', unten = Math.floor(m.y + m.h * 143 / 192) - rand, oben = Math.ceil(m.y + m.h * 50 / 192) + rand, w = Math.round(Math.min((unten - oben) * 4 / 3, m.x + m.w * .49 - 2 * p)), h = Math.round(w * .75); return { x: rechts ? W - w - 2 * p : 2 * p, y: unten - h, w, h, a: this.menue ? 1 : 0 }; }
  layout() { const { W, H } = this, a = this.asp, voll = EINST.breit === 'gefuellt'; let mw = Math.min(W, H * a), mh = mw / a; const beide = this.ds && (EINST.schirm === 'beide' || this.haupt === 'unten');
    if (voll) { mw = W; mh = H; } const zoom = !voll && W / H > a && this.welt(); if (zoom) { mw = W; mh = W / a; }
    // Beim Stehen rutscht das Bild nach oben, damit Textboxen unten sichtbar sind
    const ziel = Eingabe.richtungSeit > 0 ? .5 : 1; this.zy += (ziel - this.zy) * .07; const rest = W - mw, p = Math.round(H * .016), nw = Math.max(rest - 2 * p, W * .2), m = { x: beide && rest > 2 * p ? 0 : rest / 2, y: zoom ? (H - mh) * this.zy : (H - mh) / 2, w: mw, h: mh };
    return { m, n: this.imKampf() ? this.tafel(m) : { x: W - nw - p, y: p, w: nw, h: nw / a, a: beide ? 1 : 0 } }; }
  seiten(q, sy, hh) { // Künstliches 16:9: Bildrand weiterspiegeln, nach außen immer weicher
    const x = this.x, m = this.m, W = this.W; this.w1x.drawImage(q, 0, sy, q.width, hh, 0, 0, 48, 36); x.imageSmoothingQuality = 'high';
    for (const links of [true, false]) { const b = links ? m.x : W - m.x - m.w; if (b < 1) continue; const t = Math.min(1, b / m.w), n = 14; x.save(); if (links) { x.translate(Math.round(m.x), 0); x.scale(-1, 1); } else { x.translate(Math.round(m.x + m.w), 0); }
      if (links) x.drawImage(q, 0, sy, q.width * t, hh, 0, m.y, b + 1, m.h); else { x.scale(-1, 1); x.drawImage(q, q.width * (1 - t), sy, q.width * t, hh, -b - 1, m.y, b + 1, m.h); x.scale(-1, 1); }
      for (let i = 1; i < n; i++) { x.save(); x.beginPath(); x.rect(b * i / n, m.y, b / n + 1, m.h); x.clip(); x.globalAlpha = Math.min(.92, i / n * 1.1); if (links) x.drawImage(this.w1, 0, 0, 48 * t, 36, 0, m.y, b + 1, m.h); else { x.scale(-1, 1); x.drawImage(this.w1, 48 * (1 - t), 0, 48 * t, 36, -b - 1, m.y, b + 1, m.h); } x.restore(); }
      const v = x.createLinearGradient(0, 0, b, 0); v.addColorStop(0, 'rgba(8,10,20,.06)'); v.addColorStop(1, 'rgba(8,10,20,.42)'); x.fillStyle = v; x.fillRect(0, m.y, b + 1, m.h); x.restore(); } }
  raster() { const nx = this.ds ? 256 : { gba: 240, gb: 160 }[this.g.sys] || 256, ny = Math.round(nx / (this.ds ? 4 / 3 : this.asp)), k = EINST.filter + this.W + 'x' + this.H + this.asp; if (this.ovk === k) return; this.ovk = k; const w = this.ov.width = this.W, h = this.ov.height = Math.round(Math.min(this.W, this.H * this.asp) / this.asp), mw = h * this.asp, o = this.ovx; this.ovw = mw; o.clearRect(0, 0, w, h); const cy = h / ny, cx = mw / nx;
    if (EINST.filter === 'lcd') { o.fillStyle = 'rgba(0,0,0,.2)'; const d = Math.max(1, cy * .16); for (let i = 0; i < ny; i++) o.fillRect(0, i * cy, mw, d); for (let i = 0; i < nx; i++) o.fillRect(i * cx, 0, d, h); }
    if (EINST.filter === 'crt') { o.fillStyle = 'rgba(0,0,0,.28)'; for (let i = 0; i < ny; i++) o.fillRect(0, (i + .55) * cy, mw, cy * .45); const g = o.createRadialGradient(mw / 2, h / 2, h * .45, mw / 2, h / 2, h * .85); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.5)'); o.fillStyle = g; o.fillRect(0, 0, mw, h); } }
  malen(t) {
    const q = this.emu.canvas; if (!q || !q.width) return; const j = performance.now(); if (this.ds && j - this.letzteProbe > 95) { this.letzteProbe = j; this.probe(j); }
    const zeigerAn = this.zeig.bis > j; const kampf = this.imKampf(); this.menue = kampf && (zeigerAn || this.kampf.zeigt); this.haupt = !this.ds || kampf ? 'oben' : zeigerAn || this.auto.haupt === 'unten' ? 'unten' : 'oben';
    const l = this.layout(); const stand = this.haupt + this.menue + EINST.kampf; if (this.stand !== stand) { this.stand = stand; document.body.classList.toggle('kampfmenue', this.menue); document.body.classList.toggle('rechts', EINST.kampf === 'rechts'); dispatchEvent(new CustomEvent('schirm', { detail: this.haupt })); }
    if (!this.m) { this.m = { ...l.m }; this.n = { ...l.n }; } if (this.n.a <= .03 && l.n.a) Object.assign(this.n, l.n, { a: this.n.a }); if (!l.n.a) l.n = { a: 0 }; // Beim Ein- und Ausblenden bleibt das kleine Bild an seinem Platz
    const f = matchMedia('(prefers-reduced-motion:reduce)').matches ? 1 : .22; for (const [a, b] of [[this.m, l.m], [this.n, l.n]]) for (const k in b) a[k] = Math.abs(b[k] - a[k]) < .4 && k !== 'a' ? b[k] : a[k] + (b[k] - a[k]) * f;
    const x = this.x, hh = this.ds ? q.height / 2 : q.height, sy = n => n === 'unten' ? hh : 0, neben = this.haupt === 'oben' ? 'unten' : 'oben', m = this.m;
    if (m.x > .5 || m.x + m.w < this.W - .5 || m.y > .5) { const farbig = EINST.breit === 'original' || this.haupt === 'unten'; if (farbig || m.y > .5) { this.r1x.drawImage(q, 0, sy(this.haupt), q.width, hh, 0, 0, 12, 7); this.r2x.globalAlpha = .12; this.r2x.drawImage(this.r1, 0, 0, 120, 68); x.imageSmoothingQuality = 'high'; x.drawImage(this.r2, 0, 0, this.W, this.H); x.fillStyle = 'rgba(8,10,13,.52)'; x.fillRect(0, 0, this.W, this.H); } if (!farbig) this.seiten(q, sy(this.haupt), hh); }
    const teil = (n, r, gross) => { let s = q, a = [0, sy(n), q.width, hh]; if (gross && EINST.filter === 'weich') { const nw = this.ds ? 256 : 240, nh = Math.round(nw / this.asp); if (this.nat?.width !== nw || this.nat.height !== nh) { this.nat = document.createElement('canvas'); this.nat.width = nw; this.nat.height = nh; this.natx = this.nat.getContext('2d'); } this.natx.drawImage(q, ...a, 0, 0, nw, nh); s = this.nat; a = [0, 0, nw, nh]; } x.drawImage(s, ...a, Math.round(r.x), Math.round(r.y), Math.round(r.w), Math.round(r.h)); }; teil(this.haupt, m, true); if (this.ds) { if (this.haupt === 'oben') Online.malen(x, m); Seelen.malen(x, m, this.haupt); Attacken.malen(x, m, this.haupt); }
    if (EINST.filter === 'lcd' || EINST.filter === 'crt') { this.raster(); x.drawImage(this.ov, 0, 0, this.ovw, this.ov.height, m.x, m.y, m.w, m.h); }
    if (this.n.a > .03) { x.globalAlpha = Math.min(1, this.n.a); const r = Math.max(3, Math.round(this.H / 240)); x.fillStyle = '#14121f'; x.fillRect(this.n.x - r * 2, this.n.y - r * 2, this.n.w + r * 4, this.n.h + r * 4); x.fillStyle = '#ffffff'; x.fillRect(this.n.x - r, this.n.y - r, this.n.w + r * 2, this.n.h + r * 2); teil(neben, this.n); if (neben === 'oben') Online.malen(x, this.n); Seelen.malen(x, this.n, neben); Attacken.malen(x, this.n, neben); x.globalAlpha = 1; }
    if (zeigerAn) { const r = this.haupt === 'unten' ? m : this.n, s = Math.max(2, Math.round(this.H / 270)), px = Math.round(r.x + r.w * this.zeig.u), py = Math.round(r.y + r.h * this.zeig.v), k = this.zeig.ab ? 2 : 3; for (const [f, d] of [['#1c1826', 1], ['#ffffff', 0]]) { x.fillStyle = f; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) x.fillRect(px + a * k * s - (a ? 1 + d : 0) * s - (a ? 0 : (.5 + d) * s), py + b * k * s - (b ? 1 + d : 0) * s - (b ? 0 : (.5 + d) * s), (a ? 2 + 2 * d : 1 + 2 * d) * s, (b ? 2 + 2 * d : 1 + 2 * d) * s); } }
  }
  probe(j) { this.p1x.drawImage(this.emu.canvas, 0, 0, 64, 96); this.p2x.drawImage(this.p1, 0, 0); const d = this.p2x.getImageData(0, 0, 64, 96).data, o = Abdruck.aus(d, 0), u = Abdruck.aus(d, 48);
    const heap = this.emu.Module.HEAPU8, welt = this.leser ? this.leser.lies(heap, j) : undefined, k = this.kampf; if (welt) this.weltAt = j;
    const stelle = welt === null && EINST.kampf !== 'gross' && EINST.schirm !== 'beide' ? this.leser.kampf(heap, k.an) : 0;
    if (stelle !== k.an) { if (stelle) k.start(j, stelle, j - this.weltAt < 12000); else k.ende(); Object.assign(this.auto, { haupt: 'oben', wunsch: 'oben', wunschSeit: j, hand: null, lauf: null, probe: null }); }
    if (k.an) { if (EINST.schirm === 'auto') k.schritt(j, u, j - Eingabe.letzte, Takt.tempo); else k.unten = u; }
    if (EINST.schirm === 'auto' && !this.imKampf()) this.auto.schritt(j, o, u, Eingabe.richtungSeit > 0, j - Eingabe.letzte, welt); else { this.auto.oben = o; this.auto.unten = u; if (k.an && !this.auto.zwang) this.auto.haupt = this.auto.wunsch = 'oben'; }
    if (this.auto.neu || k.neu) { this.auto.neu = k.neu = false; this.g.schirm = { v: 2, bilder: this.auto.export(), ruhe: k.export() }; box.aendern(this.g.id, { schirm: this.g.schirm }).catch(() => {}); } }
  geladen() { this.kampf.ende(); this.weltAt = -1e9; } // Ein Slot kann mitten im Kampf liegen
  wechseln() { if (!this.ds) return; const k = this.imKampf(); if (this.zeig.bis > performance.now()) { this.zeig.bis = 0; if (k ? !this.kampf.zeigt : this.auto.haupt === 'oben') return; } if (k) return this.kampf.wechseln(); if (EINST.schirm === 'auto') this.auto.wechseln(); else this.auto.haupt = this.auto.haupt === 'oben' ? 'unten' : 'oben'; }
  vergessen() { const z = this.auto.zwang; this.auto = new Automatik([]); this.auto.zwang = z; this.kampf.ende(); this.kampf.ruhe = []; this.g.schirm = null; return box.aendern(this.g.id, { schirm: null }); }
  tipp(art, u, v) { const r = this.emu.canvas.getBoundingClientRect(), o = { bubbles: true, cancelable: true, view: window, button: 0, buttons: art === 'mouseup' ? 0 : this.gedr || art === 'mousedown' ? 1 : 0, clientX: r.left + r.width * u, clientY: r.top + r.height * (.5 + .5 * v) }; if (art !== 'mousemove') this.emu.canvas.dispatchEvent(new MouseEvent('mousemove', o)); this.emu.canvas.dispatchEvent(new MouseEvent(art, o)); this.gedr = art === 'mousedown' ? true : art === 'mouseup' ? false : this.gedr; }
  zeiger(x, y, ab) { if (!this.ds) return; const j = performance.now(), m = Math.hypot(x, y), z = this.zeig; if (m > .18) { const s = .021 * m * m; z.u = Math.min(.995, Math.max(.005, z.u + x * s)); z.v = Math.min(.995, Math.max(.005, z.v + y * s * 4 / 3)); z.bis = j + 3000; if (z.ab) this.tipp('mousemove', z.u, z.v); }
    if (z.bis <= j) { if (z.ab) { z.ab = false; this.tipp('mouseup', z.u, z.v); } return; } if (ab !== z.ab) { z.ab = ab; z.bis = j + 3000; this.tipp(ab ? 'mousedown' : 'mouseup', z.u, z.v); } }
  // Das Spiel fragt nach einem Namen: Die Tastatur ist unten, also muss der untere Bildschirm nach vorne, auch wenn sonst von Hand gewechselt wird
  namensfeld(an) { const a = this.auto; a.zwang = an; if (EINST.schirm !== 'auto') { if (an) { this.vorName = a.haupt; a.haupt = 'unten'; } else if (this.vorName) { a.haupt = this.vorName; this.vorName = null; } } else if (an) a.haupt = 'unten'; }
  zeigerAn() { return this.zeig.bis > performance.now(); }
  maus() { const ort = e => { if (!this.ds || !this.m) return null; const r = this.haupt === 'unten' ? this.m : this.n.a > .5 ? this.n : null; if (!r) return null; const u = (e.clientX * this.d - r.x) / r.w, v = (e.clientY * this.d - r.y) / r.h; return { u, v, drin: u >= 0 && u <= 1 && v >= 0 && v <= 1 }; }; let t; const kl = v => Math.min(.995, Math.max(.005, v));
    this.c.addEventListener('mousedown', e => { e.preventDefault(); if (e.button === 2) { Eingabe.maus = true; return; } if (e.button) return; const o = ort(e); if (o?.drin) this.tipp('mousedown', kl(o.u), kl(o.v)); });
    addEventListener('mouseup', e => { if (!e.isTrusted) return; if (e.button === 2) Eingabe.maus = false; if (e.button === 0 && this.gedr && !this.zeig.ab) { const o = ort(e) || { u: .5, v: .5 }; this.tipp('mouseup', kl(o.u), kl(o.v)); } });
    addEventListener('mousemove', e => { if (!e.isTrusted) return; document.body.classList.add('maus'); clearTimeout(t); t = setTimeout(() => document.body.classList.remove('maus'), 2500); const o = ort(e); if (o && (o.drin || this.gedr) && !this.zeig.ab) this.tipp('mousemove', kl(o.u), kl(o.v)); }); this.c.addEventListener('contextmenu', e => e.preventDefault()); }
}
if (typeof module !== 'undefined') module.exports = { Abdruck, Automatik, Kampfwahl };
