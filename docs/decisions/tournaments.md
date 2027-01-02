---
domein: tournaments
omschrijving: Besluiten over toernooimodus, trainingsfrequentiestaten en wedstrijdevaluatie
---

### TRN-001 · Educatieve Trainingsmodus voor Historische Toernooien
Status: actief
Bron: sessie 83
Besluit: Gebruikers kunnen via RRS frequentiestaten en toernooitoelichting interactief hun bied- en speelkeuzes spiegelen aan de historische toernooipraktijk.
Spec: docs/specs/18_HISTORISCHE_TOERNOOIEN_EN_FREQUENTIESTAAT.md

### TRN-002 · Live Rolling Percentage en Resultaat-export
Status: actief
Bron: sessie 84
Besluit: Spelers krijgen direct na elk bord inzicht in hun geaccumuleerde gemiddelde en toernooipositie. Resultaten kunnen lokaal worden bewaard als PBN of JSON.
Spec: docs/specs/19_INTERACTIEF_MEESPELEN_ROLLING_PERCENTAGE.md

### TRN-003 · Spoiler-Vrije Toernooimodus
Status: actief
Bron: sessie 85
Besluit: Frequentiestaten, handverdelingen, toernooicontracten en commentaren worden nooit vooraf getoond voordat een bord is gespeeld of gescoord. Borden openen standaard aan de Speeltafel om DDS-spoilers uit te sluiten.
Spec: docs/specs/20_SPOILER_VRIJE_TOERNOOIMODUS.md

### TRN-004 · Standaard Omvang Toernooibestanden
Status: actief
Bron: sessie 85
Besluit: Grote toernooibestanden worden standaard geopend op 24 spellen, met vrije configureerbaarheid tot 40 borden.
Spec: docs/specs/20_SPOILER_VRIJE_TOERNOOIMODUS.md

### TRN-005 · Score-overdracht en State-geheugen in Toernooitraining
Status: actief
Bron: sessie 86
Besluit: Afgesloten spellen aan de Speeltafel vloeien direct door naar de toernooistand. De App-component fungeert als single source of truth voor de actieve stand en bord-index.

### TRN-006 · Universele Evaluatie en Afronding Toernooimodus
Status: actief
Bron: sessie 87
Besluit: Elk toernooibord levert een objectieve trainings-evaluatie via officiële RRS matchpunten óf DDS par-benchmark bij pure PBN-bestanden. De toernooimodus-pijler is hiermee compleet afgesloten.

### TRN-007 · Directe Toernooimodus voor Geïmporteerde Multi-board Bestanden
Status: actief
Bron: sessie 87
Besluit: Geïmporteerde bridge-bestanden met meerdere borden (PBN/RRS) zijn direct speelbaar in Toernooimodus met configureerbaar aantal borden en DDS-par evaluatie, waarbij de speler de keuze behoudt om als enkel bord te spelen.

Gegenereerd uit docs/sessions/ (vanaf sessie 96). Niet handmatig bewerken: npm run docs.
<!-- BEGIN GENERATED DECISIONS -->
### TRN-S177-1
Status: actief
Bron: sessie 177
Besluit: Gesloten Kamer geldt als vaste referentie voor de IMP-berekening conform Law 78B en Law 78D.
Reden: de speler zit in de Open Kamer; door zijn NZ-score te vergelijken met de Gesloten Kamer ontstaat een realistische viertallenwedstrijd met de originele Open Kamer als extra referentie.

### TRN-S177-2
Status: actief
Bron: sessie 177
Besluit: Toernooiborden starten aan de Speeltafel altijd met een blanco veilingfase.
Reden: de speler moet het toernooispel volledig zelf kunnen bieden en spelen vanuit Zuid, zonder dat de historische PBN-veiling het spel vooraf invult.

### TRN-S178-1
Status: actief
Bron: sessie 178
Besluit: Wanneer een `.rrs`-bestand Open- en Gesloten kamerdata of expliciete IMP-tags bevat, wordt het automatisch als viertallentoernooi gemarkeerd (`scoringType: 'imp'`).
Reden: hierdoor activeert direct het viertallen team-scorebord en de kamervergelijkingstabel zonder handmatige configuratie door de gebruiker.

### TRN-S179-1
Status: actief
Bron: sessie 179
Besluit: De validator controleert elk spel op exact 13 kaarten per windrichting (totaal 52 kaarten) en signaleert afwijkingen als waarschuwingen.
Reden: toernooibestanden kunnen onvolledige of corrupte spellen bevatten; heldere CLI-waarschuwingen maken dit direct inzichtelijk vóórdat een bestand in de UI wordt geladen.

### TRN-S181-1
Status: actief
Bron: sessie 181
Besluit: In het `.rrs`-overzicht wordt `ParScNS` (met `ParResult`) gebruikt voor `maxResult`, zodat ook bij afwijkende `DateScorNS`-waarden (zoals een 390 vs. 450 par-score op een spel) het echte maximale resultaat zichtbaar wordt naast de zaalvergelijking.
Reden: historische RRS-bestanden scheiden vaak gemiddeld behaald resultaat (`DateScorNS`) van het par-contract (`ParScNS` / `ParResult`).

### TRN-S186-1
Status: actief
Bron: sessie 186
Besluit: De rekenkundig-gemiddelde Butler-datumscore met standaard trimming bij `>= 6` tafels ondergebracht in `src/engine/butlerScoring.ts`, terwijl de bestaande `berekenButlerPerBord` in `src/engine/team-scoring.ts` ongewijzigd is gelaten en hergeëxporteerd wordt.
Reden: voorkomt regressie in de 48 bestaande tests van `test/team-scoring.test.ts` terwijl zowel individuele toernooitraining als multi-paar Butler-klassementen volledig worden ondersteund.

### TRN-S186-2
Status: actief
Bron: sessie 186
Besluit: Conform Grondregel B6 en B7 drie fouten in de initiële testopzet van `test/butlerScoring.test.ts` gecorrigeerd: `stelActieveTaalIn` gebruikt in plaats van niet-bestaande export `setTaal`, in test 1 de ongetrimde som `620 + 4*420 - 100 = 2200` (`2200 / 6 -> 370`) gecorrigeerd ten opzichte van rekenfout `1780`, en in test 3 de RRS-frequentieregel gecorrigeerd naar geldige `fr1=4^420^0^50.0^50.0` syntax.
Reden: de initiële test bevatte een niet-bestaande importnaam, een optelfout in het testcommentaar en een ongeldige `fr0`-kopregel met komma's in plaats van `^`-scheidingstekens.

### TRN-S211-1
Status: actief
Bron: sessie 211
Besluit: Sectie 2 van `test/rrsTournamentDetails.test.ts` is conform B6 bijgewerkt naar de Sessie 211-spec (geen 24-rijige tabel vóór het spelen, maar 4-koloms biedtabel in RRS-infoblok na spelen).
Reden: Sessie 211 vervangt de oude 24-rijige tabel.

