---
domein: process
omschrijving: Besluiten over ontwikkelproces, documentatie, CI en kwaliteitsborging
---

### PRC-001 · Dev Server Scripts in Package.json
Status: actief
Bron: sessie 86
Besluit: package.json is voorzien van zowel dev als start scripts ter ondersteuning van AI Studio dev-server herstarts. Dit geldt uitsluitend voor de AI Studio-omgeving; de lokale package.json van de architect wijkt bewust af.

### PRC-002 · Single Source of Truth voor Sectie B
Status: actief
Bron: sessie 93
Besluit: SECTIE_B.md wordt gegenereerd uit het gemarkeerde blok in docs/protocol/PROTOCOL.md via npm run docs en niet meer handmatig bewerkt.
Reden: Voorkomt dat instructievarianten uit de pas lopen door handmatige wijzigingen in aparte kopieën.

### PRC-003 · Adoptie van tsx als Runner voor Documentatiescripts
Status: actief
Bron: sessie 93
Besluit: tsx wordt gebruikt als devDependency voor het direct uitvoeren van TypeScript-documentatiescripts in scripts/docs/ zonder aparte build-stap.
Reden: Een TypeScript-runner zelf bouwen heeft geen toegevoegde waarde; vite-node is als ongedeclareerde sub-dependency ongeschikt.

### PRC-004 · Sessierecords en Automatische Generatie van SESSIONS.md
Status: actief
Bron: sessie 94
Besluit: Sessies vanaf 94 worden vastgelegd in individuele records onder docs/sessions/S###.md en docs/log/SESSIONS.md wordt daaruit automatisch gegenereerd via npm run docs.
Reden: Handmatige tabelbijwerkingen in één groot bestand zijn foutgevoelig bij merge-conflicten en sessie-isolatie.

### PRC-005 · Vervallen Open Punt docs:check in npm run check
Status: actief
Bron: sessie 94
Besluit: Het eerdere voornemen om docs:check op te nemen in npm run check vervalt omdat live bewakertests in de testsuite de synchronisatie reeds afdwingen.
Reden: Extra scriptaanpassingen in package.json zijn overbodig wanneer vitest run dit al valideert.

Gegenereerd uit docs/sessions/ (vanaf sessie 96). Niet handmatig bewerken: npm run docs.
<!-- BEGIN GENERATED DECISIONS -->
### PRC-S096-1
Status: actief
Bron: sessie 96
Besluit: Besluiten worden vanaf sessie 96 vastgelegd in het sessierecord en gegenereerd in docs/decisions/<domein>.md; DECISIONS.md is opgeheven.
Reden: DECISIONS.md groeide steeds weer terug (191 KB).

### PRC-S096-2
Status: actief
Bron: sessie 96
Besluit: package.json verschilt bewust tussen de lokale tree en AI Studio; scriptwijzigingen worden handmatig overgenomen.
Reden: lokaal bewust conservatieve toolchain (Vite 5.4, TypeScript 5.6, Vitest 2), zie HANDOFF §5.

### PRC-S128-1
Status: actief
Bron: sessie 128
Besluit: Deel B6 — Verwijdering van 21 verouderde legacy-testbestanden (o.a. `convention-landy-dont.test.ts` en directe tests op verwijderde `kiesBieding`/`./conventions/*`-exports) en omzetting van 3 behouden tests (`convention-manager-view`, `bidding-cleanup-families`, `sessie-62-bidding-bugfix`) naar `bepaalBieding(...).bod`.
Reden: De geteste legacy-API's bestaan niet meer en alle bridge-semantiek (DONT, Multi-Landy, Lebensohl, Reverse, 4e kleur, Blackwood/Gerber, volgbiedingen, Stayman/Jacoby, Zar) wordt nu rechtstreeks gedekt door `json-bidding-phase3a/3b/4/5/6.test.ts` en de behouden integratietests.

### PRC-S129-1
Status: actief
Bron: sessie 129
Besluit: Deel B6 — In `test/user-bidding-system-store.test.ts` de fallback-expectatie op `hand13Evenwichtig` (4♠-3♥-3♦-3♣, 13 HCP) gecorrigeerd van `1♣` naar `1♠`.
Reden: NBB Biedermeijer Groen speelt 4-kaart hoog en opent deze hand legitiem met `1♠` (Blauw opent `1♣` met 5-kaart hoog).

### PRC-S132-1
Status: actief
Bron: sessie 132
Besluit: Conform Deel B6 is in de nieuwe testfixture `NBB_COMPACT_LOOPSCHEMA` (ronde 3) een typefout (`4-8 A 6-2 B` waarbij paar 4 en 2 dubbel in ronde 3 stonden) gecorrigeerd naar de geldige Multiplex-8 ronde `6-1 A 8-3 B 4-7 C 2-5 D`.
Reden: de rondeduplicaat-validator in `valideerLoopschemaData` signaleerde terecht dat paar 4 twee keer in dezelfde ronde voorkwam.

### PRC-S133-1
Status: actief
Bron: sessie 133
Besluit: In `docs/backlog/ROADMAP.md` is als vaste ontwikkelregel vastgelegd dat alle nieuwe UI-componenten, foutmeldingen en JSON-biedregels verplicht via `t(...)`, `bridgeFormat` en meertalige schemavelden lopen zonder bestaande schermen nu massaal te herschrijven.
Reden: houdt de migratie incrementeel en beheersbaar per toekomstige sessie.

### PRC-S142-1
Status: actief
Bron: sessie 142
Besluit: DevDependencies `electron` en `electron-builder` toegevoegd aan `package.json` naast de bestaande web-dependencies.
Reden: maakt zelfstandige desktop-packaging voor Linux (AppImage), Windows (portable .exe) en macOS (.zip) mogelijk zonder de Vite web-build of browser-zuiverheid van `src/` te wijzigen.

### PRC-S142-2
Status: actief
Bron: sessie 142
Besluit: `vite.config.ts` gebruikt `base: './'` en `electron/main.cjs` mapt root-relatieve `file://` requests voor `/cards/`, `/cardbacks/` en `/wasm/` naar `dist/`.
Reden: garandeert dat zowel Vite's gecompileerde assets als de bestaande kaartpaden (`src/utils/cardAssets.ts`) foutloos werken bij `win.loadFile(...)` zonder webtests te breken.

### PRC-S143-1
Status: actief
Bron: sessie 143
Besluit: `test/desktop-build-config.test.ts` is aangepast om `--publish never` op de `desktop:build:*` scripts en `publish: []` in `electron-builder.yml` te verifiëren.
Reden: de eerdere testverwachting zonder `--publish never` blokkeerde de bewuste CI-beveiliging tegen onbedoeld publiceren zonder `GH_TOKEN`.

