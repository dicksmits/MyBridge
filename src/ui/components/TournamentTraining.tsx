import { useState, useMemo, useEffect, type ReactElement } from 'react';
import type {
  HistoricalTournament,
  HistoricalBoard,
  ScoreFrequencyResult,
} from '../../engine/tournament/historicalTournament';
import {
  evaluateScoreAgainstFrequency,
  formatRrsBiddingTokensNl,
  formatRrsContractNl,
  formatRrsLeadNl,
  historicalBoardToCompletedGame,
  bepaalEducatiefCommentaarVoorTaal,
} from '../../engine/tournament/historicalTournament';
import { addCompletedGame, setActiveGameId } from '../../store/gameHistoryStore';
import { useTranslation } from '../../i18n';
import {
  type RollingTournamentStanding,
  createInitialTournamentStanding,
  recordBoardResult,
  resetBoardResult,
  resetAllResults,
  exportTournamentResultsAsJson,
  exportTournamentResultsAsPbn,
} from '../../engine/tournament/rollingScore';
import { Kleur, Rang, type Hand, type Kaart } from '../../types/cards';
import { evaluerenHand } from '../../engine/evaluator';
import {
  KLEUR_NAMEN,
  KLEUR_SYMBOLEN,
  KLEUR_VOLGORDE,
  RANG_NEDERLANDS,
  RANG_VOLGORDE,
} from '../bridgeConstants';
import { getStoredPreferences } from '../../utils/playerPreferences';
import { getSuitColorClass } from '../../utils/suitColors';
import {
  Trophy,
  BookOpen,
  BarChart3,
  Award,
  RefreshCw,
  Layers,
  Download,
  PlayCircle,
  CheckCircle2,
  AlertCircle,
  FileText,
  FileCode,
  RotateCcw,
  Lock,
  Eye,
  LogOut,
  Users,
  ChevronDown,
  ChevronUp,
  Search,
} from 'lucide-react';
import {
  isViertallenTournament,
  berekenTeamsMatchStanding,
} from '../../engine/tournament/teamsImpTournament';
import {
  type ToernooiTelMethode,
  berekenButlerToernooiStand,
  berekenButlerVoorSpel,
  haalZaalScoresUitBord,
  formatDatumScore,
  formatButlerImp,
} from '../../engine/butlerScoring';
import { t } from '../../i18n';

export interface TournamentTrainingProps {
  tournament: HistoricalTournament;
  rawRrsText?: string;
  initialBoardIndex?: number;
  initialBoardCount?: number;
  initialStanding?: RollingTournamentStanding;
  initialShowAllAnalyses?: boolean;
  initialScoringMethod?: ToernooiTelMethode;
  onSelectBoard?: (boardNumber: number) => void;
  onOpenAtGameTable?: (board: HistoricalBoard, boardIndex?: number) => void;
  onOpenAtBoardTable?: (board: HistoricalBoard, boardIndex?: number) => void;
  onReplayBoardInAnalysetafel?: (board: HistoricalBoard, boardIndex?: number) => void;
  onCloseTournament?: () => void;
  standing?: RollingTournamentStanding;
  onStandingChange?: (standing: RollingTournamentStanding) => void;
  activeBoardIndex?: number;
  onActiveBoardChange?: (index: number) => void;
}

export function vereistVoortijdigAfsluitBevestiging(
  standing: Pick<RollingTournamentStanding, 'playedBoardsCount' | 'totalBoards'>
): boolean {
  return standing.playedBoardsCount > 0 && standing.playedBoardsCount < standing.totalBoards;
}

