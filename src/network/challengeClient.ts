import { Kleur, Rang, type Deal, type Kaart } from '../types/cards';
import type { BodKleur, FinalContract, Speler } from '../types/bidding';
import type { Dealer, Vulnerability } from '../types/dealer';
import { getStoredPreferences, normaliseerTdWorkerUrl } from '../utils/playerPreferences';

export type ChallengeSeat = 'N' | 'O' | 'Z' | 'W';
export type ChallengeVulnerability = 'none' | 'NS' | 'EW' | 'all';
export type ChallengeSource = 'tricks' | 'claim';

export interface ChallengeBoard {
  challengeId: string;
  boardNo: number;
  dealer: ChallengeSeat;
  vulnerable: ChallengeVulnerability;
  hands: Record<ChallengeSeat, string[]>;
  verificationHash: string;
}

export interface ChallengeSubmitPayload {
  playerId: string;
  verificationHash: string;
  contract: string;
  declarer: ChallengeSeat;
  doubled?: 'X' | 'XX';
  tricksWon: { NS: number; EW: number };
  source: ChallengeSource;
}

export interface ChallengeStandingEntry {
  playerId: string;
  submittedAt: string;
  contract: string;
  declarer: ChallengeSeat;
  doubled?: 'X' | 'XX';
  tricksWon: { NS: number; EW: number };
  scoreNS: number;
  source: ChallengeSource;
  mpPct?: number;
  imp?: number;
  fieldSize?: number;
}

export type ChallengeErrorCode =
  | 'INVALID_BOARD_HASH'
  | 'INVALID_BOARD_NO'
  | 'MISSING_FIELDS'
  | 'INVALID_URL'
  | 'NO_FETCH'
  | 'NETWORK_ERROR'
  | 'INVALID_RESPONSE'
  | (string & {});

export type FetchChallengeBoardResult =
  | { ok: true; board: ChallengeBoard }
  | { ok: false; status?: number; errorCode: ChallengeErrorCode; errorMessage?: string };

export type SubmitChallengeResult =
  | { ok: true; duplicate: boolean; entry: ChallengeStandingEntry }
  | { ok: false; status?: number; errorCode: ChallengeErrorCode; errorMessage?: string };

export type FetchChallengeStandingsResult =
  | {
      ok: true;
      challengeId: string;
      boardNo: number;
      fieldSize?: number;
      entries: ChallengeStandingEntry[];
    }
  | { ok: false; status?: number; errorCode: ChallengeErrorCode; errorMessage?: string };

export interface ChallengeRequestOptions {
  workerUrl?: string;
  fetchImpl?: typeof fetch;
}

const CHALLENGE_SEATS: readonly ChallengeSeat[] = ['N', 'O', 'Z', 'W'] as const;
const CHALLENGE_PLAYER_ID_STORAGE_KEY = 'mybridge_challenge_player_id';

const SUIT_CODE_TO_KLEUR: Readonly<Record<string, Kleur>> = {
  S: Kleur.Schoppen,
  H: Kleur.Harten,
  D: Kleur.Ruiten,
  C: Kleur.Klaveren,
};

const RANK_CODE_TO_RANG: Readonly<Record<string, Rang>> = {
  A: Rang.Aas,
  K: Rang.Heer,
  Q: Rang.Vrouw,
  J: Rang.Boer,
  T: Rang.Tien,
  '10': Rang.Tien,
  '9': Rang.Negen,
  '8': Rang.Acht,
  '7': Rang.Zeven,
  '6': Rang.Zes,
  '5': Rang.Vijf,
  '4': Rang.Vier,
  '3': Rang.Drie,
  '2': Rang.Twee,
};

const SUIT_CODE_TO_SYMBOL: Readonly<Record<string, string>> = {
  S: '♠',
  H: '♥',
  D: '♦',
  C: '♣',
};

const RANK_UI_NAMES: Readonly<Record<'nl' | 'en' | 'fr', Readonly<Record<string, string>>>> = {
  nl: { A: 'Aas', K: 'Heer', Q: 'Vrouw', J: 'Boer', T: '10', '10': '10' },
  en: { A: 'Ace', K: 'King', Q: 'Queen', J: 'Jack', T: '10', '10': '10' },
  fr: { A: 'As', K: 'Roi', Q: 'Dame', J: 'Valet', T: '10', '10': '10' },
};

