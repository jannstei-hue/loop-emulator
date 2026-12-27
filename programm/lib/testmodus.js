'use strict';
// Testmodus: Zusammenspielen allein ausprobieren, mit bis zu drei simulierten Freunden. Er läuft als zweites Fenster mit einem eigenen Datenordner, der bei jedem Start neu entsteht.
// Dort liegt eine Kopie des gewählten Spielstands. Echte Spielstände, Ruhmeshalle und Erfolge liegen in einem anderen Ordner und bleiben unberührt.
// Die Freunde benutzen dasselbe lib/netz.js wie ein echter Mitspieler, samt Lobby, Code und Verschlüsselung. Nur Treffpunkt und direkte Verbindung gibt es ausschließlich in diesem Programm,
// deshalb kommt niemand von außen hinein und der Testmodus erreicht auch keine echte Lobby.
const fs = require('fs'), fsp = fs.promises, path = require('path'), crypto = require('crypto'), { spawn } = require('child_process');
const { Netz } = require('./netz'), { SoulLink } = require('../ui/soullink'), { Vorlagen } = require('../ui/vorlagen'), { DuellKern } = require('../ui/duellkern'), { Team } = require('../ui/team');
const MARKE = 'testmodus.json', kennung = n => crypto.randomBytes(n).toString('hex'), ordner = dir => dir + '-Testmodus';
// Nur ein Ordner mit dieser Datei ist ein Teststand. Ohne sie gibt es weder simulierte Freunde noch die Testknöpfe.
const stand = dir => { if (!dir.endsWith('-Testmodus')) return null; try { return JSON.parse(fs.readFileSync(path.join(dir, MARKE), 'utf8')); } catch { return null; } };

