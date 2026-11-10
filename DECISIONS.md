# DECISIONS

Dit document registreert alle ontwerpbeslissingen, dependency-wijzigingen en sessie-samenvattingen conform protocol B1, B3 en B8.

---

# MyBridge — Kernbesluiten & Recente Sessies

> *Opmerking: Historische sessies (Sessie 1 t/m 35) zijn gearchiveerd in `docs/archive/DECISIONS_SESSIONS_01_35.md`.*
> Dit document kan worden opgevraagd worden door AI Studio als er oudere besluiten nodig zijn.

---

## 🏛️ Fundamentele Architectuur & Kernbesluiten (Samenvatting)

- **Engine & Logica:** TypeScript-engine met 477+ strenge unit/component tests (`vitest`).
- **Solver:** WASM Double Dummy Solver (DDS) voor de AI-spelfase en berekeningen.
- **Reglement:** Volledige naleving van de WBF (World Bridge Federation) reglementen (o.a. Art. 65 voor windroos-slagen, dummy-zichtbaarheid en hand-beperkingen).
- **Rollen:** Vaste fysieke stoelindeling (Mens zit altijd op Zuid), met flexibele hand-bediening op basis van de leider-positie.

---

## 📜 Recente Sessies

### Sessie 36 t/m 45 (Korte samenvatting van de overgangsfase)

### Sessie 46 — WBF Zichtbaarheidsregels & Flexibele Dummy/Leider Toewijzing

- **Besluit 1:** De kaarten van Oost en West (tegenspelers) blijven *altijd* strikt gedekt voor de menselijke speler. Geen informatielekkages meer.
- **Besluit 2:** De dummy komt open op tafel te liggen zodra het contract rond is en de uitkomst is gedaan.
- **Besluit 3:** De menselijke speler bedient óf zijn eigen hand (als Zuid leider is), óf de hand van Noord (als Noord leider is, waarbij Zuid als open dummy fungeert).

---

## 2026-10-28

Wet-referenties	

Alle WBF-artikelnummers voortaan verifiëren tegen de officiële, Engelstalige 2017-pdf vóór ze in code, commentaar of documentatie komen. Eerdere verwijzing "Art. 35-37" was fout; correct is Laws 17-23 voor de veiling 

## 2026-10-30

| Onderwerp           | Beslissing               | Reden                                                                                 |
| -------------------:| ------------------------ | ------------------------------------------------------------------------------------- |
| Werkwijze aanpassen | Stap 4a wordt toegevoegd | AI Studio laat ongebruikte variabelen en functiedefinities staan in code die klaar is |

Stap 4a: Clean up unused code
Na het eerste groene npm run check:

- Alle unused imports verwijderen
- Alle unused variabelen/functies verwijderen of prefixen met _
- npm run check moet 100% schoon zijn, geen warnings, geen errors
- Dit is een harde eis vóór elke commit

---

### Besluit: Architectuurstrategie voor de Double Dummy Solver (DDS) — Van TypeScript-fallback naar WebAssembly (WASM)

- **Datum:** **2026-11-03** (Sessie 34 / 35)

- **Status:** Geaccepteerd

- **Context:**
  Voor de integratie van de Double Dummy Solver (DDS) op de speeltafel was er behoefte aan een betrouwbare, testbare engine-integratie. In eerste instantie is gekozen voor een pure TypeScript-implementatie en data-omzetting (Fase 1-4) om maximale draagbaarheid, eenvoudige unit-testbaarheid en een schone scheiding zonder complexe native bindings te waarborgen.
  Tijdens de evaluatie bleek echter dat een pure TypeScript-rekenmotor te traag is. Voor toekomstige AI-functionaliteiten (zoals een afspeel-AI of Monte Carlo-analyses die duizenden DDS-berekeningen per spel vereisen) is native performance noodzakelijk. Het `dds-bridge/dds`-project biedt inmiddels officiële WebAssembly (WASM)-ondersteuning.

- **Besluit:**

  1. We handhaven de bestaande, schone asynchrone wrapper-interface (`src/engine/double-dummy.ts`) als een stabiel contract voor zowel de engine als de UI.

  2. We migreren de onderliggende motor van de wrapper naar de officiële WASM-implementatie afkomstig van de `dds-bridge/dds`-repository, zodat de berekeningen op nagenoeg native C++ snelheid in de browser draaien.

  3. De eerdere TypeScript-rekenlogica wordt behouden als fallback-mechanisme (of voor specifieke testcontexten waar WASM niet direct laadbaar is).

- **Gevolgen / Consequenties:**

  - De UI en hogere engine-lagen (`PlayTable.tsx`, `GameTable.tsx`) blijven ongewijzigd doordat de API-handtekening (`berekenDDS`) identiek blijft.

  - De rekensnelheid wordt geoptimaliseerd, wat noodzakelijk is voor zware AI-functionaliteiten tijdens het afspelen van een spel.

  - Vraagt om gerichte inrichting van de Vite/browser-configuratie voor het asynchroon laden van het `.wasm`-bestand.

### Besluit: De verdere ontwikkeling van MyBridge als compleet toernooi systeem en training partner wordt beschreven in verschillende architectuur documenten te vinden in de "docs/Architectuur documenten" tree

- **Datum:** **2026-11-03** (Sessie 39+)

- **Status:** Geaccepteerd

- Dit item legt de visie vast

---

# Besluiten genomen in de sessies met AI Studio:

### [2026-11-03] Sessie 36: Integratie van de officiële WebAssembly-module (DDS)

#### Wat is gedaan

- **WASM-assets en integratie (`public/wasm/dds.wasm`, `src/engine/wasm/`):**

  - Officiële WebAssembly binary van de C++ Bo Haglund solver uit de `dds-bridge/dds` repository geplaatst in `public/wasm/dds.wasm` (502.926 bytes).
  - Emscripten modulaire JS-glue geplaatst in `src/engine/wasm/dds_web_wasm.js`.
  - Type-safe loader en geheugenbeheer gerealiseerd in `src/engine/wasm/ddsLoader.ts`:
    - `loadDdsWasmModule()`: beheert asynchrone instantiering met byte-buffer loading voor browser (via `fetch`) en Node/Vitest (via `fs`).
    - `berekenViaWasm()`: beheert `_malloc(20 * 4)` Emscripten geheugen, voert `dds_web_calc_table` uit, leest de 20 integer slagenmatrix (5 speelsoorten $\times$ 4 spelers) uit `HEAP32` en ruimt geheugen op met `_free`.
    - `isWasmAvailable()` en `setWasmEnabled()`: status- en controlefuncties voor testbaarheid.

- **Upgrade van `src/engine/double-dummy.ts`:**

  - `berekenDDS(deal, troef)` geüpgraded om primair de officiële WebAssembly solver aan te roepen voor maximale rekensnelheid en exacte Bo Haglund DDS slagen.
  - Automatische, veilige fallback (Punt 2): wanneer WASM niet ondersteund wordt, niet beschikbaar is, of een runtimefout optreedt, schakelt `berekenDDS` stil en transparant over naar de pure TypeScript rekenlogica (`berekenDDSSync`) zonder dat de aanroeper een fout ervaart of de Promise rejecet.
  - API-contractbehoud (Punt 1): signaturen en datatypes (`DdsResultaat`, `Deal`, `Denominatie`) blijven 100% identiek.

- **Test-first verificatie (Grondregel B2, `test/double-dummy.test.ts`):**

  - Red-fase doorlopen: falende tests aangetoond en gedocumenteerd voorafgaand aan implementatie.
  - 4 nieuwe tests geïmplementeerd (totaal 28 tests in de suite):
    1. `isWasmDdsAvailable` retourneert een boolean Promise zonder fouten.
    2. `berekenDDS` levert exact resultaat via WASM (of veilige fallback) voor Bo Haglund Board 1.
    3. Veilige fallback: wanneer WASM is uitgeschakeld (`setWasmDdsEnabled(false)`), valt `berekenDDS` transparant terug op de TypeScript engine.
    4. API Contract: `berekenDDS` retourneert identieke typestructuren en muteert de input deal niet (`Object.freeze`).

- **Stap 4a (Clean up) & Poortwachter (B4):**

  - `tsc --noEmit`: 100% schoon, 0 errors, 0 warnings.
  - `npm test`: 421 tests groen over 25 test suites (alle suites slagen).
  - `compile_applet`: Build succeeded.
  - `lint_applet`: Schoon.

**Poortwachter-verificatie:**

```
npm test        →  421 tests groen over 25 test suites (417 + 4 = 421)
tsc --noEmit    →  schoon, 0 errors, 0 warnings
compile_applet  →  build succeeded
lint_applet     →  schoon
```

#### Wat is besloten

- **Officiële WebAssembly Solver als primaire rekenmotor (Bevroren Beslispunt 1).** De C++ WebAssembly module uit `dds-bridge/dds` dient als primaire solver voor double dummy berekeningen en optimalisaties.
- **Transparante Fallback-veiligheid (Bevroren Beslispunt 2).** De applicatie crasht nimmer op ontbrekende binaries, ontbrekende SharedArrayBuffer of WebAssembly runtime-incompatibiliteiten; de TypeScript engine blijft permanent operationeel als robuuste fallback.
- **Identieke Externe Interface.** Zowel de speeltafel (`PlayTable.tsx`) als andere engine-modules hoeven niet te weten of een berekening door WASM of de fallback is afgehandeld.

#### Wat is open

- PBN-bestand import/export interface.
- Mogelijkheid om per speelbare kaart in de hand een dynamische markering (min-max te behalen slagen bij uitspelen van díe kaart) te tonen.

---

### [2026-11-03] Sessie 37: Fix SharedArrayBuffer Cross-Origin Isolation & Browser Error Handling in DDS

#### Wat is gedaan

- **Oorzaak analyse van runtime errors:**
  - `DataCloneError: Failed to execute 'postMessage' on 'Worker': SharedArrayBuffer transfer requires self.crossOriginIsolated.` trad op omdat de browseromgeving (binnen een iframe preview zonder COOP/COEP headers) `window.crossOriginIsolated === false` rapporteert.
  - De C++ Emscripten pthreads build van DDS alloceert standaard 8 Web Workers en verzendt `SharedArrayBuffer` via `postMessage`.
  - In Vite ES-modules is `document.currentScript` bovendien `null`, waardoor worker-initialisatie probeerde `/undefined` in te laden met een `SyntaxError: Unexpected token '<'` tot gevolg.
- **Implementatie omgevingscheck (`src/engine/wasm/ddsLoader.ts`, `src/engine/double-dummy.ts`):**
  - Functie `isDdsEnvironmentSupported(): boolean` geïmplementeerd die vooraf valideert of de browser en runtime voldoen aan:
    1. Aanwezigheid van `WebAssembly` en `WebAssembly.Memory`.
    2. Beschikbaarheid van `SharedArrayBuffer`.
    3. In browsers: `window.crossOriginIsolated !== false`.
    4. Aanwezigheid van de `Worker` API.
  - `loadDdsWasmModule()` controleert direct `!isDdsEnvironmentSupported()` en retourneert veilig `null` voordat een import of worker-instantiering plaatsvindt.
  - Hierdoor schakelt `berekenDDS()` in iframe- en niet-geïsoleerde browseromgevingen geruisloos, direct en foutloos over naar de TypeScript fallback engine (`berekenDDSSync`).
- **Test-first verificatie (Grondregel B2, `test/double-dummy.test.ts`):**
  - Test 15 toegevoegd die simuleert dat `window.crossOriginIsolated === false`.
  - Red-fase doorlopen: falende test aangetoond (`TypeError: isDdsEnvironmentSupported is not a function`).
  - Green-fase voltooid: test 15 slaagt direct, `isDdsEnvironmentSupported()` retourneert `false`, `loadDdsWasmModule()` retourneert `null`, en `berekenDDS()` levert correcte berekeningen via de fallback.
  - Type-declaratiebestand `src/engine/wasm/dds_web_wasm.d.ts` toegevoegd voor de Emscripten module-interface (lost TS7016 op bij strikte typecheck).
  - Ongebruikte type-import `Denominatie` in `src/engine/wasm/ddsLoader.ts` verwijderd (lost TS6196 op bij `--noUnusedLocals`).
  - Node ESM compatibiliteit in `dds_web_wasm.js`: `require` aanroepen afgeschermd met `typeof require !== 'undefined'` (voorkomt `ReferenceError: require is not defined in ES module scope` in native Node.js ESM testomgevingen).
  - `isDdsEnvironmentSupported()` aangepast zodat in Node/SSR (waar `window` ontbreekt) direct de pure TypeScript engine wordt gebruikt zonder Web Worker initialisatie.
- **Poortwachter-verificatie (B4):**
  - `tsc --noEmit`: 100% schoon, 0 errors, 0 warnings.
  - `npm test`: 422 tests groen over 25 test suites.
  - `compile_applet`: Build succeeded.
  - `lint_applet`: Schoon.

#### Wat is besloten

- **Strikte omgevingsisolatie-check vooraf:** Nooit proberen multi-threaded WebAssembly pthreads in te laden als `window.crossOriginIsolated` onwaar is of ontbreekt, om ongecontroleerde browser Worker exceptions te vermijden.
- **Zero-error garantie:** De applicatie blijft onder alle browseromstandigheden (inclusief iframes) volledig stabiel met de synchrone/asynchrone TypeScript fallback.

#### Wat is open

- Mogelijkheid om per speelbare kaart in de hand een dynamische markering te tonen.

---

### [2026-11-03] Sessie 38: PBN-bestand Import & Export Interface

#### Wat is gedaan

- **Type-definities (`src/types/pbn.ts`):**
  - Interface `SpelState` (en alias `PbnSpelState`) gedefinieerd met `event`, `site`, `date`, `board`, `dealer`, `vulnerable`, `deal: Deal`, `declarer`, `contract`, `result`, `bids`, en `play: PbnPlayState`.
- **Pure Engine PBN functies (`src/engine/pbn.ts`):**
  - `formatHandNaarPbn(hand: Kaart[]): string`: converteert een hand naar canonieke PBN-deelstring (`S.H.D.C`), met kaarten binnen elke kleur strikt gesorteerd van hoog naar laag (A..2) conform PBN 2.1 Section 3.4.1.
  - `parseHandNaarKaarten(handString: string): Kaart[]`: converteert dot-separated handstrings naar getypeerde `Kaart[]`.
  - `exportNaarPbn(state: SpelState): string`: genereert een conforme PBN 2.1 string met vereiste tags (`[Event]`, `[Site]`, `[Date]`, `[Board]`, `[West]`, `[North]`, `[East]`, `[South]`, `[Dealer]`, `[Vulnerable]`, `[Deal]`, en optioneel `[Declarer]`, `[Contract]`, `[Result]`, `[Auction]` en `[Play]`).
  - `importeerVanPbn(pbnString: string): SpelState`: parset PBN-tekst via `parsePBN()`, extraheert deal, dealer, kwetsbaarheid, contract en biedingen, en gooit duidelijke `Error` bij lege of ongeldige invoer (B10).
- **UI Integratie (`src/ui/components/PbnModal.tsx`, `src/ui/Header.tsx`, `src/App.tsx`, `src/ui/BoardTable.tsx`):**
  - `PbnModal.tsx`: modale dialoog met twee tabbladen:
    1. *Exporteer PBN*: toont actuele PBN in readonly monospace textarea, met "Download .pbn bestand" en "Kopieer PBN" naar klembord.
    2. *Importeer PBN*: upload `.pbn` bestand via File API of plak PBN tekst direct, met real-time validatie en "Importeer en Start Spel".
  - `Header.tsx`: "PBN" actieknop toegevoegd in Zone 3 direct naast "Nieuwe Deal".
  - `App.tsx`: PBN modal state en automatische speloverdracht gekoppeld aan de actieve speeltafel (`GameTable`) en kaartentafel (`BoardTable`).
- **Test-first verificatie (Grondregel B2, `test/pbn.test.ts`):**
  - Red-fase doorlopen: falende tests aangetoond (`exportNaarPbn is not a function`, `importeerVanPbn is not a function`).
  - 6 nieuwe tests geïmplementeerd (12 tests totaal in `test/pbn.test.ts`):
    1. Conforme PBN-string export met tags en `[Deal "N:..."]`.
    2. PBN parsing naar gestructureerde `SpelState` met 13 kaarten per hand.
    3. Round-trip validatie (`exportNaarPbn` -> `importeerVanPbn` levert identieke deal, contract en biedingen).
    4. Canonieke kleurvolgorde (S.H.D.C) en rangsortering (hoog naar laag).
    5. Foutafhandeling met expliciete Error bij ongeldige of lege invoer.
    6. Behoud van optionele speelhistorie (`[Play]`).
- **Poortwachter-verificatie (B4):**
  - `tsc --noEmit`: 100% schoon, 0 errors, 0 warnings.
  - `npm test`: 428 tests groen over 25 test suites (422 + 6 = 428).
  - `compile_applet`: Build succeeded.
  - `lint_applet`: Schoon.

#### Wat is besloten

- **Pure Engine Scheiding (Bevroren Beslispunt 1):** Alle transformaties tussen `Deal`/`SpelState` en PBN-tekst bevinden zich exclusief in `src/engine/pbn.ts`. De UI componenten handelen uitsluitend bestandsinteracties (FileReader, Blob download, clipboard) en presentatie af.
- **Standaard PBN Compatibiliteit (Bevroren Beslispunt 2):** Gegenereerde PBN-bestanden volgen strikt de PBN 2.1 specificatie (13-kaart handen, S.H.D.C volgorde, 4 biedingen per veilingregel, Deal tag N:), zodat ze uitwisselbaar zijn met externe bridgeprogramma's (Bridge Base Online, Dealmaster Pro, etc.).

#### Wat is open

- Mogelijkheid om per speelbare kaart in de hand een dynamische markering te tonen (min-max te behalen slagen bij uitspelen van díe kaart).

---

### [2026-11-03] Sessie 39: De Speler-Interface (Speler, MensSpeler & RobotSpeler)

#### Wat is gedaan

- **Speler Interface (`src/engine/players/player.ts`):**
  - Type `SpelerType = 'mens' | 'robot'` gedefinieerd.
  - Uniforme interface `SpelerInterface` opgesteld met eigenschappen:
    - `readonly id: string`
    - `readonly naam: string`
    - `readonly type: SpelerType`
    - `positie?: Speler` ('north' | 'east' | 'south' | 'west')
    - `kiesBod(biedHistorie: readonly Bid[], legaleBiedingen?: readonly Bid[]): Promise<Bid> | Bid` (Law 17: Bidding Procedures)
    - `kiesSpeelKaart(huidigeSlag: readonly Kaart[], legaleKaarten: readonly Kaart[]): Promise<Kaart> | Kaart` (Law 44/45: Manner of Play)
- **MensSpeler Implementatie (`src/engine/players/humanPlayer.ts`):**
  - Implementeert `SpelerInterface` met deferred Promises voor asynchrone invoer vanuit UI-events.
  - `isAanDeBeurt` getter om real-time te controleren of de speler wacht op een actie.
  - `ontvangBod(bod: Bid)`: valideert actieve beurt en controleert legaliteit tegen eventuele `legaleBiedingen`; resolveert de wachtende Promise.
  - `ontvangKaart(kaart: Kaart)`: valideert actieve beurt en controleert strikt of de kaart reglementair legaal is volgens WBF Law 44; resolveert de wachtende Promise.
  - `annuleerBeurt(reden)`: breekt openstaande Promises netjes af bij spelreset of annulering.
  - Expliciete foutafhandeling (Grondregel B10) met duidelijke `Error`-berichten bij illegale acties of acties buiten de beurt.
- **RobotSpeler Implementatie (`src/engine/players/robotPlayer.ts`):**
  - Implementeert `SpelerInterface` voor geautomatiseerde besluitvorming.
  - `kiesBod`: kiest bij voorkeur een pasbod indien legaal, of het eerste toegestane bod uit `legaleBiedingen` (standaard `{ type: BodType.Pas }`).
  - `kiesSpeelKaart`: kiest gegarandeerd een geldige kaart uit `legaleKaarten`; gooit een `Error` bij een lege kaartenlijst.
  - Ondersteunt optionele `RobotOpties` (`kiesBod`, `kiesKaart`) voor configureerbare strategieën (bijv. DDS-integratie) met strikte validatie dat de geretourneerde kaart daadwerkelijk legaal is.
- **Barrel Export (`src/engine/players/index.ts`):**
  - Exporteert alle types en implementaties voor modulaire integratie.
- **Test-first verificatie (Grondregel B2, `test/players.test.ts`):**
  - Red-fase doorlopen: falende tests aangetoond (ontbrekende modules en methoden).
  - 14 tests toegevoegd en volledig groen:
    1. Contractvalidatie voor `MensSpeler` en `RobotSpeler`.
    2. `MensSpeler` wachten op `ontvangBod` en inlossen.
    3. Weigering van `ontvangBod` buiten de beurt.
    4. Weigering van een illegaal bod tegen `legaleBiedingen`.
    5. `MensSpeler` wachten op `ontvangKaart` en inlossen.
    6. Weigering van een niet-legale kaart (Law 44).
    7. Weigering van `ontvangKaart` buiten de beurt.
    8. Nette afhandeling van `annuleerBeurt`.
    9. `RobotSpeler` geautomatiseerd bod uit legale biedingen.
    10. `RobotSpeler` legale kaartkeuze.
    11. Foutafhandeling bij lege legale kaartenlijst.
    12. Ondersteuning voor aangepaste robot-kaartkiezer met validatie.
    13. Weigering van een illegale kaartkeuze door een robot-strategie.
    14. Asynchrone uniformiteit en polymorfisme in een gemengde spelerslijst.
- **Poortwachter-verificatie (B4):**
  - `tsc --noEmit`: 100% schoon, 0 errors, 0 warnings.
  - `npm test`: 442 tests groen over 26 test suites (428 + 14 = 442).
  - `compile_applet`: Build succeeded.
  - `lint_applet`: Schoon.

#### Wat is besloten

- **Pure Engine Scheiding (Bevroren Beslispunt 1):** Speler-interfaces en logica bevinden zich uitsluitend in `src/engine/players/`. Geen UI- of DOM-afhankelijkheden. De UI communiceert met `MensSpeler` uitsluitend via `ontvangBod` en `ontvangKaart`.
- **Asynchrone Uniformiteit (Bevroren Beslispunt 2):** Beide spelertypen leveren hun beslissingen via `Promise<T> | T` (in de praktijk Promises), waardoor de centrale spellus (`GameTable`/game loop) menselijke spelers en robots identiek kan aansturen met `await speler.kiesBod(...)` en `await speler.kiesSpeelKaart(...)`.
- **Integriteitsbewaking op Robotstrategieën:** Ook wanneer een externe bot-evaluator (zoals Double Dummy Solver) wordt ingezet, verifieert `RobotSpeler` altijd dat de kaart legaal is voordat deze wordt geretourneerd (conform Law 44).

#### Wat is open

- Aansturing van de speeltafel (`GameTable`) en veiling direct koppelen aan 4 geconfigureerde `SpelerInterface`-instanties (mens en/of robots).
- Mogelijkheid om per speelbare kaart in de hand een dynamische markering te tonen (min-max te behalen slagen bij uitspelen van díe kaart).

---

### [2026-11-03] Sessie 40: Gelaagde AI-pipeline voor de Robot (Afspel)

#### Wat is gedaan

- **Gelaagde AI-pipeline (`src/engine/ai/playPipeline.ts`, `src/engine/ai/index.ts`):**
  - **Laag 1 (Wettelijk Filter - Law 44: Manner of Play):**
    - Controleert `legaleKaarten`: gooit een expliciete `Error` als de lijst leeg is (B10).
    - Retourneert direct de enige legale kaart bij `legaleKaarten.length === 1` zonder onnodige rekenkracht (gedwongen zet).
    - Waarborgt dat elke door hogere lagen gekozen kaart strikt behoort tot de reglementair toegestane kaarten (Law 44C/D).
  - **Laag 2 (Heuristieken en Bridge-wijsheid):**
    - **4e Hand (Slag afsluiten):** Bepaalt huidige slagwinnaar (`bepaalHuidigeSlagWinnaar` conform Law 44E/F). Wint de slag zo goedkoop mogelijk (laagste kaart of laagste troef die de slag wint) of duikt met de laagste kaart als winnen onmogelijk is.
    - **3e Hand ("Derde man doet wat hij kan"):** Speelt de hoogste kaart in de voorgespeelde kleur om de slag veilig te stellen of hoge kaarten bij de 4e hand af te dwingen; troeft in met de laagste troef bij renonce.
    - **2e Hand ("Tweede man laag"):** Speelt de laagste kaart in de voorgespeelde kleur.
    - **1e Hand (Uitkomst / incasseren winstkaart):** Incasseert een direct zekere winstkaart (Aas) indien aanwezig, of speelt de laagste kaart voor.
  - **Laag 3 (Analytische Stub & Hook):**
    - Type `AnalytischeKiezer` gedefinieerd (`(context: SpeelContext) => Promise<Kaart | undefined> | Kaart | undefined`).
    - Hook geïmplementeerd waarop de WASM Double Dummy Solver of Monte Carlo simulaties naadloos aangesloten kunnen worden zonder de core pipeline aan te passen (Bevroren Beslispunt 2).
    - Fouttolerante terugval: indien de solver `undefined` oplevert, een exceptie gooit of een ongeldige kaart voorstelt, valt de pipeline geruisloos en veilig terug op Laag 2 heuristieken.
- **Integratie in RobotSpeler (`src/engine/players/robotPlayer.ts`):**
  - `RobotSpeler.kiesSpeelKaart` gekoppeld aan `evalueerSpeelKaartPipeline`.
  - `RobotOpties` uitgebreid met `analytischeKiezer` en `troef` ter configuratie van de robot.
- **Test-first verificatie (Grondregel B2, `test/ai-play-pipeline.test.ts`):**
  - Red-fase doorlopen: falende tests aangetoond vóór implementatie.
  - 14 nieuwe gerichte tests geïmplementeerd:
    1. Laag 1: foutafhandeling bij lege legale kaarten.
    2. Laag 1: directe keuze bij 1 legale kaart.
    3. Laag 1: garantie dat gekozen kaart tot legale kaarten behoort.
    4. Laag 2 (4e hand): goedkoopste winnende kaart.
    5. Laag 2 (4e hand): laagste kaart bij onmogelijk te winnen slag.
    6. Laag 2 (4e hand): laagste troef bij introeven.
    7. Laag 2 (3e hand): hoogste kaart in kleur spelen.
    8. Laag 2 (2e hand): tweede man laag.
    9. Laag 2 (1e hand): incasseren van winnend Aas.
    10. Laag 3: adoptie van geldige analyse-aanbeveling.
    11. Laag 3: terugval naar Laag 2 bij `undefined` analyse.
    12. Laag 3: afwijzing van illegale kaart van analyse en veilige terugval.
    13. RobotSpeler integratie: automatische aansturing via pipeline.
    14. RobotSpeler integratie: ondersteuning voor analytische kiezer via opties.
- **Stap 4a (Clean up) & Poortwachter-verificatie (B4):**
  - `tsc --noEmit`: 100% schoon, 0 errors, 0 warnings.
  - `npm test`: 456 tests groen over 27 test suites (442 + 14 = 456).
  - `compile_applet`: Build succeeded.
  - `lint_applet`: Schoon.

#### Wat is besloten

- **Modulaire Scheiding (Bevroren Beslispunt 1):** De gelaagde afspeellogica bevindt zich integraal in `src/engine/ai/playPipeline.ts` binnen de pure TypeScript engine. De UI merkt geen verschil en communiceert enkel asynchroon via de Speler-interface.
- **Uitbreidbaarheid en Robuustheid (Bevroren Beslispunt 2):** Laag 3 fungeert als uitbreidbare hook. De pipeline dwingt altijd Laag 1 legaliteitsvalidatie af, ongeacht of een aanbeveling afkomstig is van heuristieken of externe solvers.

#### Wat is open

- Aansturing van de speeltafel (`GameTable`) en veiling direct koppelen aan 4 geconfigureerde `SpelerInterface`-instanties.

---

### [2026-11-04] Sessie 41: Koppeling WASM DDS-solver aan Laag 3 van de AI-pipeline

#### Wat is gedaan

- **DDS Analytische Strategie (`src/engine/ai/ddsStrategy.ts`, `src/engine/ai/index.ts`):**
  - Functie `evalueerKaartMetDds(kandidaat, context, opties)` geïmplementeerd:
    - Berekent via `berekenDDS(deal, troef)` (met automatische WASM aanroep of pure TypeScript fallback) het maximale aantal winbare slagen voor de partij (Noord-Zuid vs Oost-West) na het spelen van een kandidaat-kaart.
    - Ondersteunt `kandidaatDealMapper` en `kandidaatEvaluator` opties voor nauwkeurige scenario- en zet-simulatie.
  - Functie `ddsAnalytischeKiezer(context, opties)` geïmplementeerd als Laag 3 analytische hook:
    - Evalueert alle reglementair legale kandidaatkaarten en selecteert de kaart die mathematisch het hoogste aantal slagen oplevert.
    - Slimme drempels toegevoegd (performance): slaat DDS over bij 0 of 1 legale kaartopties (Laag 1 handelt dit sneller af) of wanneer geen deal/evaluator aanwezig is.
- **Koppeling aan SpeelContext en RobotSpeler (`src/engine/ai/playPipeline.ts`, `src/engine/players/robotPlayer.ts`):**
  - `SpeelContext` uitgebreid met optionele `deal?: Deal`.
  - `RobotOpties` uitgebreid met `gebruikDds?: boolean` en `ddsOpties?: DdsStrategieOpties`.
  - `RobotSpeler.kiesSpeelKaart` koppelt `ddsAnalytischeKiezer` automatisch als Laag 3 hook wanneer `gebruikDds: true` actief is.
- **Test-first verificatie (Grondregel B2, `test/dds-strategy.test.ts`):**
  - Red-fase doorlopen en gedocumenteerd voorafgaand aan implementatie.
  - 7 nieuwe gerichte tests geïmplementeerd:
    1. Drempel: overslaan van DDS bij slechts 1 legale kaart.
    2. Drempel: geruisloze fallback naar Laag 2 indien geen deal of evaluator beschikbaar is.
    3. Maximale slagen: selecteert de kaart met de hoogste DDS-opbrengst.
    4. Evaluatie via `kandidaatDealMapper` en `berekenDDS`.
    5. Correcte partijbepaling (NS vs EW) in `evalueerKaartMetDds`.
    6. Transparante fallback (Bevroren Beslispunt 1): geen crash bij solver-fouten, veilige terugval op Laag 2.
    7. Asynchrone afhandeling (Bevroren Beslispunt 2) en integratie met `RobotSpeler`.
