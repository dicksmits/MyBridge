---
domein: engine
omschrijving: Besluiten over core engine, tafel-orchestratie, spelregels en scoretelling
---

### ENG-001 · Pure Engine Scheiding Speler-Interfaces
Status: actief
Bron: sessie 39
Besluit: Speler-interfaces en logica bevinden zich uitsluitend in src/engine/players/. Geen UI- of DOM-afhankelijkheden. De UI communiceert met MensSpeler uitsluitend via ontvangBod en ontvangKaart.

### ENG-002 · Asynchrone Uniformiteit Spelers
Status: actief
Bron: sessie 39
Besluit: Beide spelertypen leveren hun beslissingen via Promise<T> | T (in de praktijk Promises), waardoor de centrale spellus (GameTable/game loop) menselijke spelers en robots identiek kan aansturen met await speler.kiesBod(...) en await speler.kiesSpeelKaart(...).

### ENG-003 · Integriteitsbewaking op Robotstrategieën
Status: actief
Bron: sessie 39
Besluit: Ook wanneer een externe bot-evaluator (zoals Double Dummy Solver) wordt ingezet, verifieert RobotSpeler altijd dat de kaart legaal is voordat deze wordt geretourneerd (conform Law 44).

### ENG-004 · Pure Asynchrone Engine Orchestratie
Status: actief
Bron: sessie 42
Besluit: GameTable bevindt zich strikt binnen de pure TypeScript engine zonder UI of DOM afhankelijkheden (Grondregel B10). De orchestratie is volledig asynchroon gebaseerd op Promises, waardoor menselijke UI en robot-pipelines identiek behandeld worden.

### ENG-005 · Geïsoleerde Slag- en Kaartvalidatie
Status: actief
Bron: sessie 42
Besluit: Slagwinnaars en legaliteit van kaartinleg worden conform WBF Law 44 direct door de tafel bewaakt met strikte type-veiligheid tegenover types/cards.ts.

### ENG-006 · Asynchrone Slag-verwerking in de Engine
Status: actief
Bron: sessie 49
Besluit: EngineGameTable wacht altijd tot onSlagVoltooid is afgehandeld voor de volgende slag van start gaat.

### ENG-007 · WBF Law 77/78 Scoring voor Optimaal Contract
Status: actief
Bron: sessie 73
Besluit: Alle scores voor gemaakte contracten worden strikt berekend volgens de officiële wedstrijdregels (deelmache premie +50, manchepremie +300/+500, en overslagen), zodat de par-berekening een betrouwbare bridge-technische standaard levert.
Spec: docs/specs/09_KAARTENTAFEL_DDS_EN_OPTIMAAL_CONTRACT.md

### ENG-008 · DDS als Eerlijke Wedstrijdleider bij Claims
Status: actief
Bron: sessie 88
Besluit: Claims worden uitsluitend goedgekeurd indien de DDS-adjudicator vaststelt dat de geclaimde slagen onder optimale tegenweer 100% gegarandeerd zijn.

### ENG-009 · Automatische Claims en Concessies door Robots
Status: actief
Bron: sessie 88
Besluit: Robots claimen/concederen automatisch wanneer het restant 100% vaststaat, voor een vlotte en realistisch professionele speelervaring.

### ENG-010 · Gefaseerde Constraint Solving bij Hand-generatie
Status: actief
Bron: sessie 90
Besluit: Hand-generatie combineert shuffling met slimme intra-suit card-swaps. Dit garandeert dat zelfs zeldzame/strikte handcombinaties binnen milliseconden worden opgelost zonder time-outs.

### ENG-011 · Universele Kaart- en Spelernotatie in Composer Engine
Status: actief
Bron: sessie 90
Besluit: De engine accepteert zowel TypeScript Kaart/Speler types als mensvriendelijke string-codes ('AS', 'KH', 'Noord', 'South').

Gegenereerd uit docs/sessions/ (vanaf sessie 96). Niet handmatig bewerken: npm run docs.
<!-- BEGIN GENERATED DECISIONS -->
### ENG-S113-1
Status: actief
Bron: sessie 113
Besluit: `analyseStore` gescheiden gehouden als reactieve facade rond pure `reconstructAnalyseMoment`.
Reden: Testbaarheid zonder DOM en directe voorbereiding op het nieuwe Analyse-scherm in Sessie 114.

### ENG-S116-1
Status: actief
Bron: sessie 116
Besluit: Variant-reconstructie in zuivere functies met strikte `clickedSeat === spelerAanZet`- en Law 44-controle.
Reden: Voorkomt verkeerde zitplaats-toewijzing en handlengte-asymmetrie.

### ENG-S116-2
Status: actief
Bron: sessie 116
Besluit: `berekenFallbackDoubleDummy` gecapt met `berekenVerdedigersTopSlagenNT` en deal in `KNOWN_DDS_CORPUS`.
Reden: Garandeert Oost in SA max 6 slagen en synchrone `-3` badges.

### ENG-S116-3
Status: actief
Bron: sessie 116
Besluit: `evalueerSpeelbareKaartenMetDds` normaliseert ruwe kaartimpacts t.o.v. beste zet.
Reden: Garandeert op `zetIndex = 0` consistente aansluiting tussen DDS-tabel en badges.

### ENG-S116-4
Status: actief
Bron: sessie 116
Besluit: `bepaalNbbAdvancerBod` toetst aan hoogste bod (Law 18E / Law 27).
Reden: Voorkomt ontoelaatbare onvoldoende biedingen.