### PRC-S143-2
Status: actief
Bron: sessie 143
Besluit: Zowel `publish: []` (configuratie) als `--publish never` (CLI-vlag) worden gehanteerd.
Reden: dubbele borging dat lokale en CI-testbuilds nooit een GitHub Release proberen aan te maken of `GH_TOKEN` vereisen.

### PRC-S144-1
Status: actief
Bron: sessie 144
Besluit: Engelse en Franse documentatie aangeboden als aparte bestanden `README.en.md` en `README.fr.md` naast het Nederlandstalige `README.md`, gekoppeld via een taalbalk bovenaan.
Reden: volgt de standaard GitHub-conventie en houdt elke taalversie overzichtelijk en leesbaar zonder één lang meertalig document.

### PRC-S149-1
Status: actief
Bron: sessie 149
Besluit: Bestaande test `test/bidding-partner-vs-opponent.test.ts` (regels 69 en 100) bijgewerkt (B6): verwacht nu `familieId === 'opening-1-vierkaart-hoog'` i.p.v. `'opening-1-kleur'`.
Reden: Groen gebruikt nu de opgesplitste 4-kaart-hoog familie terwijl de geteste regel-ID `antw-1s-na-1cdh` ongewijzigd bleef.

### PRC-S149-2
Status: actief
Bron: sessie 149
Besluit: `hand4d3c` in `test/one-opening-conventions.test.tsx` (regel 125–130) gecorrigeerd (B6) naar 18 HCP (`♦H` i.p.v. `♦10`) en `InMemoryStorage` voorzien van `Storage`-leden (`length`, `key`).
Reden: de oorspronkelijke `4-2-4-3` hand telde 15 HCP (viel daardoor onder Blauws `15-17 1SA`) terwijl bij 13 HCP Groens `12-14 1SA` voorrang krijgt; 18 HCP test zuiver `1♦` (Blauw) vs. `1♠` (Groen).

### PRC-S150-1
Status: actief
Bron: sessie 150
Besluit: Bestaande test `test/convention-manager-phase8.test.tsx` (r. 254–271) aangepast (B6): `metBeideConflicten` zet `'multi-landy': true, dont: true` nu expliciet.
Reden: `wisselFamilieInProfiel(kloon, 'dont', true)` schakelt `multi-landy` voortaan automatisch uit via `exclusieveGroep: "verdediging-1sa"`, terwijl de test handmatige/geïmporteerde conflictdetectie toetst.

### PRC-S151-1
Status: actief
Bron: sessie 151
Besluit: Bestaande test `test/json-bidding-phase5.test.ts` (r. 414–428) bewust aangepast (B6): `mancheZonderHartenStopper` verwacht nu direct `3SA` (`lebensohl-direct-3sa`) en `mancheMetHartenStopper` verwacht `2SA` (`lebensohl-2sa-met-stopper`).
Reden: Sessie 151 vervangt de oude omgekeerde afspraak (`lebensohl-2sa-zonder-stopper`) door *slow shows stopper / fast denies stopper*.

### PRC-S152-1
Status: actief
Bron: sessie 152
Besluit: Tests geplaatst in `test/bridgeTvSystem.test.ts` conform repo-indeling (`/test/`).
Reden: de codebase verzamelt alle tests onder `test/` en heeft geen `tests/`-map (B14).

### PRC-S153-1
Status: actief
Bron: sessie 153
Besluit: In `test/bridgeTvSystem.test.ts` de test-hand `antwFit11Met3H` gecorrigeerd van `♦QJ` (12 HCP) naar `♦Q10` (11 HCP) en placeholder `antw13Met2CEn3H` vervangen door concrete 2/1-, 3e- en 4e-kleur-forcing-asserties.
Reden: een 12-HCP-hand met 3-kaart ♥ hoort conform Bridge TV `2♣` (MF) te bieden; `2SA` geldt voor 10–11 HCP (conform B6-testcorrectieregel).

### PRC-S154-1
Status: actief
Bron: sessie 154
Besluit: `basisContext()` in `test/bridgeTvSystem.test.ts` leidt `isGedoubleerd` en `isRegedoubleerd` nu af uit `biedverloop`.
Reden: voorkomt dat `checkBiedLegaliteit` (`Law 19B`) een terecht `XX` in `1SA–(X)–XX` afkeurt door hardcoded `false`.

### PRC-S155-1
Status: actief
Bron: sessie 155
Besluit: Testgeval `volger12Met5H` in `test/bridgeTvSystem.test.ts` voor 2-niveau volgbod ingesteld op verdeling `3♠-5♥-3♦-2♣` (met daarnaast een `14` HCP testgeval).
Reden: een `2♠-5♥-3♦-3♣` hand met 12 HCP kwalificeert terecht voor een informatiedoublet (`takeout-double-na-1s`), terwijl een hand met 3 kaarten ♠ zuiver de 2-niveau volgbod-drempel test.

### PRC-S156-1
Status: actief
Bron: sessie 156
Besluit: Verwachting voor `herladenBtv.customFamilies?.length` in `test/persistentStorage.test.ts` bewust gecorrigeerd van `6` naar `10` conform B6.
Reden: `examples/bridge-tv/bridge-tv.json` bevat sinds de afronding in Sessie 155 in totaal 10 custom families.

### PRC-S157-1
Status: actief
Bron: sessie 157
Besluit: Verwachte `regelId` en `familieId` in `test/navigationAndSystemSelection.test.ts` bewust afgestemd op de daadwerkelijke ID's in `examples/bridge-tv/bridge-tv.json` (`btv-antw-1c-1d` en `btv-opening-1-amersfoort`) conform B6 en B7.
Reden: de test gebruikte aanvankelijk een aangenomen ID-naam terwijl `bridge-tv.json` de Amersfoort-transfer definieert onder `btv-antw-1c-1d` in familie `btv-opening-1-amersfoort`.

### PRC-S158-1
Status: actief
Bron: sessie 158
Besluit: BUG-158 eerst geregistreerd in `docs/backlog/BUGS.md` en met een falende test in `test/biddingInspectorTrace.test.ts` gereproduceerd vóór implementatie conform B2, en de familienaam-assertie in test 2 bewust afgestemd op de exacte `naam` in `examples/bridge-tv/bridge-tv.json` (`1-Openingen & Amersfoort (1♣ 2+ met Transfer Walsh)`) conform B6 en B7.
Reden: de test controleerde eerst op een verkorte titel, terwijl de engine de volledige familienaam uit `bridge-tv.json` rendert.

### PRC-S159-1
Status: actief
Bron: sessie 159
Besluit: In `test/learningMode.test.ts` de initialFinalContract voorzien van `bod` conform het strikte `FinalContract`-type uit `src/types/bidding.ts` en de Law 44B beurtvolgorde geverifieerd.
Reden: type-veiligheid en strikte conformiteit met `tsc --noEmit`.

