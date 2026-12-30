import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type ReactElement,
} from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileDown,
  Flag,
  KeyRound,
  Layers,
  Link2,
  List,
  LogOut,
  PauseCircle,
  Play,
  PlayCircle,
  Plus,
  PlusCircle,
  RefreshCw,
  RotateCcw,
  Shield,
  Table2,
  Trash2,
  Upload,
  UserMinus,
  Users,
} from 'lucide-react';
import { useTranslation } from '../i18n';
import {
  berekenDoubleDummySlagen,
  berekenParScoreVanMatrix,
  parseDealFromPbn,
} from '../engine/double-dummy';
import { parsePBN } from '../engine/pbn';
import type { Seat } from '../network/protocol';
import { Kleur } from '../types/cards';
import type { Vulnerability } from '../types/dealer';
import {
  converteerStandaardBewegingNaarLoopschema,
  type LoopschemaData,
} from '../utils/importers/loopschemaImporter';
import { getStoredPreferences } from '../utils/playerPreferences';
import { TdOnlineTournamentPanel } from './TdOnlineTournamentPanel';
import {
  formatEuropeanDateTime,
  getStoredTdToken,
  subscribeOnlineClientResponse,
  updateOnlineTournament,
  type OnlineClientResponseLog,
} from '../network/onlineTournamentClient';
import {
  TD_ADDRESS_BOOK_UPDATED_EVENT,
  clearTdAddressBook,
  exportTdAddressBookJson,
  importTdAddressBookJson,
  loadTdAddressBook,
  type TdAddressBookData,
} from '../storage/tdAddressBook';
import {
  BACKUP_SNOOZE_DAYS,
  LOCAL_BACKUP_UPDATED_EVENT,
  exportLocalBackupJson,
  getLocalBackupStats,
  importLocalBackupJson,
  markBackupCompleted,
  snoozeBackupReminder,
  type LocalBackupStats,
} from '../storage/localBackup';
import { TdLoopschemaPanel } from './TdLoopschemaPanel';
import { TdQrCode } from './TdQrCode';
import {
  berekenAantalSpellenVoorLoopschema,
  buildGenerateRoundPath,
  buildGenerateRoundPayload,
  buildMovementRequestBody,
  buildPairsPayload,
  extractMovementStatusSummary,
  genereerStandaardParenLijst,
  movementHeeftRondePaarKoppelingen,
  movementHeeftServerPaarSleutels,
  parsePairsFromStatus,
  parsePairsSaveFeedback,
  planParenSyncVoorRonde,
  sorteerLoopschemaPerSpelgroepVoorOnline,
  type FlexibleMovementInput,
  type TdNormalizedMovementPayload,
  type TdRegisteredPair,
} from './tdTournamentSetup';

const TD_SEATS: readonly Seat[] = ['N', 'O', 'Z', 'W'] as const;
const TD_DISPLAY_SEATS: readonly Seat[] = ['N', 'Z', 'O', 'W'] as const;

export type TdTournamentMode = 'online' | 'physical';

export interface TdSession {
  tdToken: string;
  tdId?: string;
  email?: string;
  displayName?: string;
  expiresAt?: string;
}

export interface TdTournamentBoard {
  boardNo: number;
  deal?: string;
  dealer?: string;
  vulnerability?: string;
  verificationHash?: string;
  generatedAt?: string;
  generatedBy?: string;
  createdAt?: string;
  ddUpdatedAt?: string;
  hasDd?: boolean;
  parScoreNs?: string;
}

export interface TdPbnDdBoardInput {
  boardNo: number;
  deal: string;
  vulnerability: 'none' | 'ns' | 'ew' | 'all';
}

export interface TdBoardDdTricks {
  C: number;
  D: number;
  H: number;
  S: number;
  NT: number;
}

export interface TdBoardDdPayload {
  boardNo: number;
  tricks: {
    N: TdBoardDdTricks;
    E: TdBoardDdTricks;
    S: TdBoardDdTricks;
    W: TdBoardDdTricks;
  };
  parScoreNs: string;
  parContracts?: string[];
  optimumResultTable?: Record<string, number>;
  engine?: string;
}

export interface TdBoardDdWorkerEntry {
  optimumResultTable?: Record<string, number>;
  optimumScore?: string;
  engine?: string;
}

export interface TdBoardsDdUploadPayload {
  results: Record<string, TdBoardDdWorkerEntry>;
}

export interface TdImportedBoardDd {
  optimumResultTable?: Record<string, number>;
  optimumScore?: string;
  engine?: string;
}

export interface TdImportedBoardPayload {
  boardNo: number;
  dealer: 'N' | 'E' | 'S' | 'W';
  vulnerable: 'None' | 'NS' | 'EW' | 'All';
  deal: string;
  dd?: TdImportedBoardDd;
}

export interface TdImportBoardsResult {
  ok: boolean;
  importRes: TdAdminRequestResult;
  conflict: boolean;
  unauthorized: boolean;
  boards?: TdTournamentBoard[];
  boardCount?: number;
  refreshedPbnText: string | null;
}

export interface TournamentStatusSnapshot {
  title?: string;
  status?: string;
  mode?: TdTournamentMode;
  ownerTdId?: string;
  currentRound?: number;
  totalRounds?: number;
  tableCount?: number;
  boardCount?: number;
  flagCount?: number;
  pairCount?: number;
  hasMovement?: boolean;
  movementName?: string;
  movementRoundCount?: number;
  movementRound1HasPairKeys?: boolean;
}

export interface TdAdminRequestOptions {
  workerUrl: string;
  path: string;
  method: 'GET' | 'POST';
  tdToken: string;
  body?: Record<string, unknown>;
  fetchImpl?: typeof fetch;
}

export interface TdAdminRequestResult {
  ok: boolean;
  status: number | null;
  data: unknown;
  errorCode?:
    | 'INVALID_URL'
    | 'MISSING_TOKEN'
    | 'BAD_REQUEST'
    | 'UNAUTHORIZED'
    | 'NOT_FOUND'
    | 'BAD_GATEWAY'
    | 'HTTP_ERROR'
    | 'NETWORK_ERROR';
  errorMessage?: string;
}

export type TdAssignmentStatus = 'assigned' | 'paused' | 'completed' | (string & {});

export interface TdSeatAssignment {
  name?: string;
}

export interface TdBoardResult {
  boardNo?: number;
  contract?: string;
  declarer?: string;
  tricks?: number;
  scoreNS?: number;
  scoreEW?: number;
  score?: number;
  summary?: string;
}

export interface TdReviewFlag {
  id?: string;
  tableId?: string;
  round?: number;
  boardNo?: number;
  seat?: string;
  reason: string;
  createdAt?: string;
}

export interface TdNextRoundActionState {
  nextRound: number;
  canGenerateNext: boolean;
  disabledReason: 'finished' | 'max_reached' | null;
}

export interface TdTableAssignment {
  tableId: string;
  round: number;
  seats: Partial<Record<Seat, TdSeatAssignment>>;
  status: TdAssignmentStatus;
  nsPairKey?: string;
  ewPairKey?: string;
  results?: TdBoardResult[];
}

export type TdInviteRole = Seat | 'spec';

export interface TdSeatInvite {
  tableId: string;
  role: TdInviteRole;
  token: string;
  name?: string;
  replaced?: boolean;
}

export interface TdTableInvites {
  tableId: string;
  invites: Partial<Record<TdInviteRole, TdSeatInvite>>;
}

export interface TdTournamentSummary {
  tournamentId: string;
  title?: string;
  status?: string;
  mode?: TdTournamentMode;
  ownerTdId?: string;
  currentRound?: number;
  totalRounds?: number;
  updatedAt?: string;
}

export interface TdDashboardProps {
  initialWorkerUrl?: string;
  initialTournamentId?: string;
  initialPlayerBaseUrl?: string;
  initialTdToken?: string;
  initialTdSession?: TdSession | null;
  initialTournaments?: TdTournamentSummary[];
  initialIncludeFinished?: boolean;
  initialConfirmingFinish?: boolean;
  initialStatus?: TournamentStatusSnapshot | null;
  initialAssignments?: TdTableAssignment[];
  initialInvites?: TdTableInvites | null;
  initialTableInvites?: TdTableInvites[];
  initialReplacedToken?: string | null;
  initialLastResponse?: unknown;
  initialPairs?: TdRegisteredPair[];
  initialMovement?: LoopschemaData | null;
  initialGenerateRound?: string;
  initialTablePrefix?: string;
  initialInitTables?: boolean;
  initialFlags?: TdReviewFlag[];
  initialConfirmingNextRound?: boolean;
  initialGenerateWarnings?: string[];
  initialGenerateMissingPairKeys?: string[];
  initialBoards?: TdTournamentBoard[];
  initialBoardCount?: number | null;
  initialDdCount?: number;
  initialPendingImportBoards?: TdImportedBoardPayload[] | null;
  initialMode?: TdTournamentMode;
  onOnlineTournamentStatusChanged?: () => void;
  onTdSessionChange?: (session: TdSession | null) => void;
  onExit?: () => void;
}

/**
 * Bouwt het endpoint-pad voor GET /tournaments (optioneel inclusief afgeronde toernooien).
 */
export function buildTournamentsListPath(includeFinished: boolean): string {
  return includeFinished ? '/tournaments?includeFinished=1' : '/tournaments';
}

/**
 * Leest het toernooienoverzicht uit de GET /tournaments respons.
 */
export function parseTournamentsListResponse(data: unknown): TdTournamentSummary[] {
  if (!data || typeof data !== 'object') return [];
  const rawList = (data as { tournaments?: unknown }).tournaments;
  if (!Array.isArray(rawList)) return [];

  const result: TdTournamentSummary[] = [];
  for (const item of rawList) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const id = typeof obj.tournamentId === 'string' ? obj.tournamentId.trim() : '';
    if (!id) continue;
    const mode =
      obj.mode === 'online' || obj.mode === 'physical' ? obj.mode : undefined;
    const ownerTdId =
      typeof obj.ownerTdId === 'string' && obj.ownerTdId.trim()
        ? obj.ownerTdId.trim()
        : undefined;
    result.push({
      tournamentId: id,
      ...(typeof obj.title === 'string' ? { title: obj.title } : {}),
      ...(typeof obj.status === 'string' ? { status: obj.status } : {}),
      ...(mode ? { mode } : {}),
      ...(ownerTdId ? { ownerTdId } : {}),
      ...(typeof obj.currentRound === 'number' ? { currentRound: obj.currentRound } : {}),
      ...(typeof obj.totalRounds === 'number' ? { totalRounds: obj.totalRounds } : {}),
      ...(typeof obj.updatedAt === 'string' ? { updatedAt: obj.updatedAt } : {}),
    });
  }
  return result;
}

/**
 * Herstelt bestaande tafels (zonder stoeltokens) uit de `tables`-array van GET /tournaments/<id>/status.
 */
export function parseTournamentTablesFromStatus(data: unknown): TdTableAssignment[] {
  if (!data || typeof data !== 'object') return [];
  const rawTables = (data as { tables?: unknown }).tables;
  if (!Array.isArray(rawTables)) return [];

  const result: TdTableAssignment[] = [];
  for (const entry of rawTables) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Record<string, unknown>;
    const tableId = typeof obj.tableId === 'string' ? obj.tableId.trim() : '';
    if (!tableId) continue;
    const round =
      typeof obj.round === 'number' && Number.isFinite(obj.round) ? Math.floor(obj.round) : 1;
    result.push(parseTableAssignmentResponse(obj, { tableId, round }));
  }
  return result;
}

function parseSingleBoardResult(raw: unknown): TdBoardResult | null {
  if (typeof raw === 'string' && raw.trim()) {
    return { summary: raw.trim() };
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return null;
  }
  const obj = raw as Record<string, unknown>;
  const boardNoRaw = obj.boardNo ?? obj.boardNumber ?? obj.board;
  const boardNo =
    typeof boardNoRaw === 'number' && Number.isFinite(boardNoRaw)
      ? Math.floor(boardNoRaw)
      : undefined;
  const contract =
    typeof obj.contract === 'string' && obj.contract.trim() ? obj.contract.trim() : undefined;
  const declarer =
    typeof obj.declarer === 'string' && obj.declarer.trim() ? obj.declarer.trim() : undefined;
  const tricksRaw = obj.tricks ?? obj.tricksWon ?? obj.tricksNS;
  const tricks =
    typeof tricksRaw === 'number' && Number.isFinite(tricksRaw) ? Math.floor(tricksRaw) : undefined;
  const scoreNsRaw = obj.scoreNS ?? obj.nsScore;
  const scoreNS =
    typeof scoreNsRaw === 'number' && Number.isFinite(scoreNsRaw) ? scoreNsRaw : undefined;
  const scoreEwRaw = obj.scoreEW ?? obj.ewScore;
  const scoreEW =
    typeof scoreEwRaw === 'number' && Number.isFinite(scoreEwRaw) ? scoreEwRaw : undefined;
  const score =
    typeof obj.score === 'number' && Number.isFinite(obj.score) ? obj.score : undefined;
  const summary =
    typeof obj.summary === 'string' && obj.summary.trim()
      ? obj.summary.trim()
      : typeof obj.result === 'string' && obj.result.trim()
        ? obj.result.trim()
        : undefined;

  if (
    boardNo === undefined &&
    contract === undefined &&
    declarer === undefined &&
    tricks === undefined &&
    scoreNS === undefined &&
    scoreEW === undefined &&
    score === undefined &&
    summary === undefined
  ) {
    return null;
  }

  return {
    ...(boardNo !== undefined ? { boardNo } : {}),
    ...(contract !== undefined ? { contract } : {}),
    ...(declarer !== undefined ? { declarer } : {}),
    ...(tricks !== undefined ? { tricks } : {}),
    ...(scoreNS !== undefined ? { scoreNS } : {}),
    ...(scoreEW !== undefined ? { scoreEW } : {}),
    ...(score !== undefined ? { score } : {}),
    ...(summary !== undefined ? { summary } : {}),
  };
}

/**
 * Leest beschikbare borduitslagen/scores per tafel uit een tabelobject in `GET /status`.
 */
export function parseTableResults(obj: Record<string, unknown>): TdBoardResult[] {
  const listRaw = obj.results ?? obj.boardResults;
  if (Array.isArray(listRaw)) {
    const out: TdBoardResult[] = [];
    for (const entry of listRaw) {
      const parsed = parseSingleBoardResult(entry);
      if (parsed) out.push(parsed);
    }
    if (out.length > 0) return out;
  }

  const singleCandidate = obj.result ?? obj.lastResult ?? obj.scoreSummary;
  if (singleCandidate !== undefined) {
    const parsedSingle = parseSingleBoardResult(singleCandidate);
    if (parsedSingle) return [parsedSingle];
  }

  const direct = parseSingleBoardResult(obj);
  return direct ? [direct] : [];
}

/**
 * Leest review-flags (`tableId`, `round`, `boardNo`, `seat`, `reason`) uit `GET /tournaments/<id>/status`.
 */
export function parseTournamentFlagsFromStatus(data: unknown): TdReviewFlag[] {
  if (!data || typeof data !== 'object') return [];
  const rawFlags = (data as { flags?: unknown }).flags;
  if (!Array.isArray(rawFlags)) return [];

  const out: TdReviewFlag[] = [];
  for (const item of rawFlags) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const reason =
      typeof obj.reason === 'string' && obj.reason.trim()
        ? obj.reason.trim()
        : typeof obj.message === 'string' && obj.message.trim()
          ? obj.message.trim()
          : '';
    if (!reason) continue;
    const id = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : undefined;
    const tableId =
      typeof obj.tableId === 'string' && obj.tableId.trim()
        ? obj.tableId.trim()
        : typeof obj.table === 'string' && obj.table.trim()
          ? obj.table.trim()
          : undefined;
    const roundRaw = obj.round ?? obj.roundNumber;
    const round =
      typeof roundRaw === 'number' && Number.isFinite(roundRaw) ? Math.floor(roundRaw) : undefined;
    const boardRaw = obj.boardNo ?? obj.boardNumber ?? obj.board;
    const boardNo =
      typeof boardRaw === 'number' && Number.isFinite(boardRaw) ? Math.floor(boardRaw) : undefined;
    const seat =
      typeof obj.seat === 'string' && obj.seat.trim()
        ? obj.seat.trim()
        : typeof obj.role === 'string' && obj.role.trim()
          ? obj.role.trim()
          : undefined;
    const createdAt =
      typeof obj.createdAt === 'string' && obj.createdAt.trim() ? obj.createdAt.trim() : undefined;

    out.push({
      ...(id ? { id } : {}),
      ...(tableId ? { tableId } : {}),
      ...(round !== undefined ? { round } : {}),
      ...(boardNo !== undefined ? { boardNo } : {}),
      ...(seat ? { seat } : {}),
      reason,
      ...(createdAt ? { createdAt } : {}),
    });
  }
  return out;
}

/**
 * Bepaalt of de volgende ronde (`currentRound + 1`) gegenereerd mag worden
 * of dat het toernooi al afgerond is / alle rondes al gestart zijn.
 */
export function bepaalVolgendeRondeActieStatus(
  statusData?: TournamentStatusSnapshot | null
): TdNextRoundActionState {
  const currentRound =
    typeof statusData?.currentRound === 'number' && Number.isFinite(statusData.currentRound)
      ? Math.max(0, Math.floor(statusData.currentRound))
      : 0;
  const totalRounds =
    typeof statusData?.totalRounds === 'number' && Number.isFinite(statusData.totalRounds)
      ? Math.floor(statusData.totalRounds)
      : undefined;
  const nextRound = currentRound + 1;

  if (statusData?.status === 'finished') {
    return { nextRound, canGenerateNext: false, disabledReason: 'finished' };
  }
  if (totalRounds !== undefined && totalRounds >= 1 && currentRound >= totalRounds) {
    return { nextRound, canGenerateNext: false, disabledReason: 'max_reached' };
  }
  return { nextRound, canGenerateNext: true, disabledReason: null };
}

/**
 * Werkt toernooistatus en tafelstatussen direct bij na `POST /pause-all` of `POST /resume-all`.
 * Behoudt `completed`-tafels en overschrijft nooit een reeds `finished`-toernooi.
 */
export function applyHallStatusAfterAction(opts: {
  prevStatus: TournamentStatusSnapshot | null;
  prevAssignments: readonly TdTableAssignment[];
  responseData: unknown;
  fallbackTournamentStatus: 'active' | 'paused';
  fallbackTableStatus: 'assigned' | 'paused';
}): { status: TournamentStatusSnapshot; assignments: TdTableAssignment[] } {
  const respObj =
    opts.responseData && typeof opts.responseData === 'object'
      ? (opts.responseData as Record<string, unknown>)
      : null;

  const isAlreadyFinished = opts.prevStatus?.status === 'finished';
  const serverStatus =
    respObj && typeof respObj.status === 'string' && respObj.status.trim()
      ? respObj.status.trim()
      : undefined;

  const nextStatusString = isAlreadyFinished
    ? 'finished'
    : serverStatus || opts.fallbackTournamentStatus;

  const nextStatus: TournamentStatusSnapshot = {
    ...(opts.prevStatus ?? {}),
    status: nextStatusString,
  };

  const hasServerTables = respObj !== null && Array.isArray(respObj.tables);
  const nextAssignments = hasServerTables
    ? parseTournamentTablesFromStatus(respObj)
    : updateAssignmentStatus(opts.prevAssignments, 'ALL', opts.fallbackTableStatus);

  return {
    status: nextStatus,
    assignments: nextAssignments,
  };
}

/**
 * Markeert het afgeronde toernooi in de lokale registry-lijst als `finished`.
 */
export function applyFinishedTournamentStatus(
  tournaments: readonly TdTournamentSummary[],
  tournamentId: string
): TdTournamentSummary[] {
  const target = tournamentId.trim();
  return tournaments.map((item) =>
    item.tournamentId === target ? { ...item, status: 'finished' } : item
  );
}

/**
 * Formatteert de meertalige kaartlegenda voor het TD-scherm.
 */
export function formatLocalizedCardLegend(lang: 'nl' | 'en' | 'fr'): string {
  if (lang === 'en') return '♠ ♥ ♦ ♣ · Ace (A), King (K), Queen (Q), Jack (J)';
  if (lang === 'fr') return '♠ ♥ ♦ ♣ · As (A), Roi (R), Dame (D), Valet (V)';
  return '♠ ♥ ♦ ♣ · Aas (A), Heer (H), Vrouw (V), Boer (B)';
}

/**
 * Formatteert een enkele PBN-hand (S.H.D.C) met taalspecifieke rangletters en kleursymbolen.
 */
export function formatLocalizedPbnHand(pbnHand: string, lang: 'nl' | 'en' | 'fr'): string {
  const parts = pbnHand.trim().split('.');
  const suits = ['♠', '♥', '♦', '♣'] as const;
  const mapRanks = (suitText: string): string => {
    const cleaned = suitText.trim();
    if (!cleaned) return '—';
    const mapped = cleaned
      .replace(/T/g, '10')
      .replace(/K/g, lang === 'nl' ? 'H' : lang === 'fr' ? 'R' : 'K')
      .replace(/Q/g, lang === 'nl' ? 'V' : lang === 'fr' ? 'D' : 'Q')
      .replace(/J/g, lang === 'nl' ? 'B' : lang === 'fr' ? 'V' : 'J');
    return mapped;
  };
  return suits.map((sym, idx) => `${sym} ${mapRanks(parts[idx] ?? '')}`).join(' · ');
}

function formatLocalizedDealHands(
  pbnDeal: string,
  lang: 'nl' | 'en' | 'fr'
): Array<{ seatLabel: string; handText: string }> {
  const trimmed = pbnDeal.trim();
  const prefixMatch = trimmed.match(/^([NESW]):(.+)$/i);
  if (!prefixMatch) return [];
  const startChar = prefixMatch[1].toUpperCase();
  const handParts = prefixMatch[2].trim().split(/\s+/);
  const order: Array<'N' | 'E' | 'S' | 'W'> = ['N', 'E', 'S', 'W'];
  const startIdx = order.indexOf(startChar as 'N' | 'E' | 'S' | 'W');
  if (startIdx < 0) return [];
  const seatLabelFor = (s: 'N' | 'E' | 'S' | 'W'): string => {
    if (lang === 'nl') {
      if (s === 'E') return 'O';
      if (s === 'S') return 'Z';
      return s;
    }
    if (lang === 'fr') {
      if (s === 'W') return 'O';
      return s;
    }
    return s;
  };
  return handParts.slice(0, 4).map((rawHand, idx) => {
    const seat = order[(startIdx + idx) % 4];
    return {
      seatLabel: seatLabelFor(seat),
      handText: formatLocalizedPbnHand(rawHand, lang),
    };
  });
}

/**
 * Authenticeert de wedstrijdleider via POST /td/login en retourneert een tijdelijk tdToken (Bearer).
 * Logt nooit wachtwoorden of tokens naar de console.
 */