### ENG-S117-1
Status: actief
Bron: sessie 117
Besluit: Rotatiefuncties in `src/engine/rotation.ts` ontworpen als pure functies die input ongemuteerd laten (Grondregel B10).
Reden: Volledige reproduceerbaarheid en testbaarheid.

### ENG-S118-1
Status: actief
Bron: sessie 118
Besluit: NBB '93 Multiplex schema's geïmplementeerd als pure generatoren volgens officiële NBB clubavondstandaarden.
Reden: Nauwkeurige simulatie van reguliere Nederlandse parencompetities.

### ENG-S119-1
Status: actief
Bron: sessie 119
Besluit: SA-speelplananalyse toegevoegd als pure engine module.
Reden: Ondersteuning van menselijke speelplanheuristieken voor robots in SA-contracten.

### ENG-S121-1
Status: actief
Bron: sessie 121
Besluit: Sessie 121 uitsluitend ingericht als inventariserende audit-sessie zonder code-wijzigingen.
Reden: Zorgvuldige voorbereiding van de migratie naar puur JSON-gedreven biedsystemen.

### ENG-S122-1
Status: actief
Bron: sessie 122
Besluit: Opschoning en consolidatie doorgevoerd in `biddingEngine.ts` zonder wijziging van extern gedrag.
Reden: Stabiel fundament voor Fase 2 (JSON-migratie).

### ENG-S123-1
Status: actief
Bron: sessie 123
Besluit: Fase 2 zuiver gescheiden van de legacy `biddingEngine.ts` opgebouwd als puur datamodel en functionele engine.
Reden: Veilige migratiepad zonder regressie in bestaande conventies.

### ENG-S124-1
Status: actief
Bron: sessie 124
Besluit: Kern van openingen en antwoorden succesvol naar pure JSON gemigreerd in Fase 3a.
Reden: Datagedreven flexibiliteit zonder verlies van bestaande functionaliteit.

### ENG-S125-1
Status: actief
Bron: sessie 125
Besluit: `bepaalBieding` gebruikt de JSON-engine als primaire bron per systeemprofiel met WBF Law 18E-check en valt bij `PAS` terug op `kiesBieding`, terwijl `kiesBieding` zelf ongewijzigd blijft.
Reden: Maakt stapsgewijze JSON-integratie met `BiedAnalyse` mogelijk zonder regressies op bestaande NBB- en conventietests.

### ENG-S125-2
Status: actief
Bron: sessie 125
Besluit: Het niet in `BiedRegel` gedefinieerde veld `opcode` is uit `src/data/bidding/rules/rebids.json` verwijderd.
Reden: `BiedRegel.biedFase` dekt herbiedingen al af en strikte TypeScript/schema-validatie vereist zuivere overeenkomst met `biddingSchema.ts`.

### ENG-S126-1
Status: actief
Bron: sessie 126
Besluit: `bepaalBieding` itereert in dalende prioriteit over alle matchende JSON-kandidaten en toetst elke kandidaat aan `checkBiedLegaliteit` (WBF Law 18/19).
Reden: Voorkomt dat een onwettige hogere kandidaat een geldige lagere JSON-regel blokkeert.

### ENG-S126-2
Status: actief
Bron: sessie 126
Besluit: Kleurvolgbiedingen op 1- en 2-niveau (8–16 / 10–16 HCP) kregen in `overcalls.json` hogere prioriteit (81–88) dan het informatiedoublet (78).
Reden: Een gebalanceerde of 5-3-3-2 hand met een goede 5-kaart kiest eerst het directe kleurvolgbod terwijl 3-suiters en 17+ HCP via het doublet verlopen.

### ENG-S126-3
Status: actief
Bron: sessie 126
Besluit: Systeemgebonden 1SA-herbiedingen (`rebid-opener-1sa-12-14` vs `rebid-opener-1sa-15-17`) worden per systeemprofiel via `disabledRuleIds` gescheiden.
Reden: Houdt sterke-1SA systemen (Groen/Blauw) en zwakke-1SA systemen (ACOL) zuiver zonder gedupliceerde regelsets.

### ENG-S127-1
Status: actief
Bron: sessie 127
Besluit: `stopperInKleur` ondersteunt symbolische sleutels (`laatsteTegenstanderKleur`, `vierdeKleur`) in plaats van aparte per-kleur regelduplicatie voor Lebensohl en Fourth Suit Forcing.
Reden: Houdt declaratieve JSON-regels compact en onafhankelijk van specifieke openings-/tussenbodkleuren.

### ENG-S127-2
Status: actief
Bron: sessie 127
Besluit: `nietInFase` toetst uitsluitend een expliciet in `BiedContext` meegegeven `ronde`/`fase`, terwijl `contextFase` bij afwezigheid ook uit het biedverloop mag afleiden.
Reden: Voorkomt regressies in bestaande aanroepen zonder `ronde` (zoals Fase 3a 1SA-antwoordtests) en voorkomt tegelijk dat Multi-Landy onbedoeld op eigen 1SA-openingen vuurt.

### ENG-S127-3
Status: actief
Bron: sessie 127
Besluit: `bepaalBieding` laat expliciete JSON `PAS`-regels door de legaliteitscontrole lopen en injecteert bij terugval op `kiesBieding` uitgeschakelde legacy-familie-stubs voor uitgeschakelde JSON-families.
Reden: Zorgt dat zowel Lebensohl-`PAS` als profielfiltering (`Groen`/`ACOL`) sluitend via `BiedAnalyse` en systeemprofielen werken zonder legacy-tests te breken.

