// Tastatur, Maus und Controller. Im Spiel gehen Aktionen an den Emulator, in Menüs steuern sie die Oberfläche.
const AKTIONEN = [['hoch', 'Hoch'], ['runter', 'Runter'], ['links', 'Links'], ['rechts', 'Rechts'], ['ok', 'Bestätigen (A)'], ['weg', 'Zurück / Rennen (B)'], ['menue', 'Spielmenü (X)'], ['item', 'Basis-Item (Y)'], ['l', 'L-Taste'], ['r', 'R-Taste'], ['start', 'Start'], ['start2', 'Start der Konsole'], ['select', 'Select'], ['turbo', 'Turbo (halten)'], ['tempo', 'Tempo x1 bis x5'], ['schirm', 'Bildschirm wechseln'], ['skip', 'Dialog überspringen']];
const STD = { tasten: { hoch: ['KeyW', 'ArrowUp'], runter: ['KeyS', 'ArrowDown'], links: ['KeyA', 'ArrowLeft'], rechts: ['KeyD', 'ArrowRight'], ok: ['Space', 'Enter', 'KeyE'], weg: ['ShiftLeft', 'Backspace'], menue: ['Tab', 'KeyM'], item: ['KeyQ'], l: ['Digit1'], r: ['Digit3'], start: ['KeyP'], start2: ['KeyO'], select: ['KeyI'], turbo: ['KeyF'], tempo: ['KeyV'], schirm: ['KeyC'], skip: ['KeyT'] },
  pad: { hoch: 12, runter: 13, links: 14, rechts: 15, ok: 0, weg: 1, item: 2, menue: 3, l: 4, r: 5, schirm: 6, turbo: 7, select: 8, start: 9, start2: 10, tempo: 11, skip: 10 }, schirm: 'auto', kampf: 'links', wirkung: 'an', team: 'an', freund: 'an', breit: 'spiegel', filter: 'scharf', hell: 100, kontrast: 100, farbe: 100, aufl: 1, bewegt: true, jahreszeit: 'sommer', fps: false, vollbild: true, ton: 60, tonMenue: 10, musik: 10, laut: 1, hinterPause: false, turbo: 3, rennen: false };
const EINST = JSON.parse(JSON.stringify(STD));
async function einstLaden() { const e = await box.einst(); for (const k in e) if (k in EINST) EINST[k] = typeof EINST[k] === 'object' ? { ...EINST[k], ...e[k] } : e[k];
  // Neu ab Werk belegt: Was der Spieler selbst schon auf diese Taste gelegt hat, geht vor
  if (!e.tasten?.skip && Object.entries(EINST.tasten).some(([a, l]) => a !== 'skip' && l.includes('KeyT'))) EINST.tasten.skip = []; if (e.pad?.skip === undefined) EINST.pad.skip = EINST.pad.start2;
  // Bis 2.9.1 war das Menü ab Werk viel lauter (60 und 40). Wer daran nichts geändert hat, bekommt einmal die leisen Werte.
  if (!e.laut) { if (e.tonMenue === 60) EINST.tonMenue = 10; if (e.musik === 40) EINST.musik = 10; } }
