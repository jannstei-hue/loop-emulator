'use strict';
// Online spielen: Der Host öffnet eine Lobby und bekommt einen 8-stelligen Code, die Freunde geben ihn ein.
// Bis zu vier spielen zusammen, siehe PLAETZE.
// Sie treffen sich verschlüsselt über öffentliche MQTT-Server und bauen dann direkte Verbindungen auf (WebRTC).
// Jeder Gast hängt nur am Host. Der Host führt die Spielerliste und reicht Nachrichten der Gäste an die anderen weiter.
// Klappt die direkte nicht, laufen die wenigen Daten weiter verschlüsselt über den Treffpunkt.
const crypto = require('crypto'), { EventEmitter } = require('events'), { Mqtt } = require('./mqtt');
const VERSION = 3, PLAETZE = +process.env.MODULBOX_PLAETZE || 4, ZEICHEN = '23456789ABCDEFGHJKMNPQRSTUVWXYZ', MAX = 100000; // ohne 0/O, 1/I/L
const SERVER = (process.env.MODULBOX_TREFFPUNKT || 'wss://broker.emqx.io:8084/mqtt,wss://broker.hivemq.com:8884/mqtt,wss://test.mosquitto.org:8081/mqtt').split(',');
const neuerCode = () => Array.from({ length: 8 }, () => ZEICHEN[crypto.randomInt(ZEICHEN.length)]).join('');
function codePruefen(c) { const s = String(c || '').toUpperCase().replace(/[\s-]/g, ''); if (s.length !== 8) throw new Error('Der Code hat 8 Zeichen.'); if ([...s].some(x => !ZEICHEN.includes(x))) throw new Error('Der Code stimmt nicht. 0, O, 1, I und L kommen darin nie vor.'); return s; }
const nameSauber = n => String(n || '').replace(/[\x00-\x1f\x7f\u200b-\u200f\u2028-\u202f\u2066-\u2069]/g, '').trim().slice(0, 14) || 'Spieler';
const schluessel = code => new Promise((ja, nein) => crypto.scrypt(code, 'modulbox-treffpunkt-1', 48, { N: 65536, r: 8, p: 1, maxmem: 1 << 27 }, (f, k) => f ? nein(f) : ja({ thema: 'modulbox/' + k.toString('hex', 0, 16), k: k.subarray(16) })));
function zu(k, o) { const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', k, iv), t = Buffer.concat([c.update(JSON.stringify(o)), c.final()]); return Buffer.concat([iv, c.getAuthTag(), t]); }
function auf(k, b) { try { const d = crypto.createDecipheriv('aes-256-gcm', k, b.subarray(0, 12)); d.setAuthTag(b.subarray(12, 28)); return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()])); } catch { return null; } }
const OFFLINE = 'Keine Verbindung ins Internet. Ich versuche es weiter.';
const text = (v, n) => String(v ?? '').replace(/[\x00-\x1f\x7f\u200b-\u200f\u2028-\u202f\u2066-\u2069]/g, '').trim().slice(0, n);
const infoSauber = i => { i = i && typeof i === 'object' ? i : {}; return { spiel: text(i.spiel, 60), welt: text(i.welt, 24), stand: text(i.stand, 60), art: text(i.art, 40), farbe: Math.min(5, Math.max(0, i.farbe | 0)), frau: [1, 2].includes(i.frau) ? i.frau : 0, gem: /^[0-9a-f]{16}$/.test(i.gem) ? i.gem : '', kaempfe: [0, 1, 2].includes(i.kaempfe) ? i.kaempfe : -1, lage: ['bereit', 'spielt'].includes(i.lage) ? i.lage : 'waehlt', version: /^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(i.version) ? i.version : '' }; };
const zufall = n => crypto.randomBytes(n).toString('hex');