const DEALER_MAP: Readonly<Record<ChallengeSeat, Dealer>> = {
  N: 'N',
  O: 'E',
  Z: 'S',
  W: 'W',
};

const VULNERABILITY_MAP: Readonly<Record<ChallengeVulnerability, Vulnerability>> = {
  none: 'None',
  NS: 'NS',
  EW: 'EW',
  all: 'All',
};

const SPELER_EN_TO_CHALLENGE_SEAT: Readonly<Record<Speler, ChallengeSeat>> = {
  north: 'N',
  east: 'O',
  south: 'Z',
  west: 'W',
};

const BOD_KLEUR_TO_CONTRACT_CODE: Readonly<Record<BodKleur, string>> = {
  clubs: 'C',
  diamonds: 'D',
  hearts: 'H',
  spades: 'S',
  notrump: 'NT',
};

function isChallengeSeat(val: unknown): val is ChallengeSeat {
  return val === 'N' || val === 'O' || val === 'Z' || val === 'W';
}

function isChallengeVulnerability(val: unknown): val is ChallengeVulnerability {
  return val === 'none' || val === 'NS' || val === 'EW' || val === 'all';
}

function isChallengeSource(val: unknown): val is ChallengeSource {
  return val === 'tricks' || val === 'claim';
}

function isTricksWon(val: unknown): val is { NS: number; EW: number } {
  if (!val || typeof val !== 'object' || Array.isArray(val)) return false;
  const candidate = val as { NS?: unknown; EW?: unknown };
  return (
    typeof candidate.NS === 'number' &&
    Number.isFinite(candidate.NS) &&
    typeof candidate.EW === 'number' &&
    Number.isFinite(candidate.EW)
  );
}

/**
 * Resolves and normalizes the public backend Worker URL (no localhost fallback, no credentials).
 */
export function resolveChallengeWorkerUrl(explicitUrl?: string): string {
  if (explicitUrl !== undefined) {
    return normaliseerTdWorkerUrl(explicitUrl);
  }
  const stored = normaliseerTdWorkerUrl(getStoredPreferences().tdWorkerUrl);
  if (stored) {
    return stored;
  }
  const env = (import.meta as { env?: Record<string, unknown> }).env;
  const envVal = typeof env?.VITE_TABLES_WORKER_URL === 'string' ? env.VITE_TABLES_WORKER_URL : '';
  return normaliseerTdWorkerUrl(envVal);
}

export function getDefaultChallengeId(now: Date = new Date()): string {
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const day = String(now.getUTCDate()).padStart(2, '0');
  return `daylong-${year}-${month}-${day}`;
}

export function getOrCreateChallengePlayerId(): string {
  const prefsName = getStoredPreferences().playerName?.trim();
  if (prefsName) {
    return prefsName;
  }
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const existing = window.localStorage.getItem(CHALLENGE_PLAYER_ID_STORAGE_KEY)?.trim();
      if (existing) {
        return existing;
      }
      const generated = `speler-${Math.random().toString(36).slice(2, 8)}`;
      window.localStorage.setItem(CHALLENGE_PLAYER_ID_STORAGE_KEY, generated);
      return generated;
    } catch {
      // Negeer storage-fouten en val terug op tijdelijke id
    }
  }
  return 'speler-1';
}

export function saveChallengePlayerId(playerId: string): string {
  const cleaned = playerId.trim().slice(0, 48);
  if (cleaned && typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(CHALLENGE_PLAYER_ID_STORAGE_KEY, cleaned);
    } catch {
      // Negeer storage-fouten
    }
  }
  return cleaned;
}

/**
 * Converteert een backend-kaartcode (zoals "SA", "SK", "HQ", "DJ", "CT") naar een lokaal Kaart-object.
 */
export function parseChallengeCard(code: string): Kaart {
  const cleaned = code.trim().toUpperCase();
  const suitCode = cleaned.slice(0, 1);
  const rankCode = cleaned.slice(1);
  const kleur = SUIT_CODE_TO_KLEUR[suitCode];
  const rang = RANK_CODE_TO_RANG[rankCode];
  if (!kleur || !rang) {
    throw new Error(`Ongeldige challenge-kaartcode: "${code}"`);
  }
  return { kleur, rang };
}

