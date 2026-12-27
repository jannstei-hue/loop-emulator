// Ton bei Turbo. Normal spielt der Kern seinen Ton selbst ab und wirft bei Turbo weg, was nicht in Echtzeit passt, das klingt abgehackt.
// Deshalb geht der Ton bei mehr als x1 komplett an strecker.js. Bei x1 bleibt alles beim Kern.
const Ton = { an: false, knoten: null, rest: [],
  async start(emu) { const AL = emu.Module.AL, c = AL?.currentCtx?.audioCtx; if (!c?.audioWorklet) return; await c.audioWorklet.addModule('strecker.js'); this.AL = AL; this.c = c;
    for (const n of ['scheduleSourceAudio', 'updateSourceTime']) { const alt = AL[n]; AL[n] = (src, ...a) => { if (this.an && src.state === 4114) return this.nimm(src); const e = alt(src, ...a); if (this.mit) this.abgreifen(src); return e; }; } this.bereit = true; if (this.wunsch > 1) this.tempo(this.wunsch); },
  quelle() { return Object.values(this.AL.currentCtx?.sources || {})[0]; },
  tempo(t) { this.wunsch = t; if (!this.bereit) return; const an = t > 1, src = this.quelle(); if (!src) return;
    if (an && !this.an) { this.verbinde(src); let n = src.audioQueue.reduce((n, q) => n + q._skipCount + 1, 0); while (n-- > 0 && src.bufQueue[src.bufsProcessed]?.id) src.bufQueue[src.bufsProcessed++].length = 0; src.audioQueue.length = 0; this.knoten.port.postMessage({ an: true, tempo: t }); this.an = true; }
    else if (an) this.knoten.port.postMessage({ tempo: t });
    else if (this.an) { this.nimm(src); this.schicken(); this.an = false; src.bufStartTime = Number.NEGATIVE_INFINITY; src.bufOffset = 0; this.knoten.port.postMessage({ aus: true }); } },
  // Im gemeinsamen Kampf hört ein zweiter Knoten mit, vor dem Lautstärkeregler, siehe fernton.js
  mithoeren(k) { const alt = this.mit; this.mit = k; const src = this.quelle(); if (alt) { for (const q of src?.audioQueue || []) if (q.mit === alt) q.disconnect(alt); if (this.knoten && this.knotenMit === alt) this.knoten.disconnect(alt); this.knotenMit = null; } if (!k) return; if (src) this.abgreifen(src); if (this.knoten) { this.knoten.connect(k); this.knotenMit = k; } },
  abgreifen(src) { for (const q of src.audioQueue) if (q.mit !== this.mit) { q.mit = this.mit; q.connect(this.mit); } },
  verbinde(src) { if (!this.knoten) this.knoten = new AudioWorkletNode(this.c, 'strecker', { numberOfInputs: 0, outputChannelCount: [2] }); if (this.ziel !== src.gain) { this.knoten.disconnect(); this.knoten.connect(src.gain); this.ziel = src.gain; if (this.mit) { this.knoten.connect(this.mit); this.knotenMit = this.mit; } } },
  // Meldet dem Kern jeden Puffer sofort als gespielt, dann wirft er nichts mehr weg. Mit Länge 0 spielt er ihn nach dem Turbo nicht noch einmal.
  nimm(src) { this.verbinde(src); while (src.bufsProcessed < src.bufQueue.length && src.bufQueue[src.bufsProcessed].id) { const b = src.bufQueue[src.bufsProcessed++]; if (b.length && b.audioBuf) this.rest.push(b.audioBuf); b.length = 0; } if (this.rest.length && !this.bald) { this.bald = true; queueMicrotask(() => { this.bald = false; this.schicken(); }); } return this.c.currentTime; },
  schicken() { const n = this.rest.reduce((s, b) => s + b.length, 0); if (!n) return; const l = new Float32Array(n), r = new Float32Array(n), rate = this.rest[0].sampleRate; let o = 0; for (const b of this.rest) { l.set(b.getChannelData(0), o); r.set(b.getChannelData(b.numberOfChannels > 1 ? 1 : 0), o); o += b.length; } this.rest = []; this.knoten.port.postMessage({ l, r, rate }, [l.buffer, r.buffer]); }
};
