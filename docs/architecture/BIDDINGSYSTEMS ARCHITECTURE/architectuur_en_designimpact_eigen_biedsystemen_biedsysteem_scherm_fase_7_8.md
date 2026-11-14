# Architectuur- en Designimpact — Eigen Biedsystemen & Biedsysteem-scherm (Fase 7–8)

**Datum:** 14 november 2026  
**Status:** Ontwerp / Voorbereiding Sessie 129 & 130  

---

## 1. Context & Doelstelling

Na succesvolle afronding van Sessie 128 (Fase 1–6) draait de volledige biedengine op een zuivere, declaratieve JSON-architectuur (`src/data/bidding/` en `jsonBiddingEngine.ts`) waarin alle legacy-code is gesaneerd. De opgeschoonde basis biedt een stabiel fundament voor de volgende ontwikkelingsfase.

De focus van **Fase 7** en **Fase 8** verschuift naar de gebruikerslaag en de flexibiliteit van de biedsystemen. De doelstellingen zijn als volgt gedefinieerd:

- **Gebruikersbeheer van Biedsystemen:** Het ondersteunen van functionaliteit om eigen biedsystemen aan te maken, te klonen, aan te passen en te onderhouden.
- **Geïsoleerde Datastorage:** Opslag van gebruikerssystemen buiten de development tree, volledig gescheiden van de Git-repository en de productie-buildbundel.
- **Vernieuwde UI/UX (`ConventionManagerView`):** Een begrijpelijk en gestructureerd Biedsysteem-scherm op basis van functionele bruglogica en een overzichtelijke systeemkaart-indeling, ter vervanging van de technische weergave op basis van regel-ID's.
- **Paar-specifieke Systeemprofielen:** Ondersteuning voor gescheiden systeemprofielen per paar of lijn (Noord-Zuid versus Oost-West) binnen de speelsimulatie.

---

## 2. Architectuurimpact (Data, Opslag & Engine)

### 2.1 Scheiding tussen Ingebouwde Sjablonen en Gebruikerssystemen

Om de integriteit van de applicatie te garanderen, wordt een strikt onderscheid gemaakt tussen statische basissjablonen en dynamische gebruikerssystemen:

- **Ingebouwde Basisprofielen:** Systemen zoals *Biedermeijer Groen*, *Biedermeijer Blauw* en *ACOL* blijven als onveranderlijke, alleen-lezen (read-only) JSON-bestanden aanwezig binnen de applicatiecode (`src/data/bidding/systems/`).
- **Gebruikerssystemen:** Eigen systemen van de gebruiker worden nooit in de broncode-tree opgeslagen. Het beheer vindt plaats op twee niveaus:
  1. **Runtime-opslag:** Directe opslag in de browseromgeving via `localStorage` / `IndexedDB` met behulp van een toegewijde `UserBiddingSystemStore`. Deze store faciliteert versiebeheer en automatische schema-migraties.
  2. **Bestandsgebaseerde opslag:** Externe opslag buiten de development tree via JSON-export- en importfunctionaliteit. Dit stelt gebruikers in staat om back-ups te maken, systemen uit te wisselen met bridgepartners en instellingen te behouden bij applicatie-updates.

### 2.2 Datamodel & Uitbreiding `BiedSysteemProfiel`

Het bestaande JSON-profiel (`BiedSysteemProfiel`) wordt uitgebreid met specifieke metadata voor beheer en ondersteuning van delta-opslag:

| Veldnaam | Type | Omschrijving |
| :--- | :--- | :--- |
| `bronSysteemId` | `string` *(optioneel)* | Verwijzing naar het oorspronkelijke basissysteem waarvan dit profiel gekloond is (noodzakelijk voor herstel naar standaardwaarden). |
| `isReadOnly` / `isStandaard` | `boolean` | Vlag die het onderscheid aangeeft tussen gebundelde systeem-sjablonen en door de gebruiker bewerkbare profielen. |
| `schemaVersie` | `number` | Versie-indicator van de datastructuur ten behoeve van veilige import/export en automatische runtime-validatie. |
| `laatstGewijzigd` | `string` *(ISO-8601)* | Tijdstempel van de laatste bewerking voor versiecontroles en synchronisatie. |
| `ruleOverrides` | `Record<string, Partial<BiedRegel>>` | Delta-opslag van regel-aanpassingen (bijv. puntenranges `minHcp`/`maxHcp`, kaartlengtes of beschrijvingen) bovenop `ALLE_BASIS_REGELS`. |
| `customRules` | `Array<BiedRegel>` | Volledig nieuw gedefinieerde regels die door de gebruiker aan het systeem zijn toegevoegd. |

### 2.3 Engine-aanpassing: Context per Lijn / Paar (NZ vs. OW)

De `jsonBiddingEngine` ondersteunt niet langer uitsluitend één enkel globaal actief systeem, maar schakelt over naar een dynamische context op basis van de speellijn:

```text
                  +-----------------------------------+
                  |   Speeltafel Context (Bieding)   |
                  +-----------------------------------+
                                    |
          +-------------------------+-------------------------+
          |                                                   |
          v                                                   v
+-------------------+                               +-------------------+
|   Noord / Zuid    |                               |    Oost / West    |
+-------------------+                               +-------------------+
|  systeemNZ        |                               |  systeemOW        |
|  (bijv. Eigen     |                               |  (bijv. Standaard |
|   Systeem V1)     |                               |   Biedermeijer)   |
+-------------------+                               +-------------------+
          |                                                   |
          +-------------------------+-------------------------+
                                    |
                                    v
                  +-----------------------------------+
                  |  bepaalBieding(hand, veiling, ctx)|
                  +-----------------------------------+
                                    |
                                    v
                  +-----------------------------------+
                  |  BiedHerkomst & BiedAnalyse Output|
                  +-----------------------------------+
```

