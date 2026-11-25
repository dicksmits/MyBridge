# Audit-Rapport Afspel-AI: Kaarttelling, Troefgeheugen & Gespeelde Sleutelkaarten (Opdracht 192)

**Datum:** 20 november 2026  
**Sessie:** 192  
**Onderzochte modules:** `src/engine/ai/playPipeline.ts`, `src/engine/ai/planVanAanpak.ts`, `src/engine/ai/handCounting.ts`, `src/engine/saSpeelplan.ts`, `src/engine/players/robotPlayer.ts`, `src/engine/table/gameTable.ts`  
**Diagnostische testsuite:** `test/afspelAiAudit.test.ts` (4 scenario-tests)

---

## 1. Overzicht: Wat de Afspel-AI tot zijn Beschikking heeft vs. Daadwerkelijk Gebruikt

Bij elke kaartkeuze ontvangt `evalueerSpeelKaartMetTrace(context: SpeelContext)` vanuit `GameTable` (`src/engine/table/gameTable.ts`) en `RobotSpeler` (`src/engine/players/robotPlayer.ts`) de volledige publieke spelstaat:
- `legaleKaarten` & `hand` (eigen resterende kaarten conform WBF Law 44C),
- `huidigeSlag` & `huidigeSlagSpelers` (de 0..3 kaarten op tafel met stoelpositie),
- `gespeeldeSlagen` (`GespeeldeSlagInfo[]`, inclusief `kaarten: { speler, kaart }[]`, `voorgespeeldeKleur`, `uitkomer`, `winnaar` en `winnendeKaart`),
- `dummy` & `dummyPositie` (zodra dummy na de openingsuitkomst open ligt conform WBF Law 41D),
- `biedverloop`, `contract`, `troef`, `planVanAanpak` en `uitkomenEnSignaleren`.

### Samenvattende Matrix (Status na S192 Basisreparatie, S193 Stap 1–2, S194 Stap 4 en S195 Stap 3)

| Auditpunt | Beschikbaar in `SpeelContext`? | Gebruikt vóór S192 (Red-fase)? | Status na S192 (`playPipeline.ts`) | Status na S195 (Stap 1 t/m 4 afgerond) | Waar nog blind in bredere pipeline? |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1. Troef-telling** | Ja (`gespeeldeSlagen`, `hand`, `dummy`, `planVanAanpak`) | **Nee** (`planVanAanpak.troefTrekkenNodig` bleef statisch `true` na slag 1; `remainingTrumpsEstimate` werd nooit gevuld) | **Basis hersteld** (`schatResterendeVijandelijkeTroeven` stopt `DEC_DRAW_TRUMPS` zodra `0` vijandelijke troeven resteren en vult `remainingTrumpsEstimate`) | **Volledig dynamisch (Stap 3 & Stap 4)** (`RobotSpeler` herberekent `planVanAanpak` per slag én `isEnigeVijandelijkeTroefHogerDanEigen` stopt `DEC_DRAW_TRUMPS` bij enkele hogere meestertroef bij OW) | — |
| **2. Kleur-telling & Vrije kaarten** | Ja (`gespeeldeSlagen[].kaarten`) | **Nee** (`DEC_CASH_WINNING_HONORS` keek uitsluitend naar `k.rang === Rang.Aas`) | **Basis hersteld** voor leider (`isHoogsteResterendeKaartInKleur` in `DEC_CASH_WINNING_HONORS`) | **Volledig dynamisch (Stap 2 & Stap 4)** (verdediging/3e hand via `isHoogsteResterendeKaartInKleur`, én `telVasteSlagenInKleur`/`analyseerSASpeelplan`/`analyseerKleurSlagen` tellen vrijgespeelde series en lengtewinnaars) | — |
| **3. Renonces & Distributie-inferences** | Ja (`gespeeldeSlagen[].kaarten` vs. `voorgespeeldeKleur`) | **Alleen voor partner-aftroever** (`vindPartnerRenonceAftroever`), **niet** voor leider/snitten (`isSnitKansloosVolgensBieding` eiste niet-leeg `biedverloop` en negeerde `gespeeldeSlagen`) | **Basis hersteld** (`heeftSpelerRenonceGetoondInKleur` blokkeert `DEC_FINESSE` zodra `voorVorkSpeler` in een eerdere slag niet heeft bekend) | **Volledig in `handCounting.ts` & `planVanAanpak.ts` (Stap 1 & 4)** (`berekenWaarschijnlijkhedenOnbekendeKaarten` verwerkt renonces/HCP en `analyseerKleurSlagen` negeert snitten op al gespeelde honneurs) | — |
| **4. Signalen van partner** | Ja (`gespeeldeSlagen[].kaarten`, `uitkomenEnSignaleren`) | **Ja** (`interpreteerPartnerSignaal` → `DEF_FOLLOW_PARTNER_SIGNAL` en `vindPartnerRenonceAftroever` → `SIG_LAVINTHAL_SUIT_PREFERENCE`) | **Werkend** (geslaagd in Red én Green) | **Bewaakt tegen partner-renonce (Stap 2)** (`DEF_FOLLOW_PARTNER_SIGNAL` controleert of partner inmiddels renonce is in de aangemoedigde kleur en blokkeert tegen SA of als partner geen troef meer heeft) | — |

