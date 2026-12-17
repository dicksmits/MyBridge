# Bridge TV Systeem (versie 1.12)

Dit profiel (`examples/bridge-tv/bridge-tv.json`) implementeert het volledige wedstrijdbiedsysteem **Bridge TV (versie 1.12)** van **Simon de Wijs & Tim Verbeek** voor gebruik in de declaratieve JSON-biedengine en het systeemkaartbeheer van MyBridge.

---

## Overzicht van alle Systeemafspraken

### 1. Openingen op 1-niveau, Regel van 20 & Amersfoort (`btv-opening-1-amersfoort`)

- **Openingskracht**: Vanaf 12 HCP, of een **10–11 HCP** hand die voldoet aan de **Regel van 20** (HCP + lengte van de twee langste kleuren $\ge 20$), mits het geen `4333`- of `4432`-verdeling is.
- **5-kaart hoog**: `1♥` en `1♠` beloven altijd een 5+ kaart.
- **Lage kleuren**:
  - `1♦` belooft een echte 4+ kaart ♦, **behalve** bij exact `4♠-4♥-3♦-2♣` (waarmee `1♣` wordt geopend).
  - `1♣` is een voorbereidende klaveren (een 2-kaart komt uitsluitend voor bij exact `4♠-4♥-3♦-2♣`; bij `4♠-4♥-2♦-3♣` heeft men al een 3-kaart ♣).
- **Amersfoort-transfers op `1♦`/`1♥` na `1♣`** (openaar neemt de transfer alleen aan met 3-kaart steun, behalve bij 18–19 SA):
  - `1♣ – 1♦` (alert): **4+ ♥** vanaf 6 HCP (vergelijkbaar met een transfer over `1SA`).
  - `1♣ – 1♥` (alert): **4+ ♠** vanaf 6 HCP (vergelijkbaar met een transfer over `1SA`).
  - `1♣ – 1♠` (alert): **ontkent een 4-kaart hoog** (vaak 4+ ♦, of een sterke/onevenwichtige hand).
  - `1♣ – 1SA`: 6–10 HCP, evenwichtig zonder 4-kaart hoog en zonder 4-kaart ♦.
  - `1♣ – 2SA`: 10–11 HCP, evenwichtig zonder 4-kaart hoog.
  - `1♣ – 3SA`: 12–15 HCP, evenwichtig zonder 4-kaart hoog.
- **Herbiedingen van openaar na `1♣ – 1♦` (4+ ♥) / `1♣ – 1♥` (4+ ♠)**:
  - `1♥` / `1♠`: accepteert de transfer met exact **3-kaart steun** (12–17 HCP, ook met een onevenwichtige 5+ ♣ en 3-kaart steun).
  - `2♥` / `2♠`: **4-kaart steun** met een **12–14 evenwichtige** hand (of minimale onevenwichtige hand).
  - `3♥` / `3♠`: **4-kaart steun** met een onevenwichtige middenhand (15–17 HCP).
  - `3♦` / `3SA` / `4♣` / `4♦` (alert): **splinters** (4-kaart steun, 16+ HCP en singleton/renonce).
  - `1SA`: 12–14 HCP evenwichtig zonder 3-kaart steun.
  - `2SA`: 18–19 HCP evenwichtig (met of zonder steun; hierna volgt `3♣` Checkback).

### 2. Inverted Minors (`btv-inverted-minors`)

- **`1♣ – 2♣` en `1♦ – 2♦`** (alert): **forcing** (10+ HCP, 4+ steun, ontkent 4-kaart hoog).
  - Openaar biedt `2SA` met **12–14 evenwichtig** (non-forcing), `3SA` met **18–19 evenwichtig**, `3♣`/`3♦` met **12–13 HCP fit + kortheid** (of minimum onevenwichtig), een **splinter op 3-niveau** met **14+ HCP** en singleton/renonce, of een nieuwe kleur op 2-niveau (**mancheforcing**).
- **`1♣ – 3♣` en `1♦ – 3♦`** (alert): **preëmptief** (6–9 HCP met 5+/6+ steun).

### 3. `1♥` & `1♠`, 2-over-1 Mancheforcing & Checkback (`btv-majors-2over1`)