/**
 * Formatteert een backend-kaartcode naar NL/EN/FR UI-tekst met kleursymbool
 * en volledige figuurnamen (NL: Heer, Vrouw, Boer).
 */
export function formatChallengeCardNl(code: string, lang: 'nl' | 'en' | 'fr' = 'nl'): string {
  const cleaned = code.trim().toUpperCase();
  const suitSymbol = SUIT_CODE_TO_SYMBOL[cleaned.slice(0, 1)] ?? cleaned.slice(0, 1);
  const rankRaw = cleaned.slice(1);
  const rankLabel = RANK_UI_NAMES[lang]?.[rankRaw] ?? rankRaw;
  return `${suitSymbol} ${rankLabel}`;
}

/**
 * Formatteert een backend-contract (bijv. "3NT", "4S") met kleursymbolen en optioneel X/XX.
 */
export function formatChallengeContractDisplay(
  contract: string,
  doubled?: 'X' | 'XX',
  lang: 'nl' | 'en' | 'fr' = 'nl'
): string {
  const trimmed = contract.trim().toUpperCase();
  const match = /^([1-7])(NT|SA|S|H|D|C)(XX|X)?$/.exec(trimmed);
  let base = contract.trim();
  let effectiveDoubled = doubled;
  if (match) {
    const [, level, denom, inlineDoubled] = match;
    const denomDisplay =
      denom === 'NT' || denom === 'SA'
        ? lang === 'en'
          ? 'NT'
          : 'SA'
        : (SUIT_CODE_TO_SYMBOL[denom] ?? denom);
    base = `${level}${denomDisplay}`;
    if (!effectiveDoubled && (inlineDoubled === 'X' || inlineDoubled === 'XX')) {
      effectiveDoubled = inlineDoubled;
    }
  }
  return effectiveDoubled ? `${base} ${effectiveDoubled}` : base;
}

/**
 * Formatteert een backend-stoel (N/O/Z/W) naar de actieve taal.
 */