---

## 2. Concrete Bevindingen per Onderdeel

### 2.1 Wat de Afspel-AI wél goed bijhoudt en gebruikt
1. **Partner-signaalherkenning (`interpreteerPartnerSignaal`, `playPipeline.ts`):**
   - De verdedigende AI inspecteert `context.gespeeldeSlagen` in omgekeerd chronologische volgorde.
   - Herkent aanloopsignalen op partners eigen voorspel (`aanloopStijl`: `'hoog-aan'`, `'laag-aan'`, `'oneven-aan'`, `'schiedams'`), afwerpsignalen bij renonceren (`afwerpStijl`, inclusief Schiedams *zwart↔rood* en Lavinthal), en Smith-echo tegen SA in slag 2–3 (`SIG_SMITH_ECHO`).
   - Zet een aangemoedigde kleur voort met `DEF_FOLLOW_PARTNER_SIGNAL` en sluit afgeseinde kleuren (`discouragedSuits`) uit bij het kiezen van een vervolgkleur.
2. **Lavinthal bij bewezen partner-renonce (`vindPartnerRenonceAftroever`):**
   - Wanneer partner in een eerdere slag niet bekende in een nevenkleur tegen een troefcontract, herkent de verdediger dit als aftroefkans en geeft met de hoogste of laagste kaart in die kleur een Lavinthal-preferentiesignaal (`SIG_LAVINTHAL_SUIT_PREFERENCE`).
3. **Chirurgische aanvullingen in Sessie 192 (`playPipeline.ts`):**
   - `verzamelGespeeldeKaarten` & `isKaartReedsGespeeld`: bundelt alle gespeelde kaarten uit `gespeeldeSlagen` en `huidigeSlag`.
   - `schatResterendeVijandelijkeTroeven`: telt hoeveel troeven de tegenpartij maximaal nog bezit (uit zowel `planVanAanpak` minus door OW gespeelde troeven, als `13` minus unieke troeven in leiderhand + dummy + gespeelde slagen, én stopt direct op `0` wanneer beide tegenspelers renonce in troef toonden). Vult tevens `PlayContextSnapshot.remainingTrumpsEstimate`.
   - `isHoogsteResterendeKaartInKleur`: promoveert een honneur of lengtekaart (bijv. `♣V` nadat `♣A` en `♣H` zijn gevallen) tot directe winstkaart in `DEC_CASH_WINNING_HONORS` en voorkomt dat `DEC_FINESSE` snijdt op een `Heer` of `Vrouw` die al gevallen is.
   - `heeftSpelerRenonceGetoondInKleur`: controleert in `isSnitKansloosVolgensBieding` (óók zonder biedverloop) of de speler vóór de vork al renonce heeft getoond in de snitkleur.

---

### 2.2 Waar de Afspel-AI nog Blind is (Resterende Blinde Vlekken)

1. **Statisch `PlanVanAanpak` en `analyseerSASpeelplan` zonder `gespeeldeSlagen`:**
   - `RobotSpeler.kiesSpeelKaart` (`src/engine/players/robotPlayer.ts`, regel 260) genereert `this.planVanAanpak` **slechts één keer** bij het openen van de dummy en herberekening vindt niet plaats naarmate slagen vorderen.
   - Zowel `analyseerKleurSlagen` (`src/engine/ai/planVanAanpak.ts`, regels 86–120) als `telVasteSlagenInKleur` (`src/engine/saSpeelplan.ts`, regels 35–58) tellen vaste slagen uitsluitend vanaf `Rang.Aas` in de huidige handen. Als `A` en `H` al in slag 1 en 2 zijn gevallen, telt `saSpeelplan.ts` een resterende `V-B-10` in slag 3 als **0 vaste slagen** en blijft het een kunstmatig "tekort" rapporteren.
