// Spielfiguren und Pokémon-Bilder aus der eigenen ROM, gelesen in lib/bilder.js. Klappt das nicht, kommt null und es geht ohne Bild weiter.
const Figuren = { lager: new Map(),
  leinwand(b) { if (!b) return null; const c = el('canvas', { width: b.b, height: b.h }), px = new Uint8ClampedArray(b.px); c.getContext('2d').putImageData(new ImageData(px, b.b, b.h), 0, 0); return c; },
  // Alle 16 Bilder der Spielfigur nebeneinander: oben, unten, links, rechts mit je vier Schritten. Beim ersten Mal null, bis sie geladen sind.
  // ton färbt die Kleidung um, siehe toenen
  figur(id, frau, ton) { if (ton !== undefined && this.TOENE[ton] !== undefined) return this.bunt(this.figur(id, frau), ton); const k = String(id).split(':')[0] + !!frau; if (!this.lager.has(k)) { this.lager.set(k, null); box.figurBild(id, !!frau).then(b => { const c = this.leinwand(b); if (!c) return; let auf = 32, ab = 0; for (let y = 0; y < 32; y++) for (let x = 0; x < b.b; x++) if (b.px[(y * b.b + x) * 4 + 3]) { auf = Math.min(auf, y); ab = y + 1; } c.kopf = auf; c.fuss = ab; c.sohle = this.unten(b.px, b.b, 8); c.px = b.px; c.breit = b.b; this.lager.set(k, c); dispatchEvent(new Event('figuren')); }).catch(e => console.error(e)); } return this.lager.get(k); },
  // Unterste Zeile von Bild nr, Bild 8 steht nach links
  unten(px, breit, nr) { for (let y = 31; y >= 0; y--) for (let x = nr * 32; x < nr * 32 + 32; x++) if (px[(y * breit + x) * 4 + 3]) return y + 1; return 0; },
  // Mitspieler tragen andere Farben, damit man sie von sich selbst und vom Rivalen im Spiel unterscheidet: der zweite Spieler Grün, der dritte Blau, der vierte Lila
  TOENE: [130, 218, 280],
  bunt(f, ton) { if (!f?.px) return f; return (f.bunt ||= {})[ton] ||= (() => { const c = this.leinwand({ b: f.breit, h: f.px.length / 4 / f.breit, px: this.toenen(f.px, this.TOENE[ton], f.breit) }); c.px = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; return Object.assign(c, { kopf: f.kopf, fuss: f.fuss, sohle: f.sohle, breit: f.breit }); })(); },
  // Rot und Pink bekommen den neuen Farbton, Schatten und Lichter bleiben. Trägt die Figur kaum Rot, trifft es die häufigste andere Kleiderfarbe. Haut und Haare bleiben.
  // Mit breit bleiben auch die Schuhe, das sind die unteren drei Zeilen jedes Bildes: Dort sahen einzelne umgefärbte Punkte wie Fehler aus.
  toenen(px, ton, breit) { const farben = new Map(); let alle = 0; for (let i = 0; i < px.length; i += 4) if (px[i + 3]) { alle++; const k = px[i] << 16 | px[i + 1] << 8 | px[i + 2]; farben.set(k, (farben.get(k) || 0) + 1); }
    const hsv = k => { const r = k >> 16, g = k >> 8 & 255, b = k & 255, v = Math.max(r, g, b), d = v - Math.min(r, g, b); return { h: !d ? 0 : ((v === r ? (g - b) / d : v === g ? 2 + (b - r) / d : 4 + (r - g) / d) * 60 + 360) % 360, s: v ? d / v : 0, v: v / 255 }; };
    const l = [...farben].map(([k, n]) => ({ k, n, ...hsv(k) })), summe = l => l.reduce((a, f) => a + f.n, 0); let weg = l.filter(f => f.v > .15 && (f.h >= 352 || f.h <= 13 ? f.s > .5 : f.h >= 315 && f.s > .15));
    if (summe(weg) < alle * .05) { const rest = l.filter(f => f.v > .2 && f.s > .25 && f.h > 48 && f.h < 315).sort((a, b) => b.n - a.n)[0]; if (rest) weg = [...weg, ...l.filter(f => f.v > .15 && f.s > .2 && Math.abs(f.h - rest.h) < 25)]; }
    const tief = breit ? Array.from({ length: breit >> 5 }, (_, nr) => this.unten(px, breit, nr) - 3) : [], schuh = i => Math.floor(i / breit) >= tief[i % breit >> 5];
    const neu = new Map(weg.map(f => { const v = f.v * (ton < 180 ? .85 : 1), c = n => { const q = (n + ton / 60) % 6; return Math.round(255 * v * (1 - f.s * Math.max(0, Math.min(q, 4 - q, 1)))); }; return [f.k, [c(5), c(3), c(1)]]; })), aus = new Uint8ClampedArray(px); for (let i = 0; i < px.length; i += 4) { const c = px[i + 3] && !(breit && schuh(i / 4)) && neu.get(px[i] << 16 | px[i + 1] << 8 | px[i + 2]); if (c) aus.set(c, i); } return aus; },
  // Von vorn, für Lobby und Anzeigen
  portraet(id, frau, ton) { const f = this.figur(id, frau, ton); if (!f) return null; return f.vorn ||= (() => { const c = el('canvas', { width: 32, height: 32 }); c.getContext('2d').drawImage(f, 128, 0, 32, 32, 0, 0, 32, 32); return c.toDataURL(); })(); },
  // Lädt ein Pokémon in die Fläche, sobald es da ist
  mon(id, art) { const h = el('div', { className: 'monbild', hidden: true }); if (art) box.monBild(id, art).then(b => { const c = this.leinwand(b); if (c) { c.style.width = c.width * 2 + 'px'; h.append(c); h.hidden = false; } }).catch(e => console.error(e)); return h; },
  // Kleines Bild für die Teamanzeige. Sie wird oft neu gebaut, deshalb liegt jedes Bild fertig bereit und flackert nicht. null heißt: Die ROM liefert keins.
  mini(id, m) { if (m.ei) return el('div', { className: 'mini ei' }); const k = ['mini', String(id).split(':')[0], m.art, !!m.frau, !!m.schiller].join('|'), h = el('div', { className: 'mini' + (m.schiller ? ' schiller' : '') });
    const rein = c => { if (!c) return h.remove(); const x = el('canvas', { width: c.width, height: c.height }); x.getContext('2d').drawImage(c, 0, 0); h.append(x); };
    if (!this.lager.has(k)) this.lager.set(k, box.monBild(id, m.art, !!m.frau, !!m.schiller).then(b => this.leinwand(b)).catch(e => { console.error(e); return null; }).then(c => { this.lager.set(k, c); return c; }));
    const da = this.lager.get(k); if (da instanceof Promise) da.then(rein); else if (da) rein(da); else return null; return h; } };
