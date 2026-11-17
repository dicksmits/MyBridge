# Training & Learning Modus (Leermodus)

## Overzicht

De **Training / Learning Modus** (`learningMode`) biedt spelers een interactieve leer- en oefenomgeving tijdens het bieden én het afspelen aan de speeltafel. Spelers kunnen op elk moment om een onderbouwde suggestie (hint) vragen en acties terugdraaien (Undo) om alternatieve speel- of biedlijnen te verkennen.

## 1. Voorkeuren & Persistentie (`src/stores/userPreferencesStore.ts` & `src/utils/playerPreferences.ts`)

- **Vlag**: `learningMode: boolean` (standaard `false`).
- **Opslag**: Automatisch opgeslagen via `PersistentStorageService` (IndexedDB met `localStorage`-fallback) en synchroon gespiegeld in `playerPreferences`.
- **UI-Bediening**:
  - Prominente schakelaar **"Leermodus: Aan/Uit"** (`data-testid="toggle-learning-mode-btn"`) in de bovenbalk van de speeltafel (`GameTable.tsx`).
  - Sectie 8 in het voorkeurenvenster (`PlayerPreferencesModal.tsx`, `data-testid="learningmode-option-on"` en `data-testid="learningmode-option-off"`).

## 2. Hint-functionaliteit (`src/engine/learningModeHelper.ts`)

Wanneer `learningMode === true` en de menselijke speler (of diens dummy) aan de beurt is, toont de speeltafel een prominente knop **"Hint"** (`data-testid="learning-hint-btn"`):

### Biedfase (`berekenBiedHint`)
- Raadpleegt het werkelijk actieve biedsysteem (inclusief externe en custom systemen zoals *Bridge TV* `bridge-tv-v1-12`).
- Toont een overzichtelijke popover (`data-testid="learning-bidding-hint-card"`):
  - Aanbevolen bod (bijv. `1♦`)
  - Regelnaam en familienaam (bijv. `1♦ Amersfoort / Transfer Walsh`)
  - Forcing-status (NF, INV, 1RF, GF)
  - Handevaluatie (HCP, 4-kleurverdeling, balans, gevonden fits)
  - Knop *"Speel suggestie"* (`data-testid="learning-apply-hint-btn"`): voert het bod direct uit op verzoek van de speler, maar plaatst dit nooit automatisch.

### Afspeelfase (`berekenSpeelHint`)
- Raadpleegt de 3-laags kaartspel-AI via `evalueerSpeelKaartSync`.
- Markeert de aanbevolen kaart visueel op de speeltafel met een herkenbare rand en `"Hint"`-badge (`data-testid="learning-hinted-card"`).
- Toont een tactische toelichting (`data-testid="learning-play-hint-card"`) met de `trainerExplanation` uit de `CardPlayTrace`.
- Speelt de kaart nooit automatisch; de speler behoudt de volledige regie.

## 3. Undo-functionaliteit (`maakLegeUndoStack`, `pushBiedUndoSnapshot`, `pushSpeelUndoSnapshot`, `popUndoSnapshot`)

- Onderhoudt een geschiedenisstack van snapshots vóór elke menselijke beurt:
  - **Biedfase**: Bewaart het biedverloop en de beurtvolgorde. Bij Undo (`data-testid="learning-undo-btn"`) wordt de laatste menselijke bieding plus eventuele daaropvolgende robotbiedingen teruggedraaid via `herstelVeilingNaarLaatsteMensBeurt`.
  - **Afspeelfase**: Bewaart de volledige spelstatus (handen van alle 4 spelers, openliggende kaarten in de actieve slag, voltooide slagen, slagenstand en beurt). Bij Undo wordt de situatie exact hersteld naar het moment vóór de laatste menselijke kaartactie.
- De knop toont `data-undo-enabled="true"` zodra er ten minste één actie teruggedraaid kan worden.