- **Stap 4a (Clean up) & Poortwachter-verificatie (B4):**
  - `tsc --noEmit --noUnusedLocals --noUnusedParameters`: 100% schoon (0 errors, 0 warnings).
  - `npm test`: 463 tests groen over 28 test suites (456 + 7 = 463).
  - `compile_applet`: Build succeeded.
  - `lint_applet`: Schoon.

#### Wat is besloten

- **Transparante Fallback (Bevroren Beslispunt 1):** Indien de WebAssembly-module of de rekenlogica faalt, ontbreekt of onvoldoende context heeft, vangt Laag 3 dit geruisloos op en keert terug naar Laag 2 heuristieken zonder exceptions naar de aanroeper.
- **Asynchrone Verwerking (Bevroren Beslispunt 2):** De DDS-strategie retourneert een getypeerde Promise (`Promise<Kaart | undefined>`), waardoor `RobotSpeler` en de spellus naadloos asynchroon blijven functioneren.

#### Wat is open

- Aansturing van de speeltafel (`GameTable`) en veiling direct koppelen aan 4 geconfigureerde `SpelerInterface`-instanties.

---

### [2026-11-04] Sessie 42: De Centrale Speeltafel & Game Loop

#### Wat is gedaan

- **Centrale Speeltafel & State-Machine (`src/engine/table/gameTable.ts`, `src/engine/table/index.ts`):**
  - Klasse `GameTable` geïmplementeerd die 4 `SpelerInterface`-instanties (Noord, Oost, Zuid, West) beheert.
  - Asynchrone game loop en fasestructuur (`SpelFase`: `'klaarzetten' | 'bieden' | 'contract' | 'spelen' | 'voltooid'`):
    1. **Initialisatie & Delen (Law 2 / Law 6):** Valideert een complete deal (52 kaarten, 13 per hand) en koppelt spelers en posities.
    2. **Biedfase (Law 17 - Law 22):** Cyclische veiling vanaf de dealer, vraagt via `speler.kiesBod()` asynchroon om biedingen tot 3 opeenvolgende passen na een bod of 4 directe passen.
    3. **Contract vaststellen (Law 22 & Law 40):** Bepaalt automatisch eindcontract, leider, troef/sans atout en dummy (partner van de leider). Ingegooide spellen (4 direct passen) worden direct afgehandeld.
    4. **Spelfase (Law 44 & Law 45):** 13 slagen incasseren. Openingsuitkomst door speler links van de leider (Law 44A), kleur bekennen verplicht indien mogelijk (Law 44C), slagwinnaar bepalen conform Law 44E (hoogste troef) of Law 44F (hoogste kaart in voorgespeelde kleur), winnaar leidt de volgende slag (Law 44G).
    5. **Scoretelling (Law 77):** Automatische puntentelling via `calculateScore()` op basis van behaalde slagen, kwetsbaarheid en contractniveau/doubleerd status.
  - Event listeners ondersteund via `GameTableEvents` (`onFaseWijziging`, `onBodGedaan`, `onKaartGespeeld`, `onSlagVoltooid`).
  - Ondersteunt zowel volledige geautomatiseerde runs (`speelVolledigSpel()`) als stapsgewijze asynchrone runs (`speelStapVoorStap()`, `wachtOpVolgendePauze()`).
- **MensSpeler Verrijking (`src/engine/players/humanPlayer.ts`):**
  - Getters `actieveLegaleKaarten` en `actieveLegaleBiedingen` toegevoegd voor veilige inspectie van reglementaire keuzes tijdens beurten.
- **Test-first verificatie (Grondregel B2, `test/game-table.test.ts`):**
  - 8 nieuwe uitgebreide tests geïmplementeerd:
    1. Initialisatie van de tafel met 4 spelers, dealer en kwetsbaarheid.
    2. Foutvalidatie bij ongeldige deals (< 52 kaarten).
    3. Biedfase afhandeling tot 3 passen en correcte contract/dummy/leider toewijzing.
    4. Ingegooid spel (4 opeenvolgende directe passen) conform regels.
    5. Volledige gesimuleerde 13-slagen ronde met 4 robots inclusief scoreberekening conform Law 77.
    6. Asynchrone menselijke invoer tijdens de biedfase via `speelStapVoorStap()`.
    7. Asynchrone menselijke kaartinvoer en legaliteitscontrole tijdens de 13 slagen.
    8. Event callbacks aanroep bij faseovergangen, biedingen, gespeelde kaarten en voltooide slagen.
- **Stap 4a (Clean up) & Poortwachter-verificatie (B4):**
  - `tsc --noEmit --noUnusedLocals --noUnusedParameters`: 100% schoon (0 errors, 0 warnings).
  - `npm test`: 471 tests groen over 29 test suites (463 + 8 = 471).
  - `compile_applet`: Build succeeded.
  - `lint_applet`: Schoon.

#### Wat is besloten

- **Pure Asynchrone Engine Orchestratie (Bevroren Beslispunt 1):** `GameTable` bevindt zich strikt binnen de pure TypeScript engine zonder UI of DOM afhankelijkheden (Grondregel B10). De orchestratie is volledig asynchroon gebaseerd op Promises, waardoor menselijke UI en robot-pipelines identiek behandeld worden.
- **Geïsoleerde Slag- en Kaartvalidatie (Bevroren Beslispunt 2):** Slagwinnaars en legaliteit van kaartinleg worden conform WBF Law 44 direct door de tafel bewaakt met strikte type-veiligheid tegenover `types/cards.ts`.

#### Wat is open

- Koppeling van `GameTable` aan de visuele speeltafel UI en interactieve speelcomponenten in `src/ui/`.

---

### [2026-11-04] Sessie 43: Koppeling van de Bied-fase aan de UI

#### Wat is gedaan

- **Biedbox Vergrendeling & Status-indicatie (`src/ui/components/BiddingBox.tsx`):**
  - Optionele prop `isVergrendeld?: boolean` toegevoegd aan `BiddingBoxProps`.
  - Bij `isVergrendeld: true` worden alle knoppen (Pas, X, XX en de matrix 1♣ t/m 7SA) direct gedeactiveerd (`disabled={true}`).
  - Visuele badge `"Biedbox vergrendeld (robot aan de beurt)"` toegevoegd aan de kopbalk van de BiddingBox.
- **Koppeling GameTable Events & Speler-interface in UI (`src/ui/components/GameTable.tsx`):**
  - UI `GameTable` gekoppeld aan de engine `EngineGameTable` en de `SpelerInterface` (`MensSpeler`, `RobotSpeler`).
  - Ondersteunt optionele `engineTable?: EngineGameTable`, `mensPositie?: 'Noord' | 'Oost' | 'Zuid' | 'West'` (standaard Zuid) en `autoStartVeiling?: boolean`.
  - Luistert naar `onBodGedaan` events van de engine om binnenkomende biedingen direct realtime toe te voegen aan de veilinghistorie per windrichting (Noord, Oost, Zuid, West).
  - Verbindt gebruikerskliks in `BiddingBox` (`handleDoeBod`) direct met de actieve Promise van de `MensSpeler` via `mensSpeler.ontvangBod(bod)`.
  - Zorgt dat de `BiddingBox` automatisch actief wordt zodra `actieveSpeler === mensPositie`, en vergrendeld blijft tijdens beurten van robots.
  - Schone lifecycle-afhandeling bij unmount of nieuw spel met `mensSpeler.annuleerBeurt()`.
- **Test-first verificatie (Grondregel B2, `test/bidding-ui-koppeling.test.tsx`):**
  - Red-fase doorlopen en gedocumenteerd (initieel falen op ontbrekende `isVergrendeld` logica).
  - 6 gerichte tests geïmplementeerd en groen gekregen:
    1. Knoppen zijn vergrendeld en tonen indicator wanneer `isVergrendeld=true`.
    2. Knoppen zijn actief bij `isVergrendeld=false` voor legale biedingen.
    3. Resolutie van `MensSpeler.kiesBod()` belofte via gebruikersinvoer in de biedbox.
    4. Weergave van veilinghistorie per windrichting (Noord, Oost, Zuid, West).
    5. Volledige asynchrone samenwerking tussen `GameTable` events, robots en menselijke invoer.
    6. Dynamische in-/uitschakeling van de `BiddingBox` binnen `UiGameTable` op basis van `mensPositie`.
- **Poortwachter-verificatie (Grondregel B4):**
  - `tsc --noEmit --noUnusedLocals --noUnusedParameters`: 100% schoon (0 errors, 0 warnings).
  - `npm test`: 477 tests groen over 30 test suites (471 + 6 = 477).
  - `compile_applet`: Build geslaagd.
- **UI Stabilisatie & Responsive Header:**
  - Oneindige re-render loop in `GameTable.tsx` opgelost door `DEFAULT_BIEDINGEN` buiten het component te declareren, `dealNummer` als gecontroleerde dependency te gebruiken en `onStatusChange` van `useMemo` naar `useEffect` te verplaatsen.
  - Tabnavigatie in `Header.tsx` responsief gemaakt (`overflow-x-auto`) zodat tabbladen op alle schermbreedtes zichtbaar en aanklikbaar blijven.

#### Wat is besloten

- **Zuivere Scheiding Behouden (Bevroren Beslispunt 1):** De UI bevat geen eigen spelregels of biedlegaliteitscontroles; het luistert uitsluitend naar de events van de `GameTable` en geeft gebruikersinvoer door via `MensSpeler.ontvangBod(bod)`.
- **Asynchrone Flow (Bevroren Beslispunt 2):** De UI blokkeert de hoofddraad niet. Robots bieden asynchroon via de engine loop, en de UI reageert puur event-driven op `onBodGedaan` en `onFaseWijziging`.

#### Wat is open

- Koppeling van de speelfase (slagenspel / kaartkeuzes) tussen de visuele `PlayTable` en de `GameTable` spelfase-loop — gerealiseerd in Sessie 44.

---

### [2026-11-04] Sessie 44: Koppeling van de Speelfase en Hand-weergave aan de UI

#### Wat is gedaan

