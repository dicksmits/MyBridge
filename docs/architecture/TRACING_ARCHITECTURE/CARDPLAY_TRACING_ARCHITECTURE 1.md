# Architectuurdocument: Card Play Tracing & Inspector (Fase 3)

**Document:** `docs/architecture/CARDPLAY_TRACING_ARCHITECTURE.md`  
**Status:** Vastgesteld ontwerp (klaar voor implementatie)  
**Onderdeel van:** Inspection & Traceability Suite (Fase 3 — Afspel & Kaartspel)  

---

## 1. Doel en Architectuurprincipes

Fase 3 breidt de *Inspection & Traceability Suite* van MyBridge uit van het bieden (Fase 1 & 2) naar het **afspelen en tegenspelen**. Elke gespeelde kaart (slag 1 t/m 13, 52 kaarten per spel) moet inzichtelijk en verklaarbaar zijn voor zowel de bridgestudent (*Trainer Mode*) als de ontwikkelaar/architect (*Developer Mode*).

### Kernprincipes
1. **Single Source of Truth (Inline Trace-generatie):**  
   De `CardPlayTrace` wordt **inline** gegenereerd op het moment dat de afspel-engine een kaart kiest. Er vindt géén losse herberekening achteraf plaats, zodat architecturale drift tussen beslissingslogica en uitleg volledig wordt uitgesloten.
2. **Geheugen- en Performancebeheersing:**  
   Tijdens Monte Carlo- of DDS-simulaties worden duizenden takken geëvalueerd, maar per gespeelde kaart wordt uitsluitend de **uiteindelijke keuze** inclusief een compacte `simulationSummary` bewaard (maximaal 52 `CardPlayTrace`-records per spel).
3. **Eerlijk Spel vs. Volledige Transparantie:**  
   - **Trainer Mode:** Toont uitsluitend uitleg gebaseerd op publieke en eerlijk afleidbare informatie (eigen hand, dummy, reeds gespeelde kaarten, contract en biedverloop).
   - **Developer Mode:** Toont de volledige interne beslisboom, kandidaatkaarten, regel-evaluaties en eventuele DDS-/simulatiescores.

---

## 2. Datamodel (`src/engine/bridge/playTracing.ts`)

