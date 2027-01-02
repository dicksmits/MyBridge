# MyBridge — Sessielog

> Chronologisch en append-only voor sessie 1–93 (één regel onderaan; vanaf 94 zie docs/sessions/). Alle sessies zijn afgerond, tenzij de opmerking anders zegt.
> Besluiten en uitgebreide verslagen staan in `DECISIONS.md`. Een samenvatting van de huidige staat staat in `docs/HANDOFF.md`.

## Vroege sessies (nummering niet vastgelegd)

| Onderwerp                                                         | Tests | Opmerking                                     |
| ----------------------------------------------------------------- | -----:| --------------------------------------------- |
| Scaffolding (Vite + React + TypeScript + Vitest)                  | –     | Werkend                                       |
| Kaart-types en handevaluatie (HCP, lengtepunten, evenwichtigheid) | 10    |                                               |
| Shuffle met CSPRNG + FNV-1a audit (BigDeal v2.0 / WBF Law 6E4)    | 12    |                                               |
| Biedmotor en contractextractie                                    | 10    |                                               |
| Refactor `Bieder` → `Speler` in alle files                        | –     | Sed-refactor uitgevoerd, imports gecorrigeerd |
| Slagenspel                                                        | 13    |                                               |
| Scoring                                                           | 28    |                                               |
| Importers (PBN/LIN/RRS)                                           | 6     | PBN ✅; LIN/RRS ⬜ in behandeling               |
| Law 78: MP en IMP scoring                                         | 18    |                                               |

## Genummerde sessies

| Sessie | Onderwerp                                                                                                            | Tests      | Opmerking                                                                                  |
| ------:| -------------------------------------------------------------------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------ |
| 12     | PBN Play-record parser                                                                                               | 17         |                                                                                            |
| 13     | PBN Play parser integratie                                                                                           | –          |                                                                                            |
| 14     | IMP en Matchpoint (Law 78)                                                                                           | 42         |                                                                                            |
| 15     | Cross-IMP per bord (Law 78D)                                                                                         | –          |                                                                                            |
| 16     | Butler scoring (NBB-methode, Law 78D)                                                                                | 48         |                                                                                            |
| 17     | Multi-bord aggregatie (wedstrijd-sommatie)                                                                           | 17         |                                                                                            |
| 18     | VP-conversie                                                                                                         | 22         |                                                                                            |
| 19     | Double dummy integratie                                                                                              | 14         |                                                                                            |
| 20     | Zwitserse toernooi-indeling (Swiss Pairing Engine)                                                                   | 14         |                                                                                            |
| 21     | Zwitserse toernooi-orchestratie (Swiss Pairing Engine)                                                               | 12         |                                                                                            |
| 22     | Round Robin toernooi-indeling                                                                                        | 10         |                                                                                            |
| 23     | Round Robin toernooi-orkestratie                                                                                     | 15         |                                                                                            |
| 24     | Paren-schema's (Mitchell-beweging)                                                                                   | 10         |                                                                                            |
| 25     | Paren-schema's (Howell-beweging), 3 en 4 tafels                                                                      | 12         |                                                                                            |
| 26     | Parenwedstrijd-orkestratie (matchpoints, frequentiestaten en percentages)                                            | 12         |                                                                                            |
| 27     | End-to-end integratie van parenwedstrijden (beweging en scoring)                                                     | 15         |                                                                                            |
| 28     | Opheffen UI-bevriezing en start UI-fundering                                                                         | –          | React-basis staat, 6 `src/ui`-files                                                        |
| 29     | Interactieve biedbox (bidding box en veiling-UI)                                                                     | 4          |                                                                                            |
| 30     | Interactieve speeltafel en slagenspel                                                                                | 5          |                                                                                            |
| 31     | Fix dubbele kaarten en state sync in PlayTable                                                                       | 8 (+3)     |                                                                                            |
| 32     | Automatische overgang van biedbox naar speeltafel                                                                    | 4          | Bugs; gecorrigeerd in 33                                                                   |
| 33     | Correctie: automatische overgang van biedbox naar speeltafel                                                         | 8 (4+4)    |                                                                                            |
| 34     | DDS-integratie in speeltafel: fase 1 (architectuur en bridge-dataomzetting), fase 2 (solver wrapper, WebAssembly/JS) | 24 (14+10) |                                                                                            |
| 35     | DDS: fase 3 (asynchrone state), fase 4 (UI-integratie)                                                               | 13 (8+5)   | Pure TypeScript-implementatie (traag)                                                      |
| 36–37  | DDS: Bo Haglunds C++-implementatie (snel), TS-implementatie als fallback als WASM ontbreekt                          | 29 (24+5)  | Boom uitgebreid; huidige versie in `docs/tree.txt`                                         |
| 38     | PBN-bestand import- en exportinterface                                                                               | +6         |                                                                                            |
| –      | Architectuurbesluit: groeien van engine/UI naar volwaardig bridgetoernooisysteem                                     | –          | Zie `docs/Architectuur deel 2.md`                                                          |
| 39     | De Speler-interface (`Speler`, `MensSpeler`, `RobotSpeler`)                                                          | 14         |                                                                                            |
| 40     | Fundament: gelaagde AI-pipeline voor de robot (afspel)                                                               | 14         |                                                                                            |
| 41     | Koppeling WASM DDS-solver aan laag 3 van de AI-pipeline                                                              | 7          |                                                                                            |
| 42     | De centrale speeltafel en game loop (engine)                                                                         | 8          |                                                                                            |
| 43     | Koppeling van de biedfase aan de UI (bidding box)                                                                    | 6          |                                                                                            |
| 44     | Koppeling van de speelfase en handweergave aan de UI                                                                 | 9          |                                                                                            |
| 45     | Visuele herindeling speeltafel (WBF Art. 65) en flexibel rollenbeheer                                                | 4          | Met bugs; gerepareerd in 46                                                                |
| 46     | Bugfixes: kaartzichtbaarheid en dichte kaarten conform WBF-regels (Law 16, 41D, 45A/B)                               | 5          |                                                                                            |
| 47     | Configureerbare slagpauze (WBF Art. 65), eindscherm en scoretelling (Law 77/78)                                      | 6          |                                                                                            |
| 48     | Bugfixes en UI-stabilisatie (nasleep sessie 47)                                                                      | 4          |                                                                                            |
| 49     | Slagdelay-naleving OW, vaste spelende handen N&Z, zuivere slagentellers                                              | 5          |                                                                                            |
| 50     | Handevaluatie en natuurlijke basisbiedingen (met Goren- en Zar-lessen)                                               | 12         |                                                                                            |
| 51     | De biedcontext en volgorde-afhandeling (reacties op opening)                                                         | 17         |                                                                                            |
| 52     | De 3-laags datastructuur en UI-koppeling                                                                             | 8          |                                                                                            |
| 53     | Essentiële conventies: Stayman 2♣ en Jacoby Transfers (2♦/2♥)                                                        | 10         |                                                                                            |
| 54     | Competitief bieden en tussenbiedingen (LHO/RHO-context)                                                              | 13         |                                                                                            |
| 55     | Tactische heuristieken (kwetsbaarheidstactiek en preempts)                                                           | 11         |                                                                                            |
| 56     | Integratie bied-AI met de speeltafel en biedbox                                                                      | 5          |                                                                                            |
| 57     | Plan de campagne, iteratie 1: speeltafel stabilisatie en rust                                                        | 5          | Plan voor sessies 57–61: visuele rust, bied-analyse, personalisatie                        |
| 58     | Iteratie 2: gecomprimeerde biedbox en overzicht                                                                      | 5          |                                                                                            |
| 59     | Iteratie 3: het bied-analysescherm (popup)                                                                           | 10         |                                                                                            |
| 60     | Iteratie 4: voorkeuren, taal en sorteervolgorde                                                                      | 10         |                                                                                            |
| 61     | Iteratie 5: kaartbeelden kiezen en consistente naamgeving                                                            | 7          |                                                                                            |
| 62     | Bugfix biedmotor: Zwakke Twee en openingslogica                                                                      | 5          |                                                                                            |
| 63     | Ergonomie: slagdelay met bevestigingsoptie en OW-spelweergave                                                        | 6          |                                                                                            |
| 64     | Afspel-AI: derde-man-logica versterken                                                                               | 8          |                                                                                            |
| 65     | DDS-doorlichting, WASM-verificatie en leider-symmetrie                                                               | 10         |                                                                                            |
| 66     | AI-afspel: handentelling (veiling-prior) en plan van aanpak (DDS dummy-analyse)                                      | 6          |                                                                                            |
| 67     | Afspel/tegenspel-AI: voorkomen onnodig (onder)troeven en weggooien vuiltjes (BUGS.md)                                | 5          |                                                                                            |
| 68     | Modulaire biedconventies en het informatiedoublet (Response Tree-architectuur)                                       | 9          |                                                                                            |
| 69     | Migratie van alle biedconventies naar Response Tree-architectuur en conventie-inventarisatie                         | 33         |                                                                                            |
| 70     | Modulaire conventie: de Vierde Kleur (mancheforcing wachtbod)                                                        | 11         |                                                                                            |
| 71     | De Muiderbergse 2♥- en 2♠-opening en response trees                                                                  | 20         |                                                                                            |
| 72     | Kaartentafel als analyse- en evaluatiehub: spelhistorie en routing                                                   | 8          |                                                                                            |
| 73     | Kaartentafel analysehub: DDS-tabel en optimaal contract                                                              | 9          |                                                                                            |
| 74     | Kaartentafel Analysehub: Dynamische Kaartmarkering & DDS-link                                                        | 7          |                                                                                            |
| 75     | Verdedigende Conventies tegen 1SA: Landy & DONT                                                                      | 11         |                                                                                            |
| 76     | Multi Landy & Tussenbiedingen na 1SA                                                                                 | 10         |                                                                                            |
| 77     | Lebensohl na een 1SA-opening (Fase 1: Het 2NT Wachtbod & Zwakke Biedingen)                                           | 10         |                                                                                            |
| 78     | Lebensohl na een 1SA-Opening (Fase 2: Mancheffuncties, Stoppers & 3SA)                                               | 12 (10+2)  |                                                                                            |
| 79     | Stoorgedrag en Lebensohl na Zwakke Twee-Openingen                                                                    | 6          |                                                                                            |
| 80     | Volwaardige PBN Export vanaf het Kaartenscherm<br/>Uitbreiding — Import- & BestandsHub                               | 5          | PBN knop in headeromgevormd tot Spel import knop als extra activiteit in 80                |
| 81     | Uitbreiden Importers voor .lin, .dlm & .rrs (inclusief test fixture)                                                 | 5          |                                                                                            |
| 82     | Stroomlijnen Kaartenscherm als Analysehub (DDS & Naspeel-ergonomie)                                                  | 4          |                                                                                            |
| 83     | Educatief Meespelen met Historische Toernooien & Frequentiestaten                                                    | 7          | Onaf                                                                                       |
| 84     | Interactief Meespelen (Zuid), Rolling Percentage & Downloadfunctie                                                   | 8          | Sessie 83 afgemaakt                                                                        |
| 85     | Volledige Spoiler-Vrije Toernooimodus & Bordlimiet Selectie                                                          | 17         | Missende functionaliteit spelen van tournooien                                             |
| 86     | Integratiebrug tussen Kaartentafel en Toernooischerm                                                                 | 6          | fixed voor .rrs                                                                            |
| 87     | Integratiebrug, Voortgang & DDS-Fallback voor Toernooien Voltooid                                                    | +3, +2     | Sessie 87 uitgebreid met link naar import (zo dat je daadwerkelijk tournooidata kan laden) |
| 88     | Claim-Logica & DDS-Adjudicatie aan de Kaartentafel                                                                   | 7          |                                                                                            |
| 89     | Integratie van NBB Biedregels (Herbieding van de Openaar, lesbrief Groen 1)                                          | 8          |                                                                                            |
| 90     | De Engine & Constraint Solver voor de Hand & Scenario Composer                                                       | 4          |                                                                                            |
| 91     | De Composer UI & Preview Scherm voor Hand & Scenario's                                                               | 4          |                                                                                            |
| 92     | Directe Kaartentafel-Bridge & Evaluatie vanuit de Composer                                                           | 3          |                                                                                            |
| 93     | Single Source of Truth voor Sectie B (PROTOCOL.md -> SECTIE_B.md)                                                    | 9          |                                                                                            |

