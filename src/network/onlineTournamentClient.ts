/**
 * Stateless client voor de Online toernooien-module op MyBridge-tables.
 * Tokens worden uitsluitend lokaal in localStorage per tournamentId opgeslagen
 * (de backend bewaart alleen hashes en heeft geen gebruikersdatabase).
 */
import { getWorkerBaseUrl } from '../config/network';
import type { ChatMessage, TdAnnouncement } from './protocol';
export { formatDisplayTableId } from './liveTableState';
import {
  generateSeating,
  type GenerateSeatingOptions,
  type SeedingSchemaInput,
} from '../engine/tournament/seeding';
export {
  DEFAULT_SEEDING_PENALTY_WEIGHTS,
  buildMeetingKey,
  createSeededRng,
  fisherYatesShuffle,
  generateSeating,
  mapSeatingToMovementTables,
  scoreSeating,
  type CompetitionHistory,
  type GenerateSeatingOptions,
  type MeetingMatrix,
  type SeedingMode,
  type SeedingMovementAssignment,
  type SeedingPenaltyWeights,
  type SeedingSchemaInput,
} from '../engine/tournament/seeding';
import {
  CASUAL_SEAT_TOKENS_STORAGE_KEY,
  joinCasualTable,
  type CasualSeat,
  type LiveSessionLaunchParams,
} from './casualTableClient';
import { genereerHowellSchema } from '../engine/howell-movements';
import { genereerMitchellSchema } from '../engine/pair-movements';
import { genereerMultiplexNbb93Schema } from '../engine/multiplex-nbb93-movements';
import { generateDeal } from '../engine/composer/handComposerEngine';
import { bepaalGeverEnKwetsbaarheidVoorBord } from '../engine/dealer';
import { formatHandNaarPbn, parsePBN } from '../engine/pbn';
import { sorteerLoopschemaPerSpelgroepVoorOnline } from '../components/tdTournamentSetup';
import type {
  LoopschemaData,
  LoopschemaRonde,
  LoopschemaTafel,
  LoopschemaType,
} from '../utils/importers/loopschemaImporter';
import {
  extractDdResultsFromPbn,
  formatOptimumResultTableBlock,
  formatOptimumScoreTag,
  normalizeOnlineBoardDdEntry,
  normalizeOnlineBoardDdMap,
  type OnlineBoardDdMap,
} from '../utils/onlineBoardDd';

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
  tdId?: string;
  canManage?: boolean;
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
  pairNumber?: number;
  playerName: string;
  partnerName?: string;
  status: OnlineRegistrationStatus;
  isRobot?: boolean;
  createdAt?: number;
  updatedAt?: number;
}

export type OnlineTournamentViewerRole = 'public' | 'participant' | 'td';
export type OnlineMovementType = 'HOWELL' | 'MITCHELL' | 'MULTIPLEX' | 'CUSTOM_JSON';

export interface OnlineParticipantResult {
  rank?: number;
  score?: number;
  percentage?: number;
  imps?: number;
  summary?: string;
}

export interface OnlineMovementAssignment {
  round: number;
  tableId: string;
  nsPairId: string | 'BYE';
  ewPairId: string | 'BYE';
  boardGroup: string | number;
}

export interface OnlineMovementSummary {
  type: OnlineMovementType;
  pairCount: number;
  hasBye: boolean;
  rounds: number;
  boardsPerRound: number;
  tableCount?: number;
  name?: string;
  assignments?: OnlineMovementAssignment[];
  raw?: unknown;
}

export interface OnlineSeatingAssignment {
  pairNo: number;
  pairId: string | null;
  label?: string;
}

export type OnlineTournamentBoardSource = 'GENERATED' | 'PBN_IMPORT';

export interface StoredOnlineBoards {
  source: OnlineTournamentBoardSource;
  count: number;
  pbnText?: string;
  ddResults?: Record<string, unknown>;
  updatedAt?: number | string;
}

export interface OnlineTournamentBoardSummary {
  boardNo: number;
  dealer?: string;
  vulnerable?: string;
  deal?: string;
  hasDd?: boolean;
  parScoreNs?: string;
}

export type OnlineRuntimeTableStatus = 'READY' | 'PLAYING' | 'PAUSED' | 'FINISHED';
export type OnlineSeatCode = 'N' | 'E' | 'S' | 'W';

export interface OnlineRuntimeTable {
  tableId: string;
  nsPair: string;
  ewPair: string;
  status: OnlineRuntimeTableStatus;
  boardProgress?: string;
}

export interface OnlineTournamentFlag {
  flagId: string;
  tableId?: string;
  boardNo?: number;
  reason: string;
  status: 'OPEN' | 'RESOLVED' | string;
  resolution?: string;
  createdAt?: number;
}

export interface OnlineStandingRow {
  rank: number;
  pairId: string;
  pairLabel: string;
  score?: number;
  percentage?: number;
  imps?: number;
  boardsPlayed?: number;
}

export interface OnlineCompetitionTeam {
  id: string;
  label: string;
  members: string[];
}

export interface OnlineCompetitionSummary {
  id: string;
  name: string;
  tournamentIds?: string[];
  url?: string;
  minSessionsForRanking?: number;
  missedSessionPercentage?: number;
  teams?: OnlineCompetitionTeam[];
}

export interface OnlineCompetitionStandingRow {
  rank: number | null;
  pairId: string;
  pairLabel: string;
  tournamentsPlayed: number;
  totalScore?: number;
  averagePercentage?: number;
  impTotal?: number;
  qualified?: boolean;
}

export interface OnlineCompetitionDetail {
  competition: OnlineCompetitionSummary;
  scoringFormat: OnlineTournamentFormat;
  tournamentCount: number;
  standings: OnlineCompetitionStandingRow[];
}

export interface OnlinePairResultDetail {
  pairId: string;
  pairLabel?: string;
  rank?: number;
  score?: number;
  percentage?: number;
  imps?: number;
  pbn?: string;
}

export type IntegrityAlertSeverity = 'low' | 'high';
export type IntegrityAlertCode = 'SAME_BROWSER' | 'SIMILAR_DEVICE' | 'FOCUS_LOSS';

export interface OnlineIntegrityAlert {
  id: string;
  code: IntegrityAlertCode;
  severity: IntegrityAlertSeverity;
  players: Array<{
    pairId: string;
    seatLabel: string;
    name?: string;
  }>;
  tableId?: string;
  boardNo?: number;
  awayCount?: number;
  awayMs?: number;
  count: number;
  firstSeenAt: number;
  lastSeenAt: number;
}

export interface OnlineIntegritySignalPayload {
  type: 'device' | 'focus_loss';
  seatLabel?: string;
  tableId?: string;
  boardNo?: number;
  deviceId?: string;
  deviceSignature?: string;
  awayCount?: number;
  awayMs?: number;
}

export interface OnlineTournamentDetail extends OnlineTournamentSummary {
  registrations: OnlineRegistration[];
  pendingCount?: number;
  role?: OnlineTournamentViewerRole;
  myRegistration?: OnlineRegistration | null;
  approvedRegistrations?: OnlineRegistration[];
  myResult?: OnlineParticipantResult | null;
  movement?: OnlineMovementSummary | null;
  boardsCount?: number;
  boards?: OnlineTournamentBoardSummary[];
  storedBoards?: StoredOnlineBoards;
  boardsUpdatedAt?: number | string;
  seating?: OnlineSeatingAssignment[];
  currentRound?: number;
  currentAssignment?: OnlineMovementAssignment | null;
  tables?: OnlineRuntimeTable[];
  flags?: OnlineTournamentFlag[];
  integrityAlerts?: OnlineIntegrityAlert[];
  standings?: OnlineStandingRow[];
  expiresAt?: string;
  sessionPbn?: string;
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

export interface OnlineClientResponseLog {
  url: string;
  method: string;
  status: number | null;
  ok: boolean;
  errorCode?: string;
  data: unknown;
  timestamp: string;
}

const responseListeners = new Set<(entry: OnlineClientResponseLog) => void>();

/**
 * Registreert een globale listener voor elke API-respons van onlineTournamentClient
 * (gebruikt door het ⚙ Geavanceerd / Debug-paneel in TdDashboard).
 */
export function subscribeOnlineClientResponse(
  listener: (entry: OnlineClientResponseLog) => void
): () => void {
  responseListeners.add(listener);
  return () => {
    responseListeners.delete(listener);
  };
}

function emitOnlineClientResponse(
  entry: OnlineClientResponseLog,
  opts?: OnlineTournamentClientOptions
): void {
  try {
    opts?.onLastResponse?.(entry);
  } catch {
    // Debug-hook mag API-calls nooit breken
  }
  for (const listener of responseListeners) {
    try {
      listener(entry);
    } catch {
      // Debug-hook mag API-calls nooit breken
    }
  }
}

export interface OnlineTournamentClientOptions {
  workerUrl?: string;
  fetchImpl?: typeof fetch;
  adminKey?: string;
  tdAuthToken?: string;
  onLastResponse?: (entry: OnlineClientResponseLog) => void;
}

export class OnlineTournamentApiError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details?: string;

  constructor(code: string, message: string, status: number, details?: string) {
    super(message);
    this.name = 'OnlineTournamentApiError';
    this.code = code;
    this.status = status;
    if (details) {
      this.details = details;
    }
  }
}

export function formatOnlineTournamentApiError(
  err: OnlineTournamentApiError,
  baseLabel: string
): string {
  const parts: string[] = [];
  if (err.code) parts.push(err.code);
  if (err.message && err.message !== err.code) parts.push(err.message);
  if (err.details && err.details !== err.message && err.details !== err.code) {
    parts.push(err.details);
  }
  return parts.length > 0 ? `${baseLabel} (${parts.join(' — ')})` : baseLabel;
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

export function isTournamentTdToken(token: string | null | undefined): boolean {
  return typeof token === 'string' && token.trim().startsWith('tdk_');
}

export function resolveEffectiveTdToken(
  tournamentId: string,
  providedToken?: string | null
): string {
  const trimmedProvided = typeof providedToken === 'string' ? providedToken.trim() : '';
  if (isTournamentTdToken(trimmedProvided)) {
    return trimmedProvided;
  }
  const stored = tournamentId.trim() ? getStoredTdToken(tournamentId.trim()) : null;
  if (stored && isTournamentTdToken(stored)) {
    return stored.trim();
  }
  if (stored && stored.trim().length > 0) {
    return stored.trim();
  }
  return trimmedProvided;
}

function requireTournamentId(tournamentId: string): string {
  const trimmed = tournamentId.trim();
  if (!trimmed) {
    throw new OnlineTournamentApiError(
      'INVALID_TOURNAMENT_ID',
      'Tournament ID is required',
      400
    );
  }
  return trimmed;
}

function buildTdAuthHeaders(
  tournamentId: string,
  tdToken: string | null | undefined,
  opts?: OnlineTournamentClientOptions,
  includeJson = false
): Record<string, string> {
  const headers: Record<string, string> = {};
  if (includeJson) {
    headers['Content-Type'] = 'application/json';
  }
  const effectiveTdToken = resolveEffectiveTdToken(tournamentId, tdToken);
  if (effectiveTdToken) {
    headers['X-TD-Token'] = effectiveTdToken;
  }
  const bearerToken = opts?.tdAuthToken?.trim() ?? '';
  if (bearerToken) {
    headers.Authorization = `Bearer ${bearerToken}`;
  }
  const adminKey = opts?.adminKey?.trim() ?? '';
  if (adminKey) {
    headers['X-Admin-Key'] = adminKey;
  }
  return headers;
}

export function getStoredTdToken(tournamentId: string): string | null {
  const trimmedId = tournamentId.trim();
  if (!trimmedId) return null;
  return readTokenMap(TD_TOKENS_STORAGE_KEY)[trimmedId] ?? null;
}

export function saveStoredTdToken(tournamentId: string, token: string): void {
  const trimmedId = tournamentId.trim();
  const trimmedToken = token.trim();
  if (!trimmedId || !trimmedToken) return;
  const map = readTokenMap(TD_TOKENS_STORAGE_KEY);
  const existing = map[trimmedId];
  if (existing && isTournamentTdToken(existing) && !isTournamentTdToken(trimmedToken)) {
    return;
  }
  map[trimmedId] = trimmedToken;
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

const TD_PAIR_TOKENS_STORAGE_KEY = 'mybridge_td_pair_tokens';

function readNestedTokenMap(): Record<string, Record<string, string>> {
  const storage = getSafeStorage();
  if (!storage) return {};
  try {
    const raw = storage.getItem(TD_PAIR_TOKENS_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: Record<string, Record<string, string>> = {};
    for (const [tid, inner] of Object.entries(parsed as Record<string, unknown>)) {
      if (!inner || typeof inner !== 'object' || Array.isArray(inner)) continue;
      const cleanInner: Record<string, string> = {};
      for (const [pid, tok] of Object.entries(inner as Record<string, unknown>)) {
        if (typeof tok === 'string' && tok.trim().length > 0) {
          cleanInner[pid] = tok.trim();
        }
      }
      out[tid] = cleanInner;
    }
    return out;
  } catch {
    return {};
  }
}

function writeNestedTokenMap(map: Record<string, Record<string, string>>): void {
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    storage.setItem(TD_PAIR_TOKENS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Opslag kan geblokkeerd zijn in private browsing / sandbox iframe
  }
}

export function getStoredTdPairTokensForTournament(tournamentId: string): Record<string, string> {
  if (!tournamentId) return {};
  return { ...(readNestedTokenMap()[tournamentId] ?? {}) };
}

export function getStoredTdPairToken(tournamentId: string, pairId: string): string | null {
  if (!tournamentId || !pairId) return null;
  return readNestedTokenMap()[tournamentId]?.[pairId] ?? null;
}

export function saveStoredTdPairToken(
  tournamentId: string,
  pairId: string,
  participantToken: string
): void {
  const tid = tournamentId.trim();
  const pid = pairId.trim();
  const tok = participantToken.trim();
  if (!tid || !pid || !tok) return;
  const all = readNestedTokenMap();
  all[tid] = { ...(all[tid] ?? {}), [pid]: tok };
  writeNestedTokenMap(all);
}

export function removeStoredTdPairToken(tournamentId: string, pairId: string): void {
  const tid = tournamentId.trim();
  const pid = pairId.trim();
  if (!tid || !pid) return;
  const all = readNestedTokenMap();
  if (!all[tid] || !(pid in all[tid])) return;
  const nextInner = { ...all[tid] };
  delete nextInner[pid];
  if (Object.keys(nextInner).length === 0) {
    delete all[tid];
  } else {
    all[tid] = nextInner;
  }
  writeNestedTokenMap(all);
}

export type ParticipantPlayerSlot = 'player1' | 'player2';

const PARTICIPANT_PLAYER_SLOT_STORAGE_KEY = 'mybridge_participant_player_slot';

function makeParticipantSlotKey(tournamentId: string, participantToken: string): string {
  return `${tournamentId.trim()}:${participantToken.trim()}`;
}

export function getStoredParticipantPlayerSlot(
  tournamentId: string,
  participantToken: string
): ParticipantPlayerSlot | null {
  const tid = tournamentId.trim();
  const tok = participantToken.trim();
  if (!tid || !tok) return null;
  const val = readTokenMap(PARTICIPANT_PLAYER_SLOT_STORAGE_KEY)[makeParticipantSlotKey(tid, tok)];
  return val === 'player1' || val === 'player2' ? val : null;
}

export function saveStoredParticipantPlayerSlot(
  tournamentId: string,
  participantToken: string,
  slot: ParticipantPlayerSlot
): void {
  const tid = tournamentId.trim();
  const tok = participantToken.trim();
  if (!tid || !tok) return;
  const map = readTokenMap(PARTICIPANT_PLAYER_SLOT_STORAGE_KEY);
  map[makeParticipantSlotKey(tid, tok)] = slot;
  writeTokenMap(PARTICIPANT_PLAYER_SLOT_STORAGE_KEY, map);
}

export function clearStoredParticipantPlayerSlot(
  tournamentId: string,
  participantToken: string
): void {
  const tid = tournamentId.trim();
  const tok = participantToken.trim();
  if (!tid || !tok) return;
  const map = readTokenMap(PARTICIPANT_PLAYER_SLOT_STORAGE_KEY);
  const key = makeParticipantSlotKey(tid, tok);
  if (!(key in map)) return;
  delete map[key];
  writeTokenMap(PARTICIPANT_PLAYER_SLOT_STORAGE_KEY, map);
}

/**
 * Verwijdert alle lokale browser-opslag (tdk_..., deelnemertokens, paar-ID's,
 * spelerslots, tafel-stoeltokens en lastSeq-sleutels) die aan één `tournamentId`
 * gekoppeld zijn, zonder andere toernooien of losse netwerktafels te raken.
 */
export function cleanupLocalStorageForTournament(tournamentId: string): void {
  const tid = tournamentId.trim();
  if (!tid) return;

  const storage = getSafeStorage();
  if (storage) {
    for (const mapKey of [
      TD_TOKENS_STORAGE_KEY,
      PARTICIPANT_TOKENS_STORAGE_KEY,
      PARTICIPANT_PAIR_IDS_STORAGE_KEY,
    ]) {
      const map = readTokenMap(mapKey);
      if (tid in map) {
        delete map[tid];
        writeTokenMap(mapKey, map);
      }
    }

    const nestedPairTokens = readNestedTokenMap();
    if (tid in nestedPairTokens) {
      delete nestedPairTokens[tid];
      writeNestedTokenMap(nestedPairTokens);
    }

    const slotMap = readTokenMap(PARTICIPANT_PLAYER_SLOT_STORAGE_KEY);
    const slotPrefix = `${tid}:`;
    let slotChanged = false;
    for (const key of Object.keys(slotMap)) {
      if (key.startsWith(slotPrefix)) {
        delete slotMap[key];
        slotChanged = true;
      }
    }
    if (slotChanged) {
      writeTokenMap(PARTICIPANT_PLAYER_SLOT_STORAGE_KEY, slotMap);
    }

    try {
      const rawCasual = storage.getItem(CASUAL_SEAT_TOKENS_STORAGE_KEY);
      if (rawCasual) {
        const parsed: unknown = JSON.parse(rawCasual);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          const map = parsed as Record<string, unknown>;
          const nsPrefix = `${tid}::`;
          const tablePrefix = `${tid}-`;
          let casualChanged = false;
          for (const key of Object.keys(map)) {
            if (key.startsWith(nsPrefix) || key.startsWith(tablePrefix)) {
              delete map[key];
              casualChanged = true;
            }
          }
          if (casualChanged) {
            storage.setItem(CASUAL_SEAT_TOKENS_STORAGE_KEY, JSON.stringify(map));
          }
        }
      }
    } catch {
      // Opslag kan geblokkeerd of corrupt zijn
    }
  }

  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      const seqPrefix = `mybridge:lastSeq:${tid}:`;
      const keysToDelete: string[] = [];
      for (let i = 0; i < window.sessionStorage.length; i += 1) {
        const k = window.sessionStorage.key(i);
        if (k && k.startsWith(seqPrefix)) keysToDelete.push(k);
      }
      for (const k of keysToDelete) {
        window.sessionStorage.removeItem(k);
      }
    }
  } catch {
    // sessionStorage kan geblokkeerd zijn
  }
}

