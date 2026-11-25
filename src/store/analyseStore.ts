import { useSyncExternalStore } from 'react';
import { Kleur, Rang, type Deal, type Kaart, type Speler } from '../types/cards';
import type { Bid } from '../types/bidding';
import type {
  CardPlayTrace,
  SignalSystem,
  TraceSeatCode,
  TraceSuitSymbol,
} from '../types/cardPlayTracing';
import type {
  CompletedGame,
  CompletedTrick,
  SpelerWindrichting,
} from '../types/gameHistory';
import type {
  Denominatie,
  DoubleDummyResultaat,
} from '../types/double-dummy';
import { bepaalBiedContext } from '../engine/biddingEngine';
import { kiesBiedingMetTrace, type BiddingTrace } from '../engine/bridge/tracing';
import {
  berekenAnalyseDdsSlagenStatus,
  evalueerSpeelbareKaartenMetDds,
  type GespeeldeSlagKaart,
} from '../engine/ddsCardEvaluation';
import {
  berekenDoubleDummySlagen,
  berekenExacteDdsMatrixAsync,
  getGecachteDdsMatrixVoorDeal,
  isDdsEnvironmentSupported,
  isWasmDdsEnabled,
  type ExacteDdsBron,
} from '../engine/double-dummy';
import { KLEUR_SYMBOLEN, RANG_VOLGORDE } from '../ui/bridgeConstants';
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
  exacteDdsMatrix: DoubleDummyResultaat | null;
  isExacteDdsBerekeningBezig: boolean;
  exacteDdsBron: ExacteDdsBron | null;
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

const SPELER_EN_VOLGORDE: readonly Speler[] = ['north', 'east', 'south', 'west'];

const SPELER_EN_TO_SEAT_CODE: Readonly<Record<Speler, TraceSeatCode>> = {
  north: 'N',
  east: 'O',
  south: 'Z',
  west: 'W',
};

const PARTNER_EN: Readonly<Record<Speler, Speler>> = {
  north: 'south',
  south: 'north',
  east: 'west',
  west: 'east',
};

