/**
 * Sessie 102 — Inspection & Traceability Suite (Biedarchitectuur Fase 1)
 *
 * Bevat:
 * - Datamodel voor BiddingTrace & TraceContext conform docs/architecture/TRACING_ARCHITECTURE
 * - Feature extraction: evaluateHandForTrace (HCP, verdeling, longestSuit, speelslagenkracht, stopper in vijandige kleur)
 * - Trace rule matching: koppeling aan NBB Biedermeijer Groen 1–4, verdedigende conventies (Lebensohl, Zwakke Twee) en standaardregels
 * - kiesBiedingMetTrace: transparante wrapper rond kiesBieding die optioneel/expliciet een volledige trace genereert
 */

import {
  BodType,
  Kleur as BiedKleur,
  type BiedContext,
  type Bieding,
  type BiedSysteemDefinitie,
} from '../../types/bidding';
import {
  Kleur as CardsKleur,
  type Hand,
} from '../../types/cards';
import {
  berekenHcp,
  berekenKleurlengtes,
  berekenZarPunten,
  evaluerenHand,
} from '../evaluator';
import {
  berekenSpeelslagen,
  kanInformatiedoubletPlaatsen,
} from '../conventions/nbbOvercallRules';
import {
  heeftStopperInKleur,
  isInformationalDoubleSituation,
} from '../conventions/informationalDouble';
import {
  bepaalTussenbodKleur,
} from '../conventions/lebensohlConvention';
import {
  bepaalZwakkeTweeKleur,
} from '../conventions/weakTwoInterference';
import {
  analyseerOpenerHerbiedingSituatie,
} from '../conventions/nbbOpenerRebid';
import {
  kiesBieding,
  kanOpenen,
  type NatuurlijkBiedOpties,
} from '../biddingEngine';

export type RuleCategory = 'NBB_LESSON' | 'DEFENSIVE_CONVENTION' | 'STANDARD';

export interface ConsideredRule {
  ruleId: string;
  ruleName: string;
  category: RuleCategory;
  matched: boolean;
  rejectionReason?: string;
}

export interface HandEvaluationTrace {
  hcp: number;
  zarPoints: number;
  distribution: number[]; // [Schoppen, Harten, Ruiten, Klaveren]
  longestSuitLength: number;
  playTricks: number;
  hasStopperInOpponentSuit: boolean;
}

export interface BiddingTrace {
  seat: 'North' | 'East' | 'South' | 'West';
  auctionHistory: string[];
  handEvaluation: HandEvaluationTrace;
  consideredRules: ConsideredRule[];
  selectedBid: {
    bid: string;
    triggeringRuleId: string;
    humanExplanation: string;
  };
  rejectedAlternativeBids: {
    bid: string;
    reason: string;
  }[];
}

export interface TraceContext {
  developerMode?: boolean;
  trainerMode?: boolean;
}

const BIED_NAAR_CARDS_KLEUR: Record<BiedKleur, CardsKleur | undefined> = {
  [BiedKleur.Schoppen]: CardsKleur.Schoppen,
  [BiedKleur.Harten]: CardsKleur.Harten,
  [BiedKleur.Ruiten]: CardsKleur.Ruiten,
  [BiedKleur.Klaveren]: CardsKleur.Klaveren,
  [BiedKleur.SansAtout]: undefined,
};

const CARDS_TO_BIED_KLEUR: Record<CardsKleur, BiedKleur> = {
  [CardsKleur.Schoppen]: BiedKleur.Schoppen,
  [CardsKleur.Harten]: BiedKleur.Harten,
  [CardsKleur.Ruiten]: BiedKleur.Ruiten,
  [CardsKleur.Klaveren]: BiedKleur.Klaveren,
};

const KLEUR_SYMBOLEN: Record<BiedKleur, string> = {
  [BiedKleur.Schoppen]: '♠',
  [BiedKleur.Harten]: '♥',
  [BiedKleur.Ruiten]: '♦',
  [BiedKleur.Klaveren]: '♣',
  [BiedKleur.SansAtout]: 'SA',
};

const SEAT_MAP: Record<string, 'North' | 'East' | 'South' | 'West'> = {
  noord: 'North',
  oost: 'East',
  zuid: 'South',
  west: 'West',
  north: 'North',
  east: 'East',
  south: 'South',
};

/**
 * Converteert een Bieding object naar een menselijke string (bijv. "1♠", "1SA", "Pas", "Doublet").
 */