- **Antwoorden op `1♥` / `1♠`**:
  - `1SA` (alert): **semi-forcing** (6–11 HCP). Openaar **past met 12–14 HCP en `5332`-verdeling**, biedt `2SA` met `18–19` `5332`, en biedt altijd door met elke onevenwichtige hand.
  - `2♥` / `2♠`: 6–9 HCP met 3-kaart steun.
  - `2SA` (alert): **fit-invite** (`10–11` HCP met 3-kaart steun, of `8–9` HCP met 4-kaart steun). Openaar antwoordt `3M` (minimum of 14 `5332`), `4M` (maximum 16+) of een **trialbid** op 3-niveau (14–15 twijfelhand).
  - `3♥` / `3♠` en `4♥` / `4♠`: **preëmptief / to play** (3–7 HCP met 4- resp. 5-kaart troef).
  - `3♣` / `3♦` / `3♥` (na `1♠`, alert): **inviterend (9–11 HCP)** met een goede 6-kaart.
  - **Splinters**: na `1♥` zijn `3♠` / `4♣` / `4♦` splinters (10+ HCP, 4+ ♥); na `1♠` zijn **`3SA` (kortheid ♥)**, `4♣` en `4♦` splinters (`3♥` blijft inviterend met 6+ ♥).
- **2-over-1 Mancheforcing (`2♣`, `2♦`, `2♥` na `1♠`)**:
  - 100% mancheforcing (12+ HCP; `2♣` mag vanaf een 2-kaart bij 3+ kaart troefsteun).
  - Openaar biedt `2SA` met **12–14 of 18–19 evenwichtig** (`3SA` toont specifiek **15–17 HCP met `6322`** en eigen 6-kaart hoog) en herbiedt met 6+ kaart of 4+ nevenkleur eerst natuurlijk.
- **3e en 4e kleur mancheforcing**: een nieuwe kleur op 3-niveau in de 2e ronde én de **4e kleur** zijn altijd **mancheforcing**.
- **Two-Way Checkback Stayman (na `1x – 1y – 1SA`)**:
  - `2♣` (alert): verplicht relais naar `2♦` voor elk vervolg dat **zwak met ♦** of **inviterend** is (`2♥`/`2♠`/`2SA`/`3♣`/`3♦`).
  - `2♦` (alert): kunstmatig **mancheforcing** (openaar toont eerst 3-kaart steun in partners hoge kleur, anders 4-kaart in de andere hoge kleur).
  - `2♥` / `2♠` / `3♣`: **to play** (zwak).
- **Checkback na `2SA`-herbieding**: `3♣` (alert) vraagt naar 3-kaart steun en 4-kaart hoog (mancheforcing).
- **Lebensohl na een Reverse**: na een reverse (bijv. `1♦ – 1♠ – 2♥`) is `2SA` (alert) een zwak relais naar `3♣` om met 6–8 HCP af te zwaaien; alle directe biedingen tonen 9+ HCP en zijn mancheforcing.

### 4. Sans Atout-Complex: `1SA` & `2SA` (`btv-1sa-vervolgen`, `btv-2sa-vervolgen`)

- **`1SA` (15–17 HCP, 5-kaart hoog toegestaan)**:
  - **Stayman & Smolen na `1SA – 2♣ – 2♦`**:
    - `2♥` (alert): zwak (0–7 HCP) met minstens 4–4 in beide hoge kleuren (pass-or-correct).
    - `2♠` (alert): inviterend (8–9 HCP) met **5♠ en 4♥** (met 5♥ en 4♠ biedt men eerst `2♦` Jacoby en daarna `2♠`).
    - `3♥` (alert, **Smolen**): mancheforcing (10+ HCP) met **5♠ en 4♥**.
    - `3♠` (alert, **Smolen**): mancheforcing (10+ HCP) met **5♥ en 4♠**.
  - **Jacoby Transfers (`2♦` → ♥, `2♥` → ♠)** met **super-accepts op 16–17 HCP** en 4-kaart steun (`2SA` evenwichtig, of een nieuwe kleur met dubbelton).
  - **Minor Transfers & Kortheidsbiedingen**:
    - `2♠` (alert): transfer naar `3♣` (zwak met ♣ of sleminteresse). Openaar biedt **agressief `2SA`** zodra hij **Aas, Heer of Vrouw-x in ♣** heeft (ongeacht HCP), anders `3♣`.
    - `3♣` (alert): transfer naar `3♦` (zwak met ♦ of sleminteresse; openaar biedt altijd `3♦`).
    - Na `2♠ → 2SA/3♣` of `3♣ → 3♦` toont een nieuwe kleur op 3-niveau (`3♦`/`3♥`/`3♠` voor ♣; `3♥`/`3♠`/`4♣` voor ♦) **sleminteresse met 6+ kaart en singleton/renonce** in de geboden kleur.
  - `1SA – 3♦` (alert): **inviterend (7–8 HCP)** met een mooie 6-kaart ♦.
  - **`1SA – (X) – XX`** (alert): tweeledig — óf **8+ HCP zonder 5-kaart hoog** (strafgericht), óf een **zwakke ontsnappingshand met een 5+ lage kleur** (openaar biedt verplicht `2♣`, waarna antwoorder past of `2♦` corrigeert).
