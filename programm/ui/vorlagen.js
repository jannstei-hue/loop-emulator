// Alle Einstellungen für einen neuen Spielstand und die Voreinstellungen. Ohne DOM, damit es testbar bleibt.
// Einträge mit Großbuchstaben am Anfang gehen an den Randomizer und heißen dort genauso.
(function (g) {
  const AN = [[true, 'An'], [false, 'Aus']], pro = (a, b, s) => { const l = []; for (let v = a; v <= b; v += s) l.push([v, (v > 0 && a < 0 ? '+' : '') + v + ' %']); return l; };
  const an = (k, t, u, std = false, x = {}) => ({ k, t, u, opt: AN, std, ...x }), w = (k, t, u, opt, std, x = {}) => ({ k, t, u, opt, std, ...x });
  const wild = { wenn: x => x.RandomizeWildPokemon }, trainer = { wenn: x => x.TrainersMod !== 'UNCHANGED' }, evo = { wenn: x => x.EvolutionsMod !== 'UNCHANGED' }, evoR = { wenn: x => x.EvolutionsMod === 'RANDOM' }, moves = { wenn: x => ['RANDOM_PREFER_SAME_TYPE', 'COMPLETELY_RANDOM'].includes(x.MovesetsMod) }, faeh = { wenn: x => x.AbilitiesMod === 'RANDOMIZE', ab: 3 }, tm = { wenn: x => x.TmsMod === 'RANDOM' };
  const KOMPAT = [['UNCHANGED', 'Unverändert'], ['RANDOM_PREFER_TYPE', 'Zufall, eher passender Typ'], ['COMPLETELY_RANDOM', 'Kompletter Zufall'], ['FULL', 'Jedes lernt alles']];
  const TOT = [['loeschen', 'Werden gelöscht'], ['box', 'Kommen in die Box'], ['hand', 'Lege ich selbst weg']];
  const GRUPPEN = {
    Challenge: [
      { h: 'Darauf achtet die App' },
      an('nuzlocke', 'Nuzlocke', 'Besiegte Pokémon gelten als tot. Bei allen DS-Editionen erkennt die App das selbst, sonst trägst du es ein.'),
      an('soullink', 'Soul Link', 'Ihr spielt zu zweit, zu dritt oder zu viert. Was ihr am selben Ort fangt, ist verbunden: Stirbt eins, sterben alle davon.'),
      w('totArt', 'Tote Pokémon', 'Nach dem Kampf, ganz von selbst. Vorher wird gesichert. Beim Löschen verschwindet auch das Item, das sie tragen, im Friedhof kannst du sie zurückholen.', TOT, 'loeschen', { wenn: x => x.nuzlocke || x.soullink }),
      an('abBaelle', 'Tode zählen erst ab den ersten Pokébällen', 'Vorher kannst du dein Team ja nicht ersetzen. Beim Soul Link gilt es, sobald jeder von euch welche hat.', true, { wenn: x => x.nuzlocke || x.soullink }),
      an('einFang', 'Ein Fang pro Ort', 'Bei Diamant und Perl mit Nuzlocke geht das von selbst: Nur das erste wilde Pokémon eines Ortes lässt sich fangen, danach hast du dort im Kampf keine Bälle. Sonst trägst du es in einer Liste ein.'),
      an('cap', 'Level-Limit bis zur nächsten Arena', 'In Diamant, Perl und Platin gibt es am Limit im Kampf keine EP mehr, bis du den nächsten Orden hast. In anderen Spielen warnt die App nur. Die Limits kannst du unten ändern.'),
      an('keineSlots', 'Speicherslots sperren', 'Kein Zurückladen, nur normal im Spiel speichern.'),
      an('keineCheats', 'Cheats sperren', ''), an('keinTurbo', 'Turbo sperren', ''),
      { h: 'Darauf achtest du selbst' },
      an('r_spitznamen', 'Spitznamen sind Pflicht', '', false, { regel: 'Jedes Pokémon bekommt einen Spitznamen' }),
      an('r_doppelt', 'Doppelte überspringen', 'Hast du die Art schon, darfst du auf das nächste Pokémon warten. Bei „Ein Fang pro Ort“ in Diamant und Perl achtet die App selbst darauf.', false, { regel: 'Doppelte Arten überspringen' }),
      an('r_folgen', 'Kampfstil „Folgen“', 'Kein freier Wechsel nach einem K.O.', false, { regel: 'Kampfstil „Folgen“' }),
      an('r_kampfitems', 'Keine Items im Kampf', '', false, { regel: 'Keine Items im Kampf' }),
      an('r_tragitems', 'Keine getragenen Items', '', false, { regel: 'Keine getragenen Items' }),
      an('r_center', 'Kein Pokémon-Center', '', false, { regel: 'Kein Pokémon-Center' }),
      an('r_starter', 'Starter nur bis zur ersten Arena', '', false, { regel: 'Starter nach der ersten Arena in die Box' }),
      an('r_ende', 'Ganzes Team besiegt = verloren', '', false, { regel: 'Ganzes Team besiegt: Lauf verloren' })],
    'Pokémon': [
      { h: 'Wilde Pokémon' },
      an('RandomizeWildPokemon', 'Wilde Pokémon mischen', ''),
      w('WildPokemonZoneMod', 'Wie gemischt wird', 'Pro Ort ist gut für Nuzlocke und Soul Link.', [['NONE', 'Möglichst viele Arten'], ['ENCOUNTER_SET', 'Pro Gebietsteil'], ['MAP', 'Pro Karte'], ['NAMED_LOCATION', 'Pro Ort'], ['GAME', 'Im ganzen Spiel gleich']], 'GAME', wild),
      an('SimilarStrengthEncounters', 'Ähnlich stark wie im Original', '', false, wild), an('CatchEmAllEncounters', 'Alle Arten sollen vorkommen', '', false, wild),
      w('WildPokemonTypeMod', 'Typen', '', [['NONE', 'Egal'], ['RANDOM_THEMES', 'Jeder Ort ein Typ'], ['KEEP_PRIMARY', 'Haupttyp bleibt']], 'NONE', wild),
      w('WildPokemonEvolutionMod', 'Entwicklungsstufe', '', [['NONE', 'Egal'], ['BASIC_ONLY', 'Nur Basis'], ['KEEP_STAGE', 'Wie im Original']], 'NONE', wild),
      an('BlockWildLegendaries', 'Keine legendären in der Wildnis', '', true, wild), an('UseTimeBasedEncounters', 'Tageszeit und Jahreszeit getrennt', '', false, { ...wild, ab: 2 }),
      w('WildLevelModifier', 'Level wilder Pokémon', '', pro(-50, 100, 10), 0), w('MinimumCatchRateLevel', 'Leichter fangen', 'Hebt die Fangrate schwerer Pokémon an.', [[0, 'Aus'], [1, 'Stufe 1'], [2, 'Stufe 2'], [3, 'Stufe 3'], [4, 'Stufe 4']], 0),
      an('RandomizeWildPokemonHeldItems', 'Getragene Items mischen', '', false, { ab: 2 }),
      { h: 'Starter und feste Begegnungen' },
      w('StartersMod', 'Starter', '', [['UNCHANGED', 'Original'], ['RANDOM_WITH_TWO_EVOLUTIONS', 'Zufall mit 2 Entwicklungen'], ['RANDOM_BASIC', 'Zufall, nur Basis'], ['COMPLETELY_RANDOM', 'Kompletter Zufall']], 'UNCHANGED'),
      w('StartersTypeMod', 'Starter-Typen', '', [['NONE', 'Egal'], ['FIRE_WATER_GRASS', 'Feuer, Wasser, Pflanze'], ['TRIANGLE', 'Typen-Dreieck'], ['UNIQUE', 'Alle verschieden']], 'NONE', { wenn: x => x.StartersMod !== 'UNCHANGED' }), an('StartersNoLegendaries', 'Keine legendären Starter', '', true, { wenn: x => x.StartersMod !== 'UNCHANGED' }),
      w('StaticPokemonMod', 'Legendäre und Geschenke', '', [['UNCHANGED', 'Original'], ['RANDOM_MATCHING', 'Legendär gegen legendär'], ['SIMILAR_STRENGTH', 'Ähnlich stark'], ['COMPLETELY_RANDOM', 'Kompletter Zufall']], 'UNCHANGED'),
      w('StaticLevelModifier', 'Level der festen Begegnungen', '', pro(-50, 100, 10), 0),
      w('InGameTradesMod', 'Tausch mit Spielfiguren', '', [['UNCHANGED', 'Original'], ['RANDOMIZE_GIVEN', 'Du bekommst Zufall'], ['RANDOMIZE_GIVEN_AND_REQUESTED', 'Beides Zufall']], 'UNCHANGED'),
      { h: 'Welche Generationen vorkommen' }, ...[1, 2, 3, 4, 5].map(n => an('gen' + n, 'Generation ' + n, '', true, { ab: Math.max(2, n) }))],
    Werte: [
      { h: 'Werte und Typen' },
      w('BaseStatisticsMod', 'Statuswerte', 'Zufall verteilt die gleiche Summe neu.', [['UNCHANGED', 'Original'], ['SHUFFLE', 'Vertauscht'], ['RANDOM', 'Zufall']], 'UNCHANGED'), an('BaseStatsFollowEvolutions', 'Entwicklungen passen dazu', '', true, { wenn: x => x.BaseStatisticsMod !== 'UNCHANGED' }),
      w('SpeciesTypesMod', 'Typen der Pokémon', '', [['UNCHANGED', 'Original'], ['RANDOM_FOLLOW_EVOLUTIONS', 'Zufall, Entwicklung passt'], ['COMPLETELY_RANDOM', 'Kompletter Zufall']], 'UNCHANGED'),
      w('TypeEffectivenessMod', 'Stärken und Schwächen', 'Ändert, welcher Typ gegen welchen gut ist.', [['UNCHANGED', 'Original'], ['RANDOM', 'Zufall'], ['RANDOM_BALANCED', 'Zufall, ausgeglichen'], ['KEEP_IDENTITIES', 'Typen vertauscht'], ['INVERSE', 'Umgekehrt']], 'UNCHANGED'),
      w('PokemonPalettesMod', 'Farben der Pokémon', '', [['UNCHANGED', 'Original'], ['RANDOM', 'Zufall']], 'UNCHANGED'), an('StandardizeEXPCurves', 'Alle leveln gleich schnell', 'Legendäre bleiben langsam.'),
      w('UpdateBaseStatsToGeneration', 'Statuswerte modernisieren', '', [[0, 'Aus'], [6, 'Wie Gen 6'], [7, 'Wie Gen 7'], [8, 'Wie Gen 8'], [9, 'Wie Gen 9']], 0),
      { h: 'Fähigkeiten' },
      w('AbilitiesMod', 'Fähigkeiten', '', [['UNCHANGED', 'Original'], ['RANDOMIZE', 'Zufall']], 'UNCHANGED', { ab: 3 }), an('AbilitiesFollowEvolutions', 'Entwicklungen behalten sie', '', true, faeh), an('AllowWonderGuard', 'Wunderwache erlaubt', 'Kann sehr stark sein.', false, faeh), an('BanTrappingAbilities', 'Fallen-Fähigkeiten verbieten', '', true, faeh), an('BanNegativeAbilities', 'Schädliche verbieten', '', true, faeh), an('BanBadAbilities', 'Nutzlose verbieten', '', false, faeh),
      { h: 'Entwicklungen' },
      w('EvolutionsMod', 'Entwicklungen', '', [['UNCHANGED', 'Original'], ['RANDOM', 'Zufall'], ['RANDOM_EVERY_LEVEL', 'Bei jedem Level']], 'UNCHANGED'), an('EvosSimilarStrength', 'Ähnlich stark', '', true, evoR), an('EvosSameTyping', 'Typ bleibt erhalten', '', false, evo), an('EvosMaxThreeStages', 'Höchstens drei Stufen', '', true, evoR), an('EvosForceChange', 'Nie die Original-Entwicklung', '', false, evo),
      an('ChangeImpossibleEvolutions', 'Tausch-Entwicklungen ohne Tausch', 'Sonst kannst du manche Pokémon allein nicht entwickeln.'), w('MakeEvolutionsEasierLvl', 'Früher entwickeln', 'Bis zu diesem Level ist die letzte Stufe erreicht.', [[0, 'Aus'], [30, 'Bis Level 30'], [35, 'Bis Level 35'], [40, 'Bis Level 40'], [45, 'Bis Level 45'], [50, 'Bis Level 50']], 0), an('RemoveTimeBasedEvolutions', 'Entwicklungen ohne Tageszeit', '', false, { ab: 2 })],
    Attacken: [
      { h: 'Was Pokémon lernen' },
      w('MovesetsMod', 'Erlernte Attacken', '', [['UNCHANGED', 'Original'], ['RANDOM_PREFER_SAME_TYPE', 'Zufall, eher passender Typ'], ['COMPLETELY_RANDOM', 'Kompletter Zufall'], ['METRONOME_ONLY', 'Nur Metronom']], 'UNCHANGED'),
      w('GuaranteedMoveCount', 'Attacken ab Level 1', '', [[0, 'Original'], [2, 'Mindestens 2'], [3, 'Mindestens 3'], [4, 'Immer 4']], 0, moves), an('ReorderDamagingMoves', 'Starke Attacken später', '', true, moves), w('MovesetsGoodDamagingPercent', 'Anteil guter Angriffe', '', pro(0, 100, 10), 0, moves), an('BlockBrokenMovesetMoves', 'Spielzerstörende Attacken verbieten', '', true, moves),
      { h: 'Die Attacken selbst' },
      an('RandomizeMovePowers', 'Stärke mischen', ''), an('RandomizeMoveAccuracies', 'Genauigkeit mischen', ''), an('RandomizeMovePPs', 'AP mischen', ''), an('RandomizeMoveTypes', 'Typ mischen', ''), an('RandomizeMoveCategory', 'Physisch und speziell mischen', '', false, { ab: 4 }), w('UpdateMovesToGeneration', 'Attacken modernisieren', '', [[0, 'Aus'], [6, 'Wie Gen 6'], [7, 'Wie Gen 7'], [8, 'Wie Gen 8'], [9, 'Wie Gen 9']], 0),
      { h: 'TMs, VMs und Lehrer' },
      w('TmsMod', 'TM-Inhalte', '', [['UNCHANGED', 'Original'], ['RANDOM', 'Zufall']], 'UNCHANGED'), an('KeepFieldMoveTMs', 'Nützliche TMs behalten', 'Zum Beispiel Schaufler.', true, tm), w('TmsGoodDamagingPercent', 'Anteil guter Angriffe', '', pro(0, 100, 10), 0, tm), an('BlockBrokenTMMoves', 'Spielzerstörende Attacken verbieten', '', true, tm), w('TmsHmsCompatibilityMod', 'Wer TMs lernt', '', KOMPAT, 'UNCHANGED'), an('FullHMCompat', 'Jedes Pokémon lernt VMs', 'Praktisch, damit du nie festhängst.'),
      w('MoveTutorMovesMod', 'Attacken-Lehrer', '', [['UNCHANGED', 'Original'], ['RANDOM', 'Zufall']], 'UNCHANGED', { ab: 2 }), w('MoveTutorsCompatibilityMod', 'Wer beim Lehrer lernt', '', KOMPAT, 'UNCHANGED', { ab: 2 })],
    Trainer: [
      { h: 'Gegnerische Teams' },
      w('TrainersMod', 'Pokémon der Trainer', '', [['UNCHANGED', 'Original'], ['RANDOM', 'Zufall'], ['DISTRIBUTED', 'Zufall, gleichmäßig'], ['TYPE_THEMED', 'Jeder Trainer ein Typ'], ['TYPE_THEMED_ELITE4_GYMS', 'Nur Arenen und Top Vier ein Typ'], ['KEEP_THEMED', 'Typ der Arenen bleibt'], ['KEEP_THEME_OR_PRIMARY', 'Typen bleiben erhalten']], 'UNCHANGED'),
      an('TrainersUsePokemonOfSimilarStrength', 'Ähnlich stark wie im Original', '', false, trainer), an('RivalCarriesStarterThroughout', 'Rivale behält seinen Starter', '', false, trainer), an('TrainersAvoidDuplicates', 'Keine doppelten im Team', '', false, trainer), an('TrainersBlockLegendaries', 'Keine legendären', '', true, trainer), an('TrainersBlockEarlyWonderGuard', 'Wunderwache erst später', '', true, { ...trainer, ab: 3 }), an('TrainersEvolveTheirPokemon', 'Pokémon sind voll entwickelt', 'So weit, wie es ihr Level erlaubt.'),
      { h: 'Schwierigkeit' },
      w('TrainersLevelModifier', 'Level der Trainer', '', pro(-50, 100, 10), 0),
      ...[['AdditionalBossTrainerPokemon', 'Mehr Pokémon bei Arenaleitern'], ['AdditionalImportantTrainerPokemon', 'Mehr Pokémon beim Rivalen'], ['AdditionalRegularTrainerPokemon', 'Mehr Pokémon bei normalen Trainern']].map(([k, t]) => w(k, t, '', [0, 1, 2, 3, 4, 5].map(n => [n, n ? '+' + n : 'Aus']), 0, { ab: 3 })),
      an('BetterBossTrainerMovesets', 'Arenaleiter haben gute Attacken', '', false, { ab: 3 }), an('BetterImportantTrainerMovesets', 'Rivale hat gute Attacken', '', false, { ab: 3 }), an('BetterRegularTrainerMovesets', 'Normale Trainer haben gute Attacken', '', false, { ab: 3 }), an('RandomizeHeldItemsForBossTrainerPokemon', 'Arenaleiter tragen Items', '', false, { ab: 3 }), an('RandomizeHeldItemsForImportantTrainerPokemon', 'Rivale trägt Items', '', false, { ab: 3 })],
    Welt: [
      { h: 'Items' },
      w('FieldItemsMod', 'Gefundene Items', '', [['UNCHANGED', 'Original'], ['SHUFFLE', 'Vertauscht'], ['RANDOM', 'Zufall'], ['RANDOM_EVEN', 'Zufall, gleichmäßig']], 'UNCHANGED'), an('BanBadRandomFieldItems', 'Keine nutzlosen Funde', '', true, { wenn: x => /^RANDOM/.test(x.FieldItemsMod) }),
      w('ShopItemsMod', 'Besondere Läden', '', [['UNCHANGED', 'Original'], ['SHUFFLE', 'Vertauscht'], ['RANDOM', 'Zufall']], 'UNCHANGED', { ab: 2 }), an('GuaranteeEvolutionItems', 'Entwicklungs-Items sicher kaufbar', '', true, { wenn: x => x.ShopItemsMod === 'RANDOM', ab: 2 }), an('BalanceShopPrices', 'Faire Preise', '', false, { ab: 2 }), an('AddCheapRareCandiesToShops', 'Billige Sonderbonbons in Läden', 'Spart Training, gut mit Level-Limit.', false, { ab: 2 }), w('PickupItemsMod', 'Items durch Mitnahme', '', [['UNCHANGED', 'Original'], ['RANDOM', 'Zufall']], 'UNCHANGED', { ab: 3 }),
      { h: 'Komfort' },
      an('T_FASTEST_TEXT', 'Schnellster Text', ''), an('T_RUN_WITHOUT_RUNNING_SHOES', 'Rennen von Anfang an', '', false, { ab: 3 }), an('T_RUNNING_SHOES_INDOORS', 'Rennen in Gebäuden', '', false, { ab: 3, bis: 3 }), an('T_NATIONAL_DEX_AT_START', 'Nationaler Pokédex von Anfang an', '', false, { ab: 3 }), an('T_REUSABLE_TMS', 'TMs unendlich oft nutzbar', '', false, { bis: 4 }), an('T_FORGETTABLE_HMS', 'VMs können vergessen werden', 'Vorsicht: Ohne VM kannst du irgendwo festhängen.'), an('T_FAST_EGG_HATCHING', 'Eier schlüpfen schnell', '', false, { ab: 2 }), an('T_FASTER_HP_AND_EXP_BARS', 'Schnellere KP-Balken', '', false, { ab: 4, bis: 4 }), an('T_DISABLE_LOW_HP_MUSIC', 'Kein Alarmton bei wenig KP', '', false, { ab: 5, bis: 5 }),
      { h: 'Regeln im Spiel' },
      an('T_NO_EV_YIELDS', 'Keine FP durch Kämpfe', '', false, { ab: 3 }), an('T_FORCE_CHALLENGE_MODE', 'Herausforderungs-Modus', 'Nur Schwarz 2 und Weiß 2.', false, { ab: 5, bis: 5 }), an('T_BAN_LUCKY_EGG', 'Kein Glücks-Ei als Zufallsitem', '', false, { ab: 2 }), an('T_NO_FREE_LUCKY_EGG', 'Kein geschenktes Glücks-Ei', '', false, { ab: 5, bis: 5 }), an('T_BW_EXP_PATCH', 'Erfahrung wie in Schwarz/Weiß', 'Starke Gegner geben mehr, schwache weniger.', false, { bis: 2 }), an('T_FAST_DISTORTION_WORLD', 'Zerrwelt überspringen', 'Nur Platin.', false, { ab: 4, bis: 4 })]
  };
  const ALLE = Object.values(GRUPPEN).flat().filter(o => o.k), NACH = Object.fromEntries(ALLE.map(o => [o.k, o])), istRand = k => /^([A-Z]|gen\d)/.test(k), RAND = ALLE.filter(o => istRand(o.k));
  const R = { RandomizeWildPokemon: true, WildPokemonZoneMod: 'NAMED_LOCATION', StartersMod: 'RANDOM_WITH_TWO_EVOLUTIONS', StaticPokemonMod: 'RANDOM_MATCHING', InGameTradesMod: 'RANDOMIZE_GIVEN', TrainersMod: 'RANDOM', TrainersUsePokemonOfSimilarStrength: true, RivalCarriesStarterThroughout: true, FieldItemsMod: 'RANDOM', ChangeImpossibleEvolutions: true, T_FASTEST_TEXT: true };
  const N = { nuzlocke: true, einFang: true, cap: true, keineSlots: true, keineCheats: true, r_spitznamen: true, r_doppelt: true, r_ende: true }, S = { soullink: true, einFang: true, keineCheats: true }, NR = { ...R, SimilarStrengthEncounters: true, TrainersAvoidDuplicates: true };
  const VORLAGEN = [
    { id: 'normal', name: 'Normal', text: 'Das Spiel, wie es ist.', werte: {} },
    { id: 'nuzlocke', name: 'Nuzlocke', text: 'Besiegt heißt tot, ein Fang pro Ort, Level-Limit.', werte: N },
    { id: 'randomizer', name: 'Randomizer', text: 'Pokémon, Trainer und Items sind gemischt.', werte: R },
    { id: 'nuzrand', name: 'Nuzlocke Randomizer', text: 'Nuzlocke in einer gemischten Welt.', werte: { ...NR, ...N } },
    { id: 'soullink', name: 'Soul Link', text: 'Zu zweit bis zu viert. Eure Fänge sind verbunden.', werte: S },
    { id: 'soulrand', name: 'Soul Link Randomizer', text: 'Soul Link in einer gemischten Welt.', werte: { ...R, ...S } },
    { id: 'nuzsoulrand', name: 'Nuzlocke Randomizer Soul Link', text: 'Alles zusammen, für Profis.', werte: { ...NR, ...N, ...S } },
    { id: 'eigen', name: 'Selbst gebaut', text: 'Alles aus, du schaltest an, was du willst.', werte: {} }];
  const STD = () => Object.fromEntries(ALLE.map(o => [o.k, o.std])), werteVon = v => ({ ...STD(), ...v.werte });
  const passt = (o, gen) => !istRand(o.k) || !!gen && gen >= (o.ab || 1) && gen <= (o.bis || 5), sichtbar = (o, x, gen) => passt(o, gen) && (!o.wenn || o.wenn(x)), text = (o, v) => (o.opt.find(e => e[0] === v) || ['', String(v)])[1];
  // Nur was in diesem Spiel wirkt, zählt als Abweichung
  const abweichungen = (x, basis, gen) => ALLE.filter(o => x[o.k] !== basis[o.k] && (sichtbar(o, x, gen) || sichtbar(o, basis, gen))).map(o => ({ o, jetzt: text(o, x[o.k]), vorher: text(o, basis[o.k]) }));
  const brauchtSchalter = { WildLevelModifier: 'WildLevelsModified', StaticLevelModifier: 'StaticLevelModified', TrainersLevelModifier: 'TrainersLevelModified', MinimumCatchRateLevel: 'UseMinimumCatchRate', MakeEvolutionsEasierLvl: 'MakeEvolutionsEasier', MovesetsGoodDamagingPercent: 'MovesetsForceGoodDamaging', TmsGoodDamagingPercent: 'TmsForceGoodDamaging', GuaranteedMoveCount: 'StartWithGuaranteedMoves', UpdateBaseStatsToGeneration: 'UpdateBaseStats', UpdateMovesToGeneration: 'UpdateMoves' };
  // Auftrag für den Randomizer, oder null wenn am Spiel nichts geändert wird
  function auftrag(x, gen) {
    if (!gen) return null; const a = {}, tweaks = []; let etwas = false; const nutz = RAND.filter(o => sichtbar(o, x, gen));
    for (const o of nutz) { const v = x[o.k]; if (/^gen\d/.test(o.k)) continue; if (o.k.startsWith('T_')) { if (v) { tweaks.push(o.k.slice(2)); etwas = true; } continue; }
      if (brauchtSchalter[o.k]) { a[brauchtSchalter[o.k]] = !!v; if (v) { a[o.k] = v; etwas = true; } continue; } a[o.k] = v; if (!o.wenn && v !== o.std) etwas = true; }
    for (const k of ['BlockWildLegendaries', 'TrainersBlockLegendaries', 'TrainersBlockEarlyWonderGuard', 'AllowWonderGuard']) if (!(k in a)) a[k] = NACH[k].std;
    if (!etwas) return null; const g = nutz.filter(o => /^gen\d/.test(o.k)); if (g.some(o => !x[o.k])) { const l = g.filter(o => x[o.k]).map(o => o.k.slice(3)); if (!l.length) throw new Error('Mindestens eine Generation muss an sein.'); a.Generationen = l.join(','); }
    if (a.MovesetsGoodDamagingPercent === undefined) a.MovesetsForceGoodDamaging = false; if (a.RandomizeWildPokemonHeldItems) a.BanBadRandomWildPokemonHeldItems = true; if (a.ShopItemsMod === 'RANDOM') a.BanBadRandomShopItems = true; if (a.PickupItemsMod === 'RANDOM') a.BanBadRandomPickupItems = true; if (a.TmsHmsCompatibilityMod?.startsWith('RANDOM') || a.TmsHmsCompatibilityMod === 'COMPLETELY_RANDOM') a.TmsFollowEvolutions = true; if (a.PokemonPalettesMod === 'RANDOM') a.PokemonPalettesFollowEvolutions = true;
    a.tweak = tweaks.join(','); return a;
  }
  // Regeln für die App
  function challenge(x, caps, eigene = []) { const c = { nuzlocke: !!x.nuzlocke, soullink: !!x.soullink, totArt: x.totArt || 'loeschen', abBaelle: x.abBaelle !== false, einFang: !!x.einFang, cap: !!x.cap, keineSlots: !!x.keineSlots, keineCheats: !!x.keineCheats, keinTurbo: !!x.keinTurbo, caps, orden: 0, regeln: [...ALLE.filter(o => o.regel && x[o.k]).map(o => o.regel), ...eigene], tote: [], faenge: [], zeit: 0 };
    c.aktiv = c.nuzlocke || c.soullink || c.einFang || c.cap || c.keineSlots || c.keineCheats || c.keinTurbo || !!c.regeln.length; return c; }
  g.Vorlagen = { TOT, GRUPPEN, ALLE, NACH, VORLAGEN, werteVon, sichtbar, passt, text, abweichungen, auftrag, challenge, istRand };
})(typeof window === 'undefined' ? module.exports : window);
