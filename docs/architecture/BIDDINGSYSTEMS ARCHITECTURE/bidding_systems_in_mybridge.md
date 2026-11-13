# Architectuur Biedsystemen in MyBridge (Doelsituatie)

**Status:** Doelarchitectuur (v1.0)  
**Doelmap:** `docs/architecture/BIDDINGSYSTEMS ARCHITECTURE/`  
**Scope:** Scheiding van bieddata en bied-engine, JSON-datamodel, 3-traps schakelmechanisme, opslag/distributie en de rol van het Biedsysteem Beheerscherm.

---

## 1. Kernprincipe: Data-gedreven Bieden

In de eindsituatie bevat de TypeScript-engine **geen hardcoded biedsystemen, conventies of lesbrief-uitzonderingen** meer. In plaats daarvan bestaat het biedsubsysteem uit een strikte scheiding tussen:

1. **Bied-Engine (TypeScript — Evaluatie & Resolutie):** Een generieke, deterministische regel-evaluator die een hand, biedverloop, positie en kwetsbaarheid toetst aan een actieve set JSON-regels.
2. **Bieddata (JSON — Regels, Families, Keuzes & Systemen):** Gestandaardiseerde, versieerbare JSON-bestanden die alle conventies (zoals NBB Biedermeijer Groen/Blauw, 5-kaart hoog, ACOL) én door gebruikers gemaakte systemen beschrijven.

> **Gouden regel:** Nieuwe conventies of systeemvarianten worden toegevoegd en beheerd als JSON-data; de engine wordt uitsluitend uitgebreid wanneer een nieuw *type conditie* (bijv. een specifieke verdelings- of controlecheck) nodig is.

---

## 2. Vierlagen-Architectuur

```text
+-----------------------------------------------------------------------+
| Laag 4: Gebruikerslaag (Browser-opslag + .json Import/Export)         |
|  - Gekloonde / eigen systemen                                         |
|  - Overrides (aan/uit per systeem, familie of individuele regel)      |
+-----------------------------------------------------------------------+
                                   |
                                   v (samengevoegd door Resolver)
+-----------------------------------------------------------------------+
| Laag 3: Systeemprofielen (src/data/bidding/systems/*.json)            |
|  - Recepten (bijv. NBB Biedermeijer Groen, 5-kaart hoog)              |
|  - Verwijst naar actieve families, familie-keuzes en regel-overrides  |
+-----------------------------------------------------------------------+
                                   |
                                   v
+-----------------------------------------------------------------------+
| Laag 2: Regel- & Familiebibliotheek (src/data/bidding/rules/*.json)   |
|  - Families (bijv. 1SA-opening, Stayman, Transfers, Muiderberg)       |
|  - Keuzes binnen families (bijv. 1SA-range 15-17 vs. 12-14)           |
|  - Atomaire BiedRegels (condities, bod, prioriteit, forcing, alert)   |
+-----------------------------------------------------------------------+
                                   |
                                   v
+-----------------------------------------------------------------------+
| Laag 1: Generieke Bied-Engine (src/engine/bidding/)                   |
|  - RuleResolver (bouwt actieve regelset voor NZ en OW)                |
|  - ConditionEvaluator (toetst hand + biedverloop aan condities)       |
|  - ExplanationBuilder (genereert transparante regel-uitleg + PAS-fallback) |
+-----------------------------------------------------------------------+
```

---

## 3. Uniform JSON-Datamodel

### 3.1 BiedRegel (`BiddingRule`)
Elke individuele biedafspraak is één JSON-object:

```json
{
  "id": "nbb-groen-1sa-open-15-17",
  "naam": "1SA Opening (15-17 punten)",
  "familieId": "opening-1sa",
  "keuzeGroep": "1sa-puntenrange",
  "keuzeOptie": "15-17",
  "prioriteit": 100,
  "standaardActief": true,
  "context": {
    "positie": ["1e", "2e", "3e", "4e"],
    "kwetsbaarheid": ["allen", "geen", "wij", "zij"],
    "biedverloopPatroon": "^(PAS)*$"
  },
  "condities": {
    "hcp": { "min": 15, "max": 17 },
    "verdeling": ["4333", "4432", "5332"],
    "maxLengteHoog": 5
  },
  "actie": {
    "bod": "1SA",
    "forcing": "niet-forcing",
    "alert": false,
    "uitleg": "Gebalanceerde hand met 15-17 plaatspunten."
  }
}
```

### 3.2 BiedFamilie (`BiddingFamily`)
Een familie groepeert bij elkaar horende regels en definieert eventuele keuzes (mutually exclusive opties):

```json
{
  "id": "opening-1sa",
  "naam": "1SA Opening & Bijbiedingen",
  "categorie": "Openingen",
  "beschrijving": "Standaard gebalanceerde 1SA-opening en antwoorden.",
  "standaardActief": true,
  "keuzes": [
    {
      "id": "1sa-puntenrange",
      "naam": "Puntenrange 1SA",
      "standaardOptie": "15-17",
      "opties": [
        { "id": "15-17", "label": "15–17 HCP (Standaard NBB)" },
        { "id": "12-14", "label": "12–14 HCP (Zwakke SA)" }
      ]
    }
  ]
}
```

### 3.3 BiedSysteem (`BiddingSystemProfile`)
Een systeem is een compacte configuratie (recept) boven op de regel- en familiebibliotheek:

