import { useCallback, useEffect, useState, type ReactElement } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  Flag,
  KeyRound,
  Layers,
  Link2,
  List,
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
import type { Seat } from '../network/protocol';
import {
  converteerStandaardBewegingNaarLoopschema,
  type LoopschemaData,
} from '../utils/importers/loopschemaImporter';
import { getStoredPreferences } from '../utils/playerPreferences';
import { TdLoopschemaPanel } from './TdLoopschemaPanel';
import { TdQrCode } from './TdQrCode';
import {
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
  type FlexibleMovementInput,
  type TdNormalizedMovementPayload,
  type TdRegisteredPair,
} from './tdTournamentSetup';

const TD_SEATS: readonly Seat[] = ['N', 'O', 'Z', 'W'] as const;
const TD_DISPLAY_SEATS: readonly Seat[] = ['N', 'Z', 'O', 'W'] as const;

export interface TournamentStatusSnapshot {
  title?: string;
  status?: string;
  currentRound?: number;
  totalRounds?: number;
  tableCount?: number;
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
  adminKey: string;
  body?: Record<string, unknown>;
  fetchImpl?: typeof fetch;
}

export interface TdAdminRequestResult {
  ok: boolean;
  status: number | null;
  data: unknown;
  errorCode?:
    | 'INVALID_URL'
    | 'MISSING_KEY'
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
  currentRound?: number;
  totalRounds?: number;
  updatedAt?: string;
}