### TRN-S212-1
Status: actief
Bron: sessie 212
Besluit: In de donkere toernooiheader wordt uitsluitend `tournament.title` getoond en niet langer `tournament.event` in de subregel.
Reden: voorkomt dubbele weergave bij gelijke event- en titelnamen.

### TRN-S213-1
Status: actief
Bron: sessie 213
Besluit: Het vaste NBB '93 12-paren Multiplex-schema (`genereerMultiplexNbb93Schema(12)`) blijft de enige bron voor alle zittingslengtes; kortere sessies (`8, 12, 16, 20`) nemen het voorvoegsel `1..N` zonder alternatief loopschema.
Reden: borgt consistente afwisseling tussen NZ en OW per 4-spellenblok.

### TRN-S213-2
Status: actief
Bron: sessie 213
Besluit: Wanneer geen `spelerPaarNummer` is gezet, valt `haalSpelerPositieVoorBord` terug op `NS` (`Zuid`).
Reden: behoudt deterministisch gedrag voor bestaande unit- en integratietests die zonder expliciet paarnummer draaien.

### TRN-S216-1
Status: actief
Bron: sessie 216
Besluit: Elke zitting in de Clubcompetitie gebruikt het gecertificeerde NBB '93 12-paren Multiplex-schema waarbij alle 6 tafels per lijn bij aanvang van de zitting deterministisch worden vastgelegd.
Reden: voorkomt verspringende tussenstanden bij herladen en maakt elk gespeeld bord direct naspeelbaar op de Analysetafel.

### TRN-S217-1
Status: actief
Bron: sessie 217
Besluit: De 6 ontmoetingen die binnen een lijn hetzelfde bord spelen worden in de frequentiestaat op rondevolgorde genummerd als `T1` t/m `T6`.
Reden: in een Multiplex-schema ligt elke spelset fysiek op één tafelnummer over 6 ronden, waardoor zonder hernummering alle 6 rijen `T1` toonden.

### TRN-S245-1
Status: actief
Bron: sessie 245
Besluit: In `test/teamsImpTournament.test.ts` (regels 60 en 70) het verwachte aantal spellen voor `voorbeeld-viertallen-imp.pbn` bewust bijgewerkt van `4` naar `6` (conform Grondregel B6, zonder verzwakking).
Reden: door het toevoegen van Zar-voorbeeldborden 5 en 6 in Sessie 245 bevat het toernooibestand nu exact 6 spellen.

### TRN-S250-1
Status: actief
Bron: sessie 250
Besluit: Totaalstand middelt per-spel `playerPct`-waarden met ongewijzigde NZ-opslag (WBF Law 78A/78B).
Reden: voorkomt foutieve `100 - gemiddelde(pctNZ)` bij wisselende windrichtingen per ronde.

### TRN-S273-1
Status: actief
Bron: sessie 273
Besluit: `Clubavond Naspelen` gebruikt een pure engine (`clubavondReplay.ts`) die `[ScoreTable]` en `[Section]` zonder mutatie omzet in paar-/lijnkeuzes met automatische `NZ (Zuid)` / `OW (West)` oriëntatie.
Reden: voldoet aan B10 en ondersteunt zowel NBB/club-PBN's als losse bestanden.

### TRN-S274-1
Status: actief
Bron: sessie 274
Besluit: De PBN-frequentietabel (`bouwClubavondFrequentiestaat`) filtert `[ScoreTable]`-rijen eerst op de gekozen lijn (`Section`/`Lijn`) voordat matchpoint-percentages en rangnummer worden berekend.
Reden: bij meerlijns clubavonden hoort een paar met de eigen lijn vergeleken te worden.

### TRN-S275-1
Status: actief
Bron: sessie 275
Besluit: `berekenPlaatsingInFrequentiestaat` gebruikt exacte Law 78A Matchpoints (`slechterAantal / totaalParen`) voor tussenliggende scores in plaats van lineaire interpolatie.
Reden: matchpoints hangen af van het aantal verslagen paren, niet van de numerieke score-afstand.

### TRN-S276-1
Status: actief
Bron: sessie 276
Besluit: De wedstrijdstaat van Historische Toernooien en Clubzitting Naspelen wordt gemodelleerd als twee volledig onafhankelijke velden in een pure `ToernooiModusSessies`-structuur.
Reden: een gebruiker kan tegelijk een historisch toernooi en een clubzitting open hebben en ertussen schakelen zonder elkaars stand, bestand of spelregels te overschrijven.

### TRN-S301-1
Status: actief
Bron: sessie 301
Besluit: De loader gebruikt vaste relatieve URL's (`./data/tournaments/manifest.json` en `./data/tournaments/<file>`) zonder `electron/main.cjs` of `vite.config.ts` te wijzigen.
Reden: werkt zowel op GitHub Pages-subpaden als in Desktop/Electron (`loadFile`).

### TRN-S327-1
Status: actief
Bron: sessie 327
Besluit: Bronherkenning combineert het expliciete `source`-veld uit `manifest.json` met bestaande PBN/RRS-metadata (`[Site]`, `PHP_frdon`, `Event`) —
Reden: werkt zowel voor gebundelde als lokaal geïmporteerde Bridge Plus-bestanden zonder andere bronnen verkeerd te labelen.

### TRN-S355-1
Status: actief
Bron: sessie 355
Besluit: SampleTournamentFormat uitgebreid met `'lin'` —
Reden: de toernooienmap bevat nu naast PBN en RRS ook BBO Vugraph LIN-wedstrijden die via `analyseerEnParseImportBestand` direct speelbaar zijn.

### TRN-S355-2
Status: actief
Bron: sessie 355
Besluit: Manifest-1.json gemerged in manifest.json en verwijderd —
Reden: er is één canoniek toernooimanifest in `public/data/tournaments/manifest.json`.

### TRN-S374-1
Status: actief
Bron: sessie 374
Besluit: Systeemkaartnamen in `ClubCompetitieView` verplaatst naar directe Classic Light tooltips op paarnamen (met `underline decoration-dotted`, `Info`-icoon en `role="tooltip"` op bordbalk, frequentiestaat en standen) en `Naspelen in Analysetafel`-knop in Classic Light gestyled —
Reden: smallere tabellen zonder layout-shift bij direct zichtbare NL/EN/FR-systeemkaartinfo.

### TRN-S425-1
Status: actief
Bron: sessie 425
Besluit: `maakPaarSleutel` en `maakPaarLabel` geplaatst in `src/utils/importers/loopschemaImporter.ts` —
Reden: directe herbruikbaarheid naast `LoopschemaType` en `genereerPaarLoopbriefje` zonder extra bestandsfragmentatie.

### TRN-S425-2
Status: actief
Bron: sessie 425
Besluit: `isDoorgeefTafel` behouden als `@deprecated` optioneel typeveld en bij invoer/conversie genormaliseerd naar `isDoorgeeftafel` —
Reden: volledige achterwaartse compatibiliteit met bestaande imports en tests.