function triggerDownload(content: string, filename: string, mimeType = 'text/plain'): void {
  if (typeof window === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function normalizeCompactRang(rang: Rang | string): Rang {
  return rang === 'T' ? Rang.Tien : (rang as Rang);
}

function CompactToernooiHand({
  hand,
  windrichting,
}: {
  hand: Hand;
  windrichting: 'Noord' | 'Oost' | 'Zuid' | 'West';
}): ReactElement {
  const kaartSet = getStoredPreferences().kaartSet ?? 'set1-2color';
  const genormaliseerd = hand.map((k) => ({
    kleur: k.kleur,
    rang: normalizeCompactRang(k.rang),
  }));
  const beoordeling = evaluerenHand(genormaliseerd);

  const perKleur: Record<Kleur, Kaart[]> = {
    [Kleur.Schoppen]: [],
    [Kleur.Harten]: [],
    [Kleur.Ruiten]: [],
    [Kleur.Klaveren]: [],
  };
  for (const k of genormaliseerd) {
    perKleur[k.kleur].push(k);
  }
  for (const kleur of KLEUR_VOLGORDE) {
    perKleur[kleur].sort((a, b) => RANG_VOLGORDE[b.rang] - RANG_VOLGORDE[a.rang]);
  }

  return (
    <div
      data-testid={`compact-hand-${windrichting.toLowerCase()}`}
      className="rounded-xl border border-slate-700 bg-slate-800/90 p-3 text-slate-100 space-y-2"
    >
      <div className="flex items-center justify-between border-b border-slate-700/80 pb-1.5 text-xs">
        <span className="font-bold text-white tracking-tight">{windrichting}</span>
        <span className="font-mono text-[11px] text-slate-300 tabular-nums">
          <strong className="text-emerald-400">{beoordeling.hcp}</strong> HCP · {beoordeling.vorm}
        </span>
      </div>
      <div className="space-y-1 text-xs">
        {KLEUR_VOLGORDE.map((kleur) => {
          const kaarten = perKleur[kleur];
          const suitColorClass = getSuitColorClass(kleur, kaartSet);
          const symboolClass =
            suitColorClass.includes('text-slate-900') ? 'text-slate-100' : suitColorClass;
          return (
            <div key={kleur} className="flex items-baseline gap-2 leading-snug">
              <span
                className={`w-4 shrink-0 text-center font-bold text-sm select-none ${symboolClass}`}
                title={KLEUR_NAMEN[kleur]}
                aria-label={KLEUR_NAMEN[kleur]}
              >
                {KLEUR_SYMBOLEN[kleur]}
              </span>
              <span className="font-mono font-semibold tracking-wide text-slate-100">
                {kaarten.length === 0
                  ? '—'
                  : kaarten.map((k) => RANG_NEDERLANDS[k.rang].letter).join(' ')}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function TournamentTraining({
  tournament,
  rawRrsText,
  initialBoardIndex = 0,
  initialBoardCount,
  initialStanding,
  initialShowAllAnalyses = false,
  initialScoringMethod,
  onSelectBoard,
  onOpenAtGameTable,
  onOpenAtBoardTable,
  onReplayBoardInAnalysetafel,
  onCloseTournament,
  standing: standingProp,
  onStandingChange,
  activeBoardIndex: activeBoardIndexProp,
  onActiveBoardChange,
}: TournamentTrainingProps): ReactElement {
  const { taal } = useTranslation();
  // Standaard 24 borden laden, tenzij anders geconfigureerd
  const [trackedTournamentId, setTrackedTournamentId] = useState<string>(tournament.id);
  const [boardCount, setBoardCount] = useState<number>(() => {
    const defaultCount = initialBoardCount ?? 24;
    return Math.min(Math.max(1, defaultCount), tournament.boards.length);
  });

  useEffect(() => {
    const defaultCount = initialBoardCount ?? 24;
    setBoardCount(Math.min(Math.max(1, defaultCount), tournament.boards.length));
  }, [tournament, initialBoardCount]);

  const visibleBoards = useMemo(() => {
    return tournament.boards.slice(0, boardCount);
  }, [tournament.boards, boardCount]);

  const [internalActiveBoardIdx, setInternalActiveBoardIdx] = useState<number>(() =>
    Math.max(0, Math.min(activeBoardIndexProp ?? initialBoardIndex, visibleBoards.length - 1))
  );

  // Controleer of een meegegeven standing daadwerkelijk bij dit toernooi hoort
  const validStandingProp =
    standingProp && (!standingProp.tournamentId || standingProp.tournamentId === tournament.id)
      ? standingProp
      : undefined;

  const validInitialStanding =
    initialStanding &&
    (!initialStanding.tournamentId || initialStanding.tournamentId === tournament.id)
      ? initialStanding
      : undefined;

  // Live toernooistand (rolling score accumulatie)
  const [internalStanding, setInternalStanding] = useState<RollingTournamentStanding>(() => {
    if (validStandingProp) {
      return { ...validStandingProp, tournamentId: tournament.id };
    }
    if (validInitialStanding) {
      return {
        ...validInitialStanding,
        tournamentId: tournament.id,
        totalBoards: boardCount,
        unplayedBoardsCount: Math.max(0, boardCount - validInitialStanding.playedBoardsCount),
      };
    }
    return createInitialTournamentStanding(boardCount, tournament.id);
  });

  // Handmatig onthulde borden (wanneer speler expliciet spoilers onthult vóór spelen)
  const [manuallyRevealedBoards, setManuallyRevealedBoards] = useState<Record<number, boolean>>({});
  // Studieboek-modus: ontgrendel alle RRS-analyses in het overzicht
  const [showAllAnalyses, setShowAllAnalyses] = useState<boolean>(initialShowAllAnalyses);
  // Uitgeklapt spel in het RRS-overzicht ('collapsed' voorkomt automatische uitklap)
  const [expandedRrsBoardNum, setExpandedRrsBoardNum] = useState<number | 'collapsed' | null>(null);

  const defaultScoringMethod = useMemo<ToernooiTelMethode>(() => {
    if (initialScoringMethod) return initialScoringMethod;
    if (tournament.scoringType === 'butler') return 'butler';
    if (isViertallenTournament(tournament)) return 'viertallen';
    return 'matchpoints';
  }, [initialScoringMethod, tournament]);

  const [scoringMethod, setScoringMethod] = useState<ToernooiTelMethode>(defaultScoringMethod);

  // Als het toernooi wisselt op een gemounte component, reset alle toernooivoortgang en onthulde borden direct
  if (trackedTournamentId !== tournament.id) {
    const freshCount = Math.min(Math.max(1, initialBoardCount ?? 24), tournament.boards.length);
    setTrackedTournamentId(tournament.id);
    setBoardCount(freshCount);
    setInternalActiveBoardIdx(0);
    setInternalStanding(
      validStandingProp
        ? { ...validStandingProp, tournamentId: tournament.id }
        : createInitialTournamentStanding(freshCount, tournament.id)
    );
    setManuallyRevealedBoards({});
    setShowAllAnalyses(initialShowAllAnalyses);
    setExpandedRrsBoardNum(null);
    setScoringMethod(
      initialScoringMethod ??
        (tournament.scoringType === 'butler'
          ? 'butler'
          : isViertallenTournament(tournament)
            ? 'viertallen'
            : 'matchpoints')
    );
  }

  const activeBoardIdx =
    activeBoardIndexProp !== undefined
      ? Math.max(0, Math.min(activeBoardIndexProp, visibleBoards.length - 1))
      : internalActiveBoardIdx;

  const setActiveBoardIdx = (newIdx: number) => {
    setInternalActiveBoardIdx(newIdx);
    onActiveBoardChange?.(newIdx);
    if (visibleBoards[newIdx]) {
      onSelectBoard?.(visibleBoards[newIdx].boardNumber);
    }
  };

  const activeInternalStanding =
    internalStanding.tournamentId && internalStanding.tournamentId !== tournament.id
      ? createInitialTournamentStanding(boardCount, tournament.id)
      : internalStanding;

  const standing = validStandingProp ?? activeInternalStanding;

  const isViertallen = scoringMethod === 'viertallen';
  const isButler = scoringMethod === 'butler';
  const teamsStanding = useMemo(
    () => berekenTeamsMatchStanding(tournament, standing.results),
    [tournament, standing.results]
  );
  const butlerStanding = useMemo(
    () => berekenButlerToernooiStand(tournament, standing.results),
    [tournament, standing.results]
  );

  const setStanding = (
    updater:
      | RollingTournamentStanding
      | ((prev: RollingTournamentStanding) => RollingTournamentStanding)
  ) => {
    const computed = typeof updater === 'function' ? updater(standing) : updater;
    const nextStanding: RollingTournamentStanding = {
      ...computed,
      tournamentId: tournament.id,
    };
    setInternalStanding(nextStanding);
    onStandingChange?.(nextStanding);
  };

  const handleBoardCountChange = (newCount: number) => {
    const validCount = Math.min(Math.max(1, newCount), tournament.boards.length);
    setBoardCount(validCount);
    setActiveBoardIdx(Math.min(activeBoardIdx, validCount - 1));
    setStanding((prev) => ({
      ...prev,
      totalBoards: validCount,
      unplayedBoardsCount: Math.max(0, validCount - prev.playedBoardsCount),
    }));
  };

  const [downloadModalOpen, setDownloadModalOpen] = useState<boolean>(false);
  const [closeModalOpen, setCloseModalOpen] = useState<boolean>(false);

  // Active board (uit de zichtbare bordenlijst)
  const currentBoard: HistoricalBoard = visibleBoards[activeBoardIdx] || visibleBoards[0];

  // Gegevens van het gespeelde resultaat op dit specifieke bord (indien aanwezig)
  const currentBoardResult = standing.results[currentBoard.boardNumber];
  const isCurrentBoardPlayed = currentBoardResult !== undefined;
  const isCurrentBoardRevealed =
    isCurrentBoardPlayed || !!manuallyRevealedBoards[currentBoard.boardNumber] || showAllAnalyses;

  const isRrsOverviewVisible = useMemo(
    () =>
      tournament.sourceFormat === 'rrs' ||
      visibleBoards.some(
        (b) =>
          Boolean(b.recommendedLead) ||
          Boolean(b.maxResult) ||
          Boolean(b.recommendedBidding && b.recommendedBidding.length > 0)
      ),
    [tournament.sourceFormat, visibleBoards]
  );

  const isBoardAnalysisUnlocked = (board: HistoricalBoard): boolean =>
    standing.results[board.boardNumber] !== undefined ||
    !!manuallyRevealedBoards[board.boardNumber] ||
    showAllAnalyses;

  const handleReplayInAnalysetafel = (board: HistoricalBoard, boardIdx: number) => {
    if (onReplayBoardInAnalysetafel) {
      onReplayBoardInAnalysetafel(board, boardIdx);
      return;
    }
    const completed = historicalBoardToCompletedGame(board, tournament.title);
    addCompletedGame(completed);
    setActiveGameId(completed.id);
  };

  // Input state voor de score op dit bord (NOOIT geheime toernooi-uitslagen tonen bij onbespeelde borden)
  const [scoreInput, setScoreInput] = useState<number>(() => {
    if (currentBoardResult) return currentBoardResult.scoreNs;
    if (manuallyRevealedBoards[currentBoard.boardNumber]) return currentBoard.scoreNs ?? 0;
    return 0;
  });

  const [contractInput, setContractInput] = useState<string>(() => {
    if (currentBoardResult?.contract) return currentBoardResult.contract;
    if (manuallyRevealedBoards[currentBoard.boardNumber]) return currentBoard.contract ?? '';
    return '';
  });

  const [declarerInput, setDeclarerInput] = useState<'N' | 'S' | 'E' | 'W'>(() => {
    if (currentBoardResult?.declarer) return currentBoardResult.declarer;
    if (manuallyRevealedBoards[currentBoard.boardNumber]) return currentBoard.declarer ?? 'S';
    return 'S';
  });

  // Synchroniseer formuliervelden wanneer het actieve bord of de toernooistand van buitenaf wijzigt
  useEffect(() => {
    if (currentBoardResult) {
      setScoreInput(currentBoardResult.scoreNs);
      setContractInput(currentBoardResult.contract ?? '');
      setDeclarerInput(currentBoardResult.declarer ?? 'S');
    } else if (manuallyRevealedBoards[currentBoard.boardNumber]) {
      setScoreInput(currentBoard.scoreNs ?? 0);
      setContractInput(currentBoard.contract ?? '');
      setDeclarerInput(currentBoard.declarer ?? 'S');
    } else {
      setScoreInput(0);
      setContractInput('');
      setDeclarerInput('S');
    }
  }, [tournament.id, currentBoard.boardNumber, currentBoardResult, manuallyRevealedBoards]);

  // Wanneer bord wisselt, synchroniseer formuliervelden zonder spoilers te lekken
  const handleSelectBoard = (newIdx: number) => {
    setActiveBoardIdx(newIdx);
    const targetBoard = visibleBoards[newIdx] || visibleBoards[0];
    const existingResult = standing.results[targetBoard.boardNumber];
    const isTargetRevealed = existingResult !== undefined || !!manuallyRevealedBoards[targetBoard.boardNumber];
    setScoreInput(existingResult ? existingResult.scoreNs : (isTargetRevealed ? (targetBoard.scoreNs ?? 0) : 0));
    setContractInput(existingResult?.contract ? existingResult.contract : (isTargetRevealed ? (targetBoard.contract ?? '') : ''));
    setDeclarerInput(existingResult?.declarer ? existingResult.declarer : (isTargetRevealed ? (targetBoard.declarer ?? 'S') : 'S'));
  };

  const handleRevealCurrentBoard = () => {
    setManuallyRevealedBoards((prev) => ({
      ...prev,
      [currentBoard.boardNumber]: true,
    }));
    if (!currentBoardResult) {
      setScoreInput(currentBoard.scoreNs ?? 0);
      setContractInput(currentBoard.contract ?? '');
      setDeclarerInput(currentBoard.declarer ?? 'S');
    }
  };

  // Evalueer de huidige score tegen de frequentiestaat van het bord
  const freqResult: ScoreFrequencyResult = useMemo(() => {
    return evaluateScoreAgainstFrequency(currentBoard, scoreInput);
  }, [currentBoard, scoreInput]);

  // Evalueer de huidige score volgens Butler-telling t.o.v. de datumscore van het bord
  const currentBoardButlerEval = useMemo(() => {
    const zaalScores = haalZaalScoresUitBord(currentBoard);
    return berekenButlerVoorSpel(scoreInput, zaalScores);
  }, [currentBoard, scoreInput]);

  // Sla behaalde score op in de rolling standing
  const handleSaveResult = () => {
    setStanding((prev) =>
      recordBoardResult(prev, currentBoard, scoreInput, {
        contract: contractInput,
        declarer: declarerInput,
      })
    );
  };

  // Verwijder opgeslagen bordresultaat
  const handleResetCurrentBoard = () => {
    setStanding((prev) => resetBoardResult(prev, currentBoard.boardNumber));
    setScoreInput(0);
    setContractInput('');
    setDeclarerInput('S');
  };

  // Reset complete toernooisessie
  const handleResetAll = () => {
    setManuallyRevealedBoards({});
    setShowAllAnalyses(false);
    setExpandedRrsBoardNum(null);
    setStanding(resetAllResults(tournament.numBoards, tournament.id));
  };

  // Download handlers
  const handleDownloadPbn = () => {
    const pbn = exportTournamentResultsAsPbn(tournament, standing);
    triggerDownload(pbn, `${tournament.id || 'toernooi'}.pbn`, 'application/x-bridge-pbn');
    setDownloadModalOpen(false);
  };

  const handleDownloadJson = () => {
    const json = exportTournamentResultsAsJson(tournament, standing);
    triggerDownload(json, `${tournament.id || 'toernooi'}-uitslag.json`, 'application/json');
    setDownloadModalOpen(false);
  };

  const handleDownloadRrs = () => {
    if (rawRrsText) {
      triggerDownload(rawRrsText, `${tournament.id || 'toernooi'}.rrs`, 'text/plain');
    } else {
      handleDownloadPbn();
    }
    setDownloadModalOpen(false);
  };

  return (
    <div data-testid="toernooi-trainingsmodus" className="space-y-6">
      {/* Telmethode-schakelaar: Paren (Matchpoints %), Butler (IMP t.o.v. datumscore), Viertallen (IMP Open/Gesloten) */}
      <div
        data-testid="telmethode-schakelaar"
        className="p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-xs flex flex-wrap items-center justify-between gap-3"
      >
        <div className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider">
          <BarChart3 className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
          <span>{t('toernooiTelling.telmethodeLabel')}:</span>
        </div>

        <div className="inline-flex flex-wrap rounded-xl border border-slate-200 dark:border-slate-700 p-1 bg-slate-50 dark:bg-slate-800 gap-1">
          <button
            type="button"
            data-testid="telmethode-matchpoints-btn"
            onClick={() => setScoringMethod('matchpoints')}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
              scoringMethod === 'matchpoints'
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {t('toernooiTelling.parenMatchpoints')}
          </button>

          <button
            type="button"
            data-testid="telmethode-butler-btn"
            onClick={() => setScoringMethod('butler')}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
              scoringMethod === 'butler'
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {t('toernooiTelling.butlerImp')}
          </button>

          <button
            type="button"
            data-testid="telmethode-viertallen-btn"
            onClick={() => setScoringMethod('viertallen')}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
              scoringMethod === 'viertallen'
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {t('toernooiTelling.viertallenImp')}
          </button>
        </div>
      </div>

      {/* Vaste Live Header Banner: Viertallen Team-Scorebord OF Butler-Scorebord OF Rolling Percentage */}
      {isViertallen ? (
        <div
          data-testid="viertallen-team-scorebord"
          className="p-6 bg-slate-900 border border-slate-800 rounded-2xl text-white shadow-xl flex flex-wrap items-center justify-between gap-6"
        >
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded text-[11px] font-semibold uppercase tracking-wider bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <Trophy className="w-3.5 h-3.5 text-emerald-400" />
              <span>Viertallen IMP-Wedstrijd · Open Kamer (NZ)</span>
            </div>
            <h2 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
              <span>{tournament.title}</span>
            </h2>
            <div className="text-xs text-slate-300 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>
                Evenement: <strong className="text-white">{tournament.event}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Referentie: <strong className="text-white">Gesloten Kamer</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Totaal spellen: <strong className="text-white">{tournament.numBoards}</strong>
              </span>
            </div>
          </div>

          {/* Live Viertallen Scorebord Widget */}
          <div className="flex flex-wrap items-center gap-4">
            <div className="p-3.5 bg-slate-800/90 border border-slate-700/80 rounded-xl text-center min-w-44 space-y-1">
              <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider block">
                Teamstand (IMP)
              </span>
              <div className="flex items-center justify-center gap-2 font-mono font-black text-2xl">
                <span className="text-emerald-400" title="Jouw Team (Open Kamer NZ)">{teamsStanding.jouwTeamImps}</span>
                <span className="text-slate-500 font-normal">:</span>
                <span className="text-rose-400" title="Tegenstanders (Gesloten Kamer NZ)">{teamsStanding.tegenstanderImps}</span>
              </div>
              <div className="text-xs font-mono font-bold">
                <span className={teamsStanding.saldoImps > 0 ? 'text-emerald-400' : teamsStanding.saldoImps < 0 ? 'text-rose-400' : 'text-slate-300'}>
                  Saldo: {teamsStanding.saldoImps > 0 ? `+${teamsStanding.saldoImps}` : teamsStanding.saldoImps} IMP
                </span>
              </div>
              {teamsStanding.vpJouwTeam !== undefined && teamsStanding.vpTegenstanders !== undefined && (
                <div className="text-[11px] font-mono text-slate-300">
                  WBF VP: <strong className="text-white">{teamsStanding.vpJouwTeam} – {teamsStanding.vpTegenstanders}</strong>
                </div>
              )}
            </div>

            <div className="p-3.5 bg-slate-800/60 border border-slate-700/60 rounded-xl text-xs space-y-1.5 min-w-44">
              <div className="text-slate-400 text-[10px] font-mono uppercase">Teams &amp; Voortgang</div>
              <div className="font-bold text-white">
                {standing.playedBoardsCount} / {standing.totalBoards} gespeeld
              </div>
              <div className="text-[11px] text-slate-300 space-y-0.5">
                <div><strong>Jouw Team (Open Kamer NZ)</strong></div>
                <div>vs. <strong>Tegenstanders (Gesloten Kamer NZ)</strong></div>
              </div>
              {standing.playedBoardsCount > 0 && (
                <>
                  <div className="text-[10px] font-mono text-emerald-400 pt-1 border-t border-slate-700/60">
                    {teamsStanding.deltaTovOrigineel >= 0 ? `+${teamsStanding.deltaTovOrigineel}` : teamsStanding.deltaTovOrigineel} IMP t.o.v. origineel team
                  </div>
                  <div className="text-[10px] font-mono text-slate-400">
                    Origineel op deze spellen: {teamsStanding.origOpenImps} – {teamsStanding.origTegenstanderImps} IMP
                  </div>
                </>
              )}
            </div>

            {/* Actieknoppen: Download & Reset */}
            <div className="flex flex-col gap-2">
              <button
                type="button"
                data-testid="download-bestand-btn"
                onClick={() => setDownloadModalOpen(true)}
                className="px-3.5 py-2 bg-emerald-700 hover:bg-emerald-600 text-white rounded-xl text-xs font-bold transition-all shadow-md flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Bestand</span>
              </button>

              {standing.playedBoardsCount > 0 && (
                <button
                  type="button"
                  data-testid="reset-toernooistand-btn"
                  onClick={handleResetAll}
                  className="px-3.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-xl text-xs transition-colors border border-slate-700 flex items-center justify-center gap-1 cursor-pointer"
                  title="Wist alle gespeelde scores van deze sessie"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset Stand</span>
                </button>
              )}

              {onCloseTournament && (
                <button
                  type="button"
                  data-testid="sluit-toernooi-btn"
                  onClick={() => {
                    if (vereistVoortijdigAfsluitBevestiging(standing)) {
                      setCloseModalOpen(true);
                    } else {
                      onCloseTournament();
                    }
                  }}
                  className="px-3.5 py-1.5 bg-slate-800 hover:bg-rose-950/80 text-slate-200 hover:text-rose-200 rounded-xl text-xs font-semibold transition-colors border border-slate-700 hover:border-rose-700/60 flex items-center justify-center gap-1.5 cursor-pointer"
                  title="Sluit dit toernooi (ook voortijdig) om een ander toernooi of voorbeeld te laden"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Toernooi afsluiten</span>
                </button>
              )}
            </div>
          </div>
        </div>
      ) : isButler ? (
        <div
          data-testid="butler-scorebord"
          className="p-6 bg-slate-900 border border-slate-800 rounded-2xl text-white shadow-xl flex flex-wrap items-center justify-between gap-6"
        >
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded text-[11px] font-semibold uppercase tracking-wider bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <Trophy className="w-3.5 h-3.5 text-emerald-400" />
              <span>{t('toernooiTelling.butlerBadge')}</span>
            </div>
            <h2 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
              <span>{tournament.title}</span>
            </h2>
            <div className="text-xs text-slate-300 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>
                Evenement: <strong className="text-white">{tournament.event}</strong>
              </span>
              {tournament.date && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    Datum: <strong className="text-white">{tournament.date}</strong>
                  </span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span>
                Totaal spellen: <strong className="text-white">{tournament.numBoards}</strong>
              </span>
            </div>
          </div>

          {/* Live Butler IMP Scorebord Widget */}
          <div className="flex flex-wrap items-center gap-4">
            <div className="p-3.5 bg-slate-800/90 border border-slate-700/80 rounded-xl text-center min-w-44 space-y-1">
              <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider block">
                {t('toernooiTelling.totaalStandImp')}
              </span>
              <div
                data-testid="butler-totaal-imp"
                className={`text-2xl font-black font-mono ${
                  butlerStanding.totaalImps > 0
                    ? 'text-emerald-400'
                    : butlerStanding.totaalImps < 0
                    ? 'text-rose-400'
                    : 'text-slate-200'
                }`}
              >
                {formatButlerImp(butlerStanding.totaalImps)}
              </div>
              <div className="text-[11px] font-mono text-slate-300">
                {t('toernooiTelling.gemiddeldPerSpel', {
                  gem:
                    butlerStanding.gemiddeldImpsPerSpel > 0
                      ? `+${butlerStanding.gemiddeldImpsPerSpel.toFixed(1).replace('.', ',')}`
                      : butlerStanding.gemiddeldImpsPerSpel.toFixed(1).replace('.', ','),
                })}
              </div>
            </div>

            <div className="p-3.5 bg-slate-800/60 border border-slate-700/60 rounded-xl text-xs space-y-1 min-w-36">
              <div className="text-slate-400 text-[10px] font-mono uppercase">Voortgang</div>
              <div className="font-bold text-white">
                {standing.playedBoardsCount} / {standing.totalBoards} gespeeld
              </div>
              <div className="text-slate-400 text-[11px]">
                {t('toernooiTelling.cumulatiefImpLabel')}: {formatButlerImp(butlerStanding.totaalImps)}
              </div>
            </div>

            {/* Actieknoppen: Download & Reset */}
            <div className="flex flex-col gap-2">
              <button
                type="button"
                data-testid="download-bestand-btn"
                onClick={() => setDownloadModalOpen(true)}
                className="px-3.5 py-2 bg-emerald-700 hover:bg-emerald-600 text-white rounded-xl text-xs font-bold transition-all shadow-md flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Bestand</span>
              </button>

              {standing.playedBoardsCount > 0 && (
                <button
                  type="button"
                  data-testid="reset-toernooistand-btn"
                  onClick={handleResetAll}
                  className="px-3.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-xl text-xs transition-colors border border-slate-700 flex items-center justify-center gap-1 cursor-pointer"
                  title="Wist alle gespeelde scores van deze sessie"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset Stand</span>
                </button>
              )}

              {onCloseTournament && (
                <button
                  type="button"
                  data-testid="sluit-toernooi-btn"
                  onClick={() => {
                    if (vereistVoortijdigAfsluitBevestiging(standing)) {
                      setCloseModalOpen(true);
                    } else {
                      onCloseTournament();
                    }
                  }}
                  className="px-3.5 py-1.5 bg-slate-800 hover:bg-rose-950/80 text-slate-200 hover:text-rose-200 rounded-xl text-xs font-semibold transition-colors border border-slate-700 hover:border-rose-700/60 flex items-center justify-center gap-1.5 cursor-pointer"
                  title="Sluit dit toernooi (ook voortijdig) om een ander toernooi of voorbeeld te laden"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Toernooi afsluiten</span>
                </button>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div
          data-testid="rolling-percentage-banner"
          className="p-6 bg-slate-900 border border-slate-800 rounded-2xl text-white shadow-xl flex flex-wrap items-center justify-between gap-6"
        >
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded text-[11px] font-semibold uppercase tracking-wider bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <Trophy className="w-3.5 h-3.5 text-emerald-400" />
              <span>Toernooimodus · Zuid Meespelen</span>
            </div>
            <h2 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
              <span>{tournament.title}</span>
            </h2>
            <div className="text-xs text-slate-300 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>
                Evenement: <strong className="text-white">{tournament.event}</strong>
              </span>
              {tournament.date && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    Datum: <strong className="text-white">{tournament.date}</strong>
                  </span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span>
                Totaal spellen: <strong className="text-white">{tournament.numBoards}</strong>
              </span>
              {tournament.pairsCount && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    Deelnemers: <strong className="text-white">{tournament.pairsCount} paren</strong>
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Live Rolling Score Stat Widget */}
          <div className="flex flex-wrap items-center gap-4">
            <div className="p-3.5 bg-slate-800/90 border border-slate-700/80 rounded-xl text-center min-w-36 space-y-0.5">
              <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider block">
                Voortschrijdend Gemiddelde
              </span>
              <div className="text-2xl font-black font-mono text-emerald-400">
                {standing.rollingPercentage.toFixed(1).replace('.', ',')}%
              </div>
              <div className="text-[11px] font-medium text-slate-300">
                {standing.performanceRating}
              </div>
            </div>

            <div className="p-3.5 bg-slate-800/60 border border-slate-700/60 rounded-xl text-xs space-y-1 min-w-32">
              <div className="text-slate-400 text-[10px] font-mono uppercase">Voortgang</div>
              <div className="font-bold text-white">
                {standing.playedBoardsCount} / {standing.totalBoards} gespeeld
              </div>
              <div className="text-slate-400 text-[11px]">
                Totaal MP%: {standing.totalMatchpointsPctSum.toFixed(1).replace('.', ',')}%
              </div>
            </div>

            {/* Actieknoppen: Download & Reset */}
            <div className="flex flex-col gap-2">
              <button
                type="button"
                data-testid="download-bestand-btn"
                onClick={() => setDownloadModalOpen(true)}
                className="px-3.5 py-2 bg-emerald-700 hover:bg-emerald-600 text-white rounded-xl text-xs font-bold transition-all shadow-md flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Bestand</span>
              </button>

              {standing.playedBoardsCount > 0 && (
                <button
                  type="button"
                  data-testid="reset-toernooistand-btn"
                  onClick={handleResetAll}
                  className="px-3.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-xl text-xs transition-colors border border-slate-700 flex items-center justify-center gap-1 cursor-pointer"
                  title="Wist alle gespeelde scores van deze sessie"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset Stand</span>
                </button>
              )}

              {onCloseTournament && (
                <button
                  type="button"
                  data-testid="sluit-toernooi-btn"
                  onClick={() => {
                    if (vereistVoortijdigAfsluitBevestiging(standing)) {
                      setCloseModalOpen(true);
                    } else {
                      onCloseTournament();
                    }
                  }}
                  className="px-3.5 py-1.5 bg-slate-800 hover:bg-rose-950/80 text-slate-200 hover:text-rose-200 rounded-xl text-xs font-semibold transition-colors border border-slate-700 hover:border-rose-700/60 flex items-center justify-center gap-1.5 cursor-pointer"
                  title="Sluit dit toernooi (ook voortijdig) om een ander toernooi of voorbeeld te laden"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Toernooi afsluiten</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Download Modal / Dropdown Dialog */}
      {downloadModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Download className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Toernooibestanden Downloaden
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDownloadModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300">
              Download de actuele toernooigegevens inclusief al je gespeelde borden en het berekende
              rolling percentage in je gewenste bestandsformaat:
            </p>

            <div className="space-y-2">
              <button
                type="button"
                onClick={handleDownloadPbn}
                className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-emerald-600 hover:bg-emerald-50/50 dark:hover:bg-emerald-950/40 transition-colors flex items-center justify-between text-left cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <FileText className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-slate-100">PBN Formaat (.pbn)</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Multi-board bridge bestand inclusief gespeelde contracten en scores
                    </div>
                  </div>
                </div>
                <span className="text-xs font-mono font-bold text-emerald-700 dark:text-emerald-400">.pbn</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadJson}
                className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-emerald-600 hover:bg-emerald-50/50 dark:hover:bg-emerald-950/40 transition-colors flex items-center justify-between text-left cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <FileCode className="w-5 h-5 text-blue-700 dark:text-blue-400" />
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-slate-100">Toernooistand JSON (.json)</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Volledige live stand, MP% analyse en uitslagen per bord
                    </div>
                  </div>
                </div>
                <span className="text-xs font-mono font-bold text-blue-700 dark:text-blue-400">.json</span>
              </button>

              {rawRrsText && (
                <button
                  type="button"
                  onClick={handleDownloadRrs}
                  className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-emerald-600 hover:bg-emerald-50/50 dark:hover:bg-emerald-950/40 transition-colors flex items-center justify-between text-left cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <FileText className="w-5 h-5 text-purple-700 dark:text-purple-400" />
                    <div>
                      <div className="text-xs font-bold text-slate-900 dark:text-slate-100">Origineel RRS (.rrs)</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Oorspronkelijk Franse simultaan bronbestand inclusief frequentiestaten
                      </div>
                    </div>
                  </div>
                  <span className="text-xs font-mono font-bold text-purple-700 dark:text-purple-400">.rrs</span>
                </button>
              )}
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setDownloadModalOpen(false)}
                className="px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
              >
                Sluiten
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bevestigingsmodal bij voortijdig afsluiten */}
      {closeModalOpen && onCloseTournament && (
        <div
          data-testid="toernooi-afsluiten-modal"
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <LogOut className="w-5 h-5 text-rose-600 dark:text-rose-400" />
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Toernooi voortijdig afsluiten?
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCloseModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Je hebt{' '}
              <strong className="text-slate-900 dark:text-slate-100">
                {standing.playedBoardsCount} van de {standing.totalBoards}
              </strong>{' '}
              borden gespeeld ({standing.rollingPercentage.toFixed(1).replace('.', ',')}%). Als je
              dit toernooi nu afsluit, kun je direct een nieuw toernooi of voorbeeldtoernooi laden.
            </p>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              <button
                type="button"
                data-testid="annuleer-toernooi-afsluiten-btn"
                onClick={() => setCloseModalOpen(false)}
                className="px-3.5 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
              >
                Annuleren
              </button>
              <button
                type="button"
                onClick={() => {
                  setCloseModalOpen(false);
                  setDownloadModalOpen(true);
                }}
                className="px-3.5 py-2 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-600 text-xs font-semibold rounded-xl transition-colors inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Eerst downloaden</span>
              </button>
              <button
                type="button"
                data-testid="bevestig-toernooi-afsluiten-btn"
                onClick={() => {
                  setCloseModalOpen(false);
                  onCloseTournament();
                }}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer shadow-xs"
              >
                Definitief afsluiten
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bord Selector Grid met Speelstatussen */}
      <div
        data-testid="bord-selector-grid"
        className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-xs space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <span className="text-xs font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wider flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              <span>Selecteer Bord</span>
            </span>

            {/* Bord-Aantal Selector */}
            <div data-testid="borden-aantal-selector" className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2 py-0.5 rounded-lg">
              <span className="text-[11px] text-slate-600 dark:text-slate-300 font-medium">Toernooilengte:</span>
              <select
                aria-label="Aantal te spelen borden"
                value={boardCount}
                onChange={(e) => handleBoardCountChange(Number(e.target.value))}
                className="text-xs font-mono font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-1.5 py-0.5 text-slate-900 dark:text-slate-100 cursor-pointer focus:outline-hidden focus:border-emerald-600"
              >
                {[12, 16, 20, 24, 28, 32, 40]
                  .filter((n) => n <= tournament.boards.length)
                  .map((n) => (
                    <option key={n} value={n}>
                      {n} spellen {n === 24 ? '(standaard)' : ''}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 font-mono">
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" />
              <span>Gespeeld ({standing.playedBoardsCount})</span>
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-slate-300 dark:bg-slate-600 inline-block" />
              <span>Open ({standing.unplayedBoardsCount})</span>
            </span>
          </div>
        </div>

        <div className="grid grid-cols-6 sm:grid-cols-8 md:grid-cols-12 gap-2">
          {visibleBoards.map((b, idx) => {
            const isSelected = idx === activeBoardIdx;
            const playRes = standing.results[b.boardNumber];
            const isPlayed = playRes !== undefined;

            return (
              <button
                key={b.boardNumber}
                type="button"
                onClick={() => handleSelectBoard(idx)}
                className={`p-2 rounded-xl text-center border transition-all cursor-pointer flex flex-col items-center justify-center space-y-0.5 ${
                  isSelected
                    ? 'bg-emerald-700 text-white border-emerald-800 shadow-md ring-2 ring-emerald-500/30 font-bold'
                    : isPlayed
                    ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-900 dark:text-emerald-200 border-emerald-300 dark:border-emerald-700 hover:bg-emerald-100 dark:hover:bg-emerald-950/70'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                <div className="flex items-center gap-1 text-xs font-mono font-bold">
                  {isPlayed && <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />}
                  <span>Bord {b.boardNumber}</span>
                </div>
                <span
                  className={`text-[10px] font-mono ${
                    isSelected
                      ? 'text-emerald-100'
                      : isPlayed
                      ? isViertallen
                        ? (teamsStanding.boardComparisons[idx]?.imps ?? 0) >= 0
                          ? 'text-emerald-700 dark:text-emerald-400 font-bold'
                          : 'text-rose-600 dark:text-rose-400 font-bold'
                        : isButler
                        ? (butlerStanding.boardResults[idx]?.imps ?? 0) >= 0
                          ? 'text-emerald-700 dark:text-emerald-400 font-bold'
                          : 'text-rose-600 dark:text-rose-400 font-bold'
                        : playRes.matchpointPctNs >= 50
                        ? 'text-emerald-700 dark:text-emerald-400 font-bold'
                        : 'text-amber-700 dark:text-amber-400 font-bold'
                      : 'text-slate-400'
                  }`}
                >
                  {isPlayed
                    ? isViertallen
                      ? `${(teamsStanding.boardComparisons[idx]?.imps ?? 0) >= 0 ? '+' : ''}${teamsStanding.boardComparisons[idx]?.imps ?? 0} IMP`
                      : isButler
                      ? formatButlerImp(butlerStanding.boardResults[idx]?.imps ?? 0)
                      : `${playRes.matchpointPctNs.toFixed(1).replace('.', ',')}%`
                    : 'Open'}
                </span>
                {isPlayed && isButler && (
                  <span
                    className={`text-[9px] font-mono ${
                      isSelected ? 'text-emerald-200' : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {formatDatumScore(butlerStanding.boardResults[idx]?.datumScore ?? 0)}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Viertallen Vergelijkingstabel: Jouw Open Kamer vs. Origineel Open vs. Gesloten Kamer */}
      {isViertallen && (
        <div
          data-testid="viertallen-vergelijking-tabel"
          className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-xs space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 tracking-tight flex items-center gap-2">
                <Users className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                <span>Viertallen Kamervergelijking (Open vs. Gesloten Kamer)</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Vergelijking van jouw score in de Open Kamer met de vaste Gesloten Kamer. Het oorspronkelijke Open Kamer-resultaat dient als referentiemateriaal.
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs font-mono">
              <span className="px-2.5 py-1 rounded-md bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-bold">
                Jouw Saldo: {teamsStanding.saldoImps >= 0 ? `+${teamsStanding.saldoImps}` : teamsStanding.saldoImps} IMP
              </span>
            </div>
          </div>

          <div className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden bg-white dark:bg-slate-900 overflow-x-auto">
            <table className="w-full text-center text-xs border-collapse">
              <thead className="bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 font-semibold text-slate-700 dark:text-slate-200">
                <tr>
                  <th className="py-2.5 px-3 text-left">Spel</th>
                  <th className="py-2.5 px-3">Jouw Open Kamer</th>
                  <th className="py-2.5 px-3 text-slate-500 dark:text-slate-400">Origineel Open</th>
                  <th className="py-2.5 px-3">Gesloten Kamer</th>
                  <th className="py-2.5 px-3">Puntenverschil</th>
                  <th className="py-2.5 px-3">IMP-uitslag</th>
                  <th className="py-2.5 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
                {teamsStanding.boardComparisons.filter((c) => c.isPlayedByUser).length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="py-8 px-4 text-center text-slate-500 dark:text-slate-400 font-sans"
                    >
                      <div className="flex flex-col items-center justify-center gap-1.5">
                        <Users className="w-6 h-6 text-slate-400 dark:text-slate-500 mb-1" />
                        <span className="font-semibold text-slate-700 dark:text-slate-300">Nog geen spellen voltooid</span>
                        <span className="text-xs">
                          Speel een bord in de Open Kamer om de vergelijking met de Gesloten Kamer bord voor bord te ontgrendelen.
                        </span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  teamsStanding.boardComparisons
                    .filter((c) => c.isPlayedByUser)
                    .map((comp) => {
                      const boardIdx = visibleBoards.findIndex((b) => b.boardNumber === comp.boardNumber);
                      const isSelected = boardIdx === activeBoardIdx;
                      const isPositive = comp.imps > 0;
                      const isNegative = comp.imps < 0;
                      const impBadgeClass = isPositive
                        ? 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700 font-bold'
                        : isNegative
                        ? 'bg-rose-100 dark:bg-rose-950/80 text-rose-800 dark:text-rose-300 border-rose-300 dark:border-rose-700 font-bold'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 font-medium';

                      return (
                        <tr
                          key={comp.boardNumber}
                          data-testid={`viertallen-bord-rij-${comp.boardNumber}`}
                          onClick={() => {
                            if (boardIdx >= 0) handleSelectBoard(boardIdx);
                          }}
                          className={`hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer transition-colors ${
                            isSelected ? 'bg-emerald-50/60 dark:bg-emerald-950/30' : ''
                          }`}
                        >
                          <td className="py-2.5 px-3 text-left font-sans font-bold text-slate-900 dark:text-slate-100">
                            Bord {comp.boardNumber}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="font-semibold text-slate-900 dark:text-slate-100">
                              <span>{comp.userOpen?.contract ?? '-'}</span>
                              <span className="text-[11px] text-slate-500 dark:text-slate-400 ml-1">
                                ({comp.userOpen?.scoreNs !== undefined ? (comp.userOpen.scoreNs >= 0 ? `+${comp.userOpen.scoreNs}` : comp.userOpen.scoreNs) : '-'})
                              </span>
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400">
                            <span>{comp.origOpen?.contract ?? '-'}</span>
                            <span className="text-[11px] ml-1">
                              ({comp.origOpen?.scoreNs !== undefined ? (comp.origOpen.scoreNs >= 0 ? `+${comp.origOpen.scoreNs}` : comp.origOpen.scoreNs) : '-'})
                            </span>
                          </td>
                          <td className="py-2.5 px-3 font-semibold text-slate-800 dark:text-slate-200">
                            <span>{comp.closedRoom?.contract ?? '-'}</span>
                            <span className="text-[11px] text-slate-500 dark:text-slate-400 ml-1">
                              ({comp.closedRoom?.scoreNs !== undefined ? (comp.closedRoom.scoreNs >= 0 ? `+${comp.closedRoom.scoreNs}` : comp.closedRoom.scoreNs) : '-'})
                            </span>
                          </td>
                          <td className="py-2.5 px-3 font-bold">
                            <span className={comp.puntenVerschil > 0 ? 'text-emerald-700 dark:text-emerald-400' : comp.puntenVerschil < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-600 dark:text-slate-400'}>
                              {comp.puntenVerschil > 0 ? `+${comp.puntenVerschil}` : comp.puntenVerschil}
                            </span>
                          </td>
                          <td className="py-2.5 px-3">
                            <span className={`inline-block px-2.5 py-1 rounded-lg border text-xs font-mono ${impBadgeClass}`}>
                              {comp.imps > 0 ? `+${comp.imps} IMP` : `${comp.imps} IMP`}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 font-sans text-[11px]">
                            <span className="text-emerald-700 dark:text-emerald-400 font-bold flex items-center justify-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Jouw uitslag</span>
                            </span>
                          </td>
                        </tr>
                      );
                    })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Butler Spellenlijst & Datumscore Vergelijkingstabel */}
      {isButler && (
        <div
          data-testid="butler-spellenlijst-tabel"
          className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-xs space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 tracking-tight flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                <span>{t('toernooiTelling.butlerTabelTitel')}</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {t('toernooiTelling.butlerTabelSubtitel')}
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs font-mono">
              <span className="px-2.5 py-1 rounded-md bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-bold">
                {t('toernooiTelling.cumulatiefImpLabel')}: {formatButlerImp(butlerStanding.totaalImps)}
              </span>
            </div>
          </div>

          <div className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden bg-white dark:bg-slate-900 overflow-x-auto">
            <table className="w-full text-center text-xs border-collapse">
              <thead className="bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 font-semibold text-slate-700 dark:text-slate-200">
                <tr>
                  <th className="py-2.5 px-3 text-left">{t('toernooiTelling.kolomSpel')}</th>
                  <th className="py-2.5 px-3">{t('toernooiTelling.kolomJouwResultaat')}</th>
                  <th className="py-2.5 px-3">{t('toernooiTelling.kolomDatumscore')}</th>
                  <th className="py-2.5 px-3">{t('toernooiTelling.kolomVerschil')}</th>
                  <th className="py-2.5 px-3">{t('toernooiTelling.kolomImpSaldo')}</th>
                  <th className="py-2.5 px-3">{t('toernooiTelling.kolomCumulatief')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
                {butlerStanding.boardResults.filter((r) => r.isPlayedByUser).length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="py-8 px-4 text-center text-slate-500 dark:text-slate-400 font-sans"
                    >
                      <div className="flex flex-col items-center justify-center gap-1.5">
                        <BarChart3 className="w-6 h-6 text-slate-400 dark:text-slate-500 mb-1" />
                        <span className="font-semibold text-slate-700 dark:text-slate-300">
                          {t('toernooiTelling.nogGeenSpellenVoltooid')}
                        </span>
                        <span className="text-xs">
                          {t('toernooiTelling.speelBordVoorButlerUitleg')}
                        </span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  butlerStanding.boardResults
                    .filter((r) => r.isPlayedByUser)
                    .map((row) => {
                      const boardIdx = visibleBoards.findIndex((b) => b.boardNumber === row.boardNumber);
                      const isSelected = boardIdx === activeBoardIdx;
                      const isPositive = row.imps > 0;
                      const isNegative = row.imps < 0;
                      const impBadgeClass = isPositive
                        ? 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700 font-bold'
                        : isNegative
                        ? 'bg-rose-100 dark:bg-rose-950/80 text-rose-800 dark:text-rose-300 border-rose-300 dark:border-rose-700 font-bold'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 font-medium';

                      return (
                        <tr
                          key={row.boardNumber}
                          data-testid={`butler-bord-rij-${row.boardNumber}`}
                          onClick={() => {
                            if (boardIdx >= 0) handleSelectBoard(boardIdx);
                          }}
                          className={`hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer transition-colors ${
                            isSelected ? 'bg-emerald-50/60 dark:bg-emerald-950/30' : ''
                          }`}
                        >
                          <td className="py-2.5 px-3 text-left font-sans font-bold text-slate-900 dark:text-slate-100">
                            Bord {row.boardNumber}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="font-semibold text-slate-900 dark:text-slate-100">
                              <span>{row.contract ?? '-'}</span>
                              {row.declarer ? <span className="ml-1 text-slate-500">({row.declarer})</span> : null}
                              <span className="text-[11px] text-slate-500 dark:text-slate-400 ml-1">
                                ({row.eigenScoreNs !== undefined && row.eigenScoreNs !== null ? (row.eigenScoreNs >= 0 ? `+${row.eigenScoreNs}` : row.eigenScoreNs) : '-'})
                              </span>
                            </div>
                          </td>
                          <td className="py-2.5 px-3 font-semibold text-slate-800 dark:text-slate-200">
                            {formatDatumScore(row.datumScore)}
                          </td>
                          <td className="py-2.5 px-3 font-bold">
                            <span
                              className={
                                row.verschil > 0
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : row.verschil < 0
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : 'text-slate-600 dark:text-slate-400'
                              }
                            >
                              {row.verschil > 0 ? `+${row.verschil}` : row.verschil}
                            </span>
                          </td>
                          <td className="py-2.5 px-3">
                            <span className={`inline-block px-2.5 py-1 rounded-lg border text-xs font-mono ${impBadgeClass}`}>
                              {formatButlerImp(row.imps)}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 font-bold text-slate-800 dark:text-slate-200">
                            {formatButlerImp(row.cumulatiefImps)}
                          </td>
                        </tr>
                      );
                    })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* RRS Toernooioverzicht & Max. resultaat (RRS) met Spoilerbeveiliging */}
      {isRrsOverviewVisible && (
        <div
          data-testid="rrs-toernooi-overzicht"
          className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-xs space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 tracking-tight flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                <span>Spelenoverzicht &amp; RRS-Aanbevelingen</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Bekijk je eigen resultaat naast de zaalvergelijking en het maximale resultaat. Ongespeelde borden blijven verborgen tegen spoilers.
              </p>
            </div>

            <button
              type="button"
              data-testid="toon-alle-analyses-btn"
              onClick={() => setShowAllAnalyses((prev) => !prev)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                showAllAnalyses
                  ? 'bg-emerald-700 text-white border-emerald-800 shadow-xs'
                  : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
              title="Schakel alle RRS-analyses open om dit toernooi als studieboek te bekijken"
            >
              {showAllAnalyses ? (
                <>
                  <Lock className="w-3.5 h-3.5" />
                  <span>Verberg ongespeelde analyses</span>
                </>
              ) : (
                <>
                  <Eye className="w-3.5 h-3.5" />
                  <span>Toon alle analyses</span>
                </>
              )}
            </button>
          </div>

          <div className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden bg-white dark:bg-slate-900 overflow-x-auto max-h-96 overflow-y-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="sticky top-0 z-10 bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 font-semibold text-slate-700 dark:text-slate-200">
                <tr>
                  <th className="py-2.5 px-3">Spel</th>
                  <th className="py-2.5 px-3">Eigen resultaat</th>
                  <th className="py-2.5 px-3">Zaal / Kamer</th>
                  <th className="py-2.5 px-3">Max. resultaat (RRS)</th>
                  <th className="py-2.5 px-3 text-right">RRS-Advies</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {visibleBoards.map((board, idx) => {
                  const playRes = standing.results[board.boardNumber];
                  const isPlayed = playRes !== undefined;
                  const unlocked = isBoardAnalysisUnlocked(board);
                  const isSelected = idx === activeBoardIdx;
                  const isExpanded =
                    expandedRrsBoardNum !== 'collapsed' &&
                    (expandedRrsBoardNum === board.boardNumber ||
                      (expandedRrsBoardNum === null && isSelected && unlocked));

                  const directionNl: Record<'N' | 'S' | 'E' | 'W', string> = {
                    N: 'Noord',
                    S: 'Zuid',
                    E: 'Oost',
                    W: 'West',
                  };
                  const biddingNl = formatRrsBiddingTokensNl(
                    board.recommendedBidding ?? board.bids
                  );
                  const leadNl = formatRrsLeadNl(board.recommendedLead);
                  const maxSummary =
                    board.maxResult?.summary ??
                    (board.parContract ? formatRrsContractNl(board.parContract) : '-');
                  const commentaryText = bepaalEducatiefCommentaarVoorTaal(board, taal);
                  const isFransAdvies =
                    Boolean(board.commentFr) || tournament.sourceFormat === 'rrs';

                  return [
                    <tr
                      key={`rrs-row-${board.boardNumber}`}
                      data-testid={`rrs-overzicht-rij-${board.boardNumber}`}
                      onClick={() => {
                        handleSelectBoard(idx);
                        if (unlocked) {
                          setExpandedRrsBoardNum((prev) =>
                            prev === board.boardNumber ? 'collapsed' : board.boardNumber
                          );
                        }
                      }}
                      className={`transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-emerald-50/70 dark:bg-emerald-950/30'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        <span>Bord {board.boardNumber}</span>
                      </td>

                      <td className="py-2.5 px-3 font-mono whitespace-nowrap">
                        {isPlayed ? (
                          <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-bold">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              {playRes.contract ? `${formatRrsContractNl(playRes.contract)} ` : ''}
                              ({playRes.scoreNs >= 0 ? `+${playRes.scoreNs}` : playRes.scoreNs}) ·{' '}
                              {isViertallen
                                ? `${(teamsStanding.boardComparisons[idx]?.imps ?? 0) >= 0 ? '+' : ''}${teamsStanding.boardComparisons[idx]?.imps ?? 0} IMP`
                                : `${playRes.matchpointPctNs.toFixed(1).replace('.', ',')}%`}
                            </span>
                          </span>
                        ) : (
                          <span className="text-slate-400 dark:text-slate-500 font-sans">
                            Nog niet gespeeld
                          </span>
                        )}
                      </td>

                      <td className="py-2.5 px-3 font-mono whitespace-nowrap">
                        {unlocked ? (
                          board.tableResults && board.tableResults.length >= 2 ? (
                            <span className="text-slate-700 dark:text-slate-300">
                              Open {board.tableResults[0].scoreNs ?? '-'} / Gesl.{' '}
                              {board.tableResults[1].scoreNs ?? '-'}
                            </span>
                          ) : board.contract || board.scoreNs !== undefined ? (
                            <span className="text-slate-700 dark:text-slate-300">
                              {board.contract ? `${formatRrsContractNl(board.contract)} ` : ''}
                              {board.scoreNs !== undefined
                                ? `(${board.scoreNs >= 0 ? `+${board.scoreNs}` : board.scoreNs})`
                                : ''}
                            </span>
                          ) : (
                            <span className="text-slate-400">-</span>
                          )
                        ) : (
                          <span className="text-slate-400 dark:text-slate-500 font-sans italic">
                            Verborgen tot gespeeld
                          </span>
                        )}
                      </td>

                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {unlocked ? (
                          <span
                            data-testid={`max-resultaat-badge-${board.boardNumber}`}
                            className="inline-flex items-center px-2 py-0.5 rounded-md font-mono font-semibold text-[11px] bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800"
                          >
                            {maxSummary}
                          </span>
                        ) : (
                          <span
                            data-testid={`max-resultaat-verborgen-${board.boardNumber}`}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700"
                          >
                            <Lock className="w-3 h-3" />
                            <span>Verborgen tot gespeeld</span>
                          </span>
                        )}
                      </td>

                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        {unlocked ? (
                          <button
                            type="button"
                            data-testid={`toggle-rrs-advies-${board.boardNumber}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSelectBoard(idx);
                              setExpandedRrsBoardNum((prev) =>
                                prev === board.boardNumber ||
                                (prev === null && isSelected && unlocked)
                                  ? 'collapsed'
                                  : board.boardNumber
                              );
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition-colors cursor-pointer"
                          >
                            <span>{isExpanded ? 'Sluiten' : 'Details'}</span>
                            {isExpanded ? (
                              <ChevronUp className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" />
                            )}
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-400 dark:text-slate-500">
                            Afgeschermd
                          </span>
                        )}
                      </td>
                    </tr>,
                    isExpanded && unlocked ? (
                      <tr
                        key={`rrs-detail-${board.boardNumber}`}
                        className="bg-slate-50/90 dark:bg-slate-800/50"
                      >
                        <td colSpan={5} className="p-4">
                          <div
                            data-testid="rrs-advies-paneel"
                            className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800/70 space-y-3 shadow-xs"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-3 pb-2.5 border-b border-slate-100 dark:border-slate-800">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                                  RRS-Advies &amp; Toelichting — Bord {board.boardNumber}
                                </span>
                                {isFransAdvies && (
                                  <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                                    Frans standaardsysteem-advies (Roy René / SEF)
                                  </span>
                                )}
                              </div>

                              <button
                                type="button"
                                data-testid="naspelen-analysetafel-btn"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleReplayInAnalysetafel(board, idx);
                                }}
                                className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-600 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1.5 shadow-xs"
                              >
                                <Search className="w-3.5 h-3.5" />
                                <span>Naspelen in Analysetafel</span>
                              </button>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-1.5">
                                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                  Aanbevolen biedverloop
                                </div>
                                {biddingNl.length > 0 ? (
                                  <div className="flex flex-wrap items-center gap-1 font-mono">
                                    {biddingNl.map((token, bIdx) => (
                                      <span
                                        key={`${board.boardNumber}-bid-${bIdx}`}
                                        className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-semibold"
                                      >
                                        {token}
                                      </span>
                                    ))}
                                  </div>
                                ) : (
                                  <div className="text-slate-500 dark:text-slate-400">
                                    Geen biedverloop in RRS
                                  </div>
                                )}
                              </div>

                              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-1.5">
                                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                  Aanbevolen uitkomst
                                </div>
                                <div className="text-base font-mono font-bold text-slate-900 dark:text-slate-100">
                                  {leadNl}
                                </div>
                              </div>

                              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-1.5">
                                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                  Maximaal resultaat
                                </div>
                                <div className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                                  {maxSummary}
                                  {board.maxResult?.declarer
                                    ? ` · leider ${directionNl[board.maxResult.declarer]}`
                                    : ''}
                                </div>
                              </div>
                            </div>

                            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-1 text-xs">
                              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                Toelichting / Commentaar
                              </div>
                              <p className="text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-line">
                                {commentaryText}
                              </p>
                            </div>
                          </div>
                        </td>
                      </tr>
                    ) : null,
                  ];
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Actief Bord Arena */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Kolom 1 & 2: Handverdeling & Interactief Meespelen */}
        <div className="lg:col-span-2 space-y-6">
          {/* Bord Detail Card */}
          <div className="p-5 bg-slate-900 border border-slate-800 rounded-2xl text-white shadow-xl space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-1 bg-emerald-600 font-mono font-bold text-xs rounded-lg text-white">
                  Bord #{currentBoard.boardNumber}
                </span>
                <span className="text-xs text-slate-300">
                  Gever: <strong className="text-white">{currentBoard.dealer}</strong> · Kwetsbaarheid:{' '}
                  <strong className="text-white">{currentBoard.vulnerability}</strong>
                </span>
              </div>

              <div className="flex items-center gap-2">
                {currentBoardResult ? (
                  <span className="px-2.5 py-1 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-xs font-bold rounded-lg flex items-center gap-1 font-mono">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Gespeeld ({currentBoardResult.matchpointPctNs.toFixed(1)}%)</span>
                  </span>
                ) : (
                  <span className="px-2.5 py-1 bg-amber-500/20 text-amber-400 border border-amber-500/30 text-xs font-bold rounded-lg flex items-center gap-1 font-mono">
                    <AlertCircle className="w-3.5 h-3.5" />
                    <span>Nog niet gespeeld</span>
                  </span>
                )}

                {/* Toernooiuitslag (uitsluitend zichtbaar na afloop of bij onthulling) */}
                {isCurrentBoardRevealed && currentBoard.contract && (
                  <div className="text-xs font-mono font-bold text-emerald-400 bg-emerald-950/80 border border-emerald-500/40 px-3 py-1 rounded-lg">
                    Toernooiuitslag: {currentBoard.contract} door {currentBoard.declarer ?? 'Onbekend'}
                  </div>
                )}

                {/* Knop: Speel aan Speeltafel */}
                <button
                  type="button"
                  data-testid="speel-aan-speeltafel-btn"
                  onClick={() => (onOpenAtGameTable ?? onOpenAtBoardTable)?.(currentBoard, activeBoardIdx)}
                  className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer shadow-sm"
                  title="Open dit bord direct aan de Speeltafel om hand voor hand interactief mee te spelen vanuit Zuid"
                >
                  <PlayCircle className="w-3.5 h-3.5" />
                  <span data-testid="speel-aan-kaartentafel-btn">Speel aan Speeltafel</span>
                </button>
              </div>
            </div>

            {/* Handverdeling Weergave: Afgeschermd vóór spelen, Open na spelen */}
            {!isCurrentBoardRevealed ? (
              <div
                data-testid="hand-verdeling-afgeschermd"
                className="p-8 bg-slate-800/80 border border-slate-700 rounded-xl text-center space-y-4 my-2"
              >
                <div className="w-14 h-14 mx-auto rounded-2xl bg-slate-700/80 border border-slate-600 flex items-center justify-center text-emerald-400 shadow-inner">
                  <Lock className="w-7 h-7" />
                </div>
                <div className="space-y-1.5 max-w-md mx-auto">
                  <h4 className="text-base font-bold text-white tracking-tight">
                    Handverdeling afgeschermd vóór het spelen
                  </h4>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Om het spel blind en waarheidsgetrouw te spelen vanuit Zuid, worden de kaarten en het contract geheim gehouden. Speel het bord aan de Speeltafel, of voer na afloop je behaalde score in.
                  </p>
                </div>

                <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    data-testid="speel-aan-speeltafel-banner-btn"
                    onClick={() => (onOpenAtGameTable ?? onOpenAtBoardTable)?.(currentBoard, activeBoardIdx)}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-all shadow-md flex items-center gap-2 cursor-pointer"
                  >
                    <PlayCircle className="w-4 h-4" />
                    <span>Speel aan Speeltafel (Zuid)</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleRevealCurrentBoard}
                    className="px-3.5 py-2 bg-slate-700 hover:bg-slate-600 text-slate-200 rounded-xl text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer border border-slate-600"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Onthul kaarten toch</span>
                  </button>
                </div>
              </div>
            ) : (
              <div
                data-testid="open-vierhanden-arena"
                className="grid grid-cols-1 md:grid-cols-3 gap-3 items-center"
              >
                <div className="md:col-start-2">
                  <CompactToernooiHand hand={currentBoard.deal.north} windrichting="Noord" />
                </div>
                <div className="md:col-start-1 md:row-start-2">
                  <CompactToernooiHand hand={currentBoard.deal.west} windrichting="West" />
                </div>
                <div className="md:col-start-2 md:row-start-2 flex justify-center py-2">
                  <div className="w-36 p-3 rounded-xl bg-slate-800 border border-slate-700 text-center">
                    <div className="text-[10px] font-mono text-slate-400 uppercase">
                      Board {currentBoard.boardNumber}
                    </div>
                    <div className="text-sm font-bold text-white my-1">
                      {currentBoard.contract ?? 'Vrij spel'}
                    </div>
                    <div className="text-[10px] text-emerald-400 font-mono">
                      Gever: {currentBoard.dealer}
                    </div>
                  </div>
                </div>
                <div className="md:col-start-3 md:row-start-2">
                  <CompactToernooiHand hand={currentBoard.deal.east} windrichting="Oost" />
                </div>
                <div className="md:col-start-2 md:row-start-3">
                  <CompactToernooiHand hand={currentBoard.deal.south} windrichting="Zuid" />
                </div>
              </div>
            )}
          </div>

          {/* Interactieve Score Invoer & Vergelijker */}
          <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 tracking-tight">
                  Hand voor Hand Resultaat Registratie (Zuid)
                </h3>
              </div>
              {currentBoardResult && (
                <button
                  type="button"
                  data-testid="wis-bordresultaat-btn"
                  onClick={handleResetCurrentBoard}
                  className="text-xs font-semibold text-rose-600 dark:text-rose-400 hover:text-rose-800 dark:hover:text-rose-300 flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Wis Opgeslagen Score</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
              {/* Score Input */}
              <div className="p-4 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl space-y-2">
                <label
                  htmlFor="score-ns-input"
                  className="text-xs font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wider block"
                >
                  Behaalde NZ-Score:
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="score-ns-input"
                    type="number"
                    value={scoreInput}
                    onChange={(e) => setScoreInput(Number(e.target.value))}
                    className="w-28 px-3 py-1.5 text-sm font-mono font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg focus:border-emerald-600 focus:outline-hidden text-slate-900 dark:text-slate-100"
                    placeholder="Score NS"
                  />
                  <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                    pt ({scoreInput >= 0 ? `+${scoreInput}` : scoreInput})
                  </span>
                </div>
              </div>

              {/* Contract & Leider Invoer */}
              <div className="p-4 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl space-y-2">
                <label
                  htmlFor="contract-input"
                  className="text-xs font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wider block"
                >
                  Contract &amp; Leider:
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="contract-input"
                    type="text"
                    value={contractInput}
                    onChange={(e) => setContractInput(e.target.value)}
                    className="w-24 px-2 py-1.5 text-xs font-mono font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg focus:border-emerald-600 focus:outline-hidden text-slate-900 dark:text-slate-100"
                    placeholder="bijv. 3SA"
                  />
                  <select
                    value={declarerInput}
                    onChange={(e) => setDeclarerInput(e.target.value as 'N' | 'S' | 'E' | 'W')}
                    aria-label="Leider"
                    className="px-2 py-1.5 text-xs font-mono font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg focus:border-emerald-600 focus:outline-hidden text-slate-900 dark:text-slate-100"
                  >
                    <option value="S">Zuid (Jij)</option>
                    <option value="N">Noord</option>
                    <option value="E">Oost</option>
                    <option value="W">West</option>
                  </select>
                </div>
              </div>

              {/* Matchpoint Evaluatie & Opslaan Knop */}
              <div className="p-4 bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl space-y-2">
                <div className="flex items-center justify-between">
                  {isCurrentBoardRevealed ? (
                    <div className="flex items-center gap-2">
                      <Award className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                      <div>
                        <div className="text-base font-bold font-mono text-emerald-950 dark:text-emerald-100">
                          {isButler
                            ? `${formatButlerImp(currentBoardButlerEval.imps)} (${formatDatumScore(currentBoardButlerEval.datumScore)})`
                            : `${freqResult.matchpointPctNs.toFixed(1).replace('.', ',')}% NS`}
                        </div>
                        <div className="text-[11px] text-emerald-800 dark:text-emerald-300 font-medium">
                          {freqResult.rankSummary}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2" data-testid="mp-badge-shielded">
                      <Lock className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
                      <div>
                        <div className="text-sm font-bold text-slate-800 dark:text-slate-100">
                          Matchpunten &amp; Rang
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                          Wordt berekend na opslaan van je score
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  data-testid="sla-resultaat-op-btn"
                  onClick={handleSaveResult}
                  className="w-full py-1.5 px-3 bg-emerald-700 hover:bg-emerald-600 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-1 shadow-xs"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Sla Resultaat Op</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Kolom 3: Frequentiestaat & Educatief Commentaar (Spoiler-Vrij) */}
        <div className="space-y-6">
          {!isCurrentBoardRevealed ? (
            <div
              data-testid="spoiler-afscherming-banner"
              className="p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-xs space-y-4 text-center"
            >
              <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 flex items-center justify-center text-amber-600 dark:text-amber-400 shadow-xs">
                <Lock className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 tracking-tight">
                  Frequentiestaat &amp; Toelichting Afgeschermd
                </h3>
                <div className="inline-block px-2.5 py-0.5 rounded text-[11px] font-semibold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800">
                  Afgeschermd wegens trainingswaarde
                </div>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed max-w-sm mx-auto">
                Om het verrassingseffect en de trainingswaarde te waarborgen, blijven de officiële toernooi-uitslagen en het educatieve commentaar verborgen tot je dit bord hebt gespeeld of een score hebt opgeslagen.
              </p>
              <div className="pt-2 flex flex-col items-center justify-center gap-2">
                <button
                  type="button"
                  data-testid="onthul-spoilers-btn"
                  onClick={handleRevealCurrentBoard}
                  className="px-3.5 py-1.5 text-xs text-slate-500 dark:text-slate-300 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 font-medium border border-slate-200 dark:border-slate-700"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Toon toernooi-uitslag toch (onthul spoilers)</span>
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Frequentiestaat Tabel Sectie / DDS Benchmark Fallback */}
              <div
                data-testid="frequentiestaat-sectie"
                className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-xs space-y-3"
              >
                <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 tracking-tight flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                    <span>
                      {currentBoard.frequencies.length > 0
                        ? 'Officiële Frequentiestaat'
                        : 'DDS-Par Benchmark (Geen Frequentiestaat)'}
                    </span>
                  </h3>
                  <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                    {currentBoard.frequencies.length > 0
                      ? `${currentBoard.frequencies.length} Rijen`
                      : 'Mathematisch Optimum'}
                  </span>
                </div>

                {currentBoard.frequencies.length > 0 ? (
                  <div className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden bg-white dark:bg-slate-900 max-h-72 overflow-y-auto">
                    <table className="w-full text-center text-xs border-collapse">
                      <thead className="sticky top-0 bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 font-semibold text-slate-700 dark:text-slate-200">
                        <tr>
                          <th className="py-2 px-2">Freq.</th>
                          <th className="py-2 px-2">Score NS</th>
                          <th className="py-2 px-2">Score EW</th>
                          <th className="py-2 px-2">% NS</th>
                          <th className="py-2 px-2">% EW</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
                        {currentBoard.frequencies.map((row, idx) => {
                          const isMatched =
                            freqResult.matchedRow === row || row.scoreNs === scoreInput;

                          return (
                            <tr
                              key={idx}
                              onClick={() => setScoreInput(row.scoreNs)}
                              className={`hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer transition-colors ${
                                isMatched
                                  ? 'bg-emerald-100/80 dark:bg-emerald-950/50 font-bold text-emerald-950 dark:text-emerald-200'
                                  : 'text-slate-800 dark:text-slate-200'
                              }`}
                              title="Klik om deze score direct over te nemen"
                            >
                              <td className="py-1.5 px-2 font-semibold">{row.freq}</td>
                              <td className="py-1.5 px-2 font-bold">
                                {row.scoreNs >= 0 ? `+${row.scoreNs}` : row.scoreNs}
                              </td>
                              <td className="py-1.5 px-2 text-slate-600 dark:text-slate-400">
                                {row.scoreEw >= 0 ? `+${row.scoreEw}` : row.scoreEw}
                              </td>
                              <td className="py-1.5 px-2 text-emerald-700 dark:text-emerald-400 font-bold">
                                {row.pctNs.toFixed(1).replace('.', ',')}%
                              </td>
                              <td className="py-1.5 px-2 text-slate-600 dark:text-slate-400">
                                {row.pctEw.toFixed(1).replace('.', ',')}%
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div
                    data-testid="dds-benchmark-card"
                    className="p-4 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl space-y-2.5"
                  >
                    <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                      Evaluatie via Double Dummy Solver (DDS)
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      Dit toernooibestand bevat geen officiële frequentiestaten. Je behaalde score wordt vergeleken met de mathematische par-score uit de DDS-analyse.
                    </p>
                    <div className="p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs space-y-1.5 font-mono">
                      <div className="flex justify-between">
                        <span className="text-slate-500 dark:text-slate-400">Optimum Contract:</span>
                        <span className="font-bold text-slate-900 dark:text-slate-100">
                          {freqResult.ddsOptimumText ?? 'Zie analyse'}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500 dark:text-slate-400">DDS Par-score (NS):</span>
                        <span className="font-bold text-emerald-700 dark:text-emerald-400">
                          {freqResult.ddsParScoreNs !== undefined
                            ? `${freqResult.ddsParScoreNs >= 0 ? '+' : ''}${freqResult.ddsParScoreNs} pt`
                            : '0 pt'}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500 dark:text-slate-400">Jouw Behaalde Score (NS):</span>
                        <span className="font-bold text-slate-900 dark:text-slate-100">
                          {scoreInput >= 0 ? `+${scoreInput}` : scoreInput} pt
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Zaalresultaten / ScoreTable Sectie (PBN [ScoreTable] of LIN zaalresultaten) */}
              {currentBoard.tableResults && currentBoard.tableResults.length > 0 && (
                <div
                  data-testid="zaalresultaten-tabel"
                  className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-xs space-y-3"
                >
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 tracking-tight flex items-center gap-2">
                      <Layers className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                      <span>Zaalresultaten per Tafel</span>
                    </h3>
                    <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                      {currentBoard.tableResults.length} Tafels
                    </span>
                  </div>
                  <div className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden bg-white dark:bg-slate-900 max-h-60 overflow-y-auto">
                    <table className="w-full text-center text-xs border-collapse">
                      <thead className="sticky top-0 bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 font-semibold text-slate-700 dark:text-slate-200">
                        <tr>
                          <th className="py-1.5 px-2">NZ / OW</th>
                          <th className="py-1.5 px-2">Contract</th>
                          <th className="py-1.5 px-2">Leider</th>
                          <th className="py-1.5 px-2">Slagen</th>
                          <th className="py-1.5 px-2">Score NS</th>
                          <th className="py-1.5 px-2">% NS</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
                        {currentBoard.tableResults.map((tr, idx) => (
                          <tr
                            key={idx}
                            onClick={() => {
                              if (tr.scoreNs !== undefined) setScoreInput(tr.scoreNs);
                            }}
                            className="hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer transition-colors text-slate-800 dark:text-slate-200"
                          >
                            <td className="py-1.5 px-2 font-sans text-[11px] text-slate-600 dark:text-slate-400">
                              {tr.pairNs ?? '-'} / {tr.pairEw ?? '-'}
                            </td>
                            <td className="py-1.5 px-2 font-semibold">{tr.contract ?? '-'}</td>
                            <td className="py-1.5 px-2">{tr.declarer ?? '-'}</td>
                            <td className="py-1.5 px-2">{tr.result ?? '-'}</td>
                            <td className="py-1.5 px-2 font-bold">
                              {tr.scoreNs !== undefined
                                ? tr.scoreNs >= 0
                                  ? `+${tr.scoreNs}`
                                  : tr.scoreNs
                                : '-'}
                            </td>
                            <td className="py-1.5 px-2 text-emerald-700 dark:text-emerald-400 font-semibold">
                              {tr.percentageNs !== undefined
                                ? `${tr.percentageNs.toFixed(1).replace('.', ',')}%`
                                : '-'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Educatief Commentaar Sectie */}
              <div
                data-testid="educatief-commentaar-sectie"
                className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-xs space-y-3"
              >
                <div className="flex items-center gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
                  <BookOpen className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 tracking-tight">
                    Educatief Commentaar &amp; Tips
                  </h3>
                </div>

                <div className="p-4 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl space-y-3 text-xs text-slate-700 dark:text-slate-200 leading-relaxed font-sans whitespace-pre-line">
                  {bepaalEducatiefCommentaarVoorTaal(currentBoard, taal)}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