// ---- Im normalen Programm: Teststand anlegen und das zweite Fenster starten
const gesperrt = z => { const p = path.join(z, 'intern'); if (process.platform !== 'win32') { try { fs.lstatSync(path.join(p, 'SingletonLock')); return true; } catch { return false; } } try { fs.closeSync(fs.openSync(path.join(p, 'lockfile'), 'r+')); return false; } catch (e) { return e.code !== 'ENOENT'; } };
async function weg(dir) { const z = ordner(dir); if (stand(z) && !gesperrt(z)) await fsp.rm(z, { recursive: true, force: true, maxRetries: 3 }); }
const REGELN = { nuzsoul: { nuzlocke: true, soullink: true, einFang: true }, soul: { soullink: true, einFang: true }, ohne: {} };
async function anlegen(dir, db, { g, l, regeln, freunde, name }) {
  const z = ordner(dir); if (fs.existsSync(z) && !stand(z)) throw new Error(`Der Ordner „${path.basename(z)}“ gehört nicht zum Testmodus. Bitte benenne ihn um.`); await weg(dir);
  for (const o of ['roms', 'saves', 'bilder', 'auto', 'intern']) await fsp.mkdir(path.join(z, o), { recursive: true });
  const datei = kennung(8), link = kennung(8), P = (...t) => path.join(dir, ...t), Z = (...t) => path.join(z, ...t), da = p => fs.existsSync(p);
  // ROMs sind groß und werden nie verändert, ein harter Link reicht
  const rom = async (a, b) => { try { await fsp.link(a, b); } catch { await fsp.copyFile(a, b); } }, kopie = async (a, b) => { if (!da(a)) return; await fsp.copyFile(a, b); const s = await fsp.stat(a); await fsp.utimes(b, s.atime, s.mtime); };
  await rom(P('roms', `${g.id}.${g.ext}`), Z('roms', `${g.id}.${g.ext}`)); await kopie(P('bilder', g.id + '-icon.png'), Z('bilder', g.id + '-icon.png'));
  if (l) { if (l.rand) await rom(P('roms', `${l.datei}.${g.ext}`), Z('roms', `${datei}.${g.ext}`)); await kopie(P('saves', l.datei + '.sav'), Z('saves', datei + '.sav'));
    if (!l.challenge?.verloren && da(P('auto'))) { const s = fs.readdirSync(P('auto')).filter(n => n.startsWith(l.datei + '-') && n.endsWith('.auto')).sort().at(-1); if (s) for (const n of [s, s.replace(/\.auto$/, '.jpg')]) await kopie(P('auto', n), Z('auto', datei + n.slice(l.datei.length))); } }
  const werte = { ...Vorlagen.werteVon(Vorlagen.VORLAGEN[0]), ...(REGELN[regeln] || REGELN.nuzsoul), abBaelle: false }, challenge = Vorlagen.challenge(werte, []), leer = () => ({ name: '', spielName: '', faenge: [], team: [] });
  const lauf = { datei, name: 'Testlauf', vorlage: '', werte, basis: null, challenge, rand: l?.rand || null, link: challenge.soullink ? link : null, seite: challenge.soullink ? 'A' : null, gem: { id: kennung(8), fertig: [...(l?.gem?.fertig || [])], fern: [] }, zeit: 0, neu: Date.now() };
  const spiel = { ...g, zeit: 0, cheats: [], laeufe: Array(6).fill(null), online: [lauf, null, null, null, null, null] }, neu = { spiele: [spiel], links: challenge.soullink ? { [link]: { id: link, spieler: { A: { ...leer(), name, spielName: g.name }, B: leer() } } } : {}, vorlagen: [], ruhm: [], erfolge: {}, einstellungen: { ...db.einstellungen, vollbild: false, hinterPause: false } };
  await fsp.writeFile(Z('bibliothek.json'), JSON.stringify(neu)); for (const o of ANFANG) await fsp.cp(Z(o), Z('anfang', o), { recursive: true, preserveTimestamps: true }); await fsp.writeFile(Z(MARKE), JSON.stringify({ id: `${g.id}:o0`, name, freunde })); return z;
}
// Bringt den Teststand auf den Anfang zurück, dafür liegt neben ihm eine Kopie
const ANFANG = ['bibliothek.json', 'saves', 'auto'];
function zurueck(z) { for (const o of [...ANFANG, 'states']) fs.rmSync(path.join(z, o), { recursive: true, force: true }); for (const o of ANFANG) fs.cpSync(path.join(z, 'anfang', o), path.join(z, o), { recursive: true, preserveTimestamps: true }); fs.mkdirSync(path.join(z, 'states'), { recursive: true }); }
let kind = null;
function starten(z) { return new Promise((ja, nein) => { const k = spawn(process.execPath, process.argv.slice(1).filter(a => !a.startsWith('--zeichen=')), { detached: true, stdio: 'ignore', env: { ...process.env, MODULBOX_DATEN: z } }); k.on('error', nein); k.on('spawn', () => { k.unref(); ja(); }); k.on('exit', () => { if (kind === k) kind = null; }); kind ||= k; }); }
function anmelden(h, { dir, db, spiel, lauf }) { weg(dir).catch(e => console.error('Alter Teststand:', e.message));
  h('testInfo', () => ({ an: false }));
  h('testStarten', async o => { const z = ordner(dir); if (kind || stand(z) && gesperrt(z)) { await starten(z); return 'laeuft'; } // Der zweite Start holt nur das offene Fenster nach vorne
    const g = spiel(o.id), l = String(o.id).includes(':') ? lauf(o.id) : null; await starten(await anlegen(dir, db(), { g, l, regeln: o.regeln, freunde: Math.max(1, Math.min(3, o.freunde | 0)), name: String(o.name || '').trim().slice(0, 14) || 'Du' })); return 'neu'; }); }

// ---- Im Testfenster: Der Treffpunkt im Speicher, er versteht so viel MQTT, wie lib/mqtt.js braucht
const verbunden = new Set(), spaeter = f => setImmediate(f), zustellen = (ws, b) => spaeter(() => { if (ws.readyState === 1) ws.onmessage?.({ data: b }); });
const treffpunkt = tot => class { constructor() { this.readyState = 0; this.themen = new Set(); setTimeout(() => { if (this.readyState) return; if (tot()) return this.close(); this.readyState = 1; verbunden.add(this); this.onopen?.(); }, 5); }
  send(b) { if (this.readyState !== 1 || tot()) return; const art = b[0] >> 4; let i = 1; while (b[i++] & 128); if (art === 1) zustellen(this, Buffer.from([0x20, 2, 0, 0])); else if (art === 12) zustellen(this, Buffer.from([0xD0, 0]));
    else if (art === 8) { for (let p = i + 2; p < b.length;) { const n = b.readUInt16BE(p); this.themen.add(b.toString('utf8', p + 2, p + 2 + n)); p += 3 + n; } zustellen(this, Buffer.from([0x90, 3, b[i], b[i + 1], 0])); }
    else if (art === 3) { const t = b.toString('utf8', i + 2, i + 2 + b.readUInt16BE(i)); for (const w of verbunden) if (w !== this && w.themen.has(t) && !w.tot()) zustellen(w, b); } }
  tot() { return tot(); } close() { if (this.readyState === 3) return; this.readyState = 3; verbunden.delete(this); spaeter(() => this.onclose?.()); } };
