# Conventie-Inventarisatie & Modulaire Response Tree Architectuur

**Sessie:** 89  
**Datum:** 2026-11-09  
**Wettelijke kaders:** WBF Laws of Duplicate Bridge 2017: Law 18B (Calls Permitted), Law 18E (Rank of the Denominations), Law 40 (Partnership Understandings), Law 40B.

---

## 1. Overzicht Modulaire Biedconventies

In MyBridge zijn alle actieve biedconventies gemigreerd naar het modulaire ontwerppatroon (`ModulaireConventie` met `appliesTo`, `evaluate` en `responseTree`). Dit garandeert uniforme verwerking, contextuele activatie en volledige testbaarheid.

Onderstaande inventarisatielijst geeft een exact overzicht van alle geregistreerde actieve modulaire conventies in het systeem (`ALLE_MODULAIRE_CONVENTIES` uit `src/engine/conventions/index.ts`).

---

## 2. Inventarisatielijst van Actieve Modulaire Conventies

### 2.1 Stayman 2♣ (`stayman`)

* **ID / Naam:** `stayman` | Stayman 2♣
* **Categorie:** `sa_antwoorden`
* **Status:** Actief (ingeschakeld in Biedermeijer Rood, SAYC, Acol)
* **Wettelijke basis:** WBF Law 40 (Partnership Understandings)
* **Trigger (`appliesTo`):**
  - *Responder:* Partner opende 1SA en responder heeft nog niet geboden (eerste antwoord), zonder vijandelijk tussenbod.
  - *Opener:* Opener opende 1SA en partner bood 2♣ (herbieding na Stayman).
* **Response Tree (`responseTree`):**
  1. `stayman_vraagbod` (Responder): Biedt **2♣** met $\ge 8$ HCP en minimaal één 4-kaart hoog (♠/♥), max 4-kaart hoog (prioriteit: 100).
  2. `stayman_antwoord_harten` (Opener): Antwoordt **2♥** met $\ge 4$-kaart harten (mogelijk ook 4-kaart schoppen) (prioriteit: 130).
  3. `stayman_antwoord_schoppen` (Opener): Antwoordt **2♠** met $\ge 4$-kaart schoppen en $< 4$-kaart harten (prioriteit: 129).
  4. `stayman_antwoord_geen_hoog` (Opener): Antwoordt **2♦** bij afwezigheid van een 4-kaart hoog (prioriteit: 125).

---

### 2.2 Jacoby Transfers 2♦ / 2♥ (`jacoby_transfers`)

* **ID / Naam:** `jacoby_transfers` | Jacoby Transfers (2♦ / 2♥)
* **Categorie:** `sa_antwoorden`
* **Status:** Actief (ingeschakeld in Biedermeijer Rood, SAYC, Acol)
* **Wettelijke basis:** WBF Law 40 (Partnership Understandings)
* **Trigger (`appliesTo`):**
  - *Responder:* Partner opende 1SA en responder heeft nog niet geboden (eerste antwoord), zonder vijandelijk tussenbod.
  - *Opener:* Opener opende 1SA en partner bood 2♦ of 2♥ (acceptatie na transfer).
* **Response Tree (`responseTree`):**
  1. `jacoby_transfer_harten` (Responder): Biedt **2♦** (alert: true) met $\ge 5$-kaart harten (prioriteit: 105).
  2. `jacoby_transfer_schoppen` (Responder): Biedt **2♥** (alert: true) met $\ge 5$-kaart schoppen (prioriteit: 105).
  3. `jacoby_accept_harten` (Opener): Accepteert verplicht met **2♥** op partner's 2♦ transfer (prioriteit: 130).
  4. `jacoby_accept_schoppen` (Opener): Accepteert verplicht met **2♠** op partner's 2♥ transfer (prioriteit: 130).

---

### 2.3 Informatiedoublet / Takeout Double (`informatiedoublet`)

* **ID / Naam:** `informatiedoublet` | Informatiedoublet (Takeout Double)
* **Categorie:** `verdediging`
* **Status:** Actief (ingeschakeld in Biedermeijer Rood, SAYC, Acol)
* **Wettelijke basis:** WBF Law 18B (Doubles) & Law 40
* **Trigger (`appliesTo`):**
  - Tegenstander links/opener opende op 1-hoogte in een kleur, partner doubleerde (X), en RHO paste.
* **Response Tree (`responseTree`):**
  1. `sterk_12plus` (Responder): Direct manchebod (**4♥/4♠** bij 4+ kaart hoog, of **3SA** met stopper) met 12+ HCP (prioriteit: 122).
  2. `constructief_9_11` (Responder): Sprongbod in langste ongeboden kleur of 1SA/2SA met stopper met 9–11 HCP (prioriteit: 121).
  3. `zwak_0_8` (Responder): Langste ongeboden kleur op het laagst beschikbare legale niveau met 0–8 HCP (verplicht bod, passen verboden) (prioriteit: 120).