export function formatChallengeSeatDisplay(
  seat: ChallengeSeat,
  lang: 'nl' | 'en' | 'fr' = 'nl'
): string {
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

/**
 * Formatteert een numerieke scoreNS (+400 / -100 / 0).
 */
export function formatChallengeScoreNs(scoreNS: number): string {
  if (!Number.isFinite(scoreNS)) return '0';
  return scoreNS > 0 ? `+${scoreNS}` : String(scoreNS);
}

/**
 * Formatteert een ISO-datumstring deterministisch in UTC (NL: DD-MM-YYYY, FR: DD/MM/YYYY, EN: YYYY-MM-DD).
 * Geeft '—' terug als de waarde ontbreekt of ongeldig is.
 */
export function formatChallengeDate(
  submittedAt: string,
  lang: 'nl' | 'en' | 'fr' = 'nl'
): string {
  const trimmed = submittedAt.trim();
  if (!trimmed) return '—';
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return '—';
  const year = String(parsed.getUTCFullYear()).padStart(4, '0');
  const month = String(parsed.getUTCMonth() + 1).padStart(2, '0');
  const day = String(parsed.getUTCDate()).padStart(2, '0');
  if (lang === 'en') return `${year}-${month}-${day}`;
  if (lang === 'fr') return `${day}/${month}/${year}`;
  return `${day}-${month}-${year}`;
}

/**
 * Formatteert een Matchpoints-percentage (bijv. 100 -> '100%', 66.666 -> '66.7%').
 * Geeft '—' terug als de waarde ontbreekt of niet eindig is.
 */
export function formatChallengeMpPct(mpPct: number | undefined): string {
  if (typeof mpPct !== 'number' || !Number.isFinite(mpPct)) return '—';
  const rounded = Math.round(mpPct * 10) / 10;
  return Number.isInteger(rounded) ? `${rounded}%` : `${rounded.toFixed(1)}%`;
}

/**
 * Formatteert een IMP-score met expliciet + / - teken ('+4', '-3', '0').
 * Geeft '—' terug als de waarde ontbreekt of niet eindig is.
 */
export function formatChallengeImp(imp: number | undefined): string {
  if (typeof imp !== 'number' || !Number.isFinite(imp)) return '—';
  const rounded = Math.round(imp * 10) / 10;
  if (rounded === 0) return '0';
  const text = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
  return rounded > 0 ? `+${text}` : text;
}

/**
 * Bepaalt de effectieve veldgrootte: eerst top-level fieldSize, daarna entry.fieldSize, anders entries.length.
 */
export function resolveChallengeFieldSize(
  entries: readonly ChallengeStandingEntry[],
  topLevelFieldSize?: number
): number {
  if (
    typeof topLevelFieldSize === 'number' &&
    Number.isInteger(topLevelFieldSize) &&
    topLevelFieldSize >= 0
  ) {
    return topLevelFieldSize;
  }
  for (const entry of entries) {
    if (
      typeof entry.fieldSize === 'number' &&
      Number.isInteger(entry.fieldSize) &&
      entry.fieldSize >= 0
    ) {
      return entry.fieldSize;
    }
  }
  return entries.length;
}

/**
 * Converteert een ChallengeBoard exact naar het lokale MyBridge deal-, gever- en kwetsbaarheidsformaat.
 */
export function challengeBoardToLocalDeal(board: ChallengeBoard): {
  deal: Deal;
  dealer: Dealer;
  vulnerability: Vulnerability;
} {
  return {
    deal: {
      north: board.hands.N.map(parseChallengeCard),
      east: board.hands.O.map(parseChallengeCard),
      south: board.hands.Z.map(parseChallengeCard),
      west: board.hands.W.map(parseChallengeCard),
    },
    dealer: DEALER_MAP[board.dealer],
    vulnerability: VULNERABILITY_MAP[board.vulnerable],
  };
}

/**
 * Bouwt de submit-payload voor POST /challenges/{challengeId}/boards/{boardNo}/submit.
 * Laat `doubled` weg wanneer het contract niet gedubbeld/geredubbeld is.
 */
export function finalContractToChallengePayload(
  contract: FinalContract,
  tricksWon: { NS: number; EW: number },
  playerId: string,
  verificationHash: string,
  source: ChallengeSource
): ChallengeSubmitPayload {
  const denomCode = BOD_KLEUR_TO_CONTRACT_CODE[contract.suit];
  const doubled: 'X' | 'XX' | undefined = contract.isRedouble
    ? 'XX'
    : contract.isDouble
      ? 'X'
      : undefined;

  return {
    playerId: playerId.trim(),
    verificationHash: verificationHash.trim(),
    contract: `${contract.level}${denomCode}`,
    declarer: SPELER_EN_TO_CHALLENGE_SEAT[contract.declarer],
    ...(doubled ? { doubled } : {}),
    tricksWon: { NS: tricksWon.NS, EW: tricksWon.EW },
    source,
  };
}

function parseStandingEntry(raw: unknown): ChallengeStandingEntry | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const playerId = typeof obj.playerId === 'string' ? obj.playerId.trim() : '';
  const submittedAt = typeof obj.submittedAt === 'string' ? obj.submittedAt.trim() : '';
  const contract = typeof obj.contract === 'string' ? obj.contract.trim() : '';
  const declarer = obj.declarer;
  const doubled = obj.doubled === 'X' || obj.doubled === 'XX' ? obj.doubled : undefined;
  const scoreNS =
    typeof obj.scoreNS === 'number' && Number.isFinite(obj.scoreNS) ? obj.scoreNS : null;
  const source = obj.source;
  const mpPct =
    typeof obj.mpPct === 'number' && Number.isFinite(obj.mpPct) ? obj.mpPct : undefined;
  const imp = typeof obj.imp === 'number' && Number.isFinite(obj.imp) ? obj.imp : undefined;
  const fieldSize =
    typeof obj.fieldSize === 'number' && Number.isInteger(obj.fieldSize) && obj.fieldSize >= 0
      ? obj.fieldSize
      : undefined;

  if (
    !playerId ||
    !contract ||
    !isChallengeSeat(declarer) ||
    !isTricksWon(obj.tricksWon) ||
    scoreNS === null ||
    !isChallengeSource(source)
  ) {
    return null;
  }

  return {
    playerId,
    submittedAt,
    contract,
    declarer,
    ...(doubled ? { doubled } : {}),
    tricksWon: { NS: obj.tricksWon.NS, EW: obj.tricksWon.EW },
    scoreNS,
    source,
    ...(mpPct !== undefined ? { mpPct } : {}),
    ...(imp !== undefined ? { imp } : {}),
    ...(fieldSize !== undefined ? { fieldSize } : {}),
  };
}

