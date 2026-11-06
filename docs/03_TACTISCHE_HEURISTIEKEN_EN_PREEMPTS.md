# Module 3 — Tactische Heuristieken, Kwetsbaarheidstactiek & Preempts (Sessie 55)

## 1. Doel & Context
In Sessie 55 is conform het architectuurdocument voor Module 3 de Tactische & Heuristische Laag van de biedmotor geïmplementeerd. Deze laag vormt de brug tussen starre regels en realistische, dynamische wedstrijdsituaties.

## 2. Kwetsbaarheidstactiek & Agressiemodifiers (`src/engine/biddingTactics.ts`)
Conform de principes van modern wedstrijdbridge (WBF Law 18A / Law 18E):
- **Gunstige kwetsbaarheid ("Niet kwetsbaar tegen wel" / groen tegen rood):**
  - Agressiemodifier: `-2 HCP`.
  - Verlaagt de drempel voor preëmpts van 6-10 naar 5-10 HCP.
  - Verlaagt de drempel voor lichte volgboden op niveau 1 naar 8 HCP.
  - Obstructief doel: maximale druk op de kwetsbare tegenpartij.
- **Ongunstige kwetsbaarheid ("Wel kwetsbaar tegen niet" / rood tegen groen):**
  - Agressiemodifier: `+1 HCP`.
  - Vereist conservatieve discipline wegens hoge down-straffen (gedoubleerd -200, -500, etc.).
  - Verhoogt de drempel voor preëmpts naar minstens 7-11 HCP en volgboden op niveau 2 naar minstens 11 HCP.
- **Neutrale kwetsbaarheid (beide wel of beide niet):**
  - Modifier: `0 HCP`. Standaarddrempels blijven ongewijzigd van kracht.

## 3. Preëmptieve Openingen op 3-hoogte (Blokboden)
- **Atomaire regels (`src/engine/conventions/preemptRules.ts`):**
  - `PREEMPT_3_SCHOPPEN`: 3♠ opening met 7-kaart schoppen en ca. 6-10 HCP.
  - `PREEMPT_3_HARTEN`: 3♥ opening met 7-kaart harten en ca. 6-10 HCP.
  - `PREEMPT_3_RUITEN`: 3♦ opening met 7-kaart ruiten en ca. 6-10 HCP.
  - `PREEMPT_3_KLAVEREN`: 3♣ opening met 7-kaart klaveren en ca. 6-10 HCP.
- **Voorwaarden:**
  - Minstens 7-kaart in de geboden kleur.
  - Geen 4-kaart in een andere hoge kleur (om geen eventuele 4-4 major fit te blokkeren).
  - Gebundeld in `FAMILIE_PREEMPTS` en toegevoegd aan `STANDAARD_BIEDERMEIJER_ROOD`, `STANDAARD_SAYC` en `STANDAARD_ACOL`.
- **Integratie in biedmotor:**
  - Direct gecontroleerd in `bepaalNatuurlijkeOpening` indien de hand onvoldoende punten heeft voor een normale 1-opening (< 12 HCP / < 26 Zar).

## 4. De Wet van de Totale Slagen (Law of Total Tricks in Competitie)
- Geïmplementeerd in `wetVanTotaleSlagenNiveau`:
  - 8 troeven samen -> veilig tot niveau 2 (8 slagen).
  - 9 troeven samen -> competitief rechtvaardigt de wet niveau 3 (9 slagen, bijv. 3♠ steun).
  - 10 troeven samen -> niveau 4 (manche).
- Toegepast in `bepaalCompetitiefBod`:
  - Wanneer partner 1-hoog heeft geopend en tegenstanders interveniëren, biedt een hand met fit en 6-10 punten direct steun op niveau 3 indien er 9 troeven samen zijn (4-kaart steun over 5-kaart opening), zelfs met lichte puntkracht.

## 5. Verificatie & Poortwachter
- `test/bidding-tactics.test.ts`: 11 gerichte unit tests, 100% groen.
- `tsc --noEmit --noUnusedLocals --noUnusedParameters`: 0 fouten.
- Volledige suite: 581 tests groen over 43 test suites.