### TRN-S431-1
Status: actief
Bron: sessie 431
Besluit: Weergave van `ownerTdId`, `verificationHash` en audit-info uit `/tournaments` en `/boards` —
Reden: geeft de wedstrijdleider direct inzicht in eigenaarschap en spelintegriteit.

### TRN-S435-1
Status: actief
Bron: sessie 435
Besluit: `sorteerLoopschemaPerSpelgroepVoorOnline` wordt uitsluitend in `online`-modus toegepast en blokkeert nooit met een ongeldige ronde bij paarconflicten —
Reden: fysieke toernooien vereisen tafelrotatie en een speler kan online niet aan twee tafels tegelijk zitten.

### TRN-S437-1
Status: actief
Bron: sessie 437
Besluit: Eén gedeelde `resolveWorkerUrl` met directe Vite env-toegang en vaste prioriteit (`override → VITE_TABLES_WORKER_URL → tdWorkerUrl`) —
Reden: voorkomt drift tussen modules en build-time stripping.

### TRN-S437-2
Status: actief
Bron: sessie 437
Besluit: Actieve stoeltokens worden lokaal per `tableId` bewaard (`24u` TTL) en automatisch gewist bij `404`/`INVALID_TOKEN`/`4004` —
Reden: betrouwbare terugkeer naar eigen stoel en F5-herstel.

### TRN-S438-1
Status: actief
Bron: sessie 438
Besluit: `GET /tables/:tableId/info` normaliseert zowel `SeatInfo[]` als stoel-map —
Reden: robuuste sync met backend-responses tijdens overgang en refresh.

### TRN-S438-2
Status: actief
Bron: sessie 438
Besluit: `seat_changed` met `isRobot: false` zonder `name` wist de oude stoelnaam —
Reden: verwijderde bots of vertrokken spelers maken de stoel weer echt vrij.

### TRN-S438-3
Status: actief
Bron: sessie 438
Besluit: Bot-knoppen worden alleen getoond bij casual self-service 4p-tafels (zonder `tournamentId`) —
Reden: toernooitafels blijven exclusief onder TD-beheer.

### TRN-S438-4
Status: actief
Bron: sessie 438
Besluit: `executorHands` wordt uitsluitend getoond voor toegewezen robotstoelen bij `phase !== "WAITING_FOR_PLAYERS"` met vaste hoogte (`min-h-[108px]`) —
Reden: nul layout shift en veilige bediening namens bots.

### TRN-S438-5
Status: actief
Bron: sessie 438
Besluit: `applyLiveTableInfo` overschrijft geen nieuwere WebSocket-state (`currentSeq !== null`) of hogere `robotMeta.epoch` —
Reden: vertraagde HTTP-`/info` kon `phase`, `seats` of `robotMeta.executors` terugdraaien waardoor de biedbox voor robot-executors inactief bleef.

### TRN-S439-1
Status: actief
Bron: sessie 439
Besluit: Bots hergebruiken de bestaande bied-/speel-engine met `slaDdsTraceVerrijkingOver: true` —
Reden: zelfde kwaliteit zonder dubbel onderhoud of DDS-pieken.

### TRN-S439-2
Status: actief
Bron: sessie 439
Besluit: `buildRobotActionKey` gebruikt `${boardNo}:${phase}:${turn}:${auction.length}:${tricksPlayed}:${trick.length}` (en test 1 in `sessie439NetworkRobotExecutor.test.ts` is conform B6 bijgewerkt) —
Reden: zonder `tricksPlayed` botste slag 2 met slag 3 bij gelijke `trick.length`.

### TRN-S439-3
Status: actief
Bron: sessie 439
Besluit: `dummySeat = getPartnerSeat(declarer)` als fallback en `actingSeat: dummySeat` via `getPlayActingSeat` —
Reden: voorkomt niet-klikbare dummy en `NOT_YOUR_TURN ("Niet aan de beurt (N)")`.

### TRN-S439-4
Status: actief
Bron: sessie 439
Besluit: `executorHands` behouden bij partiële `snapshot` op hetzelfde bord en `lastRobotActionKeyRef` pas vlak vóór `sendPlay` zetten met `console.warn` in `.catch` —
Reden: voorkomt stilvallende bot-executor.

### TRN-S440-1
Status: actief
Bron: sessie 440
Besluit: Eén centrale Worker-URL-resolver in `src/config/network.ts` met vaste default `https://tables.my-bridge.workers.dev` —
Reden: lokaal ontwikkelen (`.env.local`), GitHub Pages (zonder `.env.local`) en forks werken zonder extra configuratie of dubbele env-reads.

### TRN-S440-2
Status: actief
Bron: sessie 440
Besluit: Verouderde asserties bewust bijgewerkt (B6) in `test/sessie437CasualTables.test.tsx` (tests 8 en 10: `mybridge_tables_worker_url` + `DEFAULT_TABLES_WORKER_URL` + env-read in `src/config/network.ts`) en `test/sessie426TdSetup.test.tsx` (test 19: fallback op `wss://tables.my-bridge.workers.dev` i.p.v. lege URL) —
Reden: volgt direct uit het nieuwe centrale contract.

### TRN-S440-3
Status: actief
Bron: sessie 440
Besluit: Input-placeholders met `example.workers.dev` in `TdDashboard.tsx` en taalbestanden bewust ongewijzigd gelaten —
Reden: alleen weergavevoorbeelden, geen runtime-URL's.

### TRN-S441-1
Status: actief
Bron: sessie 441
Besluit: Build-time flag `isNetworkDebugEnabled()` zonder runtime-bypass in productie —
Reden: voorkomt dat spelers via `?debug=1` of `localStorage` WS-traces, `tableId`-dumps of verbindingsinfo openen in productiebuilds.

### TRN-S441-2
Status: actief
Bron: sessie 441
Besluit: `redactProtocolPayload` verwijdert `executorHands`, `hands`, `declarerHand` en `alertText` volledig i.p.v. maskeren —
Reden: vertrouwelijke spelinhoud hoort niet in debugtraces.

### TRN-S441-3
Status: actief
Bron: sessie 441
Besluit: `X-Seat-Token` voorbereid als optionele header op casual robot-routes —
Reden: compatibel met huidige backend én klaar voor strengere auth-eis later.

### TRN-S441-4
Status: actief
Bron: sessie 441
Besluit: `formatLiveTableDocumentTitle` bewust ongewijzigd gelaten —
Reden: gebruikersgerichte tabtitel, geen debugdump.

### TRN-S442-1
Status: actief
Bron: sessie 442
Besluit: Open/Privé-toggle pas zichtbaar zodra `typeof tableState.isOpen === 'boolean'` —
Reden: voorkomt verkeerde beginstand vóór backendbevestiging uit `/info`.

### TRN-S442-2
Status: actief
Bron: sessie 442
Besluit: `X-Seat-Token` verplicht op `POST|DELETE /tables/:tableId/seats/:seat/robot` en op `PATCH /visibility`; `spec`-join slaat geen speler-token op —
Reden: sluit 1-op-1 aan op backend-auth zonder lekkage tussen speler- en kijkersessies.