```typescript
export type PlayRole = 'DECLARER' | 'DUMMY' | 'DEFENDER_LHO' | 'DEFENDER_RHO';

export type PlayRuleCategory =
  | 'OPENING_LEAD'      // Uitkomsten (slag 1)
  | 'DEFENSIVE_PLAY'    // Tegenspel (2e/3e man, signalen, aftroeven)
  | 'DECLARER_PLAY'     // Leider/dummy (troef trekken, snit, introeven, vrijspelen)
  | 'SOLVER_HEURISTIC'; // Rekenkundige evaluaties / DDS / entreebeheer

export type DecisionSource =
  | 'FORCED_SINGLE_CARD' // Slechts één legale kaart (bekennen)
  | 'RULE_BASED'         // Harde bridge-regel (bijv. 4e van boven, 3e man hoog)
  | 'HEURISTIC'          // Tactische heuristiek (bijv. snit nemen, deblokkeren)
  | 'DDS_SIMULATION';    // Double Dummy Solver / Monte Carlo slagoptimalisatie

export type SignalSystem = 'STANDARD_HIGH_LOW' | 'SCHIEDAMS_DISCARD';

export type SignalMeaning =
  | 'ATTITUDE_ENCOURAGE'   // Aan-signaal (Hoog-laag standaard)
  | 'ATTITUDE_DISCOURAGE'  // Af-signaal (Hoog-laag standaard)
  | 'COUNT_EVEN'           // Even aantal kaarten (Hoog-laag standaard)
  | 'COUNT_ODD'            // Oneven aantal kaarten (Hoog-laag standaard)
  | 'SUIT_PREFERENCE_SPADES'   // Schiedams: hoge rode kaart (7-10 in ♥/♦) vraagt ♠
  | 'SUIT_PREFERENCE_HEARTS'   // Schiedams: hoge zwarte kaart (7-10 in ♠/♣) vraagt ♥
  | 'SUIT_PREFERENCE_DIAMONDS' // Schiedams: kleine zwarte kaart (2-5 in ♠/♣) vraagt ♦
  | 'SUIT_PREFERENCE_CLUBS'    // Schiedams: kleine rode kaart (2-5 in ♥/♦) vraagt ♣
  | 'NEUTRAL_6'                // Schiedams: kaart 6 is neutraal
  | 'NONE';

export interface CandidatePlayTrace {
  card: string;              // Bijv. '♠H'
  score: number;             // Interne heuristische/engine-score
  expectedTricks?: number;   // Verwacht aantal slagen (indien DDS/simulatie actief)
  ruleId?: string;           // Gekoppelde regel uit CardPlayRuleCatalog
  reason: string;            // Korte onderbouwing voor deze kandidaat
}

export interface PlayContextSnapshot {
  trickNumber: number;       // 1 t/m 13
  playIndexInTrick: number;  // 1 (uitkomst) t/m 4
  seat: 'N' | 'O' | 'Z' | 'W';
  role: PlayRole;
  contract: string;          // Bijv. '4♠' of '3SA'
  trumpSuit: '♠' | '♥' | '♦' | '♣' | null;
  ledSuit: '♠' | '♥' | '♦' | '♣' | null;
  remainingTrumpsEstimate?: number;
  activeSignalSystem: SignalSystem;
}

export interface CardPlayTrace {
  id: string;                // Bijv. 'T3-P2-O' (Slag 3, 2e kaart, Oost)
  chosenCard: string;        // Bijv. '♦9'
  decisionSource: DecisionSource;
  matchedRuleId?: string;
  signalMeaning: SignalMeaning;
  context: PlayContextSnapshot;
  candidates: CandidatePlayTrace[];
  trainerExplanation: string;   // Menselijke bridge-uitleg (zonder spieken)
  developerSummary: string;     // Technische samenvatting incl. DDS/heuristiek
}
```

---

## 3. Regelcatalogus (`CardPlayRuleCatalog`)

Naar analogie van de `BiddingRuleCatalog` wordt een centrale **`CardPlayRuleCatalog`** opgezet die alle bestaande afspel- en tegenspelregels in de engine inventariseert en voorziet van een implementatiestatus (**✅ Geïmplementeerd** vs. **⬜ Gepland**).

### Categorieën
1. **`OPENING_LEAD` (Uitkomsten):**
   - Hoogste van een serie (vanaf 3 aaneengesloten honneurs of gebroken serie).
   - 4e van boven van langste kleur (tegen SA zonder serie).
   - Partner's geboden kleur starten.
   - Singleton uitkomen tegen troefcontract.
   - Aas van A-H tegen troefcontract.
2. **`DEFENSIVE_PLAY` (Tegenspel):**
   - 2e man laag / 3e man hoog.
   - Dekken met een honneur op een honneur (mits zinvol).
   - Signaalgeving (Standaard Hoog-laag & Schiedams seinen).
   - Aftroeven en troef spelen om introeven te voorkomen.
3. **`DECLARER_PLAY` (Leider & Dummy):**
   - Slagen tellen (SA) vs. verliezers tellen (troef).
   - Troef trekken vs. eerst introeven in de korte hand.
   - Snit nemen (enkelvoudig, dubbel, gevaarlijke hand vermijden).
   - Vrijspelen / vrijtroeven van een zijkleur en entreebeheer / deblokkeren.
4. **`SOLVER_HEURISTIC` (Simulatie & Optimalisatie):**
   - Double Dummy Solver (DDS) / Monte Carlo slag-evaluatie.

---

## 4. Signaalafspraken (Standaard & Schiedams Seinen)

De robot-verdediging ondersteunt twee configureerbare signaalsystemen (instelbaar via de spel-/systeemkaartopties en zichtbaar in de `CardPlayTrace`):

