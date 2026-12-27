// Soul Link: reine Logik ohne DOM. Jede Seite schreibt nur ihren eigenen Teil, Paare ergeben sich aus dem Ort.
// link = { id, spieler: { A: { name, spielName, faenge: [{ id, ortId, ort, key, name, art, lv, status, zeit }], team: [{ key, name }] }, B: {...} }, fern: { B: 'id' } }
// Bis zu vier Seiten, A bis D. Auf jedem PC ist die eigene meist A, die anderen kommen in der Reihenfolge dazu, in der man sich verbunden hat.
(function (g) {
  const ortId = o => String(o).toLowerCase().normalize('NFKC').replace(/[\s.\-_]+/g, ''), SEITEN = ['A', 'B', 'C', 'D'], da = l => !!l && !!(l.name || l.faenge?.length), andere = (link, s) => SEITEN.filter(x => x !== s && da(link.spieler[x])), weg = f => f && f.status !== 'lebt', gleich = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
  const leer = (name = '', spielName = '') => ({ name, spielName, faenge: [], team: [] });
  function paare(link) { const m = new Map(); for (const s of SEITEN) for (const f of link.spieler[s]?.faenge || []) { if (!m.has(f.ortId)) m.set(f.ortId, { ortId: f.ortId, ort: ortText(f), A: null, B: null, C: null, D: null, zeit: f.zeit }); const p = m.get(f.ortId); p[s] = f; p.zeit = Math.min(p.zeit, f.zeit); }
    return [...m.values()].sort((a, b) => a.zeit - b.zeit).map(p => ({ ...p, tot: SEITEN.some(s => weg(p[s])), voll: SEITEN.filter(s => p[s]).length > 1 })); }
  // Die Fänge der anderen an diesem Ort, jeweils mit ihrer Seite
  const gegen = (p, seite) => p ? SEITEN.filter(s => s !== seite && p[s]).map(s => ({ ...p[s], seite: s })) : [], partner = (link, seite, f) => f ? gegen(paare(link).find(p => p.ortId === f.ortId), seite) : [];
  // Bekannte Orte zählen über ihre Nummer. Geschenke und Eier zählen für sich, damit sie nicht mit wilden Pokémon vom selben Ort durcheinanderkommen. So passt es auch, wenn eure Spiele verschiedene Sprachen haben.
  // n zählt mehrere Fänge am selben Ort. Der zweite gehört dann zum zweiten der anderen, so bleibt kein Pokémon ohne Verbindung.
  const kennung = (ort, nr, n = 1, geschenk = false) => (geschenk ? 'g:' : '') + (nr > 0 ? 'nr:' + nr : ortId(ort)) + (n > 1 ? '#' + n : ''), ortText = f => f.ort + (f.geschenk ? ' (Geschenk)' : '') + (f.n > 1 ? ` (${f.n}.)` : '');
  function fang(link, seite, { ort, nr = 0, name = '', key = '', art = 0, lv = 0, status = 'lebt', weitere = false, geschenk = false }) { const l = link.spieler[seite].faenge; let n = 1, o = kennung(ort, nr, 1, geschenk); if (!ortId(ort)) throw new Error('Der Ort fehlt noch.'); if (status === 'lebt' && !name.trim()) throw new Error('Der Name fehlt noch.'); while (l.some(f => f.ortId === o)) { if (!weitere) throw new Error(`In „${ort}“ hattest du schon einen Fang.`); o = kennung(ort, nr, ++n, geschenk); }
    const f = { id: Math.random().toString(36).slice(2, 12), ortId: o, ort: ort.trim(), nr: nr || undefined, n: n > 1 ? n : undefined, geschenk: geschenk || undefined, key, name: name.trim(), art, lv, status, zeit: Date.now() }; l.push(f); return f; }
  function finde(link, seite, { id, key, name }) { const l = link.spieler[seite].faenge; return id && l.find(f => f.id === id) || key && l.find(f => f.key === key) || name && l.find(f => !f.key && gleich(f.name, name)) || null; }
  // Liefert den Fang, wenn er bis eben gelebt hat
  function tod(link, seite, wer) { const f = finde(link, seite, typeof wer === 'string' ? { id: wer, key: wer } : wer); if (!f || f.status !== 'lebt') return null; f.status = 'tot'; f.zeit2 = Date.now(); return f; }
  // Eigene Pokémon, die weg müssen, weil einer der anderen seins verloren hat
  const mitgerissen = (link, seite) => paare(link).filter(p => p[seite]?.status === 'lebt' && gegen(p, seite).some(weg));
  // Verbundene Pokémon sollen immer gemeinsam im Team sein
  function verstoesse(link) { const dr = (s, f) => link.spieler[s].team.some(t => f.key ? t.key === f.key : gleich(t.name, f.name)); const mit = SEITEN.filter(s => link.spieler[s]?.team?.length); return paare(link).filter(p => { const l = mit.filter(s => p[s]); return l.length > 1 && !p.tot && l.some(s => dr(s, p[s]) !== dr(l[0], p[l[0]])); }); }
  // Trägt ein, was im Team und in den Boxen neu ist. Der Fangort steht in jedem Pokémon. Der Starter hat einen eigenen Platz, ebenso alles ohne echten Fangort, zum Beispiel Eier aus der Pension. Jedes Pokémon bekommt einen Eintrag.
  // o: { orte: Namen oder null, grenze: ab hier sind es keine echten Orte, ohne: Set von Schlüsseln, die nicht zählen, alles: Team und Boxen sind vollständig, starter: nach dem Starter suchen }
  const gleicherOrt = (nr, orte) => { const n = orte?.[nr]; return n ? orte.indexOf(n) : nr; }, ortName = (nr, orte) => orte?.[nr] || 'Ort ' + nr;
  function erkennen(link, seite, mons, o) { const l = link.spieler[seite].faenge, neu = [], da = m => l.some(f => f.key === m.key || !f.key && f.status === 'lebt' && gleich(f.name, m.name)), ge = m => !!m.eiOrt || m.gelaende >= 12, rein = (m, ort, nr, geschenk) => neu.push(fang(link, seite, { ort, nr, geschenk, name: m.name || 'Ohne Namen', key: m.key, art: m.art, lv: m.lv, weitere: true })), echte = mons.filter(m => !m.ei);
    // Bis 2.9 standen Geschenke bei den wilden Pokémon des Ortes
    for (const m of echte) { const f = ge(m) && l.find(f => f.key === m.key); if (f && f.nr && !f.geschenk && !(f.n > 1) && f.ortId === 'nr:' + f.nr) { const k = kennung(f.ort, f.nr, 1, true); if (!l.some(x => x.ortId === k)) { f.geschenk = true; f.ortId = k; o.umgezogen = true; } } }
    if (o.starter && o.alles && !l.some(f => f.ortId === 'starter')) { const erst = Math.min(...echte.map(m => m.tag)), s = echte.length === 1 && !o.ohne.size ? echte[0] : echte.find(m => m.gelaende >= 12 && m.fangLv === 5 && !m.eiOrt && m.tag === erst) || echte.find(m => m.fangLv === 5 && !m.eiOrt && m.tag === erst); if (s && !da(s) && !o.ohne.has(s.key)) rein(s, 'Starter', 0); }
    for (const m of [...echte].sort((a, b) => a.tag - b.tag)) { if (da(m) || o.ohne.has(m.key)) continue; const roh = m.eiOrt || m.ort; if (!(roh > 0 && roh < o.grenze)) { rein(m, 'Geschenk oder Ei', 0); continue; } const nr = gleicherOrt(roh, o.orte); rein(m, ortName(nr, o.orte), nr, ge(m)); } return neu; }
  // Von Hand eingetippte Orte bekommen ihre Nummer, wenn der Name im Spiel vorkommt
  const ortNr = (ort, orte) => { const i = orte ? orte.findIndex(n => n && ortId(n) === ortId(ort)) : -1; return i > 0 ? i : 0; };
  function nummerieren(link, seite, orte) { let neu = false; const l = link.spieler[seite].faenge; for (const f of l) if (!f.nr) { const nr = ortNr(f.ort, orte); if (nr && !l.some(x => x.ortId === kennung(f.ort, nr, f.n))) { f.nr = nr; f.ortId = kennung(f.ort, nr, f.n); neu = true; } } return neu; }
  g.SoulLink = { SEITEN, ortText, gegen, partner, kennung, erkennen, ortNr, nummerieren, ortId, andere, leer, paare, fang, finde, tod, mitgerissen, verstoesse };
})(typeof window === 'undefined' ? module.exports : window);
