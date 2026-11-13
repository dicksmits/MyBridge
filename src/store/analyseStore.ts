import { useSyncExternalStore } from 'react';
import type { Deal, Kaart, Speler } from '../types/cards';
import type { Bid } from '../types/bidding';
import type { CardPlayTrace, TraceSeatCode } from '../types/cardPlayTracing';
import type {
  CompletedGame,
  CompletedTrick,
  SpelerWindrichting,
} from '../types/gameHistory';
import { bepaalBiedContext } from '../engine/biddingEngine';
import { kiesBiedingMetTrace, type BiddingTrace } from '../engine/bridge/tracing';
import {
  setActiveCardPlayTraceId,
  setActiveCardPlayTrick,
  setCardPlayTraces,
} from './cardPlayTraceStore';

type Listener = () => void;

export interface ReplayKaartZet {
  slagNummer: number;
  zetInSlag: number;
  speler: Speler;
  spelerNl: SpelerWindrichting;
  kaart: Kaart;
}

export interface AnalyseMoment {
  replayCursor: number;
  maxSteps: number;
  slagNummer: number;
  zetInSlag: number;
  resterendeHanden: Deal;
  huidigeSlagKaarten: ReplayKaartZet[];
  uitkomstSpeler: SpelerWindrichting | null;
  slagWinnaar: SpelerWindrichting | null;
  slagenStand: { nz: number; ow: number };
  actieveCardPlayTrace: CardPlayTrace | null;
  actieveBiddingTrace: BiddingTrace | null;
}

export interface AnalyseState {
  isAnalyseActief: boolean;
  actiefSpelId: string | null;
  actiefSpel: CompletedGame | null;
  biddingTraces: BiddingTrace[];
  cardPlayTraces: CardPlayTrace[];
  activeBidIndex: number | null;
  replayCursor: number;
  maxSteps: number;
}

const SPELERS_NL_VOLGORDE: readonly SpelerWindrichting[] = [
  'Noord',
  'Oost',
  'Zuid',
  'West',
];

const SPELER_NL_TO_EN: Readonly<Record<SpelerWindrichting, Speler>> = {
  Noord: 'north',
  Oost: 'east',
  Zuid: 'south',
  West: 'west',
};

const SPELER_EN_TO_NL: Readonly<Record<Speler, SpelerWindrichting>> = {
  north: 'Noord',
  east: 'Oost',
  south: 'Zuid',
  west: 'West',
};

const VOLGENDE_SPELER_NL: Readonly<Record<SpelerWindrichting, SpelerWindrichting>> = {
  Noord: 'Oost',
  Oost: 'Zuid',
  Zuid: 'West',
  West: 'Noord',
};

const SEAT_CODE_TO_EN: Readonly<Record<TraceSeatCode, Speler>> = {
  N: 'north',
  O: 'east',
  Z: 'south',
  W: 'west',
};

let state: AnalyseState = {
  isAnalyseActief: false,
  actiefSpelId: null,
  actiefSpel: null,
  biddingTraces: [],
  cardPlayTraces: [],
  activeBidIndex: null,
  replayCursor: 0,
  maxSteps: 0,
};

const listeners = new Set<Listener>();

function emitChange(): void {
  for (const listener of listeners) {
    listener();
  }
}

export const analyseStore = {
  subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  getSnapshot(): AnalyseState {
    return state;
  },
};

function sortCardPlayTraces(traces: readonly CardPlayTrace[]): CardPlayTrace[] {
  return [...traces].sort((a, b) => {
    if (a.context.trickNumber !== b.context.trickNumber) {
      return a.context.trickNumber - b.context.trickNumber;
    }
    return a.context.playIndexInTrick - b.context.playIndexInTrick;
  });
}

function resolveBiddingTraces(game: CompletedGame): BiddingTrace[] {
  if (game.biddingTraces && game.biddingTraces.length === game.biedverloop.length) {
    return [...game.biddingTraces];
  }

  const geverIdx = Math.max(0, SPELERS_NL_VOLGORDE.indexOf(game.gever));
  const result: BiddingTrace[] = [];

  for (let i = 0; i < game.biedverloop.length; i++) {
    const bid: Bid = game.biedverloop[i];
    if (bid.trace) {
      result.push(bid.trace as BiddingTrace);
      continue;
    }

    const spelerNl = SPELERS_NL_VOLGORDE[(geverIdx + i) % 4];
    const spelerEn: Speler = bid.speler ?? SPELER_NL_TO_EN[spelerNl];
    const hand = game.deal?.[spelerEn] ?? [];

    if (hand.length > 0) {
      try {
        const ctx = bepaalBiedContext(game.biedverloop.slice(0, i), {
          speler: spelerEn,
          dealer: SPELER_NL_TO_EN[game.gever],
        });
        result.push(kiesBiedingMetTrace(hand, ctx).trace);
      } catch {
        // Negeer bij onvolledige mock-deals in tests
      }
    }
  }

  return result;
}