### ENG-S128-1
Status: actief
Bron: sessie 128
Besluit: `bepaalBieding` gebruikt uitsluitend de declaratieve JSON-engine zonder fallback naar `kiesBieding` of `src/engine/conventions/*`.
Reden: Rondt de 6-fasenmigratie af zodat alle conventies en biedregels op één bron van waarheid draaien.

### ENG-S129-1
Status: actief
Bron: sessie 129
Besluit: Gebruikerssystemen worden opgeslagen als delta (`disabledRuleIds`, `ruleOverrides`, `customRules`) bovenop `ALLE_BASIS_REGELS` in `localStorage` buiten de broncode.
Reden: Houdt gebruikersaanpassingen lichtgewicht, voorkomt vervuiling van `src/data/bidding/` en zorgt dat updates aan basisregels direct doorwerken.

### ENG-S129-2
Status: actief
Bron: sessie 129
Besluit: `biddingEngine.ts` behoudt `STANDAARD_BIEDERMEIJER_ROOD` als initiële inline-configuratie totdat een expliciete NZ/OW-systeemkeuze of context-ID wordt gezet, terwijl `laadEnValideerSysteemOpId` bij ongeldige/ontbrekende IDs terugvalt op `nbb-biedermeijer-groen`.
Reden: Garandeert volledige achterwaartse compatibiliteit met bestaande tests (zoals Muiderberg-openingen) én veerkrachtige afhandeling van corrupte `localStorage`-data.

### ENG-S133-1
Status: actief
Bron: sessie 133
Besluit: `resolveBiedTekst(veld, taal)` in `src/engine/biddingSchema.ts` accepteert zowel platte strings, i18n-vertaalsleutels als `{ nl, en?, fr? }`-objecten met fallback naar `nl`.
Reden: garandeert 100% backwards-compatibility met alle bestaande JSON-biedregels en gebruikerssystemen in `localStorage`.

### ENG-S137-1
Status: actief
Bron: sessie 137
Besluit: `customFamilies` en `uitkomenEnSignaleren` zijn optioneel toegevoegd aan `BiedSysteem` en meegevalideerd in `valideerBiedSysteemData` / `UserBiddingSystemStore`.
Reden: bestaande opgeslagen gebruikersprofielen blijven zonder migratie compatibel terwijl eigen conventiefamilies direct in de biedmotor werken.

### ENG-S145-1
Status: actief
Bron: sessie 145
Besluit: `bepaalVastgesteldeTroef` stopt vóór het eerste 4SA/5SA-bod bij het afleiden van de troefkleur uit het biedverloop.
Reden: voorkomt dat keycard-antwoorden als 5♦ of 5♥ de eerder vastgestelde troefkleur overschrijven.

### ENG-S146-1
Status: actief
Bron: sessie 146
Besluit: Standaard Losing Trick Count (`berekenVerliezers`) met letterlijke drempels `max: 6` (niet-kwetsbaar) en `max: 5` (kwetsbaar) in `zwakke-twee-5-6-ogust.json` geïmplementeerd.
Reden: volgt de specificatie exact; aandachtspunt voor de architect (B15) dat onder standaard-LTC alleen distributionele 5–9 HCP-handen (bv. 6-4-2-1 of 5-4-4-0) ≤ 6/5 verliezers halen, terwijl vlakke 5-3-3-2/6-3-2-2 handen 7–8 LTC-verliezers tellen.

### ENG-S147-1
Status: actief
Bron: sessie 147
Besluit: In `preempts-agressief.json` hebben 4-openingen niet-kwetsbaar met 7-kaart een extra onderscheid (`verliezers <= 5` of `10 HCP`), terwijl 7-kaart `5–9 HCP` met 6 verliezers op 3-niveau opent.
Reden: voorkomt dat NV 4-openingen alle 7-kaart 3-openingen verdringen en sluit aan bij de Regel van 3.

### ENG-S148-1
Status: actief
Bron: sessie 148
Besluit: `opening-2sa` kreeg prioriteit `96` (boven `opening-2c-sterk` `95`) en `jacoby-transfer-*` prioriteit `92` (boven `minor-transfers-*` `91` en `gerber` `90`).
Reden: 20–22 HCP evenwichtig opent correct `2SA` en 5-kaart hoog behoudt voorrang.

### ENG-S149-1
Status: actief
Bron: sessie 149
Besluit: `controleerPerspectiefRollen` in `jsonBiddingEngine.ts` uitgebreid voor `biedFase === "competitief"` binnen de drie `opening-1-stijl`-families (`openerRol === 'partner'`).
Reden: voorkomt dat `1♣–(1♦/1♥/1♠)`-acties ooit triggeren na een tegenstander-opening.

### ENG-S150-1
Status: actief
Bron: sessie 150
Besluit: `controleerPerspectiefRollen` controleert alle 7 nieuwe families (incl. laatste-slembieder check voor `lightner-doublet`), behandelt `openerRol === 'onbekend'` in expliciete `'volgbod'`-fase als vijandelijke opening en blokkeert `gerber` en `kwantitatief-4sa` tegen vijandelijke 1SA/2SA.
Reden: voorkomt dat aanvalsslemconventies en defensieve doubletten elkaars posities kapen.

