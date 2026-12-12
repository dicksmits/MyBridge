# Hoofdnavigatie, Start-Hub & Informatiearchitectuur (Opdracht 160)

## Overzicht

De applicatie is gestructureerd rond een rustige, overzichtelijke 4-pijler navigatiebalk met een centrale Start-Hub en duidelijke workflows tussen spelen, analyseren en systeembeheer.

## 1. Vaste Hoofdnavigatie (4 Pijlers) & Statusbalk (`src/ui/Header.tsx`)

Bovenaan de applicatie bevindt zich de vaste, overzichtelijke hoofdnavigatie:

1. **`Spelen`** (`data-testid="nav-spelen-btn"`):
   - Opent de centrale **Start-Hub** wanneer er geen actieve hand gespeeld wordt.
   - Biedt directe toegang tot de speeltafel (`GameTable.tsx`) en toernooimodus (`TournamentView.tsx`).
2. **`Analyse & Handwerkplaats`** (`data-testid="nav-analyse-btn"`):
   - Groepeert de **Bidding Inspector (Traceability)** en de **Scenario Composer (Handenbouwer)**, inclusief toegang tot de Kaartentafel (Replay & DDS).
3. **`Biedsysteem`** (`data-testid="nav-biedsystemen-btn"`):
   - Directe toegang tot Systeemkiezer, Systeemkaart, Conventiebeheer en JSON Import/Export (`ConventionManagerView.tsx`).
4. **`Voorkeuren`** (`data-testid="nav-voorkeuren-btn"`):
   - Gebruikersvoorkeuren voor kaartsets, 4-kleuren decks, kaartruggen, animatiesnelheid, tafelgeluid en profiel backup/herstel (`PlayerPreferencesModal.tsx`).

### Rechter Statusbalk:
- **Statuspil Actief Biedsysteem** (`data-testid="nav-active-system-pill"`): toont het actieve systeem (bijv. `Bridge TV Systeem (v1.12)`) en navigeert bij aanklikken direct naar het biedsysteembeheer.
- **Snelle Leermodus-toggle** (`data-testid="nav-learning-mode-toggle"`): schakelt de Leermodus direct in of uit (inclusief Hints en Undo).
- **Subtiele knop Over & Spelregels** (`data-testid="nav-info-over-btn"`): opent de gecertificeerde WBF Laws 2017 & architectuurdocumentatie en auteursvermeldingen.

## 2. Start-Hub voor de Individuele Bridger (`src/ui/components/StartHub.tsx`)

Biedt een rustig startpunt met 3 heldere keuzekaarten:
1. **Vrij Spel / Oefenen** (`data-testid="start-hub-vrij-spel-btn"`): met één klik direct aan tafel starten met een willekeurige deal onder het actieve biedsysteem, plus directe import via **Importeer spel / spellen** (`data-testid="start-hub-importeer-btn"`).
2. **Toernooien & Competitie** (`data-testid="start-hub-toernooi-btn"`): zittingen, simultaan en toernooischema's starten of hervatten.
3. **Verder spelen** (`data-testid="start-hub-hervat-spel-btn"`, `data-testid="start-hub-geschiedenis-btn"`, `data-testid="start-hub-handwerkplaats-btn"`): lopende tafel hervatten, gespeelde spellen bekijken of eigen spellen maken en bewerken in de Handwerkplaats.

## 3. Analyse & Handwerkplaats (`src/ui/components/AnalyseAndComposerView.tsx`)

Biedt sub-navigatietabbladen:
- **Bidding Inspector (Traceability)** (`data-testid="tab-bidding-inspector"`): laadt automatisch het meest recente gespeelde spel (of actieve deal) voor met biedingsverloop, triggering rules, conventiefamilies en handevaluatie.
- **Scenario Composer (Handenbouwer)** (`data-testid="tab-scenario-composer"`): handen samenstellen en direct:
  - **`Speel deze deal aan tafel`** (`data-testid="composer-speel-aan-tafel-btn"`)
  - **`Test biedverloop in Inspector`** (`data-testid="composer-test-inspector-btn"`)
- **Kaartentafel (Replay & DDS)** (`data-testid="tab-kaartentafel-replay"`): slag-voor-slag herhaling met Double Dummy Solver analyses.

## 4. Naadloze Overgang na Afloop van een Spel (`ScoreScreen.tsx`)

Op het score- en eindscherm van de speeltafel staat de knop **"Bekijk biedverloop & analyse"** (`data-testid="bekijk-biedverloop-analyse-btn"`), die het gespeelde spel direct in de Bidding Inspector opent.
