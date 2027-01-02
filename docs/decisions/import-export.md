---
domein: import-export
omschrijving: Besluiten over PBN, LIN, DLM, RRS importers en export interfaces
---

### IMP-001 · Pure Engine Scheiding voor PBN Transformaties
Status: actief
Bron: sessie 38
Besluit: Alle transformaties tussen Deal/SpelState en PBN-tekst bevinden zich exclusief in src/engine/pbn.ts. UI-componenten handelen uitsluitend bestandsinteracties (FileReader, Blob download, clipboard) en presentatie af.

### IMP-002 · Standaard PBN 2.1 Compatibiliteit
Status: actief
Bron: sessie 38, 80
Besluit: Gegenereerde en geëxporteerde PBN-bestanden volgen strikt de PBN 2.1 specificatie (13-kaart handen, S.H.D.C volgorde, 4 biedingen per veilingregel, Deal tag N:), inclusief volledige veiling en speelhistorie.
Spec: docs/specs/15_VOLWAARDIGE_PBN_EXPORT_VANAF_KAARTENTAFEL.md

### IMP-003 · Modulaire Externe Importer Architectuur
Status: actief
Bron: sessie 81
Besluit: Alle externe parsers bevinden zich geïsoleerd in src/utils/importers/ en transformeren externe formaten (.lin, .dlm, .rrs) direct naar de interne SpelState datastructuur van MyBridge.
Spec: docs/specs/16_EXTERNE_IMPORTERS_LIN_DLM_RRS.md

Gegenereerd uit docs/sessions/ (vanaf sessie 96). Niet handmatig bewerken: npm run docs.
<!-- BEGIN GENERATED DECISIONS -->
### IMP-S125-1
Status: actief
Bron: sessie 125
Besluit: PBN-parser negeert losse spelerstags voor dealconstructie en `.lin`-importer vult een weggelaten 4e hand deterministisch aan tot 4x13 kaarten.
Reden: Voorkomt de runtimefout waarbij `east` slechts 2 kaarten kreeg in plaats van 13 conform Law 2.

### IMP-S131-1
Status: actief
Bron: sessie 131
Besluit: Zaalresultaten uit PBN `[ScoreTable]` en LIN (`rs|`/`mc|`/`sc|`) worden via `bouwFrequentiestaatUitZaalResultaten` geaggregeerd tot een standaard `FrequencyRow[]` (conform WBF Law 78A matchpoints of expliciete `Percentage_NS`-waarden) én behouden als `tableResults` op `HistoricalBoard`.
Reden: hierdoor werken `evaluateScoreAgainstFrequency` en `RollingTournamentStanding` uniform voor `.rrs`, `.pbn` en `.lin`, terwijl ook individuele tafelresultaten inzichtelijk blijven.

### IMP-S132-1
Status: actief
Bron: sessie 132
Besluit: `parseLoopschemaNbb` ondersteunt zowel het compacte NBB-schemaformaat (`paren tafels ronden spelgroepen type` met `NZ-OW Groep` en `Qf`/`Qo`) als uitgeschreven NBB-tabelexports (`Ronde`/`Tafel`/`NZ`/`OW`/`Spellen`).
Reden: sluit zowel aan op de compacte NBB-rekenprogramma definities uit de roadmap als op leesbare club- en lijnexports.

### IMP-S138-1
Status: actief
Bron: sessie 138
Besluit: De NBB-zitting-importer leeft volledig zelfstandig onder `examples/nbb-zitting-importer/` met een eigen `package.json` en dynamische `playwright`-import.
Reden: houdt `src/` browser-puur en maakt testen zonder live browser of root-dependency op `playwright` mogelijk.

### IMP-S138-2
Status: actief
Bron: sessie 138
Besluit: `verrijkPbnMetFrequenties` zet dubbele aanhalingstekens om `Note`-waarden met spaties en standaardiseert bestandsnamen op `nbb-zitting-<club>-<datum>-lijn-<lijn>.pbn`.
Reden: garandeert foutloze parsing door `tokenizeScoreTableLine` in `src/engine/pbn.ts` en voorspelbare lokale opslag voor clubbridgers.

