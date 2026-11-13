# Auditrapport: Huidige Biedregels, Families en Beheerscherm (Sessie 121)

**Datum:** 2026-11-13  
**Doel:** Volledige inventarisatie en analyse van de huidige biedarchitectuur in MyBridge als blauwdruk voor de migratie naar puur JSON-gedreven biedsystemen (Sessie 122 en verder).

---

## Sectie 1: Bestandsoverzicht & Architectuurkaart

De huidige biedlogica van MyBridge is opgebouwd uit een mix van centrale orchestratie en losse conventiebestanden:

* **Centrale Engine & Orchestratie:**
  * `src/engine/biddingEngine.ts` — Centrale orchestrator, systeem-presets (`BESCHIKBARE_BIEDSYSTEMEN`), selectie en evaluatie van regels.
  * `src/engine/bidding.ts` — Basis helperfuncties voor handevaluatie en biedvalidatie.
  * `src/engine/biddingAnalysis.ts` — Analyse en uitleg van biedingen (inclusief tracing naar regels).
  * `src/engine/biddingTactics.ts` — Tactische en competitieve biedbeslissingen.
* **Conventie- en Regelbestanden (`src/engine/conventions/`):**
  * `blackwoodConvention.ts`, `cuebidConvention.ts`, `dontConvention.ts`, `fourthSuitConvention.ts`, `gerberConvention.ts`, `informationalDouble.ts`, `jacobyConvention.ts`, `jacobyRules.ts`, `landyConvention.ts`, `lebensohlConvention.ts`, `muiderbergConvention.ts`, `multiLandyConvention.ts`, `nbbOpenerRebid.ts`, `nbbOvercallRules.ts`, `nbbResponderRebid.ts`, `overcallRules.ts`, `preemptRules.ts`, `quantitativeNTConvention.ts`, `staymanConvention.ts`, `staymanRules.ts`, `weakTwoInterference.ts`.
* **UI & Beheer:**
  * `src/ui/components/ConventionManagerView.tsx` — Biedsysteem Beheerscherm (Niveau 3 systeemkeuze en Niveau 2 familie-toggles).
  * `src/ui/components/BiddingInspector.tsx` — Tracing en uitleg aan de speeltafel.

---

## Sectie 2: Regeltabel & Herkomstanalyse

| Regel / Conventie Bestand | Biedfase | Herkomst | Status & Integratie |
| :--- | :--- | :--- | :--- |
| `nbbOpenerRebid.ts` | Openingsherbiedingen | NBB Biedermeijer Groen | Actief gekoppeld aan de biedengine. |
| `nbbResponderRebid.ts` | Antwoorden / Bijbiedingen | NBB Biedermeijer Groen | Actief gekoppeld aan de biedengine. |
| `nbbOvercallRules.ts` | Volgbiedingen & Doubletten | NBB Biedermeijer Groen | Actief gekoppeld aan de biedengine. |
| `staymanConvention.ts` / `staymanRules.ts` | 1SA Antwoord | NBB Standaard | Actief; dubbele definities/koppelingen aanwezig. |
| `jacobyConvention.ts` / `jacobyRules.ts` | 1SA / 2SA Transfers | NBB Standaard | Actief; duplicatie in regels en legacy export. |
| `blackwoodConvention.ts` | Slem | WBF / NBB Standaard | Actief als 4SA RKC. |
| `gerberConvention.ts` | Slem | NBB Standaard | Optioneel via `basisParameters.useGerber`. |
| `dontConvention.ts` / `landyConvention.ts` / `multiLandyConvention.ts` | Volgbiedingen op 1SA | Conventies | Gedeeltelijk gekoppeld; sommige varianten zijn verouderd of ongetest. |
| `muiderbergConvention.ts` / `weakTwoInterference.ts` | Zwakke Openingen & Storing | NBB Standaard | Actief voor zwakke tweelanden en Muiderberg 2♥/2♠. |

* **Bevinding:** Er is in de loop der tijd een aanzienlijke hoeveelheid duplicatie ontstaan (bijv. aparte regelsbestanden naast conventie-implementaties) en sommige bestanden bevatten AI-Studio probeersels die niet door unit-tests worden gedekt.

---

## Sectie 3: Analyse van de 3 Bestaande Systemen & Families

In `src/engine/biddingEngine.ts` zijn momenteel 3 systemen gedefinieerd (`BESCHIKBARE_BIEDSYSTEMEN`):
1. **NBB Biedermeijer Groen (Standaard):** 4-kaart hoog, 15-17 HCP 1SA, met standaard Stayman en Jacoby Transfers.
2. **NBB Biedermeijer Blauw (5-kaart hoog):** 5-kaart hoog openingen, 15-17 HCP 1SA.
3. **ACOL Standaard:** Britse ACOL-structuur met zwakke 1SA (12-14) en 4-kaart hoog.

* **Werking:** Hoewel de systemen in `biddingEngine.ts` als object worden doorgegeven, worden de onderliggende regels in de praktijk nog grotendeels imperatief via if/else condities en hardcoded regel-arrays geëvalueerd in plaats van puur data-gedreven per systeem.

---

## Sectie 4: Gap-analyse Biedsysteem Beheerscherm vs. Bied-engine

* **Wat de UI toont (`ConventionManagerView.tsx`):**
  * Systeemselector (Niveau 3) en lijst van conventiefamilies (Niveau 2) met aan/uit schakelaars.
  * Een losse vinkknop voor Gerber.
* **De Gap:**
  * De aan/uit schakelaars van families werken via een wrapper (`maakBiedSysteem`), maar die filtert niet consequent in de diepere regel-resolutie van `biddingEngine.ts`.
  * Er is geen visuele inspectie mogelijk van de atomaire regels (Niveau 1).
  * Er is geen live testhand-validator om te zien waarom de engine een bepaald bod kiest.

---

## Sectie 5: Concrete Opschoonlijst voor Sessie 122 & JSON-condities

### Opschoonlijst (Sessie 122)
1. Verwijder dode/dubbele exportbestanden in `src/engine/conventions/` (zoals legacy re-exports die nergens meer gebruikt worden).
2. Centraliseer alle hardcoded regellijsten naar een schone TypeScript-tussenlaag ter voorbereiding op JSON-migratie.
3. Ruim ongebruikte parameters op in `basisParameters`.

### Benodigde JSON-conditievelden (Fase 2)
Voor de generieke `ConditionEvaluator` in Fase 2 zijn de volgende velden nodig in het JSON-schema:
* `hcp`: `{ min: number, max: number }`
* `totaalPunten`: `{ min: number, max: number }` (HCP + distributiepunten)
* `verdeling`: string[] (bijv. `["4333", "4432", "5332"]`)
* `kleurLengte`: Record<Kleur, { min: number, max: number }>
* `honourKwaliteit`: check op specifieke plaatjes
* `biedverloopPatroon`: regex of reeks biedingen in de veiling
* `kwetsbaarheid`: string[] (`"allen"`, `"geen"`, `"wij"`, `"zij"`)
* `positie`: string[] (`"1e"`, `"2e"`, `"3e"`, `"4e"`)
