// node veroeffentlichen.mjs <programmordner> <klon des Repositorys>
// Legt die Version in zwei Commits ab: erst die Dateien, dann neueste.json mit der Nummer des ersten. Pushen danach von Hand.
import fs from 'fs'; import path from 'path'; import { execFileSync } from 'child_process'; import { dateien, version, kopiere, neues } from './liste.mjs';
const [prog, repo] = process.argv.slice(2); if (!repo) throw new Error('Aufruf: veroeffentlichen.mjs <programm> <repo>');
const git = (...a) => execFileSync('git', ['-C', repo, ...a], { encoding: 'utf8' }).trim(), v = version(prog), neu = neues(prog, v), nd = path.join(repo, 'neueste.json');
if (git('status', '--porcelain')) throw new Error('Im Repository liegen noch ungesicherte Änderungen.');
if (fs.existsSync(nd)) { const a = JSON.parse(fs.readFileSync(nd)).version.split('.').map(Number), b = v.split('.').map(Number); if ((b[0] - a[0] || b[1] - a[1] || b[2] - a[2]) <= 0) throw new Error(`${v} ist nicht neuer als ${a.join('.')}. Erst die Version in package.json erhöhen.`); }
const l = dateien(prog); kopiere(prog, path.join(repo, 'programm'), l); fs.writeFileSync(path.join(repo, '.gitattributes'), '* -text\n');
const ende = '\n\n' + (process.env.COMMIT_ENDE || ''); git('add', '-A', '-f', 'programm', '.gitattributes'); git('commit', '-q', '-m', `Loop Emulator ${v}\n\n${neu.map(x => '- ' + x).join('\n')}${ende}`.trim());
fs.writeFileSync(nd, JSON.stringify({ format: 1, version: v, datum: new Date().toISOString().slice(0, 10), commit: git('rev-parse', 'HEAD'), neu, dateien: l }, null, 1)); git('add', 'neueste.json'); git('commit', '-q', '-m', `Version ${v} freigeben${ende}`.trim());
console.log(`${v}: ${Object.keys(l).length} Dateien. Jetzt: git push (beide Commits zusammen)`);
