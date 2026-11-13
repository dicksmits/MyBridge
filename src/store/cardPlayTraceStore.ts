import { useSyncExternalStore } from 'react';
import type { Kaart, Kleur, Speler } from '../types/cards';
import type {
  CardPlayTrace,
  DutchPlayRole,
  SignalSystem,
} from '../types/cardPlayTracing';
import {
  formatCardToTraceString,
  formatSeatCode,
  formatSuitSymbol,
  inferDutchPlayRole,
  inferPlayRole,
} from '../engine/bridge/playTracing';

type Listener = () => void;

export interface CardPlayTracingState {
  traces: CardPlayTrace[];
  signalSystem: SignalSystem;
  activeTrickNumber: number;
  activeTraceId: string | null;
}

let state: CardPlayTracingState = {
  traces: [],
  signalSystem: 'STANDARD_HIGH_LOW',
  activeTrickNumber: 1,
  activeTraceId: null,
};

const listeners = new Set<Listener>();

function emitChange(): void {
  for (const listener of listeners) {
    listener();
  }
}

export const cardPlayTraceStore = {
  subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  getSnapshot(): CardPlayTracingState {
    return state;
  },
};

export function recordCardPlayTrace(trace: CardPlayTrace): void {
  const filtered = state.traces.filter((t) => t.id !== trace.id);
  const nextTraces = [...filtered, trace].sort((a, b) => {
    if (a.context.trickNumber !== b.context.trickNumber) {
      return a.context.trickNumber - b.context.trickNumber;
    }
    return a.context.playIndexInTrick - b.context.playIndexInTrick;
  });

  state = {
    ...state,
    traces: nextTraces,
    activeTrickNumber: trace.context.trickNumber,
    activeTraceId: trace.id,
  };
  emitChange();
}

export function getCardPlayTraces(): readonly CardPlayTrace[] {
  return state.traces;
}

export function getTracesByTrick(trickNumber: number): readonly CardPlayTrace[] {
  return state.traces.filter((t) => t.context.trickNumber === trickNumber);
}

export function getCardPlayTraceById(id: string): CardPlayTrace | undefined {
  return state.traces.find((t) => t.id === id);
}

export function setActiveCardPlayTrick(trickNumber: number): void {
  const trickTraces = getTracesByTrick(trickNumber);
  const firstTraceId = trickTraces[0]?.id ?? null;
  state = {
    ...state,
    activeTrickNumber: trickNumber,
    activeTraceId: firstTraceId,
  };
  emitChange();
}

export function setActiveCardPlayTraceId(traceId: string | null): void {
  const matched = traceId ? getCardPlayTraceById(traceId) : undefined;
  state = {
    ...state,
    activeTraceId: traceId,
    activeTrickNumber: matched ? matched.context.trickNumber : state.activeTrickNumber,
  };
  emitChange();
}

export function setSignalSystem(system: SignalSystem): void {
  if (state.signalSystem !== system) {
    state = {
      ...state,
      signalSystem: system,
    };
    emitChange();
  }
}

export function getSignalSystem(): SignalSystem {
  return state.signalSystem;
}

export function setCardPlayTraces(
  traces: readonly CardPlayTrace[],
  options?: { activeTrickNumber?: number; activeTraceId?: string | null }
): void {
  const sorted = [...traces].sort((a, b) => {
    if (a.context.trickNumber !== b.context.trickNumber) {
      return a.context.trickNumber - b.context.trickNumber;
    }
    return a.context.playIndexInTrick - b.context.playIndexInTrick;
  });

  const activeTrickNumber =
    options?.activeTrickNumber ?? sorted[0]?.context.trickNumber ?? 1;
  const activeTraceId =
    options?.activeTraceId !== undefined
      ? options.activeTraceId
      : (sorted[0]?.id ?? null);

  state = {
    ...state,
    traces: sorted,
    activeTrickNumber,
    activeTraceId,
  };
  emitChange();
}

export function clearCardPlayTraces(): void {
  state = {
    ...state,
    traces: [],
    activeTrickNumber: 1,
    activeTraceId: null,
  };
  emitChange();
}

export interface CreateManualPlayTraceParams {
  kaart: Kaart;
  speler: Speler;
  trickNumber: number;
  playIndexInTrick: number;
  contract?: string;
  troef?: Kleur | null;
  ledSuit?: Kleur | null;
  leiderPositie?: Speler;
  dummyPositie?: Speler;
  legaleKaartenCount?: number;
  activeSignalSystem?: SignalSystem;
}

const SEAT_DUTCH_NAMES: Readonly<Record<Speler, string>> = {
  north: 'Noord',
  east: 'Oost',
  south: 'Zuid',
  west: 'West',
};