---

### 2.4 Tweekleurenpakket / Muiderberg (`muiderberg`, legacy bridge `tweekleuren`)

* **ID / Naam:** `muiderberg` | Muiderberg Conventie (`2♥` / `2♠`) (legacy-export `FAMILIE_TWEEKLEUREN` metadata-only brug naar `muiderberg`)
* **Categorie / Exclusieve groep:** `openings` | `exclusieveGroep: "twee-openingen"` (sluit `zwakke-twee`, `zwakke-twee-5-6-ogust` en `multi-2d` wederzijds uit)
* **Status:** Vrij inschakelbare conventie-module (`standaardActief: false`); meertalig (`nl`, `en`, `fr`)
* **Wettelijke basis:** WBF Law 40B (Special Partnership Understandings) & NBB-standaard Muiderberg
* **Volledige specificatie:** Zie `docs/specs/22_MUIDERBERG_CONVENTIE.md`
* **Response Tree (`src/data/bidding/rules/muiderberg.json`):**
  1. `muiderberg_2h` / `muiderberg_2s` (Opener): Biedt **2♥** / **2♠** (`alert: true`) met exact 5-kaart `♥`/`♠` (andere hoge kleur ≤ 4), 4+ minor (`♣`/`♦`), `6–10 HCP` en `Zar ≤ 25` (prioriteit: 86).
  2. `muiderberg_resp_2sa` (Responder): Biedt **2SA** (`alert: true`, mancheforcing vraagbod) met `15+ HCP` (prioriteit: 110).
     - Herbieding opener (Schema A): `3♣` (`alert: true`, forcing 1 ronde) = minimum (`6–7 HCP`), onbekende lage kleur (`3♦` vraagt alsnog de kleur; `3♥`/`3♠` is NF sign-off bij 15–16 HCP); `3♦` (`alert: true`) = maximum (`8–10 HCP`) met `4+ ♦`; `3♥` (`alert: true`) = maximum (`8–10 HCP`) met `4+ ♣` (zowel na `2♥` als `2♠`). Bij `4-4` `♣/♦`: `sterksteLageKleur` kiest sterkste vierkaart, bij gelijke HCP `♦` boven `♣`.
  3. `muiderberg_resp_4h` / `muiderberg_resp_4s` (Responder): Direct eindbod **4♥**/**4♠** (`non-forcing`) met `11–14 HCP` (`3+` steun) of distributionele fit (`7–10 HCP` met `4+`, `0–14 HCP` met `5+`) (prioriteit: 105).
  4. `muiderberg_resp_3h` / `muiderberg_resp_3s` (Responder): Preëmptieve verhoging **3♥**/**3♠** (`non-forcing`) met `0–10 HCP` en `3+` troeven (prioriteit: 100).
  5. `muiderberg_resp_3s_na_2h` / `muiderberg_resp_3h_na_2s` / `muiderberg_resp_3d_na_2h` / `muiderberg_resp_3d_na_2s` (Responder): Natuurlijk op 3-niveau (`non-forcing`) met goede `6+`-kaart (`minHonneurs: 2`) en `6–14 HCP` (prioriteit: 96–97).
  6. `muiderberg_resp_3c_na_2h` / `muiderberg_resp_3c_na_2s` (Responder): Biedt **3♣** (`alert: true`, pass-of-corrigeer) met `0–10 HCP`, ≤ 2 in openaars hoge kleur en ≥ `3-3` in `♣/♦` (prioriteit: 95). Openaar past met `♣` (`sterksteLageKleur: "klaveren"`) of corrigeert naar `3♦` met `♦` (`sterksteLageKleur: "ruiten"`).

---

### 2.5 Slemconventies / RKC Blackwood (`slemconventies`)

* **ID / Naam:** `slemconventies` | Slemconventies (RKC Blackwood)
* **Categorie:** `slemconventies`
* **Status:** Actief (ingeschakeld in Biedermeijer Rood, SAYC, Acol)
* **Wettelijke basis:** WBF Law 40 (Partnership Understandings)
* **Trigger (`appliesTo` / `isBlackwoodSituation`):**
  - Partner heeft een kleurbod gedaan op niveau 1–3, en speler bezit $\ge 14$ HCP.
  - *Aangescherpt (Sessie 89):* Op 1-niveau is 4SA uitsluitend toegestaan na een bewezen fit (`context.eigenVorigBod?.kleur === partnerBod.kleur`). Hiermee wordt voorkomen dat een standaard 1-over-1 antwoord (bijv. 1♦ na 1♣) onterecht 4SA Blackwood uitlokt.