export async function tdLoginRequest(opts: {
  workerUrl: string;
  email: string;
  password: string;
  fetchImpl?: typeof fetch;
}): Promise<{
  ok: boolean;
  status: number | null;
  session?: TdSession;
  data: unknown;
  errorCode?: TdAdminRequestResult['errorCode'];
  errorMessage?: string;
}> {
  if (!isGeldigeWorkerUrl(opts.workerUrl)) {
    return { ok: false, status: null, data: null, errorCode: 'INVALID_URL' };
  }
  const email = opts.email.trim();
  const password = opts.password;
  if (!email || !password) {
    return { ok: false, status: null, data: null, errorCode: 'BAD_REQUEST' };
  }

  const base = opts.workerUrl.trim().replace(/\/+$/, '');
  const fetchImpl = opts.fetchImpl ?? fetch;

  try {
    const response = await fetchImpl(`${base}/td/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const text = await response.text();
    let parsed: unknown = null;
    if (text) {
      try {
        parsed = JSON.parse(text) as unknown;
      } catch {
        parsed = { raw: text };
      }
    }
    if (response.status === 401) {
      return { ok: false, status: 401, data: parsed, errorCode: 'UNAUTHORIZED' };
    }
    if (!response.ok) {
      const msg =
        parsed &&
        typeof parsed === 'object' &&
        typeof (parsed as { error?: unknown }).error === 'string'
          ? (parsed as { error: string }).error
          : `HTTP ${response.status}`;
      return {
        ok: false,
        status: response.status,
        data: parsed,
        errorCode: response.status === 400 ? 'BAD_REQUEST' : 'HTTP_ERROR',
        errorMessage: msg,
      };
    }

    const obj = parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
    const nested =
      obj.td && typeof obj.td === 'object' ? (obj.td as Record<string, unknown>) : null;
    const rawToken =
      typeof obj.tdToken === 'string'
        ? obj.tdToken.trim()
        : typeof obj.token === 'string'
          ? obj.token.trim()
          : '';
    if (!rawToken) {
      return {
        ok: false,
        status: response.status,
        data: parsed,
        errorCode: 'HTTP_ERROR',
        errorMessage: 'Geen tdToken ontvangen',
      };
    }
    const tdId =
      typeof obj.tdId === 'string'
        ? obj.tdId
        : nested && typeof nested.tdId === 'string'
          ? nested.tdId
          : nested && typeof nested.id === 'string'
            ? nested.id
            : undefined;
    const sessionEmail =
      typeof obj.email === 'string'
        ? obj.email
        : nested && typeof nested.email === 'string'
          ? nested.email
          : email;
    const displayName =
      typeof obj.displayName === 'string'
        ? obj.displayName
        : nested && typeof nested.displayName === 'string'
          ? nested.displayName
          : undefined;
    const expiresAt = typeof obj.expiresAt === 'string' ? obj.expiresAt : undefined;

    return {
      ok: true,
      status: response.status,
      data: parsed,
      session: {
        tdToken: rawToken,
        ...(tdId ? { tdId } : {}),
        ...(sessionEmail ? { email: sessionEmail } : {}),
        ...(displayName ? { displayName } : {}),
        ...(expiresAt ? { expiresAt } : {}),
      },
    };
  } catch (err) {
    return {
      ok: false,
      status: null,
      data: null,
      errorCode: 'NETWORK_ERROR',
      errorMessage: err instanceof Error ? err.message : undefined,
    };
  }
}

/**
 * Logt de wedstrijdleider uit via POST /td/logout met Authorization: Bearer <tdToken>.
 */
export async function tdLogoutRequest(opts: {
  workerUrl: string;
  tdToken: string;
  fetchImpl?: typeof fetch;
}): Promise<{ ok: boolean; status: number | null }> {
  const token = opts.tdToken.trim();
  if (!isGeldigeWorkerUrl(opts.workerUrl) || !token) {
    return { ok: false, status: null };
  }
  const base = opts.workerUrl.trim().replace(/\/+$/, '');
  const fetchImpl = opts.fetchImpl ?? fetch;
  try {
    const response = await fetchImpl(`${base}/td/logout`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    return { ok: response.ok, status: response.status };
  } catch {
    return { ok: false, status: null };
  }
}

/**
 * Bouwt de JSON-payload voor POST /tournaments ({ tournamentId, title, totalRounds, mode? }).
 */
export function buildCreateTournamentPayload(
  tournamentId: string,
  title: string,
  totalRounds: number,
  mode?: TdTournamentMode
): { tournamentId: string; title: string; totalRounds: number; mode?: TdTournamentMode } {
  return {
    tournamentId: tournamentId.trim(),
    title: title.trim(),
    totalRounds: Math.floor(totalRounds),
    ...(mode === 'online' || mode === 'physical' ? { mode } : {}),
  };
}

/**
 * Leest het aangemaakte toernooi uit de POST /tournaments respons
 * (met veilige fallback op de verstuurde velden).
 */
export function parseCreatedTournamentResponse(
  data: unknown,
  fallback: {
    tournamentId: string;
    title: string;
    totalRounds: number;
    mode?: TdTournamentMode;
  }
): TdTournamentSummary {
  const rawObj = data && typeof data === 'object' ? (data as Record<string, unknown>) : null;
  const candidate =
    rawObj && rawObj.tournament && typeof rawObj.tournament === 'object'
      ? (rawObj.tournament as Record<string, unknown>)
      : rawObj;

  const tournamentId =
    candidate && typeof candidate.tournamentId === 'string' && candidate.tournamentId.trim()
      ? candidate.tournamentId.trim()
      : fallback.tournamentId;
  const title =
    candidate && typeof candidate.title === 'string' && candidate.title.trim()
      ? candidate.title.trim()
      : fallback.title;
  const status =
    candidate && typeof candidate.status === 'string' && candidate.status.trim()
      ? candidate.status.trim()
      : 'active';
  const mode: TdTournamentMode | undefined =
    candidate && (candidate.mode === 'online' || candidate.mode === 'physical')
      ? candidate.mode
      : fallback.mode;
  const currentRound =
    candidate && typeof candidate.currentRound === 'number' && Number.isFinite(candidate.currentRound)
      ? Math.floor(candidate.currentRound)
      : 1;
  const totalRounds =
    candidate && typeof candidate.totalRounds === 'number' && Number.isFinite(candidate.totalRounds)
      ? Math.floor(candidate.totalRounds)
      : Math.floor(fallback.totalRounds);

  const ownerTdId =
    candidate && typeof candidate.ownerTdId === 'string' && candidate.ownerTdId.trim()
      ? candidate.ownerTdId.trim()
      : undefined;
  return {
    tournamentId,
    title,
    status,
    ...(mode ? { mode } : {}),
    ...(ownerTdId ? { ownerTdId } : {}),
    currentRound,
    totalRounds,
    ...(candidate && typeof candidate.updatedAt === 'string'
      ? { updatedAt: candidate.updatedAt }
      : {}),
  };
}

/**
 * Maakt een nieuw toernooi aan via POST /tournaments (nooit via /init) en
 * ververst daarna direct GET /tournaments met de huidige includeFinished-waarde.
 */
export async function createTournamentAndRefresh(opts: {
  workerUrl: string;
  tdToken: string;
  tournamentId: string;
  title: string;
  totalRounds: number;
  mode?: TdTournamentMode;
  includeFinished: boolean;
  fetchImpl?: typeof fetch;
}): Promise<{
  ok: boolean;
  createRes: TdAdminRequestResult;
  listRes?: TdAdminRequestResult;
  tournamentId?: string;
  tournament?: TdTournamentSummary;
  tournaments?: TdTournamentSummary[];
}> {
  const payload = buildCreateTournamentPayload(
    opts.tournamentId,
    opts.title,
    opts.totalRounds,
    opts.mode
  );
  const createRes = await tdAdminRequest({
    workerUrl: opts.workerUrl,
    path: '/tournaments',
    method: 'POST',
    tdToken: opts.tdToken,
    body: payload,
    fetchImpl: opts.fetchImpl,
  });

  if (!createRes.ok) {
    return { ok: false, createRes };
  }

  const tournament = parseCreatedTournamentResponse(createRes.data, payload);
  const listRes = await tdAdminRequest({
    workerUrl: opts.workerUrl,
    path: buildTournamentsListPath(opts.includeFinished),
    method: 'GET',
    tdToken: opts.tdToken,
    fetchImpl: opts.fetchImpl,
  });

  return {
    ok: true,
    createRes,
    listRes,
    tournamentId: tournament.tournamentId,
    tournament,
    ...(listRes.ok ? { tournaments: parseTournamentsListResponse(listRes.data) } : {}),
  };
}

/**
 * Leest het aantal en de lijst spellen (inclusief verificationHash & audit-info) uit GET /tournaments/:id/boards.
 */
export function parseTournamentBoardsResponse(data: unknown): {
  count: number;
  boards: TdTournamentBoard[];
} {
  if (!data || typeof data !== 'object') return { count: 0, boards: [] };
  const obj = data as Record<string, unknown>;
  const rawBoards = Array.isArray(obj.boards) ? obj.boards : [];
  const boards: TdTournamentBoard[] = [];
  for (const entry of rawBoards) {
    if (!entry || typeof entry !== 'object') continue;
    const b = entry as Record<string, unknown>;
    const boardNo =
      typeof b.boardNo === 'number' && Number.isFinite(b.boardNo)
        ? Math.floor(b.boardNo)
        : typeof b.board === 'number' && Number.isFinite(b.board)
          ? Math.floor(b.board)
          : boards.length + 1;
    const verificationHash =
      typeof b.verificationHash === 'string' && b.verificationHash.trim()
        ? b.verificationHash.trim()
        : typeof b.hash === 'string' && b.hash.trim()
          ? b.hash.trim()
          : undefined;
    const generatedAt =
      typeof b.generatedAt === 'string' && b.generatedAt.trim()
        ? b.generatedAt.trim()
        : undefined;
    const generatedBy =
      typeof b.generatedBy === 'string' && b.generatedBy.trim()
        ? b.generatedBy.trim()
        : undefined;
    const createdAt =
      typeof b.createdAt === 'string' && b.createdAt.trim() ? b.createdAt.trim() : undefined;
    const ddUpdatedAt =
      typeof b.ddUpdatedAt === 'string' && b.ddUpdatedAt.trim()
        ? b.ddUpdatedAt.trim()
        : undefined;
    const hasDd =
      typeof b.hasDd === 'boolean'
        ? b.hasDd
        : Boolean(b.dd && typeof b.dd === 'object') || Boolean(ddUpdatedAt);
    const parScoreNs =
      typeof b.parScoreNs === 'string'
        ? b.parScoreNs
        : b.dd && typeof b.dd === 'object' && typeof (b.dd as { parScoreNs?: unknown }).parScoreNs === 'string'
          ? (b.dd as { parScoreNs: string }).parScoreNs
          : undefined;

    boards.push({
      boardNo,
      ...(typeof b.deal === 'string' ? { deal: b.deal } : {}),
      ...(typeof b.dealer === 'string' ? { dealer: b.dealer } : {}),
      ...(typeof b.vulnerability === 'string' ? { vulnerability: b.vulnerability } : {}),
      ...(verificationHash ? { verificationHash } : {}),
      ...(generatedAt ? { generatedAt } : {}),
      ...(generatedBy ? { generatedBy } : {}),
      ...(createdAt ? { createdAt } : {}),
      ...(ddUpdatedAt ? { ddUpdatedAt } : {}),
      ...(hasDd ? { hasDd } : {}),
      ...(parScoreNs !== undefined ? { parScoreNs } : {}),
    });
  }
  const explicitCount =
    typeof obj.count === 'number' && Number.isFinite(obj.count)
      ? Math.max(0, Math.floor(obj.count))
      : typeof obj.boardCount === 'number' && Number.isFinite(obj.boardCount)
        ? Math.max(0, Math.floor(obj.boardCount))
        : typeof obj.generatedCount === 'number' && Number.isFinite(obj.generatedCount)
          ? Math.max(0, Math.floor(obj.generatedCount))
          : boards.length;
  return { count: Math.max(explicitCount, boards.length), boards };
}

/**
 * Genereert spellen via POST /tournaments/:id/boards/generate en ververst daarna GET /tournaments/:id/boards.
 */
export async function generateBoardsAndRefresh(opts: {
  workerUrl: string;
  tdToken: string;
  tournamentId: string;
  count?: number;
  fetchImpl?: typeof fetch;
}): Promise<{
  ok: boolean;
  generateRes: TdAdminRequestResult;
  boardsRes?: TdAdminRequestResult;
  boardCount: number;
  boards: TdTournamentBoard[];
}> {
  const encodedId = encodeURIComponent(opts.tournamentId.trim());
  const body: Record<string, unknown> = {};
  if (typeof opts.count === 'number' && Number.isFinite(opts.count) && opts.count > 0) {
    body.count = Math.floor(opts.count);
  }
  const generateRes = await tdAdminRequest({
    workerUrl: opts.workerUrl,
    path: `/tournaments/${encodedId}/boards/generate`,
    method: 'POST',
    tdToken: opts.tdToken,
    body,
    fetchImpl: opts.fetchImpl,
  });
  if (!generateRes.ok) {
    return { ok: false, generateRes, boardCount: 0, boards: [] };
  }

  const boardsRes = await tdAdminRequest({
    workerUrl: opts.workerUrl,
    path: `/tournaments/${encodedId}/boards`,
    method: 'GET',
    tdToken: opts.tdToken,
    fetchImpl: opts.fetchImpl,
  });
  const parsed = boardsRes.ok
    ? parseTournamentBoardsResponse(boardsRes.data)
    : parseTournamentBoardsResponse(generateRes.data);
  return {
    ok: true,
    generateRes,
    boardsRes,
    boardCount: parsed.count,
    boards: parsed.boards,
  };
}

/**
 * Haalt een PBN-export op met Authorization: Bearer <tdToken>.
 */
export async function fetchTdExportPbn(opts: {
  workerUrl: string;
  path: string;
  tdToken: string;
  fetchImpl?: typeof fetch;
}): Promise<{
  ok: boolean;
  status: number | null;
  text: string;
  errorCode?: TdAdminRequestResult['errorCode'];
  errorMessage?: string;
}> {
  if (!isGeldigeWorkerUrl(opts.workerUrl)) {
    return { ok: false, status: null, text: '', errorCode: 'INVALID_URL' };
  }
  const token = opts.tdToken.trim();
  if (!token) {
    return { ok: false, status: null, text: '', errorCode: 'MISSING_TOKEN' };
  }
  const base = opts.workerUrl.trim().replace(/\/+$/, '');
  const normalizedPath = opts.path.startsWith('/') ? opts.path : `/${opts.path}`;
  const url = `${base}${normalizedPath}`;
  const fetchImpl = opts.fetchImpl ?? fetch;

  try {
    const response = await fetchImpl(url, {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` },
    });
    const text = await response.text();
    if (response.status === 401) {
      return { ok: false, status: 401, text: '', errorCode: 'UNAUTHORIZED' };
    }
    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        text: '',
        errorCode: response.status === 404 ? 'NOT_FOUND' : 'HTTP_ERROR',
        errorMessage: text.trim() || `HTTP ${response.status}`,
      };
    }
    return { ok: true, status: response.status, text };
  } catch (err) {
    return {
      ok: false,
      status: null,
      text: '',
      errorCode: 'NETWORK_ERROR',
      errorMessage: err instanceof Error ? err.message : undefined,
    };
  }
}

function normalizePbnVulnerability(raw: string | undefined): 'none' | 'ns' | 'ew' | 'all' {
  const val = (raw ?? '').trim().toLowerCase();
  if (val === 'ns' || val === 'n-s') return 'ns';
  if (val === 'ew' || val === 'e-w') return 'ew';
  if (val === 'all' || val === 'both') return 'all';
  return 'none';
}

function toDealerVulnerability(v: 'none' | 'ns' | 'ew' | 'all'): Vulnerability {
  if (v === 'ns') return 'NS';
  if (v === 'ew') return 'EW';
  if (v === 'all') return 'All';
  return 'None';
}

/**
 * Parset PBN-spellen ([Board], [Vulnerable], [Deal]) voor lokale Double Dummy-berekening.
 */
export function parsePbnBoardsForDd(pbnText: string): TdPbnDdBoardInput[] {
  const blocks = pbnText
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  const boards: TdPbnDdBoardInput[] = [];
  for (const block of blocks) {
    const dealMatch = block.match(/\[Deal\s+"([^"]+)"\]/i);
    if (!dealMatch) continue;
    const boardMatch = block.match(/\[Board\s+"([^"]+)"\]/i);
    const vulnMatch = block.match(/\[Vulnerable\s+"([^"]+)"\]/i);
    const parsedBoardNo = boardMatch ? Number.parseInt(boardMatch[1], 10) : boards.length + 1;
    boards.push({
      boardNo: Number.isFinite(parsedBoardNo) && parsedBoardNo > 0 ? parsedBoardNo : boards.length + 1,
      deal: dealMatch[1].trim(),
      vulnerability: normalizePbnVulnerability(vulnMatch?.[1]),
    });
  }
  return boards;
}

/**
 * Berekent Double Dummy-slagen en par-score lokaal vanuit een PBN-tekst via de bestaande engine.
 */
export function computeDdResultsFromPbn(pbnText: string): TdBoardDdPayload[] {
  const boards = parsePbnBoardsForDd(pbnText);
  const results: TdBoardDdPayload[] = [];
  for (const board of boards) {
    const deal = parseDealFromPbn(board.deal);
    const dd = berekenDoubleDummySlagen(deal);
    const par = berekenParScoreVanMatrix(dd, toDealerVulnerability(board.vulnerability));
    const mapSeat = (seat: 'north' | 'east' | 'south' | 'west'): TdBoardDdTricks => ({
      C: dd.slagen[seat][Kleur.Klaveren],
      D: dd.slagen[seat][Kleur.Ruiten],
      H: dd.slagen[seat][Kleur.Harten],
      S: dd.slagen[seat][Kleur.Schoppen],
      NT: dd.slagen[seat].sans_atout,
    });
    results.push({
      boardNo: board.boardNo,
      tricks: {
        N: mapSeat('north'),
        E: mapSeat('east'),
        S: mapSeat('south'),
        W: mapSeat('west'),
      },
      parScoreNs: par.parScoreNs,
      parContracts: par.parContracten.map((c) => c.contract),
      engine: DEFAULT_DD_ENGINE,
    });
  }
  return results;
}

const DEFAULT_DD_ENGINE = 'MyBridge-DD';
const DD_SEATS: ReadonlyArray<'N' | 'E' | 'S' | 'W'> = ['N', 'E', 'S', 'W'];
const DD_DENOMINATIONS: ReadonlyArray<keyof TdBoardDdTricks> = ['C', 'D', 'H', 'S', 'NT'];
const VALID_OPTIMUM_KEYS = new Set<string>(
  DD_SEATS.flatMap((seat) => DD_DENOMINATIONS.map((denom) => `${seat}${denom}`))
);

/**
 * Formatteert een par-score waarde als standaard PBN `[OptimumScore "..."]`-tag.
 * - `"+100"` / `"100"` -> `[OptimumScore "NS 100"]`
 * - `"-110"` -> `[OptimumScore "NS -110"]`
 * - `"0"` -> `[OptimumScore "NS 0"]`
 * - Reeds voorziene prefixen (`"NS ..."`, `"EW ..."`) blijven ongewijzigd.
 */
export function formatOptimumScorePbnTag(parScoreNs: string): string {
  const cleaned = parScoreNs.trim();
  if (!cleaned) return '';
  if (/^(NS|EW)\s+[+-]?\d+$/i.test(cleaned)) {
    return `[OptimumScore "${cleaned.replace(/\s+/, ' ').toUpperCase()}"]`;
  }
  const numMatch = cleaned.match(/^([+-]?)(\d+)$/);
  if (numMatch) {
    const sign = numMatch[1] === '-' ? '-' : '';
    return `[OptimumScore "NS ${sign}${numMatch[2]}"]`;
  }
  return `[OptimumScore "${cleaned}"]`;
}

/**
 * Formatteert een volledige 20-rij Double Dummy slagenmatrix in het vastgelegde
 * PBN 2.0/2.1 `[OptimumResultTable "Declarer;Denomination\2R;Result\2R"]`-formaat.
 */
export function formatOptimumResultTablePbn(tricks: TdBoardDdPayload['tricks']): string {
  const lines: string[] = ['[OptimumResultTable "Declarer;Denomination\\2R;Result\\2R"]'];
  for (const seat of DD_SEATS) {
    const seatTricks = tricks[seat];
    for (const denom of DD_DENOMINATIONS) {
      const val = seatTricks[denom];
      const clamped = Number.isFinite(val) ? Math.max(0, Math.min(13, Math.trunc(val))) : 0;
      lines.push(`${seat} ${denom.padStart(2, ' ')} ${String(clamped).padStart(2, ' ')}`);
    }
  }
  return lines.join('\n');
}