### IMP-S156-1
Status: actief
Bron: sessie 156
Besluit: Primaire opslag ondergebracht in standaard IndexedDB (`mybridge_user_data` / `profiel_en_systemen`) met een synchrone write-through cache en automatische `localStorage`-fallback/migratie.
Reden: voorkomt het 5 MB `localStorage`-plafond bij meerdere complete externe JSON-systemen zoals Bridge TV, terwijl bestaande synchrone lezers in de engine en UI zonder breekpunten blijven werken.

### IMP-S173-1
Status: actief
Bron: sessie 173
Besluit: Standaard PBN-tags `[North]`..`[West]`, `[Site "MyBridge"]` en `[Note "Spelers: ..."]` gebruikt voor robot- vs. mens-aanduiding in `exportNaarPbn` en `exportCompletedGameNaarPbn`.
Reden: volledig conform de PBN 2.1-specificatie en verliesvrij round-trip te importeren via `importeerVanPbn`.

### IMP-S176-1
Status: actief
Bron: sessie 176
Besluit: Alle voorbeeldbestanden (`.json` en `.pbn?raw`) worden via `src/data/examplesRegistry.ts` statisch in de Vite client-bundle opgenomen.
Reden: gebruikers die MyBridge via HTTPS in de browser openen hebben geen toegang tot een lokaal bestandssysteem, maar kunnen nu direct met één klik elk voorbeeldsysteem en toernooi laden en downloaden.

### IMP-S178-1
Status: actief
Bron: sessie 178
Besluit: Bestandsbytes van `.rrs`-bestanden worden direct als `ArrayBuffer` ingelezen en via `decodeRrsBytes` gedecodeerd met fallback naar Windows-1252.
Reden: klassieke Franse en Nederlandse bridgebestanden gebruiken vaak single-byte Windows-1252 tekens (zoals `0xE9` voor `é`), waardoor standaard `file.text()` in browsers leidt tot tekencorruptie (replacement characters).

### IMP-S179-1
Status: actief
Bron: sessie 179
Besluit: Het script voor bridge.vijnberg.nl is bewust als zelfstandige CLI in `scripts/` gebouwd en niet in `src/`.
Reden: integratie met de hoofd-UI en backend-proxy vindt pas plaats nadat Ko Vijn groen licht heeft gegeven voor live koppelingen; dit script stelt de architect in staat bestanden lokaal te testen en valideren.

