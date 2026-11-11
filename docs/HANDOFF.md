# MyBridge — Handoff

> **Lees dit eerst** bij een nieuw gesprek, een nieuwe sessie of na een pauze van weken.
> Dit bestand is bewust kort en stabiel en wordt niet per sessie bijgewerkt. Wat snel verandert, staat in de bestanden uit §2.

---

## 1. Project

- Bridge-applicatie in TypeScript, gebouwd als **oefening in AI-ondersteunde softwareontwikkeling**. Geen product, geen support, geen commercieel doel; mogelijk later publiek of weggegeven.
- Domein `mybridge.nl` is vastgelegd t/m oktober 2027.
- **Rollen:** de eigenaar is architect en bridge-expert. De AI is spec-architect en scheidsrechter en schrijft specs en testskeletten. Gebouwd wordt in AI Studio, getest lokaal.
- **Bindend protocol:** `docs/protocol/PROTOCOL.md`. Bij conflict met wat dan ook wint dat document.

---

## 2. Waar staat wat

Eén feit, één plek.

| Onderwerp                                      | Bestand                                          | Bijgewerkt                                  |
| ---------------------------------------------- | ------------------------------------------------ | ------------------------------------------- |
| Protocol (principes, grondregels, templates)   | `docs/protocol/PROTOCOL.md`                      | zelden, handmatig                           |
| Proceslessen                                   | `docs/protocol/PROCESS_LESSONS.md`               | bij een nieuwe les                          |
| Projectinstructies AI Studio (Deel B)          | `docs/ai-studio/SECTIE_B.md`                     | gegenereerd; plakken in AI Studio na wijziging van Deel B |
| Wat is gedaan, besloten, open (per sessie)     | `docs/sessions/S###.md`, formaat in `docs/log/RECORD_FORMAT.md` | AI Studio schrijft één record per sessie |
| Sessieoverzicht                                | `docs/log/SESSIONS.md`                           | gegenereerd                                 |
| Besluiten per domein                           | `docs/decisions/<domein>.md`                     | curated deel zelden; blok onderaan gegenereerd |
| Specs per module                               | `docs/specs/`                                    | bij nieuwe of gewijzigde module             |
| Architectuur                                   | `docs/architecture/`                             | bij architectuurbesluiten                   |
| Roadmap en fasering                            | `docs/backlog/ROADMAP.md`                        | bij faseovergang                            |
| Open bugs en UI-wensen                         | `docs/backlog/BUGS.md`, `docs/backlog/TODO_UI.md` | doorlopend; opgelost → `docs/archive/BUGS_ARCHIVE.md` |
| Archief                                        | `docs/archive/`                                  | alleen lokaal; niet aan AI Studio leveren   |
| Licenties en attributie (Apache 2.0, Bo Haglund) | `LICENSES/`                                    | zelden                                      |
| Bestandsboom                                   | `docs/tree.txt`                                  | genereren (§5)                              |

---

## 3. Staat en volgende stap

- **Wat is gebouwd:** `docs/log/SESSIONS.md` en `docs/specs/`. **Fasering en wat nog komt:** `docs/backlog/ROADMAP.md`.
- **De volgende stap** staat in het startbericht van de sessie (de spec), niet in dit bestand.
- **Verifieer de staat altijd zelf** voordat je verdergaat:

```bash
cd ~/MyBridge
git log --oneline -5
git status
npm run docs:check   # gegenereerde documenten in sync
npm run check        # typecheck + test
```

Verwacht: alles groen, typecheck schoon, working tree clean.

---

## 4. Technische keuzes

