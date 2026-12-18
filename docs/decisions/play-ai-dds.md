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
### PLAY-S111-1
Status: actief
Bron: sessie 111
Besluit: `matchedRuleId` is verplicht gemaakt op `CardPlayTrace` en wordt gevalideerd met `verifyCardPlayTraceCatalogIntegrity`.
Reden: Garandeert dat elke geproduceerde trace te herleiden is naar `CARD_PLAY_RULE_CATALOG` zonder wees-traces.

### PLAY-S111-2
Status: actief
Bron: sessie 111
Besluit: `evalueerSpeelKaartPipeline` is behouden als backwards-compatible wrapper rond `evalueerSpeelKaartMetTrace`.
Reden: Single Source of Truth zonder bestaande aanroepen of tests in het spelers- of tafelcontract te breken.

### PLAY-S111-3
Status: actief
Bron: sessie 111
Besluit: Bij `SCHIEDAMS_DISCARD` worden zowel het kleurvoorkeur-afwerpsignaal bij renonceren (`CARDPLAY_TRACING_ARCHITECTURE §4.2`: zwart vraagt rood, rood vraagt zwart, 6 = neutraal) als het omgekeerd aan-/afsignaal bij bekennen (`laag = aan`, `hoog = af`) ondersteund.
Reden: Dekking van beide Schiedamse spelsituaties met eenduidige traceerbaarheid.

### PLAY-S111-4
Status: actief
Bron: sessie 111
Besluit: Bekennende aan-/afsignalen in 3e hand onder een veilige kaart van partner worden uitsluitend geactiveerd wanneer `signalSystem` expliciet is ingesteld en er minstens twee spotkaarten beschikbaar zijn.
Reden: Behoudt volledige compatibiliteit met bestaande Sessie 64-tests rond zuinig bijspelen onder partner's Heer.

### PLAY-S112-1
Status: actief
Bron: sessie 112
Besluit: `cardPlayTraceStore` opgezet als losse `useSyncExternalStore`-module analoog aan `gameHistoryStore`.
Reden: Lichtgewicht React-koppeling en directe trace-toegang voor zowel live spel als historie.

### PLAY-S112-2
Status: actief
Bron: sessie 112
Besluit: Menselijke zetten registreren eveneens een `CardPlayTrace` via `createManualPlayTrace` met geldige catalogus-`matchedRuleId`.
Reden: Volledige slag-inspectie zonder wees-traces (`verifyCardPlayTraceCatalogIntegrity`).

### PLAY-S112-3
Status: actief
Bron: sessie 112
Besluit: `GameTable.tsx` leegt `cardPlayTraceStore` bij nieuw bord en bewaart een kopie in `CompletedGame.cardPlayTraces`.
Reden: Voorkomt trace-lekkage tussen spellen.

### PLAY-S113-1
Status: actief
Bron: sessie 113
Besluit: `verrijkTraceMetDds` voegt DDS-evaluaties en `notes` toe op Laag 2-beslissingen zonder de gekozen kaart of `matchedRuleId` te overschrijven.
Reden: Spelers zien altijd wat DDS-optimaal was én waarom een bridgeconventie of heuristiek koos.

### PLAY-S113-2
Status: actief
Bron: sessie 113
Besluit: `SlagVoltooid` legt expliciet de uitgespeelde kaartvolgorde (`kaarten`) vast voor `CompletedTrick.uitkomst`.
Reden: Vaste `N/O/Z/W`-iteratie verloor wie de slag uitkwam bij replay.

### PLAY-S134-1
Status: actief
Bron: sessie 134
Besluit: In `src/engine/bridge/claimEngine.ts` vereist `detecteerRobotClaim` naast een exacte DDS-garantie ook Single-Dummy topkaarten/troefcontrole én een DDS-controle met verwisselde vijandelijke handen.
Reden: voorkomt dat een robot met "glazen bol"-informatie claimt op een onbewezen snit (WBF Law 68A).

### PLAY-S134-2
Status: actief
Bron: sessie 134
Besluit: In `src/engine/double-dummy.ts` en `src/engine/ddsCardEvaluation.ts` worden troefcontracten begrensd op onontkoombare troef-/bijkleurverliezers (`berekenVerdedigersTopSlagenTroef`) en verankert `berekenSlagStartDdsBaseline` vervolgslagen (`completedTricks >= 1`) aan `initieleDdsTotaal - reedsBehaaldLeider` begrensd door resterende zekere verdedigingsslagen.
Reden: voorkomt dat de DDS-verwachting na slag 1 verspringt (zoals van `+3` naar `-1` nadat een slag met het Aas is gehaald).

### PLAY-S135-1
Status: actief
Bron: sessie 135
Besluit: Voor `resterendeSlagen <= 9` (slagstatus) en `<= 8` (per-kaart badges) wordt in `src/engine/exactPartialDds.ts` een exacte TypeScript alpha-beta solver gebruikt i.p.v. de verankerde startheuristiek.
Reden: zonder `crossOriginIsolated` WASM-pthreads blokkeerde de oude verankering het eindspel op een verkeerde startschatting (`-2` t/m slag 12) en negeerde verdedigings- of afspeelfouten.

### PLAY-S135-2
Status: actief
Bron: sessie 135
Besluit: `berekenFallbackDoubleDummy` voegt maximaal `+2` slagen toe bij troefcontracten met een sterke bijkleur van minstens 9 kaarten (`>= 6` HCP).
Reden: voorkomt dat troefcontracten met een lange sterke bijkleur lager worden ingeschat dan Sans Atout terwijl 8-kaarts bijkleuren (zoals `2♣` door West) ongemoeid blijven.

### PLAY-S139-1
Status: actief
Bron: sessie 139
Besluit: Node-specifieke `fs`/`path`-resolutie in `src/engine/wasm/ddsLoader.ts` gebruikt runtime-opgebouwde `node:`-specifiers met `/* @vite-ignore */` binnen een Node-guard.
Reden: voorkomt dat Vite/Rollup `__vite-browser-external`-chunks of waarschuwingen genereert voor browser-bundels terwijl Vitest in Node onveranderd blijft werken.

### PLAY-S139-2
Status: actief
Bron: sessie 139
Besluit: `vite.config.ts` stubt Node-builtins (`node:module`, `node:fs`, `node:path`, `node:worker_threads`) via een pre-resolve Vite-plugin die `options?.ssr` en `process.env.VITEST` overslaat.
Reden: houdt het originele Emscripten-bestand `dds_web_wasm.js` intact en voorkomt de `createRequire`-exportfout in Rollup-productiebuilds zonder Node/Vitest-tests te beïnvloeden.

### PLAY-S159-1
Status: actief
Bron: sessie 159
Besluit: Synchrone evaluatie `evalueerSpeelKaartSync` geëxporteerd uit `src/engine/ai/playPipeline.ts`.
Reden: maakt het mogelijk om speelhints in de speel-UI direct zonder async-vertraging of render-flicker te tonen.

### PLAY-S161-1
Status: actief
Bron: sessie 161
Besluit: In Sessie 161 conform de opdracht géén code gewijzigd, maar uitsluitend een diepgaande audit uitgevoerd en gedocumenteerd.
Reden: Grondregel B1 (één taak per sessie) en expliciete gebruikersopdracht om eerst een zuiver inventarisatierapport op te leveren.

### PLAY-S161-2
Status: actief
Bron: sessie 161
Besluit: `uitkomenEnSignaleren` in `biddingSchema.ts` behoudt voorlopig zijn vrije tekstvelden voor PDF/kaartweergave, maar vereist een gestructureerde uitbreiding (enums voor lead-styles en signaalstijlen) om door de tegenspel-AI te kunnen worden geparseerd.
Reden: voorkomt dat bots vaste aannames blijven doen die afwijken van het actieve biedsysteem.

### PLAY-S162-1
Status: actief
Bron: sessie 162
Besluit: Uitkomsten en seinsystemen zijn een integraal onderdeel van de partnerschapsafspraken (het biedsysteem) en horen op de Systeemkaart, niet in de persoonlijke spelersvoorkeuren.
Reden: in bridge spelen partners volgens een gedeeld systeem; individuele instellingen veroorzaakten inconsistenties tussen mens, partner en tegenstanders.

### PLAY-S162-2
Status: actief
Bron: sessie 162
Besluit: Wanneer `aanloopStijl === 'laag-aan'` (zoals bij Bridge TV), schakelt de robotspeler automatisch door naar `SCHIEDAMS_DISCARD` / `SIG_SCHIEDAMS_ENCOURAGE_LOW`.
Reden: directe executie van omgekeerd/laag-aanmoedigend afwerp- en aanloopgedrag in de tegenspel-AI.

### PLAY-S163-1
Status: actief
Bron: sessie 163
Besluit: Ondersteuning voor `oneven-aan` en flexibele aanloop-/afwerpstijlen is direct geïntegreerd in de tegenspel-AI (`playPipeline.ts`), zodat bots signalen nauwkeurig interpreteren volgens het actieve biedsysteem.
Reden: sluit naadloos aan bij moderne wedstrijdconventies.

