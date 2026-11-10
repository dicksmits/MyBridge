# 18. Historische Toernooien en Frequentiestaten (Sessie 83)

## Context & Doel
In Sessie 83 is de applicatie uitgebreid met een interactieve **Trainingsmodus voor Historische Toernooien & Frequentiestaten**. Hiermee kan de gebruiker spellen uit officiële simultaantoernooien (zoals het Franse *Roy René Simultané*) naspelen en evalueren, en zijn/haar behaalde score vergelijken met de officiële frequentiestaten, matchpuntpercentages en educatief commentaar.

---

## 1. Datamodel & Logica (`src/engine/tournament/historicalTournament.ts`)

### Datastructuren
- **`HistoricalBoard`**: Bevat de bordkaart-data (`boardNumber`, `deal`, `dealer`, `vulnerability`, `contract`, `declarer`, `scoreNs`, `comment`), alsmede een array van `RrsFrequencyRow` frequentiestaten.
- **`HistoricalTournament`**: Bevat toernooimetadata (`event`, `date`, `numBoards`, `pairs`) en de lijst van `HistoricalBoard`s.

### Score-evaluatie tegen Frequentiestaat
Functie `evaluateScoreAgainstFrequency(board, scoreNs)`:
1. Zoekt een exacte overeenkomst met een frequentiestaatregel waar `row.scoreNs === scoreNs`.
2. Indien gevonden: retourneert de exacte matchpuntpercentages `pctNs` en `pctEw`, de frequentie (`freq`), en ranginformatie (aantal paren met hogere/gelijke score).
3. Indien geen exacte match gevonden is: interpolateert de percentages tussen de twee dichtstbijzijnde frequentiestaten.
4. Berekent `rankSummary`: hoeveel paren beter scroorden, hoeveel gelijk, en hoeveel lager.

### Conversie van Franse Bied- en Kaartsymbolen (`opmakenEducatiefCommentaar`)
Converteert RRS-bronsymbolen naar universele bridge-symbolen:
- `$` $\rightarrow$ `♠` (Pique / Schoppen)
- `#` $\rightarrow$ `♥` (Cœur / Harten)
- `@` $\rightarrow$ `♦` (Carreau / Ruiten)
- `!` $\rightarrow$ `♣` (Trèfle / Klaveren)
- `^` $\rightarrow$ `\n` (Alinea-overgang)

---

## 2. Ingebouwde Dataset (`src/engine/tournament/defaultTournamentData.ts`)

Levert `DEFAULT_RRS_TOURNAMENT_TEXT` op basis van de officiële *Roy René Simultané 08* test-fixture met 40 spellen, volledige handverdelingen, biedverlopen, frequentiestaten en educatieve toelichtingen.

---

## 3. User Interface (`src/ui/components/TournamentTraining.tsx`)

### Structuur & Onderdelen
1. **Toernooi Header & Metadata**: Toont eventnaam, datum, totaal aantal spellen, aantal paren en gemiddeld matchpuntpercentage.
2. **Bordselectie Grid**: Een grid van bordknoppen (Bord 1 t/m N) met kleurgecodeerde MP % badges voor reeds geëvalueerde borden.
3. **Vierhandenkaartweergave (`HandView`)**: Toont de verdeling van Noord, Oost, Zuid en West, inclusief kwetsbaarheid, deler en contractinformatie.
4. **Resultaat & Score Vergelijker**: Met een invoerveld voor de behaalde NZ-score (bijv. +140 of -100) en een interactieve knop **"Evalueer Score"**.
5. **Officiële Frequentiestaat Sectie (`data-testid="frequentiestaat-sectie"`)**: Overzichtstabel van alle scores in het toernooi met highlight op de gekozen score.
6. **Educatieve Hint & Toelichting (`data-testid="educatief-commentaar-sectie"`)**: Toont de officiële toernooitoelichting met correct geformatteerde bridgesymbolen en strategisch advies.

---

## 4. Integratie in Toernooischerm (`src/ui/TournamentView.tsx`)

Het `TournamentView` scherm biedt nu twee sub-tabs:
- **Historische Toernooien & Frequentiestaten** (Trainingsmodus met RRS frequentiestaten).
- **Parencompetitie Simulator (Howell/Mitchell)** (Bestaande parencompetitiesimulator).

---

## 5. Verificatie & Testdekking

- **`test/historical-tournament.test.ts`**: Test datamodel, conversie van RRS naar `HistoricalTournament`, score-evaluatie, interpolatie en commentaartransformatie.
- **`test/historical-tournament-ui.test.tsx`**: Test UI-rendering van trainingsmodus, bordwissel, score-evaluatie, frequentiestaatmarkering en educatief commentaar.