## Sessies vanaf 94 (gegenereerd)

Niet handmatig bewerken: wordt gegenereerd uit docs/sessions/ met npm run docs.

<!-- BEGIN GENERATED SESSIONS -->
| Sessie | Onderwerp | Domein | Tests | Opmerking |
| ------:| --------- | ------ | -----:| --------- |
| 94 | Sessie-records in docs/sessions/ en automatische generatie van SESSIONS.md | process | 28 | – |
| 95 | Migratie en categorisatie van besluiten 36–94 naar domeinbestanden in docs/decisions/ | process | 18 | – |
| 96 | Decentrale besluitvorming via sessierecords en opheffing van DECISIONS.md | process | 26 | – |
| 97 | Dynamische claim-slider en restrictie aan de Kaartentafel | ui | 9 | – |
| 98 | Integratie van NBB Biedregels (Herbieding van de Antwoordende Hand) | bidding-ai | 15 | – |
| 99 | Integratie van NBB Biedregels (Volgbiedingen en Antwoorden) | bidding-ai | 13 | – |
| 100 | Integratie van NBB Biedregels (Informatiedoublet en 1SA-volgbod) | bidding-ai | 14 | – |
| 101 | UI Bugfixes: Renonce-weergave en Kaartentafel Dim-Logica | ui | 3 | – |
| 102 | Inspection & Traceability Suite (Biedarchitectuur Fase 1) | bidding-ai | 8 | – |
| 103 | Inspection & Traceability Suite (Fase 2: Bidding Inspector & UI-integratie) | ui | 5 | – |
| 104 | Inspection & Traceability Suite (Fase 2: ZAR-integratie & Bidding Inspector) | bidding-ai | 2 | – |
| 105 | Inspection & Traceability Suite (Afronding Bied-transparantie & Rule Catalogus) | ui | 5 | – |
| 106 | Root-Cause Analyse Biedengine & Single Source of Truth voor Tracing (Alleen Analyse) | bidding-ai | 0 | – |
| 107 | Inspection & Traceability Suite (Single Source of Truth & Fix Non-Opening Pas) | bidding-ai | 3 | – |
| 108 | Biedmotor: 1SA-Verdedigingsconventies (Landy, Multi-Landy, DONT) Strikt op 1SA-Opening | bidding-ai | 4 | – |
| 109 | Biedmotor & Traceability: NBB Groen Lesbrief 5 (Slem bieden) | bidding-ai | 12 | – |
| 110 | Biedmotor & Traceability: NBB Blauw Lesbrief 1 (Reverse bieden) | bidding-ai | 10 | – |
| 111 | Fase 3: Card Play Tracing & Inspector (Stap 3A: Kern-datamodel, CardPlayRuleCatalog en Engine-tracing) | play-ai-dds | 13 | – |
| 112 | Fase 3: Card Play Tracing & Inspector (Stap 3B: Store-koppeling, Signaleer-instelling & Card Play Inspector UI) | play-ai-dds | 9 | – |
| 113 | Datakoppeling & Nakaarten-state: Volledige Bied- & Afspel-traces achteraf, Slag-replay & DDS-zichtbaarheid | play-ai-dds | 7 | – |
| 114 | Visuele Overhaul van scherm "Analyse" & Gekleurde N–O–Z–W Slagentabel | ui | 5 | – |
| 115 | Analyse-scherm UX Overhaul — Stabiele Speeltafel, Speler-modus & DDS-badges op Kaartafbeeldingen | ui | 4 | – |
| 116 | Hotfix Analyse-scherm — Startpositie, Sluitende Synchronisatie & DDS-Consistentie | ui | 10 | – |
| 117 | Hand- en Spelrotaties & Zitplaatswissel in de Hand & Scenario Composer | ui | 12 | – |
| 118 | NBB '93 Multiplex Loopschema's voor Parenwedstrijden (8, 10, 12, 14 & 16 paren) | engine | 6 | – |
| 119 | Robot Afspel-Heuristieken — SA-Speelplan (Vaste Slagen, Werkkleur, Ophouden & Snijden) | engine | 1 | – |
| 120 | Afspeelregels UI Uitbreiden (SA-Speelplan NBB Groen 9) & Transparante Robot-Toelichting | ui | 2 | – |
| 121 | Subproject Biedsystemen (Fase 1a) — Audit & Inventarisatie van Biedregels, Families en Beheerscherm | engine | 0 | – |
| 122 | Subproject Biedsystemen (Fase 1b) — Opschoning & Consolideren Bied-engine en Beheerscherm | engine | 3 | – |
| 123 | Subproject Biedsystemen (Fase 2) — JSON-Schema, Generieke ConditionEvaluator & Validator | engine | 5 | – |
| 124 | Subproject Biedsystemen (Fase 3a) — Migratie Openingen, Antwoorden & Basissystemen naar JSON | engine | 4 | – |
| 125 | Subproject Biedsystemen (Fase 3b) — JSON Bibliotheekuitbreiding, Engine-koppeling & Deal-integriteit Hotfix | engine | 8 | – |
| 126 | Subproject Biedsystemen (Fase 4) — Competitief bieden, herbiedingen, zwakke openingen & UI-koppeling | engine | 13 | – |
| 127 | Subproject Biedsystemen (Fase 5) — Migratie van reverse, vierde kleur, Lebensohl en Multi-Landy naar pure JSON | engine | 11 | – |
| 128 | Subproject Biedsystemen (Fase 6) — Volledige JSON-migratie, DONT & Opruiming Legacy | engine | 7 | – |
| 129 | Subproject Biedsystemen (Fase 7) — Externe opslag gebruikerssystemen, JSON import/export & NZ/OW-profielen | engine | 9 | – |
| 130 | Subproject Biedsystemen (Fase 8) — Herontwerp ConventionManagerView (5-fasen systeemkaart, visuele editor & conflictdetectie) | ui | 7 | – |
| 131 | Import-routing & Toernooischerm ontsluiten voor PBN ([ScoreTable]) en LIN naast RRS | import-export | 8 | – |
| 132 | Loopschema-Importer ondersteunen voor het NBB-rekenprogramma formaat en JSON | import-export | 7 | – |
| 133 | Lichtgewicht i18n-fundament (NL/EN/FR) & taalafhankelijke bridge-notatieformatters | ui | 12 | – |
| 134 | Perspectief-bugfix bij biedregelmatching, Single-Dummy Robot-Claims (WBF Law 68) & DDS slag-consistentie | play-ai-dds | 16 | – |
| 135 | Exacte Partiële / Eindspel DDS Solver & Analysetafel-fix (2♥ door Noord) | play-ai-dds | 2 | – |
| 136 | Laatste slag (slag 13) zichtbaar houden op de Speeltafel vóór het resultaatscherm | ui | 5 | – |
| 137 | Biedsystemen Overzicht, 6-Hoofdstukken Systeemkaart, PDF & Conventie-JSON-Editor | ui | 8 | – |
| 138 | Universele NBB Zitting Importer CLI onder examples/nbb-zitting-importer | import-export | 13 | – |
| 139 | Vite/Rollup browser-build compatibiliteit voor dds_web_wasm.js en ddsLoader.ts | play-ai-dds | 3 | – |
| 140 | Productie-CSS importvolgorde borgen in src/main.tsx en src/index.css | ui | 2 | – |
| 141 | TS5097 fix voor App-import zonder .tsx-extensie in src/main.tsx | ui | 1 | – |
| 142 | Electron desktop-wrapper en multi-platform test-build workflow (Linux/Windows/macOS) | process | 6 | – |
| 143 | Voorkom automatisch publiceren door electron-builder in CI via publish: [] en --publish never | process | 0 | – |
| 144 | Aparte Engelse en Franse README-versies (README.en.md en README.fr.md) | process | 3 | – |
| 145 | Vier universele slem-conventies (RKCB, Klassiek Blackwood, Avarelli en Gerber) | bidding-ai | 12 | – |
| 146 | Exclusieve 2-openingen (Zwakke Twee, Semiforcing 2♦ + Ogust, Muiderberg) en RKCB Queen Ask verfijning | bidding-ai | 7 | – |
| 147 | Exclusieve Preëmpts (Normaal vs. Agressief volgens Regel van 2 en 3) | bidding-ai | 7 | – |
| 148 | Modulair SA-Complex, Exclusieve Keuzegroepen & Secundaire ACOL-presentatie | bidding-ai | 11 | – |
| 149 | Modulaire 1-Openingsstijlen, Montreal 4432, Zar-herbiedingen & Vervolg-keuzegroepen | bidding-ai | 14 | – |
| 150 | Modulaire Doublet-conventies & Exclusieve 1SA-Verdediging | bidding-ai | 11 | – |
| 151 | Volgbiedingen, Zwakke/Intermediate Sprongvolgbiedingen, Michaels/Ghestem & Lebensohl | bidding-ai | 9 | – |
| 152 | Extern Biedsysteem Bridge TV (v1.12) Deel 1 — Basis, 1♣ Amersfoort & Inverted Minors | bidding-ai | 6 | – |
| 153 | Extern Biedsysteem Bridge TV (v1.12) Deel 2 — Submap, README & 1♥/1♠ + 2/1 + Checkback + Lebensohl | bidding-ai | 3 | – |
| 154 | Extern Biedsysteem Bridge TV (v1.12) Deel 3 — SA-Complex, Smolen, Zwakke 2 met Kortheidsvraag, Preëmpts & Gambling 3SA | bidding-ai | 3 | – |
| 155 | Extern Biedsysteem Bridge TV (v1.12) Deel 4 — Slem, Verdedigend Bieden, Landy, Michaels, Lebensohl na Zwakke 2 & Afronding README | bidding-ai | 3 | – |
| 156 | Browser- en Platform-Agnostische Profiel- & Voorkeurenopslag (IndexedDB + LocalStorage + Profiel Backup/Herstel) | import-export | 4 | – |
| 157 | Bugfix & Logging in BUGS.md — Extern Biedsysteem naar Speeltafel & "Terug naar toernooi"-knop Alleen bij Actief Toernooi | ui | 2 | – |
| 158 | Bugfix & Logging in BUGS.md — Bidding Inspector (Traceability) Toont Actief Extern/Custom Biedsysteem Niet | ui | 2 | – |
| 159 | Training / Learning Modus — Schakelaar, Hint-knop & Undo | ui | 3 | – |
| 160 | Herstructurering Navigatie, Start-Hub & Gebruikersstromen (4 Pijlers + Over/Info) | ui | 3 | – |
| 161 | Codebase Audit — Afspeel-/Tegenspel-AI, Seinsystemen & Niet-Modulaire Restanten | play-ai-dds | 0 | – |
| 162 | Modulaire Uitkomst- & Seinafspraken in het Biedsysteem & Verwijderen uit Voorkeuren | play-ai-dds | 6 | – |
| 163 | Tegenspel-AI en Systeemkaart Integratie - Uitbreiding Seinstijlen (incl. Oneven=Aan) | play-ai-dds | 3 | – |
| 164 | Codebase Opschoning - Verwijderen Dode Procedurele Biedfuncties uit biddingEngine.ts | bidding-ai | 0 | – |
| 165 | Herstel Sessies 162, 163 en 164 — Modulaire Uitkomsten, Seinsystemen & Spec 03 Preëmpts | play-ai-dds | 13 | – |
| 166 | Heruitvoering Codebase Audit (Opdracht 161) na Modulaire Uitkomsten, Seinsystemen & Opschoning | play-ai-dds | 0 | – |
| 167 | Beter Afspelen (Leider) — Koppeling SA-Speelplan (Hold-up), Deblokkeren & Entreebeheer | play-ai-dds | 6 | – |
| 168 | Beter Tegenspelen (Verdediging) — Dummy-Inzicht, Tellen & Verdedigend Ophouden, en Smith-Echo | play-ai-dds | 5 | – |
| 169 | Bugfix BUG-169 — Duidelijke knopteksten & herstel i18n-namespace in sectie Profiel & Voorkeuren Backup | ui | 1 | – |
| 170 | Opdracht 169 — UI-Opschoning (Prio 2): Wedstrijdregels, Vaste vs. Gekloonde Systemen & Korte/Lange PDF | ui | 8 | – |
| 171 | Opdracht 171 — UI-Verbeteringen (Prio 3): Dummy Troefpositie (WBF Law 41D), Grotere Kaarten Zuid bij Bieden & Compact Toernooischerm | ui | 9 | – |
| 172 | Opdracht 172 — UI-Verbeteringen (Prio 3): Licht / Donker / Systeem Thema's & Handwerkplaats / PBN-Editor | ui | 6 | – |
| 173 | Opdracht 173 — UI-Afronding (Prio 4 & 5): Kaartentafel Slagenverloop, DDS-Labels & PBN Robot-Tags | ui | 4 | – |
| 174 | Opdracht 174 — Compact Handenoverzicht op de Analysetafel (Kaartentafel): N en Z op Eén Rij & Waaier bij O/W | ui | 3 | – |
| 175 | Opdracht 175 — Voorbeeldsysteem "Modern Standard Precision" (Sterke 1♣) met 3-Talige Attributie (NL / EN / FR) naar C.C. Wei | bidding-ai | 9 | – |
| 176 | Opdracht 176 — Centrale Examples Registry & Direct Inladen/Downloaden over HTTPS | import-export | 5 | – |
| 177 | Opdracht 177 — Viertallen (IMP-Telling): Kamervergelijking & Bieden aan Speeltafel | tournaments | 5 | – |
| 178 | Opdracht 178 — Lokale .rrs-Bestandslader & Parser om Toernooibestanden te Testen | import-export | 5 | – |
| 179 | Standalone CLI-Lader & Parser-Validator voor Ko Vijn .rrs-Bestanden | import-export | 5 | – |
| 180 | Opdracht 180 — Spelgeschiedenis (Hand History) & 1-Klik Debug-Export | ui | 6 | – |
| 181 | Opdracht 181 — RRS-Aanbevelingen (Biedverloop, Uitkomst & Max Resultaat) in Toernooioverzicht | tournaments | 8 | – |
| 182 | Opdracht 182 — Bescheiden Ko-fi Steunknop & Credits/Bronvermeldingen Toevoegen | ui | 4 | – |
| 183 | Opdracht 183 — Developer Trace-Switch & Biedmotor-Inspector (BiddingTrace) | bidding-ai | 4 | – |
| 184 | Opdracht 184 — Fix DDS-Uitkomer tijdens Afspel & Chronologische Slagvolgorde in PBN-Export | play-ai-dds | 5 | – |
| 185 | Opdracht 185 — Duplimate .dlm-Parser & Importer Implementeren | import-export | 5 | – |
| 186 | Opdracht 186 — Butler-Telling (Datumscore & IMP-Uitslag) Herstellen en Zichtbaar Maken in Toernooien | tournaments | 5 | – |
| 187 | Opdracht 187 — Fix DDS-Berekening tijdens Lopende Slagen (currentTrick & first Seat-Mapping) | engine | 2 | – |
| 188 | Opdracht 188 — UI Opschonen: Geen Trace-UI in Speler/Trainer, Dubbele Developer-Gate, Korte Trainermodus & Alleen Alert-Uitleg aan Tafel | ui | 3 | – |
| 189 | Opdracht 189 — JSON-Biedsysteem NBB Standaard Hoog als Vast Ingebouwd Biedsysteem | bidding-ai | 22 | – |
| 190 | Opdracht 190 — Fix Oneindige Loop in DDS Claim-Arbiter & Regressietest Board 4 | play-ai-dds | 4 | – |
| 191 | Opdracht 191 — JSON-Biedsysteem NBB Standaard Hoog voor clubspelers | bidding-ai | 17 | – |
| 192 | Opdracht 192 — Audit Afspel-AI: Kaarttelling, Troefgeheugen & Gespeelde Sleutelkaarten | play-ai-dds | 4 | – |
| 193 | Opdracht 193 — Afspel-AI Vervolgstap: Dynamische Kaarttelling & Verdedigende Meesterkaarten | play-ai-dds | 4 | – |
| 194 | Opdracht 194 — Afspel-AI Afronding Audit: Dynamische Vaste-Slagentelling in saSpeelplan & planVanAanpak | play-ai-dds | 3 | – |
| 195 | Opdracht 195 — Afronding Afspel-AI (Stap 3) & Speelplan-Inspectie in Developer-Modus | play-ai-dds | 4 | – |
| 196 | Opdracht 196 — Modulaire Conventie Multi 2♦ & Instelbare Sub-Opties (Biedermeijer Rood 2) | bidding-ai | 10 | – |
| 197 | Opdracht 197 — Audit & Modernisering Muiderberg-Conventie (2♥ / 2♠) | bidding-ai | 11 | – |
| 198 | Opdracht 198 — Competitieve Conventie Verdediging tegen Multi & Muiderberg (Biedermeijer Rood 3) | bidding-ai | 11 | – |
| 199 | Opdracht 199 — Regressietests NBB Lesbrieven (Rood 2 & 3) + Nieuwe Conventie-Catalogus | bidding-ai | 15 | – |
| 200 | Opdracht 200 — Fix Verdedigende 2e Hand (Niet Signaleren op Voorspel Leider & Bescherming Middenkaarten) | play-ai-dds | 2 | – |
| 201 | Opdracht 201 — Fix DDS-evaluatie Slag 1 t/m 4 (1SA door Zuid op Uitkomst ♣A) | play-ai-dds | 3 | – |
| 202 | RRS Meertalige Commentaren (NL, EN, FR) & Opschonen Losse .rrs Laadknop | import-export | 4 | – |
| 203 | Herontwerp en Opschoning Biedsystemen-scherm & Backup naar Voorkeuren | ui | 5 | – |
| 204 | Rustiger Biedsystemen-overzicht + 3e Tabblad Conventies | ui | 4 | – |
| 205 | Herontwerp Voorkeuren-scherm met 4 Tabbladen & Verbeterde Kaartvoorbeelden | ui | 4 | – |
| 206 | Meertalige UI (NL / EN / FR) voor algemene header en Voorkeuren-scherm | ui | 4 | – |
| 207 | Opschoning en verbetering van de Speeltafel & Bidding Box (NL / EN / FR) | ui | 7 | – |
| 208 | Herontwerp Analyse & Handwerkplaats, PBN-Editor en DDS Par-resultaat (NL / EN / FR) | ui | 6 | – |
| 209 | Uitnodigend Hoofdscherm & Helder "Over MyBridge & Credits" (NL / EN / FR) | ui | 4 | – |
| 210 | Doorlopende spelteller bij Vrij Spel + subtiele Reset & BUGS.md bijwerken (NL / EN / FR) | ui | 3 | – |
| 211 | Rustig Toernooidashboard, Compacte Bord-navigatie & Strak RRS-blok (NL / EN / FR) | ui | 4 | – |
| 212 | Uniforme Toernooi-lay-out over alle Telmethodes (Paren %, Butler IMP, Viertallen IMP) + NL / EN / FR | ui | 6 | – |
| 213 | Echte Clubavond-rotatie in Toernooimodus (NBB 12-paren Multiplex + Tafelrotatie NZ/OW) | tournaments | 5 | – |
| 214 | Grondregel B16 & Volledige i18n-inventarisatie en NL / EN / FR vertaling | ui | 7 | – |
| 215 | Engine-regelcatalogi & Claim-uitleg meertalig (NL / EN / FR) | engine | 10 | – |
| 216 | Clubcompetitie met 3–5 Lijnen, Promotie/Degradatie & Volledige Voortgangsopslag (NL / EN / FR) | tournaments | 6 | – |
| 217 | Clubcompetitie Frequentiestaat — Bridge-realistische Contracten, Tafelnummers & Kolomopmaak (NL / EN / FR) | tournaments | 3 | – |
| 218 | Bugfix — Robotpartner past als fallback op Informatiedoublet (Advancer als Passed Hand) | bidding-ai | 5 | – |
| 219 | Implementatie losse conventie — Gambling 3SA (3NT) | bidding-ai | 4 | – |
| 220 | Bugfix — Bieduitleg per biedsysteem (alleen tegenstanders tijdens spel) & verbergen werkelijke hand (NL / EN / FR) | ui | 4 | – |
| 221 | Dynamische Responsieve Schaling — Tablet (Landscape/Portrait) & Smartphone Landscape (NL / EN / FR) | ui | 4 | – |
| 222 | Bied-Benchmark Runner & Nulmeting (test/fixtures/bidding-benchmark-100.json) | bidding-ai | 4 | – |
| 223 | Bied-engine Upgrade — Forcing-vangnet, Sterke 2♣-rebids, 2-Kleurenspellen & Slemonderzoek | bidding-ai | 27 | – |
| 224 | Bied-engine Upgrade — 1SA / 2SA Biedlijn, Stayman/Jacoby-vervolg & Realistisch Tussenbieden op 1SA | bidding-ai | 10 | – |
| 225 | Bied-engine Upgrade — Competitief Bieden, Doubletten (X/XX/Negatief) & Preëmpt-verdediging | bidding-ai | 7 | – |
| 226 | Bied-engine Upgrade — Afsluitende 1SA Fijnslijping (1sa naar 87.1%) & Benchmark-afronding (94.4% / 95.6%) | bidding-ai | 6 | – |
| 227 | Mobiele & Tablet Speeltafel UI — Volledig Scherm (100dvh), Enkele Kaartwaaier & Zwevende Biedbox | ui | 5 | – |
| 228 | Systeem-Uitkomsttabellen (uitkomsten in Biedsystemen) & Tegenspel-heuristieken | engine | 10 | – |
| 229 | Afspeel-AI Deel 2 — PIMC (Monte Carlo + DDS), Bied-constraints, Vacant Places & Restricted Choice (Monty Hall) | engine | 5 | – |
| 230 | Tablet (iPad) & Smartphone UI Redesign — AppShell, Vaste Speeltafel (100dvh), Grotere Kaarten & Compacte Overlays | ui | 5 | – |
| 231 | DDS Bugfix & Validatie — Team-perspectief, Rotatiesymmetrie & Exacte Slagentelling | engine | 6 | – |
| 232 | DDS Technische Audit & Nulmeting (Read-Only Analyse + Audit-rapport & Testsuite) | play-ai-dds | 3 | – |
| 233 | DDS TypeScript-kern Herstellen — TT-reset in exactPartialDds.ts & Entree-/Snit-/Cross-Ruff- en Som-Invariantie in double-dummy.ts | play-ai-dds | 0 | – |
| 234 | Single-Threaded Bo Haglund WASM in Standaard Web Worker & Async Kaartentafel (iPad Safari / Android / Desktop / :8080) | play-ai-dds | 4 | – |
| 235 | Voorkeuren — Trace-modus automatisch uitschakelen bij wissel naar rol Speler of Trainer | ui | 3 | – |
| 236 | Conventie Toevoegen — Truscott (Jordan 2SA) na Doublet op 1♥ / 1♠ | bidding-ai | 6 | – |
| 237 | Speeltafel — Claim-knop, Enkele Slagenteller zonder Overlap & Biedbevestiging | ui | 6 | – |
| 238 | Clubcompetitie — Eigen Systeemkaart Speler & Vaste Willekeurige Robotparen | engine | 5 | – |
| 239 | Speeltafel Ruimte & Grote Kaarten, Analysetafel Compactheid & Browser-navigatie | ui | 13 | – |
| 240 | Speeltafel — Vaste Tafelhoogte, 1-Rij Waaier Zuid, Grotere Dummy-kaarten & Claimen als Dummy aan de beurt is | ui | 8 | – |
| 241 | Voorkeuren — Eigen Spelersnaam instellen & weergeven op Speeltafel, Analysetafel, Competitie en PBN-export | ui | 9 | – |
| 242 | Bied-engine Fix — Montreal 4432 rebid na 1♣ - 1♦ relay (1SA i.p.v. 2♦) & Slagwinnaar-stabilisatie | bidding-ai | 9 | – |
| 243 | Sessiegebonden Versienummer (Alpha 0.243) op het Over-scherm & Grondregel B17 vastleggen | ui | 2 | – |
| 244 | Zar-punten weging, fit-kortheid en distributionele cuebids (Alpha 0.244 sync-record) | bidding-ai | 7 | Sync-record aangemaakt in werkruimte voor aaneensluitende sessienummering |
| 245 | Documentatie & Voorbeeldspellen voor Zar-punten weging (Alpha 0.245) | bidding-ai | 6 | – |
| 246 | Conventiebibliotheek uitbreiden met Landy, Cappelletti & Drury (Alpha 0.246) | bidding-ai | 12 | – |
| 247 | Conventiebibliotheek afronden met 2/1 GF, Transfer Walsh (1♣) & Niemeijer-uitbreiding (Alpha 0.247) | bidding-ai | 11 | – |
| 248 | Conventiebibliotheek completeren voor Frans SEF & Engels Benji/Acol (Alpha 0.248) | bidding-ai | 9 | – |
| 249 | Harmonisatie & Modularisatie van alle Biedsystemen (NBB, Acol, Precision & Bridge TV) (Alpha 0.249) | bidding-ai | 4 | – |
| 250 | Speler-perspectief per ronde & Tegenspelsysteem "Standaard Hoog" (Alpha 0.250) | play-ai-dds | 11 | – |
| 251 | Volledige 3-taligheid (NL / EN / FR) voor UI, windrichtingen & gebruikersmeldingen (Alpha 0.251) | ui | 12 | – |
| 252 | Audit Systeemkaart, Alerts & Biedconventies Meertaligheid (Alpha 0.252) | bidding-ai | 0 | – |
| 253 | Volledige 3-taligheid (NL / EN / FR) voor Systeemkaart, Alerts & Biedconventies (Alpha 0.253) | bidding-ai | 9 | – |
| 254 | Herziening Navigatie & Responsive Analysetafel (Alpha 0.254) | ui | 7 | – |
| 255 | Proportionele Kaartschaal, Dynamische Overlap Lange Kleuren & Tafelverhouding (Alpha 0.255) | ui | 6 | – |
| 256 | Uniforme Kaartbestandsnamen voor alle Kaartsets (Alpha 0.256) | ui | 2 | – |
| 257 | Kaartweergave in Card.tsx gelijkgetrokken aan HandView.tsx (Alpha 0.257) | ui | 2 | – |
| 258 | Geen kaders rond speelkaarten, Zero Layout Shift & structurele UI-richtlijn (Alpha 0.258) | ui | 9 | – |
| 259 | UI-ontwerpstandaard vastleggen & Herontwerp Biedscherm (Desktop, Tablet & Mobile) (Alpha 0.259) | ui | 10 | – |
| 260 | Strak Startscherm, Schone Bovenbalk & Alphatester-feedback (Alpha 0.260) | ui | 7 | – |
| 261 | Herontwerp & Polish Speeltafel — Desktop, Tablet & Mobile (Alpha 0.261) | ui | 13 | – |
| 262 | Hotfix — Verwijder wit achtergrondschild en dubbel kader rond kaarten (Alpha 0.262) | ui | 5 | – |
| 263 | Speeltafel afronden — Rustige balken, Speler-profiel, Verhoudingen & Mobiel (Alpha 0.263) | ui | 9 | – |
| 264 | Audit Scoringslaag — 1♥ gedubbeld +1 (kwetsbaar) bevestigd op +360 (WBF Law 77) | engine | 0 | – |
| 265 | Speeltafel — Dummy zonder kleursymbolen, Symmetrie, Tegenstander-popover & Eindfase (Alpha 0.265) | ui | 7 | – |
| 266 | Herontwerp Resultaatscherm — Licht Thema, Rolbewust Slagenoverzicht & NL/EN/FR (Alpha 0.266) | ui | 7 | – |
| 267 | Claim-flow & Resultaatscherm Verfijnen — Zero-Shift Robot-Claim, Sterker Slagenoverzicht & Scheidsrechter (Alpha 0.267) | ui | 6 | – |
| 268 | Herontwerp Analysetafel — Rustig Speelvlak, Rolbewuste Analyse & PBN-export (Alpha 0.268) | ui | 9 | – |
| 269 | Analysetafel Verfijnen — Rustige Header, Werkplek-navigatie, Rol-DDS & Ruimte voor Tafel (Alpha 0.269) | ui | 8 | – |
| 270 | Biedscherm (Zero-Shift Hint & Biedverloop-hoogte) & Speeltafel (Auto-Singleton) (Alpha 0.270) | ui | 6 | – |
| 271 | Analysescherm — Multi-board PBN Import/Export & Spelnavigatie (Hele Zitting) (Alpha 0.271) | ui | 8 | – |
| 272 | Voorkeuren (Singleton & Biedbox) & PBN-Contractkeuze op Analysescherm (Alpha 0.272) | ui | 6 | – |
| 273 | Toernooioverzicht Herontwerpen, Competitie Simulator Verbergen & Clubavond Naspelen (Alpha 0.273) | ui | 10 | – |
| 274 | Clubavond Naspelen — Compacte Paarkeuze, Inklapbaar Overzicht & Vergelijking met Clubavondresultaat (Alpha 0.274) | ui | 6 | – |
| 275 | Verfijning Clubzitting Resultaatscherm — Clubzitting, Terugknop & OW/NZ Scorevergelijking (Alpha 0.275) | ui | 7 | – |
| 276 | Opschonen Historische Toernooien — Onafhankelijke Wedstrijden, Minder Ruis & Beter Contrast (Alpha 0.276) | ui | 5 | – |
| 277 | Opschonen Over- & Credits-scherm — Minder Dubbel, Nieuwe Bronnen & Voorbeeldsystemen (Alpha 0.277) | ui | 7 | – |
| 278 | Aanscherping Claim-Engine (Anti-Glazen Bol), DDS-Audit & WASM-Transparantie (Alpha 0.278) | engine | 7 | – |
| 279 | Vrijtroeven van lange lage ruiten & ♦Heer-prioriteit (Alpha 0.279) | play-ai-dds | 5 | – |
| 280 | Partner-switch naspelen in 3SA (Alpha 0.280) | play-ai-dds | 5 | – |
| 281 | Rustigere competitiekop & desktop-vriendelijke terugnavigatie (Alpha 0.281) | ui | 6 | – |
| 282 | Gele Overzicht-knop op gedeeld resultaatscherm & modus-afhankelijke terugkeer (Alpha 0.282) | ui | 4 | – |
| 283 | Electron vensterhoogte, workAreaSize-begrenzing & automatische scherm-scaling (Alpha 0.283) | ui | 4 | – |
| 284 | Herstel speeltafel-scaling op 1920x1080, tweede monitor & vensterresize (Alpha 0.284) | ui | 9 | – |
| 285 | Brede scherm- & terugnavigatie in MyBridge (Web + Electron, Alpha 0.285) | ui | 6 | – |
| 286 | Compacter & logischer ontwerp voor Handwerkplaats / PBN-editor (Alpha 0.286) | ui | 5 | – |
| 287 | Antwoorder biedt door met 10+ HCP na tussenbod (Alpha 0.287) | engine | 5 | – |
| 288 | Reverse bieden (2♠ na 1♥ – 2♦) bij 16+ HCP (Alpha 0.288) | engine | 4 | – |
| 289 | Regelprioriteit & rol-guardrail: partnersteun vóór volgbod (Alpha 0.289) | engine | 4 | – |
| 290 | Sterk herbod van opener (Noord) met 17 HCP na volgbod (Alpha 0.290) | engine | 4 | – |
| 291 | Claim-begrenzing na slag 11 & vrije winnaar vóór introeven (Alpha 0.291) | engine | 5 | – |
| 292 | Niet-blokkerende, altijd zichtbare robot-claimweergave als dock + topbar-indicator (Alpha 0.292) | ui | 5 | – |
| 293 | Zorgvuldig eindspel-uitspelen door claimende robot na geweigerde claim (Alpha 0.293) | play-ai-dds | 6 | – |
| 294 | Analysetafel: kleursymbolen bij OW verwijderd & DDS-tabel zonder horizontale scrollbalk (Alpha 0.294) | ui | 3 | – |
| 295 | Tegenspel: dubbelrenonce-bewaking & kleurkeuze na ♦A in 5♣ (tegenspel/002, Alpha 0.295) | play-ai-dds | 5 | – |
| 296 | NBB-regeling BSC & HOM (1 sep 2025): computerbridge-validator & Biedsysteem-UI (Alpha 0.296) | bidding-ai | 15 | – |
| 297 | Biedsysteem-overzicht & detailschermen: koppen, doublures en terugknop gelijk trekken (Alpha 0.297) | ui | 6 | – |
| 298 | Spelgeschiedenis: keuzeknop Kopieer Debug-Rapport / Alpha feedback met PBN-notitie (Alpha 0.298) | ui | 7 | – |
| 299 | Competitie-zittingscherm: frequentiestaat direct tonen & sorteren op % NZ (Alpha 0.299) | ui | 4 | – |
| 300 | Alpha-release voorbereiding (Deel 1): In-app Alpha/Privacy-toelichting & code-check (Alpha 0.300) | ui | 2 | – |
| 301 | Voorbeeldtoernooien & clubzittingen uit public/data/tournaments/ integreren (Alpha 0.301) | tournaments | 5 | – |
| 302 | GitHub Pages (base: './') & PWA-ondersteuning voor smartphone/tablet (Alpha 0.302) | ui | 7 | – |
| 303 | Tablet- & Smartphone-landscape Speeltafel-symmetrie (na alpha v0.302.0) | ui | 4 | – |
| 304 | Biedregressie 4e kleur forcing, ♥-steun en 4SA na 3SA (na alpha v0.302.0) | engine | 8 | – |
| 305 | Webgebruikers-melding (localStorage & tablet-icoon), browsertaal & WEB_GEBRUIKERS.md (na alpha v0.302.0) | ui | 8 | – |
| 306 | Tegenspel-regressie: vervolgspel na slagwinst in 2SA (na alpha v0.302.0) | play-ai-dds | 4 | – |
| 307 | Tegenspel-regressie: 3SA overnemen met ♥A & ♠B-switch tegen lopende klaveren (na alpha v0.302.0) | play-ai-dds | 5 | – |
| 308 | Biedregressie 5-kaart ♠ steunen naar 4♠ na 2-over-1 (na alpha v0.302.0) | engine | 6 | – |
| 309 | DDS / Claim-regressie na slag 5 in 4♠ (vrije troeven & kruistroef, na alpha v0.302.0) | play-ai-dds | 4 | – |
| 310 | Bied- & afspelregressie: 1♠–1SA naar 4♠ (West leider) en ♥ naar Heer vs. ♠-snit (na alpha v0.302.0) | engine | 4 | – |
| 311 | Analysetafel: Vrij contract & leider kiezen en overschrijven (na alpha v0.302.0) | ui | 5 | – |
| 312 | Slem-bieding & Afspel-AI onderzoeken en verbeteren: Van 4♠ naar 7♠ en 13 slagen op Board 8 (na alpha v0.302.0) | engine | 3 | – |
| 313 | "Slem-bieding (4♦ Splinter → 6♥) & Afspel-AI (Eliminatie en Ingooi) onderzoeken en verbeteren op Board 9 (na alpha v0.302.0)" | engine | 5 | – |
| 314 | "Sessie 314 (na alpha v0.302.0) — Biedregressie oplossen: Noord verzwijgt 6-kaart ♠ en blijft hangen in 2SA i.p.v. 4♠ (Board 10)" | engine | 5 | – |
| 315 | "Sessie 315 (na alpha v0.302.0) — UI-regressie oplossen: Dubbele 'Terug naar toernooi'-knop in toernooiweergave" | ui | 3 | – |
| 316 | "Sessie 316 (na alpha v0.302.0) — Generaliseren van sterke openingen, herbiedingen & slem-evaluatie (Board 11)" | bidding-ai | 23 | – |
| 317 | "Sessie 317 (na alpha v0.302.0) — State-regressie oplossen: Gespeelde kaart (♣Heer) blijft in hand na 'Actie terugdraaien' en wijzigen van het bod" | ui | 2 | – |
| 318 | "Sessie 318 (na alpha v0.302.0) — Geautomatiseerde 4-bots + DDS benchmark-runner bouwen (gedeelde default: NBB Standaard Hoog)" | engine | 3 | – |
| 319 | "Sessie 319 (na v0.305.0) — Structurele verbetering van de manche-evaluatie en -bieding (NBB Standaard Hoog)" | bidding-ai | 15 | – |
| 320 | "Sessie 320 (na Alpha 0.319) — Audit systeemkaart-onafhankelijkheid & cross-systeem validatie (NBB Standaard Hoog, Biedermeijer & externe systemen zoals BridgeTV)" | bidding-ai | 20 | – |
| 321 | "Sessie 321 (na Alpha 0.320) — Resterende gemiste manches terugdringen & overboden contracten in balans brengen" | bidding-ai | 26 | – |
| 322 | "Sessie 322 (na Alpha 0.321) — Verbetering van het kaartspel (afspel & tegenspel op manches, slems en deelscores)" | play-ai-dds | 13 | – |
| 323 | "Sessie 323 (na Alpha 0.322) — Structurele verbetering van het tegenspel (uitkomsten, signalen, vervolgen & troef-/kleurverdediging)" | play-ai-dds | 15 | – |
| 324 | "Sessie 324 (na Alpha 0.323) — Structurele biedverbetering op resterende gemiste manches & overboden contracten" | bidding-ai | 33 | – |
| 325 | "Sessie 325 (na Alpha 0.324) — Structurele verbetering van het slembieden (klein en groot slem)" | bidding-ai | 10 | – |
| 326 | "Sessie 326 (na Alpha 0.325) — Kaartspelronde: afspel & tegenspel op slems, manches en vroege slagen" | play-ai-dds | 15 | – |
| 327 | "Sessie 327 (na Alpha 0.326) — Attributie & dankwoord voor Bridge Plus-toernooien (NL / EN / FR)" | ui | 9 | – |
| 328 | "Sessie 328 (na Alpha 0.326) — Structurele biedverbetering: overboden contracten & gemiste manches in balans" | bidding-ai | 19 | – |
| 329 | "Sessie 329 (na Alpha 0.328) — Structureel terugdringen van overboden contracten" | bidding-ai | 16 | – |
| 330 | "Sessie 330 (na Alpha 0.329) — Vierde Kleur, slemruimte (1♠–2♣–2♦–2♥) & tegenspel slag 2" | bidding-ai | 7 | – |
| 331 | "Sessie 331 (na Alpha 0.330) — SA-speelplannen: snitrichting, entrees & winnaar-behoud" | play-ai-dds | 7 | – |
| 332 | "Sessie 332 (na Alpha 0.331) — Dummy-aansturing onder centrale regie van de leider-robot" | play-ai-dds | 5 | – |
| 333 | "Sessie 333 (na Alpha 0.332) — Jacoby 2SA-korttevervolg & troeftrekken op dunne/ongelijke troeffitten" | bidding-ai | 6 | – |
| 334 | "Sessie 334 (na Alpha 0.333) — Vrijgespeelde/bijna-vrije klaveren & stopperbescherming in SA-eindspel" | play-ai-dds | 5 | – |
| 335 | "Sessie 335 (na Alpha 0.334) — Troef-uitputting & PIMC-afweging in het middenspel" | play-ai-dds | 6 | – |
| 336 | "Sessie 336 (na Alpha 0.335) — Middenspel-heuristiek, gericht PIMC-budget & Slag-4 DDS" | play-ai-dds | 5 | – |
| 337 | "Sessie 337 (na Alpha 0.336) — Troefcontrole, 3e-hand-dekking, renonce-check & Slag-6 DDS" | play-ai-dds | 6 | – |
| 338 | "Sessie 338 (na Alpha 0.337) — Middenspel-doorlooptijd omlaag & PIMC-triggerdiscipline" | play-ai-dds | 4 | – |
| 339 | "Sessie 339 (na Alpha 0.338) — Forcing vervolgen na 1♣–1x–2♣ & 1♠-herbieding na 1♣–1♥" | bidding-ai | 15 | – |
| 340 | "Sessie 340 (na Alpha 0.339) — Biedvervolgen na competitief 3♦ & 1♥–1♠–3♠ + introef- & 2e-hand-dekchecks" | bidding-ai | 10 | – |
| 341 | "Sessie 341 (na Alpha 0.340) — Communicatie Deelblok A: Ophouden & gevaarlijke hand ontkoppelen" | play-ai-dds | 14 | – |
| 342 | "Sessie 342 (na Alpha 0.341) — Communicatie Deelblok B: Deblokkeren, entree-/troefbehoud & slotprobleem" | play-ai-dds | 14 | – |
| 343 | "Sessie 343 (na Alpha 0.342) — Communicatie Deelblok C: Communicatie verstoren in het tegenspel" | play-ai-dds | 14 | – |
| 344 | "Sessie 344 (na Alpha 0.343) — Eliminatie & Ingooi (Rood 05 + Visuele Flitsen Flits 4)" | play-ai-dds | 14 | – |
| 345 | "Sessie 345 (na Alpha 0.344) — Troef- & Zijplanherkenning (Visuele Flitsen Flits 1–3 & 5)" | play-ai-dds | 15 | – |
| 346 | "Sessie 346 (na Alpha 0.345) — Aanscherping Visuele Flitsen (Flits 1–3 & 5) & doorlooptijdherstel" | play-ai-dds | 10 | – |
| 347 | "Sessie 347 (na Alpha 0.346) — Gericht onderzoek & verbetering af- en tegenspel" | play-ai-dds | 14 | – |
| 348 | "Sessie 348 (na Alpha 0.347) — Slem-, hoog-contract- & uitschieter-analyse in kaartspel" | play-ai-dds | 12 | – |
| 349 | "Sessie 349 (na Alpha 0.348) — Gericht onderzoek & verbetering tegenspel" | play-ai-dds | 12 | – |
| 350 | "Sessie 350 (na Alpha 0.349) — Herstel doorlooptijd & afspelbalans na S349" | play-ai-dds | 8 | – |
| 351 | "Sessie 351 (na Alpha 0.350) — Biedproblemen opsporen, fundamentele oorzaken & fixes" | bidding-ai | 17 | – |
| 352 | "Sessie 352 (na Alpha 0.351) — Overboden contracten & slembalans in het bieden" | bidding-ai | 14 | – |
| 353 | "Sessie 353 (na Alpha 0.352) — Slemzoektocht & balans tussen manches en overboden contracten" | bidding-ai | 12 | – |
| 354 | "Sessie 354 (na Alpha 0.353) — Overboden contracten terugdringen & resterende slemkansen benutten" | bidding-ai | 11 | – |
| 355 | "Sessie 355 (na Alpha 0.354) — Voorbeeldtoernooien bijwerken met BBO Vugraph LIN-bestanden" | tournaments | 0 | – |
| 356 | "Sessie 356 (na Alpha 0.355) — Afspelsterkte: Gevaarlijke hand & aanwijzingen uit het bieden" | play-ai-dds | 12 | – |
| 357 | "Sessie 357 (na Alpha 0.356) — Verdedigingssterkte: Speelplan in de verdediging & troefpromotie" | play-ai-dds | 12 | – |
| 358 | "Sessie 358 (na Alpha 0.357) — Herstel & polijst: afspel- en tegenspeluitschieters" | play-ai-dds | 12 | – |
| 359 | "Sessie 359 (na Alpha 0.358) — Gerichte biedronde: manches, slems & overboden contracten" | bidding-ai | 11 | – |
| 360 | "Sessie 360 (na Alpha 0.359) — UI-opschoning: Startpagina, import & \"Clubzitting — matchpunten\"" | ui | 6 | – |
| 361 | "Sessie 361 (na Alpha 0.360) — Toernooischerm uitleg & tooltips + Rustiger Competitiescherm" | ui | 9 | – |
| 362 | "Sessie 362 (na Alpha 0.361) — Opnieuw spelen vanuit Geschiedenis & Terugweg vanuit Analysetafel" | ui | 23 | – |
| 363 | "Sessie 363 (na Alpha 0.362) — Compacter Geschiedenis-scherm & Overlappende kaarten op de Speeltafel" | ui | 6 | – |
| 364 | "Sessie 364 (na Alpha 0.363) — Opslaginventarisatie & Gecombineerde JSON Back-up/Herstel" | import-export | 4 | – |
| 365 | "Sessie 365 (na Alpha 0.364) — Startscherm-layout/kleuren & Drietalige gebruikersinstructie opslag/back-up" | ui | 5 | – |
| 366 | "Sessie 366 (na Alpha 0.365) — Branding-update MyBridge Classic Light, PWA/Favicons & Desktop-iconen" | ui | 6 | – |
| 367 | "Sessie 367 (na Alpha 0.366) — Analysetafel: juiste spel laden vanuit Vrij Spel-resultaat & kaartweergave (<> / ><)" | ui | 4 | – |
| 368 | "Sessie 368 (na Alpha 0.367) — Bugfix Analysetafel (DDS mid-play), Audit PIMC / Monte Carlo & Audit Claim Engine" | engine | 10 | – |
| 369 | "Sessie 369 (na Alpha 0.368) — Architectuur-unificatie DDS-laag: Canonieke DdsPosition-adapter, Bo Haglund WASM SSOT & Differentiële Oracle-tests" | engine | 11 | – |
| 370 | "Sessie 370 (na Alpha 0.369) — Sanering .github/ workflows conform Grondregel 1 (ZIP-exports)" | process | 0 | – |
| 371 | "Sessie 371 (na Alpha 0.370) — Tactische Leerteksten naar Spelheuristiek: Kaart Bijspelen, Uittellen & False Cards" | play-ai-dds | 11 | – |
| 372 | "Sessie 372 (na Alpha 0.371) — Slem-afspel Analyse & Verbetering (6- en 7-niveau)" | play-ai-dds | 5 | – |
| 373 | "Sessie 373 (na Alpha 0.372) — UI-Opschoonronde & Doorstap naar Alpha 1.0.0" | ui | 8 | – |
| 374 | "Sessie 374 (na Alpha 1.0.0) — Toernooischermen Opschonen & Overzichtelijker Maken" | ui | 6 | – |
| 375 | "Sessie 375 (na Alpha 1.0.0) — Analysetafel Rustiger & Consistenter Maken" | ui | 8 | – |
| 376 | "Sessie 376 (na Alpha 1.0.0) — Pre-Release Audit Drietaligheid (NL / EN / FR)" | ui | 0 | – |
| 377 | "Sessie 377 (na Alpha 1.0.0) — Drietaligheid (P1 & P2) & Release-puntjes op de i" | ui | 14 | – |
| 378 | "Sessie 378 (na Alpha 1.0.0) — Modulaire Eigen Conventies via JSON (Fase 1)" | bidding-ai | 12 | – |
| 379 | "Sessie 379 (na Alpha 1.0.0) — Modulaire Eigen Conventies via JSON (Fase 2)" | ui | 11 | – |
| 380 | "Sessie 380 (na Alpha 1.0.0) — Modulaire Eigen Conventies via JSON (Fase 3)" | ui | 9 | – |
| 381 | "Sessie 381 (na Alpha 1.0.0) — Variabele reken-/tijdbudget voor robots (Monte-Carlo / DDS)" | play-ai-dds | 13 | – |
| 382 | "Sessie 382 (na Alpha 1.0.0) — Bugfix: Opener past op nieuwe kleur van antwoorder na tussenbod" | bidding-ai | 21 | – |
| 383 | "Sessie 383 (na Alpha 1.0.0) — Development-versieweergave met sessienummer (Alpha 1.0.0-dev.<APP_SESSION>) in Over-scherm" | ui | 1 | – |
| 384 | "Sessie 384 (na Alpha 1.0.0) — Bieduitleg van robotpartner zichtbaar bij aanklikken in oefenmodus (wedstrijdmodus UIT)" | ui | 5 | – |
| 385 | "Sessie 385 (na Alpha 1.0.0) — Nieuw standaard biedsysteem: Le SEF (Système d’Enseignement Français)" | bidding-ai | 9 | – |
| 386 | "Sessie 386 (na Alpha 1.0.0) — Laadbare voorbeeldconventie: Control-antwoorden na sterke 2♣ (Aas = 2, Heer = 1)" | bidding-ai | 6 | – |
| 387 | "Sessie 387 (na Alpha 1.0.0) — Robot-voorkeuren als 3-staps sliders: Denkniveau, Biedagressiviteit en Speelpauze robots" | ui | 13 | – |
| 388 | "Sessie 388 (na Alpha 1.0.0) — Randgevallen uit de nulmeting (db-500-s1/s2/s3) analyseren en verbeteren" | play-ai-dds | 15 | – |
| 389 | "Sessie 389 (na Alpha 1.0.0) — Tweede ronde randgevallen uit s1/s2/s3 analyseren en verbeteren" | play-ai-dds | 13 | – |
| 390 | "Sessie 390 (na Alpha 1.0.0) — Header op Voorkeuren-scherm opschonen gelijk aan Biedsysteem" | ui | 3 | – |
| 391 | "Sessie 391 (na Alpha 1.0.0) — Bridge TV (v1.12) naamgeving op biedsysteemschermen corrigeren" | ui | 3 | – |
| 392 | "Sessie 392 (na Alpha 1.0.0) — Audit en opschoning van Bridge TV (v1.12) en voorbeeldsystemen-tooltip" | bidding-ai | 14 | – |
| 393 | "Sessie 393 (na Alpha 1.0.0) — Laatste afstemming Bridge TV (v1.12) tegen brondocument" | bidding-ai | 8 | – |
| 394 | "Sessie 394 (na Alpha 1.0.0) — CLI-ondersteuning voor --aggressiveness en --thinking in benchmark.ts" | engine | 6 | – |
| 395 | "Sessie 395 (na Alpha 1.0.0) — Modulaire conventie: Sterke 2♦ (8/9 slagen, relay 2♥)" | bidding-ai | 6 | – |
| 396 | "Sessie 396 (na Alpha 1.0.0) — Biedtheorie (lesbrief) & competitieve versterkingsronde: Balancen en Uitnemen" | bidding-ai | 12 | – |
| 397 | "Sessie 397 (na Alpha 1.0.0) — Zar-schatting als grensgeval-criterium (doorbieden vs. passen) voor biedAgressiviteit" | bidding-ai | 7 | – |
| 398 | "Sessie 398 (na Alpha 1.0.0) — UI-responsiviteit en schaalverdeling op desktop (1920x1080 / 2560x1440), tablet en smartphone" | ui | 11 | – |
| 399 | "Sessie 399 (na Alpha 1.0.0) — Verhoudingen biedscherm, topbalk, dummy-layout en claimtekst" | ui | 8 | – |
| 400 | "Sessie 400 (na Alpha 1.0.0) — Algemene smartphone-regel (portrait & landscape) zonder apart pad" | ui | 7 | – |
| 401 | "Sessie 401 (na Alpha 1.0.0) — Spelverbeteringen uit Biedermeijer Rood 09 & 10 (uitkomst, naspel & verdelings-tie-breakers)" | play-ai-dds | 10 | – |
| 402 | "Sessie 402 (na Alpha 1.0.0) — Gerichte diagnose & bijschaafactie op grootste bied- en spelfouten (s1/s2/s3 s401-on)" | bidding-ai | 8 | – |
| 403 | "Sessie 403 (na Alpha 1.0.0) — Desktop-UI verhoudingen en overflow op 1920x1080 (biedscherm & speeltafel)" | ui | 6 | – |
| 404 | "Sessie 404 (na Alpha 1.0.0) — Versie-aanduiding bijwerken voor Alpha 1.1.0" | process | 0 | – |
| 405 | "Sessie 405 (na Alpha 1.0.0) — Alpha 1.1.0 Release-voorbereiding: versie, changelog, update-notice & Over-tabs" | ui | 5 | – |
| 406 | "Sessie 406 (na Alpha 1.1.0) — Minimaal NetworkPanel voor MyBridge (Fase 2b, eerste browserverbinding)" | ui | 5 | – |
| 407 | "Sessie 407 (na Alpha 1.1.0) — Alpha 1.1.0 UI-fixes: autoscroll veilingbox en ontbrekende 13e kaart op resultaatscherm (mobiel/tablet)" | ui | 5 | – |
| 408 | "Sessie 408 (na Alpha 1.1.0) — Per-tafel token-authenticatie in MyBridge" | ui | 5 | – |
| 409 | "Sessie 409 (na Alpha 1.1.0) — UX-polish: biedscherm, speeltafel & systeemkaart-PDF" | ui | 9 | – |
| 410 | "Sessie 410 (na Alpha 1.1.0) — Responsive UX-herstelronde: biedscherm, speeltafel & chroom" | ui | 10 | – |
| 411 | "Sessie 411 (na Alpha 1.1.0) — Schermruimte beter benutten & kaarten opschalen (1920×1080+)" | ui | 9 | – |
| 412 | "Sessie 412 (na Alpha 1.1.0) — Fullscreen-optie & hint-overlay op de speeltafel" | ui | 4 | – |
| 413 | "Sessie 413 (na Alpha 1.1.0) — Fijnslijpen biedscherm, grotere kaarten & fullscreen-tip" | ui | 9 | – |
| 414 | "Sessie 414 (na Alpha 1.1.0) — Handwerkplaats: batch-generatie (1–100 spellen) & PBN-export" | ui | 8 | – |
| 415 | "Sessie 415 (na Alpha 1.2.0) — Netwerk-test achter dev-modus & release-notities Alpha 1.2.0" | ui | 4 | – |
| 416 | "Sessie 416 (na Alpha 1.2.0) — Dunne Cloudflare Durable Object WebSocket-client (protocol v1)" | ui | 8 | – |
| 417 | "Sessie 417 (na Alpha 1.2.0) — Beurtoverdracht via payload.nextTurn bij live events" | ui | 2 | – |
| 418 | "Sessie 418 (na Alpha 1.2.0) — Open dummy besturen door de leider" | ui | 2 | – |
| 419 | "Sessie 419 (na Alpha 1.2.0) — URL-tokens verplaatsen van ? naar # en token-redactie" | ui | 6 | – |
| 420 | "Sessie 420 (na Alpha 1.2.0) — UI-upgrade van LiveBridgeTable.tsx" | ui | 4 | – |
| 421 | "Sessie 421 (na Alpha 1.2.0) — TD- & Beheerdersoverzicht (TdDashboard.tsx)" | ui | 5 | – |
| 422 | "Sessie 422 (na Alpha 1.2.0) — Overzicht tafeltoewijzingen & stoelnamen in TdDashboard.tsx" | ui | 2 | – |
| 423 | "Sessie 423 (na Alpha 1.2.0) — Uitnodigingslinks & QR-codes per stoel in TdDashboard.tsx" | ui | 3 | – |
| 424 | "Sessie 424 (na Alpha 1.2.0) — Toernooi-overzicht, laden van bestaande tafels & afronden in TdDashboard.tsx" | ui | 4 | – |
| 425 | "Sessie 425 (na Alpha 1.2.0) — Mitchell-sleutels & isDoorgeeftafel-normalisatie" | tournaments | 3 | – |
| 426 | "Sessie 426 (na Alpha 1.2.0) — TdDashboard koppeling aan /pairs, /movement en /rounds/:n/generate" | ui | 8 | – |
| 427 | "Sessie 427 (na Alpha 1.2.0) — TD (Wedstrijdleider)-tab in Voorkeuren voor wedstrijdserver (Worker-URL)" | ui | 5 | – |
| 428 | "Sessie 428 (na Alpha 1.2.0) — Ronde-overgang, pauzeren/hervatten, uitslagen/flags & automatische paren-sync in TdDashboard.tsx" | ui | 13 | – |
| 429 | "Sessie 429 (na Alpha 1.2.0) — Vaste spelerlinks (playerToken) & automatisch doorschuiven via /player-seat" | ui | 7 | – |
| 430 | "Sessie 430 (na Alpha 1.2.0) — Automatisch doorschuiven op WebSocket-event round_changed" | ui | 4 | – |
| 431 | "Sessie 431 (na Alpha 1.2.0) — TD-login (Bearer), ownerTdId, spelhash/audit, DD-analyse & PBN-exports" | ui | 13 | – |
| 432 | "Sessie 432 (na Alpha 1.2.0) — DD cache-invalidatie, dode netwerk-modal weg & paar-PBN labels" | ui | 10 | – |
| 433 | "Sessie 433 (na Alpha 1.2.0) — Live speeltafel rotatie, dummy, highlights, sortering & taal" | ui | 15 | – |
| 434 | "Sessie 434 (na Alpha 1.2.0) — Daylong / Challenge-modus (Z tegen lokale bots)" | ui | 7 | – |
| 435 | "Sessie 435 (na Alpha 1.2.0) — TD spellen voorinvullen, online spelgroepsortering & PBN DD-matrix" | ui | 6 | – |
| 436 | "Sessie 436 (na Alpha 1.2.0) — Daily Challenge-ranglijst met datum, fieldSize, MP% en IMP" | ui | 6 | – |
| 437 | "Sessie 437 (na Alpha 1.2.0) — Self-service 4p netwerktafels (lobby, aanmaken & join)" | ui | 11 | – |
| 438 | "Sessie 438 (na Alpha 1.2.0) — Live tafel-info, robotstoelen en actingSeat" | tournaments | 8 | – |
| 439 | "Sessie 439 (na Alpha 1.2.0) — Automatische bot-executor op netwerktafels" | tournaments | 9 | – |
| 440 | "Sessie 440 (na Alpha 1.2.0) — Centrale Worker-URL configuratie" | tournaments | 5 | – |
| 441 | "Sessie 441 (na Alpha 1.2.0) — Privacy, auth-grenzen en build-time debug flag" | tournaments | 5 | – |
| 442 | "Sessie 442 (na Alpha 1.2.0) — Toeschouwer in lobby, Open/Privé-toggle en X-Seat-Token" | tournaments | 6 | – |
| 443 | "Sessie 443 (na Alpha 1.2.0) — Sync protocol.ts + Alerts & uitleg in de UI" | tournaments | 4 | – |
| 444 | "Sessie 444 (na Alpha 1.2.0) — Alerts & uitleg fixes, POST /leave en timeout-banners" | tournaments | 5 | – |
| 445 | "Sessie 445 (na Alpha 1.2.0) — Tafelchat op casual netwerktafels" | tournaments | 4 | – |
| 446 | "Sessie 446 (na Alpha 1.2.0) — Losgekoppelde stoel vrijgeven (POST /release)" | tournaments | 6 | – |
| 447 | "Sessie 447 (na Alpha 1.2.0) — Menselijke dummy speelt beide handen bij robot-leider" | tournaments | 3 | – |
| 448 | "Sessie 448 (na Alpha 1.2.0) — Clubzitting-PBN's met paarselectie en rotatie naar NZ op casual tafels" | tournaments | 12 | – |
| 449 | "Sessie 449 (na Alpha 1.2.0) — Sessieoverzicht-modal voor casual netwerktafels" | ui | 4 | – |
| 450 | "Sessie 450 (na Alpha 1.2.0) — Online toernooien, inschrijvingen, herstelcodes & TD-koppeling" | ui | 5 | – |
| 451 | "Sessie 451 (na Alpha 1.2.0) — Online toernooien fixes, echt statusbeheer, QR-modus & spelerslinks" | ui | 5 | – |
| 452 | "Sessie 452 (na Alpha 1.2.0) — 7-stappen TD-flowchart, rol-afscherming & voorbereiding (Deel 1/3)" | ui | 5 | – |
| 453 | "Sessie 453 (na Alpha 1.2.0) — 7-stappen TD-flowchart Deel 2/3: spelen, afsluiten & resultaten" | ui | 4 | – |
| 454 | "Sessie 454 (na Alpha 1.2.0) — Herontwerp TD-dashboard Deel 3/3: fysieke modus scheiden & opruimen" | ui | 3 | – |
| 455 | "Sessie 455 (na Alpha 1.2.0) — PUT /tournaments/:id/movement backend-contract & foutdetails (INVALID_MOVEMENT)" | tournaments | 5 | – |
| 456 | "Sessie 456 (na Alpha 1.2.0) — TD handmatig paren inschrijven (by-td) & lokaal TD-adresboek" | tournaments | 5 | – |
| 457 | "Sessie 457 (na Alpha 1.2.0) — Back-upwaarschuwing voor lokale data & centrale export" | ui | 5 | – |
| 458 | "Sessie 458 (na Alpha 1.2.0) — Volledige boards- en PBN-payload voor PUT /tournaments/:id/boards" | tournaments | 4 | – |
| 459 | "Sessie 459 (na Alpha 1.2.0) — PUT /tournaments/:id/boards uitgelijnd op TournamentDO StoredBoards" | tournaments | 1 | – |
| 460 | "Sessie 460 (na Alpha 1.2.0) — Ontbrekende i18n-sleutels, invallers & driemanschap in + Paar toevoegen" | ui | 4 | – |
| 461 | "Sessie 461 (na Alpha 1.2.0) — Driemanschap 2-uit-3 paarselectie & reserve bij Stoel vervangen" | ui | 4 | – |
| 462 | "Sessie 462 (na Alpha 1.2.0) — PUT /tournaments/:id/seating uitgelijnd op pairSeating-contract" | tournaments | 4 | – |
| 463 | "Sessie 463 (na Alpha 1.2.0) — Overzicht ronden (Tafel × Ronde-matrix & Per paar) in Stap 4 en Stap 5" | ui | 4 | – |
| 464 | "Sessie 464 (na Alpha 1.2.0) — Conflict-vrije spelgroep-herberekening in online 7-stappen flowchart" | tournaments | 5 | – |
| 465 | "Sessie 465 (na Alpha 1.2.0) — Fysieke zaalmodus uitfaseren & online 7-stappen tools verbeteren" | tournaments | 5 | – |
| 466 | "Sessie 466 (na Alpha 1.2.0) — Oude fysieke TD-flow definitief opruimen" | tournaments | 0 | – |
| 467 | "Sessie 467 (na Alpha 1.2.0) — Simulatiescript & board-results client-contract" | tournaments | 3 | – |
| 468 | "Sessie 468 (na Alpha 1.2.0) — Legacy helpers opruimen & board-results UI aansluiten" | tournaments | 5 | – |
| 469 | "Sessie 469 (na Alpha 1.2.0) — TD-adresboek groepen, bulk inschrijven, unieke paar-links & vaste stoelkeuze" | tournaments | 10 | – |
| 470 | "Sessie 470 (na Alpha 1.2.0) — Toernooideelnemer direct op juiste stoel aan tafel (bypass vrije lobby)" | tournaments | 12 | – |
| 471 | "Sessie 471 (na Alpha 1.2.0) — Superadmin TD-beheer (?superadmin=1) & distributie van paar-links" | tournaments | 15 | – |
| 472 | "Sessie 472 (na Alpha 1.2.0) — Superadmin wachtwoord-reset & toernooi-overdracht" | tournaments | 9 | – |
| 473 | "Sessie 473 (na Alpha 1.2.0) — Eigen loopschema’s in localStorage, JSON-backup/delen & NBB-import" | tournaments | 4 | – |
| 474 | "Sessie 474 (na Alpha 1.2.0) — Spelmodi verduidelijken op de hoofdpagina" | ui | 5 | – |
| 475 | "Sessie 475 (na Alpha 1.2.0) — Frontend DD-berekening, cache, PBN round-trip & PUT /boards" | tournaments | 4 | – |
| 476 | "Sessie 476 (na Alpha 1.2.0) — Fix tournamentId, X-TD-Token & tableId-scheiding" | tournaments | 12 | – |
| 477 | "Sessie 477 (na Alpha 1.2.0) — Willekeurig indelen & datamodel competitie-ontmoetingen" | tournaments | 6 | – |
| 478 | "Sessie 478 (na Alpha 1.2.0) — Statusafhankelijke knoppen in Toernooioverzicht" | ui | 5 | – |
| 479 | "Sessie 479 (na Alpha 1.2.0) — Fallback voor optionele TD-weergavenaam" | tournaments | 2 | – |
| 480 | "Sessie 480 (na Alpha 1.2.0) — Superadmin-knop Verwijder toernooi in overzicht" | tournaments | 6 | – |
| 481 | "Sessie 481 (na Alpha 1.2.0) — UI voor TD / arbiter roepen + ingrijpen aan toernooitafels" | tournaments | 7 | – |
| 482 | "Sessie 482 (na Alpha 1.2.0) — Voorkom onnodige join op bezette stoel na herconnect/restart" | tournaments | 5 | – |
| 483 | "Sessie 483 (na Alpha 1.2.0) — Sync TD-arbiter endpoints, auto-join spec en tdCall/tdStatusMessage met MyBridge-tables" | tournaments | 5 | – |
| 484 | "Sessie 484 (na Alpha 1.2.0) — TD-chat aan toernooitafels tijdens actieve oproep (Optie 1)" | tournaments | 4 | – |
| 485 | "Sessie 485 (na Alpha 1.2.0) — Toon exacte backend-foutcodes bij TD-arbiter en TD-chat acties" | tournaments | 0 | – |
| 486 | "Sessie 486 (na Alpha 1.2.0) — Fullscreen-knop op alle netwerktafels" | ui | 3 | – |
| 487 | "Sessie 487 (na Alpha 1.2.0) — Strak TD-adresboekbeheer: CRUD en verwijderen voor spelers, paren/driemanschappen en groepen" | tournaments | 4 | – |
| 488 | "Sessie 488 (na Alpha 1.2.0) — Lokaal TD-adresboek als zelfstandige kaart buiten Geavanceerd / Debug" | ui | 1 | – |
| 489 | "Sessie 489 (na Alpha 1.2.0) — Spelers kiezen uit adresboek bij aanmaken/bewerken van paren" | ui | 1 | – |
| 490 | "Sessie 490 (na Alpha 1.2.0) — TD-adresboek lifecycle: paren verwijderen (ook legacy), cascades en verhuizen tussen groepen" | tournaments | 5 | – |
| 491 | "Sessie 491 (na Alpha 1.2.0) — Begeleide 7-stappen TD-toernooiflow met ontbrekende-voorwaarde meldingen" | tournaments | 4 | – |
| 492 | "Sessie 492 (na Alpha 1.2.0) — Voorkom dat 2-uit-3 opstelling uit een driemanschap als los paar wordt opgeslagen" | tournaments | 2 | – |
| 493 | "Sessie 493 (na Alpha 1.2.0) — Praktijksituatie driemanschap naast vaste paren met overlappende spelers" | tournaments | 1 | – |
| 494 | "Sessie 494 (na Alpha 1.2.0) — Toernooi-broadcast en herstart met verplichte boodschap" | tournaments | 4 | – |
| 495 | "Sessie 495 (na Alpha 1.2.0) — Totaalstand in Stap 7 (results.standings)" | tournaments | 2 | – |
| 496 | "Sessie 496 (na Alpha 1.2.0) — Zelfstandige Competities-kaart in TD-dashboard" | tournaments | 3 | – |
| 497 | "Sessie 497 (na Alpha 1.2.0) — Competitieregels, driemanschappen (teams) en buiten mededinging" | tournaments | 4 | – |
| 498 | "Sessie 498 (na Alpha 1.2.0) — Vertaalde foutmeldingen in Competities-paneel" | tournaments | 2 | – |
| 499 | "Sessie 499 (na Alpha 1.2.0) — Auth-headers meesturen op GET /competitions/:id" | tournaments | 2 | – |
| 500 | "Sessie 500 (na Alpha 1.2.0) — Robotpaar inzetten bij stilzit (BYE) zonder eindstand" | tournaments | 4 | – |
| 501 | "Sessie 501 (na Alpha 1.2.0) — Aantal ingeschreven en wachtende paren direct zichtbaar" | ui | 2 | – |
| 502 | "Sessie 502 (na Alpha 1.2.0) — Onderscheid echte paren en robotparen in tellers" | ui | 2 | – |
| 503 | "Sessie 503 (na Alpha 1.2.0) — Alle goedgekeurde paren tonen in Stap 4" | tournaments | 1 | – |
| 504 | "Sessie 504 (na Alpha 1.2.0) — Willekeurig indelen weer zichtbaar na terugzetten naar Gesloten" | ui | 2 | – |
| 505 | "Sessie 505 (na Alpha 1.2.0) — Review-flag board-payload afgestemd op backend" | tournaments | 1 | – |
| 506 | "Sessie 506 (na Alpha 1.2.0) — Fallback tableId GENERAL bij aanmaken review-flag" | tournaments | 1 | – |
| 507 | "Sessie 507 (na Alpha 1.2.0) — TD-chat altijd zichtbaar en direct open bij oproep" | ui | 2 | – |
| 508 | "Sessie 508 (na Alpha 1.2.0) — X-TD-Token meesturen bij TD spec-join op toernooitafel" | tournaments | 1 | – |
| 509 | "Sessie 509 (na Alpha 1.2.0) — Tafelchat scrolt automatisch naar nieuwste bericht" | ui | 1 | – |
| 510 | "Sessie 510 (na Alpha 1.2.0) — Flag oplossen in Stap 5 sluit oproep op spelerstafel" | tournaments | 1 | – |
| 511 | "Sessie 511 (na Alpha 1.2.0) — Gesloten TD-broadcastbericht persistent onthouden" | ui | 1 | – |
| 512 | "Sessie 512 (na Alpha 1.2.0) — Broadcast-bericht wissen op alle tafels" | tournaments | 4 | – |
| 513 | "Sessie 513 (na Alpha 1.2.0) — Frequentietabellen (travellers) per spel in Stap 6 en 7" | tournaments | 3 | – |
| 514 | "Sessie 514 (na Alpha 1.2.0) — Frequentietabellen voor spelers na afloop" | tournaments | 1 | – |
| 515 | "Sessie 515 (na Alpha 1.2.0) — finalizeOnlineTournament leest results.standings" | tournaments | 1 | – |
| 516 | "Sessie 516 (na Alpha 1.2.0) — Paar-PBN download in Stap 7 leest pbnExport.pbnText" | tournaments | 1 | – |
| 517 | "Sessie 517 (na Alpha 1.2.0) — Verrijk Zittings- en Paar-PBN met ScoreTable en paarresultaten" | import-export | 2 | – |
| 518 | "Sessie 518 (na Alpha 1.2.0) — Lichte anti-cheat helper (apparaat-hash & focusverlies)" | tournaments | 2 | – |
| 519 | "Sessie 519 (na Alpha 1.2.0) — TD-only integriteitssignalen in Stap 5 en client" | tournaments | 3 | – |
| 520 | "Sessie 520 (na Alpha 1.2.0) — Live integriteitssignalen vanuit LiveBridgeTable" | tournaments | 1 | – |
| 521 | "Sessie 521 (na Alpha 1.2.0) — Verouderde testassertions bijgewerkt na volledige testrun (B6)" | process | 0 | – |
| 522 | "Sessie 522 (na Alpha 1.2.0) — Stuur seatLabel mee bij integriteitssignalen" | tournaments | 1 | – |
| 523 | "Sessie 523 (na Alpha 1.2.0) — Actieve tafels normaliseren uit runtime.tables object-map & tafelKolom i18n" | tournaments | 2 | – |
| 524 | "Sessie 524 (na Alpha 1.2.0) — Vul paarlabels in bij actieve tafels in Stap 5" | ui | 1 | – |
| 525 | "Sessie 525 (na Alpha 1.2.0) — Interactief TD-handboek & Stap 3 DD-tekst" | ui | 4 | – |
| 526 | "Sessie 526 (Alpha 2.0.0) — Over & Credits, release-changelog en contextuele helps" | ui | 3 | – |
<!-- END GENERATED SESSIONS -->