/**
 * Bepaalt de vaste windrichting (stoel) voor een speler op basis van paarrichting:
 * - NZ: player1 -> N, player2 -> S (Z)
 * - OW: player1 -> E (O), player2 -> W
 * - BYE: null
 */
export function resolveSeatForPlayerSlot(
  direction: 'NS' | 'EW' | 'BYE',
  slot: ParticipantPlayerSlot
): OnlineSeatCode | null {
  if (direction === 'NS') {
    return slot === 'player1' ? 'N' : 'S';
  }
  if (direction === 'EW') {
    return slot === 'player1' ? 'E' : 'W';
  }
  return null;
}

/**
 * Converteert OnlineSeatCode ('N'|'E'|'S'|'W') naar het TableDO/protocol-stoeltype ('N'|'O'|'Z'|'W').
 */
export function onlineSeatToTableSeat(seat: OnlineSeatCode): CasualSeat {
  if (seat === 'E') return 'O';
  if (seat === 'S') return 'Z';
  return seat;
}

export interface DirectTournamentJoinPlan {
  tournamentId: string;
  tableId: string;
  round: number;
  seat: CasualSeat;
  onlineSeat: OnlineSeatCode;
  direction: 'NS' | 'EW';
  playerName: string;
}

/**
 * Bepaalt voor een toernooideelnemer (player1 of player2) het exacte tableId,
 * de stoel (N/O/Z/W) en de bekende spelernaam voor de actuele ronde.
 */
export function resolveDirectTournamentJoinPlan(
  detail: OnlineTournamentDetail | null | undefined,
  slot: ParticipantPlayerSlot,
  opts?: { pairId?: string; round?: number }
): DirectTournamentJoinPlan | null {
  if (!detail) return null;
  const resolved = resolveParticipantTableForRound(detail, opts);
  if (!resolved || resolved.direction === 'BYE') return null;
  const onlineSeat = resolveSeatForPlayerSlot(resolved.direction, slot);
  if (!onlineSeat) return null;
  const myReg = detail.myRegistration;
  const chosenName =
    slot === 'player1'
      ? (myReg?.playerName ?? '').trim()
      : (myReg?.partnerName ?? '').trim();
  const fallbackName =
    chosenName || (myReg?.playerName ?? '').trim() || `#${resolved.pairNo}`;
  return {
    tournamentId: detail.id,
    tableId: resolved.tableId,
    round: resolved.round,
    seat: onlineSeatToTableSeat(onlineSeat),
    onlineSeat,
    direction: resolved.direction,
    playerName: fallbackName,
  };
}

export type DirectTournamentJoinBlockReason =
  | 'MISSING_TOURNAMENT_ID'
  | 'MISSING_PARTICIPANT_TOKEN'
  | 'MISSING_PLAYER_SLOT'
  | 'MISSING_LAUNCH_HANDLER'
  | 'MISSING_SEATING_OR_ASSIGNMENT'
  | 'BYE_ROUND'
  | 'JOIN_API_ERROR';

export interface DirectTournamentJoinDiagnostic {
  reason: DirectTournamentJoinBlockReason;
  tournamentId: string;
  hasParticipantToken: boolean;
  selectedMember: ParticipantPlayerSlot | null;
  currentRound: number | null;
  pairId: string | null;
  pairNo: number | null;
  tableId: string | null;
  direction: 'NS' | 'EW' | 'BYE' | null;
  seatingCount: number;
  assignmentsCount: number;
  errorCode?: string;
  errorMessage?: string;
}

export interface EvaluateDirectTournamentJoinInput {
  tournamentId: string;
  participantToken: string | null | undefined;
  selectedMember: ParticipantPlayerSlot | null | undefined;
  currentRound: number | string | null | undefined;
  pairId?: string | null;
  pairNo?: number | string | null;
  tableId: string | null | undefined;
  direction: 'NS' | 'EW' | 'BYE' | null | undefined;
  player1Name?: string | null;
  player2Name?: string | null;
  pairLabel?: string | null;
  seatingCount?: number;
  assignmentsCount?: number;
  hasLaunchHandler: boolean;
}

export type EvaluateDirectTournamentJoinResult =
  | {
      ok: true;
      plan: DirectTournamentJoinPlan & { participantToken: string };
    }
  | {
      ok: false;
      diagnostic: DirectTournamentJoinDiagnostic;
    };

/**
 * Valideert alle velden die nodig zijn om direct op een toernooistoel plaats te nemen.
 * Geeft altijd óf een volledig join-plan terug óf een expliciete diagnose (nooit stil falen).
 */
export function evaluateDirectTournamentJoin(
  input: EvaluateDirectTournamentJoinInput
): EvaluateDirectTournamentJoinResult {
  const tournamentId = (input.tournamentId ?? '').trim();
  const participantToken = (input.participantToken ?? '').trim();
  const selectedMember: ParticipantPlayerSlot | null =
    input.selectedMember === 'player1' || input.selectedMember === 'player2'
      ? input.selectedMember
      : null;
  const parsedRound = asFiniteNumber(input.currentRound);
  const currentRound =
    parsedRound !== undefined && Number.isInteger(parsedRound) && parsedRound >= 1
      ? parsedRound
      : null;
  const parsedPairNo = asFiniteNumber(input.pairNo);
  const pairNo =
    parsedPairNo !== undefined && Number.isInteger(parsedPairNo) && parsedPairNo >= 1
      ? parsedPairNo
      : null;
  const pairId = asIdString(input.pairId) ?? null;
  const tableId = asNonEmptyString(input.tableId) ?? null;
  const direction =
    input.direction === 'NS' || input.direction === 'EW' || input.direction === 'BYE'
      ? input.direction
      : null;
  const seatingCount = typeof input.seatingCount === 'number' ? input.seatingCount : 0;
  const assignmentsCount = typeof input.assignmentsCount === 'number' ? input.assignmentsCount : 0;

  const makeDiag = (
    reason: DirectTournamentJoinBlockReason
  ): EvaluateDirectTournamentJoinResult => ({
    ok: false,
    diagnostic: {
      reason,
      tournamentId,
      hasParticipantToken: participantToken.length > 0,
      selectedMember,
      currentRound,
      pairId,
      pairNo,
      tableId,
      direction,
      seatingCount,
      assignmentsCount,
    },
  });

  if (!tournamentId) return makeDiag('MISSING_TOURNAMENT_ID');
  if (!participantToken) return makeDiag('MISSING_PARTICIPANT_TOKEN');
  if (!selectedMember) return makeDiag('MISSING_PLAYER_SLOT');
  if (!input.hasLaunchHandler) return makeDiag('MISSING_LAUNCH_HANDLER');
  if (direction === 'BYE') return makeDiag('BYE_ROUND');
  if (!tableId || !direction) return makeDiag('MISSING_SEATING_OR_ASSIGNMENT');

  const onlineSeat = resolveSeatForPlayerSlot(direction, selectedMember);
  if (!onlineSeat) return makeDiag('MISSING_SEATING_OR_ASSIGNMENT');

  const chosenName =
    (selectedMember === 'player1' ? input.player1Name : input.player2Name)?.trim() ||
    (input.pairLabel ?? '').trim() ||
    (pairNo !== null ? `#${pairNo}` : 'Speler');

  return {
    ok: true,
    plan: {
      tournamentId,
      participantToken,
      tableId,
      round: currentRound ?? 1,
      seat: onlineSeatToTableSeat(onlineSeat),
      onlineSeat,
      direction,
      playerName: chosenName,
    },
  };
}

export type JoinDirectTournamentSeatResult =
  | { ok: true; launch: LiveSessionLaunchParams }
  | { ok: false; errorCode: string; errorMessage?: string };

function getUrlParticipantToken(tournamentId: string): string | null {
  const cleanTournamentId = tournamentId.trim();
  if (!cleanTournamentId || typeof window === 'undefined' || !window.location?.search) {
    return null;
  }
  try {
    const params = new URLSearchParams(window.location.search);
    const urlTid = params.get('onlineTournament')?.trim() ?? '';
    const urlTok = params.get('token')?.trim() ?? '';
    return urlTid === cleanTournamentId && urlTok ? urlTok : null;
  } catch {
    return null;
  }
}

/**
 * Claimt/joint rechtstreeks de toegewezen stoel van een toernooideelnemer met
 * diens bekende naam en windrichting (zonder vrije-tafel-lobby of stoelkeuze).
 */
export async function joinDirectTournamentSeat(params: {
  tournamentId: string;
  participantToken: string;
  tableId: string;
  round: number;
  seat: CasualSeat;
  playerName: string;
  workerUrl?: string;
  fetchImpl?: typeof fetch;
}): Promise<JoinDirectTournamentSeatResult> {
  const effectiveWorkerUrl = resolveBaseUrl({
    ...(params.workerUrl ? { workerUrl: params.workerUrl } : {}),
  });
  const cleanTournamentId = params.tournamentId.trim();
  const cleanParticipantToken =
    params.participantToken.trim() ||
    (cleanTournamentId
      ? (getStoredParticipantToken(cleanTournamentId) ??
        getUrlParticipantToken(cleanTournamentId) ??
        '')
      : '');
  if (!cleanParticipantToken) {
    return {
      ok: false,
      errorCode: 'MISSING_PARTICIPANT_TOKEN',
      errorMessage: 'Participant token is missing',
    };
  }
  const res = await joinCasualTable(
    params.tableId,
    {
      name: params.playerName.trim(),
      seat: params.seat,
      ...(cleanTournamentId ? { tournamentId: cleanTournamentId } : {}),
      participantToken: cleanParticipantToken,
    },
    {
      workerUrl: effectiveWorkerUrl,
      participantToken: cleanParticipantToken,
      ...(params.fetchImpl ? { fetchImpl: params.fetchImpl } : {}),
    }
  );
  if (!res.ok) {
    return {
      ok: false,
      errorCode: res.errorCode,
      ...(res.errorMessage ? { errorMessage: res.errorMessage } : {}),
    };
  }
  return {
    ok: true,
    launch: {
      serverUrl: effectiveWorkerUrl,
      tableId: res.tableId,
      token: res.token,
      seat: res.seat,
      name: params.playerName.trim(),
      tournamentId: cleanTournamentId,
      participantToken: cleanParticipantToken,
      round: params.round,
    },
  };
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

function asIdString(value: unknown): string | undefined {
  if (typeof value === 'string' && value.trim().length > 0) {
    return value.trim();
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value);
  }
  return undefined;
}

function asFiniteNumber(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed.length > 0 && /^-?\d+(\.\d+)?$/.test(trimmed)) {
      const parsed = Number(trimmed);
      if (Number.isFinite(parsed)) {
        return parsed;
      }
    }
  }
  return undefined;
}

export function normalizeOnlineRegistration(raw: unknown): OnlineRegistration {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const id =
    asIdString(obj.pairId) ??
    asIdString(obj.registrationId) ??
    asIdString(obj.id) ??
    '';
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
  const pairNumber = asFiniteNumber(obj.pairNumber) ?? asFiniteNumber(obj.pairNo);
  return {
    id,
    pairId: id,
    ...(pairNumber !== undefined ? { pairNumber } : {}),
    playerName,
    ...(partnerName ? { partnerName } : {}),
    status: normalizeRegistrationStatus(obj.status),
    ...(obj.isRobot === true ? { isRobot: true } : {}),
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
  const ownerObj =
    obj.owner && typeof obj.owner === 'object' && !Array.isArray(obj.owner)
      ? (obj.owner as Record<string, unknown>)
      : obj.td && typeof obj.td === 'object' && !Array.isArray(obj.td)
        ? (obj.td as Record<string, unknown>)
        : null;
  const tdId =
    asNonEmptyString(obj.tdId) ??
    asNonEmptyString(obj.ownerTdId) ??
    asNonEmptyString(obj.ownerId) ??
    (ownerObj ? asNonEmptyString(ownerObj.tdId) ?? asNonEmptyString(ownerObj.id) : undefined);
  const canManage =
    typeof obj.canManage === 'boolean'
      ? obj.canManage
      : typeof obj.isOwner === 'boolean'
        ? obj.isOwner
        : typeof obj.ownedByMe === 'boolean'
          ? obj.ownedByMe
          : undefined;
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
    ...(tdId ? { tdId } : {}),
    ...(canManage !== undefined ? { canManage } : {}),
    admissionMode: normalizeAdmissionMode(obj.admissionMode),
    requiresJoinCode,
    status: normalizeStatus(obj.status),
    approvedCount,
    ...(pendingCount !== undefined ? { pendingCount } : {}),
    ...(asFiniteNumber(obj.createdAt) !== undefined ? { createdAt: asFiniteNumber(obj.createdAt) } : {}),
    ...(asFiniteNumber(obj.updatedAt) !== undefined ? { updatedAt: asFiniteNumber(obj.updatedAt) } : {}),
  };
}

function formatErrorDetails(value: unknown): string | undefined {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }
  if (Array.isArray(value)) {
    const items = value
      .map((item) => {
        if (typeof item === 'string') return item.trim();
        if (item && typeof item === 'object') {
          const obj = item as Record<string, unknown>;
          return (
            asNonEmptyString(obj.message) ??
            asNonEmptyString(obj.detail) ??
            JSON.stringify(item)
          );
        }
        return item === null || item === undefined ? '' : String(item);
      })
      .filter((s) => s.length > 0);
    return items.length > 0 ? items.join('; ') : undefined;
  }
  if (value && typeof value === 'object') {
    try {
      const json = JSON.stringify(value);
      return json && json !== '{}' ? json : undefined;
    } catch {
      return undefined;
    }
  }
  return undefined;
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
    const details = formatErrorDetails(obj.details);
    return new OnlineTournamentApiError(code, message, status, details);
  }
  return new OnlineTournamentApiError(`HTTP_${status}`, `HTTP ${status}`, status);
}

async function requestJson(
  url: string,
  init: RequestInit,
  opts?: OnlineTournamentClientOptions
): Promise<unknown> {
  const fetchFn = resolveFetch(opts);
  const method = (init.method ?? 'GET').toUpperCase();
  let response: Response;
  try {
    response = await fetchFn(url, init);
  } catch (err) {
    emitOnlineClientResponse(
      {
        url,
        method,
        status: null,
        ok: false,
        errorCode: 'NETWORK_ERROR',
        data: { error: 'NETWORK_ERROR', message: err instanceof Error ? err.message : String(err) },
        timestamp: new Date().toISOString(),
      },
      opts
    );
    throw err;
  }
  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }
  if (!response.ok) {
    const apiErr = extractApiError(response.status, body);
    emitOnlineClientResponse(
      {
        url,
        method,
        status: response.status,
        ok: false,
        errorCode: apiErr.code,
        data: body ?? { status: response.status, errorCode: apiErr.code },
        timestamp: new Date().toISOString(),
      },
      opts
    );
    throw apiErr;
  }
  if (body && typeof body === 'object' && (body as Record<string, unknown>).ok === false) {
    const apiErr = extractApiError(response.status, body);
    emitOnlineClientResponse(
      {
        url,
        method,
        status: response.status,
        ok: false,
        errorCode: apiErr.code,
        data: body,
        timestamp: new Date().toISOString(),
      },
      opts
    );
    throw apiErr;
  }
  emitOnlineClientResponse(
    {
      url,
      method,
      status: response.status,
      ok: true,
      data: body ?? { status: response.status, ok: true },
      timestamp: new Date().toISOString(),
    },
    opts
  );
  return body;
}

export type TdOpenResolution =
  | { action: 'open'; token: string; source: 'session' | 'stored' }
  | { action: 'recover' };

/**
 * Bepaalt of een toernooi direct kan worden geopend voor de actieve TD-sessie
 * (bijv. na overdracht zonder aparte per-toernooi-code in localStorage) of dat
 * een herstelcode nodig is.
 */
export function resolveTdOpenTarget(
  tournament: Pick<OnlineTournamentSummary, 'id' | 'tdId' | 'canManage'>,
  tdSession: { tdToken?: string | null; tdId?: string | null } | null | undefined,
  storedTdToken?: string | null
): TdOpenResolution {
  const sessionToken = tdSession?.tdToken?.trim() ?? '';
  const storedToken = storedTdToken?.trim() ?? '';
  const sessionTdId = tdSession?.tdId?.trim().toLowerCase() ?? '';
  const tournamentTdId = tournament.tdId?.trim().toLowerCase() ?? '';

  if (tournament.canManage === true && sessionToken) {
    return { action: 'open', token: sessionToken, source: 'session' };
  }
  if (sessionToken && tournamentTdId && sessionTdId && tournamentTdId === sessionTdId) {
    return { action: 'open', token: sessionToken, source: 'session' };
  }
  if (tournamentTdId && sessionTdId && tournamentTdId !== sessionTdId) {
    return { action: 'recover' };
  }
  if (sessionToken) {
    return { action: 'open', token: sessionToken, source: 'session' };
  }
  if (storedToken) {
    return { action: 'open', token: storedToken, source: 'stored' };
  }
  return { action: 'recover' };
}

