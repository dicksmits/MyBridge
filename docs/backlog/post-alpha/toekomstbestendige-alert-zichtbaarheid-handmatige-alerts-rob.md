## Roadmap-item: Toekomstbestendige Alert-zichtbaarheid & Handmatige Alerts (Robotpartner + Menselijke Spelers)

### 1. Probleem & Oplossing

#### Huidig probleem
In de huidige bied-UI worden alleen alerts van de tegenpartij getoond. Daardoor ziet de speler **geen alerts of conventie-uitleg van zijn eigen AI-robotpartner**, terwijl de speler tijdens het bieden wél moet kunnen zien wanneer de robotpartner een conventioneel bod doet (zoals *Stayman*, *Jacoby Transfer* of *4e kleur forcing*).

#### Oplossing (nu werkend + klaar voor meerdere menselijke spelers)
We vervangen het huidige filter (*"alleen tegenstanders alerteren"*) door één centrale, rolbewuste beslisregel (`magAlertZien`) in combinatie met ondersteuning voor zowel automatische robot-/systeemkaart-alerts als handmatige alerts door een menselijke speler:

1. **AI-robot als bieder (partner én tegenstanders):**
   - Alerts en uitleg van **alle AI-robots** zijn altijd zichtbaar voor de menselijke speler, zowel bij de tegenpartij als bij de eigen robotpartner.
2. **Menselijke speler als bieder (toekomstige multiplayer / pass-and-play):**
   - **Menselijke tegenstander → kijker:** Alert + uitleg zijn zichtbaar (conform bridge-regels).
   - **Menselijke partner → kijker:** Alert + uitleg van een *menselijke* partner zijn standaard **verborgen** (voorkomt ongeoorloofde informatie als partner een afspraak vergeet), behalve wanneer een expliciete **Oefen-/Lesmodus** actief is.
   - **De bieder zelf:** Ziet een eigen statusbadge (*"Gealerteerd voor tegenstanders"*) zonder geheime hints.
3. **Handmatig alerteren in `BiddingBox`:**
   - Een menselijke speler kan vóór het bevestigen van een bod een `Alert`-knop inschakelen (met optioneel kort uitlegveld) om eigen afspraken of ongebruikelijke biedingen netjes voor de tegenstanders te alerteren.

---

### 2. Uitvoeringsprompt (voor AI Studio-sessie)

```markdown
# Sessie [NUMMER] — Toekomstbestendige Alert-zichtbaarheid (Robotpartner & Menselijke Spelers)

## 1. Context & Doel
In **MyBridge** worden alerts en conventie-uitleg in de biedgeschiedenis nu alleen getoond voor de tegenstanders. Daardoor ziet een menselijke speler geen alerts van zijn **eigen AI-robotpartner**. Daarnaast moet de alert-logica direct voorbereid zijn op situaties waarin meerdere **menselijke spelers** aan tafel zitten (multiplayer / pass-and-play).

## 2. Functionele Specificatie

### A. Centrale zichtbaarheidsregel (`magAlertZien`)
Implementeer één centrale helperfunctie in de biedlogica/UI (bijv. `src/engine/alertVisibility.ts` of `src/ui/utils/alertVisibility.ts`) die op basis van `kijkendeSpeler`, `bieder` en `isOefenModus` bepaalt of een alert en uitleg getoond worden:
- **`bieder.isBot === true` (AI-robot):** Altijd `true` voor menselijke kijkers (zowel voor robot-tegenstanders als voor de eigen robotpartner).
- **`bieder.isBot === false` (Mens) & zelfde speler (`bieder.seat === kijkendeSpeler.seat`):** Toon alleen een bevestigingsbadge dat het bod voor de tegenstanders is gealerteerd.
- **`bieder.isBot === false` (Mens) & tegenpartij:** Altijd `true`.
- **`bieder.isBot === false` (Mens) & partner:** `false` in standaardmodus (conform bridge-regels tegen ongeoorloofde informatie), `true` alleen als `isOefenModus === true`.

### B. UI-aanpassingen in Biedgeschiedenis & `BiddingBox`
1. **Biedgeschiedenis (`AuctionTable` / `BidHistory`):**
   - Verwijder de oude check die alerts van eigen lijn (`Noord`/`Zuid`) standaard onderdrukt.
   - Gebruik `magAlertZien(...)` om de alert-markering en tooltip/popover-uitleg weer te geven.
   - Maak visueel helder onderscheid (subtiel label of kleuraccent) tussen een alert van je **partner-robot** en van de **tegenstanders**.
2. **Handmatige Alert-toggle in `BiddingBox` (voor menselijke spelers):**
   - Voeg een compacte toggle-knop **Alert** toe in de `BiddingBox` (plus een optioneel compact tekstveld voor korte uitleg) die een menselijke speler kan aanklikken voordat hij een bod bevestigt.
   - Reset de `Alert`-toggle automatisch nadat het bod is geplaatst.
   - Bewaar de alert-vlag (`alert: boolean`), uitleg (`alertText?: string`) en bron (`"system" | "manual"`) bij het bod in de veilingstatus.

## 3. Acceptatiecriteria
1. Tijdens het spelen met een AI-robotpartner ziet de menselijke speler direct de alert-badge en conventie-uitleg wanneer de robotpartner een gealerteerd bod doet (bijv. Stayman, Transfer, 4e kleur forcing).
2. Alerts van robot-tegenstanders blijven ongewijzigd zichtbaar.
3. Bij een menselijke partner wordt diens alert in standaardmodus verborgen voor de partner, en in oefenmodus wel getoond.
4. Een menselijke speler kan in de `BiddingBox` handmatig een bod alerteren met optionele uitleg.
5. Unit-tests dekken alle combinaties van `magAlertZien` (robotpartner, robot-tegenstander, mens-partner, mens-tegenstander, oefenmodus) en `npm test` slaagt volledig.
```
