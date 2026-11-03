# MyBridge — Systeemarchitectuur & Toekomstvisie

Dit document beschrijft de huidige technische fundering van **MyBridge** en schetst de architecturale visie voor de doorontwikkeling naar een volwaardig bridge-systeem met mensen, robots en netwerkmogelijkheden.

## 1. Huidige Stand van Zaken (De Fundering)

De afgelopen sessies is een ijzersterk, foutloos en prestatiegericht fundament neergezet:

- **Core Engine:** Een 100% pure TypeScript-engine voor regels, biedingen, hand-sortering en legaliteit van zetten.

- **Double Dummy Solver (DDS):** Integratie van de officiële C++ WebAssembly (WASM) build van de `dds-bridge/dds` repository (Bo Haglund solver), aangevuld met een automatische, stille TypeScript-fallback voor niet-gesoleerde of testomgevingen.

- **Kwaliteitsborging:** Een uitgebreide testsuite (422+ tests, 100% groen) en strenge poortwachter-verificaties (`tsc --noEmit`, `vitest`).

- **Interoperabiliteit:** Volledige PBN (Portable Bridge Notation) import- en exportinterface voor het in- en uitlezen van spellen en biedhistorie.

- **UI Fragmenten:** Werkende componenten voor veiling (`BiddingBox`), speeltafel (`PlayTable`) en visuele weergave van kaarten en symbolen (♠, ♥, ♦, ♣).

## 2. Toekomstvisie: Van Componenten naar Compleet Systeem

Het doel is om te groeien van losse testfragmenten naar een interactief, compleet bridge-systeem waarin een of meerdere mensen kunnen spelen in een mix met robots, optioneel uitgebreid naar een complete toernooistructuur.

### A. De Speler-Abstraktie (Interface)

Om menselijke spelers en robots uniform te behandelen, wordt een abstracte speler-laag geïntroduceerd:

- **`Speler` Interface:** Bepaalt de uniforme contracten voor biedingen en kaartselectie (`kiesBod` en `kiesSpeelKaart`).

- **`MensSpeler`:** Wacht op directe UI-acties van de gebruiker achter het scherm.

- **`RobotSpeler`:** Maakt gebruik van heuristiek voor het bieden en de WASM Double Dummy Solver voor foutloos, op expert-niveau tegenspel en afspel.

- **`NetwerkSpeler` (Toekomst):** Een speler wiens acties via een externe netwerkverbinding binnenkomen.

### B. Centrale Game Loop (State Machine)

Het spel volgt een strikte levenscyclus per Board (spel):

1. **Delen / Init:** Genereren via engine of inladen via PBN.

2. **Biedfase:** De beurt gaat cyclisch rond tot drie passen.

3. **Contract & Dummy:** Vaststelling van troef/SA, leider en het openleggen van de dummy.

4. **Spelfase:** 13 slagen lang de beurt doorgeven, waarbij de winnaar van een slag uitkomt en de engine de regels (kleur bekennen) bewaakt.

5. **Scoretelling:** Berekening van de bridge-punten (Imp/Paren).

## 3. Toekomstige Netwerkarchitectuur (TCP/IP / Online Spelen)

Om MyBridge op termijn uit te breiden naar een platform waar spelers niet fysiek achter dezelfde client hoeven te zitten (vergelijkbaar met Bridge Base Online - BBO of het Nederlandse Stepbridge), wordt rekening gehouden met een **client-server / peer-to-peer netwerklaag**:

- **Loskoppeling van UI en Engine:** De state machine en engine draaien idealiter server-side of autoritatief, waarbij clients via WebSockets of TCP/IP acties (biedingen en gespeelde kaarten) verzenden en ontvangen.

- **Asynchrone Berichtpassing:** De `Speler`-interface kan worden geïmplementeerd als een netwerk-adapter (`RemoteNetworkSpeler`), die wacht op een binnenkomend netwerkpacket in plaats van een lokale muisklik of robot-algoritme.

- *Nota bene:* De exacte netwerktopologie en protocollen (bijv. JSON-RPC over WebSockets) worden in een latere fase afzonderlijk gespecificeerd, maar de architectuur houdt hier nu al rekening mee door geen directe koppeling te leggen tussen de UI-laag en de besluitvorming van een speler.

## 4. De Trainingsomgeving & Analytische Doelstellingen

Naast het spelen tegen de computer is **MyBridge** primair ontworpen als een hoogwaardig, professioneel trainingsinstrument voor bridgers. De architectuur ondersteunt de volgende geavanceerde trainingsfunctionaliteiten:

### A. Naspelen en Analyseren (Clubavonden & PBN)

* **Replay & Import:** Dankzij de ingebouwde PBN-import kan een speler de spellen van de eigen clubavond (bijv. geëxporteerd uit NBB-systemen of Bridge-It) direct inladen om specifieke spellen na te spelen en te analyseren.
* **Double Dummy Ondersteuning:** Via de geïntegreerde WebAssembly Double Dummy Solver kan per slag of per kaart direct worden ingezien wat het theoretisch maximale resultaat was (bijv. hoeveel slagen er gehaald konden worden met een bepaalde snit of door slim te introeven).

### B. Terugnemen en Opnieuw Proberen (Time Travel / Undo)

* **Immutabele State Machine:** Omdat de core-engine functioneel en immutabel is opgebouwd, wordt er intern een history-stack bijgehouden van alle biedingen en gespeelde slagen.
* **Alternatieve Lijnen Testen:** Een speler kan een zet of bod "terugnemen" (undo) en vanaf dat punt een alternatieve lijn uitproberen om te zien hoe het spel zich anders ontwikkelt.

### C. Biedsystemen Maken en Testen

* **Configureerbare Conventies:** De architectuur biedt ruimte om biedregels en conventies modulair in te richten. Hierdoor kunnen paren hun eigen systeem (of specifieke afspraken) testen en simuleren tegen robots die volgens dezelfde systemen bieden.

### D. Bidding Practice met een Menselijke Partner via Netwerk

* **Remote Samenwerking:** Door de abstracte `Speler`-interface kan een lokale menselijke speler gekoppeld worden aan een partner op afstand via een netwerklaag (WebSockets / TCP/IP, vergelijkbaar met BBO of Stepbridge). Hierdoor kunnen partners samen biedingsessies draaien en hun afspraken aanscherpen.
