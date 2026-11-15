# Projectschets — Fasering Toernooiregelaar & Geavanceerde Bewegingen

**Datum:** 15 november 2026  
**Doel:** Stapsgewijze uitbouw van het toernooidomein in MyBridge richting een volledige wedstrijdleidingstool

---

## Overzicht van de Fasen

| Fase | Titel | Kernoplevering | Afhankelijkheid |
| :--- | :--- | :--- | :--- |
| **T1** | Uniforme Loopschema-abstractie | Eén `MovementSchedule`-contract voor zowel TS-generatoren (Mitchell, Howell, Multiplex) als de importer uit S132. | Sessie 132 |
| **T2** | Naspelen vanuit Paar-perspectief | Paarnummer kiezen in het toernooischerm, automatisch draaien van $\text{NZ} \leftrightarrow \text{OW}$ per ronde en juiste systeemkoppeling. | Fase T1 |
| **T3** | Scoring-engine (IMP, Butler & VP) | Uitbreiding naast Matchpoints (%) met Cross-IMPs, Butler-IMPs en officiële WBF Victory Point-schalen. | Sessie 131 |
| **T4** | Round Robin & Swiss Pairing Engine | Halve/hele competitie én dynamische Zwitserse paringen op basis van tussentijdse VP-standen zonder herhalingswedstrijden. | Fase T1 & T3 |
| **T5** | Wedstrijdleider-console (TD-mode) | Deelnemers-/lijnenbeheer, snelle tafelinvoer (Bridgemate-stijl), arbitrale scores (Law 12) en strafpunten. | Fase T3 & T4 |
| **T6** | Officiële Export & Publicatie | Exporteren van volledige zittingen en uitslagen naar `.rrs`, `.pbn` (`[ScoreTable]`) en `.csv`. | Fase T5 |

---

## Detailuitwerking per Fase

### Fase T1 — Uniforme Loopschema-abstractie
* **Doel:** Voorkomen dat geïmporteerde schema's en ingebouwde TypeScript-generatoren naast elkaar leven met verschillende datastructuren.
* **Taken:**
  - Definieer `MovementSchedule` als centrale interface voor alle bewegingstypes.
  - Schrijf adapters voor de bestaande Mitchell-, Howell- en NBB Multiplex-generatoren zodat zij exact hetzelfde formaat opleveren als `loopschemaImporter.ts`.
  - Toon zowel gegenereerde als geïmporteerde schema's in één uniform bewegingsoverzicht (per ronde én per tafel).

### Fase T2 — Naspelen vanuit Paar-perspectief ($\text{NZ} \leftrightarrow \text{OW}$)
* **Doel:** Een echte Howell- of Multiplex-zitting bord voor bord naspelen vanuit de stoel van één gekozen paar.
* **Taken:**
  - Voeg paarselectie toe aan het toernooischerm (*"Speel mee als Paar X"*).
  - Laat de speeltafel bij elk bord controleren of Paar X in die ronde $\text{NZ}$ of $\text{OW}$ speelt, en roteer de weergave zodat de gebruiker altijd onderaan zit.
  - Koppel de biedsystemen van eigen paar en tegenstanders dynamisch op basis van de actuele lijn in die ronde.
  - Bereken de behaalde score vanuit het perspectief van Paar X en vergelijk met de frequentiestaat.

### Fase T3 — Uitbreiding Scoring-engine (IMPs & Victory Points)
* **Doel:** Naast clubparen (Matchpoints %) ook viertallen en IMP-paren kunnen doorrekenen.
* **Taken:**
  - Implementeer `berekenCrossImps` en `berekenButlerImps` (met optie om hoogste/laagste datumscore te schrappen).
  - Implementeer de officiële WBF-conversietabel van IMP-verschil naar Victory Points ($\text{VP}$, schaal $20 - 0$) afhankelijk van het aantal spellen per wedstrijd.
  - Voeg een keuzeschakelaar voor de scoringmethode toe aan de toernooi-instellingen.

### Fase T4 — Round Robin & Swiss (Zwitsers) Pairing Engine
* **Doel:** Ondersteuning voor grotere toernooien en competities waarin paringen afhangen van tussentijdse resultaten.
* **Taken:**
  - Voeg `status` (`gepland` / `actief` / `afgerond`) toe aan toernooironden.
  - Implementeer een deterministische Round Robin-generator (voor zowel even als oneven aantal paren/teams).
  - Bouw de `SwissPairingEngine`: sorteert teams/paren na elke afgeronde ronde op VP-totaal, voorkomt dubbele ontmoetingen en wijst tafels en spelsets toe voor de volgende ronde.

### Fase T5 — Wedstrijdleider-console (TD-mode)
* **Doel:** MyBridge bruikbaar maken als primaire wedstrijdleidingstool op een clubavond of toernooi.
* **Taken:**
  - Bouw een beheerweergave voor lijnen (A/B/C), parenlijst en starttafels.
  - Maak een snelle tafelinvoer-modus (*Spel, Contract, Leider, Slagen*) naast het digitaal uitspelen van kaarten.
  - Ondersteun arbitrale scores (Law 12 percentages zoals $60\%/40\%$, $\text{A+}/\text{A-}$) en strafpunten per paar/team.

### Fase T6 — Officiële Export & Publicatie
* **Doel:** Volledige uitwisselbaarheid terug naar bestaande bridge-ecosystemen en clubwebsites.
* **Taken:**
  - Bouw een `.pbn`-exporter die spelverdelingen, spelerstags en de berekende `[ScoreTable]` wegschrijft.
  - Bouw een `.rrs`- en `.csv`-exporter voor directe publicatie richting NBB-uitslagen.