### TRN-S443-1
Status: actief
Bron: sessie 443
Besluit: `canViewAlertText` voor `spec` gewijzigd van `true` naar `false` —
Reden: sluit exact aan op backend-privacy (`alertText`/`explanation` alleen voor bieder en tegenstanders; partner en `spec` zien uitsluitend `alert: true`).

### TRN-S444-1
Status: actief
Bron: sessie 444
Besluit: `bid_made`-verrijking met `bidIndex` en `alertText`/`explanation` passeert de `seq <= lastSeq`-guard zonder nieuw bod toe te voegen —
Reden: het gerichte tweede `bid_made`-event kan dezelfde `seq` delen als de brede broadcast.

### TRN-S444-2
Status: actief
Bron: sessie 444
Besluit: Bij `CLOSE_CODE_LEFT` (`4002`) wordt geen reconnect gestart en wordt het lokale token alleen gewist voor spelers (`role !== 'spec'`) —
Reden: voorkomt dat een vertrekkende toeschouwer per ongeluk een spelerstoken in hetzelfde browserprofiel verwijdert.

### TRN-S445-1
Status: actief
Bron: sessie 445
Besluit: Chatberichten worden in memory als ringbuffer van max. 50 unieke `id`-entries bijgehouden en nooit in `localStorage` bewaard —
Reden: sluit exact aan op backend-ringbuffer en Sessie 441-privacy.

### TRN-S446-1
Status: actief
Bron: sessie 446
Besluit: `canReleaseDisconnectedSeat` vereist `status === 'open'` én dat de eigen stoel niet als `connected === false` in `seats` staat —
Reden: voorkomt vrijgeven door een losgekoppelde speler.

### TRN-S446-2
Status: actief
Bron: sessie 446
Besluit: `buildRobotExecutorKey` koppelt `robotMeta.epoch` los van `buildRobotActionKey` —
Reden: voorkomt blokkade na `/release` terwijl de Sessie 439-test op `actionKey` intact blijft.

### TRN-S447-1
Status: actief
Bron: sessie 447
Besluit: Bot-driver en auto-singleton worden uitsluitend tijdens het afspel uitgeschakeld voor `declarer` en `dummySeat` wanneer `seats[declarer].isRobot === true && role === dummySeat` —
Reden: tijdens bieden blijft de bot zelfstandig bieden en verdediger-bots blijven normaal doorspelen.

### TRN-S447-2
Status: actief
Bron: sessie 447
Besluit: `src/network/protocol.ts` met `DUPLICATE_REQUEST` ongewijzigd gelaten —
Reden: valt buiten scope van deze bugfix.

### TRN-S448-1
Status: actief
Bron: sessie 448
Besluit: OW-borden worden 90° CCW naar NZ gedraaid via `roteerSpelerTegenKlok` —
Reden: behoudt tafelvolgorde zodat het gekozen paar NZ speelt.

### TRN-S448-2
Status: actief
Bron: sessie 448
Besluit: PBN-bediening is alleen zichtbaar voor spelers op casual tafels —
Reden: backend weigert toeschouwers en toernooitafels.

### TRN-S448-3
Status: actief
Bron: sessie 448
Besluit: Kaartcodes voor `POST /tables/:tableId/pbn` lopen via `formatCardCodeToBackend`; oude ASCII-asserties in `test/sessie448CasualPbnReplay.test.tsx` zijn aangepast (B6) —
Reden: backend weigert `"SJ"` met `INVALID_PBN`.

### TRN-S448-4
Status: actief
Bron: sessie 448
Besluit: `originalScore` gebruikt `eigenScore` (of `scoreNs` gespiegeld bij OW) —
Reden: sluit aan op de naar NZ geroteerde tafelweergave.

### TRN-S450-1
Status: actief
Bron: sessie 450
Besluit: `tdToken` en `participantToken` worden alleen lokaal per `tournamentId` in `localStorage` opgeslagen zonder gebruikersdatabase of console-logging —
Reden: sluit aan bij het stateless hash-model van MyBridge-tables.

### TRN-S450-2
Status: actief
Bron: sessie 450
Besluit: `+ Nieuw toernooi` en `POST /tournaments` zijn beveiligd met de bestaande TD-inlog (`POST /td/login`, `Authorization: Bearer <tdToken>`) uitsluitend in React-geheugen; lijst, inschrijven en herstelcodes blijven open voor iedereen —
Reden: alleen geautoriseerde TD's mogen nieuwe toernooien aanmaken.

### TRN-S451-1
Status: actief
Bron: sessie 451
Besluit: Lege `player2Name` wordt weggelaten bij `PATCH /tournaments/:id/registrations/:pairId` en bij partner-bewerking door de TD wordt `player1Name` altijd meegestuurd —
Reden: sluit exact aan op het backend-contract en voorkomt `INVALID_PLAYER_NAME`.

### TRN-S451-2
Status: actief
Bron: sessie 451
Besluit: Statusknoppen en **Definitief afronden** bij online toernooien sturen direct `PATCH /tournaments/:id` (`{ status }`) met `X-TD-Token` en triggeren een refresh in zowel het TD-paneel als `OnlineTournamentsView` —
Reden: voorkomt dat een online toernooi lokaal of op `OPEN` blijft hangen.

### TRN-S452-1
Status: actief
Bron: sessie 452
Besluit: `fetchOnlineTournamentDetail` retourneert bij `role === 'public'` altijd `registrations: []` —
Reden: voorkomt dat bezoekers zonder token deelnemerslijsten kunnen inzien.

### TRN-S452-2
Status: actief
Bron: sessie 452
Besluit: `buildOnlineSeatingSlots` voegt bij oneven aantallen paren expliciet een `BYE`-slot (`pairId: null`) toe —
Reden: sluit aan op het backend-contract van `PUT /tournaments/:id/seating`.

### TRN-S453-1
Status: actief
Bron: sessie 453
Besluit: In Online-modus toont Stap 5 bewust geen QR-codes per ronde —
Reden: spelers gebruiken hun vaste deelnemerslink / `Ga naar mijn tafel`.

### TRN-S453-2
Status: actief
Bron: sessie 453
Besluit: Individuele resultaten in Stap 7 bieden zowel een kopieerbare deellink (`pairResult=...`) als een directe `.pbn`-download vanuit `GET /tournaments/:id/results/:pairId` —
Reden: e-mailvrij delen via bijv. Signal en archivering per paar.

### TRN-S455-1
Status: actief
Bron: sessie 455
Besluit: `saveOnlineTournamentMovement` hergebruikt `genereerHowellSchema`, `genereerMitchellSchema` en `genereerMultiplexNbb93Schema` uit `src/engine/` en valt voor niet-standaard paaraantallen terug op deterministische round-robin —
Reden: garandeert altijd geldige `assignments` (`assignments.length > 0`) voor elk gekozen schema zonder dubbele engine-logica.