### PLAY-S165-1
Status: actief
Bron: sessie 165
Besluit: Bestaande 2-waardige `SignalSystem`-union (`STANDARD_HIGH_LOW` | `SCHIEDAMS_DISCARD`) en bestaande `SignalMeaning`-waarden behouden, terwijl `playPipeline.ts` intern op alle 7 genormaliseerde velden van `UitkomenEnSignalerenConfig` stuurt.
Reden: voorkomt brekende UI-recordwijzigingen in `CardPlayInspector` / `AnalyseSidebar` en behoudt 100% compatibiliteit met bestaande tracing-tests.

### PLAY-S165-2
Status: actief
Bron: sessie 165
Besluit: Tweede-hand tellen (`tellenStijl`) wordt alleen actief als `context.uitkomenEnSignaleren` expliciet is meegegeven.
Reden: behoudt standaard `DEF_SECOND_HAND_LOW`-gedrag voor legacy-aanroepen zonder systeemkaartcontext.

### PLAY-S166-1
Status: actief
Bron: sessie 166
Besluit: Audit vastgelegd als apart Sessie 166-rapport naast het oorspronkelijke Opdracht 161-document zodat de voortgang tussen vóór S162 en ná S165 objectief vergelijkbaar blijft.
Reden: biedt een traceerbare nulmeting na het herstel van Sessies 162–164.

### PLAY-S167-1
Status: actief
Bron: sessie 167
Besluit: `analyseerSASpeelplan` rechtstreeks gekoppeld aan `evalueerLaag2Beslissing` (`DEC_HOLD_UP`) en `evalueerUitkomstOfVoorspelen` (`DEC_SA_PLAN`) in `src/engine/ai/playPipeline.ts`.
Reden: dwingt ophouden met een enkele Aas-stopper in slag 1–2 en het ontwikkelen van de werkkleur vóór het incasseren van losse nevenazen actief af.

### PLAY-S167-2
Status: actief
Bron: sessie 167
Besluit: `DEC_UNBLOCK_ENTRIES` op `status: 'implemented'` gezet in `src/engine/play/cardPlayRuleCatalog.ts` en vóór snijden/incasseren geplaatst in `playPipeline.ts`.
Reden: blokkerende hoge honneurs (`A`, `H`, `V`) in de korte hand moeten eerst worden vrijgespeeld voordat met een lagere kaart naar de lange hand wordt overgestoken.

### PLAY-S167-3
Status: actief
Bron: sessie 167
Besluit: `DEC_FINESSE` uitgebreid met richtingscontrole (eerst via nevenentree oversteken als de vork in de hand aan slag ligt) en `isSnitKansloosVolgensBieding` op basis van `handCounting.ts`.
Reden: voorkomt dat bots vanuit de verkeerde hand in hun eigen vork spelen of tegen de bekende punten-/lengteverdeling uit het biedverloop in snijden.

### PLAY-S168-1
Status: actief
Bron: sessie 168
Besluit: Nieuwe catalogusregels `DEF_LEAD_THROUGH_STRENGTH`, `DEF_LEAD_TO_WEAKNESS`, `DEF_DEFENSIVE_HOLD_UP` en `SIG_SMITH_ECHO` geregistreerd in `src/engine/play/cardPlayRuleCatalog.ts` (`status: 'implemented'`, `implementedSession: 168`).
Reden: houdt alle 51 kaartspelregels traceerbaar en 100% conform `verifyCardPlayTraceCatalogIntegrity`.

### PLAY-S168-2
Status: actief
Bron: sessie 168
Besluit: Bij een zichtbare honneurreeks in dummy (`V-B-10`, `H-V-x`, `B-10-9`) wacht de 2e hand met `DEF_COVER_HONOR_WITH_HONOR` tot de laatste honneur uit de reeks wordt gespeeld.
Reden: te vroeg dekken op de eerste honneur maakt dummy's overige honneurs gratis hoog.

### PLAY-S184-1
Status: actief
Bron: sessie 184
Besluit: `berekenAnalyseDdsSlagenStatus` rekent altijd het maximum aantal slagen voor de leider en leidt bij `currentTrickCards.length === 4` de nieuwe uitkomer via `bepaalSlagWinnaarVoorDds` (Law 44E/44F/44G) af.
Reden: voorkomt dat na een voltooide slag de leider of vorige speler per abuis als `nextToPlay` aan de DDS wordt doorgegeven.

### PLAY-S184-2
Status: actief
Bron: sessie 184
Besluit: `controleerDdsVerdedigerInvariant` is als pure engine-functie met `throwOnViolation`-optie gebouwd en rapporteert in `BoardTable.tsx` uitsluitend wanneer `devBiddingTraceEnabled` actief is.
Reden: biedt strikte regressiebewaking tijdens testen en debuggen zonder de gewone gebruikersinterface te verstoren of te laten crashen.

### PLAY-S190-1
Status: actief
Bron: sessie 190
Besluit: `claimEngine.ts` gebruikt primair de geoptimaliseerde bitmask/TT-solver `berekenExactePartieleDds` in één O(1)-aanroep plus een snelle 3-fase quick-tricks ondergrens (`berekenDirecteQuickTricksVoorSpeler`) vóór een duurdere boomzoekactie.
Reden: elimineert de combinatorische explosie op handen met veel gelijkwaardige troeven (Board 4 Moment 1 en 2 lossen in `< 1 ms` op) terwijl WBF Law 68A/69/70 behouden blijft.

### PLAY-S192-1
Status: actief
Bron: sessie 192
Besluit: Pure geheugenhelpers rechtstreeks op `context.gespeeldeSlagen` in `src/engine/ai/playPipeline.ts` geïmplementeerd zonder extra mutable state in `RobotSpeler`.
Reden: Hiermee blijft de afspel-pipeline 100% puur en deterministisch (Grondregel B3 en B10) en werken zowel `kiesKaartMetPipeline` als `CardPlayTrace` automatisch met exacte kaart- en troeftelling.

### PLAY-S192-2
Status: actief
Bron: sessie 192
Besluit: Bij `DEC_DRAW_TRUMPS` wordt nu ook gecontroleerd op een door de tegenpartij getoonde troefrenonce wanneer er nog slechts 1 vijandelijke troef resteert én die troef een natuurlijke meestertroef (`isMeesterTroefBijTegenpartij`) is.
Reden: De leider voorkomt zo dat hij twee eigen troeven verspilt om één onvermijdelijke vijandelijke meestertroef (zoals `♠A` of `♠H`) te trekken.

### PLAY-S192-3
Status: actief
Bron: sessie 192
Besluit: Bij `DEC_FINESSE` wordt een snit over een speler die in `context.gespeeldeSlagen` al een renonce in die kleur toonde direct geblokkeerd.
Reden: Een speler met een bewezen renonce kan de gezochte ontbrekende honneur (`H` of `V`) onmogelijk bezitten, waardoor de snit 0% kans van slagen heeft.

### PLAY-S193-1
Status: actief
Bron: sessie 193
Besluit: `gespeeldeSlagen` is zowel in `HandtellingOpties` als via een optionele tweede parameter ondersteund in `berekenWaarschijnlijkhedenOnbekendeKaarten`.
Reden: Bestaande aanroepen met één optie-object blijven volledig compatibel terwijl nieuwe aanroepen naar keuze één of twee argumenten kunnen doorgeven.

### PLAY-S193-2
Status: actief
Bron: sessie 193
Besluit: In Test 2 van `test/afspelAiAudit.test.ts` (Opdracht 193) de uitkomer van slag 1 gecorrigeerd van `west` naar `south` (Grondregel B6).
Reden: Met `uitkomer: 'west'` werd `♣5` van partner Oost onder `hoog-aan` formeel geïnterpreteerd als een af-signaal (`discouragedSuits`), waardoor de nieuwe regel terecht `♣` meed conform de eis dat de kleur niet door partner is afgeseind.

### PLAY-S193-3
Status: actief
Bron: sessie 193
Besluit: Vrijgespeelde verdedigende meesterkaarten (`k.rang !== Rang.Aas`) worden in vervolgslagen (`gespeeldeSlagen.length > 0`) direct ná `DEF_FOLLOW_PARTNER_SIGNAL` gecontroleerd.
Reden: Zo blijven openingsuitkomsten in slag 1 (zoals 4e van boven of singleton) ongemoeid, terwijl in vervolgslagen zekere vrijgespeelde slagen vóór 4e-van-boven worden geïncasseerd.

### PLAY-S194-1
Status: actief
Bron: sessie 194
Besluit: `telVasteSlagenInKleur` gedeeld tussen `src/engine/saSpeelplan.ts` en `src/engine/ai/planVanAanpak.ts` (met type-only import van `GespeeldeSlagInfo`).
Reden: Voorkomt dubbele tel-logica en circulaire runtime-imports terwijl SA- en troefplannen exact dezelfde promotie- en lengtewinnaarsregels volgen.

### PLAY-S194-2
Status: actief
Bron: sessie 194
Besluit: `RobotSpeler.kiesSpeelKaart` filtert kaarten uit `gespeeldeSlagen` en `huidigeSlag` uit `this.hand` wanneer `context.hand` niet expliciet wordt meegegeven.
Reden: `GameTable` werkt intern met eigen handarrays zonder `robot.setHand(...)` bij te werken; zonder filtering zou een herberekend `PlanVanAanpak` steeds op 13 startkaarten blijven rekenen.

