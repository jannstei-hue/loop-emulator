// Alles, was vom einzelnen Pokémon-Spiel abhängt. Ein neues Spiel bekommt hier einen Eintrag, der Rest der App fragt nur dieses Profil ab.
// kopf: passt auf den Spielcode (DS, GBA) oder den Titel (Game Boy) in der ROM. team: Verfahren in team.js, das Team und besiegte Pokémon erkennt. namen: Verfahren in namen.js zum Tippen von Namen.
// caps: höchstes Level des Gegners in den Arenen 1 bis 8, danach der Champ.
(function (g) {
  const A = (...l) => l.map((level, i) => [i < 8 ? 'Arena ' + (i + 1) : 'Champ', level]);
  const SW = [['Orion City', 14], ['Septerna City', 20], ['Stratos City', 23], ['Rayono City', 27], ['Marea City', 31], ['Panaero City', 35], ['Nevaio City', 39], ['Twindrake City', 43], ['Top Vier', 50], ['N und G-Cis', 54]];
  const PROFILE = [
    { id: 'rotblau', name: 'Rot und Blau', sys: 'gb', kopf: /^POKEMON (RED|BLU|GRE)/, gen: 1, caps: A(14, 21, 24, 29, 43, 43, 47, 50, 65) },
    { id: 'gelb', name: 'Gelb', sys: 'gb', kopf: /^POKEMON YEL/, gen: 1, caps: A(12, 21, 28, 32, 50, 50, 54, 55, 65) },
    { id: 'goldsilber', name: 'Gold und Silber', sys: 'gb', kopf: /^POKEMON_(GLD|SLV)/, gen: 2, caps: A(9, 16, 20, 25, 30, 35, 31, 40, 50) },
    { id: 'kristall', name: 'Kristall', sys: 'gb', kopf: /^PM_CRYSTAL/, gen: 2, caps: A(9, 16, 20, 25, 30, 35, 31, 40, 50) },
    { id: 'rubinsaphir', name: 'Rubin und Saphir', sys: 'gba', kopf: /^AX[VP]/, gen: 3, caps: A(15, 18, 23, 28, 31, 33, 42, 43, 58) },
    { id: 'smaragd', name: 'Smaragd', sys: 'gba', kopf: /^BPE/, gen: 3, caps: A(15, 19, 24, 29, 31, 33, 42, 46, 58) },
    { id: 'feuerblatt', name: 'Feuerrot und Blattgrün', sys: 'gba', kopf: /^BP[RG]/, gen: 3, caps: A(14, 21, 24, 29, 43, 43, 47, 50, 63) },
    { id: 'diamantperl', name: 'Diamant und Perl', sys: 'nds', kopf: /^A[DP]A/, gen: 4, caps: A(14, 22, 30, 30, 36, 39, 42, 49, 66), team: 'gen4', namen: 'gen4' },
    { id: 'platin', name: 'Platin', sys: 'nds', kopf: /^CPU/, gen: 4, caps: A(14, 22, 26, 32, 37, 41, 44, 50, 62), team: 'gen4', namen: 'gen4' },
    { id: 'hgss', name: 'HeartGold und SoulSilver', sys: 'nds', kopf: /^IP[KG]/, gen: 4, caps: A(13, 17, 19, 25, 31, 35, 34, 41, 50), team: 'gen4', namen: 'gen4' },
    { id: 'schwarzweiss', name: 'Schwarz und Weiß', sys: 'nds', kopf: /^IR[AB]/, gen: 5, caps: SW, team: 'gen5', namen: 'gen5' },
    { id: 'schwarzweiss2', name: 'Schwarz 2 und Weiß 2', sys: 'nds', kopf: /^IR[DE]/, gen: 5, caps: A(13, 18, 24, 30, 33, 39, 48, 51, 59), team: 'gen5', namen: 'gen5' }];
  const STELLE = { nds: [0x0C, 0x10], gba: [0xAC, 0xB0], gb: [0x134, 0x143] };
  // buf: mindestens die ersten 0x200 Bytes der ROM
  function ausKopf(buf, sys) { const s = STELLE[sys]; if (!s) return ''; const t = String.fromCharCode(...buf.subarray(s[0], s[1])); return PROFILE.find(p => p.sys === sys && p.kopf.test(t))?.id || ''; }
  const von = spiel => PROFILE.find(p => p.id === spiel.profil) || null;
  const caps = spiel => (von(spiel)?.caps || A(14, 20, 25, 30, 35, 40, 45, 50)).map(([name, level]) => ({ name, level }));
  g.Profile = { PROFILE, ausKopf, von, caps };
})(typeof window === 'undefined' ? module.exports : window);
