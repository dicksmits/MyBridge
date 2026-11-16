# MyBridge

[Nederlands](README.md) | [English](README.en.md) | [Français](README.fr.md)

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

## Snelstart & Desktop

```bash
npm install
npm run dev        # Start lokale webserver op http://localhost:3000
npm run build      # Bouwt productie-bundel in dist/
npm test           # Draait alle unit- en integratietests
```

Voor zelfstandige desktop-builds (Linux AppImage, Windows portable, macOS `.zip`) zie `docs/DESKTOP_BUILD.md`.

## Ontwikkeling & Architectuur

Alle ontwerpbeslissingen en richtlijnen zijn gedocumenteerd in de projectdocumentatie:

- `docs/protocol/PROTOCOL.md` — Bindende grondregels en test-first protocollen.

- `docs/architecture/` — Systeemarchitectuur, netwerkvisie en de gelaagde opzet voor afspel en AI.
