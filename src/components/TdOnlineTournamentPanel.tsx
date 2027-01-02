import { useState, useEffect, useCallback, useMemo, useRef, type ReactElement, type ChangeEvent } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileJson,
  Flag,
  Layers,
  Link2,
  Mail,
  MessageCircle,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Shield,
  Shuffle,
  Sparkles,
  Trash2,
  Upload,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  buildPairLinksOverviewText,
  buildSafeMailtoUrl,
  resolvePairEmailsFromAddressBook,
} from '../network/superadminClient';
import { useTranslation } from '../i18n';
import {
  OnlineTournamentApiError,
  addTournamentToCompetition,
  advanceOnlineRound,
  broadcastOnlineTournamentMessage,
  clearOnlineTournamentBroadcast,
  buildOnlinePairResultUrl,
  buildOnlinePairShareUrl,
  buildOnlineSeatingSlots,
  buildOnlineTournamentShareUrl,
  buildTdGoToTableUrl,
  buildWhatsAppShareUrl,
  createOnlineCompetition,
  createOnlineFlag,
  deleteTournamentRegistration,
  fetchOnlineCompetition,
  fetchOnlinePairResult,
  fetchOnlineTournamentDetail,
  finalizeOnlineTournament,
  formatDisplayTableId,
  formatEuropeanDateTime,
  formatOnlineTournamentApiError,
  generateOnlineMovementAssignmentsWithStatus,
  getBoardResults,
  getOnlineTournamentErrorKey,
  getStoredTdPairTokensForTournament,
  isTournamentTdToken,
  isoToEuropeanDateAndTime,
  parseEuropeanDateTimeToIso,
  regroupOnlineMovementAssignmentsForOnline,
  pauseOnlineRuntime,
  registerPairByTd,
  registerRobotPairForBye,
  removeStoredTdPairToken,
  resetOnlineTable,
  restartOnlineTournament,
  resolveEffectiveTdToken,
  resolveOnlineFlag,
  resolveOnlineTableTdCall,
  resumeOnlineRuntime,
  saveOnlineTournamentBoards,
  saveOnlineTournamentMovement,
  saveOnlineTournamentSeating,
  saveStoredTdPairToken,
  saveStoredTdToken,
  startOnlineTournament,
  substituteOnlineSeat,
  updateOnlineTournament,
  updateTournamentRegistration,
  formatOnlineBoardsToPbn,
  generateOnlineTournamentBoards,
  parseOnlinePbnBoards,
  type OnlineBoardResultRecord,
  type OnlineClientResponseLog,
  type OnlineAdmissionMode,
  type OnlineCompetitionSummary,
  type OnlineMovementSummary,
  type OnlineMovementType,
  type OnlineRegistration,
  type OnlineRegistrationStatus,
  type OnlineRuntimeTable,
  type OnlineSeatCode,
  type OnlineSeatingAssignment,
  type OnlineTournamentDetail,
  type OnlineTournamentFlag,
  type OnlineTournamentFormat,
  type OnlineTournamentStatus,
  type OnlineTournamentSummary,
  type RegisterPairByTdResult,
} from '../network/onlineTournamentClient';
import {
  DD_DENOMINATIONS,
  DD_SEATS,
  enrichOnlinePbnWithDdResults,
  ensureOnlineBoardsDdResultsAsync,
  extractDdResultsFromPbn,
  isCompleteOnlineBoardDdEntry,
  mergeOnlineBoardDdMaps,
  normalizeOnlineBoardDdMap,
  type OnlineBoardDdMap,
} from '../utils/onlineBoardDd';
import {
  TD_ADDRESS_BOOK_UPDATED_EVENT,
  filterTdAddressBookPairs,
  findTrioReservesForTable,
  formatTdAddressBookPairLabel,
  loadTdAddressBook,
  recordPairsInTdAddressBook,
  resolveTrioPair,
  type TdAddressBookData,
  type TrioSelection,
} from '../storage/tdAddressBook';
import { EuropeanDateTimePicker } from '../ui/components/EuropeanDateTimePicker';
import { RoundScheduleOverview } from './RoundScheduleOverview';
import {
  LiveBoardResultsOverview,
  computeExpectedTournamentBoards,
} from './LiveBoardResultsOverview';
import { BoardFrequencyTables } from './BoardFrequencyTables';
import { TdHandbookModal } from './TdHandbookModal';
import { enrichPbnWithBoardResults } from '../utils/onlinePbnExport';
import { GroupBulkRegistrationSection } from './GroupBulkRegistrationSection';
import { TdAddressBookPlayersSection } from './TdAddressBookPlayersSection';
import { heeftPlaceholderSpelersNaam } from './tdTournamentSetup';
import { CustomMovementsManager } from './CustomMovementsManager';
import {
  loadCustomMovements,
  parseCustomMovementInput,
  type CustomMovementWarningCode,
  type SavedCustomMovement,
} from '../storage/customMovementsStore';

export type TdFlowStep = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export interface TdStepPrerequisiteState {
  status: OnlineTournamentStatus;
  hasMovement: boolean;
  hasBoards: boolean;
  hasSeating: boolean;
}

/**
 * Geeft het nummer van de eerste nog niet opgeslagen voorwaarde-stap terug
 * voor de gekozen TD-stap, of `null` wanneer de stap direct zinvol is.
 */
export function getTdStepPrerequisite(
  step: TdFlowStep,
  state: TdStepPrerequisiteState
): TdFlowStep | null {
  if (state.status === 'RUNNING' || state.status === 'FINISHED') {
    return null;
  }
  if (step === 4) {
    return state.hasMovement ? null : 2;
  }
  if (step === 5) {
    if (!state.hasMovement) return 2;
    if (!state.hasBoards) return 3;
    if (!state.hasSeating) return 4;
    return null;
  }
  return null;
}

export interface TdOnlineTournamentPanelProps {
  workerUrl: string;
  tournamentId: string;
  tdToken: string;
  tdAuthToken?: string;
  fetchImpl?: typeof fetch;
  initialDetail?: OnlineTournamentDetail;
  initialBoardResults?: readonly OnlineBoardResultRecord[];
  initialStep?: TdFlowStep;
  initialByTdOpen?: boolean;
  initialSelectedTableId?: string | null;
  createdRecoveryCode?: string | null;
  playerBaseUrl?: string;
  refreshKey?: number;
  testFillRequestKey?: number;
  onLastResponse?: (entry: OnlineClientResponseLog) => void;
  onStatusChange?: (status: OnlineTournamentStatus, updated: OnlineTournamentSummary) => void;
  onGoToTable?: (params: {
    tournamentId: string;
    tableId: string;
    boardNo?: number;
    flagId?: string;
    flag?: OnlineTournamentFlag;
    url: string;
  }) => void;
}

const STATUS_OPTIONS: readonly OnlineTournamentStatus[] = [
  'OPEN',
  'CLOSED',
  'RUNNING',
  'FINISHED',
] as const;

const MOVEMENT_TYPES: readonly OnlineMovementType[] = [
  'HOWELL',
  'MITCHELL',
  'MULTIPLEX',
  'CUSTOM_JSON',
] as const;

const STEP_NUMBERS: readonly TdFlowStep[] = [1, 2, 3, 4, 5, 6, 7] as const;

