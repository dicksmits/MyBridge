---
domein: ui
omschrijving: Besluiten over gebruikersinterface, speeltafel, kaartweergave en analysehub
---

### UI-001 · Zuivere Scheiding UI en Spelregels
Status: actief
Bron: sessie 43
Besluit: De UI bevat geen eigen spelregels of biedlegaliteitscontroles; het luistert uitsluitend naar de events van de GameTable en geeft gebruikersinvoer door via MensSpeler.ontvangBod(bod).

### UI-002 · Asynchrone Event-driven UI Flow
Status: actief
Bron: sessie 43
Besluit: De UI blokkeert de hoofddraad niet. Robots bieden asynchroon via de engine loop, en de UI reageert puur event-driven op onBodGedaan en onFaseWijziging.

### UI-003 · WBF Law 41D Dummy Opening na Uitkomst
Status: actief
Bron: sessie 44
Besluit: De dummy hand wordt conform WBF Duplicate Bridge regels pas open op tafel gelegd nadat de openingsuitkomst door de tegenspeler links van de leider op tafel ligt.

### UI-004 · Uniforme Delegatie Kaartinleg via MensSpeler
Status: actief
Bron: sessie 44
Besluit: Kaartinleg door menselijke spelers verloopt via hetzelfde pure asynchrone contract (kiesSpeelKaart -> ontvangKaart) als de biedfase.

### UI-005 · Vaste Fysieke Positie en Flexibele Handbediening
Status: actief
Bron: sessie 45
Besluit: De mens zit fysiek altijd onderaan (Zuid). Wordt partner Noord leider, dan speelt de mens zowel de leider-hand (Noord) als de dummy (Zuid conform Law 45A).

### UI-006 · WBF Artikel 65 Slagweergave in Windroos
Status: actief
Bron: sessie 45
Besluit: Slagkaarten worden niet horizontaal gegroepeerd maar in een duidelijke kompasstructuur (windroos) weergegeven, zodat direct inzichtelijk is wie welke kaart heeft bijgespeeld.

### UI-007 · Strikte Kaartzichtbaarheid en Anti-Spion
Status: actief
Bron: sessie 46, 63
Besluit: Er lekken geen kaarten van verdedigende robots of tegenspelers naar de UI; dichte kaarten tonen een blauwe rugzijde (DichteKaart). Bij OW-contracten worden dichte leiderkaarten na elke gespeelde kaart herschikt om positielekkage te voorkomen.

### UI-008 · Configureerbare Slagpauze en Volledige Scoretelling
Status: actief
Bron: sessie 47
Besluit: Na de 4e kaart is er een instelbare pauze (trickDelayMs, default 1500ms) met behoud van de handmatige "Volgende Slag" knop. Na slag 13 toont het eindscherm de officiële bridge-scoretelling (Law 77/78).

### UI-009 · Stabiele Tafelhoogte en Permanente Slag-oriëntatie
Status: actief
Bron: sessie 48, 57
Besluit: De centrale speeltafel en windroos behouden te allen tijde een vaste containerhoogte (320px). Spelersbediening verspringt niet en gewonnen slagen blijven conform WBF Law 65 zichtbaar aan de zijkanten.

### UI-010 · Directe Gebruikerscontrole op Speltempo
Status: actief
Bron: sessie 48, 63
Besluit: De speler kan op elk moment tijdens het spelen de slagentimer aanpassen tussen 0s en 3s, of kiezen voor handmatige slagbevestiging via de "Volgende Slag" knop.

### UI-011 · Uniform Speelrack en Minimalistische Tellers
Status: actief
Bron: sessie 49
Besluit: Noord en Zuid delen bij afspel door NZ dezelfde visuele rust en afmetingen. Tellers aan de zijkanten bevatten alleen cijfers en labels zonder storende grafische stapels.

### UI-012 · Klassiek Viltgroen Kleurenpalet Zonder Regel-Ruis
Status: actief
Bron: sessie 57
Besluit: De speeltafel hanteert een traditionele bridge-viltgroene tint (#246637) met houten/groene omlijsting. Tijdens de speelfase worden geen storende juridische pop-ups getoond; spelregels worden functioneel afgedwongen.

### UI-013 · Gecomprimeerde Biedbox en Scrollbare Veilinghistorie
Status: actief
Bron: sessie 58
Besluit: De biedbox gebruikt een compacte grid-indeling (h-7 sm:h-8 knoppen) waardoor de matrixhoogte krimpt naar ~200px. Veilingen worden getoond in een begrensde, scrollbare tabel met sticky kolomkoppen.

### UI-014 · Interactief Bied-Analyse Scherm
Status: actief
Bron: sessie 59
Besluit: Elk bod in de veilingtabel biedt toegang tot een transparante 3-laags biedverklaring met hand-evaluatie, regellogica en toepasselijke WBF wetsartikelen en conventie-uitleg.

### UI-015 · Visuele Kaartset, Kaartrug Selectie en Gepersisteerde Voorkeuren
Status: actief
Bron: sessie 60, 61
Besluit: Spelers kunnen in het instellingenmenu kiezen uit 4 kaartsets en 4 kaartruggen via cardAssets.ts; voorkeuren (sorteervolgorde, kaartrichting, taal en stijlkeuzes) worden bewaard in localStorage.

### UI-016 · Strikte Scheiding Speeltafel en Kaartentafel
Status: actief
Bron: sessie 72
Besluit: De Speeltafel blijft de pure speelarena zonder overdaad aan analysetools; de Kaartentafel is de centrale hub voor review, slagenverloop en training. Toepassing van isomorfe useSyncExternalStore voor SSR/test-compatibiliteit.
Spec: docs/specs/08_KAARTENTAFEL_ANALYSEHUB_EN_SPELHISTORIE.md

### UI-017 · DDS Analyse Exclusief op de Kaartentafel
Status: actief
Bron: sessie 73, 82
Besluit: De ruwe en berekeningsintensieve DDS-tabel hoort exclusief thuis in de analysehub (de Kaartentafel), inclusief dynamisch stapsgewijs naspelen en tak-analyse van speellijnen.
Spec: docs/specs/09_KAARTENTAFEL_DDS_EN_OPTIMAAL_CONTRACT.md

### UI-018 · Dynamische Kaartmarkering met WBF Law 44/45 Validatie
Status: actief
Bron: sessie 74
Besluit: Alleen wettelijk legale kaarten worden meegenomen in de optimale slagenbepaling. Kaarten die slagen verspillen worden gemarkeerd met hun slagenverlies (-1).
Spec: docs/specs/10_DYNAMISCHE_KAARTMARKERING_EN_DDS.md

### UI-019 · HandComposer Scenario Integratie
Status: actief
Bron: sessie 91
Besluit: Scenario-compilaties vanuit de HandComposer kunnen met één klik direct doorgestuurd worden naar de Speeltafel voor spel/bieden of naar de Kaartentafel voor DDS-evaluatie.

### UI-020 · Directe Speelovergang vanuit de Composer met Achtergrond-DDS
Status: actief
Bron: sessie 92
Besluit: Een samengesteld bord kan zonder tussenstappen direct geopend worden in de actieve speelcyclus (speeltafel), terwijl de DDS-parscore op de achtergrond al klaarstaat voor evaluatie.

### UI-021 · Gepersonaliseerde Hand-weergave
Status: actief
Bron: sessie 60
Besluit: Spelers kunnen hun hand-sortering afstemmen op hun eigen speelstijl met specifieke kleurvolgordes (♠♥♦♣, ♠♥♣♦ of ♣♥♠♦) en kaartrichtingen (Hoog naar Laag of Laag naar Hoog).

### UI-022 · Toegankelijke Speeltafel Integratie
Status: actief
Bron: sessie 60
Besluit: Een duidelijke Voorkeuren knop in de speeltafel-topbar geeft op elk moment direct toegang tot het instellingenmenu.

Gegenereerd uit docs/sessions/ (vanaf sessie 96). Niet handmatig bewerken: npm run docs.
<!-- BEGIN GENERATED DECISIONS -->
### UI-S097-1
Status: actief
Bron: sessie 97
Besluit: De claim-slider in ClaimModal begrenst de invoer dynamisch op het aantal resterende slagen (0 t/m R) in plaats van altijd 13.
Reden: Voorkomt ongeldige claims voorbij het aantal kaarten in de hand conform WBF Law 68A.

### UI-S101-1
Status: actief
Bron: sessie 101
Besluit: Een renonce wordt in de interface en overzichten compact getoond als een enkel streepje `"-"` in plaats van `"- (renonce)"`.
Reden: Minimaliseert visuele ruis op het speelvilt en bewaart een strakke uitlijning.

### UI-S101-2
Status: actief
Bron: sessie 101
Besluit: Op de Kaartentafel blijft de dummy en niet-actieve hand te allen tijde 100% helder (`opacity-100`). De opacity-40 dim-klasse wordt uitsluitend toegepast op illegale kaarten binnen de actieve hand die op dat moment aan de beurt is (`speler === aanDeBeurt`).
Reden: Voorkomt dat de gehele speeltafel of dummy onterecht wordt gedimd tijdens een menselijke of robot beurt conform WBF Law 41D en Law 45A.

### UI-S103-1
Status: actief
Bron: sessie 103
Besluit: De Biedinspector kent twee actieve weergaven: Trainer Modus (gefocust op menselijke toelichting en kernkenmerken) en Developer Mode (volledige hierarchy van overwogen regels, triggeringRuleId, rejection reasons en geëxtraheerde handparameters).
Reden: Biedt bridgers een didactisch leermiddel en ontwikkelaars een diepgaand inspectie-instrument conform TRACING ARCHITECTURE.

### UI-S103-2
Status: actief
Bron: sessie 103
Besluit: De inspectiemodus wordt beheerd via `PlayerPreferences` met veilige fallback naar `'off'` bij standaardgebruik.
Reden: Garandeert dat de standaard Kaartentafel rustig en clean blijft en alleen gebruikers die didactische of technische inzichten wensen het paneel activeren.

### UI-S104-1
Status: actief
Bron: sessie 104
Besluit: ZAR-punten worden zowel in de beknopte Trainer Modus als in de gedetailleerde Developer Mode visueel gepresenteerd.
Reden: Maakt de afweging van de biedmotor inzichtelijk voor zowel cursisten/trainers als ontwikkelaars.

### UI-S105-1
Status: actief
Bron: sessie 105
Besluit: Na afloop van de veiling wordt bij actieve inspectiemodus een biedpauze ingelast met de knop `"Naar afspel / Start spel ➔"`.
Reden: Voorkomt dat de Kaartentafel direct naar de speelfase verspringt en stelt de gebruiker/trainer in staat het eindresultaat van de veiling grondig te analyseren.

### UI-S105-2
Status: actief
Bron: sessie 105
Besluit: De HUD op de Kaartentafel (`PlayTable`) bevat de knop `"Biedverloop & Traces"` om tijdens het slagenspel de `BiddingInspector` en veilinghistorie te openen.
Reden: Garandeert dat biedbeslissingen, afwijzingen en hand-evaluaties ook tijdens het spelen te raadplegen blijven.

### UI-S112-1
Status: actief
Bron: sessie 112
Besluit: `BiddingInspector` voorzien van een domein-switch (`Biedregels` / `Afspelregels`) naast de zelfstandige `CardPlayInspector`.
Reden: Centrale toegang tot alle spel- en biedregels vanuit beide inspectors.

### UI-S114-1
Status: actief
Bron: sessie 114
Besluit: Vervangen van zwevende inspector-popups en HUD-overlays door een vaste 2-koloms indeling met geïntegreerde `AnalyseSidebar` in zowel `BoardTable` als `GameTable` na slag 13.
Reden: Biedt direct rust en overzicht tijdens nakaarten zonder overlappende vensters.

### UI-S114-2
Status: actief
Bron: sessie 114
Besluit: Berekenen van de DDS-matrix en kaart-evaluaties op de volledige 52-kaarten `actieveDeal` wanneer `displayDeal` door replay minder dan 52 kaarten bevat, met kleur-bekennen validatie op de resterende hand.
Reden: `berekenDoubleDummySlagen` vereist exact 52 kaarten en viel anders stil terug op `null` bij `replayCursor > 0`.

### UI-S114-3
Status: actief
Bron: sessie 114
Besluit: Aanpassen van de twee verouderde label-asserties in `test/kaartentafel-history.test.tsx` (`"Bekijk analyse op de Kaartentafel"` naar `"Bekijk Analyse"` en `"Vrije Kaartentafel"` naar `"Vrij Bord (Analyse)"`) conform Grondregel B6.
Reden: De functionele hernoeming van Kaartentafel naar Analyse in Sessie 114 verving deze UI-teksten bewust.

### UI-S115-1
Status: actief
Bron: sessie 115
Besluit: Introduceren van apart voorkeursveld `analyseModus: 'speler' | 'trainer' | 'developer'` naast `inspectieModus` in `playerPreferences.ts` (standaard `'speler'`).
Reden: `inspectieModus` stuurt de live-biedpauze in `GameTable.tsx`; scheiding voorkomt regressie in het live spel en maakt `Speler` standaard op het Analyse-scherm.

### UI-S115-2
Status: actief
Bron: sessie 115
Besluit: Normaliseren van PBN-rang `'T'` naar `Rang.Tien` in zowel `ddsCardEvaluation.ts` als `HandView.tsx` (ook vóór `evaluerenHand`).
Reden: Voorkomt `TypeError`/`NaN` op HCP en kaartpaden bij spellen uit PBN-import.

### UI-S115-3
Status: actief
Bron: sessie 115
Besluit: Bewust bijwerken van Tests 3 en 4 in `test/analyse-screen-ui.test.tsx` (toevoegen van `initialAnalyseModus` op `BoardTableProps` en splitsen tussen `Speler`/`Trainer` vs `Developer` asserties) conform Grondregel B6.
Reden: De Sessie 115-specificatie verbergt technische regel-IDs en enums bewust in de nieuwe standaardmodus `Speler` en `Trainer`, en reserveert die uitsluitend voor `Developer`.

### UI-S116-1
Status: actief
Bron: sessie 116
Besluit: Default opening-cursor voor `activeerAnalyseNaSpel` en `setActiveGameId` op `cursor: 0`.
Reden: Direct beginhanden zien en vanaf slag 1 stappen met behoud van alle traces.

### UI-S117-1
Status: actief
Bron: sessie 117
Besluit: Rotatieknoppen in HandComposer roteren zowel de 4 handen als gefixeerde sleutelkaarten en spelersposities.
Reden: Voorkomt desynchronisatie na het draaien van lesboekspellen (bijv. uit de NBB Groen-serie).

### UI-S117-2
Status: actief
Bron: sessie 117
Besluit: Bordnummer-invoer past automatisch gever en kwetsbaarheid aan via `bepaalGeverEnKwetsbaarheidVoorBord`.
Reden: Voldoet aan WBF Law 2 / 16-bords cyclusstandaarden.

### UI-S118-1
Status: actief
Bron: sessie 118
Besluit: Bewegingskeuze en tafelselectie in TournamentView dynamisch gekoppeld aan groepscapaciteit (8-16 paren).
Reden: Gebruikersgemak en foutloze orkestratie.

### UI-S120-1
Status: actief
Bron: sessie 120
Besluit: NBB Groen 9 SA-speelplan en regels geïntegreerd in CardPlayInspector en saSpeelplan.
Reden: Transparante educatie en robot-toelichting tijdens afspel van SA-contracten.

### UI-S125-1
Status: actief
Bron: sessie 125
Besluit: `GameTable.tsx` gebruikt de originele gedeelde `deal` in plaats van gemuteerde hand-arrays voor de deal-lifecycle en toont een foutmelding bij ongeldige deals.
Reden: Voorkomt corrupte deal-herladingen na het afspelen van slagen.

### UI-S126-1
Status: actief
Bron: sessie 126
Besluit: Actief biedsysteem en matchende JSON `regelId` worden getoond in `ConventionManagerView`, `BiddingBox` en `BiddingAnalysisModal` zonder wijziging aan bestaande `herkomst.type`-semantiek.
Reden: Directe transparantie aan tafel met behoud van achterwaartse compatibiliteit.

### UI-S127-1
Status: actief
Bron: sessie 127
Besluit: `ConventionManagerView` voorziet elke JSON-conventiefamilie van een stabiele `json-familie-toggle-*` knop onder het Fase 5-overzicht.
Reden: Maakt rechtstreekse inspectie en testen van per-systeem aan/uit-status voor alle vier nieuwe conventies mogelijk.

### UI-S130-1
Status: actief
Bron: sessie 130
Besluit: De 20 conventiefamilies zijn ondergebracht in een vaste 5-fasen systeemkaart (`SYSTEEMKAART_FASEN`) waarbij technische `regelId`'s en prioriteiten standaard verborgen zijn achter een schakelaar `Geavanceerd / Regeldetails`.
Reden: sluit aan op de WBF/NBB-systeemkaart voor bridgespelers terwijl volledige transparantie voor gevorderden en ontwikkelaars behouden blijft.

### UI-S130-2
Status: actief
Bron: sessie 130
Besluit: Inhoudelijke bridge-conflicten (zoals gelijktijdig actieve `multi-landy` + `dont` of `zwakke-twee` + `muiderberg`) worden via `detecteerSysteemConflicten` direct als waarschuwingsbanner getoond zonder de gebruiker hard te blokkeren tijdens het bewerken.
Reden: geeft direct inzicht in overlappende biedbetekenissen terwijl het vrij samenstellen van een eigen systeem soepel blijft.

### UI-S131-1
Status: actief
Bron: sessie 131
Besluit: `RollingTournamentStanding` is gekoppeld aan `tournamentId` en `TournamentView`/`TournamentTraining` resetten alle gespeelde en onthulde borden zodra een nieuw toernooi wordt geladen.
Reden: voorkomt dat gespeelde spelnummers uit een vorig toernooi onbedoeld de kaarten en uitslagen van dezelfde spelnummers in een nieuw ingeladen toernooi onthullen.

### UI-S132-1
Status: actief
Bron: sessie 132
Besluit: Zowel de ingebouwde schema's (Howell, Mitchell, Multiplex NBB '93) als geïmporteerde schema's worden in `TournamentView` vertaald naar `LoopschemaData` zodat elk paar via `genereerPaarLoopbriefje` direct een persoonlijk loopbriefje per ronde kan opvragen.
Reden: geeft spelers direct inzicht in tafel, richting (NZ/OW), tegenstanders en bordnummers per ronde.

### UI-S133-1
Status: actief
Bron: sessie 133
Besluit: De interne engine blijft uitsluitend op canonieke symbolen (`S/H/D/C`, `A/K/Q/J/10`, `1NT`, `X`, `XX`, `north/east/south/west`) rekenen; lokalisatie vindt plaats aan de weergavegrens via `src/i18n/bridgeFormat.ts` en `t(...)`.
Reden: voorkomt taalafhankelijke bugs in regelmatching, PBN/LIN-parsers en DDS-evaluatie.

### UI-S134-1
Status: actief
Bron: sessie 134
Besluit: Conform WBF Law 68C en Law 68D pauzeert een robot-claim het spel vóór de slag begint, legt alle kaarten open op tafel (`alleHandenOpen={true}`) en laat de speler kiezen tussen accepteren of weigeren.
Reden: een claim mag het spel nooit zonder inzage in de kaarten beëindigen.

### UI-S135-1
Status: actief
Bron: sessie 135
Besluit: `BoardTable.tsx` geeft `spelerAanZet` door aan `berekenAnalyseDdsSlagenStatus` en beperkt exacte per-kaart evaluatie tot de actieve hand (`exactDdsToestaan: speler === spelerAanZet`).
Reden: garandeert exacte slag- en kaartbadges zonder overbodige rekentijd op inactieve handen.

### UI-S136-1
Status: actief
Bron: sessie 136
Besluit: Bij regulier spelverloop (geen claim, geen rondgepast spel) pauzeert `GameTable` na slag 13 op `PlayTable` met alle 4 kaarten en winnaarsmarkering zichtbaar totdat de speler op *"Bekijk resultaat"* of het laken klikt, terwijl `onSpelVoltooid` direct bij slag 13 wordt geregistreerd.
Reden: voorkomt dat het resultaatscherm de laatste slag onzichtbaar maakt zonder dat toernooiscoring vertraagt.

### UI-S136-2
Status: actief
Bron: sessie 136
Besluit: `moetResultaatSchermTonen` opent `ScoreScreen` wél direct bij geaccepteerde claims en bij statische beginsituaties zonder gespeelde slag 13 (`huidigeSlag.length === 0 && laatsteSlag.length === 0`).
Reden: behoudt directe score-overgang na claimbevestiging en compatibiliteit met bestaande SSR-tests.

### UI-S137-1
Status: actief
Bron: sessie 137
Besluit: `ConventionManagerView` behoudt `initieleWeergave = 'volledig'` als standaardwaarde en gebruikt `initieleWeergave="overzicht"` in `src/App.tsx`.
Reden: garandeert dat alle bestaande regressietests zonder wijziging of verzwakking (Deel B6) groen blijven terwijl gebruikers de nieuwe rustige overzichtsweergave zien.

### UI-S140-1
Status: actief
Bron: sessie 140
Besluit: `import './index.css';` staat als eerste import in `src/main.tsx` vóór `import App from './App.tsx';`.
Reden: garandeert voorspelbare Tailwind CSS-generatie en CSS-cascadevolgorde in zowel `vite dev` als `vite build`.

### UI-S141-1
Status: actief
Bron: sessie 141
Besluit: `src/main.tsx` importeert `./App` zonder `.tsx`-extensie.
Reden: voorkomt `TS5097` op TypeScript-configuraties zonder `allowImportingTsExtensions`.

### UI-S145-1
Status: actief
Bron: sessie 145
Besluit: Wederzijdse uitsluiting via `exclusieveGroep: "azen-vragen"` automatisch afgedwongen bij activering in `wisselFamilieInProfiel` én bewaakt via `detecteerSysteemConflicten`.
Reden: voorkomt conflicterende 4SA-antwoorden bij handmatige toggles terwijl geïmporteerde profielen een expliciete waarschuwing tonen.

### UI-S146-1
Status: actief
Bron: sessie 146
Besluit: Bestaande test in `test/convention-manager-phase8.test.tsx` (regel 255) aangepast (B6): `wisselFamilieInProfiel` schakelt `zwakke-twee` nu automatisch uit bij activatie van `muiderberg`; de `conflict-2-openingen`-check gebruikt nu expliciet een handmatig gecombineerd profiel.
Reden: de oude test veronderstelde dat twee 2-openingstijlen via `wisselFamilieInProfiel` tegelijk actief bleven, wat met `exclusieveGroep: "twee-openingen"` bewust is opgeheven.

### UI-S148-1
Status: actief
Bron: sessie 148
Besluit: Bestaande test in `test/convention-manager-phase8.test.tsx` (regel 121–126) aangepast (B6): controleert nu `id: opening-1sa-15-17` en `antw-1sa-3sa-manche` i.p.v. de kale substring `opening-1sa-15-17`.
Reden: `opening-1sa-15-17` is nu tevens een familienaam met `data-testid="json-familie-opening-1sa-15-17"` in de standaardweergave.

### UI-S150-1
Status: actief
Bron: sessie 150
Besluit: `detecteerSysteemConflicten` signaleert naast groepsconflicten ook actieve custom `X`-regels op `1SA` naast actieve `dont` (`conflict-custom-strafdoublet-dont`).
Reden: voorkomt botsing tussen eigen strafdoublet en kunstmatig DONT-doublet.

### UI-S156-1
Status: actief
Bron: sessie 156
Besluit: Volledige profiel-export en -herstel (`mybridge-profiel.json`) geïmplementeerd met standaard `<a download>` en `<input type="file">` in `ConventionManagerView`.
Reden: werkt identiek in Firefox, Safari, Chrome, Edge en desktop-builds op Linux, Windows en macOS zonder browser-specifieke permissieprompts.

### UI-S157-1
Status: actief
Bron: sessie 157
Besluit: Universele actie `selecteerBiedSysteemEnOpenSpeeltafel` en `data-testid="btn-kies-en-speel-${profiel.id}"` ingevoerd op elke systeemkaart in `ConventionManagerView` en doorgekoppeld naar `setActiveTab('speeltafel')` in `App.tsx`.
Reden: behandelt de 3 standaardsystemen en extern geïmporteerde/custom JSON-systemen zoals `bridge-tv-v1-12` volledig gelijkwaardig zonder whitelist op vaste systeem-ID's.