export async function fetchOnlineTournaments(
  opts?: OnlineTournamentClientOptions & { tdAuthToken?: string }
): Promise<OnlineTournamentSummary[]> {
  const baseUrl = resolveBaseUrl(opts);
  const authToken = opts?.tdAuthToken?.trim() ?? '';
  const init: RequestInit = authToken
    ? { method: 'GET', headers: { Authorization: `Bearer ${authToken}` } }
    : { method: 'GET' };
  const data = await requestJson(`${baseUrl}/tournaments`, init, opts);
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

/**
 * Bepaalt de effectieve TD-weergavenaam bij het aanmaken van een toernooi.
 * Volgorde: ingevuld veld (trimmed) -> displayName van ingelogde TD ->
 * deel vóór `@` van het TD-account (email) -> `"Wedstrijdleider"`.
 */
export function resolveTdDisplayNameFallback(params: {
  tdName?: string | null;
  sessionDisplayName?: string | null;
  accountEmail?: string | null;
}): string {
  const manual = (params.tdName ?? '').trim();
  if (manual) return manual;

  const sessionName = (params.sessionDisplayName ?? '').trim();
  if (sessionName) return sessionName;

  const rawAccount = (params.accountEmail ?? '').trim();
  if (rawAccount) {
    const atIndex = rawAccount.indexOf('@');
    const localPart = (atIndex >= 0 ? rawAccount.slice(0, atIndex) : rawAccount).trim();
    if (localPart) return localPart;
  }

  return 'Wedstrijdleider';
}

export async function createOnlineTournament(
  input: CreateOnlineTournamentInput,
  opts?: OnlineTournamentClientOptions & {
    tdAuthToken?: string;
    tdDisplayName?: string;
    tdEmail?: string;
  }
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
  const resolvedTdDisplayName = resolveTdDisplayNameFallback({
    tdName: input.tdName,
    sessionDisplayName: opts?.tdDisplayName,
    accountEmail: opts?.tdEmail,
  });
  const payload: Record<string, unknown> = {
    title: input.title.trim(),
    dateIso,
    scoringFormat: input.format,
    rounds: Number(input.rounds),
    boardsPerRound: Number(input.boardsPerRound),
    ...(maxPairsNum !== undefined ? { maxPairs: maxPairsNum } : {}),
    tdDisplayName: resolvedTdDisplayName,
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
  const rawTokenCandidate = asNonEmptyString(data.token);
  const tdToken =
    asNonEmptyString(data.tdToken) ??
    asNonEmptyString(data.tournamentTdToken) ??
    (rawTokenCandidate && isTournamentTdToken(rawTokenCandidate) ? rawTokenCandidate : undefined) ??
    '';
  const tdRecoveryCode = asNonEmptyString(data.tdRecoveryCode) ?? '';

  if (tournament.id && tdToken) {
    saveStoredTdToken(tournament.id, tdToken);
  }

  return { tournament, tdToken, tdRecoveryCode };
}

function normalizeViewerRole(
  value: unknown,
  hasTdToken: boolean,
  hasParticipantToken: boolean
): OnlineTournamentViewerRole {
  if (typeof value === 'string') {
    const lower = value.trim().toLowerCase();
    if (lower === 'td') return 'td';
    if (lower === 'participant' || lower === 'player') return 'participant';
    if (lower === 'public' || lower === 'visitor' || lower === 'guest') return 'public';
  }
  if (hasTdToken) return 'td';
  if (hasParticipantToken) return 'participant';
  return 'public';
}

function normalizeMovementType(value: unknown): OnlineMovementType {
  const upper = typeof value === 'string' ? value.trim().toUpperCase() : '';
  if (upper === 'HOWELL' || upper === 'MITCHELL' || upper === 'MULTIPLEX') {
    return upper;
  }
  return 'CUSTOM_JSON';
}

function toMovementPairId(value: unknown, totalPairs: number): string | 'BYE' {
  if (value === null || value === undefined) return 'BYE';
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed || trimmed.toUpperCase() === 'BYE') return 'BYE';
    const asNum = Number(trimmed);
    if (Number.isInteger(asNum) && asNum > totalPairs && totalPairs > 0) return 'BYE';
    return trimmed;
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    if (value <= 0 || (totalPairs > 0 && value > totalPairs)) return 'BYE';
    return String(value);
  }
  return 'BYE';
}

function normalizeMovementAssignments(
  raw: unknown,
  totalPairs: number
): OnlineMovementAssignment[] {
  if (!Array.isArray(raw)) return [];
  const out: OnlineMovementAssignment[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const round = asFiniteNumber(obj.round) ?? asFiniteNumber(obj.rondeNummer) ?? 1;
    const rawTableStr = asNonEmptyString(obj.tableId);
    const rawTableNum = asFiniteNumber(obj.tableId ?? obj.table ?? obj.tafelNummer);
    const tableId =
      rawTableStr && !/^\d+$/.test(rawTableStr)
        ? rawTableStr
        : rawTableNum !== undefined
          ? `T${rawTableNum}`
          : rawTableStr ?? `T${i + 1}`;
    const nsPairId = toMovementPairId(
      obj.nsPairId ??
        obj.nsPair ??
        obj.nsPairNo ??
        obj.nsPairNumber ??
        obj.nsPaar ??
        obj.ns,
      totalPairs
    );
    const ewPairId = toMovementPairId(
      obj.ewPairId ??
        obj.ewPair ??
        obj.ewPairNo ??
        obj.ewPairNumber ??
        obj.ewPaar ??
        obj.ew,
      totalPairs
    );
    const rawGroup = obj.boardGroup ?? obj.serieLetter ?? obj.spelSetNummer ?? obj.boardSet;
    const boardGroup: string | number =
      typeof rawGroup === 'number' && Number.isFinite(rawGroup)
        ? rawGroup
        : asNonEmptyString(rawGroup) ?? 1;
    out.push({ round, tableId, nsPairId, ewPairId, boardGroup });
  }
  return out;
}

function extractAssignmentsFromRoundsArray(
  rawRounds: unknown,
  totalPairs: number
): OnlineMovementAssignment[] {
  if (!Array.isArray(rawRounds)) return [];
  const out: OnlineMovementAssignment[] = [];
  for (let rIdx = 0; rIdx < rawRounds.length; rIdx += 1) {
    const roundObj = rawRounds[rIdx];
    if (!roundObj || typeof roundObj !== 'object') continue;
    const rRec = roundObj as Record<string, unknown>;
    const roundNo = asFiniteNumber(rRec.round ?? rRec.rondeNummer) ?? rIdx + 1;
    const tables = Array.isArray(rRec.tafels)
      ? rRec.tafels
      : Array.isArray(rRec.tables)
        ? rRec.tables
        : [];
    for (let tIdx = 0; tIdx < tables.length; tIdx += 1) {
      const tableObj = tables[tIdx];
      if (!tableObj || typeof tableObj !== 'object') continue;
      const tRec = tableObj as Record<string, unknown>;
      if (tRec.isDoorgeeftafel === true) continue;
      const rawTableStr = asNonEmptyString(tRec.tableId);
      const rawTableNum = asFiniteNumber(tRec.tableId ?? tRec.tafelNummer ?? tRec.table);
      const tableId =
        rawTableStr && !/^\d+$/.test(rawTableStr)
          ? rawTableStr
          : rawTableNum !== undefined
            ? `T${rawTableNum}`
            : rawTableStr ?? `T${tIdx + 1}`;
      const nsPairId = toMovementPairId(
        tRec.nsPairId ??
          tRec.nsPair ??
          tRec.nsPairNo ??
          tRec.nsPairNumber ??
          tRec.nsPaar ??
          tRec.ns,
        totalPairs
      );
      const ewPairId = toMovementPairId(
        tRec.ewPairId ??
          tRec.ewPair ??
          tRec.ewPairNo ??
          tRec.ewPairNumber ??
          tRec.ewPaar ??
          tRec.ew,
        totalPairs
      );
      const rawGroup = tRec.boardGroup ?? tRec.serieLetter ?? tRec.spelSetNummer ?? tRec.boardSet;
      const boardGroup: string | number =
        typeof rawGroup === 'number' && Number.isFinite(rawGroup)
          ? rawGroup
          : asNonEmptyString(rawGroup) ?? tIdx + 1;
      out.push({ round: roundNo, tableId, nsPairId, ewPairId, boardGroup });
    }
  }
  return out;
}

function generateRoundRobinAssignments(
  pairCount: number,
  rounds: number
): OnlineMovementAssignment[] {
  const safePairs = Math.max(2, Math.floor(pairCount));
  const safeRounds = Math.max(1, Math.floor(rounds));
  const isOdd = safePairs % 2 === 1;
  const effectivePairs = isOdd ? safePairs + 1 : safePairs;
  const circle: number[] = Array.from({ length: effectivePairs }, (_, idx) => idx + 1);
  const half = effectivePairs / 2;
  const out: OnlineMovementAssignment[] = [];

  for (let r = 0; r < safeRounds; r += 1) {
    const roundNo = r + 1;
    const rot = r % (effectivePairs - 1);
    const rotated = [circle[0]];
    for (let i = 1; i < effectivePairs; i += 1) {
      const idx = 1 + ((i - 1 + rot) % (effectivePairs - 1));
      rotated.push(circle[idx]);
    }
    for (let t = 0; t < half; t += 1) {
      const pA = rotated[t];
      const pB = rotated[effectivePairs - 1 - t];
      const swap = (t === 0 && r % 2 === 1) || (t > 0 && t % 2 === 1);
      const nsNo = swap ? pB : pA;
      const ewNo = swap ? pA : pB;
      out.push({
        round: roundNo,
        tableId: `T${t + 1}`,
        nsPairId: toMovementPairId(nsNo, safePairs),
        ewPairId: toMovementPairId(ewNo, safePairs),
        boardGroup: ((t + r) % half) + 1,
      });
    }
  }
  return out;
}

export interface OnlineMovementRegroupResult {
  assignments: OnlineMovementAssignment[];
  groupedByBoardGroup: boolean;
  conflictReason?: string;
}

/**
 * Genereert een uniek, toernooi-gebonden tafel-ID (bijv. `tour-123-T1`) zodat
 * `TableObject`-instances nooit tussen verschillende toernooien worden hergebruikt.
 * Idempotent voor ID's die al bij hetzelfde toernooi horen; herscopet oude prefixes.
 */
export function buildTournamentScopedTableId(
  tournamentId: string,
  rawTableId: string
): string {
  const cleanRaw = rawTableId.trim() || 'T1';
  const cleanTid = tournamentId.trim().replace(/[^a-zA-Z0-9_-]/g, '-').replace(/^-+|-+$/g, '');
  if (!cleanTid) {
    return cleanRaw;
  }
  const prefix = `${cleanTid}-`;
  if (cleanRaw.startsWith(prefix)) {
    return cleanRaw;
  }
  // Als een schema een tafel-ID uit een ouder toernooi bevat (bijv. `old-tour-T2`),
  // strip dan de oude prefix en koppel het tafelnummer aan het actieve toernooi.
  const trailingTableMatch = cleanRaw.match(/(?:^|[-_:])(T\d+)$/i);
  const suffix = trailingTableMatch ? trailingTableMatch[1].toUpperCase() : cleanRaw.replace(/[^a-zA-Z0-9_-]/g, '-');
  return `${prefix}${suffix}`;
}

function toLoopschemaType(type: OnlineMovementType): LoopschemaType {
  switch (type) {
    case 'MITCHELL':
      return 'mitchell';
    case 'HOWELL':
      return 'howell';
    case 'MULTIPLEX':
      return 'multiplex';
    case 'CUSTOM_JSON':
    default:
      return 'aangepast';
  }
}

function parseBoardGroupForSort(boardGroup: string | number): {
  spelSetNummer: number | null;
  serieLetter?: string;
} {
  if (typeof boardGroup === 'number' && Number.isInteger(boardGroup) && boardGroup >= 1) {
    return { spelSetNummer: boardGroup };
  }
  const text = String(boardGroup).trim();
  if (/^\d+$/.test(text)) {
    const num = Number.parseInt(text, 10);
    if (Number.isInteger(num) && num >= 1) {
      return { spelSetNummer: num };
    }
  }
  if (/^[A-Za-z]$/.test(text)) {
    const upper = text.toUpperCase();
    return { spelSetNummer: upper.charCodeAt(0) - 64, serieLetter: upper };
  }
  return { spelSetNummer: null, serieLetter: text || 'unknown' };
}

function toSortablePairKey(pairId: string): string | null {
  const trimmed = pairId.trim();
  if (!trimmed || trimmed.toUpperCase() === 'BYE') return null;
  return `P:${trimmed}`;
}

/**
 * Herbereken online `assignments` via de bestaande conflict-vrije spelgroepsorteerder
 * (`sorteerLoopschemaPerSpelgroepVoorOnline`), zodat alle tafels in dezelfde ronde
 * waar mogelijk dezelfde spelgroep spelen.
 *
 * - `BYE`-slots worden bewust uitgesloten van botsingsdetectie.
 * - Als groeperen een paar tweemaal in dezelfde ronde zou plaatsen of het gekozen
 *   aantal ronden zou wijzigen, blijft de originele ronde-indeling ongewijzigd.
 */
export function regroupOnlineMovementAssignmentsForOnline(
  assignments: OnlineMovementAssignment[],
  params: {
    type: OnlineMovementType;
    pairCount: number;
    rounds?: number;
    boardsPerRound?: number;
    tournamentId?: string;
  }
): OnlineMovementRegroupResult {
  if (assignments.length === 0) {
    return { assignments, groupedByBoardGroup: false, conflictReason: 'Geen tafels in loopschema.' };
  }

  const byRound = new Map<number, Array<{ idx: number; item: OnlineMovementAssignment }>>();
  const origByIdx = new Map<string, OnlineMovementAssignment>();
  for (let idx = 0; idx < assignments.length; idx += 1) {
    const item = assignments[idx];
    const token = String(idx);
    origByIdx.set(token, item);
    const list = byRound.get(item.round);
    if (list) {
      list.push({ idx, item });
    } else {
      byRound.set(item.round, [{ idx, item }]);
    }
  }

  const roundNumbers = Array.from(byRound.keys()).sort((a, b) => a - b);
  const maxTablesPerRound = Math.max(
    1,
    ...roundNumbers.map((r) => byRound.get(r)?.length ?? 0)
  );
  const expectedRounds = roundNumbers.length;

  const ronden: LoopschemaRonde[] = roundNumbers.map((rondeNummer) => {
    const entries = byRound.get(rondeNummer) ?? [];
    const tafels: LoopschemaTafel[] = entries.map(({ idx, item }, tIdx) => {
      const { spelSetNummer, serieLetter } = parseBoardGroupForSort(item.boardGroup);
      const nsPairKey = toSortablePairKey(item.nsPairId);
      const ewPairKey = toSortablePairKey(item.ewPairId);
      const tafel: LoopschemaTafel & { nsPairKey?: string | null; ewPairKey?: string | null } = {
        tafelNummer: tIdx + 1,
        nsPaar: null,
        ewPaar: null,
        spelSetNummer,
        ...(serieLetter !== undefined ? { serieLetter } : {}),
        spellenLabel: String(idx),
        borden: [],
        isDoorgeeftafel: false,
        nsPairKey,
        ewPairKey,
      };
      return tafel;
    });
    return { rondeNummer, tafels };
  });

  const schema: LoopschemaData = {
    id: `online-${params.type.toLowerCase()}-${params.pairCount}`,
    type: toLoopschemaType(params.type),
    naam: `${params.type} ${params.pairCount}`,
    aantalParen: Math.max(2, Math.floor(params.pairCount)),
    aantalTafels: maxTablesPerRound,
    aantalRonden: expectedRounds,
    aantalSpelgroepen: expectedRounds,
    spellenPerRonde: Math.max(1, Math.floor(params.boardsPerRound ?? 1)),
    ronden,
  };

  const result = sorteerLoopschemaPerSpelgroepVoorOnline(schema);
  if (!result.toegepast) {
    return {
      assignments,
      groupedByBoardGroup: false,
      conflictReason: result.conflictReason,
    };
  }

  if (result.schema.ronden.length !== expectedRounds) {
    return {
      assignments,
      groupedByBoardGroup: false,
      conflictReason: `Spelgroep-herberekening levert ${result.schema.ronden.length} ronden op in plaats van ${expectedRounds}.`,
    };
  }

  const regrouped: OnlineMovementAssignment[] = [];
  for (const ronde of result.schema.ronden) {
    for (const tafel of ronde.tafels) {
      const orig = tafel.spellenLabel ? origByIdx.get(tafel.spellenLabel) : undefined;
      if (!orig) {
        return {
          assignments,
          groupedByBoardGroup: false,
          conflictReason: 'Kan oorspronkelijke tafelkoppeling niet terugvinden.',
        };
      }
      regrouped.push({
        round: ronde.rondeNummer,
        tableId: params.tournamentId
          ? buildTournamentScopedTableId(params.tournamentId, `T${tafel.tafelNummer}`)
          : `T${tafel.tafelNummer}`,
        nsPairId: orig.nsPairId,
        ewPairId: orig.ewPairId,
        boardGroup: orig.boardGroup,
      });
    }
  }

  return {
    assignments: regrouped,
    groupedByBoardGroup: true,
  };
}

function generateRawOnlineMovementAssignments(params: {
  type: OnlineMovementType;
  pairCount: number;
  rounds: number;
  boardsPerRound?: number;
  tournamentId?: string;
}): OnlineMovementAssignment[] {
  const pairCount = Math.max(2, Math.floor(params.pairCount));
  const rounds = Math.max(1, Math.floor(params.rounds));
  const effectivePairs = pairCount % 2 === 1 ? pairCount + 1 : pairCount;
  const scopeTable = (raw: string): string =>
    params.tournamentId ? buildTournamentScopedTableId(params.tournamentId, raw) : raw;

  if (params.type === 'MITCHELL') {
    const tables = Math.max(2, effectivePairs / 2);
    const base = genereerMitchellSchema(tables);
    const out: OnlineMovementAssignment[] = [];
    for (let r = 0; r < rounds; r += 1) {
      const srcRound = base[r % base.length];
      for (const t of srcRound.tafels) {
        out.push({
          round: r + 1,
          tableId: scopeTable(`T${t.tafelNummer}`),
          nsPairId: toMovementPairId(t.nsPaar, pairCount),
          ewPairId: toMovementPairId(tables + t.ewPaar, pairCount),
          boardGroup: t.spelSetNummer,
        });
      }
    }
    return out;
  }

  if (params.type === 'HOWELL' && (effectivePairs === 6 || effectivePairs === 8)) {
    const tables = effectivePairs / 2;
    const base = genereerHowellSchema(tables);
    const out: OnlineMovementAssignment[] = [];
    for (let r = 0; r < rounds; r += 1) {
      const srcRound = base[r % base.length];
      for (const t of srcRound.tafels) {
        out.push({
          round: r + 1,
          tableId: scopeTable(`T${t.tafelNummer}`),
          nsPairId: toMovementPairId(t.nsPaar, pairCount),
          ewPairId: toMovementPairId(t.ewPaar, pairCount),
          boardGroup: t.spelSetNummer,
        });
      }
    }
    return out;
  }

  if (
    params.type === 'MULTIPLEX' &&
    [8, 10, 12, 14, 16].includes(effectivePairs)
  ) {
    const base = genereerMultiplexNbb93Schema(effectivePairs);
    const out: OnlineMovementAssignment[] = [];
    for (let r = 0; r < rounds; r += 1) {
      const srcRound = base[r % base.length];
      for (const t of srcRound.tafels) {
        if (t.isDoorgeeftafel) continue;
        out.push({
          round: r + 1,
          tableId: scopeTable(`T${t.tafelNummer}`),
          nsPairId: toMovementPairId(t.nsPaar, pairCount),
          ewPairId: toMovementPairId(t.ewPaar, pairCount),
          boardGroup: t.serieLetter ?? t.spelSetNummer ?? 1,
        });
      }
    }
    return out;
  }

  return generateRoundRobinAssignments(pairCount, rounds).map((row) => ({
    ...row,
    tableId: scopeTable(row.tableId),
  }));
}

