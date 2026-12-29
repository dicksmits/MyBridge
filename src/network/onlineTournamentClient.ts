/**
 * Stateless client voor de Online toernooien-module op MyBridge-tables.
 * Tokens worden uitsluitend lokaal in localStorage per tournamentId opgeslagen
 * (de backend bewaart alleen hashes en heeft geen gebruikersdatabase).
 */
import { getWorkerBaseUrl } from '../config/network';

export type OnlineTournamentStatus = 'OPEN' | 'CLOSED' | 'RUNNING' | 'FINISHED';
export type OnlineTournamentFormat = 'MP' | 'IMP';
export type OnlineAdmissionMode = 'open' | 'approval';
export type OnlineRegistrationStatus = 'APPROVED' | 'PENDING' | 'REJECTED';
export type OnlineRecoveryRole = 'participant' | 'td';

export interface OnlineTournamentSummary {
  id: string;
  title: string;
  scheduledAt?: string;
  date?: string;
  format: OnlineTournamentFormat;
  rounds: number;
  boardsPerRound: number;
  maxPairs?: number | null;
  tdName?: string;
  admissionMode: OnlineAdmissionMode;
  requiresJoinCode: boolean;
  status: OnlineTournamentStatus;
  approvedCount: number;
  pendingCount?: number;
  createdAt?: number;
  updatedAt?: number;
}

export interface OnlineRegistration {
  id: string;
  pairId: string;
  playerName: string;
  partnerName?: string;
  status: OnlineRegistrationStatus;
  createdAt?: number;
  updatedAt?: number;
}

export interface OnlineTournamentDetail extends OnlineTournamentSummary {
  registrations: OnlineRegistration[];
  pendingCount?: number;
}

export interface CreateOnlineTournamentInput {
  title: string;
  scheduledAt?: string;
  date?: string;
  format: OnlineTournamentFormat;
  rounds: number;
  boardsPerRound: number;
  maxPairs?: number | null;
  tdName?: string;
  admissionMode?: OnlineAdmissionMode;
  joinCode?: string;
}

export interface UpdateOnlineTournamentInput {
  title?: string;
  scheduledAt?: string;
  date?: string;
  format?: OnlineTournamentFormat;
  rounds?: number;
  boardsPerRound?: number;
  maxPairs?: number | null;
  tdName?: string;
  admissionMode?: OnlineAdmissionMode;
  joinCode?: string | null;
  status?: OnlineTournamentStatus;
}

export interface RegisterOnlineTournamentInput {
  playerName: string;
  partnerName?: string;
  joinCode?: string;
}

export interface UpdateRegistrationInput {
  playerName?: string;
  partnerName?: string;
  status?: OnlineRegistrationStatus;
}

export interface OnlineTournamentClientOptions {
  workerUrl?: string;
  fetchImpl?: typeof fetch;
}

export class OnlineTournamentApiError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status: number) {
    super(message);
    this.name = 'OnlineTournamentApiError';
    this.code = code;
    this.status = status;
  }
}

export const TD_TOKENS_STORAGE_KEY = 'mybridge_online_tournament_td_tokens';
export const PARTICIPANT_TOKENS_STORAGE_KEY = 'mybridge_online_tournament_participant_tokens';
export const PARTICIPANT_PAIR_IDS_STORAGE_KEY = 'mybridge_online_tournament_pair_ids';

function getSafeStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function readTokenMap(key: string): Record<string, string> {
  const storage = getSafeStorage();
  if (!storage) return {};
  try {
    const raw = storage.getItem(key);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const result: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof v === 'string' && v.trim().length > 0) {
        result[k] = v;
      }
    }
    return result;
  } catch {
    return {};
  }
}

function writeTokenMap(key: string, map: Record<string, string>): void {
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    storage.setItem(key, JSON.stringify(map));
  } catch {
    // Opslag kan geblokkeerd zijn in private browsing / sandbox iframe
  }
}

export function getStoredTdToken(tournamentId: string): string | null {
  if (!tournamentId) return null;
  return readTokenMap(TD_TOKENS_STORAGE_KEY)[tournamentId] ?? null;
}