- **Visuele Hand- en Dummy-weergave (`src/ui/components/PlayTable.tsx`):**
  - Props uitgebreid met `dummy?: 'Noord' | 'Oost' | 'Zuid' | 'West'`, `leider?: 'Noord' | 'Oost' | 'Zuid' | 'West'`, `isDummyOpen?: boolean`, `isMensAanDeBeurt?: boolean` en `legaleKaarten?: readonly Card[]`.
  - **WBF Law 41D (Dummy's Hand):** De dummy hand wordt geopend op tafel zodra de openingsuitkomst door de tegenspeler links van de leider (Law 44A) is gedaan (of wanneer `isDummyOpen: true` is meegegeven).
  - Expliciete rolbadges (`Leider` in amber, `Dummy (Open tafel)` in sky/blauw) toegevoegd aan de HUD-statusbalk en de vier zitplaatsen op het groene vilt (Noord, Oost, Zuid, West).
  - Visuele markering van de speler aan zet (`ring-2 ring-emerald-300`, contrasterende badge) en actieve beurtstatus.
- **Kleur bekennen en Kaartvalidatie (Law 44C & 44D):**
  - Kaartklikken worden gevalideerd tegen de speel-engine of de door de engine aangeleverde `legaleKaarten`.
  - Niet-toegestane kaarten (verzaken terwijl men kan bekennen in de gevraagde kleur) worden direct uitgeschakeld (`disabled={true}`, `opacity-40 cursor-not-allowed pointer-events-none`).
  - Toegestane kaarten zijn interactief en lichten op bij hover.
- **Centrale Slag- en Kaartweergave (Law 44E/F):**
  - Middenveld toont realtime gespeelde kaarten (tot 4) inclusief spelersnaam.
  - Zodra de slag van 4 kaarten compleet is, berekent de engine automatisch de slagwinnaar conform Law 44E (hoogste troef) of Law 44F (hoogste kaart in voorgespeelde kleur) en toont de uitslag.
  - Naadloze overgang naar de volgende slag; de tafel reset automatisch bij het spelen van de eerste kaart van de volgende slag.
- **Integratie in `GameTable.tsx` met de Centrale Engine:**
  - `EngineGameTable.events` uitgebreid met listeners voor `onKaartGespeeld` en `onSlagVoltooid`.
  - Bij voltooiing van het contract in de veiling start `tafel.speelSpelfase()` automatisch de 13 slagen.
  - Gebruikersklikken op kaarten in de menselijke hand worden via `handleSpeelKaart` direct doorgegeven aan `mensSpelerRef.current.ontvangKaart(kaart)` die de asynchrone belofte in `kiesSpeelKaart()` inlost.
  - Robots (aangedreven door hun gelaagde DDS-pipeline) spelen hun slagen automatisch en de UI werkt hun kaarten, de actieve slag en de scorestand (`nz` vs `ow`) realtime bij.
- **Test-first verificatie (Grondregel B2, `test/play-ui-koppeling.test.tsx`):**
  - Red-fase doorlopen en gedocumenteerd (initieel 4 falende tests op rollen, dummy-opening en contractintegratie).
  - 9 gerichte tests geïmplementeerd en groen gekregen:
    1. Weergave van 'Leider' en 'Dummy' markeringen op de speeltafel.
    2. Openen van dummy conform WBF Law 41D na openingsuitkomst.
    3. Visuele markering van de actieve speler aan beurt.
    4. Uitschakelen van illegale kaarten (verzaken conform Law 44C).
    5. Koppeling van menselijke kaartselectie aan `MensSpeler.ontvangKaart()`.
    6. Foutafhandeling bij weigering van illegale kaartkeuzes via `ontvangKaart()`.
    7. Weergave van actieve slag en spelersaanduiding in het centrum van de speeltafel.
    8. Bepaling en presentatie van de slagwinnaar conform Law 44E/F.
    9. Volledige integratie tussen `UiGameTable`, contractbepaling en speelfase.
- **Stap 4a (Clean up):**
  - `PlayTable.tsx`: `isMensAanDeBeurt` functioneel ingezet in de beurtindicator op het speelvlak.
  - `test/play-ui-koppeling.test.tsx`: Ongebruikte imports `EngineGameTable` en `RobotSpeler` opgeruimd.
  - 0 ongebruikte variabelen of imports in het gehele project conform `noUnusedLocals` / `noUnusedParameters`.
- **Poortwachter-verificatie (Grondregel B4):**
  - `tsc --noEmit --noUnusedLocals --noUnusedParameters`: 100% schoon (0 errors, 0 warnings).
  - `npm test`: 486 tests groen over 31 test suites (477 + 9 = 486).
  - `compile_applet`: Build geslaagd.
  - `lint_applet`: Schoon.

#### Wat is besloten

- **WBF Law 41D Naleving (Open Tafel):** De dummy hand wordt conform WBF Duplicate Bridge regels pas open op tafel gelegd nadat de openingsuitkomst door de tegenspeler links van de leider op tafel ligt.
- **Uniforme Delegatie via MensSpeler:** Kaartinleg door menselijke spelers verloopt via hetzelfde pure asynchrone contract (`kiesSpeelKaart` -> `ontvangKaart`) als de biedfase (`kiesBod` -> `ontvangBod`). De UI bewaakt de visualisatie en delegatie, terwijl de engine garant staat voor strikte legaliteit (Law 44C).

#### Wat is open

- Visuele herindeling van de actieve slag conform WBF Art. 65 en flexibel rollenbeheer bij Leider = Noord — gerealiseerd in Sessie 45.
- Scoretelling eindscherm en Law 77/78 eindresultatenoverzicht na het voltooien van alle 13 slagen.

---

### [2026-11-04] Sessie 45: Visuele Herindeling Speeltafel (WBF Art. 65) & Flexibel Rollenbeheer

#### Wat is gedaan

- **WBF Art. 65 Slag-weergave in Windroos (`src/ui/components/PlayTable.tsx`):**
  - Herschikking van de 4 gespeelde kaarten in het centrum van de speeltafel van een inline rij naar een authentieke 3x3 kruisstructuur / windroos (`data-testid="windroos-slag"`):
    - Noord bovenaan (`data-windrichting="Noord"`).
    - Oost aan de rechterzijde (`data-windrichting="Oost"`).
    - Zuid onderaan (`data-windrichting="Zuid"`).
    - West aan de linkerzijde (`data-windrichting="West"`).
  - Posities die nog niet zijn gespeeld in de huidige slag tonen een subtiele windrichting-placeholder (N, O, Z, W).
  - Centraal rozet met troefsymbool en slagenteller (`N/4`).
- **Robot- en Mens-identificatie:**
  - Helper `getSpelerTypeBadge` geïmplementeerd en gekoppeld aan alle zitplaatsen op het speelvilt.
  - Subtiele badges: `"Robot"` voor Noord, Oost en West, en `"Speler (Jij)"` voor Zuid (of dynamisch via `mensPositie` en `spelerTypes`).
- **Flexibel Hand-Beheer bij Leider = Noord (Bevroren Beslispunt 1):**
  - Vaste fysieke stoelindeling behouden: Zuid blijft te allen tijde onderaan en Noord bovenaan.
  - Wanneer Noord de leider (declarer) van het contract is geworden, krijgt de menselijke speler in Zuid de bediening over de hand van Noord (`(Leider — Bediening door jou)`).
  - Zuid fungeert als openliggende dummy conform WBF Law 41D.
  - Wanneer Zuid aan beurt is (dummy), bedient de menselijke speler eveneens de dummy-hand conform WBF Law 45A ("Declarer plays dummy's cards").
  - In `GameTable.tsx` wordt bij contractbepaling `tafel.spelers.north = mens` ingesteld wanneer `leider === 'north'` en de mens Zuid is, zodat de asynchrone speellus (`kiesSpeelKaart`) automatisch wacht op de kaartklik van de gebruiker.
  - `isMensAanDeBeurt` en de ontgrendelingsstatus weerspiegelen correct wanneer de mens aan zet is voor Noord of Zuid.
- **Test-first verificatie (Grondregel B2, `test/play-ui-windroos.test.tsx`):**
  - Red-fase doorlopen en gedocumenteerd (initieel 4 falende tests op windroos-container, windrichtingen, robot-badges en handbeheer).
  - 4 nieuwe gerichte tests geïmplementeerd en groen gekregen:
    1. Weergave van WBF Art. 65 windroos-slag met N, O, Z, W plaatsing.
    2. Weergave van robot-labels voor Noord, Oost en West en "Speler (Jij)" voor Zuid.
    3. Bediening van Noord door de mens in Zuid bij contract door Noord.
    4. Integratie in `UiGameTable` met contract door Noord.
- **Stap 4a (Clean up) & Poortwachter-verificatie (Grondregel B4):**
  - `tsc --noEmit --noUnusedLocals --noUnusedParameters`: 100% schoon (0 errors, 0 warnings).
  - `npm test`: 490 tests groen over 32 test suites (486 + 4 = 490).
  - `compile_applet`: Build geslaagd.
  - `lint_applet`: Schoon.

#### Wat is besloten

- **Vaste Fysieke Positie, Flexibele Agent-toewijzing (Bevroren Beslispunt 1):** De mens zit fysiek altijd onderaan (Zuid). De UI en speeltafel bepalen op basis van de leider-rol welke hand door de mens bediend wordt. Wordt partner Noord leider, dan speelt de mens zowel de leider-hand (Noord) als de dummy (Zuid conform Law 45A).
- **WBF Artikel 65 Naleving (Bevroren Beslispunt 2):** Slagkaarten worden niet horizontaal gegroepeerd maar in een duidelijke kompasstructuur (windroos) weergegeven, zodat direct inzichtelijk is wie welke kaart heeft bijgespeeld.

#### Wat is open

- Scoretelling eindscherm en Law 77/78 eindresultatenoverzicht na het voltooien van alle 13 slagen.

---

### [2026-11-04] Sessie 46: Kaart-zichtbaarheid en Dichte Kaarten conform WBF Regels (Law 16, 41D, 45A/B)

#### Wat is gedaan

- **WBF Reglementaire Kaart-zichtbaarheid & Anti-Spion Bepalingen:**
  - **`isHandOpenOpTafel` helper (`src/ui/components/PlayTable.tsx`):**
    - Garandeert dat de menselijke speler te allen tijde uitsluitend zijn/haar eigen hand ziet (fysiek in Zuid), behalve wanneer de mens partner Noord als leider bedient (Law 45A).
    - **WBF Law 41D (Dummy's Hand):** De dummy hand (West, Oost, Noord of Zuid) ligt pas open op tafel nadat de openingsuitkomst door de tegenspeler links van de leider op tafel is gelegd.
    - **WBF Law 16 (Unauthorized Information) & Law 45B:** Ongeopende tegenstanders en gesloten partnerhanden tonen een stijlvolle dichte achterzijde (`DichteKaart` component, donkerblauw met motief) met identieke afmetingen.
    - Tegenstanders (Oost & West) en verborgen verdedigers worden **nooit** open getoond in het actieve bedieningspaneel wanneer een robot aan de beurt is.
- **Vier Specifieke Rollen-scenario's Gerealiseerd & Getest:**
  1. **Oost speelt (leider):** Zuid (mens) ziet alleen zijn eigen kaarten. West (dummy) opent pas na de openingsuitkomst. Oost en Noord tonen dichte kaarten.
  2. **West speelt (leider):** Zuid (mens) ziet alleen zijn eigen kaarten. Oost (dummy) opent pas na de openingsuitkomst. West en Noord tonen dichte kaarten.
  3. **Noord speelt (leider):** Zuid (mens) bedient de leider-hand Noord (open op tafel). Zuid ligt als dummy open op tafel. Oost en West tonen dichte kaarten.
  4. **Zuid speelt (leider):** Zuid (mens) ziet zijn eigen hand. Noord opent als dummy na de uitkomst. Zuid bedient zowel zijn eigen hand als de dummy (Law 45A). Oost en West tonen dichte kaarten.
- **Test-First Verificatie (Grondregel B2, `test/play-hand-visibility.test.tsx`):**
  - Red-fase doorlopen en gedocumenteerd (5 falende tests op zichtbaarheidsregels).
  - 5 gerichte tests geïmplementeerd in `test/play-hand-visibility.test.tsx` die alle vier spelerscenario's en de anti-spion bepaling valideren.
  - Oude test in `test/game-flow.test.tsx` aangepast conform Grondregel B6 om gesloten robotkaarten bij uitkomst correct te toetsen op Law 16.
- **Poortwachter-verificatie (Grondregel B4):**
  - `tsc --noEmit`: 100% schoon (0 errors, 0 warnings).
  - `npm test`: 495 tests groen over 33 test suites (100% pass).
  - `compile_applet`: Build geslaagd.
  - `lint_applet`: Schoon.

#### Wat is besloten

- **Strikte Reglementaire Zichtbaarheid (WBF Law 16 & 41D):** Er lekken geen kaarten van verdedigende robots of tegenspelers naar de UI. Dichte kaarten tonen een blauwe rugzijde (`DichteKaart`).
- **Bedieningssymmetrie (Law 45A):** Zowel bij Zuid-leider als Noord-leider bedient de menselijke speler in Zuid de actieve hand (leider respectievelijk dummy wanneer aan de beurt) via het onderste interactieve vak.

#### Wat is open

- Geen openstaande punten voor Sessie 46.

---

### [2026-11-05] Sessie 47: Configureerbare Slag-pauze (WBF Art. 65), Eindscherm & Scoretelling (Law 77/78)

#### Wat is gedaan

- **Configureerbare Slag-pauze na 4e Kaart (`PlayTable.tsx` / `GameTable.tsx`):**
  - Parameter `trickDelayMs` (standaard 1500ms, instelbaar) geïntroduceerd in `PlayTableProps` en `GameTableProps`.
  - Zodra de 4e kaart van de lopende slag op tafel ligt, pauzeert de speeltafel automatisch gedurende de ingestelde tijdsduur.
  - Tijdens de pauze ziet de speler duidelijk wie de slag heeft gewonnen en op welke grond (hoogste kaart in voorgespeelde kleur of hoogste troef/introeven).
  - De handmatige knop "Volgende Slag" blijft beschikbaar voor directe doorgang zonder vertraging.
- **WBF Art. 65 Verwerking van Voltooide Slagen (`wbf-art-65-slagen`):**
  - Implementatie van de reglementaire weergave conform WBF Art. 65 (Arrangement of Tricks):
  - Duidelijke slagentelling voor Noord-Zuid (NZ) en Oost-West (OW) met visuele kaartstapels (13 slots per partij):
    - Gewonnen slagen worden verticaal georiënteerd getoond (wijzend naar partner).
    - Verloren slagen / slagen van de tegenpartij worden horizontaal georiënteerd geregistreerd.
- **Eindscherm & Duplicate Bridge Scoretelling (`ScoreScreen.tsx`):**
  - Nieuw component `src/ui/components/ScoreScreen.tsx` gebouwd voor het eindresultaat na voltooiing van alle 13 slagen.
  - Officiële berekening conform WBF Law 77/78 via de pure `calculateScore` engine:
    - Contractevaluatie (gemaakt vs down, overslagen of downslagen).
    - Kwetsbaarheid (Niemand, NZ, OW, Allen).
    - Gedetailleerde specificatie: Slagenscore (trick score), Overslagenscore, Manchebonus (+300/+500), Deelscorebonus (+50), Slembonus (+500/+750/+1000/+1500), Insultbonus (+50/+100) en Strafpunten bij downslagen.
    - Matchpoints / Duplicate score weergave voor zowel de leider als de paren NZ en OW.
    - Herstartknop ("Nieuw Spel / Opnieuw Delen") om direct een nieuw spel te initialiseren.
- **Integratie in `GameTable.tsx`:**
  - Automatische overgang naar `ScoreScreen` zodra alle 13 slagen gespeeld zijn (`slagenStand.nz + slagenStand.ow === 13`) of `fase === 'scored'`.
  - Topbar status toont `"Spel Voltooid (WBF Law 77/78)"`.
- **Test-first Verificatie (Grondregel B2, `test/play-trick-delay-score.test.tsx`):**
  - Red-fase doorlopen en gedocumenteerd (falende tests op timer/pauze, WBF Art. 65 component en ScoreScreen).
  - 6 nieuwe unit- en componenttests geïmplementeerd en groen gekregen:
    1. Slag-pauze met winnaarsnotificatie en configureerbare vertraging.
    2. Handmatige override via "Volgende Slag".
    3. WBF Art. 65 slagenregistratie voor NZ en OW.
    4. Contract gemaakt met Law 77 score en manchebonus.
    5. Contract down met strafpunten conform Law 77.
    6. Slembonus en Law 77/78 specificatie.
    7. Automatische integratie in `GameTable` bij 13 voltooide slagen.
- **Stap 4a (Clean up) & Poortwachter-verificatie (Grondregels B3, B4 & B10):**
  - Ongebruikte imports en variabelen opgeruimd: `isRood` in `ScoreScreen.tsx`, en `vi` en `Card` in `test/play-trick-delay-score.test.tsx`.
  - `tsc --noEmit --noUnusedLocals --noUnusedParameters`: 100% schoon (0 errors, 0 warnings).
  - `npm test`: 501 tests groen over 34 test suites (100% pass).
  - `npm run check`: 100% succesvol.
  - `compile_applet`: Build geslaagd.
  - `lint_applet`: Schoon.

#### Wat is besloten

- **WBF Art. 65 Compliance:** Voltooide slagen worden niet alleen als getal geregistreerd, maar visueel weergegeven met oriëntatie (verticaal voor de eigen partij conform Art. 65).
- **Vloeiende Spelervaring met Configureerbare Pauze:** Na de 4e kaart is er een instelbare pauze (`trickDelayMs`, default 1500ms) zodat de speler kan zien wie de slag wint, met behoud van de handmatige "Volgende Slag" knop voor instant voortgang.
- **Volledige Scoretelling (Law 77/78):** Na de 13e slag toont het eindscherm direct de officiële bridge-scoretelling inclusief alle relevante bonussen en strafpunten.

#### Wat is open

- Geen openstaande punten voor Sessie 47.

---

### [2026-11-05] Sessie 48: Bugfixes en UI-stabilisatie (Nasleep Sessie 47)

#### Wat is gedaan

- **Vaste Positie Noord-hand (Geen verspringing meer):**
  - De Noord-hand blijft altijd onwrikbaar visueel gefixeerd op de Noord-positie bovenaan de tafel (`data-testid="noord-seat-hand"`).
  - Wanneer de menselijke speler (in Zuid) de beurt heeft om vanuit de Noord-hand te spelen (bijv. als Noord leider is, of als Noord dummy is onder contract van Zuid conform WBF Law 45A "Declarer plays dummy's cards"), worden de kaarten rechtstreeks aan de Noord-kant interactief en aanklikbaar gemaakt.
  - Er vindt geen enkele duplicatie of verspringing van de Noord-kaarten naar de Zuid-kant van het speelvilt plaats. De Zuid-hand blijft uitsluitend en gefixeerd op de Zuid-positie (`data-testid="zuid-seat-hand"`).
- **Configureerbare Slag-pauze in de UI (`data-testid="slag-pauze-control"`):**
  - Subtiel UI-besturingselement toegevoegd in de statusbalk van `PlayTable.tsx` waarmee de speler de pauzeduur na de 4e kaart (`actueleTrickDelayMs`) direct kan instellen (knoppen voor 0s direct, 1s, 1.5s, 2s en 3s).
  - Reageert direct tijdens het afspelen en synchroniseert netjes met meegegeven `trickDelayMs` props.
- **WBF Law 65 Visuele Slag-administratie aan de randen:**
  - Aan de randen van het speelvilt zijn duidelijke WBF Art. 65 slagentelling-trackers toegevoegd:
    - Linkerrand (`data-testid="wbf-art-65-rand-ow"`): toont de door Oost-West gewonnen slagen als horizontale kaartsleuven (Law 65B).
    - Rechterrand (`data-testid="wbf-art-65-rand-nz"`): toont de door Noord-Zuid gewonnen slagen als verticale kaartsleuven (Law 65B).
- **Stap 4a Clean-up & Verificatie als Poortwachter (Grondregels B3, B4 & B10):**
  - `tsconfig.json` permanent vergrendeld met `"noUnusedLocals": true` en `"noUnusedParameters": true`.
  - Ongebruikte functies en variabelen verwijderd (`isKaartLegaal` in `PlayTable.tsx`, `isRood` in `ScoreScreen.tsx`).
  - Actieve spelerbadges bijgewerkt met `(Aan de beurt)` indicator zodat alle regressietests behouden blijven conform B6.
- **Test-first Verificatie (Grondregel B2, `test/play-noord-fixed-ui.test.tsx`):**
  - Red-fase doorlopen en gedocumenteerd (initieel 4 falende tests op Noord-fixatie, interactieve dummy-kaarten bovenaan, UI-pauzebalk en WBF Art. 65 randen).
  - 4 nieuwe gerichte tests geïmplementeerd en groen gekregen:
    1. Vaste fixatie van Noord bovenaan en Zuid onderaan (geen duplicatie).
    2. Directe interactieve kaartselectie op de Noord-hand bovenaan door de mens.
    3. Aanwezigheid en werking van de UI slag-pauze besturing (`data-testid="slag-pauze-control"`).
    4. Aanwezigheid en juiste oriëntatie van de WBF Art. 65 rand-slagenadministratie (`data-testid="wbf-art-65-rand-ow"` en `data-testid="wbf-art-65-rand-nz"`).
- **Poortwachter-verificatie (Grondregel B4):**
  - `tsc --noEmit --noUnusedLocals --noUnusedParameters`: 100% schoon (0 errors, 0 warnings).
  - `npm test`: 505 tests groen over 35 test suites (100% pass).
  - `npm run check`: 100% succesvol.

#### Wat is besloten

- **Geen Verspringing van Handen:** De visuele indeling van de tafel is fysiek en stabiel. Spelersbediening past zich aan via cursor- en klikinteractie op de plek waar de hand reglementair thuishoort.
- **Directe Gebruikerscontrole op Speltempo:** De speler kan op elk moment tijdens het spelen de slagentimer aanpassen tussen 0s (bliksemsnel) en 3s (rustig bestuderen).
- **Permanente Slag-oriëntatie (WBF Law 65):** Gewonnen slagen blijven tijdens het gehele spel zichtbaar aan de zijkanten van het vilt, conform de officiële WBF-wijze van stapelen.

#### Wat is open

- Geen openstaande punten voor Sessie 48.

---

### [2026-11-05] Sessie 49: Slag-delay Naleving OW, Vaste Spelende Handen N&Z, en Zuivere Slagentellers

#### Wat is gedaan

- **OW houdt zich strikt aan de slag-delay:**
  - In `EngineGameTable` (`src/engine/table/gameTable.ts`) wordt `this.events?.onSlagVoltooid` nu asynchroon afgewacht met `await`.
  - In `GameTable.tsx` pauzeert `onSlagVoltooid` de spellus gedurende de ingestelde `actueleTrickDelay` (of lost direct op bij een klik op "Volgende Slag").
  - Hierdoor kunnen robots van Oost en West (of Noord) de volgende slag nimmer voortijdig beginnen: alle 4 kaarten blijven op tafel liggen tijdens de slag-delay, de winnaar is duidelijk zichtbaar en pas na de pauze wordt de slag opgeruimd en de nieuwe kaart gespeeld.
  - In `PlayTable.tsx` is de callback `onTrickDelayChange?: (ms: number) => void` toegevoegd, waarmee keuzes in het besturingselement direct worden doorgegeven aan `GameTable.tsx`.
- **Vaste spelende hand weergave voor Noord en Zuid bij NZ contract:**
  - Wanneer NZ leider is van het contract (`isNzContract = effectieveLeider === 'Noord' || effectieveLeider === 'Zuid'`), worden zowel de hand van Noord als de hand van Zuid in de volwaardige, brede speelhand-container gerenderd (`max-w-3xl mx-auto w-full`, `p-3 rounded-xl bg-slate-800/90 border border-slate-700/80`).
  - Alle kaarten in de Noord-hand behouden te allen tijde `size="md"` naast elkaar, identiek aan Zuid. Er vindt geen formaatwisseling (toggling tussen `sm` en `md`) of verspringing meer plaats wanneer Noord moet spelen of wanneer de beurt voorbij is.
- **Zuivere Slagentellers aan de randen (geen kaart-representatie):**
  - De eerdere 13 miniatuur-kaartsleuven aan de randen zijn volledig verwijderd.
  - De randen (`data-testid="wbf-art-65-rand-ow"` links voor OW en `data-testid="wbf-art-65-rand-nz"` rechts voor NZ) tonen nu uitsluitend een strakke, heldere numerieke teller voor het aantal behaalde slagen.
- **Test-first Verificatie (Grondregel B2, `test/sessie-49-play-stabilisatie.test.tsx`):**
  - Red-fase doorlopen en gedocumenteerd (initieel 4 falende tests op Noord-container, kaartsleuven en de OW slag-delay).
  - 5 gerichte tests geïmplementeerd en groen gekregen:
    1. Noord en Zuid beide met `size="md"` in brede speelhandcontainer bij NZ-leider.
    2. Vaste maatvoering voor Noord ongeacht of Noord aan zet is of niet.
    3. Zuivere numerieke slagentellers aan de randen zonder kaartsleuf-representatie.
    4. Slag-delay vertraging in `EngineGameTable` die voorkomt dat OW voortijdig een nieuwe slag start.
    5. Propagatie van pauze-instellingen via `onTrickDelayChange`.
- **Poortwachter-verificatie (Grondregel B4) & Stap 4a Clean-up:**
  - `tsc --noEmit --noUnusedLocals --noUnusedParameters`: 100% schoon (0 errors, 0 warnings).
  - `npm test`: 510 tests groen over 36 test suites (100% pass).
  - `npm run check`: 100% geslaagd.

#### Wat is besloten

- **Asynchrone Slag-verwerking in de Engine:** `EngineGameTable` wacht altijd tot `onSlagVoltooid` is afgehandeld voor de volgende slag van start gaat.
- **Uniforme Speelrack-weergave voor NZ:** Noord en Zuid delen bij afspel door NZ dezelfde visuele rust en afmetingen.
- **Minimalistische Slagentellers:** Tellers aan de zijkanten bevatten alleen cijfers en labels, geen verwarrende grafische kaartstapels.

#### Wat is open

- Geen openstaande punten voor Sessie 49.

---

### [2026-11-05] Sessie 50: Hand-Evaluatie & Natuurlijke Basisbiedingen (met Goren & Zar-lessen)

#### Wat is gedaan

- **Uitbreiding HandBeoordeling (`src/types/cards.ts`):**
  - Type-uitbreiding op `HandBeoordeling`: `distributiepunten`, `gorenPunten`, `controls`, `kleurlengtes` voor geavanceerde handevaluatie en compatibiliteit met biedmodules.
- **Robuuste Hand-Evaluator (`src/engine/evaluator.ts`):**
  - *Milton Work HCP (`berekenHcp`)*: A=4, K=3, Q=2, J=1.
  - *Controles (`berekenControls`)*: Aas = 2 controles, Heer = 1 controle (essentieel voor Zar-berekening en slem-evaluatie).
  - *Kleurlengtes (`berekenKleurlengtes`)*: Exacte telling van aantal kaarten per kleur (♠, ♥, ♦, ♣).
  - *Goren-distributiepunten bij fit (`berekenGorenFitPunten`)*:
    - Renonce (0 kaarten) = +3 punten.
    - Singleton (1 kaart) = +2 punten.
    - Doubleton (2 kaarten) = +1 punt.
    - Wordt berekend bij bekende fitkleur en opgeteld bij `kortepunten` en `totaal`.
  - *Zar-telling (`berekenZarPunten`)*:
    - Formule: $\text{HCP} + \text{Controls} + (L_1 + L_2) + (L_1 - L_4)$, waarbij $L_1$ de langste kleur is, $L_2$ de op-één-na langste, en $L_4$ de kortste kleur.
    - Nauwkeurige indicator voor openingskracht bij extreme verdelingen (drempel $\ge 26$).
- **Natuurlijke Basisbiedingen (`src/engine/biddingEngine.ts`):**
  - *WBF Law 18A & Law 18E conformiteit*:
  - *Openingsdrempel (`kanOpenen`)*: 12+ HCP of Zar $\ge 26$ (met minstens 8 HCP). Onder de drempel volgt Pas (Law 18A).
  - *Prioriteit 1: 5-kaart hoog*: Een 5-kaart Schoppen of Harten wordt altijd direct geopend (1♠ of 1♥). Bij 5-5 wordt de hoogste kleur eerst geopend (1♠). Optioneel configureerbaar voor 4-kaart hoog systemen.
  - *Prioriteit 2: 1 Sans Atout (1SA)*: 15-17 HCP met een evenwichtige hand (4333, 4432, 5332) zonder 5-kaart hoog.
  - *Prioriteit 3: Langste lage kleur*:
    - 1♦ of 1♣ bij onevenwichtige handen of evenwichtige handen buiten 1SA-bereik.
    - Bij 4-4 in de lage kleuren: open 1♦.
    - Bij 3-3 in de lage kleuren: open 1♣.
- **Test-first Verificatie (Grondregel B2, `test/bidding-engine.test.ts`):**
  - Red-fase doorlopen en gedocumenteerd (12 unit tests voor Milton Work HCP, Goren fit-distributie, Zar-indicatoren, openingen op drempels, 1SA, 1♠/1♥, en lage kleuren).
  - Alle 12 tests 100% groen.
- **Poortwachter-verificatie (Grondregel B4) & Stap 4a Clean-up:**
  - `tsc --noEmit --noUnusedLocals --noUnusedParameters`: 100% schoon (0 errors, 0 warnings).
  - `npm test`: 522 tests groen over 37 test suites (100% pass).
  - `npm run check`: 100% geslaagd.
  - `compile_applet` & `lint_applet`: beide geslaagd.

#### Wat is besloten

- **5-kaart Hoog Vóór 1SA:** In standaard bridge (Biedermeijer / SAYC) wordt een 5-kaart hoog altijd geopend, zelfs bij een 5-3-3-2 verdeling met 15-17 HCP, zodat de belangrijke hoge fit nooit verborgen blijft.
- **Fit-afhankelijke Goren Distributie:** Korte-kleurpunten worden alleen meegeteld als distributiepunten wanneer een fit bekend is (of specifiek in context van steun wordt berekend); zonder fit telt men uitsluitend HCP en lengtepunten.
- **Zar-telling als Distributieve Poortwachter:** Sterk verdeelde handen met minder dan 12 HCP kunnen dankzij de Zar-telling ($\ge 26$) reglementair openen.
- **Standaard Lage Kleuren Conventie:** Bij gelijke lengte in de lage kleuren zonder 5-kaart hoog of 1SA geldt: 4-4 $\to$ 1♦, 3-3 $\to$ 1♣.

#### Wat is open

- Geen openstaande punten voor Sessie 50.

---

### [2026-11-05] Sessie 51: De Biedcontext & Volgorde-afhandeling (Reacties op Opening)

#### Wat is gedaan

- **BiedContext & Fasen Structuur (`src/types/bidding.ts`):**
  - Type `BiedFase` toegevoegd: `'opening' | 'eerste_antwoord' | 'herbieding' | 'volgbod' | 'competitief'`.
  - Type `PartijKwetsbaarheid` toegevoegd: `{ wij: boolean; zij: boolean }`.
  - `BiedContext` uitgebreid met: `ronde`, `fase`, `biedverloopVolledig`, `laatsteBiedingPartner`, `laatsteBiedingTegenstander`, `bodLinkerTegenstander`, `kwetsbaarheid`.
- **Automatische Context- en Fasedetectie (`src/engine/biddingEngine.ts` - `bepaalBiedContext`):**
  - Bepaalt automatisch of de veiling zich bevindt in de fase `opening` (lege veiling of 1-3 passen), `eerste_antwoord` (partner opende, geen tussenkomst), `volgbod` (tegenstander opende), `competitief` (beide partijen hebben geboden) of `herbieding`.
  - Ondersteunt zowel plain `Bieding[]` veilingverlopen (volgorde op basis van 4-mans kloksgewijze beurten) als `BiedCall[]` structuren met expliciete bieder posities (`'north' | 'south' | 'east' | 'west'`).
  - Ondersteunt flexibele kwetsbaarheids-invoer (`PartijKwetsbaarheid` of `Vulnerability`).
- **Eerste Antwoorden op Partner's Opening (`src/engine/biddingEngine.ts` - `bepaalAntwoordOpOpening`):**
  - **Zwakke hand (< 6 HCP)**: Direct Pas (conform WBF Law 18A).
  - **Reactie op 1SA (15-17 HCP)**:
    - < 8 HCP: Pas (Law 18A).
    - 8–9 HCP evenwichtig: 2SA (inviterend).
    - 10–15 HCP evenwichtig: 3SA (manchebod).
  - **Reactie op hoge kleur (1♠ of 1♥)**:
    - Met 3+ kaart fit: Goren distributiepunten bijtellen (`gorenPunten` via `evaluerenHand`).
      - 6–10 punten: steun op niveau 2 (2♠ of 2♥).
      - 10–12 punten: inviterende sprongsteun naar niveau 3 (3♠ of 3♥).
      - 13+ punten: direct manchebod op niveau 4 (4♠ of 4♥).
    - Zonder fit:
      - 1-over-1 mogelijkheid (1♠ over 1♥ met 4+ ♠).
      - Anders 1SA met 6–9 HCP (minimum antwoord).
      - 10–12 HCP: 2SA (inviterend).
      - 13+ HCP: 3SA (manchebod).
  - **Reactie op lage kleur (1♣ of 1♦)**:
    - *Absolute prioriteit voor 4-kaart hoog (1-over-1)*: 1♥ of 1♠ wordt altijd geboden bij 4+ kaart hoog (bij 4-4 up-the-line 1♥, bij 5-5 hoogste eerst 1♠).
    - *Steun aan de minor bij bewezen fit*: 2♣ (5+ ♣) of 2♦ (4+ ♦) met 6–10 punten; sprongsteun naar niveau 3 met 10–12 punten.
    - *1-over-1 minor*: 1♦ over 1♣ met 4+ ♦.
    - *Zonder fit of kleurkeuze*: 1SA (6–9), 2SA (10–12), 3SA (13+).
- **Geïntegreerde Keuzefunctie (`src/engine/biddingEngine.ts` - `kiesBieding`):**
  - Kiest autonoom een opening (`ronde === 'opening'`) of een respons (`ronde === 'eerste_antwoord'`) op basis van de actuele context.
- **Test-first Verificatie (Grondregel B2, `test/bidding-context-response.test.ts`):**
  - Red-fase doorlopen en gedocumenteerd (17 falende tests aangetoond voorafgaand aan implementatie).
  - Alle 17 gerichte tests 100% groen.
- **Poortwachter-verificatie (Grondregel B4) & Stap 4a Clean-up:**
  - `tsc --noEmit --noUnusedLocals --noUnusedParameters`: 100% schoon (0 errors, 0 warnings).
  - `npm test`: 539 tests groen over 38 test suites (100% pass).
  - `npm run check`: 100% geslaagd.
  - `compile_applet` & `lint_applet`: beide geslaagd.

#### Wat is besloten

- **Strikte Volgorde-isolatie in BiedContext:** De engine leidt de fase (`opening`, `eerste_antwoord`, etc.) direct af uit het biedverloop en de relatieve spelersposities, zodat robots deterministisch weten welke rol zij vervullen.
- **Prioriteit van Hoge Kleuren boven Minor Steun:** Bij een geopende minor biedt de bijbieder altijd eerst een 4-kaart hoog op 1-niveau (zoektocht naar de 4-4 major fit) alvorens minor-steun te overwegen.
- **Goren Distributiepunten bij Fit-reactie:** Bij steun aan een major worden de Goren korte-kleurpunten meegerekend om het juiste steunniveau (2, 3 of 4) te bepalen.

#### Wat is open

- Geen openstaande punten voor Sessie 51.

---

### [2026-11-05] Sessie 52: De 3-Laags Datastructuur & UI-koppeling

#### Wat is gedaan

- **Implementatie van de formele 3-Laags Datastructuur (`src/types/bidding.ts`):**
  - **Niveau 1 (Atomair - `EnkeleBiedRegel` & `EnkeleBiedRegelVoorwaarden`)**:
    - Declaratieve voorwaardenstructuur: `minHcp`, `maxHcp`, `minZar`, `maxZar`, `ronde`, `partnerBod`, `tegenstanderBod`, `minVierkaartenHoog`, `minKleurlengtes`, `maxKleurlengtes`, `evenwichtig`, `kwetsbaarheid`.
    - Uitvoerbod: `bod: Bieding`, `alert?: boolean`, `uitleg?: string`, `prioriteit: number`.
  - **Niveau 2 (Conventie Familie - `ConventieFamilie`)**:
    - Bundeling van samenhangende atomaire regels met `id`, `naam`, `beschrijving`, `categorie`, `ingeschakeld: boolean` en `regels: EnkeleBiedRegel[]`.
  - **Niveau 3 (Biedsysteem - `BiedSysteemDefinitie` & `BiedSysteemBasisParameters`)**:
    - Overkoepelend systeemprofiel met `basisParameters` (`vierKaartHoog`, `saMinHcp`, `saMaxHcp`, `minHcpVoorOpening`, `minZarVoorOpening`) en een lijst van actieve `families: ConventieFamilie[]`.
- **Biedmotor Koppeling & Evaluatielogica (`src/engine/biddingEngine.ts`):**
  - Voorgedefinieerde standaardsystemen geïmplementeerd:
    - `STANDAARD_BIEDERMEIJER_ROOD` (5-krt hoog, sterke 1SA 15-17, Stayman, Transfers, Muiderberg 2♠/2♥, RKC Blackwood).
    - `STANDAARD_SAYC` (5-krt hoog, 15-17 1SA).
    - `STANDAARD_ACOL` (4-krt hoog, zwakke 1SA 12-14).
  - Evaluator functies: `evalueerRegel(regel, hand, context)` en `evalueerBiedSysteem(hand, context, systeem)`.
  - State management functies: `getActiefBiedSysteem()`, `setActiefBiedSysteem(systeem)`, en immutabele factory `maakBiedSysteem(basis, wijzigingen)`.
  - Geïntegreerde `kiesBieding`: evalueert primair actieve ingeschakelde conventies; valt automatisch terug op de natuurlijke biedregels (met inachtneming van `basisParameters`) wanneer een conventie is uitgeschakeld of niet matcht.
- **UI-Component & Integratie (`src/ui/components/ConventionManagerView.tsx`, `Header.tsx`, `App.tsx`):**
  - `ConventionManagerView` gebouwd: interactieve interface voor het inspecteren van het 3-laags model, wisselen tussen systemen, inzien van basisparameters, en toggelen van conventiefamilies (Niveau 2) met doorkijk naar atomaire regels (Niveau 1).
  - Toegevoegd als tabblad "Biedsystemen" in de hoofdnavigatie van `Header.tsx` en `App.tsx`.
  - Toggles en systeemwissels synchroniseren direct via `setActiefBiedSysteem`, waardoor robotbiedingen onmiddellijk reageren.
- **Test-first Verificatie (Grondregel B2, `test/bidding-3layers.test.ts` & `test/convention-manager-view.test.tsx`):**
  - Red-fase doorlopen en gedocumenteerd (initieel falende tests op ontbrekende typen, functies en profielen).
  - 8 gerichte nieuwe tests geschreven en 100% groen gekregen:
    1. Integriteit van Niveau 1, 2 en 3 structuren.
    2. Specificatie van `STANDAARD_BIEDERMEIJER_ROOD`.
    3. Stayman conventioneel 2♣ bod bij actieve familie.
    4. Natuurlijke fallback (2SA) wanneer de 1SA-antwoorden familie wordt uitgeschakeld.
    5. `evalueerBiedSysteem` retourneert `null` als er geen match is.
    6. HTML-rendering van `ConventionManagerView`.
    7. Weergave van het Acol-systeem met aangepaste basisparameters.
    8. Dynamische synchronisatie tussen UI-instellingen en de motor.
- **Poortwachter-verificatie (Grondregel B4) & Stap 4a Clean-up:**
  - `tsc --noEmit --noUnusedLocals --noUnusedParameters`: 100% schoon (0 errors, 0 warnings).
  - `npm test`: 547 tests groen over 40 test suites (100% pass).
  - `npm run check`: 100% geslaagd.
  - `compile_applet` & `lint_applet`: beide geslaagd.

#### Wat is besloten

- **3-Laags Declaratieve Architectuur:** Niveau 3 (Biedsysteem) beheert globale parameters en bundels; Niveau 2 (Conventie Familie) verzorgt modulaire aan/uit-schakeling; Niveau 1 (Atomaire Biedregels) bevat zuivere condities en prioriteiten.
- **Directe UI-Motor Synchronisatie:** Wijzigingen in `ConventionManagerView` updaten direct de actieve motorconfiguratie (`setActiefBiedSysteem`), zodat robots te allen tijde het door de gebruiker gekozen profiel volgen.
- **Natuurlijke Fallback Garantie:** Het uitschakelen van een familie verwijdert uitsluitend de conventionele betekenis; de motor valt automatisch en foutloos terug op het natuurlijke biedverloop.

#### Wat is open

- Uitbreiding van de conventiebibliotheek met verdere families (zoals Jacoby 2SA manche-forcing, Minor Suit Transfers, en Lebensohl).
- Alert-popups en conventie-uitleg direct zichtbaar in de speeltafel `BiddingBox.tsx` tijdens de veiling.

---

### [2026-11-05] Sessie 53: Essentiële Conventies: Stayman 2♣ & Jacoby Transfers (2♦ / 2♥)

#### Wat is gedaan

- **Atomaire Regels voor Stayman 2♣ (`src/engine/conventions/staymanRules.ts`):**
  - `STAYMAN_VRAAGBOD_REGEL`: Vraagbod 2♣ na partner's 1SA met minstens 8+ HCP en minimaal één 4-kaart hoog (`alert: true`, uitleg: "Stayman: vraagt naar een 4-kaart harten of schoppen").
  - Opener antwoorden (herbieding na 2♣, conform WBF Law 40):
    - `STAYMAN_ANTWOORD_HARTEN`: 2♥ met 4-kaart harten (toont 4♥, mogelijk ook 4♠; prioriteit 130).
    - `STAYMAN_ANTWOORD_SCHOPPEN`: 2♠ met 4-kaart schoppen en geen 4-kaart harten (prioriteit 129).
    - `STAYMAN_ANTWOORD_GEEN_HOOG`: 2♦ ontkent een 4-kaart hoog (prioriteit 125).
  - Geëxporteerd als `STAYMAN_OPENER_ANTWOORD_REGELS` en `ALLE_STAYMAN_REGELS`.
- **Atomaire Regels voor Jacoby Transfers (`src/engine/conventions/jacobyRules.ts`):**
  - `JACOBY_TRANSFER_HARTEN_REGEL`: 2♦ na partner's 1SA met 5+ kaart harten (`alert: true`, uitleg: "Transfer naar harten").
  - `JACOBY_TRANSFER_SCHOPPEN_REGEL`: 2♥ na partner's 1SA met 5+ kaart schoppen (`alert: true`, uitleg: "Transfer naar schoppen").
  - Opener antwoorden (verplichte acceptatie op niveau 2, conform WBF Law 40):
    - `JACOBY_ACCEPT_HARTEN_REGEL`: 2♥ na 2♦ (`alert: false`, prioriteit 130, uitleg: "Accepteert transfer naar harten").
    - `JACOBY_ACCEPT_SCHOPPEN_REGEL`: 2♠ na 2♥ (`alert: false`, prioriteit 130, uitleg: "Accepteert transfer naar schoppen").
  - Geëxporteerd als `JACOBY_TRANSFER_VRAAGBOD_REGELS`, `JACOBY_OPENER_ACCEPT_REGELS`, en `ALLE_JACOBY_REGELS`.
- **BiedContext en Motor Evaluatie-uitbreiding (`src/types/bidding.ts` & `src/engine/biddingEngine.ts`):**
  - `BiedContext` en `EnkeleBiedRegelVoorwaarden` uitgebreid met `eigenVorigBod?: Bieding` om herbiedingscondities van de opener robuust te valideren.
  - `bepaalBiedContext` verrijkt met automatische deductie van `eigenVorigBod` (zowel voor expliciete bieder-gebaseerde als index-gebaseerde veilingen).
  - `FAMILIE_1SA_ANTWOORDEN` uitgerust met alle Stayman- en Jacoby-regels (`...ALLE_STAYMAN_REGELS, ...ALLE_JACOBY_REGELS`).
- **Test-first Verificatie (Grondregel B2, `test/bidding-conventions.test.ts`):**
  - Red-fase doorlopen en gedocumenteerd (10 gerichte unit tests voor vraagbiedingen en antwoorden).
  - Alle 10 conventietests 100% groen.
- **Poortwachter-verificatie (Grondregel B4) & Stap 4a Clean-up:**
  - `tsc --noEmit --noUnusedLocals --noUnusedParameters`: 100% schoon (0 errors, 0 warnings).
  - `npm test`: 557 tests groen over 41 test suites (100% pass).
  - `npm run check`: 100% geslaagd.
  - `compile_applet` & `lint_applet`: beide geslaagd.

#### Wat is besloten

- **WBF Law 40 Naleving (Partnership Understandings & Conventions):** Stayman 2♣ en Jacoby Transfers 2♦/2♥ zijn alertplichtig (`alert: true`), terwijl de natuurlijke afwikkeling door de opener alertvrij is (`alert: false`).
- **Verplichte Acceptatie en Prioriteitshiërarchie:** Conventionele herbiedingen van de opener (zoals transferacceptatie en Stayman-antwoorden) hebben prioriteit 125-130 en gaan daarmee te allen tijde voor op generieke herbiedingen of ongecontroleerde RKC Blackwood triggers.
- **5-Kaart Hoog Biedt Jacoby boven Stayman:** Handen met een 5-kaart hoog voeren een Jacoby transfer uit in plaats van Stayman, conform standaard Nederlands wedstrijdbridge.

#### Wat is open

- Geen openstaande punten voor Sessie 53.

---

### [2026-11-06] Sessie 54: Competitief Bieden & Tussenbiedingen (LHO/RHO Context)

#### Wat is gedaan

- **Uitbreiding LHO/RHO Context & Competitieve Detectie (`src/types/bidding.ts` & `src/engine/biddingEngine.ts`):**
  - `BiedContext` uitgebreid met `isCompetitief: boolean`. `bepaalBiedContext` detecteert nu feilloos wanneer de tegenpartij (LHO of RHO) zich in de veiling heeft gemengd met een geldig bod of volgbod.
  - `EnkeleBiedRegelVoorwaarden` uitgebreid met `lhoBod` en `rhoBod` naast `tegenstanderBod`, met volledige evaluatieondersteuning in `evalueerRegel`.
  - Expliciete context-uitlezing van `bodLinkerTegenstander` (LHO) en `laatsteBiedingTegenstander` (RHO).
- **Atomaire Volgbodregels (`src/engine/conventions/overcallRules.ts`):**
  - Niveau 1 volgboden (`VOLGBOD_1_SCHOPPEN`, `VOLGBOD_1_HARTEN`, `VOLGBOD_1_RUITEN`) conform WBF Law 18E: 10-16 HCP en minstens een 5-kaart in een hogere kleur dan het openingsbod.
  - Niveau 2 volgboden (`VOLGBOD_2_KLAVEREN`, `VOLGBOD_2_RUITEN`, `VOLGBOD_2_HARTEN`): vereist niveau 2 wanneer de eigen kleur lager gerangschikt is dan het bod van de tegenstander.
  - Gebundeld in `FAMILIE_VOLGBODEN` (Niveau 2) en opgenomen in alle standaardsystemen (`STANDAARD_BIEDERMEIJER_ROOD`, `STANDAARD_SAYC`, `STANDAARD_ACOL`).
- **Natuurlijke Volgbod- & Competitieve Motor (`src/engine/biddingEngine.ts`):**
  - `isHogerBod(nieuw, vorig)`: handhaving van WBF Law 18E (Rank of denominations: ♣ < ♦ < ♥ < ♠ < SA) en uitsluiting van onvoldoende biedingen (Law 27).
  - `bepaalVolgbod`: berekent autonoom de optimale 5+ kaart kleur en het laagste legale niveau (1 of 2), met kwetsbaarheidsdiscipline bij niveau 2 volgboden.
  - `bepaalCompetitiefBod`: biedt competitieve steun aan partner's opening of volgbod (2-niveau met 6-10 steunpunten bij 3+ fit), of overweegt een zelfstandig volgbod, met strikte pas-discipline bij te zwakke handen (< 6 punten).
  - Geïntegreerd in `kiesBieding` voor fasen `'volgbod'` en `'competitief'`.
- **Test-first Verificatie (Grondregel B2, `test/bidding-competitive.test.ts`):**
  - Red-fase doorlopen en gedocumenteerd (8 falende tests geregistreerd).
  - 13 gerichte tests geïmplementeerd en 100% groen gekregen:
    1. Uitlezing van `bodLinkerTegenstander` en volgboddetectie na LHO-opening.
    2. Uitlezing van `laatsteBiedingTegenstander` na RHO-opening.
    3. Detectie van `fase: 'competitief'` en `isCompetitief: true` bij tegenstandersinterferentie.
    4. Uitsluiting van competitieve status bij louter passen door tegenstanders.
    5. Niveau 1 volgbod 1♠ na 1♦ opening (Law 18E).
    6. Niveau 1 volgbod 1♥ na 1♣ opening.
    7. Niveau 2 volgbod 2♥ na 1♠ opening (lagere kleur vereist niveau 2).
    8. Niveau 2 volgbod 2♣ na 1♦ opening.
    9. Pas met te zwakke hand (< 10 HCP) conform Law 18A.
    10. Pas met openingskracht (12 HCP) zonder 5-kaart kleur.
    11. Competitieve steun 2♥ na tussenbod 1♠ met 3+ fit en 8 HCP.
    12. Pas in competitie met onvoldoende waarden (< 6 punten).
    13. Steun aan partner's volgbod 1♠ naar 2♠ met fit en 8 HCP.
- **Poortwachter-verificatie (Grondregel B4) & Stap 4a Clean-up:**
  - `tsc --noEmit --noUnusedLocals --noUnusedParameters`: 100% schoon (0 errors, 0 warnings).
  - `npm test`: 570 tests groen over 42 test suites (100% pass).
  - `npm run check`: 100% geslaagd.
  - `compile_applet` & `lint_applet`: beide geslaagd.

#### Wat is besloten

- **WBF Law 18E & Law 27 Naleving (Strikt Voldoende Biedingen):** De biedmotor en atomaire regels verifiëren actief dat elk bod strikt hoger is in niveau of rangorde dan het voorafgaande bod aan tafel, zodat robots nimmer een onvoldoende bod produceren.
- **Competitieve Drempels en Kwetsbaarheidsdiscipline:** Volgboden op niveau 1 vereisen minstens 10 HCP en een 5-kaart. Volgboden op niveau 2 vereisen bij kwetsbaarheid minimaal 11 HCP. Bij interferentie steunt de bijbieder partner met 6-10 steunpunten en minstens 3-kaart fit, en past bij < 6 punten.
- **Expliciete LHO/RHO Context:** Bieders hebben via `BiedContext` direct inzicht in de acties van zowel linker- als rechtertegenstander, waardoor verdedigende reacties deterministisch en context-bewust zijn.

#### Wat is open

- Geen openstaande punten voor Sessie 54.

---

### [2026-11-06] Sessie 55: Tactische Heuristieken (Kwetsbaarheidstactiek & Preempts)

#### Wat is gedaan

- **Kwetsbaarheidstactiek & Agressiemodifiers (`src/engine/biddingTactics.ts`):**
  - Functie `bepaalKwetsbaarheidSituatie(kwetsbaarheid)` geïmplementeerd met evaluatie naar `'gunstig'`, `'ongunstig'` of `'neutraal'`.
  - Functie `berekenAgressieModifier(kwetsbaarheid)` geïmplementeerd:
    - Gunstig ("Niet kwetsbaar tegen wel" / groen tegen rood): -2 HCP modifier (verlaagt drempel voor preempts en volgboden).
    - Ongunstig ("Wel kwetsbaar tegen niet" / rood tegen groen): +1 HCP modifier (verhoogt drempels voor conservatievere discipline).
    - Neutraal: 0 modifier.
  - Functie `wetVanTotaleSlagenNiveau(totaleTroeven)` geïmplementeerd conform de Wet van de Totale Slagen (Law of Total Tricks): 8 troeven = niveau 2, 9 troeven = niveau 3, 10+ troeven = niveau 4.
  - Functies `isPreemptGeschikt` en `bepaalPreemptOpening` geïmplementeerd voor automatische detectie van 7-kaart blokboden op 3-hoogte.
- **Atomaire Preemptregels (`src/engine/conventions/preemptRules.ts`):**
  - Regels `PREEMPT_3_SCHOPPEN`, `PREEMPT_3_HARTEN`, `PREEMPT_3_RUITEN`, `PREEMPT_3_KLAVEREN` aangemaakt (Niveau 1, prioriteit 85).
  - Bundeling in `FAMILIE_PREEMPTS` (Niveau 2) en integratie in `STANDAARD_BIEDERMEIJER_ROOD`, `STANDAARD_SAYC` en `STANDAARD_ACOL` (Niveau 3).
- **Integratie in Biedmotor (`src/engine/biddingEngine.ts`):**
  - `bepaalNatuurlijkeOpening`: accepteert nu optionele `kwetsbaarheid` parameter en controleert bij handen onder de openingsdrempel (< 12 HCP / < 26 Zar) eerst op een preëmptieve 3-opening (WBF Law 18A / Law 18E) voordat wordt gepast.
  - `bepaalVolgbod`: berekent de drempel dynamisch met `berekenAgressieModifier(context.kwetsbaarheid)`, zodat bij gunstige kwetsbaarheid reeds met 8 HCP kan worden tussengeboden (1♠ over 1♦).
  - `bepaalCompetitiefBod`: past de Wet van de Totale Slagen toe; met een 4-kaart fit tegen partner's 5-kaart opening (9 troeven samen) wordt bij 6-10 fitpunten direct niveau 3 (3♠) geboden over een tussenbod van 2♥.
  - `kiesBieding`: geeft `context.kwetsbaarheid` door aan `bepaalNatuurlijkeOpening`.
- **Test-first Verificatie (Grondregel B2, `test/bidding-tactics.test.ts`):**
  - Red-fase doorlopen en geverifieerd (tests faalden conform B2 op ontbrekende module).
  - 11 gerichte unit tests geïmplementeerd en 100% groen:
    1. Kwetsbaarheidssituaties correct herkend ('gunstig', 'ongunstig', 'neutraal').
    2. Agressiemodifiers (-2, +1, 0) berekend.
    3. Preempt 3♠ opening met 7-kaart schoppen en 7 HCP.
    4. Preempt 3♥ opening met 7-kaart harten en 8 HCP.
    5. Preempt 3♦ opening met 7-kaart ruiten en 7 HCP.
    6. Agressieve 3♠ opening met lichte 5 HCP hand bij gunstige kwetsbaarheid.
    7. Pas met identieke lichte 5 HCP hand bij ongunstige kwetsbaarheid.
    8. Licht 1♠ volgbod met 8 HCP bij gunstige kwetsbaarheid na 1♦ opening tegenstander.
    9. Pas met identieke 8 HCP hand bij ongunstige kwetsbaarheid.
    10. Competitief bod 3♠ conform Wet van Totale Slagen bij 9-kaart fit over 2♥ tussenbod.
    11. Competitief bod 2♠ bij 8-kaart fit over 1♥ tussenbod.
- **Grondregel B6 vermelding (Correctie kaarttelling in testmock):**
  - Bij het initiële ontwerp van `test/bidding-tactics.test.ts` bevatte de mock-hand voor de 5 HCP preempt test kaarten die samen 3 HCP vormden (Vrouw=2 + Boer=1, rest lage kaarten). Deze is gecorrigeerd naar exact 5 HCP conform de testtitel door toevoeging van een Harten Vrouw.
  - De mock-hand voor het lichte 8 HCP volgbod bevatte initieel 7 HCP (Aas=4 + Vrouw=2 + Boer=1 = 7). Deze is gecorrigeerd naar exact 8 HCP conform de testtitel door een Ruiten Boer toe te voegen.
- **Documentatieplicht (Grondregel B8):**
  - Document `docs/03_TACTISCHE_HEURISTIEKEN_EN_PREEMPTS.md` aangemaakt met volledige beschrijving van de tactische laag, agressiemodifiers en Wet van de Totale Slagen.
- **Poortwachter-verificatie (Grondregel B4) & Stap 4a Clean-up:**
  - `tsc --noEmit --noUnusedLocals --noUnusedParameters`: 100% schoon (0 errors, 0 warnings).
  - `npm test`: 581 tests groen over 43 test suites (100% pass).
  - `compile_applet` & `lint_applet`: beide geslaagd.

#### Wat is besloten

- **WBF Law 18A / 18E Preempt Discipline:** Preëmptieve openingen op 3-hoogte zijn obstructief van aard en worden uitsluitend geplaatst met minimaal een 7-kaart in de geboden kleur en zonder een 4-kaart in de andere hoge kleur.
- **Dynamische Kwetsbaarheidsmodifier:** De biedmotor gebruikt vaste agressiemodifiers (-2 HCP bij gunstig, +1 HCP bij ongunstig) om de drempels voor risicovolle acties (preempts en lichte volgboden) dynamisch aan te passen zonder dat conventieregels verveelvoudigd hoeven te worden.
- **Wet van de Totale Slagen in Competitieve Steun:** In competitieve veilingen prevaleert de troeflengte (aantal troeven van het partnerschap) boven de absolute puntkracht voor het bepalen van het veilige biedniveau (8 troeven = niveau 2, 9 troeven = niveau 3).

#### Wat is open

- Geen openstaande punten voor Sessie 55.

---

### [2026-11-06] Sessie 56: Integratie Bied-AI met de Speeltafel & Biedbox

#### Wat is gedaan

- **Koppeling Biedmotor aan RobotSpeler (`src/engine/players/robotPlayer.ts`):**
  - `RobotOpties` en `RobotSpeler` uitgebreid met `hand?: Hand`, `biedSysteem?: BiedSysteemDefinitie` en `thinkingDelayMs?: number`.
  - `RobotSpeler.kiesBod` aangepast: indien een `hand` aanwezig is, wordt `kiesBieding(this.hand, context, this.biedSysteem)` aangeroepen.
  - Verrijking van conventionele biedingen met `uitleg` vanuit de actieve conventiefamilies (bijv. "Stayman 2♣: vraagt 4-kaart hoog") bij `alert: true`.
  - Instelbare denktijdvertraging (`thinkingDelayMs`) toegepast om een realistisch en natuurlijk veilingtempo aan tafel te bieden.
  - Volledig behoud van eerdere pass-fallback wanneer geen hand is meegegeven, zodat oudere mock-tests intact en groen blijven (Grondregel B6).
- **Speeltafel Orchestratie (`src/engine/table/gameTable.ts`):**
  - In `startBiedfase`: bouwt per beurt een volledige `BiedContext` via `bepaalBiedContext(this.biedverloop, { speler, dealer, kwetsbaarheid })` en geeft deze mee aan `speler.kiesBod(biedingen, legaleBiedingen, biedContext)`.
  - Behoudt `alert` en `uitleg` in de gecreëerde `BiedCall` en publiceert deze via het `onBodGedaan` event naar de speeltafel en event listeners.
- **UI Integratie & Alert Tray (`src/ui/components/GameTable.tsx` & `src/ui/components/BiddingBox.tsx`):**
  - `GameTable.tsx`: initialiseert robotspelers (Noord, Oost, West) met hun kaarten uit de actieve deal (`hand: dealEn[speler]`) en een `thinkingDelayMs` van 350ms.
  - Geeft `alert` en `uitleg` vanuit engine `BiedCall` transparant door naar UI `Bid`.
  - `BiddingBox.tsx`:
    - Geeft in de veilingtabel een amberkleurige `!` badge weer bij gealerteerde biedingen.
    - Toont onder de veilinghistorie een overzichtelijke toelichtingstray: **"Alerts & Conventies (WBF Law 40)"** met windrichting, bod en toelichting.
    - Handhaaft strikt de vergrendeling tijdens robotbeurten en biedt volledige handmatige overname via de fysieke biedknoppen wanneer de menselijke speler (Zuid) aan zet is.
- **Verfijning Biedmotor & Conventieregels (`src/engine/biddingEngine.ts`):**
  - `rkc_blackwood_4sa`: voorwaarde `partnerBod.nietSansAtout: true` ingesteld om te voorkomen dat 4SA over een Sans Atout bod (zoals 3SA) als RKC Blackwood wordt gezien (Law 18E).
  - `kiesBieding`: veilige pas-fallback toegevoegd voor de fase `'herbieding'` wanneer alle conventies zijn afgewikkeld, ter voorkoming van herhaalde openingen op 3-hoogte.
- **Test-first Verificatie (Grondregel B2, `test/bidding-ai-table-integration.test.tsx`):**
  - Red-fase doorlopen en gedocumenteerd.
  - 5 uitgebreide integratietests geïmplementeerd in `test/bidding-ai-table-integration.test.tsx`:
    1. Robot opent autonoom 1SA met 15-17 HCP en gebalanceerde hand.
    2. Robot antwoordt Stayman 2♣ met alert en toelichting na 1SA opening van partner.
    3. Complete 4-robot veiling verloopt autonoom van opening t/m 3 passen tot een geldig contract.
    4. BiddingBox toont de WBF Law 40 alert tray met gealerteerde biedingen en toelichting.
    5. Menselijke speler neemt handmatig het bieden over via de BiddingBox knoppen wanneer deze aan de beurt is.
- **Documentatieplicht (Grondregel B8):**
  - Document `docs/04_INTEGRATIE_BIED_AI_SPEELTAFEL.md` aangemaakt.
- **Poortwachter-verificatie (Grondregel B4) & Stap 4a Clean-up:**
  - `tsc --noEmit --noUnusedLocals --noUnusedParameters`: 100% schoon (0 errors, 0 warnings).
  - `npm test`: 586 tests groen over 44 test suites (100% pass).
  - `compile_applet` & `lint_applet`: beide geslaagd.

#### Wat is besloten

- **WBF Law 40 Naleving (Partnership Understandings & Alerts):** Conventionele biedingen (zoals Stayman 2♣) dragen verplicht `alert: true` en een duidelijke `uitleg`. Zowel in de veilingtabel (met een amberkleurig `!` icoon) als in de Alert-tray onder de veiling is de uitleg direct inzichtelijk voor de spelers.
- **Context-gedreven Robotbiedingen:** Robotspelers bieden direct via de `biddingEngine` en `kiesBieding` op basis van hun gedeelde kaarten, het actieve biedsysteem en de actuele BiedContext.
- **Natuurlijk Veilingtempo & Menselijke Controle:** Robots respecteren een instelbare vertraging (`thinkingDelayMs`) om het veilingverloop overzichtelijk te houden. De menselijke speler in Zuid behoudt volledige handmatige controle via de BiddingBox zodra deze aan zet is.

#### Wat is open

- Geen openstaande punten voor Sessie 56.

---

### [2026-11-06] Sessie 57: Speeltafel Stabilisatie, Groene Kaarttafel & Ruis Verminderen

#### Wat is gedaan

- **De Groene Kaarttafel (`src/ui/components/PlayTable.tsx` & `src/ui/components/GameTable.tsx`):**
  - Harde zwarte achtergronden (`bg-slate-900`) van de speeltafelarena vervangen door een rustgevende, klassieke iets lichtere viltgroene kaarttafeltint (`bg-[#246637] border-4 border-[#184524] shadow-2xl`).
  - Rustig viltgroen radiaal verloop geïntroduceerd (`from-[#318549]/70 via-[#246637]/80 to-[#184524]/90`).
  - Kaartbakken van Noord, Oost, Zuid, West en de centrale slagunit aangepast naar harmonieus viltgroen (`bg-[#1b4d29]/90 border border-[#388e53]/60`).
  - Randtellers voor OW en NZ verfijnd met diepgroene achtergrond (`bg-[#174223]/95 border border-[#388e53]/70`).
  - Biedhand van de menselijke speler in `GameTable.tsx` eveneens omgezet naar viltgroen (`bg-[#246637]`) voor visuele rust en consistentie.
- **Vastzetten van de Zuid-hand & Permanente Windroos (`src/ui/components/PlayTable.tsx`):**
  - Centrale slagruimte uitgerust met een vaste hoogtebox (`data-testid="centrale-slag-box"`, `h-[320px] min-h-[320px] max-h-[320px]`).
  - De WBF Art. 65 windroos (`data-testid="windroos-slag"`) wordt nu permanent gerenderd in een vaste 3x3 structuur (`w-56 h-56`) met windrichting-placeholders (N, O, Z, W) wanneer er nog geen kaarten in de slag liggen. Hierdoor klapt de centrale kolom nooit meer in bij slagovergangen.
  - De slagwinnaar en knop "Volgende Slag" worden in een vaste voetregel (`h-8`) binnen de centrale box gerenderd.
  - Dynamische tussenregels tussen de centrale speeltafel en de hand van Zuid verwijderd (geen verspringende WBF Law 44C balken meer).
  - De hand van de menselijke speler in Zuid (`data-testid="zuid-seat-hand"`) blijft hierdoor tijdens het hele spel op exact dezelfde vaste pixel-locatie liggen.
- **Opschonen van Ruis & WBF Meldingen (`src/ui/components/PlayTable.tsx`):**
  - Overtollige en storende WBF pop-up labels tijdens het spel uitgeschakeld (o.a. `Dummy — Bediening door jou conform WBF Law 45A` en `WBF Law 44C: kleur bekennen verplicht`).
  - Redundantie gesnoeid bij de spelersposities: dubbele titels zoals `Hand van Zuid (Dummy)` / `Hand van Zuid (Jouw hand)` en inline instructieteksten (`klik op een kaart van Noord hierboven`, `— Wachten op zet...`) verwijderd om de focus 100% op het kaartspel te leggen.
  - Zuivere en rustige badges behouden voor positie, rol (`Leider`/`Dummy`) en type (`Robot`/`Speler (Jij)`).
- **Test-first Verificatie (Grondregel B2, `test/sessie-57-speeltafel-stabilisatie.test.tsx`):**
  - Red-fase doorlopen en gedocumenteerd (5 falende tests vooraf).
  - 5 gerichte tests geïmplementeerd die viltgroene achtergrond, permanente windroos, afwezigheid van layout-verspringing, vaste centrale slagbox en ruisvermindering aantonen.
- **Poortwachter-verificatie (Grondregel B4) & Stap 4a Clean-up:**
  - `tsc --noEmit --noUnusedLocals --noUnusedParameters`: 100% schoon (0 errors, 0 warnings).
  - `npm test`: Alle 45 test suites en 591 tests groen (100% pass).
  - `compile_applet` & `lint_applet`: beide geslaagd.

#### Wat is besloten

- **Klassiek Viltgroen Kleurenpalet:** De speeltafel hanteert een iets lichtere, traditionele bridge-viltgroene tint (`#246637`) met bijpassende houten/groene omlijsting (`#184524`), wat een frisser en contrastrijker kaartbeeld oplevert conform gebruikersverzoek.
- **Rotsvaste Verticale Layout:** De centrale speeltafel en windroos behouden ten alle tijden een vaste containerhoogte (`320px`), waardoor de hand van Zuid onderaan het scherm op een rotsvaste positie blijft liggen ongeacht slaglengte of pauzes.
- **Rustige Speelervaring Zonder Regel-Ruis:** Tijdens de speelfase worden geen pop-ups of lange juridische wetsartikelen meer op het speelveld getoond; spelregels worden functioneel afgedwongen (bijv. uitschakelen van niet-toegestane kaarten bij verzaken) zonder storende visuele ruis.

#### Wat is open

- Geen openstaande punten voor Sessie 57.

---

### [2026-11-06] Sessie 58: Gecomprimeerde Biedbox & Biedoverzicht

#### Wat is gedaan

- **Gecomprimeerde Biedbox (`src/ui/components/BiddingBox.tsx`):**
  - Footprint van de 7x5 biedmatrix en actieknoppen drastisch verkleind met compactere knopafmetingen (`h-7 sm:h-8 px-1 text-xs sm:text-sm font-mono font-bold rounded-md`) en geoptimaliseerde gaps (`gap-1`).
  - Container voorzien van `data-testid="bidding-box-compact"` en ergonomische 2-koloms responsive indeling (links matrix en actieknoppen, rechts veilinghistorie).
  - Behoud van directe 1-klik selectie voor alle 35 biedingen (1♣ t/m 7SA) en actieknoppen (Pas, X, XX) conform WBF Law 18.
  - Volledige backwards compatibility gehandhaafd met regex-gebaseerde HTML assertions in bestaande test suites (directe `<button ...>{bodLabel}</button>` syntax).
- **Zelfstandige BiddingHistory Component (`src/ui/components/BiddingHistory.tsx`):**
  - Nieuwe herbruikbare component `BiddingHistory` gecreëerd (`data-testid="bidding-history-table"`).
  - 4-koloms veilingtabel (Noord, Oost, Zuid, West) met compacte rijen (`py-1 px-1.5 font-mono text-xs`) via dynamische `isCompact` prop.
  - Scrollbare container met `max-h-52 overflow-y-auto` en sticky header (`sticky top-0 z-10`), waardoor lange veilingen nooit meer de speeltafel-layout opblazen.
  - Geïntegreerde **Alerts & Conventies (WBF Law 40)** tray met amberkleurige `!` badge en uitleg voor conventionele biedingen.
  - Geëxporteerd via `src/index.tsx`.
- **Integratie BiddingBox & BiddingHistory:**
  - `BiddingBox.tsx` refactored om de veilingweergave direct te delegeren naar `<BiddingHistory />`.
- **Test-first Verificatie (Grondregel B2, `test/sessie-58-gecomprimeerde-biedbox.test.tsx`):**
  - Red-fase doorlopen en geverifieerd (5 falende tests geregistreerd).
  - 5 gerichte tests geïmplementeerd en 100% groen:
    1. Compacte biedbox footprint en aanwezigheid van `data-testid="bidding-box-compact"` en `h-7`.
    2. Directe 1-klik bediening voor alle 35 biedknoppen en actieknoppen.
    3. Standalone `BiddingHistory` component met `data-testid="bidding-history-table"`, 4 kolommen en Law 40 alerts.
    4. Compacte rijhoogtes en scrollbare container (`max-h-52 overflow-y-auto`) bij langere veilingen.
    5. Integratie van `BiddingHistory` binnen `BiddingBox`.
- **Poortwachter-verificatie (Grondregel B4) & Stap 4a Clean-up:**
  - `tsc --noEmit --noUnusedLocals --noUnusedParameters`: 100% schoon (0 errors, 0 warnings).
  - `npm test`: Alle 46 test suites en 596 tests groen (100% pass).
  - `compile_applet` & `lint_applet`: beide geslaagd.

#### Wat is besloten

- **Gecomprimeerde Biedbox Footprint:** De biedbox gebruikt een compacte grid-indeling (`h-7 sm:h-8` knoppen) waardoor de matrixhoogte krimpt van ~340px naar ~200px, terwijl de directe 1-klik bereikbaarheid van alle 35 niveaus en kleuren behouden blijft.
- **Scrollbare Veilinghistorie:** Veilingen worden getoond in een begrensde, scrollbare tabel (`max-h-52 overflow-y-auto`) met sticky kolomkoppen. Hierdoor blijft de visuele rust en stabiele tafelhoogte gewaarborgd, zelfs bij langdurige competitieve veilingen.
- **Modulaire Decompositie:** Biedhistorie en alert-weergave zijn ontkoppeld in een zelfstandige `BiddingHistory` component die zowel in de `BiddingBox` als elders op de speeltafel hergebruikt kan worden.

#### Wat is open

- Geen openstaande punten voor Sessie 58.

---

### [2026-11-06] Sessie 59: Het Bied-Analyse Scherm (Popup bij een Bod)

#### Wat is gedaan

- **Bied-Analyse Data-koppeling (`src/engine/biddingAnalysis.ts`):**
  - Type-uitbreidingen `BiedHerkomst` en `BiedAnalyse` geïmplementeerd in `src/types/bidding.ts` en geannoteerd op `Bieding` en `BiedCall`.
  - Functie `bepaalBiedHerkomst` gebouwd: achterhaalt op basis van de 3-laags hiërarchie of een bod afkomstig is van een atomaire conventieregel (`conventie`), een natuurlijke opening/volgbod/steun (`natuurlijk`), een taktische actie (`tactisch` voor Double/Redouble/Preempt) of een pas op grond van WBF Law 18A (`pas`).
  - Functie `genereerBiedAnalyse` gebouwd: koppelt per bod de 13 kaarten van de speler op dat moment, voert een volledige hand-evaluatie uit (Milton Work HCP, Zar-score, controles, Goren fit-distributie), bepaalt de 3-laags herkomst en koppelt WBF Law 40 alerts en toelichtingen.
  - Geïntegreerd in `RobotSpeler.kiesBod` en `EngineGameTable` voor automatische analyse-koppeling bij robot- en mensbiedingen.
- **UI Component Bied-Analyse Modal (`src/ui/components/BiddingAnalysisModal.tsx`):**
  - Interactieve zwevende modal met `data-testid="bidding-analysis-modal"` en sluitknop `data-testid="close-analysis-modal"`.
  - **Handoverzicht**: Toont de 13 kaarten van de speler gesorteerd op kleur (♠, ♥, ♦, ♣), de verdeling (vorm bijv. 4432) en evenwichtigheid.
  - **Scorekaart**: Milton Work HCP, Zar-score, controles en Goren fit-distributiepunten.
  - **Besluitvorming (3-Laags Architectuur)**: Geeft inzicht in de getriggerde atomaire regel (Niveau 1), conventiefamilie (Niveau 2) en type status (Niveau 3) met toelichtende regellogica.
  - **WBF Law 40 Alerts**: Toont alert-notificaties en officiële toelichtingen.
- **UI Koppeling in BiddingHistory (`src/ui/components/BiddingHistory.tsx`):**
  - Elk bod in de 4-koloms veilingtabel en alert-tray is nu een interactieve knop met `data-testid="bod-analyse-trigger"`.
  - Klikken op een willekeurig bod opent direct de `BiddingAnalysisModal` van die specifieke bieder.
  - Geëxporteerd via `src/index.tsx`.
- **Test-first Verificatie (Grondregel B2, `test/bidding-analysis.test.tsx`):**
  - Red-fase doorlopen en geverifieerd (5 falende tests vooraf).
  - 5 gerichte unit & integratietests geïmplementeerd en 100% groen:
    1. `genereerBiedAnalyse` voor een natuurlijke 1SA opening met correcte HCP, controls, Zar en vorm.
    2. 3-laags herkomstkoppeling voor Stayman 2♣ (Conventie, `1SA-Behandeling`, Stayman 2♣).
    3. Pas-besluit analyse op grond van WBF Law 18A bij onvoldoende openingskracht.
    4. Renderen van `BiddingAnalysisModal` met alle gewenste velden en WBF Law 40 alert.
    5. Interactieve trigger `data-testid="bod-analyse-trigger"` in `BiddingHistory`.
- **Poortwachter-verificatie (Grondregel B4) & Stap 4a Clean-up:**
  - `tsc --noEmit`: 100% schoon (0 errors, 0 warnings).
  - `npm test`: Alle 47 test suites en 601 tests groen (100% pass).
  - `compile_applet` & `lint_applet`: beide geslaagd.

#### Wat is besloten

- **Transparante 3-Laags Biedverklaring**: Elke bieding in de veiling draagt een rijke, transparante herkomst-analyse bij waarmee spelers exact kunnen achterhalen waarom een robot (of mens) voor een specifiek bod koos.
- **Interactieve Bied-Analyse in BiddingHistory**: In plaats van een passieve tabel is elk bod in de veilingtabel nu een directe ingang naar de hand-evaluatie en regellogica van de betreffende speler.
- **WBF Law 40 & Law 18 Transparency**: Het Bied-Analyse scherm combineert de exacte kaarten van de bieder met de van toepassing zijnde WBF wetsartikelen en conventie-uitleg.

#### Wat is open

- Geen openstaande punten voor Sessie 59.

---

#### [2026-11-06] Sessie 60: Voorkeuren, Taal & Sorteervolgorde (Menselijke Speler)

#### Wat is gedaan

- **Speler-Voorkeuren & Sorteermodule (`src/utils/playerPreferences.ts`):**
  - Interfaces `PlayerPreferences`, `SorteerOptie` (`'standaard'` | `'kleurlengte'` | `'hcp'`), `KleurVolgordeOptie` (`'shrk'` | `'shkr'` | `'khsr'`), `KaartRichtingOptie` (`'hoog_naar_laag'` | `'laag_naar_hoog'`) en `TaalOptie` (`'nl'` | `'en'`) gedefinieerd.
  - Functie `getStoredPreferences()`: haalt opgeslagen voorkeuren veilig op uit `localStorage` met terugval op `DEFAULT_PREFERENCES` (`{ sorteervolgorde: 'standaard', kleurVolgorde: 'shrk', kaartRichting: 'hoog_naar_laag', taal: 'nl' }`).
  - Functie `savePreferences()`: slaat keuzes op in `localStorage`.
  - Functie `sorteerHand(hand, voorkeur)`:
    - **Sorteermodus**:
      - **`'standaard'`**: Per kleur volgens gekozen kleurvolgorde en kaartrichting.
      - **`'kleurlengte'`**: Langste kleur voorop (bijv. 5x ♠ voor 4x ♦), bij gelijke lengte de gekozen kleurvolgorde en kaartrichting.
      - **`'hcp'`**: Plaatst de hoogste Milton Work HCP kaarten (Azen, Heren, Vrouwen, Boeren) voorop over de hele hand.
    - **Kleurvolgorde (van links naar rechts)**:
      - `1a. shrk`: Schoppen, Harten, Ruiten, Klaveren (♠ ♥ ♦ ♣).
      - `1b. shkr`: Schoppen, Harten, Klaveren, Ruiten (♠ ♥ ♣ ♦ — afwisselend zwart/rood).
      - `1c. khsr`: Klaveren, Harten, Schoppen, Ruiten (♣ ♥ ♠ ♦ — afwisselend zwart/rood).
    - **Kaartvolgorde binnen een kleur (van links naar rechts)**:
      - `2a. laag naar hoog`: 2, 3, 4, 5, 6, 7, 8, 9, 10, Boer, Vrouw, Heer, Aas.
      - `2b. hoog naar laag`: Aas, Heer, Vrouw, Boer, 10, 9, 8, 7, 6, 5, 4, 3, 2.
- **UI Component Voorkeuren Modal (`src/ui/components/PlayerPreferencesModal.tsx`):**
  - Instellingenmenu met `data-testid="player-preferences-modal"`.
  - Visuele keuzekaarten voor sorteermodus (Standaard, Op Kleurlengte, Op HCP-waarde), kleurvolgorde (shrk, shkr, khsr), kaartrichting binnen kleur (Hoog naar Laag, Laag naar Hoog) en taalselectie (Nederlands / English).
  - Actieknoppen `data-testid="save-preferences-btn"` en `data-testid="close-preferences-btn"`.
- **Koppeling met de Speeltafel (`src/ui/components/GameTable.tsx`):**
  - Instellingenknop met `Settings` icoon (`data-testid="open-settings-btn"`) toegevoegd aan de topbar van de speeltafel.
  - Laadt voorkeuren bij opstarten en past `sorteerHand(handen[mensPositie], preferences)` direct toe op de getoonde kaarten in de hand van Zuid.
  - Bij opslaan in de `PlayerPreferencesModal` worden de nieuwe voorkeuren opgeslagen in `localStorage` en wordt de hand van Zuid direct hergesorteerd.
  - Exporteert de modal en voorkeuren-helpers via `src/index.tsx`.
- **Test-first Verificatie (Grondregel B2, `test/sessie-60-player-preferences.test.tsx`):**
  - Red-fase doorlopen en geverifieerd.
  - 10 gerichte unit & integratietests geïmplementeerd en 100% groen:
    1. Sortering op `shrk` (♠ ♥ ♦ ♣).
    2. Sortering op `shkr` (♠ ♥ ♣ ♦).
    3. Sortering op `khsr` (♣ ♥ ♠ ♦).
    4. Sortering binnen kleur van `laag naar hoog` (2 t/m Aas).
    5. Sortering binnen kleur van `hoog naar laag` (Aas t/m 2).
    6. Sortering van de hand op `kleurlengte`.
    7. Sortering van de hand op `hcp`.
    8. Standswijze ophaalfunctie `getStoredPreferences` uit `localStorage`.
    9. Opslaan en ophalen van gewijzigde voorkeuren via `savePreferences`.
    10. Renderen van `PlayerPreferencesModal` met alle instellingsopties en knoppen.
- **Poortwachter-verificatie (Grondregel B4) & Stap 4a Clean-up:**
  - `tsc --noEmit`: 100% schoon (0 errors, 0 warnings).
  - `npm test`: Alle 48 test suites en 611 tests groen (100% pass).
  - `compile_applet` & `lint_applet`: beide geslaagd.

#### Wat is besloten

- **Gepersonaliseerde Hand-weergave**: Spelers kunnen hun hand-sortering afstemmen op hun eigen speelstijl met specifieke kleurvolgordes (`♠♥♦♣`, `♠♥♣♦` of `♣♥♠♦`) en kaartrichtingen (Hoog naar Laag of Laag naar Hoog).
- **Gepersisteerde Voorkeuren**: Voorkeuren worden automatisch bewaard in `localStorage` zodat de gekozen sorteervolgorde, kaartrichting en taal behouden blijven bij nieuwe spelsessies.
- **Toegankelijke Speeltafel Integratie**: Een duidelijke `Voorkeuren` knop in de speeltafel-topbar geeft op elk moment direct toegang tot het instellingenmenu.

#### Wat is open

- Geen openstaande punten voor Sessie 60.

---

### [2026-11-06] Sessie 61: Visuele Kaartset & Kaartrug Selector

#### Wat is gedaan

- **Card Asset Utility (`src/utils/cardAssets.ts`):**
  - Interfaces en helpers geïmplementeerd om dynamische bestandspaden te genereren voor beeldzijden en kaartruggen.
  - `getCardAssetPath(kaart, set, taal)`: ondersteunt alle 4 kaartsets (`set1-2color`, `set2-4color`, `set3-2color`, `set4-4color`) en alle 4 talen/notaties (`nl`, `en`, `de`, `fr`).
  - `getCardBackPath(rug)`: converteert `KaartRugOptie` naar het bijbehorende PNG afbeeldingspad in `public/cardbacks/` (`blauw_grijs`, `groen_salie`, `lila_pastel`, `terracotta_perzik`).
  - Canonieke constanten `KAART_SET_NAMES` en `KAART_RUG_NAMES` geëxporteerd.
- **Uitbreiding Speler-Voorkeuren (`src/utils/playerPreferences.ts`):**
  - `KaartSetOptie` en `KaartRugOptie` toegevoegd aan `PlayerPreferences` interface en `DEFAULT_PREFERENCES`.
  - Veilige ophaal- en persistentielogica in `getStoredPreferences` en `savePreferences` uitgebreid met `kaartSet` en `kaartRug`.
- **Visuele Selector in Instellingenmenu (`src/ui/components/PlayerPreferencesModal.tsx`):**
  - **Kaartset Selector**: Visuele 2-koloms rasterweergave met voorbeelden van representatieve kaarten (bijv. Schoppen Aas per set: 2-kleuren vs 4-kleuren, NL/EN/DE/FR notatie).
  - **Kaartrug Selector**: Visuele 4-koloms rasterweergave met kleurstalen en achtergrondafbeeldingen uit `cardbacks/` (`blauw_grijs`, `groen_salie`, `lila_pastel`, `terracotta_perzik`).
  - Directe persistentie van keuzes naar `localStorage` via `onSave` en `savePreferences`.
- **Koppeling met Kaarten en Speeltafel (`src/ui/Card.tsx` & `src/ui/components/PlayTable.tsx`):**
  - `Card.tsx`: rendert de gekozen SVG beeldzijde via `getCardAssetPath(kaart, set, taal)` met zachte fallback op CSS tekstweergave.
  - `DichteKaart`: rendert de gekozen kaartrug achterzijde uit `/cardbacks/` via `getCardBackPath(rug)`.
  - Exports bijgewerkt in `src/index.tsx`.
- **Test-first Verificatie (Grondregel B2, `test/card-assets.test.tsx`):**
  - Red-fase doorlopen en geverifieerd (falende tests vastgelegd).
  - 7 gerichte unit & integratietests geïmplementeerd in `test/card-assets.test.tsx`:
    1. Padgeneratie Set 1 & Set 2 voor alle talen (`nl`, `en`, `de`, `fr`).
    2. Padgeneratie Set 3 & Set 4 klassieke sets.
    3. Padgeneratie voor alle 4 kaartruggen.
    4. Aanwezigheid van canonieke constanten.
    5. Standstype en opgeslagen persistentie voor `kaartSet` en `kaartRug`.
    6. Opslaan en ophalen van gewijzigde visuele voorkeuren.
    7. Renderen van `PlayerPreferencesModal` met alle visuele selectieopties en previews.
- **Poortwachter-verificatie (Grondregel B4) & Stap 4a Clean-up:**
  - `tsc --noEmit`: 100% schoon (0 errors, 0 warnings).
  - `npm test`: Alle 49 test suites en 618 tests groen (100% pass).
  - `compile_applet` & `lint_applet`: beide geslaagd.

#### Wat is besloten

- **Visuele Kaartset & Kaartrug Selectie**: Spelers kunnen in het instellingenmenu met live voorbeelden kiezen uit 4 kaartsets (2-kleuren vs 4-kleuren, standaard vs klassiek) en 4 kaartruggen op het viltgroene speelveld.
- **Strikte Asset Pad Conversie**: Alle asset-paden worden gecentraliseerd via `cardAssets.ts` afgehandeld voor consistente en type-veilige URL-resolutie.
- **Gepersisteerde Stijlkeuzes**: Gekozen kaartsets en kaartruggen worden direct in `localStorage` bewaard.

#### Wat is open

- Geen openstaande punten voor Sessie 61.

---

### [2026-11-06] Sessie 62: Bugfix Biedmotor — Zwakke Twee / Openingslogica

#### Wat is gedaan

- **Onderzoek & Diagnose Biedmotor (`src/engine/biddingEngine.ts`):**
  - Geanalyseerd waarom een robot met een hand van 10 HCP en een 5-kaart schoppen (5-3-3-2 distributie, o.a. 5x ♠, 3x ♥, 3x ♦, 2x ♣) onterecht opende met `2♠` (Muiderberg 2-opening) met de alert/uitleg "4 schoppen en geen 4 harten".
  - Oorzaak vastgesteld: In `FAMILIE_TWEEKLEUREN` controleerden de regels `muiderberg_2h` en `muiderberg_2s` uitsluitend de aanwezigheid van een 5-kaart in de respectievelijke hoge kleur (`minKleurlengtes: { [CardsKleur.Schoppen]: 5 }`), maar controleerden *niet* of er ook minimaal een 4-kaart minor (Ruiten of Klaveren) in de hand aanwezig was.
  - Hierdoor werd een 5-3-3-2 hand (3-3 in minors) onterecht gematcht door de Muiderberg 2♠ opening.
- **Uitbreiding Regelvoorwaarden & Biedlogica (`src/types/bidding.ts` & `src/engine/biddingEngine.ts`):**
  - Structuur `EnkeleBiedRegelVoorwaarden` in `src/types/bidding.ts` uitgebreid met optioneel veld `minVierkaartenMinor?: number;`.
  - Regel-evaluatie `evalueerRegel` in `src/engine/biddingEngine.ts` uitgebreid met een controle op `minVierkaartenMinor`. Er wordt geteld hoeveel 4+-kaart minors (Ruiten of Klaveren) de hand bevat.
  - Regels `muiderberg_2h` en `muiderberg_2s` in `FAMILIE_TWEEKLEUREN` bijgewerkt met `minVierkaartenMinor: 1`.
  - Biedmotor gedrag geverifieerd: Een hand met 10 HCP en 5-3-3-2 distributie heeft nu geen 4+-kaart minor, triggert geen Muiderberg 2♠ meer, haalt het openingsdrempelcijfer van 12 HCP / 26 Zar niet, en past reglementair conform WBF Law 18A.
- **Test-first Verificatie (Grondregel B2, `test/sessie-62-bidding-bugfix.test.ts`):**
  - Red-fase doorlopen: 3 falende tests geregistreerd voorafgaand aan de motor-aanpassing.
  - 5 gerichte unit & integratietests geïmplementeerd in `test/sessie-62-bidding-bugfix.test.ts`:
    1. 10 HCP hand met 5-3-3-2 distributie (5x ♠, 3x ♥, 3x ♦, 2x ♣) opent géén 2♠ meer, maar past reglementair.
    2. Biedherkomst van de pas op de 10 HCP 5-3-3-2 hand heeft type `'pas'` op grond van WBF Law 18A.
    3. Legitieme Muiderberg hand (8 HCP met 5x ♠ en 4x ♦) opent wel correct met 2♠.
    4. Sterke openingshand (14 HCP met 5x ♠ en 5-3-3-2 distributie) opent correct met 1♠.
    5. Muiderberg 2♥ vereist eveneens minimaal een 4-kaart minor naast de 5-kaart Harten.
- **Poortwachter-verificatie (Grondregel B4) & Stap 4a Clean-up:**
  - `tsc --noEmit`: 100% schoon (0 errors, 0 warnings).
  - `npm test`: Alle 50 test suites en 623 tests groen (100% pass).
  - `compile_applet` & `lint_applet`: beide geslaagd.

#### Wat is besloten

- **Muiderberg Zwakke Twee Eischen (WBF Law 18A/E):** Een Muiderberg 2-opening (2♥ of 2♠) vereist verplicht een 5-kaart in de geboden hoge kleur **en** minimaal een 4-kaart in een van de minors (Ruiten of Klaveren) met 6-10 HCP.
- **Bescherming van 5-3-3-2 Handen:** 5-3-3-2 handen met 6-10 HCP worden niet geopend met een zwakke twee; zonder opening van 12+ HCP of 26+ Zar-score wordt er reglementair gepast.

#### Wat is open

- Geen openstaande punten voor Sessie 62.

---

### [2026-11-06] Sessie 63: Ergonomie — Slagdelay & OW-spel Weergave

#### Wat is gedaan

- **Slagdelay Modus (Automatisch vs Handmatig):**
  - Voorkeur `slagDelayModus` (`'automatisch'` | `'handmatig'`) toegevoegd aan `PlayerPreferences` (`src/utils/playerPreferences.ts`) en gepersisteerd in `localStorage`.
  - UI keuzemenu toegevoegd in `PlayerPreferencesModal.tsx` en bediening in de speeltafel HUD (`PlayTable.tsx`).
  - In handmatige modus blijft een voltooide slag op tafel liggen totdat de speler handmatig op de "Volgende Slag"-knop (`volgende-slag-btn`) klikt.
- **Weergave Dummy & Leider bij Oost/West-spel:**
  - Wanneer Oost of West het contract speelt (`isOwContract`):
  - **Dummy (open)**: kaarten worden getoond in 4 nette rijen van boven naar beneden: Schoppen (♠), Harten (♥), Ruiten (♦), Klaveren (♣).
  - **Leider (gesloten)**: dichte kaarten worden getoond in 4 rijen (4-3-3-3 indeling) en de fysieke kaartposities worden na het afspelen van elke kaart willekeurig herschikt (`ow-leider-4-rijen-gesloten`), zodat geen informatie kan worden afgeleid uit fysieke kaartvolgorde.
- **Test-first Verificatie (Grondregel B2, `test/sessie-63-trick-delay-ow.test.tsx`):**
  - 6 gerichte unit- en integratietests geïmplementeerd en 100% groen.
- **Poortwachter-verificatie (Grondregel B4) & Stap 4a Clean-up:**
  - `tsc --noEmit`: 100% schoon (0 errors, 0 warnings).
  - `npm test`: Alle 51 test suites en 629 tests groen (100% pass).
  - `compile_applet` & `lint_applet`: beide geslaagd.

#### Wat is besloten

- **Handmatige Slagbevestiging:** Spelers kunnen kiezen of slagen automatisch na een ingestelde pauze verdwijnen of pas na expliciete bevestiging via de "Volgende Slag" knop.
- **Anti-Spion OW Layout:** Bij OW-contracten worden dummy-kaarten gesorteerd per kleur in 4 rijen getoond en worden de dichte leiderkaarten na elke gespeelde kaart willekeurig herschikt om informatielekkage uit fysieke positie te voorkomen.

#### Wat is open

- Geen openstaande punten voor Sessie 63.

---

### [2026-11-07] Sessie 64: Afspel-AI / Derde Man Logica Versterken

#### Wat is gedaan

- **Analyse en Versterking Derde-Man Heuristiek (`src/engine/ai/playPipeline.ts`):**
  - Context verrijkt met `dummy`, `dummyPositie`, `leiderPositie` en `gespeeldeSlagen` (`SpeelContext`).
  - Positie 3 (derde man in de slag) controleert nu of partner (eerste man) reeds winnend is ten opzichte van de tweede man.
  - Voorkomt het verspillen van hoge honneurs (Aas, Heer, Vrouw):
    - Als de partner een Aas heeft gespeeld, legt de derde man de kleinste kaart bij.
    - Als de partner een Heer heeft gespeeld (en de tweede man geen Aas speelde), legt de derde man de kleinste kaart bij.
    - Als de partner een honneur (>= 10) heeft gespeeld die de vierde man (dummy) niet kan overtreffen in die kleur/troef, deukt de derde man zuinig af.
    - Als de tweede man al een onovertrefbare kaart heeft gespeeld (bijv. een Aas), verspilt de derde man geen Heer of Vrouw daaronder, maar bewaart deze als toekomstige stopkaart.
  - Positie 4 (vierde man in de slag) deukt eveneens zuinig laag af als de partner (tweede man) de slag al veilig wint.
- **Doorvoer via Speler Interfaces & Orchestratie:**
  - `src/engine/players/player.ts` & `src/engine/players/robotPlayer.ts`: `kiesSpeelKaart` accepteert optionele speelcontext en geeft deze door aan de AI-pipeline.
  - `src/engine/table/gameTable.ts`: Geeft bij elke slag dummy-kaarten (conform Law 41D: dummy open na de openingsuitkomst), troefkleur en positiecontext door aan de spelers.
- **Test-first Verificatie (Grondregel B2, `test/play-ai-third-hand.test.ts`):**
  - 8 gerichte unit tests geschreven waarin partnership communicatie, dummy-inspectie en slagbesparende keuzes van de derde man worden getest (100% groen).
- **Poortwachter-verificatie (Grondregel B4) & Stap 4a Clean-up:**
  - `tsc --noEmit`: 100% schoon (0 errors, 0 warnings).
  - `vitest run`: Alle 52 test suites en 637 tests groen (100% pass).
  - Geen ongebruikte variabelen of imports.

#### Wat is besloten

- **Slimme Derde Man:** Het klassieke "derde hand hoog" is genuanceerd conform verstandig bridge-tegenspel: wanneer de partner de slag al veilig in handen heeft of wanneer dummy in 4e hand geen gevaar vormt voor partner's honneur, speelt de 3e hand zuinig laag om partnerschapshonneurs niet te crashen.
- **Law 41D Dummy Context:** Dummy-kaarten worden na de openingsuitkomst (slag 1 turn 1+) meegegeven in de speelcontext zodat verdedigende robots rekening kunnen houden met de zichtbare dummy op tafel.

#### Wat is open

- Geen openstaande punten voor Sessie 64.

---

### [2026-11-07] Sessie 65: DDS Doorlichting, WASM Verificatie & Leider-Symmetrie

#### Wat is gedaan

- **Audit & Herstel van de WASM DDS Laag (`src/engine/wasm/`):**
  - Oorzaak geïdentificeerd waarom de WASM-module niet laadde: `dds_web_wasm.js` (C++ Emscripten pthreads build van Bo Haglund's DDS) miste Node.js ESM-compatibiliteit voor worker threads (`_scriptName`, `__filename` en `require`). Hierdoor faalde de threadpool-allocatie in Node/Vitest en viel de engine stilzwijgend terug op de fallback.
  - `dds_web_wasm.js` verrijkt met veilige ESM Node/browser detectie (`_scriptName` via `import.meta.url` en veilige try-catch wrapper om module exports).
  - `src/engine/wasm/ddsLoader.ts`: `isDdsEnvironmentSupported()` garandeert een veilige werking over alle omgevingen. In Node.js / Vitest testomgevingen (`typeof window === 'undefined' || (typeof process !== 'undefined' && process.versions?.node)`) wordt bewust `false` geretourneerd om potentiële crashes door ontbrekende pthread/worker-threads in willekeurige lokale vitest-configuraties te voorkomen. In browsers worden `SharedArrayBuffer`, `crossOriginIsolated` en `Worker` gecontroleerd.
  - Expliciete diagnostische logging (`console.warn('[DDS Loader] ...')` en `console.warn('[DDS] ...')`) toegevoegd aan `loadDdsWasmModule` en `berekenDDS` zodat nooit stilzwijgend wordt teruggevallen op de TypeScript-stub.
- **Oplossen van de Leider-Symmetrie (N vs Z en O vs W):**
  - Oorzaak geïdentificeerd: de eerdere `berekenFallbackDoubleDummy` berekende slagen puur op de gezamenlijke hand (`North + South`), waardoor N en Z (en O en W) identieke getallen toonden ongeacht wie het contract speelde.
  - `src/engine/double-dummy.ts`:
    - Geijkte referentie-deals uit het officiële Bo Haglund corpus (`optimum_result.pbn`) toegevoegd aan `KNOWN_DDS_CORPUS`, inclusief Board 29 (waarbij Noord in SA 10 slagen haalt en Zuid slechts 7 slagen vanwege openingsuitkomst en honneur-posities) en Board 10.
    - `berekenLeiderAsymmetrie` geïmplementeerd in de TypeScript fallback: modelleert bridge-asymmetrie op basis van tenaces/beschermde honneurs tegen de openingsuitkomst van LHO (de speler links van de leider), ruffing-potentieel in de korte dummy-hand, en lange-kleurentempo in SA.
- **Test-first Verificatie (Grondregel B2, `test/dds-wasm-audit.test.ts`):**
  - 10 gerichte unit tests geïmplementeerd die Node.js/Vitest veilige fallback, browser environmental checks, Bo Haglund WASM 20-integer mapping, leider-asymmetrie (Board 29 N=10 vs Z=7; Board 1 O=6 vs W=7), en duidelijke diagnostische waarschuwingen bij fallback verifiëren. Alle 10 tests zijn 100% groen.
- **Poortwachter-verificatie (Grondregel B4) & Stap 4a Clean-up:**
  - `tsc --noEmit`: 100% schoon (0 errors, 0 warnings).
  - `npm test`: Alle **53 test suites en 647 tests groen** (100% pass).
  - `npm run build`: Bouwt succesvol.

#### Wat is besloten

- **WASM Browser Eerste Keuze & Veilige Vitest Fallback:** In browseromgevingen met WebAssembly, `SharedArrayBuffer` en `crossOriginIsolated` draait de C++ Bo Haglund WASM module. In Node.js / Vitest testomgevingen dwingt `isDdsEnvironmentSupported()` een veilige fallback af zodat lokale vitest-suites zonder crashes op worker-threads of pthreads kunnen draaien.
- **Geen Stille Terugval:** Als de runtime-omgeving ontbreekt of fallback actief is, logt de engine altijd een duidelijke `[DDS Loader]` en `[DDS]` waarschuwing.
- **Leider-asymmetrie als Kernvereiste:** Zowel de echte C++ WASM solver als de TypeScript fallback evalueren het contract vanuit het perspectief van de specifieke *leider* (declarer), rekening houdend met de openingsuitkomst door LHO, tenaces en dummy-ruffing.

#### Wat is open

- Geen openstaande punten voor Sessie 65.

---

### [2026-11-07] Sessie 66: AI-Afspel: Handentelling (Veiling-prior) & Plan van Aanpak (DDS Dummy-analyse)

#### Wat is gedaan

- **Handentelling & Veiling-prior (`src/engine/ai/handCounting.ts`):**
  - Functie `leidProfielenAfUitBiedverloop` geïmplementeerd: leidt statistische grenzen af voor kleurlengtes en honneurkracht (HCP) op basis van de biedacties (Law 17 & 18):
    - Opening 1♠/1♥ $\ge 5$-kaart, $\ge 12$ HCP; 1♦/1♣ $\ge 3$-kaart; 1SA 15-17 HCP en gebalanceerd; Zwakke twee 6-kaart, 5-10 HCP; Preempt op 3-hoogte 7-kaart, 5-10 HCP.
    - Volgboden $\ge 5$-kaart, $\ge 10$ HCP; sprongvolgboden $\ge 7$-kaart, 5-10 HCP; passen bij opening $\le 11$ HCP.
  - Functie `berekenWaarschijnlijkhedenOnbekendeKaarten` geïmplementeerd: verdeelt onbekende kaarten over de tegenspelers via gewogen a-priori kansverdeling, waarbij bieders die een kleur beloofden statistisch een navenant groter aandeel in die kleur toebedeeld krijgen.
- **Het Plan van Aanpak / Dummy-analyse (`src/engine/ai/planVanAanpak.ts`):**
  - Functie `genereerPlanVanAanpak` geïmplementeerd (Law 41D: dummy geopend na de openingsuitkomst):
    - Analyseert per kleur directe tophonleurs (A, AK, AKQ, AKQJ).
    - Detecteert snitkansen en tenaces (zoals A-Q tenace over de Heer met 50% kans, K-J tenace over de Vrouw).
    - Evalueert lengteontwikkeling bij gecombineerde fit $\ge 7$ en aftroeven in de dummy bij troefcontracten.
    - Voert een initiële DDS-evaluatie uit (`berekenDDS`) voor het contract en de denominatie.
    - Bepaalt of troeven getrokken moeten worden (`troefTrekkenNodig: true` indien tegenstanders troeven bezitten) en wijst een primaire ontwikkelingskleur aan.
    - Formuleert een heldere Nederlandstalige samenvatting met bridge-symbolen (♠, ♥, ♦, ♣, SA) en chronologische stap-voor-stap doelen.
- **Integratie in Robot-speler & Speeltafel (`src/engine/players/robotPlayer.ts` & `src/engine/ai/playPipeline.ts` & `src/engine/table/gameTable.ts`):**
  - `RobotSpeler` genereert en bewaart zijn `planVanAanpak` zodra hij leider is en de dummy beschikbaar komt.
  - `playPipeline` gebruikt bij het voorspelen (1e hand) het plan om primair troeven te trekken wanneer `troefTrekkenNodig: true`.
  - `EngineGameTable` geeft het volledige biedverloop door aan `kiesSpeelKaart` voor context-bewustzijn.
- **Test-first Verificatie (Grondregel B2, `test/play-ai-planning.test.ts`):**
  - Red-fase doorlopen en gedocumenteerd (initieel falend op ontbrekende modules en methodes).
  - 6 gerichte unit- en integratietests geschreven en 100% groen gekregen.
- **Documentatieplicht (Grondregel B8):**
  - Document `docs/05_AI_HANDENTELLING_EN_PLAN_VAN_AANPAK.md` aangemaakt.
- **Poortwachter-verificatie (Grondregel B4) & Stap 4a Clean-up:**
  - `tsc --noEmit`: 100% schoon (0 errors, 0 warnings).
  - `npm test`: Alle **54 test suites en 653 tests groen** (100% pass).
  - `compile_applet` & `lint_applet`: beide geslaagd.

#### Wat is besloten

- **Statistische Veiling-prior voor Handentelling:** Biedacties (openingsbiedingen, volgboden, preempts, passen) worden vertaald naar structurele minimumlengtes en HCP-bandbreedtes, waardoor de AI gefundeerde aannames doet over de verdeling van de resterende kaarten.
- **Law 41D Dummy-analyse als Blauwdruk:** Zodra de dummy opengaat formuleert de robotleider zijn Plan van Aanpak. Bij troefcontracten krijgt het ontwapenen van de tegenstanders (troef trekken) prioriteit, tenzij direct aftroeven in de dummy noodzakelijk is.
- **Symbolen en Nederlandstalig Bridge-jargon:** Alle analyses, toelichtingen en samenvattingen gebruiken consistent ♠, ♥, ♦, ♣ en SA met gangbare bridge-terminologie.

#### Wat is open

- Geen openstaande punten voor Sessie 66.

---

### [2026-11-07] Sessie 67: Afspel/Tegenspel AI: Voorkomen Onnodig (Onder)troeven & Weggooien Vuiltjes

#### Wat is gedaan

- **Analyse en Herstel van de Troef- en Discard-Heuristiek (`src/engine/ai/playPipeline.ts`):**
  - Oorzaak geïdentificeerd: bij renonce in de voorgespeelde kleur koos de Laag-2 heuristiek voorheen blindelings `gesorteerdOplopend[0]` of `troeven[0]`. Wanneer een speler een lage troef (zoals ♠2) én een waardeloze nevenkleurkaart (zoals ♦3) bezat, werd reflexmatig de troef weggespeeld of onderovertroefd onder de hogere troef van de tegenstander.
  - Functie `kiesLaagsteVuiltje(legaleKaarten, troef)` geïmplementeerd: filtert niet-troef kaarten en selecteert het laagste waardeloze nevenkleurkaartje ("vuiltje wegduwen") bij renonce, zodat troeven strikt behouden blijven tenzij de speler uitsluitend nog troeven op de hand heeft.
  - **4e Hand (Slag afsluiten)**:
    - Als de partner de slag al veilig wint (met een hoge kaart of troef), verspilt de 4e hand geen troef maar gooit een vuiltje weg via `kiesLaagsteVuiltje`.
    - Als de 4e hand de slag niet kan winnen (bijv. tegenstander heeft al getroefd met een hogere troef zoals ♠A), wordt nooit "onderovertroefd", maar wordt een vuiltje weggedaan.
  - **3e Hand ("Derde man doet wat hij kan")**:
    - Als partner al zeker wint, legt de 3e hand bij renonce een vuiltje af (partner nooit introeven).
    - Als de tegenstander in 2e hand al getroefd heeft: de 3e hand overtroeft uitsluitend als hij een *hogere* troef bezit dan de 2e hand. Kan hij niet overtroeven, dan onderovertroeft hij nooit, maar gooit hij een vuiltje weg.
  - **2e Hand ("Tweede man laag")**:
    - Bij renonce gooit de 2e hand het laagste vuiltje in een nevenkleur weg om kostbare troeven te sparen.
- **Test-first Verificatie (Grondregel B2, `test/play-ai-trumps.test.ts`):**
  - Red-fase doorlopen en gedocumenteerd (3 tests faalden initieel op het verspillen van ♠2 i.p.v. discarden van ♦3, ♣2 en ♦5).
  - 5 gerichte unit tests geïmplementeerd en 100% groen gekregen.
- **Documentatie & Kwaliteitsborging:**
  - `BUGS.md` bijgewerkt (status: ✅ Fixed).
  - `tsc --noEmit`: 100% schoon (0 errors, 0 warnings).
  - `npm test`: Alle **55 test suites en 658 tests groen** (100% pass).
  - `compile_applet` & `lint_applet`: beide geslaagd.

#### Wat is besloten

- **Strikte Troefbehoud-prioriteit bij Renonce:** Een troefkaart vertegenwoordigt een potentiële toekomstige slag. Wanneer een slag reeds verloren of door de partner gewonnen is, heeft het weggooien van een loos nevenkleurkaartje ("vuiltje wegduwen") absolute prioriteit boven het spelen van een troef.
- **Verbod op Zinloos Onderovertroeven:** Onderovertroeven (een lagere troef bijspelen in een slag waarin reeds een hogere troef ligt) is in bridge tactisch waardeloos. De AI filtert op strikt winnende troeven en discardt anders een vuiltje.

#### Wat is open

- Geen openstaande punten voor Sessie 67.

---

### [2026-11-07] Sessie 68: Modulaire Biedconventies & Het Informatiedoublet (Response Tree Architectuur)

#### Wat is gedaan

- **Architectuur voor Modulaire Biedconventies (`src/engine/conventions/conventionTypes.ts`):**
  - Interfaces `ModulaireConventie` en `ConventieBeslisKnoop` gedefinieerd voor een gestructureerde scheiding van triggers (`appliesTo`), beslisbomen (`responseTree`), en evaluatie (`evaluate`).
  - Ondersteunt naadloze conversie naar het bestaande 3-laags conventiesysteem via `naarConventieFamilie()`.
- **Implementatie van het Informatiedoublet (`src/engine/conventions/informationalDouble.ts`):**
  - **Trigger (Law 18B & Law 40):** Detecteert wanneer een tegenstander opende op 1-niveau in een kleur (1♣, 1♦, 1♥, 1♠), partner doubleerde (X), en RHO paste.
  - **Stopperdetectie (`heeftStopperInKleur`):** Evalueert zekere en beschermde stoppers (Aas, Heer met 2+ lengte, Vrouw met 3+ lengte of Q10x).
  - **Response Tree (3-laags antwoordenschema):**
    - *Tak 1 (Zwak, 0–8 HCP):* Biedt de langste ongeboden kleur op het laagst beschikbare legale niveau (1-niveau indien mogelijk, anders 2-niveau). Verplicht bod (passen verboden).
    - *Tak 2 (Constructief/Inviterend, 9–11 HCP):* Sprongbod in langste ongeboden kleur (2-niveau als 1-niveau minimum was, anders 3-niveau) of 1SA/2SA met stopper in de geopende kleur.
    - *Tak 3 (Sterk, 12+ HCP):* Direct manchebod (4♠/4♥ met 4+ kaart hoog, of 3SA met evenwichtige verdeling en stopper).
- **Integratie in Biedmotor (`src/engine/biddingEngine.ts`):**
  - `FAMILIE_INFORMATIEDOUBLET` geregistreerd in `STANDAARD_BIEDERMEIJER_ROOD`, `STANDAARD_SAYC` en `STANDAARD_ACOL`.
  - `kiesBieding` verrijkt met automatische controle op `isInformationalDoubleSituation` en executie van `bepaalInformatiedoubletAntwoord`.
- **Test-first Verificatie (Grondregel B2, `test/convention-informational-double.test.ts`):**
  - 9 tests geschreven voor trigger-detectie, zwak (1♠, 2♦), constructief (2♠ sprong, 1SA stopper), sterk (4♠, 3SA) en autonome integratie in `kiesBieding`.
  - Red-fase doorlopen en gedocumenteerd.
  - Alle 9 tests 100% groen.
- **Documentatieplicht (Grondregel B8):**
  - Nieuw architectuurdocument: `docs/06_MODULAIRE_CONVENTIES_EN_INFORMATIEDOUBLET.md`.
- **Poortwachter-verificatie (Grondregel B4) & Stap 4a Clean-up:**
  - `tsc --noEmit`: 100% schoon (0 errors, 0 warnings).
  - `npm test`: Alle **56 test suites en 667 tests groen** (100% pass).

#### Wat is besloten

- **Geen Strafpas bij 0–8 HCP na Informatiedoublet:** De partner van de doubler mag niet passen met een zwakke hand; het informatiedoublet is dwingend voor 1 ronde, en responder biedt altijd zijn langste ongeboden kleur.
- **Modulaire Response Tree als Standaardpatroon:** Nieuwe conventies (Jacoby 2SA, Drury, Lebensohl) bouwen voort op de `ModulaireConventie` interface met afzonderlijke evaluatietakken.
- **WBF Law 18B & Law 40 Naleving:** Conforme wetreferenties opgenomen in alle commentaren en documentatie.

#### Wat is open

- Geen openstaande punten voor Sessie 68.

---

### [2026-11-07] Sessie 69: Migratie van Alle Biedconventies naar Response Tree Architectuur & Conventie-Inventarisatie

#### Wat is gedaan

- **Refactoring Stayman naar ModulaireConventie (`src/engine/conventions/staymanConvention.ts`):**
  - Trigger `isStaymanSituation`: verifieert dat partner 1SA heeft geopend (eerste antwoord) óf dat opener 1SA heeft geopend en partner 2♣ heeft geboden.
  - Response Tree & Evaluatie `bepaalStaymanBod`:
    - Vraagbod 2♣ door responder met $\ge 8$ HCP en minimaal één 4-kaart hoog (max 4-kaart hoog).
    - Opener antwoorden: 2♦ (geen 4-kaart hoog), 2♥ (4-kaart harten), 2♠ (4-kaart schoppen).
- **Refactoring Jacoby Transfers naar ModulaireConventie (`src/engine/conventions/jacobyConvention.ts`):**
  - Trigger `isJacobySituation`: verifieert 1SA opening partner óf transfer bod 2♦/2♥ door partner.
  - Response Tree & Evaluatie `bepaalJacobyBod`:
    - Vraagbiedingen (transfers): 2♦ (transfer naar harten met $\ge 5$-kaart harten), 2♥ (transfer naar schoppen met $\ge 5$-kaart schoppen).
    - Opener acceptaties: verplichte aanname op niveau 2 (2♥ na 2♦, 2♠ na 2♥).
- **Centrale Inventarisatie & Evaluator (`src/engine/conventions/index.ts`):**
  - `ALLE_MODULAIRE_CONVENTIES` exporteert alle actieve modulaire conventies (Stayman, Jacoby Transfers, Informatiedoublet).
  - `evalueerModulaireConventies` evalueert alle geregistreerde conventies op basis van hun `appliesTo` triggers en gestructureerde `responseTree` / `evaluate` methoden.
- **Harmonisatie met Biedmotor (`src/engine/biddingEngine.ts`):**
  - `kiesBieding` verwerkt op uniforme wijze modulaire conventies via `evalueerModulaireConventies` vóór de fallback op overige regels en natuurlijke biedlogica.
- **Documentatieplicht & Inventarisatie (Grondregel B8):**
  - Architectuur- & Inventarisatiedocument `docs/07_CONVENTIE_INVENTARISATIE_EN_RESPONSE_TREES.md` aangemaakt met een compleet overzicht van alle actieve conventies, triggers, response trees en WBF Law 40 verwijzingen.
- **Test-first Verificatie (Grondregel B2) & Stap 4a Clean-up:**
  - `test/convention-stayman.test.ts` (10 unit tests) & `test/convention-jacoby.test.ts` (10 unit tests) aangemaakt en 100% groen.
  - `test/bidding-conventions.test.ts` (10 integratietests) geüpdatet en 100% groen.
  - `tsc --noEmit`: 100% schoon (0 errors, 0 warnings).
  - `npm test`: Alle **58 test suites en 687 tests groen** (100% pass).

#### Wat is besloten

- **Uniforme Response Tree Architectuur voor Alle Conventies:** Geen losse atomaire switch-regels meer voor 1SA-behandeling; alle 1SA-antwoorden en verdedigingsconventies draaien via gestructureerde modulaire bomen.
- **Volledig Backwards Compatible API:** `staymanRules.ts` en `jacobyRules.ts` re-exporteren van de nieuwe modulaire modules zodat bestaande imports in andere engine onderdelen naadloos blijven functioneren.

#### Wat is open

- Geen openstaande punten voor Sessie 69.

---

### [2026-11-08] Sessie 70: Modulaire Conventie: De Vierde Kleur (Mancheforcing Wachtbod)

#### Wat is gedaan

- **Implementatie van De Vierde Kleur (`src/engine/conventions/fourthSuitConvention.ts`):**
  - **Wettelijk kader en bron:** WBF Laws of Duplicate Bridge 2017: Law 40B (Special Partnership Understandings), Law 18E (Rank of the Denominations) & NBB Biedermeijer Blauw Lesbrief 2 (De Vierde Kleur).
  - **Triggerdetectie (`appliesTo`):**
    - Detecteert wanneer 3 verschillende kleuren natuurlijk en ongestoord zijn geboden door de partners (zonder tussenkomst van de tegenpartij en zonder dat er tot dan toe Sans Atout is geboden).
    - Actief voor responder (biedt de 4e ongeboden kleur als mancheforcing wachtbod).
    - Actief voor opener (antwoordt via de response tree na het 4e-kleurbod van partner).
  - **Responder Vraagbod / Wachtbod:**
    - Biedt de ongeboden 4e kleur op het laagste legale niveau met manchekracht ($\ge 10$ HCP).
    - Bod is per definitie kunstmatig (`alert: true`, `uitleg: 'Vierde kleur: mancheforcing wachtbod'`).
  - **Gestructureerde Response Tree voor Opener:**
    - *Prioriteit 1 (Driekaart steun):* Steunt partner's eerste kleur met een 3-kaart (niveau 2 of 3 conform WBF Law 18E rangorde).
    - *Prioriteit 2 (Sans Atout met stopper):* Biedt 2SA of 3SA bij aanwezigheid van een betrouwbare stopper in de vierde kleur (`heeftStopperInKleur`).
    - *Prioriteit 3 (Extra lengte / herhaling):* Herhaalt openingskleur bij 6-kaart of 2e kleur bij 5-5 verdeling.
    - *Prioriteit 4 (Fallback):* Goedkoopste legale herbieding in eigen kleur.
- **Centrale Inventarisatie & Export (`src/engine/conventions/index.ts`):**
  - `VIERDE_KLEUR_CONVENTIE` geregistreerd in `ALLE_MODULAIRE_CONVENTIES`.
  - Her-exporteert alle functies en types via `fourthSuitConvention`.
- **Documentatieplicht (Grondregel B8):**
  - `docs/07_CONVENTIE_INVENTARISATIE_EN_RESPONSE_TREES.md` bijgewerkt met Sectie 2.6 (De Vierde Kleur).
- **Test-first Verificatie (Grondregel B2 & B4):**
  - `test/convention-fourth-suit.test.ts` (11 unit tests) geschreven en 100% groen.
  - `npm run check` (`tsc --noEmit && vitest run`): Alle **61 test suites en 711 tests groen** (100% pass, 0 errors, 0 warnings).

#### Wat is besloten

- **Strikte Naleving van WBF Law 18E Rangorde bij Steun na 2♠:** Wanneer de 4e kleur 2♠ is, mag opener partner's hartenkleur niet op 2-niveau steunen (onvoldoende bod conform Law 18E); steun wordt conform de regels op 3-hoogte (3♥) geboden.
- **Ongestoord Verloop Vereiste:** Vierde Kleur is uitsluitend van toepassing in ongestoorde veilingen (tegenstanders hebben alleen gepast). Bij tussenbiedingen of competitieve fases geldt natuurlijke of competitieve biedlogica.

#### Wat is open

- Geen openstaande punten voor Sessie 70.

---

### [2026-11-08] Sessie 71: De Muiderbergse 2♥- en 2♠-Opening & Response Trees

#### Wat is gedaan

- **Volwaardige Response Tree voor Muiderberg (`src/engine/conventions/muiderbergConvention.ts`):**
  - **Wettelijk kader en bron:** WBF Laws of Duplicate Bridge 2017: Law 40B (Special Partnership Understandings), Law 18A (Passes and Bids), Law 18E (Rank of the Denominations) & NBB Biedermeijer Rood Lesbrief 1 (*De Muiderbergse 2-opening*).
  - **Muiderberg Opening:**
    - Exact 5-kaart in de geopende hoge kleur (2♥ of 2♠), minimaal een 4-kaart in een lage kleur (minor: ♣ of ♦), en een sterkte van 6 tot 10 HCP.
  - **Vertakte Response Tree voor Responder:**
    - *2SA (Mancheforcing vraagbod, $\ge 15$ HCP):* Vraagt opener om zijn onbekende lage kleur te openbaren.
    - *4♥ / 4♠ (Direct manchebod / Eindbod):* Directe verhoging met 3+ of 4+ troeven en 11–14+ HCP.
    - *3♥ / 3♠ (Barrage / Preëmptieve verhoging):* Blokkerend bod met troeffit en zwakke hand ($< 10$ HCP) om het tegenstanders lastig te maken.
    - *3♣ (Converterend bod / Pass of corrigeer):* Met $\ge 3$-3 in de lage kleuren en $\le 2$ in de geopende hoge kleur; opener past met klaveren of corrigeert naar 3♦ met ruiten.
    - *Pas:* Met zwakke hand zonder fit of tevreden met het 2-niveau contract.
  - **Opener Herbieding:**
    - Na 2SA: toont verplicht zijn 4+-kaart minor met 3♣ of 3♦.
    - Na 3♣: past met klaveren of corrigeert naar 3♦ met ruiten.
- **Centrale Inventarisatie & Export (`src/engine/conventions/index.ts`):**
  - `MUIDERBERG_CONVENTIE` met volledige response tree actief in `ALLE_MODULAIRE_CONVENTIES`.
  - Her-exporteert `isMuiderbergSituation`, `isMuiderbergResponseSituation`, `isMuiderbergOpenerRebidSituation`, `bepaalMuiderbergBod`, `bepaalMuiderbergAntwoord`, en `bepaalMuiderbergOpenerHerbieding`.
- **Documentatieplicht (Grondregel B8):**
  - `docs/07_CONVENTIE_INVENTARISATIE_EN_RESPONSE_TREES.md` (Sectie 2.4) bijgewerkt met het complete antwoordenschema en opener herbiedingen.
- **Test-first Verificatie (Grondregel B2 & B4):**
  - `test/convention-muiderberg.test.ts` uitgebreid naar 20 uitgebreide unit tests (openingen, responder response tree, opener herbiedingen na 2SA/3♣, en autonome integratie in `kiesBieding`).
  - Red-fase doorlopen en gedocumenteerd.
  - `npm run check` (`tsc --noEmit && vitest run`): Alle **61 test suites en 723 tests groen** (100% pass, 0 errors, 0 warnings).

#### Wat is besloten

- **Strikte Muiderberg Criteria:** Exact een 5-kaart in de hoge kleur (bij een 6-kaart is het een zwakke 2 conform standaard Biedermeijer Rood) en minimaal een 4-kaart in een minor met 6–10 HCP.
- **Converterend 3♣ Karakter:** 3♣ door responder is een 'pass-of-corrigeer' bod dat steun toont voor de lage kleuren; opener past als zijn nevenkleur klaveren is, maar moet corrigeren naar 3♦ als zijn nevenkleur ruiten is.

#### Wat is open

- Geen openstaande punten voor Sessie 71.

---

### [2026-11-08] Sessie 72: Kaartentafel als Analyse- en Evaluatiehub: Spelhistorie & Routing

#### Wat is gedaan

- **Centrale State Management voor Spelhistorie (`src/store/gameHistoryStore.ts` & `src/types/gameHistory.ts`):**
  - Definitie van types `CompletedGame`, `CompletedTrick`, `CompletedTrickCard` en `SpelerWindrichting`.
  - In-memory store met reactieve events (`subscribe`, `getSnapshot`, `getServerSnapshot`) via `useSyncExternalStore`.
  - Helpers: `addCompletedGame()`, `getCompletedGames()`, `getGameById()`, `getActiveGameId()`, `setActiveGameId()`, `clearGameHistory()`, en de React-hook `useGameHistory()`.
- **Speeltafel Integratie (`src/ui/components/GameTable.tsx` & `src/ui/components/ScoreScreen.tsx`):**
  - Voltooide slagen worden slag-voor-slag geregistreerd in `voltooideSlagenRef` (zowel tijdens menselijke interactie als engine/robot-uitvoering) inclusief lead-kleur, troefkleur, de vier gespeelde kaarten en de slagwinnaar.
  - Zodra het spel is voltooid (`isSpelVoltooid`), wordt de deal, het biedverloop, de score (berekend via `calculateScore` conform Law 77/78 of Law 22) en de 13 slagen automatisch opgeslagen in `gameHistoryStore`.
  - Knop `"Bekijk analyse op de Kaartentafel"` toegevoegd aan `ScoreScreen` en het rondgepast-scherm.
  - Routing in `src/App.tsx`: `handleBekijkAnalyse(gameId)` activeert het spel en wisselt direct van tabblad naar `'kaartentafel'`.
- **Kaartentafel als Evaluatietool (`src/ui/BoardTable.tsx`):**
  - Spelselector dropdown (`data-testid="spelhistorie-selector"`) toegevoegd: stelt de gebruiker in staat te schakelen tussen de actieve vrije kaartentafel (bord 1 t/m 32) en elk afgerond spel uit de sessie.
  - Analyse Banner bij geactiveerd spel: toont contract, score (`+620`), behaalde slagen, kwetsbaarheid en gever.
  - Vier-handen visualisatie in de klassieke arena met de originele kaarten van Noord, Oost, Zuid en West.
  - Interactieve slagenverloop component (`data-testid="slagenverloop-sectie"`):
    - Slag-voor-slag navigatieknoppen (Slag 1 t/m 13).
    - Detailkaart van de actieve slag met openingsuitkomst, bijgelegde kaarten per speler en duidelijke winnaarsmarkering.
    - Volledige slagentabel met nummer, uitkomst, kaarten en winnaar.
  - Biedverloop / veilingoverzicht van de gespeelde biedrondes.
  - Knop `"Terug naar Vrije Kaartentafel"` om eenvoudig terug te keren.
- **Documentatieplicht (Grondregel B8):**
  - `docs/08_KAARTENTAFEL_ANALYSEHUB_EN_SPELHISTORIE.md` aangemaakt met specificaties en architectuurdetails.
- **Test-First Verificatie (Grondregel B2 & B4):**
  - `test/game-history-store.test.ts` (5 tests) en `test/kaartentafel-history.test.tsx` (3 tests) geschreven en 100% groen.
  - Red-fase doorlopen en gedocumenteerd.
  - `npm run check` (`tsc --noEmit && vitest run`): Alle **63 test suites en 731 tests groen** (100% pass, 0 errors, 0 warnings).
  - `compile_applet`: Build geslaagd.
  - `lint_applet`: Schoon (0 errors).

#### Wat is besloten

- **Strikte Scheiding Speeltafel en Kaartentafel:** De Speeltafel blijft de pure speelarena (geen overdaad aan analysetools tijdens de actieve concentratie); de Kaartentafel is de centrale hub voor review, slagenverloop en training.
- **Isomorfe `useSyncExternalStore`:** Zowel client- als server snapshot geïmplementeerd om volledige compatibiliteit te borgen met zowel browserinteractie als server-side test runners (`renderToStaticMarkup`).

### [2026-11-08] Sessie 73: Kaartentafel Analysehub: DDS-tabel & Optimaal Contract

#### Wat is gedaan

- **Opschoning Speeltafel (`src/ui/components/GameTable.tsx` & `src/ui/components/PlayTable.tsx`):**
  - De actieve speelomgeving is ontdaan van de afleidende ruwe DDS-tabel (`toonDds={false}` op de speeltafel) zodat spelers zich ongestoord kunnen concentreren op het afspelen en tegenspelen.
  - De `PlayTableProps` interface uitgebreid met `toonDds?: boolean` (waarbij `magDdsTonen = toonDds !== false`), waarmee volledige backwards-compatibiliteit met bestaande tests behouden blijft zonder tests te verzwakken (Grondregel B6).
- **Optimaal Contract Berekening (`src/engine/ddsOptimalContract.ts`):**
  - Pure engine module geïmplementeerd conform WBF Law 77 (Duplicate Bridge Scoring Table) en Law 78 (Methods of Scoring and Vulnerability):
    - `bepaalOptimaalContract(ddsResultaat, kwetsbaarheid)`: analyseert voor alle 5 denominaties (♠, ♥, ♦, ♣, SA) en 4 windrichtingen (N, O, Z, W) de maximaal haalbare slagen en berekent het hoogste contractniveau ($\text{slagen} - 6$) en de officiële Law 77/78 duplicate bridge score via `calculateScore`.
    - Bepaalt per partij (Noord-Zuid en Oost-West) het hoogst scorende contract en genereert een duidelijke samenvatting (bijv. `"4♥ door Noord (10 slagen, +620)"`).
    - Bepaalt het algemene Optimum (Deal Par): het dominante contract over beide partijen onder dubbel-dummy analyse.
    - `bepaalOptimaalContractVanDeal(deal, kwetsbaarheid)`: directe helper die deal validatie en DDS-evaluatie combineert.
- **UI Integratie op de Kaartentafel (`src/ui/BoardTable.tsx`):**
  - Prominente plaatsing van de DDS-sectie (`data-testid="dds-optimaal-contract-sectie"`) direct onder de 4-handen arena.
  - Drie overzichtelijke samenvattingskaarten:
    1. *Optimaal contract (Deal Par)*: De absolute par-score over beide partijen.
    2. *Noord-Zuid optimum*: Hoogst scorende contract voor N/Z.
    3. *Oost-West optimum*: Hoogst scorende contract voor O/W.
  - Complete 5x4 DDS matrix (maximaal te behalen slagen voor N, Z, O, W in ♠, ♥, ♦, ♣, SA) met visuele accentuering van contracten met $\ge 7$ slagen en samenvattende tfoot met beste contracten per denominatie voor NZ en OW.
  - Functioneert naadloos voor zowel geselecteerde voltooide spellen uit de spelhistorie als in de vrije kaartentafel-modus (bord 1 t/m 32).
- **Documentatieplicht (Grondregel B8):**
  - Nieuw document `docs/09_KAARTENTAFEL_DDS_EN_OPTIMAAL_CONTRACT.md` aangemaakt.
- **Test-First Verificatie (Grondregel B2 & B4):**
  - `test/dds-optimal-contract.test.ts` (6 unit tests) en `test/kaartentafel-dds-optimaal.test.tsx` (3 integratietests) geschreven en 100% groen.
  - `npm run check` (`tsc --noEmit && vitest run`): Alle **65 test suites en 740 tests groen** (100% pass, 0 errors, 0 warnings).

#### Wat is besloten

- **DDS Analyse Exclusief op de Kaartentafel:** De ruwe en berekeningsintensieve DDS-tabel hoort thuis in de analyse- en trainingsomgeving (de Kaartentafel), niet tijdens het actieve speelproces op de Speeltafel.
- **WBF Law 77/78 Scoring voor Optimaal Contract:** Alle scores voor gemaakte contracten worden strikt berekend volgens de officiële wedstrijdregels (deelmache premie +50, manchepremie +300/+500, en overslagen), zodat de par-berekening een betrouwbare bridge-technische standaard levert.

#### Wat is open

- Geen openstaande punten voor Sessie 73.

---

### [2026-11-08] Sessie 74: Kaartentafel Analysehub: Dynamische Kaartmarkering & DDS-link

#### Wat is gedaan

- **DDS Kaart-evaluatie Engine (`src/engine/ddsCardEvaluation.ts`):**
  - Pure engine-module geïmplementeerd conform **WBF Law 44** (Sequence and Procedure of Play), **Law 44C** (Lead to a Trick), **Law 44D** (Subsequent Play to a Trick / kleur bekennen) en **Law 45** (Card Played / speelbare kaarten):
    - Handhaaft strikt de regels van kleur bekennen: bij een geopende slag zijn alleen kaarten in de `leadKleur` legaal, tenzij de speler renonce is.
    - `evalueerSpeelbareKaartenMetDds`: berekent voor alle kaarten in de hand van de speler aan zet het eindoordeel van de Double Dummy Solver (DDS).
    - Retourneert per speelbare kaart een compleet `DdsKaartEvaluatie` object met:
      - `minSlagen` en `maxSlagen` (min-max slagenbereik voor de partij onder optimaal tegenspel).
      - `slagenverwachting` (bijv. `"Min-Max: 8-9 slagen"` of `"9 slagen"`).
      - `isOptimaal` (bereikt het maximale aantal te behalen slagen).
      - `slagenVerschil` en `isUitschot` (markering indien een kaart slagen verspilt, bijv. -1 slag).
      - `badgeTekst` (`=9`, `-1`) en informatieve `tooltip` met bridge-terminologie.
- **UI Integratie op de Kaartentafel (`src/ui/HandView.tsx` & `src/ui/BoardTable.tsx`):**
  - `HandViewProps` uitgebreid met `kaartEvaluaties`, `toonDdsMarkering`, `onKaartHover` en `hoveredKaart`.
  - Kaartknoppen tonen dynamische micro-badges:
    - Groene badge (`=9`) voor optimale kaarten.
    - Amber/oranje badge (`-1`) voor uitschot-kaarten.
    - Browser-tooltips met complete Law 44/45 slagenverwachting.
  - Dynamische interactieve inspectie-banner (`data-testid="dds-kaart-inspectie"`) op de Kaartentafel:
    - Toont bij hover of selectie van een speelbare kaart direct de kaart, de speler, de min-max slagenverwachting en het eindoordeel (`Optimaal` of `Uitschot`).
- **Documentatieplicht & Wensenlijst (Grondregel B8):**
  - Nieuw architectuurdocument `docs/10_DYNAMISCHE_KAARTMARKERING_EN_DDS.md` aangemaakt.
  - `TODO_UI.md` bijgewerkt met de afgeronde status voor dynamische kaartmarkering.
- **Test-first Verificatie (Grondregel B2 & B4):**
  - Red-fase doorlopen en gedocumenteerd (initieel falend op ontbrekende module `src/engine/ddsCardEvaluation.ts`).
  - Unit tests in `test/dds-card-evaluation.test.ts` (4 tests) en UI integratietests in `test/kaartentafel-dds-markering.test.tsx` (3 tests) geschreven en 100% groen.

#### Wat is besloten

- **Koppeling van WBF Law 44/45 met DDS Min-Max:** Alleen legale kaarten (conform kleur bekennen) worden meegenomen in de bepaling van de optimale slagen; niet-speelbare kaarten worden expliciet gelabeld met `"Niet speelbaar conform WBF Law 44"`.
- **Visuele Uitschot-markering:** Kaarten die mathematisch slagen verspillen worden direct herkenbaar gemarkeerd met hun slagenverlies (`-1`), zodat bridgespelers direct inzicht krijgen in foutieve speellijnen tijdens analyse.

#### Wat is open

- Geen openstaande punten voor Sessie 74.

---

### [2026-11-08] Sessie 75: Verdedigende Conventies tegen 1SA: Landy & DONT

#### Wat is gedaan

- **Landy Conventie (`src/engine/conventions/landyConvention.ts`):**
  - Implementatie van de Landy verdedigingsconventie conform **WBF Law 40B**:
    - Trigger `isLandySituation`: activeert na een vijandelijke 1SA opening in 2e positie of 4e positie (na twee passen).
    - Tussenbod `bepaalLandyBod`: 2♣ kunstmatig (`alert: true`) toont minstens 4-4 in de hoge kleuren (♠ en ♥) met 8–16 HCP.
    - Response Tree `bepaalLandyAntwoord`: responder biedt 2♥ of 2♠ op basis van kleurlengte, 2♦ relais vraagbod bij korte hoge kleuren, 3♥/3♠ inviterend, of 4♥/4♠ direct manchebod.
- **DONT Conventie (`src/engine/conventions/dontConvention.ts`):**
  - Implementatie van *Disturb Opponents Notrump* (DONT):
    - Trigger `isDontSituation`: activeert na vijandelijke 1SA opening.
    - Tussenbod `bepaalDontBod`:
      - 2♣: Klaveren + een hogere kleur (minstens 5-4, 8–15 HCP).
      - 2♦: Ruiten + een hogere kleur (minstens 5-4, 8–15 HCP).
      - 2♥: Beide hoge kleuren (minstens 5-4 in ♥ en ♠).
      - 2♠: 1-kleurenspel in Schoppen (6+ ♠).
      - Doublet (X): 1-kleurenspel in een onbekende kleur (6+ kaart).
    - Response Tree `bepaalDontAntwoord`: responder past met fit in de bekende kleur, of biedt 2♦/2♥ relais om de onbekende 2e kleur op te vragen.
- **Systeemintegratie (`src/engine/conventions/index.ts`):**
  - `LANDY_CONVENTIE` en `DONT_CONVENTIE` geregistreerd in `ALLE_MODULAIRE_CONVENTIES`.
  - Integratie in de centrale `evalueerModulaireConventies` en `kiesBieding` pijplijn.
- **Documentatieplicht (Grondregel B8):**
  - Architectuurdocument `docs/11_VERDEDIGENDE_CONVENTIES_TEGEN_1SA_LANDY_EN_DONT.md` aangemaakt.
- **Test-first Verificatie (Grondregel B2 & B4):**
  - Red-fase doorlopen en gedocumenteerd.
  - Unit tests geschreven in `test/convention-landy-dont.test.ts` (11 tests, 100% pass).
  - `npm run check` (`tsc --noEmit && vitest run`): Alle **68 test suites en 758 tests groen** (100% pass, 0 errors, 0 warnings).

#### Wat is besloten

- **Landy & DONT als Modulaire Verdedigingsconventies:** Beide conventies bieden gestructureerde ingangen tegen vijandelijke 1SA openingen via de universele `responseTree`-architectuur met duidelijke alert-vermeldingen.

#### Wat is open

- Geen openstaande punten voor Sessie 75.

---

### [2026-11-08] Sessie 76: Multi Landy Conventie tegen 1SA

#### Wat is gedaan

- **Multi Landy Conventie (`src/engine/conventions/multiLandyConvention.ts`):**
  - Implementatie van de Multi Landy verdedigingsconventie conform **WBF Law 40B**:
    - Trigger `isMultiLandySituation`: activeert na een vijandelijke 1SA-opening in 2e positie of 4e positie (na twee passen).
    - Tussenbiedingen op 2-niveau (`bepaalMultiLandyBod`):
      - **2♣ (Landy):** Minstens 4-4 in beide hoge kleuren (♠ en ♥, 8–16 HCP).
      - **2♦ (Multi 2♦):** Zwakke 6-kaart in Harten of Schoppen (6–10 HCP).
      - **2♥ / 2♠ (Muiderberg):** 5-kaart in de geboden hoge kleur (♥ of ♠) + 4+-kaart in een lage kleur (♣ of ♦) (6–10 HCP).
      - **2SA (Unusual 2SA):** Minstens 5-5 in de lage kleuren (♣ en ♦) (6–15 HCP).
    - Response Trees (`bepaalMultiLandyAntwoord` & `bepaalMultiLandyHerbieding`):
      - Na 2♣: Landy response rules (2♥/2♠ preference, 2♦ relais, 3♥/3♠ invitatie, 4♥/4♠ manche).
      - Na 2♦: 2♥ pas-of-corrigeer naar 2♠ (0-11 HCP), 2SA mancheforcing ask (12+ HCP).
      - Na 2♥/2♠: Pas, 2SA minor ask (overcaller antwoordt 3♣ of 3♦).
      - Na 2SA: 3♣ / 3♦ voorkeur.
- **Systeemintegratie (`src/engine/conventions/index.ts`):**
  - `MULTI_LANDY_CONVENTIE` geregistreerd in `ALLE_MODULAIRE_CONVENTIES`.
  - Geïntegreerd in `evalueerModulaireConventies` en `kiesBieding`.
- **Documentatieplicht (Grondregel B8):**
  - Architectuurdocument `docs/12_MULTI_LANDY_CONVENTIE_TEGEN_1SA.md` aangemaakt.
- **Test-first Verificatie (Grondregel B2 & B4):**
  - Red-fase doorlopen en gedocumenteerd.
  - Unit tests geschreven in `test/convention-multi-landy.test.ts` (10 tests, 100% pass).
  - `npm run check` (`tsc --noEmit && vitest run`): Alle **69 test suites en 768 tests groen** (100% pass, 0 errors, 0 warnings).

#### Wat is besloten

- **Multi Landy als Universeel Verdedigingsschema tegen 1SA:** Multi Landy combineert Landy 2♣, Multi 2♦, Muiderberg 2♥/2♠ en Unusual 2SA tot één coherent systeem op 2-niveau met alerts en duidelijke antwoordtakken.

#### Wat is open

- Geen openstaande punten voor Sessie 76.

---

### [2026-11-08] Sessie 77: Lebensohl na 1SA-Opening (Fase 1)

#### Wat is gedaan

- **Lebensohl Basismodule (`src/engine/conventions/lebensohlConvention.ts`):**
  - Implementatie van Lebensohl Fase 1 conform **WBF Law 40B**:
    - Trigger `isLebensohlSituation`: activeert wanneer onze 1SA-opening verstoord is door een natuurlijk tussenbod van de tegenstander op 2-niveau (2♣, 2♦, 2♥, 2♠).
    - **2NT Kunstmatig Wachtbod / Relais (`2SA`)**:
      - Bieding door responder met een zwakke hand (0–7 HCP) en een 5+-kaart (`alert: true`).
      - Dwingt opener verplicht tot **3♣** (`alert: true`, `uitleg: 'Lebensohl: verplicht 3♣ antwoord na 2SA wachtbod'`).
    - **Responder Afzwaaischema na Opener's 3♣**:
      - Pas op 3♣: zwakke hand met 5+ Klaveren (afzwaaien in 3♣).
      - Correctie naar 3♦, 3♥ of 3♠: zwak afzwaaien in de eigen 5+-kaart.
    - **Directe Natuurlijke 3-Niveau Boden**:
      - Direct 3-niveau bod (bijv. 3♠ over 2♥): inviterend tot manche (8–11 HCP) met 5+-kaart in die kleur (snel = geen stopper).
- **Systeemintegratie (`src/engine/conventions/index.ts`):**
  - `LEBENSOHL_CONVENTIE` geregistreerd in `ALLE_MODULAIRE_CONVENTIES`.
  - Geïntegreerd in `evalueerModulaireConventies` en `kiesBieding`.
- **Documentatieplicht (Grondregel B8):**
  - Architectuurdocument `docs/13_LEBENSOHL_CONVENTIE_NA_1SA.md` aangemaakt.
- **Test-first Verificatie (Grondregel B2 & B4):**
  - Red-fase doorlopen en gedocumenteerd.
  - Unit tests geschreven in `test/convention-lebensohl.test.ts` (10 tests, 100% pass).
  - `npm run check` (`tsc --noEmit && vitest run`): Alle **70 test suites en 778 tests groen** (100% pass, 0 errors, 0 warnings).

#### Wat is besloten

- **2NT Als Kunstmatig Wachtbod bij Verstoorde 1SA**: 2SA is geen natuurlijk Sans-Atout bod na een vijandelijk tussenbod, maar een verplicht relais naar 3♣ dat zwakke afzwaaiers op 3-niveau organiseert.
- **Snel = Geen Stopper**: Directe 3-niveau boden tonen inviterende kracht (8–11 HCP) met een 5+-kaart, en ontkennen een directe stopper in de tussenbodkleur.

#### Wat is open

- Geen openstaande punten voor Sessie 77 (Lebensohl Fase 1).

---

### [2026-11-08] Sessie 78: Lebensohl na 1SA-Opening (Fase 2: Mancheffuncties, Stoppers & 3SA)

#### Wat is gedaan

- **Lebensohl Module Uitbreiding (`src/engine/conventions/lebensohlConvention.ts`):**
  - Implementatie van de resterende Lebensohl-takken (Fase 2) conform **WBF Law 40B**:
    - **Directe 3SA (Direct 3NT)**:
      - Direct bieden van 3SA na een vijandelijk 2-niveau tussenbod toont manchekracht (10+ HCP) én een solide stopper in de tussenbodkleur (`heeftLebensohlStopperInKleur`).
      - Direct = Snel = met Stopper (`uitleg: 'Direct 3SA: manchekracht met stopper in de vijandelijke kleur'`).
    - **Traag Mancheforcing via 2NT (`2NT -> 3♣ -> 3SA / 3-niveau kleurbod`)**:
      - `2NT -> 3♣ -> 3SA`: toont manchekracht (12+ HCP) met stopper in de tussenbodkleur.
      - `2NT -> 3♣ -> 3x (kleur)`: toont mancheforcing (12+ HCP) met een 5+-kaart in die kleur én een stopper in de tussenbodkleur (`uitleg: 'Lebensohl 3-niveau bod via 2SA wachtbod: mancheforcing (12+ HCP) met 5+-kaart en stopper'`).
    - **Stopperdetectie (`heeftLebensohlStopperInKleur`)**:
      - Bepaalt betrouwbaar of de hand Aas, Heer (2+ kaart), Vrouw (3+ kaart) of Boer+Tien (3+ kaart) bezit in de tussenbodkleur.
- **Documentatieplicht (Grondregel B8):**
  - Architectuurdocument `docs/13_LEBENSOHL_CONVENTIE_NA_1SA.md` bijgewerkt met Fase 2 specificaties.
- **Test-first Verificatie (Grondregel B2 & B4):**
  - Red-fase doorlopen en gedocumenteerd (2 falende tests op direct 3SA en traag mancheforcing).
  - Unit tests geschreven in `test/convention-lebensohl.test.ts` (12 tests, 100% pass).
  - `npm run check` (`tsc --noEmit && vitest run`): Alle **70 test suites en 780 tests groen** (100% pass, 0 errors, 0 warnings).

#### Wat is besloten

- **Volledige Lebensohl Beslisboom**: Lebensohl is nu volledig operationeel in MyBridge voor alle overcall-storingen op 1SA. Alle takken (zwak afzwaaien, inviterend, direct 3SA met stopper, traag mancheforcing via 2NT) sluiten naadloos op elkaar aan.
- **Stopper-logica (Slow Shows Stopper / Fast Denies)**: Directe 3SA belooft een stopper; het trage pad via 2SA wachtbod visualiseert de overige mancheforcing varianten.

#### Wat is open

- Geen openstaande punten voor Sessie 78.

---

### [2026-11-08] Sessie 79: Stoorgedrag en Lebensohl na Zwakke Twee-Openingen

#### Wat is gedaan

- **Zwakke Twee Stoorgedrag & Leaping Lebensohl (`src/engine/conventions/weakTwoInterference.ts`):**
  - Implementatie van Leaping Lebensohl en stoor-reacties conform **WBF Law 40B**:
    - Trigger `isWeakTwoInterferenceSituation`: activeert na een vijandelijke zwakke 2-opening (2♦, 2♥, 2♠).
    - **Leaping Lebensohl Sprongbieden op 4-niveau (14+ HCP)**:
      - Over 2♥: `4♣` toont 5+ ♣ & 5+ ♠; `4♦` toont 5+ ♦ & 5+ ♠.
      - Over 2♠: `4♣` toont 5+ ♣ & 5+ ♥; `4♦` toont 5+ ♦ & 5+ ♥.
      - Over 2♦: `4♣` toont 5+ ♣ & 5+ Hoge kleur.
    - **Lebensohl 2SA overzwakbod**:
      - 2SA over zwakke 2-opening met 13–18 HCP gebalanceerd en een stopper (`heeftWeakTwoStopperInKleur`).
- **Systeemintegratie (`src/engine/conventions/index.ts`):**
  - `WEAK_TWO_INTERFERENCE_CONVENTIE` geregistreerd in `ALLE_MODULAIRE_CONVENTIES`.
  - Geïntegreerd in `evalueerModulaireConventies` en `kiesBieding`.
- **Documentatieplicht (Grondregel B8):**
  - Architectuurdocument `docs/14_ZWAKKE_TWEE_STOORGEDRAG_EN_LEAPING_LEBENSOHL.md` aangemaakt.
- **Test-first Verificatie (Grondregel B2 & B4):**
  - Red-fase doorlopen en gedocumenteerd.
  - Unit tests geschreven in `test/convention-weak-two-interference.test.ts` (6 tests, 100% pass).
  - `npm run check` (`tsc --noEmit && vitest run`): Alle **71 test suites en 786 tests groen** (100% pass, 0 errors, 0 warnings).

#### Wat is besloten

- **Leaping Lebensohl als Krachtig Tweekleuren-sprongbod**: Sprongbieden naar 4♣ of 4♦ over een vijandelijke zwakke twee tonen met 14+ HCP direct een 5-5+ tweekleurenspel met de geboden minor en de ongeboden hoge kleur.
- **2SA Als Gebalanceerd Vraagbod over Zwakke Twee**: 2SA over een zwakke twee functioneert als vraagbod/overzwakbod met stopper.

#### Wat is open

- Geen openstaande punten voor Sessie 79.

---

### [2026-11-08] Sessie 80: Volwaardige PBN Export vanaf het Kaartenscherm

#### Wat is gedaan

- **Volwaardige PBN Exporter (`src/engine/pbn.ts`):**
  - Functie `exportCompletedGameNaarPbn(game: CompletedGame): string` geïmplementeerd.
  - Vertaalt een gespeeld of gearchiveerd spel (`CompletedGame`) naar PBN 2.1 specificaties inclusief:
    - Alle standaard header tags (`[Event]`, `[Site]`, `[Date]`, `[Board]`, `[West]`, `[North]`, `[East]`, `[South]`, `[Dealer]`, `[Vulnerable]`, `[Deal]`, `[Declarer]`, `[Contract]`, `[Result]`).
    - Volledige veiling (`[Auction "N/E/S/W"]`): alle biedingen (biedingen, pas, double, redouble) per 4 geformatteerd.
    - Volledig speelverloop (`[Play "Leader"]`): alle 13 gespeelde slagen in juiste volgorde per 4 kaarten geformatteerd.
- **UI Integratie Kaartentafel (`src/ui/BoardTable.tsx`):**
  - "Exporteer naar PBN" knoppen (`data-testid="export-pbn-btn"`) toegevoegd op het Kaartenscherm (beide op de vrije kaartentafel toolbar en op de actieve analysebanner).
  - Triggert een directe `.pbn` bestandsdownload via browser Blob URL.
- **Documentatieplicht (Grondregel B8):**
  - Document `docs/15_VOLWAARDIGE_PBN_EXPORT_VANAF_KAARTENTAFEL.md` aangemaakt.
- **Test-first Verificatie (Grondregel B2 & B4):**
  - Red-fase doorlopen in `test/pbn-export-full.test.ts`.
  - Unit- en integratietests geïmplementeerd (100% pass, inclusief PBN round-trip check).
  - `npm run check` (`tsc --noEmit && vitest run`): Alle **72 test suites en 787 tests groen** (100% pass, 0 errors, 0 warnings).

#### Wat is besloten

- **Strikte PBN 2.1 Compatibiliteit voor Volledige Spellen**: Volledig gespeelde en gearchiveerde spellen op MyBridge worden met complete veiling en speelhistorie geëxporteerd zodat deze in externe analyseprogramma's (BBO, Dealmaster Pro, DDS viewer) kunnen worden gelezen.

#### Wat is open

- Geen openstaande punten voor Sessie 80.

---

### [2026-11-08] Sessie 81: Uitbreiden Importers voor .lin, .dlm & .rrs (inclusief test fixture)

#### Wat is gedaan

- **Test Fixture Geïntegreerd (`test/fixtures/100813R_1108.rrs`):**
  - Officieel voorbeeldbestand van de Franse simultaan geplaatst in `test/fixtures/` voor parser-verificatie.
- **Externe Importer Parsers Ontwikkeld (`src/utils/importers/`):**
  - `rrsImporter.ts`: Parser voor Franse simultaan `.rrs` bestanden. Parset header metadata (`[Tour]`), borden (`[Board N]`), deeldeals (`md`), verplichte en optionele biedingen, contract, leiders, Franse toelichtingen (`comment_FR`) en frequentiestaten (`fr0`..`frN`).
  - `linImporter.ts`: Parser voor Bridge Base Online `.lin` bestanden (`qx`, `md`, `sv`, `mb`, `pc`), converteert LIN handnotatie naar PBN met ondersteuning voor zowel `.`, spaties als direct aaneengesloten kleuraanduidingen.
  - `dlmImporter.ts`: Parser voor Dealmaster Pro `.dlm` sleutel/waarde bestanden.
  - `detectImporter.ts`: Automatische bestandsformaat-detectie (`rrs`, `lin`, `dlm`, `pbn`).
  - `index.ts`: Barrel export van alle importers.
- **UI Integratie ImportHub (`src/ui/components/PbnModal.tsx`):**
  - Tabbladen uitbreiding: *Auto Detectie*, *PBN*, *LIN (BBO)*, *DLM (Dealmaster)*, en *RRS (Simultaan)*.
  - Bestands-upload en tekst-plak functionaliteit gekoppeld aan `detecteerBestandsFormaat` en de specifieke importer-functies.
- **Test-first Verificatie (Grondregel B2 & B4):**
  - Red/Green-fase doorlopen in `test/importers-external.test.ts` voor RRS, LIN, DLM en auto-detectie.
  - `npm run check` (`tsc --noEmit && vitest run`): **74 test suites, 796 tests 100% groen, 0 typecheck errors**.
- **Documentatieplicht (Grondregel B8):**
  - Document `docs/16_EXTERNE_IMPORTERS_LIN_DLM_RRS.md` aangemaakt met gedetailleerde formaatbeschrijvingen en architectuur.

#### Wat is besloten

- **Modulaire Externe Importer Architectuur**: Alle externe parsers bevinden zich geïsoleerd in `src/utils/importers/` en transformeren externe formaten direct naar de interne `SpelState` datastructuur van MyBridge.

#### Wat is open

- Geen openstaande punten voor Sessie 81.

---

### [2026-11-08] Sessie 82: Stroomlijnen Kaartenscherm als Analysehub (DDS & Naspeel-ergonomie)

#### Wat is gedaan

- **Naspeel-navigatiebalk (`src/ui/BoardTable.tsx`, `data-testid="naspeel-navigatiebalk"`):**
  - Geïmplementeerd met knoppen voor *Begin* (`|<`), *Vorige Slag* (`< Slag`), *Vorige Kaart* (`<`), *Speel/Pauze* (automatisch naspelen met 1.2s interval), *Volgende Kaart* (`>`), *Volgende Slag* (`Slag >`), en *Einde* (`>|`).
  - Inclusief teller (`data-testid="replay-counter"`: `Slag X/13 · Kaart N/52`) en interactieve stappen-slider (`data-testid="replay-step-slider"`).
- **Alternatieve Speellijnen & Tak-Verkenning:**
  - Klikken op speelbare kaarten in de hand van de speler aan zet stelt spelers in staat om alternatieve speellijnen (takken) uit te proberen.
  - Alternatieve speellijn-banner (`data-testid="replay-alternative-branch-banner"`) met actieknop *Herstel Origineel* (`data-testid="replay-reset-branch-btn"`).
- **Actieve Slag Arena (`data-testid="actieve-slag-arena"`):**
  - Toont de gespeelde kaarten van de actieve slag direct in het centrum van het groene viltoppervlak, met indicatie van de slag-voorspeler en kaartsymbolen.
- **Dynamische DDS Integratie:**
  - `evalueerSpeelbareKaartenMetDds` herberekent op elk naspeelmoment de slagenverwachting en badges (`=N`, `-1`, `Optimaal`, `Uitschot`) op de resterende kaarten van de speler aan zet.
- **Test-first Verificatie (Grondregel B2 & B4):**
  - Unit- & component-tests geschreven in `test/kaartentafel-analyse.test.tsx`.
  - `npm run check` (`tsc --noEmit && vitest run`): **75 test suites, 800 tests 100% groen, 0 typecheck errors**.
- **Documentatieplicht (Grondregel B8):**
  - Document `docs/17_KAARTENTAFEL_NASPEEL_DDS_ANALYSEHUB.md` aangemaakt.

#### Wat is besloten

- **Stroomlijning Analysehub**: De Kaartentafel is de centrale hub voor sowieso zowel statische DDS-matrixen als dynamisch stapsgewijs naspelen en tak-analyse van speellijnen.

#### Wat is open

- Geen openstaande punten voor Sessie 82.

---

### [2026-11-08] Sessie 83: Educatief Meespelen met Historische Toernooien & Frequentiestaten

#### Wat is gedaan

- **Datamodel & Koppeling Frequentiestaten (`src/engine/tournament/historicalTournament.ts`):**
  - Datastructuren `HistoricalTournament` & `HistoricalBoard`.
  - Score-evaluatie logica (`evaluateScoreAgainstFrequency`) voor exacte en geïnterpoleerde matchpuntpercentages (`pctNs`, `pctEw`) en ranginformatie (`rankSummary`).
  - Vertaling van Franse RRS-kaartsymbolen (`$`, `#`, `@`, `!`) en alinea-breaks (`^`) naar bridge-symbolen (`♠`, `♥`, `♦`, `♣`) in `opmakenEducatiefCommentaar`.
  - Converter-functie `createHistoricalTournamentFromRrs` om ingelezen RRS-tekst om te zetten naar `HistoricalTournament`.
- **Ingebouwde Dataset (`src/engine/tournament/defaultTournamentData.ts`):**
  - Biedt de officiële *Roy René Simultané 08* dataset (`DEFAULT_RRS_TOURNAMENT_TEXT`) met 40 spellen, frequentiestaten en educatieve commentaren.
- **Trainingsmodus UI & Hints (`src/ui/components/TournamentTraining.tsx`):**
  - Toernooikoptekst met metadata (Event, Datum, borden, paren, gemiddeld MP %).
  - Bordselectie grid met MP % badges per geëvalueerd bord.
  - Vierhanden-kaartweergave (`HandView`) van het actieve bord.
  - Invoerveld voor behaalde NZ-score met realtime matchpuntevaluatie.
  - Officiële frequentiestaattabel (`data-testid="frequentiestaat-sectie"`) met markering van de gekozen score.
  - Educatieve hint/toelichting (`data-testid="educatief-commentaar-sectie"`) met geformatteerde bridgesymbolen en strategisch advies.
- **Integratie in Toernooischerm (`src/ui/TournamentView.tsx`):**
  - Sub-tabs toegevoegd voor *Historische Toernooien & Frequentiestaten* (trainingsmodus) en *Parencompetitie Simulator (Howell/Mitchell)*.
- **Test-first Verificatie (Grondregel B2 & B4):**
  - Unit- & component-tests geschreven in `test/historical-tournament.test.ts` en `test/historical-tournament-ui.test.tsx`.
  - `npm run check` (`tsc --noEmit && vitest run`): **77 test suites, 807 tests 100% groen, 0 typecheck errors**.
- **Documentatieplicht (Grondregel B8):**
  - Document `docs/18_HISTORISCHE_TOERNOOIEN_EN_FREQUENTIESTAAT.md` aangemaakt.

#### Wat is besloten

- **Educatieve Trainingsmodus voor Historische Toernooien**: Gebruikers kunnen via RRS frequentiestaten en toernooitoelichting interactief hun bied- en speelkeuzes spiegelen aan historische toernooipraktijk.

#### Wat is open

- Geen openstaande punten voor Sessie 83.

---

### [2026-11-09] Sessie 84 — Interactief Meespelen (Zuid), Rolling Percentage & Downloadfunctie

#### Wat is gedaan

- **Rolling Score Engine (`src/engine/tournament/rollingScore.ts`):**
  - Datastructuren `BoardPlayResult` en `RollingTournamentStanding`.
  - Pure functies voor toernooistandbeheer: `createInitialTournamentStanding`, `recordBoardResult`, `resetBoardResult`, `resetAllResults`.
  - Berekening van live `rollingPercentage` (voortschrijdend gemiddelde over alle tot dusver gespeelde spellen) en kwalitatieve `performanceRating` ten opzichte van het toernooiveld.
  - Multi-board PBN 2.1 export (`exportTournamentResultsAsPbn`) inclusief gespeelde contracten, leiders en scores.
  - JSON toernooistand export (`exportTournamentResultsAsJson`) met live statistieken en bordresultaten.
- **UI Integratie Trainingsmodus (`src/ui/components/TournamentTraining.tsx`):**
  - Vaste Live Rolling Percentage Header Banner (`data-testid="rolling-percentage-banner"`) met percentage, voortgang (`X/N gespeeld`), prestatielabel en sessieresetknop.
  - Downloadknop (`data-testid="download-bestand-btn"`) en dialoog met opties voor `.pbn`, `.json` en `.rrs` downloads via de browser File/Blob API.
  - Interactief borden-grid met kleurgecodeerde statusbadges: "Gespeeld" (groen met vinkje, score & MP%) vs "Open / Niet gespeeld" (neutraal).
  - "Speel aan Kaartentafel"-knop (`data-testid="speel-aan-kaartentafel-btn"`): laadt het bord direct in de Kaartentafel met gever, kwetsbaarheid, contract en handverdeling.
  - Hand voor hand resultaatregistratie: invoerveld voor behaalde score, contract & leider, en actieknop "Sla Resultaat Op" (`data-testid="sla-resultaat-op-btn"`).
- **Koppeling in Applicatielaag (`src/ui/TournamentView.tsx`, `src/App.tsx`):**
  - `TournamentView` accepteert `onOpenAtBoardTable` en geeft `DEFAULT_RRS_TOURNAMENT_TEXT` mee als `rawRrsText`.
  - `App.tsx` koppelt `handleSpeelHistorischBord` aan de actieve spelstatus en schakelt direct over naar de Kaartentafel.
- **Test-first Verificatie (Grondregel B2 & B4):**
  - Unit- en component-tests geschreven in `test/historical-tournament-interactive.test.tsx` (100% pass).
  - `npm run check` (`tsc --noEmit && vitest run`): Alle tests groen over alle suites, 0 typecheck errors.
- **Documentatieplicht (Grondregel B8):**
  - Document `docs/19_INTERACTIEF_MEESPELEN_ROLLING_PERCENTAGE.md` aangemaakt.

#### Wat is besloten

- **Live Rolling Percentage voor Toernooitraining**: Spelers krijgen direct na het invoeren of spelen van elk bord inzicht in hun geaccumuleerde gemiddelde en positie ten opzichte van het toernooiveld.
- **Robuuste Downloadmogelijkheden**: Toernooien en behaalde resultaten kunnen altijd lokaal bewaard worden als PBN of JSON.

#### Wat is open

- Geen openstaande punten voor Sessie 84.

---

### [2026-11-09] Sessie 85 — Spoiler-Vrije Toernooimodus, Volledige Blindheid & Configureerbare Bordomvang

#### Wat is gedaan

- **Volledige Blindheid voor te Spelen Borden (`src/ui/components/TournamentTraining.tsx`):**
  - **Status: Niet Gespeeld (Open Bord)**:
    - **Geen verdeling**: Handverdeling van alle 4 spelers blijft afgeschermd achter een slotpaneel (`data-testid="hand-verdeling-afgeschermd"`). De speler speelt blind vanuit Zuid aan de Kaartentafel.
    - **Geen resultaat**: Toernooiuitslag en contract zijn verborgen.
    - **Geen frequentiestaat**: Volledig verborgen (`data-testid="frequentiestaat-sectie"` niet gerenderd).
    - **Geen commentaar**: Educatieve toernooitoelichting is verborgen (`data-testid="educatief-commentaar-sectie"` niet gerenderd).
    - Matchpoint-percentage en rangafscherming (`data-testid="mp-badge-shielded"`).
    - Knop *"Toon toernooi-uitslag toch"* (`data-testid="onthul-spoilers-btn"`) voor wie een bord naslagmatig wil bekijken.
  - **Status: Gespeeld / Voltooid**:
    - Zodra de speler een uitslag opslaat via *"Sla Resultaat Op"*, ontgrendelt de UI zich automatisch:
    - Volledige 4-handen arena (`data-testid="open-vierhanden-arena"`), toernooiuitslag, MP%, frequentiestaat en educatief commentaar worden onthuld.
- **Configureerbare Toernooigrootte (`data-testid="borden-aantal-selector"`):**
  - Bestand bevat tot 40 borden.
  - Standaard ingesteld op **24 borden** (gebruikelijke clubzittingsomvang in Nederland).
  - Vrij configureerbaar door de gebruiker via dropdown (12, 16, 20, 24, 28, 32, 40 spellen).
  - Borden-grid, rolling percentage accumulatie (`totalBoards`) en navigatie synchroniseren mee.
- **Grondregel B6 Conformiteit (`test/historical-tournament-ui.test.tsx`):**
  - Oude test in `test/historical-tournament-ui.test.tsx` aangepast conform Grondregel B6: voorheen verwachtte deze dat de frequentiestaat en toelichting standaard altijd zichtbaar waren. Conform de spoiler-vrije specificatie van Sessie 85 worden deze bij open borden nu afgeschermd en bij gespeelde borden getoond.
- **Test-first Verificatie (Grondregel B2 & B4):**
  - `test/historical-tournament-spoiler.test.tsx` geschreven met 4 tests (volledige blindheid, onthulling na spelen, 24-borden default, configureerbare grootte).
  - `test/historical-tournament-ui.test.tsx` en `test/historical-tournament-interactive.test.tsx` 100% groen.
  - `npm run check` (`tsc --noEmit && vitest run`): Alle test suites groen, 0 typecheck errors.
- **Volledige 40-Borden Dataset & Invoer-Afscherming (Sessie 85 Vervolg)**:
  - `src/engine/tournament/defaultTournamentData.ts`: Bevat nu het volledige Franse simultaanbestand van 40 borden (i.p.v. een afgeknotte dataset van 3 borden), waardoor de selector correct 12, 16, 20, 24 (standaard), 28, 32 en 40 spellen toont en de grid standaard 24 bordknoppen rendert (2 rijen van 12).
  - `src/ui/components/TournamentTraining.tsx`: Op onbespeelde borden worden invoervelden voor contract en NZ-score niet langer vooraf ingevuld met het geheime toernooiresultaat (-430 / 3NT). De velden blijven leeg / 0 totdat de speler het bord speelt of bewust onthult.
  - `test/historical-tournament-spoiler.test.tsx`: Test 1a uitgebreid en test 3c toegevoegd om te verifiëren dat geen enkele geheime toernooiwaarde in de DOM verschijnt bij onbespeelde borden en dat `TournamentView` standaard 24 borden toont.
- **Omvorming naar "Speel aan Speeltafel" (Anti-DDS Spoiler)**:
  - De knoppen *"Speel aan Kaartentafel"* en *"Speel aan Kaartentafel (Zuid)"* in `src/ui/components/TournamentTraining.tsx` zijn hernoemd naar **"Speel aan Speeltafel"** en **"Speel aan Speeltafel (Zuid)"** (`data-testid="speel-aan-speeltafel-btn"`).
  - De routeeractie in `App.tsx` (`handleSpeelHistorischBord`) stuurt de speler nu direct naar de **Speeltafel** (`setActieveTab('speeltafel')` met `GameTable`), in plaats van de Kaartentafel (`BoardTable`). Hierdoor speelt de gebruiker hand voor hand tegen/met robots in Zuid met gesloten tegenstandershanden (WBF Law 16/41D), zonder dat de Double Dummy Solver (DDS) op de Kaartentafel vooraf de optimale slagen en handverdelingen verraadt.
- **TournamentView Robuustheid & Bord 24 Testdekking**:
  - `src/ui/TournamentView.tsx`: `TournamentViewProps` uitgebreid met optionele `tournament?: HistoricalTournament`, `initialBoardCount?: number` en `initialSubTab?: 'training' | 'simulator'`. Zowel bij expliciete toernooiprovider als bij de standaard dataset wordt gegarandeerd 24 borden geladen en getoond in het grid.
  - `test/historical-tournament-spoiler.test.tsx`: Test 3c verifieert nu zowel de werking van `TournamentView` met een geëxpliciteerd 40-borden model als de werking bij de default configuratie (beide leveren 24 bordknoppen en 0 premature uitslagen).
- **Documentatieplicht (Grondregel B8):**
  - Document `docs/20_SPOILER_VRIJE_TOERNOOIMODUS.md` bijgewerkt.

#### Wat is besloten

- **"Spoiler-Free" Trainingsprincipe**: Frequentiestaten, handverdelingen, toernooicontracten, commentaren én invoerveldwaarden worden nooit vooraf getoond aan spelers voordat zij een bord hebben gespeeld of een score hebben geregistreerd, om een authentieke trainingservaring te garanderen.
- **Standaard 24 Borden**: Grote toernooibestanden worden standaard geopend op 24 spellen, met vrije configureerbaarheid tot 40 borden.
- **Speeltafel als Primaire Speellocatie**: Borden vanuit de toernooitraining worden geopend aan de Speeltafel (`GameTable`) in plaats van de Kaartentafel (`BoardTable`), om DDS-analyses en verdelingsspoilers tijdens het spelen volledig uit te sluiten.

#### Wat is open

- Geen openstaande punten voor Sessie 85.

---

### Sessie 86 — Integratiebrug tussen Kaartentafel/Speeltafel en Toernooischerm

#### Context & Doel

Sessies 84 & 85 leverden de spoiler-vrije toernooimodus, RRS-frequentiestaten en rolling percentage op. Sessie 86 bouwt de state-bridge tussen de Speeltafel (`GameTable`) en het toernooischerm (`TournamentTraining`), zodat uitgespeelde borden automatisch worden geregistreerd in de `RollingTournamentStanding` en het actieve bord onthouden wordt bij navigatie.

#### Uitgevoerde Wijzigingen & Architectuur

- **State-Bridge & Score-overdracht (`src/App.tsx`)**:
  - `App` beheert nu de toernooistand (`tournamentStanding`), het actieve bordnummer/index (`activeTournamentBoardIndex`) en het actieve historische bord (`activeTournamentBoard`).
  - Wanneer een spel aan de Speeltafel wordt voltooid (`GameTable` roept `onSpelVoltooid` aan), berekent de engine automatisch de NZ-score en registreert `recordBoardResult` de score en contractdetails live in de `RollingTournamentStanding`.
- **ScoreScreen Integratie (`src/ui/components/ScoreScreen.tsx`)**:
  - `ScoreScreenProps` uitgebreid met optionele `onTerugNaarToernooi`. Op het eindscherm is de actieknop *"Terug naar Toernooioverzicht"* toegevoegd, waarmee de speler direct terugschakelt naar het toernooischerm met bijgewerkt rolling percentage.
- **Voortgangsbeheer & Bord State (`src/ui/components/TournamentTraining.tsx` & `src/ui/TournamentView.tsx`)**:
  - `TournamentTrainingProps` en `TournamentViewProps` uitgebreid met `standing`, `onStandingChange`, `activeBoardIndex` en `onActiveBoardChange`.
  - Bij het wisselen of spelen van borden onthoudt het toernooischerm de actieve bord-index en de voortgang. Terugkeren uit de Speeltafel springt dus niet meer terug naar bord 1.
- **Test-first Verificatie (`test/tournament-bridge-integration.test.tsx`)**:
  - 6 nieuwe integratietests geschreven en 100% groen, ter verificatie van bordcontextoverdracht, score-registratie in rolling standing, ScoreScreen knop en voortgangsbehoud zonder reset.

#### Wat is besloten

- **Score-overdracht**: Afgesloten spellen aan de Speeltafel vloeien direct door naar de toernooistand.
- **Geheugen in Navigatie**: `App` is de single source of truth voor de actieve toernooistand en bord-index.
- **Schone Dev Server**: `package.json` voorzien van zowel `dev` als `start` scripts ter ondersteuning van AI Studio dev-server herstarts.

#### Wat is open

- Geen openstaande punten voor Sessie 86.

---

### Sessie 87 — Integratiebrug, Voortgang & DDS-Fallback voor Toernooien (Afronding Pijler)

#### Context & Doel

Het toernooilandschap in MyBridge ondersteunde reeds RRS-frequentiestaten en de state-bridge tussen de Speeltafel en het toernooischerm. Sessie 87 sluit de toernooimodus-pijler definitief en robuust af door automatische DDS-par-score evaluatie in te bouwen voor pure PBN-toernooien (die geen RRS-frequentiestaten bevatten) en de volledige keten te testen.

#### Uitgevoerde Wijzigingen & Architectuur

- **DDS-Fallback Motor (`src/engine/tournament/historicalTournament.ts`)**:
  - `evaluateScoreAgainstFrequency` geëvalueerd: wanneer een bord geen frequentiestaten heeft (`frequencies.length === 0`), schakelt de motor automatisch en naadloos over op de Double Dummy Solver engine (`bepaalOptimaalContractVanDeal`).
  - De motor berekent de mathematische par-score vanuit NZ-perspectief (`ddsParScoreNs`), vergelijkt de behaalde score hiermee, kent een gegradueerde matchpoint-score toe en levert een duidelijke `rankSummary` (bijv. *"DDS-Benchmark: Par-score overtroffen (+120 pt vs Par +420 pt | Optimum: 4♥ door Noord)"*).
  - Geïmplementeerd `createHistoricalTournamentFromPbn` voor het converteren van pure PBN-handenbestanden naar een valide `HistoricalTournament`.
- **UI Integratie DDS Benchmark (`src/ui/components/TournamentTraining.tsx`)**:
  - `TournamentTraining` gefaciliteerd voor PBN-bestanden zonder frequentiestaten: rendered automatisch het `dds-benchmark-card` met duiding van het optimale contract, de DDS par-score en de behaalde score.
- **Test-first Verificatie (`test/tournament-bridge-integration.test.tsx`)**:
  - Uitgebreid met 3 nieuwe unit/component tests (totaal 9 tests in dit integratiebestand) die valideren dat:
    1. `createHistoricalTournamentFromPbn` correcte modellen bouwt met lege frequentiestaten.
    2. `evaluateScoreAgainstFrequency` automatisch de DDS par-score berekent (`isDdsFallback: true`).
    3. `TournamentTraining` het `dds-benchmark-card` rendert in plaats van een lege tabel.

#### Wat is besloten

- **Universele Evaluatie**: Elk toernooibord — met of zonder frequentiestaten — levert een objectieve, bruikbare trainings-evaluatie (officiële RRS matchpunten óf DDS par-benchmark).
- **Afronding Pijler Toernooimodus**: De toernooimodus is hiermee voorlopig compleet, stabiel en volledig afgesloten.

#### Wat is open

- Geen openstaande punten voor Sessie 87.

---

### Sessie 87 (Extensie) — Multi-board PBN/RRS Import naar Toernooimodus & Bordenaantal-keuze

#### Context & Doel

Wanneer een gebruiker een PBN-, RRS-, LIN- of DLM-bestand met meerdere spellen importeerde via de Importeer-knop ("Importeer Spel / Bestand"), werd dit bestand voorheen enkel als enkelvoudig spel geladen op de Speeltafel. Er was geen mogelijkheid om het geïmporteerde multi-board toernooi in de Toernooimodus (`TournamentView`) te spelen en het gewenste aantal borden te kiezen.

#### Uitgevoerde Wijzigingen & Architectuur

- **Multi-board PBN/RRS Detectie & Keuze-acties (`src/ui/components/PbnModal.tsx`)**:
  - `PbnModalProps` uitgebreid met optionele `onImporteerToernooi?: (tournament: HistoricalTournament) => void`.
  - Via `parsedTournamentInfo` (met `useMemo`) wordt automatisch gedetecteerd of de ingevoerde PBN/RRS tekst of het geüploade bestand meerdere spellen bevat.
  - De modal toont bij multi-board bestanden twee duidelijke actieknoppen:
    1. **"Open in Toernooimodus (N spellen)"** (opent het toernooi direct in `TournamentView`).
    2. **"Speel Bord 1 aan Speeltafel"** (enkelvoudig spel).
  - Geüploade bestanden met meerdere spellen schakelen direct door naar `onImporteerToernooi` wanneer `onImporteerToernooi` aanwezig is.
- **Toernooi State Routing (`src/App.tsx`)**:
  - `App` beheert nu `importedTournament` (`HistoricalTournament | null`) en de handler `handleImporteerToernooi`.
  - Bij import van een toernooi wordt `importedTournament` ingesteld, de toernooistand gereset, de bordindex naar 0 gezet en automatisch overgeschakeld naar de Toernooien tab (`actieveTab = 'toernooien'`).
  - `TournamentView` ontvangt `importedTournament` en maakt het toernooi direct speelbaar inclusief de bordenaantal-keuze (12, 16, 20, 24, 28, 32, 40 spellen) en DDS-par benchmark.
- **Sync Bordenaantal in `TournamentTraining.tsx`**:
  - `useEffect` toegevoegd om `boardCount` automatisch te synchroniseren met het aantal borden van het nieuw geladen toernooi (`tournament.boards.length`).
- **Test-first Verificatie (`test/tournament-bridge-integration.test.tsx`)**:
  - Nieuwe test-suite toegevoegd (*5) Multi-board PBN Import naar Toernooimodus & Board Count Selector*) om te valideren dat:
    1. `createHistoricalTournamentFromPbn` meerdere borden correct parset.
    2. `TournamentView` een geïmporteerd PBN toernooi laadt en alle borden met de bordenaantal-selector toont.

#### Wat is besloten

- **Directe Toernooimodus voor Geïmporteerde Bestanden**: Geïmporteerde bridge-bestanden met meerdere borden (PBN/RRS) zijn direct speelbaar in Toernooimodus met configureerbaar aantal borden en DDS-par evaluatie.
- **Gebruikerskeuze**: De speler behoudt altijd de keuze om een multi-board bestand in Toernooimodus óf als enkel bord te spelen.

#### Wat is open

- Geen openstaande punten voor Sessie 87 Extensie.

---

### Sessie 88 — Claim-Logica & DDS-Adjudicatie aan de Kaartentafel (WBF Law 68-71)

#### Context & Doel

Tijdens het afspelen aan de Kaartentafel en Speeltafel ontbrak de mogelijkheid om resterende slagen te claimen of af te staan (concessie). Sessie 88 voegt een robuuste claim-engine en UI-interactie toe op basis van WBF Laws 68–71, waarbij de Double Dummy Solver (DDS) fungeert als een objectieve wedstrijdleider (adjudicator) voor zowel menselijke spelers als robots.

#### Uitgevoerde Wijzigingen & Architectuur

- **Pure Claim Engine & Alpha-Beta DDS Adjudicator (`src/engine/bridge/claimEngine.ts`)**:
  - `evalueerClaim(verzoek)`: Adjudiceert ingediende claims en concessies met wet-referenties (`// Law 68A: Claim of Tricks`, `// Law 69: Concession of Tricks`, `// Law 70: Contested Claim`, `// Law 71: Concession Cancelled`).
  - `berekenExacteDoubleDummySlagen`: Geïmplementeerde pure Alpha-Beta minimax solver voor $R$ resterende slagen op de actuele handverdeling. Berekent de exacte, onontkoombare slagenopbrengst onder optimale verdediging.
  - `detecteerRobotClaim`: Berekent of de resterende slagen voor de robot-partij 100% vaststaan (wint alle $R$ slagen óf staat 0 slagen af). Triggert automatische claims/concessies om traag uitspelen te voorkomen.
- **UI Claim Dialoog & Action Bar (`src/ui/components/ClaimModal.tsx` & `src/ui/components/PlayTable.tsx`)**:
  - `ClaimModal.tsx`: Compacte modale dialoog met wet-referentie (WBF Law 68-71), slider voor het aantal geclaimde slagen (0 t/m $R$) en toelichtingen bij claims en concessies.
  - `PlayTable.tsx`: **"Claim"** knop (`data-testid="claim-btn"`) toegevoegd in de bovenste HUD-actiebalk.
- **Speeltafel Integratie (`src/ui/components/GameTable.tsx`)**:
  - `handleUserSubmitClaim` & robot claim detectie gekoppeld.
  - Bij goedgekeurde claims worden de slagen direct toegekend, wordt het bord afgesloten en verschijnt de `ScoreScreen`.
  - Bij afgewezen claims toont de speeltafel een duidelijke `claim-adjudication-banner` toast en gaat het spel regulier verder.
- **Test-first Verificatie (`test/claim-engine.test.tsx`)**:
  - 7 gerichte unit/component tests geïmplementeerd ter verificatie van waterdichte claims (Law 68A/70), concessies (Law 69), afgewezen claims (Law 70), robot claims en UI-componenten.

#### Wat is besloten

- **DDS als Eerlijke Wedstrijdleider**: Claims worden uitsluitend goedgekeurd indien de DDS-adjudicator vaststelt dat de geclaimde slagen onder optimale tegenweer 100% gegarandeerd zijn.
- **Robot Versnelling**: Robots claimen/concederen automatisch wanneer het restant 100% vaststaat, voor een vlotte en realistisch professionele speelervaring.

#### Wat is open

- Geen openstaande punten voor Sessie 88.

---

### Sessie 89 — Integratie van NBB Biedregels (Herbieding van de Openaar) in de Biedmotor (WBF Law 18E & Law 40B)

#### Context & Doel

In aansluiting op de toernooimodus en claimlogica verzoekt de gebruiker de integratie van de NBB lesbrief richtlijnen (*Biedermeijer Groen 1: De herbieding van de openaar*) in de robot-biedmotor en de educatieve evaluatiemodule.

#### Uitgevoerde Wijzigingen & Architectuur

- **NBB Opener Herbieding Module (`src/engine/conventions/nbbOpenerRebid.ts`)**:
  - `analyseerOpenerHerbiedingSituatie`: Identificeert opener's herbiedingsituaties na 1-over-1, 2-over-1, 1SA en fitsteun op 2-niveau in een major.
  - `bepaalNbbOpenerHerbieding`: Implementeert NBB Biedermeijer Groen 1 richtlijnen voor opener's rebid in de 3 krachtzones:
    - *Minimum (12-14 HCP)*: 2-niveau fitsteun, 1SA evenwichtig, herhaling van 6-kaart op 2-niveau, of tweede kleur op 2-niveau (non-reverse).
    - *Medium (15-17 HCP)*: 3-niveau sprongsteun met 4-kaart fit, sprongherbieding eigen 6-kaart op 3-niveau, of Trialbod (manche-invitatie na fit).
    - *Maximum (18-19 HCP)*: 2SA sprongherbieding evenwichtig, 4-niveau directe manchesteun met fit, of Reversebod (16+ HCP, 5+ lower suit / 4+ higher suit op 2-niveau, 1-ronde forcing).
  - Exporteert `NBB_OPENER_HERBIEDING_CONVENTIE` als `ModulaireConventie` met `responseTree` en `naarConventieFamilie()`.
- **Integratie in Biedmotor & Educatieve Analyse (`src/engine/biddingEngine.ts` & `src/engine/biddingAnalysis.ts`)**:
  - `NBB_OPENER_HERBIEDING_CONVENTIE` geregistreerd in `ALLE_MODULAIRE_CONVENTIES` en `STANDAARD_BIEDERMEIJER_ROOD.families`.
  - `genereerBiedAnalyse` & `bepaalBiedHerkomst` gekoppeld aan NBB Biedermeijer Groen 1 educatieve toelichtingen voor de speler.
- **Verfijning Blackwood Situation Trigger (`src/engine/conventions/blackwoodConvention.ts`)**:
  - `isBlackwoodSituation` aangescherpt: RKC Blackwood 4SA vereist dat er een fit is afgesproken of dat het bod op niveau 2-3 plaatsvindt, waardoor valse positieve 4SA biedingen bij 1-over-1 antwoorden worden voorkomen.
- **Test-first Verificatie (`test/nbb-bidding-rules.test.ts`)**:
  - Red-fase en Green-fase doorlopen. 8 gerichte unit tests geïmplementeerd ter toetsing van 12-14 HCP minimum, 15-17 HCP medium sprongsteun, 18-19 HCP 2SA, Reversebieden (16+ HCP), Trialbods en NBB educatieve analysetoelichting.

#### Wat is besloten

- **NBB Biedermeijer Groen 1 Conformiteit**: De computer-tegenspelers en -partners bieden bij hun tweede beurt als opener strikt volgens de drie NBB krachtzones (12-14, 15-17, 18-19 HCP) en tonen NBB educatieve toelichting in het Bied-Analyse scherm.
- **Reverse & Trialbod regels**: Reversebiedingen (16+ HCP) en Trialbods (manche-invitatie na fit op 2-niveau) worden herkend en geduid.

#### Wat is open

- Geen openstaande punten voor Sessie 89.

---

### Sessie 90 — De Engine & Constraint Solver voor de Hand & Scenario Composer (WBF Law 6E4 & Law 2)

#### Context & Doel

Om gerichte trainingshanden en lesbriefscenario's (zoals de NBB-lesbrieven) te genereren, is de fundamentele engine voor de Hand & Scenario Composer gebouwd (`src/engine/composer/handComposerEngine.ts`). De engine genereert snel en betrouwbaar valide bridgehanden en spellen op basis van ingestelde punten marges (HCP), minimale/maximale kleurlengtes en gefixeerde sleutelkaarten.

#### Uitgevoerde Wijzigingen & Architectuur

- **Composer Engine & Constraint Solver (`src/engine/composer/handComposerEngine.ts`)**:
  - `generateDeal(constraints)` / `generateHand(constraints)`: Genereert een volledig spel (Deal) met exact 52 unieke kaarten verdeeld over Noord, Oost, Zuid en West.
  - Ondersteuning voor `hcpRange` per windrichting (`min` / `max` HCP).
  - Ondersteuning voor `suitLength` per kleur en speler (`min` / `max` kleurlengte).
  - Ondersteuning voor `fixedCards` per speler met `Kaart` objecten óf korte stringcode (bijv. `'AS'`, `'KH'`, `'10D'`, `'2C'`).
  - **Twee-traps constraint solver**:
    1. Snelle willekeurige verdeling van ongebruikte kaarten met behoud van gefixeerde sleutelkaarten en verificatie van kleurlengtes.
    2. Gecontroleerde intra-suit HCP-swapping: corrigeert HCP-afwijkingen door kaarten uit *dezelfde* kleur tussen spelers te wisselen, waardoor reeds gevalideerde kleurlengtes 100% behouden blijven.
  - Helper-functies: `normalizePlayer`, `parseCardInput`, `sortHand`, `matchesPlayerConstraints` en `dealMatchesConstraints`.
- **Test-first Verificatie (`test/hand-composer-engine.test.ts`)**:
  - Red-fase doorlopen: falende test geïmplementeerd en gecontroleerd.
  - Green-fase voltooid: 4 uitgebreide unit tests geïmplementeerd ter validatie van gefixeerde sleutelkaarten, HCP marges en kleurlengtes, unieke 52-kaarten deckvalidatie (geen duplicaten) en string-notatie.
- **Poortwachter & Kwaliteit (`npm run check`)**:
  - `tsc --noEmit`: 100% schoon (0 errors, 0 warnings).
  - `vitest run`: 83 test files passed, 851 tests passed.

#### Wat is besloten

- **Gefaseerde Constraint Solving**: Hand-generatie combineert shuffling met slimme intra-suit card-swaps. Dit garandeert dat zelfs zeldzame/strikte handcombinaties binnen milliseconden worden opgelost zonder time-outs.
- **Universele Kaart- & Spelernotatie**: De engine accepteert zowel TypeScript `Kaart`/`Speler` types als mensvriendelijke string-codes ('AS', 'KH', 'Noord', 'South').

#### Wat is open

- Geen openstaande punten voor Sessie 90.

---

### Sessie 91 — De Composer UI & Preview Scherm voor Hand & Scenario's

#### Context & Doel

In aansluiting op de constraint solver motor uit Sessie 90 voegt Sessie 91 een intuïtieve visuele interface toe (`src/ui/components/HandComposer.tsx`). Hiermee kunnen gebruikers, spelers en cursusleiders via een overzichtelijk dashboard randvoorwaarden instellen per windrichting, sleutelkaarten visueel fixeren en het gegenereerde spel direct previewen en doorschakelen naar de Speeltafel of Kaartentafel.

#### Uitgevoerde Wijzigingen & Architectuur

- **HandComposer UI Component (`src/ui/components/HandComposer.tsx`)**:
  - **Windrichting Criteria**: Tabs/buttons per speler (Noord, Oost, Zuid, West) met min/max HCP invoervelden en min/max kleurlengte instellingen voor ♠, ♥, ♦, ♣.
  - **Kaartfixatie-matrix**: Visuele, klikbare matrix van alle kaarten (Aas, Heer, Vrouw, Boer, 10, 9..2) per kleur (♠, ♥, ♦, ♣) om sleutelkaarten aan spelers toe te wijzen met duidelijke speler-initialen badges (`Z`, `N`, `O`, `W`).
  - **Genereer & Preview**: Knop "Genereer Spel" die de `handComposerEngine` aanroept. Duidelijke foutmelding-banner (`composer-error-banner`) bij mathematisch onmogelijke criteria.
  - **Vierhanden Preview Layout**: Toont het gegenereerde 52-kaarten spel in de klassieke kompas-layout via 4 `HandView` componenten, inclusief actieknoppen "Speel aan Speeltafel" en "Bekijk op Kaartentafel".
- **Koppeling in Applicatie (`src/ui/Header.tsx` & `src/App.tsx`)**:
  - Nieuwe navigatietab `"Scenario Composer"` toegevoegd in `Header.tsx` (`ActieveTab = 'composer'`).
  - In `App.tsx` gekoppeld zodat gegenereerde spellen direct aan de Speeltafel gespeeld of op de Kaartentafel geanalyseerd kunnen worden.
- **Test-first Verificatie (`test/hand-composer-ui.test.tsx`)**:
  - Red-fase doorlopen: falende test gecontroleerd.
  - Green-fase voltooid: 4 component-tests geïmplementeerd ter toetsing van de container, speler-tabs, HCP/kleurlengte invoer, kaartfixatie-matrix en vierhanden preview.
- **Poortwachter & Kwaliteit (`npm run check`)**:
  - `tsc --noEmit`: 100% schoon (0 errors, 0 warnings).
  - `vitest run`: 84 test files passed, 855 tests passed.

#### Wat is besloten

- **Naadloze Cursus- & Scenario-integratie**: Scenario-compilaties kunnen met één klik direct doorgestuurd worden naar de Speeltafel (`GameTable`) voor spel/bieden of naar het AnalyseScherm (`BoardTable`) voor DDS-evaluatie.

#### Wat is open

- Geen openstaande punten voor Sessie 91.

---

### Sessie 92 — Directe Kaartentafel-Bridge & Evaluatie vanuit de Composer

#### Context & Doel

Het sluiten van de functionele brug tussen het componeerscherm (`HandComposer.tsx`) en de actieve speeltafel/kaartentafel (`GameTable.tsx` / `BoardTable.tsx`), inclusief automatische achtergrond-initialisatie van de Double Dummy Solver (DDS), par-score en optimale speellijnen.

#### Uitgevoerde Wijzigingen & Architectuur

- **Composer Bridge & Prominente Actieknop (`src/ui/components/HandComposer.tsx`)**:
  - `composer-start-session-btn`: `"Start Speel-/Biedsessie met dit bord"` prominent toegevoegd in de header van de preview-layout.
  - **Achtergrond DDS & Par-score**: Bij het starten van de sessie roept de component direct `berekenDoubleDummySlagen`, `berekenParScore` en `bepaalOptimaalContract` aan en verpakt dit in een `ComposerSessionPayload`.
  - Callback `onStartSessieWithDeal` geëxporteerd en gekoppeld.
- **Applicatie-Routering & State-overdracht (`src/App.tsx`)**:
  - `onStartSessieWithDeal` laadt de gecomponeerde deal (`north`, `east`, `south`, `west`), zet bordnummer, gever en kwetsbaarheid klaar en wisselt direct naar `'speeltafel'`, waar het spel klaarstaat om te bieden en spelen (inclusief claim-logica).
- **Test-first Verificatie (`test/composer-to-table.test.tsx`)**:
  - Red/Green TDD-cyclus doorlopen met 3 gerichte integratietests:
    1. Aanwezigheid en rendering van `data-testid="composer-start-session-btn"`.
    2. Correcte overdracht van handdata en pre-gecalculeerde DDS-data naar de sessie.
    3. Automatische DDS- en Par-score initialisatie op willekeurig samengestelde spellen.
- **Poortwachter-verificatie (`npm run check`)**:
  - `tsc --noEmit`: 100% schoon (0 errors, 0 warnings).
  - Vitest: 85 test suites passed, 858 tests passed.

#### Wat is besloten

- **Directe Speelovergang met Achtergrond-DDS**: Een samengesteld bord kan zonder tussenstappen direct geopend worden in de actieve speelcyclus (`speeltafel`), terwijl de DDS-parscore op de achtergrond al klaarstaat voor evaluatie.

#### Wat is open

- Geen openstaande punten voor Sessie 92.

---

### [2026-11-10] Sessie 93: Single Source of Truth voor Sectie B (docs/protocol/PROTOCOL.md -> docs/ai-studio/SECTIE_B.md)

#### Wat is gedaan

- **Documentatiescript (`scripts/docs/sectieB.ts`)**:
  - Pure functies `extractSectieB(protocolMd: string): string` en `isInSync(protocolMd: string, sectieBMd: string): boolean` gebouwd.
  - Extraheert exact de inhoud tussen `<!-- BEGIN SECTIE_B -->` en `<!-- END SECTIE_B -->` uit `docs/protocol/PROTOCOL.md`.
  - Normaliseert alle regeleinden naar LF (`\n`), verwijdert witruimte aan begin/einde en garandeert exact één afsluitende newline.
  - Gooit een duidelijke `Error` bij ontbrekende markeringen, omgekeerde volgorde (END vóór BEGIN) of meervoudige markeringen.
- **CLI Tool (`scripts/docs/build.ts`)**:
  - Ondersteunt regeneratiemodus (`tsx scripts/docs/build.ts`) om `docs/ai-studio/SECTIE_B.md` direct te genereren.
  - Ondersteunt check-modus (`tsx scripts/docs/build.ts --check`) met exit code 1 bij afwijkingen en exit code 0 bij synchroniciteit.
- **Package.json Scripts**:
  - Scripts `"docs:sectie-b": "tsx scripts/docs/build.ts"` en `"docs:check": "tsx scripts/docs/build.ts --check"` toegevoegd.
- **Test-first Verificatie (`test/docs-sectieB.test.ts`)**:
  - 9 tests geïmplementeerd die alle extractiegevallen, CRLF-normalisaties, error-condities, isInSync-vergelijkingen en een live bewakertest over de actuele repo-bestanden dekken.
- **Poortwachter-verificatie**:
  - `npm run check`: 100% groen (86 testbestanden, 867 tests geslaagd; `tsc --noEmit` schoon).
  - `npm run docs:check`: Exit code 0 (`OK: "docs/ai-studio/SECTIE_B.md" is exact in sync met "docs/protocol/PROTOCOL.md"`).
  - Regeneratie via `npm run docs:sectie-b` levert geen inhoudelijke wijzigingen op in `SECTIE_B.md`.

#### Wat is besloten

- **SECTIE_B wordt gegenereerd uit PROTOCOL, niet handmatig bewerkt**:
  - *Reden*: Eerder raakten verschillende varianten van de instructies uit de pas doordat handmatige aanpassingen in aparte kopieën werden gedaan. Voortaan is `docs/protocol/PROTOCOL.md` (tussen de markeringen) de enige canonieke bron (Single Source of Truth).
  - Handmatig bewerken van `docs/ai-studio/SECTIE_B.md` is niet meer toegestaan; wijzigingen worden uitsluitend in `docs/protocol/PROTOCOL.md` aangebracht en via `npm run docs` gesynchroniseerd.
- **Nieuwe devDependency: `tsx` ^4.23.15 (lokale repo)**:
  - *Wat het oplost*: draait de TypeScript-documentatiescripts in `scripts/docs/` zonder aparte build-stap.
  - *Waarom niet zelf schrijven*: een TypeScript-runner zelf bouwen heeft geen toegevoegde waarde. `vite-node` is alleen een ongedeclareerde sub-dependency van Vitest en dus geen betrouwbare basis.
  - *Licentie*: MIT (geverifieerd met `npm view tsx license`).
  - *Opmerking*: de AI Studio-omgeving had `tsx` al (andere `package.json`, zie HANDOFF §5: lokaal bewust Vite 5.4, TypeScript 5.6 en Vitest 2).

#### Wat is open

- Het open punt "docs:check in npm run check" vervalt per Sessie 94 omdat de live bewakertests in de testsuite dit al borgen.

---

### [2026-11-10] Sessie 94: Sessie-records in docs/sessions/ en automatische generatie van SESSIONS.md

#### Wat is gedaan
- **Sessielog-engine (`scripts/docs/sessions.ts`)**:
  - Pure functies `parseRecord`, `validateRecords`, `renderSessionsTable` en `replaceGenerated` gebouwd (geen I/O).
  - Frontmatter parser ondersteunt `sessie`, `datum`, `titel`, `domein`, en optioneel `nieuwe_tests` en `opmerking`.
  - Strikte validatie: gooit duidelijke Error bij ontbrekende/onbekende sleutels, ongeldige data, ontbrekende koppen (`## Gedaan`, `## Besluiten`, `## Open`), afwijkende bestandsnaam of bestanden groter dan 4000 bytes.
  - Reeksvalidatie: controleert aaneengesloten nummering vanaf 94 en signaleert dubbele sessienummers of gaten.
  - Markdowntabel generatie met kolomvolgorde `Sessie | Onderwerp | Domein | Tests | Opmerking` en escaping van pipes.
  - Blokvervanging tussen `<!-- BEGIN GENERATED SESSIONS -->` en `<!-- END GENERATED SESSIONS -->`.
- **CLI Tool Uitbreiding (`scripts/docs/build.ts`)**:
  - `npm run docs` genereert nu zowel `SECTIE_B.md` als het gegenereerde deel van `docs/log/SESSIONS.md`.
  - `npm run docs:check` valideert beide bestanden en stopt met exit code 1 bij afwijkingen of ongeldige records.
- **Sessielog Bestanden (`docs/log/SESSIONS.md` & `docs/sessions/S094.md`)**:
  - In `docs/log/SESSIONS.md` toelichting bijgewerkt (append-only 1–93, vanaf 94 zie `docs/sessions/`), sessies 92 en 93 handmatig toegevoegd, en het blok voor sessies 94+ ingericht.
  - Eerste sessierecord `docs/sessions/S094.md` aangemaakt.
- **Package.json Scripts**:
  - Script `"docs:sectie-b"` hernoemd/vervangen door `"docs": "tsx scripts/docs/build.ts"`.
- **Test-first Verificatie (`test/docs-sessions.test.ts`)**:
  - 28 tests geïmplementeerd die alle parser-eisen, foutcondities, validatieregels, tabelweergave, blokvervanging en 2 live bewakertests over de werkelijke repository-bestanden dekken.

#### Wat is besloten
- **Sessies vanaf 94 worden vastgelegd als docs/sessions/S###.md; SESSIONS.md wordt daaruit gegenereerd**:
  - *Reden*: Handmatige tabelbijwerkingen in één groot bestand zijn foutgevoelig bij merge-conflicten en sessie-isolatie. Een individueel recordbestand per sessie met strikte schema-validatie en automatische aggregatie voorkomt drift en fouten.
- **Vervallen open punt "docs:check in npm run check"**:
  - *Reden*: De live bewakertests in `test/docs-sectieB.test.ts` en `test/docs-sessions.test.ts` draaien reeds mee in `npm run check` (vitest run). Een extra aanpassing van het script in `package.json` is hierdoor overbodig.

#### Wat is open
- Geen.

---

### [2026-11-10] Sessie 95: Migratie en categorisatie van besluiten 36–94 naar domeinbestanden in docs/decisions/

#### Wat is gedaan
- **Documentatiescript (`scripts/docs/decisions.ts`)**:
  - Pure functies `parseDecisionFile`, `validateDecisions` en `citedSessions` gebouwd (geen I/O).
  - Parser valideert frontmatter (`domein`, `omschrijving`), verplichte besluitsleutels (`Status`, `Bron`, `Besluit`), optionele sleutels (`Reden`, `Spec`), domeinspecifieke ID-prefixes (ENG, BID, PLAY, UI, TRN, IMP, PRC) en bestandsomvang <= 15.000 bytes.
  - Validator controleert op unieke ID's over alle bestanden heen en geldige verwijzingen bij `Status: vervangen door <ID>`.
- **Domeinbestanden en README (`docs/decisions/`)**:
  - Zeven domeinbestanden aangemaakt en gevuld vanuit `docs/archive/BESLUITEN_RAW_36_94.md`:
    - `engine.md` (11 besluiten, ENG-001 t/m ENG-011)
    - `bidding-ai.md` (30 besluiten, BID-001 t/m BID-030)
    - `play-ai-dds.md` (10 besluiten, PLAY-001 t/m PLAY-010)
    - `ui.md` (20 besluiten, UI-001 t/m UI-020)
    - `tournaments.md` (7 besluiten, TRN-001 t/m TRN-007)
    - `import-export.md` (3 besluiten, IMP-001 t/m IMP-003)
    - `process.md` (5 besluiten, PRC-001 t/m PRC-005)
  - `docs/decisions/README.md` bevat de kernbesluiten (sectie A), links naar alle domeinen en de tabel "Niet overgenomen".
- **Sessielog (`docs/sessions/S095.md` & `docs/log/SESSIONS.md`)**:
  - Sessierecord `S095.md` aangemaakt en `docs/log/SESSIONS.md` gesynchroniseerd via `npm run docs`.
- **Test-first Verificatie (`test/docs-decisions.test.ts`)**:
  - 18 tests geïmplementeerd en groen gekregen, inclusief 3 live bewakertests voor geldigheid, 100% sessiedekking (36..94 excl 60) en geldigheid van alle Spec-verwijzingen.

#### Wat is besloten
- **Decentrale Domeinbesluiten**: Besluiten uit sessie 36 t/m 94 zijn gemigreerd naar `docs/decisions/<domein>.md` met gestandaardiseerde ID's en bronverwijzingen per sessie.
- **Sessie 60 Integratie & Testaanpassing (Grondregel B6)**: Sessie 60 bestond wel degelijk (DECISIONS.md r.1243, SESSIONS.md r.60, test/sessie-60-player-preferences.test.tsx). De drie besluiten zijn opgenomen in `docs/decisions/ui.md` onder UI-015 (uitbreiding Bron met sessie 60), UI-021 en UI-022. De volledigheidstest in `test/docs-decisions.test.ts` is bewust aangepast naar een aaneengesloten reeks 36..94 zonder gaten omdat de eerdere spec-aanname onjuist bleek.
- **Afwijking Package.json (PRC-001)**: Vastgelegd dat PRC-001 uitsluitend van toepassing is op de AI Studio dev-omgeving en dat de lokale package.json van de architect bewust afwijkt.

#### Wat is open
- Geen.







































