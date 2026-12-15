/**
 * Datamodel voor Fase 3: Card Play Tracing & Inspector.
 *
 * Gebaseerd op docs/architecture/TRACING_ARCHITECTURE/CARDPLAY_TRACING_ARCHITECTURE 1.md.
 * Pure TypeScript-definities zonder UI- of DOM-afhankelijkheden (Grondregel B10).
 */

export type PlayRole = 'DECLARER' | 'DUMMY' | 'DEFENDER_LHO' | 'DEFENDER_RHO';

export type DutchPlayRole =
  | 'uitkomst'
  | '2e_hand'
  | '3e_hand'
  | '4e_hand'
  | 'leider'
  | 'dummy';

export type PlayRuleCategory =
  | 'OPENING_LEAD'      // Uitkomsten (slag 1)
  | 'DEFENSIVE_PLAY'    // Tegenspel (2e/3e/4e hand, signalen, aftroeven)
  | 'DECLARER_PLAY'     // Leider/dummy (troef trekken, snit, introeven, vrijspelen)
  | 'SOLVER_HEURISTIC'; // Rekenkundige evaluaties / DDS / entreebeheer / gedwongen zet

export type DecisionSource =
  | 'FORCED_SINGLE_CARD' // Slechts één legale kaart (bekennen, WBF Law 44)
  | 'RULE_BASED'         // Harde bridge-regel (bijv. 4e van boven, 3e man hoog)
  | 'HEURISTIC'          // Tactische heuristiek (bijv. snit nemen, introeven)
  | 'DDS_SIMULATION';    // Double Dummy Solver / Monte Carlo slagoptimalisatie

export type SignalSystem = 'STANDARD_HIGH_LOW' | 'SCHIEDAMS_DISCARD';

export type SignalMeaning =
  | 'ATTITUDE_ENCOURAGE'        // Aan-signaal (Standaard hoog, Schiedams laag)
  | 'ATTITUDE_DISCOURAGE'       // Af-signaal (Standaard laag, Schiedams hoog)
  | 'COUNT_EVEN'                // Even aantal kaarten (Hoog-laag standaard)
  | 'COUNT_ODD'                 // Oneven aantal kaarten (Hoog-laag standaard)
  | 'SUIT_PREFERENCE_SPADES'    // Schiedams: hoge rode kaart (7-10 in ♥/♦) vraagt ♠
  | 'SUIT_PREFERENCE_HEARTS'    // Schiedams: hoge zwarte kaart (7-10 in ♠/♣) vraagt ♥
  | 'SUIT_PREFERENCE_DIAMONDS'  // Schiedams: kleine zwarte kaart (2-5 in ♠/♣) vraagt ♦
  | 'SUIT_PREFERENCE_CLUBS'     // Schiedams: kleine rode kaart (2-5 in ♥/♦) vraagt ♣
  | 'NEUTRAL_6'                 // Schiedams: kaart 6 is neutraal
  | 'NONE';

export type TraceSuitSymbol = '♠' | '♥' | '♦' | '♣';

export type TraceSeatCode = 'N' | 'O' | 'Z' | 'W';

export interface CandidatePlayTrace {
  card: string;              // Bijv. '♠H'
  score: number;             // Interne heuristische/engine-score
  expectedTricks?: number;   // Verwacht aantal slagen (indien DDS/simulatie actief)
  ruleId?: string;           // Gekoppelde regel uit CardPlayRuleCatalog
  reasonCode?: 'ALTERNATIVE_LEGAL_CARD'; // Taalonafhankelijke reden-code voor UI-vertaling
  reason: string;            // Korte onderbouwing voor deze kandidaat
}

export interface PlayContextSnapshot {
  trickNumber: number;       // 1 t/m 13
  playIndexInTrick: number;  // 1 (uitkomst) t/m 4
  seat: TraceSeatCode;
  role: PlayRole;
  dutchRole: DutchPlayRole;
  contract: string;          // Bijv. '4♠' of '3SA'
  trumpSuit: TraceSuitSymbol | null;
  ledSuit: TraceSuitSymbol | null;
  remainingTrumpsEstimate?: number;
  activeSignalSystem: SignalSystem;
}

export interface CardPlayTrace {
  id: string;                // Bijv. 'T3-P2-O' (Slag 3, 2e kaart, Oost)
  chosenCard: string;        // Bijv. '♦9'
  decisionSource: DecisionSource;
  matchedRuleId: string;     // Verplicht gekoppeld aan CardPlayRuleCatalog (geen wees-traces)
  signalMeaning: SignalMeaning;
  context: PlayContextSnapshot;
  candidates: CandidatePlayTrace[];
  trainerExplanation: string;   // Menselijke bridge-uitleg (zonder spieken)
  developerSummary: string;     // Technische samenvatting incl. DDS/heuristiek
  simulationSummary?: string;   // Compacte samenvatting van simulatie indien gebruikt
  ddsOptimalCards?: string[];   // DDS-optimale kaarten (bijv. ['♥A', '♥H'])
  notes?: string[];             // Aanvullende opmerkingen & DDS-evaluatie-inzichten
}
