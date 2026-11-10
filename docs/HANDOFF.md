# MyBridge — Handoff

> **Lees dit eerst** bij een nieuw gesprek, een nieuwe sessie of na een pauze van weken.
> Dit bestand is bewust kort en stabiel: alleen wat nodig is om te beginnen. Detail staat in de bestanden uit §2.

**Laatst bijgewerkt:** 2026-11-08 (status t/m sessie 73)

---

## 1. Project

- Bridge-applicatie in TypeScript, gebouwd als **oefening in AI-ondersteunde softwareontwikkeling**. Geen product, geen support, geen commercieel doel; mogelijk later publiek of weggegeven.
- Domein `mybridge.nl` is vastgelegd t/m oktober 2027.
- **Rollen:** de eigenaar is architect en bridge-expert. De AI is spec-architect en scheidsrechter en schrijft specs en testskeletten. Gebouwd wordt in AI Studio, getest lokaal.
- **Bindend protocol:** `docs/00_PRINCIPLES_AND_PROTOCOL.md`. Bij conflict met wat dan ook wint dat document.

---

## 2. Waar staat wat

Eén feit, één plek. Wat hier niet staat, staat in:

| Onderwerp                                        | Bestand                              | Bijwerken                                     |
| ------------------------------------------------ | ------------------------------------ | --------------------------------------------- |
| Spelregels voor het werken (protocol, B-regels)  | `docs/00_PRINCIPLES_AND_PROTOCOL.md` | zelden                                        |
| Besluiten, per sessie één entry, testaantallen   | `DECISIONS.md`                       | elke sessie                                   |
| Sessiehistorie (wat is wanneer gebouwd)          | `docs/SESSIONS.md`                   | elke sessie: één regel onderaan               |
| Open bugs en UI-onvolkomenheden                  | `BUGS.md`                            | doorlopend; opgelost → `docs/BUGS_ARCHIVE.md` |
| Grotere UI-wensen                                | `docs/TODO_UI.md`                    | doorlopend; klaar = ✅                         |
| Architectuur richting volwaardig toernooisysteem | `docs/Architectuur deel 2.md`        | bij architectuurbesluiten                     |
| Bestandsboom                                     | `docs/tree.txt`                      | genereren (zie §6)                            |
| Licenties en attributie (Apache 2.0, Bo Haglund) | `LICENSES/`                          | zelden                                        |

---

## 3. Huidige staat

| Gebied                                                                                                                    | Status           | Sessies             |
| ------------------------------------------------------------------------------------------------------------------------- | ---------------- | ------------------- |
| Basis: scaffolding, kaarten, handevaluatie, shuffle (BigDeal v2.0 / Law 6E4)                                              | ✅                | vroege sessies      |
| Spelverloop: biedmotor, contractextractie, slagenspel, centrale tafel en game loop                                        | ✅                | vroeg, 42           |
| Scoring: MP/IMP (Law 78), Cross-IMP, Butler, multi-bord, VP                                                               | ✅                | vroeg, 14–18        |
| Toernooien: Swiss, Round Robin, Mitchell, Howell, parenwedstrijd end-to-end                                               | ✅                | 20–27               |
| Import/export: PBN incl. play-record                                                                                      | ✅                | 12–13, 38           |
| Import/export: LIN en RRS                                                                                                 | ⬜ in behandeling | n.v.t.              |
| Double Dummy Solver: TS-implementatie, C++/WASM (Bo Haglund) met TS als fallback                                          | ✅                | 19, 34–37, 41, 65   |
| Spelers en robots: `Speler`-interface (`MensSpeler`, `RobotSpeler`), gelaagde afspel-AI                                   | ✅                | 39–41, 64, 66–67    |
| Bied-AI en conventies: Response Tree-architectuur, Stayman, Jacoby, Vierde Kleur, Muiderberg, competitief bieden, tactiek | ✅                | 50–56, 62, 68–71    |
| UI: biedbox, speeltafel, spelflow, WBF-weergave, slagdelay, voorkeuren, kaartbeelden                                      | ✅                | 28–33, 43–49, 57–63 |
| Kaartentafel als analyse- en evaluatiehub (spelhistorie, DDS-tabel, optimaal contract)                                    | ✅                | 72–74               |
| Masterplan: Stoorgedrag op 1SA & Zwakke Twee (Landy, DONT & Lebensohl)                                                    | ✅                | 75-79               |
| Blok-specificatie: PBN Export, Importers & Kaartentafel Verfijning                                                        | ✅                | 80-87               |
| Claim-Logica & DDS-Adjudicatie aan de Kaartentafel                                                                        | ✅                | 88                  |
| NBB Lesnbrief Groen 1 - herbieding openaar                                                                                | ✅                | 89                  |
| De Spelsituatie & Hand Composer (MyBridge)                                                                                | in progress      | 90-92               |
|                                                                                                                           |                  |                     |
|                                                                                                                           |                  |                     |
|                                                                                                                           |                  |                     |
|                                                                                                                           |                  |                     |
|                                                                                                                           |                  |                     |
|                                                                                                                           |                  |                     |
|                                                                                                                           |                  |                     |

