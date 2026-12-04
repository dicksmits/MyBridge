# MyBridge

[![GitHub Downloads](https://img.shields.io/github/downloads/<gebruiker>/MyBridge/total?label=Downloads&color=2ea44f)](https://github.com/dicksmits/MyBridge/releases)

[Nederlands](README.md) | [English](README.en.md) | [Français](README.fr.md)

Een modern, professioneel bridge-systeem in zuiver TypeScript, ontworpen als geavanceerde trainings- en speelomgeving voor zowel menselijke spelers als robots.

## Status

In actieve ontwikkeling (`Alpha 0.302`). Momenteel voorzien van een volledig geteste core-engine, WASM-gebaseerde Double Dummy Solver (DDS), PBN- en RRS-ondersteuning, configureerbare JSON-biedsystemen, PWA-ondersteuning en een gelaagde AI-pipeline voor bieden en afspel.

## Wat het is

Een client-side bridgeplatform dat de kloof overbrugt tussen een technische engine en een volwaardige trainingsomgeving:

- **Zuivere Core-Engine:** Volledige reglementaire afhandeling van het bieden, de speelfase, kleurenbekennen en scoretelling.
- **WASM Double Dummy Solver (DDS):** Integratie van de C++ Bo Haglund solver voor mathematisch perfect af- en tegenspel.
- **PBN- & RRS-ondersteuning + Voorbeeldtoernooien:** Naadloos in- en uitlezen van spellen en clubzittingen (o.a. PBN en RRS), inclusief voorgebundelde voorbeeldtoernooien.
- **Web, PWA & Desktop:** Draait in de browser (ook op GitHub Pages-subpaden), is te installeren als PWA op smartphone/tablet met basis-offlineondersteuning en is beschikbaar als desktop-app voor Linux, Windows en macOS.
- **Gelaagde AI & Speler-Abstractie:** Uniforme ondersteuning voor mensen en robots, waarbij de robot-AI werkt via een gelaagde pipeline (wettelijke regels, klassieke bridge-heuristieken en diepe DDS-analyse).
- **Geen Backend Vereist:** Volledig client-side uitgevoerd in TypeScript met WebAssembly.

## Wat het niet is

- Geen commerciële online bridge-dienst (zoals BBO of Stepbridge, hoewel de architectuur hierop is voorbereid).
- Geen ondersteunde productiesoftware met garanties; primair gebouwd voor educatieve en serieuze trainingsdoeleinden.

## Snelstart, PWA & Desktop

```bash
npm install
npm run dev        # Start lokale webserver op http://localhost:3000
npm run build      # Bouwt productie-bundel in dist/
npm run check      # Draait typecheck en alle unit- en integratietests
```

- **Web & PWA:** Open de webversie in je browser en gebruik **App installeren** (of *Zet op beginscherm*) om MyBridge op smartphone, tablet of desktop te installeren.
- **Desktop-downloads:** Kant-en-klare bundels voor Linux (`.AppImage`), Windows (portable `.exe`) en macOS (`.zip`) vind je op de **Releases**-pagina op GitHub. Zelf bouwen wordt beschreven in `docs/DESKTOP_BUILD.md`.
- **CLI-hulpmiddelen:** Voor het converteren, vertalen en afdrukken van toernooibestanden (zoals spellenboekjes en NBB-zittingen) zie `tools/README.md`.

## Ontwikkeling & Architectuur

Alle ontwerpbeslissingen en richtlijnen zijn gedocumenteerd in de projectdocumentatie:

- `docs/protocol/PROTOCOL.md` — Bindende grondregels en test-first protocollen.
- `docs/architecture/` — Systeemarchitectuur, netwerkvisie en de gelaagde opzet voor afspel en AI.