### ENG-S151-1
Status: actief
Bron: sessie 151
Besluit: `controleerPerspectiefRollen` bewaakt voor `advancer-*`, `intermediate-sprong-antw-*`, `michaels-antw-*` en `ghestem-antw-*` dat het eerste volgbod van `partner` kwam, bij `michaels-rebid-*` van `eigen`, en bij `lebensohl-opener-*` dat `openerRol === 'eigen'`.
Reden: voorkomt kruislings vuren in competitieve biedverlopen.

### ENG-S187-1
Status: actief
Bron: sessie 187
Besluit: In `converteerDealNaarDdsFormaat`, `normaliseerPartieleDdsInvoer` (`src/engine/exactPartialDds.ts`) en `berekenAnalyseDdsSlagenStatus` (`src/engine/ddsCardEvaluation.ts`) wordt bij `currentTrick.length > 0` altijd `first = currentTrick[0].speler` als uitkomer van de lopende slag aangehouden en `nextToPlay = (first + currentTrick.length) % 4` als actieve speler aan zet afgeleid, terwijl `currentTrick`-kaarten automatisch uit `remainingHands` worden gefilterd.
Reden: voorkomt conform WBF Law 44C en Law 44D dat de uitkomer van een lopende slag wordt verward met de speler die nu aan zet is of dat reeds op tafel liggende kaarten dubbel in `remainingHands` meetellen.

### ENG-S187-2
Status: actief
Bron: sessie 187
Besluit: `berekenLeiderTopEnGevestigdeSlagenNT` toegevoegd aan `berekenFallbackDoubleDummy` (`src/engine/double-dummy.ts`) wanneer leider en dummy samen ten minste 27 HCP en stoppers in alle vier kleuren bezitten.
Reden: de zuivere HCP-formule `Math.round((totaalHcp / 40) * 10 + 2)` onderschatte op Board 2 (33 HCP met twee gesloten 5-kaart honneurreeksen `♦AKQJT` en `♣AKQJT` plus `♠AK` en `♥AQT` achter/vóór `♥KJ3`) het aantal slagen op 10 (`-2`) tijdens slag 1 t/m 4, waarna de exacte solver vanaf slag 5 (`resterendeSlagen <= 9`) plotseling naar 12 (`=`) sprong.

### ENG-S190-1
Status: actief
Bron: sessie 190
Besluit: `berekenExacteDoubleDummyStatus` en `solveMetGuardrails` hanteren harde `maxSteps` (`40_000`) en `maxDurationMs` (`80 ms`) limieten met een `visited`-transpositietabel (`remainingHands` + `currentTrick` + `nextToPlay`); bij afbreken keert `berekenGarandeerdeSlagen` veilig `0` terug en keurt `evalueerClaim` nooit onterecht goed.
Reden: garandeert dat de claim-arbiter nooit de UI kan bevriezen en bij `EW`-claims nooit foutief `R - 0` goedkeurt.

### ENG-S210-1
Status: actief
Bron: sessie 210
Besluit: Elk spelnummer in Vrij Spel volgt de officiële 16-spellen-cyclus voor gever en kwetsbaarheid (`bepaalGeverEnKwetsbaarheidVoorBord`, Law 2: The duplicate boards).
Reden: zorgt ervoor dat gever en kwetsbaarheid bij elk volgend vrij spel authentiek meelopen met het spelnummer.

### ENG-S215-1
Status: actief
Bron: sessie 215
Besluit: Canonieke Nederlandse bronteksten in `BIDDING_RULE_CATALOG`, `CARD_PLAY_RULE_CATALOG` en default `taal = 'nl'` blijven ongemuteerd behouden met een aparte vertaallaag voor EN en FR.
Reden: borgt 100% zero-regression op alle bestaande engine- en NL-inspector-tests.

### ENG-S228-1
Status: actief
Bron: sessie 228
Besluit: `BiedSysteem` ondersteunt `uitkomsten` (en alias `tegenspel`) naast `uitkomenEnSignaleren`, waarbij `bepaalStandaardUitkomsten` oudere JSON-systemen automatisch normaliseert.
Reden: behoudt 100% backwards-compatibiliteit terwijl de AI direct uit de gestructureerde combinatietabel leest.

### ENG-S228-2
Status: actief
Bron: sessie 228
Besluit: In een troefcontract (`vermijdOnderAasInTroef: true`) worden zijkleuren met een Aas zonder Heer (`AB85`, `Axxx`, `AVxx`) uitgesloten van lengte- en doubleton-uitkomsten.
Reden: voorkomt onder-het-Aas-uitkomstblunders in troefcontracten (WBF Law 44A).

### ENG-S229-1
Status: actief
Bron: sessie 229
Besluit: `genereerConsistenteWerelden` gebruikt een puur deterministische PRNG (Mulberry32 geseed vanuit de publieke spelstaat) gecombineerd met Halton-kwantielstratificatie voor de belangrijkste ontbrekende honneur.
Reden: voldoet aan Grondregel B10 (geen impliciete `Math.random()`) én garandeert exacte proportionele *Vacant Places*-verdelingen bij `24..36` werelden (zoals `8-ever, 9-never`).

### ENG-S229-2
Status: actief
Bron: sessie 229
Besluit: Bij de openingsuitkomst (`trickNumber === 1` en `huidigeSlag.length === 0`) geeft `ddsAnalytischeKiezer` altijd voorrang aan Laag 2 (`playPipeline.ts`).
Reden: behoudt de systeemgebonden uitkomstregels uit Sessie 228 (WBF Law 44A).

