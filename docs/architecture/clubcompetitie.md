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

## 4. Bridge-realistische DDS-veldsimulatie, Frequentiestaat (`T1`–`T6`) & Voortgangsopslag
- **Bridge-realistische kandidaatselectie (`bepaalRealistischeKandidaatContracten`):**
  - Kleurcontracten (`♣`, `♦`, `♥`, `♠`) worden uitsluitend geselecteerd als de spelende lijn (`NZ` of `OW`) samen **minimaal 7 troeven** bezit (een 6-kaart fit zoals 3-3 of korter wordt nooit als kleurcontract gekozen). Een 7-kaart fit zonder 6+-kaart kleur in één hand wordt alleen voor deelscores op 1- of 2-niveau gebruikt; contracten vanaf 3-niveau vereisen een **8+-kaart fit** (of een zelfstandige 6+-kaart kleur).
  - Sans Atout (`SA` / `NT`) volgt strikte puntengrenzen: `3SA` vereist minimaal `23 HCP` (of `20+ HCP` met een 6+-kaart kleur); `4SA` en `5SA` zijn uitsluitend toegestaan bij **`29+ HCP`** (gestrand slemonderzoek).
  - Variatie over de 6 tafels ontstaat uit realistische bridgekeuzes op hetzelfde spel (bijv. `3SA` vs `4♥`/`4♠` op een 5-3 fit, manche vs gemiste manche `3♥`/`2SA`, of een competitieve deelscore/redbod bij een 7+/8+ fit van de tegenpartij), waarbij hogere lijnen (`A`, `B`) dichter rond het primaire contract liggen dan lagere lijnen (`C`, `D`, `E`).
- **Frequentiestaat (`T1` t/m `T6`) & Compacte Contractkolom:**
  - De 6 ontmoetingen op een spel worden op rondevolgorde uniek genummerd als **`T1` t/m `T6`**.
  - `normaliseerClubContractKort` normaliseert elk spelercontract (zoals `"3♥ door Oost"`) naar het compacte contracttoken (`"3♥"`, `"3SA"`, `"4♠X"`, `"Pas"`), zodat de kolom **Contract** in **NL / EN / FR** voor speler en fictieve tafels exact dezelfde opmaak heeft en de leider uitsluitend in de kolom **Leider** staat.
- Na elk afzonderlijk gespeeld spel wordt de volledige toestand direct opgeslagen in `localStorage` (`mybridge_clubcompetitie_v1`), inclusief JSON-export (`exporteerClubCompetitieJson`) en JSON-import (`importeerClubCompetitieJson`).

## 5. Systeemkaarten & Biedengine-koppeling (Sessie 238)
- **Menselijk paar (`speler-paar`):** Gebruikt altijd het actieve biedsysteem uit het Biedsysteemscherm (`haalActiefSpelerBiedSysteem()` / `userBiddingSystemStore`, inclusief gekloonde eigen systemen). Tussentijdse systeemwijzigingen werken via `synchroniseerSpelerSysteemInClubState` en `berekenLijnStand` direct door in nieuwe borden, standenoverzichten en frequentiestaten.
- **Vaste robotparen:** Bij `maakNieuwClubSeizoen(config, rng)` krijgt elk fictief robotpaar eenmaal willekeurig (via geïnjecteerde `rng`) een echt ingebouwd systeemprofiel uit `INGEBOUWDE_JSON_SYSTEMEN` (`systeemId` + `systeemKaart`). Dit blijft behouden over alle zittingen, promotie/degradatie, browser-reloads en JSON export/import heen.
- **Migratie van bestaande competities:** `normaliseerEnMigreerClubState` (aangeroepen in `laadClubCompetitieState` en `importeerClubCompetitieJson`) voorziet oude opgeslagen competities zonder geldig `systeemId` deterministisch eenmalig van vaste ingebouwde robotsystemen en koppelt het actieve spelersysteem aan `speler-paar`.
- **Speeltafel-routing (`bepaalClubTafelSystemen`):** Afhankelijk van de windrichting van de speler op dat bord (`Zuid` = `NZ`, `West` = `OW`) krijgt `GameTable` het spelersysteem voor mens+robotpartner en het opgeslagen `tegenstanderSysteemId` voor de robot-tegenstanders, zonder de globale gebruikersvoorkeuren in `userPreferencesStore` te overschrijven. Alle systeemnamen worden volgens Grondregel B16 meertalig (`NL` / `EN` / `FR`) weergegeven.