```json
{
  "id": "nbb-biedermeijer-groen",
  "naam": "NBB Biedermeijer Groen",
  "bron": "ingebouwd",
  "actiefInSelector": true,
  "versie": "1.0.0",
  "beschrijving": "Standaard Nederlands 4-kaart hoog systeem volgens NBB Groen.",
  "actieveFamilies": [
    "openingen-1-kleur",
    "opening-1sa",
    "stayman",
    "jacoby-transfers",
    "zwakke-twee"
  ],
  "familieKeuzes": {
    "opening-1sa": { "1sa-puntenrange": "15-17" },
    "openingen-1-kleur": { "hoog-lengte": "4-kaart" }
  },
  "uitgeschakeldeRegelIds": [],
  "eigenRegels": []
}
```

---

## 4. Schakelmechanisme & Vangnet (Cascading Enable/Disable)

Wanneer een gebruiker ingebouwde systemen uitschakelt, families aanpast of een eigen systeem samenstelt, hanteert de `RuleResolver` een strikte, voorspelbare hiërarchie:

1. **Niveau 1 — Systeem-beschikbaarheid (`actiefInSelector`):**
   * Ingebouwde systemen kunnen worden verborgen/uitgeschakeld zodat alleen de gewenste systemen zichtbaar zijn bij het starten van een spel of toernooi.
   * **Validatieregel:** Er moet altijd minimaal één systeem actief blijven in de selector.
2. **Niveau 2 — Familie-schakelaar (`actieveFamilies`):**
   * Staat een familie uit in het systeemprofiel (bijv. `muiderberg`), dan worden **alle** regels met `familieId: "muiderberg"` uitgesloten.
3. **Niveau 3 — Familie-keuze (`familieKeuzes`):**
   * Alleen regels die passen bij de gekozen `keuzeOptie` (of regels zonder keuze-afhankelijkheid) blijven actief.
4. **Niveau 4 — Individuele regel-override (`uitgeschakeldeRegelIds` & `eigenRegels`):**
   * Specifieke ingebouwde regels kunnen worden uitgeschakeld.
   * Eigen regels (`eigenRegels`) van de gebruiker worden samengevoegd en krijgen bij gelijke condities voorrang via een hogere `prioriteit`.
5. **Deterministisch Vangnet (`PAS`-fallback):**
   * Als een gebruiker alle openings- of biedregels uitschakelt of een hand buiten alle geconfigureerde ranges valt, matcht er geen enkele regel en retourneert de engine altijd veilig **`PAS`** met de expliciete melding: *"Geen actieve biedregel van toepassing"*. De applicatie kan hierdoor nooit crashen op een onvolledig of leeg biedsysteem.

---

## 5. Opslag, Distributie & JSON-Bestandsbeheer

Om zowel centrale updates voor alle gebruikers als lokale aanpassingen zonder complexe serverinfrastructuur te ondersteunen, wordt een **2-laags opslagmodel** toegepast:

| Laag | Locatie | Eigenschappen | Gebruik |
| :--- | :--- | :--- | :--- |
| **1. Meegeleverde Basisdata** | `src/data/bidding/rules/*.json`<br>`src/data/bidding/systems/*.json` | Read-only voor de gebruiker; wordt meegestuurd met elke nieuwe release van MyBridge. | Officiële NBB-families, lesbriefregels en standaardsystemen. |
| **2. Gebruikerswerkruimte** | Browseropslag (`localStorage` / `IndexedDB`) | Blijft behouden tussen sessies; kan op elk moment worden teruggezet naar standaard. | Eigen gekloonde systemen, aan/uit-vinkjes en custom regels. |
| **3. Uitwisseling (Import/Export)** | `.json`-bestanden op schijf van gebruiker | Draagbaar tussen apparaten, browsers en bridgepartners; direct opneembaar in de repo. | Back-up van eigen systemen en delen met clubgenoten. |

* **Non-destructief bewerken:** Ingebouwde systemen worden nooit direct overschreven. Zodra een gebruiker een ingebouwd systeem wil aanpassen, maakt de UI automatisch een kloon (of bewaart uitsluitend de afwijkingen/overrides), zodat **"Herstel standaardwaarden"** altijd met één klik mogelijk blijft.

---

## 6. Rol en Functie van het Biedsysteem Beheerscherm

Het Biedsysteem Beheerscherm wordt dé **enige cockpit** tussen de gebruiker en de bied-engine (er bestaan geen losse of niet-gekoppelde instellingen meer):

1. **Systeemoverzicht & Beheer:**
   * Overzicht van alle ingebouwde en eigen systemen.
   * Acties per systeem: *Activeren/Deactiveren voor speeltafel*, *Dupliceren (Klonen)*, *Exporteren (.json)*, *Verwijderen* (alleen eigen systemen) of *Herstellen naar standaard*.
2. **Families & Keuzes Configurator:**
   * Boom- of accordeonweergave van alle biedfamilies (Openingen, Antwoorden, Volgbiedingen, Slem, Conventies).
   * Directe schakelaars (Aan/Uit) per familie en keuzemenu's voor familie-opties (bijv. 4-kaart vs. 5-kaart hoog, 1SA-range).
3. **Regel-inspector & Custom Regelbouwer:**
   * Inzien van elke onderliggende regel (inclusief condities, prioriteit, forcing-status en alert-tekst) en individueel in- of uitschakelen.
   * Gestructureerd formulier (en optionele JSON-weergave) om eigen regels toe te voegen binnen een familie.
4. **Live Testhand-Validator (Cruciaal voor vertrouwen):**
   * Een geïntegreerd testpaneel in het beheerscherm waarin de gebruiker een hand (en optioneel een biedverloop) kiest of willekeurig genereert, en direct ziet:
     * Welk bod de engine kiest volgens het geselecteerde systeem;
     * **Welke exacte regel** heeft gewonnen (ID, naam en prioriteit);
     * Welke andere regels ook matchten maar een lagere prioriteit hadden.