export interface TdDashboardProps {
  initialWorkerUrl?: string;
  initialTournamentId?: string;
  initialPlayerBaseUrl?: string;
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
    result.push({
      tournamentId: id,
      ...(typeof obj.title === 'string' ? { title: obj.title } : {}),
      ...(typeof obj.status === 'string' ? { status: obj.status } : {}),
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
 * Bouwt de JSON-payload voor POST /tournaments ({ tournamentId, title, totalRounds }).
 */
export function buildCreateTournamentPayload(
  tournamentId: string,
  title: string,
  totalRounds: number
): { tournamentId: string; title: string; totalRounds: number } {
  return {
    tournamentId: tournamentId.trim(),
    title: title.trim(),
    totalRounds: Math.floor(totalRounds),
  };
}

/**
 * Leest het aangemaakte toernooi uit de POST /tournaments respons
 * (met veilige fallback op de verstuurde velden).
 */
export function parseCreatedTournamentResponse(
  data: unknown,
  fallback: { tournamentId: string; title: string; totalRounds: number }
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
  const currentRound =
    candidate && typeof candidate.currentRound === 'number' && Number.isFinite(candidate.currentRound)
      ? Math.floor(candidate.currentRound)
      : 1;
  const totalRounds =
    candidate && typeof candidate.totalRounds === 'number' && Number.isFinite(candidate.totalRounds)
      ? Math.floor(candidate.totalRounds)
      : Math.floor(fallback.totalRounds);

  return {
    tournamentId,
    title,
    status,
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
  adminKey: string;
  tournamentId: string;
  title: string;
  totalRounds: number;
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
    opts.totalRounds
  );
  const createRes = await tdAdminRequest({
    workerUrl: opts.workerUrl,
    path: '/tournaments',
    method: 'POST',
    adminKey: opts.adminKey,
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
    adminKey: opts.adminKey,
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
 * Valideert en verstuurt het loopschema als `{ movement: { ... } }` naar
 * `POST /tournaments/<id>/movement` en ververst na `200 OK` direct `GET /tournaments/<id>/status`.
 */
export async function saveMovementAndRefresh(opts: {
  workerUrl: string;
  adminKey: string;
  tournamentId: string;
  movement: LoopschemaData;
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

  let body: { movement: TdNormalizedMovementPayload };
  try {
    body = buildMovementRequestBody(opts.movement);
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
    adminKey: opts.adminKey,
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
    adminKey: opts.adminKey,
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
  adminKey: string;
  tournamentId: string;
  round: number;
  tablePrefix?: string;
  initTables?: boolean;
  movement?: FlexibleMovementInput | null;
  localPairs?: readonly TdRegisteredPair[];
  taal?: 'nl' | 'en' | 'fr';
  fetchImpl?: typeof fetch;
}): Promise<{
  ok: boolean;
  genRes: TdAdminRequestResult;
  statusRes?: TdAdminRequestResult;
  pairsRes?: TdAdminRequestResult;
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
      adminKey: opts.adminKey,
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
        adminKey: opts.adminKey,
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
    adminKey: opts.adminKey,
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
    adminKey: opts.adminKey,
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
  return {
    ok: true,
    genRes,
    statusRes,
    ...(pairsRes ? { pairsRes } : {}),
    pairsSynced,
    ...(syncedPairCount !== undefined ? { syncedPairCount } : {}),
    ...(placeholderPairs !== undefined ? { placeholderPairs } : {}),
    ...(statusRes.ok ? { status: parseTournamentStatus(statusRes.data) } : {}),
    ...(pairs.length > 0 ? { pairs } : {}),
    tables,
    ...(flags !== undefined ? { flags } : {}),
    tableInvites,
    tablesEmpty: tables.length === 0,
    missingPairKeys,
    warnings,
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
        lower === 'seattoken' ||
        lower === 'newtoken' ||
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
 * Voert een beveiligde TD-beheeraanroep uit richting TournamentObject of TableObject.
 * Logt nooit tokens of X-Admin-Key naar de console.
 */
export async function tdAdminRequest({
  workerUrl,
  path,
  method,
  adminKey,
  body,
  fetchImpl = fetch,
}: TdAdminRequestOptions): Promise<TdAdminRequestResult> {
  if (!isGeldigeWorkerUrl(workerUrl)) {
    return { ok: false, status: null, data: null, errorCode: 'INVALID_URL' };
  }
  const key = adminKey.trim();
  if (!key) {
    return { ok: false, status: null, data: null, errorCode: 'MISSING_KEY' };
  }

  const base = workerUrl.trim().replace(/\/+$/, '');
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${base}${normalizedPath}`;

  const headers: Record<string, string> = {
    'X-Admin-Key': key,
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
  return {
    ...(typeof obj.title === 'string' ? { title: obj.title } : {}),
    ...(typeof obj.status === 'string' ? { status: obj.status } : {}),
    ...(typeof obj.currentRound === 'number' ? { currentRound: obj.currentRound } : {}),
    ...(typeof obj.totalRounds === 'number' ? { totalRounds: obj.totalRounds } : {}),
    ...(typeof obj.tableCount === 'number' ? { tableCount: obj.tableCount } : {}),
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
 * Afgebakend TD- en beheerdersoverzicht voor TournamentObject en TableObject.
 * Bewaart X-Admin-Key uitsluitend in componentstate en maskeert tokens in de ruwe respons.
 */
export function TdDashboard({
  initialWorkerUrl = '',
  initialTournamentId = '',
  initialPlayerBaseUrl,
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
  onExit,
}: TdDashboardProps): ReactElement {
  const { t, taal } = useTranslation();

  // X-Admin-Key en tokens uitsluitend in React-geheugen; nooit in storage, URL of console.
  const [workerUrl, setWorkerUrl] = useState<string>(
    () => initialWorkerUrl || getStoredPreferences().tdWorkerUrl || ''
  );
  const [tournamentId, setTournamentId] = useState<string>(initialTournamentId);
  const [playerBaseUrl, setPlayerBaseUrl] = useState<string>(
    () => initialPlayerBaseUrl ?? getDefaultPlayerBaseUrl()
  );
  const [adminKey, setAdminKey] = useState<string>('');

  const [tournaments, setTournaments] = useState<TdTournamentSummary[]>(initialTournaments);
  const [includeFinished, setIncludeFinished] = useState<boolean>(initialIncludeFinished);
  const [confirmingFinish, setConfirmingFinish] = useState<boolean>(initialConfirmingFinish);
  const [createTournamentId, setCreateTournamentId] = useState<string>('');
  const [createTournamentTitle, setCreateTournamentTitle] = useState<string>('');
  const [createTournamentRounds, setCreateTournamentRounds] = useState<string>('6');
  const [statusData, setStatusData] = useState<TournamentStatusSnapshot | null>(initialStatus);
  const [assignments, setAssignments] = useState<TdTableAssignment[]>(initialAssignments);
  const [activeInvites, setActiveInvites] = useState<TdTableInvites | null>(initialInvites);
  const [tableInvites, setTableInvites] = useState<TdTableInvites[]>(initialTableInvites);
  const [copiedInviteKey, setCopiedInviteKey] = useState<string | null>(null);
  const [pauseReason, setPauseReason] = useState<string>('');
  const [assignTableId, setAssignTableId] = useState<string>('');
  const [assignRound, setAssignRound] = useState<string>('1');
  const [assignSeatNames, setAssignSeatNames] = useState<Record<Seat, string>>({
    N: '',
    O: '',
    Z: '',
    W: '',
  });

  // Sessie 426: loopschema, parenlijst & rondegeneratie
  const [movementData, setMovementData] = useState<LoopschemaData>(
    () => initialMovement ?? converteerStandaardBewegingNaarLoopschema('mitchell', 4, 4)
  );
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

  useEffect(() => {
    return () => {
      setActiveInvites(null);
      setTableInvites([]);
      setReplacedToken(null);
    };
  }, []);

  const formatErrorText = useCallback(
    (res: TdAdminRequestResult): string => {
      switch (res.errorCode) {
        case 'INVALID_URL':
          return t('tdDashboard.foutOngeldigeUrl');
        case 'MISSING_KEY':
          return t('tdDashboard.foutSleutelOntbreekt');
        case 'BAD_REQUEST':
          return `${t('tdDashboard.fout400')}${res.errorMessage ? ` ${res.errorMessage}` : ''}`;
        case 'UNAUTHORIZED':
          return t('tdDashboard.fout401');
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
          adminKey,
          body,
        });
        setLastResponse(res.data ?? { status: res.status, errorCode: res.errorCode });
        if (!res.ok) {
          setFeedback({ type: 'error', text: formatErrorText(res) });
          return;
        }
        setFeedback({ type: 'ok', text: onSuccess(res.data) });
      } finally {
        setBusyAction(null);
      }
    },
    [adminKey, formatErrorText, workerUrl]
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
        adminKey,
      });
      setLastResponse(res.data ?? { status: res.status, errorCode: res.errorCode });
      if (!res.ok) {
        setFeedback({ type: 'error', text: formatErrorText(res) });
        return;
      }
      const list = parseTournamentsListResponse(res.data);
      setTournaments(list);
      setFeedback({ type: 'ok', text: t('tdDashboard.toernooienGeladen') });
    } finally {
      setBusyAction(null);
    }
  }, [adminKey, formatErrorText, includeFinished, t, workerUrl]);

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
        adminKey,
        tournamentId: tId,
        title,
        totalRounds: roundsNum,
        includeFinished,
      });
      setLastResponse(
        result.createRes.data ?? {
          status: result.createRes.status,
          errorCode: result.createRes.errorCode,
        }
      );
      if (!result.ok || !result.tournamentId || !result.tournament) {
        setFeedback({ type: 'error', text: formatErrorText(result.createRes) });
        return;
      }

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
      setStatusData({
        title: result.tournament.title,
        status: result.tournament.status,
        currentRound: result.tournament.currentRound,
        totalRounds: result.tournament.totalRounds,
        tableCount: 0,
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
      const finishRes = await tdAdminRequest({
        workerUrl,
        path: `/tournaments/${encodedTournamentId}/finish`,
        method: 'POST',
        adminKey,
        body: {},
      });
      setLastResponse(finishRes.data ?? { status: finishRes.status, errorCode: finishRes.errorCode });
      if (!finishRes.ok) {
        setFeedback({ type: 'error', text: formatErrorText(finishRes) });
        return;
      }
      setConfirmingFinish(false);
      setStatusData((prev) => ({ ...(prev ?? {}), status: 'finished' }));
      setTournaments((prev) => applyFinishedTournamentStatus(prev, trimmedTournamentId));

      // Ververs zowel de registry-lijst als de actuele toernooistatus
      const [listRes, statusRes] = await Promise.all([
        tdAdminRequest({
          workerUrl,
          path: buildTournamentsListPath(includeFinished),
          method: 'GET',
          adminKey,
        }),
        tdAdminRequest({
          workerUrl,
          path: `/tournaments/${encodedTournamentId}/status`,
          method: 'GET',
          adminKey,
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
        adminKey,
        tournamentId: trimmedTournamentId,
        movement: movementData,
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
        adminKey,
        tournamentId: trimmedTournamentId,
        round: roundNum,
        tablePrefix: options?.prefix ?? tablePrefix,
        initTables: options?.init ?? initTables,
        movement: movementData,
        localPairs: pairsDraft,
        taal,
      });
      setLastResponse(
        result.genRes.data ?? {
          status: result.genRes.status,
          errorCode: result.genRes.errorCode,
        }
      );
      setConfirmingNextRound(false);
      if (!result.ok) {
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

      const syncSuffix = result.pairsSynced
        ? ` · ${t('tdDashboard.parenAutoGesynctMelding')} ${result.syncedPairCount ?? 0}`
        : '';
      setFeedback({
        type: 'ok',
        text: `${t('tdDashboard.rondeGegenereerd')} ${roundNum} (${result.tables.length})${syncSuffix}`,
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
              {t('tdDashboard.subtitel')} · ♠ ♥ ♦ ♣
            </p>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto p-3 sm:p-5 space-y-4">
        {/* 1. Verbindings- & toernooibalk */}
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-[1.4fr_1fr_1fr_auto] gap-3 items-end">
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
                className="w-full px-3 py-1.5 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </label>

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

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1">
                <KeyRound className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                <span>{t('tdDashboard.adminKeyLabel')}</span>
              </span>
              <input
                type="password"
                data-testid="td-admin-key-input"
                value={adminKey}
                autoComplete="off"
                spellCheck={false}
                onChange={(e) => setAdminKey(e.target.value)}
                placeholder={t('tdDashboard.adminKeyPlaceholder')}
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
                      disabled={isBusy || statusData?.status === 'finished'}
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
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_1.4fr_90px_auto] gap-2 items-end">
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
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 pt-1 tabular-nums">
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
          <div className="border-t border-slate-200 dark:border-slate-800 pt-3">
            <TdLoopschemaPanel
              schema={movementData}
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

        {/* Tijdelijk paneel: uitnodigingslinks & QR-codes per stoel (Sessie 423) */}
        {activeInvites && Object.keys(activeInvites.invites).length > 0 && (() => {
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

        {/* Tijdelijk paneel: uitnodigingslinks & QR-codes per tafel uit tokensByTable */}
        {tableInvites.length > 0 && (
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

        {/* 4. Inklapbare laatste serverrespons (<details>) — tokens altijd gemaskeerd */}
        <details className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 shadow-sm">
          <summary className="text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer select-none">
            {t('tdDashboard.laatsteResponsTitel')}
          </summary>
          <pre
            data-testid="td-last-response-json"
            className="mt-2 p-3 rounded-lg bg-slate-950 text-slate-100 font-mono text-[11px] overflow-x-auto max-h-60"
          >
            {lastResponse !== null
              ? JSON.stringify(redactTdResponse(lastResponse), null, 2)
              : t('tdDashboard.geenResponsLabel')}
          </pre>
        </details>
      </main>
    </div>
  );
}