export function formatBidToString(bid: Bieding): string {
  if (bid.type === BodType.Pas) return 'Pas';
  if (bid.type === BodType.Double) return 'Doublet';
  if (bid.type === BodType.Redouble) return 'Redoublet';
  if (bid.type === BodType.Bod && bid.niveau && bid.kleur) {
    return `${bid.niveau}${KLEUR_SYMBOLEN[bid.kleur] ?? bid.kleur}`;
  }
  return 'Onbekend';
}

/**
 * Converteert het veilingverloop naar een compacte reeks strings.
 */
export function formatBiddingHistory(biedverloop?: readonly Bieding[]): string[] {
  if (!biedverloop || biedverloop.length === 0) return [];
  return biedverloop.map(formatBidToString);
}

/**
 * Detecteert of er een geopende kleur van de tegenpartij is.
 */
export function findOpponentSuit(context: BiedContext): CardsKleur | null {
  if (context.laatsteBiedingTegenstander?.kleur) {
    const ck = BIED_NAAR_CARDS_KLEUR[context.laatsteBiedingTegenstander.kleur];
    if (ck) return ck;
  }
  if (context.biedverloop && context.biedverloop.length > 0) {
    for (let i = context.biedverloop.length - 1; i >= 0; i--) {
      const b = context.biedverloop[i];
      if (b.type === BodType.Bod && b.kleur && b.kleur !== BiedKleur.SansAtout) {
        const ck = BIED_NAAR_CARDS_KLEUR[b.kleur];
        if (ck) return ck;
      }
    }
  }
  return null;
}

/**
 * Berekent de hand-evaluatiekenmerken voor de BiddingTrace.
 */
export function evaluateHandForTrace(hand: Hand, context: BiedContext): HandEvaluationTrace {
  const hcp = berekenHcp(hand);
  const zarPoints = berekenZarPunten(hand);
  const lengtes = berekenKleurlengtes(hand);
  const distribution = [
    lengtes[CardsKleur.Schoppen],
    lengtes[CardsKleur.Harten],
    lengtes[CardsKleur.Ruiten],
    lengtes[CardsKleur.Klaveren],
  ];
  const longestSuitLength = Math.max(...distribution);

  // Bepaal de langste kleur voor de basis-speelslagenberekening
  const kleuren = [CardsKleur.Schoppen, CardsKleur.Harten, CardsKleur.Ruiten, CardsKleur.Klaveren];
  let langsteKleur = CardsKleur.Schoppen;
  let maxL = -1;
  for (const k of kleuren) {
    if (lengtes[k] > maxL) {
      maxL = lengtes[k];
      langsteKleur = k;
    }
  }
  const playTricks = berekenSpeelslagen(hand, langsteKleur);

  const oppSuit = findOpponentSuit(context);
  const hasStopperInOpponentSuit = oppSuit ? heeftStopperInKleur(hand, oppSuit) : false;

  return {
    hcp,
    zarPoints,
    distribution,
    longestSuitLength,
    playTricks,
    hasStopperInOpponentSuit,
  };
}

/**
 * Bouwt een gedetailleerde BiddingTrace op voor de uitgebrachte bieding.
 */