/**
 * Genereert een lijst tafel-/paarkoppelingen (`assignments`) én probeert het schema
 * conflict-vrij per spelgroep te herberekenen voor online toernooien.
 */
export function generateOnlineMovementAssignmentsWithStatus(params: {
  type: OnlineMovementType;
  pairCount: number;
  rounds: number;
  boardsPerRound?: number;
  tournamentId?: string;
}): OnlineMovementRegroupResult {
  const raw = generateRawOnlineMovementAssignments(params);
  return regroupOnlineMovementAssignmentsForOnline(raw, params);
}

/**
 * Genereert een geldige lijst tafel-/paarkoppelingen (`assignments`) vanuit de bestaande
 * MyBridge movement-engines (Howell, Mitchell, Multiplex NBB '93) of round-robin fallback.
 * Past waar conflict-vrij mogelijk automatisch spelgroep-herberekening toe.
 */
export function generateOnlineMovementAssignments(params: {
  type: OnlineMovementType;
  pairCount: number;
  rounds: number;
  boardsPerRound?: number;
  tournamentId?: string;
}): OnlineMovementAssignment[] {
  return generateOnlineMovementAssignmentsWithStatus(params).assignments;
}

function normalizeMovementSummary(raw: unknown): OnlineMovementSummary | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const pairCount =
    asFiniteNumber(obj.totalPairs) ??
    asFiniteNumber(obj.pairCount) ??
    asFiniteNumber(obj.aantalParen) ??
    0;
  const rounds =
    asFiniteNumber(obj.rounds) ??
    asFiniteNumber(obj.aantalRonden) ??
    (Array.isArray(obj.ronden) ? obj.ronden.length : 0);
  const boardsPerRound =
    asFiniteNumber(obj.boardsPerRound) ?? asFiniteNumber(obj.spellenPerRonde) ?? 0;
  const tableCount =
    asFiniteNumber(obj.tableCount) ?? asFiniteNumber(obj.aantalTafels);
  const hasByeRaw = obj.isOdd ?? obj.hasBye ?? obj.oddPairs ?? obj.stilzit;
  const hasBye =
    typeof hasByeRaw === 'boolean'
      ? hasByeRaw
      : pairCount > 0
        ? pairCount % 2 === 1
        : false;
  const name = asNonEmptyString(obj.name) ?? asNonEmptyString(obj.naam);
  const directAssignments = normalizeMovementAssignments(obj.assignments, pairCount);
  const assignments =
    directAssignments.length > 0
      ? directAssignments
      : extractAssignmentsFromRoundsArray(obj.ronden ?? obj.rounds, pairCount);
  const effectiveRounds =
    rounds > 0
      ? rounds
      : assignments.length > 0
        ? Math.max(...assignments.map((a) => a.round))
        : 0;
  if (pairCount <= 0 && effectiveRounds <= 0 && !name && assignments.length === 0) return null;
  return {
    type: normalizeMovementType(obj.type ?? obj.movementType),
    pairCount,
    hasBye,
    rounds: effectiveRounds,
    boardsPerRound,
    ...(tableCount !== undefined ? { tableCount } : {}),
    ...(name ? { name } : {}),
    ...(assignments.length > 0 ? { assignments } : {}),
  };
}

function normalizeSeating(raw: unknown): OnlineSeatingAssignment[] {
  if (!Array.isArray(raw)) return [];
  const out: OnlineSeatingAssignment[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const pairNo = asFiniteNumber(obj.pairNo) ?? asFiniteNumber(obj.pairNumber) ?? out.length + 1;
    const rawPairId = obj.pairId ?? obj.registrationId ?? obj.id;
    const rawPairIdStr = asIdString(rawPairId);
    const pairId =
      !rawPairIdStr || rawPairIdStr.toUpperCase() === 'BYE' ? null : rawPairIdStr;
    const label = asNonEmptyString(obj.label);
    out.push({ pairNo, pairId, ...(label ? { label } : {}) });
  }
  return out;
}

function normalizeParticipantResult(raw: unknown): OnlineParticipantResult | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const rank = asFiniteNumber(obj.rank) ?? asFiniteNumber(obj.position);
  const score = asFiniteNumber(obj.score);
  const percentage = asFiniteNumber(obj.percentage) ?? asFiniteNumber(obj.pct);
  const imps = asFiniteNumber(obj.imps);
  const summary = asNonEmptyString(obj.summary);
  if (
    rank === undefined &&
    score === undefined &&
    percentage === undefined &&
    imps === undefined &&
    !summary
  ) {
    return null;
  }
  return {
    ...(rank !== undefined ? { rank } : {}),
    ...(score !== undefined ? { score } : {}),
    ...(percentage !== undefined ? { percentage } : {}),
    ...(imps !== undefined ? { imps } : {}),
    ...(summary ? { summary } : {}),
  };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function normalizeStoredBoards(raw: unknown): StoredOnlineBoards | null {
  if (!isPlainObject(raw)) return null;
  const sourceRaw = asNonEmptyString(raw.source)?.toUpperCase();
  const source: OnlineTournamentBoardSource =
    sourceRaw === 'PBN_IMPORT' ? 'PBN_IMPORT' : 'GENERATED';
  const count = asFiniteNumber(raw.count) ?? asFiniteNumber(raw.boardsCount);
  if (count === undefined) return null;
  const pbnText = asNonEmptyString(raw.pbnText) ?? asNonEmptyString(raw.pbn);
  const ddResults = isPlainObject(raw.ddResults) ? raw.ddResults : undefined;
  const updatedAt =
    typeof raw.updatedAt === 'number' && Number.isFinite(raw.updatedAt)
      ? raw.updatedAt
      : asNonEmptyString(raw.updatedAt);
  return {
    source,
    count,
    ...(pbnText ? { pbnText } : {}),
    ...(ddResults ? { ddResults } : {}),
    ...(updatedAt !== undefined ? { updatedAt } : {}),
  };
}

function normalizeBoardSummary(raw: unknown): OnlineTournamentBoardSummary | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const boardNo = asFiniteNumber(obj.boardNo) ?? asFiniteNumber(obj.board);
  if (boardNo === undefined) return null;
  const dealer = asNonEmptyString(obj.dealer);
  const vulnerable = asNonEmptyString(obj.vulnerable) ?? asNonEmptyString(obj.vulnerability);
  const deal = asNonEmptyString(obj.deal);
  const hasDd = typeof obj.hasDd === 'boolean' ? obj.hasDd : Boolean(obj.dd);
  const parScoreNs = asNonEmptyString(obj.parScoreNs);
  return {
    boardNo,
    ...(dealer ? { dealer } : {}),
    ...(vulnerable ? { vulnerable } : {}),
    ...(deal ? { deal } : {}),
    hasDd,
    ...(parScoreNs ? { parScoreNs } : {}),
  };
}

export async function fetchOnlineTournamentDetail(
  tournamentId: string,
  opts?: OnlineTournamentClientOptions & {
    tdToken?: string | null;
    participantToken?: string | null;
  }
): Promise<OnlineTournamentDetail> {
  const trimmedId = requireTournamentId(tournamentId);
  const baseUrl = resolveBaseUrl(opts);
  const headers: Record<string, string> = {};
  const tdTok = resolveEffectiveTdToken(trimmedId, opts?.tdToken);
  const partTok = opts?.participantToken?.trim() ?? '';
  const bearerTok = opts?.tdAuthToken?.trim() ?? '';
  if (tdTok) {
    headers['X-TD-Token'] = tdTok;
  } else if (partTok) {
    headers['X-Participant-Token'] = partTok;
  }
  if (bearerTok) {
    headers.Authorization = `Bearer ${bearerTok}`;
  }
  const data = (await requestJson(
    `${baseUrl}/tournaments/${encodeURIComponent(trimmedId)}`,
    { method: 'GET', headers },
    opts
  )) as Record<string, unknown>;

  const tournamentObj = isPlainObject(data.tournament) ? data.tournament : null;
  const runtimeObj = isPlainObject(data.runtime) ? data.runtime : null;

  const summary = normalizeOnlineTournamentSummary(data.tournament ?? data);
  const role = normalizeViewerRole(data.role, Boolean(tdTok), Boolean(partTok));

  const rawMyReg = data.myRegistration ?? data.registration ?? data.myPair;
  const myRegistration =
    rawMyReg && typeof rawMyReg === 'object' ? normalizeOnlineRegistration(rawMyReg) : null;

  const rawApproved = Array.isArray(data.approvedRegistrations) ? data.approvedRegistrations : [];
  const approvedRegistrations = rawApproved.map(normalizeOnlineRegistration);

  // Rol-afscherming: bezoekers (public) krijgen nooit een deelnemerslijst te zien
  const rawRegs =
    role === 'public'
      ? []
      : Array.isArray(data.registrations)
        ? data.registrations
        : Array.isArray(data.pairs)
          ? data.pairs
          : tournamentObj && Array.isArray(tournamentObj.registrations)
            ? (tournamentObj.registrations as unknown[])
            : role === 'participant'
              ? approvedRegistrations
              : [];
  const registrations = rawRegs.map(normalizeOnlineRegistration);

  const pendingCount =
    role === 'td' ? asFiniteNumber(data.pendingCount) ?? summary.pendingCount : undefined;
  const movement = normalizeMovementSummary(
    data.movement ?? tournamentObj?.movement ?? runtimeObj?.movement
  );
  const rawBoards = Array.isArray(data.boards) ? data.boards : [];
  const boards = rawBoards
    .map(normalizeBoardSummary)
    .filter((b): b is OnlineTournamentBoardSummary => b !== null);
  const storedBoards = Array.isArray(data.boards) ? null : normalizeStoredBoards(data.boards);
  const boardsCount =
    asFiniteNumber(data.boardsCount) ??
    asFiniteNumber(data.boardCount) ??
    storedBoards?.count ??
    (boards.length > 0 ? boards.length : undefined);
  const boardsUpdatedAt = storedBoards?.updatedAt;
  const seating = normalizeSeating(
    data.pairSeating ??
      data.seating ??
      tournamentObj?.pairSeating ??
      tournamentObj?.seating ??
      runtimeObj?.pairSeating ??
      runtimeObj?.seating
  );
  const myResult = normalizeParticipantResult(data.myResult);
  const currentAssignmentRaw =
    data.currentAssignment ??
    runtimeObj?.currentAssignment ??
    tournamentObj?.currentAssignment;
  const currentAssignment =
    currentAssignmentRaw && typeof currentAssignmentRaw === 'object' && !Array.isArray(currentAssignmentRaw)
      ? (normalizeMovementAssignments([currentAssignmentRaw], 0)[0] ?? null)
      : null;
  const currentRound =
    asFiniteNumber(data.currentRound) ??
    asFiniteNumber(runtimeObj?.currentRound) ??
    asFiniteNumber(tournamentObj?.currentRound) ??
    asFiniteNumber(data.round) ??
    currentAssignment?.round;
  const tables = normalizeRuntimeTables(
    data.tables ?? runtimeObj?.tables ?? tournamentObj?.tables
  );
  const flags = mergeTournamentFlagsAndCalls([
    data.reviewFlags,
    runtimeObj?.reviewFlags,
    tournamentObj?.reviewFlags,
    data.flags,
    runtimeObj?.flags,
    tournamentObj?.flags,
    data.tdCalls,
    runtimeObj?.tdCalls,
    tournamentObj?.tdCalls,
    data.openTdCalls,
    runtimeObj?.openTdCalls,
    tournamentObj?.openTdCalls,
    data.calls,
    runtimeObj?.calls,
    tournamentObj?.calls,
  ]);
  const resultsObj =
    data.results && typeof data.results === 'object'
      ? (data.results as Record<string, unknown>)
      : null;
  const standings = normalizeStandings(data.standings ?? resultsObj?.standings);
  const expiresAt = asNonEmptyString(data.expiresAt);
  const sessionPbn = asNonEmptyString(data.sessionPbn);

  const rawIntegrityAlerts = Array.isArray(data.integrityAlerts)
    ? data.integrityAlerts
    : [];
  const integrityAlerts: OnlineIntegrityAlert[] = rawIntegrityAlerts
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((obj) => ({
      id: asNonEmptyString(obj.id) ?? '',
      code: (
        obj.code === 'SAME_BROWSER' || obj.code === 'SIMILAR_DEVICE' || obj.code === 'FOCUS_LOSS'
          ? obj.code
          : 'FOCUS_LOSS'
      ) as IntegrityAlertCode,
      severity: (obj.severity === 'high' ? 'high' : 'low') as IntegrityAlertSeverity,
      players: Array.isArray(obj.players)
        ? obj.players
            .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === 'object'))
            .map((p) => ({
              pairId: asNonEmptyString(p.pairId) ?? '',
              seatLabel: asNonEmptyString(p.seatLabel) ?? '',
              ...(asNonEmptyString(p.name) ? { name: asNonEmptyString(p.name) } : {}),
            }))
        : [],
      ...(asNonEmptyString(obj.tableId) ? { tableId: asNonEmptyString(obj.tableId) } : {}),
      ...(asFiniteNumber(obj.boardNo) !== undefined ? { boardNo: asFiniteNumber(obj.boardNo) } : {}),
      ...(asFiniteNumber(obj.awayCount) !== undefined
        ? { awayCount: asFiniteNumber(obj.awayCount) }
        : {}),
      ...(asFiniteNumber(obj.awayMs) !== undefined ? { awayMs: asFiniteNumber(obj.awayMs) } : {}),
      count: asFiniteNumber(obj.count) ?? 1,
      firstSeenAt: asFiniteNumber(obj.firstSeenAt) ?? 0,
      lastSeenAt: asFiniteNumber(obj.lastSeenAt) ?? 0,
    }))
    .filter((a) => Boolean(a.id));

  return {
    ...summary,
    role,
    registrations,
    ...(pendingCount !== undefined ? { pendingCount } : {}),
    ...(myRegistration !== null ? { myRegistration } : {}),
    ...(approvedRegistrations.length > 0 ? { approvedRegistrations } : {}),
    ...(myResult !== null ? { myResult } : {}),
    ...(movement !== null ? { movement } : {}),
    ...(boardsCount !== undefined ? { boardsCount } : {}),
    ...(boards.length > 0 ? { boards } : {}),
    ...(storedBoards !== null ? { storedBoards } : {}),
    ...(boardsUpdatedAt !== undefined ? { boardsUpdatedAt } : {}),
    ...(seating.length > 0 ? { seating } : {}),
    ...(currentRound !== undefined ? { currentRound } : {}),
    ...(currentAssignment !== null ? { currentAssignment } : {}),
    ...(tables.length > 0 ? { tables } : {}),
    ...(flags.length > 0 ? { flags } : {}),
    ...(integrityAlerts.length > 0 ? { integrityAlerts } : {}),
    ...(standings.length > 0 ? { standings } : {}),
    ...(expiresAt ? { expiresAt } : {}),
    ...(sessionPbn ? { sessionPbn } : {}),
  };
}

/**
 * Valideert en normaliseert een geplakt CUSTOM_JSON loopschema.
 */
export function parseCustomMovementJson(
  rawText: string,
  defaultName?: string
): OnlineMovementSummary {
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new Error('EMPTY_MOVEMENT_JSON');
  }
  const parsed: unknown = JSON.parse(trimmed);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('INVALID_MOVEMENT_JSON');
  }
  const obj = parsed as Record<string, unknown>;
  const pairCount =
    asFiniteNumber(obj.totalPairs) ??
    asFiniteNumber(obj.pairCount) ??
    asFiniteNumber(obj.aantalParen) ??
    (Array.isArray(obj.pairs) ? obj.pairs.length : 0);
  const roundsFromArray = Array.isArray(obj.ronden)
    ? obj.ronden.length
    : Array.isArray(obj.rounds)
      ? obj.rounds.length
      : 0;
  const rounds =
    asFiniteNumber(obj.rounds) ??
    asFiniteNumber(obj.aantalRonden) ??
    roundsFromArray;
  const boardsPerRound =
    asFiniteNumber(obj.boardsPerRound) ?? asFiniteNumber(obj.spellenPerRonde) ?? 0;
  const tableCount = asFiniteNumber(obj.tableCount) ?? asFiniteNumber(obj.aantalTafels);
  const hasByeRaw = obj.isOdd ?? obj.hasBye ?? obj.oddPairs ?? obj.stilzit;
  const hasBye =
    typeof hasByeRaw === 'boolean'
      ? hasByeRaw
      : pairCount > 0
        ? pairCount % 2 === 1
        : false;
  if (pairCount < 2 || rounds < 1) {
    throw new Error('INVALID_MOVEMENT_JSON');
  }
  const movementType = normalizeMovementType(obj.type ?? 'CUSTOM_JSON');
  const resolvedBoards = boardsPerRound > 0 ? boardsPerRound : 4;
  const explicitAssignments = normalizeMovementAssignments(obj.assignments, pairCount);
  const roundAssignments =
    explicitAssignments.length > 0
      ? explicitAssignments
      : extractAssignmentsFromRoundsArray(obj.ronden ?? obj.rounds, pairCount);
  const assignments =
    roundAssignments.length > 0
      ? roundAssignments
      : generateOnlineMovementAssignments({
          type: movementType,
          pairCount,
          rounds,
          boardsPerRound: resolvedBoards,
        });
  const name =
    asNonEmptyString(obj.name) ??
    asNonEmptyString(obj.naam) ??
    asNonEmptyString(defaultName);
  return {
    type: movementType,
    pairCount,
    hasBye,
    rounds,
    boardsPerRound: resolvedBoards,
    ...(tableCount !== undefined ? { tableCount } : {}),
    ...(name ? { name } : {}),
    assignments,
    raw: parsed,
  };
}