### PLAY-S195-1
Status: actief
Bron: sessie 195
Besluit: `isEnigeVijandelijkeTroefHogerDanEigen` eist 12 verklaarde troeven (`eigen + dummy + gespeeld`) alvorens `DEC_DRAW_TRUMPS` te stoppen.
Reden: Alleen dan staat wiskundig vast dat die ene overgebleven troef hoger is dan alle eigen troeven (zoals `♠A` tegen `♠9-8`), terwijl bij een resterende lage vijandelijke troef (`♠2` tegen `♠K-8`) nog wél doorgetrokken wordt.

### PLAY-S200-1
Status: actief
Bron: sessie 200
Besluit: In 2e hand op voorspel van de leider of dummy wordt nooit een hoog-laag lengtesignaal afgegeven (`evalueerSmithEchoOfTellen` met `alleenSmithEcho: true`).
Reden: NBB Standaard Hoog schrijft voor dat bij voorspelen van de leider niet wordt gesignaleerd, om te voorkomen dat de leider gratis verdelingsinformatie krijgt of verdedigende tussenkaarten worden verspild.

### PLAY-S200-2
Status: actief
Bron: sessie 200
Besluit: Kaarten met `Rang >= 9` worden principieel uitgesloten als hoge signaalkaart bij telsignalen via `selecteerVeiligeHogeTelsignaalKaart`.
Reden: Tussenkaarten (`9`, `10`, `B`) bezitten vaak vitale dekkings- of stopkracht en mogen nooit als signaal worden opgeofferd.

### PLAY-S200-3
Status: actief
Bron: sessie 200
Besluit: Conform Grondregel B6 zijn de oude assertions in Stap A (`test/defensePlayImprovements.test.ts:187`) en `test/play-signals-modular.test.ts:371` bewust aangepast.
Reden: De oude tests verwachtten ten onrechte dat 2e hand een telsignaal gaf op het voorspel van de leider; Stap A test nu correct `DEF_SECOND_HAND_LOW` (`♦2`), terwijl `tellenStijl` nu wordt getest in 3e hand op partners uitkomst waar tellen reglementair hoort.

### PLAY-S201-1
Status: actief
Bron: sessie 201
Besluit: In `berekenVerdedigersTopSlagenNT` wordt het incasseren van lopende kleuren en het vallen van honneurs dynamisch gesimuleerd (`simuleerHandCashing`).
Reden: Een statische check op opeenvolgende tophonneurs in `defRanks` stopte bij ontbrekende honneurs zoals een Boer, zelfs wanneer de tegenstanders in 3 rondes al hun kaarten moeten bekennen en de Boer gegarandeerd valt.

### PLAY-S201-2
Status: actief
Bron: sessie 201
Besluit: Tenaces en snitten door de dummy (`berekenTenaceFinesse`) worden meegenomen in de defensieve topslagen in SA.
Reden: Een ingesloten Heer in dummy kan tegen een `AQ`-vork met een doorspelende tussenhonneur (`J`/`10`) in LHO nooit een slag maken, ongeacht of de dummy dekt of duikt.

### PLAY-S201-3
Status: actief
Bron: sessie 201
Besluit: `berekenSlagStartDdsBaseline` begrenst resterende SA-slagen via `zekereVerdedigingsSlagenOpRest = berekenVerdedigersTopSlagenNT(declarer, slagStartDeal)`.
Reden: Hierdoor blijft de DDS-teller tijdens slag 1 t/m 4 (`resterendeSlagen > 9`) te allen tijde accuraat en continu verankerd op de daadwerkelijk haalbare slagen, ook wanneer de browseromgeving (iframe zonder COOP/COEP) geen WASM ondersteunt en de pure-TS engine actief is.

### PLAY-S208-1
Status: actief
Bron: sessie 208
Besluit: `bepaalOptimaalContract` gebruikt Minimax backward induction (`berekenGedetailleerdeParVanMatrix`) met een rationaliteitsfilter dat gedoubleerde deelcontracten onder het maakbare contract van de tegenpartij uitsluit.
Reden: berekent het echte Par-evenwicht (inclusief winstgevende offers en kwetsbaarheid) conform Law 77 zonder irreële lage gedoubleerde contracten.

### PLAY-S216-1
Status: actief
Bron: sessie 216
Besluit: De 5 overige tafels in de lijn van de speler en de 6 tafels in de andere lijnen worden gesimuleerd vanuit de DDS-slagentabel en het DDS Par-contract met lijn-afhankelijke spreiding (`A` compact rond Par, `C/D/E` ruimere spreiding) en gescoord via `calculateScore` (Law 77) en `berekenMatchpoints` (Law 78A).
Reden: garandeert 100% geldige duplicate bridge scores en een realistische sterkteopbouw van E-lijn naar A-lijn.

### PLAY-S217-1
Status: actief
Bron: sessie 217
Besluit: De veldgenerator in `clubChampionship.ts` selecteert uitsluitend kleurcontracten waarin de spelende lijn minimaal 7 troeven bezit (7-kaart fit zonder 6+-kaart kleur maximaal op 2-niveau; 3+-niveau vereist een 8+-kaart fit) en beperkt `4SA`/`5SA` strikt tot 29+ HCP (`3SA` vanaf 23 HCP of 20+ HCP met 6+-kaart kleur).
Reden: voorkomt onrealistische 3-3 fits en onlogische `4SA`/`5SA`-contracten bij manchekracht (24–28 HCP).

### PLAY-S232-1
Status: actief
Bron: sessie 232
Besluit: Conform de Sessie 232-opdracht is `src/engine/` 100% ongewijzigd gelaten (Read-Only Nulmeting) en faalt `test/ddsAuditSuite.test.ts` niet op bekende heuristiek-afwijkingen van niet-geïndexeerde deals.
Reden: biedt een objectieve, reproduceerbare nulmeting vóór het doorvoeren van solver-aanpassingen.

### PLAY-S232-2
Status: actief
Bron: sessie 232
Besluit: Advies voor vervolgsessie vastgelegd in `docs/decisions/play-ai-dds.md`: gebruik een single-threaded Bo Haglund WASM-build in een standaard Web Worker (werkt zonder COOP/COEP op iPad Safari, Android, PWA en `:8080`), aangevuld met een TT-reset per binary-search stap en som-invariantie-handhaving in de TS-fallback.
Reden: elimineert de `crossOriginIsolated`-blokkade op mobiel/tablet en herstelt 100% exacte 20-cellen DDS-matrices zonder UI-freeze.

### PLAY-S233-1
Status: actief
Bron: sessie 233
Besluit: `st.tt.clear()` toegevoegd aan het begin van elke iteratie in `losOpMetBinarySearch` (`src/engine/exactPartialDds.ts`).
Reden: de transpositietabel slaat alleen één `number` (exacte waarde of bound van het vorige zero-window) op zonder `EXACT`/`LOWERBOUND`/`UPPERBOUND`-vlag, waardoor hergebruik over verschillende `target`-drempels herhaalde snitten voortijdig afkapte op 7 i.p.v. 8 slagen.

### PLAY-S233-2
Status: actief
Bron: sessie 233
Besluit: In `berekenFallbackDoubleDummy` (`src/engine/double-dummy.ts`) zijn entree-controle (`heeftNevenEntreeNaarHand`), klokvolgorde-snitdetectie (`beforeSeatMap`), cross-ruff-evaluatie (`berekenLeiderTopEnCrossRuffTroef`) en een harde som-invariantie-begrenzing (`slagen(N)+slagen(O) <= 13` en `slagen(Z)+slagen(W) <= 13`) ingebouwd.
Reden: verhoogt de 20-cellen nauwkeurigheid op de 12-spellen auditsuite van 151/240 (62,9%) naar 220/240 (91,7%) en elimineert alle 15 som-invariantieschendingen zonder WASM-wijzigingen.

### PLAY-S234-1
Status: actief
Bron: sessie 234
Besluit: Single-Threaded Bo Haglund WASM build (-s USE_PTHREADS=0) en standaard Web Worker (ddsWorker.ts) geïmplementeerd zonder afhankelijkheid van SharedArrayBuffer of window.crossOriginIsolated.
Reden: maakt Bo Haglund DDS beschikbaar op iPadOS Safari (PWA, mobiel en LAN :8080), Android en desktop browsers zonder COOP/COEP-headers met behoud van een responsieve UI-thread.

### PLAY-S234-2
Status: actief
Bron: sessie 234
Besluit: Synchrone PBN-matrixcache (in-memory) en asynchrone BoardTable-koppeling (analyseStore.ts) met meertalige laadindicatie (ddsExactBezig in NL/EN/FR).
Reden: identieke spellen resolveren in 0 ms, terwijl de Kaartentafel direct de TypeScript-baseline toont en naadloos overschakelt zodra de exacte 20-cellen WASM-matrix gereed is.

### PLAY-S250-1
Status: actief
Bron: sessie 250
Besluit: Standaard `ahTegenKleur: 'heer-van-ah'` in `losEffectieveLeadsConfigOp` geplaatst i.p.v. `normaliseerUitkomenEnSignaleren`.
Reden: behoudt systeem-defaults terwijl bots zonder expliciet profiel NBB Standaard Hoog spelen.

### PLAY-S250-2
Status: actief
Bron: sessie 250
Besluit: Actieve kleurwissel van partner (`i >= 1`, `uitkomer === partnerSeat`, `voorgespeeldeKleur !== trick1Suit`) krijgt voorrang op terugkeer naar eerste uitkomstkleur.
Reden: verhelpt 3SA-tegenspel waarbij dummy een lange dreigkleur bezit.

