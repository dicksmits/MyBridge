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

| Onderdeel                                                         | Status                                        |
| ----------------------------------------------------------------- | --------------------------------------------- |
| Scaffolding (Vite + React + TypeScript + Vitest)                  | ✅ Werkend                                     |
| Kaart-types en handevaluatie (HCP, lengtepunten, evenwichtigheid) | ✅ 10 tests groen                              |
| Shuffle met CSPRNG + FNV-1a audit (BigDeal v2.0 / WBF Law 6E4)    | ✅ 12 tests groen                              |
| Biedmotor<br/> - Contract extractie                               | ✅ 10 tests groen                              |
| Refactor sessie: `Bieder` → `Speler` in alle files                | Sed-refactor uitgevoerd, imports gecorrigeerd |
| Slagenspel                                                        | ✅ 13 tests groen                              |
| Scoring                                                           | ⬜ Niet begonnen                               |
| Importers (PBN/LIN/RRS)<br/> - PBN  ✅ 6 tests groen               | ⬜ In behandeling                              |
| Double dummy integratie                                           | ⬜ Niet begonnen                               |
| Law 78: MP en IMP scoring                                         | ✅ 18 tests groen                              |
| UI                                                                | 🧊 Bevroren (protocol B9)                     |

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

```
MyBridge/
├── docs/
│   ├── 00_PRINCIPLES_AND_PROTOCOL.md    ← bindend protocol
│   └── HANDOFF.md                       ← dit bestand
├── src/
│   ├── types/
│   │   ├──  pbn.ts                      ← PBN tag definities
│   │   ├──  cards.ts                    ← Kaart, Kleur, Rang, Hand, HandBeoordeling
│   │   ├──  play.ts                     ← slagenspel
|   │   ├──  scoring.ts                  ← Scoring (WBF Law 77)
|   │   ├──  tournament.ts               ← MP/IMP Scoring (WBF Law 78)
|   |   └──  bidding.ts                  ← Bied-types voor MyBridge conform WBF Laws of Duplicate Bridge 2017 (Laws 17-23)
│   ├── engine/
|   |   |── bidding.ts                   ← Bied motor
│   │   ├── evaluator.ts                 ← HCP, lengtepunten, evenwichtigheid
│   │   ├── pbn.ts                       ← PBN 2.1 parser
│   │   ├── play.ts                      ← Slagen (WBF Law44)
|   │   ├──  scoring.ts                  ← Scoring (WBF Law 77)
│   │   ├── random.ts                    ← CSPRNG, rejection sampling
|   │   ├──  tournament.ts               ← MP/IMP Scoring (WBF Law 78)
│   │   └── shuffle.ts                   ← Fisher-Yates + FNV-1a audit
│   ├── ui/
│   ├── App.tsx
│   └── main.tsx
├── test/
│   ├── bidding.test.ts                  ← 10 tests
│   ├── empty.test.ts
│   ├── evaluator.test.ts                ← 10 tests
│   ├── pbn.test.ts                      ← 6 tests
│   ├── play.test.ts                     ← 13 tests
│   ├── scoring.test.ts                  ← 28 tests
│   ├── tournament.test.ts               ← 18 tests
│   └── shuffle.test.ts                  ← 12 tests
├── BUGS.md                              ← parkeerplaats voor UI-irritaties
├── DECISIONS.md                         ← besluitenlog
├── LICENSES/                            ← licenties van derden
├── LICENSE                              ← MIT
├── package.json
├── tsconfig.json
└── vite.config.ts
```

---

## 5. Besluitenlog (samenvatting)

> Volledige versie in `DECISIONS.md`.

| Datum      | Beslissing                                                                                                                                                              |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-10-27 | Vite 5.4 in plaats van 8 — minder native binaries, bredere Node-compatibiliteit                                                                                         |
| 2026-10-27 | Node-minimum vastgelegd in `engines`-veld                                                                                                                               |
| 2026-10-27 | Vitest als testframework, omgeving `node`                                                                                                                               |
| 2026-10-27 | MIT-licentie voor eigen code; Apache 2.0-attributie voor DDS voorbereid                                                                                                 |
| 2026-10-28 | B13 toegevoegd: wetartikelen altijd verifiëren tegen officiële brontekst, nooit uit het hoofd. Aanleiding: hallucinated referentie "Art. 35-37"; correct is Laws 17-23. |

---

## 6. Openstaande punten

| Item                                                   | Ernst | Notitie                                                                                |
| ------------------------------------------------------ | ----- | -------------------------------------------------------------------------------------- |
| Twee protocolbestanden met verschillende namen (NL/EN) | 2     | Eén moet weg. Risico: dubbele waarheid — een model gaat gokken welke versie geldt.     |
| `metadata.json` in repo                                | 1     | AI Studio-artefact, hoort waarschijnlijk niet in een professioneel project             |
| Chi-kwadraat test duurt ~1,6 s                         | 1     | 70% van de totale testtijd. Later inkorten of markeren als slow.                       |
| RRS-simultaanbibliotheek (Ko Vijn)                     | 3     | Juridisch: bundel géén toernooidata, alleen de importer. Pas relevant bij distributie. |

> Volledige lijst in `BUGS.md`.

---

## 7. Volgende stap: integratie& testen

---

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

---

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
