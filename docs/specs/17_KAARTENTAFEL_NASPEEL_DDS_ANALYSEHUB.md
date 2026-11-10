# 17. Kaartentafel Naspeel- & DDS Analysehub

## Architectuur & Functionaliteit

In Sessie 82 is het Kaartenscherm (`src/ui/BoardTable.tsx`) uitgebouwd tot de centrale analysehub voor MyBridge, waarin zowel de statische Double Dummy Solver (DDS) matrixen als dynamische speellijn-analyses beschikbaar zijn.

### Key Components & Ergonomie

1. **Naspeel-navigatiebalk (`naspeel-navigatiebalk`)**:
   - Stapsgewijze navigatie per kaart (`<`, `>`) en per slag (`< Slag`, `Slag >`).
   - Direct naar begin (`|<`) of einde (`>|`) van het speelverloop springen.
   - Automatisch afspelen met afspeel- en pauzeknop (`replay-play-pause-btn`).
   - Replay-counter (`replay-counter`) en interactieve stappenslider (`replay-step-slider`).

2. **Verkennen van Alternatieve Speellijnen (Tak-Analyse)**:
   - Door op een legale kaart van de speler aan zet te klikken, kan de gebruiker een alternatieve speelkaart uitproberen.
   - Het systeem schakelt automatisch over naar de alternatieve speellijn-modus (`replay-alternative-branch-banner`).
   - Met de knop **Herstel Origineel** (`replay-reset-branch-btn`) kan op elk gewenst moment het oorspronkelijke spelverloop worden hersteld.

3. **Actieve Slag Arena (`actieve-slag-arena`)**:
   - De kaarten in de momenteel gespeelde slag (0 tot 4 kaarten) worden overzichtelijk weergegeven in het centrum van de groene vilt-arena.

4. **Dynamische DDS Kaart-Markering & Evaluatie**:
   - Bij elke stap in het spel worden voor de speler die aan zet is de DDS-badges (`data-testid="dds-kaart-badge"`) en tooltips bijgewerkt op basis van de resterende kaarten.