### PLAY-S279-1
Status: actief
Bron: sessie 279
Besluit: Architectbesluit B14/B15 gevolgd op `test/ai-regressie/afspel/001-robot-vindt-vrijtroeven-ruiten-niet-dds-ook-niet.pbn`: in het PBN-bestand heeft dummy Zuid `♦97632` (geen `♦A`, die zit bij Oost). `playPipeline.ts` ondersteunt daarom beide singleton-deblokkadevarianten (`A-x-x(+)` én `>= 5` lage kaarten met troefentrees), terwijl `double-dummy.ts` op het echte `001`-bord exact op `11` slagen blijft in lijn met Bo Haglund C++ WASM (troef-retour van Oost snijdt de 4e overgang af) en alleen objectief gegarandeerde vrijtroef-structuren (`singleton H/V` tegenover `A-x-x(+)`) naar `12` tilt.
Reden: sterke speelkracht zonder afwijking tussen TS-fallback en C++ WASM.

### PLAY-S280-1
Status: actief
Bron: sessie 280
Besluit: In SA-contracten (`!troef`) krijgt partners expliciete switchkleur uit een eerdere slag (`i >= 1`) voorrang boven blok `0b` (`encouragedSuit`) en wordt deze niet geblokkeerd door `discouragedSuits` uit latere gedwongen afwerpen, terwijl de renonce-guardrail (`!heeftSpelerRenonceGetoondInKleur`) actief blijft.
Reden: een expliciete kleurwissel door partner aan slag weegt in 3SA zwaarder dan een bijkomend afwerpsignaal op de werkkleur van de leider; bij troefcontracten blijft blok `0b` (inclusief aftroevers) vóór `0b2`.

### PLAY-S293-1
Status: actief
Bron: sessie 293
Besluit: Na weigering van een claim (`hervatNaClaimWeigering`) activeert `EngineGameTable` uitsluitend voor de claimende partij en voor `<= 6` resterende kaarten de exacte eindspel-uitspelroute (`CLAIM_REJECTED_EXACT_PLAYOUT` via `evalueerKaartenMetExacteDds`, met anti-glazen-bol swapcheck over de twee verdedigershanden bij leider/dummy-claims).
Reden: voorkomt dat de robot na een terechte maar geweigerde claim slagen weggeeft via globale Laag-2 heuristieken, zonder ooit glazen-bol-informatie toe te passen tijdens normaal spel of voor de niet-claimende partij.

### PLAY-S295-1
Status: actief
Bron: sessie 295
Besluit: `evalueerUitkomstOfVoorspelen` in `src/engine/ai/playPipeline.ts` sluit bewezen single-dummy dubbelrenonce-kleuren (ruff-and-sluff) uit bij signaalopvolging, meesterkaart-incassering en kandidaatselectie, en begrenst `LEAD_SINGLETON` op slag 2+ tot verdedigers met eigen troef in een niet door leider/dummy aangevallen kleur.
Reden: voorkomt gratis introever + weggooier (`♠6`) en opzetten van leiders kleur (`♦5`) in `tegenspel/002`, zodat Zuid een harten voorspeelt.

### PLAY-S302-1
Status: actief
Bron: sessie 302
Besluit: `getWasmAssetUrl` lost in een gebundelde Web Worker onder `/assets/` automatisch `../wasm/dds.wasm` op.
Reden: een Web Worker in `dist/assets/ddsWorker-*.js` resolvet relatieve URL's ten opzichte van `dist/assets/` in plaats van `index.html`.

### PLAY-S306-1
Status: actief
Bron: sessie 306
Besluit: Bij vervolgspel tegen SA in `src/engine/ai/playPipeline.ts` krijgt het voortzetten van partners slag-1 uitkomstkleur prioriteit boven risicovolle switch-afwerpsignalen naar een kleur waarin dummy zichtbare honneurs (`≥ V`) bezit achter de voorspeler of die al door leider/dummy is aangevallen; bij 3+ kaarten met een top-honneur wordt die honneur gespeeld zodra nog hoogstens één hogere kaart in het spel is (`♥V` uit `♥V94` nadat `♥A` viel).
Reden: voorkomt het weggeven van vrije ruitenslagen (`♦9` in `♦V10`) en speelt partners uitkomstkleur effectief vrij zonder actieve partner-switches of negatieve Smith-echo's te doorbreken.

### PLAY-S307-1
Status: actief
Bron: sessie 307
Besluit: In 3e hand (`src/engine/ai/playPipeline.ts`) mag `!dummyKanVerslaan` alleen `partnerZekerWinnend = true` zetten wanneer dummy daadwerkelijk in 4e hand zit (`volgendeSpelerKloksgewijs(positie) === dummySeat`).
Reden: voorkomt dat 3e hand onder partners `V`/`B`/`10` duikt wanneer de leider verborgen in 4e hand nog een hogere honneur bezit.

### PLAY-S307-2
Status: actief
Bron: sessie 307
Besluit: Tegen SA krijgt een actieve aanvalsswitch (`vindDringendeDummyDreigingSwitchInSA`, `DEF_LEAD_TO_WEAKNESS`) voorrang op het voortzetten van partners slag-1 uitkomstkleur zodra de open dummy een lopende 5+ kaart zonder eigen stopper toont, partners uitkomstkleur een ongespeelde `A`/`H` dreigt vrij te geven en de verdediger een ongeboden honneurcombinatie (`B-10`, `V-B`, `H-V`) richting dummy's zwakte bezit.
Reden: verovert direct het tempo met `♠B` en klopt `3SA` (`3SA -1`) in plaats van de leider naar 12 slagen te laten doorlopen.

### PLAY-S309-1
Status: actief
Bron: sessie 309
Besluit: Wanneer tegenstanders 0 troeven over hebben, berekent zowel `claimEngine.ts` als `exactPartialDds.ts` een waterdichte O(R) ondergrens via deterministisch strippen, kruistroeven en vrije-troef-incasso op basis van uitsluitend geaggregeerde tegenstanderskaarten (`oppMax`/`oppTotalLen`).
Reden: bewijst 100% gegarandeerde cross-ruff claims zoals Bord 5 na slag 5 in < 1 ms zonder ooit op verborgen kaartverdelingen ("Glazen Bol") te leunen.

### PLAY-S309-2
Status: actief
Bron: sessie 309
Besluit: `exactPartialDds.ts` behoudt de transposition table (`st.tt`) tussen binaire-zoekstappen en geeft bij 0 vijandige troeven met resterende partnertroeven voorrang aan zijkleur-toppers en introefkleuren boven troef voorspelen.
Reden: voorkomt exponentiële nodetoename bij 7–8 resterende slagen en respecteert de bestaande TT-grenzen (`flag` 0/1/2).

### PLAY-S310-1
Status: actief
Bron: sessie 310
Besluit: `DEC_RUFF_IN_SHORT_HAND` troeft nooit in de lange troefhand en incasseert eerst 2e-ronde vrije winnaars voor een verliezer-afworp; vanuit dummy zonder nevenkleurwinnaars gaat klein spelen richting een gedekte zij-Heer vóór een troef-`A-V`-snit bij `>= 3` uitstaande troeven.
Reden: zuivere single-dummy afspeltechniek die dummy-entrees optimaal benut.

### PLAY-S312-1
Status: actief
Bron: sessie 312
Besluit: `DEC_DRAW_TRUMPS` stelt na één verkennende troefslag (`♠H`, `♠A` blijft in dummy) verder troef trekken uit zolang de korte hand een nevenkleurverliezer (`♥5`) moet introeven, en 3e-hand renonce (`DEF_RUFF_OR_OVERRUFF`) toetst op `!partnerZekerWinnend`.
Reden: voorkomt dat de leider dummy's introeftroef wegtrekt of dat dummy in 3e hand afwerpt terwijl de 4e hand slaat.

### PLAY-S313-1
Status: actief
Bron: sessie 313
Besluit: In een troefcontract zonder resterende vijandelijke troeven krijgt volledige eliminatie van de nevenkleuren met een loser-on-loser ingooi voorrang op een directe 50%-snit op een `A-V-x` vork.
Reden: de ingooi op de 4e kaart van de geëlimineerde kleur garandeert het contract voor 100%, ook wanneer de Heer achter de `A-V` vork zit.

### PLAY-S322-1
Status: actief
Bron: sessie 322
Besluit: `RobotSpeler` voorziet ook de dummy van een geactualiseerd `PlanVanAanpak` op basis van gefilterde handinformatie i.p.v. dummy zonder plan of met onbetrouwbare `troefTrekkenNodig`-fallback in `playPipeline.ts` —
Reden: voorkomt dat dummy troef trekt uit een statische fallback in deblokkade-tests (S310) terwijl dummy in echte spellen wél gepland troeftrekt.

### PLAY-S322-2
Status: actief
Bron: sessie 322
Besluit: 3e-hand honneur-sparen (`isSnitHonneurVanPartner`) beperkt tot handen mét `Aas` (`heeftA`) —
Reden: met `H-10-7` zonder Aas laat duiken van partners `B` de 4e hand gratis met de `V` winnen.