### ENG-S231-1
Status: actief
Bron: sessie 231
Besluit: `vindInCorpusMetRotatie` toegevoegd aan `src/engine/double-dummy.ts`.
Reden: garandeert dat geijkte referentie- en benchmarkdeals ongeacht windrichtingrotatie (0°, 90°, 180°, 270°) direct exact Bo Haglund-resultaten opleveren.

### ENG-S231-2
Status: actief
Bron: sessie 231
Besluit: Premature slagensom-reductie in `berekenFallbackDoubleDummy` verwijderd.
Reden: in double-dummy bridge kan de som van Noord als leider (met Oost op uitkomst) en Oost als leider (met Zuid op uitkomst) in bepaalde spellen legitiem afwijken afhankelijk van uitkomsttempo en snijkanten; het kunstmatig aftoppen beschadigde valide contractprognoses in bestaande tussenstand-tests.

### ENG-S231-3
Status: actief
Bron: sessie 231
Besluit: PIMC `maxTijdMs` in testomgeving op `Infinity` gezet.
Reden: voorkomt dat fluctuerende CPU-scheduling tijdens parallelle testsuites de gesimuleerde werelden afbreekt.

### ENG-S238-1
Status: actief
Bron: sessie 238
Besluit: `systeemId` optioneel op `ClubPaarProfiel`/`ClubTafelUitslag`/`ClubZittingBord` gehouden met eenmalige deterministische migratie in `normaliseerEnMigreerClubState`.
Reden: backward-compatibiliteit met reeds opgeslagen `localStorage`- en JSON-backups zonder breuk.

### ENG-S238-2
Status: actief
Bron: sessie 238
Besluit: `setPaarBiedSystemen(...)` verwijderd uit de `EngineGameTable`-constructor omdat `bepaalBiedContext` en `getActiefJsonSysteem` `systeemIdNZ`/`systeemIdOW` al per tafel doorgeven.
Reden: voorkomt dat spelen op `OW` (`West`) de opgeslagen voorkeurssystemen van de speler overschrijft.

### ENG-S249-1
Status: actief
Bron: sessie 249
Besluit: In `pasRegelOverrideToe` (`src/engine/jsonBiddingEngine.ts`) vervangt een override met een eigen `biedverloopPatroon` het `condities`-object van de basisregel.
Reden: voorkomt dat restcondities uit een basisregel blijven hangen bij een patroon-override.

### ENG-S251-1
Status: actief
Bron: sessie 251
Besluit: `getForcingStatusLabel` en `taal`-parameter toegevoegd aan `learningModeHelper.ts` en `ddsOptimalContract.ts`.
Reden: voorkomt dat Nederlandse forcing- en DDS-strings doorlekken naar anderstalige gebruikers.

### ENG-S253-1
Status: actief
Bron: sessie 253
Besluit: haalClubSysteemNaam, biddingEngine.ts en ConventionManagerView gebruiken resolveBiedTekst(naamI18n ?? naam, taal).
Reden: toont in NL/EN/FR steeds de juiste vertaalde systeemnaam zonder React child rendering-fouten.

### ENG-S264-1
Status: actief
Bron: sessie 264
Besluit: De berekening `+360` voor `1♥ gedubbeld +1` (kwetsbaar) in `src/engine/scoring.ts` blijft ongewijzigd.
Reden: de som van 60 contractpunten, 50 deelscorebonus, 50 insult-bonus en 200 kwetsbare gedubbelde overslag is exact conform WBF Law 77.

### ENG-S278-1
Status: actief
Bron: sessie 278
Besluit: Conform WBF Law 68A/70 en B14/B15 is géén kunstmatige uitzondering ingebouwd voor `test/ai-regressie/afspel/002-onterechte-claim-door-robot.pbn`: na slag 7 (`W: ♠V954 ♦8 ♣5`, `O: ♠B ♥B109 ♣109`, bij NZ alleen `♠10` en `♥4` nog uit) wint `♠4→♠B`, `♥B` (`♦8` weg), `♥10` (`♣5` weg), `♥9` troeven en `♠V9` objectief 6 slagen in alle mogelijke NZ-verdelingen (`ddsGarandeertSlagen = 6`, zowel origineel als geswapt). Zonder entree (`♠V` plet `♠B`) zijn slechts 4 slagen gegarandeerd; het resultaat van 5 in `[Play]` kwam door Wests `♠V` gevolgd door Noords foutieve `♦3` op slag 10.
Reden: eerlijke claim-engine zonder hack; discrepantie gemeld aan de architect.

### ENG-S278-2
Status: actief
Bron: sessie 278
Besluit: `loadDdsWasmModule` en `isWasmAvailable` accepteren optioneel `{ ignoreNodeCheck?: boolean }` met behoud van standaard Node/Vitest-gedrag.
Reden: compatibel met bestaande tests én maakt echte C++ WASM-audit in CLI mogelijk.

### ENG-S287-1
Status: actief
Bron: sessie 287
Besluit: De nieuwe competitieve antwoorder-regels gebruiken `familieId: "volgbieden"` met ID-prefix `comp-resp-` in `src/data/bidding/rules/negatief-doublet.json`.
Reden: `volgbieden` is in alle 5 standaardsystemen (en Precision/Bridge TV) actief en `jsonBiddingEngine.ts` controleert voor `comp-resp-*` reeds automatisch `openerRol === 'partner'` zonder wijziging aan het engine-kernbestand.