// Ersatz für WebRTC: zwei Netze reichen sich die Texte direkt weiter. Bei „umweg“ kommt nie eine direkte Verbindung zustande, dann läuft alles über den Treffpunkt.
const leitungen = new Set(); let umweg = false;
function leitung(tot = () => false) { const L = { netz: null, offen: new Set(), tot }, partner = id => [...leitungen].find(x => x.netz.ich === id), hin = (id, e) => spaeter(() => L.netz.rtcEreignis({ id, ...e }));
  L.zu = id => { if (!L.offen.delete(id)) return; hin(id, { art: 'zu' }); }; L.hin = hin; leitungen.add(L);
  L.rtc = { start(id) { if (!umweg && !tot()) hin(id, { art: 'sdp', sdp: 'test' }); }, signal(id) { const p = partner(id); if (!p || umweg || tot() || p.tot() || !L.netz.host) return; L.offen.add(id); p.offen.add(L.netz.ich); hin(id, { art: 'offen' }); p.hin(L.netz.ich, { art: 'offen' }); },
    senden(id, _, text) { const p = partner(id), ich = L.netz.ich; if (L.offen.has(id) && p && !tot() && !p.tot()) spaeter(() => { if (p.offen.has(ich)) p.netz.rtcEreignis({ id: ich, art: 'daten', text }); }); }, stopp(id) { if (L.offen.delete(id)) partner(id)?.zu(L.netz.ich); } }; return L; }
const appLeitung = leitung(), appWS = treffpunkt(() => false);

// ---- Trainerkämpfe zusammen: Der simulierte Freund kämpft mit Kopien deiner Pokémon, die ihm gehören, und mit einem eigenen Beutel
// Der hintere Teil ist mit dem Persönlichkeitswert verschlüsselt. Geändert werden nur Stellen, die weder Geschlecht noch die Reihenfolge der Blöcke beeinflussen.
function kopie(b, nr, wer) { const o = Uint8Array.from(b), kette = s => { for (let i = 136; i < 236; i += 2) { s = (Math.imul(s, 0x41C64E6D) + 0x6073) >>> 0; o[i] ^= s >>> 16 & 255; o[i + 1] ^= s >>> 24; } }; kette(DuellKern.pvVon(o)); o[1] ^= nr + 1; kette(DuellKern.pvVon(o)); return DuellKern.gehoert(o, wer); }
const trainer = f => { const name = Array(16).fill(255); [...f.name].slice(0, 7).forEach((c, i) => { const n = Team.ZEICHEN4.indexOf(c) + 0x121; name[i * 2] = n & 255; name[i * 2 + 1] = n >> 8; }); return { id: [f.nr + 1, 0x7E, 0x57, 0x01], name, frau: +f.frau }; };
const beutel = () => { const b = new Uint8Array(DuellKern.BEUTEL); [[17, 5], [28, 2]].forEach(([nr, n], i) => { b[(327 + i) * 4] = nr; b[(327 + i) * 4 + 2] = n; }); return b; }; // 5 Tränke und 2 Beleber in der Medizintasche

