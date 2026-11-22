# Backlog: Biedsysteem & Conventies (`TODO_CONVENTIES.md`)

Dit document bevat de wensenlijst voor losse biedconventies en biedsysteem-uitbreidingen.

## Implementatie-standaard per conventie
Elke nieuw toegevoegde conventie wordt altijd opgeleverd met:
1. **Bied-engine (`src/engine/bidding/`):** Openen, antwoorden en vervolgbiedingen (inclusief positie- en kwetsbaarheidsregels).
2. **Systeemkaart & Conventiebibliotheek:** Een toggle (aan/uit) in het biedsysteembeheer en weergave op de systeemkaart-PDF.
3. **Volledige meertaligheid (`NL` / `EN` / `FR` — Grondregel B16):** Namen, tooltips, bieduitleg aan tafel en systeemkaartteksten (`N/O/Z/W` & `SA` in NL · `N/E/S/W` & `NT` in EN · `N/E/S/O` & `SA` in FR).
4. **Tests:** Unit-tests voor zowel ingeschakelde als uitgeschakelde status.

---

## 1. Openingsconventies

### Gambling 3SA (Gambling 3NT)
- **Status:** Open
- **Doel:** Een `3SA`-opening tonen als een dichte 7- of 8-kaart lage kleur (`♣` of `♦`) zonder controle (Aas of Heer) in de nevenkleuren.
- **Voorwaarden:**
  - *1e / 2e hand:* Dichte 7- of 8-kaart `♣` of `♦` (minimaal `A H V B x x x`), geen Aas of Heer buiten de lange kleur (max. 10–11 HCP).
  - *3e / 4e hand (optioneel instelbaar of standaard ruimer):* Mag een enkele bijwaarde (Heer of Vrouw) bevatten.
- **Antwoorden van partner:**
  - `Pas` = wil `3SA` spelen (heeft dekking in de andere drie kleuren).
  - `4♣` = *pass-or-correct* (partner past met `♣` of corrigeert naar `4♦` met `♦`).
  - `4♦` = Aasvraag / sleminteresse (opener biedt zijn eventuele renonces/stoppers of herhaalt zijn kleur op 5-niveau).
  - `4♥` / `4♠` = natuurlijk en om te spelen.

---

## 2. Competitieve Conventies (na tussenbieden / doublet)

### Truscott (Jordan 2SA)
- **Status:** Open
- **Doel:** Na een `1♥`- of `1♠`-opening van partner gevolgd door een **informatiedoublet** van de tegenstander, toont een sprong naar **`2SA`** een inviterende of sterkere hand (10+ HCP) met goede **troefsteun** (minimaal 4-kaart steun bij 5-kaart hoog, of sterke 3+/4-kaart steun).
- **Biedverloop:** `1♥ / 1♠` — `(Doublet)` — **`2SA`** (gealerteerd).
- **Gevolgen voor overige antwoorden na doublet:**
  - `Redoublet` toont 10+ HCP **zonder** goede troefsteun (strafgericht / eigen kracht).
  - Enkele verhoging (`2♥` / `2♠`) is constructief/zwak (ca. 6–9 HCP).
  - Sprongverhoging (`3♥` / `3♠`) is zuiver preëmptief (4-kaart steun, < 6 HCP).
- **Vervolgbiedingen van opener na `2SA`:**
  - `3♥` / `3♠` = minimum opening, niet-inviterend (sign-off).
  - `3♣` / `3♦` = nieuwe kleur / trialbid (manche-interesse).
  - `4♥` / `4♠` = accepteert de uitnodiging (manche).

---

## 3. Kandidaat-conventies voor later (nog nader te specificeren)
- [ ] **Landy / Cappelletti / Multi-Landy** (verdediging tegen `1SA`-opening van tegenstanders)
- [ ] **Drury** (na `1♥` / `1♠` in 3e of 4e hand door een gepaste partner)
- [ ] **Niemeijer / Puppet Stayman** (na `2SA`-opening)
- [ ] **4e kleur forcing** (mancheforcing na drie geboden kleuren)