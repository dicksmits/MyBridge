# MyBridge

[![GitHub Downloads](https://img.shields.io/github/downloads/dicksmits/MyBridge/total?label=Downloads&color=2ea44f)](https://github.com/dicksmits/MyBridge/releases)

[Nederlands](README.md) | [English](README.en.md) | [Français](README.fr.md)

Een modern, professioneel bridge-systeem in zuiver TypeScript, ontworpen als geavanceerde trainings- en speelomgeving voor zowel menselijke spelers als robots.

## Status

In actieve ontwikkeling (`Alpha 2.0.0`). Voorzien van een volledig geteste core-engine, WASM-gebaseerde Double Dummy Solver (DDS), PBN- en RRS-ondersteuning, configureerbare JSON-biedsystemen, PWA-ondersteuning, een gelaagde AI-pipeline én live netwerkspelen (4-persoons netwerktafels, TD-geleide online toernooien, competities en Daylong/Challenge).

## Wat het is

Een modern bridgeplatform dat een strikte regels-engine combineert met zowel offline training als live online spelen:

- **Zuivere Core-Engine:** Volledige reglementaire afhandeling van het bieden, de speelfase, kleurenbekennen en scoretelling (MP/IMP).
- **Live Netwerktafels & Online Toernooien:** Speel met vrienden aan losse 4-persoons tafels (met optionele bots), neem deel aan door een wedstrijdleider (TD) geleide toernooien en competities (incl. frequentietabellen, paar-/zitting-PBN en TD-oproep/chat), of speel de dagelijkse Daylong/Challenge.
- **WASM Double Dummy Solver (DDS):** Integratie van de C++ Bo Haglund solver voor mathematisch perfect af- en tegenspel.
- **PBN- & RRS-ondersteuning + Voorbeeldtoernooien:** Naadloos in- en uitlezen van spellen en clubzittingen (o.a. PBN en RRS), inclusief voorgebundelde voorbeeldtoernooien.
- **Web, PWA & Desktop:** Draait in de browser (ook op GitHub Pages-subpaden), is te installeren als PWA op smartphone/tablet met basis-offlineondersteuning en is beschikbaar als desktop-app voor Linux, Windows en macOS.
- **Gelaagde AI & Speler-Abstractie:** Uniforme ondersteuning voor mensen en robots, waarbij de robot-AI werkt via een gelaagde pipeline (wettelijke regels, klassieke bridge-heuristieken en diepe DDS-analyse).
- **Offline-first met optionele netwerk-backend:** Solo spelen, oefenen, handwerkplaats en analyse draaien 100% client-side. Alleen voor online tafels, toernooien, competities en Daylong/Challenge wordt de lichtgewicht `MyBridge-tables` Cloudflare Worker backend gebruikt (zie `mybridge_frontend_readme_koppeling.md`).

## Wat het niet is

- Geen commerciële online bridge-dienst (zoals BBO of Stepbridge).
- Geen ondersteunde productiesoftware met garanties; primair gebouwd voor clubs, educatie en serieuze training.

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
- `docs/handleiding/TD-HANDBOEK.md` — Handleiding voor wedstrijdleiders (TD) bij online toernooien.
- `docs/handleiding/ALPHA-2.0.0-CHANGELOG.md` — Release-overzicht van Alpha 2.0.0.