### 4.1 Standaard Nederlands (`STANDARD_HIGH_LOW` — Default)
- **Aan/af-signaal (Attitude):** Hoog-laag = aan (moedigt vervolg in deze kleur aan); laag-hoog = af.
- **Distributiesignaal (Count):** Hoog-laag = even aantal kaarten (2 of 4); laag-hoog = oneven aantal kaarten (1, 3 of 5).

### 4.2 Schiedams Seinen (`SCHIEDAMS_DISCARD` — Alternatief bij renonceren)
Toepasbaar bij niet-bekennen (zowel in SA als in troef), gebaseerd op het principe *"Zwart vraagt om rood, rood vraagt om zwart"*:
- **Kleine zwarte kaart (`2, 3, 4, 5` in ♠ of ♣):** vraagt om de lage rode kleur (**♦**).
- **Hoge zwarte kaart (`7, 8, 9, 10` in ♠ of ♣):** vraagt om de hoge rode kleur (**♥**).
- **Kleine rode kaart (`2, 3, 4, 5` in ♥ of ♦):** vraagt om de lage zwarte kleur (**♣**).
- **Hoge rode kaart (`7, 8, 9, 10` in ♥ of ♦):** vraagt om de hoge zwarte kleur (**♠**).
- **De 6 (`♠6, ♥6, ♦6, ♣6`):** is **neutraal** (geen kleurvoorkeur).
- **Niets te seinen:** Bij gebrek aan kleurvoorkeur wordt een kaart gespeeld die verwijst naar de kleur die op dat moment niet bekend kan worden, of een neutrale 6.

---

## 5. DDS & Simulatie-transparantie

Wanneer de afspel-engine meerdere kandidaatkaarten evalueert:
1. Wordt per kandidaatkaart de toegepaste heuristiek of regel geregistreerd (`ruleId` en `reason`).
2. Indien de engine een DDS- of Monte Carlo-simulatie uitvoert, wordt het verwachte aantal slagen (`expectedTricks`) opgeslagen op `CandidatePlayTrace`.
3. In **Trainer Mode** wordt uitsluitend `trainerExplanation` getoond, opgesteld vanuit het gezichtspunt van de zichtbare kaarten en het biedverloop.
4. In **Developer Mode** wordt de volledige lijst `candidates` inclusief `score`, `expectedTricks` en `decisionSource` gerenderd.

---

## 6. UI-integratie op de Kaartentafel

De afspel-inspectie wordt naadloos geïntegreerd in het bestaande Inspector-zijpaneel op de Kaartentafel:
1. **Tabblad-uitbreiding in de Inspector:**
   - **Biedverloop:** Bestaande `BiddingInspector` (bereikbaar tijdens én na het bieden).
   - **Slagverloop (`PlayInspector`):** Nieuwe weergave met een interactieve **slag-selector (`Slag 1` t/m `Slag 13`)** en de 4 gespeelde kaarten per slag (`N`, `O`, `Z`, `W`). Klikken op een kaart op de kaartentafel of in de slag-selector opent direct de bijbehorende `CardPlayTrace`.
   - **Regelcatalogus:** Gecombineerd overzicht met subtabs voor *Biedregels* (`BiddingRuleCatalog`) en *Afspelregels* (`CardPlayRuleCatalog`) inclusief status-vinkjes (✅ / ⬜).
2. **Systeemkaart-instelling:**
   - Keuzeschakelaar tussen *Standaard (Hoog-laag aan/even)* en *Schiedams seinen (kleurvoorkeur bij renonceren)*.

---

## 7. Fasering van Implementatie (Volgende Sessies)

- **Stap 3A:** Datamodel (`playTracing.ts`), `CardPlayRuleCatalog` en inline koppeling in de afspel-engine (inclusief `STANDARD_HIGH_LOW` en `SCHIEDAMS_DISCARD`).
- **Stap 3B:** UI-integratie van de `PlayInspector` (slag-selector `1..13`, kaart-klik op de kaartentafel, Trainer/Developer weergave) en de signaal-toggle in de instellingen.
- **Stap 3C:** Stapsgewijze uitbreiding en verfijning van afspelregels (o.a. op basis van toekomstige lesbrieven).