function countPbnDeals(rawPbn: string): number {
  const matches = rawPbn.match(/\[Deal\s+"[^"]+"\]/gi);
  return matches ? matches.length : 0;
}

const DEBUG_TEST_PAIRS: ReadonlyArray<{ player1: string; player2: string }> = [
  { player1: 'Jan Jansen', player2: 'Piet Pietersen' },
  { player1: 'Anna de Vries', player2: 'Ben Bakker' },
  { player1: 'Cora Visser', player2: 'Dirk Smit' },
  { player1: 'Eva Meijer', player2: 'Fons Boer' },
  { player1: 'Gert Mulder', player2: 'Henk Bos' },
  { player1: 'Ida Vos', player2: 'Jaap Peters' },
];

export interface OnlinePreflightIssues {
  hasAnyIssue: boolean;
  boardCountMismatch: { actual: number; expected: number } | null;
  missingPairNumbers: number[];
  placeholderPairNumbers: number[];
}

export function computeOnlinePreflightIssues(params: {
  boardsCount: number;
  movementRounds: number;
  movementBoardsPerRound: number;
  pairCount: number;
  hasBye: boolean;
  seating: readonly OnlineSeatingAssignment[];
  registrations: readonly OnlineRegistration[];
}): OnlinePreflightIssues {
  const expectedBoards =
    params.movementRounds > 0 && params.movementBoardsPerRound > 0
      ? Math.floor(params.movementRounds) * Math.floor(params.movementBoardsPerRound)
      : 0;
  const boardCountMismatch =
    expectedBoards > 0 && params.boardsCount !== expectedBoards
      ? { actual: Math.max(0, Math.floor(params.boardsCount)), expected: expectedBoards }
      : null;

  const regById = new Map<string, OnlineRegistration>();
  for (const reg of params.registrations) {
    regById.set(reg.pairId, reg);
  }

  const missingPairNumbers: number[] = [];
  const placeholderPairNumbers: number[] = [];
  const byeSlots = params.seating.filter((s) => !s.pairId);
  const allowedByeCount = params.hasBye ? 1 : 0;

  if (byeSlots.length > allowedByeCount) {
    for (const slot of byeSlots.slice(allowedByeCount > 0 ? 1 : 0)) {
      missingPairNumbers.push(slot.pairNo);
    }
  } else if (params.seating.length === 0 && params.pairCount > 0) {
    const expectedReal = params.hasBye ? Math.max(1, params.pairCount - 1) : params.pairCount;
    for (let i = 1; i <= expectedReal; i += 1) {
      missingPairNumbers.push(i);
    }
  }

  for (const slot of params.seating) {
    if (!slot.pairId) continue;
    const reg = regById.get(slot.pairId);
    if (!reg) {
      if (!missingPairNumbers.includes(slot.pairNo)) {
        missingPairNumbers.push(slot.pairNo);
      }
      continue;
    }
    const p1 = reg.playerName.trim();
    const p2 = (reg.partnerName ?? '').trim();
    if (!p1 || !p2 || heeftPlaceholderSpelersNaam(p1) || heeftPlaceholderSpelersNaam(p2)) {
      placeholderPairNumbers.push(slot.pairNo);
    }
  }

  const hasAnyIssue =
    boardCountMismatch !== null ||
    missingPairNumbers.length > 0 ||
    placeholderPairNumbers.length > 0;
  return {
    hasAnyIssue,
    boardCountMismatch,
    missingPairNumbers,
    placeholderPairNumbers,
  };
}

function formatLocalizedPbnHandForPreview(pbnHand: string, lang: 'nl' | 'en' | 'fr'): string {
  const parts = pbnHand.trim().split('.');
  const suits = ['♠', '♥', '♦', '♣'] as const;
  const mapRanks = (suitText: string): string => {
    const cleaned = suitText.trim();
    if (!cleaned) return '—';
    return cleaned
      .replace(/T/g, '10')
      .replace(/K/g, lang === 'nl' ? 'H' : lang === 'fr' ? 'R' : 'K')
      .replace(/Q/g, lang === 'nl' ? 'V' : lang === 'fr' ? 'D' : 'Q')
      .replace(/J/g, lang === 'nl' ? 'B' : lang === 'fr' ? 'V' : 'J');
  };
  return suits.map((sym, idx) => `${sym} ${mapRanks(parts[idx] ?? '')}`).join(' · ');
}

function formatLocalizedDealHandsForPreview(
  pbnDeal: string,
  lang: 'nl' | 'en' | 'fr'
): Array<{ seatLabel: string; handText: string }> {
  const match = pbnDeal.trim().match(/^([NESW]):(.+)$/i);
  if (!match) return [];
  const order: Array<'N' | 'E' | 'S' | 'W'> = ['N', 'E', 'S', 'W'];
  const startIdx = order.indexOf(match[1].toUpperCase() as 'N' | 'E' | 'S' | 'W');
  if (startIdx < 0) return [];
  const hands = match[2].trim().split(/\s+/);
  const labelFor = (seat: 'N' | 'E' | 'S' | 'W'): string => {
    if (lang === 'nl') return seat === 'E' ? 'O' : seat === 'S' ? 'Z' : seat;
    if (lang === 'fr') return seat === 'W' ? 'O' : seat;
    return seat;
  };
  return hands.slice(0, 4).map((raw, idx) => ({
    seatLabel: labelFor(order[(startIdx + idx) % 4]),
    handText: formatLocalizedPbnHandForPreview(raw, lang),
  }));
}

export function TdOnlineTournamentPanel({
  workerUrl,
  tournamentId,
  tdToken,
  tdAuthToken = '',
  fetchImpl,
  initialDetail,
  initialBoardResults,
  initialStep = 1,
  initialByTdOpen = false,
  initialSelectedTableId = null,
  createdRecoveryCode = null,
  playerBaseUrl,
  refreshKey = 0,
  testFillRequestKey = 0,
  onLastResponse,
  onStatusChange,
  onGoToTable,
}: TdOnlineTournamentPanelProps): ReactElement {
  const { t, taal } = useTranslation();
  const trimmedTournamentId = tournamentId.trim();
  const effectiveTdToken = useMemo(
    () => resolveEffectiveTdToken(trimmedTournamentId, tdToken),
    [trimmedTournamentId, tdToken]
  );
  const trimmedTdAuthToken = tdAuthToken.trim();
  const hasTournamentId = trimmedTournamentId.length > 0;

  useEffect(() => {
    if (trimmedTournamentId && isTournamentTdToken(tdToken)) {
      saveStoredTdToken(trimmedTournamentId, tdToken.trim());
    }
  }, [trimmedTournamentId, tdToken]);

  const opts = {
    ...(workerUrl ? { workerUrl } : {}),
    ...(trimmedTdAuthToken ? { tdAuthToken: trimmedTdAuthToken } : {}),
    ...(fetchImpl ? { fetchImpl } : {}),
    ...(onLastResponse ? { onLastResponse } : {}),
  };

  const initialParts = isoToEuropeanDateAndTime(initialDetail?.scheduledAt ?? initialDetail?.date);
  const initialApproved = (initialDetail?.registrations ?? []).filter((r) => r.status === 'APPROVED');

  const [detail, setDetail] = useState<OnlineTournamentDetail | null>(initialDetail ?? null);
  const [activeStep, setActiveStep] = useState<TdFlowStep>(initialStep);
  const [handbookOpen, setHandbookOpen] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(!initialDetail);
  const [isBusy, setIsBusy] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const [broadcastText, setBroadcastText] = useState<string>('');
  const [confirmingRestart, setConfirmingRestart] = useState<boolean>(false);

  // Stap 1: Bewerkbare instellingen
  const [title, setTitle] = useState<string>(initialDetail?.title ?? '');
  const [dateStr, setDateStr] = useState<string>(initialParts.date);
  const [timeStr, setTimeStr] = useState<string>(initialParts.time);
  const [format, setFormat] = useState<OnlineTournamentFormat>(initialDetail?.format ?? 'MP');
  const [rounds, setRounds] = useState<string>(String(initialDetail?.rounds ?? 4));
  const [boardsPerRound, setBoardsPerRound] = useState<string>(
    String(initialDetail?.boardsPerRound ?? 4)
  );
  const [maxPairs, setMaxPairs] = useState<string>(
    initialDetail?.maxPairs ? String(initialDetail.maxPairs) : ''
  );
  const [admissionMode, setAdmissionMode] = useState<OnlineAdmissionMode>(
    initialDetail?.admissionMode ?? 'open'
  );
  const [joinCode, setJoinCode] = useState<string>('');
  const [status, setStatus] = useState<OnlineTournamentStatus>(initialDetail?.status ?? 'OPEN');

  // Stap 1: Inline partner bewerken & kopieer-feedback
  const [editingPairId, setEditingPairId] = useState<string | null>(null);
  const [editingPartnerName, setEditingPartnerName] = useState<string>('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Stap 1 & Stap 4: Handmatig paar inschrijven door TD + lokaal adresboek
  const [byTdOpen, setByTdOpen] = useState<boolean>(initialByTdOpen);
  const [playersBookOpen, setPlayersBookOpen] = useState<boolean>(false);
  const [byTdPlayer1, setByTdPlayer1] = useState<string>('');
  const [byTdPlayer2, setByTdPlayer2] = useState<string>('');
  const [byTdPlayer3, setByTdPlayer3] = useState<string>('');
  const [byTdTrioChoice, setByTdTrioChoice] = useState<TrioSelection>('12');
  const [byTdIsOneOff, setByTdIsOneOff] = useState<boolean>(false);
  const [byTdPairSearch, setByTdPairSearch] = useState<string>('');
  const [byTdResult, setByTdResult] = useState<RegisterPairByTdResult | null>(null);
  const [addressBook, setAddressBook] = useState<TdAddressBookData>(() => loadTdAddressBook());
  const [pairTokenMap, setPairTokenMap] = useState<Record<string, string>>(() =>
    getStoredTdPairTokensForTournament(tournamentId)
  );

  // Stap 2: Schema
  const [movementType, setMovementType] = useState<OnlineMovementType>(
    initialDetail?.movement?.type ?? 'HOWELL'
  );
  const [movementPairCount, setMovementPairCount] = useState<string>(
    String(initialDetail?.movement?.pairCount ?? Math.max(4, initialApproved.length))
  );
  const [movementRounds, setMovementRounds] = useState<string>(
    String(initialDetail?.movement?.rounds ?? initialDetail?.rounds ?? 4)
  );
  const [movementBoardsPerRound, setMovementBoardsPerRound] = useState<string>(
    String(initialDetail?.movement?.boardsPerRound ?? initialDetail?.boardsPerRound ?? 4)
  );
  const [customJsonText, setCustomJsonText] = useState<string>('');
  const [customJsonFileName, setCustomJsonFileName] = useState<string | null>(null);
  const [customMovementWarnings, setCustomMovementWarnings] = useState<CustomMovementWarningCode[]>([]);
  const [savedCustomMovements, setSavedCustomMovements] = useState<SavedCustomMovement[]>(() =>
    loadCustomMovements()
  );
  const [selectedCustomMovementId, setSelectedCustomMovementId] = useState<string>('');
  const customJsonInputRef = useRef<HTMLInputElement | null>(null);

  // Stap 3: Spellen
  const [boardsMode, setBoardsMode] = useState<'generate' | 'pbn'>('generate');
  const [boardsCountInput, setBoardsCountInput] = useState<string>(
    String(
      initialDetail?.boardsCount ??
        Math.max(4, (initialDetail?.rounds ?? 4) * (initialDetail?.boardsPerRound ?? 4))
    )
  );
  const [pbnText, setPbnText] = useState<string>('');
  const [localDdResults, setLocalDdResults] = useState<OnlineBoardDdMap>(() => {
    const fromStored = normalizeOnlineBoardDdMap(initialDetail?.storedBoards?.ddResults);
    const initialPbn =
      initialDetail?.storedBoards?.pbnText?.trim() || initialDetail?.sessionPbn?.trim() || '';
    const fromPbn = initialPbn ? extractDdResultsFromPbn(initialPbn) : {};
    return mergeOnlineBoardDdMaps(fromStored, fromPbn);
  });
  const [isComputingDd, setIsComputingDd] = useState<boolean>(false);
  const pbnInputRef = useRef<HTMLInputElement | null>(null);
  const lastHandledTestFillRef = useRef<number>(testFillRequestKey);
  const testFillIndexRef = useRef<number>(0);

  // Stap 4: Indeling (incl. BYE / stilzit)
  const [seatingDraft, setSeatingDraft] = useState<OnlineSeatingAssignment[]>(() => {
    if (initialDetail?.seating && initialDetail.seating.length > 0) {
      return initialDetail.seating;
    }
    return buildOnlineSeatingSlots(
      initialApproved,
      initialDetail?.movement?.pairCount ?? initialApproved.length
    );
  });

  // Stap 5: Live tafelbeheer, flags & ronde-overgang
  const [selectedTableId, setSelectedTableId] = useState<string | null>(initialSelectedTableId);
  const [subSeat, setSubSeat] = useState<OnlineSeatCode>('N');
  const [subNewName, setSubNewName] = useState<string>('');
  const [confirmingResetTableId, setConfirmingResetTableId] = useState<string | null>(null);
  const [flagReason, setFlagReason] = useState<string>('');
  const [flagBoardNo, setFlagBoardNo] = useState<string>('');
  const [confirmingAdvance, setConfirmingAdvance] = useState<boolean>(false);

  // Stap 5/6: Live borduitslagen
  const [boardResults, setBoardResults] = useState<OnlineBoardResultRecord[]>(
    () => (initialBoardResults ? [...initialBoardResults] : [])
  );
  const [isLoadingBoardResults, setIsLoadingBoardResults] = useState<boolean>(false);
  const [boardResultsError, setBoardResultsError] = useState<string | null>(null);

  // Stap 6: Competitiekoppeling
  const [newCompName, setNewCompName] = useState<string>('');
  const [existingCompId, setExistingCompId] = useState<string>('');
  const [linkedComp, setLinkedComp] = useState<OnlineCompetitionSummary | null>(null);

  const triggerPbnDownload = (filename: string, content: string): void => {
    if (typeof document === 'undefined' || typeof Blob === 'undefined') return;
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const translateErr = useCallback(
    (err: unknown): string => {
      if (err instanceof OnlineTournamentApiError) {
        const key = getOnlineTournamentErrorKey(err.code);
        const base = t(`onlineTournaments.${key}` as Parameters<typeof t>[0]);
        if (key === 'errorGeneric' || err.status === 400) {
          return formatOnlineTournamentApiError(err, base);
        }
        return base;
      }
      if (err instanceof Error && err.message) return err.message;
      return t('onlineTournaments.errorGeneric');
    },
    [t]
  );

  const applyDetail = useCallback((d: OnlineTournamentDetail) => {
    const parts = isoToEuropeanDateAndTime(d.scheduledAt ?? d.date);
    setDetail(d);
    setTitle(d.title);
    setDateStr(parts.date);
    setTimeStr(parts.time);
    setFormat(d.format);
    setRounds(String(d.rounds));
    setBoardsPerRound(String(d.boardsPerRound));
    setMaxPairs(d.maxPairs ? String(d.maxPairs) : '');
    setAdmissionMode(d.admissionMode);
    setStatus(d.status);

    const approved = d.registrations.filter((r) => r.status === 'APPROVED');
    if (d.movement) {
      setMovementType(d.movement.type);
      setMovementPairCount(String(d.movement.pairCount));
      setMovementRounds(String(d.movement.rounds));
      setMovementBoardsPerRound(String(d.movement.boardsPerRound));
    } else {
      setMovementPairCount(String(Math.max(4, approved.length)));
      setMovementRounds(String(d.rounds));
      setMovementBoardsPerRound(String(d.boardsPerRound));
    }

    if (typeof d.boardsCount === 'number' && d.boardsCount > 0) {
      setBoardsCountInput(String(d.boardsCount));
    } else {
      setBoardsCountInput(String(Math.max(4, d.rounds * d.boardsPerRound)));
    }

    if (d.seating && d.seating.length > 0) {
      setSeatingDraft(d.seating);
    } else {
      setSeatingDraft(buildOnlineSeatingSlots(approved, d.movement?.pairCount ?? approved.length));
    }

    const fromStoredDd = normalizeOnlineBoardDdMap(d.storedBoards?.ddResults);
    const nextPbn = d.storedBoards?.pbnText?.trim() || d.sessionPbn?.trim() || '';
    const fromPbnDd = nextPbn ? extractDdResultsFromPbn(nextPbn) : {};
    const mergedInitialDd = mergeOnlineBoardDdMaps(fromStoredDd, fromPbnDd);
    if (Object.keys(mergedInitialDd).length > 0) {
      setLocalDdResults((prev) => mergeOnlineBoardDdMaps(prev, mergedInitialDd));
    }
  }, []);

  const loadDetail = useCallback(async () => {
    if (!trimmedTournamentId || (!effectiveTdToken && !trimmedTdAuthToken)) return;
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const loaded = await fetchOnlineTournamentDetail(trimmedTournamentId, {
        ...opts,
        tdToken: effectiveTdToken,
      });
      applyDetail(loaded);
    } catch (err) {
      setErrorMsg(translateErr(err));
    } finally {
      setIsLoading(false);
    }
  }, [trimmedTournamentId, effectiveTdToken, trimmedTdAuthToken, workerUrl, fetchImpl, applyDetail, translateErr]);

  const loadBoardResults = useCallback(async () => {
    if (!trimmedTournamentId || (!effectiveTdToken && !trimmedTdAuthToken)) return;
    setIsLoadingBoardResults(true);
    setBoardResultsError(null);
    try {
      const res = await getBoardResults(
        trimmedTournamentId,
        effectiveTdToken ? { 'X-TD-Token': effectiveTdToken } : {},
        opts
      );
      setBoardResults(res.boardResults);
    } catch (err) {
      setBoardResultsError(translateErr(err));
    } finally {
      setIsLoadingBoardResults(false);
    }
  }, [trimmedTournamentId, effectiveTdToken, trimmedTdAuthToken, workerUrl, fetchImpl, translateErr]);

  const refreshDetailSilent = useCallback(async () => {
    if (!trimmedTournamentId || (!effectiveTdToken && !trimmedTdAuthToken)) return;
    try {
      const loaded = await fetchOnlineTournamentDetail(trimmedTournamentId, {
        ...opts,
        tdToken: effectiveTdToken,
      });
      applyDetail(loaded);
    } catch {
      // Stille achtergrondverversing negeert tijdelijke netwerkfouten zodat actieve TD-acties niet verstoord worden.
    }
  }, [trimmedTournamentId, effectiveTdToken, trimmedTdAuthToken, workerUrl, fetchImpl, applyDetail]);

  useEffect(() => {
    if (initialDetail && refreshKey === 0) return;
    void loadDetail();
  }, [initialDetail, refreshKey, loadDetail]);

  useEffect(() => {
    if ((status !== 'RUNNING' && activeStep !== 5) || isBusy) return;
    if (!trimmedTournamentId || (!effectiveTdToken && !trimmedTdAuthToken)) return;
    if (typeof window === 'undefined') return;
    const timer = window.setInterval(() => {
      void refreshDetailSilent();
    }, 10000);
    return () => window.clearInterval(timer);
  }, [status, activeStep, isBusy, trimmedTournamentId, effectiveTdToken, trimmedTdAuthToken, refreshDetailSilent]);

  useEffect(() => {
    if (activeStep !== 5 && activeStep !== 6) return;
    if (initialBoardResults && refreshKey === 0) return;
    void loadBoardResults();
  }, [activeStep, initialBoardResults, refreshKey, loadBoardResults]);

  // Snelle testvulling vanuit ⚙ Geavanceerd / Debug
  useEffect(() => {
    if (testFillRequestKey > lastHandledTestFillRef.current) {
      lastHandledTestFillRef.current = testFillRequestKey;
      const sample = DEBUG_TEST_PAIRS[testFillIndexRef.current % DEBUG_TEST_PAIRS.length];
      testFillIndexRef.current += 1;
      setByTdOpen(true);
      setByTdPlayer1(sample.player1);
      setByTdPlayer2(sample.player2);
      setByTdPlayer3('');
      setByTdTrioChoice('12');
      setNoticeMsg(t('onlineTournaments.debugTestnamenIngevuldMelding'));
    }
  }, [testFillRequestKey, t]);

  // Lokaal TD-adresboek synchroniseren bij event en automatisch vullen vanuit goedgekeurde paren
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
    const onUpdate = (): void => {
      setAddressBook(loadTdAddressBook());
    };
    window.addEventListener(TD_ADDRESS_BOOK_UPDATED_EVENT, onUpdate);
    return () => {
      window.removeEventListener(TD_ADDRESS_BOOK_UPDATED_EVENT, onUpdate);
    };
  }, []);

  useEffect(() => {
    setPairTokenMap(getStoredTdPairTokensForTournament(tournamentId));
  }, [tournamentId]);

  useEffect(() => {
    const approvedPairs = (detail?.registrations ?? [])
      .filter((r) => r.status === 'APPROVED' && r.playerName.trim().length > 0)
      .map((r) => ({
        player1Name: r.playerName,
        ...(r.partnerName ? { player2Name: r.partnerName } : {}),
      }));
    if (approvedPairs.length > 0) {
      const updated = recordPairsInTdAddressBook(approvedPairs);
      setAddressBook(updated);
    }
  }, [detail?.registrations]);

  const handleCopyText = async (value: string, key: string): Promise<void> => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
      }
    } catch {
      // Kopieerfout negeren in sandbox iframe
    }
    setCopiedKey(key);
    setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 2000);
  };

  const statusLabelFor = (s: OnlineTournamentStatus): string => {
    switch (s) {
      case 'OPEN':
        return t('onlineTournaments.statusOpen');
      case 'CLOSED':
        return t('onlineTournaments.statusClosed');
      case 'RUNNING':
        return t('onlineTournaments.statusRunning');
      case 'FINISHED':
        return t('onlineTournaments.statusFinished');
    }
  };

  const statusHelpFor = (s: OnlineTournamentStatus): string => {
    switch (s) {
      case 'OPEN':
        return t('onlineTournaments.statusUitlegOpen');
      case 'CLOSED':
        return t('onlineTournaments.statusUitlegClosed');
      case 'RUNNING':
        return t('onlineTournaments.statusUitlegRunning');
      case 'FINISHED':
        return t('onlineTournaments.statusUitlegFinished');
    }
  };

  const stepLabelFor = (s: TdFlowStep): string => {
    switch (s) {
      case 1:
        return t('onlineTournaments.step1Label');
      case 2:
        return t('onlineTournaments.step2Label');
      case 3:
        return t('onlineTournaments.step3Label');
      case 4:
        return t('onlineTournaments.step4Label');
      case 5:
        return t('onlineTournaments.step5Label');
      case 6:
        return t('onlineTournaments.step6Label');
      case 7:
        return t('onlineTournaments.step7Label');
    }
  };

  const handleImmediateStatusChange = async (nextStatus: OnlineTournamentStatus): Promise<void> => {
    if (isBusy) return;
    setIsBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const updated = await updateOnlineTournament(
        trimmedTournamentId,
        { status: nextStatus },
        effectiveTdToken,
        opts
      );
      setStatus(updated.status);
      setDetail((prev) => (prev ? { ...prev, ...updated } : prev));
      onStatusChange?.(updated.status, updated);
      setNoticeMsg(
        t('onlineTournaments.tdStatusBijgewerkt').replace('{status}', statusLabelFor(updated.status))
      );
      if (nextStatus === 'FINISHED') {
        setActiveStep(7);
      }
      await loadDetail();
    } catch (err) {
      setErrorMsg(translateErr(err));
    } finally {
      setIsBusy(false);
    }
  };

  const handleSaveSettings = async (): Promise<void> => {
    let scheduledIso: string | undefined;
    if (dateStr.trim()) {
      const parsedIso = parseEuropeanDateTimeToIso(dateStr, timeStr || '19:30');
      if (!parsedIso) {
        setErrorMsg(t('onlineTournaments.foutOngeldigeDatumTijd'));
        return;
      }
      scheduledIso = parsedIso;
    }

    setIsBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const maxPairsNum = maxPairs.trim() ? Number(maxPairs) : null;
      const updated = await updateOnlineTournament(
        trimmedTournamentId,
        {
          title: title.trim() || undefined,
          ...(scheduledIso ? { scheduledAt: scheduledIso, date: scheduledIso } : {}),
          format,
          rounds: Math.max(1, Number(rounds) || 1),
          boardsPerRound: Math.max(1, Number(boardsPerRound) || 1),
          maxPairs: maxPairsNum && Number.isFinite(maxPairsNum) ? maxPairsNum : null,
          admissionMode,
          ...(joinCode.trim() ? { joinCode: joinCode.trim() } : {}),
          status,
        },
        effectiveTdToken,
        opts
      );
      setJoinCode('');
      onStatusChange?.(updated.status, updated);
      setNoticeMsg(t('onlineTournaments.tdInstellingenOpgeslagen'));
      await loadDetail();
    } catch (err) {
      setErrorMsg(translateErr(err));
    } finally {
      setIsBusy(false);
    }
  };

  const handleSetRegistrationStatus = async (
    reg: OnlineRegistration,
    nextStatus: OnlineRegistrationStatus
  ): Promise<void> => {
    setIsBusy(true);
    setErrorMsg(null);
    try {
      const updated = await updateTournamentRegistration(
        trimmedTournamentId,
        reg.pairId,
        { status: nextStatus },
        effectiveTdToken,
        'td',
        opts
      );
      setDetail((prev) =>
        prev
          ? {
              ...prev,
              registrations: prev.registrations.map((r) =>
                r.pairId === reg.pairId ? updated : r
              ),
            }
          : prev
      );
    } catch (err) {
      setErrorMsg(translateErr(err));
    } finally {
      setIsBusy(false);
    }
  };

  const handleSavePartnerEdit = async (reg: OnlineRegistration): Promise<void> => {
    setIsBusy(true);
    setErrorMsg(null);
    try {
      const trimmedPartner = editingPartnerName.trim();
      const updated = await updateTournamentRegistration(
        trimmedTournamentId,
        reg.pairId,
        {
          playerName: reg.playerName,
          ...(trimmedPartner ? { partnerName: trimmedPartner } : {}),
        },
        effectiveTdToken,
        'td',
        opts
      );
      setDetail((prev) =>
        prev
          ? {
              ...prev,
              registrations: prev.registrations.map((r) =>
                r.pairId === reg.pairId ? updated : r
              ),
            }
          : prev
      );
      setEditingPairId(null);
      setEditingPartnerName('');
    } catch (err) {
      setErrorMsg(translateErr(err));
    } finally {
      setIsBusy(false);
    }
  };

  const handleDeleteRegistration = async (reg: OnlineRegistration): Promise<void> => {
    setIsBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      await deleteTournamentRegistration(trimmedTournamentId, reg.pairId, effectiveTdToken, 'td', opts);
      removeStoredTdPairToken(trimmedTournamentId, reg.pairId);
      setPairTokenMap((prev) => {
        if (!(reg.pairId in prev)) return prev;
        const next = { ...prev };
        delete next[reg.pairId];
        return next;
      });
      setDetail((prev) =>
        prev
          ? {
              ...prev,
              registrations: prev.registrations.filter((r) => r.pairId !== reg.pairId),
            }
          : prev
      );
      setNoticeMsg(t('onlineTournaments.verwijderdMelding'));
    } catch (err) {
      setErrorMsg(translateErr(err));
    } finally {
      setIsBusy(false);
    }
  };

  const handleRegisterByTd = async (): Promise<void> => {
    if (!trimmedTournamentId) {
      setErrorMsg(t('onlineTournaments.foutToernooiIdOntbreekt'));
      return;
    }
    const p1 = byTdPlayer1.trim();
    const p2 = byTdPlayer2.trim();
    const p3 = byTdPlayer3.trim();
    const hasFullTrio = Boolean(p1 && p2 && p3);
    const activePair = hasFullTrio
      ? resolveTrioPair(p1, p2, p3, byTdTrioChoice)
      : {
          player1Name: p1 || p2 || p3,
          player2Name: p1 ? p2 || p3 || undefined : p2 && p3 ? p3 : undefined,
        };
    if (!activePair.player1Name) {
      setErrorMsg(t('onlineTournaments.foutNaamVerplicht'));
      return;
    }
    setIsBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const result = await registerPairByTd(
        trimmedTournamentId,
        {
          player1Name: activePair.player1Name,
          ...(activePair.player2Name ? { player2Name: activePair.player2Name } : {}),
        },
        effectiveTdToken,
        opts
      );
      setByTdResult(result);
      if (result.participantToken) {
        saveStoredTdPairToken(trimmedTournamentId, result.registration.pairId, result.participantToken);
        setPairTokenMap((prev) => ({
          ...prev,
          [result.registration.pairId]: result.participantToken,
        }));
      }
      if (!byTdIsOneOff && p1) {
        const updatedBook = recordPairsInTdAddressBook([
          {
            player1Name: p1,
            ...(p2 ? { player2Name: p2 } : {}),
            ...(p3 ? { player3Name: p3 } : {}),
          },
        ]);
        setAddressBook(updatedBook);
      }
      setByTdPlayer1('');
      setByTdPlayer2('');
      setByTdPlayer3('');
      setByTdTrioChoice('12');
      setByTdIsOneOff(false);
      setByTdPairSearch('');
      setNoticeMsg(t('onlineTournaments.tdByTdAangemeldMelding'));
      await loadDetail();
    } catch (err) {
      setErrorMsg(translateErr(err));
    } finally {
      setIsBusy(false);
    }
  };

  const handleCustomJsonUpload = (e: ChangeEvent<HTMLInputElement>): void => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCustomJsonFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const raw = reader.result;
      try {
        const parsed = parseCustomMovementInput(raw, file.name.replace(/\.[^.]+$/, ''), taal);
        setCustomJsonText(JSON.stringify(parsed.schema, null, 2));
        setCustomMovementWarnings(parsed.warnings);
        setSelectedCustomMovementId('');
        setErrorMsg(null);
        setNoticeMsg(
          parsed.sourceFormat === 'nbb'
            ? t('onlineTournaments.customMovementNbbGeconverteerdMelding')
            : null
        );
      } catch (err) {
        setCustomJsonText(raw);
        setCustomMovementWarnings([]);
        setNoticeMsg(null);
        setErrorMsg(
          err instanceof Error && err.message
            ? `${t('onlineTournaments.customMovementFoutOngeldig')} (${err.message})`
            : t('onlineTournaments.customMovementFoutOngeldig')
        );
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const movementGroupPreview = useMemo(() => {
    if (movementType === 'CUSTOM_JSON') {
      const trimmed = customJsonText.trim();
      if (!trimmed) return null;
      try {
        const parsed = parseCustomMovementInput(trimmed, customJsonFileName ?? undefined, taal);
        if (!parsed.schema.assignments || parsed.schema.assignments.length === 0) return null;
        return regroupOnlineMovementAssignmentsForOnline(parsed.schema.assignments, {
          type: 'CUSTOM_JSON',
          pairCount: parsed.schema.totalPairs,
          rounds: parsed.schema.rounds,
          boardsPerRound: parsed.schema.boardsPerRound,
          tournamentId: trimmedTournamentId,
        });
      } catch {
        return null;
      }
    }
    const pairCountNum = Math.max(2, Number(movementPairCount) || 4);
    const roundsNum = Math.max(1, Number(movementRounds) || 1);
    const boardsNum = Math.max(1, Number(movementBoardsPerRound) || 4);
    return generateOnlineMovementAssignmentsWithStatus({
      type: movementType,
      pairCount: pairCountNum,
      rounds: roundsNum,
      boardsPerRound: boardsNum,
      tournamentId: trimmedTournamentId,
    });
  }, [
    movementType,
    movementPairCount,
    movementRounds,
    movementBoardsPerRound,
    customJsonText,
    customJsonFileName,
    taal,
    trimmedTournamentId,
  ]);

  const handleSaveMovement = async (): Promise<void> => {
    setIsBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      let payload: OnlineMovementSummary;
      if (movementType === 'CUSTOM_JSON') {
        const parsed = parseCustomMovementInput(customJsonText, customJsonFileName ?? undefined, taal);
        setCustomMovementWarnings(parsed.warnings);
        if (parsed.sourceFormat === 'nbb') {
          setCustomJsonText(JSON.stringify(parsed.schema, null, 2));
        }
        const regrouped = parsed.schema.assignments.length > 0
          ? regroupOnlineMovementAssignmentsForOnline(parsed.schema.assignments, {
              type: 'CUSTOM_JSON',
              pairCount: parsed.schema.totalPairs,
              rounds: parsed.schema.rounds,
              boardsPerRound: parsed.schema.boardsPerRound,
              tournamentId: trimmedTournamentId,
            })
          : null;
        payload = {
          type: 'CUSTOM_JSON',
          name: parsed.schema.name,
          pairCount: parsed.schema.totalPairs,
          hasBye: parsed.schema.isOdd,
          rounds: parsed.schema.rounds,
          boardsPerRound: parsed.schema.boardsPerRound,
          ...(parsed.schema.tableCount !== undefined ? { tableCount: parsed.schema.tableCount } : {}),
          assignments: regrouped ? regrouped.assignments : parsed.schema.assignments,
          raw: parsed.schema,
        };
      } else {
        const pairCountNum = Math.max(2, Number(movementPairCount) || 4);
        const roundsNum = Math.max(1, Number(movementRounds) || 1);
        const boardsNum = Math.max(1, Number(movementBoardsPerRound) || 4);
        const movementName = `${movementType} ${pairCountNum} (${roundsNum}x${boardsNum})`;
        const generated = generateOnlineMovementAssignmentsWithStatus({
          type: movementType,
          pairCount: pairCountNum,
          rounds: roundsNum,
          boardsPerRound: boardsNum,
          tournamentId: trimmedTournamentId,
        });
        payload = {
          type: movementType,
          name: movementName,
          pairCount: pairCountNum,
          hasBye: pairCountNum % 2 === 1,
          rounds: roundsNum,
          boardsPerRound: boardsNum,
          assignments: generated.assignments,
        };
      }
      const saved = await saveOnlineTournamentMovement(
        trimmedTournamentId,
        payload,
        effectiveTdToken,
        opts
      );
      setDetail((prev) => (prev ? { ...prev, movement: saved } : prev));
      const approved = (detail?.registrations ?? []).filter((r) => r.status === 'APPROVED');
      setSeatingDraft(buildOnlineSeatingSlots(approved, saved.pairCount));
      setNoticeMsg(t('onlineTournaments.schemaOpgeslagenMelding'));
    } catch (err) {
      setErrorMsg(translateErr(err));
    } finally {
      setIsBusy(false);
    }
  };

  const handlePbnFileUpload = (e: ChangeEvent<HTMLInputElement>): void => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPbnText(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleSaveBoards = async (): Promise<void> => {
    setIsBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const fallbackCount = Math.max(
        4,
        (detail?.rounds ?? 4) * (detail?.boardsPerRound ?? 4)
      );
      let result;
      let savedDdResults: OnlineBoardDdMap = {};
      let enrichedSubmittedPbn = '';

      if (boardsMode === 'generate') {
        const count = Math.max(1, Number(boardsCountInput) || fallbackCount);
        const generatedBoards = generateOnlineTournamentBoards(count);
        setIsComputingDd(true);
        const ddComputed = await ensureOnlineBoardsDdResultsAsync(generatedBoards);
        savedDdResults = ddComputed.ddResults;
        enrichedSubmittedPbn = formatOnlineBoardsToPbn(generatedBoards, savedDdResults);
        result = await saveOnlineTournamentBoards(
          trimmedTournamentId,
          {
            mode: 'generate',
            count: generatedBoards.length,
            pbn: enrichedSubmittedPbn,
            boards: generatedBoards,
            ...(Object.keys(savedDdResults).length > 0 ? { ddResults: savedDdResults } : {}),
          },
          effectiveTdToken,
          opts
        );
      } else {
        const rawPbn = pbnText.trim();
        const parsedBoards = parseOnlinePbnBoards(rawPbn);
        setIsComputingDd(true);
        const ddComputed = await ensureOnlineBoardsDdResultsAsync(parsedBoards, {
          pbnText: rawPbn,
        });
        savedDdResults = ddComputed.ddResults;
        enrichedSubmittedPbn =
          Object.keys(savedDdResults).length > 0
            ? enrichOnlinePbnWithDdResults(rawPbn, savedDdResults)
            : rawPbn;
        result = await saveOnlineTournamentBoards(
          trimmedTournamentId,
          {
            mode: 'pbn',
            pbn: enrichedSubmittedPbn,
            ...(Object.keys(savedDdResults).length > 0 ? { ddResults: savedDdResults } : {}),
          },
          effectiveTdToken,
          opts
        );
      }

      const mergedReturnedDd = mergeOnlineBoardDdMaps(
        savedDdResults,
        normalizeOnlineBoardDdMap(result.storedBoards?.ddResults)
      );
      const baseNextPbn =
        result.pbnText ??
        result.storedBoards?.pbnText ??
        enrichedSubmittedPbn;
      const nextPbnText =
        baseNextPbn && Object.keys(mergedReturnedDd).length > 0
          ? enrichOnlinePbnWithDdResults(baseNextPbn, mergedReturnedDd)
          : baseNextPbn;
      if (Object.keys(mergedReturnedDd).length > 0) {
        setLocalDdResults((prev) => mergeOnlineBoardDdMaps(prev, mergedReturnedDd));
      }
      setDetail((prev) =>
        prev
          ? {
              ...prev,
              boardsCount: result.boardsCount,
              boards: result.boards,
              storedBoards: {
                ...(result.storedBoards ?? {
                  source: boardsMode === 'generate' ? 'GENERATED' : 'PBN_IMPORT',
                  count: result.boardsCount,
                }),
                ...(nextPbnText ? { pbnText: nextPbnText } : {}),
                ...(Object.keys(mergedReturnedDd).length > 0
                  ? { ddResults: mergedReturnedDd }
                  : result.storedBoards?.ddResults
                    ? { ddResults: result.storedBoards.ddResults }
                    : {}),
                ...(result.updatedAt !== undefined ? { updatedAt: result.updatedAt } : {}),
              },
              ...(result.updatedAt !== undefined ? { boardsUpdatedAt: result.updatedAt } : {}),
            }
          : prev
      );
      setNoticeMsg(
        t('onlineTournaments.spellenGereedStatus').replace('{count}', String(result.boardsCount))
      );
    } catch (err) {
      setErrorMsg(translateErr(err));
    } finally {
      setIsComputingDd(false);
      setIsBusy(false);
    }
  };

  const handleSeatingChange = (pairNo: number, pairId: string): void => {
    const nextPairId = pairId === '__BYE__' ? null : pairId;
    setSeatingDraft((prev) =>
      prev.map((slot) => (slot.pairNo === pairNo ? { ...slot, pairId: nextPairId } : slot))
    );
  };

  const canReshuffleSeating = status !== 'RUNNING' && status !== 'FINISHED';

  const handleAutoAssignSeating = (showNotice = false): void => {
    const approved = (detail?.registrations ?? []).filter((r) => r.status === 'APPROVED');
    const targetPairCount = Math.max(detail?.movement?.pairCount ?? 0, approved.length);
    const nextSeed = `${trimmedTournamentId || 'tour'}-${Date.now()}-${Math.floor(Math.random() * 1_000_000)}`;
    setSeatingDraft(
      buildOnlineSeatingSlots(approved, targetPairCount, {
        seedingMode: 'random',
        seed: nextSeed,
        schema: detail?.movement
          ? {
              pairCount: targetPairCount,
              tournamentId: trimmedTournamentId || undefined,
              assignments: detail.movement.assignments,
            }
          : undefined,
      })
    );
    if (showNotice) {
      setErrorMsg(null);
      setNoticeMsg(t('onlineTournaments.indelingOpnieuwGeschudMelding'));
    }
  };

  const handleSaveSeating = async (): Promise<void> => {
    if (seatingDraft.length === 0) {
      setNoticeMsg(null);
      setErrorMsg(t('onlineTournaments.foutIndelingLeeg'));
      return;
    }
    setIsBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const saved = await saveOnlineTournamentSeating(
        trimmedTournamentId,
        seatingDraft,
        effectiveTdToken,
        opts
      );
      setSeatingDraft(saved);
      setDetail((prev) => (prev ? { ...prev, seating: saved } : prev));
      setNoticeMsg(t('onlineTournaments.indelingOpgeslagenMelding'));
    } catch (err) {
      setErrorMsg(translateErr(err));
    } finally {
      setIsBusy(false);
    }
  };

  const handleAddRobotPairForBye = async (): Promise<void> => {
    if (!trimmedTournamentId || !effectiveTdToken) return;
    setIsBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const robotReg = await registerRobotPairForBye(
        trimmedTournamentId,
        effectiveTdToken,
        opts
      );
      setDetail((prev) =>
        prev
          ? {
              ...prev,
              approvedCount: prev.approvedCount + 1,
              registrations: [...prev.registrations, robotReg],
            }
          : prev
      );
      setSeatingDraft((prev) => {
        const base = prev.length > 0 ? prev : effectiveSeating;
        const byeIdx = base.findIndex((s) => s.pairId === null);
        if (byeIdx === -1) return base;
        return base.map((s, idx) =>
          idx === byeIdx ? { ...s, pairId: robotReg.pairId } : s
        );
      });
      setNoticeMsg(t('onlineTournaments.robotPaarIngezetMelding'));
    } catch (err) {
      setErrorMsg(translateErr(err));
    } finally {
      setIsBusy(false);
    }
  };

  const handleRemoveRobotPair = async (pairId: string): Promise<void> => {
    if (!trimmedTournamentId || !effectiveTdToken) return;
    setIsBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      await deleteTournamentRegistration(
        trimmedTournamentId,
        pairId,
        effectiveTdToken,
        'td',
        opts
      );
      setDetail((prev) =>
        prev
          ? {
              ...prev,
              approvedCount: Math.max(0, prev.approvedCount - 1),
              registrations: prev.registrations.filter((r) => r.pairId !== pairId),
            }
          : prev
      );
      setSeatingDraft((prev) => {
        const base = prev.length > 0 ? prev : effectiveSeating;
        return base.map((s) => (s.pairId === pairId ? { ...s, pairId: null } : s));
      });
    } catch (err) {
      setErrorMsg(translateErr(err));
    } finally {
      setIsBusy(false);
    }
  };

  const handleStartTournament = async (): Promise<void> => {
    setIsBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const res = await startOnlineTournament(trimmedTournamentId, effectiveTdToken, opts);
      setStatus(res.status);
      setDetail((prev) =>
        prev ? { ...prev, status: res.status, currentRound: res.currentRound } : prev
      );
      onStatusChange?.(res.status, {
        ...(detail ?? {
          id: tournamentId,
          title,
          format,
          rounds: Number(rounds) || 4,
          boardsPerRound: Number(boardsPerRound) || 4,
          admissionMode,
          requiresJoinCode: false,
          status: res.status,
          approvedCount: 0,
        }),
        status: res.status,
      });
      setActiveStep(5);
      setNoticeMsg(t('onlineTournaments.toernooiGestartMelding'));
      await loadDetail();
    } catch (err) {
      setErrorMsg(translateErr(err));
    } finally {
      setIsBusy(false);
    }
  };

  const shareUrl = buildOnlineTournamentShareUrl(tournamentId, playerBaseUrl);
  const tournamentShareText = `${title || detail?.title || tournamentId} — ${shareUrl}`;
  const tournamentWaUrl = buildWhatsAppShareUrl(tournamentShareText);

  const registrations = detail?.registrations ?? [];
  const approvedRegistrations = registrations.filter((r) => r.status === 'APPROVED');
  const pendingCount =
    detail?.pendingCount ?? registrations.filter((r) => r.status === 'PENDING').length;

  const boardsCountReady = detail?.boardsCount ?? detail?.boards?.length ?? 0;
  const targetSeatingPairCount = Math.max(
    detail?.movement?.pairCount ?? 0,
    approvedRegistrations.length
  );
  const effectiveSeating: OnlineSeatingAssignment[] = (() => {
    if (seatingDraft.length === 0) {
      return buildOnlineSeatingSlots(approvedRegistrations, targetSeatingPairCount);
    }
    if (seatingDraft.length >= targetSeatingPairCount) {
      return seatingDraft;
    }
    const usedIds = new Set(
      seatingDraft.map((s) => s.pairId).filter((id): id is string => Boolean(id))
    );
    const unassigned = approvedRegistrations.filter((r) => !usedIds.has(r.pairId));
    const maxExistingNo = seatingDraft.reduce((m, s) => Math.max(m, s.pairNo), 0);
    const extraCount = targetSeatingPairCount - seatingDraft.length;
    const extras: OnlineSeatingAssignment[] = Array.from({ length: extraCount }, (_, idx) => ({
      pairNo: maxExistingNo + idx + 1,
      pairId: unassigned[idx]?.pairId ?? null,
    }));
    return [...seatingDraft, ...extras];
  })();

  const isStepCompleted = (s: TdFlowStep): boolean => {
    switch (s) {
      case 1:
        return status !== 'OPEN';
      case 2:
        return Boolean(detail?.movement);
      case 3:
        return boardsCountReady > 0;
      case 4:
        return (
          (detail?.seating?.length ?? 0) > 0 || status === 'RUNNING' || status === 'FINISHED'
        );
      case 5:
        return status === 'FINISHED';
      case 6:
        return status === 'FINISHED';
      case 7:
        return status === 'FINISHED';
    }
  };

  const pbnDealCount = countPbnDeals(pbnText);
  const effectiveSessionPbn =
    detail?.storedBoards?.pbnText?.trim() ||
    detail?.sessionPbn?.trim() ||
    (boardsMode === 'pbn' ? pbnText.trim() : '');
  const previewBoards = useMemo(() => {
    if (effectiveSessionPbn) {
      const parsed = parseOnlinePbnBoards(effectiveSessionPbn);
      if (parsed.length > 0) return parsed;
    }
    return (detail?.boards ?? [])
      .filter((b) => typeof b.deal === 'string' && b.deal.trim().length > 0)
      .map((b) => ({
        boardNo: b.boardNo,
        dealer: b.dealer ?? 'N',
        vulnerable: b.vulnerable ?? 'None',
        deal: b.deal as string,
      }));
  }, [effectiveSessionPbn, detail?.boards]);

  const mergedDdResults = useMemo<OnlineBoardDdMap>(() => {
    const fromStored = normalizeOnlineBoardDdMap(detail?.storedBoards?.ddResults);
    const fromPbn = effectiveSessionPbn ? extractDdResultsFromPbn(effectiveSessionPbn) : {};
    return mergeOnlineBoardDdMaps(fromStored, fromPbn, localDdResults);
  }, [detail?.storedBoards?.ddResults, effectiveSessionPbn, localDdResults]);

  const exportableSessionPbn = useMemo(
    () =>
      effectiveSessionPbn
        ? enrichOnlinePbnWithDdResults(effectiveSessionPbn, mergedDdResults)
        : previewBoards.length > 0
          ? formatOnlineBoardsToPbn(previewBoards, mergedDdResults)
          : '',
    [effectiveSessionPbn, previewBoards, mergedDdResults]
  );

  const exportableFinalPbn = useMemo(
    () =>
      detail?.sessionPbn
        ? enrichOnlinePbnWithDdResults(detail.sessionPbn, mergedDdResults)
        : '',
    [detail?.sessionPbn, mergedDdResults]
  );

  const missingDdBoards = useMemo(
    () =>
      previewBoards.filter(
        (board) => !isCompleteOnlineBoardDdEntry(mergedDdResults[String(board.boardNo)])
      ),
    [previewBoards, mergedDdResults]
  );

  const computeMissingDdForLoadedBoards = useCallback(async (): Promise<void> => {
    if (previewBoards.length === 0 || missingDdBoards.length === 0) return;
    setIsComputingDd(true);
    try {
      const ddRes = await ensureOnlineBoardsDdResultsAsync(previewBoards, {
        pbnText: effectiveSessionPbn || undefined,
        existingDdResults: mergedDdResults,
      });
      if (Object.keys(ddRes.ddResults).length > 0) {
        setLocalDdResults((prev) => mergeOnlineBoardDdMaps(prev, ddRes.ddResults));
      }
    } finally {
      setIsComputingDd(false);
    }
  }, [previewBoards, missingDdBoards.length, effectiveSessionPbn, mergedDdResults]);

  useEffect(() => {
    if (activeStep !== 3 || previewBoards.length === 0 || missingDdBoards.length === 0) {
      return;
    }
    let cancelled = false;
    setIsComputingDd(true);
    void ensureOnlineBoardsDdResultsAsync(previewBoards, {
      pbnText: effectiveSessionPbn || undefined,
      existingDdResults: mergedDdResults,
    })
      .then((res) => {
        if (!cancelled && Object.keys(res.ddResults).length > 0) {
          setLocalDdResults((prev) => mergeOnlineBoardDdMaps(prev, res.ddResults));
        }
      })
      .finally(() => {
        if (!cancelled) setIsComputingDd(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeStep, previewBoards, missingDdBoards.length, effectiveSessionPbn]);

  const preflightIssues = useMemo(
    () =>
      computeOnlinePreflightIssues({
        boardsCount: boardsCountReady,
        movementRounds:
          detail?.movement?.rounds ?? (Number(movementRounds) || detail?.rounds || Number(rounds) || 0),
        movementBoardsPerRound:
          detail?.movement?.boardsPerRound ??
          (Number(movementBoardsPerRound) || detail?.boardsPerRound || Number(boardsPerRound) || 0),
        pairCount: detail?.movement?.pairCount ?? (Number(movementPairCount) || approvedRegistrations.length),
        hasBye:
          detail?.movement?.hasBye ??
          ((detail?.movement?.pairCount ?? approvedRegistrations.length) % 2 === 1),
        seating: effectiveSeating,
        registrations: detail?.registrations ?? [],
      }),
    [
      boardsCountReady,
      detail?.movement,
      detail?.rounds,
      detail?.boardsPerRound,
      detail?.registrations,
      movementRounds,
      movementBoardsPerRound,
      movementPairCount,
      rounds,
      boardsPerRound,
      approvedRegistrations.length,
      effectiveSeating,
    ]
  );

  const renderPreflightWarning = (): ReactElement | null => {
    if (!preflightIssues.hasAnyIssue) return null;
    const roundsForLabel =
      detail?.movement?.rounds ?? (Number(movementRounds) || detail?.rounds || Number(rounds) || 0);
    const bprForLabel =
      detail?.movement?.boardsPerRound ??
      (Number(movementBoardsPerRound) || detail?.boardsPerRound || Number(boardsPerRound) || 0);
    return (
      <div
        data-testid="td-online-preflight-warning"
        role="alert"
        className="rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50/90 dark:bg-amber-950/40 px-3 py-2 text-xs text-amber-950 dark:text-amber-100 space-y-1 tabular-nums"
      >
        <div className="font-bold">{t('onlineTournaments.preflightTitel')}</div>
        <ul className="list-disc list-inside space-y-0.5 text-[11px]">
          {preflightIssues.boardCountMismatch && (
            <li>
              {t('onlineTournaments.preflightBordenMismatch')
                .replace('{actual}', String(preflightIssues.boardCountMismatch.actual))
                .replace('{expected}', String(preflightIssues.boardCountMismatch.expected))
                .replace('{rounds}', String(roundsForLabel))
                .replace('{boardsPerRound}', String(bprForLabel))}
            </li>
          )}
          {preflightIssues.missingPairNumbers.length > 0 && (
            <li>
              {t('onlineTournaments.preflightOntbrekendeParen').replace(
                '{pairs}',
                preflightIssues.missingPairNumbers.map((n) => `#${n}`).join(', ')
              )}
            </li>
          )}
          {preflightIssues.placeholderPairNumbers.length > 0 && (
            <li>
              {t('onlineTournaments.preflightPlaceholderNamen').replace(
                '{pairs}',
                preflightIssues.placeholderPairNumbers.map((n) => `#${n}`).join(', ')
              )}
            </li>
          )}
        </ul>
      </div>
    );
  };

  const canAddPairByTd = status === 'OPEN' || status === 'CLOSED';
  const filteredAddressBookPairs = filterTdAddressBookPairs(addressBook.pairs, byTdPairSearch);

  const renderByTdFormAndCard = (): ReactElement | null => {
    if (!canAddPairByTd && !byTdResult) return null;
    const oneTimeLink =
      byTdResult?.participantLink || buildOnlineTournamentShareUrl(tournamentId, playerBaseUrl);
    return (
      <div className="space-y-2.5 text-xs">
        {byTdResult && (
          <div
            data-testid="td-by-td-created-card"
            className="rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 p-3 space-y-2"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-bold text-amber-950 dark:text-amber-100">
                {t('onlineTournaments.tdByTdAangemeldMelding')} —{' '}
                {byTdResult.registration.partnerName
                  ? `${byTdResult.registration.playerName} & ${byTdResult.registration.partnerName}`
                  : byTdResult.registration.playerName}
              </div>
              <button
                type="button"
                onClick={() => setByTdResult(null)}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-amber-400 dark:border-amber-600 text-[11px] font-semibold cursor-pointer"
              >
                <X className="w-3 h-3" aria-hidden="true" />
                <span>{t('onlineTournaments.tdSluitenKnop')}</span>
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              <div className="space-y-1">
                <div className="text-[11px] font-semibold text-amber-900 dark:text-amber-200">
                  {t('onlineTournaments.tdDeelnemerslinkLabel')}
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    readOnly
                    value={oneTimeLink}
                    className="flex-1 min-w-0 px-2 py-1 rounded border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-950 font-mono text-[11px]"
                  />
                  <button
                    type="button"
                    data-testid="td-by-td-copy-link-btn"
                    onClick={() => void handleCopyText(oneTimeLink, 'by-td-link')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-amber-700 hover:bg-amber-800 text-white font-semibold cursor-pointer shrink-0"
                  >
                    {copiedKey === 'by-td-link' ? (
                      <Check className="w-3 h-3" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    <span>
                      {copiedKey === 'by-td-link'
                        ? t('onlineTournaments.gekopieerdLabel')
                        : t('onlineTournaments.kopieerKnop')}
                    </span>
                  </button>
                </div>
              </div>
              {byTdResult.recoveryCode && (
                <div className="space-y-1">
                  <div className="text-[11px] font-semibold text-amber-900 dark:text-amber-200">
                    {t('onlineTournaments.herstelcodeLabel')}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="flex-1 px-2 py-1 rounded border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-950 font-mono font-bold tracking-wider">
                      {byTdResult.recoveryCode}
                    </span>
                    <button
                      type="button"
                      data-testid="td-by-td-copy-recovery-btn"
                      onClick={() => void handleCopyText(byTdResult.recoveryCode, 'by-td-rec')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-amber-700 hover:bg-amber-800 text-white font-semibold cursor-pointer shrink-0"
                    >
                      {copiedKey === 'by-td-rec' ? (
                        <Check className="w-3 h-3" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                      <span>
                        {copiedKey === 'by-td-rec'
                          ? t('onlineTournaments.gekopieerdLabel')
                          : t('onlineTournaments.kopieerKnop')}
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {canAddPairByTd && byTdOpen && (
          <div
            data-testid="td-by-td-form"
            className="rounded-lg border border-emerald-300 dark:border-emerald-700 bg-emerald-50/50 dark:bg-emerald-950/25 p-3 space-y-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-bold text-emerald-950 dark:text-emerald-100">
                {t('onlineTournaments.tdPaarToevoegenTitel')}
              </div>
              <button
                type="button"
                onClick={() => setByTdOpen(false)}
                className="p-1 rounded hover:bg-emerald-100 dark:hover:bg-emerald-900/50 cursor-pointer"
                aria-label={t('onlineTournaments.tdSluitenKnop')}
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            {addressBook.pairs.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">
                    {t('onlineTournaments.tdKiesEerderPaarLabel')}
                  </span>
                  <input
                    type="text"
                    data-testid="td-by-td-pair-search"
                    value={byTdPairSearch}
                    onChange={(e) => setByTdPairSearch(e.target.value)}
                    placeholder={t('onlineTournaments.tdZoekEerderPaarPlaceholder')}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                    {t('onlineTournaments.tdAdresboekTitel')} ({filteredAddressBookPairs.length})
                  </span>
                  <select
                    data-testid="td-by-td-pair-select"
                    value=""
                    onChange={(e) => {
                      const idx = Number(e.target.value);
                      if (!Number.isInteger(idx) || idx < 0 || idx >= filteredAddressBookPairs.length) return;
                      const chosen = filteredAddressBookPairs[idx];
                      setByTdPlayer1(chosen.player1Name);
                      setByTdPlayer2(chosen.player2Name ?? '');
                      setByTdPlayer3(chosen.player3Name ?? '');
                      setByTdTrioChoice('12');
                      setByTdIsOneOff(false);
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  >
                    <option value="">{t('onlineTournaments.tdKiesEerderPaarLabel')}…</option>
                    {filteredAddressBookPairs.map((pair, idx) => (
                      <option
                        key={`${pair.player1Name}-${pair.player2Name ?? ''}-${pair.player3Name ?? ''}-${idx}`}
                        value={String(idx)}
                      >
                        {formatTdAddressBookPairLabel(pair)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}

            <datalist id="td-ab-players-list">
              {addressBook.players.map((pl) => (
                <option key={pl.name} value={pl.name} />
              ))}
            </datalist>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <label className="space-y-1">
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  {t('onlineTournaments.veldSpeler')} *
                </span>
                <input
                  type="text"
                  list="td-ab-players-list"
                  data-testid="td-by-td-player1-input"
                  value={byTdPlayer1}
                  onChange={(e) => setByTdPlayer1(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  {t('onlineTournaments.veldPartner')}
                </span>
                <input
                  type="text"
                  list="td-ab-players-list"
                  data-testid="td-by-td-player2-input"
                  value={byTdPlayer2}
                  onChange={(e) => setByTdPlayer2(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  {t('onlineTournaments.veldDerdeSpeler')}
                </span>
                <input
                  type="text"
                  list="td-ab-players-list"
                  data-testid="td-by-td-player3-input"
                  value={byTdPlayer3}
                  onChange={(e) => setByTdPlayer3(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </label>
            </div>

            {byTdPlayer1.trim() && byTdPlayer2.trim() && byTdPlayer3.trim() && (
              <div
                data-testid="td-by-td-trio-picker"
                className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-white/80 dark:bg-slate-900/70 p-2.5 space-y-2"
              >
                <div className="font-semibold text-slate-700 dark:text-slate-200">
                  {t('onlineTournaments.tdDriemanschapKiesPaarLabel')}
                </div>
                <div className="flex flex-wrap gap-2">
                  {(['12', '13', '23'] as const).map((choice) => {
                    const resolved = resolveTrioPair(
                      byTdPlayer1,
                      byTdPlayer2,
                      byTdPlayer3,
                      choice
                    );
                    const isActive = byTdTrioChoice === choice;
                    return (
                      <button
                        key={choice}
                        type="button"
                        data-testid={`td-by-td-trio-btn-${choice}`}
                        aria-pressed={isActive}
                        onClick={() => setByTdTrioChoice(choice)}
                        className={`px-2.5 py-1 rounded-lg border font-semibold cursor-pointer transition-colors ${
                          isActive
                            ? 'bg-emerald-700 text-white border-emerald-700 ring-2 ring-emerald-500/30'
                            : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-600 text-slate-800 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                        }`}
                      >
                        {resolved.player1Name} &amp; {resolved.player2Name}
                      </button>
                    );
                  })}
                </div>
                <div className="text-[11px] text-slate-600 dark:text-slate-400">
                  {t('onlineTournaments.tdDriemanschapReserveLabel').replace(
                    '{name}',
                    resolveTrioPair(byTdPlayer1, byTdPlayer2, byTdPlayer3, byTdTrioChoice)
                      .reserveName
                  )}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-200 cursor-pointer select-none">
                <input
                  type="checkbox"
                  data-testid="td-by-td-oneoff-checkbox"
                  checked={byTdIsOneOff}
                  onChange={(e) => setByTdIsOneOff(e.target.checked)}
                  className="rounded border-slate-300 dark:border-slate-600 text-emerald-700 focus:ring-emerald-600"
                />
                <span>{t('onlineTournaments.tdEenmaligInvallerLabel')}</span>
              </label>
              <button
                type="button"
                data-testid="td-by-td-submit-btn"
                disabled={isBusy || !hasTournamentId || !byTdPlayer1.trim()}
                onClick={() => void handleRegisterByTd()}
                className="px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold cursor-pointer disabled:opacity-50"
              >
                {t('onlineTournaments.tdPaarInschrijvenKnop')}
              </button>
            </div>
            {!hasTournamentId && (
              <div
                data-testid="td-missing-tournament-id-warning"
                className="px-3 py-2 rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 text-xs font-medium text-red-900 dark:text-red-200"
              >
                {t('onlineTournaments.foutToernooiIdOntbreekt')}
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <section
      data-testid="td-online-tournament-panel"
      className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 space-y-4 shadow-xs"
    >
      {/* Compacte paneelbalk */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Shield className="w-4 h-4 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {t('onlineTournaments.tdPaneelTitel')}
          </h3>
          {detail && (() => {
            const robotApprovedCount = approvedRegistrations.filter((r) => r.isRobot).length;
            const humanApprovedCount = approvedRegistrations.length - robotApprovedCount;
            return (
              <>
                <span
                  data-testid="td-approved-count-badge"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-[11px] font-semibold text-emerald-900 dark:text-emerald-200 tabular-nums"
                >
                  <Users className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>
                    {detail.maxPairs && detail.maxPairs > 0
                      ? t('onlineTournaments.parenTellerMetMax')
                          .replace('{count}', String(humanApprovedCount))
                          .replace('{max}', String(detail.maxPairs))
                      : t('onlineTournaments.parenTeller').replace(
                          '{count}',
                          String(humanApprovedCount)
                        )}
                  </span>
                </span>
                {robotApprovedCount > 0 && (
                  <span
                    data-testid="td-robot-count-badge"
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-100 dark:bg-sky-950/60 border border-sky-300 dark:border-sky-700 text-[11px] font-bold text-sky-900 dark:text-sky-200 tabular-nums"
                  >
                    {t('onlineTournaments.robotAantalBadge').replace(
                      '{count}',
                      String(robotApprovedCount)
                    )}
                  </span>
                )}
              </>
            );
          })()}
          {pendingCount > 0 && (
            <span className="px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700 text-[11px] font-bold text-amber-900 dark:text-amber-200 tabular-nums">
              {t('onlineTournaments.tdWachtendBadge').replace('{count}', String(pendingCount))}
            </span>
          )}
          {(detail?.flags ?? []).filter((f) => f.status !== 'RESOLVED').length > 0 && (
            <button
              type="button"
              data-testid="td-open-calls-badge"
              onClick={() => setActiveStep(5)}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500 hover:bg-amber-600 text-[11px] font-bold text-slate-950 tabular-nums cursor-pointer"
            >
              <Flag className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>
                {t('onlineTournaments.openOproepenTitel')} (
                {(detail?.flags ?? []).filter((f) => f.status !== 'RESOLVED').length})
              </span>
            </button>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            data-testid="td-handbook-open-btn"
            onClick={() => setHandbookOpen(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 text-xs font-semibold cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t('onlineTournaments.tdHandleidingKnop')}</span>
          </button>
          <button
            type="button"
            data-testid="td-online-refresh-btn"
          onClick={() => void loadDetail()}
          disabled={isLoading || isBusy}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-semibold cursor-pointer disabled:opacity-50"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>{t('onlineTournaments.verversenKnop')}</span>
        </button>
        </div>
      </div>

      {/* Zichtbare oproepbanner op andere stappen dan Stap 5 */}
      {activeStep !== 5 &&
        (detail?.flags ?? []).filter((f) => f.status !== 'RESOLVED').length > 0 && (
          <div
            data-testid="td-open-calls-banner"
            role="status"
            className="rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50/90 dark:bg-amber-950/50 px-3 py-2 text-xs space-y-1.5"
          >
            {(detail?.flags ?? [])
              .filter((f) => f.status !== 'RESOLVED')
              .map((flag) => {
                const shortTable = flag.tableId
                  ? formatDisplayTableId(flag.tableId, trimmedTournamentId)
                  : null;
                const goToUrl = flag.tableId
                  ? buildTdGoToTableUrl({
                      ...(playerBaseUrl ? { baseUrl: playerBaseUrl } : {}),
                      serverUrl: workerUrl,
                      tournamentId: trimmedTournamentId,
                      tableId: flag.tableId,
                    })
                  : '';
                return (
                  <div
                    key={flag.flagId}
                    className="flex flex-wrap items-center justify-between gap-2"
                  >
                    <span className="inline-flex flex-wrap items-center gap-2 min-w-0 text-amber-950 dark:text-amber-100">
                      <Flag className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
                      {shortTable && (
                        <span className="font-mono font-bold tabular-nums">{shortTable}</span>
                      )}
                      {typeof flag.boardNo === 'number' && flag.boardNo > 0 && (
                        <span className="font-mono text-[11px] opacity-80 tabular-nums">
                          #{flag.boardNo}
                        </span>
                      )}
                      <span className="truncate">{flag.reason}</span>
                    </span>
                    {flag.tableId && (
                      <button
                        type="button"
                        onClick={() => {
                          if (onGoToTable) {
                            onGoToTable({
                              tournamentId: trimmedTournamentId,
                              tableId: flag.tableId!,
                              ...(flag.boardNo !== undefined ? { boardNo: flag.boardNo } : {}),
                              flagId: flag.flagId,
                              flag,
                              url: goToUrl,
                            });
                          } else if (typeof window !== 'undefined' && goToUrl) {
                            window.location.assign(goToUrl);
                          }
                        }}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500 hover:bg-amber-600 text-slate-950 font-semibold cursor-pointer whitespace-nowrap"
                      >
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                        <span>{t('onlineTournaments.gaNaarTafelKnop')}</span>
                      </button>
                    )}
                  </div>
                );
              })}
          </div>
        )}

      {/* Horizontale 7-stappen stepper */}
      {(() => {
        const prereqState: TdStepPrerequisiteState = {
          status,
          hasMovement: Boolean(detail?.movement),
          hasBoards: boardsCountReady > 0,
          hasSeating: (detail?.seating?.length ?? 0) > 0,
        };
        const activePrereq = getTdStepPrerequisite(activeStep, prereqState);
        const prereqMessage =
          activePrereq === 2
            ? t('onlineTournaments.tdStapVereistSchemaMelding')
            : activePrereq === 3
              ? t('onlineTournaments.tdStapVereistSpellenMelding')
              : activePrereq === 4
                ? t('onlineTournaments.tdStapVereistIndelingMelding')
                : null;
        return (
          <>
            <nav
              data-testid="td-7step-stepper"
              aria-label={t('onlineTournaments.tdPaneelTitel')}
              className="overflow-x-auto pb-1"
            >
              <ol className="flex items-stretch gap-1.5 min-w-max">
                {STEP_NUMBERS.map((stepNum) => {
                  const active = activeStep === stepNum;
                  const done = isStepCompleted(stepNum);
                  const missingPrereq = getTdStepPrerequisite(stepNum, prereqState);
                  return (
                    <li key={stepNum} className="flex items-center gap-1.5">
                      <button
                        type="button"
                        data-testid={`td-step-btn-${stepNum}`}
                        aria-current={active ? 'step' : undefined}
                        onClick={() => {
                          setActiveStep(stepNum);
                          setErrorMsg(null);
                          setNoticeMsg(null);
                        }}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors tabular-nums ${
                          active
                            ? 'bg-emerald-700 text-white border-emerald-700 ring-2 ring-emerald-500/25'
                            : done
                              ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 border-emerald-300 dark:border-emerald-700 hover:bg-emerald-100 dark:hover:bg-emerald-900/50'
                              : missingPrereq !== null
                                ? 'bg-slate-50/60 dark:bg-slate-900/60 text-slate-400 dark:text-slate-500 border-dashed border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                                : 'bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        <span
                          className={`inline-flex items-center justify-center w-5 h-5 rounded-full text-[11px] font-bold shrink-0 ${
                            active
                              ? 'bg-white/20 text-white'
                              : done
                                ? 'bg-emerald-700 text-white'
                                : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          {done && !active ? <Check className="w-3 h-3" aria-hidden="true" /> : stepNum}
                        </span>
                        <span>{stepLabelFor(stepNum)}</span>
                      </button>
                      {stepNum < 7 && (
                        <ArrowRight
                          className="w-3 h-3 text-slate-300 dark:text-slate-600 shrink-0"
                          aria-hidden="true"
                        />
                      )}
                    </li>
                  );
                })}
              </ol>
            </nav>

            {activePrereq !== null && prereqMessage && (
              <div
                data-testid="td-step-prereq-banner"
                role="status"
                className="rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50/90 dark:bg-amber-950/40 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950 dark:text-amber-100"
              >
                <span>{prereqMessage}</span>
                <button
                  type="button"
                  data-testid={`td-step-prereq-goto-${activePrereq}`}
                  onClick={() => {
                    setActiveStep(activePrereq);
                    setErrorMsg(null);
                    setNoticeMsg(null);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-500 hover:bg-amber-600 text-slate-950 font-semibold cursor-pointer whitespace-nowrap"
                >
                  <span>
                    {t('onlineTournaments.tdStapGaNaarStapKnop').replace(
                      '{step}',
                      String(activePrereq)
                    )}
                  </span>
                  <ArrowRight className="w-3 h-3" aria-hidden="true" />
                </button>
              </div>
            )}
          </>
        );
      })()}

      {/* Meldingen met gereserveerde min-hoogte */}
      {(errorMsg || noticeMsg) && (
        <div className="space-y-1.5">
          {errorMsg && (
            <div className="px-3 py-2 rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 text-xs text-red-900 dark:text-red-200">
              {errorMsg}
            </div>
          )}
          {noticeMsg && (
            <div className="px-3 py-2 rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-xs text-emerald-900 dark:text-emerald-200">
              {noticeMsg}
            </div>
          )}
        </div>
      )}

      {/* STAP 1: Plannen & Inschrijven */}
      {activeStep === 1 && (
        <div
          data-testid="td-step-panel-1"
          className="space-y-4 border-t border-slate-200 dark:border-slate-800 pt-3"
        >
          {/* Algemene inschrijflink (1x bovenaan) & inschrijving sluiten */}
          <div
            data-testid="td-general-share-link"
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/40 p-3 space-y-2 text-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-slate-700 dark:text-slate-200">
                {t('onlineTournaments.tdAlgemeneInschrijflinkLabel')}
              </span>
              <button
                type="button"
                data-testid="td-close-registration-btn"
                disabled={isBusy || status === 'CLOSED'}
                onClick={() => void handleImmediateStatusChange('CLOSED')}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                <span>{t('onlineTournaments.sluitInschrijvingKnop')}</span>
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                readOnly
                value={shareUrl}
                aria-label={t('onlineTournaments.tdAlgemeneInschrijflinkLabel')}
                className="flex-1 min-w-[220px] px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-[11px] text-slate-800 dark:text-slate-200"
              />
              <button
                type="button"
                data-testid="td-online-copy-tournament-link-btn"
                onClick={() => void handleCopyText(shareUrl, 'tourney-link')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold cursor-pointer shrink-0"
              >
                {copiedKey === 'tourney-link' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                ) : (
                  <Link2 className="w-3.5 h-3.5" />
                )}
                <span>
                  {copiedKey === 'tourney-link'
                    ? t('onlineTournaments.gekopieerdLabel')
                    : t('onlineTournaments.kopieerUitnodigingslinkKnop')}
                </span>
              </button>
              <a
                data-testid="td-online-whatsapp-tournament-link"
                href={tournamentWaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-900 dark:text-emerald-200 text-xs font-semibold shrink-0"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>{t('onlineTournaments.deelViaWhatsAppKnop')}</span>
              </a>
            </div>
          </div>

          {/* Directe statusknoppen (PATCH /tournaments/:id met X-TD-Token) */}
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                {t('onlineTournaments.tdStatusLabel')}
              </span>
              <span className="text-[11px] text-slate-600 dark:text-slate-400">
                {statusHelpFor(status)}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {STATUS_OPTIONS.map((opt) => {
                const active = status === opt;
                const activeClass =
                  opt === 'OPEN'
                    ? 'bg-emerald-700 text-white border-emerald-700'
                    : opt === 'CLOSED'
                      ? 'bg-amber-700 text-white border-amber-700'
                      : opt === 'RUNNING'
                        ? 'bg-sky-700 text-white border-sky-700'
                        : 'bg-slate-700 text-white border-slate-700';
                return (
                  <button
                    key={opt}
                    type="button"
                    data-testid={`td-online-status-btn-${opt}`}
                    aria-pressed={active}
                    disabled={isBusy}
                    onClick={() => void handleImmediateStatusChange(opt)}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer transition-colors disabled:opacity-60 ${
                      active
                        ? `${activeClass} ring-2 ring-offset-1 ring-slate-400/40 dark:ring-offset-slate-900`
                        : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {statusLabelFor(opt)}
                  </button>
                );
              })}
            </div>
          </div>

          {createdRecoveryCode && (
            <div
              data-testid="td-panel-recovery-card"
              className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700"
            >
              <div className="text-xs text-amber-950 dark:text-amber-100 space-y-0.5">
                <div className="font-bold">{t('onlineTournaments.tdHerstelTitel')}</div>
                <div className="font-mono text-sm tracking-widest font-extrabold">
                  {createdRecoveryCode}
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleCopyText(createdRecoveryCode, 'td-recovery')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-700 hover:bg-amber-800 text-white text-xs font-semibold cursor-pointer"
              >
                {copiedKey === 'td-recovery' ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>
                  {copiedKey === 'td-recovery'
                    ? t('onlineTournaments.gekopieerdLabel')
                    : t('onlineTournaments.kopieerKnop')}
                </span>
              </button>
            </div>
          )}

          {/* Instellingen */}
          <div className="space-y-3 border-t border-slate-200 dark:border-slate-800 pt-3">
            <h4 className="text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
              {t('onlineTournaments.tdInstellingenTitel')}
            </h4>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <label className="space-y-1 sm:col-span-2">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">
                    {t('onlineTournaments.veldTitel')}
                  </span>
                  <input
                    type="text"
                    data-testid="td-online-title-input"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">
                    {t('onlineTournaments.veldToelating')}
                  </span>
                  <select
                    data-testid="td-online-admission-select"
                    value={admissionMode}
                    onChange={(e) =>
                      setAdmissionMode(e.target.value === 'approval' ? 'approval' : 'open')
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  >
                    <option value="open">{t('onlineTournaments.toelatingOpen')}</option>
                    <option value="approval">{t('onlineTournaments.toelatingGoedkeuring')}</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">
                    {t('onlineTournaments.veldJoinCode')}
                  </span>
                  <input
                    type="text"
                    data-testid="td-online-join-code-input"
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value)}
                    placeholder={t('onlineTournaments.tdJoinCodeNieuwPlaceholder')}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                  />
                </label>
              </div>
              <div className="space-y-2">
                <EuropeanDateTimePicker
                  dateValue={dateStr}
                  timeValue={timeStr}
                  onDateChange={setDateStr}
                  onTimeChange={setTimeStr}
                  dateTestId="td-online-date-input"
                  timeTestId="td-online-time-input"
                  calendarButtonTestId="td-online-date-calendar-btn"
                  compact
                />
              </div>
            </div>
            <div className="flex flex-wrap items-end justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-end gap-2">
                <label className="space-y-1">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">
                    {t('onlineTournaments.veldVorm')}
                  </span>
                  <select
                    value={format}
                    onChange={(e) => setFormat(e.target.value === 'IMP' ? 'IMP' : 'MP')}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  >
                    <option value="MP">MP</option>
                    <option value="IMP">IMP</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">
                    {t('onlineTournaments.veldRonden')}
                  </span>
                  <input
                    type="number"
                    min={1}
                    value={rounds}
                    onChange={(e) => setRounds(e.target.value)}
                    className="w-20 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 tabular-nums"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">
                    {t('onlineTournaments.veldSpellenPerRonde')}
                  </span>
                  <input
                    type="number"
                    min={1}
                    value={boardsPerRound}
                    onChange={(e) => setBoardsPerRound(e.target.value)}
                    className="w-20 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 tabular-nums"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">
                    {t('onlineTournaments.veldMaxParen')}
                  </span>
                  <input
                    type="number"
                    min={2}
                    value={maxPairs}
                    onChange={(e) => setMaxPairs(e.target.value)}
                    className="w-24 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 tabular-nums"
                  />
                </label>
              </div>
              <button
                type="button"
                data-testid="td-online-save-settings-btn"
                disabled={isBusy}
                onClick={() => void handleSaveSettings()}
                className="px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold cursor-pointer disabled:opacity-50"
              >
                {t('onlineTournaments.opslaanKnop')}
              </button>
            </div>
          </div>

          {/* Deelnemers / inschrijvingen */}
          <div className="space-y-2 border-t border-slate-200 dark:border-slate-800 pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300 tabular-nums">
                {t('onlineTournaments.tdDeelnemersTitel')} ({registrations.length})
              </h4>
              {canAddPairByTd && (
                <button
                  type="button"
                  data-testid="td-by-td-toggle-btn"
                  onClick={() => setByTdOpen((prev) => !prev)}
                  className="px-2.5 py-1 rounded-lg border border-emerald-700 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-xs font-semibold cursor-pointer"
                >
                  {t('onlineTournaments.tdPaarToevoegenTitel')}
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-3 items-start">
              <div className="space-y-2">{renderByTdFormAndCard()}</div>
              <GroupBulkRegistrationSection
                tournamentId={trimmedTournamentId}
                tdToken={effectiveTdToken}
                clientOpts={opts}
                addressBook={addressBook}
                registrations={registrations}
                disabled={isBusy || !canAddPairByTd || !hasTournamentId}
                onAddressBookChange={setAddressBook}
                onPairTokenSaved={(pairId, token) =>
                  setPairTokenMap((prev) => ({ ...prev, [pairId]: token }))
                }
                onCompleted={loadDetail}
                translateError={translateErr}
              />
            </div>
            {registrations.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t('onlineTournaments.tdGeenDeelnemers')}
              </p>
            ) : (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <p
                    data-testid="td-online-pair-links-warning"
                    className="text-[11px] font-medium text-amber-900 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 rounded-lg px-2.5 py-1.5"
                  >
                    {t('onlineTournaments.deelLinkAlleenMetPaarWaarschuwing')}
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      data-testid="td-online-toggle-players-book-btn"
                      onClick={() => setPlayersBookOpen((prev) => !prev)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold cursor-pointer shrink-0"
                    >
                      <Users className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t('onlineTournaments.tdAdresboekSpelersEmailKnop')}</span>
                    </button>
                    <button
                      type="button"
                      data-testid="td-online-copy-all-pair-links-btn"
                      onClick={() => {
                        const overviewText = buildPairLinksOverviewText({
                          title: title || detail?.title || tournamentId,
                          pairs: registrations.map((r, idx) => {
                            const tok = pairTokenMap[r.pairId];
                            const link = tok
                              ? buildOnlinePairShareUrl(tournamentId, tok, playerBaseUrl)
                              : shareUrl;
                            const names = r.partnerName
                              ? `${r.playerName} & ${r.partnerName}`
                              : r.playerName;
                            return {
                              pairNumber: r.pairNumber ?? idx + 1,
                              names,
                              link,
                            };
                          }),
                        });
                        void handleCopyText(overviewText, 'all-pair-links');
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold cursor-pointer shrink-0"
                    >
                      {copiedKey === 'all-pair-links' ? (
                        <Check className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {copiedKey === 'all-pair-links'
                          ? t('onlineTournaments.gekopieerdLabel')
                          : t('onlineTournaments.kopieerOverzichtLinksKnop')}
                      </span>
                    </button>
                  </div>
                </div>
                {playersBookOpen && (
                  <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/40 p-3">
                    <TdAddressBookPlayersSection
                      addressBook={addressBook}
                      onAddressBookChange={setAddressBook}
                    />
                  </div>
                )}
                <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
                {registrations.map((reg) => {
                  const isEditing = editingPairId === reg.pairId;
                  const pairLabel = reg.partnerName
                    ? `${reg.playerName} & ${reg.partnerName}`
                    : reg.playerName;
                  const pairToken = pairTokenMap[reg.pairId];
                  const pairUrl = pairToken
                    ? buildOnlinePairShareUrl(tournamentId, pairToken, playerBaseUrl)
                    : null;
                  const effectivePairLink = pairUrl ?? shareUrl;
                  const matchedAbPair = addressBook.pairs.find(
                    (p) =>
                      p.player1Name.trim().toLowerCase() === reg.playerName.trim().toLowerCase() &&
                      (p.player2Name ?? '').trim().toLowerCase() ===
                        (reg.partnerName ?? '').trim().toLowerCase()
                  );
                  const pairEmails = resolvePairEmailsFromAddressBook(
                    addressBook,
                    reg.playerName,
                    reg.partnerName,
                    matchedAbPair ? [matchedAbPair.player1Id, matchedAbPair.player2Id] : undefined
                  );
                  const pairMailtoUrl = buildSafeMailtoUrl({
                    to: pairEmails,
                    subject: t('onlineTournaments.paarLinkMailOnderwerp').replace(
                      '{title}',
                      title || detail?.title || tournamentId
                    ),
                    body: t('onlineTournaments.paarLinkMailBody')
                      .replace('{pair}', pairLabel)
                      .replace('{title}', title || detail?.title || tournamentId)
                      .replace('{link}', effectivePairLink),
                  });
                  const pairWaUrl = buildWhatsAppShareUrl(
                    `${title || detail?.title || tournamentId} (${pairLabel}) — ${effectivePairLink}`
                  );
                  const pairCopyKey = `pair-link-${reg.pairId}`;
                  return (
                    <div
                      key={reg.pairId}
                      data-testid={`td-online-reg-${reg.pairId}`}
                      className="p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0 flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {reg.playerName}
                        </span>
                        <span className="text-slate-400">&amp;</span>
                        {isEditing ? (
                          <span className="inline-flex items-center gap-1">
                            <input
                              type="text"
                              data-testid={`td-online-partner-input-${reg.pairId}`}
                              value={editingPartnerName}
                              onChange={(e) => setEditingPartnerName(e.target.value)}
                              className="px-2 py-0.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                            />
                            <button
                              type="button"
                              data-testid={`td-online-partner-save-${reg.pairId}`}
                              onClick={() => void handleSavePartnerEdit(reg)}
                              className="px-2 py-0.5 rounded bg-emerald-700 text-white font-semibold cursor-pointer"
                            >
                              {t('onlineTournaments.opslaanKnop')}
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingPairId(null)}
                              className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </span>
                        ) : (
                          <button
                            type="button"
                            title={t('onlineTournaments.tdPartnerBewerken')}
                            data-testid={`td-online-partner-edit-${reg.pairId}`}
                            onClick={() => {
                              setEditingPairId(reg.pairId);
                              setEditingPartnerName(reg.partnerName ?? '');
                            }}
                            className="text-slate-700 dark:text-slate-300 hover:underline cursor-pointer"
                          >
                            {reg.partnerName || t('onlineTournaments.geenPartner')}
                          </button>
                        )}
                        <span
                          className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${
                            reg.status === 'APPROVED'
                              ? 'bg-emerald-100 text-emerald-900 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-700'
                              : reg.status === 'PENDING'
                                ? 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-700'
                                : 'bg-red-100 text-red-900 border-red-300 dark:bg-red-950/60 dark:text-red-200 dark:border-red-700'
                          }`}
                        >
                          {reg.status === 'APPROVED'
                            ? t('onlineTournaments.regStatusApproved')
                            : reg.status === 'PENDING'
                              ? t('onlineTournaments.regStatusPending')
                              : t('onlineTournaments.regStatusRejected')}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {!pairUrl && (
                          <span className="text-[10px] text-slate-500 dark:text-slate-400 italic">
                            {t('onlineTournaments.tdDeelnemerslinkNietOpgeslagen')}
                          </span>
                        )}
                        <button
                          type="button"
                          data-testid={`td-online-copy-link-${reg.pairId}`}
                          onClick={() => void handleCopyText(effectivePairLink, pairCopyKey)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold cursor-pointer"
                        >
                          {copiedKey === pairCopyKey ? (
                            <Check className="w-3 h-3 text-emerald-700 dark:text-emerald-400" />
                          ) : (
                            <Link2 className="w-3 h-3" />
                          )}
                          <span>
                            {copiedKey === pairCopyKey
                              ? t('onlineTournaments.gekopieerdLabel')
                              : t('onlineTournaments.kopieerLinkKnop')}
                          </span>
                        </button>
                        {pairMailtoUrl ? (
                          <a
                            data-testid={`td-online-mail-link-${reg.pairId}`}
                            href={pairMailtoUrl}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold"
                          >
                            <Mail className="w-3 h-3" aria-hidden="true" />
                            <span>{t('onlineTournaments.mailPaarKnop')}</span>
                          </a>
                        ) : (
                          <button
                            type="button"
                            data-testid={`td-online-mail-link-${reg.pairId}`}
                            disabled
                            title={t('onlineTournaments.mailPaarGeenEmailTooltip')}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 text-slate-400 dark:text-slate-500 font-semibold cursor-not-allowed"
                          >
                            <Mail className="w-3 h-3" aria-hidden="true" />
                            <span>{t('onlineTournaments.mailPaarKnop')}</span>
                          </button>
                        )}
                        {pairUrl && (
                          <a
                            data-testid={`td-online-open-table-${reg.pairId}`}
                            href={pairUrl}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-sky-300 dark:border-sky-700 bg-sky-50 dark:bg-sky-950/40 hover:bg-sky-100 dark:hover:bg-sky-900/60 text-sky-900 dark:text-sky-200 font-semibold"
                          >
                            <ExternalLink className="w-3 h-3" aria-hidden="true" />
                            <span>{t('onlineTournaments.tdOpenTafelKnop')}</span>
                          </a>
                        )}
                        <a
                          data-testid={`td-online-whatsapp-link-${reg.pairId}`}
                          href={pairWaUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={t('onlineTournaments.deelViaWhatsAppKnop')}
                          title={t('onlineTournaments.deelViaWhatsAppKnop')}
                          className="inline-flex items-center justify-center p-1.5 rounded border border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                        </a>
                        {reg.status === 'PENDING' && (
                          <>
                            <button
                              type="button"
                              data-testid={`td-online-approve-${reg.pairId}`}
                              disabled={isBusy}
                              onClick={() => void handleSetRegistrationStatus(reg, 'APPROVED')}
                              className="px-2.5 py-1 rounded bg-emerald-700 hover:bg-emerald-800 text-white font-semibold cursor-pointer disabled:opacity-50"
                            >
                              {t('onlineTournaments.tdGoedkeurenKnop')}
                            </button>
                            <button
                              type="button"
                              data-testid={`td-online-reject-${reg.pairId}`}
                              disabled={isBusy}
                              onClick={() => void handleSetRegistrationStatus(reg, 'REJECTED')}
                              className="px-2.5 py-1 rounded bg-amber-700 hover:bg-amber-800 text-white font-semibold cursor-pointer disabled:opacity-50"
                            >
                              {t('onlineTournaments.tdWeigerenKnop')}
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          data-testid={`td-online-delete-${reg.pairId}`}
                          aria-label={t('onlineTournaments.tdVerwijderenKnop')}
                          disabled={isBusy}
                          onClick={() => void handleDeleteRegistration(reg)}
                          className="p-1.5 rounded border border-red-300 dark:border-red-800 text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer disabled:opacity-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* STAP 2: Schema kiezen & inlezen (zonder QR-codes in Online modus) */}
      {activeStep === 2 && (
        <div
          data-testid="td-step-panel-2"
          className="space-y-4 border-t border-slate-200 dark:border-slate-800 pt-3 text-xs"
        >
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {MOVEMENT_TYPES.map((mt) => {
              const selected = movementType === mt;
              return (
                <button
                  key={mt}
                  type="button"
                  data-testid={`td-movement-type-${mt}`}
                  aria-pressed={selected}
                  onClick={() => setMovementType(mt)}
                  className={`px-3 py-2 rounded-lg border font-bold cursor-pointer transition-colors ${
                    selected
                      ? 'bg-emerald-700 text-white border-emerald-700 ring-2 ring-emerald-500/25'
                      : 'bg-slate-50 dark:bg-slate-800 border-slate-300 dark:border-slate-600 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  {mt === 'CUSTOM_JSON' ? t('onlineTournaments.customJsonLabel') : mt}
                </button>
              );
            })}
          </div>

          {movementType === 'CUSTOM_JSON' ? (
            <div className="space-y-2">
              <CustomMovementsManager
                savedMovements={savedCustomMovements}
                selectedId={selectedCustomMovementId}
                editorText={customJsonText}
                editorFileName={customJsonFileName}
                onSavedMovementsChange={setSavedCustomMovements}
                onSelectMovement={(rec) => setSelectedCustomMovementId(rec?.id ?? '')}
                onApplyCanonicalJson={(jsonText, name) => {
                  setCustomJsonText(jsonText);
                  setCustomJsonFileName(name);
                  setCustomMovementWarnings([]);
                }}
                onFeedback={(notice, err) => {
                  setNoticeMsg(notice);
                  setErrorMsg(err);
                }}
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <FileJson className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                  <span>{t('onlineTournaments.customMovementInvoerLabel')}</span>
                </label>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="td-movement-convert-nbb-btn"
                    onClick={() => {
                      const trimmed = customJsonText.trim();
                      if (!trimmed) {
                        setErrorMsg(t('onlineTournaments.customMovementFoutLeeg'));
                        return;
                      }
                      try {
                        const parsed = parseCustomMovementInput(
                          trimmed,
                          customJsonFileName ?? undefined,
                          taal
                        );
                        setCustomJsonText(JSON.stringify(parsed.schema, null, 2));
                        setCustomMovementWarnings(parsed.warnings);
                        setErrorMsg(null);
                        setNoticeMsg(
                          parsed.sourceFormat === 'nbb'
                            ? t('onlineTournaments.customMovementNbbGeconverteerdMelding')
                            : t('onlineTournaments.customMovementJsonGevalideerdMelding')
                        );
                      } catch (err) {
                        setCustomMovementWarnings([]);
                        setNoticeMsg(null);
                        setErrorMsg(
                          err instanceof Error && err.message
                            ? `${t('onlineTournaments.customMovementFoutOngeldig')} (${err.message})`
                            : t('onlineTournaments.customMovementFoutOngeldig')
                        );
                      }
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 font-semibold cursor-pointer"
                  >
                    <span>{t('onlineTournaments.customMovementConverteerKnop')}</span>
                  </button>
                  <input
                    ref={customJsonInputRef}
                    type="file"
                    data-testid="td-movement-file-input"
                    accept=".json,.txt,.nbb,application/json,text/plain"
                    onChange={handleCustomJsonUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => customJsonInputRef.current?.click()}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 font-semibold cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t('onlineTournaments.importeerBestandKnop')}</span>
                  </button>
                </div>
              </div>
              {customMovementWarnings.length > 0 && (
                <div
                  role="status"
                  data-testid="td-custom-movement-warnings"
                  className="px-2.5 py-1.5 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 text-[11px]"
                >
                  {customMovementWarnings
                    .map((code) => {
                      switch (code) {
                        case 'BOARDS_PER_ROUND_DEFAULTED':
                          return t('onlineTournaments.customMovementWaarschuwingSpellen');
                        case 'TABLE_COUNT_MISSING':
                          return t('onlineTournaments.customMovementWaarschuwingTafels');
                        case 'ASSIGNMENTS_EMPTY':
                          return t('onlineTournaments.customMovementWaarschuwingToewijzingen');
                      }
                    })
                    .join(' · ')}
                </div>
              )}
              <textarea
                rows={6}
                data-testid="td-movement-json-input"
                value={customJsonText}
                onChange={(e) => {
                  setCustomJsonText(e.target.value);
                  setCustomMovementWarnings([]);
                }}
                placeholder='{"type":"CUSTOM_JSON","name":"Eigen schema","totalPairs":5,"tableCount":3,"isOdd":true,"rounds":5,"boardsPerRound":4,"assignments":[]}  —  of NBB-tekst'
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-[11px]"
              />
            </div>
          ) : (
            <div className="flex flex-wrap items-end gap-3">
              <label className="space-y-1">
                <span className="font-semibold text-slate-600 dark:text-slate-300">
                  {t('onlineTournaments.schemaParenLabel')}
                </span>
                <input
                  type="number"
                  min={2}
                  data-testid="td-movement-pairs-input"
                  value={movementPairCount}
                  onChange={(e) => setMovementPairCount(e.target.value)}
                  className="w-24 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 tabular-nums"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-600 dark:text-slate-300">
                  {t('onlineTournaments.veldRonden')}
                </span>
                <input
                  type="number"
                  min={1}
                  data-testid="td-movement-rounds-input"
                  value={movementRounds}
                  onChange={(e) => setMovementRounds(e.target.value)}
                  className="w-24 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 tabular-nums"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-600 dark:text-slate-300">
                  {t('onlineTournaments.veldSpellenPerRonde')}
                </span>
                <input
                  type="number"
                  min={1}
                  data-testid="td-movement-boards-input"
                  value={movementBoardsPerRound}
                  onChange={(e) => setMovementBoardsPerRound(e.target.value)}
                  className="w-24 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 tabular-nums"
                />
              </label>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              data-testid="td-movement-save-btn"
              disabled={isBusy}
              onClick={() => void handleSaveMovement()}
              className="px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold cursor-pointer disabled:opacity-50"
            >
              {t('onlineTournaments.schemaOpslaanKnop')}
            </button>
          </div>

          {movementGroupPreview && (
            <div
              data-testid="td-movement-group-status"
              className={`min-h-[2.75rem] rounded-lg border px-3 py-2 text-xs flex items-center ${
                movementGroupPreview.groupedByBoardGroup
                  ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200'
                  : 'border-amber-300 dark:border-amber-800 bg-amber-50/80 dark:bg-amber-950/40 text-amber-950 dark:text-amber-100'
              }`}
            >
              {movementGroupPreview.groupedByBoardGroup
                ? t('tdDashboard.onlineSchemaGesorteerdMelding')
                : t('tdDashboard.onlineSchemaConflictMelding')}
            </div>
          )}

          <div
            data-testid="td-movement-summary"
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/40 p-3 grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums"
          >
            <div>
              <div className="text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400">
                {t('onlineTournaments.schemaTypeLabel')}
              </div>
              <div className="font-mono font-bold text-slate-900 dark:text-slate-100">
                {detail?.movement?.type ?? '—'}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400">
                {t('onlineTournaments.schemaParenLabel')}
              </div>
              <div className="font-mono font-bold text-slate-900 dark:text-slate-100">
                {detail?.movement?.pairCount ?? '—'}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400">
                {t('onlineTournaments.byeLabel')}
              </div>
              <div className="font-bold text-slate-900 dark:text-slate-100">
                {detail?.movement
                  ? detail.movement.hasBye
                    ? t('onlineTournaments.jaLabel')
                    : t('onlineTournaments.neeLabel')
                  : '—'}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400">
                {t('onlineTournaments.veldRonden')}
              </div>
              <div className="font-mono font-bold text-slate-900 dark:text-slate-100">
                {detail?.movement
                  ? `${detail.movement.rounds} × ${detail.movement.boardsPerRound}`
                  : '—'}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* STAP 3: Spellen maken / laden */}
      {activeStep === 3 && (
        <div
          data-testid="td-step-panel-3"
          className="space-y-4 border-t border-slate-200 dark:border-slate-800 pt-3 text-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-lg border border-slate-300 dark:border-slate-600 p-0.5 bg-slate-100 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setBoardsMode('generate')}
                className={`px-3 py-1 rounded-md font-semibold cursor-pointer ${
                  boardsMode === 'generate'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {t('onlineTournaments.spellenGenererenKnop')}
              </button>
              <button
                type="button"
                onClick={() => setBoardsMode('pbn')}
                className={`px-3 py-1 rounded-md font-semibold cursor-pointer ${
                  boardsMode === 'pbn'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {t('onlineTournaments.importeerPbnKnop')}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {exportableSessionPbn && (
                <button
                  type="button"
                  data-testid="td-step3-download-pbn-btn"
                  onClick={() => triggerPbnDownload(`${tournamentId}.pbn`, exportableSessionPbn)}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border border-emerald-600/40 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-950/70 font-semibold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t('onlineTournaments.downloadSessiePbnKnop')}</span>
                </button>
              )}
              <div
                data-testid="td-boards-ready-status"
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 font-bold tabular-nums"
              >
                <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {t('onlineTournaments.spellenGereedStatus').replace(
                    '{count}',
                    String(boardsCountReady)
                  )}
                </span>
              </div>
            </div>
          </div>

          {boardsMode === 'generate' ? (
            <div className="flex flex-wrap items-end gap-3">
              <label className="space-y-1">
                <span className="font-semibold text-slate-600 dark:text-slate-300">
                  {t('onlineTournaments.aantalSpellenLabel')}
                </span>
                <input
                  type="number"
                  min={1}
                  max={64}
                  data-testid="td-boards-count-input"
                  value={boardsCountInput}
                  onChange={(e) => setBoardsCountInput(e.target.value)}
                  className="w-24 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 tabular-nums"
                />
              </label>
              <button
                type="button"
                data-testid="td-boards-generate-btn"
                disabled={isBusy}
                onClick={() => void handleSaveBoards()}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold cursor-pointer disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t('onlineTournaments.spellenGenererenKnop')}</span>
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                  {t('onlineTournaments.importeerPbnKnop')} ({pbnDealCount})
                </span>
                <div>
                  <input
                    ref={pbnInputRef}
                    type="file"
                    accept=".pbn,text/plain"
                    onChange={handlePbnFileUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => pbnInputRef.current?.click()}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 font-semibold cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t('onlineTournaments.importeerBestandKnop')}</span>
                  </button>
                </div>
              </div>
              <textarea
                rows={6}
                data-testid="td-boards-pbn-input"
                value={pbnText}
                onChange={(e) => setPbnText(e.target.value)}
                placeholder='[Board "1"]\n[Dealer "N"]\n[Vulnerable "None"]\n[Deal "N:..."]'
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-[11px]"
              />
              <button
                type="button"
                data-testid="td-boards-pbn-save-btn"
                disabled={isBusy || !pbnText.trim()}
                onClick={() => void handleSaveBoards()}
                className="px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold cursor-pointer disabled:opacity-50"
              >
                {t('onlineTournaments.opslaanKnop')}
              </button>
            </div>
          )}

          {previewBoards.length > 0 && (
            <div
              data-testid="td-online-boards-preview"
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/40 p-2.5 space-y-2"
            >
              <div className="text-[11px] font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300 tabular-nums">
                {t('onlineTournaments.spellenOverzichtTitel')} ({previewBoards.length})
              </div>
              <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
                {previewBoards.map((board) => {
                  const hands = formatLocalizedDealHandsForPreview(board.deal, taal);
                  return (
                    <div
                      key={board.boardNo}
                      data-testid={`td-online-board-row-${board.boardNo}`}
                      className="rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2.5 py-2 text-[11px] space-y-1"
                    >
                      <div className="flex flex-wrap items-center gap-2 font-mono tabular-nums">
                        <span className="font-bold text-slate-900 dark:text-white">
                          {t('tdDashboard.bordKortLabel')} {board.boardNo}
                        </span>
                        <span>{board.dealer}</span>
                        <span className="text-slate-500 dark:text-slate-400">
                          {board.vulnerable}
                        </span>
                        {mergedDdResults[String(board.boardNo)]?.optimumScore && (
                          <span
                            data-testid={`td-online-board-optimum-${board.boardNo}`}
                            className="ml-auto text-[10px] font-semibold text-emerald-800 dark:text-emerald-300 tabular-nums"
                          >
                            {t('onlineTournaments.ddOptimumLabel')}:{' '}
                            {mergedDdResults[String(board.boardNo)].optimumScore}
                          </span>
                        )}
                      </div>
                      {hands.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-1 text-[10px] font-mono text-slate-700 dark:text-slate-200">
                          {hands.map((h) => (
                            <div key={h.seatLabel} className="truncate">
                              <span className="font-bold">{h.seatLabel}:</span> {h.handText}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Optionele DD-analyse in dichtgeklapt subpaneel */}
          <details
            data-testid="td-dd-analysis-panel"
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-950/40 px-3 py-2"
          >
            <summary className="font-semibold text-slate-700 dark:text-slate-200 cursor-pointer select-none tabular-nums">
              {t('onlineTournaments.ddAnalyseSubpaneelTitel')} (
              {t('onlineTournaments.ddStatusLabel')
                .replace(
                  '{done}',
                  String(Math.max(0, previewBoards.length - missingDdBoards.length))
                )
                .replace('{total}', String(previewBoards.length))}
              )
            </summary>
            <div className="mt-2 space-y-2.5 text-[11px]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-slate-600 dark:text-slate-400">
                  {t('onlineTournaments.ddAnalyseUitleg')}
                </p>
                {missingDdBoards.length > 0 && (
                  <button
                    type="button"
                    data-testid="td-dd-compute-missing-btn"
                    disabled={isComputingDd}
                    onClick={() => void computeMissingDdForLoadedBoards()}
                    className="px-2.5 py-1 rounded-lg border border-emerald-700 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {isComputingDd
                      ? t('onlineTournaments.ddBezigMelding')
                      : t('onlineTournaments.ddBerekenOntbrekendKnop')}
                  </button>
                )}
              </div>

              {previewBoards.length === 0 || Object.keys(mergedDdResults).length === 0 ? (
                <p className="text-slate-500 dark:text-slate-400">
                  {t('onlineTournaments.ddGeenResultaten')}
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-72 overflow-y-auto pr-1">
                  {previewBoards.map((board) => {
                    const dd = mergedDdResults[String(board.boardNo)];
                    if (!dd) return null;
                    const seatLabel = (seat: (typeof DD_SEATS)[number]): string => {
                      if (seat === 'E') return taal === 'nl' ? 'O' : 'E';
                      if (seat === 'S') return taal === 'nl' ? 'Z' : 'S';
                      if (seat === 'W') return taal === 'fr' ? 'O' : 'W';
                      return 'N';
                    };
                    const denomLabel = (denom: (typeof DD_DENOMINATIONS)[number]): string => {
                      if (denom === 'NT') return taal === 'en' ? 'NT' : 'SA';
                      if (denom === 'S') return '♠';
                      if (denom === 'H') return '♥';
                      if (denom === 'D') return '♦';
                      return '♣';
                    };
                    return (
                      <div
                        key={board.boardNo}
                        data-testid={`td-dd-board-matrix-${board.boardNo}`}
                        className="rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2 space-y-1 tabular-nums"
                      >
                        <div className="flex items-center justify-between gap-2 font-mono">
                          <span className="font-bold text-slate-900 dark:text-white">
                            {t('tdDashboard.bordKortLabel')} {board.boardNo}
                          </span>
                          {dd.optimumScore && (
                            <span className="text-emerald-800 dark:text-emerald-300 font-semibold">
                              {t('onlineTournaments.ddOptimumLabel')}: {dd.optimumScore}
                            </span>
                          )}
                        </div>
                        {(dd.matrix || dd.optimumResultTable) && (
                          <table className="w-full text-[10px] font-mono text-center border-collapse">
                            <thead>
                              <tr className="text-slate-500 dark:text-slate-400">
                                <th className="text-left py-0.5 pr-1"></th>
                                {DD_DENOMINATIONS.map((denom) => (
                                  <th key={denom} className="py-0.5 px-1 font-semibold">
                                    {denomLabel(denom)}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {DD_SEATS.map((seat) => (
                                <tr key={seat} className="border-t border-slate-100 dark:border-slate-800">
                                  <td className="text-left font-bold py-0.5 pr-1">
                                    {seatLabel(seat)}
                                  </td>
                                  {DD_DENOMINATIONS.map((denom) => {
                                    const val =
                                      dd.matrix?.[seat]?.[denom] ??
                                      dd.optimumResultTable?.[`${seat}${denom}`];
                                    return (
                                      <td key={denom} className="py-0.5 px-1">
                                        {val !== undefined ? val : '-'}
                                      </td>
                                    );
                                  })}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </details>
        </div>
      )}

      {/* STAP 4: Paren definitief indelen (incl. oneven / BYE) & starten */}
      {activeStep === 4 && (
        <div
          data-testid="td-step-panel-4"
          className="space-y-4 border-t border-slate-200 dark:border-slate-800 pt-3 text-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
              <Users className="w-4 h-4 text-emerald-700" aria-hidden="true" />
              <span>
                {t('onlineTournaments.goedgekeurdeParenTitel')} ({approvedRegistrations.length})
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {canAddPairByTd && effectiveSeating.some((s) => s.pairId === null) && (
                <button
                  type="button"
                  data-testid="td-step4-add-robot-bye-btn"
                  disabled={isBusy}
                  onClick={() => void handleAddRobotPairForBye()}
                  className="px-2.5 py-1 rounded-lg border border-sky-700 text-sky-800 dark:text-sky-200 hover:bg-sky-50 dark:hover:bg-sky-950/40 font-semibold cursor-pointer disabled:opacity-50"
                >
                  {t('onlineTournaments.robotPaarInzettenStilzitKnop')}
                </button>
              )}
              {canAddPairByTd && (
                <button
                  type="button"
                  data-testid="td-step4-add-pair-btn"
                  onClick={() => setByTdOpen((prev) => !prev)}
                  className="px-2.5 py-1 rounded-lg border border-emerald-700 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 font-semibold cursor-pointer"
                >
                  {t('onlineTournaments.tdPaarToevoegenSnelKnop')}
                </button>
              )}
              {canReshuffleSeating && (
                <button
                  type="button"
                  data-testid="td-seating-reshuffle-btn"
                  disabled={isBusy}
                  onClick={() => handleAutoAssignSeating(true)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 font-semibold cursor-pointer disabled:opacity-50"
                >
                  <Shuffle className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t('onlineTournaments.opnieuwWillekeurigIndelenKnop')}</span>
                </button>
              )}
            </div>
          </div>

          {renderByTdFormAndCard()}

          <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
            {effectiveSeating.map((slot) => (
              <div
                key={slot.pairNo}
                data-testid={`td-seating-slot-${slot.pairNo}`}
                className="px-3 py-2 flex flex-wrap items-center justify-between gap-2"
              >
                <span className="font-mono font-bold text-slate-800 dark:text-slate-100 tabular-nums min-w-[72px]">
                  #{slot.pairNo}
                </span>
                <select
                  aria-label={`#${slot.pairNo}`}
                  value={slot.pairId ?? '__BYE__'}
                  onChange={(e) => handleSeatingChange(slot.pairNo, e.target.value)}
                  className="flex-1 min-w-[200px] px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  <option value="__BYE__">{t('onlineTournaments.byeLabel')}</option>
                  {approvedRegistrations.map((reg) => (
                    <option key={reg.pairId} value={reg.pairId}>
                      {reg.partnerName ? `${reg.playerName} & ${reg.partnerName}` : reg.playerName}
                    </option>
                  ))}
                </select>
                {slot.pairId === null && (
                  <span className="px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700 text-[10px] font-bold text-amber-900 dark:text-amber-200">
                    {t('onlineTournaments.byeLabel')}
                  </span>
                )}
                {slot.pairId !== null &&
                  approvedRegistrations.some((r) => r.pairId === slot.pairId && r.isRobot) && (
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        data-testid="td-robot-pair-badge"
                        className="px-2 py-0.5 rounded bg-sky-100 dark:bg-sky-950/60 border border-sky-300 dark:border-sky-700 text-[10px] font-bold text-sky-900 dark:text-sky-200"
                      >
                        {t('onlineTournaments.robotPaarBadge')}
                      </span>
                      {canAddPairByTd && (
                        <button
                          type="button"
                          data-testid="td-remove-robot-pair-btn"
                          disabled={isBusy}
                          onClick={() => void handleRemoveRobotPair(slot.pairId!)}
                          className="px-2 py-0.5 rounded border border-rose-300 dark:border-rose-700 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-[10px] font-semibold cursor-pointer disabled:opacity-50"
                        >
                          {t('onlineTournaments.robotPaarVerwijderenKnop')}
                        </button>
                      )}
                    </span>
                  )}
              </div>
            ))}
          </div>

          {renderPreflightWarning()}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              data-testid="td-seating-save-btn"
              disabled={isBusy}
              onClick={() => void handleSaveSeating()}
              className="px-3.5 py-1.5 rounded-lg border border-emerald-700 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 font-bold cursor-pointer disabled:opacity-50"
            >
              {t('onlineTournaments.indelingOpslaanKnop')}
            </button>
            <button
              type="button"
              data-testid="td-start-tournament-btn"
              disabled={isBusy}
              onClick={() => void handleStartTournament()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold cursor-pointer disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t('onlineTournaments.toernooiStartenKnop')}</span>
            </button>
          </div>

          <RoundScheduleOverview
            movement={detail?.movement}
            seating={seatingDraft}
            registrations={detail?.registrations ?? []}
            fallbackRounds={detail?.rounds ?? (Number(rounds) || 1)}
            fallbackBoardsPerRound={detail?.boardsPerRound ?? (Number(boardsPerRound) || 4)}
          />
        </div>
      )}

      {/* STAP 5: Spelen — ronde na ronde (RUNNING, geen losse QR-codes) */}
      {activeStep === 5 && (() => {
        const currentRoundNum = detail?.currentRound ?? (status === 'RUNNING' ? 1 : 0);
        const totalRoundsNum = detail?.rounds ?? (Number(rounds) || 1);
        const formatAssignmentPairLabel = (rawPairRef: string): string => {
          const ref = rawPairRef.trim();
          if (!ref || ref.toUpperCase() === 'BYE') return ref || '—';
          const seats = detail?.seating ?? seatingDraft;
          const regs = detail?.registrations ?? [];
          const byNum = /^\d+$/.test(ref) ? Number.parseInt(ref, 10) : null;
          const seatMatch =
            byNum !== null
              ? seats.find((s) => s.pairNo === byNum)
              : seats.find((s) => s.pairId === ref);
          const reg = regs.find(
            (r) => r.pairId === (seatMatch?.pairId ?? ref)
          );
          const pairNo = seatMatch?.pairNo ?? byNum;
          if (reg) {
            const names = reg.partnerName
              ? `${reg.playerName} & ${reg.partnerName}`
              : reg.playerName;
            return pairNo !== null ? `#${pairNo} ${names}` : names;
          }
          return pairNo !== null ? `#${pairNo}` : ref;
        };
        const runtimeTables: OnlineRuntimeTable[] = (detail?.tables ?? []).map((tb) => {
          if (tb.nsPair !== '—' && tb.ewPair !== '—') return tb;
          const shortId = formatDisplayTableId(tb.tableId, trimmedTournamentId);
          const assignment = (detail?.movement?.assignments ?? []).find((a) => {
            if (a.round !== currentRoundNum) return false;
            return (
              a.tableId === tb.tableId ||
              formatDisplayTableId(a.tableId, trimmedTournamentId) === shortId
            );
          });
          if (!assignment) return tb;
          return {
            ...tb,
            nsPair:
              tb.nsPair !== '—' ? tb.nsPair : formatAssignmentPairLabel(assignment.nsPairId),
            ewPair:
              tb.ewPair !== '—' ? tb.ewPair : formatAssignmentPairLabel(assignment.ewPairId),
          };
        });
        const flags = detail?.flags ?? [];
        const openTdCalls = flags.filter((f) => f.status !== 'RESOLVED');
        const selectedTable = runtimeTables.find((tb) => tb.tableId === selectedTableId) ?? null;
        const allFinished =
          runtimeTables.length > 0 && runtimeTables.every((tb) => tb.status === 'FINISHED');

        const handleRoomPause = async (paused: boolean, tableId?: string): Promise<void> => {
          setIsBusy(true);
          setErrorMsg(null);
          setNoticeMsg(null);
          try {
            if (paused) {
              await pauseOnlineRuntime(trimmedTournamentId, effectiveTdToken, { ...opts, tableId });
            } else {
              await resumeOnlineRuntime(trimmedTournamentId, effectiveTdToken, { ...opts, tableId });
            }
            await loadDetail();
          } catch (err) {
            setErrorMsg(translateErr(err));
          } finally {
            setIsBusy(false);
          }
        };

        const handleSubstitute = async (tableId: string): Promise<void> => {
          if (!subNewName.trim()) return;
          setIsBusy(true);
          setErrorMsg(null);
          try {
            await substituteOnlineSeat(
              trimmedTournamentId,
              { tableId, seat: subSeat, newName: subNewName.trim() },
              effectiveTdToken,
              opts
            );
            setSubNewName('');
            await loadDetail();
          } catch (err) {
            setErrorMsg(translateErr(err));
          } finally {
            setIsBusy(false);
          }
        };

        const handleResetTable = async (tableId: string): Promise<void> => {
          setIsBusy(true);
          setErrorMsg(null);
          try {
            await resetOnlineTable(trimmedTournamentId, tableId, effectiveTdToken, opts);
            setConfirmingResetTableId(null);
            await loadDetail();
          } catch (err) {
            setErrorMsg(translateErr(err));
          } finally {
            setIsBusy(false);
          }
        };

        const handleAddFlag = async (tableId?: string): Promise<void> => {
          if (!flagReason.trim()) return;
          setIsBusy(true);
          setErrorMsg(null);
          try {
            const parsedBoard = flagBoardNo.trim() ? Number(flagBoardNo) : undefined;
            const created = await createOnlineFlag(
              trimmedTournamentId,
              {
                ...(tableId ? { tableId } : {}),
                ...(parsedBoard && Number.isFinite(parsedBoard) ? { boardNo: parsedBoard } : {}),
                reason: flagReason.trim(),
              },
              effectiveTdToken,
              opts
            );
            setDetail((prev) =>
              prev ? { ...prev, flags: [...(prev.flags ?? []), created] } : prev
            );
            setFlagReason('');
            setFlagBoardNo('');
          } catch (err) {
            setErrorMsg(translateErr(err));
          } finally {
            setIsBusy(false);
          }
        };

        const handleResolveFlag = async (flagId: string): Promise<void> => {
          setIsBusy(true);
          setErrorMsg(null);
          try {
            const targetFlag = (detail?.flags ?? []).find((f) => f.flagId === flagId);
            await resolveOnlineFlag(
              trimmedTournamentId,
              flagId,
              { status: 'RESOLVED' },
              effectiveTdToken,
              opts
            );
            const targetTableId = targetFlag?.tableId?.trim() ?? '';
            if (targetTableId && targetTableId !== 'GENERAL') {
              await resolveOnlineTableTdCall(
                trimmedTournamentId,
                targetTableId,
                effectiveTdToken,
                { flagId },
                opts
              ).catch(() => undefined);
            }
            setDetail((prev) =>
              prev
                ? {
                    ...prev,
                    flags: (prev.flags ?? []).map((f) =>
                      f.flagId === flagId ? { ...f, status: 'RESOLVED' } : f
                    ),
                  }
                : prev
            );
          } catch (err) {
            setErrorMsg(translateErr(err));
          } finally {
            setIsBusy(false);
          }
        };

        const handleAdvance = async (force = false): Promise<void> => {
          if (!force && !allFinished && runtimeTables.length > 0) {
            setConfirmingAdvance(true);
            return;
          }
          setIsBusy(true);
          setErrorMsg(null);
          setNoticeMsg(null);
          setConfirmingAdvance(false);
          try {
            const res = await advanceOnlineRound(
              trimmedTournamentId,
              currentRoundNum || 1,
              effectiveTdToken,
              opts
            );
            setDetail((prev) =>
              prev ? { ...prev, currentRound: res.currentRound, status: res.status } : prev
            );
            await loadDetail();
          } catch (err) {
            setErrorMsg(translateErr(err));
          } finally {
            setIsBusy(false);
          }
        };

        return (
          <div
            data-testid="td-step-panel-5"
            className="space-y-4 border-t border-slate-200 dark:border-slate-800 pt-3 text-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-bold text-sm text-slate-900 dark:text-slate-100 tabular-nums">
                {t('onlineTournaments.rondeVanLabel')
                  .replace('{current}', String(currentRoundNum))
                  .replace('{total}', String(totalRoundsNum))}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="td-room-pause-btn"
                  disabled={isBusy}
                  onClick={() => void handleRoomPause(true)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 font-semibold cursor-pointer disabled:opacity-50"
                >
                  <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t('onlineTournaments.pauzeerZaalKnop')}</span>
                </button>
                <button
                  type="button"
                  data-testid="td-room-resume-btn"
                  disabled={isBusy}
                  onClick={() => void handleRoomPause(false)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 font-semibold cursor-pointer disabled:opacity-50"
                >
                  <Play className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t('onlineTournaments.hervatZaalKnop')}</span>
                </button>
              </div>
            </div>

            {/* Broadcast / mededeling en herstart met verplichte boodschap */}
            <div
              data-testid="td-broadcast-panel"
              className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3 space-y-2 text-xs"
            >
              <div className="font-bold text-slate-800 dark:text-slate-100">
                {t('onlineTournaments.tdBroadcastTitel')}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  maxLength={280}
                  data-testid="td-broadcast-input"
                  value={broadcastText}
                  onChange={(e) => {
                    setBroadcastText(e.target.value);
                    if (confirmingRestart) setConfirmingRestart(false);
                  }}
                  placeholder={t('onlineTournaments.tdBroadcastPlaceholder')}
                  className="flex-1 min-w-[200px] px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
                <button
                  type="button"
                  data-testid="td-broadcast-send-btn"
                  disabled={isBusy || !broadcastText.trim()}
                  onClick={() => {
                    const text = broadcastText.trim();
                    if (!text) return;
                    setIsBusy(true);
                    setErrorMsg(null);
                    setNoticeMsg(null);
                    void broadcastOnlineTournamentMessage(trimmedTournamentId, text, effectiveTdToken, opts)
                      .then((res) => {
                        setBroadcastText('');
                        setNoticeMsg(
                          t('onlineTournaments.tdBroadcastVerstuurdMelding').replace(
                            '{count}',
                            String(res.deliveredTables)
                          )
                        );
                      })
                      .catch((err) => setErrorMsg(translateErr(err)))
                      .finally(() => setIsBusy(false));
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-sky-700 hover:bg-sky-800 text-white font-semibold cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  {t('onlineTournaments.tdBroadcastVerstuurKnop')}
                </button>
                <button
                  type="button"
                  data-testid="td-broadcast-clear-btn"
                  disabled={isBusy}
                  onClick={() => {
                    setIsBusy(true);
                    setErrorMsg(null);
                    setNoticeMsg(null);
                    void clearOnlineTournamentBroadcast(
                      trimmedTournamentId,
                      effectiveTdToken,
                      opts
                    )
                      .then(() => {
                        setNoticeMsg(t('onlineTournaments.tdBroadcastGewistMelding'));
                      })
                      .catch((err) => setErrorMsg(translateErr(err)))
                      .finally(() => setIsBusy(false));
                  }}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 font-semibold cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  {t('onlineTournaments.tdBroadcastWissenKnop')}
                </button>
                {confirmingRestart ? (
                  <button
                    type="button"
                    data-testid="td-restart-confirm-btn"
                    disabled={isBusy || !broadcastText.trim()}
                    onClick={() => {
                      const msg = broadcastText.trim();
                      if (!msg) {
                        setErrorMsg(t('onlineTournaments.tdHerstartBerichtVereist'));
                        return;
                      }
                      setIsBusy(true);
                      setErrorMsg(null);
                      setNoticeMsg(null);
                      void restartOnlineTournament(trimmedTournamentId, msg, effectiveTdToken, opts)
                        .then(async () => {
                          setBroadcastText('');
                          setConfirmingRestart(false);
                          setNoticeMsg(t('onlineTournaments.tdHerstartGeslaagdMelding'));
                          await loadDetail();
                        })
                        .catch((err) => setErrorMsg(translateErr(err)))
                        .finally(() => setIsBusy(false));
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-semibold cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    {t('onlineTournaments.tdHerstartBevestigKnop')}
                  </button>
                ) : (
                  <button
                    type="button"
                    data-testid="td-restart-tournament-btn"
                    disabled={isBusy}
                    onClick={() => {
                      if (!broadcastText.trim()) {
                        setErrorMsg(t('onlineTournaments.tdHerstartBerichtVereist'));
                        return;
                      }
                      setErrorMsg(null);
                      setConfirmingRestart(true);
                    }}
                    className="px-2.5 py-1.5 rounded-lg border border-amber-400 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 font-semibold cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    {t('onlineTournaments.tdHerstartKnop')}
                  </button>
                )}
              </div>
            </div>

            {/* Openstaande TD-oproepen */}
            {openTdCalls.length > 0 && (
              <div
                data-testid="td-open-calls-section"
                className="rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50/80 dark:bg-amber-950/40 p-3 space-y-2"
              >
                <div className="font-bold text-amber-950 dark:text-amber-100 inline-flex items-center gap-1.5 tabular-nums">
                  <Flag className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                  <span>
                    {t('onlineTournaments.openOproepenTitel')} ({openTdCalls.length})
                  </span>
                </div>
                <ul className="space-y-1.5">
                  {openTdCalls.map((flag) => {
                    const shortTable = flag.tableId
                      ? formatDisplayTableId(flag.tableId, trimmedTournamentId)
                      : null;
                    const goToUrl = flag.tableId
                      ? buildTdGoToTableUrl({
                          ...(playerBaseUrl ? { baseUrl: playerBaseUrl } : {}),
                          serverUrl: workerUrl,
                          tournamentId: trimmedTournamentId,
                          tableId: flag.tableId,
                        })
                      : '';
                    return (
                      <li
                        key={flag.flagId}
                        data-testid={`td-open-call-row-${flag.flagId}`}
                        className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-2 rounded-md bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800/80 text-xs"
                      >
                        <div className="flex flex-wrap items-center gap-2 min-w-0">
                          {shortTable && (
                            <span className="font-mono font-bold text-amber-900 dark:text-amber-200 tabular-nums">
                              {shortTable}
                            </span>
                          )}
                          {typeof flag.boardNo === 'number' && flag.boardNo > 0 && (
                            <span className="font-mono text-[11px] text-slate-600 dark:text-slate-300 tabular-nums">
                              #{flag.boardNo}
                            </span>
                          )}
                          <span className="text-slate-800 dark:text-slate-100 truncate">
                            {flag.reason}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {flag.tableId && (
                            <button
                              type="button"
                              data-testid={`td-open-call-goto-btn-${flag.flagId}`}
                              onClick={() => {
                                if (onGoToTable) {
                                  onGoToTable({
                                    tournamentId: trimmedTournamentId,
                                    tableId: flag.tableId!,
                                    ...(flag.boardNo !== undefined ? { boardNo: flag.boardNo } : {}),
                                    flagId: flag.flagId,
                                    flag,
                                    url: goToUrl,
                                  });
                                } else if (typeof window !== 'undefined' && goToUrl) {
                                  window.location.assign(goToUrl);
                                }
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-amber-500 hover:bg-amber-600 text-slate-950 font-semibold cursor-pointer whitespace-nowrap"
                            >
                              <ExternalLink className="w-3 h-3" aria-hidden="true" />
                              <span>{t('onlineTournaments.gaNaarTafelKnop')}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleResolveFlag(flag.flagId)}
                            className="px-2 py-1 rounded border border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 font-semibold cursor-pointer disabled:opacity-50"
                          >
                            {t('onlineTournaments.flagOplossenKnop')}
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            {/* Compacte tafel-tabel (zonder losse QR-codes) */}
            <div
              data-testid="td-runtime-tables"
              className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800"
            >
              {runtimeTables.length === 0 ? (
                <div className="p-3 text-slate-500 dark:text-slate-400">
                  {t('onlineTournaments.geenTafelsMelding')}
                </div>
              ) : (
                <table className="w-full text-left border-collapse tabular-nums">
                  <thead className="bg-slate-50 dark:bg-slate-800/70 text-[11px] uppercase text-slate-600 dark:text-slate-300">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Tafel</th>
                      <th className="px-3 py-2 font-semibold">N-Z</th>
                      <th className="px-3 py-2 font-semibold">O-W</th>
                      <th className="px-3 py-2 font-semibold">Status</th>
                      <th className="px-3 py-2 text-right font-semibold">{t('onlineTournaments.tafelActiesKnop')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {runtimeTables.map((tb) => {
                      const badgeCls =
                        tb.status === 'FINISHED'
                          ? 'bg-emerald-100 text-emerald-900 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-700'
                          : tb.status === 'PAUSED'
                            ? 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-700'
                            : tb.status === 'PLAYING'
                              ? 'bg-sky-100 text-sky-900 border-sky-300 dark:bg-sky-950/60 dark:text-sky-200 dark:border-sky-700'
                              : 'bg-slate-100 text-slate-800 border-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-600';
                      return (
                        <tr key={tb.tableId} data-testid={`td-runtime-row-${tb.tableId}`}>
                          <td className="px-3 py-2 font-mono font-bold">
                            {formatDisplayTableId(tb.tableId, trimmedTournamentId)}
                          </td>
                          <td className="px-3 py-2">{tb.nsPair}</td>
                          <td className="px-3 py-2">{tb.ewPair}</td>
                          <td className="px-3 py-2">
                            <span className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${badgeCls}`}>
                              {tb.status}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-right">
                            <button
                              type="button"
                              data-testid={`td-table-actions-btn-${tb.tableId}`}
                              onClick={() =>
                                setSelectedTableId((prev) =>
                                  prev === tb.tableId ? null : tb.tableId
                                )
                              }
                              className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 font-semibold cursor-pointer"
                            >
                              {t('onlineTournaments.tafelActiesKnop')}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>

            <details
              data-testid="td-step5-round-overview"
              className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/30 p-2.5"
            >
              <summary className="font-semibold text-slate-700 dark:text-slate-200 cursor-pointer select-none">
                {t('onlineTournaments.overzichtRondenTitel')}
              </summary>
              <div className="mt-2.5">
                <RoundScheduleOverview
                  movement={detail?.movement}
                  seating={seatingDraft}
                  registrations={detail?.registrations ?? []}
                  fallbackRounds={totalRoundsNum}
                  fallbackBoardsPerRound={detail?.boardsPerRound ?? (Number(boardsPerRound) || 4)}
                  activeRound={currentRoundNum || undefined}
                />
              </div>
            </details>

            <LiveBoardResultsOverview
              boardResults={boardResults}
              expectedCount={computeExpectedTournamentBoards(
                detail,
                totalRoundsNum,
                detail?.boardsPerRound ?? (Number(boardsPerRound) || 4)
              )}
              isLoading={isLoadingBoardResults}
              errorMsg={boardResultsError}
              assignments={detail?.movement?.assignments}
              seating={seatingDraft}
              registrations={detail?.registrations ?? []}
              onRefresh={() => void loadBoardResults()}
            />

            {/* Compact zijpaneel/modal voor geselecteerde tafel */}
            {selectedTable && (
              <div
                data-testid="td-table-action-modal"
                className="rounded-lg border border-emerald-300 dark:border-emerald-700 bg-slate-50/80 dark:bg-slate-950/60 p-3 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold font-mono">
                    {formatDisplayTableId(selectedTable.tableId, trimmedTournamentId)} — {selectedTable.nsPair} vs {selectedTable.ewPair}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedTableId(null)}
                    className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-testid="td-table-pause-btn"
                    disabled={isBusy}
                    onClick={() => void handleRoomPause(true, selectedTable.tableId)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 font-semibold cursor-pointer"
                  >
                    <Pause className="w-3 h-3" aria-hidden="true" />
                    <span>{t('onlineTournaments.pauzeerTafelKnop')}</span>
                  </button>
                  <button
                    type="button"
                    data-testid="td-table-resume-btn"
                    disabled={isBusy}
                    onClick={() => void handleRoomPause(false, selectedTable.tableId)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 font-semibold cursor-pointer"
                  >
                    <Play className="w-3 h-3" aria-hidden="true" />
                    <span>{t('onlineTournaments.hervatTafelKnop')}</span>
                  </button>
                  {confirmingResetTableId === selectedTable.tableId ? (
                    <span className="inline-flex items-center gap-1.5">
                      <span className="text-red-800 dark:text-red-300 font-medium">
                        {t('onlineTournaments.resetTafelBevestigTekst')}
                      </span>
                      <button
                        type="button"
                        data-testid="td-table-reset-confirm-btn"
                        disabled={isBusy}
                        onClick={() => void handleResetTable(selectedTable.tableId)}
                        className="px-2 py-1 rounded bg-red-700 text-white font-semibold cursor-pointer"
                      >
                        {t('onlineTournaments.resetTafelKnop')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmingResetTableId(null)}
                        className="px-2 py-1 rounded border border-slate-300 dark:border-slate-600 cursor-pointer"
                      >
                        {t('onlineTournaments.annulerenKnop')}
                      </button>
                    </span>
                  ) : (
                    <button
                      type="button"
                      data-testid="td-table-reset-btn"
                      disabled={isBusy}
                      onClick={() => setConfirmingResetTableId(selectedTable.tableId)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-red-300 dark:border-red-800 text-red-800 dark:text-red-300 font-semibold cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" aria-hidden="true" />
                      <span>{t('onlineTournaments.resetTafelKnop')}</span>
                    </button>
                  )}
                </div>

                {/* Stoel vervangen */}
                <div className="flex flex-wrap items-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <span className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-300 w-full">
                    <UserCheck className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                    <span>{t('onlineTournaments.stoelVervangenTitel')}</span>
                  </span>
                  {(() => {
                    const reserves = findTrioReservesForTable(
                      addressBook.pairs,
                      selectedTable.nsPair,
                      selectedTable.ewPair
                    );
                    if (reserves.length === 0) return null;
                    return (
                      <div
                        data-testid="td-sub-trio-reserves"
                        className="w-full flex flex-wrap items-center gap-1.5 text-[11px]"
                      >
                        <span className="text-slate-600 dark:text-slate-400 font-medium">
                          {t('onlineTournaments.tdDriemanschapSnelleInvallerLabel')}
                        </span>
                        {reserves.map((name) => (
                          <button
                            key={name}
                            type="button"
                            onClick={() => setSubNewName(name)}
                            className="px-2 py-0.5 rounded border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 font-semibold hover:bg-emerald-100 dark:hover:bg-emerald-900/50 cursor-pointer"
                          >
                            {name}
                          </button>
                        ))}
                      </div>
                    );
                  })()}
                  <select
                    value={subSeat}
                    onChange={(e) => setSubSeat(e.target.value as OnlineSeatCode)}
                    className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                  >
                    <option value="N">N</option>
                    <option value="E">E</option>
                    <option value="S">S</option>
                    <option value="W">W</option>
                  </select>
                  <datalist id="td-sub-ab-players-list">
                    {addressBook.players.map((pl) => (
                      <option key={pl.name} value={pl.name} />
                    ))}
                  </datalist>
                  <input
                    type="text"
                    list="td-sub-ab-players-list"
                    value={subNewName}
                    onChange={(e) => setSubNewName(e.target.value)}
                    placeholder={t('onlineTournaments.nieuweNaamLabel')}
                    className="flex-1 min-w-[160px] px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                  <button
                    type="button"
                    data-testid="td-substitute-submit-btn"
                    disabled={isBusy || !subNewName.trim()}
                    onClick={() => void handleSubstitute(selectedTable.tableId)}
                    className="px-3 py-1 rounded bg-emerald-700 hover:bg-emerald-800 text-white font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {t('onlineTournaments.vervangenKnop')}
                  </button>
                </div>
              </div>
            )}

            {/* Review-flags */}
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 space-y-2">
              <div className="font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5">
                <Flag className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                <span>
                  {t('onlineTournaments.flagsTitel')} ({flags.filter((f) => f.status !== 'RESOLVED').length})
                </span>
              </div>
              {flags.length > 0 && (
                <ul className="space-y-1.5">
                  {flags.map((flag) => (
                    <li
                      key={flag.flagId}
                      className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700"
                    >
                      <span>
                        {flag.tableId ? `[${formatDisplayTableId(flag.tableId, trimmedTournamentId)}] ` : ''}
                        {flag.boardNo ? `#${flag.boardNo} ` : ''}
                        {flag.reason}
                      </span>
                      {flag.status === 'RESOLVED' ? (
                        <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                          {flag.status}
                        </span>
                      ) : (
                        <button
                          type="button"
                          data-testid={`td-flag-resolve-${flag.flagId}`}
                          disabled={isBusy}
                          onClick={() => void handleResolveFlag(flag.flagId)}
                          className="px-2 py-0.5 rounded bg-emerald-700 text-white font-semibold cursor-pointer"
                        >
                          {t('onlineTournaments.flagOplossenKnop')}
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="number"
                  min={1}
                  value={flagBoardNo}
                  onChange={(e) => setFlagBoardNo(e.target.value)}
                  placeholder="#"
                  className="w-16 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 tabular-nums"
                />
                <input
                  type="text"
                  value={flagReason}
                  onChange={(e) => setFlagReason(e.target.value)}
                  placeholder={t('onlineTournaments.nieuweFlagPlaceholder')}
                  className="flex-1 min-w-[180px] px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
                <button
                  type="button"
                  data-testid="td-flag-create-btn"
                  disabled={isBusy || !flagReason.trim()}
                  onClick={() => void handleAddFlag(selectedTableId ?? undefined)}
                  className="px-3 py-1 rounded border border-amber-400 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 font-semibold cursor-pointer disabled:opacity-50"
                >
                  {t('onlineTournaments.flagMeldenKnop')}
                </button>
              </div>
            </div>

            {/* Lichte TD-only integriteitssignalen (standaard dichtgeklapt) */}
            <details
              data-testid="td-integrity-alerts-panel"
              className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/30 p-3 text-xs"
            >
              <summary className="flex flex-wrap items-center justify-between gap-2 font-semibold text-slate-700 dark:text-slate-200 cursor-pointer select-none tabular-nums">
                <span>
                  {t('onlineTournaments.tdIntegriteitTitel')} ({(detail?.integrityAlerts ?? []).length})
                </span>
              </summary>
              <div className="mt-2 space-y-1.5">
                {(detail?.integrityAlerts ?? []).length === 0 ? (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {t('onlineTournaments.tdIntegriteitGeenMeldingen')}
                  </p>
                ) : (
                  <ul className="space-y-1.5">
                    {(detail?.integrityAlerts ?? []).map((alert) => {
                      const label =
                        alert.code === 'SAME_BROWSER'
                          ? t('onlineTournaments.tdIntegriteitZelfdeBrowser')
                          : alert.code === 'SIMILAR_DEVICE'
                            ? t('onlineTournaments.tdIntegriteitVergelijkbaarApparaat')
                            : t('onlineTournaments.tdIntegriteitFocusverlies');
                      const playersText = alert.players
                        .map((p) => (p.name ? `${p.name} (${p.seatLabel})` : p.seatLabel || p.pairId))
                        .join(' / ');
                      return (
                        <li
                          key={alert.id}
                          className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 tabular-nums"
                        >
                          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                alert.severity === 'high'
                                  ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-200'
                                  : 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200'
                              }`}
                            >
                              {label}
                            </span>
                            <span className="text-slate-800 dark:text-slate-100 truncate">
                              {playersText}
                            </span>
                          </div>
                          <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                            {alert.count}×
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </details>

            {renderPreflightWarning()}

            {/* Volgende ronde starten + inline bevestiging */}
            <div className="flex flex-wrap items-center justify-end gap-2">
              {confirmingAdvance ? (
                <div
                  data-testid="td-advance-confirm-dialog"
                  className="flex flex-wrap items-center gap-2 px-3 py-2 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40"
                >
                  <span className="text-amber-950 dark:text-amber-100 font-medium">
                    {t('onlineTournaments.volgendeRondeBevestigTekst')}
                  </span>
                  <button
                    type="button"
                    data-testid="td-advance-confirm-btn"
                    disabled={isBusy}
                    onClick={() => void handleAdvance(true)}
                    className="px-3 py-1 rounded bg-emerald-700 text-white font-bold cursor-pointer"
                  >
                    {t('onlineTournaments.doorgaanKnop')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmingAdvance(false)}
                    className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-600 cursor-pointer"
                  >
                    {t('onlineTournaments.annulerenKnop')}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  data-testid="td-advance-round-btn"
                  disabled={isBusy}
                  onClick={() => void handleAdvance(false)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t('onlineTournaments.volgendeRondeKnop')}</span>
                </button>
              )}
            </div>
          </div>
        );
      })()}

      {/* STAP 6: Afsluiten & Stand opslaan (FINISHED) */}
      {activeStep === 6 && (() => {
        const standings = detail?.standings ?? [];

        const handleFinalize = async (): Promise<void> => {
          setIsBusy(true);
          setErrorMsg(null);
          setNoticeMsg(null);
          try {
            const res = await finalizeOnlineTournament(trimmedTournamentId, effectiveTdToken, opts);
            setStatus(res.status);
            setDetail((prev) =>
              prev
                ? {
                    ...prev,
                    status: res.status,
                    ...(res.expiresAt ? { expiresAt: res.expiresAt } : {}),
                    standings: res.standings.length > 0 ? res.standings : prev.standings,
                    ...(res.sessionPbn ? { sessionPbn: res.sessionPbn } : {}),
                  }
                : prev
            );
            onStatusChange?.(res.status, {
              ...(detail ?? {
                id: trimmedTournamentId,
                title,
                format,
                rounds: Number(rounds) || 4,
                boardsPerRound: Number(boardsPerRound) || 4,
                admissionMode,
                requiresJoinCode: false,
                status: res.status,
                approvedCount: 0,
              }),
              status: res.status,
            });
            setNoticeMsg(t('onlineTournaments.statusUitlegFinished'));
          } catch (err) {
            setErrorMsg(translateErr(err));
          } finally {
            setIsBusy(false);
          }
        };

        const handleCreateCompetition = async (): Promise<void> => {
          if (!newCompName.trim()) return;
          setIsBusy(true);
          setErrorMsg(null);
          try {
            const comp = await createOnlineCompetition(newCompName.trim(), effectiveTdToken, opts);
            const attached = await addTournamentToCompetition(
              comp.id,
              trimmedTournamentId,
              effectiveTdToken,
              opts
            );
            setLinkedComp(attached);
            setExistingCompId(comp.id);
            setNewCompName('');
            setNoticeMsg(
              t('onlineTournaments.competitieGekoppeldMelding').replace('{name}', attached.name)
            );
          } catch (err) {
            setErrorMsg(translateErr(err));
          } finally {
            setIsBusy(false);
          }
        };

        const handleAttachCompetition = async (): Promise<void> => {
          if (!existingCompId.trim()) return;
          setIsBusy(true);
          setErrorMsg(null);
          try {
            const attached = await addTournamentToCompetition(
              existingCompId.trim(),
              trimmedTournamentId,
              effectiveTdToken,
              opts
            );
            setLinkedComp(attached);
            setNoticeMsg(
              t('onlineTournaments.competitieGekoppeldMelding').replace('{name}', attached.name)
            );
          } catch (err) {
            setErrorMsg(translateErr(err));
          } finally {
            setIsBusy(false);
          }
        };

        const handleViewCompetition = async (): Promise<void> => {
          const targetId = linkedComp?.id ?? existingCompId.trim();
          if (!targetId) return;
          setIsBusy(true);
          setErrorMsg(null);
          try {
            const comp = await fetchOnlineCompetition(targetId, opts);
            setLinkedComp(comp);
          } catch (err) {
            setErrorMsg(translateErr(err));
          } finally {
            setIsBusy(false);
          }
        };

        return (
          <div
            data-testid="td-step-panel-6"
            className="space-y-4 border-t border-slate-200 dark:border-slate-800 pt-3 text-xs"
          >
            {/* Eindstand */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-bold text-sm text-slate-900 dark:text-slate-100">
                  {t('onlineTournaments.eindstandTitel')} ({detail?.format ?? format})
                </h4>
                {detail?.expiresAt && (
                  <span
                    data-testid="td-expires-at"
                    className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums"
                  >
                    {t('onlineTournaments.vervaltOpLabel').replace(
                      '{date}',
                      formatEuropeanDateTime(detail.expiresAt)
                    )}
                  </span>
                )}
              </div>

              <div
                data-testid="td-standings-table"
                className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800"
              >
                {standings.length === 0 ? (
                  <div className="p-3 text-slate-500 dark:text-slate-400">
                    {t('onlineTournaments.geenStandMelding')}
                  </div>
                ) : (
                  <table className="w-full text-left border-collapse tabular-nums">
                    <thead className="bg-slate-50 dark:bg-slate-800/70 text-[11px] uppercase text-slate-600 dark:text-slate-300">
                      <tr>
                        <th className="px-3 py-2 font-semibold">#</th>
                        <th className="px-3 py-2 font-semibold">Paar</th>
                        <th className="px-3 py-2 text-right font-semibold">{detail?.format ?? format}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {standings.map((row) => (
                        <tr key={row.pairId}>
                          <td className="px-3 py-2 font-mono font-bold">{row.rank}</td>
                          <td className="px-3 py-2 font-semibold">{row.pairLabel}</td>
                          <td className="px-3 py-2 text-right font-mono">
                            {row.percentage !== undefined
                              ? `${row.percentage.toFixed(1)}%`
                              : row.imps !== undefined
                                ? `${row.imps} IMP`
                                : row.score ?? '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>

            <LiveBoardResultsOverview
              boardResults={boardResults}
              expectedCount={computeExpectedTournamentBoards(
                detail,
                Number(rounds) || 4,
                detail?.boardsPerRound ?? (Number(boardsPerRound) || 4)
              )}
              isLoading={isLoadingBoardResults}
              errorMsg={boardResultsError}
              assignments={detail?.movement?.assignments}
              seating={seatingDraft}
              registrations={detail?.registrations ?? []}
              onRefresh={() => void loadBoardResults()}
            />

            {/* Definitief afronden & PBN download */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                data-testid="td-download-session-pbn-btn"
                disabled={!exportableFinalPbn}
                onClick={() => {
                  if (exportableFinalPbn) {
                    const enriched = enrichPbnWithBoardResults(exportableFinalPbn, boardResults, {
                      scoringFormat: detail?.format ?? format,
                      tournamentId: trimmedTournamentId,
                    });
                    triggerPbnDownload(`${tournamentId}.pbn`, enriched);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 font-semibold cursor-pointer disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t('onlineTournaments.downloadZittingsPbnKnop')}</span>
              </button>
              <button
                type="button"
                data-testid="td-finalize-btn"
                disabled={isBusy}
                onClick={() => void handleFinalize()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-700 hover:bg-red-800 text-white font-bold cursor-pointer disabled:opacity-50"
              >
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t('onlineTournaments.toernooiDefinitiefAfrondenKnop')}</span>
              </button>
            </div>

            {/* Toevoegen aan lopende competitie */}
            <div
              data-testid="td-competition-block"
              className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 p-3 space-y-2.5"
            >
              <div className="font-semibold text-slate-800 dark:text-slate-100">
                {t('onlineTournaments.competitieBlokTitel')}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={newCompName}
                    onChange={(e) => setNewCompName(e.target.value)}
                    placeholder={t('onlineTournaments.competitieNieuwPlaceholder')}
                    className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                  <button
                    type="button"
                    data-testid="td-comp-create-btn"
                    disabled={isBusy || !newCompName.trim()}
                    onClick={() => void handleCreateCompetition()}
                    className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-semibold cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    {t('onlineTournaments.competitieAanmakenKnop')}
                  </button>
                </div>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={existingCompId}
                    onChange={(e) => setExistingCompId(e.target.value)}
                    placeholder={t('onlineTournaments.competitieBestaandPlaceholder')}
                    className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                  />
                  <button
                    type="button"
                    data-testid="td-comp-attach-btn"
                    disabled={isBusy || !existingCompId.trim()}
                    onClick={() => void handleAttachCompetition()}
                    className="px-3 py-1.5 rounded-lg border border-emerald-700 text-emerald-800 dark:text-emerald-200 font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {t('onlineTournaments.competitieToevoegenKnop')}
                  </button>
                  <button
                    type="button"
                    data-testid="td-comp-view-btn"
                    disabled={isBusy || !existingCompId.trim()}
                    onClick={() => void handleViewCompetition()}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {t('onlineTournaments.competitieLadenKnop')}
                  </button>
                </div>
              </div>
              {linkedComp && (
                <div className="text-[11px] font-mono text-emerald-800 dark:text-emerald-300">
                  {linkedComp.name} ({linkedComp.id})
                </div>
              )}
            </div>

            <details
              data-testid="td-frequency-tables-panel-6"
              className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/30 p-3"
            >
              <summary className="text-xs font-bold text-slate-800 dark:text-slate-100 cursor-pointer select-none">
                {t('onlineTournaments.frequentietabellenTitel')}
              </summary>
              <div className="mt-2.5">
                <BoardFrequencyTables
                  boardResults={boardResults}
                  scoringFormat={detail?.format ?? format}
                />
              </div>
            </details>
          </div>
        );
      })()}

      {/* STAP 7: Individuele resultaten uitgeven */}
      {activeStep === 7 && (() => {
        const resultRows =
          detail?.standings && detail.standings.length > 0
            ? detail.standings
            : approvedRegistrations.map((r, idx) => ({
                rank: idx + 1,
                pairId: r.pairId,
                pairLabel: r.partnerName ? `${r.playerName} & ${r.partnerName}` : r.playerName,
                percentage: undefined,
                imps: undefined,
                score: undefined,
              }));

        const handleDownloadPairPbn = async (pairId: string): Promise<void> => {
          setIsBusy(true);
          setErrorMsg(null);
          try {
            const res = await fetchOnlinePairResult(trimmedTournamentId, pairId, effectiveTdToken, opts);
            if (res.pbn) {
              const pairSeat = (detail?.seating ?? seatingDraft).find((s) => s.pairId === pairId);
              const pairNoStr = pairSeat ? String(pairSeat.pairNo) : null;
              const assignments = detail?.movement?.assignments ?? [];
              const enriched = enrichPbnWithBoardResults(res.pbn, boardResults, {
                scoringFormat: detail?.format ?? format,
                tournamentId: trimmedTournamentId,
                pairBoardMatcher: (rec) => {
                  const recShort = formatDisplayTableId(rec.tableId, trimmedTournamentId);
                  return assignments.some((a) => {
                    if (a.round !== rec.round) return false;
                    const aShort = formatDisplayTableId(a.tableId, trimmedTournamentId);
                    if (aShort !== recShort && a.tableId !== rec.tableId) return false;
                    const isNs =
                      a.nsPairId === pairId || (pairNoStr !== null && a.nsPairId === pairNoStr);
                    const isEw =
                      a.ewPairId === pairId || (pairNoStr !== null && a.ewPairId === pairNoStr);
                    return isNs || isEw;
                  });
                },
              });
              triggerPbnDownload(`${tournamentId}-${pairId}.pbn`, enriched);
            }
          } catch (err) {
            setErrorMsg(translateErr(err));
          } finally {
            setIsBusy(false);
          }
        };

        return (
          <div
            data-testid="td-step-panel-7"
            className="space-y-3 border-t border-slate-200 dark:border-slate-800 pt-3 text-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-bold text-sm text-slate-900 dark:text-slate-100">
                {t('onlineTournaments.step7Label')}
              </div>
              <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                {detail?.format ?? format} ·{' '}
                {t('onlineTournaments.rondenEnSpellen')
                  .replace('{rounds}', String(detail?.rounds ?? rounds))
                  .replace('{boards}', String(detail?.boardsPerRound ?? boardsPerRound))}
              </span>
            </div>

            {resultRows.length === 0 ? (
              <p className="text-slate-500 dark:text-slate-400">
                {t('onlineTournaments.tdGeenDeelnemers')}
              </p>
            ) : (
              <>
                {detail?.standings && detail.standings.length > 0 && (
                  <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                    <table
                      data-testid="td-final-standings-table"
                      className="w-full text-left border-collapse tabular-nums text-xs"
                    >
                      <thead className="bg-slate-50 dark:bg-slate-800/70 text-[11px] text-slate-600 dark:text-slate-300">
                        <tr>
                          <th className="px-3 py-1.5 font-semibold w-12">#</th>
                          <th className="px-3 py-1.5 font-semibold">{t('onlineTournaments.kolomPaar')}</th>
                          <th className="px-3 py-1.5 font-semibold text-right w-24">
                            {(detail.format ?? format) === 'IMP' ? 'IMP' : '%'}
                          </th>
                          <th className="px-3 py-1.5 font-semibold text-right w-24">Score</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                        {detail.standings.map((row) => (
                          <tr key={row.pairId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                            <td className="px-3 py-1.5 font-mono font-bold text-slate-500 dark:text-slate-400">
                              #{row.rank}
                            </td>
                            <td className="px-3 py-1.5 font-semibold text-slate-900 dark:text-slate-100">
                              {row.pairLabel}
                            </td>
                            <td className="px-3 py-1.5 font-mono font-bold text-right text-emerald-800 dark:text-emerald-300">
                              {(detail.format ?? format) === 'IMP'
                                ? row.imps !== undefined
                                  ? `${row.imps > 0 ? '+' : ''}${row.imps}`
                                  : '—'
                                : row.percentage !== undefined
                                  ? `${row.percentage}%`
                                  : '—'}
                            </td>
                            <td className="px-3 py-1.5 font-mono text-right text-slate-700 dark:text-slate-300">
                              {row.score !== undefined ? row.score : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg tabular-nums">
                {resultRows.map((row) => {
                  const resUrl = buildOnlinePairResultUrl(tournamentId, row.pairId, playerBaseUrl);
                  const copyKey = `result-link-${row.pairId}`;
                  return (
                    <div
                      key={row.pairId}
                      data-testid={`td-result-row-${row.pairId}`}
                      className="px-3 py-2 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono font-bold text-slate-500 dark:text-slate-400 w-6">
                          #{row.rank}
                        </span>
                        <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {row.pairLabel}
                        </span>
                        {row.percentage !== undefined && (
                          <span className="font-mono text-emerald-800 dark:text-emerald-300">
                            {row.percentage.toFixed(1)}%
                          </span>
                        )}
                        {row.imps !== undefined && (
                          <span className="font-mono text-emerald-800 dark:text-emerald-300">
                            {row.imps} IMP
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          data-testid={`td-copy-result-link-${row.pairId}`}
                          onClick={() => void handleCopyText(resUrl, copyKey)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 font-semibold cursor-pointer"
                        >
                          {copiedKey === copyKey ? (
                            <Check className="w-3 h-3 text-emerald-700 dark:text-emerald-400" />
                          ) : (
                            <Link2 className="w-3 h-3" />
                          )}
                          <span>
                            {copiedKey === copyKey
                              ? t('onlineTournaments.gekopieerdLabel')
                              : t('onlineTournaments.kopieerResultatenlinkKnop')}
                          </span>
                        </button>
                        <button
                          type="button"
                          data-testid={`td-download-pair-pbn-${row.pairId}`}
                          disabled={isBusy}
                          onClick={() => void handleDownloadPairPbn(row.pairId)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 font-semibold cursor-pointer disabled:opacity-50"
                        >
                          <Download className="w-3 h-3" aria-hidden="true" />
                          <span>{t('onlineTournaments.downloadPaarPbnKnop')}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
              </>
            )}

            <details
              data-testid="td-frequency-tables-panel-7"
              className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/30 p-3"
            >
              <summary className="text-xs font-bold text-slate-800 dark:text-slate-100 cursor-pointer select-none">
                {t('onlineTournaments.frequentietabellenTitel')}
              </summary>
              <div className="mt-2.5">
                <BoardFrequencyTables
                  boardResults={boardResults}
                  scoringFormat={detail?.format ?? format}
                />
              </div>
            </details>
          </div>
        );
      })()}
      <TdHandbookModal
        open={handbookOpen}
        initialTab="stappen"
        initialStep={activeStep}
        onClose={() => setHandbookOpen(false)}
      />
    </section>
  );
}