function parseChallengeBoard(raw: unknown): ChallengeBoard | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const challengeId = typeof obj.challengeId === 'string' ? obj.challengeId.trim() : '';
  const boardNo =
    typeof obj.boardNo === 'number' && Number.isInteger(obj.boardNo) && obj.boardNo >= 1
      ? obj.boardNo
      : null;
  const verificationHash =
    typeof obj.verificationHash === 'string' ? obj.verificationHash.trim() : '';
  if (
    !challengeId ||
    boardNo === null ||
    !isChallengeSeat(obj.dealer) ||
    !isChallengeVulnerability(obj.vulnerable) ||
    !verificationHash ||
    !obj.hands ||
    typeof obj.hands !== 'object' ||
    Array.isArray(obj.hands)
  ) {
    return null;
  }
  const rawHands = obj.hands as Record<string, unknown>;
  const hands: Record<ChallengeSeat, string[]> = { N: [], O: [], Z: [], W: [] };
  for (const seat of CHALLENGE_SEATS) {
    const list = rawHands[seat];
    if (!Array.isArray(list) || list.length !== 13 || !list.every((c) => typeof c === 'string')) {
      return null;
    }
    hands[seat] = [...list];
  }
  return {
    challengeId,
    boardNo,
    dealer: obj.dealer,
    vulnerable: obj.vulnerable,
    hands,
    verificationHash,
  };
}