export function saveStoredTdToken(tournamentId: string, token: string): void {
  if (!tournamentId || !token.trim()) return;
  const map = readTokenMap(TD_TOKENS_STORAGE_KEY);
  map[tournamentId] = token.trim();
  writeTokenMap(TD_TOKENS_STORAGE_KEY, map);
}

export function removeStoredTdToken(tournamentId: string): void {
  if (!tournamentId) return;
  const map = readTokenMap(TD_TOKENS_STORAGE_KEY);
  if (!(tournamentId in map)) return;
  delete map[tournamentId];
  writeTokenMap(TD_TOKENS_STORAGE_KEY, map);
}

export function getStoredParticipantToken(tournamentId: string): string | null {
  if (!tournamentId) return null;
  return readTokenMap(PARTICIPANT_TOKENS_STORAGE_KEY)[tournamentId] ?? null;
}

export function saveStoredParticipantToken(tournamentId: string, token: string): void {
  if (!tournamentId || !token.trim()) return;
  const map = readTokenMap(PARTICIPANT_TOKENS_STORAGE_KEY);
  map[tournamentId] = token.trim();
  writeTokenMap(PARTICIPANT_TOKENS_STORAGE_KEY, map);
}

export function removeStoredParticipantToken(tournamentId: string): void {
  if (!tournamentId) return;
  const map = readTokenMap(PARTICIPANT_TOKENS_STORAGE_KEY);
  if (!(tournamentId in map)) return;
  delete map[tournamentId];
  writeTokenMap(PARTICIPANT_TOKENS_STORAGE_KEY, map);
}

export function getStoredParticipantPairId(tournamentId: string): string | null {
  if (!tournamentId) return null;
  return readTokenMap(PARTICIPANT_PAIR_IDS_STORAGE_KEY)[tournamentId] ?? null;
}

export function saveStoredParticipantPairId(tournamentId: string, pairId: string): void {
  if (!tournamentId || !pairId.trim()) return;
  const map = readTokenMap(PARTICIPANT_PAIR_IDS_STORAGE_KEY);
  map[tournamentId] = pairId.trim();
  writeTokenMap(PARTICIPANT_PAIR_IDS_STORAGE_KEY, map);
}

export function removeStoredParticipantPairId(tournamentId: string): void {
  if (!tournamentId) return;
  const map = readTokenMap(PARTICIPANT_PAIR_IDS_STORAGE_KEY);
  if (!(tournamentId in map)) return;
  delete map[tournamentId];
  writeTokenMap(PARTICIPANT_PAIR_IDS_STORAGE_KEY, map);
}

function resolveBaseUrl(opts?: OnlineTournamentClientOptions): string {
  const raw = (opts?.workerUrl ?? getWorkerBaseUrl()).trim();
  return raw.replace(/\/+$/, '');
}

function resolveFetch(opts?: OnlineTournamentClientOptions): typeof fetch {
  return opts?.fetchImpl ?? fetch;
}

function normalizeStatus(value: unknown): OnlineTournamentStatus {
  const upper = typeof value === 'string' ? value.toUpperCase() : '';
  if (upper === 'CLOSED' || upper === 'RUNNING' || upper === 'FINISHED') {
    return upper;
  }
  return 'OPEN';
}

function normalizeFormat(value: unknown): OnlineTournamentFormat {
  return typeof value === 'string' && value.toUpperCase() === 'IMP' ? 'IMP' : 'MP';
}

function normalizeAdmissionMode(value: unknown): OnlineAdmissionMode {
  if (typeof value === 'string') {
    const lower = value.toLowerCase();
    if (lower.includes('approv') || lower.includes('goedkeur') || lower === 'manual') {
      return 'approval';
    }
  }
  return 'open';
}

function normalizeRegistrationStatus(value: unknown): OnlineRegistrationStatus {
  const upper = typeof value === 'string' ? value.toUpperCase() : '';
  if (upper === 'PENDING' || upper === 'REJECTED') {
    return upper;
  }
  return 'APPROVED';
}

