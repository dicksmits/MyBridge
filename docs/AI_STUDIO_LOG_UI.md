# AI Studio Log UI & Wensenlijst

Statusoverzicht van UI-verbeteringen en wensen voor MyBridge.

---

### Kaartentafel
- [x] **Spelhistorie & Routing (Sessie 72)**: Spelselector dropdown, analyse-banner, 4-handen weergave, slagenverloop component (WBF Law 44).
- [x] **DDS-Tabel & Optimaal Contract (Sessie 73)**: Verhuizing van ruwe DDS-tabel van Speeltafel naar Kaartentafel. Weergave van Deal Par, NZ optimum en OW optimum.
- [x] **Dynamische Kaartmarkering & DDS-link (Sessie 74)**:
  - Micro-badges op speelbare kaarten met DDS-slagenverwachting (`=9`, `-1`).
  - Visuele highlighting van optimale kaarten vs. uitschot (slagenverlies).
  - Hover- en selectie-tooltips met min-max slagenverwachting conform WBF Law 44/45.
  - Dynamische interactieve kaartinspectie-banner op de Kaartentafel.
- [x] **Volwaardige PBN Export (Sessie 80)**:
  - Export van complete spellen inclusief volledige veiling (`[Auction]`) en alle gespeelde slagen (`[Play]`).
  - Geïntegreerd op het Kaartenscherm via "Exporteer naar PBN" knoppen.
- [x] **Import- & BestandsHub (Sessie 80)**:
  - Globale PBN-knop omgevormd tot "Importeer Spel" / BestandsHub.
  - Oude export-tab verwijderd uit de globale modal; gefocust op universele import van bridge-bestanden (PBN 2.1, BBO LIN & Dealmaster Pro DLM).
- [x] **Claim-Logica & DDS-Adjudicatie (Sessie 88 — WBF Law 68–71)**:
  - Interne Alpha-Beta DDS-adjudicator voor partiële deals (`claimEngine.ts`).
  - Claim-knop in de actiebalk van de speeltafel en `ClaimModal` voor menselijke claims/concessies.
  - Automatische detectie van robot-claims voor waterdichte resterende slagen.
  - Vlugge afhandeling van slagen en toekenning op de Speeltafel en ScoreScreen.

### Toernooi & Training
- [x] **Educatief Meespelen met Historische Toernooien & Frequentiestaten (Sessie 83)**:
  - Trainingsmodus met RRS simultaantoernooien (o.a. Roy René Simultané 08).
  - Score-invoer met interactieve matchpuntevaluatie en bepaling van behaalde MP % en rang.
  - Officiële frequentiestaattabel met visuele highlight.
  - Educatief commentaar met geformatteerde bridgesymbolen (♠, ♥, ♦, ♣).
- [x] **Interactief Meespelen, Rolling Percentage & Downloadfunctie (Sessie 84)**:
  - Actief meespelen vanuit Zuid met live voortschrijdend gemiddelde (rolling percentage) en kwalitatieve prestatieduiding.
  - Vaste rolling percentage header banner met sessie-statistieken en hersteloptie.
  - Interactief borden-grid met kleurgecodeerde speelstatussen (Gespeeld vs Open).
  - Directe "Speel aan Kaartentafel"-koppeling met overdracht van handverdeling en contract naar het Kaartenscherm.
  - Downloadfunctionaliteit voor export naar multi-board PBN 2.1 (.pbn), JSON (.json) en origineel RRS (.rrs).
- [x] **Spoiler-Vrije Toernooimodus & Afgeschermde Frequentiestaten (Sessie 85)**:
  - Frequentiestaten, educatieve toelichtingen en matchpoint-scores blijven strikt afgeschermd met de spoiler-afscherming banner voor open borden.
  - Automatische onthulling van de uitslag, het MP% en het commentaar zodra de score van een bord is opgeslagen.
  - Handmatige onthuloptie ("Toon toernooi-uitslag toch") voor spelers die een bord puur naslagmatig willen bekijken.
- [x] **Integratiebrug Speeltafel & Toernooischerm (Sessie 86)**:
  - Automatische overdracht van scores en contracten vanuit de Speeltafel (`GameTable`) naar het toernooischerm (`TournamentTraining`).
  - ScoreScreen actieknop "Terug naar Toernooioverzicht" voor naadloze terugkeer met bijgewerkt rolling percentage.
  - Behoud van de actieve bord-index en voortgangs-state over tabswitches.
- [x] **DDS-Fallback Motor & PBN Toernooifunctie (Sessie 87 — Afronding Pijler)**:
  - Automatische detectie of een geladen toernooibestand (bijv. pure PBN-handenimport) officiële frequentiestaten heeft.
  - Naadloze overschakeling naar de DDS-benchmark bij afwezigheid van RRS-tabellen, inclusief DDS Par-score vergelijking en optionele `dds-benchmark-card`.
  - Universele PBN-toernooifunctie `createHistoricalTournamentFromPbn`.
- [x] **Multi-board PBN/RRS Import naar Toernooimodus & Bordenaantal-keuze (Sessie 87 Extensie)**:
  - Bij import van multi-board PBN/RRS/LIN/DLM bestanden toont de ImportHub opties voor "Open in Toernooimodus" en "Speel Bord 1 aan Speeltafel".
  - Geïmporteerde toernooien worden direct in `TournamentView` geladen met bordenaantal-selector (12, 16, 20, 24, 28, 32, 40 spellen) en automatische DDS-par benchmark evaluatie.

### Scenario Composer & Generator
- [x] **Hand & Scenario Composer Engine (Sessie 90)**:
  - Constraint solver motor (`handComposerEngine.ts`) voor generatie van valide 52-kaarten deals op basis van HCP marges, kleurlengten per speler en gefixeerde sleutelkaarten.
  - Twee-traps constraint solving (random sampling + intra-suit HCP-swaps) voor bliksemsnelle verwerking (< 50 ms).
  - Volledige testdekking en voorbereiding voor de UI Scenario Composer interface.
- [x] **Composer UI & Preview Scherm (Sessie 91)**:
  - Visueel componeerscherm (`HandComposer.tsx`) met windrichting-tabs (Noord, Oost, Zuid, West), HCP-marges en min/max kleurlengte-invoer.
  - Klikbare kaartfixatie-matrix voor sleutelkaarten met visuele speler-badges (`Z`, `N`, `O`, `W`).
  - Vierhanden preview layout met directe actieknoppen "Speel aan Speeltafel" en "Bekijk op Kaartentafel".
  - Geïntegreerd via de "Scenario Composer" navigatietab in de applicatie-header.
- [x] **Directe Kaartentafel-Bridge & Evaluatie (Sessie 92)**:
  - Prominente startknop "Start Speel-/Biedsessie met dit bord" in de HandComposer preview.
  - Automatische achtergrond-initialisatie van Double Dummy Solver (DDS), par-score en optimaal contract voor de gecomponeerde deal.
  - Naadloze overdracht van de deal naar de actieve speeltafel en kaartentafel voor bieden, spelen en claimen.







