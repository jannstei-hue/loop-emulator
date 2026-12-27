'use strict';
// Patch-Formate: IPS, UPS, BPS und xdelta/VCDIFF (ohne Zusatzkompression)
const zlib = require('zlib');
const crc = b => zlib.crc32(b) >>> 0;
class PatchFehler extends Error {}

function ips(rom, p) {
  let out = Buffer.from(rom), i = 5;
  const need = n => { if (n > out.length) { const b = Buffer.alloc(n); out.copy(b); out = b; } };
  for (;;) {
    if (i + 3 > p.length) throw new PatchFehler('Die IPS-Datei ist unvollständig.');
    if (p.toString('latin1', i, i + 3) === 'EOF') { i += 3; break; }
    const off = p.readUIntBE(i, 3), len = p.readUInt16BE(i + 3); i += 5;
    if (len) { need(off + len); p.copy(out, off, i, i + len); i += len; }
    else { const n = p.readUInt16BE(i); need(off + n); out.fill(p[i + 2], off, off + n); i += 3; }
  }
  if (p.length - i === 3) out = out.subarray(0, p.readUIntBE(i, 3));
  return out;
}
function reader(p, i) {
  return { get pos() { return i; }, byte: () => p[i++], num() {
    let v = 0, s = 1; for (;;) { if (i >= p.length) throw new PatchFehler('Die Patch-Datei ist beschädigt.'); const x = p[i++]; v += (x & 127) * s; if (x & 128) return v; s *= 128; v += s; } } };
}
const falsch = () => new PatchFehler('Dieser Patch passt nicht zu deiner ROM (Prüfsumme stimmt nicht). Meist ist es die falsche Sprache oder Version.');
function ups(rom, p) {
  if (crc(p.subarray(0, -4)) !== p.readUInt32LE(p.length - 4)) throw new PatchFehler('Die Patch-Datei ist beschädigt.');
  const r = reader(p, 4), a = r.num(), b = r.num(), end = p.length - 12;
  const c = crc(rom), cIn = p.readUInt32LE(end), cOut = p.readUInt32LE(end + 4);
  if (c !== cIn || rom.length !== a) throw falsch();
  const out = Buffer.alloc(b); rom.copy(out, 0, 0, Math.min(a, b));
  let o = 0; while (r.pos < end) { o += r.num(); for (;;) { const x = r.byte(); if (o < b) out[o] ^= x; o++; if (!x) break; } }
  if (crc(out) !== cOut) throw falsch(); return out;
}
function bps(rom, p) {
  if (crc(p.subarray(0, -4)) !== p.readUInt32LE(p.length - 4)) throw new PatchFehler('Die Patch-Datei ist beschädigt.');
  const end = p.length - 12; if (crc(rom) !== p.readUInt32LE(end)) throw falsch();
  const h = reader(p, 4); h.num(); const size = h.num(), meta = h.num(); const r = reader(p, h.pos + meta);
  const out = Buffer.alloc(size); let o = 0, s = 0, t = 0;
  const sig = () => { const v = r.num(); return (v & 1 ? -1 : 1) * Math.floor(v / 2); };
  while (r.pos < end) {
    const d = r.num(), cmd = d % 4; let n = Math.floor(d / 4) + 1;
    if (cmd === 0) { rom.copy(out, o, o, o + n); o += n; }
    else if (cmd === 1) { while (n--) out[o++] = r.byte(); }
    else if (cmd === 2) { s += sig(); rom.copy(out, o, s, s + n); s += n; o += n; }
    else { t += sig(); while (n--) out[o++] = out[t++]; }
  }
  if (crc(out) !== p.readUInt32LE(end + 4)) throw falsch(); return out;
}
function adler(b) { let a = 1, c = 0; for (let i = 0; i < b.length;) { const e = Math.min(i + 3800, b.length); for (; i < e; i++) { a += b[i]; c += a; } a %= 65521; c %= 65521; } return ((c << 16) | a) >>> 0; }
const TAB = (() => { // Standard-Codetabelle aus RFC 3284
  const N = 0, A = 1, R = 2, C = 3, t = [], add = (...x) => t.push(x);
  add(R, 0, 0, N, 0, 0); for (let s = 0; s <= 17; s++) add(A, s, 0, N, 0, 0);
  for (let m = 0; m < 9; m++) { add(C, 0, m, N, 0, 0); for (let s = 4; s <= 18; s++) add(C, s, m, N, 0, 0); }
  for (let m = 0; m < 6; m++) for (let a = 1; a <= 4; a++) for (let s = 4; s <= 6; s++) add(A, a, 0, C, s, m);
  for (let m = 6; m < 9; m++) for (let a = 1; a <= 4; a++) add(A, a, 0, C, 4, m);
  for (let m = 0; m < 9; m++) add(C, 4, m, A, 1, 0); return t; })();