2. **Geen herkenning van een enkele hogere vijandelijke meestertroef:**
   - Wanneer de tegenpartij nog exact één troef over heeft die **hoger** is dan alle resterende troeven van leider en dummy (bijv. tegenstander houdt `♠A` of `♠V` vast terwijl leider alleen `♠9-8` heeft), heeft verder troeftrekken geen zin en kost het twee troeven tegen één. `DEC_DRAW_TRUMPS` kijkt nu alleen of `resterendeVijandelijkeTroeven > 0`, niet of leider/dummy de hoogste uitstaande troef kunnen verslaan of dwingen.
3. **Verdedigende AI kent geen vrijgespeelde meesterkaarten (`LEAD_ACE_FROM_AK` / 2e / 3e hand):**
   - Voor de **verdediger** controleert stap 8 in `evalueerUitkomstOfVoorspelen` (`playPipeline.ts`, regel 2065) nog steeds alleen `k.rang === Rang.Aas`. Een verdediger met een vrijgespeelde `♣V` (nadat `♣A` en `♣H` zijn gevallen) incasseert deze nog niet als directe winnaar.
   - Ook in **3e hand** (`partnerZekerWinnend`, regel 2485) wordt alleen gekeken of partners voorgespeelde kaart een `Aas` of `Heer` is (of dummy niet hoger heeft), zonder te controleren of partners `Vrouw` of `Boer` inmiddels de hoogste kaart in het spel is.
   - In **2e hand** (`DEF_COVER_HONOR_WITH_HONOR`, regel 2775) en bij verdedigend voorspelen (`DEF_LEAD_THROUGH_STRENGTH`) wordt nog niet gekeken of de tussenliggende honneurs al uit het spel zijn.
4. **`handCounting.ts` gebruikt uitsluitend het biedverloop en negeert `gespeeldeSlagen`:**
   - `berekenWaarschijnlijkhedenOnbekendeKaarten` (`src/engine/ai/handCounting.ts`, regel 216) accepteert alleen `bekendeKaarten`, `bekendeSpelers` en `biedverloop`.
   - Kaarten die tijdens slag 1 t/m $k$ door Oost en West zijn bijgespeeld én bewezen renonces (waaruit volgt dat `resterendeLengte[speler][kleur] === 0` en alle overige kaarten van die kleur voor 100% bij de andere verdediger zitten) worden nog niet in `verwachteKleurLengtes` en `verwachteHcp` verwerkt.
5. **Lengte-vrijspelen (`DEC_DEVELOP_LONG_SUIT`) telt geen vijandelijke distributie uit:**
   - De fallback `DEC_DEVELOP_LONG_SUIT` kiest simpelweg `gesorteerdOplopend[0]` (de laagste kaart in de hand) in plaats van gericht een bijna-vrijgespeelde 4e of 5e kaart van een lange kleur in leider/dummy vrij te troeven of te incasseren zodra de tegenpartij in die kleur uitgeput is.

---

## 3. Geprioriteerd Verbeterplan (Kleine, Toetsbare Vervolgstappen)

Om regressies te voorkomen en conform **Grondregel B2/B3** (één module per sessie, test-first) te werken, wordt onderstaand stappenplan aanbevolen:

### Stap 1 — Dynamische Speelstaat-Tracker (`handCounting.ts`) *(✅ Afgerond in Sessie 193)*
- **Doel:** Breid `berekenWaarschijnlijkhedenOnbekendeKaarten` in `src/engine/ai/handCounting.ts` uit met een optionele parameter `gespeeldeSlagen?: readonly GespeeldeSlagInfo[]`.
- **Gedrag (geïmplementeerd):**
  - Zet `verwachteKleurLengtes[speler][kleur] = 0` zodra `speler` in `gespeeldeSlagen` niet heeft bekend op `voorgespeeldeKleur`, en wijst alle resterende onbekende kaarten in die kleur voor 100% toe aan de andere niet-renoncerende speler.
  - Trekt reeds door `speler` getoonde honneurpunten (`A=4, H=3, V=2, B=1`) af van het resterende onbekende HCP-budget (`min`, `max`, `geschat`) van die speler.
- **Toetsing:** Gedekt in `test/afspelAiAudit.test.ts` (Opdracht 193 — Test 1).

### Stap 2 — Meesterkaart-herkenning voor Verdedigers & 3e Hand (`playPipeline.ts`) *(✅ Afgerond in Sessie 193)*
- **Doel:** Gebruik `isHoogsteResterendeKaartInKleur` ook in het verdedigende deel van `playPipeline.ts`:
  - Laat verdedigers aan slag hun vrijgespeelde meesterkaarten (`H`, `V`, `B`, lengtekaarten) incasseren wanneer die niet door partner zijn afgeseind.
  - Laat de 3e hand (`partnerZekerWinnend`) herkennen dat partners voorgespeelde `V` of `B` al de hoogste resterende kaart in het spel is (of alle hogere rangen al gevallen zijn dan wel in eigen hand zitten), zodat 3e hand niet onnodig met een eigen hogere kaart of troef overneemt.
  - Controleert in `DEF_FOLLOW_PARTNER_SIGNAL` dat partner nog niet renonce is gebleken in de aangemoedigde kleur (tenzij bewust een aftroever in een troefcontract wordt gegeven).
