/**
 * Sessie 378 — Pure Rule-Evaluator voor Modulaire Eigen Conventies via JSON (Fase 1).
 *
 * Pure functies zonder mutatie van invoer, zonder I/O en zonder DOM (Grondregel B10).
 * Controleert voor elke kandidaat-uitkomst strikt de WBF-legaliteit van het voorgestelde bod
 * via `checkBiedLegaliteit` (WBF Laws of Duplicate Bridge 2017: Law 17A, Law 18B/18E, Law 19A/19B).
 */

import {
  BodType,
  Kleur as BiedKleur,
  type BiedContext,
  type Bieding,
  type Speler,
} from '../types/bidding';
import { Kleur as CardsKleur, type Hand, type HandBeoordeling } from '../types/cards';
import {
  parseCustomBidString,
  type ConventionDefinition,
  type ConventionRule,
  type ConventionSeatRole,
  type ConventionSuitKey,
  type ConventionSuitLengthBound,
  type ConventionVulnerability,
  type CustomConventionMatch,
} from '../types/customConventions';
import { checkBiedLegaliteit } from './bidding';
import { evaluerenHand } from './evaluator';

type RelativeSeat = 'eigen' | 'partner' | 'lho' | 'rho';

const PARTNER_MAP: Readonly<Record<Speler, Speler>> = {
  north: 'south',
  south: 'north',
  east: 'west',
  west: 'east',
};

const LHO_MAP: Readonly<Record<Speler, Speler>> = {
  north: 'east',
  east: 'south',
  south: 'west',
  west: 'north',
};

const RHO_MAP: Readonly<Record<Speler, Speler>> = {
  north: 'west',
  east: 'north',
  south: 'east',
  west: 'south',
};

const BIED_NAAR_CARDS_KLEUR: Readonly<Record<BiedKleur, CardsKleur | null>> = {
  [BiedKleur.Schoppen]: CardsKleur.Schoppen,
  [BiedKleur.Harten]: CardsKleur.Harten,
  [BiedKleur.Ruiten]: CardsKleur.Ruiten,
  [BiedKleur.Klaveren]: CardsKleur.Klaveren,
  [BiedKleur.SansAtout]: null,
};

function bepaalRelatieveZitplaats(
  biedverloop: readonly Bieding[],
  index: number,
  huidigeSpeler?: Speler
): RelativeSeat {
  const item = biedverloop[index];
  if (item?.speler && huidigeSpeler) {
    if (item.speler === huidigeSpeler) return 'eigen';
    if (item.speler === PARTNER_MAP[huidigeSpeler]) return 'partner';
    if (item.speler === LHO_MAP[huidigeSpeler]) return 'lho';
    if (item.speler === RHO_MAP[huidigeSpeler]) return 'rho';
  }
  const stepsBack = biedverloop.length - index;
  const mod = ((stepsBack % 4) + 4) % 4;
  if (mod === 1) return 'rho';
  if (mod === 2) return 'partner';
  if (mod === 3) return 'lho';
  return 'eigen';
}

function vindOpeningsIndex(biedverloop: readonly Bieding[]): number {
  for (let i = 0; i < biedverloop.length; i++) {
    if (biedverloop[i].type === BodType.Bod) {
      return i;
    }
  }
  return -1;
}

/**
 * Bepaalt de actuele rol van de speler aan bod binnen de veiling:
 * - `opener`: nog geen opening gedaan, of eigen speler deed de opening.
 * - `responder`: partner deed de opening.
 * - `overcaller`: tegenstander opende en ons paar heeft nog niet tussengeboden (of eigen speler deed het eerste volgbod/doublet).
 * - `advancer`: tegenstander opende en partner deed het eerste volgbod of informatiedoublet voor ons paar.
 */