function buildPlayedSequence(game: CompletedGame): ReplayKaartZet[] {
  const sequence: ReplayKaartZet[] = [];
  const slagen: readonly CompletedTrick[] = game.slagen ?? [];

  for (let sIdx = 0; sIdx < slagen.length; sIdx++) {
    const slag = slagen[sIdx];
    const slagNummer = slag.slagNummer ?? sIdx + 1;
    for (let kIdx = 0; kIdx < slag.kaarten.length; kIdx++) {
      const item = slag.kaarten[kIdx];
      sequence.push({
        slagNummer,
        zetInSlag: kIdx + 1,
        speler: SPELER_NL_TO_EN[item.speler],
        spelerNl: item.speler,
        kaart: item.kaart,
      });
    }
  }

  return sequence;
}

function inferOpeningLeaderNl(game: CompletedGame): SpelerWindrichting | null {
  if (game.slagen?.[0]?.uitkomst) {
    return game.slagen[0].uitkomst;
  }
  if (game.slagen?.[0]?.kaarten?.[0]?.speler) {
    return game.slagen[0].kaarten[0].speler;
  }
  if (game.contract?.declarer) {
    return VOLGENDE_SPELER_NL[SPELER_EN_TO_NL[game.contract.declarer]];
  }
  if (game.leider) {
    return VOLGENDE_SPELER_NL[game.leider];
  }
  return null;
}

function findMatchingCardPlayTrace(
  traces: readonly CardPlayTrace[],
  cursorIndex: number,
  slagNummer: number,
  zetInSlag: number,
  speler: Speler
): CardPlayTrace | null {
  const exactBySlagAndPos = traces.find(
    (t) =>
      t.context.trickNumber === slagNummer &&
      t.context.playIndexInTrick === zetInSlag &&
      SEAT_CODE_TO_EN[t.context.seat] === speler
  );
  if (exactBySlagAndPos) {
    return exactBySlagAndPos;
  }

  const byTrickAndZet = traces.find(
    (t) =>
      t.context.trickNumber === slagNummer &&
      t.context.playIndexInTrick === zetInSlag
  );
  if (byTrickAndZet) {
    return byTrickAndZet;
  }

  return traces[cursorIndex] ?? null;
}

/**
 * Pure selector die voor een voltooid spel en een replay-cursor exact de resterende handen,
 * actieve slagtafel, uitkomstspeler, slagwinnaar, tussenstand en gekoppelde traces berekent.
 * Muteert nooit de input (Grondregel B10).
 */
