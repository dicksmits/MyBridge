# Projectplan: Herstructurering & Data-gedreven Biedsystemen

**Doelarchitectuur:** `docs/architecture/BIDDINGSYSTEMS ARCHITECTURE/Bidding systems in MyBridge.md`  
**Doelstelling:** Het huidige organisch gegroeide, hardcoded biedsysteem opschonen en ombouwen naar een transparante, 100% JSON-gedreven architectuur die 1-op-1 wordt aangestuurd vanuit het Biedsysteem Beheerscherm.

---

## Uitgangspunten voor Uitvoering
* **Geen Big-Bang:** Elke fase wordt opgeleverd met een groene testset (`npm run check`), zodat de bestaande bied- en speelengine tussentijds volledig blijft werken.
* **Test-first & Regressiebescherming:** Alle bestaande biedtests uit eerdere NBB-sessies fungeren als gouden regressieset; een migratie is pas geslaagd als de nieuwe JSON-engine exact dezelfde biedingen en uitleg produceert.
* **Scheiding Engine / UI:** Alle regel-evaluatie en systeemresolutie vindt plaats in `src/engine/bidding/`; de UI in `src/ui/` rendert uitsluitend staat en stuurt intenties door.

---

## Fasering & Stappenplan

### Fase 1: Inventarisatie, Opschonen & Audit (Huidige Staat)
**Doel:** Volledig zicht krijgen op alle huidige biedcode, dubbele/dode AI-Studio probeersels en de kloof met het Biedsysteem Beheerscherm.
* **Stappen:**
  1. Inventariseer alle bestanden waarin biedregels, conventies, families, keuzes en systeem-presets zijn gedefinieerd (`src/engine/`, `src/data/`, `src/store/`).
  2. Breng in kaart welke regels afkomstig zijn uit NBB-lesbrieven (met bijbehorende tests) en welke regels losse/ongeteste AI-Studio voorbeeldcode zijn.
  3. Analyseer het huidige Biedsysteem Beheerscherm en documenteer welke UI-knoppen wel of niet daadwerkelijk effect hebben op de bied-engine.
* **Oplevering:** Auditrapport (`docs/architecture/BIDDINGSYSTEMS ARCHITECTURE/AUDIT_BIDDINGSYSTEMS.md`) en opschoning van aantoonbaar dode code.

### Fase 2: JSON-Schema & Generieke Bied-Engine (`RuleResolver` & `ConditionEvaluator`)
**Doel:** Het fundament uit het architectuurdocument bouwen zonder de oude biedengine al te verwijderen.
* **Stappen:**
  1. Definieer de TypeScript-interfaces en JSON-validatie voor `BiddingRule`, `BiddingFamily`, `BiddingSystemProfile` en `BiddingOverrides`.
  2. Bouw de `RuleResolver` met het 4-traps schakelmechanisme (Systeem → Familie → Keuze → Individuele regel + `eigenRegels`) en het deterministische `PAS`-vangnet.
  3. Bouw de `ConditionEvaluator` die alle benodigde bridgecondities ondersteunt (HCP, verdelingspunten, totaalpunten, verdelingspatronen, kaartlengtes, honneurkwaliteit, biedverloop-patronen, positie en kwetsbaarheid).
  4. Laat de engine bij elk gekozen bod niet alleen het bod retourneren, maar ook een transparant `BiddingDecisionTrace` (winnende regel, uitleg en runner-up regels).
* **Oplevering:** Nieuwe engine-module + uitgebreide unit-tests voor resolutie, prioriteiten, uitschakelen en `PAS`-fallback.

### Fase 3: Migratie van Hardcoded Regels naar JSON-Bibliotheek
**Doel:** Alle legitieme NBB-biedregels en standaardsystemen omzetten naar `.json`-bestanden en de oude hardcoded biedlogica uitfaseren.
* **Stappen:**
  1. Richt de mapstructuur `src/data/bidding/families/`, `src/data/bidding/rules/` en `src/data/bidding/systems/` in.
  2. Migreer de regels familie voor familie (Openingen → Antwoorden → Stayman/Transfers → Volgbiedingen → Conventies) naar JSON en draai na elke familie de volledige bestaande bied-regressietestset.
  3. Stel de officiële ingebouwde systeemprofielen samen als schone JSON-recepten (ter vervanging van de losse AI-Studio systeem-presets).
  4. Verwijder de verouderde hardcoded biedregels zodra 100% van de tests op de JSON-engine draait.
* **Oplevering:** Volledig data-gedreven biedengine; 0 hardcoded biedregels in TypeScript; 100% groene regressietests.

### Fase 4: Biedsysteem Beheerscherm Koppelen aan de JSON-Architectuur
**Doel:** Het Biedsysteem Beheerscherm ombouwen tot de enige, betrouwbare cockpit voor systeem- en regelbeheer.
* **Stappen:**
  1. Koppel de systeemselector aan de echte systeemprofielen (`ingebouwd` + `gebruiker`), inclusief het activeren/deactiveren van systemen (met bewaking dat minimaal 1 systeem actief blijft).
  2. Bouw de **Families & Keuzes**-weergave waarin schakelaars en opties direct het actieve systeemprofiel of de gebruikers-overrides bijwerken.
  3. Bouw de **Regel-inspector** waarmee per familie alle onderliggende JSON-regels zichtbaar zijn en individueel aan/uit gezet kunnen worden (inclusief "Herstel standaard").
  4. Integreer de **Live Testhand-Validator** in het beheerscherm op basis van `BiddingDecisionTrace`, zodat de gebruiker direct kan testen hoe het geconfigureerde systeem op een hand reageert.
* **Oplevering:** Volledig werkend, gesynchroniseerd Biedsysteem Beheerscherm met component- en integratietests.

### Fase 5: Eigen Regels Bouwen & JSON Import / Export
**Doel:** Gebruikers volledige vrijheid geven om eigen conventies en clubsystemen te maken, bewaren en delen.
* **Stappen:**
  1. Bouw een gestructureerde **Regel-editor** (met formuliervelden voor condities, biedverloop, bod, forcing en alert + live JSON-validatie) om `eigenRegels` aan een systeem toe te voegen.
  2. Implementeer systeem-klonen (*"Opslaan als nieuw systeem"*), hernoemen en verwijderen van eigen systemen.
  3. Voeg **Exporteer naar `.json`** en **Importeer vanuit `.json`** (met schema-validatie en duidelijke foutmeldingen) toe voor back-up en deling met bridgepartners.
* **Oplevering:** Eindgebruikers kunnen zelfstandig biedsystemen en conventies ontwerpen, testen en als `.json` uitwisselen.

---

## Overzicht van Opleverpunten & Acceptatiecriteria

| Fase | Belangrijkste Artefact | Acceptatiecriterium |
| :--- | :--- | :--- |
| **Fase 1** | `AUDIT_BIDDINGSYSTEMS.md` | Volledige inventarisatie van regels, families en dode code afgerond. |
| **Fase 2** | `src/engine/bidding/` (Resolver & Evaluator) | Unit-tests dekken 4-traps uitschakeling, prioriteiten en `PAS`-fallback. |
| **Fase 3** | `src/data/bidding/**/*.json` | Alle bestaande NBB-biedtests draaien 100% groen zonder hardcoded regels. |
| **Fase 4** | Biedsysteem Beheerscherm UI | Wijzigingen in het scherm sturen direct de robot-biedingen aan; testhand-validator werkt. |
| **Fase 5** | Custom Regel-editor & `.json` I/O | Eigen systeem kan worden gemaakt, geëxporteerd, opnieuw geïmporteerd en gespeeld. |