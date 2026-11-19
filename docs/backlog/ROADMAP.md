# MyBridge — Toekomstvisie en Strategische Roadmap

> Dit document vormt de strategische en architecturale langetermijnvisie voor MyBridge. Het brengt de openstaande wensen, uitbreidingen en technische uitdagingen samen in een logische, gefaseerde routekaart om te voorkomen dat het project verzandt in monotoon werk of ad-hoc beslissingen.

---

## 1. Inleiding en Kader

MyBridge is uitgegroeid van een fundamentele engine naar een geavanceerd client-side bridgeplatform (100% browser-gebaseerd, zonder benodigde rekencapaciteit op een server) met spelverloop, scoring, toernooimodules, DDS-analyse en een modulaire `responseTree`-biedmotor[cite: 3]. Nu de basis, meertalige biedschema's en de eerste serie verdedigende conventies staan, verbreden we de horizon[cite: 3].

Om de ontwikkeling behapbaar, afwisselend en doelgericht te houden, hanteren we vanaf heden een aantal vaste principes:

- **Afwisseling in type werk:** Om de eentonigheid van conventie-programmering te breken, plannen we educatieve conventie-blokken in reeksen van maximaal 5 opeenvolgende sessies, afgewisseld met UI-, import/export- of netwerktaken[cite: 3].
- **Architecturale consistentie:** Elke uitbreiding (zoals eigen biedsystemen of netwerkspel) bouwt voort op de bestaande TypeScript- en module-architectuur[cite: 3].
- **Gebruiker centraal:** Zowel de serieuze wedstrijdspeler als de lerende bridger moet in haar/zijn behoeften worden bediend (strikte wedstrijdmodus versus educatieve training)[cite: 3].
- **Verplichte i18n-ontwikkelregel (vanaf Sessie 133):** *Alle nieuwe UI-componenten, foutmeldingen en JSON-biedregels moeten verplicht via `t(...)`, `bridgeFormat` en meertalige schema-velden lopen; geen nieuwe hardcoded Nederlandse strings in JSX of engine-code[cite: 3].*
- **Release- & Open-Source-discipline:** Stabiele releases lopen via de `main`-branch (met versietags en geautomatiseerde builds); dagelijkse ontwikkeling vindt plaats op `dev` (zie `RELEASE.md`).

---

## 2. Strategische Domeinen

De wensen zijn gegroepeerd in vier hoofddomeinen die elkaar opvolgen en aanvullen[cite: 3]:

### Domein A: Educatie, Conventies & Biedsysteembeheer

Het leren van conventies en lesbrieven is cruciaal voor de educatieve waarde van MyBridge, maar het programmeren hiervan is monotoon[cite: 3].

- **Conventie-cadans:** We beperken opeenvolgende conventie-sessies tot maximaal 5 per blok. Daarna schakelen we bewust over naar UI- of toernooitaken[cite: 3].
- **Biedsysteembeheer & Configuratie:** We stappen af van hardcoded systeemopties. Via het **Biedsystemen-scherm** moet de speler per systeem (bijv. *Biedermeier Rood*, *Acol* of *Modern Standard Precision*) specifiek kunnen finetunen welke conventies aan- of uitstaan (bijv. DONT inschakelen en Multi-Landy uitschakelen)[cite: 3].
- **Eigen Systeemdefinitie & Sterke Klaveren:** Naast standaardnatuurlijke systemen (inclusief een robuust *Sterke Klaveren*-systeem met erkenning voor C.C. Wei) komt er een mechanisme en onderhoudsscherm om volledig eigen biedsystemen te definiëren en op te slaan[cite: 3].

### Domein B: Data-interoperabiliteit & Analyse

Bridge leeft bij de gratie van uitwisselbare data en historische analyse[cite: 3].