### PRC-S160-1
Status: actief
Bron: sessie 160
Besluit: Eerst een falende test in `test/appNavigationArchitecture.test.ts` geschreven en gecontroleerd conform B2, daarna de implementatie gerealiseerd.
Reden: naleving van de verplichte test-first grondregel.

### PRC-S170-1
Status: actief
Bron: sessie 170
Besluit: Grondregel B6 bewuste testaanpassing in `test/convention-manager-ux.test.tsx` (r. 302) en `test/slam-conventions.test.tsx` (r. 629).
Reden: beide faalden na Opdracht 169 doordat ze nog de oude 7-tab `detail`-boom (`detail-tab-editor` en op Blauw uitgeschakelde `avarelli`) op vaste systemen verwachtten; omgezet naar samenvatting/kloon-knop resp. RKCB in `detail` + `avarelli` in `volledig`.

### PRC-S188-1
Status: actief
Bron: sessie 188
Besluit: Conform Grondregel B6 zijn verouderde UI-assertions in `test/biddingTrace.test.ts`, `test/json-bidding-phase4.test.tsx`, `test/analyse-screen-ui.test.tsx` en `test/analyse-ux-dds.test.tsx` bewust bijgewerkt naar Opdracht 188.
Reden: deze oudere tests controleerden op `laatste-bod-regel-badge` op een niet-gealerteerd bod en trace-weergave zonder de dubbele developer-gate.

### PRC-S190-1
Status: actief
Bron: sessie 190
Besluit: Conform Grondregel B6 zijn in `test/claimArbiterLoop.test.ts` twee aanpassingen expliciet doorgevoerd nadat de exacte DDS aantoonde dat Noord-Zuid op Board 4 Moment 1 dubbeldummy zelfs alle 10 slagen kunnen winnen (en op Moment 2 alle 6 slagen, via introeven van `♥J` en inhalen van `♠` om `♦8` op `♥8`/`♥T` weg te gooien): `normaliseerRang` voor PBN `'T'` vs `Rang.Tien`, en `ddsGarandeertSlagen >= 9` / `>= 5` op Moment 1/2 met de te-hoge-claimtest verplaatst naar Moment 2 met Oost aan slag.
Reden: de oorspronkelijke testveronderstelling dat `♦8` onvermijdelijk verliest bleek dubbeldummy onjuist.

### PRC-S191-1
Status: actief
Bron: sessie 191
Besluit: Conform Grondregel B6 zijn twee fouten in `test/nbbStandaardHoogClubspelers.test.ts` bewust gecorrigeerd zonder de testcriteria te verzwakken: `store.kloonSysteem` -> `store.kloneBiedSysteem` en `openerGeenFit` (`♣V` -> `♣9` voor `12 HCP`).
Reden: methodebestaansfout en telfout (14 i.p.v. 12–13 HCP) in de nieuw geschreven test zelf.

### PRC-S214-1
Status: actief
Bron: sessie 214
Besluit: Grondregel B16 vastgelegd in `docs/protocol/PROTOCOL.md` (alle UI-elementen en bridgetermen vanaf Sessie 214 direct in NL/EN/FR).
Reden: voorkomt toekomstige hardgecodeerde Nederlandse teksten in nieuwe sessies.

### PRC-S215-1
Status: actief
Bron: sessie 215
Besluit: In het nieuw toegevoegde testbestand `test/sessie215EngineCatalogI18n.test.tsx` (Grondregel B6) zijn het Franse leenwoord `honneurs` uit `DUTCH_LEAK_WORDS_REGEX` verwijderd en 4 internationaal Engelse conventienamen (`RKCB 1430`, `Support Double & Support Redouble`, `Michaels Cuebid`, `Bergen Raises`) vrijgesteld van de strikte ongelijkheidscheck `item.name !== nlItem.name`.
Reden: `honneurs` is regulier Frans bridgevocabulaire en deze 4 conventienamen zijn in NL al Engelstalig.

### PRC-S230-1
Status: actief
Bron: sessie 230
Besluit: `playwright` (`^1.65.1`) toegevoegd als devDependency (Grondregel B3).
Reden: maakt reproduceerbare headless Chromium-viewportmetingen (`scrollHeight <= innerHeight`, Y-drift en zichtbaarheid) op iPad en telefoon geautomatiseerd toetsbaar.

### PRC-S230-2
Status: actief
Bron: sessie 230
Besluit: Bestaande `ClaimModal`-tekstasserties in `test/claim-slider.test.tsx`, `test/claim-engine.test.tsx` en `test/sessie207SpeeltafelBiddingBox.test.tsx` apart aangepast (Grondregel B6).
Reden: de oude WBF/vakjargon-teksten zijn volgens Sessie 230 vervangen door natuurlijke taal in `NL`, `EN` en `FR`.

### PRC-S237-1
Status: actief
Bron: sessie 237
Besluit: Bestaande tests bijgewerkt conform Grondregel B6 (`game-flow.test.tsx`, `opdracht171UiVerbeteringen.test.tsx`, `play-ui-koppeling.test.tsx`, `play-ui-windroos.test.tsx`, `sessie221ResponsiveScaling.test.tsx` kregen `initialBiedingBevestigd={true}`; `play-noord-fixed-ui.test.tsx`, `sessie-49-play-stabilisatie.test.tsx` en `sessie227MobileTabletSpeeltafel.test.tsx` omgezet naar enkele teller/badge).
Reden: oude tests toetsten pre-S237 directe doorgang of verwijderde dubbele badges.

### PRC-S239-1
Status: actief
Bron: sessie 239
Besluit: Bestaande UI-tests bijgewerkt conform Grondregel B6 (`game-flow.test.tsx`, `learningMode.test.ts`, `opdracht171UiVerbeteringen.test.tsx`, `play-noord-fixed-ui.test.tsx`, `play-trick-delay-score.test.tsx`, `play-ui-koppeling.test.tsx`, `sessie-49-play-stabilisatie.test.tsx`, `sessie237SpeeltafelFix.test.tsx` en `e2e/sessie230Viewports.mjs`).
Reden: deze toetsten door S239 vervangen klassen/groottes (`w-10 h-14` -> `64×92`), verwijderde `Actieve Slag`-kop of losse `wbf-art-65-slagen`/HUD-balk.

### PRC-S242-1
Status: actief
Bron: sessie 242
Besluit: Regressietests `test/play-ui-windroos.test.tsx`, `test/laatste-slag-pauze.test.tsx` en `test/sessie210VrijSpelTellerReset.test.tsx` (controle op het permanente sessierecord `docs/sessions/S210.md` i.p.v. de dynamische backlog `docs/backlog/BUGS.md`) bijgewerkt conform B6.
Reden: oude tests controleerden op verouderde UI-elementen en op een afgehandelde regel in `BUGS.md` die bij het opschonen van de buglijst verwijderd wordt.

