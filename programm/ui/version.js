// Welche Version läuft hier, und passt sie zu der des Freundes?
const Fassung = { nr: '',
  vergleich(a, b) { const x = a.split('.').map(Number), y = b.split('.').map(Number); return x[0] - y[0] || x[1] - y[1] || x[2] - y[2]; },
  // Vor 2.9.0 schickt die App keine Version mit, ein leeres Feld heißt also: älter
  text(eigene, l) { const alt = l.filter(p => !p.info.version || this.vergleich(p.info.version, eigene) < 0), neu = l.filter(p => p.info.version && this.vergleich(p.info.version, eigene) > 0);
    if (neu.length) return { ich: true, text: `${neu[0].name} hat Version ${neu[0].info.version}, du hast ${eigene}. Hol dir das Update, damit alles zusammenpasst.` };
    return alt.length ? { ich: false, text: `${alt.map(p => p.name).join(' und ')} ${alt.length > 1 ? 'haben' : 'hat'} ${alt.length === 1 && alt[0].info.version ? 'Version ' + alt[0].info.version : 'eine ältere Version'}, du hast ${eigene}. Dort den Loop Emulator beenden und neu starten, dann kommt das Update.` } : null; },
  launcher: () => tu(() => box.launcher()),
  hinweis(l) { const t = this.nr && this.text(this.nr, l); return t ? el('div', { className: 'block', id: 'fassung' }, el('p', { className: 'wichtig', textContent: t.text }), t.ich && el('button', { textContent: 'Jetzt updaten', onclick: this.launcher() })) : null; },
  kasten() { const k = document.querySelector('#version'); if (k && this.nr) k.replaceChildren(el('b', { textContent: 'Version ' + this.nr }), el('button', { textContent: 'Nach Updates suchen', onclick: this.launcher() })); } };
if (typeof box !== 'undefined') { box.version().then(v => { Fassung.nr = v; Fassung.kasten(); }).catch(() => {}); addEventListener('ansicht', () => Fassung.kasten()); }
if (typeof module !== 'undefined') module.exports = { Fassung };
