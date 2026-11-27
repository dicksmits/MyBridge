# Bied-Benchmark Runner & Nulmeting (`biddingBenchmark.ts`)

## 1. Doel

De module `src/engine/biddingBenchmark.ts` en het CLI-script `scripts/benchmark-bidding.ts` bieden een geautomatiseerde kwaliteitspoort voor de bied-engine op basis van het referentiebestand `test/fixtures/bidding-benchmark-100.json`.

Elk spel in de benchmark bevat:
- `id` (`BM-001` t/m `BM-090`), `categorie` (`1sa`, `fit_hoog`, `tweekleuren`, `sterk`, `preempt`, `doublet`, `slem`) en `bron`.
- `pbnDeal`, `gever` (`N`/`E`/`S`/`W`) en `kwetsbaar` (`None`/`NS`/`EW`/`All`).
- `verwachting`:
  - `acceptabeleContracten`: lijst van geaccepteerde eindcontracten.
  - `verbodenContracten`: lijst van eindcontracten die nooit mogen worden bereikt.
  - `vereisteSleutelBiedingen`: optionele lijst van sleutelbiedingen die in het biedverloop moeten voorkomen.

---

## 2. Simulatie & Beoordeling

1. **Volledige veilingsimulatie (4 stoelen):**
   - `simuleerBenchmarkDeal(deal, systeemOfId)` simuleert de veiling vanaf `deal.gever` kloksgewijs (`north -> east -> south -> west`) met `bepaalBiedContext` en `bepaalBieding` totdat er na een bod 3 opeenvolgende passen volgen (WBF Law 22) of 4 opeenvolgende passen bij aanvang.
   - De ondersteunde referentiesystemen voor de nulmeting zijn:
     - **NBB Standaard Hoog** (`standaard-vijfkaart-hoog`)
     - **5-kaart Hoog / 2/1** (`bridge-tv-v1-12`)
2. **Contract- en bodnormalisatie:**
   - `normaliseerBenchmarkContract` en `normaliseerBenchmarkBod` zetten zowel Nederlandse als PBN-notaties (`3SA` ↔ `3NT`, `4♠` ↔ `4S`, `4♥X` ↔ `4HX`, `5♦` ↔ `5R` ↔ `5D`, `6♣` ↔ `6K` ↔ `6C`, `Pas`/`Rondgepast` ↔ `PASS`) om naar canonieke PBN-notatie.
3. **Detectie van onbedoelde fallbacks:**
   - Elke biedstap registreert het gekozen `regelId`, `familieId` en `forcingStatus`.
   - Een `law-18a-pas-fallback` wordt gemarkeerd als **onbedoelde fallback** wanneer:
     - een speler in de openingsfase met 12+ HCP (of distributioneel vanaf 11 HCP met ≥ 28 Zar-punten) geen openingsregel matcht;
     - partner een forcing bod (`forcing-1-ronde` of `manche-forcing`) of informatiedoublet (`X`) deed en de speler zonder tussenbod van RHO via `law-18a-pas-fallback` past;
     - een antwoorder met 6+ HCP op een 1-niveau kleuropening van partner zonder tussenbod via `law-18a-pas-fallback` past;
     - een nood-fallbackregel (bijv. `info-double-antwoord-fallback-*`) wordt geactiveerd.

---

## 3. Resultaten Nulmeting (Sessie 222)

Uitgevoerd via `npm run benchmark:bidding` over alle 90 benchmark-spellen:

| Biedsysteem | Totaal geslaagd | Score % | Spellen met onbedoelde fallback |
| :--- | ---: | ---: | ---: |
| **NBB Standaard Hoog** (`standaard-vijfkaart-hoog`) | 17 / 90 | **18.9%** | 27 |
| **5-kaart Hoog / 2/1** (`bridge-tv-v1-12`) | 22 / 90 | **24.4%** | 34 |

### Uitsplitsing per categorie