### PRC-S243-1
Status: actief
Bron: sessie 243
Besluit: Grondregel B17 toegevoegd aan de bindende projectgrondregels in `docs/protocol/PROTOCOL.md`.
Reden: garandeert dat het versienummer en de builddatum bij elke afgeronde sessie systematisch worden bijgewerkt.

### PRC-S246-1
Status: actief
Bron: sessie 246
Besluit: In `test/sessie245ZarDocEnVoorbeelden.test.ts` (regels 63–66) de harde verwachting `APP_VERSION === 'Alpha 0.245'` bewust aangepast naar `APP_SESSION >= 245` en `APP_VERSION === 'Alpha 0.' + APP_SESSION` (conform Grondregel B6).
Reden: Grondregel B17 schrijft voor dat `src/config/version.ts` elke sessie naar `Alpha 0.<sessienummer>` (nu `Alpha 0.246`) wordt opgehoogd, waardoor een vaste oudere versiestring in een historische sessietest foutief faalt; `test/version.test.ts` blijft de exacte actuele versie (`Alpha 0.246`) afdwingen.

### PRC-S249-1
Status: actief
Bron: sessie 249
Besluit: Conform Grondregel B6 zijn in `test/bridgeTvSystem.test.ts` en `test/persistentStorage.test.ts` de asserties voor geactiveerde bibliotheekfamilies en het aantal `customFamilies` (`3` i.p.v. `10`) bewust bijgewerkt.
Reden: de 7 voorheen losse custom families zijn in Opdracht Sessie 249 ondergebracht in de standaardbibliotheekfamilies.

### PRC-S250-1
Status: actief
Bron: sessie 250
Besluit: `test/version.test.ts` bijgewerkt naar `APP_SESSION = 250` en `'Alpha 0.250'`.
Reden: borgt synchrone versieverificatie conform Grondregel B17.

### PRC-S251-1
Status: actief
Bron: sessie 251
Besluit: `test/version.test.ts` en `src/config/version.ts` bijgewerkt naar `APP_SESSION = 251` en `'Alpha 0.251'`.
Reden: borgt synchrone versieverificatie conform Grondregel B17.

### PRC-S251-2
Status: actief
Bron: sessie 251
Besluit: Versie-assertie in `test/sessie250SpelerPerspectiefEnStandaardHoog.test.tsx` aangepast naar `toBeGreaterThanOrEqual(250)`.
Reden: hardcoded 'Alpha 0.250' brak onterecht bij de sessie-ophoging naar Alpha 0.251 conform Grondregel B6 en B17.

### PRC-S252-1
Status: actief
Bron: sessie 252
Besluit: Audit afgerond zonder code-wijzigingen ter voorbereiding op de implementatie in Sessie 253.
Reden: sessie-isolatie en test-first discipline conform Grondregel B1 en B2.

### PRC-S253-1
Status: actief
Bron: sessie 253
Besluit: Versie en documentatie gesynchroniseerd naar Sessie 253 / Alpha 0.253 conform Grondregel B1 en B17.
Reden: borgen van audit-traceability en CI-integriteit.

### PRC-S254-1
Status: actief
Bron: sessie 254
Besluit: test/version.test.ts bijgewerkt naar Alpha 0.254 en bestaande UI-tests bewust aangepast op gewijzigde labels en verwijderde legacy containers (Grondregel B6 & B17).
Reden: versienummercontrole en UI-tests moeten de goedgekeurde navigatie- en analysetafelherziening volgen zonder gedragscontroles te verzwakken.

### PRC-S255-1
Status: actief
Bron: sessie 255
Besluit: test/version.test.ts bijgewerkt naar Alpha 0.255 en sessie254/layout-tests geüpdatet volgens Grondregel B6 en B17.
Reden: historische sessietests mogen niet breken op nieuwe versieverhogingen of bewuste UI-proportiewijzigingen.

### PRC-S256-1
Status: actief
Bron: sessie 256
Besluit: dev- en start-scripts in package.json en preview-config in vite.config.ts omgezet naar de gebundelde build (vite preview op poort 3000).
Reden: in Vite dev-modus veroorzaakten 202 losse ESM-requests HTTP 429-blokkades achter de AI Studio-proxy; gebundeld zijn dat er 3 zonder functionaliteitsverlies omdat HMR in AI Studio al uitstaat.

### PRC-S256-2
Status: actief
Bron: sessie 256
Besluit: Verouderde asset-assertions in test/card-assets.test.tsx, test/sessie205VoorkeurenUi.test.tsx en test/version.test.ts expliciet bijgewerkt conform Grondregel B6 en B17.
Reden: de oude spades_ace.svg-bestanden bestaan niet meer na vervanging van de assets en Alpha 0.256 markeert Sessie 256.

### PRC-S258-1
Status: actief
Bron: sessie 258
Besluit: AGENTS.md toegevoegd met ZIP-export sync-workflow en permanente Zero Layout Shift UI-richtlijn.
Reden: borgt herhaalbare UI-kwaliteit en synchronisatie.

### PRC-S271-1
Status: actief
Bron: sessie 271
Besluit: In `test/sessie270BiedschermEnAutoSingleton.test.tsx` (en `test/sessie271MultiBoardPbnEnNavigatie.test.tsx`) is de sessiecheck conform Grondregel B6/B17 bijgewerkt naar `toBeGreaterThanOrEqual(270)` en `Alpha 0.${APP_SESSION}`, terwijl `test/version.test.ts` het exacte actuele sessienummer (`271`) bewaakt.
Reden: de versie-ophoging naar `Alpha 0.271` volgens B17 maakte de hardgecodeerde `270`-check verouderd.

### PRC-S273-1
Status: actief
Bron: sessie 273
Besluit: Conform B6 zijn twee verouderde UI-tests bijgewerkt: `test/pbn-import-hub.test.tsx` (test `Header` Zone 3 op `biedsystemen` i.p.v. `toernooien`) en `test/sessie211ToernooiDashboardRrs.test.tsx` (controleert 3 standaardmodi + `Competitie Simulator` via `isDeveloper={true}`).
Reden: Sessie 273 verbergt `Importeer Spel` in de toernooi-header en `Competitie Simulator` voor Speler/Trainer.

### PRC-S274-1
Status: actief
Bron: sessie 274
Besluit: Conform B6 is test 2.4 in `test/sessie273ToernooioverzichtEnClubavond.test.tsx` bewust bijgewerkt zodat de paarkiezer wordt geverifieerd bij `selectedClubavondPaarId={null}` en de ingeklapte samenvattingsbalk + spellenlijst bij gekozen paar.
Reden: Sessie 274 klapt het parenoverzicht bewust in zodra een paar is geselecteerd.

### PRC-S275-1
Status: actief
Bron: sessie 275
Besluit: Conform B6 zijn test 1 in `test/sessie211ToernooiDashboardRrs.test.tsx` en test 2.1 in `test/sessie273ToernooioverzichtEnClubavond.test.tsx` bewust bijgewerkt naar `Clubzitting Naspelen` (EN: `Replay Club Session`, FR: `Rejouer Séance Club`).
Reden: gebruiker vroeg expliciet om consequente benaming `Clubzitting` op het toernooischerm.

