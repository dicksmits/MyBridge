# Post-Alpha Ontwikkelproject — Modulaire Eigen Conventies via JSON-Statements

## 1. Projectdoel & Visie
Na de eerste alpha-releases (`v0.302.0+`) krijgt **MyBridge** een uitbreidingslaag waarmee gebruikers **individuele bridge-conventies** (los van een compleet biedsysteem) kunnen definiëren, laden, testen en delen via een declaratieve set **JSON-statements**.

In plaats van dat elke conventie hard in TypeScript wordt vastgelegd of alleen als onderdeel van een volledig systeemkaart-profiel beschikbaar is, kan een speler één specifieke conventie (bijvoorbeeld *Stayman*, *Jacoby Transfers*, *Fourth Suit Forcing*, *Michaels Cuebid* of een eigen clubafspraak) toevoegen of overschrijven bovenop de bestaande biedengine.

---

## 2. Scope & Uitgangspunten

### Wat zit wel in dit project
- **Losstaande conventie-definitie:** Eén JSON-bestand of JSON-set beschrijft één conventie inclusief metadata (naam, beschrijving, auteur, versie), trigger-context, handvoorwaarden, aanbevolen bod, alertering en uitleg.
- **Onafhankelijk van systeemkaart:** Een gebruiker kan een losse JSON-conventie aan- of uitzetten zonder dat hij een compleet nieuw biedsysteem hoeft te bouwen.
- **Veilige integratie met bestaande biedengine:** JSON-regels worden met een duidelijke prioriteit geëvalueerd vóór (of naast) de standaard biedregels en vallen bij *geen match* altijd terug op de bestaande biedlogica.
- **Validatie & foutafhandeling:** Ongeldige JSON, onbekende biedingen of tegenstrijdige voorwaarden worden vóór activatie afgevangen met begrijpelijke meldingen in het Nederlands.
- **Opslag & beheer:** Gebruikers kunnen eigen JSON-conventies importeren/plakken, lokaal opslaan (`localStorage` op web / lokale app-opslag op desktop), in- en uitschakelen en exporteren.

### Wat valt bewust buiten fase 1 (MVP)
- Volledige vervanging van alle bestaande TypeScript-biedmodules door JSON.
- Visuele drag-and-drop flow-editor (eerst focussen op een robuuste JSON-evaluator, validator en import/test-paneel).
- Meerlaagse dynamische relay-bomen van 6+ biedrondes die complexe stateful geheugenstructuren vereisen.

---

## 3. Technische Architectuur & Bouwblokken

### 3.1 JSON Conventie-Schema (`ConventionDefinition`)
Een conventie bestaat uit:
- **Metadata:** `id`, `name`, `description`, `enabled`, `priority` (bepaalt voorrang bij overlappende triggers).
- **Regels (`rules[]`):**
  - `when` (context & voorwaarden):
    - `auctionSequence` / patroon van voorafgaande biedingen (inclusief wildcards zoals `"anyOpening"`, `"Pass"`, of specifieke biedingen).
    - `seatRole` (`opener`, `responder`, `overcaller`, `advancer`).
    - `vulnerability` (`any`, `none`, `we`, `they`, `both`).
    - `hcpMin` / `hcpMax` (High Card Points) en eventueel `totalPointsMin` / `totalPointsMax`.
    - `suitLength`: voorwaarden per kleur (`S`, `H`, `D`, `C`) of groep (`anyMajor`, `anyMinor`, `openedSuit`, `partnerSuit`), met `min` / `max`.
    - `balanced`: `true` / `false` (optioneel).
  - `then` (actie):
    - `bid`: geldig bridge-bod (bijv. `"2C"`, `"2D"`, `"3H"`, `"Pass"`, `"X"`).
    - `alert`: `true` / `false`.
    - `explanation`: uitleg voor alertering / spelanalyse.
    - `forcing`: `"none"` | `"one_round"` | `"game"` (optioneel).

### 3.2 Rule-Evaluator & Prioriteitslaag in `src/engine/`
- Nieuwe module (bijv. `src/engine/customConventionsEvaluator.ts`) die een hand + actuele biedgeschiedenis toetst aan alle actieve JSON-conventies.
- **Conflictafhandeling:**
  1. Sorteer actieve conventies op `priority` (hoog naar laag) en vervolgens op regelvolgorde binnen de conventie.
  2. Controleer eerst of het voorgestelde bod binnen de huidige veiling **legaal** is.
  3. Bij geen geldige match: val geruisloos terug op de standaard AI-biedlogica.

### 3.3 UI-onderdeel: Conventie-beheer & Live-tester
- Een compacte sectie in de instellingen of bied-configuratie van **MyBridge**:
  - JSON plakken of uploaden (`.json`) met directe schema-validatie.
  - Schakelaar per conventie (*Aan / Uit*) en verwijder-/exportknop.
  - **Mini-sandbox / testknop:** Test een gegeven hand (bijv. `♠ KJ84 ♥ Q95 ♦ A73 ♣ 842`) + biedverloop (`1SA – Pas`) en zie direct welk bod + uitleg de JSON-conventie kiest.

---

## 4. Fasering (Post-Alpha Roadmap)

| Fase | Omschrijving | Oplevering |
| :--- | :--- | :--- |
| **Fase 1: Schema & Evaluator** | Datamodel, JSON-validator, rule-evaluator in `src/engine/` en koppeling met de biedrobot + unit-tests. | Werkende engine-laag met test-conventies (bijv. Stayman & 4e kleur forcing). |
| **Fase 2: Beheer & Opslag UI** | UI voor importeren, valideren, opslaan, exporteren en in-/uitschakelen van losse JSON-conventies (web + desktop). | Gebruiker kan zelf JSON-conventies laden en tijdens het spelen gebruiken. |
| **Fase 3: Sandbox & Voorbeeld-bibliotheek** | Ingebouwde test-hand checker en 3–5 kant-en-klare JSON-sjablonen als startpunt voor gebruikers. | Laagdrempelige instap zonder dat gebruikers vanaf nul JSON hoeven te typen. |

---

## 5. Acceptatiecriteria
1. Een gebruiker kan een losse conventie in JSON-formaat toevoegen zonder een compleet biedsysteem te hoeven selecteren of aanpassen.
2. De biedrobot past het JSON-bod + alertering correct toe wanneer alle `when`-voorwaarden kloppen en het bod legaal is.
3. Wanneer geen enkele regel matcht (of wanneer de conventie uit staat), werkt het bestaande biedgedrag van MyBridge zonder regressies.
4. Ongeldige JSON of ongeldige bridge-biedingen veroorzaken nooit een crash tijdens het spelen, maar geven duidelijke validatiefeedback.
5. Alle bestaande en nieuwe unit-tests (`npm test`) slagen.
