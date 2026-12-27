'use strict';
// Sehr kleiner MQTT-3.1.1-Client über WebSocket (nur QoS 0). Er dient als Treffpunkt, damit sich zwei PCs per Code finden.
const kette = s => { const b = Buffer.from(s), l = Buffer.alloc(2); l.writeUInt16BE(b.length); return Buffer.concat([l, b]); };
function paket(kopf, ...teile) { const k = Buffer.concat(teile), l = []; let n = k.length; do { let b = n & 127; n >>>= 7; if (n) b |= 128; l.push(b); } while (n); return Buffer.concat([Buffer.from([kopf, ...l]), k]); }
class Mqtt {
  constructor(url, themen, { bereit, nachricht, weg, lebhaft }, WS = globalThis.WebSocket) { Object.assign(this, { url, themen, bereit, nachricht, weg, lebhaft, WS }); this.an = false; this.zu = false; this.warte = 1000; this.verbinden(); }
  verbinden() {
    if (this.zu) return; this.rest = Buffer.alloc(0); let ws; try { ws = this.ws = new this.WS(this.url, 'mqtt'); } catch { return this.neu(); } ws.binaryType = 'arraybuffer';
    this.frist = setTimeout(() => this.neu(ws), 10000);
    ws.onopen = () => this.roh(paket(0x10, kette('MQTT'), Buffer.from([4, 2, 0, 30]), kette('mbx' + require('crypto').randomBytes(9).toString('hex'))));
    ws.onmessage = e => { try { this.lies(Buffer.from(e.data)); } catch { this.neu(ws); } }; ws.onerror = () => this.neu(ws); ws.onclose = () => this.neu(ws);
  }
  neu(ws) { if (ws && ws !== this.ws) return; clearTimeout(this.frist); clearInterval(this.puls); const alt = this.ws; this.ws = null; if (alt) try { alt.close(); } catch {} if (this.an) { this.an = false; this.weg(); } if (this.zu) return; clearTimeout(this.wieder); this.wieder = setTimeout(() => this.verbinden(), this.warte); this.warte = Math.min(this.lebhaft?.() ? 4000 : 30000, this.warte * 2); } // Solange gar kein Treffpunkt da ist, oft versuchen
  // Antwortet der Treffpunkt noch? Sonst sofort neu verbinden, statt auf den nächsten Puls zu warten
  horch() { const ws = this.ws; if (!this.an) return; this.offen = true; this.roh(Buffer.from([0xC0, 0])); clearTimeout(this.lausch); this.lausch = setTimeout(() => { if (this.offen && this.ws === ws) this.neu(ws); }, 3000); }
  roh(b) { if (this.ws?.readyState === 1) this.ws.send(b); }
  lies(b) {
    this.rest = Buffer.concat([this.rest, b]); if (this.rest.length > 1 << 20) throw new Error('zu groß');
    for (;;) { const r = this.rest; let n = 0, m = 1, i = 1, b; do { if (i >= r.length) return; if (i > 4) throw new Error('Länge'); b = r[i++]; n += (b & 127) * m; m *= 128; } while (b & 128); if (r.length < i + n) return; this.rest = r.subarray(i + n); this.nimm(r[0], r.subarray(i, i + n)); }
  }
  nimm(kopf, k) { const art = kopf >> 4;
    if (art === 2) { if (k[1]) throw new Error('abgelehnt'); this.roh(paket(0x82, Buffer.from([0, 1]), ...this.themen.flatMap(t => [kette(t), Buffer.from([0])]))); this.puls = setInterval(() => { if (this.offen) return this.neu(this.ws); this.offen = true; this.roh(Buffer.from([0xC0, 0])); }, 15000); }
    else if (art === 9) { clearTimeout(this.frist); if ([...k.subarray(2)].some(x => x === 128)) throw new Error('Thema abgelehnt'); this.an = true; this.offen = false; this.warte = 1000; this.bereit(); }
    else if (art === 13) this.offen = false;
    else if (art === 3) { const l = k.readUInt16BE(0), q = kopf >> 1 & 3; this.nachricht(k.toString('utf8', 2, 2 + l), k.subarray(2 + l + (q ? 2 : 0))); } }
  senden(thema, daten) { if (this.an) this.roh(paket(0x30, kette(thema), daten)); return this.an; }
  schliessen() { this.zu = true; this.roh(Buffer.from([0xE0, 0])); clearTimeout(this.wieder); this.neu(this.ws); }
}
module.exports = { Mqtt, paket, kette };