function asNonEmptyString(value: unknown): string | undefined {
  if (typeof value === 'string' && value.trim().length > 0) {
    return value.trim();
  }
  return undefined;
}

function asFiniteNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

export function normalizeOnlineRegistration(raw: unknown): OnlineRegistration {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const id = asNonEmptyString(obj.pairId) ?? asNonEmptyString(obj.id) ?? '';
  const playerName =
    asNonEmptyString(obj.player1Name) ??
    asNonEmptyString(obj.playerName) ??
    asNonEmptyString(obj.name) ??
    asNonEmptyString(obj.leaderName) ??
    '';
  const partnerName =
    asNonEmptyString(obj.player2Name) ??
    asNonEmptyString(obj.partnerName) ??
    asNonEmptyString(obj.partner);
  return {
    id,
    pairId: id,
    playerName,
    ...(partnerName ? { partnerName } : {}),
    status: normalizeRegistrationStatus(obj.status),
    ...(asFiniteNumber(obj.createdAt) !== undefined ? { createdAt: asFiniteNumber(obj.createdAt) } : {}),
    ...(asFiniteNumber(obj.updatedAt) !== undefined ? { updatedAt: asFiniteNumber(obj.updatedAt) } : {}),
  };
}

export function normalizeOnlineTournamentSummary(raw: unknown): OnlineTournamentSummary {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const id = asNonEmptyString(obj.id) ?? asNonEmptyString(obj.tournamentId) ?? '';
  const title = asNonEmptyString(obj.title) ?? asNonEmptyString(obj.name) ?? id;
  const scheduledAt =
    asNonEmptyString(obj.dateIso) ??
    asNonEmptyString(obj.scheduledAt) ??
    asNonEmptyString(obj.startsAt) ??
    asNonEmptyString(obj.date);
  const maxPairsRaw = asFiniteNumber(obj.maxPairs);
  const approvedCount =
    asFiniteNumber(obj.approvedCount) ??
    asFiniteNumber(obj.registeredCount) ??
    asFiniteNumber(obj.pairCount) ??
    0;
  const pendingCount = asFiniteNumber(obj.pendingCount);
  const tdName =
    asNonEmptyString(obj.tdDisplayName) ??
    asNonEmptyString(obj.tdName) ??
    asNonEmptyString(obj.directorName);
  const requiresJoinCode = Boolean(obj.requiresJoinCode ?? obj.hasJoinCode ?? false);
  return {
    id,
    title,
    ...(scheduledAt ? { scheduledAt, date: scheduledAt } : {}),
    format: normalizeFormat(obj.scoringFormat ?? obj.format ?? obj.scoringType),
    rounds: asFiniteNumber(obj.rounds) ?? asFiniteNumber(obj.totalRounds) ?? 1,
    boardsPerRound: asFiniteNumber(obj.boardsPerRound) ?? asFiniteNumber(obj.boards) ?? 4,
    ...(maxPairsRaw !== undefined ? { maxPairs: maxPairsRaw } : { maxPairs: null }),
    ...(tdName ? { tdName } : {}),
    admissionMode: normalizeAdmissionMode(obj.admissionMode),
    requiresJoinCode,
    status: normalizeStatus(obj.status),
    approvedCount,
    ...(pendingCount !== undefined ? { pendingCount } : {}),
    ...(asFiniteNumber(obj.createdAt) !== undefined ? { createdAt: asFiniteNumber(obj.createdAt) } : {}),
    ...(asFiniteNumber(obj.updatedAt) !== undefined ? { updatedAt: asFiniteNumber(obj.updatedAt) } : {}),
  };
}

function extractApiError(status: number, body: unknown): OnlineTournamentApiError {
  if (body && typeof body === 'object') {
    const obj = body as Record<string, unknown>;
    const code =
      asNonEmptyString(obj.error) ??
      asNonEmptyString(obj.code) ??
      `HTTP_${status}`;
    const message =
      asNonEmptyString(obj.message) ??
      asNonEmptyString(obj.detail) ??
      code;
    return new OnlineTournamentApiError(code, message, status);
  }
  return new OnlineTournamentApiError(`HTTP_${status}`, `HTTP ${status}`, status);
}