### UI-S157-2
Status: actief
Bron: sessie 157
Besluit: Zichtbaarheid van `data-testid="terug-naar-toernooi-btn"` op `GameTable` en `ScoreScreen` expliciet begrensd op `Boolean(isToernooiModus && onTerugNaarToernooi)`.
Reden: voorkomt dat spelers vanuit een regulier oefenspel onbedoeld naar het toernooischerm worden gestuurd wanneer er geen toernooi actief is.

### UI-S158-1
Status: actief
Bron: sessie 158
Besluit: In `BiddingInspector.tsx` zowel bovenaan een systeem-badge (`data-testid="inspector-active-system-badge"`) als per regel een familie-badge (`data-testid="custom-rule-family-badge"`) toegevoegd, gevoed door `resolveBiddingRuleAndFamilyInfo`.
Reden: maakt in zowel Trainer- als Developer-modus direct zichtbaar welk (extern/custom) systeem actief is en uit welke conventiefamilie een regel afkomstig is.

### UI-S159-1
Status: actief
Bron: sessie 159
Besluit: Leermodus-schakelaar zowel in de vaste bovenbalk van `GameTable.tsx` als in de voorkeurenmodal geplaatst.
Reden: een speler moet tijdens het oefenen direct met één klik de leermodus kunnen in- en uitschakelen zonder naar instellingen te hoeven navigeren.

### UI-S159-2
Status: actief
Bron: sessie 159
Besluit: Suggesties (zowel bod als speelkaart) worden nooit stilzwijgend automatisch uitgevoerd.
Reden: didactische regels vereisen dat de speler de suggestie eerst leest en zelf bewust kiest om deze op te volgen.

### UI-S160-1
Status: actief
Bron: sessie 160
Besluit: De losse schermknoppen vervangen door 4 vaste pijlers (Spelen, Analyse & Handwerkplaats, Biedsysteem, Voorkeuren) met een compacte statusbalk rechts.
Reden: creëert rust en een heldere mentale scheiding tussen actief spelen, analyseren, conventiebeheer en persoonlijke instellingen.

### UI-S160-2
Status: actief
Bron: sessie 160
Besluit: De Start-Hub toont drie prominente keuzekaarten (Vrij Spel, Toernooi, Verder/Inspector) als rustig startpunt voor de individuele bridger.
Reden: voorkomt dat een speler direct in een abstracte tafel valt zonder overzicht van actieve opties of recente spellen.

### UI-S160-3
Status: actief
Bron: sessie 160
Besluit: Binnen Analyse & Handwerkplaats opent de Bidding Inspector standaard met het meest recent voltooide spel uit `gameHistoryStore`.
Reden: elimineert de noodzaak om na afloop van een spel handmatig naar dat spel te moeten navigeren.

### UI-S160-4
Status: actief
Bron: sessie 160
Besluit: Knoppen in ScoreScreen en HandComposer voorzien van backwards-compatible aliassen en screen-reader attributen.
Reden: garandeert strikte conformiteit met eerdere tests en voorkomt regressies conform B6.

### UI-S162-1
Status: actief
Bron: sessie 162
Besluit: In `PlayerPreferencesModal.tsx` zijn verborgen indicator-elementen behouden voor `signalsystem-option-STANDARD_HIGH_LOW` en `signalsystem-option-SCHIEDAMS_DISCARD`.
Reden: Grondregel B6 (nooit een test verzwakken); bestaande integratietests blijven slagen terwijl de gebruikersinterface netjes is opgeschoond.

### UI-S163-1
Status: actief
Bron: sessie 163
Besluit: Alle dropdowns in de Systeemkaart zijn volledig modulaire keuzes geworden die direct doorwerken in het gedrag van de robotspelers aan tafel.
Reden: garandeert dat de UI-instellingen exact overeenkomen met het gedrag van de AI-motoren aan de speeltafel.

### UI-S168-1
Status: actief
Bron: sessie 168
Besluit: In `ConventionManagerView.tsx` onder Hoofdstuk 6 ("Uitkomen & Signaleren") een read-only samenvattingsbadge en een bewerkbare checkbox (`data-testid="checkbox-smith-echo"`) voor Smith-echo toegevoegd.
Reden: maakt Smith-echo per systeemkaart inzichtelijk en instelbaar.

### UI-S169-1
Status: actief
Bron: sessie 169
Besluit: In `ConventionManagerView.tsx` de foutieve `t('conventies.*')`-sleutels vervangen door `t('biedsysteem.*')` en voorzien van heldere spelerstaal in `nl.ts`, `en.ts` en `fr.ts` plus een korte toelichting in `sectie-profiel-backup`.
Reden: doordat de namespace `conventies` niet bestond, toonde de UI letterlijk de ruwe sleutelnamen (`conventies.exporteerVolledigProfielKnop` e.d.) en was het doel van de 3 knoppen onduidelijk voor spelers.

### UI-S170-1
Status: actief
Bron: sessie 170
Besluit: `learningMode` vervangen door `wedstrijdregels: boolean` met omgekeerde migratie bij het laden van oude profielen.
Reden: bestaande spelers behouden zo hun voorkeurshouding voor hints en undo.

### UI-S170-2
Status: actief
Bron: sessie 170
Besluit: In `ConventionManagerView.tsx` verbergt `detail` bij vaste systemen de vergrendelde boom en toont alleen samenvatting, toegestane varianten en kloon-CTA (`volledig` blijft intact).
Reden: duidelijker onderscheid tussen vaste en eigen systemen zonder breuk van integratietests.

### UI-S171-1
Status: actief
Bron: sessie 171
Besluit: Dummy-troefsortering gecentraliseerd in `bepaalDummyKleurVolgorde` (`bridgeConstants.ts`) conform WBF Law 41D.
Reden: één zuivere functie bedient zowel horizontale handen als verticale OW-rijen en behoudt `♠ ♥ ♦ ♣` bij SA.

### UI-S171-2
Status: actief
Bron: sessie 171
Besluit: Voorbeeldtoernooien via Vite `?raw`-imports in `TournamentView.tsx` aangeboden i.p.v. auto-load bij mount.
Reden: het toernooischerm start leeg terwijl gebruikers met één klik een geldig PBN-toernooi kunnen openen.

### UI-S171-3
Status: actief
Bron: sessie 171
Besluit: `CompactToernooiHand` rendert tekstuele kleursymbolen en rangletters op een donkere kaart i.p.v. `<HandView>`-SVG's.
Reden: alle vier handen blijven in één oogopslag leesbaar naast het bordoverzicht.

### UI-S171-4
Status: actief
Bron: sessie 171
Besluit: `Toernooi afsluiten` toont alleen bij deels gespeelde voortgang een bevestigingsmodal (`vereistVoortijdigAfsluitBevestiging`) en sluit bij 0 of alle gespeelde borden direct via `handleSluitToernooi`.
Reden: voorkomt onbedoeld dataverlies bij voortijdig stoppen zonder extra drempel op ongespeelde of voltooide toernooien.

### UI-S172-1
Status: actief
Bron: sessie 172
Besluit: Tailwind v4 `@custom-variant dark (&:where(.dark, .dark *, [data-theme="dark"], [data-theme="dark"] *))` gekoppeld aan `themeManager.ts` op `<html>`.
Reden: licht, donker en `'system'` via `matchMedia` werken direct zonder flikkering en blijven testbaar met zuivere DOM-adapters.

### UI-S172-2
Status: actief
Bron: sessie 172
Besluit: Speeltafel-lakenkleuren (`#246637`, `#1b4d29`, `#0F5132`) en witte kaartvlakken expliciet buiten de dark/light-paletwisseling gehouden.
Reden: de kaarttafel behoudt altijd herkenbaar hoog contrast.

### UI-S172-3
Status: actief
Bron: sessie 172
Besluit: Pure PBN-werkplaatslogica geïsoleerd in `src/engine/composer/pbnWorkshop.ts`.
Reden: kaartvalidatie, randomisatie-injectie en `[Auction]`-conversie blijven puur en unit-testbaar los van React.

### UI-S173-1
Status: actief
Bron: sessie 173
Besluit: In `AnalyseTrickTable.tsx` de aparte `Uitkomer`- en `Winnaar`-kolommen laten vallen ten gunste van een rustige 5-koloms indeling (`# | N | O | Z | W`) met klikbaar slagnummer (`trick-jump-btn-${slag}`) en directe markering van uitkomer (`▸`) en winnaar (`✓`) op de kaartcel zelf (inclusief bewuste testaanpassing conform B6).
Reden: voorkomt visuele drukte en krappe kolommen in de 420px-sidebar.

### UI-S173-2
Status: actief
Bron: sessie 173
Besluit: In de DDS-tabel het maakbare contractniveau (`(niveau + speelsoort)` vanaf 7 slagen) horizontaal achter het aantal te behalen slagen op dezelfde regel geplaatst (`inline-flex items-baseline gap-1 whitespace-nowrap`).
Reden: houdt de tabelrijen laag en rustig leesbaar.

### UI-S174-1
Status: actief
Bron: sessie 174
Besluit: Op de Analysetafel (`BoardTable.tsx`) blijft de kompas-indeling (Noord boven, West-Slagarena-Oost midden, Zuid onder) behouden en krijgen alleen de Noord- en Zuid-hand `opEenRij={true}` in `HandView.tsx`.
Reden: hierdoor staan de 13 kaarten van Noord en Zuid net als op de Speeltafel elk op 1 horizontale rij in plaats van 4 verticale kleurrijen.

### UI-S174-2
Status: actief
Bron: sessie 174
Besluit: Voor de 4 kleurrijen van Oost en West (`!opEenRij`) wordt bij meer dan 4 kaarten in één kleur een waaier-overlap (`flex-nowrap` met `-space-x-2.5` t/m `-space-x-4.5`) toegepast, met de DDS-badge linksonder (`bottom-0.5 left-0.5`) op de onbedekte linkerstrook.
Reden: voorkomt dat een 5-, 6-, 7- of 8-kaart naar een tweede regel omslaat, terwijl rang, kleursymbool en DDS-badge van elke kaart direct leesbaar blijven.

### UI-S175-1
Status: actief
Bron: sessie 175
Besluit: Zowel `attributie` als `metadata.attributie` van een `BiedSysteem` zijn meertalige `BiedTekstVeld`-objecten (`nl`, `en`, `fr`) die in de Systeemkaart, de korte/lange PDF-systeemkaart en `ⓘ Over & Spelregels` worden getoond.
Reden: garandeert dat de 3-talige attributie naar C.C. Wei (1969) overal zichtbaar is.

### UI-S176-1
Status: actief
Bron: sessie 176
Besluit: Zowel in het Biedsystemen-scherm, het Toernooischerm als de Handwerkplaats zijn de laadknoppen gecombineerd met een subtiele downloadknop.
Reden: gebruikers kunnen zo naar keuze direct interactief spelen of het ruwe bestand downloaden ter inspectie en uitwisseling.

### UI-S177-1
Status: actief
Bron: sessie 177
Besluit: Ongespeelde spellen worden niet in de vergelijkingstabel getoond en ontgrendelen pas bord voor bord wanneer de speler een bord heeft afgerond.
Reden: vooraf tonen van contracten en scores uit de Gesloten en Open Kamer lekt spoilers; pas na het voltooien van een bord wordt de vergelijking getoond.

### UI-S178-1
Status: actief
Bron: sessie 178
Besluit: Na het inladen van een `.rrs`-bestand toont het toernooischerm een compacte paarse statusstrook met toernooinaam, aantal spellen en speeltype.
Reden: de gebruiker krijgt direct duidelijke feedback dat het lokale bestand succesvol is geparseerd en weet meteen welke toernooivorm actief is.

### UI-S180-1
Status: actief
Bron: sessie 180
Besluit: De Spelgeschiedenis is ondergebracht als volwaardig subtabblad in `Analyse & Handwerkplaats` met een directe snelkoppeling op de `Start-Hub`.
Reden: de vier vaste hoofdpijlers in de navigatiebalk blijven behouden terwijl spelers zowel na een sessie als vanaf het startscherm in één klik bij recente spellen en debug-exports kunnen.

### UI-S181-1
Status: actief
Bron: sessie 181
Besluit: De spoilerbeveiliging houdt `showAllAnalyses` standaard op `false` en verbergt zowel het `Max. resultaat (RRS)`-badge als de RRS-uitkomst en het aanbevolen biedverloop totdat een bord zelf is gespeeld of de speler expliciet *Toon alle analyses* inschakelt.
Reden: voorkomt onbedoelde spoilers tijdens blind trainen terwijl studieboekgebruik met één klik mogelijk blijft.

### UI-S182-1
Status: actief
Bron: sessie 182
Besluit: Voor de Ko-fi steunknop is bewust gekozen voor een regulier `<a>`-element met `target="_blank" rel="noopener noreferrer"` zonder externe Ko-fi widgets of `<script>`-embeds.
Reden: voorkomt derde-partij tracking, cookies en CSP-problemen binnen de applicatie.

### UI-S182-2
Status: actief
Bron: sessie 182
Besluit: De URL en zichtbaarheid lopen centraal via `KOFI_SUPPORT_URL` en `isSupportLinkEnabled` in `src/config/support.ts`, zodat uitschakelen of wijzigen zonder UI-aanpassing mogelijk is.
Reden: scheiding van configuratie en presentatie.

### UI-S183-1
Status: actief
Bron: sessie 183
Besluit: `BiddingTracePanel` wordt uitsluitend gerenderd wanneer `devBiddingTraceEnabled` actief is (`localStorage` of `?dev=1`).
Reden: de gebruikersinterface blijft voor gewone spelers volledig ongewijzigd.

### UI-S185-1
Status: actief
Bron: sessie 185
Besluit: In `PbnModal.tsx` is Scenario 1 (`heeftResultaten === false`) aangevuld met een directe actieknop `Open als Toernooi` (`importeer-nieuw-toernooi-btn`) zonder `import-keuzescherm` te tonen.
Reden: laat gebruiker een multi-board `.dlm`-set direct als toernooi met `Headline` starten terwijl het enkelvoudige Scenario-1 keuzegedrag intact blijft.

### UI-S186-1
Status: actief
Bron: sessie 186
Besluit: In `TournamentTraining.tsx` toont `butler-spellenlijst-tabel` uitsluitend door de speler gespeelde borden (`r.isPlayedByUser === true`).
Reden: handhaaft de strikte spoilerbeveiliging op nog onbespeelde toernooispellen.

### UI-S188-1
Status: actief
Bron: sessie 188
Besluit: Trace-modals en trace-knoppen verwijderd en `BiddingTracePanel` plus de developer-trace in `AnalyseSidebar` achter een dubbele poort geplaatst (`developer`-modus én `devBiddingTraceEnabled` beiden actief).
Reden: houdt de speeltafel en analyseschermen vrij van technische trace-UI in Speler- en Trainermodus, terwijl de developer trace zichtbaar is zodra zowel Developer-modus als Developer Trace aan staan.

### UI-S188-2
Status: actief
Bron: sessie 188
Besluit: In `BiddingHistory.tsx` en `BiddingBox.tsx` wordt uitlegtekst bij een bod uitsluitend gerenderd wanneer `bod.alert === true` en is `laatste-bod-regel-badge` verwijderd.
Reden: conform Opdracht 188 en WBF Law 20F tonen alleen gealerteerde biedingen een zichtbare alert-uitleg aan tafel en tonen niet-gealerteerde biedingen uitsluitend het bod zelf.

### UI-S188-3
Status: actief
Bron: sessie 188
Besluit: In `GameTable.tsx` en `AnalyseSidebar.tsx` worden trainer-toelichtingen buiten Trainermodus (`speler` / `off`) verborgen en in Trainermodus beperkt tot 1–2 korte zinnen zonder regel-ID's, afgewezen kandidaten of regelbomen.
Reden: scheidt de standaard spelersmodus strikt van de Trainermodus en voorkomt technische overload.

### UI-S195-1
Status: actief
Bron: sessie 195
Besluit: `berekenSpeelplanTraceOverzicht` bewust synchroon geïmplementeerd (zonder async DDS-aanroep in renderpad).
Reden: Zo actualiseert het speelplan bij elke slag op Speeltafel en replay-stap op Kaartentafel direct in `useMemo`, inclusief onder `renderToStaticMarkup`.

### UI-S195-2
Status: actief
Bron: sessie 195
Besluit: In `BiddingTracePanel` blijven zowel `Bied- & Speelplan Trace` als de sectietitel `Biedmotor Trace` en filtertabs (`Alles` / `Speelplan` / `Biedmotor Trace`) standaard in `Alles`-modus zichtbaar.
Reden: Beide traces zijn in één oogopslag controleerbaar zonder bestaande trace-tests te breken.

### UI-S196-1
Status: actief
Bron: sessie 196
Besluit: De wederzijdse koppeling tussen `alleenZwakkeTweeHoog` en de uitbreidingen (`inclusiefSterkeSA`, `inclusiefSemiforcingLaag`) zit centraal in `wisselFamilieOptieInProfiel` via `pasMulti2dSubOptieKoppelingToe`.
Reden: Zowel de UI-selects in `ConventionManagerView` als directe engine-calls gedragen zich daardoor identiek zonder gedupliceerde state-logica.

### UI-S203-1
Status: actief
Bron: sessie 203
Besluit: Backup & Restore verplaatst van `ConventionManagerView` naar `PlayerPreferencesModal`.
Reden: profielbeheer hoort bij app-brede voorkeuren.

### UI-S203-2
Status: actief
Bron: sessie 203
Besluit: Overzicht gesplitst in pill-tabs `Biedsystemen` en `Voorbeeldsystemen` en secties `Eigen & Geïmporteerde systemen` (boven) vs. `Standaardsystemen` (onder).
Reden: snellere toegang en rustigere hiërarchie.

### UI-S203-3
Status: actief
Bron: sessie 203
Besluit: `Eigen` vs. `Geïmporteerd` afgeleid uit profiel-ID (`gebruiker-` vs. `import-`/voorbeeld/extern) en `bronSysteemId` zonder JSON-schemawijziging.
Reden: compatibiliteit met bestaande opgeslagen systemen.