function extractErrorInfo(rawBody: unknown, status: number): {
  errorCode: ChallengeErrorCode;
  errorMessage?: string;
} {
  if (rawBody && typeof rawBody === 'object' && !Array.isArray(rawBody)) {
    const obj = rawBody as Record<string, unknown>;
    const code =
      typeof obj.error === 'string' && obj.error.trim()
        ? obj.error.trim()
        : typeof obj.code === 'string' && obj.code.trim()
          ? obj.code.trim()
          : `HTTP_${status}`;
    const message =
      typeof obj.message === 'string' && obj.message.trim() ? obj.message.trim() : undefined;
    return { errorCode: code, ...(message ? { errorMessage: message } : {}) };
  }
  return {
    errorCode: `HTTP_${status}`,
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

function getFetcher(opts?: ChallengeRequestOptions): typeof fetch | undefined {
  return opts?.fetchImpl ?? (typeof fetch === 'function' ? fetch : undefined);
}

/**
 * 1. Haalt een deterministisch, server-gecached challenge-bord op.
 * Publiek endpoint zonder beheersleutel.
 */
export async function fetchChallengeBoard(
  challengeId: string,
  boardNo: number,
  opts?: ChallengeRequestOptions
): Promise<FetchChallengeBoardResult> {
  const base = resolveChallengeWorkerUrl(opts?.workerUrl);
  if (!base) {
    return { ok: false, errorCode: 'INVALID_URL' };
  }
  const trimmedId = challengeId.trim();
  if (!trimmedId || !Number.isInteger(boardNo) || boardNo < 1) {
    return { ok: false, errorCode: 'INVALID_BOARD_NO' };
  }
  const fetcher = getFetcher(opts);
  if (!fetcher) {
    return { ok: false, errorCode: 'NO_FETCH' };
  }
  const url = `${base}/challenges/${encodeURIComponent(trimmedId)}/boards/${encodeURIComponent(String(boardNo))}`;
  try {
    const res = await fetcher(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    const rawBody = await readJsonOrText(res);
    if (!res.ok) {
      return { ok: false, status: res.status, ...extractErrorInfo(rawBody, res.status) };
    }
    const board =
      rawBody && typeof rawBody === 'object' && (rawBody as { ok?: unknown }).ok === true
        ? parseChallengeBoard((rawBody as { board?: unknown }).board)
        : null;
    if (!board) {
      return { ok: false, status: res.status, errorCode: 'INVALID_RESPONSE' };
    }
    return { ok: true, board };
  } catch (err) {
    return {
      ok: false,
      errorCode: 'NETWORK_ERROR',
      errorMessage: err instanceof Error ? err.message : undefined,
    };
  }
}

/**
 * 2. Stuurt een eindresultaat idempotent in per challengeId:boardNo:playerId.
 * Publiek endpoint zonder beheersleutel.
 */
export async function submitChallengeResult(
  challengeId: string,
  boardNo: number,
  payload: ChallengeSubmitPayload,
  opts?: ChallengeRequestOptions
): Promise<SubmitChallengeResult> {
  const base = resolveChallengeWorkerUrl(opts?.workerUrl);
  if (!base) {
    return { ok: false, errorCode: 'INVALID_URL' };
  }
  const trimmedId = challengeId.trim();
  if (!trimmedId || !Number.isInteger(boardNo) || boardNo < 1) {
    return { ok: false, errorCode: 'INVALID_BOARD_NO' };
  }
  if (!payload.playerId.trim() || !payload.verificationHash.trim() || !payload.contract.trim()) {
    return { ok: false, errorCode: 'MISSING_FIELDS' };
  }
  const fetcher = getFetcher(opts);
  if (!fetcher) {
    return { ok: false, errorCode: 'NO_FETCH' };
  }
  const url = `${base}/challenges/${encodeURIComponent(trimmedId)}/boards/${encodeURIComponent(String(boardNo))}/submit`;
  const cleanBody: ChallengeSubmitPayload = {
    playerId: payload.playerId.trim(),
    verificationHash: payload.verificationHash.trim(),
    contract: payload.contract.trim(),
    declarer: payload.declarer,
    ...(payload.doubled ? { doubled: payload.doubled } : {}),
    tricksWon: { NS: payload.tricksWon.NS, EW: payload.tricksWon.EW },
    source: payload.source,
  };
  try {
    const res = await fetcher(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(cleanBody),
    });
    const rawBody = await readJsonOrText(res);
    if (!res.ok) {
      return { ok: false, status: res.status, ...extractErrorInfo(rawBody, res.status) };
    }
    const obj =
      rawBody && typeof rawBody === 'object' && !Array.isArray(rawBody)
        ? (rawBody as Record<string, unknown>)
        : null;
    const entry = obj && obj.ok === true ? parseStandingEntry(obj.entry) : null;
    if (!obj || !entry) {
      return { ok: false, status: res.status, errorCode: 'INVALID_RESPONSE' };
    }
    return {
      ok: true,
      duplicate: obj.duplicate === true,
      entry,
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
 * 3. Haalt de tussenstand op, gesorteerd op scoreNS (hoogste eerst).
 * Publiek endpoint zonder beheersleutel.
 */
export async function fetchChallengeStandings(
  challengeId: string,
  boardNo: number,
  opts?: ChallengeRequestOptions
): Promise<FetchChallengeStandingsResult> {
  const base = resolveChallengeWorkerUrl(opts?.workerUrl);
  if (!base) {
    return { ok: false, errorCode: 'INVALID_URL' };
  }
  const trimmedId = challengeId.trim();
  if (!trimmedId || !Number.isInteger(boardNo) || boardNo < 1) {
    return { ok: false, errorCode: 'INVALID_BOARD_NO' };
  }
  const fetcher = getFetcher(opts);
  if (!fetcher) {
    return { ok: false, errorCode: 'NO_FETCH' };
  }
  const url = `${base}/challenges/${encodeURIComponent(trimmedId)}/boards/${encodeURIComponent(String(boardNo))}/standings`;
  try {
    const res = await fetcher(url, {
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
    if (!obj || obj.ok !== true || !Array.isArray(obj.entries)) {
      return { ok: false, status: res.status, errorCode: 'INVALID_RESPONSE' };
    }
    const entries = obj.entries
      .map(parseStandingEntry)
      .filter((entry): entry is ChallengeStandingEntry => entry !== null)
      .sort((a, b) => b.scoreNS - a.scoreNS);
    const fieldSize =
      typeof obj.fieldSize === 'number' && Number.isInteger(obj.fieldSize) && obj.fieldSize >= 0
        ? obj.fieldSize
        : undefined;
    return {
      ok: true,
      challengeId: typeof obj.challengeId === 'string' && obj.challengeId.trim()
        ? obj.challengeId.trim()
        : trimmedId,
      boardNo: typeof obj.boardNo === 'number' && Number.isInteger(obj.boardNo)
        ? obj.boardNo
        : boardNo,
      ...(fieldSize !== undefined ? { fieldSize } : {}),
      entries,
    };
  } catch (err) {
    return {
      ok: false,
      errorCode: 'NETWORK_ERROR',
      errorMessage: err instanceof Error ? err.message : undefined,
    };
  }
}
