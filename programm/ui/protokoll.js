// Schreibt mit, was Teamanzeige, Soul Link und Story gemeinsam beim Spielen erkennen und entscheiden. Klappt im echten Spiel etwas nicht, zeigt die Datei, an welchem Schritt es hängt.
const Protokoll = { neu: [], alt: new Map(),
  sag(art, ...t) { const z = `${new Date().toLocaleTimeString('de-DE')} ${art}: ${t.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' ')}`; if (this.neu.length < 500) this.neu.push(z); },
  // Nur wenn sich etwas geändert hat. Hält die Datei klein.
  stand(art, t) { const s = typeof t === 'string' ? t : JSON.stringify(t); if (this.alt.get(art) !== s) { this.alt.set(art, s); this.sag(art, s); } },
  async sichern() { if (this.neu.length) await box.protokoll(this.neu.splice(0)); },
  block: () => el('div', { className: 'block' }, el('h3', { textContent: 'Protokoll' }), el('p', { className: 'leise', textContent: 'Fehlt dein Team links oben, oder klappt beim Soul Link oder in der Story etwas nicht? In dieser Datei steht, was die App erkannt hat. Spielt ihr zusammen, schick am besten eure beiden.' }), el('button', { textContent: 'Protokoll zeigen', onclick: tu(async () => { await Protokoll.sichern(); await box.protokollZeigen(); }) })) };
setInterval(() => Protokoll.sichern().catch(e => console.error(e)), 5000);
