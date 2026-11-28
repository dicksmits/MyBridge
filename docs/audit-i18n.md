# i18n Audit (NL / EN / FR)

## 1. Gevonden vertaalbestanden
- `src/i18n/bridgeFormat.ts`: nl=3, en=3, fr=3
- `src/i18n/index.ts`: nl=1, en=1, fr=1
- `src/i18n/locales/en.ts`: nl=0, en=0, fr=0
- `src/i18n/locales/fr.ts`: nl=0, en=0, fr=0
- `src/i18n/locales/nl.ts`: nl=0, en=0, fr=0

## 2. UI-componenten met hardcoded teksten (15 bestanden)

### `src/App.tsx` (1 plekken)
- Regel 198: `MyBridge`

### `src/ui/BoardTable.tsx` (2 plekken)
- Regel 384: `= 1 && contractLevel`
- Regel 474: `(prev`

### `src/ui/TournamentView.tsx` (2 plekken)
- Regel 665: `PBN`
- Regel 690: `PBN`

### `src/ui/components/AppShell.tsx` (1 plekken)
- Regel 159: `Mobile navigation`

### `src/ui/components/BiddingInspector.tsx` (13 plekken)
- Regel 503: `HCP`
- Regel 509: `ZAR`
- Regel 679: `hcp`
- Regel 685: `zarPoints`
- Regel 691: `distribution`
- Regel 697: `playTricks`
- Regel 703: `hasStopperInOpponentSuit`
- Regel 709: `triggeringRuleId`
- Regel 741: `hcp (High Card Points)`
- Regel 753: `distribution [♠, ♥, ♦, ♣]`
- Regel 759: `longestSuitLength`
- Regel 771: `hasStopperInOpponentSuit`
- Regel 778: `triggeringRuleId`

### `src/ui/components/BiddingTracePanel.tsx` (1 plekken)
- Regel 121: `DEV`

### `src/ui/components/CardPlayInspector.tsx` (6 plekken)
- Regel 190: `= 0 && currentGlobalIndex`
- Regel 591: `traceId`
- Regel 595: `matchedRuleId`
- Regel 599: `decisionSource`
- Regel 603: `activeSignalSystem`
- Regel 607: `signalMeaning`

### `src/ui/components/GameTable.tsx` (1 plekken)
- Regel 2295: `0 && huidigeSlag.length`

### `src/ui/components/HandComposer.tsx` (6 plekken)
- Regel 1102: `0`
- Regel 1119: `37`
- Regel 1158: `Min:`
- Regel 1171: `0`
- Regel 1175: `Max:`
- Regel 1188: `13`

### `src/ui/components/PbnModal.tsx` (1 plekken)
- Regel 564: `.pbn`, `.lin`, `.dlm`, `.rrs`

### `src/ui/components/PlayTable.tsx` (4 plekken)
- Regel 1037: `0 && huidigeSlag.length`
- Regel 1596: `0 && bovenWaaier.overlapMarginLeftPx`
- Regel 1642: `0 && bovenWaaier.overlapMarginLeftPx`
- Regel 2194: `0 && onderWaaier.overlapMarginLeftPx`

### `src/ui/components/PlayerPreferencesModal.tsx` (3 plekken)
- Regel 520: `🇳🇱 Nederlands`
- Regel 536: `🇬🇧 English`
- Regel 552: `🇫🇷 Français`

### `src/ui/components/TournamentTraining.tsx` (6 plekken)
- Regel 527: `0 && standing.playedBoardsCount`
- Regel 1316: `0 ? 'text-emerald-400 font-bold' : teamsStanding.saldoImps`
- Regel 1660: `.pbn`
- Regel 1677: `.json`
- Regel 1695: `.rrs`
- Regel 2941: `0 ? 'text-emerald-700 dark:text-emerald-400' : comp.puntenVerschil`

### `src/ui/components/convention/ConventieJsonEditor.tsx` (9 plekken)
- Regel 508: `11-15, 11-16`
- Regel 722: `Min`
- Regel 729: `Max`
- Regel 741: `Min`
- Regel 748: `Max`
- Regel 760: `Min`
- Regel 767: `Max`
- Regel 779: `Min`
- Regel 786: `Max`

