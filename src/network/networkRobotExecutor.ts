/**
 * Automatische bot-executor voor casual netwerktafels (Sessie 439).
 *
 * Hergebruikt de bestaande bied-engine (`bepaalBiedContext` + `bepaalBieding`)
 * en kaartspel-AI (`bepaalLegaleSpeelKaarten` + `evalueerSpeelKaartMetTrace`)
 * om namens een toegewezen robotstoel (`robotMeta.executors[seat] === eigenStoel`)
 * zelfstandig te bieden en te spelen via `actingSeat: robotSeat`.
 */

import {
  BodType,
  Kleur as BiedKleur,
  type Bieding,
  type Speler,
} from '../types/bidding';
import { Kleur, Rang, type Kaart } from '../types/cards';
import { checkBiedLegaliteit } from '../engine/bidding';
import { bepaalBiedContext, bepaalBieding } from '../engine/biddingEngine';
import { bepaalLegaleSpeelKaarten } from '../engine/learningModeHelper';
import { evalueerSpeelKaartMetTrace } from '../engine/ai/playPipeline';
import type { AuctionEntry } from './clientTypes';
import type { Seat, Vulnerability } from './protocol';
import {
  getPartnerSeat,
  isDummyRevealed,
  isHumanDummyForRobotDeclarer,
  parseCardCode,
  type LiveTableState,
} from './liveTableState';

export const NETWORK_ROBOT_DELAY_MS = 600;

export interface NetworkRobotTurn {
  robotSeat: Seat;
  action: 'bid' | 'play';
  hand: string[];
  actionKey: string;
}

export interface NetworkRobotBidDecision {
  call: string;
  alert?: boolean;
  alertText?: string;
}

const SEAT_TO_ENGINE_SPELER: Record<Seat, Speler> = {
  N: 'north',
  O: 'east',
  Z: 'south',
  W: 'west',
};

const SUIT_CODE_TO_KLEUR: Record<string, Kleur> = {
  S: Kleur.Schoppen,
  H: Kleur.Harten,
  D: Kleur.Ruiten,
  C: Kleur.Klaveren,
};

const RANK_CODE_TO_RANG: Record<string, Rang> = {
  A: Rang.Aas,
  K: Rang.Heer,
  Q: Rang.Vrouw,
  J: Rang.Boer,
  '10': Rang.Tien,
  '9': Rang.Negen,
  '8': Rang.Acht,
  '7': Rang.Zeven,
  '6': Rang.Zes,
  '5': Rang.Vijf,
  '4': Rang.Vier,
  '3': Rang.Drie,
  '2': Rang.Twee,
};

const SUIT_CHAR_TO_BIED_KLEUR: Record<string, BiedKleur> = {
  '♣': BiedKleur.Klaveren,
  C: BiedKleur.Klaveren,
  K: BiedKleur.Klaveren,
  '♦': BiedKleur.Ruiten,
  D: BiedKleur.Ruiten,
  R: BiedKleur.Ruiten,
  '♥': BiedKleur.Harten,
  H: BiedKleur.Harten,
  '♠': BiedKleur.Schoppen,
  S: BiedKleur.Schoppen,
  SA: BiedKleur.SansAtout,
  NT: BiedKleur.SansAtout,
};

const BIED_KLEUR_TO_SYMBOL: Record<BiedKleur, string> = {
  [BiedKleur.Klaveren]: '♣',
  [BiedKleur.Ruiten]: '♦',
  [BiedKleur.Harten]: '♥',
  [BiedKleur.Schoppen]: '♠',
  [BiedKleur.SansAtout]: 'SA',
};

const BIED_KLEUR_TO_CARD_KLEUR: Record<BiedKleur, Kleur | undefined> = {
  [BiedKleur.Klaveren]: Kleur.Klaveren,
  [BiedKleur.Ruiten]: Kleur.Ruiten,
  [BiedKleur.Harten]: Kleur.Harten,
  [BiedKleur.Schoppen]: Kleur.Schoppen,
  [BiedKleur.SansAtout]: undefined,
};

function vulnerabilityToEngine(
  vulnerability?: Vulnerability | null
): 'None' | 'NS' | 'EW' | 'All' {
  switch (vulnerability) {
    case 'NS':
      return 'NS';
    case 'EW':
      return 'EW';
    case 'both':
      return 'All';
    case 'none':
    default:
      return 'None';
  }
}

export function buildRobotActionKey(state: LiveTableState): string {
  const tricksPlayed = state.tricksWon.NS + state.tricksWon.EW;
  return `${state.boardNo ?? 0}:${state.phase ?? ''}:${state.turn ?? ''}:${state.auction.length}:${tricksPlayed}:${state.trick.length}`;
}

export function buildRobotExecutorKey(state: LiveTableState): string {
  const epoch = state.robotMeta?.epoch ?? 0;
  return `${buildRobotActionKey(state)}:e${epoch}`;
}