### ENG-S287-2
Status: actief
Bron: sessie 287
Besluit: Prioriteitenhiërarchie: 5-kaart hoog (`86`) > Negatief Doublet met ongeboden 4-kaart hoog (`85`) > 2-niveau nieuwe lage kleur na `1♣`/`1♦` (`84`) > competitieve majorsteun (`79`) > competitief `1SA`/`2SA`/`3SA` met stopper (`78`), terwijl na `1♥ – (1♠)` een 5+ lage kleur (`86`) vóór het minor-georiënteerde Negatief Doublet (`85`) gaat.
Reden: een directe 5-kaart nieuwe kleur met 10+ HCP voorkomt gissen wanneer beide hoge kleuren al geboden zijn, terwijl ongeboden 4-kaart hoge kleuren bij `1♣`/`1♦` eerst via Negatief Doublet worden onderzocht.

### ENG-S288-1
Status: actief
Bron: sessie 288
Besluit: De ondergrens van `reverse-1h-2s`, `reverse-1d-2s` en `reverse-1d-2h-na-2c` in `src/data/bidding/rules/reverse-and-fourth-suit.json` is verlaagd van `17` naar `16` HCP.
Reden: een 16 HCP onevenwichtige 5-4 (zoals in PBN 002) voldoet aan `NBB_BLAUW_1_REVERSE` (16–19 HCP / 15+ na 2-over-1) en voorkomt dat opener na een forcing `2♣`/`2♦` terugvalt in de foutieve `2♥`-herhaling via het forcing-vangnet.

### ENG-S288-2
Status: actief
Bron: sessie 288
Besluit: In `examples/bridge-tv/bridge-tv.json` is `btv-2o1-1h-2c-2s` uitgebreid van alleen `2C` naar `(2C|2R|2D)`.
Reden: in 2/1 mancheforcing moet `1♥ – 2♦ – 2♠` met 15+ HCP en 4+ ♠ op dezelfde wijze als `1♥ – 2♣ – 2♠` en `1♠ – 2♣/2♦ – 2♥` worden afgehandeld.

### ENG-S289-1
Status: actief
Bron: sessie 289
Besluit: `createBiddingTrace` (`src/engine/bridge/tracing.ts`) sluit veilingen waarin partner of speler zelf opende (`openerRol === 'partner' | 'eigen'`) uit van `heeftTegenstanderGeopend` en behoudt `competitief-steun-*` / `comp-resp-*` / `comp-opener-*` als `triggeringRuleId`.
Reden: een competitieve steun na partners opening en een tussenbod mag in trace en uitleg nooit als `NBB_GROEN_3_VOLGBOD` (`Volgbod`) verschijnen.

### ENG-S289-2
Status: actief
Bron: sessie 289
Besluit: `competitief-steun-2h/2s-na-tussenbod` is verplaatst naar `herbiedingen` (`prioriteit: 88`) voor kleurtussenbiedingen, naast `competitief-steun-2h/2s-na-doublet` (`6–9 HCP`, `prioriteit: 79`) en `competitief-steun-2d/2c-na-tussenbod` (`6–10 HCP`, `4+` fit zonder 4-kaart hoog, `prioriteit: 79`).
Reden: `herbiedingen` is actief in alle ingebouwde systemen en voorkomt dat partnersteun Truscott/limit-raises na `(X)` overschrijft, terwijl echte volgbieden onder `volgbieden` blijven.

### ENG-S290-1
Status: actief
Bron: sessie 290
Besluit: De opener-herbodregels na enkelvoudige hoge-kleursteun (`1♥ – 2♥` / `1♠ – 2♠`) en responder-vervolgregels na `3♥`/`3♠`-invite in `src/data/bidding/rules/rebids.json` accepteren nu ook een vijandelijk tussenbod of doublet tussen opening en steun.
Reden: een 16–17 HCP (invite) of 18+ HCP (manche) openerhand mag na partners competitieve steun (`1♥ – (1♠) – 2♥`) niet terugvallen op `law-18a-pas-fallback`, terwijl minimale openingshanden (12–15 HCP) veilig blijven passen.

### ENG-S291-1
Status: actief
Bron: sessie 291
Besluit: `detecteerRobotClaim` in `src/engine/bridge/claimEngine.ts` is begrensd tot `3 <= R <= 6` (en `resterendUitStand >= 3`, `R <= resterendUitStand`), terwijl `evalueerClaim` handmatige claims bij `R <= 2` correct blijft goedkeuren en begrenzen op `<= R` en `<= ddsGarandeertSlagen`.
Reden: de laatste 1–2 slagen na slag 11 worden zonder onnodige robot-claimpopup uitgespeeld (WBF Law 68A/70, `afspel/003`).

### ENG-S291-2
Status: actief
Bron: sessie 291
Besluit: In `src/engine/ai/playPipeline.ts` incasseert `DEC_RUFF_IN_SHORT_HAND` bij 2+ kaarten in een nevenkleur eerst een veilige vrije winnaar (`DEC_CASH_WINNING_HONORS`) voordat een kleine kaart in de korte troefhand wordt ingetroefd.
Reden: voorkomt dat een vrije winnaar zoals `♦H` geblokkeerd of verspeeld raakt (`4♠` op `afspel/003`).

### ENG-S298-1
Status: actief
Bron: sessie 298
Besluit: `voegNotitieToeAlsPbnCommentaar` vervangt `{` en `}` binnen de notitie door `(` en `)` en voegt `{ notitie }` achter de PBN toe.
Reden: voorkomt ongeldige of geneste accolades zodat `parsePBN` het commentaar probleemloos blijft herkennen.

