// Läuft im Ton-Thread. Bekommt bei Turbo mehr Ton, als in Echtzeit passt, und spielt ihn schneller ab, ohne dass er höher klingt oder Lücken bekommt.
// Verfahren (WSOLA): kurze Stücke werden überblendet, und jedes Stück wird so verschoben, dass seine Welle zum vorigen passt.
class Strecker extends AudioWorkletProcessor {
  constructor() { super(); this.GR = 1 << 18; this.M = this.GR - 1; this.L = new Float32Array(this.GR); this.R = new Float32Array(this.GR);
    this.H = 1024; this.S = 512; this.fenster = Float32Array.from({ length: this.H }, (_, i) => .5 - .5 * Math.cos(Math.PI * (i + .5) / this.H)); // H: halbes Stück, S: Suchweite
    this.outL = new Float32Array(this.H); this.outR = new Float32Array(this.H); this.rate = 48000; this.leeren(3);
    this.port.onmessage = e => { const d = e.data; if (d.an) this.leeren(d.tempo); if (d.tempo) this.zufluss = d.tempo; if (d.aus) this.aus = true; if (d.l) this.dazu(d.l, d.r, d.rate); }; }
  leeren(tempo) { this.w = 0; this.p = 0; this.alt = -1; this.o = this.H; this.bruch = 0; this.zufluss = tempo; this.neu = 0; this.seit = 0; this.laeuft = false; this.aus = false; this.laut = 0; this.vl = this.vr = 0; }
  dazu(l, r, rate) { this.rate = rate; for (let i = 0; i < l.length; i++) { const k = this.w + i & this.M; this.L[k] = l[i]; this.R[k] = r[i]; } this.w += l.length; this.neu += l.length; if (this.w - this.p > this.GR - 8192) this.p = this.w - this.GR / 2; }
  // Sucht die Stelle um p, die am besten an die Fortsetzung des vorigen Stücks anschließt
  passend(p) { const { L, R, M, H, S, alt } = this; if (alt < 0) return p; let best = p, wert = -Infinity;
    const guete = (q, st) => { let s = 0, e = 1e-6; for (let i = 0; i < H; i += st) { const a = L[alt + i & M] + R[alt + i & M], b = L[q + i & M] + R[q + i & M]; s += a * b; e += b * b; } return s / Math.sqrt(e); };
    for (let q = Math.max(0, p - S); q <= p + S; q += 4) { const g = guete(q, 4); if (g > wert) { wert = g; best = q; } }
    const m = best; wert = -Infinity; for (let q = Math.max(0, m - 3); q <= m + 3; q++) { const g = guete(q, 2); if (g > wert) { wert = g; best = q; } } return best; }
  // Nächstes Stück bauen. Das Tempo folgt dem, was wirklich ankommt, auch wenn der PC x5 nicht schafft.
  stueck() { const { H, S, M } = this, da = this.w - this.p, brauch = 2 * H + S, ziel = brauch + this.zufluss * this.rate * .065;
    if (!this.laeuft) { if (da < ziel) return false; this.laeuft = true; } if (da < brauch) { this.laeuft = false; this.alt = -1; return false; }
    const q = this.passend(this.p), a = this.alt, f = this.fenster, el = this.vl, er = this.vr; for (let i = 0; i < H; i++) { const w = f[i], x = q + i & M, y = a + i & M; this.outL[i] = this.L[x] * w + (a < 0 ? el : this.L[y]) * (1 - w); this.outR[i] = this.R[x] * w + (a < 0 ? er : this.R[y]) * (1 - w); }
    this.alt = q + H; const zuviel = (da - ziel) / (this.zufluss * this.rate); this.p += Math.round(H * Math.max(.5, this.zufluss * Math.min(1.6, Math.max(.6, 1 + zuviel * 3)))); this.o = 0; return true; }
  process(_, aus) { const [l, r = l] = aus[0], n = l.length, schritt = this.rate / sampleRate;
    this.seit += n; if (this.seit > sampleRate * .1) { const z = this.neu / (this.seit * schritt); if (z > .3) this.zufluss += (Math.min(8, z) - this.zufluss) * .3; this.neu = 0; this.seit = 0; }
    for (let i = 0; i < n; i++) { this.bruch += schritt; let leer = false; while (this.bruch >= 1) { this.bruch--; if (this.o >= this.H && !this.stueck()) { leer = true; this.bruch = 0; this.vl *= .99; this.vr *= .99; break; } this.al = this.vl; this.ar = this.vr; this.vl = this.outL[this.o]; this.vr = this.outR[this.o++]; }
      if (this.aus) this.laut = Math.max(0, this.laut - 1 / 960); else if (this.laut < 1) this.laut = Math.min(1, this.laut + 1 / 480);
      const b = leer ? 1 : this.bruch; l[i] = ((this.al || 0) * (1 - b) + this.vl * b) * this.laut; r[i] = ((this.ar || 0) * (1 - b) + this.vr * b) * this.laut; }
    return true; }
}
registerProcessor('strecker', Strecker);