- **Volledige Bestandsondersteuning (`.pbn`, `.lin`, `.rrs`, `.dlm`):** Naast verrijkte PBN-export (met correct chronologisch slagenverloop en biedverloop) en imports voor `.rrs`, `.pbn` en `.lin`, ondersteunt MyBridge ook het officiële Jannersten **Duplimate `.dlm`-formaat** (`[Document]` met 26-letter kaartcodering)[cite: 3].
- **Stroomlijnen Kaartenscherm, DDS & Spelgeschiedenis:** De Kaartentafel wordt verder geoptimaliseerd voor post-mortemanalyse, betrouwbare realtime DDS-prognoses tijdens het afspel, naspelen en een lokale **Spelgeschiedenis (Hand History)** met 1-klik debug-export.
- **Historische Toernooien naspelen ("Meespelen") & Lokale Bibliotheek:** Complete, reeds gespeelde toernooien (inclusief echte frequentiestaten en het archief van Ko Vijn) inladen en spoilervrij naspelen tegen de feitelijke zaalresultaten, verrijkt met RRS-aanbevelingen (biedverloop, uitkomst, maximaal resultaat/par en commentaar)[cite: 3].

### Domein C: Multiplayer, Systeemkaarten & UI-Ergonomie

Niet elke partij is een solo-oefening; bridge is een sociaal en interactief spel[cite: 3].

- **Systeemkaarten aan de tafel:** In een omgeving met een mix van mensen en robots moeten spelers laagdrempelig de systeemkaart van hun tegenstanders of partner kunnen inzien — bijvoorbeeld door op een badge te klikken of via contextuele uitleg (alert-uitleg) door op een bod te klikken[cite: 3].
- **Netwerkveiligheid, Multiplayer & Biedbox-reglement (STOP-kaart):** Spelen in een netwerk met meerdere mensen, robots en tafels vraagt een robuuste client-server architectuur met strikte anti-cheatmechanismen[cite: 3]. Conform het Biedbox-reglement en WBF Law 73 wordt in singleplayer géén STOP-kaart afgedwongen, maar in multiplayer (wedstrijdmodus) bij een sprongbod automatisch een verplichte denktijdpauze (ca. 8–10 sec.) ingesteld wanneer de linkerbuurman een menselijke speler is.
- **Multiplatform & Responsiveness:** Om het bereik te vergroten wordt de UI gestroomlijnd voor tablets en smartphones, zodat het spel ook onderweg comfortabel speelbaar is[cite: 3].

### Domein D: Competitie- en Spelvormen

Flexibiliteit in hoe je wilt spelen: van trainingssessie tot harde competitie[cite: 3].

- **Toernooifuncties, Butler & Viertallen:** Verdere uitbreiding van de toernooiorchestratie (Swiss, Round Robin, paren- en viertallenschema's, rondes, live-tussenstanden en verfijnde parenschema's)[cite: 3]. Naast Matchpoints (%) biedt het toernooischerm zowel **Butler-telling** (IMP-vergelijking t.o.v. de datumscore over zaalresultaten) als een volwaardige **Viertallenmodus** met Open/Gesloten-kamer vergelijking (IMP)[cite: 3].
- **Dubbele Modus (Wedstrijd vs. Training):** Een heldere scheiding (of instelbare modus) tussen *strikte wedstrijdmodus* (geen hulpmiddelen, geen undo, officiële scoring) en *training/learning* (met opties om slagen terug te nemen, hints te krijgen en biedverlopen te analyseren)[cite: 3].

---

## 3. De Strategische Routekaart (Fasering)

Om deze visie te realiseren zonder vast te lopen, hanteren we een cyclische route van afwisselende fasen[cite: 3]. Statusregels: ✅ klaar, ◐ deels, ⬜ open; het sessiebereik verwijst naar `docs/log/SESSIONS.md`[cite: 3].

