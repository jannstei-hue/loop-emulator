'use strict';
// Startet den Universal Pokemon Randomizer FVX (GPL-3.0) mit eigener kleiner Java-Laufzeit aus dem Ordner "randomizer".
const { spawn } = require('child_process'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const ORT = path.join(__dirname, '..', 'randomizer');
const TEXTE = { UNSUPPORTED_ROM: 'Diese ROM kennt der Randomizer nicht. Meist ist es ein Romhack oder eine seltene Version. Nimm die unveränderte Original-ROM.', ENCRYPTED_ROM: 'Diese ROM ist verschlüsselt, damit kann der Randomizer nichts anfangen.' };
const java = () => process.env.MODULBOX_JAVA || path.join(ORT, 'java', 'bin', process.platform === 'win32' ? 'java.exe' : 'java');

async function wuerfeln({ rom, ziel, arbeit, seed, auftrag }) {
  if (!fs.existsSync(java())) throw new Error('Der Randomizer fehlt in diesem Ordner. Entpack Loop Emulator noch einmal vollständig.');
  const dir = path.join(arbeit, 'randomizer-' + crypto.randomBytes(4).toString('hex')), neu = path.join(dir, 'neu' + path.extname(ziel)), log = path.join(dir, 'log.txt');
  fs.mkdirSync(dir, { recursive: true });
  try {
    fs.copyFileSync(path.join(ORT, 'randomizer.jar'), path.join(dir, 'randomizer.jar')); // kurzer Pfad ohne Sonderzeichen
    fs.cpSync(path.join(ORT, 'data'), path.join(dir, 'data'), { recursive: true });
    const z = [`@rom=${rom}`, `@ziel=${neu}`, `@log=${log}`, `@seed=${seed}`];
    for (const [k, v] of Object.entries(auftrag)) { if (!/^\w+$/.test(k) || !/^[\w,-]*$/.test(String(v))) throw new Error('Ungültige Einstellung: ' + k); z.push(`${k}=${v}`); }
    fs.writeFileSync(path.join(dir, 'auftrag.txt'), z.join('\n'));
    const env = { ...process.env }; delete env.JAVA_TOOL_OPTIONS; delete env._JAVA_OPTIONS; delete env.CLASSPATH;
    const { aus, fehl } = await new Promise((gut, schlecht) => {
      const p = spawn(java(), ['-Xmx2g', '-Djava.awt.headless=true', '-Dfile.encoding=UTF-8', '-cp', 'randomizer.jar', 'modulbox.Start', 'wuerfeln', 'auftrag.txt'], { cwd: dir, env, windowsHide: true });
      let aus = '', fehl = ''; p.stdout.setEncoding('utf8').on('data', d => aus += d); p.stderr.setEncoding('utf8').on('data', d => fehl = (fehl + d).slice(-20000));
      const uhr = setTimeout(() => { p.kill(); schlecht(new Error('Der Randomizer hat nach 10 Minuten nicht geantwortet und wurde beendet.')); }, 600000);
      p.on('error', e => { clearTimeout(uhr); schlecht(new Error('Der Randomizer ließ sich nicht starten: ' + e.message)); }); p.on('close', () => { clearTimeout(uhr); gut({ aus, fehl }); });
    });
    const f = aus.match(/^FEHLER (\w+) (.*)$/m), ok = aus.match(/^OK (-?\d+)/m);
    if (f || !ok) { fs.writeFileSync(path.join(arbeit, 'randomizer-fehler.txt'), aus + '\n' + fehl); throw new Error(TEXTE[f?.[2].trim()] || (f?.[1] === 'wuerfeln' ? 'Mit diesen Einstellungen ging es nicht auf. Probier es noch einmal oder lockere etwas. ' : 'Der Randomizer hat einen Fehler gemeldet. ') + (f?.[2] || '')); }
    if (!fs.existsSync(neu) || fs.statSync(neu).size < 32768) throw new Error('Der Randomizer hat keine gültige ROM geschrieben.');
    try { fs.renameSync(neu, ziel); } catch { fs.copyFileSync(neu, ziel); }
    return { pruef: +ok[1], unveraendert: /^UNVERAENDERT true/m.test(aus) };
  } finally { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}
module.exports = { wuerfeln };