### IMP-S179-2
Status: actief
Bron: sessie 179
Besluit: Bestandsnamen voor `.rrs` downloads worden strikt gevalideerd tegen path-traversal tekens (`..`, `/`, `\`) en niet-toegestane karakters.
Reden: voorkomt dat kwaadaardige of corrupte bestandsnamen bestanden buiten de doelmap overschrijven.

### IMP-S180-1
Status: actief
Bron: sessie 180
Besluit: De persistente `localStorage`-opslag bewaart gecompacteerde biedingen (met behoud van `alert`, `uitleg` en `herkomst`) en slagen zonder zware tussentijdse kandidaat-arrays, begrensd op maximaal 100 spellen (FIFO).
Reden: voorkomt overschrijding van het browseropslagquotum terwijl volledige replay en PBN-/debug-export behouden blijven.

### IMP-S184-1
Status: actief
Bron: sessie 184
Besluit: `exportCompletedGameNaarPbn` roteert alle slagen met de klok mee vanaf de daadwerkelijke slaguitkomer en leidt `[Play "..."]` af van slag 1.
Reden: garandeert PBN-standaardconformiteit ook wanneer historische slagrecords in vaste stoelvolgorde (`N/O/Z/W`) zijn opgeslagen.

### IMP-S185-1
Status: actief
Bron: sessie 185
Besluit: Duplimate `.dlm`-parsing geïsoleerd in `src/engine/dlm.ts` terwijl `src/utils/importers/dlmImporter.ts` zowel Duplimate (`[Document]`) als Dealmaster Pro (`[Dealmaster Pro File]`) afhandelt.
Reden: voldoet aan de gevraagde modulaire engine-locatie zonder bestaande Dealmaster Pro tests te breken.

### IMP-S185-2
Status: actief
Bron: sessie 185
Besluit: Bestandslezing in `PbnModal.tsx`, `TournamentView.tsx` en `HandComposer.tsx` verloopt via `ArrayBuffer` + `decodeDlmBytes` (`utf-8` met `windows-1252` fallback) naast tekst-fallback.
Reden: voorkomt dat accenten in oudere Windows-1252 `.dlm`/`.pbn`-bestanden verminkt raken door standaard UTF-8 bestandslezing.

### IMP-S202-1
Status: actief
Bron: sessie 202
Besluit: `.rrs` bestanden ondersteunen vanaf heden expliciet meertalige instructies (`comment_NL`, `comment_EN`, `comment_FR`) naast de algemene `comment`.
Reden: Ondersteuning voor meertalige bridge-educatie en internationale toernooien.

### IMP-S202-2
Status: actief
Bron: sessie 202
Besluit: De afzonderlijke `.rrs`-laadknop is uit de UI verwijderd ten gunste van één generieke toernooi-importeur.
Reden: Voorkomt UI-duplicatie en biedt een consistente gebruikerservaring voor alle toernooiformaten (`.rrs`, `.pbn`, `.lin`, etc.).

### IMP-S216-1
Status: actief
Bron: sessie 216
Besluit: Na elk afzonderlijk gespeeld bord wordt de volledige `ClubCompetitieState` direct opgeslagen in `localStorage` (`mybridge_clubcompetitie_v1`), aangevuld met JSON-export en JSON-import.
Reden: borgt naadloos hervatten tussen speelmomenten en overdraagbaarheid tussen apparaten.

### IMP-S241-1
Status: actief
Bron: sessie 241
Besluit: PBN-export vult `[South "<Naam>"]` en de spelersnotitie met de gekozen spelersnaam indien niet leeg.
Reden: conformeert PBN-bestanden aan de identiteit van de speler.

### IMP-S251-1
Status: actief
Bron: sessie 251
Besluit: Import- en validatiemethodes uitgebreid met optionele `taal`-parameter en meertalige foutmeldingen in NL/EN/FR.
Reden: garandeert dat gebruikers importfouten in hun eigen taal te zien krijgen.

### IMP-S271-1
Status: actief
Bron: sessie 271
Besluit: `reconstrueerSlagenUitPbnPlay` koppelt gespeelde kaarten via de 4×13 handverdeling aan hun eigenaar en ordent elke slag chronologisch vanaf de actuele uitkomer (Law 44A/B/G).
Reden: ondersteunt zowel vaste PBN 2.1 kolomnotatie als chronologisch geroteerde `[Play]`-regels.

### IMP-S271-2
Status: actief
Bron: sessie 271
Besluit: Bij het ontbreken van zowel `[Contract]` als `[Auction]` in een PBN-bord blijft `contractString = ''` en `isRondgepast = false`; bij aanwezige `[Auction]` wordt het eindcontract met leider (Law 35) of `Rondgepast` (bij 4× Pas) getoond.
Reden: een PBN zonder bieddata is niet rondgepast en toont enkel `Spel X / N`.

### IMP-S272-1
Status: actief
Bron: sessie 272
Besluit: Wanneer een PBN-bord wel `[Contract]` maar geen `[Declarer]` en geen `[Auction]` bevat, blijft `contract = null` en `leider = null` in plaats van de gever als leider aan te nemen.
Reden: voorkomt een verzonnen leider zodat `heeftOnvolledigeBiedOfContractInfo` dit zuiver detecteert en de gebruiker bewust de leider kan kiezen.

### IMP-S275-1
Status: actief
Bron: sessie 275
Besluit: Tweekoloms PBN `[ScoreTable]`-notaties met `Score_NS = 0` en positieve `Score_EW` (en vice versa) worden direct genormaliseerd naar getekende NZ/OW-scores (`scoreNs = -scoreEw`).
Reden: NBB/BridgeMate-exports noteren downscores als `0` bij NZ en `+50` bij OW; zonder normalisatie werden downscores als `0` verwerkt.

### IMP-S301-1
Status: actief
Bron: sessie 301
Besluit: `bouwFrequentiestaatUitZaalResultaten` gebruikt `rawColumns.Multiplicity` en `createHistoricalTournamentFromPbn` valt terug op `d.comment`.
Reden: behoudt exacte groepsfrequenties en PBN-commentaar in de Roy René-sets.

### IMP-S364-1
Status: actief
Bron: sessie 364
Besluit: `versie: 1` behouden naast `schemaVersie: 2` en `appVersie` —
Reden: achterwaartse compatibiliteit met bestaande v1-back-ups.

### IMP-S364-2
Status: actief
Bron: sessie 364
Besluit: Legacy v1-back-ups zonder `spelgeschiedenis` laten lokale spelgeschiedenis intact, ook bij `overschrijven` —
Reden: voorkomt gegevensverlies.

### IMP-S364-3
Status: actief
Bron: sessie 364
Besluit: Niet-standaard `[Comment_NL]`/`[Comment_EN]`/`[Comment_FR]`-tags uit PBN-voorbeelden en `createHistoricalTournamentFromPbn` verwijderd en `test/sessie362ToernooiNavigatieEnGeschiedenis.test.tsx` (B6) aangepast naar PBN 2.1 + `.rrs` —
Reden: PBN 2.1 kent deze tags niet; taalspecifieke commentaartags horen uitsluitend bij `.rrs`.

### IMP-S364-4
Status: actief
Bron: sessie 364
Besluit: Versie bijgewerkt naar `Alpha 0.364` (`2026-12-12`) —
Reden: verplichte sessieverhoging (B16/B17).

### IMP-S414-1
Status: actief
Bron: sessie 414
Besluit: Standaard `15s` batch-timeout + `criteria`-stop met deelresultaat —
Reden: voorkomt vastlopende UI bij onmogelijke criteria en behoudt al gevonden spellen.

### IMP-S431-1
Status: actief
Bron: sessie 431
Besluit: `buildBoardsDdUploadPayload` mapt `TdBoardDdPayload[]` naar `{ results: Record<string, { optimumResultTable?, optimumScore?, engine? }> }`; `parseDdJsonImport` accepteert zowel `{ results }` als legacy array/`{ boards }` —
Reden: sluit aan op het Worker-contract (`src/tournamentObject.ts` in `MyBridge-tables`) zonder breuk voor bestaande importdata; lokale DD-berekening hergebruikt `src/engine/double-dummy.ts`.

### IMP-S432-1
Status: actief
Bron: sessie 432
Besluit: Na `POST /boards/dd` wordt `sessionPbnText` altijd geïnvalideerd en direct opnieuw opgehaald via `GET /exports/session.pbn` —
Reden: voorkomt dat `Download session.pbn` de verouderde PBN van vóór de DD-upload teruggeeft, terwijl een mislukte refresh de cache alsnog leegt zodat een volgende download vers ophaalt.

### IMP-S517-1
Status: actief
Bron: sessie 517
Besluit: Verrijk gedownloade Zittings- en Paar-PBN client-side met `[ScoreTable]` en paar-specifieke `[Contract]`/`[Declarer]`/`[Score]` tags uit `boardResults` —
Reden: exports uit online toernooien zijn zo direct volledig bruikbaar voor analyse en naslag in bridgeprogramma's, zonder extra backend-belasting.
<!-- END GENERATED DECISIONS -->