**Fase 1: Fundament, Educatieve Blokken & Tracing** — ✅ verdedigende conventies (sessie 75–79), ✅ NBB-lesbrief Groen 1 (sessie 89), ✅ Hand Composer (sessie 90–92); ▶ doorlopend: bied-AI en afspel-AI verder ontwikkelen[cite: 3]

- Afronden van de lopende serie verdedigende conventies (Lebensohl, zwakke twee storingen) — *maximaal 5 sessies achter elkaar*. **Afgerond in sessie 75–79[cite: 3].**
- Verdere "educatie" van biedmotor en afspel-AI:
  - Doorontwikkelen van de `responseTree`-biedmotor voor geavanceerde biedsystemen (zoals *Modern Standard Precision*) en gerichte regelcorrecties (o.a. sprongsteun na volgbod)[cite: 3].
  - **Live Developer Trace-switch (`BiddingTrace`):** Een discrete developer-schakelaar waarmee tijdens het bieden en in analyse per bod de hand-evaluatie, geëvalueerde/afgewezen `responseTree`-regels en de winnende beslisboom kunnen worden geïnspecteerd en gekopieerd (Opdracht 183).
  - Het trainen en verrijken van de afspel-AI, beslisbomen en speelplannen, ondersteund door afspel-tracing (`docs/architecture/TRACING_ARCHITECTURE/`)[cite: 3].
- Mens en 3 robots vergelijken met 4 robots[cite: 3].

**Fase 2: Data-integriteit, Formats & Kaartenscherm Verrijking** — ◐ basis klaar (sessie 80–82: PBN-export, importers `.lin`/`.dlm`/`.rrs`, Kaartenscherm als analysehub); ✅ claim-logica en DDS-adjudicatie (sessie 88); ▶ lopend: Duplimate `.dlm`-parser, DDS-synchronisatie, Spelgeschiedenis & PBN `[Play]`-fix[cite: 3]

- **Spelgeschiedenis (Hand History) & Debug-Export (Opdracht 180):** Automatische lokale opslag van gespeelde handen, biedverlopen (met alerts) en slagen, inclusief markering voor debug en 1-klik heropening in de Analysetafel/Handwerkplaats.
- **DDS-synchronisatie & PBN `[Play]`-volgorde (Opdracht 184):** Herstel van de speler-aan-slag bij tussentijdse DDS-updates tijdens het afspel en chronologische kaartvolgorde (uitkomer eerst) per slag in de PBN-export.
- **Duplimate `.dlm`-Importer (Opdracht 185):** Volledige ondersteuning voor het Jannersten Duplimate `[Document]`-formaat (26-letter kaartcodering en koptekst-metadata) in de centrale import-pipeline.
- **Kaartenscherm als Analysehub:** Slagenverloop, DDS-labels en post-mortem-analyse verder stroomlijnen op de Kaartentafel (zie `TODO_UI.md`)[cite: 3].

**Fase 3: Biedsysteembeheer & Systeemkaarten UI** — ⬜ nog niet gestart (de nieuwe conventiestructuur is nog niet gekoppeld aan het Biedsystemen-scherm)[cite: 3]

- Het Biedsystemen-scherm koppelen aan de `responseTree`-conventies, instelbaarheid per systeem (zoals DONT vs. Multi-Landy), en het inzien van systeemkaarten aan de speeltafel[cite: 3].
- **Open vragen** (eerst uitzoeken, daarna in een aantal series uitvoeren; oorspronkelijke wens van 2026-11-08)[cite: 3]:
  - Welke biedsystemen worden gebundeld, en hoe past de speler ze aan (met conventies)[cite: 3]?
  - Welk systeem spelen de OW-robots[cite: 3]?
  - Hoe brengt een menselijke speler zijn systeemkaart naar MyBridge, en waar wordt die opgeslagen[cite: 3]?
  - Hoe werkt het bij een mix van mensen en robots, en bij een toernooi met bijvoorbeeld 6 tafels[cite: 3]?
  - Hoe en wanneer mag een speler de systeemkaart van een andere speler (mens of robot) opvragen (WBF Law)[cite: 3]?

