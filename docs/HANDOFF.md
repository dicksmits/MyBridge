# MyBridge — Overdrachtsdocument

**Doel:** dit bestand is het geheugen van het project. Lees dit als eerste bij een nieuw gesprek, een nieuwe sessie, of na een pauze van weken.

**Laatst bijgewerkt:** 29 oktober 2026

---

## 1. Wat MyBridge is

Een bridge-applicatie in TypeScript, gebouwd als **oefening in AI-ondersteunde softwareontwikkeling**. Geen product, geen ondersteuning, geen commercieel doel. Wordt mogelijk publiek beschikbaar gesteld of weggegeven.

Domein `mybridge.nl` is vastgelegd t/m oktober 2027.

**Bindend protocol:** `docs/00_PRINCIPLES_AND_PROTOCOL.md` — dit is de baas. Bij conflict met wat dan ook wint dat document.

---

## 2. Huidige staat

| Onderdeel                                                                                                                                                                                                                                                                                                                                                                                                                       | Status                                                                                                                                                                            |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Scaffolding (Vite + React + TypeScript + Vitest)                                                                                                                                                                                                                                                                                                                                                                                | ✅ Werkend                                                                                                                                                                         |
| Kaart-types en handevaluatie (HCP, lengtepunten, evenwichtigheid)                                                                                                                                                                                                                                                                                                                                                               | ✅ 10 tests groen                                                                                                                                                                  |
| Shuffle met CSPRNG + FNV-1a audit (BigDeal v2.0 / WBF Law 6E4)                                                                                                                                                                                                                                                                                                                                                                  | ✅ 12 tests groen                                                                                                                                                                  |
| Biedmotor<br/> - Contract extractie                                                                                                                                                                                                                                                                                                                                                                                             | ✅ 10 tests groen                                                                                                                                                                  |
| Refactor sessie: `Bieder` → `Speler` in alle files                                                                                                                                                                                                                                                                                                                                                                              | Sed-refactor uitgevoerd, imports gecorrigeerd                                                                                                                                     |
| Slagenspel                                                                                                                                                                                                                                                                                                                                                                                                                      | ✅ 13 tests groen                                                                                                                                                                  |
| Scoring                                                                                                                                                                                                                                                                                                                                                                                                                         | ✅ 28 tests groen                                                                                                                                                                  |
| Importers (PBN/LIN/RRS)<br/> - PBN  ✅ 6 tests groen                                                                                                                                                                                                                                                                                                                                                                             | ⬜ In behandeling                                                                                                                                                                  |
| Double dummy integratie                                                                                                                                                                                                                                                                                                                                                                                                         | ✅ Sessie 19 afgerond — 14 tests                                                                                                                                                   |
| Law 78: MP en IMP scoring                                                                                                                                                                                                                                                                                                                                                                                                       | ✅ 18 tests groen                                                                                                                                                                  |
| PBN Play-record parser in sessie 12                                                                                                                                                                                                                                                                                                                                                                                             | ✅ 17 tests groen                                                                                                                                                                  |
| PBN Play parser integratie in sessie 13                                                                                                                                                                                                                                                                                                                                                                                         | ✅ Sessie 13 afgerond                                                                                                                                                              |
| IMP en Matchpoint (Law 78)                                                                                                                                                                                                                                                                                                                                                                                                      | ✅ Sessie 14 afgerond — 42 tests                                                                                                                                                   |
| Cross-IMP per bord (Law 78D)                                                                                                                                                                                                                                                                                                                                                                                                    | ✅ Sessie 15 afgerond                                                                                                                                                              |
| Butler scoring (NBB-methode, Law 78D)                                                                                                                                                                                                                                                                                                                                                                                           | ✅ Sessie 16 afgerond — 48 tests                                                                                                                                                   |
| Multi-bord aggregatie (wedstrijd-sommatie)                                                                                                                                                                                                                                                                                                                                                                                      | ✅ Sessie 17 afgerond — 17 tests                                                                                                                                                   |
| VP-conversie                                                                                                                                                                                                                                                                                                                                                                                                                    | ✅ Sessie 18 afgerond — 22 tests                                                                                                                                                   |
| Zwitserse Toernooi-indeling (Swiss Pairing Engine)                                                                                                                                                                                                                                                                                                                                                                              | ✅ Sessie 20 afgerond — 14 tests                                                                                                                                                   |
| Zwitserse Toernooi-orchestratie (Swiss Pairing Engine)                                                                                                                                                                                                                                                                                                                                                                          | ✅ Sessie 21 afgerond — 12 tests                                                                                                                                                   |
| Round Robin Toernooi-indeling                                                                                                                                                                                                                                                                                                                                                                                                   | ✅ Sessie 22 afgerond — 10 tests                                                                                                                                                   |
| Round Robin Toernooi-orkestratie (Round Robin Orchestration)                                                                                                                                                                                                                                                                                                                                                                    | ✅ Sessie 23 afgerond — 15 tests                                                                                                                                                   |
| Paren-schema's (Mitchell-beweging)                                                                                                                                                                                                                                                                                                                                                                                              | ✅ Sessie 24 afgerond — 10 tests                                                                                                                                                   |
| Paren-schema's (Howell-beweging)  3 & 4 tafels                                                                                                                                                                                                                                                                                                                                                                                  | ✅ Sessie 25 afgerond — 12 tests                                                                                                                                                   |
| Parenwedstrijd-orkestratie (Matchpoints, Frequentiestaten & Percentages)                                                                                                                                                                                                                                                                                                                                                        | ✅ Sessie 26 afgerond — 12 tests                                                                                                                                                   |
| End-to-End Integratie van Parenwedstrijden (Beweging & Scoring)                                                                                                                                                                                                                                                                                                                                                                 | ✅ Sessie 27 afgerond — 15 tests                                                                                                                                                   |
| Opheffen UI-bevriezing en Start UI-fundering                                                                                                                                                                                                                                                                                                                                                                                    | ✅ Sessie 28 afgerond - React basis staat - 6 src/ui files                                                                                                                         |
| Interactieve Biedbox (Bidding Box & Veiling-UI)                                                                                                                                                                                                                                                                                                                                                                                 | ✅ Sessie 29 afgerond - bidding box - 4 tests                                                                                                                                      |
| Interactieve speeltafel en slagenspel                                                                                                                                                                                                                                                                                                                                                                                           | ✅ Sessie 30 afgerond - speeltafel - 5 tests                                                                                                                                       |
| Fix Dubbele Kaarten & State Sync in PlayTable                                                                                                                                                                                                                                                                                                                                                                                   | ✅ Sessie 31 afgerond - speeltafel - 8(+3) tests                                                                                                                                   |
| Automatische Overgang van Biedbox naar Speeltafel                                                                                                                                                                                                                                                                                                                                                                               | ✅ Sessie 32 afgerond - gameflow - 4 tests - BUGS                                                                                                                                  |
| Correctie sessie: Automatische Overgang van Biedbox naar Speeltafel                                                                                                                                                                                                                                                                                                                                                             | ✅ Sessie 33 afgerond - gameflow - 8 (4+4) tests                                                                                                                                   |
| Integratie DDS in speeltafel:<br/><br/>✅ Fase 1: Architectuur & Bridge-Data Omzetting (De Engine-kant)<br/><br/>✅ Fase 2: De Solver Wrapper & WebAssembly / JS Interfacing                                                                                                                                                                                                                                                      | ✅ Sessie 34 afgerond - DDS - 24 (14+10) tests                                                                                                                                     |
| Double Dummy Solver (DDS): <br/><br/>✅ Fase 3 Asynchrone State<br/><br/>✅ Fase 4  UI Integratie                                                                                                                                                                                                                                                                                                                                 | ✅ Sessie 35 afgerond - Playtable - 13 (8+5) tests<br/>Pure typescript implementatie (slow)                                                                                        |
| Double Dummy Solver (DDS): <br/><br/>Integratie van Bo Haglunds DDS C++implementatie (snel) met de typescript implementatie als fallback wanneer er geen WASM gecompileerde versies geleden kunnen worden.                                                                                                                                                                                                                      | ✅ Sessie 36 & 37 afgerond - DDS - 29 (24+5) tests<br/>De tree is uitgebreid. Huidige versie in docs/tree.txt                                                                      |
| PBN-bestand Import & Export Interface                                                                                                                                                                                                                                                                                                                                                                                           | ✅ Sessie 38 afgerond  - +6 tests                                                                                                                                                  |
| Architectuur bepaald om van de huidige engine/UI elementen lanngzaam te geen groeien naar een volwaardig bridgetoernooi systeem                                                                                                                                                                                                                                                                                                 | Zie: docs/Architectuur deel 2.md                                                                                                                                                  |
| De Speler-Interface (`Speler`, `MensSpeler` & `RobotSpeler`)                                                                                                                                                                                                                                                                                                                                                                    | ✅ Sessie 39 afgerond  - 14 tests                                                                                                                                                  |
| Fundament: Gelaagde AI-pipeline voor de Robot (Afspel)                                                                                                                                                                                                                                                                                                                                                                          | ✅ Sessie 40 afgerond  - 14 tests                                                                                                                                                  |
| Koppeling WASM DDS-solver aan Laag 3 van de AI-pipeline                                                                                                                                                                                                                                                                                                                                                                         | ✅ Sessie 41 afgerond  - 7 tests                                                                                                                                                   |
| De Centrale Speeltafel & Game Loop (engine)                                                                                                                                                                                                                                                                                                                                                                                     | ✅ Sessie 42 afgerond  - 8 tests                                                                                                                                                   |
| Koppeling van de Bied-fase aan de UI (Bidding-Box)                                                                                                                                                                                                                                                                                                                                                                              | ✅ Sessie 43 afgerond  - 6 tests                                                                                                                                                   |
| Koppeling van de Speelfase en Hand-weergave aan de UI                                                                                                                                                                                                                                                                                                                                                                           | ✅ Sessie 44 afgerond  - 9 tests                                                                                                                                                   |
| Visuele Herindeling Speeltafel (WBF Art. 65) & Flexibel Rollenbeheer                                                                                                                                                                                                                                                                                                                                                            | ✅ Sessie 45 afgerond  - met bugs - 4 tests                                                                                                                                        |
| Bugs fixed in sessie 46:<br/>Kaart-zichtbaarheid en Dichte Kaarten conform WBF Regels (Law 16, 41D, 45A/B)                                                                                                                                                                                                                                                                                                                      | ✅ Sessie 46 afgerond  - 5 tests                                                                                                                                                   |
| 47: Configureerbare Slag-pauze (WBF Art. 65), Eindscherm & Scoretelling (Law 77/78)<br/>48: Bugfixes en UI-stabilisatie (Nasleep Sessie 47)<br/>49:Slag-delay Naleving OW, Vaste Spelende Handen N&Z, en Zuivere Slagentellers                                                                                                                                                                                                  | ✅ Sessie 47 afgerond  - 6 tests<br/>✅ Sessie 48 afgerond  - 4 tests<br/>✅ Sessie 49 afgerond  - 5 tests                                                                           |
| Hand-Evaluatie & Natuurlijke Basisbiedingen (met Goren & Zar-lessen)                                                                                                                                                                                                                                                                                                                                                            | ✅ Sessie 50 afgerond  - 12 tests                                                                                                                                                  |
| De Biedcontext & Volgorde-afhandeling (Reacties op Opening)                                                                                                                                                                                                                                                                                                                                                                     | ✅ Sessie 51 afgerond  - 17 tests                                                                                                                                                  |
| De 3-Laags Datastructuur & UI-koppeling                                                                                                                                                                                                                                                                                                                                                                                         | ✅ Sessie 52 afgerond  - 8 tests                                                                                                                                                   |
| Essentiële Conventies: Stayman 2♣ & Jacoby Transfers (2♦ / 2♥)                                                                                                                                                                                                                                                                                                                                                                  | ✅ Sessie 53 afgerond  - 10 tests                                                                                                                                                  |
| Competitief Bieden & Tussenbiedingen (LHO/RHO Context)                                                                                                                                                                                                                                                                                                                                                                          | ✅ Sessie 54 afgerond  - 13 tests                                                                                                                                                  |
| Tactische Heuristieken (Kwetsbaarheidstactiek & Preempts)                                                                                                                                                                                                                                                                                                                                                                       | ✅ Sessie 55 afgerond  - 11 tests                                                                                                                                                  |
| Integratie Bied-AI met de Speeltafel & Biedbox                                                                                                                                                                                                                                                                                                                                                                                  | ✅ Sessie 56 afgerond  - 5 tests                                                                                                                                                   |
| Plan de Campagne: Visuele Rust, Bied-Analyse & Personalisatie (Sessies 57 t/m 61):<br/>-  Sessie 57 (Iteratie 1): Speeltafel Stabilisatie & Rust<br/>-  Sessie 58 (Iteratie 2): Gecomprimeerde Biedbox & Overzicht<br/>-  Sessie 59 (Iteratie 3): Het Bied-Analyse Scherm (Popup)<br/>-  Sessie 60 (Iteratie 4): Voorkeuren, Taal & Sorteervolgorde<br/>-  Sessie 61 (Iteratie 5): Kaartbeelden Kiezen & Consistente Naamgeving | ✅ Sessie 57 afgerond  - 5 tests<br/>✅ Sessie 58 afgerond  - 5 tests<br/>✅ Sessie 59 afgerond  - 10 tests<br/>✅ Sessie 60 afgerond  - 10 tests<br/>✅ Sessie 61 afgerond  - 7 tests |
| Bugfix Biedmotor: Zwakke Twee / Openingslogica                                                                                                                                                                                                                                                                                                                                                                                  | ✅ Sessie 62 afgerond  - 5 tests                                                                                                                                                   |
| Ergonomie: Slagdelay met Bevestigingsoptie & OW-spel Weergave                                                                                                                                                                                                                                                                                                                                                                   | ✅ Sessie 63 afgerond  - 6 tests                                                                                                                                                   |
|                                                                                                                                                                                                                                                                                                                                                                                                                                 |                                                                                                                                                                                   |
|||
|||
|||
|||
|||
|||
|||
|||