### TRN-S455-2
Status: actief
Bron: sessie 455
Besluit: Bij Mitchell-schema's worden OW-paren doorgenummerd naar `tables + ewPaar` —
Reden: elk paar in het toernooi krijgt een uniek `pairId` en oneven stilzitparen (`> totalPairs`) worden exact `'BYE'`.

### TRN-S456-1
Status: actief
Bron: sessie 456
Besluit: `registerPairByTd` bewaart het ontvangen `participantToken` niet in `localStorage` —
Reden: voorkomt dat de browser van de TD het eigen deelnemerstoken of een verkeerde speleridentiteit overschrijft.

### TRN-S458-1
Status: actief
Bron: sessie 458
Besluit: `INVALID_BOARDS` krijgt een eigen i18n-sleutel (`errorInvalidBoards`) in NL, EN en FR en HTTP 400-meldingen blijven de exacte backend `code`, `message` en `details` tonen via `formatOnlineTournamentApiError` —
Reden: directe foutdiagnose in Stap 3 bij servervalidatiefouten.

### TRN-S459-1
Status: actief
Bron: sessie 459
Besluit: `PUT /tournaments/:id/boards` stuurt uitsluitend `{ source, count, pbnText?, ddResults? }` in plaats van `{ boards, pbn }` —
Reden: directe afstemming op het definitieve `StoredBoards`-contract van `TournamentDO` waarmee `INVALID_BOARDS` definitief wordt opgelost.

### TRN-S460-1
Status: actief
Bron: sessie 460
Besluit: Een driemanschap wordt zonder aanpassing van het backend-contract opgeslagen als `player2Name = "<Speler 2> / <Speler 3>"`, terwijl het lokale adresboek `player3Name` apart bewaart —
Reden: alle drie de spelers blijven zichtbaar op het schema en in de uitslag én een vast driemanschap is in één klik opnieuw te selecteren.

### TRN-S462-1
Status: actief
Bron: sessie 462
Besluit: `PUT /tournaments/:id/seating` gebruikt exact `{ pairSeating: [{ pairNumber, pairId }] }` met `BYE` als string voor stilzit en weigert lege arrays client-side —
Reden: directe afstemming op het `tournamentDo.ts`-contract waarmee `INVALID_SEATING` wordt opgelost.

### TRN-S464-1
Status: actief
Bron: sessie 464
Besluit: `sorteerLoopschemaPerSpelgroepVoorOnline` wordt direct hergebruikt —
Reden: voorkomt dubbele conflict-detectie en blijft gelijk aan `TdDashboard.tsx`.

### TRN-S464-2
Status: actief
Bron: sessie 464
Besluit: `parseCustomMovementJson` blijft puur en hergroepering voor `CUSTOM_JSON` draait in `TdOnlineTournamentPanel.tsx` —
Reden: behoudt compatibiliteit met `test/sessie455MovementContract.test.tsx`.

### TRN-S464-3
Status: actief
Bron: sessie 464
Besluit: Hergroepering vervalt als het aantal ronden zou wijzigen —
Reden: het gekozen aantal ronden mag nooit stilzwijgend veranderen.

### TRN-S464-4
Status: actief
Bron: sessie 464
Besluit: Stap 2 hergebruikt de bestaande NL/EN/FR-sleutels in `tdDashboard` —
Reden: volledige meertalige pariteit zonder duplicatie.

### TRN-S464-5
Status: actief
Bron: sessie 464
Besluit: Fixture van test 3 in `test/sessie464OnlineMovementRegrouping.test.tsx` is gecorrigeerd (paar 1 resp. 2 kwamen per ongeluk tweemaal in dezelfde spelgroep voor) —
Reden: implementatie detecteerde de echte botsing terecht.

### TRN-S465-1
Status: actief
Bron: sessie 465
Besluit: Oude fysieke flow is verborgen via `DEPRECATED_PHYSICAL_FLOW_ENABLED = false` in plaats van direct verwijderd —
Reden: houdt helpers/exports beschikbaar voor bestaande tests en maakt gerichte opschoning veilig.

### TRN-S465-2
Status: actief
Bron: sessie 465
Besluit: `onlineTournamentClient.ts` meldt responsmetadata via een globale listener én `opts.onLastResponse` —
Reden: elke API-call (inclusief foutcodes en netwerkfouten) verschijnt automatisch gemaskeerd in `td-last-response-json`.

### TRN-S466-1
Status: actief
Bron: sessie 466
Besluit: De 9 fysieke TD-testbestanden en de fysieke UI-asserties in `sessie435`, `sessie451`, `sessie454`, `loopschema-importer` en `sessie273` zijn bewust verwijderd/gesnoeid (B6) —
Reden: de fysieke zaalmodus en `TdLoopschemaPanel` zijn na verificatie van de online 7-stappen flow definitief uitgefaseerd.

### TRN-S466-2
Status: actief
Bron: sessie 466
Besluit: `saveMovementAndRefresh` blijft in `TdDashboard.tsx` behouden met directe `{ movement: effectiveMovement }`-payload —
Reden: houdt `sessie435` test 4 groen (online groepering vs. physical ongemoeid) zonder `normaliseerMovementVoorApi`.

### TRN-S466-3
Status: actief
Bron: sessie 466
Besluit: Optionele legacy-velden op `TdDashboardProps` blijven in de interface staan —
Reden: voorkomt brekende prop-fouten in bestaande online tests terwijl de componentbody alleen nog gebruikte props destructureert.

### TRN-S467-1
Status: actief
Bron: sessie 467
Besluit: `postBoardResult` stuurt altijd `Idempotency-Key` mee als header (standaard `${tableId}:${round}:${boardNo}`, of een expliciete `payload.idempotencyKey`) —
Reden: garandeert `deduplicated: true` bij dubbelklikken en netwerk-retries.

### TRN-S467-2
Status: actief
Bron: sessie 467
Besluit: Het simulatiescript berekent een realistische duplicate bridge-`scoreNS` en bijhorende `standings` (MP-% of totaalscore) uit de ingestuurde borden —
Reden: voorkomt ongeldige of lege eindstanden bij `POST /finalize`.

### TRN-S468-1
Status: actief
Bron: sessie 468
Besluit: `postBoardResult` in `LiveBridgeTable` gebruikt uitsluitend `X-Participant-Token` of `X-TD-Token` en faalt niet-blokkerend met retry —
Reden: houdt de speeltafel speelbaar bij netwerkstoringen en waarborgt idempotency via `${tableId}:${round}:${boardNo}`.

### TRN-S469-1
Status: actief
Bron: sessie 469
Besluit: Bulk inschrijven en unieke paar-links staan in Stap 1 (Plannen & Inschrijven) —
Reden: Stap 1 is de inschrijffase in `TdOnlineTournamentPanel.tsx`, Stap 2 is het schema.

### TRN-S469-2
Status: actief
Bron: sessie 469
Besluit: Per-paar `participantToken`s opgeslagen in `mybridge_td_pair_tokens` —
Reden: unieke paar-links blijven na verversen behouden en gaan mee in de `mybridge_*` `.json`-back-up.