**Fase 4: Geavanceerde Competitievormen & Historische Toernooien** — ◐ Meespelen met historisch toernooi ✅ (sessie 83–87); Toernooi-import `.rrs`, `.pbn` (`[ScoreTable]`) en `.lin` ✅ (sessie 131); Loopschema-Importer (NBB + JSON) ✅ (sessie 132); Viertallen-IMP-basis ✅ (Opdracht 177); ▶ lopend: Butler-telling (Opdracht 186) & RRS-aanbevelingen in toernooioverzicht (Opdracht 181); ⬜ uitbreiding schema's en dubbele modus (wedstrijd/training)[cite: 3]

- **Toernooi-import uitbreiden naar `.rrs`, `.pbn` en `.lin`** — ✅ **Afgerond in sessie 131[cite: 3].**
  - Uniforme resultatendetectie (`heeftResultaten`), automatische conversie van zaalresultaten naar frequentiestaten (WBF Law 78A), import-keuzescherm en zaalresultaten per tafel[cite: 3].
- **Loopschema-Importer (NBB-rekenprogramma formaat + JSON)** — ✅ **Afgerond in sessie 132[cite: 3].**
  - Standaardschema’s (Howell, Mitchell, Multiplex NBB ’93), eigen clubschema’s inladen via compacte NBB-tekst, uitgeschreven tabel of JSON, en persoonlijk paar-loopbriefje (`genereerPaarLoopbriefje`)[cite: 3].
- **RRS-Aanbevelingen & Max Resultaat in Toernooioverzicht (Opdracht 181):** Spoilervrije weergave (zichtbaar na spelen) van het aanbevolen biedverloop, aanbevolen uitkomst, maximaal haalbaar resultaat (Par) en spelcommentaar uit `.rrs`-bestanden.
- **Butler-Telling & Viertallenmodus (Opdracht 186):** Herstel en integratie van de Butler-scoreberekening (datumscore + IMP-saldo per spel op zaalresultaten) naast Matchpoints (%) en Viertallen Open/Gesloten-kamer IMP's.

**Fase 5: Netwerkarchitectuur & Multiplatform** — ⬜

- Netwerksafe client-server multiplayer (mensen en robots gecombineerd aan tafels) en tablet/smartphone UI-optimalisatie[cite: 3].
- **Biedbox-reglement & STOP-kaart (ontwerpbesluit):** Alleen actief in multiplayer-wedstrijdmodus (niet in singleplayer); bij een sprongbod dwingt de server automatisch een verplichte denktijdpauze (ca. 8–10 sec.) af bij de linkerbuurman indien dit een menselijke speler is (conform WBF Law 73).

**Fase 6: Platform, Distributie, Branding & Juridische Integratie** — ◐ i18n-fundament gelegd (sessie 133); ⬜ distributie, branding & support-links

1. **Distributie, Content Ecosystem & Offline-First Toernooibibliotheek:**
   - Zelfstandige, offline-first toernooibibliotheek binnen MyBridge (zonder afhankelijkheid van externe live-servers) met ondersteuning voor lokale `.rrs`-, `.pbn`- en `.dlm`-toernooipakketten en BBO-wedstrijdlogs[cite: 3].
2. **Juridische & Compliance Kader, Attributie & Steun:**
   - **Geüpdatet besluit (november 2026):** Met uitdrukkelijke toestemming van **Ko Vijn** mag het RRS/PBN/DLM-toernooiarchief in MyBridge worden gebruikt als lokale spelbibliotheek, voorzien van duidelijke bronvermelding.
   - Nette erkenning in het *Over MyBridge / Credits*-venster voor grondleggers en bijdragers (o.a. **C.C. Wei** voor Precision, **Ko Vijn** voor het `.rrs`-formaat en archief, en de **WBF**-spelregels)[cite: 3].
   - Discrete, tracker-vrije steunknop (Ko-fi) voor vrijwillige bijdragen aan het hobbyproject (Opdracht 182).