| Categorie | Aantal | NBB Standaard Hoog | 5-kaart Hoog / 2/1 | Belangrijkste knelpunten |
| :--- | ---: | ---: | ---: | :--- |
| `fit_hoog` | 7 | 4 / 7 (**57.1%**) | 4 / 7 (**57.1%**) | Steun na vijandelijk doublet en vervolg na negatief doublet / 2/1 |
| `doublet` | 8 | 3 / 8 (**37.5%**) | 3 / 8 (**37.5%**) | Redoublet (`XX`) en vervolgbiedingen na doublet/tussenbod |
| `preempt` | 12 | 3 / 12 (**25.0%**) | 6 / 12 (**50.0%**) | Verdediging en partner-vervolg op 3- en 4-niveau preëmpts |
| `1sa` | 31 | 6 / 31 (**19.4%**) | 9 / 31 (**29.0%**) | Te agressieve Zwakke 2♦ / strafdoublet-1SA tussenbiedingen en deelscore-onderzoek |
| `tweekleuren` | 11 | 1 / 11 (**9.1%**) | 0 / 11 (**0.0%**) | Opener/responder rebid-gaten (`law-18a-pas-fallback`) na 2e kleur of FSF |
| `slem` | 12 | 0 / 12 (**0.0%**) | 0 / 12 (**0.0%**) | Vervolg na sterke `2♣ – 2SA/2♦`, splinter-vervolg en kwantitatief/RKCB-afronding |
| `sterk` | 9 | 0 / 9 (**0.0%**) | 0 / 9 (**0.0%**) | Fallback-pas van openaar na `2♣ – 2♦` / `2♣ – 2SA` en hoge twee-kleurenrebid |

---

## 4. Resultaten na Sessie 223 (Forcing-vangnet, Sterke `2♣`-rebids, 2-Kleurenspellen & Slemonderzoek)

Na implementatie van het structurele forcing-vangnet (`forcing-vangnet-*`), volledige `2♣`-vervolgbomen, 2-kleuren-/FSF-/splinter-rebids, kwantitatieve 4SA/6SA-vervolgen en RKCB-afronding:

| Biedsysteem | Totaal geslaagd | Score % | Spellen met onbedoelde fallback |
| :--- | ---: | ---: | ---: |
| **NBB Standaard Hoog** (`standaard-vijfkaart-hoog`) | **48 / 90** *(was 17/90)* | **53.3%** *(+34.4 pp)* | **10** *(was 27)* |
| **5-kaart Hoog / 2/1** (`bridge-tv-v1-12`) | **55 / 90** *(was 22/90)* | **61.1%** *(+36.7 pp)* | **8** *(was 34)* |

### Uitsplitsing per categorie (na Sessie 223)

| Categorie | Aantal | NBB Standaard Hoog | 5-kaart Hoog / 2/1 | Fallbacks (NBB / 2-over-1) |
| :--- | ---: | ---: | ---: | ---: |
| `sterk` | 9 | **9 / 9 (100.0%)** | **9 / 9 (100.0%)** | `0 / 0` |
| `slem` | 12 | **11 / 12 (91.7%)** | **12 / 12 (100.0%)** | `0 / 0` |
| `fit_hoog` | 7 | **5 / 7 (71.4%)** | **5 / 7 (71.4%)** | `2 / 1` |
| `tweekleuren` | 11 | **6 / 11 (54.5%)** | **6 / 11 (54.5%)** | `1 / 1` |
| `preempt` | 12 | **5 / 12 (41.7%)** | **8 / 12 (66.7%)** | `3 / 1` |
| `doublet` | 8 | **3 / 8 (37.5%)** | **3 / 8 (37.5%)** | `1 / 2` |
| `1sa` | 31 | **9 / 31 (29.0%)** | **12 / 31 (38.7%)** | `3 / 3` |

---

## 5. Resultaten na Sessie 224 (`1SA` / `2SA` Biedlijn, Stayman/Jacoby-vervolg & Realistisch Tussenbieden op `1SA`)

Na aanscherping van de drempels voor tussenbiedingen/strafdoubletten op `1SA` (`16+` HCP voor strafdoublet, kwetsbaarheidsafhankelijke kleurkwaliteit voor volgboden), het volledige Stayman/Jacoby-invite- en slemvervolg, `1SA` kwantitatieve `4SA`/`5SA`/`6SA`-afronding, Zwakke 2 + `2SA`-vraag vervolg, en opener `3♣`/`3♦`-sprongherbiedingen:

| Biedsysteem | Totaal geslaagd | Score % | Spellen met onbedoelde fallback |
| :--- | ---: | ---: | ---: |
| **NBB Standaard Hoog** (`standaard-vijfkaart-hoog`) | **60 / 90** *(was 48/90)* | **66.7%** *(+13.4 pp)* | **7** *(was 10)* |
| **5-kaart Hoog / 2/1** (`bridge-tv-v1-12`) | **63 / 90** *(was 55/90)* | **70.0%** *(+8.9 pp)* | **7** *(was 8)* |

