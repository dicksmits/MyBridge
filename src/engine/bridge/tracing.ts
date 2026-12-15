/**
 * Sessie 102 — Inspection & Traceability Suite (Biedarchitectuur Fase 1 -> Fase 6)
 *
 * Bevat:
 * - Datamodel voor BiddingTrace & TraceContext conform docs/architecture/TRACING_ARCHITECTURE
 * - Feature extraction: evaluateHandForTrace (HCP, verdeling, longestSuit, speelslagenkracht, stopper in vijandige kleur)
 * - Trace rule matching: koppeling aan JSON-regels & NBB/defensieve classificaties
 * - kiesBiedingMetTrace: transparante wrapper rond bepaalBieding die optioneel/expliciet een volledige trace genereert
 */

import {
  BodType,
  Kleur as BiedKleur,
  type BiedContext,
  type Bieding,
  type BiedSysteemDefinitie,
  type PartijKwetsbaarheid,
  type Speler,
} from '../../types/bidding';
import {
  Kleur as CardsKleur,
  Rang,
  type Hand,
} from '../../types/cards';
import {
  ALLE_BASIS_FAMILIES,
  ALLE_BASIS_REGELS,
  INGEBOUWDE_JSON_SYSTEMEN,
} from '../../data/bidding';
import {
  berekenHcp,
  berekenKleurlengtes,
  berekenZarPunten,
  evaluerenHand,
} from '../evaluator';
import { resolveBiedTekst, type BiedSysteem } from '../biddingSchema';
import {
  bepaalBiederRol,
  bepaalBiedingMetJSON,
  heeftStopperInKleur,
  isFamilieActiefVoorSysteem,
  voegSysteemRegelsSamen,
} from '../jsonBiddingEngine';
import {
  bepaalBieding,
  getActiefJsonSysteem,
  kanOpenen,
  parseJsonBodNaarBieding,
  type NatuurlijkBiedOpties,
} from '../biddingEngine';
import { userBiddingSystemStore } from '../../storage/userBiddingSystemStore';
import { resolveBiddingRuleAndFamilyInfo } from './biddingRuleCatalog';
import { t, STANDAARD_TAAL, type OndersteundeTaal } from '../../i18n';
import { formatBod, formatWindrichting } from '../../i18n/bridgeFormat';

export type RuleCategory =
  | 'NBB_LESSON'
  | 'DEFENSIVE_CONVENTION'
  | 'STANDARD'
  | 'CUSTOM_RULE';

export type RuleStatus = 'MATCHED' | 'REJECTED';

export interface ConsideredRule {
  ruleId: string;
  ruleName: string;
  category: RuleCategory;
  matched: boolean;
  status?: RuleStatus;
  rejectionReason?: string;
  familieId?: string;
  familieNaam?: string;
  isCustomRule?: boolean;
  priority?: number;
  bid?: string;
  alert?: boolean;
  forcingStatus?: string;
}

export interface HandEvaluationTrace {
  hcp: number;
  distributionPoints?: number;
  totalPoints?: number;
  zarPoints: number;
  distribution: number[]; // [Schoppen, Harten, Ruiten, Klaveren]
  longestSuitLength: number;
  playTricks: number;
  hasStopperInOpponentSuit: boolean;
}

export interface TraceBiedOpties extends NatuurlijkBiedOpties {
  dealer?: Speler;
  kwetsbaarheid?: PartijKwetsbaarheid;
}

export interface ActiveFamilyTraceInfo {
  id: string;
  naam: string;
  isCustom: boolean;
}

export type TraceBiddingPhase =
  | 'opening'
  | 'antwoord'
  | 'herbieding'
  | 'volgbod'
  | 'competitief';

