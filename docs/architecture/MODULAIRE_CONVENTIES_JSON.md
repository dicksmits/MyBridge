# Modulaire Eigen Conventies via JSON-Statements (Fase 1–3)

*Geïntroduceerd in Sessie 378–380 (richting Alpha 1.1.0)*

Dit document beschrijft het datamodel, de strenge JSON-validator, de pure regel-evaluator en de biedengine-koppeling voor gebruikersspecifieke (modulaire) bridgeconventies in MyBridge.

---

## 1. Architectuur & Modulen

| Bestand | Verantwoordelijkheid |
|---|---|
| `src/types/customConventions.ts` | TypeScript-schema (`ConventionDefinition`), bodbewerker (`parseCustomBidString`), wildcard-validatie (`isValidAuctionToken`) en strenge JSON-validator (`validateConventionJson`) met gelokaliseerde meldingen in NL/EN/FR. |
| `src/engine/customConventionsEvaluator.ts` | Pure, neveneffectvrije evaluator (`evaluateCustomConventions`) en rolbepaling (`bepaalCustomConventionSeatRole`) met WBF-legaliteitscheck via `checkBiedLegaliteit`. |
| `src/engine/biddingSchema.ts` | Optioneel veld `customConventions?: ConventionDefinition[]` op `BiedSysteem`. |
| `src/engine/biddingEngine.ts` | Prioriteitskoppeling in `bepaalBieding(...)` plus `getActieveCustomConventions()` / `setActieveCustomConventions(...)` voor runtime-beheer. |

---

## 2. Schema `ConventionDefinition`

Elke modulaire conventie bestaat uit metadata en een geordende lijst regels (`rules[]`):

- **Metadata:** `id`, `name`, `description`, `author?`, `version?`, `enabled: boolean`, `priority: number` (hoger = eerder geëvalueerd).
- **Regel (`ConventionRule`):**
  - `id?`, `name?`
  - **`when` (`ConventionRuleWhen`):**
    - `auctionSequence: string[]` — exacte biedingen (`1C..7NT`, `1SA..7SA`, `♠/♥/♦/♣`, `Pass`/`Pas`, `X`, `XX`) en/of wildcards (`anyOpening`, `anySuitOpening`, `any1LevelSuit`, `anyBid`, `anyCall`, `*`). Voorafgaande passen vóór de opening worden automatisch overgeslagen wanneer `auctionSequence` niet met `Pass` begint.
    - `seatRole?: 'opener' | 'responder' | 'overcaller' | 'advancer'`
    - `vulnerability?: 'any' | 'none' | 'we' | 'they' | 'both'`
    - `hcpMin?` / `hcpMax?` (0–40)
    - `totalPointsMin?` / `totalPointsMax?` (HCP + lengte- + distributiepunten, 0–60)
    - `controlsMin?` / `controlsMax?` (controlepunten: Aas = 2, Heer = 1, 0–12)
    - `suitLength?: Partial<Record<ConventionSuitKey, { min?: number; max?: number }>>`
      - Exacte kleuren: `S`, `H`, `D`, `C`
      - Kleurgroepen: `anyMajor` (`S`/`H`), `anyMinor` (`D`/`C`)
      - Veiling-dynamische kleuren: `openedSuit` (kleur van eerste niet-pas/niet-SA opening), `partnerSuit` (meest recente kleurbod van partner)
    - `balanced?: boolean`
  - **`then` (`ConventionRuleThen`):**
    - `bid: string` — verplicht concreet bridgebod (wildcards zijn niet toegestaan)
    - `alert: boolean`
    - `explanation: string`
    - `forcing?: 'none' | 'one_round' | 'game'`

---

## 3. Strenge Validatie (`validateConventionJson`)

`validateConventionJson(input, taal = 'nl')` accepteert zowel een rauwe JSON-string als een geparseerd object en controleert:

1. Geldige JSON-syntax en root-objectstructuur.
2. Verplichte metadata-velden (`id`, `name`, `description`, `enabled`, `priority`, niet-lege `rules[]`).
3. Geldige bridgebiedingen in `then.bid` en geldige veilingtokens in `when.auctionSequence`.
4. Geldige waarden voor `seatRole`, `vulnerability`, `forcing` en `balanced`.
5. Consistente bereikgrenzen (`hcpMin <= hcpMax`, `totalPointsMin <= totalPointsMax`, `controlsMin <= controlsMax` binnen `0..12`, `suitLength[k].min <= max` binnen `0..13`).
6. Foutmeldingen zijn direct drietalig (`nl`, `en`, `fr`) met stabiele `code` en `path`.

---

## 4. Evaluatie & Biedengine-koppeling

1. `evaluateCustomConventions(conventions, hand, context)` filtert op `enabled === true`, sorteert conventies aflopend op `priority` (met stabiele volgorde bij gelijke prioriteit) en doorloopt `rules[]` in volgorde.
2. Voor elke passende regel wordt het beoogde bod gecontroleerd met `checkBiedLegaliteit` (`src/engine/bidding.ts` — WBF Laws 17A, 18B, 18E, 19A, 19B). Een illegaal bod (bijv. ontoereikend bod of onwettige doublet) wordt veilig overgeslagen zodat de volgende regel of de standaard biedengine aan bod komt.
3. In `bepaalBieding(...)` draait `evaluateCustomConventions` met voorrang vóór `bepaalBiedingMetJSON`. Zonder actieve custom conventies (of zonder geldige match) valt de engine direct en zonder regressie terug op het standaard JSON-biedsysteem.

