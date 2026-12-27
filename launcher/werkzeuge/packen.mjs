// node packen.mjs <entpackter Ordner "Loop Emulator"> <programmordner> <launcher> <LIESMICH.txt> <ziel> <owner/repo>
// Baut den Ordner für die ZIP: EXE und Electron aus dem ersten Ordner, darin Launcher und mitgelieferte Version.
import fs from 'fs'; import path from 'path'; import { dateien, version, kopiere, neues } from './liste.mjs';
const [basis, prog, launcher, lies, ziel, repo] = process.argv.slice(2); if (!ziel) throw new Error('Angaben fehlen, siehe oben.');
const v = version(prog), neu = neues(prog, v), l = dateien(prog), app = path.join(ziel, 'resources', 'app');
fs.rmSync(ziel, { recursive: true, force: true }); fs.cpSync(basis, ziel, { recursive: true, filter: p => { const r = path.relative(basis, p).split(path.sep).join('/'); return r !== 'resources/app' && r !== 'Daten'; } });
fs.cpSync(launcher, app, { recursive: true }); if (repo) fs.writeFileSync(path.join(app, 'quelle.json'), JSON.stringify({ repo, zweig: 'main' }) + '\n');
kopiere(prog, path.join(app, 'programm'), l); fs.writeFileSync(path.join(app, 'programm', 'version.json'), JSON.stringify({ version: v, datum: new Date().toISOString().slice(0, 10), neu, dateien: l })); fs.copyFileSync(lies, path.join(ziel, 'LIESMICH.txt')); console.log(v, Object.keys(l).length + ' Dateien');