class Strang { // die Verbindung zu genau einem anderen PC
  constructor(netz, id) { Object.assign(this, { netz, id, name: '', info: infoSauber(), offen: new Map(), korb: new Map(), runde: 0, fehl: 0, nr: 0, erwartet: 1, halt: new Map() }); }
  neu(s, g) { this.nachholen(Infinity); Object.assign(this, { s, g, da: true, weg: 'umweg', zuletzt: Date.now(), angebot: null, antwort: null, runde: 0, fehl: 0, angebotSeit: 0, nr: 0, erwartet: 1 }); for (const x of this.offen.values()) x.nr = ++this.nr; this.netz.rtc.stopp(this.id); }
  funk(o) { this.netz.funk({ ...o, s: this.s, an: this.id }); }
  raus(o, kanal = 'sicher') { if (this.weg === 'direkt') this.netz.rtc.senden(this.id, kanal, JSON.stringify({ ...o, s: this.s })); else this.funk(o); }
  sicher(o) { const m = zufall(5), x = { o, z: Date.now(), nr: ++this.nr }; if (this.offen.size >= 200) this.offen.delete(this.offen.keys().next().value); this.offen.set(m, x); if (this.da) this.geben(m, x); }
  // nr zählt die sicheren Nachrichten durch, ab ist die älteste, die noch kommen kann. So überholt eine neue nie eine, die unterwegs verloren ging und noch einmal geschickt wird.
  geben(m, x) { this.raus({ t: 'd', m, nr: x.nr, ab: this.offen.values().next().value.nr, ...x.o }); }
  // Beim Empfänger: der Reihe nach weitergeben, was zu früh kam, wartet. Ältere Versionen schicken keine Nummer.
  ordnen(o, tun) { if (!Number.isSafeInteger(o.nr) || !Number.isSafeInteger(o.ab) || o.nr < this.erwartet) return tun(); this.halt.set(o.nr, tun); this.nachholen(this.halt.size > 400 ? Infinity : o.ab); }
  nachholen(ab) { for (const n of [...this.halt.keys()].sort((a, b) => a - b)) { if (n > this.erwartet && n > ab) break; const f = this.halt.get(n); this.halt.delete(n); this.erwartet = n + 1; f(); } if (Number.isFinite(ab) && ab > this.erwartet) this.erwartet = ab; }
  schnell(q, d) { if (!this.da) return; if (this.weg === 'direkt') return this.raus({ t: 'd', q, d }, 'schnell'); // auf dem Umweg nur das Neueste von jedem, gesammelt
    // Die erste Meldung geht sofort raus, danach höchstens alle 160 ms eine
    this.korb.set(q, d); if (this.uhr) return; const los = () => { this.uhr = null; if (!this.korb.size) return; if (this.da) this.raus({ t: 'k', l: [...this.korb] }, 'schnell'); this.korb.clear(); this.uhr = setTimeout(los, 160); }; los(); }
  direktVersuch() { this.runde++; this.fehl++; this.angebot = null; this.angebotSeit = Date.now(); this.netz.rtc.start(this.id, 'host'); }
  umweg() { if (this.weg !== 'direkt') return; this.weg = 'umweg'; this.netz.rtc.stopp(this.id); this.angebot = null; this.angebotSeit = Date.now() - 25000; this.netz.zeigen(); }
  tick(j, host, puls) { this.raus({ t: 'puls' });
    if (this.weg === 'direkt' && j - this.zuletzt > puls * 3) this.umweg();
    if (j - this.zuletzt > puls * 6) { this.da = false; this.netz.rtc.stopp(this.id); this.weg = 'umweg'; return; }
    for (const [m, x] of this.offen) if (j - x.z > 3000) { x.z = j; this.geben(m, x); }
    if (host && this.weg !== 'direkt') { if (this.angebot && j - this.angebotSeit < 12000) this.funk({ t: 'sdp', r: this.runde, sdp: this.angebot }); else if (j - this.angebotSeit > (this.fehl < 6 ? 30000 : 120000)) this.direktVersuch(); /* nie aufgeben, erst oft und dann alle zwei Minuten */ } }
  schluss() { clearTimeout(this.uhr); this.netz.rtc.stopp(this.id); }
}

