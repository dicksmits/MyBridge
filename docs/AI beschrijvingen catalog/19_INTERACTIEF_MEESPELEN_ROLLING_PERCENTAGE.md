# 19. Interactief Meespelen, Rolling Percentage & Downloadbare Imports (Sessie 84)

## Context & Doel
In Sessie 84 is de historische toernooimodus getransformeerd van een statische weergave naar een actieve speel- en meeneemervaring. De speler (standaard in de rol van **Zuid**) kan hand voor hand borden afspelen of behaalde contracten en scores registreren, waarna de score direct wordt afgezet tegen de officiële toernooifrequentiestaten (bijv. 497 paren in de Roy René Simultané RRS-dataset).

Hierbij wordt continu een **live rolling percentage** (voortschrijdend gemiddelde over alle tot dusver gespeelde spellen) berekend en getoond, en kan de gebruiker het toernooi inclusief gespeelde resultaten lokaal downloaden.

---

## 1. Engine & Datamodel (`src/engine/tournament/rollingScore.ts`)

### Datastructuren
- **`BoardPlayResult`**:
  - `boardNumber`: Bordnummer (1 t/m N).
  - `scoreNs`: Behaalde netto NZ-score (bijv. `+100` of `-430`).
  - `scoreEw`: Netto OW-score (zero-sum `-scoreNs`).
  - `matchpointPctNs`: Behaald matchpuntpercentage voor NZ conform de frequentiestaat (bijv. `98.6%`).
  - `contract`, `declarer`, `tricks`: Gespeeld contract en leider.
  - `rankSummary`: Vergelijking met het toernooiveld (bijv. "Gelijk aan 131 paren in de uitslag (48,1% NS)").
  - `playedAt`: ISO timestamp van de speelbeurt.

- **`RollingTournamentStanding`**:
  - `totalBoards`: Totaal aantal spellen in het toernooi.
  - `playedBoardsCount`: Aantal gespeelde spellen.
  - `unplayedBoardsCount`: Aantal nog niet gespeelde spellen.
  - `rollingPercentage`: Voortschrijdend gemiddeld matchpuntpercentage over alle tot dusver gespeelde spellen (of 50.0% bij 0 spellen).
  - `totalMatchpointsPctSum`: Som van behaalde percentages.
  - `results`: Map van `boardNumber` naar `BoardPlayResult`.
  - `performanceRating`: Kwalitatieve duiding (bijv. *"Uitstekend (Boven toernooigemiddelde)"*, *"Goed"*, *"Gemiddeld"*, *"Matig"*, *"Zwak"*).

### Pure Functies
- `createInitialTournamentStanding(totalBoards)`: Initialiseert een lege toernooistand.
- `recordBoardResult(standing, board, scoreNs, details)`: Registreert of overschrijft een bordresultaat en herberekent live het rolling percentage.
- `resetBoardResult(standing, boardNumber)`: Wist een individueel bordresultaat en herberekent de accumulatie.
- `resetAllResults(totalBoards)`: Wist de volledige sessiestand terug naar nul.
- `exportTournamentResultsAsJson(tournament, standing)`: Exporteert de volledige stand naar JSON.
- `exportTournamentResultsAsPbn(tournament, standing)`: Exporteert het multi-board toernooi inclusief gespeelde scores en contracten conform PBN 2.1 specificaties.

---

## 2. UI Integratie (`src/ui/components/TournamentTraining.tsx`)

### Vaste Live Rolling Percentage Header Banner
- `data-testid="rolling-percentage-banner"`:
  - Toont de toernooititel, datum, aantal spellen en deelnemers.
  - Prominente weergave van het **Voortschrijdend Gemiddelde** (`XX.X%`).
  - Prestatie-indicator (`performanceRating`) ten opzichte van het deelnemersveld.
  - Voortgangsteller: `X / N gespeeld`.
  - "Reset Stand"-knop om een nieuwe toernooisessie te starten.

### Downloadbare Bestanden & Exporthub
- `data-testid="download-bestand-btn"`:
  - Opent een downloadvenster met 3 opties:
    1. **PBN Formaat (`.pbn`)**: Volledig multi-board bridgebestand met alle 4-handen verdelingen, kwetsbaarheden, delers en gespeelde resultaten.
    2. **Toernooistand JSON (`.json`)**: Gestructureerd JSON-bestand met metadata, rolling percentage en uitslag per bord.
    3. **Origineel RRS (`.rrs`)**: Het oorspronkelijke simultaanbestand met alle frequentiestaten en Franse toelichtingen.

### Interactief Borden-Grid & Statussen
- `data-testid="bord-selector-grid"`:
  - Elk bord toont een duidelijke status:
    - **Open / Niet gespeeld**: Neutrale badge, klaar om gespeeld te worden.
    - **Gespeeld**: Groene markering met vinkje (`CheckCircle2`), behaalde score en MP%.

### Speel- & Resultaat Invoer
- Directe knop **"Speel aan Kaartentafel"** (`data-testid="speel-aan-kaartentafel-btn"`):
  - Laadt het actieve bord direct in de Kaartentafel voor hand-voor-hand afspel en dynamische DDS-analyse.
- Score- en Contractinvoer:
  - Keuze uit gespeeld contract (bijv. 3SA, 4♠), leider (Zuid, Noord, Oost, West) en behaalde score.
  - Snel selecteren van toernooiscores direct vanuit de interactieve frequentiestaat.
  - Knop **"Sla Resultaat Op"** (`data-testid="sla-resultaat-op-btn"`) update de live toernooistand en het rolling percentage.
  - Knop **"Wis Opgeslagen Score"** (`data-testid="wis-bordresultaat-btn"`).

---

## 3. Test-first Verificatie (Grondregel B2 & B4)
- **`test/historical-tournament-interactive.test.tsx`**:
  - Test initiële toernooistand (0 borden, 50.0% default).
  - Test accumulatie na 1 gespeeld bord.
  - Test accumulatie en herberekening na meerdere borden.
  - Test overschrijven en corrigeren van bordresultaten.
  - Test resetten van een individueel bord en het gehele toernooi.
  - Test JSON-export structuur en validatie.
  - Test PBN-export (multi-board PBN 2.1 tags: `[Event]`, `[Board]`, `[Deal]`, `[Contract]`, `[Score]`).
  - Test UI rendering: aanwezigheid van rolling percentage banner, bordstatussen en downloadknop.
