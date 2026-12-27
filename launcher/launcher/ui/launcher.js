'use strict';
const $ = s => document.querySelector(s), mb = n => (n / 1048576).toLocaleString('de-DE', { maximumFractionDigits: 1, minimumFractionDigits: 1 });
let versionen = [], suchlauf = 0;
const balken = n => { $('#balken').hidden = n == null; if (n != null) { const p = Math.round(n * 100); $('#balken i').style.width = p + '%'; $('#balken').setAttribute('aria-valuenow', p); } };
function zeige(titel, text = '', knoepfe = [], { neu = [], fehler = '', anteil = null } = {}) {
  $('#titel').textContent = titel; $('#text').textContent = text; $('#fehler').textContent = fehler; $('#wahl').replaceChildren(); balken(anteil);
  $('#neu').replaceChildren(...neu.map(x => Object.assign(document.createElement('li'), { textContent: x })));
  $('#knoepfe').replaceChildren(...knoepfe.map(([t, f], i) => Object.assign(document.createElement('button'), { textContent: t, className: i ? '' : 'haupt' + (t.length > 12 ? ' lang' : ''), onclick: f }))); $('#knoepfe .haupt')?.focus();
}
function fuss(an) { $('#suchen').disabled = false; $('footer').hidden = !an; $('#version').textContent = versionen[0] ? 'Version ' + versionen[0].version : ''; $('#vorige').hidden = !versionen[1]; if (versionen[1]) $('#vorige').textContent = `Vorige Version ${versionen[1].version} starten`; }
async function spiele(v) {
  suchlauf++; fuss(false); zeige('Startet');
  try { await box.spiele(v); } catch (e) { fuss(true); const a = versionen.find(x => x.version !== v); zeige('Das hat nicht geklappt', a ? 'Deine Spielstände sind unverändert. Du kannst mit der anderen Version weiterspielen.' : 'Deine Spielstände sind unverändert. Lade die ZIP noch einmal herunter, falls es öfter passiert.', [...(a ? [[`Version ${a.version} starten`, () => spiele(a.version)]] : []), ['Noch einmal versuchen', () => spiele(v)]], { fehler: e.message }); }
}
const los = () => spiele(versionen[0].version);
async function updaten() {
  const n = ++suchlauf, gilt = () => n === suchlauf; fuss(true); zeige('Sucht nach Updates', '', [['Spielen', los]]);
  let r; try { r = await box.suche(); } catch { if (gilt()) zeige('Bereit', 'Ich konnte gerade nicht nach Updates sehen, zum Beispiel weil das Internet fehlt. Du kannst trotzdem spielen.', [['Spielen', los], ['Noch einmal suchen', updaten]]); return; }
  if (!gilt()) return; const jetzt = versionen[0];
  if (r.stand === 'launcher') return zeige('Neuer Launcher nötig', 'Für die nächste Version brauchst du die neue ZIP-Datei. Deine Spielstände bleiben, wo sie sind.', [['Seite öffnen', () => box.seite()], ['Trotzdem spielen', los]]);
  if (r.stand !== 'neu') return zeige('Bereit', r.stand === 'aus' ? 'Automatische Updates sind in dieser Fassung noch nicht eingerichtet.' : 'Du hast die neueste Version.', [['Spielen', los]]);
  zeige(`Lädt Version ${r.version}`, 'Bereitet das Update vor.', [['Ohne Update spielen', los]], { neu: r.neu, anteil: 0 }); $('#suchen').disabled = true;
  try { await box.lade(); } catch { if (gilt()) zeige('Update unterbrochen', `Version ${jetzt.version} funktioniert weiter. Beim nächsten Versuch lädt nur der fehlende Rest.`, [['Noch einmal laden', updaten], ['Ohne Update spielen', los]]); return; }
  if (!gilt()) return; versionen = (await box.start()).versionen; fuss(true); zeige(`Version ${r.version} ist da`, '', [['Spielen', los]], { neu: r.neu });
}
box.bei_update(([n, g]) => { if ($('#balken').hidden) return; balken(g ? n / g : 1); $('#text').textContent = g ? g < 1e6 ? `${Math.round(n / 1024)} von ${Math.ceil(g / 1024)} KB` : `${mb(n)} von ${mb(g)} MB` : 'Fast fertig.'; });
box.bei_kopie(([n, g]) => { balken(g ? n / g : 1); $('#text').textContent = `${mb(n)} von ${mb(g)} MB`; });
const wann = t => t ? new Date(t).toLocaleString('de-DE', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'unbekannt';
const zahl = (n, e, m) => `${n} ${n === 1 ? e : m}`;
const inhalt = f => `${zahl(f.spiele, 'Spiel', 'Spiele')}, ${zahl(f.staende, 'Spielstand', 'Spielstände')}`;
const liste = l => $('#wahl').replaceChildren(...l.map(([wert, titel, klein], i) => { const z = document.createElement('label'), r = Object.assign(document.createElement('input'), { type: 'radio', name: 'wahl', value: wert, checked: !i }), b = document.createElement('b'), s = document.createElement('small'); b.textContent = titel; s.textContent = klein; z.append(r, b, s); return z; }));
function auswahl(fund, daten, fehler = '') {
  suchlauf++; fuss(false);
  const suchen = async () => { try { const b = await box.waehle(); if (b) auswahl([b, ...fund.filter(x => x.pfad !== b.pfad)], daten); } catch (e) { $('#fehler').textContent = e.message; } };
  const weiter = daten ? ['Abbrechen', updaten] : ['Ohne alte Spielstände anfangen', async () => { await box.ohneDaten(); updaten(); }];
  const vorsicht = daten ? 'Sie ersetzen deine jetzigen Spielstände. Die jetzigen werden vorher beiseitegelegt, nicht gelöscht.' : 'Sie werden an einen festen Platz kopiert, den Updates nicht anfassen. Das Original bleibt, wie es ist.';
  if (!fund.length) return zeige('Keine alten Spielstände gefunden', 'Wähl den Ordner „Daten“ deiner alten Version selbst aus.', [['Ordner auswählen', suchen], weiter], { fehler });
  zeige(fund.length > 1 ? 'Welche Spielstände übernehmen?' : 'Alte Spielstände gefunden', vorsicht, [['Übernehmen', async () => { const p = $('#wahl input:checked').value; zeige('Kopiert Spielstände', '', [], { anteil: 0 }); try { await box.uebernimm(p); updaten(); } catch (e) { auswahl(fund, daten, e.message); } }], ['Anderer Ordner', suchen], weiter], { fehler });
  liste(fund.slice(0, 8).map(f => [f.pfad, `${inhalt(f)}, zuletzt gespielt ${wann(f.zuletzt)}`, f.pfad]));
}
async function sicherungen(fehler = '') {
  suchlauf++; fuss(false); const l = await box.sicherungen();
  if (!l.length) return zeige('Noch keine Sicherung', 'Vor dem ersten Start jeder neuen Version entsteht eine von selbst.', [['Zurück', updaten]], { fehler });
  zeige('Welche Sicherung zurückholen?', 'Dein jetziger Stand wird vorher auch gesichert, du kannst also wieder zurück.', [['Zurückholen', async () => { const n = $('#wahl input:checked').value; zeige('Holt die Sicherung zurück'); try { await box.zurueckholen(n); versionen = (await box.start()).versionen; fuss(true); zeige('Sicherung ist zurück', 'Deine Spielstände sind wieder auf dem Stand von damals.', [['Spielen', los]]); } catch (e) { sicherungen(e.message); } }], ['Abbrechen', updaten]], { fehler });
  liste(l.map(s => [s.name, wann(s.zeit), `${s.grund === 'update' ? 'Vor Version ' + s.version : 'Vor dem Zurückholen einer Sicherung'}, ${inhalt(s)}`]));
}
$('#suchen').onclick = updaten; $('#sicherungen').onclick = () => sicherungen();
$('#neues').onclick = () => { suchlauf++; const v = versionen[0]; zeige('Neu in Version ' + v.version, v.neu.length ? '' : 'Für diese Version gibt es keine Beschreibung.', [['Spielen', los]], { neu: v.neu }); };
$('#ordner').onclick = () => box.ordner(); $('#vorige').onclick = () => spiele(versionen[1].version);
$('#uebernehmen').onclick = async () => { suchlauf++; fuss(false); zeige('Sucht alte Spielstände'); try { auswahl(await box.finde(), true); } catch (e) { auswahl([], true, e.message); } };
(async () => { fuss(false); zeige('Einen Moment'); try { const s = await box.start(); versionen = s.versionen; if (!versionen.length) return zeige('Das Programm fehlt', 'Entpack die ZIP noch einmal vollständig und starte dann neu.'); if (s.fund.length) auswahl(s.fund, null); else updaten(); } catch (e) { zeige('Das hat nicht geklappt', '', [], { fehler: e.message }); } })();