### PRC-S277-1
Status: actief
Bron: sessie 277
Besluit: Conform B6 zijn verouderde asserties in `test/appNavigationArchitecture.test.ts`, `test/sessie206I18nHeaderVoorkeuren.test.tsx`, `test/sessie260StartschermEnFeedback.test.tsx` (`Over & Spelregels`) en `test/supportAndCredits.test.ts` (dubbele Ko-fi knop in `CreditsSection`) bewust bijgewerkt.
Reden: de opdracht hernoemt naar `Over MyBridge & Credits` en verwijdert de dubbele Ko-fi knop.

### PRC-S300-1
Status: actief
Bron: sessie 300
Besluit: `ALPHA_FEEDBACK_EMAIL` (`mybridge@toughnet.net`) en publieke bron-/steun-URL's in `src/config/support.ts` blijven centrale publieke configuratie zonder omgevingsvariabelen of backend-webhook.
Reden: de app werkt volledig lokaal/client-side zonder servergeheimen of automatische achtergrondverzending.

### PRC-S303-1
Status: actief
Bron: sessie 303
Besluit: Sessierecords vermelden vanaf Sessie 303 het opgegeven release-label (zoals `(na alpha v0.302.0)`) expliciet in de H1-titel en frontmatter-`titel` van `docs/sessions/S###.md`.
Reden: maakt wijzigingen na een alpha-release direct traceerbaar in sessiedocumenten en `docs/log/SESSIONS.md`.

### PRC-S315-1
Status: actief
Bron: sessie 315
Besluit: In `test/navigationAndSystemSelection.test.ts` (Opdracht 157, regel 164–174) is de controle op `GameTable` expliciet bijgewerkt van het oude duplicaat `terug-naar-toernooi-btn` naar de enkele contextgevoelige `speeltafel-terug-btn` (`Terug naar Toernooi` in toernooimodus vs. `Terug naar Overzicht` in oefenspel), met behoud van alle `ScoreScreen`-controles (Grondregel B6) —
Reden: `terug-naar-toernooi-btn` op `GameTable` was een verouderd relikwie naast `speeltafel-terug-btn`.

### PRC-S318-1
Status: actief
Bron: sessie 318
Besluit: Conform B6 zijn 3 verouderde default-systeemtests bewust bijgewerkt: `test/convention-manager-ux.test.tsx` en `test/user-bidding-system-store.test.ts` verwachten nu fallback op `nbb-standaard-hoog-clubspelers` (`1♣` op 4-3-3-3 13 HCP); `test/sessie-62-bidding-bugfix.test.ts` (test 4) geeft expliciet `STANDAARD_BIEDERMEIJER_ROOD` mee voor de Muiderberg-`2♠`-test —
Reden: de nieuwe default gebruikt 5-kaart hoog en zwakke tweeën i.p.v. 4-kaart hoog/Muiderberg.

### PRC-S362-1
Status: actief
Bron: sessie 362
Besluit: Conform B6 zijn verouderde UI-asserties in `test/sessie276HistorischeToernooienOpschonen.test.tsx` (sectie 2) en `test/import-routing-tournament.test.tsx` (regel 274) bewust bijgewerkt —
Reden: expliciete architect-instructie om Zaalresultaten per Tafel te verwijderen en commentaar boven `actief-bord-arena` te plaatsen.

### PRC-S367-1
Status: actief
Bron: sessie 367
Besluit: `disabled` string-check en rijhoogte-assertions in `test/sessie367AnalysetafelVrijSpelEnKaartweergave.test.tsx` bijgewerkt (B6) —
Reden: Tailwind `disabled:opacity-45` bevat altijd `disabled`, en `overlappend` vereist grotere kaarten/rijhoogtes op mobile en tablet portrait.

### PRC-S368-1
Status: actief
Bron: sessie 368
Besluit: `BUG-187` (`test/ddsBugBoard1.test.ts`) voor `idx = 11..13` bijgewerkt naar `13` / `+1` (B6) —
Reden: na Oosts uitkomst `♦5` maakt 6NT op slag 4 (10 over) double-dummy werkelijk 13 slagen (dwang op West) tot Noord op `idx = 14` `♥V` kiest (`12` / `=`).

### PRC-S370-1
Status: actief
Bron: sessie 370
Besluit: `.github/workflows/desktop-test-build.yml` gesaneerd en testdekking in `test/desktop-build-config.test.ts` bijgewerkt —
Reden: workflows in `.github/` worden buiten deze applet-tree onderhouden; in-tree is `desktop-test-build.yml` niet verplicht.

### PRC-S373-1
Status: actief
Bron: sessie 373
Besluit: Verouderde tests bewust bijgewerkt conform B6: `sessie254` (verwijdert check op opgeruimde `header-mobile-menu-btn`), `sessie285` (verwijdert vervallen `Header` Escape-check), `sessie209` (verwijdert dode `onOpenOver`-prop op `StartHub`), en `test/version.test.ts` + `sessie245`/`250`/`251`/`253`–`255`/`260`/`261`/`263`/`265`–`277` (verwachten `Alpha 1.0.0` i.p.v. `Alpha 0.${APP_SESSION}`) —
Reden: overstap naar `Alpha 1.0.0` en opgeruimde dode code.

### PRC-S374-1
Status: actief
Bron: sessie 374
Besluit: Gekoppelde legacy-tests bewust bijgewerkt conform B6 (`sessie361` voor verdwenen uitlegbalk; `historical-tournament-ui`, `historical-tournament-spoiler`, `sessie211`, `sessie212`, `sessie213`, `sessie276`, `sessie362`, `opdracht171`, `import-routing-tournament` voor de 2-tab indeling met `initialBoardTab`; `version.test.ts` en `sessie373` voor `APP_SESSION = 374` bij behoud van `Alpha 1.0.0`) —
Reden: tests moeten exact beide nieuwe bord-tabs en de opgeschoonde bovenbalk toetsen.

### PRC-S375-1
Status: actief
Bron: sessie 375
Besluit: Gekoppelde tests `kaartentafel-dds-markering.test.tsx`, `kaartentafel-analyse.test.tsx`, `dds-mapping-en-replay.test.tsx`, `analyse-replay-desync.test.tsx` en `version.test.ts` bewust bijgewerkt conform B6 —
Reden: toetsen na deduplicatie de `naspeel-navigatiebalk`-weergave en zowel de rustige standaardstaat als `initialToonDdsKaartBadges={true}`.