- **Toetsing:** Gedekt in `test/afspelAiAudit.test.ts` (Opdracht 193 — Tests 2, 3 en 4).

### Stap 3 — Slim Stoppen met Troeftrekken bij Enkele Hogere Meestertroef (`playPipeline.ts` & `planVanAanpak.ts`) *(✅ Afgerond in Sessie 195)*
- **Doel:** Verfijn `DEC_DRAW_TRUMPS` zodat de leider stopt met troeftrekken wanneer `resterendeVijandelijkeTroeven === 1` én die enige uitstaande troef hoger is dan alle troeven van leider en dummy samen.
- **Gedrag (geïmplementeerd):**
  - `isEnigeVijandelijkeTroefHogerDanEigen` (`src/engine/ai/playPipeline.ts`) en de overeenkomstige troefanalyse in `berekenSpeelplanTraceOverzicht` (`src/engine/ai/planVanAanpak.ts`) herkennen wanneer alle 12 overige troeven bekend zijn en de enige overgebleven vijandelijke troef hoger is dan de hoogste troef in leider + dummy samen (`stopWegensHogereMeesterTroef = true`).
  - `DEC_DRAW_TRUMPS` wordt in dat geval overgeslagen en `DEC_DEVELOP_LONG_SUIT` kiest een nevenkleur i.p.v. blind in de meestertroef te lopen.
- **Toetsing:** Gedekt in `test/afspelAiAudit.test.ts` (Opdracht 195 — scenario waarin OW alleen nog `♠A` bezit tegen leider `♠9-8` + dummy `♠7-6`).

### Stap 4 — Dynamische Vaste-Slagentelling in `saSpeelplan.ts` & `planVanAanpak.ts` *(✅ Afgerond in Sessie 194)*
- **Doel:** Geef `gespeeldeKaarten` en `gespeeldeSlagen` mee aan `analyseerSASpeelplan`, `telVasteSlagenInKleur`, `analyseerKleurSlagen` en `genereerPlanVanAanpak`, en actualiseer `RobotSpeler.planVanAanpak` dynamisch tijdens het afspel.
- **Gedrag (geïmplementeerd):**
  - `telVasteSlagenInKleur` (`src/engine/saSpeelplan.ts`) telt aaneengesloten winnaars vanaf de hoogste nog niet gespeelde rang (zodat `♣V-B-10` na `♣A-H` als 3 vaste slagen telt) en erkent vrijgespeelde lengteslagen zodra de tegenpartij in die kleur geen kaarten meer over heeft (`13 - eigenLengte - dummyLengte - gespeeldInKleur === 0`).
  - `analyseerSASpeelplan` verwerkt optionele `gespeeldeKaarten`, `gespeeldeSlagen`, `leiderPositie` en `dummyPositie` (inclusief reeds behaalde slagen en voorkomt loos potentieel op reeds gespeelde honneurs).
  - `analyseerKleurSlagen` en `genereerPlanVanAanpak` (`src/engine/ai/planVanAanpak.ts`) gebruiken `telVasteSlagenInKleur`, sluiten al gespeelde honneurs uit van snitkansen, berekenen `troefTrekkenNodig` met reeds gespeelde troeven en troefrenonces, en filteren gespeelde kaarten uit het resterende DDS-veld.
  - `RobotSpeler.kiesSpeelKaart` (`src/engine/players/robotPlayer.ts`) herberekent `this.planVanAanpak` automatisch bij veranderd slagaantal en `src/engine/ai/playPipeline.ts` geeft `gespeeldeKaarten`/`gespeeldeSlagen` door aan `analyseerSASpeelplan`.
- **Toetsing:** Gedekt in `test/sa-speelplan-heuristiek.test.ts` (2 nieuwe unit-tests) en `test/play-ai-planning.test.ts` (1 nieuwe dynamische `RobotSpeler`-test).