**Verifieer de staat altijd zelf** voordat je verdergaat:

```bash
cd ~/MyBridge
git log --oneline
git status
npm test
npm run typecheck
```

Verwacht: all tests groen, typecheck schoon, working tree clean.

---

## 3. Technische keuzes

| Aspect       | Keuze                                                                                                                                                                                                                                                                                                                                   | Reden                                                                                            |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Node         | 22 LTS (min. 20.19 / 22.12)                                                                                                                                                                                                                                                                                                             | Vite vereist `node:util.styleText` (Node 20.12+)                                                 |
| Vite         | 5.4, niet 8                                                                                                                                                                                                                                                                                                                             | Vite 8 gebruikt Rolldown met native binaries en strengere Node-eis. Bewust conservatief gekozen. |
| Vitest       | 2.x                                                                                                                                                                                                                                                                                                                                     | Compatibel met Vite 5                                                                            |
| TypeScript   | 5.6, `strict: true`                                                                                                                                                                                                                                                                                                                     | Geen `any`, geen `@ts-ignore`                                                                    |
| Testomgeving | `node`                                                                                                                                                                                                                                                                                                                                  | Engine-tests zijn puur; geen DOM nodig. Bij UI-tests omzetten naar `happy-dom`.                  |
| Typecheck    | `npm run typecheck``********Huidig sessienummer:******** 10 (afgerond) — volgende wordt 11********Conventie:******** Doorlopende nummering in DECISIONS.md, één entry per sessie.********Aandachtspunt:******** AI Studio genereert autonoom sessienummers; controleer altijd tegen DECISIONS.md voordat je een nieuw nummer gebruikt.` | Nooit `tsc` direct — een systeem-tsc schaduwt de lokale versie                                   |
| Licentie     | MIT                                                                                                                                                                                                                                                                                                                                     | Maximale vrijheid; Apache 2.0 van DDS is compatibel                                              |
| Attributie   | `LICENSES/` map                                                                                                                                                                                                                                                                                                                         | Apache 2.0-tekst + copyrightvermelding voor Bo Haglund (DDS)                                     |

