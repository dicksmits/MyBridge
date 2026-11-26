import { useState, useMemo, useEffect, type ReactElement } from 'react';
import type { Deal, Hand, Kaart, Speler } from '../types/cards';
import { Kleur } from '../types/cards';
import { getBoardInfo } from '../engine/dealer';
import {
  maakStandaardDeck,
  createDealWithAudit,
  type DealAudit,
} from '../engine/shuffle';
import { HandView } from './HandView';
import { BiddingBox } from './components/BiddingBox';
import { BiddingTracePanel } from './components/BiddingTracePanel';
import { AnalyseSidebar } from './components/AnalyseSidebar';
import type { TrickPlaySelection } from './components/AnalyseTrickTable';
import { Card as CardComponent } from './Card';
import type { Bid } from '../types/bidding';
import {
  kiesBiedingMetTrace,
  type BiddingTrace,
} from '../engine/bridge/tracing';
import { bepaalBiedContext } from '../engine/biddingEngine';
import { useDevBiddingTraceEnabled } from '../utils/devMode';
import {
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  RotateCcw,
  Layers,
  History,
  BarChart2,
  Download,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Undo2,
  Sparkles,
  Terminal,
} from 'lucide-react';
import { useTranslation } from '../i18n';
import { formatKaart, formatWindrichting } from '../i18n/bridgeFormat';
import {
  berekenSpeelplanTraceOverzicht,
  type SpeelplanTraceOverzicht,
} from '../engine/ai/planVanAanpak';
import type { GespeeldeSlagInfo } from '../engine/ai/playPipeline';
import { useGameHistory } from '../store/gameHistoryStore';
import {
  useAnalyse,
  setReplayCursor,
  gaNaarSlag,
  selecteerBodIndex,
  selecteerTraceOpId,
  determineTrickWinnerPure,
  getOpeningLeaderPure,
  reconstructReplayState,
  applyReplayVariantMove,
  cardKeyPure,
  type AnalyseMoment,
} from '../store/analyseStore';
import type { CardPlayTrace } from '../types/cardPlayTracing';
import type { Vulnerability } from '../types/dealer';
import type {
  Denominatie,
  DoubleDummyResultaat,
} from '../types/double-dummy';
import {
  berekenDoubleDummySlagen,
  berekenExacteDdsMatrixAsync,
  converteerDealNaarPbn,
  getGecachteDdsMatrixVoorDeal,
  isDdsEnvironmentSupported,
  isWasmDdsEnabled,
} from '../engine/double-dummy';
import {
  bepaalOptimaalContract,
  formatParOptimumSamenvatting,
  formatPartijOptimumSamenvatting,
} from '../engine/ddsOptimalContract';
import { exportCompletedGameNaarPbn } from '../engine/pbn';
import type { CompletedGame, SpelerWindrichting } from '../types/gameHistory';
import {
  berekenAnalyseDdsSlagenStatus,
  controleerDdsVerdedigerInvariant,
  evalueerSpeelbareKaartenMetDds,
  type DdsKaartEvaluatie,
  type DdsVerdedigerInvariantResultaat,
  type GespeeldeSlagKaart,
} from '../engine/ddsCardEvaluation';
import {
  type AnalyseSidebarModus,
  type KaartSetOptie,
} from '../utils/playerPreferences';
import { userPreferencesStore } from '../stores/userPreferencesStore';
import { isFourColorDeck } from '../utils/suitColors';

interface DealState {
  north: Hand;
  east: Hand;
  south: Hand;
  west: Hand;
  audit: DealAudit;
}

export interface BoardTableProps {
  initialDeal?: Deal;
  initialBoard?: number;
  initialAnalyseModus?: AnalyseSidebarModus;
}

const PARTNER_NL: Readonly<Record<SpelerWindrichting, SpelerWindrichting>> = {
  Noord: 'Zuid',
  Zuid: 'Noord',
  Oost: 'West',
  West: 'Oost',
};

const SPELER_EN_NAAR_NL: Readonly<Record<Speler, SpelerWindrichting>> = {
  north: 'Noord',
  east: 'Oost',
  south: 'Zuid',
  west: 'West',
};

function deelNieuweKaarten(): DealState {
  const deck = maakStandaardDeck();
  const { deal, audit } = createDealWithAudit(deck);

  return {
    north: deal.slice(0, 13),
    east: deal.slice(13, 26),
    south: deal.slice(26, 39),
    west: deal.slice(39, 52),
    audit,
  };
}