class Netz extends EventEmitter { // Ereignisse: status(objekt), daten({ von, d })
  // rtc: { start(id, rolle), signal(id, sdp), senden(id, kanal, text), stopp(id) }, meldet sich über rtcEreignis()
  // Zustand: aus, start, offen (Host), suche, verbunden, unterbrochen (Gast)
  constructor(rtc, opt = {}) { super(); this.rtc = rtc; this.server = opt.server || SERVER; this.WS = opt.WS; this.puls = opt.puls || 2000; this.st = { zustand: 'aus' }; this.lauf = 0; this.info = infoSauber(); this.str = new Map(); this.liste = []; this.los = 0; }
  status() { return { ...this.st, spieler: this.st.zustand === 'aus' ? [] : this.spieler(), los: this.los, plaetze: PLAETZE, wahl: this.wahl || null }; }
  spieler() { const ich = { id: this.ich, name: this.name, da: true, weg: null, info: this.info, ich: true, host: this.host };
    if (this.host) return [ich, ...[...this.str.values()].map(s => ({ id: s.id, name: s.name, da: s.da, weg: s.weg, info: s.info, ich: false, host: false }))];
    const chef = [...this.str.values()][0]; return chef ? [...this.liste.filter(p => p.id !== this.ich).map(p => ({ ...p, ich: false, weg: p.id === chef.id ? chef.weg : null, da: chef.da && p.da })), ich] : [ich]; }
  zeigen() { const s = this.status(), t = JSON.stringify(s); if (t !== this.gezeigt) { this.gezeigt = t; this.emit('status', s); } }
  setz(o) { Object.assign(this.st, o); this.zeigen(); }
  get host() { return this.st.rolle === 'host'; }
  hosten(name, alterCode) { let c; try { c = alterCode ? codePruefen(alterCode) : neuerCode(); } catch { c = neuerCode(); } return this.beginnen('host', c, name); }
  // wieder: Die App ist nach einem Neustart von selbst zurückgekommen. Dann wartet sie ruhig, bis der Host auch wieder da ist.
  beitreten(code, name, wieder) { return this.beginnen('gast', codePruefen(code), name, wieder === true); }
  async beginnen(rolle, code, name, wieder = false) {
    this.trennen(); const lauf = ++this.lauf; this.getickt = 0; this.name = nameSauber(name); this.ich = zufall(6); this.n = 0; this.gesehen = new Set(); this.beginn = this.anSeit = Date.now(); this.listeNr = 0; this.setz({ zustand: 'start', rolle, code, hinweis: '', wieder });
    const k = await schluessel(code); if (lauf !== this.lauf) return this.status(); this.k = k;
    const mein = k.thema + (rolle === 'host' ? '/h' : '/g'); this.ziel = k.thema + (rolle === 'host' ? '/g' : '/h');
    this.mq = this.server.map(u => new Mqtt(u, [mein], { bereit: () => this.treffpunkt(), weg: () => {}, lebhaft: () => !this.mq?.some(m => m.an), nachricht: (_, b) => { if (b.length > 28 && b.length < MAX * 2) { const o = auf(this.k.k, b); if (o) this.vomTreffpunkt(o); } } }, this.WS));
    this.versuch = zufall(4); this.takt = setInterval(() => this.tick(), this.puls); return this.status();
  }
  treffpunkt() { if (this.st.zustand !== 'start') return; this.setz({ zustand: this.host ? 'offen' : 'suche', hinweis: '' }); if (!this.host) this.hallo(); }
  funk(o) { const b = zu(this.k.k, { ...o, von: this.ich, n: ++this.n }); for (const m of this.mq || []) m.senden(this.ziel, b); }
  hallo() { this.funk({ t: 'hallo', v: VERSION, g: this.versuch, name: this.name, info: this.info }); }
  tick() {
    const j = Date.now(), z = this.st.zustand, schlief = j - (this.getickt || j) > Math.max(this.puls * 4, 8000); this.getickt = j; if (schlief) for (const m of this.mq) m.neu(m.ws); /* Der PC war im Ruhezustand, die alten Leitungen sind tot */
    if (this.mq.some(m => m.an)) { this.anSeit = j; if (this.st.hinweis === OFFLINE) this.setz({ hinweis: '' }); } else if (j - this.anSeit > 12000 && z !== 'verbunden') this.setz({ hinweis: OFFLINE });
    if (z === 'suche' || z === 'unterbrochen') { if (this.sucht !== z) { this.sucht = z; this.suchtSeit = j; this.pause = 0; } if (j - this.suchtSeit < 180000 || ++this.pause % 5 === 0) this.hallo(); /* nach drei Minuten nur noch alle zehn Sekunden */ if (z === 'suche' && !this.st.wieder && j - this.beginn > 15000) this.setz({ hinweis: 'Unter diesem Code ist gerade keine Lobby offen. Stimmt er, und ist die Lobby noch offen?' }); }
    else this.sucht = '';
    let anders = false; for (const s of this.str.values()) { if (s.da) { s.tick(j, this.host, this.puls); if (!s.da) { anders = true; for (const m of this.mq) m.horch(); if (this.host && s.ersetzt) this.raus(s); if (!this.host) { this.versuch = zufall(4); this.setz({ zustand: 'unterbrochen' }); this.hallo(); } } } else if (this.host && j - s.zuletzt > this.puls * 60) { this.raus(s); anders = true; } }
    if (anders) this.verteilen();
  }
  raus(s) { s.schluss(); this.str.delete(s.id); }
  // Der Host schickt bei jeder Änderung die ganze Liste. Die Nummer sorgt dafür, dass eine verspätete alte nichts überschreibt.
  verteilen() { if (this.host) { const l = this.spieler().map(({ id, name, da, info, host }) => ({ id, name, da, info, host })), t = JSON.stringify([l, this.los, [...this.str.values()].map(s => s.s)]); if (t !== this.verteilt) { this.verteilt = t; const nr = ++this.listeNr; for (const s of this.str.values()) { for (const [m, x] of s.offen) if (x.o.i?.a === 'liste') s.offen.delete(m); s.sicher({ i: { a: 'liste', nr, l, los: this.los } }); } } } this.zeigen(); }
  infoSetzen(i, wahl) { this.info = infoSauber(i); if (wahl !== undefined) this.wahl = wahl; if (this.st.zustand === 'aus') return; if (this.host) this.verteilen(); else { for (const s of this.str.values()) s.sicher({ i: { a: 'info', info: this.info, nr: ++this.listeNr } }); this.zeigen(); } }
  startSetzen(an) { if (!this.host || !!this.los === !!an) return; this.los = an ? Date.now() : 0; this.verteilen(); }
  vomTreffpunkt(o) {
    if (!o || typeof o !== 'object' || typeof o.von !== 'string' || o.von === this.ich) return; const id = o.von + ':' + o.n; if (this.gesehen.has(id)) return; this.merken(id);
    if (this.host && o.t === 'hallo') return this.gastMeldet(o); if (o.an !== this.ich) return;
    if (!this.host) { const z = this.st.zustand;
      if (o.t === 'willkommen' && o.g === this.versuch && ['suche', 'unterbrochen'].includes(z)) return this.willkommen(o);
      if (o.t === 'voll' && z === 'suche') return this.ende('Die Lobby ist schon voll.'); if (o.t === 'version') return this.ende('Ihr habt verschiedene Versionen von Loop Emulator. Nehmt alle die neueste.', 'version'); }
    const s = this.str.get(o.von); if (s && o.s === s.s) this.empfang(s, o, false);
  }
  merken(id) { this.gesehen.add(id); if (this.gesehen.size > 4000) this.gesehen = new Set([...this.gesehen].slice(-2000)); }
  gastMeldet(o) {
    if (typeof o.g !== 'string') return; if (o.v !== VERSION) return this.funk({ t: 'version', an: o.von }); const name = nameSauber(o.name); let s = this.str.get(o.von);
    // Derselbe Name mit neuer Kennung ist meist jemand, dessen App abgestürzt ist. Ist sein alter Platz schon still, bekommt er ihn sofort, sonst wird der alte frei, sobald er sich nicht mehr meldet.
    if (!s) { const still = Date.now() - this.puls * 2.5, doppelt = [...this.str.values()].filter(x => x.da && x.name === name); for (const x of doppelt) if (x.zuletzt < still) this.raus(x); else x.ersetzt = true; if (this.str.size >= PLAETZE - 1 && doppelt.some(x => this.str.has(x.id) && x.zuletzt < Date.now() - this.puls * 1.2)) return;
      const alt = [...this.str.values()].filter(x => !x.da), weg = alt.find(x => x.name === name) || (this.str.size >= PLAETZE - 1 ? alt[0] : null); if (weg) this.raus(weg); if (this.str.size >= PLAETZE - 1) return this.funk({ t: 'voll', an: o.von }); this.str.set(o.von, s = new Strang(this, o.von)); }
    const neu = s.g !== o.g; if (neu) { s.neu(zufall(6), o.g); s.name = name; s.info = infoSauber(o.info); s.infoNr = 0; }
    this.funk({ t: 'willkommen', an: o.von, g: o.g, s: s.s, name: this.name, info: this.info, los: this.los }); if (neu) { s.direktVersuch(); this.verteilen(); }
  }
  willkommen(o) { let s = this.str.get(o.von); if (!s) { for (const x of this.str.values()) this.raus(x); this.str.set(o.von, s = new Strang(this, o.von)); this.liste = [{ id: o.von, name: nameSauber(o.name), da: true, host: true, info: infoSauber(o.info) }]; this.fremdNr = 0; } this.los = Number(o.los) || 0; s.neu(o.s, this.versuch); s.name = nameSauber(o.name); this.setz({ zustand: 'verbunden', hinweis: '', wieder: false, wartet: '' }); }
  empfang(s, o, direkt) {
    if (!s.da) { s.da = true; s.zuletzt = Date.now(); if (!this.host) this.setz({ zustand: 'verbunden', hinweis: '' }); else this.verteilen(); } s.zuletzt = Date.now();
    if (o.t === 'ok') s.offen.delete(o.m);
    else if (o.t === 'd') { const tun = () => { if (o.i) this.intern(s, o.i); else this.liefern(s, o.q, o.d, !!o.m); }; if (!o.m) return tun(); s.raus({ t: 'ok', m: o.m }); const id = s.id + 'm' + o.m, neu = !this.gesehen.has(id); if (neu) this.merken(id); s.ordnen(o, neu ? tun : () => {}); }
    else if (o.t === 'k' && Array.isArray(o.l)) for (const e of o.l.slice(0, PLAETZE)) { if (Array.isArray(e)) this.liefern(s, e[0], e[1], false); }
    else if (o.t === 'sdp' && typeof o.sdp === 'string' && !direkt) { if (this.host) { if (o.r === s.runde && s.angebot) { s.angebot = null; this.rtc.signal(s.id, o.sdp); } } else if (o.r !== s.runde) { s.runde = o.r; s.antwort = null; this.rtc.start(s.id, 'gast'); this.rtc.signal(s.id, o.sdp); } else if (s.antwort) s.funk({ t: 'sdp', r: s.runde, sdp: s.antwort }); }
    else if (o.t === 'ende') { if (this.host) { this.raus(s); this.verteilen(); } else if (o.kurz === true) this.warten(s); else this.ende(`${s.name} hat die Lobby geschlossen.`); }
  }
  // Der Host hat nur seine App beendet, die Lobby aber nicht geschlossen. Kommt er mit demselben Code wieder, geht es von selbst weiter.
  warten(s) { this.raus(s); this.liste = []; this.los = 0; this.versuch = zufall(4); this.setz({ zustand: 'unterbrochen', wartet: s.name, hinweis: '' }); }
  // Wer etwas geschickt hat, legt der Host fest. Ein Gast kann sich so nicht als jemand anderes ausgeben.
  liefern(s, q, d, sicher) { if (!d || typeof d !== 'object') return; const von = this.host ? s.id : q; if (typeof von !== 'string' || von === this.ich) return; this.emit('daten', { von, d }); if (this.host) for (const x of this.str.values()) if (x !== s) { if (sicher) x.sicher({ q: s.id, d }); else x.schnell(s.id, d); } }
  intern(s, i) { if (this.host) { if (i.a === 'info' && i.nr > (s.infoNr || 0)) { s.infoNr = i.nr; s.info = infoSauber(i.info); this.verteilen(); } return; }
    if (i.a === 'liste' && Array.isArray(i.l) && i.nr > (this.fremdNr || 0)) { this.fremdNr = i.nr; this.los = Number(i.los) || 0; this.liste = i.l.slice(0, PLAETZE).filter(p => p && typeof p.id === 'string').map(p => ({ id: p.id.slice(0, 24), name: nameSauber(p.name), da: !!p.da, host: p.id === s.id, info: infoSauber(p.info) })); this.zeigen(); } }
  rtcEreignis(e) { // vom Verbindungsfenster
    const s = this.str.get(e.id); if (!s) return;
    if (e.art === 'sdp') { if (this.host) { s.angebot = e.sdp; s.angebotSeit = Date.now(); } else s.antwort = e.sdp; s.funk({ t: 'sdp', r: s.runde, sdp: e.sdp }); }
    else if (e.art === 'offen') { s.angebot = null; s.fehl = 0; s.zuletzt = Date.now(); s.weg = 'direkt'; s.raus({ t: 'puls' }); this.zeigen(); }
    else if (e.art === 'zu') s.umweg();
    else if (e.art === 'daten') { let o; try { o = JSON.parse(e.text); } catch { return; } if (o && o.s === s.s) this.empfang(s, o, true); }
  }
  senden(kanal, d) { // 'sicher' kommt garantiert an, 'schnell' darf verloren gehen
    if (!this.str.size || this.st.zustand === 'aus') return false; if (JSON.stringify(d).length > MAX) throw new Error('Zu viele Daten auf einmal.');
    for (const s of this.str.values()) if (kanal === 'sicher') s.sicher({ q: this.ich, d }); else s.schnell(this.ich, d); return true;
  }
  ende(hinweis, grund = 'zu') { this.trennen(); this.setz({ hinweis, grund }); }
  // kurz: Nur die App geht zu, die Lobby soll weiterleben
  trennen(kurz) { const o = kurz === true ? { t: 'ende', kurz: true } : { t: 'ende' }; this.lauf++; clearInterval(this.takt); for (const s of this.str.values()) { if (s.weg === 'direkt') this.rtc.senden(s.id, 'sicher', JSON.stringify({ ...o, s: s.s })); s.funk(o); s.schluss(); } this.str.clear(); this.liste = []; this.los = 0; this.verteilt = ''; const mq = this.mq; this.mq = null; if (mq) for (const m of mq) m.schliessen(); this.st = { zustand: 'aus', hinweis: '' }; this.zeigen(); return this.status(); }
}
module.exports = { Netz, neuerCode, codePruefen, nameSauber, infoSauber, zu, auf, schluessel, ZEICHEN, PLAETZE };
