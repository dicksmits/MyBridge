# Architectuur — Clubcompetitie (3–5 Lijnen, NBB Multiplex & Promotie/Degradatie)

## 1. Overzicht
De module `src/engine/tournament/clubChampionship.ts` en het bijbehorende UI-component `src/ui/components/ClubCompetitieView.tsx` implementeren een doorlopende clubcompetitie voor MyBridge, volledig meertalig (**NL / EN / FR**) volgens **Grondregel B16**.

## 2. Wettelijke Grondslagen (WBF Laws of Duplicate Bridge 2017)
- **Law 2 (The Duplicate Boards):** Elk bord binnen een zitting volgt de officiële 16-spellen duplicate cyclus voor gever (`N`, `E`, `S`, `W`) en kwetsbaarheid (`None`, `NS`, `EW`, `All`).
- **Law 77 (Duplicate Bridge Scoring Table):** Alle gesimuleerde en door de speler gespeelde contracten worden gewaardeerd via `calculateScore` uit `src/engine/scoring.ts`.
- **Law 78A (Matchpoint Scoring):** Per bord spelen alle 12 paren in een lijn op 6 tafels (`maxMatchpoints = 10` per bord). De matchpoints en percentages (`% NZ` en `% OW = 100 - % NZ`) worden berekend via `berekenMatchpoints`.
- **Law 80 (Regulation of Procedure):** Elke zitting gebruikt het gecertificeerde NBB '93 12-paren Multiplex-schema (`genereerMultiplexNbb93Schema(12)` en `bepaalClubRotatieSchema`), waarbij ronden van 4 spellen worden gespeeld met automatische tafelrotatie tussen **NZ (Zuid)** en **OW (West)**.

## 3. Instelbare Seizoensparameters
Bij de start van een nieuw seizoen stelt de speler in:
- **Aantal lijnen (`3`, `4` of `5`, standaard `3`):** `A t/m C`, `A t/m D` of `A t/m E`, met 12 paren per lijn (35, 47 of 59 unieke fictieve clubparen met eigen sterkte-rating en systeemkaart + het paar van de speler in de onderste lijn).
- **Zittingen per competitieronde (`2` t/m `6`, standaard `3`).**
- **Spellen per zitting (`4`, `8` [standaard], `12`, `16`, `20`, `24`):** altijd veelvouden van 4 spellen zodat elke zitting uit volledige Multiplex-ronden bestaat.
- **Promotie-/degradatieplekken per lijn (`2` t/m `4`, standaard `3`):** de hoogste lijn (`A`) heeft alleen degradatie; de laagste lijn heeft alleen promotie.

## 4. DDS-gedreven Veldsimulatie & Deterministische Voortgangsopslag
- Bij aanvang van elke zitting worden alle borden en de resultaten van de overige 5 tafels in de lijn van de speler (en alle 6 tafels in de overige lijnen) eenmalig gegenereerd vanuit de DDS-slagentabel (`berekenDoubleDummySlagen`) en het DDS Par-contract (`bepaalOptimaalContract`), gewogen naar de lijnsterkte (`A` t/m `E`), de sterkte-rating en de systeemkaart van elk paar.
- Na elk afzonderlijk gespeeld spel wordt de volledige toestand direct opgeslagen in `localStorage` (`mybridge_clubcompetitie_v1`), inclusief JSON-export (`exporteerClubCompetitieJson`) en JSON-import (`importeerClubCompetitieJson`).
