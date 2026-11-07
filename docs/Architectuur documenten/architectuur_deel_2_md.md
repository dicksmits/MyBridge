# MyBridge — Systeemarchitectuur & Toekomstvisie (Deel 2)  
*Status: Geactualiseerd met Historische Toernooi-Simulatie & PBN Gouden Standaard*

Dit document beschrijft de technische fundering van **MyBridge**, de gelaagde beslis-logica voor afspel en tegenspel, en schetst de architecturale visie voor de doorontwikkeling naar een volwaardig bridge-systeem met mensen, robots, netwerkmogelijkheden en historische toernooi-simulaties.

## 1. Huidige Stand van Zaken (De Fundering)

De afgelopen sessies is een ijzersterk, foutloos en prestatiegericht fundament neergezet:

- **Core Engine:** Een 100% pure TypeScript-engine voor regels, biedingen, hand-sortering en legaliteit van zetten.
- **Biedmotor:** Een robuuste 3-laags architectuur (Atomaire regels, Conventiefamilies, Strategie), ontdaan van opstartbugs en voorzien van een gecomprimeerde biedbox, zelfstandige biedhistorie met alert-tray en een interactieve Bied-Analyse modal.
- **Double Dummy Solver (DDS):** Integratie van de officiële C++ WebAssembly (WASM) build van de `dds-bridge/dds` repository (Bo Haglund solver), aangevuld met een automatische, stille TypeScript-fallback voor testomgevingen.
- **Speeltafel & Ergonomie:** Viltgroene kaarttafel, stabiele handposities voor Zuid, flexibele slagdelay met handmatige bevestigingsoptie ("Volgende slag"-knop), en specifieke OW-dummy/leider lay-outs in 4 rijen.
- **Visualisatie & Voorkeuren:** Genormaliseerde lokale kaart-assets (SVG-beeldzijden in 4 sets/notaties, PNG-kaartruggen) met visuele selectie in het instellingenmenu.
- **Kwaliteitsborging:** Uitgebreide testsuite en strenge poortwachter-verificaties (`tsc --noEmit`, `vitest`).
- **Interoperabiliteit:** Volledige PBN (Portable Bridge Notation) import- en exportinterface.

---

## 2. De Gelaagde Beslis-Pipeline (Afspel & Robot-AI)

De robot-AI is ontworpen als een intelligente speler die de menselijke logica benadert onder onvolledige informatie (zicht op 26 van de 52 kaarten). Wanneer de `RobotSpeler` aan de beurt is (`kiesSpeelKaart`), doorloopt de beslissing een strikte gelaagde pipeline:

```
[ Laag 1: Wettelijk Filter ] ──> [ Laag 2: Heuristieken & Tabellen ] ──> [ Laag 3: Diepe Analyse (DDS / Monte Carlo) ]
```

1. **Laag 1: Het Wettelijke Filter (Hard Constraints):** Absolute handhaving van de spelregels (Law 44/45), zoals verplicht kleur bekennen.
2. **Laag 2: Bridge-Wijsheid & Heuristieken (Regels & Tabellen):** Snel en natuurlijk gedrag (bijv. *tweede hand laag, derde hand hoog*, zuinig afspelen als de slag al veilig is bij de partner).
3. **Laag 3: Probabilistische & Diepe Analytiek (DDS + Monte Carlo):** Eindspel-situaties en optimalisatie via de WASM Double Dummy Solver (`berekenDDS`).

---

## 3. Toekomstvisie: Van Componenten naar Compleet Systeem

### A. De Speler-Abstraktie (Interface)
Om menselijke spelers en robots uniform te behandelen:
- **`Speler` Interface:** Uniforme contracten voor biedingen en kaartselectie (`kiesBod` en `kiesSpeelKaart`).
- **`MensSpeler`:** Wacht op directe UI-acties van de gebruiker.
- **`RobotSpeler`:** Maakt gebruik van heuristiek en WASM DDS.
- **`NetwerkSpeler` (Toekomst):** Externe netwerkverbinding.

### B. Centrale Game Loop (State Machine)
Strikte levenscyclus per Board: Delen/Init (of PBN) $\rightarrow$ Biedfase $\rightarrow$ Contract & Dummy $\rightarrow$ Spelfase (13 slagen) $\rightarrow$ Scoretelling.

---

## 4. Import / Export Strategie: PBN als Gouden Standaard

Om maximale compatibiliteit met de bridge-wereld te waarborgen, wordt **PBN (Portable Bridge Notation)** gehanteerd als de *absolute gouden standaard* binnen de architectuur:
- **Importers:** Vreemde of legacy formaten zoals `.lin` (BBO), `.dlm`, en `.rrs` worden via gerichte adapters vertaald naar ons interne PBN-model.
- **Volwaardige PBN Export:** De exportfunctie produceert een volledige, rijke PBN-beschrijving van een gespeeld spel, inclusief:
  - Alle metatags (Event, Site, Date, Board, Dealer, Vulnerable).
  - Het volledige biedverloop (`[Auction ...]`) inclusief alerts en toelichtingen.
  - Het daadwerkelijke spelverloop (`[Play ...]`) per slag.
  - Eventueel commentaar en behaalde scores.

---

## 5. Toekomstige Netwerkarchitectuur (TCP/IP / Online Spelen)
Loskoppeling van UI en Engine via WebSockets / TCP/IP en asynchrone berichtpassing (`RemoteNetworkSpeler`), ter voorbereiding op platformen à la BBO of Stepbridge.

---

## 6. De Trainingsomgeving & Historische Toernooi-Simulatie

MyBridge is primair ontworpen als hoogwaardig trainingsinstrument:
- **Historische Toernooien Meespelen & Ranken:** Spelers kunnen historische club- of toernooispellen inladen, zelf aan de speeltafel plaatsnemen (bijv. als Zuid in plaats van de oorspronkelijke speler), het spel spelen tegen de robots, en hun eigen resultaten direct **ranken** tegenover de echte historische uitslagen en scores van dat toernooi.
- **Naspelen & Analyseren (PBN & Clubavonden):** Direct inladen van clubavonden (NBB / Bridge-It) met ondersteuning van de WASM DDS voor theoretisch maximale resultaten per slag.
- **Time Travel / Undo:** Immutabele state machine en history-stack om zetten te herroepen en alternatieve lijnen uit te proberen.
- **Biedsystemen & NBB-lesbrieven:** Modulair inrichten van conventies en integratie van didactisch NBB-materiaal.