3. **Visuele Identiteit & Branding:**
   - Ontwikkelen van een professionele huisstijl inclusief logo's, herkenbare scherm-achtergonden (traditionele viltkleuren en moderne thema's) en een consistente look-and-feel voor desktop en mobiel[cite: 3].
4. **Internationalisering (i18n):** — ◐ **Fundament gelegd in sessie 133** (`src/i18n/`, `src/i18n/bridgeFormat.ts`, meertalige `BiedTekstVeld` & `resolveBiedTekst` in `biddingSchema.ts`)[cite: 3].
   - Vertaalstructuur voor UI en bridge-jargon (`'nl' | 'en' | 'fr'`), taalafhankelijke notatieformatters (`H/V/B` vs. `K/Q/J` vs. `R/D/V`) en meertalige commentaren[cite: 3].
   - **Vaste ontwikkelregel:** *Alle nieuwe UI-componenten, foutmeldingen en JSON-biedregels moeten verplicht via `t(...)`, `bridgeFormat` en meertalige schema-velden lopen; geen nieuwe hardcoded Nederlandse strings in JSX of engine-code[cite: 3].*
5. **Externe Uitslagen & Bondskoppelingen via Verrijkte PBN:**
   - *Architectuurbesluit (vervangt interne `TournamentSourcePlugin`):* Geen land- of bondspecifieke scrapers of browser-CORS-proxies binnen de MyBridge-kern[cite: 3].
   - Externe bronnen (zoals de NBB Uitslagenservice, EBU of ACBL) worden ontsloten via losse, buiten de web-app staande hulpprogramma's/scripts die brongegevens omzetten naar een **verrijkte PBN** (met speltags, spelerstags en `[ScoreTable]`), die rechtstreeks door `src/engine/pbn.ts` wordt ingelezen[cite: 3].

---

## 4. Actuele Werkvolgorde (Korte Termijn)

Voor een directe focus op het verfijnen van het bieden en spelen staan de volgende concrete opdrachten klaar:

1. **Opdracht 183 — Developer Trace-Switch (`BiddingTrace`)** *(hoogste prioriteit voor het doorontwikkelen van het bieden)*
2. **Opdracht 180 — Spelgeschiedenis (Hand History) & 1-Klik Debug-Export** *(verzamelen en naspelen van opvallende handen)*
3. **Opdracht 184 — Fix DDS-Uitkomer tijdens Afspel & Chronologische PBN `[Play]`-Export**
4. **Opdracht 185 — Duplimate `.dlm`-Parser & Importer (`src/engine/dlm.ts`)**
5. **Opdracht 181 — RRS-Aanbevelingen (Biedverloop, Uitkomst, Par & Commentaar) in Toernooioverzicht**
6. **Opdracht 186 — Butler-Telling (Datumscore & IMP) Herstellen in Toernooien**
7. **Opdracht 182 — Bescheiden Ko-fi Steunknop & Credits/Bronvermeldingen**

---

## 5. Architectuur & Subvisies

Gedetailleerde ontwerpkeuzes en gefaseerde uitwerkingen per domein zijn vastgelegd in `docs/architecture/`[cite: 3]:

* **Kernarchitectuur, Afspel & Spelregels**[cite: 3]
  * [`Architectuur - Afspel en AI.md`](docs/architecture/Architectuur%20-%20Afspel%20en%20AI.md) — Ontwerp voor afspel-AI en kaartspelengine[cite: 3].
  * [`architectuur_deel_2_md.md`](docs/architecture/architectuur_deel_2_md.md) — Vervolg op de hoofdarchitectuur[cite: 3].
  * [`architectuur_document_module_3_bied_dsl_tactiek.md`](docs/architecture/architectuur_document_module_3_bied_dsl_tactiek.md) — Bied-DSL en tactische biedmodule[cite: 3].
  * [`WBF-2017LawsofDuplicateBridge.pdf`](docs/architecture/WBF-2017LawsofDuplicateBridge.pdf) — Officiële WBF-spelregels (referentie)[cite: 3].