function selectManualCatalogRuleId(
  dutchRole: DutchPlayRole,
  isSingleLegalCard: boolean,
  isDeclarerSide: boolean
): string {
  if (isSingleLegalCard) {
    return 'SYS_FORCED_SINGLE_CARD';
  }
  if (isDeclarerSide) {
    return dutchRole === 'leider' || dutchRole === 'dummy'
      ? 'DEC_DEVELOP_LONG_SUIT'
      : 'DEC_CASH_WINNING_HONORS';
  }
  switch (dutchRole) {
    case 'uitkomst':
      return 'LEAD_FOURTH_FROM_LONGEST';
    case '2e_hand':
      return 'DEF_SECOND_HAND_LOW';
    case '3e_hand':
      return 'DEF_THIRD_HAND_HIGH';
    default:
      return 'DEF_FOURTH_HAND_DUCK';
  }
}

export function createManualPlayTrace(params: CreateManualPlayTraceParams): CardPlayTrace {
  const seat = formatSeatCode(params.speler);
  const role = inferPlayRole(
    params.speler,
    params.leiderPositie,
    params.dummyPositie,
    params.playIndexInTrick
  );
  const isOpeningLead =
    params.playIndexInTrick === 1 &&
    params.trickNumber === 1 &&
    (role === 'DEFENDER_LHO' || role === 'DEFENDER_RHO');
  const dutchRole = inferDutchPlayRole(params.playIndexInTrick, role, isOpeningLead);
  const isDeclarerSide = role === 'DECLARER' || role === 'DUMMY';
  const isSingleLegalCard = params.legaleKaartenCount === 1;
  const matchedRuleId = selectManualCatalogRuleId(
    dutchRole,
    isSingleLegalCard,
    isDeclarerSide
  );
  const cardStr = formatCardToTraceString(params.kaart);
  const spelerNl = SEAT_DUTCH_NAMES[params.speler];
  const activeSignalSystem = params.activeSignalSystem ?? state.signalSystem;

  return {
    id: `T${params.trickNumber}-P${params.playIndexInTrick}-${seat}`,
    chosenCard: cardStr,
    decisionSource: isSingleLegalCard ? 'FORCED_SINGLE_CARD' : 'RULE_BASED',
    matchedRuleId,
    signalMeaning: 'NONE',
    context: {
      trickNumber: params.trickNumber,
      playIndexInTrick: params.playIndexInTrick,
      seat,
      role,
      dutchRole,
      contract: params.contract ?? (params.troef ? `Troef ${formatSuitSymbol(params.troef)}` : 'SA'),
      trumpSuit: params.troef ? formatSuitSymbol(params.troef) : null,
      ledSuit: params.ledSuit ? formatSuitSymbol(params.ledSuit) : null,
      activeSignalSystem,
    },
    candidates: [
      {
        card: cardStr,
        score: 100,
        ruleId: matchedRuleId,
        reason: isSingleLegalCard
          ? 'Enige legale kaart beschikbaar (WBF Law 44).'
          : `Handmatig gespeelde kaart door ${spelerNl}.`,
      },
    ],
    trainerExplanation: isSingleLegalCard
      ? `${spelerNl} speelt de enige legale kaart ${cardStr} (verplicht bekennen).`
      : `Menselijke kaartkeuze: ${spelerNl} (${dutchRole.replace('_', ' ')}) speelt ${cardStr}.`,
    developerSummary: `Manual play by ${spelerNl} (${seat}, ${dutchRole}): ${cardStr} [${matchedRuleId}].`,
  };
}

export function useCardPlayTracing(): {
  traces: readonly CardPlayTrace[];
  signalSystem: SignalSystem;
  activeTrickNumber: number;
  activeTraceId: string | null;
  setActiveTrickNumber: (trickNumber: number) => void;
  setActiveTraceId: (traceId: string | null) => void;
  setSignalSystem: (system: SignalSystem) => void;
  clearTraces: () => void;
} {
  const snapshot = useSyncExternalStore(
    cardPlayTraceStore.subscribe,
    cardPlayTraceStore.getSnapshot,
    cardPlayTraceStore.getSnapshot
  );

  return {
    traces: snapshot.traces,
    signalSystem: snapshot.signalSystem,
    activeTrickNumber: snapshot.activeTrickNumber,
    activeTraceId: snapshot.activeTraceId,
    setActiveTrickNumber: setActiveCardPlayTrick,
    setActiveTraceId: setActiveCardPlayTraceId,
    setSignalSystem,
    clearTraces: clearCardPlayTraces,
  };
}