export function reconstructAnalyseMoment(
  game: CompletedGame,
  replayCursor: number,
  cardPlayTracesOverride?: readonly CardPlayTrace[],
  activeBidIndex: number | null = null,
  biddingTracesOverride?: readonly BiddingTrace[]
): AnalyseMoment {
  const sequence = buildPlayedSequence(game);
  const traces = sortCardPlayTraces(
    cardPlayTracesOverride ?? game.cardPlayTraces ?? []
  );
  const maxSteps = sequence.length > 0 ? sequence.length : traces.length;
  const clampedCursor = Math.max(0, Math.min(replayCursor, maxSteps));

  const playedSlice = sequence.slice(0, clampedCursor);
  const playedKeys = new Set(
    playedSlice.map((z) => `${z.kaart.kleur}-${z.kaart.rang}`)
  );

  const resterendeHanden: Deal = {
    north: (game.deal?.north ?? []).filter(
      (k) => !playedKeys.has(`${k.kleur}-${k.rang}`)
    ),
    east: (game.deal?.east ?? []).filter(
      (k) => !playedKeys.has(`${k.kleur}-${k.rang}`)
    ),
    south: (game.deal?.south ?? []).filter(
      (k) => !playedKeys.has(`${k.kleur}-${k.rang}`)
    ),
    west: (game.deal?.west ?? []).filter(
      (k) => !playedKeys.has(`${k.kleur}-${k.rang}`)
    ),
  };

  const biddingTraces = biddingTracesOverride ?? resolveBiddingTraces(game);
  const actieveBiddingTrace =
    activeBidIndex !== null && activeBidIndex >= 0 && activeBidIndex < biddingTraces.length
      ? biddingTraces[activeBidIndex]
      : null;

  if (clampedCursor === 0) {
    return {
      replayCursor: 0,
      maxSteps,
      slagNummer: 1,
      zetInSlag: 0,
      resterendeHanden,
      huidigeSlagKaarten: [],
      uitkomstSpeler: inferOpeningLeaderNl(game),
      slagWinnaar: null,
      slagenStand: { nz: 0, ow: 0 },
      actieveCardPlayTrace: null,
      actieveBiddingTrace,
    };
  }

  const slagNummer = Math.floor((clampedCursor - 1) / 4) + 1;
  const zetInSlag = ((clampedCursor - 1) % 4) + 1;
  const trickStartIdx = (slagNummer - 1) * 4;
  const huidigeSlagKaarten = sequence.slice(trickStartIdx, clampedCursor);
  const actieveSlag = game.slagen?.[slagNummer - 1];

  const uitkomstSpeler =
    huidigeSlagKaarten[0]?.spelerNl ??
    actieveSlag?.uitkomst ??
    actieveSlag?.kaarten[0]?.speler ??
    null;

  const slagWinnaar =
    zetInSlag === 4 ? (actieveSlag?.winnaar ?? null) : null;

  const completedTricksCount = Math.floor(clampedCursor / 4);
  let nz = 0;
  let ow = 0;
  for (let i = 0; i < completedTricksCount; i++) {
    const winnaar = game.slagen?.[i]?.winnaar;
    if (winnaar === 'Noord' || winnaar === 'Zuid') {
      nz++;
    } else if (winnaar === 'Oost' || winnaar === 'West') {
      ow++;
    }
  }

  const lastPlayed = sequence[clampedCursor - 1];
  const actieveCardPlayTrace = lastPlayed
    ? findMatchingCardPlayTrace(
        traces,
        clampedCursor - 1,
        slagNummer,
        zetInSlag,
        lastPlayed.speler
      )
    : (traces[clampedCursor - 1] ?? null);

  return {
    replayCursor: clampedCursor,
    maxSteps,
    slagNummer,
    zetInSlag,
    resterendeHanden,
    huidigeSlagKaarten,
    uitkomstSpeler,
    slagWinnaar,
    slagenStand: { nz, ow },
    actieveCardPlayTrace,
    actieveBiddingTrace,
  };
}

function syncCardPlayTraceStoreWithCursor(
  game: CompletedGame,
  cursor: number,
  traces: readonly CardPlayTrace[]
): void {
  const moment = reconstructAnalyseMoment(game, cursor, traces);
  if (moment.actieveCardPlayTrace) {
    setActiveCardPlayTraceId(moment.actieveCardPlayTrace.id);
  } else {
    setActiveCardPlayTrick(moment.slagNummer);
  }
}

export function laadSpelVoorAnalyse(
  game: CompletedGame,
  opties?: { cursor?: number; startBijEinde?: boolean }
): void {
  const biddingTraces = resolveBiddingTraces(game);
  const cardPlayTraces = sortCardPlayTraces(game.cardPlayTraces ?? []);
  const sequence = buildPlayedSequence(game);
  const maxSteps = sequence.length > 0 ? sequence.length : cardPlayTraces.length;

  const targetCursor =
    opties?.cursor !== undefined
      ? Math.max(0, Math.min(opties.cursor, maxSteps))
      : opties?.startBijEinde
      ? maxSteps
      : 0;

  const initialMoment = reconstructAnalyseMoment(
    game,
    targetCursor,
    cardPlayTraces
  );

  setCardPlayTraces(cardPlayTraces, {
    activeTrickNumber: initialMoment.slagNummer,
    activeTraceId: initialMoment.actieveCardPlayTrace?.id ?? null,
  });

  state = {
    isAnalyseActief: true,
    actiefSpelId: game.id,
    actiefSpel: game,
    biddingTraces,
    cardPlayTraces,
    activeBidIndex: biddingTraces.length > 0 ? 0 : null,
    replayCursor: targetCursor,
    maxSteps,
  };
  emitChange();
}

export function activeerAnalyseNaSpel(game: CompletedGame): void {
  laadSpelVoorAnalyse(game, { startBijEinde: true });
}