* **Biedsystemen (JSON-engine, opslag buiten dev-tree & 5-fasen systeemkaart)** — *Afgerond (Sessie 128–130)*[cite: 3]
  * [`bidding_systems_in_mybridge.md`](docs/architecture/BIDDINGSYSTEMS%20ARCHITECTURE/bidding_systems_in_mybridge.md) — Overzicht van biedsystemen in MyBridge[cite: 3].
  * [`biddingsystems_project.md`](docs/architecture/BIDDINGSYSTEMS%20ARCHITECTURE/biddingsystems_project.md) — Projectopzet subproject Biedsystemen[cite: 3].
  * [`architectuur_en_designimpact_eigen_biedsystemen_biedsysteem_scherm_fase_7_8.md`](docs/architecture/BIDDINGSYSTEMS%20ARCHITECTURE/architectuur_en_designimpact_eigen_biedsystemen_biedsysteem_scherm_fase_7_8.md) — Architectuur en UI-ontwerp voor eigen biedsystemen en NZ/OW-scheiding (Fase 7 & 8)[cite: 3].
  * [`AUDIT_BIEDREGELS.md`](docs/architecture/BIDDINGSYSTEMS%20ARCHITECTURE/AUDIT_BIEDREGELS.md) — Audit en verificatie van biedregels[cite: 3].
  * [`docs/bidding/bridgetv-systeem.md`](docs/bidding/bridgetv-systeem.md) — Analyse en distributieplan voor het BridgeTV-systeem (Simon de Wijs & Tim Verbeek)[cite: 3].

* **Tracing & Biedanalyse (`Inspection & Traceability Suite`)** — *Geïntegreerd in JSON-biedengine*[cite: 3]
  * [`Inspection & tracability suite.md`](docs/architecture/TRACING_ARCHITECTURE/Inspection%20%26%20tracability%20suite.md) — Hoofdvisie voor inspectie en traceerbaarheid[cite: 3].
  * [`TRACING_ARCHITECTURE 1.md`](docs/architecture/TRACING_ARCHITECTURE/TRACING_ARCHITECTURE%201.md) — Architectuur voor `BiddingTrace`, hand-evaluatie en regelmatching[cite: 3].
  * [`CARDPLAY_TRACING_ARCHITECTURE 1.md`](docs/architecture/TRACING_ARCHITECTURE/CARDPLAY_TRACING_ARCHITECTURE%201.md) — Tracing-architectuur voor het afspel[cite: 3].

* **Toernooien, Verrijkte PBN & Wedstrijdleider** — *Toekomstvisie (na Sessie 132)*[cite: 3]
  * [`specificatie_verrijkte_pbn_voor_externe_hulpprogramma_s.md`](docs/architecture/TOERNOOIEN/specificatie_verrijkte_pbn_voor_externe_hulpprogramma_s.md) — Contract voor externe scripts/hulpprogramma's die NBB/bondsuitslagen als verrijkte PBN aanleveren[cite: 3].
  * [`architectuurvisie_loopschema_s_paar_perspectief_toernooiregelaar.md`](docs/architecture/TOERNOOIEN/architectuurvisie_loopschema_s_paar_perspectief_toernooiregelaar.md) — Datamodel voor statische/dynamische schema's en paar-rotatie (NZ ↔ OW)[cite: 3].
  * [`projectschets_fasering_toernooiregelaar_geavanceerde_bewegingen.md`](docs/architecture/TOERNOOIEN/projectschets_fasering_toernooiregelaar_geavanceerde_bewegingen.md) — Gefaseerd implementatieplan richting volwaardige toernooiregelaar[cite: 3].