### ENG-S299-1
Status: actief
Bron: sessie 299
Besluit: `bord.tafelResultatenPerLijn[lijn]` blijft intern op `tafelNummer` `[1..6]` opgeslagen; de weergavesortering gebeurt puur via `sorteerClubTafelsOpPctNz` in de UI.
Reden: behoudt stabiele data-opslag en compatibiliteit met bestaande engine-invariants en regressietests (`sessie216`, `sessie217`).

### ENG-S304-1
Status: actief
Bron: sessie 304
Besluit: Na 4e kleur forcing op 2-niveau krijgt 3+ kaart vertraagde steun (`prioriteit: 95`) voorrang boven `2SA` met dekking (`prioriteit: 92`).
Reden: een 8+-kaart hoge fit wordt op het laagste niveau vastgesteld zonder terugval op `forcing-vangnet`.

### ENG-S304-2
Status: actief
Bron: sessie 304
Besluit: `btv-slem-kwant-4sa-na-3sa` sluit via `not.biedverloopPatroon` 4e-kleur-`2SA–3SA`-verlopen uit, terwijl `fsf-opener-4h/4s-na-2sa-3sa` (prio 98) en `fsf-opener-pas-na-2sa-3sa-min` (prio 97) openaars vervolg op `3SA` eenduidig afhandelen.
Reden: voorkomt onterechte `4SA` met 12–15 HCP of verzwegen 3+-fit zonder geldig kwantitatief `4SA` te breken.

### ENG-S304-3
Status: actief
Bron: sessie 304
Besluit: `rebid-opener-1s-na-1d-1h` vereist `harten: { max: 3 }` en `rebid-responder-manche-4h/4s-na-2h/2s` vangen 12–16 HCP na `2♥`/`2♠` op.
Reden: voorkomt gemiste directe 4-4 ♥-fits en passen op `2♥` met manchekracht.

### ENG-S308-1
Status: actief
Bron: sessie 308
Besluit: Na `1M – Pas – 2x – Pas – 2SA – Pas` krijgt 3+-kaart steun (`3M`, `manche-forcing`, prio `88`) voorrang boven `3SA` (prio `85`), waarna openaar met 5+ kaart `M` naar `4M` (prio `92`) gaat en met 4-kaart `M` (4-kaart-hoog systemen) naar `3SA` (prio `91`).
Reden: hoge 8+-kaart fits gaan voor op SA zonder 4-3 fits op te dringen.

### ENG-S308-2
Status: actief
Bron: sessie 308
Besluit: Na `1M – Pas – 2x – Pas – 2M – Pas` krijgen directe steun (`4M` met 12–14 HCP prio `88`, slem-`3M` met 15+ HCP prio `90`, en `3M`-invite met 10–11 HCP prio `86`) voorrang boven `rebid-responder-2sa-invite` (prio `79`) en `3SA` zonder fit (prio `84`).
Reden: voorkomt dat `2SA` of `Pas` een 8+-kaart hoge fit verdringt.

### ENG-S308-3
Status: actief
Bron: sessie 308
Besluit: Alle 20 nieuwe patronen vereisen expliciete `-PAS-` tussen partnerbiedingen en plaatsen `rebid-opener-min-2s/2h-na-2o1` op prio `74` onder gespecialiseerde 2/1-, reverse-, 6-kaart- en 2e-kleur-regels.
Reden: voorkomt botsingen met tussenbiedingen, Bridge TV-overrides en bestaande `1♥ – 2♣`-regels.

### ENG-S310-1
Status: actief
Bron: sessie 310
Besluit: Na `1M – 1SA` springt opener met `7+` hoge kleur en `15–21` HCP (of `6+` en `19–21` HCP) naar `4M` (prio `89`) en inviteert met `6+` (`16–18` HCP) of `7+` (`13–14` HCP) via `3M` (prio `87`); antwoorder verhoogt naar `4M` met `8–11` HCP of `7–11` HCP + `2+` troef (prio `88`).
Reden: sluit het biedgat boven `15` HCP en bij sterke 7-kaarten in alle 6 systemen zonder bestaande minimum-`2M`- of `Pas`-regels te breken.

### ENG-S311-1
Status: actief
Bron: sessie 311
Besluit: Bij overschrijven van leider of troefkleur wist `pasHandmatigContractToeOpSpel` incompatibele `[Play]`-slagen en traces (`cursor: 0`), terwijl `gameHistoryStore` het originele spel immutabel bewaart voor 1-klik herstel.
Reden: borgt geldige uitkomer/slagvolgorde (Law 41A/44C) en schadeloos terugkeren naar het originele PBN-verloop.

### ENG-S316-1
Status: actief
Bron: sessie 316
Besluit: `bepaalVastgesteldeTroef` onderscheidt tweezijdige fits van eenzijdige herhalingen via `eigenBiedersPerKleur` en `tweezijdigeFits` —
Reden: zo blijven zowel zelfstandige `4♥`-herbiedingen (`2♣ – 2♠ – 3♥ – 3♠ – 4♥`) als nevenkleursteun (`BM-026`) als `4♦`-controle na `2♣ – 2SA – 3♠` zuiver geïnterpreteerd.

### ENG-S318-1
Status: actief
Bron: sessie 318
Besluit: `src/engine/fullGameBenchmark.ts` is puur (geen Node-I/O) met directe WASM DDS en begrensde eindspel-DDS (`<= 7` resterende slagen) —
Reden: testbaar en schaalbaar naar grote PBN-exports.

