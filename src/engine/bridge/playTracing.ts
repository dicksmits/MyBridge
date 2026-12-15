/**
 * Card Play Tracing helpers & re-exports conform CARDPLAY_TRACING_ARCHITECTURE §2.
 *
 * Pure helperfuncties voor kaartnotatie, zitplaats- en rolafleiding, en
 * validatie dat elke CardPlayTrace gekoppeld is aan een bekende regel in CardPlayRuleCatalog.
 */

import { Kaart, Kleur, Rang, Speler } from '../../types/cards';
import type {
  CardPlayTrace,
  DutchPlayRole,
  PlayRole,
  TraceSeatCode,
  TraceSuitSymbol,
} from '../../types/cardPlayTracing';
import { getCardPlayRuleById } from '../play/cardPlayRuleCatalog';
import { t, STANDAARD_TAAL, type OndersteundeTaal } from '../../i18n';
import { formatKaart, formatWindrichting } from '../../i18n/bridgeFormat';

export * from '../../types/cardPlayTracing';
export {
  CARD_PLAY_RULE_CATALOG,
  getCardPlayRuleCatalog,
  getCardPlayRuleById,
  getImplementedCardPlayRules,
  getPlannedCardPlayRules,
  getCardPlayRuleCatalogStats,
  type CardPlayRuleCatalogItem,
  type CardPlayRuleCatalogStats,
  type CardPlayRuleStatus,
} from '../play/cardPlayRuleCatalog';

const KLEUR_SYMBOOL_MAP: Readonly<Record<Kleur, TraceSuitSymbol>> = {
  [Kleur.Schoppen]: '♠',
  [Kleur.Harten]: '♥',
  [Kleur.Ruiten]: '♦',
  [Kleur.Klaveren]: '♣',
};

const RANG_NL_MAP: Readonly<Record<Rang, string>> = {
  [Rang.Aas]: 'A',
  [Rang.Heer]: 'H',
  [Rang.Vrouw]: 'V',
  [Rang.Boer]: 'B',
  [Rang.Tien]: '10',
  [Rang.Negen]: '9',
  [Rang.Acht]: '8',
  [Rang.Zeven]: '7',
  [Rang.Zes]: '6',
  [Rang.Vijf]: '5',
  [Rang.Vier]: '4',
  [Rang.Drie]: '3',
  [Rang.Twee]: '2',
};

const SEAT_CODE_MAP: Readonly<Record<Speler, TraceSeatCode>> = {
  north: 'N',
  east: 'O',
  south: 'Z',
  west: 'W',
};

export function formatSuitSymbol(kleur: Kleur): TraceSuitSymbol {
  return KLEUR_SYMBOOL_MAP[kleur];
}

/**
 * Converteert een Kaart-object naar Nederlandse bridge-notatie (bijv. '♠H', '♦9', '♣10').
 */
export function formatCardToTraceString(kaart: Kaart): string {
  return `${KLEUR_SYMBOOL_MAP[kaart.kleur]}${RANG_NL_MAP[kaart.rang]}`;
}

export function formatSeatCode(speler?: Speler): TraceSeatCode {
  if (!speler) return 'N';
  return SEAT_CODE_MAP[speler] ?? 'N';
}

export function getPartnerSeat(speler: Speler): Speler {
  switch (speler) {
    case 'north':
      return 'south';
    case 'south':
      return 'north';
    case 'east':
      return 'west';
    case 'west':
      return 'east';
  }
}

export function getLhoSeat(leider: Speler): Speler {
  switch (leider) {
    case 'north':
      return 'east';
    case 'east':
      return 'south';
    case 'south':
      return 'west';
    case 'west':
      return 'north';
  }
}

export function inferPlayRole(
  positie: Speler | undefined,
  leiderPositie: Speler | undefined,
  dummyPositie: Speler | undefined,
  playIndexInTrick: number
): PlayRole {
  if (positie && dummyPositie && positie === dummyPositie) {
    return 'DUMMY';
  }
  if (positie && leiderPositie) {
    if (positie === leiderPositie) {
      return 'DECLARER';
    }
    const partnerVanLeider = dummyPositie ?? getPartnerSeat(leiderPositie);
    if (positie === partnerVanLeider) {
      return 'DUMMY';
    }
    return positie === getLhoSeat(leiderPositie) ? 'DEFENDER_LHO' : 'DEFENDER_RHO';
  }
  return playIndexInTrick === 1 || playIndexInTrick === 3
    ? 'DEFENDER_LHO'
    : 'DEFENDER_RHO';
}

export function inferDutchPlayRole(
  playIndexInTrick: number,
  role: PlayRole,
  isOpeningLead: boolean
): DutchPlayRole {
  if (isOpeningLead && (role === 'DEFENDER_LHO' || role === 'DEFENDER_RHO')) {
    return 'uitkomst';
  }
  if (role === 'DUMMY' && playIndexInTrick === 1) {
    return 'dummy';
  }
  if (role === 'DECLARER' && playIndexInTrick === 1) {
    return 'leider';
  }
  switch (playIndexInTrick) {
    case 1:
      return 'uitkomst';
    case 2:
      return '2e_hand';
    case 3:
      return '3e_hand';
    default:
      return '4e_hand';
  }
}

/**
 * Valideert dat de matchedRuleId (en alle kandidaat-ruleIds) in de trace bestaan
 * in CARD_PLAY_RULE_CATALOG zodat er geen wees-traces ontstaan.
 */
export function verifyCardPlayTraceCatalogIntegrity(trace: CardPlayTrace): boolean {
  if (!trace.matchedRuleId || !getCardPlayRuleById(trace.matchedRuleId)) {
    return false;
  }
  for (const candidate of trace.candidates) {
    if (candidate.ruleId && !getCardPlayRuleById(candidate.ruleId)) {
      return false;
    }
  }
  return true;
}

/**
 * Formatteert de trainer-uitleg van een CardPlayTrace naar de gekozen UI-taal (`nl`, `en`, `fr`)
 * zodat in EN en FR geen Nederlandse engine-zinnen doorlekken.
 */
export function formatCardPlayTrainerExplanation(
  trace: CardPlayTrace,
  taal: OndersteundeTaal = STANDAARD_TAAL
): string {
  if (taal === 'nl') {
    return trace.trainerExplanation;
  }
  const matchedRule = getCardPlayRuleById(trace.matchedRuleId, taal);
  const seatName = formatWindrichting(trace.context.seat, taal, { volledig: true });
  const cardLabel = formatKaart(trace.chosenCard, taal);
  if (matchedRule) {
    if (taal === 'en') {
      return `${seatName} plays ${cardLabel} — ${matchedRule.name}. ${matchedRule.description}`;
    }
    return `${seatName} joue ${cardLabel} — ${matchedRule.name}. ${matchedRule.description}`;
  }
  return t(
    'cardPlayInspector.trainerUitlegFallback',
    {
      kaart: cardLabel,
      regel: trace.matchedRuleId,
      slag: trace.context.trickNumber,
    },
    taal
  );
}
