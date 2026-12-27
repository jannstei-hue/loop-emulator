// Erfolge: Abzeichen für das, was man in seinen Läufen schafft. Hier stehen nur die Regeln, gespeichert wird in main.js, gezeigt in ruhm.js.
// Tode zählt die App nur bei Nuzlocke und Soul Link, deshalb gibt es „ohne Toten“ auch nur dort.
(function (G) {
  const h = l => l.nuzlocke || l.soullink;
  const LISTE = [
    { id: 'orden1', symbol: 'orden', name: 'Erster Orden', text: 'Gewinne deinen ersten Orden.', lauf: l => l.orden >= 1 },
    { id: 'rein1', symbol: 'herz', name: 'Saubere Sache', text: 'Erster Orden ohne einen Toten, bei Nuzlocke oder Soul Link.', lauf: l => h(l) && l.orden >= 1 && !l.tote },
    { id: 'orden4', symbol: 'orden', name: 'Halbzeit', text: 'Vier Orden bei Nuzlocke oder Soul Link.', lauf: l => h(l) && l.orden >= 4 },
    { id: 'rein4', symbol: 'herz', name: 'Alle wohlauf', text: 'Vier Orden ohne einen Toten, bei Nuzlocke oder Soul Link.', lauf: l => h(l) && l.orden >= 4 && !l.tote },
    { id: 'orden8', symbol: 'orden', name: 'Acht von acht', text: 'Gewinne alle acht Orden in einem Lauf.', lauf: l => l.orden >= 8 },
    { id: 'champ', symbol: 'krone', name: 'Champ', text: 'Besiege den Champ, egal mit welchen Regeln.', lauf: l => l.geschafft },
    { id: 'nuzlocke', symbol: 'pokal', name: 'Überlebt', text: 'Schaffe eine Nuzlocke.', lauf: l => l.geschafft && l.nuzlocke },
    { id: 'unsterblich', symbol: 'stern', name: 'Unsterblich', text: 'Schaffe eine Nuzlocke ohne einen Toten.', lauf: l => l.geschafft && l.nuzlocke && !l.tote },
    { id: 'soullink', symbol: 'zusammen', name: 'Seelenverwandt', text: 'Schaffe einen Soul Link.', lauf: l => l.geschafft && l.soullink },
    { id: 'zufall', symbol: 'spiele', name: 'Wilde Mischung', text: 'Schaffe einen Lauf mit Randomizer.', lauf: l => l.geschafft && l.rand },
    { id: 'paare5', symbol: 'zusammen', name: 'Fest verbunden', text: 'Fünf verbundene Paare in einem Soul Link.', lauf: l => l.paare >= 5 },
    { id: 'faenge10', symbol: 'figur', name: 'Gut besetzt', text: 'Zehn Fänge in einem Lauf mit Fangregel oder Soul Link.', lauf: l => l.faenge >= 10 },
    { id: 'faenge25', symbol: 'figur', name: 'Volle Boxen', text: '25 Fänge in einem Lauf mit Fangregel oder Soul Link.', lauf: l => l.faenge >= 25 },
    { id: 'verloren', symbol: 'tot', name: 'Gehört dazu', text: 'Verliere einen Lauf.', lauf: l => l.verloren },
    { id: 'nochmal', symbol: 'start', name: 'Auf ein Neues', text: 'Fang nach einem verlorenen Lauf neu an.', lauf: l => l.anlauf >= 1 },
    { id: 'comeback', symbol: 'krone', name: 'Jetzt erst recht', text: 'Schaffe einen Lauf, den du vorher verloren hast.', lauf: l => l.geschafft && l.anlauf >= 1 },
    { id: 'zeit10', symbol: 'uhr', name: 'Eingespielt', text: 'Spiele insgesamt 10 Stunden.', alle: a => a.zeit >= 36000 },
    { id: 'zeit50', symbol: 'uhr', name: 'Marathon', text: 'Spiele insgesamt 50 Stunden.', alle: a => a.zeit >= 180000 },
    { id: 'spiele3', symbol: 'spiele', name: 'Weltenbummler', text: 'Spiele drei verschiedene ROMs je eine Stunde.', alle: a => a.spiele >= 3 }];
  // Was an einem Lauf zählt. Nach dem Sieg gilt der Stand vom Sieg. Kennt die App die Orden nicht, zählen die Ziele, die man beim Level-Limit abgehakt hat.
  function vonLauf(c, l = {}, paare = 0) { const tote = (c.tote || []).filter(t => !c.geschafft || !t.zeit || t.zeit <= c.geschafft).length;
    return { nuzlocke: !!c.nuzlocke, soullink: !!c.soullink, rand: !!l.rand, orden: c.abzeichen ?? Math.min(8, c.orden || 0), tote, faenge: (c.faenge || []).filter(f => !f.status || f.status === 'gefangen').length, paare, anlauf: c.anlauf || 0, geschafft: !!c.geschafft, verloren: !!c.verloren && !c.geschafft }; }
  const vonEintrag = e => ({ nuzlocke: e.c.nuzlocke, soullink: e.c.soullink, rand: e.rand, orden: e.c.abzeichen ?? 0, tote: e.c.tote.length, faenge: e.c.gefangen, paare: 0, anlauf: e.c.anlauf, geschafft: e.art === 'geschafft', verloren: e.art === 'verloren' });
  const imLauf = l => LISTE.filter(e => e.lauf?.(l)).map(e => e.id);
  // Alles, was sich aus Spielständen und Ruhmeshalle ergibt. Liefert zu jedem Erfolg, wo er herkommt.
  function ausAllem(spiele, ruhm) { const f = new Map(), rein = (ids, wo) => { for (const i of ids) if (!f.has(i)) f.set(i, wo); };
    for (const e of ruhm) rein(imLauf(vonEintrag(e)), `${e.name}, ${e.spiel.name}`);
    for (const g of spiele) for (const l of [...g.laeufe, ...g.online]) if (l?.challenge) rein(imLauf(vonLauf(l.challenge, l)), `${l.name}, ${g.name}`);
    const a = { zeit: spiele.reduce((s, g) => s + (g.zeit || 0), 0), spiele: spiele.filter(g => g.zeit >= 3600).length }; rein(LISTE.filter(e => e.alle?.(a)).map(e => e.id), ''); return f; }
  G.Erfolge = { LISTE, NACH: Object.fromEntries(LISTE.map(e => [e.id, e])), vonLauf, vonEintrag, imLauf, ausAllem };
})(typeof window === 'undefined' ? module.exports : window);
