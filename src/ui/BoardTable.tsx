import { useState, useMemo, useEffect, useRef, type ReactElement, type ChangeEvent } from 'react';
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
import {
  AnalyseSidebar,
  type AnalyseSidebarTab,
  type ComposedSidebarMeta,
} from './components/AnalyseSidebar';
import type { TrickPlaySelection } from './components/AnalyseTrickTable';
import { ClubavondVergelijkingKaart } from './components/ClubavondVergelijkingKaart';
import { calculateScore } from '../engine/scoring';
import type { ClubavondEigenResultaatInvoer } from '../engine/tournament/clubavondReplay';
import { Card as CardComponent } from './Card';
import type { Bid } from '../types/bidding';
import { useDevBiddingTraceEnabled } from '../utils/devMode';
import {
  ArrowLeft,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Layers,
  History,
  BarChart2,
  Download,
  Upload,
  X,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Undo2,
  Sparkles,
  Terminal,
  SlidersHorizontal,
  ChevronsLeftRight,
  ChevronsRightLeft,
  Eye,
} from 'lucide-react';
import { useTranslation } from '../i18n';
import { formatKaart, formatLijn, formatWindrichting } from '../i18n/bridgeFormat';
import {
  berekenSpeelplanTraceOverzicht,
  type SpeelplanTraceOverzicht,
} from '../engine/ai/planVanAanpak';
import type { GespeeldeSlagInfo } from '../engine/ai/playPipeline';
import {
  useGameHistory,
  addCompletedGame,
  laadPbnZittingInGameHistory,
  pasContractEnLeiderToeOpActiefSpel,
  herstelOrigineelContractOpActiefSpel,
} from '../store/gameHistoryStore';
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
  getLoadedDdsWasmModuleSync,
  preloadDdsWasmModule,
} from '../engine/wasm/ddsLoader';
import {
  bepaalOptimaalContract,
  formatParOptimumSamenvatting,
  formatPartijOptimumSamenvatting,
} from '../engine/ddsOptimalContract';
import {
  exportCompletedGameNaarPbn,
  exportCompletedGamesNaarPbn,
  heeftOnvolledigeBiedOfContractInfo,
  importeerPbnZittingVoorAnalyse,
  type HandmatigContractDoublering,
  type HandmatigContractTroef,
} from '../engine/pbn';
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
  type KaartWeergaveModus,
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
  userRole?: AnalyseSidebarModus;
  initialSidebarTab?: AnalyseSidebarTab;
  composedInspectie?: ComposedSidebarMeta | null;
  onClearComposedInspectie?: () => void;
  onOpenGeschiedenis?: () => void;
  initialPbnMenuOpen?: boolean;
  initialPbnFoutmelding?: string | null;
  initieelContractKiezerOpen?: boolean;
  initialToonDdsKaartBadges?: boolean;
  kaartWeergaveModus?: KaartWeergaveModus;
  onToggleKaartWeergaveModus?: () => void;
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