async function requestJson(
  url: string,
  init: RequestInit,
  opts?: OnlineTournamentClientOptions
): Promise<unknown> {
  const fetchFn = resolveFetch(opts);
  const response = await fetchFn(url, init);
  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }
  if (!response.ok) {
    throw extractApiError(response.status, body);
  }
  if (body && typeof body === 'object' && (body as Record<string, unknown>).ok === false) {
    throw extractApiError(response.status, body);
  }
  return body;
}

export async function fetchOnlineTournaments(
  opts?: OnlineTournamentClientOptions
): Promise<OnlineTournamentSummary[]> {
  const baseUrl = resolveBaseUrl(opts);
  const data = await requestJson(`${baseUrl}/tournaments`, { method: 'GET' }, opts);
  const list = Array.isArray(data)
    ? data
    : data && typeof data === 'object' && Array.isArray((data as Record<string, unknown>).tournaments)
      ? ((data as Record<string, unknown>).tournaments as unknown[])
      : [];
  return list.map(normalizeOnlineTournamentSummary);
}

export interface CreateOnlineTournamentResult {
  tournament: OnlineTournamentSummary;
  tdToken: string;
  tdRecoveryCode: string;
}

function toDateIso(raw?: string): string | undefined {
  const trimmed = raw?.trim();
  if (!trimmed) return undefined;
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return undefined;
  return parsed.toISOString();
}

function toBackendAdmissionMode(mode?: OnlineAdmissionMode): 'TD_APPROVAL' | 'OPEN' {
  return mode === 'approval' ? 'TD_APPROVAL' : 'OPEN';
}

export async function createOnlineTournament(
  input: CreateOnlineTournamentInput,
  opts?: OnlineTournamentClientOptions & { tdAuthToken?: string }
): Promise<CreateOnlineTournamentResult> {
  const authToken = opts?.tdAuthToken?.trim() ?? '';
  if (!authToken) {
    throw new OnlineTournamentApiError('UNAUTHORIZED', 'TD authorization required', 401);
  }
  const baseUrl = resolveBaseUrl(opts);
  const dateIso = toDateIso(input.scheduledAt ?? input.date) ?? new Date().toISOString();
  const maxPairsNum =
    typeof input.maxPairs === 'number' && Number.isFinite(input.maxPairs) && input.maxPairs > 0
      ? Number(input.maxPairs)
      : undefined;
  const payload: Record<string, unknown> = {
    title: input.title.trim(),
    dateIso,
    scoringFormat: input.format,
    rounds: Number(input.rounds),
    boardsPerRound: Number(input.boardsPerRound),
    ...(maxPairsNum !== undefined ? { maxPairs: maxPairsNum } : {}),
    tdDisplayName: (input.tdName ?? '').trim(),
    admissionMode: toBackendAdmissionMode(input.admissionMode),
    ...(input.joinCode?.trim() ? { joinCode: input.joinCode.trim() } : {}),
  };

  const data = (await requestJson(
    `${baseUrl}/tournaments`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify(payload),
    },
    opts
  )) as Record<string, unknown>;

  const tournament = normalizeOnlineTournamentSummary(data.tournament ?? data);
  const tdToken = asNonEmptyString(data.tdToken) ?? '';
  const tdRecoveryCode = asNonEmptyString(data.tdRecoveryCode) ?? '';

  if (tournament.id && tdToken) {
    saveStoredTdToken(tournament.id, tdToken);
  }

  return { tournament, tdToken, tdRecoveryCode };
}

