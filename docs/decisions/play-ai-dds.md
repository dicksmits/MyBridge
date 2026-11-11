---
domein: play-ai-dds
omschrijving: Besluiten over Double Dummy Solver, WebAssembly-integratie en afspeel-AI
---

### PLAY-001 · Officiële WebAssembly Solver als Primaire Rekenmotor
Status: actief
Bron: sessie 36, 65
Besluit: De C++ WebAssembly module uit dds-bridge/dds dient als primaire solver voor double dummy berekeningen en optimalisaties in browseromgevingen waar WebAssembly en SharedArrayBuffer beschikbaar zijn.

### PLAY-002 · Transparante DDS Fallback-veiligheid
Status: actief
Bron: sessie 36, 37, 41, 65
Besluit: De applicatie crasht nimmer op ontbrekende binaries, ontbrekende SharedArrayBuffer of WebAssembly runtime-incompatibiliteiten; de TypeScript engine blijft permanent operationeel als robuuste fallback met duidelijke runtime-waarschuwingen.

### PLAY-003 · Identieke Externe Interface voor DDS
Status: actief
Bron: sessie 36
Besluit: Zowel de speeltafel (PlayTable.tsx) als andere engine-modules hoeven niet te weten of een berekening door WASM of de fallback is afgehandeld.

### PLAY-004 · Strikte Omgevingsisolatie-check Vooraf
Status: actief
Bron: sessie 37
Besluit: Nooit proberen multi-threaded WebAssembly pthreads in te laden als window.crossOriginIsolated onwaar is of ontbreekt, om ongecontroleerde browser Worker exceptions te vermijden.

### PLAY-005 · Gelaagde Afspeel-AI Architectuur
Status: actief
Bron: sessie 40
Besluit: De gelaagde afspeellogica bevindt zich integraal in src/engine/ai/playPipeline.ts binnen de pure TypeScript engine. Laag 1 dwingt WBF Law 44 legaliteit af; Laag 2 hanteert bridge-heuristieken; Laag 3 fungeert als analytische hook.

### PLAY-006 · Asynchrone DDS Evaluatie in RobotSpeler
Status: actief
Bron: sessie 41
Besluit: De DDS-strategie retourneert een getypeerde Promise (Promise<Kaart | undefined>), waardoor RobotSpeler en de spellus naadloos asynchroon blijven functioneren.

### PLAY-007 · Slimme Derde Man en Law 41D Dummy Context
Status: actief
Bron: sessie 64
Besluit: Derde man hoog wordt genuanceerd: wanneer partner de slag al veilig heeft of dummy in 4e hand geen gevaar vormt, speelt 3e hand zuinig laag. Dummy-kaarten worden na de openingsuitkomst meegegeven in de speelcontext.

### PLAY-008 · Leider-asymmetrie als Kernvereiste in DDS
Status: actief
Bron: sessie 65
Besluit: Zowel de echte C++ WASM solver als de TypeScript fallback evalueren het contract vanuit het perspectief van de specifieke leider (declarer), rekening houdend met openingsuitkomst, tenaces en dummy-ruffing.

### PLAY-009 · Veiling-prior en Dummy-analyse Plan van Aanpak
Status: actief
Bron: sessie 66
Besluit: Biedacties worden vertaald naar structurele minimumlengtes en HCP-bandbreedtes voor handentelling. Zodra dummy opengaat formuleert de robotleider zijn Plan van Aanpak (primair troef trekken tenzij aftroeven noodzakelijk is).
Spec: docs/specs/05_AI_HANDENTELLING_EN_PLAN_VAN_AANPAK.md

### PLAY-010 · Troefbehoud en Verbod op Zinloos Onderovertroeven
Status: actief
Bron: sessie 67
Besluit: Bij renonce heeft het weggooien van een loos nevenkleurkaartje (vuiltje) prioriteit boven het spelen van een troef indien de slag reeds verloren of door partner gewonnen is. Onderovertroeven is uitgesloten.

Gegenereerd uit docs/sessions/ (vanaf sessie 96). Niet handmatig bewerken: npm run docs.
<!-- BEGIN GENERATED DECISIONS -->
(nog geen besluiten vanaf sessie 96)
<!-- END GENERATED DECISIONS -->

