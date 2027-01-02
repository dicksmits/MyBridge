import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Clock,
  Copy,
  FileUp,
  Flag,
  Globe,
  ListOrdered,
  Lock,
  LogOut,
  Maximize2,
  MessageSquare,
  Minimize2,
  PauseCircle,
  Play,
  RefreshCw,
  Send,
  Shield,
  Trash2,
  Undo2,
  UserCheck,
  X,
} from 'lucide-react';
import { useTranslation } from '../i18n';
import { isNetworkDebugEnabled } from '../config/network';
import {
  getDeviceIntegrityPayload,
  shouldReportFocusLoss,
} from '../utils/deviceSignature';
import {
  getOpgeslagenTaalVoorkeur,
  getStoredPreferences,
  registreerVoorkeurListener,
  savePreferences,
  type PlayerPreferences,
} from '../utils/playerPreferences';
import type { Role, Seat, Vulnerability } from './protocol';
import type {
  ConnectionStatus,
  ExtendedErrorCode,
  OptionalSeqErrorMessage,
  ProtocolLogEntry,
} from './clientTypes';
import {
  CLOSE_CODE_LEFT,
  CLOSE_CODE_REPLACED,
  CLOSE_CODE_TABLE_EXPIRED,
  RemoteTableTransport,
  formatWsTargetHost,
} from './RemoteTableTransport';
import {
  addCasualSeatRobot,
  buildCasualShareLink,
  buildRotatedPbnBoardsForPair,
  clearCasualTablePbn,
  fetchCasualTableSummary,
  fetchLiveTableInfo,
  joinCasualTable,
  leaveCasualTable,
  releaseCasualSeat,
  removeCasualSeatRobot,
  removeCasualSeatToken,
  resolveCasualShareOrigin,
  resolveWorkerUrl,
  updateCasualTableVisibility,
  uploadCasualTablePbn,
  type CasualTableSummary,
} from './casualTableClient';
import { createHistoricalTournamentFromPbn } from '../engine/tournament/historicalTournament';
import {
  extraheerClubavondOverzicht,
  filterClubavondParenOpLijn,
  type ClubavondOverzicht,
} from '../engine/tournament/clubavondReplay';
import { NetworkPanel, leesVerbindingsParamsUitUrl } from './NetworkPanel';
import {
  SEAT_ORDER,
  applyLiveServerMessage,
  applyLiveTableInfo,
  applyRobotSeatUpdate,
  applyTableVisibilityUpdate,
  buildAuctionRows,
  canExplainBid,
  canPlayDeclarerHandCards,
  canPlayDummyCards,
  canPlayOwnHandCards,
  canRequestBidExplanation,
  canRespondToClaim,
  canSubmitClaim,
  canViewAlertText,
  createInitialLiveTableState,
  fetchPlayerSeat,
  findLiveAutoSingletonCard,
  formatCardDisplay,
  formatLiveTableDocumentTitle,
  formatPbnBoardResultText,
  getActingSeatForTurn,
  getClaimOpponents,
  getFullSeatName,
  getLiveBoardScore,
  getPlayActingSeat,
  getRemainingTricks,
  isActingAsRobotExecutor,
  getRotatedSeatPositions,
  groupHandBySuit,
  hasPlayerSeatChanged,
  heeftDeprecatedQueryToken,
  isOpponentSeat,
  migreerLegacyQueryTokensNaarHash,
  parseLiveBoardResult,
  shouldShowDeclarerHandToDummy,
  shouldShowDummyPanel,
  type CurrentPlayerSeatSnapshot,
  type LiveTableState,
} from './liveTableState';
import {
  NETWORK_ROBOT_DELAY_MS,
  buildRobotExecutorKey,
  computeNetworkRobotBid,
  computeNetworkRobotPlay,
  resolveNetworkRobotTurn,
} from './networkRobotExecutor';
import {
  OnlineTournamentApiError,
  callTournamentDirector,
  getStoredParticipantToken,
  getStoredTdToken,
  isTournamentTdToken,
  normalizeFullTournamentTableId,
  postBoardResult,
  resolveOnlineTableTdCall,
  sendOnlineIntegritySignal,
  sendOnlineTableTdChat,
  undoOnlineTableBid,
  undoOnlineTableCard,
  type OnlineBoardResultAuth,
  type OnlineBoardResultPayload,
  type OnlineTournamentFlag,
} from './onlineTournamentClient';
import { CallTdModal } from './CallTdModal';
import { isFullscreenOndersteund } from '../ui/components/GameTable';

export type BoardResultSyncState = 'idle' | 'sending' | 'sent' | 'error';

export interface TournamentBoardResultSubmission {
  payload: OnlineBoardResultPayload;
  auth: OnlineBoardResultAuth;
  idempotencyKey: string;
}

/**
 * Bouwt de exacte `POST /tournaments/:id/board-results`-payload voor een afgerond toernooibord.
 * Geeft `null` terug wanneer verplichte velden (toernooi, tafel, bord, geldige 13 slagen, scoreNS of auth-token) ontbreken.
 */
export function buildTournamentBoardResultSubmission(params: {
  tournamentId: string;
  tableId: string;
  round: number | null | undefined;
  tableState: LiveTableState;
  participantToken?: string | null;
  tdToken?: string | null;
}): TournamentBoardResultSubmission | null {
  const tournamentId = params.tournamentId.trim();
  const tableId = (params.tableId || params.tableState.tableId).trim();
  if (!tournamentId || !tableId) return null;
  if (params.tableState.phase !== 'BOARD_FINISHED') return null;

  const participantTok = (params.participantToken ?? '').trim();
  const tdTok = (params.tdToken ?? '').trim();
  const auth: OnlineBoardResultAuth | null = participantTok
    ? { 'X-Participant-Token': participantTok }
    : tdTok
      ? { 'X-TD-Token': tdTok }
      : null;
  if (!auth) return null;

  const rawResult = params.tableState.lastBoardResult;
  const parsed = parseLiveBoardResult(rawResult);
  if (!parsed || parsed.contract === undefined) return null;

  const rawRound =
    typeof params.round === 'number' && Number.isInteger(params.round) && params.round >= 1
      ? params.round
      : typeof rawResult?.round === 'number' &&
          Number.isInteger(rawResult.round) &&
          rawResult.round >= 1
        ? rawResult.round
        : 1;

  const boardNo = parsed.boardNo ?? params.tableState.boardNo;
  if (typeof boardNo !== 'number' || !Number.isInteger(boardNo) || boardNo < 1) return null;

  const tricks = parsed.tricksWon ?? params.tableState.tricksWon;
  const nsTricks = Number(tricks?.NS);
  const ewTricks = Number(tricks?.EW);
  if (
    !Number.isInteger(nsTricks) ||
    !Number.isInteger(ewTricks) ||
    nsTricks < 0 ||
    ewTricks < 0 ||
    nsTricks + ewTricks !== 13
  ) {
    return null;
  }

  const rawScoreAlt =
    rawResult && typeof rawResult === 'object'
      ? (rawResult.scoreNS ?? rawResult.scoreNs ?? rawResult.nsScore)
      : undefined;
  const scoreNS =
    typeof parsed.scoreNS === 'number' && Number.isFinite(parsed.scoreNS)
      ? parsed.scoreNS
      : typeof rawScoreAlt === 'number' && Number.isFinite(rawScoreAlt)
        ? rawScoreAlt
        : parsed.contract === null
          ? 0
          : null;
  if (scoreNS === null) return null;

  const contract = parsed.contract === null ? 'PASS' : parsed.contract;
  const declarer = parsed.contract === null ? null : (parsed.declarer ?? null);
  const vulnerable = params.tableState.vulnerable ?? parsed.vulnerable ?? 'none';
  const source = parsed.source === 'claim' ? 'claim' : 'tricks';
  const idempotencyKey = `${tableId}:${rawRound}:${boardNo}`;

  const payload: OnlineBoardResultPayload = {
    tableId,
    round: rawRound,
    boardNo,
    contract,
    declarer,
    ...(parsed.doubled === 'X' || parsed.doubled === 'XX' ? { doubled: parsed.doubled } : {}),
    tricksWon: { NS: nsTricks, EW: ewTricks },
    vulnerable,
    scoreNS,
    source,
    idempotencyKey,
  };

  return { payload, auth, idempotencyKey };
}

const MAX_LOG_ENTRIES = 40;
const ERROR_AUTO_DISMISS_MS = 6000;
const PLAYER_SEAT_POLL_INTERVAL_MS = 4000;
const LIVE_TRICK_HOLD_MS = 1800;
const LIVE_AUTO_SINGLETON_DELAY_MS = 400;
const BID_LEVELS = [1, 2, 3, 4, 5, 6, 7] as const;
const BID_SUITS = ['♣', '♦', '♥', '♠', 'SA'] as const;

export type PlayerSeatViewStatus =
  | 'idle'
  | 'loading'
  | 'assigned'
  | 'paused'
  | 'waiting'
  | 'completed'
  | 'error';

export interface LiveCloseNotice {
  code: number;
  reason?: string;
}

export interface LiveBridgeTableProps {
  initialUrlSearch?: string;
  initialUrlHash?: string;
  defaultClientName?: string;
  initialState?: LiveTableState;
  initialConnectionStatus?: ConnectionStatus;
  initialCloseNotice?: LiveCloseNotice | null;
  initialError?: OptionalSeqErrorMessage | null;
  initialDebugOpen?: boolean;
  initialChatOpen?: boolean;
  initialPlayerSeatStatus?: PlayerSeatViewStatus;
  initialPlayerSeatRound?: number | null;
  initialPlayerSeatError?: string | null;
  initialSummaryOpen?: boolean;
  initialSummaryData?: CasualTableSummary | null;
  participantToken?: string;
  tdToken?: string;
  boardResultFetchImpl?: typeof fetch;
  initialBoardResultSyncState?: BoardResultSyncState;
  initialBoardResultSyncError?: string | null;
  initialOpenTdCall?: OnlineTournamentFlag | null;
  arbiterFetchImpl?: typeof fetch;
  onOpenTdCallChange?: (flag: OnlineTournamentFlag | null) => void;
  onExit?: () => void;
  onSwitchPlayer?: () => void;
}

function getDisplaySeatLabel(seat: Seat, lang: 'nl' | 'en' | 'fr'): string {
  if (lang === 'en') {
    if (seat === 'O') return 'E';
    if (seat === 'Z') return 'S';
    return seat;
  }
  if (lang === 'fr') {
    if (seat === 'O') return 'E';
    if (seat === 'Z') return 'S';
    if (seat === 'W') return 'O';
    return seat;
  }
  return seat;
}

function getDisplayCallLabel(call: string, lang: 'nl' | 'en' | 'fr'): string {
  if (lang === 'en') {
    return call
      .replace(/SA$/i, 'NT')
      .replace(/^Pas$/i, 'Pass')
      .replace(/^Dbl$/i, 'X')
      .replace(/^Rdbl$/i, 'XX');
  }
  if (lang === 'fr') {
    return call
      .replace(/^Pas$/i, 'Passe')
      .replace(/^Dbl$/i, 'X')
      .replace(/^Rdbl$/i, 'XX');
  }
  return call
    .replace(/^Dbl$/i, 'X')
    .replace(/^Rdbl$/i, 'XX');
}

function getFriendlyErrorKey(
  code: ExtendedErrorCode
):
  | 'liveTable.foutWrongPhase'
  | 'liveTable.foutNotYourTurn'
  | 'liveTable.foutIllegalCard'
  | 'liveTable.foutForbidden'
  | 'liveTable.foutInvalidToken'
  | 'liveTable.foutSeatTaken'
  | 'liveTable.foutMeekijkenStoelToegewezen'
  | 'liveTable.foutChatDisabled'
  | 'liveTable.foutSpectatorCannotChat'
  | 'liveTable.foutEmptyChatMessage'
  | 'liveTable.foutRateLimited'
  | null {
  switch (code) {
    case 'WRONG_PHASE':
      return 'liveTable.foutWrongPhase';
    case 'NOT_YOUR_TURN':
      return 'liveTable.foutNotYourTurn';
    case 'ILLEGAL_CARD':
      return 'liveTable.foutIllegalCard';
    case 'FORBIDDEN':
      return 'liveTable.foutForbidden';
    case 'INVALID_TOKEN':
    case 'TOKEN_EXPIRED':
    case 'AUTH_FAILED':
    case 'UNAUTHORIZED':
      return 'liveTable.foutInvalidToken';
    case 'SEAT_TAKEN':
      return 'liveTable.foutSeatTaken';
    case 'SPECTATOR_SEAT_ASSIGNED':
      return 'liveTable.foutMeekijkenStoelToegewezen';
    case 'CHAT_DISABLED':
      return 'liveTable.foutChatDisabled';
    case 'SPECTATOR_CANNOT_CHAT':
      return 'liveTable.foutSpectatorCannotChat';
    case 'EMPTY_CHAT_MESSAGE':
      return 'liveTable.foutEmptyChatMessage';
    case 'RATE_LIMITED':
      return 'liveTable.foutRateLimited';
    default:
      return null;
  }
}

const PERSISTENT_ERROR_CODES = new Set<string>([
  'INVALID_TOKEN',
  'TOKEN_EXPIRED',
  'AUTH_FAILED',
  'UNAUTHORIZED',
  'SEAT_TAKEN',
  'SPECTATOR_SEAT_ASSIGNED',
]);

function formatReadyState(readyState: number | null): string {
  switch (readyState) {
    case 0:
      return 'CONNECTING (0)';
    case 1:
      return 'OPEN (1)';
    case 2:
      return 'CLOSING (2)';
    case 3:
      return 'CLOSED (3)';
    default:
      return 'CLOSED (3)';
  }
}

