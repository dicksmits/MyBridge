# MyBridge — Toekomstvisie en Strategische Roadmap

> Dit document vormt de strategische en architecturale langetermijnvisie voor MyBridge. Het brengt de openstaande wensen, uitbreidingen en technische uitdagingen samen in een logische, gefaseerde routekaart om te voorkomen dat het project verzandt in monotoon werk of ad-hoc beslissingen.

---

## 1. Inleiding en Kader

MyBridge is uitgegroeid van een fundamentele engine naar een geavanceerd bridgeplatform met spelverloop, scoring, toernooimodules, DDS-analyse en een modulaire `responseTree`-biedmotor. Nu de basis en de eerste serie verdedigende conventies staan, is het tijd om de horizon te verbreden. 

Om de ontwikkeling behapbaar, afwisselend en doelgericht te houden, hanteren we vanaf heden een aantal vaste principes:

- **Afwisseling in type werk:** Om de eentonigheid van conventie-programmering te breken, plannen we educatieve conventie-blokken in reeksen van maximaal 5 opeenvolgende sessies, afgewisseld met UI-, import/export- of netwerktaken.
- **Architecturale consistentie:** Elke uitbreiding (zoals eigen biedsystemen of netwerkspel) bouwt voort op de bestaande TypeScript- en module-architectuur.
- **Gebruiker centraal:** Zowel de serieuze wedstrijdspeler als de lerende bridger moet in haar/zijn behoeften worden bediend (strikte wedstrijdmodus versus educatieve training).
- **Verplichte i18n-ontwikkelregel (vanaf Sessie 133):** *Alle nieuwe UI-componenten, foutmeldingen en JSON-biedregels moeten verplicht via `t(...)`, `bridgeFormat` en meertalige schema-velden lopen; geen nieuwe hardcoded Nederlandse strings in JSX of engine-code.*

---

## 2. Strategische Domeinen

De wensen zijn gegroepeerd in vier hoofddomeinen die elkaar opvolgen en aanvullen:

### Domein A: Educatie, Conventies & Biedsysteembeheer

Het leren van conventies en lesbrieven is cruciaal voor de educatieve waarde van MyBridge, maar het programmeren hiervan is monotoon. 

- **Conventie-cadans:** We beperken opeenvolgende conventie-sessies tot maximaal 5 per blok. Daarna schakelen we bewust over naar UI- of toernooitaken.
- **Biedsysteembeheer & Configuratie:** We stappen af van hardcoded systeemopties. Via het **Biedsystemen-scherm** moet de speler per systeem (bijv. *Biedermeier Rood* of *Acol*) specifiek kunnen finetunen welke conventies aan- of uitstaan (bijv. DONT inschakelen en Multi-Landy uitschakelen).
- **Eigen Systeemdefinitie & Sterke Klaveren:** Naast standaardnatuurlijke systemen (inclusief een robuust *Sterke Klaveren*-systeem) komt er een mechanisme en onderhoudsscherm om volledig eigen biedsystemen te definiëren en op te slaan.

### Domein B: Data-interoperabiliteit & Analyse

Bridge leeft bij de gratie van uitwisselbare data en historische analyse.

- **PBN-export & -import:** De PBN-export vanuit het Kaartenscherm wordt verrijkt zodat het volledige biedverloop en spelverloop correct en volgens standaard worden weggeschreven. Daarnaast wordt breder onderzoek gedaan naar importers/exporters voor bestandsformaten zoals `.lin` (Bridge Base Online), `.dlm` en `.rrs`.
- **Stroomlijnen Kaartenscherm:** De Kaartentafel wordt verder geoptimaliseerd voor post-mortemanalyse, naspelen en het direct raadplegen van DDS-optimaalresultaten.
- **Historische Toernooien naspelen ("Meespelen"):** De mogelijkheid om complete, reeds gespeelde toernooien (inclusief echte frequentiestaten en spellen) in te laden en als het ware 'na te spelen' tegen de feitelijke resultaten, verrijkt met educatief commentaar, afspeelhints en aanbevolen biedverloop. Dit sluit aan op de distributie en bundeling van toernooipakketten.