### UI-S203-4
Status: actief
Bron: sessie 203
Besluit: Bestaande tests bijgewerkt per Grondregel B6 voor verplaatste UI (`test/persistentStorage.test.ts` #4 verplaatst naar `PlayerPreferencesModal`; `test/examplesRegistry.test.ts` en `test/precisionSystem.test.ts` gebruiken `initieleOverzichtTab: 'voorbeeldsystemen'`).
Reden: geteste UI verhuisde bewust naar Voorkeuren en Tab 2.

### UI-S203-5
Status: actief
Bron: sessie 203
Besluit: Rechterbovenhoek met NZ/OW-systeemnamen en herhaalde `1SA-bereik · Hoge kleuren`-omschrijving verwijderd uit `SysteemkaartPdfView` en legacy printweergave.
Reden: systeemkaart-PDF beschrijft één systeem zonder ruis of dubbele samenvatting.

### UI-S204-1
Status: actief
Bron: sessie 204
Besluit: Secundaire systeemacties (PDF kort/uitgebreid, Kloon, Exporteer JSON, Hernoem, Verwijder) gebundeld in een per-kaart `⋮`-menu en Actief-NZ-systeem getoond als statusbadge `Actief (NZ)` i.p.v. `Kies & Speel`.
Reden: voorkomt visuele herhaling van 6–8 knoppen per systeemkaart.

### UI-S204-2
Status: actief
Bron: sessie 204
Besluit: Pure helpermodule `src/engine/conventieBibliotheekHelpers.ts` toegevoegd voor categorie-indeling en het strippen van regex-ankers (`^(PAS-)*`) naar leesbare Nederlandse/Engelse/Franse biedsequenties.
Reden: houdt bieddefinitie-opmaak I/O-vrij en zelfstandig testbaar.

### UI-S204-3
Status: actief
Bron: sessie 204
Besluit: Bestaande UI-tests bijgewerkt per Grondregel B6: `test/navigationAndSystemSelection.test.ts` controleert `badge-actief-nz-nbb-biedermeijer-groen` voor het actieve NZ-systeem; `test/opdracht169UiOpschoning.test.tsx`, `test/sessie203BiedsystemenUi.test.tsx` en `test/convention-manager-ux.test.tsx` openen `initieelOpenActiesMenuId` om PDF-/hernoem-/verwijderacties in het `⋮`-menu te verifiëren.
Reden: deze acties en statusindicatoren verhuisden bewust door het Sessie 204-ontwerp.

### UI-S204-4
Status: actief
Bron: sessie 204
Besluit: `test/sessie204BiedsystemenUi.test.tsx` stript HTML-tags bij titelcontroles met kleursymbolen (`2♣`, `2♥ / 2♠`).
Reden: `ConventieBibliotheekView` rendert kleursymbolen voor WCAG-contrast in afzonderlijke gekleurde `<span>`-elementen.

### UI-S205-1
Status: actief
Bron: sessie 205
Besluit: `PlayerPreferencesModal` opgedeeld in 4 pill-tabs (`presentatie`, `sortering`, `niveau`, `backup`) met `initieleTab` en `initieelDevTraceBevestigingOpen` props voor SSR-testbaarheid.
Reden: voorkomt een lange scrolllijst en sluit aan bij de navigatiestijl van `ConventionManagerView`.

### UI-S205-2
Status: actief
Bron: sessie 205
Besluit: Pure helper `verwerkDevTraceToggleKlik` geëxporteerd vanuit `PlayerPreferencesModal.tsx` om de tweestaps-bevestiging voor Developer Trace deterministisch zonder DOM-event-mocking te testen.
Reden: houdt statische UI-logica verifieerbaar onder Vitest zonder `jsdom`.

### UI-S205-3
Status: actief
Bron: sessie 205
Besluit: *"Op HCP-waarde"* verwijderd uit de UI van Tab 2 terwijl `'hcp'` in `sorteerHand` (`src/utils/playerPreferences.ts`) behouden blijft.
Reden: oudere opslag en pure sorteer-unit-tests blijven backwards-compatibel.

### UI-S205-4
Status: actief
Bron: sessie 205
Besluit: Bestaande UI-tests bijgewerkt per Grondregel B6: `test/sessie-60-player-preferences.test.tsx`, `test/sessie-63-trick-delay-ow.test.tsx`, `test/opdracht169UiOpschoning.test.tsx` en `test/learningMode.test.ts` openen `initieleTab: 'sortering'` (zonder `Op HCP-waarde`); `test/bidding-inspector.test.tsx` en `test/biddingTrace.test.ts` openen `initieleTab: 'niveau'` (met `Speler` i.p.v. `Uitgeschakeld`); `test/persistentStorage.test.ts` en `test/sessie203BiedsystemenUi.test.tsx` openen `initieleTab: 'backup'`; `test/cardplay-inspector.test.tsx` controleert dat het oude Signaleersysteem-blok uit `PlayerPreferencesModal` is verdwenen en op `ConventionManagerView` (`uitkomen-signaleren`) staat.
Reden: deze secties en labels zijn bewust verplaatst of opgeschoond in Sessie 205.

### UI-S206-1
Status: actief
Bron: sessie 206
Besluit: Nieuwe namespaces `header` en `voorkeuren` ondergebracht in `nl.ts`, `en.ts` en `fr.ts` zodat de bestaande `navigatie`-sleutels voor tests in Sessie 133 ongewijzigd blijven.
Reden: voorkomt regressies in `test/i18n-foundation.test.ts`.

### UI-S206-2
Status: actief
Bron: sessie 206
Besluit: Taalkeuzeknoppen in `PlayerPreferencesModal` gebruiken vaste endoniemen (`Nederlands`, `English`, `Français`) i.p.v. vertaalsleutels.
Reden: gebruikers kunnen ongeacht de huidige taal altijd hun eigen taal herkennen en terugschakelen.

### UI-S206-3
Status: actief
Bron: sessie 206
Besluit: Klikken op een taal in `PlayerPreferencesModal` werkt de actieve UI-taal direct live bij (`setActieveAppTaal`), terwijl `Annuleren` terugkeert naar de opgeslagen voorkeurstaal en `Voorkeuren Opslaan` naar `localStorage` persisteert.
Reden: combineert directe visuele feedback met veilig annuleergedrag.

### UI-S206-4
Status: actief
Bron: sessie 206
Besluit: In `test/sessie-60-player-preferences.test.tsx` in `beforeEach` naast `localStorageMock.clear()` ook `stelActieveTaalIn('nl')` toegevoegd (zonder enige test-assertie aan te passen).
Reden: de voorafgaande `savePreferences({ ..., taal: 'en' })`-test wijzigde via `userPreferencesStore` de globale module-taalstate, waardoor de daaropvolgende UI-test buiten `I18nProvider` zonder deze isolatiereset Engels renderde.

### UI-S207-1
Status: actief
Bron: sessie 207
Besluit: `X` en `XX` zijn in `BiddingBox.tsx` en `BiddingHistory.tsx` behouden als universele biedbox-notatie (`SA`/`NT` en `Pas`/`Pass`/`Passe` wel gelokaliseerd).
Reden: houdt de compacte weergave rustig en compatibel met bestaande Biedbox-tests.

### UI-S207-2
Status: actief
Bron: sessie 207
Besluit: Onzichtbare `data-testid`-markers (`wbf-art-65-slagen`, `wbf-art-65-rand-ow`, `wbf-art-65-rand-nz`, `bidding-box-compact`) zijn behouden zonder zichtbare wetslabels.
Reden: voorkomt breuk in bestaande DOM-structuurtests.

### UI-S207-3
Status: actief
Bron: sessie 207
Besluit: Conform Grondregel B6 zijn 9 UI-tests bijgewerkt op de verwijderde WBF-teksten en gelokaliseerde UI-strings: `game-flow.test.tsx` (`Biedbox`), `play-ui-koppeling.test.tsx` (`Slagenspel`), `robot-claim.test.tsx` (`Robot West claimt de resterende 3 slagen`), `sessie-58-gecomprimeerde-biedbox.test.tsx` (`Alerts & Conventies`), `claim-engine.test.tsx` (alleen UI-test op `ClaimModal`: `Automatische DDS Wedstrijdleider Adjudicatie`), `claim-slider.test.tsx` (`Law 68A`/`Law 69` verwijderd), `play-trick-delay-score.test.tsx` (`Slagentelling`, `Specificatie Scoretelling`), `bidding-analysis.test.tsx` (`Alert & Toelichting`) en `deal-integrity-bugfix.test.tsx` (`Oost heeft 2 kaarten`).
Reden: asserties toetsten oude zichtbare UI-teksten die in Sessie 207 bewust zijn opgeschoond.

### UI-S208-1
Status: actief
Bron: sessie 208
Besluit: De tab `Bidding Inspector` is uitsluitend zichtbaar in `Developer`-modus en de dubbele kaartkleurenknop (`toggle-kaartkleuren-btn`) is verwijderd van `BoardTable`.
Reden: houdt de Analyse-omgeving voor spelers en trainers rustig en laat kaartkleuren centraal via Voorkeuren lopen.

### UI-S208-2
Status: actief
Bron: sessie 208
Besluit: Conform Grondregel B6 zijn 2 bestaande tests bijgewerkt: `appNavigationArchitecture.test.ts` (zet `inspectieModus: 'developer'` vóór het renderen van `actieveSubTab="inspector"`) en `opdracht172ThemaEnHandwerkplaats.test.tsx` (zet `inspectieModus: 'developer'` voor de Inspector-test en controleert de nieuwe tabnaam `'Handen & PBN-editor'`).
Reden: beide tests toetsten de oude tabnaam en standaard-zichtbaarheid van `Bidding Inspector` die in Sessie 208 expliciet zijn gewijzigd.

### UI-S209-1
Status: actief
Bron: sessie 209
Besluit: Op het welkomstscherm (`StartHub.tsx`) is de knop `Open Bidding Inspector` gekoppeld aan de `Developer`-modus en zijn een gereserveerd logo-slot (`start-hub-logo-slot`) en CSS-variabele `--mybridge-hero-bg-image` toegevoegd.
Reden: houdt het hoofdscherm rustig voor spelers en trainers en bereidt de hero-banner voor op toekomstige branding zonder het huidige kleurenschema te verstoren.

### UI-S209-2
Status: actief
Bron: sessie 209
Besluit: Het scherm `Over MyBridge & Credits` (`OverMyBridgeView` in `App.tsx`) toont de 4 sterke punten, de C.C. Wei Precision-attributie en de Credits uitsluitend in de actief gekozen taal (`NL`, `EN` of `FR`) zonder WBF Law-nummers of technische architectuurtermen.
Reden: vervangt technisch jargon en drietalige tekstherhaling door heldere, toegankelijke spelerstaal.

### UI-S209-3
Status: actief
Bron: sessie 209
Besluit: Conform Grondregel B6 zijn 2 bestaande tests bijgewerkt op de nieuwe teksten en Developer-zichtbaarheid van Sessie 209: `appNavigationArchitecture.test.ts` (controleert de nieuwe kaarttitel `'Toernooien & Competitie'` en zet `inspectieModus: 'developer'` voor de `start-hub-verder-btn` check) en `supportAndCredits.test.ts` (controleert de bijgewerkte Franse Ko-fi tekst `'Soutenir ce projet passion (Ko-fi)'`).
Reden: beide tests toetsten de oude UI-labels die in Sessie 209 expliciet zijn herzien.

### UI-S210-1
Status: actief
Bron: sessie 210
Besluit: De doorlopende spelteller voor Vrij Spel wordt onder `mybridge_free_play_board_number` opgeslagen via `src/utils/playerPreferences.ts`.
Reden: houdt de engine-module `src/engine/dealer.ts` volledig puur en vrij van browser-I/O conform Grondregel B10.

### UI-S210-2
Status: actief
Bron: sessie 210
Besluit: De subtiele resetknop (`data-testid="reset-spelnummer-btn"`) in `SpelKwetsbaarheidBadge` wordt uitsluitend getoond bij `boardNumber > 1` buiten toernooimodus, met volledige NL/EN/FR tooltips (`speeltafel.resetSpelNummerTooltip`).
Reden: houdt de speeltafel op Spel 1 en tijdens toernooien rustig en biedt vanaf Spel 2 een onopvallende terugkeer naar Spel 1.

### UI-S211-1
Status: actief
Bron: sessie 211
Besluit: Modus-keuze en telmethode staan in `TournamentView` samen op één horizontale regel (`data-testid="toernooi-compacte-bovenbalk"`).
Reden: bespaart verticale ruimte.

### UI-S211-2
Status: actief
Bron: sessie 211
Besluit: Het RRS-infoblok (`data-testid="rrs-advies-paneel"`) wordt alleen getoond bij `isRrsTournament && isCurrentBoardRevealed` (nooit bij `.pbn`).
Reden: voorkomt spoilers en elimineert dubbel commentaar.

### UI-S211-3
Status: actief
Bron: sessie 211
Besluit: Alle overgebleven Nederlandse teksten op het toernooidashboard zijn via `TRAINING_UI_TEKSTEN` meertalig (NL/EN/FR).
Reden: voorkomt taalmix.

### UI-S212-1
Status: actief
Bron: sessie 212
Besluit: Overzichtstabellen (`viertallen-vergelijking-tabel`, `butler-spellenlijst-tabel`, `paren-spellenlijst-tabel`) staan onderaan onder `actief-bord-arena`.
Reden: houdt de volgorde stepper -> 1-regelig bordresultaat -> handendiagram/frequentiestaat identiek bij elke telmethode terwijl bestaande test-IDs behouden blijven.

### UI-S212-2
Status: actief
Bron: sessie 212
Besluit: De frequentiestaat berekent per rij het IMP-verschil t.o.v. de datumscore (Paren/Butler) of de Gesloten Kamer (Viertallen) met `impVerschil`.
Reden: maakt in één oogopslag zichtbaar hoe elke zaalscore zich in IMPs vertaalt.

### UI-S213-1
Status: actief
Bron: sessie 213
Besluit: Alleen de presentatielaag (`PlayTable.tsx`, `GameTable.tsx`) roteert 90° met de klok mee; interne deal-data en 4-koloms biedtabellen (`N O Z W`) blijven ongewijzigd.
Reden: voorkomt dat bied- en DDS-logica moeten worden herschreven en sluit aan bij standaard bridgetoernooitafels.

### UI-S214-1
Status: actief
Bron: sessie 214
Besluit: Engine-regelcatalogi (`biddingRuleCatalog.ts`, `cardPlayRuleCatalog.ts`, `examplesRegistry.ts`) zijn ongewijzigd gelaten; UI-componenten vertalen meldingen, koppen en kaart-/bodnotatie in de presentatielaag.
Reden: borgt backwards compatibility met bestaande engine-, inspector- en NL-snapshot-tests conform Grondregel B6.

### UI-S214-2
Status: actief
Bron: sessie 214
Besluit: `Card.tsx` normaliseert `TaalOptie` (`'de'` valt terug op `'nl'` voor de i18n-catalogus en honneurletter, terwijl `getCardAssetPath` de oorspronkelijke `TaalOptie` ontvangt).
Reden: houdt strikte TypeScript-compatibiliteit (`OndersteundeTaal` vs `TaalOptie`) zonder SVG-assets te breken.

### UI-S214-3
Status: actief
Bron: sessie 214
Besluit: `test/i18n-foundation.test.ts` (Grondregel B6): de 3 fallback-assertions verwijderen tijdelijk (via `try/finally`) de geteste `foutmeldingen`-sleutel uit `enVertalingen`/`frVertalingen` in plaats van te veronderstellen dat die sleutel onvertaald in productie ontbreekt.
Reden: door 100% sleutelpariteit in Sessie 214 zijn alle productiesleutels vertaald, terwijl het NL-fallbackmechanisme onverkort streng getest blijft.

### UI-S215-1
Status: actief
Bron: sessie 215
Besluit: `GameTable` gebruikt `formatClaimToelichting` op opgeslagen claimmeldingen en `BiddingHistory` hergenereert cached analyses wanneer de UI-taal wijzigt.
Reden: wisselen tussen NL/EN/FR werkt direct reactief op reeds getoonde meldingen en biedgeschiedenis.

### UI-S216-1
Status: actief
Bron: sessie 216
Besluit: Alle UI-teksten, lijnlabels (`X-lijn` / `Division X`), contracten (`SA`/`NT`), windrichtingen (`N/O/Z/W` · `N/E/S/W` · `N/E/S/O`) en uitkomstkaarten worden reactief geformatteerd in NL, EN en FR.
Reden: voldoet volledig aan Grondregel B16.

### UI-S217-1
Status: actief
Bron: sessie 217
Besluit: `normaliseerClubContractKort` en `formatClubContractVoorTaal` zorgen ervoor dat zowel de spelerrij als de 5 fictieve tafels in de kolom Contract uitsluitend het compacte contracttoken (`3♥`, `3SA` / `3NT`, `4♠X`) tonen in NL, EN en FR.
Reden: de leider staat al in de aangrenzende kolom Leider (Grondregel B16).

### UI-S218-1
Status: actief
Bron: sessie 218
Besluit: Alle nieuwe en bijgewerkte advancer-biedregels en hun weergave in de Biedinspector zijn direct meertalig (`NL` / `EN` / `FR`) opgeleverd.
Reden: naleving van Grondregel B16.

### UI-S219-1
Status: actief
Bron: sessie 219
Besluit: Alle nieuwe familienamen (`Gambling 3SA` / `Gambling 3NT` / `3SA Gambling`), regelteksten, systeemkaart-PDF-vermeldingen en Biedinspector-uitleg zijn direct meertalig voor NL, EN en FR opgeleverd.
Reden: voldoet aan Grondregel B16.

### UI-S220-1
Status: actief
Bron: sessie 220
Besluit: Conform WBF Law 40B2(a) (geen geheugensteun voor eigen afspraken) toont het klikken op een bod van de eigen partij (partner of zelf) tijdens actief spel nooit de systeemkaart of handwaardering.
Reden: officiële wedstrijdregels verbieden geheugensteun aan tafel voor eigen conventies tijdens het spel.

### UI-S220-2
Status: actief
Bron: sessie 220
Besluit: Tegenstander-bieduitleg tijdens spel toont uitsluitend de beloofde betekenis volgens het geconfigureerde systeem van de tegenpartij (bijv. NBB Standaard Hoog), nooit de daadwerkelijke kaarten of exacte HCP van de robot.
Reden: voorkomt dat de speler via de UI voorkennis krijgt over de verborgen hand van de tegenstander.

### UI-S220-3
Status: actief
Bron: sessie 220
Besluit: Alle labels, titels en waarschuwingsmeldingen zijn 100% meertalig opgeleverd voor NL, EN en FR.
Reden: waarborgt naleving van Grondregel B16.

### UI-S221-1
Status: actief
Bron: sessie 221
Besluit: Op desktop en schermen met `height > 540px` blijft de oorspronkelijke full-width gestapelde weergave (`BiddingBox` boven Zuid-hand) en de originele Tailwind-kaartgrootte (`w-14 h-20`, `w-10 h-14`, `w-7 h-10`) ongewijzigd; de zij-aan-zij biedlayout en fluid-kaartschaling worden uitsluitend op compact landscape (`max-height: 540px`) toegepast.
Reden: voorkomt dat kaarten en Biedbox op desktop smal worden of dat een `max-height: 100dvh` container de footer halverwege het Analysescherm plaatst.

### UI-S221-2
Status: actief
Bron: sessie 221
Besluit: `BiddingBox` schakelt automatisch naar de compacte 3-rijen modus wanneer de beschikbare vensterruimte beperkt is (`innerWidth < 900` of `innerHeight <= 820` of `isCompactLandscape`).
Reden: houdt de Biedbox op lagere schermen en tablets compact zonder handmatige omschakeling.

### UI-S221-3
Status: actief
Bron: sessie 221
Besluit: De laatste-slag weergave en alle nieuwe UI-labels zijn direct meertalig (`NL` / `EN` / `FR`) en met 1 tik te openen en sluiten.
Reden: touchscreens hebben geen `:hover`-staat en Grondregel B16 vereist volledige drietaligheid.

### UI-S227-1
Status: actief
Bron: sessie 227
Besluit: Op mobiel en tablet (`width < 1024`, `height <= 540` of `tablet-landscape`) gebruikt `GameTable` een `100dvh` (`overflow-hidden`) container met een ~42px topbalk en hoek-badges op het laken, terwijl desktop (`1440 × 900`) ongewijzigd de volledige kaartheader behoudt.
Reden: elimineert gestapelde info-kaarten boven het laken zodat bieden, spelen en eindscore zonder verticale scroll op één scherm passen.

### UI-S227-2
Status: actief
Bron: sessie 227
Besluit: `berekenEnkeleRijKaartWaaier` garandeert voor `1..13` kaarten op één horizontale rij (`flex-nowrap`) minimaal `18px` zichtbare linkerbovenhoek per kaart.
Reden: houdt rang en kleursymbool altijd leesbaar en comfortabel tikbaar zonder tweede kaartrij.

### UI-S227-3
Status: actief
Bron: sessie 227
Besluit: Het tandwielmenu op de compacte topbalk gebruikt `data-testid="speeltafel-tandwiel-btn"`.
Reden: houdt de lokale speeltafel-instellingen (slagpauze `0s–3s` en wedstrijdregels) gescheiden van de globale systeeminstellingen-knop (`open-settings-btn` in `Header`).

### UI-S228-1
Status: actief
Bron: sessie 228
Besluit: De kaartcombinatietabel (`combinatieRegels`) bevat per patroon expliciete `nl`, `en` en `fr` labels conform Grondregel B16.
Reden: maakt de systeemkaart direct meertalig zonder runtime tekst-parsing.

### UI-S229-1
Status: actief
Bron: sessie 229
Besluit: `PimcEvaluatieResultaat.uitleg` levert direct `nl`, `en` en `fr` adviesteksten (met gelokaliseerde bridgetermen `SA`/`NT`) conform Grondregel B16.
Reden: zorgt dat PIMC-hints en kaartuitleg direct meertalig zijn zonder extra vertaallaag.

### UI-S230-1
Status: actief
Bron: sessie 230
Besluit: Breakpoint `< 1280px` (`isMobielOfTablet`) ingevoerd voor `<AppShell>` en `100dvh` Speeltafel (`hidden xl:block`).
Reden: sluit zowel tablets (iPad landscape `1024px`) als smartphones in op het compacte ontwerp terwijl desktop (`>= 1280px`) ongewijzigd blijft.

### UI-S235-1
Status: actief
Bron: sessie 235
Besluit: Wanneer de gebruikersrol in Voorkeuren of de Preferences Store wordt ingesteld op Speler (`off`) of Trainer (`trainer`), wordt de trace-modus (`devBiddingTraceEnabled`) direct automatisch uitgeschakeld en persistent opgeslagen.
Reden: trace-informatie hoort uitsluitend bij de Developer-rol en mag nooit onbedoeld actief blijven in een normale spelers- of trainingscontext.

### UI-S235-2
Status: actief
Bron: sessie 235
Besluit: Bij het laden of hydrateren van voorkeuren (`getStoredPreferences` en `userPreferencesStore.initialiseer`) worden eventuele inconsistente of achtergebleven trace-vlaggen voor niet-developer rollen direct opgeruimd.
Reden: voorkomt dat verouderde storage-state buiten de Developer-modus actief blijft.

### UI-S236-1
Status: actief
Bron: sessie 236
Besluit: Alle regel-, familie-, systeemkaart- en PDF-teksten zijn direct volledig meertalig voor `NL`, `EN` en `FR`.
Reden: voldoet aan Grondregel B16.

### UI-S237-1
Status: actief
Bron: sessie 237
Besluit: `initialBiedingBevestigd?: boolean` toegevoegd op `GameTable` (auto-bevestigd bij bestaande spelvoortgang zoals `slagenStand > 0`, `initialHuidigeSlag > 0` of `initialFinalContract`).
Reden: live veiling wacht altijd op bevestiging, directe hervatting/eindscore niet.

### UI-S237-2
Status: actief
Bron: sessie 237
Besluit: Verwijderen van `wbf-art-65-rand-ow`/`nz`, `laken-hoek-contract-badge` en dubbele HUD-teller t.g.v. één teller (`wbf-art-65-slagen` op desktop, `laken-hoek-slagen-badge` in flow op mobiel/tablet).
Reden: voorkomt dubbele tellers en overlap.

### UI-S237-3
Status: actief
Bron: sessie 237
Besluit: Alle nieuwe teksten (`SA`/`NT`, leider/uitkomer, knoppen, tooltips) direct in `NL`, `EN` en `FR` (Grondregel B16).
Reden: volledige meertaligheid.

### UI-S238-1
Status: actief
Bron: sessie 238
Besluit: Gekloonde gebruikerssystemen wissen geërfde `naamI18n` bij klonen en `naamI18n` wordt in `ClubCompetitieView`/`GameTable` alleen voor ingebouwde standaardsystemen toegepast.
Reden: voorkomt dat een gekloond eigen systeem nog de sjabloonnaam toont.

### UI-S239-1
Status: actief
Bron: sessie 239
Besluit: Desktop en Mobiel/Tablet delen nu exact één 42px `speeltafel-compact-topbar`, één `laken-hoek-slagen-badge` en de transparante slagarena.
Reden: elimineert 4 gestapelde balken en maximaliseert kaartgrootte.

### UI-S239-2
Status: actief
Bron: sessie 239
Besluit: `Wedstrijdregels`-schakelaar op de speeltafel ondergebracht in het tandwielmenu i.p.v. een aparte topbar-knop naast de header-badge.
Reden: voorkomt dubbele bediening en houdt 1 slanke balk.

### UI-S239-3
Status: actief
Bron: sessie 239
Besluit: `BoardTable` schakelt op `< 1280px` over op 3 tabs (`Tafel & Slagen`, `DDS & Par`, `Biedverloop`) i.p.v. één lange scrollpagina, met behoud van `lg:grid-cols-[minmax(0,1fr)_420px]` en `h-[256px]`.
Reden: directe compactheid en overzicht op iPad/smartphone zonder bestaande layoutcontracts te breken.

### UI-S239-4
Status: actief
Bron: sessie 239
Besluit: Browser History API gebruikt hash-fragmenten (`#...`) met fallback voor `file:`/`about:` en react-state synchronisatie.
Reden: compatibel met zowel Vite/web als Electron zonder route-fouten.

### UI-S240-1
Status: actief
Bron: sessie 240
Besluit: Claim-knop volgt WBF Law 68: leider kan claimen wanneer hijzelf of dummy aan zet is (en tussen slagen).
Reden: voorheen werd claimen bij dummy-beurt ten onrechte geblokkeerd.

### UI-S240-2
Status: actief
Bron: sessie 240
Besluit: Gele banner na slag 13 vervangen door `Bekijk resultaat` direct in de donkere topbar.
Reden: speeltafel blijft pixelstabiel zonder verspringen.

### UI-S240-3
Status: actief
Bron: sessie 240
Besluit: Slagwinnaar-melding krijgt vaste hoogte van 28px (`h-7`).
Reden: elimineert verspringen bij slagvoltooiing.

### UI-S240-4
Status: actief
Bron: sessie 240
Besluit: Dummy Oost/West toont kaarten van 48×68px met overlap uitsluitend vanaf 4 kaarten.
Reden: maximale leesbaarheid van korte en lange kleuren.

### UI-S240-5
Status: actief
Bron: sessie 240
Besluit: Tooltip `claimNietAanDeBeurtTooltip` direct meertalig (NL/EN/FR) conform Grondregel B16.
Reden: eenduidige toelichting in alle talen.

### UI-S241-1
Status: actief
Bron: sessie 241
Besluit: Centrale helper `getWeergaveSpelerNaam` geplaatst in `playerPreferences.ts`.
Reden: garandeert consistente fallback naar vertaalde 'Speler (jij)'/'Player (you)'/'Joueur (vous)' over alle modules.

### UI-S241-2
Status: actief
Bron: sessie 241
Besluit: Spelersnaam gemaximeerd op 28 tekens met automatische whitespace-trim.
Reden: voorkomt tekstomloop en layout-verspringingen in zitplaatsbadges en tabellen.

### UI-S241-3
Status: actief
Bron: sessie 241
Besluit: Spelersnaam direct geplaatst in `voorkeuren-paneel-presentatie` bij Algemeen.
Reden: meest logische en direct zichtbare plek voor de gebruiker.

### UI-S242-1
Status: actief
Bron: sessie 242
Besluit: Slagwinnaar-aankondiging verplaatst naar een visuele gouden highlight en badge (`slagGewonnenBadge`) direct bij het spelersvak van de winnaar met vaste `h-6`/`h-7` containers.
Reden: voorkomt verticale verschuiving van de Zuid-hand bij het voltooien van een slag.

### UI-S243-1
Status: actief
Bron: sessie 243
Besluit: Centrale versieconfiguratie ondergebracht in `src/config/version.ts` en weergegeven op het Over-scherm in NL, EN en FR.
Reden: biedt gebruikers op elk moment inzicht in de actieve buildversie conform Grondregel B16 en B17.

### UI-S245-1
Status: actief
Bron: sessie 245
Besluit: Vaste `12+ HCP · Zar 26+` weergave in `ConventionManagerView` vervangen door de meertalige i18n-sleutel `biedsysteem.volledigWeergave.openingskrachtWaarde`.
Reden: garandeert volledige NL/EN/FR-consistentie conform Grondregel B16.

### UI-S251-1
Status: actief
Bron: sessie 251
Besluit: `formatLijn` toegevoegd aan `bridgeFormat.ts` voor korte en volledige lijnweergave in NL (`NZ`/`OW`), EN (`NS`/`EW`) en FR (`NS`/`EO`).
Reden: scheidt interne canonieke codes van de UI-weergave conform Grondregel B16.

### UI-S254-1
Status: actief
Bron: sessie 254
Besluit: Hoofdnavigatie vereenvoudigd tot Analyse/Analysis/Analyse en analysesubnavigatie beperkt tot Analysetafel, Spelgeschiedenis en Handwerkplaats.
Reden: voorkomt dubbele menulagen, verwijdert onvertaalde "Bidding Inspector"-labels en houdt de mobiele header overzichtelijk.

### UI-S254-2
Status: actief
Bron: sessie 254
Besluit: BiddingTracePanel, speelplan en DDS-overzicht volledig geïntegreerd in AnalyseSidebar (Bieden | Slagen | Uitleg & DD) zonder aparte mobiele tabstrip.
Reden: elimineert gefragmenteerde layouts en voorkomt horizontale overflow op smartphone en tablet.

### UI-S254-3
Status: actief
Bron: sessie 254
Besluit: HandView gebruikt responsieve kaartmaten (w-9 h-[52px] op mobiel, sm:w-11 sm:h-16 op tablet) met flex-nowrap op enkele rij.
Reden: voorkomt regelafbreking en afkapping van 13-kaarts handen op smalle schermen (375px).

### UI-S255-1
Status: actief
Bron: sessie 255
Besluit: 4-rijenmodus van HandView standaard compacter gemaakt met progressieve negatieve overlap tot -space-x-6.5 en strakke rijhoogtes zonder vaste buitenhoogte.
Reden: voorkomt afkapping van 5- t/m 8+-kaarten in West en Oost op 375px, 768px en 1440px en laat het gehele speelveld rustiger in één scherm passen.

### UI-S255-2
Status: actief
Bron: sessie 255
Besluit: Compacte 3-talige voetlabels (evenwichtigKort, onregelmatigKort, lengteZarKort) zonder truncate toegevoegd en (13 kaarten) in compacte 4-rijenmodus verborgen.
Reden: voorkomt afkapping (Onregelma...) en header-botsingen met DUMMY/LEIDER en HCP in smalle kolommen (Grondregel B16).

### UI-S255-3
Status: actief
Bron: sessie 255
Besluit: BoardTable buitengrid verruimd naar lg:grid-cols-[minmax(0,1.75fr)_minmax(350px,410px)] met compactere slagarena (216px, size="sm").
Reden: geeft West en Oost ca. 40px extra ruimte en verbetert de visuele balans tussen tafel en inspectiepaneel.

### UI-S256-1
Status: actief
Bron: sessie 256
Besluit: getCardAssetPath in src/utils/cardAssets.ts uniform gemaakt voor set1-2color, set2-4color, set3-2color en set4-4color op het formaat {KleurCode}_{RangCode}.svg.
Reden: de nieuwe kaartassets in public/cards/set3-2color en public/cards/set4-4color gebruiken voortaan voor alle talen (nl, en, fr, de) deze eenduidige naamgeving.

### UI-S257-1
Status: actief
Bron: sessie 257
Besluit: Card.tsx gebruikt nu net als HandView.tsx object-fill bg-white, alt="" en aria-hidden="true" op de <img>-tag.
Reden: voorkomt rand-afsnijding bij 240x336 RevK-kaarten (set3-2color/set4-4color) en voorkomt dat alt-tekst over de kaart tekent voordat onError vuurt, terwijl button aria-label toegankelijkheid bewaakt.

### UI-S258-1
Status: actief
Bron: sessie 258
Besluit: Card.tsx, HandView.tsx en PlayerPreferencesModal.tsx gebruiken bg-transparent op zowel wrapper als <img> (en opacity-0 op CSS-fallbacktekst tot onError) i.p.v. bg-white.
Reden: bg-white tekende een wit vlak/kader achter afgeronde SVG-hoeken op het groene laken; test/sessie257CardWeergaveGelijkAanHandView.test.tsx is conform Grondregel B6 aangepast van bg-white naar bg-transparent.

### UI-S258-2
Status: actief
Bron: sessie 258
Besluit: In test/sessie258ZeroLayoutShiftEnKaartkader.test.tsx is de HTML-matcher voor mybridge-hand-fan attribuutvolgorde-onafhankelijk gemaakt.
Reden: React serialiseert style vóór class (Grondregel B6).

### UI-S259-1
Status: actief
Bron: sessie 259
Besluit: De 4 universele UI-principes (met NBB-term **beurt** i.p.v. *Aan zet*) zijn vastgelegd in `docs/ui-standaard.md` en `AGENTS.md`.
Reden: borgt consistente vormgeving en Zero Layout Shift.

### UI-S259-2
Status: actief
Bron: sessie 259
Besluit: Conform Grondregel B6 zijn verouderde test-asserties op de in Sessie 259 herontworpen UI-elementen bijgewerkt in `test/opdracht171UiVerbeteringen.test.tsx` & `test/sessie239UiEnNavigatie.test.tsx` (`80×114px` Desktop biedhand), `test/sessie207SpeeltafelBiddingBox.test.tsx`, `test/json-bidding-phase4.test.tsx`, `test/sessie221ResponsiveScaling.test.tsx`, `test/sessie227MobileTabletSpeeltafel.test.tsx`, `test/sessie213MultiplexTafelrotatie.test.tsx`, `test/game-flow.test.tsx`, `test/learningMode.test.ts`, `test/analyse-replay-desync.test.tsx` & `test/sessie208AnalyseHandwerkplaatsDds.test.tsx`.
Reden: deze UI-elementen zijn op verzoek van de architect aangepast naar `80×114px`, `hand-beurt-indicator` en rustige headers.

### UI-S260-1
Status: actief
Bron: sessie 260
Besluit: Op het Startscherm (`isStartscherm`) toont de bovenbalk alleen het MyBridge-logo en de 4 hoofdpijlers; `Over & Spelregels`, `Feedback (Alpha)` en `Ko-fi` staan eenmalig in de universele voettekst.
Reden: voorkomt dubbele links en onrustige knoppen op alle viewports.

### UI-S260-2
Status: actief
Bron: sessie 260
Besluit: Alphatester-feedback gebruikt een directe `<a href="mailto:mybridge@toughnet.net?...">`-knop (zonder `window.open`) en een klembord-kopieerknop met automatische technische context.
Reden: betrouwbaar client-side met én zonder desktop-mailclient.

### UI-S260-3
Status: actief
Bron: sessie 260
Besluit: Conform Grondregel B6 zijn verouderde StartHub-asserties bijgewerkt in `test/appNavigationArchitecture.test.ts`, `test/supportAndCredits.test.ts` en `test/sessie209HoofdschermEnOverCredits.test.tsx`.
Reden: kaarttitels, knoppen en dubbele links zijn op verzoek van de architect ingekort en geconsolideerd.

### UI-S261-1
Status: actief
Bron: sessie 261
Besluit: Speelkaarten zijn altijd `bg-white opacity-100` (met ondoorzichtige `brightness-[0.82]` bij niet-speelbare kaarten) en nooit `opacity-40`.
Reden: voorkomt doorschijnende overlap bij Zuid/Dummy.

### UI-S261-2
Status: actief
Bron: sessie 261
Besluit: Topbar toont uitsluitend contract + leider zonder `truncate`, rustige donkere `Claim`-knop en geen trace/debug-acties in het Speler-profiel.
Reden: rustig, volledig leesbaar op alle 5 viewports.

### UI-S261-3
Status: actief
Bron: sessie 261
Besluit: Noord, Zuid en middenvierkant delen identieke kaartmaten (`84×120` op Desktop, compact niet-overlappend kruis op alle viewports).
Reden: evenwichtige kaartverhoudingen zonder overlap of verspringing.

### UI-S261-4
Status: actief
Bron: sessie 261
Besluit: Conform Grondregel B6 zijn verouderde pre-Sessie-261 asserties bewust bijgewerkt in 14 testbestanden: `game-flow`, `play-ui-koppeling`, `play-ui-windroos`, `opdracht171UiVerbeteringen`, `sessie-49-play-stabilisatie`, `sessie-63-trick-delay-ow`, `sessie-101-ui-bugfixes`, `sessie227MobileTabletSpeeltafel`, `sessie239UiEnNavigatie`, `sessie250SpelerPerspectiefEnStandaardHoog`, `sessie258ZeroLayoutShiftEnKaartkader`, `sessie260StartschermEnFeedback`, `speeltafelSlagwinnaarStabilisatie` en `teamsImpTournament`.
Reden: asserties toetsten oude fase-pil, `opacity-40`, oude kaartmaten, tekstbadges, permanente systeemkaart of exacte versie `260`.

### UI-S262-1
Status: actief
Bron: sessie 262
Besluit: Kaartknoppen rond SVG-assets gebruiken `bg-transparent border-0 p-0 opacity-100` met `ring-2 ring-amber-400` bij hover/selectie; de SVG zelf tekent het witte kaartvlak met afgeronde hoeken.
Reden: voorkomt dat rechthoekige `bg-white` hoeken achter elkaar samensmelten tot een wit schild per kleurgroep en heft het dubbele buitenkader op.

### UI-S262-2
Status: actief
Bron: sessie 262
Besluit: Conform Grondregel B6 zijn verouderde asserties (`bg-white`, `border-transparent`, `ring-emerald-500` en exacte versie `261`) in `test/sessie258ZeroLayoutShiftEnKaartkader.test.tsx` en `test/sessie261SpeeltafelHerontwerp.test.tsx` bewust bijgewerkt naar de Sessie 262-standaard (`>= 261`).
Reden: die asserties legden het foutieve `bg-white`, het dubbele kader of een hardgecodeerd oud sessienummer vast.

### UI-S263-1
Status: actief
Bron: sessie 263
Besluit: Spelnummer, kwetsbaarheid en contract+leider worden uniform over alle 5 viewports samengevoegd in één compact blok linksboven op het laken (`#4 · Allen kwetsbaar · 2♠ Z`), zodat de donkere knopbalk rustig blijft met alleen `Terug` en kernacties.
Reden: elimineert herhaling en voorkomt drukte op smalle schermen.

### UI-S263-2
Status: actief
Bron: sessie 263
Besluit: `Laatste slag`, `Biedverloop` en alle `DEV Trace`-elementen zijn voor het Speler-profiel uit de actieve speelweergave verwijderd; `SeatLabel` kleurt alleen goud bij een daadwerkelijke beurt.
Reden: strikte scheiding Speler- vs. Trainer/Developer-profiel en heldere beurt-aanduiding.

### UI-S263-3
Status: actief
Bron: sessie 263
Besluit: Conform Grondregel B6 zijn verouderde UI-asserties bewust bijgewerkt naar de Sessie 263-standaard in `test/game-flow.test.tsx`, `test/play-ui-koppeling.test.tsx`, `test/play-ui-windroos.test.tsx`, `test/sessie207SpeeltafelBiddingBox.test.tsx`, `test/sessie227MobileTabletSpeeltafel.test.tsx`, `test/sessie230TabletMobileRedesign.test.tsx`, `test/sessie237SpeeltafelFix.test.tsx`, `test/sessie261SpeeltafelHerontwerp.test.tsx` (gecombineerd tafelblok / opgeschoonde topbar), `test/opdracht171UiVerbeteringen.test.tsx`, `test/sessie-49-play-stabilisatie.test.tsx`, `test/sessie239UiEnNavigatie.test.tsx`, `test/sessie258ZeroLayoutShiftEnKaartkader.test.tsx` (`90×128px` Desktop-kaarten) en `test/speeltafelSlagwinnaarStabilisatie.test.tsx` (winnende kaartring zonder gouden seat-tekst + `286px` windroos).
Reden: die asserties legden het vorige ontwerp vast.

### UI-S265-1
Status: actief
Bron: sessie 265
Besluit: Dummy-rijen in `OwDummyHand` tonen geen losse kleursymbolen of streepjes en delen exact dezelfde vaste kaartmaat (`speelKaartDims`) als Zuid over alle spelfases (13 t/m 0 kaarten).
Reden: rustiger tafelbeeld en Zero Layout Shift, ook twee slagen voor het eind.

### UI-S265-2
Status: actief
Bron: sessie 265
Besluit: De bot-systeemkaart verhuist van een losse bovenbalkknop naar een `absolute` tooltip/popover op de tegenstander-indicatoren (`West`/`Oost`, hover + tap in NL/EN/FR).
Reden: minder knoppen in de topbalk en contextuele toegang direct bij de tegenstanders zonder layout-shift.

### UI-S265-3
Status: actief
Bron: sessie 265
Besluit: Conform Grondregel B6 zijn verouderde asserties bewust bijgewerkt in `test/play-ui-koppeling.test.tsx`, `test/sessie227MobileTabletSpeeltafel.test.tsx`, `test/sessie250SpelerPerspectiefEnStandaardHoog.test.tsx`, `test/sessie261SpeeltafelHerontwerp.test.tsx`, `test/sessie263SpeeltafelAfronding.test.tsx` (verplaatsing `topbar-systeemkaart-btn` naar tegenstander-popover) en `test/sessie258ZeroLayoutShiftEnKaartkader.test.tsx` (OW-dummy desktophoogte `80px` -> `128px`).
Reden: die tests legden het vorige ontwerp vast.

### UI-S266-1
Status: actief
Bron: sessie 266
Besluit: In het Speler-profiel toont het resultaatscherm rechts het lichte `ResultaatSlagenOverzicht` in plaats van `AnalyseSidebar`, en onderaan alleen `Nieuw Spel` en `Analyse`.
Reden: rustiger overzicht zonder rol-kiezers, sub-tabs of DDS (DDS hoort op het Analysescherm).

### UI-S266-2
Status: actief
Bron: sessie 266
Besluit: De bovenbalk verbergt `Bekijk resultaat` zodra het resultaatscherm geopend is en geaccepteerde claims staan in het resultaatkopblok in plaats van in een losse groene banner onderaan.
Reden: voorkomt dubbele navigatie en visuele onrust.

### UI-S266-3
Status: actief
Bron: sessie 266
Besluit: Conform Grondregel B6 zijn 4 verouderde pre-Sessie-266 asserties bewust bijgewerkt: `test/analyse-screen-ui.test.tsx` (test 5 controleert nu zowel Speler-`resultaat-slagenoverzicht` als Trainer-`analyse-sidebar`), `test/laatste-slag-pauze.test.tsx` (test 4 gebruikt Trainer-profiel voor `bekijk-laatste-slag-btn` op `GameTable`), `test/sessie240SpeeltafelStabilisatieEnWaaier.test.tsx` (test 2 geeft 4-kaarts `initialHuidigeSlag` mee voor de slag-13 pauze op de speeltafel), en `test/sessie265SpeeltafelDummySymmetrieEindfase.test.tsx` (`APP_SESSION >= 265`).
Reden: die tests legden het vorige ontwerp of de vorige sessieversie vast.

### UI-S267-1
Status: actief
Bron: sessie 267
Besluit: Robot-claim wordt op alle viewports (ook Desktop) als rustige lichte `absolute`-overlay gecentreerd over het speelveld getoond in plaats van in normale flow boven het tafelkleed.
Reden: voorkomt dat de tafel omlaag schuift en Zuid's hand onderaan wordt afgesneden (Zero Layout Shift).

### UI-S267-2
Status: actief
Bron: sessie 267
Besluit: De term `adjudicator` is volledig vervangen door `scheidsrechter` (NL), `arbiter` (EN) en `arbitre` (FR).
Reden: natuurlijkere, consistentere bridgeterminologie zonder Engels jargon in Nederlandse meldingen.

### UI-S267-3
Status: actief
Bron: sessie 267
Besluit: Conform Grondregel B6 is `test/claim-slider.test.tsx` (regel 72) bewust bijgewerkt om te controleren dat de losse gele `Speeltafel`-badge niet langer naast de titel van `ClaimModal` verschijnt.
Reden: die assertie legde de verwijderde badge uit Sessie 97 vast.

### UI-S268-1
Status: actief
Bron: sessie 268
Besluit: De 3-tab werkplek-balk (`Analysetafel · Spelgeschiedenis · Handwerkplaats`) verhuist naar het overkoepelende `geschiedenis`-/`composer`-niveau; op de actieve Analysetafel volstaat één kopstrook met `← Spelgeschiedenis` en één `Exporteer PBN`-knop.
Reden: elimineert dubbele koppen en houdt focus op het geanalyseerde spel.

### UI-S268-2
Status: actief
Bron: sessie 268
Besluit: In `Speler`-modus worden DDS-badges, DDS-slagenteller, `Uitleg & DD`-tab en technische traces volledig verborgen; ze zijn exclusief voor `Trainer` en `Developer`.
Reden: strikte profielscheiding conform `docs/ui-standaard.md` zonder cognitieve ruis voor spelers.

### UI-S268-3
Status: actief
Bron: sessie 268
Besluit: De 2-koloms Desktop-layout op de Analysetafel schakelt bij `xl:` (`minmax(0,1.7fr)_minmax(380px,430px)`) met `212px` slag-arena en rustige verticale stapeling op Tablet/Mobile.
Reden: optimale leesbaarheid van 4 open handen naast het paneel op Desktop zonder gepropte Tablet-kolommen.

### UI-S268-4
Status: actief
Bron: sessie 268
Besluit: Conform B6 zijn 16 pre-Sessie-268 Analysetafel-tests bijgewerkt (`analyse-replay-desync`, `analyse-ux-dds`, `dds-mapping-en-replay`, `dds-mid-trick`, `ddsWasmWorker`, `kaartentafel-analyse`, `kaartentafel-dds-markering`, `kaartentafel-dds-optimaal`, `kaartentafel-history`, `opdracht173`, `opdracht174`, `sessie208`, `sessie239`, `sessie254`, `sessie255`, `appNavigationArchitecture`) voor `initialAnalyseModus="trainer"`, de werkplek-balk op `geschiedenis`-niveau, de gebundelde kopstrook en het `xl:`/`212px`-grid.
Reden: de oude tests legden DDS in Speler-modus en de oude balk-/gridstructuur vast.

### UI-S269-1
Status: actief
Bron: sessie 269
Besluit: De rustige onderstreep-subnavigatie (`Analysetafel · Spelgeschiedenis · Handwerkplaats`) staat altijd direct onder de hoofdheader van `Analyse`, terwijl secundaire headeracties op Analyse worden verborgen.
Reden: houdt de hoofdheader rustig en voorkomt dat `Handwerkplaats` onvindbaar wordt.

### UI-S269-2
Status: actief
Bron: sessie 269
Besluit: De Speler-hint voor DDS gebruikt een vast gereserveerd `w-5 h-5` info-icoon met `absolute` tooltip in de `AnalyseSidebar`-kop.
Reden: geeft heldere wegwijzer naar de Trainer-rol met nul pixels layout shift.

### UI-S269-3
Status: actief
Bron: sessie 269
Besluit: De voortgangsteller berekent het totaalaantal slagen uit `maxReplaySteps` en het middenvierkant schaalt naar `248px`/`264px` met `size="md"` kaarten in een `1.95fr / 340-380px` desktopverhouding.
Reden: voorkomt tegenstrijdige tellers na claims en geeft de groene tafel en middenkaarten meer leesbaarheid.

### UI-S269-4
Status: actief
Bron: sessie 269
Besluit: Conform B6 zijn 14 pre-Sessie-269 tests bijgewerkt (`pbn-import-hub`, `sessie268AnalysetafelHerontwerp`, `appNavigationArchitecture`, `sessie254`, `analyse-replay-desync`, `dds-mapping-en-replay`, `dds-mid-trick`, `opdracht173`, `sessie208`, `analyse-ux-dds`, `sessie239`, `opdracht174`, `sessie255`, `sessie258`) voor verborgen importknop op Analyse, blijvende werkplek-balk, `Aan de beurt`, dynamische slagentelling en de nieuwe tafel-/arena-maten.
Reden: deze tests legden de oude header-, balk-, tekst- en gridwaarden vast.

### UI-S270-1
Status: actief
Bron: sessie 270
Besluit: De biedhint (`learning-bidding-hint-card`) wordt op alle viewports als `absolute z-30` popover boven de biedbox getoond.
Reden: voorkomt dat de biedbox en kaarten omlaag verspringen bij het opvragen van een hint (Zero Layout Shift).

### UI-S270-2
Status: actief
Bron: sessie 270
Besluit: De scrollcontainer van `BiddingHistory` schaalt naar `h-64 sm:h-72 max-h-80` (Desktop) en `h-44 sm:h-60 max-h-72` (Tablet) met compacte celpadding `py-1 px-1.5`.
Reden: maakt 5 tot 6 volledige biedrondes direct zichtbaar zonder scrollbalk.

### UI-S270-3
Status: actief
Bron: sessie 270
Besluit: `Speel singleton automatisch` (`Ja` / `Nee`, standaard `Nee`) speelt uitsluitend een gedwongen singleton bij kleur bekennen na `400 ms` (voor eigen hand én dummy) en nooit bij het uitkomen van een nieuwe slag of bij een renonce.
Reden: versnelt gedwongen bijspelen natuurlijk zonder keuzevrijheid weg te nemen bij uitkomen of troeven/afgooien.

### UI-S270-4
Status: actief
Bron: sessie 270
Besluit: Conform B6 is `test/sessie-58-gecomprimeerde-biedbox.test.tsx` bijgewerkt van `max-h-52` naar `max-h-72`.
Reden: deze test controleerde nog de oude krappere maximumhoogte van het biedverloop vóór de verhoging naar 5 tot 6 zichtbare biedrondes in Sessie 270.

### UI-S271-1
Status: actief
Bron: sessie 271
Besluit: De gecombineerde PBN-actiegroep opent het import/exportmenu en foutmeldingen in een zwevende `absolute z-50` popover (`analysetafel-pbn-popover`).
Reden: garandeert Zero Layout Shift op de analysetafel.

### UI-S272-1
Status: actief
Bron: sessie 272
Besluit: De handmatige contract- & leiderkiezer opent in een zwevende `absolute z-50` popover (`analysetafel-contract-kiezer-popover`) vanuit de kopstrook van de Analysetafel en sluit wederzijds de PBN-popover.
Reden: garandeert Zero Layout Shift en houdt de vier handen volledig onverschoven.

### UI-S272-2
Status: actief
Bron: sessie 272
Besluit: Op Voorkeuren (`/#voorkeuren`) staan `Biedbox-weergave` en `Speel singleton automatisch` samen onder `Sortering & Spelverloop` en lezen/schrijven dezelfde `userPreferencesStore` als `Tafel-instellingen`.
Reden: één bron van waarheid voor biedscherm en speeltafel zonder duplicatie of drift.

### UI-S272-3
Status: actief
Bron: sessie 272
Besluit: De gebruikersgerichte DDS-term `Uitschot` op de Analysetafel is op verzoek van de architect in NL/EN/FR vervangen door `Slagverlies (Kost {verschil} slag/slagen)` (`Trick loss`, `Perte de levée`) en de bijbehorende tooltip-check in `test/dds-card-evaluation.test.ts` is conform B6 bijgewerkt naar `slagverlies`.
Reden: duidelijke en correcte bridgeterminologie.

### UI-S273-1
Status: actief
Bron: sessie 273
Besluit: In Toernooimodus verbergen `Header` en `AppShell` dezelfde secundaire acties als op de Analysetafel (`Over & Spelregels`, `Importeer Spel`, systeem-/wedstrijdregel-pills).
Reden: consistente, rustige bovenbalk.

### UI-S273-2
Status: actief
Bron: sessie 273
Besluit: `Competitie Simulator` is verborgen voor Speler/Trainer maar bereikbaar voor Developer (`subtab-simulator-dev-btn`) en via `/#toernooi/simulator`.
Reden: houdt het toernooioverzicht gefocust op echte spelersfuncties.

### UI-S274-1
Status: actief
Bron: sessie 274
Besluit: Het paaroverzicht klapt automatisch in zodra een paar gekozen is en blijft altijd heropenbaar via `Wijzig paar`.
Reden: brengt de spellenlijst direct in beeld zonder scrollen en zonder layout-shift.

### UI-S274-2
Status: actief
Bron: sessie 274
Besluit: Op de spellenlijst worden clubavondcontract en -vergelijking pas na het spelen getoond (en frequentietabel alleen op verzoek via de knop).
Reden: voorkomt spoilers vóórdat de gebruiker het spel zelf heeft gespeeld.

### UI-S275-1
Status: actief
Bron: sessie 275
Besluit: Bij een clubzitting tonen de toernooiknop `Clubzitting Naspelen`, de terugknop `Terug naar de clubzitting` en het spelerlabel op `ScoreScreen` de gespeelde lijn (`NZ` of `OW`).
Reden: consequente clubzitting-terminologie en heldere lijn-/navigatiecontext.

### UI-S276-1
Status: actief
Bron: sessie 276
Besluit: Secundaire blokken op Historische Toernooien (handmatige registratie, zaalresultaten per tafel, commentaar en onderstaande spellenlijst) worden standaard ingeklapt in native `<details>`-elementen zonder `open`-attribuut.
Reden: de bordkaart en `Speel aan Speeltafel` blijven direct centraal met nul layout-shift en behoud van toetsenbordtoegankelijkheid en bestaande regressietests.

### UI-S276-2
Status: actief
Bron: sessie 276
Besluit: Secundaire labels, tabelkoppen, metadata en voettekstlinks op lichte achtergronden gebruiken minimaal `text-slate-700` met `tabular-nums`.
Reden: betere leesbaarheid op lichte thema-achtergronden zonder zware visuele nadruk.

### UI-S277-1
Status: actief
Bron: sessie 277
Besluit: Navigatielabel en tooltip gebruiken overal `Over MyBridge & Credits`, de header op `Over MyBridge` verbergt Zone 3 (systeem, regels, Over, Importeer, Nieuwe Deal) en de dubbele Ko-fi knop in `CreditsSection` is verwijderd.
Reden: rustigere pagina zonder dubbele knoppen of onjuiste verwijzing naar spelregels.

### UI-S277-2
Status: actief
Bron: sessie 277
Besluit: Voorbeeldsystemen (`Modern Standard Precision (1♣)` en `Bridge TV-systeem`) staan gebundeld in één sectie met gecentraliseerde externe links in `src/config/support.ts`.
Reden: overzichtelijk, veilig (`noopener noreferrer`) en zonder dubbele tekst.

### UI-S281-1
Status: actief
Bron: sessie 281
Besluit: In `ClubCompetitieView` zijn secundaire beheeracties (`Nieuw Seizoen instellen`, `Exporteer Stand (.json)`, `Importeer Stand`) samengebracht in een zwevend `<details>`-menu (`Beheer` / `Manage` / `Gestion`) en zijn de zes statuspills vervangen door één rustige `·`-gescheiden `tabular-nums`-metadataregel.
Reden: minder visuele ruis boven het bordblok, nul layout-shift bij openen/sluiten en behoud van volledige DOM-toegankelijkheid en SSR-compatibiliteit.

### UI-S281-2
Status: actief
Bron: sessie 281
Besluit: De in-app navigatiestapel groepeert opeenvolgende subtab-wissels op schermniveau (`spelen:toernooi`, `analyse`, `spelen:tafel`) en toont contextuele teruglabels (`Terug naar Speeltafel`, `Terug naar Clubcompetitie`, `Terug naar Toernooi`, `Terug naar Startscherm` in NL/EN/FR) met veilige fallback naar Startscherm.
Reden: voorspelbare desktop-/Electron-terugnavigatie langs de keten `Toernooi/Clubcompetitie -> Speeltafel -> Analyse` zonder lussen of misleidende "Terug naar Startscherm"-teksten.

### UI-S282-1
Status: actief
Bron: sessie 282
Besluit: De gele knop op het gedeelde resultaatscherm (`ScoreScreen`, `terug-naar-toernooi-btn`) draagt voortaan in alle drie de wedstrijdvormen het uniforme korte label `Overzicht` (`Overview` in EN, `Aperçu` in FR) en deelt via `bepaalActieveToernooiTerugBestemming` exact dezelfde modus-afhankelijke bestemming (`clubcompetitie` / `clubavond` / `training`) als de contextuele terugknop linksboven in de speeltafelbalk (`← Terug naar Competitie` / `← Terug naar de clubzitting` / `← Terug naar Toernooi`).
Reden: voorkomt verwarring zoals "Terug naar Toernooioverzicht" tijdens Clubcompetitie en garandeert identiek navigatiegedrag in alle modi.

### UI-S282-2
Status: actief
Bron: sessie 282
Besluit: Bewuste testaanpassing conform Grondregel B6: twee verouderde label-assertions direct op `<ScoreScreen />` in `test/tournament-bridge-integration.test.tsx` en `test/sessie275ClubzittingResultaatscherm.test.tsx` zijn bijgewerkt naar `'Overzicht'` / `'Overview'` / `'Aperçu'`, terwijl de Oost-West spelerlabel-checks en de Desktop `GameTable`-check op `'Terug naar de clubzitting'` ongewijzigd zijn behouden.
Reden: Opdracht 282 vervangt het oude knoplabel op het gedeelde resultaatscherm expliciet door het korte, uniforme `Overzicht`.

### UI-S283-1
Status: actief
Bron: sessie 283
Besluit: De Electron desktop-app gebruikt `workAreaSize`-begrensde vensterafmetingen (`1440×920`, `minWidth: 1024`, `minHeight: 680`) en automatische `zoomFactor` (`0.8` bij `<= 900 px`, `0.88` bij `<= 1050 px`, `1.0` daarboven) met handmatige override via `Ctrl+` / `Ctrl-` en reset naar de schermschaal via `Ctrl+0`.
Reden: op `1920×1080` Linux-schermen (~`1000–1040 px` werkhoogte) blijft zo de volledige speeltafel inclusief onderste hand en actiebalk direct zichtbaar zonder dat de window manager de onderkant afsnijdt.

### UI-S284-1
Status: actief
Bron: sessie 284
Besluit: Desktop speeltafel-schaling wordt deterministisch berekend via `berekenDesktopSpeeltafelMaten` op basis van echte viewport-breedte en -hoogte (met behoud van `90×128 px` op ruime schermen zoals `1440×900` / `1920×1040` zonder OW-dummy) in plaats van `transform: scale()`.
Reden: zo sluiten container-bounds, klikgebieden, kaartoverlaps en groen laken exact op elkaar aan zonder clipping of layout-shift.

### UI-S284-2
Status: actief
Bron: sessie 284
Besluit: De OW-dummy hoogtereservering op desktop wordt gekoppeld aan `isSideOpponentsContract` (constant over alle 13 slagen) in plaats van `dummyIsGeopend`.
Reden: voorkomt verspringen wanneer dummy na de uitkomst open wordt gelegd (Zero Layout Shift).

### UI-S285-1
Status: actief
Bron: sessie 285
Besluit: Klikken op `Spelen` of `MyBridge` in `Header`/`AppShell` navigeert via `bepaalTabWisselDoel` altijd schoon naar het Startscherm (`hub`) en wist actieve toernooi-/clubbordcontexten.
Reden: voorkomt vastlopende tafel-/toernooistates; hervatten van vrij spel blijft direct bereikbaar vanaf het Startscherm.

### UI-S285-2
Status: actief
Bron: sessie 285
Besluit: Electron-terugnavigatie (`Navigatie → Terug` en `browser-backward`) verstuurt een in-app `CustomEvent('mybridge:navigate-back')`.
Reden: identieke modal-/formulierbeveiliging, stapelregels en Startscherm-fallback als in de browser met volledig behoud van `sandbox: true`.

### UI-S286-1
Status: actief
Bron: sessie 286
Besluit: De twee linker bewerktabs (`Handen & Criteria` en `Biedverloop & Commentaar`) en het `<details>` PBN-bestandsmenu blijven in de DOM met CSS `hidden` op het inactieve tabpaneel.
Reden: directe tabwissel zonder remount-vertraging, nul verticaal scrollen op `1920x1080` én 100% achterwaartse compatibiliteit met bestaande SSR-tests zonder enige test te verzwakken (B6).

### UI-S286-2
Status: actief
Bron: sessie 286
Besluit: In de Handwerkplaats is `HandView` (SVG-kaarten) uitsluitend voor de Vierhanden Preview vervangen door het compacte symbooldiagram (`CompactDiagramHand`), terwijl `HandView` op Speeltafel en Analysetafel ongewijzigd blijft.
Reden: alle vier handen plus biedoverzicht en actieknoppen passen zo gelijktijdig in één `1920x1080`-oogopslag.

### UI-S292-1
Status: actief
Bron: sessie 292
Besluit: `robot-claim-banner` in `GameTable.tsx` gebruikt een niet-blokkerende dock onder `speeltafel-stage-wrapper` met `extraOnderRuimtePx: 96` (`responsiveLayout.ts`), een `sticky bottom-2 z-30`-vangnet op Desktop/Electron en `topbar-robot-claim-indicator` in de `42px` bovenbalk; `test/sessie267ClaimFlowEnResultaatVerfijning.test.tsx`, `test/robot-claim.test.tsx` en `docs/ui-standaard.md` (§6) zijn conform B6 geactualiseerd.
Reden: de speler ziet direct bovenaan dat een robot claimt en houdt op alle viewports vrij zicht op de 4 open handen mét direct bereikbare actieknoppen.

### UI-S294-1
Status: actief
Bron: sessie 294
Besluit: In `HandView.tsx` (4-rijenmodus) zijn de overbodige kleursymbolen vóór de SVG-kaarten bij Oost en West verwijderd (consistent met Noord/Zuid), in `BoardTable.tsx` is de desktop-kolomverdeling gewijzigd van `xl:grid-cols-[minmax(0,1.95fr)_minmax(340px,380px)]` naar `xl:grid-cols-[minmax(0,1.65fr)_minmax(420px,450px)]` en is de DDS-tabel omgezet naar `overflow-hidden` + `table-fixed` met `<colgroup>` en compacte paarnotatie (`NZ/OW`, `NS/EW`, `NS/EO`). Conform B6 zijn de 4 oudere grid-class-asserties in `test/sessie255ProportioneleKaartschaalEnTafelverhouding.test.tsx`, `test/sessie269AnalysetafelVerfijning.test.tsx`, `test/analyse-ux-dds.test.tsx` en `test/sessie239UiEnNavigatie.test.tsx` hierop bijgewerkt.
Reden: rustiger kaartbeeld bij Oost/West en een volledig passende DDS-tabel zonder horizontale scrollbalk op Desktop/Electron en kleinere schermen.

### UI-S296-1
Status: actief
Bron: sessie 296
Besluit: De BSC/HOM-status en 1 september 2025-uitleg worden niet-blokkerend getoond als compacte statusbadge op overzichtskaarten en als `NbbBscHomPanel` (groen bij vrij, amber met concrete oorzaak en biedafspraak bij BSC/HOM + uitklapbare uitleg) in de systeemweergave, strikt beperkt tot computerbridge-biedcriteria (geen fysieke tafelregels of arbitrage).
Reden: geeft direct overzicht zonder het scherm of de kaarten te blokkeren en voldoet aan Zero Layout Shift en volledige NL/EN/FR-meertaligheid.

### UI-S297-1
Status: actief
Bron: sessie 297
Besluit: `Header.tsx` (`verbergZone3Volledig`), `AppShell.tsx` en `App.tsx` verbergen systeem-pil, `Wedstrijdregels`, `Over`, `Importeer Spel` en `Nieuwe Deal` op alle Biedsystemen-schermen en subschermen.
Reden: houdt de kop van Biedsystemen rustig en vrij van speltafel-/deal-acties.

### UI-S297-2
Status: actief
Bron: sessie 297
Besluit: Bestaande tests `test/pbn-import-hub.test.tsx` (`actieveTab="spelen"`) en `test/sessie277OverEnCreditsOpschonen.test.tsx` (`actieveTab="voorkeuren"` bij `AppShell`-check) zijn bewust omgezet van het willekeurig gekozen `'biedsystemen'` (B6).
Reden: die tests testen generieke Zone-3/AppShell-labels buiten Biedsystemen, dat nu geen Zone-3-knoppen meer toont.

### UI-S297-3
Status: actief
Bron: sessie 297
Besluit: `TopTerugBalk` binnen `max-w-5xl mx-auto`, underline-tabs (`border-b-2 -mb-px`), `ChevronLeft`-terugknop en inline `BSC/HOM-vrij`-indicator (met amber kader bij waarschuwingen) vervangen dubbele koppen en pill-knoppen.
Reden: uniforme opmaak met `AnalyseAndComposerView` en `docs/ui-standaard.md`.

### UI-S298-1
Status: actief
Bron: sessie 298
Besluit: `HandHistoryView` gebruikt een split-keuzeknop met een `absolute` zwevend keuzemenu en een vaste-hoogte statusregel (`min-h-[20px]`).
Reden: behoudt 1-klik kopiëren voor bestaande workflows en voldoet aan Zero Layout Shift (`docs/ui-standaard.md`).

### UI-S298-2
Status: actief
Bron: sessie 298
Besluit: Verzending via Alpha feedback gebruikt de bestaande `AlphaFeedbackModal` (vooringevuld met `bidding_play` en PBN + `{ notitie }`) na verplichte notitie-check.
Reden: één consistente feedbackflow naar `mybridge@toughnet.net` zonder nieuw verzendkanaal of ongewenste e-mail zonder toelichting.

### UI-S299-1
Status: actief
Bron: sessie 299
Besluit: Na het afronden van een bord blijft het zittingscherm op dat zojuist gespeelde bord staan (met directe frequentiestaat) en biedt één primaire knop `Volgend spel spelen (Bord X)` om door te gaan naar het volgende ongespeelde bord.
Reden: voorkomt dat het resultaat onzichtbaar achter een afscherming verdwijnt zonder extra klikdrempel voor het volgende spel.

### UI-S300-1
Status: actief
Bron: sessie 300
Besluit: De **Alpha & Privacy**-informatie is op twee vaste plekken opgenomen: als eigen tweeluik-sectie op *Over MyBridge & Credits* en als compacte toelichting direct boven de actieknoppen van *Alpha feedback*.
Reden: maximale transparantie vóór verzending zonder extra pop-ups, trackers of wijziging van het formuliergedrag.

### UI-S301-1
Status: actief
Bron: sessie 301
Besluit: `SampleTournamentsList` vervangt de 2 oude `examplesRegistry`-voettekstknoppen/downloads op `TournamentView` (met vaste `min-h-[104px]` en `tabular-nums`); vier verouderde voettekst-asserties in oudere tests zijn conform B6 aangepast naar `sample-tournaments-list`.
Reden: voorkomt duplicatie van dezelfde voorbeelden en behoudt Zero Layout Shift.

### UI-S302-1
Status: actief
Bron: sessie 302
Besluit: `src/utils/cardAssets.ts` geeft voortaan `./cards/...` en `./cardbacks/...` terug en de drie verouderde testbestanden (`test/card-assets.test.tsx`, `test/sessie256CardAssetFilenames.test.tsx`, `test/sessie257CardWeergaveGelijkAanHandView.test.tsx`) zijn conform B6 bewust bijgewerkt naar `./`-paden.
Reden: harde `/`-paden falen op GitHub Pages-subpaden zoals `/MyBridge/` en in Electron `file://`.

### UI-S302-2
Status: actief
Bron: sessie 302
Besluit: Handmatige `public/manifest.webmanifest` en `public/sw.js` zonder extra npm-dependency (`vite-plugin-pwa`).
Reden: voldoet aan B3, houdt `vite.config.ts` en Electron-builds licht en blokkeert updates niet dankzij `network-first` navigatie/manifest-strategie.

### UI-S303-1
Status: actief
Bron: sessie 303
Besluit: `midden-symmetrie-grid` gebruikt symmetrische `1fr`-zijkolommen (`grid-cols-[minmax(60px,1fr)_auto_minmax(60px,1fr)]`) op alle landscape-viewports en vanaf `sm:` (`>= 640px`), en behoudt de asymmetrische OW-dummy-verdeling alleen op smalle Mobile Portrait (`< 640px`).
Reden: houdt het centrale slagvierkant op tablets en smartphones in landscape altijd exact gecentreerd zonder grote lege ruimte rechts.

### UI-S303-2
Status: actief
Bron: sessie 303
Besluit: `OwDummyHand` schaalt op `isCompactLandscapeMode` (`height <= 540`) met compactere rijen (`owDummyKaartDims`, max 32px hoog) en `w-fit max-w-full` gecentreerd in de zij-kolom.
Reden: voorkomt verticale clipping van 4 gestapelde kleurrijen binnen `100dvh overflow-hidden` en voorkomt links/rechts plakken.

### UI-S305-1
Status: actief
Bron: sessie 305
Besluit: De webgebruikers-opstartmelding is een `fixed inset-0 z-50` modal (`WebUserNoticeModal`) die uitsluitend rendert bij `isWebBrowserOmgeving() === true` zonder eerdere keuze.
Reden: nul pixels layout shift en volledig onzichtbaar in de Electron desktop-app.

### UI-S305-2
Status: actief
Bron: sessie 305
Besluit: De keuze "Alleen deze sessie" bewaart de status uitsluitend in `sessionStorage` (`mybridge_web_storage_session_only = "true"`) zonder `localStorage`-consent te zetten.
Reden: respecteert de wens zonder permanente opslag terwijl de melding binnen de sessie wegblijft.

### UI-S305-3
Status: actief
Bron: sessie 305
Besluit: Zonder opgeslagen taalvoorkeur volgt het beginscherm (inclusief de webmelding) de primaire browsertaal: `nl` voor Nederlandse browsers, `fr` voor Franstalige browsers en `en` voor alle overige talen (met veilige `'nl'`-fallback in SSR/Node zonder `window`).
Reden: eerste bezoekers zien direct een begrijpelijke taal zonder extra drempel, terwijl een gekozen taalvoorkeur altijd voorrang behoudt.

### UI-S311-1
Status: actief
Bron: sessie 311
Besluit: De contract- en leiderkiezer in de kopstrook van `BoardTable` (met klikbaar contractlabel en `Herstel origineel`) opent als gecentreerde `fixed inset-0 z-50` dialoog met behoud van `overflow-x-hidden` op de tafel, en is altijd beschikbaar voor geladen spellen, Handwerkplaats-inspectie en vrije borden.
Reden: voorkomt dat het dialoogvenster links buiten de tafel/viewport valt bij wrappende kopstrook en voldoet aan Zero Layout Shift (`docs/ui-standaard.md`) op alle 5 viewports.

### UI-S315-1
Status: actief
Bron: sessie 315
Besluit: De aparte desktop-knop `terug-naar-toernooi-btn` in `GameTable` (`speeltafel-compact-topbar`) wordt verwijderd zodat uitsluitend de contextgevoelige `speeltafel-terug-btn` (`← Terug naar Toernooi` / `← Terug naar de clubzitting` / `← Terug naar Competitie` / `← Terug naar Overzicht`) links in de `42px` bovenbalk staat —
Reden: `speeltafel-terug-btn` roept via `handleCompactTerug` al exact `onTerugNaarToernooi` aan; de oudere tweede knop erboven naast de biedbox zorgde op `xl:`-schermen voor een verwarrende doublure in strijd met `docs/ui-standaard.md`.

### UI-S317-1
Status: actief
Bron: sessie 317
Besluit: Bij terugdraaien naar een `bidding`-snapshot én bij de start van `speelSpelfase` vanuit de veiling wordt de volledige speelfase-state (`handen` uit de 13-kaarten `deal`, `huidigeSlag`, `laatsteSlag`, `slagenStand` en slag-refs) expliciet gereset —
Reden: dit voorkomt dat achtergebleven slagkaarten (`huidigeSlag.length === 4` na twee nieuwe robotkaarten) of 12-kaarten handen uit een teruggedraaide speelpoging de nieuwe speelfase blokkeren.

### UI-S317-2
Status: actief
Bron: sessie 317
Besluit: `annuleerActieveEngineRunRef` zet `isGeannuleerd = true` synchroon vóór het vrijgeven van `volgendeSlagResolverRef` in `handleUndo` —
Reden: zo kan een wachtende `onSlagVoltooid`-callback van de geannuleerde speelpoging nooit meer na een undo de herstelde `huidigeSlag` overschrijven.

### UI-S327-1
Status: actief
Bron: sessie 327
Besluit: Bridge Plus-attributie wordt uitsluitend op het toernooioverzicht (eenmalig blok) en op toernooiniveau (eenmalige balk direct onder de toernooibanner) getoond, nooit per los spel —
Reden: voldoet exact aan de wens richting Euriell Quéran (*Gérante*, Bridge Plus) en houdt de Speeltafel/Analysetafel en spelkaartjes rustig conform `docs/ui-standaard.md`.

### UI-S360-1
Status: actief
Bron: sessie 360
Besluit: De toernooinamen "Voorbeeld Paren Clubavond", "Paren Clubavond" en "Voorbeeldzitting paren (clubavond)" zijn overal vervangen door "Clubzitting — matchpunten" (EN: "Club Session — Matchpoints", FR: "Séance de club — Matchpoints") —
Reden: duidelijke terminologie conform opdracht, passend bij de matchpunten-telling en frequentiestaten.

### UI-S360-2
Status: actief
Bron: sessie 360
Besluit: De dubbele knop "Biedanalyse" (`start-hub-verder-btn`) op Kaart 3 van de startpagina is verwijderd en vervangen door "Spellen maken & bewerken" (`start-hub-handwerkplaats-btn`) —
Reden: Biedanalyse is al direct toegankelijk via het Analyse-tabblad in de bovenbalk, terwijl gebruikers vanaf de startpagina snel hun eigen spellen willen bouwen of bewerken in de Handwerkplaats.

### UI-S360-3
Status: actief
Bron: sessie 360
Besluit: Directe knop "Importeer spel / spellen" (`start-hub-importeer-btn`) toegevoegd aan Kaart 1 ("Vrij Spel") —
Reden: maakt PBN-, LIN- en RRS-bestanden met één klik laadbaar direct vanaf de startpagina zonder eerst via andere menu's te navigeren.

### UI-S360-4
Status: actief
Bron: sessie 360
Besluit: Conform Grondregel B6 zijn bestaande tests in `test/sessie260StartschermEnFeedback.test.tsx`, `test/sessie209HoofdschermEnOverCredits.test.tsx`, `test/appNavigationArchitecture.test.ts`, `test/sessie301VoorbeeldToernooienUi.test.tsx` en `test/sessie327BridgePlusAttributie.test.tsx` bijgewerkt —
Reden: bewuste aanpassing aan de gewijzigde toernooinamen en de vervanging van Biedanalyse door de Handwerkplaats-knop op de startpagina.

### UI-S360-5
Status: actief
Bron: sessie 360
Besluit: Versie bijgewerkt naar `Alpha 0.360` (`2026-12-12`) —
Reden: verplichte sessie-versieverhoging conform B16 en B17.

### UI-S361-1
Status: actief
Bron: sessie 361
Besluit: Korte uitleg en tooltips toegevoegd aan `TournamentView.tsx` —
Reden: biedt direct helderheid over de werking van NBB Multiplex-loopschema's en vergelijkingspercentages.

### UI-S361-2
Status: actief
Bron: sessie 361
Besluit: "Alleen Zuid spelen"-optie (`toernooi-alleen-zuid-toggle`) toegevoegd voor Historische Toernooien —
Reden: stelt spelers in staat elk bord als Zuid te oefenen zonder rotatie naar West.

### UI-S361-3
Status: actief
Bron: sessie 361
Besluit: In `ClubCompetitieView.tsx` zijn tabellen opgesplitst in drie overzichtelijke tabs (Bord & Frequentiestaat, Mijn Zitting, Standen per Lijn) —
Reden: rustiger scherm, minder scrollwerk en gegarandeerd zero layout shift.

### UI-S361-4
Status: actief
Bron: sessie 361
Besluit: Conform Grondregel B6 zijn `test/sessie273ToernooioverzichtEnClubavond.test.tsx`, `test/sessie211ToernooiDashboardRrs.test.tsx` en `test/clubCompetitieSysteemkaart.test.tsx` bijgewerkt —
Reden: aanpassing aan vernieuwde knoplabels ("Clubzitting", "Competitie") en verhuizing van de standstabel naar tabblad "Standen per Lijn".

### UI-S361-5
Status: actief
Bron: sessie 361
Besluit: Versie bijgewerkt naar `Alpha 0.361` (`2026-12-12`) —
Reden: verplichte sessie-versieverhoging conform B16 en B17.

### UI-S362-1
Status: actief
Bron: sessie 362
Besluit: Centrale `AnalyseToernooiBronContext` in `App.tsx` bewaart ook de route Toernooi → Speeltafel → Analysetafel —
Reden: directe terugkeer naar het juiste subtab en bord.

### UI-S362-2
Status: actief
Bron: sessie 362
Besluit: `historischAlleenZuid` gecentraliseerd in `App.tsx` met directe wissing van `spelerPaarNummer` —
Reden: voorkomt verlies bij unmount en ongewenste paarnummers.

### UI-S362-3
Status: actief
Bron: sessie 362
Besluit: `Zaalresultaten per Tafel` verwijderd op het Historisch Toernooischerm, commentaar uniform boven `actief-bord-arena` en meertalige PBN-commentaartags toegevoegd —
Reden: voorkomt lege tafelrijen, verspringende commentaarplek en Franstalig commentaar in NL/EN.

### UI-S362-4
Status: actief
Bron: sessie 362
Besluit: Versie bijgewerkt naar `Alpha 0.362` (`2026-12-12`) —
Reden: verplichte sessieverhoging (B16/B17).

### UI-S363-1
Status: actief
Bron: sessie 363
Besluit: Zwaar zwart `bg-slate-900`-blok van *Kopieer Debug-Rapport* vervangen door een subtiele lichtgrijze actie met behoud van bestaande `data-testid`-attributen —
Reden: verlaagt visuele dominantie en houdt bestaande regressietests intact.

### UI-S363-2
Status: actief
Bron: sessie 363
Besluit: `kaartWeergaveModus` centraal opgeslagen via `playerPreferences` en `userPreferencesStore`, gedeeld tussen Voorkeuren, Tandwieltje en het subtiele toggle-icoontje rechtsboven op het laken —
Reden: garandeert realtime synchronisatie tussen alle drie de bedienpunten zonder dubbele state.

### UI-S363-3
Status: actief
Bron: sessie 363
Besluit: Pure functie `berekenIntraSuitKaartOverlapPx` behoudt in gespreide modus exact de oude overlap en waarborgt in overlappende modus een zichtbare indexstrook (>= 34px desktop, >= 22px mobiel/tablet) met `hover:z-10`/`z-20` bij selectie —
Reden: waarborgt Zero Layout Shift, leesbaarheid van rang/kleur en foutloze kaartselectie.

### UI-S363-4
Status: actief
Bron: sessie 363
Besluit: Versie bijgewerkt naar `Alpha 0.363` (`2026-12-12`) —
Reden: verplichte sessieverhoging (B16/B17).

### UI-S364-1
Status: actief
Bron: sessie 364
Besluit: Browseropslag-uitleg, aantallen (`tabular-nums`) en herstelmodus-uitleg (`min-h`) in tab *Backup & Profiel* —
Reden: helderheid met Zero Layout Shift.

### UI-S365-1
Status: actief
Bron: sessie 365
Besluit: *Hervat Spel*-knop op Startscherm Kaart 3 omgezet van `bg-slate-900` naar `bg-indigo-600 hover:bg-indigo-700 text-white` —
Reden: vervangt het harde zwarte blok door een rustige kleur die aansluit bij het indigo-accent van Kaart 3 en de emerald/amber-balans van Kaart 1 en 2, met ruim contrast.

### UI-S365-2
Status: actief
Bron: sessie 365
Besluit: Subtiele toelichting over de 100-spellenlimiet en `.json`-back-up direct als rustige regel onder de subtitel in `HandHistoryView` geplaatst (`tabular-nums`) —
Reden: informeert zonder alarmerende banner en zonder layout-verschuiving.

### UI-S365-3
Status: actief
Bron: sessie 365
Besluit: Bestaande hardcoded verwachtingen voor de oude Kaart 3-titel/tekst in `test/sessie209HoofdschermEnOverCredits.test.tsx` en `test/sessie260StartschermEnFeedback.test.tsx` bewust bijgewerkt naar de nieuwe dekkende titel/beschrijving (B6) —
Reden: de oude korte titel (*Verder spelen*) dekte Geschiedenis en Spellen maken & bewerken niet meer.

### UI-S365-4
Status: actief
Bron: sessie 365
Besluit: Versie bijgewerkt naar `Alpha 0.365` (`2026-12-12`) —
Reden: verplichte sessieverhoging (B16/B17).

### UI-S366-1
Status: actief
Bron: sessie 366
Besluit: Zero-dependency Node.js Bézier-rasterizer in `scripts/generate-brand-icons.mjs` gebruikt i.p.v. externe grafische packages —
Reden: reproduceerbare PNG/ICO-generatie zonder extra npm-dependency (B3).

### UI-S366-2
Status: actief
Bron: sessie 366
Besluit: Verouderde hardcoded Sessie 302-assertions in `test/sessie302PwaEnBase.test.ts` bijgewerkt naar `#1E5631`, `#F9F7F2`, `./favicon.svg` en `/mybridge-v0\.\d+/` (B6) —
Reden: directe vervanging door Classic Light-huisstijl.

### UI-S366-3
Status: actief
Bron: sessie 366
Besluit: Desktop-iconen in `electron/icons/` geplaatst i.p.v. `build/` en `metadata.json`-check in test 5 optioneel gemaakt (B6) —
Reden: `build/` staat in `.gitignore` (verdwijnt bij ZIP-export/Git) en `metadata.json` is een AI Studio-bestand dat lokaal kan afwijken of ontbreken.

### UI-S366-4
Status: actief
Bron: sessie 366
Besluit: Versie bijgewerkt naar `Alpha 0.366` (`2026-12-12`) —
Reden: verplichte sessieverhoging (B17).

### UI-S367-1
Status: actief
Bron: sessie 367
Besluit: `historyOrder` (`'newest-first'` vs. `'session'`) in `gameHistoryStore` geïntroduceerd i.p.v. array-mutatie —
Reden: behoudt nieuwste-eerst in Spelgeschiedenis en `1..N` PBN-volgorde in `BoardTable`.

### UI-S367-2
Status: actief
Bron: sessie 367
Besluit: Vaste `h-7` controlestrook bovenaan `analysetafel-vilt` i.p.v. absolute overlay op Noord —
Reden: voorkomt overlap en reflow (Zero Layout Shift).

### UI-S367-3
Status: actief
Bron: sessie 367
Besluit: Kaarten op Analysetafel in `overlappend` vergroot op mobile en tablet portrait (`< lg`), desktop ongewijzigd —
Reden: benut vrijgekomen ruimte voor betere leesbaarheid met vaste rijhoogtes (Zero Layout Shift).

### UI-S367-4
Status: actief
Bron: sessie 367
Besluit: Versie bijgewerkt naar `Alpha 0.367` (`2026-12-13`) —
Reden: verplichte sessieverhoging (B17).

### UI-S368-1
Status: actief
Bron: sessie 368
Besluit: Versie bijgewerkt naar `Alpha 0.368` (`2026-12-13`) —
Reden: verplichte sessieverhoging (B17).

### UI-S369-1
Status: actief
Bron: sessie 369
Besluit: Versie bijgewerkt naar `Alpha 0.369` (`2026-12-13`) —
Reden: verplichte sessieverhoging (B17).

### UI-S370-1
Status: actief
Bron: sessie 370
Besluit: Versie bijgewerkt naar `Alpha 0.370` (`2026-12-13`) —
Reden: verplichte sessieverhoging (B17).

### UI-S371-1
Status: actief
Bron: sessie 371
Besluit: Alle 5 nieuwe `TAC_*` regel-ID's drietalig geregistreerd in `CARD_PLAY_RULE_CATALOG` en versie bijgewerkt naar `Alpha 0.371` (`2026-12-14`) —
Reden: grondregels B16 en B17.

### UI-S372-1
Status: actief
Bron: sessie 372
Besluit: `SLAM_TRUMP_SAFETY` en `SLAM_PIMC_PLAN_OPTIMAL` drietalig geregistreerd in `CARD_PLAY_RULE_CATALOG` en versie bijgewerkt naar `Alpha 0.372` (`2026-12-14`) —
Reden: grondregels B16 en B17.

### UI-S373-1
Status: actief
Bron: sessie 373
Besluit: Dode mobiele menu-drawer alleen uit `Header.tsx` verwijderd en navigatie-tabs in actieve tafel/toernooi als no-op ingericht —
Reden: `AppShell` beheert tablet/mobiel en `bepaalTabWisselDoel` blijft als pure hulpfunctie intact.

### UI-S373-2
Status: actief
Bron: sessie 373
Besluit: `#voorkeuren` als `variant="pagina"` inline onder `TopTerugBalk` gerenderd met behoud van `variant="modal"` —
Reden: consistente paginaflow zonder regressies op eventuele modale aanroepen.

### UI-S373-3
Status: actief
Bron: sessie 373
Besluit: `biedboxPositie` en `BiddingBox` wisselknop op zowel `speeltafel` als `PlayerPreferencesModal` gekoppeld met volledige `NL`/`EN`/`FR` sleutels —
Reden: directe speler-ergonomie en Grondregel B16.

### UI-S373-4
Status: actief
Bron: sessie 373
Besluit: `claim-btn` voorzien van `bg-white ... dark:bg-slate-800` —
Reden: Classic Light in lichtemodus en volledige compatibiliteit met donkere modus en bestaande `sessie261`/`sessie263` klassencontroles.

### UI-S374-1
Status: actief
Bron: sessie 374
Besluit: Uitlegbalk onder de toernooi-subtabs vervangen door compact info-icoon rechts in `toernooi-compacte-bovenbalk` —
Reden: minder verticale ruis terwijl volledige uitleg en `sr-only` hulptekst in NL/EN/FR behouden blijven (B16).

### UI-S374-2
Status: actief
Bron: sessie 374
Besluit: Actief bord in `TournamentTraining` opgesplitst in `spelen` (standaard bij open bord) en `resultaten` (standaard na spelen) met optionele `initialBoardTab`-prop —
Reden: voorkomt dubbele lock-blokken vóór spelen en toont resultaten direct na spelen zonder layout-shift.

### UI-S375-1
Status: actief
Bron: sessie 375
Besluit: Individuele DD-kaartbadges standaard beperken tot hover/selectie (`ddsAlleenBijInteractie`) met schakelaar `analysetafel-dd-kaartwaarden-toggle` (en `initialToonDdsKaartBadges`) —
Reden: voorkomt badge-drukte over de hele hand bij volledig behoud van Trainer/Developer-inzichten.

### UI-S375-2
Status: actief
Bron: sessie 375
Besluit: Dubbele kop in `AnalyseTrickTable` onderdrukken via `hideHeader={true}` binnen `AnalyseSidebar` —
Reden: elimineert herhaling terwijl losse weergaven hun kop behouden.

### UI-S376-1
Status: actief
Bron: sessie 376
Besluit: Codevrije audit onderscheidt **centrale i18n (`src/i18n/locales/{nl,en,fr}.ts` + `bridgeFormat.ts`)** van **bewust technische/developer-labels** (`HCP`, `ZAR`, `ruleId`, `traceId`, `decisionSource`, JSON-veldnamen) —
Reden: gerichte opschoonprioritering vóór `Alpha 1.0.0`-release.

### UI-S377-1
Status: actief
Bron: sessie 377
Besluit: Test 7 in `test/sessie373UiOpschoonronde.test.tsx` bewust bijgewerkt (B6): toetst nu `buildAlphaFeedbackClipboardText` runtime in NL/EN/FR i.p.v. broncode-grep op `AlphaFeedbackModal.tsx` —
Reden: klembordkoppen staan nu in `feedbackKlembord.*`.

### UI-S379-1
Status: actief
Bron: sessie 379
Besluit: Beheerpaneel geplaatst als 4e tabblad (`Eigen conventies (JSON)`) in `ConventionManagerView` ná `Voorbeeldsystemen` —
Reden: sluit direct aan bij het biedsystemen- en conventiebeheer en behoudt de bestaande tabvolgorde zonder regressie in bestaande UI-tests.

### UI-S380-1
Status: actief
Bron: sessie 380
Besluit: Voorbeelden worden bij 1-klik toevoegen standaard uitgeschakeld (`enabled: false`) opgeslagen —
Reden: spelers kunnen het sjabloon veilig bekijken/testen zonder onbedoelde directe wijziging in lopende partijen.

### UI-S381-1
Status: actief
Bron: sessie 381
Besluit: Nieuw Voorkeuren-tabblad `robots` geplaatst tussen `niveau` en `backup` —
Reden: biedt een rustige vaste plek voor robotsterkte en toekomstige robotgedrag-opties terwijl bestaande tabvolgorde-tests groen blijven.

### UI-S383-1
Status: actief
Bron: sessie 383
Besluit: `getFormattedVersion(lang)` gebruikt `${APP_VERSION}-dev.${APP_SESSION}` terwijl `APP_VERSION` op `'Alpha 1.0.0'` blijft —
Reden: toont op het Over-scherm direct welke `develop`-sessie actief is zonder opgeslagen voorkeuren, feedback-context of `APP_VERSION`-checks te breken.

### UI-S384-1
Status: actief
Bron: sessie 384
Besluit: In `BiddingHistory` valt `effectieveWedstrijdregels` terug op `userPreferencesStore` (default `false`), terwijl `BiddingAnalysisModal` standalone op `wedstrijdregels = true` blijft defaulten —
Reden: zo werkt oefenmodus direct in het hele biedscherm zonder de strikte Law 40B2(a)-standaard van eerdere modal-tests te breken.

### UI-S384-2
Status: actief
Bron: sessie 384
Besluit: Bij partner-uitleg in oefenmodus wordt alleen de systeemkaart- en boduitleg getoond (nooit de werkelijke kaarten of exacte hand-HCP tijdens actief spel) —
Reden: leerzame biedfeedback zonder het afspel of kaartspel te spoilen.

### UI-S386-1
Status: actief
Bron: sessie 386
Besluit: Naast `Toevoegen` (standaard uitgeschakeld) een 1-klik knop `Laden & activeren` toegevoegd in `CustomConventionExamplesSection.tsx` die de gelokaliseerde definitie direct met `enabled: true` opslaat en het bijbehorende scenario in de sandbox zet —
Reden: gebruikers kunnen de voorbeeldconventie net als voorbeeldsystemen met één klik live uitproberen aan tafel én in de sandbox zonder bestaande veilige-importtests te breken.

### UI-S386-2
Status: actief
Bron: sessie 386
Besluit: `resolveVoorbeeldDefinitieVoorTaal` past gelokaliseerde namen, omschrijvingen en bieduitleg (`2SA` in NL/FR, `2NT` in EN) toe bij preview, kopiëren en laden —
Reden: alle UI- en speluitleg blijft consistent in NL, EN en FR (B16) met behoud van canonieke `then.bid`-notatie (`2NT`).

### UI-S387-1
Status: actief
Bron: sessie 387
Besluit: Gekozen voor een maatwerk WAI-ARIA `role="slider"` 3-staps component (`ThreeStepSlider.tsx`) met versleepbare track, toetsenbordnavigatie (`Arrow*`/`Home`/`End`) en 3 klikbare stopknoppen in plaats van `<input type="range">` —
Reden: identieke Classic Light vormgeving zonder browser-verschillen, gegarandeerde Zero Layout Shift en volledig behoud van de S381-testgarantie tegen ruwe continue ms-/node-sliders (B6).

### UI-S390-1
Status: actief
Bron: sessie 390
Besluit: Zone 3 in de desktopheader en actieknoppen in de AppShell-topbar worden bij `actieveTab === 'voorkeuren'` volledig verborgen —
Reden: consistentie met het Biedsysteem-scherm en naleving van `docs/ui-standaard.md` (geen context-vreemde speeltafelacties op configuratieschermen).

### UI-S390-2
Status: actief
Bron: sessie 390
Besluit: De vier hoofdtabs (Spelen, Analyse, Biedsysteem, Voorkeuren) blijven rechtsboven permanent beschikbaar voor directe pijler-navigatie —
Reden: behoudt consistente navigatiestructuur zonder layout shift.

### UI-S390-3
Status: actief
Bron: sessie 390
Besluit: In `test/sessie277OverEnCreditsOpschonen.test.tsx` test 1 wordt `AppShell` gecontroleerd op `actieveTab="spelen"` i.p.v. `"voorkeuren"` conform B6 —
Reden: op `"voorkeuren"` is de Over-knop nu conform Sessie 390 bewust verborgen, terwijl `"spelen"` de tab is waar de actiebalk van `AppShell` de Over-knop en diens vertaling toont.

### UI-S391-1
Status: actief
Bron: sessie 391
Besluit: De naam van het voorbeeldsysteem is uniform vastgesteld op `Bridge TV (v1.12)` in `examplesRegistry.ts` en `systemCardHelpers.ts` —
Reden: direct herkenbare en canonieke benaming conform de wens van de architect en consistent met de i18n-tooltips.

### UI-S392-1
Status: actief
Bron: sessie 392
Besluit: `test/biddingInspectorTrace.test.ts` (B6) bijgewerkt naar `1-Openingen & Amersfoort (1♣ 4♠-4♥-3♦-2♣, 1♦/1♥-transfers)` —
Reden: oude familienaam met `1♣ 2+ met Transfer Walsh` was verouderd na de v1.12-audit.

### UI-S398-1
Status: actief
Bron: sessie 398
Besluit: Bewuste testupdate (B6) in `test/sessie284SpeeltafelScaling1080p.test.tsx`: op `1920×1040` en `2560×1400` schalen kaarten boven `90×128` / `80×114 px` uit, terwijl `1440×900` exact op de baseline blijft —
Reden: Sessie 398 heft het vaste kaartplafond op Full-HD en 2K op.

### UI-S398-2
Status: actief
Bron: sessie 398
Besluit: Bestaande Tailwind-klassevolgorde en mobiele `h-10 sm:h-11` touch-doelen behouden naast gerichte desktop-`max-w-*` en compact-modifiers —
Reden: behoudt regressiechecks en aanraakcomfort op tablet/mobiel.

### UI-S399-1
Status: actief
Bron: sessie 399
Besluit: Bewuste testupdate (B6) in `test/sessie398ResponsieveSchalingDesktopTabletMobiel.test.tsx`: `BiddingHistory`-hoogtegrens verhoogd van `max-height:1060px` naar `max-height:1199px` —
Reden: `1060px` miste `1920×1080` zonder taakbalk.

### UI-S399-2
Status: actief
Bron: sessie 399
Besluit: Bewuste testupdate (B6) in `test/bidding-ui-koppeling.test.tsx`: actieve biedknopcheck op `1440×900` controleert niveauknop `"1"` i.p.v. `"1♣"` —
Reden: schermen `< 2560×1440` openen nu standaard met de compacte biedbox.

### UI-S399-3
Status: actief
Bron: sessie 399
Besluit: Standalone `<BiddingBox biedboxWeergave="auto" />` zonder viewport-props/`window` (SSR) blijft `'standaard'`, terwijl `GameTable` altijd de viewport doorgeeft —
Reden: behoudt bestaande unit-tests terwijl elke live weergave `< 2560×1440` standaard compact opent.

### UI-S400-1
Status: actief
Bron: sessie 400
Besluit: Eén gedeelde maatregel (`berekenSmartphoneSpeeltafelMaten`) in `src/ui/responsiveLayout.ts` op basis van zowel breedte als hoogte (`dvh`/`visualViewport` vanaf `240 px`) in plaats van een aparte smartphone-componentenboom —
Reden: voorkomt onderhoudsdrift tussen desktop, tablet en smartphone en lost zowel Firefox portrait- als landscape-problemen generiek op.

### UI-S400-2
Status: actief
Bron: sessie 400
Besluit: Speeltafel-footer op smartphones en lage viewports verbergen via responsieve CSS-klassen (`max-md:hidden [@media(max-height:560px)]:hidden`) en sub-balk in compact landscape verkleinen naar `34 px` —
Reden: wint direct ~70–95 px verticale ruimte terug zonder DOM-regressie op desktop- of startscherm-tests.

### UI-S400-3
Status: actief
Bron: sessie 400
Besluit: `pb-8` op zijstoelen alleen behouden bij dichte zijhanden buiten compact landscape —
Reden: voorkomt verticale overflow van 4-rijen dummy over Zuid op smartphones terwijl de symmetrische uitlijning van gesloten zijhanden (S265) behouden blijft.

### UI-S403-1
Status: actief
Bron: sessie 403
Besluit: Eén gedeeld desktop-/tablet-/smartphone-pad behouden binnen `GameTable`, `PlayTable` en `berekenDesktopSpeeltafelMaten` zonder aparte desktop-route —
Reden: voorkomt duplicatie en behoudt de bestaande S398/S399/S400-regels.

### UI-S403-2
Status: actief
Bron: sessie 403
Besluit: Gedeelde containerklasse (`getDesktopBiedPaneelContainerClass`) en begrensde gecombineerde hoogte (`xl:max-h-[220px]`) voor `BiddingBox`, `bieding-eindcontract-bevestiging` en `BiddingHistory`+`Alerts` —
Reden: houdt de breedte en hoogte identiek bij de overgang Bieden → Eindcontract zonder verspringen.

### UI-S403-3
Status: actief
Bron: sessie 403
Besluit: Horizontale overflow-bescherming via `min-w-0 shrink overflow-hidden` op linker labels/badges en `xl:overflow-x-clip` i.p.v. tekstafkapping op primaire rechts-uitgelijnde tellers en actieknoppen —
Reden: `Nieuwe deal`, `Hint` en `NZ: 0 | OW: 0` zijn essentiële spelinformatie in NL, EN en FR.

### UI-S403-4
Status: actief
Bron: sessie 403
Besluit: Dichte zijhanden (`CompacteGeslotenHand`) op ruime high-res desktop (`cardHeightPx >= 134`) vergroot van `42×60 px` naar `54×77 px` i.c.m. `md:items-end` / `md:items-start` —
Reden: brengt `WEST` en `OOST` visueel in balans rond het slagenkruis.

### UI-S405-1
Status: actief
Bron: sessie 405
Besluit: Schone release-notatie `Alpha 1.1.0 (YYYY-MM-DD)` in `getFormattedVersion` en bewuste B6-aanpassing van `test/version.test.ts`, `test/sessie251VolledigeDrietaligheid.test.ts`, `test/sessie373UiOpschoonronde.test.tsx` en `test/sessie385LeSefSysteem.test.tsx` —
Reden: release-kwaliteit weergave op het Over-scherm voor Alpha 1.1.0 zonder `-dev.<sessie>`.

### UI-S405-2
Status: actief
Bron: sessie 405
Besluit: Update-melding alleen bij bestaande gebruikers met een oudere opgeslagen versie in `localStorage` (`mybridge_last_seen_version`) —
Reden: nieuwe gebruikers direct laten starten zonder extra popup, terwijl bestaande gebruikers eenmalig gewezen worden op de vernieuwingen in 1.1.0.

### UI-S406-1
Status: actief
Bron: sessie 406
Besluit: Plaatsing van de **Netwerk-test**-knop in de voettekst met modal-overlay in `App.tsx` in plaats van in `Header.tsx` —
Reden: houdt de 4 vaste navigatiepijlers en contextuele bovenbalk uit `docs/ui-standaard.md` ongewijzigd en laat het testpaneel direct aan/uit te zetten op elk scherm zonder bestaande flows te verstoren.

### UI-S406-2
Status: actief
Bron: sessie 406
Besluit: `RemoteTableTransport` voegt `tableId` toe als queryparameter (`?tableId=...`) via `bouwWebSocketUrl` —
Reden: het `hello`-bericht in `protocol.ts` bevat geen `tableId`-veld, zodat de Cloudflare Durable Object-worker de gevraagde tafel direct uit de WebSocket-URL kan routeren.

### UI-S407-1
Status: actief
Bron: sessie 407
Besluit: Gecentreerde zwevende `laken-eindscore-overlay` boven een 2-koloms `midden-symmetrie-grid` (`zonderWindroosMidden`) bij het mobiel/tablet resultaatscherm —
Reden: voorkomt dat de resultaatkaart in de middelste gridkolom West/Oost/Noord/Zuid langs de randen samendrukt, terwijl alle 4 handen met 13 kaarten desgewenst volledig zichtbaar blijven.

### UI-S408-1
Status: actief
Bron: sessie 408
Besluit: Dev-token helper `maakDevTokenVoorRol` en bijbehorende assertion in `test/sessie406NetworkPanel.test.tsx` bewust vervangen door `leesVerbindingsParamsUitUrl` (B6) —
Reden: per-tafel token-authenticatie verbiedt het gebruik van hardcoded `seat:*` dev-tokens in de frontend.

### UI-S408-2
Status: actief
Bron: sessie 408
Besluit: Tafeltoken uitsluitend in React-geheugen bewaren zonder `localStorage`/`sessionStorage` —
Reden: voorkomt dat uitnodigingstokens onnodig op het apparaat achterblijven.

### UI-S409-1
Status: actief
Bron: sessie 409
Besluit: `sessie373`: `DEFAULT_PREFERENCES.biedboxPositie` → `'rechts'` (B6) —
Reden: veiling links, biedbox rechts als standaard.

### UI-S409-2
Status: actief
Bron: sessie 409
Besluit: `sessie363`: `DEFAULT_PREFERENCES.kaartWeergaveModus` → `'overlappend'` (B6) —
Reden: overlappende kaarten als standaard.

### UI-S409-3
Status: actief
Bron: sessie 409
Besluit: `opdracht169`: `btn-pdf-variant-*` → `select-pdf-variant` (B6) —
Reden: één primaire groene knop in PDF-preview.

### UI-S409-4
Status: actief
Bron: sessie 409
Besluit: `sessie399`, `sessie403`, `sessie398`: drempel/breedtes en `BiddingHistory`-hoogte bijgewerkt (B6) —
Reden: uitgeklapt vanaf `1280×680` met gelijke hoogte.

### UI-S409-5
Status: actief
Bron: sessie 409
Besluit: `sessie263`, `sessie284`, `sessie398`, `sessie403`: oude `1.42`-kaartbreedtes → `348/224` (B6) —
Reden: alle 4 SVG-sets zijn `~1.554`, dus `1.42` + `object-fill` rekte kaarten ~9% te breed op.

### UI-S409-6
Status: actief
Bron: sessie 409
Besluit: `cleanTableUi`, `sessie384`, `sessie398`, `sessie403`: `bidding-alerts-tray` → `bidding-history-alert-badge` zonder permanente tray (B6) —
Reden: alert-uitleg alleen on-demand via hover/focus/tap-tooltip.

### UI-S409-7
Status: actief
Bron: sessie 409
Besluit: `sessie207`: `bg-red-600` → `bg-[#C81E1E]` (B6) —
Reden: verzadigder karmijnrood voor kwetsbaarheid.

### UI-S409-8
Status: actief
Bron: sessie 409
Besluit: 16 legacy-tests (`analyse-screen-ui`, `bidding-ai-table-integration`, `bidding-ui-koppeling`, `cardPlayOpeningLeads`, `opdracht171`, `opdracht174`, `sessie-49`, `sessie-58`, `sessie239`, `sessie255`, `sessie258`, `sessie259`, `sessie265`, `sessie294`, `sessie367`, `speeltafelSlagwinnaarStabilisatie`) bijgewerkt (B6) —
Reden: `#C81E1E`, `348/224`-ratio, uitgeklapte biedbox rechts, on-demand alert-tooltip, overlappende kaarten en PDF-variant `'kort'`.

### UI-S409-9
Status: actief
Bron: sessie 409
Besluit: `src/network/*` ongemoeid gelaten —
Reden: UX-polish gaat vooraf aan `TableTransport`-koppeling.

### UI-S410-1
Status: actief
Bron: sessie 410
Besluit: `sessie258`, `sessie284`, `sessie292`, `sessie398`, `sessie400`, `sessie403`, `sessie409` bewust bijgewerkt (B6) —
Reden: `DichteKaart` (`bg-white/90` + `ring-1`), extra netto hoogte op `#spelen/tafel` (`1536×832` & `1440×900` + `96px` dock), begrensde containers, verborgen footer, `xl:h-8`-subbalk, slagvak zonder `border-dashed` en `clamp()`-typografie.

### UI-S410-2
Status: actief
Bron: sessie 410
Besluit: Kaart-SVG's met `contrast-[1.06] saturate-[1.12]` verdiept i.p.v. 200+ SVG-bestanden herschrijven —
Reden: dieper rood zonder onnodige asset-churn.

### UI-S410-3
Status: actief
Bron: sessie 410
Besluit: `src/network/*` en engine ongemoeid gelaten —
Reden: buiten scope van Sessie 410.

### UI-S411-1
Status: actief
Bron: sessie 411
Besluit: `geslotenKaartDims` apart toegevoegd i.p.v. `zijdeKaartDims` aan te passen —
Reden: `sessie399` eist gelijkheid met open kaartmaten.

### UI-S411-2
Status: actief
Bron: sessie 411
Besluit: `sessie398`, `sessie399`, `sessie403`, `sessie409`, `sessie410` en `sessie411` bewust uitgelijnd (B6) —
Reden: compacte veilinghistorie-kolom (`minmax(280px,380px)` / `2xl:max-w-[1060px]`), ruimere Zuid-biedhandbalk en `geslotenKaartDims`.

### UI-S411-3
Status: actief
Bron: sessie 411
Besluit: Vaste slots uit `deal`, constante overlap en OW-hoogtebudget (`276`/`228px`, geen `pb-8`) in `PlayTable` —
Reden: geen schuivende kaarten en 4-rijen dummy past binnen viewport.

### UI-S411-4
Status: actief
Bron: sessie 411
Besluit: `src/network/*` en engine ongemoeid —
Reden: buiten scope van Sessie 411.

### UI-S412-1
Status: actief
Bron: sessie 412
Besluit: Fullscreen-ondersteuning synchroon bij eerste render bepaald via `isFullscreenOndersteund()` i.p.v. pas in `useEffect` —
Reden: voorkomt pop-in / layout-shift in de actiebalk op browsers mét Fullscreen API en verbergt de knop direct waar ondersteuning ontbreekt.

### UI-S412-2
Status: actief
Bron: sessie 412
Besluit: Desktop speelkaart-hint gepositioneerd op `absolute right-3 top-14` binnen `speeltafel-stage-wrapper` —
Reden: nul verticale reflow, blijft boven de zij-/Zuid-hand en houdt kaarten en slagvak volledig zichtbaar en klikbaar.

### UI-S412-3
Status: actief
Bron: sessie 412
Besluit: `src/network/*` en engine ongemoeid —
Reden: buiten scope van Sessie 412.

### UI-S413-1
Status: actief
Bron: sessie 413
Besluit: Gebalanceerde 460/460 (uitgeklapt) en 420/400 (compact) kolomgrenzen i.p.v. `minmax(0,1fr)` —
Reden: voorkomt uitgerekte biedknoppen en geeft de veilinghistorie meer rust.

### UI-S413-2
Status: actief
Bron: sessie 413
Besluit: `sessie398`, `sessie403`, `sessie409`, `sessie410`, `sessie411` en `bidding-ui-koppeling` bewust bijgewerkt (B6) —
Reden: nieuwe breedteverhoudingen en verwijderde `biddingBox.vergrendeld`-badge.

### UI-S413-3
Status: actief
Bron: sessie 413
Besluit: Fullscreen-tip als `absolute` overlay met `mybridge_fullscreen_tip_dismissed` —
Reden: Zero Layout Shift en eenmalig op desktop ≤ `1920×1080`.

### UI-S413-4
Status: actief
Bron: sessie 413
Besluit: Eindcontract-bevestiging met exacte biedbox-hoogte (`lg:h-[301px..381px]`, compact `lg:min-h-[151px/163px]`) —
Reden: 0 px shift bij overgang bieden → contract.

### UI-S413-5
Status: actief
Bron: sessie 413
Besluit: OW-dummy hoogte vooraf gereserveerd en grote hover-tooltip vervangen door korte klikbare `Uitkomen & signaleren`-knop —
Reden: geen verspringende speeltafel bij uitkomst en rustiger beeld boven tafel.

### UI-S413-6
Status: actief
Bron: sessie 413
Besluit: `src/network/*` en engine ongemoeid —
Reden: buiten scope van Sessie 413.

### UI-S414-1
Status: actief
Bron: sessie 414
Besluit: Synchronische én asynchrone batch-helper naast elkaar —
Reden: pure sync API voor reproduceerbare tests en non-blocking async variant voor vloeiende voortgang bij grote batches in de browser.

### UI-S414-2
Status: actief
Bron: sessie 414
Besluit: `composer-save-pbn-btn` neutraal gestyled (wit/slate border) i.p.v. `bg-indigo-700` —
Reden: sluit aan bij `composer-reset-btn` en houdt `test/sessie286HandwerkplaatsCompactOntwerp.test.tsx` groen.

### UI-S414-3
Status: actief
Bron: sessie 414
Besluit: `bordenstrip` begrensd met `max-h-24 overflow-y-auto` —
Reden: 100 gegenereerde bordtabs drukken het werkvlak niet uit beeld.

### UI-S414-4
Status: actief
Bron: sessie 414
Besluit: Directe `Volgend spel (X/Y)`-hoofdknop en compacte `‹ Bord X/Y ›`-teller i.p.v. een keuzepopup na elk spel —
Reden: rustigere bediening zonder extra klik; `Nieuwe deal` blijft altijd bereikbaar en wist de reeks netjes.

### UI-S414-5
Status: actief
Bron: sessie 414
Besluit: `test/sessie-49-play-stabilisatie.test.tsx` bijgewerkt (B6) —
Reden: `max-w-5xl` gelijkgetrokken met desktopbreedtes uit Sessie 411; kaartmaat `82×128` blijft gelijk.

### UI-S414-6
Status: actief
Bron: sessie 414
Besluit: `src/network/*` en engine ongemoeid —
Reden: buiten scope van Sessie 414.

### UI-S415-1
Status: actief
Bron: sessie 415
Besluit: Zowel footer-knop als `NetworkPanel`-modal vergrendeld achter `isDeveloperModus` —
Reden: voorkomt dat reguliere gebruikers via zijpaden of state-props het diagnostische netwerkscherm kunnen openen, terwijl dev-gebruikers via `?dev=1`, `localStorage` of voorkeurenprofiel `developer` direct toegang houden.

### UI-S415-2
Status: actief
Bron: sessie 415
Besluit: `previousVersions: ['Alpha 1.1.0']` in `releaseNotes.ts` met compacte regel `over-versiehistorie` en i18n-sleutel `overScherm.versieHistorieTitel` (NL/EN/FR) —
Reden: houdt de versiehistorie overzichtelijk zonder de oude 1.1.0-highlights te herhalen.

### UI-S416-1
Status: actief
Bron: sessie 416
Besluit: Bestaande offline schermen blijven intact; live protocol v1-modus opent via URL-params (`?server`/`tableId`/`token`/`debug=1`) —
Reden: houdt offline/AI-spelen en bestaande tests stabiel.

### UI-S416-2
Status: actief
Bron: sessie 416
Besluit: `4008`/`INVALID_TOKEN` behouden naast `4001`/`REPLACED` —
Reden: voorkomt reconnect-loops bij zowel ongeldig token als overgenomen stoel.

### UI-S416-3
Status: actief
Bron: sessie 416
Besluit: Frontend normaliseert Unicode/NL-kaarten (`♠A`, `♥B`, `♣V`, `♦H`) puur voor weergave/sortering en accepteert server `seq`-resets op `snapshot`/`board_started` —
Reden: directe compatibiliteit met de live Cloudflare Durable Object server zonder eigen spelregels.

### UI-S417-1
Status: actief
Bron: sessie 417
Besluit: Eén centrale `resolveNextTurn`-helper voor alle live protocol v1 events (`nextTurn` → `turn` → fallback) —
Reden: voorkomt dat beurtoverdracht bij latere events (`card_played`, `dummy_shown`, `trick_won`) opnieuw vastloopt.

### UI-S418-1
Status: actief
Bron: sessie 418
Besluit: Fallback van `dummySeat` op de partner van `declarer` alleen bij `dummy_shown` wanneer `payload.dummySeat` ontbreekt —
Reden: expliciete serverwaarde houdt altijd voorrang, maar ontbrekend veld blokkeert dummy-bediening en kaartverwijdering niet langer.

### UI-S418-2
Status: actief
Bron: sessie 418
Besluit: `canPlayDummyCards` geëxporteerd vanuit `liveTableState.ts` en hergebruikt in `LiveBridgeTable.tsx` —
Reden: voorkomt duplicatie en maakt de leider-/verdediger-check direct unit-testbaar.

### UI-S419-1
Status: actief
Bron: sessie 419
Besluit: Offline routering (`vervangBrowserHistorie`/`duwBrowserHistorie`) geblokkeerd terwijl `isLiveTableMode` actief is —
Reden: anders overschrijft `#spelen` bij mount het live `#table=...&token=...`-fragment en breekt refresh/`lastSeq`-herstel.

### UI-S419-2
Status: actief
Bron: sessie 419
Besluit: Dubbele token-redactie in zowel `RemoteTableTransport.emitLog` als `NetworkPanel` —
Reden: ruwe stoeltokens mogen nooit in debug-overlays verschijnen, ook niet onder `?debug=1`.

### UI-S419-3
Status: actief
Bron: sessie 419
Besluit: Tijdelijke `?`-fallback gemarkeerd met `@deprecated` en eenmalige `history.replaceState`-migratie —
Reden: bestaande links blijven werken zonder dat tokens onnodig in de adresbalk of in nieuwe navigaties blijven hangen.

### UI-S420-1
Status: actief
Bron: sessie 420
Besluit: `onCloseNotice` via `TableTransportEvents` i.p.v. uitbreiding van `ConnectionStatus` —
Reden: `protocol.ts` blijft 100% ongemoeid conform opdracht.

### UI-S420-2
Status: actief
Bron: sessie 420
Besluit: Alert-markering in biedverloop gewijzigd van `!` naar `*` en slagenstand in NL naar `NZ / OW` —
Reden: sluit aan bij Nederlandse bridge-conventies en Sessie 420.

### UI-S420-3
Status: actief
Bron: sessie 420
Besluit: `Dbl (K)` / `Rdbl (RK)` in NL —
Reden: toont zowel Nederlandse conventie (`K`/`RK`) als bestaande `Rdbl`-herkenning uit eerdere regressietest (B6).

### UI-S421-1
Status: actief
Bron: sessie 421
Besluit: Afgebakende TD-route via `#td` / `#/td` / `?td=1` naast dev-only footerknop —
Reden: houdt het reguliere spelersmenu rustig en laat de standaard spelersflow ongemoeid.

### UI-S421-2
Status: actief
Bron: sessie 421
Besluit: `redactTdResponse` maskeert `token`, `seatToken`, `newToken`, `adminKey` en `x-admin-key` binnen `<details>` —
Reden: het verse token verschijnt alleen in de tijdelijke kopieer-/wisbox en blijft niet hangen in de debug-respons.

### UI-S422-1
Status: actief
Bron: sessie 422
Besluit: Pure helperfuncties (`buildAssignPayload`, `parseTableAssignmentResponse`, `upsertTableAssignment`, `updateAssignmentStatus`) geëxporteerd uit `TdDashboard.tsx` —
Reden: directe, snelle testbaarheid van payload-opbouw en statussync zonder DOM-afhankelijkheden.

### UI-S422-2
Status: actief
Bron: sessie 422
Besluit: `updateAssignmentStatus` laat `completed` ongemoeid bij `pause-all`/`resume-all` —
Reden: een reeds voltooide tafel mag door een zaalpauze of -hervatting niet terugspringen naar `paused` of `assigned`.

### UI-S423-1
Status: actief
Bron: sessie 423
Besluit: Zero-dependency pure-TypeScript ISO/IEC 18004 QR-encoder (`TdQrCode.tsx`) i.p.v. extern `qrcode`-pakket (B3) —
Reden: voorkomt `TS2307` bij ZIP-exports naar de lokale repo zonder extra dependency; V1–V14 matrices incl. lange en UTF-8 URL's zijn bit-voor-bit geverifieerd tegen de standaard.

### UI-S423-2
Status: actief
Bron: sessie 423
Besluit: `applyReplacedSeatInvite` toont na `replace-seat` uitsluitend de vervangen stoel —
Reden: voorkomt dat oude of onbedoelde links per ongeluk opnieuw worden gedeeld.

### UI-S423-3
Status: actief
Bron: sessie 423
Besluit: `redactTdResponse` maskeert volledige `tokens`-maps —
Reden: `tables/assign` retourneert meerdere tokens tegelijk en die mogen nooit leesbaar in `<details>` blijven hangen.

### UI-S424-1
Status: actief
Bron: sessie 424
Besluit: Inline bevestiging voor **Toernooi afronden** in plaats van `window.confirm` —
Reden: compatibel met iframe-omgeving, mobiel en SSR zonder blokkerende browserdialogen.

### UI-S424-2
Status: actief
Bron: sessie 424
Besluit: `parseTournamentTablesFromStatus` gebruikt `parseTableAssignmentResponse` en negeert tokenvelden —
Reden: herstelt tafelstatus en `N`/`O`/`Z`/`W`-namen zonder risico dat ooit tokens in `assignments` belanden.

### UI-S426-1
Status: actief
Bron: sessie 426
Besluit: Pure payload-, normalisatie- en vrijgave-logica in `src/components/tdTournamentSetup.ts` —
Reden: testbaar buiten React zonder extra dependencies.

### UI-S426-2
Status: actief
Bron: sessie 426
Besluit: Voorbeeld-eindstand weg; loopbriefje/tafelschema pas bij complete spelernamen —
Reden: rustiger TD-scherm; `loopschema-importer`, `sessie273`, `sessie211` bijgewerkt (B6).

### UI-S426-3
Status: actief
Bron: sessie 426
Besluit: `buildPairsPayload` stuurt `player1`/`player2` —
Reden: backend `TournamentObject`-schema; test 2 in `sessie426TdSetup` bijgewerkt (B6).

### UI-S426-4
Status: actief
Bron: sessie 426
Besluit: `tournament`/`role`/`server` in hash, compacte verbindingsstatus en `mySeat`-fallback —
Reden: verbindt direct met Worker i.p.v. Vite HMR zonder `protocol.ts` te wijzigen; tests 16–17 bijgewerkt (B6).

### UI-S426-5
Status: actief
Bron: sessie 426
Besluit: Na `POST /rounds/<n>/generate` direct `GET /status` verversen —
Reden: `pairCount`, `movement`, `currentRound` en `tables` blijven synchroon.

### UI-S427-1
Status: actief
Bron: sessie 427
Besluit: TD-tab alleen zichtbaar bij `inspectieModus === 'developer'` —
Reden: gewone spelers en trainers hebben geen wedstrijdserverconfiguratie nodig; voorkomt verwarring en houdt de voorkeuren rustig.

### UI-S427-2
Status: actief
Bron: sessie 427
Besluit: Voorkeurslabel `Wedstrijdserver (Worker-URL)` / `Tournament server (Worker URL)` / `Serveur de tournoi (URL Worker)` —
Reden: herkenbare, compacte naam in alle drie de talen.

### UI-S427-3
Status: actief
Bron: sessie 427
Besluit: `normaliseerTdWorkerUrl` weigert niet-HTTP(S)-schema's en URL's met credentials; `X-Admin-Key` en tokens worden nooit opgeslagen —
Reden: veilige lokale opslag en schone profielback-ups.

### UI-S427-4
Status: actief
Bron: sessie 427
Besluit: `TdDashboard` gebruikt `initialWorkerUrl` met fallback op `getStoredPreferences().tdWorkerUrl` —
Reden: bestaande tests en directe overrides blijven werken terwijl het TD-scherm automatisch voorgevuld opent.

### UI-S428-1
Status: actief
Bron: sessie 428
Besluit: Tweestaps-bevestiging voor **Volgende ronde** i.p.v. directe klik of `window.confirm` —
Reden: voorkomt per ongeluk dubbelklikken en blijft veilig in het iFrame.

### UI-S428-2
Status: actief
Bron: sessie 428
Besluit: Pre-flight `GET /status` + automatische `POST /pairs` vóór `POST /rounds/:n/generate` —
Reden: voorkomt lege `pairs` op de backend voor zowel Howell als Mitchell en houdt `/generate` geblokkeerd als `/pairs` faalt.

### UI-S428-3
Status: actief
Bron: sessie 428
Besluit: Scheiding tussen mismatch-blokkade en placeholder-waarschuwing —
Reden: een sleutelmismatch leidt tot lege stoelen, terwijl ontbrekende spelernamen veilig voor of na het genereren aangevuld kunnen worden.

### UI-S428-4
Status: actief
Bron: sessie 428
Besluit: `applyHallStatusAfterAction`, flexibele `results`/`flags`-parsers —
Reden: consistente statusupdates en weergave zonder verzonnen data.

### UI-S429-1
Status: actief
Bron: sessie 429
Besluit: Persoonlijke spelerlinks gebruiken `?tournament=<id>&playerToken=<token>` met optionele `#server=...` —
Reden: voldoet aan het backend-contract, vermijdt `X-Admin-Key` in URL's en zorgt dat online clients direct de juiste Worker kennen.

### UI-S429-2
Status: actief
Bron: sessie 429
Besluit: Publieke `/player-seat` lookup via aparte helper zonder `X-Admin-Key` en zonder `console`-logging —
Reden: beschermt beheersleutels en speler-tokens.

### UI-S429-3
Status: actief
Bron: sessie 429
Besluit: Polling elke 4s tijdens `waiting` en na `BOARD_FINISHED`, plus her-lookup bij rondewissel-events en onverwachte WS-sluiting —
Reden: automatisch doorschuiven werkt ongeacht of de backend de oude socket sluit of een event stuurt.

### UI-S429-4
Status: actief
Bron: sessie 429
Besluit: Bestaande tafel-QR-links (`tokensByTable`) behouden naast persoonlijke links —
Reden: fysiek spelen op locatie blijft onveranderd ondersteund.

### UI-S430-1
Status: actief
Bron: sessie 430
Besluit: Top-level `round_changed` afvangen vóór de `v !== 1` guard in `RemoteTableTransport` —
Reden: het backend-bericht `{ type: "round_changed", tournamentId, round, ts }` bevat geen `v: 1`-veld en zou anders stil worden genegeerd.

### UI-S430-2
Status: actief
Bron: sessie 430
Besluit: `src/network/protocol.ts` ongewijzigd gelaten via `RoundChangedMessage` in `TableTransport.ts` —
Reden: minimale impact en volledige compatibiliteit met bestaand v1-protocol.

### UI-S430-3
Status: actief
Bron: sessie 430
Besluit: Centrale `hasPlayerSeatChanged`-check op `activeSeatBindingRef` —
Reden: voorkomt onnodige reconnects bij ongewijzigde indeling en wist oude tafelstate bij wissel van tafel of ronde.

### UI-S431-1
Status: actief
Bron: sessie 431
Besluit: Vervanging van `X-Admin-Key` / `localStorage` door in-memory `tdToken` via `POST /td/login` en `Authorization: Bearer <tdToken>` —
Reden: expliciete veiligheidseis uit vervolg Sessie 431; voorkomt langdurige opslag van beheersleutels in de browser en maskeert `tdToken`/`authorization`/`password` in de respons-preview.

### UI-S431-2
Status: actief
Bron: sessie 431
Besluit: Automatische uitlog naar het inlogscherm bij elke HTTP `401` —
Reden: verlopen of ingetrokken TD-sessies worden direct en eenduidig afgehandeld.

### UI-S432-1
Status: actief
Bron: sessie 432
Besluit: Ontkoppelde netwerk-testknop en modal uit `src/App.tsx` verwijderd zonder `src/network/NetworkPanel.tsx` aan te raken —
Reden: de modal in `App.tsx` had geen live WebSocket-koppeling en alle actieknoppen stonden permanent uit; `LiveBridgeTable` gebruikt `NetworkPanel` wel actief.

### UI-S432-2
Status: actief
Bron: sessie 432
Besluit: Per-paar PBN-exports expliciet gelabeld als hand-records / DD-overzichten zonder gespeelde biedingen of kaarten —
Reden: voorkomt verkeerde verwachtingen bij de wedstrijdleider; de frontend geeft puur het Worker-exportbestand door.

### UI-S432-3
Status: actief
Bron: sessie 432
Besluit: Auto-`boards/generate` alleen bij ronde 1 met bevestigd `boardCount === 0` en PBN-import met inline `409`-bevestiging (`replace: false` → `replace: true`) —
Reden: voorkomt overschrijven van bestaande deals/DD-data en vermijdt `window.confirm`.

### UI-S433-1
Status: actief
Bron: sessie 433
Besluit: Rotatie valt bij `'spec'`/`null` terug op Zuid onderin —
Reden: standaard kompasperspectief voor kijkers.

### UI-S433-2
Status: actief
Bron: sessie 433
Besluit: Voltooide slag staat in aparte velden `completedTrick`/`completedTrickWinner` (`trick` wordt direct `[]` op `trick_won`) —
Reden: server blijft leidend.

### UI-S433-3
Status: actief
Bron: sessie 433
Besluit: Alert-uitleg en `declarerHand` worden clientzijds strikt per rol afgeschermd —
Reden: partner ziet geen alert-uitleg; tegenstanders zien geen leider-hand.

### UI-S434-1
Status: actief
Bron: sessie 434
Besluit: Daylong-knop staat in de 3e subgrid-rij van Kaart 2 in `StartHub` —
Reden: directe vindbaarheid zonder extra kaart of hoogteverschuiving.

### UI-S434-2
Status: actief
Bron: sessie 434
Besluit: Rondgepast bord toont een duidelijke melding zonder ongeldig contract naar `/submit` te sturen —
Reden: het API-contract vereist `contract` en `declarer`.

### UI-S435-1
Status: actief
Bron: sessie 435
Besluit: `boardsGenerateCount` wordt via `berekenAantalSpellenVoorLoopschema` vooringevuld maar blijft bewerkbaar —
Reden: direct gemak voor de TD met behoud van handmatige controle.

### UI-S435-2
Status: actief
Bron: sessie 435
Besluit: `enrichPbnWithDdResults` schrijft `[OptimumResultTable]` idempotent en behoudt het bestaande `buildBoardsDdUploadPayload`-contract (`optimumScore`) —
Reden: volledige PBN 2.0/2.1-compatibiliteit zonder backend-regressie.

### UI-S436-1
Status: actief
Bron: sessie 436
Besluit: Nieuwe velden `fieldSize`, `mpPct` en `imp` worden optioneel geparsed en direct uit de backend-response getoond —
Reden: achterwaartse compatibiliteit met oudere server-responses.

### UI-S436-2
Status: actief
Bron: sessie 436
Besluit: `formatChallengeDate` gebruikt UTC-componenten —
Reden: deterministische datumweergave in alle tijdzones en tests.

### UI-S436-3
Status: actief
Bron: sessie 436
Besluit: `resolveChallengeFieldSize` gebruikt `entries.length` alleen als fallback —
Reden: server blijft source of truth zodra `fieldSize` meegeleverd wordt.

### UI-S436-4
Status: actief
Bron: sessie 436
Besluit: Compacte tablet/mobiel-overlay toont `ChallengeCompactOverlayHint` en hernoemt de drawer-knop naar `Tussenstand` bij een actieve Daily Challenge —
Reden: spelers op kleine schermen zien direct waar de ranglijst staat zonder dat de tafel-overlay volloopt.

### UI-S437-1
Status: actief
Bron: sessie 437
Besluit: `?table=<tableId>` zonder token opent direct `CasualTableModal` in `join`-modus; host gebruikt `tokens.N` direct —
Reden: naadloze uitnodigingsflow zonder extra `/join`.

### UI-S439-1
Status: actief
Bron: sessie 439
Besluit: `live-executor-hand` verwijderd en `test/sessie438LiveRobotsAndInfo.test.tsx` (test 7, B6) aangepast —
Reden: robothanden blijven verborgen zodra automatisch bieden werkt.

### UI-S442-1
Status: actief
Bron: sessie 442
Besluit: Verouderde asserties bewust bijgewerkt (B6) in `test/sessie420LiveBridgeTableUpgrade.test.tsx` (`X`/`XX` op spelerweergave i.p.v. `Dbl (K)`/`Rdbl (RK)` en niet op `spec`), `test/sessie438LiveRobotsAndInfo.test.tsx` en `test/sessie441PrivacyAuthAndDebug.test.tsx` (`seatToken` meegegeven op robot-routes) —
Reden: volgt direct uit het aangescherpte `spec`- en auth-contract en gelijktrekken met `BiddingBox`.

### UI-S443-1
Status: actief
Bron: sessie 443
Besluit: Alert-uitlegveld in de biedbox is optioneel (`maxLength={140}`) i.p.v. blokkerend —
Reden: spelers kunnen nu snel alerteren zonder verplicht typen, of optioneel tot 140 tekens uitleg meesturen.

### UI-S443-2
Status: actief
Bron: sessie 443
Besluit: Neutrale alert-vlag in biedverloop blijft `*` binnen een amber badge —
Reden: behoudt compatibiliteit met bestaande regressietests zonder visuele drukte (Sessie 420).

### UI-S444-1
Status: actief
Bron: sessie 444
Besluit: Timeout-meldingen gebruiken het bestaande `min-h-[44px]`-meldingsslot met `tabular-nums` —
Reden: waarborgt Zero Layout Shift conform `docs/ui-standaard.md`.

### UI-S445-1
Status: actief
Bron: sessie 445
Besluit: Chatpaneel is standaard ingeklapt met een ongelezen-teller (`tabular-nums`) en gebruikt een vaste `h-[180px]`-scrollcontainer wanneer open —
Reden: stoort de biedbox/kaarten niet en houdt de layout rustig (Zero Layout Shift).

### UI-S446-1
Status: actief
Bron: sessie 446
Besluit: In-app bevestigingsdialoog (`role="dialog"`) gebruikt i.p.v. `window.confirm` —
Reden: werkt betrouwbaar in iframe-omgevingen en sluit visueel aan op de bestaande claim-dialoog.

### UI-S449-1
Status: actief
Bron: sessie 449
Besluit: De knop **Overzicht** is beschikbaar voor zowel spelers als toeschouwers (`spec`) op casual tafels (`!isManagedByTournament`), maar verborgen op toernooitafels —
Reden: backend staat `GET /tables/:tableId/summary` met speler- én spec-token toe voor casual tafels.

### UI-S449-2
Status: actief
Bron: sessie 449
Besluit: De kolom **Clubzitting** wordt alleen gerenderd wanneer minstens één bord `pbnBoardResult` heeft en hergebruikt `formatPbnBoardResultText` zonder dubbel prefix —
Reden: houdt het overzicht compact en consistent met `BOARD_FINISHED`.

### UI-S450-1
Status: actief
Bron: sessie 450
Besluit: Footer-TD-knop (`footer-td-dashboard-btn`) volledig verwijderd uit `App.tsx` en TD-toegang verplaatst naar de `TD`-knop per online toernooi —
Reden: expliciete opdracht dat de huidige TD-knop in de footer helemaal vervalt.

### UI-S450-2
Status: actief
Bron: sessie 450
Besluit: Knop `Online toernooien` verplaatst van de `TournamentView`-subtabbalk naar het middelste vak (`start-hub-card-toernooi`) op de hoofdpagina; offline subtabbalk blijft verborgen bij `activeSubTab === 'online'` —
Reden: online toernooien horen direct op de hoofdpagina naast Toernooien en Daylong.

### UI-S450-3
Status: actief
Bron: sessie 450
Besluit: TD-beheer voor online toernooien ondergebracht in `TdOnlineTournamentPanel` en gekoppeld in `TdDashboard` —
Reden: houdt `TdDashboard.tsx` overzichtelijk en maakt het paneel zelfstandig testbaar.

### UI-S451-1
Status: actief
Bron: sessie 451
Besluit: `TdOnlineTournamentPanel` is strikt beperkt tot `isOnlineTournamentMode` —
Reden: behoudt de bestaande fysieke "in de zaal"-modus met QR-codes ongewijzigd.

### UI-S451-2
Status: actief
Bron: sessie 451
Besluit: Delen van spelerslinks gebeurt met kopieerbare URL's en standaard `<a href="https://wa.me/...">`-links zonder `window.open` of e-mailopslag —
Reden: blijft privacyvriendelijk en compatibel met sandbox-iframes.

### UI-S451-3
Status: actief
Bron: sessie 451
Besluit: Kalender- en 24-uurs tijdhulp op zowel aanmaak- als wijzigingsformulier uitgevoerd als `EuropeanDateTimePicker` —
Reden: geeft een visuele kalender in Europees `dd-mm-jjjj` / 24u-formaat zonder US AM/PM-weergave.

### UI-S452-1
Status: actief
Bron: sessie 452
Besluit: In `TdDashboard.tsx` zijn `td-worker-url-input`, `td-player-base-url-input` en `td-last-response-json` verplaatst naar één standaard dichtgeklapt `<details data-testid="td-debug-panel">` —
Reden: ruimt de technische rommel visueel op terwijl bestaande SSR-checks en inspectiemogelijkheden intact blijven.

### UI-S452-2
Status: actief
Bron: sessie 452
Besluit: Stappen 5 t/m 7 zijn bewust compact gehouden als statuspanelen (inclusief `Definitief afronden` in Stap 6) —
Reden: scope van Deel 1/3; live rondebeheer en uitgebreide uitslagen volgen in Deel 2/3 en 3/3.

### UI-S453-1
Status: actief
Bron: sessie 453
Besluit: Destructieve of risicovolle TD-acties (`Reset tafel` en `Volgende ronde starten` bij onvoltooide tafels) gebruiken inline bevestigingen in plaats van `window.confirm` —
Reden: consistent met sandbox-iframe restricties en zero layout clutter.

### UI-S454-1
Status: actief
Bron: sessie 454
Besluit: In `TdDashboard.tsx` wordt de oude zaalsectie bij `isOnlineFlowchartActive` niet langer via CSS `hidden` verborgen maar volledig uit de DOM weggelaten —
Reden: voorkomt dubbele samenvattingen, losse spellenbalken en achterliggende QR-markup in online toernooien terwijl bestaande unit tests zonder `initialMode` groen blijven.

### UI-S454-2
Status: actief
Bron: sessie 454
Besluit: QR-panelen (`td-invites-panel` en `td-invites-by-table-panel`) worden expliciet gegate op `explicitTournamentMode !== 'online'` —
Reden: garandeert dat QR-cards per tafel/windrichting nooit zichtbaar zijn bij online toernooien.

### UI-S455-1
Status: actief
Bron: sessie 455
Besluit: `TdOnlineTournamentPanel` toont bij elke HTTP `400`-response de foutcode plus eventuele `message`/`details` uit de backend-JSON —
Reden: maakt schema-validatiefouten zoals `INVALID_MOVEMENT` direct diagnosticeerbaar voor de TD.

### UI-S456-1
Status: actief
Bron: sessie 456
Besluit: Het lokale TD-adresboek draait uitsluitend in `localStorage` en gebruikt een custom window-event (`mybridge:td-addressbook-updated`) voor synchronisatie tussen `TdDashboard` en `TdOnlineTournamentPanel` —
Reden: houdt bestaande component-props compatibel en waarborgt dat er nul extra persoonsgegevens naar Cloudflare worden verstuurd.

### UI-S456-2
Status: actief
Bron: sessie 456
Besluit: `Wis lokaal adresboek` gebruikt een inline bevestiging in plaats van `window.confirm` —
Reden: consistent met sandbox-iframe beperkingen en zero layout clutter.

### UI-S457-1
Status: actief
Bron: sessie 457
Besluit: Bij normale overschrijding (`>= 10` records of `>= 50 KB`) verschijnt uitsluitend een zachte banner bovenin het TD-overzicht; de modal opent alleen bij `> 250 KB` of `> 25` paren zonder ooit gemaakte back-up —
Reden: voorkomt opdringerige popups terwijl grote lokale opslag toch tijdig beschermd wordt.

### UI-S460-1
Status: actief
Bron: sessie 460
Besluit: Wanneer `Eenmalig / invaller` is aangevinkt slaat de TD-aanmelding het paar en de losse namen niet op in het lokale `tdAddressBook` —
Reden: voorkomt vervuiling van het adresboek door eenmalige combiparen en invallers.

### UI-S461-1
Status: actief
Bron: sessie 461
Besluit: Bij een driemanschap kiest de TD met één klik exact 2 van de 3 spelers (`A & B`, `A & C` of `B & C`) voor de inschrijving, terwijl de 3e speler als reserve behouden blijft voor Stap 5 —
Reden: voorkomt samengevoegde `"B / C"`-namen op het schema en de uitslag.

### UI-S463-1
Status: actief
Bron: sessie 463
Besluit: Het ronde-overzicht is ondergebracht in een zelfstandige module `RoundScheduleOverview.tsx` die puur lokaal uit `movement` en `seatingDraft` rekent —
Reden: directe live feedback tijdens het aanpassen van de indeling in Stap 4 zonder extra API-verzoeken en met hergebruik in Stap 5.

### UI-S463-2
Status: actief
Bron: sessie 463
Besluit: Print-opmaak gebruikt Tailwind `print:`-klassen (`print:hidden`, `print:bg-white`, `print:border-slate-400`) zonder apart CSS-bestand —
Reden: houdt de styling conform projectconventies volledig in Tailwind CSS.

### UI-S465-1
Status: actief
Bron: sessie 465
Besluit: Spellenoverzicht in Stap 3 hergebruikt een lokale hand-formatter zonder import uit `TdDashboard.tsx` —
Reden: voorkomt circulaire imports tussen `TdDashboard` en `TdOnlineTournamentPanel`.

### UI-S465-2
Status: actief
Bron: sessie 465
Besluit: De preflight-check is bewust niet-blokkerend —
Reden: de TD ziet directe waarschuwingen vóór start/volgende ronde zonder het testen of noodingrepen te blokkeren.

### UI-S468-1
Status: actief
Bron: sessie 468
Besluit: `LiveBoardResultsOverview` staat zowel in Stap 5 als direct boven `POST /finalize` in Stap 6 —
Reden: TD ziet live én vóór afsluiten of alle verwachte borden compleet zijn.

### UI-S469-1
Status: actief
Bron: sessie 469
Besluit: Bestaande `data-testid="td-online-copy-link-${pairId}"` behouden —
Reden: achterwaartse compatibiliteit met `test/sessie451OnlineTournamentsFixes.test.tsx`.

### UI-S470-1
Status: actief
Bron: sessie 470
Besluit: In toernooi-modus is `live-exit-btn` verborgen en blijft uitsluitend `live-switch-player-btn` zichtbaar in de kop —
Reden: voorkomt dat toernooideelnemers per ongeluk naar de vrije-tafel-lobby gaan of robots/stoelen wijzigen, terwijl een foutieve partnerkeuze direct te herstellen blijft.

### UI-S471-1
Status: actief
Bron: sessie 471
Besluit: `Mail paar` gebruikt het lokale TD-adresboek en blijft uitgeschakeld als er geen geldig e-mailadres bekend is; `buildSafeMailtoUrl` stript CR/LF-tekens —
Reden: voorkomt lege e-mailacties en header-injectie in `mailto:`-links.

### UI-S474-1
Status: actief
Bron: sessie 474
Besluit: Popovers bij het `?`-icoontje worden `absolute` gepositioneerd en met `invisible opacity-0` geschakeld in plaats van conditioneel renderen —
Reden: voldoet strikt aan Zero Layout Shift uit `docs/ui-standaard.md` en houdt de drie kaarten op alle viewports visueel rustig zonder subtitels.

### UI-S474-2
Status: actief
Bron: sessie 474
Besluit: Bestaande test `test/sessie260StartschermEnFeedback.test.tsx` (regels voor `kaart2Knop` in NL/EN/FR) bewust bijgewerkt van `Naar Toernooien` / `Go to Tournaments` / `Voir les tournois` naar `Toernooien (tegen bots)` / `Tournaments (vs bots)` / `Tournois (contre bots)` (Protocol B6.3) —
Reden: expliciete tekstwijziging uit Sessie 474 om onderscheid met online toernooien te verduidelijken.

### UI-S477-1
Status: actief
Bron: sessie 477
Besluit: De knop `Opnieuw willekeurig indelen` wordt alleen getoond vóór aanvang van ronde 1 —
Reden: voorkomt onbedoeld herindelen van een lopend of afgerond toernooi.

### UI-S478-1
Status: actief
Bron: sessie 478
Besluit: Elke toernooikaart toont exact één passende speler-CTA of neutrale melding per status (`OPEN`, `CLOSED`, `RUNNING`, `FINISHED`) —
Reden: voorkomt dat spelers zich proberen in te schrijven op een gesloten, lopend of afgesloten toernooi.

### UI-S478-2
Status: actief
Bron: sessie 478
Besluit: TD-beheer blijft in een apart afgescheiden rechterblok met scheidingslijn —
Reden: voorkomt status- en rolverwarring tussen speler- en TD-acties.

### UI-S480-1
Status: actief
Bron: sessie 480
Besluit: De bevestigingsdialoog toont een extra waarschuwing bij status `RUNNING` —
Reden: verkleint het risico dat een actief toernooi tijdens een echte zitting per ongeluk wordt verwijderd.

### UI-S481-1
Status: actief
Bron: sessie 481
Besluit: Het **Arbiter-paneel** wordt uitsluitend getoond als een geldig `tdk_...`-token actief is (`isTournamentTdToken`) en `buildTdGoToTableUrl` zet nooit een `tdk_...`-token in de URL —
Reden: voorkomt dat spelers arbiteracties zien of geheimen via URL's lekken.

### UI-S481-2
Status: actief
Bron: sessie 481
Besluit: De **Ga naar tafel**-weergave in het TD-overzicht gebruikt `formatDisplayTableId` zodat tafels als `T1` worden getoond in plaats van `<tournamentId>-T1` —
Reden: consistent met Sessie 476c.

### UI-S484-1
Status: actief
Bron: sessie 484
Besluit: TD-chatberichten krijgen een distincte amberkleurige `TD`-badge en de chathistorie blijft na het afhandelen van de oproep read-only zichtbaar —
Reden: direct onderscheid tussen arbiter en spelers en behoud van context na afhandeling.

### UI-S485-1
Status: actief
Bron: sessie 485
Besluit: Arbiter- en TD-chatfoutmeldingen in `LiveBridgeTable` tonen het HTTP-statusnummer en de backend-foutcode achter de gelokaliseerde melding —
Reden: maakt integratie- en netwerkfouten direct diagnoseerbaar voor TD en ontwikkelaar zonder DevTools.

### UI-S486-1
Status: actief
Bron: sessie 486
Besluit: `LiveBridgeTable` hergebruikt `isFullscreenOndersteund` en de bestaande `speeltafel.volledigScherm*`-vertalingen uit `GameTable` —
Reden: geen duplicatie van browser-ondersteuningschecks of vertalingen tussen offline en online tafels.

### UI-S487-1
Status: actief
Bron: sessie 487
Besluit: Verwijderacties in het TD-adresboek gebruiken een inline 2-staps bevestiging (`Trash2` → `Bevestig` / annuleren) in plaats van browser-`confirm` —
Reden: sneller, rustiger en werkt consistent in web én desktop/Electron.

### UI-S488-1
Status: actief
Bron: sessie 488
Besluit: Het lokale TD-adresboek staat als eigen inklapbare kaart (`td-addressbook-panel`) direct boven `⚙ Geavanceerd / Debug` in `TdDashboard` —
Reden: het adresboek is een zelfstandige TD-werktool los van individuele toernooien en hoort niet verstopt te zitten in Debug.

### UI-S489-1
Status: actief
Bron: sessie 489
Besluit: De spelerskeuze in `TdAddressBookPairsSection` gebruikt een native `<datalist>` op de drie spelersvelden —
Reden: directe keuze uit bestaande spelers én vrij typen van nieuwe namen zonder extra modal of layout-shift.

### UI-S490-1
Status: actief
Bron: sessie 490
Besluit: Legacy-paren zonder `id` gebruiken `pairDedupKey` als fallback voor beheeracties (`Bewerken`, `Verwijderen`) —
Reden: ook oudere localStorage-/importbestanden moeten volledig beheerbaar blijven.

### UI-S494-1
Status: actief
Bron: sessie 494
Besluit: Herstarten van een lopend toernooi vereist altijd een niet-lege boodschap in `td-broadcast-panel` gevolgd door een 2e bevestigingsklik —
Reden: voorkomt per ongeluk herstarten en informeert alle verbonden spelers direct.

### UI-S497-1
Status: actief
Bron: sessie 497
Besluit: Paren onder het minimum aantal zittingen blijven zichtbaar onderaan de tabel met rang `—` en badge `buiten mededinging` —
Reden: transparant voor TD en spelers zonder het officiële eindklassement te verstoren.

### UI-S498-1
Status: actief
Bron: sessie 498
Besluit: Vervang `formatOnlineTournamentApiError(err, taal)` in `TdCompetitionsPanel.tsx` door `formatCompetitionApiError(err, translate)` met `getOnlineTournamentErrorKey` —
Reden: `baseLabel` moet een vertaalde foutmelding zijn in plaats van de ISO-taalcode `nl`/`en`/`fr`, consistent met `TdOnlineTournamentPanel.tsx`.

### UI-S498-2
Status: actief
Bron: sessie 498
Besluit: Hergebruik bestaande `onlineTournaments.errorTdAuthRequired` en `onlineTournaments.errorGeneric` sleutels (NL/EN/FR reeds compleet) —
Reden: geen dubbele vertaalsleutels nodig.

### UI-S501-1
Status: actief
Bron: sessie 501
Besluit: Toon het aantal goedgekeurde paren (`td-approved-count-badge`) in de bovenbalk van `TdOnlineTournamentPanel` en wachtende inschrijvingen op de toernooikaart in `OnlineTournamentsView` —
Reden: de TD ziet zowel tijdens plannen/inschrijven als in het overzicht in één oogopslag de actuele bezetting zonder te hoeven scrollen.

### UI-S502-1
Status: actief
Bron: sessie 502
Besluit: Tel robotparen apart van echte paren in `td-approved-count-badge` met een eigen `+1 robot`-badge en directe verwijderknop in Stap 4 —
Reden: de TD ziet zo meteen of er nog plek is voor een last-minute echt paar en kan de robots voor de start direct weghalen.

### UI-S504-1
Status: actief
Bron: sessie 504
Besluit: Koppel `canReshuffleSeating` uitsluitend aan `status !== 'RUNNING' && status !== 'FINISHED'` —
Reden: ook nadat een toernooi is teruggezet van `RUNNING` naar `CLOSED`/`OPEN` moet de TD de indeling opnieuw willekeurig kunnen schudden.

### UI-S507-1
Status: actief
Bron: sessie 507
Besluit: Toon de tafelchat in `LiveBridgeTable` altijd in `isTdArbiterMode` en start hem open bij een actieve `initialOpenTdCall` —
Reden: tijdens het afhandelen van een oproep moet de TD de chat direct en zonder extra klik zien.

### UI-S509-1
Status: actief
Bron: sessie 509
Besluit: Gebruik `el.scrollTop = el.scrollHeight` op de chatcontainer (`live-chat-messages`) in plaats van `scrollIntoView` —
Reden: houdt het nieuwste bericht direct zichtbaar zonder ongewenste verticale scroll/layout shift van de speeltafel.

### UI-S511-1
Status: actief
Bron: sessie 511
Besluit: Bewaar het laatst weggeklikte `tdAnnouncement.id` per toernooi in `localStorage` —
Reden: voorkomt dat oude TD-broadcastberichten bij elke refresh of tafelwissel opnieuw op het speelscherm verschijnen.

### UI-S524-1
Status: actief
Bron: sessie 524
Besluit: Verrijk `runtimeTables` client-side met paarlabels uit het loopschema, de indeling en de inschrijvingen wanneer de backend alleen status/currentBoard meestuurt —
Reden: geeft de TD in Stap 5 direct volledig tafeloverzicht zonder extra backend-wijziging.

### UI-S525-1
Status: actief
Bron: sessie 525
Besluit: Bouw het TD-handboek als interactieve `TdHandbookModal` met contextuele stap-hulp, klikbare checklist en printbare naslagwerk-tab (NL/EN/FR) —
Reden: geeft zowel beginnende als ervaren wedstrijdleiders direct hulp bij de knoppen zonder externe documentatie te hoeven opzoeken.

### UI-S526-1
Status: actief
Bron: sessie 526
Besluit: Zet de huidige release op `Alpha 2.0.0` en toon eerdere changelogs (`Alpha 1.2.0`) ingeklapt onderaan het Over-tabblad `Nieuw in 2.0.0` —
Reden: houdt het scherm overzichtelijk zonder eerdere release-historie kwijt te raken.

### UI-S526-2
Status: actief
Bron: sessie 526
Besluit: Voeg compacte, inklapbare `?`-helpblokjes toe in Online toernooien (speler), Competities en TD-adresboek —
Reden: geeft directe houvast zonder de interface druk te maken.
<!-- END GENERATED DECISIONS -->


