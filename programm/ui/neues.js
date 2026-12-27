// Was ist neu, neueste Version zuerst. Der Launcher zeigt die Punkte der Version, die er lädt.
const NEUES = [
  { version: '2.9.3', datum: '2026-12-27', titel: 'Rückblick und Team des Freundes', punkte: [
    'Lauf-Rückblick: Spielzeit, Orden, Fänge und Tode. In Diamant und Perl steht dort auch, wer wen besiegt hat.',
    'Beim Zusammenspielen siehst du rechts oben das Team deines Freundes mit Lebenspunkten.',
    'Verlorene Nuzlocken werden gelöscht, sobald du sie verlässt. Eine Sicherung bleibt unter Daten/backups.'] },
  { version: '2.9.2', datum: '2026-12-27', titel: 'Leiseres Menü', punkte: ['Menümusik und Menütöne sind von Anfang an viel leiser.'] },
  { version: '2.9.1', datum: '2026-12-27', titel: 'Attacken-Hilfe', punkte: [
    'Attacken-Hilfe in Diamant, Perl und Platin: Im Kampf steht an jeder Attacke, wie gut sie gegen den Gegner wirkt.',
    'Sie rechnet mit den Typen aus dem laufenden Spiel, passt also auch beim Randomizer.',
    'Ausschalten kannst du sie unter Einstellungen, Grafik.'] },
  { version: '2.9.0', datum: '2026-12-27', titel: 'Launcher und Routen', punkte: [
    'Der Launcher holt neue Versionen von selbst.',
    'Deine Spielstände liegen jetzt an einem festen Platz und bleiben bei jedem Update.',
    'Vor jedem Update entsteht eine Sicherung, die du im Launcher zurückholen kannst.',
    'Die Lobby sagt euch, wer noch updaten muss.',
    'Routen-Übersicht in Diamant und Perl: Im Menü siehst du, wo noch ein Fang frei ist.'] },
];
if (typeof module !== 'undefined') module.exports = { NEUES };