### `src/ui/components/convention/SysteemkaartPdfView.tsx` (3 plekken)
- Regel 512: `NL:`
- Regel 517: `EN:`
- Regel 522: `FR:`


## 3. Locale-sleutelvergelijking (`nl.ts` vs `en.ts` vs `fr.ts`)
- Aantal sleutels: `nl=1224`, `en=1224`, `fr=1224`
- Ontbreekt in `en.ts` (0): geen
- Ontbreekt in `fr.ts` (0): geen
- Extra in `en.ts` (0): geen
- Extra in `fr.ts` (0): geen

## 4. Logic/Service `.ts`-bestanden met hardcoded NL-teksten (46 bestanden)

### `src/engine/ai/playPipeline.ts` (2 plekken)
- Regel 2277: `Uitkomst slechte kleur`
- Regel 2338: `Uitkomst veilige 3-kaart`

### `src/engine/biddingAnalysis.ts` (4 plekken)
- Regel 232: `Competitief Bieden`
- Regel 241: `Competitief Bieden`
- Regel 249: `Competitief Bieden`
- Regel 509: `Noord`, `Oost`, `Zuid`, `West`

### `src/engine/biddingBenchmark.ts` (1 plekken)
- Regel 134: `Ongeldig benchmark-bestand: hoofdstructuur moet een JSON-array zijn.`

### `src/engine/biddingEngine.ts` (5 plekken)
- Regel 1084: `Noord`
- Regel 1085: `Oost`
- Regel 1086: `Zuid`
- Regel 1087: `West`
- Regel 1239: `Noord`

### `src/engine/biddingValidator.ts` (10 plekken)
- Regel 113: `: Ongeldig hcp-bereik (min > max: min ${conditie.hcp.min} > max ${conditie.hcp.max}).`
- Regel 122: `: Ongeldig totaalPunten-bereik (min > max: min ${conditie.totaalPunten.min} > max ${conditie.totaalPunten.max}).`
- Regel 131: `: Ongeldig zarPunten-bereik (min > max: min ${conditie.zarPunten.min} > max ${conditie.zarPunten.max}).`
- Regel 140: `: Ongeldig aantalAzen-bereik (min > max: min ${conditie.aantalAzen.min} > max ${conditie.aantalAzen.max}).`
- Regel 149: `: Ongeldig aantalHeren-bereik (min > max: min ${conditie.aantalHeren.min} > max ${conditie.aantalHeren.max}).`
- Regel 158: `: Ongeldig keycards-bereik (min > max: min ${conditie.keycards.min} > max ${conditie.keycards.max}).`
- Regel 167: `: Ongeldig speelslagen-bereik (min > max: min ${conditie.speelslagen.min} > max ${conditie.speelslagen.max}).`
- Regel 176: `: Ongeldig verliezers-bereik (min > max: min ${conditie.verliezers.min} > max ${conditie.verliezers.max}).`
- Regel 186: `: Ongeldig kleurLengte-bereik voor ${kleur} (min > max: min ${bereik.min} > max ${bereik.max}).`
- Regel 197: `: Ongeldig regulier expressie patroon in biedverloopPatroon: `

### `src/engine/bridge/biddingRuleCatalog.ts` (4 plekken)
- Regel 180: `NBB Biedermeijer Blauw 1 — Reverse Bieden Verdelings- en Krachtvereiste`
- Regel 330: `Bieden van de vierde ongeboden kleur als forcing bod wanneer de antwoorder nog geen sluitend contract kan bepalen.`
- Regel 1025: `Competitief Bieden`
- Regel 1094: `Competitief Bieden`

### `src/engine/bridge/claimEngine.ts` (1 plekken)
- Regel 557: `Concessie geaccepteerd (Law 69): Speler ${claimendeSpeler.toUpperCase()} staat alle resterende ${R} slagen af aan de tegenpartij.`