### Domein C: Multiplayer, Systeemkaarten & UI-Ergonomie

Niet elke partij is een solo-oefening; bridge is een sociaal en interactief spel.

- **Systeemkaarten aan de tafel:** In een omgeving met een mix van mensen en robots moeten spelers laagdrempelig de systeemkaart van hun tegenstanders of partner kunnen inzien — bijvoorbeeld door op een badge te klikken of via contextuele uitleg (alert-uitleg) door op een bod te klikken.
- **Netwerkveiligheid & Multiplayer:** Spelen in een netwerk met meerdere mensen, robots en tafels vraagt een robuuste client-server architectuur. De nadruk ligt op *netwerksafe* opereren: geen bufferoverflows of kwetsbaarheden, en strikte anti-cheatmechanismen bij online vergelijking.
- **Multiplatform & Responsiveness:** Om het bereik te vergroten wordt onderzocht hoe de UI kan worden gestroomlijnd voor tablets en smartphones, zodat het spel ook onderweg comfortabel speelbaar is.

### Domein D: Competitie- en Spelvormen

Flexibiliteit in hoe je wilt spelen: van trainingssessie tot harde competitie.

- **Toernooifuncties & Viertallen:** Verdere uitbreiding van de toernooiorchestratie (Swiss, Round Robin, paren- en viertallenschema's, rondes, live-tussenstanden en verfijnde parenschema's). Viertallenwedstrijden krijgen een volwaardige Open/Closed-kamer vergelijking (Cross-IMP / Butler aggregatie).
- **Dubbele Modus (Wedstrijd vs. Training):** Een heldere scheiding (of instelbare modus) tussen *strikte wedstrijdmodus* (geen hulpmiddelen, geen undo, officiële scoring) en *training/learning* (met opties om slagen terug te nemen, hints te krijgen en biedverlopen te analyseren).

---

## 3. De Strategische Routekaart (Fasering)

Om deze visie te realiseren zonder vast te lopen, hanteren we een cyclische route van afwisselende fasen. Statusregels: ✅ klaar, ◐ deels, ⬜ open; het sessiebereik verwijst naar `docs/log/SESSIONS.md`.

**Fase 1: Fundament & Educatieve Blokken** — ✅ verdedigende conventies (sessie 75–79), ✅ NBB-lesbrief Groen 1 (sessie 89), ✅ Hand Composer (sessie 90–92); ▶ doorlopend: bied-AI en afspel-AI verder ontwikkelen

- Afronden van de lopende serie verdedigende conventies (Lebensohl, zwakke twee storingen) — *maximaal 5 sessies achter elkaar*. **Afgerond in sessie 75–79.**
- Verdere "educatie" van biedmotor en afspel AI:
  - Het doorontwikkelen van de biedmotor voor geavanceerde biedsystemen en correcties. 
    Hiervoor is een manier om te traceren waarom biedbeslissingen gedaan zijn cruciaal.
  - Het trainen en verrijken van de afspel-AI en beslisbomenen het maken van speelplannen, zodat robots en analyses nog realistischer en menselijker opereren in de Kaartentafel.
    Hiervoor is een manier om te traceren waarom afspeelbeslissingen gedaan zijn cruciaal
    Ontwerp en uitvoering gestart: zie docs/architecture/TRACING ARCHITECTURE
- Mens en 3 robots vergelijken met 4 robots

**Fase 2: Data-integriteit & Kaartenscherm Verrijking** — ◐ basis klaar (sessie 80–82: PBN-export, importers `.lin`/`.dlm`/`.rrs`, Kaartenscherm als analysehub); aanvullend ✅ claim-logica en DDS-adjudicatie (sessie 88). Open: PBN-export verder verrijken, slagenverloop en DDS-labels op de Kaartentafel (zie `TODO_UI.md`)

- Volledige PBN-export (bied- en spelverloop), importer-onderzoek (`.lin`, `.dlm`, `.rrs`) en het stroomlijnen van het Kaartenscherm voor analyse.

**Fase 3: Biedsysteembeheer & Systeemkaarten UI** — ⬜ nog niet gestart (de nieuwe conventiestructuur is nog niet gekoppeld aan het Biedsystemen-scherm)