---

## 5. Persistente Opslag & Automatische Engine-koppeling (Fase 2, Sessie 379)

- **Opslaglaag (`src/storage/customConventionsStore.ts`):**
  - Slaat `ConventionDefinition[]` persistent op onder sleutel `mybridge_custom_conventions` in zowel `localStorage` als `persistentStorage` (`BEKENDE_OPSLAG_SLEUTELS` in `src/services/persistentStorage.ts`, voor web en desktop/IndexedDB).
  - **Veilig corruptieherstel (`laadConventiesMetStatus`):** beschadigde JSON, ongeldige root-structuren en individuele ongeldige entries worden via `validateConventionJson` veilig overgeslagen en opgeschoond zonder crashes, met gelokaliseerde melding in NL/EN/FR.
  - **Automatische engine-synchronisatie:** bij laden, hydrateren (`userPreferencesStore.initialiseer()`), importeren, in-/uitschakelen, verwijderen en herstellen (Undo) worden alle ingeschakelde conventies automatisch gesorteerd op prioriteit doorgezet naar `setActieveCustomConventions(...)` in `biddingEngine.ts` (inclusief `alert` en `uitleg` in zowel `bepaalBieding` als `kiesBiedingMetTrace`).

---

## 6. Beheer-UI "Eigen conventies (JSON)" (Fase 2, Sessie 379)

- **Locatie:** tabblad **`Eigen conventies (JSON)`** (`data-testid="overzicht-tab-eigen-conventies"`) in `ConventionManagerView.tsx`, opgebouwd door `src/ui/components/convention/CustomConventionsPanel.tsx` in **MyBridge Classic Light** en volledig drietalig (`NL`, `EN`, `FR`).
- **Functionaliteit:**
  - Overzicht van opgeslagen conventies (gesorteerd op prioriteit) met naam, omschrijving, prioriteit, regelaantal, statusbadge (`Aan`/`Uit`), aan/uit-schakelaar, `.json`-exportknop en verwijderknop met inline bevestiging + veilige **Ongedaan maken (Undo)**-actie.
  - Toevoegen of bijwerken via JSON-editor (plakken) én `.json`-bestandsupload, met directe validatie via `validateConventionJson` vóór opslaan en heldere foutmeldingen per pad.

---

## 7. Voorbeeld-bibliotheek (Fase 3, Sessie 380 & Sessie 386)

- **Bronbestand:** `src/data/customConventionExamples.ts` (`CUSTOM_CONVENTION_EXAMPLES`, `maakKopieVoorToevoegen`, `resolveVoorbeeldDefinitieVoorTaal`, `getSandboxScenarioVoorTaal`).
- **Meegeleverde sjablonen:**
  1. `example-stayman-1nt` — Stayman na 1SA (`2♣`)
  2. `example-jacoby-transfers-1nt` — Jacoby Transfers na 1SA (`2♦` / `2♥`)
  3. `example-fourth-suit-forcing` — Vierde Kleur Forcing (`2♦` / `2♣`)
  4. `example-inverted-minor-1c` — Clubafspraak: Inverted Minor na `1♣` (`2♣` sterk / `3♣` zwak)
  5. `example-control-responses-2c` — Control-antwoorden na sterke `2♣` (Aas = 2, Heer = 1: `2♦` = 0, `2♥` = 1, `2♠` = 2, `2SA`/`2NT` = 3, `3♣` = 4, `3♦` = 5, `3♥` = 6+)
- Alle voorbeelden zijn geautomatiseerd afgedekt via `validateConventionJson` en voorzien van drietalige metadata, regelteksten (`NL`/`EN`/`FR`) en een bijbehorende sandbox-voorbeeldhand.
- Via `CustomConventionExamplesSection.tsx` kunnen gebruikers elk voorbeeld inline bekijken, naar de JSON-editor kopiëren, direct in de sandbox laden, toevoegen als uitgeschakeld sjabloon (`enabled: false`) of met één klik **`Laden & activeren`** direct inschakelen voor zowel de sandbox als de speeltafel.

---

## 8. Live "Test je conventie"-Sandbox (Fase 3, Sessie 380)

- **Pure evaluatielaag:** `src/engine/customConventionSandbox.ts` (`parseSandboxHand`, `parseSandboxAuction`, `genereerSandboxHand`, `testCustomConventionsInSandbox`).
  - Ondersteunt NL (`H/V/B`), EN (`K/Q/J`) en FR (`R/D/V`) honneurinvoer, 13-kaarten- en duplicaatcontrole, stapsgewijze WBF-legaliteitscontrole op het biedverloop en een injecteerbare RNG voor willekeurige testhanden.
  - Evaluatie draait geïsoleerd (`negeerActieveCustomConventions: true` bij standaard-fallback) en toont direct het gekozen bod, legaliteitsstatus, alert-status, uitleg en gematchte conventie/regel — of een heldere terugvalmelding naar de standaard biedengine.
- **UI-component:** `src/ui/components/convention/CustomConventionSandbox.tsx` (volledig drietalig `NL`/`EN`/`FR`, *MyBridge Classic Light*, `tabular-nums`, Zero Layout Shift).