* **Response Tree (`responseTree`):**
  1. `rkc_blackwood_4sa` (Vraager): Biedt **4SA** (alert: true) als azen/keycard vraagbod na bewezen fit (prioriteit: 120).

---

### 2.6 De Vierde Kleur / Fourth Suit Forcing (`vierde_kleur`)

* **ID / Naam:** `vierde_kleur` | De Vierde Kleur (Mancheforcing Wachtbod)
* **Categorie:** `overig`
* **Status:** Actief (geregistreerd in `ALLE_MODULAIRE_CONVENTIES`)
* **Wettelijke basis:** WBF Law 40B (Special Partnership Understandings) & Law 18E (Rank of the Denominations), NBB Biedermeijer Blauw Lesbrief 2
* **Trigger (`appliesTo`):**
  - Exact drie verschillende kleuren zijn ongestoord natuurlijk geboden door de partnercombinatie (zonder Sans Atout en zonder vijandelijke biedingen).
  - Zowel actief voor de responder (biedt de 4e kleur) als voor de opener (antwoordt via de response tree na het 4e kleurbod).
* **Response Tree (`responseTree`):**
  1. `vierde_kleur_vraagbod` (Responder): Biedt de vierde ongeboden kleur op het laagst beschikbare niveau (alert: true, kunstmatig mancheforcing wachtbod) met $\ge 10$ HCP (prioriteit: 100).
  2. `vierde_kleur_antw_3krt_steun` (Opener Prioriteit 1): Toont 3-kaart steun in partner's eerste kleur (niveau 2 of 3 conform Law 18E rangorde) (prioriteit: 90).
  3. `vierde_kleur_antw_sa_stopper` (Opener Prioriteit 2): Biedt 2SA of 3SA met een betrouwbare stopper in de vierde kleur (`heeftStopperInKleur`) (prioriteit: 80).
  4. `vierde_kleur_antw_extra_lengte` (Opener Prioriteit 3): Herhaalt eigen openingskleur met 6+ kaart of tweede kleur met 5-5 (prioriteit: 70).

---

### 2.7 NBB Herbieding van de Openaar (`nbb_opener_herbieding`)

* **ID / Naam:** `nbb_opener_herbieding` | NBB Herbieding van de Openaar
* **Categorie:** `overig`
* **Status:** Actief (ingeschakeld in Biedermeijer Rood, NBB Biedermeijer Groen 1)
* **Wettelijke basis:** WBF Law 18E (Rank of the Denominations) & Law 40B (Special Partnership Understandings), NBB Biedermeijer Groen Lesbrief 1
* **Trigger (`appliesTo` / `analyseerOpenerHerbiedingSituatie`):**
  - Opener heeft geopend op 1-niveau in een kleur (`openingsBod.niveau === 1`), partner antwoordde (1-over-1, 2-over-1, 1SA of major fitsteun), en de tegenstanders hebben niet tussengeboden (`!context.isCompetitief`).
* **Response Tree (`responseTree`):**
  1. `nbb_opener_trialbod` (Opener): Biedt 3-niveau zijkleur als **trialbod** (manche-invitatie na 2-major fitsteun) met 15–17 HCP en 4+ zijkleur (prioriteit: 110).
  2. `nbb_opener_reverse` (Opener): Biedt 2-niveau hogere rang zijkleur als **reversebod** (alert: true, 16+ HCP, 5+ kaart openingskleur, 4+ kaart hogere zijkleur, 1-ronde forcing) (prioriteit: 105).
  3. `nbb_opener_fit_steun` (Opener): Biedt fitsteun met 4-kaart fit in responder's kleur:
     - 12–14 HCP (Minimum): Steun op 2-niveau (prioriteit: 100).
     - 15–17 HCP (Medium): Sprongsteun op 3-niveau (prioriteit: 100).
     - 18–19 HCP (Maximum): Directe manchesteun op 4-niveau (prioriteit: 100).
  4. `nbb_opener_sa_herbieding` (Opener): Herbiedingen in Sans Atout:
     - 12–14 HCP (Minimum): Herbiedt 1SA (of past na 1SA bijbod) bij evenwichtige hand.
     - 18–19 HCP (Maximum): Sprongherbieding 2SA bij evenwichtige hand.

---

### 2.8 Verdediging tegen Multi & Muiderberg (`verdediging-multi-muiderberg`)

