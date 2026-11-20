## BUGS opgelost/historie

### [2026-11-02] Sessie 33: Correctiesessie Gameflow & Speeltafel (Fixes op basis van BUGS.md)

- **2026-11-02 | Biedbox / Veiling | Zichtbaarheid van kaarten tijdens de veiling | Ernst: 1**

  - *Probleem*: De overgang naar de tafel toonde momenteel alleen de bidding box en géén kaarten, terwijl een biedproces onmogelijk is zonder dat de speler zijn of haar hand kan inzien.
  - *Oplossing*: Handweergave van de actieve bieder (`Hand van ${actieveSpeler}`) toegevoegd in `GameTable.tsx` tijdens de biedfase (`fase === 'bidding'`), inclusief kaart- en handaantallen.
  - *Status*: Opgelost en getest in `test/game-flow.test.tsx`.

- **2026-11-02 | Speeltafel / Card | Visuele weergave / Kaartimages vs. Symbolen | Ernst: 1**

  - *Probleem*: De speeltafel laadt direct zware kaartimages (SVG's) op een moment dat de volledige asset-mapping nog niet stabiel is.
  - *Oplossing*: Schone tekstuele weergave met zuivere UTF-8 symbolen (♠, ♥, ♦, ♣) en rangen (A, H, V, B, 10...) via `Card.tsx` gehandhaafd zonder afhankelijkheid van externe beeldbestanden.
  - *Status*: Opgelost en geverifieerd via component- en snapshot-tests.

- **2026-11-02 | Speeltafel / PlayTable | Uitkomstbeurt & Engine-koppeling (niet geforceerd Zuid) | Ernst: 1**

  - *Probleem*: Het scherm wees wel de juiste windrichting aan voor de uitkomst, maar de logica dwong af dat alleen Zuid kon beginnen.
  - *Oplossing*: De actieve speelhand in `PlayTable.tsx` dynamisch gekoppeld aan `aanDeBeurt` (`{aanDeBeurt} (Aan de beurt)`), zodat de formele uitkomer (linker tegenstander van de leider conform WBF Law 44A) als eerste de kaart kan uitspelen, ongeacht windrichting (Noord, Oost, Zuid of West).
  - *Status*: Opgelost en gedekt door integratietests.

- **2026-11-02 | Speeltafel / PlayTable | Sortering van alle handen (Noord, Oost, Zuid, West) | Ernst: 2**

  - *Probleem*: Alleen de hand van Zuid werd gesorteerd; de overige handen aan de tafel bleven ongesorteerd.
  - *Oplossing*: `sorteerKaarten()` structureel toegepast op alle vier de windrichtingen (`gefilterdeAlleHanden.Noord`, `Oost`, `Zuid`, `West`) in `PlayTable.tsx` en `generateNewDeal()` in `GameTable.tsx`.
  - *Status*: Opgelost en geverifieerd conform bridge-sort (Schoppen > Harten > Ruiten > Klaveren, hoog naar laag).

---

### [2026-10-30] Sessie 13: PBN Dash-notatie bij claims

- **2026-10-30 | Engine / play-record | Dash-notatie (-) en ongelijke kaartaantallen bij claims | Ernst: 4**
  - *Probleem*: In PBN-bestanden veroorzaakte dash-notatie (`-`) bij claims een Error (`Ongelijk aantal gespeelde kaarten: ...`) in `reconstrueerSlagen()`.
  - *Oplossing (Sessie 13)*: `parsePlayTags()` skipt dashes (`-`) als markering voor claims/niet-gespeelde kaarten. `reconstrueerSlagen()` ondersteunt nu ongelijke kaartaantallen, reconstrueert partiële slagen (`partieel: true`, `kaarten.length < 4`) en markeert het verloop met `volledig: false` en `geclaimd: true`. Invariant `ns + ew === slagen.length` blijft 100% gegarandeerd.
  - *Status*: Volledig opgelost en gedekt door 20+ tests over 11 suites.

**[2026-10-29] |## Play-tag: onvolledige slagen**

**Beschrijving**  
De PBN 2.1 spec staat toe dat een `[Play]`-verloop midden in een slag stopt ("just stop writing"), met `-` voor niet-gespeelde kaarten. Huidige `reconstrueerSlagen()` werpt een `Error` als spelers ongelijk aantal kaarten hebben gespeeld.

**Rede voor beperking**  
Even aantal kaarten vereist voor reconstructie van volledige slagen via Law 44G (winnaar van vorige slag leidt volgende). Ongelijke aantallen kunnen niet worden omgezet naar complete slagen.

**Impact**  

- Afgebroken partijen of eindspel-analyses (< 13 slagen) worden **geweigerd** indien niet alle vier dezelfde kaartaantal hebben gespeeld.
- Volledige slagen (4 kaarten per slag) worden correct verwerkt — zie test 17 (`optimum_play.pbn`).

**Voorkeur**  
Accepteren met `volledig: false` en het aantal gereconstrueerde slagen teruggeven (bijvoorbeeld 3 volle slagen + 1 partiële). Dit vereist extra logica: partiële slagen markeren, `slagenPerPartij` op basis van winnaars alleen.

**Oplossing**  

- Laag risico: geen nieuwe features, alleen tolerantie voor afgebroken data
- Prioriteit: laag (geen blokkende issue voor sessie 13)
- Status: open

**Referenties**  

- PBN 2.1 spec: "just stop writing" clause
- Law 44G (Lead to Next Trick)
- Test 17: `reconstrueerSlagen` met 4 volle slagen — groen | 4

------------------------------

**[2026-10-29] |## Play-record tests: ontbrekende edge cases**

**Beschrijving**  
Twee eisen uit sessie 12-opdracht zijn niet expliciet getest:

1. `volledig: false` wanneer minder dan 13 slagen
2. `slagenPerPartij.ns` + `slagenPerPartij.ew` = aantal slagen

**Status**  
Impliciet gedekt in test 17 (fixture-validatie), maar geen losse tests.

**Impact**  
Rood bij regressie in tellingen of `volledig`-flag.

**Prioriteit**  
Laag — geen blokkend issue. Aanvullende tests nemen ≈ 10 min.

**Oplossing**  
Twee aanvullende tests voor sessie 13 als tijd beschikbaar is.  | 3

---

| Datum              | beschrijvng                                                                                                                 | wat ik zag/oplossingsrichting                                                                                                                      | Status                                                                                                      |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| 2026-11-05         | Bridge bugs uit speeltafel halen                                                                                            | - kaarten dicht voor uitkomst<br/>- Dummy en eigen hand open<br/>- de juiste volgorde spelen<br/>- kaarten neerleggen na slag conform slagenteller | Fixed in sessie 47/48/49                                                                                    |
| 2026-11-05         | Delay na slag niet in te stellen                                                                                            | geen UI element. Toevoegen                                                                                                                         | Fixed in sessie 47/48/49                                                                                    |
| 2026-11-06			<br/> | Biedmotor: robot opent een hand met 10 HCP en 5 schoppen (5-3-3-2) met 2♠ met alert en uitleg “4 schoppen en geen 4 harten” | Moet gedebugged worden                                                                                                                             | Fixed in sessie 62                                                                                          |
| 2026-11-06         | Afspel AI: de robot als derde man doet wat hij kan, altijd, zelfs als de slag zeker aan de partner blijft                   | Logica versterken, onthouden wat er al uit is, kijken naar de dummy                                                                                | Fixed in sessie 64                                                                                          |
| 2026-11-07         | Afspel AI: dummy troefde en de robot onderttroefde daarna terwijl hij nog een vuiltje kon weggooien                         | Logica versterken, geen waardevolle kaarten wegdoen in een verloren slag                                                                           | Fixed in sessie 67 (kiesLaagsteVuiltje en troefbehoud in playPipeline.ts, test test/play-ai-trumps.test.ts) |
|                    |                                                                                                                             |                                                                                                                                                    |                                                                                                             |

### [2026-11-20] Gearchiveerd vanuit BUGS.md

| Datum | Beschrijving | Oplossingsrichting / Toelichting | Ernst |
| ----- | ------------ | -------------------------------- | :---: |
| 2026-11-17 | **BUG-157A (Opgelost in S157):** Bij het selecteren van een extern/custom biedsysteem (zoals `Bridge TV` / `bridge-tv-v1-12`) wordt niet doorgeschakeld naar de speeltafel (in tegenstelling tot de 3 ingebouwde standaardsystemen). | **Oorzaak:** `handleSysteemKiezen` en `bridgeBiedSysteemDefinitieNaarJson` hadden een hardgecodeerde lookup op alleen de 3 ingebouwde systemen (`BESCHIKBARE_BIEDSYSTEMEN` / `INGEBOUWDE_JSON_SYSTEMEN`), `handleJsonSysteemKiezen` en de systeemkaarten hadden geen "Kies & Speel"-doorsturing naar de speeltafel en `bepaalBieding` gaf `customFamilies` van een extern systeem niet mee aan `bepaalBiedingMetJSON`. **Oplossing:** Universele `selecteerBiedSysteemEnOpenSpeeltafel`-flow voor elk geldig systeem uit `userBiddingSystemStore` (incl. `bridge-tv-v1-12`), directe doorkoppeling naar `userPreferencesStore` + speeltafel in `ConventionManagerView` en `App.tsx`, en meenemen van `customFamilies` in `bepaalBieding`. **Status:** Opgelost. | 4 |
| 2026-11-17 | **BUG-157B (Opgelost in S157):** Op de speeltafel is de knop "Terug naar toernooi" altijd actief/zichtbaar, ook wanneer er geen toernooi actief is, en stuurt die de speler altijd naar het toernooischerm. | **Oorzaak:** `App.tsx` gaf `onTerugNaarToernooi={handleTerugNaarToernooi}` onvoorwaardelijk mee aan `<GameTable>`, ook wanneer `activeTournamentBoard === null` (regulier oefenspel / nieuwe deal / composer), en `GameTable` / `ScoreScreen` controleerden niet op een actieve toernooimodus (`isToernooiModus`). **Oplossing:** `isToernooiModus` toegevoegd aan `GameTable` en `ScoreScreen`; knop `terug-naar-toernooi-btn` wordt uitsluitend gerenderd wanneer daadwerkelijk een toernooi actief is (`isToernooiModus === true` / `activeTournamentBoard !== null`). **Status:** Opgelost. | 3 |
| 2026-11-17 | **BUG-158 (Opgelost in S158):** Wanneer een extern of custom biedsysteem (zoals `Bridge TV` / `bridge-tv-v1-12`) actief is geselecteerd, laat de Bidding Inspector (traceability-weergave) niet zien welk systeem actief is en worden de geëvalueerde/gekozen `customRules` en `customFamilies` niet of onvolledig weergegeven. | **Oorzaak:** `createBiddingTrace` in `src/engine/bridge/tracing.ts` nam geen systeemmetadata (`systeemId`, `systeemNaam`, `isCustomSysteem`, `actieveFamilies`) op in `BiddingTrace`, overschreef `triggeringRuleId` vaak met hardgecodeerde `NBB_GROEN_*`-ID's of zette bij onbekende ID's de kale `ruleId` als `ruleName` zonder `ALLE_BASIS_REGELS` + `customRules` en `ALLE_BASIS_FAMILIES` + `customFamilies` te raadplegen; daarnaast toonde `BiddingInspector.tsx` geen header/badge voor het actieve systeem en gebruikte `getBiddingRuleCatalog` uitsluitend een statische lijst. **Oplossing:** `BiddingTrace` en `createBiddingTrace` verrijkt met volledige systeemmetadata (`systeemId`, `systeemNaam`, `isCustomSysteem`, `actieveFamilies`) en resolutie tegen de samengestelde regel- en familieset (`voegSysteemRegelsSamen` + `customFamilies`); `BiddingInspector.tsx` en `biddingRuleCatalog.ts` uitgebreid met een "Actief systeem"-badge en herkenbare weergave van `customRules` met hun familienaam. **Status:** Opgelost. | 4 |
| 2026-11-18 | **BUG-169 (opgelost in S169) — Categorie: UI / i18n-sleutel & onduidelijke knopteksten:** Op het scherm Biedsystemen stonden in de eerste sectie (*Profiel & voorkeuren backup*) onbegrijpelijke/ruwe i18n-sleutels in de 3 knoppen/keuzes (`conventies.exporteerVolledigProfielKnop`, `conventies.herstelModusSamenvoegen`, `conventies.herstelVolledigProfielKnop`). | **Oorzaak:** `ConventionManagerView.tsx` verwees in `sectie-profiel-backup` en de bijbehorende meldingen naar de niet-bestaande namespace `t('conventies.*')` in plaats van `t('biedsysteem.*')`, waardoor de letterlijke sleutels zonder vertaling werden getoond en de functie van de 3 knoppen voor de speler onduidelijk was. **Oplossing:** Alle 6 `t('conventies.*')`-aanroepen hersteld naar `t('biedsysteem.*')`, de 3 knop-/keuzeteksten herschreven naar duidelijke spelerstaal (`Backup opslaan (.json)`, `Bij terugzetten: toevoegen aan huidige systemen` / `Bij terugzetten: huidige systemen vervangen`, `Backup terugzetten (.json)`) in NL/EN/FR en een korte toelichting onder de sectietitel toegevoegd. **Status:** opgelost. | 3 |
| 2026-11-19 | **BUG-184 (Opgelost in S184) — DDS-uitkomer tijdens afspel & PBN `[Play]`-slagvolgorde:** (1) Tijdens het afspel kon de DDS-prognose onmogelijk verspringen na een tegenspeler-zet (bijv. van `+1` naar `-1` na `♦H` door Oost in `2♥` door Noord op `N:QJ4.K954.Q92.A75 K7632..K853.J986 T.AT63.JT64.QT32 A985.QJ872.A7.K4`). (2) In de PBN `[Play]`-sectie stonden kaarten van een slag in vaste stoelvolgorde i.p.v. chronologisch vanaf de uitkomer van die slag. | **Oorzaak:** (1a) `berekenVerdedigersTopSlagenTroef` (`src/engine/double-dummy.ts`) en `berekenSlagStartDdsBaseline` (`src/engine/ddsCardEvaluation.ts`) herkenden gedekte verdedigingstroeven (`♥QJ872` achter dummy/leider) en `♣K` achter dummy's `♣Qxx` onvoldoende, waardoor `2♥` aanvankelijk `+1` i.p.v. maximaal `-1` scoorde en bij overgang naar de exacte eindspeloplosser (`exactPartialDds.ts`, die bovendien bij node-limiet/exhausted branches `99`/`-89` kon teruggeven of op slag 5 pas net binnen de 9-slagen-drempel viel) plotseling zakte naar `-1`. (1b) `berekenAnalyseDdsSlagenStatus` gaf bij een 4-kaarts voltooide slag niet altijd de werkelijke slagwinnaar (`bepaalSlagWinnaarVoorDds`, Law 44E/F/G) door als `nextToPlay`, en `applyReplayVariantMove` (`src/store/analyseStore.ts`) miste `spelerAanZet` aan slagbegin. (2) `exportCompletedGameNaarPbn` (`src/engine/pbn.ts`) schreef `trick.kaarten` ongeroteerd uit. **Oplossing:** (1) `bepaalSlagWinnaarVoorDds` en `controleerDdsVerdedigerInvariant` toegevoegd in `src/engine/ddsCardEvaluation.ts` (en gekoppeld aan `devBiddingTraceEnabled` in `src/ui/BoardTable.tsx`); exacte eindspelzoekgrenzen en `9`-slagen nodebudget gefixt in `src/engine/exactPartialDds.ts`; gedekte troef-/klaveren-verdedigingsslagen gefixt in `double-dummy.ts` + `ddsCardEvaluation.ts`; `spelerAanZet` doorgegeven in `applyReplayVariantMove`. (2) `exportCompletedGameNaarPbn` roteert nu elke slag met de klok mee vanaf de daadwerkelijke uitkomer (`DK D4 D7 D9` op slag 5, `[Play "E"]`). **Verificatie:** `test/ddsBugBoard1.test.ts` (5 tests) en volledige testsuite geslaagd. **Status:** Opgelost (S184). | 5 |
| 2026-11-19 | **BUG-187 (Opgelost in S187) — DDS-berekening tijdens lopende slagen (`currentTrick` & `first` seat-mapping) en sprong van `-2` naar `=` na slag 4 op Board 2 (`6NT` door Noord):** Op Board 2 (`N:AK72.864.AKQT.AQ Q3.KJ3.87652.974 854.AQT.J43.KJT3 JT96.9752.9.8652`, `6NT` door Noord, uitkomst `♦5` door Oost) rapporteerde de DDS tijdens slag 1 t/m 4 `10` slagen (`-2`) en sprong na slag 4 plotseling naar `12` slagen (`=`). | **Oorzaak:** (1) `berekenFallbackDoubleDummy` (`src/engine/double-dummy.ts`) berekende `sans_atout`-slagen uitsluitend uit `Math.round((totaalHcp / 40) * 10 + 2)` (`33 HCP -> 10 slagen`) zonder de gecombineerde incasseerbare/vrij te snijden topslagen per kleur (`♠AK` = 2, `♦AKQJT` = 4, `♣AKQJT` = 4, `♥AQT` voor `♥KJ3` = 2 -> 12 slagen) mee te nemen. Daardoor gaf de 13-kaarts baseline tijdens slag 1..4 (`resterendeSlagen > 9`) `10` slagen (`-2`), totdat na slag 4 (`resterendeSlagen === 9`) `berekenExactePartieleDds` actief werd en `4 + 8 = 12` (`=`) terugstuurde. (2) `converteerDealNaarDdsFormaat`, `berekenExactePartieleDds`, `evalueerKaartenMetExacteDds` en `berekenAnalyseDdsSlagenStatus` normaliseerden bij `1..3` kaarten op tafel (`currentTrick.length > 0`) nog niet expliciet `first = currentTrick[0].speler` vs. `nextToPlay = (first + currentTrick.length) % 4` en verwijderden `currentTrick`-kaarten niet automatisch uit `remainingHands` wanneer de aanroeper een ongefilterde `displayDeal` of `spelerAanZet = first` meegaf. **Oplossing:** (1) `berekenLeiderTopEnGevestigdeSlagenNT` toegevoegd aan `src/engine/double-dummy.ts` voor gecombineerde topslagen en directe snitten in gestopte SA-contracten. (2) `converteerDealNaarDdsFormaat` (`src/engine/double-dummy.ts`), `normaliseerPartieleDdsInvoer` (`src/engine/exactPartialDds.ts`) en `berekenAnalyseDdsSlagenStatus` (`src/engine/ddsCardEvaluation.ts`) uitgebreid met strikte `first` / `nextToPlay` / `currentTrickSuit` / `currentTrickRank` normalisatie en automatische filtering van `currentTrick` uit `remainingHands`. **Verificatie:** `test/ddsBugBoard1.test.ts` (7 tests, incl. 17 individuele kaarten `D5..CJ` op Board 2) geslaagd. **Status:** Opgelost (S187). | 5 |