### `src/engine/bridge/tracing.ts` (9 plekken)
- Regel 106: `West`
- Regel 107: `West`
- Regel 189: `West`
- Regel 193: `West`
- Regel 467: `Zuid`
- Regel 793: `NBB Biedermeijer Blauw 1 — Reverse Bieden (5-4 tweekleurenspel, 12+ HCP)`
- Regel 806: `NBB Biedermeijer Blauw 1 — Reverse Bieden Verdelings- en Krachtvereiste`
- Regel 970: `[Biedmotor Trace] Speler: ${trace.seat} | Systeem: ${trace.systeemNaam ?? trace.systeemId ?? `
- Regel 971: `Gever: ${trace.dealer ?? `

### `src/engine/butlerScoring.ts` (2 plekken)
- Regel 198: `Noord-Zuid`
- Regel 200: `Oost-West`

### `src/engine/composer/handComposerEngine.ts` (1 plekken)
- Regel 251: `Speler ${player} heeft reeds 13 gefixeerde kaarten.`

### `src/engine/composer/pbnWorkshop.ts` (3 plekken)
- Regel 106: `Handwerkplaats Spel`
- Regel 131: `Handwerkplaats Spel`
- Regel 312: `Handwerkplaats Spel`

### `src/engine/ddsCardEvaluation.ts` (6 plekken)
- Regel 60: `Noord`, `Oost`, `Zuid`, `West`
- Regel 92: `Noord`, `Oost`, `Zuid`, `West`
- Regel 93: `Noord`
- Regel 94: `Zuid`
- Regel 95: `Oost`
- Regel 96: `West`

### `src/engine/ddsOptimalContract.ts` (12 plekken)
- Regel 18: `Noord-Zuid`, `Oost-West`
- Regel 19: `Noord`, `Oost`, `Zuid`, `West`
- Regel 41: `Noord`
- Regel 42: `Zuid`
- Regel 43: `Oost`
- Regel 44: `West`
- Regel 57: `4♥ door Noord`
- Regel 64: `4♥ door Noord (10 slagen, +620)`
- Regel 180: `Noord-Zuid`
- Regel 291: `Noord-Zuid`
- Regel 292: `Oost-West`
- Regel 333: `Noord-Zuid`, `Oost-West`

### `src/engine/dealer.ts` (3 plekken)
- Regel 58: `Ongeldig boardnummer: ${boardNumber}. Moet groter zijn dan 0.`
- Regel 70: `Ongeldig boardnummer: ${boardNumber}. Moet groter zijn dan 0.`
- Regel 81: `Ongeldig boardnummer: ${boardNumber}. Moet groter zijn dan 0.`

### `src/engine/dlm.ts` (1 plekken)
- Regel 214: `Duplimate DLM Toernooi`

### `src/engine/double-dummy.ts` (4 plekken)
- Regel 590: `Ongeldig PBN deal formaat (mist dubbelepunt): `
- Regel 602: `Ongeldig PBN deal formaat (verwacht 4 handen, vond ${handStrings.length}): `
- Regel 688: `Ongeldig kaartobject aangetroffen in hand van ${dir}`
- Regel 2890: `[DDS] Fout tijdens aanroep van WebAssembly DDS module; activering van TypeScript-fallback:`

### `src/engine/howell-movements.ts` (1 plekken)
- Regel 114: `Ongeldig aantal tafels: ${aantalTafels}. Alleen 3 of 4 tafels worden momenteel ondersteund voor het Howell-schema.`

### `src/engine/learningModeHelper.ts` (9 plekken)
- Regel 44: `Noord`, `Oost`, `Zuid`, `West`
- Regel 54: `Noord`
- Regel 55: `Oost`
- Regel 56: `Zuid`
- Regel 57: `West`
- Regel 73: `Ronde-forcing (1RF)`
- Regel 126: `Zuid`
- Regel 127: `Noord`
- Regel 179: `Ronde-forcing (1RF)`

### `src/engine/multiplex-nbb93-movements.ts` (1 plekken)
- Regel 105: `Ongeldig aantal paren voor NBB `

### `src/engine/pair-tournament-orchestration.ts` (2 plekken)
- Regel 58: `Ongeldig rondenummer ${uitslag.rondeNummer}. Schema bevat ${schema.length} ronden.`
- Regel 69: `Ongeldig tafelnummer ${uitslag.tafelNummer} in ronde ${uitslag.rondeNummer}.`