1. **Contexttoewijzing:** De speltafel-state beheert twee actieve systeemkoppelingen: `systeemNZ` en `systeemOW`.
2. **Dynamische Evaluatie:** Bij de evaluatie van `bepaalBieding(hand, veiling, context)` bepaalt de engine op basis van de speler die aan de beurt is welk profiel (NZ of OW) gebruikt moet worden. De herkomst van het toegepaste profiel wordt vastgelegd in de outputstructuren `BiedHerkomst` & `BiedAnalyse`.
3. **Fallback-mechanisme:** Indien een gebruikerssysteem niet gevonden kan worden of beschadigd is geraakt, valt de engine automatisch en veilig terug op het standaardprofiel (*Biedermeijer Groen*), vergezeld van een duidelijke waarschuwingsmelding in het logboek.

### 2.4 Validatie- & Importpijplijn

Elke externe JSON-import doorloopt verplicht de validatiefunctie `valideerBiedSysteemData` voordat de gegevens naar de storage worden geschreven. Eventuele validatiefouten worden opgevangen en omgezet naar begrijpelijke meldingen in het Nederlands (bijvoorbeeld *"Ongeldige puntenrange bij regel X"* of *"Verplicht veld 'schemaVersie' ontbreekt"*) in plaats van onverwerkte technische stacktraces.

---

## 3. Designimpact (UI & Gebruikerservaring)

### 3.1 Herontwerp Biedsysteem-scherm (`ConventionManagerView`)

De technische tabelweergave wordt vervangen door een functionele, gebruikersvriendelijke interface bestaande uit twee hoofdcomponenten:

#### Systeemkiezer & Beheerbalk (Bovenzijde)
- Dropdown voor het selecteren van het actieve systeem (gesplitst in ingebouwde standaardsystemen en eigen systemen).
- Actieknoppen: **Kopieer naar nieuw systeem**, **Importeren (.json)**, **Exporteren (.json)**, **Systeemkaart printen/PDF** en **Verwijderen** (uitsluitend actief bij eigen systemen).
- Snelkeuze-toewijzing voor de actieve tafel: **Ons systeem (NZ)** en **Tegenpartij (OW)**.

#### Gestructureerde Systeemkaart-indeling (Inhoudelijk)
De regels en conventies worden ingedeeld volgens de natuurlijke volgorde van een bridgeveiling:

1. **Algemeen & Openingstijl:** 1SA-range, 4- of 5-kaart hoog, beste lage kleur, Zar-punten logica.
2. **Bijbiedingen & Herbiedingen:** Response op 1SA (Stayman, Jacoby Transfers), 1SA-herbiedingen, Reverses, Vierde kleur kunstmatig.
3. **Volgbiedingen & Informatiedoublet:** Volgbiedingen op 1- en 2-niveau, Muiderbergse twee, zwakke twee-openingen.
4. **Verdediging tegen 1SA:** Multi-Landy, DONT, Lebensohl.
5. **Slembieden:** Blackwood / RKC 0143 / 1430, Gerber, Kwantitatieve 4SA, Cuebids.

> *Opmerking:* Technische regel-ID's zijn standaard verborgen achter een optionele panelsectie **"Geavanceerd / Regeldetails"**. De primaire weergave toont uitsluitend duidelijke titels, drempelwaarden voor punten en kaartlengtes.

### 3.2 Bewerkingsmodus (Biedsysteem-editor)

- **Indicatie Standaardsysteem:** Wanneer een ingebouwd systeem is geselecteerd, toont de UI een notificatie: *"Standaardsysteem — maak een kopie om aanpassingen te maken"* inclusief een knop om direct te klonen.
- **Interactieve Editor (Eigen Systemen):**
  - **Conventies in- of uitschakelen:** Schakelaars per conventiefamilie. De UI voert actieve conflictdetectie uit (bijvoorbeeld een waarschuwing wanneer *Multi-Landy* en *DONT* gelijktijdig worden ingeschakeld).
  - **Parametrische Aanpassingen:** Directe invoervelden voor parameters (zoals 1SA-openingsrange 12–14 vs. 15–17, of minimale punten voor een volgbod) in plaats van handmatige JSON-bewerking.
  - **Custom Regels:** Interface voor het toevoegen van nieuwe biedregels, met directe runtime-validatie tegen `biddingSchema.ts`.

---

## 4. Fasering van de Implementatie

| Fase | Sessie | Focusgebied | Opleveringsresultaten |
| :--- | :--- | :--- | :--- |
| **Fase 7** | Sessie 129 | Architectuur & Opslag | • Implementatie van `UserBiddingSystemStore` (`localStorage` + JSON I/O).<br>• Integratie van `valideerBiedSysteemData`.<br>• Uitbreiding `BiedSysteemProfiel` met delta-opslag (`ruleOverrides` & `customRules`).<br>• Engine-ondersteuning voor gescheiden NZ- en OW-systemen in `biddingEngine.ts`. |
| **Fase 8** | Sessie 130 | UI & Editor | • Volledige herziening van `ConventionManagerView` naar 5-fasen indeling.<br>• Realisatie van de visuele regel- en conventie-editor.<br>• Inbouw van de conflictdetectiemodule (bijv. Multi-Landy vs. DONT).<br>• Generator voor WBF/NBB-compatibele systeemkaart print- en PDF-weergave. |