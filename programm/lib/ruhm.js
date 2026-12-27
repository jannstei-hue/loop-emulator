'use strict';
// Ruhmeshalle: hält beendete Läufe fest, geschaffte wie verlorene. Jeder Eintrag steht für sich, damit er bleibt, wenn der Spielstand oder das Spiel gelöscht wird.
const fs = require('fs'), path = require('path');
const kurz = (l, n) => (Array.isArray(l) ? l : []).filter(m => m && m.name).slice(0, n).map(m => ({ name: String(m.name).slice(0, 24), lv: m.lv || 0, art: m.art || 0, ...(m.schiller ? { schiller: true } : {}), ...(m.frau ? { frau: true } : {}) }));
// Ein gewonnener Lauf bleibt derselbe, auch wenn man danach weiterspielt oder ihn kopiert. Verlorene unterscheiden sich durch den Versuch.
const kennung = l => l.challenge.geschafft ? 'g' + l.challenge.geschafft : `${l.datei}:${l.challenge.anlauf || 0}`;
const beendet = l => !!(l?.challenge?.geschafft || l?.challenge?.verloren);

function gefangen(l, link) { const c = l.challenge, f = (c.faenge || []).filter(f => !f.status || f.status === 'gefangen').length, s = c.soullink && link?.spieler[l.seite]?.faenge.filter(f => f.status !== 'verpasst').length || 0; return Math.max(f, s); }
// Alle Mitspieler im Soul Link. Was sie beim Ende selbst geschickt haben, ist genauer als die eigene Verbindung.
function freunde(l, link) { const c = l.challenge, v = c.verloren || {}, r = v.freunde || (v.freund ? [v.freund] : []); if (!c.soullink || !link) return [];
  return Object.entries(link.spieler).filter(([s, p]) => s !== l.seite && p?.name).map(([, p], i, alle) => { const f = r.find(x => x.name === p.name) || (alle.length === 1 ? r[0] : null);
    return { name: p.name, orden: f?.orden ?? null, tote: f?.tote || p.faenge.filter(f => f.status === 'tot').map(f => ({ name: f.name, lv: f.lv || 0, art: f.art || 0, text: f.ort ? 'gefangen: ' + f.ort : '' })) }; }); }
// g: Spiel, l: Lauf, link: seine Soul-Link-Verbindung oder null, team: wer am Ende dabei war
function eintrag(g, l, link, team) { const c = l.challenge, T = kurz(team, 6);
  return { id: kennung(l), art: c.geschafft ? 'geschafft' : 'verloren', am: c.geschafft || c.verloren.zeit || Date.now(), spiel: { id: g.id, name: g.name, profil: g.profil || '', sys: g.sys }, datei: l.datei, name: l.name, vorlage: l.vorlage || '', rand: !!l.rand, zusammen: !!g.online?.includes(l),
    c: { nuzlocke: !!c.nuzlocke, soullink: !!c.soullink, abzeichen: c.abzeichen ?? null, anlauf: c.anlauf || 0, zeit: (c.aktiv ? c.zeit : l.zeit) || 0, gefangen: gefangen(l, link), tote: (c.tote || []).map(t => ({ name: t.name, lv: t.lv || 0, art: t.art || 0, ...(t.von ? { von: t.von } : {}), ...(t.wegen ? { wegen: t.wegen } : {}) })) },
    team: T.length ? T : kurz(c.verloren?.team, 6), freunde: freunde(l, link) }; }
// Trägt einen beendeten Lauf ein oder frischt ihn auf, zum Beispiel wenn die Toten des Freundes erst später ankommen. Geschafft bleibt geschafft.
function eintragen(db, g, l, team) { if (!beendet(l)) return null; db.ruhm ||= []; const neu = eintrag(g, l, db.links?.[l.link], team), i = db.ruhm.findIndex(e => e.id === neu.id), alt = db.ruhm[i]; if (!alt) { db.ruhm.push(neu); return neu; } if (alt.art === 'geschafft') return alt;
  if (!team?.length && alt.team.length) neu.team = alt.team; if (!neu.freunde.length) neu.freunde = alt.freunde; return db.ruhm[i] = neu; }
// Einmalig: Läufe aus früheren Versionen, von denen noch der Spielstand oder die Sicherung da ist
function nachtragen(db, backups) { if (db.ruhm) return 0; db.ruhm = []; const alle = db.spiele.flatMap(g => [...(g.laeufe || []), ...(g.online || [])].filter(Boolean).map(l => ({ g, l })));
  for (const { g, l } of alle) eintragen(db, g, l);
  let dateien = []; try { dateien = fs.readdirSync(backups).filter(f => /^(verloren|vor-neuanfang)-.*\.json$/.test(f)); } catch {}
  for (const f of dateien) try { const d = JSON.parse(fs.readFileSync(path.join(backups, f), 'utf8')); let g, l;
    if (f.startsWith('verloren-')) { l = d; g = db.spiele.find(x => x.name === d.spiel) || { id: '', name: String(d.spiel || 'Unbekanntes Spiel'), sys: 'nds' }; }
    else { const da = alle.find(x => f.startsWith(`vor-neuanfang-${x.l.datei}-`)); if (!da) continue; g = da.g; l = { ...da.l, challenge: d }; }
    if (l.challenge?.verloren) eintragen(db, g, l); } catch (e) { console.error('Alter Lauf nicht lesbar:', f, e.message); }
  return db.ruhm.length; }
module.exports = { eintragen, nachtragen, beendet };
