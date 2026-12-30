import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type ReactElement,
} from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Link2,
  LogOut,
  Shield,
  Trash2,
  Upload,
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
import type { LoopschemaData } from '../utils/importers/loopschemaImporter';
import { getStoredPreferences } from '../utils/playerPreferences';
import { TdOnlineTournamentPanel } from './TdOnlineTournamentPanel';
import {
  formatEuropeanDateTime,
  getStoredTdToken,
  subscribeOnlineClientResponse,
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
import {
  extractMovementStatusSummary,
  movementHeeftServerPaarSleutels,
  sorteerLoopschemaPerSpelgroepVoorOnline,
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
  movement?: LoopschemaData;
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

  if (!Array.isArray(effectiveMovement.ronden) || effectiveMovement.ronden.length === 0) {
    return {
      ok: false,
      validationError: 'Het loopschema bevat geen rondes.',
    };
  }

  const body = { movement: effectiveMovement };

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
  initialStatus = null,
  initialLastResponse = null,
  onOnlineTournamentStatusChanged,
  onTdSessionChange,
  onExit,
}: TdDashboardProps): ReactElement {
  const { t, taal } = useTranslation();

  // Sessietoken (tdToken) uitsluitend in React-geheugen; nooit in storage, URL of console.
  const [workerUrl, setWorkerUrl] = useState<string>(
    () => initialWorkerUrl || getStoredPreferences().tdWorkerUrl || ''
  );
  const [tournamentId] = useState<string>(initialTournamentId);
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

  const [statusData, setStatusData] = useState<TournamentStatusSnapshot | null>(initialStatus);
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

  const clearLocalSession = useCallback(() => {
    setTdToken('');
    setTdSession(null);
    onTdSessionChange?.(null);
  }, [onTdSessionChange]);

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

  const trimmedTournamentId = tournamentId.trim();
  const isBusy = busyAction !== null;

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
              <span>{t('onlineTournaments.terugNaarOverzichtKnop')}</span>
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
                {t('onlineTournaments.modusOnlineBadge')}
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

        {trimmedTournamentId && tdToken ? (
          <TdOnlineTournamentPanel
            workerUrl={workerUrl}
            tournamentId={trimmedTournamentId}
            tdToken={getStoredTdToken(trimmedTournamentId) || tdToken}
            createdRecoveryCode={null}
            playerBaseUrl={playerBaseUrl}
            refreshKey={0}
            testFillRequestKey={testFillRequestKey}
            onLastResponse={handleOnlineResponseLog}
            onStatusChange={(nextStatus, updated) => {
              setStatusData((prev) => ({
                ...(prev ?? {}),
                status: nextStatus,
                mode: 'online',
                ...(updated.title ? { title: updated.title } : {}),
              }));
              onOnlineTournamentStatusChanged?.();
            }}
          />
        ) : (
          <section
            data-testid="td-online-empty-selection"
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-xs text-slate-600 dark:text-slate-300"
          >
            {t('onlineTournaments.geenOnlineToernooiGeselecteerd')}
          </section>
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
