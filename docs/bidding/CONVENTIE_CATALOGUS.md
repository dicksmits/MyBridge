# MyBridge Conventie-Catalogus

> **Automatisch gesynchroniseerd met `src/data/bidding/families.json`, `src/data/bidding/rules/*.json` en `src/engine/systemCardHelpers.ts`.**
> Totaal geïnventariseerd: **6 ingebouwde biedsystemen**, **67 modulaire conventiefamilies** en **2130 biedregels** in de `responseTree`-engine.

---

## 1. Ingebouwde Biedsystemen

| Systeem-ID | Naam | 1SA-bereik | Hoge kleuren | 2-openingen | Actieve families | Actieve regels |
| :--- | :--- | :--- | :--- | :--- | ---: | ---: |
| `nbb-biedermeijer-groen` | **NBB Biedermeijer Groen** | 15–17 HCP | 4-kaart hoog | 2♣ sterk · Zwakke 2♦/2♥/2♠ | 24 | 1210 |
| `nbb-biedermeijer-blauw` | **NBB Biedermeijer Blauw** | 15–17 HCP | 5-kaart hoog | 2♣ sterk · Zwakke 2♦/2♥/2♠ | 33 | 1480 |
| `standaard-vijfkaart-hoog` | **NBB Standaard Hoog** | 15–17 HCP | 5-kaart hoog | 2♣ sterk · Zwakke 2♦/2♥/2♠ | 26 | 1406 |
| `nbb-standaard-hoog-clubspelers` | **NBB Standaard Hoog voor clubspelers** | 15–17 HCP | 5-kaart hoog | 2♣ sterk · Zwakke 2♦/2♥/2♠ | 30 | 1515 |
| `acol-standaard` | **ACOL Standaard** | 12–14 HCP | 4-kaart hoog | 2♣ sterk · Zwakke 2♦/2♥/2♠ | 26 | 1303 |
| `le-sef` | **Le SEF (Frans Standaard Systeem)** | 15–17 HCP | 5-kaart hoog | SEF 2♣/2♦ (sterk) · Zwakke 2♥/2♠ | 33 | 1447 |

### Externe / Voorbeeld-Biedsystemen (`examplesRegistry.ts`)

- **`modern-standard-precision`** (*Modern Standard Precision — Sterke 1♣, C.C. Wei 1969*): `1♣` 16+ HCP kunstmatig forcing, `1♦` 11–15 (2+ `♦`), `1♥`/`1♠` 11–15 (5+ kaart), `1SA` 14–16 HCP, `2♣` 6+ `♣` (11–15), `2♦` 4-4-1-4 drie-kleurenspel.
- **`bridge-tv-v1-12`** (*Bridge TV (v1.12) — Simon de Wijs & Tim Verbeek*): 5-kaart hoog, `1SA` 15–17 HCP, `2♣` sterk, zwakke `2♦`/`2♥`/`2♠`, en 1e/3e/5e + laag-aan tegenspelafspraken.

---

## 2. Wederzijdse Uitsluitingen & Conflictmatrix

Onderstaande conflictgroepen worden gedeeld tussen deze catalogus en `detecteerSysteemConflicten()` in het Biedsystemen-/Conventiescherm:

| Exclusieve groep | Conflict-ID | Wederzijds uitsluitende families | Omschrijving |
| :--- | :--- | :--- | :--- |
| `verdediging-1sa` | `conflict-1sa-verdediging` | `multi-landy`, `landy`, `cappelletti`, `dont`, `strafdoublet-1sa` | Conflict bij verdediging tegen 1SA: meerdere verdedigingsconventies tegelijk actief |
| `twee-openingen` | `conflict-2-openingen` | `zwakke-twee`, `zwakke-twee-5-6-ogust`, `muiderberg`, `multi-2d` | Overlap op 2-niveau: meerdere 2-openingconventies tegelijk actief |
| `opening-1sa-range` | `conflict-1sa-ranges` | `opening-1sa-15-17`, `opening-1sa-12-14` | Dubbele 1SA-openingsrange actief (12–14 én 15–17 HCP) |
| `stayman-1sa` | `conflict-stayman-1sa` | `stayman-klassiek`, `puppet-stayman-1sa` | Conflict bij 2♣ na 1SA: Klassiek Stayman én Puppet Stayman tegelijk actief |
| `stayman-2sa` | `conflict-stayman-2sa` | `stayman-2sa-klassiek`, `niemeijer-2sa` | Conflict bij 3♣ na 2SA: Klassiek 2SA Stayman én Niemeijer tegelijk actief |
| `minor-transfers-1sa` | `conflict-minor-transfers-1sa` | `minor-transfers-uit`, `minor-transfers-2s-3c`, `minor-transfers-four-suit` | Conflict bij lage-kleur-transfers na 1SA: meerdere varianten tegelijk actief |
| `azen-vragen` | `conflict-azen-vragen` | `rkcb`, `klassiek-blackwood`, `avarelli` | Conflict bij slem-azenvraag: meerdere 4SA-conventies tegelijk actief |
| `preempts` | `conflict-preempts` | `preempts-normaal`, `preempts-agressief` | Conflict bij preëmpts: Normale én Agressieve Preëmpts tegelijk actief |
| `opening-1-stijl` | `conflict-1-openingsstijl` | `opening-1-vijfkaart-hoog`, `opening-1-montreal-4432`, `opening-1-vierkaart-hoog` | Conflict bij 1-openingsstijl: meerdere 1-openingsvarianten tegelijk actief |
| `minor-raises` | `conflict-minor-raises` | `minor-raises-natuurlijk`, `inverted-minors` | Conflict bij steun op lage kleur: Natuurlijk én Inverted Minors tegelijk actief |
| `major-raises` | `conflict-major-raises` | `major-raises-standaard`, `bergen-raises` | Conflict bij steun op hoge kleur: Standaard én Bergen Raises tegelijk actief |
| `sterke-2-openingen` | `conflict-sterke-2-openingen` | `sterke-2klaver`, `sef-sterke-opening`, `benji-2c-2d` | Conflict bij sterke 2-openingen: meerdere sterke 2♣/2♦-stijlen tegelijk actief |
| `checkback-1sa` | `conflict-checkback-1sa` | `checkback-uit`, `checkback-nmf`, `xy-sa`, `roudi` | Conflict bij Checkback na 1SA-herbieding: meerdere varianten tegelijk actief |
| `tweekleuren-volgbiedingen` | `conflict-tweekleuren-volgbiedingen` | `michaels-unusual-2sa`, `ghestem` | Conflict bij tweekleuren-volgbiedingen: Michaels/Unusual 2SA én Ghestem tegelijk actief |
| `sprongvolgbiedingen` | `conflict-sprongvolgbiedingen` | `zwakke-sprongvolgbiedingen`, `intermediate-sprongvolgbiedingen` | Conflict bij sprongvolgbiedingen: Zwak én Intermediate tegelijk actief |

Daarnaast controleert `detecteerSysteemConflicten()` op botsende eigen (`customRules`) regels:
- `conflict-custom-strafdoublet-dont`: Eigen Strafdoublet tegen `1SA` terwijl `dont` actief staat.
- `conflict-custom-zwakke-2d-multi`: Eigen `2♦`-openingsregel terwijl `multi-2d` actief staat.
- `conflict-custom-zwakke-2hs-muiderberg`: Eigen `2♥`/`2♠`-openingsregel terwijl `muiderberg` actief staat.

---

## 3. Volledige Conventie-Inventarisatie per Categorie

### Categorie 1: Openingen

*1-niveau kleur- en SA-openingen, 2SA, sterke 2♣, zwakke twee, Ogust, Muiderberg 2♥/2♠, Multi 2♦ en 3/4-niveau preëmpts*

#### `opening-1-vijfkaart-hoog` — 5-Kaart Hoog Opening (1♥/1♠ = 5+)

- **NBB-herkomst / Kader:** NBB Biedermeijer Groen & Blauw (5-kaart hoog, Beter Minor 1♣/1♦)
- **Categorie:** Openingen
- **Standaard actief in basisprofiel:** Nee (optioneel inschakelbaar)
- **Exclusieve groep:** `opening-1-stijl`
- **Wederzijds conflict met:** `opening-1-montreal-4432`, `opening-1-vierkaart-hoog`
- **Beschrijving:** 1♥/1♠ belooft 5+ kaart; 1♦/1♣ langste lage kleur (4♦-3♣ → 1♦, 3♦-4♣ → 1♣, 3-3 → 1♣). Openingskracht: 12+ HCP (of distributioneel vanaf 11 HCP met ≥ 28 Zar-punten).

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `vkh-opening-1h-6plus-over-5s` | **1♥** | 1 Harten Opening (6+ ♥ boven 5♠) | — | 6+ ♥ · ≤5 ♠ | Nee | `non-forcing` | — |
| `vkh-opening-1s` | **1♠** | 1 Schoppen Opening (5+ ♠) | — | 5+ ♠ | Nee | `non-forcing` | — |
| `vkh-opening-1h` | **1♥** | 1 Harten Opening (5+ ♥) | — | 5+ ♥ | Nee | `non-forcing` | — |
| `vkh-opening-1d` | **1♦** | 1 Ruiten Opening (langste lage kleur) | — | — | Nee | `non-forcing` | — |
| `vkh-opening-1c` | **1♣** | 1 Klaveren Opening (langste lage kleur / 3-3) | — | 2+ ♣ | Nee | `non-forcing` | — |
| `vkh-antw-1s-5plus-over-4h` | **1♠** | 1♠ Antwoord (5+ ♠ boven 4/5♥) | 6–37 HCP | 5+ ♠ · ≤5 ♥ | Nee | `forcing-1-ronde` | — |
| `vkh-antw-1h-na-1cd` | **1♥** | 1♥ Antwoord (1-over-1) | 6–37 HCP | 4+ ♥ | Nee | `forcing-1-ronde` | — |
| `vkh-antw-1s-na-1cdh` | **1♠** | 1♠ Antwoord (1-over-1) | 6–37 HCP | 4+ ♠ | Nee | `forcing-1-ronde` | — |
| `vkh-antw-1d-na-1c` | **1♦** | 1♦ Antwoord na 1♣ | 6–37 HCP | 4+ ♦ | Nee | `forcing-1-ronde` | — |
| `vkh-antw-2c-na-1dhs` | **2♣** | 2♣ Antwoord (2-over-1) | 10–37 HCP | 4+ ♣ | Nee | `forcing-1-ronde` | — |
| `vkh-antw-2d-na-1hs` | **2♦** | 2♦ Antwoord (2-over-1) | 10–37 HCP | 4+ ♦ | Nee | `forcing-1-ronde` | — |
| `vkh-antw-2h-na-1s` | **2♥** | 2♥ Antwoord (2-over-1 na 1♠) | 10–37 HCP | 5+ ♥ | Nee | `forcing-1-ronde` | — |
| `vkh-antw-3sa-na-1kleur` | **3SA** | 3SA Mancheantwoord op 1-kleuropening | 13–15 HCP | — | Nee | `non-forcing` | — |
| `vkh-antw-2sa-na-1kleur` | **2SA** | 2SA Inviterend antwoord op 1-kleuropening | 10–12 HCP | — | Nee | `inviterend` | — |
| `vkh-antw-1sa-na-1kleur` | **1SA** | 1SA Antwoord op 1-kleuropening (6-9 HCP) | 6–9 HCP | — | Nee | `non-forcing` | — |
| `vkh-antw-pas-zwak` | **Pas** | Pas als antwoord (0-5 HCP) | 0–5 HCP | — | Nee | `non-forcing` | — |
| `vkh-rebid-opener-1h-na-1c-1d` | **1♥** | Opener biedt 4-kaart ♥ (1♥) na 1♣ - 1♦ | — | 4 ♥ | Nee | `non-forcing` | — |
| `vkh-rebid-opener-1s-na-1c-1d` | **1♠** | Opener biedt 4-kaart ♠ (1♠) na 1♣ - 1♦ | — | 4 ♠ · ≤3 ♥ | Nee | `non-forcing` | — |

#### `opening-1-montreal-4432` — Montreal 1♣ (4432) & 1♦ = 4+ ♦

- **NBB-herkomst / Kader:** Montreal / Frans Standaard (1♦ = 4+, 1♣ = 2+ inclusief 4-4-3-2)
- **Categorie:** Openingen
- **Standaard actief in basisprofiel:** Nee (optioneel inschakelbaar)
- **Exclusieve groep:** `opening-1-stijl`
- **Wederzijds conflict met:** `opening-1-vijfkaart-hoog`, `opening-1-vierkaart-hoog`
- **Beschrijving:** 5-kaart hoog; 1♣ opent voorbereidend met alle 4-4-3-2/4-3-3-3 en ♣-handen; 1♦ belooft echte 4+ ♦; 1♣–1♦ kunstmatig relais. Openingskracht: 12+ HCP (of distributioneel vanaf 11 HCP met ≥ 28 Zar-punten).

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `montreal-opening-1h-6plus-over-5s` | **1♥** | Montreal 1♥ Opening (6+ ♥ boven 5♠) | — | 6+ ♥ · ≤5 ♠ | Nee | `non-forcing` | — |
| `montreal-opening-1s` | **1♠** | Montreal 1♠ Opening (5+ ♠) | — | 5+ ♠ | Nee | `non-forcing` | — |
| `montreal-opening-1h` | **1♥** | Montreal 1♥ Opening (5+ ♥) | — | 5+ ♥ | Nee | `non-forcing` | — |
| `montreal-opening-1c-evenwichtig` | **1♣** | Montreal 1♣ Opening (alle 4432 en 4333) | — | ≤4 ♥ · ≤4 ♠ | Nee | `non-forcing` | — |
| `montreal-opening-1d` | **1♦** | Montreal 1♦ Opening (echte 4+ ♦, geen 4432/4333) | — | — | Nee | `non-forcing` | — |
| `montreal-opening-1c` | **1♣** | Montreal 1♣ Opening (voorbereidend vanaf 2-kaart ♣) | — | 2+ ♣ | Nee | `non-forcing` | — |
| `montreal-antw-1h-6plus-over-5s` | **1♥** | Montreal 1♥ na 1♣ (6+ ♥ boven 5♠) | 6–37 HCP | 6+ ♥ · ≤5 ♠ | Nee | `forcing-1-ronde` | — |
| `montreal-antw-1s-na-1c` | **1♠** | Montreal 1♠ na 1♣ (5+ ♠) | 6–37 HCP | 5+ ♠ | Nee | `forcing-1-ronde` | — |
| `montreal-antw-1h-na-1c` | **1♥** | Montreal 1♥ na 1♣ (5+ ♥) | 6–37 HCP | 5+ ♥ | Nee | `forcing-1-ronde` | — |
| `montreal-antw-1d-relais-na-1c` | **1♦** | Montreal 1♦ Relais na 1♣ (minstens één 4-kaart ♥/♠) | 6–37 HCP | ≤4 ♥ · ≤4 ♠ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `montreal-antw-2d-na-1c` | **2♦** | Montreal Natuurlijk 2♦ na 1♣ (sterk 5+ ♦) | 11–37 HCP | 5+ ♦ · ≤3 ♥ · ≤3 ♠ | Nee | `forcing-1-ronde` | — |
| `montreal-antw-2sa-na-1c` | **2SA** | Montreal 2SA na 1♣ (11-12 HCP, geen 4-kaart hoog) | 11–12 HCP | ≤3 ♥ · ≤3 ♠ | Nee | `inviterend` | — |
| `montreal-antw-3sa-na-1c` | **3SA** | Montreal 3SA na 1♣ (13-15 HCP, geen 4-kaart hoog) | 13–15 HCP | ≤3 ♥ · ≤3 ♠ | Nee | `non-forcing` | — |
| `montreal-antw-1sa-na-1c` | **1SA** | Montreal 1SA na 1♣ (6-10 HCP, geen 4-kaart hoog) | 6–10 HCP | ≤3 ♥ · ≤3 ♠ | Nee | `non-forcing` | — |
| `montreal-antw-pas-na-1c` | **Pas** | Montreal Pas na 1♣ (0-5 HCP) | 0–5 HCP | — | Nee | `non-forcing` | — |
| `montreal-antw-1s-5plus-over-4h` | **1♠** | 1♠ Antwoord na 1♦/1♥ (5+ ♠ boven 4♥) | 6–37 HCP | 5+ ♠ · ≤4 ♥ | Nee | `forcing-1-ronde` | — |
| `montreal-antw-1h-na-1d` | **1♥** | 1♥ Antwoord na 1♦ | 6–37 HCP | 4+ ♥ | Nee | `forcing-1-ronde` | — |
| `montreal-antw-1s-na-1dh` | **1♠** | 1♠ Antwoord na 1♦/1♥ | 6–37 HCP | 4+ ♠ | Nee | `forcing-1-ronde` | — |
| `montreal-antw-2c-na-1dhs` | **2♣** | 2♣ Antwoord na 1♦/1♥/1♠ (2-over-1) | 10–37 HCP | 4+ ♣ | Nee | `forcing-1-ronde` | — |
| `montreal-antw-2d-na-1hs` | **2♦** | 2♦ Antwoord na 1♥/1♠ (2-over-1) | 10–37 HCP | 4+ ♦ | Nee | `forcing-1-ronde` | — |
| `montreal-antw-2h-na-1s` | **2♥** | 2♥ Antwoord na 1♠ (2-over-1) | 10–37 HCP | 5+ ♥ | Nee | `forcing-1-ronde` | — |
| `montreal-antw-3sa-na-1dhs` | **3SA** | 3SA Mancheantwoord na 1♦/1♥/1♠ | 13–15 HCP | — | Nee | `non-forcing` | — |
| `montreal-antw-2sa-na-1dhs` | **2SA** | 2SA Inviterend antwoord na 1♦/1♥/1♠ | 10–12 HCP | — | Nee | `inviterend` | — |
| `montreal-antw-1sa-na-1dhs` | **1SA** | 1SA Antwoord na 1♦/1♥/1♠ (6-9 HCP) | 6–9 HCP | — | Nee | `non-forcing` | — |
| `montreal-antw-pas-na-1dhs` | **Pas** | Pas na 1♦/1♥/1♠ (0-5 HCP) | 0–5 HCP | — | Nee | `non-forcing` | — |
| `montreal-rebid-2sa` | **2SA** | Montreal Opener 2SA na 1♣ - 1♦ (18-19 HCP evenwichtig) | 18–19 HCP | — | Nee | `inviterend` | — |
| `montreal-rebid-1h` | **1♥** | Montreal Opener 1♥ na 1♣ - 1♦ (4-kaart ♥) | — | 4 ♥ | Nee | `non-forcing` | — |
| `montreal-rebid-1s` | **1♠** | Montreal Opener 1♠ na 1♣ - 1♦ (4-kaart ♠) | — | 4 ♠ · ≤3 ♥ | Nee | `non-forcing` | — |
| `montreal-rebid-2c` | **2♣** | Montreal Opener 2♣ na 1♣ - 1♦ (6+ ♣, geen 4-kaart hoog) | — | 6+ ♣ · ≤3 ♥ · ≤3 ♠ | Nee | `non-forcing` | — |
| `montreal-rebid-1sa` | **1SA** | Montreal Opener 1SA na 1♣ - 1♦ (12-14 / Zar >= 26, geen 4M) | — | ≤5 ♣ · ≤3 ♥ · ≤3 ♠ | Nee | `non-forcing` | — |
| `montreal-comp-1c-1d-1h` | **1♥** | Montreal Competitief 1♥ na 1♣ - (1♦) | 6–37 HCP | 5+ ♥ | Nee | `forcing-1-ronde` | — |
| `montreal-comp-1c-1d-1s` | **1♠** | Montreal Competitief 1♠ na 1♣ - (1♦) | 6–37 HCP | 5+ ♠ | Nee | `forcing-1-ronde` | — |
| `montreal-comp-1c-1d-x` | **D** | Montreal Doublet na 1♣ - (1♦) (4-kaart ♥/♠) | 6–37 HCP | ≤4 ♥ · ≤4 ♠ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `montreal-comp-1c-1d-1sa` | **1SA** | Montreal Competitief 1SA na 1♣ - (1♦) | 6–9 HCP | ≤3 ♥ · ≤3 ♠ | Nee | `non-forcing` | — |
| `montreal-comp-1c-1d-pas` | **Pas** | Montreal Competitief Pas na 1♣ - (1♦) | 0–5 HCP | — | Nee | `non-forcing` | — |
| `montreal-comp-1c-1h-1s` | **1♠** | Montreal Competitief 1♠ na 1♣ - (1♥) | 6–37 HCP | 5+ ♠ | Nee | `forcing-1-ronde` | — |
| `montreal-comp-1c-1h-x` | **D** | Montreal Doublet na 1♣ - (1♥) (4-kaart ♠) | 6–37 HCP | 4 ♠ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `montreal-comp-1c-1s-2h` | **2♥** | Montreal Competitief 2♥ na 1♣ - (1♠) | 10–37 HCP | 5+ ♥ | Nee | `forcing-1-ronde` | — |
| `montreal-comp-1c-1s-x` | **D** | Montreal Doublet na 1♣ - (1♠) (4-kaart ♥) | 6–37 HCP | 4 ♥ | Ja (`[A]`) | `forcing-1-ronde` | — |

#### `opening-1-vierkaart-hoog` — 4-Kaart Hoog Opening (1♥/1♠ = 4+)

- **NBB-herkomst / Kader:** Acol Standaard / NBB Vierkaart Hoog
- **Categorie:** Openingen
- **Standaard actief in basisprofiel:** Ja
- **Exclusieve groep:** `opening-1-stijl`
- **Wederzijds conflict met:** `opening-1-vijfkaart-hoog`, `opening-1-montreal-4432`
- **Beschrijving:** Klassieke 4-kaart hoog openingen (NBB Biedermeijer Groen & Acol) met natuurlijke 1-over-1 en 2-over-1 antwoorden. Openingskracht: 12+ HCP (of distributioneel vanaf 11 HCP met ≥ 28 Zar-punten).

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `vkh4-opening-1h-6plus-over-5s` | **1♥** | 1 Harten Opening (6+ ♥ boven 5♠) | — | 6+ ♥ · ≤5 ♠ | Nee | `non-forcing` | — |
| `vkh4-opening-1s-5plus` | **1♠** | 1 Schoppen Opening (5+ ♠) | — | 5+ ♠ | Nee | `non-forcing` | — |
| `vkh4-opening-1h-5plus` | **1♥** | 1 Harten Opening (5+ ♥) | — | 5+ ♥ | Nee | `non-forcing` | — |
| `opening-1h-4krt` | **1♥** | 1 Harten Opening (4-kaart hoog) | — | 4+ ♥ | Nee | `non-forcing` | — |
| `opening-1s-4krt` | **1♠** | 1 Schoppen Opening (4-kaart hoog) | — | 4+ ♠ | Nee | `non-forcing` | — |
| `vkh4-opening-1d` | **1♦** | 1 Ruiten Opening | — | — | Nee | `non-forcing` | — |
| `vkh4-opening-1c` | **1♣** | 1 Klaveren Opening | — | 2+ ♣ | Nee | `non-forcing` | — |
| `vkh4-antw-1s-5plus-over-4h` | **1♠** | 1♠ Antwoord (5+ ♠ boven 4♥) | 6–37 HCP | 5+ ♠ · ≤4 ♥ | Nee | `forcing-1-ronde` | — |
| `vkh4-antw-1h-na-1cd` | **1♥** | 1♥ Antwoord (1-over-1) | 6–37 HCP | 4+ ♥ | Nee | `forcing-1-ronde` | — |
| `antw-1s-na-1cdh` | **1♠** | 1♠ Antwoord (1-over-1) | 6–37 HCP | 4+ ♠ | Nee | `forcing-1-ronde` | — |
| `vkh4-antw-1d-na-1c` | **1♦** | 1♦ Antwoord na 1♣ | 6–37 HCP | 4+ ♦ | Nee | `forcing-1-ronde` | — |
| `vkh4-antw-2c-na-1dhs` | **2♣** | 2♣ Antwoord (2-over-1) | 10–37 HCP | 4+ ♣ | Nee | `forcing-1-ronde` | — |
| `vkh4-antw-2d-na-1hs` | **2♦** | 2♦ Antwoord (2-over-1) | 10–37 HCP | 4+ ♦ | Nee | `forcing-1-ronde` | — |
| `vkh4-antw-2h-na-1s` | **2♥** | 2♥ Antwoord (2-over-1 na 1♠) | 10–37 HCP | 5+ ♥ | Nee | `forcing-1-ronde` | — |
| `vkh4-antw-3sa-na-1kleur` | **3SA** | 3SA Mancheantwoord op 1-kleuropening | 13–15 HCP | — | Nee | `non-forcing` | — |
| `vkh4-antw-2sa-na-1kleur` | **2SA** | 2SA Inviterend antwoord op 1-kleuropening | 10–12 HCP | — | Nee | `inviterend` | — |
| `vkh4-antw-1sa-na-1kleur` | **1SA** | 1SA Antwoord op 1-kleuropening (6-9 HCP) | 6–9 HCP | — | Nee | `non-forcing` | — |
| `vkh4-antw-pas-zwak` | **Pas** | Pas als antwoord (0-5 HCP) | 0–5 HCP | — | Nee | `non-forcing` | — |

#### `opening-1sa-15-17` — Sterke 1SA Opening (15–17 HCP)

- **NBB-herkomst / Kader:** NBB Biedermeijer Groen & Blauw (Sterke 1SA 15–17 HCP)
- **Categorie:** Openingen
- **Standaard actief in basisprofiel:** Ja
- **Exclusieve groep:** `opening-1sa-range`
- **Wederzijds conflict met:** `opening-1sa-12-14`
- **Beschrijving:** Evenwichtige 1SA-opening (15-17 HCP) met keuze om wel of niet met een 5-kaart hoog te openen
- **Instelbare sub-opties:**
  - `vijfKaartHoog` (*5-kaart hoog toegestaan in 1SA*): keuzes `[ja, nee]`, standaard = `"ja"`

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `opening-1sa-15-17` | **1SA** | 1SA Opening (15-17 HCP) | 15–17 HCP | — | Nee | `non-forcing` | — |
| `antw-1sa-3sa-manche` | **3SA** | 3SA na 1SA (Manche, incl. 5422) | 10–15 HCP | — | Nee | `non-forcing` | — |
| `antw-1sa-3sa-ongebalanceerd` | **3SA** | 3SA na 1SA (Ongebalanceerd zonder 4-kaart Hoog, 10+ HCP) | 10–37 HCP | ≤3 ♥ · ≤3 ♠ | Nee | `non-forcing` | — |
| `antw-1sa-7sa-groot-slem` | **7SA** | Direct 7SA na 1SA (22+ HCP evenwichtig) | 22–37 HCP | ≤3 ♥ · ≤3 ♠ | Nee | `non-forcing` | — |
| `antw-1sa-6sa-slem` | **6SA** | Direct 6SA na 1SA (18-19 HCP evenwichtig) | 18–19 HCP | ≤3 ♥ · ≤3 ♠ | Nee | `non-forcing` | — |
| `antw-1sa-6d-slem-lange-ruiten` | **6♦** | Direct 6♦ na 1SA (14–18 HCP met sterke 7+ kaart ♦ en kortheid) | 14–18 HCP | 7+ ♦ · ≤3 ♥ · ≤3 ♠ | Nee | `non-forcing` | — |
| `antw-1sa-6c-slem-lange-klaveren` | **6♣** | Direct 6♣ na 1SA (14–18 HCP met sterke 7+ kaart ♣ en kortheid) | 14–18 HCP | 7+ ♣ · ≤3 ♥ · ≤3 ♠ | Nee | `non-forcing` | — |
| `antw-1sa-5sa-groot-slem` | **5SA** | Direct 5SA na 1SA (20-21 HCP evenwichtig, groot-slempoging) | 20–21 HCP | ≤3 ♥ · ≤3 ♠ | Nee | `forcing-1-ronde` | — |
| `rebid-1sa-na-5sa-7sa` | **7SA** | Openaar 7SA na kwantitatieve 5SA (17 HCP) | 17–18 HCP | — | Nee | `non-forcing` | — |
| `rebid-1sa-na-5sa-6sa` | **6SA** | Openaar 6SA na kwantitatieve 5SA (15-16 HCP) | 15–16 HCP | — | Nee | `non-forcing` | — |
| `antw-1sa-2sa-invite` | **2SA** | 2SA Inviterend na 1SA | 8–9 HCP | — | Nee | `inviterend` | — |
| `antw-1sa-pas` | **Pas** | Pas na 1SA (zwak) | 0–7 HCP | — | Nee | `non-forcing` | — |
| `rebid-1sa-na-2sa-accept` | **3SA** | Openaar 3SA na inviterend 2SA | 16–17 HCP | — | Nee | `non-forcing` | — |
| `rebid-1sa-na-2sa-pas` | **Pas** | Openaar Pas op inviterend 2SA | 15–15 HCP | — | Nee | `non-forcing` | — |
| `rebid-1sa-na-2sa-3s-5kaart` | **3♠** | Openaar 3♠ na inviterend 2SA (16–17 HCP, 5-kaart ♠) | 16–17 HCP | 5+ ♠ | Nee | `manche-forcing` | — |
| `rebid-1sa-na-2sa-3h-5kaart` | **3♥** | Openaar 3♥ na inviterend 2SA (16–17 HCP, 5-kaart ♥) | 16–17 HCP | 5+ ♥ | Nee | `manche-forcing` | — |
| `rebid-resp-1sa-2sa-3s-4s` | **4♠** | Antwoorder 4♠ na 1SA – 2SA – 3♠ (3+ ♠ fit) | — | 3+ ♠ | Nee | `non-forcing` | — |
| `rebid-resp-1sa-2sa-3s-3sa` | **3SA** | Antwoorder 3SA na 1SA – 2SA – 3♠ (≤2 ♠) | — | ≤2 ♠ | Nee | `non-forcing` | — |
| `rebid-resp-1sa-2sa-3h-4h` | **4♥** | Antwoorder 4♥ na 1SA – 2SA – 3♥ (3+ ♥ fit) | — | 3+ ♥ | Nee | `non-forcing` | — |
| `rebid-resp-1sa-2sa-3h-3sa` | **3SA** | Antwoorder 3SA na 1SA – 2SA – 3♥ (≤2 ♥) | — | ≤2 ♥ | Nee | `non-forcing` | — |

#### `opening-1sa-12-14` — Zwakke 1SA Opening (12–14 HCP)

- **NBB-herkomst / Kader:** Acol Standaard (Zwakke 1SA 12–14 HCP)
- **Categorie:** Openingen
- **Standaard actief in basisprofiel:** Nee (optioneel inschakelbaar)
- **Exclusieve groep:** `opening-1sa-range`
- **Wederzijds conflict met:** `opening-1sa-15-17`
- **Beschrijving:** Evenwichtige zwakke 1SA-opening met 12-14 HCP (o.a. ACOL)

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `opening-1sa-12-14` | **1SA** | 1SA Opening (12-14 HCP) | 12–14 HCP | ≤4 ♠ · ≤4 ♥ | Nee | `non-forcing` | — |
| `antw-1sa-12-14-3sa-manche` | **3SA** | 3SA na zwakke 1SA (Manche, incl. 5422) | 13–15 HCP | — | Nee | `non-forcing` | — |
| `antw-1sa-12-14-2sa-invite` | **2SA** | 2SA Inviterend na zwakke 1SA | 11–12 HCP | — | Nee | `inviterend` | — |
| `antw-1sa-12-14-pas` | **Pas** | Pas na zwakke 1SA | 0–10 HCP | — | Nee | `non-forcing` | — |
| `rebid-1sa-12-14-na-2sa-accept` | **3SA** | Openaar 3SA na 2SA-invite (zwakke 1SA) | 13–14 HCP | — | Nee | `non-forcing` | — |
| `rebid-1sa-12-14-na-2sa-pas` | **Pas** | Openaar Pas op 2SA-invite (zwakke 1SA) | 12–12 HCP | — | Nee | `non-forcing` | — |
| `antw-1sa-12-14-6sa-slem` | **6SA** | 6SA Slem na zwakke 1SA | 21–22 HCP | ≤3 ♥ · ≤3 ♠ | Nee | `non-forcing` | — |

#### `opening-2sa` — 2SA Opening (20–22 HCP) & Transfers

- **NBB-herkomst / Kader:** NBB Biedermeijer Groen & Blauw (2SA 20–22 HCP)
- **Categorie:** Openingen
- **Standaard actief in basisprofiel:** Ja
- **Exclusieve groep:** Geen (vrij combineerbaar)
- **Wederzijds conflict met:** Geen
- **Beschrijving:** Evenwichtige 2SA-opening (20-22 HCP) met 3♦/3♥ Jacoby Transfers naar ♥/♠

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `opening-2sa` | **2SA** | 2SA Opening (20-22 HCP) | 20–22 HCP | — | Nee | `non-forcing` | — |
| `jacoby-2sa-3d-harten` | **3♦** | Jacoby Transfer 3♦ na 2SA (→ ♥) | 0–37 HCP | 5+ ♥ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `jacoby-2sa-3h-schoppen` | **3♥** | Jacoby Transfer 3♥ na 2SA (→ ♠) | 0–37 HCP | 5+ ♠ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rebid-opener-2sa-jacoby-3h` | **3♥** | Openaar accepteert 2SA-transfer naar 3♥ | — | — | Nee | `non-forcing` | — |
| `rebid-opener-2sa-jacoby-3s` | **3♠** | Openaar accepteert 2SA-transfer naar 3♠ | — | — | Nee | `non-forcing` | — |
| `antw-2sa-3sa-manche` | **3SA** | 3SA na 2SA (Manche) | 4–11 HCP | — | Nee | `non-forcing` | — |
| `antw-2sa-pas` | **Pas** | Pas na 2SA (zwak) | 0–3 HCP | — | Nee | `non-forcing` | — |
| `rebid-2sa-jacoby-na-3h-4h` | **4♥** | Antwoorder 4♥ na 2SA-transfer 3♥ (6+ ♥) | 4–15 HCP | 6+ ♥ | Nee | `non-forcing` | — |
| `rebid-2sa-jacoby-na-3h-3sa` | **3SA** | Antwoorder 3SA na 2SA-transfer 3♥ (5 ♥, manche) | 4–15 HCP | 5 ♥ | Nee | `non-forcing` | — |
| `rebid-2sa-jacoby-na-3h-pas` | **Pas** | Antwoorder Pas na 2SA-transfer 3♥ (zwak) | 0–3 HCP | — | Nee | `non-forcing` | — |
| `rebid-2sa-jacoby-na-3s-4s` | **4♠** | Antwoorder 4♠ na 2SA-transfer 3♠ (6+ ♠) | 4–15 HCP | 6+ ♠ | Nee | `non-forcing` | — |
| `rebid-2sa-jacoby-na-3s-3sa` | **3SA** | Antwoorder 3SA na 2SA-transfer 3♠ (5 ♠, manche) | 4–15 HCP | 5 ♠ | Nee | `non-forcing` | — |
| `rebid-2sa-jacoby-na-3s-pas` | **Pas** | Antwoorder Pas na 2SA-transfer 3♠ (zwak) | 0–3 HCP | — | Nee | `non-forcing` | — |
| `antw-2sa-6sa-slem` | **6SA** | 6SA Slem na 2SA-opening | 13–16 HCP | ≤3 ♥ · ≤3 ♠ | Nee | `non-forcing` | — |
| `antw-2sa-7sa-groot-slem` | **7SA** | 7SA Groot Slem na 2SA-opening | 17–37 HCP | ≤3 ♥ · ≤3 ♠ | Nee | `non-forcing` | — |

#### `gambling-3sa` — Gambling 3SA

- **NBB-herkomst / Kader:** NBB / Wedstrijdbridge (Gambling 3SA: dichte 7/8-kaart ♣ of ♦ zonder neven-Aas/Heer in 1e/2e hand + 4♣ pass-or-correct & 4♦ slemvraag)
- **Categorie:** Openingen
- **Standaard actief in basisprofiel:** Nee (optioneel inschakelbaar)
- **Exclusieve groep:** Geen (vrij combineerbaar)
- **Wederzijds conflict met:** Geen
- **Beschrijving:** Conventionele 3SA-opening op een dichte 7- of 8-kaart ♣ of ♦ (AHVBxxx/AHV10xxx) zonder neven-Aas of -Heer in 1e/2e hand (3e/4e hand lichter zonder neven-Aas), met 4♣ pass-or-correct en 4♦ kortheid-/controlevraag.

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `GAMBLING_3NT_OPEN_C` | **3SA** | Gambling 3SA opening (dichte 7/8-kaart ♣, 1e/2e hand) | 8–11 HCP | 7–8 ♣ · ≤3 ♠ · ≤3 ♥ · ≤3 ♦ | Ja (`[A]`) | `non-forcing` | — |
| `GAMBLING_3NT_OPEN_D` | **3SA** | Gambling 3SA opening (dichte 7/8-kaart ♦, 1e/2e hand) | 8–11 HCP | 7–8 ♦ · ≤3 ♠ · ≤3 ♥ · ≤3 ♣ | Ja (`[A]`) | `non-forcing` | — |
| `GAMBLING_3NT_OPEN_34_C` | **3SA** | Gambling 3SA opening (dichte 7/8-kaart ♣, 3e/4e hand) | 8–13 HCP | 7–8 ♣ · ≤3 ♠ · ≤3 ♥ · ≤3 ♦ | Ja (`[A]`) | `non-forcing` | — |
| `GAMBLING_3NT_OPEN_34_D` | **3SA** | Gambling 3SA opening (dichte 7/8-kaart ♦, 3e/4e hand) | 8–13 HCP | 7–8 ♦ · ≤3 ♠ · ≤3 ♥ · ≤3 ♣ | Ja (`[A]`) | `non-forcing` | — |
| `GAMBLING_3NT_4NT_QUANT` | **4SA** | 4SA op Gambling 3SA (kwantitatief / slem-inviterend met stops) | 18–40 HCP | — | Nee | `inviterend` | — |
| `GAMBLING_3NT_PASS` | **Pas** | Pas op Gambling 3SA (om 3SA te spelen met nevenstops) | 10–17 HCP | — | Nee | `non-forcing` | — |
| `GAMBLING_3NT_4D_ASK` | **4♦** | 4♦ op Gambling 3SA (kortheid- & controlevraag / sleminteresse) | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `GAMBLING_3NT_4S_NAT` | **4♠** | 4♠ op Gambling 3SA (natuurlijk, eigen 6+-kaart ♠ om te spelen) | — | 6+ ♠ | Nee | `non-forcing` | — |
| `GAMBLING_3NT_4H_NAT` | **4♥** | 4♥ op Gambling 3SA (natuurlijk, eigen 6+-kaart ♥ om te spelen) | — | 6+ ♥ | Nee | `non-forcing` | — |
| `GAMBLING_3NT_4C_POC` | **4♣** | 4♣ op Gambling 3SA (pass-or-correct naar de lage kleur van openaar) | 0–40 HCP | — | Ja (`[A]`) | `non-forcing` | — |
| `GAMBLING_3NT_PASS_4C` | **Pas** | Openaar past op 4♣ (met dichte 7/8-kaart ♣) | — | 7+ ♣ | Nee | `non-forcing` | — |
| `GAMBLING_3NT_CORRECT_4D` | **4♦** | Openaar corrigeert 4♣ naar 4♦ (met dichte 7/8-kaart ♦) | — | 7+ ♦ | Nee | `non-forcing` | — |
| `GAMBLING_3NT_PASS_AFTER_4D` | **Pas** | Antwoorder past op 4♦-correctie na 4♣ pass-or-correct | — | — | Nee | `non-forcing` | — |
| `GAMBLING_3NT_REBID_4H_SHORT` | **4♥** | Openaar biedt 4♥ na 4♦-vraag (singleton of renonce ♥) | — | ≤1 ♥ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `GAMBLING_3NT_REBID_4S_SHORT` | **4♠** | Openaar biedt 4♠ na 4♦-vraag (singleton of renonce ♠) | — | ≤1 ♠ · 2+ ♥ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `GAMBLING_3NT_REBID_5C` | **5♣** | Openaar biedt 5♣ na 4♦-vraag (7/8-kaart ♣ zonder hoge kortheid) | — | 7+ ♣ | Nee | `non-forcing` | — |
| `GAMBLING_3NT_REBID_5D` | **5♦** | Openaar biedt 5♦ na 4♦-vraag (7/8-kaart ♦ zonder hoge kortheid) | — | 7+ ♦ | Nee | `non-forcing` | — |

#### `sterke-2klaver` — Sterke 2 Klaveren Opening

- **NBB-herkomst / Kader:** NBB Biedermeijer Blauw (Sterke 2♣ 22+ HCP / 8,5+ speelslagen)
- **Categorie:** Openingen
- **Standaard actief in basisprofiel:** Ja
- **Exclusieve groep:** `sterke-2-openingen`
- **Wederzijds conflict met:** `sef-sterke-opening`, `benji-2c-2d`
- **Beschrijving:** Kunstmatige sterke opening (22+ HCP of speelsterkte)

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `opening-2c-sterk` | **2♣** | 2 Klaveren Sterk (22+ HCP of 9+ speelslagen) | — | — | Ja (`[A]`) | `manche-forcing` | — |
| `antw-2c-sterk-2d-wacht` | **2♦** | 2♦ Relais/wachtbod na Sterke 2♣ | 0–7 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `antw-2c-sterk-2sa-positief` | **2SA** | 2SA Positief antwoord na Sterke 2♣ | 8–37 HCP | — | Nee | `manche-forcing` | — |
| `antw-2c-sterk-2s-positief` | **2♠** | 2♠ Positief antwoord na Sterke 2♣ (8+ HCP, 5+ ♠) | 8–37 HCP | 5+ ♠ | Nee | `manche-forcing` | — |
| `antw-2c-sterk-2h-positief` | **2♥** | 2♥ Positief antwoord na Sterke 2♣ (8+ HCP, 5+ ♥) | 8–37 HCP | 5+ ♥ · ≤4 ♠ | Nee | `manche-forcing` | — |
| `antw-2c-sterk-3c-positief` | **3♣** | 3♣ Positief antwoord na Sterke 2♣ (8+ HCP, 5+ ♣) | 8–37 HCP | 5+ ♣ · ≤4 ♥ · ≤4 ♠ | Nee | `manche-forcing` | — |
| `antw-2c-sterk-3d-positief` | **3♦** | 3♦ Positief antwoord na Sterke 2♣ (8+ HCP, 5+ ♦) | 8–37 HCP | 5+ ♦ · ≤4 ♣ · ≤4 ♥ · ≤4 ♠ | Nee | `manche-forcing` | — |
| `antw-2c-sterk-2d-wacht-ongebal` | **2♦** | 2♦ Relais/wachtbod na Sterke 2♣ (8+ HCP onevenwichtig zonder 5-kaart) | 8–37 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rebid-2c-2d-2sa` | **2SA** | Opener 2SA na Sterke 2♣ – 2♦ (22–24 bal) | 22–24 HCP | — | Nee | `non-forcing` | — |
| `rebid-2c-2d-3sa` | **3SA** | Opener 3SA na Sterke 2♣ – 2♦ (25–27 bal) | 25–27 HCP | — | Nee | `non-forcing` | — |
| `rebid-2c-2d-2s` | **2♠** | Opener 2♠ na Sterke 2♣ – 2♦ (5+ ♠) | 16–37 HCP | 5+ ♠ | Nee | `forcing-1-ronde` | — |
| `rebid-2c-2d-2h` | **2♥** | Opener 2♥ na Sterke 2♣ – 2♦ (5+ ♥) | 16–37 HCP | 5+ ♥ · ≤4 ♠ | Nee | `forcing-1-ronde` | — |
| `rebid-2c-2d-3d` | **3♦** | Opener 3♦ na Sterke 2♣ – 2♦ (5+ ♦) | 20–37 HCP | 5+ ♦ · ≤4 ♥ · ≤4 ♠ | Nee | `forcing-1-ronde` | — |
| `rebid-2c-2d-3c` | **3♣** | Opener 3♣ na Sterke 2♣ – 2♦ (5+ ♣) | 20–37 HCP | 5+ ♣ · ≤4 ♦ · ≤4 ♥ · ≤4 ♠ | Nee | `forcing-1-ronde` | — |
| `rebid-2c-2d-2sa-3d-transfer` | **3♦** | Jacoby 3♦ na 2♣ – 2♦ – 2SA (→ ♥) | — | 5+ ♥ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rebid-2c-2d-2sa-3h-transfer` | **3♥** | Jacoby 3♥ na 2♣ – 2♦ – 2SA (→ ♠) | — | 5+ ♠ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rebid-2c-2d-2sa-3c` | **3♣** | Stayman 3♣ na 2♣ – 2♦ – 2SA | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rebid-2c-2d-2sa-3sa` | **3SA** | Antwoorder 3SA na 2♣ – 2♦ – 2SA (4–7 HCP) | 4–7 HCP | ≤4 ♥ · ≤4 ♠ | Nee | `non-forcing` | — |
| `rebid-2c-2d-2sa-pas` | **Pas** | Antwoorder Pas na 2♣ – 2♦ – 2SA (0–3 HCP) | 0–3 HCP | ≤4 ♥ · ≤4 ♠ | Nee | `non-forcing` | — |
| `rebid-2c-2d-2sa-3d-3h` | **3♥** | Opener 3♥ na 2♣ – 2♦ – 2SA – 3♦ | — | — | Nee | `non-forcing` | — |
| `rebid-2c-2d-2sa-3h-3s` | **3♠** | Opener 3♠ na 2♣ – 2♦ – 2SA – 3♥ | — | — | Nee | `non-forcing` | — |
| `rebid-2c-2d-2sa-3d-3h-4h` | **4♥** | Antwoorder 4♥ na 2♣ – 2♦ – 2SA – 3♦ – 3♥ (6+ ♥) | 2–7 HCP | 6+ ♥ | Nee | `non-forcing` | — |
| `rebid-2c-2d-2sa-3d-3h-3sa` | **3SA** | Antwoorder 3SA na 2♣ – 2♦ – 2SA – 3♦ – 3♥ (5 ♥) | 4–7 HCP | 5 ♥ | Nee | `non-forcing` | — |
| `rebid-2c-2d-2sa-3d-3h-pas` | **Pas** | Antwoorder Pas na 2♣ – 2♦ – 2SA – 3♦ – 3♥ | 0–3 HCP | — | Nee | `non-forcing` | — |
| `rebid-2c-2d-2sa-3h-3s-4s` | **4♠** | Antwoorder 4♠ na 2♣ – 2♦ – 2SA – 3♥ – 3♠ (6+ ♠) | 2–7 HCP | 6+ ♠ | Nee | `non-forcing` | — |
| `rebid-2c-2d-2sa-3h-3s-3sa` | **3SA** | Antwoorder 3SA na 2♣ – 2♦ – 2SA – 3♥ – 3♠ (5 ♠) | 4–7 HCP | 5 ♠ | Nee | `non-forcing` | — |
| `rebid-2c-2d-2sa-3h-3s-pas` | **Pas** | Antwoorder Pas na 2♣ – 2♦ – 2SA – 3♥ – 3♠ | 0–3 HCP | — | Nee | `non-forcing` | — |
| `rebid-2c-2d-2sa-3c-3h` | **3♥** | Opener 3♥ op Stayman na 2♣ – 2♦ – 2SA | — | 4+ ♥ | Nee | `forcing-1-ronde` | — |
| `rebid-2c-2d-2sa-3c-3s` | **3♠** | Opener 3♠ op Stayman na 2♣ – 2♦ – 2SA | — | 4+ ♠ · ≤3 ♥ | Nee | `forcing-1-ronde` | — |
| `rebid-2c-2d-2sa-3c-3d` | **3♦** | Opener 3♦ op Stayman na 2♣ – 2♦ – 2SA (geen 4M) | — | ≤3 ♥ · ≤3 ♠ | Nee | `forcing-1-ronde` | — |
| `rebid-2c-2d-2sa-3c-3h-4h` | **4♥** | Antwoorder 4♥ na 2♣ Stayman – 3♥ | — | 4+ ♥ | Nee | `non-forcing` | — |
| `rebid-2c-2d-2sa-3c-3s-4s` | **4♠** | Antwoorder 4♠ na 2♣ Stayman – 3♠ | — | 4+ ♠ | Nee | `non-forcing` | — |
| `rebid-2c-2d-2sa-3c-x-3sa` | **3SA** | Antwoorder 3SA na 2♣ Stayman zonder fit | — | — | Nee | `non-forcing` | — |
| `rebid-2c-2d-3sa-6sa` | **6SA** | Antwoorder 6SA na 2♣ – 2♦ – 3SA (6–7 HCP bal) | 6–7 HCP | — | Nee | `non-forcing` | — |
| `rebid-2c-2d-3sa-4sa-kwant` | **4SA** | Antwoorder 4SA kwantitatief na 2♣ – 2♦ – 3SA (5 HCP bal) | 5–5 HCP | — | Nee | `inviterend` | — |
| `rebid-2c-2d-3sa-4sa-6sa` | **6SA** | Opener 6SA na 2♣ – 2♦ – 3SA – 4SA (27 HCP of 26 HCP + 5-kaart) | — | — | Nee | `non-forcing` | — |
| `rebid-2c-2d-3sa-4sa-pas` | **Pas** | Opener Pas na 2♣ – 2♦ – 3SA – 4SA (25–26 HCP vlak minimum) | 24–26 HCP | — | Nee | `non-forcing` | — |
| `rebid-2c-2d-3sa-pas` | **Pas** | Antwoorder Pas na 2♣ – 2♦ – 3SA (0–4 HCP) | 0–4 HCP | — | Nee | `non-forcing` | — |
| `rebid-2c-2d-2s-3s` | **3♠** | Antwoorder 3♠ na 2♣ – 2♦ – 2♠ (5+ HCP, 3+ ♠) | 5–37 HCP | 3+ ♠ | Nee | `forcing-1-ronde` | — |
| `rebid-2c-2d-2s-4s` | **4♠** | Antwoorder 4♠ na 2♣ – 2♦ – 2♠ (0–4 HCP, 3+ ♠) | 0–4 HCP | 3+ ♠ | Nee | `non-forcing` | — |
| `rebid-2c-2d-2s-3c` | **3♣** | Antwoorder 3♣ na 2♣ – 2♦ – 2♠ (geen ♠-steun) | 0–7 HCP | ≤2 ♠ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rebid-2c-2d-2h-3h` | **3♥** | Antwoorder 3♥ na 2♣ – 2♦ – 2♥ (5+ HCP, 3+ ♥) | 5–37 HCP | 3+ ♥ | Nee | `forcing-1-ronde` | — |
| `rebid-2c-2d-2h-4h` | **4♥** | Antwoorder 4♥ na 2♣ – 2♦ – 2♥ (0–4 HCP, 3+ ♥) | 0–4 HCP | 3+ ♥ | Nee | `non-forcing` | — |
| `rebid-2c-2d-2h-3c` | **3♣** | Antwoorder 3♣ na 2♣ – 2♦ – 2♥ (geen ♥-steun) | 0–7 HCP | ≤2 ♥ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rebid-2c-2d-4hs-pas` | **Pas** | Opener past op zwakke fast-arrival 4♥/4♠ na 2♣ – 2♦ | 20–28 HCP | — | Nee | `non-forcing` | — |
| `rebid-2c-2d-3d-4d` | **4♦** | Antwoorder 4♦ na 2♣ – 2♦ – 3♦ (3+ ♦ en Aas) | — | 3+ ♦ | Nee | `forcing-1-ronde` | — |
| `rebid-2c-2d-3d-3s` | **3♠** | Antwoorder 3♠ na 2♣ – 2♦ – 3♦ (5+ ♠) | 4–37 HCP | 5+ ♠ | Nee | `forcing-1-ronde` | — |
| `rebid-2c-2d-3d-3h` | **3♥** | Antwoorder 3♥ na 2♣ – 2♦ – 3♦ (5+ ♥) | 4–37 HCP | 5+ ♥ | Nee | `forcing-1-ronde` | — |
| `rebid-2c-2d-3d-3s-4s` | **4♠** | Opener 4♠ na 2♣ – 2♦ – 3♦ – 3♠ (3+ ♠) | — | 3+ ♠ | Nee | `non-forcing` | — |
| `rebid-2c-2d-3d-3h-4h` | **4♥** | Opener 4♥ na 2♣ – 2♦ – 3♦ – 3♥ (3+ ♥) | — | 3+ ♥ | Nee | `non-forcing` | — |
| `rebid-2c-2d-3d-5d` | **5♦** | Antwoorder 5♦ na 2♣ – 2♦ – 3♦ (3+ ♦, 0 Azen, geen 5-kaart hoog) | — | 3+ ♦ · ≤4 ♠ · ≤4 ♥ | Nee | `non-forcing` | — |
| `rebid-2c-2d-3d-3sa` | **3SA** | Antwoorder 3SA na 2♣ – 2♦ – 3♦ (geen ♦-steun) | — | ≤2 ♦ | Nee | `non-forcing` | — |
| `rebid-2c-2sa-3s` | **3♠** | Opener 3♠ na Sterke 2♣ – 2SA (5+ ♠) | 16–37 HCP | 5+ ♠ | Nee | `manche-forcing` | — |
| `rebid-2c-2sa-3h` | **3♥** | Opener 3♥ na Sterke 2♣ – 2SA (5+ ♥) | 16–37 HCP | 5+ ♥ · ≤4 ♠ | Nee | `manche-forcing` | — |
| `rebid-2c-2sa-3s-4c-aas` | **4♣** | Antwoorder 4♣ Controle na 2♣ – 2SA – 3♠ (3+ ♠, ♣A) | — | 3+ ♠ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rebid-2c-2sa-3s-4d-aas` | **4♦** | Antwoorder 4♦ Controle na 2♣ – 2SA – 3♠ (3+ ♠, ♦A) | — | 3+ ♠ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rebid-2c-2sa-3s-4h-aas` | **4♥** | Antwoorder 4♥ Controle na 2♣ – 2SA – 3♠ (3+ ♠, ♥A) | — | 3+ ♠ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rebid-2c-2sa-3s-4s` | **4♠** | Antwoorder 4♠ Steun na 2♣ – 2SA – 3♠ (3+ ♠) | — | 3+ ♠ | Nee | `non-forcing` | — |
| `rebid-2c-2sa-3s-3sa` | **3SA** | Antwoorder 3SA na 2♣ – 2SA – 3♠ (geen ♠-steun) | — | ≤2 ♠ | Nee | `non-forcing` | — |
| `rebid-2c-2sa-3h-4c-aas` | **4♣** | Antwoorder 4♣ Controle na 2♣ – 2SA – 3♥ (3+ ♥, ♣A) | — | 3+ ♥ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rebid-2c-2sa-3h-4d-aas` | **4♦** | Antwoorder 4♦ Controle na 2♣ – 2SA – 3♥ (3+ ♥, ♦A) | — | 3+ ♥ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rebid-2c-2sa-3h-4h` | **4♥** | Antwoorder 4♥ Steun na 2♣ – 2SA – 3♥ (3+ ♥) | — | 3+ ♥ | Nee | `non-forcing` | — |
| `rebid-2c-2sa-3h-3sa` | **3SA** | Antwoorder 3SA na 2♣ – 2SA – 3♥ (geen ♥-steun) | — | ≤2 ♥ | Nee | `non-forcing` | — |
| `rebid-2c-2sa-3c` | **3♣** | Opener Stayman 3♣ na 2♣ – 2SA (4-kaart hoog) | 22–24 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rebid-2c-2sa-3sa` | **3SA** | Opener 3SA na 2♣ – 2SA (22–24 bal zonder 4M) | 22–24 HCP | ≤3 ♥ · ≤3 ♠ | Nee | `non-forcing` | — |
| `rebid-2c-2sa-3c-3h` | **3♥** | Antwoorder 3♥ op 3♣ na 2♣ – 2SA | — | 4+ ♥ | Nee | `forcing-1-ronde` | — |
| `rebid-2c-2sa-3c-3s` | **3♠** | Antwoorder 3♠ op 3♣ na 2♣ – 2SA | — | 4+ ♠ · ≤3 ♥ | Nee | `forcing-1-ronde` | — |
| `rebid-2c-2sa-3c-3d` | **3♦** | Antwoorder 3♦ op 3♣ na 2♣ – 2SA (geen 4M) | — | ≤3 ♥ · ≤3 ♠ | Nee | `forcing-1-ronde` | — |
| `rebid-2c-2sa-3c-3d-3sa` | **3SA** | Opener 3SA na 2♣ – 2SA – 3♣ – 3♦ | — | — | Nee | `non-forcing` | — |
| `rebid-2c-2sa-3sa-6sa` | **6SA** | Antwoorder 6SA na 2♣ – 2SA – (3♣ – 3♦ –) 3SA (10–13 bal) | 10–13 HCP | — | Nee | `non-forcing` | — |
| `rebid-2c-2sa-3sa-pas` | **Pas** | Antwoorder Pas na 2♣ – 2SA – (3♣ – 3♦ –) 3SA (8–9 HCP) | 8–9 HCP | — | Nee | `non-forcing` | — |
| `rebid-2c-2d-2h-pas-bust` | **Pas** | Antwoorder Pas op 2♣ – 2♦ – 2♥ (0–3 HCP bust) | 0–3 HCP | ≤1 ♥ · ≤4 ♠ · ≤4 ♦ · ≤4 ♣ | Nee | `non-forcing` | — |
| `rebid-2c-pos-steun-3s` | **3♠** | Opener 3♠ steun na 2♣ – 2♠ (3+ ♠) | — | 3+ ♠ | Nee | `manche-forcing` | — |
| `rebid-2c-pos-steun-3h` | **3♥** | Opener 3♥ steun na 2♣ – 2♥ (3+ ♥) | — | 3+ ♥ | Nee | `manche-forcing` | — |
| `rebid-2c-pos-2s-na-2h` | **2♠** | Opener 2♠ eigen kleur na 2♣ – 2♥ (5+ ♠) | — | 5+ ♠ · ≤2 ♥ | Nee | `manche-forcing` | — |
| `rebid-2c-pos-3s-na-3m` | **3♠** | Opener 3♠ eigen kleur na 2♣ – 3♣/3♦ (5+ ♠) | — | 5+ ♠ | Nee | `manche-forcing` | — |
| `rebid-2c-pos-3h-eigen` | **3♥** | Opener 3♥ eigen kleur na 2♣ – 2♠/3♣/3♦ (5+ ♥) | — | 5+ ♥ · ≤4 ♠ | Nee | `manche-forcing` | — |
| `rebid-2c-pos-3d-eigen` | **3♦** | Opener 3♦ eigen kleur na 2♣ – 2♥/2♠/3♣ (5+ ♦) | — | 5+ ♦ · ≤4 ♥ · ≤4 ♠ | Nee | `manche-forcing` | — |
| `rebid-2c-pos-3c-eigen` | **3♣** | Opener 3♣ eigen kleur na 2♣ – 2♥/2♠ (5+ ♣) | — | 5+ ♣ · ≤4 ♦ · ≤4 ♥ · ≤4 ♠ | Nee | `manche-forcing` | — |
| `rebid-2c-pos-steun-4c` | **4♣** | Opener 4♣ steun na 2♣ – 3♣ (3+ ♣) | — | 3+ ♣ · ≤4 ♦ · ≤4 ♥ · ≤4 ♠ | Nee | `manche-forcing` | — |
| `rebid-2c-pos-steun-4d` | **4♦** | Opener 4♦ steun na 2♣ – 3♦ (3+ ♦) | — | 3+ ♦ · ≤4 ♥ · ≤4 ♠ | Nee | `manche-forcing` | — |
| `rebid-2c-pos-2sa` | **2SA** | Opener 2SA na 2♣ – 2♥/2♠ (gebalanceerd / zonder 5-kaart) | — | — | Nee | `manche-forcing` | — |
| `rebid-2c-pos-3sa` | **3SA** | Opener 3SA na 2♣ – 3♣/3♦ (gebalanceerd / zonder 5-kaart) | — | ≤4 ♥ · ≤4 ♠ | Nee | `non-forcing` | — |
| `rebid-2c-pos-resp-steun-3s` | **3♠** | Antwoorder 3♠ steun na 2♣ – 2♥ – 2♠ (3+ ♠) | — | 3+ ♠ | Nee | `manche-forcing` | — |
| `rebid-2c-pos-resp-steun-4s` | **4♠** | Antwoorder 4♠ steun na 2♣ – 3♣/3♦ – 3♠ (3+ ♠) | — | 3+ ♠ | Nee | `non-forcing` | — |
| `rebid-2c-pos-resp-steun-4h` | **4♥** | Antwoorder 4♥ steun na 2♣ – 2♠/3♣/3♦ – 3♥ (3+ ♥) | — | 3+ ♥ | Nee | `non-forcing` | — |
| `rebid-2c-pos-resp-rebid-3s` | **3♠** | Antwoorder herbiedt 3♠ na 2♣ – 2♠ – nieuwe kleur (onevenwichtig / 6+ ♠) | — | 5+ ♠ | Nee | `manche-forcing` | — |
| `rebid-2c-pos-resp-rebid-3h` | **3♥** | Antwoorder herbiedt 3♥ na 2♣ – 2♥ – nieuwe kleur (onevenwichtig / 6+ ♥) | — | 5+ ♥ | Nee | `manche-forcing` | — |
| `rebid-2c-pos-resp-rebid-4c` | **4♣** | Antwoorder herbiedt 4♣ na 2♣ – 3♣ – nieuwe kleur (6+ ♣ / onevenwichtig) | — | 5+ ♣ | Nee | `manche-forcing` | — |
| `rebid-2c-pos-resp-rebid-4d` | **4♦** | Antwoorder herbiedt 4♦ na 2♣ – 3♦ – nieuwe kleur (6+ ♦ / onevenwichtig) | — | 5+ ♦ | Nee | `manche-forcing` | — |
| `rebid-2c-pos-resp-3sa` | **3SA** | Antwoorder 3SA na 2♣ – kleur – kleur (zonder fit, evenwichtig) | — | — | Nee | `non-forcing` | — |
| `rebid-2c-pos-resp-cue-4c-na-fit-3m` | **4♣** | Antwoorder 4♣ controlebod na 2♣ – 2♥/2♠ – 3♥/3♠ | 8–37 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rebid-2c-pos-resp-cue-4d-na-fit-3m` | **4♦** | Antwoorder 4♦ controlebod na 2♣ – 2♥/2♠ – 3♥/3♠ | 8–37 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rebid-2c-pos-resp-4s-na-fit-3s` | **4♠** | Antwoorder 4♠ na 2♣ – 2♠ – 3♠ | — | — | Nee | `non-forcing` | — |
| `rebid-2c-pos-resp-4h-na-fit-3h` | **4♥** | Antwoorder 4♥ na 2♣ – 2♥ – 3♥ | — | — | Nee | `non-forcing` | — |
| `rebid-2c-pos-4h-zelfstandig` | **4♥** | Opener 4♥ zelfstandige 6+ ♥ na 2♣ – positief – 3♥ – herhaalbod | — | 6+ ♥ | Nee | `forcing-1-ronde` | — |
| `rebid-2c-pos-3s-zelfstandig` | **3♠** | Opener 3♠ zelfstandige 6+ ♠ na 2♣ – 2♥ – 2♠ – 3♥ | — | 6+ ♠ | Nee | `manche-forcing` | — |
| `rebid-2c-pos-4s-zelfstandig` | **4♠** | Opener 4♠ zelfstandige 6+ ♠ na 2♣ – 3♣/3♦ – 3♠ – 4♣/4♦ | — | 6+ ♠ | Nee | `forcing-1-ronde` | — |
| `rebid-2c-pos-steun-na-herhaalbod-4s` | **4♠** | Opener 4♠ voorkeur na 2♣ – 2♠ – nieuwe kleur – 3♠ (2+ ♠) | — | 2+ ♠ | Nee | `non-forcing` | — |
| `rebid-2c-pos-steun-na-herhaalbod-4h` | **4♥** | Opener 4♥ voorkeur na 2♣ – 2♥ – nieuwe kleur – 3♥ (2+ ♥) | — | 2+ ♥ | Nee | `non-forcing` | — |
| `rebid-2c-pos-afsluiting-3sa` | **3SA** | Opener 3SA na 2♣ – positief – kleur – herhaalbod | — | — | Nee | `non-forcing` | — |
| `rebid-2c-pos-slem-cue-4s-na-4h` | **4♠** | Antwoorder 4♠ controlebod na 2♣ – … – 4♥ (10+ HCP / 28+ Zar) | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rebid-2c-pos-slem-cue-4c-na-3s` | **4♣** | Antwoorder 4♣ controlebod na 2♣ – 2♥ – 2♠ – 3♥ – 3♠ | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rebid-2c-pos-slem-cue-4d-na-3s` | **4♦** | Antwoorder 4♦ controlebod na 2♣ – 2♥ – 2♠ – 3♥ – 3♠ | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rebid-2c-pos-slem-cue-4h-na-3s` | **4♥** | Antwoorder 4♥ controlebod na 2♣ – 2♥ – 2♠ – 3♥ – 3♠ | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rebid-2c-pos-signoff-4s-na-3s` | **4♠** | Antwoorder 4♠ afsluiting na 2♣ – 2♥ – 2♠ – 3♥ – 3♠ | 0–9 HCP | — | Nee | `non-forcing` | — |
| `rebid-2c-pos-pas-na-4m` | **Pas** | Antwoorder Pas na 2♣ – … – zelfstandige 4♥/4♠ (geen slem) | — | — | Nee | `non-forcing` | — |
| `rebid-2c-2d-2h-3c-3h` | **3♥** | Opener 3♥ na 2♣ – 2♦ – 2♥ – 3♣/3♦ (6+ ♥) | — | 6+ ♥ | Nee | `forcing-1-ronde` | — |
| `rebid-2c-2d-2s-3c-3s` | **3♠** | Opener 3♠ na 2♣ – 2♦ – 2♠ – 3♣/3♦ (6+ ♠) | — | 6+ ♠ | Nee | `forcing-1-ronde` | — |
| `rebid-2c-2d-2h-3c-3h-4h` | **4♥** | Antwoorder 4♥ na 2♣ – 2♦ – 2♥ – 3♣/3♦ – 3♥ (2+ ♥) | 0–10 HCP | 2+ ♥ | Nee | `non-forcing` | — |
| `rebid-2c-2d-2s-3c-3s-4s` | **4♠** | Antwoorder 4♠ na 2♣ – 2♦ – 2♠ – 3♣/3♦ – 3♠ (2+ ♠) | 0–10 HCP | 2+ ♠ | Nee | `non-forcing` | — |
| `rebid-2c-2d-2m-3c-3m-3sa` | **3SA** | Antwoorder 3SA na 2♣ – 2♦ – 2♥/2♠ – 3♣/3♦ – 3♥/3♠ (0–1 troef) | 0–10 HCP | — | Nee | `non-forcing` | — |
| `rebid-2c-2d-2sa-3c-3d-4d-slem` | **4♦** | Antwoorder 4♦ ruitenslempoging na 2♣ – 2♦ – 2SA – 3♣ – 3♦ (6+ HCP, 5+ ♦ + kortheid) | 6–37 HCP | 5+ ♦ | Nee | `forcing-1-ronde` | — |

#### `sef-sterke-opening` — SEF Sterke 2♣ / 2♦ Openingen (Frans)

- **NBB-herkomst / Kader:** Frans SEF (2♣ Fort Indéterminé 22–23 bal / 8–8,5 slagen & 2♦ Forcing de Manche 24+)
- **Categorie:** Openingen
- **Standaard actief in basisprofiel:** Nee (optioneel inschakelbaar)
- **Exclusieve groep:** `sterke-2-openingen`
- **Wederzijds conflict met:** `sterke-2klaver`, `benji-2c-2d`
- **Beschrijving:** Franse SEF-openingen: 2♣ (alert, 1 ronde forcing) voor 22–23 HCP gebalanceerd of 20–23 HL / 8–8,5 speelslagen (2♦-relais → 2SA), en 2♦ (alert, mancheforcing) voor 24+ HCP of 9+ speelslagen (2♥-relais).

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `sef-2c-fort-indetermine` | **2♣** | SEF 2♣ Fort Indéterminé (22–23 HCP gebalanceerd / 8–8,5 speelslagen) | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `sef-2c-antw-2d-relais` | **2♦** | SEF 2♦ Relais na 2♣ (0–7 HCP, max 0 Aas & 1 Heer) | 0–7 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `sef-2c-rebid-2sa-22-23` | **2SA** | SEF Opener 2SA na 2♣ – 2♦ (22–23 HCP gebalanceerd) | 22–23 HCP | — | Nee | `non-forcing` | — |
| `sef-2d-forcing-manche` | **2♦** | SEF 2♦ Forcing de Manche (24+ HCP / 9+ speelslagen) | — | — | Ja (`[A]`) | `manche-forcing` | — |
| `sef-2d-antw-2h-relais` | **2♥** | SEF 2♥ Relais na 2♦ (0–7 HCP, max 0 Aas & 1 Heer) | 0–7 HCP | — | Ja (`[A]`) | `manche-forcing` | — |

#### `benji-2c-2d` — Benji Acol 2♣ / 2♦ (Sterke Openingen)

- **NBB-herkomst / Kader:** Engels Benjaminised Acol (2♣ sterk 19–22 bal / 8–8,5 slagen & 2♦ mancheforcing 23+ / 9+ slagen)
- **Categorie:** Openingen
- **Standaard actief in basisprofiel:** Nee (optioneel inschakelbaar)
- **Exclusieve groep:** `sterke-2-openingen`
- **Wederzijds conflict met:** `sterke-2klaver`, `sef-sterke-opening`
- **Beschrijving:** Benjaminised Acol: 2♣ (alert, 1 ronde forcing) toont 19–22 HCP gebalanceerd of 8–8,5 speelslagen (2♦-relais); 2♦ (alert, direct mancheforcing) toont 23+ HCP of 9+ speelslagen (2♥-relais).

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `benji-2c-sterk` | **2♣** | Benji 2♣ Sterk (19–22 HCP gebalanceerd / 8–8,5 speelslagen) | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `benji-2c-antw-2d-relais` | **2♦** | Benji 2♦ Relais na 2♣ (0–7 HCP) | 0–7 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `benji-2d-mancheforcing` | **2♦** | Benji 2♦ Mancheforcing (23+ HCP / 9+ speelslagen) | — | — | Ja (`[A]`) | `manche-forcing` | — |
| `benji-2d-antw-2h-relais` | **2♥** | Benji 2♥ Relais na 2♦ (0–7 HCP) | 0–7 HCP | — | Ja (`[A]`) | `manche-forcing` | — |

#### `sterke-2d-relais` — Sterke 2♦ (8/9 slagen, relay 2♥)

- **NBB-herkomst / Kader:** Modulaire Conventie (Sterke 2♦: 8–9 speelslagen ongeacht HCP, verplicht 2♥-relais, 3SA in laag / 4M in hoog)
- **Categorie:** Openingen
- **Standaard actief in basisprofiel:** Nee (optioneel inschakelbaar)
- **Exclusieve groep:** Geen (vrij combineerbaar)
- **Wederzijds conflict met:** Geen
- **Beschrijving:** Kunstmatige sterke 2♦-opening (alert) voor handen met 8–9 speelslagen ongeacht een laag aantal HCP (bijv. 13 HCP met ♠ AHVT974 / ♣ A). Antwoorder biedt verplicht 2♥-relais (alert), waarna openaar zijn kleur toont (2♠, 3♣, 3♦, 3♥): met een lage kleur op zoek naar 3SA, met een hoge kleur op zoek naar 4♥/4♠.

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `sterke-2d-opening` | **2♦** | Sterke 2♦ Opening (8–9 speelslagen, relay 2♥) | ≤ 21 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `sterke-2d-antw-2h-relais` | **2♥** | 2♥ Verplicht Relais na Sterke 2♦ | 0–37 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `sterke-2d-rebid-2s` | **2♠** | Openaar 2♠ na 2♦ – 2♥ (8–9 slagen in ♠) | — | 6+ ♠ | Nee | `inviterend` | — |
| `sterke-2d-rebid-3h` | **3♥** | Openaar 3♥ na 2♦ – 2♥ (8–9 slagen in ♥) | — | 6+ ♥ | Nee | `inviterend` | — |
| `sterke-2d-rebid-3d` | **3♦** | Openaar 3♦ na 2♦ – 2♥ (8–9 slagen in ♦) | — | 6+ ♦ | Nee | `inviterend` | — |
| `sterke-2d-rebid-3c` | **3♣** | Openaar 3♣ na 2♦ – 2♥ (8–9 slagen in ♣) | — | 6+ ♣ | Nee | `inviterend` | — |
| `sterke-2d-vervolg-na-2s-4s` | **4♠** | Antwoorder 4♠ na 2♦ – 2♥ – 2♠ (manche met steun/waarden) | — | — | Nee | `non-forcing` | — |
| `sterke-2d-vervolg-na-2s-pas` | **Pas** | Antwoorder Pas na 2♦ – 2♥ – 2♠ (uitstappen met niets) | 0–6 HCP | — | Nee | `non-forcing` | — |
| `sterke-2d-vervolg-na-3h-4h` | **4♥** | Antwoorder 4♥ na 2♦ – 2♥ – 3♥ (manche met steun/waarden) | — | — | Nee | `non-forcing` | — |
| `sterke-2d-vervolg-na-3h-pas` | **Pas** | Antwoorder Pas na 2♦ – 2♥ – 3♥ (uitstappen met niets) | 0–6 HCP | — | Nee | `non-forcing` | — |
| `sterke-2d-vervolg-na-3c-3sa` | **3SA** | Antwoorder 3SA na 2♦ – 2♥ – 3♣ (stoppers in overige kleuren) | — | — | Nee | `non-forcing` | — |
| `sterke-2d-vervolg-na-3c-3s` | **3♠** | Antwoorder 3♠ voorkeur na 2♦ – 2♥ – 3♣ (eigen 6+-kaart ♠ zonder 3SA) | 7–37 HCP | 6+ ♠ | Nee | `non-forcing` | — |
| `sterke-2d-vervolg-na-3c-3h` | **3♥** | Antwoorder 3♥ voorkeur na 2♦ – 2♥ – 3♣ (eigen 6+-kaart ♥ zonder 3SA) | 7–37 HCP | 6+ ♥ | Nee | `non-forcing` | — |
| `sterke-2d-vervolg-na-3c-5c` | **5♣** | Antwoorder 5♣ na 2♦ – 2♥ – 3♣ (sterke ♣-fit zonder 3SA-stoppers) | 10–37 HCP | 3+ ♣ | Nee | `non-forcing` | — |
| `sterke-2d-vervolg-na-3c-pas` | **Pas** | Antwoorder Pas na 2♦ – 2♥ – 3♣ (uitstappen zonder 3SA-stoppers/waarden) | 0–37 HCP | — | Nee | `non-forcing` | — |
| `sterke-2d-vervolg-na-3d-3sa` | **3SA** | Antwoorder 3SA na 2♦ – 2♥ – 3♦ (stoppers in overige kleuren) | — | — | Nee | `non-forcing` | — |
| `sterke-2d-vervolg-na-3d-3s` | **3♠** | Antwoorder 3♠ voorkeur na 2♦ – 2♥ – 3♦ (eigen 6+-kaart ♠ zonder 3SA) | 7–37 HCP | 6+ ♠ | Nee | `non-forcing` | — |
| `sterke-2d-vervolg-na-3d-3h` | **3♥** | Antwoorder 3♥ voorkeur na 2♦ – 2♥ – 3♦ (eigen 6+-kaart ♥ zonder 3SA) | 7–37 HCP | 6+ ♥ | Nee | `non-forcing` | — |
| `sterke-2d-vervolg-na-3d-5d` | **5♦** | Antwoorder 5♦ na 2♦ – 2♥ – 3♦ (sterke ♦-fit zonder 3SA-stoppers) | 10–37 HCP | 3+ ♦ | Nee | `non-forcing` | — |
| `sterke-2d-vervolg-na-3d-pas` | **Pas** | Antwoorder Pas na 2♦ – 2♥ – 3♦ (uitstappen zonder 3SA-stoppers/waarden) | 0–37 HCP | — | Nee | `non-forcing` | — |

#### `zwakke-twee` — Zwakke Twee Openingen

- **NBB-herkomst / Kader:** NBB Biedermeijer Blauw (Zwakke Twee 2♦/2♥/2♠, 6-kaart 6–10 HCP + 2SA feature)
- **Categorie:** Openingen
- **Standaard actief in basisprofiel:** Ja
- **Exclusieve groep:** `twee-openingen`
- **Wederzijds conflict met:** `zwakke-twee-5-6-ogust`, `muiderberg`, `multi-2d`
- **Beschrijving:** Zwakke openingen op 2-niveau in Ruiten, Harten of Schoppen (6-kaart, 6-10 HCP) met 2SA vraagbod

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `opening-zwakke-2s` | **2♠** | Zwakke 2♠ Opening (6-kaart, 6-10 HCP) | 6–10 HCP | 6 ♠ | Nee | `non-forcing` | — |
| `opening-zwakke-2h` | **2♥** | Zwakke 2♥ Opening (6-kaart, 6-10 HCP) | 6–10 HCP | 6 ♥ | Nee | `non-forcing` | — |
| `opening-zwakke-2d` | **2♦** | Zwakke 2♦ Opening (6-kaart, 6-10 HCP) | 6–10 HCP | 6 ♦ | Nee | `non-forcing` | — |
| `zwakke-twee-resp-2sa` | **2SA** | 2SA Forcing Vraagbod na Zwakke Twee | 15–37 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `zwakke-twee-resp-4h` | **4♥** | 4♥ Steun/Manchebod na Zwakke 2♥ | — | — | Nee | `non-forcing` | — |
| `zwakke-twee-resp-4s` | **4♠** | 4♠ Steun/Manchebod na Zwakke 2♠ | — | — | Nee | `non-forcing` | — |
| `zwakke-twee-resp-2s-nieuwe-kleur` | **2♠** | 2♠ Nieuwe Kleur na Zwakke 2♦/2♥ | 12–37 HCP | 5+ ♠ | Nee | `forcing-1-ronde` | — |
| `zwakke-twee-resp-2h-nieuwe-kleur` | **2♥** | 2♥ Nieuwe Kleur na Zwakke 2♦ | 12–37 HCP | 5+ ♥ | Nee | `forcing-1-ronde` | — |
| `zwakke-twee-resp-3h-nieuwe-kleur` | **3♥** | 3♥ Nieuwe Kleur na Zwakke 2♠ | 12–37 HCP | 5+ ♥ | Nee | `forcing-1-ronde` | — |
| `zwakke-twee-resp-3d-nieuwe-kleur` | **3♦** | 3♦ Nieuwe Kleur na Zwakke 2♥/2♠ | 12–37 HCP | 5+ ♦ | Nee | `forcing-1-ronde` | — |
| `zwakke-twee-resp-3c-nieuwe-kleur` | **3♣** | 3♣ Nieuwe Kleur na Zwakke Twee | 12–37 HCP | 5+ ♣ | Nee | `forcing-1-ronde` | — |
| `zwakke-twee-resp-3d-steun` | **3♦** | 3♦ Preëmptieve Steun na Zwakke 2♦ | 0–11 HCP | 3+ ♦ | Nee | `non-forcing` | — |
| `zwakke-twee-resp-3h-steun` | **3♥** | 3♥ Preëmptieve Steun na Zwakke 2♥ | 0–10 HCP | 3 ♥ | Nee | `non-forcing` | — |
| `zwakke-twee-resp-3s-steun` | **3♠** | 3♠ Preëmptieve Steun na Zwakke 2♠ | 0–10 HCP | 3 ♠ | Nee | `non-forcing` | — |
| `zwakke-twee-rebid-max-feature-3c` | **3♣** | 2SA Feature-antwoord: 3♣ (A/H in ♣, maximum) | 8–10 HCP | — | Ja (`[A]`) | `non-forcing` | — |
| `zwakke-twee-rebid-max-feature-3d` | **3♦** | 2SA Feature-antwoord: 3♦ (A/H in ♦, maximum) | 8–10 HCP | — | Ja (`[A]`) | `non-forcing` | — |
| `zwakke-twee-rebid-max-feature-3h` | **3♥** | 2SA Feature-antwoord: 3♥ (A/H in ♥, maximum) | 8–10 HCP | — | Ja (`[A]`) | `non-forcing` | — |
| `zwakke-twee-rebid-max-feature-3s` | **3♠** | 2SA Feature-antwoord: 3♠ (A/H in ♠, maximum) | 8–10 HCP | — | Ja (`[A]`) | `non-forcing` | — |
| `zwakke-twee-rebid-min-3d` | **3♦** | 2SA Minimum-antwoord: 3♦ (6-7 HCP) | 6–7 HCP | — | Nee | `non-forcing` | — |
| `zwakke-twee-rebid-min-3h` | **3♥** | 2SA Minimum-antwoord: 3♥ (6-7 HCP) | 6–7 HCP | — | Nee | `non-forcing` | — |
| `zwakke-twee-rebid-min-3s` | **3♠** | 2SA Minimum-antwoord: 3♠ (6-7 HCP) | 6–7 HCP | — | Nee | `non-forcing` | — |
| `zwakke-twee-rebid-max-3sa` | **3SA** | 2SA Maximum zonder zij-feature: 3SA | 8–10 HCP | — | Ja (`[A]`) | `non-forcing` | — |
| `zwakke-twee-resp-na-min-3sa` | **3SA** | Antwoorder 3SA na Zwakke 2 – 2SA – Minimum (19+ HCP) | 19–37 HCP | — | Nee | `non-forcing` | — |
| `zwakke-twee-resp-na-feature-4sa-rkcb` | **4SA** | Antwoorder 4SA RKCB na Zwakke 2♥/2♠ – 2SA – Feature (18+ HCP, 3+ troeven, ≥ 2 Azen) | 18–37 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `zwakke-twee-resp-na-feature-4h` | **4♥** | Antwoorder 4♥ na Zwakke 2♥ – 2SA – Feature (15+ HCP, 3+ ♥) | 15–37 HCP | 3+ ♥ | Nee | `non-forcing` | — |
| `zwakke-twee-resp-na-feature-4s` | **4♠** | Antwoorder 4♠ na Zwakke 2♠ – 2SA – Feature (15+ HCP, 3+ ♠) | 15–37 HCP | 3+ ♠ | Nee | `non-forcing` | — |
| `zwakke-twee-resp-na-feature-3sa` | **3SA** | Antwoorder 3SA na Zwakke 2 – 2SA – Feature (15+ HCP) | 15–37 HCP | — | Nee | `non-forcing` | — |
| `zwakke-twee-resp-na-feature-4h-fallback` | **4♥** | Antwoorder 4♥ na Zwakke 2♥ – 2SA – Feature (15+ HCP, 2+ ♥ zonder 3SA) | 15–37 HCP | 2+ ♥ | Nee | `non-forcing` | — |
| `zwakke-twee-resp-na-feature-4s-fallback` | **4♠** | Antwoorder 4♠ na Zwakke 2♠ – 2SA – Feature (15+ HCP, 2+ ♠ zonder 3SA) | 15–37 HCP | 2+ ♠ | Nee | `non-forcing` | — |
| `zwakke-twee-resp-na-min-4h` | **4♥** | Antwoorder 4♥ na Zwakke 2♥ – 2SA – 3♥ (16+ HCP, 3+ ♥, ≤ 5 verliezers) | 16–37 HCP | 3+ ♥ | Nee | `non-forcing` | — |
| `zwakke-twee-resp-na-min-4s` | **4♠** | Antwoorder 4♠ na Zwakke 2♠ – 2SA – 3♠ (16+ HCP, 3+ ♠, ≤ 5 verliezers) | 16–37 HCP | 3+ ♠ | Nee | `non-forcing` | — |
| `zwakke-twee-resp-na-min-pas` | **Pas** | Antwoorder Pas na Zwakke 2 – 2SA – Minimum (15-18 HCP) | 15–18 HCP | — | Nee | `non-forcing` | — |
| `zwakke-twee-resp-na-3sa-pas` | **Pas** | Antwoorder Pas na Zwakke 2 – 2SA – 3SA | 15–37 HCP | — | Nee | `non-forcing` | — |
| `zwakke-twee-resp-3s-comp` | **3♠** | Competitieve Steun 3♠ na Zwakke 2♠ – (3x) | 8–13 HCP | 3+ ♠ | Nee | `non-forcing` | — |
| `zwakke-twee-opener-steun-3s-na-2s` | **3♠** | Openaar 3♠ steun na Zwakke 2♦/2♥ – 2♠ (3+ ♠) | — | 3+ ♠ | Nee | `non-forcing` | — |
| `zwakke-twee-opener-rebid-3h-na-2s` | **3♥** | Openaar 3♥ herbieding na Zwakke 2♥ – 2♠ (geen ♠-fit) | — | 6+ ♥ · ≤2 ♠ | Nee | `non-forcing` | — |
| `zwakke-twee-opener-rebid-3d-na-2hs` | **3♦** | Openaar 3♦ herbieding na Zwakke 2♦ – 2♥/2♠ (geen fit) | — | 6+ ♦ | Nee | `non-forcing` | — |
| `zwakke-twee-resp-4h-na-2s-3h` | **4♥** | Antwoorder 4♥ na Zwakke 2♥ – 2♠ – 3♥ (2+ ♥, 13+ HCP) | 13–37 HCP | 2+ ♥ | Nee | `non-forcing` | — |
| `zwakke-twee-resp-4s-na-3s-steun` | **4♠** | Antwoorder 4♠ na Zwakke 2♦/2♥ – 2♠ – 3♠ (13+ HCP) | 13–37 HCP | 5+ ♠ | Nee | `non-forcing` | — |
| `zwakke-twee-resp-4s-na-x` | **4♠** | Antwoorder 4♠ na Zwakke 2♠ – (X) (15+ HCP, 3+ ♠) | 15–37 HCP | 3+ ♠ | Nee | `non-forcing` | — |
| `zwakke-twee-resp-4h-na-x` | **4♥** | Antwoorder 4♥ na Zwakke 2♥ – (X) (15+ HCP, 3+ ♥) | 15–37 HCP | 3+ ♥ | Nee | `non-forcing` | — |
| `zwakke-twee-resp-xx-sterk` | **RD** | Antwoorder Redoublet (XX) na Zwakke Twee – (X) (14+ HCP) | 14–37 HCP | — | Nee | `non-forcing` | — |
| `zwakke-twee-opener-pas-na-xx` | **Pas** | Openaar Pas na Zwakke Twee – (X) – XX | — | — | Nee | `non-forcing` | — |

#### `zwakke-twee-5-6-ogust` — Zwakke Twee 5/6 + Semiforcing 2♦ & Ogust

- **NBB-herkomst / Kader:** NBB / Acol Variant (Semiforcing 2♦ + Zwakke 5/6-kaart 2♥/2♠ met 2SA Ogust)
- **Categorie:** Openingen
- **Standaard actief in basisprofiel:** Nee (optioneel inschakelbaar)
- **Exclusieve groep:** `twee-openingen`
- **Wederzijds conflict met:** `zwakke-twee`, `muiderberg`, `multi-2d`
- **Beschrijving:** Semiforcing 2♦ (8-9 speelslagen ♥/♠), zwakke 2♥/2♠ (5/6-kaart, 5-9 HCP, Regel van 2 en 3) en 2SA Ogust

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `opening-semiforcing-2d` | **2♦** | Semiforcing 2♦ Opening (8-9 speelslagen) | 11–21 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `ogust-semi2d-resp-2h-relais` | **2♥** | 2♥ Relais na Semiforcing 2♦ (0-7 HCP) | 0–7 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `ogust-semi2d-resp-3c` | **3♣** | 3♣ Positief Antwoord na Semiforcing 2♦ (8+ HCP) | 8–37 HCP | 5+ ♣ | Nee | `manche-forcing` | — |
| `ogust-semi2d-resp-3d` | **3♦** | 3♦ Positief Antwoord na Semiforcing 2♦ (8+ HCP) | 8–37 HCP | 5+ ♦ | Nee | `manche-forcing` | — |
| `ogust-semi2d-resp-2sa` | **2SA** | 2SA Positief Antwoord na Semiforcing 2♦ (8+ HCP) | 8–37 HCP | — | Nee | `manche-forcing` | — |
| `ogust-semi2d-rebid-4s` | **4♠** | Semiforcing 2♦ Herbieding: 4♠ (9 speelslagen ♠) | — | 6+ ♠ | Nee | `non-forcing` | — |
| `ogust-semi2d-rebid-2s` | **2♠** | Semiforcing 2♦ Herbieding: 2♠ (8 speelslagen ♠) | — | 6+ ♠ | Nee | `non-forcing` | — |
| `ogust-semi2d-rebid-4h` | **4♥** | Semiforcing 2♦ Herbieding: 4♥ (9 speelslagen ♥) | — | 6+ ♥ | Nee | `non-forcing` | — |
| `ogust-semi2d-rebid-3h` | **3♥** | Semiforcing 2♦ Herbieding: 3♥ (8 speelslagen ♥) | — | 6+ ♥ | Nee | `non-forcing` | — |
| `ogust-semi2d-vervolg-pas-2s` | **Pas** | Pas na Semiforcing 2♦ - 2♥ - 2♠ (8 slagen) | 0–4 HCP | — | Nee | `non-forcing` | — |
| `ogust-semi2d-vervolg-4s-na-2s` | **4♠** | 4♠ na Semiforcing 2♦ - 2♥ - 2♠ (5-7 HCP, fit) | 5–7 HCP | 2+ ♠ | Nee | `non-forcing` | — |
| `ogust-semi2d-vervolg-4h-na-3h` | **4♥** | 4♥ na Semiforcing 2♦ - 2♥ - 3♥ (5-7 HCP, fit) | 5–7 HCP | 2+ ♥ | Nee | `non-forcing` | — |
| `ogust-zwakke-2s-nv` | **2♠** | Zwakke 2♠ (5/6-kaart, 5-9 HCP, niet kwetsbaar) | 5–9 HCP | 5–6 ♠ | Nee | `non-forcing` | — |
| `ogust-zwakke-2s-v` | **2♠** | Zwakke 2♠ (5/6-kaart, 5-9 HCP, kwetsbaar) | 5–9 HCP | 5–6 ♠ | Nee | `non-forcing` | — |
| `ogust-zwakke-2h-nv` | **2♥** | Zwakke 2♥ (5/6-kaart, 5-9 HCP, niet kwetsbaar) | 5–9 HCP | 5–6 ♥ · ≤4 ♠ | Nee | `non-forcing` | — |
| `ogust-zwakke-2h-v` | **2♥** | Zwakke 2♥ (5/6-kaart, 5-9 HCP, kwetsbaar) | 5–9 HCP | 5–6 ♥ · ≤4 ♠ | Nee | `non-forcing` | — |
| `ogust-resp-2sa` | **2SA** | 2SA Ogust Vraagbod (15+ HCP) | 15–37 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `ogust-resp-4h` | **4♥** | 4♥ Steun/Manchebod na 5/6-kaart 2♥ | — | — | Nee | `non-forcing` | — |
| `ogust-resp-4s` | **4♠** | 4♠ Steun/Manchebod na 5/6-kaart 2♠ | — | — | Nee | `non-forcing` | — |
| `ogust-resp-3h` | **3♥** | 3♥ Preëmptieve Steun na 2♥ | 0–10 HCP | 3 ♥ | Nee | `non-forcing` | — |
| `ogust-resp-3s` | **3♠** | 3♠ Preëmptieve Steun na 2♠ | 0–10 HCP | 3 ♠ | Nee | `non-forcing` | — |
| `ogust-rebid-3sa` | **3SA** | Ogust Antwoord: 3SA (solide 6-kaart AKV + 9 HCP) | 9–10 HCP | — | Ja (`[A]`) | `non-forcing` | — |
| `ogust-rebid-3c` | **3♣** | Ogust Antwoord: 3♣ (5-kaart, 5-7 HCP) | 5–7 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `ogust-rebid-3d` | **3♦** | Ogust Antwoord: 3♦ (6-kaart, 5-7 HCP) | 5–7 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `ogust-rebid-3h` | **3♥** | Ogust Antwoord: 3♥ (5-kaart, 8-9 HCP) | 8–9 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `ogust-rebid-3s` | **3♠** | Ogust Antwoord: 3♠ (6-kaart, 8-9 HCP) | 8–9 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `ogust-vervolg-na-3c-4h` | **4♥** | 2SA-vrager na Ogust 3♣: 4♥ (18+ HCP + ♥-fit) | 18–37 HCP | 3+ ♥ | Nee | `non-forcing` | — |
| `ogust-vervolg-na-3c-4s` | **4♠** | 2SA-vrager na Ogust 3♣: 4♠ (18+ HCP + ♠-fit) | 18–37 HCP | 3+ ♠ | Nee | `non-forcing` | — |
| `ogust-vervolg-na-3c-3sa` | **3SA** | 2SA-vrager na Ogust 3♣: 3SA (18+ HCP, geen 3-krt fit) | 18–37 HCP | — | Nee | `non-forcing` | — |
| `ogust-vervolg-na-3c-3h` | **3♥** | 2SA-vrager na Ogust 3♣: 3♥ Signoff (15-17 HCP) | 15–17 HCP | — | Nee | `non-forcing` | — |
| `ogust-vervolg-na-3c-3s` | **3♠** | 2SA-vrager na Ogust 3♣: 3♠ Signoff (15-17 HCP) | 15–17 HCP | — | Nee | `non-forcing` | — |
| `ogust-vervolg-na-3d-4h` | **4♥** | 2SA-vrager na Ogust 3♦: 4♥ (17+ HCP of 2+ ♥) | — | — | Nee | `non-forcing` | — |
| `ogust-vervolg-na-3d-4s` | **4♠** | 2SA-vrager na Ogust 3♦: 4♠ (17+ HCP of 2+ ♠) | — | — | Nee | `non-forcing` | — |
| `ogust-vervolg-na-3d-3h` | **3♥** | 2SA-vrager na Ogust 3♦: 3♥ Signoff (15-16 HCP, singleton/renonce) | 15–16 HCP | — | Nee | `non-forcing` | — |
| `ogust-vervolg-na-3d-3s` | **3♠** | 2SA-vrager na Ogust 3♦: 3♠ Signoff (15-16 HCP, singleton/renonce) | 15–16 HCP | — | Nee | `non-forcing` | — |
| `ogust-vervolg-na-3h-4h` | **4♥** | 2SA-vrager na Ogust 3♥: 4♥ (3+ ♥ fit) | 15–37 HCP | 3+ ♥ | Nee | `non-forcing` | — |
| `ogust-vervolg-na-3h-4s` | **4♠** | 2SA-vrager na Ogust 3♥: 4♠ (3+ ♠ fit) | 15–37 HCP | 3+ ♠ | Nee | `non-forcing` | — |
| `ogust-vervolg-na-3h-3sa` | **3SA** | 2SA-vrager na Ogust 3♥: 3SA (geen 3-krt fit) | 15–37 HCP | — | Nee | `non-forcing` | — |
| `ogust-vervolg-na-3s-4h` | **4♥** | 2SA-vrager na Ogust 3♠: 4♥ (2+ ♥ fit) | 15–37 HCP | 2+ ♥ | Nee | `non-forcing` | — |
| `ogust-vervolg-na-3s-4s` | **4♠** | 2SA-vrager na Ogust 3♠: 4♠ (2+ ♠ fit) | 15–37 HCP | 2+ ♠ | Nee | `non-forcing` | — |
| `ogust-vervolg-na-3s-3sa` | **3SA** | 2SA-vrager na Ogust 3♠: 3SA (misfit) | 15–37 HCP | — | Nee | `non-forcing` | — |
| `ogust-vervolg-na-3sa-4h` | **4♥** | 2SA-vrager na Ogust 3SA: 4♥ (3+ ♥ of onevenwichtig) | 15–37 HCP | — | Nee | `non-forcing` | — |
| `ogust-vervolg-na-3sa-4s` | **4♠** | 2SA-vrager na Ogust 3SA: 4♠ (3+ ♠ of onevenwichtig) | 15–37 HCP | — | Nee | `non-forcing` | — |
| `ogust-vervolg-na-3sa-pas` | **Pas** | 2SA-vrager na Ogust 3SA: Pas (eindcontract) | 15–37 HCP | — | Nee | `non-forcing` | — |

#### `muiderberg` — Muiderberg Conventie (2♥ / 2♠)

- **NBB-herkomst / Kader:** NBB Biedermeijer Rood 2 (Muiderberg 2♥/2♠: 5-kaart hoog + 4+ lage kleur, 6–10 HCP)
- **Categorie:** Openingen
- **Standaard actief in basisprofiel:** Nee (optioneel inschakelbaar)
- **Exclusieve groep:** `twee-openingen`
- **Wederzijds conflict met:** `zwakke-twee`, `zwakke-twee-5-6-ogust`, `multi-2d`
- **Beschrijving:** Officiële NBB-tweekleurenopening: 2♥/2♠ (Alert) toont exact 5-kaart ♥/♠ + 4+ kaart ♣/♦ (6–10 HCP, Zar ≤ 25). 2SA = forcing vraagbod (3♣ min / 3♦ max ♦ / 3♥ max ♣); 3♣ = pass-of-corrigeer; 3♥/3♠ = preëmptief.

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `muiderberg_2h` | **2♥** | Muiderberg 2♥ | 6–10 HCP | 5 ♥ · ≤4 ♠ | Ja (`[A]`) | `non-forcing` | — |
| `muiderberg_2s` | **2♠** | Muiderberg 2♠ | 6–10 HCP | 5 ♠ · ≤4 ♥ | Ja (`[A]`) | `non-forcing` | — |
| `muiderberg_resp_2sa` | **2SA** | 2SA Forcing Vraagbod (kleur & sterkte) | 15–37 HCP | — | Ja (`[A]`) | `manche-forcing` | — |
| `muiderberg_rebid_2sa_3c` | **3♣** | 3♣ Minimum (6–7 HCP, onbekende minor) | 6–7 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `muiderberg_rebid_2sa_3d` | **3♦** | 3♦ Maximum (8–10 HCP) met 4+ ♦ | 8–10 HCP | 4+ ♦ | Ja (`[A]`) | `non-forcing` | — |
| `muiderberg_rebid_2sa_3h` | **3♥** | 3♥ Maximum (8–10 HCP) met 4+ ♣ | 8–10 HCP | 4+ ♣ | Ja (`[A]`) | `non-forcing` | — |
| `muiderberg_2sa_3c_3d_vraag` | **3♦** | 3♦ Vraag naar lage kleur (na 2SA–3♣) | 15–37 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `muiderberg_resp_3h` | **3♥** | 3♥ Preëmptieve steun (0–10 HCP) | 0–10 HCP | 3+ ♥ | Nee | `non-forcing` | — |
| `muiderberg_resp_3s` | **3♠** | 3♠ Preëmptieve steun (0–10 HCP) | 0–10 HCP | 3+ ♠ | Nee | `non-forcing` | — |
| `muiderberg_resp_4h` | **4♥** | 4♥ Manchebod (om te spelen) | — | — | Nee | `non-forcing` | — |
| `muiderberg_resp_4s` | **4♠** | 4♠ Manchebod (om te spelen) | — | — | Nee | `non-forcing` | — |
| `muiderberg_resp_3c_na_2h` | **3♣** | 3♣ Pass of corrigeer (na 2♥) | 0–10 HCP | ≤2 ♥ · 3+ ♣ · 3+ ♦ | Ja (`[A]`) | `non-forcing` | — |
| `muiderberg_resp_3c_na_2s` | **3♣** | 3♣ Pass of corrigeer (na 2♠) | 0–10 HCP | ≤2 ♠ · 3+ ♣ · 3+ ♦ | Ja (`[A]`) | `non-forcing` | — |
| `muiderberg_resp_3s_na_2h` | **3♠** | 3♠ Natuurlijk (goede 6+ ♠, niet forcing) | 6–14 HCP | 6+ ♠ · ≤2 ♥ | Nee | `non-forcing` | — |
| `muiderberg_resp_3h_na_2s` | **3♥** | 3♥ Natuurlijk (goede 6+ ♥, niet forcing) | 6–14 HCP | 6+ ♥ · ≤2 ♠ | Nee | `non-forcing` | — |
| `muiderberg_resp_3d_na_2h` | **3♦** | 3♦ Natuurlijk (goede 6+ ♦ na 2♥) | 6–14 HCP | 6+ ♦ · ≤2 ♥ | Nee | `non-forcing` | — |
| `muiderberg_resp_3d_na_2s` | **3♦** | 3♦ Natuurlijk (goede 6+ ♦ na 2♠) | 6–14 HCP | 6+ ♦ · ≤2 ♠ | Nee | `non-forcing` | — |
| `muiderberg_resp_pas` | **Pas** | Pas na Muiderberg | 0–14 HCP | — | Nee | `non-forcing` | — |
| `muiderberg_rebid_3c_pas` | **Pas** | Pas op 3♣ (klaveren als lage kleur) | — | 4+ ♣ | Nee | `non-forcing` | — |
| `muiderberg_rebid_3c_3d` | **3♦** | 3♦ Correctie na 3♣ (ruiten als lage kleur) | — | 4+ ♦ | Nee | `non-forcing` | — |
| `muiderberg_2sa_3c_4h_eindbod` | **4♥** | 4♥ Eindbod na 2SA–3♣ (17+ HCP) | 17–37 HCP | 3+ ♥ | Nee | `non-forcing` | — |
| `muiderberg_2sa_3c_4s_eindbod` | **4♠** | 4♠ Eindbod na 2SA–3♣ (17+ HCP) | 17–37 HCP | 3+ ♠ | Nee | `non-forcing` | — |
| `muiderberg_2sa_3c_3h_signoff` | **3♥** | 3♥ Sign-off na 2SA–3♣ (niet forcing) | 15–16 HCP | 3+ ♥ | Nee | `non-forcing` | — |
| `muiderberg_2sa_3c_3s_signoff` | **3♠** | 3♠ Sign-off na 2SA–3♣ (niet forcing) | 15–16 HCP | 3+ ♠ | Nee | `non-forcing` | — |
| `muiderberg_2sa_3c_3d_rebid_3h` | **3♥** | 3♥ Toont ♣ (min 6–7 HCP na 3♦-vraag) | — | 4+ ♣ | Ja (`[A]`) | `non-forcing` | — |
| `muiderberg_2sa_3c_3d_rebid_3s` | **3♠** | 3♠ Toont ♦ (min 6–7 HCP na 3♦-vraag) | — | 4+ ♦ | Ja (`[A]`) | `non-forcing` | — |
| `muiderberg_2sa_3c_3d_antw_4h` | **4♥** | 4♥ Eindbod na 2SA–3♣–3♦–3x | 15–37 HCP | 3+ ♥ | Nee | `non-forcing` | — |
| `muiderberg_2sa_3c_3d_antw_4s` | **4♠** | 4♠ Eindbod na 2SA–3♣–3♦–3x | 15–37 HCP | 3+ ♠ | Nee | `non-forcing` | — |
| `muiderberg_2sa_3c_3d_antw_3sa` | **3SA** | 3SA Eindbod na 2SA–3♣–3♦–3x | 15–37 HCP | — | Nee | `non-forcing` | — |
| `muiderberg_2sa_3d_4h` | **4♥** | 4♥ Eindbod na 2SA–3♦ (max ♦) | 15–37 HCP | 3+ ♥ | Nee | `non-forcing` | — |
| `muiderberg_2sa_3d_4s` | **4♠** | 4♠ Eindbod na 2SA–3♦ (max ♦) | 15–37 HCP | 3+ ♠ | Nee | `non-forcing` | — |
| `muiderberg_2sa_3d_3sa_na_2h` | **3SA** | 3SA Eindbod na 2♥–2SA–3♦ | 15–37 HCP | ≤2 ♥ | Nee | `non-forcing` | — |
| `muiderberg_2sa_3d_3sa_na_2s` | **3SA** | 3SA Eindbod na 2♠–2SA–3♦ | 15–37 HCP | ≤2 ♠ | Nee | `non-forcing` | — |
| `muiderberg_2sa_3d_3h_signoff` | **3♥** | 3♥ Terug naar ♥ na 3♦ (niet forcing) | 15–16 HCP | 2 ♥ | Nee | `non-forcing` | — |
| `muiderberg_2sa_3d_3s_signoff` | **3♠** | 3♠ Terug naar ♠ na 3♦ (niet forcing) | 15–16 HCP | 2 ♠ | Nee | `non-forcing` | — |
| `muiderberg_2sa_3d_4d_steun` | **4♦** | 4♦ Steun naar getoonde ♦ (niet forcing) | 16–37 HCP | 4+ ♦ | Nee | `non-forcing` | — |
| `muiderberg_2sa_3d_pas` | **Pas** | Pas op 3♦ (niet forcing) | 15–15 HCP | 3+ ♦ | Nee | `non-forcing` | — |
| `muiderberg_2sa_3h_4h` | **4♥** | 4♥ Eindbod na 2SA–3♥ (max ♣) | 15–37 HCP | 3+ ♥ | Nee | `non-forcing` | — |
| `muiderberg_2sa_3h_4s` | **4♠** | 4♠ Eindbod na 2SA–3♥ (max ♣) | 15–37 HCP | 3+ ♠ | Nee | `non-forcing` | — |
| `muiderberg_2sa_3h_3sa_na_2h` | **3SA** | 3SA Eindbod na 2♥–2SA–3♥ | 15–37 HCP | ≤2 ♥ | Nee | `non-forcing` | — |
| `muiderberg_2sa_3h_3sa_na_2s` | **3SA** | 3SA Eindbod na 2♠–2SA–3♥ | 15–37 HCP | ≤2 ♠ | Nee | `non-forcing` | — |
| `muiderberg_2sa_3h_3s_signoff` | **3♠** | 3♠ Terug naar ♠ na 3♥ (niet forcing) | 15–16 HCP | 2 ♠ | Nee | `non-forcing` | — |
| `muiderberg_2sa_3h_4c_steun` | **4♣** | 4♣ Steun naar getoonde ♣ (niet forcing) | 15–37 HCP | 4+ ♣ | Nee | `non-forcing` | — |

#### `multi-2d` — Multi 2♦

- **NBB-herkomst / Kader:** NBB Biedermeijer Rood 2 (Multi 2♦ met instelbare sub-opties)
- **Categorie:** Openingen
- **Standaard actief in basisprofiel:** Nee (optioneel inschakelbaar)
- **Exclusieve groep:** `twee-openingen`
- **Wederzijds conflict met:** `zwakke-twee`, `zwakke-twee-5-6-ogust`, `muiderberg`
- **Beschrijving:** Multi 2♦-opening (NBB Biedermeijer Rood): standaard zwakke twee in ♥ of ♠ (6-kaart, 6–10 HCP). Optioneel uit te breiden met sterke SA (23–24 HCP) en/of semiforcing in een lage kleur (♣/♦). Sluit natuurlijke zwakke 2♦/2♥/2♠ en Muiderberg uit.
- **Instelbare sub-opties:**
  - `alleenZwakkeTweeHoog` (*Alleen zwakke twee hoog (hoofdvariant)*): keuzes `[ja, nee]`, standaard = `"ja"`
  - `inclusiefSterkeSA` (*Sterke SA-variant (23–24 HCP balanced) meenemen in 2♦*): keuzes `[nee, ja]`, standaard = `"nee"`
  - `inclusiefSemiforcingLaag` (*Semiforcing in een lage kleur (♣ of ♦) meenemen in 2♦*): keuzes `[nee, ja]`, standaard = `"nee"`
  - `relais2saSchema` (*2SA F-relay schema*): keuzes `[standaard, omgedraaid]`, standaard = `"standaard"`
  - `vierKlaverRuitenAntwoord` (*4♣/4♦-antwoorden*): keuzes `[converteerbaar, direct-eindbod]`, standaard = `"converteerbaar"`

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `multi2d-opening-sterke-sa` | **2♦** | Multi 2♦ Opening (Sterke SA 23–24 HCP) | 23–24 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | `inclusiefSterkeSA=ja` |
| `multi2d-opening-semiforcing-d` | **2♦** | Multi 2♦ Opening (Semiforcing ♦) | 11–21 HCP | 6+ ♦ · ≤4 ♥ · ≤4 ♠ | Ja (`[A]`) | `forcing-1-ronde` | `inclusiefSemiforcingLaag=ja` |
| `multi2d-opening-semiforcing-c` | **2♦** | Multi 2♦ Opening (Semiforcing ♣) | 11–21 HCP | 6+ ♣ · ≤4 ♥ · ≤4 ♠ | Ja (`[A]`) | `forcing-1-ronde` | `inclusiefSemiforcingLaag=ja` |
| `multi2d-opening-zwakke-2s` | **2♦** | Multi 2♦ Opening (Zwakke 6-kaart ♠, 6–10 HCP) | 6–10 HCP | 6 ♠ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `multi2d-opening-zwakke-2h` | **2♦** | Multi 2♦ Opening (Zwakke 6-kaart ♥, 6–10 HCP) | 6–10 HCP | 6 ♥ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `multi2d-resp-3c` | **3♣** | 3♣ Natuurlijk Forcing na Multi 2♦ | 12–18 HCP | 6+ ♣ · ≤2 ♥ · ≤2 ♠ | Nee | `forcing-1-ronde` | — |
| `multi2d-resp-3d` | **3♦** | 3♦ Natuurlijk Forcing na Multi 2♦ | 12–18 HCP | 6+ ♦ · ≤2 ♥ · ≤2 ♠ | Nee | `forcing-1-ronde` | — |
| `multi2d-resp-3sa` | **3SA** | 3SA Om te Spelen na Multi 2♦ | 16–19 HCP | ≤2 ♥ · ≤2 ♠ | Nee | `non-forcing` | — |
| `multi2d-resp-2sa-relais` | **2SA** | 2SA F-Relais na Multi 2♦ | 14–37 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `multi2d-resp-4c-converteerbaar` | **4♣** | 4♣ Converteerbaar Manchebod na Multi 2♦ | 10–13 HCP | 4+ ♥ · 4+ ♠ | Ja (`[A]`) | `forcing-1-ronde` | `vierKlaverRuitenAntwoord=converteerbaar` |
| `multi2d-resp-4h-direct` | **4♥** | 4♥ Direct Eindbod na Multi 2♦ | 10–13 HCP | — | Nee | `non-forcing` | `vierKlaverRuitenAntwoord=direct-eindbod` |
| `multi2d-resp-4s-direct` | **4♠** | 4♠ Direct Eindbod na Multi 2♦ | 10–13 HCP | 6+ ♠ | Nee | `non-forcing` | `vierKlaverRuitenAntwoord=direct-eindbod` |
| `multi2d-resp-3s-converteerbaar` | **3♠** | 3♠ Converteerbaar Preëmptief na Multi 2♦ | 7–10 HCP | 4+ ♥ · 4+ ♠ | Ja (`[A]`) | `non-forcing` | — |
| `multi2d-resp-3h-converteerbaar` | **3♥** | 3♥ Converteerbaar Preëmptief na Multi 2♦ | 0–10 HCP | — | Ja (`[A]`) | `non-forcing` | — |
| `multi2d-resp-2s-pass-or-correct` | **2♠** | 2♠ Pass-or-Correct / Invite op ♥ na Multi 2♦ | 10–13 HCP | 3+ ♥ | Ja (`[A]`) | `non-forcing` | — |
| `multi2d-resp-2h-pass-or-correct` | **2♥** | 2♥ Pass-or-Correct Relais na Multi 2♦ | 0–13 HCP | — | Ja (`[A]`) | `non-forcing` | — |
| `multi2d-rebid-na-2h-2sa` | **2SA** | 2SA Herbieding na Multi 2♦ – 2♥ (23–24 SA) | 23–24 HCP | — | Nee | `non-forcing` | `inclusiefSterkeSA=ja` |
| `multi2d-rebid-na-2h-3d` | **3♦** | 3♦ Herbieding na Multi 2♦ – 2♥ (Semiforcing ♦) | 11–21 HCP | 6+ ♦ | Nee | `non-forcing` | `inclusiefSemiforcingLaag=ja` |
| `multi2d-rebid-na-2h-3c` | **3♣** | 3♣ Herbieding na Multi 2♦ – 2♥ (Semiforcing ♣) | 11–21 HCP | 6+ ♣ | Nee | `non-forcing` | `inclusiefSemiforcingLaag=ja` |
| `multi2d-rebid-na-2h-pas` | **Pas** | Pas op 2♥ met Zwakke 2♥ (Multi 2♦) | 6–10 HCP | 6 ♥ | Nee | `non-forcing` | — |
| `multi2d-rebid-na-2h-2s` | **2♠** | 2♠ Correctie na Multi 2♦ – 2♥ (Zwakke 2♠) | 6–10 HCP | 6 ♠ | Nee | `non-forcing` | — |
| `multi2d-rebid-na-2s-2sa` | **2SA** | 2SA Herbieding na Multi 2♦ – 2♠ (23–24 SA) | 23–24 HCP | — | Nee | `non-forcing` | `inclusiefSterkeSA=ja` |
| `multi2d-rebid-na-2s-3d` | **3♦** | 3♦ Herbieding na Multi 2♦ – 2♠ (Semiforcing ♦) | 11–21 HCP | 6+ ♦ | Nee | `non-forcing` | `inclusiefSemiforcingLaag=ja` |
| `multi2d-rebid-na-2s-3c` | **3♣** | 3♣ Herbieding na Multi 2♦ – 2♠ (Semiforcing ♣) | 11–21 HCP | 6+ ♣ | Nee | `non-forcing` | `inclusiefSemiforcingLaag=ja` |
| `multi2d-rebid-na-2s-4h` | **4♥** | 4♥ Acceptatie na Multi 2♦ – 2♠ (Max ♥) | 8–10 HCP | 6 ♥ | Nee | `non-forcing` | — |
| `multi2d-rebid-na-2s-3h` | **3♥** | 3♥ Correctie na Multi 2♦ – 2♠ (Min ♥) | 6–7 HCP | 6 ♥ | Nee | `non-forcing` | — |
| `multi2d-rebid-na-2s-pas` | **Pas** | Pas op 2♠ met Zwakke 2♠ (Multi 2♦) | 6–10 HCP | 6 ♠ | Nee | `non-forcing` | — |
| `multi2d-rebid-na-2sa-3sa` | **3SA** | 3SA na Multi 2♦ – 2SA (23–24 SA) | 23–24 HCP | — | Ja (`[A]`) | `non-forcing` | `inclusiefSterkeSA=ja` |
| `multi2d-rebid-na-2sa-4d` | **4♦** | 4♦ na Multi 2♦ – 2SA (Semiforcing ♦) | 11–21 HCP | 6+ ♦ | Ja (`[A]`) | `non-forcing` | `inclusiefSemiforcingLaag=ja` |
| `multi2d-rebid-na-2sa-4c` | **4♣** | 4♣ na Multi 2♦ – 2SA (Semiforcing ♣) | 11–21 HCP | 6+ ♣ | Ja (`[A]`) | `non-forcing` | `inclusiefSemiforcingLaag=ja` |
| `multi2d-rebid-na-2sa-standaard-3d` | **3♦** | 3♦ Antwoord op 2SA (Standaard: Max ♠) | 8–10 HCP | 6 ♠ | Ja (`[A]`) | `forcing-1-ronde` | `relais2saSchema=standaard` |
| `multi2d-rebid-na-2sa-standaard-3c` | **3♣** | 3♣ Antwoord op 2SA (Standaard: Max ♥) | 8–10 HCP | 6 ♥ | Ja (`[A]`) | `forcing-1-ronde` | `relais2saSchema=standaard` |
| `multi2d-rebid-na-2sa-standaard-3s` | **3♠** | 3♠ Antwoord op 2SA (Standaard: Min ♠) | 6–7 HCP | 6 ♠ | Ja (`[A]`) | `non-forcing` | `relais2saSchema=standaard` |
| `multi2d-rebid-na-2sa-standaard-3h` | **3♥** | 3♥ Antwoord op 2SA (Standaard: Min ♥) | 6–7 HCP | 6 ♥ | Ja (`[A]`) | `non-forcing` | `relais2saSchema=standaard` |
| `multi2d-rebid-na-2sa-omgedraaid-3s` | **3♠** | 3♠ Antwoord op 2SA (Omgedraaid: Max ♠) | 8–10 HCP | 6 ♠ | Ja (`[A]`) | `non-forcing` | `relais2saSchema=omgedraaid` |
| `multi2d-rebid-na-2sa-omgedraaid-3h` | **3♥** | 3♥ Antwoord op 2SA (Omgedraaid: Max ♥) | 8–10 HCP | 6 ♥ | Ja (`[A]`) | `non-forcing` | `relais2saSchema=omgedraaid` |
| `multi2d-rebid-na-2sa-omgedraaid-3d` | **3♦** | 3♦ Antwoord op 2SA (Omgedraaid: Min ♠) | 6–7 HCP | 6 ♠ | Ja (`[A]`) | `forcing-1-ronde` | `relais2saSchema=omgedraaid` |
| `multi2d-rebid-na-2sa-omgedraaid-3c` | **3♣** | 3♣ Antwoord op 2SA (Omgedraaid: Min ♥) | 6–7 HCP | 6 ♥ | Ja (`[A]`) | `forcing-1-ronde` | `relais2saSchema=omgedraaid` |
| `multi2d-rebid-na-3h-3s` | **3♠** | 3♠ Correctie na Multi 2♦ – 3♥ | 6–10 HCP | 6 ♠ | Nee | `non-forcing` | — |
| `multi2d-rebid-na-3h-pas` | **Pas** | Pas op converteerbaar 3♥ met 6-kaart ♥ | 6–10 HCP | 6 ♥ | Nee | `non-forcing` | — |
| `multi2d-rebid-na-3s-4h` | **4♥** | 4♥ Correctie na Multi 2♦ – 3♠ | 6–10 HCP | 6 ♥ | Nee | `non-forcing` | — |
| `multi2d-rebid-na-3s-pas` | **Pas** | Pas op converteerbaar 3♠ met 6-kaart ♠ | 6–10 HCP | 6 ♠ | Nee | `non-forcing` | — |
| `multi2d-rebid-na-4cd-4s` | **4♠** | 4♠ Correctie na Multi 2♦ – 4♣/4♦ | 6–10 HCP | 6 ♠ | Nee | `non-forcing` | `vierKlaverRuitenAntwoord=converteerbaar` |
| `multi2d-rebid-na-4cd-4h` | **4♥** | 4♥ Correctie na Multi 2♦ – 4♣/4♦ | 6–10 HCP | 6 ♥ | Nee | `non-forcing` | `vierKlaverRuitenAntwoord=converteerbaar` |
| `multi2d-rebid-na-3cd-3sa` | **3SA** | 3SA na Multi 2♦ – 3♣/3♦ (23–24 SA) | 23–24 HCP | — | Nee | `non-forcing` | `inclusiefSterkeSA=ja` |
| `multi2d-rebid-na-3cd-3s` | **3♠** | 3♠ Herbieding na Multi 2♦ – 3♣/3♦ | 6–10 HCP | 6 ♠ | Nee | `non-forcing` | — |
| `multi2d-rebid-na-3cd-3h` | **3♥** | 3♥ Herbieding na Multi 2♦ – 3♣/3♦ | 6–10 HCP | 6 ♥ | Nee | `non-forcing` | — |
| `multi2d-vervolg-standaard-3c-4h` | **4♥** | 4♥ na Multi 2♦ – 2SA – 3♣ (Standaard Max ♥) | 14–37 HCP | 3+ ♥ | Nee | `non-forcing` | `relais2saSchema=standaard` |
| `multi2d-vervolg-standaard-3d-4s` | **4♠** | 4♠ na Multi 2♦ – 2SA – 3♦ (Standaard Max ♠) | 14–37 HCP | 3+ ♠ | Nee | `non-forcing` | `relais2saSchema=standaard` |
| `multi2d-vervolg-omgedraaid-3h-4h` | **4♥** | 4♥ na Multi 2♦ – 2SA – 3♥ (Omgedraaid Max ♥) | 14–37 HCP | 3+ ♥ | Nee | `non-forcing` | `relais2saSchema=omgedraaid` |
| `multi2d-vervolg-omgedraaid-3s-4s` | **4♠** | 4♠ na Multi 2♦ – 2SA – 3♠ (Omgedraaid Max ♠) | 14–37 HCP | 3+ ♠ | Nee | `non-forcing` | `relais2saSchema=omgedraaid` |
| `multi2d-vervolg-na-2sa-3sa` | **3SA** | 3SA Afronding na Multi 2♦ – 2SA – 3x | 16–37 HCP | — | Nee | `non-forcing` | — |

#### `preempts-normaal` — Normale Preëmpts (3- en 4-openingen)

- **NBB-herkomst / Kader:** NBB Biedermeijer Groen & Blauw (Standaard 3- en 4-niveau preëmpts)
- **Categorie:** Openingen
- **Standaard actief in basisprofiel:** Ja
- **Exclusieve groep:** `preempts`
- **Wederzijds conflict met:** `preempts-agressief`
- **Beschrijving:** Klassieke speropeningen op 3-niveau (7+ kaart, 6-10 HCP) en 4-niveau (8+ kaart, 6-10 HCP) inclusief steun, 3SA en nieuwe kleur

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `preempt-4s-schoppen` | **4♠** | 4♠ Speropening (8+ ♠, 6–11 HCP) | 6–11 HCP | 8+ ♠ | Nee | `non-forcing` | — |
| `preempt-4h-harten` | **4♥** | 4♥ Speropening (8+ ♥, 6–11 HCP) | 6–11 HCP | 8+ ♥ | Nee | `non-forcing` | — |
| `preempt-4d-ruiten` | **4♦** | 4♦ Speropening (8+ ♦, 6-10 HCP) | 6–10 HCP | 8+ ♦ | Nee | `non-forcing` | — |
| `preempt-4c-klaveren` | **4♣** | 4♣ Speropening (8+ ♣, 6-10 HCP) | 6–10 HCP | 8+ ♣ | Nee | `non-forcing` | — |
| `preempt-3s-schoppen` | **3♠** | 3♠ Speropening (7+ ♠, 6-10 HCP) | 6–10 HCP | 7+ ♠ | Nee | `non-forcing` | — |
| `preempt-3h-harten` | **3♥** | 3♥ Speropening (7+ ♥, 6-10 HCP) | 6–10 HCP | 7+ ♥ | Nee | `non-forcing` | — |
| `preempt-3d-ruiten` | **3♦** | 3♦ Speropening (7+ ♦, 6-10 HCP) | 6–10 HCP | 7+ ♦ | Nee | `non-forcing` | — |
| `preempt-3c-klaveren` | **3♣** | 3♣ Speropening (7+ ♣, 6-10 HCP) | 6–10 HCP | 7+ ♣ | Nee | `non-forcing` | — |
| `preempt-normaal-resp-4sa-na-3` | **4SA** | 4SA Slemvraag na 3-opening | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `preempt-normaal-resp-4sa-na-4` | **4SA** | 4SA Slemvraag na 4-opening | 20–37 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `preempt-normaal-resp-3sa-na-3c` | **3SA** | 3SA Manchebod na 3♣ | 15–19 HCP | — | Nee | `non-forcing` | — |
| `preempt-normaal-resp-3sa-na-3d` | **3SA** | 3SA Manchebod na 3♦ | 15–19 HCP | — | Nee | `non-forcing` | — |
| `preempt-normaal-resp-3sa-na-3h` | **3SA** | 3SA Manchebod na 3♥ | 16–19 HCP | ≤2 ♥ | Nee | `non-forcing` | — |
| `preempt-normaal-resp-3sa-na-3s` | **3SA** | 3SA Manchebod na 3♠ | 16–19 HCP | ≤2 ♠ | Nee | `non-forcing` | — |
| `preempt-normaal-resp-4h-steun` | **4♥** | 4♥ Steun/Manchebod na 3♥ | — | — | Nee | `non-forcing` | — |
| `preempt-normaal-resp-4s-steun` | **4♠** | 4♠ Steun/Manchebod na 3♠ | — | — | Nee | `non-forcing` | — |
| `preempt-normaal-resp-5c-steun` | **5♣** | 5♣ Manchebod na 3♣ | 14–37 HCP | 3+ ♣ | Nee | `non-forcing` | — |
| `preempt-normaal-resp-5d-steun` | **5♦** | 5♦ Manchebod na 3♦ | 14–37 HCP | 3+ ♦ | Nee | `non-forcing` | — |
| `preempt-resp-5m-fit-kortheid` | **5♦** | 5♣/5♦ Manchebod na 3♣/3♦ met Fit & Kortheid (9–13 HCP) | 9–13 HCP | 3+ ♦ | Nee | `non-forcing` | — |
| `preempt-resp-5c-fit-kortheid` | **5♣** | 5♣ Manchebod na 3♣ met Fit & Kortheid (9–13 HCP) | 9–13 HCP | 3+ ♣ | Nee | `non-forcing` | — |
| `preempt-normaal-resp-4c-blok` | **4♣** | 4♣ Preëmptieve Steun na 3♣ | 0–12 HCP | 4+ ♣ | Nee | `non-forcing` | — |
| `preempt-normaal-resp-4d-blok` | **4♦** | 4♦ Preëmptieve Steun na 3♦ | 0–12 HCP | 4+ ♦ | Nee | `non-forcing` | — |
| `preempt-normaal-resp-5c-na-4c` | **5♣** | 5♣ Manchebod na 4♣ | 14–37 HCP | 2+ ♣ | Nee | `non-forcing` | — |
| `preempt-normaal-resp-5d-na-4d` | **5♦** | 5♦ Manchebod na 4♦ | 14–37 HCP | 2+ ♦ | Nee | `non-forcing` | — |
| `preempt-normaal-resp-3s-nieuw` | **3♠** | 3♠ Nieuwe Kleur na 3♣/3♦/3♥ | 15–37 HCP | 5+ ♠ | Nee | `forcing-1-ronde` | — |
| `preempt-normaal-resp-3h-nieuw` | **3♥** | 3♥ Nieuwe Kleur na 3♣/3♦ | 15–37 HCP | 5+ ♥ | Nee | `forcing-1-ronde` | — |
| `preempt-normaal-resp-3d-nieuw` | **3♦** | 3♦ Nieuwe Kleur na 3♣ | 15–37 HCP | 5+ ♦ | Nee | `forcing-1-ronde` | — |
| `preempt-normaal-resp-4h-nieuw` | **4♥** | 4♥ Nieuwe Kleur na 3♠ | 15–37 HCP | 6+ ♥ | Nee | `forcing-1-ronde` | — |
| `preempt-normaal-resp-4d-nieuw` | **4♦** | 4♦ Nieuwe Kleur na 3♥/3♠ | 15–37 HCP | 6+ ♦ | Nee | `forcing-1-ronde` | — |
| `preempt-normaal-resp-4c-nieuw` | **4♣** | 4♣ Nieuwe Kleur na 3♦/3♥/3♠ | 15–37 HCP | 6+ ♣ | Nee | `forcing-1-ronde` | — |
| `preempt-normaal-resp-pas` | **Pas** | Pas na 3-/4-Preëmpt | — | — | Nee | `non-forcing` | — |

#### `preempts-agressief` — Agressieve Preëmpts (Regel van 2 & 3)

- **NBB-herkomst / Kader:** Moderne Wedstrijdvariant (Agressieve 3-niveau preëmpts 5–9 HCP)
- **Categorie:** Openingen
- **Standaard actief in basisprofiel:** Nee (optioneel inschakelbaar)
- **Exclusieve groep:** `preempts`
- **Wederzijds conflict met:** `preempts-normaal`
- **Beschrijving:** Kwetsbaarheidsafhankelijke preëmpts: niet-kwetsbaar vanaf 6-kaart (5-9 HCP, max 6 verliezers), kwetsbaar degelijke 7+ kaart (max 5 verliezers) en +2 HCP zwaardere partner-manchedrempel

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `preempt-agressief-4s-nv` | **4♠** | Agressieve 4♠ Opening (NV: 7/8-kaart ♠, 5-10 HCP) | 5–10 HCP | — | Nee | `non-forcing` | — |
| `preempt-agressief-4h-nv` | **4♥** | Agressieve 4♥ Opening (NV: 7/8-kaart ♥, 5-10 HCP) | 5–10 HCP | — | Nee | `non-forcing` | — |
| `preempt-agressief-4d-nv` | **4♦** | Agressieve 4♦ Opening (NV: 7/8-kaart ♦, 5-10 HCP) | 5–10 HCP | — | Nee | `non-forcing` | — |
| `preempt-agressief-4c-nv` | **4♣** | Agressieve 4♣ Opening (NV: 7/8-kaart ♣, 5-10 HCP) | 5–10 HCP | — | Nee | `non-forcing` | — |
| `preempt-agressief-4s-v` | **4♠** | Agressieve 4♠ Opening (V: 8+ ♠, 6-10 HCP) | 6–10 HCP | 8+ ♠ | Nee | `non-forcing` | — |
| `preempt-agressief-4h-v` | **4♥** | Agressieve 4♥ Opening (V: 8+ ♥, 6-10 HCP) | 6–10 HCP | 8+ ♥ | Nee | `non-forcing` | — |
| `preempt-agressief-4d-v` | **4♦** | Agressieve 4♦ Opening (V: 8+ ♦, 6-10 HCP) | 6–10 HCP | 8+ ♦ | Nee | `non-forcing` | — |
| `preempt-agressief-4c-v` | **4♣** | Agressieve 4♣ Opening (V: 8+ ♣, 6-10 HCP) | 6–10 HCP | 8+ ♣ | Nee | `non-forcing` | — |
| `preempt-agressief-3s-nv` | **3♠** | Agressieve 3♠ Opening (NV: 6/7-kaart, 5-9 HCP) | 5–9 HCP | 6–7 ♠ | Nee | `non-forcing` | — |
| `preempt-agressief-3h-nv` | **3♥** | Agressieve 3♥ Opening (NV: 6/7-kaart, 5-9 HCP) | 5–9 HCP | 6–7 ♥ | Nee | `non-forcing` | — |
| `preempt-agressief-3d-nv` | **3♦** | Agressieve 3♦ Opening (NV: 6/7-kaart, 5-9 HCP) | 5–9 HCP | 6–7 ♦ | Nee | `non-forcing` | — |
| `preempt-agressief-3c-nv` | **3♣** | Agressieve 3♣ Opening (NV: 6/7-kaart, 5-9 HCP) | 5–9 HCP | 6–7 ♣ | Nee | `non-forcing` | — |
| `preempt-agressief-3s-v` | **3♠** | Agressieve 3♠ Opening (V: 7+ ♠, 6-10 HCP) | 6–10 HCP | 7+ ♠ | Nee | `non-forcing` | — |
| `preempt-agressief-3h-v` | **3♥** | Agressieve 3♥ Opening (V: 7+ ♥, 6-10 HCP) | 6–10 HCP | 7+ ♥ | Nee | `non-forcing` | — |
| `preempt-agressief-3d-v` | **3♦** | Agressieve 3♦ Opening (V: 7+ ♦, 6-10 HCP) | 6–10 HCP | 7+ ♦ | Nee | `non-forcing` | — |
| `preempt-agressief-3c-v` | **3♣** | Agressieve 3♣ Opening (V: 7+ ♣, 6-10 HCP) | 6–10 HCP | 7+ ♣ | Nee | `non-forcing` | — |
| `preempt-agressief-resp-4sa-nv` | **4SA** | 4SA Slemvraag na NV 3-opening (20+ HCP) | 20–37 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `preempt-agressief-resp-4sa-v` | **4SA** | 4SA Slemvraag na V 3-opening (18+ HCP) | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `preempt-agressief-resp-3sa-na-3c-nv` | **3SA** | 3SA Manchebod na NV 3♣ (17-21 HCP) | 17–21 HCP | — | Nee | `non-forcing` | — |
| `preempt-agressief-resp-3sa-na-3c-v` | **3SA** | 3SA Manchebod na V 3♣ (15-19 HCP) | 15–19 HCP | — | Nee | `non-forcing` | — |
| `preempt-agressief-resp-3sa-na-3d-nv` | **3SA** | 3SA Manchebod na NV 3♦ (17-21 HCP) | 17–21 HCP | — | Nee | `non-forcing` | — |
| `preempt-agressief-resp-3sa-na-3d-v` | **3SA** | 3SA Manchebod na V 3♦ (15-19 HCP) | 15–19 HCP | — | Nee | `non-forcing` | — |
| `preempt-agressief-resp-3sa-na-3h-nv` | **3SA** | 3SA Manchebod na NV 3♥ (18-21 HCP) | 18–21 HCP | ≤2 ♥ | Nee | `non-forcing` | — |
| `preempt-agressief-resp-3sa-na-3h-v` | **3SA** | 3SA Manchebod na V 3♥ (16-19 HCP) | 16–19 HCP | ≤2 ♥ | Nee | `non-forcing` | — |
| `preempt-agressief-resp-3sa-na-3s-nv` | **3SA** | 3SA Manchebod na NV 3♠ (18-21 HCP) | 18–21 HCP | ≤2 ♠ | Nee | `non-forcing` | — |
| `preempt-agressief-resp-3sa-na-3s-v` | **3SA** | 3SA Manchebod na V 3♠ (16-19 HCP) | 16–19 HCP | ≤2 ♠ | Nee | `non-forcing` | — |
| `preempt-agressief-resp-4h-nv` | **4♥** | 4♥ Manche/Blokkade na NV 3♥ (16+ HCP bij 3-krt) | — | — | Nee | `non-forcing` | — |
| `preempt-agressief-resp-4h-v` | **4♥** | 4♥ Manche/Blokkade na V 3♥ (14+ HCP bij 3-krt) | — | — | Nee | `non-forcing` | — |
| `preempt-agressief-resp-4s-nv` | **4♠** | 4♠ Manche/Blokkade na NV 3♠ (16+ HCP bij 3-krt) | — | — | Nee | `non-forcing` | — |
| `preempt-agressief-resp-4s-v` | **4♠** | 4♠ Manche/Blokkade na V 3♠ (14+ HCP bij 3-krt) | — | — | Nee | `non-forcing` | — |
| `preempt-agressief-resp-5c-nv` | **5♣** | 5♣ Manchebod na NV 3♣ (16+ HCP) | 16–37 HCP | 3+ ♣ | Nee | `non-forcing` | — |
| `preempt-agressief-resp-5c-v` | **5♣** | 5♣ Manchebod na V 3♣ (14+ HCP) | 14–37 HCP | 3+ ♣ | Nee | `non-forcing` | — |
| `preempt-agressief-resp-5d-nv` | **5♦** | 5♦ Manchebod na NV 3♦ (16+ HCP) | 16–37 HCP | 3+ ♦ | Nee | `non-forcing` | — |
| `preempt-agressief-resp-5d-v` | **5♦** | 5♦ Manchebod na V 3♦ (14+ HCP) | 14–37 HCP | 3+ ♦ | Nee | `non-forcing` | — |
| `preempt-agressief-resp-4c-blok` | **4♣** | 4♣ Preëmptieve Steun na 3♣ | 0–12 HCP | 4+ ♣ | Nee | `non-forcing` | — |
| `preempt-agressief-resp-4d-blok` | **4♦** | 4♦ Preëmptieve Steun na 3♦ | 0–12 HCP | 4+ ♦ | Nee | `non-forcing` | — |
| `preempt-agressief-resp-3s-nieuw-nv` | **3♠** | 3♠ Nieuwe Kleur na NV 3♣/3♦/3♥ (17+ HCP) | 17–37 HCP | 5+ ♠ | Nee | `forcing-1-ronde` | — |
| `preempt-agressief-resp-3s-nieuw-v` | **3♠** | 3♠ Nieuwe Kleur na V 3♣/3♦/3♥ (15+ HCP) | 15–37 HCP | 5+ ♠ | Nee | `forcing-1-ronde` | — |
| `preempt-agressief-resp-3h-nieuw-nv` | **3♥** | 3♥ Nieuwe Kleur na NV 3♣/3♦ (17+ HCP) | 17–37 HCP | 5+ ♥ | Nee | `forcing-1-ronde` | — |
| `preempt-agressief-resp-3h-nieuw-v` | **3♥** | 3♥ Nieuwe Kleur na V 3♣/3♦ (15+ HCP) | 15–37 HCP | 5+ ♥ | Nee | `forcing-1-ronde` | — |
| `preempt-agressief-resp-pas` | **Pas** | Pas na Agressieve 3-/4-Preëmpt | — | — | Nee | `non-forcing` | — |

### Categorie 2: Antwoorden & Herbiedingen

*Stayman / Puppet Stayman, Niemeijer, Jacoby / Texas / Minor Transfers, Raises (Inverted Minors, Bergen, Jacoby 2SA & Splinters), Checkback NMF / XY-SA / Roudi, Herbiedingen, Reverse, 3e & 4e Kleur Forcing en Lebensohl*

#### `stayman-klassiek` — Klassiek Stayman 2♣ na 1SA

- **NBB-herkomst / Kader:** NBB Biedermeijer Groen & Blauw (Klassiek 2♣ Stayman na 1SA)
- **Categorie:** Antwoorden & Herbiedingen
- **Standaard actief in basisprofiel:** Ja
- **Exclusieve groep:** `stayman-1sa`
- **Wederzijds conflict met:** `puppet-stayman-1sa`
- **Beschrijving:** 2♣ vraag naar 4-kaart hoog (2♦ = geen 4-kaart, 2♥ = 4+ ♥, 2♠ = 4+ ♠) incl. inviterende en mancheforcing vervolgen

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `stayman-2c` | **2♣** | Stayman 2♣ na 1SA | 8–37 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rebid-opener-1sa-na-stayman-2h` | **2♥** | Opener antwoordt 2♥ op Stayman | 12–18 HCP | 4+ ♥ | Nee | `non-forcing` | — |
| `rebid-opener-1sa-na-stayman-2s` | **2♠** | Opener antwoordt 2♠ op Stayman | 12–18 HCP | 4+ ♠ · ≤3 ♥ | Nee | `non-forcing` | — |
| `rebid-opener-1sa-na-stayman` | **2♦** | Opener herbieding 2♦ na Stayman | 12–18 HCP | ≤3 ♥ · ≤3 ♠ | Nee | `forcing-1-ronde` | — |
| `rebid-stayman-na-2d-2h` | **2♥** | Antwoorder 2♥ na Stayman 2♦ (5-kaart) | 8–9 HCP | 5+ ♥ | Nee | `inviterend` | — |
| `rebid-stayman-na-2d-2s` | **2♠** | Antwoorder 2♠ na Stayman 2♦ (5-kaart) | 8–9 HCP | 5+ ♠ | Nee | `inviterend` | — |
| `rebid-stayman-na-2d-3sa` | **3SA** | Antwoorder 3SA na Stayman 2♦ (manchekracht) | 10–15 HCP | — | Nee | `non-forcing` | — |
| `rebid-stayman-na-2d-3sa-ongebalanceerd` | **3SA** | Antwoorder 3SA na Stayman 2♦ (16+ HCP ongebalanceerd) | 10–37 HCP | — | Nee | `non-forcing` | — |
| `rebid-stayman-na-2d-2sa` | **2SA** | Antwoorder 2SA na Stayman 2♦ (inviterend) | 8–9 HCP | — | Nee | `inviterend` | — |
| `rebid-stayman-na-2h-4h` | **4♥** | Antwoorder 4♥ na Stayman 2♥ (manche met fit) | 10–15 HCP | 4+ ♥ | Nee | `non-forcing` | — |
| `rebid-stayman-na-2h-3h` | **3♥** | Antwoorder 3♥ na Stayman 2♥ (inviterend met fit) | 8–9 HCP | 4+ ♥ | Nee | `inviterend` | — |
| `rebid-stayman-na-2h-3sa` | **3SA** | Antwoorder 3SA na Stayman 2♥ (geen fit, 10–17 HCP) | 10–17 HCP | ≤3 ♥ | Nee | `non-forcing` | — |
| `rebid-stayman-na-2h-3sa-hoog` | **3SA** | Antwoorder 3SA na Stayman 2♥ (18+ HCP ongebalanceerd zonder fit) | 18–37 HCP | ≤3 ♥ | Nee | `non-forcing` | — |
| `rebid-stayman-na-2h-2sa` | **2SA** | Antwoorder 2SA na Stayman 2♥ (geen fit, inviterend) | 8–9 HCP | ≤3 ♥ | Nee | `inviterend` | — |
| `rebid-stayman-na-2s-4s` | **4♠** | Antwoorder 4♠ na Stayman 2♠ (manche met fit) | 10–15 HCP | 4+ ♠ | Nee | `non-forcing` | — |
| `rebid-stayman-na-2s-3s` | **3♠** | Antwoorder 3♠ na Stayman 2♠ (inviterend met fit) | 8–9 HCP | 4+ ♠ | Nee | `inviterend` | — |
| `rebid-stayman-na-2s-3sa` | **3SA** | Antwoorder 3SA na Stayman 2♠ (geen fit, 10–17 HCP) | 10–17 HCP | ≤3 ♠ | Nee | `non-forcing` | — |
| `rebid-stayman-na-2s-3sa-hoog` | **3SA** | Antwoorder 3SA na Stayman 2♠ (18+ HCP ongebalanceerd zonder fit) | 18–37 HCP | ≤3 ♠ | Nee | `non-forcing` | — |
| `rebid-stayman-na-2s-2sa` | **2SA** | Antwoorder 2SA na Stayman 2♠ (geen fit, inviterend) | 8–9 HCP | ≤3 ♠ | Nee | `inviterend` | — |
| `rebid-stayman-na-3h-4h` | **4♥** | Openaar 4♥ na Stayman-invite 3♥ (16-18 HCP) | 16–18 HCP | — | Nee | `non-forcing` | — |
| `rebid-stayman-na-3h-pas` | **Pas** | Openaar Pas op Stayman-invite 3♥ (minimum) | 12–15 HCP | — | Nee | `non-forcing` | — |
| `rebid-stayman-na-3s-4s` | **4♠** | Openaar 4♠ na Stayman-invite 3♠ (16-18 HCP) | 16–18 HCP | — | Nee | `non-forcing` | — |
| `rebid-stayman-na-3s-pas` | **Pas** | Openaar Pas op Stayman-invite 3♠ (minimum) | 12–15 HCP | — | Nee | `non-forcing` | — |
| `rebid-stayman-na-2sa-3sa` | **3SA** | Openaar 3SA na Stayman-invite 2SA (16-18 HCP) | 16–18 HCP | — | Nee | `non-forcing` | — |
| `rebid-stayman-na-2sa-pas` | **Pas** | Openaar Pas op Stayman-invite 2SA (minimum) | 12–15 HCP | — | Nee | `non-forcing` | — |
| `rebid-stayman-na-2h-4sa-rkcb` | **4SA** | RKCB 4SA na Stayman 2♥ (16+ HCP, 4+ ♥) | 16–37 HCP | 4+ ♥ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rebid-stayman-na-2s-4sa-rkcb` | **4SA** | RKCB 4SA na Stayman 2♠ (16+ HCP, 4+ ♠) | 16–37 HCP | 4+ ♠ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rebid-stayman-na-2d-4sa-kwant` | **4SA** | Kwantitatief 4SA na Stayman 2♦ (16-17 HCP) | 16–17 HCP | — | Nee | `inviterend` | — |
| `rebid-stayman-na-2d-6sa-slem` | **6SA** | Direct 6SA na Stayman 2♦ (18-19 HCP) | 18–19 HCP | — | Nee | `non-forcing` | — |
| `rebid-stayman-na-2h-6sa-slem` | **6SA** | Direct 6SA na Stayman 2♥ (18-19 HCP zonder fit) | 18–19 HCP | ≤3 ♥ | Nee | `non-forcing` | — |
| `rebid-stayman-na-2s-6sa-slem` | **6SA** | Direct 6SA na Stayman 2♠ (18-19 HCP zonder fit) | 18–19 HCP | ≤3 ♠ | Nee | `non-forcing` | — |
| `stayman-smolen-start` | **2♣** | Stayman 2♣ vóór Smolen (5-4 Hoog, 10+ HCP) | 10+ HCP | — | Nee | `forcing-1-ronde` | — |
| `stayman-smolen-3h-na-2d` | **3♥** | Smolen 3♥ na 1SA – 2♣ – 2♦ (4♥ + 5+ ♠, 10+ HCP) | 10+ HCP | 4 ♥ · 5+ ♠ | Ja (`[A]`) | `manche-forcing` | — |
| `stayman-smolen-3s-na-2d` | **3♠** | Smolen 3♠ na 1SA – 2♣ – 2♦ (4♠ + 5+ ♥, 10+ HCP) | 10+ HCP | 4 ♠ · 5+ ♥ | Ja (`[A]`) | `manche-forcing` | — |
| `rebid-opener-smolen-4s` | **4♠** | Opener 4♠ na Smolen 3♥ (3-kaart ♠-steun) | — | 3+ ♠ | Nee | `non-forcing` | — |
| `rebid-opener-smolen-3sa-na-3h` | **3SA** | Opener 3SA na Smolen 3♥ (doubleton ♠) | — | ≤2 ♠ | Nee | `non-forcing` | — |
| `rebid-opener-smolen-4h` | **4♥** | Opener 4♥ na Smolen 3♠ (3-kaart ♥-steun) | — | 3+ ♥ | Nee | `non-forcing` | — |
| `rebid-opener-smolen-3sa-na-3s` | **3SA** | Opener 3SA na Smolen 3♠ (doubleton ♥) | — | ≤2 ♥ | Nee | `non-forcing` | — |

#### `puppet-stayman-1sa` — Puppet Stayman 2♣ na 1SA

- **NBB-herkomst / Kader:** NBB Biedermeijer Rood / Wedstrijdbridge (2♣ Puppet Stayman na 1SA)
- **Categorie:** Antwoorden & Herbiedingen
- **Standaard actief in basisprofiel:** Nee (optioneel inschakelbaar)
- **Exclusieve groep:** `stayman-1sa`
- **Wederzijds conflict met:** `stayman-klassiek`
- **Beschrijving:** 2♣ vraag naar 4- of 5-kaart hoog: 2♦ (alert) = minstens één 4-kaart hoog, 2♥/2♠ = 5-kaart, 2SA = geen 4/5-kaart hoog

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `puppet-1sa-2c` | **2♣** | Puppet Stayman 2♣ na 1SA | 10–37 HCP | — | Ja (`[A]`) | `manche-forcing` | — |
| `puppet-1sa-opener-2h` | **2♥** | Puppet Stayman 1SA: 2♥ (5-kaart ♥) | — | 5+ ♥ | Nee | `forcing-1-ronde` | — |
| `puppet-1sa-opener-2s` | **2♠** | Puppet Stayman 1SA: 2♠ (5-kaart ♠) | — | 5+ ♠ · ≤4 ♥ | Nee | `forcing-1-ronde` | — |
| `puppet-1sa-opener-2d` | **2♦** | Puppet Stayman 1SA: 2♦ (minstens één 4-kaart hoog) | — | ≤4 ♥ · ≤4 ♠ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `puppet-1sa-opener-2sa` | **2SA** | Puppet Stayman 1SA: 2SA (geen 4- of 5-kaart hoog) | — | ≤3 ♥ · ≤3 ♠ | Nee | `forcing-1-ronde` | — |
| `puppet-1sa-na-2d-3d` | **3♦** | Puppet Stayman 1SA na 2♦: 3♦ (beide 4-kaarten hoog) | — | 4+ ♥ · 4+ ♠ | Ja (`[A]`) | `manche-forcing` | — |
| `puppet-1sa-na-2d-2h` | **2♥** | Puppet Stayman 1SA na 2♦: 2♥ (toont 4♠, ontkent 4♥) | — | 4+ ♠ · ≤3 ♥ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `puppet-1sa-na-2d-2s` | **2♠** | Puppet Stayman 1SA na 2♦: 2♠ (toont 4♥, ontkent 4♠) | — | 4+ ♥ · ≤3 ♠ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `puppet-1sa-na-2d-3sa` | **3SA** | Puppet Stayman 1SA na 2♦: 3SA (geen 4-kaart hoog) | — | ≤3 ♥ · ≤3 ♠ | Nee | `non-forcing` | — |
| `puppet-1sa-opener-na-2h-4s` | **4♠** | Puppet Stayman 1SA: 4♠ na 2♦ - 2♥ | — | 4+ ♠ | Nee | `non-forcing` | — |
| `puppet-1sa-opener-na-2h-3sa` | **3SA** | Puppet Stayman 1SA: 3SA na 2♦ - 2♥ | — | ≤3 ♠ | Nee | `non-forcing` | — |
| `puppet-1sa-opener-na-2s-4h` | **4♥** | Puppet Stayman 1SA: 4♥ na 2♦ - 2♠ | — | 4+ ♥ | Nee | `non-forcing` | — |
| `puppet-1sa-opener-na-2s-3sa` | **3SA** | Puppet Stayman 1SA: 3SA na 2♦ - 2♠ | — | ≤3 ♥ | Nee | `non-forcing` | — |
| `puppet-1sa-opener-na-3d-4h` | **4♥** | Puppet Stayman 1SA: 4♥ na 2♦ - 3♦ | — | 4+ ♥ | Nee | `non-forcing` | — |
| `puppet-1sa-opener-na-3d-4s` | **4♠** | Puppet Stayman 1SA: 4♠ na 2♦ - 3♦ | — | 4+ ♠ | Nee | `non-forcing` | — |
| `puppet-1sa-antw-na-2h-4h` | **4♥** | Puppet Stayman 1SA: 4♥ na 5-kaart 2♥ | — | 3+ ♥ | Nee | `non-forcing` | — |
| `puppet-1sa-antw-na-2h-3sa` | **3SA** | Puppet Stayman 1SA: 3SA na 5-kaart 2♥ | — | ≤2 ♥ | Nee | `non-forcing` | — |
| `puppet-1sa-antw-na-2s-4s` | **4♠** | Puppet Stayman 1SA: 4♠ na 5-kaart 2♠ | — | 3+ ♠ | Nee | `non-forcing` | — |
| `puppet-1sa-antw-na-2s-3sa` | **3SA** | Puppet Stayman 1SA: 3SA na 5-kaart 2♠ | — | ≤2 ♠ | Nee | `non-forcing` | — |
| `puppet-1sa-antw-na-2sa-3sa` | **3SA** | Puppet Stayman 1SA: 3SA na 2SA | — | — | Nee | `non-forcing` | — |

#### `stayman-2sa-klassiek` — Klassiek Stayman 3♣ na 2SA

- **NBB-herkomst / Kader:** NBB Biedermeijer Groen (Klassiek 3♣ Stayman na 2SA)
- **Categorie:** Antwoorden & Herbiedingen
- **Standaard actief in basisprofiel:** Ja
- **Exclusieve groep:** `stayman-2sa`
- **Wederzijds conflict met:** `niemeijer-2sa`
- **Beschrijving:** 3♣ vraag naar 4-kaart hoog na 2SA (3♦ = geen 4-kaart, 3♥ = 4+ ♥, 3♠ = 4+ ♠)

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `stayman-2sa-3c` | **3♣** | Klassiek Stayman 3♣ na 2SA | 4–37 HCP | — | Ja (`[A]`) | `manche-forcing` | — |
| `rebid-stayman-2sa-na-3s-4sa-slem` | **4♣** | Antwoorder 4♣ Slemverkenning na 2SA – 3♣ – 3♠ (11+ HCP, 4+ ♠) | 11–37 HCP | 4+ ♠ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rebid-stayman-2sa-opener-na-3s-4c-4d` | **4♦** | Opener 4♦ Controlebod na 2SA – 3♣ – 3♠ – 4♣ | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rebid-stayman-2sa-opener-na-3s-4c-4h` | **4♥** | Opener 4♥ Controlebod na 2SA – 3♣ – 3♠ – 4♣ | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rebid-stayman-2sa-opener-na-3s-4c-4s` | **4♠** | Opener 4♠ Afwijzing na 2SA – 3♣ – 3♠ – 4♣ | — | — | Nee | `non-forcing` | — |
| `rebid-stayman-2sa-resp-na-3s-4c-cue-4sa` | **4SA** | Antwoorder 4SA RKCB na 2SA – 3♣ – 3♠ – 4♣ – controlebod | 11–37 HCP | 4+ ♠ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rebid-stayman-2sa-na-3h-4sa-slem` | **4SA** | Antwoorder 4SA RKCB na 2SA – 3♣ – 3♥ (11+ HCP, 4+ ♥) | 11–37 HCP | 4+ ♥ | Ja (`[A]`) | `manche-forcing` | — |
| `rebid-opener-2sa-na-3c-3h` | **3♥** | Opener 3♥ op 2SA Stayman | — | 4+ ♥ | Nee | `forcing-1-ronde` | — |
| `rebid-opener-2sa-na-3c-3s` | **3♠** | Opener 3♠ op 2SA Stayman | — | 4+ ♠ · ≤3 ♥ | Nee | `forcing-1-ronde` | — |
| `rebid-opener-2sa-na-3c-3d` | **3♦** | Opener 3♦ op 2SA Stayman | — | ≤3 ♥ · ≤3 ♠ | Nee | `forcing-1-ronde` | — |
| `rebid-stayman-2sa-na-3h-4sa-void-slem` | **4SA** | Antwoorder 4SA RKCB na 2SA – 3♣ – 3♥ met Chicane (4+ ♥, ≤7 verliezers) | 7–37 HCP | 4+ ♥ | Ja (`[A]`) | `manche-forcing` | — |
| `rebid-stayman-2sa-na-3h-4h` | **4♥** | Antwoorder 4♥ na 2SA - 3♣ - 3♥ | — | 4+ ♥ | Nee | `non-forcing` | — |
| `rebid-stayman-2sa-na-3h-3sa` | **3SA** | Antwoorder 3SA na 2SA - 3♣ - 3♥ | 4–10 HCP | ≤3 ♥ | Nee | `non-forcing` | — |
| `rebid-stayman-2sa-na-3s-4sa-void-slem` | **4SA** | Antwoorder 4SA RKCB na 2SA – 3♣ – 3♠ met Chicane (4+ ♠, ≤7 verliezers) | 7–37 HCP | 4+ ♠ | Ja (`[A]`) | `manche-forcing` | — |
| `rebid-stayman-2sa-na-3s-4s` | **4♠** | Antwoorder 4♠ na 2SA - 3♣ - 3♠ | — | 4+ ♠ | Nee | `non-forcing` | — |
| `rebid-stayman-2sa-na-3s-3sa` | **3SA** | Antwoorder 3SA na 2SA - 3♣ - 3♠ | 4–10 HCP | ≤3 ♠ | Nee | `non-forcing` | — |
| `rebid-stayman-2sa-na-3d-3sa` | **3SA** | Antwoorder 3SA na 2SA - 3♣ - 3♦ | 4–10 HCP | — | Nee | `non-forcing` | — |
| `rebid-stayman-2sa-4sa-kwant` | **4SA** | Antwoorder Kwantitatieve 4SA na 2SA Stayman (11–12 HCP) | 11–12 HCP | — | Nee | `inviterend` | — |
| `rebid-stayman-2sa-6sa-slem` | **6SA** | Antwoorder Direct 6SA na 2SA Stayman (13+ HCP of 11+ HCP zonder fit) | — | — | Nee | `non-forcing` | — |
| `rebid-stayman-2sa-opener-accept-6sa` | **6SA** | Opener 6SA na kwantitatieve 4SA (21–22 HCP) | 21–22 HCP | — | Nee | `non-forcing` | — |
| `rebid-stayman-2sa-opener-pas-4sa` | **Pas** | Opener Pas op kwantitatieve 4SA (20 HCP) | 20–20 HCP | — | Nee | `non-forcing` | — |

#### `niemeijer-2sa` — Niemeijer 3♣ na 2SA (incl. 3♠ & 4♣/4♦)

- **NBB-herkomst / Kader:** NBB Biedermeijer Blauw & Rood / Wedstrijdbridge (3♣ Niemeijer Puppet Stayman, 3♠ beide laag & 4♣/4♦ South African Texas na 2SA)
- **Categorie:** Antwoorden & Herbiedingen
- **Standaard actief in basisprofiel:** Nee (optioneel inschakelbaar)
- **Exclusieve groep:** `stayman-2sa`
- **Wederzijds conflict met:** `stayman-2sa-klassiek`
- **Beschrijving:** 3♣ vraag naar 4- of 5-kaart hoog na 2SA (3♦ = 4-krt hoog, 3♥/3♠ = 5-krt, 3SA = geen 4/5-krt hoog), aangevuld met 3♠ (5-5 laag) en South African Texas 4♣ (→ 4♦ → 4♥) / 4♦ (→ 4♥ → 4♠).

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `niemeijer-2sa-3c` | **3♣** | Niemeijer 3♣ na 2SA | 4–37 HCP | — | Ja (`[A]`) | `manche-forcing` | — |
| `niemeijer-opener-3h` | **3♥** | Niemeijer 2SA: 3♥ (5-kaart ♥) | — | 5+ ♥ | Nee | `forcing-1-ronde` | — |
| `niemeijer-opener-3s` | **3♠** | Niemeijer 2SA: 3♠ (5-kaart ♠) | — | 5+ ♠ · ≤4 ♥ | Nee | `forcing-1-ronde` | — |
| `niemeijer-opener-3d` | **3♦** | Niemeijer 2SA: 3♦ (minstens één 4-kaart hoog) | — | ≤4 ♥ · ≤4 ♠ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `niemeijer-opener-3sa` | **3SA** | Niemeijer 2SA: 3SA (geen 4- of 5-kaart hoog) | — | ≤3 ♥ · ≤3 ♠ | Nee | `non-forcing` | — |
| `niemeijer-na-3d-4d` | **4♦** | Niemeijer na 3♦: 4♦ (beide 4-kaarten hoog) | — | 4+ ♥ · 4+ ♠ | Ja (`[A]`) | `manche-forcing` | — |
| `niemeijer-na-3d-3h` | **3♥** | Niemeijer na 3♦: 3♥ (toont 4♠, ontkent 4♥) | — | 4+ ♠ · ≤3 ♥ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `niemeijer-na-3d-3s` | **3♠** | Niemeijer na 3♦: 3♠ (toont 4♥, ontkent 4♠) | — | 4+ ♥ · ≤3 ♠ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `niemeijer-na-3d-3sa` | **3SA** | Niemeijer na 3♦: 3SA (geen 4-kaart hoog) | 4–10 HCP | ≤3 ♥ · ≤3 ♠ | Nee | `non-forcing` | — |
| `niemeijer-opener-na-3h-4s` | **4♠** | Niemeijer: 4♠ na 3♦ - 3♥ | — | 4+ ♠ | Nee | `non-forcing` | — |
| `niemeijer-opener-na-3h-3sa` | **3SA** | Niemeijer: 3SA na 3♦ - 3♥ | — | ≤3 ♠ | Nee | `non-forcing` | — |
| `niemeijer-opener-na-3s-4h` | **4♥** | Niemeijer: 4♥ na 3♦ - 3♠ | — | 4+ ♥ | Nee | `non-forcing` | — |
| `niemeijer-opener-na-3s-3sa` | **3SA** | Niemeijer: 3SA na 3♦ - 3♠ | — | ≤3 ♥ | Nee | `non-forcing` | — |
| `niemeijer-opener-na-4d-4h` | **4♥** | Niemeijer: 4♥ na 3♦ - 4♦ | — | 4+ ♥ | Nee | `non-forcing` | — |
| `niemeijer-opener-na-4d-4s` | **4♠** | Niemeijer: 4♠ na 3♦ - 4♦ | — | 4+ ♠ | Nee | `non-forcing` | — |
| `niemeijer-antw-na-3h-4h` | **4♥** | Niemeijer: 4♥ na 5-kaart 3♥ | — | 3+ ♥ | Nee | `non-forcing` | — |
| `niemeijer-antw-na-3h-3sa` | **3SA** | Niemeijer: 3SA na 5-kaart 3♥ | 4–10 HCP | ≤2 ♥ | Nee | `non-forcing` | — |
| `niemeijer-antw-na-3s-4s` | **4♠** | Niemeijer: 4♠ na 5-kaart 3♠ | — | 3+ ♠ | Nee | `non-forcing` | — |
| `niemeijer-antw-na-3s-3sa` | **3SA** | Niemeijer: 3SA na 5-kaart 3♠ | 4–10 HCP | ≤2 ♠ | Nee | `non-forcing` | — |
| `niemeijer-antw-4sa-kwant` | **4SA** | Niemeijer Antwoorder Kwantitatieve 4SA (11–12 HCP) | 11–12 HCP | — | Nee | `inviterend` | — |
| `niemeijer-antw-6sa-slem` | **6SA** | Niemeijer Antwoorder Direct 6SA (13+ HCP) | 13–37 HCP | — | Nee | `non-forcing` | — |
| `niemeijer-antw-na-3d-3h3s-3sa-pas` | **Pas** | Niemeijer Antwoorder Pas na 3♦ – 3♥/3♠ – 3SA (4–10 HCP) | 4–10 HCP | — | Nee | `non-forcing` | — |
| `niemeijer-opener-accept-4sa-6sa` | **6SA** | Niemeijer Opener 6SA na kwantitatieve 4SA (21–22 HCP) | 21–22 HCP | — | Nee | `non-forcing` | — |
| `niemeijer-opener-pas-4sa` | **Pas** | Niemeijer Opener Pas op kwantitatieve 4SA (20 HCP) | 20–20 HCP | — | Nee | `non-forcing` | — |
| `niemeijer-3s-beide-laag` | **3♠** | Niemeijer 3♠ na 2SA (5-5+ beide lage kleuren, sleminteresse) | 10–37 HCP | 5+ ♣ · 5+ ♦ | Ja (`[A]`) | `manche-forcing` | — |
| `niemeijer-4c-transfer-h` | **4♣** | Niemeijer South African Texas 4♣ naar 4♥ (6+ ♥) | 4–37 HCP | 6+ ♥ | Ja (`[A]`) | `manche-forcing` | — |
| `niemeijer-na-4c-4d` | **4♦** | Niemeijer Verplichte Acceptatie 4♦ na 2SA – 4♣ | — | — | Nee | `non-forcing` | — |
| `niemeijer-4d-transfer-s` | **4♦** | Niemeijer South African Texas 4♦ naar 4♠ (6+ ♠) | 4–37 HCP | 6+ ♠ | Ja (`[A]`) | `manche-forcing` | — |
| `niemeijer-na-4d-4h` | **4♥** | Niemeijer Verplichte Acceptatie 4♥ na 2SA – 4♦ | — | — | Nee | `non-forcing` | — |

#### `jacoby-transfers` — Jacoby Transfers (2♦/2♥) & Super-Accept

- **NBB-herkomst / Kader:** NBB Biedermeijer Groen & Blauw (Jacoby Transfers 2♦→2♥ / 2♥→2♠)
- **Categorie:** Antwoorden & Herbiedingen
- **Standaard actief in basisprofiel:** Ja
- **Exclusieve groep:** Geen (vrij combineerbaar)
- **Wederzijds conflict met:** Geen
- **Beschrijving:** 2♦/2♥ transfers naar ♥/♠ na 1SA inclusief super-accept (3♥/3♠ met 4-kaart steun en 17 HCP) en vervolgen

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `jacoby-transfer-2d-harten` | **2♦** | Jacoby Transfer 2♦ naar Harten | 0–37 HCP | 5+ ♥ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `jacoby-transfer-2h-schoppen` | **2♥** | Jacoby Transfer 2♥ naar Schoppen | 0–37 HCP | 5+ ♠ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rebid-opener-jacoby-superaccept-3h` | **3♥** | Opener Super-Accept 3♥ na Jacoby 2♦ (4+ ♥ 17+ HCP of 5+ ♥ 16+ HCP) | — | — | Nee | `inviterend` | — |
| `rebid-opener-jacoby-superaccept-3s` | **3♠** | Opener Super-Accept 3♠ na Jacoby 2♥ (4+ ♠ 17+ HCP of 5+ ♠ 16+ HCP) | — | — | Nee | `inviterend` | — |
| `rebid-opener-jacoby-2h` | **2♥** | Opener accepteert Jacoby Transfer naar 2♥ | — | — | Nee | `non-forcing` | — |
| `rebid-opener-jacoby-2s` | **2♠** | Opener accepteert Jacoby Transfer naar 2♠ | — | — | Nee | `non-forcing` | — |
| `rebid-jacoby-na-2h-4h` | **4♥** | Antwoorder 4♥ na Jacoby 2♥ (6+ ♥, manche) | — | — | Nee | `non-forcing` | — |
| `rebid-jacoby-na-2h-3sa` | **3SA** | Antwoorder 3SA na Jacoby 2♥ (5 ♥, manche) | 10–17 HCP | 5 ♥ | Nee | `non-forcing` | — |
| `rebid-jacoby-na-2h-3h` | **3♥** | Antwoorder 3♥ na Jacoby 2♥ (6+ ♥, inviterend) | 8–9 HCP | 6+ ♥ | Nee | `inviterend` | — |
| `rebid-jacoby-na-2h-2sa` | **2SA** | Antwoorder 2SA na Jacoby 2♥ (5 ♥, inviterend) | — | 5 ♥ | Nee | `inviterend` | — |
| `rebid-jacoby-na-2h-pas` | **Pas** | Antwoorder Pas na Jacoby 2♥ (zwak) | — | — | Nee | `non-forcing` | — |
| `rebid-jacoby-na-2s-4s` | **4♠** | Antwoorder 4♠ na Jacoby 2♠ (6+ ♠, manche) | — | — | Nee | `non-forcing` | — |
| `rebid-jacoby-na-2s-3sa` | **3SA** | Antwoorder 3SA na Jacoby 2♠ (5 ♠, manche) | 10–17 HCP | 5 ♠ | Nee | `non-forcing` | — |
| `rebid-jacoby-na-2s-3s` | **3♠** | Antwoorder 3♠ na Jacoby 2♠ (6+ ♠, inviterend) | 8–9 HCP | 6+ ♠ | Nee | `inviterend` | — |
| `rebid-jacoby-na-2s-2sa` | **2SA** | Antwoorder 2SA na Jacoby 2♠ (5 ♠, inviterend) | — | 5 ♠ | Nee | `inviterend` | — |
| `rebid-jacoby-na-2s-pas` | **Pas** | Antwoorder Pas na Jacoby 2♠ (zwak) | — | — | Nee | `non-forcing` | — |
| `rebid-jacoby-na-superaccept-3h-4h` | **4♥** | Antwoorder 4♥ na Super-Accept 3♥ | 6–37 HCP | — | Nee | `non-forcing` | — |
| `rebid-jacoby-na-superaccept-3s-4s` | **4♠** | Antwoorder 4♠ na Super-Accept 3♠ | 6–37 HCP | — | Nee | `non-forcing` | — |
| `rebid-jacoby-na-2h-4sa-slem` | **4SA** | RKCB 4SA na Jacoby 1SA – 2♦ – 2♥/3♥ (18+ HCP na 2♥, 15+ HCP na super-accept 3♥, of 10+ HCP met 7+ ♥) | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rebid-jacoby-na-2s-4sa-slem` | **4SA** | RKCB 4SA na Jacoby 1SA – 2♥ – 2♠/3♠ (18+ HCP na 2♠, 11+ HCP met 5+ controles na super-accept 3♠, of 10+ HCP met 7+ ♠) | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rebid-opener-jacoby-na-3sa-4h` | **4♥** | Openaar 4♥ na Jacoby 2♥ – 3SA (3+ ♥) | — | 3+ ♥ | Nee | `non-forcing` | — |
| `rebid-opener-jacoby-na-3sa-pas-h` | **Pas** | Openaar Pas op Jacoby 2♥ – 3SA (2-kaart ♥) | — | ≤2 ♥ | Nee | `non-forcing` | — |
| `rebid-opener-jacoby-na-3sa-4s` | **4♠** | Openaar 4♠ na Jacoby 2♠ – 3SA (3+ ♠) | — | 3+ ♠ | Nee | `non-forcing` | — |
| `rebid-opener-jacoby-na-3sa-pas-s` | **Pas** | Openaar Pas op Jacoby 2♠ – 3SA (2-kaart ♠) | — | ≤2 ♠ | Nee | `non-forcing` | — |
| `rebid-opener-jacoby-na-2sa-4h` | **4♥** | Openaar 4♥ na Jacoby 2♥ – 2SA (maximum, 3+ ♥) | 16–18 HCP | 3+ ♥ | Nee | `non-forcing` | — |
| `rebid-opener-jacoby-na-2sa-3h` | **3♥** | Openaar 3♥ na Jacoby 2♥ – 2SA (minimum, 3+ ♥) | 12–15 HCP | 3+ ♥ | Nee | `non-forcing` | — |
| `rebid-opener-jacoby-na-2sa-3sa-h` | **3SA** | Openaar 3SA na Jacoby 2♥ – 2SA (maximum, 2-kaart ♥) | 16–18 HCP | ≤2 ♥ | Nee | `non-forcing` | — |
| `rebid-opener-jacoby-na-2sa-pas-h` | **Pas** | Openaar Pas na Jacoby 2♥ – 2SA (minimum, 2-kaart ♥) | 12–15 HCP | ≤2 ♥ | Nee | `non-forcing` | — |
| `rebid-opener-jacoby-na-2sa-4s` | **4♠** | Openaar 4♠ na Jacoby 2♠ – 2SA (maximum, 3+ ♠) | 16–18 HCP | 3+ ♠ | Nee | `non-forcing` | — |
| `rebid-opener-jacoby-na-2sa-3s` | **3♠** | Openaar 3♠ na Jacoby 2♠ – 2SA (minimum, 3+ ♠) | 12–15 HCP | 3+ ♠ | Nee | `non-forcing` | — |
| `rebid-opener-jacoby-na-2sa-3sa-s` | **3SA** | Openaar 3SA na Jacoby 2♠ – 2SA (maximum, 2-kaart ♠) | 16–18 HCP | ≤2 ♠ | Nee | `non-forcing` | — |
| `rebid-opener-jacoby-na-2sa-pas-s` | **Pas** | Openaar Pas na Jacoby 2♠ – 2SA (minimum, 2-kaart ♠) | 12–15 HCP | ≤2 ♠ | Nee | `non-forcing` | — |
| `rebid-opener-jacoby-na-3h-4h` | **4♥** | Openaar 4♥ na Jacoby-invite 3♥ (16-18 HCP) | 16–18 HCP | — | Nee | `non-forcing` | — |
| `rebid-opener-jacoby-na-3h-pas` | **Pas** | Openaar Pas op Jacoby-invite 3♥ (minimum) | 12–15 HCP | — | Nee | `non-forcing` | — |
| `rebid-opener-jacoby-na-3s-4s` | **4♠** | Openaar 4♠ na Jacoby-invite 3♠ (16-18 HCP) | 16–18 HCP | — | Nee | `non-forcing` | — |
| `rebid-opener-jacoby-na-3s-pas` | **Pas** | Openaar Pas op Jacoby-invite 3♠ (minimum) | 12–15 HCP | — | Nee | `non-forcing` | — |
| `rebid-jacoby-na-2h-3c` | **3♣** | Antwoorder 3♣ na Jacoby 2♥ (5+ ♥, 5+ ♣ of 4+ ♣ met 14+ HCP, mancheforcing) | — | 5+ ♥ | Nee | `manche-forcing` | — |
| `rebid-jacoby-na-2h-3d` | **3♦** | Antwoorder 3♦ na Jacoby 2♥ (5+ ♥, 5+ ♦ of 4+ ♦ met 14+ HCP, mancheforcing) | — | 5+ ♥ · ≤4 ♣ | Nee | `manche-forcing` | — |
| `rebid-jacoby-na-2s-3c` | **3♣** | Antwoorder 3♣ na Jacoby 2♠ (5+ ♠, 5+ ♣ of 4+ ♣ met 14+ HCP, mancheforcing) | — | 5+ ♠ | Nee | `manche-forcing` | — |
| `rebid-jacoby-na-2s-3d` | **3♦** | Antwoorder 3♦ na Jacoby 2♠ (5+ ♠, 5+ ♦ of 4+ ♦ met 14+ HCP, mancheforcing) | — | 5+ ♠ · ≤4 ♣ | Nee | `manche-forcing` | — |
| `rebid-opener-jacoby-2kleur-3h-fit` | **3♥** | Openaar 3♥ Fit op Jacoby tweekleurenhand (3+ ♥) | — | 3+ ♥ | Nee | `manche-forcing` | — |
| `rebid-opener-jacoby-2kleur-4c-slemfit` | **4♣** | Openaar 4♣ Slemfit op Jacoby 3♣ (16+ HCP, 3+ ♣) | 16–18 HCP | 3+ ♣ | Nee | `manche-forcing` | — |
| `rebid-opener-jacoby-2kleur-4d-slemfit` | **4♦** | Openaar 4♦ Slemfit op Jacoby 3♦ (16+ HCP, 3+ ♦) | 16–18 HCP | 3+ ♦ | Nee | `manche-forcing` | — |
| `rebid-opener-jacoby-2kleur-3s-fit` | **3♠** | Openaar 3♠ Fit op Jacoby tweekleurenhand (3+ ♠) | — | 3+ ♠ | Nee | `manche-forcing` | — |
| `rebid-opener-jacoby-2kleur-3sa` | **3SA** | Openaar 3SA op Jacoby tweekleurenhand (geen fit / minimum) | — | — | Nee | `non-forcing` | — |
| `rebid-responder-jacoby-4sa-rkcb-na-4m-fit` | **4SA** | Antwoorder 4SA RKCB na 4♣/4♦ slemfit op Jacoby tweekleurenhand | 14–37 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |

#### `texas-transfers` — Texas Transfers (4♦/4♥ na 1SA & 2SA)

- **NBB-herkomst / Kader:** NBB Biedermeijer Blauw & Rood (Texas Transfers 4♦→4♥ / 4♥→4♠)
- **Categorie:** Antwoorden & Herbiedingen
- **Standaard actief in basisprofiel:** Nee (optioneel inschakelbaar)
- **Exclusieve groep:** Geen (vrij combineerbaar)
- **Wederzijds conflict met:** Geen
- **Beschrijving:** Optionele directe manchetransfers 4♦ (→ 4♥) en 4♥ (→ 4♠) met 6+ kaart hoog na 1SA of 2SA

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `texas-1sa-4d-harten` | **4♦** | Texas Transfer 4♦ naar 4♥ na 1SA | 10–15 HCP | 6+ ♥ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `texas-1sa-4h-schoppen` | **4♥** | Texas Transfer 4♥ naar 4♠ na 1SA | 10–15 HCP | 6+ ♠ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `texas-2sa-4d-harten` | **4♦** | Texas Transfer 4♦ naar 4♥ na 2SA | 4–11 HCP | 6+ ♥ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `texas-2sa-4h-schoppen` | **4♥** | Texas Transfer 4♥ naar 4♠ na 2SA | 4–11 HCP | 6+ ♠ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rebid-opener-texas-4h` | **4♥** | Openaar verplicht 4♥ na Texas 4♦ | — | — | Nee | `non-forcing` | — |
| `rebid-opener-texas-4s` | **4♠** | Openaar verplicht 4♠ na Texas 4♥ | — | — | Nee | `non-forcing` | — |

#### `minor-transfers-uit` — Minor Transfers Uit (Natuurlijk)

- **NBB-herkomst / Kader:** NBB Biedermeijer Groen (2♠ na 1SA = manche-invite voor 3SA)
- **Categorie:** Antwoorden & Herbiedingen
- **Standaard actief in basisprofiel:** Ja
- **Exclusieve groep:** `minor-transfers-1sa`
- **Wederzijds conflict met:** `minor-transfers-2s-3c`, `minor-transfers-four-suit`
- **Beschrijving:** Natuurlijke 2SA-invite (8-9 HCP) en natuurlijke inviterende 3♣/3♦ (6-kaart, 8-9 HCP) na 1SA

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `minor-uit-3c-invite` | **3♣** | Natuurlijk 3♣ inviterend na 1SA | 8–9 HCP | 6+ ♣ · ≤3 ♥ · ≤3 ♠ | Nee | `inviterend` | — |
| `minor-uit-3d-invite` | **3♦** | Natuurlijk 3♦ inviterend na 1SA | 8–9 HCP | 6+ ♦ · ≤3 ♥ · ≤3 ♠ | Nee | `inviterend` | — |

#### `minor-transfers-2s-3c` — Minor Transfers (2♠→3♣ / 3♣→3♦)

- **NBB-herkomst / Kader:** NBB Biedermeijer Blauw (2♠→3♣ en 3♣→3♦ lage-kleur-transfers na 1SA)
- **Categorie:** Antwoorden & Herbiedingen
- **Standaard actief in basisprofiel:** Nee (optioneel inschakelbaar)
- **Exclusieve groep:** `minor-transfers-1sa`
- **Wederzijds conflict met:** `minor-transfers-uit`, `minor-transfers-four-suit`
- **Beschrijving:** 2♠ (→ 3♣) en 3♣ (→ 3♦) transfers voor zwakke of sleminviterende 6+ klaveren/ruiten, terwijl 2SA natuurlijk inviterend blijft

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `minor-2s3c-2s-naar-3c` | **2♠** | 2♠ Transfer naar 3♣ (zwak of sleminviterend) | — | 6+ ♣ · ≤4 ♥ · ≤4 ♠ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `minor-2s3c-opener-3c` | **3♣** | Openaar verplicht 3♣ na 2♠ minor transfer | — | — | Nee | `non-forcing` | — |
| `minor-2s3c-3c-naar-3d` | **3♣** | 3♣ Transfer naar 3♦ (zwak of sleminviterend) | — | 6+ ♦ · ≤4 ♥ · ≤4 ♠ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `minor-2s3c-opener-3d` | **3♦** | Openaar verplicht 3♦ na 3♣ minor transfer | — | — | Nee | `non-forcing` | — |
| `minor-2s3c-antw-na-3c-pas` | **Pas** | Antwoorder Pas op 3♣ (zwakke 6+ ♣) | 0–7 HCP | — | Nee | `non-forcing` | — |
| `minor-2s3c-antw-na-3d-pas` | **Pas** | Antwoorder Pas op 3♦ (zwakke 6+ ♦) | 0–7 HCP | — | Nee | `non-forcing` | — |

#### `minor-transfers-four-suit` — Four-Suit Transfers (2♠→3♣ / 2SA→3♦)

- **NBB-herkomst / Kader:** NBB / Internationaal (Four-Suit Transfers 2♠→3♣ en 2SA→3♦)
- **Categorie:** Antwoorden & Herbiedingen
- **Standaard actief in basisprofiel:** Nee (optioneel inschakelbaar)
- **Exclusieve groep:** `minor-transfers-1sa`
- **Wederzijds conflict met:** `minor-transfers-uit`, `minor-transfers-2s-3c`
- **Beschrijving:** 2♠ (→ 3♣) en 2SA (→ 3♦) transfers naar lage kleuren na 1SA

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `minor-4suit-2s-naar-3c` | **2♠** | Four-Suit Transfer 2♠ naar 3♣ | — | 6+ ♣ · ≤4 ♥ · ≤4 ♠ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `minor-4suit-opener-3c` | **3♣** | Openaar verplicht 3♣ na Four-Suit 2♠ | — | — | Nee | `non-forcing` | — |
| `minor-4suit-2sa-naar-3d` | **2SA** | Four-Suit Transfer 2SA naar 3♦ | — | 6+ ♦ · ≤4 ♥ · ≤4 ♠ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `minor-4suit-opener-3d` | **3♦** | Openaar verplicht 3♦ na Four-Suit 2SA | — | — | Nee | `non-forcing` | — |
| `minor-4suit-antw-na-3c-pas` | **Pas** | Antwoorder Pas op 3♣ (Four-Suit) | 0–9 HCP | — | Nee | `non-forcing` | — |
| `minor-4suit-antw-na-3d-pas` | **Pas** | Antwoorder Pas op 3♦ (Four-Suit) | 0–9 HCP | — | Nee | `non-forcing` | — |

#### `minor-raises-natuurlijk` — Natuurlijke Lage-Kleur Steun (1♣–2♣ / 1♦–2♦)

- **NBB-herkomst / Kader:** NBB Biedermeijer Groen & Blauw (Natuurlijke steun op 1♣/1♦)
- **Categorie:** Antwoorden & Herbiedingen
- **Standaard actief in basisprofiel:** Ja
- **Exclusieve groep:** `minor-raises`
- **Wederzijds conflict met:** `inverted-minors`
- **Beschrijving:** Enkelvoudige steun 2♣/2♦ (6-10 HCP) en natuurlijke inviterende verhoging 3♣/3♦

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `antw-2d-steun-1d` | **2♦** | 2♦ Enkelvoudige steun op 1♦ | 6–9 HCP | 4+ ♦ · ≤3 ♥ · ≤3 ♠ | Nee | `non-forcing` | — |
| `antw-2c-steun-1c` | **2♣** | 2♣ Enkelvoudige steun op 1♣ | 6–9 HCP | 5+ ♣ · ≤3 ♥ · ≤3 ♠ | Nee | `non-forcing` | — |
| `antw-3d-inv-1d` | **3♦** | 3♦ Inviterende steun op 1♦ | 10–11 HCP | 5+ ♦ · ≤3 ♥ · ≤3 ♠ | Nee | `inviterend` | — |
| `antw-3c-inv-1c` | **3♣** | 3♣ Inviterende steun op 1♣ | 10–11 HCP | 5+ ♣ · ≤3 ♥ · ≤3 ♠ | Nee | `inviterend` | — |

#### `inverted-minors` — Inverted Minors (2♣/2♦ = 10+ F, 3♣/3♦ = zwak)

- **NBB-herkomst / Kader:** NBB Biedermeijer Rood / Wedstrijdbridge (Inverted Minors op 1♣/1♦)
- **Categorie:** Antwoorden & Herbiedingen
- **Standaard actief in basisprofiel:** Nee (optioneel inschakelbaar)
- **Exclusieve groep:** `minor-raises`
- **Wederzijds conflict met:** `minor-raises-natuurlijk`
- **Beschrijving:** Omgekeerde lage-kleur steun: 1♣–2♣ en 1♦–2♦ = 10+ HCP forcing 1 ronde; 1♣–3♣ en 1♦–3♦ = zwak/preëmptief (5-8 HCP, 5+ kaart)

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `inv-minor-2c-na-1c` | **2♣** | Inverted Minor 2♣ na 1♣ (10+ HCP, forcing) | 10–37 HCP | 5+ ♣ · ≤3 ♥ · ≤3 ♠ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `inv-minor-2d-na-1d` | **2♦** | Inverted Minor 2♦ na 1♦ (10+ HCP, forcing) | 10–37 HCP | 4+ ♦ · ≤3 ♥ · ≤3 ♠ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `inv-minor-3c-na-1c` | **3♣** | Inverted Minor Zwakke 3♣ na 1♣ (5-8 HCP) | 5–8 HCP | 5+ ♣ · ≤3 ♥ · ≤3 ♠ | Ja (`[A]`) | `non-forcing` | — |
| `inv-minor-3d-na-1d` | **3♦** | Inverted Minor Zwakke 3♦ na 1♦ (5-8 HCP) | 5–8 HCP | 5+ ♦ · ≤3 ♥ · ≤3 ♠ | Ja (`[A]`) | `non-forcing` | — |
| `inv-minor-rebid-3sa` | **3SA** | Opener 3SA na Inverted Minor (dekking in beide hoge kleuren) | 14–17 HCP | — | Nee | `non-forcing` | — |
| `inv-minor-rebid-2h-stopper` | **2♥** | Opener 2♥ na Inverted Minor (♥-dekking) | — | — | Nee | `forcing-1-ronde` | — |
| `inv-minor-rebid-2s-stopper` | **2♠** | Opener 2♠ na Inverted Minor (♠-dekking) | — | — | Nee | `forcing-1-ronde` | — |
| `inv-minor-rebid-2sa-min` | **2SA** | Opener 2SA na Inverted Minor (minimum evenwichtig) | — | — | Nee | `non-forcing` | — |
| `inv-minor-rebid-3c-min` | **3♣** | Opener 3♣ na 1♣ - 2♣ (minimum onevenwichtig) | — | — | Nee | `non-forcing` | — |
| `inv-minor-rebid-3d-min` | **3♦** | Opener 3♦ na 1♦ - 2♦ (minimum onevenwichtig) | — | — | Nee | `non-forcing` | — |

#### `major-raises-standaard` — Standaard Hoge-Kleur Steun + Jacoby 2SA & Splinters

- **NBB-herkomst / Kader:** NBB Biedermeijer Groen & Blauw (Enkelvoudige & Inviterende Steun + Jacoby 2SA & Splinters)
- **Categorie:** Antwoorden & Herbiedingen
- **Standaard actief in basisprofiel:** Ja
- **Exclusieve groep:** `major-raises`
- **Wederzijds conflict met:** `bergen-raises`
- **Beschrijving:** 2♥/2♠ (6-9 HCP, 3+ steun), 3♥/3♠ (10-12 HCP inviterend), 4♥/4♠ (13-15), Jacoby 2SA (13+ 4+ fit MF) en sprongsleutel-splinters

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `major-splinter-4c-na-1h` | **4♣** | Splinter 4♣ na 1♥ (singleton/renonce ♣) | 12–16 HCP | 4+ ♥ · ≤1 ♣ | Ja (`[A]`) | `manche-forcing` | — |
| `major-splinter-4d-na-1h` | **4♦** | Splinter 4♦ na 1♥ (singleton/renonce ♦) | 12–16 HCP | 4+ ♥ · ≤1 ♦ | Ja (`[A]`) | `manche-forcing` | — |
| `major-splinter-3s-na-1h` | **3♠** | Splinter 3♠ na 1♥ (singleton/renonce ♠) | 12–16 HCP | 4+ ♥ · ≤1 ♠ | Ja (`[A]`) | `manche-forcing` | — |
| `major-splinter-4c-na-1s` | **4♣** | Splinter 4♣ na 1♠ (singleton/renonce ♣) | 12–16 HCP | 4+ ♠ · ≤1 ♣ | Ja (`[A]`) | `manche-forcing` | — |
| `major-splinter-4d-na-1s` | **4♦** | Splinter 4♦ na 1♠ (singleton/renonce ♦) | 12–16 HCP | 4+ ♠ · ≤1 ♦ | Ja (`[A]`) | `manche-forcing` | — |
| `major-splinter-4h-na-1s` | **4♥** | Splinter 4♥ na 1♠ (singleton/renonce ♥) | 12–16 HCP | 4+ ♠ · ≤1 ♥ | Ja (`[A]`) | `manche-forcing` | — |
| `jacoby-2sa-na-1h` | **2SA** | Jacoby 2SA na 1♥ (4+ steun, mancheforcing) | 13–37 HCP | 4+ ♥ | Ja (`[A]`) | `manche-forcing` | — |
| `jacoby-2sa-na-1s` | **2SA** | Jacoby 2SA na 1♠ (4+ steun, mancheforcing) | 13–37 HCP | 4+ ♠ | Ja (`[A]`) | `manche-forcing` | — |
| `antw-4h-fit` | **4♥** | 4♥ Manchesteun op 1♥ | 13–37 HCP | 4+ ♥ | Nee | `non-forcing` | — |
| `antw-4s-fit` | **4♠** | 4♠ Manchesteun op 1♠ | 13–37 HCP | 4+ ♠ | Nee | `non-forcing` | — |
| `antw-3h-limit` | **3♥** | 3♥ Inviterende steun op 1♥ | 10–12 HCP | 4+ ♥ | Nee | `inviterend` | — |
| `antw-3s-limit` | **3♠** | 3♠ Inviterende steun op 1♠ | 10–12 HCP | 4+ ♠ | Nee | `inviterend` | — |
| `antw-2h-steun` | **2♥** | 2♥ Enkelvoudige steun op 1♥ | 6–9 HCP | 3+ ♥ | Nee | `non-forcing` | — |
| `antw-2s-steun` | **2♠** | 2♠ Enkelvoudige steun op 1♠ | 6–9 HCP | 3+ ♠ | Nee | `non-forcing` | — |
| `jacoby-opener-3c-kort` | **3♣** | Opener 3♣ na Jacoby 2SA (singleton/renonce ♣) | — | ≤1 ♣ | Ja (`[A]`) | `manche-forcing` | — |
| `jacoby-opener-3d-kort` | **3♦** | Opener 3♦ na Jacoby 2SA (singleton/renonce ♦) | — | ≤1 ♦ | Ja (`[A]`) | `manche-forcing` | — |
| `jacoby-opener-3s-kort-na-1h` | **3♠** | Opener 3♠ na 1♥ - 2SA (singleton/renonce ♠) | — | ≤1 ♠ | Ja (`[A]`) | `manche-forcing` | — |
| `jacoby-opener-3h-kort-na-1s` | **3♥** | Opener 3♥ na 1♠ - 2SA (singleton/renonce ♥) | — | ≤1 ♥ | Ja (`[A]`) | `manche-forcing` | — |
| `jacoby-opener-3h-sterk-na-1h` | **3♥** | Opener 3♥ na 1♥ - 2SA (18+ HCP, geen kortte) | 18–22 HCP | — | Nee | `manche-forcing` | — |
| `jacoby-opener-3s-sterk-na-1s` | **3♠** | Opener 3♠ na 1♠ - 2SA (18+ HCP, geen kortte) | 18–22 HCP | — | Nee | `manche-forcing` | — |
| `jacoby-opener-3sa-midden` | **3SA** | Opener 3SA na Jacoby 2SA (15-17 HCP, geen kortte) | 15–17 HCP | — | Ja (`[A]`) | `manche-forcing` | — |
| `jacoby-opener-4h-min` | **4♥** | Opener 4♥ na 1♥ - 2SA (minimum, geen kortte) | — | — | Nee | `non-forcing` | — |
| `jacoby-opener-4s-min` | **4♠** | Opener 4♠ na 1♠ - 2SA (minimum, geen kortte) | — | — | Nee | `non-forcing` | — |
| `jacoby-resp-4sa-rkcb-1h` | **4SA** | Antwoorder 4SA RKCB na Jacoby 2SA-herbieding op 1♥ | — | 4+ ♥ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `jacoby-resp-4sa-rkcb-1s` | **4SA** | Antwoorder 4SA RKCB na Jacoby 2SA-herbieding op 1♠ | — | 4+ ♠ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `jacoby-resp-4h-signoff` | **4♥** | Antwoorder 4♥ afzwaai na Jacoby 2SA-herbieding op 1♥ | 13–37 HCP | 4+ ♥ | Nee | `non-forcing` | — |
| `jacoby-resp-4s-signoff` | **4♠** | Antwoorder 4♠ afzwaai na Jacoby 2SA-herbieding op 1♠ | 13–37 HCP | 4+ ♠ | Nee | `non-forcing` | — |
| `major-splinter-opener-4sa-na-1h` | **4SA** | Opener 4SA RKCB na Splinter op 1♥ (15+ HCP) | 15–37 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `major-splinter-opener-4c-cue-na-1h-3s` | **4♣** | Opener 4♣ controlebod na 3♠-splinter op 1♥ (13–16 HCP, geen verspilde ♠-honneurs) | 13–16 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `major-splinter-opener-4d-cue-na-1h-splinter` | **4♦** | Opener 4♦ controlebod na 3♠/4♣-splinter op 1♥ (13–16 HCP, geen verspilde honneurs) | 13–16 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `major-splinter-opener-5c-cue-na-1h-4d` | **5♣** | Opener 5♣ controlebod na 4♦-splinter op 1♥ (13–16 HCP, geen verspilde ♦-honneurs) | 13–16 HCP | 6+ ♥ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `major-splinter-resp-6h-na-5c-cue` | **6♥** | Antwoorder 6♥ na 5♣ controlebod op splinter (3+ keycards of 2+ met troefvrouw) | 11–16 HCP | 4+ ♥ | Nee | `non-forcing` | — |
| `major-splinter-resp-5h-afwijzing-na-5c-cue` | **5♥** | Antwoorder 5♥ afzwaai na 5♣ controlebod op splinter (minimum) | 10–15 HCP | 4+ ♥ | Nee | `non-forcing` | — |
| `major-splinter-opener-4h-na-1h` | **4♥** | Opener 4♥ na Splinter op 1♥ (12–14 HCP) | 8–14 HCP | — | Nee | `non-forcing` | — |
| `major-splinter-opener-4sa-na-1s` | **4SA** | Opener 4SA RKCB na Splinter op 1♠ (15+ HCP) | 15–37 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `major-splinter-opener-4d-cue-na-1s-4c` | **4♦** | Opener 4♦ controlebod na 4♣-splinter op 1♠ (13–16 HCP, geen verspilde ♣-honneurs) | 13–16 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `major-splinter-opener-4h-cue-na-1s-splinter` | **4♥** | Opener 4♥ controlebod na 4♣/4♦-splinter op 1♠ (13–16 HCP, geen verspilde honneurs) | 13–16 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `major-splinter-opener-5c-cue-na-1s-4dh` | **5♣** | Opener 5♣ controlebod na 4♦/4♥-splinter op 1♠ (13–16 HCP, geen verspilde honneurs) | 13–16 HCP | 6+ ♠ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `major-splinter-resp-6s-na-5cd-cue` | **6♠** | Antwoorder 6♠ na 5♣/5♦ controlebod op splinter (3+ keycards of 2+ met troefvrouw) | 11–16 HCP | 4+ ♠ | Nee | `non-forcing` | — |
| `major-splinter-resp-5s-afwijzing-na-5cd-cue` | **5♠** | Antwoorder 5♠ afzwaai na 5♣/5♦ controlebod op splinter (minimum) | 10–15 HCP | 4+ ♠ | Nee | `non-forcing` | — |
| `major-splinter-resp-4h-signoff-na-4cue` | **4♥** | Antwoorder 4♥ afzwaai na 4♣/4♦ controlebod op splinter op 1♥ (minimum) | 10–13 HCP | 4+ ♥ | Nee | `non-forcing` | — |
| `major-splinter-resp-4s-signoff-na-4cue` | **4♠** | Antwoorder 4♠ afzwaai na 4♦/4♥ controlebod op splinter op 1♠ (minimum) | 10–13 HCP | 4+ ♠ | Nee | `non-forcing` | — |
| `major-splinter-opener-4s-na-1s` | **4♠** | Opener 4♠ na Splinter op 1♠ (12–14 HCP) | 8–14 HCP | — | Nee | `non-forcing` | — |
| `major-splinter-resp-4sa-rkcb-na-4cue-1h` | **4SA** | Antwoorder 4SA RKCB na 4♣/4♦ controlebod op splinter op 1♥ (3+ keycards of 2+ met ♥V) | 11–16 HCP | 4+ ♥ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `major-splinter-resp-4sa-rkcb-na-4cue-1s` | **4SA** | Antwoorder 4SA RKCB na 4♦/4♥ controlebod op splinter op 1♠ (3+ keycards of 2+ met ♠V) | 11–16 HCP | 4+ ♠ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `comp-resp-3h-na-unusual-2sa` | **3♥** | Antwoorder 3♥ Competitief na 1♥ – (2SA Unusual) (6–11 HCP, 4+ ♥) | 6–11 HCP | 4+ ♥ | Nee | `non-forcing` | — |
| `comp-resp-4h-na-unusual-2sa` | **4♥** | Antwoorder 4♥ Manchesteun na 1♥ – (2SA Unusual) (12+ HCP, 4+ ♥) | 12–37 HCP | 4+ ♥ | Nee | `non-forcing` | — |
| `comp-resp-3s-na-unusual-2sa` | **3♠** | Antwoorder 3♠ Competitief na 1♠ – (2SA Unusual) (6–11 HCP, 4+ ♠) | 6–11 HCP | 4+ ♠ | Nee | `non-forcing` | — |
| `comp-resp-4s-na-unusual-2sa` | **4♠** | Antwoorder 4♠ Manchesteun na 1♠ – (2SA Unusual) (12+ HCP, 4+ ♠) | 12–37 HCP | 4+ ♠ | Nee | `non-forcing` | — |
| `comp-opener-slem-4sa-na-unusual-2sa-3h` | **4SA** | Opener 4SA RKCB na 1♥ – (2SA Unusual) – 3♥ (6+ ♥, renonce in lage kleur, 3+ Azen) | 14–37 HCP | 6+ ♥ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `comp-opener-accept-3h-4h-na-unusual-2sa` | **4♥** | Opener 4♥ Acceptatie na 1♥ – (2♥/2SA) – 3♥ (14+ HCP of 6+ ♥ met kortheid) | — | — | Nee | `non-forcing` | — |

#### `bergen-raises` — Bergen Raises (3♣/3♦/3♥/3♠) + Jacoby 2SA

- **NBB-herkomst / Kader:** Wedstrijdbridge (Bergen Raises 3♣/3♦ + 3M preëmptief + Jacoby 2SA)
- **Categorie:** Antwoorden & Herbiedingen
- **Standaard actief in basisprofiel:** Nee (optioneel inschakelbaar)
- **Exclusieve groep:** `major-raises`
- **Wederzijds conflict met:** `major-raises-standaard`
- **Beschrijving:** 2♥/2♠ (6-9 HCP, 3-krt), 3♣ (7-9 HCP, 4-krt steun), 3♦ (10-12 HCP, 4-krt limit raise), 3♥/3♠ preëmptief (0-6 HCP, 4-krt) en Jacoby 2SA (13+ MF)

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `bergen-splinter-4c-na-1h` | **4♣** | Bergen/Splinter 4♣ na 1♥ (singleton/renonce ♣) | 12–16 HCP | 4+ ♥ · ≤1 ♣ | Ja (`[A]`) | `manche-forcing` | — |
| `bergen-splinter-4d-na-1h` | **4♦** | Bergen/Splinter 4♦ na 1♥ (singleton/renonce ♦) | 12–16 HCP | 4+ ♥ · ≤1 ♦ | Ja (`[A]`) | `manche-forcing` | — |
| `bergen-splinter-3s-na-1h` | **3♠** | Bergen/Splinter 3♠ na 1♥ (singleton/renonce ♠) | 12–16 HCP | 4+ ♥ · ≤1 ♠ | Ja (`[A]`) | `manche-forcing` | — |
| `bergen-splinter-4c-na-1s` | **4♣** | Bergen/Splinter 4♣ na 1♠ (singleton/renonce ♣) | 12–16 HCP | 4+ ♠ · ≤1 ♣ | Ja (`[A]`) | `manche-forcing` | — |
| `bergen-splinter-4d-na-1s` | **4♦** | Bergen/Splinter 4♦ na 1♠ (singleton/renonce ♦) | 12–16 HCP | 4+ ♠ · ≤1 ♦ | Ja (`[A]`) | `manche-forcing` | — |
| `bergen-splinter-4h-na-1s` | **4♥** | Bergen/Splinter 4♥ na 1♠ (singleton/renonce ♥) | 12–16 HCP | 4+ ♠ · ≤1 ♥ | Ja (`[A]`) | `manche-forcing` | — |
| `bergen-jacoby-2sa-na-1h` | **2SA** | Jacoby 2SA na 1♥ (4+ steun, mancheforcing) | 13–37 HCP | 4+ ♥ | Ja (`[A]`) | `manche-forcing` | — |
| `bergen-jacoby-2sa-na-1s` | **2SA** | Jacoby 2SA na 1♠ (4+ steun, mancheforcing) | 13–37 HCP | 4+ ♠ | Ja (`[A]`) | `manche-forcing` | — |
| `bergen-3c-zwak-na-1h` | **3♣** | Bergen 3♣ na 1♥ (zwak 4-kaart steun, 7-9 HCP) | 7–9 HCP | 4+ ♥ | Ja (`[A]`) | `non-forcing` | — |
| `bergen-3c-zwak-na-1s` | **3♣** | Bergen 3♣ na 1♠ (zwak 4-kaart steun, 7-9 HCP) | 7–9 HCP | 4+ ♠ | Ja (`[A]`) | `non-forcing` | — |
| `bergen-3d-inv-na-1h` | **3♦** | Bergen 3♦ na 1♥ (inviterend 4-kaart steun, 10-12 HCP) | 10–12 HCP | 4+ ♥ | Ja (`[A]`) | `inviterend` | — |
| `bergen-3d-inv-na-1s` | **3♦** | Bergen 3♦ na 1♠ (inviterend 4-kaart steun, 10-12 HCP) | 10–12 HCP | 4+ ♠ | Ja (`[A]`) | `inviterend` | — |
| `bergen-3h-preempt` | **3♥** | Bergen 3♥ preëmptief op 1♥ (0-6 HCP, 4+ ♥) | 0–6 HCP | 4+ ♥ | Ja (`[A]`) | `non-forcing` | — |
| `bergen-3s-preempt` | **3♠** | Bergen 3♠ preëmptief op 1♠ (0-6 HCP, 4+ ♠) | 0–6 HCP | 4+ ♠ | Ja (`[A]`) | `non-forcing` | — |
| `bergen-2h-steun` | **2♥** | 2♥ Steun op 1♥ (3-kaart ♥, 6-9 HCP) | 6–9 HCP | 3 ♥ | Nee | `non-forcing` | — |
| `bergen-2s-steun` | **2♠** | 2♠ Steun op 1♠ (3-kaart ♠, 6-9 HCP) | 6–9 HCP | 3 ♠ | Nee | `non-forcing` | — |
| `bergen-opener-4h-na-3c` | **4♥** | Opener 4♥ na Bergen 1♥ - 3♣ (16+ HCP) | 16–22 HCP | — | Nee | `non-forcing` | — |
| `bergen-opener-3h-na-3c` | **3♥** | Opener 3♥ sign-off na Bergen 1♥ - 3♣ | — | — | Nee | `non-forcing` | — |
| `bergen-opener-4s-na-3c` | **4♠** | Opener 4♠ na Bergen 1♠ - 3♣ (16+ HCP) | 16–22 HCP | — | Nee | `non-forcing` | — |
| `bergen-opener-3s-na-3c` | **3♠** | Opener 3♠ sign-off na Bergen 1♠ - 3♣ | — | — | Nee | `non-forcing` | — |
| `bergen-opener-4h-na-3d` | **4♥** | Opener 4♥ na Bergen 1♥ - 3♦ (14+ HCP of Zar >= 27) | — | — | Nee | `non-forcing` | — |
| `bergen-opener-3h-na-3d` | **3♥** | Opener 3♥ minimum na Bergen 1♥ - 3♦ | — | — | Nee | `non-forcing` | — |
| `bergen-opener-4s-na-3d` | **4♠** | Opener 4♠ na Bergen 1♠ - 3♦ (14+ HCP of Zar >= 27) | — | — | Nee | `non-forcing` | — |
| `bergen-opener-3s-na-3d` | **3♠** | Opener 3♠ minimum na Bergen 1♠ - 3♦ | — | — | Nee | `non-forcing` | — |
| `bergen-jacoby-opener-3c-kort` | **3♣** | Opener 3♣ na Jacoby 2SA (singleton/renonce ♣) | — | ≤1 ♣ | Ja (`[A]`) | `manche-forcing` | — |
| `bergen-jacoby-opener-3d-kort` | **3♦** | Opener 3♦ na Jacoby 2SA (singleton/renonce ♦) | — | ≤1 ♦ | Ja (`[A]`) | `manche-forcing` | — |
| `bergen-jacoby-opener-3sa-midden` | **3SA** | Opener 3SA na Jacoby 2SA (15-17 HCP, geen kortte) | 15–17 HCP | — | Ja (`[A]`) | `manche-forcing` | — |
| `bergen-jacoby-opener-4h-min` | **4♥** | Opener 4♥ na 1♥ - 2SA (minimum, geen kortte) | — | — | Nee | `non-forcing` | — |
| `bergen-jacoby-opener-4s-min` | **4♠** | Opener 4♠ na 1♠ - 2SA (minimum, geen kortte) | — | — | Nee | `non-forcing` | — |
| `bergen-jacoby-resp-4sa-rkcb-1h` | **4SA** | Antwoorder 4SA RKCB na Jacoby 2SA-herbieding op 1♥ | — | 4+ ♥ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `bergen-jacoby-resp-4sa-rkcb-1s` | **4SA** | Antwoorder 4SA RKCB na Jacoby 2SA-herbieding op 1♠ | — | 4+ ♠ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `bergen-jacoby-resp-4h-signoff` | **4♥** | Antwoorder 4♥ afzwaai na Jacoby 2SA-herbieding op 1♥ | 13–37 HCP | 4+ ♥ | Nee | `non-forcing` | — |
| `bergen-jacoby-resp-4s-signoff` | **4♠** | Antwoorder 4♠ afzwaai na Jacoby 2SA-herbieding op 1♠ | 13–37 HCP | 4+ ♠ | Nee | `non-forcing` | — |

#### `checkback-uit` — Natuurlijk na 1x – 1y – 1SA (Geen Checkback)

- **NBB-herkomst / Kader:** NBB Biedermeijer Groen (Natuurlijk vervolg na 1SA-herbieding)
- **Categorie:** Antwoorden & Herbiedingen
- **Standaard actief in basisprofiel:** Ja
- **Exclusieve groep:** `checkback-1sa`
- **Wederzijds conflict met:** `checkback-nmf`, `xy-sa`, `roudi`
- **Beschrijving:** Natuurlijke herbiedingen door antwoorder na 1SA-herbieding van openaar (zonder kunstmatig 2♣/2♦ Checkback)

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `checkback-uit-4h-gf` | **4♥** | Natuurlijk 4♥ na 1x - 1♥ - 1SA | 12–15 HCP | 6+ ♥ | Nee | `non-forcing` | — |
| `checkback-uit-4s-gf` | **4♠** | Natuurlijk 4♠ na 1x - 1♠ - 1SA | 12–15 HCP | 6+ ♠ | Nee | `non-forcing` | — |
| `checkback-uit-3h-slem` | **3♥** | Slempoging 3♥ na 1x – 1♥ – 1SA (16+ HCP, 6+ ♥) | 16–37 HCP | 6+ ♥ | Nee | `manche-forcing` | — |
| `checkback-uit-3s-slem` | **3♠** | Slempoging 3♠ na 1x – 1♠ – 1SA (16+ HCP, 6+ ♠) | 16–37 HCP | 6+ ♠ | Nee | `manche-forcing` | — |
| `checkback-uit-opener-4d-cue-na-3h` | **4♦** | Opener 4♦ controlebod na 1x – 1♥ – 1SA – 3♥ (3+ ♥, ♦A/H) | 12–14 HCP | 3+ ♥ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `checkback-uit-opener-4h-na-3h` | **4♥** | Opener 4♥ na 1x – 1♥ – 1SA – 3♥ (3+ ♥ steun) | — | 3+ ♥ | Nee | `non-forcing` | — |
| `checkback-uit-opener-3sa-na-3hs` | **3SA** | Opener 3SA na 1x – 1♥/1♠ – 1SA – 3♥/3♠ (geen 3-kaart steun) | — | — | Nee | `non-forcing` | — |
| `checkback-uit-3h-inv` | **3♥** | Natuurlijk inviterend 3♥ na 1x - 1♥ - 1SA | 10–11 HCP | 6+ ♥ | Nee | `inviterend` | — |
| `checkback-uit-3s-inv` | **3♠** | Natuurlijk inviterend 3♠ na 1x - 1♠ - 1SA | 10–11 HCP | 6+ ♠ | Nee | `inviterend` | — |

#### `checkback-nmf` — New Minor Forcing (NMF 2♣ / 2♦)

- **NBB-herkomst / Kader:** NBB Biedermeijer Blauw (Checkback Stayman / New Minor Forcing 2♣)
- **Categorie:** Antwoorden & Herbiedingen
- **Standaard actief in basisprofiel:** Nee (optioneel inschakelbaar)
- **Exclusieve groep:** `checkback-1sa`
- **Wederzijds conflict met:** `checkback-uit`, `xy-sa`, `roudi`
- **Beschrijving:** Kunstmatig bod in de ongeboden lage kleur (11+ HCP) om te vragen naar 3-kaart steun in antwoorders hoge kleur of een tweede 4-kaart hoog

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `nmf-2d-na-1c-1m-1sa` | **2♦** | New Minor Forcing 2♦ na 1♣ - 1♥/1♠ - 1SA | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `nmf-2c-na-1dh-1m-1sa` | **2♣** | New Minor Forcing 2♣ na 1♦/1♥ - 1♥/1♠ - 1SA | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `nmf-opener-2h-steun` | **2♥** | Opener 2♥ (3-kaart steun) na NMF | — | 3+ ♥ | Nee | `non-forcing` | — |
| `nmf-opener-2s-steun` | **2♠** | Opener 2♠ (3-kaart steun) na NMF | — | 3+ ♠ | Nee | `non-forcing` | — |
| `nmf-opener-2h-4krt-na-1s` | **2♥** | Opener 2♥ (4-kaart ♥) na 1♠ en NMF | — | 4+ ♥ · ≤2 ♠ | Nee | `non-forcing` | — |
| `nmf-opener-2s-4krt-na-1h` | **2♠** | Opener 2♠ (4-kaart ♠) na 1♥ en NMF | — | 4+ ♠ · ≤2 ♥ | Nee | `non-forcing` | — |
| `nmf-opener-3sa-max` | **3SA** | Opener 3SA (maximum zonder fit) na NMF | — | — | Nee | `non-forcing` | — |
| `nmf-opener-2sa-min` | **2SA** | Opener 2SA (minimum zonder fit) na NMF | — | — | Nee | `non-forcing` | — |
| `nmf-resp-4h-na-2d-ontkenning` | **4♥** | Antwoorder 4♥ na Checkback/NMF – 2♦/2SA (6+ ♥, manche) | — | 6+ ♥ | Nee | `non-forcing` | — |
| `nmf-resp-4s-na-2d-ontkenning` | **4♠** | Antwoorder 4♠ na Checkback/NMF – 2♦/2SA (6+ ♠, manche) | — | 6+ ♠ | Nee | `non-forcing` | — |
| `nmf-resp-3sa-na-2d-ontkenning` | **3SA** | Antwoorder 3SA na Checkback/NMF – 2♦/2SA (manche zonder fit) | — | — | Nee | `non-forcing` | — |
| `nmf-resp-2h-na-2d-ontkenning` | **2♥** | Antwoorder 2♥ na Checkback – 2♦ (10–11 HCP, 6+ ♥) | 10–11 HCP | 6+ ♥ | Nee | `non-forcing` | — |
| `nmf-resp-2s-na-2d-ontkenning` | **2♠** | Antwoorder 2♠ na Checkback – 2♦ (10–11 HCP, 6+ ♠) | 10–11 HCP | 6+ ♠ | Nee | `non-forcing` | — |
| `nmf-resp-2sa-na-2d-ontkenning` | **2SA** | Antwoorder 2SA na Checkback – 2♦ (10–11 HCP, invitatie) | 10–11 HCP | — | Nee | `non-forcing` | — |
| `nmf-resp-4h-na-fit` | **4♥** | Antwoorder 4♥ na Checkback/NMF – 2♥ (fit gevonden, manche) | — | 4+ ♥ | Nee | `non-forcing` | — |
| `nmf-resp-4s-na-fit` | **4♠** | Antwoorder 4♠ na Checkback/NMF – 2♠ (fit gevonden, manche) | — | 4+ ♠ | Nee | `non-forcing` | — |
| `nmf-resp-3h-invite-na-fit` | **3♥** | Antwoorder 3♥ Invitatie na Checkback/NMF – 2♥ (fit gevonden) | — | 4+ ♥ | Nee | `inviterend` | — |
| `nmf-resp-3s-invite-na-fit` | **3♠** | Antwoorder 3♠ Invitatie na Checkback/NMF – 2♠ (fit gevonden) | — | 4+ ♠ | Nee | `inviterend` | — |
| `nmf-opener-accept-3h-4h` | **4♥** | Opener 4♥ Acceptatie na Checkback/NMF – 2♥ – 3♥ (maximum) | — | — | Nee | `non-forcing` | — |
| `nmf-opener-accept-3s-4s` | **4♠** | Opener 4♠ Acceptatie na Checkback/NMF – 2♠ – 3♠ (maximum) | — | — | Nee | `non-forcing` | — |
| `nmf-opener-pas-3h-min` | **Pas** | Opener Pas na Checkback/NMF – 2♥ – 3♥ (minimum / vlak 4-3-3-3) | — | — | Nee | `non-forcing` | — |
| `nmf-opener-pas-3s-min` | **Pas** | Opener Pas na Checkback/NMF – 2♠ – 3♠ (minimum / vlak 4-3-3-3) | — | — | Nee | `non-forcing` | — |

#### `xy-sa` — XY-SA Conventie (2♣ Relais / 2♦ MF)

- **NBB-herkomst / Kader:** NBB Biedermeijer Rood / Wedstrijdbridge (XY-SA / Two-Way Checkback 2♣ & 2♦)
- **Categorie:** Antwoorden & Herbiedingen
- **Standaard actief in basisprofiel:** Nee (optioneel inschakelbaar)
- **Exclusieve groep:** `checkback-1sa`
- **Wederzijds conflict met:** `checkback-uit`, `checkback-nmf`, `roudi`
- **Beschrijving:** Na 1x–1y–1SA: 2♣ is verplicht 2♦-relais voor inviterende handen (10-11 HCP) of ♦ sign-off; 2♦ is kunstmatig mancheforcing (12+ HCP)

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `xy-sa-2d-gf` | **2♦** | XY-SA 2♦ Kunstmatig Mancheforcing na 1x - 1y - 1SA | 12–37 HCP | — | Ja (`[A]`) | `manche-forcing` | — |
| `xy-sa-2c-relais` | **2♣** | XY-SA 2♣ Relais naar 2♦ (alle invitaties 10-11 of ♦ sign-off) | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `xy-sa-opener-2d-relais` | **2♦** | XY-SA Opener 2♦ verplicht relaisbod na 2♣ | — | — | Ja (`[A]`) | `non-forcing` | — |
| `xy-sa-opener-2h-na-2d-gf` | **2♥** | XY-SA Opener 2♥ na 2♦ (3-krt ♥ steun of 4-krt ♥) | — | — | Nee | `manche-forcing` | — |
| `xy-sa-opener-2s-na-2d-gf` | **2♠** | XY-SA Opener 2♠ na 2♦ (3-krt ♠ steun of 4-krt ♠) | — | — | Nee | `manche-forcing` | — |
| `xy-sa-opener-2sa-na-2d-gf` | **2SA** | XY-SA Opener 2SA na 2♦ (geen steun/hoog) | — | — | Nee | `manche-forcing` | — |
| `xy-sa-resp-4h-na-2d-2sa` | **4♥** | XY-SA Antwoorder 4♥ na 2♦ – 2SA (6+ ♥) | — | 6+ ♥ | Nee | `non-forcing` | — |
| `xy-sa-resp-4s-na-2d-2sa` | **4♠** | XY-SA Antwoorder 4♠ na 2♦ – 2SA (6+ ♠) | — | 6+ ♠ | Nee | `non-forcing` | — |
| `xy-sa-resp-3sa-na-2d-2sa` | **3SA** | XY-SA Antwoorder 3SA na 2♦ – 2SA (manche) | — | — | Nee | `non-forcing` | — |
| `xy-sa-resp-4h-na-2d-2h` | **4♥** | XY-SA Antwoorder 4♥ na 2♦ – 2♥ (fit gevonden) | — | 4+ ♥ | Nee | `non-forcing` | — |
| `xy-sa-resp-4s-na-2d-2s` | **4♠** | XY-SA Antwoorder 4♠ na 2♦ – 2♠ (fit gevonden) | — | 4+ ♠ | Nee | `non-forcing` | — |

#### `roudi` — Roudi 2♣ (Franse Checkback na 1x – 1y – 1SA)

- **NBB-herkomst / Kader:** Frans SEF (Roudi 2♣ Checkback na 1x – 1♥/1♠ – 1SA)
- **Categorie:** Antwoorden & Herbiedingen
- **Standaard actief in basisprofiel:** Nee (optioneel inschakelbaar)
- **Exclusieve groep:** `checkback-1sa`
- **Wederzijds conflict met:** `checkback-uit`, `checkback-nmf`, `xy-sa`
- **Beschrijving:** Franse Checkback na 1x – 1♥/1♠ – 1SA: antwoorder vraagt met 2♣ (alert, 11+ HCP). Openaar toont 2♦ (12–13, geen fit), 2♥ (12–13, 3+ fit), 2♠ (14 max, 3+ fit) of 2SA (14 max, geen fit).

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `roudi-2c-vraag` | **2♣** | Roudi 2♣ na 1x – 1♥/1♠ – 1SA (11+ HCP) | 11–37 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `roudi-opener-2d-min-geen-fit` | **2♦** | Roudi Opener 2♦ (12–13 HCP, zonder 3-kaart fit) | 12–13 HCP | — | Ja (`[A]`) | `non-forcing` | — |
| `roudi-opener-2h-min-fit` | **2♥** | Roudi Opener 2♥ (12–13 HCP, 3+ kaart fit) | 12–13 HCP | — | Ja (`[A]`) | `non-forcing` | — |
| `roudi-opener-2s-max-fit` | **2♠** | Roudi Opener 2♠ (14 HCP maximum, 3+ kaart fit) | 14–14 HCP | — | Ja (`[A]`) | `inviterend` | — |
| `roudi-opener-2sa-max-geen-fit` | **2SA** | Roudi Opener 2SA (14 HCP maximum, zonder fit) | 14–14 HCP | — | Ja (`[A]`) | `inviterend` | — |

#### `drury` — Drury (3e/4e-hand steun op 1♥ / 1♠)

- **NBB-herkomst / Kader:** Internationaal / Wedstrijdbridge (Two-Way & Enkelvoudige Drury na 3e/4e-hand 1♥/1♠)
- **Categorie:** Antwoorden & Herbiedingen
- **Standaard actief in basisprofiel:** Nee (optioneel inschakelbaar)
- **Exclusieve groep:** `drury`
- **Wederzijds conflict met:** Geen
- **Beschrijving:** Na een 3e- of 4e-hand opening 1♥/1♠ vraagt de gepaste partner met 10–11 HCP en fit of openaar volwaardig is (Two-Way: 2♣ = 3-kaart, 2♦ = 4+ kaart; Enkelvoudig: 2♣ = 3+ kaart). Openaar herbiedt 2♥/2♠ met een lichte opening (10–12 HCP) of biedt direct 4♥/4♠ (13+ HCP).
- **Instelbare sub-opties:**
  - `variant` (*Drury-variant*): keuzes `[enkelvoudig, two-way]`, standaard = `"two-way"`

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `drury-2c-enkelvoudig` | **2♣** | Drury Enkelvoudig 2♣ (3+ kaart steun, 10–11 HCP in 3e/4e hand) | 10–11 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | `variant=enkelvoudig` |
| `drury-2c-two-way-3krt` | **2♣** | Two-Way Drury 2♣ (exact 3-kaart steun, 10–11 HCP in 3e/4e hand) | 10–11 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | `variant=two-way` |
| `drury-2d-two-way-4krt` | **2♦** | Two-Way Drury 2♦ (4+ kaart steun, 10–11 HCP in 3e/4e hand) | 10–11 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | `variant=two-way` |
| `drury-opener-2h-min` | **2♥** | Drury Openaar Herbieding: 2♥ Minimum (10–12 HCP) | 10–12 HCP | — | Ja (`[A]`) | `non-forcing` | — |
| `drury-opener-2s-min` | **2♠** | Drury Openaar Herbieding: 2♠ Minimum (10–12 HCP) | 10–12 HCP | — | Ja (`[A]`) | `non-forcing` | — |
| `drury-opener-4h-accept` | **4♥** | Drury Openaar Herbieding: 4♥ Manche (13+ HCP) | 13–37 HCP | — | Nee | `non-forcing` | — |
| `drury-opener-4s-accept` | **4♠** | Drury Openaar Herbieding: 4♠ Manche (13+ HCP) | 13–37 HCP | — | Nee | `non-forcing` | — |

#### `transfer-walsh-1c` — Transfer Walsh na 1♣ ("Amersfoort")

- **NBB-herkomst / Kader:** Moderne Nederlandse / Internationale Standaard (Transfer Walsh na 1♣ — o.a. Amersfoort: 1♦ = 4+ ♥, 1♥ = 4+ ♠, 1♠ = geen 4-krt hoog)
- **Categorie:** Antwoorden & Herbiedingen
- **Standaard actief in basisprofiel:** Nee (optioneel inschakelbaar)
- **Exclusieve groep:** `transfer-walsh-1c`
- **Wederzijds conflict met:** Geen
- **Beschrijving:** Transfer-antwoorden na 1♣: 1♦ (alert) = 4+ ♥; 1♥ (alert) = 4+ ♠; 1♠ (alert) = geen 4-krt hoog (6–11 HCP). Openaar accepteert 1♥/1♠ met 2–3 kaart (12–14 HCP), steunt op 2/3-niveau met 4-kaart fit of biedt 1SA (alert) met 18–19 HCP gebalanceerd.

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `tw1c-antw-1d-transfer-h` | **1♦** | Transfer Walsh 1♦ na 1♣ (4+ ♥, 6+ HCP) | 6–37 HCP | 4+ ♥ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `tw1c-antw-1h-transfer-s` | **1♥** | Transfer Walsh 1♥ na 1♣ (4+ ♠, 6+ HCP) | 6–37 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `tw1c-antw-1s-geen-hoog` | **1♠** | Transfer Walsh 1♠ na 1♣ (geen 4-kaart hoog, 6–11 HCP) | 6–11 HCP | ≤3 ♥ · ≤3 ♠ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `tw1c-rebid-1d-3h-fit-inv` | **3♥** | Transfer Walsh Herbieding: 3♥ na 1♣ – 1♦ (4-kaart ♥, 15–17 HCP) | 15–17 HCP | 4+ ♥ | Nee | `inviterend` | — |
| `tw1c-rebid-1d-2h-fit-min` | **2♥** | Transfer Walsh Herbieding: 2♥ na 1♣ – 1♦ (4-kaart ♥, 12–14 HCP) | 12–14 HCP | 4+ ♥ | Nee | `non-forcing` | — |
| `tw1c-rebid-1d-1sa-18-19` | **1SA** | Transfer Walsh Herbieding: 1SA na 1♣ – 1♦ (18–19 HCP gebalanceerd) | 18–19 HCP | ≤3 ♥ | Ja (`[A]`) | `non-forcing` | — |
| `tw1c-rebid-1d-1h-accept` | **1♥** | Transfer Walsh Herbieding: 1♥ na 1♣ – 1♦ (acceptatie, 2–3 ♥, 12–14 HCP) | 12–14 HCP | 2–3 ♥ | Nee | `non-forcing` | — |
| `tw1c-rebid-1h-3s-fit-inv` | **3♠** | Transfer Walsh Herbieding: 3♠ na 1♣ – 1♥ (4-kaart ♠, 15–17 HCP) | 15–17 HCP | 4+ ♠ | Nee | `inviterend` | — |
| `tw1c-rebid-1h-2s-fit-min` | **2♠** | Transfer Walsh Herbieding: 2♠ na 1♣ – 1♥ (4-kaart ♠, 12–14 HCP) | 12–14 HCP | 4+ ♠ | Nee | `non-forcing` | — |
| `tw1c-rebid-1h-1sa-18-19` | **1SA** | Transfer Walsh Herbieding: 1SA na 1♣ – 1♥ (18–19 HCP gebalanceerd) | 18–19 HCP | ≤3 ♠ | Ja (`[A]`) | `non-forcing` | — |
| `tw1c-rebid-1h-1s-accept` | **1♠** | Transfer Walsh Herbieding: 1♠ na 1♣ – 1♥ (acceptatie, 2–3 ♠, 12–14 HCP) | 12–14 HCP | 2–3 ♠ | Nee | `non-forcing` | — |

#### `twee-over-een-gf` — 2/1 Mancheforcing & Jacoby 2SA

- **NBB-herkomst / Kader:** Moderne 2/1 Standaard & Acol 2-over-1 (2-over-1 MF of 1-ronde forcing 10+, 1SA forcing/semi-forcing & Jacoby 2SA)
- **Categorie:** Antwoorden & Herbiedingen
- **Standaard actief in basisprofiel:** Nee (optioneel inschakelbaar)
- **Exclusieve groep:** `twee-over-een-gf`
- **Wederzijds conflict met:** Geen
- **Beschrijving:** Na 1♥/1♠: antwoorden op 2-niveau (2♣/2♦/2♥) zijn direct mancheforcing (12+ HCP); 1SA-antwoord (6–11 HCP) is instelbaar als forcing of semi-forcing; 2SA (Jacoby, alert) toont 4+ fit en 12+ HCP MF met kortheid-/kracht-herbiedingen.
- **Instelbare sub-opties:**
  - `kracht` (*Kracht 2-over-1 antwoord*): keuzes `[manche-forcing, 1-ronde-forcing]`, standaard = `"manche-forcing"`
  - `eenSaAntwoord` (*1SA-antwoord op 1♥ / 1♠*): keuzes `[semi-forcing, forcing]`, standaard = `"semi-forcing"`

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `2o1-1hs-2sa-jacoby` | **2SA** | 2/1 Jacoby 2SA na 1♥/1♠ (4+ fit, 12+ HCP, MF) | 12–37 HCP | — | Ja (`[A]`) | `manche-forcing` | — |
| `2o1-1s-2h-gf` | **2♥** | 2/1 Mancheforcing 2♥ na 1♠ (5+ ♥, 12+ HCP) | 12–37 HCP | 5+ ♥ · ≤3 ♠ | Nee | `manche-forcing` | — |
| `2o1-1s-2d-gf` | **2♦** | 2/1 Mancheforcing 2♦ na 1♠ (4+ ♦, 12+ HCP) | 12–37 HCP | 4+ ♦ · ≤4 ♥ · ≤3 ♠ | Nee | `manche-forcing` | — |
| `2o1-1s-2c-gf` | **2♣** | 2/1 Mancheforcing 2♣ na 1♠ (4+ ♣, 12+ HCP) | 12–37 HCP | 4+ ♣ · ≤4 ♥ · ≤3 ♠ | Nee | `manche-forcing` | — |
| `2o1-1h-2d-gf` | **2♦** | 2/1 Mancheforcing 2♦ na 1♥ (4+ ♦, 12+ HCP) | 12–37 HCP | 4+ ♦ · ≤3 ♥ · ≤3 ♠ | Nee | `manche-forcing` | — |
| `2o1-1h-2c-gf` | **2♣** | 2/1 Mancheforcing 2♣ na 1♥ (4+ ♣, 12+ HCP) | 12–37 HCP | 4+ ♣ · ≤3 ♥ · ≤3 ♠ | Nee | `manche-forcing` | — |
| `2o1-1hs-1sa` | **1SA** | 2/1 Forcing 1SA na 1♥/1♠ (6–11 HCP) | 6–11 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | `eenSaAntwoord=forcing` |
| `2o1-1hs-1sa-semi` | **1SA** | 2/1 Semi-forcing 1SA na 1♥/1♠ (6–11 HCP) | 6–11 HCP | — | Nee | `non-forcing` | `eenSaAntwoord=semi-forcing` |
| `2o1-jacoby-rebid-3c-kort` | **3♣** | 2/1 Jacoby Herbieding: 3♣ (singleton/renonce ♣, 12–17 HCP) | 12–17 HCP | ≤1 ♣ | Ja (`[A]`) | `manche-forcing` | — |
| `2o1-jacoby-rebid-3d-kort` | **3♦** | 2/1 Jacoby Herbieding: 3♦ (singleton/renonce ♦, 12–17 HCP) | 12–17 HCP | ≤1 ♦ | Ja (`[A]`) | `manche-forcing` | — |
| `2o1-jacoby-rebid-3h-kort` | **3♥** | 2/1 Jacoby Herbieding: 3♥ na 1♠ (singleton/renonce ♥, 12–17 HCP) | 12–17 HCP | ≤1 ♥ | Ja (`[A]`) | `manche-forcing` | — |
| `2o1-jacoby-rebid-3s-kort` | **3♠** | 2/1 Jacoby Herbieding: 3♠ na 1♥ (singleton/renonce ♠, 12–17 HCP) | 12–17 HCP | ≤1 ♠ | Ja (`[A]`) | `manche-forcing` | — |
| `2o1-jacoby-rebid-3h-extra` | **3♥** | 2/1 Jacoby Herbieding: 3♥ (15+ HCP, zonder kortheid) | 15–37 HCP | 2+ ♣ · 2+ ♦ · 2+ ♠ | Nee | `manche-forcing` | — |
| `2o1-jacoby-rebid-3s-extra` | **3♠** | 2/1 Jacoby Herbieding: 3♠ (15+ HCP, zonder kortheid) | 15–37 HCP | 2+ ♣ · 2+ ♦ · 2+ ♥ | Nee | `manche-forcing` | — |
| `2o1-jacoby-rebid-4h-min` | **4♥** | 2/1 Jacoby Herbieding: 4♥ Minimum (12–14 HCP, zonder kortheid) | 12–14 HCP | 2+ ♣ · 2+ ♦ · 2+ ♠ | Nee | `non-forcing` | — |
| `2o1-jacoby-rebid-4s-min` | **4♠** | 2/1 Jacoby Herbieding: 4♠ Minimum (12–14 HCP, zonder kortheid) | 12–14 HCP | 2+ ♣ · 2+ ♦ · 2+ ♥ | Nee | `non-forcing` | — |

#### `derde-kleur-forcing` — 3e Kleur Forcing (na 1♣ – 1♥/1♠ – 2♣ / 1♠)

- **NBB-herkomst / Kader:** Frans SEF / Klassiek (3e Kleur Forcing 2♦ na 1♣ – 1♥/1♠ – 2♣ / 1♠)
- **Categorie:** Antwoorden & Herbiedingen
- **Standaard actief in basisprofiel:** Nee (optioneel inschakelbaar)
- **Exclusieve groep:** `derde-kleur-forcing`
- **Wederzijds conflict met:** Geen
- **Beschrijving:** Na 1♣ – 1♥/1♠ – 2♣ of 1♣ – 1♥ – 1♠ is het ongeboden 2♦-bod (11+ HCP, alert) 1 ronde forcing om naar 3-kaart hoge-kleur steun of een stop in de ongeboden kleur voor 2SA/3SA te vragen.

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `3k-forcing-2d-na-1c-1h-2c` | **2♦** | 3e Kleur Forcing 2♦ na 1♣ – 1♥ – 2♣ (11+ HCP) | 11–37 HCP | 4+ ♦ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `3k-forcing-2d-na-1c-1h-1s` | **2♦** | 3e Kleur Forcing 2♦ na 1♣ – 1♥ – 1♠ (11+ HCP) | 11–37 HCP | ≤3 ♠ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `3k-forcing-opener-steun-2h` | **2♥** | Opener 2♥ (3-kaart steun) na 3e Kleur Forcing 2♦ | — | 3+ ♥ | Nee | `forcing-1-ronde` | — |
| `3k-forcing-opener-steun-2s` | **2♠** | Opener 2♠ (3-kaart steun) na 3e Kleur Forcing 2♦ | — | 3+ ♠ | Nee | `forcing-1-ronde` | — |
| `3k-forcing-opener-2sa-stop` | **2SA** | Opener 2SA (stop in ongeboden kleur) na 3e Kleur Forcing 2♦ | 12–14 HCP | — | Nee | `non-forcing` | — |

#### `herbiedingen` — Herbiedingen Openaar & Antwoorder

- **NBB-herkomst / Kader:** NBB Biedermeijer Groen & Blauw (Standaard herbiedingen openaar & antwoorder)
- **Categorie:** Antwoorden & Herbiedingen
- **Standaard actief in basisprofiel:** Ja
- **Exclusieve groep:** Geen (vrij combineerbaar)
- **Wederzijds conflict met:** Geen
- **Beschrijving:** Vervolgbiedingen na 1-kleuropening en 1-over-1 / 2-over-1 antwoord

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `competitief-steun-2s-na-tussenbod` | **2♠** | Competitieve steun 2♠ na tussenbod | 6–10 HCP | 3+ ♠ | Nee | `non-forcing` | — |
| `competitief-steun-2h-na-tussenbod` | **2♥** | Competitieve steun 2♥ na tussenbod | 6–10 HCP | 3+ ♥ | Nee | `non-forcing` | — |
| `competitief-steun-2d-na-tussenbod` | **2♦** | Competitieve steun 2♦ na tussenbod | 6–10 HCP | 4+ ♦ · ≤3 ♥ · ≤3 ♠ | Nee | `non-forcing` | — |
| `competitief-steun-2c-na-tussenbod` | **2♣** | Competitieve steun 2♣ na tussenbod | 6–10 HCP | 4+ ♣ · ≤3 ♥ · ≤3 ♠ | Nee | `non-forcing` | — |
| `competitief-steun-2s-na-doublet` | **2♠** | Competitieve steun 2♠ na doublet | 6–9 HCP | 3+ ♠ | Nee | `non-forcing` | — |
| `competitief-steun-2h-na-doublet` | **2♥** | Competitieve steun 2♥ na doublet | 6–9 HCP | 3+ ♥ | Nee | `non-forcing` | — |
| `competitief-steun-4s-na-tussenbod` | **4♠** | Competitieve Manchesteun 4♠ na Tussenbod (13+ HCP, 8+ fit) | 13–37 HCP | — | Nee | `non-forcing` | — |
| `competitief-steun-3s-invite-na-tussenbod` | **3♠** | Competitieve Inviterende Steun 3♠ na Tussenbod (11–12 HCP, 8+ fit) | 11–12 HCP | — | Nee | `inviterend` | — |
| `competitief-steun-4h-na-tussenbod` | **4♥** | Competitieve Manchesteun 4♥ na Tussenbod (13+ HCP, 8+ fit) | 13–37 HCP | — | Nee | `non-forcing` | — |
| `competitief-steun-3h-invite-na-tussenbod` | **3♥** | Competitieve Inviterende Steun 3♥ na Tussenbod (11–12 HCP, 8+ fit) | 11–12 HCP | — | Nee | `inviterend` | — |
| `competitief-opener-accept-3s-4s-na-tussenbod` | **4♠** | Opener 4♠ Acceptatie na Competitieve 3♠-Invite (13+ HCP) | — | — | Nee | `non-forcing` | — |
| `competitief-opener-accept-3s-4s-na-x-zonder-truscott` | **4♠** | Opener 4♠ Acceptatie na 1♠ – (X) – 3♠ zonder Truscott (13+ HCP) | — | — | Nee | `non-forcing` | — |
| `competitief-opener-accept-3h-4h-na-tussenbod` | **4♥** | Opener 4♥ Acceptatie na Competitieve 3♥-Invite (13+ HCP) | — | — | Nee | `non-forcing` | — |
| `competitief-opener-accept-3h-4h-na-x-zonder-truscott` | **4♥** | Opener 4♥ Acceptatie na 1♥ – (X) – 3♥ zonder Truscott (13+ HCP) | — | — | Nee | `non-forcing` | — |
| `rebid-opener-2sa-18-19` | **2SA** | Opener sprongherbieding 2SA (18-19 HCP) | 18–19 HCP | — | Nee | `inviterend` | — |
| `rebid-opener-manchesteun-4s` | **4♠** | Opener Manchesteun 4♠ (19–21 HCP, 4+ ♠) | 19–21 HCP | 4+ ♠ | Nee | `non-forcing` | — |
| `rebid-opener-manchesteun-4h` | **4♥** | Opener Manchesteun 4♥ (19–21 HCP, 4+ ♥) | 19–21 HCP | 4+ ♥ | Nee | `non-forcing` | — |
| `rebid-opener-sprongsteun-3s` | **3♠** | Opener sprongverhoging 3♠ | — | 4+ ♠ | Nee | `inviterend` | — |
| `rebid-opener-sprongsteun-3h` | **3♥** | Opener sprongverhoging 3♥ | — | 4+ ♥ | Nee | `inviterend` | — |
| `rebid-opener-sprongsteun-3d-na-1c` | **3♦** | Opener sprongverhoging 3♦ na 1♣ – 1♦ | 16–18 HCP | 4+ ♦ | Nee | `inviterend` | — |
| `rebid-opener-1s-na-1d-1h` | **1♠** | Opener biedt 4-kaart ♠ (1♠) na 1♦ – 1♥ | — | 4 ♠ · ≤3 ♥ | Nee | `non-forcing` | — |
| `rebid-opener-steun-2s` | **2♠** | Opener enkelvoudige verhoging 2♠ | — | 4+ ♠ | Nee | `non-forcing` | — |
| `rebid-opener-steun-2h` | **2♥** | Opener enkelvoudige verhoging 2♥ | — | 4+ ♥ | Nee | `non-forcing` | — |
| `rebid-opener-steun-2d-na-1c` | **2♦** | Opener enkelvoudige verhoging 2♦ na 1♣ – 1♦ | — | 4+ ♦ | Nee | `non-forcing` | — |
| `rebid-opener-steun-3c-na-2c` | **3♣** | Opener enkelvoudige verhoging 3♣ (na 2♣) | — | 4+ ♣ | Nee | `inviterend` | — |
| `rebid-opener-steun-3d-na-2d` | **3♦** | Opener enkelvoudige verhoging 3♦ (na 2♦) | — | 4+ ♦ | Nee | `inviterend` | — |
| `rebid-opener-steun-3h-na-2h` | **3♥** | Opener enkelvoudige verhoging 3♥ (na 2♥) | — | 4+ ♥ | Nee | `inviterend` | — |
| `rebid-opener-eigen-2c` | **2♣** | Opener herbiedt eigen 6+ ♣ (2♣) | — | 6+ ♣ | Nee | `non-forcing` | — |
| `rebid-opener-eigen-2d` | **2♦** | Opener herbiedt eigen 6+ ♦ (2♦) | — | 6+ ♦ | Nee | `non-forcing` | — |
| `rebid-opener-eigen-2h` | **2♥** | Opener herbiedt eigen 6+ ♥ (2♥) | — | 6+ ♥ | Nee | `non-forcing` | — |
| `rebid-opener-eigen-2s` | **2♠** | Opener herbiedt eigen 6+ ♠ (2♠) | — | 6+ ♠ | Nee | `non-forcing` | — |
| `rebid-opener-tweede-kleur-2c-na-1d` | **2♣** | Opener biedt 2♣ tweede kleur na 1♦ | — | 4+ ♦ · 4+ ♣ | Nee | `non-forcing` | — |
| `rebid-opener-tweede-kleur-2d-na-1hs` | **2♦** | Opener biedt 2♦ tweede kleur na 1♥/1♠ | — | 4+ ♦ | Nee | `non-forcing` | — |
| `rebid-opener-tweede-kleur-2c-na-1hs` | **2♣** | Opener biedt 2♣ tweede kleur na 1♥/1♠ | — | 4+ ♣ | Nee | `non-forcing` | — |
| `rebid-opener-1sa-12-14` | **1SA** | Opener 1SA herbieding (12-14 HCP) | — | — | Nee | `non-forcing` | — |
| `rebid-opener-noodbod-2c` | **2♣** | Opener noodbod 2♣ (forcing 1-over-1 guard) | — | 5+ ♣ | Nee | `non-forcing` | — |
| `rebid-opener-noodbod-2d` | **2♦** | Opener noodbod 2♦ (forcing 1-over-1 guard) | — | 5+ ♦ | Nee | `non-forcing` | — |
| `rebid-opener-1sa-15-17` | **1SA** | Opener 1SA herbieding (15-17 HCP - Acol) | 15–17 HCP | — | Nee | `non-forcing` | — |
| `rebid-opener-trial-manche-4h` | **4♥** | Opener 4♥ na 1♥ – 2♥ (18+ HCP) | 18–22 HCP | — | Nee | `non-forcing` | — |
| `rebid-opener-trial-manche-4s` | **4♠** | Opener 4♠ na 1♠ – 2♠ (18+ HCP) | 18–22 HCP | — | Nee | `non-forcing` | — |
| `rebid-opener-invite-3h-na-2h` | **3♥** | Opener inviterend 3♥ na 1♥ – 2♥ (16–17 HCP of 15 HCP distributioneel) | — | — | Nee | `inviterend` | — |
| `rebid-opener-invite-3s-na-2s` | **3♠** | Opener inviterend 3♠ na 1♠ – 2♠ (16–17 HCP of 15 HCP distributioneel) | — | — | Nee | `inviterend` | — |
| `rebid-responder-manche-3sa` | **3SA** | Antwoorder 3SA manchebod (12+ HCP) | 12–37 HCP | — | Nee | `non-forcing` | — |
| `rebid-responder-sprongsteun-3h` | **3♥** | Antwoorder sprongverhoging 3♥ | 10–11 HCP | 4+ ♥ | Nee | `inviterend` | — |
| `rebid-responder-sprongsteun-3s` | **3♠** | Antwoorder sprongverhoging 3♠ | 10–11 HCP | 4+ ♠ | Nee | `inviterend` | — |
| `rebid-responder-manche-4h-na-2h` | **4♥** | Antwoorder manchebod 4♥ na 2♥-steun (12–16 HCP) | 12–37 HCP | 4+ ♥ | Nee | `non-forcing` | — |
| `rebid-responder-manche-4s-na-2s` | **4♠** | Antwoorder manchebod 4♠ na 2♠-steun (12+ HCP) | 12–37 HCP | 4+ ♠ | Nee | `non-forcing` | — |
| `rebid-responder-eigen-2s` | **2♠** | Antwoorder herbiedt eigen 6+ ♠ (2♠) | 6–10 HCP | 6+ ♠ | Nee | `non-forcing` | — |
| `rebid-responder-eigen-2h` | **2♥** | Antwoorder herbiedt eigen 6+ ♥ (2♥) | 6–10 HCP | 6+ ♥ | Nee | `non-forcing` | — |
| `rebid-responder-3c-invite-na-2c` | **3♣** | Antwoorder inviterend 3♣ na 2♣ | 10–11 HCP | 4+ ♣ | Nee | `inviterend` | — |
| `rebid-responder-3d-invite-na-2d` | **3♦** | Antwoorder inviterend 3♦ na 2♦ | 10–11 HCP | 4+ ♦ | Nee | `inviterend` | — |
| `rebid-responder-2sa-invite` | **2SA** | Antwoorder 2SA invitatie (10–11 HCP) | 10–11 HCP | — | Nee | `inviterend` | — |
| `rebid-responder-voorkeur-2h` | **2♥** | Antwoorder voorkeur naar openaars 1♥ (2♥) | 6–9 HCP | 2+ ♥ | Nee | `non-forcing` | — |
| `rebid-responder-voorkeur-2s` | **2♠** | Antwoorder voorkeur naar openaars 1♠ (2♠) | 6–9 HCP | 2+ ♠ | Nee | `non-forcing` | — |
| `rebid-responder-voorkeur-2d` | **2♦** | Antwoorder voorkeur naar openaars 1♦ (2♦) | 6–9 HCP | 2+ ♦ | Nee | `non-forcing` | — |
| `rebid-opener-accept-2sa-4s` | **4♠** | Opener neemt 2SA-invite aan naar 4♠ (6+ ♠) | — | 6+ ♠ | Nee | `non-forcing` | — |
| `rebid-opener-accept-2sa-4h` | **4♥** | Opener neemt 2SA-invite aan naar 4♥ (6+ ♥) | — | 6+ ♥ | Nee | `non-forcing` | — |
| `rebid-opener-slam-4d-na-1d-2sa` | **4♦** | Opener 4♦ slempoging na 1♦ – ... – 2SA (18+ HCP, 6+ ♦) | 18–21 HCP | 6+ ♦ | Nee | `forcing-1-ronde` | — |
| `rebid-opener-slam-4c-na-1c-2sa` | **4♣** | Opener 4♣ slempoging na 1♣ – ... – 2SA (18+ HCP, 6+ ♣) | 18–21 HCP | 6+ ♣ | Nee | `forcing-1-ronde` | — |
| `rebid-responder-4sa-rkcb-na-4m-slam` | **4SA** | Antwoorder 4SA RKCB na 2SA – 4♣/4♦ slempoging | 10–37 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rebid-opener-accept-2sa-3sa` | **3SA** | Opener neemt 2SA-invite aan naar 3SA | — | — | Nee | `non-forcing` | — |
| `rebid-opener-pas-2sa-min` | **Pas** | Opener past op 2SA-invite (minimum) | — | — | Nee | `non-forcing` | — |
| `rebid-opener-accept-3h-4h` | **4♥** | Opener neemt 3♥-invite aan naar 4♥ | — | — | Nee | `non-forcing` | — |
| `rebid-opener-pas-3h-min` | **Pas** | Opener past op 3♥-invite (minimum) | — | — | Nee | `non-forcing` | — |
| `rebid-opener-accept-3s-4s` | **4♠** | Opener neemt 3♠-invite aan naar 4♠ | — | — | Nee | `non-forcing` | — |
| `rebid-opener-pas-3s-min` | **Pas** | Opener past op 3♠-invite (minimum) | — | — | Nee | `non-forcing` | — |
| `rebid-opener-1h-2h-4h-kort` | **4♥** | Opener 4♥ na 1♥ – 2♥ (16–17 HCP, 6+ ♥ & kortheid) | — | — | Nee | `non-forcing` | — |
| `rebid-opener-1s-2s-4s-kort` | **4♠** | Opener 4♠ na 1♠ – 2♠ (16–17 HCP met kortheid of ≤4 verliezers) | — | — | Nee | `non-forcing` | — |
| `rebid-responder-accept-3h-4h` | **4♥** | Antwoorder 4♥ op 3♥-invite (9–10 HCP of speelbare 8 HCP) | — | — | Nee | `non-forcing` | — |
| `rebid-responder-pas-3h-min` | **Pas** | Antwoorder Pas op 3♥-invite (minimum of vlakke 4-3-3-3 8 HCP) | — | — | Nee | `non-forcing` | — |
| `rebid-responder-accept-3s-4s` | **4♠** | Antwoorder 4♠ op 3♠-invite (9–10 HCP of speelbare 8 HCP) | — | — | Nee | `non-forcing` | — |
| `rebid-responder-pas-3s-min` | **Pas** | Antwoorder Pas op 3♠-invite (minimum of vlakke 4-3-3-3 8 HCP) | — | — | Nee | `non-forcing` | — |
| `rebid-responder-1h-2c-3c-4c` | **4♣** | Antwoorder 4♣ slempoging na 1♦/1♥/1♠ – 2♣ – 3♣ | — | 5+ ♣ | Nee | `forcing-1-ronde` | — |
| `rebid-responder-1s-2h-2s-3s` | **3♠** | Antwoorder 3♠ slempoging na 1♠ – 2♥ – 2♠ | 15–37 HCP | 3+ ♠ | Nee | `manche-forcing` | — |
| `rebid-opener-cue-4d-na-1s-2h-2s-3s` | **4♦** | Opener Controlebod 4♦ na 1♠ – 2♥ – 2♠ – 3♠ | 14–37 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rebid-opener-sprong-3c` | **3♣** | Opener sprongherbieding 3♣ (16-18 HCP, 6+ ♣) | 16–18 HCP | 6+ ♣ · ≤3 ♥ · ≤3 ♠ | Nee | `inviterend` | — |
| `rebid-opener-sprong-3d` | **3♦** | Opener sprongherbieding 3♦ (16-18 HCP, 6+ ♦) | 16–18 HCP | 6+ ♦ · ≤3 ♥ · ≤3 ♠ | Nee | `inviterend` | — |
| `rebid-responder-5c-na-sprong-3c` | **5♣** | Antwoorder 5♣ na 1♣ – 1x – 3♣ (10+ HCP, 4+ ♣ en kortheid) | 10–37 HCP | 4+ ♣ | Nee | `non-forcing` | — |
| `rebid-responder-5d-na-sprong-3d` | **5♦** | Antwoorder 5♦ na 1♦ – 1♥/1♠ – 3♦ (10+ HCP, 4+ ♦ en kortheid) | 10–37 HCP | 4+ ♦ | Nee | `non-forcing` | — |
| `rebid-responder-3sa-na-sprong-3m` | **3SA** | Antwoorder 3SA na openaars sprongherbieding 3♣/3♦ (9+ HCP) | 9–37 HCP | — | Nee | `non-forcing` | — |
| `rebid-responder-3sa-na-1x-1sa-2sa` | **3SA** | Antwoorder 3SA na 1x – 1SA – 2SA (8-11 HCP of 6-7 HCP met sterke 6+ kleur) | — | — | Nee | `non-forcing` | — |
| `rebid-responder-pas-na-1x-1sa-2sa` | **Pas** | Antwoorder Pas na 1x – 1SA – 2SA (5-7 HCP) | 5–7 HCP | — | Nee | `non-forcing` | — |
| `rebid-responder-accept-3s-4s-na-sprong` | **4♠** | Antwoorder 4♠ na 1x – 1♠ – 3♠ (8+ HCP) | 8–37 HCP | 4+ ♠ | Nee | `non-forcing` | — |
| `rebid-responder-pas-na-3s-sprong` | **Pas** | Antwoorder Pas na 1x – 1♠ – 3♠ (6–7 HCP) | 6–7 HCP | — | Nee | `non-forcing` | — |
| `rebid-responder-accept-3h-4h-na-sprong` | **4♥** | Antwoorder 4♥ na 1x – 1♥ – 3♥ (8+ HCP) | 8–37 HCP | 4+ ♥ | Nee | `non-forcing` | — |
| `rebid-responder-pas-na-3h-sprong` | **Pas** | Antwoorder Pas na 1x – 1♥ – 3♥ (6–7 HCP) | 6–7 HCP | — | Nee | `non-forcing` | — |
| `rebid-opener-min-2h-na-2c` | **2♥** | Opener Minimum Herbieding 2♥ na 1♥ – 2♣/2♦ (12–14 HCP) | — | 5+ ♥ | Nee | `non-forcing` | — |
| `rebid-responder-3c-na-2c-2h` | **3♣** | Antwoorder 3♣ sign-off na 1♥ – 2♣ – 2♥ (10–11 HCP, 6+ ♣) | 10–11 HCP | 6+ ♣ · ≤2 ♥ | Nee | `non-forcing` | — |
| `rebid-opener-min-2s-na-2o1` | **2♠** | Opener Minimum Herbieding 2♠ na 1♠ – 2♣/2♦/2♥ (5+ ♠, 12–14 HCP) | — | 5+ ♠ | Nee | `non-forcing` | — |
| `rebid-opener-min-2h-na-2o1` | **2♥** | Opener Minimum Herbieding 2♥ na 1♥ – 2♦ (5+ ♥, 12–14 HCP) | — | 5+ ♥ | Nee | `non-forcing` | — |
| `rebid-responder-3s-na-2o1-2sa` | **3♠** | Antwoorder 3♠ vertraagde steun na 1♠ – 2♣/2♦/2♥ – 2SA (11+ HCP, 3+ ♠) | 11–37 HCP | 3+ ♠ | Nee | `manche-forcing` | — |
| `rebid-responder-3h-na-2o1-2sa` | **3♥** | Antwoorder 3♥ vertraagde steun na 1♥ – 2♣/2♦ – 2SA (11+ HCP, 3+ ♥) | 11–37 HCP | 3+ ♥ | Nee | `manche-forcing` | — |
| `rebid-responder-3sa-na-2o1-2sa-1s` | **3SA** | Antwoorder 3SA na 1♠ – 2♣/2♦/2♥ – 2SA (12–16 HCP, geen ♠-fit) | 12–16 HCP | ≤2 ♠ | Nee | `non-forcing` | — |
| `rebid-responder-3sa-na-2o1-2sa-1h` | **3SA** | Antwoorder 3SA na 1♥ – 2♣/2♦ – 2SA (12–16 HCP, geen ♥-fit) | 12–16 HCP | ≤2 ♥ | Nee | `non-forcing` | — |
| `rebid-opener-4s-na-2o1-2sa-3s` | **4♠** | Opener 4♠ na 1♠ – 2x – 2SA – 3♠ (5+ ♠) | — | 5+ ♠ | Nee | `non-forcing` | — |
| `rebid-opener-3sa-na-2o1-2sa-3s` | **3SA** | Opener 3SA na 1♠ – 2x – 2SA – 3♠ (4-kaart ♠) | — | ≤4 ♠ | Nee | `non-forcing` | — |
| `rebid-opener-4h-na-2o1-2sa-3h` | **4♥** | Opener 4♥ na 1♥ – 2x – 2SA – 3♥ (5+ ♥) | — | 5+ ♥ | Nee | `non-forcing` | — |
| `rebid-opener-3sa-na-2o1-2sa-3h` | **3SA** | Opener 3SA na 1♥ – 2x – 2SA – 3♥ (4-kaart ♥) | — | ≤4 ♥ | Nee | `non-forcing` | — |
| `rebid-responder-4s-na-2o1-2s` | **4♠** | Antwoorder 4♠ manchesteun na 1♠ – 2x – 2♠ (12–14 HCP, 3+ ♠) | — | 3+ ♠ | Nee | `non-forcing` | — |
| `rebid-responder-3s-invite-na-2o1-2s` | **3♠** | Antwoorder 3♠ inviterende steun na 1♠ – 2x – 2♠ (10–12 HCP, 3+ ♠) | 10–12 HCP | 3+ ♠ | Nee | `inviterend` | — |
| `rebid-responder-3s-slem-na-2o1-2s` | **3♠** | Antwoorder 3♠ slempoging na 1♠ – 2♣/2♦ – 2♠ (15+ HCP, 3+ ♠) | — | 3+ ♠ | Nee | `manche-forcing` | — |
| `rebid-responder-3sa-na-2o1-2s` | **3SA** | Antwoorder 3SA na 1♠ – 2x – 2♠ (12–16 HCP, geen ♠-fit) | 12–16 HCP | ≤2 ♠ | Nee | `non-forcing` | — |
| `rebid-responder-4h-na-2o1-2h` | **4♥** | Antwoorder 4♥ manchesteun na 1♥ – 2♣/2♦ – 2♥ (12–14 HCP, 3+ ♥) | — | 3+ ♥ | Nee | `non-forcing` | — |
| `rebid-responder-3h-invite-na-2o1-2h` | **3♥** | Antwoorder 3♥ inviterende steun na 1♥ – 2♣/2♦ – 2♥ (10–12 HCP, 3+ ♥) | 10–12 HCP | 3+ ♥ | Nee | `inviterend` | — |
| `rebid-responder-3h-slem-na-2o1-2h` | **3♥** | Antwoorder 3♥ slempoging na 1♥ – 2♣/2♦ – 2♥ (15+ HCP, 3+ ♥) | — | 3+ ♥ | Nee | `manche-forcing` | — |
| `rebid-responder-3sa-na-2o1-2h` | **3SA** | Antwoorder 3SA na 1♥ – 2♣/2♦ – 2♥ (12–16 HCP, geen ♥-fit) | 12–16 HCP | ≤2 ♥ | Nee | `non-forcing` | — |
| `rebid-opener-accept-3s-na-2o1-2s` | **4♠** | Opener 4♠ op 3♠ na 1♠ – 2x – 2♠ (14+ HCP, 6+ ♠ of 2/1 MF) | — | — | Nee | `non-forcing` | — |
| `rebid-opener-pas-3s-na-2o1-2s-min` | **Pas** | Opener Pas op 3♠-invite na 1♠ – 2x – 2♠ (vlak minimum in 1-ronde-forcing) | 10–13 HCP | ≤5 ♠ | Nee | `non-forcing` | — |
| `rebid-opener-accept-3h-na-2o1-2h` | **4♥** | Opener 4♥ op 3♥ na 1♥ – 2♣/2♦ – 2♥ (14+ HCP, 6+ ♥ of 2/1 MF) | — | — | Nee | `non-forcing` | — |
| `rebid-opener-pas-3h-na-2o1-2h-min` | **Pas** | Opener Pas op 3♥-invite na 1♥ – 2♣/2♦ – 2♥ (vlak minimum in 1-ronde-forcing) | 10–13 HCP | ≤5 ♥ | Nee | `non-forcing` | — |
| `rebid-opener-cue-4c-na-2o1-2h-3h` | **4♣** | Opener 4♣ controlebod op 3♥ slempoging na 1♥ – 2♣/2♦ – 2♥ | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rebid-opener-cue-4c-na-2o1-2s-3s` | **4♣** | Opener 4♣ controlebod op 3♠ slempoging na 1♠ – 2♣/2♦ – 2♠ | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rebid-opener-eigen-4s-manche` | **4♠** | Opener 4♠ manche na 1♠ – 1SA / 2m (7+ ♠ 15+ HCP of 6+ ♠ 19+ HCP) | — | ≤3 ♥ | Nee | `non-forcing` | — |
| `rebid-opener-eigen-3s-invite` | **3♠** | Opener 3♠ inviterend na 1♠ – 1SA / 2m (6+ ♠ sterk of 7+ ♠ 13–14 HCP) | — | ≤3 ♥ | Nee | `inviterend` | — |
| `rebid-responder-accept-3s-na-1sa` | **4♠** | Antwoorder 4♠ op 3♠-invite na 1♠ – 1SA / 2x (8+ HCP of 7+ met 2+ ♠) | — | — | Nee | `non-forcing` | — |
| `rebid-opener-eigen-4h-manche` | **4♥** | Opener 4♥ manche na 1♥ – 1SA / 1♠ / 2m (7+ ♥ 15+ HCP of 6+ ♥ 19+ HCP) | — | ≤3 ♠ | Nee | `non-forcing` | — |
| `rebid-opener-eigen-3h-invite` | **3♥** | Opener 3♥ inviterend na 1♥ – 1SA / 1♠ / 2m (6+ ♥ sterk of 7+ ♥ 13–14 HCP) | — | ≤3 ♠ | Nee | `inviterend` | — |
| `rebid-responder-accept-3h-na-1sa` | **4♥** | Antwoorder 4♥ op 3♥-invite na 1♥ – 1SA / 1♠ / 2m (8+ HCP of 7+ met 2+ ♥) | — | — | Nee | `non-forcing` | — |
| `rebid-opener-accept-limit-4s` | **4♠** | Opener 4♠ Acceptatie na Onbetwiste Limit-Raise 1♠ – 3♠ | — | — | Nee | `non-forcing` | — |
| `rebid-opener-pas-limit-3s` | **Pas** | Opener Pas op Limit-Raise 1♠ – 3♠ (vlak minimum) | 10–13 HCP | ≤5 ♠ | Nee | `non-forcing` | — |
| `rebid-opener-accept-limit-4h` | **4♥** | Opener 4♥ Acceptatie na Onbetwiste Limit-Raise 1♥ – 3♥ | — | — | Nee | `non-forcing` | — |
| `rebid-opener-pas-limit-3h` | **Pas** | Opener Pas op Limit-Raise 1♥ – 3♥ (vlak minimum) | 10–13 HCP | ≤5 ♥ | Nee | `non-forcing` | — |
| `rebid-opener-min-2d-na-1d-2c` | **2♦** | Opener Minimum 2♦ na 1♦ – 2♣ (5+ ♦, 12–14 HCP) | 12–14 HCP | 5+ ♦ · ≤3 ♣ · ≤3 ♥ · ≤3 ♠ | Nee | `non-forcing` | — |
| `rebid-responder-2o1-3d-4d` | **4♦** | Antwoorder 4♦ slempoging na 1♥/1♠ – 2♦ – 3♦ | — | 5+ ♦ | Nee | `forcing-1-ronde` | — |
| `rebid-responder-2o1-3m-3sa` | **3SA** | Antwoorder 3SA na 2-over-1 Lage-Kleursteun (12–14 HCP) | 12–14 HCP | — | Nee | `non-forcing` | — |
| `rebid-responder-2o1-3s-slem` | **3♠** | Antwoorder 3♠ Slempoging na 1♠ – 2♣/2♦ – 2♦/2♥ (17+ HCP, 8+ fit) | — | — | Nee | `manche-forcing` | — |
| `rebid-responder-2o1-4s-steun` | **4♠** | Antwoorder 4♠ Uitgestelde Steun na 1♠ – 2♣/2♦ – 2♦/2♥ (12–16/17 HCP, 8+ fit) | — | — | Nee | `non-forcing` | — |
| `rebid-responder-2o1-3s-invite` | **3♠** | Antwoorder 3♠ Uitgestelde Invitatie na 1♠ – 2♣/2♦ – 2♦/2♥ (10–11 HCP, 8+ fit) | 10–11 HCP | — | Nee | `inviterend` | — |
| `rebid-responder-2o1-3h-slem` | **3♥** | Antwoorder 3♥ Slempoging na 1♥ – 2♣ – 2♦ (17+ HCP, 8+ fit) | — | — | Nee | `manche-forcing` | — |
| `rebid-responder-2o1-4h-steun` | **4♥** | Antwoorder 4♥ Uitgestelde Steun na 1♥ – 2♣ – 2♦ (12–16/17 HCP, 8+ fit) | — | — | Nee | `non-forcing` | — |
| `rebid-responder-2o1-3h-invite` | **3♥** | Antwoorder 3♥ Uitgestelde Invitatie na 1♥ – 2♣ – 2♦ (10–11 HCP, 8+ fit) | 10–11 HCP | — | Nee | `inviterend` | — |
| `rebid-responder-2o1-3h-tweede-kleur-slem` | **3♥** | Antwoorder 3♥ Slempoging op Tweede Kleur na 1♠ – 2♣/2♦ – 2♥ (17+ HCP, 4+ ♥) | — | 4+ ♥ | Nee | `manche-forcing` | — |
| `rebid-responder-2o1-4h-tweede-kleur` | **4♥** | Antwoorder 4♥ Steun op Tweede Kleur na 1♠ – 2♣/2♦ – 2♥ (12–16/17 HCP, 4+ ♥) | — | 4+ ♥ | Nee | `non-forcing` | — |
| `rebid-responder-2o1-manche-3sa` | **3SA** | Antwoorder 3SA Manche na 2-over-1 en Openaars 2-niveau Herbieding (12–17 HCP) | 12–17 HCP | — | Nee | `non-forcing` | — |
| `rebid-opener-accept-2o1-3s-4s` | **4♠** | Opener 4♠ na Uitgestelde 3♠-Steun (14+ HCP / 27+ Zar / 2/1 MF) | — | — | Nee | `non-forcing` | — |
| `rebid-opener-accept-2o1-3h-4h` | **4♥** | Opener 4♥ na Uitgestelde 3♥-Steun (14+ HCP / 27+ Zar / 2/1 MF) | — | — | Nee | `non-forcing` | — |
| `rebid-opener-5c-na-2o1-4c` | **5♣** | Opener 5♣ Aftekening na 2-over-1 Slempoging 4♣ | — | 3+ ♣ | Nee | `non-forcing` | — |
| `rebid-opener-5d-na-2o1-4d` | **5♦** | Opener 5♦ Aftekening na 2-over-1 Slempoging 4♦ | — | 3+ ♦ | Nee | `non-forcing` | — |
| `rebid-opener-tweede-kleur-2h-na-1s-2m` | **2♥** | Opener 2♥ Tweede Kleur na 1♠ – 2♣/2♦ (4+ ♥) | — | 4+ ♥ | Nee | `forcing-1-ronde` | — |
| `rebid-responder-4h-na-1s-2m-2h` | **4♥** | Antwoorder 4♥ Manchesteun na 1♠ – 2♣/2♦ – 2♥ (4+ ♥) | — | 4+ ♥ | Nee | `non-forcing` | — |
| `rebid-responder-3h-na-1s-2m-2h` | **3♥** | Antwoorder 3♥ Inviterende Steun na 1♠ – 2♣/2♦ – 2♥ (10–11 HCP, 4+ ♥) | 10–11 HCP | 4+ ♥ | Nee | `inviterend` | — |
| `rebid-opener-accept-1s-2m-2h-3h-4h` | **4♥** | Opener 4♥ Acceptatie na 1♠ – 2♣/2♦ – 2♥ – 3♥ (14+ HCP) | — | — | Nee | `non-forcing` | — |
| `rebid-responder-4h-na-1s-2h-3h` | **4♥** | Antwoorder 4♥ Manche na 1♠ – 2♥ – 3♥ (12+ HCP) | — | 5+ ♥ | Nee | `non-forcing` | — |
| `rebid-responder-4h-na-1h-1s-2h` | **4♥** | Antwoorder 4♥ Manchesteun na 1♥ – 1♠ – 2♥ (12+ HCP, 3+ ♥) | 12–37 HCP | 3+ ♥ | Nee | `non-forcing` | — |
| `rebid-responder-3h-invite-na-1h-1s-2h` | **3♥** | Antwoorder 3♥ Invite na 1♥ – 1♠ – 2♥ (10–11 HCP, 3+ ♥) | 10–11 HCP | 3+ ♥ | Nee | `inviterend` | — |
| `rebid-responder-3sa-na-1h-1s-2h` | **3SA** | Antwoorder 3SA Manche na 1♥ – 1♠ – 2♥ (12+ HCP, ≤2 ♥) | 12–37 HCP | ≤2 ♥ · ≤5 ♠ | Nee | `non-forcing` | — |
| `rebid-responder-4h-na-opener-2sa` | **4♥** | Antwoorder 4♥ na Openers 2SA-Sprongherbieding (6+ ♥, 6+ HCP) | 6–37 HCP | 6+ ♥ | Nee | `non-forcing` | — |
| `rebid-responder-4s-na-opener-2sa` | **4♠** | Antwoorder 4♠ na Openers 2SA-Sprongherbieding (6+ ♠, 6+ HCP) | 6–37 HCP | 6+ ♠ | Nee | `non-forcing` | — |
| `rebid-responder-3sa-na-opener-2sa` | **3SA** | Antwoorder 3SA na Openers 2SA-Sprongherbieding (7+ HCP) | 7–37 HCP | — | Nee | `non-forcing` | — |
| `rebid-responder-2o1-4s-2kaart-steun` | **4♠** | Antwoorder 4♠ met 2-kaart Honneursteun na 1♠ – 2♣/2♦ – 2♠ (zonder stop / onregelmatig) | 12–17 HCP | 2 ♠ | Nee | `non-forcing` | — |
| `rebid-responder-2o1-4h-2kaart-steun` | **4♥** | Antwoorder 4♥ met 2-kaart Honneursteun na 1♥ – 2♣/2♦ – 2♥ (zonder stop / onregelmatig) | 12–17 HCP | 2 ♥ | Nee | `non-forcing` | — |
| `rebid-responder-4s-na-1m-1h-1s` | **4♠** | Antwoorder 4♠ Manchesteun na 1♣/1♦ – 1♥ – 1♠ (13+ HCP, 4+ ♠) | 13–37 HCP | 4+ ♠ | Nee | `non-forcing` | — |
| `rebid-responder-3s-na-1m-1h-1s` | **3♠** | Antwoorder 3♠ Inviterende Steun na 1♣/1♦ – 1♥ – 1♠ (10–12 HCP, 4+ ♠) | 10–12 HCP | 4+ ♠ | Nee | `inviterend` | — |
| `rebid-responder-2s-na-1m-1h-1s` | **2♠** | Antwoorder 2♠ Steun na 1♣/1♦ – 1♥ – 1♠ (6–9 HCP, 4+ ♠) | 6–9 HCP | 4+ ♠ | Nee | `non-forcing` | — |
| `rebid-opener-accept-3s-4s-na-1m-1h-1s` | **4♠** | Opener 4♠ Acceptatie na 1♣/1♦ – 1♥ – 1♠ – 3♠ (14+ HCP / Zar ≥ 27) | — | — | Nee | `non-forcing` | — |
| `rebid-opener-pas-3s-na-1m-1h-1s` | **Pas** | Opener Pas op 1♣/1♦ – 1♥ – 1♠ – 3♠ (minimum) | 8–13 HCP | — | Nee | `non-forcing` | — |
| `rebid-responder-3sa-na-1m-1h-1s` | **3SA** | Antwoorder 3SA na 1♣/1♦ – 1♥ – 1♠ (12–17 HCP, evenwichtig) | 12–17 HCP | ≤3 ♠ | Nee | `non-forcing` | — |
| `rebid-responder-2sa-na-1m-1h-1s` | **2SA** | Antwoorder 2SA Inviterend na 1♣/1♦ – 1♥ – 1♠ (10–11 HCP) | — | ≤3 ♠ | Nee | `inviterend` | — |
| `rebid-responder-1sa-na-1m-1h-1s` | **1SA** | Antwoorder 1SA na 1♣/1♦ – 1♥ – 1♠ (6–9 HCP, zonder 4-kaart ♠) | 6–9 HCP | ≤3 ♠ | Nee | `non-forcing` | — |
| `rebid-responder-cue-4c-na-1x-1s-2s` | **4♣** | Antwoorder 4♣ controlebod na 1x – 1♠ – 2♠ (17+ HCP, 4+ ♠) | — | 4+ ♠ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rebid-opener-cue-4d-na-1x-1s-2s-4c` | **4♦** | Opener 4♦ meewerkend controlebod na 1x – 1♠ – 2♠ – 4♣ | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rebid-opener-4s-signoff-na-1x-1s-2s-4c` | **4♠** | Opener 4♠ afzwaai na 1x – 1♠ – 2♠ – 4♣ (minimum zonder kortheid) | — | — | Nee | `non-forcing` | — |
| `rebid-responder-eigen-3s-invite` | **3♠** | Antwoorder 3♠ inviterend met sterke 6+ ♠ na 1x – 1♠ – herbieding (9–11 HCP, Zar ≥26) | 9–11 HCP | 6+ ♠ | Nee | `inviterend` | — |
| `rebid-opener-4s-na-1x-1s-3s` | **4♠** | Opener 4♠ acceptatie na antwoorders 3♠-invite | — | — | Nee | `non-forcing` | — |
| `rebid-responder-2h-eigen-5kaart-na-1m-1h-1s` | **2♥** | Antwoorder 2♥ Eigen 5+ Kleur na 1♣/1♦ – 1♥ – 1♠ (6–10 HCP) | 6–10 HCP | 5+ ♥ · ≤3 ♠ | Nee | `non-forcing` | — |
| `rebid-opener-tweede-kleur-2h-na-1s-1sa` | **2♥** | Opener 2♥ Tweede Kleur na 1♠ – 1SA (4+ ♥) | — | 4+ ♥ | Nee | `non-forcing` | — |
| `rebid-responder-3h-invite-na-1s-1sa-2h` | **3♥** | Antwoorder 3♥ Inviterende Steun na 1♠ – 1SA – 2♥ (4+ ♥, 8–10 HCP) | — | — | Nee | `inviterend` | — |
| `rebid-opener-accept-1s-1sa-2h-3h-4h` | **4♥** | Opener 4♥ Acceptatie na 1♠ – 1SA – 2♥ – 3♥ (14+ HCP / Zar ≥ 27) | — | — | Nee | `non-forcing` | — |
| `rebid-opener-1s-na-1c-1h` | **1♠** | Opener biedt 4-kaart ♠ (1♠) na 1♣ – 1♥ | — | 4 ♠ · ≤3 ♥ | Nee | `non-forcing` | — |
| `rebid-responder-2h-forcing-na-1c-1d-2c` | **2♥** | Antwoorder Forcing 2♥ na 1♣ – 1♦ – 2♣ | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rebid-responder-3sa-unbal-na-1c-1d-2c` | **3SA** | Antwoorder 3SA (onevenwichtig met ♥+♠ dekking) na 1♣ – 1♦ – 2♣ | 12–15 HCP | ≤3 ♣ | Nee | `non-forcing` | — |
| `rebid-responder-3d-invite-na-1c-1d-2c` | **3♦** | Antwoorder inviterend 3♦ na 1♣ – 1♦ – 2♣ (10–11 HCP, 6+ ♦) | 10–11 HCP | 6+ ♦ · ≤3 ♣ | Nee | `inviterend` | — |
| `rebid-opener-3d-na-1c-1d-2c-2h` | **3♦** | Opener 3♦ steun na 1♣ – 1♦ – 2♣ – 2♥ | — | 3+ ♦ | Nee | `forcing-1-ronde` | — |
| `rebid-opener-2sa-na-1c-1d-2c-2h` | **2SA** | Opener 2SA na 1♣ – 1♦ – 2♣ – 2♥ (♠-dekking, ≤2 ♦) | — | ≤2 ♦ | Nee | `forcing-1-ronde` | — |
| `rebid-opener-3c-na-1c-1d-2c-2h` | **3♣** | Opener 3♣ wachtbod na 1♣ – 1♦ – 2♣ – 2♥ | — | ≤2 ♦ | Nee | `forcing-1-ronde` | — |
| `rebid-responder-4d-slem-na-1c-1d-2c-2h-3d` | **4♦** | Antwoorder 4♦ slempoging na 1♣ – 1♦ – 2♣ – 2♥ – 3♦ | 16–37 HCP | 5+ ♦ | Nee | `manche-forcing` | — |
| `rebid-responder-4c-slem-na-1c-1d-2c-2h-3d` | **4♣** | Antwoorder 4♣ slempoging na 1♣ – 1♦ – 2♣ – 2♥ – 3♦ | 16–37 HCP | 4+ ♣ · ≤4 ♦ | Nee | `manche-forcing` | — |
| `rebid-responder-3sa-na-1c-1d-2c-2h-3d` | **3SA** | Antwoorder 3SA na 1♣ – 1♦ – 2♣ – 2♥ – 3♦/2SA/3♣ | 12–15 HCP | — | Nee | `non-forcing` | — |
| `rebid-responder-5d-na-1c-1d-2c-2h-3d` | **5♦** | Antwoorder 5♦ na 1♣ – 1♦ – 2♣ – 2♥ – 3♦/2SA/3♣ | 12–15 HCP | 5+ ♦ | Nee | `non-forcing` | — |
| `rebid-responder-4d-slem-na-1c-1d-2c-2h-2sa3c` | **4♦** | Antwoorder 4♦ slempoging na 1♣ – 1♦ – 2♣ – 2♥ – 2SA/3♣ | 16–37 HCP | 6+ ♦ | Nee | `manche-forcing` | — |
| `rebid-responder-4c-slem-na-1c-1d-2c-2h-2sa3c` | **4♣** | Antwoorder 4♣ slempoging na 1♣ – 1♦ – 2♣ – 2♥ – 2SA/3♣ | 16–37 HCP | 4+ ♣ | Nee | `manche-forcing` | — |
| `rebid-opener-cue-4h-na-1c-1d-2c-2h-3d-4d` | **4♥** | Opener controlebod 4♥ na 1♣ – 1♦ – 2♣ – 2♥ – 3♦ – 4♦ | 12–37 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rebid-opener-cue-4s-na-1c-1d-2c-2h-3d-4d` | **4♠** | Opener controlebod 4♠ na 1♣ – 1♦ – 2♣ – 2♥ – 3♦ – 4♦ | 12–37 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rebid-opener-5d-signoff-na-1c-1d-2c-2h-3d-4d` | **5♦** | Opener afronding 5♦ na 1♣ – 1♦ – 2♣ – 2♥ – 3♦ – 4♦ | — | — | Nee | `non-forcing` | — |
| `rebid-responder-2d-forcing-na-1c-1hs-2c` | **2♦** | Antwoorder Forcing 2♦ na 1♣ – 1♥/1♠ – 2♣ | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rebid-opener-2h-na-1c-1h-2c-2d` | **2♥** | Opener 2♥ steun na 1♣ – 1♥ – 2♣ – 2♦ (3-kaart ♥) | — | 3+ ♥ | Nee | `forcing-1-ronde` | — |
| `rebid-opener-2s-na-1c-1hs-2c-2d` | **2♠** | Opener 2♠ na 1♣ – 1♥/1♠ – 2♣ – 2♦ (3-kaart ♠ of 4-kaart ♠) | — | — | Nee | `forcing-1-ronde` | — |
| `rebid-opener-2sa-na-1c-1hs-2c-2d` | **2SA** | Opener 2SA na 1♣ – 1♥/1♠ – 2♣ – 2♦ (♦-dekking) | — | — | Nee | `forcing-1-ronde` | — |
| `rebid-opener-3c-na-1c-1hs-2c-2d` | **3♣** | Opener 3♣ wachtbod na 1♣ – 1♥/1♠ – 2♣ – 2♦ | — | — | Nee | `forcing-1-ronde` | — |
| `rebid-responder-3h-slem-na-1c-1h-2c-2d-2h` | **3♥** | Antwoorder 3♥ slempoging na 1♣ – 1♥ – 2♣ – 2♦ – 2♥ | 17–37 HCP | 5+ ♥ | Nee | `manche-forcing` | — |
| `rebid-responder-4h-na-1c-1h-2c-2d-2h` | **4♥** | Antwoorder 4♥ manche na 1♣ – 1♥ – 2♣ – 2♦ – 2♥ (12–16 HCP) | 12–16 HCP | 5+ ♥ | Nee | `non-forcing` | — |
| `rebid-responder-3s-slem-na-1c-1hs-2c-2d-2s` | **3♠** | Antwoorder 3♠ slempoging na 1♣ – 1♥/1♠ – 2♣ – 2♦ – 2♠ | 17–37 HCP | — | Nee | `manche-forcing` | — |
| `rebid-responder-4s-na-1c-1hs-2c-2d-2s` | **4♠** | Antwoorder 4♠ manche na 1♣ – 1♥/1♠ – 2♣ – 2♦ – 2♠ (12–16 HCP) | 12–16 HCP | — | Nee | `non-forcing` | — |
| `rebid-responder-4c-slem-na-1c-1hs-2c-2d` | **4♣** | Antwoorder 4♣ slempoging na 1♣ – 1♥/1♠ – 2♣ – 2♦ – 2SA/3♣ | 17–37 HCP | 4+ ♣ | Nee | `manche-forcing` | — |
| `rebid-responder-3sa-na-1c-1hs-2c-2d` | **3SA** | Antwoorder 3SA na 1♣ – 1♥/1♠ – 2♣ – 2♦ – (2♥/2♠/2SA/3♣) | 12–17 HCP | — | Nee | `non-forcing` | — |
| `rebid-responder-5c-na-1c-1hs-2c-2d` | **5♣** | Antwoorder 5♣ manche na 1♣ – 1♥/1♠ – 2♣ – 2♦ – 3♣ (zonder 3SA-dekking) | 12–16 HCP | 4+ ♣ | Nee | `non-forcing` | — |
| `rebid-responder-3h-na-1s-2d-2s` | **3♥** | Antwoorder 3♥ nieuwe kleur na 1♠ – 2♣/2♦ – 2♠ (12+ HCP, 4+ ♥, ≤2 ♠) | 12–37 HCP | 4+ ♥ · ≤2 ♠ | Nee | `manche-forcing` | — |
| `rebid-opener-4h-na-1s-2m-2s-3h` | **4♥** | Opener 4♥ steun na 1♠ – 2♣/2♦ – 2♠ – 3♥ (4+ ♥) | — | 4+ ♥ | Nee | `non-forcing` | — |
| `rebid-opener-3sa-na-1s-2m-2s-3h` | **3SA** | Opener 3SA na 1♠ – 2♣/2♦ – 2♠ – 3♥ (≤3 ♥) | — | ≤3 ♥ | Nee | `non-forcing` | — |
| `rebid-responder-3d-na-1m-2d-2m` | **3♦** | Antwoorder 3♦ herhaling na 1♥/1♠ – 2♦ – 2♥/2♠ (12+ HCP, 6+ ♦) | 12–37 HCP | 6+ ♦ | Nee | `forcing-1-ronde` | — |
| `rebid-responder-3c-na-1m-2c-2m` | **3♣** | Antwoorder 3♣ herhaling na 1♥/1♠ – 2♣ – 2♥/2♠ (12+ HCP, 6+ ♣) | 12–37 HCP | 6+ ♣ | Nee | `forcing-1-ronde` | — |
| `rebid-responder-3c-na-1h-1s-2d` | **3♣** | Antwoorder 3♣ na 1♥ – 1♠ – 2♦ (12+ HCP, 5+ ♣ of 4e kleur) | 12–37 HCP | ≤2 ♥ · 5+ ♣ | Nee | `manche-forcing` | — |
| `rebid-opener-3sa-na-1h-1s-2d-3c` | **3SA** | Opener 3SA na 1♥ – 1♠ – 2♦ – 3♣ (≤2 ♠) | — | ≤2 ♠ | Nee | `non-forcing` | — |
| `rebid-opener-4s-na-1h-1s-2d-3c` | **4♠** | Opener 4♠ steun na 1♥ – 1♠ – 2♦ – 3♣ (3+ ♠) | — | 3+ ♠ | Nee | `non-forcing` | — |
| `rebid-opener-2sa-na-2o1` | **2SA** | Opener 2SA herbieding na 1♥/1♠ – 2♣/2♦/2♥ (15–19 HCP evenwichtig/5422) | 15–19 HCP | — | Nee | `manche-forcing` | — |
| `rebid-responder-pas-3s-na-1sa-zwak8` | **Pas** | Antwoorder Pas op 3♠-invite na 1♠ – 1SA (vlakke 8 HCP met ≤2 kleine ♠) | 8–8 HCP | ≤2 ♠ | Nee | `non-forcing` | — |
| `rebid-responder-pas-3h-na-1sa-zwak8` | **Pas** | Antwoorder Pas op 3♥-invite na 1♥ – 1SA/1♠ (vlakke 8 HCP met ≤2 kleine ♥) | 8–8 HCP | ≤2 ♥ | Nee | `non-forcing` | — |
| `rebid-opener-4sa-rkcb-na-1s-2m-2h-3h` | **4SA** | Opener 4SA RKCB na 1♠ – 2♣/2♦ – 2♥ – 3♥ (≤5 verliezers, 6+ ♠, 4+ ♥, 2+ keycards) | 13–37 HCP | 6+ ♠ · 4+ ♥ | Ja (`[A]`) | `manche-forcing` | — |
| `rebid-opener-4sa-rkcb-na-1s-2m-2h-4s` | **4SA** | Opener 4SA RKCB na 1♠ – 2♣/2♦ – 2♥ – 4♠ (16+ HCP, 5-5 Hoog, ≤4 verliezers, 3+ keycards) | 16–37 HCP | 5+ ♠ · 5+ ♥ | Ja (`[A]`) | `manche-forcing` | — |

#### `reverse` — Reverse (Omkering)

- **NBB-herkomst / Kader:** NBB Biedermeijer Blauw (Reverse 17+ HCP door openaar)
- **Categorie:** Antwoorden & Herbiedingen
- **Standaard actief in basisprofiel:** Ja
- **Exclusieve groep:** Geen (vrij combineerbaar)
- **Wederzijds conflict met:** Geen
- **Beschrijving:** Openaar biedt na 1-kleuropening en 1-over-1 antwoord een hogere tweede kleur op 2-niveau (17+ HCP, onevenwichtig 5-4+)

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `rebid-opener-reverse-manche-4h` | **4♥** | Opener 4♥ na reverse limit raise | 17–22 HCP | — | Nee | `non-forcing` | — |
| `rebid-opener-reverse-pas-3h` | **Pas** | Opener past op 3♥ na reverse | 12–16 HCP | — | Nee | `non-forcing` | — |
| `rebid-responder-reverse-2h-na-1s` | **2♥** | Antwoorder Reverse 2♥ na 1♣/1♦ - 1♠ - 1SA/2♣/2♦ | 12–37 HCP | 5+ ♠ · 4+ ♥ | Ja (`[A]`) | `manche-forcing` | — |
| `rebid-opener-reverse-4sa-rkcb-na-3h` | **4SA** | Opener 4SA RKCB na Reverse 2♥ en Antwoorders 3♥-Steun (17+ HCP, ≤5 verliezers, 3+ keycards) | 17–22 HCP | — | Ja (`[A]`) | `manche-forcing` | — |
| `reverse-1d-2h` | **2♥** | Reverse 2♥ na 1♦ - 1♠ | 17–21 HCP | 5+ ♦ · 4+ ♥ · ≤3 ♠ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `reverse-1c-2h` | **2♥** | Reverse 2♥ na 1♣ - 1♠ | 17–21 HCP | 5+ ♣ · 4+ ♥ · ≤3 ♠ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `reverse-1c-2d` | **2♦** | Reverse 2♦ na 1♣ - 1♥/1♠ | 17–21 HCP | 5+ ♣ · 4+ ♦ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `reverse-1h-2s` | **2♠** | Reverse 2♠ na 1♥ - 1SA/2♣/2♦ | 16–21 HCP | 5+ ♥ · 4+ ♠ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `reverse-1d-2s` | **2♠** | Reverse 2♠ na 1♦ - 2♣ | 16–21 HCP | 5+ ♦ · 4+ ♠ | Ja (`[A]`) | `manche-forcing` | — |
| `reverse-1d-2h-na-2c` | **2♥** | Reverse 2♥ na 1♦ - 2♣ | 16–21 HCP | 5+ ♦ · 4+ ♥ | Ja (`[A]`) | `manche-forcing` | — |
| `reverse-jump-shift-1h-1s-3c` | **3♣** | Sprongbod nieuwe kleur 3♣ na 1♥ – 1♠ (18–21 HCP) | 18–21 HCP | 5+ ♥ · 4+ ♣ · ≤3 ♠ | Nee | `manche-forcing` | — |
| `reverse-jump-shift-1h-1s-3c-3h` | **3♥** | Antwoorder voorkeur 3♥ na 1♥ – 1♠ – 3♣ | 6–12 HCP | 2+ ♥ | Nee | `manche-forcing` | — |
| `reverse-jump-shift-1h-1s-3c-3h-4h` | **4♥** | Opener 4♥ na 1♥ – 1♠ – 3♣ – 3♥ | 18–19 HCP | 6+ ♥ | Nee | `non-forcing` | — |
| `reverse-resp-3d-na-1c-1s-2d` | **3♦** | Antwoorder 3♦ mancheforcing na 1♣ – 1♠ – 2♦ (4+ ♦) | 8–37 HCP | 4+ ♦ | Nee | `manche-forcing` | — |
| `reverse-opener-3sa-na-3d-stop` | **3SA** | Opener 3SA na 1♣ – 1♠ – 2♦ – 3♦ (met ♥-stopper) | — | — | Nee | `non-forcing` | — |
| `reverse-opener-3s-na-3d-geen-hstop` | **3♠** | Opener 3♠ (probeert 3SA) na 1♣ – 1♠ – 2♦ – 3♦ (zonder ♥-stopper) | — | — | Nee | `manche-forcing` | — |
| `reverse-resp-3sa-na-3d-3s` | **3SA** | Antwoorder 3SA na 3♦ – 3♠ (met ♥-stopper) | — | — | Nee | `non-forcing` | — |
| `reverse-resp-5d-na-3d-3s` | **5♦** | Antwoorder 5♦ na 3♦ – 3♠ (zonder ♥-stopper) | — | — | Nee | `non-forcing` | — |

#### `vierde-kleur` — Vierde Kleur (Fourth Suit Forcing)

- **NBB-herkomst / Kader:** NBB Biedermeijer Blauw (Vierde Kleur Forcing)
- **Categorie:** Antwoorden & Herbiedingen
- **Standaard actief in basisprofiel:** Ja
- **Exclusieve groep:** Geen (vrij combineerbaar)
- **Wederzijds conflict met:** Geen
- **Beschrijving:** Kunstmatig mancheforcing wachtbod in de 4e ongeboden kleur op 2- of 3-niveau (12+ HCP)

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `fsf-2c-na-1d-1h-1s` | **2♣** | Vierde Kleur 2♣ (na 1♦ - 1♥ - 1♠) | 12–37 HCP | ≤3 ♠ | Ja (`[A]`) | `manche-forcing` | — |
| `fsf-3c-na-1d-1s-2h` | **3♣** | Vierde Kleur 3♣ (na 1♦ - 1♠ - 2♥) | 12–37 HCP | ≤3 ♥ | Ja (`[A]`) | `manche-forcing` | — |
| `fsf-3c-na-1h-1s-2d` | **3♣** | Vierde Kleur 3♣ (na 1♥ - 1♠ - 2♦) | 12–37 HCP | ≤2 ♥ | Ja (`[A]`) | `manche-forcing` | — |
| `fsf-2d-na-1c-1h-1s` | **2♦** | Vierde Kleur 2♦ (na 1♣ - 1♥ - 1♠) | 12–37 HCP | ≤3 ♠ | Ja (`[A]`) | `manche-forcing` | — |
| `fsf-2d-na-1h-1s-2c` | **2♦** | Vierde Kleur 2♦ (na 1♥ - 1♠ - 2♣) | 12–37 HCP | ≤2 ♥ | Ja (`[A]`) | `manche-forcing` | — |
| `fsf-3d-na-1c-1s-2h` | **3♦** | Vierde Kleur 3♦ (na 1♣ - 1♠ - 2♥) | 12–37 HCP | ≤3 ♥ | Ja (`[A]`) | `manche-forcing` | — |
| `fsf-2h-na-1c-1d-1s` | **2♥** | Vierde Kleur 2♥ (na 1♣ - 1♦ - 1♠) | 12–37 HCP | ≤3 ♠ | Ja (`[A]`) | `manche-forcing` | — |
| `fsf-2h-na-1c-1s-2d` | **2♥** | Vierde Kleur 2♥ (na 1♣ - 1♠ - 2♦) | 12–37 HCP | — | Ja (`[A]`) | `manche-forcing` | — |
| `fsf-2h-na-1d-1s-2c` | **2♥** | Vierde Kleur 2♥ (na 1♦ - 1♠ - 2♣) | 12–37 HCP | — | Ja (`[A]`) | `manche-forcing` | — |
| `fsf-2s-na-1c-1h-2d` | **2♠** | Vierde Kleur 2♠ (na 1♣ - 1♥ - 2♦) | 12–37 HCP | — | Ja (`[A]`) | `manche-forcing` | — |
| `fsf-2s-na-1d-1h-2c` | **2♠** | Vierde Kleur 2♠ (na 1♦ - 1♥ - 2♣) | 12–37 HCP | — | Ja (`[A]`) | `manche-forcing` | — |
| `fsf-2s-na-1c-1d-2h` | **2♠** | Vierde Kleur 2♠ (na 1♣ - 1♦ - 2♥) | 12–37 HCP | ≤3 ♥ | Ja (`[A]`) | `manche-forcing` | — |
| `fsf-opener-2h-na-1h-1s-2c-2d` | **2♥** | Opener 2♥ na 1♥ – 1♠ – 2♣ – 2♦ (4e kleur) | — | 5+ ♥ · ≤2 ♠ | Nee | `manche-forcing` | — |
| `fsf-resp-3c-na-1h-1s-2c-2d-2h` | **3♣** | Antwoorder 3♣ slempoging na 1♥ – 1♠ – 2♣ – 2♦ – 2♥ | 14–37 HCP | 5+ ♣ | Nee | `manche-forcing` | — |
| `fsf-resp-4sa-kwant-na-1h-1s-2c-2d-2h` | **4SA** | Antwoorder Kwantitatieve 4SA na 1♥ – 1♠ – 2♣ – 2♦ – 2♥ (17–19 HCP) | 17–19 HCP | ≤2 ♥ · ≤4 ♣ | Nee | `inviterend` | — |
| `fsf-opener-accept-4sa-6sa-na-2h` | **6SA** | Opener 6SA op kwantitatieve 4SA na 1♥ – 1♠ – 2♣ – 2♦ – 2♥ (14+ HCP) | — | — | Nee | `non-forcing` | — |
| `fsf-opener-pas-4sa-na-2h` | **Pas** | Opener Pas op kwantitatieve 4SA na 1♥ – 1♠ – 2♣ – 2♦ – 2♥ (minimum) | — | — | Nee | `non-forcing` | — |
| `fsf-opener-4c-na-3c` | **4♣** | Opener 4♣ steun na 1♥ – 1♠ – 2♣ – 2♦ – 2♥ – 3♣ | 12–37 HCP | 4+ ♣ | Nee | `forcing-1-ronde` | — |
| `fsf-opener-3h-na-1h-1s-2d-3c` | **3♥** | Opener 3♥ na 1♥ – 1♠ – 2♦ – 3♣ (4e kleur) | — | 5+ ♥ · ≤2 ♠ | Nee | `manche-forcing` | — |
| `fsf-resp-4d-na-1h-1s-2d-3c-3h` | **4♦** | Antwoorder 4♦ slempoging na 1♥ – 1♠ – 2♦ – 3♣ – 3♥ | 14–37 HCP | 3+ ♦ · ≤1 ♥ | Nee | `forcing-1-ronde` | — |
| `fsf-opener-4sa-na-4d-fit` | **4SA** | Opener 4SA RKCB na 1♥ – 1♠ – 2♦ – 3♣ – 3♥ – 4♦ | 12–37 HCP | 5+ ♦ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `fsf-opener-2h-na-1d-1h-1s-2c` | **2♥** | Opener 2♥ na 1♦ – 1♥ – 1♠ – 2♣ (3-krt ♥ steun) | — | 3+ ♥ · ≤5 ♦ | Nee | `manche-forcing` | — |
| `fsf-opener-3d-na-1d-1h-1s-2c` | **3♦** | Opener 3♦ na 1♦ – 1♥ – 1♠ – 2♣ (6+ ♦, 16+ HCP) | 16–37 HCP | 6+ ♦ | Nee | `manche-forcing` | — |
| `fsf-resp-4d-na-1d-1h-1s-2c-3d` | **4♦** | Antwoorder 4♦ slempoging na 1♦ – 1♥ – 1♠ – 2♣ – 3♦ | 12–37 HCP | 4+ ♦ | Nee | `forcing-1-ronde` | — |
| `fsf-resp-3d-na-1d-1h-1s-2c-2h` | **3♦** | Antwoorder 3♦ slempoging na 1♦ – 1♥ – 1♠ – 2♣ – 2♥ | 15–37 HCP | 5+ ♦ | Nee | `manche-forcing` | — |
| `fsf-opener-4d-na-3d-ruitenfit` | **4♦** | Opener 4♦ steun na 1♦ – 1♥ – 1♠ – 2♣ – 2♥ – 3♦ | 12–37 HCP | 4+ ♦ | Nee | `forcing-1-ronde` | — |
| `fsf-opener-2h-na-1c-1h-1s-2d` | **2♥** | Opener 2♥ na 1♣ – 1♥ – 1♠ – 2♦ (vertraagde ♥-steun) | — | 3+ ♥ | Nee | `manche-forcing` | — |
| `fsf-opener-2sa-na-1c-1h-1s-2d` | **2SA** | Opener 2SA na 1♣ – 1♥ – 1♠ – 2♦ (♦-dekking, geen ♥-fit) | — | ≤2 ♥ | Nee | `manche-forcing` | — |
| `fsf-opener-3h-na-2s-fsf` | **3♥** | Opener 3♥ na 4e kleur forcing 2♠ (vertraagde ♥-steun) | — | 3+ ♥ | Nee | `manche-forcing` | — |
| `fsf-opener-2sa-na-2s-fsf` | **2SA** | Opener 2SA na 4e kleur forcing 2♠ (♠-dekking, geen ♥-fit) | — | ≤2 ♥ | Nee | `manche-forcing` | — |
| `fsf-opener-2s-na-1cdh-1s-fsf` | **2♠** | Opener 2♠ na 4e kleur forcing (vertraagde ♠-steun) | — | 3+ ♠ | Nee | `manche-forcing` | — |
| `fsf-opener-2sa-na-1cd-1s-fsf` | **2SA** | Opener 2SA na 4e kleur forcing 2♥ (♥-dekking, geen ♠-fit) | — | — | Nee | `manche-forcing` | — |
| `fsf-opener-3d-na-1c-1d-1s-2h` | **3♦** | Opener 3♦ steun na 1♣ – 1♦ – 1♠ – 2♥ (4+ ♦) | 12–37 HCP | 4+ ♦ | Nee | `manche-forcing` | — |
| `fsf-resp-4sa-rkcb-na-1c-1d-1s-2h-3d` | **4SA** | Antwoorder 4SA RKCB na 1♣ – 1♦ – 1♠ – 2♥ – 3♦ (slempoging ♦) | 14–37 HCP | 4+ ♦ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `fsf-resp-3sa-na-1c-1d-1s-2h-3d` | **3SA** | Antwoorder 3SA na 1♣ – 1♦ – 1♠ – 2♥ – 3♦ (♥-stopper) | — | — | Nee | `non-forcing` | — |
| `fsf-resp-5d-na-1c-1d-1s-2h-3d` | **5♦** | Antwoorder 5♦ manche na 1♣ – 1♦ – 1♠ – 2♥ – 3♦ (geen ♥-stopper) | — | 4+ ♦ | Nee | `non-forcing` | — |
| `fsf-resp-4h-na-2h-steun` | **4♥** | Antwoorder 4♥ manche na vertraagde 2♥-steun (12–15 HCP) | 12–15 HCP | 5+ ♥ | Nee | `non-forcing` | — |
| `fsf-opener-4h-na-2sa-3sa` | **4♥** | Opener correctie 4♥ na 4e kleur – 2SA – 3SA (3+ ♥) | — | 3+ ♥ | Nee | `non-forcing` | — |
| `fsf-opener-4s-na-2sa-3sa` | **4♠** | Opener correctie 4♠ na 4e kleur – 2SA – 3SA (3+ ♠) | — | 3+ ♠ | Nee | `non-forcing` | — |
| `fsf-opener-pas-na-2sa-3sa-min` | **Pas** | Opener past op 3SA na 4e kleur – 2SA (minimum zonder fit) | 11–15 HCP | — | Nee | `non-forcing` | — |
| `fsf-resp-3d-na-1c-1d-1s-2h-2sa` | **3♦** | Antwoorder 3♦ slempoging na 1♣ – 1♦ – 1♠ – 2♥ – 2SA (6+ ♦, 15+ HCP) | 15–37 HCP | 6+ ♦ | Nee | `manche-forcing` | — |
| `fsf-opener-4d-na-2sa-3d` | **4♦** | Opener 4♦ slemsteun na 4e kleur – 2SA – 3♦ (3+ ♦ met honneur of 4+ ♦) | — | — | Nee | `manche-forcing` | — |
| `fsf-opener-3sa-na-2sa-3d` | **3SA** | Opener 3SA na 4e kleur – 2SA – 3♦ (geen ruitenfit) | — | — | Nee | `non-forcing` | — |
| `fsf-2h-na-1s-2c-2d` | **2♥** | Vierde Kleur 2♥ (na 1♠ – 2♣ – 2♦) | 12–37 HCP | — | Ja (`[A]`) | `manche-forcing` | — |
| `fsf-2s-na-1h-2c-2d` | **2♠** | Vierde Kleur 2♠ (na 1♥ – 2♣ – 2♦) | 12–37 HCP | — | Ja (`[A]`) | `manche-forcing` | — |
| `fsf-3d-na-1s-2c-2h` | **3♦** | Vierde Kleur 3♦ (na 1♠ – 2♣ – 2♥) | 12–37 HCP | ≤3 ♥ | Ja (`[A]`) | `manche-forcing` | — |
| `fsf-3c-na-1s-2d-2h` | **3♣** | Vierde Kleur 3♣ (na 1♠ – 2♦ – 2♥) | 12–37 HCP | ≤3 ♥ | Ja (`[A]`) | `manche-forcing` | — |
| `fsf-3d-na-1h-2c-2s` | **3♦** | Vierde Kleur 3♦ (na 1♥ – 2♣ – 2♠) | 12–37 HCP | ≤3 ♠ | Ja (`[A]`) | `manche-forcing` | — |
| `fsf-3c-na-1h-2d-2s` | **3♣** | Vierde Kleur 3♣ (na 1♥ – 2♦ – 2♠) | 12–37 HCP | ≤3 ♠ | Ja (`[A]`) | `manche-forcing` | — |
| `fsf-opener-3d-na-1s-2c-2d-2h` | **3♦** | Opener 3♦ na 1♠ – 2♣ – 2♦ – 2♥ (5-5 ♠/♦) | — | 5+ ♦ | Nee | `manche-forcing` | — |
| `fsf-opener-3c-na-1s-2c-2d-2h` | **3♣** | Opener 3♣ na 1♠ – 2♣ – 2♦ – 2♥ (3+ ♣, ≤4 ♦) | — | ≤4 ♦ · 3+ ♣ | Nee | `manche-forcing` | — |
| `fsf-opener-2sa-na-1s-2c-2d-2h` | **2SA** | Opener 2SA na 1♠ – 2♣ – 2♦ – 2♥ (♥-dekking) | — | ≤4 ♦ | Nee | `manche-forcing` | — |
| `fsf-opener-2s-na-1s-2c-2d-2h` | **2♠** | Opener 2♠ na 1♠ – 2♣ – 2♦ – 2♥ (herhaling / wachtbod) | — | ≤4 ♦ | Nee | `manche-forcing` | — |
| `fsf-opener-3d-na-1h-2c-2d-2s` | **3♦** | Opener 3♦ na 1♥ – 2♣ – 2♦ – 2♠ (5-5 ♥/♦) | — | 5+ ♦ | Nee | `manche-forcing` | — |
| `fsf-opener-3c-na-1h-2c-2d-2s` | **3♣** | Opener 3♣ na 1♥ – 2♣ – 2♦ – 2♠ (3+ ♣, ≤4 ♦) | — | ≤4 ♦ · 3+ ♣ | Nee | `manche-forcing` | — |
| `fsf-opener-2sa-na-1h-2c-2d-2s` | **2SA** | Opener 2SA na 1♥ – 2♣ – 2♦ – 2♠ (♠-dekking) | — | ≤4 ♦ | Nee | `manche-forcing` | — |
| `fsf-opener-2h-na-1h-2c-2d-2s` | **2♥** | Opener 2♥ na 1♥ – 2♣ – 2♦ – 2♠ (herhaling / wachtbod) | — | ≤4 ♦ | Nee | `manche-forcing` | — |
| `fsf-resp-3s-slempoging-na-1s-2c-2d-2h` | **3♠** | Antwoorder 3♠ slempoging na 1♠ – 2♣ – 2♦ – 2♥ | 15–37 HCP | — | Nee | `manche-forcing` | — |
| `fsf-resp-4s-signoff-na-1s-2c-2d-2h` | **4♠** | Antwoorder 4♠ manche na 1♠ – 2♣ – 2♦ – 2♥ (12–14 HCP) | 12–14 HCP | — | Nee | `non-forcing` | — |
| `fsf-resp-4d-slempoging-na-1s-2c-2d-2h-3d` | **4♦** | Antwoorder 4♦ slempoging na 1♠ – 2♣ – 2♦ – 2♥ – 3♦ | 15–37 HCP | 3+ ♦ | Nee | `manche-forcing` | — |
| `fsf-resp-3sa-na-1s-2c-2d-2h` | **3SA** | Antwoorder 3SA na 1♠ – 2♣ – 2♦ – 2♥ | 12–37 HCP | — | Nee | `non-forcing` | — |
| `fsf-resp-5d-signoff-na-1s-2c-2d-2h-3d` | **5♦** | Antwoorder 5♦ na 1♠ – 2♣ – 2♦ – 2♥ – 3♦ (zonder ♥-dekking) | 12–14 HCP | 3+ ♦ | Nee | `non-forcing` | — |
| `fsf-resp-3h-slempoging-na-1h-2c-2d-2s` | **3♥** | Antwoorder 3♥ slempoging na 1♥ – 2♣ – 2♦ – 2♠ | 15–37 HCP | — | Nee | `manche-forcing` | — |
| `fsf-resp-4h-signoff-na-1h-2c-2d-2s` | **4♥** | Antwoorder 4♥ manche na 1♥ – 2♣ – 2♦ – 2♠ (12–14 HCP) | 12–14 HCP | — | Nee | `non-forcing` | — |
| `fsf-resp-3sa-na-1h-2c-2d-2s` | **3SA** | Antwoorder 3SA na 1♥ – 2♣ – 2♦ – 2♠ | 12–37 HCP | — | Nee | `non-forcing` | — |
| `fsf-opener-cue-4c-na-3s` | **4♣** | Opener controlebod 4♣ na 4e kleur – 3♠ | 11–37 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `fsf-opener-cue-4d-na-3s` | **4♦** | Opener controlebod 4♦ na 4e kleur – 3♠ | 11–37 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `fsf-opener-cue-4h-na-3s` | **4♥** | Opener controlebod 4♥ na 4e kleur – 3♠ | 11–37 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `fsf-opener-4s-signoff-na-3s` | **4♠** | Opener afronding 4♠ na 4e kleur – 3♠ (minimum zonder controlebod) | 11–13 HCP | — | Nee | `non-forcing` | — |
| `fsf-resp-cue-4d-na-4c` | **4♦** | Antwoorder controlebod 4♦ na 3♠ – 4♣ | 14–37 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `fsf-resp-cue-4h-na-4cd` | **4♥** | Antwoorder controlebod 4♥ na 3♠ – 4♣/4♦ | 14–37 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `fsf-resp-4s-signoff-na-cue` | **4♠** | Antwoorder afronding 4♠ na controlebod (geen verdere controle) | 12–37 HCP | — | Nee | `non-forcing` | — |
| `fsf-opener-cue-4h-na-4d` | **4♥** | Opener controlebod 4♥ na 3♠ – 4♣ – 4♦ | 11–37 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `fsf-opener-4s-signoff-na-4cd` | **4♠** | Opener afronding 4♠ na 3♠ – 4♣ – 4♦ (geen ♥-controle) | — | 2+ ♥ | Nee | `non-forcing` | — |
| `fsf-opener-4s-signoff-na-4c-4h` | **4♠** | Opener afronding 4♠ na 3♠ – 4♣ – 4♥ (geen ♦-controle) | — | 2+ ♦ | Nee | `non-forcing` | — |
| `fsf-2d-slem-na-1c-1h-1s` | **2♦** | Vierde Kleur 2♦ slempoging na 1♣ – 1♥ – 1♠ (17+ HCP, 4+ ♠) | 17–37 HCP | 4+ ♠ | Ja (`[A]`) | `manche-forcing` | — |
| `fsf-2c-slem-na-1d-1h-1s` | **2♣** | Vierde Kleur 2♣ slempoging na 1♦ – 1♥ – 1♠ (17+ HCP, 4+ ♠) | 17–37 HCP | 4+ ♠ | Ja (`[A]`) | `manche-forcing` | — |
| `fsf-opener-3c-na-1c-1h-1s-2d` | **3♣** | Opener 3♣ na 1♣ – 1♥ – 1♠ – 2♦ (5+ ♣, geen ♥-fit of ♦-dekking) | — | ≤2 ♥ · 5+ ♣ | Nee | `manche-forcing` | — |
| `fsf-opener-2s-na-1c-1h-1s-2d` | **2♠** | Opener 2♠ wachtbod na 1♣ – 1♥ – 1♠ – 2♦ | — | ≤2 ♥ | Nee | `manche-forcing` | — |
| `fsf-opener-2sa-na-1d-1h-1s-2c` | **2SA** | Opener 2SA na 1♦ – 1♥ – 1♠ – 2♣ (♣-dekking, geen ♥-fit) | — | ≤2 ♥ · ≤4 ♦ | Nee | `manche-forcing` | — |
| `fsf-opener-2s-na-1d-1h-1s-2c` | **2♠** | Opener 2♠ wachtbod na 1♦ – 1♥ – 1♠ – 2♣ | — | ≤2 ♥ | Nee | `manche-forcing` | — |
| `fsf-resp-3s-slempoging-na-1m-1h-1s` | **3♠** | Antwoorder 3♠ slempoging na 1♣/1♦ – 1♥ – 1♠ – 4e kleur | 17–37 HCP | 4+ ♠ | Nee | `manche-forcing` | — |
| `fsf-opener-cue-4c-na-1m-1h-1s-3s` | **4♣** | Opener controlebod 4♣ na 1m – 1♥ – 1♠ – 4e kleur – 3♠ | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `fsf-opener-cue-4d-na-1m-1h-1s-3s` | **4♦** | Opener controlebod 4♦ na 1m – 1♥ – 1♠ – 4e kleur – 3♠ | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `fsf-opener-cue-4h-na-1m-1h-1s-3s` | **4♥** | Opener controlebod 4♥ na 1m – 1♥ – 1♠ – 4e kleur – 3♠ | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `fsf-opener-4s-signoff-na-1m-1h-1s-3s` | **4♠** | Opener afronding 4♠ na 1m – 1♥ – 1♠ – 4e kleur – 3♠ (minimum) | 8–13 HCP | — | Nee | `non-forcing` | — |
| `fsf-resp-cue-4d-na-1m-1h-1s-4c` | **4♦** | Antwoorder controlebod 4♦ na 1m – 1♥ – 1♠ – ... – 3♠ – 4♣ | 17–37 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `fsf-resp-4s-signoff-na-1m-1h-1s-cue` | **4♠** | Antwoorder afronding 4♠ na controlebod (ontbrekende zijcontrole) | 12–37 HCP | — | Nee | `non-forcing` | — |

#### `lebensohl` — Lebensohl na 1SA

- **NBB-herkomst / Kader:** NBB Biedermeijer Blauw & Rood (Lebensohl 2SA-relais na tussenbod op 1SA)
- **Categorie:** Antwoorden & Herbiedingen
- **Standaard actief in basisprofiel:** Ja
- **Exclusieve groep:** Geen (vrij combineerbaar)
- **Wederzijds conflict met:** Geen
- **Beschrijving:** 2SA-relais naar 3♣ na tussenbod op 2-niveau over onze 1SA-opening: slow shows stopper (2SA→3♣→3SA/cuebid) vs. fast denies stopper (direct 3SA/cuebid)

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `lebensohl-opener-3c-verplicht` | **3♣** | Lebensohl 3♣ (Verplicht Relais Antwoord) | — | — | Ja (`[A]`) | `non-forcing` | — |
| `lebensohl-opener-na-cuebid-4s` | **4♠** | Lebensohl Opener 4♠ na Cuebid Stayman | — | 4+ ♠ | Nee | `non-forcing` | — |
| `lebensohl-opener-na-cuebid-4h` | **4♥** | Lebensohl Opener 4♥ na Cuebid Stayman | — | 4+ ♥ | Nee | `non-forcing` | — |
| `lebensohl-opener-na-cuebid-3sa` | **3SA** | Lebensohl Opener 3SA na Cuebid Stayman | — | — | Nee | `non-forcing` | — |
| `lebensohl-direct-cuebid-3d` | **3♦** | Lebensohl Direct Cuebid 3♦ (Stayman zonder ♦-dekking) | 10–37 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `lebensohl-direct-cuebid-3h` | **3♥** | Lebensohl Direct Cuebid 3♥ (Stayman voor ♠ zonder ♥-dekking) | 10–37 HCP | 4 ♠ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `lebensohl-direct-cuebid-3s` | **3♠** | Lebensohl Direct Cuebid 3♠ (Stayman voor ♥ zonder ♠-dekking) | 10–37 HCP | 4 ♥ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `lebensohl-direct-3sa` | **3SA** | Lebensohl Direct 3SA (Fast denies: zonder dekking) | 10–37 HCP | ≤4 ♠ · ≤4 ♥ · ≤4 ♦ · ≤4 ♣ | Nee | `non-forcing` | — |
| `lebensohl-2sa-stayman-met-stopper` | **2SA** | Lebensohl 2SA Relais (Slow shows: Stayman mét dekking) | 10–37 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `lebensohl-2sa-met-stopper` | **2SA** | Lebensohl 2SA Relais (Slow shows: 3SA mét dekking) | 10–37 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `lebensohl-2sa-mancheforcing` | **2SA** | Lebensohl 2SA Relais (Mancheforcing met 5+ kaart) | 12–37 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `lebensohl-2sa-zwak` | **2SA** | Lebensohl 2SA Relais (Zwak afzwaaien 0-7 HCP) | 0–7 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `lebensohl-direct-3s` | **3♠** | Lebensohl Direct 3♠ (Inviterend 8-11 HCP) | 8–11 HCP | 5+ ♠ | Nee | `inviterend` | — |
| `lebensohl-direct-3h` | **3♥** | Lebensohl Direct 3♥ (Inviterend 8-11 HCP) | 8–11 HCP | 5+ ♥ | Nee | `inviterend` | — |
| `lebensohl-direct-3d` | **3♦** | Lebensohl Direct 3♦ (Inviterend 8-11 HCP) | 8–11 HCP | 5+ ♦ | Nee | `inviterend` | — |
| `lebensohl-rebid-cuebid-3d` | **3♦** | Lebensohl Cuebid 3♦ (Slow shows: Stayman mét ♦-dekking) | 10–37 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `lebensohl-rebid-cuebid-3h` | **3♥** | Lebensohl Cuebid 3♥ (Slow shows: Stayman voor ♠ mét ♥-dekking) | 10–37 HCP | 4 ♠ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `lebensohl-rebid-cuebid-3s` | **3♠** | Lebensohl Cuebid 3♠ (Slow shows: Stayman voor ♥ mét ♠-dekking) | 10–37 HCP | 4 ♥ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `lebensohl-rebid-gf-3s` | **3♠** | Lebensohl 3♠ GF (via 2SA -> 3♣) | 12–37 HCP | 5+ ♠ | Nee | `manche-forcing` | — |
| `lebensohl-rebid-gf-3h` | **3♥** | Lebensohl 3♥ GF (via 2SA -> 3♣) | 12–37 HCP | 5+ ♥ | Nee | `manche-forcing` | — |
| `lebensohl-rebid-gf-3d` | **3♦** | Lebensohl 3♦ GF (via 2SA -> 3♣) | 12–37 HCP | 5+ ♦ | Nee | `manche-forcing` | — |
| `lebensohl-rebid-zwak-pas-3c` | **Pas** | Lebensohl Zwak Pas op 3♣ | 0–7 HCP | 5+ ♣ | Nee | `non-forcing` | — |
| `lebensohl-rebid-3sa-met-stopper` | **3SA** | Lebensohl 3SA mét dekking (via 2SA -> 3♣) | 10–37 HCP | — | Nee | `non-forcing` | — |
| `lebensohl-rebid-zwak-3s` | **3♠** | Lebensohl Zwak Afzwaaien 3♠ | 0–7 HCP | 5+ ♠ | Nee | `non-forcing` | — |
| `lebensohl-rebid-zwak-3h` | **3♥** | Lebensohl Zwak Afzwaaien 3♥ | 0–7 HCP | 5+ ♥ | Nee | `non-forcing` | — |
| `lebensohl-rebid-zwak-3d` | **3♦** | Lebensohl Zwak Afzwaaien 3♦ | 0–7 HCP | 5+ ♦ | Nee | `non-forcing` | — |

### Categorie 3: Competitief & Verdediging

*Kleur- en sprongvolgbiedingen, Michaels & Unusual 2SA, Ghestem, Informatie-/Negatief-/Steun-/Responsief-/Heropenings-/Maximaal Doublet, Multi-Landy, Landy, Cappelletti, DONT, Strafdoublet 1SA en Verdediging tegen Multi & Muiderberg*

#### `volgbieden` — Kleurvolgbiedingen & 1SA Volgbod

- **NBB-herkomst / Kader:** NBB Biedermeijer Groen & Blauw (1- en 2-niveau kleurvolgbod + 1SA-volgbod)
- **Categorie:** Competitief & Verdediging
- **Standaard actief in basisprofiel:** Ja
- **Exclusieve groep:** Geen (vrij combineerbaar)
- **Wederzijds conflict met:** Geen
- **Beschrijving:** Enkelvoudige kleurvolgbiedingen (1- en 2-niveau), direct 1SA-volgbod (15-17 HCP met stopper) en volledige antwoorden (steun, cuebid, preëmptieve sprongsteun, nieuwe kleur en SA)

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `overcall-1sa` | **1SA** | 1SA Volgbod (15-17 HCP) | 15–17 HCP | — | Nee | `non-forcing` | — |
| `overcall-1s` | **1♠** | 1♠ Volgbod (8–16 HCP, 5+ ♠) | — | — | Nee | `non-forcing` | — |
| `overcall-1h` | **1♥** | 1♥ Volgbod (8–16 HCP, 5+ ♥) | — | — | Nee | `non-forcing` | — |
| `overcall-1d` | **1♦** | 1♦ Volgbod (8–16 HCP, 5+ ♦) | — | — | Nee | `non-forcing` | — |
| `overcall-2h` | **2♥** | 2♥ Volgbod (10-16 HCP, 5+ ♥) | — | — | Nee | `non-forcing` | — |
| `overcall-2d` | **2♦** | 2♦ Volgbod (10-16 HCP, 5+ ♦) | — | — | Nee | `non-forcing` | — |
| `overcall-2c` | **2♣** | 2♣ Volgbod (10-16 HCP, 5+ ♣) | — | — | Nee | `non-forcing` | — |
| `advancer-3c-constructief-na-zwak-2dh-2s` | **3♣** | Advancer 3♣ Constructief na 2♠-Volgbod op Zwakke 2♦/2♥ (10+ HCP, 5+ ♣) | 10–37 HCP | ≤2 ♠ · 5+ ♣ | Nee | `forcing-1-ronde` | — |
| `advancer-3h-constructief-na-zwak-2d-2s` | **3♥** | Advancer 3♥ Constructief na 2♠-Volgbod op Zwakke 2♦ (10+ HCP, 5+ ♥) | 10–37 HCP | ≤2 ♠ · 5+ ♥ | Nee | `forcing-1-ronde` | — |
| `overcall-rebid-4s-na-zwak-2dh-2s-3ch` | **4♠** | Volgbieder 4♠ na Zwakke 2♦/2♥ – 2♠ – 3♣/3♥ (13+ HCP, solide 6+ ♠) | 13–37 HCP | 6+ ♠ | Nee | `non-forcing` | — |
| `overcall-rebid-3s-na-zwak-2dh-2s-3c` | **3♠** | Volgbieder 3♠ Herbieding na Zwakke 2♦/2♥ – 2♠ – 3♣ | — | 6+ ♠ | Nee | `non-forcing` | — |
| `advancer-cuebid-2c-na-1s` | **2♣** | Advancer Cuebid 2♣ (10+ HCP, 3+ ♠) | 10–37 HCP | 3+ ♠ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `advancer-cuebid-2c-na-1h` | **2♣** | Advancer Cuebid 2♣ (10+ HCP, 3+ ♥) | 10–37 HCP | 3+ ♥ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `advancer-cuebid-2c-na-1d` | **2♣** | Advancer Cuebid 2♣ (10+ HCP, 3+ ♦) | 10–37 HCP | 3+ ♦ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `advancer-cuebid-2d-na-1s` | **2♦** | Advancer Cuebid 2♦ (10+ HCP, 3+ ♠) | 10–37 HCP | 3+ ♠ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `advancer-cuebid-2d-na-1h` | **2♦** | Advancer Cuebid 2♦ (10+ HCP, 3+ ♥) | 10–37 HCP | 3+ ♥ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `advancer-cuebid-2d-na-2c` | **2♦** | Advancer Cuebid 2♦ (10+ HCP, 3+ ♣) | 10–37 HCP | 3+ ♣ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `advancer-cuebid-2h-na-1s` | **2♥** | Advancer Cuebid 2♥ (10+ HCP, 3+ ♠) | 10–37 HCP | 3+ ♠ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `advancer-cuebid-2h-na-2d` | **2♥** | Advancer Cuebid 2♥ (10+ HCP, 3+ ♦) | 10–37 HCP | 3+ ♦ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `advancer-cuebid-2h-na-2c` | **2♥** | Advancer Cuebid 2♥ (10+ HCP, 3+ ♣) | 10–37 HCP | 3+ ♣ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `advancer-cuebid-2s-na-2h` | **2♠** | Advancer Cuebid 2♠ (10+ HCP, 3+ ♥) | 10–37 HCP | 3+ ♥ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `advancer-cuebid-2s-na-2d` | **2♠** | Advancer Cuebid 2♠ (10+ HCP, 3+ ♦) | 10–37 HCP | 3+ ♦ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `advancer-cuebid-2s-na-2c` | **2♠** | Advancer Cuebid 2♠ (10+ HCP, 3+ ♣) | 10–37 HCP | 3+ ♣ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `advancer-sprongsteun-3s` | **3♠** | Advancer Preëmptieve Sprongsteun 3♠ (4-8 HCP, 4+ ♠) | 4–8 HCP | 4+ ♠ | Nee | `non-forcing` | — |
| `advancer-sprongsteun-3h` | **3♥** | Advancer Preëmptieve Sprongsteun 3♥ (4-8 HCP, 4+ ♥) | 4–8 HCP | 4+ ♥ | Nee | `non-forcing` | — |
| `advancer-sprongsteun-3d` | **3♦** | Advancer Preëmptieve Sprongsteun 3♦ (4-8 HCP, 4+ ♦) | 4–8 HCP | 4+ ♦ | Nee | `non-forcing` | — |
| `advancer-steun-2s` | **2♠** | Advancer Enkelvoudige Steun 2♠ (6-9 HCP, 3+ ♠) | 6–9 HCP | 3+ ♠ | Nee | `non-forcing` | — |
| `advancer-steun-2h` | **2♥** | Advancer Enkelvoudige Steun 2♥ (6-9 HCP, 3+ ♥) | 6–9 HCP | 3+ ♥ | Nee | `non-forcing` | — |
| `advancer-steun-2d` | **2♦** | Advancer Enkelvoudige Steun 2♦ (6-9 HCP, 3+ ♦) | 6–9 HCP | 3+ ♦ | Nee | `non-forcing` | — |
| `advancer-steun-3h-na-2h` | **3♥** | Advancer Steun 3♥ na 2♥ volgbod (6-9 HCP, 3+ ♥) | 6–9 HCP | 3+ ♥ | Nee | `non-forcing` | — |
| `advancer-steun-3d-na-2d` | **3♦** | Advancer Steun 3♦ na 2♦ volgbod (6–11 HCP, 3+ ♦) | — | 3+ ♦ | Nee | `non-forcing` | — |
| `advancer-steun-3c-na-2c` | **3♣** | Advancer Steun 3♣ na 2♣ volgbod (6–11 HCP, 3+ ♣) | — | 3+ ♣ | Nee | `non-forcing` | — |
| `advancer-nieuwe-kleur-1s` | **1♠** | Advancer Nieuwe Kleur 1♠ (8+ HCP, 5+ ♠) | 8–37 HCP | 5+ ♠ | Nee | `forcing-1-ronde` | — |
| `advancer-nieuwe-kleur-1h` | **1♥** | Advancer Nieuwe Kleur 1♥ (8+ HCP, 5+ ♥) | 8–37 HCP | 5+ ♥ | Nee | `forcing-1-ronde` | — |
| `advancer-nieuwe-kleur-2s` | **2♠** | Advancer Nieuwe Kleur 2♠ (10+ HCP, 5+ ♠) | 10–37 HCP | 5+ ♠ | Nee | `forcing-1-ronde` | — |
| `advancer-nieuwe-kleur-2h` | **2♥** | Advancer Nieuwe Kleur 2♥ (10+ HCP, 5+ ♥) | 10–37 HCP | 5+ ♥ | Nee | `forcing-1-ronde` | — |
| `advancer-nieuwe-kleur-2d` | **2♦** | Advancer Nieuwe Kleur 2♦ (10+ HCP, 5+ ♦) | 10–37 HCP | 5+ ♦ | Nee | `forcing-1-ronde` | — |
| `advancer-nieuwe-kleur-2c` | **2♣** | Advancer Nieuwe Kleur 2♣ (10+ HCP, 5+ ♣) | 10–37 HCP | 5+ ♣ | Nee | `forcing-1-ronde` | — |
| `advancer-3sa` | **3SA** | Advancer 3SA met Stopper (13+ HCP) | 13–37 HCP | — | Nee | `non-forcing` | — |
| `advancer-2sa` | **2SA** | Advancer 2SA Inviterend met Stopper (11-12 HCP) | 11–12 HCP | — | Nee | `inviterend` | — |
| `advancer-1sa` | **1SA** | Advancer 1SA met Stopper (8-10 HCP) | 8–10 HCP | — | Nee | `non-forcing` | — |
| `leaping-lebensohl-4c-harten` | **4♣** | Leaping Lebensohl 4♣ (♣ + andere major) | 14–37 HCP | 5+ ♣ | Ja (`[A]`) | `manche-forcing` | — |
| `leaping-lebensohl-4d-harten` | **4♦** | Leaping Lebensohl 4♦ (♦ + andere major) | 14–37 HCP | 5+ ♦ | Ja (`[A]`) | `manche-forcing` | — |
| `overcall-4s-na-3sa` | **4♠** | 4♠ Volgbod na vijandelijke 3SA-opening (6+ ♠, 13+ HCP) | 13–37 HCP | 6+ ♠ | Nee | `non-forcing` | — |
| `overcall-4h-na-3sa` | **4♥** | 4♥ Volgbod na vijandelijke 3SA-opening (6+ ♥, 13+ HCP) | 13–37 HCP | 6+ ♥ | Nee | `non-forcing` | — |
| `overcall-rebid-na-cuebid-3sa` | **3SA** | Volgbieder 3SA na Advancer Cuebid (14+ HCP, stopper) | 14–37 HCP | — | Nee | `non-forcing` | — |
| `overcall-rebid-na-cuebid-2sa` | **2SA** | Volgbieder 2SA na Advancer Cuebid (11–13 HCP, stopper) | 11–13 HCP | — | Nee | `inviterend` | — |
| `overcall-rebid-na-cuebid-min` | **3♣** | Volgbieder Minimum 3♣ na Advancer Cuebid (8–13 HCP) | 8–13 HCP | 5+ ♣ | Nee | `non-forcing` | — |
| `overcall-rebid-na-cuebid-min-2s` | **2♠** | Volgbieder Minimum 2♠ na Advancer Cuebid (8–13 HCP) | 8–13 HCP | 5+ ♠ | Nee | `non-forcing` | — |
| `advancer-steun-4s-preempt-na-1s` | **4♠** | Advancer Preëmptieve Sprong 4♠ na 1♠-Volgbod (0–8 HCP, 5+ ♠) | 0–8 HCP | 5+ ♠ | Nee | `non-forcing` | — |
| `volg-1sa-systemon-2d` | **2♦** | System-on 2♦ Jacoby Transfer na 1SA-Volgbod (5+ ♥) | — | 5+ ♥ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `volg-1sa-systemon-2h` | **2♥** | System-on 2♥ Jacoby Transfer na 1SA-Volgbod (5+ ♠) | — | 5+ ♠ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `volg-1sa-systemon-2c` | **2♣** | System-on 2♣ Stayman na 1SA-Volgbod (8+ HCP, 4-krt hoog) | 8–37 HCP | — | Nee | `forcing-1-ronde` | — |
| `volg-1sa-systemon-rebid-2h` | **2♥** | System-on Volgbieder 2♥ Transfer-acceptatie na 1SA – 2♦ | — | — | Nee | `non-forcing` | — |
| `volg-1sa-systemon-rebid-2s` | **2♠** | System-on Volgbieder 2♠ Transfer-acceptatie na 1SA – 2♥ | — | — | Nee | `non-forcing` | — |
| `volg-1sa-systemon-resp-4h` | **4♥** | System-on Advancer 4♥ Manchebod na 1SA – 2♦ – 2♥ | — | — | Nee | `non-forcing` | — |
| `volg-1sa-systemon-resp-4s` | **4♠** | System-on Advancer 4♠ Manchebod na 1SA – 2♥ – 2♠ | — | — | Nee | `non-forcing` | — |
| `comp-opener-7kaart-4s` | **4♠** | Opener 4♠ met Zelfstandige 7-kaart ♠ in Competitie | 11–37 HCP | 7+ ♠ · ≤1 ♥ | Nee | `non-forcing` | — |
| `comp-opener-7kaart-4h` | **4♥** | Opener 4♥ met Zelfstandige 7-kaart ♥ in Competitie | 11–37 HCP | 7+ ♥ · ≤1 ♠ | Nee | `non-forcing` | — |
| `comp-opener-tweekleur-5c-na-4s` | **5♣** | Opener 5♣ Tweekleurenspel na 1♦ – (1♠) – X – (4♠) | 13–37 HCP | 5+ ♦ · 5+ ♣ · ≤1 ♠ | Nee | `non-forcing` | — |
| `comp-resp-5d-na-5c` | **5♦** | Antwoorder Correctie naar 5♦ na 5♣ (4+ ♦) | — | 4+ ♦ · ≤3 ♣ | Nee | `non-forcing` | — |
| `comp-opener-tweekleur-3c-na-2s` | **3♣** | Opener 3♣ Tweekleurenspel na 1♣/1♦ – (1♠) – Pas – (2♠) | 11–37 HCP | 5+ ♦ · 5+ ♣ · ≤2 ♠ | Nee | `non-forcing` | — |
| `comp-advancer-4s-na-3c` | **4♠** | Volgbieder 4♠ na 1♦ – (1♠) – 2♠ – (3♣) | 12–37 HCP | 6+ ♠ | Nee | `non-forcing` | — |
| `comp-resp-5c-na-4s` | **5♣** | Antwoorder Verdedigingsbod 5♣ over 4♠ (5+ ♣) | 3–11 HCP | 5+ ♣ · ≤3 ♠ | Nee | `non-forcing` | — |
| `comp-straf-x-na-5c` | **D** | Strafdoublet (X) na 4♠ – (5♣) | — | — | Nee | `non-forcing` | — |
| `comp-pas-na-straf-x` | **Pas** | Pas op partners strafdoublet (X) na 5♣ | 0–37 HCP | — | Nee | `non-forcing` | — |
| `overcall-uitbal-1s-sterk` | **1♠** | Uitbalanceer-volgbod 1♠ (15–17 HCP, 5+ ♠) | 15–17 HCP | 5+ ♠ | Nee | `non-forcing` | — |
| `overcall-uitbal-1h-sterk` | **1♥** | Uitbalanceer-volgbod 1♥ (15–17 HCP, 5+ ♥) | 15–17 HCP | 5+ ♥ | Nee | `non-forcing` | — |
| `comp-resp-2h-escape-na-uitbal` | **2♥** | Antwoorder Ontsnappingsbod 2♥ na Uitbalanceren (6+ ♥, 4–7 HCP) | 4–7 HCP | 6+ ♥ · ≤2 ♦ | Nee | `non-forcing` | — |
| `comp-advancer-2s-na-uitbal-escape` | **2♠** | Uitbalanceerder 2♠ Competitief na 2♥ Ontsnapping (15–18 HCP, 5+ ♠) | 15–18 HCP | 5+ ♠ | Nee | `non-forcing` | — |
| `comp-opener-3h-na-escape` | **3♥** | Opener 3♥ Competitief na 2♥ – (2♠) (17+ HCP, 2+ ♥) | 17–21 HCP | 2+ ♥ | Nee | `non-forcing` | — |
| `comp-opener-4h-na-x-3h` | **4♥** | Opener 4♥ na 1♥ – (X) – 3♥ (extra's / 6+ ♥) | — | — | Nee | `non-forcing` | — |
| `comp-opener-pas-na-x-3h` | **Pas** | Opener Pas na 1♥ – (X) – 3♥ (minimum) | 10–13 HCP | — | Nee | `non-forcing` | — |
| `comp-opener-4s-na-x-3s` | **4♠** | Opener 4♠ na 1♠ – (X) – 3♠ (extra's / 6+ ♠) | — | — | Nee | `non-forcing` | — |
| `comp-resp-4h-na-1h-x-2c-2h` | **4♥** | Antwoorder 4♥ na 1♥ – (X) – 2♣/2♦ – 2♥ (12+ HCP, 3+ ♥) | 12–37 HCP | 3+ ♥ | Nee | `non-forcing` | — |
| `overcall-3c-na-2dhs` | **3♣** | 3♣ Volgbod na Zwakke 2♦/2♥/2♠ (11–16 HCP, 6+ ♣) | 11–16 HCP | 6+ ♣ | Nee | `non-forcing` | — |
| `overcall-3d-na-2hs` | **3♦** | 3♦ Volgbod na Zwakke 2♥/2♠ (11–16 HCP, 6+ ♦) | 11–16 HCP | 6+ ♦ | Nee | `non-forcing` | — |
| `overcall-3h-na-2s` | **3♥** | 3♥ Volgbod na Zwakke 2♠ (11–16 HCP, 6+ ♥) | 11–16 HCP | 6+ ♥ | Nee | `non-forcing` | — |
| `overcall-4c-na-3s` | **4♣** | 4♣ Volgbod na Preëmptieve 3♠ (12–17 HCP, 6+ ♣) | 12–17 HCP | 6+ ♣ · ≤1 ♠ | Nee | `non-forcing` | — |
| `advancer-steun-4c-na-3c-comp` | **4♣** | Advancer 4♣ Steun na (2♠) – 3♣ – (3♠) | 8–12 HCP | 3+ ♣ | Nee | `non-forcing` | — |
| `overcall-2h-na-1x-pas-1s` | **2♥** | 2♥ Volgbod in Sandwichpositie na 1♣/1♦ – Pas – 1♠/1SA | 10–16 HCP | 6+ ♥ | Nee | `non-forcing` | — |
| `comp-opener-3d-na-1d-1s-2h` | **3♦** | Opener 3♦ Competitief na 1♦ – Pas – 1♠ – (2♥) | 12–15 HCP | 6+ ♦ · ≤2 ♠ | Nee | `non-forcing` | — |
| `comp-opener-5d-na-4s` | **5♦** | Opener 5♦ Competitief na 1♦ – (1♠) – Pas – (2♠) – 3♣/4♣ – (4♠) | 14–37 HCP | 6+ ♦ · 5+ ♣ · ≤1 ♠ | Nee | `non-forcing` | — |
| `comp-resp-4h-preempt-na-x` | **4♥** | Antwoorder 4♥ Preëmptief na 1♥ – (X) | 0–7 HCP | 5+ ♥ | Nee | `non-forcing` | — |
| `comp-4sa-minors-na-1h-x-4h` | **4SA** | 4SA Tweekleurenspel (♣+♦) na (1♥) – X – (4♥) | 9–15 HCP | 5+ ♣ · 5+ ♦ · ≤1 ♥ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `comp-info-5c-na-4sa-minors` | **5♣** | Doubleerder 5♣ Keuze na (1♥) – X – (4♥) – 4SA | 10–37 HCP | 4+ ♣ | Nee | `non-forcing` | — |
| `advancer-sprongsteun-3h-na-x` | **3♥** | Advancer Preëmptieve Sprongsteun 3♥ na (1♣/1♦) – 1♥ – (X) | 0–7 HCP | 5+ ♥ · ≤1 ♣ | Nee | `non-forcing` | — |
| `comp-opener-4c-na-1d-1h-x-3h` | **4♣** | Opener 4♣ Herbieding na 1♦ – (1♥) – X – (3♥) | 10–15 HCP | 5+ ♦ · 5+ ♣ · ≤1 ♥ | Nee | `forcing-1-ronde` | — |
| `comp-resp-5c-na-1d-1h-x-3h-4c` | **5♣** | Antwoorder 5♣ Manche na 1♦ – (1♥) – X – (3♥) – 4♣ | 10–37 HCP | 4+ ♣ | Nee | `non-forcing` | — |
| `advancer-nieuwe-kleur-3c-na-2s` | **3♣** | Advancer 3♣ Nieuwe Kleur na (1♠) – 2♥ – (2♠) | 8–12 HCP | 6+ ♣ · ≤1 ♥ | Nee | `non-forcing` | — |
| `comp-opener-3s-na-1s-2h-2s-3c` | **3♠** | Opener 3♠ Competitief na 1♠ – (2♥) – 2♠ – (3♣) | 12–15 HCP | 6+ ♠ · ≤1 ♣ | Nee | `non-forcing` | — |
| `overcall-rebid-5c-na-3c-3s` | **5♣** | Volgbieder 5♣ Manche na (1♠) – 2♥ – (2♠) – 3♣ – (3♠) | 11–16 HCP | 4+ ♣ · ≤1 ♠ | Nee | `non-forcing` | — |
| `advancer-nieuwe-kleur-2s-6kaart` | **2♠** | Advancer Nieuwe Kleur 2♠ met 6-kaart ♠ (6–9 HCP, 6+ ♠) | 6–9 HCP | 6+ ♠ | Nee | `forcing-1-ronde` | — |
| `advancer-nieuwe-kleur-2h-6kaart` | **2♥** | Advancer Nieuwe Kleur 2♥ met 6-kaart ♥ (6–9 HCP, 6+ ♥) | 6–9 HCP | 6+ ♥ | Nee | `forcing-1-ronde` | — |
| `overcall-rebid-4s-na-advancer-2s` | **4♠** | Volgbieder 4♠ Manchesteun na Advancer 2♠ (14+ HCP, 3+ ♠) | 14–18 HCP | 3+ ♠ | Nee | `non-forcing` | — |
| `overcall-rebid-3s-na-advancer-2s` | **3♠** | Volgbieder 3♠ Inviterende Steun na Advancer 2♠ (11–13 HCP, 3+ ♠) | 11–13 HCP | 3+ ♠ | Nee | `inviterend` | — |
| `overcall-rebid-na-cuebid-4s` | **4♠** | Volgbieder 4♠ Manche na Advancer Cuebid (sterk / 6+ ♠ & kortheid) | — | 5+ ♠ | Nee | `non-forcing` | — |
| `overcall-rebid-na-cuebid-3s` | **3♠** | Volgbieder 3♠ Inviterend na Advancer Cuebid (extra speelkracht) | — | 5+ ♠ | Nee | `inviterend` | — |
| `overcall-rebid-na-cuebid-4h` | **4♥** | Volgbieder 4♥ Manche na Advancer Cuebid (sterk / 6+ ♥ & kortheid) | — | 5+ ♥ | Nee | `non-forcing` | — |
| `overcall-rebid-na-cuebid-3h` | **3♥** | Volgbieder 3♥ Inviterend na Advancer Cuebid (extra speelkracht) | — | 5+ ♥ | Nee | `inviterend` | — |
| `overcall-rebid-na-cuebid-min-2h` | **2♥** | Volgbieder Minimum 2♥ na Advancer Cuebid (8–11 HCP) | 8–11 HCP | 5+ ♥ | Nee | `non-forcing` | — |
| `advancer-4s-na-cuebid-3s` | **4♠** | Advancer 4♠ Acceptatie na Cuebid – 3♠ (10+ HCP, 3+ ♠) | 10–37 HCP | 3+ ♠ | Nee | `non-forcing` | — |
| `advancer-4h-na-cuebid-3h` | **4♥** | Advancer 4♥ Acceptatie na Cuebid – 3♥ (10+ HCP, 3+ ♥) | 10–37 HCP | 3+ ♥ | Nee | `non-forcing` | — |
| `advancer-4s-na-cuebid-2s` | **4♠** | Advancer 4♠ na Cuebid – Minimum 2♠ (14+ HCP, 3+ ♠) | 14–37 HCP | 3+ ♠ | Nee | `non-forcing` | — |
| `advancer-4h-na-cuebid-2h` | **4♥** | Advancer 4♥ na Cuebid – Minimum 2♥ (14+ HCP, 3+ ♥) | 14–37 HCP | 3+ ♥ | Nee | `non-forcing` | — |
| `overcall-rebid-na-cuebid-2s-4kaart` | **2♠** | Volgbieder 2♠ Zijkleur na 2-niveau Volgbod + Cuebid (4+ ♠) | 11–37 HCP | 4+ ♠ | Nee | `forcing-1-ronde` | — |
| `overcall-rebid-na-cuebid-2h-4kaart` | **2♥** | Volgbieder 2♥ Zijkleur na 2♣-Volgbod + Cuebid (4+ ♥) | 11–37 HCP | 4+ ♥ · ≤3 ♠ | Nee | `forcing-1-ronde` | — |
| `advancer-4s-na-2m-cue-2s` | **4♠** | Advancer 4♠ Manche na 2-niveau Volgbod – Cuebid – 2♠ (4+ ♠) | 11–37 HCP | 4+ ♠ | Nee | `non-forcing` | — |
| `advancer-3sa-na-2m-cue-2m` | **3SA** | Advancer 3SA na 2-niveau Volgbod – Cuebid – Zijkleur (stopper) | 11–37 HCP | — | Nee | `non-forcing` | — |
| `advancer-3c-na-2c-cue-2m` | **3♣** | Advancer 3♣ Voorkeur na 2♣-Volgbod – Cuebid – Zijkleur (3+ ♣) | 10–37 HCP | 3+ ♣ | Nee | `non-forcing` | — |
| `overcall-rebid-5c-na-cue-2m-3c` | **5♣** | Volgbieder 5♣ Manche na 2♣ – Cuebid – Zijkleur – 3♣ (sterk, kortheid) | 13–37 HCP | 6+ ♣ | Nee | `non-forcing` | — |
| `overcall-rebid-na-cuebid-sterk-4c` | **4♣** | Volgbieder Sterk 4♣ na 2♣-Volgbod + Cuebid (14+ HCP, 6+ ♣, geen stopper) | 14–37 HCP | 6+ ♣ | Nee | `inviterend` | — |
| `advancer-5c-na-4c-cuebid` | **5♣** | Advancer 5♣ Manche na 2♣ – Cuebid – 4♣ (10+ HCP, 3+ ♣) | 10–37 HCP | 3+ ♣ | Nee | `non-forcing` | — |
| `overcall-sandwich-1s` | **1♠** | 1♠ Volgbod in Sandwichpositie (4e hand na 1x – Pas – 1y) | — | — | Nee | `non-forcing` | — |
| `overcall-sandwich-1h` | **1♥** | 1♥ Volgbod in Sandwichpositie (4e hand na 1♣ – Pas – 1♦) | — | — | Nee | `non-forcing` | — |
| `overcall-sandwich-2d` | **2♦** | 2♦ Volgbod in Sandwichpositie (4e hand na 1♣/1♥ – Pas – 1♥/1♠/1SA) | 11–16 HCP | 6+ ♦ | Nee | `non-forcing` | — |
| `overcall-sandwich-2c` | **2♣** | 2♣ Volgbod in Sandwichpositie (4e hand na 1♦/1♥ – Pas – 1♥/1♠/1SA) | 11–16 HCP | 6+ ♣ | Nee | `non-forcing` | — |
| `overcall-4s-na-zwak-2h` | **4♠** | 4♠ Volgbod na Zwakke 2♦/2♥ (7+ ♠, ≤4 verliezers) | 11–37 HCP | 7+ ♠ | Nee | `non-forcing` | — |
| `overcall-4h-na-zwak-2d` | **4♥** | 4♥ Volgbod na Zwakke 2♦ (7+ ♥, ≤4 verliezers) | 11–37 HCP | 7+ ♥ | Nee | `non-forcing` | — |
| `overcall-2s-na-zwak-2dh` | **2♠** | 2♠ Volgbod na Zwakke 2♦/2♥ (6+ ♠, 10–16 HCP) | 10–16 HCP | 6+ ♠ | Nee | `non-forcing` | — |
| `overcall-2h-na-zwak-2d` | **2♥** | 2♥ Volgbod na Zwakke 2♦ (6+ ♥, 10–16 HCP) | 10–16 HCP | 6+ ♥ | Nee | `non-forcing` | — |
| `advancer-comp-4s-na-steun` | **4♠** | Advancer 4♠ Sprongsteun na 1x – 1♠ – 2x (5+ ♠, 6+ HCP of 4+ ♠, 12+ HCP) | — | — | Nee | `non-forcing` | — |
| `advancer-comp-3s-na-steun` | **3♠** | Advancer 3♠ Competitieve Steun na 1x – 1♠ – 2x (4+ ♠ of 5+ ♠) | — | — | Nee | `non-forcing` | — |
| `advancer-comp-2s-na-steun` | **2♠** | Advancer 2♠ Competitieve Steun na 1x – 1♠ – 2x (3+ ♠, 8+ HCP) | 8–11 HCP | 3+ ♠ | Nee | `non-forcing` | — |
| `advancer-comp-4h-na-steun` | **4♥** | Advancer 4♥ Sprongsteun na 1x – 1♥ – 2x (5+ ♥, 6+ HCP of 4+ ♥, 12+ HCP) | — | — | Nee | `non-forcing` | — |
| `advancer-comp-3h-na-steun` | **3♥** | Advancer 3♥ Competitieve Steun na 1x – 1♥ – 2x (4+ ♥ of 5+ ♥) | — | — | Nee | `non-forcing` | — |
| `advancer-comp-2h-na-steun` | **2♥** | Advancer 2♥ Competitieve Steun na 1x – 1♥ – 2x (3+ ♥, 8+ HCP) | 8–11 HCP | 3+ ♥ | Nee | `non-forcing` | — |
| `overcall-rebid-4s-na-advancer-comp-3s` | **4♠** | Volgbieder 4♠ na Advancers 3♠-Steun (13+ HCP of 6+ ♠) | — | — | Nee | `non-forcing` | — |
| `overcall-rebid-4h-na-advancer-comp-3h` | **4♥** | Volgbieder 4♥ na Advancers 3♥-Steun (13+ HCP of 6+ ♥) | — | — | Nee | `non-forcing` | — |
| `overcall-rebid-eigen-7k-2s` | **2♠** | Volgbieder Herbiedt 7+ ♠ (2♠) na Vijandelijke Herbieding | — | — | Nee | `non-forcing` | — |
| `volg-1sa-systemon-rebid-stayman-2h` | **2♥** | System-on Volgbieder 2♥ op Stayman 2♣ (4+ ♥) | — | 4+ ♥ | Nee | `non-forcing` | — |
| `volg-1sa-systemon-rebid-stayman-2s` | **2♠** | System-on Volgbieder 2♠ op Stayman 2♣ (4+ ♠, zonder 4♥) | — | 4+ ♠ · ≤3 ♥ | Nee | `non-forcing` | — |
| `volg-1sa-systemon-rebid-stayman-2d` | **2♦** | System-on Volgbieder 2♦ op Stayman 2♣ (geen 4-kaart hoog) | — | ≤3 ♥ · ≤3 ♠ | Nee | `non-forcing` | — |
| `volg-1sa-systemon-resp-stayman-4h` | **4♥** | System-on Advancer 4♥ Manche na 1SA – 2♣ – 2♥ (10+ HCP, 4+ ♥) | 10–37 HCP | 4+ ♥ | Nee | `non-forcing` | — |
| `volg-1sa-systemon-resp-stayman-3h` | **3♥** | System-on Advancer 3♥ Invitatie na 1SA – 2♣ – 2♥ (8–9 HCP, 4+ ♥) | 8–9 HCP | 4+ ♥ | Nee | `inviterend` | — |
| `volg-1sa-systemon-resp-stayman-4s` | **4♠** | System-on Advancer 4♠ Manche na 1SA – 2♣ – 2♠ (10+ HCP, 4+ ♠) | 10–37 HCP | 4+ ♠ | Nee | `non-forcing` | — |
| `volg-1sa-systemon-resp-stayman-3s` | **3♠** | System-on Advancer 3♠ Invitatie na 1SA – 2♣ – 2♠ (8–9 HCP, 4+ ♠) | 8–9 HCP | 4+ ♠ | Nee | `inviterend` | — |
| `volg-1sa-systemon-resp-stayman-3sa` | **3SA** | System-on Advancer 3SA Manche na Stayman-herbieding (10+ HCP, geen fit) | 10–37 HCP | — | Nee | `non-forcing` | — |
| `volg-1sa-systemon-resp-stayman-2sa` | **2SA** | System-on Advancer 2SA Invitatie na Stayman-herbieding (8–9 HCP, geen fit) | 8–9 HCP | — | Nee | `inviterend` | — |
| `volg-1sa-systemon-rebid-accept-4h` | **4♥** | System-on Volgbieder 4♥ Acceptatie op 3♥-Invitatie (16–18 HCP) | 16–18 HCP | — | Nee | `non-forcing` | — |
| `volg-1sa-systemon-rebid-accept-4s` | **4♠** | System-on Volgbieder 4♠ Acceptatie op 3♠-Invitatie (16–18 HCP) | 16–18 HCP | — | Nee | `non-forcing` | — |
| `volg-1sa-systemon-rebid-accept-3sa` | **3SA** | System-on Volgbieder 3SA Acceptatie op 2SA-Invitatie (16–18 HCP) | 16–18 HCP | — | Nee | `non-forcing` | — |
| `volg-1sa-systemon-rebid-pas-invite` | **Pas** | System-on Volgbieder Pas op Invitatie na Stayman (15 HCP) | 15–15 HCP | — | Nee | `non-forcing` | — |
| `overcall-uitbal-1s` | **1♠** | Uitbalanceer-volgbod 1♠ (8–14 HCP, 5+ ♠) | 8–14 HCP | 5+ ♠ | Nee | `non-forcing` | — |
| `overcall-uitbal-1h` | **1♥** | Uitbalanceer-volgbod 1♥ (8–14 HCP, 5+ ♥) | 8–14 HCP | 5+ ♥ | Nee | `non-forcing` | — |
| `advancer-uitbal-cue-2h-na-1s` | **2♥** | Advancer Cuebid 2♥ na Uitbalanceer-1♠ (11+ HCP, 3+ ♠) | 11–37 HCP | 3+ ♠ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `advancer-uitbal-cue-2d-na-1d` | **2♦** | Advancer Cuebid 2♦ na Uitbalanceer-1♥/1♠ op 1♦ (11+ HCP, 3+ steun) | 11–37 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `advancer-uitbal-cue-2c-na-1c` | **2♣** | Advancer Cuebid 2♣ na Uitbalanceer-1♥/1♠ op 1♣ (11+ HCP, 3+ steun) | 11–37 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `advancer-uitbal-3s-invite` | **3♠** | Advancer 3♠ Inviterend na Uitbalanceer-1♠ | — | — | Nee | `inviterend` | — |
| `advancer-uitbal-3h-invite` | **3♥** | Advancer 3♥ Inviterend na Uitbalanceer-1♥ | — | — | Nee | `inviterend` | — |
| `advancer-uitbal-2s` | **2♠** | Advancer 2♠ Steun na Uitbalanceer-1♠ (7–8 HCP, 3+ ♠) | 7–8 HCP | 3+ ♠ | Nee | `non-forcing` | — |
| `advancer-uitbal-2h` | **2♥** | Advancer 2♥ Steun na Uitbalanceer-1♥ (7–8 HCP, 3+ ♥) | 7–8 HCP | 3+ ♥ | Nee | `non-forcing` | — |
| `overcall-uitbal-rebid-4s-na-cue` | **4♠** | Uitbalanceerder 4♠ Manche na Advancers Cuebid (12+ HCP, 6+ ♠ / 14+ HCP) | — | — | Nee | `non-forcing` | — |
| `overcall-uitbal-rebid-3s-na-cue` | **3♠** | Uitbalanceerder 3♠ Inviterend na Advancers Cuebid (11–13 HCP) | 11–13 HCP | 5+ ♠ | Nee | `inviterend` | — |
| `overcall-uitbal-rebid-2s-na-cue` | **2♠** | Uitbalanceerder 2♠ Minimum na Advancers Cuebid (8–10 HCP) | 8–10 HCP | 5+ ♠ | Nee | `non-forcing` | — |
| `overcall-uitbal-rebid-4h-na-cue` | **4♥** | Uitbalanceerder 4♥ Manche na Advancers Cuebid (12+ HCP, 6+ ♥ / 14+ HCP) | — | — | Nee | `non-forcing` | — |
| `overcall-uitbal-rebid-3h-na-cue` | **3♥** | Uitbalanceerder 3♥ Inviterend na Advancers Cuebid (11–13 HCP) | 11–13 HCP | 5+ ♥ | Nee | `inviterend` | — |
| `overcall-uitbal-rebid-2h-na-cue` | **2♥** | Uitbalanceerder 2♥ Minimum na Advancers Cuebid (8–10 HCP) | 8–10 HCP | 5+ ♥ | Nee | `non-forcing` | — |
| `advancer-4h-na-uitbal-cuebid-2h` | **4♥** | Advancer 4♥ Manche na Uitbalanceer-Cuebid – Minimum 2♥ (14+ HCP, 3+ ♥) | 14–37 HCP | 3+ ♥ | Nee | `non-forcing` | — |
| `advancer-3h-na-uitbal-cuebid-2h` | **3♥** | Advancer 3♥ Inviterend na Uitbalanceer-Cuebid – Minimum 2♥ (10–13 HCP, 3+ ♥) | 10–13 HCP | 3+ ♥ | Nee | `inviterend` | — |
| `advancer-4s-na-uitbal-cuebid-2s` | **4♠** | Advancer 4♠ Manche na Uitbalanceer-Cuebid – Minimum 2♠ (14+ HCP, 3+ ♠) | 14–37 HCP | 3+ ♠ | Nee | `non-forcing` | — |
| `advancer-3s-na-uitbal-cuebid-2s` | **3♠** | Advancer 3♠ Inviterend na Uitbalanceer-Cuebid – Minimum 2♠ (10–13 HCP, 3+ ♠) | 10–13 HCP | 3+ ♠ | Nee | `inviterend` | — |
| `comp-opener-4h-na-1m-1h-tussenbod` | **4♥** | Opener 4♥ Manchesteun na 1♣/1♦ – Pas – 1♥ – (tussenbod) | — | 4+ ♥ | Nee | `non-forcing` | — |
| `comp-opener-3h-na-1m-1h-tussenbod` | **3♥** | Opener 3♥ Inviterende Steun na 1♣/1♦ – Pas – 1♥ – (tussenbod) | 15–16 HCP | 4+ ♥ | Nee | `inviterend` | — |
| `comp-opener-2h-na-1m-1h-tussenbod` | **2♥** | Opener 2♥ Steun na 1♣/1♦ – Pas – 1♥ – (tussenbod) | 12–14 HCP | 4+ ♥ | Nee | `non-forcing` | — |
| `volg-sandwich-advancer-4s` | **4♠** | Advancer 4♠ op Sandwich-1♠ (11+ HCP, 4+ ♠, ≤ 6 verliezers) | 11–37 HCP | 4+ ♠ | Nee | `non-forcing` | — |
| `volg-sandwich-advancer-3s-steun` | **3♠** | Advancer 3♠ Steun op Sandwich-1♠ (5–10 HCP, 4+ ♠) | 5–10 HCP | 4+ ♠ | Nee | `non-forcing` | — |
| `volg-sandwich-advancer-2s-steun` | **2♠** | Advancer 2♠ Steun op Sandwich-1♠ (6–10 HCP, 3+ ♠) | 6–10 HCP | 3+ ♠ | Nee | `non-forcing` | — |
| `overcall-rebid-4h-na-advancer-2h` | **4♥** | Volgbieder 4♥ Manchesteun na Advancer 2♥ (14+ HCP, 3+ ♥) | 14–18 HCP | 3+ ♥ | Nee | `non-forcing` | — |
| `overcall-rebid-3h-na-advancer-2h` | **3♥** | Volgbieder 3♥ Inviterende Steun na Advancer 2♥ (11–13 HCP, 3+ ♥) | 11–13 HCP | 3+ ♥ | Nee | `inviterend` | — |
| `advancer-4h-na-3h-6kaart` | **4♥** | Advancer 4♥ Acceptatie na 2♥ – 3♥ (9+ HCP of extra lengte/speelkracht) | — | — | Nee | `non-forcing` | — |
| `overcall-rebid-4h-na-2h-3h` | **4♥** | Volgbieder 4♥ na 1♠ – 2♥ – Pas – 3♥ (13+ HCP / 6+ ♥ & ≤ 5 verliezers) | — | — | Nee | `non-forcing` | — |
| `overcall-rebid-3s-2kaart-top-na-advancer-2s` | **3♠** | Volgbieder 3♠ met 2-kaart Tophonneur na Advancer 2♠ (13+ HCP) | 13–18 HCP | 2 ♠ | Nee | `inviterend` | — |
| `advancer-4s-na-3s-6kaart` | **4♠** | Advancer 4♠ Acceptatie na 2♠ – 3♠ (9+ HCP of extra lengte/speelkracht) | — | — | Nee | `non-forcing` | — |
| `advancer-3h-invite-kortheid-na-1h` | **3♥** | Advancer Inviterend 3♥ met Kortheid na 1♥-Volgbod (8–9 HCP, 4+ ♥) | 8–9 HCP | 4+ ♥ | Nee | `inviterend` | — |
| `overcall-rebid-4h-na-3h-invite` | **4♥** | Volgbieder 4♥ Acceptatie op Advancers 3♥-Sprong (13+ HCP / ≤ 5 verliezers) | — | — | Nee | `non-forcing` | — |
| `overcall-rebid-4s-na-3s-invite` | **4♠** | Volgbieder 4♠ Acceptatie op Advancers 3♠-Sprong (16+ HCP / ≤ 4 verliezers) | — | — | Nee | `non-forcing` | — |
| `comp-resp-4s-na-michaels-2s` | **4♠** | Antwoorder 4♠ Manchesteun tegen Michaels 2♠ (11+ HCP, 3+ ♠) | 11–37 HCP | 3+ ♠ | Nee | `non-forcing` | — |
| `comp-resp-3s-na-michaels-2s` | **3♠** | Antwoorder 3♠ Steun tegen Michaels 2♠ (7–10 HCP, 3+ ♠) | 7–10 HCP | 3+ ♠ | Nee | `non-forcing` | — |
| `comp-opener-4s-na-michaels-3s` | **4♠** | Opener 4♠ Acceptatie na 1♠ – (2♠) – 3♠ (17+ HCP / 15–16 met ≤ 5 verliezers) | — | — | Nee | `non-forcing` | — |
| `comp-resp-4h-na-michaels-2h` | **4♥** | Antwoorder 4♥ Manchesteun tegen Michaels 2♥ (11+ HCP, 3+ ♥) | 11–37 HCP | 3+ ♥ | Nee | `non-forcing` | — |
| `comp-resp-3h-na-michaels-2h` | **3♥** | Antwoorder 3♥ Steun tegen Michaels 2♥ (7–10 HCP, 3+ ♥) | 7–10 HCP | 3+ ♥ | Nee | `non-forcing` | — |
| `comp-opener-4h-na-michaels-3h` | **4♥** | Opener 4♥ Acceptatie na 1♥ – (2♥) – 3♥ (17+ HCP / 15–16 met ≤ 5 verliezers) | — | — | Nee | `non-forcing` | — |
| `comp-opener-reopen-x-na-1h-2x` | **D** | Opener Heropeningsdoublet na 1♥ – (2♣/2♦) – Pas – Pas | — | — | Nee | `forcing-1-ronde` | — |
| `comp-opener-reopen-x-na-1s-2x` | **D** | Opener Heropeningsdoublet na 1♠ – (2♣/2♦/2♥) – Pas – Pas | — | — | Nee | `forcing-1-ronde` | — |
| `comp-resp-4s-na-1h-2m-x` | **4♠** | Antwoorder 4♠ na Heropeningsdoublet op 1♥ – (2♣/2♦) (9+ HCP, 4+ ♠) | 9–37 HCP | 4+ ♠ | Nee | `non-forcing` | — |
| `comp-resp-3s-na-1h-2m-x` | **3♠** | Antwoorder 3♠ na Heropeningsdoublet op 1♥ – (2♣/2♦) (5–8 HCP, 4+ ♠) | 5–8 HCP | 4+ ♠ | Nee | `inviterend` | — |
| `comp-resp-2s-na-1h-2m-x` | **2♠** | Antwoorder 2♠ na Heropeningsdoublet op 1♥ – (2♣/2♦) (0–4 HCP, 4+ ♠) | 0–4 HCP | 4+ ♠ | Nee | `non-forcing` | — |
| `overcall-rebid-4h-na-1h-2h` | **4♥** | Volgbieder 4♥ Manche na 1♥ – 2♥-Steun (sterk volgbod met kortheid / ≤ 4 verliezers) | — | — | Nee | `non-forcing` | — |
| `overcall-rebid-3h-invite-na-1h-2h` | **3♥** | Volgbieder 3♥ Invitatie na 1♥ – 2♥-Steun (15+ HCP of 6+ ♥ & ≤ 5 verliezers) | — | — | Nee | `inviterend` | — |
| `advancer-accept-4h-na-1h-2h-3h` | **4♥** | Advancer 4♥ Acceptatie na 1♥ – 2♥ – 3♥ (9+ HCP, speelbare 8 HCP of 7 HCP met 4+ ♥) | — | — | Nee | `non-forcing` | — |
| `overcall-rebid-4s-na-1s-2s` | **4♠** | Volgbieder 4♠ Manche na 1♠ – 2♠-Steun (sterk volgbod met kortheid / ≤ 4 verliezers) | — | — | Nee | `non-forcing` | — |
| `overcall-rebid-3s-invite-na-1s-2s` | **3♠** | Volgbieder 3♠ Invitatie na 1♠ – 2♠-Steun (15+ HCP of 6+ ♠ & ≤ 5 verliezers) | — | — | Nee | `inviterend` | — |
| `advancer-accept-4s-na-1s-2s-3s` | **4♠** | Advancer 4♠ Acceptatie na 1♠ – 2♠ – 3♠ (9+ HCP, speelbare 8 HCP of 7 HCP met 4+ ♠) | — | — | Nee | `non-forcing` | — |
| `advancer-4s-na-zwak-2dh-2s` | **4♠** | Advancer 4♠ Manche na 2♠-Volgbod op Zwakke 2♦/2♥ (10+ HCP, 3+ ♠) | — | — | Nee | `non-forcing` | — |
| `advancer-3s-invite-na-zwak-2dh-2s` | **3♠** | Advancer 3♠ Inviterend na 2♠-Volgbod op Zwakke 2♦/2♥ (7–9 HCP, 3+ ♠) | 7–9 HCP | 3+ ♠ | Nee | `inviterend` | — |
| `overcall-accept-4s-na-zwak-2dh-2s-3s` | **4♠** | Volgbieder 4♠ Acceptatie na Zwakke 2♦/2♥ – 2♠ – 3♠ (15+ HCP of ≤ 5 verliezers) | — | — | Nee | `non-forcing` | — |
| `advancer-4h-na-zwak-2d-2h` | **4♥** | Advancer 4♥ Manche na 2♥-Volgbod op Zwakke 2♦ (10+ HCP, 3+ ♥) | — | — | Nee | `non-forcing` | — |
| `overcall-rebid-eigen-4s-monster` | **4♠** | Volgbieder 4♠ Zelfstandige Manche (8+ ♠ of solide 7+ ♠, ≤ 4 verliezers) | — | — | Nee | `non-forcing` | — |
| `overcall-rebid-eigen-4h-monster` | **4♥** | Volgbieder 4♥ Zelfstandige Manche (8+ ♥ of solide 7+ ♥, ≤ 4 verliezers) | — | — | Nee | `non-forcing` | — |
| `comp-resp-cue-4h-na-1s-3h` | **4♥** | Competitief Cuebid 4♥ na 1♠ – (3♥) (15+ HCP, 4+ ♠ slem-invite) | 15–37 HCP | 4+ ♠ | Ja (`[A]`) | `manche-forcing` | — |
| `comp-resp-cue-4d-na-1s-3d` | **4♦** | Competitief Cuebid 4♦ na 1♠ – (3♦) (15+ HCP, 4+ ♠ slem-invite) | 15–37 HCP | 4+ ♠ | Ja (`[A]`) | `manche-forcing` | — |
| `comp-resp-cue-4c-na-1s-3c` | **4♣** | Competitief Cuebid 4♣ na 1♠ – (3♣) (15+ HCP, 4+ ♠ slem-invite) | 15–37 HCP | 4+ ♠ | Ja (`[A]`) | `manche-forcing` | — |
| `comp-resp-4s-na-1s-3x` | **4♠** | Competitieve Manchesteun 4♠ na 1♠ – (3♣/3♦/3♥) | — | — | Nee | `non-forcing` | — |
| `comp-resp-4h-na-1h-3m` | **4♥** | Competitieve Manchesteun 4♥ na 1♥ – (3♣/3♦) | — | — | Nee | `non-forcing` | — |
| `comp-opener-4sa-na-1s-3x-cue` | **4SA** | Openaar 4SA RKCB na competitief 4-niveau cuebid op 1♠ | 13–37 HCP | 5+ ♠ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `comp-opener-4s-na-1s-3x-cue` | **4♠** | Openaar 4♠ Signoff na competitief 4-niveau cuebid op 1♠ | 0–12 HCP | — | Nee | `non-forcing` | — |
| `comp-resp-2h-na-overcall-1sa` | **2♥** | Antwoorder 2♥ Ontsnapping na 1x – (1SA) (5–10 HCP, 6+ ♥) | 5–10 HCP | 6+ ♥ | Nee | `non-forcing` | — |
| `comp-resp-2s-na-overcall-1sa` | **2♠** | Antwoorder 2♠ Ontsnapping na 1x – (1SA) (5–10 HCP, 6+ ♠) | 5–10 HCP | 6+ ♠ | Nee | `non-forcing` | — |
| `comp-resp-3h-na-overcall-1sa` | **3♥** | Antwoorder 3♥ Sprong na 1x – (1SA) (8–11 HCP, 7+ ♥) | 8–11 HCP | 7+ ♥ | Nee | `inviterend` | — |
| `comp-resp-3s-na-overcall-1sa` | **3♠** | Antwoorder 3♠ Sprong na 1x – (1SA) (8–11 HCP, 7+ ♠) | 8–11 HCP | 7+ ♠ | Nee | `inviterend` | — |
| `comp-opener-accept-3h-4h-na-1sa` | **4♥** | Opener 4♥ Acceptatie na 1x – (1SA) – 3♥ | — | — | Nee | `non-forcing` | — |
| `comp-opener-accept-3s-4s-na-1sa` | **4♠** | Opener 4♠ Acceptatie na 1x – (1SA) – 3♠ | — | — | Nee | `non-forcing` | — |
| `comp-opener-accept-2h-na-overcall-1sa` | **4♥** | Opener 4♥ Steun na 1x – (1SA) – 2♥ (4+ ♥ met kortheid of 16+ HCP) | — | — | Nee | `non-forcing` | — |
| `comp-opener-accept-2s-na-overcall-1sa` | **4♠** | Opener 4♠ Steun na 1x – (1SA) – 2♠ (4+ ♠ met kortheid of 16+ HCP) | — | — | Nee | `non-forcing` | — |
| `advancer-4h-55-na-2c-2h-3c` | **4♥** | Advancer 4♥ Manche met 5-5 Verdeling na (1x) – 2♣ – 2♥ – 3♣ (13+ HCP, ≤5 verliezers) | 13–37 HCP | 5+ ♥ | Nee | `non-forcing` | — |
| `comp-opener-manchesteun-4h-na-tussenbod` | **4♥** | Opener Manchesteun 4♥ na Tussenbod/Doublet (19–21 HCP, 4+ ♥) | 19–21 HCP | 4+ ♥ | Nee | `non-forcing` | — |
| `comp-opener-sprongsteun-3h-na-tussenbod` | **3♥** | Opener Sprongsteun 3♥ na Tussenbod/Doublet (16–18 HCP, 4+ ♥) | — | 4+ ♥ | Nee | `inviterend` | — |
| `comp-opener-steun-2h-na-tussenbod` | **2♥** | Opener Steun 2♥ na Tussenbod/Doublet (11–15 HCP, 4+ ♥) | — | 4+ ♥ | Nee | `non-forcing` | — |
| `comp-opener-manchesteun-4s-na-tussenbod` | **4♠** | Opener Manchesteun 4♠ na Tussenbod/Doublet (19–21 HCP, 4+ ♠) | 19–21 HCP | 4+ ♠ | Nee | `non-forcing` | — |
| `comp-opener-sprongsteun-3s-na-tussenbod` | **3♠** | Opener Sprongsteun 3♠ na Tussenbod/Doublet (16–18 HCP, 4+ ♠) | — | 4+ ♠ | Nee | `inviterend` | — |
| `comp-opener-steun-2s-na-tussenbod` | **2♠** | Opener Steun 2♠ na Tussenbod/Doublet (11–15 HCP, 4+ ♠) | — | 4+ ♠ | Nee | `non-forcing` | — |
| `comp-opener-manchesteun-4h-na-2h-tussenbod` | **4♥** | Opener Manchesteun 4♥ na 2♥ Vrijbod op Tussenbod (15+ HCP, 3+ ♥) | — | 3+ ♥ | Nee | `non-forcing` | — |
| `comp-opener-steun-3h-na-2h-tussenbod` | **3♥** | Opener Steun 3♥ na 2♥ Vrijbod op Tussenbod (11–14 HCP, 3+ ♥) | — | 3+ ♥ | Nee | `inviterend` | — |
| `comp-opener-manchesteun-4s-na-2s-tussenbod` | **4♠** | Opener Manchesteun 4♠ na 2♠ Vrijbod op Tussenbod (15+ HCP, 3+ ♠) | — | 3+ ♠ | Nee | `non-forcing` | — |
| `comp-opener-steun-3s-na-2s-tussenbod` | **3♠** | Opener Steun 3♠ na 2♠ Vrijbod op Tussenbod (11–14 HCP, 3+ ♠) | — | 3+ ♠ | Nee | `inviterend` | — |
| `comp-opener-1s-na-tussenbod-1h` | **1♠** | Opener 1♠ (4-kaart ♠) na Tussenbod/Doublet en 1♥ | — | 4 ♠ · ≤3 ♥ | Nee | `non-forcing` | — |
| `comp-opener-1sa-stopper-na-1niveau` | **1SA** | Opener 1SA met Stopper na Tussenbod en 1-over-1 | — | — | Nee | `non-forcing` | — |
| `comp-opener-2sa-stopper-na-1niveau` | **2SA** | Opener 2SA met Stopper na Tussenbod en 1-over-1 (18–19 HCP) | 18–19 HCP | — | Nee | `inviterend` | — |
| `comp-opener-2sa-stopper-na-2niveau-hoog` | **2SA** | Opener 2SA met Stopper na 2-niveau Vrijbod (11–14 HCP) | — | — | Nee | `inviterend` | — |
| `comp-opener-3sa-stopper-na-2niveau-hoog` | **3SA** | Opener 3SA met Stopper na 2-niveau Vrijbod (15–21 HCP) | — | — | Nee | `non-forcing` | — |
| `comp-opener-1sa-na-x` | **1SA** | Opener 1SA na Informatiedoublet en 1-over-1 | — | — | Nee | `non-forcing` | — |
| `comp-opener-2sa-na-x` | **2SA** | Opener 2SA na Informatiedoublet en 1-over-1 (18–19 HCP) | 18–19 HCP | — | Nee | `inviterend` | — |
| `comp-opener-eigen-2c-na-tussenbod` | **2♣** | Opener Herbiedt 6+ ♣ (2♣) na Tussenbod/Doublet | — | 6+ ♣ | Nee | `non-forcing` | — |
| `comp-opener-eigen-2d-na-tussenbod` | **2♦** | Opener Herbiedt 6+ ♦ (2♦) na Tussenbod/Doublet | — | 6+ ♦ | Nee | `non-forcing` | — |
| `comp-opener-eigen-2h-na-tussenbod` | **2♥** | Opener Herbiedt 6+ ♥ (2♥) na Tussenbod/Doublet | — | 6+ ♥ | Nee | `non-forcing` | — |
| `comp-opener-eigen-2s-na-tussenbod` | **2♠** | Opener Herbiedt 6+ ♠ (2♠) na Tussenbod/Doublet | — | 6+ ♠ | Nee | `non-forcing` | — |
| `comp-opener-eigen-3c-na-2niveau-tussenbod` | **3♣** | Opener Herbiedt 6+ ♣ (3♣) na 2-niveau Vrijbod | — | 6+ ♣ | Nee | `non-forcing` | — |
| `comp-opener-eigen-3d-na-2niveau-tussenbod` | **3♦** | Opener Herbiedt 6+ ♦ (3♦) na 2-niveau Vrijbod | — | 6+ ♦ | Nee | `non-forcing` | — |
| `comp-opener-eigen-3h-na-2niveau-tussenbod` | **3♥** | Opener Herbiedt 6+ ♥ (3♥) na 2♠ Vrijbod | — | 6+ ♥ | Nee | `non-forcing` | — |
| `comp-opener-noodbod-2c-na-tussenbod` | **2♣** | Opener Noodbod 2♣ (5+ ♣) na Tussenbod zonder Stopper | — | 5+ ♣ | Nee | `non-forcing` | — |
| `comp-opener-noodbod-2d-na-tussenbod` | **2♦** | Opener Noodbod 2♦ (5+ ♦) na Tussenbod zonder Stopper | — | 5+ ♦ | Nee | `non-forcing` | — |
| `overcall-uitbal-1sa` | **1SA** | Uitbalanceer-1SA (11–14 HCP, evenwichtig met stopper) | 11–14 HCP | — | Nee | `non-forcing` | — |
| `overcall-uitbal-2s-na-2h-fit` | **2♠** | Uitbalanceer-volgbod 2♠ na 1♥ – Pas – 2♥ – Pas – Pas | — | ≤2 ♥ | Nee | `non-forcing` | — |
| `overcall-uitbal-3h-na-2s-fit` | **3♥** | Uitbalanceer-volgbod 3♥ na 1♠ – Pas – 2♠ – Pas – Pas | 10–15 HCP | 6+ ♥ · ≤2 ♠ | Nee | `non-forcing` | — |
| `overcall-uitbal-3d-na-2hs-fit` | **3♦** | Uitbalanceer-volgbod 3♦ na 2♥/2♠-fit | 10–15 HCP | 6+ ♦ | Nee | `non-forcing` | — |
| `overcall-uitbal-3c-na-2hs-fit` | **3♣** | Uitbalanceer-volgbod 3♣ na 2♥/2♠-fit | 10–15 HCP | 6+ ♣ | Nee | `non-forcing` | — |
| `overcall-uitbal-2s-na-2m-fit` | **2♠** | Uitbalanceer-volgbod 2♠ na 2♣/2♦-fit | 9–15 HCP | 5+ ♠ | Nee | `non-forcing` | — |
| `overcall-uitbal-2h-na-2m-fit` | **2♥** | Uitbalanceer-volgbod 2♥ na 2♣/2♦-fit | 9–15 HCP | 5+ ♥ | Nee | `non-forcing` | — |
| `uitnemen-4s-na-1h-1s-4h` | **4♠** | Uitnemen 4♠ Redbod na (1♥) – 1♠ – (4♥) | 3–10 HCP | 4+ ♠ · ≤1 ♥ | Nee | `non-forcing` | — |
| `uitnemen-4s-zelfstandig-na-4h` | **4♠** | Uitnemen 4♠ Redbod (7+ ♠) over 4♥ | 5–11 HCP | 7+ ♠ · ≤1 ♥ | Nee | `non-forcing` | — |
| `uitnemen-5c-na-2c-4hs` | **5♣** | Uitnemen 5♣ Redbod na (1♥/1♠) – 2♣ – (4♥/4♠) | 4–10 HCP | 4+ ♣ | Nee | `non-forcing` | — |
| `uitnemen-5d-na-2d-4hs` | **5♦** | Uitnemen 5♦ Redbod na (1♥/1♠) – 2♦ – (4♥/4♠) | 4–10 HCP | 4+ ♦ | Nee | `non-forcing` | — |
| `comp-3s-na-1m-3h` | **3♠** | Vrijbod 3♠ na 1♣/1♦ – (3♦/3♥) (10+ HCP, 5+ ♠) | 10–37 HCP | 5+ ♠ | Nee | `forcing-1-ronde` | — |
| `comp-opener-4c-na-3s-vrije` | **4♣** | Opener 4♣ na 1♣ – (3♦/3♥) – 3♠ (6+ ♣) | 12–37 HCP | 6+ ♣ · ≤2 ♠ | Nee | `forcing-1-ronde` | — |
| `comp-resp-5c-na-4c` | **5♣** | Antwoorder 5♣ na 1♣ – (3x) – 3♠ – 4♣ (10+ HCP, 3+ ♣) | 10–37 HCP | 3+ ♣ | Nee | `non-forcing` | — |
| `comp-resp-2d-na-1h-1s` | **2♦** | Antwoorder Vrijbod 2♦ na 1♥ – (1♠) (10+ HCP, 5+ ♦) | 10–37 HCP | 5+ ♦ | Nee | `forcing-1-ronde` | — |
| `comp-resp-2c-na-1h-1s` | **2♣** | Antwoorder Vrijbod 2♣ na 1♥ – (1♠) (10+ HCP, 5+ ♣) | 10–37 HCP | 5+ ♣ | Nee | `forcing-1-ronde` | — |
| `comp-resp-2d-na-volgbod` | **2♦** | Antwoorder Vrijbod 2♦ na 1♣ – (1♥/1♠) (10+ HCP, 5+ ♦) | 10–37 HCP | 5+ ♦ | Nee | `forcing-1-ronde` | — |
| `comp-resp-2c-na-volgbod` | **2♣** | Antwoorder Vrijbod 2♣ na 1♦ – (1♥/1♠) (10+ HCP, 5+ ♣) | 10–37 HCP | 5+ ♣ | Nee | `forcing-1-ronde` | — |
| `comp-resp-1sa-na-volgbod` | **1SA** | Antwoorder Competitief 1SA met Stopper (8–10 HCP) | 8–10 HCP | — | Nee | `non-forcing` | — |
| `comp-resp-2sa-na-volgbod` | **2SA** | Antwoorder Competitief 2SA Inviterend met Stopper (11–12 HCP) | 11–12 HCP | — | Nee | `inviterend` | — |
| `comp-resp-3sa-na-volgbod` | **3SA** | Antwoorder Competitief 3SA met Stopper (13+ HCP) | 13–37 HCP | — | Nee | `non-forcing` | — |
| `comp-opener-2s-na-1c-1h-2d` | **2♠** | Opener 2♠ Herbieding na 1♣ – (1♥) – 2♦ (4+ ♠) | 12–37 HCP | 4+ ♠ | Nee | `forcing-1-ronde` | — |
| `comp-opener-3sa-na-2niveau-vrij` | **3SA** | Opener 3SA na 1♣/1♦ – (1♥/1♠) – 2♦/2♣ (15–19 HCP, stopper) | 15–19 HCP | — | Nee | `non-forcing` | — |
| `comp-opener-2sa-na-2niveau-vrij` | **2SA** | Opener 2SA na 1♣/1♦ – (1♥/1♠) – 2♦/2♣ (12–14 HCP, stopper) | 12–14 HCP | — | Nee | `inviterend` | — |
| `comp-resp-3sa-na-opener-2sa` | **3SA** | Antwoorder 3SA na 1♣/1♦ – (1♥/1♠) – 2♦/2♣ – 2SA (12+ HCP) | 12–37 HCP | — | Nee | `non-forcing` | — |
| `comp-resp-cue-3h-na-2s-3c` | **3♥** | Antwoorder 3♥ Stoppervraag na 1♣/1♦ – (1♥) – 2♦/2♣ – 2♠/3♣/3♦ (13+ HCP) | 13–37 HCP | ≤3 ♠ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `comp-resp-cue-3s-na-3m` | **3♠** | Antwoorder 3♠ Stoppervraag na 1♣/1♦ – (1♠) – 2♦/2♣ – 3♣/3♦ (13+ HCP) | 13–37 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `comp-opener-3sa-na-resp-cue` | **3SA** | Opener 3SA na Antwoorders 3♥/3♠ Stoppervraag (stopper) | — | — | Nee | `non-forcing` | — |
| `comp-resp-3c-na-2niveau` | **3♣** | Antwoorder Vrijbod 3♣ na 1♦/1♥/1♠ – (2♦/2♥/2♠) (10+ HCP, 5+ ♣) | 10–37 HCP | 5+ ♣ | Nee | `forcing-1-ronde` | — |
| `comp-resp-3d-na-2niveau` | **3♦** | Antwoorder Vrijbod 3♦ na 1♣/1♥/1♠ – (2♥/2♠) (10+ HCP, 5+ ♦) | 10–37 HCP | 5+ ♦ | Nee | `forcing-1-ronde` | — |
| `comp-resp-3h-na-2s` | **3♥** | Antwoorder Vrijbod 3♥ na 1♣/1♦ – (2♠) (10+ HCP, 5+ ♥) | 10–37 HCP | 5+ ♥ | Nee | `forcing-1-ronde` | — |
| `comp-resp-3sa-na-2niveau` | **3SA** | Antwoorder 3SA na 1x – (2♦/2♥/2♠) (12+ HCP, stopper) | 12–37 HCP | — | Nee | `non-forcing` | — |
| `comp-opener-5c-na-3c-vrij` | **5♣** | Opener 5♣ Manche na 1x – (2♦/2♥/2♠) – 3♣ – Pas (3+ ♣, geen stopper) | 12–37 HCP | 3+ ♣ | Nee | `non-forcing` | — |
| `comp-opener-3sa-na-3m-vrij` | **3SA** | Opener 3SA na 1x – (2♦/2♥/2♠) – 3♣/3♦ – Pas (stopper) | 12–37 HCP | — | Nee | `non-forcing` | — |
| `comp-resp-5c-na-2s-3c-4s` | **5♣** | Antwoorder 5♣ Competitief na 1x – (2♠) – 3♣ – (4♠) (6+ ♣, kortheid in ♠) | 13–37 HCP | 6+ ♣ · ≤1 ♠ | Nee | `non-forcing` | — |
| `comp-opener-3s-na-3m-vrij` | **3♠** | Opener 3♠ Herbieding na 1♠ – (2♦/2♥) – 3♣/3♦ – Pas (6+ ♠) | 11–37 HCP | 6+ ♠ | Nee | `non-forcing` | — |
| `comp-opener-3h-na-3c-vrij` | **3♥** | Opener 3♥ Herbieding na 1♥ – (2♦) – 3♣ – Pas (6+ ♥) | 11–37 HCP | 6+ ♥ | Nee | `non-forcing` | — |
| `comp-resp-4s-na-3m-3s` | **4♠** | Antwoorder 4♠ Manche na 1♠ – (2♦/2♥) – 3♣/3♦ – Pas – 3♠ (2+ ♠) | 10–37 HCP | 2+ ♠ | Nee | `non-forcing` | — |
| `comp-resp-4h-na-3c-3h` | **4♥** | Antwoorder 4♥ Manche na 1♥ – (2♦) – 3♣ – Pas – 3♥ (2+ ♥) | 10–37 HCP | 2+ ♥ | Nee | `non-forcing` | — |
| `comp-resp-2s-na-2niveau` | **2♠** | Antwoorder Vrijbod 2♠ na 1♣/1♦/1♥ – (2♦/2♥) (5+ ♠) | — | — | Nee | `forcing-1-ronde` | — |
| `comp-opener-4s-na-2s-vrij` | **4♠** | Opener 4♠ Manchesteun na Vrijbod 2♠ (14+ HCP, 3+ ♠) | 14–37 HCP | 3+ ♠ | Nee | `non-forcing` | — |
| `comp-opener-3s-na-2s-vrij` | **3♠** | Opener 3♠ Steun na Vrijbod 2♠ (12–13 HCP, 3+ ♠) | 12–13 HCP | 3+ ♠ | Nee | `inviterend` | — |
| `comp-resp-eigen-2s-na-1c-1h-1s-2c` | **2♠** | Antwoorder Herbiedt 6+ ♠ (2♠) na 1♣/1♦ – (1♥) – 1♠ – 2♣/2♦/1SA | 6–10 HCP | 6+ ♠ | Nee | `non-forcing` | — |
| `comp-resp-3s-invite-na-1c-1h-1s-2c` | **3♠** | Antwoorder 3♠ Invite na 1♣/1♦ – (1♥) – 1♠ – 2♣/2♦/1SA (11–12 HCP, 6+ ♠) | 11–12 HCP | 6+ ♠ | Nee | `inviterend` | — |
| `comp-resp-4s-na-1c-1h-1s-2c` | **4♠** | Antwoorder 4♠ Manche na 1♣/1♦ – (1♥) – 1♠ – 2♣/2♦/1SA (13+ HCP, 6+ ♠) | 13–37 HCP | 6+ ♠ | Nee | `non-forcing` | — |
| `comp-resp-4s-na-3s-vrij` | **4♠** | Antwoorder 4♠ Acceptatie na Vrijbod 2♠ – 3♠ | — | — | Nee | `non-forcing` | — |
| `comp-resp-pas-3s-vrij` | **Pas** | Antwoorder Pas op Vrijbod 2♠ – 3♠ (minimum) | 9–10 HCP | — | Nee | `non-forcing` | — |
| `comp-opener-4s-na-1c-1h-1s-2c-2s` | **4♠** | Opener 4♠ na 1♣/1♦ – (1♥) – 1♠ – 2♣/2♦/1SA – 2♠ (16+ HCP) | — | — | Nee | `non-forcing` | — |
| `comp-opener-3sa-na-2s-vrij` | **3SA** | Opener 3SA na 1♣/1♦/1♥ – (2x) – 2♠ (15–19 HCP, stopper) | 15–19 HCP | ≤2 ♠ | Nee | `non-forcing` | — |
| `comp-opener-2sa-na-2s-vrij` | **2SA** | Opener 2SA na 1♣/1♦/1♥ – (2x) – 2♠ (12–14 HCP, stopper) | 12–14 HCP | ≤2 ♠ | Nee | `inviterend` | — |
| `comp-opener-3c-na-2s-vrij` | **3♣** | Opener 3♣ Herbieding na 1♣ – (2x) – 2♠ (< 3 ♠) | 12–37 HCP | ≤2 ♠ | Nee | `non-forcing` | — |
| `comp-opener-3d-na-2s-vrij` | **3♦** | Opener 3♦ Herbieding na 1♦ – (2x) – 2♠ (< 3 ♠) | 12–37 HCP | ≤2 ♠ | Nee | `non-forcing` | — |
| `comp-opener-3h-na-2s-vrij` | **3♥** | Opener 3♥ Herbieding na 1♥ – (2x) – 2♠ (< 3 ♠) | 12–37 HCP | ≤2 ♠ | Nee | `non-forcing` | — |
| `comp-resp-4c-slem-na-2s-3c` | **4♣** | Antwoorder 4♣ Slemonderzoek na 1♣ – (2x) – 2♠ – 3♣ (16+ HCP) | 16–37 HCP | — | Nee | `forcing-1-ronde` | — |
| `comp-resp-4d-slem-na-2s-3d` | **4♦** | Antwoorder 4♦ Slemonderzoek na 1♦ – (2x) – 2♠ – 3♦ (16+ HCP) | 16–37 HCP | — | Nee | `forcing-1-ronde` | — |
| `comp-resp-4h-na-2s-3h` | **4♥** | Antwoorder 4♥ Steun na 1♥ – (2x) – 2♠ – 3♥ | — | — | Nee | `non-forcing` | — |
| `comp-resp-4s-na-2s-3x` | **4♠** | Antwoorder 4♠ Manche na 1m/1♥ – (2x) – 2♠ – 3♣/3♦/3♥ (6+ ♠, 12+ HCP) | 12–37 HCP | 6+ ♠ | Nee | `non-forcing` | — |
| `comp-resp-3sa-na-2s-3x` | **3SA** | Antwoorder 3SA Manche na 1m/1♥ – (2x) – 2♠ – 3♣/3♦/3♥ (stopper) | 11–37 HCP | ≤5 ♠ | Nee | `non-forcing` | — |
| `comp-resp-cue-3h-na-2s-3m` | **3♥** | Antwoorder 3♥ Stoppervraag na 1♣/1♦ – (2♥) – 2♠ – 3♣/3♦ (12+ HCP) | 12–37 HCP | ≤5 ♠ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `comp-resp-3s-na-2s-3x` | **3♠** | Antwoorder 3♠ Herbieding na 1m/1♥ – (2x) – 2♠ – 3♣/3♦/3♥ (9–11 HCP, 6+ ♠) | 9–11 HCP | 6+ ♠ | Nee | `non-forcing` | — |
| `comp-resp-pas-na-2s-3x` | **Pas** | Antwoorder Pas op Competitieve 3♣/3♦/3♥ na 2♠ (minimum) | 0–11 HCP | — | Nee | `non-forcing` | — |
| `comp-opener-3s-na-1s-3h` | **3♠** | Opener 3♠ Competitief na 1♣/1♦ – (1♥) – 1♠ – (3♥) (15–17 HCP, 3+ ♠) | 15–17 HCP | 3+ ♠ | Nee | `non-forcing` | — |
| `comp-opener-4s-na-1s-3h` | **4♠** | Opener 4♠ Manche na 1♣/1♦ – (1♥) – 1♠ – (3♥) (18+ HCP, 3+ ♠) | 18–37 HCP | 3+ ♠ | Nee | `non-forcing` | — |
| `comp-resp-3s-na-1s-3h` | **3♠** | Antwoorder 3♠ Heropening na 1♣/1♦ – (1♥) – 1♠ – (3♥) – Pas – Pas | — | — | Nee | `non-forcing` | — |
| `comp-opener-2d-na-1h-1s-2c` | **2♦** | Opener Tweede Kleur 2♦ na 1♥ – (1♠) – 2♣ (4+ ♦) | — | 5+ ♥ · 4+ ♦ | Nee | `forcing-1-ronde` | — |
| `comp-resp-3sa-na-1h-1s-2c-2d` | **3SA** | Antwoorder 3SA met ♠-Stopper na 1♥ – (1♠) – 2♣ – 2♦ (11+ HCP) | 11–37 HCP | ≤2 ♥ | Nee | `non-forcing` | — |

#### `zwakke-sprongvolgbiedingen` — Zwakke Sprongvolgbiedingen (2- en 3-niveau)

- **NBB-herkomst / Kader:** NBB Biedermeijer Blauw (Zwakke sprongvolgbiedingen 6–10 HCP, 6+ kaart)
- **Categorie:** Competitief & Verdediging
- **Standaard actief in basisprofiel:** Ja
- **Exclusieve groep:** `sprongvolgbiedingen`
- **Wederzijds conflict met:** `intermediate-sprongvolgbiedingen`
- **Beschrijving:** Directe sprongvolgbiedingen op 2-niveau (goede 6-kaart, 6-10 HCP) en 3-niveau (7+ kaart, 6-10 HCP) volgens de Regel van 2 en 3

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `advancer-sprongsteun-4h-na-zwak-2h` | **4♥** | Advancer 4♥ Sprongsteun na Zwak Sprongvolgbod 2♥ (4+ ♥, 10-krt fit) | 0–12 HCP | 4+ ♥ | Nee | `non-forcing` | — |
| `advancer-sprongsteun-4s-na-zwak-2s` | **4♠** | Advancer 4♠ Sprongsteun na Zwak Sprongvolgbod 2♠ (4+ ♠, 10-krt fit) | 0–12 HCP | 4+ ♠ | Nee | `non-forcing` | — |
| `advancer-sprongsteun-4s-na-zwak-2s-comp` | **4♠** | Advancer 4♠ Verlaging/Verlenging Barrage na 1x – (2♠) – 3y (4+ ♠) | 0–11 HCP | 4+ ♠ | Nee | `non-forcing` | — |
| `advancer-steun-3h-na-zwak-2h` | **3♥** | Advancer 3♥ Steun na Zwak Sprongvolgbod 2♥ (3-kaart ♥) | 5–10 HCP | 3 ♥ | Nee | `non-forcing` | — |
| `advancer-steun-3s-na-zwak-2s` | **3♠** | Advancer 3♠ Steun na Zwak Sprongvolgbod 2♠ (3-kaart ♠) | 5–10 HCP | 3 ♠ | Nee | `non-forcing` | — |
| `zwak-sprong-3s-nv` | **3♠** | Zwak Sprongvolgbod 3♠ (NV, 7+ ♠) | 6–10 HCP | 7+ ♠ | Nee | `non-forcing` | — |
| `zwak-sprong-3s-v` | **3♠** | Zwak Sprongvolgbod 3♠ (Kwetsbaar, 7+ ♠) | 6–10 HCP | 7+ ♠ | Nee | `non-forcing` | — |
| `zwak-sprong-3h-nv` | **3♥** | Zwak Sprongvolgbod 3♥ (NV, 7+ ♥) | 6–10 HCP | 7+ ♥ | Nee | `non-forcing` | — |
| `zwak-sprong-3h-v` | **3♥** | Zwak Sprongvolgbod 3♥ (Kwetsbaar, 7+ ♥) | 6–10 HCP | 7+ ♥ | Nee | `non-forcing` | — |
| `zwak-sprong-3d-nv` | **3♦** | Zwak Sprongvolgbod 3♦ (NV, 7+ ♦) | 6–10 HCP | 7+ ♦ | Nee | `non-forcing` | — |
| `zwak-sprong-3d-v` | **3♦** | Zwak Sprongvolgbod 3♦ (Kwetsbaar, 7+ ♦) | 6–10 HCP | 7+ ♦ | Nee | `non-forcing` | — |
| `zwak-sprong-3c-nv` | **3♣** | Zwak Sprongvolgbod 3♣ (NV, 7+ ♣) | 6–10 HCP | 7+ ♣ | Nee | `non-forcing` | — |
| `zwak-sprong-3c-v` | **3♣** | Zwak Sprongvolgbod 3♣ (Kwetsbaar, 7+ ♣) | 6–10 HCP | 7+ ♣ | Nee | `non-forcing` | — |
| `zwak-sprong-2s-nv` | **2♠** | Zwak Sprongvolgbod 2♠ (NV, goede 6-krt ♠) | 6–10 HCP | 6 ♠ | Nee | `non-forcing` | — |
| `zwak-sprong-2s-v` | **2♠** | Zwak Sprongvolgbod 2♠ (Kwetsbaar, goede 6-krt ♠) | 6–10 HCP | 6 ♠ | Nee | `non-forcing` | — |
| `zwak-sprong-2h-nv` | **2♥** | Zwak Sprongvolgbod 2♥ (NV, goede 6-krt ♥) | 6–10 HCP | 6 ♥ | Nee | `non-forcing` | — |
| `zwak-sprong-2h-v` | **2♥** | Zwak Sprongvolgbod 2♥ (Kwetsbaar, goede 6-krt ♥) | 6–10 HCP | 6 ♥ | Nee | `non-forcing` | — |
| `zwak-sprong-2d-nv` | **2♦** | Zwak Sprongvolgbod 2♦ (NV, goede 6-krt ♦) | 6–10 HCP | 6 ♦ | Nee | `non-forcing` | — |
| `zwak-sprong-2d-v` | **2♦** | Zwak Sprongvolgbod 2♦ (Kwetsbaar, goede 6-krt ♦) | 6–10 HCP | 6 ♦ | Nee | `non-forcing` | — |

#### `intermediate-sprongvolgbiedingen` — Intermediate Sprongvolgbiedingen (11–14 HCP / Zar ≥ 26)

- **NBB-herkomst / Kader:** Klassiek / Acol (Intermediate sprongvolgbiedingen 11–14 HCP, 6+ kaart)
- **Categorie:** Competitief & Verdediging
- **Standaard actief in basisprofiel:** Nee (optioneel inschakelbaar)
- **Exclusieve groep:** `sprongvolgbiedingen`
- **Wederzijds conflict met:** `zwakke-sprongvolgbiedingen`
- **Beschrijving:** Constructieve sprongvolgbiedingen op 2- en 3-niveau met goede 6+/7+ kaart en ca. 11–14 HCP (of 9–14 HCP met Zar ≥ 26), incl. partnerantwoorden

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `intermediate-sprong-3s-dubbel` | **3♠** | Intermediate Sprongvolgbod 3♠ (7+ ♠, 11-14 HCP / Zar >= 26) | — | 7+ ♠ | Nee | `inviterend` | — |
| `intermediate-sprong-3h-enkel` | **3♥** | Intermediate Sprongvolgbod 3♥ na 1♠ (6+ ♥, 11-14 HCP / Zar >= 26) | — | 6+ ♥ | Nee | `inviterend` | — |
| `intermediate-sprong-3h-dubbel` | **3♥** | Intermediate Sprongvolgbod 3♥ (7+ ♥, 11-14 HCP / Zar >= 26) | — | 7+ ♥ | Nee | `inviterend` | — |
| `intermediate-sprong-3d-enkel` | **3♦** | Intermediate Sprongvolgbod 3♦ na 1♥/1♠ (6+ ♦, 11-14 HCP / Zar >= 26) | — | 6+ ♦ | Nee | `inviterend` | — |
| `intermediate-sprong-3d-dubbel` | **3♦** | Intermediate Sprongvolgbod 3♦ na 1♣ (7+ ♦, 11-14 HCP / Zar >= 26) | — | 7+ ♦ | Nee | `inviterend` | — |
| `intermediate-sprong-3c` | **3♣** | Intermediate Sprongvolgbod 3♣ (6+ ♣, 11-14 HCP / Zar >= 26) | — | 6+ ♣ | Nee | `inviterend` | — |
| `intermediate-sprong-2s` | **2♠** | Intermediate Sprongvolgbod 2♠ (6+ ♠, 11-14 HCP / Zar >= 26) | — | 6+ ♠ | Nee | `inviterend` | — |
| `intermediate-sprong-2h` | **2♥** | Intermediate Sprongvolgbod 2♥ (6+ ♥, 11-14 HCP / Zar >= 26) | — | 6+ ♥ | Nee | `inviterend` | — |
| `intermediate-sprong-2d` | **2♦** | Intermediate Sprongvolgbod 2♦ (6+ ♦, 11-14 HCP / Zar >= 26) | — | 6+ ♦ | Nee | `inviterend` | — |
| `intermediate-sprong-antw-4s` | **4♠** | Partnerantwoord 4♠ na Intermediate 2♠/3♠ | 10–37 HCP | 2+ ♠ | Nee | `non-forcing` | — |
| `intermediate-sprong-antw-4h` | **4♥** | Partnerantwoord 4♥ na Intermediate 2♥/3♥ | 10–37 HCP | 2+ ♥ | Nee | `non-forcing` | — |
| `intermediate-sprong-antw-3sa` | **3SA** | Partnerantwoord 3SA na Intermediate Sprongvolgbod | 11–37 HCP | — | Nee | `non-forcing` | — |
| `intermediate-sprong-antw-3s` | **3♠** | Partnerantwoord 3♠ Inviterend na Intermediate 2♠ | 7–9 HCP | 2+ ♠ | Nee | `inviterend` | — |
| `intermediate-sprong-antw-3h` | **3♥** | Partnerantwoord 3♥ Inviterend na Intermediate 2♥ | 7–9 HCP | 2+ ♥ | Nee | `inviterend` | — |

#### `michaels-unusual-2sa` — Michaels Cuebid & Unusual 2SA

- **NBB-herkomst / Kader:** NBB Biedermeijer Blauw & Rood (Michaels Cuebid & Unusual 2SA 5-5)
- **Categorie:** Competitief & Verdediging
- **Standaard actief in basisprofiel:** Ja
- **Exclusieve groep:** `tweekleuren-volgbiedingen`
- **Wederzijds conflict met:** `ghestem`
- **Beschrijving:** Tweekleuren-volgbiedingen (5-5+): 2♣/2♦ voor ♥+♠, 2♥/2♠ voor andere hoge kleur + lage kleur (incl. 2SA-relais), en 2SA voor de twee laagste ongeboden kleuren

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `michaels-1c-2c` | **2♣** | Michaels Cuebid 2♣ na 1♣ (5-5 ♥+♠) | 8–18 HCP | 5+ ♥ · 5+ ♠ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `michaels-1d-2d` | **2♦** | Michaels Cuebid 2♦ na 1♦ (5-5 ♥+♠) | 8–18 HCP | 5+ ♥ · 5+ ♠ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `michaels-1h-2h` | **2♥** | Michaels Cuebid 2♥ na 1♥ (5♠ + 5m) | 8–18 HCP | 5+ ♠ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `michaels-1s-2s` | **2♠** | Michaels Cuebid 2♠ na 1♠ (5♥ + 5m) | 8–18 HCP | 5+ ♥ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `unusual-2sa-na-1c` | **2SA** | Unusual 2SA na 1♣ (5-5 ♦+♥) | 8–18 HCP | 5+ ♦ · 5+ ♥ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `unusual-2sa-na-1d` | **2SA** | Unusual 2SA na 1♦ (5-5 ♣+♥) | 8–18 HCP | 5+ ♣ · 5+ ♥ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `unusual-2sa-na-1hs` | **2SA** | Unusual 2SA na 1♥/1♠ (5-5 ♣+♦) | 8–18 HCP | 5+ ♣ · 5+ ♦ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `michaels-antw-2sa-relais-na-2h` | **2SA** | Michaels 2SA Relais (vraagt lage kleur na 2♥) | — | ≤2 ♠ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `michaels-antw-2sa-relais-na-2s` | **2SA** | Michaels 2SA Relais (vraagt lage kleur na 2♠) | — | ≤2 ♥ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `michaels-antw-4s-na-2h` | **4♠** | Michaels Antwoord 4♠ na 2♥ | 13–37 HCP | 3+ ♠ | Nee | `non-forcing` | — |
| `michaels-antw-3s-na-2h` | **3♠** | Michaels Antwoord 3♠ Inviterend na 2♥ | 10–12 HCP | 3+ ♠ | Nee | `inviterend` | — |
| `michaels-antw-2s-na-2h` | **2♠** | Michaels Antwoord 2♠ Voorkeur na 2♥ | 0–9 HCP | 3+ ♠ | Nee | `non-forcing` | — |
| `michaels-antw-4h-na-2s` | **4♥** | Michaels Antwoord 4♥ na 2♠ | 11–37 HCP | 3+ ♥ | Nee | `non-forcing` | — |
| `michaels-antw-3h-na-2s` | **3♥** | Michaels Antwoord 3♥ Voorkeur na 2♠ | 0–10 HCP | 3+ ♥ | Nee | `non-forcing` | — |
| `michaels-antw-major-na-2cd-4h` | **4♥** | Michaels Antwoord 4♥ na 2♣/2♦ | 12–37 HCP | 3+ ♥ | Nee | `non-forcing` | — |
| `michaels-antw-major-na-2cd-4s` | **4♠** | Michaels Antwoord 4♠ na 2♣/2♦ | 12–37 HCP | 3+ ♠ | Nee | `non-forcing` | — |
| `michaels-antw-major-na-2cd-2h` | **2♥** | Michaels Voorkeur 2♥ na 2♣/2♦ | 0–11 HCP | 3+ ♥ | Nee | `non-forcing` | — |
| `michaels-antw-major-na-2cd-2s` | **2♠** | Michaels Voorkeur 2♠ na 2♣/2♦ | 0–11 HCP | 3+ ♠ | Nee | `non-forcing` | — |
| `michaels-rebid-3c` | **3♣** | Michaels Herbieding 3♣ na 2SA-relais | — | 5+ ♣ | Nee | `non-forcing` | — |
| `michaels-rebid-3d` | **3♦** | Michaels Herbieding 3♦ na 2SA-relais | — | 5+ ♦ | Nee | `non-forcing` | — |
| `michaels-antw-unusual-3c` | **3♣** | Voorkeur 3♣ op Unusual 2SA | — | 3+ ♣ | Nee | `non-forcing` | — |
| `michaels-antw-unusual-3d` | **3♦** | Voorkeur 3♦ op Unusual 2SA | — | 3+ ♦ | Nee | `non-forcing` | — |
| `michaels-antw-unusual-3h` | **3♥** | Voorkeur 3♥ op Unusual 2SA | — | 3+ ♥ | Nee | `non-forcing` | — |
| `unusual-2sa-uitbal-na-2hs-fit` | **2SA** | Unusual 2SA in Uitpaspositie na 2♥/2♠-fit (♣+♦) | 8–16 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `michaels-antw-unusual-uitbal-3d` | **3♦** | Voorkeur 3♦ op Unusual 2SA in Uitpaspositie | — | — | Nee | `non-forcing` | — |
| `michaels-antw-unusual-uitbal-3c` | **3♣** | Voorkeur 3♣ op Unusual 2SA in Uitpaspositie | — | — | Nee | `non-forcing` | — |
| `unusual-4sa-uitnemen-na-4hs` | **4SA** | Unusual 4SA Redbod (Uitnemen, ♣+♦) over 4♥/4♠ | 6–13 HCP | 5+ ♣ · 5+ ♦ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `michaels-antw-unusual-4sa-5d` | **5♦** | Redbod-keuze 5♦ na Unusual 4SA | — | — | Nee | `non-forcing` | — |
| `michaels-antw-unusual-4sa-5c` | **5♣** | Redbod-keuze 5♣ na Unusual 4SA | — | — | Nee | `non-forcing` | — |

#### `ghestem` — Ghestem Tweekleuren-volgbiedingen

- **NBB-herkomst / Kader:** NBB / Frans Wedstrijdsysteem (Ghestem Cuebid, 2SA & 3♣ voor alle drie 5-5 combinaties)
- **Categorie:** Competitief & Verdediging
- **Standaard actief in basisprofiel:** Nee (optioneel inschakelbaar)
- **Exclusieve groep:** `tweekleuren-volgbiedingen`
- **Wederzijds conflict met:** `michaels-unusual-2sa`
- **Beschrijving:** Exacte tweekleuren-volgbiedingen (5-5+): 2SA (twee laagste ongeboden), cuebid 2x (twee hoogste ongeboden) en sprong 3♣ (uiterste twee ongeboden kleuren)

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `ghestem-2sa-na-1c` | **2SA** | Ghestem 2SA na 1♣ (5-5 ♦+♥) | 8–18 HCP | 5+ ♦ · 5+ ♥ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `ghestem-2sa-na-1d` | **2SA** | Ghestem 2SA na 1♦ (5-5 ♣+♥) | 8–18 HCP | 5+ ♣ · 5+ ♥ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `ghestem-2sa-na-1hs` | **2SA** | Ghestem 2SA na 1♥/1♠ (5-5 ♣+♦) | 8–18 HCP | 5+ ♣ · 5+ ♦ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `ghestem-cuebid-1c-2c` | **2♣** | Ghestem Cuebid 2♣ na 1♣ (5-5 ♥+♠) | 8–18 HCP | 5+ ♥ · 5+ ♠ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `ghestem-cuebid-1d-2d` | **2♦** | Ghestem Cuebid 2♦ na 1♦ (5-5 ♥+♠) | 8–18 HCP | 5+ ♥ · 5+ ♠ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `ghestem-cuebid-1h-2h` | **2♥** | Ghestem Cuebid 2♥ na 1♥ (5-5 ♦+♠) | 8–18 HCP | 5+ ♦ · 5+ ♠ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `ghestem-cuebid-1s-2s` | **2♠** | Ghestem Cuebid 2♠ na 1♠ (5-5 ♦+♥) | 8–18 HCP | 5+ ♦ · 5+ ♥ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `ghestem-3c-na-1c` | **3♣** | Ghestem Sprong 3♣ na 1♣ (5-5 ♦+♠) | 8–18 HCP | 5+ ♦ · 5+ ♠ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `ghestem-3c-na-1dh` | **3♣** | Ghestem Sprong 3♣ na 1♦/1♥ (5-5 ♣+♠) | 8–18 HCP | 5+ ♣ · 5+ ♠ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `ghestem-3c-na-1s` | **3♣** | Ghestem Sprong 3♣ na 1♠ (5-5 ♣+♥) | 8–18 HCP | 5+ ♣ · 5+ ♥ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `ghestem-antw-3s` | **3♠** | Ghestem Voorkeur 3♠ | — | 3+ ♠ | Nee | `non-forcing` | — |
| `ghestem-antw-3h` | **3♥** | Ghestem Voorkeur 3♥ | — | 3+ ♥ | Nee | `non-forcing` | — |
| `ghestem-antw-3d` | **3♦** | Ghestem Voorkeur 3♦ | — | 3+ ♦ | Nee | `non-forcing` | — |
| `ghestem-antw-3c` | **3♣** | Ghestem Voorkeur 3♣ | — | 3+ ♣ | Nee | `non-forcing` | — |

#### `informatiedoublet` — Informatiedoublet (Take-out)

- **NBB-herkomst / Kader:** NBB Biedermeijer Groen & Blauw (Take-out / Informatiedoublet + antwoorden)
- **Categorie:** Competitief & Verdediging
- **Standaard actief in basisprofiel:** Ja
- **Exclusieve groep:** Geen (vrij combineerbaar)
- **Wederzijds conflict met:** Geen
- **Beschrijving:** Take-out doublet na 1-kleuropening van de tegenstander (12+ HCP, kort in geboden kleur)

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `takeout-double-na-1c` | **D** | Informatiedoublet na 1♣ | 12–22 HCP | ≤2 ♣ · 3+ ♠ · 3+ ♥ · 3+ ♦ | Nee | `forcing-1-ronde` | — |
| `takeout-double-na-1d` | **D** | Informatiedoublet na 1♦ | 12–22 HCP | ≤2 ♦ · 3+ ♠ · 3+ ♥ · 3+ ♣ | Nee | `forcing-1-ronde` | — |
| `takeout-double-na-1h` | **D** | Informatiedoublet na 1♥ | 12–22 HCP | ≤2 ♥ · 4+ ♠ · 3+ ♦ · 3+ ♣ | Nee | `forcing-1-ronde` | — |
| `takeout-double-na-1s` | **D** | Informatiedoublet na 1♠ | 12–22 HCP | ≤2 ♠ · 4+ ♥ · 3+ ♦ · 3+ ♣ | Nee | `forcing-1-ronde` | — |
| `power-double-na-1x` | **D** | Power Double (18+ HCP) na 1-kleuropening | 18–37 HCP | — | Nee | `forcing-1-ronde` | — |
| `info-double-antwoord-straf-pas-1c` | **Pas** | Antwoord op Informatiedoublet: Strafpas op 1♣ | 10–37 HCP | 5+ ♣ | Nee | `non-forcing` | — |
| `info-double-antwoord-straf-pas-1d` | **Pas** | Antwoord op Informatiedoublet: Strafpas op 1♦ | 10–37 HCP | 5+ ♦ | Nee | `non-forcing` | — |
| `info-double-antwoord-straf-pas-1h` | **Pas** | Antwoord op Informatiedoublet: Strafpas op 1♥ | 10–37 HCP | 5+ ♥ | Nee | `non-forcing` | — |
| `info-double-antwoord-straf-pas-1s` | **Pas** | Antwoord op Informatiedoublet: Strafpas op 1♠ | 10–37 HCP | 5+ ♠ | Nee | `non-forcing` | — |
| `info-double-antwoord-4s` | **4♠** | Antwoord op Informatiedoublet: 4♠ (12+ HCP) | 12–37 HCP | 4+ ♠ | Nee | `non-forcing` | — |
| `info-double-antwoord-4h` | **4♥** | Antwoord op Informatiedoublet: 4♥ (12+ HCP) | 12–37 HCP | 4+ ♥ | Nee | `non-forcing` | — |
| `info-double-antwoord-3sa` | **3SA** | Antwoord op Informatiedoublet: 3SA | 13–20 HCP | — | Nee | `non-forcing` | — |
| `info-double-antwoord-cue-2c` | **2♣** | Antwoord op Informatiedoublet: Cuebid 2♣ (12+ HCP) | 12–37 HCP | — | Nee | `forcing-1-ronde` | — |
| `info-double-antwoord-cue-2d` | **2♦** | Antwoord op Informatiedoublet: Cuebid 2♦ (12+ HCP) | 12–37 HCP | — | Nee | `forcing-1-ronde` | — |
| `info-double-antwoord-cue-2h` | **2♥** | Antwoord op Informatiedoublet: Cuebid 2♥ (12+ HCP) | 12–37 HCP | — | Nee | `forcing-1-ronde` | — |
| `info-double-antwoord-cue-2s` | **2♠** | Antwoord op Informatiedoublet: Cuebid 2♠ (12+ HCP) | 12–37 HCP | — | Nee | `forcing-1-ronde` | — |
| `info-double-antwoord-2sa` | **2SA** | Antwoord op Informatiedoublet: 2SA (10-12 HCP) | 10–12 HCP | — | Nee | `inviterend` | — |
| `info-double-antwoord-sprong-2s` | **2♠** | Antwoord op Informatiedoublet: Sprong 2♠ (9-11 HCP) | 9–11 HCP | 4+ ♠ | Nee | `inviterend` | — |
| `info-double-antwoord-sprong-2h` | **2♥** | Antwoord op Informatiedoublet: Sprong 2♥ (9-11 HCP) | 9–11 HCP | 4+ ♥ | Nee | `inviterend` | — |
| `info-double-antwoord-sprong-3h-na-1s` | **3♥** | Antwoord op Informatiedoublet: Sprong 3♥ na 1♠ (10-11 HCP) | 10–11 HCP | 5+ ♥ | Nee | `inviterend` | — |
| `info-double-antwoord-sprong-3d` | **3♦** | Antwoord op Informatiedoublet: Sprong 3♦ (10-11 HCP) | 10–11 HCP | 5+ ♦ | Nee | `inviterend` | — |
| `info-double-antwoord-sprong-3c` | **3♣** | Antwoord op Informatiedoublet: Sprong 3♣ (10-11 HCP) | 10–11 HCP | 5+ ♣ | Nee | `inviterend` | — |
| `info-double-antwoord-1sa` | **1SA** | Antwoord op Informatiedoublet: 1SA (6-9 HCP) | 6–9 HCP | — | Nee | `non-forcing` | — |
| `info-double-antwoord-1h` | **1♥** | Antwoord op Informatiedoublet: 1♥ | 0–8 HCP | 4+ ♥ | Nee | `non-forcing` | — |
| `info-double-antwoord-1s` | **1♠** | Antwoord op Informatiedoublet: 1♠ | 0–8 HCP | 4+ ♠ | Nee | `non-forcing` | — |
| `info-double-antwoord-2h-na-1s` | **2♥** | Antwoord op Informatiedoublet: 2♥ na 1♠ | 0–11 HCP | 4+ ♥ | Nee | `non-forcing` | — |
| `info-double-antwoord-1d` | **1♦** | Antwoord op Informatiedoublet: 1♦ | 0–11 HCP | 4+ ♦ | Nee | `non-forcing` | — |
| `info-double-antwoord-2d` | **2♦** | Antwoord op Informatiedoublet: 2♦ | 0–11 HCP | 4+ ♦ | Nee | `non-forcing` | — |
| `info-double-antwoord-2c` | **2♣** | Antwoord op Informatiedoublet: 2♣ | 0–11 HCP | 4+ ♣ | Nee | `non-forcing` | — |
| `info-double-antwoord-fallback-1h` | **1♥** | Antwoord op Informatiedoublet: 1♥ (gedwongen 3-kaart) | 0–11 HCP | 3+ ♥ | Nee | `non-forcing` | — |
| `info-double-antwoord-fallback-1s` | **1♠** | Antwoord op Informatiedoublet: 1♠ (gedwongen 3-kaart) | 0–11 HCP | 3+ ♠ | Nee | `non-forcing` | — |
| `info-double-antwoord-fallback-1d` | **1♦** | Antwoord op Informatiedoublet: 1♦ (gedwongen 3-kaart) | 0–11 HCP | 3+ ♦ | Nee | `non-forcing` | — |
| `info-double-antwoord-fallback-2h-na-1s` | **2♥** | Antwoord op Informatiedoublet: 2♥ na 1♠ (gedwongen 3-kaart) | 0–11 HCP | 3+ ♥ | Nee | `non-forcing` | — |
| `info-double-antwoord-fallback-2c` | **2♣** | Antwoord op Informatiedoublet: 2♣ (gedwongen 3-kaart) | 0–11 HCP | 3+ ♣ | Nee | `non-forcing` | — |
| `info-double-antwoord-fallback-2d` | **2♦** | Antwoord op Informatiedoublet: 2♦ (gedwongen 3-kaart) | 0–11 HCP | 3+ ♦ | Nee | `non-forcing` | — |
| `overcall-x-na-3sa` | **D** | Doublet op vijandelijke 3SA-opening (kracht / informatie 15+ HCP) | 15–37 HCP | — | Nee | `non-forcing` | — |
| `advancer-vrij-3s-invite-na-x` | **3♠** | Advancer Vrijbod 3♠ Invite na Doublet (9–11 HCP, 5+ ♠) | 9–11 HCP | 5+ ♠ | Nee | `inviterend` | — |
| `advancer-vrij-3h-invite-na-x` | **3♥** | Advancer Vrijbod 3♥ Invite na Doublet (9–11 HCP, 5+ ♥) | 9–11 HCP | 5+ ♥ | Nee | `inviterend` | — |
| `advancer-vrij-2s-na-x` | **2♠** | Advancer Vrijbod 2♠ na Doublet (6–10 HCP, 4+ ♠) | 6–10 HCP | 4+ ♠ | Nee | `non-forcing` | — |
| `info-double-antwoord-sprong-3s-6kaart` | **3♠** | Antwoord op Informatiedoublet: Sprong 3♠ met 6-kaart ♠ (6–10 HCP) | 6–10 HCP | 6+ ♠ | Nee | `inviterend` | — |
| `info-double-opener-4s-na-3s` | **4♠** | Doubleerder 4♠ Manche na Antwoorders 3♠-sprong (13+ HCP, 3+ ♠) | 13–22 HCP | 3+ ♠ | Nee | `non-forcing` | — |
| `takeout-double-na-2s` | **D** | Informatiedoublet tegen Zwakke 2♠ (13+ HCP, kort in ♠) | — | — | Nee | `forcing-1-ronde` | — |
| `takeout-double-na-2h` | **D** | Informatiedoublet tegen Zwakke 2♥ (13+ HCP, kort in ♥) | — | — | Nee | `forcing-1-ronde` | — |
| `takeout-double-na-2d` | **D** | Informatiedoublet tegen Zwakke 2♦ (13+ HCP, kort in ♦) | — | — | Nee | `forcing-1-ronde` | — |
| `takeout-double-na-2s-3s` | **D** | Informatiedoublet (X) na 2♠ – Pas – 3♠ (15+ HCP, kort ♠) | — | — | Nee | `forcing-1-ronde` | — |
| `takeout-double-na-2h-3h` | **D** | Informatiedoublet (X) na 2♥ – Pas – 3♥ (15+ HCP, kort ♥) | — | — | Nee | `forcing-1-ronde` | — |
| `info-double-antwoord-na-2s-3s-x-4h` | **4♥** | Antwoord 4♥ op Informatiedoublet na 2♠ – Pas – 3♠ – X | — | 4+ ♥ | Nee | `non-forcing` | — |
| `info-double-antwoord-na-2h-3h-x-4s` | **4♠** | Antwoord 4♠ op Informatiedoublet na 2♥ – Pas – 3♥ – X | — | 4+ ♠ | Nee | `non-forcing` | — |
| `info-double-antwoord-na-2m-3m-x-3sa` | **3SA** | Antwoord 3SA op Informatiedoublet na 2♥/2♠ – Pas – 3♥/3♠ – X | 10–37 HCP | — | Nee | `non-forcing` | — |
| `info-double-antwoord-na-2m-3m-x-4c` | **4♣** | Antwoord 4♣ op Informatiedoublet na 2♥/2♠ – Pas – 3♥/3♠ – X | — | 4+ ♣ | Nee | `non-forcing` | — |
| `info-double-antwoord-na-2m-3m-x-4d` | **4♦** | Antwoord 4♦ op Informatiedoublet na 2♥/2♠ – Pas – 3♥/3♠ – X | — | 4+ ♦ | Nee | `non-forcing` | — |
| `info-double-antwoord-na-2x-4h` | **4♥** | Antwoord 4♥ op Informatiedoublet tegen Zwakke 2♦/2♠ | — | — | Nee | `non-forcing` | — |
| `info-double-antwoord-na-2x-4s` | **4♠** | Antwoord 4♠ op Informatiedoublet tegen Zwakke 2♦/2♥ | — | — | Nee | `non-forcing` | — |
| `info-double-antwoord-na-2x-3sa` | **3SA** | Antwoord 3SA op Informatiedoublet tegen Zwakke Twee (11+ HCP, stopper) | 11–37 HCP | — | Nee | `non-forcing` | — |
| `info-double-antwoord-na-2x-2sa` | **2SA** | Antwoord 2SA op Informatiedoublet tegen Zwakke Twee (8–10 HCP evenwichtig) | 8–10 HCP | — | Nee | `inviterend` | — |
| `info-double-antwoord-na-2x-3h` | **3♥** | Antwoord 3♥ op Informatiedoublet tegen Zwakke 2♦/2♠ (4+ ♥) | 0–9 HCP | 4+ ♥ | Nee | `non-forcing` | — |
| `info-double-antwoord-na-2x-3s` | **3♠** | Antwoord 3♠ op Informatiedoublet tegen Zwakke 2♦/2♥ (4+ ♠) | 0–9 HCP | 4+ ♠ | Nee | `non-forcing` | — |
| `info-double-antwoord-na-2x-3c` | **3♣** | Antwoord 3♣ op Informatiedoublet tegen Zwakke Twee (4+ ♣) | 0–10 HCP | 4+ ♣ | Nee | `non-forcing` | — |
| `info-double-antwoord-na-2x-3d` | **3♦** | Antwoord 3♦ op Informatiedoublet tegen Zwakke 2♥/2♠ (4+ ♦) | 0–10 HCP | 4+ ♦ · ≤3 ♣ | Nee | `non-forcing` | — |
| `info-double-opener-3s-na-2x-2sa` | **3♠** | Doubleerder 3♠ na (Zwakke 2) – X – Pas – 2SA (15+ HCP, 5+ ♠) | 15–37 HCP | 5+ ♠ | Nee | `forcing-1-ronde` | — |
| `info-double-opener-3h-na-2x-2sa` | **3♥** | Doubleerder 3♥ na (Zwakke 2) – X – Pas – 2SA (15+ HCP, 5+ ♥) | 15–37 HCP | 5+ ♥ | Nee | `forcing-1-ronde` | — |
| `info-double-resp-4h-na-2x-2sa-3h` | **4♥** | Antwoorder 4♥ na (Zwakke 2) – X – 2SA – 3♥ (3+ ♥) | — | 3+ ♥ | Nee | `non-forcing` | — |
| `info-double-resp-3sa-na-2x-2sa-3h` | **3SA** | Antwoorder 3SA na (Zwakke 2) – X – 2SA – 3♥ (geen fit, stopper) | 8–12 HCP | ≤2 ♥ | Nee | `non-forcing` | — |
| `info-double-resp-4s-na-2x-2sa-3s` | **4♠** | Antwoorder 4♠ na (Zwakke 2) – X – 2SA – 3♠ (3+ ♠) | — | 3+ ♠ | Nee | `non-forcing` | — |
| `info-double-resp-3sa-na-2x-2sa-3s` | **3SA** | Antwoorder 3SA na (Zwakke 2) – X – 2SA – 3♠ (geen fit, stopper) | 8–12 HCP | ≤2 ♠ | Nee | `non-forcing` | — |
| `info-double-opener-3sa-na-2x-2sa` | **3SA** | Doubleerder 3SA na (Zwakke 2) – X – Pas – 2SA (15+ HCP) | 15–37 HCP | — | Nee | `non-forcing` | — |
| `info-double-opener-4s-na-2s` | **4♠** | Doubleerder 4♠ Manche na Antwoorders 2♠-sprong (15+ HCP of 14+ met 4♠) | — | — | Nee | `non-forcing` | — |
| `info-double-opener-4h-na-2h` | **4♥** | Doubleerder 4♥ Manche na Antwoorders 2♥-sprong (15+ HCP of 14+ met 4♥) | — | — | Nee | `non-forcing` | — |
| `takeout-double-sterk-17plus` | **D** | Sterk Informatiedoublet (17+ HCP zonder dekking of 19+ HCP) | — | — | Nee | `forcing-1-ronde` | — |
| `info-double-rebid-4h-na-1m-1h` | **4♥** | Doubleerder 4♥ na (1♣/1♦) – X – Pas – 1♥ (20+ HCP, 4+ ♥) | 20–37 HCP | 4+ ♥ | Nee | `non-forcing` | — |
| `info-double-rebid-3h-na-1m-1h` | **3♥** | Doubleerder 3♥ Sprongsteun na (1♣/1♦) – X – Pas – 1♥ (17–19 HCP, 4+ ♥) | 17–19 HCP | 4+ ♥ | Nee | `inviterend` | — |
| `info-double-rebid-2h-na-1m-1h` | **2♥** | Doubleerder 2♥ Steun na (1♣/1♦) – X – Pas – 1♥ (16–18 HCP, 3+ ♥) | 16–18 HCP | 3+ ♥ | Nee | `inviterend` | — |
| `info-double-rebid-4s-na-1x-1s` | **4♠** | Doubleerder 4♠ na (1x) – X – Pas – 1♠ (20+ HCP, 3+ ♠) | 20–37 HCP | 3+ ♠ | Nee | `non-forcing` | — |
| `info-double-rebid-4h-power-na-1x-1h` | **4♥** | Power-Doubleerder 4♥ na (1m) – X – Pas – 1♥ (20+ HCP, 3+ ♥) | 20–37 HCP | 3+ ♥ | Nee | `non-forcing` | — |
| `power-double-rebid-2h-eigen-kleur` | **2♥** | Power-Doubleerder herbieding 2♥ (18+ HCP, 5+ ♥) | 18–37 HCP | 5+ ♥ | Nee | `non-forcing` | — |
| `power-double-rebid-2s-eigen-kleur` | **2♠** | Power-Doubleerder herbieding 2♠ (18+ HCP, 5+ ♠) | 18–37 HCP | 5+ ♠ | Nee | `non-forcing` | — |
| `info-double-rebid-3s-na-1x-1s` | **3♠** | Doubleerder 3♠ Sprongsteun na (1x) – X – Pas – 1♠ (17–19 HCP, 4+ ♠) | 17–19 HCP | 4+ ♠ | Nee | `inviterend` | — |
| `info-double-rebid-2s-na-1x-1s` | **2♠** | Doubleerder 2♠ Steun na (1x) – X – Pas – 1♠ (16–18 HCP, 3+ ♠) | 16–18 HCP | 3+ ♠ | Nee | `inviterend` | — |
| `info-double-rebid-2sa-na-1x-1y` | **2SA** | Doubleerder 2SA Herbieding na (1x) – X – Pas – kleur (19–21 HCP, stopper) | 19–21 HCP | — | Nee | `inviterend` | — |
| `info-double-resp-accept-4h` | **4♥** | Antwoorder 4♥ Acceptatie na Doubleerder 3♥ (5–8 HCP) | 5–8 HCP | — | Nee | `non-forcing` | — |
| `info-double-resp-accept-4s` | **4♠** | Antwoorder 4♠ Acceptatie na Doubleerder 3♠ (5–8 HCP) | 5–8 HCP | — | Nee | `non-forcing` | — |
| `info-double-resp-accept-4h-na-2h` | **4♥** | Antwoorder 4♥ Acceptatie na Doubleerder 2♥ (7–8 HCP, 4+ ♥) | 7–8 HCP | 4+ ♥ | Nee | `non-forcing` | — |
| `info-double-resp-accept-4s-na-2s` | **4♠** | Antwoorder 4♠ Acceptatie na Doubleerder 2♠ (7–8 HCP, 4+ ♠) | 7–8 HCP | 4+ ♠ | Nee | `non-forcing` | — |

#### `negatief-doublet` — Negatief Doublet (tot gekozen niveau)

- **NBB-herkomst / Kader:** NBB Biedermeijer Blauw (Negatief Doublet door antwoorder na tussenbod)
- **Categorie:** Competitief & Verdediging
- **Standaard actief in basisprofiel:** Ja
- **Exclusieve groep:** Geen (vrij combineerbaar)
- **Wederzijds conflict met:** Geen
- **Beschrijving:** Na 1-kleuropening en tussenbod: doublet door antwoorder belooft 4+ kaart in ongeboden hoge kleur(en) of speelkracht
- **Instelbare sub-opties:**
  - `totEnMetNiveau` (*Doublet geldig t/m niveau*): keuzes `[2S, 3S, 4H]`, standaard = `"3S"`

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `negatief-doublet-rebid-4h-sprong-2h` | **2♥** | Openaar Sprongherbieding 2♥ na Negatief Doublet | 16–18 HCP | 4+ ♥ | Nee | `inviterend` | — |
| `negatief-doublet-rebid-4s-sprong-2s` | **2♠** | Openaar Sprongherbieding 2♠ na Negatief Doublet | 16–18 HCP | 4+ ♠ | Nee | `inviterend` | — |
| `negatief-doublet-rebid-4h-1h` | **1♥** | Openaar Herbiedt 1♥ na Negatief Doublet | — | 4+ ♥ | Nee | `non-forcing` | — |
| `negatief-doublet-rebid-4s-1s` | **1♠** | Openaar Herbiedt 1♠ na Negatief Doublet | — | 4+ ♠ | Nee | `non-forcing` | — |
| `negatief-doublet-rebid-3h-sprong-na-2niveau` | **3♥** | Openaar Sprongherbieding 3♥ na Negatief Doublet | 16–18 HCP | 4+ ♥ | Nee | `inviterend` | — |
| `negatief-doublet-rebid-2h-na-2niveau` | **2♥** | Openaar Herbiedt 2♥ na Negatief Doublet | — | 4+ ♥ | Nee | `non-forcing` | — |
| `negatief-doublet-rebid-3s-sprong-na-2niveau` | **3♠** | Openaar Sprongherbieding 3♠ na Negatief Doublet | 16–18 HCP | 4+ ♠ | Nee | `inviterend` | — |
| `negatief-doublet-rebid-2s-na-2niveau` | **2♠** | Openaar Herbiedt 2♠ na Negatief Doublet | — | 4+ ♠ | Nee | `non-forcing` | — |
| `negatief-doublet-rebid-1sa-stopper` | **1SA** | Openaar Herbiedt 1SA met Stopper na Negatief Doublet | — | — | Nee | `non-forcing` | — |
| `negatief-doublet-rebid-2sa-stopper-na-1niveau` | **2SA** | Openaar Herbiedt 2SA (18-19 HCP) met Stopper na Negatief Doublet | 18–19 HCP | — | Nee | `inviterend` | — |
| `negatief-doublet-rebid-2sa-stopper-na-2niveau` | **2SA** | Openaar Herbiedt 2SA met Stopper na Negatief Doublet op 2-niveau | 12–15 HCP | — | Nee | `non-forcing` | — |
| `negatief-doublet-rebid-3sa-stopper-na-2niveau` | **3SA** | Openaar Herbiedt 3SA met Stopper na Negatief Doublet op 2-niveau | 16–19 HCP | — | Nee | `non-forcing` | — |
| `negatief-doublet-rebid-eigen-6c` | **2♣** | Openaar Herbiedt eigen 6+ ♣ (2♣) na Negatief Doublet | — | 6+ ♣ | Nee | `non-forcing` | — |
| `negatief-doublet-rebid-eigen-6d` | **2♦** | Openaar Herbiedt eigen 6+ ♦ (2♦) na Negatief Doublet | — | 6+ ♦ | Nee | `non-forcing` | — |
| `negatief-doublet-rebid-eigen-6h` | **2♥** | Openaar Herbiedt eigen 6+ ♥ (2♥) na Negatief Doublet | — | 6+ ♥ | Nee | `non-forcing` | — |
| `negatief-doublet-rebid-eigen-6s` | **2♠** | Openaar Herbiedt eigen 6+ ♠ (2♠) na Negatief Doublet | — | 6+ ♠ | Nee | `non-forcing` | — |
| `negatief-doublet-1s-na-1c1d-1h` | **1♠** | Competitief 1♠ na 1♣/1♦ – (1♥) (5+ ♠) | 6–37 HCP | 5+ ♠ | Nee | `forcing-1-ronde` | — |
| `negatief-doublet-2h-na-1c1d-1s` | **2♥** | Competitief 2♥ na 1♣/1♦ – (1♠) (5+ ♥, 10+ HCP) | 10–37 HCP | 5+ ♥ | Nee | `forcing-1-ronde` | — |
| `negatief-doublet-na-1c-1d` | **D** | Negatief Doublet na 1♣ – (1♦) | 6–37 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `negatief-doublet-na-1c1d-1h` | **D** | Negatief Doublet na 1♣/1♦ – (1♥) | 6–37 HCP | 4 ♠ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `negatief-doublet-na-1c1d-1s` | **D** | Negatief Doublet na 1♣/1♦ – (1♠) | 6–37 HCP | 4+ ♥ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `negatief-doublet-na-1h-1s` | **D** | Negatief Doublet na 1♥ – (1♠) | 6–37 HCP | 4+ ♣ · 4+ ♦ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `negatief-doublet-na-2c` | **D** | Negatief Doublet na 1♦/1♥/1♠ – (2♣) | 8–37 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `negatief-doublet-na-2d` | **D** | Negatief Doublet na 1♥/1♠ – (2♦) | 8–37 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `negatief-doublet-na-2h` | **D** | Negatief Doublet na 1♠ – (2♥) | 8–37 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `negatief-doublet-na-3niveau` | **D** | Negatief Doublet op 3-niveau (1-kleur – 3♣/3♦/3♥/3♠) | 10–37 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `negatief-doublet-na-4niveau` | **D** | Negatief Doublet op 4-niveau (t/m 4♥) | 11–37 HCP | — | Ja (`[A]`) | `non-forcing` | `totEnMetNiveau=4H` |
| `negatief-doublet-resp-3sa-na-2sa` | **3SA** | Antwoorder 3SA na Negatief Doublet – 2SA (7-15 HCP) | 7–15 HCP | — | Nee | `non-forcing` | — |
| `negatief-doublet-resp-pas-na-2sa` | **Pas** | Antwoorder Pas na Negatief Doublet – 2SA (0-6 HCP) | 0–6 HCP | — | Nee | `non-forcing` | — |
| `negatief-doublet-resp-3s-invite-na-2s` | **3♠** | Antwoorder 3♠ Invite na 1♠ – (2x) – X – 2♠ (10–12 HCP) | 10–12 HCP | 2+ ♠ | Nee | `inviterend` | — |
| `negatief-doublet-opener-accept-3s-4s` | **4♠** | Opener 4♠ Acceptatie na 1♠ – (2x) – X – 2♠ – 3♠ | — | — | Nee | `non-forcing` | — |
| `negatief-doublet-opener-pas-3s` | **Pas** | Opener Pas na 1♠ – (2x) – X – 2♠ – 3♠ (minimum) | 11–13 HCP | — | Nee | `non-forcing` | — |
| `negatief-doublet-opener-rebid-3s-na-3x` | **3♠** | Opener 3♠ na 3-niveau Negatief Doublet (4+ ♠) | 12–37 HCP | 4+ ♠ | Nee | `forcing-1-ronde` | — |
| `negatief-doublet-opener-rebid-3sa-na-3x` | **3SA** | Opener 3SA na 3-niveau Negatief Doublet (met stopper) | 14–37 HCP | — | Nee | `non-forcing` | — |
| `negatief-doublet-opener-rebid-4m-na-3x` | **4♣** | Opener 4♣ na 3-niveau Negatief Doublet (6+ ♣) | 12–37 HCP | 6+ ♣ | Nee | `forcing-1-ronde` | — |
| `negatief-doublet-opener-rebid-4d-na-3x` | **4♦** | Opener 4♦ na 3-niveau Negatief Doublet (6+ ♦) | 12–37 HCP | 6+ ♦ | Nee | `forcing-1-ronde` | — |
| `negatief-doublet-resp-4s-na-3s` | **4♠** | Antwoorder 4♠ na 3-niveau Negatief Doublet – 3♠ | 10–37 HCP | 4+ ♠ | Nee | `non-forcing` | — |
| `negatief-doublet-resp-5m-na-4m` | **5♣** | Antwoorder 5♣ na 3-niveau Negatief Doublet – 4♣ | 10–37 HCP | 3+ ♣ | Nee | `non-forcing` | — |
| `negatief-doublet-resp-5d-na-4d` | **5♦** | Antwoorder 5♦ na 3-niveau Negatief Doublet – 4♦ | 10–37 HCP | 3+ ♦ | Nee | `non-forcing` | — |
| `negatief-doublet-resp-2c-na-1sa` | **2♣** | Antwoorder 2♣ na 1♦ – (1♥) – X – 1SA (0–6 HCP, 6+ ♣) | 0–6 HCP | 6+ ♣ · ≤1 ♥ | Nee | `non-forcing` | — |
| `negatief-doublet-resp-3c-na-1sa` | **3♣** | Antwoorder 3♣ na 1♦ – (1♥) – X – 1SA (7–10 HCP, 6+ ♣) | 7–10 HCP | 6+ ♣ · ≤1 ♥ | Nee | `non-forcing` | — |
| `negatief-doublet-rebid-cue-2s` | **2♠** | Opener Sterke Cuebid 2♠ na 1♣/1♦/1♥ – (1♠) – X (18+ HCP zonder ♠-stopper) | 18–37 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `negatief-doublet-rebid-cue-2h` | **2♥** | Opener Sterke Cuebid 2♥ na 1♣/1♦ – (1♥) – X (18+ HCP zonder ♥-stopper) | 18–37 HCP | ≤3 ♠ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `negatief-doublet-resp-3sa-na-cue` | **3SA** | Antwoorder 3SA na Openaars Cuebid op Negatief Doublet (8+ HCP, stopper) | 8–37 HCP | — | Nee | `non-forcing` | — |
| `negatief-doublet-resp-2sa-na-cue` | **2SA** | Antwoorder 2SA na Openaars Cuebid op Negatief Doublet (6–7 HCP, stopper) | 6–7 HCP | — | Nee | `non-forcing` | — |
| `negatief-doublet-resp-3sa-na-1sa` | **3SA** | Antwoorder 3SA na Negatief Doublet – 1SA (manchekracht) | — | — | Nee | `non-forcing` | — |
| `negatief-doublet-resp-2sa-na-1sa` | **2SA** | Antwoorder 2SA Invitatie na Negatief Doublet – 1SA | — | — | Nee | `inviterend` | — |
| `negatief-doublet-resp-4h-na-2h` | **4♥** | Antwoorder 4♥ Manche na Negatief Doublet – 2♥ (12+ HCP, 4+ ♥) | 12–37 HCP | 4+ ♥ | Nee | `non-forcing` | — |
| `negatief-doublet-resp-3h-na-2h` | **3♥** | Antwoorder 3♥ Invite na Negatief Doublet – 2♥ (10–11 HCP, 4+ ♥) | 10–11 HCP | 4+ ♥ | Nee | `inviterend` | — |
| `negatief-doublet-resp-4s-na-2s` | **4♠** | Antwoorder 4♠ Manche na Negatief Doublet – 2♠ (12+ HCP, 4+ ♠) | 12–37 HCP | 4+ ♠ | Nee | `non-forcing` | — |
| `negatief-doublet-resp-3s-na-2s-fit` | **3♠** | Antwoorder 3♠ Invite na Negatief Doublet – 2♠ (10–11 HCP, 4+ ♠) | 10–11 HCP | 4+ ♠ | Nee | `inviterend` | — |
| `negatief-doublet-opener-accept-3h-4h` | **4♥** | Opener 4♥ Acceptatie na Negatief Doublet – 2♥ – 3♥ (14+ HCP) | 14–37 HCP | — | Nee | `non-forcing` | — |
| `negatief-doublet-opener-3sa-na-cue-2sa` | **3SA** | Opener 3SA Manche na Sterke Cuebid – 2SA (18+ HCP) | 18–37 HCP | — | Nee | `non-forcing` | — |
| `negatief-doublet-resp-4h-eigen-7kaart-na-2s` | **4♥** | Antwoorder 4♥ met 7+ ♥ na 1♠ – (2x) – X – 2♠ | 8–37 HCP | 7+ ♥ | Nee | `non-forcing` | — |
| `negatief-doublet-resp-3h-eigen-6kaart-na-2s` | **3♥** | Antwoorder 3♥ met 6+ ♥ na 1♠ – (2x) – X – 2♠ | 8–12 HCP | 6+ ♥ · ≤2 ♠ | Nee | `inviterend` | — |
| `negatief-doublet-resp-4s-eigen-7kaart-na-2h` | **4♠** | Antwoorder 4♠ met 7+ ♠ na 1♥ – (2x) – X – 2♥ | 8–37 HCP | 7+ ♠ | Nee | `non-forcing` | — |
| `negatief-doublet-resp-3h-5kaart-na-cue-2s` | **3♥** | Antwoorder 3♥ met 5+ ♥ na Openaars Cuebid 2♠ op Negatief Doublet | 6–37 HCP | 5+ ♥ | Nee | `forcing-1-ronde` | — |
| `negatief-doublet-opener-4h-na-cue-2s-3h` | **4♥** | Opener 4♥ Manche na Cuebid 2♠ – 3♥ (3+ ♥, 18+ HCP) | 18–37 HCP | 3+ ♥ | Nee | `non-forcing` | — |
| `negatief-doublet-resp-3s-5kaart-na-cue-2h` | **3♠** | Antwoorder 3♠ met 5+ ♠ na Openaars Cuebid 2♥ op Negatief Doublet | 6–37 HCP | 5+ ♠ | Nee | `forcing-1-ronde` | — |
| `negatief-doublet-opener-4s-na-cue-2h-3s` | **4♠** | Opener 4♠ Manche na Cuebid 2♥ – 3♠ (3+ ♠, 18+ HCP) | 18–37 HCP | 3+ ♠ | Nee | `non-forcing` | — |
| `negatief-doublet-resp-2h-6kaart-na-1sa` | **2♥** | Antwoorder 2♥ Uitname met 6+ ♥ na Negatief Doublet – 1SA (6–9 HCP) | 6–9 HCP | 6+ ♥ | Nee | `non-forcing` | — |
| `negatief-doublet-resp-2s-6kaart-na-1sa` | **2♠** | Antwoorder 2♠ Uitname met 6+ ♠ na Negatief Doublet – 1SA (6–9 HCP) | 6–9 HCP | 6+ ♠ | Nee | `non-forcing` | — |
| `negatief-doublet-rebid-4h-manche` | **4♥** | Opener Manche 4♥ na Negatief Doublet (19+ HCP, 4+ ♥) | 19–37 HCP | 4+ ♥ | Nee | `non-forcing` | — |
| `negatief-doublet-rebid-4s-manche` | **4♠** | Opener Manche 4♠ na Negatief Doublet (19+ HCP, 4+ ♠) | 19–37 HCP | 4+ ♠ | Nee | `non-forcing` | — |
| `negatief-doublet-rebid-eigen-5s-na-2niveau` | **2♠** | Opener Herbiedt 5-kaart ♠ (2♠) na Negatief Doublet op 2-niveau | — | 5+ ♠ · ≤3 ♥ | Nee | `non-forcing` | — |
| `negatief-doublet-rebid-eigen-5h-na-2niveau` | **2♥** | Opener Herbiedt 5-kaart ♥ (2♥) na Negatief Doublet op 2-niveau | — | 5+ ♥ · ≤3 ♠ | Nee | `non-forcing` | — |
| `negatief-doublet-resp-4s-na-1s` | **4♠** | Antwoorder Manche 4♠ na Negatief Doublet – 1♠ (12+ HCP, 4+ ♠) | — | — | Nee | `non-forcing` | — |
| `negatief-doublet-resp-3s-invite-na-1s` | **3♠** | Antwoorder 3♠ Inviterend na Negatief Doublet – 1♠ (10–11 HCP, 4+ ♠) | 10–11 HCP | 4+ ♠ | Nee | `inviterend` | — |
| `negatief-doublet-resp-4h-na-1h` | **4♥** | Antwoorder Manche 4♥ na Negatief Doublet – 1♥ (12+ HCP, 4+ ♥) | — | — | Nee | `non-forcing` | — |
| `negatief-doublet-resp-3h-invite-na-1h` | **3♥** | Antwoorder 3♥ Inviterend na Negatief Doublet – 1♥ (10–11 HCP, 4+ ♥) | 10–11 HCP | 4+ ♥ | Nee | `inviterend` | — |
| `negatief-doublet-opener-accept-1s-3s-4s` | **4♠** | Opener 4♠ Acceptatie na Negatief Doublet – 1♠ – 3♠ (14+ HCP) | — | — | Nee | `non-forcing` | — |
| `negatief-doublet-opener-accept-1h-3h-4h` | **4♥** | Opener 4♥ Acceptatie na Negatief Doublet – 1♥ – 3♥ (14+ HCP) | — | — | Nee | `non-forcing` | — |
| `negatief-doublet-resp-4s-na-2s-sprong` | **4♠** | Antwoorder 4♠ na Openaars Sprong 2♠ op Negatief Doublet (8+ HCP, 4+ ♠) | 8–37 HCP | 4+ ♠ | Nee | `non-forcing` | — |
| `negatief-doublet-resp-4h-na-2h-sprong` | **4♥** | Antwoorder 4♥ na Openaars Sprong 2♥ op Negatief Doublet (8+ HCP, 4+ ♥) | 8–37 HCP | 4+ ♥ | Nee | `non-forcing` | — |
| `negatief-doublet-resp-2h-na-2c` | **2♥** | Antwoorder 2♥ Doorbieding na 1♣ – (1♦) – X – Pas – 2♣ (9+ HCP 5+ ♥ of 8+ HCP 6+ ♥) | — | — | Nee | `forcing-1-ronde` | — |
| `negatief-doublet-opener-4h-na-2c-2h` | **4♥** | Opener 4♥ Manchesteun na 1♣ – (1♦) – X – Pas – 2♣ – Pas – 2♥ (13+ HCP, 3+ ♥) | — | 3+ ♥ | Nee | `non-forcing` | — |
| `negatief-doublet-resp-3sa-zonder-fit-na-1h-1s` | **3SA** | Antwoorder 3SA met Stopper zonder 4-kaart Fit na Negatief Doublet – 1♥/1♠ (12+ HCP) | 12–37 HCP | — | Nee | `non-forcing` | — |
| `negatief-doublet-resp-2d-cue-na-1c-1d-x-1hs` | **2♦** | Antwoorder 2♦ Cuebid na 1♣ – (1♦) – X – Pas – 1♥/1♠ zonder ♦-Stopper (12+ HCP) | 12–37 HCP | — | Ja (`[A]`) | `manche-forcing` | — |
| `negatief-doublet-opener-3sa-na-2d-cue` | **3SA** | Opener 3SA met ♦-Stopper na Antwoorders 2♦ Cuebid op 1♣ – (1♦) – X – 1♥/1♠ | — | — | Nee | `non-forcing` | — |
| `negatief-doublet-opener-4sa-rkcb-void-na-2h-3h` | **4SA** | Opener 4SA RKCB met Chicane in Volgbodkleur na Negatief Doublet – 2♥ – 3♥ (13+ HCP, ≤5 verliezers) | 13–37 HCP | 4+ ♥ · ≤0 ♣ | Ja (`[A]`) | `manche-forcing` | — |

#### `steun-doublet` — Steundoublet & Redoublet (3-kaart steun)

- **NBB-herkomst / Kader:** NBB Biedermeijer Rood (Support Doublet door openaar voor exact 3-kaart steun)
- **Categorie:** Competitief & Verdediging
- **Standaard actief in basisprofiel:** Nee (optioneel inschakelbaar)
- **Exclusieve groep:** Geen (vrij combineerbaar)
- **Wederzijds conflict met:** Geen
- **Beschrijving:** Na 1♣/1♦ – 1♥/1♠ en tussenbod/X toont openaar met X/XX exact 3-kaart steun in partners hoge kleur
- **Instelbare sub-opties:**
  - `totEnMet` (*Steundoublet geldig t/m*): keuzes `[2H, 2S]`, standaard = `"2S"`

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `steun-doublet-x-na-1h` | **D** | Steundoublet (X) na 1x – 1♥ – (1♠/2♣/2♦) | — | 3 ♥ | Ja (`[A]`) | `non-forcing` | — |
| `steun-doublet-x-na-1h-2s` | **D** | Steundoublet (X) na 1x – 1♥ – (2♠) | — | 3 ♥ | Ja (`[A]`) | `non-forcing` | `totEnMet=2S` |
| `steun-doublet-x-na-1s` | **D** | Steundoublet (X) na 1x – 1♠ – (2♣/2♦/2♥) | — | 3 ♠ | Ja (`[A]`) | `non-forcing` | — |
| `steun-doublet-xx-na-1h` | **RD** | Steunredoublet (XX) na 1x – 1♥ – (X) | — | 3 ♥ | Ja (`[A]`) | `non-forcing` | — |
| `steun-doublet-xx-na-1s` | **RD** | Steunredoublet (XX) na 1x – 1♠ – (X) | — | 3 ♠ | Ja (`[A]`) | `non-forcing` | — |
| `steun-doublet-antw-4h-manche` | **4♥** | Antwoorder Manche 4♥ na Steundoublet/Redoublet | 12–37 HCP | 5+ ♥ | Nee | `non-forcing` | — |
| `steun-doublet-antw-3h-invite` | **3♥** | Antwoorder Inviterend 3♥ na Steundoublet/Redoublet | 10–11 HCP | 5+ ♥ | Nee | `inviterend` | — |
| `steun-doublet-antw-3h-na-2s` | **3♥** | Antwoorder 3♥ Sign-off na Steundoublet op 2♠ | 6–9 HCP | 5+ ♥ | Nee | `non-forcing` | — |
| `steun-doublet-antw-2h-signoff` | **2♥** | Antwoorder Sign-off 2♥ na Steundoublet/Redoublet | 6–9 HCP | 5+ ♥ | Nee | `non-forcing` | — |
| `steun-doublet-antw-4s-manche` | **4♠** | Antwoorder Manche 4♠ na Steundoublet/Redoublet | 12–37 HCP | 5+ ♠ | Nee | `non-forcing` | — |
| `steun-doublet-antw-3s-invite` | **3♠** | Antwoorder Inviterend 3♠ na Steundoublet/Redoublet | 10–11 HCP | 5+ ♠ | Nee | `inviterend` | — |
| `steun-doublet-antw-2s-signoff` | **2♠** | Antwoorder Sign-off 2♠ na Steundoublet/Redoublet | 6–9 HCP | 5+ ♠ | Nee | `non-forcing` | — |

#### `responsief-doublet` — Responsief Doublet

- **NBB-herkomst / Kader:** Wedstrijdbridge (Responsief Doublet na informatiedoublet en steun)
- **Categorie:** Competitief & Verdediging
- **Standaard actief in basisprofiel:** Nee (optioneel inschakelbaar)
- **Exclusieve groep:** Geen (vrij combineerbaar)
- **Wederzijds conflict met:** Geen
- **Beschrijving:** Na 1x – X – (verhoging 2x/3x) vraagt partner van doubleerder (7-11 HCP) naar de beste ongeboden kleur
- **Instelbare sub-opties:**
  - `totEnMetNiveau` (*Responsief doublet t/m*): keuzes `[2S, 3D]`, standaard = `"3D"`

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `responsief-doublet-x-1c-2c` | **D** | Responsief Doublet (X) na 1♣ – X – (2♣) | 7–11 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `responsief-doublet-x-1d-2d` | **D** | Responsief Doublet (X) na 1♦ – X – (2♦) | 7–11 HCP | 4+ ♥ · 4+ ♠ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `responsief-doublet-x-1h-2h` | **D** | Responsief Doublet (X) na 1♥ – X – (2♥) | 7–11 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `responsief-doublet-x-1s-2s` | **D** | Responsief Doublet (X) na 1♠ – X – (2♠) | 7–11 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `responsief-doublet-x-3c-3d` | **D** | Responsief Doublet (X) op 3♣ / 3♦ verhoging | 8–12 HCP | 4+ ♥ · 4+ ♠ | Ja (`[A]`) | `forcing-1-ronde` | `totEnMetNiveau=3D` |
| `responsief-doublet-rebid-3h-sprong` | **3♥** | Doubleerder Sprong 3♥ na Responsief Doublet | 16–37 HCP | 4+ ♥ | Nee | `inviterend` | — |
| `responsief-doublet-rebid-3s-sprong` | **3♠** | Doubleerder Sprong 3♠ na Responsief Doublet | 16–37 HCP | 4+ ♠ | Nee | `inviterend` | — |
| `responsief-doublet-rebid-2d` | **2♦** | Doubleerder Biedt 2♦ na Responsief Doublet | 12–15 HCP | 4+ ♦ | Nee | `non-forcing` | — |
| `responsief-doublet-rebid-2h` | **2♥** | Doubleerder Biedt 2♥ na Responsief Doublet | 12–15 HCP | 4+ ♥ | Nee | `non-forcing` | — |
| `responsief-doublet-rebid-2s` | **2♠** | Doubleerder Biedt 2♠ na Responsief Doublet | 12–15 HCP | 4+ ♠ | Nee | `non-forcing` | — |
| `responsief-doublet-rebid-3c` | **3♣** | Doubleerder Biedt 3♣ na Responsief Doublet | 12–37 HCP | 4+ ♣ | Nee | `non-forcing` | — |
| `responsief-doublet-rebid-3d` | **3♦** | Doubleerder Biedt 3♦ na Responsief Doublet | 12–37 HCP | 4+ ♦ | Nee | `non-forcing` | — |
| `responsief-doublet-rebid-3h-hoog` | **3♥** | Doubleerder Biedt 3♥ op 3-niveau na Responsief Doublet | 12–37 HCP | 4+ ♥ | Nee | `non-forcing` | — |
| `responsief-doublet-rebid-3s-hoog` | **3♠** | Doubleerder Biedt 3♠ op 3-niveau na Responsief Doublet | 12–37 HCP | 4+ ♠ | Nee | `non-forcing` | — |

#### `heropenings-doublet` — Heropeningsdoublet in 4e hand

- **NBB-herkomst / Kader:** NBB Biedermeijer Blauw (Heropeningsdoublet in uitpaspositie vanaf 10 HCP)
- **Categorie:** Competitief & Verdediging
- **Standaard actief in basisprofiel:** Ja
- **Exclusieve groep:** Geen (vrij combineerbaar)
- **Wederzijds conflict met:** Geen
- **Beschrijving:** Uitpas-doublet in 4e hand na 1x – Pas – Pas – ? (vanaf 8-11 HCP met kortheid in vijandelijke kleur)

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `heropenings-doublet-x-1c` | **D** | Heropeningsdoublet (X) na 1♣ – Pas – Pas | — | ≤2 ♣ · 3+ ♦ · 3+ ♥ · 3+ ♠ | Nee | `forcing-1-ronde` | — |
| `heropenings-doublet-x-1d` | **D** | Heropeningsdoublet (X) na 1♦ – Pas – Pas | — | ≤2 ♦ · 3+ ♣ · 3+ ♥ · 3+ ♠ | Nee | `forcing-1-ronde` | — |
| `heropenings-doublet-x-1h` | **D** | Heropeningsdoublet (X) na 1♥ – Pas – Pas | — | ≤2 ♥ · 3+ ♠ · 3+ ♦ · 3+ ♣ | Nee | `forcing-1-ronde` | — |
| `heropenings-doublet-x-1s` | **D** | Heropeningsdoublet (X) na 1♠ – Pas – Pas | — | ≤2 ♠ · 3+ ♥ · 3+ ♦ · 3+ ♣ | Nee | `forcing-1-ronde` | — |
| `heropenings-doublet-antw-straf-pas-1c` | **Pas** | Strafpas na Heropeningsdoublet op 1♣ | 10–37 HCP | 5+ ♣ | Nee | `non-forcing` | — |
| `heropenings-doublet-antw-straf-pas-1d` | **Pas** | Strafpas na Heropeningsdoublet op 1♦ | 10–37 HCP | 5+ ♦ | Nee | `non-forcing` | — |
| `heropenings-doublet-antw-straf-pas-1h` | **Pas** | Strafpas na Heropeningsdoublet op 1♥ | 10–37 HCP | 5+ ♥ | Nee | `non-forcing` | — |
| `heropenings-doublet-antw-straf-pas-1s` | **Pas** | Strafpas na Heropeningsdoublet op 1♠ | 10–37 HCP | 5+ ♠ | Nee | `non-forcing` | — |
| `heropenings-doublet-antw-2sa-stopper` | **2SA** | Antwoord 2SA na Heropeningsdoublet | 12–14 HCP | — | Nee | `inviterend` | — |
| `heropenings-doublet-antw-1sa-stopper` | **1SA** | Antwoord 1SA na Heropeningsdoublet | 8–11 HCP | — | Nee | `non-forcing` | — |
| `heropenings-doublet-antw-sprong-2h` | **2♥** | Antwoord Sprong 2♥ na Heropeningsdoublet | 9–11 HCP | 4+ ♥ | Nee | `inviterend` | — |
| `heropenings-doublet-antw-sprong-2s` | **2♠** | Antwoord Sprong 2♠ na Heropeningsdoublet | 9–11 HCP | 4+ ♠ | Nee | `inviterend` | — |
| `heropenings-doublet-antw-1h` | **1♥** | Antwoord 1♥ na Heropeningsdoublet | 0–8 HCP | 4+ ♥ | Nee | `non-forcing` | — |
| `heropenings-doublet-antw-1s` | **1♠** | Antwoord 1♠ na Heropeningsdoublet | 0–8 HCP | 4+ ♠ | Nee | `non-forcing` | — |
| `heropenings-doublet-antw-2h-na-1s` | **2♥** | Antwoord 2♥ na Heropeningsdoublet op 1♠ | 0–11 HCP | 4+ ♥ | Nee | `non-forcing` | — |
| `heropenings-doublet-antw-1d` | **1♦** | Antwoord 1♦ na Heropeningsdoublet op 1♣ | 0–11 HCP | 4+ ♦ | Nee | `non-forcing` | — |
| `heropenings-doublet-antw-2d` | **2♦** | Antwoord 2♦ na Heropeningsdoublet | 0–11 HCP | 4+ ♦ | Nee | `non-forcing` | — |
| `heropenings-doublet-antw-2c` | **2♣** | Antwoord 2♣ na Heropeningsdoublet | 0–11 HCP | 4+ ♣ | Nee | `non-forcing` | — |
| `heropenings-doublet-antw-fallback-1h` | **1♥** | Antwoord 1♥ na Heropeningsdoublet (gedwongen 3-kaart) | 0–11 HCP | 3+ ♥ | Nee | `non-forcing` | — |
| `heropenings-doublet-antw-fallback-1s` | **1♠** | Antwoord 1♠ na Heropeningsdoublet (gedwongen 3-kaart) | 0–11 HCP | 3+ ♠ | Nee | `non-forcing` | — |
| `heropenings-doublet-antw-fallback-1d` | **1♦** | Antwoord 1♦ na Heropeningsdoublet (gedwongen 3-kaart) | 0–11 HCP | 3+ ♦ | Nee | `non-forcing` | — |
| `heropenings-doublet-antw-fallback-2h-na-1s` | **2♥** | Antwoord 2♥ na Heropeningsdoublet op 1♠ (gedwongen 3-kaart) | 0–11 HCP | 3+ ♥ | Nee | `non-forcing` | — |
| `heropenings-doublet-antw-fallback-2c` | **2♣** | Antwoord 2♣ na Heropeningsdoublet (gedwongen 3-kaart) | 0–11 HCP | 3+ ♣ | Nee | `non-forcing` | — |
| `heropenings-doublet-antw-fallback-2d` | **2♦** | Antwoord 2♦ na Heropeningsdoublet (gedwongen 3-kaart) | 0–11 HCP | 3+ ♦ | Nee | `non-forcing` | — |
| `heropenings-doublet-na-3niveau` | **D** | Heropeningsdoublet (X) na tussenbod op 3-niveau | 12–22 HCP | — | Nee | `forcing-1-ronde` | — |
| `heropenings-doublet-resp-4s-na-1s-3niveau` | **4♠** | Antwoord 4♠ na Heropeningsdoublet op 1♠ – (3x) (3+ ♠) | 0–37 HCP | 3+ ♠ | Nee | `non-forcing` | — |
| `heropenings-doublet-resp-4h-na-1h-3niveau` | **4♥** | Antwoord 4♥ na Heropeningsdoublet op 1♥ – (3x) (3+ ♥) | 0–37 HCP | 3+ ♥ | Nee | `non-forcing` | — |
| `heropenings-doublet-resp-na-3niveau` | **4♦** | Antwoord 4♦ na Heropeningsdoublet op 3-niveau (4+ ♦) | 0–14 HCP | 4+ ♦ | Nee | `non-forcing` | — |
| `heropenings-doublet-resp-4c-na-3niveau` | **4♣** | Antwoord 4♣ na Heropeningsdoublet op 3-niveau (4+ ♣) | 0–14 HCP | 4+ ♣ · ≤3 ♦ | Nee | `non-forcing` | — |
| `heropenings-doublet-rebid-3h-na-1m-1h` | **3♥** | Heropener 3♥ Sprongsteun na 1♣/1♦ – Pas – Pas – X – Pas – 1♥ (18+ HCP, 4+ ♥) | 18–22 HCP | 4+ ♥ | Nee | `inviterend` | — |
| `heropenings-doublet-rebid-2h-na-1m-1h` | **2♥** | Heropener 2♥ Steun na 1♣/1♦ – Pas – Pas – X – Pas – 1♥ (17+ HCP, 3+ ♥) | 17–22 HCP | 3+ ♥ | Nee | `inviterend` | — |
| `heropenings-doublet-rebid-3s-na-1x-1s` | **3♠** | Heropener 3♠ Sprongsteun na 1x – Pas – Pas – X – Pas – 1♠ (18+ HCP, 4+ ♠) | 18–22 HCP | 4+ ♠ | Nee | `inviterend` | — |
| `heropenings-doublet-rebid-2s-na-1x-1s` | **2♠** | Heropener 2♠ Steun na 1x – Pas – Pas – X – Pas – 1♠ (17+ HCP, 3+ ♠) | 17–22 HCP | 3+ ♠ | Nee | `inviterend` | — |
| `heropenings-doublet-x-2h-fit` | **D** | Heropeningsdoublet (X) na 1♥ – Pas – 2♥ – Pas – Pas | 9–22 HCP | ≤2 ♥ | Nee | `forcing-1-ronde` | — |
| `heropenings-doublet-x-2s-fit` | **D** | Heropeningsdoublet (X) na 1♠ – Pas – 2♠ – Pas – Pas | 9–22 HCP | ≤2 ♠ | Nee | `forcing-1-ronde` | — |
| `heropenings-doublet-x-2c-fit` | **D** | Heropeningsdoublet (X) na 1♣ – Pas – 2♣ – Pas – Pas | 9–22 HCP | ≤2 ♣ · 3+ ♠ · 3+ ♥ · 3+ ♦ | Nee | `forcing-1-ronde` | — |
| `heropenings-doublet-x-2d-fit` | **D** | Heropeningsdoublet (X) na 1♦ – Pas – 2♦ – Pas – Pas | 9–22 HCP | ≤2 ♦ · 3+ ♠ · 3+ ♥ · 3+ ♣ | Nee | `forcing-1-ronde` | — |
| `heropenings-doublet-antw-na-2h-fit-2s` | **2♠** | Antwoord 2♠ na Heropeningsdoublet op 2♥-fit | — | 4+ ♠ | Nee | `non-forcing` | — |
| `heropenings-doublet-antw-na-2m-fit-2h` | **2♥** | Antwoord 2♥ na Heropeningsdoublet op 2♣/2♦-fit | — | 4+ ♥ | Nee | `non-forcing` | — |
| `heropenings-doublet-antw-na-2s-fit-3h` | **3♥** | Antwoord 3♥ na Heropeningsdoublet op 2♠-fit | — | 4+ ♥ | Nee | `non-forcing` | — |
| `heropenings-doublet-antw-na-2fit-3d` | **3♦** | Antwoord 3♦ na Heropeningsdoublet op 2♥/2♠-fit | — | 4+ ♦ | Nee | `non-forcing` | — |
| `heropenings-doublet-antw-na-2fit-3c` | **3♣** | Antwoord 3♣ na Heropeningsdoublet op 2♥/2♠-fit | — | 3+ ♣ | Nee | `non-forcing` | — |

#### `maximaal-doublet` — Maximaal Doublet (Manchepoging)

- **NBB-herkomst / Kader:** Wedstrijdbridge (Maximaal / Game-try Doublet bij ruimtegebrek)
- **Categorie:** Competitief & Verdediging
- **Standaard actief in basisprofiel:** Nee (optioneel inschakelbaar)
- **Exclusieve groep:** Geen (vrij combineerbaar)
- **Wederzijds conflict met:** Geen
- **Beschrijving:** Na 1♠ – (2♥) – 2♠ – (3♥) of 1♥ – (2♦) – 2♥ – (3♦) toont X een maximale 15-17 HCP hand

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `maximaal-doublet-x-na-1s` | **D** | Maximaal Doublet (X) na 1♠ – (2♥) – 2♠ – (3♥) | 15–17 HCP | 5+ ♠ | Ja (`[A]`) | `inviterend` | — |
| `maximaal-doublet-x-na-1h` | **D** | Maximaal Doublet (X) na 1♥ – (2♦) – 2♥ – (3♦) | 15–17 HCP | 5+ ♥ | Ja (`[A]`) | `inviterend` | — |
| `maximaal-doublet-antw-4s-accept` | **4♠** | Antwoorder Accepteert 4♠ na Maximaal Doublet | — | — | Nee | `non-forcing` | — |
| `maximaal-doublet-antw-3s-signoff` | **3♠** | Antwoorder Tekent Af met 3♠ na Maximaal Doublet | 6–7 HCP | ≤3 ♠ | Nee | `non-forcing` | — |
| `maximaal-doublet-antw-4h-accept` | **4♥** | Antwoorder Accepteert 4♥ na Maximaal Doublet | — | — | Nee | `non-forcing` | — |
| `maximaal-doublet-antw-3h-signoff` | **3♥** | Antwoorder Tekent Af met 3♥ na Maximaal Doublet | 6–7 HCP | ≤3 ♥ | Nee | `non-forcing` | — |

#### `multi-landy` — Multi-Landy (Verdediging tegen 1SA)

- **NBB-herkomst / Kader:** NBB Biedermeijer Blauw & Rood (Multi-Landy / Woolsey verdediging tegen 1SA)
- **Categorie:** Competitief & Verdediging
- **Standaard actief in basisprofiel:** Ja
- **Exclusieve groep:** `verdediging-1sa`
- **Wederzijds conflict met:** `dont`, `strafdoublet-1sa`, `landy`, `cappelletti`
- **Beschrijving:** 2♣ (5-4+ hoog), 2♦ (6-krt hoog), 2♥/2♠ (5 hoog + 4+ laag), 2SA (beide lage kleuren) en X (15+ HCP straf) tegen 1SA

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `multi-landy-2sa` | **2SA** | Multi-Landy 2SA (Beide Lage Kleuren) | 6–15 HCP | 5+ ♣ · 5+ ♦ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `multi-landy-2c` | **2♣** | Multi-Landy 2♣ (Beide Hoge Kleuren 5-4+) | 8–16 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `multi-landy-2d` | **2♦** | Multi-Landy 2♦ (Onbekende 6-kaart Hoog) | 6–12 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `multi-landy-2h` | **2♥** | Multi-Landy 2♥ (5+ ♥ en 4+ Lage Kleur) | 6–10 HCP | 5+ ♥ · ≤3 ♠ | Ja (`[A]`) | `non-forcing` | — |
| `multi-landy-2s` | **2♠** | Multi-Landy 2♠ (5+ ♠ en 4+ Lage Kleur) | 6–10 HCP | 5+ ♠ · ≤3 ♥ | Ja (`[A]`) | `non-forcing` | — |
| `multi-landy-x-straf` | **D** | Multi-Landy Strafdoublet (X) tegen 1SA (16+ HCP) | 16–37 HCP | — | Nee | `non-forcing` | — |

#### `landy` — Landy (Verdediging tegen 1SA)

- **NBB-herkomst / Kader:** Internationaal / Klassiek Wedstrijdbridge (Landy 2♣ voor beide hoge kleuren tegen 1SA)
- **Categorie:** Competitief & Verdediging
- **Standaard actief in basisprofiel:** Nee (optioneel inschakelbaar)
- **Exclusieve groep:** `verdediging-1sa`
- **Wederzijds conflict met:** `multi-landy`, `dont`, `strafdoublet-1sa`, `cappelletti`
- **Beschrijving:** 2♣ (alert, 8–16 HCP) toont beide hoge kleuren (minstens 5-4 in ♠ en ♥) met 2♦-relais en 2♥/2♠ voorkeur; 2♦/2♥/2♠ zijn natuurlijk (6+ kaart), 2SA toont 5-5 laag en X is straf (16+ HCP).

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `landy-2c` | **2♣** | Landy 2♣ (Beide Hoge Kleuren 5-4+) | 8–16 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `landy-2sa` | **2SA** | Landy Unusual 2SA (Beide Lage Kleuren 5-5+) | 8–15 HCP | 5+ ♣ · 5+ ♦ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `landy-2d` | **2♦** | Landy Natuurlijk 2♦ (6+ ♦) | 8–14 HCP | 6+ ♦ | Nee | `non-forcing` | — |
| `landy-2h` | **2♥** | Landy Natuurlijk 2♥ (6+ ♥) | 8–14 HCP | 6+ ♥ | Nee | `non-forcing` | — |
| `landy-2s` | **2♠** | Landy Natuurlijk 2♠ (6+ ♠) | 8–14 HCP | 6+ ♠ | Nee | `non-forcing` | — |
| `landy-x-straf` | **D** | Landy Strafdoublet (X) tegen 1SA (16+ HCP) | 16–37 HCP | — | Nee | `non-forcing` | — |
| `landy-antw-2sa-invite` | **2SA** | Landy Antwoord: 2SA Manche-invite (11–12 HCP, 3+ ♥/♠) | 11–12 HCP | — | Nee | `inviterend` | — |
| `landy-antw-2d-relais` | **2♦** | Landy Antwoord: 2♦ Relais (vraag langste hoge kleur) | 0–11 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `landy-antw-2h` | **2♥** | Landy Antwoord: 2♥ Voorkeur (3+ ♥, langer dan ♠) | 0–10 HCP | — | Nee | `non-forcing` | — |
| `landy-antw-2s` | **2♠** | Landy Antwoord: 2♠ Voorkeur (3+ ♠, langer dan ♥) | 0–10 HCP | — | Nee | `non-forcing` | — |

#### `cappelletti` — Cappelletti (Verdediging tegen 1SA)

- **NBB-herkomst / Kader:** Internationaal / Amerikaans Wedstrijdbridge (Cappelletti / Hamilton verdediging tegen 1SA)
- **Categorie:** Competitief & Verdediging
- **Standaard actief in basisprofiel:** Nee (optioneel inschakelbaar)
- **Exclusieve groep:** `verdediging-1sa`
- **Wederzijds conflict met:** `multi-landy`, `dont`, `strafdoublet-1sa`, `landy`
- **Beschrijving:** Verdediging tegen 1SA: 2♣ = onbekend 6+ éénkleurenspel (vraagt 2♦-relais); 2♦ = beide hoge kleuren (5-4+); 2♥/2♠ = 5-kaart hoog + 4+ lage kleur; 2SA = 5-5 laag; X = straf (16+ HCP).

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `cappelletti-2d` | **2♦** | Cappelletti 2♦ (Beide Hoge Kleuren 5-4+) | 8–15 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `cappelletti-2c` | **2♣** | Cappelletti 2♣ (Onbekend Eénkleurenspel 6+) | 9–15 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `cappelletti-2sa` | **2SA** | Cappelletti 2SA (Beide Lage Kleuren 5-5+) | 8–14 HCP | 5+ ♣ · 5+ ♦ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `cappelletti-2h` | **2♥** | Cappelletti 2♥ (5+ ♥ en 4+ Lage Kleur) | 8–14 HCP | 5+ ♥ · ≤3 ♠ | Ja (`[A]`) | `non-forcing` | — |
| `cappelletti-2s` | **2♠** | Cappelletti 2♠ (5+ ♠ en 4+ Lage Kleur) | 8–14 HCP | 5+ ♠ · ≤3 ♥ | Ja (`[A]`) | `non-forcing` | — |
| `cappelletti-x-straf` | **D** | Cappelletti Strafdoublet (X) tegen 1SA (16+ HCP) | 16–37 HCP | — | Nee | `non-forcing` | — |
| `cappelletti-antw-2d-relais` | **2♦** | Cappelletti Antwoord: 2♦ Relais na 2♣ (vraag éénkleurenspel) | 0–15 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |

#### `dont` — DONT (Verdediging tegen 1SA)

- **NBB-herkomst / Kader:** Internationaal / Clubbridge (DONT verdediging tegen 1SA)
- **Categorie:** Competitief & Verdediging
- **Standaard actief in basisprofiel:** Nee (optioneel inschakelbaar)
- **Exclusieve groep:** `verdediging-1sa`
- **Wederzijds conflict met:** `multi-landy`, `strafdoublet-1sa`, `landy`, `cappelletti`
- **Beschrijving:** Disturb Opponents Notrump: Doublet (6+ één kleur), 2♣/2♦ (klaveren/ruiten + hogere kleur), 2♥ (5-4+ hoog) en 2♠ (6+ ♠)

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `dont-2h` | **2♥** | DONT 2♥ (5-4+ Harten en Schoppen) | 8–15 HCP | — | Ja (`[A]`) | `non-forcing` | — |
| `dont-2d` | **2♦** | DONT 2♦ (Ruiten + hogere kleur) | 8–15 HCP | 5+ ♦ | Ja (`[A]`) | `non-forcing` | — |
| `dont-2c` | **2♣** | DONT 2♣ (Klaveren + hogere kleur) | 8–15 HCP | 5+ ♣ | Ja (`[A]`) | `non-forcing` | — |
| `dont-2s` | **2♠** | DONT 2♠ (1-kleurenspel Schoppen) | 8–15 HCP | 6+ ♠ · ≤3 ♥ · ≤3 ♦ · ≤3 ♣ | Ja (`[A]`) | `non-forcing` | — |
| `dont-doublet` | **D** | DONT Doublet (onbekend 1-kleurenspel) | 8–15 HCP | ≤3 ♠ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `dont-resp-2c-pas` | **Pas** | DONT Antwoord: Pas op 2♣ | — | 3+ ♣ | Nee | `non-forcing` | — |
| `dont-resp-2c-relais-2d` | **2♦** | DONT Antwoord: 2♦ relais na 2♣ | — | ≤2 ♣ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `dont-resp-2d-pas` | **Pas** | DONT Antwoord: Pas op 2♦ | — | 3+ ♦ | Nee | `non-forcing` | — |
| `dont-resp-2d-relais-2h` | **2♥** | DONT Antwoord: 2♥ relais na 2♦ | — | ≤2 ♦ | Ja (`[A]`) | `non-forcing` | — |
| `dont-resp-2h-pref-2s` | **2♠** | DONT Antwoord: 2♠ voorkeur na 2♥ | — | — | Nee | `non-forcing` | — |
| `dont-resp-2h-pas` | **Pas** | DONT Antwoord: Pas op 2♥ | — | — | Nee | `non-forcing` | — |
| `dont-resp-2s-pas` | **Pas** | DONT Antwoord: Pas op 2♠ | — | — | Nee | `non-forcing` | — |
| `dont-resp-x-relais-2c` | **2♣** | DONT Antwoord: 2♣ verplicht relais na Doublet | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `dont-rebid-2c-2s` | **2♠** | DONT Herbieding: 2♠ na 2♣ - 2♦ | — | 4+ ♠ | Nee | `non-forcing` | — |
| `dont-rebid-2c-2h` | **2♥** | DONT Herbieding: 2♥ na 2♣ - 2♦ | — | 4+ ♥ | Nee | `non-forcing` | — |
| `dont-rebid-2c-3d` | **3♦** | DONT Herbieding: 3♦ na 2♣ - 2♦ | — | 4+ ♦ | Nee | `non-forcing` | — |

#### `strafdoublet-1sa` — Strafdoublet tegen 1SA (Natuurlijk)

- **NBB-herkomst / Kader:** NBB Biedermeijer Groen (Klassiek Strafdoublet 16+ HCP tegen 1SA)
- **Categorie:** Competitief & Verdediging
- **Standaard actief in basisprofiel:** Nee (optioneel inschakelbaar)
- **Exclusieve groep:** `verdediging-1sa`
- **Wederzijds conflict met:** `multi-landy`, `dont`, `landy`, `cappelletti`
- **Beschrijving:** Doublet (15+ HCP) voor straf tegen 1SA naast natuurlijke 2-niveau kleurvolgbiedingen

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `strafdoublet-1sa-x` | **D** | Strafdoublet (X) tegen 1SA (16+ HCP) | 16–37 HCP | — | Nee | `non-forcing` | — |
| `strafdoublet-1sa-2s` | **2♠** | Natuurlijk 2♠ volgbod na 1SA (6+ ♠ of 5-5) | 10–15 HCP | — | Nee | `non-forcing` | — |
| `strafdoublet-1sa-2h` | **2♥** | Natuurlijk 2♥ volgbod na 1SA (6+ ♥ of 5-5) | 10–15 HCP | — | Nee | `non-forcing` | — |
| `strafdoublet-1sa-2d` | **2♦** | Natuurlijk 2♦ volgbod na 1SA (6+ ♦ of 5-5) | 10–15 HCP | — | Nee | `non-forcing` | — |
| `strafdoublet-1sa-2c` | **2♣** | Natuurlijk 2♣ volgbod na 1SA (6+ ♣ of 5-5) | 10–15 HCP | — | Nee | `non-forcing` | — |
| `strafdoublet-1sa-antw-pas` | **Pas** | Strafpas na Strafdoublet op 1SA | 6–37 HCP | — | Nee | `non-forcing` | — |
| `strafdoublet-1sa-antw-2s` | **2♠** | Vluchtbod 2♠ na Strafdoublet op 1SA | 0–5 HCP | 5+ ♠ | Nee | `non-forcing` | — |
| `strafdoublet-1sa-antw-2h` | **2♥** | Vluchtbod 2♥ na Strafdoublet op 1SA | 0–5 HCP | 5+ ♥ | Nee | `non-forcing` | — |
| `strafdoublet-1sa-antw-2d` | **2♦** | Vluchtbod 2♦ na Strafdoublet op 1SA | 0–5 HCP | 5+ ♦ | Nee | `non-forcing` | — |
| `strafdoublet-1sa-antw-2c` | **2♣** | Vluchtbod 2♣ na Strafdoublet op 1SA | 0–5 HCP | 5+ ♣ | Nee | `non-forcing` | — |

#### `verdediging-multi-muiderberg` — Verdediging tegen Multi & Muiderberg

- **NBB-herkomst / Kader:** NBB Biedermeijer Rood 3 (Officiële NBB-verdediging tegen Multi 2♦ & Muiderberg 2♥/2♠)
- **Categorie:** Competitief & Verdediging
- **Standaard actief in basisprofiel:** Nee (optioneel inschakelbaar)
- **Exclusieve groep:** Geen (vrij combineerbaar)
- **Wederzijds conflict met:** Geen
- **Beschrijving:** Officiële NBB-verdediging (Biedermeijer Rood 3) tegen Multi 2♦ (dubbelzinnig doublet 13–15 bal of 19+, 2SA MF relay, 2♥/2♠ goede 5+ kaart, 3-niveau invites, 4e hand & uitpasdoublet) en Muiderberg 2♥/2♠ (informatiedoublet, 2SA/3SA met stop, 3-niveau volgbod en MF cue-bod)

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `vmm-multi-direct-3sa` | **3SA** | 3SA over Multi 2♦ (Dichte lage kleur + stops) | 13–21 HCP | — | Nee | `sign-off` | — |
| `vmm-multi-direct-2sa` | **2SA** | 2SA over Multi 2♦ (16–18 HCP gebalanceerd) | 16–18 HCP | — | Nee | `non-forcing` | — |
| `vmm-multi-direct-3h` | **3♥** | 3♥ over Multi 2♦ (6+ ♥, 15–18 HCP invite manche) | 15–18 HCP | 6+ ♥ | Nee | `inviterend` | — |
| `vmm-multi-direct-3s` | **3♠** | 3♠ over Multi 2♦ (6+ ♠, 15–18 HCP invite manche) | 15–18 HCP | 6+ ♠ | Nee | `inviterend` | — |
| `vmm-multi-direct-3c` | **3♣** | 3♣ over Multi 2♦ (6+ ♣, 15–18 HCP invite 3SA) | 15–18 HCP | 6+ ♣ | Nee | `inviterend` | — |
| `vmm-multi-direct-3d` | **3♦** | 3♦ over Multi 2♦ (6+ ♦, 15–18 HCP invite 3SA) | 15–18 HCP | 6+ ♦ | Nee | `inviterend` | — |
| `vmm-multi-direct-2h` | **2♥** | 2♥ over Multi 2♦ (Goede 5+ ♥, 12–15 HCP) | 12–15 HCP | 5+ ♥ | Nee | `non-forcing` | — |
| `vmm-multi-direct-2s` | **2♠** | 2♠ over Multi 2♦ (Goede 5+ ♠, 12–15 HCP) | 12–15 HCP | 5+ ♠ | Nee | `non-forcing` | — |
| `vmm-multi-direct-x` | **D** | Doublet op Multi 2♦ (13–15 gebalanceerd of 19+ sterk) | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `vmm-multi-antw-x-2sa-relay` | **2SA** | 2SA Relay op Doublet tegen Multi 2♦ (12+ HCP MF) | 12–37 HCP | — | Ja (`[A]`) | `manche-forcing` | — |
| `vmm-multi-antw-x-3h-inv` | **3♥** | 3♥ Inviterend op Doublet tegen Multi 2♦ (9–11 HCP, 4+ ♥) | 9–11 HCP | 4+ ♥ | Nee | `inviterend` | — |
| `vmm-multi-antw-x-3s-inv` | **3♠** | 3♠ Inviterend op Doublet tegen Multi 2♦ (9–11 HCP, 4+ ♠) | 9–11 HCP | 4+ ♠ | Nee | `inviterend` | — |
| `vmm-multi-antw-x-2h` | **2♥** | 2♥ Natuurlijk op Doublet tegen Multi 2♦ (0–8 HCP, 4+ ♥) | 0–8 HCP | 4+ ♥ | Nee | `non-forcing` | — |
| `vmm-multi-antw-x-2s` | **2♠** | 2♠ Natuurlijk op Doublet tegen Multi 2♦ (0–8 HCP, 4+ ♠) | 0–8 HCP | 4+ ♠ | Nee | `non-forcing` | — |
| `vmm-multi-antw-x-3c` | **3♣** | 3♣ Natuurlijk op Doublet tegen Multi 2♦ (0–11 HCP, 4+ ♣) | 0–11 HCP | 4+ ♣ · ≤3 ♥ · ≤3 ♠ | Nee | `non-forcing` | — |
| `vmm-multi-antw-x-3d` | **3♦** | 3♦ Natuurlijk op Doublet tegen Multi 2♦ (0–11 HCP, 4+ ♦) | 0–11 HCP | 4+ ♦ · ≤3 ♣ · ≤3 ♥ · ≤3 ♠ | Nee | `non-forcing` | — |
| `vmm-multi-x-2sa-rebid-3c` | **3♣** | 3♣ op 2SA-relay (4+ ♣ van onderaf) | — | 4+ ♣ | Nee | `manche-forcing` | — |
| `vmm-multi-x-2sa-rebid-3d` | **3♦** | 3♦ op 2SA-relay (4+ ♦ van onderaf, geen 4♣) | — | 4+ ♦ · ≤3 ♣ | Nee | `manche-forcing` | — |
| `vmm-multi-x-2sa-rebid-3h` | **3♥** | 3♥ op 2SA-relay (4+ ♥ van onderaf, geen 4♣/4♦) | — | 4+ ♥ · ≤3 ♣ · ≤3 ♦ | Nee | `manche-forcing` | — |
| `vmm-multi-x-2sa-rebid-3s` | **3♠** | 3♠ op 2SA-relay (4+ ♠ van onderaf, geen 4♣/4♦/4♥) | — | 4+ ♠ · ≤3 ♣ · ≤3 ♦ · ≤3 ♥ | Nee | `manche-forcing` | — |
| `vmm-multi-rebid-x-pas-13-15` | **Pas** | Pas van Doubleerder (Variant a: 13–15 HCP gebalanceerd) | 13–15 HCP | — | Nee | `sign-off` | — |
| `vmm-multi-rebid-x-19plus-steun-h` | **4♥** | 4♥ Herbieding Doubleerder (Variant b: 19+ HCP met ♥-fit) | 19–37 HCP | 4+ ♥ | Nee | `sign-off` | — |
| `vmm-multi-rebid-x-19plus-steun-s` | **4♠** | 4♠ Herbieding Doubleerder (Variant b: 19+ HCP met ♠-fit) | 19–37 HCP | 4+ ♠ | Nee | `sign-off` | — |
| `vmm-multi-rebid-x-19plus-eigen-3h` | **3♥** | 3♥ Herbieding Doubleerder (Variant b: 19+ HCP met 5+ ♥) | 19–37 HCP | 5+ ♥ | Nee | `forcing-1-ronde` | — |
| `vmm-multi-rebid-x-19plus-eigen-3s` | **3♠** | 3♠ Herbieding Doubleerder (Variant b: 19+ HCP met 5+ ♠) | 19–37 HCP | 5+ ♠ | Nee | `forcing-1-ronde` | — |
| `vmm-multi-rebid-x-19plus-eigen-3c` | **3♣** | 3♣ Herbieding Doubleerder (Variant b: 19+ HCP met 5+ ♣) | 19–37 HCP | 5+ ♣ | Nee | `forcing-1-ronde` | — |
| `vmm-multi-rebid-x-19plus-eigen-3d` | **3♦** | 3♦ Herbieding Doubleerder (Variant b: 19+ HCP met 5+ ♦) | 19–37 HCP | 5+ ♦ | Nee | `forcing-1-ronde` | — |
| `vmm-multi-rebid-x-19plus-2sa` | **2SA** | 2SA Herbieding Doubleerder (Variant b: 19–21 HCP gebalanceerd) | 19–21 HCP | — | Nee | `inviterend` | — |
| `vmm-multi-rebid-x-19plus-3sa` | **3SA** | 3SA Herbieding Doubleerder (Variant b: 22+ HCP gebalanceerd) | 22–37 HCP | — | Nee | `sign-off` | — |
| `vmm-multi-4e-hand-x-na-2h` | **D** | Informatiedoublet in 4e hand na 2♦ – pas – 2♥ (korte ♥) | 12–18 HCP | ≤2 ♥ · 3+ ♠ | Nee | `non-forcing` | — |
| `vmm-multi-4e-hand-x-na-2s` | **D** | Informatiedoublet in 4e hand na 2♦ – pas – 2♠ (korte ♠) | 12–18 HCP | ≤2 ♠ · 3+ ♥ | Nee | `non-forcing` | — |
| `vmm-multi-uitpas-x-na-2h` | **D** | Heropeningsdoublet in uitpaspositie na 2♦ – pas – 2♥ – pas – pas | 10–15 HCP | ≤2 ♥ · 3+ ♠ | Nee | `non-forcing` | — |
| `vmm-multi-uitpas-x-na-2s` | **D** | Heropeningsdoublet in uitpaspositie na 2♦ – pas – 2♠ – pas – pas | 10–15 HCP | ≤2 ♠ · 3+ ♥ | Nee | `non-forcing` | — |
| `vmm-multi-uitpas-strafpas-2h` | **Pas** | Strafpas op Heropeningsdoublet na 2♦ – pas – 2♥ | 8–37 HCP | 4+ ♥ | Nee | `sign-off` | — |
| `vmm-multi-uitpas-strafpas-2s` | **Pas** | Strafpas op Heropeningsdoublet na 2♦ – pas – 2♠ | 8–37 HCP | 4+ ♠ | Nee | `sign-off` | — |
| `vmm-multi-uitpas-antw-2s-na-2h` | **2♠** | 2♠ op 4e-hand/Uitpas-Doublet na 2♦ – pas – 2♥ | 0–10 HCP | 4+ ♠ | Nee | `non-forcing` | — |
| `vmm-multi-uitpas-antw-2h-na-2s` | **3♥** | 3♥ op 4e-hand/Uitpas-Doublet na 2♦ – pas – 2♠ | 0–10 HCP | 4+ ♥ | Nee | `non-forcing` | — |
| `vmm-multi-uitpas-antw-3c` | **3♣** | 3♣ op 4e-hand/Uitpas-Doublet na Multi 2♦ | 0–10 HCP | 4+ ♣ | Nee | `non-forcing` | — |
| `vmm-multi-uitpas-antw-3d` | **3♦** | 3♦ op 4e-hand/Uitpas-Doublet na Multi 2♦ | 0–10 HCP | 4+ ♦ · ≤3 ♣ | Nee | `non-forcing` | — |
| `vmm-muid-3sa-na-2h` | **3SA** | 3SA over Muiderberg 2♥ (Lange dichte kleur + ♥-stop) | 13–21 HCP | — | Nee | `sign-off` | — |
| `vmm-muid-3sa-na-2s` | **3SA** | 3SA over Muiderberg 2♠ (Lange dichte kleur + ♠-stop) | 13–21 HCP | — | Nee | `sign-off` | — |
| `vmm-muid-2sa-na-2h` | **2SA** | 2SA over Muiderberg 2♥ (16–18 HCP gebalanceerd met ♥-stop) | 16–18 HCP | — | Nee | `non-forcing` | — |
| `vmm-muid-2sa-na-2s` | **2SA** | 2SA over Muiderberg 2♠ (16–18 HCP gebalanceerd met ♠-stop) | 16–18 HCP | — | Nee | `non-forcing` | — |
| `vmm-muid-cue-3h-na-2h` | **3♥** | Cue-bod 3♥ over Muiderberg 2♥ (17+ HCP MF, geen 4♠) | 17–37 HCP | ≤3 ♠ | Ja (`[A]`) | `manche-forcing` | — |
| `vmm-muid-cue-3s-na-2s` | **3♠** | Cue-bod 3♠ over Muiderberg 2♠ (17+ HCP MF, geen 4♥) | 17–37 HCP | ≤3 ♥ | Ja (`[A]`) | `manche-forcing` | — |
| `vmm-muid-antw-cue-3sa-na-3h` | **3SA** | 3SA op Cue-bod 3♥ (Met ♥-stop) | — | — | Nee | `sign-off` | — |
| `vmm-muid-antw-cue-3sa-na-3s` | **3SA** | 3SA op Cue-bod 3♠ (Met ♠-stop) | — | — | Nee | `sign-off` | — |
| `vmm-muid-antw-cue-4c` | **4♣** | 4♣ op Cue-bod 3♥/3♠ (Geen stop, 4+ ♣) | — | 4+ ♣ | Nee | `manche-forcing` | — |
| `vmm-muid-antw-cue-4d` | **4♦** | 4♦ op Cue-bod 3♥/3♠ (Geen stop, 4+ ♦) | — | 4+ ♦ | Nee | `manche-forcing` | — |
| `vmm-muid-volgbod-3s-na-2h` | **3♠** | 3♠ Volgbod over Muiderberg 2♥ (Goede 6+ ♠, 12–16 HCP NF) | 12–16 HCP | 6+ ♠ | Nee | `non-forcing` | — |
| `vmm-muid-volgbod-3h-na-2s` | **3♥** | 3♥ Volgbod over Muiderberg 2♠ (Goede 6+ ♥, 12–16 HCP NF) | 12–16 HCP | 6+ ♥ | Nee | `non-forcing` | — |
| `vmm-muid-volgbod-3c` | **3♣** | 3♣ Volgbod over Muiderberg 2♥/2♠ (Goede 6+ ♣, 12–16 HCP NF) | 12–16 HCP | 6+ ♣ | Nee | `non-forcing` | — |
| `vmm-muid-volgbod-3d` | **3♦** | 3♦ Volgbod over Muiderberg 2♥/2♠ (Goede 6+ ♦, 12–16 HCP NF) | 12–16 HCP | 6+ ♦ | Nee | `non-forcing` | — |
| `vmm-muid-direct-x-2h` | **D** | Informatiedoublet op Muiderberg 2♥ (Direct, 13–15 HCP) | 13–15 HCP | ≤2 ♥ · 3+ ♠ | Nee | `non-forcing` | — |
| `vmm-muid-direct-x-2s` | **D** | Informatiedoublet op Muiderberg 2♠ (Direct, 13–15 HCP) | 13–15 HCP | ≤2 ♠ · 3+ ♥ | Nee | `non-forcing` | — |
| `vmm-muid-4e-hand-x-2h` | **D** | Informatiedoublet op Muiderberg 2♥ (4e hand, 10–15 HCP) | 10–15 HCP | ≤2 ♥ · 3+ ♠ | Nee | `non-forcing` | — |
| `vmm-muid-4e-hand-x-2s` | **D** | Informatiedoublet op Muiderberg 2♠ (4e hand, 10–15 HCP) | 10–15 HCP | ≤2 ♠ · 3+ ♥ | Nee | `non-forcing` | — |
| `vmm-muid-antw-x-4s-na-2h` | **4♠** | 4♠ op Doublet tegen Muiderberg 2♥ (11+ HCP, 4+ ♠) | 11–37 HCP | 4+ ♠ | Nee | `sign-off` | — |
| `vmm-muid-antw-x-3s-inv-na-2h` | **3♠** | 3♠ Inviterend op Doublet tegen Muiderberg 2♥ (9–10 HCP, 4+ ♠) | 9–10 HCP | 4+ ♠ | Nee | `inviterend` | — |
| `vmm-muid-antw-x-2s-na-2h` | **2♠** | 2♠ op Doublet tegen Muiderberg 2♥ (0–8 HCP, 4+ ♠) | 0–8 HCP | 4+ ♠ | Nee | `non-forcing` | — |
| `vmm-muid-antw-x-4h-na-2s` | **4♥** | 4♥ op Doublet tegen Muiderberg 2♠ (11+ HCP, 4+ ♥) | 11–37 HCP | 4+ ♥ | Nee | `sign-off` | — |
| `vmm-muid-antw-x-3h-na-2s` | **3♥** | 3♥ op Doublet tegen Muiderberg 2♠ (0–10 HCP, 4+ ♥) | 0–10 HCP | 4+ ♥ | Nee | `non-forcing` | — |
| `vmm-muid-antw-x-3c` | **3♣** | 3♣ op Doublet tegen Muiderberg 2♥/2♠ (0–10 HCP, 4+ ♣) | 0–10 HCP | 4+ ♣ | Nee | `non-forcing` | — |
| `vmm-muid-antw-x-3d` | **3♦** | 3♦ op Doublet tegen Muiderberg 2♥/2♠ (0–10 HCP, 4+ ♦) | 0–10 HCP | 4+ ♦ · ≤3 ♣ | Nee | `non-forcing` | — |
| `vmm-2sa-antw-3c-niemeijer` | **3♣** | 3♣ Niemeijer/Stayman na 2SA-volgbod op Multi/Muiderberg | 8–37 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `vmm-2sa-antw-3sa` | **3SA** | 3SA op 2SA-volgbod tegen Multi/Muiderberg (8–14 HCP) | 8–14 HCP | ≤3 ♥ · ≤3 ♠ | Nee | `sign-off` | — |
| `vmm-2sa-rebid-3h` | **3♥** | 3♥ op 3♣ Niemeijer/Stayman na 2SA-volgbod (4+ ♥) | — | 4+ ♥ | Nee | `forcing-1-ronde` | — |
| `vmm-2sa-rebid-3s` | **3♠** | 3♠ op 3♣ Niemeijer/Stayman na 2SA-volgbod (4+ ♠, geen 4♥) | — | 4+ ♠ · ≤3 ♥ | Nee | `forcing-1-ronde` | — |
| `vmm-2sa-rebid-3d` | **3♦** | 3♦ op 3♣ Niemeijer/Stayman na 2SA-volgbod (Geen 4-kaart hoog) | — | ≤3 ♥ · ≤3 ♠ | Ja (`[A]`) | `forcing-1-ronde` | — |

#### `truscott-jordan-2sa` — Truscott (Jordan 2SA) na Doublet op 1♥ / 1♠

- **NBB-herkomst / Kader:** NBB Biedermeijer Blauw / Wedstrijdbridge (Truscott / Jordan 2SA na doublet op 1♥/1♠: 2SA = 10+ HCP met 4+ steun, XX = 10+ HCP zonder steun, 2M constructief, 3M preëmptief)
- **Categorie:** Competitief & Verdediging
- **Standaard actief in basisprofiel:** Nee (optioneel inschakelbaar)
- **Exclusieve groep:** Geen (vrij combineerbaar)
- **Wederzijds conflict met:** Geen
- **Beschrijving:** Na 1♥/1♠ – (X): 2SA (alert) = inviterend of sterker (10+ HCP) met 4+ troefsteun; XX = 10+ HCP zonder steun; 2♥/2♠ = constructief (6–9 HCP); 3♥/3♠ = preëmptief (< 6 HCP). Vervolg openaar: 3♥/3♠ = min, 3♣/3♦/3♥ = trialbid, 4♥/4♠ = manche.

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `TRUSCOTT_2NT_OVER_1H` | **2SA** | Truscott 2SA na 1♥ – (X) | 10–37 HCP | 4+ ♥ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `TRUSCOTT_2NT_OVER_1S` | **2SA** | Truscott 2SA na 1♠ – (X) | 10–37 HCP | 4+ ♠ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `TRUSCOTT_REDOUBLE_OVER_1H` | **RD** | Redoublet (XX) na 1♥ – (X) | 10–37 HCP | ≤3 ♥ | Nee | `non-forcing` | — |
| `TRUSCOTT_REDOUBLE_OVER_1S` | **RD** | Redoublet (XX) na 1♠ – (X) | 10–37 HCP | ≤3 ♠ | Nee | `non-forcing` | — |
| `TRUSCOTT_3H_PREEMPT_OVER_1H` | **3♥** | Preëmptieve 3♥ na 1♥ – (X) | 0–5 HCP | 4+ ♥ | Nee | `non-forcing` | — |
| `TRUSCOTT_3S_PREEMPT_OVER_1S` | **3♠** | Preëmptieve 3♠ na 1♠ – (X) | 0–5 HCP | 4+ ♠ | Nee | `non-forcing` | — |
| `TRUSCOTT_2H_RAISE_OVER_1H` | **2♥** | Constructieve 2♥ na 1♥ – (X) | 6–9 HCP | 3+ ♥ | Nee | `non-forcing` | — |
| `TRUSCOTT_2S_RAISE_OVER_1S` | **2♠** | Constructieve 2♠ na 1♠ – (X) | 6–9 HCP | 3+ ♠ | Nee | `non-forcing` | — |
| `TRUSCOTT_OPENER_TRIAL_3C` | **3♣** | Openaar 3♣ Trialbid na Truscott 2SA | 15–17 HCP | 4+ ♣ | Ja (`[A]`) | `inviterend` | — |
| `TRUSCOTT_OPENER_TRIAL_3D` | **3♦** | Openaar 3♦ Trialbid na Truscott 2SA | 15–17 HCP | 4+ ♦ | Ja (`[A]`) | `inviterend` | — |
| `TRUSCOTT_OPENER_TRIAL_3H` | **3♥** | Openaar 3♥ Trialbid na 1♠ – (X) – 2SA | 15–17 HCP | 4+ ♥ | Ja (`[A]`) | `inviterend` | — |
| `TRUSCOTT_OPENER_4H_MAX_REBID` | **4♥** | Openaar 4♥ Manche na Truscott 2SA | 15–37 HCP | — | Nee | `non-forcing` | — |
| `TRUSCOTT_OPENER_4S_MAX_REBID` | **4♠** | Openaar 4♠ Manche na Truscott 2SA | 15–37 HCP | — | Nee | `non-forcing` | — |
| `TRUSCOTT_OPENER_3H_MIN_REBID` | **3♥** | Openaar 3♥ Sign-off na Truscott 2SA (minimum) | 8–14 HCP | — | Nee | `non-forcing` | — |
| `TRUSCOTT_OPENER_3S_MIN_REBID` | **3♠** | Openaar 3♠ Sign-off na Truscott 2SA (minimum) | 8–14 HCP | — | Nee | `non-forcing` | — |
| `TRUSCOTT_OPENER_4S_OVER_PREEMPT_3S` | **4♠** | Openaar 4♠ na Preëmptieve Truscott 1♠ – (X) – 3♠ | — | — | Nee | `non-forcing` | — |
| `TRUSCOTT_OPENER_PAS_OVER_PREEMPT_3S` | **Pas** | Openaar Pas op Preëmptieve Truscott 1♠ – (X) – 3♠ | 8–17 HCP | — | Nee | `non-forcing` | — |
| `TRUSCOTT_OPENER_4H_OVER_PREEMPT_3H` | **4♥** | Openaar 4♥ na Preëmptieve Truscott 1♥ – (X) – 3♥ | — | — | Nee | `non-forcing` | — |
| `TRUSCOTT_OPENER_PAS_OVER_PREEMPT_3H` | **Pas** | Openaar Pas op Preëmptieve Truscott 1♥ – (X) – 3♥ | 8–17 HCP | — | Nee | `non-forcing` | — |

### Categorie 4: Slem

*RKCB 1430 / 3041, Klassiek Blackwood, Avarelli 3041 / 1430, Gerber 4♣, Kwantitatieve 4SA, Gemengde Cuebids en Lightner Doublet*

#### `rkcb` — RKCB 4SA (Roman Key Card Blackwood)

- **NBB-herkomst / Kader:** NBB Biedermeijer Blauw & Rood (Roman Keycard Blackwood 4SA — 1430 / 3041 + 5♦ Troefvrouw)
- **Categorie:** Slem
- **Standaard actief in basisprofiel:** Ja
- **Exclusieve groep:** `azen-vragen`
- **Wederzijds conflict met:** `klassiek-blackwood`, `avarelli`
- **Beschrijving:** 4SA keycard-vraag (4 Azen + troef-Heer) met keuze uit 1430 of 3041, Queen Ask en 5SA Heren-vraag
- **Instelbare sub-opties:**
  - `variant` (*Antwoordschema*): keuzes `[1430, 3041]`, standaard = `"1430"`

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `rebid-responder-slem-na-1s-2h-3h` | **4SA** | Antwoorder 4SA RKCB slempoging na 1♠ – 2♥ – 3♥ of 1♥ – 1♠/2m – 3♥ (14+ HCP, ♥-fit) | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rkcb-4sa-vraag` | **4SA** | 4SA RKCB (Roman Key Card Blackwood) | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rkcb-4sa-vraag-vervolg` | **4SA** | 4SA RKCB (na sleminvite of controlebod) | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rkcb-1430-5c` | **5♣** | RKCB 1430 Antwoord: 5♣ (1 of 4 keycards) | — | — | Ja (`[A]`) | `forcing-1-ronde` | `variant=1430` |
| `rkcb-1430-5d` | **5♦** | RKCB 1430 Antwoord: 5♦ (0 of 3 keycards) | — | — | Ja (`[A]`) | `forcing-1-ronde` | `variant=1430` |
| `rkcb-3041-5c` | **5♣** | RKCB 3041 Antwoord: 5♣ (0 of 3 keycards) | — | — | Ja (`[A]`) | `forcing-1-ronde` | `variant=3041` |
| `rkcb-3041-5d` | **5♦** | RKCB 3041 Antwoord: 5♦ (1 of 4 keycards) | — | — | Ja (`[A]`) | `forcing-1-ronde` | `variant=3041` |
| `rkcb-5h-zonder-vrouw` | **5♥** | RKCB Antwoord: 5♥ (2/5 keycards zonder troef-Vrouw) | — | — | Ja (`[A]`) | `non-forcing` | — |
| `rkcb-5s-met-vrouw` | **5♠** | RKCB Antwoord: 5♠ (2/5 keycards mét troef-Vrouw) | — | — | Ja (`[A]`) | `non-forcing` | — |
| `rkcb-queen-ask-5d-na-5c` | **5♦** | RKCB Queen Ask: 5♦ (vraagt troef-Vrouw na 5♣) | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rkcb-queen-ask-5h-na-5c-ruiten` | **5♥** | RKCB Queen Ask: 5♥ (vraagt ♦V na 5♣) | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rkcb-queen-ask-5h-na-5d` | **5♥** | RKCB Queen Ask: 5♥ (vraagt troef-Vrouw na 5♦) | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rkcb-queen-ask-5s-na-5d-harten` | **5♠** | RKCB Queen Ask: 5♠ (vraagt ♥V na 5♦) | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rkcb-queen-resp-harten-zonder-5d` | **5♥** | RKCB Queen Ask Antwoord: 5♥ (geen ♥V) | — | — | Nee | `non-forcing` | — |
| `rkcb-queen-resp-harten-met-5d-5s` | **5♠** | RKCB Queen Ask Antwoord: 5♠ (wel ♥V + ♠H) | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rkcb-queen-resp-harten-met-5d-6c` | **6♣** | RKCB Queen Ask Antwoord: 6♣ (wel ♥V + ♣H) | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rkcb-queen-resp-harten-met-5d-6d` | **6♦** | RKCB Queen Ask Antwoord: 6♦ (wel ♥V + ♦H) | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rkcb-queen-resp-harten-met-5d` | **5SA** | RKCB Queen Ask Antwoord: 5SA (wel ♥V, geen buitenheer) | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rkcb-queen-resp-harten-zonder-5s` | **6♥** | RKCB Queen Ask Antwoord: 6♥ (geen ♥V) | — | — | Nee | `non-forcing` | — |
| `rkcb-queen-resp-harten-met-5s-6c` | **6♣** | RKCB Queen Ask Antwoord: 6♣ (wel ♥V + ♣H) | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rkcb-queen-resp-harten-met-5s-6d` | **6♦** | RKCB Queen Ask Antwoord: 6♦ (wel ♥V + ♦H) | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rkcb-queen-resp-harten-met-5s` | **5SA** | RKCB Queen Ask Antwoord: 5SA (wel ♥V, geen buitenheer) | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rkcb-queen-resp-schoppen-zonder` | **5♠** | RKCB Queen Ask Antwoord: 5♠ (geen ♠V) | — | — | Nee | `non-forcing` | — |
| `rkcb-queen-resp-schoppen-met-5h` | **5♥** | RKCB Queen Ask Antwoord: 5♥ (wel ♠V + ♥H) | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rkcb-queen-resp-schoppen-met-6c` | **6♣** | RKCB Queen Ask Antwoord: 6♣ (wel ♠V + ♣H) | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rkcb-queen-resp-schoppen-met-6d` | **6♦** | RKCB Queen Ask Antwoord: 6♦ (wel ♠V + ♦H) | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rkcb-queen-resp-schoppen-met-6h` | **6♥** | RKCB Queen Ask Antwoord: 6♥ (wel ♠V + ♥H) | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rkcb-queen-resp-schoppen-met` | **5SA** | RKCB Queen Ask Antwoord: 5SA (wel ♠V, geen buitenheer) | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rkcb-queen-resp-klaveren-zonder` | **6♣** | RKCB Queen Ask Antwoord: 6♣ (geen ♣V) | — | — | Nee | `non-forcing` | — |
| `rkcb-6sa-zonder-troefvrouw-na-1sa` | **6SA** | RKCB 6SA na 1SA (alle 5 keycards zonder lage troef-Vrouw) | 14–37 HCP | — | Nee | `non-forcing` | — |
| `rkcb-4sa-na-2o1-3s-slem` | **4SA** | Opener 4SA RKCB na 2-over-1 Slempoging 3♠ | 15–37 HCP | — | Ja (`[A]`) | `manche-forcing` | — |
| `rkcb-4sa-na-2o1-3h-slem` | **4SA** | Opener 4SA RKCB na 2-over-1 Slempoging 3♥ | 15–37 HCP | — | Ja (`[A]`) | `manche-forcing` | — |
| `rkcb-queen-resp-klaveren-met-5h` | **5♥** | RKCB Queen Ask Antwoord: 5♥ (wel ♣V + ♥H) | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rkcb-queen-resp-klaveren-met-5s` | **5♠** | RKCB Queen Ask Antwoord: 5♠ (wel ♣V + ♠H) | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rkcb-queen-resp-klaveren-met` | **5SA** | RKCB Queen Ask Antwoord: 5SA (wel ♣V, geen toonbare buitenheer) | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rkcb-queen-resp-ruiten-zonder` | **6♦** | RKCB Queen Ask Antwoord: 6♦ (geen ♦V) | — | — | Nee | `non-forcing` | — |
| `rkcb-queen-resp-ruiten-met-5s` | **5♠** | RKCB Queen Ask Antwoord: 5♠ (wel ♦V + ♠H) | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rkcb-queen-resp-ruiten-met-6c` | **6♣** | RKCB Queen Ask Antwoord: 6♣ (wel ♦V + ♣H) | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rkcb-queen-resp-ruiten-met` | **5SA** | RKCB Queen Ask Antwoord: 5SA (wel ♦V, geen toonbare buitenheer) | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rkcb-5sa-heren-vraag` | **5SA** | RKCB 5SA Herenvraag (alle 5 keycards + troef-Vrouw) | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rkcb-6c-heren` | **6♣** | RKCB 5SA Antwoord: 6♣ (0 buitentroef-Heren) | — | — | Ja (`[A]`) | `non-forcing` | — |
| `rkcb-6d-heren` | **6♦** | RKCB 5SA Antwoord: 6♦ (1 buitentroef-Heer) | — | — | Ja (`[A]`) | `non-forcing` | — |
| `rkcb-6h-heren` | **6♥** | RKCB 5SA Antwoord: 6♥ (2 buitentroef-Heren) | — | — | Ja (`[A]`) | `non-forcing` | — |
| `rkcb-6s-heren` | **6♠** | RKCB 5SA Antwoord: 6♠ (3 buitentroef-Heren) | — | — | Ja (`[A]`) | `non-forcing` | — |
| `rkcb-5sa-herenvraag-jacoby-1sa` | **5SA** | RKCB 5SA Herenvraag na Jacoby 1SA – 2♦ – 2♥ – 4SA – 5♦ | 18–37 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rkcb-5sa-herenvraag-ruiten-groot` | **5SA** | RKCB 5SA Herenvraag voor 7♦ (alle keycards + ♦V) | 17–37 HCP | 6+ ♦ · ≤1 ♣ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rkcb-7sa-na-jacoby-5sa-6c` | **7SA** | RKCB Groot Slem 7SA na 5SA Herenvraag (♥V + alle koningen) | 18–37 HCP | — | Nee | `non-forcing` | — |
| `rkcb-7d-na-5c-groot` | **7♦** | RKCB Groot Slem 7♦ na 5♣ (5 keycards + ♦V) | 24–37 HCP | — | Nee | `non-forcing` | `variant=1430` |
| `rkcb-7d-na-5sa-heren` | **7♦** | RKCB Groot Slem 7♦ na 5SA Herenvraag | 17–37 HCP | 6+ ♦ · ≤1 ♣ | Nee | `non-forcing` | — |
| `rkcb-5sa-herenvraag-alle-keycards` | **5SA** | RKCB 5SA Herenvraag (alle 5 keycards + troef-Vrouw) | 16–37 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rkcb-6h-geen-buitenheer-na-5sa` | **6♥** | RKCB 5SA Afronding 6♥ (geen toonbare buitenheer) | — | — | Nee | `non-forcing` | — |
| `rkcb-6s-geen-buitenheer-na-5sa` | **6♠** | RKCB 5SA Afronding 6♠ (geen toonbare buitenheer) | — | — | Nee | `non-forcing` | — |
| `rkcb-6h-derde-ronde-vraag-schoppen` | **6♥** | 6♥ Groot-Slem-Vraag (derde-ronde controle in ♥) | 16–37 HCP | 6+ ♠ · 3+ ♥ | Ja (`[A]`) | `forcing-1-ronde` | — |
| `rkcb-7s-accept-na-6h-vraag` | **7♠** | Groot Slem 7♠ (acceptatie op 6♥-vraag: ♥V of ≤ 2 ♥) | — | — | Nee | `non-forcing` | — |
| `rkcb-6s-afwijzing-na-6h-vraag` | **6♠** | Afwijzing 6♠ op 6♥-vraag (3+ ♥ zonder ♥V) | — | 3+ ♥ | Nee | `non-forcing` | — |
| `rkcb-6h-na-5sa-heren` | **6♥** | RKCB Afronding 6♥ na 5SA Herenvraag | — | — | Nee | `non-forcing` | — |
| `rkcb-6d-na-5sa-heren` | **6♦** | RKCB Afronding 6♦ na 5SA Herenvraag | — | — | Nee | `non-forcing` | — |
| `rkcb-7d-na-5sa-heren-algemeen` | **7♦** | RKCB Groot Slem 7♦ na 5SA Herenvraag (buitenheren bevestigd) | 17–37 HCP | — | Nee | `non-forcing` | — |
| `rkcb-6s-na-5sa-heren` | **6♠** | RKCB Afronding 6♠ na 5SA Herenvraag | — | — | Nee | `non-forcing` | — |
| `rkcb-7s-na-5sa-heren` | **7♠** | RKCB Groot Slem 7♠ na 5SA Herenvraag | 17–37 HCP | — | Nee | `non-forcing` | — |
| `rkcb-7h-na-5sa-heren` | **7♥** | RKCB Groot Slem 7♥ na 5SA Herenvraag | 17–37 HCP | — | Nee | `non-forcing` | — |
| `rkcb-6h-afronding-na-5cdhs` | **6♥** | RKCB Afronding 6♥ (slempunt geverifieerd) | 7–37 HCP | — | Nee | `non-forcing` | — |
| `rkcb-6s-afronding-na-5cdhs` | **6♠** | RKCB Afronding 6♠ (slempunt geverifieerd) | 7–37 HCP | — | Nee | `non-forcing` | — |
| `rkcb-6c-afronding-na-5cdhs` | **6♣** | RKCB Afronding 6♣ (slempunt geverifieerd) | 13–37 HCP | — | Nee | `non-forcing` | — |
| `rkcb-6d-afronding-na-5cdhs` | **6♦** | RKCB Afronding 6♦ (slempunt geverifieerd) | 12–37 HCP | — | Nee | `non-forcing` | — |
| `rkcb-6h-na-queen-ask-bevestigd` | **6♥** | RKCB 6♥ na bevestigde ♥V op Queen Ask | — | — | Nee | `non-forcing` | — |
| `rkcb-7s-na-queen-ask-heer-bevestigd` | **7♠** | RKCB Groot Slem 7♠ na bevestigde ♠V + Buitenheer op Queen Ask | 19–37 HCP | 5+ ♠ | Nee | `non-forcing` | — |
| `rkcb-6s-na-queen-ask-bevestigd` | **6♠** | RKCB 6♠ na bevestigde ♠V op Queen Ask | — | — | Nee | `non-forcing` | — |
| `rkcb-6d-na-queen-ask-bevestigd` | **6♦** | RKCB 6♦ na bevestigde ♦V op Queen Ask | — | — | Nee | `non-forcing` | — |
| `rkcb-5hs-signoff-zonder-slempunt` | **5♥** | RKCB 5♥/5♠ Signoff bij ontbrekende slempunten | ≤ 18 HCP | — | Nee | `non-forcing` | — |
| `rkcb-5s-signoff-na-5cdh` | **5♠** | RKCB 5♠ Signoff na 5♣/5♦/5♥ | — | — | Nee | `non-forcing` | — |
| `rkcb-5h-signoff-na-5cd` | **5♥** | RKCB 5♥ Signoff na 5♣/5♦ | — | — | Nee | `non-forcing` | — |
| `rkcb-6h-signoff-na-5s` | **6♥** | RKCB 6♥ Signoff na 5♠ | — | — | Nee | `non-forcing` | — |
| `rkcb-6d-signoff-na-5cdhs` | **6♦** | RKCB 6♦ Signoff na RKCB-antwoord | — | — | Nee | `non-forcing` | — |
| `rkcb-6c-signoff-na-5cdhs` | **6♣** | RKCB 6♣ Signoff na RKCB-antwoord | — | — | Nee | `non-forcing` | — |
| `rkcb-4sa-na-1m-1h-1s-cuebid` | **4SA** | 4SA RKCB na controlebod in 1m – 1♥ – 1♠ – 3♠ | 15–37 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |

#### `klassiek-blackwood` — Klassiek Blackwood (4SA / 5SA)

- **NBB-herkomst / Kader:** NBB Biedermeijer Groen (Klassiek Blackwood 4SA = azen, 5SA = heren)
- **Categorie:** Slem
- **Standaard actief in basisprofiel:** Nee (optioneel inschakelbaar)
- **Exclusieve groep:** `azen-vragen`
- **Wederzijds conflict met:** `rkcb`, `avarelli`
- **Beschrijving:** Klassieke 4SA azenvraag (0/4, 1, 2, 3 Azen) en 5SA herenvraag (0/4, 1, 2, 3 Heren)

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `klassiek-blackwood-4sa` | **4SA** | 4SA Klassiek Blackwood | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `klassiek-blackwood-5c` | **5♣** | Klassiek Blackwood Antwoord: 5♣ (0 of 4 Azen) | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `klassiek-blackwood-5d` | **5♦** | Klassiek Blackwood Antwoord: 5♦ (1 Aas) | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `klassiek-blackwood-5h` | **5♥** | Klassiek Blackwood Antwoord: 5♥ (2 Azen) | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `klassiek-blackwood-5s` | **5♠** | Klassiek Blackwood Antwoord: 5♠ (3 Azen) | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `klassiek-blackwood-5sa-vraag` | **5SA** | Klassiek Blackwood 5SA (Heren-vraag) | 19–37 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `klassiek-blackwood-6h-afronding` | **6♥** | Klassiek Blackwood Afronding 6♥ (3+ Azen aanwezig) | 14–37 HCP | — | Nee | `non-forcing` | — |
| `klassiek-blackwood-6s-afronding` | **6♠** | Klassiek Blackwood Afronding 6♠ (3+ Azen aanwezig) | 14–37 HCP | — | Nee | `non-forcing` | — |
| `klassiek-blackwood-6d-afronding` | **6♦** | Klassiek Blackwood Afronding 6♦ (3+ Azen aanwezig) | 12–37 HCP | — | Nee | `non-forcing` | — |
| `klassiek-blackwood-6c-afronding` | **6♣** | Klassiek Blackwood Afronding 6♣ (3+ Azen aanwezig) | 12–37 HCP | — | Nee | `non-forcing` | — |
| `klassiek-blackwood-5h-signoff` | **5♥** | Klassiek Blackwood 5♥ Signoff (onvoldoende Azen) | — | — | Nee | `non-forcing` | — |
| `klassiek-blackwood-5s-signoff` | **5♠** | Klassiek Blackwood 5♠ Signoff (onvoldoende Azen) | — | — | Nee | `non-forcing` | — |
| `klassiek-blackwood-pas-na-5m` | **Pas** | Klassiek Blackwood Pas op 5♥/5♠ (onvoldoende Azen) | — | — | Nee | `non-forcing` | — |
| `klassiek-blackwood-6h-na-5sa` | **6♥** | Klassiek Blackwood Afronding 6♥ na 5SA Heren-vraag | — | — | Nee | `non-forcing` | — |
| `klassiek-blackwood-6s-na-5sa` | **6♠** | Klassiek Blackwood Afronding 6♠ na 5SA Heren-vraag | — | — | Nee | `non-forcing` | — |
| `klassiek-blackwood-6c-heren` | **6♣** | 5SA Heren-vraag Antwoord: 6♣ (0 of 4 Heren) | — | — | Ja (`[A]`) | `non-forcing` | — |
| `klassiek-blackwood-6d-heren` | **6♦** | 5SA Heren-vraag Antwoord: 6♦ (1 Heer) | — | — | Ja (`[A]`) | `non-forcing` | — |
| `klassiek-blackwood-6h-heren` | **6♥** | 5SA Heren-vraag Antwoord: 6♥ (2 Heren) | — | — | Ja (`[A]`) | `non-forcing` | — |
| `klassiek-blackwood-6s-heren` | **6♠** | 5SA Heren-vraag Antwoord: 6♠ (3 Heren) | — | — | Ja (`[A]`) | `non-forcing` | — |

#### `avarelli` — Avarelli 4SA

- **NBB-herkomst / Kader:** NBB / Clubvariant (Avarelli 4SA sleminvite + azenvraag 3041 / 1430)
- **Categorie:** Slem
- **Standaard actief in basisprofiel:** Nee (optioneel inschakelbaar)
- **Exclusieve groep:** `azen-vragen`
- **Wederzijds conflict met:** `rkcb`, `klassiek-blackwood`
- **Beschrijving:** 4SA azenvraag (5♣/5♦ = 0/3 of 1/4 Azen, 5♥/5♠ = 2 Azen zonder/mét troef-Heer) en 5SA herenvraag
- **Instelbare sub-opties:**
  - `variant` (*Antwoordschema*): keuzes `[3041, 1430]`, standaard = `"3041"`

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `avarelli-4sa` | **4SA** | 4SA Avarelli (Azen + troef-Heer bij 2 Azen) | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `avarelli-3041-5c` | **5♣** | Avarelli 3041 Antwoord: 5♣ (0 of 3 Azen) | — | — | Ja (`[A]`) | `forcing-1-ronde` | `variant=3041` |
| `avarelli-3041-5d` | **5♦** | Avarelli 3041 Antwoord: 5♦ (1 of 4 Azen) | — | — | Ja (`[A]`) | `forcing-1-ronde` | `variant=3041` |
| `avarelli-1430-5c` | **5♣** | Avarelli 1430 Antwoord: 5♣ (1 of 4 Azen) | — | — | Ja (`[A]`) | `forcing-1-ronde` | `variant=1430` |
| `avarelli-1430-5d` | **5♦** | Avarelli 1430 Antwoord: 5♦ (0 of 3 Azen) | — | — | Ja (`[A]`) | `forcing-1-ronde` | `variant=1430` |
| `avarelli-5h-zonder-troefheer` | **5♥** | Avarelli Antwoord: 5♥ (2 Azen zonder troef-Heer) | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `avarelli-5s-met-troefheer` | **5♠** | Avarelli Antwoord: 5♠ (2 Azen mét troef-Heer) | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `avarelli-5sa-vraag` | **5SA** | Avarelli 5SA (Heren-vraag) | 19–37 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `avarelli-3041-6c-heren` | **6♣** | Avarelli 3041 5SA Antwoord: 6♣ (0 of 3 Heren) | — | — | Ja (`[A]`) | `non-forcing` | `variant=3041` |
| `avarelli-3041-6d-heren` | **6♦** | Avarelli 3041 5SA Antwoord: 6♦ (1 of 4 Heren) | — | — | Ja (`[A]`) | `non-forcing` | `variant=3041` |
| `avarelli-1430-6c-heren` | **6♣** | Avarelli 1430 5SA Antwoord: 6♣ (1 of 4 Heren) | — | — | Ja (`[A]`) | `non-forcing` | `variant=1430` |
| `avarelli-1430-6d-heren` | **6♦** | Avarelli 1430 5SA Antwoord: 6♦ (0 of 3 Heren) | — | — | Ja (`[A]`) | `non-forcing` | `variant=1430` |
| `avarelli-6h-heren` | **6♥** | Avarelli 5SA Antwoord: 6♥ (2 Heren) | — | — | Ja (`[A]`) | `non-forcing` | — |

#### `gerber` — Gerber Azenvraag (4♣ / 5♣)

- **NBB-herkomst / Kader:** NBB Biedermeijer Blauw (Gerber 4♣ azenvraag en 5♣ herenvraag direct na 1SA/2SA)
- **Categorie:** Slem
- **Standaard actief in basisprofiel:** Ja
- **Exclusieve groep:** Geen (vrij combineerbaar)
- **Wederzijds conflict met:** Geen
- **Beschrijving:** 4♣ azenvraag en 5♣ herenvraag na een Sans Atout opening of herbieding

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `gerber-4c-sa` | **4♣** | 4♣ Gerber Azenvraag na SA | 15–37 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `gerber-4d-azen` | **4♦** | Gerber Antwoord: 4♦ (0 of 4 Azen) | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `gerber-4h-azen` | **4♥** | Gerber Antwoord: 4♥ (1 Aas) | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `gerber-4s-azen` | **4♠** | Gerber Antwoord: 4♠ (2 Azen) | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `gerber-4sa-azen` | **4SA** | Gerber Antwoord: 4SA (3 Azen) | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `gerber-5c-heren` | **5♣** | 5♣ Gerber Heren-vraag na 4♣ | 17–37 HCP | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `gerber-5d-heren` | **5♦** | Gerber Heren-antwoord: 5♦ (0 of 4 Heren) | — | — | Ja (`[A]`) | `non-forcing` | — |
| `gerber-5h-heren` | **5♥** | Gerber Heren-antwoord: 5♥ (1 Heer) | — | — | Ja (`[A]`) | `non-forcing` | — |
| `gerber-5s-heren` | **5♠** | Gerber Heren-antwoord: 5♠ (2 Heren) | — | — | Ja (`[A]`) | `non-forcing` | — |
| `gerber-5sa-heren` | **5SA** | Gerber Heren-antwoord: 5SA (3 Heren) | — | — | Ja (`[A]`) | `non-forcing` | — |

#### `kwantitatief-4sa` — Kwantitatieve 4SA

- **NBB-herkomst / Kader:** NBB Biedermeijer Blauw (Kwantitatieve 4SA sleminvite na 1SA/2SA)
- **Categorie:** Slem
- **Standaard actief in basisprofiel:** Ja
- **Exclusieve groep:** Geen (vrij combineerbaar)
- **Wederzijds conflict met:** Geen
- **Beschrijving:** 4SA uitnodiging tot 6SA direct na een 1SA of 2SA opening

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `kwantitatief-6sa-accept` | **6SA** | Accepteer Kwantitatieve 4SA naar 6SA | — | — | Nee | `non-forcing` | — |
| `kwantitatief-4sa-pas` | **Pas** | Pas op Kwantitatieve 4SA | — | — | Nee | `non-forcing` | — |
| `kwantitatief-4sa` | **4SA** | Kwantitatieve 4SA na 1SA/2SA | — | — | Nee | `inviterend` | — |
| `rebid-responder-4sa-kwant-na-1c-1d-2c-2h-2sa` | **4SA** | Antwoorder 4SA kwantitatief na 1♣ – 1♦ – 2♣ – 2♥ – 2SA (18+ bal) | 18–37 HCP | ≤5 ♦ · ≤3 ♣ | Nee | `inviterend` | — |
| `rebid-responder-4sa-kwant-na-1c-1hs-2c-2d` | **4SA** | Antwoorder 4SA kwantitatief na 1♣ – 1♥/1♠ – 2♣ – 2♦ – (2♥/2♠/2SA/3♣) | 18–37 HCP | — | Nee | `inviterend` | — |
| `rebid-responder-6sa-na-1sa` | **6SA** | Antwoorder 6SA direct na 1m/1♥ – 1x – 1SA (20+ HCP) | — | — | Nee | `non-forcing` | — |
| `rebid-responder-kwantitatief-4sa-na-1sa` | **4SA** | Antwoorder Kwantitatieve 4SA na 1m/1♥ – 1x – 1SA (18–19 HCP) | — | — | Nee | `inviterend` | — |
| `rebid-opener-accept-4sa-na-1sa` | **6SA** | Opener accepteert 4SA naar 6SA na 1m/1♥ – 1x – 1SA – 4SA | — | — | Nee | `non-forcing` | — |
| `rebid-opener-pas-4sa-na-1sa` | **Pas** | Opener past op kwantitatieve 4SA na 1m/1♥ – 1x – 1SA | — | — | Nee | `non-forcing` | — |

#### `gemengde-cuebids` — Gemengde Controlebiedingen (Cuebids)

- **NBB-herkomst / Kader:** NBB Biedermeijer Rood (1e- en 2e-ronde controlebiedingen / cuebids op 4-niveau, 15+ HCP of distributioneel 13–14 HCP met ≥ 31 Zar-punten)
- **Categorie:** Slem
- **Standaard actief in basisprofiel:** Ja
- **Exclusieve groep:** Geen (vrij combineerbaar)
- **Wederzijds conflict met:** Geen
- **Beschrijving:** 4-niveau controlebiedingen (Aas, Heer, singleton of renonce) na vastgestelde troefkleur bij sleminteresse: 15+ HCP (of distributioneel 13–14 HCP met ≥ 31 Zar-punten).

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `cuebid-4c-na-major-fit` | **4♣** | Gemengd Controlebod 4♣ | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `cuebid-4d-na-major-fit` | **4♦** | Gemengd Controlebod 4♦ | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `cuebid-4h-na-schoppen-fit` | **4♥** | Gemengd Controlebod 4♥ | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `cuebid-vervolg-4d-na-4c` | **4♦** | Vervolg-Controlebod 4♦ na 4♣ | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `cuebid-vervolg-4h-na-4cd` | **4♥** | Vervolg-Controlebod 4♥ na 4♣/4♦ (♠-fit) | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |
| `cuebid-vervolg-4s-signoff` | **4♠** | Afsluiting 4♠ na Controlebod (zonder verdere controle) | 0–14 HCP | — | Nee | `non-forcing` | — |
| `cuebid-vervolg-4h-signoff` | **4♥** | Afsluiting 4♥ na Controlebod (zonder verdere controle) | 0–14 HCP | — | Nee | `non-forcing` | — |
| `cuebid-opener-4s-signoff-geen-klaver-controle` | **4♠** | Openaar aftekening 4♠ na 4♦ – 4♥ (geen ♣-controle) | — | 2+ ♣ | Nee | `non-forcing` | — |
| `cuebid-opener-4s-signoff-geen-ruiten-controle` | **4♠** | Openaar aftekening 4♠ na 4♣ – 4♥ (geen ♦-controle) | — | 2+ ♦ | Nee | `non-forcing` | — |
| `cuebid-opener-4h-signoff-geen-schoppen-controle` | **4♥** | Openaar aftekening 4♥ na 4♣ – 4♦ (geen ♠-controle) | — | 2+ ♠ | Nee | `non-forcing` | — |
| `cuebid-vervolg-4s-na-4cd` | **4♠** | Vervolg Controlebod 4♠ na 4♣/4♦ in ♥-fit | — | — | Ja (`[A]`) | `forcing-1-ronde` | — |

#### `lightner-doublet` — Lightner Doublet (Slem-uitkomstdoublet)

- **NBB-herkomst / Kader:** Wedstrijdbridge (Lightner Doublet op slemcontract vraagt ongebruikelijke uitkomst)
- **Categorie:** Slem
- **Standaard actief in basisprofiel:** Nee (optioneel inschakelbaar)
- **Exclusieve groep:** Geen (vrij combineerbaar)
- **Wederzijds conflict met:** Geen
- **Beschrijving:** Doublet tegen een vrijwillig bereikt 6- of 7-slem vraagt partner om een ongebruikelijke uitkomst (zijkleur-renonce of sterke A-H kleur)

| Regel-ID | Bod | Naam | HCP-range | Kleureisen | Alert | Forcing | Sub-optie filter |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `lightner-doublet-tegen-6s-7s` | **D** | Lightner Doublet tegen vijandelijk Schoppen-slem | — | — | Ja (`[A]`) | `non-forcing` | — |
| `lightner-doublet-tegen-6h-7h` | **D** | Lightner Doublet tegen vijandelijk Harten-slem | — | — | Ja (`[A]`) | `non-forcing` | — |
| `lightner-doublet-tegen-6d-7d` | **D** | Lightner Doublet tegen vijandelijk Ruiten-slem | — | — | Ja (`[A]`) | `non-forcing` | — |
| `lightner-doublet-tegen-6c-7c` | **D** | Lightner Doublet tegen vijandelijk Klaveren-slem | — | — | Ja (`[A]`) | `non-forcing` | — |
| `lightner-doublet-tegen-6sa-7sa` | **D** | Lightner Doublet tegen vijandelijk Sans Atout-slem | — | — | Ja (`[A]`) | `non-forcing` | — |
