# Subproject: Inspection & tracability suite

## 🗺️ Roadmap / Backlog Subproject: Inspection & Traceability Suite

### Doel

Het ontrafeleln van de "black box" van de bied- en afspel-AI door middel van een optioneel gelaagd inspectie- en traceer-systeem. Dit dient als geavanceerde ontwikkelaarstool (voor de architect) én als optionele Trainer/Expert-modus (voor de fanatieke eindgebruiker).

### Mijlpalen & Fasering

* **Fase 1: Architectuur & Data-modellering (Ontwerpfase)**
  * Ontwerpen van de `TraceContext` structuur (vastleggen overwogen regels, alternatieven en DDS-waarden per bieding/slag).
  * Koppelen van NBB-lesbriefregels aan traceerbare match-codes.
  * Definiëren van de rollen (Developer Mode vs. User Mode).
* **Fase 2: Bidding Inspector (Biedmotor Transparantie)**
  * Ontwikkelaars-debugpaneel met volledige beslisbomen en afgewezen biedingen.
  * Korte, menselijke educatieve samenvattingen voor de gebruiker achter een info-knop.
* **Fase 3: Play Inspector & Plan Visualizer (Afspel-AI & DDS Transparantie)**
  * Real-time inzicht in DDS-slagprognoses per kaart en gekozen beslisbomen.
  * Visuele weergave van het actieve afspeelplan in begrijpelijke taal.
* **Fase 4: Toegangsbeheer & UI-integratie**
  * Implementeren van globale instellingen (`localStorage`) voor Developer- en Trainer-modi.
  * Prestatie-optimalisatie: trace-logica uitsluitend berekenen wanneer de modus actief is, zodat de standaard speelervaring schoon en snel blijft.
* **Fase 5: Evaluatie & Validatie**
  * Schrijven van unit tests voor trace-generatoren (volgens Grondregel B2) en verifiëren via `npm run check`.
