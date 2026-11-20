# Spec 23 — Competitieve Conventie: Verdediging tegen Multi & Muiderberg (Biedermeijer Rood 3)

## 1. Overzicht & Architectuur

De conventiefamilie **`verdediging-multi-muiderberg`** implementeert de officiële NBB-verdediging tegen **Multi `2♦`** en **Muiderberg `2♥` / `2♠`** conform **NBB Biedermeijer Rood lesbrief 3** als vrij inschakelbare, meertalige (`nl`, `en`, `fr`) JSON-conventie in de `responseTree`-biedengine.

- **Familie-ID:** `verdediging-multi-muiderberg` (`src/data/bidding/families.json`)
- **Regelbestand:** `src/data/bidding/rules/verdediging-multi-muiderberg.json` (47 regels)
- **Standaardstatus:** `standaardActief: false` (optioneel inschakelbaar op elk biedsysteem zonder bestaande systeemprofielen te wijzigen)
- **Systeemkaart & UI:** Gekoppeld aan Hoofdstuk 4 (`speciale-conventies-tussenbieden` in `src/engine/systemCardHelpers.ts`) en Fase 3 (`volgbiedingen-preempts` in `src/ui/components/ConventionManagerView.tsx`).
- **Perspectiefbeveiliging:** `controleerPerspectiefRollen` in `src/engine/jsonBiddingEngine.ts` valideert dat de regels uitsluitend vuren na een vijandelijke opening en controleert of het doublet, `2SA`-volgbod of cue-bod van `'partner'` dan wel `'eigen'` afkomstig is.

---

## 2. Verdediging tegen Multi `2♦`

### 2.1 Directe Positie na `(2♦)`

| Bod | Regel-ID | Betekenis & Condities | Alert / Forcing |
| --- | --- | --- | --- |
| **X** | `vmm-multi-direct-x` | Dubbelzinnig doublet: **(a)** `13–15 HCP` `(semi-)gebalanceerd` (of korte `♦` zonder 5-kaart hoog) óf **(b)** `19+ HCP` elke verdeling | Alert, `forcing-1-ronde` |
| **2♥ / 2♠** | `vmm-multi-direct-2h` / `-2s` | Goede `5+` kaart (`minHonneurs: 2`), `12–15 HCP` (weigert een mottige 5-kaart) | `non-forcing` |
| **2SA** | `vmm-multi-direct-2sa` | `16–18 HCP`, `(semi-)gebalanceerd` (`4333`/`4432`/`5332`), met Niemeijer/Stayman `3♣`-vervolg | `non-forcing` |
| **3♣ / 3♦** | `vmm-multi-direct-3c` / `-3d` | Goede `6+` kaart (`minHonneurs: 2`), `15–18 HCP`, invite voor `3SA` | `inviterend` |
| **3♥ / 3♠** | `vmm-multi-direct-3h` / `-3s` | Goede `6+` kaart (`minHonneurs: 2`), `15–18 HCP`, invite voor manche (`4♥`/`4♠`) | `inviterend` |
| **3SA** | `vmm-multi-direct-3sa` | Om te spelen: dichte `6+` lage kleur (`minHonneurs: 3`) + minstens twee zijkleuren gestopt | `sign-off` |

### 2.2 Vervolg na het Dubbelzinnige Doublet op Multi `2♦`

- **Antwoorden door partner van doubleerder (`(2♦) – X – (PAS) – ?`):**
  - **`2SA` (`vmm-multi-antw-x-2sa-relay`, Alert, `manche-forcing`):** `12+ HCP`, mancheforcing relay die de doubleerder vraagt zijn 4-kaarten van onderaf te bieden:
    - `3♣` (`vmm-multi-x-2sa-rebid-3c`): `4+ ♣`
    - `3♦` (`vmm-multi-x-2sa-rebid-3d`): `4+ ♦` (geen `4♣`)
    - `3♥` (`vmm-multi-x-2sa-rebid-3h`): `4+ ♥` (geen `4♣/4♦`)
    - `3♠` (`vmm-multi-x-2sa-rebid-3s`): `4+ ♠` (geen `4♣/4♦/4♥`)
  - **`3♥` / `3♠` (`vmm-multi-antw-x-3h-inv` / `-3s-inv`, `inviterend`):** `9–11 HCP` met `4+ ♥` resp. `4+ ♠`.
  - **`2♥` / `2♠` (`vmm-multi-antw-x-2h` / `-2s`, `non-forcing`):** `0–8 HCP` met `4+ ♥` resp. `4+ ♠`.
  - **`3♣` / `3♦` (`vmm-multi-antw-x-3c` / `-3d`, `non-forcing`):** `0–11 HCP` met `4+ ♣` resp. `4+ ♦` zonder 4-kaart hoog.
