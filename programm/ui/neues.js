// Was ist neu, neueste Version zuerst. Der Launcher zeigt die Punkte der Version, die er lädt.
const NEUES = [
  { version: '2.16.1', datum: '2026-12-27', titel: 'Spielstände gehen nicht mehr verloren', punkte: [
    'Speicherst du im Spiel und verlässt es oder startest es sofort neu, ist der Stand jetzt immer da.',
    'Mit höherer 3D-Auflösung startet das Spiel nicht mehr von vorn und überschreibt deinen Spielstand nicht mehr.',
    'Verlässt du das Spiel gleich nach dem Speichern, geht es beim nächsten Start genau dort weiter, ohne Titelbildschirm.'] },
  { version: '2.16.0', datum: '2026-12-27', titel: 'Von selbst zurück in die Lobby', punkte: [
    'Nach einem Neustart bist du von selbst wieder in eurer Lobby, ohne Code.',
    'Unter dem Namen deines Freundes steht, wo er ist und was er macht, zum Beispiel Route 203, im Trainerkampf.'] },
  { version: '2.15.0', datum: '2026-12-27', titel: 'Tagebuch und Friedhof', punkte: [
    'Tagebuch im Esc-Menü: Fänge, Tode und Orden von euch allen in einer Zeitleiste, mit Bild vom Moment.',
    'Friedhof im Esc-Menü: ein Grabstein für jedes gefallene Pokémon, verbundene liegen nebeneinander.',
    'Nach einem Verbindungsabbruch oder Neustart findet ihr schneller wieder zusammen, ohne Doppelgänger in der Lobby.',
    'Deine Freunde können jetzt auch einsteigen, wenn du die Lobby erst im Spiel öffnest.',
    'Hat einer allein das Tempo erhöht, während ihr getrennt wart, gilt danach das langsamere.',
    'Den Lobby-Code kannst du mitsamt der ganzen Nachricht einfügen.'] },
  { version: '2.14.0', datum: '2026-12-27', titel: 'Keine EP mehr am Level-Limit', punkte: [
    'Level-Limit: In Diamant, Perl und Platin bekommt ein Pokémon am Limit im Kampf keine EP mehr.',
    'Mit dem nächsten Orden schaltet die App das Limit selbst weiter.'] },
  { version: '2.13.1', datum: '2026-12-27', titel: 'Trainerkämpfe in der Lobby', punkte: [
    '„Trainerkämpfe zusammen“ steht jetzt ganz oben in der Lobby. Voreingestellt sind Story-Kämpfe, alle Trainer kannst du dort dazunehmen.'] },
  { version: '2.13.0', datum: '2026-12-27', titel: 'Dialoge überspringen', punkte: [
    'Ein Druck auf T oder den linken Stick lässt in Diamant, Perl und Platin den ganzen Dialog durchlaufen. Bei Fragen und Kämpfen hält es an.',
    'Dein Freund läuft jetzt flüssig mit, auch bei höherem Tempo und wackliger Verbindung.',
    'Klappt die direkte Verbindung zu deinem Freund nicht sofort, versucht das Programm es immer wieder.'] },
  { version: '2.12.2', datum: '2026-12-27', titel: 'Trainerkämpfe zusammen', punkte: [
    'Wer zuerst bei einem Trainer ist, wartet jetzt sichtbar auf den anderen. „Allein kämpfen“ geht jederzeit.',
    'Eingestellt sind jetzt alle Trainer. Wolltest du nur Story-Kämpfe, stell es in der Lobby einmal neu ein.',
    'Kämpft ihr doch allein, sagt dir die App meistens, warum.'] },
  { version: '2.12.1', datum: '2026-12-27', titel: 'Ton im gemeinsamen Trainerkampf', punkte: [
    'Im gemeinsamen Trainerkampf hört ihr jetzt beide Musik und Geräusche, jeder in seiner eigenen Lautstärke.'] },
  { version: '2.12.0', datum: '2026-12-27', titel: 'Pokédex mit Fangrechner', punkte: [
    'Pokédex im Hauptmenü: alle Pokémon mit Bild, Typen, Werten, Attacken und Entwicklungen, direkt aus deiner ROM. Geht mit Diamant/Perl, Platin, HeartGold/SoulSilver, Schwarz/Weiß und Schwarz 2/Weiß 2.',
    'Fangrechner: Chance in Prozent für jeden Ball, mit Lebenspunkten, Status, Level und Runde.',
    'Den Pokédex gibt es auch im Spiel unter Esc.',
    'Testmodus: Du machst dort weiter, wo du aufgehört hast, und kannst dir Testpunkte merken.',
    'Dein Freund und sein Schatten sind wieder so scharf wie das Spiel.',
    'Bei gemeinsamen Trainerkämpfen wartest du nicht mehr unnötig, wenn dein Freund schon allein gegen einen Trainer kämpft.'] },
  { version: '2.11.0', datum: '2026-12-27', titel: 'Trainerkämpfe zusammen', punkte: [
    'Zu zweit tretet ihr in Diamant und Perl gemeinsam im Doppelkampf an, jeder mit eigenem Team und eigenem Beutel. Der Gegner hat dafür doppelt so viele Pokémon.',
    'In der Lobby stellst du ein: aus, Story-Kämpfe oder alle Trainer.',
    'Allein ausprobieren kannst du es im Testmodus: Strg+Umschalt+T im Hauptmenü.'] },
  { version: '2.10.2', datum: '2026-12-27', titel: 'Schatten deines Freundes', punkte: [
    'Der Schatten deines Freundes hat jetzt dieselbe Farbe wie der im Spiel.'] },
  { version: '2.10.1', datum: '2026-12-27', titel: 'Freunde wie echte Spielfiguren', punkte: [
    'Dein Freund sieht neben dir jetzt aus wie eine echte Spielfigur: Er steht auf derselben Höhe, hat den Schatten aus dem Spiel und seine Schuhe behalten ihre Farbe.',
    'Das Kampfmenü verdeckt die Textleiste und die Lebenspunkte des Gegners nicht mehr.'] },
  { version: '2.10.0', datum: '2026-12-27', titel: 'Zusammen spielen bis zu viert', punkte: [
    'In eine Lobby passen jetzt bis zu vier Spieler. Alle brauchen dieselbe Version, alte Spielstände zu zweit laufen weiter.',
    'Soul Link verbindet immer von selbst. Verpasst einer seinen Fang, ist der Ort für alle zu und die Pokémon von dort müssen weg.',
    'Im Spielmenü steht jedes verbundene Pokémon in der Farbe des Spielers.',
    'Beim Zusammenspielen wird ein neues Tempo angefragt und gilt erst, wenn alle annehmen: V oder R3 fragt an und nimmt an, F oder RT lehnt ab.',
    'Neue Menümusik: ein längeres 8-Bit-Stück mit mehreren Teilen.'] },
  { version: '2.9.7', datum: '2026-12-27', titel: 'Startseite', punkte: [
    'Deine Figur auf der Startseite läuft jetzt hinter den Bäumen vorbei.'] },
  { version: '2.9.6', datum: '2026-12-27', titel: 'Automatische Sicherungen', punkte: [
    'Alle 5 Minuten und beim Verlassen sichert die App den genauen Moment.',
    'Nach einem Absturz oder ohne Speichern fragt sie beim nächsten Start, ob du dort weiterspielen willst.',
    'Die letzten 10 Sicherungen stehen im Spiel im Menü unter „Sicherungen“. Dein Spielstand im Spiel bleibt unberührt.',
    'Bei Nuzlocke, Soul Link und beim Zusammenspielen gibt es nur die neueste und nur beim Start.'] },
  { version: '2.9.5', datum: '2026-12-27', titel: 'Ruhmeshalle und Erfolge', punkte: [
    'Ruhmeshalle: Beendete Läufe bleiben mit Team, Orden, Toten und Spielzeit erhalten, auch die verlorenen.',
    '19 Erfolge zum Freischalten, zum Beispiel für den ersten Orden ohne Toten.',
    'Den Rückblick kannst du als Bild speichern oder kopieren und deinen Freunden schicken.'] },
  { version: '2.9.4', datum: '2026-12-27', titel: 'Neue Oberfläche', punkte: [
    'Neues Hauptmenü mit einer Pixel-Landschaft, die sich mit der Tageszeit ändert. Die Jahreszeit stellst du unter Einstellungen, Grafik ein.',
    'Die Startseite zeigt, was du zuletzt gespielt hast. Weiterspielen geht mit einem Klick.',
    '„Spiele“ heißt jetzt „ROMs“, dazu gibt es eigene Seiten für Spielstände, Neues und Hilfe.',
    'Dein Freund trägt jetzt Grün statt Rot, damit du ihn vom Rivalen im Spiel unterscheiden kannst.'] },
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
  // Vor dem Launcher, nachgetragen aus den Anleitungen und Paketen von damals
  { version: '2.8.3', datum: '2026-12-26', titel: 'Fangregel und Pokémon-Bilder', punkte: [
    'Nuzlocke-Fangregel in Diamant und Perl: Nur das erste wilde Pokémon eines Ortes darfst du fangen, danach sind dort deine Bälle weg.',
    'Die Teamanzeige zeigt Bilder deiner Pokémon aus deiner ROM.',
    'Tote Pokémon werden auch beim Alleinspielen aus Team und Box gelöscht. Vorher entsteht eine Sicherung.',
    'Ist das ganze Team besiegt, ist der Lauf vorbei und du kannst nur neu anfangen.'] },
  { version: '2.8.2', datum: '2026-12-26', titel: 'Team wird besser erkannt', punkte: [
    'Die App findet dein Team in Diamant, Perl und Platin auch dann, wenn sie die Spielwelt noch nicht erkannt hat.',
    'Fehlt die Teamanzeige, steht dort jetzt der Grund.'] },
  { version: '2.8.1', datum: '2026-12-26', titel: 'Aus Modulbox wird Loop Emulator', punkte: [
    'Das Programm hat einen neuen Namen und ein eigenes Icon.',
    'Die Teamanzeige erscheint auch ohne Challenge und im Fenster.',
    'Bei Nuzlocke und Soul Link zählen Tode erst ab den ersten Pokébällen.'] },
  { version: '2.8.0', datum: '2026-12-26', titel: 'Kampfmenü als Overlay', punkte: [
    'Im Kampf bleibt die Kampfszene groß, Attacken und Beutel liegen darüber.',
    'Die Lebenspunkte ändern sich auch im Kampf, darunter steht die Erfahrung bis zum nächsten Level.',
    'Tempo und Turbo gelten beim Zusammenspielen für beide.',
    'Beim Randomizer wird jede Hälfte eines neuen gemeinsamen Spielstands eigen gemischt.',
    'Soul Link trägt Starter und Fänge selbst ein und verbindet sie.'] },
  { version: '2.7.0', datum: '2026-12-26', titel: 'Gemeinsame Story', punkte: [
    'Bei Story-Szenen wartet das Spiel auf deinen Freund, dann geht es nach 3 Sekunden für beide weiter.',
    'Der Host wählt einen Spielstand für euch beide, dein Freund bekommt seine Hälfte von selbst.',
    'In der Spielwelt seht ihr euch mit den echten Figuren aus eurer ROM.'] },
  { version: '2.6.0', datum: '2026-12-26', titel: 'Soul Link im Spiel', punkte: [
    'In der Team-Liste des Spiels steht an jedem Pokémon, mit wem es verbunden ist.',
    'Stirbt ein verbundenes Pokémon, wird es bei euch beiden gelöscht. Vorher entsteht eine Sicherung.'] },
  { version: '2.5.0', datum: '2026-12-26', titel: 'Lobby', punkte: [
    'Nach der Spielauswahl entscheidest du dich für „Alleine“ oder „Zusammen spielen“.',
    'In der Lobby siehst du den Code und wer da ist.',
    '„Zusammen spielen“ hat eigene Spielstände, getrennt von „Alleine“.'] },
  { version: '2.4.0', datum: '2026-12-26', titel: 'Musik, Namen und Bildschirmwechsel', punkte: [
    'Die Musik läuft bei höherem Tempo ohne Aussetzer und in normaler Tonhöhe.',
    'In den DS-Pokémon-Spielen tippst du Namen direkt auf der Tastatur.',
    'Bei der Namenseingabe kommt der untere Bildschirm immer nach vorne.'] },
  { version: '2.3.0', datum: '2026-12-26', titel: 'Zusammen spielen', punkte: [
    'Du kannst dich mit einem Freund über einen Code mit 8 Zeichen verbinden.',
    'Ihr seht euch gegenseitig mit Namen in der Spielwelt.',
    'Soul Link gleicht sich online ab.'] },
  { version: '2.2.0', datum: '2026-12-26', titel: 'Spielstände und Challenges', punkte: [
    'Jedes Spiel hat sechs Spielstände.',
    'Beim Erstellen wählst du eine Challenge, zum Beispiel Nuzlocke, Randomizer oder Soul Link, und passt die Regeln an.',
    'Jeder Randomizer-Spielstand bekommt seine eigene gemischte ROM, das Original bleibt.'] },
  { version: '2.1.0', datum: '2026-12-26', titel: 'Modulbox', punkte: [
    'Mit diesem Stand hat das Projekt hier angefangen: ROM ins Fenster ziehen und mit Tastatur oder Controller spielen.'] },
];
if (typeof module !== 'undefined') module.exports = { NEUES };