### PRC-S377-1
Status: actief
Bron: sessie 377
Besluit: Sessienummer-check in `test/sessie375AnalysetafelOpschonen.test.tsx` bijgewerkt naar `toBeGreaterThanOrEqual(375)` (B6/B17) —
Reden: `APP_SESSION` staat nu op `377` met `Alpha 1.0.0`.

### PRC-S377-2
Status: actief
Bron: sessie 377
Besluit: P3-woordenboeken en developer-labels (`HCP`, `ZAR`, `ruleId`, `traceId`, `DEV`) ongemoeid gelaten —
Reden: buiten scope vóór `Alpha 1.0.0`.

### PRC-S379-1
Status: actief
Bron: sessie 379
Besluit: `APP_VERSION` blijft `Alpha 1.0.0` met `APP_SESSION = 379` (B17) —
Reden: Fase 3 (sandbox & voorbeeldbibliotheek in Sessie 380) rondt de volledige `Alpha 1.1.0`-feature af.

### PRC-S380-1
Status: actief
Bron: sessie 380
Besluit: `APP_VERSION` blijft `Alpha 1.0.0` met `APP_SESSION = 380` (B17/B6) —
Reden: alle bestaande regressietests blijven groen tot de expliciete `Alpha 1.1.0`-releasetag.

### PRC-S381-1
Status: actief
Bron: sessie 381
Besluit: `APP_VERSION` blijft `Alpha 1.0.0` met `APP_SESSION = 381` (B17/B6) —
Reden: behoudt volledige compatibiliteit met bestaande release-regressietests tot de expliciete `Alpha 1.1.0`-tag.

### PRC-S382-1
Status: actief
Bron: sessie 382
Besluit: `APP_VERSION` blijft `Alpha 1.0.0` met `APP_SESSION = 382` (B17/B6) —
Reden: compatibiliteit met release-tests tot `Alpha 1.1.0`.

### PRC-S383-1
Status: actief
Bron: sessie 383
Besluit: Verouderde exacte `getFormattedVersion`-asserties in `test/sessie251VolledigeDrietaligheid.test.ts` en `test/sessie373UiOpschoonronde.test.tsx` (B6) bijgewerkt naar `${APP_VERSION}-dev.${APP_SESSION}` —
Reden: die twee historische tests controleerden het oude formaat zonder `-dev.<APP_SESSION>` en zijn zonder versoepeling aangepast aan de nieuwe Sessie 383-afspraak.

### PRC-S383-2
Status: actief
Bron: sessie 383
Besluit: `package.json` en `vite.config.ts` ongemoeid gelaten (B17) —
Reden: het versiemechanisme loopt volledig via `src/config/version.ts`.

### PRC-S384-1
Status: actief
Bron: sessie 384
Besluit: `APP_SESSION` verhoogd naar `384` (`Alpha 1.0.0-dev.384`) en `test/version.test.ts` bijgewerkt zonder `package.json` of `vite.config.ts` te wijzigen (B17) —
Reden: het versiemechanisme loopt centraal via `src/config/version.ts`.

### PRC-S385-1
Status: actief
Bron: sessie 385
Besluit: `test/sessie246ConventieBibliotheekUitbreiding.test.ts`, `test/sessie248ConventieBibliotheekFrEn.test.ts` en `test/verdedigingMultiMuiderberg.test.ts` slaan `le-sef` over in de NBB/Acol standaard-uit controles (B6) —
Reden: die checks borgen de eerdere NBB/Acol-profielen, terwijl `le-sef` bewust `landy`, `verdediging-multi-muiderberg`, `sef-sterke-opening`, `roudi` en `derde-kleur-forcing` activeert.

### PRC-S385-2
Status: actief
Bron: sessie 385
Besluit: `APP_SESSION` verhoogd naar `385` (`Alpha 1.0.0-dev.385`, B17) en `CONVENTIE_CATALOGUS.md` bijgewerkt zonder `package.json` of `vite.config.ts` te wijzigen —
Reden: stabiele releaseversie en synchrone documentatie.

### PRC-S386-1
Status: actief
Bron: sessie 386
Besluit: Verouderde harde `APP_SESSION === 385`-check in `test/sessie385LeSefSysteem.test.tsx` bewust bijgewerkt naar `>= 385` en dynamische versiecontrole (B6) —
Reden: `test/version.test.ts` bewaakt het exacte sessienummer (`386`), terwijl oudere sessietests toekomstige sessies niet mogen blokkeren.

### PRC-S391-1
Status: actief
Bron: sessie 391
Besluit: `docs/bidding/CONVENTIE_CATALOGUS.md` is synchroon gehouden met de gegenereerde catalogusuitvoer —
Reden: conform de contracttest in `test/nbbRoodMultiMuiderbergSpellen.test.ts`.

### PRC-S392-1
Status: actief
Bron: sessie 392
Besluit: `customRules` op 116 (< 120) gehouden via `ruleOverrides` —
Reden: voldoet aan het modulaire budget in `sessie249ModulaireSystemenAudit.test.ts`.

### PRC-S393-1
Status: actief
Bron: sessie 393
Besluit: `customRules` op 118 (< 120) gehouden via `ruleOverrides` —
Reden: voldoet aan het modulaire budget in `sessie249ModulaireSystemenAudit.test.ts`.

### PRC-S394-1
Status: actief
Bron: sessie 394
Besluit: `FullGameBenchmarkRapport.versie` op `1` gelaten met optionele fallback bij oudere `--compare`-JSON-bestanden —
Reden: volledige backwards-compatibiliteit met bestaande benchmark-rapporten.

### PRC-S404-1
Status: actief
Bron: sessie 404
Besluit: Verouderde release-versiechecks in `test/version.test.ts` en de 33 gekoppelde sessietests (`sessie245`, `250`, `251`, `253`–`255`, `260`, `261`, `263`, `265`–`277`, `373`–`375`, `377`, `381`, `384`–`389`) bewust bijgewerkt conform Grondregel B6 van `'Alpha 1.0.0'` naar `'Alpha 1.1.0'` —
Reden: voorbereiding op `Alpha 1.1.0` op `develop` via het centrale versiepunt `src/config/version.ts` zonder wijziging aan `package.json` of release-scripts.

### PRC-S415-1
Status: actief
Bron: sessie 415
Besluit: `test/version.test.ts` en 33 oudere sessietests met vaste `Alpha 1.1.0`-versiecheck bijgewerkt naar `Alpha 1.2.0` (B6) —
Reden: geplande minor release bump naar Alpha 1.2.0 (B17); `sessie251` en `sessie373` bevatten daarnaast de geformatteerde versieregels met `APP_BUILD_DATE`.

### PRC-S415-2
Status: actief
Bron: sessie 415
Besluit: `test/sessie405ReleaseEnUpdateNotice.test.tsx` bijgewerkt voor 1.2.0-highlights, 2 categorieën / 6 items, `previousVersions: ['Alpha 1.1.0']`, update-notice vergelijking vanaf `1.1.0` en `MyBridge-tools-1.2.0.zip` (B6) —
Reden: sluit aan bij de nieuwe release-notities voor Alpha 1.2.0.