export function parseNetworkCardToEngineKaart(
  card: string
): { kaart: Kaart; raw: string } | null {
  const { suit, rank } = parseCardCode(card);
  const kleur = SUIT_CODE_TO_KLEUR[suit];
  const rang = RANK_CODE_TO_RANG[rank];
  if (!kleur || !rang) return null;
  return { kaart: { kleur, rang }, raw: card };
}

export function parseNetworkCallToEngineBod(
  call: string,
  seat?: Seat,
  alert?: boolean
): Bieding {
  const speler = seat ? SEAT_TO_ENGINE_SPELER[seat] : undefined;
  const trimmed = call.trim().toUpperCase();
  if (trimmed === 'PAS' || trimmed === 'PASS' || trimmed === 'PASSE' || trimmed === 'P') {
    return { type: BodType.Pas, ...(speler ? { speler } : {}) };
  }
  if (trimmed === 'DBL' || trimmed === 'X' || trimmed === 'DOUBLE' || trimmed === 'K') {
    return { type: BodType.Double, ...(speler ? { speler } : {}) };
  }
  if (trimmed === 'RDBL' || trimmed === 'XX' || trimmed === 'REDOUBLE' || trimmed === 'RK') {
    return { type: BodType.Redouble, ...(speler ? { speler } : {}) };
  }
  const match = /^([1-7])\s*(SA|NT|[♣♦♥♠CDHKS])$/.exec(trimmed);
  if (match) {
    const niveau = Number(match[1]);
    const kleur = SUIT_CHAR_TO_BIED_KLEUR[match[2]];
    if (kleur) {
      return {
        type: BodType.Bod,
        niveau,
        kleur,
        isSansAtout: kleur === BiedKleur.SansAtout,
        ...(speler ? { speler } : {}),
        ...(alert ? { alert: true } : {}),
      };
    }
  }
  return { type: BodType.Pas, ...(speler ? { speler } : {}) };
}

export function formatEngineBodToNetworkCall(bod: Bieding): string {
  if (bod.type === BodType.Pas) return 'Pas';
  if (bod.type === BodType.Double) return 'Dbl';
  if (bod.type === BodType.Redouble) return 'Rdbl';
  const kleur = bod.isSansAtout ? BiedKleur.SansAtout : bod.kleur;
  if (!bod.niveau || !kleur) return 'Pas';
  const symbool = BIED_KLEUR_TO_SYMBOL[kleur];
  return symbool ? `${bod.niveau}${symbool}` : 'Pas';
}

function inferTrumpFromAuction(
  auction: readonly AuctionEntry[]
): { troef?: Kleur; contract?: string } {
  for (let i = auction.length - 1; i >= 0; i -= 1) {
    const bod = parseNetworkCallToEngineBod(auction[i].call, auction[i].seat);
    if (bod.type === BodType.Bod && bod.kleur && bod.niveau) {
      const troef = bod.isSansAtout ? undefined : BIED_KLEUR_TO_CARD_KLEUR[bod.kleur];
      const contract = formatEngineBodToNetworkCall(bod);
      return { ...(troef ? { troef } : {}), contract };
    }
  }
  return {};
}

/**
 * Bepaalt of de huidige speler in deze frame automatisch namens een robotstoel
 * moet bieden of spelen, en geeft de actuele robothand en deduplicatiesleutel terug.
 */
export function resolveNetworkRobotTurn(state: LiveTableState): NetworkRobotTurn | null {
  const isBidding = state.phase === 'BIDDING';
  const isPlay = state.phase === 'OPENING_LEAD' || state.phase === 'PLAYING';
  if (!isBidding && !isPlay) return null;
  if (!state.role || state.role === 'spec') return null;
  if (!state.turn) return null;

  const robotSeat = state.turn;
  const effectiveDummySeat =
    state.dummySeat ?? (state.declarer ? getPartnerSeat(state.declarer) : null);
  if (
    isPlay &&
    isHumanDummyForRobotDeclarer(state) &&
    (robotSeat === state.declarer || robotSeat === effectiveDummySeat)
  ) {
    return null;
  }

  const declarerSeat = state.declarer;
  const declarerIsRobot =
    declarerSeat !== null &&
    state.seats.find((s) => s.seat === declarerSeat)?.isRobot === true;
  const isDummyTurnWithRobotDeclarer =
    state.phase === 'PLAYING' &&
    effectiveDummySeat !== null &&
    robotSeat === effectiveDummySeat &&
    declarerIsRobot;

  const executorLookupSeat = isDummyTurnWithRobotDeclarer ? declarerSeat : robotSeat;
  const seatInfo = state.seats.find((s) => s.seat === executorLookupSeat);
  if (!seatInfo?.isRobot) return null;
  const isMyExecutorTurn = state.robotMeta?.executors?.[executorLookupSeat] === state.role;
  if (!isMyExecutorTurn) return null;

  const executorHand = state.executorHands?.[robotSeat];
  const dummyCards =
    isPlay && robotSeat === effectiveDummySeat && isDummyRevealed(state)
      ? state.dummy
      : null;

  const hand = isDummyTurnWithRobotDeclarer
    ? Array.isArray(dummyCards) && dummyCards.length > 0
      ? dummyCards
      : Array.isArray(executorHand) && executorHand.length > 0
        ? executorHand
        : null
    : Array.isArray(executorHand) && executorHand.length > 0
      ? executorHand
      : Array.isArray(dummyCards) && dummyCards.length > 0
        ? dummyCards
        : null;
  if (!hand) return null;

  return {
    robotSeat,
    action: isBidding ? 'bid' : 'play',
    hand: [...hand],
    actionKey: buildRobotActionKey(state),
  };
}