### Uitsplitsing per categorie (na Sessie 224)

| Categorie | Aantal | NBB Standaard Hoog | 5-kaart Hoog / 2/1 | Fallbacks (NBB / 2-over-1) |
| :--- | ---: | ---: | ---: | ---: |
| `sterk` | 9 | **9 / 9 (100.0%)** | **9 / 9 (100.0%)** | `0 / 0` |
| `slem` | 12 | **11 / 12 (91.7%)** | **12 / 12 (100.0%)** | `0 / 0` |
| `fit_hoog` | 7 | **5 / 7 (71.4%)** | **5 / 7 (71.4%)** | `2 / 1` |
| `1sa` | 31 | **20 / 31 (64.5%)** | **20 / 31 (64.5%)** | `1 / 2` |
| `preempt` | 12 | **6 / 12 (50.0%)** | **8 / 12 (66.7%)** | `2 / 1` |
| `tweekleuren` | 11 | **6 / 11 (54.5%)** | **6 / 11 (54.5%)** | `1 / 1` |
| `doublet` | 8 | **3 / 8 (37.5%)** | **3 / 8 (37.5%)** | `1 / 2` |

---

## 6. Resultaten na Sessie 225 (Competitief Bieden, Doubletten (`X`/`XX`/Negatief) & Preëmpt-verdediging)

Na toevoeging van contextbewuste perspectiefcontroles (`comp-opener-*`, `comp-resp-*`, `advancer-vrij-*`, `negatief-doublet-opener-*`, `heropenings-doublet-na-3niveau`, `btv-verdediging-competitief`), diamond-notatiecompatibiliteit (`(2R|2D)`/`(3R|3D)`), splinter- en RKCB-afscherming in competitieve sequenties, uitbalanceren/escape-regels, en herijking van preëmpt-steun en `1SA`-volgbod-System-On:

| Biedsysteem | Totaal geslaagd | Score % | Spellen met onbedoelde fallback |
| :--- | ---: | ---: | ---: |
| **NBB Standaard Hoog** (`standaard-vijfkaart-hoog`) | **79 / 90** *(was 60/90)* | **87.8%** *(+21.1 pp)* | **0** *(was 7)* |
| **5-kaart Hoog / 2/1** (`bridge-tv-v1-12`) | **80 / 90** *(was 63/90)* | **88.9%** *(+18.9 pp)* | **0** *(was 7)* |

### Uitsplitsing per categorie (na Sessie 225)

| Categorie | Aantal | NBB Standaard Hoog | 5-kaart Hoog / 2/1 | Fallbacks (NBB / 2-over-1) |
| :--- | ---: | ---: | ---: | ---: |
| `doublet` | 8 | **8 / 8 (100.0%)** | **8 / 8 (100.0%)** | `0 / 0` |
| `fit_hoog` | 7 | **7 / 7 (100.0%)** | **7 / 7 (100.0%)** | `0 / 0` |
| `preempt` | 12 | **12 / 12 (100.0%)** | **12 / 12 (100.0%)** | `0 / 0` |
| `sterk` | 9 | **9 / 9 (100.0%)** | **9 / 9 (100.0%)** | `0 / 0` |
| `tweekleuren` | 11 | **11 / 11 (100.0%)** | **11 / 11 (100.0%)** | `0 / 0` |
| `slem` | 12 | **11 / 12 (91.7%)** | **12 / 12 (100.0%)** | `0 / 0` |
| `1sa` | 31 | **21 / 31 (67.7%)** | **21 / 31 (67.7%)** | `0 / 0` |

---

## 7. Resultaten na Sessie 226 (Afsluitende `1SA` Fijnslijping & Benchmark-afronding 90%+)