export async function fetchOnlineTournamentDetail(
  tournamentId: string,
  opts?: OnlineTournamentClientOptions & { tdToken?: string | null }
): Promise<OnlineTournamentDetail> {
  const baseUrl = resolveBaseUrl(opts);
  const headers: Record<string, string> = {};
  if (opts?.tdToken?.trim()) {
    headers['X-TD-Token'] = opts.tdToken.trim();
  }
  const data = (await requestJson(
    `${baseUrl}/tournaments/${encodeURIComponent(tournamentId)}`,
    { method: 'GET', headers },
    opts
  )) as Record<string, unknown>;

  const summary = normalizeOnlineTournamentSummary(data.tournament ?? data);
  const rawRegs = Array.isArray(data.registrations)
    ? data.registrations
    : Array.isArray(data.pairs)
      ? data.pairs
      : data.tournament && typeof data.tournament === 'object' && Array.isArray((data.tournament as Record<string, unknown>).registrations)
        ? ((data.tournament as Record<string, unknown>).registrations as unknown[])
        : [];
  const registrations = rawRegs.map(normalizeOnlineRegistration);
  const pendingCount = asFiniteNumber(data.pendingCount) ?? summary.pendingCount;

  return {
    ...summary,
    registrations,
    ...(pendingCount !== undefined ? { pendingCount } : {}),
  };
}

export async function updateOnlineTournament(
  tournamentId: string,
  input: UpdateOnlineTournamentInput,
  tdToken: string,
  opts?: OnlineTournamentClientOptions
): Promise<OnlineTournamentSummary> {
  const baseUrl = resolveBaseUrl(opts);
  const payload: Record<string, unknown> = {};
  if (input.title !== undefined) payload.title = input.title.trim();
  const dateIso = toDateIso(input.scheduledAt ?? input.date);
  if (dateIso) payload.dateIso = dateIso;
  if (input.format !== undefined) payload.scoringFormat = input.format;
  if (input.rounds !== undefined) payload.rounds = Number(input.rounds);
  if (input.boardsPerRound !== undefined) payload.boardsPerRound = Number(input.boardsPerRound);
  if (input.maxPairs !== undefined) payload.maxPairs = input.maxPairs;
  if (input.tdName !== undefined) payload.tdDisplayName = input.tdName.trim();
  if (input.admissionMode !== undefined) {
    payload.admissionMode = toBackendAdmissionMode(input.admissionMode);
  }
  if (input.joinCode !== undefined) {
    payload.joinCode = input.joinCode === null ? null : input.joinCode.trim();
  }
  if (input.status !== undefined) payload.status = input.status;

  const data = (await requestJson(
    `${baseUrl}/tournaments/${encodeURIComponent(tournamentId)}`,
    {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'X-TD-Token': tdToken.trim(),
      },
      body: JSON.stringify(payload),
    },
    opts
  )) as Record<string, unknown>;
  return normalizeOnlineTournamentSummary(data.tournament ?? data);
}

export interface RegisterOnlineTournamentResult {
  registration: OnlineRegistration;
  participantToken: string;
  recoveryCode: string;
}

export async function registerForOnlineTournament(
  tournamentId: string,
  input: RegisterOnlineTournamentInput,
  opts?: OnlineTournamentClientOptions
): Promise<RegisterOnlineTournamentResult> {
  const baseUrl = resolveBaseUrl(opts);
  const player1 = input.playerName.trim();
  const player2 = (input.partnerName ?? '').trim();
  const joinCode = (input.joinCode ?? '').trim();
  const payload: Record<string, unknown> = {
    player1Name: player1,
    ...(player2 ? { player2Name: player2 } : {}),
    ...(joinCode ? { joinCode } : {}),
  };

  const data = (await requestJson(
    `${baseUrl}/tournaments/${encodeURIComponent(tournamentId)}/register`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    opts
  )) as Record<string, unknown>;

  const registration = normalizeOnlineRegistration(data.registration ?? data.pair ?? data);
  const participantToken = asNonEmptyString(data.participantToken) ?? '';
  const recoveryCode = asNonEmptyString(data.recoveryCode) ?? '';

  if (tournamentId && participantToken) {
    saveStoredParticipantToken(tournamentId, participantToken);
  }
  if (tournamentId && registration.pairId) {
    saveStoredParticipantPairId(tournamentId, registration.pairId);
  }

  return { registration, participantToken, recoveryCode };
}