### `src/engine/pbn.ts` (14 plekken)
- Regel 811: `West`
- Regel 1065: `Zuid`
- Regel 1068: `Noord`, `Oost`, `Zuid`, `West`
- Regel 1072: `Noord`, `Oost`, `Zuid`, `West`
- Regel 1087: `Speler (${kort})`
- Regel 1092: `Noord`
- Regel 1093: `Oost`
- Regel 1094: `Zuid`
- Regel 1095: `West`
- Regel 1098: `Noord=${nInfo.naam} (${nInfo.isRobot ? `
- Regel 1099: `Oost=${eInfo.naam} (${eInfo.isRobot ? `
- Regel 1100: `Zuid=${sInfo.naam} (${sInfo.isRobot ? `
- Regel 1101: `West=${wInfo.naam} (${wInfo.isRobot ? `
- Regel 1136: `Noord`, `Oost`, `Zuid`, `West`

### `src/engine/play/cardPlayRuleCatalog.ts` (13 plekken)
- Regel 28: `Uitkomst: Hoogste van een serie (HHx / HVB / VB10)`
- Regel 39: `Uitkomst: 4e van boven van de langste (en sterkste) kleur`
- Regel 50: `Uitkomst: Aas van Aas-Heer (of directe winstkaart)`
- Regel 61: `Uitkomst: Partners geboden kleur starten`
- Regel 72: `Uitkomst: Singleton tegen troefcontract`
- Regel 83: `Uitkomst: Hoogste van een doubleton`
- Regel 94: `Uitkomst: Troefuitkomst`
- Regel 105: `Uitkomst: Heer van Aas-Heer`
- Regel 116: `Uitkomst: 1e / 3e / 5e van boven`
- Regel 127: `Uitkomst: Hoogste van interne serie (HB10 / V109 / AB10)`
- Regel 138: `Uitkomst: Kleintje van plaatje`
- Regel 149: `Uitkomst: 2e van boven uit slechte kleur`
- Regel 160: `Uitkomst: MUD (Middle-Up-Down) van kleintjes`

### `src/engine/play-record.ts` (1 plekken)
- Regel 295: `Speler ${speler} speelt kaart ${gespeeldeKaart.kleur} ${gespeeldeKaart.rang} die niet (meer) in de hand aanwezig is`

### `src/engine/players/humanPlayer.ts` (2 plekken)
- Regel 98: `Speler ${this.naam} (${this.id}) is niet aan de beurt of er is geen bod gevraagd.`
- Regel 141: `Speler ${this.naam} (${this.id}) is niet aan de beurt of er is geen kaart gevraagd.`

### `src/engine/players/robotPlayer.ts` (6 plekken)
- Regel 182: `Noord`, `Oost`, `Zuid`, `West`
- Regel 183: `Noord`
- Regel 184: `Oost`
- Regel 185: `Zuid`
- Regel 186: `West`
- Regel 188: `Noord`

### `src/engine/rotation.ts` (25 plekken)
- Regel 14: `Noord`, `Oost`, `Zuid`, `West`
- Regel 62: `Noord`
- Regel 63: `Oost`
- Regel 64: `Oost`
- Regel 65: `Zuid`
- Regel 66: `Zuid`
- Regel 67: `West`
- Regel 68: `West`
- Regel 69: `Noord`
- Regel 105: `Noord`
- Regel 106: `West`
- Regel 107: `West`
- Regel 108: `Zuid`
- Regel 109: `Zuid`
- Regel 110: `Oost`

### `src/engine/round-robin-orchestration.ts` (2 plekken)
- Regel 95: `Ongeldig rondenummer: ${rondeNummer}. Toernooi telt ${staat.schema.length} ronden.`
- Regel 100: `Ronde ${rondeNummer} is reeds verwerkt.`

### `src/engine/rrsParser.ts` (2 plekken)
- Regel 432: `Historisch Toernooi`
- Regel 433: `Simultaan Toernooi`

