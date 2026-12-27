// Läuft im Ton-Thread, für den Ton im gemeinsamen Trainerkampf. Der Lauscher hört beim Host mit, der Hörer spielt den Ton beim Gast ab, siehe fernton.js.
class Lauscher extends AudioWorkletProcessor {
  constructor() { super(); this.n = Math.round(sampleRate / 50); this.leer(); this.port.onmessage = () => { this.aus = true; }; }
  leer() { this.l = new Float32Array(this.n); this.r = new Float32Array(this.n); this.i = 0; }
  process(ein) { const [l, r = l] = ein[0], n = l?.length || 128; for (let i = 0; i < n; i++) { if (l) { this.l[this.i] = l[i]; this.r[this.i] = r[i]; } if (++this.i === this.n) { this.port.postMessage({ l: this.l, r: this.r }, [this.l.buffer, this.r.buffer]); this.leer(); } } return !this.aus; }
}
registerProcessor('lauscher', Lauscher);

// Hält einen Vorrat, weil die Pakete ungleichmäßig ankommen. Reißt der Ton ab, wird der Vorrat größer, läuft er lange glatt, wieder kleiner.
const MIN = .08, MAX = .5, START = .11;
class Hoerer extends AudioWorkletProcessor {
  constructor({ processorOptions: o }) { super(); this.rate = o.rate; this.GR = 1 << 18; this.M = this.GR - 1; this.L = new Float32Array(this.GR); this.R = new Float32Array(this.GR); this.w = 4; this.p = 4; this.ziel = START; this.laut = 0; this.vl = this.vr = 0; this.risse = 0; this.still = 0; this.glatt = 0; this.mittel = 0; this.gemeldet = 0;
    this.port.onmessage = e => { const d = e.data; if (d.aus) this.aus = true; else { if (d.luecke) this.lueckeZu(d); this.dazu(d.l, d.r, d.l.length); } }; }
  dazu(l, r, n) { for (let i = 0; i < n; i++) { const k = this.w + i & this.M; this.L[k] = l ? l[i] : 0; this.R[k] = r ? r[i] : 0; } this.w += n; }
  // Fehlt ein Stück, wird davor aus- und danach eingeblendet, sonst knackt es
  lueckeZu(d) { const n = 96; for (let i = 0; i < n; i++) { const k = this.w - 1 - i & this.M; this.L[k] *= i / n; this.R[k] *= i / n; d.l[i] *= i / n; d.r[i] *= i / n; } this.dazu(null, null, d.luecke); }
  // Glatte Kurve durch vier Punkte, damit es beim Nachregeln nicht dumpf wird
  wert(B, p) { const i = Math.floor(p), t = p - i, M = this.M, a = B[i - 1 & M], b = B[i & M], c = B[i + 1 & M], d = B[i + 2 & M]; return b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))); }
  process(_, aus) { const [l, r] = aus[0], n = l.length, da = (this.w - this.p) / this.rate, dt = n / sampleRate;
    if (this.laeuft) { this.mittel += (da - this.mittel) * .02; this.glatt += dt; if (this.glatt > 20) { this.glatt = 0; this.ziel = Math.max(MIN, this.ziel * .85); }
      if (da < .003) { this.laeuft = false; this.risse++; this.still = 0; this.glatt = 0; } else if (this.mittel > this.ziel * 1.5 + .08) this.springt = true; }
    else { this.still += dt; if (da >= this.ziel) { this.laeuft = true; if (this.risse > (this.gezaehlt || 0)) { this.gezaehlt = this.risse; if (this.still < 1.5) { this.ziel = Math.min(MAX, this.ziel * 1.5); } } this.mittel = da; } }
    // Zu viel Vorrat heißt Verzögerung: kurz ausblenden und nach vorn springen
    if (this.springt && this.laut === 0) { this.p = Math.max(this.p, this.w - this.ziel * this.rate); this.mittel = this.ziel; this.springt = false; }
    const zuviel = this.mittel - this.ziel, schritt = this.rate / sampleRate * (Math.abs(zuviel) < .02 ? 1 : 1 + Math.max(-.004, Math.min(.004, zuviel * .05))), an = this.laeuft && !this.springt && !this.aus;
    for (let i = 0; i < n; i++) { if (this.laeuft && this.w - this.p > 3) { this.vl = this.wert(this.L, this.p); this.vr = this.wert(this.R, this.p); this.p += schritt; } this.laut = Math.max(0, Math.min(1, this.laut + (an ? 1 : -1) / 240)); l[i] = this.vl * this.laut; r[i] = this.vr * this.laut; }
    if ((this.gemeldet += dt) > .5) { this.gemeldet = 0; this.port.postMessage({ risse: this.risse, vorrat: da, ziel: this.ziel, laeuft: !!this.laeuft }); }
    return !(this.aus && this.laut === 0); }
}
registerProcessor('hoerer', Hoerer);
