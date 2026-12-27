# Loop Emulator

Ein Emulator für Windows mit Bibliothek, Challenges (Nuzlocke, Soul Link, Randomizer) und Online-Lobby für zwei. Dieses Repository liefert dem Launcher die Updates.

Spiele sind nicht enthalten und gehören auch nicht hierher.

- `neueste.json`: aktuelle Version mit Prüfsumme jeder Datei
- `programm/`: das Programm
- `launcher/`: der Launcher und die Werkzeuge zum Packen und Veröffentlichen

Enthalten sind [EmulatorJS](https://github.com/EmulatorJS/EmulatorJS) mit seinen Kernen und der [Universal Pokémon Randomizer FVX](https://github.com/upr-fvx/universal-pokemon-randomizer-fvx) (beide GPL-3.0) sowie OpenJDK (GPL-2.0 mit Classpath Exception). Hinweise und Lizenzen liegen in `programm/vendor` und `programm/randomizer`. Snes9x darf nur nicht-kommerziell genutzt werden.
