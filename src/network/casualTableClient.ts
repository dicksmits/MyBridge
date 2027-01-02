import { getWorkerBaseUrl } from '../config/network';
import { roteerSpelerTegenKlok } from '../engine/rotation';
import type { ClubavondPaarOptie } from '../engine/tournament/clubavondReplay';
import { Kleur, Rang, type Kaart } from '../types/cards';
import { normaliseerTdWorkerUrl } from '../utils/playerPreferences';
import { formatCardCodeToBackend, normalizePbnBoardResult } from './liveTableState';
import type {
  CompletedBoardSummary,
  PbnBoard,
  PbnMeta,
  SeatInfo,
  SnapshotRobotMeta,
  TablePhase,
  Vulnerability,
} from './protocol';

export type CasualSeat = 'N' | 'O' | 'Z' | 'W';
export type CasualJoinRole = CasualSeat | 'spec';

export const CASUAL_SEATS: readonly CasualSeat[] = ['N', 'O', 'Z', 'W'] as const;

export interface CasualSeatState {
  name?: string;
  isRobot: boolean;
  occupied: boolean;
}

export type CasualSeatsMap = Record<CasualSeat, CasualSeatState>;

export interface CasualOpenTable {
  tableId: string;
  title: string;
  isOpen: boolean;
  managedByTournament?: boolean;
  boardNo: number;
  seats: CasualSeatsMap;
  updatedAt?: number;
}

export interface CasualTableDetail {
  tableId: string;
  title: string;
  isOpen: boolean;
  managedByTournament?: boolean;
  tournamentId?: string;
  boardNo: number;
  phase: string;
  seats: CasualSeatsMap;
}

export interface CreateCasualTablePayload {
  title: string;
  isOpen: boolean;
  startBoardNo: number;
  seats: { N: { name: string } };
}

export interface CasualTableTokens {
  N: string;
  O: string;
  Z: string;
  W: string;
  spec: string;
}

export interface JoinCasualTablePayload {
  name: string;
  seat?: CasualJoinRole;
  /** Optioneel toernooi-ID bij joinen van een toernooitafel (vrije tafels laten dit weg). */
  tournamentId?: string;
  /**
   * Optioneel deelnemerstoken voor toernooitafels. Wordt uitsluitend als HTTP-header
   * `X-Participant-Token` meegestuurd en nooit in de JSON-body gezet.
   */
  participantToken?: string;
}

export interface CasualRequestOptions {
  workerUrl?: string;
  fetchImpl?: typeof fetch;
  /** Optionele stoel-token voor beveiligde robot-routes (`X-Seat-Token`). */
  seatToken?: string;
  /** Optioneel deelnemerstoken voor toernooitafels (`X-Participant-Token`). */
  participantToken?: string;
  /** Optioneel TD-token voor beveiligde toernooi-spec joins (`X-TD-Token`). */
  tdToken?: string;
}

export type FetchOpenCasualTablesResult =
  | { ok: true; tables: CasualOpenTable[] }
  | { ok: false; status?: number; errorCode: string; errorMessage?: string };

export type CreateCasualTableResult =
  | {
      ok: true;
      tableId: string;
      tokens: CasualTableTokens;
      title: string;
      isOpen: boolean;
      boardNo: number;
    }
  | { ok: false; status?: number; errorCode: string; errorMessage?: string };

export type FetchCasualTableDetailResult =
  | { ok: true; table: CasualTableDetail }
  | { ok: false; status?: number; errorCode: string; errorMessage?: string };

export type JoinCasualTableResult =
  | {
      ok: true;
      tableId: string;
      seat: CasualJoinRole;
      token: string;
      title: string;
      isOpen: boolean;
      managedByTournament: boolean;
      boardNo: number;
      seats: CasualSeatsMap;
    }
  | { ok: false; status?: number; errorCode: string; errorMessage?: string };

export interface LiveSessionLaunchParams {
  serverUrl: string;
  tableId: string;
  token: string;
  seat: CasualJoinRole;
  name: string;
  tournamentId?: string;
  participantToken?: string;
  round?: number;
}

export const CASUAL_SEAT_TOKENS_STORAGE_KEY = 'mybridge_casual_seat_tokens';
export const CASUAL_SEAT_TOKEN_TTL_MS = 24 * 60 * 60 * 1000;

export interface StoredCasualSeatToken {
  seat: CasualSeat;
  token: string;
  name: string;
  updatedAt: number;
}

export type StoredCasualSeatTokensMap = Record<string, StoredCasualSeatToken>;

function getSafeLocalStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
    if (typeof localStorage !== 'undefined') {
      return localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function pruneCasualSeatTokens(
  rawMap: unknown,
  now: number
): { map: StoredCasualSeatTokensMap; changed: boolean } {
  const map: StoredCasualSeatTokensMap = {};
  let changed = false;
  if (!rawMap || typeof rawMap !== 'object' || Array.isArray(rawMap)) {
    return { map, changed: rawMap !== null && rawMap !== undefined };
  }
  const obj = rawMap as Record<string, unknown>;
  for (const [tableId, value] of Object.entries(obj)) {
    const cleanId = tableId.trim();
    if (!cleanId || !value || typeof value !== 'object' || Array.isArray(value)) {
      changed = true;
      continue;
    }
    const entry = value as Record<string, unknown>;
    const seat = entry.seat;
    const token = typeof entry.token === 'string' ? entry.token.trim() : '';
    const name = typeof entry.name === 'string' ? entry.name.trim() : '';
    const updatedAt =
      typeof entry.updatedAt === 'number' && Number.isFinite(entry.updatedAt)
        ? entry.updatedAt
        : null;
    if (!isCasualSeat(seat) || !token || updatedAt === null) {
      changed = true;
      continue;
    }
    if (now - updatedAt > CASUAL_SEAT_TOKEN_TTL_MS) {
      changed = true;
      continue;
    }
    map[cleanId] = { seat, token, name, updatedAt };
  }
  return { map, changed };
}

/**
 * Laadt opgeslagen stoeltokens uit localStorage en ruimt entries ouder dan 24 uur op.
 */
export function loadCasualSeatTokens(now: number = Date.now()): StoredCasualSeatTokensMap {
  const storage = getSafeLocalStorage();
  if (!storage) return {};
  try {
    const raw = storage.getItem(CASUAL_SEAT_TOKENS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    const { map, changed } = pruneCasualSeatTokens(parsed, now);
    if (changed) {
      if (Object.keys(map).length === 0) {
        storage.removeItem(CASUAL_SEAT_TOKENS_STORAGE_KEY);
      } else {
        storage.setItem(CASUAL_SEAT_TOKENS_STORAGE_KEY, JSON.stringify(map));
      }
    }
    return map;
  } catch {
    return {};
  }
}

/**
 * Bouwt een opslagsleutel voor stoeltokens; toernooi-tafels worden altijd
 * genamespaced op `tournamentId` zodat tafel-ID's nooit tussen toernooien botsen.
 */
export function buildCasualSeatTokenStorageKey(
  tableId: string,
  tournamentId?: string | null
): string {
  const cleanTableId = tableId.trim();
  const cleanTournamentId = typeof tournamentId === 'string' ? tournamentId.trim() : '';
  if (!cleanTableId) return '';
  return cleanTournamentId ? `${cleanTournamentId}::${cleanTableId}` : cleanTableId;
}

/**
 * Geeft het opgeslagen stoeltoken voor één tafel terug, of null als niet aanwezig/verlopen.
 */
export function getStoredCasualSeatToken(
  tableId: string,
  now: number = Date.now(),
  tournamentId?: string | null
): StoredCasualSeatToken | null {
  const storageKey = buildCasualSeatTokenStorageKey(tableId, tournamentId);
  if (!storageKey) return null;
  return loadCasualSeatTokens(now)[storageKey] ?? null;
}

/**
 * Slaat een stoeltoken per (tournamentId, tableId) op in localStorage en ruimt verlopen entries op.
 */
export function saveCasualSeatToken(
  tableId: string,
  entry: Omit<StoredCasualSeatToken, 'updatedAt'>,
  now: number = Date.now(),
  tournamentId?: string | null
): void {
  const storageKey = buildCasualSeatTokenStorageKey(tableId, tournamentId);
  const cleanToken = entry.token.trim();
  if (!storageKey || !cleanToken || !isCasualSeat(entry.seat)) return;
  const storage = getSafeLocalStorage();
  if (!storage) return;
  try {
    const current = loadCasualSeatTokens(now);
    current[storageKey] = {
      seat: entry.seat,
      token: cleanToken,
      name: entry.name.trim(),
      updatedAt: now,
    };
    storage.setItem(CASUAL_SEAT_TOKENS_STORAGE_KEY, JSON.stringify(current));
  } catch {
    // Negeer storage-quota of sandbox-fouten.
  }
}

/**
 * Verwijdert het opgeslagen stoeltoken voor één specifieke (tournamentId, tableId)-combinatie.
 */
export function removeCasualSeatToken(tableId: string, tournamentId?: string | null): void {
  const storageKey = buildCasualSeatTokenStorageKey(tableId, tournamentId);
  if (!storageKey) return;
  const storage = getSafeLocalStorage();
  if (!storage) return;
  try {
    const raw = storage.getItem(CASUAL_SEAT_TOKENS_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as unknown;
    const { map } = pruneCasualSeatTokens(parsed, Date.now());
    if (!(storageKey in map)) return;
    delete map[storageKey];
    if (Object.keys(map).length === 0) {
      storage.removeItem(CASUAL_SEAT_TOKENS_STORAGE_KEY);
    } else {
      storage.setItem(CASUAL_SEAT_TOKENS_STORAGE_KEY, JSON.stringify(map));
    }
  } catch {
    // Negeer storage-fouten.
  }
}

/**
 * Centrale Worker-URL-resolver via `src/config/network.ts`:
 * 1. Expliciete override (argument)
 * 2. `getWorkerBaseUrl()` (`?worker=` -> localStorage `mybridge_tables_worker_url` -> `VITE_TABLES_WORKER_URL` -> default)
 */
export function resolveWorkerUrl(explicitUrl?: string): string {
  if (explicitUrl !== undefined) {
    return normaliseerTdWorkerUrl(explicitUrl);
  }
  return getWorkerBaseUrl();
}

/** Alias voor bestaande casual-tafel-imports. */
export const resolveCasualWorkerUrl = resolveWorkerUrl;

/**
 * Bepaalt de origin voor deelbare tafellinks:
 * VITE_PUBLIC_APP_URL (zonder trailing slash) -> fallbackOrigin / window.location.origin.
 */
export function resolveCasualShareOrigin(fallbackOrigin?: string): string {
  const publicAppUrl = (import.meta.env.VITE_PUBLIC_APP_URL ?? '').trim().replace(/\/+$/, '');
  if (publicAppUrl) {
    return publicAppUrl;
  }
  if (fallbackOrigin !== undefined) {
    return fallbackOrigin.trim().replace(/\/+$/, '');
  }
  return typeof window !== 'undefined' ? window.location.origin.trim().replace(/\/+$/, '') : '';
}

/**
 * Bouwt de deelbare tafellink in het formaat `${origin}/?table=${tableId}`.
 */
export function buildCasualShareLink(origin: string, tableId: string): string {
  const cleanOrigin = origin.trim().replace(/\/+$/, '');
  return `${cleanOrigin}/?table=${encodeURIComponent(tableId.trim())}`;
}

/**
 * Bouwt de veilige URL-hash waarmee LiveBridgeTable direct de WebSocket opent.
 */
export function buildLiveSessionHash(params: LiveSessionLaunchParams): string {
  const hashParams = new URLSearchParams();
  if (params.serverUrl.trim()) {
    hashParams.set('server', params.serverUrl.trim());
  }
  hashParams.set('table', params.tableId.trim());
  hashParams.set('token', params.token.trim());
  hashParams.set('role', params.seat);
  if (params.name.trim()) {
    hashParams.set('name', params.name.trim());
  }
  if (params.tournamentId?.trim()) {
    hashParams.set('tournament', params.tournamentId.trim());
  }
  return `#${hashParams.toString()}`;
}

/**
 * Geeft de eerste vrije stoel terug in vaste volgorde (N, O, Z, W), of null als de tafel vol is.
 */
export function getFirstFreeCasualSeat(seats: CasualSeatsMap): CasualSeat | null {
  for (const seat of CASUAL_SEATS) {
    if (!seats[seat].occupied) {
      return seat;
    }
  }
  return null;
}

/**
 * Formatteert een stoelletter volgens de actieve taal (NL: N/O/Z/W, EN: N/E/S/W, FR: N/E/S/O).
 */
export function formatCasualSeatLabel(seat: CasualSeat, lang: 'nl' | 'en' | 'fr' = 'nl'): string {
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

function isCasualSeat(val: unknown): val is CasualSeat {
  return val === 'N' || val === 'O' || val === 'Z' || val === 'W';
}

function parseSeatState(raw: unknown): CasualSeatState {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { isRobot: false, occupied: false };
  }
  const obj = raw as Record<string, unknown>;
  const name = typeof obj.name === 'string' && obj.name.trim() ? obj.name.trim() : undefined;
  return {
    ...(name ? { name } : {}),
    isRobot: obj.isRobot === true,
    occupied: obj.occupied === true,
  };
}

function parseSeatsMap(raw: unknown): CasualSeatsMap {
  const obj =
    raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  return {
    N: parseSeatState(obj.N),
    O: parseSeatState(obj.O),
    Z: parseSeatState(obj.Z),
    W: parseSeatState(obj.W),
  };
}

function extractErrorInfo(rawBody: unknown, status: number): {
  errorCode: string;
  errorMessage?: string;
} {
  if (rawBody && typeof rawBody === 'object' && !Array.isArray(rawBody)) {
    const obj = rawBody as Record<string, unknown>;
    const code =
      typeof obj.error === 'string' && obj.error.trim()
        ? obj.error.trim()
        : typeof obj.code === 'string' && obj.code.trim()
          ? obj.code.trim()
          : status === 404
            ? 'TABLE_NOT_FOUND'
            : status === 403
              ? 'FORBIDDEN'
              : status === 401
                ? 'UNAUTHORIZED'
                : `HTTP_${status}`;
    const message =
      typeof obj.message === 'string' && obj.message.trim() ? obj.message.trim() : undefined;
    return { errorCode: code, ...(message ? { errorMessage: message } : {}) };
  }
  return {
    errorCode:
      status === 404
        ? 'TABLE_NOT_FOUND'
        : status === 403
          ? 'FORBIDDEN'
          : status === 401
            ? 'UNAUTHORIZED'
            : `HTTP_${status}`,
    ...(typeof rawBody === 'string' && rawBody.trim() ? { errorMessage: rawBody.trim() } : {}),
  };
}

async function readJsonOrText(res: Response): Promise<unknown> {
  const contentType = res.headers.get('content-type') ?? '';
  if (contentType.includes('application/json')) {
    return res.json().catch(() => null);
  }
  const text = await res.text().catch(() => '');
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function getFetcher(opts?: CasualRequestOptions): typeof fetch | undefined {
  return opts?.fetchImpl ?? (typeof fetch === 'function' ? fetch : undefined);
}

/**
 * 1. Haalt alle openbare 4-persoonstafels op (GET /tables/open).
 */
export async function fetchOpenCasualTables(
  opts?: CasualRequestOptions
): Promise<FetchOpenCasualTablesResult> {
  const base = resolveCasualWorkerUrl(opts?.workerUrl);
  if (!base) {
    return { ok: false, errorCode: 'INVALID_URL' };
  }
  const fetcher = getFetcher(opts);
  if (!fetcher) {
    return { ok: false, errorCode: 'NO_FETCH' };
  }
  try {
    const res = await fetcher(`${base}/tables/open`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    const rawBody = await readJsonOrText(res);
    if (!res.ok) {
      return { ok: false, status: res.status, ...extractErrorInfo(rawBody, res.status) };
    }
    const obj =
      rawBody && typeof rawBody === 'object' && !Array.isArray(rawBody)
        ? (rawBody as Record<string, unknown>)
        : null;
    if (!obj || obj.ok !== true || !Array.isArray(obj.tables)) {
      return { ok: false, status: res.status, errorCode: 'INVALID_RESPONSE' };
    }
    const tables: CasualOpenTable[] = [];
    for (const item of obj.tables) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
      const t = item as Record<string, unknown>;
      const tableId = typeof t.tableId === 'string' ? t.tableId.trim() : '';
      if (!tableId) continue;
      const title = typeof t.title === 'string' && t.title.trim() ? t.title.trim() : tableId;
      const boardNo =
        typeof t.boardNo === 'number' && Number.isInteger(t.boardNo) && t.boardNo >= 1
          ? t.boardNo
          : 1;
      const updatedAt =
        typeof t.updatedAt === 'number' && Number.isFinite(t.updatedAt) ? t.updatedAt : undefined;
      tables.push({
        tableId,
        title,
        isOpen: t.isOpen !== false,
        managedByTournament: t.managedByTournament === true,
        boardNo,
        seats: parseSeatsMap(t.seats),
        ...(updatedAt !== undefined ? { updatedAt } : {}),
      });
    }
    return { ok: true, tables };
  } catch (err) {
    return {
      ok: false,
      errorCode: 'NETWORK_ERROR',
      errorMessage: err instanceof Error ? err.message : undefined,
    };
  }
}

/**
 * 2. Maakt een nieuwe spontane 4-persoonstafel aan (POST /tables/casual).
 */
export async function createCasualTable(
  payload: CreateCasualTablePayload,
  opts?: CasualRequestOptions
): Promise<CreateCasualTableResult> {
  const base = resolveCasualWorkerUrl(opts?.workerUrl);
  if (!base) {
    return { ok: false, errorCode: 'INVALID_URL' };
  }
  const cleanTitle = payload.title.trim().slice(0, 60);
  const cleanHostName = payload.seats.N.name.trim();
  if (!cleanTitle) {
    return { ok: false, errorCode: 'MISSING_TITLE' };
  }
  if (!cleanHostName) {
    return { ok: false, errorCode: 'MISSING_NAME' };
  }
  const startBoardNo =
    Number.isInteger(payload.startBoardNo) && payload.startBoardNo >= 1
      ? payload.startBoardNo
      : 1;
  const fetcher = getFetcher(opts);
  if (!fetcher) {
    return { ok: false, errorCode: 'NO_FETCH' };
  }
  const body: CreateCasualTablePayload = {
    title: cleanTitle,
    isOpen: payload.isOpen,
    startBoardNo,
    seats: { N: { name: cleanHostName } },
  };
  try {
    const res = await fetcher(`${base}/tables/casual`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(body),
    });
    const rawBody = await readJsonOrText(res);
    if (!res.ok) {
      return { ok: false, status: res.status, ...extractErrorInfo(rawBody, res.status) };
    }
    const obj =
      rawBody && typeof rawBody === 'object' && !Array.isArray(rawBody)
        ? (rawBody as Record<string, unknown>)
        : null;
    const rawTokens =
      obj?.tokens && typeof obj.tokens === 'object' && !Array.isArray(obj.tokens)
        ? (obj.tokens as Record<string, unknown>)
        : null;
    const tableId = typeof obj?.tableId === 'string' ? obj.tableId.trim() : '';
    const tokenN = typeof rawTokens?.N === 'string' ? rawTokens.N.trim() : '';
    if (!obj || obj.ok !== true || !tableId || !rawTokens || !tokenN) {
      return { ok: false, status: res.status, errorCode: 'INVALID_RESPONSE' };
    }
    saveCasualSeatToken(tableId, { seat: 'N', token: tokenN, name: cleanHostName });
    return {
      ok: true,
      tableId,
      tokens: {
        N: tokenN,
        O: typeof rawTokens.O === 'string' ? rawTokens.O.trim() : '',
        Z: typeof rawTokens.Z === 'string' ? rawTokens.Z.trim() : '',
        W: typeof rawTokens.W === 'string' ? rawTokens.W.trim() : '',
        spec: typeof rawTokens.spec === 'string' ? rawTokens.spec.trim() : '',
      },
      title: typeof obj.title === 'string' && obj.title.trim() ? obj.title.trim() : cleanTitle,
      isOpen: obj.isOpen !== false,
      boardNo:
        typeof obj.boardNo === 'number' && Number.isInteger(obj.boardNo) && obj.boardNo >= 1
          ? obj.boardNo
          : startBoardNo,
    };
  } catch (err) {
    return {
      ok: false,
      errorCode: 'NETWORK_ERROR',
      errorMessage: err instanceof Error ? err.message : undefined,
    };
  }
}

/**
 * 3a. Haalt de publieke tafelstatus op zonder stoeltokens (GET /tables/:tableId).
 */
export async function fetchCasualTableDetail(
  tableId: string,
  opts?: CasualRequestOptions
): Promise<FetchCasualTableDetailResult> {
  const base = resolveCasualWorkerUrl(opts?.workerUrl);
  if (!base) {
    return { ok: false, errorCode: 'INVALID_URL' };
  }
  const cleanId = tableId.trim();
  if (!cleanId) {
    return { ok: false, errorCode: 'TABLE_NOT_FOUND' };
  }
  const fetcher = getFetcher(opts);
  if (!fetcher) {
    return { ok: false, errorCode: 'NO_FETCH' };
  }
  try {
    const res = await fetcher(`${base}/tables/${encodeURIComponent(cleanId)}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    const rawBody = await readJsonOrText(res);
    if (!res.ok) {
      const errInfo = extractErrorInfo(rawBody, res.status);
      if (res.status === 404 || errInfo.errorCode === 'TABLE_NOT_FOUND') {
        removeCasualSeatToken(cleanId);
      }
      return { ok: false, status: res.status, ...errInfo };
    }
    const obj =
      rawBody && typeof rawBody === 'object' && !Array.isArray(rawBody)
        ? (rawBody as Record<string, unknown>)
        : null;
    if (!obj || obj.ok !== true) {
      return { ok: false, status: res.status, errorCode: 'INVALID_RESPONSE' };
    }
    const resolvedId = typeof obj.tableId === 'string' && obj.tableId.trim() ? obj.tableId.trim() : cleanId;
    const resolvedTournamentId =
      typeof obj.tournamentId === 'string' && obj.tournamentId.trim()
        ? obj.tournamentId.trim()
        : undefined;
    return {
      ok: true,
      table: {
        tableId: resolvedId,
        title: typeof obj.title === 'string' && obj.title.trim() ? obj.title.trim() : resolvedId,
        isOpen: obj.isOpen !== false,
        managedByTournament: obj.managedByTournament === true,
        ...(resolvedTournamentId ? { tournamentId: resolvedTournamentId } : {}),
        boardNo:
          typeof obj.boardNo === 'number' && Number.isInteger(obj.boardNo) && obj.boardNo >= 1
            ? obj.boardNo
            : 1,
        phase: typeof obj.phase === 'string' && obj.phase.trim() ? obj.phase.trim() : 'WAITING_FOR_PLAYERS',
        seats: parseSeatsMap(obj.seats),
      },
    };
  } catch (err) {
    return {
      ok: false,
      errorCode: 'NETWORK_ERROR',
      errorMessage: err instanceof Error ? err.message : undefined,
    };
  }
}

function inferTournamentIdFromTableId(tableId: string): string {
  const clean = tableId.trim();
  const match = clean.match(/^(.+)-T\d+$/i);
  return match ? match[1].trim() : '';
}

function resolveFallbackTournamentParticipantToken(tournamentId: string): string {
  const cleanTournamentId = tournamentId.trim();
  if (!cleanTournamentId) return '';
  try {
    const storage = getSafeLocalStorage();
    const raw = storage?.getItem('mybridge_online_tournament_participant_tokens');
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const stored = (parsed as Record<string, unknown>)[cleanTournamentId];
        if (typeof stored === 'string' && stored.trim()) {
          return stored.trim();
        }
      }
    }
  } catch {
    // Opslag kan geblokkeerd zijn in private browsing / sandbox iframe
  }
  if (typeof window === 'undefined') return '';
  try {
    if (window.location?.search) {
      const params = new URLSearchParams(window.location.search);
      const urlTid = (params.get('onlineTournament') ?? params.get('tournament') ?? '').trim();
      const urlTok = (params.get('playerToken') ?? params.get('token') ?? '').trim();
      if (urlTid === cleanTournamentId && urlTok) {
        return urlTok;
      }
    }
    if (window.location?.hash) {
      const rawHash = window.location.hash.replace(/^#/, '');
      const queryPart = rawHash.includes('?') ? rawHash.slice(rawHash.indexOf('?') + 1) : rawHash;
      const hashParams = new URLSearchParams(queryPart);
      const hashTid = (hashParams.get('tournament') ?? hashParams.get('tournamentId') ?? '').trim();
      const hashTok = (hashParams.get('playerToken') ?? '').trim();
      if (hashTid === cleanTournamentId && hashTok) {
        return hashTok;
      }
    }
  } catch {
    // Geen geldige URL-context
  }
  return '';
}

/**
 * 3b. Neemt een stoel in aan een bestaande tafel (POST /tables/:tableId/join).
 * Laat `seat` weg om de server automatisch de eerste vrije stoel te laten kiezen.
 */
export async function joinCasualTable(
  tableId: string,
  payload: JoinCasualTablePayload,
  opts?: CasualRequestOptions
): Promise<JoinCasualTableResult> {
  const base = resolveCasualWorkerUrl(opts?.workerUrl);
  if (!base) {
    return { ok: false, errorCode: 'INVALID_URL' };
  }
  const cleanId = tableId.trim();
  const cleanName = payload.name.trim();
  if (!cleanId) {
    return { ok: false, errorCode: 'TABLE_NOT_FOUND' };
  }
  if (!cleanName) {
    return { ok: false, errorCode: 'MISSING_NAME' };
  }
  const fetcher = getFetcher(opts);
  if (!fetcher) {
    return { ok: false, errorCode: 'NO_FETCH' };
  }
  const cleanTournamentId = payload.tournamentId?.trim() ?? '';
  const effectiveTournamentId = cleanTournamentId || inferTournamentIdFromTableId(cleanId);
  const body: { name: string; seat?: CasualJoinRole; tournamentId?: string } = {
    name: cleanName,
    ...(payload.seat ? { seat: payload.seat } : {}),
    ...(cleanTournamentId ? { tournamentId: cleanTournamentId } : {}),
  };
  const cleanParticipantToken =
    opts?.participantToken?.trim() ||
    payload.participantToken?.trim() ||
    (effectiveTournamentId ? resolveFallbackTournamentParticipantToken(effectiveTournamentId) : '');
  const cleanTdToken = opts?.tdToken?.trim() ?? '';
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    ...(cleanParticipantToken ? { 'X-Participant-Token': cleanParticipantToken } : {}),
    ...(cleanTdToken ? { 'X-TD-Token': cleanTdToken } : {}),
  };
  try {
    const res = await fetcher(`${base}/tables/${encodeURIComponent(cleanId)}/join`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });
    const rawBody = await readJsonOrText(res);
    if (!res.ok) {
      const errInfo = extractErrorInfo(rawBody, res.status);
      if (errInfo.errorCode === 'TOURNAMENT_ID_MISMATCH') {
        removeCasualSeatToken(cleanId, effectiveTournamentId);
      }
      // Herstel sessie via GET /tables/:tableId/info bij 409 wanneer er al een geldig ptk_-token aanwezig is.
      if (
        res.status === 409 &&
        cleanParticipantToken &&
        cleanParticipantToken.startsWith('ptk_')
      ) {
        try {
          const infoRes = await fetcher(`${base}/tables/${encodeURIComponent(cleanId)}/info`, {
            method: 'GET',
            headers: {
              Accept: 'application/json',
              'X-Participant-Token': cleanParticipantToken,
            },
          });
          if (infoRes.ok) {
            const rawInfo = await readJsonOrText(infoRes);
            const infoObj =
              rawInfo && typeof rawInfo === 'object' && !Array.isArray(rawInfo)
                ? (rawInfo as Record<string, unknown>)
                : null;
            if (infoObj && infoObj.ok !== false) {
              const infoTableId =
                typeof infoObj.tableId === 'string' && infoObj.tableId.trim()
                  ? infoObj.tableId.trim()
                  : cleanId;
              const serverSeat = isCasualSeat(infoObj.seat) ? infoObj.seat : undefined;
              const serverToken =
                typeof infoObj.token === 'string' && infoObj.token.trim()
                  ? infoObj.token.trim()
                  : typeof infoObj.seatToken === 'string' && infoObj.seatToken.trim()
                    ? infoObj.seatToken.trim()
                    : '';
              const stored =
                getStoredCasualSeatToken(infoTableId, Date.now(), effectiveTournamentId) ??
                getStoredCasualSeatToken(cleanId, Date.now(), effectiveTournamentId);
              const requestedSeat =
                payload.seat && isCasualSeat(payload.seat) ? payload.seat : undefined;
              const recoveredSeat = serverSeat ?? stored?.seat ?? requestedSeat;
              const matchesStoredSeat =
                !requestedSeat || !stored?.seat || stored.seat === requestedSeat;
              const recoveredToken = serverToken || (matchesStoredSeat ? (stored?.token ?? '') : '');
              if (recoveredSeat && recoveredToken) {
                if (serverToken) {
                  saveCasualSeatToken(
                    infoTableId,
                    { seat: recoveredSeat, token: recoveredToken, name: cleanName },
                    Date.now(),
                    effectiveTournamentId
                  );
                }
                return {
                  ok: true,
                  tableId: infoTableId,
                  seat: recoveredSeat,
                  token: recoveredToken,
                  title:
                    typeof infoObj.title === 'string' && infoObj.title.trim()
                      ? infoObj.title.trim()
                      : infoTableId,
                  isOpen: infoObj.isOpen !== false,
                  managedByTournament: infoObj.managedByTournament !== false,
                  boardNo:
                    typeof infoObj.boardNo === 'number' &&
                    Number.isInteger(infoObj.boardNo) &&
                    infoObj.boardNo >= 1
                      ? infoObj.boardNo
                      : 1,
                  seats: parseSeatsMap(infoObj.seats),
                };
              }
            }
          }
        } catch {
          // Laat de oorspronkelijke 409-foutmelding staan als herstel niet lukt.
        }
      }
      return { ok: false, status: res.status, ...errInfo };
    }
    const obj =
      rawBody && typeof rawBody === 'object' && !Array.isArray(rawBody)
        ? (rawBody as Record<string, unknown>)
        : null;
    const seat = obj?.seat;
    const isValidRole = isCasualSeat(seat) || seat === 'spec';
    const token = typeof obj?.token === 'string' ? obj.token.trim() : '';
    if (!obj || obj.ok !== true || !isValidRole || !token) {
      return { ok: false, status: res.status, errorCode: 'INVALID_RESPONSE' };
    }
    if (payload.seat === 'spec' && seat !== 'spec') {
      return { ok: false, status: res.status, errorCode: 'SPECTATOR_SEAT_ASSIGNED' };
    }
    const resolvedId = typeof obj.tableId === 'string' && obj.tableId.trim() ? obj.tableId.trim() : cleanId;
    if (seat !== 'spec') {
      saveCasualSeatToken(resolvedId, { seat, token, name: cleanName }, Date.now(), cleanTournamentId);
    }
    return {
      ok: true,
      tableId: resolvedId,
      seat,
      token,
      title: typeof obj.title === 'string' && obj.title.trim() ? obj.title.trim() : resolvedId,
      isOpen: obj.isOpen !== false,
      managedByTournament: obj.managedByTournament === true,
      boardNo:
        typeof obj.boardNo === 'number' && Number.isInteger(obj.boardNo) && obj.boardNo >= 1
          ? obj.boardNo
          : 1,
      seats: parseSeatsMap(obj.seats),
    };
  } catch (err) {
    return {
      ok: false,
      errorCode: 'NETWORK_ERROR',
      errorMessage: err instanceof Error ? err.message : undefined,
    };
  }
}

export interface LiveTableInfoSnapshot {
  tableId: string;
  isOpen?: boolean;
  managedByTournament?: boolean;
  boardNo?: number;
  phase?: TablePhase;
  seats: SeatInfo[];
  robotMeta?: SnapshotRobotMeta | null;
}

export type FetchLiveTableInfoResult =
  | { ok: true; info: LiveTableInfoSnapshot }
  | { ok: false; status?: number; errorCode: string; errorMessage?: string };

export interface TableVisibilityUpdatePayload {
  tableId: string;
  isOpen: boolean;
  managedByTournament: boolean;
  seats?: SeatInfo[];
}

export type UpdateTableVisibilityResult =
  | { ok: true; update: TableVisibilityUpdatePayload }
  | { ok: false; status?: number; errorCode: string; errorMessage?: string };

export interface RobotSeatUpdateResultPayload {
  seat: CasualSeat;
  isRobot: boolean;
  name?: string;
  boardNo?: number;
  robotMeta?: SnapshotRobotMeta | null;
}

export type RobotSeatUpdateResult =
  | { ok: true; update: RobotSeatUpdateResultPayload }
  | { ok: false; status?: number; errorCode: string; errorMessage?: string };

function parseRobotMeta(raw: unknown): SnapshotRobotMeta | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const rawExecutors =
    obj.executors && typeof obj.executors === 'object' && !Array.isArray(obj.executors)
      ? (obj.executors as Record<string, unknown>)
      : {};
  const executors: Partial<Record<CasualSeat, CasualSeat>> = {};
  for (const seat of CASUAL_SEATS) {
    const val = rawExecutors[seat];
    if (isCasualSeat(val)) {
      executors[seat] = val;
    }
  }
  const epoch =
    typeof obj.epoch === 'number' && Number.isFinite(obj.epoch) ? obj.epoch : 0;
  return { executors, epoch };
}

function parseSeatInfoList(raw: unknown): SeatInfo[] {
  if (Array.isArray(raw)) {
    const map = new Map<CasualSeat, SeatInfo>();
    for (const seat of CASUAL_SEATS) {
      map.set(seat, { seat, connected: false, isRobot: false });
    }
    for (const item of raw) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
      const obj = item as Record<string, unknown>;
      if (!isCasualSeat(obj.seat)) continue;
      const name = typeof obj.name === 'string' && obj.name.trim() ? obj.name.trim() : undefined;
      map.set(obj.seat, {
        seat: obj.seat,
        connected: obj.connected === true,
        isRobot: obj.isRobot === true,
        ...(name ? { name } : {}),
      });
    }
    return CASUAL_SEATS.map((seat) => map.get(seat)!);
  }

  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    return CASUAL_SEATS.map((seat) => {
      const entry =
        obj[seat] && typeof obj[seat] === 'object' && !Array.isArray(obj[seat])
          ? (obj[seat] as Record<string, unknown>)
          : {};
      const name = typeof entry.name === 'string' && entry.name.trim() ? entry.name.trim() : undefined;
      const connected =
        typeof entry.connected === 'boolean'
          ? entry.connected
          : entry.occupied === true;
      return {
        seat,
        connected,
        isRobot: entry.isRobot === true,
        ...(name ? { name } : {}),
      };
    });
  }

  return CASUAL_SEATS.map((seat) => ({ seat, connected: false, isRobot: false }));
}

/**
 * 4. Haalt actuele tafelstatus op voor live tafels (GET /tables/:tableId/info).
 */
export async function fetchLiveTableInfo(
  tableId: string,
  opts?: CasualRequestOptions
): Promise<FetchLiveTableInfoResult> {
  const base = resolveWorkerUrl(opts?.workerUrl);
  if (!base) {
    return { ok: false, errorCode: 'INVALID_URL' };
  }
  const cleanId = tableId.trim();
  if (!cleanId) {
    return { ok: false, errorCode: 'TABLE_NOT_FOUND' };
  }
  const fetcher = getFetcher(opts);
  if (!fetcher) {
    return { ok: false, errorCode: 'NO_FETCH' };
  }
  try {
    const inferredTid = inferTournamentIdFromTableId(cleanId);
    const cleanParticipantToken =
      opts?.participantToken?.trim() ||
      (inferredTid ? resolveFallbackTournamentParticipantToken(inferredTid) : '');
    const res = await fetcher(`${base}/tables/${encodeURIComponent(cleanId)}/info`, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        ...(cleanParticipantToken ? { 'X-Participant-Token': cleanParticipantToken } : {}),
      },
    });
    const rawBody = await readJsonOrText(res);
    if (!res.ok) {
      return { ok: false, status: res.status, ...extractErrorInfo(rawBody, res.status) };
    }
    const obj =
      rawBody && typeof rawBody === 'object' && !Array.isArray(rawBody)
        ? (rawBody as Record<string, unknown>)
        : null;
    if (!obj || obj.ok === false) {
      return { ok: false, status: res.status, errorCode: 'INVALID_RESPONSE' };
    }
    const boardNo =
      typeof obj.boardNo === 'number' && Number.isInteger(obj.boardNo) && obj.boardNo >= 1
        ? obj.boardNo
        : undefined;
    const phase =
      typeof obj.phase === 'string' && obj.phase.trim()
        ? (obj.phase.trim() as TablePhase)
        : undefined;
    const robotMeta = obj.robotMeta !== undefined ? parseRobotMeta(obj.robotMeta) : undefined;
    const isOpen = typeof obj.isOpen === 'boolean' ? obj.isOpen : undefined;
    const managedByTournament =
      typeof obj.managedByTournament === 'boolean' ? obj.managedByTournament : undefined;
    return {
      ok: true,
      info: {
        tableId: typeof obj.tableId === 'string' && obj.tableId.trim() ? obj.tableId.trim() : cleanId,
        ...(isOpen !== undefined ? { isOpen } : {}),
        ...(managedByTournament !== undefined ? { managedByTournament } : {}),
        ...(boardNo !== undefined ? { boardNo } : {}),
        ...(phase !== undefined ? { phase } : {}),
        seats: parseSeatInfoList(obj.seats),
        ...(robotMeta !== undefined ? { robotMeta } : {}),
      },
    };
  } catch (err) {
    return {
      ok: false,
      errorCode: 'NETWORK_ERROR',
      errorMessage: err instanceof Error ? err.message : undefined,
    };
  }
}

/**
 * 5a. Plaatst een robot op een vrije stoel (POST /tables/:tableId/seats/:seat/robot).
 */
export async function addCasualSeatRobot(
  tableId: string,
  seat: CasualSeat,
  name?: string,
  opts?: CasualRequestOptions
): Promise<RobotSeatUpdateResult> {
  const base = resolveWorkerUrl(opts?.workerUrl);
  if (!base) {
    return { ok: false, errorCode: 'INVALID_URL' };
  }
  const cleanId = tableId.trim();
  if (!cleanId) {
    return { ok: false, errorCode: 'TABLE_NOT_FOUND' };
  }
  const fetcher = getFetcher(opts);
  if (!fetcher) {
    return { ok: false, errorCode: 'NO_FETCH' };
  }
  const botName = (name ?? '').trim() || `Bot ${seat}`;
  const seatToken = opts?.seatToken?.trim() ?? '';
  if (!seatToken) {
    return { ok: false, status: 401, errorCode: 'UNAUTHORIZED' };
  }
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    'X-Seat-Token': seatToken,
  };
  try {
    const res = await fetcher(
      `${base}/tables/${encodeURIComponent(cleanId)}/seats/${seat}/robot`,
      {
        method: 'POST',
        headers,
        body: JSON.stringify({ name: botName }),
      }
    );
    const rawBody = await readJsonOrText(res);
    if (!res.ok) {
      return { ok: false, status: res.status, ...extractErrorInfo(rawBody, res.status) };
    }
    const obj =
      rawBody && typeof rawBody === 'object' && !Array.isArray(rawBody)
        ? (rawBody as Record<string, unknown>)
        : null;
    if (!obj || obj.ok === false) {
      return { ok: false, status: res.status, errorCode: 'INVALID_RESPONSE' };
    }
    const resolvedSeat = isCasualSeat(obj.seat) ? obj.seat : seat;
    const resolvedName =
      typeof obj.name === 'string' && obj.name.trim() ? obj.name.trim() : botName;
    const boardNo =
      typeof obj.boardNo === 'number' && Number.isInteger(obj.boardNo) && obj.boardNo >= 1
        ? obj.boardNo
        : undefined;
    const robotMeta = obj.robotMeta !== undefined ? parseRobotMeta(obj.robotMeta) : undefined;
    return {
      ok: true,
      update: {
        seat: resolvedSeat,
        isRobot: obj.isRobot !== false,
        name: resolvedName,
        ...(boardNo !== undefined ? { boardNo } : {}),
        ...(robotMeta !== undefined ? { robotMeta } : {}),
      },
    };
  } catch (err) {
    return {
      ok: false,
      errorCode: 'NETWORK_ERROR',
      errorMessage: err instanceof Error ? err.message : undefined,
    };
  }
}

/**
 * 5b. Verwijdert een robot van een stoel (DELETE /tables/:tableId/seats/:seat/robot).
 */
export async function removeCasualSeatRobot(
  tableId: string,
  seat: CasualSeat,
  opts?: CasualRequestOptions
): Promise<RobotSeatUpdateResult> {
  const base = resolveWorkerUrl(opts?.workerUrl);
  if (!base) {
    return { ok: false, errorCode: 'INVALID_URL' };
  }
  const cleanId = tableId.trim();
  if (!cleanId) {
    return { ok: false, errorCode: 'TABLE_NOT_FOUND' };
  }
  const fetcher = getFetcher(opts);
  if (!fetcher) {
    return { ok: false, errorCode: 'NO_FETCH' };
  }
  const seatToken = opts?.seatToken?.trim() ?? '';
  if (!seatToken) {
    return { ok: false, status: 401, errorCode: 'UNAUTHORIZED' };
  }
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'X-Seat-Token': seatToken,
  };
  try {
    const res = await fetcher(
      `${base}/tables/${encodeURIComponent(cleanId)}/seats/${seat}/robot`,
      {
        method: 'DELETE',
        headers,
      }
    );
    const rawBody = await readJsonOrText(res);
    if (!res.ok) {
      return { ok: false, status: res.status, ...extractErrorInfo(rawBody, res.status) };
    }
    const obj =
      rawBody && typeof rawBody === 'object' && !Array.isArray(rawBody)
        ? (rawBody as Record<string, unknown>)
        : null;
    if (!obj || obj.ok === false) {
      return { ok: false, status: res.status, errorCode: 'INVALID_RESPONSE' };
    }
    const resolvedSeat = isCasualSeat(obj.seat) ? obj.seat : seat;
    const boardNo =
      typeof obj.boardNo === 'number' && Number.isInteger(obj.boardNo) && obj.boardNo >= 1
        ? obj.boardNo
        : undefined;
    const robotMeta = obj.robotMeta !== undefined ? parseRobotMeta(obj.robotMeta) : undefined;
    return {
      ok: true,
      update: {
        seat: resolvedSeat,
        isRobot: obj.isRobot === true,
        ...(boardNo !== undefined ? { boardNo } : {}),
        ...(robotMeta !== undefined ? { robotMeta } : {}),
      },
    };
  } catch (err) {
    return {
      ok: false,
      errorCode: 'NETWORK_ERROR',
      errorMessage: err instanceof Error ? err.message : undefined,
    };
  }
}

/**
 * 6. Wijzigt Open/Privé-zichtbaarheid van een casual tafel (PATCH /tables/:tableId/visibility).
 * Vereist een geldig speler-stoeltoken (`X-Seat-Token`); spec- en toernooitafels worden geweigerd.
 */
export async function updateCasualTableVisibility(
  tableId: string,
  isOpen: boolean,
  seatToken: string,
  opts?: CasualRequestOptions
): Promise<UpdateTableVisibilityResult> {
  const base = resolveWorkerUrl(opts?.workerUrl);
  if (!base) {
    return { ok: false, errorCode: 'INVALID_URL' };
  }
  const cleanId = tableId.trim();
  if (!cleanId) {
    return { ok: false, status: 404, errorCode: 'NOT_FOUND' };
  }
  const cleanToken = seatToken.trim();
  if (!cleanToken) {
    return { ok: false, status: 401, errorCode: 'UNAUTHORIZED' };
  }
  const fetcher = getFetcher(opts);
  if (!fetcher) {
    return { ok: false, errorCode: 'NO_FETCH' };
  }
  try {
    const res = await fetcher(`${base}/tables/${encodeURIComponent(cleanId)}/visibility`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'X-Seat-Token': cleanToken,
      },
      body: JSON.stringify({ isOpen }),
    });
    const rawBody = await readJsonOrText(res);
    if (!res.ok) {
      return { ok: false, status: res.status, ...extractErrorInfo(rawBody, res.status) };
    }
    const obj =
      rawBody && typeof rawBody === 'object' && !Array.isArray(rawBody)
        ? (rawBody as Record<string, unknown>)
        : null;
    if (!obj || obj.ok === false || typeof obj.isOpen !== 'boolean') {
      return { ok: false, status: res.status, errorCode: 'INVALID_RESPONSE' };
    }
    return {
      ok: true,
      update: {
        tableId: typeof obj.tableId === 'string' && obj.tableId.trim() ? obj.tableId.trim() : cleanId,
        isOpen: obj.isOpen,
        managedByTournament: obj.managedByTournament === true,
        ...(obj.seats !== undefined ? { seats: parseSeatInfoList(obj.seats) } : {}),
      },
    };
  } catch (err) {
    return {
      ok: false,
      errorCode: 'NETWORK_ERROR',
      errorMessage: err instanceof Error ? err.message : undefined,
    };
  }
}

export type LeaveCasualTableMode = 'replaced_by_bot' | 'vacated' | 'noop';

export type LeaveCasualTableResult =
  | {
      ok: true;
      mode: LeaveCasualTableMode;
    }
  | { ok: false; status?: number; errorCode: string; errorMessage?: string };

/**
 * 7. Verlaat een casual tafel of geeft een stoel op (POST /tables/:tableId/leave).
 * Vereist `X-Seat-Token` (speler- of spec-token). Wist het opgeslagen stoeltoken bij 200 OK (tenzij `mode === 'noop'`).
 */
export async function leaveCasualTable(
  tableId: string,
  seatToken: string,
  opts?: CasualRequestOptions
): Promise<LeaveCasualTableResult> {
  const base = resolveWorkerUrl(opts?.workerUrl);
  if (!base) {
    return { ok: false, errorCode: 'INVALID_URL' };
  }
  const cleanId = tableId.trim();
  if (!cleanId) {
    return { ok: false, status: 404, errorCode: 'NOT_FOUND' };
  }
  const cleanToken = seatToken.trim();
  if (!cleanToken) {
    return { ok: false, status: 401, errorCode: 'UNAUTHORIZED' };
  }
  const fetcher = getFetcher(opts);
  if (!fetcher) {
    return { ok: false, errorCode: 'NO_FETCH' };
  }
  try {
    const res = await fetcher(`${base}/tables/${encodeURIComponent(cleanId)}/leave`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'X-Seat-Token': cleanToken,
      },
    });
    const rawBody = await readJsonOrText(res);
    if (!res.ok) {
      return { ok: false, status: res.status, ...extractErrorInfo(rawBody, res.status) };
    }
    const obj =
      rawBody && typeof rawBody === 'object' && !Array.isArray(rawBody)
        ? (rawBody as Record<string, unknown>)
        : null;
    if (!obj || obj.ok === false) {
      return { ok: false, status: res.status, errorCode: 'INVALID_RESPONSE' };
    }
    const rawMode = obj.mode;
    const mode: LeaveCasualTableMode =
      rawMode === 'replaced_by_bot' || rawMode === 'vacated' || rawMode === 'noop'
        ? rawMode
        : 'vacated';
    if (mode !== 'noop') {
      removeCasualSeatToken(cleanId);
    }
    return { ok: true, mode };
  } catch (err) {
    return {
      ok: false,
      errorCode: 'NETWORK_ERROR',
      errorMessage: err instanceof Error ? err.message : undefined,
    };
  }
}

export type ReleaseCasualSeatMode = 'replaced_by_bot' | 'vacated';

export type ReleaseCasualSeatResult =
  | {
      ok: true;
      mode: ReleaseCasualSeatMode;
      seat: CasualSeat;
      update?: RobotSeatUpdateResultPayload;
    }
  | { ok: false; status?: number; errorCode: string; errorMessage?: string };

/**
 * 8. Geeft een niet-verbonden menselijke stoel vrij of vervangt deze door een bot
 * tijdens een actief bord (POST /tables/:tableId/seats/:seat/release).
 * Vereist een geldig eigen speler-token (`X-Seat-Token`, geen spec-token).
 */
export async function releaseCasualSeat(
  tableId: string,
  seat: CasualSeat,
  seatToken: string,
  opts?: CasualRequestOptions
): Promise<ReleaseCasualSeatResult> {
  const base = resolveWorkerUrl(opts?.workerUrl);
  if (!base) {
    return { ok: false, errorCode: 'INVALID_URL' };
  }
  const cleanId = tableId.trim();
  if (!cleanId) {
    return { ok: false, status: 404, errorCode: 'NOT_FOUND' };
  }
  const cleanToken = seatToken.trim();
  if (!cleanToken) {
    return { ok: false, status: 401, errorCode: 'INVALID_TOKEN' };
  }
  const fetcher = getFetcher(opts);
  if (!fetcher) {
    return { ok: false, errorCode: 'NO_FETCH' };
  }
  try {
    const res = await fetcher(
      `${base}/tables/${encodeURIComponent(cleanId)}/seats/${encodeURIComponent(seat)}/release`,
      {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'X-Seat-Token': cleanToken,
        },
      }
    );
    const rawBody = await readJsonOrText(res);
    if (!res.ok) {
      return { ok: false, status: res.status, ...extractErrorInfo(rawBody, res.status) };
    }
    const obj =
      rawBody && typeof rawBody === 'object' && !Array.isArray(rawBody)
        ? (rawBody as Record<string, unknown>)
        : null;
    if (!obj || obj.ok === false) {
      return { ok: false, status: res.status, errorCode: 'INVALID_RESPONSE' };
    }
    const rawMode = obj.mode;
    const isRobot = obj.isRobot === true || rawMode === 'replaced_by_bot';
    const mode: ReleaseCasualSeatMode =
      rawMode === 'replaced_by_bot' || isRobot ? 'replaced_by_bot' : 'vacated';
    const resolvedSeat =
      obj.seat === 'N' || obj.seat === 'O' || obj.seat === 'Z' || obj.seat === 'W'
        ? obj.seat
        : seat;
    const name =
      typeof obj.name === 'string' && obj.name.trim() ? obj.name.trim() : undefined;
    const boardNo =
      typeof obj.boardNo === 'number' && Number.isFinite(obj.boardNo)
        ? obj.boardNo
        : undefined;
    const robotMeta = parseRobotMeta(obj.robotMeta);
    const update: RobotSeatUpdateResultPayload = {
      seat: resolvedSeat,
      isRobot: mode === 'replaced_by_bot',
      ...(mode === 'replaced_by_bot' && name ? { name } : {}),
      ...(boardNo !== undefined ? { boardNo } : {}),
      ...(robotMeta ? { robotMeta } : {}),
    };
    return { ok: true, mode, seat: resolvedSeat, update };
  } catch (err) {
    return {
      ok: false,
      errorCode: 'NETWORK_ERROR',
      errorMessage: err instanceof Error ? err.message : undefined,
    };
  }
}

export interface UploadCasualPbnPayload {
  label?: string;
  boards: PbnBoard[];
}

export type UploadCasualPbnResult =
  | { ok: true; pbnMeta?: PbnMeta | null }
  | { ok: false; status?: number; errorCode: string; errorMessage?: string };

export type ClearCasualPbnResult =
  | { ok: true }
  | { ok: false; status?: number; errorCode: string; errorMessage?: string };

const PBN_SUIT_TO_CODE: Record<Kleur, string> = {
  [Kleur.Schoppen]: 'S',
  [Kleur.Harten]: 'H',
  [Kleur.Ruiten]: 'D',
  [Kleur.Klaveren]: 'C',
};

function formatKaartToBackendCode(kaart: Kaart): string {
  const suit = PBN_SUIT_TO_CODE[kaart.kleur];
  const rank = kaart.rang === Rang.Tien ? '10' : kaart.rang;
  return formatCardCodeToBackend(`${suit}${rank}`);
}

function mapEnglishSeatToProtocol(seat: 'N' | 'E' | 'S' | 'W'): CasualSeat {
  if (seat === 'E') return 'O';
  if (seat === 'S') return 'Z';
  return seat;
}

function mapHistoricalVulnToProtocol(vuln: 'None' | 'NS' | 'EW' | 'All'): Vulnerability {
  if (vuln === 'None') return 'none';
  if (vuln === 'All') return 'both';
  return vuln;
}

function swapVulnerability(vuln: Vulnerability): Vulnerability {
  if (vuln === 'NS') return 'EW';
  if (vuln === 'EW') return 'NS';
  return vuln;
}

function parsePbnMetaPayload(raw: unknown): PbnMeta | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const boardNumbers = Array.isArray(obj.boardNumbers)
    ? obj.boardNumbers.filter((n): n is number => typeof n === 'number' && Number.isFinite(n))
    : [];
  const totalBoards =
    typeof obj.totalBoards === 'number' && Number.isFinite(obj.totalBoards) && obj.totalBoards >= 0
      ? Math.floor(obj.totalBoards)
      : boardNumbers.length;
  if (totalBoards <= 0) return null;
  const currentBoardIndex =
    typeof obj.currentBoardIndex === 'number' && Number.isFinite(obj.currentBoardIndex)
      ? Math.max(0, Math.min(totalBoards - 1, Math.floor(obj.currentBoardIndex)))
      : 0;
  const label = typeof obj.label === 'string' && obj.label.trim() ? obj.label.trim() : undefined;
  return {
    ...(label ? { label } : {}),
    totalBoards,
    currentBoardIndex,
    boardNumbers,
  };
}

/**
 * Converteert alle borden van een gekozen clubavond-paar naar het backend `PbnBoard[]`-formaat.
 * Als het paar op een bord oorspronkelijk OW zat, wordt dat bord 90° tegen de klok in naar NZ
 * geroteerd (O->N, W->Z, N->W, Z->O) met consistente rotatie van `hands`, `dealer`, `vulnerable`
 * (NS <-> EW) en `originalDeclarer`.
 */
export function buildRotatedPbnBoardsForPair(paar: ClubavondPaarOptie): PbnBoard[] {
  return paar.borden.map((toewijzing) => {
    const { board, richting, origineelResultaat } = toewijzing;
    const rawHands: Record<CasualSeat, string[]> = {
      N: board.deal.north.map(formatKaartToBackendCode),
      O: board.deal.east.map(formatKaartToBackendCode),
      Z: board.deal.south.map(formatKaartToBackendCode),
      W: board.deal.west.map(formatKaartToBackendCode),
    };
    const baseDealer = mapEnglishSeatToProtocol(board.dealer);
    const baseVuln = mapHistoricalVulnToProtocol(board.vulnerability);
    const baseContract = origineelResultaat?.contract ?? board.contract;
    const baseDeclarer = origineelResultaat?.declarer ?? board.declarer;
    const baseDeclarerSeat = baseDeclarer ? mapEnglishSeatToProtocol(baseDeclarer) : undefined;
    const rawTricks = origineelResultaat?.tricksMade ?? board.tricksMade;
    const originalResult =
      rawTricks !== undefined && Number.isFinite(rawTricks) ? String(rawTricks) : undefined;
    const rawScoreNs =
      typeof origineelResultaat?.scoreNs === 'number' && Number.isFinite(origineelResultaat.scoreNs)
        ? origineelResultaat.scoreNs
        : typeof board.scoreNs === 'number' && Number.isFinite(board.scoreNs)
          ? board.scoreNs
          : undefined;
    const rawOriginalScore =
      typeof origineelResultaat?.eigenScore === 'number' &&
      Number.isFinite(origineelResultaat.eigenScore)
        ? origineelResultaat.eigenScore
        : rawScoreNs !== undefined
          ? richting === 'EW'
            ? -rawScoreNs
            : rawScoreNs
          : undefined;
    const originalScore =
      rawOriginalScore !== undefined ? (rawOriginalScore === 0 ? 0 : rawOriginalScore) : undefined;

    if (richting === 'EW') {
      return {
        boardNo: board.boardNumber,
        dealer: roteerSpelerTegenKlok(baseDealer),
        vulnerable: swapVulnerability(baseVuln),
        hands: {
          N: rawHands.O,
          Z: rawHands.W,
          W: rawHands.N,
          O: rawHands.Z,
        },
        originalOrientation: 'EW',
        ...(baseContract ? { originalContract: baseContract } : {}),
        ...(baseDeclarerSeat ? { originalDeclarer: roteerSpelerTegenKlok(baseDeclarerSeat) } : {}),
        ...(originalResult !== undefined ? { originalResult } : {}),
        ...(originalScore !== undefined ? { originalScore } : {}),
      };
    }

    return {
      boardNo: board.boardNumber,
      dealer: baseDealer,
      vulnerable: baseVuln,
      hands: rawHands,
      originalOrientation: 'NS',
      ...(baseContract ? { originalContract: baseContract } : {}),
      ...(baseDeclarerSeat ? { originalDeclarer: baseDeclarerSeat } : {}),
      ...(originalResult !== undefined ? { originalResult } : {}),
      ...(originalScore !== undefined ? { originalScore } : {}),
    };
  });
}

/**
 * 9a. Stuurt een (naar NZ geroteerde) PBN-bordreeks naar een casual tafel (POST /tables/:tableId/pbn).
 */
export async function uploadCasualTablePbn(
  tableId: string,
  payload: UploadCasualPbnPayload,
  seatToken: string,
  opts?: CasualRequestOptions
): Promise<UploadCasualPbnResult> {
  const base = resolveWorkerUrl(opts?.workerUrl);
  if (!base) {
    return { ok: false, errorCode: 'INVALID_URL' };
  }
  const cleanId = tableId.trim();
  if (!cleanId) {
    return { ok: false, status: 404, errorCode: 'NOT_FOUND' };
  }
  const cleanToken = seatToken.trim();
  if (!cleanToken) {
    return { ok: false, status: 401, errorCode: 'INVALID_TOKEN' };
  }
  if (!Array.isArray(payload.boards) || payload.boards.length === 0) {
    return { ok: false, status: 400, errorCode: 'INVALID_PBN' };
  }
  const fetcher = getFetcher(opts);
  if (!fetcher) {
    return { ok: false, errorCode: 'NO_FETCH' };
  }
  try {
    const cleanLabel = payload.label?.trim();
    const normalizedBoards: PbnBoard[] = payload.boards.map((board) => ({
      ...board,
      hands: {
        N: board.hands.N.map(formatCardCodeToBackend),
        O: board.hands.O.map(formatCardCodeToBackend),
        Z: board.hands.Z.map(formatCardCodeToBackend),
        W: board.hands.W.map(formatCardCodeToBackend),
      },
    }));
    const res = await fetcher(`${base}/tables/${encodeURIComponent(cleanId)}/pbn`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'X-Seat-Token': cleanToken,
      },
      body: JSON.stringify({
        ...(cleanLabel ? { label: cleanLabel } : {}),
        boards: normalizedBoards,
      }),
    });
    const rawBody = await readJsonOrText(res);
    if (!res.ok) {
      return { ok: false, status: res.status, ...extractErrorInfo(rawBody, res.status) };
    }
    const obj =
      rawBody && typeof rawBody === 'object' && !Array.isArray(rawBody)
        ? (rawBody as Record<string, unknown>)
        : null;
    if (!obj || obj.ok === false) {
      return { ok: false, status: res.status, errorCode: 'INVALID_RESPONSE' };
    }
    return { ok: true, pbnMeta: parsePbnMetaPayload(obj.pbnMeta) };
  } catch (err) {
    return {
      ok: false,
      errorCode: 'NETWORK_ERROR',
      errorMessage: err instanceof Error ? err.message : undefined,
    };
  }
}

/**
 * 9b. Wist een geladen PBN-reeks van een casual tafel (DELETE /tables/:tableId/pbn).
 */
export async function clearCasualTablePbn(
  tableId: string,
  seatToken: string,
  opts?: CasualRequestOptions
): Promise<ClearCasualPbnResult> {
  const base = resolveWorkerUrl(opts?.workerUrl);
  if (!base) {
    return { ok: false, errorCode: 'INVALID_URL' };
  }
  const cleanId = tableId.trim();
  if (!cleanId) {
    return { ok: false, status: 404, errorCode: 'NOT_FOUND' };
  }
  const cleanToken = seatToken.trim();
  if (!cleanToken) {
    return { ok: false, status: 401, errorCode: 'INVALID_TOKEN' };
  }
  const fetcher = getFetcher(opts);
  if (!fetcher) {
    return { ok: false, errorCode: 'NO_FETCH' };
  }
  try {
    const res = await fetcher(`${base}/tables/${encodeURIComponent(cleanId)}/pbn`, {
      method: 'DELETE',
      headers: {
        Accept: 'application/json',
        'X-Seat-Token': cleanToken,
      },
    });
    const rawBody = await readJsonOrText(res);
    if (!res.ok) {
      return { ok: false, status: res.status, ...extractErrorInfo(rawBody, res.status) };
    }
    const obj =
      rawBody && typeof rawBody === 'object' && !Array.isArray(rawBody)
        ? (rawBody as Record<string, unknown>)
        : null;
    if (!obj || obj.ok === false) {
      return { ok: false, status: res.status, errorCode: 'INVALID_RESPONSE' };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      errorCode: 'NETWORK_ERROR',
      errorMessage: err instanceof Error ? err.message : undefined,
    };
  }
}

export interface CasualTableSummary {
  tableId: string;
  pbnLabel?: string;
  totalBoardsPlayed: number;
  totalNsScore: number;
  boards: CompletedBoardSummary[];
}

export type FetchCasualTableSummaryResult =
  | { ok: true; summary: CasualTableSummary }
  | { ok: false; status?: number; errorCode: string; errorMessage?: string };

function parseCompletedBoardSummary(raw: unknown): CompletedBoardSummary | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.boardNo !== 'number' || !Number.isFinite(obj.boardNo)) return null;
  const dealer: CasualSeat = isCasualSeat(obj.dealer) ? obj.dealer : 'N';
  const vulnerable: Vulnerability =
    obj.vulnerable === 'none' ||
    obj.vulnerable === 'NS' ||
    obj.vulnerable === 'EW' ||
    obj.vulnerable === 'both'
      ? obj.vulnerable
      : 'none';
  const contract =
    obj.contract === null
      ? null
      : typeof obj.contract === 'string' && obj.contract.trim()
        ? obj.contract.trim()
        : null;
  const declarer: CasualSeat | null = isCasualSeat(obj.declarer) ? obj.declarer : null;
  const rawTricks =
    obj.tricksWon && typeof obj.tricksWon === 'object' && !Array.isArray(obj.tricksWon)
      ? (obj.tricksWon as Record<string, unknown>)
      : {};
  const tricksNs =
    typeof rawTricks.NS === 'number' && Number.isFinite(rawTricks.NS) ? rawTricks.NS : 0;
  const tricksEw =
    typeof rawTricks.EW === 'number' && Number.isFinite(rawTricks.EW) ? rawTricks.EW : 0;
  const result = typeof obj.result === 'string' && obj.result.trim() ? obj.result.trim() : '';
  const nsScore =
    typeof obj.nsScore === 'number' && Number.isFinite(obj.nsScore) ? obj.nsScore : 0;
  const finishedAt =
    typeof obj.finishedAt === 'number' && Number.isFinite(obj.finishedAt) ? obj.finishedAt : 0;
  const pbnBoardResult =
    obj.pbnBoardResult !== undefined ? normalizePbnBoardResult(obj.pbnBoardResult) : null;
  return {
    boardNo: obj.boardNo,
    dealer,
    vulnerable,
    contract,
    declarer,
    tricksWon: { NS: tricksNs, EW: tricksEw },
    result,
    nsScore,
    finishedAt,
    ...(pbnBoardResult ? { pbnBoardResult } : {}),
  };
}

/**
 * 10. Haalt het sessieoverzicht van afgeronde borden op voor een casual tafel
 * (GET /tables/:tableId/summary). Vereist `X-Seat-Token` (spelers én spec toegestaan).
 */
export async function fetchCasualTableSummary(
  tableId: string,
  seatToken: string,
  opts?: CasualRequestOptions
): Promise<FetchCasualTableSummaryResult> {
  const base = resolveWorkerUrl(opts?.workerUrl);
  if (!base) {
    return { ok: false, errorCode: 'INVALID_URL' };
  }
  const cleanId = tableId.trim();
  if (!cleanId) {
    return { ok: false, status: 404, errorCode: 'NOT_FOUND' };
  }
  const cleanToken = seatToken.trim();
  if (!cleanToken) {
    return { ok: false, status: 401, errorCode: 'INVALID_TOKEN' };
  }
  const fetcher = getFetcher(opts);
  if (!fetcher) {
    return { ok: false, errorCode: 'NO_FETCH' };
  }
  try {
    const res = await fetcher(`${base}/tables/${encodeURIComponent(cleanId)}/summary`, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'X-Seat-Token': cleanToken,
      },
    });
    const rawBody = await readJsonOrText(res);
    if (!res.ok) {
      return { ok: false, status: res.status, ...extractErrorInfo(rawBody, res.status) };
    }
    const obj =
      rawBody && typeof rawBody === 'object' && !Array.isArray(rawBody)
        ? (rawBody as Record<string, unknown>)
        : null;
    if (!obj || obj.ok === false) {
      return { ok: false, status: res.status, errorCode: 'INVALID_RESPONSE' };
    }
    const boards = Array.isArray(obj.boards)
      ? obj.boards
          .map(parseCompletedBoardSummary)
          .filter((item): item is CompletedBoardSummary => item !== null)
      : [];
    const totalBoardsPlayed =
      typeof obj.totalBoardsPlayed === 'number' && Number.isFinite(obj.totalBoardsPlayed)
        ? obj.totalBoardsPlayed
        : boards.length;
    const totalNsScore =
      typeof obj.totalNsScore === 'number' && Number.isFinite(obj.totalNsScore)
        ? obj.totalNsScore
        : boards.reduce((sum, board) => sum + board.nsScore, 0);
    const pbnLabel =
      typeof obj.pbnLabel === 'string' && obj.pbnLabel.trim() ? obj.pbnLabel.trim() : undefined;
    return {
      ok: true,
      summary: {
        tableId: typeof obj.tableId === 'string' && obj.tableId.trim() ? obj.tableId.trim() : cleanId,
        ...(pbnLabel ? { pbnLabel } : {}),
        totalBoardsPlayed,
        totalNsScore,
        boards,
      },
    };
  } catch (err) {
    return {
      ok: false,
      errorCode: 'NETWORK_ERROR',
      errorMessage: err instanceof Error ? err.message : undefined,
    };
  }
}