### PRC-S415-3
Status: actief
Bron: sessie 415
Besluit: `test/sessie406NetworkPanel.test.tsx` test 4 bijgewerkt (B6) —
Reden: controleert nu expliciet dat de netwerk-testknop verborgen is zonder developer-modus en zichtbaar/openbaar is mét `setDevBiddingTraceEnabled(true)` (met reset in `finally`).

### PRC-S415-4
Status: actief
Bron: sessie 415
Besluit: `src/network/*`, spel-/biedengine en release-YAML ongemoeid —
Reden: buiten scope van Sessie 415.

### PRC-S416-1
Status: actief
Bron: sessie 416
Besluit: `test/sessie406NetworkPanel.test.tsx` en `test/sessie408TokenAuth.test.tsx` bijgewerkt (B6) —
Reden: nieuwe protocol v1-statussen, altijd verzonden `lastSeq`, verwijderde `seat_claim`/testknoppen en standaard ingeklapt panel.

### PRC-S416-2
Status: actief
Bron: sessie 416
Besluit: `APP_SESSION = 416` (`test/version.test.ts`) en `sessie415` regel 54 naar `toBeGreaterThanOrEqual(415)` (B6/B17) —
Reden: consistent met alle andere sessietests.

### PRC-S417-1
Status: actief
Bron: sessie 417
Besluit: `APP_SESSION` verhoogd naar `417` (`test/version.test.ts` bijgewerkt, B17) —
Reden: vaste sessie-administratie.

### PRC-S418-1
Status: actief
Bron: sessie 418
Besluit: `APP_SESSION` verhoogd naar `418` (`test/version.test.ts` bijgewerkt, B17) —
Reden: vaste sessie-administratie.

### PRC-S419-1
Status: actief
Bron: sessie 419
Besluit: `APP_SESSION` verhoogd naar `419` (`test/version.test.ts` bijgewerkt, B17) —
Reden: vaste sessie-administratie.

### PRC-S419-2
Status: actief
Bron: sessie 419
Besluit: `test/readme-locales.test.ts` bewust verwijderd (B6) —
Reden: `README.md`, `README.en.md` en `README.fr.md` zijn handmatig verwijderd omdat ze buiten AI Studio worden onderhouden.

### PRC-S420-1
Status: actief
Bron: sessie 420
Besluit: `APP_SESSION` verhoogd naar `420` (`test/version.test.ts` bijgewerkt, B17) —
Reden: vaste sessie-administratie.

### PRC-S421-1
Status: actief
Bron: sessie 421
Besluit: `APP_SESSION` verhoogd naar `421` (`test/version.test.ts` bijgewerkt, B17) —
Reden: vaste sessie-administratie.

### PRC-S422-1
Status: actief
Bron: sessie 422
Besluit: `APP_SESSION` verhoogd naar `422` (`test/version.test.ts` bijgewerkt, B17) —
Reden: vaste sessie-administratie.

### PRC-S423-1
Status: actief
Bron: sessie 423
Besluit: `APP_SESSION` verhoogd naar `423` (`test/version.test.ts` bijgewerkt, B17) —
Reden: vaste sessie-administratie.

### PRC-S424-1
Status: actief
Bron: sessie 424
Besluit: `APP_SESSION` verhoogd naar `424` (`test/version.test.ts` bijgewerkt, B17) —
Reden: vaste sessie-administratie.

### PRC-S425-1
Status: actief
Bron: sessie 425
Besluit: `APP_SESSION` verhoogd naar `425` (`test/version.test.ts` bijgewerkt, B17) —
Reden: vaste sessie-administratie.

### PRC-S426-1
Status: actief
Bron: sessie 426
Besluit: `APP_SESSION` verhoogd naar `426` (`test/version.test.ts` bijgewerkt, B17) —
Reden: vaste sessie-administratie.

### PRC-S427-1
Status: actief
Bron: sessie 427
Besluit: `APP_SESSION` verhoogd naar `427` (`test/version.test.ts` bijgewerkt, B17) —
Reden: vaste sessie-administratie.

### PRC-S428-1
Status: actief
Bron: sessie 428
Besluit: `APP_SESSION` verhoogd naar `428` (`test/version.test.ts` bijgewerkt, B17) —
Reden: vaste sessie-administratie.

### PRC-S429-1
Status: actief
Bron: sessie 429
Besluit: `APP_SESSION` verhoogd naar `429` (`test/version.test.ts` bijgewerkt, B17) —
Reden: vaste sessie-administratie.

### PRC-S430-1
Status: actief
Bron: sessie 430
Besluit: `APP_SESSION` verhoogd naar `430` (`test/version.test.ts` bijgewerkt, B17) —
Reden: vaste sessie-administratie.

### PRC-S431-1
Status: actief
Bron: sessie 431
Besluit: Bewuste update van zeven bestaande TD-testbestanden (`sessie273`, `sessie421`, `sessie426`, `sessie428`, `sessie428PairsAutoSync`, `sessie429`, `sessie431TdAccessBoardsExports`, B6) van `adminKey`/`X-Admin-Key` naar `tdToken`/`Authorization: Bearer` met `initialTdToken` en typefoutcorrectie `AHBV` → `AHVB` (Aas-Heer-Vrouw-Boer) in `sessie431TdAuthAndBoards.test.tsx` —
Reden: `X-Admin-Key` is bewust uit de frontend verwijderd; URL-stripping- en publieke `/player-seat`-checks bleven onaangetast.

### PRC-S432-1
Status: actief
Bron: sessie 432
Besluit: Bewuste update van `test/sessie406NetworkPanel.test.tsx` (test 4) en `test/sessie415DevNetwerkEnRelease120.test.tsx` (sectie 1, B6) —
Reden: beide tests verwachtten nog de verwijderde `network-test-toggle-btn` en `initieleNetworkPanelOpen`-modal op het hoofdscherm.

### PRC-S432-2
Status: actief
Bron: sessie 432
Besluit: `APP_SESSION = 432` (`2026-12-23`, B17) —
Reden: sessie-administratie.

### PRC-S433-1
Status: actief
Bron: sessie 433
Besluit: `src/network/protocol.ts` blijft ongewijzigd gelijk aan de backend; frontend-only types staan in `src/network/clientTypes.ts` —
Reden: directe sync zonder drift.

### PRC-S433-2
Status: actief
Bron: sessie 433
Besluit: Claim-tests in `test/sessie433VervolgLiveTableUx.test.tsx` (B6) bijgewerkt naar `claim_proposed`, `explanation` en `claim_response` zonder `claimId` —
Reden: exact backend-contract.

### PRC-S433-3
Status: actief
Bron: sessie 433
Besluit: `APP_SESSION = 433` (`2026-12-24`, B17) —
Reden: sessie-administratie.