function stripExistingOptimumTagsFromPbnBlock(block: string): string[] {
  const lines = block.split('\n');
  const out: string[] = [];
  let inOptimumTable = false;
  for (const line of lines) {
    const trimmed = line.trim();
    if (/^\[OptimumScore\b/i.test(trimmed)) {
      continue;
    }
    if (/^\[OptimumResultTable\b/i.test(trimmed)) {
      inOptimumTable = true;
      continue;
    }
    if (inOptimumTable) {
      if (/^[NESW]\s+(NT|[CDHS])\s+\d{1,2}$/i.test(trimmed)) {
        continue;
      }
      inOptimumTable = false;
    }
    out.push(line);
  }
  return out;
}

/**
 * Verrijkt PBN-spellen idempotent met `[OptimumScore "..."]` en de volledige
 * PBN `[OptimumResultTable "Declarer;Denomination\2R;Result\2R"]` DD-matrix.
 */
export function enrichPbnWithDdResults(
  pbnText: string,
  ddResults: readonly TdBoardDdPayload[]
): string {
  if (!pbnText.trim() || ddResults.length === 0) return pbnText;
  const byBoardNo = new Map<number, TdBoardDdPayload>();
  for (const item of ddResults) {
    if (Number.isFinite(item.boardNo) && item.boardNo > 0) {
      byBoardNo.set(Math.trunc(item.boardNo), item);
    }
  }
  if (byBoardNo.size === 0) return pbnText;

  const blocks = pbnText.replace(/\r\n/g, '\n').split(/\n{2,}/);
  const enrichedBlocks = blocks.map((block) => {
    const trimmedBlock = block.trim();
    if (!trimmedBlock) return block;
    const boardMatch = trimmedBlock.match(/\[Board\s+"(\d+)"\]/i);
    if (!boardMatch) return trimmedBlock;
    const boardNo = Number.parseInt(boardMatch[1], 10);
    const dd = byBoardNo.get(boardNo);
    if (!dd) return trimmedBlock;

    const keptLines = stripExistingOptimumTagsFromPbnBlock(trimmedBlock);
    const scoreTag = formatOptimumScorePbnTag(dd.parScoreNs);
    const tableText = formatOptimumResultTablePbn(dd.tricks);
    return [...keptLines, ...(scoreTag ? [scoreTag] : []), tableText].join('\n');
  });

  return enrichedBlocks.filter((b) => b.trim().length > 0).join('\n\n');
}

function createEmptyDdTricks(): TdBoardDdTricks {
  return { C: 0, D: 0, H: 0, S: 0, NT: 0 };
}

function hydrateTricksFromOptimumTable(
  table?: Record<string, number>
): TdBoardDdPayload['tricks'] {
  const tricks: TdBoardDdPayload['tricks'] = {
    N: createEmptyDdTricks(),
    E: createEmptyDdTricks(),
    S: createEmptyDdTricks(),
    W: createEmptyDdTricks(),
  };
  if (!table) return tricks;
  for (const seat of DD_SEATS) {
    for (const denom of DD_DENOMINATIONS) {
      const val = table[`${seat}${denom}`];
      if (typeof val === 'number' && Number.isFinite(val)) {
        tricks[seat][denom] = val;
      }
    }
  }
  return tricks;
}

/**
 * Converteert een lijst van `TdBoardDdPayload` naar het Worker-contract
 * `{ results: Record<string, { optimumResultTable?, optimumScore?, engine? }> }`.
 */
export function buildBoardsDdUploadPayload(
  ddResults: TdBoardDdPayload[],
  defaultEngine = DEFAULT_DD_ENGINE
): TdBoardsDdUploadPayload {
  const results: Record<string, TdBoardDdWorkerEntry> = {};
  for (const item of ddResults) {
    const boardKey = String(Math.trunc(item.boardNo));
    if (!Number.isFinite(item.boardNo) || Math.trunc(item.boardNo) <= 0) continue;

    const optimumResultTable: Record<string, number> = {};
    if ('optimumResultTable' in item) {
      if (item.optimumResultTable && typeof item.optimumResultTable === 'object') {
        for (const [k, v] of Object.entries(item.optimumResultTable)) {
          if (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 13) {
            optimumResultTable[k] = v;
          }
        }
      }
    } else if (item.tricks && typeof item.tricks === 'object') {
      for (const seat of DD_SEATS) {
        const seatTricks = item.tricks[seat];
        if (!seatTricks || typeof seatTricks !== 'object') continue;
        for (const denom of DD_DENOMINATIONS) {
          const val = seatTricks[denom];
          if (typeof val === 'number' && Number.isFinite(val) && val >= 0 && val <= 13) {
            optimumResultTable[`${seat}${denom}`] = val;
          }
        }
      }
    }

    const entry: TdBoardDdWorkerEntry = {};
    if (Object.keys(optimumResultTable).length > 0) {
      entry.optimumResultTable = optimumResultTable;
    }
    if (typeof item.parScoreNs === 'string' && item.parScoreNs.trim().length > 0) {
      entry.optimumScore = item.parScoreNs.trim();
    }
    const engine = (typeof item.engine === 'string' && item.engine.trim()) || defaultEngine;
    if (engine) {
      entry.engine = engine;
    }
    results[boardKey] = entry;
  }
  return { results };
}

/**
 * Valideert optioneel geplakte DD-JSON voor upload naar POST /boards/dd.
 * Ondersteunt zowel het Worker `results`-formaat als het legacy array/`{ boards }` formaat.
 */
export function parseDdJsonImport(rawJson: string): TdBoardDdPayload[] | null {
  try {
    const parsed = JSON.parse(rawJson) as unknown;

    // 1. Nieuw Worker-formaat: { results: { "1": { optimumResultTable?, optimumScore?, engine? } } }
    if (
      parsed &&
      typeof parsed === 'object' &&
      !Array.isArray(parsed) &&
      (parsed as { results?: unknown }).results &&
      typeof (parsed as { results?: unknown }).results === 'object' &&
      !Array.isArray((parsed as { results?: unknown }).results)
    ) {
      const resultsObj = (parsed as { results: Record<string, unknown> }).results;
      const entries = Object.entries(resultsObj);
      if (entries.length === 0) return null;

      const result: TdBoardDdPayload[] = [];
      for (const [key, rawValue] of entries) {
        if (!/^\d+$/.test(key)) return null;
        const boardNo = Number.parseInt(key, 10);
        if (!Number.isSafeInteger(boardNo) || boardNo <= 0) return null;
        if (!rawValue || typeof rawValue !== 'object' || Array.isArray(rawValue)) return null;

        const obj = rawValue as Record<string, unknown>;
        let optimumResultTable: Record<string, number> | undefined;
        if (obj.optimumResultTable !== undefined) {
          if (
            !obj.optimumResultTable ||
            typeof obj.optimumResultTable !== 'object' ||
            Array.isArray(obj.optimumResultTable)
          ) {
            return null;
          }
          optimumResultTable = {};
          for (const [tk, tv] of Object.entries(obj.optimumResultTable as Record<string, unknown>)) {
            if (!VALID_OPTIMUM_KEYS.has(tk)) return null;
            if (typeof tv !== 'number' || !Number.isFinite(tv) || tv < 0 || tv > 13) return null;
            optimumResultTable[tk] = tv;
          }
          if (Object.keys(optimumResultTable).length === 0) {
            optimumResultTable = undefined;
          }
        }

        const optimumScore =
          typeof obj.optimumScore === 'string' && obj.optimumScore.trim().length > 0
            ? obj.optimumScore.trim()
            : undefined;
        const engine =
          typeof obj.engine === 'string' && obj.engine.trim().length > 0
            ? obj.engine.trim()
            : undefined;

        if (!optimumResultTable && !optimumScore && !engine) return null;

        result.push({
          boardNo,
          tricks: hydrateTricksFromOptimumTable(optimumResultTable),
          parScoreNs: optimumScore ?? '',
          optimumResultTable: optimumResultTable ?? {},
          ...(engine ? { engine } : {}),
        });
      }
      return result;
    }

    // 2. Legacy formaat: TdBoardDdPayload[] of { boards: TdBoardDdPayload[] }
    const list = Array.isArray(parsed)
      ? parsed
      : parsed && typeof parsed === 'object' && Array.isArray((parsed as { boards?: unknown }).boards)
        ? (parsed as { boards: unknown[] }).boards
        : null;
    if (!list || list.length === 0) return null;
    const result: TdBoardDdPayload[] = [];
    for (const item of list) {
      if (!item || typeof item !== 'object') return null;
      const obj = item as Record<string, unknown>;
      if (typeof obj.boardNo !== 'number' || !Number.isFinite(obj.boardNo) || obj.boardNo <= 0) {
        return null;
      }
      if (!obj.tricks || typeof obj.tricks !== 'object') return null;
      if (typeof obj.parScoreNs !== 'string') return null;
      result.push(obj as unknown as TdBoardDdPayload);
    }
    return result;
  } catch {
    return null;
  }
}

/**
 * Verstuurt berekende of ingeladen DD-resultaten naar POST /tournaments/:id/boards/dd
 * in het Worker-contract `{ results: Record<string, { optimumResultTable?, optimumScore?, engine? }> }`.
 */
export async function uploadBoardsDd(opts: {
  workerUrl: string;
  tdToken: string;
  tournamentId: string;
  ddResults: TdBoardDdPayload[];
  engine?: string;
  fetchImpl?: typeof fetch;
}): Promise<TdAdminRequestResult> {
  const encodedId = encodeURIComponent(opts.tournamentId.trim());
  const payload = buildBoardsDdUploadPayload(opts.ddResults, opts.engine);
  return tdAdminRequest({
    workerUrl: opts.workerUrl,
    path: `/tournaments/${encodedId}/boards/dd`,
    method: 'POST',
    tdToken: opts.tdToken,
    body: { results: payload.results },
    fetchImpl: opts.fetchImpl,
  });
}

export interface UploadBoardsDdAndRefreshResult {
  ok: boolean;
  uploadRes: TdAdminRequestResult;
  cacheInvalidated: boolean;
  refreshedPbnText: string | null;
  unauthorized: boolean;
}

/**
 * Uploadt DD-resultaten naar POST /boards/dd en invalideert daarna direct
 * de gecachete zittings-PBN door GET /exports/session.pbn opnieuw op te halen.
 */
export async function uploadBoardsDdAndRefreshPbn(opts: {
  workerUrl: string;
  tdToken: string;
  tournamentId: string;
  ddResults: TdBoardDdPayload[];
  engine?: string;
  fetchImpl?: typeof fetch;
}): Promise<UploadBoardsDdAndRefreshResult> {
  const uploadRes = await uploadBoardsDd(opts);
  if (!uploadRes.ok) {
    return {
      ok: false,
      uploadRes,
      cacheInvalidated: false,
      refreshedPbnText: null,
      unauthorized: uploadRes.status === 401,
    };
  }

  const encodedId = encodeURIComponent(opts.tournamentId.trim());
  const pbnRes = await fetchTdExportPbn({
    workerUrl: opts.workerUrl,
    path: `/tournaments/${encodedId}/exports/session.pbn`,
    tdToken: opts.tdToken,
    fetchImpl: opts.fetchImpl,
  });

  if (!pbnRes.ok) {
    return {
      ok: true,
      uploadRes,
      cacheInvalidated: true,
      refreshedPbnText: null,
      unauthorized: pbnRes.status === 401,
    };
  }

  return {
    ok: true,
    uploadRes,
    cacheInvalidated: true,
    refreshedPbnText: pbnRes.text,
    unauthorized: false,
  };
}

function extractOptimumDdFromRawBlock(block: string): TdImportedBoardDd | undefined {
  const scoreMatch = block.match(/\[OptimumScore\s+"([^"]+)"\]/i);
  const optimumScore = scoreMatch?.[1]?.trim() || undefined;
  const optimumResultTable: Record<string, number> = {};
  const lines = block.replace(/\r\n/g, '\n').split('\n');
  let inOptimumTable = false;
  for (const line of lines) {
    const trimmed = line.trim();
    if (/^\[OptimumResultTable\b/i.test(trimmed)) {
      inOptimumTable = true;
      continue;
    }
    if (!inOptimumTable) continue;
    if (!trimmed || trimmed.startsWith('[')) {
      inOptimumTable = false;
      continue;
    }
    const rowMatch = trimmed.match(/^([NESW])\s+(NT|[CDHS])\s+(\d{1,2})$/i);
    if (!rowMatch) continue;
    const key = `${rowMatch[1].toUpperCase()}${rowMatch[2].toUpperCase()}`;
    const tricks = Number.parseInt(rowMatch[3], 10);
    if (VALID_OPTIMUM_KEYS.has(key) && Number.isFinite(tricks) && tricks >= 0 && tricks <= 13) {
      optimumResultTable[key] = tricks;
    }
  }
  const hasTable = Object.keys(optimumResultTable).length > 0;
  if (!hasTable && !optimumScore) return undefined;
  return {
    ...(optimumScore ? { optimumScore } : {}),
    ...(hasTable ? { optimumResultTable } : {}),
    engine: 'PBN-import',
  };
}

const STRICT_PBN_DEAL_REGEX =
  /^[NESW]:[AKQJT2-9]*\.[AKQJT2-9]*\.[AKQJT2-9]*\.[AKQJT2-9]*(?:\s+[AKQJT2-9]*\.[AKQJT2-9]*\.[AKQJT2-9]*\.[AKQJT2-9]*){3}$/;

/**
 * Parset een lokaal .pbn-bestand via de bestaande PBN-parser naar het import-payloadformaat
 * `{ boardNo, dealer, vulnerable, deal, dd? }`.
 * Weigert [Deal]-tags met ongeldige rangtekens buiten A, K, Q, J, T en 2-9.
 */
export function parsePbnForImport(pbnText: string): TdImportedBoardPayload[] {
  const trimmed = pbnText.trim();
  if (!trimmed) return [];

  const parsedDeals = parsePBN(trimmed);
  if (parsedDeals.length === 0) return [];

  const rawBlocks = trimmed
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter((block) => /\[(Deal|Board|North|South|East|West)\s+"/i.test(block));

  const ddByBoardNo = new Map<number, TdImportedBoardDd>();
  const ddByIndex = new Map<number, TdImportedBoardDd>();
  rawBlocks.forEach((block, idx) => {
    const dd = extractOptimumDdFromRawBlock(block);
    if (!dd) return;
    ddByIndex.set(idx, dd);
    const boardMatch = block.match(/\[Board\s+"(\d+)"\]/i);
    if (boardMatch) {
      const boardNo = Number.parseInt(boardMatch[1], 10);
      if (Number.isFinite(boardNo) && boardNo > 0) {
        ddByBoardNo.set(boardNo, dd);
      }
    }
  });

  const out: TdImportedBoardPayload[] = [];
  parsedDeals.forEach((dealObj, idx) => {
    const dealTag = dealObj.tags.find((tag) => tag.name.toUpperCase() === 'DEAL')?.value?.trim();
    const reconstructedDeal =
      dealObj.hands.north &&
      dealObj.hands.east &&
      dealObj.hands.south &&
      dealObj.hands.west
        ? `N:${dealObj.hands.north} ${dealObj.hands.east} ${dealObj.hands.south} ${dealObj.hands.west}`
        : '';
    const dealStr = dealTag && dealTag !== '?' ? dealTag : reconstructedDeal;
    if (!dealStr) return;

    const boardNo =
      typeof dealObj.board === 'number' && Number.isFinite(dealObj.board) && dealObj.board > 0
        ? Math.floor(dealObj.board)
        : out.length + 1;

    if (!STRICT_PBN_DEAL_REGEX.test(dealStr)) {
      throw new Error(
        `Ongeldige PBN [Deal]-tag bij spel ${boardNo}: alleen A, K, Q, J, T en 2-9 zijn toegestaan.`
      );
    }
    const dd = ddByBoardNo.get(boardNo) ?? ddByIndex.get(idx);

    out.push({
      boardNo,
      dealer: dealObj.dealer ?? 'N',
      vulnerable: dealObj.vulnerable ?? 'None',
      deal: dealStr,
      ...(dd ? { dd } : {}),
    });
  });

  return out;
}

/**
 * Importeert PBN-spellen via `POST /tournaments/:id/boards/import` en ververst bij succes
 * zowel `GET /boards` als `GET /exports/session.pbn`. Geeft bij HTTP 409 `conflict: true` terug.
 */
export async function importBoardsFromPbn(opts: {
  workerUrl: string;
  tdToken: string;
  tournamentId: string;
  boards: TdImportedBoardPayload[];
  replace: boolean;
  fetchImpl?: typeof fetch;
}): Promise<TdImportBoardsResult> {
  const encodedId = encodeURIComponent(opts.tournamentId.trim());
  const importRes = await tdAdminRequest({
    workerUrl: opts.workerUrl,
    path: `/tournaments/${encodedId}/boards/import`,
    method: 'POST',
    tdToken: opts.tdToken,
    body: {
      boards: opts.boards,
      replace: opts.replace,
    },
    fetchImpl: opts.fetchImpl,
  });

  if (!importRes.ok) {
    return {
      ok: false,
      importRes,
      conflict: importRes.status === 409,
      unauthorized: importRes.status === 401,
      refreshedPbnText: null,
    };
  }

  const boardsRes = await tdAdminRequest({
    workerUrl: opts.workerUrl,
    path: `/tournaments/${encodedId}/boards`,
    method: 'GET',
    tdToken: opts.tdToken,
    fetchImpl: opts.fetchImpl,
  });
  const parsedBoards = boardsRes.ok ? parseTournamentBoardsResponse(boardsRes.data) : null;

  const pbnRes = await fetchTdExportPbn({
    workerUrl: opts.workerUrl,
    path: `/tournaments/${encodedId}/exports/session.pbn`,
    tdToken: opts.tdToken,
    fetchImpl: opts.fetchImpl,
  });

  return {
    ok: true,
    importRes,
    conflict: false,
    unauthorized: boardsRes.status === 401 || pbnRes.status === 401,
    ...(parsedBoards ? { boards: parsedBoards.boards, boardCount: parsedBoards.count } : {}),
    refreshedPbnText: pbnRes.ok ? pbnRes.text : null,
  };
}

function triggerBrowserTextDownload(
  filename: string,
  content: string,
  mimeType = 'text/plain;charset=utf-8'
): void {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(objectUrl);
}

/**
 * Valideert en verstuurt het loopschema als `{ movement: { ... } }` naar
 * `POST /tournaments/<id>/movement` en ververst na `200 OK` direct `GET /tournaments/<id>/status`.
 */
export async function saveMovementAndRefresh(opts: {
  workerUrl: string;
  tdToken: string;
  tournamentId: string;
  movement: LoopschemaData;
  mode?: TdTournamentMode;
  fetchImpl?: typeof fetch;
}): Promise<{
  ok: boolean;
  validationError?: string;
  saveRes?: TdAdminRequestResult;
  statusRes?: TdAdminRequestResult;
  movement?: TdNormalizedMovementPayload;
  status?: TournamentStatusSnapshot | null;
  tables?: TdTableAssignment[];
}> {
  const cleanedId = opts.tournamentId.trim();
  if (!cleanedId) {
    return { ok: false, validationError: 'Toernooi-ID ontbreekt.' };
  }

  const effectiveMovement =
    opts.mode === 'online'
      ? sorteerLoopschemaPerSpelgroepVoorOnline(opts.movement).schema
      : opts.movement;

  let body: { movement: TdNormalizedMovementPayload };
  try {
    body = buildMovementRequestBody(effectiveMovement);
  } catch (err) {
    return {
      ok: false,
      validationError: err instanceof Error ? err.message : 'Het loopschema bevat geen rondes.',
    };
  }

  const encodedId = encodeURIComponent(cleanedId);
  const saveRes = await tdAdminRequest({
    workerUrl: opts.workerUrl,
    path: `/tournaments/${encodedId}/movement`,
    method: 'POST',
    tdToken: opts.tdToken,
    body: body as unknown as Record<string, unknown>,
    fetchImpl: opts.fetchImpl,
  });

  if (!saveRes.ok) {
    return { ok: false, saveRes };
  }

  const statusRes = await tdAdminRequest({
    workerUrl: opts.workerUrl,
    path: `/tournaments/${encodedId}/status`,
    method: 'GET',
    tdToken: opts.tdToken,
    fetchImpl: opts.fetchImpl,
  });

  const tables =
    statusRes.ok &&
    statusRes.data &&
    typeof statusRes.data === 'object' &&
    Array.isArray((statusRes.data as { tables?: unknown }).tables)
      ? parseTournamentTablesFromStatus(statusRes.data)
      : undefined;

  return {
    ok: true,
    saveRes,
    statusRes,
    movement: body.movement,
    ...(statusRes.ok ? { status: parseTournamentStatus(statusRes.data) } : {}),
    ...(tables !== undefined ? { tables } : {}),
  };
}

/**
 * Genereert een ronde via `POST /tournaments/<id>/rounds/<n>/generate` en
 * ververst direct `GET /tournaments/<id>/status` om te controleren of `tables` gevuld is.
 */
export async function generateRoundAndRefresh(opts: {
  workerUrl: string;
  tdToken: string;
  tournamentId: string;
  round: number;
  tablePrefix?: string;
  initTables?: boolean;
  movement?: FlexibleMovementInput | null;
  localPairs?: readonly TdRegisteredPair[];
  taal?: 'nl' | 'en' | 'fr';
  autoGenerateBoardsIfEmpty?: boolean;
  fetchImpl?: typeof fetch;
}): Promise<{
  ok: boolean;
  genRes: TdAdminRequestResult;
  statusRes?: TdAdminRequestResult;
  pairsRes?: TdAdminRequestResult;
  boardsRes?: TdAdminRequestResult;
  pairsSynced?: boolean;
  syncedPairCount?: number;
  placeholderPairs?: string[];
  mismatchError?: boolean;
  mismatchedKeys?: string[];
  status?: TournamentStatusSnapshot | null;
  pairs?: TdRegisteredPair[];
  tables: TdTableAssignment[];
  flags?: TdReviewFlag[];
  tableInvites: TdTableInvites[];
  tablesEmpty: boolean;
  missingPairKeys: string[];
  warnings: string[];
  boardsAutoGenerated?: boolean;
  boards?: TdTournamentBoard[];
  boardCount?: number;
}> {
  const cleanedId = opts.tournamentId.trim();
  const encodedId = encodeURIComponent(cleanedId);
  const path = buildGenerateRoundPath(cleanedId, opts.round);
  const body = buildGenerateRoundPayload(opts.tablePrefix, opts.initTables) as unknown as Record<
    string,
    unknown
  >;

  let pairsSynced = false;
  let syncedPairCount: number | undefined;
  let pairsRes: TdAdminRequestResult | undefined;
  let placeholderPairs: string[] | undefined;

  if (opts.movement) {
    const preStatusRes = await tdAdminRequest({
      workerUrl: opts.workerUrl,
      path: `/tournaments/${encodedId}/status`,
      method: 'GET',
      tdToken: opts.tdToken,
      fetchImpl: opts.fetchImpl,
    });
    if (!preStatusRes.ok) {
      return {
        ok: false,
        genRes: preStatusRes,
        statusRes: preStatusRes,
        tables: [],
        tableInvites: [],
        tablesEmpty: true,
        missingPairKeys: [],
        warnings: [],
      };
    }

    const preStatusData =
      preStatusRes.data && typeof preStatusRes.data === 'object'
        ? (preStatusRes.data as Record<string, unknown>)
        : null;
    const serverMovementRaw = preStatusData?.movement;
    const effectiveMovement =
      serverMovementRaw &&
      typeof serverMovementRaw === 'object' &&
      Array.isArray((serverMovementRaw as { ronden?: unknown }).ronden) &&
      (serverMovementRaw as { ronden: unknown[] }).ronden.length > 0
        ? (serverMovementRaw as FlexibleMovementInput)
        : opts.movement;
    const serverPairs = parsePairsFromStatus(preStatusRes.data);
    const serverPairCount =
      typeof preStatusData?.pairCount === 'number' && Number.isFinite(preStatusData.pairCount)
        ? preStatusData.pairCount
        : serverPairs.length;

    const preflight = planParenSyncVoorRonde({
      movement: effectiveMovement,
      roundNumber: opts.round,
      serverPairs,
      serverPairCount,
      localPairs: opts.localPairs ?? [],
      taal: opts.taal ?? 'nl',
    });
    placeholderPairs = preflight.placeholderPairs;

    if (preflight.mismatchWarning) {
      return {
        ok: false,
        genRes: {
          ok: false,
          status: 400,
          data: { error: 'Pair key mismatch', mismatchedKeys: preflight.mismatchedKeys },
          errorCode: 'BAD_REQUEST',
          errorMessage: preflight.mismatchedKeys.join(', '),
        },
        statusRes: preStatusRes,
        mismatchError: true,
        mismatchedKeys: preflight.mismatchedKeys,
        placeholderPairs,
        tables: [],
        tableInvites: [],
        tablesEmpty: true,
        missingPairKeys: [],
        warnings: [],
      };
    }

    if (preflight.needsSync) {
      const pairsPayload = buildPairsPayload(preflight.pairsToSync);
      pairsRes = await tdAdminRequest({
        workerUrl: opts.workerUrl,
        path: `/tournaments/${encodedId}/pairs`,
        method: 'POST',
        tdToken: opts.tdToken,
        body: pairsPayload as unknown as Record<string, unknown>,
        fetchImpl: opts.fetchImpl,
      });
      if (!pairsRes.ok) {
        return {
          ok: false,
          genRes: pairsRes,
          pairsRes,
          statusRes: preStatusRes,
          pairsSynced: false,
          placeholderPairs,
          tables: [],
          tableInvites: [],
          tablesEmpty: true,
          missingPairKeys: [],
          warnings: [],
        };
      }
      pairsSynced = true;
      syncedPairCount = parsePairsSaveFeedback(pairsRes.data) ?? pairsPayload.pairs.length;
    }
  }

  const genRes = await tdAdminRequest({
    workerUrl: opts.workerUrl,
    path,
    method: 'POST',
    tdToken: opts.tdToken,
    body,
    fetchImpl: opts.fetchImpl,
  });

  if (!genRes.ok) {
    return {
      ok: false,
      genRes,
      ...(pairsRes ? { pairsRes } : {}),
      pairsSynced,
      ...(syncedPairCount !== undefined ? { syncedPairCount } : {}),
      ...(placeholderPairs !== undefined ? { placeholderPairs } : {}),
      tables: [],
      tableInvites: [],
      tablesEmpty: true,
      missingPairKeys: [],
      warnings: [],
    };
  }

  const statusRes = await tdAdminRequest({
    workerUrl: opts.workerUrl,
    path: `/tournaments/${encodedId}/status`,
    method: 'GET',
    tdToken: opts.tdToken,
    fetchImpl: opts.fetchImpl,
  });

  const tables = statusRes.ok ? parseTournamentTablesFromStatus(statusRes.data) : [];
  const pairs = statusRes.ok ? parsePairsFromStatus(statusRes.data) : [];
  const flags =
    statusRes.ok &&
    statusRes.data &&
    typeof statusRes.data === 'object' &&
    Array.isArray((statusRes.data as { flags?: unknown }).flags)
      ? parseTournamentFlagsFromStatus(statusRes.data)
      : undefined;
  const tableInvites = extractTokensByTable(genRes.data, tables, pairs);
  const { missingPairKeys, warnings } = parseGenerateRoundWarnings(genRes.data);
  const parsedStatus = statusRes.ok ? parseTournamentStatus(statusRes.data) : null;
  let boardsAutoGenerated: boolean | undefined;
  let boards: TdTournamentBoard[] | undefined;
  let boardCount: number | undefined;
  let boardsRes: TdAdminRequestResult | undefined;

  if (opts.autoGenerateBoardsIfEmpty) {
    boardsAutoGenerated = false;
    if (opts.round === 1 && statusRes.ok) {
      let shouldGenerateBoards = parsedStatus?.boardCount === 0;
      if (parsedStatus?.boardCount === undefined) {
        const preBoardsRes = await tdAdminRequest({
          workerUrl: opts.workerUrl,
          path: `/tournaments/${encodedId}/boards`,
          method: 'GET',
          tdToken: opts.tdToken,
          fetchImpl: opts.fetchImpl,
        });
        boardsRes = preBoardsRes;
        if (preBoardsRes.ok) {
          const preParsed = parseTournamentBoardsResponse(preBoardsRes.data);
          if (preParsed.count > 0) {
            boards = preParsed.boards;
            boardCount = preParsed.count;
            if (parsedStatus) {
              parsedStatus.boardCount = preParsed.count;
            }
          } else {
            shouldGenerateBoards = true;
          }
        }
      }

      if (shouldGenerateBoards) {
        const genBoardsRes = await tdAdminRequest({
          workerUrl: opts.workerUrl,
          path: `/tournaments/${encodedId}/boards/generate`,
          method: 'POST',
          tdToken: opts.tdToken,
          body: {},
          fetchImpl: opts.fetchImpl,
        });
        boardsRes = genBoardsRes;
        if (genBoardsRes.ok) {
          boardsAutoGenerated = true;
          const refreshBoardsRes = await tdAdminRequest({
            workerUrl: opts.workerUrl,
            path: `/tournaments/${encodedId}/boards`,
            method: 'GET',
            tdToken: opts.tdToken,
            fetchImpl: opts.fetchImpl,
          });
          boardsRes = refreshBoardsRes;
          if (refreshBoardsRes.ok) {
            const parsedRefreshed = parseTournamentBoardsResponse(refreshBoardsRes.data);
            boards = parsedRefreshed.boards;
            boardCount = parsedRefreshed.count;
            if (parsedStatus) {
              parsedStatus.boardCount = parsedRefreshed.count;
            }
          }
        }
      }
    }
  }

  return {
    ok: true,
    genRes,
    statusRes,
    ...(pairsRes ? { pairsRes } : {}),
    ...(boardsRes ? { boardsRes } : {}),
    pairsSynced,
    ...(syncedPairCount !== undefined ? { syncedPairCount } : {}),
    ...(placeholderPairs !== undefined ? { placeholderPairs } : {}),
    ...(statusRes.ok ? { status: parsedStatus } : {}),
    ...(pairs.length > 0 ? { pairs } : {}),
    tables,
    ...(flags !== undefined ? { flags } : {}),
    tableInvites,
    tablesEmpty: tables.length === 0,
    missingPairKeys,
    warnings,
    ...(boardsAutoGenerated !== undefined ? { boardsAutoGenerated } : {}),
    ...(boards !== undefined ? { boards } : {}),
    ...(boardCount !== undefined ? { boardCount } : {}),
  };
}

/**
 * Bouwt de JSON-payload voor POST /tournaments/<id>/tables/assign en stuurt
 * uitsluitend niet-lege stoelnamen mee onder `seats`.
 */
export function buildAssignPayload(
  tableId: string,
  round: number,
  seatNames: Partial<Record<Seat, string>>
): { tableId: string; round: number; seats?: Partial<Record<Seat, TdSeatAssignment>> } {
  const seats: Partial<Record<Seat, TdSeatAssignment>> = {};
  for (const seat of TD_SEATS) {
    const cleaned = (seatNames[seat] ?? '').trim();
    if (cleaned) {
      seats[seat] = { name: cleaned };
    }
  }
  const hasSeats = Object.keys(seats).length > 0;
  return {
    tableId: tableId.trim(),
    round: Math.floor(round),
    ...(hasSeats ? { seats } : {}),
  };
}

/**
 * Leest het `assignment`-object uit de serverrespons (met veilige fallback op de verstuurde velden).
 */
export function parseTableAssignmentResponse(
  data: unknown,
  fallback: {
    tableId: string;
    round: number;
    seats?: Partial<Record<Seat, TdSeatAssignment>>;
  }
): TdTableAssignment {
  const rawObj =
    data && typeof data === 'object' ? (data as Record<string, unknown>) : null;
  const candidate =
    rawObj && rawObj.assignment && typeof rawObj.assignment === 'object'
      ? (rawObj.assignment as Record<string, unknown>)
      : rawObj;

  const tableId =
    candidate && typeof candidate.tableId === 'string' && candidate.tableId.trim()
      ? candidate.tableId.trim()
      : fallback.tableId;
  const round =
    candidate && typeof candidate.round === 'number' && Number.isFinite(candidate.round)
      ? Math.floor(candidate.round)
      : Math.floor(fallback.round);
  const status: TdAssignmentStatus =
    candidate && typeof candidate.status === 'string' && candidate.status.trim()
      ? candidate.status.trim()
      : 'assigned';

  const seats: Partial<Record<Seat, TdSeatAssignment>> = {};
  const rawSeats =
    candidate && candidate.seats && typeof candidate.seats === 'object'
      ? (candidate.seats as Record<string, unknown>)
      : (fallback.seats as Record<string, unknown> | undefined);

  if (rawSeats) {
    for (const seat of TD_SEATS) {
      const entry = rawSeats[seat];
      if (typeof entry === 'string' && entry.trim()) {
        seats[seat] = { name: entry.trim() };
      } else if (entry && typeof entry === 'object') {
        const seatObj = entry as { name?: unknown; label?: unknown; pairKey?: unknown };
        const display =
          typeof seatObj.name === 'string' && seatObj.name.trim()
            ? seatObj.name.trim()
            : typeof seatObj.label === 'string' && seatObj.label.trim()
              ? seatObj.label.trim()
              : typeof seatObj.pairKey === 'string' && seatObj.pairKey.trim()
                ? seatObj.pairKey.trim()
                : '';
        if (display) {
          seats[seat] = { name: display };
        }
      }
    }
  }

  const nsPairKey =
    candidate && typeof candidate.nsPairKey === 'string' && candidate.nsPairKey.trim()
      ? candidate.nsPairKey.trim()
      : undefined;
  const ewPairKey =
    candidate && typeof candidate.ewPairKey === 'string' && candidate.ewPairKey.trim()
      ? candidate.ewPairKey.trim()
      : undefined;
  const results = candidate ? parseTableResults(candidate) : [];

  return {
    tableId,
    round,
    seats,
    status,
    ...(nsPairKey ? { nsPairKey } : {}),
    ...(ewPairKey ? { ewPairKey } : {}),
    ...(results.length > 0 ? { results } : {}),
  };
}

/**
 * Verrijkt de stoelweergave (`N`/`Z` en `O`/`W`) met de echte spelersnamen (`player1`/`player2`)
 * uit de geregistreerde parenlijst wanneer een tafel alleen `pairKey`s of lege stoelen bevat.
 */
export function resolveAssignmentSeatsWithPairs(
  assignment: TdTableAssignment,
  pairs: readonly TdRegisteredPair[]
): Partial<Record<Seat, TdSeatAssignment>> {
  const pairMap = new Map<string, { player1?: string; player2?: string }>();
  for (const pair of pairs) {
    const key = pair.pairKey.trim().toUpperCase();
    if (!key) continue;
    const player1 = pair.player1?.trim() || pair.northName?.trim() || undefined;
    const player2 = pair.player2?.trim() || pair.southName?.trim() || undefined;
    pairMap.set(key, { player1, player2 });
  }

  const resolveSeat = (
    seat: Seat,
    pairKey: string | undefined,
    playerSlot: 'player1' | 'player2'
  ): TdSeatAssignment | undefined => {
    const existingName = assignment.seats[seat]?.name?.trim();
    const cleanedPairKey = pairKey?.trim();
    const pairEntry = cleanedPairKey ? pairMap.get(cleanedPairKey.toUpperCase()) : undefined;
    const resolvedPlayer = pairEntry?.[playerSlot];

    if (
      existingName &&
      (!cleanedPairKey || existingName.toUpperCase() !== cleanedPairKey.toUpperCase())
    ) {
      return { name: existingName };
    }
    if (resolvedPlayer) {
      return { name: resolvedPlayer };
    }
    if (existingName) {
      return { name: existingName };
    }
    return undefined;
  };

  const out: Partial<Record<Seat, TdSeatAssignment>> = {};
  const n = resolveSeat('N', assignment.nsPairKey, 'player1');
  const z = resolveSeat('Z', assignment.nsPairKey, 'player2');
  const o = resolveSeat('O', assignment.ewPairKey, 'player1');
  const w = resolveSeat('W', assignment.ewPairKey, 'player2');
  if (n) out.N = n;
  if (z) out.Z = z;
  if (o) out.O = o;
  if (w) out.W = w;
  return out;
}

/**
 * Voegt een tafeltoewijzing toe of werkt een bestaande met dezelfde tableId bij.
 */
export function upsertTableAssignment(
  list: readonly TdTableAssignment[],
  next: TdTableAssignment
): TdTableAssignment[] {
  const idx = list.findIndex((item) => item.tableId === next.tableId);
  if (idx === -1) {
    return [...list, next];
  }
  return list.map((item, i) => (i === idx ? next : item));
}

/**
 * Werkt de status van één tafel of alle actieve tafels ('ALL') bij;
 * reeds afgeronde tafels ('completed') blijven bij zaalacties ongemoeid.
 */
export function updateAssignmentStatus(
  list: readonly TdTableAssignment[],
  tableId: string | 'ALL',
  status: TdAssignmentStatus
): TdTableAssignment[] {
  return list.map((item) => {
    if (tableId === 'ALL') {
      if (item.status === 'completed') return item;
      return { ...item, status };
    }
    return item.tableId === tableId ? { ...item, status } : item;
  });
}

/**
 * Herkent de afgebakende TD-route (`#td`, `#/td`, `#td?...` of `?td=1`/`?td=true`).
 * Raakt de standaard spelersflow en `#table=...&token=...` live-links niet.
 */
export function heeftTdRoute(search: string, hash = ''): boolean {
  const rawHash = hash.replace(/^#/, '').trim();
  const hashBase = rawHash.split('?')[0].replace(/^\/+/, '').toLowerCase();
  if (hashBase === 'td') {
    return true;
  }
  const cleanSearch = search.startsWith('?') ? search.slice(1) : search;
  if (!cleanSearch) return false;
  const params = new URLSearchParams(cleanSearch);
  const tdVal = (params.get('td') ?? '').trim().toLowerCase();
  return tdVal === '1' || tdVal === 'true';
}

/**
 * Valideert dat de Worker-URL een geldige http:// of https:// URL is.
 */
export function isGeldigeWorkerUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Haalt het tijdelijke nieuwe stoeltoken uit een replace-seat serverrespons.
 */
export function extractReplacedToken(data: unknown): string | null {
  if (!data || typeof data !== 'object') return null;
  const obj = data as Record<string, unknown>;
  for (const key of ['token', 'seatToken', 'newToken']) {
    const val = obj[key];
    if (typeof val === 'string' && val.trim().length > 0) {
      return val.trim();
    }
  }
  return null;
}

/**
 * Bepaalt de standaard spelers-URL op basis van de huidige app-locatie (zonder query of hash).
 */
export function getDefaultPlayerBaseUrl(): string {
  if (typeof window !== 'undefined' && window.location) {
    return window.location.origin || '/';
  }
  return '/';
}

const SENSITIVE_INVITE_QUERY_KEYS = new Set([
  'table',
  'tableid',
  'token',
  'role',
  'server',
  'name',
  'tournament',
  'tournamentid',
  'adminkey',
  'x-admin-key',
]);

/**
 * Bouwt een veilige spelerslink met `table`, `token`, `role` en optioneel `tournament` uitsluitend
 * in het URL-fragment (`#`). Gevoelige query-parameters (zoals `X-Admin-Key`) worden verwijderd.
 */
export function buildPlayerInviteUrl(opts: {
  baseUrl: string;
  tableId: string;
  token: string;
  role: TdInviteRole;
  tournamentId?: string;
  serverUrl?: string;
}): string {
  const rawBase = opts.baseUrl.trim() || '/';
  const isAbsolute = /^[a-z][a-z0-9+.-]*:/i.test(rawBase);
  const parsed = new URL(rawBase, 'http://localhost');

  for (const key of Array.from(parsed.searchParams.keys())) {
    if (SENSITIVE_INVITE_QUERY_KEYS.has(key.toLowerCase())) {
      parsed.searchParams.delete(key);
    }
  }

  const hashParts: string[] = [
    `table=${encodeURIComponent(opts.tableId.trim())}`,
    `token=${encodeURIComponent(opts.token.trim())}`,
    `role=${encodeURIComponent(opts.role)}`,
  ];
  const trimmedTournamentId = opts.tournamentId?.trim();
  if (trimmedTournamentId) {
    hashParts.push(`tournament=${encodeURIComponent(trimmedTournamentId)}`);
  }
  const trimmedServerUrl = (opts.serverUrl ?? '').trim().replace(/\/+$/, '');
  if (trimmedServerUrl && /^(https?|wss?):\/\//i.test(trimmedServerUrl)) {
    hashParts.push(`server=${encodeURIComponent(trimmedServerUrl)}`);
  }
  parsed.hash = hashParts.join('&');

  if (isAbsolute) {
    return parsed.toString();
  }
  return `${parsed.pathname}${parsed.search}${parsed.hash}`;
}

/**
 * Bouwt een vaste persoonlijke spelerlink (`?tournament=<id>&playerToken=<token>`)
 * voor online automatisch doorschuiven. Strip gevoelige parameters zoals `X-Admin-Key`.
 */
export function buildPersonalPlayerUrl(opts: {
  baseUrl: string;
  tournamentId: string;
  playerToken: string;
  serverUrl?: string;
}): string {
  const rawBase = opts.baseUrl.trim() || '/';
  const isAbsolute = /^[a-z][a-z0-9+.-]*:/i.test(rawBase);
  const parsed = new URL(rawBase, 'http://localhost');

  for (const key of Array.from(parsed.searchParams.keys())) {
    const lower = key.toLowerCase();
    if (
      SENSITIVE_INVITE_QUERY_KEYS.has(lower) ||
      lower === 'token' ||
      lower === 'table' ||
      lower === 'tableid'
    ) {
      parsed.searchParams.delete(key);
    }
  }

  parsed.searchParams.set('tournament', opts.tournamentId.trim());
  parsed.searchParams.set('playerToken', opts.playerToken.trim());

  const trimmedServerUrl = (opts.serverUrl ?? '').trim().replace(/\/+$/, '');
  if (trimmedServerUrl && /^(https?|wss?):\/\//i.test(trimmedServerUrl)) {
    parsed.hash = `server=${encodeURIComponent(trimmedServerUrl)}`;
  }

  if (isAbsolute) {
    return parsed.toString();
  }
  return `${parsed.pathname}${parsed.search}${parsed.hash}`;
}

/**
 * Haalt `missingPairKeys` en `warnings` uit de `POST /tournaments/<id>/rounds/<n>/generate` respons.
 */
export function parseGenerateRoundWarnings(data: unknown): {
  missingPairKeys: string[];
  warnings: string[];
} {
  if (!data || typeof data !== 'object') {
    return { missingPairKeys: [], warnings: [] };
  }
  const obj = data as { missingPairKeys?: unknown; warnings?: unknown };
  const missingPairKeys = Array.isArray(obj.missingPairKeys)
    ? obj.missingPairKeys
        .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
        .map((v) => v.trim())
    : [];
  const warnings = Array.isArray(obj.warnings)
    ? obj.warnings
        .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
        .map((v) => v.trim())
    : [];
  return { missingPairKeys, warnings };
}

/**
 * Haalt tijdelijke uitnodigingstokens per rol (N/O/Z/W en optioneel spec) uit een tables/assign respons.
 */
export function extractAssignTokens(
  data: unknown,
  fallbackTableId: string,
  fallbackSeats?: Partial<Record<Seat, TdSeatAssignment>>
): TdTableInvites | null {
  if (!data || typeof data !== 'object') return null;
  const obj = data as Record<string, unknown>;
  const rawTokens =
    obj.tokens && typeof obj.tokens === 'object' ? (obj.tokens as Record<string, unknown>) : null;
  if (!rawTokens) return null;

  const assignment =
    obj.assignment && typeof obj.assignment === 'object'
      ? (obj.assignment as Record<string, unknown>)
      : null;
  const tableId =
    assignment && typeof assignment.tableId === 'string' && assignment.tableId.trim()
      ? assignment.tableId.trim()
      : fallbackTableId.trim();

  const parsedSeats =
    assignment && assignment.seats && typeof assignment.seats === 'object'
      ? (assignment.seats as Record<string, unknown>)
      : (fallbackSeats as Record<string, unknown> | undefined);

  const invites: Partial<Record<TdInviteRole, TdSeatInvite>> = {};
  const allRoles: readonly TdInviteRole[] = [...TD_SEATS, 'spec'];

  for (const role of allRoles) {
    const rawTok = rawTokens[role];
    if (typeof rawTok !== 'string' || !rawTok.trim()) continue;
    let name: string | undefined;
    if (role !== 'spec' && parsedSeats) {
      const seatEntry = parsedSeats[role];
      if (typeof seatEntry === 'string' && seatEntry.trim()) {
        name = seatEntry.trim();
      } else if (
        seatEntry &&
        typeof seatEntry === 'object' &&
        typeof (seatEntry as { name?: unknown }).name === 'string'
      ) {
        const cleaned = (seatEntry as { name: string }).name.trim();
        if (cleaned) name = cleaned;
      }
    }
    invites[role] = {
      tableId,
      role,
      token: rawTok.trim(),
      ...(name ? { name } : {}),
    };
  }

  return Object.keys(invites).length > 0 ? { tableId, invites } : null;
}

/**
 * Haalt tijdelijke uitnodigingstokens per tafel en rol (`N`, `O`, `Z`, `W`, `spec`)
 * uit `tokensByTable` van de `POST /tournaments/<id>/rounds/<n>/generate` respons.
 */
export function extractTokensByTable(
  data: unknown,
  tables: readonly TdTableAssignment[] = [],
  pairs: readonly TdRegisteredPair[] = []
): TdTableInvites[] {
  if (!data || typeof data !== 'object') return [];
  const rawMap = (data as { tokensByTable?: unknown }).tokensByTable;
  if (!rawMap || typeof rawMap !== 'object' || Array.isArray(rawMap)) return [];

  const tableLookup = new Map<string, TdTableAssignment>();
  for (const tbl of tables) {
    tableLookup.set(tbl.tableId, tbl);
  }

  const allRoles: readonly TdInviteRole[] = [...TD_DISPLAY_SEATS, 'spec'];
  const result: TdTableInvites[] = [];

  for (const [rawTableId, rawTokens] of Object.entries(rawMap as Record<string, unknown>)) {
    const tableId = rawTableId.trim();
    if (!tableId || !rawTokens || typeof rawTokens !== 'object' || Array.isArray(rawTokens)) {
      continue;
    }
    const tokenObj = rawTokens as Record<string, unknown>;
    const matchedTable = tableLookup.get(tableId);
    const resolvedSeats = matchedTable
      ? resolveAssignmentSeatsWithPairs(matchedTable, pairs)
      : undefined;

    const invites: Partial<Record<TdInviteRole, TdSeatInvite>> = {};
    for (const role of allRoles) {
      const rawTok = tokenObj[role];
      if (typeof rawTok !== 'string' || !rawTok.trim()) continue;
      const name = role !== 'spec' ? resolvedSeats?.[role]?.name?.trim() : undefined;
      invites[role] = {
        tableId,
        role,
        token: rawTok.trim(),
        ...(name ? { name } : {}),
      };
    }

    if (Object.keys(invites).length > 0) {
      result.push({ tableId, invites });
    }
  }

  return result;
}

/**
 * Haalt de ververste stoeluitnodiging uit een replace-seat respons ({ ok, tableId, seat, token }).
 */
export function extractReplacedSeatInvite(
  data: unknown,
  fallbackTableId: string,
  fallbackSeat: Seat,
  fallbackName?: string
): TdSeatInvite | null {
  const token = extractReplacedToken(data);
  if (!token) return null;

  const obj = data && typeof data === 'object' ? (data as Record<string, unknown>) : null;
  const tableId =
    obj && typeof obj.tableId === 'string' && obj.tableId.trim()
      ? obj.tableId.trim()
      : fallbackTableId.trim();
  const seatCandidate = obj && typeof obj.seat === 'string' ? obj.seat.trim() : '';
  const role: Seat = TD_SEATS.includes(seatCandidate as Seat)
    ? (seatCandidate as Seat)
    : fallbackSeat;
  const cleanedName = (fallbackName ?? '').trim();

  return {
    tableId,
    role,
    token,
    ...(cleanedName ? { name: cleanedName } : {}),
    replaced: true,
  };
}

/**
 * Na replace-seat wordt uitsluitend de nieuwe link voor die vervangen stoel getoond,
 * zodat oude ongeldige links nooit per ongeluk gedeeld worden.
 */
export function applyReplacedSeatInvite(
  _current: TdTableInvites | null,
  next: TdSeatInvite
): TdTableInvites {
  return {
    tableId: next.tableId,
    invites: {
      [next.role]: next,
    },
  };
}

/**
 * Maskeert tokens en admin-sleutels in de inklapbare serverrespons (<details>)
 * zodat gevoelige waarden niet in de JSON-weergave blijven hangen.
 */
function redactTdResponse(value: unknown): unknown {
  if (value === null || typeof value !== 'object') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactTdResponse(item));
  }
  const out: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
    const lower = key.toLowerCase();
    if (
      lower === 'tokens' &&
      val !== null &&
      typeof val === 'object' &&
      !Array.isArray(val)
    ) {
      const redactedMap: Record<string, unknown> = {};
      for (const [tk, tv] of Object.entries(val as Record<string, unknown>)) {
        redactedMap[tk] = typeof tv === 'string' && tv.length > 0 ? '[redacted]' : tv;
      }
      out[key] = redactedMap;
    } else if (
      lower === 'tokensbytable' &&
      val !== null &&
      typeof val === 'object' &&
      !Array.isArray(val)
    ) {
      const redactedTables: Record<string, unknown> = {};
      for (const [tableId, tableTokens] of Object.entries(val as Record<string, unknown>)) {
        if (tableTokens !== null && typeof tableTokens === 'object' && !Array.isArray(tableTokens)) {
          const inner: Record<string, unknown> = {};
          for (const [tk, tv] of Object.entries(tableTokens as Record<string, unknown>)) {
            inner[tk] = typeof tv === 'string' && tv.length > 0 ? '[redacted]' : tv;
          }
          redactedTables[tableId] = inner;
        } else {
          redactedTables[tableId] = redactTdResponse(tableTokens);
        }
      }
      out[key] = redactedTables;
    } else if (
      typeof val === 'string' &&
      val.length > 0 &&
      (lower === 'token' ||
        lower === 'tdtoken' ||
        lower === 'seattoken' ||
        lower === 'newtoken' ||
        lower === 'authorization' ||
        lower === 'password' ||
        lower === 'adminkey' ||
        lower === 'x-admin-key')
    ) {
      out[key] = '[redacted]';
    } else {
      out[key] = redactTdResponse(val);
    }
  }
  return out;
}

/**
 * Voert een beveiligde TD-beheeraanroep uit richting TournamentObject of TableObject
 * met uitsluitend Authorization: Bearer <tdToken>.
 */
export async function tdAdminRequest({
  workerUrl,
  path,
  method,
  tdToken,
  body,
  fetchImpl = fetch,
}: TdAdminRequestOptions): Promise<TdAdminRequestResult> {
  if (!isGeldigeWorkerUrl(workerUrl)) {
    return { ok: false, status: null, data: null, errorCode: 'INVALID_URL' };
  }
  const token = tdToken.trim();
  if (!token) {
    return { ok: false, status: null, data: null, errorCode: 'MISSING_TOKEN' };
  }

  const base = workerUrl.trim().replace(/\/+$/, '');
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${base}${normalizedPath}`;

  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
  };
  if (method === 'POST') {
    headers['Content-Type'] = 'application/json';
  }

  try {
    const response = await fetchImpl(url, {
      method,
      headers,
      ...(method === 'POST' ? { body: JSON.stringify(body ?? {}) } : {}),
    });

    const text = await response.text();
    let parsed: unknown = null;
    if (text) {
      try {
        parsed = JSON.parse(text) as unknown;
      } catch {
        parsed = { raw: text };
      }
    }

    if (response.status === 401) {
      return {
        ok: false,
        status: 401,
        data: parsed,
        errorCode: 'UNAUTHORIZED',
      };
    }

    if (!response.ok) {
      const serverMessage =
        parsed &&
        typeof parsed === 'object' &&
        typeof (parsed as { error?: unknown }).error === 'string' &&
        String((parsed as { error: string }).error).trim()
          ? String((parsed as { error: string }).error).trim()
          : parsed &&
              typeof parsed === 'object' &&
              typeof (parsed as { message?: unknown }).message === 'string' &&
              String((parsed as { message: string }).message).trim()
            ? String((parsed as { message: string }).message).trim()
            : parsed &&
                typeof parsed === 'object' &&
                typeof (parsed as { raw?: unknown }).raw === 'string' &&
                String((parsed as { raw: string }).raw).trim()
              ? String((parsed as { raw: string }).raw).trim()
              : `HTTP ${response.status}`;
      const errorCode: TdAdminRequestResult['errorCode'] =
        response.status === 400
          ? 'BAD_REQUEST'
          : response.status === 404
            ? 'NOT_FOUND'
            : response.status === 502
              ? 'BAD_GATEWAY'
              : 'HTTP_ERROR';
      return {
        ok: false,
        status: response.status,
        data: parsed,
        errorCode,
        errorMessage: serverMessage,
      };
    }

    return {
      ok: true,
      status: response.status,
      data: parsed,
    };
  } catch (err) {
    return {
      ok: false,
      status: null,
      data: null,
      errorCode: 'NETWORK_ERROR',
      errorMessage: err instanceof Error ? err.message : undefined,
    };
  }
}

function getSeatDisplayName(seat: Seat, lang: 'nl' | 'en' | 'fr'): string {
  if (lang === 'en') {
    if (seat === 'N') return 'N (North)';
    if (seat === 'O') return 'E (East)';
    if (seat === 'Z') return 'S (South)';
    return 'W (West)';
  }
  if (lang === 'fr') {
    if (seat === 'N') return 'N (Nord)';
    if (seat === 'O') return 'E (Est)';
    if (seat === 'Z') return 'S (Sud)';
    return 'O (Ouest)';
  }
  if (seat === 'N') return 'N (Noord)';
  if (seat === 'O') return 'O (Oost)';
  if (seat === 'Z') return 'Z (Zuid)';
  return 'W (West)';
}

function parseTournamentStatus(data: unknown): TournamentStatusSnapshot | null {
  if (!data || typeof data !== 'object') return null;
  const obj = data as Record<string, unknown>;
  const movSummary = extractMovementStatusSummary(data);
  const movementRound1HasPairKeys = movementHeeftServerPaarSleutels(obj.movement, 1);
  const mode: TdTournamentMode | undefined =
    obj.mode === 'online' || obj.mode === 'physical' ? obj.mode : undefined;
  const boardCount =
    typeof obj.boardCount === 'number' && Number.isFinite(obj.boardCount)
      ? obj.boardCount
      : Array.isArray(obj.boards)
        ? obj.boards.length
        : undefined;
  const ownerTdId =
    typeof obj.ownerTdId === 'string' && obj.ownerTdId.trim()
      ? obj.ownerTdId.trim()
      : undefined;
  return {
    ...(typeof obj.title === 'string' ? { title: obj.title } : {}),
    ...(typeof obj.status === 'string' ? { status: obj.status } : {}),
    ...(mode ? { mode } : {}),
    ...(ownerTdId ? { ownerTdId } : {}),
    ...(typeof obj.currentRound === 'number' ? { currentRound: obj.currentRound } : {}),
    ...(typeof obj.totalRounds === 'number' ? { totalRounds: obj.totalRounds } : {}),
    ...(typeof obj.tableCount === 'number' ? { tableCount: obj.tableCount } : {}),
    ...(boardCount !== undefined ? { boardCount } : {}),
    ...(typeof obj.flagCount === 'number' ? { flagCount: obj.flagCount } : {}),
    ...(movSummary.pairCount !== undefined ? { pairCount: movSummary.pairCount } : {}),
    ...(movSummary.hasMovement !== undefined ? { hasMovement: movSummary.hasMovement } : {}),
    ...(movSummary.movementName !== undefined ? { movementName: movSummary.movementName } : {}),
    ...(movSummary.movementRoundCount !== undefined
      ? { movementRoundCount: movSummary.movementRoundCount }
      : {}),
    ...(movementRound1HasPairKeys !== undefined ? { movementRound1HasPairKeys } : {}),
  };
}

/**
 * Afgebakend TD- en beheerdersoverzicht voor MyBridge-tables.
 * Bewaart tdToken uitsluitend in React-geheugen en stuurt Authorization: Bearer <tdToken>.
 */
export function TdDashboard({
  initialWorkerUrl = '',
  initialTournamentId = '',
  initialPlayerBaseUrl,
  initialTdToken = '',
  initialTdSession = null,
  initialTournaments = [],
  initialIncludeFinished = false,
  initialConfirmingFinish = false,
  initialStatus = null,
  initialAssignments = [],
  initialInvites = null,
  initialTableInvites = [],
  initialReplacedToken = null,
  initialLastResponse = null,
  initialPairs = [],
  initialMovement = null,
  initialGenerateRound = '1',
  initialTablePrefix = 'T',
  initialInitTables = true,
  initialFlags = [],
  initialConfirmingNextRound = false,
  initialGenerateWarnings = [],
  initialGenerateMissingPairKeys = [],
  initialBoards = [],
  initialBoardCount = null,
  initialDdCount = 0,
  initialPendingImportBoards = null,
  initialMode,
  onOnlineTournamentStatusChanged,
  onTdSessionChange,
  onExit,
}: TdDashboardProps): ReactElement {
  const { t, taal } = useTranslation();

  // Sessietoken (tdToken) uitsluitend in React-geheugen; nooit in storage, URL of console.
  const [workerUrl, setWorkerUrl] = useState<string>(
    () => initialWorkerUrl || getStoredPreferences().tdWorkerUrl || ''
  );
  const [tournamentId, setTournamentId] = useState<string>(initialTournamentId);
  const [playerBaseUrl, setPlayerBaseUrl] = useState<string>(
    () => initialPlayerBaseUrl ?? getDefaultPlayerBaseUrl()
  );
  const [tdToken, setTdToken] = useState<string>(initialTdToken || initialTdSession?.tdToken || '');
  const [tdSession, setTdSession] = useState<TdSession | null>(
    initialTdSession ?? (initialTdToken ? { tdToken: initialTdToken } : null)
  );
  const [loginEmail, setLoginEmail] = useState<string>('');
  const [loginPassword, setLoginPassword] = useState<string>('');
  const [loginPasswordVisible, setLoginPasswordVisible] = useState<boolean>(false);

  const [tournaments, setTournaments] = useState<TdTournamentSummary[]>(initialTournaments);
  const [includeFinished, setIncludeFinished] = useState<boolean>(initialIncludeFinished);
  const [confirmingFinish, setConfirmingFinish] = useState<boolean>(initialConfirmingFinish);
  const [createTournamentId, setCreateTournamentId] = useState<string>('');
  const [createTournamentTitle, setCreateTournamentTitle] = useState<string>('');
  const [createTournamentRounds, setCreateTournamentRounds] = useState<string>('6');
  const [createTournamentMode, setCreateTournamentMode] = useState<TdTournamentMode>('online');
  const [createdTdRecoveryCode, setCreatedTdRecoveryCode] = useState<string | null>(null);
  const [onlinePanelRefreshKey, setOnlinePanelRefreshKey] = useState<number>(0);
  const [statusData, setStatusData] = useState<TournamentStatusSnapshot | null>(initialStatus);
  const [boards, setBoards] = useState<TdTournamentBoard[]>(initialBoards);
  const [boardCount, setBoardCount] = useState<number | null>(
    initialBoardCount ?? initialStatus?.boardCount ?? (initialBoards.length > 0 ? initialBoards.length : null)
  );
  const [movementData, setMovementData] = useState<LoopschemaData>(
    () => initialMovement ?? converteerStandaardBewegingNaarLoopschema('mitchell', 4, 4)
  );
  const [boardsGenerateCount, setBoardsGenerateCount] = useState<string>(() => {
    const initialCount = berekenAantalSpellenVoorLoopschema(
      initialMovement ?? converteerStandaardBewegingNaarLoopschema('mitchell', 4, 4)
    );
    return String(initialCount ?? 8);
  });
  const [sessionPbnText, setSessionPbnText] = useState<string>('');
  const [ddResults, setDdResults] = useState<TdBoardDdPayload[]>([]);
  const [ddCount, setDdCount] = useState<number>(initialDdCount);
  const [ddJsonInput, setDdJsonInput] = useState<string>('');
  const [pendingImportBoards, setPendingImportBoards] = useState<
    TdImportedBoardPayload[] | null
  >(initialPendingImportBoards);
  const pbnImportInputRef = useRef<HTMLInputElement | null>(null);
  const addressBookImportRef = useRef<HTMLInputElement | null>(null);
  const centralBackupImportRef = useRef<HTMLInputElement | null>(null);
  const [addressBookSummary, setAddressBookSummary] = useState<TdAddressBookData>(() =>
    loadTdAddressBook()
  );
  const [confirmingClearAddressBook, setConfirmingClearAddressBook] = useState<boolean>(false);
  const [addressBookNotice, setAddressBookNotice] = useState<string | null>(null);
  const [addressBookError, setAddressBookError] = useState<string | null>(null);
  const [backupStats, setBackupStats] = useState<LocalBackupStats>(() => getLocalBackupStats());
  const [backupModalOpen, setBackupModalOpen] = useState<boolean>(
    () => getLocalBackupStats().shouldAutoOpenModal
  );
  const [backupNotice, setBackupNotice] = useState<string | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);
  const [assignments, setAssignments] = useState<TdTableAssignment[]>(initialAssignments);
  const [activeInvites, setActiveInvites] = useState<TdTableInvites | null>(initialInvites);
  const [tableInvites, setTableInvites] = useState<TdTableInvites[]>(initialTableInvites);
  const [copiedInviteKey, setCopiedInviteKey] = useState<string | null>(null);
  const [pauseReason, setPauseReason] = useState<string>('');

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
    const onAbUpdate = (): void => {
      setAddressBookSummary(loadTdAddressBook());
      setBackupStats(getLocalBackupStats());
    };
    const onBackupUpdate = (): void => {
      setBackupStats(getLocalBackupStats());
    };
    window.addEventListener(TD_ADDRESS_BOOK_UPDATED_EVENT, onAbUpdate);
    window.addEventListener(LOCAL_BACKUP_UPDATED_EVENT, onBackupUpdate);
    return () => {
      window.removeEventListener(TD_ADDRESS_BOOK_UPDATED_EVENT, onAbUpdate);
      window.removeEventListener(LOCAL_BACKUP_UPDATED_EVENT, onBackupUpdate);
    };
  }, []);

  const handleExportCentralBackup = useCallback((): void => {
    const json = exportLocalBackupJson();
    if (typeof document !== 'undefined' && typeof Blob !== 'undefined') {
      const dateTag = new Date().toISOString().slice(0, 10);
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `mybridge-backup-${dateTag}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }
    markBackupCompleted();
    setBackupStats(getLocalBackupStats());
    setBackupModalOpen(false);
    setBackupError(null);
    setBackupNotice(t('onlineTournaments.backupVoltooidMelding'));
  }, [t]);

  const handleSnoozeBackup = useCallback((): void => {
    snoozeBackupReminder(BACKUP_SNOOZE_DAYS);
    setBackupStats(getLocalBackupStats());
    setBackupModalOpen(false);
  }, []);
  const [assignTableId, setAssignTableId] = useState<string>('');
  const [assignRound, setAssignRound] = useState<string>('1');
  const [assignSeatNames, setAssignSeatNames] = useState<Record<Seat, string>>({
    N: '',
    O: '',
    Z: '',
    W: '',
  });

  // Sessie 465: fysieke zaalmodus is uitgefaseerd; online 7-stappen flowchart is de enige standaardweergave.
  const DEPRECATED_PHYSICAL_FLOW_ENABLED = false;
  const activeTournamentSummary = tournaments.find(
    (item) => item.tournamentId === tournamentId.trim()
  );
  const explicitTournamentMode = statusData?.mode ?? activeTournamentSummary?.mode ?? initialMode;
  const isOnlineTournamentMode = !DEPRECATED_PHYSICAL_FLOW_ENABLED || (explicitTournamentMode ?? createTournamentMode) === 'online';
  const isOnlineFlowchartActive =
    !DEPRECATED_PHYSICAL_FLOW_ENABLED ||
    (Boolean(tournamentId.trim()) && Boolean(tdToken) && initialMode === 'online');
  const showPhysicalQrPanels = DEPRECATED_PHYSICAL_FLOW_ENABLED && explicitTournamentMode !== 'online';
  const onlineMovementSort = useMemo(() => {
    if (!isOnlineTournamentMode) {
      return { schema: movementData, toegepast: false as const, conflictReason: undefined };
    }
    return sorteerLoopschemaPerSpelgroepVoorOnline(movementData);
  }, [isOnlineTournamentMode, movementData]);
  const [pairsDraft, setPairsDraft] = useState<TdRegisteredPair[]>(initialPairs);
  const [generateRound, setGenerateRound] = useState<string>(initialGenerateRound);
  const [tablePrefix, setTablePrefix] = useState<string>(initialTablePrefix);
  const [initTables, setInitTables] = useState<boolean>(initialInitTables);

  const [targetTableId, setTargetTableId] = useState<string>('');
  const [replaceSeat, setReplaceSeat] = useState<Seat>('N');
  const [replaceName, setReplaceName] = useState<string>('');
  const [replacedToken, setReplacedToken] = useState<string | null>(initialReplacedToken);
  const [tokenCopied, setTokenCopied] = useState<boolean>(false);

  const [flagTableId, setFlagTableId] = useState<string>('');
  const [flagRound, setFlagRound] = useState<string>('1');
  const [flagReason, setFlagReason] = useState<string>('');
  const [flags, setFlags] = useState<TdReviewFlag[]>(initialFlags);
  const [confirmingNextRound, setConfirmingNextRound] = useState<boolean>(
    initialConfirmingNextRound
  );
  const [generateWarnings, setGenerateWarnings] = useState<string[]>(initialGenerateWarnings);
  const [generateMissingPairKeys, setGenerateMissingPairKeys] = useState<string[]>(
    initialGenerateMissingPairKeys
  );
  const [copiedPersonalLinkKey, setCopiedPersonalLinkKey] = useState<string | null>(null);

  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);
  const [lastResponse, setLastResponse] = useState<unknown>(initialLastResponse);
  const [testFillRequestKey, setTestFillRequestKey] = useState<number>(0);

  const handleOnlineResponseLog = useCallback((entry: OnlineClientResponseLog) => {
    setLastResponse({
      timestamp: entry.timestamp,
      method: entry.method,
      url: entry.url,
      status: entry.status,
      ok: entry.ok,
      ...(entry.errorCode ? { errorCode: entry.errorCode } : {}),
      data: entry.data,
    });
  }, []);

  useEffect(() => {
    return subscribeOnlineClientResponse(handleOnlineResponseLog);
  }, [handleOnlineResponseLog]);

  useEffect(() => {
    return () => {
      setActiveInvites(null);
      setTableInvites([]);
      setReplacedToken(null);
    };
  }, []);

  const clearLocalSession = useCallback(() => {
    setTdToken('');
    setTdSession(null);
    onTdSessionChange?.(null);
    setActiveInvites(null);
    setTableInvites([]);
    setReplacedToken(null);
  }, [onTdSessionChange]);

  const handleAutoLogout401 = useCallback(() => {
    clearLocalSession();
    setFeedback({ type: 'error', text: t('tdDashboard.sessieVerlopen401Melding') });
  }, [clearLocalSession, t]);

  const formatErrorText = useCallback(
    (res: TdAdminRequestResult): string => {
      switch (res.errorCode) {
        case 'INVALID_URL':
          return t('tdDashboard.foutOngeldigeUrl');
        case 'MISSING_TOKEN':
          return t('tdDashboard.foutTokenOntbreekt');
        case 'BAD_REQUEST':
          return `${t('tdDashboard.fout400')}${res.errorMessage ? ` ${res.errorMessage}` : ''}`;
        case 'UNAUTHORIZED':
          return t('tdDashboard.sessieVerlopen401Melding');
        case 'NOT_FOUND':
          return `${t('tdDashboard.fout404')}${res.errorMessage ? ` ${res.errorMessage}` : ''}`;
        case 'BAD_GATEWAY':
          return `${t('tdDashboard.fout502')}${res.errorMessage ? ` ${res.errorMessage}` : ''}`;
        case 'NETWORK_ERROR':
          return `${t('tdDashboard.foutNetwerk')}${res.errorMessage ? ` (${res.errorMessage})` : ''}`;
        default:
          return `${t('tdDashboard.foutHttp')} ${res.status ?? ''} ${res.errorMessage ?? ''}`.trim();
      }
    },
    [t]
  );

  const handleLogin = useCallback(async () => {
    const email = loginEmail.trim();
    if (!isGeldigeWorkerUrl(workerUrl) || !email || !loginPassword) {
      setFeedback({ type: 'error', text: t('tdDashboard.foutLoginVeldenOntbreken') });
      return;
    }
    setBusyAction('login');
    setFeedback(null);
    try {
      const res = await tdLoginRequest({
        workerUrl,
        email,
        password: loginPassword,
      });
      setLastResponse(res.data ?? { status: res.status, errorCode: res.errorCode });
      if (!res.ok || !res.session) {
        setFeedback({
          type: 'error',
          text: res.errorMessage
            ? `${t('tdDashboard.foutLoginMislukt')} (${res.errorMessage})`
            : t('tdDashboard.foutLoginMislukt'),
        });
        return;
      }
      setTdToken(res.session.tdToken);
      setTdSession(res.session);
      onTdSessionChange?.(res.session);
      setLoginPassword('');
      setLoginPasswordVisible(false);
      setFeedback({ type: 'ok', text: t('tdDashboard.verbindingOkMelding') });
    } finally {
      setBusyAction(null);
    }
  }, [loginEmail, loginPassword, onTdSessionChange, t, workerUrl]);

  const handleLogout = useCallback(async () => {
    setBusyAction('logout');
    try {
      if (tdToken) {
        await tdLogoutRequest({ workerUrl, tdToken });
      }
    } finally {
      clearLocalSession();
      setBusyAction(null);
      setFeedback({ type: 'ok', text: t('tdDashboard.uitgelogdMelding') });
    }
  }, [clearLocalSession, t, tdToken, workerUrl]);

  const runAction = useCallback(
    async (
      actionKey: string,
      path: string,
      method: 'GET' | 'POST',
      body: Record<string, unknown> | undefined,
      onSuccess: (data: unknown) => string
    ) => {
      setBusyAction(actionKey);
      setFeedback(null);
      try {
        const res = await tdAdminRequest({
          workerUrl,
          path,
          method,
          tdToken,
          body,
        });
        setLastResponse(res.data ?? { status: res.status, errorCode: res.errorCode });
        if (!res.ok) {
          if (res.status === 401) {
            handleAutoLogout401();
            return;
          }
          setFeedback({ type: 'error', text: formatErrorText(res) });
          return;
        }
        setFeedback({ type: 'ok', text: onSuccess(res.data) });
      } finally {
        setBusyAction(null);
      }
    },
    [formatErrorText, handleAutoLogout401, tdToken, workerUrl]
  );

  const trimmedTournamentId = tournamentId.trim();
  const encodedTournamentId = encodeURIComponent(trimmedTournamentId);
  const trimmedTableId = targetTableId.trim();
  const encodedTableId = encodeURIComponent(trimmedTableId);

  const fetchTournamentStatus = useCallback(
    async (idToFetch: string) => {
      const cleanedId = idToFetch.trim();
      if (!cleanedId) {
        setFeedback({ type: 'error', text: t('tdDashboard.foutToernooiOntbreekt') });
        return;
      }
      await runAction(
        'status',
        `/tournaments/${encodeURIComponent(cleanedId)}/status`,
        'GET',
        undefined,
        (data) => {
          setStatusData(parseTournamentStatus(data));
          if (
            data &&
            typeof data === 'object' &&
            Array.isArray((data as { tables?: unknown }).tables)
          ) {
            setAssignments(parseTournamentTablesFromStatus(data));
          }
          if (
            data &&
            typeof data === 'object' &&
            Array.isArray((data as { flags?: unknown }).flags)
          ) {
            setFlags(parseTournamentFlagsFromStatus(data));
          }
          const loadedPairs = parsePairsFromStatus(data);
          if (loadedPairs.length > 0) {
            setPairsDraft(loadedPairs);
          }
          return t('tdDashboard.statusBijgewerkt');
        }
      );
    },
    [runAction, t]
  );

  const handleRefreshStatus = () => {
    void fetchTournamentStatus(trimmedTournamentId);
  };

  const handleLoadTournaments = useCallback(async () => {
    setBusyAction('tournaments');
    setFeedback(null);
    try {
      const res = await tdAdminRequest({
        workerUrl,
        path: buildTournamentsListPath(includeFinished),
        method: 'GET',
        tdToken,
      });
      setLastResponse(res.data ?? { status: res.status, errorCode: res.errorCode });
      if (!res.ok) {
        if (res.status === 401) {
          handleAutoLogout401();
          return;
        }
        setFeedback({ type: 'error', text: formatErrorText(res) });
        return;
      }
      const list = parseTournamentsListResponse(res.data);
      setTournaments(list);
      setFeedback({ type: 'ok', text: t('tdDashboard.toernooienGeladen') });
    } finally {
      setBusyAction(null);
    }
  }, [formatErrorText, handleAutoLogout401, includeFinished, t, tdToken, workerUrl]);

  const handleCreateTournament = async () => {
    const tId = createTournamentId.trim();
    const title = createTournamentTitle.trim();
    const roundsNum = Number(createTournamentRounds);
    if (!tId || !title || !Number.isFinite(roundsNum) || roundsNum < 1) {
      setFeedback({ type: 'error', text: t('tdDashboard.foutNieuwToernooiOngeldig') });
      return;
    }

    setBusyAction('create-tournament');
    setFeedback(null);
    try {
      const result = await createTournamentAndRefresh({
        workerUrl,
        tdToken,
        tournamentId: tId,
        title,
        totalRounds: roundsNum,
        mode: createTournamentMode,
        includeFinished,
      });
      setLastResponse(
        result.createRes.data ?? {
          status: result.createRes.status,
          errorCode: result.createRes.errorCode,
        }
      );
      if (!result.ok || !result.tournamentId || !result.tournament) {
        if (result.createRes.status === 401) {
          handleAutoLogout401();
          return;
        }
        setFeedback({ type: 'error', text: formatErrorText(result.createRes) });
        return;
      }

      const rawCreateData =
        result.createRes.data && typeof result.createRes.data === 'object'
          ? (result.createRes.data as Record<string, unknown>)
          : null;
      const recoveryCode =
        rawCreateData && typeof rawCreateData.tdRecoveryCode === 'string'
          ? rawCreateData.tdRecoveryCode
          : null;
      setCreatedTdRecoveryCode(recoveryCode);
      setTournamentId(result.tournamentId);
      setConfirmingFinish(false);
      setConfirmingNextRound(false);
      setActiveInvites(null);
      setTableInvites([]);
      setCopiedInviteKey(null);
      setReplacedToken(null);
      setTokenCopied(false);
      setAssignments([]);
      setFlags([]);
      setBoards([]);
      setBoardCount(0);
      setStatusData({
        title: result.tournament.title,
        status: result.tournament.status,
        ...(result.tournament.mode ? { mode: result.tournament.mode } : {}),
        ...(result.tournament.ownerTdId
          ? { ownerTdId: result.tournament.ownerTdId }
          : tdSession?.tdId
            ? { ownerTdId: tdSession.tdId }
            : {}),
        currentRound: result.tournament.currentRound,
        totalRounds: result.tournament.totalRounds,
        tableCount: 0,
        boardCount: 0,
        flagCount: 0,
      });
      if (result.tournaments) {
        setTournaments(result.tournaments);
      }
      setCreateTournamentId('');
      setCreateTournamentTitle('');
      setFeedback({ type: 'ok', text: t('tdDashboard.toernooiAangemaakt') });
    } finally {
      setBusyAction(null);
    }
  };

  const handleGenerateBoards = async () => {
    if (!trimmedTournamentId) {
      setFeedback({ type: 'error', text: t('tdDashboard.foutToernooiOntbreekt') });
      return;
    }
    const parsedCount = Number.parseInt(boardsGenerateCount, 10);
    setBusyAction('generate-boards');
    setFeedback(null);
    try {
      const result = await generateBoardsAndRefresh({
        workerUrl,
        tdToken,
        tournamentId: trimmedTournamentId,
        count: Number.isFinite(parsedCount) && parsedCount > 0 ? parsedCount : undefined,
      });
      setLastResponse(result.boardsRes?.data ?? result.generateRes.data);
      if (!result.ok) {
        if (result.generateRes.status === 401) {
          handleAutoLogout401();
          return;
        }
        setFeedback({ type: 'error', text: formatErrorText(result.generateRes) });
        return;
      }
      setBoards(result.boards);
      setBoardCount(result.boardCount);
      setFeedback({
        type: 'ok',
        text: `${t('tdDashboard.spellenGegenereerdMelding')} ${result.boardCount}`,
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleLoadBoards = async () => {
    if (!trimmedTournamentId) {
      setFeedback({ type: 'error', text: t('tdDashboard.foutToernooiOntbreekt') });
      return;
    }
    await runAction(
      'load-boards',
      `/tournaments/${encodedTournamentId}/boards`,
      'GET',
      undefined,
      (data) => {
        const parsed = parseTournamentBoardsResponse(data);
        setBoards(parsed.boards);
        setBoardCount(parsed.count);
        return `${t('tdDashboard.spellenGeladenMelding')} ${parsed.count}`;
      }
    );
  };

  const handleFetchSessionPbn = async () => {
    if (!trimmedTournamentId) {
      setFeedback({ type: 'error', text: t('tdDashboard.foutToernooiOntbreekt') });
      return;
    }
    setBusyAction('fetch-session-pbn');
    setFeedback(null);
    try {
      const res = await fetchTdExportPbn({
        workerUrl,
        path: `/tournaments/${encodedTournamentId}/exports/session.pbn`,
        tdToken,
      });
      if (!res.ok) {
        if (res.status === 401) {
          handleAutoLogout401();
          return;
        }
        setFeedback({
          type: 'error',
          text: formatErrorText({
            ok: false,
            status: res.status,
            data: null,
            errorCode: res.errorCode,
            errorMessage: res.errorMessage,
          }),
        });
        return;
      }
      setSessionPbnText(res.text);
      const count = parsePbnBoardsForDd(res.text).length;
      setFeedback({
        type: 'ok',
        text: `${t('tdDashboard.pbnOpgehaaldMelding')} ${count}`,
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleComputeDd = () => {
    if (!sessionPbnText.trim()) {
      setFeedback({ type: 'error', text: t('tdDashboard.foutGeenPbn') });
      return;
    }
    try {
      const computed = computeDdResultsFromPbn(sessionPbnText);
      if (computed.length === 0) {
        setFeedback({ type: 'error', text: t('tdDashboard.foutGeenPbn') });
        return;
      }
      setDdResults(computed);
      setDdCount(computed.length);
      setSessionPbnText(enrichPbnWithDdResults(sessionPbnText, computed));
      setFeedback({
        type: 'ok',
        text: `${t('tdDashboard.ddBerekendMelding')} ${computed.length} · ${t('tdDashboard.pbnMatrixToegevoegdMelding')}`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : t('tdDashboard.foutDdJsonOngeldig'),
      });
    }
  };

  const handleImportDdJson = () => {
    const parsed = parseDdJsonImport(ddJsonInput);
    if (!parsed) {
      setFeedback({ type: 'error', text: t('tdDashboard.foutDdJsonOngeldig') });
      return;
    }
    setDdResults(parsed);
    setDdCount(parsed.length);
    setFeedback({
      type: 'ok',
      text: `${t('tdDashboard.ddBerekendMelding')} ${parsed.length}`,
    });
  };

  const handleUploadDd = async () => {
    if (!trimmedTournamentId) {
      setFeedback({ type: 'error', text: t('tdDashboard.foutToernooiOntbreekt') });
      return;
    }
    if (ddResults.length === 0) {
      setFeedback({ type: 'error', text: t('tdDashboard.foutGeenDd') });
      return;
    }
    setBusyAction('upload-dd');
    setFeedback(null);
    try {
      const res = await uploadBoardsDdAndRefreshPbn({
        workerUrl,
        tdToken,
        tournamentId: trimmedTournamentId,
        ddResults,
      });
      setLastResponse(
        res.uploadRes.data ?? {
          status: res.uploadRes.status,
          errorCode: res.uploadRes.errorCode,
        }
      );
      if (!res.ok) {
        if (res.unauthorized) {
          handleAutoLogout401();
          return;
        }
        setFeedback({ type: 'error', text: formatErrorText(res.uploadRes) });
        return;
      }
      if (res.cacheInvalidated) {
        if (res.refreshedPbnText) {
          setSessionPbnText(
            /\[OptimumResultTable\b/i.test(res.refreshedPbnText)
              ? res.refreshedPbnText
              : enrichPbnWithDdResults(res.refreshedPbnText, ddResults)
          );
        } else {
          setSessionPbnText('');
        }
      }
      if (res.unauthorized) {
        handleAutoLogout401();
        return;
      }
      setFeedback({
        type: 'ok',
        text: `${t('tdDashboard.ddGeuploadMelding')} ${ddResults.length}`,
      });
    } finally {
      setBusyAction(null);
    }
  };

  const runPbnImport = async (boardsToImport: TdImportedBoardPayload[], replace: boolean) => {
    if (!trimmedTournamentId) {
      setFeedback({ type: 'error', text: t('tdDashboard.foutToernooiOntbreekt') });
      return;
    }
    setBusyAction('import-pbn');
    setFeedback(null);
    try {
      const res = await importBoardsFromPbn({
        workerUrl,
        tdToken,
        tournamentId: trimmedTournamentId,
        boards: boardsToImport,
        replace,
      });
      setLastResponse(
        res.importRes.data ?? {
          status: res.importRes.status,
          errorCode: res.importRes.errorCode,
        }
      );
      if (!res.ok) {
        if (res.unauthorized) {
          setPendingImportBoards(null);
          handleAutoLogout401();
          return;
        }
        if (res.conflict) {
          setPendingImportBoards(boardsToImport);
          setFeedback({ type: 'error', text: t('tdDashboard.pbnImportOverschrijvenVraag') });
          return;
        }
        setFeedback({ type: 'error', text: formatErrorText(res.importRes) });
        return;
      }

      setPendingImportBoards(null);
      if (res.boards !== undefined) {
        setBoards(res.boards);
      }
      if (res.boardCount !== undefined) {
        setBoardCount(res.boardCount);
      }
      setSessionPbnText(res.refreshedPbnText ?? '');
      if (res.unauthorized) {
        handleAutoLogout401();
        return;
      }
      setFeedback({
        type: 'ok',
        text: `${t('tdDashboard.pbnGeimporteerdMelding')} ${res.boardCount ?? boardsToImport.length}`,
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handlePbnFileSelected = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!trimmedTournamentId) {
      setFeedback({ type: 'error', text: t('tdDashboard.foutToernooiOntbreekt') });
      return;
    }
    const text = await file.text();
    let parsed: TdImportedBoardPayload[];
    try {
      parsed = parsePbnForImport(text);
    } catch {
      setPendingImportBoards(null);
      setFeedback({ type: 'error', text: t('tdDashboard.foutPbnImportOngeldigeDeal') });
      return;
    }
    if (parsed.length === 0) {
      setPendingImportBoards(null);
      setFeedback({ type: 'error', text: t('tdDashboard.foutPbnImportLeeg') });
      return;
    }
    await runPbnImport(parsed, false);
  };

  const handleConfirmOverwriteImport = async () => {
    if (!pendingImportBoards || pendingImportBoards.length === 0) return;
    await runPbnImport(pendingImportBoards, true);
  };

  const handleCancelOverwriteImport = () => {
    setPendingImportBoards(null);
    setFeedback(null);
  };

  const handleDownloadSessionPbn = async () => {
    if (!trimmedTournamentId) {
      setFeedback({ type: 'error', text: t('tdDashboard.foutToernooiOntbreekt') });
      return;
    }
    if (sessionPbnText.trim()) {
      triggerBrowserTextDownload(`${trimmedTournamentId}-session.pbn`, sessionPbnText);
      return;
    }
    setBusyAction('download-session-pbn');
    try {
      const res = await fetchTdExportPbn({
        workerUrl,
        path: `/tournaments/${encodedTournamentId}/exports/session.pbn`,
        tdToken,
      });
      if (!res.ok) {
        if (res.status === 401) {
          handleAutoLogout401();
          return;
        }
        setFeedback({
          type: 'error',
          text: formatErrorText({
            ok: false,
            status: res.status,
            data: null,
            errorCode: res.errorCode,
            errorMessage: res.errorMessage,
          }),
        });
        return;
      }
      setSessionPbnText(res.text);
      triggerBrowserTextDownload(`${trimmedTournamentId}-session.pbn`, res.text);
    } finally {
      setBusyAction(null);
    }
  };

  const handleDownloadPairPbn = async (pairKey: string) => {
    if (!trimmedTournamentId) {
      setFeedback({ type: 'error', text: t('tdDashboard.foutToernooiOntbreekt') });
      return;
    }
    setBusyAction(`download-pair-pbn-${pairKey}`);
    try {
      const res = await fetchTdExportPbn({
        workerUrl,
        path: `/tournaments/${encodedTournamentId}/exports/pairs/${encodeURIComponent(pairKey)}.pbn`,
        tdToken,
      });
      if (!res.ok) {
        if (res.status === 401) {
          handleAutoLogout401();
          return;
        }
        setFeedback({
          type: 'error',
          text: formatErrorText({
            ok: false,
            status: res.status,
            data: null,
            errorCode: res.errorCode,
            errorMessage: res.errorMessage,
          }),
        });
        return;
      }
      triggerBrowserTextDownload(`${trimmedTournamentId}-${pairKey}.pbn`, res.text);
    } finally {
      setBusyAction(null);
    }
  };

  const handleSelectTournament = (item: TdTournamentSummary) => {
    setTournamentId(item.tournamentId);
    setConfirmingFinish(false);
    setConfirmingNextRound(false);
    // Wis tijdelijke uitnodigingslinks/QR-codes bij wisselen van toernooi
    setActiveInvites(null);
    setTableInvites([]);
    setCopiedInviteKey(null);
    setReplacedToken(null);
    setTokenCopied(false);
    setAssignments([]);
    setFlags([]);
    setBoards([]);
    setBoardCount(null);
    void fetchTournamentStatus(item.tournamentId);
  };

  const handleFinishTournament = async () => {
    if (!trimmedTournamentId) {
      setFeedback({ type: 'error', text: t('tdDashboard.foutToernooiOntbreekt') });
      return;
    }
    setBusyAction('finish');
    setFeedback(null);
    try {
      if (isOnlineTournamentMode) {
        const onlineTdTok = getStoredTdToken(trimmedTournamentId) || tdToken;
        if (onlineTdTok) {
          try {
            const updated = await updateOnlineTournament(
              trimmedTournamentId,
              { status: 'FINISHED' },
              onlineTdTok,
              { workerUrl }
            );
            setLastResponse(updated);
            setConfirmingFinish(false);
            setStatusData((prev) => ({ ...(prev ?? {}), status: 'FINISHED', mode: 'online' }));
            setTournaments((prev) =>
              prev.map((item) =>
                item.tournamentId === trimmedTournamentId
                  ? { ...item, status: 'FINISHED' }
                  : item
              )
            );
            setOnlinePanelRefreshKey((k) => k + 1);
            onOnlineTournamentStatusChanged?.();
            setFeedback({ type: 'ok', text: t('tdDashboard.toernooiAfgerond') });
            return;
          } catch (err) {
            const message = err instanceof Error ? err.message : t('onlineTournaments.errorGeneric');
            setFeedback({ type: 'error', text: message });
            return;
          }
        }
      }

      const finishRes = await tdAdminRequest({
        workerUrl,
        path: `/tournaments/${encodedTournamentId}/finish`,
        method: 'POST',
        tdToken,
        body: {},
      });
      setLastResponse(finishRes.data ?? { status: finishRes.status, errorCode: finishRes.errorCode });
      if (!finishRes.ok) {
        if (finishRes.status === 401) {
          handleAutoLogout401();
          return;
        }
        setFeedback({ type: 'error', text: formatErrorText(finishRes) });
        return;
      }
      setConfirmingFinish(false);
      setStatusData((prev) => ({ ...(prev ?? {}), status: 'finished' }));
      setTournaments((prev) => applyFinishedTournamentStatus(prev, trimmedTournamentId));
      onOnlineTournamentStatusChanged?.();

      // Ververs zowel de registry-lijst als de actuele toernooistatus
      const [listRes, statusRes] = await Promise.all([
        tdAdminRequest({
          workerUrl,
          path: buildTournamentsListPath(includeFinished),
          method: 'GET',
          tdToken,
        }),
        tdAdminRequest({
          workerUrl,
          path: `/tournaments/${encodedTournamentId}/status`,
          method: 'GET',
          tdToken,
        }),
      ]);
      if (listRes.ok) {
        setTournaments(parseTournamentsListResponse(listRes.data));
      }
      if (statusRes.ok) {
        const nextStatus = parseTournamentStatus(statusRes.data);
        setStatusData({ ...(nextStatus ?? {}), status: nextStatus?.status ?? 'finished' });
        if (
          statusRes.data &&
          typeof statusRes.data === 'object' &&
          Array.isArray((statusRes.data as { tables?: unknown }).tables)
        ) {
          setAssignments(parseTournamentTablesFromStatus(statusRes.data));
        }
        if (
          statusRes.data &&
          typeof statusRes.data === 'object' &&
          Array.isArray((statusRes.data as { flags?: unknown }).flags)
        ) {
          setFlags(parseTournamentFlagsFromStatus(statusRes.data));
        }
      }
      setFeedback({ type: 'ok', text: t('tdDashboard.toernooiAfgerond') });
    } finally {
      setBusyAction(null);
    }
  };

  const handlePauseAll = () => {
    if (!trimmedTournamentId) {
      setFeedback({ type: 'error', text: t('tdDashboard.foutToernooiOntbreekt') });
      return;
    }
    void runAction(
      'pause-all',
      `/tournaments/${encodedTournamentId}/pause-all`,
      'POST',
      pauseReason.trim() ? { reason: pauseReason.trim() } : {},
      (data) => {
        const next = applyHallStatusAfterAction({
          prevStatus: statusData,
          prevAssignments: assignments,
          responseData: data,
          fallbackTournamentStatus: 'paused',
          fallbackTableStatus: 'paused',
        });
        setStatusData(next.status);
        setAssignments(next.assignments);
        return t('tdDashboard.zaalGepauzeerd');
      }
    );
  };

  const handleResumeAll = () => {
    if (!trimmedTournamentId) {
      setFeedback({ type: 'error', text: t('tdDashboard.foutToernooiOntbreekt') });
      return;
    }
    void runAction(
      'resume-all',
      `/tournaments/${encodedTournamentId}/resume-all`,
      'POST',
      {},
      (data) => {
        const next = applyHallStatusAfterAction({
          prevStatus: statusData,
          prevAssignments: assignments,
          responseData: data,
          fallbackTournamentStatus: 'active',
          fallbackTableStatus: 'assigned',
        });
        setStatusData(next.status);
        setAssignments(next.assignments);
        return t('tdDashboard.zaalHervat');
      }
    );
  };

  const handleMovementChange = (nextSchema: LoopschemaData) => {
    setMovementData(nextSchema);
    setPairsDraft(genereerStandaardParenLijst(nextSchema.type, nextSchema.aantalTafels, taal));
    const expectedBoards = berekenAantalSpellenVoorLoopschema(nextSchema);
    if (expectedBoards !== null) {
      setBoardsGenerateCount(String(expectedBoards));
    }
  };

  const handleSaveMovement = async () => {
    if (!trimmedTournamentId) {
      setFeedback({ type: 'error', text: t('tdDashboard.foutToernooiOntbreekt') });
      return;
    }

    setBusyAction('save-movement');
    setFeedback(null);
    try {
      const result = await saveMovementAndRefresh({
        workerUrl,
        tdToken,
        tournamentId: trimmedTournamentId,
        movement: movementData,
        mode: isOnlineTournamentMode ? 'online' : 'physical',
      });
      if (result.saveRes) {
        setLastResponse(
          result.saveRes.data ?? {
            status: result.saveRes.status,
            errorCode: result.saveRes.errorCode,
          }
        );
      }
      if (!result.ok) {
        if (result.saveRes?.status === 401) {
          handleAutoLogout401();
          return;
        }
        setFeedback({
          type: 'error',
          text: result.saveRes
            ? formatErrorText(result.saveRes)
            : result.validationError || t('tdDashboard.foutSchemaImport'),
        });
        return;
      }

      if (result.status) {
        setStatusData({
          ...result.status,
          hasMovement: true,
          movementName: result.status.movementName ?? movementData.naam,
          movementRoundCount: result.status.movementRoundCount ?? movementData.ronden.length,
        });
      } else {
        setStatusData((prev) => ({
          ...(prev ?? {}),
          hasMovement: true,
          movementName: movementData.naam,
          movementRoundCount: movementData.ronden.length,
        }));
      }
      if (result.tables) {
        setAssignments(result.tables);
      }
      setFeedback({
        type: 'ok',
        text: `${t('tdDashboard.schemaOpgeslagen')} ${movementData.naam}`,
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handlePopulateDefaultPairs = () => {
    try {
      setPairsDraft(
        genereerStandaardParenLijst(movementData.type, movementData.aantalTafels, taal)
      );
      setFeedback(null);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : t('tdDashboard.foutPresetOngeldig'),
      });
    }
  };

  const handleAddPairRow = () => {
    const nextIdx = pairsDraft.length + 1;
    setPairsDraft((prev) => [...prev, { pairKey: `P-${nextIdx}`, label: `Paar ${nextIdx}` }]);
  };

  const handleUpdatePairField = (
    index: number,
    field: 'pairKey' | 'label' | 'northName' | 'southName' | 'player1' | 'player2',
    value: string
  ) => {
    setPairsDraft((prev) =>
      prev.map((row, i) => {
        if (i !== index) return row;
        if (field === 'northName' || field === 'player1') {
          return { ...row, player1: value, northName: value };
        }
        if (field === 'southName' || field === 'player2') {
          return { ...row, player2: value, southName: value };
        }
        return { ...row, [field]: value };
      })
    );
  };

  const handleRemovePairRow = (index: number) => {
    setPairsDraft((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSavePairs = () => {
    if (!trimmedTournamentId) {
      setFeedback({ type: 'error', text: t('tdDashboard.foutToernooiOntbreekt') });
      return;
    }
    let payload: { pairs: TdRegisteredPair[] };
    try {
      payload = buildPairsPayload(pairsDraft);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : t('tdDashboard.foutParenOngeldig'),
      });
      return;
    }
    void runAction(
      'save-pairs',
      `/tournaments/${encodedTournamentId}/pairs`,
      'POST',
      payload,
      (data) => {
        const count = parsePairsSaveFeedback(data) ?? payload.pairs.length;
        setStatusData((prev) => ({ ...(prev ?? {}), pairCount: count }));
        const savedPairs = parsePairsFromStatus(data);
        if (savedPairs.length > 0) {
          const savedByKey = new Map(
            savedPairs.map((p) => [p.pairKey.trim().toUpperCase(), p])
          );
          setPairsDraft((prev) =>
            prev.map((row) => {
              const matched = savedByKey.get(row.pairKey.trim().toUpperCase());
              if (!matched) return row;
              return {
                ...row,
                ...(matched.player1Token ? { player1Token: matched.player1Token } : {}),
                ...(matched.player2Token ? { player2Token: matched.player2Token } : {}),
              };
            })
          );
        }
        return `${t('tdDashboard.parenOpgeslagen')} (${count})`;
      }
    );
  };

  const executeGenerateRound = async (
    roundNum: number,
    options?: { prefix?: string; init?: boolean }
  ) => {
    if (!trimmedTournamentId) {
      setFeedback({ type: 'error', text: t('tdDashboard.foutToernooiOntbreekt') });
      return;
    }
    try {
      buildGenerateRoundPath(trimmedTournamentId, roundNum);
    } catch {
      setFeedback({ type: 'error', text: t('tdDashboard.foutRondeNummerOngeldig') });
      return;
    }

    setBusyAction('generate-round');
    setFeedback(null);
    setGenerateWarnings([]);
    setGenerateMissingPairKeys([]);
    try {
      const result = await generateRoundAndRefresh({
        workerUrl,
        tdToken,
        tournamentId: trimmedTournamentId,
        round: roundNum,
        tablePrefix: options?.prefix ?? tablePrefix,
        initTables: options?.init ?? initTables,
        movement: movementData,
        localPairs: pairsDraft,
        taal,
        autoGenerateBoardsIfEmpty: true,
      });
      setLastResponse(
        result.genRes.data ?? {
          status: result.genRes.status,
          errorCode: result.genRes.errorCode,
        }
      );
      setConfirmingNextRound(false);
      if (!result.ok) {
        if (result.genRes.status === 401) {
          handleAutoLogout401();
          return;
        }
        if (result.mismatchError) {
          setFeedback({
            type: 'error',
            text: t('tdDashboard.waarschuwingParenMismatch', {
              keys: (result.mismatchedKeys ?? []).join(', '),
            }),
          });
          return;
        }
        setFeedback({ type: 'error', text: formatErrorText(result.genRes) });
        return;
      }

      setGenerateWarnings(result.warnings);
      setGenerateMissingPairKeys(result.missingPairKeys);

      if (result.statusRes?.ok) {
        setStatusData(result.status ?? null);
        setAssignments(result.tables);
        if (result.flags !== undefined) {
          setFlags(result.flags);
        }
        if (result.pairs && result.pairs.length > 0) {
          setPairsDraft(result.pairs);
        }
      }
      setGenerateRound(String(roundNum));
      if (result.tableInvites.length > 0) {
        const activePairs =
          result.pairs && result.pairs.length > 0 ? result.pairs : pairsDraft;
        setTableInvites(
          extractTokensByTable(result.genRes.data, result.tables, activePairs)
        );
        setCopiedInviteKey(null);
      }

      if (result.statusRes?.ok && result.tablesEmpty) {
        setFeedback({
          type: 'error',
          text: t('tdDashboard.waarschuwingGeenTafelsGegenereerd'),
        });
        return;
      }

      if (result.boardsRes?.status === 401) {
        handleAutoLogout401();
        return;
      }
      if (result.boards !== undefined) {
        setBoards(result.boards);
      }
      if (result.boardCount !== undefined) {
        setBoardCount(result.boardCount);
      }

      const syncSuffix = result.pairsSynced
        ? ` · ${t('tdDashboard.parenAutoGesynctMelding')} ${result.syncedPairCount ?? 0}`
        : '';
      const autoBoardsSuffix = result.boardsAutoGenerated
        ? ` · ${t('tdDashboard.spellenAutoGegenereerdMelding')} ${result.boardCount ?? 0}`
        : '';
      setFeedback({
        type: 'ok',
        text: `${t('tdDashboard.rondeGegenereerd')} ${roundNum} (${result.tables.length})${syncSuffix}${autoBoardsSuffix}`,
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleGenerateRound = () => executeGenerateRound(Number(generateRound));

  const handleConfirmNextRound = () => {
    const state = bepaalVolgendeRondeActieStatus(statusData);
    if (!state.canGenerateNext) {
      setConfirmingNextRound(false);
      return;
    }
    void executeGenerateRound(state.nextRound, {
      prefix: tablePrefix.trim() || 'T',
      init: true,
    });
  };

  const handleAssignTable = () => {
    const tId = assignTableId.trim();
    const roundNum = Number(assignRound);
    if (!trimmedTournamentId || !tId || !Number.isFinite(roundNum) || roundNum < 1) {
      setFeedback({ type: 'error', text: t('tdDashboard.foutToewijzingOngeldig') });
      return;
    }
    const payload = buildAssignPayload(tId, roundNum, assignSeatNames);
    void runAction(
      'assign',
      `/tournaments/${encodedTournamentId}/tables/assign`,
      'POST',
      payload,
      (data) => {
        const assignment = parseTableAssignmentResponse(data, payload);
        setAssignments((prev) => upsertTableAssignment(prev, assignment));
        const extracted = extractAssignTokens(data, assignment.tableId, assignment.seats);
        if (extracted) {
          setActiveInvites(extracted);
          setCopiedInviteKey(null);
        }
        setAssignTableId('');
        setAssignSeatNames({ N: '', O: '', Z: '', W: '' });
        return t('tdDashboard.tafelToegewezen');
      }
    );
  };

  const handleSelectAssignment = (assignment: TdTableAssignment) => {
    setTargetTableId(assignment.tableId);
    setFlagTableId(assignment.tableId);
    setFlagRound(String(assignment.round));
  };

  const handleTableAction = (action: 'pause' | 'resume' | 'reset') => {
    if (!trimmedTableId) {
      setFeedback({ type: 'error', text: t('tdDashboard.foutTafelOntbreekt') });
      return;
    }
    const body =
      action === 'pause' && pauseReason.trim() ? { reason: pauseReason.trim() } : {};
    const successText =
      action === 'pause'
        ? t('tdDashboard.tafelGepauzeerd')
        : action === 'resume'
          ? t('tdDashboard.tafelHervat')
          : t('tdDashboard.tafelGereset');
    void runAction(`table-${action}`, `/tables/${encodedTableId}/${action}`, 'POST', body, () => {
      if (action === 'pause') {
        setAssignments((prev) => updateAssignmentStatus(prev, trimmedTableId, 'paused'));
      } else if (action === 'resume') {
        setAssignments((prev) => updateAssignmentStatus(prev, trimmedTableId, 'assigned'));
      }
      return successText;
    });
  };

  const handleReplaceSeat = () => {
    if (!trimmedTableId) {
      setFeedback({ type: 'error', text: t('tdDashboard.foutTafelOntbreekt') });
      return;
    }
    setReplacedToken(null);
    setTokenCopied(false);
    setCopiedInviteKey(null);
    void runAction(
      'replace-seat',
      `/tables/${encodedTableId}/replace-seat`,
      'POST',
      {
        seat: replaceSeat,
        ...(replaceName.trim() ? { name: replaceName.trim() } : {}),
      },
      (data) => {
        const fresh = extractReplacedToken(data);
        if (fresh) {
          setReplacedToken(fresh);
        }
        const replacedInvite = extractReplacedSeatInvite(
          data,
          trimmedTableId,
          replaceSeat,
          replaceName
        );
        if (replacedInvite) {
          setActiveInvites((prev) => applyReplacedSeatInvite(prev, replacedInvite));
        }
        return t('tdDashboard.stoelVervangen');
      }
    );
  };

  const handleAddFlag = () => {
    const tId = flagTableId.trim() || trimmedTableId;
    const roundNum = Number(flagRound);
    const reason = flagReason.trim();
    if (!trimmedTournamentId || !tId || !reason || !Number.isFinite(roundNum) || roundNum < 1) {
      setFeedback({ type: 'error', text: t('tdDashboard.foutVlagOngeldig') });
      return;
    }
    void runAction(
      'add-flag',
      `/tournaments/${encodedTournamentId}/flags`,
      'POST',
      { tableId: tId, round: Math.floor(roundNum), reason },
      () => {
        setFlags((prev) => [
          ...prev,
          { tableId: tId, round: Math.floor(roundNum), reason },
        ]);
        setStatusData((prev) => ({
          ...(prev ?? {}),
          flagCount: (prev?.flagCount ?? flags.length) + 1,
        }));
        setFlagReason('');
        return t('tdDashboard.vlagToegevoegd');
      }
    );
  };

  const handleCopyToken = async () => {
    if (!replacedToken || typeof navigator === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(replacedToken);
      setTokenCopied(true);
    } catch {
      setTokenCopied(false);
    }
  };

  const handleCopyInviteLink = async (invite: TdSeatInvite, link: string) => {
    if (typeof navigator === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(link);
      setCopiedInviteKey(`${invite.tableId}:${invite.role}`);
    } catch {
      setCopiedInviteKey(null);
    }
  };

  const handleCopyPersonalLink = async (key: string, link: string) => {
    if (typeof navigator === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(link);
      setCopiedPersonalLinkKey(key);
    } catch {
      setCopiedPersonalLinkKey(null);
    }
  };

  const handleClearToken = () => {
    setReplacedToken(null);
    setTokenCopied(false);
    setLastResponse(null);
  };

  const handleClearInvites = () => {
    setActiveInvites(null);
    setTableInvites([]);
    setCopiedInviteKey(null);
    setReplacedToken(null);
    setTokenCopied(false);
    setLastResponse(null);
  };

  const handleTournamentIdChange = (nextValue: string) => {
    setTournamentId(nextValue);
    // Wis tijdelijke uitnodigingslinks en bevestigingsstatus bij wisselen van toernooi/sessie
    setConfirmingFinish(false);
    setConfirmingNextRound(false);
    setGenerateWarnings([]);
    setGenerateMissingPairKeys([]);
    setActiveInvites(null);
    setTableInvites([]);
    setCopiedInviteKey(null);
    setCopiedPersonalLinkKey(null);
    setReplacedToken(null);
    setTokenCopied(false);
  };

  const isBusy = busyAction !== null;
  const nextRoundState = bepaalVolgendeRondeActieStatus(statusData);
  const isTournamentFinished = statusData?.status === 'finished';
  const parsedGenerateRoundNum = Number(generateRound);
  const localRoundHasPairKeys = movementHeeftRondePaarKoppelingen(
    movementData,
    Number.isInteger(parsedGenerateRoundNum) && parsedGenerateRoundNum >= 1
      ? parsedGenerateRoundNum
      : 1
  );
  const effectiveRoundForCheck =
    Number.isInteger(parsedGenerateRoundNum) && parsedGenerateRoundNum >= 1
      ? parsedGenerateRoundNum
      : 1;
  const pairsPreflight = planParenSyncVoorRonde({
    movement: movementData,
    roundNumber: effectiveRoundForCheck,
    serverPairs: [],
    serverPairCount: statusData?.pairCount ?? 0,
    localPairs: pairsDraft,
    taal,
  });
  const serverMovementMissingPairKeys =
    statusData?.hasMovement === true && statusData?.movementRound1HasPairKeys === false;
  const isGenerateBlockedByMissingPairKeys =
    serverMovementMissingPairKeys || !localRoundHasPairKeys;

  if (!tdToken) {
    return (
      <div
        data-testid="td-dashboard"
        className="min-h-screen bg-[#F9F7F2] dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col"
      >
        <header className="px-4 sm:px-6 py-3 bg-[#163E23] text-white border-b border-emerald-950 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            {onExit && (
              <button
                type="button"
                onClick={onExit}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t('tdDashboard.terugKnop')}</span>
              </button>
            )}
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-bold flex items-center gap-2 truncate">
                <Shield className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
                <span>{t('tdDashboard.titel')}</span>
              </h1>
              <p className="text-[11px] text-emerald-100/80 truncate">
                {formatLocalizedCardLegend(taal)}
              </p>
            </div>
          </div>
        </header>

        <main className="flex-1 w-full max-w-md mx-auto p-4 sm:p-6 flex flex-col justify-center gap-4">
          <section
            data-testid="td-login-screen"
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm space-y-4"
          >
            <div className="space-y-1">
              <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                <span>{t('tdDashboard.loginTitel')}</span>
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {t('tdDashboard.loginUitleg')}
              </p>
            </div>

            <form
              data-testid="td-login-form"
              onSubmit={(e) => {
                e.preventDefault();
                void handleLogin();
              }}
              className="space-y-3"
            >
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {t('tdDashboard.workerUrlLabel')}
                </span>
                <input
                  type="url"
                  data-testid="td-worker-url-input"
                  value={workerUrl}
                  onChange={(e) => setWorkerUrl(e.target.value)}
                  placeholder="https://mybridge-tables.example.workers.dev"
                  required
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {t('tdDashboard.emailLabel')}
                </span>
                <input
                  type="email"
                  data-testid="td-login-email-input"
                  value={loginEmail}
                  autoComplete="username"
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="td@club.nl"
                  required
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {t('tdDashboard.wachtwoordLabel')}
                </span>
                <div className="flex items-center gap-1.5">
                  <input
                    type={loginPasswordVisible ? 'text' : 'password'}
                    data-testid="td-login-password-input"
                    value={loginPassword}
                    autoComplete="current-password"
                    onChange={(e) => setLoginPassword(e.target.value)}
                    required
                    className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                  <button
                    type="button"
                    data-testid="td-toggle-password-btn"
                    onClick={() => setLoginPasswordVisible((prev) => !prev)}
                    aria-label={
                      loginPasswordVisible
                        ? t('tdDashboard.wachtwoordVerbergenAria')
                        : t('tdDashboard.wachtwoordTonenAria')
                    }
                    className="p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    {loginPasswordVisible ? (
                      <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </label>

              <button
                type="submit"
                data-testid="td-login-submit-btn"
                disabled={isBusy}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white disabled:opacity-50 cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t('tdDashboard.inloggenKnop')}</span>
              </button>
            </form>

            <div className="min-h-[40px]">
              {feedback && (
                <div
                  data-testid="td-feedback-banner"
                  role={feedback.type === 'error' ? 'alert' : 'status'}
                  className={`px-3 py-2 rounded-lg border text-xs font-medium flex items-center gap-2 ${
                    feedback.type === 'error'
                      ? 'border-red-300 bg-red-50 text-red-900 dark:border-red-800 dark:bg-red-950/60 dark:text-red-200'
                      : 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200'
                  }`}
                >
                  {feedback.type === 'error' ? (
                    <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>{feedback.text}</span>
                </div>
              )}
            </div>
          </section>
        </main>
      </div>
    );
  }

  return (
    <div
      data-testid="td-dashboard"
      className="min-h-screen bg-[#F9F7F2] dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col"
    >
      <header className="px-4 sm:px-6 py-2.5 bg-[#163E23] text-white border-b border-emerald-950 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          {onExit && (
            <button
              type="button"
              data-testid="td-back-to-overview-btn"
              onClick={onExit}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {isOnlineTournamentMode
                  ? t('onlineTournaments.terugNaarOverzichtKnop')
                  : t('tdDashboard.terugKnop')}
              </span>
            </button>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <Shield className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
              <h1 className="text-sm sm:text-base font-bold truncate">
                {statusData?.title || trimmedTournamentId || t('tdDashboard.titel')}
              </h1>
              <span
                data-testid="td-header-mode-badge"
                className="px-2 py-0.5 rounded bg-white/15 text-[11px] font-bold uppercase tracking-wide shrink-0"
              >
                {isOnlineTournamentMode
                  ? t('onlineTournaments.modusOnlineBadge')
                  : t('onlineTournaments.modusFysiekBadge')}
              </span>
              {statusData?.status && (
                <span
                  data-testid="td-header-status-badge"
                  className="px-2 py-0.5 rounded bg-emerald-950/60 border border-white/20 text-[11px] font-mono font-bold uppercase shrink-0"
                >
                  {statusData.status}
                </span>
              )}
            </div>
            <p className="text-[11px] text-emerald-100/80 truncate">
              {formatLocalizedCardLegend(taal)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] text-emerald-100/90 font-mono truncate max-w-[200px]">
            {tdSession?.displayName || tdSession?.email || tdSession?.tdId || 'TD'}
          </span>
          <button
            type="button"
            data-testid="td-logout-btn"
            disabled={isBusy}
            onClick={() => void handleLogout()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold disabled:opacity-50 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t('tdDashboard.uitloggenKnop')}</span>
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto p-3 sm:p-5 space-y-4">
        {/* Zachte, niet-blokkerende back-upwaarschuwing (Sessie 457) */}
        {backupStats.shouldWarn && (
          <div
            data-testid="td-backup-warning-banner"
            role="status"
            className="rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950 dark:text-amber-100"
          >
            <div className="flex items-center gap-2 min-w-0 tabular-nums">
              <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" aria-hidden="true" />
              <span>
                {t('onlineTournaments.backupBannerTekst')
                  .replace('{kb}', String(backupStats.sizeKb))
                  .replace('{pairs}', String(backupStats.pairCount))
                  .replace(
                    '{age}',
                    backupStats.lastBackupAt
                      ? t('onlineTournaments.backupLeeftijdOud')
                      : t('onlineTournaments.backupLeeftijdNooit')
                  )}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                data-testid="td-backup-export-btn"
                onClick={handleExportCentralBackup}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-700 hover:bg-amber-800 text-white font-semibold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t('onlineTournaments.backupMaakKnop')}</span>
              </button>
              <button
                type="button"
                data-testid="td-backup-snooze-btn"
                onClick={handleSnoozeBackup}
                className="px-2.5 py-1 rounded-lg border border-amber-400 dark:border-amber-600 bg-white/80 dark:bg-slate-900 hover:bg-amber-100 dark:hover:bg-amber-900/50 font-semibold cursor-pointer"
              >
                {t('onlineTournaments.backupLaterKnop')}
              </button>
            </div>
          </div>
        )}

        {/* Optioneel automatisch back-upvenster: alleen bij > 250 KB of > 25 paren zonder ooit gemaakte back-up */}
        {backupModalOpen && backupStats.shouldAutoOpenModal && (
          <div
            data-testid="td-backup-modal"
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          >
            <div className="w-full max-w-md rounded-xl border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 p-5 shadow-xl space-y-3 text-xs">
              <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300 font-bold text-sm">
                <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t('onlineTournaments.backupModalTitel')}</span>
              </div>
              <p className="text-slate-700 dark:text-slate-200 tabular-nums">
                {t('onlineTournaments.backupBannerTekst')
                  .replace('{kb}', String(backupStats.sizeKb))
                  .replace('{pairs}', String(backupStats.pairCount))
                  .replace('{age}', t('onlineTournaments.backupLeeftijdNooit'))}
              </p>
              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleSnoozeBackup}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 font-semibold cursor-pointer"
                >
                  {t('onlineTournaments.backupLaterKnop')}
                </button>
                <button
                  type="button"
                  onClick={handleExportCentralBackup}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-700 hover:bg-amber-800 text-white font-bold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t('onlineTournaments.backupMaakKnop')}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {trimmedTournamentId && tdToken && isOnlineTournamentMode ? (
          <TdOnlineTournamentPanel
            workerUrl={workerUrl}
            tournamentId={trimmedTournamentId}
            tdToken={getStoredTdToken(trimmedTournamentId) || tdToken}
            createdRecoveryCode={createdTdRecoveryCode}
            playerBaseUrl={playerBaseUrl}
            refreshKey={onlinePanelRefreshKey}
            testFillRequestKey={testFillRequestKey}
            onLastResponse={handleOnlineResponseLog}
            onStatusChange={(nextStatus, updated) => {
              setStatusData((prev) => ({
                ...(prev ?? {}),
                status: nextStatus,
                mode: 'online',
                ...(updated.title ? { title: updated.title } : {}),
              }));
              setTournaments((prev) =>
                prev.map((item) =>
                  item.tournamentId === trimmedTournamentId
                    ? { ...item, status: nextStatus }
                    : item
                )
              );
              onOnlineTournamentStatusChanged?.();
            }}
          />
        ) : (
          !DEPRECATED_PHYSICAL_FLOW_ENABLED && (
            <section
              data-testid="td-online-empty-selection"
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-xs text-slate-600 dark:text-slate-300"
            >
              {t('onlineTournaments.geenOnlineToernooiGeselecteerd')}
            </section>
          )
        )}

        {/* Oude fysieke zaal-secties (Sessie 465: verborgen/deprecated, code behouden tot opschoning) */}
        {DEPRECATED_PHYSICAL_FLOW_ENABLED && !isOnlineFlowchartActive && (
        <div className="space-y-4">
        {/* 1. Verbindings- & toernooibalk (fysieke modus en algemeen beheer) */}
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-3 items-end">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t('tdDashboard.toernooiIdLabel')}
              </span>
              <input
                type="text"
                data-testid="td-tournament-id-input"
                value={tournamentId}
                onChange={(e) => handleTournamentIdChange(e.target.value)}
                placeholder="club-2026"
                className="w-full px-3 py-1.5 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </label>

            <button
              type="button"
              data-testid="td-refresh-status-btn"
              disabled={isBusy}
              onClick={handleRefreshStatus}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${busyAction === 'status' ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{t('tdDashboard.verversStatusKnop')}</span>
            </button>
          </div>

          {/* Toernooien ophalen & selecteren (Sessie 424) */}
          <div className="border-t border-slate-200 dark:border-slate-800 pt-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  data-testid="td-load-tournaments-btn"
                  disabled={isBusy}
                  onClick={() => void handleLoadTournaments()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-50 cursor-pointer"
                >
                  <List
                    className={`w-3.5 h-3.5 ${busyAction === 'tournaments' ? 'animate-pulse' : ''}`}
                    aria-hidden="true"
                  />
                  <span>{t('tdDashboard.laadToernooienKnop')}</span>
                </button>

                <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    data-testid="td-include-finished-checkbox"
                    checked={includeFinished}
                    onChange={(e) => setIncludeFinished(e.target.checked)}
                    className="rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
                  />
                  <span>{t('tdDashboard.toonAfgerondeLabel')}</span>
                </label>
              </div>

              {/* Toernooi afronden (inline bevestiging zonder window.confirm) */}
              {trimmedTournamentId && (
                <div className="flex flex-wrap items-center gap-2">
                  {confirmingFinish ? (
                    <>
                      <span className="text-[11px] font-medium text-amber-900 dark:text-amber-200">
                        {t('tdDashboard.afrondenBevestigTekst')}
                      </span>
                      <button
                        type="button"
                        data-testid="td-confirm-finish-btn"
                        disabled={isBusy}
                        onClick={() => void handleFinishTournament()}
                        className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-red-700 hover:bg-red-800 text-white disabled:opacity-50 cursor-pointer"
                      >
                        {t('tdDashboard.bevestigAfrondenKnop')}
                      </button>
                      <button
                        type="button"
                        data-testid="td-cancel-finish-btn"
                        disabled={isBusy}
                        onClick={() => setConfirmingFinish(false)}
                        className="px-2.5 py-1 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                      >
                        {t('tdDashboard.annuleerKnop')}
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      data-testid="td-finish-tournament-btn"
                      disabled={isBusy || statusData?.status?.toLowerCase() === 'finished'}
                      onClick={() => setConfirmingFinish(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 text-red-900 dark:text-red-200 hover:bg-red-100 dark:hover:bg-red-950/70 disabled:opacity-50 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t('tdDashboard.toernooiAfrondenKnop')}</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {tournaments.length > 0 && (
              <div
                data-testid="td-tournaments-list"
                className="flex flex-wrap gap-2"
              >
                {tournaments.map((item) => {
                  const isActive = trimmedTournamentId === item.tournamentId;
                  const isFinished = item.status === 'finished';
                  return (
                    <button
                      key={item.tournamentId}
                      type="button"
                      data-testid={`td-tournament-item-${item.tournamentId}`}
                      onClick={() => handleSelectTournament(item)}
                      className={`px-3 py-1.5 rounded-lg border text-left text-xs transition-colors cursor-pointer tabular-nums flex flex-wrap items-center gap-2 ${
                        isActive
                          ? 'border-emerald-600 ring-2 ring-emerald-500/25 bg-emerald-50 dark:bg-emerald-950/40'
                          : 'border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/50 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {item.title || item.tournamentId}
                      </span>
                      <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        {item.tournamentId}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded border text-[10px] font-mono font-semibold ${
                          isFinished
                            ? 'bg-slate-200 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
                            : 'bg-emerald-100 text-emerald-900 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-700'
                        }`}
                      >
                        {item.status || '—'}
                      </span>
                      {item.mode && (
                        <span className="px-1.5 py-0.5 rounded border border-slate-300 dark:border-slate-600 text-[10px] font-mono text-slate-700 dark:text-slate-200">
                          {item.mode}
                        </span>
                      )}
                      {item.ownerTdId && (
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-mono text-slate-600 dark:text-slate-300">
                          {item.ownerTdId}
                        </span>
                      )}
                      <span className="font-mono text-[11px] text-slate-600 dark:text-slate-300">
                        {item.currentRound ?? '—'} / {item.totalRounds ?? '—'}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Nieuw toernooi aanmaken via POST /tournaments */}
            <div className="border-t border-slate-200 dark:border-slate-800 pt-2.5 space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                <PlusCircle className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                <span>{t('tdDashboard.nieuwToernooiTitel')}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_1.3fr_90px_145px_auto] gap-2 items-end">
                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    {t('tdDashboard.toernooiIdLabel')}
                  </span>
                  <input
                    type="text"
                    data-testid="td-create-tournament-id-input"
                    value={createTournamentId}
                    onChange={(e) => setCreateTournamentId(e.target.value)}
                    placeholder="club-2026"
                    className="w-full px-2.5 py-1.5 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    {t('tdDashboard.statusTitelLabel')}
                  </span>
                  <input
                    type="text"
                    data-testid="td-create-tournament-title-input"
                    value={createTournamentTitle}
                    onChange={(e) => setCreateTournamentTitle(e.target.value)}
                    placeholder={t('tdDashboard.nieuwToernooiTitelPlaceholder')}
                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    {t('tdDashboard.totaalRondesLabel')}
                  </span>
                  <input
                    type="number"
                    min={1}
                    data-testid="td-create-tournament-rounds-input"
                    value={createTournamentRounds}
                    onChange={(e) => setCreateTournamentRounds(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    {t('tdDashboard.modusLabel')}
                  </span>
                  <select
                    data-testid="td-create-tournament-mode-select"
                    value={createTournamentMode}
                    onChange={(e) =>
                      setCreateTournamentMode(
                        e.target.value === 'physical' ? 'physical' : 'online'
                      )
                    }
                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  >
                    <option value="online">{t('tdDashboard.modusOnlineLabel')}</option>
                    <option value="physical">{t('tdDashboard.modusPhysicalLabel')}</option>
                  </select>
                </label>
                <button
                  type="button"
                  data-testid="td-create-tournament-btn"
                  disabled={isBusy}
                  onClick={() => void handleCreateTournament()}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  <PlusCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t('tdDashboard.nieuwToernooiKnop')}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Statussamenvatting */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2 pt-1 tabular-nums">
            <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 col-span-2 sm:col-span-1 min-w-0">
              <div className="text-[10px] text-slate-500 dark:text-slate-400">
                {t('tdDashboard.statusTitelLabel')}
              </div>
              <div className="text-xs font-semibold truncate">{statusData?.title || '—'}</div>
            </div>
            <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70">
              <div className="text-[10px] text-slate-500 dark:text-slate-400">
                {t('tdDashboard.statusLabel')}
              </div>
              <div className="text-xs font-mono font-bold">{statusData?.status || '—'}</div>
            </div>
            <div
              data-testid="td-status-mode"
              className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70"
            >
              <div className="text-[10px] text-slate-500 dark:text-slate-400">
                {t('tdDashboard.modusLabel')}
              </div>
              <div className="text-xs font-mono font-bold">{statusData?.mode || '—'}</div>
            </div>
            <div
              data-testid="td-status-owner"
              className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 min-w-0"
            >
              <div className="text-[10px] text-slate-500 dark:text-slate-400">
                {t('tdDashboard.eigenaarLabel')}
              </div>
              <div className="text-xs font-mono font-bold truncate">
                {statusData?.ownerTdId || '—'}
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70">
              <div className="text-[10px] text-slate-500 dark:text-slate-400">
                {t('tdDashboard.rondeLabel')}
              </div>
              <div className="text-xs font-mono font-bold">
                {statusData?.currentRound ?? '—'} / {statusData?.totalRounds ?? '—'}
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70">
              <div className="text-[10px] text-slate-500 dark:text-slate-400">
                {t('tdDashboard.tafelsLabel')}
              </div>
              <div className="text-xs font-mono font-bold">{statusData?.tableCount ?? '—'}</div>
            </div>
            <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70">
              <div className="text-[10px] text-slate-500 dark:text-slate-400">
                {t('tdDashboard.vlaggenLabel')}
              </div>
              <div className="text-xs font-mono font-bold">{statusData?.flagCount ?? '—'}</div>
            </div>
            <div
              data-testid="td-status-pairs"
              className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70"
            >
              <div className="text-[10px] text-slate-500 dark:text-slate-400">
                {t('tdDashboard.parenStatusLabel')}
              </div>
              <div className="text-xs font-mono font-bold">{statusData?.pairCount ?? '—'}</div>
            </div>
            <div
              data-testid="td-status-movement"
              className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 col-span-2 sm:col-span-1 min-w-0"
            >
              <div className="text-[10px] text-slate-500 dark:text-slate-400">
                {t('tdDashboard.schemaStatusLabel')}
              </div>
              <div className="text-xs font-semibold truncate">
                {statusData?.hasMovement
                  ? statusData.movementName ||
                    `${t('tdDashboard.schemaAanwezigLabel')} (${statusData.movementRoundCount ?? '—'})`
                  : '—'}
              </div>
            </div>
          </div>

          {/* Spellen genereren, ophalen & audit-overzicht (Sessie 431) */}
          <div className="border-t border-slate-200 dark:border-slate-800 pt-2.5 space-y-2.5 tabular-nums">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {t('tdDashboard.spellenAantalLabel')}:
                </span>
                <span
                  data-testid="td-boards-count"
                  className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-xs font-bold min-w-[32px] text-center"
                >
                  {boardCount ?? '—'}
                </span>
                <input
                  type="number"
                  min={1}
                  max={64}
                  data-testid="td-boards-generate-count-input"
                  value={boardsGenerateCount}
                  onChange={(e) => setBoardsGenerateCount(e.target.value)}
                  aria-label={t('tdDashboard.spellenAantalLabel')}
                  className="w-16 px-2 py-1 text-xs font-mono tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="td-generate-boards-btn"
                  disabled={isBusy || !trimmedTournamentId}
                  onClick={() => void handleGenerateBoards()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t('tdDashboard.spellenGenererenKnop')}</span>
                </button>
                <button
                  type="button"
                  data-testid="td-load-boards-btn"
                  disabled={isBusy || !trimmedTournamentId}
                  onClick={() => void handleLoadBoards()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${busyAction === 'load-boards' ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>{t('tdDashboard.spellenVerversenKnop')}</span>
                </button>
              </div>
            </div>

            {boards.length > 0 && (
              <div
                data-testid="td-boards-list"
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/40 p-2.5 space-y-2"
              >
                <div className="text-[11px] font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                  {t('tdDashboard.spellenOverzichtTitel')}
                </div>
                <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                  {boards.map((board) => {
                    const hands = board.deal ? formatLocalizedDealHands(board.deal, taal) : [];
                    return (
                      <div
                        key={board.boardNo}
                        data-testid={`td-board-row-${board.boardNo}`}
                        className="rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2.5 py-2 text-[11px] space-y-1"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2 font-mono">
                            <span className="font-bold text-slate-900 dark:text-white">
                              {t('tdDashboard.bordKortLabel')} {board.boardNo}
                            </span>
                            {board.dealer && <span>{board.dealer}</span>}
                            {board.vulnerability && (
                              <span className="text-slate-500 dark:text-slate-400">
                                {board.vulnerability}
                              </span>
                            )}
                            {board.hasDd && (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200">
                                {t('tdDashboard.auditDdStatusLabel')}:{' '}
                                {board.parScoreNs ?? 'OK'}
                              </span>
                            )}
                          </div>
                          {board.verificationHash && (
                            <span
                              data-testid={`td-board-hash-${board.boardNo}`}
                              title={t('tdDashboard.verificatieHashLabel')}
                              className="font-mono text-[10px] text-slate-600 dark:text-slate-300 truncate max-w-[260px]"
                            >
                              {t('tdDashboard.verificatieHashLabel')}: {board.verificationHash}
                            </span>
                          )}
                        </div>

                        {(board.generatedBy || board.generatedAt || board.createdAt) && (
                          <div className="flex flex-wrap gap-3 text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                            {board.generatedBy && (
                              <span>
                                {t('tdDashboard.auditGegenereerdDoorLabel')}: {board.generatedBy}
                              </span>
                            )}
                            {(board.generatedAt || board.createdAt) && (
                              <span>
                                {t('tdDashboard.auditTijdstipLabel')}:{' '}
                                {board.generatedAt || board.createdAt}
                              </span>
                            )}
                          </div>
                        )}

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
          </div>
        </section>

        {/* Vaste hoogte feedbackbalk (Zero Layout Shift) */}
        <div className="min-h-[44px]">
          {feedback && (
            <div
              data-testid="td-feedback-banner"
              role={feedback.type === 'error' ? 'alert' : 'status'}
              className={`px-3 py-2 rounded-lg border text-xs font-medium flex items-center gap-2 ${
                feedback.type === 'error'
                  ? 'border-red-300 bg-red-50 text-red-900 dark:border-red-800 dark:bg-red-950/60 dark:text-red-200'
                  : 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200'
              }`}
            >
              {feedback.type === 'error' ? (
                <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}
        </div>

        {/* 1b. Paren, Loopschema & Ronde genereren (Sessie 426) */}
        <section
          data-testid="td-setup-section"
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-emerald-700" aria-hidden="true" />
              <span>{t('tdDashboard.setupSectieTitel')}</span>
            </h2>
            <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
              /pairs · /movement · /rounds/:n/generate
            </span>
          </div>

          {/* Volledig Loopschema-beheer, import, loopbriefje & voorbeeldweergave (verhuisd uit TournamentView) */}
          <div className="border-t border-slate-200 dark:border-slate-800 pt-3 space-y-2.5">
            {isOnlineTournamentMode && onlineMovementSort.toegepast && (
              <div
                data-testid="td-online-movement-sorted-notice"
                className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/40 px-3 py-2 text-xs text-emerald-900 dark:text-emerald-200"
              >
                {t('tdDashboard.onlineSchemaGesorteerdMelding')}
              </div>
            )}
            {isOnlineTournamentMode && !onlineMovementSort.toegepast && onlineMovementSort.conflictReason && (
              <div
                data-testid="td-online-movement-conflict-notice"
                className="rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50/80 dark:bg-amber-950/40 px-3 py-2 text-xs text-amber-950 dark:text-amber-100"
              >
                {t('tdDashboard.onlineSchemaConflictMelding')}
              </div>
            )}
            <TdLoopschemaPanel
              schema={onlineMovementSort.schema}
              tournamentId={trimmedTournamentId}
              pairs={pairsDraft}
              requireReady={true}
              onSchemaChange={handleMovementChange}
              headerAction={
                <button
                  type="button"
                  data-testid="td-save-movement-btn"
                  disabled={isBusy}
                  onClick={handleSaveMovement}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t('tdDashboard.schemaOpslaanKnop')}</span>
                </button>
              }
            />
          </div>

          {/* Paren opslaan (POST /tournaments/<id>/pairs) */}
          <div className="space-y-2.5 border-t border-slate-200 dark:border-slate-800 pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t('tdDashboard.parenTitel')}</span>
                <span className="font-mono tabular-nums text-[11px] text-slate-500">
                  ({pairsDraft.length})
                </span>
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="td-populate-pairs-btn"
                  disabled={isBusy}
                  onClick={handlePopulateDefaultPairs}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" aria-hidden="true" />
                  <span>{t('tdDashboard.vulStandaardParenKnop')}</span>
                </button>
                <button
                  type="button"
                  data-testid="td-add-pair-btn"
                  disabled={isBusy}
                  onClick={handleAddPairRow}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-50 cursor-pointer"
                >
                  <Plus className="w-3 h-3" aria-hidden="true" />
                  <span>{t('tdDashboard.voegPaarToeKnop')}</span>
                </button>
                <button
                  type="button"
                  data-testid="td-save-pairs-btn"
                  disabled={isBusy || pairsDraft.length === 0}
                  onClick={handleSavePairs}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white disabled:opacity-50 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t('tdDashboard.parenOpslaanKnop')}</span>
                </button>
              </div>
            </div>

            {pairsDraft.length > 0 && (
              <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
                {pairsDraft.map((pair, idx) => (
                  <div
                    key={`${pair.pairKey}-${idx}`}
                    className="grid grid-cols-[100px_1fr_1fr_auto] gap-1.5 items-center"
                  >
                    <input
                      type="text"
                      value={pair.pairKey}
                      onChange={(e) => handleUpdatePairField(idx, 'pairKey', e.target.value)}
                      placeholder="NZ-1"
                      className="px-2 py-1 text-xs font-mono rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                    <input
                      type="text"
                      value={pair.player1 ?? pair.northName ?? ''}
                      onChange={(e) => handleUpdatePairField(idx, 'player1', e.target.value)}
                      placeholder={t('tdDashboard.speler1Placeholder')}
                      className="px-2 py-1 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                    <input
                      type="text"
                      value={pair.player2 ?? pair.southName ?? ''}
                      onChange={(e) => handleUpdatePairField(idx, 'player2', e.target.value)}
                      placeholder={t('tdDashboard.speler2Placeholder')}
                      className="px-2 py-1 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemovePairRow(idx)}
                      aria-label={t('tdDashboard.verwijderPaarAria')}
                      className="p-1 rounded-md text-slate-500 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {trimmedTournamentId &&
              pairsDraft.some((p) => Boolean(p.player1Token || p.player2Token)) && (
                <div
                  data-testid="td-personal-links-section"
                  className="rounded-lg border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/50 dark:bg-emerald-950/25 p-3 space-y-2"
                >
                  <div className="space-y-0.5">
                    <h4 className="text-xs font-bold text-emerald-950 dark:text-emerald-100 flex items-center gap-1.5">
                      <Link2 className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                      <span>{t('tdDashboard.persoonlijkeLinksTitel')}</span>
                    </h4>
                    <p className="text-[11px] text-emerald-900/80 dark:text-emerald-200/80">
                      {t('tdDashboard.persoonlijkeLinksUitleg')}
                    </p>
                  </div>
                  <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
                    {pairsDraft
                      .filter((pair) => Boolean(pair.player1Token || pair.player2Token))
                      .map((pair) => {
                        const players: Array<{
                          slot: '1' | '2';
                          name: string;
                          token?: string;
                        }> = [
                          {
                            slot: '1',
                            name:
                              pair.player1?.trim() ||
                              pair.northName?.trim() ||
                              t('tdDashboard.speler1Placeholder'),
                            token: pair.player1Token,
                          },
                          {
                            slot: '2',
                            name:
                              pair.player2?.trim() ||
                              pair.southName?.trim() ||
                              t('tdDashboard.speler2Placeholder'),
                            token: pair.player2Token,
                          },
                        ];
                        return (
                          <div
                            key={`personal-${pair.pairKey}`}
                            className="rounded-md border border-emerald-200/80 dark:border-emerald-800/60 bg-white dark:bg-slate-950 p-2 space-y-1.5"
                          >
                            <div className="text-[11px] font-mono font-bold text-slate-800 dark:text-slate-100">
                              {pair.pairKey}
                              {pair.label ? ` · ${pair.label}` : ''}
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                              {players.map((player) => {
                                if (!player.token) return null;
                                const key = `${pair.pairKey}:${player.slot}`;
                                const isCopied = copiedPersonalLinkKey === key;
                                const link = buildPersonalPlayerUrl({
                                  baseUrl: playerBaseUrl,
                                  tournamentId: trimmedTournamentId,
                                  playerToken: player.token,
                                  serverUrl: workerUrl,
                                });
                                return (
                                  <div
                                    key={key}
                                    className="flex items-center gap-1.5 min-w-0 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-2 py-1"
                                  >
                                    <span className="text-[11px] font-semibold text-slate-800 dark:text-slate-200 shrink-0 max-w-[110px] truncate">
                                      {player.name}
                                    </span>
                                    <a
                                      href={link}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      data-testid={`td-personal-link-${pair.pairKey}-${player.slot}`}
                                      className="flex-1 min-w-0 truncate font-mono text-[10px] text-emerald-800 dark:text-emerald-300 hover:underline"
                                    >
                                      {link}
                                    </a>
                                    <button
                                      type="button"
                                      data-testid={`td-copy-personal-link-${pair.pairKey}-${player.slot}`}
                                      onClick={() => void handleCopyPersonalLink(key, link)}
                                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-emerald-700/40 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 text-[10px] font-semibold cursor-pointer shrink-0"
                                    >
                                      {isCopied ? (
                                        <Check className="w-3 h-3 text-emerald-700" aria-hidden="true" />
                                      ) : (
                                        <Copy className="w-3 h-3" aria-hidden="true" />
                                      )}
                                      <span>
                                        {isCopied
                                          ? t('tdDashboard.gekopieerdKnop')
                                          : t('tdDashboard.kopieerSpelerLinkKnop')}
                                      </span>
                                    </button>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </div>
              )}
          </div>

          {/* Ronde genereren (POST /tournaments/<id>/rounds/<n>/generate) */}
          <div className="space-y-2 border-t border-slate-200 dark:border-slate-800 pt-3">
            <div className="flex flex-wrap items-end gap-3">
              <label className="block space-y-1 w-24">
                <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  {t('tdDashboard.rondeLabel')}
                </span>
                <input
                  type="number"
                  min={1}
                  data-testid="td-generate-round-input"
                  value={generateRound}
                  onChange={(e) => setGenerateRound(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </label>

              <label className="block space-y-1 w-28">
                <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  {t('tdDashboard.tablePrefixLabel')}
                </span>
                <input
                  type="text"
                  data-testid="td-generate-prefix-input"
                  value={tablePrefix}
                  onChange={(e) => setTablePrefix(e.target.value)}
                  placeholder="T"
                  className="w-full px-2.5 py-1.5 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </label>

              <label className="inline-flex items-center gap-2 pb-1.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  data-testid="td-generate-init-tables-checkbox"
                  checked={initTables}
                  onChange={(e) => setInitTables(e.target.checked)}
                  className="rounded border-slate-300 dark:border-slate-600 accent-emerald-700"
                />
                <span>{t('tdDashboard.initTablesLabel')}</span>
              </label>

              <button
                type="button"
                data-testid="td-generate-round-btn"
                disabled={isBusy || isGenerateBlockedByMissingPairKeys}
                onClick={() => void handleGenerateRound()}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white disabled:opacity-50 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {t('tdDashboard.genereerRondeKnop')} {generateRound || '1'}
                </span>
              </button>
            </div>
            {isGenerateBlockedByMissingPairKeys && (
              <div
                data-testid="td-missing-pairkeys-warning"
                role="alert"
                className="px-3 py-2 rounded-lg border border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-100 text-xs font-medium flex items-center gap-2"
              >
                <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t('tdDashboard.waarschuwingGeenPaarSleutels')}</span>
              </div>
            )}
            {pairsPreflight.mismatchWarning && (
              <div
                data-testid="td-pairs-mismatch-warning"
                role="alert"
                className="px-3 py-2 rounded-lg border border-red-300 bg-red-50 text-red-950 dark:border-red-800 dark:bg-red-950/50 dark:text-red-100 text-xs font-medium flex items-center gap-2"
              >
                <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {t('tdDashboard.waarschuwingParenMismatch', {
                    keys: pairsPreflight.mismatchedKeys.join(', '),
                  })}
                </span>
              </div>
            )}
            {!pairsPreflight.mismatchWarning && pairsPreflight.placeholderPairs.length > 0 && (
              <div
                data-testid="td-placeholder-pairs-warning"
                className="px-3 py-2 rounded-lg border border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-100 text-xs font-medium flex items-center gap-2"
              >
                <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {t('tdDashboard.waarschuwingPlaceholderParen', {
                    paren: pairsPreflight.placeholderPairs.join(', '),
                  })}
                </span>
              </div>
            )}
            {(generateWarnings.length > 0 || generateMissingPairKeys.length > 0) && (
              <div
                data-testid="td-generate-warnings"
                role="alert"
                className="px-3 py-2 rounded-lg border border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-100 text-xs space-y-1.5"
              >
                <div className="font-semibold flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{t('tdDashboard.rondeWaarschuwingenTitel')}</span>
                </div>
                {generateMissingPairKeys.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-medium">
                      {t('tdDashboard.ontbrekendePaarSleutelsLabel')}:
                    </span>
                    {generateMissingPairKeys.map((key) => (
                      <span
                        key={key}
                        className="px-1.5 py-0.5 rounded bg-amber-200/80 dark:bg-amber-900 font-mono text-[11px] font-semibold"
                      >
                        {key}
                      </span>
                    ))}
                  </div>
                )}
                {generateWarnings.length > 0 && (
                  <ul className="list-disc list-inside space-y-0.5">
                    {generateWarnings.map((warning, idx) => (
                      <li key={`${warning}-${idx}`}>{warning}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </section>

        {/* 2. Zaalacties & 3. Tafelacties */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          {/* Zaalacties (TournamentObject) */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm space-y-4">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <PauseCircle className="w-4 h-4 text-amber-600" aria-hidden="true" />
              <span>{t('tdDashboard.zaalActiesTitel')}</span>
            </h2>

            <div className="space-y-2">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {t('tdDashboard.pauzeRedenLabel')}
                </span>
                <input
                  type="text"
                  data-testid="td-pause-reason-input"
                  value={pauseReason}
                  onChange={(e) => setPauseReason(e.target.value)}
                  placeholder={t('tdDashboard.pauzeRedenPlaceholder')}
                  className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </label>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  data-testid="td-pause-all-btn"
                  disabled={isBusy || isTournamentFinished}
                  onClick={handlePauseAll}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white disabled:opacity-50 cursor-pointer"
                >
                  <PauseCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t('tdDashboard.pauzeerZaalKnop')}</span>
                </button>
                <button
                  type="button"
                  data-testid="td-resume-all-btn"
                  disabled={isBusy || isTournamentFinished}
                  onClick={handleResumeAll}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white disabled:opacity-50 cursor-pointer"
                >
                  <PlayCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t('tdDashboard.hervatZaalKnop')}</span>
                </button>
              </div>

              {/* Ronde-overgang: volgende ronde (currentRound + 1) met tweestaps-bevestiging */}
              <div className="border-t border-slate-200 dark:border-slate-800 pt-3 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  {!confirmingNextRound ? (
                    <button
                      type="button"
                      data-testid="td-next-round-btn"
                      disabled={isBusy || !nextRoundState.canGenerateNext}
                      onClick={() => setConfirmingNextRound(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#1E5631] hover:bg-[#163E23] text-white disabled:opacity-50 cursor-pointer tabular-nums"
                    >
                      <Play className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {t('tdDashboard.volgendeRondeKnop')} ({nextRoundState.nextRound})
                      </span>
                    </button>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/50 px-3 py-2 w-full">
                      <span className="text-xs font-medium text-amber-950 dark:text-amber-100">
                        {t('tdDashboard.volgendeRondeBevestigTekst')} ({nextRoundState.nextRound})
                      </span>
                      <button
                        type="button"
                        data-testid="td-confirm-next-round-btn"
                        disabled={isBusy}
                        onClick={handleConfirmNextRound}
                        className="px-2.5 py-1 rounded-md text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white disabled:opacity-50 cursor-pointer"
                      >
                        {t('tdDashboard.bevestigVolgendeRondeKnop')}
                      </button>
                      <button
                        type="button"
                        data-testid="td-cancel-next-round-btn"
                        disabled={isBusy}
                        onClick={() => setConfirmingNextRound(false)}
                        className="px-2.5 py-1 rounded-md text-xs font-semibold border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        {t('tdDashboard.annuleerKnop')}
                      </button>
                    </div>
                  )}
                </div>

                {nextRoundState.disabledReason && (
                  <p
                    data-testid="td-next-round-disabled-msg"
                    className="text-[11px] font-medium text-slate-600 dark:text-slate-300"
                  >
                    {nextRoundState.disabledReason === 'finished'
                      ? t('tdDashboard.toernooiAfgerondMelding')
                      : t('tdDashboard.alleRondesGestartMelding')}
                  </p>
                )}
              </div>
            </div>

            <div className="border-t border-slate-200 dark:border-slate-800 pt-3 space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                <Table2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t('tdDashboard.tafelToewijzenTitel')}</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_90px_auto] gap-2 items-end">
                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    {t('tdDashboard.tafelIdLabel')}
                  </span>
                  <input
                    type="text"
                    data-testid="td-assign-table-input"
                    value={assignTableId}
                    onChange={(e) => setAssignTableId(e.target.value)}
                    placeholder="T1"
                    className="w-full px-2.5 py-1.5 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    {t('tdDashboard.rondeLabel')}
                  </span>
                  <input
                    type="number"
                    min={1}
                    data-testid="td-assign-round-input"
                    value={assignRound}
                    onChange={(e) => setAssignRound(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </label>
                <button
                  type="button"
                  data-testid="td-assign-table-btn"
                  disabled={isBusy}
                  onClick={handleAssignTable}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  {t('tdDashboard.tafelToewijzenKnop')}
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                {TD_SEATS.map((seat) => (
                  <label key={`assign-seat-${seat}`} className="block space-y-1">
                    <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      {getSeatDisplayName(seat, taal)}
                    </span>
                    <input
                      type="text"
                      data-testid={`td-assign-seat-${seat}`}
                      value={assignSeatNames[seat]}
                      onChange={(e) =>
                        setAssignSeatNames((prev) => ({ ...prev, [seat]: e.target.value }))
                      }
                      placeholder={t('tdDashboard.stoelNaamOptioneelPlaceholder')}
                      className="w-full px-2.5 py-1 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                  </label>
                ))}
              </div>
            </div>

            <div className="border-t border-slate-200 dark:border-slate-800 pt-3 space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                <Flag className="w-3.5 h-3.5 text-red-600" aria-hidden="true" />
                <span>{t('tdDashboard.vlagTitel')}</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_90px] gap-2">
                <input
                  type="text"
                  data-testid="td-flag-table-input"
                  value={flagTableId}
                  onChange={(e) => setFlagTableId(e.target.value)}
                  placeholder={trimmedTableId || 'T1'}
                  aria-label={t('tdDashboard.tafelIdLabel')}
                  className="px-2.5 py-1.5 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
                <input
                  type="number"
                  min={1}
                  data-testid="td-flag-round-input"
                  value={flagRound}
                  onChange={(e) => setFlagRound(e.target.value)}
                  aria-label={t('tdDashboard.rondeLabel')}
                  className="px-2.5 py-1.5 text-xs font-mono tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  data-testid="td-flag-reason-input"
                  value={flagReason}
                  onChange={(e) => setFlagReason(e.target.value)}
                  placeholder={t('tdDashboard.vlagRedenPlaceholder')}
                  className="flex-1 min-w-[180px] px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
                <button
                  type="button"
                  data-testid="td-add-flag-btn"
                  disabled={isBusy}
                  onClick={handleAddFlag}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/50 text-red-900 dark:text-red-200 hover:bg-red-100 disabled:opacity-50 cursor-pointer"
                >
                  <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t('tdDashboard.vlagToevoegenKnop')}</span>
                </button>
              </div>
            </div>
          </section>

          {/* Tafelacties (TableObject) */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm space-y-4">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Table2 className="w-4 h-4 text-emerald-700" aria-hidden="true" />
              <span>{t('tdDashboard.tafelActiesTitel')}</span>
            </h2>

            <div className="space-y-2">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {t('tdDashboard.tafelIdLabel')}
                </span>
                <input
                  type="text"
                  data-testid="td-table-id-input"
                  value={targetTableId}
                  onChange={(e) => setTargetTableId(e.target.value)}
                  placeholder="T1"
                  className="w-full px-3 py-1.5 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </label>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  data-testid="td-table-pause-btn"
                  disabled={isBusy}
                  onClick={() => handleTableAction('pause')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white disabled:opacity-50 cursor-pointer"
                >
                  <PauseCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t('tdDashboard.pauzeerTafelKnop')}</span>
                </button>
                <button
                  type="button"
                  data-testid="td-table-resume-btn"
                  disabled={isBusy}
                  onClick={() => handleTableAction('resume')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white disabled:opacity-50 cursor-pointer"
                >
                  <PlayCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t('tdDashboard.hervatTafelKnop')}</span>
                </button>
                <button
                  type="button"
                  data-testid="td-table-reset-btn"
                  disabled={isBusy}
                  onClick={() => handleTableAction('reset')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-50 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t('tdDashboard.resetTafelKnop')}</span>
                </button>
              </div>
            </div>

            {/* Stoel vervangen */}
            <div className="border-t border-slate-200 dark:border-slate-800 pt-3 space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                <UserMinus className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
                <span>{t('tdDashboard.stoelVervangenTitel')}</span>
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-[130px_1fr_auto] gap-2 items-end">
                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    {t('tdDashboard.stoelLabel')}
                  </span>
                  <select
                    data-testid="td-replace-seat-select"
                    value={replaceSeat}
                    onChange={(e) => setReplaceSeat(e.target.value as Seat)}
                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  >
                    {TD_SEATS.map((seat) => (
                      <option key={seat} value={seat}>
                        {getSeatDisplayName(seat, taal)}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    {t('tdDashboard.naamLabel')}
                  </span>
                  <input
                    type="text"
                    data-testid="td-replace-name-input"
                    value={replaceName}
                    onChange={(e) => setReplaceName(e.target.value)}
                    placeholder={t('tdDashboard.naamPlaceholder')}
                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </label>

                <button
                  type="button"
                  data-testid="td-replace-seat-btn"
                  disabled={isBusy}
                  onClick={handleReplaceSeat}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-900 dark:bg-slate-200 dark:hover:bg-white dark:text-slate-950 text-white disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  <UserMinus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t('tdDashboard.stoelVervangenKnop')}</span>
                </button>
              </div>

              {/* Tijdelijke weergave van nieuw stoeltoken met kopieer- en wisactie */}
              {replacedToken && (
                <div
                  data-testid="td-replaced-token-box"
                  className="mt-2 p-3 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 space-y-2"
                >
                  <div className="text-[11px] font-semibold text-amber-950 dark:text-amber-100">
                    {t('tdDashboard.nieuwTokenLabel')}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <code className="flex-1 min-w-0 break-all px-2.5 py-1 rounded bg-white dark:bg-slate-950 border border-amber-200 dark:border-amber-800 font-mono text-xs select-all">
                      {replacedToken}
                    </code>
                    <button
                      type="button"
                      data-testid="td-copy-token-btn"
                      onClick={() => void handleCopyToken()}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold border border-amber-300 bg-white dark:bg-slate-900 hover:bg-amber-100 cursor-pointer"
                    >
                      {tokenCopied ? (
                        <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span>
                        {tokenCopied ? t('tdDashboard.gekopieerdKnop') : t('tdDashboard.kopieerKnop')}
                      </span>
                    </button>
                    <button
                      type="button"
                      data-testid="td-clear-token-btn"
                      onClick={handleClearToken}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold border border-slate-300 bg-white dark:bg-slate-900 hover:bg-slate-100 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t('tdDashboard.wisTokenKnop')}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Tijdelijk paneel: uitnodigingslinks & QR-codes per stoel (uitsluitend fysieke zaalmodus) */}
        {showPhysicalQrPanels && activeInvites && Object.keys(activeInvites.invites).length > 0 && (() => {
          const seatInvites = TD_SEATS.map((s) => activeInvites.invites[s]).filter(
            (inv): inv is TdSeatInvite => Boolean(inv)
          );
          const specInvite = activeInvites.invites.spec;
          const hasReplacedInvite = seatInvites.some((inv) => inv.replaced);

          const renderInviteCard = (invite: TdSeatInvite) => {
            const link = buildPlayerInviteUrl({
              baseUrl: playerBaseUrl,
              serverUrl: workerUrl,
              tableId: invite.tableId,
              token: invite.token,
              role: invite.role,
              tournamentId: trimmedTournamentId,
            });
            const isCopied = copiedInviteKey === `${invite.tableId}:${invite.role}`;
            const roleLabel =
              invite.role === 'spec'
                ? t('tdDashboard.kijkerRolLabel')
                : getSeatDisplayName(invite.role, taal);

            return (
              <div
                key={`${invite.tableId}-${invite.role}`}
                data-testid={`td-invite-card-${invite.role}`}
                className={`rounded-lg border p-3 flex flex-col items-center gap-2.5 bg-white dark:bg-slate-950 ${
                  invite.replaced
                    ? 'border-amber-400 dark:border-amber-600 ring-2 ring-amber-400/25'
                    : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                <div className="w-full flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-slate-900 dark:text-white">{roleLabel}</span>
                  {invite.name && (
                    <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300 truncate">
                      {invite.name}
                    </span>
                  )}
                </div>

                <TdQrCode
                  testId={`td-invite-qr-${invite.role}`}
                  value={link}
                  label={`${roleLabel} QR`}
                  size={136}
                />

                <a
                  href={link}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid={`td-invite-link-${invite.role}`}
                  className="w-full break-all px-2 py-1 rounded bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 font-mono text-[10px] text-emerald-800 dark:text-emerald-300 hover:underline select-all"
                >
                  {link}
                </a>

                <button
                  type="button"
                  data-testid={`td-copy-invite-${invite.role}`}
                  onClick={() => void handleCopyInviteLink(invite, link)}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-emerald-700/40 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 cursor-pointer"
                >
                  {isCopied ? (
                    <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>
                    {isCopied
                      ? t('tdDashboard.gekopieerdKnop')
                      : t('tdDashboard.kopieerLinkKnop')}
                  </span>
                </button>
              </div>
            );
          };

          return (
            <section
              data-testid="td-invites-panel"
              className="rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50/70 dark:bg-amber-950/30 p-4 shadow-sm space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-0.5 min-w-0">
                  <h2 className="text-sm font-bold text-amber-950 dark:text-amber-100 flex items-center gap-2">
                    <Link2 className="w-4 h-4 text-amber-700 dark:text-amber-300 shrink-0" aria-hidden="true" />
                    <span>
                      {t('tdDashboard.uitnodigingenTitel')} ·{' '}
                      <span className="font-mono">{activeInvites.tableId}</span>
                    </span>
                  </h2>
                  <p className="text-[11px] text-amber-900/80 dark:text-amber-200/80">
                    {t('tdDashboard.uitnodigingenOpmerking')}
                  </p>
                </div>

                <button
                  type="button"
                  data-testid="td-clear-invites-btn"
                  onClick={handleClearInvites}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t('tdDashboard.wisUitnodigingenKnop')}</span>
                </button>
              </div>

              {hasReplacedInvite && (
                <div
                  role="alert"
                  className="px-3 py-2 rounded-lg border border-amber-400 bg-amber-100 dark:bg-amber-950/70 text-amber-950 dark:text-amber-100 text-xs font-medium flex items-center gap-2"
                >
                  <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{t('tdDashboard.oudeLinkOngeldigMelding')}</span>
                </div>
              )}

              {seatInvites.length > 0 && (
                <div
                  className={`grid gap-3 ${
                    seatInvites.length === 1
                      ? 'grid-cols-1 max-w-sm'
                      : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
                  }`}
                >
                  {seatInvites.map((inv) => renderInviteCard(inv))}
                </div>
              )}

              {specInvite && (
                <details
                  data-testid="td-invite-spec-details"
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/70 p-3"
                >
                  <summary className="text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer select-none flex items-center gap-1.5">
                    <Eye className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                    <span>{t('tdDashboard.kijkerLinkInklapTitel')}</span>
                  </summary>
                  <div className="mt-3 max-w-sm">{renderInviteCard(specInvite)}</div>
                </details>
              )}
            </section>
          );
        })()}

        {/* Tijdelijk paneel: uitnodigingslinks & QR-codes per tafel uit tokensByTable (uitsluitend fysieke zaalmodus) */}
        {showPhysicalQrPanels && tableInvites.length > 0 && (
          <section
            data-testid="td-invites-by-table-panel"
            className="rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50/70 dark:bg-amber-950/30 p-4 shadow-sm space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5 min-w-0">
                <h2 className="text-sm font-bold text-amber-950 dark:text-amber-100 flex items-center gap-2">
                  <Link2 className="w-4 h-4 text-amber-700 dark:text-amber-300 shrink-0" aria-hidden="true" />
                  <span>{t('tdDashboard.uitnodigingenTitel')}</span>
                </h2>
                <p className="text-[11px] text-amber-900/80 dark:text-amber-200/80">
                  {t('tdDashboard.uitnodigingenOpmerking')}
                </p>
              </div>
              <button
                type="button"
                data-testid="td-clear-table-invites-btn"
                onClick={handleClearInvites}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t('tdDashboard.wisUitnodigingenKnop')}</span>
              </button>
            </div>

            <div className="space-y-4">
              {tableInvites.map((tableEntry) => {
                const roles: readonly TdInviteRole[] = [...TD_DISPLAY_SEATS, 'spec'];
                const entries = roles
                  .map((role) => tableEntry.invites[role])
                  .filter((inv): inv is TdSeatInvite => Boolean(inv));
                return (
                  <div
                    key={tableEntry.tableId}
                    data-testid={`td-table-invites-${tableEntry.tableId}`}
                    className="space-y-2 border-t border-amber-200 dark:border-amber-800/60 pt-3 first:border-t-0 first:pt-0"
                  >
                    <div className="text-xs font-mono font-bold text-slate-900 dark:text-white">
                      {tableEntry.tableId}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                      {entries.map((invite) => {
                        const link = buildPlayerInviteUrl({
                          baseUrl: playerBaseUrl,
                          serverUrl: workerUrl,
                          tableId: invite.tableId,
                          token: invite.token,
                          role: invite.role,
                          tournamentId: trimmedTournamentId,
                        });
                        const isCopied = copiedInviteKey === `${invite.tableId}:${invite.role}`;
                        const roleLabel =
                          invite.role === 'spec'
                            ? t('tdDashboard.kijkerRolLabel')
                            : getSeatDisplayName(invite.role, taal);
                        return (
                          <div
                            key={`${invite.tableId}-${invite.role}`}
                            data-testid={`td-table-invite-card-${invite.tableId}-${invite.role}`}
                            className="rounded-lg border border-slate-200 dark:border-slate-700 p-2.5 flex flex-col items-center gap-2 bg-white dark:bg-slate-950"
                          >
                            <div className="w-full flex items-center justify-between gap-1 text-[11px]">
                              <span className="font-bold text-slate-900 dark:text-white">
                                {roleLabel}
                              </span>
                              {invite.name && (
                                <span className="text-[10px] font-medium text-slate-600 dark:text-slate-300 truncate">
                                  {invite.name}
                                </span>
                              )}
                            </div>

                            <TdQrCode
                              testId={`td-table-invite-qr-${invite.tableId}-${invite.role}`}
                              value={link}
                              label={`${invite.tableId} ${roleLabel} QR`}
                              size={112}
                            />

                            <a
                              href={link}
                              target="_blank"
                              rel="noopener noreferrer"
                              data-testid={`td-table-invite-link-${invite.tableId}-${invite.role}`}
                              className="w-full break-all px-2 py-1 rounded bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 font-mono text-[10px] text-emerald-800 dark:text-emerald-300 hover:underline select-all"
                            >
                              {link}
                            </a>

                            <button
                              type="button"
                              data-testid={`td-table-copy-invite-${invite.tableId}-${invite.role}`}
                              onClick={() => void handleCopyInviteLink(invite, link)}
                              className="w-full inline-flex items-center justify-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold border border-emerald-700/40 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 cursor-pointer"
                            >
                              {isCopied ? (
                                <Check className="w-3 h-3 text-emerald-700" aria-hidden="true" />
                              ) : (
                                <Copy className="w-3 h-3" aria-hidden="true" />
                              )}
                              <span>
                                {isCopied
                                  ? t('tdDashboard.gekopieerdKnop')
                                  : t('tdDashboard.kopieerLinkKnop')}
                              </span>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Overzicht toegewezen tafels (sessie-state) */}
        <section
          data-testid="td-assignments-list"
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Table2 className="w-4 h-4 text-emerald-700" aria-hidden="true" />
              <span>{t('tdDashboard.toegewezenTafelsTitel')}</span>
            </h2>
            <span className="text-xs font-mono text-slate-500 tabular-nums">
              {assignments.length}
            </span>
          </div>

          {assignments.length > 0 &&
            tableInvites.length === 0 &&
            (!activeInvites || Object.keys(activeInvites.invites).length === 0) && (
            <p
              data-testid="td-tokens-not-refetched-hint"
              className="text-[11px] text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2"
            >
              {t('tdDashboard.tokensNietOpgehaaldHint')}
            </p>
          )}

          {assignments.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 italic py-2">
              {t('tdDashboard.geenToewijzingenMelding')}
            </p>
          ) : (
            <div className="space-y-2">
              {assignments.map((item) => {
                const isSelected = trimmedTableId === item.tableId;
                const statusClass =
                  item.status === 'paused'
                    ? 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-700'
                    : item.status === 'completed'
                      ? 'bg-slate-200 text-slate-800 border-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700'
                      : 'bg-emerald-100 text-emerald-900 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-700';

                return (
                  <div
                    key={item.tableId}
                    data-testid={`td-assignment-row-${item.tableId}`}
                    className={`rounded-lg border p-3 flex flex-wrap items-center justify-between gap-3 transition-colors ${
                      isSelected
                        ? 'border-emerald-500 ring-2 ring-emerald-500/30 bg-emerald-50/40 dark:bg-emerald-950/20'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40'
                    }`}
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
                        <span className="font-mono font-bold text-slate-900 dark:text-white">
                          {item.tableId}
                        </span>
                        <span className="text-slate-400">·</span>
                        <span className="text-slate-600 dark:text-slate-300">
                          {t('tdDashboard.rondeLabel')} {item.round}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md border text-[11px] font-mono font-semibold ${statusClass}`}
                        >
                          {item.status}
                        </span>
                      </div>

                      {(() => {
                        const resolved = resolveAssignmentSeatsWithPairs(item, pairsDraft);
                        const nsLabel = taal === 'nl' ? 'N/Z' : 'N/S';
                        const ewLabel = taal === 'en' ? 'E/W' : taal === 'fr' ? 'E/O' : 'O/W';
                        const hasNs = Boolean(resolved.N?.name || resolved.Z?.name);
                        const hasEw = Boolean(resolved.O?.name || resolved.W?.name);
                        if (!hasNs && !hasEw) return null;
                        return (
                          <div className="flex flex-wrap gap-2 text-[11px] text-slate-700 dark:text-slate-200">
                            {hasNs && (
                              <span
                                data-testid={`td-assignment-ns-${item.tableId}`}
                                className="inline-flex flex-wrap items-center gap-x-2 px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                              >
                                <strong className="text-emerald-800 dark:text-emerald-300 font-mono">
                                  {nsLabel}
                                </strong>
                                {resolved.N?.name && (
                                  <span>
                                    <strong className="text-slate-900 dark:text-white">N:</strong>{' '}
                                    {resolved.N.name}
                                  </span>
                                )}
                                {resolved.Z?.name && (
                                  <span>
                                    <strong className="text-slate-900 dark:text-white">Z:</strong>{' '}
                                    {resolved.Z.name}
                                  </span>
                                )}
                              </span>
                            )}
                            {hasEw && (
                              <span
                                data-testid={`td-assignment-ew-${item.tableId}`}
                                className="inline-flex flex-wrap items-center gap-x-2 px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                              >
                                <strong className="text-amber-800 dark:text-amber-300 font-mono">
                                  {ewLabel}
                                </strong>
                                {resolved.O?.name && (
                                  <span>
                                    <strong className="text-slate-900 dark:text-white">O:</strong>{' '}
                                    {resolved.O.name}
                                  </span>
                                )}
                                {resolved.W?.name && (
                                  <span>
                                    <strong className="text-slate-900 dark:text-white">W:</strong>{' '}
                                    {resolved.W.name}
                                  </span>
                                )}
                              </span>
                            )}
                          </div>
                        );
                      })()}

                      <div
                        data-testid={`td-assignment-result-${item.tableId}`}
                        className="flex flex-wrap items-center gap-2 text-[11px] tabular-nums pt-0.5"
                      >
                        {item.results && item.results.length > 0 ? (
                          item.results.map((res, rIdx) => (
                            <span
                              key={`${item.tableId}-res-${res.boardNo ?? rIdx}`}
                              className="inline-flex flex-wrap items-center gap-1.5 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100"
                            >
                              {res.boardNo !== undefined && (
                                <span className="font-mono font-semibold text-slate-600 dark:text-slate-300">
                                  {t('tdDashboard.bordKortLabel')} {res.boardNo}:
                                </span>
                              )}
                              {res.contract && <strong className="font-mono">{res.contract}</strong>}
                              {res.declarer && <span>({res.declarer})</span>}
                              {res.tricks !== undefined && (
                                <span>
                                  {res.tricks} {t('tdDashboard.slagenKortLabel')}
                                </span>
                              )}
                              {res.scoreNS !== undefined && (
                                <span className="font-mono font-bold text-emerald-800 dark:text-emerald-300">
                                  NS {res.scoreNS}
                                </span>
                              )}
                              {res.scoreEW !== undefined && (
                                <span className="font-mono text-slate-600 dark:text-slate-300">
                                  EW {res.scoreEW}
                                </span>
                              )}
                              {res.scoreNS === undefined &&
                                res.scoreEW === undefined &&
                                res.score !== undefined && (
                                  <span className="font-mono font-bold">{res.score}</span>
                                )}
                              {res.summary && <span>{res.summary}</span>}
                            </span>
                          ))
                        ) : (
                          <span className="text-slate-500 dark:text-slate-400 italic">
                            {t('tdDashboard.geenEindscoreLabel')}
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      data-testid={`td-select-assignment-${item.tableId}`}
                      onClick={() => handleSelectAssignment(item)}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-emerald-700/40 bg-white dark:bg-slate-900 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 cursor-pointer shrink-0"
                    >
                      {t('tdDashboard.selecteerKnop')}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Review-flags overzicht */}
        <section
          data-testid="td-flags-section"
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Flag className="w-4 h-4 text-red-600" aria-hidden="true" />
              <span>{t('tdDashboard.reviewFlagsTitel')}</span>
            </h2>
            <span
              data-testid="td-flags-count"
              className="text-xs font-mono font-bold text-slate-600 dark:text-slate-300 tabular-nums"
            >
              {Math.max(flags.length, statusData?.flagCount ?? 0)}
            </span>
          </div>

          {flags.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 italic py-1">
              {t('tdDashboard.geenFlagsMelding')}
            </p>
          ) : (
            <div data-testid="td-flags-list" className="space-y-2">
              {flags.map((flag, idx) => (
                <div
                  key={flag.id ?? `${flag.tableId ?? 'tbl'}-${flag.round ?? 0}-${idx}`}
                  data-testid={`td-flag-row-${idx}`}
                  className="rounded-lg border border-red-200 dark:border-red-900/70 bg-red-50/70 dark:bg-red-950/30 px-3 py-2 text-xs flex flex-wrap items-center justify-between gap-2 tabular-nums"
                >
                  <div className="flex flex-wrap items-center gap-2 text-slate-800 dark:text-slate-100">
                    {flag.tableId && (
                      <span className="font-mono font-bold">{flag.tableId}</span>
                    )}
                    {flag.round !== undefined && (
                      <span className="text-slate-600 dark:text-slate-300">
                        {t('tdDashboard.rondeLabel')} {flag.round}
                      </span>
                    )}
                    {flag.boardNo !== undefined && (
                      <span className="text-slate-600 dark:text-slate-300">
                        {t('tdDashboard.flagBordLabel')} {flag.boardNo}
                      </span>
                    )}
                    {flag.seat && (
                      <span className="font-mono px-1.5 py-0.5 rounded bg-white dark:bg-slate-900 border border-red-200 dark:border-red-800 text-[11px]">
                        {t('tdDashboard.flagStoelLabel')} {flag.seat}
                      </span>
                    )}
                    <span className="font-medium text-red-950 dark:text-red-100">
                      {flag.reason}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* 3b. DD-analyse & PBN-exports (Sessie 431) */}
        <section
          data-testid="td-analysis-exports-section"
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                <span>{t('tdDashboard.analyseExportsTitel')}</span>
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {t('tdDashboard.analyseExportsUitleg')}
              </p>
            </div>
            <span className="text-xs font-mono font-bold text-slate-600 dark:text-slate-300 tabular-nums">
              DD: {ddCount}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="td-fetch-session-pbn-btn"
              disabled={isBusy || !trimmedTournamentId}
              onClick={() => void handleFetchSessionPbn()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-50 cursor-pointer"
            >
              <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t('tdDashboard.haalSessiePbnKnop')}</span>
            </button>

            <button
              type="button"
              data-testid="td-compute-dd-btn"
              disabled={isBusy || !sessionPbnText.trim()}
              onClick={handleComputeDd}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white disabled:opacity-50 cursor-pointer"
            >
              <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t('tdDashboard.berekenDdKnop')}</span>
            </button>

            <button
              type="button"
              data-testid="td-upload-dd-btn"
              disabled={isBusy || !trimmedTournamentId || ddResults.length === 0}
              onClick={() => void handleUploadDd()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-900 dark:bg-slate-200 dark:hover:bg-white dark:text-slate-950 text-white disabled:opacity-50 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t('tdDashboard.uploadDdKnop')}</span>
            </button>

            <button
              type="button"
              data-testid="td-download-session-pbn-btn"
              disabled={isBusy || !trimmedTournamentId}
              onClick={() => void handleDownloadSessionPbn()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-emerald-600/40 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-950/70 disabled:opacity-50 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t('tdDashboard.downloadSessiePbnKnop')}</span>
            </button>

            <input
              ref={pbnImportInputRef}
              type="file"
              accept=".pbn,text/plain"
              data-testid="td-import-pbn-input"
              onChange={(e) => void handlePbnFileSelected(e)}
              className="hidden"
            />
            <button
              type="button"
              data-testid="td-import-pbn-btn"
              disabled={isBusy || !trimmedTournamentId}
              onClick={() => pbnImportInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-amber-600/40 bg-amber-50 dark:bg-amber-950/40 text-amber-950 dark:text-amber-100 hover:bg-amber-100 dark:hover:bg-amber-950/70 disabled:opacity-50 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t('tdDashboard.importeerPbnKnop')}</span>
            </button>
          </div>

          {pendingImportBoards && pendingImportBoards.length > 0 && (
            <div
              data-testid="td-overwrite-boards-prompt"
              className="rounded-lg border border-amber-400 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2"
            >
              <p className="text-xs font-medium text-amber-950 dark:text-amber-100 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" aria-hidden="true" />
                <span>{t('tdDashboard.pbnImportOverschrijvenVraag')}</span>
              </p>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  data-testid="td-confirm-overwrite-boards-btn"
                  disabled={isBusy}
                  onClick={() => void handleConfirmOverwriteImport()}
                  className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-amber-700 hover:bg-amber-800 text-white disabled:opacity-50 cursor-pointer"
                >
                  {t('tdDashboard.pbnImportOverschrijvenKnop')}
                </button>
                <button
                  type="button"
                  data-testid="td-cancel-overwrite-boards-btn"
                  disabled={isBusy}
                  onClick={handleCancelOverwriteImport}
                  className="px-2.5 py-1 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                >
                  {t('tdDashboard.annuleerKnop')}
                </button>
              </div>
            </div>
          )}

          {pairsDraft.length > 0 && (
            <div className="space-y-1.5 pt-1">
              <p
                data-testid="td-pair-pbn-hint"
                className="text-[11px] text-slate-500 dark:text-slate-400"
              >
                {t('tdDashboard.paarPbnUitleg')}
              </p>
              <div className="flex flex-wrap gap-2">
                {pairsDraft.map((pair) => (
                  <button
                    key={pair.pairKey}
                    type="button"
                    data-testid={`td-download-pair-pbn-${pair.pairKey}`}
                    title={t('tdDashboard.paarPbnUitleg')}
                    disabled={isBusy || !trimmedTournamentId}
                    onClick={() => void handleDownloadPairPbn(pair.pairKey)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer tabular-nums"
                  >
                    <Download className="w-3 h-3" aria-hidden="true" />
                    <span>
                      {t('tdDashboard.downloadPaarPbnKnop')} {pair.pairKey}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {sessionPbnText.trim() && (
            <details
              data-testid="td-session-pbn-preview"
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-950/40 px-3 py-2"
            >
              <summary className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 cursor-pointer select-none">
                {t('tdDashboard.pbnVoorbeeldSamenvatting')}
              </summary>
              <pre className="mt-2 p-2.5 rounded-lg bg-slate-950 text-slate-100 font-mono text-[11px] overflow-x-auto max-h-60 whitespace-pre">
                {sessionPbnText}
              </pre>
            </details>
          )}

          <details className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-950/40 px-3 py-2">
            <summary className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 cursor-pointer select-none">
              {t('tdDashboard.ddJsonInvoerSamenvatting')}
            </summary>
            <div className="mt-2 space-y-2">
              <textarea
                value={ddJsonInput}
                onChange={(e) => setDdJsonInput(e.target.value)}
                rows={4}
                placeholder='{"results":{"1":{"optimumResultTable":{"NC":7,"ND":7,"NH":7,"NS":7,"NNT":7},"optimumScore":"0","engine":"MyBridge-DD"}}}'
                className="w-full px-2.5 py-1.5 text-[11px] font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
              <button
                type="button"
                onClick={handleImportDdJson}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Upload className="w-3 h-3" aria-hidden="true" />
                <span>{t('tdDashboard.ddJsonInvoerKnop')}</span>
              </button>
            </div>
          </details>
        </section>
        </div>
        )}

        {/* 4. Standaard dichtgeklapt paneel Geavanceerd / Debug (URL's & gemaskeerde respons) */}
        <details
          data-testid="td-debug-panel"
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 shadow-sm"
        >
          <summary className="text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer select-none">
            ⚙ {t('onlineTournaments.geavanceerdDebugTitel')}
          </summary>
          <div className="mt-3 space-y-3">
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                {t('tdDashboard.workerUrlLabel')}
              </span>
              <input
                type="url"
                data-testid="td-worker-url-input"
                value={workerUrl}
                onChange={(e) => setWorkerUrl(e.target.value)}
                placeholder="https://mybridge-tables.example.workers.dev"
                className="w-full px-3 py-1.5 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1">
                <Link2 className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                <span>{t('tdDashboard.spelersUrlLabel')}</span>
              </span>
              <input
                type="url"
                data-testid="td-player-base-url-input"
                value={playerBaseUrl}
                onChange={(e) => setPlayerBaseUrl(e.target.value)}
                placeholder={t('tdDashboard.spelersUrlPlaceholder')}
                className="w-full px-3 py-1.5 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </label>

            <div className="space-y-1">
              <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                {t('tdDashboard.laatsteResponsTitel')}
              </div>
              <pre
                data-testid="td-last-response-json"
                className="p-3 rounded-lg bg-slate-950 text-slate-100 font-mono text-[11px] overflow-x-auto max-h-60"
              >
                {lastResponse !== null
                  ? JSON.stringify(redactTdResponse(lastResponse), null, 2)
                  : t('tdDashboard.geenResponsLabel')}
              </pre>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                data-testid="td-debug-fill-test-names-btn"
                onClick={() => setTestFillRequestKey((prev) => prev + 1)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-emerald-600/40 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-950/70 text-[11px] font-semibold cursor-pointer"
              >
                <span>{t('onlineTournaments.debugVulTestnamenKnop')}</span>
              </button>
            </div>

            {/* Puur lokaal TD-adresboek beheer (localStorage, niets naar de server) */}
            <div className="border-t border-slate-200 dark:border-slate-800 pt-3 space-y-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                  {t('onlineTournaments.tdAdresboekTitel')}
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  {t('onlineTournaments.tdAdresboekAantalLabel')
                    .replace('{players}', String(addressBookSummary.players.length))
                    .replace('{pairs}', String(addressBookSummary.pairs.length))}
                </span>
              </div>
              {addressBookNotice && (
                <div className="px-2.5 py-1.5 rounded border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 text-[11px]">
                  {addressBookNotice}
                </div>
              )}
              {addressBookError && (
                <div className="px-2.5 py-1.5 rounded border border-red-300 dark:border-red-700 bg-red-50 dark:bg-red-950/40 text-red-900 dark:text-red-200 text-[11px]">
                  {addressBookError}
                </div>
              )}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="td-addressbook-export-btn"
                  onClick={() => {
                    const current = loadTdAddressBook();
                    const json = exportTdAddressBookJson(current);
                    if (typeof document !== 'undefined' && typeof Blob !== 'undefined') {
                      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = 'mybridge-td-adresboek.json';
                      document.body.appendChild(a);
                      a.click();
                      document.body.removeChild(a);
                      URL.revokeObjectURL(url);
                    }
                    markBackupCompleted();
                    setBackupStats(getLocalBackupStats());
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 font-semibold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t('onlineTournaments.tdAdresboekExporteerKnop')}</span>
                </button>
                <input
                  ref={addressBookImportRef}
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={(e: ChangeEvent<HTMLInputElement>) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      if (typeof reader.result !== 'string') return;
                      try {
                        const merged = importTdAddressBookJson(reader.result, loadTdAddressBook());
                        setAddressBookSummary(merged);
                        setAddressBookError(null);
                        setAddressBookNotice(
                          t('onlineTournaments.tdAdresboekGeimporteerd')
                            .replace('{players}', String(merged.players.length))
                            .replace('{pairs}', String(merged.pairs.length))
                        );
                      } catch {
                        setAddressBookNotice(null);
                        setAddressBookError(t('onlineTournaments.tdAdresboekOngeldigJson'));
                      }
                    };
                    reader.readAsText(file);
                  }}
                />
                <button
                  type="button"
                  data-testid="td-addressbook-import-btn"
                  onClick={() => addressBookImportRef.current?.click()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 font-semibold cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t('onlineTournaments.tdAdresboekImporteerKnop')}</span>
                </button>
                <button
                  type="button"
                  data-testid="td-addressbook-clear-btn"
                  onClick={() => {
                    setConfirmingClearAddressBook(true);
                    setAddressBookNotice(null);
                    setAddressBookError(null);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-red-300 dark:border-red-800 text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/40 font-semibold cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t('onlineTournaments.tdAdresboekWisKnop')}</span>
                </button>
              </div>
              {confirmingClearAddressBook && (
                <div className="flex flex-wrap items-center gap-2 px-2.5 py-2 rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 text-red-900 dark:text-red-200 text-[11px]">
                  <span>{t('onlineTournaments.tdAdresboekWisBevestig')}</span>
                  <button
                    type="button"
                    data-testid="td-addressbook-clear-confirm-btn"
                    onClick={() => {
                      const empty = clearTdAddressBook();
                      setAddressBookSummary(empty);
                      setConfirmingClearAddressBook(false);
                      setAddressBookNotice(t('onlineTournaments.tdAdresboekGewist'));
                    }}
                    className="px-2 py-0.5 rounded bg-red-700 hover:bg-red-800 text-white font-semibold cursor-pointer"
                  >
                    {t('onlineTournaments.tdAdresboekWisKnop')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmingClearAddressBook(false)}
                    className="px-2 py-0.5 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 font-semibold cursor-pointer"
                  >
                    {t('onlineTournaments.tdSluitenKnop')}
                  </button>
                </div>
              )}
            </div>

            {/* Centrale gebundelde back-up (.json) voor alle lokale MyBridge-sleutels */}
            <div className="border-t border-slate-200 dark:border-slate-800 pt-3 space-y-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                  {t('onlineTournaments.backupCentraalTitel')}
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  ~{backupStats.sizeKb} KB ·{' '}
                  {t('onlineTournaments.backupLaatsteLabel').replace(
                    '{value}',
                    backupStats.lastBackupAt
                      ? formatEuropeanDateTime(backupStats.lastBackupAt)
                      : t('onlineTournaments.backupLeeftijdNooit')
                  )}
                </span>
              </div>
              {backupNotice && (
                <div className="px-2.5 py-1.5 rounded border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 text-[11px]">
                  {backupNotice}
                </div>
              )}
              {backupError && (
                <div className="px-2.5 py-1.5 rounded border border-red-300 dark:border-red-700 bg-red-50 dark:bg-red-950/40 text-red-900 dark:text-red-200 text-[11px]">
                  {backupError}
                </div>
              )}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="td-debug-backup-export-btn"
                  onClick={handleExportCentralBackup}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-amber-400 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-900/50 text-amber-950 dark:text-amber-100 font-semibold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t('onlineTournaments.backupExporteerKnop')}</span>
                </button>
                <input
                  ref={centralBackupImportRef}
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={(e: ChangeEvent<HTMLInputElement>) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      if (typeof reader.result !== 'string') return;
                      try {
                        const restored = importLocalBackupJson(reader.result);
                        setBackupError(null);
                        setBackupNotice(
                          t('onlineTournaments.backupGeimporteerdMelding').replace(
                            '{count}',
                            String(restored.restoredKeys)
                          )
                        );
                        setAddressBookSummary(loadTdAddressBook());
                        setBackupStats(getLocalBackupStats());
                      } catch {
                        setBackupNotice(null);
                        setBackupError(t('onlineTournaments.backupOngeldigJson'));
                      }
                    };
                    reader.readAsText(file);
                  }}
                />
                <button
                  type="button"
                  data-testid="td-debug-backup-import-btn"
                  onClick={() => centralBackupImportRef.current?.click()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 font-semibold cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t('onlineTournaments.backupImporteerKnop')}</span>
                </button>
              </div>
            </div>
          </div>
        </details>
      </main>
    </div>
  );
}