---

## 4. Repo-indeling

De werkelijke bestandslijst staat in git. Genereer hem wanneer je hem nodig hebt:

```
git ls-files                                 # alle tracked bestanden
git ls-files | sed 's|[^/]*$||' | sort -u    # alleen mappen
```

Naamconventie: `src/engine/<onderwerp>.ts` hoort bij `test/<onderwerp>.test.ts`.

Dat is stabiel, kort, en het kan niet uit de pas lopen. De structuur verandert misschien twee keer per jaar; de bestandslijst verandert elke sessie. 

Als je de letterlijke boom toch wilt Dan niet met de hand, maar genereren:

```
tree -I 'node_modules|dist|.git' --charset ascii > docs/tree.txt
```

## 5. Besluitenlog (samenvatting)

> Volledige versie in `DECISIONS.md`.

| Datum      | Beslissing                                                                                                                                                              |
| ---------- | -----------------------------------------------------------------------------------------------------------------------------------------------------------------------:|
| 2026-10-27 | Vite 5.4 in plaats van 8 — minder native binaries, bredere Node-compatibiliteit                                                                                         |
| 2026-10-27 | Node-minimum vastgelegd in `engines`-veld                                                                                                                               |
| 2026-10-27 | Vitest als testframework, omgeving `node`                                                                                                                               |
| 2026-10-27 | MIT-licentie voor eigen code; Apache 2.0-attributie voor DDS voorbereid                                                                                                 |
| 2026-10-28 | B13 toegevoegd: wetartikelen altijd verifiëren tegen officiële brontekst, nooit uit het hoofd. Aanleiding: hallucinated referentie "Art. 35-37"; correct is Laws 17-23. |