// ---- Die simulierten Freunde
const NAMEN = ['Max', 'Lena', 'Tom'], ARTEN = [[390, 'Panflam'], [393, 'Plinfa'], [387, 'Chelast'], [396, 'Staralili'], [399, 'Bidiza'], [403, 'Sheinux'], [406, 'Knospi'], [418, 'Bamelin'], [422, 'Schalellos'], [427, 'Haspiror'], [443, 'Kaumalat'], [447, 'Riolu'], [453, 'Glibunkel'], [25, 'Pikachu'], [66, 'Machollo'], [74, 'Kleinstein'], [63, 'Abra'], [129, 'Karpador']];
class Freund {
  constructor(nr, umfeld) { Object.assign(this, { nr, umfeld, name: NAMEN[nr], frau: nr === 1, link: kennung(8), tot: false, drin: false, spur: [], modus: 'folgen', mit: true, winkel: 0, antwort: 'ja', anfrage: null }); this.leeren(0);
    const L = this.L = leitung(() => this.tot); this.netz = L.netz = new Netz(L.rtc, { WS: treffpunkt(() => this.tot), server: ['test'] }); this.netz.on('daten', e => this.hoert(e.von, e.d)); this.netz.on('status', () => this.angleichen()); }
  leeren(anlauf) { Object.assign(this, { anlauf, faenge: [], andere: new Map(), tempo: { n: 1, z: 0 }, szene: { w: null, f: new Set(), aus: false }, verloren: '', wartetUser: null, kampf: null }); this.team = [this.mon(8 + this.nr)]; this.faenge.push(this.eintrag('Starter', 0, false, this.team[0], 5)); }
  mon(lv) { const [art, name] = ARTEN[crypto.randomInt(ARTEN.length)], max = 12 + lv * 2; return { key: kennung(4) + '-1', art, name, lv, hp: max, max }; }
  eintrag(ort, nr, geschenk, m, lv, n) { return { id: kennung(5), ortId: SoulLink.kennung(ort, nr, n, geschenk), ort, nr: nr || undefined, n: n > 1 ? n : undefined, geschenk: geschenk || undefined, key: m?.key || '', name: m?.name || '', art: m?.art || 0, lv: m ? lv : 0, status: m ? 'lebt' : 'verpasst', zeit: Date.now() }; }
  get chef() { return this.netz.status().spieler.find(p => p.host); } get da() { return this.netz.st.zustand === 'verbunden'; }
  sende(d, kanal = 'sicher') { if (this.da) this.netz.senden(kanal, d); }
  async rein() { this.tot = false; if (this.netz.st.zustand !== 'aus') return; const code = this.umfeld.netz.st.code; if (!code) throw new Error('Es ist gerade keine Lobby offen.'); this.andere.clear(); await this.netz.beitreten(code, this.name); }
  raus() { this.netz.trennen(); this.tot = false; clearInterval(this.waehlt); this.waehlt = this.kampf = null; }
  // Wie ein Gast: Er spielt immer das mit, was du als Host gewählt hast
  angleichen() { const c = this.chef, i = c?.info; if (!this.da || !i) { this.info = ''; return; } if (this.gem && i.gem && this.gem !== i.gem) { this.link = kennung(8); this.leeren(0); } this.gem = i.gem || this.gem;
    const neu = { ...i, frau: this.frau ? 2 : 1, version: this.umfeld.version, lage: !i.gem ? 'waehlt' : this.netz.los || i.lage === 'spielt' ? 'spielt' : 'bereit' }, k = JSON.stringify(neu); if (k !== this.info) { this.info = k; spaeter(() => { this.netz.infoSetzen(neu); this.alles(); }); } }
  alles() { this.sl(); this.teamSagen(); this.tempoSagen(); this.szeneSagen({ alles: true }); }
  sl() { this.sende({ t: 'sl', v: Date.now(), l: this.link, m: null, n: this.anlauf, d: { name: this.name, spielName: this.chef?.info.spiel || '', faenge: this.faenge, team: this.team.map(m => ({ key: m.key, name: m.name })), loescht: true, ohneBaelle: false } }); }
  teamSagen() { this.sende({ t: 'team', m: this.team.map(m => ({ a: m.art, n: m.name, l: m.lv, h: m.hp, x: m.max, e: false, f: this.frau, s: false, t: this.istTot(m) })) }); }
  istTot(m) { return this.faenge.some(f => f.key === m.key && f.status === 'tot'); }
  tempoSagen(neu) { if (neu) this.tempo.z++; this.sende({ t: 'tempo', n: this.tempo.n, z: this.tempo.z, nr: this.tempo.nr = Math.max((this.tempo.nr || 0) + 1, Date.now()), v: 0, kein: false }); }
  // Tempo ändert sich erst, wenn alle zugestimmt haben, siehe ui/tempofrage.js. Auch die anderen simulierten Freunde werden gefragt.
  tempoFragen() { if (this.anfrage) return; const f = this.anfrage = { id: kennung(5), n: this.tempo.n % 5 + 1, ja: new Set() }; this.sende({ t: 'tempofrage', a: 'frage', id: f.id, n: f.n }); f.uhr = setTimeout(() => this.tempoSchluss(f), 12000); this.tempoPruefen(); }
  tempoSchluss(f) { if (this.anfrage !== f) return; clearTimeout(f.uhr); this.anfrage = null; this.sende({ t: 'tempofrage', a: 'weg', id: f.id, n: f.n }); }
  tempoPruefen() { const f = this.anfrage; if (!f || this.netz.status().spieler.some(p => !p.ich && p.da && p.info.lage === 'spielt' && !f.ja.has(p.id))) return; clearTimeout(f.uhr); this.anfrage = null; this.tempo.n = f.n; this.tempoSagen(true); }
  tempoHoert(von, d) { const f = this.anfrage; if (d.a === 'frage') { const sag = (a, mehr) => this.sende({ t: 'tempofrage', a, id: d.id, n: d.n, ...mehr }); if (f && f.n !== d.n) return sag('nein', { warum: 'andere' }); if (this.antwort !== 'still') setTimeout(() => sag(this.antwort === 'nein' ? 'nein' : 'ja'), 1200); } else if (f?.id === d.id && d.a === 'ja') { f.ja.add(von); this.tempoPruefen(); } else if (f?.id === d.id && d.a === 'nein') this.tempoSchluss(f); }
  szeneSagen({ alles, ...x } = {}) { const s = this.szene, f = [...s.f]; this.sende({ t: 'szene', g: this.gem, w: s.w, r: [], aus: s.aus, f: alles ? f : f.slice(-6), ...x }); }
  verlorenSagen(w) { this.verloren = w; this.sende({ t: 'verloren', w, n: this.anlauf, g: this.gem, wer: this.werVerlor || '', r: { orden: 1, faenge: this.faenge.filter(f => f.status !== 'verpasst').length, tote: this.faenge.filter(f => f.status === 'tot').map(f => ({ name: f.name, lv: f.lv, art: f.art, text: 'gefangen: ' + f.ort })) } }); }
  hoert(von, d) { const user = this.chef?.id === von;
    if (d.t === 'sl' && Array.isArray(d.d?.faenge)) { if (user && d.n > this.anlauf) { this.leeren(d.n); this.alles(); } if (d.n === this.anlauf) { this.andere.set(von, d.d.faenge); this.abgleichen(user); } return; } if (d.t === 'tempofrage') return this.tempoHoert(von, d); if (d.t === 'tempo') { if (d.z > this.tempo.z) Object.assign(this.tempo, { z: d.z, n: d.n }); return; } if (!user) return;
    if (d.t === 'duell') return this.duellHoert(d);
    if (d.t === 'hier') { if (Array.isArray(d.p)) { const a = this.spur.at(-1); if (a && (a.k !== d.k || a.z !== d.z && !(a.o && d.o))) this.spur = []; if (!a || a.p.join() !== d.p.join() || a.d !== d.d || !this.spur.length) this.spur.push(d); if (this.spur.length > 200) this.spur.shift(); } }
    else if (d.t === 'frage') this.alles();
    else if (d.t === 'szene') { for (const k of d.f || []) if (k === this.szene.w) { this.szene.f.add(k); this.szene.w = null; this.szeneSagen(); } if (d.frei && d.frei === this.szene.w) { this.szene.f.add(d.frei); this.szene.w = null; this.szeneSagen(); } this.wartetUser = d.w || null; if (d.bitte) this.bittet = d.bitte; if (!d.w) this.bittet = null; if (d.frage) this.szeneSagen({ alles: true }); }
    else if (d.t === 'verloren') { if (d.n > this.anlauf) { this.leeren(d.n); this.alles(); } else if (d.n === this.anlauf && d.w !== 'da') { if (!this.verloren) { this.werVerlor = d.wer || this.chef.name; this.verlorenSagen('tot'); } if (d.w === 'neu' && this.mit && this.verloren !== 'neu') setTimeout(() => { if (this.verloren === 'tot') this.verlorenSagen('neu'); }, 1500); } } }
  duell(d) { this.sende({ t: 'duell', g: this.gem, ...d }); }
  duellHoert(d) { const k = this.kampf; if (d.a === 'da') { if (k?.da.nr !== d.nr) this.kampf = { da: d, art: 'wartet', nr: crypto.randomInt(1e9), dran: 'alle' }; } else if (!k) return; else if (d.a === 'los' && d.nr === k.nr) { k.art = 'kampf'; this.duell({ a: 'ueberlassen', nr: k.nr, an: true }); } else if (d.a === 'bild') k.dran = d.d; else if (['ende', 'allein', 'fertig'].includes(d.a)) { clearInterval(this.waehlt); this.waehlt = null; this.kampf = null; } }
  // Kommt zum selben Gegner, der Kampf läuft dann auf deiner Seite
  duellMit() { const k = this.kampf, d = k.da, wer = trainer(this); this.duell({ a: 'da', nr: k.nr, k: d.k, art: d.art, e: d.e, b: DuellKern.hex(beutel()), mons: d.mons.map(h => DuellKern.hex(kopie(DuellKern.ausHex(h), this.nr, wer))) }); }
  // Umgekehrt: Der Kampf läuft bei ihm. Deine Seite schaut zu und überspringt danach den eigenen
  duellBeiIhm(erg) { const d = this.kampf.da; this.duell({ a: 'los', nr: d.nr }); this.kampf.art = 'beiihm'; setTimeout(() => this.duell({ a: 'ende', nr: d.nr, erg, geld: erg === 1 ? 500 : -500, mons: d.mons, b: d.b }), 3000); }
  duellTaste() { const nr = this.kampf?.nr; this.duell({ a: 'taste', nr, i: 8, v: 1 }); setTimeout(() => this.duell({ a: 'taste', nr, i: 8, v: 0 }), 120); }
  // Was beim echten Freund die App tut: Stirbt ein verbundenes Pokémon oder hat jemand den Ort verpasst, stirbt auch seins. Neue Fänge von dir bekommen ihr Gegenstück.
  abgleichen(user) { let neu = false; const l = [...this.andere.values()], link = { spieler: { A: { faenge: this.faenge }, ...Object.fromEntries(l.map((f, i) => ['BCD'[i], { faenge: f }])) } };
    for (const p of SoulLink.mitgerissen(link, 'A')) { SoulLink.tod(link, 'A', p.A.id); this.team = this.team.filter(m => m.key !== p.A.key); neu = true; }
    if (user && this.mit) for (const f of this.andere.get(this.chef.id)) if (f.status === 'lebt' && !this.faenge.some(x => x.ortId === f.ortId)) { this.dazu(f); neu = true; } if (!this.team.length) this.nachruecken(); if (neu) { this.sl(); this.teamSagen(); } }
  dazu(f) { const m = this.mon(Math.max(2, Math.min(100, f.lv || 5))); this.faenge.push(this.eintrag(f.ort, f.nr || 0, !!f.geschenk, m, m.lv, f.n)); if (this.team.length < 6) this.team.push(m); }
  nachruecken() { this.team.push(this.mon(5)); }
  // Seine Figur, zehnmal pro Sekunde wie im echten Spiel. Ein Feld ist 16 Einheiten groß.
  laufen() { const ich = this.spur.at(-1); if (!this.da || !ich) return; if (this.modus === 'kampf') return this.sende({ t: 'hier', w: null }, 'schnell'); const seite = [[16, 0], [-16, 0], [0, 16]][this.nr]; let p = [ich.p[0] + seite[0], ich.p[1], ich.p[2] + seite[1]], d = ich.d;
    if (this.modus === 'steht') { this.halt ||= { ...ich, p }; return this.sende({ ...this.halt, g: +this.frau }, 'schnell'); } this.halt = null;
    if (this.modus === 'folgen') { let rest = 16 * (this.nr + 1); for (let i = this.spur.length - 1; i > 0; i--) { const a = this.spur[i].p, b = this.spur[i - 1].p, w = Math.hypot(a[0] - b[0], a[2] - b[2]); if (w >= rest) { const f = rest / w; p = a.map((v, k) => v + (b[k] - v) * f); d = this.spur[i].d; break; } rest -= w; } }
    else if (this.modus === 'kreis') { this.winkel = (this.winkel + 5) % 256; const r = 32, s = Math.floor(this.winkel / 64), w = this.winkel % 64, [x, z, dir] = [[w - r, -r, 3], [r, w - r, 1], [r - w, r, 2], [-r, r - w, 0]][s]; p = [ich.p[0] + x, ich.p[1], ich.p[2] + z]; d = dir; }
    this.sende({ ...ich, ...(this.modus === 'fern' ? { z: ich.z === 1 ? 2 : 1, k: 1, o: 0 } : {}), p: p.map(v => Math.round(v * 16) / 16), d, g: +this.frau }, 'schnell'); }
  zeigen() { return { nr: this.nr, name: this.name, zustand: this.tot ? 'tot' : this.netz.st.zustand, modus: this.modus, mit: this.mit, team: this.team, faenge: this.faenge.map(f => ({ id: f.id, ort: SoulLink.ortText(f), name: f.name, status: f.status, starter: f.ortId === 'starter' })), szene: this.szene.w, aus: this.szene.aus, tempo: this.tempo.n, antwort: this.antwort, fragt: this.anfrage?.n || 0, verloren: this.verloren, wartetUser: this.wartetUser, bittet: this.bittet || null, kampf: this.kampf && { art: this.kampf.art, dran: this.kampf.dran, waehlt: !!this.waehlt } }; }
  async tun(was, w) { const S = this.szene, brauchtDa = () => { if (!this.da) throw new Error(`${this.name} ist gerade nicht in der Lobby.`); };
    if (was === 'rein') return this.rein(); if (was === 'raus') return this.raus(); if (was === 'abbruch') { this.tot = !!w; return; } if (was === 'mit') { this.mit = !!w; return; } brauchtDa();
    if (was === 'modus') this.modus = w;
    else if (was === 'fang' || was === 'verpasst') { const ort = String(w?.ort || '').trim(), nr = w?.nr | 0; if (!ort) throw new Error('Wähl zuerst einen Ort.'); const k = SoulLink.kennung(ort, nr); if (this.faenge.some(f => f.ortId === k)) throw new Error(`${this.name} hat in „${ort}“ schon einen Eintrag.`); if (was === 'fang') this.dazu({ ort, nr, lv: 5 }); else this.faenge.push(this.eintrag(ort, nr)); this.sl(); this.teamSagen(); this.abgleichen(false); }
    else if (was === 'tod') { const f = this.faenge.find(f => f.id === w && f.status === 'lebt'); if (!f) throw new Error('Wähl zuerst ein lebendes Pokémon.'); const m = this.team.find(m => m.key === f.key); if (m) { m.hp = 0; } f.status = 'tot'; f.zeit2 = Date.now(); this.teamSagen(); this.sl(); setTimeout(() => { this.team = this.team.filter(x => x !== m); if (!this.team.length) this.nachruecken(); this.teamSagen(); this.sl(); }, 6000); }
    else if (was === 'schaden') { for (const m of this.team) if (m.hp > 1) m.hp = Math.max(1, m.hp - Math.ceil(m.max * .35)); this.teamSagen(); } else if (was === 'heilen') { for (const m of this.team) if (!this.istTot(m)) m.hp = m.max; this.teamSagen(); }
    else if (was === 'verloren') { for (const f of this.faenge) if (this.team.some(m => m.key === f.key) && f.status === 'lebt') f.status = 'tot'; for (const m of this.team) m.hp = 0; this.werVerlor = ''; this.teamSagen(); this.sl(); this.verlorenSagen('tot'); } else if (was === 'neu') { if (!this.verloren) throw new Error('Das geht erst, wenn der Lauf verloren ist.'); this.verlorenSagen('neu'); }
    else if (was === 'szeneMit') { if (!this.wartetUser) throw new Error('Du wartest gerade bei keiner Szene.'); S.w = this.wartetUser; this.szeneSagen({ neu: true }); } else if (was === 'szeneWartet') { S.w = `${this.spur.at(-1)?.z || 1}.${1000 + crypto.randomInt(900)}`; this.szeneSagen({ neu: true }); } else if (was === 'szeneWeg') { S.w = null; this.szeneSagen(); }
    else if (was === 'bitte') { if (!S.w) throw new Error(`${this.name} muss dafür zuerst bei einer Szene warten.`); this.szeneSagen({ bitte: S.w }); } else if (was === 'frei' || was === 'nein') { const k = this.wartetUser; if (!k) throw new Error('Du wartest gerade bei keiner Szene.'); this.bittet = null; this.szeneSagen({ [was]: k }); } else if (was === 'storyAus') { S.aus = !!w; this.szeneSagen(); }
    else if (was.startsWith('duell')) { const k = this.kampf; if (!k) throw new Error('Du stehst gerade vor keinem Trainerkampf.'); if (was === 'duellMit') this.duellMit(); else if (was === 'duellSieg' || was === 'duellVerloren') this.duellBeiIhm(was === 'duellSieg' ? 1 : 2); else if (was === 'duellTaste') this.duellTaste(); else if (was === 'duellAllein') { this.duell({ a: 'allein' }); this.kampf = null; }
      else if (was === 'duellWaehlt') { clearInterval(this.waehlt); this.waehlt = w ? setInterval(() => { if (this.kampf?.dran === 'gast') this.duellTaste(); }, 700) : null; this.duell({ a: 'ueberlassen', nr: k.nr, an: !w }); } }
    else if (was === 'tempo') this.tempoFragen(); else if (was === 'antwort') this.antwort = w; else throw new Error('Unbekannter Test.'); }
}