### TRN-S469-3
Status: actief
Bron: sessie 469
Besluit: Spelerkeuze opgeslagen in `mybridge_participant_player_slot` onder `${tournamentId}:${participantToken}` (`player1` = N/O, `player2` = Z/W) —
Reden: één paar-link volstaat voor beide partners met automatische stoel per ronde en directe wisselknop.

### TRN-S470-1
Status: actief
Bron: sessie 470
Besluit: Directe toernooi-stoelclaim en toernooibeheerde joins sturen `X-Participant-Token` als HTTP-header op `POST /tables/:tableId/join` (met `localStorage`/URL-fallback en fail-fast `MISSING_PARTICIPANT_TOKEN`; vrije tafels blijven ongewijzigd) —
Reden: backend weigert terecht publieke joins op toernooitafels.

### TRN-S470-2
Status: actief
Bron: sessie 470
Besluit: Stille return-guards in `launchDirectTournamentSeat` zijn vervangen door `evaluateDirectTournamentJoin` plus voorafgaande detail-verversing, inline foutmelding en `console.warn` —
Reden: voorkomt dat een ontbrekende tafeltoewijzing of string/number-mismatch op `round`/`pairNumber` een klik zonder netwerkverkeer of feedback veroorzaakt.

### TRN-S471-1
Status: actief
Bron: sessie 471
Besluit: Het superadmin-paneel wordt uitsluitend geopend via `?superadmin=1` zonder navigatieknop, en `X-Admin-Key` wordt pas na expliciete invoer gebruikt en uitsluitend in geheugen/`sessionStorage` bewaard —
Reden: beperkt ongewenste zichtbaarheid en voorkomt permanente opslag van beheersleutels in `localStorage`.

### TRN-S471-2
Status: actief
Bron: sessie 471
Besluit: `resetSuperadminTdPassword` stuurt naar `POST /superadmin/tds/:tdId/reset-password` en vangt 404/405/501 af als `ENDPOINT_NOT_AVAILABLE` —
Reden: UI is direct klaar zodra de backend het reset-endpoint toevoegt zonder brekende fouten.

### TRN-S472-1
Status: actief
Bron: sessie 472
Besluit: De inline wachtwoord-resetbevestiging gebruikt eigen UI-knoppen (`Bevestig reset` / `Annuleren`) i.p.v. `window.confirm` —
Reden: werkt betrouwbaar binnen de sandboxed iframe-runtime en voorkomt per ongeluk resetten.

### TRN-S472-2
Status: actief
Bron: sessie 472
Besluit: `fetchSuperadminTournaments` laadt onafhankelijk naast `fetchSuperadminTds` en vangt 404/405/501 lokaal in het toernooienblok af —
Reden: TD-beheer blijft altijd bruikbaar, ook als een oudere server het toernooien-overzicht nog niet aanbiedt.

### TRN-S472-3
Status: actief
Bron: sessie 472
Besluit: Bij openen van een toernooi door een ingelogde TD krijgt `activeTdSession.tdToken` voorrang boven een oud per-toernooi token in `localStorage`, behalve wanneer `tournament.tdId` expliciet van een andere TD is —
Reden: een nieuwe TD kan overgedragen toernooien direct beheren zonder aparte toernooi-code of conflict op gedeelde apparaten.

### TRN-S473-1
Status: actief
Bron: sessie 473
Besluit: Alle eigen loopschema’s worden onder `mybridge.td.customMovements.v1` uitsluitend als genormaliseerde JSON opgeslagen met behoud van `tableCount` en `boardsPerRound` —
Reden: garandeert dat gedeelde/geëxporteerde schema’s bij een andere TD exact dezelfde tafel- en spelindeling opleveren.

### TRN-S473-2
Status: actief
Bron: sessie 473
Besluit: NBB-tekst wordt direct bij upload of validatie/opslaan via de bestaande `parseLoopschemaNbb`-parser geconverteerd naar `CUSTOM_JSON` —
Reden: hergebruikt de bewezen NBB-parser zonder dubbele logica en zonder de standaardschema's te raken.

### TRN-S475-1
Status: actief
Bron: sessie 475
Besluit: `saveOnlineTournamentBoards` laat `ddResults` optioneel zodat bestaande contracttests zonder DD-payload intact blijven, terwijl `TdOnlineTournamentPanel.handleSaveBoards` de ontbrekende DD-resultaten vooraf asynchroon berekent en altijd samen met de verrijkte `pbnText` meestuurt in `PUT /boards` —
Reden: backend blijft lean zonder extra DD-endpoints en zonder brekende API-contracten.

### TRN-S475-2
Status: actief
Bron: sessie 475
Besluit: Bij PBN-export voor online toernooien wordt `[OptimumResultTable "Declarer;Denomination;Result"]` gebruikt en accepteert de import zowel `Declarer;Denomination;Result` als `Declarer;Denomination\2R;Result\2R` —
Reden: sluit exact aan op de Sessie 475-specificatie en blijft compatibel met PBN 2.1-bestanden uit `TdDashboard`.

### TRN-S476-1
Status: actief
Bron: sessie 476
Besluit: `X-TD-Token` (`tdk_...`) en `Authorization: Bearer` blijven strikt gescheiden en `saveStoredTdToken` beschermt `tdk_...` tegen overschrijven —
Reden: voorkomt `401 UNAUTHORIZED` door sessietoken-overschrijving uit Sessie 472.

### TRN-S476-2
Status: actief
Bron: sessie 476
Besluit: `requireTournamentId` blokkeert lege `tournamentId` vóór `fetch` en in de UI —
Reden: voorkomt ongeldige requests zonder ID.

### TRN-S476-3
Status: actief
Bron: sessie 476
Besluit: Online tafel-ID's uit loopschema's krijgen altijd de actieve `tournamentId`-prefix (`<tournamentId>-T1`, enz.) —
Reden: `TableObject` bindt zich in de backend aan het eerste `tournamentId`, waardoor kale `T1`/`T2`-ID's `TOURNAMENT_ID_MISMATCH` veroorzaakten.

### TRN-S476-4
Status: actief
Bron: sessie 476
Besluit: Stoeltokens en `lastSeq` worden voor toernooien op `tournamentId` genamespaced met behoud van legacy-sleutels voor vrij spel —
Reden: voorkomt kruisbestuiving tussen toernooien zonder bestaande contracttests te breken.

### TRN-S477-1
Status: actief
Bron: sessie 477
Besluit: Fisher-Yates shuffle in `src/engine/tournament/seeding.ts` wordt direct gebruikt door `buildOnlineSeatingSlots` met optionele `seed` —
Reden: voorkomt vaste inschrijfvolgorde en maakt indelingen reproduceerbaar.

### TRN-S477-2
Status: actief
Bron: sessie 477
Besluit: `seedingMode: 'competition-balanced'` valt in deze sessie deterministisch terug op `'random'` —
Reden: bereidt WIP2000-competitie-indeling voor zonder de huidige online toernooiflow te wijzigen.

