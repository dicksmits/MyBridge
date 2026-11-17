# Systeemkaart in 6 Hoofdstukken, Overzicht & JSON-Editor (Sessie 137)

## Doel

Het Biedsystemen-scherm (`src/ui/components/ConventionManagerView.tsx`) biedt naast de bestaande volledige weergave een rustig **Overzichtsscherm** (`initieleWeergave="overzicht"`, gebruikt in `src/App.tsx`), een **Detailscherm met 7 tabbladen** (`initieleWeergave="detail"`), een printbare **A4 Systeemkaart (PDF)** (`SysteemkaartPdfView.tsx`) en een **Conventies & Regels Editor (JSON)** (`ConventieJsonEditor.tsx`).

## Pure Engine-helpers (`src/engine/systemCardHelpers.ts`)

- **`SYSTEEMKAART_HOOFDSTUKKEN`**: Groepeert alle ingebouwde en eigen conventiefamilies in 6 vaste bridge-hoofdstukken:
  1. `1-niveau-antwoorden` (1-niveau & Antwoorden)
  2. `2-niveau-preemptief` (2-niveau & Preëmptief)
  3. `sa-systeem` (SA-systeem)
  4. `speciale-conventies-tussenbieden` (Speciale conventies & Tussenbieden)
  5. `slem-bieden` (Slem bieden)
  6. `uitkomen-signaleren` (Uitkomen & Signaleren)
- **`berekenSysteemKarakteristiek(profiel, taal)`**: Berekent 1SA-range, 4-/5-kaart hoog, 2-openingen en belangrijkste actieve conventies voor de overzichtskaarten.
- **`bouwSysteemkaartPdfData(profiel, opties)`**: Bouwt meertalige A4-systeemkaartdata over alle 6 hoofdstukken met kaartsymbolen (`♠ ♥ ♦ ♣`) en bodnotatie via `formatBod` uit `src/i18n/bridgeFormat.ts`.
- **Eigen families & regels**:
  - `maakOfBewerkCustomFamilieInProfiel` / `verwijderCustomFamilieUitProfiel` beheren `BiedSysteem.customFamilies`.
  - `maakOfBewerkCustomRegelInProfiel` / `verwijderCustomRegelUitProfiel` beheren `BiedSysteem.customRules` (inclusief `kleurLengte`, `biedverloopPatroon`, `alert`, `prioriteit` en meertalige velden).
  - `valideerBiedSysteemData` (`src/engine/biddingValidator.ts`) valideert zowel basisfamilies als `systeem.customFamilies`.
- **Veilig verwijderen (`verwijderEigenSysteemVeilig`)**: Verwijdert gebruikerssystemen via `UserBiddingSystemStore` (standaardsystemen blijven beschermd) en zet actieve NZ/OW-verwijzingen veilig terug op `nbb-biedermeijer-groen`.
- **Universele slem-conventies & variantkiezer (`slem-bieden`, Sessie 145–146)**:
  - Hoofdstuk 5 (`slem-bieden`) groepeert vier losse slem-conventiefamilies: `rkcb` (1430/3041, Queen Ask met `5SA` = wel Vrouw zonder buitenheer of nieuwe kleur = wel Vrouw + die Heer, 5SA King Ask), `klassiek-blackwood` (4SA/5SA bij 4 Azen), `avarelli` (3041/1430 inclusief troef-Heer bij 2 Azen, 5SA Heren) en `gerber` (onafhankelijke toggle voor 4♣/5♣ na directe SA-openingen of SA-herbiedingen).
  - `rkcb`, `klassiek-blackwood` en `avarelli` delen `exclusieveGroep: "azen-vragen"`: inschakelen van één optie via `wisselFamilieInProfiel` schakelt de overige uit; `detecteerSysteemConflicten` waarschuwt bij dubbele activatie.
  - `wisselFamilieOptieInProfiel` bewaart variantkeuzes (zoals `1430` vs. `3041`) in `BiedSysteem.familieKeuzes`.
- **Exclusieve 2-openingen (`2-niveau-preemptief`, Sessie 146)**:
  - Hoofdstuk 2 (`2-niveau-preemptief`) biedt naast `sterke-2klaver` drie onderling uitsluitende 2-openingsfamilies met `exclusieveGroep: "twee-openingen"`: `zwakke-twee` (klassieke 6-kaart 6–10 HCP met 3♥/4♥ steun, 2SA vraagbod en natuurlijke forcing 1-ronde antwoorden), `zwakke-twee-5-6-ogust` (semiforcing 2♦ met 8–9 `speelslagen` + 2♥ relais/positieve antwoorden, zwakke 5/6-kaart 2♥/2♠ op 5–9 HCP met Regel van 2 en 3 `verliezers` max 6 NV / max 5 V, en 2SA Ogust) en `muiderberg`.
  - `speelslagen` (`berekenSpeelslagen`) en `verliezers` (`berekenVerliezers` conform standaard LTC) worden in `evaluator.ts`, `biddingValidator.ts` en `jsonBiddingEngine.ts` ondersteund.