// Verbindet alles im Testfenster. h: Anmeldung der Befehle, fenster: das Spielfenster
function betreiben(h, { dir, netz, fenster, oeffnen, neustart, version }) { const S = stand(dir), umfeld = { netz, version }, leute = NAMEN.map((_, i) => new Freund(i, umfeld)), uhr = setInterval(() => { for (const f of leute) try { f.laufen(); } catch (e) { console.error(e); } }, 100); let spiel = null, tafel = null;
  const tafelAuf = () => { if (tafel && !tafel.isDestroyed()) return tafel.focus(); tafel = oeffnen(); };
  h('testInfo', () => ({ an: true, id: S.id, name: S.name })); h('testLage', () => ({ spiel, umweg, lobby: netz.st.zustand, leute: leute.map(f => f.zeigen()) })); h('testFenster', tafelAuf);
  h('testMeldet', s => { spiel = s && typeof s === 'object' ? s : null; });
  h('testTun', async (wer, was, wert) => { const w = fenster(); if (wer === 'ich') { if (!w || !spiel) throw new Error('Das Spiel läuft gerade nicht.'); w.webContents.send('test', { was, wert }); }
    else if (wer === 'app') { if (was === 'zurueck') zurueck(dir); neustart(); } // ohne sich abzumelden, wie bei einem Absturz
    else if (wer === 'netz') { if (was === 'umweg') { umweg = !!wert; if (umweg) for (const L of leitungen) for (const id of [...L.offen]) L.zu(id); } else if (was === 'lobby' && netz.st.zustand === 'aus') await oeffneLobby(); }
    else { const f = leute[wer]; if (!f) throw new Error('Diesen Freund gibt es nicht.'); await f.tun(was, wert); } });
  async function oeffneLobby() { await netz.hosten(S.name); netz.startSetzen(true); await Promise.all(leute.slice(0, S.freunde).map(f => f.rein())); }
  return { id: S.id, tafelAuf, los: () => oeffneLobby(), ende() { clearInterval(uhr); for (const f of leute) f.raus(); if (tafel && !tafel.isDestroyed()) tafel.destroy(); } }; }
module.exports = { stand, ordner, anmelden, anlegen, betreiben, leitung: appLeitung, WS: appWS };