### TRN-S477-3
Status: actief
Bron: sessie 477
Besluit: `scoreSeating` straft 3e+ ontmoetingen extra kwadratisch via `(prevCount - 1)^2` —
Reden: stimuleert brede spreiding van tegenstanders over een competitie.

### TRN-S479-1
Status: actief
Bron: sessie 479
Besluit: Lege `tdDisplayName` valt via `resolveTdDisplayNameFallback` terug op sessienaam, e-mailprefix of `"Wedstrijdleider"` —
Reden: houdt het formulierveld optioneel terwijl backend-validatie altijd een geldige niet-lege waarde ontvangt.

### TRN-S480-1
Status: actief
Bron: sessie 480
Besluit: `deleteSuperadminTournament` stuurt `DELETE /superadmin/tournaments/:tournamentId` uitsluitend met `X-Admin-Key` uit de actieve `sessionStorage`-sessie —
Reden: sluit aan bij het bestaande Superadmin-contract.

### TRN-S480-2
Status: actief
Bron: sessie 480
Besluit: Na succesvolle verwijdering ruimt `cleanupLocalStorageForTournament` gericht alle lokale sleutels op dat `tournamentId` op —
Reden: voorkomt verweesde `tdk_...`-tokens en oude tafelsessies.

### TRN-S481-1
Status: actief
Bron: sessie 481
Besluit: Speler-oproepen gaan naar `POST /tournaments/:id/td-call` met `X-Participant-Token`, terwijl `POST /tournaments/:id/flags` uitsluitend gereserveerd blijft voor TD-acties met `X-TD-Token` —
Reden: strikte scheiding tussen speler- en TD-endpoints op de backend.

### TRN-S482-1
Status: actief
Bron: sessie 482
Besluit: De `409`-herstelflow wordt uitsluitend geactiveerd wanneer een geldig `ptk_...`-token aanwezig is en er een server-token of bijpassend lokaal stoeltoken beschikbaar is —
Reden: echte stoelconflicten van andere spelers blijven altijd geblokkeerd.

### TRN-S482-2
Status: actief
Bron: sessie 482
Besluit: Herstel wordt centraal in `joinCasualTable` afgehandeld —
Reden: alle aanroepers (`joinDirectTournamentSeat`, `OnlineTournamentsView`, `CasualTableModal`) profiteren direct zonder dubbele logica.

### TRN-S483-1
Status: actief
Bron: sessie 483
Besluit: De 3 verouderde asserties in `test/sessie481TdCallAndArbiter.test.tsx` zijn bewust bijgewerkt (Grondregel B6): de oude test controleerde de niet-bestaande endpoints `/tournaments/:id/td-call`, `/tournaments/:id/tables/:tableId/undo-bid` en `/tournaments/:id/tables/:tableId/undo-card` en verwachtte dat `undo-bid` in `OPENING_LEAD` disabled was —
Reden: `MyBridge-tables` (`src/index.ts`) levert `/tables/:tableId/td-call`, `/tables/:tableId/td-call/resolve`, `/tables/:tableId/td-undo-bid` en `/tables/:tableId/td-undo-card` en staat `td-undo-bid` expliciet toe in `OPENING_LEAD` (0 kaarten gespeeld).

### TRN-S483-2
Status: actief
Bron: sessie 483
Besluit: Voor **Deel B (TD-chat aan toernooitafels)** is gekozen voor **Optie 1**: chat gaat alleen open tijdens een actieve TD-oproep (`activeTdCall !== null`) voor de 4 spelers én de geverifieerde TD (`X-TD-Token`, badge `TD`), en sluit weer zodra de oproep is afgehandeld; gewone toeschouwers kunnen nooit chatten —
Reden: meest bridge-conforme werkwijze met minimale afleiding tijdens regulier spel.

### TRN-S484-1
Status: actief
Bron: sessie 484
Besluit: `src/network/protocol.ts` volgt `MyBridge-tables/src/protocol.ts` als bron van waarheid (`ChatMessage.seat: Seat | "TD"`) —
Reden: voorkomt protocol-drift tussen frontend en Worker-backend.

### TRN-S487-1
Status: actief
Bron: sessie 487
Besluit: Het verwijderen van een paar ruimt het `pairId` direct op uit alle `groups[].pairIds`, terwijl het verwijderen van een groep de onderliggende paren en spelers behoudt —
Reden: voorkomt dode groepsreferenties zonder ongewenst dataverlies.

### TRN-S490-1
Status: actief
Bron: sessie 490
Besluit: Bij het verwijderen van een speler die nog in één of meer paren zit toont de UI eerst de afhankelijke paren en voert uitsluitend via een expliciete bevestiging (`Verbreek & verwijder`) een cascade-opschoning uit waarbij partners behouden blijven —
Reden: voorkomt stilzwijgend kapotte paren/groepen terwijl stoppen of overlijden toch in één duidelijke stap afgehandeld kan worden.

### TRN-S491-1
Status: actief
Bron: sessie 491
Besluit: Stappen met ontbrekende voorwaarden worden visueel gemarkeerd (`border-dashed`) en tonen bovenaan een directe `Ga naar stap X`-banner zonder de klik in de stepper hard te blokkeren —
Reden: directe begeleiding voor de TD zonder dat rondkijken of het inspecteren van latere stappen onmogelijk wordt.

### TRN-S492-1
Status: actief
Bron: sessie 492
Besluit: Een 2-uit-3 opstelling uit een bestaand driemanschap wordt centraal in `recordPairsInTdAddressBook` genegeerd zodat het driemanschap zelf de enige vaste entry in het lokale TD-adresboek blijft —
Reden: het kiezen van 2 uit 3 spelers geldt eenmalig voor die zitting, niet als nieuw vast paar.

### TRN-S493-1
Status: actief
Bron: sessie 493
Besluit: Automatische inschrijfsynchronisatie onderscheidt een tijdelijke 2-uit-3 opstelling (geen exact bestaand 2-spelerpaar) van een expliciet vast 2-spelerpaar (bestaat wel exact in het adresboek) —
Reden: ondersteunt clubs waar dezelfde spelers in één groep als driemanschap en in een andere groep als vast paar spelen.

### TRN-S494-1
Status: actief
Bron: sessie 494
Besluit: `src/network/protocol.ts` neemt `TdAnnouncement` en `td_announcement` rechtstreeks over uit `MyBridge-tables/src/protocol.ts` —
Reden: backend is bron van waarheid voor het netwerkprotocol.

### TRN-S495-1
Status: actief
Bron: sessie 495
Besluit: `fetchOnlineTournamentDetail` normaliseert `data.results.standings` inclusief `player1Name`/`player2Name`, `totalScore` en `impTotal` —
Reden: `MyBridge-tables` retourneert de eindstand onder `results.standings` met die veldnamen.