- **Exclusieve Preëmpts (`2-niveau-preemptief`, Sessie 147)**:
  - De oude `preempts`-familie is opgesplitst in twee onderling uitsluitende families met `exclusieveGroep: "preempts"`: `preempts-normaal` (3-openingen 7+ kaart 6–10 HCP met behoud van `preempt-3*`-ID's, 4-openingen 8+ kaart 6–10 HCP en volledige partnerantwoorden: steun/blokkade `4♣`/`4♦`/`4♥`/`4♠`/`5♣`/`5♦`, `3SA` met stoppers, forcing nieuwe kleur `15+ HCP`, `4SA` en `PAS`) en `preempts-agressief` (kwetsbaarheidsafhankelijke 3-/4-openingen volgens Regel van 2 en 3 — NV 6/7-kaart 5–9 HCP max 6 verliezers en 7/8-kaart 4-openingen, V degelijke 7+ kaart max 5 verliezers — met +2 HCP zwaardere partner-manchedrempels na NV 3-openingen).
  - `isFamilieActiefVoorSysteem` (`jsonBiddingEngine.ts`) en `bridgeBiedSysteemDefinitieNaarJson` (`biddingEngine.ts`) migreren oude profielen met `actieveFamilies["preempts"]: true` transparant naar `preempts-normaal`. `detecteerSysteemConflicten` signaleert dubbele activatie met `conflict-preempts`.
- **Modulair SA-Complex & Secundaire ACOL-presentatie (`sa-systeem`, Sessie 148)**:
  - `acol-standaard.json` draagt `"categorie": "internationaal"` en `"secundair": true` (`BiedSysteem`); in het systeemoverzicht van `ConventionManagerView` staan de Nederlandse standaardsystemen (`NBB Biedermeijer Groen`, `Blauw`) en eigen systemen bovenaan en verschijnt `ACOL Standaard` onder een rustig subkopje *"Overige / Internationale standaardsystemen"*.
  - Oude `opening-1sa` en `stayman` zijn opgesplitst in 12 losse regelbestanden met vier `exclusieveGroep`-groepen (`opening-1sa-range`, `stayman-1sa`, `stayman-2sa`, `minor-transfers-1sa`) plus losse toggles `opening-2sa`, `jacoby-transfers` (incl. super-accept op 4+ steun + 17–18 HCP) en `texas-transfers` (`4♦→4♥`/`4♥→4♠` na 1SA en 2SA).
  - `opening-1sa-15-17` biedt de keuze-optie `vijfKaartHoog: "ja" | "nee"`; `puppet-stayman-1sa` en `niemeijer-2sa` bieden `2♣→2♦` resp. `3♣→3♦` (alert) met volledige `2♥/2♠/3♦/3SA`- en `3♥/3♠/4♦/3SA`-vervolgen; `minor-transfers-2s-3c` (`2♠→3♣`, `3♣→3♦`) en `minor-transfers-four-suit` (`2♠→3♣`, `2SA→3♦`) worden exclusief gekozen naast `minor-transfers-uit`.
  - `isFamilieActiefVoorSysteem`, `biddingValidator.ts` (`legacyFamilieAliassen`) en `detecteerSysteemConflicten` zorgen voor transparante backwards-compatibility voor oude `opening-1sa`/`stayman`-profielen en conflictdetectie op alle vier SA-keuzegroepen.
- **Modulaire 1-Openingen, Montreal 4432, Zar-herbiedingen & Vervolg-keuzegroepen (`1-niveau-antwoorden`, Sessie 149)**:
  - Oude `opening-1-kleur` is opgesplitst in drie onderling uitsluitende 1-openingsstijlen (`exclusieveGroep: "opening-1-stijl"`): `opening-1-vijfkaart-hoog` (standaard voor Biedermeijer Blauw; `4♦-3♣` → `1♦`, `3♦-4♣`/`3-3` → `1♣`, incl. `1♣–1♦–1♥/1♠` met 4-kaart hoog), `opening-1-montreal-4432` (`1♣` voorbereidend vanaf 2-kaart incl. elke `4-4-3-2` en `4-3-3-3`, `1♦` echte 4+ kaart buiten `4432`/`4333`, `1♣–1♦` alert-relais + `1♥/1♠/1SA/2♣/2SA` herbiedingen en competitieve `1♣–(1♦/1♥/1♠)`-acties) en `opening-1-vierkaart-hoog` (standaard voor Groen & ACOL, met behoud van `opening-1h-4krt`, `opening-1s-4krt` en `antw-1s-na-1cdh`).
  - Zar >= 26 & forcing-bewaking in `rebids.json`: alle 13 minimale herbiedingsregels (incl. `rebid-opener-1sa-12-14`), noodbiedingen (`rebid-opener-noodbod-2c`/`2d`), steun/herbieding (`1♣–1♦–2♦/3♦`, `1♦–1♥–1♠`) en 3e-ronde invite-accepts (`2SA→3SA`, `3♥→4♥`, `3♠→4♠`) zijn uitgebreid met `8–11 HCP + zarPunten >= 26` zodat een Zar-openaar nooit past op een forcing 1-over-1 antwoord (ook na voorpas).
  - Drie nieuwe vervolg-keuzegroepen in Hoofdstuk 1 / Fase 2: `minor-raises` (`minor-raises-natuurlijk` vs. `inverted-minors`), `major-raises` (`major-raises-standaard` vs. `bergen-raises` incl. Jacoby `2SA`) en `checkback-1sa` (`checkback-uit` vs. `checkback-nmf` vs. `xy-sa`).
  - `isFamilieActiefVoorSysteem`, `biddingValidator.ts` (`legacyFamilieAliassen`), `biddingAnalysis.ts` en `detecteerSysteemConflicten` ondersteunen backwards-compatibility voor oude `opening-1-kleur`-profielen en conflictdetectie (`conflict-1-openingsstijl`, `conflict-minor-raises`, `conflict-major-raises`, `conflict-checkback-1sa`).