- **Herbieding door de doubleerder na een enkelvoudig kleurantwoord:**
  - **Variant (a) (`13–15 HCP`):** Doubleerder **past** (`vmm-multi-rebid-x-pas-13-15`).
  - **Variant (b) (`19+ HCP`):** Doubleerder **herbiedt** (`4♥`/`4♠` met fit, eigen `5+` kleur op 3-niveau, `2SA` met `19–21 HCP` bal, of `3SA` met `22+ HCP` bal).

### 2.3 Vierde Hand & Uitpaspositie tegen Multi `2♦`

- **Vierde hand na `2♦ – pas – 2♥ – ?` (`vmm-multi-4e-hand-x-na-2h`) en `2♦ – pas – 2♠ – ?` (`vmm-multi-4e-hand-x-na-2s`):**
  - `Doublet` = informatiedoublet (`12–18 HCP`) met korte `♥` (`≤ 2`) resp. korte `♠` (`≤ 2`), uitgaande van een zwakke 2 in die kleur bij openaar.
- **Uitpaspositie na `2♦ – pas – 2♥/2♠ – pas – pas – ?` (`vmm-multi-uitpas-x-na-2h` / `-2s`):**
  - `Doublet` = heropeningsdoublet (`10–15 HCP`) met korte `♥` resp. korte `♠`.
  - Partner met sterke lengte in die hoge kleur (`4+` kaart met `minHonneurs: 2`, `8+ HCP`) zet het doublet om in straf door te **passen** (`vmm-multi-uitpas-strafpas-2h` / `-2s`); anders biedt partner natuurlijk (`2♠`/`3♥`/`3♣`/`3♦`).

---

## 3. Verdediging tegen Muiderberg `2♥` / `2♠`

| Bod | Regel-ID | Betekenis & Condities | Alert / Forcing |
| --- | --- | --- | --- |
| **X (Direct)** | `vmm-muid-direct-x-2h` / `-2s` | Informatiedoublet op de hoge kleur: `13–15 HCP`, korte geopende kleur (`≤ 2`) en steun voor de andere hoge kleur (`≥ 3`) | `non-forcing` |
| **X (4e hand)** | `vmm-muid-4e-hand-x-2h` / `-2s` | Heropenings-/informatiedoublet na `2♥/2♠ – pas – pas`: `10–15 HCP` met korte geopende hoge kleur (`≤ 2`) | `non-forcing` |
| **2SA** | `vmm-muid-2sa-na-2h` / `-2s` | `16–18 HCP`, `(semi-)gebalanceerd` met stop in de geopende hoge kleur (gevolgd door Niemeijer/Stayman `3♣`) | `non-forcing` |
| **3SA** | `vmm-muid-3sa-na-2h` / `-2s` | Om te spelen: lange dichte lage kleur (`6+ ♣/♦`, `minHonneurs: 3`) + stop in de geopende hoge kleur | `sign-off` |
| **3♣ / 3♦ / 3♥ / 3♠** | `vmm-muid-volgbod-*` | Volgbod op 3-niveau: gezonde hand (`12–16 HCP`) met goede `6+` kaart (`minHonneurs: 2`), niet forcing | `non-forcing` |
| **Cue-bod 3♥ / 3♠** | `vmm-muid-cue-3h-na-2h` / `-3s-na-2s` | Cue-bod in openaars hoge kleur: zeer sterke hand (`17+ HCP`), mancheforcing, zonder 4-kaart in de andere hoge kleur (vraagt o.a. stop voor `3SA`) | Alert, `manche-forcing` |