export function bepaalCustomConventionSeatRole(context: BiedContext): ConventionSeatRole {
  const verloop = context.biedverloop ?? [];
  const openIndex = vindOpeningsIndex(verloop);
  if (openIndex === -1) {
    return 'opener';
  }

  const openerRol = bepaalRelatieveZitplaats(verloop, openIndex, context.speler);
  if (openerRol === 'eigen') {
    return 'opener';
  }
  if (openerRol === 'partner') {
    return 'responder';
  }

  // Tegenstander heeft geopend: kijk wie van ons paar als eerste actief is geworden na de opening
  for (let i = openIndex + 1; i < verloop.length; i++) {
    const call = verloop[i];
    if (call.type === BodType.Pas) continue;
    const callRol = bepaalRelatieveZitplaats(verloop, i, context.speler);
    if (callRol === 'eigen') {
      return 'overcaller';
    }
    if (callRol === 'partner') {
      return 'advancer';
    }
  }

  return 'overcaller';
}

function matchVulnerability(
  expected: ConventionVulnerability | undefined,
  context: BiedContext
): boolean {
  if (!expected || expected === 'any') return true;
  const kw = context.kwetsbaarheid ?? { wij: false, zij: false };
  switch (expected) {
    case 'none':
      return !kw.wij && !kw.zij;
    case 'we':
      return kw.wij && !kw.zij;
    case 'they':
      return !kw.wij && kw.zij;
    case 'both':
      return kw.wij && kw.zij;
    default:
      return false;
  }
}

function matchSingleAuctionToken(
  token: string,
  actual: Bieding,
  isOpeningPosition: boolean
): boolean {
  const lower = token.trim().toLowerCase();

  if (lower === '*' || lower === 'anycall') {
    return true;
  }
  if (lower === 'anybid') {
    return actual.type === BodType.Bod;
  }
  if (lower === 'anyopening') {
    return isOpeningPosition && actual.type === BodType.Bod;
  }
  if (lower === 'anysuitopening') {
    return (
      isOpeningPosition &&
      actual.type === BodType.Bod &&
      actual.kleur !== undefined &&
      actual.kleur !== BiedKleur.SansAtout
    );
  }
  if (lower === 'any1levelsuit') {
    return (
      actual.type === BodType.Bod &&
      actual.niveau === 1 &&
      actual.kleur !== undefined &&
      actual.kleur !== BiedKleur.SansAtout
    );
  }

  const parsed = parseCustomBidString(token);
  if (!parsed) return false;
  const expected = parsed.bieding;
  if (expected.type !== actual.type) return false;
  if (expected.type === BodType.Bod) {
    return expected.niveau === actual.niveau && expected.kleur === actual.kleur;
  }
  return true;
}

function matchAuctionSequence(
  expectedSeq: readonly string[],
  biedverloop: readonly Bieding[]
): boolean {
  const openIndex = vindOpeningsIndex(biedverloop);

  // Lege verwachte sequentie = openingspositie (nog geen contractbod in de veiling)
  if (expectedSeq.length === 0) {
    return openIndex === -1;
  }

  const firstToken = expectedSeq[0].trim().toLowerCase();
  const startsWithExplicitPass =
    firstToken === 'pass' || firstToken === 'pas' || firstToken === 'p';

  // Exacte match vanaf begin van de veiling
  const matchFromOffset = (offset: number): boolean => {
    if (biedverloop.length - offset !== expectedSeq.length) {
      return false;
    }
    for (let i = 0; i < expectedSeq.length; i++) {
      const actualIdx = offset + i;
      const isOpeningPos = actualIdx === openIndex;
      if (!matchSingleAuctionToken(expectedSeq[i], biedverloop[actualIdx], isOpeningPos)) {
        return false;
      }
    }
    return true;
  };

  if (matchFromOffset(0)) {
    return true;
  }

  // Wanneer het patroon niet expliciet met Pass begint en er alleen inleidende Pass-calls
  // vóór de opening zitten, match dan vanaf het openingsbod (bijv. Pass – 1SA – Pass matcht ['1NT', 'Pass'])
  if (!startsWithExplicitPass && openIndex > 0) {
    return matchFromOffset(openIndex);
  }

  return false;
}

function vindGeopendeKleur(biedverloop: readonly Bieding[]): CardsKleur | null {
  const openIndex = vindOpeningsIndex(biedverloop);
  if (openIndex === -1) return null;
  const openBod = biedverloop[openIndex];
  if (openBod.type !== BodType.Bod || !openBod.kleur) return null;
  return BIED_NAAR_CARDS_KLEUR[openBod.kleur] ?? null;
}

