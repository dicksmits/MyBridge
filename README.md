# MyBridge

Een modern, professioneel bridge-systeem in zuiver TypeScript, ontworpen als geavanceerde trainings- en speelomgeving voor zowel menselijke spelers als robots.

## Status

In actieve ontwikkeling. Momenteel voorzien van een volledig geteste core-engine, WASM-gebaseerde Double Dummy Solver (DDS), PBN-ondersteuning en een gelaagde AI-pipeline voor spelers.

## Wat het is

Een client-side bridgeplatform dat de kloof overbrugt tussen een technische engine en een volwaardige trainingsomgeving:

- **Zuivere Core-Engine:** Volledige reglementaire afhandeling van het bieden, de speelfase, kleurenbekennen en scoretelling.

- **WASM Double Dummy Solver (DDS):** Integratie van de C++ Bo Haglund solver voor mathematisch perfect af- en tegenspel.

- **PBN Import & Export:** Naadloos in- en uitlezen van spellen en clubavonden (compatibel met NBB / Bridge-It).

- **Gelaagde AI & Speler-Abstraktie:** Uniforme ondersteuning voor mensen en robots, waarbij de robot-AI werkt via een gelaagde pipeline (wettelijke regels, klassieke bridge-heuristieken en diepe DDS-analyse).

- **Geen Backend Vereist:** Volledig client-side uitgevoerd in TypeScript met WebAssembly.

## Wat het niet is

- Geen commerciële online bridge-dienst (zoals BBO of Stepbridge, hoewel de architectuur hierop is voorbereid).

- Geen ondersteunde productiesoftware met garanties; primair gebouwd voor educatieve en serieuze trainingsdoeleinden.

## Ontwikkeling & Architectuur

Alle ontwerpbeslissingen en richtlijnen zijn gedocumenteerd in de projectdocumentatie:

- `docs/00_PRINCIPLES_AND_PROTOCOLS.md` — Bindende grondregels en test-first protocollen.

- `docs/Architctuur documenten/` — Systeemarchitectuur, netwerkvisie en de gelaagde opzet voor afspel en AI.