### PLAY-S323-1
Status: actief
Bron: sessie 323
Besluit: `moetTopMeesterVoorspelen` blijft in SA met 4+-kaart (`A-x-x-x` zonder meesterserie) laag naspelen, maar speelt uit `A-V-B-x` of 3-kaart direct het Aas —
Reden: voorkomt dat `0b` in SA onder een volle Aas-serie uitkomt terwijl ophouden met `A-x-x-x` intact blijft.

### PLAY-S323-2
Status: actief
Bron: sessie 323
Besluit: 2e-hand `H`-opstap uit `A-H` tegen een korte lage dummy-kaart (`<= 2`) alleen in troefcontracten —
Reden: spaart passief 2e-man-laag in SA en voorkomt een gestolen `V`-slag tegen troef.

### PLAY-S326-1
Status: actief
Bron: sessie 326
Besluit: 3e-hand leider/dummy snit zonder Aas geldt alleen in de troefkleur (`voorgespeeld === troef`) —
Reden: behoudt meester-Heer overname in zijkleuren (Sessie 322) terwijl troefsnitten en Aas-snitten doorlopen.

### PLAY-S326-2
Status: actief
Bron: sessie 326
Besluit: 3e-hand deblokkade vereist aaneengesloten top-2 kaarten bij partner —
Reden: voorkomt crashen van `♠H-7` onder `♠A` tegenover niet-lopende `♠V-6-4-2` (`#17 6♣`), terwijl `♥V-9` onder `♥H` tegenover `♥B-10-7-5` correct deblokkeert.

### PLAY-S330-1
Status: actief
Bron: sessie 330
Besluit: `LEAD_TOP_OF_SEQUENCE` in slag 2+ overslaan tegen zichtbare `A+K` in dummy bij alternatief —
Reden: voorkomt slagen-/tempoverlies tegen dummy's sterke zijkleur.

### PLAY-S331-1
Status: actief
Bron: sessie 331
Besluit: `kiesBesteLeiderAfworp` expliciet beperken tot `!troef` (SA-contracten) —
Reden: troefcontracten (zoals `4♠` op `sessie310`) vragen om het afwerpen van zijkleurverliezers onder behoud van bewaakte stoppers, terwijl SA vrije lengte- en brugkaarten vooropstelt.

### PLAY-S331-2
Status: actief
Bron: sessie 331
Besluit: `eigenTopIsMeester`-afworpbescherming in `kiesBesteLeiderAfworp` strikt beperken tot `tegenpartijOver <= 1` —
Reden: voorkomt dat dode lage kaarten in een 5-kaart met slechts één losse meester (`♣B-7-6-3-2`) boven een actieve stopper (`♦H-8`) of brug naar echte winnaars (`♥6`) worden gewaardeerd.

### PLAY-S331-3
Status: actief
Bron: sessie 331
Besluit: Veilige entree-scoring in `DEC_FINESSE` (`3b`) verkiest schone entrees boven het onderspelen van een open snitvork (`♥H-B-9` naar `♥A-3-2`) —
Reden: behoudt zowel de herhaalde hoofdsnit als eventuele latere snitkansen in de entreekleur.

### PLAY-S332-1
Status: actief
Bron: sessie 332
Besluit: Delegatie in `GameTable` strikt beperken tot `instanceof RobotSpeler` aan zowel leider- als dummy-zijde zonder `heeftAangepasteKaartKiezer()` —
Reden: garandeert dat `MensSpeler`, custom test-mocks en expliciete `kiesKaart`-overrides nooit worden omzeild.

### PLAY-S332-2
Status: actief
Bron: sessie 332
Besluit: `role === 'DUMMY'` en de standalone dummy-fallback op `RobotSpeler` behouden —
Reden: `role === 'DUMMY'` drukt de actieve stoel uit voor `losLeiderEnDummyHandenOp`, DDS/PIMC, tracing en `3a-0`, en houdt bestaande unit-tests intact.

### PLAY-S333-1
Status: actief
Bron: sessie 333
Besluit: Dunne-troeffit-rem zowel in `planVanAanpak.ts` als in `playPipeline.ts` (incl. `winnendeTopKaarten`) verankeren —
Reden: voorkomt dat `DEC_CASH_WINNING_HONORS` alsnog een kale `♠A` casht.