/**
 * Berekent het bod namens de robotstoel via de bestaande bied-engine.
 */
export function computeNetworkRobotBid(
  state: LiveTableState,
  robotSeat: Seat,
  handCodes: readonly string[]
): NetworkRobotBidDecision {
  const hand: Kaart[] = handCodes
    .map(parseNetworkCardToEngineKaart)
    .filter((entry): entry is { kaart: Kaart; raw: string } => entry !== null)
    .map((entry) => entry.kaart);

  if (hand.length === 0) {
    return { call: 'Pas' };
  }

  const biedingen = state.auction.map((entry) =>
    parseNetworkCallToEngineBod(entry.call, entry.seat, entry.alert)
  );
  const context = bepaalBiedContext(biedingen, {
    speler: SEAT_TO_ENGINE_SPELER[robotSeat],
    dealer: state.dealer ? SEAT_TO_ENGINE_SPELER[state.dealer] : undefined,
    kwetsbaarheid: vulnerabilityToEngine(state.vulnerable),
  });

  const { bod } = bepaalBieding(hand, context);
  const legaliteit = checkBiedLegaliteit(bod, context);
  const effectiefBod: Bieding = legaliteit === 'legaal' ? bod : { type: BodType.Pas };
  const call = formatEngineBodToNetworkCall(effectiefBod);
  const alertText =
    effectiefBod.alert && typeof effectiefBod.uitleg === 'string' && effectiefBod.uitleg.trim()
      ? effectiefBod.uitleg.trim()
      : undefined;

  return {
    call,
    ...(effectiefBod.alert ? { alert: true } : {}),
    ...(alertText ? { alertText } : {}),
  };
}

/**
 * Berekent de legale kaart namens de robotstoel via de bestaande play-pipeline (Law 44).
 * Retourneert exact de originele kaartcode uit `handCodes` voor verzending naar de backend.
 */
export async function computeNetworkRobotPlay(
  state: LiveTableState,
  robotSeat: Seat,
  handCodes: readonly string[]
): Promise<string | null> {
  const parsedHand = handCodes
    .map(parseNetworkCardToEngineKaart)
    .filter((entry): entry is { kaart: Kaart; raw: string } => entry !== null);

  if (parsedHand.length === 0) {
    return null;
  }

  const engineHand = parsedHand.map((entry) => entry.kaart);
  const parsedTrick = state.trick
    .map((item) => {
      const parsed = parseNetworkCardToEngineKaart(item.card);
      return parsed ? { speler: SEAT_TO_ENGINE_SPELER[item.seat], kaart: parsed.kaart } : null;
    })
    .filter((item): item is { speler: Speler; kaart: Kaart } => item !== null);

  const legaleKaarten = bepaalLegaleSpeelKaarten(engineHand, parsedTrick);
  if (legaleKaarten.length === 0) {
    return parsedHand[0].raw;
  }

  const { troef, contract } = inferTrumpFromAuction(state.auction);
  const biedverloop = state.auction.map((entry) =>
    parseNetworkCallToEngineBod(entry.call, entry.seat, entry.alert)
  );
  const dummyCards =
    Array.isArray(state.dummy) && state.dummy.length > 0
      ? state.dummy
          .map(parseNetworkCardToEngineKaart)
          .filter((entry): entry is { kaart: Kaart; raw: string } => entry !== null)
          .map((entry) => entry.kaart)
      : undefined;

  const { kaart } = await evalueerSpeelKaartMetTrace({
    huidigeSlag: parsedTrick.map((entry) => entry.kaart),
    huidigeSlagSpelers: parsedTrick,
    legaleKaarten,
    hand: engineHand,
    troef,
    positie: SEAT_TO_ENGINE_SPELER[robotSeat],
    dummy: dummyCards,
    dummyPositie: state.dummySeat ? SEAT_TO_ENGINE_SPELER[state.dummySeat] : undefined,
    leiderPositie: state.declarer ? SEAT_TO_ENGINE_SPELER[state.declarer] : undefined,
    biedverloop,
    contract,
    trickNumber: state.tricksWon.NS + state.tricksWon.EW + 1,
    slaDdsTraceVerrijkingOver: true,
  });

  const matched = parsedHand.find(
    (entry) => entry.kaart.kleur === kaart.kleur && entry.kaart.rang === kaart.rang
  );
  if (matched) return matched.raw;

  const fallback = parsedHand.find((entry) =>
    legaleKaarten.some(
      (lk) => lk.kleur === entry.kaart.kleur && lk.rang === entry.kaart.rang
    )
  );
  return fallback?.raw ?? parsedHand[0].raw;
}