export interface BiddingTrace {
  seat: 'North' | 'East' | 'South' | 'West';
  dealer?: 'North' | 'East' | 'South' | 'West';
  vulnerability?: 'None' | 'NS' | 'EW' | 'All';
  biddingPhase?: TraceBiddingPhase;
  systeemId?: string;
  systeemNaam?: string;
  isCustomSysteem?: boolean;
  actieveFamilies?: ActiveFamilyTraceInfo[];
  auctionHistory: string[];
  handEvaluation: HandEvaluationTrace;
  consideredRules: ConsideredRule[];
  selectedBid: {
    bid: string;
    triggeringRuleId: string;
    triggeringRuleName?: string;
    familieId?: string;
    familieNaam?: string;
    isCustomRule?: boolean;
    humanExplanation: string;
    alert?: boolean;
    forcingStatus?: string;
    fallbackReason?: string;
  };
  rejectedAlternativeBids: {
    bid: string;
    reason: string;
  }[];
  isSuggestedBid?: boolean;
  suggestedBidTrace?: BiddingTrace;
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

const KLEUR_RANG_TRACE: Record<BiedKleur, number> = {
  [BiedKleur.Klaveren]: 1,
  [BiedKleur.Ruiten]: 2,
  [BiedKleur.Harten]: 3,
  [BiedKleur.Schoppen]: 4,
  [BiedKleur.SansAtout]: 5,
};

const RANG_VOLGORDE: Record<Rang, number> = {
  [Rang.Aas]: 14,
  [Rang.Heer]: 13,
  [Rang.Vrouw]: 12,
  [Rang.Boer]: 11,
  [Rang.Tien]: 10,
  [Rang.Negen]: 9,
  [Rang.Acht]: 8,
  [Rang.Zeven]: 7,
  [Rang.Zes]: 6,
  [Rang.Vijf]: 5,
  [Rang.Vier]: 4,
  [Rang.Drie]: 3,
  [Rang.Twee]: 2,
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

function berekenSpeelslagenVoorTrace(hand: Hand, troefkleur: CardsKleur): number {
  let slagen = 0;
  const kaartenPerKleur: Record<CardsKleur, Rang[]> = {
    [CardsKleur.Schoppen]: [],
    [CardsKleur.Harten]: [],
    [CardsKleur.Ruiten]: [],
    [CardsKleur.Klaveren]: [],
  };

  for (const k of hand) {
    kaartenPerKleur[k.kleur].push(k.rang);
  }

  for (const kleurStr of [CardsKleur.Schoppen, CardsKleur.Harten, CardsKleur.Ruiten, CardsKleur.Klaveren]) {
    const rangen = kaartenPerKleur[kleurStr].sort((a, b) => RANG_VOLGORDE[b] - RANG_VOLGORDE[a]);
    const isTroef = kleurStr === troefkleur;
    const len = rangen.length;
    if (len === 0) continue;

    const hasA = rangen.includes(Rang.Aas);
    const hasK = rangen.includes(Rang.Heer);
    const hasQ = rangen.includes(Rang.Vrouw);
    const hasJ = rangen.includes(Rang.Boer);
    const has10 = rangen.includes(Rang.Tien);

    let kleurSlagen = 0;

    if (hasA && hasK && hasQ) kleurSlagen = 3;
    else if (hasA && hasK && hasJ) kleurSlagen = 2.5;
    else if (hasA && hasK) kleurSlagen = 2;
    else if (hasA && hasQ && hasJ) kleurSlagen = 2.5;
    else if (hasA && hasQ) kleurSlagen = 2;
    else if (hasK && hasQ && (hasJ || has10)) kleurSlagen = 2;
    else if (hasK && hasQ) kleurSlagen = 1;
    else if (hasA) kleurSlagen = 1;
    else if (hasK && len >= 2) kleurSlagen = 0.5;
    else if (hasQ && hasJ && len >= 3) kleurSlagen = 0.5;

    if (isTroef && len > 3 && (hasA || hasK || hasQ || (hasJ && has10))) {
      kleurSlagen += len - 3;
    }

    slagen += kleurSlagen;
  }

  return slagen;
}

function kanInformatiedoubletPlaatsenVoorTrace(hand: Hand, oppKleur: BiedKleur): boolean {
  const oppCardsKleur = BIED_NAAR_CARDS_KLEUR[oppKleur];
  if (!oppCardsKleur) return false;
  if (berekenHcp(hand) < 13) return false;

  const lengtes = berekenKleurlengtes(hand);
  if ((lengtes[oppCardsKleur] ?? 0) > 2) return false;

  const alleKleuren: CardsKleur[] = [
    CardsKleur.Schoppen,
    CardsKleur.Harten,
    CardsKleur.Ruiten,
    CardsKleur.Klaveren,
  ];

  for (const k of alleKleuren) {
    if ((lengtes[k] ?? 0) >= 5) return false;
  }

  for (const k of alleKleuren) {
    if (k !== oppCardsKleur && (lengtes[k] ?? 0) < 3) return false;
  }

  return true;
}

function isInformationalDoubleSituationVoorTrace(context: BiedContext): boolean {
  const verloop = context.biedverloop;
  if (!verloop || verloop.length === 0) return false;
  const echteBods = verloop.filter((b) => b.type === BodType.Bod);
  return (
    echteBods.length === 1 &&
    echteBods[0].niveau === 1 &&
    echteBods[0].kleur !== undefined &&
    echteBods[0].kleur !== BiedKleur.SansAtout &&
    context.laatsteBiedingPartner?.type !== BodType.Double
  );
}

function bepaalTussenbodKleurVoorTrace(context: BiedContext): BiedKleur | null {
  const { biedverloop } = context;
  if (!biedverloop || biedverloop.length < 2) return null;
  const heeft1SA = biedverloop.some(
    (b) => b.type === BodType.Bod && b.niveau === 1 && (b.isSansAtout || b.kleur === BiedKleur.SansAtout)
  );
  if (!heeft1SA) return null;

  for (let i = biedverloop.length - 1; i >= 0; i--) {
    const b = biedverloop[i];
    if (b.type === BodType.Bod && b.niveau === 2 && b.kleur && b.kleur !== BiedKleur.SansAtout) {
      return b.kleur;
    }
  }
  return null;
}

function bepaalZwakkeTweeKleurVoorTrace(context: BiedContext): BiedKleur | null {
  const { biedverloop } = context;
  if (!biedverloop || biedverloop.length === 0) return null;
  const echteBiedingen = biedverloop.filter((b) => b.type === BodType.Bod);
  if (echteBiedingen.length === 0) return null;

  const eersteBod = echteBiedingen[0];
  const isZwakkeTwee =
    eersteBod.niveau === 2 &&
    (eersteBod.kleur === BiedKleur.Ruiten ||
      eersteBod.kleur === BiedKleur.Harten ||
      eersteBod.kleur === BiedKleur.Schoppen);
  if (!isZwakkeTwee) return null;
  if (context.laatsteBiedingPartner && context.laatsteBiedingPartner.niveau === 2) return null;
  return eersteBod.kleur ?? null;
}

function analyseerOpenerHerbiedingVoorTrace(context: BiedContext): boolean {
  const verloop = context.biedverloop;
  if (!verloop || verloop.length < 3 || context.isCompetitief) return false;
  const echteBiedingen = verloop.filter((b) => b.type === BodType.Bod);
  if (echteBiedingen.length !== 2 && echteBiedingen.length !== 4) return false;

  const openingsBod = echteBiedingen[0];
  if (!openingsBod.kleur || openingsBod.niveau !== 1 || openingsBod.kleur === BiedKleur.SansAtout) {
    return false;
  }

  if (echteBiedingen.length === 4) {
    const openerRebid = echteBiedingen[2];
    const isReverse = Boolean(
      openerRebid.alert ||
        (openerRebid.kleur &&
          openerRebid.kleur !== openingsBod.kleur &&
          openerRebid.niveau === 2 &&
          KLEUR_RANG_TRACE[openerRebid.kleur] > KLEUR_RANG_TRACE[openingsBod.kleur])
    );
    return isReverse;
  }

  return true;
}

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
  const beoordeling = evaluerenHand(hand);
  const hcp = beoordeling.hcp;
  const distributionPoints =
    (beoordeling.lengtepunten ?? 0) + (beoordeling.distributiepunten ?? 0);
  const totalPoints = hcp + distributionPoints;
  const zarPoints = berekenZarPunten(hand);
  const lengtes = berekenKleurlengtes(hand);
  const distribution = [
    lengtes[CardsKleur.Schoppen],
    lengtes[CardsKleur.Harten],
    lengtes[CardsKleur.Ruiten],
    lengtes[CardsKleur.Klaveren],
  ];
  const longestSuitLength = Math.max(...distribution);

  const kleuren = [CardsKleur.Schoppen, CardsKleur.Harten, CardsKleur.Ruiten, CardsKleur.Klaveren];
  let langsteKleur = CardsKleur.Schoppen;
  let maxL = -1;
  for (const k of kleuren) {
    if (lengtes[k] > maxL) {
      maxL = lengtes[k];
      langsteKleur = k;
    }
  }
  const playTricks = berekenSpeelslagenVoorTrace(hand, langsteKleur);

  const oppSuit = findOpponentSuit(context);
  const hasStopperInOpponentSuit = oppSuit ? heeftStopperInKleur(hand, oppSuit) : false;

  return {
    hcp,
    distributionPoints,
    totalPoints,
    zarPoints,
    distribution,
    longestSuitLength,
    playTricks,
    hasStopperInOpponentSuit,
  };
}

function resolveActiefJsonSysteemVoorTrace(
  context: BiedContext,
  selectedBid: Bieding,
  systeem?: string | BiedSysteemDefinitie | BiedSysteem
): BiedSysteem {
  if (typeof systeem === 'object' && systeem !== null && 'actieveFamilies' in systeem) {
    return systeem;
  }
  if (typeof systeem === 'string') {
    const uitStore =
      userBiddingSystemStore.haalSysteemOp(systeem) ??
      INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === systeem);
    if (uitStore) return uitStore;
  }
  const herkomstSysteemId = selectedBid.analyse?.herkomst.systeemId;
  if (herkomstSysteemId) {
    const uitStore =
      userBiddingSystemStore.haalSysteemOp(herkomstSysteemId) ??
      INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === herkomstSysteemId);
    if (uitStore) return uitStore;
  }
  return getActiefJsonSysteem(context.speler, context);
}