const SPELER_NL_NAAR_EN: Readonly<Record<SpelerWindrichting, Speler>> = {
  Noord: 'north',
  Oost: 'east',
  Zuid: 'south',
  West: 'west',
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

function parseComposedContractKeuze(
  composed: ComposedSidebarMeta | null | undefined
): {
  niveau: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  troef: HandmatigContractTroef;
  doublering: HandmatigContractDoublering;
  leider: SpelerWindrichting;
} | null {
  if (!composed) return null;
  const codeNaarNl: Readonly<Record<'N' | 'E' | 'S' | 'W', SpelerWindrichting>> = {
    N: 'Noord',
    E: 'Oost',
    S: 'Zuid',
    W: 'West',
  };
  const leider: SpelerWindrichting = composed.declarer
    ? codeNaarNl[composed.declarer]
    : 'Zuid';
  const raw = (composed.contract ?? '').trim();
  const match = raw.match(/^([1-7])\s*(NT|SA|♠|♥|♦|♣|S|H|D|C)(XX|X)?/i);
  if (!match) {
    return { niveau: 3, troef: 'SA', doublering: '-', leider };
  }
  const niveau = Number(match[1]) as 1 | 2 | 3 | 4 | 5 | 6 | 7;
  const suitRaw = match[2].toUpperCase();
  const troef: HandmatigContractTroef =
    suitRaw === 'C' || suitRaw === '♣'
      ? 'klaveren'
      : suitRaw === 'D' || suitRaw === '♦'
        ? 'ruiten'
        : suitRaw === 'H' || suitRaw === '♥'
          ? 'harten'
          : suitRaw === 'S' || suitRaw === '♠'
            ? 'schoppen'
            : 'SA';
  const dblRaw = (match[3] ?? '').toUpperCase();
  const doublering: HandmatigContractDoublering =
    dblRaw === 'XX' ? 'XX' : dblRaw === 'X' ? 'X' : '-';
  return { niveau, troef, doublering, leider };
}

function bepaalContractKeuzeUitSpel(
  game: CompletedGame | null | undefined,
  composed?: ComposedSidebarMeta | null
): {
  niveau: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  troef: HandmatigContractTroef;
  doublering: HandmatigContractDoublering;
  leider: SpelerWindrichting;
} {
  if (!game) {
    const composedKeuze = parseComposedContractKeuze(composed);
    if (composedKeuze) return composedKeuze;
    return {
      niveau: 3,
      troef: 'SA',
      doublering: '-',
      leider: 'Zuid',
    };
  }
  if (!game.contract) {
    return {
      niveau: 3,
      troef: 'SA',
      doublering: '-',
      leider: game.leider ?? 'Zuid',
    };
  }
  const niveau = Math.max(
    1,
    Math.min(7, Math.round(game.contract.level))
  ) as 1 | 2 | 3 | 4 | 5 | 6 | 7;
  const suitToTroef: Record<string, HandmatigContractTroef> = {
    clubs: 'klaveren',
    diamonds: 'ruiten',
    hearts: 'harten',
    spades: 'schoppen',
    notrump: 'SA',
  };
  const troef = suitToTroef[game.contract.suit] ?? 'SA';
  const doublering: HandmatigContractDoublering = game.contract.isRedouble
    ? 'XX'
    : game.contract.isDouble
      ? 'X'
      : '-';
  const leider =
    game.leider ??
    (game.contract.declarer ? SPELER_EN_NAAR_NL[game.contract.declarer] : 'Zuid');
  return { niveau, troef, doublering, leider };
}

export function BoardTable({
  initialDeal,
  initialBoard,
  initialAnalyseModus,
  userRole,
  initialSidebarTab,
  composedInspectie = null,
  onClearComposedInspectie,
  onOpenGeschiedenis,
  initialPbnMenuOpen = false,
  initialPbnFoutmelding = null,
  initieelContractKiezerOpen = false,
  initialToonDdsKaartBadges = false,
  kaartWeergaveModus,
  onToggleKaartWeergaveModus,
}: BoardTableProps = {}): ReactElement {
  const effectiveInitialModus = initialAnalyseModus ?? userRole;
  const { t, taal } = useTranslation();
  const {
    games,
    activeGameId,
    activeGame: storeActiveGame,
    origineelActiefSpel: storeOrigineelActiefSpel,
    historyOrder,
    setActiveGameId,
  } = useGameHistory();
  const activeGame = composedInspectie ? null : storeActiveGame;
  const origineelActiefSpel = composedInspectie ? undefined : storeOrigineelActiefSpel;
  const analyse = useAnalyse();

  const [pbnMenuOpen, setPbnMenuOpen] = useState<boolean>(initialPbnMenuOpen);
  const [pbnPlakTekst, setPbnPlakTekst] = useState<string>('');
  const [pbnFoutmelding, setPbnFoutmelding] = useState<string | null>(
    initialPbnFoutmelding
  );
  const pbnFileInputRef = useRef<HTMLInputElement | null>(null);

  const heeftOnvolledigSpel = useMemo(
    () => Boolean(activeGame && heeftOnvolledigeBiedOfContractInfo(activeGame)),
    [activeGame]
  );
  const heeftBestaandContract = Boolean(
    (activeGame && activeGame.contract && activeGame.leider && !activeGame.isRondgepast) ||
      (composedInspectie && composedInspectie.contract)
  );
  const heeftOverschrevenContract = Boolean(origineelActiefSpel);

  const [contractKiezerOpen, setContractKiezerOpen] = useState<boolean>(
    initieelContractKiezerOpen
  );
  const initieleKeuze = bepaalContractKeuzeUitSpel(activeGame, composedInspectie);
  const [gekozenNiveau, setGekozenNiveau] = useState<1 | 2 | 3 | 4 | 5 | 6 | 7>(
    initieleKeuze.niveau
  );
  const [gekozenTroef, setGekozenTroef] = useState<HandmatigContractTroef>(
    initieleKeuze.troef
  );
  const [gekozenDoublering, setGekozenDoublering] =
    useState<HandmatigContractDoublering>(initieleKeuze.doublering);
  const [gekozenLeider, setGekozenLeider] = useState<SpelerWindrichting>(
    initieleKeuze.leider
  );

  useEffect(() => {
    const syncKeuze = bepaalContractKeuzeUitSpel(activeGame, composedInspectie);
    setGekozenNiveau(syncKeuze.niveau);
    setGekozenTroef(syncKeuze.troef);
    setGekozenDoublering(syncKeuze.doublering);
    setGekozenLeider(syncKeuze.leider);
  }, [
    activeGame?.id,
    activeGame?.contractString,
    activeGame?.leider,
    composedInspectie?.contract,
    composedInspectie?.declarer,
    composedInspectie?.boardNumber,
  ]);

  useEffect(() => {
    if (!contractKiezerOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setContractKiezerOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [contractKiezerOpen]);

  const handlePasHandmatigContractToe = () => {
    const keuze = {
      niveau: gekozenNiveau,
      troef: gekozenTroef,
      doublering: gekozenDoublering,
      leider: gekozenLeider,
    };

    if (activeGame) {
      pasContractEnLeiderToeOpActiefSpel(activeGame.id, keuze);
    } else {
      const nieuwSpelId = `analyse-vrij-${composedInspectie?.boardNumber ?? boardNumber}-${Date.now()}`;
      const basisSpel: CompletedGame = {
        id: nieuwSpelId,
        timestamp: Date.now(),
        boardNumber: composedInspectie?.boardNumber ?? boardNumber,
        gever: dealerVolledig,
        vulnerability: actieveKwetsbaarheid,
        contract: null,
        contractString: composedInspectie?.contract ?? '-',
        leider: null,
        tricksMade: 0,
        score: 0,
        isRondgepast: false,
        deal: {
          north: actieveDeal.north,
          east: actieveDeal.east,
          south: actieveDeal.south,
          west: actieveDeal.west,
        },
        biedverloop: composedInspectie?.bids ?? biedHistorie,
        slagen: [],
      };
      onClearComposedInspectie?.();
      addCompletedGame(basisSpel);
      pasContractEnLeiderToeOpActiefSpel(nieuwSpelId, keuze);
    }
    setBranchReplayStep(0);
    setCustomPlayedCards(null);
    setCustomCardPlayTraces(null);
    setGeselecteerdeKaart(null);
    setIsAutoPlaying(false);
    setContractKiezerOpen(false);
  };

  const handleHerstelOrigineelContract = () => {
    if (!activeGame) return;
    herstelOrigineelContractOpActiefSpel(activeGame.id);
    setBranchReplayStep(0);
    setCustomPlayedCards(null);
    setCustomCardPlayTraces(null);
    setGeselecteerdeKaart(null);
    setIsAutoPlaying(false);
    setContractKiezerOpen(false);
  };

  const [preferences, setPreferences] = useState(() => {
    const stored = userPreferencesStore.haalVoorkeurenOp();
    return effectiveInitialModus
      ? { ...stored, analyseModus: effectiveInitialModus }
      : stored;
  });

  useEffect(() => {
    return userPreferencesStore.abonneer(() => {
      const stored = userPreferencesStore.haalVoorkeurenOp();
      setPreferences(
        effectiveInitialModus
          ? { ...stored, analyseModus: effectiveInitialModus }
          : stored
      );
    });
  }, [effectiveInitialModus]);

  const kaartSet: KaartSetOptie = preferences.kaartSet ?? 'set1-2color';
  const fourColorActive = isFourColorDeck(kaartSet);
  const effectieveKaartWeergave: KaartWeergaveModus =
    kaartWeergaveModus ?? preferences.kaartWeergaveModus ?? 'gespreid';
  const isKaartWeergaveOverlappend = effectieveKaartWeergave === 'overlappend';
  const kaartWeergaveToggleLabel = isKaartWeergaveOverlappend
    ? t('analysetafel.kaartWeergaveToggleNaarGespreid')
    : t('analysetafel.kaartWeergaveToggleNaarOverlappend');

  const handleToggleKaartWeergave = () => {
    if (onToggleKaartWeergaveModus) {
      onToggleKaartWeergaveModus();
      return;
    }
    const volgende: KaartWeergaveModus = isKaartWeergaveOverlappend
      ? 'gespreid'
      : 'overlappend';
    setPreferences((prev) => ({ ...prev, kaartWeergaveModus: volgende }));
    userPreferencesStore.werkVoorkeurenBij({ kaartWeergaveModus: volgende });
  };

  const [boardNumber, setBoardNumber] = useState<number>(
    composedInspectie?.boardNumber ??
      initialBoard ??
      storeActiveGame?.boardNumber ??
      1
  );

  useEffect(() => {
    if (!composedInspectie && activeGame?.boardNumber !== undefined) {
      setBoardNumber(activeGame.boardNumber);
    }
  }, [composedInspectie, activeGame?.id, activeGame?.boardNumber]);
  const [dealState, setDealState] = useState<DealState>(() => {
    const startDeal = composedInspectie?.deal ?? initialDeal;
    if (startDeal) {
      return {
        north: startDeal.north,
        east: startDeal.east,
        south: startDeal.south,
        west: startDeal.west,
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
  const [toonAlleDdsKaartWaarden, setToonAlleDdsKaartWaarden] = useState<boolean>(
    initialToonDdsKaartBadges
  );
  const [biedHistorie, setBiedHistorie] = useState<Bid[]>([]);
  const [sidebarRequestedTab, setSidebarRequestedTab] = useState<AnalyseSidebarTab | null>(
    initialSidebarTab ?? null
  );
  const [sidebarRequestedTabVersion, setSidebarRequestedTabVersion] = useState<number>(0);
  const [currentSidebarTab, setCurrentSidebarTab] = useState<AnalyseSidebarTab>(
    initialSidebarTab ?? 'play'
  );

  const vraagSidebarTabAan = (tab: AnalyseSidebarTab, scrollIntoView = false) => {
    setSidebarRequestedTab(tab);
    setSidebarRequestedTabVersion((prev) => prev + 1);
    setCurrentSidebarTab(tab);
    if (scrollIntoView && typeof document !== 'undefined') {
      setTimeout(() => {
        document
          .getElementById('analyse-sidebar-panel')
          ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 40);
    }
  };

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
  const isUitgebreideAnalyse =
    analyseModus === 'trainer' || analyseModus === 'developer';

  const handleToggleSidebarMode = (newMode: AnalyseSidebarModus) => {
    const nextPrefs = { ...preferences, analyseModus: newMode };
    setPreferences(nextPrefs);
    userPreferencesStore.werkVoorkeurenBij({ analyseModus: newMode });
  };

  const baseBoardInfo = useMemo(() => getBoardInfo(boardNumber), [boardNumber]);
  const boardInfo = useMemo(() => {
    if (!composedInspectie) return baseBoardInfo;
    return {
      ...baseBoardInfo,
      dealer: composedInspectie.dealer ?? baseBoardInfo.dealer,
      vulnerability: composedInspectie.vulnerable ?? baseBoardInfo.vulnerability,
    };
  }, [baseBoardInfo, composedInspectie]);

  const dealerVolledig = useMemo<SpelerWindrichting>(() => {
    return {
      N: 'Noord' as const,
      E: 'Oost' as const,
      S: 'Zuid' as const,
      W: 'West' as const,
    }[boardInfo.dealer];
  }, [boardInfo.dealer]);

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
    if (composedInspectie) {
      return {
        north: composedInspectie.deal.north,
        east: composedInspectie.deal.east,
        south: composedInspectie.deal.south,
        west: composedInspectie.deal.west,
      };
    }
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
  }, [composedInspectie, activeGame, dealState]);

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
      declarerKey = SPELER_NL_NAAR_EN[activeGame.leider];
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
  const isDeveloperTraceZichtbaar =
    devBiddingTraceEnabled &&
    (analyseModus === 'developer' ||
      (initialAnalyseModus === undefined &&
        preferences.inspectieModus === 'developer'));

  const speelplanOverzicht = useMemo<SpeelplanTraceOverzicht | null>(() => {
    if (
      !isDeveloperTraceZichtbaar ||
      !activeGame ||
      activeGame.isRondgepast ||
      contractMeta.contractLevel === null
    ) {
      return null;
    }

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
          winnaar: SPELER_NL_NAAR_EN[slag.winnaar],
          winnendeKaart,
          voorgespeeldeKleur: slag.leadKleur,
          troef: slag.troefKleur ?? undefined,
          uitkomer: slag.uitkomst ? SPELER_NL_NAAR_EN[slag.uitkomst] : undefined,
          kaarten: slag.kaarten.map((c) => ({
            speler: SPELER_NL_NAAR_EN[c.speler],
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

  const downloadPbnString = (pbnTekst: string, bestandsnaam: string) => {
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
    downloadPbnString(pbnTekst, bestandsnaam);
  };

  const handleExporteerHeleZittingPbn = () => {
    if (games.length === 0) {
      handleExporteerPbn();
      return;
    }
    const pbnTekst = exportCompletedGamesNaarPbn(games);
    const bestandsnaam = `mybridge-zitting-${games.length}-spellen.pbn`;
    downloadPbnString(pbnTekst, bestandsnaam);
    setPbnMenuOpen(false);
  };

  const verwerkPbnInhoudVoorZitting = (rawText: string) => {
    try {
      const importedGames = importeerPbnZittingVoorAnalyse(rawText);
      onClearComposedInspectie?.();
      laadPbnZittingInGameHistory(importedGames);
      setBranchReplayStep(0);
      setCustomPlayedCards(null);
      setCustomCardPlayTraces(null);
      setIsAutoPlaying(false);
      setPbnFoutmelding(null);
      setPbnPlakTekst('');
      setPbnMenuOpen(false);
    } catch {
      setPbnFoutmelding(t('analysetafel.pbnFoutOngeldigBestand'));
    }
  };

  const handlePbnBestandGekozen = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const inhoud = typeof reader.result === 'string' ? reader.result : '';
      verwerkPbnInhoudVoorZitting(inhoud);
    };
    reader.onerror = () => {
      setPbnFoutmelding(t('analysetafel.pbnFoutOngeldigBestand'));
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const actieveSpelIndex = useMemo(() => {
    if (!activeGame) return -1;
    return games.findIndex((g) => g.id === activeGame.id);
  }, [activeGame, games]);

  const isNewestFirstHistory = historyOrder === 'newest-first';
  const vorigSpelDisabled = isNewestFirstHistory
    ? actieveSpelIndex === -1 || actieveSpelIndex >= games.length - 1
    : actieveSpelIndex <= 0;
  const volgendSpelDisabled = isNewestFirstHistory
    ? actieveSpelIndex <= 0
    : actieveSpelIndex >= 0 && actieveSpelIndex >= games.length - 1;

  const handleSelecteerSpelUitZitting = (gameId: string | null) => {
    onClearComposedInspectie?.();
    setActiveGameId(gameId);
    setBranchReplayStep(0);
    setCustomPlayedCards(null);
    setCustomCardPlayTraces(null);
    setIsAutoPlaying(false);
  };

  const handleVorigSpelInZitting = () => {
    if (games.length === 0) return;
    const targetIdx = isNewestFirstHistory
      ? actieveSpelIndex >= 0 && actieveSpelIndex < games.length - 1
        ? actieveSpelIndex + 1
        : games.length - 1
      : actieveSpelIndex > 0
        ? actieveSpelIndex - 1
        : 0;
    const target = games[targetIdx];
    if (target) {
      handleSelecteerSpelUitZitting(target.id);
    }
  };

  const handleVolgendSpelInZitting = () => {
    if (games.length === 0) return;
    const targetIdx = isNewestFirstHistory
      ? actieveSpelIndex > 0
        ? actieveSpelIndex - 1
        : 0
      : actieveSpelIndex >= 0 && actieveSpelIndex < games.length - 1
        ? actieveSpelIndex + 1
        : actieveSpelIndex === -1
          ? 0
          : games.length - 1;
    const target = games[targetIdx];
    if (target) {
      handleSelecteerSpelUitZitting(target.id);
    }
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

  const [wasmDdsReady, setWasmDdsReady] = useState<boolean>(
    () => getLoadedDdsWasmModuleSync() !== null
  );

  useEffect(() => {
    if (wasmDdsReady || !isDdsEnvironmentSupported() || !isWasmDdsEnabled()) {
      return;
    }
    let cancelled = false;
    void preloadDdsWasmModule().then((mod) => {
      if (!cancelled && mod !== null) {
        setWasmDdsReady(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [wasmDdsReady]);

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
    wasmDdsReady,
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
    wasmDdsReady,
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

  const ddsStatusBannerElement =
    isUitgebreideAnalyse && activeGame && ddsSlagenStatus ? (
      <div
        data-testid="dds-slagentelling-balk"
        className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] tabular-nums"
      >
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-slate-700 dark:text-slate-300 font-mono">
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
          {optimaalResultaat && (
            <>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                |
              </span>
              <span>
                {t('analysetafel.parKort')}{' '}
                <strong className="text-[#1E5631] dark:text-emerald-400">
                  {formatParOptimumSamenvatting(optimaalResultaat.algemeenOptimum, taal)}
                </strong>
              </span>
            </>
          )}
        </div>

        {ddsSlagenStatus.contractResultaatLabel && (
          <span
            className={`font-mono font-bold whitespace-nowrap ${
              (ddsSlagenStatus.contractVerschil ?? 0) >= 0
                ? 'text-[#1E5631] dark:text-emerald-400'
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
    ) : null;

  const ddsPanelElement =
    isUitgebreideAnalyse && ddsMatrix && optimaalResultaat ? (
      <div
        data-testid="dds-optimaal-contract-sectie"
        className="p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl space-y-2.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <BarChart2 className="w-4 h-4 text-[#1E5631] dark:text-emerald-400" />
              <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 tracking-tight">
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
              className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-[#1E5631] dark:text-emerald-300 text-[11px] font-medium inline-flex items-center gap-1.5"
            >
              {t('analysetafel.ddsExactBezig')}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-2">
          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-800 space-y-0.5">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#1E5631] dark:text-emerald-400">
                {t('analysetafel.parHeader')}
              </span>
              {optimaalResultaat.algemeenOptimum.isOffer && (
                <span
                  data-testid="dds-par-offer-badge"
                  className="px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-500/20 border border-amber-300 dark:border-amber-400/50 text-amber-800 dark:text-amber-300 text-[9px] font-bold uppercase tracking-wider whitespace-nowrap"
                >
                  {t('analysetafel.parOfferBadge')}
                </span>
              )}
            </div>
            <div className="text-xs font-bold truncate">
              {formatParOptimumSamenvatting(optimaalResultaat.algemeenOptimum, taal)}
            </div>
            <p className="text-[10px] text-slate-500 dark:text-slate-400">
              {optimaalResultaat.algemeenOptimum.isOffer
                ? t('analysetafel.parSubtitelOffer')
                : t('analysetafel.parSubtitelNormaal')}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="p-2.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 space-y-0.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-900 dark:text-emerald-300">
                  {t('analysetafel.nzOptimumKop')}
                </span>
                {optimaalResultaat.noordZuid.besteContract && (
                  <span className="text-[10px] font-mono font-bold text-[#1E5631] dark:text-emerald-300">
                    +{optimaalResultaat.noordZuid.besteContract.score} {t('analysetafel.puntenKort')}
                  </span>
                )}
              </div>
              <div className="text-xs font-bold text-emerald-950 dark:text-emerald-100">
                {formatPartijOptimumSamenvatting(optimaalResultaat.noordZuid, taal)}
              </div>
              <p className="text-[10px] text-emerald-800/80 dark:text-emerald-300/80">
                {t('analysetafel.hoogstMaakbaarNz')}
              </p>
            </div>

            <div className="p-2.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 space-y-0.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-900 dark:text-amber-300">
                  {t('analysetafel.owOptimumKop')}
                </span>
                {optimaalResultaat.oostWest.besteContract && (
                  <span className="text-[10px] font-mono font-bold text-amber-800 dark:text-amber-300">
                    +{optimaalResultaat.oostWest.besteContract.score} {t('analysetafel.puntenKort')}
                  </span>
                )}
              </div>
              <div className="text-xs font-bold text-amber-950 dark:text-amber-100">
                {formatPartijOptimumSamenvatting(optimaalResultaat.oostWest, taal)}
              </div>
              <p className="text-[10px] text-amber-800/80 dark:text-amber-300/80">
                {t('analysetafel.hoogstMaakbaarOw')}
              </p>
            </div>
          </div>
        </div>

        <div
          data-testid="dds-slagen-tabel-wrapper"
          className="overflow-hidden border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-900"
        >
          <div className="px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800/90 border-b border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
            <span className="font-semibold">{t('analysetafel.slagenTabelKop')}</span>
            <span className="text-[10px] text-slate-500 dark:text-slate-400">
              {t('analysetafel.slagenTabelUitleg')}
            </span>
          </div>
          <table
            data-testid="dds-slagen-tabel"
            className="w-full table-fixed text-center border-collapse"
          >
            <colgroup>
              <col className="w-[25%]" />
              <col className="w-[14.5%]" />
              <col className="w-[14.5%]" />
              <col className="w-[14.5%]" />
              <col className="w-[14.5%]" />
              <col className="w-[17%]" />
            </colgroup>
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-[11px]">
                <th
                  className="py-1.5 px-1.5 text-left font-semibold truncate"
                  title={t('analysetafel.leiderSpelerKolom')}
                >
                  {t('handWerkplaats.handView.leider')}
                </th>
                <th
                  className="py-1.5 px-0.5 font-bold text-slate-900 dark:text-slate-100 text-sm"
                  title={t('analysetafel.speelsoortTitles.schoppen')}
                >
                  ♠
                </th>
                <th
                  className="py-1.5 px-0.5 font-bold text-red-600 dark:text-red-400 text-sm"
                  title={t('analysetafel.speelsoortTitles.harten')}
                >
                  ♥
                </th>
                <th
                  className={`py-1.5 px-0.5 font-bold text-sm ${
                    fourColorActive
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-red-600 dark:text-red-400'
                  }`}
                  title={t('analysetafel.speelsoortTitles.ruiten')}
                >
                  ♦
                </th>
                <th
                  className={`py-1.5 px-0.5 font-bold text-sm ${
                    fourColorActive
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-slate-900 dark:text-slate-100'
                  }`}
                  title={t('analysetafel.speelsoortTitles.klaveren')}
                >
                  ♣
                </th>
                <th
                  className="py-1.5 px-0.5 font-bold text-slate-700 dark:text-slate-200 text-xs"
                  title={t('analysetafel.speelsoortTitles.sa')}
                >
                  {taal === 'en' ? 'NT' : 'SA'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono text-[11px] tabular-nums">
              {[
                {
                  key: 'north' as const,
                  label: formatWindrichting('north', taal, { volledig: true }),
                  partijKort: formatLijn('NS', taal),
                  partijVolledig: t('analysetafel.noordZuidNaam'),
                },
                {
                  key: 'south' as const,
                  label: formatWindrichting('south', taal, { volledig: true }),
                  partijKort: formatLijn('NS', taal),
                  partijVolledig: t('analysetafel.noordZuidNaam'),
                },
                {
                  key: 'east' as const,
                  label: formatWindrichting('east', taal, { volledig: true }),
                  partijKort: formatLijn('EW', taal),
                  partijVolledig: t('analysetafel.oostWestNaam'),
                },
                {
                  key: 'west' as const,
                  label: formatWindrichting('west', taal, { volledig: true }),
                  partijKort: formatLijn('EW', taal),
                  partijVolledig: t('analysetafel.oostWestNaam'),
                },
              ].map(({ key, label, partijKort, partijVolledig }) => {
                const row = ddsMatrix.slagen[key];
                const saSymbool = taal === 'en' ? 'NT' : 'SA';
                const renderCell = (slagen: number, symbool: string) => {
                  const niveau = slagen >= 7 ? slagen - 6 : null;
                  return (
                    <div className="inline-flex items-baseline justify-center gap-0.5 whitespace-nowrap">
                      <span>{slagen}</span>
                      {niveau !== null && (
                        <span className="text-[9px] font-sans font-semibold text-emerald-700/80 dark:text-emerald-300/80">
                          ({niveau}
                          {symbool})
                        </span>
                      )}
                    </div>
                  );
                };
                const isActieveContractCel = (denom: Denominatie) =>
                  Boolean(
                    activeGame &&
                      !activeGame.isRondgepast &&
                      activeGame.contract &&
                      contractMeta.declarerKey === key &&
                      contractMeta.troefDenom === denom
                  );
                const ddsKolommen: ReadonlyArray<{
                  denom: Denominatie;
                  slagen: number;
                  symbool: string;
                  isSa?: boolean;
                }> = [
                  { denom: Kleur.Schoppen, slagen: row[Kleur.Schoppen], symbool: '♠' },
                  { denom: Kleur.Harten, slagen: row[Kleur.Harten], symbool: '♥' },
                  { denom: Kleur.Ruiten, slagen: row[Kleur.Ruiten], symbool: '♦' },
                  { denom: Kleur.Klaveren, slagen: row[Kleur.Klaveren], symbool: '♣' },
                  { denom: 'sans_atout', slagen: row['sans_atout'], symbool: saSymbool, isSa: true },
                ];
                return (
                  <tr
                    key={key}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/60"
                  >
                    <td
                      className="py-1.5 px-1.5 text-left font-sans font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap truncate"
                      title={`${label} (${partijVolledig})`}
                    >
                      <span>{label}</span>{' '}
                      <span className="text-[10px] font-mono text-slate-400">
                        ({partijKort})
                      </span>
                    </td>
                    {ddsKolommen.map(({ denom, slagen, symbool, isSa }) => {
                      const actiefCel = isActieveContractCel(denom);
                      return (
                        <td
                          key={denom}
                          data-testid={`dds-cel-${key}-${denom}`}
                          data-active-contract-cell={actiefCel ? 'true' : 'false'}
                          className={`py-1.5 px-0.5 ${
                            slagen >= 7
                              ? isSa
                                ? 'font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50/40 dark:bg-emerald-950/30'
                                : 'font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50/30 dark:bg-emerald-950/30'
                              : 'text-slate-600 dark:text-slate-400'
                          } ${actiefCel ? 'ring-2 ring-inset ring-amber-500' : ''}`}
                        >
                          {renderCell(slagen, symbool)}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    ) : null;

  const actieveKwetsbaarheidTekst = t(
    `speeltafel.kwetsbaarheid${actieveKwetsbaarheid}`
  );

  return (
    <div className="w-full max-w-full overflow-x-hidden space-y-3 sm:space-y-3.5">
      {/* Compacte, rustige kopstrook (1-2 regels): links spelkeuze + metadata, rechts compacte acties */}
      <div
        data-testid="analysetafel-kopstrook"
        className="relative z-30 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 px-3 py-2 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs"
      >
        <div
          data-testid="analysetafel-kopstrook-links"
          className="flex flex-wrap items-center gap-x-2 gap-y-1.5 min-w-0"
        >
          {onOpenGeschiedenis && (
            <button
              type="button"
              data-testid="analysetafel-terug-geschiedenis-btn"
              onClick={onOpenGeschiedenis}
              className="min-h-[34px] inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
              <span>{t('analyseView.tabs.geschiedenis')}</span>
            </button>
          )}

          {games.length > 0 && (
            <div
              data-testid="analysetafel-zitting-navigatie"
              className="flex items-center gap-1 min-w-0 max-w-full"
            >
              <button
                type="button"
                data-testid="analysetafel-vorig-spel-btn"
                onClick={handleVorigSpelInZitting}
                disabled={vorigSpelDisabled}
                aria-label={t('analysetafel.vorigSpelAria')}
                className="min-h-[34px] px-2 py-1 text-xs font-semibold bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-45 disabled:pointer-events-none text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap tabular-nums"
              >
                {t('analysetafel.vorigSpelKnop')}
              </button>

              <div className="flex items-center gap-1 min-w-0">
                <History className="w-3.5 h-3.5 text-[#1E5631] dark:text-emerald-400 shrink-0 hidden sm:inline" />
                <label htmlFor="spelhistorie-select" className="sr-only">
                  {t('analysetafel.spelhistorieLabel')}
                </label>
                <select
                  id="spelhistorie-select"
                  data-testid="spelhistorie-selector"
                  value={composedInspectie ? 'vrij' : activeGameId ?? 'vrij'}
                  onChange={(e) => {
                    const val = e.target.value;
                    handleSelecteerSpelUitZitting(val === 'vrij' ? null : val);
                  }}
                  className="min-h-[34px] max-w-[190px] sm:max-w-[235px] px-2 py-1 text-xs font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 hover:border-slate-300 focus:outline-hidden focus:ring-2 focus:ring-[#1E5631] cursor-pointer truncate tabular-nums"
                >
                  <option value="vrij">
                    {t('analysetafel.vrijBordOptie', { board: boardNumber })}
                  </option>
                  {games.map((g, idx) => {
                    const spelNummer = isNewestFirstHistory
                      ? games.length - idx
                      : idx + 1;
                    const heeftBiedInfo = Boolean(
                      g.contractString &&
                        g.contractString.trim() !== '' &&
                        g.contractString.trim() !== '-'
                    );
                    const heeftScoreOfSlagen =
                      !g.isRondgepast &&
                      (g.tricksMade > 0 || g.score !== 0 || g.slagen.length > 0);
                    const optieLabel = !heeftBiedInfo
                      ? t('analysetafel.spelOptieZonderBiedinfo', {
                          nr: spelNummer,
                          totaal: games.length,
                        })
                      : !heeftScoreOfSlagen
                        ? t('analysetafel.spelOptieZonderScore', {
                            nr: spelNummer,
                            totaal: games.length,
                            contract: g.contractString,
                          })
                        : t('analysetafel.spelOptie', {
                            nr: spelNummer,
                            totaal: games.length,
                            contract: g.contractString,
                            score: g.score >= 0 ? `+${g.score}` : g.score,
                          });
                    return (
                      <option key={g.id} value={g.id}>
                        {optieLabel}
                      </option>
                    );
                  })}
                </select>
              </div>

              <button
                type="button"
                data-testid="analysetafel-volgend-spel-btn"
                onClick={handleVolgendSpelInZitting}
                disabled={volgendSpelDisabled}
                aria-label={t('analysetafel.volgendSpelAria')}
                className="min-h-[34px] px-2 py-1 text-xs font-semibold bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-45 disabled:pointer-events-none text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap tabular-nums"
              >
                {t('analysetafel.volgendSpelKnop')}
              </button>
            </div>
          )}

          {!activeGame && !composedInspectie && (
            <div className="flex items-center border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden bg-slate-50 dark:bg-slate-800">
              <button
                type="button"
                onClick={handleVorigBoard}
                aria-label={t('analysetafel.vorigBordAria')}
                className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-2 py-1 text-xs font-semibold font-mono text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-900 border-x border-slate-200 dark:border-slate-700 tabular-nums">
                {t('analysetafel.bordNummer', { board: boardNumber })}
              </span>
              <button
                type="button"
                onClick={handleVolgendBoard}
                aria-label={t('analysetafel.volgendBordAria')}
                className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Geconsolideerde spel-, contract-, leider-, kwetsbaarheids- en score-informatie */}
          <div
            data-testid="analysetafel-spel-samenvatting"
            className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-600 dark:text-slate-300 tabular-nums min-w-0"
          >
            {activeGame ? (
              <>
                <span
                  data-testid="analysetafel-actief-bord-badge"
                  className="font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap"
                >
                  {t('analysetafel.bordHash', {
                    board: activeGame.boardNumber ?? boardNumber,
                  })}
                </span>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                  ·
                </span>
                {activeGame.contractString &&
                activeGame.contractString.trim() !== '' &&
                activeGame.contractString.trim() !== '-' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setPbnMenuOpen(false);
                        setContractKiezerOpen((prev) => !prev);
                      }}
                      title={t('analysetafel.contractKiezer.knopWijzigen')}
                      className="font-bold text-slate-900 dark:text-slate-100 hover:text-[#1E5631] dark:hover:text-emerald-400 underline decoration-dotted underline-offset-4 cursor-pointer"
                    >
                      {activeGame.contractString}
                    </button>
                    {leiderNl && (
                      <>
                        <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                          ·
                        </span>
                        <span>
                          {t('analysetafel.leiderLabel')}{' '}
                          <strong className="text-slate-900 dark:text-slate-100">
                            {formatWindrichting(leiderNl, taal, { volledig: true })}
                          </strong>
                        </span>
                      </>
                    )}
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                      ·
                    </span>
                  </>
                ) : (
                  <>
                    <span>
                      {t('analysetafel.sidebar.geverLabel')}{' '}
                      <strong className="text-slate-900 dark:text-slate-100">
                        {formatWindrichting(activeGame.gever, taal, { volledig: true })}
                      </strong>
                    </span>
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                      ·
                    </span>
                  </>
                )}
                <span>{actieveKwetsbaarheidTekst}</span>
                {!activeGame.isRondgepast &&
                  Boolean(activeGame.contractString && activeGame.contractString.trim() !== '') &&
                  (activeGame.tricksMade > 0 ||
                    activeGame.score !== 0 ||
                    activeGame.slagen.length > 0) && (
                    <span
                      className={`px-1.5 py-0.5 rounded-md font-mono font-bold text-xs tabular-nums border whitespace-nowrap ${
                        activeGame.score >= 0
                          ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-[#1E5631] dark:text-emerald-300'
                          : 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300'
                      }`}
                    >
                      {activeGame.score >= 0
                        ? `+${activeGame.score}`
                        : activeGame.score}
                    </span>
                  )}
              </>
            ) : composedInspectie ? (
              <>
                <span className="font-bold text-slate-900 dark:text-slate-100">
                  {t('analysetafel.bordHash', {
                    board: composedInspectie.boardNumber ?? boardNumber,
                  })}
                  {composedInspectie.contract
                    ? ` · ${composedInspectie.contract}`
                    : ''}
                </span>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                  ·
                </span>
                <span>{actieveKwetsbaarheidTekst}</span>
              </>
            ) : (
              <>
                <span>
                  {t('analysetafel.sidebar.geverLabel')}{' '}
                  <strong className="text-slate-900 dark:text-slate-100">
                    {formatWindrichting(dealerVolledig, taal, { volledig: true })}
                  </strong>
                </span>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                  ·
                </span>
                <span>{actieveKwetsbaarheidTekst}</span>
              </>
            )}
          </div>
        </div>

        <div
          data-testid="analysetafel-kopstrook-acties"
          className="flex items-center gap-1.5 flex-wrap shrink-0"
        >
          {isDeveloperTraceZichtbaar && (
            <button
              type="button"
              data-testid="bidding-and-playplan-trace-btn"
              aria-pressed={currentSidebarTab === 'bidding'}
              onClick={() => vraagSidebarTabAan('bidding', true)}
              className={`min-h-[34px] inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap border ${
                currentSidebarTab === 'bidding'
                  ? 'bg-amber-500 text-slate-950 border-amber-600'
                  : 'bg-amber-50 dark:bg-amber-950/60 text-amber-950 dark:text-amber-200 border-amber-300 dark:border-amber-700 hover:bg-amber-100 dark:hover:bg-amber-900/60'
              }`}
            >
              <Terminal className="w-3.5 h-3.5" />
              <span>{t('biddingTrace.biedEnSpeelplanKnop')}</span>
            </button>
          )}

          <div
            data-testid="analysetafel-contract-kiezer-groep"
            className="relative inline-flex items-center"
          >
            <button
              type="button"
              data-testid="analysetafel-contract-kiezer-btn"
              data-contract-overschreven={heeftOverschrevenContract ? 'true' : 'false'}
              aria-expanded={contractKiezerOpen}
              onClick={() => {
                setPbnMenuOpen(false);
                setContractKiezerOpen((prev) => !prev);
              }}
              className={`min-h-[34px] inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                !heeftBestaandContract
                  ? 'bg-[#1E5631] hover:bg-[#163E23] text-white border-[#1E5631] shadow-2xs'
                  : 'bg-emerald-50/70 dark:bg-emerald-950/50 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-[#1E5631] dark:text-emerald-200 border-emerald-200 dark:border-emerald-700'
              } ${heeftOverschrevenContract ? 'ring-1 ring-amber-400/80' : ''}`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
              <span>
                {!heeftBestaandContract
                  ? t('analysetafel.contractKiezer.knopKiezen')
                  : t('analysetafel.contractKiezer.knopWijzigen')}
              </span>
            </button>

            {contractKiezerOpen && (
              <div
                data-testid="analysetafel-contract-kiezer-backdrop"
                onClick={() => setContractKiezerOpen(false)}
                className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 dark:bg-slate-950/60 backdrop-blur-[1px]"
              >
                <div
                  data-testid="analysetafel-contract-kiezer-popover"
                  role="dialog"
                  aria-modal="true"
                  aria-label={t('analysetafel.contractKiezer.titel')}
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-[360px] max-h-[calc(100vh-2rem)] overflow-y-auto p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl space-y-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
                    <span className="font-bold text-slate-900 dark:text-slate-100">
                      {t('analysetafel.contractKiezer.titel')}
                    </span>
                    <button
                      type="button"
                      aria-label={t('analysetafel.contractKiezer.sluitenAria')}
                      onClick={() => setContractKiezerOpen(false)}
                      className="p-1 rounded-md text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                    {heeftOnvolledigSpel
                      ? t('analysetafel.contractKiezer.hintOntbrekend')
                      : t('analysetafel.contractKiezer.hintVrijOverschrijven')}
                  </p>

                  {/* 1. Niveau (1-7) */}
                  <div className="space-y-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {t('analysetafel.contractKiezer.niveauLabel')}
                    </span>
                    <div className="grid grid-cols-7 gap-1">
                      {([1, 2, 3, 4, 5, 6, 7] as const).map((lvl) => {
                        const actief = gekozenNiveau === lvl;
                        return (
                          <button
                            key={lvl}
                            type="button"
                            data-testid={`contract-kiezer-niveau-${lvl}`}
                            aria-pressed={actief}
                            onClick={() => setGekozenNiveau(lvl)}
                            className={`h-8 rounded-lg border font-bold tabular-nums transition-colors cursor-pointer ${
                              actief
                                ? 'bg-[#1E5631] text-white border-[#1E5631]'
                                : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                            }`}
                          >
                            {lvl}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* 2. Troefkleur (♣, ♦, ♥, ♠, SA/NT) */}
                  <div className="space-y-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {t('analysetafel.contractKiezer.troefLabel')}
                    </span>
                    <div className="grid grid-cols-5 gap-1">
                      {(
                        [
                          { id: 'klaveren', label: '♣', isRood: false },
                          { id: 'ruiten', label: '♦', isRood: true },
                          { id: 'harten', label: '♥', isRood: true },
                          { id: 'schoppen', label: '♠', isRood: false },
                          {
                            id: 'SA',
                            label: t('analysetafel.contractKiezer.saKort'),
                            isRood: false,
                          },
                        ] as const
                      ).map((tr) => {
                        const actief = gekozenTroef === tr.id;
                        return (
                          <button
                            key={tr.id}
                            type="button"
                            data-testid={`contract-kiezer-troef-${tr.id}`}
                            aria-pressed={actief}
                            onClick={() => setGekozenTroef(tr.id)}
                            className={`h-8 rounded-lg border font-bold text-sm transition-colors cursor-pointer ${
                              actief
                                ? 'bg-[#1E5631] text-white border-[#1E5631]'
                                : tr.isRood
                                  ? 'bg-slate-50 dark:bg-slate-800 text-rose-600 dark:text-rose-400 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                                  : 'bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                            }`}
                          >
                            {tr.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* 3. Doublering (-, X, XX) */}
                  <div className="space-y-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {t('analysetafel.contractKiezer.doubleringLabel')}
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(['-', 'X', 'XX'] as const).map((dbl) => {
                        const actief = gekozenDoublering === dbl;
                        return (
                          <button
                            key={dbl}
                            type="button"
                            data-testid={`contract-kiezer-dbl-${dbl}`}
                            aria-pressed={actief}
                            onClick={() => setGekozenDoublering(dbl)}
                            className={`h-8 rounded-lg border font-bold transition-colors cursor-pointer ${
                              actief
                                ? dbl === 'X'
                                  ? 'bg-rose-600 text-white border-rose-600'
                                  : dbl === 'XX'
                                    ? 'bg-indigo-600 text-white border-indigo-600'
                                    : 'bg-[#1E5631] text-white border-[#1E5631]'
                                : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                            }`}
                          >
                            {dbl}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* 4. Leider (Noord, Oost, Zuid, West) */}
                  <div className="space-y-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {t('analysetafel.contractKiezer.leiderLabel')}
                    </span>
                    <div className="grid grid-cols-4 gap-1">
                      {(['Noord', 'Oost', 'Zuid', 'West'] as const).map((seat) => {
                        const actief = gekozenLeider === seat;
                        return (
                          <button
                            key={seat}
                            type="button"
                            data-testid={`contract-kiezer-leider-${seat}`}
                            aria-pressed={actief}
                            onClick={() => setGekozenLeider(seat)}
                            className={`h-8 rounded-lg border font-semibold text-[11px] transition-colors cursor-pointer truncate px-1 ${
                              actief
                                ? 'bg-[#1E5631] text-white border-[#1E5631]'
                                : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                            }`}
                          >
                            {formatWindrichting(seat, taal, { volledig: true })}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Preview + Toepassen */}
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-slate-800 dark:text-slate-100 tabular-nums truncate">
                      {gekozenNiveau}
                      {gekozenTroef === 'klaveren'
                        ? '♣'
                        : gekozenTroef === 'ruiten'
                          ? '♦'
                          : gekozenTroef === 'harten'
                            ? '♥'
                            : gekozenTroef === 'schoppen'
                              ? '♠'
                              : t('analysetafel.contractKiezer.saKort')}
                      {gekozenDoublering === '-' ? '' : gekozenDoublering}{' '}
                      {t('analysetafel.contractKiezer.doorVerbinding')}{' '}
                      {formatWindrichting(gekozenLeider, taal, { volledig: true })}
                    </span>
                    <button
                      type="button"
                      data-testid="contract-kiezer-toepassen-btn"
                      onClick={handlePasHandmatigContractToe}
                      className="min-h-[34px] px-3 py-1.5 rounded-lg bg-[#1E5631] hover:bg-[#163E23] text-white font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {t('analysetafel.contractKiezer.toepassenKnop')}
                    </button>
                  </div>

                  {origineelActiefSpel && (
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate tabular-nums">
                        {t('analysetafel.contractKiezer.origineelLabel')}{' '}
                        <strong className="text-slate-700 dark:text-slate-200">
                          {origineelActiefSpel.isRondgepast
                            ? t('analysetafel.sidebar.rondgepast')
                            : origineelActiefSpel.contractString || '-'}
                        </strong>
                      </span>
                      <button
                        type="button"
                        data-testid="contract-kiezer-herstel-btn"
                        onClick={handleHerstelOrigineelContract}
                        className="min-h-[30px] inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-600 font-semibold text-[11px] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>{t('analysetafel.contractKiezer.herstelOrigineelKnop')}</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Gecombineerde PBN-actie: Importeer PBN (enkel spel of hele zitting) + Exporteer PBN */}
          <div
            data-testid="analysetafel-pbn-actie-groep"
            className="relative inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-2xs"
          >
            <input
              ref={pbnFileInputRef}
              type="file"
              accept=".pbn,.txt,text/plain"
              data-testid="analysetafel-pbn-file-input"
              onChange={handlePbnBestandGekozen}
              className="hidden"
            />
            <button
              type="button"
              data-testid="import-pbn-btn"
              aria-expanded={pbnMenuOpen}
              onClick={() => {
                setContractKiezerOpen(false);
                setPbnMenuOpen((prev) => !prev);
              }}
              className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-l-lg border-r border-slate-200 dark:border-slate-700 transition-colors cursor-pointer whitespace-nowrap"
              title={t('analysetafel.importeerPbnTitle')}
            >
              <Upload className="w-3.5 h-3.5 text-[#1E5631] dark:text-emerald-400 shrink-0" />
              <span>{t('analysetafel.importeerPbn')}</span>
            </button>

            <button
              type="button"
              data-testid={activeGame ? 'export-pbn-btn' : 'export-pbn-btn-free'}
              onClick={handleExporteerPbn}
              className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-r-lg transition-colors cursor-pointer whitespace-nowrap"
              title={t('analysetafel.exporteerPbnTitle')}
            >
              <Download className="w-3.5 h-3.5 text-[#1E5631] dark:text-emerald-400 shrink-0" />
              <span>{t('analysetafel.exporteerPbn')}</span>
            </button>

            {pbnMenuOpen && (
              <div
                data-testid="analysetafel-pbn-popover"
                role="dialog"
                aria-label={t('analysetafel.pbnMenuTitel')}
                className="absolute right-0 top-full mt-2 z-50 w-[320px] sm:w-[380px] p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl space-y-3 text-xs"
              >
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
                  <span className="font-bold text-slate-900 dark:text-slate-100">
                    {t('analysetafel.pbnMenuTitel')}
                  </span>
                  <button
                    type="button"
                    aria-label={t('analysetafel.pbnSluitMenuAria')}
                    onClick={() => setPbnMenuOpen(false)}
                    className="p-1 rounded-md text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                {pbnFoutmelding && (
                  <div
                    data-testid="analysetafel-pbn-foutmelding"
                    role="alert"
                    className="px-3 py-2 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs font-medium"
                  >
                    {pbnFoutmelding}
                  </div>
                )}

                <div className="space-y-2">
                  <button
                    type="button"
                    data-testid="analysetafel-pbn-kies-bestand-btn"
                    onClick={() => pbnFileInputRef.current?.click()}
                    className="w-full min-h-[36px] px-3 py-1.5 rounded-lg bg-[#1E5631] hover:bg-[#163E23] text-white font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5 shrink-0" />
                    <span>{t('analysetafel.pbnKiesBestandKnop')}</span>
                  </button>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="analysetafel-pbn-textarea"
                      className="block text-[11px] font-medium text-slate-600 dark:text-slate-300"
                    >
                      {t('analysetafel.pbnPlakLabel')}
                    </label>
                    <textarea
                      id="analysetafel-pbn-textarea"
                      data-testid="analysetafel-pbn-plak-textarea"
                      rows={4}
                      value={pbnPlakTekst}
                      onChange={(e) => setPbnPlakTekst(e.target.value)}
                      placeholder={t('analysetafel.pbnPlakPlaceholder')}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 font-mono text-[11px] focus:outline-hidden focus:ring-2 focus:ring-[#1E5631]"
                    />
                    <button
                      type="button"
                      data-testid="analysetafel-pbn-laad-tekst-btn"
                      onClick={() => verwerkPbnInhoudVoorZitting(pbnPlakTekst)}
                      className="w-full min-h-[34px] px-3 py-1.5 rounded-lg bg-[#1E5631] hover:bg-[#163E23] dark:bg-slate-700 dark:hover:bg-slate-600 text-white font-semibold transition-colors cursor-pointer"
                    >
                      {t('analysetafel.pbnLaadZittingKnop')}
                    </button>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-col gap-1.5">
                  <button
                    type="button"
                    data-testid="analysetafel-pbn-export-huidig-btn"
                    onClick={() => {
                      handleExporteerPbn();
                      setPbnMenuOpen(false);
                    }}
                    className="w-full min-h-[34px] px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-[#1E5631] dark:text-emerald-400 shrink-0" />
                    <span>{t('analysetafel.pbnExportHuidigKnop')}</span>
                  </button>
                  {games.length > 0 && (
                    <button
                      type="button"
                      data-testid="analysetafel-pbn-export-zitting-btn"
                      onClick={handleExporteerHeleZittingPbn}
                      className="w-full min-h-[34px] px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-200 dark:border-emerald-800 text-[#1E5631] dark:text-emerald-200 font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer tabular-nums"
                    >
                      <Download className="w-3.5 h-3.5 text-[#1E5631] dark:text-emerald-400 shrink-0" />
                      <span>
                        {t('analysetafel.pbnExportZittingKnop', {
                          count: games.length,
                        })}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {activeGame || composedInspectie ? (
            <button
              type="button"
              onClick={() => {
                onClearComposedInspectie?.();
                setActiveGameId(null);
                setBranchReplayStep(0);
                setCustomPlayedCards(null);
                setCustomCardPlayTraces(null);
              }}
              className="min-h-[34px] inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{t('analysetafel.terugNaarVrijBord')}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleNieuweDeal}
              className="min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold text-white bg-[#1E5631] rounded-lg hover:bg-[#163E23] transition-colors cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{t('analysetafel.deelNieuweKaarten')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Desktop-prioriteit: gebalanceerd speelvlak naast ruime analysekolom (420-450px voor DDS-tabel zonder horizontale scrollbalk) op Desktop (xl+), nette verticale stapeling op Tablet en Mobile (< xl) */}
      <div
        data-testid="analyse-layout-grid"
        className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.65fr)_minmax(420px,450px)] 2xl:grid-cols-[minmax(0,1.75fr)_minmax(460px,510px)] gap-4 xl:gap-5 2xl:gap-6 items-start"
      >
        {/* LINKERKOLOM: Rustige Groene Vilt-tafel & Strakke Slag-navigatie */}
        <div className="min-w-0 space-y-3 sm:space-y-3.5">
          {/* Groene Vilt-tafel (#0F5132) met ruime kompas-indeling */}
          <div
            data-testid="analysetafel-vilt"
            data-kaart-weergave={effectieveKaartWeergave}
            className={`relative ${
              isKaartWeergaveOverlappend ? 'p-2.5 sm:p-5' : 'p-3.5 sm:p-5'
            } rounded-2xl bg-[#0F5132] border border-[#0b3d26] shadow-md overflow-hidden`}
          >
            <div className="relative z-10 space-y-2.5 sm:space-y-3">
              {/* Rustige bovenstrook op het vilt voor DD-kaartwaarden schakelaar en kaartweergave-schakelaar (<> / ><) zonder overlap op Noord (Zero Layout Shift) */}
              <div className="h-7 flex items-center justify-end gap-1.5">
                {isUitgebreideAnalyse && (
                  <button
                    type="button"
                    data-testid="analysetafel-dd-kaartwaarden-toggle"
                    aria-pressed={toonAlleDdsKaartWaarden}
                    title={t('analysetafel.ddKaartWaardenTitle')}
                    onClick={() => setToonAlleDdsKaartWaarden((prev) => !prev)}
                    className={`h-7 inline-flex items-center gap-1 px-2 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer shrink-0 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                      toonAlleDdsKaartWaarden
                        ? 'bg-[#1E5631] border-amber-400/70 text-white hover:bg-[#163E23]'
                        : 'bg-white/95 border-slate-200 text-slate-700 hover:bg-white'
                    }`}
                  >
                    <Eye className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>{t('analysetafel.ddKaartWaardenKnop')}</span>
                  </button>
                )}
                <button
                  type="button"
                  data-testid="analysetafel-kaartweergave-toggle"
                  aria-pressed={isKaartWeergaveOverlappend}
                  aria-label={kaartWeergaveToggleLabel}
                  title={kaartWeergaveToggleLabel}
                  onClick={handleToggleKaartWeergave}
                  className={`w-7 h-7 inline-flex items-center justify-center rounded-lg border transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                    isKaartWeergaveOverlappend
                      ? 'bg-[#1E5631] border-amber-400/70 text-amber-200 hover:bg-[#163E23]'
                      : 'bg-white/95 border-slate-200 text-slate-700 hover:bg-white'
                  }`}
                >
                  {isKaartWeergaveOverlappend ? (
                    <ChevronsLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <ChevronsRightLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                </button>
              </div>

              {/* Noord (bovenaan, kaarten op 1 rij) */}
              <div
                data-testid="kaartentafel-hand-north"
                className="max-w-3xl mx-auto 2xl:max-w-4xl"
              >
                <HandView
                  hand={displayDeal.north}
                  windrichting="Noord"
                  opEenRij={true}
                  rustigeWeergave={true}
                  actief={spelerAanZet === 'north'}
                  rolLabel={getRoleForSeat('Noord')}
                  kaartSet={kaartSet}
                  kaartWeergaveModus={effectieveKaartWeergave}
                  onKaartKlik={(kaart) => handleKaartKlikNaspeel(kaart, 'north')}
                  geselecteerdeKaart={geselecteerdeKaart}
                  kaartEvaluaties={
                    isUitgebreideAnalyse
                      ? kaartEvaluatiesPerSpeler.north
                      : undefined
                  }
                  toonDdsMarkering={
                    isUitgebreideAnalyse && spelerAanZet === 'north'
                  }
                  ddsAlleenBijInteractie={!toonAlleDdsKaartWaarden}
                  onKaartHover={isUitgebreideAnalyse ? setHoveredKaart : undefined}
                  hoveredKaart={isUitgebreideAnalyse ? hoveredKaart : null}
                />
              </div>

              {/* Middenrij: West - Ruime Centrale Slagzone & Kompas - Oost */}
              <div
                className={`grid grid-cols-2 md:grid-cols-[minmax(0,1fr)_248px_minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_264px_minmax(0,1fr)] 2xl:grid-cols-[minmax(0,1fr)_300px_minmax(0,1fr)] ${
                  isKaartWeergaveOverlappend ? 'gap-2 sm:gap-3.5' : 'gap-3 sm:gap-3.5'
                } items-center`}
              >
                <div
                  data-testid="kaartentafel-hand-west"
                  className="min-w-0 order-2 md:order-1"
                >
                  <HandView
                    hand={displayDeal.west}
                    windrichting="West"
                    compact={true}
                    rustigeWeergave={true}
                    actief={spelerAanZet === 'west'}
                    rolLabel={getRoleForSeat('West')}
                    kaartSet={kaartSet}
                    kaartWeergaveModus={effectieveKaartWeergave}
                    onKaartKlik={(kaart) => handleKaartKlikNaspeel(kaart, 'west')}
                    geselecteerdeKaart={geselecteerdeKaart}
                    kaartEvaluaties={
                      isUitgebreideAnalyse
                        ? kaartEvaluatiesPerSpeler.west
                        : undefined
                    }
                    toonDdsMarkering={
                      isUitgebreideAnalyse && spelerAanZet === 'west'
                    }
                    ddsAlleenBijInteractie={!toonAlleDdsKaartWaarden}
                    onKaartHover={isUitgebreideAnalyse ? setHoveredKaart : undefined}
                    hoveredKaart={isUitgebreideAnalyse ? hoveredKaart : null}
                  />
                </div>

                {/* Ruime Centrale Slagzone & Bordkompas */}
                <div className="col-span-2 md:col-span-1 order-1 md:order-2 flex flex-col items-center justify-center">
                  <div
                    data-testid="actieve-slag-arena"
                    className="w-full max-w-[248px] lg:max-w-[264px] 2xl:max-w-[300px] h-[236px] md:h-[264px] 2xl:h-[296px] p-2.5 sm:p-3 rounded-2xl bg-[#0b3d26]/95 border-2 border-emerald-700/60 shadow-lg text-center text-white flex flex-col justify-between"
                  >
                    <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-emerald-200 border-b border-emerald-800/80 pb-1">
                      <span className="font-bold text-white truncate">
                        {activeGame?.contractString
                          ? `#${activeGame.boardNumber ?? boardNumber} · ${activeGame.contractString}`
                          : t('analysetafel.bordHash', {
                              board: activeGame?.boardNumber ?? boardNumber,
                            })}
                      </span>
                      <span className="shrink-0">
                        {t('analysetafel.geverKort', {
                          gever: formatWindrichting(
                            activeGame ? activeGame.gever : boardInfo.dealer,
                            taal
                          ),
                        })}
                      </span>
                    </div>

                    {/* Altijd 4 ruimtelijke slots (N boven, W links, O/E rechts, Z/S onder) met vaste size="md" kaartsleuven (Zero Layout Shift) */}
                    <div className="grid grid-cols-3 gap-1.5 items-center justify-items-center my-auto py-0.5">
                      <div />
                      {/* Noord */}
                      <div
                        data-testid="slag-arena-slot-north"
                        className="flex flex-col items-center justify-center min-w-[52px] h-[74px] min-h-[74px]"
                      >
                        <span
                          className={`text-[10px] font-mono font-bold leading-tight px-1.5 rounded mb-0.5 ${
                            !activeGame && isNsKwetsbaar
                              ? 'bg-red-600 text-white'
                              : 'text-emerald-200'
                          }`}
                        >
                          {formatWindrichting('north', taal)}
                        </span>
                        <div className="w-10 h-14 mybridge-card-fluid-md shrink-0 flex items-center justify-center">
                          {trickCardForSeat('north') ? (
                            <CardComponent kaart={trickCardForSeat('north')!.kaart} size="md" />
                          ) : (
                            <div className="w-10 h-14 mybridge-card-fluid-md rounded-md border border-emerald-700/50 bg-emerald-950/30 shrink-0" />
                          )}
                        </div>
                      </div>
                      <div />

                      {/* West */}
                      <div
                        data-testid="slag-arena-slot-west"
                        className="flex flex-col items-center justify-center min-w-[52px] h-[74px] min-h-[74px]"
                      >
                        <span
                          className={`text-[10px] font-mono font-bold leading-tight px-1.5 rounded mb-0.5 ${
                            !activeGame && isOwKwetsbaar
                              ? 'bg-red-600 text-white'
                              : 'text-emerald-200'
                          }`}
                        >
                          {formatWindrichting('west', taal)}
                        </span>
                        <div className="w-10 h-14 mybridge-card-fluid-md shrink-0 flex items-center justify-center">
                          {trickCardForSeat('west') ? (
                            <CardComponent kaart={trickCardForSeat('west')!.kaart} size="md" />
                          ) : (
                            <div className="w-10 h-14 mybridge-card-fluid-md rounded-md border border-emerald-700/50 bg-emerald-950/30 shrink-0" />
                          )}
                        </div>
                      </div>

                      {/* Midden Kompas-badge */}
                      <div className="w-9 h-9 rounded-full bg-emerald-950/80 border border-emerald-700/70 flex items-center justify-center text-[11px] font-mono font-bold tabular-nums text-emerald-200 shrink-0">
                        {activeGame ? `${currentTrickCards.length}/4` : `#${boardNumber}`}
                      </div>

                      {/* Oost */}
                      <div
                        data-testid="slag-arena-slot-east"
                        className="flex flex-col items-center justify-center min-w-[52px] h-[74px] min-h-[74px]"
                      >
                        <span
                          className={`text-[10px] font-mono font-bold leading-tight px-1.5 rounded mb-0.5 ${
                            !activeGame && isOwKwetsbaar
                              ? 'bg-red-600 text-white'
                              : 'text-emerald-200'
                          }`}
                        >
                          {formatWindrichting('east', taal)}
                        </span>
                        <div className="w-10 h-14 mybridge-card-fluid-md shrink-0 flex items-center justify-center">
                          {trickCardForSeat('east') ? (
                            <CardComponent kaart={trickCardForSeat('east')!.kaart} size="md" />
                          ) : (
                            <div className="w-10 h-14 mybridge-card-fluid-md rounded-md border border-emerald-700/50 bg-emerald-950/30 shrink-0" />
                          )}
                        </div>
                      </div>

                      <div />
                      {/* Zuid */}
                      <div
                        data-testid="slag-arena-slot-south"
                        className="flex flex-col items-center justify-center min-w-[52px] h-[74px] min-h-[74px]"
                      >
                        <div className="w-10 h-14 mybridge-card-fluid-md shrink-0 flex items-center justify-center">
                          {trickCardForSeat('south') ? (
                            <CardComponent kaart={trickCardForSeat('south')!.kaart} size="md" />
                          ) : (
                            <div className="w-10 h-14 mybridge-card-fluid-md rounded-md border border-emerald-700/50 bg-emerald-950/30 shrink-0" />
                          )}
                        </div>
                        <span
                          className={`text-[10px] font-mono font-bold leading-tight px-1.5 rounded mt-0.5 ${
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

                    <div className="h-5 min-h-5 flex items-center justify-center text-[10px] text-emerald-100/90 font-medium pt-1 border-t border-emerald-800/80 truncate tabular-nums">
                      {actieveKwetsbaarheidTekst}
                    </div>
                  </div>
                </div>

                <div
                  data-testid="kaartentafel-hand-east"
                  className="min-w-0 order-3"
                >
                  <HandView
                    hand={displayDeal.east}
                    windrichting="Oost"
                    compact={true}
                    rustigeWeergave={true}
                    actief={spelerAanZet === 'east'}
                    rolLabel={getRoleForSeat('Oost')}
                    kaartSet={kaartSet}
                    kaartWeergaveModus={effectieveKaartWeergave}
                    onKaartKlik={(kaart) => handleKaartKlikNaspeel(kaart, 'east')}
                    geselecteerdeKaart={geselecteerdeKaart}
                    kaartEvaluaties={
                      isUitgebreideAnalyse
                        ? kaartEvaluatiesPerSpeler.east
                        : undefined
                    }
                    toonDdsMarkering={
                      isUitgebreideAnalyse && spelerAanZet === 'east'
                    }
                    ddsAlleenBijInteractie={!toonAlleDdsKaartWaarden}
                    onKaartHover={isUitgebreideAnalyse ? setHoveredKaart : undefined}
                    hoveredKaart={isUitgebreideAnalyse ? hoveredKaart : null}
                  />
                </div>
              </div>

              {/* Zuid (onderaan, kaarten op 1 rij) */}
              <div
                data-testid="kaartentafel-hand-south"
                className="max-w-3xl mx-auto 2xl:max-w-4xl"
              >
                <HandView
                  hand={displayDeal.south}
                  windrichting="Zuid"
                  opEenRij={true}
                  rustigeWeergave={true}
                  actief={spelerAanZet === 'south'}
                  rolLabel={getRoleForSeat('Zuid')}
                  kaartSet={kaartSet}
                  kaartWeergaveModus={effectieveKaartWeergave}
                  onKaartKlik={(kaart) => handleKaartKlikNaspeel(kaart, 'south')}
                  geselecteerdeKaart={geselecteerdeKaart}
                  kaartEvaluaties={
                    isUitgebreideAnalyse
                      ? kaartEvaluatiesPerSpeler.south
                      : undefined
                  }
                  toonDdsMarkering={
                    isUitgebreideAnalyse && spelerAanZet === 'south'
                  }
                  ddsAlleenBijInteractie={!toonAlleDdsKaartWaarden}
                  onKaartHover={isUitgebreideAnalyse ? setHoveredKaart : undefined}
                  hoveredKaart={isUitgebreideAnalyse ? hoveredKaart : null}
                />
              </div>
            </div>

            {/* DDS Kaartinspectie Strip uitsluitend in Trainer-/Developer-modus (vaste hoogte voorkomt layout-shift bij hover/klik) */}
            {isUitgebreideAnalyse && (
              <div className="h-10 mt-2.5 shrink-0 relative z-10">
                {actieveInspectieEvaluatie ? (
                  <div
                    data-testid="dds-kaart-inspectie"
                    className="h-full px-3 bg-white/95 dark:bg-slate-900/95 border border-emerald-600/40 dark:border-emerald-700/60 rounded-xl text-slate-900 dark:text-white text-xs flex items-center justify-between gap-2 overflow-hidden"
                  >
                    <div className="flex items-center gap-2 min-w-0 truncate">
                      <span className="font-bold text-sm text-[#1E5631] dark:text-emerald-400 font-mono shrink-0">
                        {formatKaart(
                          actieveInspectieEvaluatie.evaluatie.kaart,
                          taal
                        )}
                      </span>
                      <span className="text-slate-600 dark:text-slate-300 shrink-0">
                        (
                        {formatWindrichting(
                          actieveInspectieEvaluatie.speler,
                          taal,
                          { volledig: true }
                        )}
                        )
                      </span>
                      <span aria-hidden="true" className="text-slate-400 dark:text-slate-600 shrink-0">
                        ·
                      </span>
                      <span className="font-semibold text-slate-800 dark:text-slate-100 tabular-nums truncate">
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
                              : 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {actieveInspectieEvaluatie.evaluatie.isOptimaal
                          ? t('analysetafel.optimaal')
                          : actieveInspectieEvaluatie.evaluatie.isUitschot
                            ? Math.abs(
                                actieveInspectieEvaluatie.evaluatie.slagenVerschil
                              ) === 1
                              ? t('analysetafel.uitschot', {
                                  verschil: 1,
                                })
                              : t('analysetafel.uitschotMeervoud', {
                                  verschil: Math.abs(
                                    actieveInspectieEvaluatie.evaluatie
                                      .slagenVerschil
                                  ),
                                })
                            : t('analysetafel.speelbaar')}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="h-full px-3 bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-600 dark:text-slate-300 text-[11px] flex items-center justify-between gap-2">
                    <span className="truncate">{t('analysetafel.hoverTip')}</span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Strakke Slag-navigatiebalk met vaste layout (tabular-nums) en zonder visuele ruis */}
          <div
            data-testid="naspeel-navigatiebalk"
            className="p-2.5 sm:p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xs space-y-2"
          >
            <div className="min-h-[28px] flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-700 dark:text-slate-300 tabular-nums">
                <Layers className="w-4 h-4 text-[#1E5631] dark:text-emerald-400 shrink-0" />
                <span
                  data-testid="replay-counter"
                  className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums"
                >
                  {(() => {
                    const totaalSlagen =
                      maxReplaySteps > 0 ? Math.max(1, Math.ceil(maxReplaySteps / 4)) : 0;
                    const huidigeSlag =
                      maxReplaySteps > 0
                        ? Math.min(
                            totaalSlagen,
                            Math.floor(Math.max(0, currentReplayStep - 1) / 4) + 1
                          )
                        : 0;
                    return t('analysetafel.slagTeller', {
                      slag: huidigeSlag,
                      totaal: totaalSlagen,
                      stap: currentReplayStep,
                      max: maxReplaySteps,
                    });
                  })()}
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

              {customPlayedCards !== null && (
                <div
                  data-testid="replay-alternative-branch-banner"
                  className="inline-flex items-center gap-2 px-2.5 py-1 bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-700 rounded-lg text-amber-950 dark:text-amber-200 text-xs"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span className="font-semibold whitespace-nowrap">
                    {t('analysetafel.alternatieveLijnTitel')}
                  </span>
                  <button
                    type="button"
                    data-testid="replay-reset-branch-btn"
                    onClick={handleResetAlternativeBranch}
                    className="inline-flex items-center gap-1 px-2 py-0.5 bg-amber-700 hover:bg-amber-800 text-white rounded text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                  >
                    <Undo2 className="w-3 h-3" />
                    <span>{t('analysetafel.herstelOrigineel')}</span>
                  </button>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">

              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  data-testid="replay-start-btn"
                  onClick={() => {
                    updateReplayStep(0);
                    setIsAutoPlaying(false);
                  }}
                  className="min-h-[40px] px-2.5 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg cursor-pointer text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap"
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
                  className="min-h-[40px] px-2.5 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg cursor-pointer text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap"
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
                  className="min-h-[40px] px-2.5 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 rounded-lg cursor-pointer text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                  title={t('analysetafel.vorigeKaartTitle')}
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>{t('analysetafel.vorige')}</span>
                </button>

                <button
                  type="button"
                  data-testid="replay-play-pause-btn"
                  onClick={() => setIsAutoPlaying((prev) => !prev)}
                  className={`min-w-[40px] min-h-[40px] p-2 inline-flex items-center justify-center rounded-lg cursor-pointer text-white ${
                    isAutoPlaying
                      ? 'bg-amber-600 hover:bg-amber-700'
                      : 'bg-[#1E5631] hover:bg-[#163E23]'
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
                  className="min-h-[40px] px-2.5 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 rounded-lg cursor-pointer text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap"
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
                  className="min-h-[40px] px-2.5 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg cursor-pointer text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap"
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
                  className="min-h-[40px] px-2.5 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg cursor-pointer text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                  title={t('analysetafel.laatsteSlagTitle')}
                >
                  <span>{t('analysetafel.laatsteSlag')}</span>
                  <span className="sr-only">{t('analysetafel.eindeSr')}</span>
                  <SkipForward className="w-3.5 h-3.5" />
                </button>

                {ddsPanelElement && (
                  <button
                    type="button"
                    data-testid="dds-matrix-toggle-btn"
                    aria-pressed={currentSidebarTab === 'overview'}
                    onClick={() => {
                      const nextTab: AnalyseSidebarTab =
                        currentSidebarTab === 'overview'
                          ? activeGame && activeGame.slagen.length > 0
                            ? 'play'
                            : 'bidding'
                          : 'overview';
                      vraagSidebarTabAan(nextTab, nextTab === 'overview');
                    }}
                    className={`min-h-[40px] px-2.5 py-1.5 rounded-lg cursor-pointer text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap border transition-colors ${
                      currentSidebarTab === 'overview'
                        ? 'bg-[#1E5631] text-white border-[#1E5631]'
                        : 'bg-emerald-50 dark:bg-emerald-950/50 text-[#1E5631] dark:text-emerald-200 border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/50'
                    }`}
                  >
                    <BarChart2 className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {currentSidebarTab === 'overview'
                        ? t('analysetafel.ddsToggleVerberg')
                        : t('analysetafel.ddsToggleToon')}
                    </span>
                  </button>
                )}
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
                className="w-full accent-[#1E5631] bg-slate-100 dark:bg-slate-800 h-2 rounded-lg cursor-pointer"
              />
            )}
          </div>

          {/* Biedbox uitsluitend zichtbaar op Vrij Bord (niet tijdens/na afspel van opgeslagen spellen of handwerkplaats-compositie) */}
          {!activeGame && !composedInspectie && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
                  {t('analysetafel.oefenveilingLabel')}
                </span>
                {biedHistorie.length > 0 && (
                  <button
                    type="button"
                    onClick={handleResetVeiling}
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium text-slate-600 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg cursor-pointer shadow-xs"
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
                    ? (_bod, _speler, index) => {
                        setBoardDevBidIndex(index);
                        vraagSidebarTabAan('bidding', false);
                      }
                    : undefined
                }
              />
            </div>
          )}
        </div>

        {/* RECHTERKOLOM (420-450px op Desktop xl+ / direct onder replay op Tablet & Mobile): Rolbewuste Analyse-Sidebar */}
        <div className="w-full xl:sticky xl:top-20 space-y-3">
          {activeGame?.clubavondReferentie && (() => {
            let eigenResultaat: ClubavondEigenResultaatInvoer | null = null;
            const declarerCode: 'N' | 'E' | 'S' | 'W' | undefined =
              activeGame.leider === 'Noord'
                ? 'N'
                : activeGame.leider === 'Oost'
                  ? 'E'
                  : activeGame.leider === 'Zuid'
                    ? 'S'
                    : activeGame.leider === 'West'
                      ? 'W'
                      : activeGame.contract?.declarer
                        ? (activeGame.contract.declarer[0].toUpperCase() as
                            | 'N'
                            | 'E'
                            | 'S'
                            | 'W')
                        : undefined;

            const isDeclarerEw = declarerCode === 'E' || declarerCode === 'W';

            if (activeGame.isRondgepast) {
              eigenResultaat = {
                contract: 'PASS',
                scoreNs: 0,
              };
            } else if (
              customPlayedCards !== null &&
              replayState.voltooideSlagen.length === 13 &&
              activeGame.contract
            ) {
              const leiderSlagen = replayState.voltooideSlagen.filter((s) => {
                const winIsEw = s.winnaar === 'Oost' || s.winnaar === 'West';
                return isDeclarerEw ? winIsEw : !winIsEw;
              }).length;
              try {
                const scoreObj = calculateScore(
                  activeGame.contract,
                  leiderSlagen,
                  activeGame.vulnerability
                );
                eigenResultaat = {
                  contract: activeGame.contractString,
                  declarer: declarerCode,
                  tricksMade: leiderSlagen,
                  scoreNs: scoreObj.nsScore,
                };
              } catch {
                eigenResultaat = null;
              }
            } else if (activeGame.contract && activeGame.tricksMade !== undefined) {
              try {
                const scoreObj = calculateScore(
                  activeGame.contract,
                  activeGame.tricksMade,
                  activeGame.vulnerability
                );
                eigenResultaat = {
                  contract: activeGame.contractString,
                  declarer: declarerCode,
                  tricksMade: activeGame.tricksMade,
                  scoreNs: scoreObj.nsScore,
                };
              } catch {
                eigenResultaat = {
                  contract: activeGame.contractString,
                  declarer: declarerCode,
                  tricksMade: activeGame.tricksMade,
                  scoreNs: isDeclarerEw ? -activeGame.score : activeGame.score,
                };
              }
            } else if (
              activeGame.tricksMade !== undefined ||
              (activeGame.contractString &&
                activeGame.contractString.trim() !== '' &&
                activeGame.contractString.trim() !== '-')
            ) {
              eigenResultaat = {
                contract: activeGame.contractString,
                declarer: declarerCode,
                tricksMade: activeGame.tricksMade,
                scoreNs: isDeclarerEw ? -activeGame.score : activeGame.score,
              };
            }

            return (
              <ClubavondVergelijkingKaart
                referentie={activeGame.clubavondReferentie}
                eigenResultaat={eigenResultaat}
                testId="analysetafel-clubavond-vergelijking"
              />
            );
          })()}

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
              isSyncedWithAnalyseStore
                ? analyse.activeBidIndex
                : activeGame
                  ? null
                  : boardDevBidIndex
            }
            onSelectBidIndex={(idx) => {
              if (activeGame) {
                selecteerBodIndex(idx);
              } else {
                setBoardDevBidIndex(idx);
              }
            }}
            onSelectPlay={handleSelectTrickPlay}
            mode={analyseModus}
            onToggleMode={handleToggleSidebarMode}
            kaartSet={kaartSet}
            signalSystem={preferences.signalSystem ?? 'STANDARD_HIGH_LOW'}
            initialTab={initialSidebarTab}
            requestedTab={sidebarRequestedTab}
            requestedTabVersion={sidebarRequestedTabVersion}
            onActiveTabChange={setCurrentSidebarTab}
            allGames={games}
            onSelectGame={(id) => {
              onClearComposedInspectie?.();
              setActiveGameId(id);
              setBranchReplayStep(0);
              setCustomPlayedCards(null);
              setCustomCardPlayTraces(null);
            }}
            optimaalSamenvatting={
              isUitgebreideAnalyse && optimaalResultaat
                ? formatParOptimumSamenvatting(
                    optimaalResultaat.algemeenOptimum,
                    taal
                  )
                : null
            }
            nzOptimum={
              isUitgebreideAnalyse && optimaalResultaat
                ? formatPartijOptimumSamenvatting(
                    optimaalResultaat.noordZuid,
                    taal
                  )
                : null
            }
            owOptimum={
              isUitgebreideAnalyse && optimaalResultaat
                ? formatPartijOptimumSamenvatting(
                    optimaalResultaat.oostWest,
                    taal
                  )
                : null
            }
            ddsPanel={ddsPanelElement}
            ddsStatusBanner={ddsStatusBannerElement}
            composedMeta={composedInspectie ?? null}
            practiceBids={biedHistorie}
            practiceDealer={dealerVolledig}
            practiceDeal={actieveDeal}
            speelplan={speelplanOverzicht}
          />
        </div>
      </div>
    </div>
  );
}