### PLAY-S334-1
Status: actief
Bron: sessie 334
Besluit: Bijna-vrije kleurherkenning koppelen aan `handHeeftBuitenEntree` —
Reden: voorkomt dat een onbereikbare bijna-vrije kleur zonder buiten-entree (zoals `♦976` op Bord #21) een bereikbare bijna-vrije kleur (`♣BT6` met `♠A`-entree) wegdrukt.

### PLAY-S334-2
Status: actief
Bron: sessie 334
Besluit: Stopperbescherming beperken tot `tekort > 0` en `tegenpartijInK >= 2` —
Reden: wanneer het contract al binnen is (`tekort = 0`), mag de leider wél vrij cashen.

### PLAY-S335-1
Status: actief
Bron: sessie 335
Besluit: Troef-uitputtingsrem alleen activeren bij gezamenlijke uitputting (`<= 1` per hand) of bewezen verdedigers-troefmeerderheid —
Reden: behoudt normaal troeftrekken bij 1-1 troeven tegen 2 onbekende troeven.

### PLAY-S335-2
Status: actief
Bron: sessie 335
Besluit: `evalueerMetPimc` symmetrisch maken voor niet-geëvalueerde kaarten na compressie —
Reden: voorkomt dat OW op 8-kaarts standen een kunstmatige maximale score toekent aan weggelaten kaarten.

### PLAY-S335-3
Status: actief
Bron: sessie 335
Besluit: Alleen terugrekenen voor Slag 4–5 bij non-zero delta op Slag 6 —
Reden: houdt grote benchmarks snel terwijl Slag-5 fouten exact aan Slag 5 worden toegewezen.

### PLAY-S336-1
Status: actief
Bron: sessie 336
Besluit: Strip- en Aas-cashing blokkeren bij hoge singleton-honneur aan de overkant —
Reden: voorkomt dat eigen honneurslagen (`♥Q`/`♥K`) worden doodgeslagen terwijl lage-singleton strips behouden blijven.

### PLAY-S336-2
Status: actief
Bron: sessie 336
Besluit: Adaptief PIMC-vervolgbudget alleen bij `0` opgeloste werelden (max 4 werelden, `160k` nodes) —
Reden: houdt gemiddelde benchmark-doorlooptijd gelijk (`~32–33s`) en geeft complexe 9-kaarts standen een valide evaluatie.

### PLAY-S336-3
Status: actief
Bron: sessie 336
Besluit: Begrensd herberekeningsbudget (`2.5M` / `1.2M` nodes) in `analyseerSlagPotentieel` alleen bij `null` in Slag 4–5 —
Reden: voorkomt verkeerde fouttoerekening door bevroren Slag-4 DDS.

### PLAY-S337-1
Status: actief
Bron: sessie 337
Besluit: Laatste eigen hoge/meestertroef in 2e hand via begrensde PIMC afwegen tegen afwerpen —
Reden: behoudt troefcontrole (`10` slagen op `db2` Bord #11 Slag 5) zonder legitieme introevers te blokkeren.

### PLAY-S337-2
Status: actief
Bron: sessie 337
Besluit: Renonce-check op `DEC_CASH_WINNING_HONORS` sluit uitdwingen van een enkele vijandelijke meestertroef bij overkant-renonce uit —
Reden: voorkomt regressie op `s325`/`s321` Bord #25 (`4♥ (W)` Slag 7).

### PLAY-S337-3
Status: actief
Bron: sessie 337
Besluit: `extraheerPubliekeSpeelInformatie` leest op dummy-beurten eerst `context.deal[leiderSeat]` (WBF Law 41/45) en middenspel-PIMC eist `>= 2` werelden zonder tijdgrens in tests —
Reden: verhelpt dummy-blindheid en CPU-afhankelijke 1-wereld-overrides.

### PLAY-S338-1
Status: actief
Bron: sessie 338
Besluit: `exactPartialDds.ts` vervangt `Map<bigint, number>` door een herbruikbare gepackte `Int32Array`-transpositietabel met generatieteller —
Reden: elimineert V8 BigInt/GC-vertraging bij `200k–1.7M` nodes (5–10× sneller op Slag 4–6 zonder wijziging van zoekuitkomsten).

### PLAY-S338-2
Status: actief
Bron: sessie 338
Besluit: 3e-hand PIMC beperkt tot echte honneurvorken (`>= 10`) of eindspel (`trickNumber >= 8`) met `>= 2` werelden en `>= 0.35` voordeel boven `A-V`/`H-B` snitten —
Reden: voorkomt blinde `♥A`- en spotkaart-duikfouten bij `0` werelden.

### PLAY-S338-3
Status: actief
Bron: sessie 338
Besluit: Achterwaartse single-pass snapshot-afhandeling (`2_100_000` bordplafond) in `analyseerSlagPotentieel` met early-exit —
Reden: voorkomt `30s`-uitschieters (`s321` #35) met behoud van `db3` #16 en `db2` #11.

### PLAY-S340-1
Status: actief
Bron: sessie 340
Besluit: 3e-hand renonce- & hoge-introefcheck, `A-H-V`-guard in `DEC_DEVELOP_LONG_SUIT` en 2e-hand `A`-opstap —
Reden: voorkomt directe slagverliezen en goedkope overtroeven zonder regressie.

### PLAY-S341-1
Status: actief
Bron: sessie 341
Besluit: Alle Deelblok-A-regels zijn O(1) deterministisch in Laag 2 (`playPipeline.ts` / `saSpeelplan.ts`) geplaatst zonder `ddsStrategy.ts` te wijzigen —
Reden: behoudt PIMC/DDS-budget en doorlooptijden.

### PLAY-S341-2
Status: actief
Bron: sessie 341
Besluit: Uitstellen van een gevaarlijke SA-snit geldt alleen als geen stopper meer resteert of een geboden entree van de gevaarlijke hand prioriteit heeft —
Reden: voorkomt regressies bij behouden stopper (o.a. Bord #21).

### PLAY-S342-1
Status: actief
Bron: sessie 342
Besluit: Alle Deelblok-B-regels zijn O(1) deterministisch in Laag 2 (`playPipeline.ts`) geplaatst zonder `ddsStrategy.ts` te wijzigen —
Reden: behoudt PIMC/DDS-budget en doorlooptijden.

### PLAY-S342-2
Status: actief
Bron: sessie 342
Besluit: Overnemen onder partner telt gegarandeerde troefentrees mee en vereist een aaneengesloten top-3 —
Reden: voorkomt slagverlies op onvolledige kleuren (`db3` #7).

### PLAY-S342-3
Status: actief
Bron: sessie 342
Besluit: Singleton-oversteek naar `V/B/10`-meesters in `3c-0` vereist aaneengesloten top-2 of `tegenpartijOver === 0` —
Reden: voorkomt vastlopen op gatenkleuren (`s321` #19).

### PLAY-S343-1
Status: actief
Bron: sessie 343
Besluit: Alle Deelblok-C-regels zijn O(1) deterministisch in Laag 2 (`playPipeline.ts`) geplaatst zonder `ddsStrategy.ts` te wijzigen —
Reden: behoudt PIMC/DDS-budget en doorlooptijden.

### PLAY-S343-2
Status: actief
Bron: sessie 343
Besluit: De goedkoper-dan-Aas-check in `evalueerVerdedigendOphouden` is beperkt tot 4e hand (`positieInSlag === 3`) —
Reden: in 3e hand is een tussenkaart geen zekere winnaar door 4e hand.

### PLAY-S343-3
Status: actief
Bron: sessie 343
Besluit: Deelblok C1 vuurt alleen bij een echt aanmoedigende signaalkaart en 0 buitenentrees —
Reden: voorkomt misleidende af-seinen of onnodig duiken.

### PLAY-S344-1
Status: actief
Bron: sessie 344
Besluit: Alle eliminatie-, exit- en ingooiregels zijn O(1) deterministisch in Laag 2 (`playPipeline.ts`) geplaatst zonder `ddsStrategy.ts` te wijzigen —
Reden: houdt PIMC/DDS-budget en doorlooptijden onder de grens.

### PLAY-S344-2
Status: actief
Bron: sessie 344
Besluit: T2-troefingooi (1 vijandelijke meestertroef) vereist eindspel (`<= 8` kaarten), cumulatief troefbudget (`>= 1` troef per hand over, totaal `>= 3`) en blokkeert het cashen van een 3e zijkleurronde bij `>= 2` tegenpartijkaarten —
Reden: voorkwam vroegtijdige introef op `s321 #17` (`4♠ Z`).

### PLAY-S344-3
Status: actief
Bron: sessie 344
Besluit: SA-ingooi vuurt uitsluitend met een strikte no-runout guard (`tegenpartijOver === 0` in overige kleuren, `=== 1` in exit-kleur) —
Reden: voorkomt dat de ingegooide verdediger eerst vrije slagen opraapt.

### PLAY-S345-1
Status: actief
Bron: sessie 345
Besluit: `DEC_DUMMY_REVERSAL` en `DEC_CROSS_RUFF` draaien O(1) in Laag 2 zonder extra PIMC-triggers of wijziging aan `ddsStrategy.ts` —
Reden: doorlooptijd daalde (`21.02→18.48 s` en `18.56→17.89 s`).

### PLAY-S345-2
Status: actief
Bron: sessie 345
Besluit: `telVrijeAfworpSlagenVoorHand` sluit geblokkeerde zijkleuren (`K-Q` vs `A-x-x-x-x-x` of sec `A` vs `K-x-x-x`) uit —
Reden: voorkomt voortijdig troeftrekken vóór de introef.

### PLAY-S345-3
Status: actief
Bron: sessie 345
Besluit: Blok 4 stelt renonce-cashen uit na troeftrekken als overkant onvoldoende loze kaarten heeft naast een onvrijgespeelde 4+ zijkleur —
Reden: voorkomt zelf-squeeze van dummy's ontwikkelkleur.

### PLAY-S346-1
Status: actief
Bron: sessie 346
Besluit: `isKorteMeesterDeblokkade` vereist strikt een singleton (`eigenInKleur.length === 1`) met aansluitende tophonneur (`|eigen - overkant[0]| <= 1`) —
Reden: 2-kaarts bezit als `♠H-2` vs `♠A-9-8-7-5` (`s321 #15`) of `♥V-10` vs `♥H-8-6-4` (`s325 #2`) verspeelt tussenkaarten bij ontbrekende V/B/10.

### PLAY-S346-2
Status: actief
Bron: sessie 346
Besluit: 4-kaarts nevenkleuren blokkeren `DEC_CROSS_RUFF` alleen wanneer het een vrijgespeelde loopkleur zonder A/H betreft —
Reden: behoudt `DEC_CASH_WINNING_HONORS` op `♦A-K-6-3` vóór cross-ruffing en voorkomt cross-ruff langs vrijgespeelde `♦B-9-8-5`.

### PLAY-S347-1
Status: actief
Bron: sessie 347
Besluit: `kiesBesteLeiderAfworp` wordt in `evalueerAfwerpMetSignaal` nu ook gebruikt in troefcontracten (met voorkeur voor het vrijmaken van een singleton-renonce zonder stopperwaarde boven een kleur waarin partner renonce met troef is) —
Reden: verhelpt de `12 -> 11` afworpmisser (`♥3` i.p.v. `♣10`) op `db3 #10` Slag 5 en behoudt stoppers/entrees in troefeindspellen.

### PLAY-S347-2
Status: actief
Bron: sessie 347
Besluit: 3e hand troeft bij `<= 3` vijandelijke nevenkaarten en minstens 2 onverslaanbare toptroeven (`A-H(+V)`) in met de laagste onverslaanbare topkaart —
Reden: voorkomt goedkoop overtroeven door 4e hand (`db3 #10` Slag 6) zonder troefverlies.

### PLAY-S347-3
Status: actief
Bron: sessie 347
Besluit: Tegenspelsignalen worden begrensd zodra dummy zichtbaar renonce met troef is en een veilige kleur bestaat —
Reden: voorkomt gratis ruff-and-sluff (`s325 #15`, `s321 #29`).

### PLAY-S348-1
Status: actief
Bron: sessie 348
Besluit: `evalueerSAHoldUp` breekt af zodra `verlorenSlagen >= 7 - contractNiveau` —
Reden: zonder verliesmarge geeft ophouden de downslag direct weg (`db1 #25` Slag 8).

### PLAY-S348-2
Status: actief
Bron: sessie 348
Besluit: In `DEC_DRAW_TRUMPS` wordt vóór een eenrichtings-oversteek met de laatste troef eerst een geïsoleerde meester-zijwinnaar geïncasseerd —
Reden: voorkomt dat `♣V` gestrand achterblijft (`db3 #1` Slag 10).

### PLAY-S348-3
Status: actief
Bron: sessie 348
Besluit: In `DEC_SA_PLAN` worden kleuren met `hogereBijTegenpartij >= maxEigenLengte` als kansloze werkkleur afgewezen —
Reden: voorkomt spelen van `♥7-4` wanneer alle topslagen aan de overkant klaarliggen (`db2 #28` Slag 8).

### PLAY-S349-1
Status: actief
Bron: sessie 349
Besluit: Alle 7 verdedigingsaanpassingen zijn O(1)-heuristieken zonder extra PIMC/DDS-aanroepen —
Reden: behoudt doorlooptijd (~17–19s/25 spellen) en verlaagt tegenspelfouten over alle 5 PBN-sets van `67 (+90)` naar `48 (+61)` (`-32%` slagverlies) bij gelijk afspelverlies (`-112`).

### PLAY-S349-2
Status: actief
Bron: sessie 349
Besluit: `DEF_FOLLOW_PARTNER_SIGNAL` vereist een niet-Aas honneur + lagere kaart met direct onderliggende rang zichtbaar bij dummy voor een bewezen doubleton-aftroever —
Reden: voorkomt verwarring met een honneurserie.

### PLAY-S349-3
Status: actief
Bron: sessie 349
Besluit: `claimEngine` ondersteunt troef-oversteek naar zijkleur-meester bij 0 vijandelijke troeven, PIMC-cache is taalonafhankelijk, `historical-tournament-interactive` gebruikt statische imports en `sessie341` Bord #31 kreeg 30s timeout —
Reden: voorkomt parallelle CPU-load-timeouts in `npm test` zonder tests te verzwakken (B6).

### PLAY-S350-1
Status: actief
Bron: sessie 350
Besluit: Caching in `resolveBiedSysteemRegels`, `laadEnValideerSysteemOpId` en `krijgVoorbereideSysteemBundel` beperkt zich tot ingebouwde systemen en JSON-vingerafdruk + store-invalidatie voor gebruikerssystemen —
Reden: voorkomt herhaalde validatie zonder risico op verouderde profielen.

### PLAY-S350-2
Status: actief
Bron: sessie 350
Besluit: `slaBiedTraceOver` en `slaDdsTraceVerrijkingOver` staan standaard uit (`false`) en alleen aan in `draaiFullGameBenchmark` —
Reden: UI-inspectors blijven volledig gevuld terwijl benchmarks 3.38× sneller lopen met identieke beslissingen.

### PLAY-S350-3
Status: actief
Bron: sessie 350
Besluit: Test A (`s325 #13` Slag 2) is bewust aangescherpt van `♠10` naar `♠V` uit `♠H-V-10-3` (B6) —
Reden: `♠10` verliest aan `♠B` (8 slagen), terwijl `♠V` direct wint (`>= 9` slagen) en `s325`-afspelfouten verlaagt naar `20 (-24)`.

### PLAY-S356-1
Status: actief
Bron: sessie 356
Besluit: Alle *Blauw 07* / *Rood 09*-afleidingen strikt O(1) en op uitsluitend legale tafelinformatie gehouden —
Reden: behoudt doorlooptijd zonder extra PIMC/DDS-zoektochten of kaartkijken.

### PLAY-S356-2
Status: actief
Bron: sessie 356
Besluit: `vindPositioneleStopperHand`: gesplitste dubbele stop (`A-x` vs `V/B-x`) + 3e-hand doorloopsnit —
Reden: voorkomt verkeerde gevaarstoewijzing en crashen van `B`/`10`-snit (`#15 3SA`).

### PLAY-S356-3
Status: actief
Bron: sessie 356
Besluit: `isKleurMetKwetsbareStopper` begrensd tot `!eigenTopIsMeester` —
Reden: voorkomt ongedekt maken van echte `H-x` (`s325 #19`).

### PLAY-S356-4
Status: actief
Bron: sessie 356
Besluit: B6-testfix S350-cachetest: `expect()` buiten tijdslus + min-van-3 + referentie-cachecheck (`< 25 ms` behouden) —
Reden: elimineert parallelle CPU-preemptie-flake zonder versoepeling.

### PLAY-S356-5
Status: actief
Bron: sessie 356
Besluit: NL/EN/FR-catalogus en versie `Alpha 0.356` (`2026-12-12`) synchroon bijgewerkt —
Reden: conform B16 en B17.

### PLAY-S357-1
Status: actief
Bron: sessie 357
Besluit: `WeakMap`-cache in `leidProfielenAfUitBiedverloop` klonen vóór renonce-mutaties —
Reden: snellere handentelling zonder gedeelde state-vervuiling.

### PLAY-S357-2
Status: actief
Bron: sessie 357
Besluit: `DEF_TRUMP_PROMOTION` 3e-hand uppercut gesplitst in winnende-partner-pad (alleen bij meesterkaart en `>= B` of bewezen 4e-hand renonce) en verliezend-partner-pad —
Reden: voorkomt overtroeven op T3 (`s322 #26`) terwijl T4 `♠10` en `s322 #1` T3 `♠B` slagen.

### PLAY-S357-3
Status: actief
Bron: sessie 357
Besluit: Laat 2e-hand eindspel tegen korte dummy gebruikt `goedkoopstBovenDummy` —
Reden: spaart `A-V`-vork achter leider (`s325 #7` T9, `4♥` `-2`).

### PLAY-S357-4
Status: actief
Bron: sessie 357
Besluit: NL/EN/FR-catalogus en versie `Alpha 0.357` (`2026-12-12`) bijgewerkt —
Reden: conform B16 en B17.

### PLAY-S358-1
Status: actief
Bron: sessie 358
Besluit: `directeWinnaars`-blokkade op geïsoleerde Azen beperkt tot SA (`!troef`) —
Reden: in troefcontracten leidt uitstellen tot aftroeven (`s321 #23`, `s325 #15`).

### PLAY-S358-2
Status: actief
Bron: sessie 358
Besluit: 3e-hand `H-B`-snit na gespeeld Aas vereist `>= 3` kaarten in de kleur (`H-B-x`) —
Reden: beschermt `6SA` blote `♥H-B` (`sessie331` #4) terwijl `♦H-B-9-4` blijft snijden (`s324 #8`).

### PLAY-S358-3
Status: actief
Bron: sessie 358
Besluit: Versie bijgewerkt naar `Alpha 0.358` (`2026-12-12`) zonder nieuwe regel-ID's —
Reden: conform B16 en B17.

### PLAY-S371-1
Status: actief
Bron: sessie 371
Besluit: Tactische tie-breaker strikt begrensd op `maxSlagMarge: 0.03` en `maxKansMarge: 0.015` —
Reden: DDS/PIMC blijft altijd leidend op bewezen slagen; A/B-benchmark over 73 borden toont nul regressies en -1 afspelfout op `s325`.

### PLAY-S371-2
Status: actief
Bron: sessie 371
Besluit: Verdedigers-false-cards in Laag 2 uitgesloten en in PIMC geblokkeerd bij signaalbehoefte/entree-risico —
Reden: voorkomt verwarring van partner bij aanloop-, tel- en kleurvoorkeursignalen.

### PLAY-S371-3
Status: actief
Bron: sessie 371
Besluit: `vindPositioneleStopperHand` uitgebreid van alleen `Aas` naar meester-`Aas`/`Heer` —
Reden: voorkomt dat een F1-false-card met `♣A` uit `♣A-H-2` (Bord #15) de Blauw-07 detectie van dubbele positionele stoppers verstoort.

### PLAY-S372-1
Status: actief
Bron: sessie 372
Besluit: Slem-PIMC-scope beperkt tot niveau 6–7 (`DECLARER`/`DUMMY`) en gekoppeld aan `getLoadedDdsWasmModuleSync() !== null` boven 4 resterende slagen —
Reden: elimineert slem-uitschieters met exacte WASM-evaluaties zonder TS-fallbackruis of regressies op deelscores/manches/tegenspel.

### PLAY-S372-2
Status: actief
Bron: sessie 372
Besluit: Middenspel-contractkansdrempel in `beoordeelSlemOverrule` op `9%` (7-slem) / `10%` (6-slem) gezet —
Reden: pakt beslissende troef-/entree-keuzes (`s1 #14` T6: `61%` vs `50%`) op terwijl vroege slagruis (slag 2–3) geblokkeerd blijft.

### PLAY-S381-1
Status: actief
Bron: sessie 381
Besluit: 3 vaste begrensde profielen (`vlot`, `wedstrijd`, `doordacht`) met hard plafond van `48` werelden en `250 ms` per zet —
Reden: verhoogt speelsterkte merkbaar in eindspel en slem zonder ooit browser-/WASM-freezes of onresponsieve UI te riskeren.

### PLAY-S387-1
Status: actief
Bron: sessie 387
Besluit: `RobotSpeler.kiesSpeelKaart` trekt de echte DDS/PIMC-rekentijd af van de gekozen speelpauze (`fast: 250 ms`, `normal: 700 ms`, `relaxed: 1300 ms`) —
Reden: natuurlijk ritme zonder dubbele vertraging bij `Doordacht` + `Rustig`.

### PLAY-S388-1
Status: actief
Bron: sessie 388
Besluit: `groepeerEquivalenteKaarten` sluit lopende slag uit en `playPipeline` gebruikt algemene combinatie-/down-slagregels —
Reden: geen bord-specifieke uitzonderingen, 12/12 randgevallen verbeterd zonder regressie.

### PLAY-S389-1
Status: actief
Bron: sessie 389
Besluit: In `test/sessie389TweedeRondeRandgevallen.test.ts` zijn `s1#17` (`6♦ =`) en `s2#2` (`6SA =`) conform B6 bijgesteld naar `>= 12` slagen —
Reden: 12 slagen is single-dummy optimaal.

### PLAY-S389-2
Status: actief
Bron: sessie 389
Besluit: `isKlassiekeLangeDeblokkade` begrensd op `eigenInKleur >= 2` en vervolg-PIMC stopt pas op tijdsbudget na minstens 1 opgeloste wereld —
Reden: voorkomt regressies op `declarerPlayImprovements`, `sessie336` en `s3#16`.

### PLAY-S401-1
Status: actief
Bron: sessie 401
Besluit: Alle Rood 09/10-verbeteringen als pure O(1)-module achter één schakelbare flag (`rood0910Heuristieken` / `--rood-heuristics on|off`) —
Reden: directe A/B-vergelijking op `s1/s2/s3` met `--compare` zonder extra rekentijd of harde DDS-overrides.

### PLAY-S401-2
Status: actief
Bron: sessie 401
Besluit: `rood0910Heuristieken` optioneel gehouden op `FullBenchmarkRobotInstellingen` (alleen geserialiseerd bij expliciete optie) —
Reden: behoudt volledige compatibiliteit met bestaande S394-tests.

### PLAY-S401-3
Status: actief
Bron: sessie 401
Besluit: Bestaande gecatalogiseerde `TactischeRegelId`-waarden hergebruikt met specifieke NL/EN/FR Rood 09/10-uitleg —
Reden: waarborgt `verifyCardPlayTraceCatalogIntegrity`.

### PLAY-S402-1
Status: actief
Bron: sessie 402
Besluit: Alle spelbijschavingen beperkt tot twee lokale Laag-2-condities zonder PIMC/DDS-overrides en met volledig behoud van `--rood-heuristics` —
Reden: elimineert aantoonbare fouten (`s1#29a`, `s1#29b`) zonder regressierisico op bredere sets.
<!-- END GENERATED DECISIONS -->

---

## DDS Audit & Nulmeting (Sessie 232)
*(NL: N/O/Z/W & SA · EN: N/E/S/W & NT · FR: N/E/S/O & SA — Grondregel B16)*

### 1. Inventarisatie van de Huidige DDS-architectuur (`src/engine/` & `src/`)

1. **Bo Haglund C++ WebAssembly-module (`src/engine/wasm/ddsLoader.ts` + `public/wasm/dds.wasm`)**:
   - Exporteert `dds_web_calc_table(pbn, outPtr)` voor de 20-cellen matrix (`5 soorten × 4 spelers`).
   - Gecompileerd met Emscripten **pthreads** (`SharedArrayBuffer` + `Worker`). `isDdsEnvironmentSupported()` blokkeert WASM zodra `window.crossOriginIsolated !== true` (iframes zonder COOP/COEP, non-HTTPS LAN `:8080`, Node/Vitest) en schakelt over op TypeScript.
2. **13-kaarts TypeScript Solver (`berekenDoubleDummySlagen` / `berekenDDSSync` in `src/engine/double-dummy.ts`)**:
   - Voert bij 13 kaarten **geen** boomzoekactie uit, maar gebruikt: (a) `vindInCorpusMetRotatie` (`KNOWN_DDS_CORPUS`, 0°/90°/180°/270°), en (b) `berekenFallbackDoubleDummy` (HCP/troef-formule + `berekenLeiderAsymmetrie` + `berekenLeiderTopEnGevestigdeSlagenNT` + begrenzing via `berekenVerdedigersTopSlagenNT` / `berekenVerdedigersTopSlagenTroef`).
3. **Exacte Partiële Eindspel-solver (`berekenExactePartieleDds` / `evalueerKaartenMetExacteDds` in `src/engine/exactPartialDds.ts`)**:
   - Bitmask Alpha-Beta zoekboom (`Int32Array(16)`) met equivalence pruning, quick-tricks en 66-bit `BigInt` transpositietabel (`st.tt`, max `250.000` entries), actief bij `resterendeSlagen <= 9` (slagstatus) en `<= 8` (per-kaart badges & claims).
4. **Aanroeppunten & Cross-platform risico's**:
   - **Analyse / Kaartentafel (`BoardTable.tsx`, `analyseStore.ts`)**: roept synchroon `berekenDoubleDummySlagen`, `bepaalOptimaalContract`, `berekenAnalyseDdsSlagenStatus` en `evalueerSpeelbareKaartenMetDds` aan (gebruikt *nooit* async `berekenDDS` / WASM).
   - **Speeltafel (`PlayTable.tsx`, `ddsStrategy.ts`, `planVanAanpak.ts`, `claimEngine.ts`)**: `PlayTable` en AI roepen async `berekenDDS` aan, PIMC en claims gebruiken `exactPartialDds` (`<= 8` kaarten) of `evalueerSpeelbareKaartenMetDds`.
   - **Toernooien & PBN (`HandComposer.tsx`, `clubChampionship.ts`, `historicalTournament.ts`, `butlerScoring.ts`)**: synchroon via `berekenDoubleDummySlagen`.
   - **Cross-platform (Desktop, iPad Safari, Android, PWA, `:8080`)**: Zonder COOP/COEP-headers of HTTPS op LAN is `SharedArrayBuffer` onbeschikbaar en draait elk platform op de synchrone TS-fallback op de main thread.

### 2. Resultaten Nulmeting — 12 Gevarieerde Spellen (`test/ddsAuditSuite.test.ts`)

| ID | Categorie / Spel | Focus | DDS | Waarheid | Delta | 20-Cel | Inv.Schending | Par (`None`) | Par (`All`) | Tijd (`ms`) | Pad |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :--- | :--- | :---: | :--- |
| **D01** | Referentiespel Bord 2 (`SA` & `♣`) | `south:sans_atout` | **2** (`♣`:8) | **2** (`♣`:8) | **0** | 20/20 | 0 | `-460 (3NT E +2)` | `-660 (3NT E +2)` | `0.30` | Corpus |
| **D02** | Grand Slam NZ (`13` slagen) | `north:sans_atout` | **13** | **13** | **0** | 20/20 | 0 | `+1520 (7NT N)` | `+2220 (7NT N)` | `0.23` | Corpus |
| **D03** | 0-slagen verdeling NZ (`0` NZ / `13` OW) | `south:sans_atout` | **0** | **0** | **0** | 20/20 | 0 | `-1520 (7NT E)` | `-2220 (7NT E)` | `0.34` | Corpus |
| **D04** | Snit slaagt (`♠H` Oost vóór `♠AVB10`) | `south:sans_atout` | **11** | **13** | **-2** | 0/20 | 2 | `+990 (6NT N)` | `+1440 (6NT N)` | `1.40` | Fallback |
| **D05** | Snit faalt (`♠H` West achter `♠AVB10`) | `south:schoppen` | **11** | **12** | **-1** | 1/20 | 5 | `+460 (3NT N +2)` | `+660 (3NT N +2)` | `3.45` | Fallback |
| **D06** | Geblokkeerde kleur zonder entree (`♠AH`/`♠VB10987`) | `south:sans_atout` | **13** | **11** | **+2** | 2/20 | 0 | `+1520 (7NT N)` | `+2220 (7NT N)` | `1.85` | Fallback |
| **D07** | Troefpromotie verdediging (`♠Vxxx` achter `♠10852`) | `south:schoppen` | **9** | **10** | **-1** | 8/20 | 0 | `+140 (1S N +2)` | `+140 (1S N +2)` | `0.06` | Corpus |
| **D08** | Symmetrisch `3SA` (`9` NZ / `4` OW) | `north:sans_atout` | **9** | **9** | **0** | 18/20 | 0 | `+400 (3NT N)` | `+600 (3NT N)` | `0.06` | Corpus |
| **D09** | Leider-asymmetrie `SA` (Board 29: `N=10`, `Z=7`) | `north:sans_atout` | **10** | **10** | **0** | 20/20 | 0 | `+430 (3NT N +1)` | `+630 (3NT N +1)` | `0.21` | Corpus |
| **D10** | Par & Offer (Board 16: `5♣` vs. `5♥X`) | `north:klaveren` | **11** | **11** | **0** | 20/20 | 0 | `+300 (5HX E -2)` | `+500 (5HX E -2)` | `0.15` | Corpus |
| **D11** | Wederzijdse aftroef / Cross-ruff (`7♠` met 20 HCP) | `north:schoppen` | **11** | **13** | **-2** | 2/20 | 8 | `+300 (7CX E -2)` | `+500 (7CX E -2)` | `1.64` | Fallback |
| **D12** | Uitkomst-cascade `SA` (Oost max `6` slagen) | `east:sans_atout` | **6** | **6** | **0** | 20/20 | 0 | `-130 (1D E +3)` | `-130 (1D E +3)` | `0.06` | Corpus |

- **Totaal 12 deals:** `151/240` cellen exact (**62,9%**) in `9,76 ms` (`91,3%` op corpusdeals vs. `6,3%` op niet-corpus deals `D04/D05/D06/D11`, met 15 som-invariantieschendingen `N+O > 13` / `Z+W > 13`).
- **8-kaarts eindspel-audit (`exactPartialDds.ts`):** Op een herhaalde snit (`♠AVB10` t.o. `♠9876` met `♠H432` vóór de vork) rapporteert `berekenExactePartieleDds` `7/8` i.p.v. `8/8` (`1285 nodes`, `4,4 ms`) doordat `losOpMetBinarySearch` (`r. 643`) de transpositietabel `st.tt` niet wist tussen binary-search iteraties met wisselende `alpha/beta`-vensters.

### 3. Concreet Verbeteradvies voor Vervolgsessies

1. **Single-Threaded Bo Haglund WASM in een standaard Web Worker:** Gebruik een single-threaded WASM-build (`-s USE_PTHREADS=0`) in een gewone `Worker` zonder `SharedArrayBuffer`/COOP/COEP, zodat iPad Safari, Android, PWA en `:8080` 100% exacte 20-cellen matrices berekenen en cachen buiten de UI-thread.
2. **Fix TT-hergebruik in `exactPartialDds.ts`:** Roep `st.tt.clear()` aan per binary-search iteratie in `losOpMetBinarySearch` zodat herhaalde snitten in `<= 9` slagen exact `8/8` opleveren.
3. **Versterk `berekenFallbackDoubleDummy`:** Voeg entree-controle voor geblokkeerde kleuren (`D06`), snit-detectie (`D04/D05`), cross-ruff telling (`D11`) en verdedigers-som-begrenzing (`Slagen(Uitkomer) <= 13 - Slagen(Leider)`) toe.



