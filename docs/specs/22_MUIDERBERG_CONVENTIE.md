# Specificatie 22 — Modulaire Conventie Muiderberg (2♥ / 2♠)

## Doel

Audit en modernisering van de **Muiderberg-conventie (`2♥` / `2♠`)** zodat deze volledig aansluit op de 4-laags JSON-biedarchitectuur (`BiedRegel` / `BiedFamilie` / `BiedSysteem`), wederzijdse uitsluiting en custom-regel-conflictdetectie, meertaligheid (`nl`, `en`, `fr`) en systeemkaart- / PDF-export.

## Architectuur & Bestanden

- **Familie-definitie:** `src/data/bidding/families.json` (`id: "muiderberg"`, `categorie: "openings"`, `exclusieveGroep: "twee-openingen"`, `standaardActief: false`)
- **Biedregels:** `src/data/bidding/rules/muiderberg.json` (geregistreerd in `src/data/bidding/index.ts`)
- **Conditie-schema & evaluator:**
  - `src/engine/biddingSchema.ts` (`BiedConditie.sterksteLageKleur?: 'klaveren' | 'ruiten'`)
  - `src/engine/biddingValidator.ts` (validatie van `sterksteLageKleur`)
  - `src/engine/jsonBiddingEngine.ts` (evaluatie `sterksteLageKleur`: langste lage kleur wint; bij `4-4` wint hoogste minor-HCP; bij gelijke HCP gaat `♦` vóór `♣`)
- **Legacy-brug:** `src/engine/biddingEngine.ts` (`FAMILIE_TWEEKLEUREN` metadata-only met `regels: []`, gekoppeld via `STANDAARD_BIEDERMEIJER_ROOD` en `bridgeBiedSysteemDefinitieNaarJson`)
- **Conflictdetectie & Systeemkaart:** `src/ui/components/ConventionManagerView.tsx` (`detecteerSysteemConflicten`) en `src/ui/components/SysteemkaartPdfView.tsx`

## Openingsregels (`2♥` / `2♠`)

- **`muiderberg_2h` (`2♥`, Alert, `prioriteit: 86`):** Exact 5-kaart `♥`, ≤ 4 `♠`, 4+-kaart `♣` of `♦`, `6–10 HCP` en `zarPunten ≤ 25`.
- **`muiderberg_2s` (`2♠`, Alert, `prioriteit: 86`):** Exact 5-kaart `♠`, ≤ 4 `♥`, 4+-kaart `♣` of `♦`, `6–10 HCP` en `zarPunten ≤ 25`.
- Handen met `Zar ≥ 26` openen reglementair op 1-niveau (geen Muiderberg).

## Antwoorden op `2♥` / `2♠`

- **`2SA` (`Alert`, `manche-forcing`, `15+ HCP`):** Forcing vraagbod naar kracht en lage kleur volgens **Schema A** (Nederlandse standaard):
  - `3♣` (`Alert`, `forcing-1-ronde`): Minimum (`6–7 HCP`), onbekende lage kleur.
    - `3♦` (`Alert`, `forcing-1-ronde`): Vraagt alsnog de lage kleur (`3♥` = `♣`, `3♠` = `♦`), gevolgd door `4♥`/`4♠` of `3SA` to-play.
    - `3♥`/`3♠` (na `2♥`/`2♠`): Niet-forcing sign-off (`15–16 HCP`, `3+` steun).
    - `4♥`/`4♠`: Direct eindbod (`17+ HCP`, `3+` steun).
  - `3♦` (`Alert`, `non-forcing`): Maximum (`8–10 HCP`) met `4+ ♦`.
  - `3♥` (`Alert`, `non-forcing`): Maximum (`8–10 HCP`) met `4+ ♣` (geldt zowel na `2♥` als na `2♠`, zodat de veiling op 3-niveau blijft).
  - Bij `4-4` in `♣/♦`: `sterksteLageKleur` kiest de sterkste 4-kaart; bij gelijke HCP gaat `♦` vóór `♣`.
  - Vervolgen door de `2SA`-vrager na `3♦`/`3♥` (`4♥`/`4♠`, `3SA` met stoppers in de resterende kleuren, `3♥`/`3♠` voorkeur, `4♣`/`4♦` steun, `PAS` op `3♦` bij 15 HCP en ♦-steun) zijn alle `non-forcing`.
- **`3♥` (na `2♥`) / `3♠` (na `2♠`) (`non-forcing`):** `0–10 HCP`, `3+` troefsteun (preëmptief; dicht het 10 HCP-gat).
- **`4♥` / `4♠` (`non-forcing`):** `11–14 HCP` met `3+` fit, `7–10 HCP` met `4+` fit of `0–14 HCP` met `5+` fit (om te spelen).
- **`3♣` (`Alert`, `non-forcing`):** `0–10 HCP`, pass-of-corrigeer naar openaars lage kleur (`≤ 2` in openaars hoge kleur, minstens `3-3` in `♣/♦`). Openaar past met `♣` (`sterksteLageKleur: "klaveren"`) of corrigeert naar `3♦` met `♦` (`sterksteLageKleur: "ruiten"`).
- **Nieuwe kleur op 3-niveau (`3♦`, en `3♠` na `2♥` / `3♥` na `2♠`) (`non-forcing`):** Natuurlijk met goede `6+`-kaart (`minHonneurs: 2`), `6–14 HCP`, ≤ 2 in openaars hoge kleur.
- **`PAS` (`non-forcing`):** `0–14 HCP` zonder fit of goede eigen 6-kaart.

## Conflictdetectie & Meertaligheid

- **`exclusieveGroep: "twee-openingen"`:** Activeert wederzijdse uitsluiting (`conflict-2-openingen`) met `zwakke-twee`, `zwakke-twee-5-6-ogust` en `multi-2d`.
- **Custom-regelconflictdetectie:** `detecteerSysteemConflicten` signaleert `conflict-custom-zwakke-2hs-muiderberg` zodra `muiderberg` actief is naast een actieve custom `2H`- of `2S`-openingsregel.
- **Meertaligheid (`nl`, `en`, `fr`):** Alle familie- en regelteksten in `families.json` en `muiderberg.json` zijn volledig voorzien van `MeertaligeBiedTekst` voor weergave in `ConventionManagerView` en `SysteemkaartPdfView` (korte & uitgebreide PDF; kern-12 regels staan bovenaan `muiderberg.json`).