function vindPartnerKleur(context: BiedContext): CardsKleur | null {
  const verloop = context.biedverloop ?? [];
  for (let i = verloop.length - 1; i >= 0; i--) {
    const call = verloop[i];
    if (call.type !== BodType.Bod || !call.kleur) continue;
    const rol = bepaalRelatieveZitplaats(verloop, i, context.speler);
    if (rol === 'partner') {
      const cardKleur = BIED_NAAR_CARDS_KLEUR[call.kleur];
      if (cardKleur) return cardKleur;
    }
  }
  return null;
}

function voldoetAanLengteBereik(lengte: number, bound: ConventionSuitLengthBound): boolean {
  if (bound.min !== undefined && lengte < bound.min) return false;
  if (bound.max !== undefined && lengte > bound.max) return false;
  return true;
}

function voldoetAanGroepLengte(
  lengtes: readonly number[],
  bound: ConventionSuitLengthBound
): boolean {
  // Alleen max opgegeven (bijv. { anyMajor: { max: 3 } } = geen 4-kaart hoog):
  // alle kleuren in de groep moeten <= max zijn.
  if (bound.min === undefined && bound.max !== undefined) {
    return lengtes.every((len) => len <= bound.max!);
  }
  // Min (met of zonder max) opgegeven: minstens één kleur in de groep voldoet aan [min..max].
  return lengtes.some((len) => voldoetAanLengteBereik(len, bound));
}

function matchSuitLengths(
  suitLength: NonNullable<ConventionRule['when']['suitLength']>,
  beoordeling: HandBeoordeling,
  context: BiedContext
): boolean {
  const lengtes = beoordeling.kleurlengtes ?? {
    [CardsKleur.Schoppen]: 0,
    [CardsKleur.Harten]: 0,
    [CardsKleur.Ruiten]: 0,
    [CardsKleur.Klaveren]: 0,
  };
  const verloop = context.biedverloop ?? [];

  for (const [keyRaw, bound] of Object.entries(suitLength)) {
    if (!bound) continue;
    const key = keyRaw as ConventionSuitKey;

    if (key === 'S') {
      if (!voldoetAanLengteBereik(lengtes[CardsKleur.Schoppen], bound)) return false;
    } else if (key === 'H') {
      if (!voldoetAanLengteBereik(lengtes[CardsKleur.Harten], bound)) return false;
    } else if (key === 'D') {
      if (!voldoetAanLengteBereik(lengtes[CardsKleur.Ruiten], bound)) return false;
    } else if (key === 'C') {
      if (!voldoetAanLengteBereik(lengtes[CardsKleur.Klaveren], bound)) return false;
    } else if (key === 'anyMajor') {
      const majors = [lengtes[CardsKleur.Schoppen], lengtes[CardsKleur.Harten]];
      if (!voldoetAanGroepLengte(majors, bound)) return false;
    } else if (key === 'anyMinor') {
      const minors = [lengtes[CardsKleur.Ruiten], lengtes[CardsKleur.Klaveren]];
      if (!voldoetAanGroepLengte(minors, bound)) return false;
    } else if (key === 'openedSuit') {
      const opened = vindGeopendeKleur(verloop);
      if (!opened) return false;
      if (!voldoetAanLengteBereik(lengtes[opened], bound)) return false;
    } else if (key === 'partnerSuit') {
      const partnerSuit = vindPartnerKleur(context);
      if (!partnerSuit) return false;
      if (!voldoetAanLengteBereik(lengtes[partnerSuit], bound)) return false;
    }
  }

  return true;
}