### Stap 5 — Systeem-Uitkomsttabellen (`uitkomsten` in Biedsystemen) & Tegenspel-heuristieken *(✅ Afgerond in Sessie 228)*
- **Doel:** Breid het biedsysteem-schema (`BiedSysteem` in `src/engine/biddingSchema.ts`) uit met een meertalige (`NL` / `EN` / `FR`) uitkomst- en tegenspeltabel (`uitkomsten` / `tegenspel`) en koppel de uitkomst-, bijspel- en signaleerkeuze van de robot rechtstreeks aan het actieve biedsysteem.
- **Gedrag (geïmplementeerd):**
  - `SysteemUitkomstenConfig` bevat `saUitkomst` (`'vierde-van-boven' | 'eerste-derde-vijfde'`), `troefUitkomst` (`'eerste-derde-vijfde' | 'vierde-van-boven'`), `vermijdOnderAasInTroef: boolean`, `combinatieRegels` (`AHx/AHxx`, `Axxx/AB85/AVxx`, `HVBx/HV10x/HVx`, `VB10x/VB9x`, `B109x/B108x`, `1098x/109x`, `xx`, `xxx`) en `signaleren` (`aanAf`: `'hoog-aan' | 'laag-aan'`, `distributie`: `'hoog-laag-even' | 'laag-hoog-even'`).
  - Harde bescherming tegen onder het Aas uitkomen in een troefcontract (`heeftGeisoleerdAasZonderHeer` sluit kleuren zoals `AB85`, `Axxx` en `AVxx` uit als lengte- of doubleton-uitkomst in troef), vermijding van door tegenstanders geboden kleuren (`bepaalDoorTegenstandersGebodenKleuren`), en bescherming van kwetsbare stoppers (`Hx`, `Vxx`, `Bxxx`) bij het afwerpen (`isKleurMetKwetsbareStopper`).
  - Zichtbaar op de Systeemkaart (`SysteemkaartPdfView.tsx` & `ConventionManagerView.tsx`) in `NL`, `EN` en `FR`.
- **Toetsing:** Gedekt in `test/cardPlayOpeningLeads.test.ts` (10 tests).

### Stap 6 — Afspeel-AI Deel 2: PIMC (Monte Carlo + DDS), Bied-constraints, Vacant Places & Restricted Choice (Monty Hall) *(✅ Afgerond in Sessie 229)*
- **Doel:** Breid `src/engine/ai/ddsStrategy.ts` en `src/engine/ai/playPipeline.ts` uit met eerlijke, niet-valsspelende Double-Dummy Monte Carlo-simulatie (**PIMC**) gecombineerd met kansrekening (*Vacant Places* en *Restricted Choice* / Monty Hall), zonder de uitkomst- en tegenspelregels uit Sessie 228 te doorbreken.
- **Gedrag (geïmplementeerd):**
  - **Eerlijke informatie-afbakening (`extraheerPubliekeSpeelInformatie`):** Leest uitsluitend de eigen hand, de open dummy (zodra de openingsuitkomst is gedaan conform WBF Law 41D), `gespeeldeSlagen`, `huidigeSlag` en het publieke `biedverloop`. De werkelijke kaarten van de verborgen handen in `context.deal` worden nooit gelezen tijdens kaartkeuze of hints.
  - **Consistente Monte Carlo Handgenerator (`genereerConsistenteWerelden`):** Genereert met een deterministische PRNG (Mulberry32 + Halton-stratificatie) binnen max. `90ms` `24..36` consistente werelden die exacte handgroottes, gebleken renonces (`0` kaarten in die kleur), biedconstraints (`1SA` 15–17 HCP, `1♥/1♠` 5+ kaart & 12+ HCP, Zwakke 2 6-kaart & 5–10 HCP, rondpas `< 12 HCP`) en *Vacant Places* respecteren.
  - **Restricted Choice / Monty Hall (`berekenWereldGewicht`) & 8-ever / 9-never:** Halveert (`× 0.5`) het gewicht van werelden waarin een speler die één van twee gelijkwaardige aaneengesloten honneurs (`V/B`, `H/V`, `B/10`) speelde oorspronkelijk beide honneurs (`VB`-doubleton) vasthield, waardoor de AI in de tweede ronde snijdt op de andere honneur; kiest bij 9 troeven zonder Vrouw automatisch voor slaan (`9-never`) en bij 8 troeven voor snijden (`8-ever`).
  - **Equivalente kaarten & Scoretactiek (`groepeerEquivalenteKaarten`, `evalueerMetPimc`):** Groepeert strategisch gelijkwaardige kaarten, maximaliseert bij `'imp'` de gewogen kans op contract halen/down spelen en bij `'mp'` het gewogen gemiddelde aantal slagen, en levert volledig meertalige (`NL` / `EN` / `FR`) uitleg conform Grondregel B16.
- **Toetsing:** Gedekt in `test/pimcCardPlay.test.ts` (5 tests).