export async function updateTournamentRegistration(
  tournamentId: string,
  pairId: string,
  input: UpdateRegistrationInput,
  authToken: string,
  role: OnlineRecoveryRole,
  opts?: OnlineTournamentClientOptions
): Promise<OnlineRegistration> {
  const baseUrl = resolveBaseUrl(opts);
  const headerName = role === 'td' ? 'X-TD-Token' : 'X-Participant-Token';
  const payload: Record<string, unknown> = {};
  if (input.playerName !== undefined) {
    payload.player1Name = input.playerName.trim();
  }
  if (input.partnerName !== undefined) {
    const trimmedPartner = input.partnerName.trim();
    if (trimmedPartner) {
      payload.player2Name = trimmedPartner;
    }
  }
  if (input.status !== undefined) {
    payload.status = input.status;
  }

  const data = (await requestJson(
    `${baseUrl}/tournaments/${encodeURIComponent(tournamentId)}/registrations/${encodeURIComponent(pairId)}`,
    {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        [headerName]: authToken.trim(),
      },
      body: JSON.stringify(payload),
    },
    opts
  )) as Record<string, unknown>;
  return normalizeOnlineRegistration(data.registration ?? data.pair ?? data);
}

export async function deleteTournamentRegistration(
  tournamentId: string,
  pairId: string,
  authToken: string,
  role: OnlineRecoveryRole,
  opts?: OnlineTournamentClientOptions
): Promise<void> {
  const baseUrl = resolveBaseUrl(opts);
  const headerName = role === 'td' ? 'X-TD-Token' : 'X-Participant-Token';
  await requestJson(
    `${baseUrl}/tournaments/${encodeURIComponent(tournamentId)}/registrations/${encodeURIComponent(pairId)}`,
    {
      method: 'DELETE',
      headers: {
        [headerName]: authToken.trim(),
      },
    },
    opts
  );
  if (role === 'participant') {
    removeStoredParticipantToken(tournamentId);
    removeStoredParticipantPairId(tournamentId);
  }
}

export interface RecoverTournamentTokenResult {
  token: string;
  role: OnlineRecoveryRole;
  pairId?: string;
}

export async function recoverTournamentToken(
  tournamentId: string,
  role: OnlineRecoveryRole,
  recoveryCode: string,
  opts?: OnlineTournamentClientOptions
): Promise<RecoverTournamentTokenResult> {
  const baseUrl = resolveBaseUrl(opts);
  const data = (await requestJson(
    `${baseUrl}/tournaments/${encodeURIComponent(tournamentId)}/recover`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        role,
        recoveryCode: recoveryCode.trim().toUpperCase(),
      }),
    },
    opts
  )) as Record<string, unknown>;

  const token =
    asNonEmptyString(data.token) ??
    asNonEmptyString(role === 'td' ? data.tdToken : data.participantToken) ??
    '';
  const pairId = asNonEmptyString(data.pairId);

  if (token) {
    if (role === 'td') {
      saveStoredTdToken(tournamentId, token);
    } else {
      saveStoredParticipantToken(tournamentId, token);
      if (pairId) {
        saveStoredParticipantPairId(tournamentId, pairId);
      }
    }
  }

  return { token, role, ...(pairId ? { pairId } : {}) };
}

export function getOnlineTournamentErrorKey(code: string): string {
  switch (code) {
    case 'INVALID_JOIN_CODE':
      return 'errorInvalidJoinCode';
    case 'TOURNAMENT_FULL':
      return 'errorTournamentFull';
    case 'REGISTRATION_CLOSED':
      return 'errorRegistrationClosed';
    case 'INVALID_RECOVERY_CODE':
      return 'errorInvalidRecoveryCode';
    case 'INVALID_PLAYER_NAME':
      return 'errorInvalidPlayerName';
    case 'UNAUTHORIZED':
    case 'FORBIDDEN':
    case 'HTTP_401':
    case 'HTTP_403':
      return 'errorTdAuthRequired';
    default:
      return 'errorGeneric';
  }
}