---

## 6. Openstaande punten

De plekken van bugs en wensen:

- Lijst open bugs en issues in ./BUGS.md inclusief UI onvolkomenheden

- Opgeloste zaken uit ./BUGS.md worden verplaatst naar docs/BUGS_ARCHIVE.md

- Grotere UI wijzigingen (bijvoorbeeld visuele stijl bidding box) in docs/TODO_UI.md

---

## 7. Volgende stap(pen):

Sessie 64 — Afspel-AI / Derde Man Logica Versterken

## 8. Proceslessen

*Deze zijn duur betaald. Ze zijn de reden dat het protocol bestaat.*

**1. AI Studio voegt ongevraagde dingen toe.** In sessie 1 kwam Tailwind mee, terwijl de opdracht letterlijk zei "geen UI-werk". Het model kiest standaard de nieuwste en meest prominente opties uit zijn trainingsdata.
→ *Maatregel:* vraag vóór de code om een dependency-lijst met rechtvaardiging per pakket. Controleer `package.json` na elke sessie.

**2. Bleeding-edge versies breken de omgeving.** Vite 8 met Rolldown vereist Node 20.12+ vanwege `node:util.styleText`. Dat stond nergens in de opdracht.
→ *Maatregel:* kies versies bewust, niet "nieuwste". Noteer de Node-eis.