### PRC-S434-1
Status: actief
Bron: sessie 434
Besluit: Challenge-endpoints worden uitsluitend via publieke `GET`/`POST` zonder `ADMIN_KEY` aangeroepen; `tdWorkerUrl` / `VITE_TABLES_WORKER_URL` is bron voor `<WORKER_URL>` —
Reden: veiligheid en bestaande configuratie.

### PRC-S434-2
Status: actief
Bron: sessie 434
Besluit: `APP_SESSION = 434` (`2026-12-26`, B17) —
Reden: sessie-administratie.

### PRC-S435-1
Status: actief
Bron: sessie 435
Besluit: `APP_SESSION = 435` (`2026-12-27`, B17) —
Reden: sessie-administratie.

### PRC-S436-1
Status: actief
Bron: sessie 436
Besluit: `APP_SESSION = 436` (`2026-12-27`, B17) —
Reden: sessie-administratie.

### PRC-S437-1
Status: actief
Bron: sessie 437
Besluit: `test/sessie426TdSetup.test.tsx` isoleert `VITE_TABLES_WORKER_URL` met `vi.stubEnv('', ...)` in de missing-worker-URL-test (B6) —
Reden: door directe `import.meta.env`-toegang laadt Vitest nu lokaal `.env.local` in, wat de ontbrekende-URL-situatie anders maskeert.

### PRC-S437-2
Status: actief
Bron: sessie 437
Besluit: `APP_SESSION = 437` (`2026-12-27`, B17) —
Reden: vervolg binnen dezelfde sessie.

### PRC-S438-1
Status: actief
Bron: sessie 438
Besluit: `APP_SESSION = 438` (`2026-12-27`, B17) —
Reden: sessie-administratie.

### PRC-S439-1
Status: actief
Bron: sessie 439
Besluit: `APP_SESSION = 439` (`2026-12-27`, B17) —
Reden: sessie-administratie.

### PRC-S440-1
Status: actief
Bron: sessie 440
Besluit: `APP_SESSION = 440` (`2026-12-28`, B17) —
Reden: sessie-administratie.

### PRC-S441-1
Status: actief
Bron: sessie 441
Besluit: `APP_SESSION = 441` (`2026-12-28`, B17) —
Reden: sessie-administratie.

### PRC-S442-1
Status: actief
Bron: sessie 442
Besluit: `APP_SESSION = 442` (`2026-12-28`, B17) —
Reden: sessie-administratie.

### PRC-S443-1
Status: actief
Bron: sessie 443
Besluit: `APP_SESSION = 443` (`2026-12-28`, B17) —
Reden: sessie-administratie.

### PRC-S444-1
Status: actief
Bron: sessie 444
Besluit: `APP_SESSION = 444` (`2026-12-28`, B17) —
Reden: sessie-administratie.

### PRC-S445-1
Status: actief
Bron: sessie 445
Besluit: `APP_SESSION = 445` (`2026-12-28`, B17) —
Reden: sessie-administratie.

### PRC-S446-1
Status: actief
Bron: sessie 446
Besluit: `APP_SESSION = 446` (`2026-12-28`, B17) —
Reden: sessie-administratie.

### PRC-S447-1
Status: actief
Bron: sessie 447
Besluit: `APP_SESSION = 447` (`2026-12-28`, B17) —
Reden: sessie-administratie.

### PRC-S448-1
Status: actief
Bron: sessie 448
Besluit: `APP_SESSION = 448` (`2026-12-28`, B17) —
Reden: sessie-administratie.

### PRC-S449-1
Status: actief
Bron: sessie 449
Besluit: `APP_SESSION = 449` (`2026-12-28`, B17) —
Reden: sessie-administratie.

### PRC-S450-1
Status: actief
Bron: sessie 450
Besluit: Verouderde asserties op `footer-td-dashboard-btn` in `test/sessie432DdCacheAndNetworkCleanup.test.tsx`, `test/sessie415DevNetwerkEnRelease120.test.tsx` en `test/sessie406NetworkPanel.test.tsx` bijgewerkt naar `.not.toContain(...)` (B6) —
Reden: de footer-TD-knop is in Sessie 450 bewust verwijderd.

### PRC-S457-1
Status: actief
Bron: sessie 457
Besluit: De centrale JSON-export bundelt alle `mybridge_*`-sleutels behalve de twee back-upmetadata-sleutels (`mybridge_last_backup_at`, `mybridge_backup_snoozed_until`) met `schemaVersion` en `exportedAt` —
Reden: import zet alle lokale voorkeuren, tokens en het adresboek veilig terug zonder back-upmeta te overschrijven.

### PRC-S459-1
Status: actief
Bron: sessie 459
Besluit: Bestaande tests in `test/sessie458OnlineBoardsPayload.test.tsx` zijn bewust aangepast van de oude `{ boards, pbn }` aanname naar `{ source, count, pbnText, ddResults? }` en `StoredBoards` responsverwerking —
Reden: in Sessie 458 ontbrak de Worker-broncode; in Sessie 459 is het exacte `tournamentDo.ts`-contract aangeleverd (B6).

### PRC-S461-1
Status: actief
Bron: sessie 461
Besluit: De weergave-assertie in `test/sessie460ByTdTrioAndSubstitute.test.tsx` voor `formatTdAddressBookPairLabel` is bewust bijgewerkt van `'Anna Jansen & Ben Pieters / Cora Smit'` naar `'Anna Jansen · Ben Pieters · Cora Smit'` —
Reden: het driemanschap is een pool van drie gelijkwaardige spelers en mag geen vaste `"B / C"`-koppeling suggereren (B6).

### PRC-S468-1
Status: actief
Bron: sessie 468
Besluit: Test 4 in `test/sessie435TdSetupEnDdPbn.test.tsx` verwijderd (B6) —
Reden: `saveMovementAndRefresh` is bewust als ongebruikte legacy-helper verwijderd.

### PRC-S472-1
Status: actief
Bron: sessie 472
Besluit: Test 9 in `test/sessie471SuperadminEnLinkDistributie.test.tsx` is bewust bijgewerkt (Protocol B6.3) —
Reden: de gebruiker heeft in Sessie 472 expliciet de nieuwe tekst `"Wachtwoord vergeten? Neem contact op met de beheerder voor een nieuwe code."` voorgeschreven in plaats van `"superadmin"`.

### PRC-S521-1
Status: actief
Bron: sessie 521
Besluit: Werk de 2 aantoonbaar verouderde assertions in `sessie453TdSteps567.test.tsx` en `sessie445TableChat.test.tsx` bij conform `B6` —
Reden: de implementatie volgt bewust het nieuwere backendcontract (`board` i.p.v. `boardNo`) en het read-only behoud van TD-chatgeschiedenis (Sessie 484).
<!-- END GENERATED DECISIONS -->