export function LiveBridgeTable({
  initialUrlSearch,
  initialUrlHash,
  defaultClientName = '',
  initialState,
  initialConnectionStatus = 'closed',
  initialCloseNotice = null,
  initialError = null,
  initialDebugOpen,
  initialChatOpen = false,
  initialPlayerSeatStatus,
  initialPlayerSeatRound = null,
  initialPlayerSeatError = null,
  initialSummaryOpen = false,
  initialSummaryData = null,
  participantToken: participantTokenProp,
  tdToken: tdTokenProp,
  boardResultFetchImpl,
  initialBoardResultSyncState = 'idle',
  initialBoardResultSyncError = null,
  initialOpenTdCall = null,
  arbiterFetchImpl,
  onOpenTdCallChange,
  onExit,
  onSwitchPlayer,
}: LiveBridgeTableProps): ReactElement {
  const { t, taal, setTaal } = useTranslation();
  const [playerPrefs, setPlayerPrefs] = useState<PlayerPreferences>(() => getStoredPreferences());

  const [urlParams] = useState(() => {
    const search =
      initialUrlSearch !== undefined
        ? initialUrlSearch
        : typeof window !== 'undefined'
          ? window.location.search
          : '';
    const hash =
      initialUrlHash !== undefined
        ? initialUrlHash
        : typeof window !== 'undefined'
          ? window.location.hash
          : '';
    return leesVerbindingsParamsUitUrl(search, hash);
  });

  const [serverUrl, setServerUrl] = useState<string>(
    () => urlParams.serverUrl || resolveWorkerUrl()
  );
  const [tableId, setTableId] = useState<string>(urlParams.tableId ?? '');
  const [token, setToken] = useState<string>(urlParams.token ?? '');
  const [playerToken] = useState<string>(urlParams.playerToken ?? '');
  const [tournamentId] = useState<string>(urlParams.tournamentId ?? '');
  const [requestedRole, setRequestedRole] = useState<Role | undefined>(urlParams.role);
  const [clientName, setClientName] = useState<string>(
    urlParams.name || defaultClientName || ''
  );

  const isPlayerTokenMode = Boolean(
    tournamentId.trim() &&
      playerToken.trim() &&
      !urlParams.tableId &&
      !urlParams.token
  );
  const [playerSeatStatus, setPlayerSeatStatus] = useState<PlayerSeatViewStatus>(() => {
    if (initialPlayerSeatStatus) return initialPlayerSeatStatus;
    if (isPlayerTokenMode && !initialState) return 'waiting';
    return 'idle';
  });
  const [playerSeatRound, setPlayerSeatRound] = useState<number | null>(initialPlayerSeatRound);
  const [playerSeatError, setPlayerSeatError] = useState<string | null>(initialPlayerSeatError);
  const [isCheckingPlayerSeat, setIsCheckingPlayerSeat] = useState<boolean>(false);
  const [boardResultSyncState, setBoardResultSyncState] = useState<BoardResultSyncState>(
    initialBoardResultSyncState
  );
  const [boardResultSyncError, setBoardResultSyncError] = useState<string | null>(
    initialBoardResultSyncError
  );
  const submittedBoardResultKeysRef = useRef<Set<string>>(new Set());
  const lastBoardResultSubmissionRef = useRef<TournamentBoardResultSubmission | null>(null);
  const [openTdCall, setOpenTdCall] = useState<OnlineTournamentFlag | null>(initialOpenTdCall);
  const [callTdModalOpen, setCallTdModalOpen] = useState<boolean>(false);
  const [callTdBusy, setCallTdBusy] = useState<boolean>(false);
  const [callTdError, setCallTdError] = useState<string | null>(null);
  const [arbiterBusy, setArbiterBusy] = useState<boolean>(false);
  const [arbiterNotice, setArbiterNotice] = useState<{ kind: 'ok' | 'error'; text: string } | null>(
    null
  );
  const dismissedAnnouncementKey = tournamentId.trim()
    ? `mybridge_dismissed_td_announcement_${tournamentId.trim()}`
    : '';
  const [dismissedAnnouncementId, setDismissedAnnouncementId] = useState<string | null>(() => {
    if (!dismissedAnnouncementKey || typeof window === 'undefined') return null;
    try {
      return window.localStorage.getItem(dismissedAnnouncementKey);
    } catch {
      return null;
    }
  });
  const handleDismissAnnouncement = (id: string | undefined): void => {
    const cleanId = id?.trim() ?? '';
    if (!cleanId) return;
    setDismissedAnnouncementId(cleanId);
    if (dismissedAnnouncementKey && typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(dismissedAnnouncementKey, cleanId);
      } catch {
        // opslag kan geblokkeerd zijn
      }
    }
  };

  const debugEnabled = isNetworkDebugEnabled();
  const [isDebugOpen, setIsDebugOpen] = useState<boolean>(
    debugEnabled
      ? initialDebugOpen !== undefined
        ? initialDebugOpen
        : Boolean(urlParams.debug)
      : false
  );
  const [status, setStatus] = useState<ConnectionStatus>(initialConnectionStatus);
  const [wsReadyState, setWsReadyState] = useState<number>(() =>
    initialConnectionStatus === 'open' ? 1 : initialConnectionStatus === 'connecting' ? 0 : 3
  );
  const [closeNotice, setCloseNotice] = useState<LiveCloseNotice | null>(initialCloseNotice);
  const [tableState, setTableState] = useState<LiveTableState>(
    () => initialState ?? createInitialLiveTableState(urlParams.tableId ?? '')
  );
  const [lastError, setLastError] = useState<OptionalSeqErrorMessage | null>(initialError);
  const [messageLog, setMessageLog] = useState<ProtocolLogEntry[]>([]);
  const [alertChecked, setAlertChecked] = useState<boolean>(false);
  const [alertText, setAlertText] = useState<string>('');
  const [selectedBidIndex, setSelectedBidIndex] = useState<number | null>(null);
  const [askQuestionOpen, setAskQuestionOpen] = useState<boolean>(false);
  const [askQuestionText, setAskQuestionText] = useState<string>('');
  const [explainDraftByBid, setExplainDraftByBid] = useState<Record<number, string>>({});
  const [dismissedTrickKey, setDismissedTrickKey] = useState<string | null>(null);
  const [isClaimModalOpen, setIsClaimModalOpen] = useState<boolean>(false);
  const [claimTricks, setClaimTricks] = useState<number>(0);
  const [claimReason, setClaimReason] = useState<string>('');
  const [inviteLinkCopied, setInviteLinkCopied] = useState<boolean>(false);
  const [botActionSeat, setBotActionSeat] = useState<Seat | null>(null);
  const [releaseConfirmSeat, setReleaseConfirmSeat] = useState<Seat | null>(null);
  const [visibilityUpdating, setVisibilityUpdating] = useState<boolean>(false);
  const [leavingTable, setLeavingTable] = useState<boolean>(false);
  const [timeoutTickNow, setTimeoutTickNow] = useState<number>(() => Date.now());
  const [chatOpen, setChatOpen] = useState<boolean>(
    initialChatOpen || Boolean(initialOpenTdCall)
  );
  const [chatDraft, setChatDraft] = useState<string>('');
  const isFullscreenSupported = isFullscreenOndersteund();
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() =>
    typeof document !== 'undefined' ? Boolean(document.fullscreenElement) : false
  );

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const syncFullscreen = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    syncFullscreen();
    document.addEventListener('fullscreenchange', syncFullscreen);
    return () => {
      document.removeEventListener('fullscreenchange', syncFullscreen);
    };
  }, []);

  const handleToggleFullscreen = useCallback(() => {
    if (typeof document === 'undefined') return;
    try {
      if (document.fullscreenElement) {
        const exitRes = document.exitFullscreen?.();
        if (exitRes && typeof exitRes.catch === 'function') {
          exitRes.catch(() => {});
        }
      } else {
        const reqRes = document.documentElement?.requestFullscreen?.();
        if (reqRes && typeof reqRes.catch === 'function') {
          reqRes.catch(() => {});
        }
      }
    } catch {
      // Negeer wanneer de browser fullscreen weigert of niet ondersteunt
    }
  }, []);
  const [lastSeenChatId, setLastSeenChatId] = useState<string | null>(null);
  const [snapshotVersion, setSnapshotVersion] = useState<number>(0);
  const [pbnModalOpen, setPbnModalOpen] = useState<boolean>(false);
  const [pbnOverview, setPbnOverview] = useState<ClubavondOverzicht | null>(null);
  const [pbnLabel, setPbnLabel] = useState<string>('');
  const [pbnSelectedLijn, setPbnSelectedLijn] = useState<string | null>(null);
  const [pbnSelectedPaarId, setPbnSelectedPaarId] = useState<string>('');
  const [pbnBusy, setPbnBusy] = useState<boolean>(false);
  const [summaryModalOpen, setSummaryModalOpen] = useState<boolean>(initialSummaryOpen);
  const [summaryData, setSummaryData] = useState<CasualTableSummary | null>(initialSummaryData);
  const [summaryLoading, setSummaryLoading] = useState<boolean>(false);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const pbnFileInputRef = useRef<HTMLInputElement | null>(null);
  const autoPlayedSingletonKeyRef = useRef<string | null>(null);
  const lastRobotActionKeyRef = useRef<string | null>(null);
  const tableStateRef = useRef<LiveTableState>(tableState);
  tableStateRef.current = tableState;

  const transportRef = useRef<RemoteTableTransport | null>(null);
  const reqCounterRef = useRef<number>(0);
  const autoConnectedRef = useRef<boolean>(false);
  const migratedUrlRef = useRef<boolean>(false);
  const activeSeatBindingRef = useRef<CurrentPlayerSeatSnapshot>({
    round: initialPlayerSeatRound,
    tableId: urlParams.tableId || null,
    status: initialPlayerSeatStatus ?? (isPlayerTokenMode && !initialState ? 'waiting' : 'idle'),
    seat: null,
    tableToken: null,
  });
  const intentionalDisconnectRef = useRef<boolean>(false);
  const lookupInFlightRef = useRef<boolean>(false);
  const lookupSeatRef = useRef<() => Promise<void>>(async () => {});

  const nextReqId = useCallback((): string => {
    reqCounterRef.current += 1;
    return `client-${reqCounterRef.current}`;
  }, []);

  const appendLog = useCallback(
    (entry: ProtocolLogEntry) => {
      if (!debugEnabled) return;
      setMessageLog((prev) => [entry, ...prev].slice(0, MAX_LOG_ENTRIES));
    },
    [debugEnabled]
  );

  const connectWith = useCallback(
    (
      nextServerUrl: string,
      nextTableId: string,
      nextToken: string,
      nextName: string,
      nextTournamentId?: string,
      nextRole?: Role
    ) => {
      const sUrl = nextServerUrl.trim();
      const tId = nextTableId.trim();
      const tok = nextToken.trim();
      const tourId = (nextTournamentId ?? '').trim();
      if (!sUrl || !tId || !tok) return;

      intentionalDisconnectRef.current = true;
      transportRef.current?.disconnect();
      intentionalDisconnectRef.current = false;
      setLastError(null);
      setCloseNotice(null);

      const transport = new RemoteTableTransport({
        onConnectionChange: (nextStatus) => {
          setStatus(nextStatus);
          if (nextStatus === 'open') {
            setCloseNotice(null);
            setWsReadyState(1);
          } else if (nextStatus === 'connecting') {
            setWsReadyState(0);
          } else {
            setWsReadyState(3);
          }
        },
        onReadyStateChange: (nextReadyState) => {
          setWsReadyState(nextReadyState);
        },
        onCloseNotice: (code, reason) => {
          setCloseNotice({ code, reason });
          if (code === CLOSE_CODE_LEFT) {
            intentionalDisconnectRef.current = true;
            if (tableStateRef.current.role !== 'spec') {
              removeCasualSeatToken(tId, tournamentId);
            }
          } else if (code === CLOSE_CODE_TABLE_EXPIRED) {
            removeCasualSeatToken(tId, tournamentId);
          }
          if (
            isPlayerTokenMode &&
            !intentionalDisconnectRef.current &&
            code !== CLOSE_CODE_REPLACED &&
            code !== CLOSE_CODE_LEFT
          ) {
            void lookupSeatRef.current();
          }
        },
        onRoundChanged: (msg) => {
          if (!isPlayerTokenMode) return;
          if (
            msg.tournamentId &&
            tournamentId.trim() &&
            msg.tournamentId !== tournamentId.trim()
          ) {
            return;
          }
          void lookupSeatRef.current();
        },
        onWelcome: (msg) => {
          const rawWelcome = msg as typeof msg & { mySeat?: unknown };
          const assignedRole = rawWelcome.role ?? rawWelcome.mySeat;
          if (
            nextRole === 'spec' &&
            (assignedRole === 'N' ||
              assignedRole === 'O' ||
              assignedRole === 'Z' ||
              assignedRole === 'W')
          ) {
            intentionalDisconnectRef.current = true;
            transport.disconnect();
            setLastError({
              v: 1,
              type: 'error',
              code: 'SPECTATOR_SEAT_ASSIGNED',
              message: '',
            });
            setTableState((prev) => ({
              ...prev,
              role: 'spec',
            }));
            return;
          }
          setTableState((prev) => applyLiveServerMessage(prev, msg));
        },
        onSnapshot: (msg) => {
          lastRobotActionKeyRef.current = null;
          setSnapshotVersion((prev) => prev + 1);
          setTableState((prev) => applyLiveServerMessage(prev, msg));
        },
        onEvent: (msg) => {
          setTableState((prev) => applyLiveServerMessage(prev, msg));
          const rawEventType: string = msg.eventType;
          if (
            isPlayerTokenMode &&
            (rawEventType === 'round_changed' ||
              rawEventType === 'tournament_waiting' ||
              rawEventType === 'tournament_finished')
          ) {
            void lookupSeatRef.current();
          }
        },
        onError: (msg) => {
          if (msg.code === 'INVALID_TOKEN') {
            removeCasualSeatToken(tId, tournamentId);
          }
          if (msg.code === 'NOT_ROBOT_EXECUTOR' || msg.code === 'WRONG_PHASE') {
            lastRobotActionKeyRef.current = null;
          }
          setLastError(msg);
          setTableState((prev) => applyLiveServerMessage(prev, msg));
        },
        onMessageLog: appendLog,
      });

      transportRef.current = transport;
      transport.connect({
        url: sUrl,
        tableId: tId,
        token: tok,
        clientName: nextName.trim() || 'Speler',
        ...(tourId ? { tournamentId: tourId } : {}),
        ...(nextRole ? { role: nextRole } : {}),
      });
    },
    [appendLog, isPlayerTokenMode]
  );

  const handleConnect = useCallback(() => {
    connectWith(serverUrl, tableId, token, clientName, tournamentId, requestedRole);
  }, [connectWith, serverUrl, tableId, token, clientName, tournamentId, requestedRole]);

  const handleReconnect = useCallback(() => {
    if (transportRef.current) {
      setLastError(null);
      setCloseNotice(null);
      transportRef.current.reconnect();
    } else {
      handleConnect();
    }
  }, [handleConnect]);

  const handleDisconnect = useCallback(() => {
    intentionalDisconnectRef.current = true;
    transportRef.current?.disconnect();
  }, []);

  const lookupPlayerSeat = useCallback(async () => {
    if (!isPlayerTokenMode || lookupInFlightRef.current) return;
    const effectiveServerUrl = serverUrl.trim() || resolveWorkerUrl();
    if (!effectiveServerUrl || !tournamentId.trim() || !playerToken.trim()) return;

    lookupInFlightRef.current = true;
    setIsCheckingPlayerSeat(true);
    try {
      const res = await fetchPlayerSeat({
        workerUrl: effectiveServerUrl,
        tournamentId: tournamentId.trim(),
        playerToken: playerToken.trim(),
      });
      if (!res.ok) {
        setPlayerSeatStatus('error');
        setPlayerSeatError(res.errorMessage || res.errorCode);
        return;
      }

      const seatInfo = res.seat;
      setPlayerSeatError(null);
      const prev = activeSeatBindingRef.current;
      const changed = hasPlayerSeatChanged(prev, seatInfo);

      if (!changed) {
        return;
      }

      setPlayerSeatRound(seatInfo.round);

      if (
        (seatInfo.status === 'assigned' || seatInfo.status === 'paused') &&
        seatInfo.tableId &&
        seatInfo.seat &&
        seatInfo.tableToken
      ) {
        const effectiveName = urlParams.name || seatInfo.name || defaultClientName || '';
        const switchingTableOrRound =
          prev.tableId !== seatInfo.tableId || prev.round !== seatInfo.round;
        activeSeatBindingRef.current = {
          round: seatInfo.round,
          tableId: seatInfo.tableId,
          status: seatInfo.status,
          seat: seatInfo.seat,
          tableToken: seatInfo.tableToken,
        };
        setTableId(seatInfo.tableId);
        setToken(seatInfo.tableToken);
        setRequestedRole(seatInfo.seat);
        if (effectiveName) {
          setClientName(effectiveName);
        }
        if (switchingTableOrRound) {
          setTableState(createInitialLiveTableState(seatInfo.tableId));
        }
        setPlayerSeatStatus(seatInfo.status);

        connectWith(
          effectiveServerUrl,
          seatInfo.tableId,
          seatInfo.tableToken,
          effectiveName,
          tournamentId.trim(),
          seatInfo.seat
        );
        return;
      }

      if (seatInfo.status === 'completed') {
        activeSeatBindingRef.current = {
          round: seatInfo.round,
          tableId: null,
          status: 'completed',
          seat: null,
          tableToken: null,
        };
        intentionalDisconnectRef.current = true;
        transportRef.current?.disconnect();
        setPlayerSeatStatus('completed');
        return;
      }

      // status === 'waiting' (bijv. stilzit of vóór ronde 1)
      activeSeatBindingRef.current = {
        round: seatInfo.round,
        tableId: null,
        status: 'waiting',
        seat: null,
        tableToken: null,
      };
      intentionalDisconnectRef.current = true;
      transportRef.current?.disconnect();
      setTableId('');
      setToken('');
      setPlayerSeatStatus('waiting');
    } finally {
      lookupInFlightRef.current = false;
      setIsCheckingPlayerSeat(false);
    }
  }, [
    connectWith,
    defaultClientName,
    isPlayerTokenMode,
    playerToken,
    serverUrl,
    tournamentId,
    urlParams.name,
  ]);

  useEffect(() => {
    lookupSeatRef.current = lookupPlayerSeat;
  }, [lookupPlayerSeat]);

  // Eenmalig verplaatsen van legacy ?-tokens naar # zonder reconnect of 4001 REPLACED-loop.
  useEffect(() => {
    if (migratedUrlRef.current) return;
    if (typeof window === 'undefined' || !window.history?.replaceState) return;
    const rawSearch = initialUrlSearch !== undefined ? initialUrlSearch : window.location.search;
    const rawHash = initialUrlHash !== undefined ? initialUrlHash : window.location.hash;
    if (!heeftDeprecatedQueryToken(rawSearch, rawHash)) return;
    migratedUrlRef.current = true;
    const cleanedUrl = migreerLegacyQueryTokensNaarHash(window.location.href);
    if (!cleanedUrl) return;
    try {
      window.history.replaceState(window.history.state, '', cleanedUrl);
    } catch {
      // Negeer in sandboxed webviews waar replaceState geblokkeerd is.
    }
  }, [initialUrlHash, initialUrlSearch]);

  // Publieke tafelinfo ophalen bij openen/herverbinden (GET /tables/:tableId/info)
  useEffect(() => {
    if (initialState || initialPlayerSeatStatus) return;
    const effectiveServerUrl = serverUrl.trim() || resolveWorkerUrl();
    const activeTableId = (tableId || urlParams.tableId || '').trim();
    if (!effectiveServerUrl || !activeTableId) return;
    let cancelled = false;
    const tid = tournamentId.trim();
    const resolvedParticipantToken =
      participantTokenProp?.trim() ||
      (tid ? (getStoredParticipantToken(tid)?.trim() ?? '') : '') ||
      playerToken.trim();
    void fetchLiveTableInfo(activeTableId, {
      workerUrl: effectiveServerUrl,
      ...(resolvedParticipantToken ? { participantToken: resolvedParticipantToken } : {}),
    }).then((res) => {
      if (cancelled || !res.ok) return;
      setTableState((prev) => applyLiveTableInfo(prev, res.info));
    });
    return () => {
      cancelled = true;
    };
  }, [
    initialPlayerSeatStatus,
    initialState,
    participantTokenProp,
    playerToken,
    serverUrl,
    tableId,
    tournamentId,
    urlParams.tableId,
  ]);

  // Automatisch verbinden bij openen via URL-parameters (tafel-token of vaste playerToken)
  useEffect(() => {
    if (autoConnectedRef.current || initialState || initialPlayerSeatStatus) return;
    const effectiveServerUrl = urlParams.serverUrl || resolveWorkerUrl();
    if (isPlayerTokenMode && effectiveServerUrl) {
      autoConnectedRef.current = true;
      void lookupPlayerSeat();
      return () => {
        intentionalDisconnectRef.current = true;
        transportRef.current?.disconnect();
        transportRef.current = null;
      };
    }
    if (effectiveServerUrl && urlParams.tableId && urlParams.token) {
      autoConnectedRef.current = true;
      connectWith(
        effectiveServerUrl,
        urlParams.tableId,
        urlParams.token,
        urlParams.name || defaultClientName || '',
        urlParams.tournamentId,
        urlParams.role
      );
    } else if (effectiveServerUrl && urlParams.tableId && urlParams.role === 'spec') {
      // TD "Ga naar tafel" opent zonder tdk_-token in de URL; haal veilig een spec-token op via POST /tables/:id/join.
      autoConnectedRef.current = true;
      let cancelled = false;
      const fullTableId = normalizeFullTournamentTableId(
        urlParams.tournamentId ?? '',
        urlParams.tableId
      );
      const specTdToken = (() => {
        const propTok = tdTokenProp?.trim() ?? '';
        if (isTournamentTdToken(propTok)) return propTok;
        const tid = urlParams.tournamentId?.trim() ?? '';
        if (!tid) return '';
        const stored = getStoredTdToken(tid)?.trim() ?? '';
        return isTournamentTdToken(stored) ? stored : '';
      })();
      void joinCasualTable(
        fullTableId,
        {
          seat: 'spec',
          name: urlParams.name || defaultClientName || 'TD',
          ...(urlParams.tournamentId ? { tournamentId: urlParams.tournamentId } : {}),
        },
        {
          workerUrl: effectiveServerUrl,
          ...(specTdToken ? { tdToken: specTdToken } : {}),
        }
      ).then((res) => {
        if (cancelled) return;
        if (!res.ok) {
          setArbiterNotice({
            kind: 'error',
            text: `Kon niet als TD met tafel verbinden (${res.status ?? ''} ${res.errorCode})`.trim(),
          });
          return;
        }
        setTableId(res.tableId);
        setToken(res.token);
        connectWith(
          effectiveServerUrl,
          res.tableId,
          res.token,
          urlParams.name || defaultClientName || 'TD',
          urlParams.tournamentId,
          'spec'
        );
      });
      return () => {
        cancelled = true;
        intentionalDisconnectRef.current = true;
        transportRef.current?.disconnect();
        transportRef.current = null;
      };
    }
    return () => {
      intentionalDisconnectRef.current = true;
      transportRef.current?.disconnect();
      transportRef.current = null;
    };
  }, [
    connectWith,
    defaultClientName,
    initialPlayerSeatStatus,
    initialState,
    isPlayerTokenMode,
    lookupPlayerSeat,
    urlParams,
  ]);

  // Periodiek pollen van /player-seat tijdens wachten of na afloop van een bord (automatisch doorschuiven)
  useEffect(() => {
    if (!isPlayerTokenMode || initialPlayerSeatStatus) return;
    if (!serverUrl.trim()) return;
    const shouldPoll =
      playerSeatStatus === 'waiting' || tableState.phase === 'BOARD_FINISHED';
    if (!shouldPoll) return;
    const timer = setInterval(() => {
      void lookupPlayerSeat();
    }, PLAYER_SEAT_POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [
    initialPlayerSeatStatus,
    isPlayerTokenMode,
    lookupPlayerSeat,
    playerSeatStatus,
    serverUrl,
    tableState.phase,
  ]);

  // Tijdelijke foutmelding automatisch verbergen (behalve auth-/stoelweigering)
  useEffect(() => {
    if (!lastError || PERSISTENT_ERROR_CODES.has(lastError.code)) return;
    const timer = setTimeout(() => setLastError(null), ERROR_AUTO_DISMISS_MS);
    return () => clearTimeout(timer);
  }, [lastError]);

  // Synchroniseer spelervoorkeuren (kaartsortering & taal) zodra ze wijzigen
  useEffect(() => {
    return registreerVoorkeurListener((nextPrefs) => {
      setPlayerPrefs(nextPrefs);
    });
  }, []);

  // Pas opgeslagen taalvoorkeur toe bij openen in de browser (zonder SSR-taal te overschrijven)
  useEffect(() => {
    const opgeslagenTaal = getOpgeslagenTaalVoorkeur();
    if (opgeslagenTaal === 'nl' || opgeslagenTaal === 'en' || opgeslagenTaal === 'fr') {
      if (opgeslagenTaal !== taal) {
        setTaal(opgeslagenTaal);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLanguageChange = useCallback(
    (nextLang: 'nl' | 'en' | 'fr') => {
      setTaal(nextLang);
      const latest = getStoredPreferences();
      savePreferences({ ...latest, taal: nextLang });
      setPlayerPrefs((prev) => ({ ...prev, taal: nextLang }));
    },
    [setTaal]
  );

  const handleToggleAutoSingleton = useCallback((checked: boolean) => {
    const latest = getStoredPreferences();
    savePreferences({ ...latest, speelSingletonAutomatisch: checked });
    setPlayerPrefs((prev) => ({ ...prev, speelSingletonAutomatisch: checked }));
  }, []);

  const isPaused = tableState.phase === 'PAUSED';
  const isPlayer = tableState.role !== null && tableState.role !== 'spec';
  const actingSeatForTurn = getActingSeatForTurn(tableState);
  const isActingForRobot = isActingAsRobotExecutor(tableState);
  const actingSeatParam = isActingForRobot && actingSeatForTurn ? actingSeatForTurn : undefined;
  const isMyTurn = isPlayer && tableState.turn === tableState.role;
  const isBiddingPhase = tableState.phase === 'BIDDING';
  const isPlayPhase = tableState.phase === 'PLAYING' || tableState.phase === 'OPENING_LEAD';
  const isWaitingForBoard =
    tableState.phase === 'WAITING_FOR_PLAYERS' || tableState.phase === 'READY_FOR_BOARD';
  const showDummyPanel = shouldShowDummyPanel(tableState);
  const showDeclarerHand = shouldShowDeclarerHandToDummy(tableState);
  const remainingTricks = getRemainingTricks(tableState);
  const canClaimNow = !isPaused && canSubmitClaim(tableState);
  const canRespondClaimNow = canRespondToClaim(tableState);
  const autoSingletonEnabled = Boolean(playerPrefs.speelSingletonAutomatisch);

  const canStartBoard = !isPaused && status === 'open' && tableState.role !== 'spec';
  const canBidNow = !isPaused && isBiddingPhase && (isMyTurn || isActingForRobot);
  const canPlayOwnHand = canPlayOwnHandCards(tableState);
  const canPlayDummy = canPlayDummyCards(tableState);
  const canPlayDeclarerHand = canPlayDeclarerHandCards(tableState);
  const isManagedByTournament =
    tableState.managedByTournament === true ||
    Boolean(tournamentId.trim()) ||
    Boolean(participantTokenProp?.trim()) ||
    isPlayerTokenMode;
  const effectiveTdArbiterToken = useMemo(() => {
    const propTok = tdTokenProp?.trim() ?? '';
    if (isTournamentTdToken(propTok)) return propTok;
    const tid = tournamentId.trim();
    if (!tid) return '';
    const storedTok = getStoredTdToken(tid)?.trim() ?? '';
    return isTournamentTdToken(storedTok) ? storedTok : '';
  }, [tdTokenProp, tournamentId]);
  const isTdArbiterMode = isManagedByTournament && Boolean(effectiveTdArbiterToken);
  const totalPlayedCards =
    tableState.trick.length + (tableState.tricksWon.NS + tableState.tricksWon.EW) * 4;
  const canUndoFromPassedOut =
    tableState.phase === 'BOARD_FINISHED' &&
    tableState.auction.length >= 4 &&
    !tableState.declarer &&
    totalPlayedCards === 0;
  const canUndoFromOpeningLead =
    tableState.phase === 'OPENING_LEAD' &&
    tableState.auction.length >= 1 &&
    totalPlayedCards === 0;
  const canUndoBid =
    isTdArbiterMode &&
    !arbiterBusy &&
    ((isBiddingPhase && tableState.auction.length >= 1) ||
      canUndoFromOpeningLead ||
      canUndoFromPassedOut);
  const canUndoCard =
    isTdArbiterMode &&
    !arbiterBusy &&
    (isPlayPhase || tableState.phase === 'BOARD_FINISHED') &&
    totalPlayedCards >= 1;
  const effectiveOpenTdCall = useMemo<OnlineTournamentFlag | null>(() => {
    if (openTdCall) return openTdCall;
    if (tableState.tdCall && tableState.tdCall.status === 'ACTIVE') {
      return {
        flagId: tableState.tdCall.id,
        tableId: tableState.tableId || tableId,
        boardNo: tableState.tdCall.board,
        reason: tableState.tdCall.note
          ? `${tableState.tdCall.reason}: ${tableState.tdCall.note}`
          : tableState.tdCall.reason,
        status: 'OPEN',
        createdAt: tableState.tdCall.createdAt,
      };
    }
    return null;
  }, [openTdCall, tableId, tableState.tableId, tableState.tdCall]);
  const canResolveTdCall = isTdArbiterMode && Boolean(effectiveOpenTdCall) && !arbiterBusy;

  const updateOpenTdCall = useCallback(
    (next: OnlineTournamentFlag | null) => {
      setOpenTdCall(next);
      onOpenTdCallChange?.(next);
    },
    [onOpenTdCallChange]
  );

  const handleCallTdSubmit = useCallback(
    async (payload: { reasonCode: string; reasonLabel: string; note: string }): Promise<void> => {
      const tid = tournamentId.trim();
      const activeTableId = (tableState.tableId || tableId).trim();
      if (!tid || !activeTableId) {
        setCallTdError(t('liveTable.roepTdFoutAlgemeen'));
        return;
      }
      setCallTdBusy(true);
      setCallTdError(null);
      try {
        const participantTok =
          participantTokenProp?.trim() ||
          getStoredParticipantToken(tid)?.trim() ||
          playerToken.trim();
        const created = await callTournamentDirector(
          tid,
          {
            tableId: activeTableId,
            ...(typeof tableState.boardNo === 'number' && tableState.boardNo > 0
              ? { boardNo: tableState.boardNo }
              : {}),
            reason: payload.reasonLabel,
            ...(payload.note ? { note: payload.note } : {}),
          },
          effectiveTdArbiterToken
            ? { tdToken: effectiveTdArbiterToken }
            : { participantToken: participantTok },
          {
            workerUrl: serverUrl.trim() || resolveWorkerUrl(),
            ...(arbiterFetchImpl ?? boardResultFetchImpl
              ? { fetchImpl: arbiterFetchImpl ?? boardResultFetchImpl }
              : {}),
          }
        );
        updateOpenTdCall(created);
        setCallTdModalOpen(false);
      } catch (err) {
        setCallTdError(
          err instanceof Error && err.message.trim()
            ? err.message
            : t('liveTable.roepTdFoutAlgemeen')
        );
      } finally {
        setCallTdBusy(false);
      }
    },
    [
      arbiterFetchImpl,
      boardResultFetchImpl,
      effectiveTdArbiterToken,
      participantTokenProp,
      playerToken,
      serverUrl,
      t,
      tableId,
      tableState.boardNo,
      tableState.tableId,
      tournamentId,
      updateOpenTdCall,
    ]
  );

  const formatArbiterError = useCallback(
    (err: unknown): string => {
      const base = t('liveTable.arbiterActieFout');
      if (err instanceof OnlineTournamentApiError) {
        const statusPart = typeof err.status === 'number' && err.status > 0 ? `${err.status} ` : '';
        const detail = err.code && err.code !== 'HTTP_ERROR' ? err.code : err.message;
        if (detail) {
          return `${base} (${statusPart}${detail})`;
        }
      }
      if (err instanceof Error && err.message.trim()) {
        return `${base} (${err.message.trim()})`;
      }
      return base;
    },
    [t]
  );

  const handleArbiterUndoBid = useCallback(async (): Promise<void> => {
    const tid = tournamentId.trim();
    const activeTableId = (tableState.tableId || tableId).trim();
    if (!canUndoBid || !tid || !activeTableId) return;
    setArbiterBusy(true);
    setArbiterNotice(null);
    try {
      await undoOnlineTableBid(tid, activeTableId, effectiveTdArbiterToken, {
        workerUrl: serverUrl.trim() || resolveWorkerUrl(),
        ...(arbiterFetchImpl ?? boardResultFetchImpl
          ? { fetchImpl: arbiterFetchImpl ?? boardResultFetchImpl }
          : {}),
      });
      setArbiterNotice({ kind: 'ok', text: t('liveTable.arbiterActieGeslaagd') });
    } catch (err) {
      setArbiterNotice({ kind: 'error', text: formatArbiterError(err) });
    } finally {
      setArbiterBusy(false);
    }
  }, [
    arbiterFetchImpl,
    boardResultFetchImpl,
    canUndoBid,
    effectiveTdArbiterToken,
    formatArbiterError,
    serverUrl,
    t,
    tableId,
    tableState.tableId,
    tournamentId,
  ]);

  const handleArbiterUndoCard = useCallback(async (): Promise<void> => {
    const tid = tournamentId.trim();
    const activeTableId = (tableState.tableId || tableId).trim();
    if (!canUndoCard || !tid || !activeTableId) return;
    setArbiterBusy(true);
    setArbiterNotice(null);
    try {
      await undoOnlineTableCard(tid, activeTableId, effectiveTdArbiterToken, {
        workerUrl: serverUrl.trim() || resolveWorkerUrl(),
        ...(arbiterFetchImpl ?? boardResultFetchImpl
          ? { fetchImpl: arbiterFetchImpl ?? boardResultFetchImpl }
          : {}),
      });
      setArbiterNotice({ kind: 'ok', text: t('liveTable.arbiterActieGeslaagd') });
    } catch (err) {
      setArbiterNotice({ kind: 'error', text: formatArbiterError(err) });
    } finally {
      setArbiterBusy(false);
    }
  }, [
    arbiterFetchImpl,
    boardResultFetchImpl,
    canUndoCard,
    effectiveTdArbiterToken,
    formatArbiterError,
    serverUrl,
    t,
    tableId,
    tableState.tableId,
    tournamentId,
  ]);

  const handleArbiterResolveCall = useCallback(async (): Promise<void> => {
    const tid = tournamentId.trim();
    const activeTableId = (tableState.tableId || tableId).trim();
    if (!canResolveTdCall || !effectiveOpenTdCall || !tid || !activeTableId) return;
    setArbiterBusy(true);
    setArbiterNotice(null);
    try {
      await resolveOnlineTableTdCall(
        tid,
        activeTableId,
        effectiveTdArbiterToken,
        { flagId: effectiveOpenTdCall.flagId },
        {
          workerUrl: serverUrl.trim() || resolveWorkerUrl(),
          ...(arbiterFetchImpl ?? boardResultFetchImpl
            ? { fetchImpl: arbiterFetchImpl ?? boardResultFetchImpl }
            : {}),
        }
      );
      updateOpenTdCall(null);
      setArbiterNotice({ kind: 'ok', text: t('liveTable.arbiterActieGeslaagd') });
    } catch (err) {
      setArbiterNotice({ kind: 'error', text: formatArbiterError(err) });
    } finally {
      setArbiterBusy(false);
    }
  }, [
    arbiterFetchImpl,
    boardResultFetchImpl,
    canResolveTdCall,
    effectiveOpenTdCall,
    effectiveTdArbiterToken,
    formatArbiterError,
    serverUrl,
    t,
    tableId,
    tableState.tableId,
    tournamentId,
    updateOpenTdCall,
  ]);
  const canManageCasualBots =
    !isManagedByTournament &&
    isPlayer &&
    requestedRole !== 'spec' &&
    Boolean(token.trim()) &&
    Boolean((tableId || tableState.tableId).trim()) &&
    Boolean(serverUrl.trim());
  const canToggleVisibility =
    !isManagedByTournament &&
    isPlayer &&
    requestedRole !== 'spec' &&
    typeof tableState.isOpen === 'boolean' &&
    Boolean((tableId || tableState.tableId).trim()) &&
    Boolean(serverUrl.trim() || resolveWorkerUrl()) &&
    Boolean(token.trim());
  const mySeatInfo =
    isPlayer && tableState.role && tableState.role !== 'spec'
      ? tableState.seats.find((s) => s.seat === tableState.role)
      : undefined;
  const isCallerConnected =
    status === 'open' && (!mySeatInfo || mySeatInfo.connected !== false);
  const canReleaseDisconnectedSeat = canManageCasualBots && isCallerConnected;
  const canManageCasualPbn =
    !isManagedByTournament &&
    isPlayer &&
    requestedRole !== 'spec' &&
    Boolean((tableId || tableState.tableId).trim()) &&
    Boolean(token.trim());
  const canViewCasualSummary =
    !isManagedByTournament &&
    (isPlayer || tableState.role === 'spec') &&
    Boolean((tableId || tableState.tableId).trim()) &&
    Boolean(token.trim());

  const handleOpenSummary = async () => {
    const activeTableId = (tableState.tableId || tableId).trim();
    const effectiveServerUrl = serverUrl.trim() || resolveWorkerUrl();
    const seatToken = token.trim();
    if (!canViewCasualSummary || !activeTableId || !effectiveServerUrl || !seatToken) return;
    setSummaryModalOpen(true);
    setSummaryLoading(true);
    setSummaryError(null);
    try {
      const res = await fetchCasualTableSummary(activeTableId, seatToken, {
        workerUrl: effectiveServerUrl,
      });
      if (!res.ok) {
        setSummaryError(t('liveTable.overzichtFoutAlgemeen'));
        return;
      }
      setSummaryData(res.summary);
    } finally {
      setSummaryLoading(false);
    }
  };

  const handleStartBoard = () => {
    if (!canStartBoard) return;
    setLastError(null);
    transportRef.current?.startMockBoard(nextReqId());
  };

  const resolvePbnErrorMessage = (errorCode: string): string => {
    if (errorCode === 'INVALID_PBN') return t('liveTable.pbnFoutInvalid');
    if (errorCode === 'SPECTATOR_FORBIDDEN') return t('liveTable.pbnFoutSpectatorForbidden');
    if (errorCode === 'TOURNAMENT_TABLE_FORBIDDEN') return t('liveTable.pbnFoutTournamentForbidden');
    return t('liveTable.pbnFoutAlgemeen');
  };

  const handlePbnFileChange = async (file: File | null) => {
    if (!file || !canManageCasualPbn) return;
    setLastError(null);
    try {
      const text = await file.text();
      const baseTitle = file.name.replace(/\.pbn$/i, '').trim() || 'Clubzitting';
      const tournament = createHistoricalTournamentFromPbn(text, 'casual-pbn', baseTitle);
      const overview = extraheerClubavondOverzicht(tournament);
      if (overview.paren.length === 0) {
        throw new Error('NO_PAIRS');
      }
      const initialLijn = overview.lijnen.length > 0 ? overview.lijnen[0] : null;
      const visiblePairs = filterClubavondParenOpLijn(overview.paren, initialLijn);
      setPbnLabel(tournament.title || baseTitle);
      setPbnOverview(overview);
      setPbnSelectedLijn(initialLijn);
      setPbnSelectedPaarId(visiblePairs[0]?.id ?? overview.paren[0].id);
      setPbnModalOpen(true);
    } catch {
      setLastError({
        v: 1,
        type: 'error',
        code: 'FORBIDDEN',
        message: t('liveTable.pbnFoutInvalid'),
      });
    } finally {
      if (pbnFileInputRef.current) {
        pbnFileInputRef.current.value = '';
      }
    }
  };

  const handleConfirmPbnUpload = async () => {
    const activeTableId = (tableState.tableId || tableId).trim();
    const effectiveServerUrl = serverUrl.trim() || resolveWorkerUrl();
    const seatToken = token.trim();
    if (!canManageCasualPbn || !pbnOverview || !activeTableId || !effectiveServerUrl || !seatToken || pbnBusy) {
      return;
    }
    const visiblePairs = filterClubavondParenOpLijn(pbnOverview.paren, pbnSelectedLijn);
    const chosenPair =
      visiblePairs.find((p) => p.id === pbnSelectedPaarId) ??
      pbnOverview.paren.find((p) => p.id === pbnSelectedPaarId) ??
      visiblePairs[0];
    if (!chosenPair || chosenPair.borden.length === 0) {
      setLastError({
        v: 1,
        type: 'error',
        code: 'FORBIDDEN',
        message: t('liveTable.pbnFoutInvalid'),
      });
      return;
    }
    setPbnBusy(true);
    setLastError(null);
    try {
      const boards = buildRotatedPbnBoardsForPair(chosenPair);
      const res = await uploadCasualTablePbn(
        activeTableId,
        { label: pbnLabel, boards },
        seatToken,
        { workerUrl: effectiveServerUrl }
      );
      if (!res.ok) {
        setLastError({
          v: 1,
          type: 'error',
          code: res.status === 401 ? 'INVALID_TOKEN' : 'FORBIDDEN',
          message: resolvePbnErrorMessage(res.errorCode),
        });
        return;
      }
      if (res.pbnMeta) {
        setTableState((prev) => ({ ...prev, pbnMeta: res.pbnMeta }));
      }
      setPbnModalOpen(false);
      setPbnOverview(null);
    } finally {
      setPbnBusy(false);
    }
  };

  const handleClearPbn = async () => {
    const activeTableId = (tableState.tableId || tableId).trim();
    const effectiveServerUrl = serverUrl.trim() || resolveWorkerUrl();
    const seatToken = token.trim();
    if (!canManageCasualPbn || !activeTableId || !effectiveServerUrl || !seatToken || pbnBusy) {
      return;
    }
    setPbnBusy(true);
    setLastError(null);
    try {
      const res = await clearCasualTablePbn(activeTableId, seatToken, {
        workerUrl: effectiveServerUrl,
      });
      if (!res.ok) {
        setLastError({
          v: 1,
          type: 'error',
          code: res.status === 401 ? 'INVALID_TOKEN' : 'FORBIDDEN',
          message: resolvePbnErrorMessage(res.errorCode),
        });
        return;
      }
      setTableState((prev) => ({ ...prev, pbnMeta: null }));
    } finally {
      setPbnBusy(false);
    }
  };

  const handleJumpToPbnBoard = (boardIndex: number) => {
    const meta = tableState.pbnMeta;
    if (!meta || !canStartBoard || !canManageCasualPbn) return;
    if (boardIndex < 0 || boardIndex >= meta.totalBoards) return;
    const targetBoardNo = meta.boardNumbers[boardIndex];
    setLastError(null);
    transportRef.current?.startMockBoard(nextReqId(), {
      boardIndex,
      ...(typeof targetBoardNo === 'number' ? { boardNo: targetBoardNo } : {}),
    });
  };

  const handleAddBot = async (seat: Seat) => {
    const activeTableId = (tableState.tableId || tableId).trim();
    const effectiveServerUrl = serverUrl.trim() || resolveWorkerUrl();
    const seatToken = token.trim();
    if (!canManageCasualBots || !activeTableId || !effectiveServerUrl || !seatToken || botActionSeat) return;
    setBotActionSeat(seat);
    setLastError(null);
    try {
      const displaySeat = getDisplaySeatLabel(seat, taal);
      const res = await addCasualSeatRobot(activeTableId, seat, `Bot ${displaySeat}`, {
        workerUrl: effectiveServerUrl,
        seatToken,
      });
      if (!res.ok) {
        const isUnauthorized = res.status === 401 || res.errorCode === 'UNAUTHORIZED';
        const isOccupied = res.status === 409 || res.errorCode === 'SEAT_OCCUPIED';
        setLastError({
          v: 1,
          type: 'error',
          code: isUnauthorized ? 'INVALID_TOKEN' : 'FORBIDDEN',
          message: isUnauthorized
            ? t('liveTable.botActieFoutGeenRechten')
            : isOccupied
              ? t('liveTable.botActieFoutBezet')
              : t('liveTable.botActieFoutAlgemeen'),
        });
        return;
      }
      setTableState((prev) => applyRobotSeatUpdate(prev, res.update));
    } finally {
      setBotActionSeat(null);
    }
  };

  const handleRemoveBot = async (seat: Seat) => {
    const activeTableId = (tableState.tableId || tableId).trim();
    const effectiveServerUrl = serverUrl.trim() || resolveWorkerUrl();
    const seatToken = token.trim();
    if (!canManageCasualBots || !activeTableId || !effectiveServerUrl || !seatToken || botActionSeat) return;
    setBotActionSeat(seat);
    setLastError(null);
    try {
      const res = await removeCasualSeatRobot(activeTableId, seat, {
        workerUrl: effectiveServerUrl,
        seatToken,
      });
      if (!res.ok) {
        const isUnauthorized = res.status === 401 || res.errorCode === 'UNAUTHORIZED';
        setLastError({
          v: 1,
          type: 'error',
          code: isUnauthorized ? 'INVALID_TOKEN' : 'FORBIDDEN',
          message: isUnauthorized
            ? t('liveTable.botActieFoutGeenRechten')
            : t('liveTable.botActieFoutAlgemeen'),
        });
        return;
      }
      setTableState((prev) => applyRobotSeatUpdate(prev, res.update));
    } finally {
      setBotActionSeat(null);
    }
  };

  const handleReleaseSeat = async (seat: Seat) => {
    const activeTableId = (tableState.tableId || tableId).trim();
    const effectiveServerUrl = serverUrl.trim() || resolveWorkerUrl();
    const seatToken = token.trim();
    setReleaseConfirmSeat(null);
    if (
      !canReleaseDisconnectedSeat ||
      !activeTableId ||
      !effectiveServerUrl ||
      !seatToken ||
      botActionSeat
    ) {
      return;
    }
    setBotActionSeat(seat);
    setLastError(null);
    try {
      const res = await releaseCasualSeat(activeTableId, seat, seatToken, {
        workerUrl: effectiveServerUrl,
      });
      if (!res.ok) {
        let message: string;
        if (res.errorCode === 'INVALID_TOKEN' || res.status === 401) {
          message = t('liveTable.releaseFoutInvalidToken');
        } else if (res.errorCode === 'SPECTATOR_FORBIDDEN') {
          message = t('liveTable.releaseFoutSpectatorForbidden');
        } else if (res.errorCode === 'TOURNAMENT_TABLE_FORBIDDEN') {
          message = t('liveTable.releaseFoutTournamentForbidden');
        } else if (res.errorCode === 'CALLER_NOT_CONNECTED') {
          message = t('liveTable.releaseFoutCallerNotConnected');
        } else if (res.errorCode === 'CANNOT_RELEASE_SELF') {
          message = t('liveTable.releaseFoutCannotReleaseSelf');
        } else if (res.errorCode === 'SEAT_NOT_OCCUPIED') {
          message = t('liveTable.releaseFoutSeatNotOccupied');
        } else if (res.errorCode === 'SEAT_STILL_CONNECTED' || res.status === 409) {
          message = t('liveTable.releaseFoutSeatStillConnected');
        } else {
          message = t('liveTable.releaseFoutAlgemeen');
        }
        setLastError({
          v: 1,
          type: 'error',
          code: res.status === 401 ? 'INVALID_TOKEN' : 'FORBIDDEN',
          message,
        });
        return;
      }
      if (res.update) {
        setTableState((prev) => applyRobotSeatUpdate(prev, res.update!));
      }
    } finally {
      setBotActionSeat(null);
    }
  };

  const handleToggleVisibility = async () => {
    const activeTableId = (tableState.tableId || tableId).trim();
    const effectiveServerUrl = serverUrl.trim() || resolveWorkerUrl();
    const seatToken = token.trim();
    if (
      !canToggleVisibility ||
      !activeTableId ||
      !effectiveServerUrl ||
      !seatToken ||
      visibilityUpdating ||
      typeof tableState.isOpen !== 'boolean'
    ) {
      return;
    }
    const nextIsOpen = !tableState.isOpen;
    setVisibilityUpdating(true);
    setLastError(null);
    try {
      const res = await updateCasualTableVisibility(activeTableId, nextIsOpen, seatToken, {
        workerUrl: effectiveServerUrl,
      });
      if (!res.ok) {
        let message: string;
        if (res.status === 400 || res.errorCode === 'INVALID_IS_OPEN') {
          message = t('liveTable.zichtbaarheidFoutOngeldig');
        } else if (res.status === 401 || res.errorCode === 'UNAUTHORIZED') {
          message = t('liveTable.zichtbaarheidFoutGeenRechten');
        } else if (
          res.status === 403 ||
          res.errorCode === 'TOURNAMENT_TABLE_FORBIDDEN' ||
          res.errorCode === 'FORBIDDEN'
        ) {
          message = t('liveTable.zichtbaarheidFoutToernooi');
        } else if (
          res.status === 404 ||
          res.errorCode === 'NOT_FOUND' ||
          res.errorCode === 'TABLE_NOT_FOUND'
        ) {
          message = t('liveTable.zichtbaarheidFoutNietGevonden');
        } else {
          message = t('liveTable.zichtbaarheidFoutAlgemeen');
        }
        setLastError({
          v: 1,
          type: 'error',
          code: res.status === 401 ? 'INVALID_TOKEN' : 'FORBIDDEN',
          message,
        });
        return;
      }
      setTableState((prev) => applyTableVisibilityUpdate(prev, res.update));
    } finally {
      setVisibilityUpdating(false);
    }
  };

  useEffect(() => {
    if (!tableState.timeoutWarning) return;
    setTimeoutTickNow(Date.now());
    const id = window.setInterval(() => setTimeoutTickNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [tableState.timeoutWarning]);

  const handleLeaveTable = async () => {
    const activeTableId = (tableState.tableId || tableId).trim();
    const effectiveServerUrl = serverUrl.trim() || resolveWorkerUrl();
    const seatToken = token.trim();
    if (
      isManagedByTournament ||
      !activeTableId ||
      !effectiveServerUrl ||
      !seatToken ||
      leavingTable
    ) {
      return;
    }
    setLeavingTable(true);
    setLastError(null);
    try {
      const res = await leaveCasualTable(activeTableId, seatToken, {
        workerUrl: effectiveServerUrl,
      });
      if (!res.ok) {
        setLastError({
          v: 1,
          type: 'error',
          code: res.status === 401 ? 'INVALID_TOKEN' : 'FORBIDDEN',
          message: t('liveTable.stoelVerlatenFout'),
        });
        return;
      }
      intentionalDisconnectRef.current = true;
      transportRef.current?.disconnect();
      setCloseNotice({ code: CLOSE_CODE_LEFT, reason: 'LEFT' });
      onExit?.();
    } finally {
      setLeavingTable(false);
    }
  };

  const handleBid = (call: string) => {
    if (!canBidNow) return;
    setLastError(null);
    const activeRobotTurn = resolveNetworkRobotTurn(tableState);
    if (activeRobotTurn) {
      lastRobotActionKeyRef.current = buildRobotExecutorKey(tableState);
    }
    const trimmedAlert = alertChecked ? alertText.trim().slice(0, 140) : '';
    transportRef.current?.sendBid(
      call,
      alertChecked,
      nextReqId(),
      trimmedAlert || undefined,
      actingSeatParam
    );
    setAlertChecked(false);
    setAlertText('');
  };

  const handleRequestExplanation = (bidIndex: number) => {
    if (!canRequestBidExplanation(tableState, bidIndex)) return;
    const trimmedQuestion = askQuestionText.trim().slice(0, 140);
    transportRef.current?.sendRequestExplanation(
      bidIndex,
      trimmedQuestion || undefined,
      nextReqId()
    );
    setAskQuestionText('');
    setAskQuestionOpen(false);
  };

  const handleSendExplanation = (bidIndex: number) => {
    if (!canExplainBid(tableState, bidIndex)) return;
    const draft = (explainDraftByBid[bidIndex] ?? '').trim().slice(0, 140);
    if (!draft) return;
    transportRef.current?.sendExplainBid(bidIndex, draft, nextReqId());
    setExplainDraftByBid((prev) => {
      const next = { ...prev };
      delete next[bidIndex];
      return next;
    });
  };

  const chatMessages = tableState.chat ?? [];
  const chatMessagesContainerRef = useRef<HTMLDivElement | null>(null);
  const lastChatId = chatMessages.length > 0 ? chatMessages[chatMessages.length - 1].id : null;

  useEffect(() => {
    if (chatOpen && lastChatId) {
      setLastSeenChatId(lastChatId);
    }
  }, [chatOpen, lastChatId]);

  useEffect(() => {
    if (!chatOpen) return;
    const el = chatMessagesContainerRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [chatOpen, chatMessages.length]);

  const unreadChatCount = useMemo(() => {
    if (chatOpen || chatMessages.length === 0) return 0;
    if (!lastSeenChatId) return chatMessages.length;
    const idx = chatMessages.findIndex((msg) => msg.id === lastSeenChatId);
    if (idx === -1) return chatMessages.length;
    return Math.max(0, chatMessages.length - 1 - idx);
  }, [chatMessages, chatOpen, lastSeenChatId]);

  const hasActiveTdCall = Boolean(effectiveOpenTdCall);
  const isChatVisible =
    (!isManagedByTournament && (isPlayer || tableState.role === 'spec')) ||
    (isManagedByTournament && (isTdArbiterMode || hasActiveTdCall || chatMessages.length > 0));
  const canSendChat =
    (!isManagedByTournament && isPlayer) ||
    (isManagedByTournament && hasActiveTdCall && (isPlayer || isTdArbiterMode));

  useEffect(() => {
    if (isManagedByTournament && hasActiveTdCall) {
      setChatOpen(true);
    }
  }, [hasActiveTdCall, isManagedByTournament]);

  // Lichte, privacy-vriendelijke integriteitssignalen (uitsluitend voor TD-inzage in Stap 5).
  const deviceSignalSentRef = useRef<string>('');
  const focusLossStateRef = useRef<{
    boardNo: number;
    awayCount: number;
    awayMs: number;
    hiddenAt: number | null;
    reported: boolean;
  }>({ boardNo: 0, awayCount: 0, awayMs: 0, hiddenAt: null, reported: false });

  useEffect(() => {
    if (!isManagedByTournament || !isPlayer) return;
    const tid = tournamentId.trim();
    const activeTableId = (tableState.tableId || tableId).trim();
    const seatRole = tableState.role && tableState.role !== 'spec' ? tableState.role : '';
    const participantTok =
      participantTokenProp?.trim() || (tid ? getStoredParticipantToken(tid) ?? '' : '');
    if (!tid || !activeTableId || !seatRole || !participantTok) return;
    const key = `${tid}:${activeTableId}:${seatRole}:${participantTok}`;
    if (deviceSignalSentRef.current === key) return;
    deviceSignalSentRef.current = key;
    const { deviceId, deviceSignature } = getDeviceIntegrityPayload();
    void sendOnlineIntegritySignal(
      tid,
      participantTok,
      {
        type: 'device',
        seatLabel: seatRole,
        tableId: activeTableId,
        deviceId,
        deviceSignature,
      },
      { workerUrl: serverUrl.trim() || resolveWorkerUrl() }
    ).catch(() => undefined);
  }, [
    isManagedByTournament,
    isPlayer,
    participantTokenProp,
    serverUrl,
    tableId,
    tableState.role,
    tableState.tableId,
    tournamentId,
  ]);

  useEffect(() => {
    if (!isManagedByTournament || !isPlayer || typeof document === 'undefined') return;
    const tid = tournamentId.trim();
    const activeTableId = (tableState.tableId || tableId).trim();
    const participantTok =
      participantTokenProp?.trim() || (tid ? getStoredParticipantToken(tid) ?? '' : '');
    if (!tid || !activeTableId || !participantTok) return;

    const currentBoard = tableState.boardNo ?? 1;
    if (focusLossStateRef.current.boardNo !== currentBoard) {
      focusLossStateRef.current = {
        boardNo: currentBoard,
        awayCount: 0,
        awayMs: 0,
        hiddenAt: null,
        reported: false,
      };
    }

    const onVisibilityChange = () => {
      const tracker = focusLossStateRef.current;
      if (document.hidden) {
        if (isMyTurn && tracker.hiddenAt === null) {
          tracker.hiddenAt = Date.now();
          tracker.awayCount += 1;
        }
        return;
      }
      if (tracker.hiddenAt !== null) {
        tracker.awayMs += Math.max(0, Date.now() - tracker.hiddenAt);
        tracker.hiddenAt = null;
        if (!tracker.reported && shouldReportFocusLoss(tracker.awayCount, tracker.awayMs)) {
          tracker.reported = true;
          const seatRole = tableState.role && tableState.role !== 'spec' ? tableState.role : '';
          void sendOnlineIntegritySignal(
            tid,
            participantTok,
            {
              type: 'focus_loss',
              ...(seatRole ? { seatLabel: seatRole } : {}),
              tableId: activeTableId,
              boardNo: currentBoard,
              awayCount: tracker.awayCount,
              awayMs: tracker.awayMs,
            },
            { workerUrl: serverUrl.trim() || resolveWorkerUrl() }
          ).catch(() => undefined);
        }
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [
    isManagedByTournament,
    isMyTurn,
    isPlayer,
    participantTokenProp,
    serverUrl,
    tableId,
    tableState.boardNo,
    tableState.tableId,
    tournamentId,
  ]);

  const handleSendChat = () => {
    if (!canSendChat) return;
    const trimmed = chatDraft.trim().slice(0, 240);
    if (!trimmed) return;
    if (isManagedByTournament && isTdArbiterMode) {
      const tid = tournamentId.trim();
      const activeTableId = (tableState.tableId || tableId).trim();
      if (!tid || !activeTableId) return;
      setChatDraft('');
      void sendOnlineTableTdChat(tid, activeTableId, effectiveTdArbiterToken, trimmed, {
        workerUrl: serverUrl.trim() || resolveWorkerUrl(),
        ...(arbiterFetchImpl ?? boardResultFetchImpl
          ? { fetchImpl: arbiterFetchImpl ?? boardResultFetchImpl }
          : {}),
      }).catch((err) => {
        setArbiterNotice({ kind: 'error', text: formatArbiterError(err) });
      });
      return;
    }
    transportRef.current?.sendChatMessage?.(trimmed, nextReqId());
    setChatDraft('');
  };

  const formatChatTime = (ts: number): string => {
    if (!Number.isFinite(ts)) return '';
    const date = new Date(ts);
    if (Number.isNaN(date.getTime())) return '';
    const hh = String(date.getHours()).padStart(2, '0');
    const mm = String(date.getMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
  };

  const handlePlayCard = useCallback(
    (card: string, source: 'own' | 'dummy' | 'declarer') => {
      if (source === 'own' && !canPlayOwnHand) return;
      if (source === 'dummy' && !canPlayDummy) return;
      if (source === 'declarer' && !canPlayDeclarerHand) return;
      setLastError(null);
      const actingSeat = getPlayActingSeat(tableStateRef.current, source);
      transportRef.current?.sendPlay(card, nextReqId(), actingSeat);
    },
    [canPlayDeclarerHand, canPlayDummy, canPlayOwnHand, nextReqId]
  );

  const handleOpenClaimModal = () => {
    if (!canClaimNow) return;
    setClaimTricks(remainingTricks);
    setClaimReason('');
    setIsClaimModalOpen(true);
  };

  const handleSubmitClaim = () => {
    const trimmed = claimReason.trim();
    if (!canClaimNow || !trimmed) return;
    setLastError(null);
    transportRef.current?.sendClaim?.(claimTricks, trimmed, nextReqId(), actingSeatParam);
    setIsClaimModalOpen(false);
    setClaimReason('');
  };

  const handleClaimResponse = (accept: boolean) => {
    if (!canRespondClaimNow || !tableState.pendingClaim) return;
    setLastError(null);
    transportRef.current?.sendClaimResponse?.(accept, nextReqId(), actingSeatParam);
  };

  // Tijdelijke weergave van de voltooide slag met gouden rand op de winnende kaart
  const completedTrickKey = useMemo(() => {
    if (!tableState.completedTrick || tableState.completedTrick.length === 0) return null;
    const cardsKey = tableState.completedTrick.map((t) => `${t.seat}:${t.card}`).join(',');
    return `${tableState.boardNo ?? 0}:${tableState.tricksWon.NS}-${tableState.tricksWon.EW}:${cardsKey}`;
  }, [
    tableState.boardNo,
    tableState.completedTrick,
    tableState.tricksWon.EW,
    tableState.tricksWon.NS,
  ]);

  useEffect(() => {
    if (!completedTrickKey || tableState.trick.length > 0) return;
    const timer = setTimeout(() => {
      setDismissedTrickKey(completedTrickKey);
    }, LIVE_TRICK_HOLD_MS);
    return () => clearTimeout(timer);
  }, [completedTrickKey, tableState.trick.length]);

  // Automatisch bijspelen van een gedwongen singleton (Law 44C) op basis van spelervoorkeur
  useEffect(() => {
    if (isPaused || tableState.pendingClaim) return;
    const candidate = findLiveAutoSingletonCard(tableState, autoSingletonEnabled);
    if (!candidate) {
      autoPlayedSingletonKeyRef.current = null;
      return;
    }
    const playKey = `${tableState.boardNo ?? 0}:${tableState.tricksWon.NS + tableState.tricksWon.EW}:${tableState.turn}:${candidate.card}`;
    if (autoPlayedSingletonKeyRef.current === playKey) return;
    const timer = setTimeout(() => {
      autoPlayedSingletonKeyRef.current = playKey;
      handlePlayCard(candidate.card, candidate.source);
    }, LIVE_AUTO_SINGLETON_DELAY_MS);
    return () => clearTimeout(timer);
  }, [
    autoSingletonEnabled,
    handlePlayCard,
    isPaused,
    tableState,
  ]);

  // Automatische bot-executor voor casual netwerktafels (Sessie 439, bugfix Sessie 446)
  const robotTurnForEffect = resolveNetworkRobotTurn(tableState);
  const robotTurnExecutorKey = robotTurnForEffect
    ? buildRobotExecutorKey(tableState)
    : null;
  const robotTurnHandSignature = robotTurnForEffect?.hand.join(',') ?? '';
  const robotMetaEpoch = tableState.robotMeta?.epoch ?? 0;

  useEffect(() => {
    if (status !== 'open') {
      lastRobotActionKeyRef.current = null;
      return;
    }
    if (isPaused || !robotTurnExecutorKey) return;
    if (lastRobotActionKeyRef.current === robotTurnExecutorKey) return;

    const currentTurn = resolveNetworkRobotTurn(tableStateRef.current);
    const currentKey = currentTurn
      ? buildRobotExecutorKey(tableStateRef.current)
      : null;
    if (!currentTurn || currentKey !== robotTurnExecutorKey) return;

    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (cancelled) return;
      const latestState = tableStateRef.current;
      const latestTurn = resolveNetworkRobotTurn(latestState);
      const latestKey = latestTurn ? buildRobotExecutorKey(latestState) : null;
      if (!latestTurn || latestKey !== robotTurnExecutorKey) return;
      if (lastRobotActionKeyRef.current === latestKey) return;

      if (latestTurn.action === 'bid') {
        lastRobotActionKeyRef.current = latestKey;
        const decision = computeNetworkRobotBid(
          latestState,
          latestTurn.robotSeat,
          latestTurn.hand
        );
        transportRef.current?.sendBid(
          decision.call,
          decision.alert,
          nextReqId(),
          decision.alertText,
          latestTurn.robotSeat
        );
        return;
      }

      void computeNetworkRobotPlay(
        latestState,
        latestTurn.robotSeat,
        latestTurn.hand
      )
        .then((card) => {
          if (cancelled || !card) return;
          if (lastRobotActionKeyRef.current === latestKey) return;
          lastRobotActionKeyRef.current = latestKey;
          transportRef.current?.sendPlay(card, nextReqId(), latestTurn.robotSeat);
        })
        .catch((err) => {
          console.warn('[networkRobotExecutor] Fout bij berekenen bot-kaart:', err);
          if (!cancelled && lastRobotActionKeyRef.current === latestKey) {
            lastRobotActionKeyRef.current = null;
          }
        });
    }, NETWORK_ROBOT_DELAY_MS);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    isPaused,
    nextReqId,
    robotMetaEpoch,
    robotTurnExecutorKey,
    robotTurnHandSignature,
    snapshotVersion,
    status,
  ]);

  // Escape sluit de claim-dialoog
  useEffect(() => {
    if (!isClaimModalOpen || typeof window === 'undefined') return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setIsClaimModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isClaimModalOpen]);

  // Escape sluit de sessieoverzicht-modal
  useEffect(() => {
    if (!summaryModalOpen || typeof window === 'undefined') return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setSummaryModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [summaryModalOpen]);

  const auctionRows = useMemo(
    () => buildAuctionRows(tableState.auction, tableState.dealer),
    [tableState.auction, tableState.dealer]
  );

  const ownHandGroups = useMemo(
    () =>
      groupHandBySuit(tableState.hand, {
        sorteervolgorde: playerPrefs.sorteervolgorde,
        kleurVolgorde: playerPrefs.kleurVolgorde,
        kaartRichting: playerPrefs.kaartRichting,
      }),
    [
      playerPrefs.kaartRichting,
      playerPrefs.kleurVolgorde,
      playerPrefs.sorteervolgorde,
      tableState.hand,
    ]
  );

  const dummyHandGroups = useMemo(
    () => (tableState.dummy ? groupHandBySuit(tableState.dummy) : []),
    [tableState.dummy]
  );

  const declarerHandGroups = useMemo(
    () => (showDeclarerHand && tableState.declarerHand ? groupHandBySuit(tableState.declarerHand) : []),
    [showDeclarerHand, tableState.declarerHand]
  );

  const seatPositions = useMemo(
    () => getRotatedSeatPositions(tableState.role),
    [tableState.role]
  );

  const effectiveTableId = tableState.tableId || tableId || '';
  const effectiveOwnSeatInfo =
    tableState.role && tableState.role !== 'spec'
      ? tableState.seats.find((s) => s.seat === tableState.role)
      : undefined;
  const effectiveOwnName = (effectiveOwnSeatInfo?.name || clientName || '').trim();
  const headerIdentity = useMemo(
    () =>
      formatLiveTableDocumentTitle({
        tableId: effectiveTableId,
        role: tableState.role,
        playerName: effectiveOwnName,
        lang: taal,
        spectatorLabel: t('liveTable.kijkerLabel'),
      }),
    [effectiveOwnName, effectiveTableId, t, taal, tableState.role]
  );

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const prevTitle = document.title;
    document.title = headerIdentity;
    return () => {
      document.title = prevTitle;
    };
  }, [headerIdentity]);

  const showHeldCompletedTrick =
    tableState.trick.length === 0 &&
    Boolean(completedTrickKey) &&
    dismissedTrickKey !== completedTrickKey &&
    Array.isArray(tableState.completedTrick) &&
    tableState.completedTrick.length > 0;

  const displayedTrick = showHeldCompletedTrick
    ? (tableState.completedTrick ?? [])
    : tableState.trick;

  const displayedTrickWinner: Seat | null = showHeldCompletedTrick
    ? (tableState.completedTrickWinner ?? null)
    : null;

  const trickBySeat = useMemo(() => {
    const map = new Map<Seat, string>();
    for (const entry of displayedTrick) {
      map.set(entry.seat, entry.card);
    }
    return map;
  }, [displayedTrick]);

  const boardScore = useMemo(() => getLiveBoardScore(tableState), [tableState]);
  const boardResult = useMemo(
    () => parseLiveBoardResult(tableState.lastBoardResult),
    [tableState.lastBoardResult]
  );
  const effectiveVulnerability: Vulnerability | null =
    tableState.vulnerable ?? boardResult?.vulnerable ?? null;

  const submitTournamentBoardResult = useCallback(
    async (submission: TournamentBoardResultSubmission, isRetry = false) => {
      const targetTournamentId = tournamentId.trim();
      if (!targetTournamentId) return;
      if (!isRetry && submittedBoardResultKeysRef.current.has(submission.idempotencyKey)) return;
      submittedBoardResultKeysRef.current.add(submission.idempotencyKey);
      lastBoardResultSubmissionRef.current = submission;
      setBoardResultSyncState('sending');
      setBoardResultSyncError(null);
      try {
        await postBoardResult(targetTournamentId, submission.payload, submission.auth, {
          ...(serverUrl.trim() ? { workerUrl: serverUrl.trim() } : {}),
          ...(boardResultFetchImpl ? { fetchImpl: boardResultFetchImpl } : {}),
        });
        setBoardResultSyncState('sent');
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        console.warn(
          '[LiveBridgeTable] postBoardResult failed (non-blocking)',
          submission.idempotencyKey,
          message
        );
        setBoardResultSyncState('error');
        setBoardResultSyncError(message);
      }
    },
    [boardResultFetchImpl, serverUrl, tournamentId]
  );

  useEffect(() => {
    if (tableState.phase !== 'BOARD_FINISHED') {
      return;
    }
    const trimmedTournamentId = tournamentId.trim();
    if (!trimmedTournamentId) return;
    const resolvedParticipantToken =
      participantTokenProp ?? getStoredParticipantToken(trimmedTournamentId);
    const resolvedTdToken = tdTokenProp ?? getStoredTdToken(trimmedTournamentId);
    const submission = buildTournamentBoardResultSubmission({
      tournamentId: trimmedTournamentId,
      tableId: effectiveTableId,
      round: playerSeatRound,
      tableState,
      participantToken: resolvedParticipantToken,
      tdToken: resolvedTdToken,
    });
    if (!submission) return;
    if (submittedBoardResultKeysRef.current.has(submission.idempotencyKey)) return;
    void submitTournamentBoardResult(submission, false);
  }, [
    effectiveTableId,
    participantTokenProp,
    playerSeatRound,
    submitTournamentBoardResult,
    tableState,
    tdTokenProp,
    tournamentId,
  ]);

  const handleRetryBoardResult = useCallback(() => {
    const existing = lastBoardResultSubmissionRef.current;
    if (existing) {
      void submitTournamentBoardResult(existing, true);
      return;
    }
    const trimmedTournamentId = tournamentId.trim();
    if (!trimmedTournamentId) return;
    const submission = buildTournamentBoardResultSubmission({
      tournamentId: trimmedTournamentId,
      tableId: effectiveTableId,
      round: playerSeatRound,
      tableState,
      participantToken: participantTokenProp ?? getStoredParticipantToken(trimmedTournamentId),
      tdToken: tdTokenProp ?? getStoredTdToken(trimmedTournamentId),
    });
    if (submission) {
      void submitTournamentBoardResult(submission, true);
    }
  }, [
    effectiveTableId,
    participantTokenProp,
    playerSeatRound,
    submitTournamentBoardResult,
    tableState,
    tdTokenProp,
    tournamentId,
  ]);

  const formatVulnerabilityText = (v: Vulnerability): string => {
    switch (v) {
      case 'none':
        return t('liveTable.kwetsbaarGeen');
      case 'NS':
        return t('liveTable.kwetsbaarNz');
      case 'EW':
        return t('liveTable.kwetsbaarOw');
      case 'both':
        return t('liveTable.kwetsbaarAllen');
    }
  };

  const latestVisibleAlert = useMemo(() => {
    for (let i = tableState.auction.length - 1; i >= 0; i -= 1) {
      const entry = tableState.auction[i];
      if (
        (entry.alertText || entry.explanation) &&
        canViewAlertText(tableState.role, entry.seat)
      ) {
        return { ...entry, bidIndex: i };
      }
    }
    return null;
  }, [tableState.auction, tableState.role]);

  const askableOpponentBidIndex = useMemo(() => {
    if (
      selectedBidIndex !== null &&
      canRequestBidExplanation(tableState, selectedBidIndex)
    ) {
      return selectedBidIndex;
    }
    for (let i = tableState.auction.length - 1; i >= 0; i -= 1) {
      if (canRequestBidExplanation(tableState, i)) {
        return i;
      }
    }
    return null;
  }, [selectedBidIndex, tableState]);

  const visibleExplanationRequests = useMemo(
    () =>
      (tableState.pendingExplanationRequests ?? []).filter((req) =>
        canExplainBid(tableState, req.bidIndex)
      ),
    [tableState]
  );

  const waitingExplanationRequests = useMemo(
    () =>
      (tableState.pendingExplanationRequests ?? []).filter(
        (req) =>
          tableState.role !== 'spec' &&
          tableState.role !== null &&
          req.by === tableState.role &&
          !canExplainBid(tableState, req.bidIndex)
      ),
    [tableState]
  );

  const auctionStartOffset = tableState.dealer
    ? Math.max(0, SEAT_ORDER.indexOf(tableState.dealer))
    : 0;

  const roleBadgeText =
    tableState.role === 'spec'
      ? `${t('liveTable.kijkerLabel')} (spec)`
      : tableState.role
        ? getDisplaySeatLabel(tableState.role, taal)
        : t('networkPanel.leegWaarde');

  const effectiveCloseCode =
    closeNotice?.code ?? (status === 'replaced' ? CLOSE_CODE_REPLACED : null);

  const nsPair = t('liveTable.nsPairLabel');
  const ewPair = t('liveTable.ewPairLabel');

  const getSeatDisplayName = (info: { connected: boolean; name?: string; isRobot: boolean }) =>
    info.name || (info.isRobot ? t('liveTable.robotLabel') : t('liveTable.vrijLabel'));

  const renderSeatStripItem = (seat: Seat) => {
    const info = tableState.seats.find((s) => s.seat === seat) ?? {
      seat,
      connected: false,
      isRobot: false,
    };
    const isActiveTurn = !isPaused && tableState.turn === seat;
    const isDealer = tableState.dealer === seat;
    const isDeclarer = tableState.declarer === seat;
    const isDummy = tableState.dummySeat === seat;
    const isMe =
      tableState.role !== null && tableState.role !== 'spec' && tableState.role === seat;

    return (
      <div
        key={`strip-${seat}`}
        data-testid={`live-seat-strip-${seat}`}
        data-is-turn={isActiveTurn ? 'true' : 'false'}
        data-is-dealer={isDealer ? 'true' : 'false'}
        className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border bg-white dark:bg-slate-900 text-xs transition-colors min-w-0 ${
          isActiveTurn
            ? 'border-amber-400 ring-2 ring-amber-400/50'
            : 'border-slate-200 dark:border-slate-800'
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              info.connected ? 'bg-emerald-500' : 'bg-slate-400'
            }`}
            title={
              info.connected ? t('liveTable.onlineLabel') : t('liveTable.offlineLabel')
            }
            aria-label={
              info.connected ? t('liveTable.onlineLabel') : t('liveTable.offlineLabel')
            }
          />
          <span className="font-bold text-slate-900 dark:text-white shrink-0">
            {getDisplaySeatLabel(seat, taal)}
          </span>
          <span className="text-slate-600 dark:text-slate-300 truncate">
            {getSeatDisplayName(info)}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <span className="sr-only">
            {info.connected ? t('liveTable.onlineLabel') : t('liveTable.offlineLabel')}
          </span>
          {isDealer && (
            <span
              title={t('liveTable.geverTitelLabel')}
              className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-white text-[10px] font-bold"
            >
              {t('liveTable.geverKortLabel')}
            </span>
          )}
          {isMe && (
            <span className="px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-900 dark:text-emerald-200 text-[10px] font-semibold">
              {t('liveTable.jijLabel')}
            </span>
          )}
          {isDeclarer && (
            <span className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/70 text-amber-900 dark:text-amber-200 text-[10px] font-semibold">
              {t('liveTable.leiderLabel')}
            </span>
          )}
          {isDummy && (
            <span className="px-1.5 py-0.5 rounded bg-sky-100 dark:bg-sky-950/70 text-sky-900 dark:text-sky-200 text-[10px] font-semibold">
              {t('liveTable.dummyLabel')}
            </span>
          )}
        </div>
      </div>
    );
  };

  const renderSeatCard = (seat: Seat) => {
    const info = tableState.seats.find((s) => s.seat === seat) ?? {
      seat,
      connected: false,
      isRobot: false,
    };
    const isActiveTurn = !isPaused && tableState.turn === seat;
    const isDealer = tableState.dealer === seat;
    const isDeclarer = tableState.declarer === seat;
    const isDummy = tableState.dummySeat === seat;
    const isMe =
      tableState.role !== null && tableState.role !== 'spec' && tableState.role === seat;

    return (
      <div
        key={seat}
        data-testid={`live-seat-${seat}`}
        data-is-turn={isActiveTurn ? 'true' : 'false'}
        data-is-dealer={isDealer ? 'true' : 'false'}
        className={`rounded-xl px-3 py-2 border transition-colors min-w-[136px] max-w-[216px] text-white ${
          isActiveTurn
            ? 'border-amber-300 ring-2 ring-amber-400/90 bg-emerald-900/95 shadow-lg shadow-amber-400/20'
            : isDealer
              ? 'border-slate-200/80 bg-emerald-950/85'
              : 'border-emerald-700/70 bg-emerald-950/75'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                info.connected ? 'bg-emerald-400' : 'bg-slate-400'
              }`}
              aria-label={
                info.connected
                  ? t('liveTable.verbondenLabel')
                  : t('liveTable.nietVerbondenLabel')
              }
            />
            <span className="font-bold text-sm">{getDisplaySeatLabel(seat, taal)}</span>
            <span className="text-xs text-emerald-100/90 truncate">
              {getSeatDisplayName(info)}
            </span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {isDealer && (
              <span
                data-testid={`live-dealer-badge-${seat}`}
                title={t('liveTable.geverTitelLabel')}
                className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-white text-slate-900 shrink-0"
              >
                {t('liveTable.geverKortLabel')}
              </span>
            )}
            {isMe && (
              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-700 text-emerald-50 shrink-0">
                {t('liveTable.jijLabel')}
              </span>
            )}
          </div>
        </div>

        <div className="mt-1 min-h-[20px] flex flex-wrap items-center gap-1">
          {isActiveTurn && (
            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-300 text-slate-950">
              {t('liveTable.aanBeurtLabel')}
            </span>
          )}
          {isDeclarer && (
            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-200 border border-amber-400/40">
              {t('liveTable.leiderLabel')}
            </span>
          )}
          {isDummy && (
            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-sky-400/20 text-sky-200 border border-sky-400/40">
              {t('liveTable.dummyLabel')}
            </span>
          )}
        </div>

        {canManageCasualBots && !isMe && (
          <div className="mt-1 min-h-[24px] flex items-center">
            {info.isRobot ? (
              <button
                type="button"
                data-testid={`live-seat-remove-bot-${seat}`}
                disabled={botActionSeat !== null}
                onClick={() => void handleRemoveBot(seat)}
                className="text-[10px] font-semibold px-2 py-0.5 rounded border border-rose-300/60 bg-rose-950/60 text-rose-100 hover:bg-rose-900/80 disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                {t('liveTable.botVerwijderenKnop')}
              </button>
            ) : !info.connected && !info.name ? (
              <button
                type="button"
                data-testid={`live-seat-add-bot-${seat}`}
                disabled={botActionSeat !== null}
                onClick={() => void handleAddBot(seat)}
                className="text-[10px] font-semibold px-2 py-0.5 rounded border border-emerald-400/60 bg-emerald-800/80 text-emerald-50 hover:bg-emerald-700 disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                {t('liveTable.botPlaatsenKnop')}
              </button>
            ) : canReleaseDisconnectedSeat &&
              !info.connected &&
              !info.isRobot &&
              Boolean(info.name?.trim()) ? (
              <button
                type="button"
                data-testid={`live-seat-release-${seat}`}
                disabled={botActionSeat !== null}
                onClick={() => setReleaseConfirmSeat(seat)}
                className="text-[10px] font-semibold px-2 py-0.5 rounded border border-amber-300/60 bg-amber-950/60 text-amber-100 hover:bg-amber-900/80 disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                {t('liveTable.stoelVrijgevenKnop')}
              </button>
            ) : null}
          </div>
        )}
      </div>
    );
  };

  const renderDummyHandPanel = (slotPos: 'top' | 'left' | 'right' | 'bottom') => {
    const isHorizontalSlot = slotPos === 'top' || slotPos === 'bottom';
    return (
      <div
        data-testid="live-dummy-hand"
        data-dummy-position={slotPos}
        className={`rounded-xl bg-emerald-950/70 border border-sky-400/50 p-2 space-y-1.5 ${
          isHorizontalSlot ? 'w-full max-w-3xl' : 'w-full'
        }`}
      >
        <div className="flex items-center justify-between gap-2 text-xs text-sky-100">
          <span className="font-bold">
            {t('liveTable.dummyHandLabel')} (
            {tableState.dummySeat
              ? getDisplaySeatLabel(tableState.dummySeat, taal)
              : '—'}
            )
          </span>
          <span className="text-[11px] font-mono tabular-nums text-sky-200/80">
            {canPlayDummy ? t('liveTable.dummyAanBeurtLabel') : ''}
          </span>
        </div>
        <div
          className={
            isHorizontalSlot ? 'flex flex-wrap gap-3' : 'flex flex-col gap-1.5'
          }
        >
          {dummyHandGroups.map((group) => (
            <div key={`dummy-${group.suit}`} className="flex flex-wrap gap-1">
              {group.cards.map((card) =>
                renderCardButton(
                  card,
                  canPlayDummy,
                  () => handlePlayCard(card, 'dummy'),
                  'live-dummy'
                )
              )}
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderDeclarerHandPanel = (slotPos: 'top' | 'left' | 'right' | 'bottom') => {
    const isHorizontalSlot = slotPos === 'top' || slotPos === 'bottom';
    return (
      <div
        data-testid="live-declarer-hand"
        data-declarer-position={slotPos}
        className={`rounded-xl bg-emerald-950/70 border border-amber-400/50 p-2 space-y-1.5 ${
          isHorizontalSlot ? 'w-full max-w-3xl' : 'w-full'
        }`}
      >
        <div className="flex items-center justify-between gap-2 text-xs text-amber-100">
          <span className="font-bold">
            {t('liveTable.leiderHandLabel')} (
            {tableState.declarer
              ? getDisplaySeatLabel(tableState.declarer, taal)
              : '—'}
            )
          </span>
        </div>
        <div
          className={
            isHorizontalSlot ? 'flex flex-wrap gap-3' : 'flex flex-col gap-1.5'
          }
        >
          {declarerHandGroups.map((group) => (
            <div key={`declarer-${group.suit}`} className="flex flex-wrap gap-1">
              {group.cards.map((card) =>
                renderCardButton(
                  card,
                  canPlayDeclarerHand,
                  () => handlePlayCard(card, 'declarer'),
                  'live-declarer'
                )
              )}
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderCardButton = (
    card: string,
    clickable: boolean,
    onClick: () => void,
    keyPrefix: string
  ) => {
    const { suitSymbol, rankLabel, isRed } = formatCardDisplay(card, taal);
    return (
      <button
        key={`${keyPrefix}-${card}`}
        type="button"
        data-testid={`${keyPrefix}-card-${card}`}
        disabled={!clickable}
        onClick={onClick}
        className={`w-11 h-16 sm:w-12 sm:h-[70px] rounded-lg border border-slate-300 bg-white flex flex-col items-center justify-center font-bold shadow-sm transition-transform tabular-nums select-none ${
          isRed ? 'text-red-600' : 'text-slate-900'
        } ${
          clickable
            ? 'hover:-translate-y-0.5 hover:ring-2 hover:ring-amber-400 cursor-pointer'
            : 'opacity-75 cursor-not-allowed'
        }`}
      >
        <span className="text-sm sm:text-base leading-none">{rankLabel}</span>
        <span className="text-base sm:text-lg leading-none mt-0.5">{suitSymbol}</span>
      </button>
    );
  };

  const renderTrickSlot = (seat: Seat) => {
    const card = trickBySeat.get(seat);
    const isWinner = displayedTrickWinner === seat && Boolean(card);
    if (!card) {
      return (
        <div
          data-testid={`live-trick-slot-${seat}`}
          data-is-trick-winner="false"
          className="w-11 h-16 sm:w-12 sm:h-[70px] rounded-lg border border-dashed border-emerald-400/40 bg-emerald-950/30 flex items-center justify-center text-[10px] font-semibold text-emerald-200/60"
        >
          {getDisplaySeatLabel(seat, taal)}
        </div>
      );
    }
    const { suitSymbol, rankLabel, isRed } = formatCardDisplay(card, taal);
    return (
      <div
        data-testid={`live-trick-slot-${seat}`}
        data-is-trick-winner={isWinner ? 'true' : 'false'}
        className={`w-11 h-16 sm:w-12 sm:h-[70px] rounded-lg border bg-white flex flex-col items-center justify-center font-bold tabular-nums transition-shadow ${
          isWinner
            ? 'border-[#D4AF37] ring-2 ring-[#D4AF37] shadow-lg shadow-amber-400/35'
            : 'border-slate-300 shadow-md'
        } ${isRed ? 'text-red-600' : 'text-slate-900'}`}
      >
        <span className="text-sm sm:text-base leading-none">{rankLabel}</span>
        <span className="text-base sm:text-lg leading-none mt-0.5">{suitSymbol}</span>
      </div>
    );
  };

  const friendlyErrorKey = lastError ? getFriendlyErrorKey(lastError.code) : null;

  return (
    <div
      data-testid="live-bridge-table"
      data-tournament-id={tournamentId || undefined}
      className="min-h-screen bg-[#F9F7F2] dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col"
    >
      {/* Topbalk met exit, titel, eigen rol en Start bord (nooit voor spec) */}
      <header className="px-3 sm:px-5 py-2.5 bg-[#163E23] text-white border-b border-emerald-950 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          {onExit && (!isManagedByTournament || isTdArbiterMode) && (
            <button
              type="button"
              data-testid="live-exit-btn"
              onClick={onExit}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t('liveTable.terugKnop')}</span>
            </button>
          )}
          {isManagedByTournament && onSwitchPlayer && (
            <button
              type="button"
              data-testid="live-switch-player-btn"
              onClick={() => {
                intentionalDisconnectRef.current = true;
                transportRef.current?.disconnect();
                onSwitchPlayer();
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 border border-emerald-400/40 text-xs font-semibold text-emerald-50 cursor-pointer whitespace-nowrap"
            >
              <span>{t('onlineTournaments.wisselSpelerKnop')}</span>
            </button>
          )}
          <div className="min-w-0">
            <h1
              data-testid="live-player-header-identity"
              className="text-sm sm:text-base font-bold leading-tight truncate text-amber-200"
            >
              {headerIdentity}
            </h1>
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono text-emerald-100/85 tabular-nums">
              <span>{t('liveTable.titel')}</span>
              {tournamentId && (
                <>
                  <span className="text-emerald-400/70">·</span>
                  <span data-testid="live-tournament-badge" className="truncate">
                    {tournamentId}
                  </span>
                </>
              )}
              {playerSeatRound !== null && (
                <>
                  <span className="text-emerald-400/70">·</span>
                  <span data-testid="live-round-badge" className="truncate">
                    {t('liveTable.rondeLabel')} {playerSeatRound}
                  </span>
                </>
              )}
              <span className="text-emerald-400/70">·</span>
              <span
                data-testid="live-role-badge"
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-900/90 border border-emerald-600/60 text-emerald-50 font-sans font-semibold"
              >
                <UserCheck className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>
                  {t('liveTable.rolLabel')}: {roleBadgeText}
                </span>
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canToggleVisibility && typeof tableState.isOpen === 'boolean' && (
            <button
              type="button"
              data-testid="live-visibility-toggle-btn"
              aria-pressed={tableState.isOpen}
              aria-label={t('liveTable.zichtbaarheidToggleLabel')}
              disabled={visibilityUpdating}
              onClick={() => void handleToggleVisibility()}
              className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 min-w-[84px] rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50 ${
                tableState.isOpen
                  ? 'bg-emerald-800/80 border-emerald-400/70 text-emerald-50 hover:bg-emerald-700'
                  : 'bg-slate-800/80 border-slate-500/70 text-slate-100 hover:bg-slate-700'
              }`}
            >
              {tableState.isOpen ? (
                <Globe className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              )}
              <span>
                {tableState.isOpen
                  ? t('liveTable.tafelOpenLabel')
                  : t('liveTable.tafelPriveLabel')}
              </span>
            </button>
          )}

          {!isManagedByTournament &&
            Boolean((tableId || tableState.tableId).trim()) &&
            Boolean(token.trim()) && (
              <button
                type="button"
                data-testid="live-leave-table-btn"
                disabled={leavingTable}
                onClick={() => void handleLeaveTable()}
                className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-red-300/40 bg-red-950/60 hover:bg-red-900/80 text-xs font-semibold text-red-50 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {leavingTable
                    ? t('liveTable.stoelVerlatenBezig')
                    : t('liveTable.stoelVerlatenKnop')}
                </span>
              </button>
            )}

          {!isManagedByTournament &&
            tableState.role !== 'spec' &&
            requestedRole !== 'spec' &&
            Boolean(tableId.trim() || tableState.tableId.trim()) && (
              <button
                type="button"
                data-testid="live-copy-invite-link-btn"
                onClick={() => {
                  const activeId = (tableId || tableState.tableId).trim();
                  if (!activeId) return;
                  const link = buildCasualShareLink(resolveCasualShareOrigin(), activeId);
                  void navigator.clipboard
                    .writeText(link)
                    .then(() => {
                      setInviteLinkCopied(true);
                      window.setTimeout(() => setInviteLinkCopied(false), 2000);
                    })
                    .catch(() => {
                      setInviteLinkCopied(false);
                    });
                }}
                className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 min-w-[112px] rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
              >
                {inviteLinkCopied ? (
                  <Check className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />
                ) : (
                  <Copy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                )}
                <span>
                  {inviteLinkCopied
                    ? t('casualTables.gekopieerdLabel')
                    : t('casualTables.kopieerLinkKnop')}
                </span>
              </button>
            )}

          <div
            data-testid="live-lang-switcher"
            role="group"
            aria-label={t('liveTable.taalKeuzeLabel')}
            className="inline-flex items-center rounded-lg border border-emerald-600/60 bg-emerald-950/60 p-0.5 text-[11px] font-bold"
          >
            {(['nl', 'en', 'fr'] as const).map((langOpt) => (
              <button
                key={langOpt}
                type="button"
                data-testid={`live-lang-btn-${langOpt}`}
                aria-pressed={taal === langOpt}
                onClick={() => handleLanguageChange(langOpt)}
                className={`px-1.5 py-0.5 rounded transition-colors cursor-pointer uppercase ${
                  taal === langOpt
                    ? 'bg-amber-300 text-slate-950'
                    : 'text-emerald-100/80 hover:text-white'
                }`}
              >
                {langOpt}
              </button>
            ))}
          </div>

          {canViewCasualSummary && (
            <button
              type="button"
              data-testid="live-summary-btn"
              onClick={() => void handleOpenSummary()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
            >
              <ListOrdered className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{t('liveTable.overzichtKnop')}</span>
            </button>
          )}

          {canManageCasualPbn && (
            <>
              <input
                ref={pbnFileInputRef}
                type="file"
                accept=".pbn,.PBN,text/plain"
                data-testid="live-pbn-file-input"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0] ?? null;
                  void handlePbnFileChange(file);
                }}
              />
              <button
                type="button"
                data-testid="live-pbn-load-btn"
                disabled={pbnBusy}
                onClick={() => pbnFileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white whitespace-nowrap cursor-pointer disabled:opacity-50"
              >
                <FileUp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{t('liveTable.pbnLadenKnop')}</span>
              </button>
            </>
          )}

          {isManagedByTournament && !isTdArbiterMode && (
            <button
              type="button"
              data-testid="live-call-td-btn"
              onClick={() => {
                setCallTdError(null);
                setCallTdModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-amber-300/60 bg-amber-500/20 hover:bg-amber-500/35 text-xs font-semibold text-amber-100 whitespace-nowrap cursor-pointer"
            >
              <Flag className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{t('liveTable.roepTdKnop')}</span>
            </button>
          )}

          {tableState.role !== 'spec' && requestedRole !== 'spec' && (
            <button
              type="button"
              data-testid="live-start-board-btn"
              onClick={handleStartBoard}
              disabled={!canStartBoard}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer ${
                isWaitingForBoard && !isPaused
                  ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-sm'
                  : 'bg-amber-400/90 hover:bg-amber-300 text-slate-950'
              }`}
            >
              <Play className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{t('liveTable.startBordKnop')}</span>
            </button>
          )}
          {isFullscreenSupported && (
            <button
              type="button"
              data-testid="live-fullscreen-btn"
              aria-pressed={isFullscreen}
              onClick={handleToggleFullscreen}
              className={`inline-flex items-center justify-center h-8 w-8 rounded-lg border transition-colors cursor-pointer shrink-0 ${
                isFullscreen
                  ? 'bg-amber-400 text-slate-950 border-amber-300'
                  : 'bg-white/10 hover:bg-white/20 text-white border-emerald-600/60'
              }`}
              title={t(
                isFullscreen ? 'speeltafel.volledigSchermVerlaten' : 'speeltafel.volledigScherm'
              )}
              aria-label={t(
                isFullscreen ? 'speeltafel.volledigSchermVerlaten' : 'speeltafel.volledigScherm'
              )}
            >
              {isFullscreen ? (
                <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>
          )}
        </div>
      </header>

      <main className="flex-1 w-full max-w-7xl mx-auto p-2.5 sm:p-4 space-y-3">
        {/* Compacte verbindingsstatus — alleen in DEV / VITE_DEBUG_PANEL=true */}
        {debugEnabled && (
        <section
          data-testid="live-connection-status"
          className="px-3 py-1.5 min-h-[32px] rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[11px] font-mono tabular-nums text-slate-700 dark:text-slate-200"
        >
          <span className="inline-flex items-center gap-1.5 min-w-0">
            <span className="text-slate-500 dark:text-slate-400">WS:</span>
            <span data-testid="live-status-ws-host" className="truncate font-semibold">
              {serverUrl.trim()
                ? formatWsTargetHost(serverUrl, tableId || tableState.tableId, tournamentId)
                : t('networkPanel.leegWaarde')}
            </span>
          </span>
          <span className="inline-flex flex-wrap items-center gap-x-4 gap-y-1">
            <span>
              <span className="text-slate-500 dark:text-slate-400">readyState: </span>
              <span data-testid="live-status-readystate" className="font-semibold">
                {formatReadyState(wsReadyState)}
              </span>
            </span>
            <span>
              <span className="text-slate-500 dark:text-slate-400">mySeat: </span>
              <span data-testid="live-status-myseat" className="font-semibold">
                {tableState.role ?? t('networkPanel.leegWaarde')}
              </span>
            </span>
            <span className="inline-flex items-center gap-1 min-w-0 max-w-xs">
              <span className="text-slate-500 dark:text-slate-400 shrink-0">lastError: </span>
              <span
                data-testid="live-status-last-error"
                className={`truncate font-semibold ${
                  lastError ? 'text-red-700 dark:text-red-400' : ''
                }`}
              >
                {lastError
                  ? `${lastError.code}${lastError.message ? `: ${lastError.message}` : ''}`
                  : t('networkPanel.leegWaarde')}
              </span>
            </span>
          </span>
        </section>
        )}

        {tableState.pbnMeta && !isManagedByTournament && (
          <section
            data-testid="live-pbn-status"
            className="px-3 py-2 min-h-[38px] rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/90 dark:bg-emerald-950/50 text-emerald-950 dark:text-emerald-100 flex flex-wrap items-center justify-between gap-2 text-xs"
          >
            <div className="flex items-center gap-2 min-w-0 font-semibold tabular-nums">
              <span className="truncate">
                {tableState.pbnMeta.label ? `${tableState.pbnMeta.label} • ` : ''}
                {t('liveTable.pbnStatusRegel', {
                  board: tableState.pbnMeta.currentBoardIndex + 1,
                  total: tableState.pbnMeta.totalBoards,
                })}
              </span>
            </div>
            {canManageCasualPbn && (
              <div className="flex items-center gap-2 shrink-0">
                <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold">
                  <span>{t('liveTable.pbnKiesBordLabel')}</span>
                  <select
                    data-testid="live-pbn-board-select"
                    value={tableState.pbnMeta.currentBoardIndex}
                    disabled={!canStartBoard || pbnBusy}
                    onChange={(e) => handleJumpToPbnBoard(Number(e.target.value))}
                    className="rounded-md border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100 disabled:opacity-50"
                  >
                    {Array.from({ length: tableState.pbnMeta.totalBoards }, (_, idx) => {
                      const bNo = tableState.pbnMeta!.boardNumbers[idx] ?? idx + 1;
                      return (
                        <option key={idx} value={idx}>
                          {t('liveTable.pbnBordOptie', { boardNo: bNo })}
                        </option>
                      );
                    })}
                  </select>
                </label>
                <button
                  type="button"
                  data-testid="live-pbn-clear-btn"
                  disabled={pbnBusy}
                  onClick={() => void handleClearPbn()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-red-300 dark:border-red-800 bg-white dark:bg-slate-900 hover:bg-red-50 dark:hover:bg-red-950/60 text-[11px] font-semibold text-red-700 dark:text-red-300 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  <Trash2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>{t('liveTable.pbnWissenKnop')}</span>
                </button>
              </div>
            )}
          </section>
        )}

        {!serverUrl.trim() &&
          (Boolean(tableId.trim() && token.trim()) || isPlayerTokenMode) && (
          <div
            data-testid="live-missing-worker-url-warning"
            role="alert"
            className="px-3 py-2 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/50 text-amber-950 dark:text-amber-100 flex flex-wrap items-center justify-between gap-2 text-xs font-medium"
          >
            <span className="inline-flex items-center gap-2 min-w-0">
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
              <span>{t('liveTable.workerUrlOntbreektMelding')}</span>
            </span>
            {debugEnabled && (
              <button
                type="button"
                data-testid="live-open-connection-panel-btn"
                onClick={() => setIsDebugOpen(true)}
                className="px-2.5 py-1 rounded-md bg-amber-600 hover:bg-amber-700 text-white font-semibold cursor-pointer shrink-0"
              >
                {t('liveTable.openVerbindingKnop')}
              </button>
            )}
          </div>
        )}

        {isPlayerTokenMode && playerSeatStatus === 'waiting' && (
          <section
            data-testid="live-player-waiting-screen"
            role="status"
            className="rounded-2xl border border-emerald-300 dark:border-emerald-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-sm text-center space-y-3 min-h-[220px] flex flex-col items-center justify-center"
          >
            <Clock className="w-8 h-8 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {t('liveTable.wachtenOpVolgendeRondeTitel')}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 max-w-md">
              {t('liveTable.wachtenOpVolgendeRondeUitleg')}
            </p>
            {playerSeatRound !== null && (
              <div className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {t('liveTable.rondeLabel')} {playerSeatRound}
              </div>
            )}
            <button
              type="button"
              data-testid="live-player-seat-refresh-btn"
              disabled={isCheckingPlayerSeat || !serverUrl.trim()}
              onClick={() => void lookupPlayerSeat()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isCheckingPlayerSeat ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{t('liveTable.controleerOpnieuwKnop')}</span>
            </button>
          </section>
        )}

        {isPlayerTokenMode && playerSeatStatus === 'completed' && (
          <section
            data-testid="live-player-completed-screen"
            role="status"
            className="rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-sm text-center space-y-2 min-h-[200px] flex flex-col items-center justify-center"
          >
            <UserCheck className="w-8 h-8 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {t('liveTable.toernooiAfgelopenTitel')}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 max-w-md">
              {t('liveTable.toernooiAfgelopenUitleg')}
            </p>
          </section>
        )}

        {isPlayerTokenMode && playerSeatStatus === 'error' && (
          <div
            data-testid="live-player-seat-error"
            role="alert"
            className="px-3.5 py-2.5 rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/50 text-red-900 dark:text-red-100 flex flex-wrap items-center justify-between gap-2 text-xs font-medium"
          >
            <span className="inline-flex items-center gap-2 min-w-0">
              <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" aria-hidden="true" />
              <span>
                {t('liveTable.spelerSeatFoutMelding')}
                {playerSeatError ? ` (${playerSeatError})` : ''}
              </span>
            </span>
            <button
              type="button"
              data-testid="live-player-seat-refresh-btn"
              disabled={isCheckingPlayerSeat || !serverUrl.trim()}
              onClick={() => void lookupPlayerSeat()}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-red-700 hover:bg-red-800 text-white font-semibold disabled:opacity-50 cursor-pointer shrink-0"
            >
              <RefreshCw className="w-3 h-3" aria-hidden="true" />
              <span>{t('liveTable.controleerOpnieuwKnop')}</span>
            </button>
          </div>
        )}

        {/* Compacte stoelbalk & rol-overzicht */}
        <section
          data-testid="live-seat-strip"
          aria-label={t('liveTable.rolLabel')}
          className="grid grid-cols-2 lg:grid-cols-4 gap-2"
        >
          {SEAT_ORDER.map((seat) => renderSeatStripItem(seat))}
        </section>

        {/* Rustige statusbanner bij openstaande TD-oproep (Zero Layout Shift) */}
        {isManagedByTournament && effectiveOpenTdCall && (
          <div
            data-testid="live-td-call-banner"
            role="status"
            className="min-h-[38px] px-3 py-2 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50/90 dark:bg-amber-950/50 text-amber-950 dark:text-amber-100 flex flex-wrap items-center justify-between gap-2 text-xs font-medium"
          >
            <span className="inline-flex items-center gap-2 min-w-0">
              <Flag className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
              <span className="font-semibold">{t('liveTable.tdOpgeroepenBanner')}</span>
              {effectiveOpenTdCall.reason && (
                <span className="text-amber-900/85 dark:text-amber-200/85 truncate">
                  — {effectiveOpenTdCall.reason}
                </span>
              )}
            </span>
            {typeof effectiveOpenTdCall.boardNo === 'number' && effectiveOpenTdCall.boardNo > 0 && (
              <span className="font-mono text-[11px] tabular-nums text-amber-800 dark:text-amber-300 shrink-0">
                #{effectiveOpenTdCall.boardNo}
              </span>
            )}
          </div>
        )}

        {isManagedByTournament &&
          tableState.tdAnnouncement &&
          tableState.tdAnnouncement.id !== dismissedAnnouncementId && (
            <div
              data-testid="live-td-announcement-banner"
              role="status"
              className={`px-3 py-2 rounded-lg border flex flex-wrap items-center justify-between gap-2 text-xs font-medium ${
                tableState.tdAnnouncement.type === 'restart'
                  ? 'border-amber-400 dark:border-amber-600 bg-amber-100/95 dark:bg-amber-950/70 text-amber-950 dark:text-amber-100'
                  : 'border-sky-300 dark:border-sky-700 bg-sky-50/95 dark:bg-sky-950/60 text-sky-950 dark:text-sky-100'
              }`}
            >
              <span className="inline-flex flex-wrap items-center gap-2 min-w-0">
                <span className="font-bold">
                  {tableState.tdAnnouncement.type === 'restart'
                    ? t('liveTable.tdHerstartMeldingTitel')
                    : t('liveTable.tdMededelingTitel')}:
                </span>
                <span className="break-words">{tableState.tdAnnouncement.text}</span>
              </span>
              <button
                type="button"
                aria-label={t('liveTable.sluitMeldingKnop')}
                onClick={() => handleDismissAnnouncement(tableState.tdAnnouncement?.id)}
                className="p-0.5 rounded hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

        {isManagedByTournament && tableState.tdStatusMessage?.text && (
          <div
            data-testid="live-td-status-message"
            role="status"
            className="px-3 py-1.5 rounded-lg border border-slate-300/80 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/80 text-slate-800 dark:text-slate-200 text-xs font-medium"
          >
            {tableState.tdStatusMessage.text}
          </div>
        )}

        {/* Compact Arbiter-paneel — uitsluitend in TD-modus (tdk_...) */}
        {isTdArbiterMode && (
          <section
            data-testid="live-td-arbiter-panel"
            className="px-3 py-2 rounded-lg border border-emerald-300 dark:border-emerald-700 bg-emerald-50/80 dark:bg-emerald-950/40 text-emerald-950 dark:text-emerald-100 flex flex-wrap items-center justify-between gap-2 text-xs"
          >
            <span className="inline-flex items-center gap-1.5 font-bold">
              <Shield className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" aria-hidden="true" />
              <span>{t('liveTable.arbiterPaneelTitel')}</span>
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="live-td-undo-bid-btn"
                disabled={!canUndoBid}
                onClick={() => void handleArbiterUndoBid()}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold text-slate-900 dark:text-slate-100 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <Undo2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{t('liveTable.arbiterBodTerugnemenKnop')}</span>
              </button>
              <button
                type="button"
                data-testid="live-td-undo-card-btn"
                disabled={!canUndoCard}
                onClick={() => void handleArbiterUndoCard()}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold text-slate-900 dark:text-slate-100 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <Undo2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{t('liveTable.arbiterKaartTerugnemenKnop')}</span>
              </button>
              <button
                type="button"
                data-testid="live-td-resolve-call-btn"
                disabled={!canResolveTdCall}
                onClick={() => void handleArbiterResolveCall()}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-700 hover:bg-emerald-800 text-white font-semibold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{t('liveTable.arbiterOproepAfhandelenKnop')}</span>
              </button>
            </div>
            {arbiterNotice && (
              <span
                role="status"
                data-testid="live-td-arbiter-notice"
                className={`text-[11px] font-semibold ${
                  arbiterNotice.kind === 'error'
                    ? 'text-red-700 dark:text-red-400'
                    : 'text-emerald-800 dark:text-emerald-300'
                }`}
              >
                {arbiterNotice.text}
              </span>
            )}
          </section>
        )}

        {/* Vaste hoogte TD-status-, sluit- en foutmelding (Zero Layout Shift) */}
        <div className="min-h-[44px]">
          {effectiveCloseCode === CLOSE_CODE_TABLE_EXPIRED ? (
            <div
              data-testid="live-close-notice-4004"
              role="alert"
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 text-slate-900 dark:text-slate-100 flex items-center gap-2 text-xs font-medium"
            >
              <Clock className="w-4 h-4 text-slate-600 dark:text-slate-400 shrink-0" aria-hidden="true" />
              <span>{t('liveTable.tafelVerlopenMelding')}</span>
            </div>
          ) : effectiveCloseCode === CLOSE_CODE_REPLACED ? (
            <div
              data-testid="live-replaced-banner"
              role="alert"
              className="px-3 py-2 rounded-lg border border-orange-300 bg-orange-50 text-orange-950 flex flex-wrap items-center justify-between gap-2 text-xs font-medium"
            >
              <span
                data-testid="live-close-notice-4001"
                className="inline-flex items-center gap-2"
              >
                <AlertTriangle className="w-4 h-4 text-orange-600 shrink-0" aria-hidden="true" />
                <span>{t('liveTable.stoelVervangenMelding')}</span>
              </span>
              <button
                type="button"
                onClick={handleReconnect}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-orange-600 hover:bg-orange-700 text-white font-semibold cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" aria-hidden="true" />
                <span>{t('networkPanel.reconnectKnop')}</span>
              </button>
            </div>
          ) : effectiveCloseCode === CLOSE_CODE_LEFT ? (
            <div
              data-testid="live-close-notice-4002"
              role="status"
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 text-slate-900 dark:text-slate-100 flex items-center gap-2 text-xs font-medium"
            >
              <LogOut className="w-4 h-4 text-slate-600 dark:text-slate-400 shrink-0" aria-hidden="true" />
              <span>{t('liveTable.verlatenMelding4002')}</span>
            </div>
          ) : status === 'auth_failed' ? (
            <div
              data-testid="live-auth-failed-banner"
              role="alert"
              className="px-3 py-2 rounded-lg border border-red-300 dark:border-red-700 bg-red-50 dark:bg-red-950/60 text-red-900 dark:text-red-100 flex flex-wrap items-center justify-between gap-2 text-xs font-medium"
            >
              <span className="inline-flex flex-wrap items-center gap-1.5 min-w-0">
                <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" aria-hidden="true" />
                <span>{t('networkPanel.authFailedMelding')}</span>
                {lastError?.code && (
                  <span className="font-mono font-bold shrink-0">({lastError.code})</span>
                )}
                {lastError?.message && (
                  <span className="text-red-700/90 dark:text-red-200/90 truncate">
                    {lastError.message}
                  </span>
                )}
                {!lastError?.message && closeNotice?.reason && (
                  <span className="text-red-700/90 dark:text-red-200/90 truncate">
                    {closeNotice.reason}
                  </span>
                )}
              </span>
            </div>
          ) : lastError ? (
            <div
              data-testid="live-error-banner"
              role="alert"
              className="px-3 py-2 rounded-lg border border-red-300 bg-red-50 text-red-900 flex items-center justify-between gap-2 text-xs"
            >
              <span className="inline-flex flex-wrap items-center gap-1.5 min-w-0">
                <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" aria-hidden="true" />
                <span className="font-mono font-bold shrink-0">{lastError.code}</span>
                <span className="font-medium">
                  {friendlyErrorKey ? t(friendlyErrorKey) : lastError.message}
                </span>
                {friendlyErrorKey && lastError.message && (
                  <span className="text-red-700/80 truncate">({lastError.message})</span>
                )}
              </span>
              <button
                type="button"
                aria-label={t('networkPanel.sluitenKnop')}
                onClick={() => setLastError(null)}
                className="p-0.5 rounded hover:bg-red-100 text-red-700 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          ) : status === 'closed' && closeNotice ? (
            <div
              data-testid="live-closed-banner"
              role="alert"
              className="px-3 py-2 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/50 text-amber-950 dark:text-amber-100 flex flex-wrap items-center justify-between gap-2 text-xs font-medium"
            >
              <span className="inline-flex flex-wrap items-center gap-1.5 min-w-0">
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
                <span>
                  {t('liveTable.verbindingGeslotenMelding', { code: String(closeNotice.code) })}
                </span>
                {closeNotice.reason && (
                  <span className="font-mono text-amber-800 dark:text-amber-200 truncate">
                    ({closeNotice.reason})
                  </span>
                )}
              </span>
              <button
                type="button"
                onClick={handleReconnect}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-600 hover:bg-amber-700 text-white font-semibold cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" aria-hidden="true" />
                <span>{t('networkPanel.reconnectKnop')}</span>
              </button>
            </div>
          ) : isPaused ? (
            <div
              data-testid="live-paused-banner"
              role="status"
              className="px-3 py-2 rounded-lg border border-amber-400 bg-amber-50 dark:bg-amber-950/50 text-amber-950 dark:text-amber-100 flex items-center gap-2 text-xs font-semibold"
            >
              <PauseCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
              <span>{t('liveTable.gepauzeerdMelding')}</span>
            </div>
          ) : tableState.timeoutWarning ? (
            (() => {
              const warning = tableState.timeoutWarning;
              const isOwnWarning = tableState.role === warning.seat;
              const remainingSeconds =
                typeof warning.deadlineAt === 'number'
                  ? Math.max(0, Math.ceil((warning.deadlineAt - timeoutTickNow) / 1000))
                  : typeof warning.remainingMs === 'number'
                    ? Math.max(0, Math.ceil(warning.remainingMs / 1000))
                    : 0;
              return (
                <div
                  data-testid="live-timeout-warning-banner"
                  role={isOwnWarning ? 'alert' : 'status'}
                  className={`px-3 py-2 rounded-lg border flex items-center gap-2 text-xs tabular-nums ${
                    isOwnWarning
                      ? 'border-amber-400 bg-amber-100 dark:bg-amber-950/70 text-amber-950 dark:text-amber-100 font-semibold'
                      : 'border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-200 font-medium'
                  }`}
                >
                  <Clock
                    className={`w-4 h-4 shrink-0 ${
                      isOwnWarning
                        ? 'text-amber-700 dark:text-amber-300'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                    aria-hidden="true"
                  />
                  <span>
                    {isOwnWarning
                      ? t('liveTable.timeoutWaarschuwingEigen', {
                          seconds: String(remainingSeconds),
                        })
                      : t('liveTable.timeoutWaarschuwingAnder', {
                          seat: getFullSeatName(warning.seat, taal),
                          seconds: String(remainingSeconds),
                        })}
                  </span>
                </div>
              );
            })()
          ) : tableState.timeoutNotice ? (
            <div
              data-testid="live-timeout-banner"
              role="status"
              className="px-3 py-2 rounded-lg border border-sky-300 dark:border-sky-700 bg-sky-50 dark:bg-sky-950/50 text-sky-950 dark:text-sky-100 flex items-center gap-2 text-xs font-medium"
            >
              <Clock className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" aria-hidden="true" />
              <span>
                {t('liveTable.timeoutBotOvername', {
                  seat: getFullSeatName(tableState.timeoutNotice.seat, taal),
                })}
              </span>
            </div>
          ) : null}
        </div>

        {/* Hoofdindeling: groene speeltafel + biedverloop/biedbox zijpaneel */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_328px] gap-3 items-start">
          {/* Groene speeltafel (geroteerd op eigen stoel; dummy op eigen windrichting) */}
          <div className="rounded-2xl bg-[#1E5631] border-4 border-[#143B21] shadow-lg p-3 sm:p-4 space-y-3">
            {/* Openstaande claim-banner met accepteer/weiger voor beide tegenstanders */}
            {tableState.pendingClaim && (
              <div
                data-testid="live-claim-banner"
                role="alert"
                className="rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/90 text-amber-950 dark:text-amber-100 p-3 flex flex-wrap items-center justify-between gap-2 text-xs shadow-sm"
              >
                <div className="space-y-1 min-w-0">
                  <div className="font-bold flex items-center gap-1.5">
                    <Flag className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
                    <span>
                      {t('liveTable.claimBannerTitel', {
                        seat: getFullSeatName(tableState.pendingClaim.by, taal),
                        tricks: String(tableState.pendingClaim.tricks),
                      })}
                    </span>
                  </div>
                  {tableState.pendingClaim.reason && (
                    <div className="text-amber-900 dark:text-amber-200 italic">
                      “{tableState.pendingClaim.reason}”
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono tabular-nums">
                    {getClaimOpponents(tableState.pendingClaim.by).map((oppSeat) => {
                      const resp = tableState.pendingClaim?.responses[oppSeat];
                      const statusLabel =
                        resp === 'accept'
                          ? t('liveTable.claimGeaccepteerdStatus')
                          : resp === 'reject'
                            ? t('liveTable.claimGeweigerdStatus')
                            : t('liveTable.claimWachtStatus');
                      return (
                        <span
                          key={oppSeat}
                          data-testid={`live-claim-status-${oppSeat}`}
                          className={`px-1.5 py-0.5 rounded font-semibold ${
                            resp === 'accept'
                              ? 'bg-emerald-200 text-emerald-950'
                              : resp === 'reject'
                                ? 'bg-red-200 text-red-950'
                                : 'bg-amber-200/80 text-amber-950'
                          }`}
                        >
                          {getDisplaySeatLabel(oppSeat, taal)}: {statusLabel}
                        </span>
                      );
                    })}
                  </div>
                </div>
                {canRespondClaimNow && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      data-testid="live-claim-accept-btn"
                      onClick={() => handleClaimResponse(true)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-semibold cursor-pointer"
                    >
                      {t('liveTable.claimAccepterenKnop')}
                    </button>
                    <button
                      type="button"
                      data-testid="live-claim-reject-btn"
                      onClick={() => handleClaimResponse(false)}
                      className="px-3 py-1.5 rounded-lg bg-red-700 hover:bg-red-800 text-white font-semibold cursor-pointer"
                    >
                      {t('liveTable.claimWeigerenKnop')}
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Boven (partner) */}
            <div
              data-testid="live-seat-slot-top"
              data-position="top"
              className="flex flex-col items-center gap-2"
            >
              {renderSeatCard(seatPositions.top)}
              {showDummyPanel &&
                tableState.dummySeat === seatPositions.top &&
                renderDummyHandPanel('top')}
              {showDeclarerHand &&
                tableState.declarer === seatPositions.top &&
                renderDeclarerHandPanel('top')}
            </div>

            {/* Middenrij: Links — Slagarena — Rechts */}
            <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:gap-4">
              <div
                data-testid="live-seat-slot-left"
                data-position="left"
                className="flex flex-col items-start gap-2 min-w-0"
              >
                {renderSeatCard(seatPositions.left)}
                {showDummyPanel &&
                  tableState.dummySeat === seatPositions.left &&
                  renderDummyHandPanel('left')}
                {showDeclarerHand &&
                  tableState.declarer === seatPositions.left &&
                  renderDeclarerHandPanel('left')}
              </div>

              {/* Centrale slag + bordinfo */}
              <div
                onClick={() => {
                  if (showHeldCompletedTrick && completedTrickKey) {
                    setDismissedTrickKey(completedTrickKey);
                  }
                }}
                className="rounded-2xl bg-emerald-950/60 border border-emerald-700/60 px-3 py-2.5 flex flex-col items-center gap-2 min-w-[180px]"
              >
                <div className="flex flex-col items-center gap-0.5">
                  <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums text-emerald-100">
                    <span>
                      {t('liveTable.bordLabel')} #{tableState.boardNo ?? '—'}
                    </span>
                    <span className="text-emerald-400">·</span>
                    <span className="font-semibold text-amber-200">
                      {tableState.phase ?? t('liveTable.wachtenLabel')}
                    </span>
                  </div>
                  <div
                    data-testid="live-vulnerability-badge"
                    aria-hidden={effectiveVulnerability === null}
                    className={`text-[10px] font-semibold tracking-wide min-h-[16px] leading-4 ${
                      effectiveVulnerability === null
                        ? 'invisible'
                        : effectiveVulnerability === 'none'
                          ? 'text-emerald-200/85'
                          : 'text-rose-200'
                    }`}
                  >
                    {effectiveVulnerability !== null
                      ? `${t('liveTable.kwetsbaarheidLabel')}: ${formatVulnerabilityText(effectiveVulnerability)}`
                      : '\u00A0'}
                  </div>
                </div>

                <div className="grid grid-cols-3 grid-rows-3 gap-1 place-items-center">
                  <div className="col-start-2 row-start-1">{renderTrickSlot(seatPositions.top)}</div>
                  <div className="col-start-1 row-start-2">{renderTrickSlot(seatPositions.left)}</div>
                  <div className="col-start-2 row-start-2 text-center px-1">
                    <div className="text-[10px] text-emerald-200/80 uppercase font-semibold">
                      {t('liveTable.standLabel')}
                    </div>
                    <div
                      data-testid="live-tricks-counter"
                      className="text-xs font-mono font-bold text-white tabular-nums whitespace-nowrap"
                    >
                      {nsPair} {tableState.tricksWon.NS} / {ewPair} {tableState.tricksWon.EW}
                    </div>
                    <div
                      data-testid="live-center-score"
                      className="text-[11px] font-mono font-semibold text-amber-200 tabular-nums whitespace-nowrap min-h-[16px]"
                    >
                      {boardScore
                        ? `${t('liveTable.scoreLabel')}: ${
                            boardScore.side === 'NS'
                              ? `${nsPair} `
                              : boardScore.side === 'EW'
                                ? `${ewPair} `
                                : ''
                          }${boardScore.value}`
                        : tableState.phase === 'BOARD_FINISHED'
                          ? `${t('liveTable.scoreLabel')}: —`
                          : '\u00A0'}
                    </div>
                  </div>
                  <div className="col-start-3 row-start-2">{renderTrickSlot(seatPositions.right)}</div>
                  <div className="col-start-2 row-start-3">{renderTrickSlot(seatPositions.bottom)}</div>
                </div>
              </div>

              <div
                data-testid="live-seat-slot-right"
                data-position="right"
                className="flex flex-col items-end gap-2 min-w-0"
              >
                {renderSeatCard(seatPositions.right)}
                {showDummyPanel &&
                  tableState.dummySeat === seatPositions.right &&
                  renderDummyHandPanel('right')}
                {showDeclarerHand &&
                  tableState.declarer === seatPositions.right &&
                  renderDeclarerHandPanel('right')}
              </div>
            </div>

            {/* Onder (eigen speler) */}
            <div
              data-testid="live-seat-slot-bottom"
              data-position="bottom"
              className="flex flex-col items-center gap-2"
            >
              {renderSeatCard(seatPositions.bottom)}
              {showDummyPanel &&
                tableState.dummySeat === seatPositions.bottom &&
                renderDummyHandPanel('bottom')}
              {showDeclarerHand &&
                tableState.declarer === seatPositions.bottom &&
                renderDeclarerHandPanel('bottom')}
            </div>

            {/* Fallback voor dummy wanneer dummySeat niet aan een geldige stoel is gekoppeld */}
            {showDummyPanel &&
              !tableState.dummySeat &&
              renderDummyHandPanel('top')}

            {/* Eigen hand onderaan (vaste min-hoogte; verborgen voor toeschouwers) */}
            {isPlayer && (
              <div
                data-testid="live-own-hand"
                className="rounded-xl bg-emerald-950/80 border border-emerald-600/60 p-2.5 space-y-1.5 min-h-[108px]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-100">
                  <div className="flex items-center gap-2">
                    <span className="font-bold">{t('liveTable.eigenHandLabel')}</span>
                    <span className="text-[11px] font-mono tabular-nums text-emerald-200/80">
                      {tableState.hand.length}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="inline-flex items-center gap-1.5 text-[11px] text-emerald-100/90 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        data-testid="live-auto-singleton-checkbox"
                        checked={autoSingletonEnabled}
                        onChange={(e) => handleToggleAutoSingleton(e.target.checked)}
                        className="rounded border-emerald-500/70 accent-amber-400"
                      />
                      <span>{t('liveTable.autoSingletonLabel')}</span>
                    </label>
                    {isPlayPhase && (
                      <button
                        type="button"
                        data-testid="live-claim-btn"
                        disabled={!canClaimNow}
                        onClick={handleOpenClaimModal}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-[11px] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                      >
                        <Flag className="w-3 h-3 shrink-0" aria-hidden="true" />
                        <span>{t('liveTable.claimKnop')}</span>
                      </button>
                    )}
                  </div>
                </div>

                {ownHandGroups.length > 0 ? (
                  <div className="flex flex-wrap gap-3">
                    {ownHandGroups.map((group) => (
                      <div key={`own-${group.suit}`} className="flex flex-wrap gap-1">
                        {group.cards.map((card) =>
                          renderCardButton(
                            card,
                            canPlayOwnHand,
                            () => handlePlayCard(card, 'own'),
                            'live-own'
                          )
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-xs text-emerald-200/70 italic py-4 text-center">
                    {t('liveTable.geenKaartenLabel')}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Rechterkolom: compact biedverloop (N|O|Z|W) + biedpaneel */}
          <aside className="space-y-3">
            {/* Compact 4-koloms biedverloop met alert-markering (*) */}
            <section
              data-testid="live-auction-table"
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 shadow-sm space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                  {t('liveTable.biedverloopTitel')}
                </h2>
                <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                  {t('networkPanel.geverLabel')}:{' '}
                  {tableState.dealer ? getDisplaySeatLabel(tableState.dealer, taal) : '—'}
                </span>
              </div>

              <table className="w-full text-xs text-center border-collapse tabular-nums">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400">
                    {SEAT_ORDER.map((seat) => (
                      <th key={seat} className="py-1 font-bold">
                        {getDisplaySeatLabel(seat, taal)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {auctionRows.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-3 text-slate-400 italic">
                        {t('liveTable.geenBiedingenLabel')}
                      </td>
                    </tr>
                  ) : (
                    auctionRows.map((row, rIdx) => (
                      <tr
                        key={rIdx}
                        className="border-b border-slate-100 dark:border-slate-800 last:border-b-0"
                      >
                        {row.map((cell, cIdx) => {
                          if (!cell) {
                            return (
                              <td key={cIdx} className="py-1 text-slate-300">
                                —
                              </td>
                            );
                          }
                          const bidIndex = rIdx * 4 + cIdx - auctionStartOffset;
                          const isRedSuit = cell.call.includes('♥') || cell.call.includes('♦');
                          const canSeeDetails = canViewAlertText(tableState.role, cell.seat);
                          const detailParts = canSeeDetails
                            ? [cell.alertText, cell.explanation].filter(
                                (v): v is string => Boolean(v && v.trim())
                              )
                            : [];
                          const alertTooltip =
                            detailParts.length > 0 ? detailParts.join(' — ') : undefined;
                          const isSelected = selectedBidIndex === bidIndex;
                          const canInteract =
                            detailParts.length > 0 || canRequestBidExplanation(tableState, bidIndex);
                          return (
                            <td
                              key={cIdx}
                              title={alertTooltip}
                              className={`py-1 font-mono font-semibold ${
                                isRedSuit
                                  ? 'text-red-600 dark:text-red-400'
                                  : 'text-slate-900 dark:text-slate-100'
                              }`}
                            >
                              {canInteract ? (
                                <button
                                  type="button"
                                  data-testid={`live-auction-bid-${bidIndex}`}
                                  onClick={() => {
                                    setSelectedBidIndex((prev) =>
                                      prev === bidIndex ? null : bidIndex
                                    );
                                    setAskQuestionOpen(false);
                                  }}
                                  className={`px-1 py-0.5 rounded transition-colors cursor-pointer ${
                                    isSelected
                                      ? 'ring-2 ring-amber-400 bg-amber-50 dark:bg-amber-950/50'
                                      : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                                  }`}
                                >
                                  <span>{getDisplayCallLabel(cell.call, taal)}</span>
                                  {cell.alert ? (
                                    <span
                                      aria-label={t('liveTable.gealerteerdBodLabel')}
                                      className="ml-0.5 px-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 font-bold"
                                    >*</span>
                                  ) : null}
                                </button>
                              ) : (
                                <span>
                                  <span>{getDisplayCallLabel(cell.call, taal)}</span>
                                  {cell.alert ? (
                                    <span
                                      aria-label={t('liveTable.gealerteerdBodLabel')}
                                      className="ml-0.5 px-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 font-bold"
                                    >*</span>
                                  ) : null}
                                </span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>

              <div className="min-h-[28px] space-y-1.5">
                {(() => {
                  const selectedEntry =
                    selectedBidIndex !== null ? tableState.auction[selectedBidIndex] : null;
                  const activeDetail =
                    selectedEntry &&
                    selectedBidIndex !== null &&
                    canViewAlertText(tableState.role, selectedEntry.seat) &&
                    (selectedEntry.alertText || selectedEntry.explanation)
                      ? { ...selectedEntry, bidIndex: selectedBidIndex }
                      : latestVisibleAlert;
                  if (!activeDetail) return null;
                  const isOpponent = isOpponentSeat(tableState.role, activeDetail.seat);
                  return (
                    <div
                      data-testid={
                        isOpponent
                          ? 'live-opponent-alert-banner'
                          : 'live-bidder-alert-banner'
                      }
                      role="status"
                      className="px-2 py-1 rounded-md bg-amber-50 dark:bg-amber-950/50 border border-amber-300/80 dark:border-amber-700/70 text-[11px] text-amber-950 dark:text-amber-100 space-y-0.5"
                    >
                      <div>
                        <span className="font-bold">
                          {t('liveTable.alertMeldingLabel')} (
                          {getDisplaySeatLabel(activeDetail.seat, taal)}{' '}
                          {getDisplayCallLabel(activeDetail.call, taal)}):
                        </span>{' '}
                        {activeDetail.alertText && <span>{activeDetail.alertText}</span>}
                      </div>
                      {activeDetail.explanation && (
                        <div>
                          <span className="font-bold">{t('liveTable.uitlegLabel')}:</span>{' '}
                          <span>{activeDetail.explanation}</span>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {askableOpponentBidIndex !== null && (
                  <div className="space-y-1">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        data-testid={`live-request-explanation-btn-${askableOpponentBidIndex}`}
                        onClick={() => {
                          if (!askQuestionOpen) {
                            setAskQuestionOpen(true);
                          } else {
                            handleRequestExplanation(askableOpponentBidIndex);
                          }
                        }}
                        className="px-2 py-1 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                      >
                        {t('liveTable.uitlegVragenKnop')}
                      </button>
                    </div>
                    {askQuestionOpen && (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          maxLength={140}
                          data-testid={`live-request-explanation-input-${askableOpponentBidIndex}`}
                          value={askQuestionText}
                          onChange={(e) => setAskQuestionText(e.target.value)}
                          placeholder={t('liveTable.uitlegVraagPlaceholder')}
                          aria-label={t('liveTable.uitlegVraagPlaceholder')}
                          className="flex-1 min-w-0 px-2 py-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-[11px] text-slate-900 dark:text-slate-100"
                        />
                        <button
                          type="button"
                          data-testid={`live-request-explanation-submit-${askableOpponentBidIndex}`}
                          onClick={() => handleRequestExplanation(askableOpponentBidIndex)}
                          className="px-2 py-1 rounded-md bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                        >
                          {t('liveTable.uitlegVragenKnop')}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {visibleExplanationRequests.map((req) => {
                  const targetBid = tableState.auction[req.bidIndex];
                  const draft = explainDraftByBid[req.bidIndex] ?? '';
                  return (
                    <div
                      key={req.bidIndex}
                      data-testid={`live-explain-bid-panel-${req.bidIndex}`}
                      className="p-2 rounded-md border border-sky-300 dark:border-sky-700 bg-sky-50 dark:bg-sky-950/40 text-[11px] space-y-1.5"
                    >
                      <div className="font-semibold text-sky-950 dark:text-sky-100">
                        {t('liveTable.uitlegAanvraagTitel', {
                          seat: targetBid ? getDisplaySeatLabel(targetBid.seat, taal) : '—',
                          call: targetBid ? getDisplayCallLabel(targetBid.call, taal) : '—',
                        })}
                        {req.question ? (
                          <span className="block font-normal text-sky-900 dark:text-sky-200">
                            “{req.question}”
                          </span>
                        ) : null}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          maxLength={140}
                          data-testid={`live-explain-bid-input-${req.bidIndex}`}
                          value={draft}
                          onChange={(e) =>
                            setExplainDraftByBid((prev) => ({
                              ...prev,
                              [req.bidIndex]: e.target.value,
                            }))
                          }
                          placeholder={t('liveTable.uitlegAntwoordPlaceholder')}
                          aria-label={t('liveTable.uitlegAntwoordPlaceholder')}
                          className="flex-1 min-w-0 px-2 py-1 rounded-md border border-sky-300 dark:border-sky-700 bg-white dark:bg-slate-950 text-[11px] text-slate-900 dark:text-slate-100"
                        />
                        <button
                          type="button"
                          data-testid={`live-explain-bid-submit-${req.bidIndex}`}
                          disabled={!draft.trim()}
                          onClick={() => handleSendExplanation(req.bidIndex)}
                          className="px-2 py-1 rounded-md bg-sky-700 hover:bg-sky-800 disabled:opacity-45 disabled:cursor-not-allowed text-white text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                        >
                          {t('liveTable.uitlegVersturenKnop')}
                        </button>
                      </div>
                    </div>
                  );
                })}

                {waitingExplanationRequests.map((req) => (
                  <div
                    key={`wait-${req.bidIndex}`}
                    data-testid={`live-explanation-waiting-${req.bidIndex}`}
                    className="px-2 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-[11px] text-slate-600 dark:text-slate-300 flex items-center gap-1.5"
                  >
                    <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>{t('liveTable.uitlegGevraagdWachtLabel')}</span>
                  </div>
                ))}
              </div>
            </section>

            {/* Biedbox (1♣ t/m 7SA, Pas, X, XX + Alert) in fase BIDDING (nooit voor spec) */}
            {isBiddingPhase && isPlayer && (
              <section
                data-testid="live-bidding-box"
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 shadow-sm space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <h2 className="text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                      {t('liveTable.biedboxTitel')}
                    </h2>
                    {isActingForRobot && actingSeatForTurn && (
                      <span
                        data-testid="live-acting-robot-indicator"
                        className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-700 whitespace-nowrap"
                      >
                        {t('liveTable.namensRobotLabel', {
                          seat: getDisplaySeatLabel(actingSeatForTurn, taal),
                        })}
                      </span>
                    )}
                  </div>
                  <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      data-testid="live-bid-alert-checkbox"
                      disabled={!canBidNow}
                      checked={alertChecked}
                      onChange={(e) => {
                        const nextChecked = e.target.checked;
                        setAlertChecked(nextChecked);
                        if (!nextChecked) setAlertText('');
                      }}
                      className="rounded border-slate-300 disabled:opacity-50"
                    />
                    <span>{t('networkPanel.alertLabel')}</span>
                  </label>
                </div>

                {/* Vaste hoogte voor optioneel alert-uitlegveld (Zero Layout Shift) */}
                <div className="min-h-[34px]">
                  <input
                    type="text"
                    maxLength={140}
                    data-testid="live-bid-alert-text"
                    value={alertText}
                    disabled={!canBidNow || !alertChecked}
                    onChange={(e) => setAlertText(e.target.value)}
                    placeholder={t('liveTable.alertUitlegPlaceholder')}
                    aria-label={t('liveTable.alertUitlegPlaceholder')}
                    className={`w-full px-2 py-1 rounded-md border text-xs bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-opacity ${
                      alertChecked
                        ? 'opacity-100 border-amber-400 dark:border-amber-600'
                        : 'opacity-0 pointer-events-none border-slate-200'
                    }`}
                  />
                </div>

                <div className="grid grid-cols-5 gap-1">
                  {BID_LEVELS.map((level) =>
                    BID_SUITS.map((suit) => {
                      const rawCall = `${level}${suit}`;
                      const isRed = suit === '♥' || suit === '♦';
                      return (
                        <button
                          key={rawCall}
                          type="button"
                          data-testid={`live-bid-${rawCall}`}
                          disabled={!canBidNow}
                          onClick={() => handleBid(rawCall)}
                          className={`py-1.5 rounded-md border text-xs font-mono font-bold transition-colors tabular-nums ${
                            isRed
                              ? 'border-red-200 dark:border-red-900/70 text-red-700 dark:text-red-400 bg-red-50/40 dark:bg-red-950/20 hover:bg-red-100/70'
                              : 'border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-slate-800/70 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                          } disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer`}
                        >
                          {getDisplayCallLabel(rawCall, taal)}
                        </button>
                      );
                    })
                  )}
                </div>

                <div className="grid grid-cols-3 gap-1.5 pt-1">
                  {(['Pas', 'Dbl', 'Rdbl'] as const).map((special) => {
                    const tooltip =
                      special === 'Dbl'
                        ? t('biddingBox.doubletTooltip')
                        : special === 'Rdbl'
                          ? t('biddingBox.redoubletTooltip')
                          : undefined;
                    return (
                      <button
                        key={special}
                        type="button"
                        data-testid={`live-bid-${special}`}
                        title={tooltip}
                        aria-label={tooltip}
                        disabled={!canBidNow}
                        onClick={() => handleBid(special)}
                        className={`py-1.5 rounded-md text-xs font-bold text-white transition-colors disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer ${
                          special === 'Pas'
                            ? 'bg-emerald-700 hover:bg-emerald-800'
                            : special === 'Dbl'
                              ? 'bg-red-700 hover:bg-red-800'
                              : 'bg-blue-700 hover:bg-blue-800'
                        }`}
                      >
                        {getDisplayCallLabel(special, taal)}
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Eenvoudig server-bordresultaat in BOARD_FINISHED (geen eigen scoreberekening!) */}
            {tableState.phase === 'BOARD_FINISHED' && (
              <section
                data-testid="live-board-finished"
                className="rounded-xl border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 p-3 text-xs space-y-1"
              >
                <h2 className="font-bold text-emerald-900 dark:text-emerald-200">
                  {t('liveTable.bordKlaarTitel')}
                </h2>
                {boardResult && boardResult.contract !== undefined && (
                  <div
                    data-testid="live-board-finished-contract"
                    className="font-mono tabular-nums font-semibold text-emerald-900 dark:text-emerald-100 flex items-center gap-1.5 flex-wrap"
                  >
                    <span>
                      {t('liveTable.contractLabel')}:{' '}
                      {boardResult.contract === null
                        ? t('liveTable.rondpasLabel')
                        : `${getDisplayCallLabel(boardResult.contract, taal)}${
                            boardResult.doubled ? ` ${boardResult.doubled}` : ''
                          }${
                            boardResult.declarer
                              ? ` (${getDisplaySeatLabel(boardResult.declarer, taal)})`
                              : ''
                          }`}
                    </span>
                    {boardResult.source === 'claim' && (
                      <span
                        data-testid="live-board-finished-source"
                        className="text-[10px] font-sans font-semibold px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-200"
                      >
                        {t('liveTable.claimBronLabel')}
                      </span>
                    )}
                  </div>
                )}
                {effectiveVulnerability !== null && (
                  <div
                    data-testid="live-board-finished-vulnerability"
                    className="text-[11px] font-medium text-emerald-800 dark:text-emerald-200"
                  >
                    {t('liveTable.kwetsbaarheidLabel')}: {formatVulnerabilityText(effectiveVulnerability)}
                  </div>
                )}
                <div className="font-mono tabular-nums text-emerald-800 dark:text-emerald-100">
                  {nsPair} {tableState.tricksWon.NS} / {ewPair} {tableState.tricksWon.EW}
                </div>
                <div
                  data-testid="live-board-finished-score"
                  className="font-mono tabular-nums font-semibold text-emerald-900 dark:text-emerald-200"
                >
                  {t('liveTable.scoreLabel')}:{' '}
                  {boardScore
                    ? `${
                        boardScore.side === 'NS'
                          ? `${nsPair} `
                          : boardScore.side === 'EW'
                            ? `${ewPair} `
                            : ''
                      }${boardScore.value}`
                    : '—'}
                </div>
                {(() => {
                  const pbnLine = formatPbnBoardResultText(tableState.pbnBoardResult, {
                    sessionLabel: t('liveTable.pbnResultaatLabel'),
                    byLabel: t('liveTable.pbnResultaatDoor'),
                    origEwLabel: t('liveTable.pbnResultaatOorsprOw'),
                    origNsLabel: t('liveTable.pbnResultaatOorsprNz'),
                    formatSeat: (seat) => getDisplaySeatLabel(seat, taal),
                    formatContract: (contract) => getDisplayCallLabel(contract, taal),
                  });
                  if (!pbnLine) return null;
                  return (
                    <div
                      data-testid="live-board-finished-pbn-result"
                      className="pt-1 border-t border-emerald-200 dark:border-emerald-800 text-[11px] font-medium tabular-nums text-emerald-800 dark:text-emerald-200"
                    >
                      {pbnLine}
                    </div>
                  );
                })()}
                {tournamentId.trim() && (
                  <div
                    data-testid="live-board-result-sync"
                    className={`pt-1 min-h-[22px] flex items-center justify-between gap-2 text-[11px] ${
                      boardResultSyncState === 'idle' ? 'invisible' : ''
                    }`}
                  >
                    <span
                      className={
                        boardResultSyncState === 'error'
                          ? 'text-amber-800 dark:text-amber-300 font-medium'
                          : 'text-emerald-800/80 dark:text-emerald-200/80'
                      }
                    >
                      {boardResultSyncState === 'sending'
                        ? t('liveTable.bordResultaatBezig')
                        : boardResultSyncState === 'sent'
                          ? t('liveTable.bordResultaatOpgeslagen')
                          : boardResultSyncState === 'error'
                            ? `${t('liveTable.bordResultaatFoutMelding')}${
                                boardResultSyncError ? ` (${boardResultSyncError})` : ''
                              }`
                            : '\u00A0'}
                    </span>
                    {boardResultSyncState === 'error' && (
                      <button
                        type="button"
                        data-testid="live-board-result-retry-btn"
                        onClick={handleRetryBoardResult}
                        className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded border border-amber-400 dark:border-amber-600 bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-200 font-semibold hover:bg-amber-100 dark:hover:bg-amber-900/60 cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3" aria-hidden="true" />
                        <span>{t('liveTable.bordResultaatOpnieuwKnop')}</span>
                      </button>
                    )}
                  </div>
                )}
              </section>
            )}

            {/* Compacte, inklapbare tafelchat (alleen casual netwerktafels; read-only voor spec) */}
            {isChatVisible && (
              <section
                aria-label={t('liveTable.chatTitel')}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden"
              >
                <button
                  type="button"
                  data-testid="live-chat-toggle-btn"
                  aria-expanded={chatOpen}
                  onClick={() => setChatOpen((prev) => !prev)}
                  className="w-full px-3 py-2 flex items-center justify-between gap-2 text-xs font-bold uppercase tracking-wide text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
                >
                  <span className="inline-flex items-center gap-1.5 min-w-0">
                    <MessageSquare className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                    <span className="truncate">{t('liveTable.chatTitel')}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 shrink-0">
                    <span
                      data-testid="live-chat-unread-badge"
                      className={`inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-[10px] font-mono font-bold tabular-nums bg-amber-500 text-slate-950 ${
                        !chatOpen && unreadChatCount > 0 ? 'opacity-100' : 'opacity-0 pointer-events-none'
                      }`}
                    >
                      {unreadChatCount > 0 ? unreadChatCount : 0}
                    </span>
                  </span>
                </button>

                {chatOpen && (
                  <div
                    data-testid="live-chat-panel"
                    className="border-t border-slate-200 dark:border-slate-800 p-2.5 space-y-2"
                  >
                    <div
                      ref={chatMessagesContainerRef}
                      data-testid="live-chat-messages"
                      className="h-[180px] overflow-y-auto space-y-1.5 pr-1 text-xs"
                    >
                      {chatMessages.length === 0 ? (
                        <div className="h-full flex items-center justify-center text-slate-400 italic text-[11px]">
                          {t('liveTable.chatLeeg')}
                        </div>
                      ) : (
                        chatMessages.map((msg) => (
                          <div
                            key={msg.id}
                            data-testid={`live-chat-message-${msg.id}`}
                            className="rounded-md bg-slate-50 dark:bg-slate-800/60 px-2 py-1 space-y-0.5"
                          >
                            <div className="flex items-center justify-between gap-2 text-[10px]">
                              <span className="inline-flex items-center gap-1 min-w-0">
                                <span
                                  className={`px-1 py-0.5 rounded font-mono font-bold shrink-0 ${
                                    msg.seat === 'TD'
                                      ? 'bg-amber-200 dark:bg-amber-900 text-amber-950 dark:text-amber-100'
                                      : 'bg-emerald-100 dark:bg-emerald-950 text-emerald-900 dark:text-emerald-200'
                                  }`}
                                >
                                  {msg.seat === 'TD' ? 'TD' : getDisplaySeatLabel(msg.seat, taal)}
                                </span>
                                <span className="font-semibold text-slate-700 dark:text-slate-200 truncate">
                                  {msg.name}
                                </span>
                              </span>
                              <span className="font-mono text-slate-400 tabular-nums shrink-0">
                                {formatChatTime(msg.ts)}
                              </span>
                            </div>
                            <p className="text-[11px] leading-snug text-slate-800 dark:text-slate-100 break-words whitespace-pre-wrap">
                              {msg.text}
                            </p>
                          </div>
                        ))
                      )}
                    </div>

                    {canSendChat ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          handleSendChat();
                        }}
                        className="flex items-center gap-1.5"
                      >
                        <input
                          type="text"
                          maxLength={240}
                          data-testid="live-chat-input"
                          value={chatDraft}
                          onChange={(e) => setChatDraft(e.target.value)}
                          placeholder={t('liveTable.chatPlaceholder')}
                          aria-label={t('liveTable.chatPlaceholder')}
                          className="flex-1 min-w-0 px-2 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
                        />
                        <button
                          type="submit"
                          data-testid="live-chat-send-btn"
                          disabled={!chatDraft.trim()}
                          aria-label={t('liveTable.chatVersturenKnop')}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-emerald-700 hover:bg-emerald-800 disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <Send className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>{t('liveTable.chatVersturenKnop')}</span>
                        </button>
                      </form>
                    ) : (
                      <div
                        data-testid="live-chat-readonly-notice"
                        className="text-[11px] text-slate-500 dark:text-slate-400 italic text-center py-1"
                      >
                        {t('liveTable.chatAlleenLezen')}
                      </div>
                    )}
                  </div>
                )}
              </section>
            )}
          </aside>
        </div>

        {/* Inklapbare debug- en verbindingslaag — alleen in DEV / VITE_DEBUG_PANEL=true */}
        {debugEnabled && (
          <NetworkPanel
            isOpen={isDebugOpen}
            onToggleOpen={() => setIsDebugOpen((prev) => !prev)}
            status={status}
            serverUrl={serverUrl}
            tableId={tableId}
            token={token}
            clientName={clientName}
            role={tableState.role}
            currentSeq={tableState.currentSeq}
            lastSeq={tableState.lastSeq}
            messageLog={messageLog}
            onServerUrlChange={setServerUrl}
            onTableIdChange={setTableId}
            onTokenChange={setToken}
            onClientNameChange={setClientName}
            onConnect={handleConnect}
            onReconnect={handleReconnect}
            onDisconnect={handleDisconnect}
            onClearLog={() => setMessageLog([])}
          />
        )}
        {/* Claim-dialoog met verplicht tekstvak voor uitleg */}
        {isClaimModalOpen && (
          <div
            data-testid="live-claim-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="live-claim-modal-title"
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
            onClick={(e) => {
              if (e.target === e.currentTarget) setIsClaimModalOpen(false);
            }}
          >
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-md w-full p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2
                  id="live-claim-modal-title"
                  className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2"
                >
                  <Flag className="w-4 h-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                  <span>{t('liveTable.claimModalTitel')}</span>
                </h2>
                <button
                  type="button"
                  onClick={() => setIsClaimModalOpen(false)}
                  aria-label={t('liveTable.claimAnnuleerKnop')}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="live-claim-tricks-input"
                  className="text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-between"
                >
                  <span>{t('liveTable.claimSlagenLabel')}</span>
                  <span className="font-mono tabular-nums text-amber-700 dark:text-amber-400 font-bold">
                    {claimTricks} / {remainingTricks}
                  </span>
                </label>
                <input
                  id="live-claim-tricks-input"
                  data-testid="live-claim-tricks-input"
                  type="range"
                  min={0}
                  max={remainingTricks}
                  value={Math.min(claimTricks, remainingTricks)}
                  onChange={(e) => setClaimTricks(Number(e.target.value))}
                  className="w-full accent-amber-500"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="live-claim-reason-input"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  {t('liveTable.claimRedenLabel')}
                </label>
                <textarea
                  id="live-claim-reason-input"
                  data-testid="live-claim-reason-input"
                  rows={3}
                  value={claimReason}
                  onChange={(e) => setClaimReason(e.target.value)}
                  placeholder={t('liveTable.claimRedenPlaceholder')}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  data-testid="live-claim-cancel-btn"
                  onClick={() => setIsClaimModalOpen(false)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {t('liveTable.claimAnnuleerKnop')}
                </button>
                <button
                  type="button"
                  data-testid="live-claim-submit-btn"
                  disabled={!claimReason.trim() || !canClaimNow}
                  onClick={handleSubmitClaim}
                  className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                >
                  {t('liveTable.claimIndienenKnop')}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Bevestigingsdialoog voor vrijgeven van een niet-verbonden menselijke stoel */}
        {releaseConfirmSeat && (
          <div
            data-testid="live-release-seat-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="live-release-seat-modal-title"
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
            onClick={(e) => {
              if (e.target === e.currentTarget) setReleaseConfirmSeat(null);
            }}
          >
            <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl p-4 space-y-3 text-slate-900 dark:text-slate-100">
              <div className="flex items-center justify-between gap-2">
                <h2
                  id="live-release-seat-modal-title"
                  className="text-sm font-bold text-slate-900 dark:text-white"
                >
                  {t('liveTable.stoelVrijgevenTitel')}
                </h2>
                <button
                  type="button"
                  aria-label={t('liveTable.stoelVrijgevenAnnuleerKnop')}
                  onClick={() => setReleaseConfirmSeat(null)}
                  className="p-1 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {t('liveTable.stoelVrijgevenBevestiging', {
                  seat: getFullSeatName(releaseConfirmSeat, taal),
                })}
              </p>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  data-testid="live-release-seat-cancel-btn"
                  onClick={() => setReleaseConfirmSeat(null)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {t('liveTable.stoelVrijgevenAnnuleerKnop')}
                </button>
                <button
                  type="button"
                  data-testid="live-release-seat-confirm-btn"
                  onClick={() => void handleReleaseSeat(releaseConfirmSeat)}
                  className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
                >
                  {t('liveTable.stoelVrijgevenBevestigKnop')}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Paarselectie-dialoog voor clubzitting-PBN op casual tafels */}
        {pbnModalOpen && pbnOverview && (
          <div
            data-testid="live-pbn-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="live-pbn-modal-title"
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
            onClick={(e) => {
              if (e.target === e.currentTarget && !pbnBusy) {
                setPbnModalOpen(false);
                setPbnOverview(null);
              }
            }}
          >
            <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl p-4 sm:p-5 space-y-3 text-slate-900 dark:text-slate-100">
              <div className="flex items-center justify-between gap-2">
                <h2
                  id="live-pbn-modal-title"
                  className="text-sm font-bold text-slate-900 dark:text-white"
                >
                  {t('liveTable.pbnModalTitel')}
                </h2>
                <button
                  type="button"
                  aria-label={t('liveTable.pbnAnnuleerKnop')}
                  disabled={pbnBusy}
                  onClick={() => {
                    setPbnModalOpen(false);
                    setPbnOverview(null);
                  }}
                  className="p-1 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                {t('liveTable.pbnRotatieHint')}
              </p>

              {pbnOverview.lijnen.length > 0 && (
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {t('liveTable.pbnLijnLabel')}
                  </label>
                  <select
                    data-testid="live-pbn-lijn-select"
                    value={pbnSelectedLijn ?? ''}
                    onChange={(e) => {
                      const nextLijn = e.target.value || null;
                      setPbnSelectedLijn(nextLijn);
                      const nextPairs = filterClubavondParenOpLijn(pbnOverview.paren, nextLijn);
                      if (nextPairs[0]) setPbnSelectedPaarId(nextPairs[0].id);
                    }}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs"
                  >
                    <option value="">{t('liveTable.pbnAlleLijnen')}</option>
                    {pbnOverview.lijnen.map((lijn) => (
                      <option key={lijn} value={lijn}>
                        {lijn}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="space-y-1">
                <label
                  htmlFor="live-pbn-pair-select"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  {t('liveTable.pbnKiesPaarLabel')}
                </label>
                <select
                  id="live-pbn-pair-select"
                  data-testid="live-pbn-pair-select"
                  value={pbnSelectedPaarId}
                  onChange={(e) => setPbnSelectedPaarId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs tabular-nums"
                >
                  {filterClubavondParenOpLijn(pbnOverview.paren, pbnSelectedLijn).map((paar) => (
                    <option key={paar.id} value={paar.id}>
                      {paar.lijn ? `${paar.lijn} · ` : ''}
                      {t('liveTable.pbnPaarPrefix')} {paar.paarLabel}
                      {paar.namen ? ` (${paar.namen})` : ''} —{' '}
                      {t('liveTable.pbnPaarSamenvatting', {
                        total: paar.borden.length,
                        ns: paar.aantalNz,
                        ew: paar.aantalOw,
                      })}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  data-testid="live-pbn-cancel-btn"
                  disabled={pbnBusy}
                  onClick={() => {
                    setPbnModalOpen(false);
                    setPbnOverview(null);
                  }}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {t('liveTable.pbnAnnuleerKnop')}
                </button>
                <button
                  type="button"
                  data-testid="live-pbn-confirm-btn"
                  disabled={pbnBusy || !pbnSelectedPaarId}
                  onClick={() => void handleConfirmPbnUpload()}
                  className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold disabled:opacity-45 cursor-pointer"
                >
                  {t('liveTable.pbnBevestigKnop')}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Sessieoverzicht-modal voor casual netwerktafels */}
        {summaryModalOpen && (
          <div
            data-testid="live-summary-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="live-summary-modal-title"
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
            onClick={(e) => {
              if (e.target === e.currentTarget) setSummaryModalOpen(false);
            }}
          >
            <div className="w-full max-w-3xl max-h-[85vh] flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden text-slate-900 dark:text-slate-100">
              <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
                <div className="min-w-0">
                  <h2
                    id="live-summary-modal-title"
                    className="text-sm font-bold text-slate-900 dark:text-white truncate"
                  >
                    {t('liveTable.overzichtTitel')}
                  </h2>
                  {summaryData?.pbnLabel && (
                    <p
                      data-testid="live-summary-pbn-label"
                      className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate"
                    >
                      {summaryData.pbnLabel}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  data-testid="live-summary-close-btn"
                  aria-label={t('liveTable.overzichtSluitKnop')}
                  onClick={() => setSummaryModalOpen(false)}
                  className="p-1 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              {summaryData && (
                <div className="px-4 py-2 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums shrink-0">
                  <span className="font-medium text-slate-600 dark:text-slate-300">
                    {t('liveTable.overzichtAantalBorden', {
                      count: summaryData.totalBoardsPlayed,
                    })}
                  </span>
                  <span
                    data-testid="live-summary-total-score"
                    className="font-mono font-bold text-slate-900 dark:text-white"
                  >
                    {t('liveTable.overzichtTotaalLabel')}:{' '}
                    {summaryData.totalNsScore > 0
                      ? `+${summaryData.totalNsScore}`
                      : String(summaryData.totalNsScore)}
                  </span>
                </div>
              )}

              <div className="p-4 overflow-auto flex-1">
                {summaryLoading && !summaryData && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-6">
                    {t('liveTable.overzichtLaden')}
                  </p>
                )}
                {summaryError && (
                  <p className="text-xs text-red-700 dark:text-red-400 text-center py-4">
                    {summaryError}
                  </p>
                )}
                {summaryData && summaryData.boards.length === 0 && (
                  <p
                    data-testid="live-summary-empty"
                    className="text-xs text-slate-500 dark:text-slate-400 italic text-center py-8"
                  >
                    {t('liveTable.overzichtGeenBorden')}
                  </p>
                )}
                {summaryData &&
                  summaryData.boards.length > 0 &&
                  (() => {
                    const hasPbnResults = summaryData.boards.some((b) => Boolean(b.pbnBoardResult));
                    const formatSignedScore = (score: number): string =>
                      score > 0 ? `+${score}` : String(score);
                    return (
                      <table className="w-full text-xs border-collapse tabular-nums">
                        <thead>
                          <tr className="border-b border-slate-200 dark:border-slate-700 text-left text-slate-600 dark:text-slate-300">
                            <th className="py-1.5 pr-2 font-bold">{t('liveTable.overzichtBordKolom')}</th>
                            <th className="py-1.5 pr-2 font-bold">{t('liveTable.overzichtContractKolom')}</th>
                            <th className="py-1.5 pr-2 font-bold">{t('liveTable.overzichtDoorKolom')}</th>
                            <th className="py-1.5 pr-2 font-bold">{t('liveTable.overzichtResultaatKolom')}</th>
                            <th className="py-1.5 pr-2 font-bold text-right">
                              {t('liveTable.overzichtScoreNsKolom')}
                            </th>
                            {hasPbnResults && (
                              <th
                                data-testid="live-summary-col-pbn"
                                className="py-1.5 pl-2 font-bold"
                              >
                                {t('liveTable.overzichtClubzittingKolom')}
                              </th>
                            )}
                          </tr>
                        </thead>
                        <tbody>
                          {summaryData.boards.map((board) => {
                            const isPassedOut =
                              board.contract === null || board.result === 'Rondpas';
                            const pbnText = hasPbnResults
                              ? formatPbnBoardResultText(board.pbnBoardResult, {
                                  sessionLabel: '',
                                  byLabel: t('liveTable.pbnResultaatDoor'),
                                  origEwLabel: t('liveTable.pbnResultaatOorsprOw'),
                                  origNsLabel: t('liveTable.pbnResultaatOorsprNz'),
                                  formatSeat: (seat) => getDisplaySeatLabel(seat, taal),
                                  formatContract: (contract) => getDisplayCallLabel(contract, taal),
                                })
                              : null;
                            return (
                              <tr
                                key={`${board.boardNo}-${board.finishedAt}`}
                                className="border-b border-slate-100 dark:border-slate-800/80"
                              >
                                <td className="py-1.5 pr-2 font-mono font-semibold">
                                  {board.boardNo}
                                </td>
                                <td className="py-1.5 pr-2 font-mono">
                                  {board.contract === null
                                    ? t('liveTable.overzichtRondpas')
                                    : getDisplayCallLabel(board.contract, taal)}
                                </td>
                                <td className="py-1.5 pr-2">
                                  {board.declarer
                                    ? getDisplaySeatLabel(board.declarer, taal)
                                    : '—'}
                                </td>
                                <td className="py-1.5 pr-2 font-mono">
                                  {isPassedOut
                                    ? t('liveTable.overzichtRondpas')
                                    : board.result || '—'}
                                </td>
                                <td className="py-1.5 pr-2 font-mono font-semibold text-right">
                                  {formatSignedScore(board.nsScore)}
                                </td>
                                {hasPbnResults && (
                                  <td className="py-1.5 pl-2 text-[11px] text-slate-600 dark:text-slate-300">
                                    {pbnText ?? '—'}
                                  </td>
                                )}
                              </tr>
                            );
                          })}
                        </tbody>
                        <tfoot>
                          <tr className="border-t-2 border-slate-200 dark:border-slate-700 font-bold">
                            <td colSpan={4} className="py-2 pr-2">
                              {t('liveTable.overzichtTotaalLabel')}
                            </td>
                            <td className="py-2 pr-2 font-mono text-right">
                              {formatSignedScore(summaryData.totalNsScore)}
                            </td>
                            {hasPbnResults && <td className="py-2 pl-2" />}
                          </tr>
                        </tfoot>
                      </table>
                    );
                  })()}
              </div>
            </div>
          </div>
        )}

        <CallTdModal
          open={callTdModalOpen}
          boardNo={tableState.boardNo}
          busy={callTdBusy}
          error={callTdError}
          onCancel={() => {
            if (!callTdBusy) {
              setCallTdModalOpen(false);
              setCallTdError(null);
            }
          }}
          onSubmit={(payload) => void handleCallTdSubmit(payload)}
        />
      </main>
    </div>
  );
}
