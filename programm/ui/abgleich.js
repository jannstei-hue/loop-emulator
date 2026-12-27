// Damit der Freund aussieht wie vom Spiel gezeichnet: Die eigene Figur steht ja schon richtig im Bild. Wir suchen sie dort mit ihrem Bild aus der ROM
// und lesen ab, wie groß sie ist, wo genau sie auf ihrem Feld steht und wie das Licht (Tageszeit, Höhle, Haus) ihre Farben ändert. Genauso wird der Freund gemalt.
(G => {
  const B = 256, H = 192, GROESSEN = [1, .94, 1.06, .88, 1.12];
  // Deckende Punkte einer Figur in der Größe g, als Bildpunkte rund um ihren Fußpunkt
  function punkte(f, nr, g) { const n = Math.round(32 * g), l = []; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const X = Math.min(31, Math.floor((x + .5) / g)), Y = Math.min(31, Math.floor((y + .5) / g)), i = (Y * f.breit + nr * 32 + X) * 4; if (f.px[i + 3]) l.push(x, y, f.px[i], f.px[i + 1], f.px[i + 2]); } return l; }
  // Wie gut passt die Figur an diese Stelle? 1 ist genau, 0 ist Zufall. k ist das Licht je Farbe.
  function passt(b, l, x0, y0) { let n = 0; const st = [0, 0, 0], tt = [0, 0, 0], ss = [0, 0, 0], s1 = [0, 0, 0]; for (let i = 0; i < l.length; i += 5) { const x = x0 + l[i], y = y0 + l[i + 1]; if (x < 0 || y < 0 || x >= B || y >= H) continue; n++; const p = (y * B + x) * 4; for (let c = 0; c < 3; c++) { const s = b[p + c], t = l[i + 2 + c]; st[c] += s * t; tt[c] += t * t; ss[c] += s * s; s1[c] += s; } }
    if (n < l.length / 5 * .9 || n < 40) return null; let rest = 0, alles = 0; const k = st.map((v, c) => v / (tt[c] || 1)); for (let c = 0; c < 3; c++) { rest += ss[c] - k[c] * st[c]; alles += ss[c] - s1[c] * s1[c] / n; } return { w: alles > n * 30 ? 1 - rest / alles : 0, k }; }
  class Abgleich {
    constructor(alt) { this.k = [1, 1, 1]; this.dx = this.dy = 0; this.s = 1; this.w = 0; this.sicher = false; if (alt && [alt.dx, alt.dy, alt.s].every(Number.isFinite) && Math.abs(alt.dx) < 1 && Math.abs(alt.dy) < 2 && alt.s > .8 && alt.s < 1.2) Object.assign(this, { dx: alt.dx, dy: alt.dy, s: alt.s }); }
    ecke(b, f, g = b.g * this.s) { return [Math.round(b.x + this.dx * b.g - 16 * g), Math.round(b.y + (1 + this.dy) * b.g - f.fuss * g)]; }
    // bild: 256x192 in RGBA, f: Figur mit px, breit, fuss. b: Stelle der eigenen Figur aus aufBild. steht: nur dann zählt die genaue Stelle
    messen(bild, f, b, dir, steht) { let best = null; const eng = this.sicher || !steht; for (const s of eng ? [this.s] : GROESSEN) { const g = b.g * s, x0 = Math.round(b.x - 16 * g), y0 = Math.round(b.y + b.g - f.fuss * g), mx = eng ? Math.round(this.dx * b.g) : 0, my = eng ? Math.round(this.dy * b.g) : 4, rx = eng ? 3 : 7, ry = eng ? 3 : 12;
        for (let nr = 0; nr < 4; nr++) { const l = punkte(f, dir * 4 + nr, g); for (let y = my - ry; y <= my + ry; y++) for (let x = mx - rx; x <= mx + rx; x++) { const r = passt(bild, l, x0 + x, y0 + y); if (r && (!best || r.w > best.w + (s === best.s ? 0 : .01)) && r.k.every(v => v > .1 && v < 1.5)) best = { ...r, x, y, s, nr }; } } }
      if (!best || best.w < .62) { if (steht && this.sicher && ++this.daneben > 6) this.sicher = false; return null; } this.daneben = 0; const neu = !this.licht; this.licht = true; this.k = neu ? best.k : this.k.map((v, i) => Math.abs(v - best.k[i]) > .12 ? best.k[i] : v + (best.k[i] - v) * .4);
      if (steht && (!this.sicher || best.w > this.w)) { this.dx = best.x / b.g; this.dy = best.y / b.g; this.s = best.s; this.w = best.w; this.sicher = best.w > .75; } return best; }
    // Die Figur im Licht des Spiels
    bild(f) { const q = this.k.map(v => Math.round(v * 40)).join(); if (f.gefaerbt?.q === q) return f.gefaerbt.c; const c = document.createElement('canvas'), d = new Uint8ClampedArray(f.px); c.width = f.breit; c.height = 32; for (let i = 0; i < d.length; i += 4) for (let j = 0; j < 3; j++) d[i + j] *= this.k[j]; c.getContext('2d').putImageData(new ImageData(d, f.breit, 32), 0, 0); f.gefaerbt = { q, c }; return c; }
    // Steht die eigene Figur vor dem Freund, muss sie ihn verdecken: ihre Punkte auf dem Bild, null wenn sie sich nicht sicher finden lässt
    davor(bild, f, b, dir) { const [X, Y] = this.ecke(b, f); let best = null; for (let nr = 0; nr < 4; nr++) { const l = punkte(f, dir * 4 + nr, b.g * this.s); for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) { const r = passt(bild, l, X + x, Y + y); if (r && (!best || r.w > best.w)) best = { w: r.w, l, x: X + x, y: Y + y }; } } return best?.w > .55 ? best : null; }
  }
  Object.assign(G, { Abgleich });
})(typeof window === 'undefined' ? module.exports : window);