const RANG_KORT_LABEL: Readonly<Record<Rang, string>> = {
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

/**
 * Normaliseert PBN-rang 'T' naar Rang.Tien.
 */
export function normalizeRangPure(rang: Rang | string): Rang {
  return rang === 'T' ? Rang.Tien : (rang as Rang);
}

/**
 * Vergelijkt twee speelkaarten met PBN 'T'-normalisatie.
 */
export function kaartenGelijkPure(a: Kaart, b: Kaart): boolean {
  return (
    a.kleur === b.kleur &&
    normalizeRangPure(a.rang) === normalizeRangPure(b.rang)
  );
}

export function cardKeyPure(kaart: Kaart): string {
  return `${kaart.kleur}-${normalizeRangPure(kaart.rang)}`;
}

function formatTraceKaart(kaart: Kaart): string {
  const normRang = normalizeRangPure(kaart.rang);
  return `${KLEUR_SYMBOLEN[kaart.kleur]}${RANG_KORT_LABEL[normRang] ?? normRang}`;
}

/**
 * Bepaalt de openings-uitkomende speler links van de leider (WBF Law 44C).
 */
// Law 44C: Lead to a Trick
export function getOpeningLeaderPure(
  declarerStr?: string | null,
  geverStr?: string
): Speler {
  const norm = (declarerStr ?? '').toLowerCase();
  let declarer: Speler = 'south';
  if (norm.includes('noord') || norm === 'north' || norm === 'n') {
    declarer = 'north';
  } else if (norm.includes('oost') || norm === 'east' || norm === 'e') {
    declarer = 'east';
  } else if (norm.includes('west') || norm === 'w') {
    declarer = 'west';
  } else if (norm.includes('zuid') || norm === 'south' || norm === 's') {
    declarer = 'south';
  } else {
    const gNorm = (geverStr ?? '').toLowerCase();
    if (gNorm.includes('noord') || gNorm === 'n') declarer = 'north';
    else if (gNorm.includes('oost') || gNorm === 'e') declarer = 'east';
    else if (gNorm.includes('west') || gNorm === 'w') declarer = 'west';
    else declarer = 'south';
  }

  const declIdx = SPELER_EN_VOLGORDE.indexOf(declarer);
  return SPELER_EN_VOLGORDE[(declIdx + 1) % 4];
}

/**
 * Bepaalt de winnaar van een slag conform WBF Law 44 (met PBN 'T'-normalisatie).
 */
// Law 44: Sequence and Procedure of Play
export function determineTrickWinnerPure(
  cardsInTrick: readonly GespeeldeSlagKaart[],
  troef: Denominatie
): Speler {
  if (cardsInTrick.length === 0) return 'north';
  const leadKleur = cardsInTrick[0].kaart.kleur;
  let winningIndex = 0;

  for (let i = 1; i < cardsInTrick.length; i++) {
    const kWin = cardsInTrick[winningIndex].kaart;
    const kCurr = cardsInTrick[i].kaart;

    const isWinTroef = troef !== 'sans_atout' && kWin.kleur === troef;
    const isCurrTroef = troef !== 'sans_atout' && kCurr.kleur === troef;
    const winRankVal = RANG_VOLGORDE[normalizeRangPure(kWin.rang)] ?? 0;
    const currRankVal = RANG_VOLGORDE[normalizeRangPure(kCurr.rang)] ?? 0;

    if (isCurrTroef && !isWinTroef) {
      winningIndex = i;
    } else if (isCurrTroef && isWinTroef) {
      if (currRankVal > winRankVal) {
        winningIndex = i;
      }
    } else if (!isCurrTroef && !isWinTroef) {
      if (kCurr.kleur === leadKleur && kWin.kleur === leadKleur) {
        if (currRankVal > winRankVal) {
          winningIndex = i;
        }
      } else if (kCurr.kleur === leadKleur && kWin.kleur !== leadKleur) {
        winningIndex = i;
      }
    }
  }

  return cardsInTrick[winningIndex].speler;
}

export interface ReconstructReplayStateOptions {
  initialDeal: Deal;
  sequence: readonly GespeeldeSlagKaart[];
  step: number;
  troef: Denominatie;
  openingLeader: Speler;
  declarer: Speler;
}

export interface ReconstructedReplayState {
  step: number;
  resterendeHanden: Deal;
  huidigeSlagKaarten: GespeeldeSlagKaart[];
  leadKleurForNextPlay: Kleur | null;
  spelerAanZet: Speler;
  slagNummer: number;
  zetInSlag: number;
  completedTricksCount: number;
  slagenBehaaldLeider: number;
  slagenBehaaldVerdediging: number;
  slagenStand: { nz: number; ow: number };
  voltooideSlagen: CompletedTrick[];
  slagWinnaar: SpelerWindrichting | null;
  uitkomstSpeler: SpelerWindrichting | null;
}

/**
 * Reconstrueert deterministisch de volledige bordtoestand op exact stap k (0..N).
 * Verwijdert kaarten uitsluitend uit de hand van de speler die de kaart speelde
 * en berekent spelerAanZet strikt met de klok mee / o.b.v. slagwinnaar.
 * Muteert nooit de input (Grondregel B10).
 */
export function reconstructReplayState(
  options: ReconstructReplayStateOptions
): ReconstructedReplayState {
  const {
    initialDeal,
    sequence,
    step,
    troef,
    openingLeader,
    declarer,
  } = options;

  const clampedStep = Math.max(0, Math.min(step, sequence.length));
  const slice = sequence.slice(0, clampedStep);

  const resterendeHanden: Deal = {
    north: [...(initialDeal.north ?? [])],
    east: [...(initialDeal.east ?? [])],
    south: [...(initialDeal.south ?? [])],
    west: [...(initialDeal.west ?? [])],
  };

  for (const move of slice) {
    const hand = resterendeHanden[move.speler];
    const idx = hand.findIndex((k) => kaartenGelijkPure(k, move.kaart));
    if (idx >= 0) {
      hand.splice(idx, 1);
    }
  }

  const completedTricksCount = Math.floor(clampedStep / 4);
  const voltooideSlagen: CompletedTrick[] = [];
  const troefKleur: Kleur | null =
    troef === 'sans_atout' ? null : (troef as Kleur);

  const declarerIsNz = declarer === 'north' || declarer === 'south';
  let slagenBehaaldLeider = 0;
  let slagenBehaaldVerdediging = 0;
  let nz = 0;
  let ow = 0;

  for (let t = 0; t < completedTricksCount; t++) {
    const trickMoves = slice.slice(t * 4, (t + 1) * 4);
    const winSpeler = determineTrickWinnerPure(trickMoves, troef);
    const winNl = SPELER_EN_TO_NL[winSpeler];
    const winIsNz = winSpeler === 'north' || winSpeler === 'south';

    if (winIsNz) nz += 1;
    else ow += 1;

    if (winIsNz === declarerIsNz) slagenBehaaldLeider += 1;
    else slagenBehaaldVerdediging += 1;

    voltooideSlagen.push({
      slagNummer: t + 1,
      uitkomst: SPELER_EN_TO_NL[trickMoves[0].speler],
      leadKleur: trickMoves[0].kaart.kleur,
      troefKleur,
      winnaar: winNl,
      kaarten: trickMoves.map((m) => ({
        speler: SPELER_EN_TO_NL[m.speler],
        kaart: m.kaart,
      })),
    });
  }

  let huidigeSlagKaarten: GespeeldeSlagKaart[] = [];
  if (clampedStep > 0) {
    const rem = clampedStep % 4;
    huidigeSlagKaarten = rem === 0 ? slice.slice(-4) : slice.slice(-rem);
  }

  const isInOpenTrick = clampedStep % 4 !== 0;
  const leadKleurForNextPlay: Kleur | null =
    isInOpenTrick && huidigeSlagKaarten.length > 0
      ? huidigeSlagKaarten[0].kaart.kleur
      : null;

  let spelerAanZet: Speler = openingLeader;
  if (clampedStep === 0) {
    spelerAanZet = openingLeader;
  } else if (isInOpenTrick) {
    const lastPlayer = huidigeSlagKaarten[huidigeSlagKaarten.length - 1].speler;
    const idx = SPELER_EN_VOLGORDE.indexOf(lastPlayer);
    spelerAanZet = SPELER_EN_VOLGORDE[(idx + 1) % 4];
  } else {
    const lastTrick = slice.slice(-4);
    spelerAanZet = determineTrickWinnerPure(lastTrick, troef);
  }

  const slagNummer =
    clampedStep === 0 ? 1 : Math.floor((clampedStep - 1) / 4) + 1;
  const zetInSlag = clampedStep === 0 ? 0 : ((clampedStep - 1) % 4) + 1;
  const slagWinnaar =
    clampedStep > 0 && zetInSlag === 4
      ? voltooideSlagen[completedTricksCount - 1]?.winnaar ?? null
      : null;
  const uitkomstSpeler =
    huidigeSlagKaarten[0] !== undefined
      ? SPELER_EN_TO_NL[huidigeSlagKaarten[0].speler]
      : SPELER_EN_TO_NL[openingLeader];

  return {
    step: clampedStep,
    resterendeHanden,
    huidigeSlagKaarten,
    leadKleurForNextPlay,
    spelerAanZet,
    slagNummer,
    zetInSlag,
    completedTricksCount,
    slagenBehaaldLeider,
    slagenBehaaldVerdediging,
    slagenStand: { nz, ow },
    voltooideSlagen,
    slagWinnaar,
    uitkomstSpeler,
  };
}

export interface ApplyReplayVariantMoveOptions {
  initialDeal: Deal;
  sequence: readonly GespeeldeSlagKaart[];
  traces: readonly CardPlayTrace[];
  step: number;
  clickedSeat: Speler;
  kaart: Kaart;
  troef: Denominatie;
  openingLeader: Speler;
  declarer: Speler;
  contractString?: string;
  signalSystem?: SignalSystem;
  isAlreadyBranch?: boolean;
}

export type ApplyReplayVariantMoveResult =
  | {
      accepted: false;
      reason: 'WRONG_SEAT' | 'CARD_NOT_IN_HAND' | 'MUST_FOLLOW_SUIT';
    }
  | {
      accepted: true;
      isBranch: boolean;
      sequence: GespeeldeSlagKaart[];
      traces: CardPlayTrace[];
      nextStep: number;
    };

/**
 * Verwerkt een kaartklik tijdens replay/analyse met strikte controle op:
 * 1) clickedSeat === spelerAanZet
 * 2) kaart aanwezig in resterendeHanden[clickedSeat]
 * 3) WBF Law 44 kleur bekennen
 * 4) Truncatie van sequence & traces op 0..step-1 bij aftakking + DDS-evaluatie
 */
export function applyReplayVariantMove(
  options: ApplyReplayVariantMoveOptions
): ApplyReplayVariantMoveResult {
  const {
    initialDeal,
    sequence,
    traces,
    step,
    clickedSeat,
    kaart,
    troef,
    openingLeader,
    declarer,
    contractString = '-',
    signalSystem = 'STANDARD_HIGH_LOW',
    isAlreadyBranch = false,
  } = options;

  const stateBefore = reconstructReplayState({
    initialDeal,
    sequence,
    step,
    troef,
    openingLeader,
    declarer,
  });

  if (clickedSeat !== stateBefore.spelerAanZet) {
    return { accepted: false, reason: 'WRONG_SEAT' };
  }

  const hand = stateBefore.resterendeHanden[clickedSeat];
  const ownedCard = hand.find((k) => kaartenGelijkPure(k, kaart));
  if (!ownedCard) {
    return { accepted: false, reason: 'CARD_NOT_IN_HAND' };
  }

  const leadKleur = stateBefore.leadKleurForNextPlay;
  // Law 44C/44D: kleur bekennen is verplicht zolang speler de gevraagde kleur bezit
  const heeftLeadKleur =
    leadKleur !== null && hand.some((k) => k.kleur === leadKleur);
  if (heeftLeadKleur && ownedCard.kleur !== leadKleur) {
    return { accepted: false, reason: 'MUST_FOLLOW_SUIT' };
  }

  const clampedStep = stateBefore.step;
  const origMoveAtStep = sequence[clampedStep];
  const matchesExistingMove =
    !isAlreadyBranch &&
    Boolean(origMoveAtStep) &&
    origMoveAtStep.speler === clickedSeat &&
    kaartenGelijkPure(origMoveAtStep.kaart, ownedCard);

  if (matchesExistingMove) {
    return {
      accepted: true,
      isBranch: false,
      sequence: [...sequence],
      traces: [...traces],
      nextStep: clampedStep + 1,
    };
  }

  // Trunceer strikt naar 0..step-1 en voeg de gekozen kaart op index step toe
  const nextSequence: GespeeldeSlagKaart[] = [
    ...sequence.slice(0, clampedStep),
    { speler: clickedSeat, kaart: ownedCard },
  ];

  const openTrickBefore =
    clampedStep % 4 === 0 ? [] : stateBefore.huidigeSlagKaarten;

  const ddsStatus = berekenAnalyseDdsSlagenStatus({
    actieveDeal: initialDeal,
    displayDeal: stateBefore.resterendeHanden,
    troef,
    declarer,
    reedsBehaaldLeider: stateBefore.slagenBehaaldLeider,
    reedsBehaaldVerdediging: stateBefore.slagenBehaaldVerdediging,
    currentTrickCards: openTrickBefore,
    leadKleur,
    spelerAanZet: stateBefore.spelerAanZet,
  });

  const ddsEval = evalueerSpeelbareKaartenMetDds({
    deal: stateBefore.resterendeHanden,
    troef,
    spelerAanZet: clickedSeat,
    leadKleur,
    huidigeSlag: openTrickBefore,
    reedsBehaaldLeider: stateBefore.slagenBehaaldLeider,
    declarer,
    nogTeGaanBaseline: ddsStatus.nogTeGaanDds,
  });

  const trickNumber = Math.floor(clampedStep / 4) + 1;
  const playIndexInTrick = (clampedStep % 4) + 1;
  const seatCode = SPELER_EN_TO_SEAT_CODE[clickedSeat];
  const isForced = ddsEval.legaleKaarten.length <= 1;
  const chosenStr = formatTraceKaart(ownedCard);
  const ddsOptimalCards = ddsEval.evaluaties
    .filter((e) => e.isLegaal && e.isOptimaal)
    .map((e) => formatTraceKaart(e.kaart));

  const dummySeat = PARTNER_EN[declarer];
  const role =
    clickedSeat === declarer
      ? 'DECLARER'
      : clickedSeat === dummySeat
        ? 'DUMMY'
        : playIndexInTrick === 1
          ? 'DEFENDER_LHO'
          : 'DEFENDER_RHO';
  const dutchRole =
    clickedSeat === declarer
      ? 'leider'
      : clickedSeat === dummySeat
        ? 'dummy'
        : playIndexInTrick === 1
          ? 'uitkomst'
          : playIndexInTrick === 2
            ? '2e_hand'
            : playIndexInTrick === 3
              ? '3e_hand'
              : '4e_hand';

  const trumpSuitSymbol: TraceSuitSymbol | null =
    troef === 'sans_atout'
      ? null
      : (KLEUR_SYMBOLEN[troef as Kleur] as TraceSuitSymbol);
  const ledSuitSymbol: TraceSuitSymbol | null = leadKleur
    ? (KLEUR_SYMBOLEN[leadKleur] as TraceSuitSymbol)
    : null;

  const chosenEval = ddsEval.evaluaties.find((e) =>
    kaartenGelijkPure(e.kaart, ownedCard)
  );

  const newTrace: CardPlayTrace = {
    id: `T${trickNumber}-P${playIndexInTrick}-${seatCode}-var`,
    chosenCard: chosenStr,
    decisionSource: isForced ? 'FORCED_SINGLE_CARD' : 'DDS_SIMULATION',
    matchedRuleId: isForced ? 'SYS_FORCED_SINGLE_CARD' : 'SOLVER_DDS_OPTIMAL',
    signalMeaning: 'NONE',
    context: {
      trickNumber,
      playIndexInTrick,
      seat: seatCode,
      role,
      dutchRole,
      contract: contractString,
      trumpSuit: trumpSuitSymbol,
      ledSuit: ledSuitSymbol,
      activeSignalSystem: signalSystem,
    },
    candidates: ddsEval.evaluaties
      .filter((e) => e.isLegaal)
      .map((e) => ({
        card: formatTraceKaart(e.kaart),
        score: e.isOptimaal ? 100 : Math.max(10, 100 + e.slagenVerschil * 15),
        expectedTricks: e.slagen,
        ruleId: isForced ? 'SYS_FORCED_SINGLE_CARD' : 'SOLVER_DDS_OPTIMAL',
        reason: e.tooltip,
      })),
    ddsOptimalCards,
    notes: chosenEval
      ? [`Variant-zet geëvalueerd met DDS: ${chosenEval.tooltip}`]
      : undefined,
    trainerExplanation: `Gekozen variantzet ${chosenStr} door ${SPELER_EN_TO_NL[clickedSeat]} (${chosenEval?.tooltip ?? 'DDS geëvalueerd'}).`,
    developerSummary: `${seatCode} -> ${chosenStr} [${isForced ? 'SYS_FORCED_SINGLE_CARD' : 'SOLVER_DDS_OPTIMAL'}]`,
  };

  const nextTraces = [...traces.slice(0, clampedStep), newTrace];

  return {
    accepted: true,
    isBranch: true,
    sequence: nextSequence,
    traces: nextTraces,
    nextStep: nextSequence.length,
  };
}

let state: AnalyseState = {
  isAnalyseActief: false,
  actiefSpelId: null,
  actiefSpel: null,
  biddingTraces: [],
  cardPlayTraces: [],
  activeBidIndex: null,
  replayCursor: 0,
  maxSteps: 0,
  exacteDdsMatrix: null,
  isExacteDdsBerekeningBezig: false,
  exacteDdsBron: null,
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
    const rawHand = game.deal?.[spelerEn] ?? [];
    const hand = rawHand.map((k) => ({
      ...k,
      rang: normalizeRangPure(k.rang),
    }));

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
  const resterendeHanden: Deal = {
    north: [...(game.deal?.north ?? [])],
    east: [...(game.deal?.east ?? [])],
    south: [...(game.deal?.south ?? [])],
    west: [...(game.deal?.west ?? [])],
  };

  // Verwijder uitsluitend uit de hand van de speler die de kaart speelde (met 'T'-normalisatie)
  for (const move of playedSlice) {
    const hand = resterendeHanden[move.speler];
    const idx = hand.findIndex((k) => kaartenGelijkPure(k, move.kaart));
    if (idx >= 0) {
      hand.splice(idx, 1);
    }
  }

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

  const cachedDds = getGecachteDdsMatrixVoorDeal(game.deal);
  let initialDdsMatrix: DoubleDummyResultaat | null = cachedDds ?? null;
  if (!initialDdsMatrix) {
    try {
      initialDdsMatrix = berekenDoubleDummySlagen(game.deal);
    } catch {
      initialDdsMatrix = null;
    }
  }

  const shouldCalculateAsyncWasm =
    !cachedDds && isDdsEnvironmentSupported() && isWasmDdsEnabled();

  state = {
    isAnalyseActief: true,
    actiefSpelId: game.id,
    actiefSpel: game,
    biddingTraces,
    cardPlayTraces,
    activeBidIndex: biddingTraces.length > 0 ? 0 : null,
    replayCursor: targetCursor,
    maxSteps,
    exacteDdsMatrix: initialDdsMatrix,
    isExacteDdsBerekeningBezig: shouldCalculateAsyncWasm,
    exacteDdsBron: cachedDds ? 'cache' : 'ts-fallback',
  };
  emitChange();

  if (shouldCalculateAsyncWasm) {
    const targetGameId = game.id;
    void berekenExacteDdsMatrixAsync(game.deal).then((res) => {
      if (state.actiefSpelId === targetGameId) {
        state = {
          ...state,
          exacteDdsMatrix: res.matrix,
          isExacteDdsBerekeningBezig: false,
          exacteDdsBron: res.bron,
        };
        emitChange();
      }
    });
  }
}

export function activeerAnalyseNaSpel(game: CompletedGame): void {
  laadSpelVoorAnalyse(game, { cursor: 0 });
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
    exacteDdsMatrix: null,
    isExacteDdsBerekeningBezig: false,
    exacteDdsBron: null,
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