- **`2SA` (20–22 HCP)**:
  - **Niemeijer `3♣`** (vraagt 4- en 5-kaart hoog met `3♦`-relais) en **Jacoby `3♦`/`3♥`** (met direct `4♥`/`4♠` super-accept bij 22 HCP en 4-kaart steun).
  - `2SA – 3♠` (alert): **beide lage kleuren** (`5-5` of `5-4`) met sleminteresse (`4♣`/`4♦` legt fit vast, `4SA` wijst af).
  - `2SA – 4♣` / `4♦` (alert): **slem-inviterende transfers** naar `4♥` resp. `4♠` (6+ kaart).
  - `2SA – 4♥` / `4♠` (alert): **slem-inviterende transfers** naar ♣ resp. ♦ (`4♠`/`5♣` positief met controlebod, `4SA` negatief).

### 5. Sterke `2♣`, Zwakke 2, Preëmpts & Gambling `3SA` (`sterke-2klaver`, `zwakke-twee`, `preempts-normaal`, `gambling-3sa`)

- **Sterke `2♣`** (alert): `20+` HCP onevenwichtig, `23+` HCP evenwichtig of `9+` speelslagen. Na `2♣ – 2♦ – 2SA` (`23–24` evenwichtig) gelden **Niemeijer `3♣`** en Jacoby-transfers system-on.
- **Zwakke 2 (`2♦`, `2♥`, `2♠`)**: 5–10 HCP met 6-kaart (niet-kwetsbaar in 1e/3e hand ook op een goede 5-kaart zonder 4-kaart in de andere hoge kleur).
  - **`2SA`-kortheidsvraag** (alert): met **minimum (5–7 HCP)** biedt openaar zijn eigen kleur op 3-niveau; met **maximum (8–10 HCP)** toont openaar zijn **singleton of renonce** (of `3SA` zonder kortheid / kortheid in de andere hoge kleur na `2♦ – 2SA`).
  - Nieuwe kleur op 2- of 3-niveau na een zwakke 2 is **niet-forcing**.
- **Preëmpts op 3- en 4-niveau (`3♣` t/m `4♠`)**: niet-kwetsbaar vaak op een 6-kaart (ook met een 4-kaart hoog ernaast); een nieuwe kleur na een 3-preëmpt is **forcing**.
- **Gambling `3SA`**: dichte 7+ kaart ♣ of ♦ zonder Aas of Heer erbuiten. `4♣` (alert) is pass-or-correct; `4♦` (alert) vraagt naar **singleton/renonce** (`4♥`/`4♠`/`5♣` toont kortheid, `4SA` ontkent kortheid).

### 6. Slem & Controlebiedingen (`btv-slem`)

- **Controlebiedingen**: na vastgestelde fit worden op 4-niveau **1e en 2e controles door elkaar** geboden (Aas, Heer, singleton of renonce).
  - **Specifieke uitzondering bij ♥-fit**: `3♠` na `2♥ – 3♥` is al een controlebod in ♠ (`4♣` ontkent een ♠-controle).
- **`4SA` Kwantitatief vs. Azenvragen**:
  - **Bied je `4SA` na `3SA` of met sprong (bijv. `1♥ – 1♠ – 3♣ – 4SA`), dan is het altijd kwantitatief** (12–13 HCP zonder fit; met fit biedt men eerst `4♣`/`4♦`).
  - Elk ander `4SA` na fitbepaling is **RKCB `1430` azenvragen** (`5♣` = 1/4, `5♦` = 0/3, `5♥` = 2/5 zonder troefvrouw, `5♠` = 2/5 met troefvrouw).
- **Troefvrouw- & Herenvragen**:
  - Na `5♣` of `5♦` vraagt het eerstvolgende bod (niet de troefkleur) naar de **troefvrouw**: zonder troefvrouw biedt men de troefkleur; mét troefvrouw biedt men van onderaf de **laagste kleur waarin men een Heer heeft** (of `5SA` zonder buitenheer).
  - **`5SA` Herenvragen**: men biedt beurtelings van onderaf de **specifieke buitentroef-Heren** (`6♣`, `6♦`, `6♥`), of keert terug naar de troefkleur zonder verdere Heren.