const einstSichern = () => box.einstSetzen(EINST).catch(e => melde(e.message, true));
const NAMEN = { xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'Ansicht', 'Menü', 'L-Stick drücken', 'R-Stick drücken', 'Kreuz hoch', 'Kreuz runter', 'Kreuz links', 'Kreuz rechts', 'Xbox'], ps: ['Kreuz ✕', 'Kreis ○', 'Quadrat □', 'Dreieck △', 'L1', 'R1', 'L2', 'R2', 'Create', 'Options', 'L3', 'R3', 'Pfeil hoch', 'Pfeil runter', 'Pfeil links', 'Pfeil rechts', 'PS', 'Touchpad'] };
const tasteName = c => ({ Space: 'Leertaste', Enter: 'Enter', ShiftLeft: 'Umschalt links', ShiftRight: 'Umschalt rechts', Backspace: 'Rücktaste', Tab: 'Tab', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', ControlLeft: 'Strg links', KeyY: 'Z', KeyZ: 'Y' })[c] || c.replace(/^(Key|Digit)/, '').replace('Numpad', 'Num ');

const Eingabe = {
  geraet: 'tasten', art: 'xbox', tasten: new Set(), maus: false, ziel: null, aktiv: new Set(), seit: {}, gedrueckt: {}, warteLos: false, fangen: null, vorher: [], nav: {}, selectSeit: 0, richtungSeit: 0, stickAchse: '', letzte: 0,
  karte(g) { // Aktion -> Tasten der jeweiligen Konsole
    const pk = /^(IR[ABDE]|ADA|APA|CPU|IPK|IPG)/.test(g.code || ''), basis = { hoch: 4, runter: 5, links: 6, rechts: 7, l: 10, r: 11, start: 3, start2: 3, select: 2 };
    if (g.sys === 'nds') return { ...basis, ok: 8, weg: 0, menue: 9, item: 1, start: pk ? 9 : 3 };
    if (g.sys === 'snes') return { ...basis, ok: 0, weg: 8, item: 1, menue: 9 };
    if (g.sys === 'n64') return { ...basis, ok: 0, weg: 1, item: 1, turbo: 12 };
    return { ...basis, ok: 8, weg: 0, menue: 3, item: 2 };
  },
  pad() { const l = [...navigator.getGamepads()].filter(p => p && p.connected); return l.sort((a, b) => b.timestamp - a.timestamp)[0] || null; },
  menueOffen() { return document.querySelector('#frage[open]') || document.querySelector('dialog[open]') || document.querySelector('#alarm:not([hidden])') || document.querySelector('#szene:not([hidden])') || null; },
  bereich() { return this.menueOffen() || (this.ziel ? null : document.body); },
  name(a) { if (this.geraet === 'pad') return NAMEN[this.art][EINST.pad[a]] || '?'; return tasteName(EINST.tasten[a][0] || '?'); },
  start() {
    addEventListener('keydown', e => this.taste(e, true), true); addEventListener('keyup', e => this.taste(e, false), true); addEventListener('blur', () => { this.tasten.clear(); this.maus = false; });
    addEventListener('gamepadconnected', e => { this.erkennen(e.gamepad); melde(this.art === 'ps' ? 'PlayStation-Controller verbunden.' : 'Controller verbunden.'); }); addEventListener('gamepaddisconnected', () => { melde('Controller getrennt.'); this.ziel?.getrennt?.(); });
    const lauf = () => { try { this.tick(); } catch (e) { console.error(e); } requestAnimationFrame(lauf); }; requestAnimationFrame(lauf);
  },
  erkennen(p) { this.art = /054c|dualsense|dualshock|playstation|wireless controller/i.test(p.id) && !/xbox/i.test(p.id) ? 'ps' : 'xbox'; },
  benutzt(g) { if (this.geraet !== g) { this.geraet = g; document.body.dataset.geraet = g; dispatchEvent(new Event('geraet')); } },
  taste(e, runter) {
    if (this.fangen) { e.preventDefault(); e.stopImmediatePropagation(); if (runter && !e.repeat) { const f = this.fangen; this.fangen = null; f(e.code === 'Escape' ? null : { taste: e.code }); } return; }
    if (e.code === 'F11') { e.preventDefault(); if (runter && !e.repeat) box.vollbild(); return; }
    const b = this.bereich();
    if (b) { // Menü
      if (!runter) { this.tasten.delete(e.code); return; } const feld = e.target.matches?.('input:not([type=checkbox]),textarea,select');
      if (e.code === 'Escape' && (b.id === 'alarm' || b.id === 'szene')) e.preventDefault(); if (e.code === 'Escape' && b === document.body && !feld) window.seiteZurueck?.();
      const r = { ArrowUp: 'hoch', ArrowDown: 'runter', ArrowLeft: 'links', ArrowRight: 'rechts' }[e.code]; if (r && !feld) { e.preventDefault(); this.benutzt('tasten'); this.bewege(r); } else if (!feld && !e.repeat) this.antwort(a => EINST.tasten[a].includes(e.code)); return;
    }
    if (runter && this.ziel?.schreiben?.(e)) { e.preventDefault(); e.stopImmediatePropagation(); this.benutzt('tasten'); return; }
    if (e.altKey || e.ctrlKey && e.code !== 'ControlLeft') return;
    e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return; this.benutzt('tasten'); if (runter && this.antwort(a => EINST.tasten[a].includes(e.code))) return;
    if (runter) { if (e.code === 'Escape') { this.ziel.menue(); return; } this.tasten.add(e.code); if (EINST.tasten.schirm.includes(e.code)) this.ziel.wechseln(); if (EINST.tasten.tempo.includes(e.code)) this.ziel.tempo(); if (EINST.tasten.skip.includes(e.code)) this.ziel.skip?.(); } else this.tasten.delete(e.code);
    this.senden(this.sammeln(null));
  },
  // Eine Anfrage im Spiel beantworten: Tempo heißt ja, Turbo heißt nein. Die Taste löst dann sonst nichts aus.
  antwort(ist) { return ist('tempo') ? !!this.ziel?.antwort?.(true) : ist('turbo') ? !!this.ziel?.antwort?.(false) : false; },
  sammeln(p) {
    const an = new Set(); for (const [a] of AKTIONEN) if (EINST.tasten[a].some(c => this.tasten.has(c))) an.add(a);
    if (this.maus) an.add('weg');
    if (p) { for (const [a] of AKTIONEN) if (a !== 'select' && p.buttons[EINST.pad[a]]?.pressed) an.add(a);
      const x = p.axes[0] || 0, y = p.axes[1] || 0, m = Math.hypot(x, y); // vier Richtungen mit etwas Trägheit, damit die Figur nicht zittert
      if (m > .45) { const ax = Math.abs(x), ay = Math.abs(y); if (!this.stickAchse || (this.stickAchse === 'x' ? ay > ax * 1.35 : ax > ay * 1.35)) this.stickAchse = ax > ay ? 'x' : 'y'; an.add(this.stickAchse === 'x' ? (x < 0 ? 'links' : 'rechts') : (y < 0 ? 'hoch' : 'runter')); } else this.stickAchse = ''; }
    return an;
  },
  senden(an, p) {
    const z = this.ziel; if (!z || !z.bereit()) return; const jetzt = performance.now(), k = z.karte, soll = new Set();
    if (this.warteLos) { if (an.size || p && p.buttons.some(b => b.pressed)) an = new Set(); else this.warteLos = false; }
    const lauf = ['hoch', 'runter', 'links', 'rechts'].some(r => an.has(r)); if (!lauf) this.richtungSeit = 0; else if (!this.richtungSeit) this.richtungSeit = jetzt;
    if (EINST.rennen && this.richtungSeit && jetzt - this.richtungSeit > 250 && z.laufend()) an.add('weg');
    for (const a of an) if (k[a] !== undefined) soll.add(k[a]);
    if (z.n64) { const s = (i, v) => { if (this.gedrueckt['a' + i] !== v) { this.gedrueckt['a' + i] = v; z.sende(i, v); } }, t = (a, i) => EINST.tasten[a].some(c => this.tasten.has(c)) ? 1 : 0, ax = p?.axes || [0, 0, 0, 0], f = v => Math.abs(v) < .15 ? 0 : Math.min(1, Math.abs(v)); if (!p?.buttons[12]?.pressed) for (const i of [4, 5, 6, 7]) if (!(p && p.buttons[i + 8]?.pressed)) soll.delete(i);
      const w = v => Math.round(v * 0x7fff); s(16, w(Math.max(t('rechts'), ax[0] > 0 ? f(ax[0]) : 0))); s(17, w(-Math.max(t('links'), ax[0] < 0 ? f(ax[0]) : 0))); s(18, w(Math.max(t('runter'), ax[1] > 0 ? f(ax[1]) : 0))); s(19, w(-Math.max(t('hoch'), ax[1] < 0 ? f(ax[1]) : 0)));
      s(20, w(ax[2] > 0 ? f(ax[2]) : 0)); s(21, w(ax[2] < 0 ? -f(ax[2]) : 0)); s(22, w(ax[3] > 0 ? f(ax[3]) : 0)); s(23, w(ax[3] < 0 ? -f(ax[3]) : 0)); }
    else z.turbo(an.has('turbo'));
    for (const i of soll) if (!this.aktiv.has(i)) { this.aktiv.add(i); this.seit[i] = jetzt; this.letzte = jetzt; z.sende(i, 1); }
    // kurze Tipper mindestens zwei Bilder lang halten, sonst verschluckt das Spiel sie
    for (const i of [...this.aktiv]) if (!soll.has(i) && jetzt - this.seit[i] >= 50) { this.aktiv.delete(i); z.sende(i, 0); }
  },
  allesLos() { for (const i of this.aktiv) this.ziel?.sende(i, 0); this.aktiv.clear(); if (this.ziel?.n64) for (let i = 16; i < 24; i++) this.ziel.sende(i, 0); this.gedrueckt = {}; this.tasten.clear(); this.maus = false; this.ziel?.turbo(false); this.warteLos = true; this.selectSeit = 0; },
  tick() {
    const p = this.pad(), b = this.bereich(), neu = i => p && p.buttons[i]?.pressed && !this.vorher[i];
    if (p && (p.buttons.some(x => x.pressed) || p.axes.some(a => Math.abs(a) > .5))) { this.erkennen(p); this.benutzt('pad'); }
    // stumm: Knopf am Controller, der gerade geantwortet hat und bis zum Loslassen nichts mehr auslöst
    if (p && this.stumm >= 0 && !p.buttons[this.stumm]?.pressed) this.stumm = -1; let war = false; if (p && !this.fangen && !this.warteLos && this.antwort(a => neu(EINST.pad[a]))) { war = true; this.stumm = ['tempo', 'turbo'].map(a => EINST.pad[a]).find(neu); }
    if (this.fangen && p) { const i = p.buttons.findIndex((x, i) => x.pressed && !this.vorher[i]); if (i >= 0) { const f = this.fangen; this.fangen = null; f({ pad: i }); } }
    else if (b) { if (p) this.menuePad(p, neu); }
    else if (this.ziel && this.ziel.bereit()) {
      if (p && !this.warteLos) {
        if (neu(EINST.pad.schirm)) this.ziel.wechseln(); if (neu(EINST.pad.tempo) && !war && !this.ziel.zeigerAn()) this.ziel.tempo();
        // Ab Werk liegt das Überspringen mit auf dem Start-Knopf der Konsole. In einer Szene bekommt das Spiel ihn dann nicht.
        if (neu(EINST.pad.skip) && this.ziel.skip?.(true)) this.geskippt = EINST.pad.skip;
        const s = p.buttons[EINST.pad.select]?.pressed; // kurz: Select, halten: Menü
        if (s && !this.selectSeit) this.selectSeit = performance.now(); else if (s && this.selectSeit > 0 && performance.now() - this.selectSeit > 450) { this.selectSeit = -1; this.vorher = p.buttons.map(x => x.pressed); this.ziel.menue(); return; }
        else if (!s && this.selectSeit) { if (this.selectSeit > 0) this.tippen = performance.now() + 70; this.selectSeit = 0; }
        this.ziel.zeiger?.(p.axes[2] || 0, p.axes[3] || 0, this.stumm !== 11 && !!p.buttons[11]?.pressed || this.stumm !== EINST.pad.turbo && !!p.buttons[EINST.pad.turbo]?.pressed);
      }
      const an = this.sammeln(p); if (this.tippen > performance.now()) an.add('select'); if (this.ziel.zeigerAn?.() || this.stumm === EINST.pad.turbo) an.delete('turbo');
      if (this.geskippt >= 0) { if (!p?.buttons[this.geskippt]?.pressed) this.geskippt = -1; else for (const [a] of AKTIONEN) if (EINST.pad[a] === this.geskippt && !EINST.tasten[a].some(c => this.tasten.has(c))) an.delete(a); }
      this.senden(an, p);
    }
    this.vorher = p ? p.buttons.map(x => x.pressed) : [];
  },
  menuePad(p, neu) {
    if (this.warteLos) { if (p.buttons.some(x => x.pressed)) return; this.warteLos = false; }
    const j = performance.now(), x = p.axes[0] || 0, y = p.axes[1] || 0; let r = null;
    if (p.buttons[12]?.pressed || y < -.55) r = 'hoch'; else if (p.buttons[13]?.pressed || y > .55) r = 'runter'; else if (p.buttons[14]?.pressed || x < -.55) r = 'links'; else if (p.buttons[15]?.pressed || x > .55) r = 'rechts';
    if (r !== this.nav.r) { this.nav = { r, t: j + 350 }; if (r) this.bewege(r); } else if (r && j > this.nav.t) { this.nav.t = j + 110; this.bewege(r); }
    if (neu(0)) { const f = document.activeElement; if (f && f !== document.body && this.bereich().contains(f)) f.click(); else this.bewege('runter'); }
    if (neu(1) || neu(9) && this.ziel) { const d = document.querySelector('#frage[open]') || document.querySelector('dialog[open]'); if (d) { Klang.spiel('zu'); d.close(); } else window.seiteZurueck?.(); }
    for (const [i, s] of [[4, -1], [5, 1]]) if (neu(i)) { const t = [...this.bereich().querySelectorAll('[role=tab]')]; if (t.length) t[(t.findIndex(q => q.getAttribute('aria-selected') === 'true') + s + t.length) % t.length].click(); }
    const s = p.axes[3] || 0; if (Math.abs(s) > .3) { const d = this.bereich(); (d === document.body ? document.querySelector('.mitte:not([hidden])') || document.scrollingElement : d).scrollTop += s * 16; }
  },
  bewege(r) {
    const b = this.bereich(); if (!b) return; const alle = [...b.querySelectorAll('button:not(:disabled),input,select,textarea,article[tabindex]')].filter(e => e.offsetParent !== null), f = document.activeElement;
    if (f?.dataset?.wahl && (r === 'links' || r === 'rechts')) { f.dispatchEvent(new CustomEvent('stell', { detail: r === 'links' ? -1 : 1 })); Klang.spiel('weg'); return; }
    if (!alle.length) return; Klang.spiel('weg'); if (!alle.includes(f)) { (alle.find(e => e.dataset.erst) || alle.find(e => e.classList.contains('modul')) || alle.find(e => e.classList.contains('haupt')) || alle[0]).focus({ focusVisible: true }); return; }
    const a = f.getBoundingClientRect(), mx = a.x + a.width / 2, my = a.y + a.height / 2; let best = null, wert = 1e9;
    for (const e of alle) { if (e === f) continue; const c = e.getBoundingClientRect(), dx = c.x + c.width / 2 - mx, dy = c.y + c.height / 2 - my; const senk = r === 'hoch' || r === 'runter', vor = r === 'hoch' ? a.top - c.bottom : r === 'runter' ? c.top - a.bottom : r === 'links' ? a.left - c.right : c.left - a.right; if (vor < -4) continue;
      const quer = senk ? Math.max(0, c.left - a.right, a.left - c.right) + Math.abs(dx) * .15 : Math.max(0, c.top - a.bottom, a.top - c.bottom) * 4 + Math.abs(dy) * .3; const w = Math.max(0, vor) + quer * 2; if (w < wert) { wert = w; best = e; } }
    if (best) { best.focus({ focusVisible: true }); best.scrollIntoView({ block: 'nearest' }); }
  }
};
// Einstellungen, im Hauptmenü und im Spiel gleich
let einstReiter = 'Grafik';
function einstellungenBauen(neuZeichnen, imSpiel) {
  const wahl = (titel, hilfe, key, opt) => { const w = el('span'), k = el('button', { className: 'wert', ariaLabel: titel }, el('i', { textContent: '◀' }), w, el('i', { textContent: '▶' })); k.dataset.wahl = 1; const setz = () => { const o = opt.find(o => o[0] === EINST[key]) || opt[0]; w.textContent = o[1]; }, stell = d => { const i = Math.max(0, opt.findIndex(o => o[0] === EINST[key])); EINST[key] = opt[(i + d + opt.length) % opt.length][0]; setz(); einstSichern(); dispatchEvent(new CustomEvent('einst', { detail: key })); }; k.onclick = e => stell(e.detail && e.clientX && e.clientX < k.getBoundingClientRect().x + k.offsetWidth / 3 ? -1 : 1); k.addEventListener('stell', e => stell(e.detail)); setz(); return el('div', { className: 'wahl' }, el('div', {}, el('b', { textContent: titel }), hilfe && el('small', { textContent: hilfe })), k); };
  const an = [[true, 'An'], [false, 'Aus']], pro = (a, b, s) => { const l = []; for (let v = a; v <= b; v += s) l.push([v, v + ' %']); return l; };
  const zeile = ([a, n]) => { const fang = (b, art) => { b.textContent = art === 'taste' ? 'Taste ...' : 'Knopf ...'; Eingabe.warteLos = false; Eingabe.vorher = Array(20).fill(true); Eingabe.fangen = x => { if (x && art in x) { if (art === 'taste') { for (const k in EINST.tasten) EINST.tasten[k] = EINST.tasten[k].filter(c => c !== x.taste); EINST.tasten[a] = [x.taste]; } else { const alt = EINST.pad[a]; for (const k in EINST.pad) if (EINST.pad[k] === x.pad) EINST.pad[k] = alt; EINST.pad[a] = x.pad; } einstSichern(); } Eingabe.warteLos = true; neuZeichnen(); }; };
    return el('div', { className: 'belegung' }, el('span', { textContent: n }), el('button', { className: 'klein', ariaLabel: `Taste für ${n}`, textContent: EINST.tasten[a].map(tasteName).join(' / ') || 'Keine', onclick: e => fang(e.currentTarget, 'taste') }), el('button', { className: 'klein', ariaLabel: `Controller-Knopf für ${n}`, textContent: NAMEN[Eingabe.art][EINST.pad[a]] || 'Knopf ' + EINST.pad[a], onclick: e => fang(e.currentTarget, 'pad') })); };
  const seiten = {
    Grafik: () => [wahl('Breitbild', 'Künstlich 16:9 malt die Seiten weiter, ohne zu verzerren. Zoom füllt alles und schneidet beim Laufen oben und unten ab.', 'breit', [['spiegel', 'Künstlich 16:9'], ['zoom', 'Zoom'], ['original', 'Farbrand'], ['gefuellt', 'Gestreckt']]), wahl('Bildfilter', '', 'filter', [['scharf', 'Scharf'], ['weich', 'Weich'], ['lcd', 'Handheld-Raster'], ['crt', 'Röhrenfernseher']]), typeof Landschaft !== 'undefined' && wahl('Jahreszeit im Hauptmenü', 'Gilt für die Landschaft. Die Tageszeit kommt von der Uhr.', 'jahreszeit', Landschaft.JAHR), wahl('Bewegte Oberfläche', 'Zug, Mühle und Rauch im Hauptmenü. Aus schont langsame PCs.', 'bewegt', an), wahl('Teamanzeige', 'Zeigt links oben dein Team mit Lebenspunkten, bei Spielen, die die App kennt.', 'team', [['an', 'An'], ['aus', 'Aus']]), wahl('Teams deiner Freunde', 'Zeigt beim Zusammenspielen rechts oben ihre Teams mit Lebenspunkten.', 'freund', [['an', 'An'], ['aus', 'Aus']]), wahl('DS-Bildschirme', 'Automatisch holt den unteren dazu, wenn du ihn brauchst.', 'schirm', [['auto', 'Automatisch'], ['oben', 'Von Hand'], ['beide', 'Immer beide']]), wahl('Kampfmenü', 'Attacken, Beutel und Team liegen im Kampf über der Kampfszene. Geht in Diamant/Perl, Platin, Schwarz/Weiß und Schwarz 2/Weiß 2.', 'kampf', [['links', 'Overlay links'], ['rechts', 'Overlay rechts'], ['gross', 'Ganzer Bildschirm']]), wahl('Attacken-Hilfe', 'Zeigt im Kampf an jeder Attacke, wie gut sie gegen den Gegner wirkt, auch mit geänderten Typen vom Randomizer. Geht in Diamant/Perl und Platin.', 'wirkung', [['an', 'An'], ['aus', 'Aus']]), wahl('3D-Auflösung', 'Schärfere 3D-Welt bei DS. Nutzt dann den Kern DeSmuME, braucht einen starken PC und gilt ab dem nächsten Start.', 'aufl', [[1, 'Original'], [2, 'x2'], [3, 'x3'], [4, 'x4']]), wahl('Helligkeit', '', 'hell', pro(60, 140, 10)), wahl('Kontrast', '', 'kontrast', pro(60, 140, 10)), wahl('Farbkraft', '', 'farbe', pro(0, 200, 20)), wahl('Vollbild beim Spielen', '', 'vollbild', an), wahl('Bilder pro Sekunde zeigen', '', 'fps', an)],
    Ton: () => [wahl('Spiel', '', 'ton', pro(0, 100, 10)), wahl('Menütöne', '', 'tonMenue', pro(0, 100, 10)), wahl('Menümusik', '', 'musik', pro(0, 100, 10))],
    Spiel: () => [wahl('Turbo beim Halten', `${Eingabe.name('turbo')} halten macht das Spiel so schnell.`, 'turbo', [2, 3, 4, 5].map(v => [v, 'x' + v])), el('p', { className: 'leise', textContent: `${Eingabe.name('tempo')} schaltet das Tempo dauerhaft durch: x1, x2, x3, x4, x5. Spielst du mit Freunden, werden sie vorher gefragt, und Turbo zum Halten ist aus. Schafft dein PC es nicht, läuft es so schnell wie möglich.` }), el('p', { className: 'leise', textContent: `${Eingabe.name('skip')} überspringt in Diamant, Perl und Platin den laufenden Dialog. Bei Fragen, Kämpfen und am Ende der Szene hört es von selbst auf.${Eingabe.geraet === 'pad' ? '' : ` Am Controller: ${NAMEN[Eingabe.art][EINST.pad.skip] || 'Knopf ' + EINST.pad.skip}.`}` }), wahl('Automatisch rennen', 'Hält B beim Laufen. Klappt erst mit den Turbotretern.', 'rennen', an), wahl('Pause im Hintergrund', 'Hält an, wenn du in ein anderes Fenster wechselst.', 'hinterPause', an)],
    Steuerung: () => [el('p', { className: 'leise', textContent: 'Der rechte Stick bewegt den Touch-Zeiger, RT oder Stick drücken tippt. Rechte Maustaste ist Zurück. Select halten oder Esc öffnet das Menü.' }), el('div', { className: 'belegung leise' }, el('span', { textContent: 'Aktion' }), el('span', { textContent: 'Tastatur' }), el('span', { textContent: 'Controller' })), ...AKTIONEN.map(zeile), el('button', { className: 'klein', style: 'margin-top:14px', textContent: 'Standard wiederherstellen', onclick: () => { EINST.tasten = JSON.parse(JSON.stringify(STD.tasten)); EINST.pad = { ...STD.pad }; einstSichern(); neuZeichnen(); } })] };
  if (!seiten[einstReiter]) einstReiter = 'Grafik';
  return [el('div', { className: 'reiter', role: 'tablist' }, ...Object.keys(seiten).map(n => { const b = el('button', { role: 'tab', textContent: n, onclick: () => { einstReiter = n; neuZeichnen(true); } }); b.setAttribute('aria-selected', n === einstReiter); return b; })), el('div', { className: 'seite' }, ...seiten[einstReiter]().filter(Boolean), ...(imSpiel?.(einstReiter) || []))];
}