const JOIN_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/**
 * Genereert een leesbare deelnamecode in XXX-YYY vorm (zonder 0/O/1/I).
 */
export function generateJoinCode(randomSource?: () => number): string {
  const pickChar = (): string => {
    if (!randomSource && typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const buf = new Uint32Array(1);
      crypto.getRandomValues(buf);
      return JOIN_CODE_ALPHABET[buf[0] % JOIN_CODE_ALPHABET.length];
    }
    const r = randomSource ? randomSource() : Math.random();
    const idx = Math.floor(Math.max(0, Math.min(0.999999, r)) * JOIN_CODE_ALPHABET.length);
    return JOIN_CODE_ALPHABET[idx];
  };
  let left = '';
  let right = '';
  for (let i = 0; i < 3; i += 1) {
    left += pickChar();
    right += pickChar();
  }
  return `${left}-${right}`;
}

/**
 * Parst een Europese datum (dd-mm-jjjj of dd/mm/jjjj) en 24-uurs tijd (uu:mm) naar ISO 8601.
 * Retourneert null bij ongeldige datum of tijd.
 */
export function parseEuropeanDateTimeToIso(dateStr: string, timeStr: string): string | null {
  const dMatch = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/.exec(dateStr.trim());
  const tMatch = /^(\d{1,2}):(\d{2})$/.exec(timeStr.trim());
  if (!dMatch || !tMatch) return null;

  const day = Number(dMatch[1]);
  const month = Number(dMatch[2]);
  const year = Number(dMatch[3]);
  const hours = Number(tMatch[1]);
  const minutes = Number(tMatch[2]);

  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;

  const candidate = new Date(year, month - 1, day, hours, minutes, 0, 0);
  if (
    Number.isNaN(candidate.getTime()) ||
    candidate.getFullYear() !== year ||
    candidate.getMonth() !== month - 1 ||
    candidate.getDate() !== day ||
    candidate.getHours() !== hours ||
    candidate.getMinutes() !== minutes
  ) {
    return null;
  }
  return candidate.toISOString();
}

/**
 * Formatteert een datumstring altijd Europees als dd-mm-jjjj uu:mm (24-uurs klok).
 */
export function formatEuropeanDateTime(raw?: string): string {
  if (!raw) return '—';
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return raw;
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${pad(parsed.getDate())}-${pad(parsed.getMonth() + 1)}-${parsed.getFullYear()} ${pad(parsed.getHours())}:${pad(parsed.getMinutes())}`;
}

/**
 * Converteert een ISO-datumstring (of datumstring) naar losse Europese velden (dd-mm-jjjj en uu:mm).
 */
export function isoToEuropeanDateAndTime(raw?: string): { date: string; time: string } {
  if (!raw || !raw.trim()) {
    return { date: '', time: '19:30' };
  }
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) {
    return { date: '', time: '19:30' };
  }
  const pad = (n: number): string => String(n).padStart(2, '0');
  return {
    date: `${pad(parsed.getDate())}-${pad(parsed.getMonth() + 1)}-${parsed.getFullYear()}`,
    time: `${pad(parsed.getHours())}:${pad(parsed.getMinutes())}`,
  };
}

/**
 * Bouwt een directe, e-mailvrije deellink naar een online toernooi.
 */
export function buildOnlineTournamentShareUrl(
  tournamentId: string,
  baseUrl?: string
): string {
  const fallback =
    typeof window !== 'undefined' && window.location?.origin
      ? `${window.location.origin}${window.location.pathname || '/'}`
      : 'https://mybridge.app/';
  const rawBase = (baseUrl?.trim() || fallback).split('#')[0].split('?')[0];
  const normalizedBase = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
  return `${normalizedBase}?onlineTournament=${encodeURIComponent(tournamentId.trim())}`;
}

/**
 * Bouwt een veilige WhatsApp-deellink zonder window.open of e-mailopslag.
 */
export function buildWhatsAppShareUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
