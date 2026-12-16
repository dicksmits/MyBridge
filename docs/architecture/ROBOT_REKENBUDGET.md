# Robot Reken- & Tijdbudget (Monte-Carlo PIMC / DDS)

Vastgelegd in **Sessie 381** (richting `Alpha 1.1.0`).

## 1. Feitelijke bevindingen uit de codebase

1. **Bieden is 100% regelgebaseerd:**
   - De biedengine (`src/engine/biddingEngine.ts`, `src/engine/jsonBiddingEngine.ts`, `src/engine/bidding/`, `src/engine/customConventionEvaluator.ts`) gebruikt uitsluitend deterministische regels uit de actieve JSON-systeemkaart, ingebouwde conventies, modulaire eigen JSON-conventies en WBF-legaliteitscontrole.
   - Er worden tijdens het bieden **geen** Monte-Carlo-simulaties, Double Dummy Solver (DDS)-berekeningen of score-rollouts uitgevoerd.
2. **Kaartspel-AI gebruikt PIMC + Bo Haglund DDS (WASM):**
   - De primaire solver (`src/engine/wasm/dds_web_wasm.js`, aangeroepen via `src/engine/dds/canonicalDdsSolver.ts`) evalueert consistente werelden binnen `evalueerMetPimc` (`src/engine/ai/ddsStrategy.ts`), met een begrensde TypeScript-fallback (`ts-exact-partial`) wanneer WASM niet geladen is.
   - Elke PIMC-aanroep accepteert `aantalWerelden` en `maxTijdMs` (waarvan ~40% gereserveerd is voor consistente wereldgeneratie en het restant voor DDS-evaluatie met per-wereld deadlinecheck).
   - Gebruikt in: `ddsAnalytischeKiezer` (`ddsStrategy.ts`), 3 tactische middenspel-/3e-hand-checks (`playPipeline.ts`) en adaptief slem-afspel (`slemAfspel.ts`).

## 2. Profielen & harde veiligheidsgrenzen (`src/engine/ai/robotRekenBudget.ts`)

Om web/PWA en Electron-desktopclients altijd vlot en responsief te houden, biedt **Voorkeuren → Robots (gedrag & sterkte)** 3 vaste keuzes zonder ruwe milliseconde- of node-sliders:

| Profiel | Hoofd-PIMC (werelden / max ms) | Tactische PIMC (werelden / max ms) | Slem-schaalfactor | Karakter |
| --- | --- | --- | --- | --- |
| `vlot` | 12 / 55 ms | 5 / 22 ms | `0.7×` | Snelste respons, ideaal voor oefenen of lichtere apparaten |
| `wedstrijd` *(standaard)* | 24 / 120 ms | 8 / 35 ms | `1.0×` | Gebalanceerde club-/wedstrijdsterkte (identiek aan bestaande baseline) |
| `doordacht` | 40 / 220 ms | 14 / 65 ms | `1.4×` | Diepere analyse in eindspel en slem met kleine extra denktijd |

### Harde plafonds (`begrensPimcBudget`)
- **Werelden:** strikt begrensd op `[4, 48]` (`MIN_VEILIGE_PIMC_WERELDEN` .. `MAX_VEILIGE_PIMC_WERELDEN`).
- **Tijdsdeadline:** strikt begrensd op `[15 ms, 250 ms]` (`MIN_VEILIGE_PIMC_TIJD_MS` .. `MAX_VEILIGE_PIMC_TIJD_MS`) in productie. Alleen in expliciete testmodus (`isTestEnv`) mag `Infinity` doorstromen; eindige extreme overrides (zoals `5000 ms`) worden ook dan veilig afgekapt.

## 3. Opslag & corruptieherstel

- Opgeslagen als `robotRekenBudget`, `robotBiedAgressiviteit` en `robotSpeelPauze` in `PlayerPreferences` (`src/utils/playerPreferences.ts`) en `UserPreferencesStore` (`src/stores/userPreferencesStore.ts`), inclusief volledige profiel-JSON-backup/herstel en migratie van oudere opgeslagen profielen.
- Ongeldige, handmatig aangepaste of verouderde waarden worden bij het laden direct genormaliseerd naar `'wedstrijd'` / `'normal'` / `'normal'` en live gesynchroniseerd met de robotmodules.

## 4. 3-staps robot-sliders: Biedagressiviteit & Speelpauze robots (Sessie 387)

Op **Voorkeuren → Robots (gedrag & sterkte)** worden alle drie de robotinstellingen uniform aangeboden via de toegankelijke 3-staps slidercomponent `src/ui/components/ThreeStepSlider.tsx` (`role="slider"`, klikbaar, versleepbaar en toetsenbordbestuurbaar, Zero Layout Shift):

1. **Denkniveau** (`robotRekenBudget`): `vlot` (`0`) / `wedstrijd` (`1`, standaard) / `doordacht` (`2`).
2. **Biedagressiviteit** (`robotBiedAgressiviteit` in `src/engine/ai/robotGedrag.ts`):
   - `defensive` (`0`): terughoudender op vrijwillige grensgevallen (vlakke 12 HCP opening, krappe 1-/2-niveau volgbiedingen, 8–9 HCP uitpas-heropening).
   - `normal` (`1`, standaard): nul aanpassing (`delta = 0`), exact gelijk aan het systeemkaart-biedgedrag.
   - `aggressive` (`2`): ondernemender op grensgevallen (lichte 11 HCP opening met goede honneurs, krappe volgbiedingen en 7+ HCP uitpas-heropening).
3. **Speelpauze robots** (`robotSpeelPauze` in `src/engine/ai/robotGedrag.ts` & `src/engine/players/robotPlayer.ts`):
   - `fast` (`250 ms`) / `normal` (`700 ms`, standaard) / `relaxed` (`1300 ms`), toegepast op zowel bieden als kaartspelen (verminderd met echte rekentijd).
   - In `animatieSnelheid === 'instant'` en in Vitest/testomgevingen levert `bepaalRobotActieVertragingMs` automatisch `0 ms`.