### TRN-S496-1
Status: actief
Bron: sessie 496
Besluit: Competities staan als eigen zelfstandige kaart (`td-competitions-panel`) in `TdDashboard` —
Reden: een competitie beslaat meerdere zittingen met wisselende opkomst en hoort niet alleen verstopt te zitten in Stap 6 van één losse zitting.

### TRN-S497-1
Status: actief
Bron: sessie 497
Besluit: Driemanschappen worden per competitie als `teams` opgeslagen via `PATCH /competitions/:id`, overneembaar met 1 klik uit het lokale TD-adresboek —
Reden: ondersteunt clubs waar dezelfde spelers in de ene competitie als driemanschap en in een andere competitie als vaste paren spelen.

### TRN-S499-1
Status: actief
Bron: sessie 499
Besluit: Stuur `buildTdAuthHeaders('', undefined, opts, false)` mee bij `fetchOnlineCompetition` en `fetchOnlineCompetitionDetail` —
Reden: `GET /competitions/:id` vereist TD/admin-authenticatie en `TdCompetitionsPanel` roept dit direct na `POST /competitions` aan.

### TRN-S500-1
Status: actief
Bron: sessie 500
Besluit: Laat de TD via `registerRobotPairForBye` een robotpaar op de `BYE`-positie zetten; backend (`7df20a6`) speelt beide stoelen automatisch als robot en filtert het paar uit eindstand en competitiestanden —
Reden: het oneven paar hoeft niet stil te zitten en speelt mee zonder de ranglijst te vervuilen.

### TRN-S503-1
Status: actief
Bron: sessie 503
Besluit: Laat Stap 4 (`effectiveSeating` en `handleAutoAssignSeating`) altijd uitgaan van `Math.max(movement.pairCount, approvedRegistrations.length)` —
Reden: extra paren na het opslaan van een kleiner loopschema mogen nooit verdwijnen uit de indeling of bij willekeurig schudden.

### TRN-S505-1
Status: actief
Bron: sessie 505
Besluit: Stuur `board` (i.p.v. `boardNo`) in `createOnlineFlag` naar `POST /tournaments/:id/flags` —
Reden: de backend negeerde `boardNo` en las uitsluitend `body.board` uit bij het opslaan van review-flags.

### TRN-S506-1
Status: actief
Bron: sessie 506
Besluit: Gebruik fallback `tableId: "GENERAL"` in `createOnlineFlag` wanneer `input.tableId` leeg is —
Reden: voorkomt `400 INVALID_FLAG` bij algemene TD-notities zonder eerst een tafel aan te klikken, zonder onterecht een echte tafel te markeren.

### TRN-S508-1
Status: actief
Bron: sessie 508
Besluit: Stuur `X-TD-Token` mee op `POST /tables/:tableId/join` bij TD `spec`-join en toon een zichtbare foutmelding bij falen —
Reden: zonder `X-TD-Token` weigerde de backend de join (`403 MISSING_PARTICIPANT_TOKEN`), waardoor de TD-WebSocket op `CLOSED (3)` bleef en geen live tafelstatus of chatberichten ontving.

### TRN-S510-1
Status: actief
Bron: sessie 510
Besluit: Laat `handleResolveFlag` best-effort `resolveOnlineTableTdCall` aanroepen voor flags met een echte `tableId` —
Reden: `PATCH /flags/:flagId` in de backend werkt alleen `runtime.reviewFlags` bij en broadcast nog geen `td_call_resolved` naar het `TableObject`.

### TRN-S512-1
Status: actief
Bron: sessie 512
Besluit: Synchroniseer `td_announcement_cleared` en koppel `DELETE /tournaments/:id/broadcast` aan een **Bericht wissen** knop in Stap 5 —
Reden: de TD kan een actief bericht naar alle tafels in één keer intrekken zonder een leeg bericht te hoeven sturen.

### TRN-S513-1
Status: actief
Bron: sessie 513
Besluit: Bouw `BoardFrequencyTables` als herbruikbaar component op basis van `OnlineBoardResultRecord` —
Reden: kan na een kleine backend-uitbreiding (`GET /board-results` open bij `status === 'FINISHED'`) ook direct op de spelers-resultatenpagina getoond worden zonder spoilers tijdens het spelen.

### TRN-S514-1
Status: actief
Bron: sessie 514
Besluit: Haal `getBoardResults` in `OnlineTournamentsView` uitsluitend op wanneer `tournament.status === 'FINISHED'` en toon `BoardFrequencyTables` in de resultatenmodal —
Reden: spelers zien alle frequentietabellen (travellers) na afloop zonder enig risico op spoilers tijdens het spelen.

### TRN-S515-1
Status: actief
Bron: sessie 515
Besluit: Laat `finalizeOnlineTournament` zowel `data.standings` als `data.results.standings` uitlezen —
Reden: consistent met `fetchOnlineTournamentDetail` (Sessie 495) en het werkelijke backendcontract van `POST /finalize`.

### TRN-S516-1
Status: actief
Bron: sessie 516
Besluit: Laat `fetchOnlinePairResult` ook `data.pbnExport.pbnText` en `data.result` uitlezen —
Reden: sluit exact aan op het werkelijke backendcontract van `GET /tournaments/:id/results/:pairId`.

### TRN-S518-1
Status: actief
Bron: sessie 518
Besluit: Laat tempo-variatie buiten de Alpha 2.0.0 MVP en beperk anti-cheat tot zachte TD-signalen op basis van `deviceId`/`deviceSignature`-overlap en focusverlies tijdens eigen beurt —
Reden: hoge signaal/ruis-verhouding, privacy-vriendelijk en nooit automatisch bestraffend.

### TRN-S519-1
Status: actief
Bron: sessie 519
Besluit: Toon integriteitssignalen uitsluitend in een standaard dichtgeklapt TD-paneel in Stap 5 zonder automatische blokkades of meldingen aan spelers —
Reden: geeft de TD rustig en objectief inzicht zonder de speelervaring voor normale clubspelers te verstoren.

### TRN-S520-1
Status: actief
Bron: sessie 520
Besluit: Stuur `device` 1× per tafel en `focus_loss` maximaal 1× per spel tijdens `isMyTurn` met best-effort error handling —
Reden: geeft de TD bruikbare signalen in Stap 5 zonder spelonderbrekingen of netwerk-spam.

### TRN-S522-1
Status: actief
Bron: sessie 522
Besluit: Stuur altijd de eigen stoel (`seatLabel`) mee in `POST /tournaments/:id/integrity-signal` —
Reden: zonder `seatLabel` vielen beide partners van één paar samen op dezelfde `playerKey` in `TournamentDO` en werd `SAME_BROWSER` overgeslagen.

### TRN-S523-1
Status: actief
Bron: sessie 523
Besluit: Normaliseer `runtime.tables` zowel als array als als `Record<tableId, state>` object-map —
Reden: sluit exact aan op `TournamentDO` zodat de hele rij met **Acties** / **Stoel vervangen** in Stap 5 weer live zichtbaar en bruikbaar is.
<!-- END GENERATED DECISIONS -->