function matchRuleConditions(
  rule: ConventionRule,
  beoordeling: HandBeoordeling,
  context: BiedContext,
  actualSeatRole: ConventionSeatRole
): boolean {
  const { when } = rule;

  if (when.seatRole && when.seatRole !== actualSeatRole) {
    return false;
  }

  if (!matchVulnerability(when.vulnerability, context)) {
    return false;
  }

  if (!matchAuctionSequence(when.auctionSequence, context.biedverloop ?? [])) {
    return false;
  }

  if (when.hcpMin !== undefined && beoordeling.hcp < when.hcpMin) {
    return false;
  }
  if (when.hcpMax !== undefined && beoordeling.hcp > when.hcpMax) {
    return false;
  }

  const totalPoints =
    beoordeling.hcp + (beoordeling.lengtepunten ?? 0) + (beoordeling.distributiepunten ?? 0);
  if (when.totalPointsMin !== undefined && totalPoints < when.totalPointsMin) {
    return false;
  }
  if (when.totalPointsMax !== undefined && totalPoints > when.totalPointsMax) {
    return false;
  }

  const controls = beoordeling.controls ?? 0;
  if (when.controlsMin !== undefined && controls < when.controlsMin) {
    return false;
  }
  if (when.controlsMax !== undefined && controls > when.controlsMax) {
    return false;
  }

  if (when.balanced !== undefined && beoordeling.evenwichtig !== when.balanced) {
    return false;
  }

  if (when.suitLength && !matchSuitLengths(when.suitLength, beoordeling, context)) {
    return false;
  }

  return true;
}

/**
 * Pure evaluator voor modulaire eigen conventies (`ConventionDefinition[]`).
 *
 * - Filtert op `enabled === true` en sorteert van hoog naar laag op `priority` (stabiel).
 * - Evalueert regels in volgorde per conventie.
 * - Controleert altijd of het voorgestelde bod legaal is in de huidige veiling
 *   (WBF Law 17A, Law 18B/18E, Law 19A/19B). Illegale biedingen worden overgeslagen.
 * - Retourneert de eerste geldige match of `null` zodat de standaard biedengine het overneemt.
 */
export function evaluateCustomConventions(
  conventions: readonly ConventionDefinition[],
  hand: Hand,
  context: BiedContext
): CustomConventionMatch | null {
  if (!conventions || conventions.length === 0 || hand.length === 0) {
    return null;
  }

  const legalContext: BiedContext = {
    ...context,
    isAanBod: context.isAanBod ?? true,
  };
  if (!legalContext.isAanBod) {
    return null;
  }

  const actieveGesorteerd = conventions
    .map((conv, index) => ({ conv, index }))
    .filter(({ conv }) => conv.enabled && Array.isArray(conv.rules) && conv.rules.length > 0)
    .sort((a, b) => {
      if (b.conv.priority !== a.conv.priority) {
        return b.conv.priority - a.conv.priority;
      }
      return a.index - b.index;
    });

  if (actieveGesorteerd.length === 0) {
    return null;
  }

  const beoordeling = evaluerenHand(hand);
  const seatRole = bepaalCustomConventionSeatRole(legalContext);

  for (const { conv } of actieveGesorteerd) {
    for (let ruleIndex = 0; ruleIndex < conv.rules.length; ruleIndex++) {
      const rule = conv.rules[ruleIndex];
      if (!matchRuleConditions(rule, beoordeling, legalContext, seatRole)) {
        continue;
      }

      const parsedBid = parseCustomBidString(rule.then.bid);
      if (!parsedBid) {
        continue;
      }

      // WBF Law 17A / Law 18B / Law 18E / Law 19A / Law 19B: controleer strikte legaliteit
      if (checkBiedLegaliteit(parsedBid.bieding, legalContext) !== 'legaal') {
        continue;
      }

      const ruleId = rule.id?.trim() || `${conv.id}#${ruleIndex + 1}`;
      const ruleName = rule.name?.trim() || `${conv.name} (#${ruleIndex + 1})`;
      const bodMetMeta: Bieding = {
        ...parsedBid.bieding,
        alert: rule.then.alert,
        uitleg: rule.then.explanation,
      };

      return {
        bid: bodMetMeta,
        bidNotation: parsedBid.normalized,
        alert: rule.then.alert,
        explanation: rule.then.explanation,
        forcing: rule.then.forcing ?? 'none',
        conventionId: conv.id,
        conventionName: conv.name,
        conventionPriority: conv.priority,
        ruleIndex,
        ruleId,
        ruleName,
      };
    }
  }

  return null;
}
