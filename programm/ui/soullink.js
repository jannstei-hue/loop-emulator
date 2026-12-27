// Soul Link: reine Logik ohne DOM. Jede Seite schreibt nur ihren eigenen Teil, Paare ergeben sich aus dem Ort.
// link = { id, spieler: { A: { name, spielName, faenge: [{ id, ortId, ort, key, name, art, lv, status, zeit }], team: [{ key, name }] }, B: {...} } }
(function (g) {
  const ortId = o => String(o).toLowerCase().normalize('NFKC').replace(/[\s.\-_]+/g, ''), andere = s => s === 'A' ? 'B' : 'A', weg = f => f && f.status !== 'lebt', gleich = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
  const leer = (name = '', spielName = '') => ({ name, spielName, faenge: [], team: [] });
  function paare(link) { const m = new Map(); for (const s of ['A', 'B']) for (const f of link.spieler[s]?.faenge || []) { if (!m.has(f.ortId)) m.set(f.ortId, { ortId: f.ortId, ort: f.ort, A: null, B: null, zeit: f.zeit }); const p = m.get(f.ortId); p[s] = f; p.zeit = Math.min(p.zeit, f.zeit); }
    return [...m.values()].sort((a, b) => a.zeit - b.zeit).map(p => ({ ...p, tot: !!(weg(p.A) || weg(p.B)), voll: !!(p.A && p.B) })); }
  // Bekannte Orte zählen über ihre Nummer. So passt es auch, wenn eure Spiele verschiedene Sprachen haben.
  const kennung = (ort, nr) => nr > 0 ? 'nr:' + nr : ortId(ort);
  function fang(link, seite, { ort, nr = 0, name = '', key = '', art = 0, lv = 0, status = 'lebt' }) { const l = link.spieler[seite].faenge, o = kennung(ort, nr); if (!ortId(ort)) throw new Error('Der Ort fehlt noch.'); if (status === 'lebt' && !name.trim()) throw new Error('Der Name fehlt noch.'); if (l.some(f => f.ortId === o)) throw new Error(`In „${ort}“ hattest du schon einen Fang.`);
    const f = { id: Math.random().toString(36).slice(2, 12), ortId: o, ort: ort.trim(), nr: nr || undefined, key, name: name.trim(), art, lv, status, zeit: Date.now() }; l.push(f); return f; }
  function finde(link, seite, { id, key, name }) { const l = link.spieler[seite].faenge; return id && l.find(f => f.id === id) || key && l.find(f => f.key === key) || name && l.find(f => !f.key && gleich(f.name, name)) || null; }
  // Liefert den Fang, wenn er bis eben gelebt hat
  function tod(link, seite, wer) { const f = finde(link, seite, typeof wer === 'string' ? { id: wer, key: wer } : wer); if (!f || f.status !== 'lebt') return null; f.status = 'tot'; f.zeit2 = Date.now(); return f; }
  // Eigene Pokémon, die weg müssen, weil die andere Seite ihres verloren hat
  const mitgerissen = (link, seite) => paare(link).filter(p => p[seite]?.status === 'lebt' && weg(p[andere(seite)]));
  // Verbundene Pokémon sollen immer gemeinsam im Team sein
  function verstoesse(link) { const dr = (s, f) => link.spieler[s].team.some(t => f.key ? t.key === f.key : gleich(t.name, f.name)); if (!link.spieler.A.team?.length || !link.spieler.B.team?.length) return []; return paare(link).filter(p => p.voll && !p.tot && dr('A', p.A) !== dr('B', p.B)); }
  // Trägt ein, was im Team und in den Boxen neu ist. Der Fangort steht in jedem Pokémon. Pro Ort zählt der erste Fang, der Starter hat einen eigenen Platz.
  // o: { orte: Namen oder null, grenze: ab hier sind es keine echten Orte, ohne: Set von Schlüsseln, die nicht zählen, alles: Team und Boxen sind vollständig, starter: nach dem Starter suchen }
  const gleicherOrt = (nr, orte) => { const n = orte?.[nr]; return n ? orte.indexOf(n) : nr; }, ortName = (nr, orte) => orte?.[nr] || 'Ort ' + nr;
  function erkennen(link, seite, mons, o) { const l = link.spieler[seite].faenge, neu = [], da = m => l.some(f => f.key === m.key || !f.key && f.status === 'lebt' && gleich(f.name, m.name)), rein = (m, ort, nr) => { if (!l.some(f => f.ortId === kennung(ort, nr))) neu.push(fang(link, seite, { ort, nr, name: m.name, key: m.key, art: m.art, lv: m.lv })); }, echte = mons.filter(m => !m.ei);
    if (o.starter && o.alles && !l.some(f => f.ortId === 'starter')) { const erst = Math.min(...echte.map(m => m.tag)), s = echte.length === 1 && !o.ohne.size ? echte[0] : echte.find(m => m.fangLv === 5 && !m.eiOrt && m.tag === erst); if (s && !da(s) && !o.ohne.has(s.key)) rein(s, 'Starter', 0); }
    for (const m of [...echte].sort((a, b) => a.tag - b.tag)) { if (da(m) || o.ohne.has(m.key)) continue; const roh = m.eiOrt || m.ort; if (!(roh > 0 && roh < o.grenze)) continue; const nr = gleicherOrt(roh, o.orte); rein(m, ortName(nr, o.orte), nr); } return neu; }
  // Von Hand eingetippte Orte bekommen ihre Nummer, wenn der Name im Spiel vorkommt
  const ortNr = (ort, orte) => { const i = orte ? orte.findIndex(n => n && ortId(n) === ortId(ort)) : -1; return i > 0 ? i : 0; };
  function nummerieren(link, seite, orte) { let neu = false; const l = link.spieler[seite].faenge; for (const f of l) if (!f.nr) { const nr = ortNr(f.ort, orte); if (nr && !l.some(x => x.ortId === 'nr:' + nr)) { f.nr = nr; f.ortId = 'nr:' + nr; neu = true; } } return neu; }
  g.SoulLink = { kennung, erkennen, ortNr, nummerieren, ortId, andere, leer, paare, fang, finde, tod, mitgerissen, verstoesse };
})(typeof window === 'undefined' ? module.exports : window);
