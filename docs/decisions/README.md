# MyBridge — Domeinbesluiten & Kernarchitectuur

## 1. Kernbesluiten en Fundamentele Architectuur (Sectie A)

### Fundamentele Architectuur & Kernbesluiten (Samenvatting)
- **Engine & Logica:** TypeScript-engine met 477+ strenge unit/component tests (`vitest`).
- **Solver:** WASM Double Dummy Solver (DDS) voor de AI-spelfase en berekeningen.
- **Reglement:** Volledige naleving van de WBF (World Bridge Federation) reglementen (o.a. Art. 65 voor windroos-slagen, dummy-zichtbaarheid en hand-beperkingen).
- **Rollen:** Vaste fysieke stoelindeling (Mens zit altijd op Zuid), met flexibele hand-bediening op basis van de leider-positie.

### Sessie 46 — WBF Zichtbaarheidsregels & Flexibele Dummy/Leider Toewijzing
- **Besluit 1:** De kaarten van Oost en West (tegenspelers) blijven *altijd* strikt gedekt voor de menselijke speler. Geen informatielekkages meer.
- **Besluit 2:** De dummy komt open op tafel te liggen zodra het contract rond is en de uitkomst is gedaan.
- **Besluit 3:** De menselijke speler bedient óf zijn eigen hand (als Zuid leider is), óf de hand van Noord (als Noord leider is, waarbij Zuid als open dummy fungeert).

### 2026-10-28 Wet-referenties
Alle WBF-artikelnummers voortaan verifiëren tegen de officiële, Engelstalige 2017-pdf vóór ze in code, commentaar of documentatie komen. Eerdere verwijzing "Art. 35-37" was fout; correct is Laws 17-23 voor de veiling.

### 2026-10-30 Stap 4a: Clean up unused code
Na het eerste groene `npm run check`:
- Alle unused imports verwijderen
- Alle unused variabelen/functies verwijderen of prefixen met _
- `npm run check` moet 100% schoon zijn, geen warnings, geen errors
- Dit is een harde eis vóór elke commit

### Besluit: Architectuurstrategie voor de Double Dummy Solver (DDS) — Van TypeScript-fallback naar WebAssembly (WASM)
- **Datum:** 2026-11-03 (Sessie 34 / 35)
- **Status:** Geaccepteerd
- **Besluit:**
  1. We handhaven de bestaande, schone asynchrone wrapper-interface (`src/engine/double-dummy.ts`) als een stabiel contract voor zowel de engine als de UI.
  2. We migreren de onderliggende motor van de wrapper naar de officiële WASM-implementatie afkomstig van de `dds-bridge/dds`-repository, zodat de berekeningen op nagenoeg native C++ snelheid in de browser draaien.
  3. De eerdere TypeScript-rekenlogica wordt behouden als fallback-mechanisme (of voor specifieke testcontexten waar WASM niet direct laadbaar is).

### Besluit: Toernooisysteem Visie
- **Datum:** 2026-11-03 (Sessie 39+)
- **Status:** Geaccepteerd
- **Besluit:** De verdere ontwikkeling van MyBridge als compleet toernooisysteem en trainingspartner wordt beschreven in de verschillende architectuurdocumenten in de `docs/Architectuur documenten` boom.

---

## 2. Domeinen

- [engine](engine.md): Besluiten over core engine, tafel-orchestratie, spelregels en scoretelling.
- [bidding-ai](bidding-ai.md): Besluiten over biedmotor, handevaluatie, biedconventies en response trees.
- [play-ai-dds](play-ai-dds.md): Besluiten over Double Dummy Solver, WebAssembly-integratie en afspeel-AI.
- [ui](ui.md): Besluiten over gebruikersinterface, speeltafel, kaartweergave en analysehub.
- [tournaments](tournaments.md): Besluiten over toernooimodus, trainingsfrequentiestaten en wedstrijdevaluatie.
- [import-export](import-export.md): Besluiten over PBN, LIN, DLM, RRS importers en export interfaces.
- [process](process.md): Besluiten over ontwikkelproces, documentatie, CI en kwaliteitsborging.

Vanaf sessie 96 worden nieuwe besluiten vastgelegd in de afzonderlijke sessierecords onder `docs/sessions/` en automatisch gegenereerd onderaan het betreffende domeinbestand via `npm run docs`.

---

## Niet overgenomen

| Sessie | Reden |
| ------:| ----- |
| – | Geen (alle sessies 36 t/m 94 zijn overgenomen in de domeinbestanden) |