/**
 * Slaat het gekozen of geïmporteerde schema op via PUT /tournaments/:id/movement.
 */
export async function saveOnlineTournamentMovement(
  tournamentId: string,
  movement: OnlineMovementSummary,
  tdToken: string,
  opts?: OnlineTournamentClientOptions
): Promise<OnlineMovementSummary> {
  const baseUrl = resolveBaseUrl(opts);
  const totalPairs = Math.max(2, Math.floor(movement.pairCount));
  const isOdd =
    typeof movement.hasBye === 'boolean' ? movement.hasBye : totalPairs % 2 === 1;
  const rounds = Math.max(1, Math.floor(movement.rounds));
  const boardsPerRound = Math.max(1, Math.floor(movement.boardsPerRound));
  const movementName =
    movement.name?.trim() || `${movement.type} ${totalPairs} (${rounds}x${boardsPerRound})`;
  const trimmedId = requireTournamentId(tournamentId);
  const rawAssignments =
    movement.assignments && movement.assignments.length > 0
      ? movement.assignments
      : generateOnlineMovementAssignments({
          type: movement.type,
          pairCount: totalPairs,
          rounds,
          boardsPerRound,
          tournamentId: trimmedId,
        });
  const assignments = rawAssignments.map((row) => ({
    ...row,
    tableId: buildTournamentScopedTableId(trimmedId, row.tableId),
  }));
  const bodyPayload = {
    type: movement.type,
    name: movementName,
    totalPairs,
    isOdd,
    rounds,
    boardsPerRound,
    assignments,
  };
  const data = (await requestJson(
    `${baseUrl}/tournaments/${encodeURIComponent(trimmedId)}/movement`,
    {
      method: 'PUT',
      headers: buildTdAuthHeaders(trimmedId, tdToken, opts, true),
      body: JSON.stringify(bodyPayload),
    },
    opts
  )) as Record<string, unknown>;
  return (
    normalizeMovementSummary(data.movement ?? data) ?? {
      ...movement,
      name: movementName,
      hasBye: isOdd,
      assignments,
    }
  );
}

export interface GeneratedOnlineBoard {
  boardNo: number;
  dealer: 'N' | 'E' | 'S' | 'W';
  vulnerable: 'None' | 'NS' | 'EW' | 'All';
  deal: string;
  dd?: Record<string, unknown>;
}

export interface SaveOnlineBoardsInput {
  mode: 'generate' | 'pbn';
  count?: number;
  pbn?: string;
  ddResults?: Record<string, unknown>;
  boards?: Array<{
    boardNo: number;
    deal: string;
    dealer?: string;
    vulnerable?: string;
    dd?: Record<string, unknown>;
  }>;
}

export interface SaveOnlineBoardsResult {
  ok: boolean;
  boardsCount: number;
  boards: OnlineTournamentBoardSummary[];
  storedBoards?: StoredOnlineBoards;
  pbnText?: string;
  updatedAt?: number | string;
}

const STRICT_ONLINE_PBN_DEAL_REGEX =
  /^[NESW]:[AKQJT2-9]*\.[AKQJT2-9]*\.[AKQJT2-9]*\.[AKQJT2-9]*(?:\s+[AKQJT2-9]*\.[AKQJT2-9]*\.[AKQJT2-9]*\.[AKQJT2-9]*){3}$/;

/**
 * Genereert willekeurige, geldige bridge-spellen met WBF Law 2 gever/kwetsbaarheid
 * en canonieke PBN [Deal]-notatie (N:S.H.D.C ...) voor PUT /tournaments/:id/boards.
 */
export function generateOnlineTournamentBoards(count: number): GeneratedOnlineBoard[] {
  const safeCount = Math.max(1, Math.min(64, Math.floor(Number(count) || 1)));
  const boards: GeneratedOnlineBoard[] = [];
  for (let boardNo = 1; boardNo <= safeCount; boardNo += 1) {
    const deal = generateDeal({});
    const { dealer, vulnerability } = bepaalGeverEnKwetsbaarheidVoorBord(boardNo);
    const dealStr = `N:${formatHandNaarPbn(deal.north)} ${formatHandNaarPbn(deal.east)} ${formatHandNaarPbn(deal.south)} ${formatHandNaarPbn(deal.west)}`;
    boards.push({
      boardNo,
      dealer,
      vulnerable: vulnerability,
      deal: dealStr,
    });
  }
  return boards;
}

/**
 * Formatteert een lijst spellen naar PBN-blokken met Board, Dealer, Vulnerable, Deal
 * en (indien aanwezig) OptimumScore + OptimumResultTable.
 */
export function formatOnlineBoardsToPbn(
  boards: readonly {
    boardNo: number;
    dealer?: string;
    vulnerable?: string;
    deal: string;
    dd?: Record<string, unknown>;
  }[],
  ddResults?: OnlineBoardDdMap
): string {
  const normalizedMap = normalizeOnlineBoardDdMap(ddResults);
  return boards
    .map((board) => {
      const boardNo = Math.max(1, Math.floor(board.boardNo) || 1);
      const info = bepaalGeverEnKwetsbaarheidVoorBord(boardNo);
      const dealer = board.dealer ?? info.dealer;
      const vulnerable = board.vulnerable ?? info.vulnerability;
      const ddEntry =
        normalizeOnlineBoardDdEntry(normalizedMap[String(boardNo)]) ??
        normalizeOnlineBoardDdEntry(board.dd);
      const lines = [
        `[Board "${boardNo}"]`,
        `[Dealer "${dealer}"]`,
        `[Vulnerable "${vulnerable}"]`,
        `[Deal "${board.deal}"]`,
      ];
      if (ddEntry) {
        const scoreTag = ddEntry.optimumScore ? formatOptimumScoreTag(ddEntry.optimumScore) : '';
        const tableBlock = formatOptimumResultTableBlock(ddEntry);
        if (scoreTag) lines.push(scoreTag);
        if (tableBlock) lines.push(tableBlock);
      }
      return lines.join('\n');
    })
    .join('\n\n');
}

export function parseOnlinePbnBoards(pbnText: string): GeneratedOnlineBoard[] {
  const trimmed = pbnText.trim();
  if (!trimmed) return [];
  const parsedDeals = parsePBN(trimmed);
  const extractedDdByBoard = extractDdResultsFromPbn(trimmed);
  const out: GeneratedOnlineBoard[] = [];
  for (const dealObj of parsedDeals) {
    const dealTag = dealObj.tags.find((tag) => tag.name.toUpperCase() === 'DEAL')?.value?.trim();
    const reconstructedDeal =
      dealObj.hands.north &&
      dealObj.hands.east &&
      dealObj.hands.south &&
      dealObj.hands.west
        ? `N:${dealObj.hands.north} ${dealObj.hands.east} ${dealObj.hands.south} ${dealObj.hands.west}`
        : '';
    const dealStr = dealTag && dealTag !== '?' ? dealTag : reconstructedDeal;
    if (!dealStr || !STRICT_ONLINE_PBN_DEAL_REGEX.test(dealStr)) {
      continue;
    }
    const boardNo =
      typeof dealObj.board === 'number' && Number.isFinite(dealObj.board) && dealObj.board > 0
        ? Math.floor(dealObj.board)
        : out.length + 1;
    const info = bepaalGeverEnKwetsbaarheidVoorBord(boardNo);
    const ddEntry = extractedDdByBoard[String(boardNo)];
    out.push({
      boardNo,
      dealer: dealObj.dealer ?? info.dealer,
      vulnerable: dealObj.vulnerable ?? info.vulnerability,
      deal: dealStr,
      ...(ddEntry ? { dd: ddEntry as Record<string, unknown> } : {}),
    });
  }
  return out;
}

/**
 * Slaat gegenereerde of uit PBN geïmporteerde spellen op volgens het StoredBoards-contract
 * van TournamentDO via PUT /tournaments/:id/boards.
 */
export async function saveOnlineTournamentBoards(
  tournamentId: string,
  input: SaveOnlineBoardsInput,
  tdToken: string,
  opts?: OnlineTournamentClientOptions
): Promise<SaveOnlineBoardsResult> {
  const baseUrl = resolveBaseUrl(opts);
  const requestedCount = Math.max(1, Math.floor(Number(input.count) || 1));
  const trimmedPbn = input.pbn?.trim() ?? '';
  const source: OnlineTournamentBoardSource =
    input.mode === 'generate' ? 'GENERATED' : 'PBN_IMPORT';

  const localBoards =
    input.mode === 'generate'
      ? input.boards && input.boards.length > 0
        ? input.boards
        : generateOnlineTournamentBoards(requestedCount)
      : input.boards && input.boards.length > 0
        ? input.boards
        : parseOnlinePbnBoards(trimmedPbn);

  const normalizedDdResults = isPlainObject(input.ddResults)
    ? (input.ddResults as OnlineBoardDdMap)
    : undefined;

  const pbnText =
    trimmedPbn.length > 0
      ? trimmedPbn
      : localBoards.length > 0
        ? formatOnlineBoardsToPbn(localBoards, normalizedDdResults)
        : '';

  const count =
    input.mode === 'generate'
      ? localBoards.length
      : input.count !== undefined && Number(input.count) > 0
        ? Math.floor(Number(input.count))
        : localBoards.length;

  const payload: Record<string, unknown> = {
    source,
    count,
    ...(pbnText ? { pbnText } : {}),
    ...(isPlainObject(input.ddResults) ? { ddResults: input.ddResults } : {}),
  };

  const trimmedId = requireTournamentId(tournamentId);
  const headers = buildTdAuthHeaders(trimmedId, tdToken, opts, true);

  const data = (await requestJson(
    `${baseUrl}/tournaments/${encodeURIComponent(trimmedId)}/boards`,
    {
      method: 'PUT',
      headers,
      body: JSON.stringify(payload),
    },
    opts
  )) as Record<string, unknown>;

  const rawBoards = Array.isArray(data.boards) ? data.boards : [];
  const boards = rawBoards
    .map(normalizeBoardSummary)
    .filter((b): b is OnlineTournamentBoardSummary => b !== null);
  const storedBoards = Array.isArray(data.boards) ? null : normalizeStoredBoards(data.boards);
  const updatedAt = storedBoards?.updatedAt;
  const boardsCount =
    asFiniteNumber(data.boardsCount) ??
    asFiniteNumber(data.boardCount) ??
    asFiniteNumber(data.count) ??
    storedBoards?.count ??
    (boards.length > 0 ? boards.length : count);
  const ok = typeof data.ok === 'boolean' ? data.ok : true;

  const effectivePbnText = storedBoards?.pbnText ?? (pbnText || undefined);

  return {
    ok,
    boardsCount,
    boards,
    ...(storedBoards !== null ? { storedBoards } : {}),
    ...(effectivePbnText ? { pbnText: effectivePbnText } : {}),
    ...(updatedAt !== undefined ? { updatedAt } : {}),
  };
}

/**
 * Bouwt opeenvolgende paarnummers 1..targetCount met expliciet BYE-slot (pairId: null) bij oneven aantal.
 * Gebruikt standaard een Fisher-Yates shuffle (`seedingMode: 'random'`, optioneel met `seed`).
 */
export function buildOnlineSeatingSlots(
  approvedRegistrations: readonly OnlineRegistration[],
  requestedPairCount?: number,
  options?: GenerateSeatingOptions & { schema?: SeedingSchemaInput | null }
): OnlineSeatingAssignment[] {
  return generateSeating(
    approvedRegistrations,
    options?.schema ?? { pairCount: requestedPairCount },
    {
      ...options,
      seedingMode: options?.seedingMode ?? 'random',
      requestedPairCount,
    }
  );
}

/**
 * Zet de interne indeling om naar het exacte tournamentDo.ts-contract:
 * `{ pairNumber: integer >= 1, pairId: "<pairId>" | "BYE" }`.
 */
export function buildPairSeatingPayload(
  seating: readonly OnlineSeatingAssignment[]
): Array<{ pairNumber: number; pairId: string }> {
  return seating.map((slot, index) => {
    const rawNo = Number(slot.pairNo);
    const pairNumber =
      Number.isFinite(rawNo) && rawNo >= 1 ? Math.floor(rawNo) : index + 1;
    const rawId = typeof slot.pairId === 'string' ? slot.pairId.trim() : '';
    const pairId = rawId && rawId.toUpperCase() !== 'BYE' ? rawId : 'BYE';
    return { pairNumber, pairId };
  });
}

/**
 * Slaat de definitieve paarindeling (incl. eventuele BYE/stilzit) op via PUT /tournaments/:id/seating
 * volgens het exacte tournamentDo.ts-contract `{ pairSeating: [{ pairNumber, pairId }] }`.
 */
export async function saveOnlineTournamentSeating(
  tournamentId: string,
  seating: readonly OnlineSeatingAssignment[],
  tdToken: string,
  opts?: OnlineTournamentClientOptions
): Promise<OnlineSeatingAssignment[]> {
  const pairSeating = buildPairSeatingPayload(seating);
  if (pairSeating.length === 0) {
    throw new OnlineTournamentApiError('INVALID_SEATING', 'pairSeating must not be empty', 400);
  }
  const trimmedId = requireTournamentId(tournamentId);
  const baseUrl = resolveBaseUrl(opts);
  const headers = buildTdAuthHeaders(trimmedId, tdToken, opts, true);
  const data = (await requestJson(
    `${baseUrl}/tournaments/${encodeURIComponent(trimmedId)}/seating`,
    {
      method: 'PUT',
      headers,
      body: JSON.stringify({ pairSeating }),
    },
    opts
  )) as Record<string, unknown>;
  const normalized = normalizeSeating(data.pairSeating ?? data.seating);
  return normalized.length > 0 ? normalized : [...seating];
}

/**
 * Start het online toernooi (Ronde 1) via POST /tournaments/:id/start.
 */
