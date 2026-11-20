# Specificatie 21 — Modulaire Conventie Multi 2♦ (Biedermeijer Rood 2)

## Doel

Implementatie van de **Multi `2♦`-opening** (conform NBB Biedermeijer Rood lesbrief 2) als vrij inschakelbare, modulaire conventiefamilie (`id: "multi-2d"`) binnen de 4-laags JSON-biedarchitectuur van MyBridge, met configureerbare sub-opties, automatische onderlinge schakelkoppeling en wederzijdse uitsluiting met een natuurlijke zwakke `2♦`.

## Architectuur & Bestanden

- **Familie-definitie:** `src/data/bidding/families.json` (`id: "multi-2d"`, `exclusieveGroep: "twee-openingen"`, `standaardActief: false`)
- **Biedregels:** `src/data/bidding/rules/multi-2d.json` (geregistreerd in `src/data/bidding/index.ts`)
- **Sub-optiekoppeling & Systeemkaart:** `src/engine/systemCardHelpers.ts` (`pasMulti2dSubOptieKoppelingToe`, `wisselFamilieOptieInProfiel`, `SYSTEEMKAART_HOOFDSTUKKEN`, `berekenSysteemKarakteristiek`)
- **UI & Conflictdetectie:** `src/ui/components/ConventionManagerView.tsx` (`SYSTEEMKAART_FASEN`, `detecteerSysteemConflicten`)
- **Bridge naar legacy-definitie:** `src/engine/biddingEngine.ts` (`bridgeBiedSysteemDefinitieNaarJson`)

## Instelbare Sub-Opties (`familieKeuzes["multi-2d"]`)

| Optiesleutel | Keuzes | Standaard | Betekenis |
| --- | --- | --- | --- |
| `alleenZwakkeTweeHoog` | `ja`, `nee` | `ja` | Hoofdvariant: uitsluitend zwakke twee in ♥ of ♠ (6-kaart, 6–10 HCP, Zar ≤ 25) |
| `inclusiefSterkeSA` | `nee`, `ja` | `nee` | Optionele uitbreiding: 23–24 HCP gebalanceerd (`4333`/`4432`/`5332`) meenemen in `2♦` |
| `inclusiefSemiforcingLaag` | `nee`, `ja` | `nee` | Optionele uitbreiding: semiforcing 6+-kaart `♣` of `♦` (8–9 speelslagen, 11–21 HCP) meenemen in `2♦` |
| `relais2saSchema` | `standaard`, `omgedraaid` | `standaard` | Schema na `2♦ – 2SA` (F-relais): `standaard` (`3♣`/`3♦`=max ♥/♠, `3♥`/`3♠`=min ♥/♠) of `omgedraaid` (`3♣`/`3♦`=min ♥/♠, `3♥`/`3♠`=max ♥/♠) |
| `vierKlaverRuitenAntwoord` | `converteerbaar`, `direct-eindbod` | `converteerbaar` | `4♣`/`4♦` transfer/correctie (`4♣` vraagt openaar naar `4♥`/`4♠`) vs direct eindbod (`4♥`/`4♠` om te spelen) |

### Wederzijdse Schakellogica

- Het inschakelen van `inclusiefSterkeSA = "ja"` of `inclusiefSemiforcingLaag = "ja"` zet automatisch `alleenZwakkeTweeHoog = "nee"`.
- Zodra beide uitgebreide varianten weer op `"nee"` staan, wordt `alleenZwakkeTweeHoog` automatisch hersteld naar `"ja"`.
- Het direct op `"ja"` zetten van `alleenZwakkeTweeHoog` schakelt zowel `inclusiefSterkeSA` als `inclusiefSemiforcingLaag` uit (`"nee"`).

## Biedafspraken (Onverstoord na `2♦`-opening)

- **Opening `2♦` (Alert, forcing 1 ronde):** zwakke 6-kaart `♥` of `♠` (6–10 HCP); optioneel `23–24` HCP SA (`prioriteit: 97`, boven `2♣` sterk `95`) en/of semiforcing `♣`/`♦` (`prioriteit: 92–93`).
- **Antwoorden op `2♦`:**
  - `2♥` (Alert): NF pass-or-correct relais (`PAS` met ♥, `2♠` met ♠, `2SA` met 23–24 SA, `3♣`/`3♦` met semiforcing laag).
  - `2♠` (Alert): pass-or-correct met ♠ (`PAS`), maar toont manche-invite (`10–13 HCP, 3+ ♥`) tegenover ♥ (`3♥` = min 6–7 HCP, `4♥` = max 8–10 HCP).
  - `2SA` (Alert, forcing 1 ronde): F-relais (14+ HCP) conform ingesteld `relais2saSchema`, of `3SA` (23–24 SA) / `4♣`/`4♦` (semiforcing laag).
  - `3♣` / `3♦`: natuurlijk en forcing 1 ronde (goede 6+-kaart, 12–18 HCP).
  - `3♥` / `3♠` (Alert): converteerbaar preëmptief met fit in beide hoge kleuren (`4-3` of `4-4`); openaar past of corrigeert naar de eigen hoge kleur.
  - `3SA`: om te spelen (`16–19` HCP gebalanceerd, hoogstens 2-kaart in ♥ en ♠).
  - `4♣` (Alert, indien `converteerbaar`): vraagt openaar te corrigeren naar `4♥`/`4♠`; indien `direct-eindbod` biedt antwoorder direct `4♥`/`4♠`.

## Conflictdetectie

- `multi-2d` behoort tot `exclusieveGroep: "twee-openingen"` en sluit daarmee `zwakke-twee`, `zwakke-twee-5-6-ogust` en `muiderberg` wederzijds uit (`conflict-2-openingen`).
- Daarnaast controleert `detecteerSysteemConflicten` of eigen/custom openingsregels `2♦`/`2R` actief zijn naast `multi-2d` (`conflict-custom-zwakke-2d-multi`).
