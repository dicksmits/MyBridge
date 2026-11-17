# Auditrapport Opdracht 161 — Afspeel-/Tegenspel-AI, Seinsystemen & Niet-Modulaire Restanten

**Datum:** 17 november 2026  
**Auteur:** MyBridge Engine & Architecture Audit  
**Onderwerp:** Volledige inventarisatie van de afspeel- en tegenspelmotor, seinsystemen, niet-modulaire biedcode en de koppeling met `uitkomenEnSignaleren`.

---

## Inhoudsopgave
1. [Afspeel- en Tegenspel-AI (Card Play Engine)](#1-afspeel--en-tegenspel-ai-card-play-engine)
   - [1.1 Overzicht van Betrokken Bestanden](#11-overzicht-van-betrokken-bestanden)
   - [1.2 Uitkomregels (Leads)](#12-uitkomregels-leads)
   - [1.3 Seinsystemen (Tegenspel)](#13-seinsystemen-tegenspel)
   - [1.4 Afspeel- & Tegenspeltactieken](#14-afspeel--en-tegenspeltactieken)
2. [Biedlogica buiten het Modulaire JSON-systeem](#2-biedlogica-buiten-het-modulaire-json-systeem)
   - [2.1 Dode / Legacy Procedurele Biedfuncties in biddingEngine.ts](#21-dode--legacy-procedurele-biedfuncties-in-biddingenginets)
   - [2.2 Hulpbestanden & Hardgecodeerde Tabellen](#22-hulpbestanden--hardgecodeerde-tabellen)
3. [Koppeling tussen BiedSysteemData en de Tegenspel-AI](#3-koppeling-tussen-biedsysteemdata-en-de-tegenspel-ai)
   - [3.1 Huidige Architectuur & Discrepantie](#31-huidige-architectuur--discrepantie)
   - [3.2 Waar de Verbinding Nu Doorgesneden Is](#32-waar-de-verbinding-nu-doorgesneden-is)
4. [Conclusie & Stappenplan voor Vervolgsessies](#4-conclusie--stappenplan-voor-vervolgsessies)

---

## 1. Afspeel- en Tegenspel-AI (Card Play Engine)

### 1.1 Overzicht van Betrokken Bestanden

| Bestand | Regels | Rol in de Architectuur |
| :--- | :--- | :--- |
| `src/engine/ai/playPipeline.ts` | 1469 | **Kernmotor:** 3-laags afspeelpipeline (`evalueerSpeelKaartMetTrace`, `evalueerSpeelKaartSync`, `evalueerSpeelKaartPipeline`), inclusief uitkomsten, tegenspel, signaleren en Leider-heuristieken. |
| `src/engine/play/cardPlayRuleCatalog.ts` | 459 | **Centrale regelcatalogus:** 24 gedefinieerde kaartspelregels (18 geïmplementeerd, 1 gepland, 5 solver/systeem). |
| `src/engine/ai/ddsStrategy.ts` | 247 | **Laag 3 Solver:** WASM Double Dummy Solver (`berekenDDS`) integratie voor wiskundig optimale zettingen. |
| `src/engine/ai/planVanAanpak.ts` | 361 | **Dummy-analyse & Speelplan:** Directe slagen tellen, snitkansen, tenaces, lengte-ontwikkeling en troeftrekken. |
| `src/engine/saSpeelplan.ts` | 136 | **Sans Atout Speelplan (NBB Groen 9):** 7-stappenplan, vaste slagen, tekort, werkkleur en ophouden (hold-up van het Aas in slag 1 of 2). |
| `src/engine/ai/handCounting.ts` | 345 | **Handentelling & Veiling-prior:** Statistisch afleiden van kleurlengtes en HCP-grenzen uit het biedverloop. |
| `src/engine/players/robotPlayer.ts` | 292 | **Robotspeler:** Koppelt `GameTable` aan `playPipeline`, initialiseert het `PlanVanAanpak` en beheert traces. |
| `src/engine/play.ts` | 204 | **Wettelijke WBF Law 44 Regels:** Bekennen (`kanVolgenMetKleur`), renonce (`magKaartSpelen`), slagwinnaar bepalen (`determineSlagWinnaar`). |
| `src/engine/table/gameTable.ts` | 610 | **Tafelsimulatie:** Orkestreert speelbeurten, valideert Law 44, houdt slagen bij en informeert spelers. |
| `src/engine/learningModeHelper.ts` | 425 | **Trainingshulp:** Genereert synchrone hints voor speelkaarten via `evalueerSpeelKaartSync`. |
| `src/types/cardPlayTracing.ts` | 83 | **Type-definities:** `PlayRole`, `DecisionSource`, `SignalSystem`, `SignalMeaning`, `CardPlayTrace`. |

---

### 1.2 Uitkomregels (Leads)

De uitkomstlogica bevindt zich in `src/engine/ai/playPipeline.ts` (regels 592–759 in de functie `evalueerUitkomstOfVoorspelen`) en volgt 8 hardgecodeerde regels in strikte volgorde:

1. **`LEAD_ACE_FROM_AK` (Aas van AK tegen troef):**
   - *Werking:* Speelt het Aas uit een A-H combinatie in een nevenkleur tegen een troefcontract.
   - *Status:* **Hardgecodeerd**. Er wordt geen onderscheid gemaakt tussen Acol (Heer van A-H) of Bridge TV (Heer van A-H sec vs. Aas).
2. **`LEAD_TOP_OF_SEQUENCE` (Hoogste van serie):**
   - *Werking:* Herkent reeksen van 3 honneurs (H-V-B, V-B-10, B-10-9) en gebroken series (H-V-10) en speelt de hoogste kaart.
   - *Status:* **Hardgecodeerd**. Interne series (bijv. 10 van H-10-9 of B van A-B-10) worden nog niet specifiek herkend.
3. **`LEAD_PARTNERS_SUIT` (Partners geboden kleur):**
   - *Werking:* Zoekt in `context.biedverloop` naar een kleur van partner. Speelt hoog van twee (doubleton) of laagste van drie of meer.
   - *Status:* **Hardgecodeerd**.
4. **`LEAD_SINGLETON` (Singleton tegen troef):**
   - *Werking:* Speelt een singleton in een nevenkleur (mits geen Aas) tegen een troefcontract voor latere aftroevers.
   - *Status:* **Hardgecodeerd**.
5. **`LEAD_FOURTH_FROM_LONGEST` (4e van boven):**
   - *Werking:* Selecteert de langste (en sterkste) kleur met $\ge 4$ kaarten en kiest `kaarten[3]` (de 4e kaart). Dit geldt zowel tegen SA als tegen troef indien geen serie aanwezig is.
   - *Status:* **Hardgecodeerd**. Geen ondersteuning voor 1e/3e/5e of kleintje-plaatje.
6. **`LEAD_TOP_OF_DOUBLETON` (Hoogste van doubleton):**
   - *Werking:* Speelt de hoogste kaart van een 2-kaart tegen troef.
   - *Status:* **Hardgecodeerd**.
7. **`LEAD_ACE_FROM_AK` / Cash Ace (Directe winstkaart):**
   - *Werking:* Incasseert een los Aas indien geen eerdere regel matcht.
   - *Status:* **Hardgecodeerd**.
8. **`LEAD_TRUMP` (Troefuitkomst fallback):**
   - *Werking:* Speelt laagste troef uit om introevers bij de leider tegen te gaan.
   - *Status:* **Hardgecodeerd**.

> **Conclusie Uitkomregels:** Alle uitkomsten zijn **100% hardgecodeerd** in TypeScript. Er is géén koppeling met de velden `uitkomstTegenKleur` en `uitkomstTegenSA` uit het actieve biedsysteemprofiel. Afspraken zoals *1e/3e/5e*, *kleintje-plaatje*, *2e van slechte kleuren* of *MUD* bestaan niet in de logica.

---

### 1.3 Seinsystemen (Tegenspel)

In `src/types/cardPlayTracing.ts` is `SignalSystem` gedefinieerd als:
```typescript
export type SignalSystem = 'STANDARD_HIGH_LOW' | 'SCHIEDAMS_DISCARD';
```

De implementatie bevindt zich op twee plekken in `src/engine/ai/playPipeline.ts`:

1. **Afwerpen bij Renonce (`evalueerAfwerpMetSignaal`, regels 262–423):**
   - **`SCHIEDAMS_DISCARD` (Kleurpreferentie):**
     - Zwart vraagt rood: 7–10 in ♠/♣ vraagt ♥; 2–5 in ♠/♣ vraagt ♦.
     - Rood vraagt zwart: 7–10 in ♥/♦ vraagt ♠; 2–5 in ♥/♦ vraagt ♣.
     - Kaart 6 is neutraal (`SIG_SCHIEDAMS_NEUTRAL_6`).
     - Bij afwezigheid van een preferentie: hoog ontmoedigt (`SIG_SCHIEDAMS_DISCOURAGE_HIGH`).
   - **`STANDARD_HIGH_LOW` (Aan/Af):**
     - Hoge spotkaart (7–10) in de gewenste sterke kleur moedigt aan (`SIG_STD_ATTITUDE_ENCOURAGE`).
     - Laagste kaart in een zwakke kleur moedigt af (`SIG_STD_ATTITUDE_DISCOURAGE`).

2. **3e Hand Bekennen onder Partner's Winnende Kaart (regels 900–980):**
   - Als partner veilig wint en er zijn $\ge 2$ spotkaarten ($\le 10$):
     - **Standaard Hoog-Laag:** Hoog = aan (`SIG_STD_ATTITUDE_ENCOURAGE`), Laag = af (`SIG_STD_ATTITUDE_DISCOURAGE`).
     - **Schiedams Seinen:** Laag = aan (`SIG_SCHIEDAMS_ENCOURAGE_LOW`), Hoog = af (`SIG_SCHIEDAMS_DISCOURAGE_HIGH`).

#### Wat ontbreekt er aan Seinsystemen?
- **Distributie / Tellen:** De regels `SIG_STD_COUNT_EVEN` en `SIG_STD_COUNT_ODD` zijn geregistreerd in `CardPlayRuleCatalog`, maar worden in de engine **nerfens geëvalueerd of gespeeld**.
- **Kleurpreferentie / Lavinthal bij aftroeven:** Hoewel Bridge TV dit definieert (`"Lavinthal bij aftroever"`), ontbreekt de logica die bij het voorspelen van een aftroever voor partner aangeeft welke kleur terug moet worden gespeeld.
- **Smith-echo:** Ontbreekt volledig.
- **Geheugen / Signaal-interpretatie door de partner:** Hoewel een bot een signaalkaart kan *leggen*, leest de verdedigende partner dit signaal in de volgende slag **niet** uit. De bots hebben geen *partner-signaal inferentiemodule*.

---

### 1.4 Afspeel- en Tegenspeltactieken

#### A. Leider-heuristieken (`playPipeline.ts`, `planVanAanpak.ts` & `saSpeelplan.ts`)
- **Troeftrekken (`DEC_DRAW_TRUMPS`):** Wordt uitgevoerd als `planVanAanpak.troefTrekkenNodig === true` (geëvalueerd op basis van troeflengte en risico's).
- **Introeven in de korte hand (`DEC_RUFF_IN_SHORT_HAND`):** Detecteert renonce in de dummy in een nevenkleur terwijl dummy troeven bezit.
- **Snijden / Finesses (`DEC_FINESSE`):** Detecteert A-V tenace in dummy over ontbrekende Heer, of H-B tenace over ontbrekende Vrouw, en leidt klein vanuit de hand.
- **Ophouden / Hold-up (`DEC_HOLD_UP` in `saSpeelplan.ts`):** Houdt in SA-contracten het Aas op in slag 1 of 2 om de communicatie tussen de tegenspelers te breken.
- **Werkkleur ontwikkelen (`DEC_DEVELOP_LONG_SUIT` & `DEC_SA_PLAN`):** Berekent vaste slagen en tekort conform NBB Groen 9 en bouwt slagen op in de langste/sterkste werkkleur.
- **Entreebeheer (`DEC_UNBLOCK_ENTRIES`):** Staat als `planned` in de catalogus; nog niet actief geïmplementeerd.

#### B. Tegenspel-heuristieken (`playPipeline.ts`)
- **2e Hand:** `DEF_SECOND_HAND_LOW` (tweede man laag) en `DEF_COVER_HONOR_WITH_HONOR` (honneur dekken met honneur op H, V, B).
- **3e Hand:** `DEF_THIRD_HAND_HIGH` (derde man hoog), `DEF_THIRD_HAND_LOWEST_OF_EQUALS` (laagste van gelijke honneurs, bijv. Vrouw uit H-V), en `DEF_THIRD_HAND_ECONOMICAL` (zuinig onder partner winnaar).
- **4e Hand:** `DEF_PARTNER_PROTECTION` (slag niet overnemen van partner), `DEF_FOURTH_HAND_CHEAPEST_WIN` (goedkoopste winnaar), `DEF_FOURTH_HAND_DUCK` (laagste duiken).
- **Aftroeven:** `DEF_RUFF_OR_OVERRUFF` (laagste winnende troef) en `DEF_AVOID_UNDERRUFF_DISCARD` (geen waardeloze troef verspillen bij overtroef).

#### C. Analytische Hook (Double Dummy Solver / Monte Carlo)
- `ddsStrategy.ts` wikkelt de C++/WASM solver (`berekenDDS`) in. Indien `analytischeKiezer` of `gebruikDds` actief is in `RobotOpties`, evalueert de solver alle legale kaarten en kiest de mathematisch optimale kaart (`SOLVER_DDS_OPTIMAL`).

---

## 2. Biedlogica buiten het Modulaire JSON-systeem

### 2.1 Dode / Legacy Procedurele Biedfuncties in `src/engine/biddingEngine.ts`

In `src/engine/biddingEngine.ts` bevinden zich circa **600 regels verouderde, hardgecodeerde TypeScript biedfuncties** die dateren van vóór de invoering van het modulaire JSON-regelsysteem:

1. **`bepaalAntwoordOpOpening` (regels 420–620):**
   - Hardgecodeerde antwoorden op 1SA, 1♥/♠ en 1♣/♦.
   - *Status:* **Volledig ongebruikt**. Wordt nergens in `src/` of in `test/` aangeroepen.
2. **`bepaalVolgbod` (regels 623–705):**
   - Hardgecodeerde 1- en 2-niveau volgboden en 1SA volgbod (15–18 HCP).
   - *Status:* **Volledig ongebruikt** buiten een interne referentie in `bepaalCompetitiefBod`.
3. **`bepaalCompetitiefBod` (regels 708–1050):**
   - Hardgecodeerde negatieve doubles, steunbiedingen en herbiedingen na tussenbieden.
   - *Status:* **Volledig ongebruikt**. Wordt nergens in de applicatie aangeroepen.
4. **`bepaalNatuurlijkeOpening` / `bepaalOpeningsBod` (regels 70–139):**
   - Hardgecodeerde openingen (15–17 SA, 5-kaart hoog, langste minor).
   - *Status:* Wordt in de daadwerkelijke app (GameTable, RobotSpeler, HandComposer) **niet meer gebruikt** (die gebruiken `bepaalBieding` -> `bepaalBiedingMetJSON`), maar heeft nog wel een aantal oude unit-tests in `test/bidding-engine.test.ts`.

### 2.2 Hulpbestanden & Hardgecodeerde Tabellen

- **`src/engine/biddingTactics.ts` (142 regels):**
  - Bevat `bepaalKwetsbaarheidSituatie`, `berekenAgressieModifier`, `wetVanTotaleSlagenNiveau`, `isPreemptGeschikt`, `bepaalPreemptOpening`.
  - Wordt alleen nog geïmporteerd door `biddingEngine.ts` en is grotendeels redundant geworden door de JSON-regelcondities (`kwetsbaarheid`, `totaleTroeven`, `distribution`).
- **`src/engine/biddingAnalysis.ts` (regels 36–47):**
  - Bevat een hardgecodeerde `FAMILIE_NAAM_ALIASSEN` tabel voor oude familienamen (`stayman-klassiek`, `minor-transfers-uit`, etc.).
- **`src/engine/biddingValidator.ts` (regels 42–48):**
  - Bevat een hardgecodeerde `legacyFamilieAliassen` set (`opening-1sa`, `stayman`, `blackwood-rkc`, `preempts`, `opening-1-kleur`).

---

## 3. Koppeling tussen BiedSysteemData en de Tegenspel-AI

### 3.1 Huidige Architectuur & Discrepantie

In `src/engine/biddingSchema.ts` is `uitkomenEnSignaleren` als volgt gedefinieerd:
```typescript
export interface UitkomenEnSignalerenConfig {
  uitkomstTegenKleur: string;
  uitkomstTegenSA: string;
  aanloopSignaal: string;
  afwerpSignaal: string;
  tellenSignaal: string;
  opmerkingen?: string;
}
```

In `examples/bridge-tv/bridge-tv.json` staat bijvoorbeeld:
```json
"uitkomenEnSignaleren": {
  "uitkomstTegenKleur": "1e / 3e / 5e (AH sec = Heer; van series hoogste)",
  "uitkomstTegenSA": "Kleintje plaatje, 2e van slechte kleuren, hoogste van (interne) series",
  "aanloopSignaal": "Laag = aan, Hoog = af",
  "afwerpSignaal": "Laag = aan, Hoog = af (Lavinthal bij aftroever)",
  "tellenSignaal": "Laag = even, Hoog = oneven (Lavinthal bij aftroever)"
}
```

### 3.2 Waar de Verbinding Nu Doorgesneden Is

1. **Alleen UI & PDF-weergave:**
   - Deze velden worden momenteel **uitsluitend gebruikt als informatieve tekst** op de visuele systeemkaart (`ConventionManagerView.tsx`) en in de PDF-export (`SysteemkaartPdfView.tsx`, `systemCardHelpers.ts`).
2. **Geen overdracht naar Speeltafel of Bots:**
   - In `GameTable.tsx` (regels 489–520) worden de `RobotSpeler`-instanties aangemaakt met:
     ```typescript
     signalSystem: preferencesRef.current.signalSystem ?? 'STANDARD_HIGH_LOW'
     ```
   - De speeltafel leest het seinsysteem dus uit de algemene gebruikersvoorkeuren (`userPreferencesStore`), en **niet** uit het actieve biedsysteem van het paar!
3. **Geen Gestructureerde Data:**
   - De velden in `uitkomenEnSignaleren` zijn vrije tekststrings. Er is geen parser of enum die tekst zoals `"1e / 3e / 5e"` of `"Laag = aan, Hoog = af"` omzet in gedragsinstructies voor de robot.
4. **Vaste AI-keuzes:**
   - Zowel spelers met `nbb-biedermeijer-groen` als spelers met `bridge-tv-v1-12` komen aan tafel altijd uit met *4e van boven* en seinen standaard *Hoog-Laag*, ongeacht wat er op hun systeemkaart staat.

---

## 4. Conclusie & Stappenplan voor Vervolgsessies

### Samenvatting
1. **Kaartspelmotor:** De basis van de 3-laags afspeelmotor staat stevig (Wettelijk filter, duidelijke 2e/3e/4e hand regels, snit, troeftrekken, DDS en hold-up), maar de verdediging kent slechts 2 vaste seinstijlen en mist distributiesignalen, Lavinthal-sturing en partner-interpretatie.
2. **Biedengine:** De actieve biedengine is 100% JSON-gedreven, maar bevat nog circa 600 regels dode legacy TypeScript functies (`bepaalAntwoordOpOpening`, `bepaalVolgbod`, `bepaalCompetitiefBod`) die veilig gesaneerd kunnen worden.
3. **Systeemkoppeling:** `uitkomenEnSignaleren` fungeert momenteel puur als statische tekst op de systeemkaart. De tegenspel-AI leest deze instellingen in het geheel niet uit.

### Aanbevolen Roadmap
- **Fase A (Modulair Seinsysteem & Uitkomsten Model):** Breid `UitkomenEnSignalerenConfig` uit met gestructureerde enums/keys (naast de vrije tekstlabels) voor uitkomststijl tegen troef/SA, aanloopsignalen (hoog-aan vs. laag-aan) en afwerpsignalen (Lavinthal vs. direct).
- **Fase B (Koppeling Speeltafel):** Laat `GameTable.tsx` het geconfigureerde signaal- en uitkomstsysteem van het actieve biedsysteem (NZ of OW) meegeven aan `RobotSpeler` en `SpeelContext`.
- **Fase C (Uitbreiding `playPipeline.ts`):** Implementeer 1e/3e/5e en kleintje-plaatje uitkomsten en verbindt de signaalinterpretatie tussen partners.
- **Fase D (Opschoning Legacy Biedcode):** Sanering van de dode procedurele functies uit `biddingEngine.ts`.