function vcdiff(rom, p) {
  let i = 4; const num = q => { let v = 0, x; do { if (q.i >= p.length) throw new PatchFehler('Die Patch-Datei ist beschädigt.'); x = p[q.i++]; v = v * 128 + (x & 127); } while (x & 128); return v; };
  const q = { i }; const hdr = p[q.i++];
  if (hdr & 1) throw new PatchFehler('Dieser xdelta-Patch ist zusätzlich komprimiert, das kann die App nicht. Wende ihn einmal mit "Delta Patcher" an und importiere die fertige ROM.');
  if (hdr & 2) throw new PatchFehler('Dieser xdelta-Patch nutzt eine Sonderform, die die App nicht kann.');
  if (hdr & 4) { const n = num(q); q.i += n; }
  const parts = []; let total = 0;
  while (q.i < p.length) {
    const win = p[q.i++]; let sl = 0, sp = 0; if (win & 3) { sl = num(q); sp = num(q); }
    let src = rom; if (win & 2) src = Buffer.concat(parts);
    if (sp + sl > src.length) throw falsch();
    num(q); const tl = num(q), di = p[q.i++]; if (di) throw new PatchFehler('Dieser xdelta-Patch ist zusätzlich komprimiert, das kann die App nicht.');
    const dl = num(q), il = num(q), al = num(q); let sum = null; if (win & 4) { sum = p.readUInt32BE(q.i); q.i += 4; }
    const D = { i: q.i }, I = { i: D.i + dl }, Ad = { i: I.i + il }, iEnd = I.i + il; q.i = Ad.i + al;
    const out = Buffer.alloc(tl); let o = 0; const near = [0, 0, 0, 0]; let nx = 0; const same = new Float64Array(768);
    const addr = m => { const here = sl + o; let a; if (m === 0) a = num(Ad); else if (m === 1) a = here - num(Ad); else if (m < 6) a = near[m - 2] + num(Ad); else a = same[(m - 6) * 256 + p[Ad.i++]];
      near[nx] = a; nx = (nx + 1) % 4; same[a % 768] = a; return a; };
    while (I.i < iEnd) { const e = TAB[p[I.i++]];
      for (let k = 0; k < 6; k += 3) { const ty = e[k]; if (!ty) continue; const n = e[k + 1] || num(I);
        if (ty === 1) { p.copy(out, o, D.i, D.i + n); D.i += n; o += n; }
        else if (ty === 2) { out.fill(p[D.i++], o, o + n); o += n; }
        else { let a = addr(e[k + 2]); if (a + n <= sl) { src.copy(out, o, sp + a, sp + a + n); o += n; } else for (let z = 0; z < n; z++, a++) out[o++] = a < sl ? src[sp + a] : out[a - sl]; } } }
    if (o !== tl || (sum !== null && adler(out) !== sum)) throw falsch();
    parts.push(out); total += tl;
  }
  return Buffer.concat(parts, total);
}
function anwenden(rom, p) {
  const m = p.toString('latin1', 0, 5);
  if (m === 'PATCH') return ips(rom, p);
  if (m.startsWith('UPS1')) return ups(rom, p);
  if (m.startsWith('BPS1')) return bps(rom, p);
  if (p[0] === 0xD6 && p[1] === 0xC3 && p[2] === 0xC4) return vcdiff(rom, p);
  throw new PatchFehler('Das Patch-Format kenne ich nicht. Es gehen IPS, UPS, BPS und xdelta.');
}
module.exports = { anwenden, PatchFehler };