Per-sessie detail en testaantallen: `docs/SESSIONS.md` en `DECISIONS.md`.

**Verifieer de staat altijd zelf** voordat je verdergaat:

```bash
cd ~/MyBridge
git log --oneline
git status
npm run check        # typecheck + test
```

Verwacht: alles groen, typecheck schoon, working tree clean.

---

## 4. Volgende stap

### Sessieplanning: De Spelsituatie & Hand Composer (MyBridge)

#### Sessie 90 — De Engine & Constraint Solver (`src/engine/composer/`)

- **Doel:** Het bouwen van de logische motor die handen en spellen genereert op basis van strenge eisen (constraints).

- **Functionaliteit:**

  - **Puntentotalen & Verdelingen:** Instellen van HCP (High Card Points) bereik per hand (bijv. 12-14 of 18-19 punten) en minimale/maximale kaartlengtes per kleur (bijv. 5+ harten, 4+ ruiten).

  - **Sleutelkaarten Fixeren:** Mogelijkheid om specifieke kaarten (zoals $\spadesup A$ of $\heartsuit H$) vast te zetten in een hand, waarna de rest van de hand willekeurig en valide wordt aangevuld.

  - **Valideringscontrole:** Zorgen dat een gegenereerde hand altijd een legitieme bridgehand is (geen dubbele kaarten over de 4 handen heen, exact 52 unieke kaarten in het spel).

#### Sessie 91 — De Composer UI & Preview Scherm (`src/ui/components/HandComposer.tsx`)

- **Doel:** Het bouwen van het interactieve componeerscherm waar de gebruiker (of cursusleider) visueel zijn criteria instelt.

- **Functionaliteit:**

  - **Invoerscherm:** Sliders of invoervelden voor punten, kleurverdelingen per windrichting (Noord, Oost, Zuid, West), kwetsbaarheid en deler.

  - **Kaartfixatie-matrix:** Een visuele interface om specifieke sleutelkaarten direct aan te klikken en vast te zetten.

  - **Genereer & Preview:** Een knop *"Genereer Spel"* die de engine aanroept en het resultaat direct toont in de bekende vierhandenkaartweergave (`HandView`).

  - **Validatie-feedback:** Melding als een combinatie onmogelijk is (bijv. te veel punten gevraagd voor de totale deck-limiet).

#### Sessie 92 — De Directe Kaartentafel-Bridge (`src/ui/components/KaartentafelBridge.tsx`)

- **Doel:** Het koppelen van de samengestelde situatie aan de speel- en biedomgeving.

- **Functionaliteit:**

  - **Knop *"Start Speel-/Biedsessie"*:** Met één klik wordt het net samengestelde bord overgedragen aan de centrale Kaartentafel.

  - **DDS-Initialisatie:** De Double Dummy Solver berekent direct op de achtergrond de par-score en optimale lijnen voor het net gegenereerde bord.

  - **Direct Spelen / Bieden:** De gebruiker kan direct losgaan met bieden of het afspelen van de hand, inclusief de eerder gemaakte claim-logica en DDS-adjudicatie.

## 5. Technische keuzes

| Aspect       | Keuze                       | Reden                                                                                   |
| ------------ | --------------------------- | --------------------------------------------------------------------------------------- |
| Node         | 22 LTS (min. 20.19 / 22.12) | Vite vereist `node:util.styleText` (Node 20.12+)                                        |
| Vite         | 5.4, niet 8                 | Vite 8 gebruikt Rolldown met native binaries en strengere Node-eis. Bewust conservatief |
| Vitest       | 2.x                         | Compatibel met Vite 5                                                                   |
| TypeScript   | 5.6, `strict: true`         | Geen `any`, geen `@ts-ignore`                                                           |
| Testomgeving | `node`                      | Engine-tests zijn puur, geen DOM nodig. Bij UI-tests omzetten naar `happy-dom`          |
| Typecheck    | `npm run typecheck`         | Nooit `tsc` direct: een systeem-tsc schaduwt de lokale versie                           |
| Check        | `npm run check`             | Typecheck + test in één commando. Verplicht vóór elke commit                            |
| Licentie     | MIT                         | Maximale vrijheid; Apache 2.0 van DDS is compatibel                                     |
| Attributie   | `LICENSES/`                 | Apache 2.0-tekst + copyrightvermelding voor Bo Haglund (DDS)                            |

---

## 6. Repo-indeling

De bestandslijst staat in git en loopt zo nooit uit de pas. Genereer hem wanneer nodig:

```bash
git ls-files                                 # alle tracked bestanden
git ls-files | sed 's|[^/]*$||' | sort -u    # alleen mappen
tree -I 'node_modules|dist|.git' --charset ascii > docs/tree.txt   # letterlijke boom
```

Naamconventie: `src/engine/<onderwerp>.ts` hoort bij `test/<onderwerp>.test.ts`.

---

## 7. Werkafspraken (proceslessen)

*Deze zijn duur betaald. Ze zijn de reden dat het protocol bestaat.*

### Omgeving en dependencies