Na het dichten van het perspectieflek voor `rebid-opener-*`, `rebid-responder-*` en `btv-leb-reverse-*` in `controleerPerspectiefRollen`, het elimineren van het 9 HCP `Zar >= 26` Zwakke 2-gat (zonder 4-kaart zijkleur) in `standaard-vijfkaart-hoog.json`, het aanscherpen van de 3-kaart 4M-sprong na een Zwakke 2 (`14 HCP`), en het toevoegen van competitieve 3/4/5-niveau vervolg- en tussenbiedingsregels (`negatief-doublet-resp-2c/3c-na-1sa`, `overcall-3c/3d/3h-na-2*`, `overcall-4c-na-3s`, `zwakke-twee-resp-3s-comp`, `advancer-steun-4c-na-3c-comp`, `overcall-2h-na-1x-pas-1s`, `comp-opener-3d-na-1d-1s-2h`, `comp-opener-5d-na-4s`, `comp-resp-4h-preempt-na-x`, `comp-4sa-minors-na-1h-x-4h`, `comp-info-5c-na-4sa-minors`, `advancer-sprongsteun-3h-na-x`, `comp-opener-4c-na-1d-1h-x-3h`, `comp-resp-5c-na-1d-1h-x-3h-4c`, `advancer-nieuwe-kleur-3c-na-2s`, `comp-opener-3s-na-1s-2h-2s-3c`, `overcall-rebid-5c-na-3c-3s`):

| Biedsysteem | Totaal geslaagd | Score % | Spellen met onbedoelde fallback |
| :--- | ---: | ---: | ---: |
| **NBB Standaard Hoog** (`standaard-vijfkaart-hoog`) | **85 / 90** *(was 79/90)* | **94.4%** *(+6.6 pp, +75.5 pp t.o.v. nulmeting)* | **0** |
| **5-kaart Hoog / 2/1** (`bridge-tv-v1-12`) | **86 / 90** *(was 80/90)* | **95.6%** *(+6.7 pp, +71.2 pp t.o.v. nulmeting)* | **0** |

### Uitsplitsing per categorie (na Sessie 226)

| Categorie | Aantal | NBB Standaard Hoog | 5-kaart Hoog / 2/1 | Fallbacks (NBB / 2-over-1) |
| :--- | ---: | ---: | ---: | ---: |
| `doublet` | 8 | **8 / 8 (100.0%)** | **8 / 8 (100.0%)** | `0 / 0` |
| `fit_hoog` | 7 | **7 / 7 (100.0%)** | **7 / 7 (100.0%)** | `0 / 0` |
| `preempt` | 12 | **12 / 12 (100.0%)** | **12 / 12 (100.0%)** | `0 / 0` |
| `sterk` | 9 | **9 / 9 (100.0%)** | **9 / 9 (100.0%)** | `0 / 0` |
| `tweekleuren` | 11 | **11 / 11 (100.0%)** | **11 / 11 (100.0%)** | `0 / 0` |
| `slem` | 12 | **11 / 12 (91.7%)** | **12 / 12 (100.0%)** | `0 / 0` |
| `1sa` | 31 | **27 / 31 (87.1%)** | **27 / 31 (87.1%)** | `0 / 0` |

### Analyse van de 4 resterende afwijkende `1sa`-spellen
- **`BM-077` (verwacht `3♣`, geboden `1♣`)**: Noord heeft 5 HCP en een vlakke `4-3-3-3` verdeling (`♠9654 ♥Q63 ♦432 ♣K75`) tegenover Zuid's `1♣`-opening (17 HCP). In zowel NBB Standaard Hoog als 2/1 past antwoorder standaard onder de 6 HCP zonder verdeling.
- **`BM-082` (verwacht `3♦`, geboden `2♠` in NBB / `3♠` in 2/1)**: Oost opent met `♠AKJT87` (9 HCP, Zar 26) `2♠` (NBB) resp. `3♠` (2/1 niet-kwetsbaar). Noord (`8 HCP, 4♠`) en Zuid (`14 HCP, 4=4=3=2` met slechts 2 schoppen) hebben na de preëmpt geen verantwoorde 2SA/3-niveau heropening zonder overbiedrisico.
- **`BM-083` (verwacht `3♦`, geboden `2♠`)**: Het PBN-referentiebiedverloop in het bronbestand is `Pass - Pass - Pass - Pass` terwijl Oost een zuivere 12 HCP 5-kaart `1♠`-opening heeft (`♠JT964 ♥KQ3 ♦J5 ♣AJ3`) en West steunt naar `2♠`.
- **`BM-088` (verwacht `5♣`, geboden `3♣` in NBB / `2SA` in 2/1)**: Oost opent een minimale `1SA` (15 HCP `4-3-3-3`) en West heeft 9 HCP met een 6-kaart klaveren (`♠T76 ♥A97 ♦6 ♣KQ9765`, samen 24 HCP). West doet een inviterend bod (`3♣` resp. `2SA`), waarop Oost met een vlakke 15 HCP terecht past om de algemene 15 HCP invite-discipline niet te verzwakken.