### 7. Competitief na Eigen Opening & Verdedigend Bieden (`btv-verdediging-competitief`, `negatief-doublet`, `volgbieden`, `michaels-unusual-2sa`, `landy`, `lebensohl`)

- **Tegenpartij biedt tussen op onze opening**:
  - Na een **doublet** gelden alle eigen afspraken ongewijzigd (**system-on**), behalve **`XX` (redoublet)**: 10+ HCP, meestal zonder fit, gericht op straf.
  - Na een **kleurvolgbod** vervallen conventies: een **cuebid in de vijandelijke kleur** (`1♥ – (2♣) – 3♣` of `(1♣) – 1♥ – (pas) – 2♣`) toont **10+ HCP met 3+ troefsteun** (`2SA` is natuurlijk).
  - **Negatief Doublet t/m `4♥`**: gericht op bieden t/m `4♥` (ook na `1SA`, bijv. `1SA – (3♥) – X`); vanaf `4♠` en hoger is een doublet **strafgericht**.
  - **Inviteren met fit in competitie**: met vrije biedruimte (`1♠ – pas – 2♠ – (3♦)`) is het tussenliggende bod **`3♥` een manche-invite** voor `4♠`; zonder vrije biedruimte (`1♠ – pas – 2♠ – (3♥)`) is **`X` (doublet) de manche-invite** en is `3♠` om te spelen.
- **Tegenpartij opent**:
  - **Volgbiedingen**: op 1-niveau vanaf 8 HCP en 5+ kaart; op **2-niveau** vereist een volgbod een **6+ kaart óf minstens 14 HCP**; **zwakke sprongvolgbiedingen** (met `2SA`-kortheidsvraag); `1SA`-volgbod (15–18 HCP met stopper, **system-on**); `2SA`-volgbod over zwakke 2 (16–19 HCP met stopper, **system-on Niemeijer**).
  - **Michaels (Bridge TV-variant)**:
    - `2SA` toont **altijd 5–5 in de twee laagste ongeboden kleuren** (`♦+♥` na `1♣`, `♣+♥` na `1♦`, `♣+♦` na `1♥`/`1♠`).
    - `(1♣) – 2♣` en `(1♦) – 2♦` (alert): 5–5 in `♥` en `♠`.
    - **`(1♦) – 3♦`** (alert): 5–5 in de uiterste kleuren **`♣` en `♠`**.
    - `(1♥) – 2♥` en `(1♠) – 2♠` (alert): 5+ in de andere hoge kleur + 5+ in een lage kleur (`2SA` vraagt de lage kleur).
  - **Landy tegen `1SA`**:
    - `X` (alert): **eigen `1SA`-hand (16+ HCP)**, hierna **system-on** (Stayman & Jacoby transfers).
    - `2♣` (alert): **beide hoge kleuren** (vanaf 5–4 in `♥` en `♠`).
    - `2♦`, `2♥`, `2♠`: **echte éénkleurenspellen** (6+ kaart, niet gealerteerd).
    - `2SA` (alert): **beide lage kleuren** (5–5 `♣` en `♦`).
  - **Lebensohl na `(Zwakke 2) – X – (pas)`**:
    - `2SA` (alert) toont een **zwakke hand (0–7 HCP)** en verplicht de doubleerder `3♣` te bieden (om te passen of op 3-niveau af te zwaaien).
    - Direct op 3-niveau bieden (`3♣`/`3♦`/`3♥`/`3♠`) toont een **constructieve hand (8–11 HCP)**.

### 8. Uitkomen & Signaleren

- **Uitkomst tegen troefcontracten**: `1e / 3e / 5e` (`AH` sec = Heer; van series de hoogste).
- **Uitkomst tegen SA**: kleintje plaatje, `2e` van slechte kleuren, hoogste van (interne) series.
- **Aanloop / afwerp**: **laag = aan**, hoog = af.
- **Tellen (aantal)**: **laag = even**, hoog = oneven (**Lavinthal** bij een aftroever).

---

## Importeren in MyBridge

1. Open MyBridge en ga naar **Systeemkaart & Conventiebeheer**.
2. Klik op **Importeren (.json)**.
3. Selecteer het bestand `examples/bridge-tv/bridge-tv.json`.
4. Het profiel **Bridge TV Systeem (v1.12)** wordt gevalideerd en toegevoegd aan je eigen biedsystemen, klaar om te activeren voor NZ en/of OW.

Zie `CREDITS.md` in deze map voor auteursrechten en toestemming van Simon de Wijs & Tim Verbeek ([Bridgewijs.nl](https://www.bridgewijs.nl)).
