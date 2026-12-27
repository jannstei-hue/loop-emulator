// Das ganze Team ist besiegt: Der Lauf ist verloren und gesperrt, auch nach einem Neustart. Es bleibt nur neu anfangen, zu zweit gemeinsam.
// Gelöscht wird dabei nichts ungefragt. Hat sich die App geirrt, hebt man die Sperre in den Details des Spielstands auf.
const Verloren = { ich: '', er: '', offen: false,
  // Was beim Spielen entsteht und beim Neuanfang wegfällt. Alles andere in der Challenge sind Regeln und bleibt.
  LAUFEND: ['baelle', 'ohneBaelle', 'ohneLink', 'verziehen', 'starterGesucht', 'fangBestand', 'verloren'],
  zuZweit: () => !!g.zusammen && !!C()?.soullink, name: () => Online.da[0]?.name || partner_(), anlauf: () => C()?.anlauf || 0,
  sagen() { if (this.zuZweit() && Online.verbunden) return box.netzSenden('sicher', { t: 'verloren', w: this.ich === 'neu' ? 'neu' : 'tot', n: this.anlauf() }).catch(e => console.error(e)); },
  // team: das eigene, wenn man selbst ohnmächtig wurde, sonst null
  sperren(team) { const c = C(); if (c.verloren) return; c.verloren = { zeit: Date.now(), wer: team ? '' : this.name(), team: (team || []).map(m => ({ key: m.key, name: m.name, lv: m.lv, art: m.art })) }; Protokoll.sag('Verloren', c.verloren); merke(); box.sicherungLoeschen(id).catch(e => console.error(e)); Klang.spiel('tot'); this.bauen(); this.sagen(); },
  // Beim Laden eines verlorenen Laufs
  start() { if (C()?.verloren) { this.bauen(); this.sagen(); } },
  bauen() { const v = C()?.verloren, a = $('#alarm'), zwei = this.zuZweit(), wer = this.name(), da = Online.verbunden; if (!v) return;
    if (!this.offen) { this.offen = true; Eingabe.allesLos(); if ($('#fenster').open) $('#fenster').close(); emu.pause(true); }
    const text = this.ich === 'neu' ? `Warte auf ${wer}. Neu anfangen könnt ihr nur zusammen.` : `${v.wer ? `${v.wer} ist ohnmächtig geworden, das ganze Team ist besiegt.` : 'Dein ganzes Team ist besiegt.'} Dieser Lauf ist vorbei.${this.er === 'neu' ? ` ${wer} möchte mit dir neu anfangen.` : ''}`;
    const neu = this.ich !== 'neu' && el('button', { className: 'haupt', textContent: this.er === 'neu' ? 'Zusammen neu anfangen' : 'Neu anfangen', disabled: zwei && !da, onclick: tu(() => this.neu()) }), menue = el('button', { textContent: 'Zum Hauptmenü', onclick: () => zumRegal() });
    a.replaceChildren(...[el('h1', { textContent: (C().nuzlocke ? 'Nuzlocke' : 'Soul Link') + ' verloren' }), v.team.length && el('div', { className: 'gestorben' }, ...v.team.map(m => el('div', {}, Figuren.mon(g.id, m.art), el('b', { textContent: m.name }), el('small', { textContent: 'Lv. ' + m.lv })))), el('p', { textContent: text }), zwei && !da && el('p', { textContent: `Neu anfangen geht, sobald du wieder mit ${wer} verbunden bist.` }), el('div', { className: 'reihe' }, neu, menue)].filter(Boolean)); a.hidden = false; (neu && !neu.disabled ? neu : menue).focus(); },
  async neu() { if (!await frage(`${this.zuZweit() ? 'Zusammen von vorn' : 'Von vorn'} beginnen? Regeln und Mischung bleiben gleich. Dein alter Spielstand wird vorher unter „Daten/backups“ gesichert.`, 'Neu anfangen')) return;
    if (!this.zuZweit()) return this.los(); this.ich = 'neu'; await this.sagen(); if (this.er === 'neu') return this.los(); this.bauen(); },
  async los() { if (!laeuft) return; laeuft = false; try { const c = structuredClone(g.challenge), n = this.anlauf() + 1; for (const k of this.LAUFEND) delete c[k]; Object.assign(c, { tote: [], faenge: [], orden: 0, zeit: 0, anlauf: n }); await Protokoll.sichern(); await box.vonVorn(id, c); location.reload(); } catch (e) { laeuft = true; throw e; } },
  nehmen(d) { if (!this.zuZweit() || !laeuft || !['neu', 'tot'].includes(d.w)) return; const n = d.n | 0, m = this.anlauf(), gehtLos = () => void this.los().catch(e => melde(e.message, true));
    if (n < m) { this.ich = 'neu'; this.sagen(); this.ich = ''; return; } if (n > m) { if (C().verloren) gehtLos(); return; } // Einer hat schon neu angefangen, der andere zieht nach
    if (d.w === 'neu') this.er = 'neu'; if (!C().verloren) this.sperren(null); else if (this.ich === 'neu' && this.er === 'neu') gehtLos(); else this.bauen(); } };