export function createBiddingTrace(
  hand: Hand,
  context: BiedContext,
  selectedBid: Bieding,
  opties?: NatuurlijkBiedOpties,
  _systeem?: BiedSysteemDefinitie
): BiddingTrace {
  const handEval = evaluateHandForTrace(hand, context);
  const seatKey = context.speler ?? 'Zuid';
  const seat = SEAT_MAP[seatKey] ?? 'South';
  const auctionHistory = formatBiddingHistory(context.biedverloop);

  const consideredRules: ConsideredRule[] = [];
  const rejectedAlternativeBids: { bid: string; reason: string }[] = [];

  const beoordeling = evaluerenHand(hand);
  const oppSuit = findOpponentSuit(context);

  // Single Source of Truth: Gebruik context.ronde / context.fase uit biddingEngine.ts als poortwachter
  const ronde = context.ronde ?? context.fase ?? (
    (!context.biedverloop || context.biedverloop.length === 0 || context.biedverloop.every(b => b.type === BodType.Pas))
      ? 'opening'
      : 'volgbod'
  );
  const isOpeningFase = ronde === 'opening';

  // Herstel Non-Opening Pas: Tegenstander heeft geopend ALLEEN als er een echt bod (BodType.Bod) is en we in volgbod/competitieve ronde zitten
  const isTegenstanderBod = context.laatsteBiedingTegenstander?.type === BodType.Bod || (context.biedverloop?.some(b => b.type === BodType.Bod) ?? false);
  const heeftTegenstanderGeopend = (ronde === 'volgbod' || ronde === 'competitief') && Boolean(oppSuit || isTegenstanderBod);

  // --- Rule 1: NBB_GROEN_1_OPENING (Opening 1-kleur of 1SA) ---
  const kanOpen = kanOpenen(hand, opties);
  if (isOpeningFase) {
    if (kanOpen) {
      consideredRules.push({
        ruleId: 'NBB_GROEN_1_OPENING',
        ruleName: 'NBB Biedermeijer Groen 1 — Opening (15-17 NT of 12+ kleur)',
        category: 'NBB_LESSON',
        matched: selectedBid.type === BodType.Bod && (selectedBid.niveau === 1 || selectedBid.niveau === 2 || selectedBid.niveau === 3),
      });
    } else {
      consideredRules.push({
        ruleId: 'NBB_GROEN_1_OPENING',
        ruleName: 'NBB Biedermeijer Groen 1 — Opening',
        category: 'NBB_LESSON',
        matched: false,
        rejectionReason: `Onvoldoende openingskracht (HCP ${handEval.hcp} < 12)`,
      });
    }
  }

  // --- Rule 2: NBB_GROEN_4_INFODOUBLET (Informatiedoublet) ---
  if (heeftTegenstanderGeopend) {
    const isInfoSituation = isInformationalDoubleSituation(context);
    const oppBiedKleur = context.laatsteBiedingTegenstander?.kleur ?? (oppSuit ? CARDS_TO_BIED_KLEUR[oppSuit] : undefined);
    const kanDouble = isInfoSituation && oppBiedKleur ? kanInformatiedoubletPlaatsen(hand, oppBiedKleur) : false;
    if (isInfoSituation && kanDouble) {
      consideredRules.push({
        ruleId: 'NBB_GROEN_4_INFODOUBLET',
        ruleName: 'NBB Biedermeijer Groen 4 — Informatiedoublet (13+ HCP, kort in openingskleur, tolerantie)',
        category: 'NBB_LESSON',
        matched: selectedBid.type === BodType.Double,
      });
    } else if (isInfoSituation) {
      consideredRules.push({
        ruleId: 'NBB_GROEN_4_INFODOUBLET',
        ruleName: 'NBB Biedermeijer Groen 4 — Informatiedoublet',
        category: 'NBB_LESSON',
        matched: false,
        rejectionReason: handEval.hcp < 13
          ? `Onvoldoende punten voor doublet (HCP ${handEval.hcp} < 13)`
          : 'Geen geschikte verdeling (te lang in vijandelijke kleur of onvoldoende tolerantie)',
      });
    }
  }

  // --- Rule 3: NBB_GROEN_4_VOLG_NT (1SA-volgbod) ---
  if (heeftTegenstanderGeopend) {
    const isVolgNtKandidaat = handEval.hcp >= 15 && handEval.hcp <= 17 && beoordeling.evenwichtig && handEval.hasStopperInOpponentSuit;
    if (isVolgNtKandidaat) {
      consideredRules.push({
        ruleId: 'NBB_GROEN_4_VOLG_NT',
        ruleName: 'NBB Biedermeijer Groen 4 — 1SA-volgbod (15-17 HCP, evenwichtig met stop)',
        category: 'NBB_LESSON',
        matched: selectedBid.type === BodType.Bod && selectedBid.niveau === 1 && selectedBid.kleur === BiedKleur.SansAtout,
      });
    } else if (handEval.hcp >= 15 && handEval.hcp <= 17) {
      consideredRules.push({
        ruleId: 'NBB_GROEN_4_VOLG_NT',
        ruleName: 'NBB Biedermeijer Groen 4 — 1SA-volgbod',
        category: 'NBB_LESSON',
        matched: false,
        rejectionReason: !handEval.hasStopperInOpponentSuit
          ? 'Ontbrekende dekking / stop in de geopende kleur van tegenpartij'
          : 'Onevenwichtige handverdeling',
      });
    }
  }

  // --- Rule 4: NBB_GROEN_3_VOLGBOD (Regel van Twee en Drie) ---
  if (heeftTegenstanderGeopend && selectedBid.type !== BodType.Double && !(selectedBid.niveau === 1 && selectedBid.kleur === BiedKleur.SansAtout)) {
    const volgbodMatch = selectedBid.type === BodType.Bod && handEval.longestSuitLength >= 5;
    consideredRules.push({
      ruleId: 'NBB_GROEN_3_VOLGBOD',
      ruleName: 'NBB Biedermeijer Groen 3 — Volgbod (Regel van Twee en Drie, 5+ kaart)',
      category: 'NBB_LESSON',
      matched: volgbodMatch,
      rejectionReason: volgbodMatch ? undefined : 'Onvoldoende speelslagenkracht of geen 5+-kaart',
    });
  }

  // --- Rule 5: CONV_LEBENSOHL ---
  const tussenbod2Niveau = heeftTegenstanderGeopend ? bepaalTussenbodKleur(context) : null;
  if (tussenbod2Niveau) {
    consideredRules.push({
      ruleId: 'CONV_LEBENSOHL',
      ruleName: 'Lebensohl na 1SA-opening met vijandelijke storing op 2-niveau',
      category: 'DEFENSIVE_CONVENTION',
      matched: selectedBid.uitleg?.toLowerCase().includes('lebensohl') ?? false,
      rejectionReason: 'Niet van toepassing of niet geactiveerd',
    });
  }

  // --- Rule 6: CONV_WEAK_TWO_INTERFERENCE ---
  const zwakkeTweeKleur = heeftTegenstanderGeopend ? bepaalZwakkeTweeKleur(context) : null;
  if (zwakkeTweeKleur) {
    consideredRules.push({
      ruleId: 'CONV_WEAK_TWO_INTERFERENCE',
      ruleName: 'Verdediging tegen Zwakke Twee Opening (Leaping Lebensohl)',
      category: 'DEFENSIVE_CONVENTION',
      matched: selectedBid.uitleg?.toLowerCase().includes('leaping') ?? false,
      rejectionReason: 'Geen 5-5 verdeling met 14+ HCP',
    });
  }

  // --- Rule 7: NBB_GROEN_2_RESPONDER_HERBIEDING ---
  const responderHerbiedingMatch = selectedBid.uitleg?.includes('NBB Biedermeijer Groen 2');
  if (responderHerbiedingMatch) {
    consideredRules.push({
      ruleId: 'NBB_GROEN_2_RESPONDER_HERBIEDING',
      ruleName: 'NBB Biedermeijer Groen 2 — Herbieding van de Antwoordende Hand',
      category: 'NBB_LESSON',
      matched: true,
    });
  }

  // --- Rule 8: NBB_GROEN_1_OPENER_HERBIEDING ---
  const openerHerbiedingSituatie = analyseerOpenerHerbiedingSituatie(context);
  if (openerHerbiedingSituatie) {
    consideredRules.push({
      ruleId: 'NBB_GROEN_1_OPENER_HERBIEDING',
      ruleName: 'NBB Biedermeijer Groen 1 — Herbieding van de Openaar (minimum/medium/maximum)',
      category: 'NBB_LESSON',
      matched: true,
    });
  }

  // --- Triggering Rule & Human Explanation ---
  let triggeringRuleId = 'STANDARD';
  let humanExplanation = `Bod ${formatBidToString(selectedBid)} gespeeld conform standaardregels.`;

  if (selectedBid.type === BodType.Pas) {
    triggeringRuleId = 'STANDARD_PASS';
    humanExplanation = `Pas: hand bevat onvoldoende punten (${handEval.hcp} HCP) voor een opening of actie.`;
    rejectedAlternativeBids.push({
      bid: '1♣ / 1♦',
      reason: `Vereist minimaal 12 HCP (hand heeft ${handEval.hcp} HCP).`,
    });
  } else if (selectedBid.type === BodType.Double) {
    triggeringRuleId = 'NBB_GROEN_4_INFODOUBLET';
    humanExplanation = `Informatiedoublet: ${handEval.hcp} HCP met kortheid in de openingskleur en tolerantie voor alle ongeboden kleuren.`;
    rejectedAlternativeBids.push({
      bid: 'Pas',
      reason: 'Onacceptabel met 13+ HCP en uitstekende verdeling voor de overige kleuren.',
    });
  } else if (selectedBid.niveau === 1 && selectedBid.kleur === BiedKleur.SansAtout) {
    if (heeftTegenstanderGeopend) {
      triggeringRuleId = 'NBB_GROEN_4_VOLG_NT';
      humanExplanation = `1SA-volgbod: ${handEval.hcp} HCP, evenwichtige verdeling mét een dekking in de vijandelijke kleur.`;
    } else {
      triggeringRuleId = 'NBB_GROEN_1_OPENING';
      humanExplanation = `1SA opening: ${handEval.hcp} HCP met evenwichtige handverdeling (4333, 4432 of 5332).`;
    }
  } else if (selectedBid.uitleg?.toLowerCase().includes('antwoorder reverse')) {
    triggeringRuleId = 'NBB_BLAUW_1_ANTWOORDER_REVERSE';
    humanExplanation = selectedBid.uitleg;
    consideredRules.push({
      ruleId: 'NBB_BLAUW_1_REVERSE',
      ruleName: 'NBB Biedermeijer Blauw 1 — Reverse Bieden (5-4 tweekleurenspel, 12+ HCP)',
      category: 'NBB_LESSON',
      matched: true,
    });
  } else if (selectedBid.uitleg?.toLowerCase().includes('reversebod') || selectedBid.uitleg?.toLowerCase().includes('reverse')) {
    triggeringRuleId = 'NBB_BLAUW_1_OPENAAR_REVERSE';
    humanExplanation = selectedBid.uitleg;
    consideredRules.push({
      ruleId: 'NBB_BLAUW_1_REVERSE',
      ruleName: 'NBB Biedermeijer Blauw 1 — Reverse Bieden Verdelings- en Krachtvereiste',
      category: 'NBB_LESSON',
      matched: true,
    });
  } else if (selectedBid.uitleg?.includes('NBB Biedermeijer Groen 2')) {
    triggeringRuleId = 'NBB_GROEN_2_RESPONDER_HERBIEDING';
    humanExplanation = selectedBid.uitleg;
  } else if (selectedBid.uitleg?.includes('NBB Biedermeijer Groen 1')) {
    triggeringRuleId = 'NBB_GROEN_1_OPENER_HERBIEDING';
    humanExplanation = selectedBid.uitleg;
  } else if (isOpeningFase && selectedBid.type === BodType.Bod) {
    triggeringRuleId = 'NBB_GROEN_1_OPENING';
    humanExplanation = `Natuurlijke opening van ${formatBidToString(selectedBid)} met ${handEval.hcp} HCP en een goede kleur.`;
  } else if (heeftTegenstanderGeopend && selectedBid.type === BodType.Bod) {
    triggeringRuleId = 'NBB_GROEN_3_VOLGBOD';
    humanExplanation = `Volgbod ${formatBidToString(selectedBid)} gebaseerd op de Regel van Twee en Drie (${handEval.playTricks} speelslagen).`;
  }

  // Zorg dat de winnende regel altijd expliciet in consideredRules staat
  if (!consideredRules.some(r => r.ruleId === triggeringRuleId)) {
    consideredRules.unshift({
      ruleId: triggeringRuleId,
      ruleName: triggeringRuleId,
      category: triggeringRuleId.startsWith('NBB')
        ? 'NBB_LESSON'
        : triggeringRuleId.startsWith('CONV')
        ? 'DEFENSIVE_CONVENTION'
        : 'STANDARD',
      matched: true,
    });
  }

  return {
    seat,
    auctionHistory,
    handEvaluation: handEval,
    consideredRules,
    selectedBid: {
      bid: formatBidToString(selectedBid),
      triggeringRuleId,
      humanExplanation,
    },
    rejectedAlternativeBids,
  };
}

/**
 * Voert kiesBieding uit en retourneert zowel het gekozen bod als de volledige BiddingTrace.
 */
export function kiesBiedingMetTrace(
  hand: Hand,
  context: BiedContext,
  opties?: NatuurlijkBiedOpties,
  systeem?: BiedSysteemDefinitie,
  traceContext?: TraceContext
): { bid: Bieding; trace: BiddingTrace } {
  const bid = kiesBieding(hand, context, opties, systeem);
  const trace = createBiddingTrace(hand, context, bid, opties, systeem);

  // In Developer Mode of Trainer Mode wordt de trace ook direct aan het bod gekoppeld
  if (traceContext?.developerMode || traceContext?.trainerMode) {
    bid.trace = trace;
  }

  return { bid, trace };
}