### `src/engine/systemCardHelpers.ts` (4 plekken)
- Regel 796: `Ongeldig biedsysteem: Familie-ID is verplicht.`
- Regel 800: `Ongeldig biedsysteem: Familie-ID `
- Regel 890: `Ongeldig biedsysteem: Regel-ID is verplicht.`
- Regel 1722: `> Totaal geïnventariseerd: **${catalogus.biedsystemen.length} ingebouwde biedsystemen**, **${totaalFamilies} modulaire conventiefamilies** en **${totaalRegels} biedregels** in de \`

### `src/engine/table/gameTable.ts` (1 plekken)
- Regel 571: `Speler ${actieveSpeler} probeert een kaart te spelen die niet in de hand zit (${gekozenKaart.kleur} ${gekozenKaart.rang}).`

### `src/engine/tournament/clubChampionship.ts` (9 plekken)
- Regel 116: `Zuid`, `West`
- Regel 477: `Ongeldig aantal lijnen: ${config.aantalLijnen}. Toegestaan: 3, 4 of 5.`
- Regel 486: `Ongeldig aantal zittingen per ronde: ${config.zittingenPerRonde}. Toegestaan: 2 t/m 6.`
- Regel 493: `Ongeldig aantal spellen per zitting: ${config.spellenPerZitting}. Toegestaan: 4, 8, 12, 16, 20 of 24.`
- Regel 502: `Ongeldig aantal promotie-/degradatieplekken: ${config.promotieDegradatiePlekken}. Toegestaan: 2, 3 of 4.`
- Regel 1523: `West`
- Regel 2168: `Ongeldig JSON-bestand voor Clubcompetitie.`
- Regel 2217: `Zuid`, `West`
- Regel 2244: `Zuid`, `West`, `Zuid`, `West`

### `src/engine/tournament/historicalTournament.ts` (13 plekken)
- Regel 485: `Noord`
- Regel 486: `Oost`
- Regel 487: `Zuid`
- Regel 488: `West`
- Regel 718: `Historisch Toernooi`
- Regel 719: `Simultaan Toernooi`
- Regel 854: `PBN Toernooi`
- Regel 909: `Tafel ${idx + 1} NZ`
- Regel 910: `Tafel ${idx + 1} OW`
- Regel 948: `BBO LIN Toernooi`
- Regel 998: `Dealmaster Pro Spel`
- Regel 1138: `Noord-Zuid`
- Regel 1140: `Oost-West`

### `src/engine/tournament/multiplexClubRotation.ts` (15 plekken)
- Regel 11: `Noord`, `Oost`, `Zuid`, `West`
- Regel 21: `Zuid`, `West`
- Regel 27: `Zuid`, `West`
- Regel 60: `Ongeldig paarnummer voor clubrotatie: ${paarNummer}. Verwacht 1 t/m ${AANTAL_PAREN_MULTIPLEX}.`
- Regel 64: `Ongeldig aantal borden voor clubrotatie: ${totaalBorden}.`
- Regel 132: `Zuid`
- Regel 187: `Zuid`
- Regel 195: `West`
- Regel 196: `West`, `Noord`, `Oost`, `Zuid`
- Regel 197: `Noord`
- Regel 198: `Noord`, `Oost`, `Zuid`, `West`
- Regel 199: `Oost`
- Regel 200: `Oost`, `Zuid`, `West`, `Noord`
- Regel 201: `Zuid`
- Regel 203: `Zuid`, `West`, `Noord`, `Oost`

### `src/engine/tournament/rollingScore.ts` (1 plekken)
- Regel 454: `[West `

### `src/engine/tournament.ts` (1 plekken)
- Regel 153: `Ongeldig score-formaat: `

### `src/services/persistentStorage.ts` (3 plekken)
- Regel 513: `Fout bij lezen van sleutel `
- Regel 536: `Fout bij schrijven van sleutel `
- Regel 560: `Fout bij verwijderen van sleutel `

### `src/storage/userBiddingSystemStore.ts` (3 plekken)
- Regel 372: `Ongeldig biedsysteem: ${validatie.fouten.join(`
- Regel 475: `Ongeldig systeemformaat: `
- Regel 504: `Ongeldig biedsysteem in JSON-bestand: ${validatie.fouten.join(`

### `src/store/analyseStore.ts` (14 plekken)
- Regel 80: `Noord`
- Regel 81: `Oost`
- Regel 82: `Zuid`
- Regel 83: `West`
- Regel 94: `Noord`
- Regel 95: `Oost`
- Regel 96: `Zuid`
- Regel 97: `West`
- Regel 101: `Oost`
- Regel 102: `Zuid`
- Regel 103: `West`
- Regel 104: `Noord`
- Regel 840: `Noord`, `Zuid`
- Regel 842: `Oost`, `West`

### `src/store/cardPlayTraceStore.ts` (4 plekken)
- Regel 169: `Noord`
- Regel 170: `Oost`
- Regel 171: `Zuid`
- Regel 172: `West`

### `src/stores/userPreferencesStore.ts` (9 plekken)
- Regel 471: `Ongeldig JSON-bestand: kan het profielbestand niet parseren.`
- Regel 475: `Ongeldig profielbestand: hoofdstructuur moet een JSON-object zijn.`
- Regel 481: `Ongeldig profielbestand: niet-ondersteunde profielversie `
- Regel 490: `Ongeldig profielbestand: sectie `
- Regel 494: `Ongeldig profielbestand: sectie `
- Regel 500: `Ongeldig profielbestand: een van de biedsystemen is geen geldig object.`
- Regel 504: `Ongeldig profielbestand: biedsysteem mist een geldig `
- Regel 508: `Ongeldig profielbestand: biedsysteem `
- Regel 514: `Ongeldig biedsysteem `

### `src/types/bidding.ts` (1 plekken)
- Regel 35: `Noord`, `Oost`, `Zuid`, `West`

### `src/types/gameHistory.ts` (1 plekken)
- Regel 8: `Noord`, `Oost`, `Zuid`, `West`

### `src/ui/bridgeConstants.ts` (2 plekken)
- Regel 60: `Noord`, `Oost`, `Zuid`, `West`
- Regel 83: `Noord`, `Oost`

### `src/utils/handHistory.ts` (11 plekken)
- Regel 511: `Noord`, `Oost`, `Zuid`, `West`
- Regel 513: `Noord`
- Regel 514: `Oost`
- Regel 515: `Zuid`
- Regel 516: `West`
- Regel 564: `Spel ID: ${record.id} | Bord: ${record.boardNumber} | Datum: ${datumStr} UTC`
- Regel 566: `Gever: ${record.gever} | Kwetsbaarheid: ${record.vulnerability}`
- Regel 581: `Noord: ${sortHandDisplay(record.deal.north)}  (PBN: ${formatHandNaarPbn(record.deal.north)})`
- Regel 582: `Oost : ${sortHandDisplay(record.deal.east)}  (PBN: ${formatHandNaarPbn(record.deal.east)})`
- Regel 583: `Zuid : ${sortHandDisplay(record.deal.south)}  (PBN: ${formatHandNaarPbn(record.deal.south)})`
- Regel 584: `West : ${sortHandDisplay(record.deal.west)}  (PBN: ${formatHandNaarPbn(record.deal.west)})`

### `src/utils/importers/loopschemaImporter.ts` (10 plekken)
- Regel 177: `Ongeldig loopschema: hoofdstructuur moet een object zijn.`
- Regel 183: `Ongeldig loopschema: veld `
- Regel 190: `Ongeldig loopschema `
- Regel 197: `Ongeldig loopschema `
- Regel 205: `Ongeldig loopschema `
- Regel 210: `Ongeldig loopschema `
- Regel 215: `Ongeldig loopschema `
- Regel 408: `Ongeldig JSON-loopschema: controleer de JSON-syntaxis.`
- Regel 484: `Ongeldig NBB-loopschema: het bestand is leeg.`
- Regel 679: `Ongeldig NBB-loopschema: geen geldige ronde- en tafelregels gevonden in het bestand.`

### `src/utils/playerPreferences.ts` (7 plekken)
- Regel 250: `Speler (jij)`
- Regel 364: `Noord`, `Oost`, `Zuid`, `West`
- Regel 365: `Noord`
- Regel 366: `Oost`
- Regel 367: `Zuid`
- Regel 368: `West`
- Regel 374: `Noord`, `Oost`, `Zuid`, `West`