/**
 * Bouwt een gedetailleerde BiddingTrace op voor de uitgebrachte bieding.
 */
export function createBiddingTrace(
  hand: Hand,
  context: BiedContext,
  selectedBid: Bieding,
  opties?: TraceBiedOpties,
  systeem?: string | BiedSysteemDefinitie | BiedSysteem
): BiddingTrace {
  const handEval = evaluateHandForTrace(hand, context);
  const seatKey = context.speler ?? 'Zuid';
  const seat = SEAT_MAP[seatKey] ?? 'South';
  const auctionHistory = formatBiddingHistory(context.biedverloop);

  const jsonSysteem = resolveActiefJsonSysteemVoorTrace(context, selectedBid, systeem);
  const systeemId = jsonSysteem.id;
  const systeemNaam = jsonSysteem.naam;
  const customFamilyIds = new Set(
    (jsonSysteem.customFamilies ?? []).map((f) => f.id)
  );
  const { customIds } = voegSysteemRegelsSamen(
    jsonSysteem,
    ALLE_BASIS_REGELS
  );
  const isCustomSysteem =
    !INGEBOUWDE_JSON_SYSTEMEN.some((s) => s.id === jsonSysteem.id) ||
    customFamilyIds.size > 0 ||
    customIds.size > 0;

  const alleFamilies = [
    ...ALLE_BASIS_FAMILIES,
    ...(jsonSysteem.customFamilies ?? []),
  ];
  const actieveFamilies: ActiveFamilyTraceInfo[] = alleFamilies
    .filter((f) => isFamilieActiefVoorSysteem(jsonSysteem, f.id, ALLE_BASIS_FAMILIES))
    .map((f) => ({
      id: f.id,
      naam: resolveBiedTekst(f.naam) || f.id,
      isCustom: customFamilyIds.has(f.id),
    }));

  const consideredRules: ConsideredRule[] = [];
  const rejectedAlternativeBids: { bid: string; reason: string }[] = [];

  const beoordeling = evaluerenHand(hand);
  const oppSuit = findOpponentSuit(context);

  const ronde =
    context.ronde ??
    context.fase ??
    (!context.biedverloop ||
    context.biedverloop.length === 0 ||
    context.biedverloop.every((b) => b.type === BodType.Pas)
      ? 'opening'
      : 'volgbod');
  const isOpeningFase = ronde === 'opening';

  const verloopVoorRol = context.biedverloop ?? [];
  const openIndex = verloopVoorRol.findIndex((b) => b.type === BodType.Bod);
  const openerRol =
    openIndex >= 0
      ? bepaalBiederRol(verloopVoorRol, openIndex, context.speler)
      : 'onbekend';
  const heeftPartnerGeopend = openerRol === 'partner' || openerRol === 'eigen';
  const isTegenstanderBod =
    context.laatsteBiedingTegenstander?.type === BodType.Bod ||
    (context.biedverloop?.some((b) => b.type === BodType.Bod) ?? false);
  const isTegenstanderOpening =
    openerRol === 'lho' ||
    openerRol === 'rho' ||
    (openerRol === 'onbekend' && Boolean(oppSuit || isTegenstanderBod));
  const heeftTegenstanderGeopend =
    (ronde === 'volgbod' || ronde === 'competitief') &&
    !heeftPartnerGeopend &&
    isTegenstanderOpening;

  // --- Rule 1: NBB_GROEN_1_OPENING ---
  const kanOpen = kanOpenen(hand, opties);
  if (isOpeningFase) {
    if (kanOpen) {
      consideredRules.push({
        ruleId: 'NBB_GROEN_1_OPENING',
        ruleName: 'NBB Biedermeijer Groen 1 — Opening (15-17 NT of 12+ kleur)',
        category: 'NBB_LESSON',
        matched:
          selectedBid.type === BodType.Bod &&
          (selectedBid.niveau === 1 || selectedBid.niveau === 2 || selectedBid.niveau === 3),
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

  // --- Rule 2: NBB_GROEN_4_INFODOUBLET ---
  if (heeftTegenstanderGeopend) {
    const isInfoSituation = isInformationalDoubleSituationVoorTrace(context);
    const oppBiedKleur =
      context.laatsteBiedingTegenstander?.kleur ??
      (oppSuit ? CARDS_TO_BIED_KLEUR[oppSuit] : undefined);
    const kanDouble =
      isInfoSituation && oppBiedKleur
        ? kanInformatiedoubletPlaatsenVoorTrace(hand, oppBiedKleur)
        : false;
    if (isInfoSituation && kanDouble) {
      consideredRules.push({
        ruleId: 'NBB_GROEN_4_INFODOUBLET',
        ruleName:
          'NBB Biedermeijer Groen 4 — Informatiedoublet (13+ HCP, kort in openingskleur, tolerantie)',
        category: 'NBB_LESSON',
        matched: selectedBid.type === BodType.Double,
      });
    } else if (isInfoSituation) {
      consideredRules.push({
        ruleId: 'NBB_GROEN_4_INFODOUBLET',
        ruleName: 'NBB Biedermeijer Groen 4 — Informatiedoublet',
        category: 'NBB_LESSON',
        matched: false,
        rejectionReason:
          handEval.hcp < 13
            ? `Onvoldoende punten voor doublet (HCP ${handEval.hcp} < 13)`
            : 'Geen geschikte verdeling (te lang in vijandelijke kleur of onvoldoende tolerantie)',
      });
    }
  }

  // --- Rule 3: NBB_GROEN_4_VOLG_NT ---
  if (heeftTegenstanderGeopend) {
    const isVolgNtKandidaat =
      handEval.hcp >= 15 &&
      handEval.hcp <= 17 &&
      beoordeling.evenwichtig &&
      handEval.hasStopperInOpponentSuit;
    if (isVolgNtKandidaat) {
      consideredRules.push({
        ruleId: 'NBB_GROEN_4_VOLG_NT',
        ruleName: 'NBB Biedermeijer Groen 4 — 1SA-volgbod (15-17 HCP, evenwichtig met stop)',
        category: 'NBB_LESSON',
        matched:
          selectedBid.type === BodType.Bod &&
          selectedBid.niveau === 1 &&
          selectedBid.kleur === BiedKleur.SansAtout,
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

  // --- Rule 4: NBB_GROEN_3_VOLGBOD ---
  if (
    heeftTegenstanderGeopend &&
    selectedBid.type !== BodType.Double &&
    !(selectedBid.niveau === 1 && selectedBid.kleur === BiedKleur.SansAtout)
  ) {
    const volgbodMatch = selectedBid.type === BodType.Bod && handEval.longestSuitLength >= 5;
    consideredRules.push({
      ruleId: 'NBB_GROEN_3_VOLGBOD',
      ruleName: 'NBB Biedermeijer Groen 3 — Volgbod (Regel van Twee en Drie, 5+ kaart)',
      category: 'NBB_LESSON',
      matched: volgbodMatch,
      rejectionReason: volgbodMatch
        ? undefined
        : 'Onvoldoende speelslagenkracht of geen 5+-kaart',
    });
  }

  // --- Rule 5: CONV_LEBENSOHL ---
  const tussenbod2Niveau = heeftTegenstanderGeopend
    ? bepaalTussenbodKleurVoorTrace(context)
    : null;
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
  const zwakkeTweeKleur = heeftTegenstanderGeopend
    ? bepaalZwakkeTweeKleurVoorTrace(context)
    : null;
  if (zwakkeTweeKleur) {
    consideredRules.push({
      ruleId: 'CONV_WEAK_TWO_INTERFERENCE',
      ruleName: 'Verdediging tegen Zwakke Twee Opening (Leaping Lebensohl)',
      category: 'DEFENSIVE_CONVENTION',
      matched: selectedBid.uitleg?.toLowerCase().includes('leaping') ?? false,
      rejectionReason: 'Geen 5-5 verdeling met 14+ HCP',
    });
  }

  // --- Rule 7 & 8: NBB Herbiedingen ---
  const responderHerbiedingMatch = selectedBid.uitleg?.includes('NBB Biedermeijer Groen 2');
  if (responderHerbiedingMatch) {
    consideredRules.push({
      ruleId: 'NBB_GROEN_2_RESPONDER_HERBIEDING',
      ruleName: 'NBB Biedermeijer Groen 2 — Herbieding van de Antwoordende Hand',
      category: 'NBB_LESSON',
      matched: true,
    });
  }

  if (analyseerOpenerHerbiedingVoorTrace(context)) {
    consideredRules.push({
      ruleId: 'NBB_GROEN_1_OPENER_HERBIEDING',
      ruleName: 'NBB Biedermeijer Groen 1 — Herbieding van de Openaar (minimum/medium/maximum)',
      category: 'NBB_LESSON',
      matched: true,
    });
  }

  // Evalueer ook daadwerkelijke JSON-kandidaatregels én afgewezen regels uit de samengestelde regelset
  const jsonRes =
    hand.length > 0
      ? bepaalBiedingMetJSON(jsonSysteem, ALLE_BASIS_REGELS, alleFamilies, context, hand, {
          collectEvaluatedRules: true,
        })
      : null;

  const selectedBidStr = formatBidToString(selectedBid);
  const matchingKandidaatRegel = !selectedBid.analyse?.herkomst.regelId
    ? jsonRes?.kandidaatRegels?.find(
        (k) => formatBidToString(parseJsonBodNaarBieding(k.regel.bod)) === selectedBidStr
      )?.regel
    : undefined;
  const chosenMatchesSelected = Boolean(
    jsonRes?.gekozenRegel &&
      formatBidToString(parseJsonBodNaarBieding(jsonRes.gekozenRegel.bod)) === selectedBidStr
  );
  const herkomstRegelId =
    selectedBid.analyse?.herkomst.regelId ??
    matchingKandidaatRegel?.id ??
    (chosenMatchesSelected ? jsonRes?.gekozenRegel?.id : undefined);
  const resolvedHerkomstInfo = herkomstRegelId
    ? resolveBiddingRuleAndFamilyInfo(herkomstRegelId, jsonSysteem)
    : null;
  const isTriggeredByCustomRule = Boolean(resolvedHerkomstInfo?.isCustomRule);

  const jsonRegelsVoorTrace =
    jsonRes?.gecontroleerdeRegels && jsonRes.gecontroleerdeRegels.length > 0
      ? jsonRes.gecontroleerdeRegels
      : (jsonRes?.kandidaatRegels ?? []).map((k) => ({
          regel: k.regel,
          status: 'MATCHED' as const,
          matched: true,
          score: k.score,
          rejectionReason: undefined,
        }));

  for (const item of jsonRegelsVoorTrace) {
    const info = resolveBiddingRuleAndFamilyInfo(item.regel.id, jsonSysteem);
    const ruleName =
      info?.ruleName ??
      (resolveBiedTekst(item.regel.naam) || item.regel.id);
    const familieNaam = info?.familieNaam ?? item.regel.familieId;
    const isCustom = Boolean(info?.isCustomRule);
    const isMatched = item.matched && (item.regel.id === herkomstRegelId || item.status === 'MATCHED');
    if (!consideredRules.some((r) => r.ruleId === item.regel.id)) {
      consideredRules.push({
        ruleId: item.regel.id,
        ruleName,
        category: isCustom ? 'CUSTOM_RULE' : 'STANDARD',
        matched: isMatched,
        status: isMatched ? 'MATCHED' : 'REJECTED',
        rejectionReason: item.rejectionReason,
        familieId: item.regel.familieId,
        familieNaam,
        isCustomRule: isCustom,
        priority: item.score,
        bid: item.regel.bod,
        alert: item.regel.alert,
        forcingStatus: item.regel.forcingStatus,
      });
    }
  }

  // --- Triggering Rule & Human Explanation ---
  let triggeringRuleId = herkomstRegelId ?? 'STANDARD';
  let humanExplanation =
    selectedBid.uitleg ??
    resolvedHerkomstInfo?.description ??
    `Bod ${formatBidToString(selectedBid)} gespeeld conform standaardregels.`;
  let fallbackReason: string | undefined;
  const isAdvancerOpInformatiedoublet = Boolean(
    herkomstRegelId &&
      (herkomstRegelId.startsWith('info-double-antwoord-') ||
        herkomstRegelId.startsWith('heropenings-doublet-antw-') ||
        herkomstRegelId.startsWith('GAMBLING_3NT_') ||
        herkomstRegelId.startsWith('landy-') ||
        herkomstRegelId.startsWith('cappelletti-') ||
        herkomstRegelId.startsWith('drury-') ||
        herkomstRegelId.startsWith('tw1c-') ||
        herkomstRegelId.startsWith('2o1-') ||
        herkomstRegelId.startsWith('niemeijer-') ||
        herkomstRegelId.startsWith('sef-') ||
        herkomstRegelId.startsWith('roudi-') ||
        herkomstRegelId.startsWith('3k-forcing-') ||
        herkomstRegelId.startsWith('fsf-') ||
        herkomstRegelId.startsWith('benji-'))
  );

  const isPartnerCompetitieveRegel = Boolean(
    herkomstRegelId &&
      (herkomstRegelId.startsWith('competitief-steun-') ||
        herkomstRegelId.startsWith('comp-resp-') ||
        herkomstRegelId === 'comp-3s-na-1m-3h' ||
        herkomstRegelId.startsWith('comp-opener-'))
  );

  if ((isAdvancerOpInformatiedoublet || isPartnerCompetitieveRegel) && herkomstRegelId) {
    triggeringRuleId = herkomstRegelId;
    humanExplanation =
      resolvedHerkomstInfo?.description ??
      selectedBid.uitleg ??
      resolvedHerkomstInfo?.ruleName ??
      humanExplanation;
  } else if (selectedBid.type === BodType.Pas && !isTriggeredByCustomRule) {
    triggeringRuleId = 'STANDARD_PASS';
    humanExplanation = `Pas: hand bevat onvoldoende punten (${handEval.hcp} HCP) voor een opening of actie.`;
    fallbackReason = jsonRes?.reden ?? humanExplanation;
    rejectedAlternativeBids.push({
      bid: '1♣ / 1♦',
      reason: `Vereist minimaal 12 HCP (hand heeft ${handEval.hcp} HCP).`,
    });
  } else if (isTriggeredByCustomRule && herkomstRegelId) {
    triggeringRuleId = herkomstRegelId;
    humanExplanation =
      selectedBid.uitleg ??
      resolvedHerkomstInfo?.description ??
      resolvedHerkomstInfo?.ruleName ??
      humanExplanation;
  } else if (
    selectedBid.type === BodType.Double &&
    !selectedBid.uitleg?.toLowerCase().includes('dont')
  ) {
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
      status: 'MATCHED',
    });
  } else if (
    selectedBid.uitleg?.toLowerCase().includes('reversebod') ||
    selectedBid.uitleg?.toLowerCase().includes('reverse')
  ) {
    triggeringRuleId = 'NBB_BLAUW_1_OPENAAR_REVERSE';
    humanExplanation = selectedBid.uitleg;
    consideredRules.push({
      ruleId: 'NBB_BLAUW_1_REVERSE',
      ruleName: 'NBB Biedermeijer Blauw 1 — Reverse Bieden Verdelings- en Krachtvereiste',
      category: 'NBB_LESSON',
      matched: true,
      status: 'MATCHED',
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

  const resolvedTriggerInfo = resolveBiddingRuleAndFamilyInfo(triggeringRuleId, jsonSysteem);

  if (!consideredRules.some((r) => r.ruleId === triggeringRuleId)) {
    consideredRules.unshift({
      ruleId: triggeringRuleId,
      ruleName: resolvedTriggerInfo?.ruleName ?? triggeringRuleId,
      category: resolvedTriggerInfo?.isCustomRule
        ? 'CUSTOM_RULE'
        : triggeringRuleId.startsWith('NBB')
        ? 'NBB_LESSON'
        : triggeringRuleId.startsWith('CONV')
        ? 'DEFENSIVE_CONVENTION'
        : 'STANDARD',
      matched: true,
      status: 'MATCHED',
      familieId: resolvedTriggerInfo?.familieId,
      familieNaam: resolvedTriggerInfo?.familieNaam,
      isCustomRule: resolvedTriggerInfo?.isCustomRule,
    });
  } else {
    // Zorg dat de gekozen regel vooraan of duidelijk gematcht staat met opgeloste regel- en familienaam
    for (const r of consideredRules) {
      if (r.ruleId === triggeringRuleId) {
        r.matched = true;
        r.status = 'MATCHED';
        if (resolvedTriggerInfo) {
          r.ruleName = resolvedTriggerInfo.ruleName;
          r.familieId = r.familieId ?? resolvedTriggerInfo.familieId;
          r.familieNaam = r.familieNaam ?? resolvedTriggerInfo.familieNaam;
          r.isCustomRule = r.isCustomRule ?? resolvedTriggerInfo.isCustomRule;
        }
      }
    }
  }

  // Normaliseer status op alle consideredRules
  for (const r of consideredRules) {
    r.status = r.matched ? 'MATCHED' : 'REJECTED';
  }

  const dealerKey = opties?.dealer ?? 'north';
  const dealer = SEAT_MAP[dealerKey] ?? seat;
  const kw = opties?.kwetsbaarheid ?? context.kwetsbaarheid;
  const vulnerability: BiddingTrace['vulnerability'] = kw
    ? kw.wij && kw.zij
      ? 'All'
      : kw.wij
      ? 'NS'
      : kw.zij
      ? 'EW'
      : 'None'
    : 'None';
  const biddingPhase: TraceBiddingPhase =
    ronde === 'eerste_antwoord'
      ? 'antwoord'
      : ronde === 'opening' ||
        ronde === 'herbieding' ||
        ronde === 'volgbod' ||
        ronde === 'competitief'
      ? ronde
      : 'opening';

  const matchedJsonRule =
    jsonRes?.gekozenRegel?.id === triggeringRuleId
      ? jsonRes.gekozenRegel
      : jsonRegelsVoorTrace.find((r) => r.regel.id === triggeringRuleId)?.regel;
  const uitlegLower = (selectedBid.uitleg ?? '').toLowerCase();
  const forcingStatus =
    matchedJsonRule?.forcingStatus ??
    (uitlegLower.includes('mancheforcing') || uitlegLower.includes('game forcing')
      ? 'manche-forcing'
      : uitlegLower.includes('forcing')
      ? 'forcing-1-ronde'
      : uitlegLower.includes('inviterend')
      ? 'inviterend'
      : 'non-forcing');

  return {
    seat,
    dealer,
    vulnerability,
    biddingPhase,
    systeemId,
    systeemNaam,
    isCustomSysteem,
    actieveFamilies,
    auctionHistory,
    handEvaluation: handEval,
    consideredRules,
    selectedBid: {
      bid: formatBidToString(selectedBid),
      triggeringRuleId,
      triggeringRuleName:
        resolvedTriggerInfo?.ruleName ??
        selectedBid.analyse?.herkomst.regelNaam ??
        triggeringRuleId,
      familieId:
        resolvedTriggerInfo?.familieId ??
        selectedBid.analyse?.herkomst.familieId,
      familieNaam:
        resolvedTriggerInfo?.familieNaam ??
        selectedBid.analyse?.herkomst.familieNaam,
      isCustomRule: Boolean(resolvedTriggerInfo?.isCustomRule),
      humanExplanation,
      alert: Boolean(selectedBid.alert ?? matchedJsonRule?.alert),
      forcingStatus,
      ...(fallbackReason ? { fallbackReason } : {}),
    },
    rejectedAlternativeBids,
  };
}

/**
 * Bouwt een trace voor een menselijk bod inclusief het door de engine aanbevolen alternatief (`suggestedBidTrace`).
 */
export function createSuggestedBidTrace(
  hand: Hand,
  context: BiedContext,
  humanBid: Bieding,
  opties?: TraceBiedOpties,
  systeem?: string | BiedSysteemDefinitie | BiedSysteem
): BiddingTrace {
  const { bod: suggestedBod } = bepaalBieding(hand, context, systeem, opties);
  const suggestedTrace = createBiddingTrace(hand, context, suggestedBod, opties, systeem);
  const humanTrace = createBiddingTrace(hand, context, humanBid, opties, systeem);

  return {
    ...humanTrace,
    isSuggestedBid: true,
    suggestedBidTrace: suggestedTrace,
  };
}

/**
 * Formatteert de trainer-/uitlegtekst van een BiddingTrace naar de gekozen UI-taal (`nl`, `en`, `fr`).
 * Voorkomt dat Nederlandstalige interne fallback-teksten doorlekken wanneer Engels of Frans actief is.
 */
export function formatBiddingTraceExplanation(
  trace: BiddingTrace,
  taal: OndersteundeTaal = STANDAARD_TAAL,
  systeem?: BiedSysteem | null
): string {
  if (taal === 'nl') {
    return trace.selectedBid.humanExplanation;
  }

  const resolved = resolveBiddingRuleAndFamilyInfo(
    trace.selectedBid.triggeringRuleId,
    systeem ?? undefined,
    taal
  );
  if (resolved?.description && resolved.description.trim().length > 0) {
    return resolved.description;
  }

  const bodLabel = formatBod(trace.selectedBid.bid, taal);
  const hcp = trace.handEvaluation.hcp;
  const verdeling = trace.handEvaluation.distribution.join('-');
  const ruleIdUpper = (trace.selectedBid.triggeringRuleId ?? '').toUpperCase();

  if (trace.isSuggestedBid || ruleIdUpper.includes('HUMAN') || ruleIdUpper.includes('USER')) {
    return t('debugExport.verklaringMens', { bod: bodLabel, hcp }, taal);
  }
  if (ruleIdUpper.includes('FALLBACK') || ruleIdUpper === 'PASS_FALLBACK') {
    return t('debugExport.verklaringFallbackPas', { hcp }, taal);
  }
  const regelLabel =
    resolved?.ruleName ??
    trace.selectedBid.triggeringRuleId;
  return t(
    'debugExport.verklaringAlgemeen',
    { bod: bodLabel, regel: regelLabel, hcp, verdeling },
    taal
  );
}

/**
 * Formatteert een BiddingTrace naar leesbare tekst voor klembord-export of debug-rapport.
 */
export function formatBiddingTraceText(
  trace: BiddingTrace,
  taal: 'nl' | 'en' | 'fr' = 'nl'
): string {
  const [s, h, d, c] = trace.handEvaluation.distribution;
  const distPoints = trace.handEvaluation.distributionPoints ?? 0;
  const totalPoints = trace.handEvaluation.totalPoints ?? trace.handEvaluation.hcp + distPoints;
  const faseLabel = trace.biddingPhase ?? 'opening';

  if (taal === 'nl') {
    const lines: string[] = [
      `[Biedmotor Trace] Speler: ${trace.seat} | Systeem: ${trace.systeemNaam ?? trace.systeemId ?? '-'} | Fase: ${faseLabel}`,
      `Gever: ${trace.dealer ?? '-'} | Kwetsbaarheid: ${trace.vulnerability ?? 'None'} | Veiling: ${
        trace.auctionHistory.length > 0 ? trace.auctionHistory.join(' - ') : '(opening)'
      }`,
      `Gekozen Bod: ${trace.selectedBid.bid}${trace.selectedBid.alert ? ' [ALERT]' : ''}${
        trace.selectedBid.forcingStatus ? ` [${trace.selectedBid.forcingStatus}]` : ''
      } | Regel: ${trace.selectedBid.triggeringRuleName ?? trace.selectedBid.triggeringRuleId} (${
        trace.selectedBid.triggeringRuleId
      })`,
      `Handevaluatie: ${trace.handEvaluation.hcp} HCP · ${distPoints} Dist · ${totalPoints} Totaal · ${trace.handEvaluation.zarPoints} ZAR | ♠${s} ♥${h} ♦${d} ♣${c} | ${trace.handEvaluation.playTricks} speelslagen | Stopper: ${
        trace.handEvaluation.hasStopperInOpponentSuit ? 'Ja' : 'Nee'
      }`,
      `Uitleg: ${trace.selectedBid.humanExplanation}`,
    ];

    if (trace.selectedBid.fallbackReason) {
      lines.push(`Fallback-reden: ${trace.selectedBid.fallbackReason}`);
    }

    if (trace.suggestedBidTrace) {
      lines.push(
        `Suggestie Biedmotor: ${trace.suggestedBidTrace.selectedBid.bid} (${trace.suggestedBidTrace.selectedBid.triggeringRuleId}) — ${trace.suggestedBidTrace.selectedBid.humanExplanation}`
      );
    }

    lines.push('Geëvalueerde Regels:');
    for (const rule of trace.consideredRules) {
      const statusTag = rule.status ?? (rule.matched ? 'MATCHED' : 'REJECTED');
      const bidSuffix = rule.bid ? ` -> ${rule.bid}` : '';
      const reden = !rule.matched && rule.rejectionReason ? ` | Reden: ${rule.rejectionReason}` : '';
      lines.push(`  - [${statusTag}] ${rule.ruleId} (${rule.ruleName})${bidSuffix}${reden}`);
    }

    return lines.join('\n');
  }

  const seatLabel = formatWindrichting(trace.seat, taal, { volledig: true });
  const dealerLabel = trace.dealer
    ? formatWindrichting(trace.dealer, taal, { volledig: true })
    : '-';
  const auctionStr =
    trace.auctionHistory.length > 0
      ? trace.auctionHistory.map((b) => formatBod(b, taal)).join(' - ')
      : '(opening)';
  const selectedBidLabel = formatBod(trace.selectedBid.bid, taal);
  const explanation = formatBiddingTraceExplanation(trace, taal);
  const stopperLabel = trace.handEvaluation.hasStopperInOpponentSuit
    ? t('algemeen.ja', undefined, taal)
    : t('algemeen.nee', undefined, taal);

  const lines: string[] = [
    `[${t('debugExport.biddingTraceKop', undefined, taal)}] ${t('debugExport.zitplaats', undefined, taal)}: ${seatLabel} | ${t('debugExport.systeem', undefined, taal)}: ${trace.systeemNaam ?? trace.systeemId ?? '-'} | Phase: ${faseLabel}`,
    `${t('debugExport.gever', undefined, taal)}: ${dealerLabel} | ${t('debugExport.kwetsbaarheid', undefined, taal)}: ${trace.vulnerability ?? 'None'} | ${t('debugExport.veilingTotNu', undefined, taal)}: ${auctionStr}`,
    `${t('debugExport.gekozenBod', undefined, taal)}: ${selectedBidLabel}${trace.selectedBid.alert ? ' [ALERT]' : ''}${
      trace.selectedBid.forcingStatus ? ` [${trace.selectedBid.forcingStatus}]` : ''
    } | ${t('debugExport.regel', undefined, taal)}: ${trace.selectedBid.triggeringRuleId}`,
    `${t('debugExport.handEvaluatie', undefined, taal)}: ${trace.handEvaluation.hcp} HCP · ${distPoints} Dist · ${totalPoints} Total · ${trace.handEvaluation.zarPoints} ZAR | ♠${s} ♥${h} ♦${d} ♣${c} | ${trace.handEvaluation.playTricks} | Stopper: ${stopperLabel}`,
    `${t('debugExport.toelichting', undefined, taal)}: ${explanation}`,
  ];

  if (trace.suggestedBidTrace) {
    const sugBid = formatBod(trace.suggestedBidTrace.selectedBid.bid, taal);
    const sugExpl = formatBiddingTraceExplanation(trace.suggestedBidTrace, taal);
    lines.push(
      `Suggested: ${sugBid} (${trace.suggestedBidTrace.selectedBid.triggeringRuleId}) — ${sugExpl}`
    );
  }

  lines.push(`${t('debugExport.overwogenRegels', undefined, taal)}:`);
  for (const rule of trace.consideredRules) {
    const statusTag = rule.status ?? (rule.matched ? 'MATCHED' : 'REJECTED');
    const bidSuffix = rule.bid ? ` -> ${formatBod(rule.bid, taal)}` : '';
    lines.push(`  - [${statusTag}] ${rule.ruleId}${bidSuffix}`);
  }

  return lines.join('\n');
}

/**
 * Serialiseert een BiddingTrace naar geformatteerde JSON voor developer export.
 */
export function formatBiddingTraceJson(trace: BiddingTrace): string {
  return JSON.stringify(trace, null, 2);
}

/**
 * Voert bepaalBieding (JSON-biedengine) uit en retourneert zowel het gekozen bod als de volledige BiddingTrace.
 */
export function kiesBiedingMetTrace(
  hand: Hand,
  context: BiedContext,
  opties?: TraceBiedOpties,
  systeem?: string | BiedSysteemDefinitie | BiedSysteem,
  traceContext?: TraceContext
): { bid: Bieding; trace: BiddingTrace } {
  const { bod } = bepaalBieding(hand, context, systeem, opties);
  const trace = createBiddingTrace(hand, context, bod, opties, systeem);

  const resultBid: Bieding = { ...bod };
  if (traceContext?.developerMode || traceContext?.trainerMode) {
    resultBid.trace = trace;
  }

  return { bid: resultBid, trace };
}
