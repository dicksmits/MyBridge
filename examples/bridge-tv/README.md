# Bridge TV Systeem (versie 1.12)

Dit profiel implementeert het wedstrijdbiedsysteem **Bridge TV (v1.12)** van **Simon de Wijs & Tim Verbeek** voor gebruik in MyBridge.

## Belangrijkste systeemafspraken

- **5-kaart hoog & Regel van 20**: `1♥` en `1♠` beloven een 5+ kaart; `1♦` belooft een echte 4+ kaart (met uitzondering van exact `4♠-4♥-3♦-2♣`); `1♣` is 2+ voorbereidend (2-kaart alleen bij exact `4♠-4♥-3♦-2♣`).
- **Amersfoort (Transfer Walsh na `1♣`)**: `1♣ – 1♦` toont 4+ ♥, `1♣ – 1♥` toont 4+ ♠, `1♣ – 1♠` ontkent 4-kaart hoog (vaak 4+ ♦ of sterke/onevenwichtige hand).
- **Inverted Minors**: `1♣ – 2♣` en `1♦ – 2♦` zijn forcing (10+ HCP) met `2SA` (12–14 evenwichtig, non-forcing), `3♣`/`3♦` (12–13 fit + kortheid), `14+` splinters en `3SA` (18–19 evenwichtig); sprong `3♣`/`3♦` is preëmptief (6–9 HCP).
- **Antwoorden op `1♥` / `1♠` & 2-over-1 mancheforcing**: `1SA` is semi-forcing (6–11 HCP; openaar past met `12–14` `5332`), `2SA` is een fit-invite (`10–11` met 3-krt of `8–9` met 4-krt), `3♥`/`3♠` en `4♥`/`4♠` zijn preëmptief (`3–7` HCP), en `2♣`/`2♦`/`2♥` (na `1♠`) zijn mancheforcing. Inclusief splinters (`3♠`/`4♣`/`4♦` na `1♥`, `3SA`/`4♣`/`4♦` na `1♠`), 3e en 4e kleur mancheforcing.
- **Checkback & Lebensohl**: Two-Way Checkback Stayman na `1x – 1y – 1SA` (`2♣` relais naar `2♦` voor invitaties/zwak met ♦, `2♦` mancheforcing), `3♣` Checkback Stayman na `2SA`-herbieding en Lebensohl (`2SA` → `3♣`) na een reverse.
- **SA-complex, Zwakke 2, Preëmpts & Verdediging**: Sterke `1SA` (15–17 HCP, 5M toegestaan) met Stayman, Smolen (`3♥`/`3♠`), Jacoby (`16–17` super-accepts), Minor Transfers (`2♠→3♣` met agressieve `2SA`, `3♣→3♦` + kortheidsbod), `1SA–(X)–XX` en inviterende `3♦`; `2SA` (20–22 HCP) met Niemeijer `3♣`, `3♠` beide lage kleuren en 4-niveau transfers; Zwakke 2 (`2♦`/`2♥`/`2♠`) met `2SA`-kortheidsvraag; Preëmpts 3/4-niveau (NV 6-kaart incl. 4M); Gambling `3SA` (met `4♣` p/c & `4♦` kortheidsvraag); RKCB `1430`, Negatief Doublet t/m `4♥`, Multi-Landy en Lebensohl.
- **Uitkomen & signaleren**: `1e / 3e / 5e` tegen kleur (`AH` sec = Heer; van series hoogste), kleintje plaatje / 2e van slechte kleuren tegen SA, aanloop/afwerp laag = aan, tellen laag = even (Lavinthal bij aftroever).

## Importeren in MyBridge

1. Open MyBridge en ga naar **Systeemkaart & Conventiebeheer**.
2. Klik op **Importeren (.json)**.
3. Selecteer het bestand `examples/bridge-tv/bridge-tv.json`.
4. Het profiel **Bridge TV Systeem (v1.12)** wordt gevalideerd en toegevoegd aan je eigen biedsystemen, klaar om te activeren voor NZ en/of OW.
