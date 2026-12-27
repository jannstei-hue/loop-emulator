const SYSTEM = { nds: 'Nintendo DS', gba: 'Game Boy Advance', gb: 'Game Boy', snes: 'Super Nintendo', nes: 'NES', n64: 'Nintendo 64' };
const $ = s => document.querySelector(s);
function el(t, p = {}, ...k) { const e = document.createElement(t); for (const [a, v] of Object.entries(p)) { if (a.startsWith('on')) e.addEventListener(a.slice(2), v); else if (a in e && a !== 'list') e[a] = v; else e.setAttribute(a, v); } e.append(...k.filter(x => x !== null && x !== undefined && x !== false)); return e; }
let mT; function melde(t, schlecht, ms) { let m = $('#meldung'); if (!m) { m = el('div', { id: 'meldung', role: 'status' }); } ($('dialog[open]') || document.body).append(m); m.textContent = t; m.className = schlecht ? 'schlecht' : ''; m.hidden = false; clearTimeout(mT); mT = setTimeout(() => m.hidden = true, ms || (schlecht ? 8000 : 3500)); }
const tu = f => async (...a) => { try { return await f(...a); } catch (e) { melde(e.message, true); } };
function dauer(s) { const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return s < 60 ? 'Unter 1 Min' : h ? `${h} Std ${m} Min` : `${m} Min`; }
const kannTeam = g => !!Profile.von(g)?.team; // Erkennt die App Team und besiegte Pokémon selbst?

const FARBE = { nds: ['#c9d2e0', '#8794ab'], gba: ['#6a4be0', '#4a2fb0'], gb: ['#8fa81e', '#66790f'], snes: ['#e8752a', '#b05010'], nes: ['#d62f3f', '#981c2a'], n64: ['#0e9c84', '#076a59'] };
// Ohne Standbild bekommt das Modul im Hauptmenü eine eigene kleine Landschaft, sonst ein festes Treppenmuster in der Farbe der Konsole
const musterLager = new Map();
function muster(g) { if (typeof Landschaft !== 'undefined') { let u = musterLager.get(g.id); if (!u) { const k = parseInt(g.id.slice(0, 7), 16), c = document.createElement('canvas'), S = Landschaft.bauen(144, 108, { keim: k % 9973, zeit: ['tag', 'abend', 'nacht', 'morgen'][k % 4], jahr: ['fruehling', 'sommer', 'herbst'][(k >> 3) % 3], mond: .2 + (k >> 5) % 6 / 10, dorf: [.34, .9] }); c.width = 144; c.height = 108; Landschaft.malen(c.getContext('2d'), S, k % 20); musterLager.set(g.id, u = c.toDataURL()); } return u; }
  const c = document.createElement('canvas'), x = c.getContext('2d'), [a, b] = FARBE[g.sys] || FARBE.nds; c.width = 64; c.height = 48; let h = parseInt(g.id.slice(0, 7), 16); const n = 5 + h % 4, d = 3 + (h >> 4) % 4; for (let y = 0; y < 48; y += 4) for (let i = 0; i < 64; i += 4) { x.fillStyle = Math.floor((i / 4 + y / 4 * (h & 64 ? 1 : -1) + 64) / d) % n < n / 2 ? a : b; x.fillRect(i, y, 4, 4); } return c.toDataURL(); }
const coverUrl = g => g.cover ? `/bild/${g.id}-cover.png?${g.cover}` : muster(g);
const cover = (g, k = '') => el('div', { className: 'cover ' + k, style: `background-image:url("${coverUrl(g)}")` });
const icon = g => g.icon ? el('img', { className: 'icon', src: `/bild/${g.id}-icon.png`, alt: '' }) : null;
// Leiste mit den passenden Knöpfen für Tastatur, Xbox oder PlayStation
function hinweise(l) { const e = el('div', { className: 'hinweise' }), bau = () => { const pad = Eingabe.geraet === 'pad', ps = Eingabe.art === 'ps', K = { ok: pad ? (ps ? '✕' : 'A') : 'Enter', zu: pad ? (ps ? '○' : 'B') : 'Esc', wert: pad ? '◀ ▶' : '← →', tab: pad ? (ps ? 'L1 R1' : 'LB RB') : 'Klick' }; e.replaceChildren(...l.map(([k, t]) => el('span', {}, el('kbd', { textContent: K[k] }), t))); }; bau(); const f = () => { if (!e.isConnected) return removeEventListener('geraet', f); bau(); }; setTimeout(() => addEventListener('geraet', f)); return e; }
function frage(t, ja) { return new Promise(r => { const d = el('dialog', { id: 'frage' }, el('p', { textContent: t }), el('div', { className: 'reihe' }, el('button', { textContent: 'Nein', autofocus: true, onclick: () => d.close() }), el('button', { className: 'rot', textContent: ja, onclick: () => { d.returnValue = 'ja'; d.close(); } }))); d.onclose = () => { d.remove(); r(d.returnValue === 'ja'); }; document.body.append(d); d.showModal(); }); }
const tote = n => n === 1 ? '1 Toter' : n + ' Tote';
// Aus ['Max', 'Tom', 'Lea'] wird „Max, Tom und Lea“
const undListe = l => l.length < 2 ? l[0] || '' : l.slice(0, -1).join(', ') + ' und ' + l.at(-1);