export function sluitAnalyse(): void {
  if (!state.isAnalyseActief) return;
  state = {
    ...state,
    isAnalyseActief: false,
  };
  emitChange();
}

export function resetAnalyse(): void {
  state = {
    isAnalyseActief: false,
    actiefSpelId: null,
    actiefSpel: null,
    biddingTraces: [],
    cardPlayTraces: [],
    activeBidIndex: null,
    replayCursor: 0,
    maxSteps: 0,
  };
  emitChange();
}

export function selecteerBodIndex(index: number | null): void {
  if (index === null) {
    state = { ...state, activeBidIndex: null };
    emitChange();
    return;
  }
  const bounded = Math.max(0, Math.min(index, Math.max(0, state.biddingTraces.length - 1)));
  state = {
    ...state,
    activeBidIndex: state.biddingTraces.length > 0 ? bounded : null,
  };
  emitChange();
}

export function setReplayCursor(step: number): void {
  const actiefSpel = state.actiefSpel;
  if (!actiefSpel) return;
  const nextCursor = Math.max(0, Math.min(step, state.maxSteps));
  state = {
    ...state,
    replayCursor: nextCursor,
  };
  syncCardPlayTraceStoreWithCursor(
    actiefSpel,
    nextCursor,
    state.cardPlayTraces
  );
  emitChange();
}

export function gaNaarBegin(): void {
  setReplayCursor(0);
}

export function gaNaarEinde(): void {
  setReplayCursor(state.maxSteps);
}

export function vorigeZet(): void {
  setReplayCursor(state.replayCursor - 1);
}

export function volgendeZet(): void {
  setReplayCursor(state.replayCursor + 1);
}

export function gaNaarSlag(
  slagNummer: number,
  kaartIndexInSlag: 1 | 2 | 3 | 4 = 1
): void {
  if (!state.actiefSpel) return;
  if (state.maxSteps === 0) {
    setReplayCursor(0);
    return;
  }
  const maxSlag = Math.max(1, Math.ceil(state.maxSteps / 4));
  const boundedSlag = Math.max(1, Math.min(slagNummer, maxSlag));
  const targetStep = (boundedSlag - 1) * 4 + kaartIndexInSlag;
  setReplayCursor(Math.min(targetStep, state.maxSteps));
}

export function selecteerTraceOpId(traceId: string): void {
  if (!state.actiefSpel) return;
  const idx = state.cardPlayTraces.findIndex((t) => t.id === traceId);
  if (idx >= 0) {
    setReplayCursor(idx + 1);
  }
}

export function getAnalyseMoment(): AnalyseMoment | null {
  if (!state.actiefSpel) {
    return null;
  }
  return reconstructAnalyseMoment(
    state.actiefSpel,
    state.replayCursor,
    state.cardPlayTraces,
    state.activeBidIndex,
    state.biddingTraces
  );
}

export function useAnalyse(): AnalyseState & {
  moment: AnalyseMoment | null;
  laadSpelVoorAnalyse: typeof laadSpelVoorAnalyse;
  activeerAnalyseNaSpel: typeof activeerAnalyseNaSpel;
  sluitAnalyse: typeof sluitAnalyse;
  resetAnalyse: typeof resetAnalyse;
  selecteerBodIndex: typeof selecteerBodIndex;
  selecteerTraceOpId: typeof selecteerTraceOpId;
  setReplayCursor: typeof setReplayCursor;
  gaNaarBegin: typeof gaNaarBegin;
  gaNaarEinde: typeof gaNaarEinde;
  vorigeZet: typeof vorigeZet;
  volgendeZet: typeof volgendeZet;
  gaNaarSlag: typeof gaNaarSlag;
} {
  const snapshot = useSyncExternalStore(
    analyseStore.subscribe,
    analyseStore.getSnapshot,
    analyseStore.getSnapshot
  );

  const moment = snapshot.actiefSpel
    ? reconstructAnalyseMoment(
        snapshot.actiefSpel,
        snapshot.replayCursor,
        snapshot.cardPlayTraces,
        snapshot.activeBidIndex,
        snapshot.biddingTraces
      )
    : null;

  return {
    ...snapshot,
    moment,
    laadSpelVoorAnalyse,
    activeerAnalyseNaSpel,
    sluitAnalyse,
    resetAnalyse,
    selecteerBodIndex,
    selecteerTraceOpId,
    setReplayCursor,
    gaNaarBegin,
    gaNaarEinde,
    vorigeZet,
    volgendeZet,
    gaNaarSlag,
  };
}
