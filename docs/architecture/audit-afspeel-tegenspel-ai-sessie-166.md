# Auditrapport Sessie 166 (Heruitvoering Opdracht 161) — Afspeel-/Tegenspel-AI, Seinsystemen & Systeemkoppeling

**Datum:** 18 november 2026  
**Sessie:** 166 (Heruitvoering van Opdracht 161 na Sessies 162 t/m 165)  
**Scope:** Volledige codebase-analyse zonder broncodewijzigingen.

---

## Inhoudsopgave
1. [Afspeel- en Tegenspel-AI (Card Play Engine)](#1-afspeel--en-tegenspel-ai-card-play-engine)
   - [1.1 Overzicht van Betrokken Bestanden](#11-overzicht-van-betrokken-bestanden)
   - [1.2 Uitkomregels (Leads — Modulair vs. Hardgecodeerd)](#12-uitkomregels-leads--modulair-vs-hardgecodeerd)
   - [1.3 Seinsystemen & Partner-interpretatie (Tegenspel)](#13-seinsystemen--partner-interpretatie-tegenspel)
   - [1.4 Afspeel- & Tegenspeltactieken](#14-afspeel---tegenspeltactieken)
2. [Biedlogica buiten het Modulaire JSON-systeem](#2-biedlogica-buiten-het-modulaire-json-systeem)
   - [2.1 Status na Sessies 164 en 165](#21-status-na-sessies-164-en-165)
   - [2.2 Resterende Niet-JSON Functies & Legacy Aliassen](#22-resterende-niet-json-functies--legacy-aliassen)
3. [Koppeling tussen `BiedSysteemData` (`uitkomenEnSignaleren`) en Speeltafel / AI](#3-koppeling-tussen-biedsysteemdata-uitkomenensignaleren-en-speeltafel--ai)
   - [3.1 Gestructureerd Schema & Systeemdefinities](#31-gestructureerd-schema--systeemdefinities)
   - [3.2 Datastroom: Systeemkaart → UI → Speeltafel → Bots & Hints](#32-datastroom-systeemkaart--ui--speeltafel--bots--hints)
4. [Vergelijking t.o.v. Opdracht 161 & Resterende Aandachtspunten](#4-vergelijking-tov-opdracht-161--resterende-aandachtspunten)

---

## 1. Afspeel- en Tegenspel-AI (Card Play Engine)

### 1.1 Overzicht van Betrokken Bestanden

| Bestand | Regels | Rol in de Architectuur (Status S166) |
| :--- | :--- | :--- |
| `src/engine/ai/playPipeline.ts` | 2123 | **Kernmotor:** 3-laags pipeline (`evalueerSpeelKaartMetTrace`, `evalueerSpeelKaartSync`, `evalueerSpeelKaartPipeline`). Leest `normaliseerUitkomenEnSignaleren(context.uitkomenEnSignaleren)` uit voor modulaire uitkomsten, aanloop/afwerp/tellen, Lavinthal en partner-signaalinterpretatie. |
| `src/engine/play/cardPlayRuleCatalog.ts` | 590 | **Regelcatalogus:** **47** gedefinieerde kaartspelregels (**46** `implemented`, **1** `planned`: `DEC_UNBLOCK_ENTRIES`). Bevat sinds S163/S165 ook 12 modulaire uitkomst- en signaalregels. |
| `src/engine/ai/ddsStrategy.ts` | 246 | **Laag 3 Solver:** WASM Double Dummy Solver (`berekenDDS`) integratie en strategische kaartselectie (`SOLVER_DDS_OPTIMAL`). |
| `src/engine/ai/planVanAanpak.ts` | 360 | **Dummy-analyse & Speelplan:** Vaste slagen, snitkansen, tenaces, lengte-ontwikkeling en troeftrekken. |
| `src/engine/saSpeelplan.ts` | 135 | **SA 7-Stappenplan (NBB Groen 9):** `analyseerSASpeelplan` (vaste slagen, tekort, werkkleur, `DEC_HOLD_UP` / `DEC_SA_PLAN`). |
| `src/engine/ai/handCounting.ts` | 344 | **Handentelling & Veiling-prior:** Statistisch afleiden van kleurlengtes en HCP-grenzen uit het biedverloop. |
| `src/engine/players/robotPlayer.ts` | 315 | **Robotspeler:** Geeft `uitkomenEnSignaleren` en via `bepaalSignalSystemUitConfig` afgeleid `signalSystem` door aan `playPipeline`. |
| `src/engine/table/gameTable.ts` | 717 | **Tafelsimulatie:** Orkestreert 13 slagen (Law 44/45), legt kaartvolgorde (`kaarten`, `uitkomer`) vast in `SlagVoltooid`, en geeft bij ingestelde `systeemIdNZ`/`systeemIdOW` de bijbehorende `uitkomenEnSignaleren` mee aan spelers. |
| `src/engine/learningModeHelper.ts` | 470 | **Trainingshints & Undo:** `berekenSpeelHint` draait synchroon `evalueerSpeelKaartSync` met `uitkomenEnSignaleren`, `bepaalSignalSystemUitConfig` en `gespeeldeSlagen`. |
| `src/engine/play.ts` | 203 | **Wettelijke Regels (WBF Law 44):** Bekennen (`kanVolgenMetKleur`), legaliteit (`magKaartSpelen`), slagwinnaar (`determineSlagWinnaar`). |
| `src/engine/biddingSchema.ts` | 371 | **Modulaire Schema-laag:** `UitkomenEnSignalerenConfig`, `normaliseerUitkomenEnSignaleren` en `bepaalSignalSystemUitConfig`. |
| `src/types/cardPlayTracing.ts` | 82 | **Trace-types:** `PlayRole`, `DecisionSource`, `SignalSystem` (`'STANDARD_HIGH_LOW' \| 'SCHIEDAMS_DISCARD'`), `SignalMeaning`, `CardPlayTrace`. |

---

### 1.2 Uitkomregels (Leads — Modulair vs. Hardgecodeerd)

De uitkomstselectie in `src/engine/ai/playPipeline.ts` (`evalueerUitkomstOfVoorspelen`, regels 775–1305) combineert nu vaste tactische ankerregels met directe aansturing vanuit `losEffectieveLeadsConfigOp(context, activeSignalSystem)` (die `normaliseerUitkomenEnSignaleren` aanroept zodra `context.uitkomenEnSignaleren` aanwezig is):

1. **Partner-signaalopvolging & Aftroever-Lavinthal (vervolgslagen, nieuw in S163/S165):**
   - `SIG_LAVINTHAL_SUIT_PREFERENCE`: Als `lavinthalBijAftroever === true`, partner aantoonbaar renonce is in een nevenkleur (`vindPartnerRenonceAftroever`) en wij een voorkeur voor hoogste of laagste resterende nevenkleur hebben, speelt de verdediger hoog of laag in de aftroefkleur.
   - `DEF_FOLLOW_PARTNER_SIGNAL`: Leest via `interpreteerPartnerSignaal` het meest recente aan-, af- of preferentiesignaal van partner uit `gespeeldeSlagen` (`kaarten`) en zet een aangemoedigde kleur voort (of mijdt afgeseinde kleuren).
2. **A-H combinatie tegen troef (`ahTegenKleur` — Modulair):**
   - `'aas-van-ah'` → Aas (`LEAD_ACE_FROM_AK`).
   - `'heer-van-ah'` → Heer (`LEAD_KING_FROM_AK`, o.a. ACOL Standaard).
   - `'heer-van-ah-sec'` → Heer uit exact 2-kaart A-H sec (`LEAD_KING_FROM_AK`), Aas uit A-H-x(+) (`LEAD_ACE_FROM_AK`, o.a. Bridge TV).
3. **Hoogste van aaneengesloten/gebroken honneurserie (`LEAD_TOP_OF_SEQUENCE`):**
   - Herkent A-H-V, H-V-B, V-B-10, B-10-9, 10-9-8, H-V-10, V-B-9 en B-10-8 en start met `kaarten[0]`.
4. **Partners geboden kleur (`LEAD_PARTNERS_SUIT`):**
   - Hoog van doubleton, laagste van 3+ (slaat kleuren over die partner inmiddels heeft afgeseind).
5. **Singleton tegen troef (`LEAD_SINGLETON`):**
   - Singleton in nevenkleur (geen Aas) bij meerkleurige hand tegen troefcontract.
6. **Interne serie van 3 kaarten (`LEAD_INTERNAL_SEQUENCE`, nieuw in S163/S165):**
   - Herkent `vindInterneSerieKaart`: **H-B-10** (zonder V) → **Boer**; **V-10-9** (zonder B) → **10**; **A-B-10** (zonder H/V, alleen tegen SA) → **Boer**.
7. **Kleuruitkomst tegen troef (`uitkomstKleurStijl` — Modulair):**
   - `'1-3-5'` (`LEAD_135`): Uit 3/4-kaart → 3e van boven (`kaarten[2]`); uit 5+-kaart → 5e van boven (`kaarten[4]`).
   - `'hoogste-kleintje-plaatje'`: Met plaatje ($\ge$ Boer) → laagste (`LEAD_SMALL_FROM_HONOR`); zonder plaatje → hoogste (`LEAD_SECOND_FROM_BAD_SUIT`).
   - `'4e-van-boven'` (standaard): Uit 4+-kaart → 4e van boven (`LEAD_FOURTH_FROM_LONGEST`).
8. **SA-uitkomst (`uitkomstSAStijl` — Modulair):**
   - `'kleintje-plaatje-2e-slecht'`: Met plaatje ($\ge$ Boer) → laagste (`LEAD_SMALL_FROM_HONOR`); zonder plaatje → 2e van boven (`LEAD_SECOND_FROM_BAD_SUIT`).
   - `'mud'`: Uit kleurlengte $\ge 3$ zonder plaatje → middelste/2e kaart (`LEAD_MUD`); anders 4e van boven.
   - `'4e-van-boven'` (standaard): 4e van boven (`LEAD_FOURTH_FROM_LONGEST`).
9. **Doubleton (`LEAD_TOP_OF_DOUBLETON`), Directe winstkaart Aas (`LEAD_ACE_FROM_AK`), Troefuitkomst (`LEAD_TRUMP`) & Laagste fallback:**
   - Actief als geen van bovenstaande regels van toepassing is.

> **Conclusie Uitkomsten:** Vrijwel alle uitkomstkeuzes (A-H, 1e/3e/5e vs. 4e vs. kleintje-plaatje/2e-van-slecht/MUD, en interne series) zijn nu **volledig modulair gekoppeld** aan `uitkomenEnSignaleren`. Alleen de globale prioriteitsvolgorde tussen categorieën (bijv. *AK → serie → partner → singleton → interne serie → lengte-uitkomst*) ligt nog vast in TypeScript.

---

### 1.3 Seinsystemen & Partner-interpretatie (Tegenspel)

In `src/types/cardPlayTracing.ts` is het UI/summary-type `SignalSystem` (`'STANDARD_HIGH_LOW' | 'SCHIEDAMS_DISCARD'`) bewust ongewijzigd gelaten voor UI- en testcompatibiliteit, maar intern stuurt `playPipeline.ts` afzonderlijk op alle vier de modulaire velden uit `UitkomenEnSignalerenConfig`:

| Seinaspect | Positie in Slag | Ondersteunde Stijlen | Regel-ID's (`cardPlayRuleCatalog.ts`) |
| :--- | :--- | :--- | :--- |
| **Aanlopen (`aanloopStijl`)** | 3e hand onder partner's veilige winnaar ($\ge 2$ spotkaarten $\le 10$) | `'hoog-aan'`, `'laag-aan'`, `'schiedams'`, `'oneven-aan'` | `SIG_STD_ATTITUDE_*`, `SIG_SCHIEDAMS_ENCOURAGE_LOW` / `DISCOURAGE_HIGH`, `SIG_ODD_EVEN_ENCOURAGE` / `DISCOURAGE` |
| **Afwerpen (`afwerpStijl`)** | 2e/3e/4e hand bij renonce (`evalueerAfwerpMetSignaal`) | `'hoog-aan'`, `'laag-aan'`, `'schiedams'` (zwart↔rood + neutrale 6), `'oneven-aan'`, `'lavinthal'` | Idem + `SIG_SCHIEDAMS_SUIT_PREFERENCE`, `SIG_SCHIEDAMS_NEUTRAL_6`, `SIG_LAVINTHAL_SUIT_PREFERENCE` |
| **Tellen (`tellenStijl`)** | 2e hand bij volgen van nevenkleur (alleen als `uitkomenEnSignaleren` gezet is en $\ge 2$ spotkaarten) | `'hoog-even'`, `'laag-even'` | `SIG_STD_COUNT_EVEN` / `ODD`, `SIG_REV_COUNT_EVEN` / `ODD` |
| **Aftroever (`lavinthalBijAftroever`)** | 1e hand wanneer partner renonce in nevenkleur toonde | `true` / `false` | `SIG_LAVINTHAL_SUIT_PREFERENCE` (`SUIT_PREFERENCE_*`) |
| **Partner-uitlezing** | 1e hand vanaf slag 2 (`interpreteerPartnerSignaal`) | Interpreteert aanloop- en afwerpsignalen uit `gespeeldeSlagen.kaarten` conform actief paarprofiel | `DEF_FOLLOW_PARTNER_SIGNAL` |

#### Wat nog ontbreekt in Seinsystemen
- **Smith-echo:** Niet geïmplementeerd in `biddingSchema.ts` en `playPipeline.ts`.
- **Tellen in 3e/4e hand of onder leider's aas/heer in specifieke situaties:** Distributiesignalen (`tellenStijl`) zijn nu actief in 2e hand wanneer `uitkomenEnSignaleren` aanwezig is (om regressies met `DEF_SECOND_HAND_LOW` bij contextloze aanroepen te voorkomen).
- **2e/3e slag opvolging na MUD:** `MUD` kiest de juiste startkaart in slag 1, maar volgt in de tweede slag van dezelfde kleur nog niet bewust "Up then Down".

---

### 1.4 Afspeel- & Tegenspeltactieken

- **Leider-heuristieken (`playPipeline.ts` & `planVanAanpak.ts`):**
  - `DEC_DRAW_TRUMPS` (troeftrekken volgens `PlanVanAanpak`), `DEC_RUFF_IN_SHORT_HAND` (introeven in korte dummy-hand), `DEC_FINESSE` (snit richting A-V of H-B tenace), `DEC_CASH_WINNING_HONORS` (direct Aas incasseren), `DEC_DEVELOP_LONG_SUIT` (lengte vrijspelen).
  - *Aandachtspunt:* `src/engine/saSpeelplan.ts` (`analyseerSASpeelplan` voor `DEC_HOLD_UP` en `DEC_SA_PLAN`) bestaat en wordt getest voor educatieve SA-analyse, maar wordt door `evalueerLaag2Beslissing` in `playPipeline.ts` nog **niet** aangeroepen tijdens daadwerkelijk kaartspel. `DEC_UNBLOCK_ENTRIES` staat nog op `status: 'planned'`.
- **Tegenspel-heuristieken (`playPipeline.ts`):**
  - 2e hand: `DEF_COVER_HONOR_WITH_HONOR`, modulaire telling (`SIG_*_COUNT_*`), `DEF_SECOND_HAND_LOW`.
  - 3e hand: modulaire aanloop (`SIG_*`), `DEF_THIRD_HAND_ECONOMICAL`, `DEF_THIRD_HAND_LOWEST_OF_EQUALS`, `DEF_THIRD_HAND_HIGH`, `DEF_RUFF_OR_OVERRUFF`.
  - 4e hand: `DEF_PARTNER_PROTECTION`, `DEF_FOURTH_HAND_CHEAPEST_WIN` / `DEF_RUFF_OR_OVERRUFF`, `DEF_FOURTH_HAND_DUCK`.
  - Renonce: `DEF_AVOID_UNDERRUFF_DISCARD` en `evalueerAfwerpMetSignaal`.
- **Analytische Hook (`ddsStrategy.ts`):**
  - Indien `analytischeKiezer` actief is, kiest Laag 3 (`SOLVER_DDS_OPTIMAL`) vóór Laag 2 via WASM DDS (met TypeScript-fallback `exactPartialDds.ts` / `double-dummy.ts`).

---

## 2. Biedlogica buiten het Modulaire JSON-systeem

### 2.1 Status na Sessies 164 en 165

De opschoning uit **Sessie 164** (gecorrigeerd in **Sessie 165**) heeft de grootste blokken dode procedurele code verwijderd:
- **Verwijderd:** `bepaalAntwoordOpOpening`, `bepaalVolgbod`, `bepaalCompetitiefBod`, `BIED_TO_CARDS_KLEUR` en het losse bestand `src/engine/biddingTactics.ts`.
- **Actieve biedmotor:** `GameTable`, `RobotSpeler`, `HandComposer`, `learningModeHelper` en `kiesBiedingMetTrace` gebruiken uitsluitend `bepaalBieding` → `bepaalBiedingMetJSON`.
- **Hersteld in S165 (`src/engine/biddingEngine.ts`):** `berekenAgressieModifier` (`-2` gunstig, `+1` ongunstig, `0` neutraal) en `bepaalPreemptOpening` (HCP-bereik `5–10` / `6–10` / `7–11` én uitsluiting bij 4+-kaart in andere hoge kleur conform `docs/specs/03_TACTISCHE_HEURISTIEKEN_EN_PREEMPTS.md`).

### 2.2 Resterende Niet-JSON Functies & Legacy Aliassen

1. **`bepaalNatuurlijkeOpening` / `bepaalOpeningsBod` (`src/engine/biddingEngine.ts`, regels 132–205):**
   - Nog aanwezig voor backwards-compatibele unit-tests in `test/bidding-engine.test.ts` (secties 1–3). Wordt in de applicatie zelf **niet** gebruikt voor bieden.
2. **`kanOpenen` (`src/engine/biddingEngine.ts`, regel 118):**
   - Wordt naast `test/bidding-engine.test.ts` nog gebruikt in `src/engine/bridge/tracing.ts` (regel 484) voor trace-analyse van de openingsdrempel.
3. **Interne tabel `KLEUR_RANG` (`biddingEngine.ts`, regel 218) & `parseJsonBodNaarBieding`:**
   - Datastructuur- en conversiehulpmiddelen; geen biedregels.
4. **Legacy-aliassen voor oude opgeslagen systeemkaarten (bewust behouden):**
   - `FAMILIE_NAAM_ALIASSEN` in `src/engine/biddingAnalysis.ts` (regel 36).
   - `legacyFamilieAliassen` in `src/engine/biddingValidator.ts` (regel 42).

---

## 3. Koppeling tussen `BiedSysteemData` (`uitkomenEnSignaleren`) en Speeltafel / AI

### 3.1 Gestructureerd Schema & Systeemdefinities

In `src/engine/biddingSchema.ts` bevat `UitkomenEnSignalerenConfig` naast de leesbare systeemkaart-tekstvelden (`uitkomstTegenKleur`, `uitkomstTegenSA`, `aanloopSignaal`, `afwerpSignaal`, `tellenSignaal`) zeven gestructureerde keuzevelden:
- `uitkomstKleurStijl`: `'1-3-5' | '4e-van-boven' | 'hoogste-kleintje-plaatje'`
- `uitkomstSAStijl`: `'4e-van-boven' | 'kleintje-plaatje-2e-slecht' | 'mud'`
- `ahTegenKleur`: `'aas-van-ah' | 'heer-van-ah' | 'heer-van-ah-sec'`
- `aanloopStijl`: `'hoog-aan' | 'laag-aan' | 'oneven-aan' | 'schiedams'`
- `afwerpStijl`: `'hoog-aan' | 'laag-aan' | 'oneven-aan' | 'schiedams' | 'lavinthal'`
- `tellenStijl`: `'hoog-even' | 'laag-even'`
- `lavinthalBijAftroever`: `boolean`

Alle 4 systeemdefinities zijn ingevuld met deze velden:
- `src/data/bidding/systems/nbb-biedermeijer-blauw.json` (`4e-van-boven`, `aas-van-ah`, `hoog-aan`, `hoog-even`, `lavinthalBijAftroever: true`)
- `src/data/bidding/systems/nbb-biedermeijer-groen.json` (`4e-van-boven`, `aas-van-ah`, `hoog-aan`, `hoog-even`, `lavinthalBijAftroever: true`)
- `src/data/bidding/systems/acol-standaard.json` (`4e-van-boven`, `heer-van-ah`, `hoog-aan`, `hoog-even`, `lavinthalBijAftroever: false`)
- `examples/bridge-tv/bridge-tv.json` (`1-3-5`, `heer-van-ah-sec`, `kleintje-plaatje-2e-slecht`, `laag-aan`, `laag-even`, `lavinthalBijAftroever: true`)

Oudere JSON-bestanden zonder gestructureerde velden worden automatisch backwards-compatible genormaliseerd via `normaliseerUitkomenEnSignaleren`.

### 3.2 Datastroom: Systeemkaart → UI → Speeltafel → Bots & Hints

De verbinding die in Opdracht 161 nog volledig verbroken was, loopt sinds Sessie 165 als volgt door de hele keten:

1. **Conventiebeheer (`ConventionManagerView.tsx` & `systemCardHelpers.ts`):**
   - Hoofdstuk 6 ("Uitkomen & Signaleren") toont badges voor standaardsystemen en modulaire dropdowns/toggles voor eigen systemen, met automatische tekstgeneratie voor PDF-export (`SysteemkaartPdfView.tsx`).
2. **Persoonlijke Voorkeuren (`PlayerPreferencesModal.tsx`):**
   - De actieve seinsysteem-kiezer is vervangen door een verwijzing naar de Systeemkaart (alleen twee verborgen test-elementen voor B6-compatibiliteit blijven over).
3. **Speeltafel (`GameTable.tsx` & `src/engine/table/gameTable.ts`):**
   - `GameTable.tsx` leidt `leadsNZ` en `leadsOW` af via `getActiefJsonSysteem` + `bepaalStandaardUitkomenEnSignaleren` en berekent `activeSignalNZ`/`activeSignalOW` met de gedeelde helper `bepaalSignalSystemUitConfig`.
   - Sinds S165 overschrijven `useEffect` / `handleSavePreferences` op `preferences.signalSystem` de systeemkaart-instellingen van de bots **niet** meer.
   - `EngineGameTable` geeft bij ingestelde `systeemIdNZ`/`systeemIdOW` de bijbehorende `uitkomenEnSignaleren` direct mee in de `SpeelContext` en legt alle 4 kaarten (`kaarten`, `uitkomer`) vast in `SlagVoltooid`.
4. **Robotspeler & Hints (`robotPlayer.ts`, `learningModeHelper.ts`, `playPipeline.ts`):**
   - Zowel `RobotSpeler.kiesSpeelKaart` als `berekenSpeelHint` (inclusief `gespeeldeSlagen`) en `playPipeline.ts` geven `uitkomenEnSignaleren` voorrang boven oudere fallback-voorkeuren.

---

## 4. Vergelijking t.o.v. Opdracht 161 & Resterende Aandachtspunten

| Onderdeel uit Opdracht 161 | Status in Opdracht 161 | Status in Sessie 166 |
| :--- | :--- | :--- |
| Uitkomregels (`1-3-5`, `kleintje-plaatje`, `2e-slecht`, `MUD`, `A-H` varianten, interne series) | 100% hardgecodeerd (alleen `4e van boven` & `A van AK`) | **Volledig modulair geïmplementeerd** in `playPipeline.ts` en gecatalogiseerd in `cardPlayRuleCatalog.ts` |
| Seinsystemen (`aanloop`, `afwerp`, `tellen`, `oneven-aan`, `lavinthal`) | Alleen aan/af Hoog-Laag vs. Schiedams; tellen ongebruikt | **Volledig geïmplementeerd** voor aanloop, afwerp, 2e-hand tellen & aftroever-Lavinthal |
| Partner-signaalinterpretatie tussen slagen | Afwezig | **Geïmplementeerd** (`interpreteerPartnerSignaal` op `GespeeldeSlagInfo.kaarten`) |
| Smith-echo | Afwezig | **Nog afwezig** (optionele toekomstige uitbreiding) |
| Koppeling `uitkomenEnSignaleren` ↔ `GameTable` ↔ `RobotSpeler` ↔ Hints | Verbroken (`preferences.signalSystem` leidend) | **Volledig gekoppeld** met gedeelde `bepaalSignalSystemUitConfig` en zonder voorkeuren-overschrijving |
| Dode procedurele biedfuncties in `biddingEngine.ts` | ~600 regels dode code + `biddingTactics.ts` | **Opgeschoond in S164** & Spec 03 preëmpts/modifiers **hersteld in S165** (alleen `bepaalNatuurlijkeOpening` rest nog voor legacy tests) |
| `saSpeelplan.ts` (Hold-up / 7-stappenplan) in actieve `playPipeline.ts` | Standalone | **Nog steeds standalone** (niet aangeroepen vanuit `playPipeline.ts` Laag 2) |