- Het Biedsystemen-scherm koppelen aan de `responseTree`-conventies, instelbaarheid per systeem (zoals DONT vs Multi-Landy), en het inzien van systeemkaarten aan de speeltafel.

- **Open vragen** (eerst uitzoeken, daarna in een aantal series uitvoeren; oorspronkelijke wens van 2026-11-08):

  - Welke biedsystemen worden gebundeld, en hoe past de speler ze aan (met conventies)?
  - Welk systeem spelen de OW-robots?
  - Hoe brengt een menselijke speler zijn systeemkaart naar MyBridge, en waar wordt die opgeslagen?
  - Hoe werkt het bij een mix van mensen en robots, en bij een toernooi met bijvoorbeeld 6 tafels?
  - Hoe en wanneer mag een speler de systeemkaart van een andere speler (mens of robot) opvragen (WBF Law)?

**Fase 4: Geavanceerde Competitievormen & Historische Toernooien** — ◐ Meespelen met historisch toernooi ✅ (sessie 83–87); Toernooi-import `.rrs`, `.pbn` (`[ScoreTable]`) en `.lin` ✅ (sessie 131); Loopschema-Importer (NBB + JSON) ✅ (sessie 132); basis Swiss, Round Robin, Mitchell en Howell staat sinds sessie 20–27; viertallenmodus, uitbreiding schema's en dubbele modus (wedstrijd/training) ⬜

- **Viertallenmodus, uitbreiding toernooischema's, en de 'Meespelen met historisch toernooi'-functionaliteit.**

- **Toernooi-import uitbreiden naar `.rrs`, `.pbn` en `.lin`** — ✅ **Afgerond in sessie 131.**

  * Type: Functionele uitbreiding (Parser & Import)
  * Gerealiseerd: Uniforme resultatendetectie (`heeftResultaten`) voor `.rrs`, `.pbn` (inclusief `[ScoreTable]`, `%`-directives, `#`-tag-overerving en `[North]`/`[South]`/`[East]`/`[West]`-spelersnamen) en `.lin` (`rs|`, `mc|`, `sc|`, contract/leider/scoreberekening conform WBF Law 77), automatische conversie van zaalresultaten naar frequentiestaten (WBF Law 78A), een logisch import-keuzescherm (Scenario 1 direct naar Speeltafel, Scenario 2 keuze tussen Toernooischerm en Speeltafel) en weergave van zaalresultaten per tafel in het Toernooischerm.

- **Loopschema-Importer (NBB-rekenprogramma formaat + JSON)** — ✅ **Afgerond in sessie 132.**

  - Standaardschema’s (Howell, Mitchell, Multiplex NBB ’93) worden als gestructureerde data meegeleverd en zijn converteerbaar naar `LoopschemaData`.

  - Gebruikers kunnen eigen clubschema’s inladen via zowel het compacte NBB-tekstformaat (`paren tafels ronden spelgroepen type`, gevolgd door `NZ-OW Groep` per ronde en optioneel `Qf`/`Qo` metadata), uitgeschreven NBB-tabelexports (`Ronde` / `Tafel` / `NZ` / `OW` / `Spellen`) als via `.json`-export/import.

  - Geïmporteerde schema’s worden direct in het Toernooischerm getoond inclusief persoonlijk paar-loopbriefje per ronde (`genereerPaarLoopbriefje`).

**Fase 5: Netwerkarchitectuur & Multiplatform** — ⬜

- Netwerksafe multiplayer en tablet/smartphone UI-optimalisatie.

**Fase 6: Platform, Distributie, Branding & Juridische Integratie** — ⬜

1. **Distributie & Content Ecosystem:**

   - Realiseren van een robuust ecosysteem voor het dynamisch downloaden, beheren en importeren van externe toernooipakketten en spelinformatie.

   - Naadloze ondersteuning voor het inladen van externe bronnen en simultaanbestanden (zoals `.rrs` archieven uit simulatiedossiers en BBO-wedstrijdlogs).