export async function startOnlineTournament(
  tournamentId: string,
  tdToken: string,
  opts?: OnlineTournamentClientOptions
): Promise<{ status: OnlineTournamentStatus; currentRound: number }> {
  const trimmedId = requireTournamentId(tournamentId);
  const baseUrl = resolveBaseUrl(opts);
  const data = (await requestJson(
    `${baseUrl}/tournaments/${encodeURIComponent(trimmedId)}/start`,
    {
      method: 'POST',
      headers: buildTdAuthHeaders(trimmedId, tdToken, opts, true),
      body: JSON.stringify({ round: 1 }),
    },
    opts
  )) as Record<string, unknown>;
  return {
    status: normalizeStatus(data.status ?? 'RUNNING'),
    currentRound: asFiniteNumber(data.currentRound) ?? 1,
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

  const trimmedId = requireTournamentId(tournamentId);
  const data = (await requestJson(
    `${baseUrl}/tournaments/${encodeURIComponent(trimmedId)}`,
    {
      method: 'PATCH',
      headers: buildTdAuthHeaders(trimmedId, tdToken, opts, true),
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

export interface RegisterPairByTdResult {
  registration: OnlineRegistration;
  participantToken: string;
  recoveryCode: string;
  participantLink?: string;
}

/**
 * Laat de TD handmatig een direct goedgekeurd paar inschrijven via
 * POST /tournaments/:id/registrations/by-td met X-TD-Token.
 * Privacy: stuurt uitsluitend de namen van het ingeschreven paar.
 * Overschrijft nooit het lokale participantToken van de TD-browser.
 */
export async function registerPairByTd(
  tournamentId: string,
  input: { player1Name: string; player2Name?: string },
  tdToken: string,
  opts?: OnlineTournamentClientOptions
): Promise<RegisterPairByTdResult> {
  const trimmedId = requireTournamentId(tournamentId);
  const baseUrl = resolveBaseUrl(opts);
  const player1Name = input.player1Name.trim();
  const player2Name = (input.player2Name ?? '').trim();
  const payload: Record<string, unknown> = {
    player1Name,
    ...(player2Name ? { player2Name } : {}),
  };

  const data = (await requestJson(
    `${baseUrl}/tournaments/${encodeURIComponent(trimmedId)}/registrations/by-td`,
    {
      method: 'POST',
      headers: buildTdAuthHeaders(trimmedId, tdToken, opts, true),
      body: JSON.stringify(payload),
    },
    opts
  )) as Record<string, unknown>;

  const registration = normalizeOnlineRegistration(data.registration ?? data.pair ?? data);
  const participantToken = asNonEmptyString(data.participantToken) ?? '';
  const recoveryCode = asNonEmptyString(data.recoveryCode) ?? '';
  const participantLink =
    asNonEmptyString(data.participantLink) ??
    asNonEmptyString(data.joinUrl) ??
    asNonEmptyString(data.link);

  return {
    registration,
    participantToken,
    recoveryCode,
    ...(participantLink ? { participantLink } : {}),
  };
}

/**
 * Zet namens de TD een robotpaar (Robot 1 / Robot 2) in voor een stilzit (BYE).
 * Backend sluit dit paar automatisch uit van eindstand en competitiestanden.
 */
export async function registerRobotPairForBye(
  tournamentId: string,
  tdToken: string,
  opts?: OnlineTournamentClientOptions,
  names?: { player1Name?: string; player2Name?: string }
): Promise<OnlineRegistration> {
  const trimmedId = requireTournamentId(tournamentId);
  const baseUrl = resolveBaseUrl(opts);
  const payload = {
    isRobot: true,
    player1Name: (names?.player1Name ?? '').trim() || 'Robot 1',
    player2Name: (names?.player2Name ?? '').trim() || 'Robot 2',
  };
  const data = (await requestJson(
    `${baseUrl}/tournaments/${encodeURIComponent(trimmedId)}/registrations/by-td`,
    {
      method: 'POST',
      headers: buildTdAuthHeaders(trimmedId, tdToken, opts, true),
      body: JSON.stringify(payload),
    },
    opts
  )) as Record<string, unknown>;
  return normalizeOnlineRegistration(data.registration ?? data.pair ?? data);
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

  const trimmedId = requireTournamentId(tournamentId);
  const headers: Record<string, string> =
    role === 'td'
      ? buildTdAuthHeaders(trimmedId, authToken, opts, true)
      : {
          'Content-Type': 'application/json',
          'X-Participant-Token': authToken.trim(),
        };

  const data = (await requestJson(
    `${baseUrl}/tournaments/${encodeURIComponent(trimmedId)}/registrations/${encodeURIComponent(pairId)}`,
    {
      method: 'PATCH',
      headers,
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
  const trimmedId = requireTournamentId(tournamentId);
  const headers: Record<string, string> =
    role === 'td'
      ? buildTdAuthHeaders(trimmedId, authToken, opts, false)
      : {
          'X-Participant-Token': authToken.trim(),
        };
  await requestJson(
    `${baseUrl}/tournaments/${encodeURIComponent(trimmedId)}/registrations/${encodeURIComponent(pairId)}`,
    {
      method: 'DELETE',
      headers,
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
    case 'INVALID_MOVEMENT':
      return 'errorInvalidMovement';
    case 'INVALID_BOARDS':
      return 'errorInvalidBoards';
    case 'INVALID_SEATING':
      return 'errorInvalidSeating';
    case 'TOURNAMENT_ID_MISMATCH':
      return 'errorTournamentIdMismatch';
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
 * Bouwt de unieke persoonlijke paar-link met participantToken.
 */
export function buildOnlinePairShareUrl(
  tournamentId: string,
  participantToken: string,
  baseUrl?: string
): string {
  const general = buildOnlineTournamentShareUrl(tournamentId, baseUrl);
  return `${general}&token=${encodeURIComponent(participantToken.trim())}`;
}

export interface ResolvedParticipantTableAssignment {
  round: number;
  pairNo: number;
  tableId: string;
  direction: 'NS' | 'EW' | 'BYE';
}

/**
 * Leidt voor de ingelogde deelnemer de actuele tafel en windrichting (`NS`, `EW` of `BYE`) af.
 * Primaire bron: `currentAssignment` + `approvedRegistrations[].pairNumber` (zoals teruggegeven
 * door `GET /tournaments/:id` met `X-Participant-Token`).
 * Fallback: `movement.assignments` + `pairSeating` (en runtime `tables`).
 */
export function resolveParticipantTableForRound(
  detail: OnlineTournamentDetail | null | undefined,
  opts?: { pairId?: string; round?: number }
): ResolvedParticipantTableAssignment | null {
  if (!detail) return null;
  const pairId = (opts?.pairId ?? detail.myRegistration?.pairId ?? '').trim();
  if (!pairId) return null;

  // 1. Bepaal myPairNumber: eerst via myRegistration / approvedRegistrations (pairId -> pairNumber), daarna via pairSeating
  const myRegPairNo =
    detail.myRegistration && detail.myRegistration.pairId.trim() === pairId
      ? asFiniteNumber(detail.myRegistration.pairNumber)
      : undefined;
  const approvedMatch = (detail.approvedRegistrations ?? []).find(
    (r) => r.pairId.trim() === pairId
  );
  const regMatch = (detail.registrations ?? []).find(
    (r) => r.pairId.trim() === pairId
  );
  const seating = detail.seating ?? [];
  const seat =
    seating.find((s) => s.pairId !== null && String(s.pairId).trim() === pairId) ??
    seating.find((s) => {
      const n = asFiniteNumber(s.pairNo);
      return n !== undefined && String(n) === pairId;
    });
  const seatPairNo =
    myRegPairNo ??
    (approvedMatch ? asFiniteNumber(approvedMatch.pairNumber) : undefined) ??
    (regMatch ? asFiniteNumber(regMatch.pairNumber) : undefined) ??
    (seat ? asFiniteNumber(seat.pairNo) : undefined);

  const parsedOptRound = asFiniteNumber(opts?.round);
  const parsedDetailRound =
    asFiniteNumber(detail.currentRound) ??
    asFiniteNumber(detail.currentAssignment?.round);
  const round =
    parsedOptRound !== undefined && Number.isInteger(parsedOptRound) && parsedOptRound >= 1
      ? parsedOptRound
      : parsedDetailRound !== undefined && Number.isInteger(parsedDetailRound) && parsedDetailRound >= 1
        ? parsedDetailRound
        : 1;

  const matchesPair = (rawToken: unknown): boolean => {
    const cleaned = String(rawToken ?? '').trim();
    if (!cleaned || cleaned.toUpperCase() === 'BYE') return false;
    if (cleaned === pairId) return true;
    if (seatPairNo !== undefined) {
      if (cleaned === String(seatPairNo)) return true;
      const upper = cleaned.toUpperCase();
      if (upper === `P${seatPairNo}` || upper === `#${seatPairNo}`) return true;
      const numeric = asFiniteNumber(cleaned);
      if (numeric !== undefined && numeric === seatPairNo) return true;
    }
    return false;
  };

  const resolveFromAssignment = (
    a: OnlineMovementAssignment
  ): ResolvedParticipantTableAssignment | null => {
    const isNs = matchesPair(a.nsPairId);
    const isEw = matchesPair(a.ewPairId);
    if (!isNs && !isEw) return null;
    const nsStr = String(a.nsPairId ?? '').trim();
    const ewStr = String(a.ewPairId ?? '').trim();
    const nsBye = !nsStr || nsStr.toUpperCase() === 'BYE';
    const ewBye = !ewStr || ewStr.toUpperCase() === 'BYE';
    const resolvedRound = asFiniteNumber(a.round) ?? round;
    const resolvedPairNo = seatPairNo ?? (asFiniteNumber(pairId) ?? 0);
    if (nsBye || ewBye) {
      return {
        round: resolvedRound,
        pairNo: resolvedPairNo,
        tableId: String(a.tableId).trim(),
        direction: 'BYE',
      };
    }
    return {
      round: resolvedRound,
      pairNo: resolvedPairNo,
      tableId: String(a.tableId).trim(),
      direction: isNs ? 'NS' : 'EW',
    };
  };

  // Primaire bron: currentAssignment (van GET /tournaments/:id met X-Participant-Token)
  if (detail.currentAssignment) {
    const caRound = asFiniteNumber(detail.currentAssignment.round);
    const roundMatches =
      parsedOptRound === undefined || caRound === undefined || caRound === parsedOptRound;
    if (roundMatches) {
      const fromCurrent = resolveFromAssignment(detail.currentAssignment);
      if (fromCurrent) return fromCurrent;
    }
  }

  // Fallback: movement.assignments + pairSeating
  const assignments = detail.movement?.assignments ?? [];
  for (const a of assignments) {
    const assignmentRound = asFiniteNumber(a.round);
    if (assignmentRound !== round) continue;
    const matched = resolveFromAssignment(a);
    if (matched) return matched;
  }

  // Fallback op runtime tables (indien movement.assignments ontbreekt in participant-respons)
  const runtimeTables = detail.tables ?? [];
  for (const rt of runtimeTables) {
    const isNs = matchesPair(rt.nsPair);
    const isEw = matchesPair(rt.ewPair);
    if (!isNs && !isEw) continue;
    const nsStr = String(rt.nsPair ?? '').trim();
    const ewStr = String(rt.ewPair ?? '').trim();
    const nsBye = !nsStr || nsStr === '—' || nsStr.toUpperCase() === 'BYE';
    const ewBye = !ewStr || ewStr === '—' || ewStr.toUpperCase() === 'BYE';
    const resolvedPairNo = seatPairNo ?? (asFiniteNumber(pairId) ?? 0);
    if (nsBye || ewBye) {
      return { round, pairNo: resolvedPairNo, tableId: rt.tableId, direction: 'BYE' };
    }
    return {
      round,
      pairNo: resolvedPairNo,
      tableId: rt.tableId,
      direction: isNs ? 'NS' : 'EW',
    };
  }

  return null;
}

/**
 * Bouwt een veilige WhatsApp-deellink zonder window.open of e-mailopslag.
 */
export function buildWhatsAppShareUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

function normalizeTableStatus(value: unknown): OnlineRuntimeTableStatus {
  const upper = typeof value === 'string' ? value.trim().toUpperCase() : '';
  if (upper === 'PLAYING' || upper === 'PAUSED' || upper === 'FINISHED') {
    return upper;
  }
  return 'READY';
}

function normalizeRuntimeTables(raw: unknown): OnlineRuntimeTable[] {
  const entries: Array<[string | undefined, unknown]> = Array.isArray(raw)
    ? raw.map((item) => [undefined, item])
    : raw && typeof raw === 'object'
      ? Object.entries(raw as Record<string, unknown>).sort(([a], [b]) =>
          a.localeCompare(b, undefined, { numeric: true })
        )
      : [];
  if (entries.length === 0) return [];
  const out: OnlineRuntimeTable[] = [];
  for (const [mapKey, item] of entries) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const tableId = asNonEmptyString(obj.tableId) ?? asNonEmptyString(obj.id) ?? asNonEmptyString(mapKey);
    if (!tableId) continue;
    const nsPair = asNonEmptyString(obj.nsPair) ?? asNonEmptyString(obj.ns) ?? '—';
    const ewPair = asNonEmptyString(obj.ewPair) ?? asNonEmptyString(obj.ew) ?? '—';
    const currentBoardNum = asFiniteNumber(obj.currentBoard);
    const boardProgress =
      asNonEmptyString(obj.boardProgress) ??
      (currentBoardNum !== undefined ? `#${currentBoardNum}` : undefined);
    out.push({
      tableId,
      nsPair,
      ewPair,
      status: normalizeTableStatus(obj.status),
      ...(boardProgress ? { boardProgress } : {}),
    });
  }
  return out;
}

function parseFlagCreatedAt(raw: unknown): number | undefined {
  const num = asFiniteNumber(raw);
  if (num !== undefined) return num;
  if (typeof raw === 'string' && raw.trim()) {
    const parsed = Date.parse(raw.trim());
    if (Number.isFinite(parsed)) return parsed;
  }
  return undefined;
}

function normalizeTournamentFlags(raw: unknown): OnlineTournamentFlag[] {
  if (!Array.isArray(raw)) return [];
  const out: OnlineTournamentFlag[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const rawReason = asNonEmptyString(obj.reason) ?? asNonEmptyString(obj.message);
    const rawNote = asNonEmptyString(obj.note);
    const reason =
      rawReason && rawNote && !rawReason.includes(rawNote)
        ? `${rawReason}: ${rawNote}`
        : rawReason ?? rawNote;
    if (!reason) continue;
    const tableId = asNonEmptyString(obj.tableId) ?? asNonEmptyString(obj.table);
    const boardNo =
      asFiniteNumber(obj.boardNo) ??
      asFiniteNumber(obj.boardNumber) ??
      asFiniteNumber(obj.board);
    const flagId =
      asNonEmptyString(obj.flagId) ??
      asNonEmptyString(obj.callId) ??
      asNonEmptyString(obj.id) ??
      `flag:${tableId ?? 'table'}:${boardNo ?? 'board'}:${reason}`;
    const resolution = asNonEmptyString(obj.resolution);
    const createdAt = parseFlagCreatedAt(obj.createdAt);
    const isResolved =
      obj.resolved === true ||
      asNonEmptyString(obj.status)?.toUpperCase() === 'RESOLVED';
    const status = isResolved
      ? 'RESOLVED'
      : asNonEmptyString(obj.status)?.toUpperCase() ?? 'OPEN';
    out.push({
      flagId,
      ...(tableId ? { tableId } : {}),
      ...(boardNo !== undefined ? { boardNo } : {}),
      reason,
      status,
      ...(resolution ? { resolution } : {}),
      ...(createdAt !== undefined ? { createdAt } : {}),
    });
  }
  return out;
}

function mergeTournamentFlagsAndCalls(sources: unknown[]): OnlineTournamentFlag[] {
  const byId = new Map<string, OnlineTournamentFlag>();
  for (const src of sources) {
    for (const entry of normalizeTournamentFlags(src)) {
      const existing = byId.get(entry.flagId);
      if (!existing) {
        byId.set(entry.flagId, entry);
      } else if (existing.status !== 'RESOLVED' && entry.status === 'RESOLVED') {
        byId.set(entry.flagId, { ...existing, ...entry });
      }
    }
  }
  return Array.from(byId.values());
}

/**
 * Voegt twee lijsten van flags / TD-oproepen samen zonder duplicaten (RESOLVED wint bij gelijk ID).
 */
export function mergeTournamentFlagsList(
  primary: readonly OnlineTournamentFlag[] | undefined,
  secondary: readonly OnlineTournamentFlag[] | undefined
): OnlineTournamentFlag[] {
  const byId = new Map<string, OnlineTournamentFlag>();
  for (const entry of [...(primary ?? []), ...(secondary ?? [])]) {
    const existing = byId.get(entry.flagId);
    if (!existing) {
      byId.set(entry.flagId, entry);
    } else if (existing.status !== 'RESOLVED' && entry.status === 'RESOLVED') {
      byId.set(entry.flagId, { ...existing, ...entry });
    }
  }
  return Array.from(byId.values());
}

/**
 * Haalt flags en TD-oproepen op uit `GET /tournaments/:id/status` (niet-blokkerend bij 404/fout).
 */
export async function fetchOnlineTournamentStatusFlags(
  tournamentId: string,
  tdToken: string,
  opts?: OnlineTournamentClientOptions
): Promise<OnlineTournamentFlag[]> {
  const trimmedId = tournamentId.trim();
  if (!trimmedId) return [];
  const baseUrl = resolveBaseUrl(opts);
  const fetcher = resolveFetch(opts);
  try {
    const res = await fetcher(`${baseUrl}/tournaments/${encodeURIComponent(trimmedId)}/status`, {
      method: 'GET',
      headers: buildTdAuthHeaders(trimmedId, tdToken, opts, false),
    });
    if (!res.ok) return [];
    const raw: unknown = await res.json();
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return [];
    const data = raw as Record<string, unknown>;
    const runtimeObj = isPlainObject(data.runtime) ? data.runtime : null;
    const tournamentObj = isPlainObject(data.tournament) ? data.tournament : null;
    return mergeTournamentFlagsAndCalls([
      data.reviewFlags,
      runtimeObj?.reviewFlags,
      tournamentObj?.reviewFlags,
      data.flags,
      runtimeObj?.flags,
      tournamentObj?.flags,
      data.tdCalls,
      runtimeObj?.tdCalls,
      tournamentObj?.tdCalls,
      data.openTdCalls,
      runtimeObj?.openTdCalls,
      tournamentObj?.openTdCalls,
      data.calls,
      runtimeObj?.calls,
      tournamentObj?.calls,
    ]);
  } catch {
    return [];
  }
}

function normalizeStandings(raw: unknown): OnlineStandingRow[] {
  if (!Array.isArray(raw)) return [];
  const out: OnlineStandingRow[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const pairId = asNonEmptyString(obj.pairId) ?? asNonEmptyString(obj.id) ?? `pair-${i + 1}`;
    const p1 = asNonEmptyString(obj.player1Name);
    const p2 = asNonEmptyString(obj.player2Name);
    const composedPairLabel = p1 ? (p2 ? `${p1} & ${p2}` : p1) : undefined;
    const pairLabel =
      asNonEmptyString(obj.pairLabel) ??
      asNonEmptyString(obj.name) ??
      composedPairLabel ??
      pairId;
    const rank = asFiniteNumber(obj.rank) ?? i + 1;
    const score = asFiniteNumber(obj.score) ?? asFiniteNumber(obj.totalScore);
    const percentage = asFiniteNumber(obj.percentage) ?? asFiniteNumber(obj.pct);
    const imps = asFiniteNumber(obj.imps) ?? asFiniteNumber(obj.impTotal);
    const boardsPlayed = asFiniteNumber(obj.boardsPlayed);
    out.push({
      rank,
      pairId,
      pairLabel,
      ...(score !== undefined ? { score } : {}),
      ...(percentage !== undefined ? { percentage } : {}),
      ...(imps !== undefined ? { imps } : {}),
      ...(boardsPlayed !== undefined ? { boardsPlayed } : {}),
    });
  }
  return out;
}

function normalizeCompetition(raw: unknown): OnlineCompetitionSummary {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const id = asNonEmptyString(obj.id) ?? asNonEmptyString(obj.competitionId) ?? '';
  const name = asNonEmptyString(obj.name) ?? asNonEmptyString(obj.title) ?? id;
  const tournamentIds = Array.isArray(obj.tournamentIds)
    ? obj.tournamentIds.filter((v): v is string => typeof v === 'string')
    : undefined;
  const url = asNonEmptyString(obj.url);
  const minSessions = asFiniteNumber(obj.minSessionsForRanking);
  const missedPct = asFiniteNumber(obj.missedSessionPercentage);
  const rawTeams = Array.isArray(obj.teams) ? obj.teams : [];
  const teams: OnlineCompetitionTeam[] = rawTeams
    .map((item) => {
      if (!item || typeof item !== 'object') return null;
      const tObj = item as Record<string, unknown>;
      const tid = asNonEmptyString(tObj.id);
      const tLabel = asNonEmptyString(tObj.label);
      const members = Array.isArray(tObj.members)
        ? tObj.members.map((m) => asNonEmptyString(m)).filter((m): m is string => Boolean(m))
        : [];
      if (!tid || !tLabel || members.length < 2) return null;
      return { id: tid, label: tLabel, members };
    })
    .filter((t): t is OnlineCompetitionTeam => t !== null);
  return {
    id,
    name,
    ...(tournamentIds ? { tournamentIds } : {}),
    ...(url ? { url } : {}),
    ...(minSessions !== undefined ? { minSessionsForRanking: minSessions } : {}),
    ...(missedPct !== undefined ? { missedSessionPercentage: missedPct } : {}),
    ...(teams.length > 0 ? { teams } : {}),
  };
}

/**
 * Pauzeert de hele zaal of één tafel via POST /tournaments/:id/runtime/pause.
 */
export async function pauseOnlineRuntime(
  tournamentId: string,
  tdToken: string,
  opts?: OnlineTournamentClientOptions & { tableId?: string }
): Promise<void> {
  const trimmedId = requireTournamentId(tournamentId);
  const baseUrl = resolveBaseUrl(opts);
  const body = opts?.tableId ? { tableId: opts.tableId } : {};
  await requestJson(
    `${baseUrl}/tournaments/${encodeURIComponent(trimmedId)}/runtime/pause`,
    {
      method: 'POST',
      headers: buildTdAuthHeaders(trimmedId, tdToken, opts, true),
      body: JSON.stringify(body),
    },
    opts
  );
}

/**
 * Hervat de hele zaal of één tafel via POST /tournaments/:id/runtime/resume.
 */
export async function resumeOnlineRuntime(
  tournamentId: string,
  tdToken: string,
  opts?: OnlineTournamentClientOptions & { tableId?: string }
): Promise<void> {
  const trimmedId = requireTournamentId(tournamentId);
  const baseUrl = resolveBaseUrl(opts);
  const body = opts?.tableId ? { tableId: opts.tableId } : {};
  await requestJson(
    `${baseUrl}/tournaments/${encodeURIComponent(trimmedId)}/runtime/resume`,
    {
      method: 'POST',
      headers: buildTdAuthHeaders(trimmedId, tdToken, opts, true),
      body: JSON.stringify(body),
    },
    opts
  );
}

/**
 * Vervangt een speler op een tafelstoel via POST /tournaments/:id/runtime/substitute.
 */
export async function substituteOnlineSeat(
  tournamentId: string,
  input: { tableId: string; seat: OnlineSeatCode; newName: string },
  tdToken: string,
  opts?: OnlineTournamentClientOptions
): Promise<void> {
  const trimmedId = requireTournamentId(tournamentId);
  const baseUrl = resolveBaseUrl(opts);
  await requestJson(
    `${baseUrl}/tournaments/${encodeURIComponent(trimmedId)}/runtime/substitute`,
    {
      method: 'POST',
      headers: buildTdAuthHeaders(trimmedId, tdToken, opts, true),
      body: JSON.stringify({
        tableId: input.tableId,
        seat: input.seat,
        newName: input.newName.trim(),
      }),
    },
    opts
  );
}

/**
 * Reset een tafel via POST /tournaments/:id/runtime/reset-table.
 */
export async function resetOnlineTable(
  tournamentId: string,
  tableId: string,
  tdToken: string,
  opts?: OnlineTournamentClientOptions
): Promise<void> {
  const trimmedId = requireTournamentId(tournamentId);
  const baseUrl = resolveBaseUrl(opts);
  await requestJson(
    `${baseUrl}/tournaments/${encodeURIComponent(trimmedId)}/runtime/reset-table`,
    {
      method: 'POST',
      headers: buildTdAuthHeaders(trimmedId, tdToken, opts, true),
      body: JSON.stringify({ tableId }),
    },
    opts
  );
}

/**
 * Maakt een scheidsrechters-/review-flag aan via POST /tournaments/:id/flags.
 */
export async function createOnlineFlag(
  tournamentId: string,
  input: { tableId?: string; boardNo?: number; reason: string },
  tdToken: string,
  opts?: OnlineTournamentClientOptions
): Promise<OnlineTournamentFlag> {
  const trimmedId = requireTournamentId(tournamentId);
  const baseUrl = resolveBaseUrl(opts);
  const effectiveTableId = (input.tableId ?? '').trim() || 'GENERAL';
  const data = (await requestJson(
    `${baseUrl}/tournaments/${encodeURIComponent(trimmedId)}/flags`,
    {
      method: 'POST',
      headers: buildTdAuthHeaders(trimmedId, tdToken, opts, true),
      body: JSON.stringify({
        tableId: effectiveTableId,
        ...(input.boardNo !== undefined ? { board: input.boardNo } : {}),
        reason: input.reason.trim(),
      }),
    },
    opts
  )) as Record<string, unknown>;
  const flagObj = (data.flag ?? data) as Record<string, unknown>;
  const resolvedBoard =
    asFiniteNumber(flagObj.board) ?? asFiniteNumber(flagObj.boardNo) ?? input.boardNo;
  return {
    flagId: asNonEmptyString(flagObj.flagId) ?? asNonEmptyString(flagObj.id) ?? '',
    tableId: asNonEmptyString(flagObj.tableId) ?? effectiveTableId,
    ...(resolvedBoard !== undefined ? { boardNo: resolvedBoard } : {}),
    reason: input.reason.trim(),
    status: asNonEmptyString(flagObj.status)?.toUpperCase() ?? 'OPEN',
  };
}

/**
 * Werkt een review-flag bij of lost deze op via PATCH /tournaments/:id/flags/:flagId.
 */
export async function resolveOnlineFlag(
  tournamentId: string,
  flagId: string,
  input: { status?: string; resolution?: string },
  tdToken: string,
  opts?: OnlineTournamentClientOptions
): Promise<void> {
  const trimmedId = requireTournamentId(tournamentId);
  const baseUrl = resolveBaseUrl(opts);
  await requestJson(
    `${baseUrl}/tournaments/${encodeURIComponent(trimmedId)}/flags/${encodeURIComponent(flagId)}`,
    {
      method: 'PATCH',
      headers: buildTdAuthHeaders(trimmedId, tdToken, opts, true),
      body: JSON.stringify({
        ...(input.status ? { status: input.status } : { status: 'RESOLVED' }),
        ...(input.resolution?.trim() ? { resolution: input.resolution.trim() } : {}),
      }),
    },
    opts
  );
}

export const TD_CALL_REASON_CODES = [
  'WRONG_BID',
  'REVOKE',
  'MISEXPLANATION',
  'SLOW_PLAY',
  'CONNECTION',
  'OTHER',
] as const;

export type TdCallReasonCode = (typeof TD_CALL_REASON_CODES)[number];

/**
 * Bouwt de veilige `#`-URL waarmee de TD direct naar een toernooitafel gaat als toeschouwer (`role=spec`),
 * zonder ooit het `tdk_...`-token in de URL te plaatsen.
 */
export function buildTdGoToTableUrl(params: {
  baseUrl?: string;
  serverUrl?: string;
  tournamentId: string;
  tableId: string;
}): string {
  const base =
    params.baseUrl?.trim() ||
    (typeof window !== 'undefined' && window.location?.origin
      ? `${window.location.origin}${window.location.pathname || '/'}`
      : '/');
  const parsed = new URL(base, 'http://localhost');
  const isAbsolute = /^[a-z][a-z0-9+.-]*:/i.test(base);
  const hashParams = new URLSearchParams();
  if (params.serverUrl?.trim()) {
    hashParams.set('server', params.serverUrl.trim());
  }
  hashParams.set('table', params.tableId.trim());
  hashParams.set('tournament', params.tournamentId.trim());
  hashParams.set('role', 'spec');
  parsed.hash = hashParams.toString();
  if (isAbsolute) {
    return parsed.toString();
  }
  return `${parsed.pathname}${parsed.search}${parsed.hash}`;
}

/**
 * Normaliseert een korte toernooitafel-id (`T1`) naar de volledige TableObject-sleutel (`<tournamentId>-T1`).
 */
export function normalizeFullTournamentTableId(tournamentId: string, tableId: string): string {
  const cleanTournamentId = tournamentId.trim();
  const cleanTableId = tableId.trim();
  if (!cleanTournamentId || !cleanTableId) return cleanTableId;
  if (/^T\d+$/i.test(cleanTableId)) {
    return `${cleanTournamentId}-${cleanTableId.toUpperCase()}`;
  }
  return cleanTableId;
}

/**
 * Roept de TD / arbiter aan tafel op:
 * - Speler (`X-Participant-Token`) -> `POST /tables/:tableId/td-call` (synchroniseert tafel én toernooi)
 * - TD (`X-TD-Token`) -> `POST /tournaments/:id/flags`
 */
export async function callTournamentDirector(
  tournamentId: string,
  input: { tableId: string; boardNo?: number; reason: string; note?: string },
  auth: { participantToken?: string; tdToken?: string },
  opts?: OnlineTournamentClientOptions
): Promise<OnlineTournamentFlag> {
  const trimmedId = requireTournamentId(tournamentId);
  const fullTableId = normalizeFullTournamentTableId(trimmedId, input.tableId);
  const cleanReason = input.reason.trim();
  const cleanNote = input.note?.trim() ?? '';
  if (!fullTableId) {
    throw new OnlineTournamentApiError('MISSING_TABLE_ID', 'Table ID is required', 400);
  }
  if (!cleanReason) {
    throw new OnlineTournamentApiError('MISSING_REASON', 'Reason is required', 400);
  }
  const composedReason = cleanNote ? `${cleanReason}: ${cleanNote}` : cleanReason;
  const baseUrl = resolveBaseUrl(opts);

  const participantTok = auth.participantToken?.trim() ?? '';
  const tdTok = auth.tdToken?.trim() ?? '';
  const endpointUrl = tdTok
    ? `${baseUrl}/tournaments/${encodeURIComponent(trimmedId)}/flags`
    : `${baseUrl}/tables/${encodeURIComponent(fullTableId)}/td-call`;
  const headers: Record<string, string> = tdTok
    ? buildTdAuthHeaders(trimmedId, tdTok, opts, true)
    : {
        'Content-Type': 'application/json',
        ...(participantTok ? { 'X-Participant-Token': participantTok } : {}),
      };

  const data = (await requestJson(
    endpointUrl,
    {
      method: 'POST',
      headers,
      body: JSON.stringify({
        tableId: fullTableId,
        ...(input.boardNo !== undefined ? { boardNo: input.boardNo } : {}),
        reason: composedReason,
        ...(cleanNote ? { note: cleanNote } : {}),
      }),
    },
    opts
  )) as Record<string, unknown>;
  const flagObj = (data.flag ?? data.tdCall ?? data.call ?? data) as Record<string, unknown>;
  const rawStatus = asNonEmptyString(flagObj.status)?.toUpperCase();
  return {
    flagId:
      asNonEmptyString(flagObj.flagId) ??
      asNonEmptyString(flagObj.callId) ??
      asNonEmptyString(flagObj.id) ??
      '',
    tableId: fullTableId,
    ...(input.boardNo !== undefined ? { boardNo: input.boardNo } : {}),
    reason: asNonEmptyString(flagObj.reason) ?? composedReason,
    status: rawStatus === 'RESOLVED' ? 'RESOLVED' : 'OPEN',
    createdAt: asFiniteNumber(flagObj.createdAt) ?? Date.now(),
  };
}

/**
 * Markeert een actieve TD-oproep aan tafel als afgehandeld via `POST /tables/:tableId/td-call/resolve`
 * (synchroniseert live naar de tafel én het toernooi).
 */
export async function resolveOnlineTableTdCall(
  tournamentId: string,
  tableId: string,
  tdToken: string,
  input?: { flagId?: string; resolution?: string },
  opts?: OnlineTournamentClientOptions
): Promise<void> {
  const trimmedId = requireTournamentId(tournamentId);
  const fullTableId = normalizeFullTournamentTableId(trimmedId, tableId);
  if (!fullTableId) {
    throw new OnlineTournamentApiError('MISSING_TABLE_ID', 'Table ID is required', 400);
  }
  const baseUrl = resolveBaseUrl(opts);
  const payload: Record<string, string> = {};
  if (input?.flagId?.trim()) payload.flagId = input.flagId.trim();
  if (input?.resolution?.trim()) payload.resolution = input.resolution.trim();
  await requestJson(
    `${baseUrl}/tables/${encodeURIComponent(fullTableId)}/td-call/resolve`,
    {
      method: 'POST',
      headers: buildTdAuthHeaders(trimmedId, tdToken, opts, true),
      body: JSON.stringify(payload),
    },
    opts
  );
}

/**
 * Verstuurt een TD-chatbericht naar een toernooitafel tijdens een actieve TD-oproep
 * via `POST /tables/:tableId/td-chat` (header `X-TD-Token`).
 */
export async function sendOnlineTableTdChat(
  tournamentId: string,
  tableId: string,
  tdToken: string,
  text: string,
  opts?: OnlineTournamentClientOptions
): Promise<{ message: ChatMessage; seq?: number }> {
  const trimmedId = requireTournamentId(tournamentId);
  const fullTableId = normalizeFullTournamentTableId(trimmedId, tableId);
  const cleanText = text.trim().slice(0, 240);
  if (!fullTableId) {
    throw new OnlineTournamentApiError('MISSING_TABLE_ID', 'Table ID is required', 400);
  }
  if (!cleanText) {
    throw new OnlineTournamentApiError('EMPTY_CHAT_MESSAGE', 'Chat message cannot be empty', 400);
  }
  const baseUrl = resolveBaseUrl(opts);
  const data = (await requestJson(
    `${baseUrl}/tables/${encodeURIComponent(fullTableId)}/td-chat`,
    {
      method: 'POST',
      headers: buildTdAuthHeaders(trimmedId, tdToken, opts, true),
      body: JSON.stringify({ text: cleanText }),
    },
    opts
  )) as Record<string, unknown>;
  const rawMsg = (data.message ?? data) as Record<string, unknown>;
  const message: ChatMessage = {
    id: asNonEmptyString(rawMsg.id) ?? '',
    seat: rawMsg.seat === 'TD' ? 'TD' : ((asNonEmptyString(rawMsg.seat) as ChatMessage['seat']) ?? 'TD'),
    name: asNonEmptyString(rawMsg.name) ?? 'TD',
    text: asNonEmptyString(rawMsg.text) ?? cleanText,
    ts: asFiniteNumber(rawMsg.ts) ?? Date.now(),
  };
  const seq = asFiniteNumber(data.seq);
  return { message, ...(seq !== undefined ? { seq } : {}) };
}

/**
 * Verstuurt een TD-mededeling naar alle tafels van het toernooi via `POST /tournaments/:id/broadcast`.
 */
export async function broadcastOnlineTournamentMessage(
  tournamentId: string,
  text: string,
  tdToken: string,
  opts?: OnlineTournamentClientOptions
): Promise<{ announcement: TdAnnouncement; deliveredTables: number }> {
  const trimmedId = requireTournamentId(tournamentId);
  const cleanText = text.trim().slice(0, 280);
  if (!cleanText) {
    throw new OnlineTournamentApiError('EMPTY_MESSAGE', 'Broadcast message is required', 400);
  }
  const baseUrl = resolveBaseUrl(opts);
  const data = (await requestJson(
    `${baseUrl}/tournaments/${encodeURIComponent(trimmedId)}/broadcast`,
    {
      method: 'POST',
      headers: buildTdAuthHeaders(trimmedId, tdToken, opts, true),
      body: JSON.stringify({ text: cleanText }),
    },
    opts
  )) as Record<string, unknown>;
  const rawAnn = (data.announcement ?? data) as Record<string, unknown>;
  return {
    announcement: {
      id: asNonEmptyString(rawAnn.id) ?? `ann_${Date.now()}`,
      text: asNonEmptyString(rawAnn.text) ?? cleanText,
      ts: asFiniteNumber(rawAnn.ts) ?? Date.now(),
      type: rawAnn.type === 'restart' ? 'restart' : 'broadcast',
    },
    deliveredTables: asFiniteNumber(data.deliveredTables) ?? 0,
  };
}

/**
 * Wist de actieve TD-mededeling op alle tafels via `DELETE /tournaments/:id/broadcast`.
 */
export async function clearOnlineTournamentBroadcast(
  tournamentId: string,
  tdToken: string,
  opts?: OnlineTournamentClientOptions
): Promise<{ clearedTables: number }> {
  const trimmedId = requireTournamentId(tournamentId);
  const baseUrl = resolveBaseUrl(opts);
  const data = (await requestJson(
    `${baseUrl}/tournaments/${encodeURIComponent(trimmedId)}/broadcast`,
    {
      method: 'DELETE',
      headers: buildTdAuthHeaders(trimmedId, tdToken, opts, false),
    },
    opts
  )) as Record<string, unknown>;
  return {
    clearedTables: asFiniteNumber(data.clearedTables) ?? 0,
  };
}

/**
 * Herstart een lopend toernooi met een verplichte boodschap naar alle verbonden spelers
 * via `POST /tournaments/:id/runtime/restart`.
 */
export async function restartOnlineTournament(
  tournamentId: string,
  message: string,
  tdToken: string,
  opts?: OnlineTournamentClientOptions
): Promise<{ announcement: TdAnnouncement }> {
  const trimmedId = requireTournamentId(tournamentId);
  const cleanMessage = message.trim().slice(0, 280);
  if (!cleanMessage) {
    throw new OnlineTournamentApiError('MESSAGE_REQUIRED', 'Restart message is required', 400);
  }
  const baseUrl = resolveBaseUrl(opts);
  const data = (await requestJson(
    `${baseUrl}/tournaments/${encodeURIComponent(trimmedId)}/runtime/restart`,
    {
      method: 'POST',
      headers: buildTdAuthHeaders(trimmedId, tdToken, opts, true),
      body: JSON.stringify({ message: cleanMessage }),
    },
    opts
  )) as Record<string, unknown>;
  const rawAnn = (data.announcement ?? data) as Record<string, unknown>;
  return {
    announcement: {
      id: asNonEmptyString(rawAnn.id) ?? `ann_${Date.now()}`,
      text: asNonEmptyString(rawAnn.text) ?? cleanMessage,
      ts: asFiniteNumber(rawAnn.ts) ?? Date.now(),
      type: 'restart',
    },
  };
}

/**
 * Neemt het laatste bod terug op een toernooitafel (TD-modus: X-TD-Token).
 */
export async function undoOnlineTableBid(
  tournamentId: string,
  tableId: string,
  tdToken: string,
  opts?: OnlineTournamentClientOptions
): Promise<void> {
  const trimmedId = requireTournamentId(tournamentId);
  const fullTableId = normalizeFullTournamentTableId(trimmedId, tableId);
  if (!fullTableId) {
    throw new OnlineTournamentApiError('MISSING_TABLE_ID', 'Table ID is required', 400);
  }
  const baseUrl = resolveBaseUrl(opts);
  await requestJson(
    `${baseUrl}/tables/${encodeURIComponent(fullTableId)}/td-undo-bid`,
    {
      method: 'POST',
      headers: buildTdAuthHeaders(trimmedId, tdToken, opts, true),
    },
    opts
  );
}

/**
 * Neemt de laatst gespeelde kaart terug op een toernooitafel (TD-modus: X-TD-Token).
 */
export async function undoOnlineTableCard(
  tournamentId: string,
  tableId: string,
  tdToken: string,
  opts?: OnlineTournamentClientOptions
): Promise<void> {
  const trimmedId = requireTournamentId(tournamentId);
  const fullTableId = normalizeFullTournamentTableId(trimmedId, tableId);
  if (!fullTableId) {
    throw new OnlineTournamentApiError('MISSING_TABLE_ID', 'Table ID is required', 400);
  }
  const baseUrl = resolveBaseUrl(opts);
  await requestJson(
    `${baseUrl}/tables/${encodeURIComponent(fullTableId)}/td-undo-card`,
    {
      method: 'POST',
      headers: buildTdAuthHeaders(trimmedId, tdToken, opts, true),
    },
    opts
  );
}


/**
 * Start de volgende ronde via POST /tournaments/:id/rounds/:n/advance.
 */
export async function advanceOnlineRound(
  tournamentId: string,
  currentRound: number,
  tdToken: string,
  opts?: OnlineTournamentClientOptions
): Promise<{ currentRound: number; status: OnlineTournamentStatus }> {
  const trimmedId = requireTournamentId(tournamentId);
  const baseUrl = resolveBaseUrl(opts);
  const data = (await requestJson(
    `${baseUrl}/tournaments/${encodeURIComponent(trimmedId)}/rounds/${encodeURIComponent(String(currentRound))}/advance`,
    {
      method: 'POST',
      headers: buildTdAuthHeaders(trimmedId, tdToken, opts, true),
      body: JSON.stringify({}),
    },
    opts
  )) as Record<string, unknown>;
  return {
    currentRound: asFiniteNumber(data.currentRound) ?? currentRound + 1,
    status: normalizeStatus(data.status ?? 'RUNNING'),
  };
}

/**
 * Rondt het toernooi definitief af via POST /tournaments/:id/finalize.
 */
export async function finalizeOnlineTournament(
  tournamentId: string,
  tdToken: string,
  opts?: OnlineTournamentClientOptions
): Promise<{
  status: OnlineTournamentStatus;
  expiresAt?: string;
  standings: OnlineStandingRow[];
  sessionPbn?: string;
}> {
  const trimmedId = requireTournamentId(tournamentId);
  const baseUrl = resolveBaseUrl(opts);
  const data = (await requestJson(
    `${baseUrl}/tournaments/${encodeURIComponent(trimmedId)}/finalize`,
    {
      method: 'POST',
      headers: buildTdAuthHeaders(trimmedId, tdToken, opts, true),
      body: JSON.stringify({}),
    },
    opts
  )) as Record<string, unknown>;
  const expiresAt = asNonEmptyString(data.expiresAt);
  const sessionPbn = asNonEmptyString(data.sessionPbn);
  const resultsObj =
    data.results && typeof data.results === 'object'
      ? (data.results as Record<string, unknown>)
      : null;
  return {
    status: normalizeStatus(data.status ?? 'FINISHED'),
    ...(expiresAt ? { expiresAt } : {}),
    standings: normalizeStandings(data.standings ?? resultsObj?.standings),
    ...(sessionPbn ? { sessionPbn } : {}),
  };
}

/**
 * Maakt een lopende competitie aan via POST /competitions.
 */
export interface OnlineCompetitionRulesInput {
  scoringFormat?: OnlineTournamentFormat;
  minSessionsForRanking?: number | null;
  missedSessionPercentage?: number | null;
  teams?: OnlineCompetitionTeam[] | null;
}

export async function createOnlineCompetition(
  name: string,
  tdToken: string,
  opts?: OnlineTournamentClientOptions,
  rules?: OnlineCompetitionRulesInput
): Promise<OnlineCompetitionSummary> {
  const baseUrl = resolveBaseUrl(opts);
  const body: Record<string, unknown> = {
    name: name.trim(),
    scoringFormat: rules?.scoringFormat ?? 'MP',
  };
  if (rules?.minSessionsForRanking !== undefined) {
    body.minSessionsForRanking = rules.minSessionsForRanking;
  }
  if (rules?.missedSessionPercentage !== undefined) {
    body.missedSessionPercentage = rules.missedSessionPercentage;
  }
  if (rules?.teams !== undefined) {
    body.teams = rules.teams;
  }
  const data = (await requestJson(
    `${baseUrl}/competitions`,
    {
      method: 'POST',
      headers: buildTdAuthHeaders('', tdToken, opts, true),
      body: JSON.stringify(body),
    },
    opts
  )) as Record<string, unknown>;
  return normalizeCompetition(data.competition ?? data);
}

/**
 * Werkt de regels (minimum aantal zittingen, vaste score bij afwezigheid, driemanschappen/teams)
 * van een bestaande competitie bij via `PATCH /competitions/:id`.
 */
export async function updateOnlineCompetitionRules(
  competitionId: string,
  rules: OnlineCompetitionRulesInput,
  tdToken: string,
  opts?: OnlineTournamentClientOptions
): Promise<OnlineCompetitionSummary> {
  const baseUrl = resolveBaseUrl(opts);
  const data = (await requestJson(
    `${baseUrl}/competitions/${encodeURIComponent(competitionId.trim())}`,
    {
      method: 'PATCH',
      headers: buildTdAuthHeaders('', tdToken, opts, true),
      body: JSON.stringify(rules),
    },
    opts
  )) as Record<string, unknown>;
  return normalizeCompetition(data.competition ?? data);
}

/**
 * Voegt een afgerond toernooi toe aan een competitie via POST /competitions/:id/tournaments.
 */
export async function addTournamentToCompetition(
  competitionId: string,
  tournamentId: string,
  tdToken: string,
  opts?: OnlineTournamentClientOptions
): Promise<OnlineCompetitionSummary> {
  const trimmedId = requireTournamentId(tournamentId);
  const baseUrl = resolveBaseUrl(opts);
  const data = (await requestJson(
    `${baseUrl}/competitions/${encodeURIComponent(competitionId.trim())}/tournaments`,
    {
      method: 'POST',
      headers: buildTdAuthHeaders(trimmedId, tdToken, opts, true),
      body: JSON.stringify({ tournamentId: trimmedId }),
    },
    opts
  )) as Record<string, unknown>;
  return normalizeCompetition(data.competition ?? data);
}

/**
 * Haalt een competitie op via GET /competitions/:id.
 */
export async function fetchOnlineCompetition(
  competitionId: string,
  opts?: OnlineTournamentClientOptions
): Promise<OnlineCompetitionSummary> {
  const baseUrl = resolveBaseUrl(opts);
  const data = (await requestJson(
    `${baseUrl}/competitions/${encodeURIComponent(competitionId.trim())}`,
    {
      method: 'GET',
      headers: buildTdAuthHeaders('', undefined, opts, false),
    },
    opts
  )) as Record<string, unknown>;
  return normalizeCompetition(data.competition ?? data);
}

/**
 * Haalt een competitie inclusief opkomst en geaggregeerde totaalstand op via GET /competitions/:id.
 */
export async function fetchOnlineCompetitionDetail(
  competitionId: string,
  opts?: OnlineTournamentClientOptions
): Promise<OnlineCompetitionDetail> {
  const baseUrl = resolveBaseUrl(opts);
  const data = (await requestJson(
    `${baseUrl}/competitions/${encodeURIComponent(competitionId.trim())}`,
    {
      method: 'GET',
      headers: buildTdAuthHeaders('', undefined, opts, false),
    },
    opts
  )) as Record<string, unknown>;
  const compRaw = (data.competition ?? data) as Record<string, unknown>;
  const competition = normalizeCompetition(compRaw);
  const scoringFormat: OnlineTournamentFormat =
    asNonEmptyString(compRaw.scoringFormat)?.toUpperCase() === 'IMP' ? 'IMP' : 'MP';
  const rawStandings = Array.isArray(data.standings) ? data.standings : [];
  const standings: OnlineCompetitionStandingRow[] = rawStandings.map((item, idx) => {
    const obj = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    const p1 = asNonEmptyString(obj.player1Name);
    const p2 = asNonEmptyString(obj.player2Name);
    const composed = p1 ? (p2 ? `${p1} & ${p2}` : p1) : undefined;
    const pairId = asNonEmptyString(obj.pairId) ?? `pair-${idx + 1}`;
    const totalScore = asFiniteNumber(obj.totalScore) ?? asFiniteNumber(obj.score);
    const averagePercentage = asFiniteNumber(obj.averagePercentage) ?? asFiniteNumber(obj.percentage);
    const impTotal = asFiniteNumber(obj.impTotal) ?? asFiniteNumber(obj.imps);
    const qualified = typeof obj.qualified === 'boolean' ? obj.qualified : undefined;
    const rawRank = obj.rank;
    const rank =
      rawRank === null
        ? null
        : asFiniteNumber(rawRank) ?? (qualified === false ? null : idx + 1);
    return {
      rank,
      pairId,
      pairLabel: asNonEmptyString(obj.pairLabel) ?? composed ?? pairId,
      tournamentsPlayed: asFiniteNumber(obj.tournamentsPlayed) ?? 0,
      ...(totalScore !== undefined ? { totalScore } : {}),
      ...(averagePercentage !== undefined ? { averagePercentage } : {}),
      ...(impTotal !== undefined ? { impTotal } : {}),
      ...(qualified !== undefined ? { qualified } : {}),
    };
  });
  const tournamentCount =
    competition.tournamentIds?.length ??
    (Array.isArray(data.tournaments) ? data.tournaments.length : 0);
  return {
    competition,
    scoringFormat,
    tournamentCount,
    standings,
  };
}

/**
 * Haalt individueel paarresultaat en PBN op via GET /tournaments/:id/results/:pairId.
 */
export async function fetchOnlinePairResult(
  tournamentId: string,
  pairId: string,
  tdToken?: string | null,
  opts?: OnlineTournamentClientOptions
): Promise<OnlinePairResultDetail> {
  const trimmedId = requireTournamentId(tournamentId);
  const baseUrl = resolveBaseUrl(opts);
  const headers = buildTdAuthHeaders(trimmedId, tdToken, opts, false);
  const data = (await requestJson(
    `${baseUrl}/tournaments/${encodeURIComponent(trimmedId)}/results/${encodeURIComponent(pairId)}`,
    { method: 'GET', headers },
    opts
  )) as Record<string, unknown>;
  const resultObj =
    data.result && typeof data.result === 'object'
      ? (data.result as Record<string, unknown>)
      : null;
  const pbnExportObj =
    data.pbnExport && typeof data.pbnExport === 'object'
      ? (data.pbnExport as Record<string, unknown>)
      : null;
  const p1 = asNonEmptyString(resultObj?.player1Name);
  const p2 = asNonEmptyString(resultObj?.player2Name);
  const composedPairLabel = p1 ? (p2 ? `${p1} & ${p2}` : p1) : undefined;
  const pairLabel = asNonEmptyString(data.pairLabel) ?? composedPairLabel;
  const rank = asFiniteNumber(data.rank) ?? asFiniteNumber(resultObj?.rank);
  const score =
    asFiniteNumber(data.score) ??
    asFiniteNumber(resultObj?.score) ??
    asFiniteNumber(resultObj?.totalScore);
  const percentage = asFiniteNumber(data.percentage) ?? asFiniteNumber(resultObj?.percentage);
  const imps =
    asFiniteNumber(data.imps) ??
    asFiniteNumber(resultObj?.imps) ??
    asFiniteNumber(resultObj?.impTotal);
  const pbn = asNonEmptyString(data.pbn) ?? asNonEmptyString(pbnExportObj?.pbnText);
  return {
    pairId: asNonEmptyString(data.pairId) ?? pairId,
    ...(pairLabel ? { pairLabel } : {}),
    ...(rank !== undefined ? { rank } : {}),
    ...(score !== undefined ? { score } : {}),
    ...(percentage !== undefined ? { percentage } : {}),
    ...(imps !== undefined ? { imps } : {}),
    ...(pbn ? { pbn } : {}),
  };
}

/**
 * Bouwt een directe deellink naar het individuele paarresultaat.
 */
export function buildOnlinePairResultUrl(
  tournamentId: string,
  pairId: string,
  baseUrl?: string
): string {
  const base = buildOnlineTournamentShareUrl(tournamentId, baseUrl);
  return `${base}&pairResult=${encodeURIComponent(pairId.trim())}`;
}

export type OnlineBoardResultDeclarer = 'N' | 'O' | 'Z' | 'W' | null;
export type OnlineBoardResultVulnerability = 'none' | 'NS' | 'EW' | 'both';
export type OnlineBoardResultSource = 'tricks' | 'claim';

export interface OnlineBoardResultPayload {
  tableId: string;
  round: number;
  boardNo: number;
  contract: string;
  declarer: OnlineBoardResultDeclarer;
  doubled?: 'X' | 'XX';
  tricksWon: { NS: number; EW: number };
  vulnerable: OnlineBoardResultVulnerability;
  scoreNS: number;
  source: OnlineBoardResultSource;
  idempotencyKey?: string;
}

export interface OnlineBoardResultRecord extends OnlineBoardResultPayload {
  submittedAt?: number | string;
}

export interface OnlineBoardResultAuth {
  participantToken?: string;
  tdToken?: string;
  'X-Participant-Token'?: string;
  'X-TD-Token'?: string;
}

export interface PostBoardResultResponse {
  ok: boolean;
  deduplicated: boolean;
  boardResult: OnlineBoardResultRecord;
}

export interface GetBoardResultsResponse {
  ok: boolean;
  count: number;
  boardResults: OnlineBoardResultRecord[];
}

function buildBoardResultAuthHeaders(
  authHeader?: OnlineBoardResultAuth,
  opts?: OnlineTournamentClientOptions,
  tournamentId?: string
): Record<string, string> {
  const headers: Record<string, string> = {};
  const participantToken = (
    authHeader?.['X-Participant-Token'] ?? authHeader?.participantToken ?? ''
  ).trim();
  const rawTdToken = (authHeader?.['X-TD-Token'] ?? authHeader?.tdToken ?? '').trim();
  const effectiveTdToken = tournamentId
    ? resolveEffectiveTdToken(tournamentId, rawTdToken)
    : rawTdToken;
  if (participantToken) {
    headers['X-Participant-Token'] = participantToken;
  }
  if (effectiveTdToken) {
    headers['X-TD-Token'] = effectiveTdToken;
  }
  const bearerToken = opts?.tdAuthToken?.trim() ?? '';
  if (bearerToken) {
    headers.Authorization = `Bearer ${bearerToken}`;
  }
  return headers;
}

/**
 * Verstuurt een losse borduitslag via POST /tournaments/:id/board-results.
 * Stuurt altijd `Idempotency-Key` mee (standaard `${tableId}:${round}:${boardNo}`),
 * zodat herhalingen/dubbelklikken `deduplicated: true` opleveren.
 */
/**
 * Stuurt een licht, privacy-vriendelijk integriteitssignaal (`device` of `focus_loss`)
 * naar de backend (`POST /tournaments/:id/integrity-signal`) voor TD-inzage.
 */
export async function sendOnlineIntegritySignal(
  tournamentId: string,
  participantToken: string,
  payload: OnlineIntegritySignalPayload,
  opts?: OnlineTournamentClientOptions
): Promise<void> {
  const trimmedId = requireTournamentId(tournamentId);
  const cleanToken = participantToken.trim();
  if (!cleanToken) return;
  const baseUrl = resolveBaseUrl(opts);
  await requestJson(
    `${baseUrl}/tournaments/${encodeURIComponent(trimmedId)}/integrity-signal`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Participant-Token': cleanToken,
      },
      body: JSON.stringify(payload),
    },
    opts
  );
}

export async function postBoardResult(
  tournamentId: string,
  payload: OnlineBoardResultPayload,
  authHeader: OnlineBoardResultAuth,
  opts?: OnlineTournamentClientOptions
): Promise<PostBoardResultResponse> {
  const nsTricks = Number(payload.tricksWon?.NS);
  const ewTricks = Number(payload.tricksWon?.EW);
  if (
    !payload.tableId.trim() ||
    !Number.isInteger(payload.round) ||
    payload.round < 1 ||
    !Number.isInteger(payload.boardNo) ||
    payload.boardNo < 1 ||
    !Number.isInteger(nsTricks) ||
    !Number.isInteger(ewTricks) ||
    nsTricks < 0 ||
    ewTricks < 0 ||
    nsTricks + ewTricks !== 13
  ) {
    throw new OnlineTournamentApiError(
      'INVALID_BOARD_RESULT',
      'Invalid board result payload (tricksWon NS + EW must equal 13)',
      400
    );
  }

  const baseUrl = resolveBaseUrl(opts);
  const tableId = payload.tableId.trim();
  const idempotencyKey =
    payload.idempotencyKey?.trim() || `${tableId}:${payload.round}:${payload.boardNo}`;

  const body: OnlineBoardResultPayload = {
    tableId,
    round: payload.round,
    boardNo: payload.boardNo,
    contract: payload.contract.trim(),
    declarer: payload.declarer,
    ...(payload.doubled === 'X' || payload.doubled === 'XX' ? { doubled: payload.doubled } : {}),
    tricksWon: { NS: nsTricks, EW: ewTricks },
    vulnerable: payload.vulnerable,
    scoreNS: payload.scoreNS,
    source: payload.source,
    ...(payload.idempotencyKey?.trim() ? { idempotencyKey: payload.idempotencyKey.trim() } : {}),
  };

  const trimmedId = requireTournamentId(tournamentId);
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'Idempotency-Key': idempotencyKey,
    ...buildBoardResultAuthHeaders(authHeader, opts, trimmedId),
  };

  const data = (await requestJson(
    `${baseUrl}/tournaments/${encodeURIComponent(trimmedId)}/board-results`,
    {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    },
    opts
  )) as Record<string, unknown>;

  const boardResultRaw = isPlainObject(data.boardResult)
    ? (data.boardResult as unknown as OnlineBoardResultRecord)
    : body;

  return {
    ok: typeof data.ok === 'boolean' ? data.ok : true,
    deduplicated: Boolean(data.deduplicated),
    boardResult: boardResultRaw,
  };
}

/**
 * Haalt alle geregistreerde borduitslagen op via GET /tournaments/:id/board-results.
 */
export async function getBoardResults(
  tournamentId: string,
  authHeader: OnlineBoardResultAuth,
  opts?: OnlineTournamentClientOptions
): Promise<GetBoardResultsResponse> {
  const trimmedId = requireTournamentId(tournamentId);
  const baseUrl = resolveBaseUrl(opts);
  const data = (await requestJson(
    `${baseUrl}/tournaments/${encodeURIComponent(trimmedId)}/board-results`,
    {
      method: 'GET',
      headers: buildBoardResultAuthHeaders(authHeader, opts, trimmedId),
    },
    opts
  )) as Record<string, unknown>;

  const boardResults = Array.isArray(data.boardResults)
    ? (data.boardResults as OnlineBoardResultRecord[])
    : [];
  const count = asFiniteNumber(data.count) ?? boardResults.length;

  return {
    ok: typeof data.ok === 'boolean' ? data.ok : true,
    count,
    boardResults,
  };
}