export function BoardTable({
  initialDeal,
  initialBoard,
  initialAnalyseModus,
}: BoardTableProps = {}): ReactElement {
  const { t, taal } = useTranslation();
  const { games, activeGameId, activeGame, setActiveGameId } = useGameHistory();
  const analyse = useAnalyse();

  const [preferences, setPreferences] = useState(() => {
    const stored = userPreferencesStore.haalVoorkeurenOp();
    return initialAnalyseModus
      ? { ...stored, analyseModus: initialAnalyseModus }
      : stored;
  });

  useEffect(() => {
    return userPreferencesStore.abonneer(() => {
      const stored = userPreferencesStore.haalVoorkeurenOp();
      setPreferences(
        initialAnalyseModus
          ? { ...stored, analyseModus: initialAnalyseModus }
          : stored
      );
    });
  }, [initialAnalyseModus]);

  const kaartSet: KaartSetOptie = preferences.kaartSet ?? 'set1-2color';
  const fourColorActive = isFourColorDeck(kaartSet);

  const [boardNumber, setBoardNumber] = useState<number>(initialBoard ?? 1);
  const [dealState, setDealState] = useState<DealState>(() => {
    if (initialDeal) {
      return {
        north: initialDeal.north,
        east: initialDeal.east,
        south: initialDeal.south,
        west: initialDeal.west,
        audit: {
          timestamp: new Date().toISOString(),
          algorithm: 'PBN 2.1 Import',
          seed: 'imported-pbn-seed',
          verificationHash: 'pbn-verified',
          legalReference: 'WBF Law 6E4',
        },
      };
    }
    return deelNieuweKaarten();
  });

  const [geselecteerdeKaart, setGeselecteerdeKaart] = useState<Kaart | null>(null);
  const [hoveredKaart, setHoveredKaart] = useState<Kaart | null>(null);
  const [biedHistorie, setBiedHistorie] = useState<Bid[]>([]);
  const [mobieleSectieTab, setMobieleSectieTab] = useState<'tafel' | 'dds' | 'biedverloop'>(
    'tafel'
  );

  // Naspeel & alternatieve takken state
  const [branchReplayStep, setBranchReplayStep] = useState<number>(0);
  const [isAutoPlaying, setIsAutoPlaying] = useState<boolean>(false);
  const [customPlayedCards, setCustomPlayedCards] = useState<GespeeldeSlagKaart[] | null>(
    null
  );
  const [customCardPlayTraces, setCustomCardPlayTraces] = useState<CardPlayTrace[] | null>(
    null
  );

  // Gebruik analyseStore cursor wanneer een spel uit historie actief is (zonder custom tak)
  const isSyncedWithAnalyseStore =
    customPlayedCards === null &&
    Boolean(activeGame) &&
    analyse.actiefSpelId === activeGame?.id;

  const currentReplayStep = isSyncedWithAnalyseStore
    ? analyse.replayCursor
    : branchReplayStep;

  const updateReplayStep = (next: number | ((prev: number) => number)) => {
    if (isSyncedWithAnalyseStore) {
      const target = typeof next === 'function' ? next(analyse.replayCursor) : next;
      setReplayCursor(target);
    } else {
      setBranchReplayStep(next);
    }
  };

  const analyseModus: AnalyseSidebarModus = preferences.analyseModus ?? 'speler';

  const handleToggleSidebarMode = (newMode: AnalyseSidebarModus) => {
    const nextPrefs = { ...preferences, analyseModus: newMode };
    setPreferences(nextPrefs);
    userPreferencesStore.werkVoorkeurenBij({ analyseModus: newMode });
  };

  const boardInfo = useMemo(() => getBoardInfo(boardNumber), [boardNumber]);

  const dealerVolledig = useMemo<SpelerWindrichting>(() => {
    return {
      N: 'Noord' as const,
      E: 'Oost' as const,
      S: 'Zuid' as const,
      W: 'West' as const,
    }[boardInfo.dealer];
  }, [boardInfo.dealer]);

  const kwetsbaarheidTekst = t(
    `speeltafel.kwetsbaarheid${boardInfo.vulnerability}`
  );

  const isNsKwetsbaar =
    boardInfo.vulnerability === 'NS' || boardInfo.vulnerability === 'All';
  const isOwKwetsbaar =
    boardInfo.vulnerability === 'EW' || boardInfo.vulnerability === 'All';

  const aanDeBeurt = useMemo<SpelerWindrichting>(() => {
    const volgorde: SpelerWindrichting[] = ['Noord', 'Oost', 'Zuid', 'West'];
    const startIdx = volgorde.indexOf(dealerVolledig);
    const huidigeIdx = (startIdx + biedHistorie.length) % 4;
    return volgorde[huidigeIdx];
  }, [dealerVolledig, biedHistorie.length]);

  const origFlatCards = useMemo<GespeeldeSlagKaart[]>(() => {
    if (!activeGame?.slagen) return [];
    const list: GespeeldeSlagKaart[] = [];
    for (const s of activeGame.slagen) {
      for (const k of s.kaarten) {
        const spelerKey: Speler =
          k.speler === 'Noord'
            ? 'north'
            : k.speler === 'Oost'
            ? 'east'
            : k.speler === 'Zuid'
            ? 'south'
            : 'west';
        list.push({ speler: spelerKey, kaart: k.kaart });
      }
    }
    return list;
  }, [activeGame]);

  const maxReplaySteps =
    customPlayedCards !== null ? customPlayedCards.length : origFlatCards.length;

  const activePlayedSequence = useMemo<GespeeldeSlagKaart[]>(() => {
    const full = customPlayedCards !== null ? customPlayedCards : origFlatCards;
    return full.slice(0, currentReplayStep);
  }, [customPlayedCards, origFlatCards, currentReplayStep]);

  // Automatisch naspelen
  useEffect(() => {
    if (!isAutoPlaying) return;
    const interval = setInterval(() => {
      if (isSyncedWithAnalyseStore) {
        if (analyse.replayCursor >= maxReplaySteps) {
          setIsAutoPlaying(false);
        } else {
          setReplayCursor(analyse.replayCursor + 1);
        }
      } else {
        setBranchReplayStep((prev) => {
          if (prev >= maxReplaySteps) {
            setIsAutoPlaying(false);
            return prev;
          }
          return prev + 1;
        });
      }
    }, 1200);
    return () => clearInterval(interval);
  }, [isAutoPlaying, isSyncedWithAnalyseStore, analyse.replayCursor, maxReplaySteps]);

  // Pijltjestoetsen (ArrowLeft / ArrowRight) voor snel naspelen
  useEffect(() => {
    if (maxReplaySteps === 0) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName ?? '';
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setIsAutoPlaying(false);
        if (isSyncedWithAnalyseStore) {
          setReplayCursor(Math.max(0, analyse.replayCursor - 1));
        } else {
          setBranchReplayStep((prev) => Math.max(0, prev - 1));
        }
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setIsAutoPlaying(false);
        if (isSyncedWithAnalyseStore) {
          setReplayCursor(Math.min(maxReplaySteps, analyse.replayCursor + 1));
        } else {
          setBranchReplayStep((prev) => Math.min(maxReplaySteps, prev + 1));
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [maxReplaySteps, isSyncedWithAnalyseStore, analyse.replayCursor]);

  const actieveDeal: Deal = useMemo(() => {
    if (activeGame) {
      return {
        north: activeGame.deal.north,
        east: activeGame.deal.east,
        south: activeGame.deal.south,
        west: activeGame.deal.west,
      };
    }
    return {
      north: dealState.north,
      east: dealState.east,
      south: dealState.south,
      west: dealState.west,
    };
  }, [activeGame, dealState]);

  const contractMeta = useMemo(() => {
    const suitRaw = activeGame?.contract?.suit?.toLowerCase();
    let troefDenom: Denominatie = 'sans_atout';
    if (suitRaw === 'spades' || suitRaw === 'schoppen' || suitRaw === 's')
      troefDenom = Kleur.Schoppen;
    else if (suitRaw === 'hearts' || suitRaw === 'harten' || suitRaw === 'h')
      troefDenom = Kleur.Harten;
    else if (suitRaw === 'diamonds' || suitRaw === 'ruiten' || suitRaw === 'd')
      troefDenom = Kleur.Ruiten;
    else if (suitRaw === 'clubs' || suitRaw === 'klaveren' || suitRaw === 'c')
      troefDenom = Kleur.Klaveren;

    let declarerKey: Speler = 'south';
    if (activeGame?.contract?.declarer) {
      declarerKey = activeGame.contract.declarer;
    } else if (activeGame?.leider) {
      const leiderMap: Record<SpelerWindrichting, Speler> = {
        Noord: 'north',
        Oost: 'east',
        Zuid: 'south',
        West: 'west',
      };
      declarerKey = leiderMap[activeGame.leider];
    }

    const contractLevel = activeGame?.contract?.level ?? null;
    const contractDoelSlagen =
      contractLevel !== null && contractLevel >= 1 && contractLevel <= 7
        ? 6 + contractLevel
        : null;

    return {
      troefDenom,
      declarerKey,
      contractLevel,
      contractDoelSlagen,
    };
  }, [activeGame]);

  const openingLeader = useMemo<Speler>(
    () =>
      getOpeningLeaderPure(
        activeGame?.contract?.declarer ??
          activeGame?.leider ??
          contractMeta.declarerKey,
        activeGame?.gever ?? boardInfo.dealer
      ),
    [activeGame, boardInfo.dealer, contractMeta.declarerKey]
  );

  const fullReplaySequence = useMemo<GespeeldeSlagKaart[]>(
    () => (customPlayedCards !== null ? customPlayedCards : origFlatCards),
    [customPlayedCards, origFlatCards]
  );

  const replayState = useMemo(
    () =>
      reconstructReplayState({
        initialDeal: actieveDeal,
        sequence: fullReplaySequence,
        step: currentReplayStep,
        troef: contractMeta.troefDenom,
        openingLeader,
        declarer: contractMeta.declarerKey,
      }),
    [
      actieveDeal,
      fullReplaySequence,
      currentReplayStep,
      contractMeta.troefDenom,
      contractMeta.declarerKey,
      openingLeader,
    ]
  );

  const displayDeal = replayState.resterendeHanden;
  const currentTrickCards = replayState.huidigeSlagKaarten;
  const leadKleur = replayState.leadKleurForNextPlay;
  const spelerAanZet = replayState.spelerAanZet;

  // Leider en Dummy rollen voor actieve partij
  const leiderNl: SpelerWindrichting | null = useMemo(() => {
    if (activeGame?.leider) return activeGame.leider;
    if (activeGame?.contract?.declarer) {
      return SPELER_EN_NAAR_NL[activeGame.contract.declarer];
    }
    return null;
  }, [activeGame]);

  const dummyNl: SpelerWindrichting | null = useMemo(() => {
    return leiderNl ? PARTNER_NL[leiderNl] : null;
  }, [leiderNl]);

  const getRoleForSeat = (seat: SpelerWindrichting): 'Leider' | 'Dummy' | null => {
    if (leiderNl === seat) return 'Leider';
    if (dummyNl === seat) return 'Dummy';
    return null;
  };

  const handleNieuweDeal = () => {
    setDealState(deelNieuweKaarten());
    setGeselecteerdeKaart(null);
    setBiedHistorie([]);
    setBranchReplayStep(0);
    setCustomPlayedCards(null);
    setCustomCardPlayTraces(null);
  };

  const handleVorigBoard = () => {
    setBoardNumber((prev) => (prev > 1 ? prev - 1 : 32));
    setBiedHistorie([]);
    setBranchReplayStep(0);
    setCustomPlayedCards(null);
    setCustomCardPlayTraces(null);
  };

  const handleVolgendBoard = () => {
    setBoardNumber((prev) => (prev < 32 ? prev + 1 : 1));
    setBiedHistorie([]);
    setBranchReplayStep(0);
    setCustomPlayedCards(null);
    setCustomCardPlayTraces(null);
  };

  const [devBiddingTraceEnabled] = useDevBiddingTraceEnabled();
  const [boardDevBidIndex, setBoardDevBidIndex] = useState<number | null>(null);
  const [isTracePanelOpen, setIsTracePanelOpen] = useState<boolean>(true);
  const isDeveloperTraceZichtbaar =
    devBiddingTraceEnabled &&
    (analyseModus === 'developer' ||
      preferences.inspectieModus === 'developer' ||
      preferences.analyseModus === 'developer');

  const actieveBoardBiedingen: readonly Bid[] = useMemo(() => {
    return activeGame ? activeGame.biedverloop : biedHistorie;
  }, [activeGame, biedHistorie]);

  const actieveBoardBidIndex = useMemo(() => {
    if (activeGame) {
      return isSyncedWithAnalyseStore && analyse.activeBidIndex !== null
        ? analyse.activeBidIndex
        : 0;
    }
    if (boardDevBidIndex !== null && boardDevBidIndex < biedHistorie.length) {
      return boardDevBidIndex;
    }
    return Math.max(0, biedHistorie.length - 1);
  }, [
    activeGame,
    isSyncedWithAnalyseStore,
    analyse.activeBidIndex,
    boardDevBidIndex,
    biedHistorie.length,
  ]);

  const actieveBoardTrace = useMemo<BiddingTrace | null>(() => {
    if (!isDeveloperTraceZichtbaar) return null;
    const idx = actieveBoardBidIndex;
    if (activeGame) {
      const opgeslagenTraces = isSyncedWithAnalyseStore
        ? analyse.biddingTraces
        : activeGame.biddingTraces;
      if (opgeslagenTraces && opgeslagenTraces[idx]) {
        return opgeslagenTraces[idx];
      }
    }
    const bod = actieveBoardBiedingen[idx];
    if (bod?.trace) {
      return bod.trace as BiddingTrace;
    }
    const geverNl = activeGame?.gever ?? dealerVolledig;
    const volgordeNl: readonly SpelerWindrichting[] = [
      'Noord',
      'Oost',
      'Zuid',
      'West',
    ];
    const nlToEn: Record<SpelerWindrichting, Speler> = {
      Noord: 'north',
      Oost: 'east',
      Zuid: 'south',
      West: 'west',
    };
    const geverIdx = volgordeNl.indexOf(geverNl);
    const biederNl = volgordeNl[(geverIdx + idx) % 4];
    const spelerEn = bod?.speler ?? nlToEn[biederNl];
    const hand = actieveDeal[spelerEn];
    if (!hand || hand.length === 0) return null;

    const dealerEn = nlToEn[geverNl];
    const context = bepaalBiedContext(actieveBoardBiedingen.slice(0, idx), {
      speler: spelerEn,
      dealer: dealerEn,
    });
    return kiesBiedingMetTrace(hand, context, { dealer: dealerEn }).trace;
  }, [
    isDeveloperTraceZichtbaar,
    actieveBoardBidIndex,
    activeGame,
    isSyncedWithAnalyseStore,
    analyse.biddingTraces,
    actieveBoardBiedingen,
    dealerVolledig,
    actieveDeal,
  ]);

  const speelplanOverzicht = useMemo<SpeelplanTraceOverzicht | null>(() => {
    if (
      !isDeveloperTraceZichtbaar ||
      !activeGame ||
      activeGame.isRondgepast ||
      contractMeta.contractLevel === null
    ) {
      return null;
    }

    const nlToEnSeat: Readonly<Record<SpelerWindrichting, Speler>> = {
      Noord: 'north',
      Oost: 'east',
      Zuid: 'south',
      West: 'west',
    };
    const leiderEn = contractMeta.declarerKey;
    const dummyEn: Speler =
      leiderEn === 'north'
        ? 'south'
        : leiderEn === 'south'
          ? 'north'
          : leiderEn === 'east'
            ? 'west'
            : 'east';
    const isSansAtout = contractMeta.troefDenom === 'sans_atout';
    const troef = isSansAtout
      ? undefined
      : (contractMeta.troefDenom as Kleur);

    const gespeeldeSlagen: GespeeldeSlagInfo[] = replayState.voltooideSlagen.map(
      (slag) => {
        const winnendeKaart =
          slag.kaarten.find((c) => c.speler === slag.winnaar)?.kaart ??
          slag.kaarten[0]?.kaart;
        return {
          winnaar: nlToEnSeat[slag.winnaar],
          winnendeKaart,
          voorgespeeldeKleur: slag.leadKleur,
          troef: slag.troefKleur ?? undefined,
          uitkomer: slag.uitkomst ? nlToEnSeat[slag.uitkomst] : undefined,
          kaarten: slag.kaarten.map((c) => ({
            speler: nlToEnSeat[c.speler],
            kaart: c.kaart,
          })),
        };
      }
    );

    return berekenSpeelplanTraceOverzicht({
      contract: {
        niveau: contractMeta.contractLevel,
        kleur: troef,
        isSansAtout,
        leider: leiderEn,
        gedoubleerd:
          Boolean(activeGame.contract?.isDouble) ||
          Boolean(activeGame.contract?.isRedouble),
      },
      leiderHand: replayState.resterendeHanden[leiderEn] ?? [],
      dummyHand: replayState.resterendeHanden[dummyEn] ?? [],
      dummyPositie: dummyEn,
      gespeeldeSlagen,
      gespeeldeKaarten: replayState.huidigeSlagKaarten.map((x) => x.kaart),
      reedsBehaaldeSlagen: replayState.slagenBehaaldLeider,
      uitkomstKleur: fullReplaySequence[0]?.kaart.kleur,
    });
  }, [
    isDeveloperTraceZichtbaar,
    activeGame,
    contractMeta.contractLevel,
    contractMeta.declarerKey,
    contractMeta.troefDenom,
    replayState.voltooideSlagen,
    replayState.resterendeHanden,
    replayState.huidigeSlagKaarten,
    replayState.slagenBehaaldLeider,
    fullReplaySequence,
  ]);

  const handleDoeBod = (bod: Bid) => {
    setBoardDevBidIndex(null);
    setBiedHistorie((prev) => [...prev, bod]);
  };

  const handleResetVeiling = () => {
    setBoardDevBidIndex(null);
    setBiedHistorie([]);
  };

  const handleExporteerPbn = () => {
    let targetGame: CompletedGame;
    if (activeGame) {
      targetGame = activeGame;
    } else {
      targetGame = {
        id: `vrij-board-${boardNumber}`,
        timestamp: Date.now(),
        boardNumber,
        gever: dealerVolledig,
        vulnerability: boardInfo.vulnerability,
        contract: null,
        contractString: '-',
        leider: null,
        tricksMade: 0,
        score: 0,
        isRondgepast: false,
        deal: {
          north: dealState.north,
          east: dealState.east,
          south: dealState.south,
          west: dealState.west,
        },
        biedverloop: biedHistorie,
        slagen: [],
      };
    }

    const pbnTekst = exportCompletedGameNaarPbn(targetGame);
    const bestandsnaam = `mybridge-board-${targetGame.boardNumber ?? boardNumber}.pbn`;
    const blob = new Blob([pbnTekst], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = bestandsnaam;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleKaartKlikNaspeel = (kaart: Kaart, clickedSeat: Speler) => {
    const baseTraces =
      customPlayedCards !== null
        ? (customCardPlayTraces ?? [])
        : analyse.cardPlayTraces.length > 0
          ? analyse.cardPlayTraces
          : (activeGame?.cardPlayTraces ?? []);

    const result = applyReplayVariantMove({
      initialDeal: actieveDeal,
      sequence: fullReplaySequence,
      traces: baseTraces,
      step: currentReplayStep,
      clickedSeat,
      kaart,
      troef: contractMeta.troefDenom,
      openingLeader,
      declarer: contractMeta.declarerKey,
      contractString: activeGame?.contractString ?? '-',
      signalSystem: preferences.signalSystem ?? 'STANDARD_HIGH_LOW',
      isAlreadyBranch: customPlayedCards !== null,
    });

    if (!result.accepted) {
      return;
    }

    setIsAutoPlaying(false);
    if (result.isBranch) {
      setCustomPlayedCards(result.sequence);
      setCustomCardPlayTraces(result.traces);
      setBranchReplayStep(result.nextStep);
    } else {
      updateReplayStep(result.nextStep);
    }
    setGeselecteerdeKaart(kaart);
  };

  const handleResetAlternativeBranch = () => {
    setCustomPlayedCards(null);
    setCustomCardPlayTraces(null);
    setBranchReplayStep(0);
    setGeselecteerdeKaart(null);
    if (activeGame && analyse.actiefSpelId === activeGame.id) {
      setReplayCursor(0);
    }
  };

  const handleSelectTrickPlay = (selection: TrickPlaySelection) => {
    setIsAutoPlaying(false);
    if (customPlayedCards !== null) {
      const targetStep = (selection.slagNummer - 1) * 4 + selection.zetInSlag;
      setBranchReplayStep(Math.max(0, Math.min(targetStep, customPlayedCards.length)));
      return;
    }
    setCustomPlayedCards(null);
    setCustomCardPlayTraces(null);
    if (selection.traceId) {
      selecteerTraceOpId(selection.traceId);
    } else {
      gaNaarSlag(selection.slagNummer, selection.zetInSlag);
    }
  };

  const actieveKwetsbaarheid: Vulnerability = useMemo(() => {
    if (activeGame) {
      return activeGame.vulnerability;
    }
    return boardInfo.vulnerability;
  }, [activeGame, boardInfo.vulnerability]);

  const actieveDealPbn = useMemo(() => {
    try {
      return converteerDealNaarPbn(actieveDeal);
    } catch {
      return '';
    }
  }, [actieveDeal]);

  const [asyncDdsState, setAsyncDdsState] = useState<{
    pbn: string;
    matrix: DoubleDummyResultaat | null;
    isCalculating: boolean;
  }>({
    pbn: '',
    matrix: null,
    isCalculating: false,
  });

  useEffect(() => {
    if (!actieveDealPbn) return;

    const cached = getGecachteDdsMatrixVoorDeal(actieveDeal);
    if (cached) {
      setAsyncDdsState({
        pbn: actieveDealPbn,
        matrix: cached,
        isCalculating: false,
      });
      return;
    }

    if (!isDdsEnvironmentSupported() || !isWasmDdsEnabled()) {
      setAsyncDdsState({
        pbn: actieveDealPbn,
        matrix: null,
        isCalculating: false,
      });
      return;
    }

    let cancelled = false;
    setAsyncDdsState({
      pbn: actieveDealPbn,
      matrix: null,
      isCalculating: true,
    });

    void berekenExacteDdsMatrixAsync(actieveDeal).then((res) => {
      if (!cancelled) {
        setAsyncDdsState({
          pbn: actieveDealPbn,
          matrix: res.matrix,
          isCalculating: false,
        });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [actieveDeal, actieveDealPbn]);

  const baselineDdsMatrix = useMemo(() => {
    try {
      return berekenDoubleDummySlagen(actieveDeal);
    } catch {
      return null;
    }
  }, [actieveDeal]);

  const ddsMatrix = useMemo(() => {
    if (
      asyncDdsState.pbn === actieveDealPbn &&
      asyncDdsState.matrix !== null
    ) {
      return asyncDdsState.matrix;
    }
    if (isSyncedWithAnalyseStore && analyse.exacteDdsMatrix) {
      return analyse.exacteDdsMatrix;
    }
    return baselineDdsMatrix;
  }, [
    asyncDdsState,
    actieveDealPbn,
    isSyncedWithAnalyseStore,
    analyse.exacteDdsMatrix,
    baselineDdsMatrix,
  ]);

  const isExacteDdsBezig =
    (asyncDdsState.pbn === actieveDealPbn && asyncDdsState.isCalculating) ||
    (isSyncedWithAnalyseStore && analyse.isExacteDdsBerekeningBezig);

  const optimaalResultaat = useMemo(() => {
    if (!ddsMatrix) return null;
    try {
      return bepaalOptimaalContract(ddsMatrix, actieveKwetsbaarheid);
    } catch {
      return null;
    }
  }, [ddsMatrix, actieveKwetsbaarheid]);

  const tricksBehaald = useMemo(() => {
    const completedTricksCount = Math.floor(activePlayedSequence.length / 4);
    const declarerIsNz =
      contractMeta.declarerKey === 'north' ||
      contractMeta.declarerKey === 'south';
    let leider = 0;
    let verdediging = 0;

    if (
      customPlayedCards === null &&
      activeGame?.slagen &&
      activeGame.slagen.length >= completedTricksCount
    ) {
      for (let i = 0; i < completedTricksCount; i++) {
        const winNl = activeGame.slagen[i].winnaar;
        const winIsNz = winNl === 'Noord' || winNl === 'Zuid';
        if (winIsNz === declarerIsNz) leider += 1;
        else verdediging += 1;
      }
      return { leider, verdediging };
    }

    for (let t = 0; t < completedTricksCount; t++) {
      const slice = activePlayedSequence.slice(t * 4, (t + 1) * 4);
      const winKey = determineTrickWinnerPure(slice, contractMeta.troefDenom);
      const winIsNz = winKey === 'north' || winKey === 'south';
      if (winIsNz === declarerIsNz) leider += 1;
      else verdediging += 1;
    }

    return { leider, verdediging };
  }, [activePlayedSequence, customPlayedCards, activeGame, contractMeta]);

  const ddsSlagenStatus = useMemo(() => {
    if (!activeGame || activeGame.isRondgepast || !activeGame.contract) {
      return null;
    }
    try {
      return berekenAnalyseDdsSlagenStatus({
        actieveDeal,
        displayDeal,
        troef: contractMeta.troefDenom,
        declarer: contractMeta.declarerKey,
        contractLevel: contractMeta.contractLevel,
        reedsBehaaldLeider: tricksBehaald.leider,
        reedsBehaaldVerdediging: tricksBehaald.verdediging,
        currentTrickCards:
          currentTrickCards.length === 4 ? [] : currentTrickCards,
        leadKleur,
        spelerAanZet,
      });
    } catch {
      return null;
    }
  }, [
    activeGame,
    actieveDeal,
    displayDeal,
    contractMeta,
    tricksBehaald,
    currentTrickCards,
    leadKleur,
    spelerAanZet,
  ]);

  const ddsInvariantResultaat = useMemo<DdsVerdedigerInvariantResultaat | null>(() => {
    if (
      !devBiddingTraceEnabled ||
      !activeGame ||
      activeGame.isRondgepast ||
      !activeGame.contract ||
      !ddsSlagenStatus ||
      currentReplayStep <= 0
    ) {
      return null;
    }
    const vorigeMove = fullReplaySequence[currentReplayStep - 1];
    if (!vorigeMove) return null;

    try {
      const prevState = reconstructReplayState({
        initialDeal: actieveDeal,
        sequence: fullReplaySequence,
        step: currentReplayStep - 1,
        troef: contractMeta.troefDenom,
        openingLeader,
        declarer: contractMeta.declarerKey,
      });
      const prevDdsStatus = berekenAnalyseDdsSlagenStatus({
        actieveDeal,
        displayDeal: prevState.resterendeHanden,
        troef: contractMeta.troefDenom,
        declarer: contractMeta.declarerKey,
        contractLevel: contractMeta.contractLevel,
        reedsBehaaldLeider: prevState.slagenBehaaldLeider,
        reedsBehaaldVerdediging: prevState.slagenBehaaldVerdediging,
        currentTrickCards:
          prevState.huidigeSlagKaarten.length === 4
            ? []
            : prevState.huidigeSlagKaarten,
        leadKleur: prevState.leadKleurForNextPlay,
        spelerAanZet: prevState.spelerAanZet,
      });

      return controleerDdsVerdedigerInvariant({
        vorigeTotaalLeider: prevDdsStatus.totaalVerwachtLeider,
        nieuweTotaalLeider: ddsSlagenStatus.totaalVerwachtLeider,
        gespeeldeSpeler: vorigeMove.speler,
        declarer: contractMeta.declarerKey,
        isDevMode: true,
        throwOnViolation: false,
      });
    } catch {
      return null;
    }
  }, [
    devBiddingTraceEnabled,
    activeGame,
    ddsSlagenStatus,
    currentReplayStep,
    fullReplaySequence,
    actieveDeal,
    contractMeta,
    openingLeader,
  ]);

  useEffect(() => {
    if (
      ddsInvariantResultaat &&
      !ddsInvariantResultaat.isGeldig &&
      ddsInvariantResultaat.foutmelding
    ) {
      console.error(`[DDS-Invariant] ${ddsInvariantResultaat.foutmelding}`);
    }
  }, [ddsInvariantResultaat]);

  const kaartEvaluatiesPerSpeler = useMemo<
    Record<Speler, Record<string, DdsKaartEvaluatie>>
  >(() => {
    try {
      const actieveSlagInDeel =
        currentTrickCards.length === 4 ? [] : currentTrickCards;

      const isVolledigeDeal =
        displayDeal.north.length === 13 &&
        displayDeal.east.length === 13 &&
        displayDeal.south.length === 13 &&
        displayDeal.west.length === 13;
      const ddsBasisDeal = ddsSlagenStatus
        ? displayDeal
        : isVolledigeDeal
          ? displayDeal
          : actieveDeal;

      const result: Record<Speler, Record<string, DdsKaartEvaluatie>> = {
        north: {},
        east: {},
        south: {},
        west: {},
      };

      const spelers: readonly Speler[] = ['north', 'east', 'south', 'west'];
      for (const speler of spelers) {
        const remainingHand = displayDeal[speler];
        if (remainingHand.length === 0) {
          result[speler] = {};
          continue;
        }

        const remainingKeys = new Set(remainingHand.map((k) => cardKeyPure(k)));

        const evalResult = evalueerSpeelbareKaartenMetDds({
          deal: ddsBasisDeal,
          troef: contractMeta.troefDenom,
          spelerAanZet: speler,
          leadKleur,
          huidigeSlag: actieveSlagInDeel,
          contractDoelSlagen: contractMeta.contractDoelSlagen ?? undefined,
          reedsBehaaldLeider: tricksBehaald.leider,
          declarer: contractMeta.declarerKey,
          nogTeGaanBaseline: ddsSlagenStatus
            ? ddsSlagenStatus.nogTeGaanDds
            : undefined,
          exactDdsToestaan: speler === spelerAanZet,
        });

        const map: Record<string, DdsKaartEvaluatie> = {};
        for (const ev of evalResult.evaluaties) {
          const key = cardKeyPure(ev.kaart);
          if (remainingKeys.has(key)) {
            map[key] = ev;
          }
        }
        result[speler] = map;
      }

      return result;
    } catch {
      return {
        north: {},
        east: {},
        south: {},
        west: {},
      };
    }
  }, [
    actieveDeal,
    displayDeal,
    contractMeta,
    tricksBehaald.leider,
    ddsSlagenStatus,
    currentTrickCards,
    leadKleur,
    spelerAanZet,
  ]);

  const actieveInspectieKaart = hoveredKaart ?? geselecteerdeKaart;
  const actieveInspectieEvaluatie = useMemo(() => {
    if (!actieveInspectieKaart) return null;
    const key = cardKeyPure(actieveInspectieKaart);
    for (const speler of ['north', 'east', 'south', 'west'] as const) {
      const ev = kaartEvaluatiesPerSpeler[speler]?.[key];
      if (ev) {
        return {
          evaluatie: ev,
          speler: SPELER_EN_NAAR_NL[speler],
        };
      }
    }
    return null;
  }, [actieveInspectieKaart, kaartEvaluatiesPerSpeler]);

  const branchAnalyseMoment: AnalyseMoment | null = useMemo(() => {
    if (customPlayedCards === null) return null;
    const traces = customCardPlayTraces ?? [];
    return {
      replayCursor: currentReplayStep,
      maxSteps: customPlayedCards.length,
      slagNummer: replayState.slagNummer,
      zetInSlag: replayState.zetInSlag,
      resterendeHanden: replayState.resterendeHanden,
      huidigeSlagKaarten: replayState.huidigeSlagKaarten.map((c, idx) => ({
        slagNummer: replayState.slagNummer,
        zetInSlag: idx + 1,
        speler: c.speler,
        spelerNl: SPELER_EN_NAAR_NL[c.speler],
        kaart: c.kaart,
      })),
      uitkomstSpeler: replayState.uitkomstSpeler,
      slagWinnaar: replayState.slagWinnaar,
      slagenStand: replayState.slagenStand,
      actieveCardPlayTrace:
        currentReplayStep > 0 ? (traces[currentReplayStep - 1] ?? null) : null,
      actieveBiddingTrace: analyse.moment?.actieveBiddingTrace ?? null,
    };
  }, [
    customPlayedCards,
    customCardPlayTraces,
    currentReplayStep,
    replayState,
    analyse.moment?.actieveBiddingTrace,
  ]);

  const trickCardForSeat = (seat: Speler): GespeeldeSlagKaart | undefined =>
    currentTrickCards.find((c) => c.speler === seat);

  return (
    <div className="space-y-5">
      {/* Compacte Topbalk voor Scherm "Analysetafel" */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {t('analysetafel.titel')}
          </h1>

          {games.length > 0 && (
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
              <label
                htmlFor="spelhistorie-select"
                className="sr-only"
              >
                {t('analysetafel.spelhistorieLabel')}
              </label>
              <select
                id="spelhistorie-select"
                data-testid="spelhistorie-selector"
                value={activeGameId ?? 'vrij'}
                onChange={(e) => {
                  const val = e.target.value;
                  setActiveGameId(val === 'vrij' ? null : val);
                  setBranchReplayStep(0);
                  setCustomPlayedCards(null);
                  setCustomCardPlayTraces(null);
                  setIsAutoPlaying(false);
                }}
                className="px-3 py-1.5 text-xs font-medium bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 hover:border-slate-400 focus:outline-hidden focus:ring-2 focus:ring-emerald-600 cursor-pointer"
              >
                <option value="vrij">
                  {t('analysetafel.vrijBordOptie', { board: boardNumber })}
                </option>
                {games.map((g, idx) => (
                  <option key={g.id} value={g.id}>
                    {t('analysetafel.spelOptie', {
                      nr: games.length - idx,
                      contract: g.contractString,
                      score: g.score >= 0 ? `+${g.score}` : g.score,
                    })}
                  </option>
                ))}
              </select>
            </div>
          )}

          {!activeGame && (
            <div className="flex items-center border border-slate-300 dark:border-slate-700 rounded-lg overflow-hidden bg-slate-50 dark:bg-slate-800">
              <button
                type="button"
                onClick={handleVorigBoard}
                aria-label={t('analysetafel.vorigBordAria')}
                className="p-1.5 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-3 py-1 text-xs font-semibold font-mono text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-900 border-x border-slate-300 dark:border-slate-700 tabular-nums">
                {t('analysetafel.bordNummer', { board: boardNumber })}
              </span>
              <button
                type="button"
                onClick={handleVolgendBoard}
                aria-label={t('analysetafel.volgendBordAria')}
                className="p-1.5 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {isDeveloperTraceZichtbaar && (
            <button
              type="button"
              data-testid="bidding-and-playplan-trace-btn"
              aria-pressed={isTracePanelOpen}
              onClick={() => {
                setIsTracePanelOpen((prev) => {
                  const next = !prev;
                  if (next && typeof document !== 'undefined') {
                    setTimeout(() => {
                      document
                        .getElementById('boardtable-trace-panel')
                        ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                    }, 50);
                  }
                  return next;
                });
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap border ${
                isTracePanelOpen
                  ? 'bg-amber-500 text-slate-950 border-amber-600'
                  : 'bg-amber-50 dark:bg-amber-950/60 text-amber-950 dark:text-amber-200 border-amber-300 dark:border-amber-700 hover:bg-amber-100 dark:hover:bg-amber-900/60'
              }`}
            >
              <Terminal className="w-3.5 h-3.5" />
              <span>{t('biddingTrace.biedEnSpeelplanKnop')}</span>
            </button>
          )}

          <button
            type="button"
            data-testid={activeGame ? 'export-pbn-btn' : 'export-pbn-btn-free'}
            onClick={handleExporteerPbn}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            title={t('analysetafel.exporteerPbnTitle')}
          >
            <Download className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
            <span>{t('analysetafel.exporteerPbn')}</span>
          </button>

          {activeGame ? (
            <button
              type="button"
              onClick={() => {
                setActiveGameId(null);
                setBranchReplayStep(0);
                setCustomPlayedCards(null);
                setCustomCardPlayTraces(null);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{t('analysetafel.terugNaarVrijBord')}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleNieuweDeal}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{t('analysetafel.deelNieuweKaarten')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Compacte 3-tab sectieswitcher uitsluitend onder 1280px (Tablet Portrait/Landscape & Smartphone) */}
      <div
        data-testid="analysetafel-mobiele-tabs"
        className="xl:hidden grid grid-cols-3 gap-1 p-1 bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 rounded-xl"
      >
        {(
          [
            { id: 'tafel', label: t('analysetafel.tabTafelEnSlagen') },
            { id: 'dds', label: t('analysetafel.tabDdsEnPar') },
            { id: 'biedverloop', label: t('analysetafel.tabBiedverloop') },
          ] as const
        ).map((tab) => {
          const actief = mobieleSectieTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMobieleSectieTab(tab.id)}
              aria-pressed={actief}
              className={`px-2 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap truncate ${
                actief
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-slate-700/70'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Stabiele 2-Koloms Indeling op >= 1280px (xl): Links Tafel + Replay, Rechts vaste 420px Analyse-Sidebar */}
      <div
        data-testid="analyse-layout-grid"
        className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_420px] gap-4 xl:gap-5 items-start"
      >
        {/* LINKERKOLOM: Contractstrook, Vaste Groene Vilt-tafel, Replay & DDS */}
        <div className="min-w-0 space-y-4">
          <div className={`${mobieleSectieTab === 'tafel' ? 'block' : 'hidden xl:block'} space-y-3 sm:space-y-4`}>
          {/* Compacte Contract- & Zuivere DDS Slagenstand-strook */}
          {activeGame && (
            <div className="px-4 py-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl space-y-2 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
                  <span className="font-bold text-sm text-slate-900 dark:text-slate-100">
                    {t('analysetafel.analyseSpel', {
                      contract: activeGame.contractString,
                    })}
                  </span>
                  <span>
                    {t('analysetafel.leiderLabel')}{' '}
                    <strong className="text-slate-900 dark:text-slate-100">
                      {leiderNl
                        ? formatWindrichting(leiderNl, taal, { volledig: true })
                        : '—'}
                    </strong>
                  </span>
                  {dummyNl && (
                    <span>
                      {t('analysetafel.dummyLabel')}{' '}
                      <strong className="text-slate-900 dark:text-slate-100">
                        {formatWindrichting(dummyNl, taal, { volledig: true })}
                      </strong>
                    </span>
                  )}
                </div>

                <div
                  className={`px-3 py-1 rounded-lg font-mono font-bold text-xs tabular-nums border whitespace-nowrap ${
                    activeGame.score >= 0
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                      : 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300'
                  }`}
                >
                  {t('analysetafel.scoreLabel')}{' '}
                  {activeGame.score >= 0
                    ? `+${activeGame.score}`
                    : activeGame.score}
                </div>
              </div>

              {ddsSlagenStatus && (
                <div
                  data-testid="dds-slagentelling-balk"
                  className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums"
                >
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-700 dark:text-slate-300 font-mono">
                    <span>
                      {t('analysetafel.behaaldLabel')}{' '}
                      <strong className="text-slate-900 dark:text-slate-100">
                        {ddsSlagenStatus.reedsBehaaldLeider}
                      </strong>
                    </span>
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                      |
                    </span>
                    <span>
                      {t('analysetafel.nogTeGaanDds')}{' '}
                      <strong className="text-slate-900 dark:text-slate-100">
                        {ddsSlagenStatus.nogTeGaanDds}
                      </strong>
                    </span>
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                      |
                    </span>
                    <span>
                      {t('analysetafel.totaalLabel')}{' '}
                      <strong className="text-slate-900 dark:text-slate-100">
                        {ddsSlagenStatus.totaalVerwachtLeider}
                      </strong>
                    </span>
                  </div>

                  {ddsSlagenStatus.contractResultaatLabel && (
                    <span
                      className={`font-mono font-bold whitespace-nowrap ${
                        (ddsSlagenStatus.contractVerschil ?? 0) >= 0
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : ddsSlagenStatus.contractVerschil === -1
                            ? 'text-orange-700 dark:text-orange-400'
                            : 'text-rose-700 dark:text-rose-400'
                      }`}
                    >
                      {t('analysetafel.contractLabel', {
                        contract: activeGame.contractString,
                      })}{' '}
                      {ddsSlagenStatus.contractResultaatLabel}
                    </span>
                  )}
                  {devBiddingTraceEnabled &&
                    ddsInvariantResultaat &&
                    !ddsInvariantResultaat.isGeldig && (
                      <span
                        data-testid="dds-invariant-waarschuwing"
                        role="alert"
                        className="w-full font-mono text-xs font-semibold text-rose-700 dark:text-rose-400"
                      >
                        {ddsInvariantResultaat.foutmelding}
                      </span>
                    )}
                </div>
              )}
            </div>
          )}

          {/* Groene Vilt-tafel (#0F5132) met kompas-indeling: Noord boven (op 1 rij), West-Slagarena-Oost midden, Zuid onder (op 1 rij) */}
          <div className="relative p-4 sm:p-6 rounded-2xl bg-[#0F5132] border border-[#0b3d26] shadow-md overflow-hidden">
            <div className="relative z-10 space-y-4">
              {/* Noord (bovenaan, kaarten op 1 rij net als op de Speeltafel) */}
              <div
                data-testid="kaartentafel-hand-north"
                className="max-w-3xl mx-auto"
              >
                <HandView
                  hand={displayDeal.north}
                  windrichting="Noord"
                  opEenRij={true}
                  actief={spelerAanZet === 'north'}
                  rolLabel={getRoleForSeat('Noord')}
                  kaartSet={kaartSet}
                  onKaartKlik={(kaart) => handleKaartKlikNaspeel(kaart, 'north')}
                  geselecteerdeKaart={geselecteerdeKaart}
                  kaartEvaluaties={kaartEvaluatiesPerSpeler.north}
                  toonDdsMarkering={spelerAanZet === 'north'}
                  onKaartHover={setHoveredKaart}
                  hoveredKaart={hoveredKaart}
                />
              </div>

              {/* Middenrij: West - Centrale Slagzone & Kompas - Oost */}
              <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_264px_minmax(0,1fr)] gap-3 items-center">
                <div data-testid="kaartentafel-hand-west" className="min-w-0">
                  <HandView
                    hand={displayDeal.west}
                    windrichting="West"
                    actief={spelerAanZet === 'west'}
                    rolLabel={getRoleForSeat('West')}
                    kaartSet={kaartSet}
                    onKaartKlik={(kaart) => handleKaartKlikNaspeel(kaart, 'west')}
                    geselecteerdeKaart={geselecteerdeKaart}
                    kaartEvaluaties={kaartEvaluatiesPerSpeler.west}
                    toonDdsMarkering={spelerAanZet === 'west'}
                    onKaartHover={setHoveredKaart}
                    hoveredKaart={hoveredKaart}
                  />
                </div>

                {/* Centrale Slagzone & Bordkompas met vaste hoogte (h-[256px]) */}
                <div className="flex flex-col items-center justify-center">
                  <div
                    data-testid="actieve-slag-arena"
                    className="w-full max-w-[264px] h-[256px] min-h-[256px] max-h-[256px] p-3 rounded-2xl bg-[#0b3d26]/95 border-2 border-emerald-700/60 shadow-lg text-center text-white flex flex-col justify-between"
                  >
                    <div className="flex items-center justify-between text-[11px] font-mono text-emerald-200 border-b border-emerald-800/80 pb-1.5">
                      <span className="font-bold text-white">
                        {activeGame
                          ? activeGame.contractString
                          : t('analysetafel.bordHash', { board: boardNumber })}
                      </span>
                      <span>
                        {t('analysetafel.geverKort', {
                          gever: formatWindrichting(
                            activeGame ? activeGame.gever : boardInfo.dealer,
                            taal
                          ),
                        })}
                      </span>
                    </div>

                    {/* Altijd 4 ruimtelijke slots (N boven, W links, O/E rechts, Z/S onder) */}
                    <div className="grid grid-cols-3 gap-1.5 items-center justify-items-center my-auto py-1">
                      <div />
                      {/* Noord */}
                      <div
                        data-testid="slag-arena-slot-north"
                        className="flex flex-col items-center justify-center min-h-[72px]"
                      >
                        <span
                          className={`text-[10px] font-mono font-bold px-1.5 py-0.2 rounded mb-0.5 ${
                            !activeGame && isNsKwetsbaar
                              ? 'bg-red-600 text-white'
                              : 'text-emerald-200'
                          }`}
                        >
                          {formatWindrichting('north', taal)}
                        </span>
                        {trickCardForSeat('north') ? (
                          <CardComponent kaart={trickCardForSeat('north')!.kaart} size="md" />
                        ) : (
                          <div className="w-10 h-14 rounded-md border border-emerald-700/50 bg-emerald-950/30" />
                        )}
                      </div>
                      <div />

                      {/* West */}
                      <div
                        data-testid="slag-arena-slot-west"
                        className="flex flex-col items-center justify-center min-h-[72px]"
                      >
                        <span
                          className={`text-[10px] font-mono font-bold px-1.5 py-0.2 rounded mb-0.5 ${
                            !activeGame && isOwKwetsbaar
                              ? 'bg-red-600 text-white'
                              : 'text-emerald-200'
                          }`}
                        >
                          {formatWindrichting('west', taal)}
                        </span>
                        {trickCardForSeat('west') ? (
                          <CardComponent kaart={trickCardForSeat('west')!.kaart} size="md" />
                        ) : (
                          <div className="w-10 h-14 rounded-md border border-emerald-700/50 bg-emerald-950/30" />
                        )}
                      </div>

                      {/* Midden Kompas-badge */}
                      <div className="w-10 h-10 rounded-full bg-emerald-950/80 border border-emerald-700/70 flex items-center justify-center text-[10px] font-mono font-bold text-emerald-200">
                        {activeGame ? `${currentTrickCards.length}/4` : `#${boardNumber}`}
                      </div>

                      {/* Oost */}
                      <div
                        data-testid="slag-arena-slot-east"
                        className="flex flex-col items-center justify-center min-h-[72px]"
                      >
                        <span
                          className={`text-[10px] font-mono font-bold px-1.5 py-0.2 rounded mb-0.5 ${
                            !activeGame && isOwKwetsbaar
                              ? 'bg-red-600 text-white'
                              : 'text-emerald-200'
                          }`}
                        >
                          {formatWindrichting('east', taal)}
                        </span>
                        {trickCardForSeat('east') ? (
                          <CardComponent kaart={trickCardForSeat('east')!.kaart} size="md" />
                        ) : (
                          <div className="w-10 h-14 rounded-md border border-emerald-700/50 bg-emerald-950/30" />
                        )}
                      </div>

                      <div />
                      {/* Zuid */}
                      <div
                        data-testid="slag-arena-slot-south"
                        className="flex flex-col items-center justify-center min-h-[72px]"
                      >
                        {trickCardForSeat('south') ? (
                          <CardComponent kaart={trickCardForSeat('south')!.kaart} size="md" />
                        ) : (
                          <div className="w-10 h-14 rounded-md border border-emerald-700/50 bg-emerald-950/30" />
                        )}
                        <span
                          className={`text-[10px] font-mono font-bold px-1.5 py-0.2 rounded mt-0.5 ${
                            !activeGame && isNsKwetsbaar
                              ? 'bg-red-600 text-white'
                              : 'text-emerald-200'
                          }`}
                        >
                          {formatWindrichting('south', taal)}
                        </span>
                      </div>
                      <div />
                    </div>

                    <div className="text-[10px] text-emerald-100/90 font-medium pt-1 border-t border-emerald-800/80 truncate">
                      {activeGame
                        ? t('analysetafel.aanZet', {
                            speler: formatWindrichting(spelerAanZet, taal, {
                              volledig: true,
                            }),
                          })
                        : kwetsbaarheidTekst}
                    </div>
                  </div>
                </div>

                <div data-testid="kaartentafel-hand-east" className="min-w-0">
                  <HandView
                    hand={displayDeal.east}
                    windrichting="Oost"
                    actief={spelerAanZet === 'east'}
                    rolLabel={getRoleForSeat('Oost')}
                    kaartSet={kaartSet}
                    onKaartKlik={(kaart) => handleKaartKlikNaspeel(kaart, 'east')}
                    geselecteerdeKaart={geselecteerdeKaart}
                    kaartEvaluaties={kaartEvaluatiesPerSpeler.east}
                    toonDdsMarkering={spelerAanZet === 'east'}
                    onKaartHover={setHoveredKaart}
                    hoveredKaart={hoveredKaart}
                  />
                </div>
              </div>

              {/* Zuid (onderaan, kaarten op 1 rij net als op de Speeltafel) */}
              <div
                data-testid="kaartentafel-hand-south"
                className="max-w-3xl mx-auto"
              >
                <HandView
                  hand={displayDeal.south}
                  windrichting="Zuid"
                  opEenRij={true}
                  actief={spelerAanZet === 'south'}
                  rolLabel={getRoleForSeat('Zuid')}
                  kaartSet={kaartSet}
                  onKaartKlik={(kaart) => handleKaartKlikNaspeel(kaart, 'south')}
                  geselecteerdeKaart={geselecteerdeKaart}
                  kaartEvaluaties={kaartEvaluatiesPerSpeler.south}
                  toonDdsMarkering={spelerAanZet === 'south'}
                  onKaartHover={setHoveredKaart}
                  hoveredKaart={hoveredKaart}
                />
              </div>
            </div>

            {/* Vaste hoogtereservering voor DDS Kaartinspectie Strip (voorkomt layout-shift bij hover/klik) */}
            <div className="h-11 mt-3 shrink-0 relative z-10">
              {actieveInspectieEvaluatie ? (
                <div
                  data-testid="dds-kaart-inspectie"
                  className="h-full px-3 bg-slate-900/95 border border-emerald-700/60 rounded-xl text-white text-xs flex items-center justify-between gap-2 overflow-hidden"
                >
                  <div className="flex items-center gap-2 min-w-0 truncate">
                    <span className="font-bold text-sm text-emerald-400 font-mono shrink-0">
                      {formatKaart(
                        actieveInspectieEvaluatie.evaluatie.kaart,
                        taal
                      )}
                    </span>
                    <span className="text-slate-300 shrink-0">
                      (
                      {formatWindrichting(
                        actieveInspectieEvaluatie.speler,
                        taal,
                        { volledig: true }
                      )}
                      )
                    </span>
                    <span aria-hidden="true" className="text-slate-600 shrink-0">
                      ·
                    </span>
                    <span className="font-semibold text-slate-100 tabular-nums truncate">
                      {actieveInspectieEvaluatie.evaluatie.tooltip}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`px-2 py-0.5 rounded font-semibold text-[11px] whitespace-nowrap ${
                        actieveInspectieEvaluatie.evaluatie.isOptimaal
                          ? 'bg-emerald-600 text-white'
                          : actieveInspectieEvaluatie.evaluatie.isUitschot
                            ? 'bg-orange-600 text-white'
                            : 'bg-slate-700 text-slate-200'
                      }`}
                    >
                      {actieveInspectieEvaluatie.evaluatie.isOptimaal
                        ? t('analysetafel.optimaal')
                        : actieveInspectieEvaluatie.evaluatie.isUitschot
                          ? t('analysetafel.uitschot', {
                              verschil:
                                actieveInspectieEvaluatie.evaluatie
                                  .slagenVerschil,
                            })
                          : t('analysetafel.speelbaar')}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="h-full px-3 bg-[#0b3d26]/80 border border-emerald-800/50 rounded-xl text-emerald-100/80 text-[11px] flex items-center justify-between gap-2">
                  <span className="truncate">{t('analysetafel.hoverTip')}</span>
                </div>
              )}
            </div>
          </div>

          {/* Naspeel Navigatiebalk met gereserveerde variant-strook */}
          <div
            data-testid="naspeel-navigatiebalk"
            className="p-3.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xs space-y-2.5"
          >
            <div className="min-h-[38px] flex items-center">
              {customPlayedCards !== null ? (
                <div
                  data-testid="replay-alternative-branch-banner"
                  className="w-full px-2.5 py-1.5 bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-700 rounded-lg flex flex-wrap items-center justify-between gap-2 text-amber-950 dark:text-amber-200 text-xs"
                >
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                    <span>
                      <strong>{t('analysetafel.alternatieveLijnTitel')}</strong>{' '}
                      {t('analysetafel.alternatieveLijnDesc')}
                    </span>
                  </div>
                  <button
                    type="button"
                    data-testid="replay-reset-branch-btn"
                    onClick={handleResetAlternativeBranch}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-amber-700 hover:bg-amber-800 text-white rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    <Undo2 className="w-3.5 h-3.5" />
                    <span>{t('analysetafel.herstelOrigineel')}</span>
                  </button>
                </div>
              ) : (
                <div className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg text-[11px] text-slate-600 dark:text-slate-300 flex items-center justify-between gap-2">
                  <span className="truncate">
                    {t('analysetafel.origineleLijnTip')}
                  </span>
                  <span className="font-mono text-slate-400 shrink-0 whitespace-nowrap">
                    {t('analysetafel.origineleLijnBadge')}
                  </span>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                <Layers className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                <span
                  data-testid="replay-counter"
                  className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums"
                >
                  {t('analysetafel.slagTeller', {
                    slag: Math.min(
                      13,
                      Math.floor(Math.max(0, currentReplayStep - 1) / 4) + 1
                    ),
                    stap: currentReplayStep,
                    max: maxReplaySteps,
                  })}
                </span>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                  ·
                </span>
                <span>
                  {t('analysetafel.aanSlagLabel')}{' '}
                  <strong className="text-slate-900 dark:text-slate-100">
                    {formatWindrichting(spelerAanZet, taal, { volledig: true })}
                  </strong>
                </span>
              </div>

              <div className="flex items-center gap-1 flex-wrap">
                <button
                  type="button"
                  data-testid="replay-start-btn"
                  onClick={() => {
                    updateReplayStep(0);
                    setIsAutoPlaying(false);
                  }}
                  className="px-2 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg cursor-pointer text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                  title={t('analysetafel.eersteSlagTitle')}
                >
                  <SkipBack className="w-3.5 h-3.5" />
                  <span>{t('analysetafel.eersteSlag')}</span>
                  <span className="sr-only">{t('analysetafel.beginSr')}</span>
                </button>

                <button
                  type="button"
                  data-testid="replay-prev-trick-btn"
                  onClick={() => {
                    updateReplayStep((prev) => Math.max(0, prev - 4));
                    setIsAutoPlaying(false);
                  }}
                  className="px-2 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg cursor-pointer text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                  title={t('analysetafel.vorigeSlagTitle')}
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{t('analysetafel.slagKnop')}</span>
                </button>

                <button
                  type="button"
                  data-testid="replay-prev-card-btn"
                  onClick={() => {
                    updateReplayStep((prev) => Math.max(0, prev - 1));
                    setIsAutoPlaying(false);
                  }}
                  className="px-2.5 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 rounded-lg cursor-pointer text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                  title={t('analysetafel.vorigeKaartTitle')}
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>{t('analysetafel.vorige')}</span>
                </button>

                <button
                  type="button"
                  data-testid="replay-play-pause-btn"
                  onClick={() => setIsAutoPlaying((prev) => !prev)}
                  className={`p-1.5 rounded-lg cursor-pointer text-white ${
                    isAutoPlaying
                      ? 'bg-amber-600 hover:bg-amber-700'
                      : 'bg-emerald-700 hover:bg-emerald-800'
                  }`}
                  title={
                    isAutoPlaying
                      ? t('analysetafel.pauzeerNaspelen')
                      : t('analysetafel.automatischNaspelen')
                  }
                >
                  {isAutoPlaying ? (
                    <Pause className="w-4 h-4" />
                  ) : (
                    <Play className="w-4 h-4" />
                  )}
                </button>

                <button
                  type="button"
                  data-testid="replay-next-card-btn"
                  onClick={() => {
                    updateReplayStep((prev) => Math.min(maxReplaySteps, prev + 1));
                    setIsAutoPlaying(false);
                  }}
                  className="px-2.5 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 rounded-lg cursor-pointer text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                  title={t('analysetafel.volgendeKaartTitle')}
                >
                  <span>{t('analysetafel.volgende')}</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  data-testid="replay-next-trick-btn"
                  onClick={() => {
                    updateReplayStep((prev) => Math.min(maxReplaySteps, prev + 4));
                    setIsAutoPlaying(false);
                  }}
                  className="px-2 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg cursor-pointer text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                  title={t('analysetafel.volgendeSlagTitle')}
                >
                  <span className="hidden sm:inline">{t('analysetafel.slagKnop')}</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  data-testid="replay-end-btn"
                  onClick={() => {
                    updateReplayStep(maxReplaySteps);
                    setIsAutoPlaying(false);
                  }}
                  className="px-2 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg cursor-pointer text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                  title={t('analysetafel.laatsteSlagTitle')}
                >
                  <span>{t('analysetafel.laatsteSlag')}</span>
                  <span className="sr-only">{t('analysetafel.eindeSr')}</span>
                  <SkipForward className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {maxReplaySteps > 0 && (
              <input
                type="range"
                data-testid="replay-step-slider"
                min={0}
                max={maxReplaySteps}
                value={currentReplayStep}
                onChange={(e) => {
                  updateReplayStep(Number(e.target.value));
                  setIsAutoPlaying(false);
                }}
                className="w-full accent-emerald-700 bg-slate-100 dark:bg-slate-800 h-2 rounded-lg cursor-pointer"
              />
            )}
          </div>

          </div>

          {/* Double Dummy Solver (DDS) & Optimaal Contract Analyse */}
          {ddsMatrix && optimaalResultaat && (
            <div
              data-testid="dds-optimaal-contract-sectie"
              className={`${mobieleSectieTab === 'dds' ? 'block' : 'hidden xl:block'} p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-xs space-y-3`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <div className="flex items-center gap-2">
                    <BarChart2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 tracking-tight">
                      {t('analysetafel.ddsTitel')}
                    </h3>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {t('analysetafel.ddsSubtitel')}
                  </p>
                </div>
                {isExacteDdsBezig && (
                  <span
                    data-testid="dds-exact-loading-badge"
                    className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-[11px] font-medium inline-flex items-center gap-1.5"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400 animate-pulse" />
                    {t('analysetafel.ddsExactBezig')}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                <div className="p-3 rounded-xl bg-slate-900 dark:bg-slate-950 text-white border border-slate-800 space-y-0.5">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
                      {t('analysetafel.parHeader')}
                    </span>
                    {optimaalResultaat.algemeenOptimum.isOffer && (
                      <span
                        data-testid="dds-par-offer-badge"
                        className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-amber-300 text-[9px] font-bold uppercase tracking-wider whitespace-nowrap"
                      >
                        {t('analysetafel.parOfferBadge')}
                      </span>
                    )}
                  </div>
                  <div className="text-xs font-bold truncate">
                    {formatParOptimumSamenvatting(
                      optimaalResultaat.algemeenOptimum,
                      taal
                    )}
                  </div>
                  <p className="text-[10px] text-slate-400">
                    {optimaalResultaat.algemeenOptimum.isOffer
                      ? t('analysetafel.parSubtitelOffer')
                      : t('analysetafel.parSubtitelNormaal')}
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 space-y-0.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-900 dark:text-emerald-300">
                      {t('analysetafel.nzOptimumKop')}
                    </span>
                    {optimaalResultaat.noordZuid.besteContract && (
                      <span className="text-[10px] font-mono font-bold text-emerald-800 dark:text-emerald-300">
                        +{optimaalResultaat.noordZuid.besteContract.score} pt
                      </span>
                    )}
                  </div>
                  <div className="text-xs font-bold text-emerald-950 dark:text-emerald-100">
                    {formatPartijOptimumSamenvatting(
                      optimaalResultaat.noordZuid,
                      taal
                    )}
                  </div>
                  <p className="text-[10px] text-emerald-800/80 dark:text-emerald-300/80">
                    {t('analysetafel.hoogstMaakbaarNz')}
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 space-y-0.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-amber-900 dark:text-amber-300">
                      {t('analysetafel.owOptimumKop')}
                    </span>
                    {optimaalResultaat.oostWest.besteContract && (
                      <span className="text-[10px] font-mono font-bold text-amber-800 dark:text-amber-300">
                        +{optimaalResultaat.oostWest.besteContract.score} pt
                      </span>
                    )}
                  </div>
                  <div className="text-xs font-bold text-amber-950 dark:text-amber-100">
                    {formatPartijOptimumSamenvatting(
                      optimaalResultaat.oostWest,
                      taal
                    )}
                  </div>
                  <p className="text-[10px] text-amber-800/80 dark:text-amber-300/80">
                    {t('analysetafel.hoogstMaakbaarOw')}
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-900">
                <div className="px-3 py-1.5 bg-slate-50 dark:bg-slate-800/90 border-b border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                  <span className="font-semibold">
                    {t('analysetafel.slagenTabelKop')}
                  </span>
                  <span className="text-slate-500 dark:text-slate-400">
                    {t('analysetafel.slagenTabelUitleg')}
                  </span>
                </div>
                <table className="w-full text-center border-collapse">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs">
                      <th className="py-1.5 px-3 text-left font-semibold">
                        {t('analysetafel.leiderSpelerKolom')}
                      </th>
                      <th
                        className="py-1.5 px-3 font-bold text-slate-900 dark:text-slate-100 text-sm"
                        title={t('analysetafel.speelsoortTitles.schoppen')}
                      >
                        ♠
                      </th>
                      <th
                        className="py-1.5 px-3 font-bold text-red-600 dark:text-red-400 text-sm"
                        title={t('analysetafel.speelsoortTitles.harten')}
                      >
                        ♥
                      </th>
                      <th
                        className={`py-1.5 px-3 font-bold text-sm ${
                          fourColorActive
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-red-600 dark:text-red-400'
                        }`}
                        title={t('analysetafel.speelsoortTitles.ruiten')}
                      >
                        ♦
                      </th>
                      <th
                        className={`py-1.5 px-3 font-bold text-sm ${
                          fourColorActive
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                        title={t('analysetafel.speelsoortTitles.klaveren')}
                      >
                        ♣
                      </th>
                      <th
                        className="py-1.5 px-3 font-bold text-slate-700 dark:text-slate-200 text-sm"
                        title={t('analysetafel.speelsoortTitles.sa')}
                      >
                        {taal === 'en' ? 'NT' : 'SA'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono text-xs tabular-nums">
                    {[
                      {
                        key: 'north' as const,
                        label: formatWindrichting('north', taal, { volledig: true }),
                        partij: t('analysetafel.noordZuidNaam'),
                      },
                      {
                        key: 'south' as const,
                        label: formatWindrichting('south', taal, { volledig: true }),
                        partij: t('analysetafel.noordZuidNaam'),
                      },
                      {
                        key: 'east' as const,
                        label: formatWindrichting('east', taal, { volledig: true }),
                        partij: t('analysetafel.oostWestNaam'),
                      },
                      {
                        key: 'west' as const,
                        label: formatWindrichting('west', taal, { volledig: true }),
                        partij: t('analysetafel.oostWestNaam'),
                      },
                    ].map(({ key, label, partij }) => {
                      const row = ddsMatrix.slagen[key];
                      const saSymbool = taal === 'en' ? 'NT' : 'SA';
                      const renderCell = (slagen: number, symbool: string) => {
                        const niveau = slagen >= 7 ? slagen - 6 : null;
                        return (
                          <div className="inline-flex items-baseline justify-center gap-1 whitespace-nowrap">
                            <span>{slagen}</span>
                            {niveau !== null && (
                              <span className="text-[10px] font-sans font-semibold text-emerald-700/80 dark:text-emerald-300/80">
                                ({niveau}{symbool})
                              </span>
                            )}
                          </div>
                        );
                      };
                      return (
                        <tr key={key} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/60">
                          <td className="py-1.5 px-3 text-left font-sans font-medium text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                            <span>{label}</span>
                            <span className="text-[10px] font-mono text-slate-400">
                              ({partij})
                            </span>
                          </td>
                          <td
                            className={`py-1.5 px-3 ${
                              row[Kleur.Schoppen] >= 7
                                ? 'font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50/30 dark:bg-emerald-950/30'
                                : 'text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            {renderCell(row[Kleur.Schoppen], '♠')}
                          </td>
                          <td
                            className={`py-1.5 px-3 ${
                              row[Kleur.Harten] >= 7
                                ? 'font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50/30 dark:bg-emerald-950/30'
                                : 'text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            {renderCell(row[Kleur.Harten], '♥')}
                          </td>
                          <td
                            className={`py-1.5 px-3 ${
                              row[Kleur.Ruiten] >= 7
                                ? 'font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50/30 dark:bg-emerald-950/30'
                                : 'text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            {renderCell(row[Kleur.Ruiten], '♦')}
                          </td>
                          <td
                            className={`py-1.5 px-3 ${
                              row[Kleur.Klaveren] >= 7
                                ? 'font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50/30 dark:bg-emerald-950/30'
                                : 'text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            {renderCell(row[Kleur.Klaveren], '♣')}
                          </td>
                          <td
                            className={`py-1.5 px-3 ${
                              row['sans_atout'] >= 7
                                ? 'font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50/40 dark:bg-emerald-950/30'
                                : 'text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            {renderCell(row['sans_atout'], saSymbool)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Biedbox uitsluitend zichtbaar op Vrij Bord (niet tijdens/na afspel van opgeslagen spellen) */}
          <div className={`${mobieleSectieTab === 'biedverloop' ? 'block' : 'hidden xl:block'} space-y-3`}>
          {!activeGame && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
                  {t('analysetafel.oefenveilingLabel')}
                </span>
                {biedHistorie.length > 0 && (
                  <button
                    type="button"
                    onClick={handleResetVeiling}
                    className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium text-slate-600 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg cursor-pointer shadow-xs"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{t('analysetafel.resetVeiling')}</span>
                  </button>
                )}
              </div>

              <BiddingBox
                huidigeBiedingHistorie={biedHistorie}
                aanDeBeurt={aanDeBeurt}
                onDoeBod={handleDoeBod}
                gever={dealerVolledig}
                onSelectBod={
                  isDeveloperTraceZichtbaar
                    ? (_bod, _speler, index) => setBoardDevBidIndex(index)
                    : undefined
                }
              />
            </div>
          )}

          {/* Developer Bied- & Speelplan Trace Paneel (alleen zichtbaar wanneer zowel Developer-modus als Developer Trace aan staan) */}
          <BiddingTracePanel
            enabled={isDeveloperTraceZichtbaar && isTracePanelOpen}
            panelId="boardtable-trace-panel"
            trace={actieveBoardTrace}
            bids={actieveBoardBiedingen}
            selectedIndex={actieveBoardBidIndex}
            onSelectBidIndex={(idx) => {
              if (activeGame) {
                selecteerBodIndex(idx);
              } else {
                setBoardDevBidIndex(idx);
              }
            }}
            speelplan={speelplanOverzicht}
          />
          </div>
        </div>

        {/* RECHTERKOLOM (vaste 420px): Geïntegreerde Analyse-Sidebar */}
        <div className={`${mobieleSectieTab === 'biedverloop' ? 'block' : 'hidden xl:block'} w-full xl:sticky xl:top-20`}>
          <AnalyseSidebar
            game={
              customPlayedCards !== null && activeGame
                ? { ...activeGame, slagen: replayState.voltooideSlagen }
                : activeGame ?? null
            }
            moment={
              isSyncedWithAnalyseStore ? analyse.moment : branchAnalyseMoment
            }
            biddingTraces={
              isSyncedWithAnalyseStore
                ? analyse.biddingTraces
                : activeGame?.biddingTraces
            }
            cardPlayTraces={
              isSyncedWithAnalyseStore
                ? analyse.cardPlayTraces
                : customPlayedCards !== null
                  ? (customCardPlayTraces ?? [])
                  : activeGame?.cardPlayTraces
            }
            activeBidIndex={
              isSyncedWithAnalyseStore ? analyse.activeBidIndex : null
            }
            onSelectBidIndex={(idx) => selecteerBodIndex(idx)}
            onSelectPlay={handleSelectTrickPlay}
            mode={analyseModus}
            onToggleMode={handleToggleSidebarMode}
            kaartSet={kaartSet}
            signalSystem={preferences.signalSystem ?? 'STANDARD_HIGH_LOW'}
            allGames={games}
            onSelectGame={(id) => {
              setActiveGameId(id);
              setBranchReplayStep(0);
              setCustomPlayedCards(null);
              setCustomCardPlayTraces(null);
            }}
            onExportPbn={handleExporteerPbn}
            optimaalSamenvatting={
              optimaalResultaat
                ? formatParOptimumSamenvatting(
                    optimaalResultaat.algemeenOptimum,
                    taal
                  )
                : null
            }
            nzOptimum={
              optimaalResultaat
                ? formatPartijOptimumSamenvatting(
                    optimaalResultaat.noordZuid,
                    taal
                  )
                : null
            }
            owOptimum={
              optimaalResultaat
                ? formatPartijOptimumSamenvatting(
                    optimaalResultaat.oostWest,
                    taal
                  )
                : null
            }
          />
        </div>
      </div>

      {/* Audit Footer (zonder zichtbare WBF Law teksten) */}
      <div className="p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
          <span>
            {t('analysetafel.auditGevalideerd')} ({dealState.audit.algorithm})
          </span>
        </div>
        <div className="font-mono text-[11px] text-slate-600 dark:text-slate-400">
          Hash: {dealState.audit.verificationHash} · Seed:{' '}
          {dealState.audit.seed.substring(0, 16)}...
        </div>
      </div>
    </div>
  );
}