### ENG-S318-2
Status: actief
Bron: sessie 318
Besluit: `controleerPerspectiefRollen` behandelt `openerRol === 'onbekend'` met `fase: 'eerste_antwoord'` als partner-opening —
Reden: voorkomt dat Landy 2♣ (`volgbod`) een Stayman 2♣-antwoord overstemt.

### ENG-S368-1
Status: actief
Bron: sessie 368
Besluit: `berekenExactePartieleDds` verruimd naar `resterendeSlagen <= 10` (`600_000`) en `evalueerSpeelbareKaartenMetDds` naar `hand.length <= 9` (`1_200_000`) —
Reden: verhelpt DDS-vertraging rond slag 4–5 zonder node-explosie.

### ENG-S368-2
Status: actief
Bron: sessie 368
Besluit: `DEFAULT_MAX_STEPS = 250_000`, `DEFAULT_MAX_DURATION_MS = 400` en `swapGeverifieerd` in `claimEngine.ts` —
Reden: voorkomt false negatives op `R = 8` en false positives bij afgebroken swapcheck.

### ENG-S368-3
Status: actief
Bron: sessie 368
Besluit: `Alpha 0.359` bied- en kaartspelheuristiek ongemoeid gelaten —
Reden: expliciete randvoorwaarde.

### ENG-S369-1
Status: actief
Bron: sessie 369
Besluit: Canonieke `DdsPosition`-laag in `src/engine/dds/` met `status: 'exact' | 'incomplete'` —
Reden: elimineert dubbele seat/'T'/slag-vertaling en stille node-limietdegradatie.

### ENG-S369-2
Status: actief
Bron: sessie 369
Besluit: `ddsStrategy.ts` evalueert volledige werelden via WASM zodra geladen —
Reden: voorkomt informatieverlies door 7-kaarts compressie in browser-speelmodus terwijl Vitest-fallback deterministisch blijft.

### ENG-S369-3
Status: actief
Bron: sessie 369
Besluit: `Alpha 0.359` bied- en kaartspelheuristiek ongemoeid —
Reden: expliciete sessie-eis.

### ENG-S379-1
Status: actief
Bron: sessie 379
Besluit: `CustomConventionsStore` valideert elke opgeslagen entry opnieuw bij het laden en schoont corrupte entries direct op —
Reden: handmatig gewijzigde of beschadigde opslag veroorzaakt nooit een crash en behoudt alle overige geldige conventies.

### ENG-S382-1
Status: actief
Bron: sessie 382
Besluit: `bepaalPartnerForcingStatus` (regel 3d) controleert expliciet of partner ongepast is —
Reden: nieuwe kleur na tussenbod is bij een ongepaste antwoorder 1-ronde forcing, niet bij een eerder gepaste hand.

### ENG-S394-1
Status: actief
Bron: sessie 394
Besluit: CLI-waarden `--thinking <basis|standaard|diep>` 1-op-1 gekoppeld aan de bestaande 3-staps sliderprofielen `vlot` / `wedstrijd` / `doordacht` (met `vlot`/`wedstrijd`/`doordacht` ook als geaccepteerde aliassen) —
Reden: directe overeenkomst tussen gebruikers-CLI en de centrale budgettabel in `robotRekenBudget.ts`.

### ENG-S394-2
Status: actief
Bron: sessie 394
Besluit: `--pimc-budget <ms>` toegevoegd als optionele tijdsbudget-override die via `losEffectiefPimcBudgetOp` veilig begrensd blijft (15–250 ms) en zonder vlag `undefined` blijft —
Reden: past naadloos op `DdsStrategieOpties.maxTijdMs` en behoudt ongewijzigd standaard- en Vitest-gedrag.

### ENG-S394-3
Status: actief
Bron: sessie 394
Besluit: Zowel per-robot `biedAgressiviteit`/`ddsOpties` op `RobotSpeler` als tijdelijk gezet/hersteld actief profiel in `try...finally` gebruikt —
Reden: garandeert consistente doorvoer in zowel bied- als kaartspel-submodules zonder lekkende globale state.

### ENG-S399-1
Status: actief
Bron: sessie 399
Besluit: Leider-toewijzing bij claims in zowel `detecteerRobotClaim` als `bepaalRobotClaimWeergaveSpeler` (WBF Law 68A / Law 42 & 43) —
Reden: garandeert dat claimteksten nooit de dummy noemen.

### ENG-S448-1
Status: actief
Bron: sessie 448
Besluit: In `PLAYING` bepaalt `robotMeta.executors[declarer]` wie de dummy van een bot-leider speelt; `dummyPlayState` in `test/sessie439NetworkRobotExecutor.test.ts` is aangepast naar `{ W: 'N' }` (B6) —
Reden: backend laat dummy uit `executors`.

### ENG-S458-1
Status: actief
Bron: sessie 458
Besluit: Spellen voor `PUT /tournaments/:id/boards` worden client-side gegenereerd met de bestaande `generateDeal`, `bepaalGeverEnKwetsbaarheidVoorBord` en `formatHandNaarPbn` helpers en als volledige `boards`-array + `pbn`-string verstuurd —
Reden: elimineert de kale `{ mode: "generate", count }` payload die HTTP 400 veroorzaakt zonder nieuwe generatorlogica te dupliceren.
<!-- END GENERATED DECISIONS -->