| Aspect       | Keuze                       | Reden                                                                                   |
| ------------ | --------------------------- | --------------------------------------------------------------------------------------- |
| Node         | 22 LTS (min. 20.19 / 22.12) | Vite vereist `node:util.styleText` (Node 20.12+)                                        |
| Vite         | 5.4, niet 8                 | Vite 8 gebruikt Rolldown met native binaries en strengere Node-eis. Bewust conservatief |
| Vitest       | 2.x                         | Compatibel met Vite 5                                                                   |
| TypeScript   | 5.6, `strict: true`         | Geen `any`, geen `@ts-ignore`                                                           |
| Testomgeving | `node`                      | Engine-tests zijn puur, geen DOM nodig. Bij UI-tests omzetten naar `happy-dom`          |
| Typecheck    | `npm run typecheck`         | Nooit `tsc` direct: een systeem-tsc schaduwt de lokale versie                           |
| Check        | `npm run check`             | Typecheck + test in één commando. Verplicht vóór elke commit                            |
| Docs-scripts | `tsx` (devDependency)       | Draait `scripts/docs/` via `npm run docs` en `npm run docs:check`                       |
| Licentie     | MIT                         | Maximale vrijheid; Apache 2.0 van DDS is compatibel                                     |
| Attributie   | `LICENSES/`                 | Apache 2.0-tekst + copyrightvermelding voor Bo Haglund (DDS)                            |

**`package.json` verschilt bewust tussen de lokale repo en AI Studio** (AI Studio draait nieuwere versies). Scriptwijzigingen worden handmatig overgenomen; `package.json` wordt niet gekopieerd.

---

## 5. Repo-indeling

De bestandslijst staat in git en loopt zo nooit uit de pas. Genereer hem wanneer nodig:

```bash
git ls-files                                 # alle tracked bestanden
git ls-files | sed 's|[^/]*$||' | sort -u    # alleen mappen
tree -I 'node_modules|dist|.git|cards|cardbacks' --charset ascii > docs/tree.txt
```

Naamconventie: `src/engine/<onderwerp>.ts` hoort bij `test/<onderwerp>.test.ts`.

---

## 6. Werkwijze per sessie

1. **Spec:** de architect geeft AI Studio de spec in het startbericht. Het sessienummer volgt op het hoogste `docs/sessions/S###.md`.
2. **AI Studio** bouwt test-first, schrijft `docs/sessions/S###.md` en draait `npm run docs`.
3. **Kopiëren naar de lokale repo:** code, tests, het sessierecord en curated documenten. **Niet:** `package.json` en gegenereerde bestanden (`docs/log/SESSIONS.md`, `docs/ai-studio/SECTIE_B.md`, het blok onderaan `docs/decisions/*.md`).
4. **Lokaal:** `npm run docs`, dan `npm run check`. Nooit committen zonder groene check.
5. **Commit** naar de lokale repo en GitHub, bijvoorbeeld `S97: korte titel`.
6. Wijzig je Deel B van het protocol: `npm run docs` en plak de nieuwe `docs/ai-studio/SECTIE_B.md` in de projectinstructies van AI Studio.

---

## 7. Nieuw gesprek starten

Plak dit als eerste bericht:

```
Ik werk aan MyBridge, een bridge-applicatie in TypeScript.
Lees eerst docs/HANDOFF.md en docs/protocol/PROTOCOL.md.

Mijn rol: architect en eigenaar. Jouw rol: spec-architect en scheidsrechter.
Jij schrijft specs en testskeletten; ik bouw in AI Studio en test lokaal.

Huidige staat: [plak de output van git log --oneline -5 en npm run check]

Wat ik nu wil: [beschrijf de vraag of het probleem]
```

Alles wat de AI moet weten staat in de repo; dat is precies het punt van het protocol. Proceslessen staan in `docs/protocol/PROCESS_LESSONS.md`.

---

## 8. Onderhoud van dit bestand

**Regel:** neem hier niets op dat snel verandert of al elders staat (testaantallen, sessiehistorie, besluiten, status, volgende stap). Verwijs ernaar.

Dit bestand verandert alleen als iets stabiels verandert: rollen, technische keuzes, mappenstructuur of werkwijze. Nieuwe proceslessen gaan naar `docs/protocol/PROCESS_LESSONS.md`.
