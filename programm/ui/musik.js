// Menümusik "Loop": eigenes Stück für den Loop Emulator, komplett im Code erzeugt.
// Fünf Stimmen wie auf alten Konsolen: Melodie, zweite Stimme und Arpeggio (Pulswellen), Bass (Dreieck), Schlagzeug (Rauschen).
// Noten: Tonname, Oktave, Punkt, Länge in Sechzehnteln. "-" ist eine Pause. Jeder Takt hat 16 Sechzehntel.
const Musik = {
  schritt: 60 / 126 / 4,
  thema: `a4.3 d5.3 e5.2 f#5.6 -.2 | e5.3 c#5.3 a4.2 e5.4 f#5.2 g5.2 | f#5.3 d5.3 b4.2 d5.6 c#5.2 | c#5.3 a4.3 f#4.2 a4.4 b4.2 c#5.2`,
  teile() {
    const A = { akkorde: 'D A/C# Bm7 F#m7 Gmaj7 D/F# Em7 A7', melodie: this.thema + ` | d5.3 b4.3 g4.2 b4.4 d5.2 g5.2 | f#5.3 e5.3 d5.2 a4.6 d5.2 | e5.2 f#5.2 g5.3 f#5.3 e5.2 d5.2 b4.2 | c#5.4 e5.4 a5.4 g5.2 e5.2` };
    const A2 = { akkorde: 'D A/C# Bm7 F#m7 Gmaj7 A Bb,C D', melodie: this.thema + ` | d5.3 g5.3 b5.2 a5.4 g5.2 f#5.2 | e5.3 a5.3 c#6.2 b5.4 a5.2 g5.2 | f5.3 d5.3 bb4.2 g5.3 e5.3 c5.2 | d5.8 f#5.2 e5.2 d5.4` };
    return [
      { akkorde: 'D Gmaj7 Bm7 A7', arp: 'auf', bass: 'lang', trommel: 'keine' },
      { ...A, arp: 'auf', bass: 'spring', trommel: 'leicht' },
      { ...A2, arp: 'auf', bass: 'spring', trommel: 'voll', zweite: true },
      { akkorde: 'Bbmaj7 C Am7 Dm7 Bbmaj7 C F A7', arp: 'stoss', bass: 'lauf', trommel: 'voll', puls: .5,
        melodie: `f5.2 d5.2 f5.2 a5.4 g5.2 f5.4 | e5.2 c5.2 e5.2 g5.4 f5.2 e5.4 | c5.2 a4.2 c5.2 e5.4 d5.2 c5.4 | d5.6 a4.2 d5.2 e5.2 f5.2 g5.2 | a5.3 f5.3 d5.2 f5.2 g5.2 a5.2 bb5.2 | c6.3 bb5.3 g5.2 e5.2 g5.2 c6.2 bb5.2 | a5.6 f5.2 c5.2 f5.2 a5.2 c6.2 | c#6.6 a5.2 g5.2 e5.2 c#5.2 a4.2` },
      { akkorde: 'Gmaj7 F#m7 Em7 D Gmaj7 F#7 Bm7 E7', arp: 'welle', bass: 'lang', trommel: 'ruhig', puls: .5,
        melodie: `b4.12 d5.4 | c#5.12 a4.4 | g4.8 b4.8 | a4.14 -.2 | b4.8 d5.4 f#5.4 | e5.6 c#5.2 a#4.8 | b4.6 d5.2 f#5.8 | g#5.8 e5.4 b5.4` },
      { akkorde: 'Em7 F#m7 Gmaj7 B7', arp: 'stoss', bass: 'lauf', trommel: 'steigern', zweite: true,
        melodie: `e5.2 g5.2 b5.4 a5.2 g5.2 e5.4 | f#5.2 a5.2 c#6.4 b5.2 a5.2 f#5.4 | g5.2 b5.2 d6.4 c#6.2 b5.2 g5.4 | b5.2 a5.2 f#5.2 d#5.2 b4.2 d#5.2 f#5.2 a5.2` },
      { ...A, hoch: 2, arp: 'welle', bass: 'lauf', trommel: 'voll', zweite: true },
      { ...A2, hoch: 2, arp: 'welle', bass: 'lauf', trommel: 'voll', zweite: true },
      { akkorde: 'Gmaj7 A Bb A7', arp: 'auf', bass: 'spring', trommel: 'leicht', puls: .125,
        melodie: `b5.1 a5.1 g5.1 d5.1 b4.2 d5.2 g5.2 f#5.2 d5.4 | c#6.1 b5.1 a5.1 e5.1 c#5.2 e5.2 a5.2 g5.2 e5.4 | d6.1 c6.1 bb5.1 f5.1 d5.2 f5.2 bb5.2 a5.2 f5.4 | e5.4 g5.4 c#5.2 e5.2 -.4` }
    ];
  },
  ton(s) { const m = /^([a-g])([#b]?)(\d)$/.exec(s); return { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12 * (+m[3] + 1); },
  akkord(s, hoch) { const [, name, art, , tief] = /^([A-G][#b]?)(maj7|m7|m|7|)(\/([A-G][#b]?))?$/.exec(s), k = n => (this.ton(n.toLowerCase() + '3') + hoch) % 12;
    return { toene: { '': [0, 4, 7, 12], m: [0, 3, 7, 12], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11] }[art].map(i => k(name) + i), tief: k(tief || name) }; },
  // Rechnet das Stück einmal in Noten je Sechzehntel um
  bauen() {
    const noten = [], dazu = (i, n) => (noten[i] ||= []).push(n); let start = 0; const teile = this.teile();
    teile.forEach((t, nr) => {
      const hoch = t.hoch || 0, takte = t.akkorde.split(' ').map(x => x.split(',').map(a => this.akkord(a, hoch)));
      const bei = i => { const a = takte[i >> 4]; return a[a.length > 1 && i % 16 > 7 ? 1 : 0]; };
      let i = 0;
      for (const w of (t.melodie || '').split(/[\s|]+/).filter(Boolean)) {
        const [s, l] = w.split('.'), n = +l;
        if (s !== '-') { const h = this.ton(s) + hoch; dazu(start + i, { art: 'melodie', h, l: n, puls: t.puls || .25 });
          if (t.zweite && n > 1) { const moegl = bei(i).toene.flatMap(x => [x + 48, x + 60, x + 72]).filter(x => x <= h - 3); dazu(start + i, { art: 'zweite', h: Math.max(...moegl), l: n }); } }
        i += n;
      }
      for (let j = 0; j < takte.length * 16; j++) {
        const { toene, tief } = bei(j), p = j % 16, o = start + j, b = 36 + tief, letzter = j >= takte.length * 16 - 16;
        if (t.arp === 'auf') dazu(o, { art: 'arp', h: 60 + toene[[0, 1, 2, 3, 2, 1][j % 6]], l: 1 });
        else if (t.arp === 'welle') { const w = [0, 1, 2, 3, 4, 5, 6, 7, 6, 5, 4, 3, 2, 1, 2, 1][p]; dazu(o, { art: 'arp', h: 60 + toene[w % 4] + (w > 3 ? 12 : 0), l: 1 }); }
        else if ([2, 3, 6, 10, 11, 14].includes(p)) for (const x of [1, 2]) dazu(o, { art: 'arp', h: 60 + toene[x], l: 1, leise: .7 });
        if (t.bass === 'lang') { if (p === 0) dazu(o, { art: 'bass', h: b, l: 10 }); if (p === 10) dazu(o, { art: 'bass', h: b + 12, l: 4 }); }
        else if (t.bass === 'spring') { const x = { 0: 0, 3: 0, 6: 12, 8: 0, 11: 0, 14: 12 }[p]; if (x !== undefined) dazu(o, { art: 'bass', h: b + x, l: 2 }); }
        else if (p % 2 === 0) dazu(o, { art: 'bass', h: p === 14 ? b + 7 : b + (p % 4 ? 12 : 0), l: 1.6 });
        const T = t.trommel, voll = T === 'voll' || T === 'steigern';
        if (T === 'keine') { if (letzter && nr === 0 && p >= 12) dazu(o, { art: 'snare', laut: .4 + (p - 12) * .15 }); continue; }
        if (T === 'ruhig') { if (p === 0) dazu(o, { art: 'kick' }); if (p === 8) dazu(o, { art: 'snare', laut: .5 }); if (p % 4 === 2) dazu(o, { art: 'hat' }); continue; }
        if (p === 0 || p === 8 && !voll || voll && [6, 10].includes(p)) dazu(o, { art: 'kick' });
        if (p === 4 || p === 12) dazu(o, { art: 'snare', laut: 1 });
        if (T === 'steigern' && letzter && p > 7 || voll && letzter && [13, 14, 15].includes(p)) dazu(o, { art: 'snare', laut: .3 + (p - 7) * .07 });
        if (voll ? p % 2 === 0 || p === 15 : p % 4 === 2) dazu(o, { art: 'hat', offen: p === 14 && voll });
      }
      start += takte.length * 16;
    });
    this.noten = noten; this.laenge = start; this.anfang = teile[0].akkorde.split(' ').length * 16; // die Einleitung kommt nur beim ersten Mal
  },
  welle(c, breite) { const n = 48, re = new Float32Array(n), im = new Float32Array(n); for (let k = 1; k < n; k++) { re[k] = 2 * Math.sin(2 * Math.PI * k * breite) / (k * Math.PI); im[k] = 2 * (1 - Math.cos(2 * Math.PI * k * breite)) / (k * Math.PI); } return c.createPeriodicWave(re, im, { disableNormalization: true }); },
  rauschen(c) { const b = c.createBuffer(1, c.sampleRate, c.sampleRate), d = b.getChannelData(0); let r = 1, halt = 0; for (let i = 0; i < d.length; i++) { halt += 22050 / c.sampleRate; if (halt >= 1) { halt--; r = r >> 1 | ((r ^ r >> 1) & 1) << 14; } d[i] = r & 1 ? .5 : -.5; } return b; },
  // Baut Klangfarben und Mischpult für einen AudioContext, ziel ist der Lautstärkeregler
  geraet(c, ziel) {
    if (!this.noten) this.bauen();
    const bus = (laut, seite) => { const g = c.createGain(), p = c.createStereoPanner(); g.gain.value = laut; p.pan.value = seite; g.connect(p).connect(ziel); return g; };
    const g = { c, wellen: { .125: this.welle(c, .125), .25: this.welle(c, .25), .5: this.welle(c, .5) }, rausch: this.rauschen(c), melodie: bus(.62, 0), zweite: bus(.27, .3), arp: bus(.2, -.35), bass: bus(1.25, 0), trommel: bus(.6, 0), echo: bus(.17, .4) };
    const d = c.createDelay(1); d.delayTime.value = this.schritt * 3; g.melodie.connect(d).connect(g.echo); return g;
  },
  // Position im Stück nach i Schritten, mit Schleife hinter der Einleitung
  stelle(i) { return i < this.laenge ? i : this.anfang + (i - this.anfang) % (this.laenge - this.anfang); },
  spiele(g, i, t) { for (const n of this.noten[this.stelle(i)] || []) this.note(g, n, t); },
  note(g, n, t) {
    const c = g.c, v = c.createGain(), a = v.gain;
    if (n.art === 'hat' || n.art === 'snare') {
      const q = c.createBufferSource(), f = c.createBiquadFilter(), hat = n.art === 'hat', l = hat ? n.offen ? .11 : .035 : .13; q.buffer = g.rausch; f.type = 'highpass'; f.frequency.value = hat ? 7000 : 1400;
      a.setValueAtTime(hat ? .22 : .55 * n.laut, t); a.exponentialRampToValueAtTime(.001, t + l); q.connect(f).connect(v).connect(g.trommel); q.start(t, hat ? .3 : 0); q.stop(t + l); return;
    }
    const o = c.createOscillator();
    if (n.art === 'kick') { o.type = 'triangle'; o.frequency.setValueAtTime(170, t); o.frequency.exponentialRampToValueAtTime(45, t + .09); a.setValueAtTime(1, t); a.linearRampToValueAtTime(0, t + .12); o.connect(v).connect(g.trommel); o.start(t); o.stop(t + .13); return; }
    const l = n.l * this.schritt * (n.art === 'arp' ? .85 : .94), hz = 440 * 2 ** ((n.h - 69) / 12), laut = n.leise || 1, ende = { melodie: .6, zweite: .55, arp: .25, bass: .85 }[n.art];
    if (n.art === 'bass') o.type = 'triangle'; else o.setPeriodicWave(g.wellen[n.art === 'melodie' ? n.puls : n.art === 'arp' ? .125 : .5]);
    o.frequency.setValueAtTime(hz, t);
    if (n.art === 'melodie' && n.l >= 4) { const z = c.createOscillator(), h = c.createGain(); z.frequency.value = 5.5; h.gain.setValueAtTime(0, t + .18); h.gain.linearRampToValueAtTime(14, t + .4); z.connect(h).connect(o.detune); z.start(t); z.stop(t + l); }
    a.setValueAtTime(0, t); a.linearRampToValueAtTime(laut, t + .004); a.linearRampToValueAtTime(laut * ende, t + l * .75); a.linearRampToValueAtTime(0, t + l); o.connect(v).connect(g[n.art]); o.start(t); o.stop(t + l + .01);
  }
};