**3. Geen vangnet is het echte risico.** Er was nooit gecommit, dus toen `package.json` corrupt raakte door `npm pkg delete`, was er geen weg terug.
→ *Maatregel:* commit vóór je experimenteert, niet erna. Elke sessie eindigt met een commit.

**4. Modellen verzinnen wetartikelen.** "WBF Art. 35-37" voor biedlegaliteit was verzonnen. Correct is Laws 17-23.
→ *Maatregel:* B13. Elk wetartikel verifiëren tegen de brontekst, en het nummer in het commentaar opnemen zodat het falsifieerbaar is.

**5. Te veel wijzigingen tegelijk.** De architect gaf vier wijzigingen in één bericht, waarna niet meer te achterhalen was welke het brak. Dat is exact wat protocol B3 verbiedt.
→ *Maatregel:* één wijziging, dan verifiëren, dan de volgende. Geldt ook voor de architect.

**6. Sessienummers.** **Huidig sessienummer:** 10 (afgerond) — volgende wordt 11
**Conventie:** Doorlopende nummering in DECISIONS.md, één entry per sessie.
**Aandachtspunt:** AI Studio genereert autonoom sessienummers; controleer altijd tegen DECISIONS.md voordat je een nieuw nummer gebruikt.

**7. Committen zonder check.** In sessie 10 heb ik gecommit terwijl de typecheck rood was. Oorzaak: ik liep npm test en typecheck los en vergat de laatste. Maatregel: npm run check (typecheck + test in één commando) draaien vóór élke commit. Staand vereiste vanaf nu.

