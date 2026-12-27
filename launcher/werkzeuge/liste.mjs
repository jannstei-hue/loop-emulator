// Gemeinsam für packen.mjs und veroeffentlichen.mjs: Dateien einer Programmversion mit Prüfsummen
import fs from 'fs'; import path from 'path'; import crypto from 'crypto'; import { createRequire } from 'module';
const NIE = /\.(nds|gba|gbc?|sfc|smc|nes|n64|z64|v64|sav|srm|dsv|state)$/i, WEG = new Set(['.gitignore', '.git', 'Daten', 'node_modules']);
export function dateien(dir, rel = '') {
  const erg = {}; for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : 1)) { if (WEG.has(e.name) || !rel && e.name === 'version.json') continue; const r = rel ? rel + '/' + e.name : e.name;
    if (e.isDirectory()) Object.assign(erg, dateien(dir, r)); else { if (NIE.test(e.name)) throw new Error('Spiele und Spielstände gehören nicht ins Paket: ' + r); const b = fs.readFileSync(path.join(dir, r)); erg[r] = { h: crypto.createHash('sha256').update(b).digest('hex'), g: b.length }; } } return erg;
}
export const version = dir => { const v = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'))).version; if (!/^\d+\.\d+\.\d+$/.test(v)) throw new Error('Version in package.json muss wie 2.9.0 aussehen.'); for (const n of ['main.js', 'ui', 'vendor', 'randomizer']) if (!fs.existsSync(path.join(dir, n))) throw new Error(`${n} fehlt in ${dir}`); return v; };
export function kopiere(von, nach, l) { fs.rmSync(nach, { recursive: true, force: true }); for (const p of Object.keys(l)) { const z = path.join(nach, p); fs.mkdirSync(path.dirname(z), { recursive: true }); fs.copyFileSync(path.join(von, p), z); } }
// „Was ist neu“ steht in ui/neues.js und muss für die Version vorhanden sein
export function neues(dir, v) { const p = createRequire(import.meta.url)(path.resolve(dir, 'ui/neues.js')).NEUES[0]; if (p?.version !== v || !p.punkte?.length) throw new Error(`Der oberste Eintrag in ui/neues.js muss Version ${v} beschreiben.`); return p.punkte; }