2. **Juridische & Compliance Kader:**

   - Vaststellen van richtlijnen rondom fair use, databronnen en auteursrecht (waarbij de applicatie fungeert als een veilige import- en analysetool voor door de gebruiker zelf aangeleverde of openbaar toegankelijke bridge-data).

   - Waarborgen dat externe toernooigegevens en commentaren (zoals Franstalige toelichtingen) correct en compliant binnen de trainingsomgeving worden verwerkt.

   - Besluit (eerder genoteerd als bug op 2026-10-26): bundel géén toernooidata uit de RRS-simultaanbibliotheek (Ko Vijn), alleen de importer. Pas relevant bij distributie.

3. **Visuele Identiteit & Branding:**

   - Ontwikkelen van een professionele huisstijl inclusief logo's, herkenbare scherm-achtergonden (zoals traditionele viltkleuren en moderne thema's) en een consistente look-and-feel voor zowel desktop als mobiele varianten.

4. **Internationalisering (i18n):** — ◐ **Fundament gelegd in sessie 133** (`src/i18n/`, `src/i18n/bridgeFormat.ts`, meertalige `BiedTekstVeld` & `resolveBiedTekst` in `biddingSchema.ts`).

   - Inrichten van een flexibele vertaalstructuur voor de gebruikersinterface en het bridge-jargon (`OndersteundeTaal = 'nl' | 'en' | 'fr'`, `t(key, params?, taal?)`, `useTranslation` en fallback naar `'nl'`).

   - Taalafhankelijke bridge-notatieformatters (`formatHonneur`, `formatKaart`, `formatBod`, `formatWindrichting`) voor NL (`H/V/B`, `1SA/D/RD`, `N/O/Z/W`), EN (`K/Q/J`, `1NT/X/XX`, `N/E/S/W`) en FR (`R/D/V`, `1SA/X/XX`, `N/E/S/O`).

   - Ondersteuning voor meertalige bridge-commentaren, JSON-biedregels (`{ nl, en?, fr? }`) en toernooiteksten (waaronder Nederlands, Frans en Engels), passend bij internationale simultaanwedstrijden.
   - **Vaste ontwikkelregel:** *Alle nieuwe UI-componenten, foutmeldingen en JSON-biedregels moeten verplicht via `t(...)`, `bridgeFormat` en meertalige schema-velden lopen; geen nieuwe hardcoded Nederlandse strings in JSX of engine-code.*

5. ###### Externe Uitslagen & Bondskoppelingen via Verrijkte PBN

         *Architectuurbesluit (vervangt interne TournamentSourcePlugin)*
* **Besluit:** Geen land- of bondspecifieke scrapers, browser-CORS-proxies of `TournamentSourcePlugin`-interface binnen de MyBridge-kern.
* **Aanpak:** Externe bronnen (zoals de NBB Uitslagenservice, EBU of ACBL) worden ontsloten via losse, buiten de web-app staande hulpprogramma's/scripts die brongegevens omzetten naar een **verrijkte PBN** (met standaard speltags, spelerstags `[North]`/`[South]`/`[East]`/`[West]` en een `[ScoreTable]`-sectie per spel).
* **Koppeling met MyBridge:** De PBN-importer (`src/engine/pbn.ts` & `analyseerEnParseImportBestand`, afgerond in Sessie 131) verwerkt deze verrijkte PBN's rechtstreeks naar `HistoricalTournament` voor zowel het Toernooischerm als de Speeltafel en Tracing-analyse.

---

## 

## Architectuur & Subvisies

Gedetailleerde ontwerpkeuzes en gefaseerde uitwerkingen per domein zijn vastgelegd in `docs/architecture/`:

* **Kernarchitectuur, Afspel & Spelregels**

  * [`Architectuur - Afspel en AI.md`](docs/architecture/Architectuur%20-%20Afspel%20en%20AI.md) — Ontwerp voor afspel-AI en kaartspelengine.
  * [`architectuur_deel_2_md.md`](docs/architecture/architectuur_deel_2_md.md) — Vervolg op de hoofdarchitectuur.
  * [`architectuur_document_module_3_bied_dsl_tactiek.md`](docs/architecture/architectuur_document_module_3_bied_dsl_tactiek.md) — Bied-DSL en tactische biedmodule.
  * [`WBF-2017LawsofDuplicateBridge.pdf`](docs/architecture/WBF-2017LawsofDuplicateBridge.pdf) — Officiële WBF-spelregels (referentie).