- **AI Studio voegt ongevraagd dingen toe** (sessie 1: Tailwind, terwijl de opdracht "geen UI-werk" zei). Het model kiest de nieuwste en meest prominente opties uit zijn trainingsdata.
  → Vraag vóór de code om een dependency-lijst met rechtvaardiging per pakket. Controleer `package.json` na elke sessie.
- **Bleeding-edge versies breken de omgeving** (Vite 8 met Rolldown vereist Node 20.12+, stond nergens in de opdracht).
  → Kies versies bewust, niet "nieuwste". Noteer de Node-eis.

### Werkwijze

- **Geen vangnet is het echte risico.** Zonder commit was een corrupte `package.json` (door `npm pkg delete`) niet te herstellen.
  → Commit vóór je experimenteert. Elke sessie eindigt met een commit.
- **Eén wijziging tegelijk** (protocol B3). Vier wijzigingen in één bericht maakten onvindbaar welke het brak.
  → Eén wijziging, verifiëren, dan de volgende. Geldt ook voor de architect.
- **Nooit committen zonder check** (sessie 10: gecommit met rode typecheck).
  → `npm run check` vóór élke commit. Staand vereiste.
- **Sessienummers:** doorlopende nummering in `DECISIONS.md`, één entry per sessie. AI Studio genereert autonoom nummers.
  → Controleer altijd tegen `DECISIONS.md` voordat je een nieuw nummer gebruikt.

### Kwaliteit en documentatie

- **Opruimen is meer dan imports** (sessie 16: dode aanroep met verouderd commentaar, door `tsc` gevangen als TS6133).
  → Cleanup (stap 4a) omvat ook achtergebleven experimentele regels en commentaar dat niet meer bij de code past.
- **Testaantallen lopen achter in documentatie** (sessie 15: 207 gemeld, 212 groen; sessie 16: 236 gemeld, 237 werd het).
  → Leg het testaantal in `DECISIONS.md` pas vast ná de laatste groene `npm run check`.
- **Corpus-integratie levert veel testdekking op;** unit-tests alleen zijn onvoldoende.

### Domein en data

- **Wetreferenties blijven kritiek.** "WBF Art. 35-37" voor biedlegaliteit was verzonnen; correct is Laws 17-23.
  → B13: elk wetartikel verifiëren tegen de brontekst en het nummer in het commentaar opnemen, zodat het falsifieerbaar is. Sinds B13 geen nieuwe hallucinaties meer (sessie 13 en 14).
- **Domeinkennis zit bij de architect.** De architect is bridge-expert, de AI is software-expert.
  → Is bridgelogica onduidelijk: vraag de architect, niet het web.
- **Tegenstrijdige spec bij naamvariatie** (sessie 17: "eerste naam is canoniek" én "gebruik nieuwe naam"). Alle variatie werd als warning behandeld.
  → Besluit: eerste naam wint; een andere tegenstander geeft Error (niet Warning). Micro-uitbreidingen zonder bestaande tests aan te passen zijn mogelijk en wenselijk om data-kwaliteitsproblemen te vangen.
- **Viertallen vs. paren** (sessie 17: corpus-test gebruikte European Youth Teams in plaats van Cleveland). Voor viertallen worden de twee NZ-scores van de Open en Closed kamer vergeleken, omdat de tegenstanders door de omgekeerde zit verwisseld zijn. Dit is de N=2-reductie van Cross-IMP.
  → Corpus-classificatie moet onderscheid maken tussen paren- en viertallendata.

---

## 8. Nieuw gesprek starten

Plak dit als eerste bericht:

```
Ik werk aan MyBridge, een bridge-applicatie in TypeScript.
Lees eerst docs/HANDOFF.md en docs/00_PRINCIPLES_AND_PROTOCOL.md.

Mijn rol: architect en eigenaar. Jouw rol: spec-architect en scheidsrechter.
Jij schrijft specs en testskeletten; ik bouw in AI Studio en test lokaal.

Huidige staat: [plak de output van git log --oneline en npm run check]

Wat ik nu wil: [beschrijf de vraag of het probleem]
```

Dat is genoeg. Alles wat de AI moet weten staat in de repo; dat is precies het punt van het protocol.

---

## 9. Onderhoud van dit bestand

**Regel:** neem hier niets op dat snel verandert of al elders staat (testaantallen, bestandslijsten, sessiehistorie, besluiten). Verwijs ernaar.

Aan het einde van elke sessie, na de laatste groene `npm run check`:

1. `DECISIONS.md`: entry voor de sessie, inclusief testaantal en nieuwe besluiten.
2. `docs/SESSIONS.md`: één regel onderaan.
3. Dit bestand: alleen **Laatst bijgewerkt**, **§4 Volgende stap**, en een rij in **§3** als de status van een gebied verandert.
4. Nieuwe proceslessen toevoegen aan **§7** (onder het juiste kopje).
5. `BUGS.md` en `docs/TODO_UI.md` bijwerken.
6. Committen.

Zonder dit onderhoud begint elk nieuw gesprek opnieuw bij nul, en dan is de hele exercitie zinloos.