* **ID / Naam:** `verdediging-multi-muiderberg` | Verdediging tegen Multi & Muiderberg (NBB Biedermeijer Rood 3)
* **Categorie:** `overcalls` (`standaardActief: false`)
* **Status:** Actief als vrij inschakelbare JSON-conventiefamilie (`src/data/bidding/rules/verdediging-multi-muiderberg.json`, meertalig `nl`/`en`/`fr`)
* **Wettelijke basis:** WBF Law 40 (Partnership Understandings), NBB Biedermeijer Rood lesbrief 3
* **Response Tree (`src/data/bidding/rules/verdediging-multi-muiderberg.json`):**
  1. **Tegen Multi `2♦` (Direct):**
     - `Doublet` (`vmm-multi-direct-x`, Alert): Dubbelzinnig — Variant (a) `13–15 HCP` gebalanceerd (doubleerder past na enkelvoudig kleurantwoord: `vmm-multi-rebid-x-pas-13-15`) of Variant (b) `19+ HCP` elke verdeling (herbiedt na antwoord). Partner kan **`2SA` (Alert, mancheforcing relay 12+ HCP)** bieden (`vmm-multi-antw-x-2sa-relay`), waarna doubleerder zijn 4-kaarten van onderaf toont (`3♣` → `3♦` → `3♥` → `3♠`).
     - `2♥`/`2♠` (`vmm-multi-direct-2h`/`-2s`): Goede `5+` kaart (`minHonneurs: 2`), `12–15 HCP`, niet forcing.
     - `2SA` (`vmm-multi-direct-2sa`): `16–18 HCP` `(semi-)gebalanceerd` (met Niemeijer/Stayman `3♣`-vervolg).
     - `3♣`/`3♦` (`vmm-multi-direct-3c`/`-3d`): `6+` kaart (`minHonneurs: 2`), `15–18 HCP`, invite voor `3SA`.
     - `3♥`/`3♠` (`vmm-multi-direct-3h`/`-3s`): `6+` kaart (`minHonneurs: 2`), `15–18 HCP`, invite voor manche.
     - `3SA` (`vmm-multi-direct-3sa`): Om te spelen (`6+` dichte lage kleur + twee zijkleuren gestopt).
  2. **Tegen Multi `2♦` (4e Hand & Uitpaspositie):**
     - Na `2♦ – pas – 2♥ – ?` (`vmm-multi-4e-hand-x-na-2h`) / `2♦ – pas – 2♠ – ?` (`vmm-multi-4e-hand-x-na-2s`): Informatiedoublet met korte `♥` resp. korte `♠`.
     - In uitpaspositie (`2♦ – pas – 2♥/2♠ – pas – pas – ?`, `vmm-multi-uitpas-x-na-2h`/`-2s`): Heropeningsdoublet (`10–15 HCP` met korte `♥`/`♠`), door partner om te zetten in straf door te passen (`vmm-multi-uitpas-strafpas-2h`/`-2s`).
  3. **Tegen Muiderberg `2♥` / `2♠` (Direct & 4e Hand):**
     - `Doublet`: Informatiedoublet op de hoge kleur, `13–15 HCP` direct (`vmm-muid-direct-x-2h`/`-2s`) en `10–15 HCP` in 4e hand (`vmm-muid-4e-hand-x-2h`/`-2s`).
     - `2SA` (`vmm-muid-2sa-na-2h`/`-2s`): `16–18 HCP` `(semi-)gebalanceerd` met stop in de geopende hoge kleur (+ Niemeijer/Stayman `3♣`).
     - `3SA` (`vmm-muid-3sa-na-2h`/`-2s`): Om te spelen (lange dichte lage kleur + stop in de geopende hoge kleur).
     - `3♣`/`3♦`/`3♥`/`3♠` volgbod (`vmm-muid-volgbod-*`): Gezonde hand (`12–16 HCP`) met goede `6+` kaart (`minHonneurs: 2`), niet forcing.
     - `Cue-bod` `3♥` over `2♥` / `3♠` over `2♠` (`vmm-muid-cue-3h-na-2h`/`-3s-na-2s`, Alert): Zeer sterke hand (`17+ HCP`), mancheforcing, zonder 4-kaart in de andere hoge kleur.

---

## 3. Integratie in de Biedmotor (`src/engine/biddingEngine.ts`)

De evaluatievolgorde in `kiesBieding(hand, context, opties, systeem)` is gestroomlijnd:
1. **Modulaire Conventies:** `evalueerModulaireConventies(hand, context, systeem.families)` evalueert de actieve modulaire conventies op basis van hun `appliesTo` triggers en `evaluate` / `responseTree` functies in `ALLE_MODULAIRE_CONVENTIES` (waar `NBB_OPENER_HERBIEDING_CONVENTIE` prioriteit heeft vóór `BLACKWOOD_CONVENTIE`).
2. **Conventiefamilies Fallback:** Evalueert eventuele overige conventieregels.
3. **Natuurlijke Biedmotor Fallback:** Valt terug op de natuurlijke biedlogica (`beoordeelNatuurlijkeOpening`, `bepaalAntwoordOpOpening`, `bepaalVolgbod`, `bepaalCompetitiefBod`).