* **Biedsystemen (JSON-engine, opslag buiten dev-tree & 5-fasen systeemkaart)** — *Afgerond (Sessie 128–130)*; **Modulaire Eigen Conventies via JSON (Fase 1–3: Schema/Validator/Evaluator, Beheer-UI/Opslag, Voorbeeld-bibliotheek & Test-Sandbox)** — ✅ *Afgerond (Sessie 378–380, richting Alpha 1.1.0)*

  * [`MODULAIRE_CONVENTIES_JSON.md`](docs/architecture/MODULAIRE_CONVENTIES_JSON.md) — Volledige specificatie van het JSON-schema, de drietalige validator, persistente opslag, beheer-UI, voorbeeld-bibliotheek en live sandbox.
  * [`bidding_systems_in_mybridge.md`](docs/architecture/BIDDINGSYSTEMS%20ARCHITECTURE/bidding_systems_in_mybridge.md) — Overzicht van biedsystemen in MyBridge.
  * [`biddingsystems_project.md`](docs/architecture/BIDDINGSYSTEMS%20ARCHITECTURE/biddingsystems_project.md) — Projectopzet subproject Biedsystemen.
  * [`architectuur_en_designimpact_eigen_biedsystemen_biedsysteem_scherm_fase_7_8.md`](docs/architecture/BIDDINGSYSTEMS%20ARCHITECTURE/architectuur_en_designimpact_eigen_biedsystemen_biedsysteem_scherm_fase_7_8.md) — Architectuur en UI-ontwerp voor eigen biedsystemen en NZ/OW-scheiding (Fase 7 & 8).
  * [`AUDIT_BIEDREGELS.md`](docs/architecture/BIDDINGSYSTEMS%20ARCHITECTURE/AUDIT_BIEDREGELS.md) — Audit en verificatie van biedregels.
  * [`docs/bidding/bridgetv-systeem.md`](docs/bidding/bridgetv-systeem.md) — Analyse en distributieplan voor het BridgeTV-systeem (Simon de Wijs & Tim Verbeek).

* **Tracing & Biedanalyse (`Inspection & Traceability Suite`)** — *Geïntegreerd in JSON-biedengine*

  * [`Inspection & tracability suite.md`](docs/architecture/TRACING_ARCHITECTURE/Inspection%20%26%20tracability%20suite.md) — Hoofdvisie voor inspectie en traceerbaarheid.
  * [`TRACING_ARCHITECTURE 1.md`](docs/architecture/TRACING_ARCHITECTURE/TRACING_ARCHITECTURE%201.md) — Architectuur voor `BiddingTrace`, hand-evaluatie en regelmatching.
  * [`CARDPLAY_TRACING_ARCHITECTURE 1.md`](docs/architecture/TRACING_ARCHITECTURE/CARDPLAY_TRACING_ARCHITECTURE%201.md) — Tracing-architectuur voor het afspel.

* **Toernooien, Verrijkte PBN & Wedstrijdleider** — *Toekomstvisie (na Sessie 132)*

  * [`specificatie_verrijkte_pbn_voor_externe_hulpprogramma_s.md`](docs/architecture/TOERNOOIEN/specificatie_verrijkte_pbn_voor_externe_hulpprogramma_s.md) — Contract voor externe scripts/hulpprogramma's die NBB/bondsuitslagen als verrijkte PBN aanleveren.
  * [`architectuurvisie_loopschema_s_paar_perspectief_toernooiregelaar.md`](docs/architecture/TOERNOOIEN/architectuurvisie_loopschema_s_paar_perspectief_toernooiregelaar.md) — Datamodel voor statische/dynamische schema's en paar-rotatie (NZ ↔ OW).
  * [`projectschets_fasering_toernooiregelaar_geavanceerde_bewegingen.md`](docs/architecture/TOERNOOIEN/projectschets_fasering_toernooiregelaar_geavanceerde_bewegingen.md) — Gefaseerd implementatieplan richting volwaardige toernooiregelaar.