**8. Testgroei.** Sessie 13: +46 tests (143 → 189). Sessie 14: +24 tests (143 → 189).
→ *Lessen:* Corpus-integratie levert significante testdekking op. Unit-tests alleen zijn onvoldoende.

**9. Wetreferenties blijven kritiek.** Eerdere drift ("Art. 35-37" verzonnen) → B13 ingesteld.
→ *Effect:* Geen nieuwe hallucinaties in sessie 13 en 14. Wetreferenties altijd geverifieerd

**10.Domeinkennis in huis.** De architect is bridge-expert; de AI is software-expert.
 Wanneer bridgelogica onduidelijk is: vraag de architect, niet het web.

**11. Achtergebleven experimentele regels.** Sessie 16: dode aanroep in een test
(`const res = ...` zonder gebruik) met verouderd commentaar. `tsc` ving het als TS6133.
→ *Les:* cleanup (stap 4a) betreft niet alleen imports, maar ook achtergebleven
experimentele regels en commentaren die niet meer bij de code passen.

**12. Testaantallen in documentatie lopen achter.** Sessie 15: DECISIONS.md meldde 207
tests terwijl er 212 groen waren. Sessie 16: verslag meldde 236 terwijl het 237 werd na
een late toevoeging. Les: check de aantallen tests altijd.
→ *Les:* het testaantal in DECISIONS.md wordt pas vastgelegd ná de laatste groene
`npm run check`, niet tijdens het schrijven van het verslag. 

**13. Team-naam inconsistentie en andere tegenstander.** Sessie 17: oorspronkelijke spechad een tegenstrijdigheid ("eerste naam is canoniek" maar "gebruik nieuwe naam") en
behandelde alle naamvariatie als warning. Na feedback: eerste naam wint, en andere
tegenstander gooit Error (niet Warning).
→ *Les:* micro-uitbreidingen zonder bestaande tests aan te passen zijn mogelijk enwenselijk om data-kwaliteit issues te vangen.

**14. Viertallen-omzetting Open/Closed.** Sessie 17: corpus-test gebruikte EuropeanYouth Teams (viertallen) in plaats van Cleveland (paren). De omzetting: twee NZ-scores
van Open en Closed kamer vergelijken, omdat de tegenstanders door de omgekeerde zit
verwisseld zijn. Dit is de N=2-reductie van Cross-IMP.
→ *Les:* corpus-classificatie moet onderscheid maken tussen paren- en viertallen-data.

## 9. Hoe je een nieuw gesprek start

Plak dit als eerste bericht:

```
Ik werk aan MyBridge, een bridge-applicatie in TypeScript.
Lees eerst docs/HANDOFF.md en docs/00_PRINCIPLES_AND_PROTOCOL.md.

Mijn rol: architect en eigenaar. Jouw rol: spec-architect en scheidsrechter.
Jij schrijft specs en testskeletten; ik bouw in AI Studio en test lokaal.

Huidige staat: [plak de output van git log --oneline, npm test en npm run typecheck]

Wat ik nu wil: [beschrijf de vraag of het probleem]
```

Dat is genoeg. Alles wat ik moet weten staat in de repo — dat is precies het punt van het protocol.

---

## 10. Onderhoud van dit bestand

Werk dit bij aan het einde van elke sessie, samen met `DECISIONS.md`. Twee minuten werk.

Wat er in moet:

- Gewijzigde status in §2
- Nieuwe beslissingen in §5
- Nieuwe openstaande punten in §6
- De volgende stap in §7
- Nieuwe proceslessen in §8

Zonder dit onderhoud begint elk nieuw gesprek opnieuw bij nul, en dan is de hele exercitie zinloos.
