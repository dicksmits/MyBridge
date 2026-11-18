# Voorbeeldsysteem: Modern Standard Precision (Sterke 1♣)

Welkom bij het voorbeeldsysteem **Modern Standard Precision** in `examples/precision/precision.json`. Dit systeem is gebaseerd op het klassieke **Precision Club**-systeem van **C.C. Wei (1969)**, bijgewerkt naar de moderne club- en wedstrijdstandaard met een `14–16 HCP` Sans Atout, 5-kaart hoog, nevelruiten (`1♦` = 2+ ♦) en RKCB 1430.

Zie [`CREDITS.md`](./CREDITS.md) voor de volledige bronvermelding en attributie in het **Nederlands**, **Engels** en **Frans**.

---

## 1. Kernoverzicht van het Systeem

### Openingen
| Bod | Punten (HCP) | Verdeling & Betekenis | Alert |
| :--- | :--- | :--- | :--- |
| **`1♣`** | **16+ HCP** | Kunstmatig en forcing (elke verdeling, uitgezonderd `2SA` 20–21 bal) | Ja |
| **`1♦`** | **11–15 HCP** | **2+ kaart ♦** (*nebulous/catch-all*: geen 5-krt hoog, geen 6-krt ♣, geen `1SA` 14–16, geen `2♦` 4-4-1-4) | Ja |
| **`1♥` / `1♠`** | **11–15 HCP** | **5+ kaart** hoog (strikt begrensd op 15 HCP) | Nee |
| **`1SA`** | **14–16 HCP** | Gebalanceerd (met Stayman `2♣`, Jacoby Transfers `2♦`/`2♥` en Four-Suit Transfers `2♠`/`2SA`) | Nee |
| **`2♣`** | **11–15 HCP** | **6+ kaart ♣** (of 5+ ♣ met 4-kaart ♥/♠) | Ja |
| **`2♦`** | **11–15 HCP** | **Drie-kleurenspel met korte ♦** (`4-4-1-4`, `4-4-0-5`, `4-3-1-5` of `3-4-1-5`) | Ja |
| **`2♥` / `2♠`** | **5–10 HCP** | **6-kaart** Zwakke Twee | Nee |
| **`2SA`** | **20–21 HCP** | Gebalanceerd (met Stayman `3♣` en Jacoby Transfers `3♦`/`3♥`) | Nee |

---

### Antwoorden op Sterke `1♣` (16+ HCP)
- **`1♣ – 1♦` (Alert):** **0–7 HCP**, kunstmatig negatief.
  - Herbiedingen openaar na `1♣ – 1♦`:
    - `1♥` / `1♠`: **16–21 HCP**, **5+ kaart** (natuurlijk, niet-forcing; antwoorder verhoogt met 5–7 HCP en 4-kaart steun naar `4♥`/`4♠` of met 4–7 HCP en 3-kaart steun naar `2♥`/`2♠`).
    - `1SA`: **17–19 HCP** gebalanceerd (gevolgd door Stayman/Transfers).
    - `2♣` / `2♦`: **16–21 HCP**, **5+ kaart** lage kleur.
    - `2SA`: **22–23 HCP** gebalanceerd.
- **`1♣ – 1♥` / `1♠`:** **8+ HCP**, **5+ kaart** hoog, **mancheforcing (GF)** (openaar biedt `4♥`/`4♠` met 4-kaart steun en 16–18 HCP, `2♥`/`2♠` met 3+ steun of zijn eigen kleur / `1SA` / `2SA`).
- **`1♣ – 1SA`:** **8–10 HCP** (of **13+ HCP**) gebalanceerd zonder 5-kaart, **mancheforcing**.
- **`1♣ – 2♣` / `2♦`:** **8+ HCP**, **5+ kaart** lage kleur, **mancheforcing**.
- **`1♣ – 2♥` / `2♠` (Alert):** **4–7 HCP**, **6+ kaart** hoog (zwakke constructieve sprong).

---

### Antwoorden op Begrensde Openingen (`1♦`, `1♥`, `1♠`, `2♣`, `2♦`)
- **Na `1♦` (11–15 HCP, 2+ ♦):**
  - `1♥` / `1♠`: **6+ HCP**, **4+ kaart** hoog (1 ronde forcing).
  - `1SA`: **6–10 HCP** gebalanceerd zonder 4-kaart hoog.
  - `2♣` / `2♦`: **10+ HCP**, **5+ kaart** lage kleur.
  - `2SA`: **11–12 HCP** gebalanceerd inviterend.
  - `3SA`: **13–15 HCP** gebalanceerd om te spelen.
- **Na `1♥` / `1♠` (11–15 HCP, 5+ kaart):**
  - `2♥` / `2♠`: **6–10 HCP**, 3+ kaart steun.
  - `3♥` / `3♠`: **10–12 HCP**, 3+ kaart steun (inviterend).
  - **`4♥` / `4♠`:** Direct naar de manche op verdeling of met **13–15 HCP en 4+ kaart steun** (zonder slemambitie omdat openaar op 15 HCP begrensd is!).
  - `1SA`: **6–12 HCP** semi-forcing.
  - `2♣` / `2♦`: **13+ HCP**, mancheforcing (2-over-1).
- **Na `2♣` (11–15 HCP, 6+ ♣):**
  - **`2♦` (Alert):** Kunstmatig relais (10+ HCP) dat vraagt naar een 4-kaart hoog (`2♥`/`2♠`) of een zuiver 1-kleurenspel (`2SA` maximum met stoppers, `3♣` minimum 6+ ♣).
- **Na `2♦` (11–15 HCP, 4-4-1-4 / 4-4-0-5 drie-kleurenspel):**
  - **`2♥` / `2♠` / `3♣`:** *Om te spelen (to play)* in partners bekende 4+-kleur.
  - **`2SA` (Alert):** Kunstmatig sterk relais (12+ HCP) dat vraagt naar de exacte verdeling en puntsterkte (`3♣` = minimum 11–13, `3♦` = 4-4-1-4 maximum 14–15, `3♥`/`3♠` = 3-kaart in de geboden kleur met 4-3-1-5/3-4-1-5, `3SA` = 4-4-0-5).

---

### Uitkomen & Signaleren
- **Uitkomst tegen kleurcontract:** `1e / 3e / 5e` (`uitkomstKleurStijl: '1-3-5'`) en **Aas van A-H** (`ahTegenKleur: 'aas-van-ah'`).
- **Uitkomst tegen Sans Atout:** `4e van boven` (`uitkomstSAStijl: '4e-van-boven'`).
- **Aanloop-, afwerp- en telsignaal:** `Laag = aan` (`laag-aan`), `Laag = even` (`laag-even`, upside-down count & attitude / UDCA), met **Lavinthal bij aftroever** én **Smith-echo tegen SA**.

---

## 2. Selecteren of Importeren in MyBridge

1. Open **MyBridge** en klik in de bovenbalk op **Biedsysteem**.
2. Klik in de balk **Voorbeeldsystemen** direct op **Laad Modern Standard Precision (1♣ 16+)** om het systeem met één klik in te laden en te activeren.
3. Of klik op **Importeer JSON** en selecteer `examples/precision/precision.json` vanaf je schijf.
4. Bekijk of print de **Korte Systeemkaart (PDF)** of **Uitgebreide Systeemkaart (PDF)** — inclusief de 3-talige bronvermelding naar **C.C. Wei (1969)**.
