import type {
  BoardResultPayload,
  ChatMessage,
  PbnBoardResult,
  PbnMeta,
  Role,
  Seat,
  SeatInfo,
  ServerMessage,
  SnapshotRobotMeta,
  TablePhase,
  TdAnnouncement,
  TdCallState,
  TdStatusMessage,
  TrickCard,
  Vulnerability,
} from "./protocol";
import type { AuctionEntry, PendingClaim, PendingExplanationRequest } from "./clientTypes";

export const SEAT_ORDER: readonly Seat[] = ["N", "O", "Z", "W"] as const;
export const MAX_CHAT_MESSAGES = 50;
export const MAX_CHAT_TEXT_LENGTH = 240;

const RANK_ORDER: Record<string, number> = {
  A: 14,
  K: 13,
  Q: 12,
  J: 11,
  T: 10,
  "10": 10,
  "9": 9,
  "8": 8,
  "7": 7,
  "6": 6,
  "5": 5,
  "4": 4,
  "3": 3,
  "2": 2,
};

const SUIT_SYMBOLS: Record<string, string> = {
  S: "♠",
  H: "♥",
  D: "♦",
  C: "♣",
};

const RANK_LABELS_BY_LANG: Record<"nl" | "en" | "fr", Record<string, string>> = {
  nl: { A: "A", K: "H", Q: "V", J: "B", T: "10" },
  en: { A: "A", K: "K", Q: "Q", J: "J", T: "10" },
  fr: { A: "A", K: "R", Q: "D", J: "V", T: "10" },
};

export interface UrlConnectionParams {
  serverUrl?: string;
  tableId?: string;
  token?: string;
  playerToken?: string;
  name?: string;
  role?: Role;
  tournamentId?: string;
  debug?: boolean;
}

export interface LiveInviteUrlOptions {
  baseUrl: string;
  serverUrl?: string;
  tableId: string;
  token: string;
  name?: string;
  tournamentId?: string;
  debug?: boolean;
}

const LEGACY_SENSITIVE_QUERY_KEYS = [
  "table",
  "tableId",
  "token",
  "server",
  "serverUrl",
  "wsUrl",
  "name",
  "clientName",
  "tournament",
  "tournamentId",
  "adminKey",
  "x-admin-key",
] as const;

const LEGACY_SENSITIVE_QUERY_KEYS_LOWER = new Set(
  LEGACY_SENSITIVE_QUERY_KEYS.map((k) => k.toLowerCase())
);

function parseHashFragmentParams(hash: string): URLSearchParams {
  const raw = hash.startsWith("#") ? hash.slice(1) : hash;
  if (!raw) return new URLSearchParams();

  const qIdx = raw.indexOf("?");
  if (qIdx !== -1) {
    return new URLSearchParams(raw.slice(qIdx + 1));
  }
  if (raw.includes("=")) {
    return new URLSearchParams(raw);
  }
  return new URLSearchParams();
}

function pickFirst(params: URLSearchParams, keys: readonly string[]): string {
  for (const key of keys) {
    const value = (params.get(key) ?? "").trim();
    if (value) return value;
  }
  return "";
}

/**
 * Leest verbindingsparameters primair uit het URL-fragment (`#table=...&token=...` of `#/pad?table=...`).
 * Houdt `?debug=1` (en overige niet-gevoelige query-parameters) in de query-string intact.
 *
 * @deprecated De fallback naar `window.location.search` voor `table`/`tableId` en `token`
 * is tijdelijk en wordt in een volgende release verwijderd. Gebruik `#table=...&token=...`.
 */
export function leesVerbindingsParamsUitUrl(search: string, hash = ""): UrlConnectionParams {
  const effectiveSearch = search.startsWith("#") && !hash ? "" : search;
  const effectiveHash = search.startsWith("#") && !hash ? search : hash;

  const hashParams = parseHashFragmentParams(effectiveHash);
  const cleanSearch = effectiveSearch.startsWith("?") ? effectiveSearch.slice(1) : effectiveSearch;
  const queryParams = cleanSearch ? new URLSearchParams(cleanSearch) : new URLSearchParams();

  const hashServer = pickFirst(hashParams, ["server", "serverUrl", "wsUrl"]);
  const queryServer = pickFirst(queryParams, ["server", "serverUrl", "wsUrl"]);
  const serverUrl = hashServer || queryServer;

  const hashTable = pickFirst(hashParams, ["table", "tableId"]);
  // @deprecated Tijdelijke fallback voor oude ?table=... / ?tableId=... links.
  const queryTable = pickFirst(queryParams, ["table", "tableId"]);
  const tableId = hashTable || queryTable;

  const hashToken = pickFirst(hashParams, ["token"]);
  // @deprecated Tijdelijke fallback voor oude ?token=... links.
  const queryToken = pickFirst(queryParams, ["token"]);
  const token = hashToken || queryToken;

  const hashPlayerToken = pickFirst(hashParams, ["playerToken"]);
  const queryPlayerToken = pickFirst(queryParams, ["playerToken"]);
  const playerToken = hashPlayerToken || queryPlayerToken;

  const hashName = pickFirst(hashParams, ["name", "clientName"]);
  const queryName = pickFirst(queryParams, ["name", "clientName"]);
  const name = hashName || queryName;

  const hashTournament = pickFirst(hashParams, ["tournament", "tournamentId"]);
  const queryTournament = pickFirst(queryParams, ["tournament", "tournamentId"]);
  const tournamentId = hashTournament || queryTournament;

  const rawRole = pickFirst(hashParams, ["role"]) || pickFirst(queryParams, ["role"]);
  const role = normalizeRoleParam(rawRole);

  const debugRaw = (pickFirst(queryParams, ["debug"]) || pickFirst(hashParams, ["debug"])).toLowerCase();
  const debug = debugRaw === "1" || debugRaw === "true";

  return {
    ...(serverUrl ? { serverUrl } : {}),
    ...(tableId ? { tableId } : {}),
    ...(token ? { token } : {}),
    ...(playerToken ? { playerToken } : {}),
    ...(name ? { name } : {}),
    ...(role ? { role } : {}),
    ...(tournamentId ? { tournamentId } : {}),
    ...(debug ? { debug: true } : {}),
  };
}

/**
 * Geeft `true` terug wanneer `table`/`tableId` of `token` nog via de deprecated `?`-query-string
 * wordt aangeleverd in plaats van het `#`-fragment.
 *
 * @deprecated Hulpmiddel voor tijdelijke migratie van oude `?`-links naar `#`.
 */
export function heeftDeprecatedQueryToken(search: string, hash = ""): boolean {
  const effectiveSearch = search.startsWith("#") && !hash ? "" : search;
  const effectiveHash = search.startsWith("#") && !hash ? search : hash;
  const hashParams = parseHashFragmentParams(effectiveHash);
  const cleanSearch = effectiveSearch.startsWith("?") ? effectiveSearch.slice(1) : effectiveSearch;
  const queryParams = cleanSearch ? new URLSearchParams(cleanSearch) : new URLSearchParams();

  const hashTable = pickFirst(hashParams, ["table", "tableId"]);
  const queryTable = pickFirst(queryParams, ["table", "tableId"]);
  const hashToken = pickFirst(hashParams, ["token"]);
  const queryToken = pickFirst(queryParams, ["token"]);

  return Boolean((!hashTable && queryTable) || (!hashToken && queryToken));
}

/**
 * Bepaalt of de URL direct de live tafelsessie of debug-verbindingslaag vraagt.
 */
export function heeftLiveUrlParams(search: string, hash = ""): boolean {
  const p = leesVerbindingsParamsUitUrl(search, hash);
  return Boolean(p.serverUrl || p.tableId || p.token || p.playerToken || p.debug);
}

/**
 * Bouwt een veilige uitnodigings- of QR-link met `table` en `token` uitsluitend in het `#`-fragment.
 * Alleen niet-gevoelige vlaggen (zoals `?debug=1`) mogen in de query-string staan.
 */
export function bouwLiveUitnodigingsUrl(opts: LiveInviteUrlOptions): string {
  const parsed = new URL(opts.baseUrl, "http://localhost");
  const isAbsolute = /^[a-z][a-z0-9+.-]*:/i.test(opts.baseUrl);

  for (const key of Array.from(parsed.searchParams.keys())) {
    if (LEGACY_SENSITIVE_QUERY_KEYS_LOWER.has(key.toLowerCase())) {
      parsed.searchParams.delete(key);
    }
  }
  if (opts.debug) {
    parsed.searchParams.set("debug", "1");
  }

  const hashParams = new URLSearchParams();
  if (opts.serverUrl?.trim()) {
    hashParams.set("server", opts.serverUrl.trim());
  }
  hashParams.set("table", opts.tableId.trim());
  hashParams.set("token", opts.token.trim());
  if (opts.name?.trim()) {
    hashParams.set("name", opts.name.trim());
  }
  if (opts.tournamentId?.trim()) {
    hashParams.set("tournament", opts.tournamentId.trim());
  }
  parsed.hash = hashParams.toString();

  if (isAbsolute) {
    return parsed.toString();
  }
  return `${parsed.pathname}${parsed.search}${parsed.hash}`;
}

/**
 * Verplaatst legacy `?`-tokens (`table`/`tableId`/`token` + optionele `server`/`name`)
 * naar het `#`-fragment met behoud van niet-gevoelige query-parameters zoals `?debug=1`.
 * Geeft `null` terug als er geen migratie nodig is (zodat `history.replaceState` niet onnodig draait).
 */
export function migreerLegacyQueryTokensNaarHash(href: string): string | null {
  const isAbsolute = /^[a-z][a-z0-9+.-]*:/i.test(href);
  const parsed = new URL(href, "http://localhost");

  const hasLegacyTableOrToken =
    parsed.searchParams.has("token") ||
    parsed.searchParams.has("table") ||
    parsed.searchParams.has("tableId");
  if (!hasLegacyTableOrToken) {
    return null;
  }

  const hashRaw = parsed.hash.startsWith("#") ? parsed.hash.slice(1) : parsed.hash;
  const qIdx = hashRaw.indexOf("?");
  const hashPrefix = qIdx !== -1 ? hashRaw.slice(0, qIdx) : "";
  const hashParams = parseHashFragmentParams(parsed.hash);

  const moveIfMissing = (targetKey: string, sourceKeys: readonly string[]) => {
    if (!pickFirst(hashParams, sourceKeys)) {
      const legacyVal = pickFirst(parsed.searchParams, sourceKeys);
      if (legacyVal) {
        hashParams.set(targetKey, legacyVal);
      }
    }
    for (const key of sourceKeys) {
      parsed.searchParams.delete(key);
    }
  };

  moveIfMissing("server", ["server", "serverUrl", "wsUrl"]);
  moveIfMissing("table", ["table", "tableId"]);
  moveIfMissing("token", ["token"]);
  moveIfMissing("name", ["name", "clientName"]);
  moveIfMissing("tournament", ["tournament", "tournamentId"]);

  const nextFragment = hashParams.toString();
  parsed.hash = hashPrefix ? `${hashPrefix}?${nextFragment}` : nextFragment;

  if (isAbsolute) {
    return parsed.toString();
  }
  return `${parsed.pathname}${parsed.search}${parsed.hash}`;
}

/**
 * Maskeert eventuele `token=...`-waarden in een URL-hash zodat feedback- of foutcontext
 * nooit ruwe stoeltokens lekt.
 */
export function saniteerTokenUitHash(hash: string): string {
  if (!hash) return hash;
  return hash.replace(/([#&?](?:token|playerToken)=)[^&#]*/gi, "$1[redacted]");
}

export type PlayerSeatStatus = "assigned" | "paused" | "waiting" | "completed";

export interface PlayerSeatLookupResult {
  tournamentId: string;
  round: number | null;
  tableId: string | null;
  seat: Seat | null;
  tableToken: string | null;
  name?: string;
  status: PlayerSeatStatus;
}

export interface CurrentPlayerSeatSnapshot {
  round: number | null;
  tableId: string | null;
  status: PlayerSeatStatus | "idle" | "loading" | "error";
  seat?: Seat | null;
  tableToken?: string | null;
}

/**
 * Geeft `true` terug wanneer de nieuwe `/player-seat` indeling verschilt van de huidige
 * (`round`, `tableId`, `status`, of optioneel `seat`/`tableToken`).
 */
export function hasPlayerSeatChanged(
  current: CurrentPlayerSeatSnapshot,
  next: PlayerSeatLookupResult
): boolean {
  return (
    next.round !== current.round ||
    next.tableId !== current.tableId ||
    next.status !== current.status ||
    (current.seat !== undefined && next.seat !== current.seat) ||
    (current.tableToken !== undefined && next.tableToken !== current.tableToken)
  );
}

export type PlayerSeatFetchResult =
  | { ok: true; seat: PlayerSeatLookupResult }
  | { ok: false; status?: number; errorCode: string; errorMessage?: string };

/**
 * Bouwt de publieke URL voor `GET /tournaments/:id/player-seat?token=<playerToken>`.
 * Zet `ws://`/`wss://` om naar `http://`/`https://` en valt nooit terug op Vite localhost.
 */
export function buildPlayerSeatUrl(
  workerUrl: string,
  tournamentId: string,
  playerToken: string
): string {
  const trimmedServer = workerUrl.trim().replace(/\/+$/, "");
  const trimmedTournament = tournamentId.trim();
  const trimmedToken = playerToken.trim();
  if (!trimmedServer || !trimmedTournament || !trimmedToken) {
    return "";
  }
  const normalizedHttp = trimmedServer
    .replace(/^ws:\/\//i, "http://")
    .replace(/^wss:\/\//i, "https://");
  if (!/^https?:\/\//i.test(normalizedHttp)) {
    return "";
  }
  try {
    const parsed = new URL(normalizedHttp);
    const cleanPath = parsed.pathname
      .replace(/\/tables\/[^/]+\/ws\/?$/i, "")
      .replace(/\/ws\/?$/i, "")
      .replace(/\/+$/, "");
    parsed.pathname = `${cleanPath}/tournaments/${encodeURIComponent(trimmedTournament)}/player-seat`;
    parsed.search = `token=${encodeURIComponent(trimmedToken)}`;
    parsed.hash = "";
    return parsed.toString();
  } catch {
    return "";
  }
}

/**
 * Valideert en normaliseert de respons van `GET /tournaments/:id/player-seat`.
 */
export function parsePlayerSeatResponse(data: unknown): PlayerSeatLookupResult | null {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return null;
  }
  const obj = data as Record<string, unknown>;
  const rawStatus = typeof obj.status === "string" ? obj.status.trim().toLowerCase() : "";
  if (
    rawStatus !== "assigned" &&
    rawStatus !== "paused" &&
    rawStatus !== "waiting" &&
    rawStatus !== "completed"
  ) {
    return null;
  }
  const tournamentId =
    typeof obj.tournamentId === "string" ? obj.tournamentId.trim() : "";
  const round =
    typeof obj.round === "number" && Number.isFinite(obj.round) && obj.round >= 1
      ? Math.floor(obj.round)
      : null;
  const tableId =
    typeof obj.tableId === "string" && obj.tableId.trim() ? obj.tableId.trim() : null;
  const seatCandidate =
    typeof obj.seat === "string" ? obj.seat.trim().toUpperCase() : "";
  const seat: Seat | null = isSeat(seatCandidate) ? seatCandidate : null;
  const tableToken =
    typeof obj.tableToken === "string" && obj.tableToken.trim()
      ? obj.tableToken.trim()
      : null;
  const name =
    typeof obj.name === "string" && obj.name.trim() ? obj.name.trim() : undefined;

  return {
    tournamentId,
    round,
    tableId,
    seat,
    tableToken,
    ...(name ? { name } : {}),
    status: rawStatus,
  };
}

/**
 * Roept het publieke endpoint `GET /tournaments/:id/player-seat?token=<playerToken>` aan.
 * Stuurt nooit `X-Admin-Key` mee en logt nooit tokens in de console.
 */
export async function fetchPlayerSeat(opts: {
  workerUrl: string;
  tournamentId: string;
  playerToken: string;
  fetchImpl?: typeof fetch;
}): Promise<PlayerSeatFetchResult> {
  const url = buildPlayerSeatUrl(opts.workerUrl, opts.tournamentId, opts.playerToken);
  if (!url) {
    return {
      ok: false,
      errorCode: "INVALID_URL",
      errorMessage: "Worker URL, tournament or playerToken missing.",
    };
  }
  const fetcher = opts.fetchImpl ?? (typeof fetch === "function" ? fetch : undefined);
  if (!fetcher) {
    return {
      ok: false,
      errorCode: "NO_FETCH",
    };
  }
  try {
    const res = await fetcher(url, {
      method: "GET",
      headers: {
        Accept: "application/json",
      },
    });
    const contentType = res.headers.get("content-type") ?? "";
    const rawBody = contentType.includes("application/json")
      ? await res.json().catch(() => null)
      : await res.text().catch(() => "");

    if (!res.ok) {
      const errorMessage =
        typeof rawBody === "string" && rawBody.trim()
          ? rawBody.trim()
          : rawBody &&
              typeof rawBody === "object" &&
              typeof (rawBody as { error?: unknown }).error === "string"
            ? (rawBody as { error: string }).error.trim()
            : `HTTP ${res.status}`;
      return {
        ok: false,
        status: res.status,
        errorCode: `HTTP_${res.status}`,
        errorMessage,
      };
    }

    const seat = parsePlayerSeatResponse(rawBody);
    if (!seat) {
      return {
        ok: false,
        status: res.status,
        errorCode: "INVALID_RESPONSE",
      };
    }
    return {
      ok: true,
      seat,
    };
  } catch (err) {
    return {
      ok: false,
      errorCode: "NETWORK_ERROR",
      errorMessage: err instanceof Error ? err.message : undefined,
    };
  }
}

const REDACTED_TOKEN_KEYS = new Set([
  "token",
  "playertoken",
  "tabletoken",
  "player1token",
  "player2token",
  "seattoken",
  "tdtoken",
  "admintoken",
  "x-seat-token",
  "x-admin-key",
]);

const STRIPPED_TRACE_KEYS = new Set([
  "executorhands",
  "hands",
  "declarerhand",
  "alerttext",
  "explanation",
  "question",
  "chat",
]);

/**
 * Redacteert gevoelige `token`-velden en verwijdert vertrouwelijke hand-/alert-velden
 * uit protocol-payloads voor debug-logs en overlays.
 * Muteert het originele berichtobject nooit (zodat `ws.send` het echte token behoudt).
 */
export function redactProtocolPayload(payload: unknown): unknown {
  if (payload === null || typeof payload !== "object") {
    return payload;
  }
  if (Array.isArray(payload)) {
    return payload.map((item) => redactProtocolPayload(item));
  }
  const source = payload as Record<string, unknown>;
  const clone: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(source)) {
    const lowerKey = key.toLowerCase();
    if (STRIPPED_TRACE_KEYS.has(lowerKey)) {
      continue;
    }
    if (
      REDACTED_TOKEN_KEYS.has(lowerKey) &&
      typeof value === "string" &&
      value.length > 0
    ) {
      clone[key] = "[redacted]";
    } else {
      clone[key] = redactProtocolPayload(value);
    }
  }
  return clone;
}

export interface LiveTableState {
  tableId: string;
  role: Role | null;
  phase: TablePhase | null;
  seats: SeatInfo[];
  boardNo: number | null;
  dealer: Seat | null;
  declarer: Seat | null;
  dummySeat: Seat | null;
  turn: Seat | null;
  auction: AuctionEntry[];
  trick: TrickCard[];
  completedTrick?: TrickCard[] | null;
  completedTrickWinner?: Seat | null;
  tricksWon: { NS: number; EW: number };
  vulnerable?: Vulnerability | null;
  hand: string[];
  dummy: string[] | null;
  declarerHand?: string[] | null;
  pendingClaim?: PendingClaim | null;
  pendingExplanationRequests?: PendingExplanationRequest[];
  robotMeta?: SnapshotRobotMeta | null;
  executorHands?: Partial<Record<Seat, string[]>>;
  isOpen?: boolean | null;
  managedByTournament?: boolean;
  turnStartedAt?: number | null;
  turnTimeoutAt?: number | null;
  timeoutWarning?: { seat: Seat; deadlineAt?: number; remainingMs?: number } | null;
  timeoutNotice?: { seat: Seat; action?: string } | null;
  chat?: ChatMessage[];
  pbnMeta?: PbnMeta | null;
  pbnBoardResult?: PbnBoardResult | null;
  tdCall?: TdCallState | null;
  tdStatusMessage?: TdStatusMessage | null;
  tdAnnouncement?: TdAnnouncement | null;
  lastSeq: number;
  currentSeq: number | null;
  lastEventType: string | null;
  lastBoardResult: Record<string, unknown> | null;
}

export function createInitialLiveTableState(tableId = ""): LiveTableState {
  return {
    tableId,
    role: null,
    phase: null,
    seats: SEAT_ORDER.map((seat) => ({ seat, connected: false, isRobot: false })),
    boardNo: null,
    dealer: null,
    declarer: null,
    dummySeat: null,
    turn: null,
    auction: [],
    trick: [],
    completedTrick: null,
    completedTrickWinner: null,
    tricksWon: { NS: 0, EW: 0 },
    vulnerable: null,
    hand: [],
    dummy: null,
    declarerHand: null,
    pendingClaim: null,
    pendingExplanationRequests: [],
    robotMeta: null,
    executorHands: {},
    isOpen: null,
    managedByTournament: false,
    turnStartedAt: null,
    turnTimeoutAt: null,
    timeoutWarning: null,
    timeoutNotice: null,
    chat: [],
    pbnMeta: null,
    pbnBoardResult: null,
    tdCall: null,
    tdStatusMessage: null,
    tdAnnouncement: null,
    lastSeq: 0,
    currentSeq: null,
    lastEventType: null,
    lastBoardResult: null,
  };
}

function normalizeChatMessage(raw: unknown): ChatMessage | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === "string" && obj.id.trim() ? obj.id.trim() : null;
  const seat: ChatMessage["seat"] | null = isSeat(obj.seat)
    ? obj.seat
    : obj.seat === "TD"
      ? "TD"
      : null;
  const text =
    typeof obj.text === "string"
      ? obj.text.trim().slice(0, MAX_CHAT_TEXT_LENGTH)
      : "";
  const ts =
    typeof obj.ts === "number" && Number.isFinite(obj.ts) ? obj.ts : Date.now();
  if (!id || !seat || !text) return null;
  const rawName = typeof obj.name === "string" ? obj.name.trim() : "";
  return {
    id,
    seat,
    name: rawName || seat,
    text,
    ts,
  };
}

function mergeChatMessages(
  existing: readonly ChatMessage[],
  incoming: readonly unknown[]
): ChatMessage[] {
  const seen = new Set<string>();
  const merged: ChatMessage[] = [];
  for (const item of existing) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      merged.push(item);
    }
  }
  for (const raw of incoming) {
    const normalized = normalizeChatMessage(raw);
    if (normalized && !seen.has(normalized.id)) {
      seen.add(normalized.id);
      merged.push(normalized);
    }
  }
  return merged.length > MAX_CHAT_MESSAGES
    ? merged.slice(merged.length - MAX_CHAT_MESSAGES)
    : merged;
}

function normalizePbnMeta(raw: unknown): PbnMeta | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const boardNumbers = Array.isArray(obj.boardNumbers)
    ? obj.boardNumbers.filter((n): n is number => typeof n === "number" && Number.isFinite(n))
    : [];
  const totalBoards =
    typeof obj.totalBoards === "number" && Number.isFinite(obj.totalBoards) && obj.totalBoards >= 0
      ? Math.floor(obj.totalBoards)
      : boardNumbers.length;
  if (totalBoards <= 0) return null;
  const rawIdx =
    typeof obj.currentBoardIndex === "number" && Number.isFinite(obj.currentBoardIndex)
      ? Math.floor(obj.currentBoardIndex)
      : 0;
  const currentBoardIndex = Math.max(0, Math.min(totalBoards - 1, rawIdx));
  const label = typeof obj.label === "string" && obj.label.trim() ? obj.label.trim() : undefined;
  return {
    ...(label ? { label } : {}),
    totalBoards,
    currentBoardIndex,
    boardNumbers,
  };
}

export function normalizePbnBoardResult(raw: unknown): PbnBoardResult | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.boardNo !== "number" || !Number.isFinite(obj.boardNo)) return null;
  const originalOrientation =
    obj.originalOrientation === "NS" || obj.originalOrientation === "EW"
      ? obj.originalOrientation
      : undefined;
  const originalContract =
    typeof obj.originalContract === "string" && obj.originalContract.trim()
      ? obj.originalContract.trim()
      : undefined;
  const originalDeclarer = isSeat(obj.originalDeclarer) ? obj.originalDeclarer : undefined;
  const originalResult =
    typeof obj.originalResult === "string" && obj.originalResult.trim()
      ? obj.originalResult.trim()
      : undefined;
  const originalScore =
    typeof obj.originalScore === "number" && Number.isFinite(obj.originalScore)
      ? obj.originalScore
      : undefined;
  return {
    boardNo: obj.boardNo,
    ...(originalOrientation ? { originalOrientation } : {}),
    ...(originalContract ? { originalContract } : {}),
    ...(originalDeclarer ? { originalDeclarer } : {}),
    ...(originalResult ? { originalResult } : {}),
    ...(originalScore !== undefined ? { originalScore } : {}),
  };
}

export interface PbnBoardResultFormatLabels {
  sessionLabel: string;
  byLabel: string;
  origEwLabel: string;
  origNsLabel: string;
  formatSeat: (seat: Seat) => string;
  formatContract: (contract: string) => string;
}

/**
 * Formatteert pbnBoardResult als compacte vergelijkingsregel zonder undefined of lege haakjes.
 */
export function formatPbnBoardResultText(
  result: PbnBoardResult | null | undefined,
  labels: PbnBoardResultFormatLabels
): string | null {
  if (!result) return null;
  const contractText = result.originalContract?.trim()
    ? labels.formatContract(result.originalContract.trim())
    : "";
  const declarerText = result.originalDeclarer
    ? `${labels.byLabel} ${labels.formatSeat(result.originalDeclarer)}`
    : "";
  const contractDeclarer = [contractText, declarerText].filter(Boolean).join(" ");

  const resultText = result.originalResult?.trim() ?? "";
  const scoreText =
    typeof result.originalScore === "number" && Number.isFinite(result.originalScore)
      ? `(${result.originalScore > 0 ? `+${result.originalScore}` : String(result.originalScore)})`
      : "";
  const resultScore = [resultText, scoreText].filter(Boolean).join(" ");

  const mainText = [contractDeclarer, resultScore].filter(Boolean).join(", ");
  const orientationText =
    result.originalOrientation === "EW"
      ? `(${labels.origEwLabel})`
      : result.originalOrientation === "NS"
        ? `(${labels.origNsLabel})`
        : "";
  const body = [mainText, orientationText].filter(Boolean).join(" ");
  if (!body) return null;
  const label = labels.sessionLabel.trim();
  return label ? `${label}: ${body}` : body;
}

function normalizeRobotMeta(raw: unknown): SnapshotRobotMeta | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const rawExecutors =
    obj.executors && typeof obj.executors === "object" && !Array.isArray(obj.executors)
      ? (obj.executors as Record<string, unknown>)
      : {};
  const executors: Partial<Record<Seat, Seat>> = {};
  for (const seat of SEAT_ORDER) {
    const val = rawExecutors[seat];
    if (isSeat(val)) {
      executors[seat] = val;
    }
  }
  const epoch = typeof obj.epoch === "number" && Number.isFinite(obj.epoch) ? obj.epoch : 0;
  return { executors, epoch };
}

function normalizeExecutorHands(raw: unknown): Partial<Record<Seat, string[]>> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const obj = raw as Record<string, unknown>;
  const result: Partial<Record<Seat, string[]>> = {};
  for (const seat of SEAT_ORDER) {
    const cards = obj[seat];
    if (isStringArray(cards)) {
      result[seat] = [...cards];
    }
  }
  return result;
}

function mergeRobotMeta(
  current: SnapshotRobotMeta | null | undefined,
  incoming: unknown
): SnapshotRobotMeta | null {
  if (incoming === undefined) return current ?? null;
  const normalized = normalizeRobotMeta(incoming);
  if (!normalized) return current ?? null;
  if (current && normalized.epoch < current.epoch) {
    return current;
  }
  return normalized;
}

/**
 * Past publieke info van GET /tables/:tableId/info toe op de lokale live-tafelstate.
 * Voorkomt dat een vertraagde HTTP-response nieuwere WebSocket-state (currentSeq !== null)
 * of een hogere robotMeta.epoch terugdraait.
 */
export function applyLiveTableInfo(
  state: LiveTableState,
  info: {
    tableId?: string;
    isOpen?: boolean;
    managedByTournament?: boolean;
    boardNo?: number;
    phase?: TablePhase;
    seats?: SeatInfo[];
    robotMeta?: SnapshotRobotMeta | null;
  }
): LiveTableState {
  const hasWsSync = state.currentSeq !== null;
  const nextRobotMeta =
    hasWsSync && state.robotMeta && info.robotMeta !== undefined
      ? mergeRobotMeta(state.robotMeta, info.robotMeta)
      : info.robotMeta !== undefined
        ? normalizeRobotMeta(info.robotMeta)
        : state.robotMeta;
  return {
    ...state,
    tableId: info.tableId ? info.tableId : state.tableId,
    isOpen: typeof info.isOpen === "boolean" ? info.isOpen : state.isOpen ?? null,
    managedByTournament:
      typeof info.managedByTournament === "boolean"
        ? info.managedByTournament
        : state.managedByTournament ?? false,
    boardNo:
      !hasWsSync && info.boardNo !== undefined
        ? info.boardNo
        : state.boardNo ?? info.boardNo ?? null,
    phase:
      !hasWsSync && info.phase !== undefined
        ? info.phase
        : state.phase ?? info.phase ?? null,
    seats: !hasWsSync && Array.isArray(info.seats) ? ensureAllSeats(info.seats) : state.seats,
    robotMeta: nextRobotMeta,
  };
}

/**
 * Past de 200 OK-response van PATCH /tables/:tableId/visibility direct toe op de tafelstate.
 */
export function applyTableVisibilityUpdate(
  state: LiveTableState,
  update: {
    isOpen: boolean;
    managedByTournament?: boolean;
    seats?: SeatInfo[];
  }
): LiveTableState {
  const hasWsSync = state.currentSeq !== null;
  return {
    ...state,
    isOpen: update.isOpen,
    managedByTournament:
      typeof update.managedByTournament === "boolean"
        ? update.managedByTournament
        : state.managedByTournament ?? false,
    seats: !hasWsSync && Array.isArray(update.seats) ? ensureAllSeats(update.seats) : state.seats,
  };
}

/**
 * Past het antwoord van POST/DELETE /tables/:tableId/seats/:seat/robot toe op de tafelstate.
 */
export function applyRobotSeatUpdate(
  state: LiveTableState,
  update: {
    seat: Seat;
    isRobot: boolean;
    name?: string;
    boardNo?: number;
    robotMeta?: SnapshotRobotMeta | null;
  }
): LiveTableState {
  const cleanName = typeof update.name === "string" && update.name.trim() ? update.name.trim() : undefined;
  const nextSeats = state.seats.map((s) => {
    if (s.seat !== update.seat) return s;
    if (!update.isRobot && !cleanName) {
      return { seat: s.seat, connected: false, isRobot: false };
    }
    return {
      seat: s.seat,
      connected: update.isRobot ? false : s.connected,
      isRobot: update.isRobot,
      ...(cleanName ? { name: cleanName } : {}),
    };
  });
  return {
    ...state,
    boardNo: update.boardNo !== undefined ? update.boardNo : state.boardNo,
    seats: nextSeats,
    robotMeta: mergeRobotMeta(state.robotMeta, update.robotMeta),
  };
}

/**
 * Geeft de stoel terug namens welke de ingelogde speler NU mag handelen (eigen stoel of robot-executor),
 * of null wanneer de speler niet aan zet is.
 */
export function getActingSeatForTurn(state: LiveTableState): Seat | null {
  if (!state.role || state.role === "spec" || !state.turn) return null;
  if (state.turn === state.role) return state.role;
  const executor = state.robotMeta?.executors?.[state.turn];
  if (executor === state.role) return state.turn;
  return null;
}

/**
 * Geeft true terug wanneer de huidige beurt een robotstoel is die door de eigen speler wordt bediend.
 */
export function isActingAsRobotExecutor(state: LiveTableState): boolean {
  const actingSeat = getActingSeatForTurn(state);
  return actingSeat !== null && actingSeat !== state.role;
}

/**
 * Geeft de actieve robothand terug wanneer phase !== WAITING_FOR_PLAYERS, de beurt een
 * robotstoel is (isRobot === true), robotMeta.executors[turn] === eigenStoel en
 * snapshot.executorHands[turn] aanwezig is.
 */
export function getActiveExecutorHand(state: LiveTableState): { seat: Seat; cards: string[] } | null {
  if (!state.phase || state.phase === "WAITING_FOR_PLAYERS") return null;
  if (!isActingAsRobotExecutor(state)) return null;
  const turnSeat = getActingSeatForTurn(state);
  if (!turnSeat) return null;
  const seatInfo = state.seats.find((s) => s.seat === turnSeat);
  if (!seatInfo?.isRobot) return null;
  const cards = state.executorHands?.[turnSeat];
  if (!Array.isArray(cards)) return null;
  return { seat: turnSeat, cards: [...cards] };
}

function isSeat(val: unknown): val is Seat {
  return val === "N" || val === "O" || val === "Z" || val === "W";
}

function isRole(val: unknown): val is Role {
  return isSeat(val) || val === "spec";
}

function isVulnerability(val: unknown): val is Vulnerability {
  return val === "none" || val === "NS" || val === "EW" || val === "both";
}

function normalizeRoleParam(raw: string): Role | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.toLowerCase() === "spec") return "spec";
  const upper = trimmed.toUpperCase();
  if (isSeat(upper)) return upper;
  return null;
}

function isSeatInfoArray(val: unknown): val is SeatInfo[] {
  return Array.isArray(val) && val.every((item) => item && typeof item === "object" && isSeat((item as SeatInfo).seat));
}

function isStringArray(val: unknown): val is string[] {
  return Array.isArray(val) && val.every((item) => typeof item === "string");
}

function isTricksWon(val: unknown): val is { NS: number; EW: number } {
  if (!val || typeof val !== "object") return false;
  const candidate = val as { NS?: unknown; EW?: unknown };
  return typeof candidate.NS === "number" && typeof candidate.EW === "number";
}

function ensureAllSeats(seats: SeatInfo[]): SeatInfo[] {
  const map = new Map<Seat, SeatInfo>();
  for (const seat of SEAT_ORDER) {
    map.set(seat, { seat, connected: false, isRobot: false });
  }
  for (const s of seats) {
    map.set(s.seat, { ...s });
  }
  return SEAT_ORDER.map((seat) => map.get(seat)!);
}

function resolveNextTurn(payload: Record<string, unknown>, fallback: Seat | null): Seat | null {
  if (isSeat(payload.nextTurn) || payload.nextTurn === null) {
    return payload.nextTurn as Seat | null;
  }
  if (isSeat(payload.turn) || payload.turn === null) {
    return payload.turn as Seat | null;
  }
  return fallback;
}

const PARTNER_SEAT: Record<Seat, Seat> = {
  N: "Z",
  Z: "N",
  O: "W",
  W: "O",
};

/**
 * Geeft de visuele partnerstoel terug (N <-> Z, O <-> W).
 */
export function getPartnerSeat(seat: Seat): Seat {
  return PARTNER_SEAT[seat];
}

/**
 * Geeft aan of de blinde (dummy) al open op tafel ligt.
 */
export function isDummyRevealed(state: LiveTableState): boolean {
  return Array.isArray(state.dummy) && state.dummy.length > 0;
}

/**
 * Geeft aan of een stoel een tegenstander is van `role`.
 */
export function isOpponentSeat(role: Role | null, seat: Seat): boolean {
  if (!role || role === "spec") return false;
  const roleIsNs = role === "N" || role === "Z";
  const seatIsNs = seat === "N" || seat === "Z";
  return roleIsNs !== seatIsNs;
}

/**
 * Geeft de twee tegenstanders van een claimende stoel terug.
 */
export function getClaimOpponents(seat: Seat): [Seat, Seat] {
  return seat === "N" || seat === "Z" ? ["O", "W"] : ["N", "Z"];
}

/**
 * Geeft aan of de opengeklapte dummyhand als apart paneel getoond moet worden.
 * De dummy zelf ziet uitsluitend de eigen hand (nooit een dubbele kopie).
 */
export function shouldShowDummyPanel(state: LiveTableState): boolean {
  return (
    isDummyRevealed(state) &&
    !(state.role !== null && state.role !== "spec" && state.role === state.dummySeat)
  );
}

/**
 * Alleen de dummy mag de hand van de leider zien (tegenstanders nooit).
 */
export function shouldShowDeclarerHandToDummy(state: LiveTableState): boolean {
  return (
    isDummyRevealed(state) &&
    state.role !== null &&
    state.role !== "spec" &&
    state.role === state.dummySeat &&
    Array.isArray(state.declarerHand) &&
    state.declarerHand.length > 0
  );
}

/**
 * Geeft aan of `role` de alert-uitleg van `bidderSeat` mag zien (uitsluitend bieder en tegenstanders; nooit partner of spec).
 */
export function canViewAlertText(role: Role | null, bidderSeat: Seat): boolean {
  if (!role || role === "spec") return false;
  return role === bidderSeat || isOpponentSeat(role, bidderSeat);
}

/**
 * Geeft aan of de speler uitleg mag vragen bij een bod (tegenstander, tijdens bieden of vóór de uitkomst, nooit spec).
 */
export function canRequestBidExplanation(state: LiveTableState, bidIndex: number): boolean {
  if (!state.role || state.role === "spec") return false;
  if (state.phase !== "BIDDING" && state.phase !== "OPENING_LEAD") return false;
  const entry = state.auction[bidIndex];
  if (!entry) return false;
  return isOpponentSeat(state.role, entry.seat);
}

/**
 * Geeft aan of de speler uitleg mag geven bij een bod (bieder of partner, nooit spec).
 */
export function canExplainBid(state: LiveTableState, bidIndex: number): boolean {
  if (!state.role || state.role === "spec") return false;
  const entry = state.auction[bidIndex];
  if (!entry) return false;
  return state.role === entry.seat || state.role === getPartnerSeat(entry.seat);
}

/**
 * Aantal resterende slagen op basis van de huidige stand (0..13).
 */
export function getRemainingTricks(state: LiveTableState): number {
  const played = state.tricksWon.NS + state.tricksWon.EW;
  return Math.max(0, Math.min(13, 13 - played));
}

/**
 * Formatteert een numerieke of tekstuele server-score (bijv. 400 -> "+400", -100 -> "-100", 0 -> "0").
 */
export function formatLiveScoreValue(value: unknown): string | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value > 0 ? `+${value}` : String(value);
  }
  if (typeof value === "string" && value.trim()) {
    return value.trim();
  }
  return null;
}

/**
 * Haalt uitsluitend de door de server meegeleverde bordscore op uit `lastBoardResult`.
 * Geen eigen scoreberekening aan clientzijde.
 */
export function getLiveBoardScore(
  state: LiveTableState
): { value: string; side?: "NS" | "EW" } | null {
  const result = state.lastBoardResult;
  if (!result) return null;
  const direct = formatLiveScoreValue(result.score);
  if (direct !== null) return { value: direct };
  const nsVal = formatLiveScoreValue(result.scoreNS ?? result.scoreNs ?? result.nsScore);
  if (nsVal !== null) return { value: nsVal, side: "NS" };
  const ewVal = formatLiveScoreValue(result.scoreEW ?? result.scoreEw ?? result.ewScore);
  if (ewVal !== null) return { value: ewVal, side: "EW" };
  return null;
}

/**
 * Valideert en extraheert bekende velden uit een server `BoardResultPayload`.
 */
export function parseLiveBoardResult(
  raw: Record<string, unknown> | null | undefined
): Partial<BoardResultPayload> | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const parsed: Partial<BoardResultPayload> = {};
  let hasAnyField = false;

  if (typeof raw.boardNo === "number" && Number.isFinite(raw.boardNo)) {
    parsed.boardNo = Math.floor(raw.boardNo);
    hasAnyField = true;
  }
  if (raw.contract === null) {
    parsed.contract = null;
    hasAnyField = true;
  } else if (typeof raw.contract === "string" && raw.contract.trim()) {
    parsed.contract = raw.contract.trim();
    hasAnyField = true;
  }
  if (raw.declarer === null) {
    parsed.declarer = null;
    hasAnyField = true;
  } else if (isSeat(raw.declarer)) {
    parsed.declarer = raw.declarer;
    hasAnyField = true;
  }
  if (raw.doubled === "X" || raw.doubled === "XX") {
    parsed.doubled = raw.doubled;
    hasAnyField = true;
  }
  if (isTricksWon(raw.tricksWon)) {
    parsed.tricksWon = { NS: raw.tricksWon.NS, EW: raw.tricksWon.EW };
    hasAnyField = true;
  }
  if (isVulnerability(raw.vulnerable)) {
    parsed.vulnerable = raw.vulnerable;
    hasAnyField = true;
  }
  if (typeof raw.scoreNS === "number" && Number.isFinite(raw.scoreNS)) {
    parsed.scoreNS = raw.scoreNS;
    hasAnyField = true;
  }
  if (raw.source === "tricks" || raw.source === "claim") {
    parsed.source = raw.source;
    hasAnyField = true;
  }

  return hasAnyField ? parsed : null;
}

/**
 * Geeft aan of de huidige speler een claim mag indienen.
 */
export function canSubmitClaim(state: LiveTableState): boolean {
  const isPlayPhase = state.phase === "PLAYING" || state.phase === "OPENING_LEAD";
  const isPlayer = state.role !== null && state.role !== "spec";
  return (
    isPlayPhase &&
    isPlayer &&
    state.role !== state.dummySeat &&
    !state.pendingClaim &&
    getRemainingTricks(state) > 0
  );
}

/**
 * Geeft aan of de huidige speler nog mag reageren (accepteren/weigeren) op een openstaande claim.
 */
export function canRespondToClaim(state: LiveTableState): boolean {
  const claim = state.pendingClaim;
  if (!claim || !state.role || state.role === "spec") return false;
  if (!isOpponentSeat(state.role, claim.by)) return false;
  return claim.responses[state.role] === undefined;
}

/**
 * Geeft true terug wanneer de leider een robot is en de ingelogde speler de menselijke dummy is.
 * In dat geval schakelt auto-play/bot-driver uit voor leider en dummy, zodat de mens beide handen speelt.
 */
export function isHumanDummyForRobotDeclarer(state: LiveTableState): boolean {
  if (!state.role || state.role === "spec" || !state.declarer) return false;
  const effectiveDummySeat = state.dummySeat ?? getPartnerSeat(state.declarer);
  if (state.role !== effectiveDummySeat) return false;
  const declarerSeat = state.seats.find((s) => s.seat === state.declarer);
  return declarerSeat?.isRobot === true;
}

/**
 * Visuele knopstatus: eigen handkaarten zijn alleen speelbaar in OPENING_LEAD/PLAYING (niet PAUSED)
 * wanneer de speler zelf aan de beurt is en niet als blinde speelt — behalve wanneer een robot
 * leider is en de menselijke dummy beide handen handmatig speelt.
 */
export function canPlayOwnHandCards(state: LiveTableState): boolean {
  const isPlayPhase = state.phase === "PLAYING" || state.phase === "OPENING_LEAD";
  const isPlayer = state.role !== null && state.role !== "spec";
  return (
    isPlayPhase &&
    isPlayer &&
    !state.pendingClaim &&
    state.turn === state.role &&
    (state.role !== state.dummySeat ||
      (isDummyRevealed(state) && isHumanDummyForRobotDeclarer(state)))
  );
}

/**
 * Visuele knopstatus: kaarten van een robot-leider zijn handmatig klikbaar voor de menselijke dummy
 * zodra de dummy open ligt en de robot-leider aan de beurt is.
 */
export function canPlayDeclarerHandCards(state: LiveTableState): boolean {
  const isPlayPhase = state.phase === "PLAYING" || state.phase === "OPENING_LEAD";
  return (
    isPlayPhase &&
    !state.pendingClaim &&
    isDummyRevealed(state) &&
    isHumanDummyForRobotDeclarer(state) &&
    state.declarer !== null &&
    state.turn === state.declarer
  );
}

/**
 * Visuele knopstatus: kaarten van een toegewezen robotstoel zijn alleen speelbaar in
 * OPENING_LEAD/PLAYING wanneer de eigen speler als executor voor die robot aan zet is.
 */
export function canPlayExecutorHandCards(state: LiveTableState): boolean {
  const isPlayPhase = state.phase === "PLAYING" || state.phase === "OPENING_LEAD";
  const isPlayer = state.role !== null && state.role !== "spec";
  return (
    isPlayPhase &&
    isPlayer &&
    !state.pendingClaim &&
    getActiveExecutorHand(state) !== null
  );
}

/**
 * Visuele knopstatus: dummy-kaarten zijn alleen klikbaar voor de leider wanneer de dummy open ligt,
 * de leider aan zet is via de dummy, en de tafel niet gepauzeerd is.
 */
export function canPlayDummyCards(state: LiveTableState): boolean {
  const isPlayPhase = state.phase === "PLAYING" || state.phase === "OPENING_LEAD";
  const isPlayer = state.role !== null && state.role !== "spec";
  const effectiveDummySeat =
    state.dummySeat ?? (state.declarer ? getPartnerSeat(state.declarer) : null);
  return (
    isPlayPhase &&
    isPlayer &&
    !state.pendingClaim &&
    isDummyRevealed(state) &&
    state.role === state.declarer &&
    effectiveDummySeat !== null &&
    state.turn === effectiveDummySeat
  );
}

/**
 * Geeft de actingSeat terug voor een handmatige kaartkeuze via WS `play`.
 * Wanneer de leider een kaart uit de open dummy speelt, moet `actingSeat` op de dummy-stoel
 * staan zodat de server de beurtcheck (`turn === dummySeat`) niet met NOT_YOUR_TURN afwijst.
 */
export function getPlayActingSeat(
  state: LiveTableState,
  source: "own" | "dummy" | "declarer"
): Seat | undefined {
  if (source === "declarer") {
    return state.declarer ?? undefined;
  }
  if (source !== "dummy") return undefined;
  const effectiveDummySeat =
    state.dummySeat ?? (state.declarer ? getPartnerSeat(state.declarer) : null);
  return effectiveDummySeat ?? undefined;
}

/**
 * Bepaalt of een gedwongen singleton in de gevraagde kleur automatisch bijgespeeld mag worden (Law 44C).
 * Nooit bij het uitkomen, nooit bij renonce, nooit bij 2+ kaarten en nooit wanneer een menselijke dummy
 * voor een robot-leider handmatig beide handen speelt.
 */
export function findLiveAutoSingletonCard(
  state: LiveTableState,
  autoSingletonEnabled: boolean
): { card: string; source: "own" | "dummy" } | null {
  if (!autoSingletonEnabled) return null;
  if (isHumanDummyForRobotDeclarer(state)) return null;
  if (state.trick.length < 1 || state.trick.length >= 4) return null;
  if (!state.turn || state.trick.some((t) => t.seat === state.turn)) return null;

  const canOwn = canPlayOwnHandCards(state);
  const canDummy = !canOwn && canPlayDummyCards(state);
  if (!canOwn && !canDummy) return null;

  const leadSuit = parseCardCode(state.trick[0].card).suit;
  if (!leadSuit) return null;

  const activeCards = canOwn ? state.hand : (state.dummy ?? []);
  const matching = activeCards.filter((card) => parseCardCode(card).suit === leadSuit);
  if (matching.length === 1) {
    return { card: matching[0], source: canOwn ? "own" : "dummy" };
  }
  return null;
}

function normalizePendingClaim(val: unknown): PendingClaim | null {
  if (!val || typeof val !== "object" || Array.isArray(val)) return null;
  const obj = val as Record<string, unknown>;
  if (!isSeat(obj.by)) return null;
  const tricks =
    typeof obj.tricks === "number" && Number.isFinite(obj.tricks)
      ? Math.max(0, Math.min(13, Math.floor(obj.tricks)))
      : 0;
  const reason = typeof obj.reason === "string" ? obj.reason : "";
  const claimId = typeof obj.claimId === "string" && obj.claimId.trim() ? obj.claimId.trim() : undefined;
  const responses: Partial<Record<Seat, "accept" | "reject">> = {};
  if (obj.responses && typeof obj.responses === "object" && !Array.isArray(obj.responses)) {
    for (const [seatKey, respVal] of Object.entries(obj.responses as Record<string, unknown>)) {
      if (isSeat(seatKey) && (respVal === "accept" || respVal === "reject")) {
        responses[seatKey] = respVal;
      }
    }
  }
  return {
    ...(claimId ? { claimId } : {}),
    by: obj.by,
    tricks,
    reason,
    responses,
  };
}

/**
 * Strikt dunne client-reducer: past uitsluitend server-payloads toe zonder enige bridge-spelregel.
 */
export function applyLiveServerMessage(state: LiveTableState, msg: ServerMessage): LiveTableState {
  const incomingSeq = typeof msg.seq === "number" && Number.isFinite(msg.seq) ? msg.seq : null;

  const withSeq = (next: LiveTableState): LiveTableState => ({
    ...next,
    currentSeq: incomingSeq ?? next.currentSeq,
    lastSeq: incomingSeq !== null && incomingSeq > next.lastSeq ? incomingSeq : next.lastSeq,
  });

  if (msg.type === "welcome") {
    const rawWelcome = msg as typeof msg & { mySeat?: unknown };
    const resolvedRole: Role | null = isRole(rawWelcome.role)
      ? rawWelcome.role
      : isRole(rawWelcome.mySeat)
        ? rawWelcome.mySeat
        : null;
    const rawSeats = Array.isArray(msg.seats) ? msg.seats : [];
    const baseSeats = Array.isArray(msg.seats) ? ensureAllSeats(msg.seats) : state.seats;
    const nextSeats =
      isSeat(resolvedRole) && !rawSeats.some((s) => s.seat === resolvedRole)
        ? baseSeats.map((s) =>
            s.seat === resolvedRole ? { ...s, connected: true } : s
          )
        : baseSeats;
    return withSeq({
      ...state,
      tableId: typeof msg.tableId === "string" && msg.tableId ? msg.tableId : state.tableId,
      role: resolvedRole,
      phase: typeof msg.phase === "string" ? msg.phase : state.phase,
      seats: nextSeats,
    });
  }

  if (msg.type === "snapshot") {
    const rawSnapshot = msg as typeof msg & {
      pendingClaim?: unknown;
      seats?: unknown;
      robotMeta?: unknown;
      executorHands?: unknown;
    };
    const nextSeats = isSeatInfoArray(rawSnapshot.seats)
      ? ensureAllSeats(rawSnapshot.seats)
      : state.seats;
    const nextRobotMeta =
      rawSnapshot.robotMeta !== undefined
        ? normalizeRobotMeta(rawSnapshot.robotMeta)
        : state.robotMeta;
    const prevEpoch = state.robotMeta?.epoch ?? 0;
    const epochChanged = nextRobotMeta !== null && nextRobotMeta !== undefined && nextRobotMeta.epoch !== prevEpoch;
    const nextExecutorHands =
      msg.phase === "WAITING_FOR_PLAYERS"
        ? {}
        : rawSnapshot.executorHands !== undefined
          ? normalizeExecutorHands(rawSnapshot.executorHands)
          : !epochChanged && msg.boardNo === state.boardNo && state.executorHands
            ? { ...state.executorHands }
            : {};
    const nextDummy = Array.isArray(msg.dummy) ? [...msg.dummy] : null;
    const nextDummySeat = isSeat(msg.dummySeat)
      ? msg.dummySeat
      : isSeat(msg.declarer) &&
          (nextDummy && nextDummy.length > 0 ||
            msg.phase === "OPENING_LEAD" ||
            msg.phase === "PLAYING")
        ? getPartnerSeat(msg.declarer)
        : null;
    return {
      ...state,
      boardNo: msg.boardNo,
      phase: msg.phase,
      dealer: msg.dealer,
      declarer: msg.declarer,
      dummySeat: nextDummySeat,
      turn: msg.turn,
      auction: msg.auction.map((entry) => ({ ...entry })),
      trick: [...msg.trick],
      completedTrick: null,
      completedTrickWinner: null,
      tricksWon: { NS: msg.tricksWon.NS, EW: msg.tricksWon.EW },
      vulnerable: isVulnerability(msg.vulnerable) ? msg.vulnerable : null,
      hand: [...msg.hand],
      dummy: nextDummy,
      declarerHand: Array.isArray(msg.declarerHand) ? [...msg.declarerHand] : null,
      seats: nextSeats,
      robotMeta: nextRobotMeta,
      executorHands: nextExecutorHands,
      pendingClaim: normalizePendingClaim(rawSnapshot.pendingClaim),
      pendingExplanationRequests:
        msg.boardNo === state.boardNo &&
        (msg.phase === "BIDDING" || msg.phase === "OPENING_LEAD")
          ? (state.pendingExplanationRequests ?? []).filter(
              (req) => !msg.auction[req.bidIndex]?.explanation
            )
          : [],
      turnStartedAt:
        typeof msg.turnStartedAt === "number" || msg.turnStartedAt === null
          ? msg.turnStartedAt
          : state.turnStartedAt ?? null,
      turnTimeoutAt:
        typeof msg.turnTimeoutAt === "number" || msg.turnTimeoutAt === null
          ? msg.turnTimeoutAt
          : state.turnTimeoutAt ?? null,
      timeoutWarning:
        msg.turn !== state.turn ||
        (msg.phase !== "BIDDING" && msg.phase !== "OPENING_LEAD" && msg.phase !== "PLAYING")
          ? null
          : state.timeoutWarning ?? null,
      timeoutNotice:
        msg.boardNo !== state.boardNo || msg.phase === "BOARD_FINISHED"
          ? null
          : state.timeoutNotice ?? null,
      chat: Array.isArray(msg.chat)
        ? mergeChatMessages([], msg.chat)
        : state.chat ?? [],
      pbnMeta: msg.pbnMeta !== undefined ? normalizePbnMeta(msg.pbnMeta) : null,
      pbnBoardResult:
        msg.phase === "BOARD_FINISHED"
          ? msg.pbnBoardResult !== undefined
            ? normalizePbnBoardResult(msg.pbnBoardResult)
            : msg.boardNo === state.boardNo
              ? state.pbnBoardResult ?? null
              : null
          : null,
      tdCall:
        msg.tdCall && msg.tdCall.status === "ACTIVE"
          ? msg.tdCall
          : null,
      tdStatusMessage:
        msg.tdStatusMessage !== undefined
          ? msg.tdStatusMessage
          : state.tdStatusMessage ?? null,
      tdAnnouncement:
        msg.tdAnnouncement !== undefined
          ? msg.tdAnnouncement
          : state.tdAnnouncement ?? null,
      currentSeq: incomingSeq ?? state.currentSeq,
      lastSeq: incomingSeq !== null ? incomingSeq : state.lastSeq,
      lastBoardResult: msg.phase === "BOARD_FINISHED" ? state.lastBoardResult : null,
    };
  }

  if (msg.type === "event") {
    const p = msg.payload ?? {};
    const isNewBoardStarted =
      msg.eventType === "board_started" &&
      typeof p.boardNo === "number" &&
      p.boardNo !== state.boardNo;

    const isTargetedBidEnrichment =
      msg.eventType === "bid_made" &&
      typeof p.bidIndex === "number" &&
      Number.isInteger(p.bidIndex) &&
      p.bidIndex >= 0 &&
      p.bidIndex < state.auction.length &&
      (typeof p.alertText === "string" || typeof p.explanation === "string");

    // Idempotent: negeer events die al verwerkt zijn, behalve bij nieuw bord (server seq-reset)
    // of een gericht tweede bid_made-event dat alertText/explanation bijwerkt voor een bestaand bod.
    if (
      !isNewBoardStarted &&
      !isTargetedBidEnrichment &&
      incomingSeq !== null &&
      incomingSeq <= state.lastSeq
    ) {
      return state;
    }

    const base: LiveTableState = {
      ...state,
      lastEventType: msg.eventType,
    };

    switch (msg.eventType) {
      case "seat_changed": {
        const nextRobotMeta =
          p.robotMeta !== undefined ? normalizeRobotMeta(p.robotMeta) : state.robotMeta;
        const leftSeat = p.left === true && isSeat(p.seat) ? p.seat : null;
        const nextTimeoutNotice =
          leftSeat && p.reason === "timeout"
            ? { seat: leftSeat, action: "bot_takeover" }
            : isSeat(p.seat) && p.isRobot === false && state.timeoutNotice?.seat === p.seat
              ? null
              : state.timeoutNotice ?? null;
        if (isSeatInfoArray(p.seats)) {
          return withSeq({
            ...base,
            seats: ensureAllSeats(p.seats),
            robotMeta: nextRobotMeta,
            timeoutNotice: nextTimeoutNotice,
          });
        }
        if (isSeat(p.seat)) {
          const nextSeats = state.seats.map((s) => {
            if (s.seat !== p.seat) return s;
            const nextIsRobot = typeof p.isRobot === "boolean" ? p.isRobot : s.isRobot;
            const hasStringName = typeof p.name === "string" && p.name.trim().length > 0;
            const clearedByServer =
              nextIsRobot === false &&
              (p.left === true ||
                p.name === undefined ||
                p.name === null ||
                (typeof p.name === "string" && !p.name.trim()));
            const nextName = hasStringName
              ? (p.name as string).trim()
              : clearedByServer
                ? undefined
                : s.name;
            const nextConnected =
              typeof p.connected === "boolean"
                ? p.connected
                : clearedByServer
                  ? false
                  : s.connected;
            return {
              seat: s.seat,
              connected: nextConnected,
              isRobot: nextIsRobot,
              ...(nextName !== undefined ? { name: nextName } : {}),
            };
          });
          return withSeq({
            ...base,
            seats: nextSeats,
            robotMeta: nextRobotMeta,
            timeoutNotice: nextTimeoutNotice,
          });
        }
        return withSeq({ ...base, robotMeta: nextRobotMeta, timeoutNotice: nextTimeoutNotice });
      }

      case "board_started": {
        return {
          ...base,
          boardNo: typeof p.boardNo === "number" ? p.boardNo : base.boardNo,
          dealer: isSeat(p.dealer) ? p.dealer : base.dealer,
          turn: resolveNextTurn(p, base.turn),
          phase: typeof p.phase === "string" ? (p.phase as TablePhase) : "BIDDING",
          declarer: null,
          dummySeat: null,
          auction: [],
          trick: [],
          completedTrick: null,
          completedTrickWinner: null,
          tricksWon: { NS: 0, EW: 0 },
          vulnerable: isVulnerability(p.vulnerable) ? p.vulnerable : null,
          dummy: null,
          declarerHand: null,
          executorHands: {},
          pendingClaim: null,
          pendingExplanationRequests: [],
          timeoutWarning: null,
          timeoutNotice: null,
          lastBoardResult: null,
          pbnBoardResult: null,
          pbnMeta:
            p.pbnMeta !== undefined
              ? normalizePbnMeta(p.pbnMeta)
              : base.pbnMeta
                ? {
                    ...base.pbnMeta,
                    currentBoardIndex:
                      typeof p.boardIndex === "number" &&
                      Number.isInteger(p.boardIndex) &&
                      p.boardIndex >= 0 &&
                      p.boardIndex < base.pbnMeta.totalBoards
                        ? p.boardIndex
                        : typeof p.boardNo === "number" &&
                            base.pbnMeta.boardNumbers.includes(p.boardNo)
                          ? base.pbnMeta.boardNumbers.indexOf(p.boardNo)
                          : base.pbnMeta.currentBoardIndex,
                  }
                : null,
          currentSeq: incomingSeq ?? base.currentSeq,
          lastSeq:
            isNewBoardStarted && incomingSeq !== null
              ? incomingSeq
              : incomingSeq !== null && incomingSeq > base.lastSeq
                ? incomingSeq
                : base.lastSeq,
          ...(isStringArray(p.hand) ? { hand: [...p.hand] } : {}),
        };
      }

      case "bid_made": {
        const alertText =
          typeof p.alertText === "string" && p.alertText.trim()
            ? p.alertText.trim().slice(0, 140)
            : undefined;
        const explanation =
          typeof p.explanation === "string" && p.explanation.trim()
            ? p.explanation.trim().slice(0, 140)
            : undefined;
        const entry: AuctionEntry | null =
          isSeat(p.seat) && typeof p.call === "string"
            ? {
                seat: p.seat,
                call: p.call,
                ...(typeof p.alert === "boolean" ? { alert: p.alert } : {}),
                ...(alertText ? { alertText } : {}),
                ...(explanation ? { explanation } : {}),
              }
            : null;
        let nextAuction = base.auction;
        if (entry) {
          const explicitIdx =
            typeof p.bidIndex === "number" &&
            Number.isInteger(p.bidIndex) &&
            p.bidIndex >= 0
              ? p.bidIndex
              : null;
          if (explicitIdx !== null && explicitIdx < base.auction.length) {
            nextAuction = base.auction.map((item, idx) =>
              idx === explicitIdx ? { ...item, ...entry } : item
            );
          } else {
            nextAuction = [...base.auction, entry];
          }
        }
        const nextPhase = typeof p.phase === "string" ? (p.phase as TablePhase) : base.phase;
        const nextDeclarer =
          isSeat(p.declarer) || p.declarer === null ? (p.declarer as Seat | null) : base.declarer;
        const nextDummySeat =
          isSeat(p.dummySeat) || p.dummySeat === null
            ? (p.dummySeat as Seat | null)
            : base.dummySeat ??
              (nextDeclarer && (nextPhase === "OPENING_LEAD" || nextPhase === "PLAYING")
                ? getPartnerSeat(nextDeclarer)
                : null);
        return withSeq({
          ...base,
          auction: nextAuction,
          turn: resolveNextTurn(p, base.turn),
          phase: nextPhase,
          declarer: nextDeclarer,
          dummySeat: nextDummySeat,
          timeoutWarning: null,
          robotMeta: mergeRobotMeta(state.robotMeta, p.robotMeta),
        });
      }

      case "explanation_requested": {
        const bidIndex =
          typeof p.bidIndex === "number" && Number.isInteger(p.bidIndex) && p.bidIndex >= 0
            ? p.bidIndex
            : null;
        const by = isSeat(p.requestedBy)
          ? p.requestedBy
          : isSeat(p.by)
            ? p.by
            : isSeat(p.seat)
              ? p.seat
              : null;
        if (bidIndex === null || !by) {
          return withSeq(base);
        }
        const question =
          typeof p.question === "string" && p.question.trim()
            ? p.question.trim().slice(0, 140)
            : undefined;
        const nextReq: PendingExplanationRequest = {
          bidIndex,
          by,
          ...(question ? { question } : {}),
        };
        const currentReqs = base.pendingExplanationRequests ?? [];
        const nextReqs = [
          ...currentReqs.filter((item) => item.bidIndex !== bidIndex),
          nextReq,
        ];
        return withSeq({
          ...base,
          pendingExplanationRequests: nextReqs,
        });
      }

      case "bid_explanation": {
        const bidIndex =
          typeof p.bidIndex === "number" && Number.isInteger(p.bidIndex) && p.bidIndex >= 0
            ? p.bidIndex
            : null;
        const explanation =
          typeof p.explanation === "string" && p.explanation.trim()
            ? p.explanation.trim().slice(0, 140)
            : null;
        if (bidIndex === null || !explanation) {
          return withSeq(base);
        }
        const nextAuction =
          bidIndex < base.auction.length
            ? base.auction.map((item, idx) =>
                idx === bidIndex ? { ...item, explanation } : item
              )
            : base.auction;
        const nextReqs = (base.pendingExplanationRequests ?? []).filter(
          (item) => item.bidIndex !== bidIndex
        );
        return withSeq({
          ...base,
          auction: nextAuction,
          pendingExplanationRequests: nextReqs,
        });
      }

      case "dummy_shown": {
        const dummyCards = isStringArray(p.dummy)
          ? [...p.dummy]
          : isStringArray(p.cards)
            ? [...p.cards]
            : base.dummy;
        const nextDeclarerHand = isStringArray(p.declarerHand)
          ? [...p.declarerHand]
          : base.declarerHand ?? null;
        const nextDeclarer = isSeat(p.declarer) ? p.declarer : base.declarer;
        const nextDummySeat = isSeat(p.dummySeat)
          ? p.dummySeat
          : base.dummySeat ?? (nextDeclarer ? getPartnerSeat(nextDeclarer) : null);
        return withSeq({
          ...base,
          dummy: dummyCards,
          declarerHand: nextDeclarerHand,
          dummySeat: nextDummySeat,
          declarer: nextDeclarer,
          turn: resolveNextTurn(p, base.turn),
          phase: typeof p.phase === "string" ? (p.phase as TablePhase) : base.phase,
        });
      }

      case "card_played": {
        const seat = isSeat(p.seat) ? p.seat : null;
        const card = typeof p.card === "string" ? p.card : null;
        const nextTrick =
          seat && card ? [...base.trick, { seat, card }] : base.trick;
        const nextHand =
          seat && card && seat === base.role
            ? base.hand.filter((c) => c !== card)
            : base.hand;
        const effectiveDummySeat =
          base.dummySeat ?? (base.declarer ? getPartnerSeat(base.declarer) : null);
        const nextDummy =
          seat && card && base.dummy && seat === effectiveDummySeat
            ? base.dummy.filter((c) => c !== card)
            : base.dummy;
        const nextDeclarerHand =
          seat && card && base.declarerHand && seat === base.declarer
            ? base.declarerHand.filter((c) => c !== card)
            : base.declarerHand;
        const nextExecutorHands =
          seat && card && base.executorHands && Array.isArray(base.executorHands[seat])
            ? {
                ...base.executorHands,
                [seat]: base.executorHands[seat]!.filter((c) => c !== card),
              }
            : base.executorHands;
        return withSeq({
          ...base,
          trick: nextTrick,
          completedTrick: null,
          completedTrickWinner: null,
          hand: nextHand,
          dummy: nextDummy,
          declarerHand: nextDeclarerHand,
          executorHands: nextExecutorHands,
          timeoutWarning: null,
          turn: resolveNextTurn(p, base.turn),
          phase: typeof p.phase === "string" ? (p.phase as TablePhase) : base.phase,
        });
      }

      case "trick_won": {
        const nextTurn = resolveNextTurn(p, isSeat(p.winner) ? p.winner : base.turn);
        const winner = isSeat(p.winner) ? p.winner : null;
        return withSeq({
          ...base,
          trick: [],
          completedTrick: base.trick.length > 0 ? [...base.trick] : null,
          completedTrickWinner: winner,
          tricksWon: isTricksWon(p.tricksWon)
            ? { NS: p.tricksWon.NS, EW: p.tricksWon.EW }
            : base.tricksWon,
          turn: nextTurn,
        });
      }

      case "claim_proposed": {
        const normalized = normalizePendingClaim({
          claimId: p.claimId,
          by: p.by ?? p.seat ?? p.claimant,
          tricks: p.tricks,
          reason: typeof p.explanation === "string" ? p.explanation : p.reason,
          responses: p.responses,
        });
        return withSeq({
          ...base,
          pendingClaim: normalized ?? base.pendingClaim ?? null,
        });
      }

      case "claim_response": {
        if (!base.pendingClaim || !isSeat(p.seat) || typeof p.accept !== "boolean") {
          return withSeq(base);
        }
        return withSeq({
          ...base,
          pendingClaim: {
            ...base.pendingClaim,
            responses: {
              ...base.pendingClaim.responses,
              [p.seat]: p.accept ? "accept" : "reject",
            },
          },
        });
      }

      case "claim_resolved": {
        const accepted = p.accepted === true;
        return withSeq({
          ...base,
          pendingClaim: null,
          tricksWon: isTricksWon(p.tricksWon)
            ? { NS: p.tricksWon.NS, EW: p.tricksWon.EW }
            : base.tricksWon,
          phase: typeof p.phase === "string"
            ? (p.phase as TablePhase)
            : accepted
              ? "BOARD_FINISHED"
              : base.phase,
          ...(accepted
            ? {
                turn: null,
                ...(isVulnerability(p.vulnerable) ? { vulnerable: p.vulnerable } : {}),
                lastBoardResult: { ...p },
              }
            : {}),
        });
      }

      case "board_finished": {
        return withSeq({
          ...base,
          phase: "BOARD_FINISHED",
          turn: null,
          completedTrick: null,
          completedTrickWinner: null,
          pendingClaim: null,
          pendingExplanationRequests: [],
          timeoutWarning: null,
          timeoutNotice: null,
          tricksWon: isTricksWon(p.tricksWon)
            ? { NS: p.tricksWon.NS, EW: p.tricksWon.EW }
            : base.tricksWon,
          vulnerable: isVulnerability(p.vulnerable) ? p.vulnerable : base.vulnerable ?? null,
          lastBoardResult: { ...p },
          pbnBoardResult:
            p.pbnBoardResult !== undefined
              ? normalizePbnBoardResult(p.pbnBoardResult)
              : base.pbnBoardResult ?? null,
        });
      }

      case "turn_timeout_warning": {
        if (!isSeat(p.seat)) {
          return withSeq(base);
        }
        const deadlineAt =
          typeof p.deadlineAt === "number" && Number.isFinite(p.deadlineAt)
            ? p.deadlineAt
            : undefined;
        const remainingMs =
          typeof p.remainingMs === "number" && Number.isFinite(p.remainingMs)
            ? Math.max(0, p.remainingMs)
            : undefined;
        return withSeq({
          ...base,
          timeoutWarning: {
            seat: p.seat,
            ...(deadlineAt !== undefined ? { deadlineAt } : {}),
            ...(remainingMs !== undefined ? { remainingMs } : {}),
          },
        });
      }

      case "turn_timeout": {
        if (!isSeat(p.seat)) {
          return withSeq(base);
        }
        return withSeq({
          ...base,
          timeoutWarning: null,
          timeoutNotice: {
            seat: p.seat,
            ...(typeof p.action === "string" ? { action: p.action } : {}),
          },
        });
      }

      case "chat_message": {
        const nextChat = mergeChatMessages(base.chat ?? [], [p]);
        return withSeq({
          ...base,
          chat: nextChat,
        });
      }

      case "pbn_loaded": {
        const nextMeta = normalizePbnMeta(p.pbnMeta ?? p);
        return withSeq({
          ...base,
          pbnMeta: nextMeta,
        });
      }

      case "pbn_cleared": {
        return withSeq({
          ...base,
          pbnMeta: null,
          pbnBoardResult: null,
        });
      }

      case "td_call_created": {
        const id = typeof p.id === "string" && p.id.trim() ? p.id.trim() : null;
        const reason = typeof p.reason === "string" ? p.reason.trim() : "";
        const seat = isSeat(p.seat) ? p.seat : null;
        if (!id || !reason || !seat) {
          return withSeq(base);
        }
        const tdCall: TdCallState = {
          id,
          reason,
          ...(typeof p.note === "string" && p.note.trim() ? { note: p.note.trim() } : {}),
          seat,
          board: typeof p.board === "number" ? p.board : base.boardNo ?? 0,
          round: typeof p.round === "number" ? p.round : 1,
          createdAt: typeof p.createdAt === "number" ? p.createdAt : Date.now(),
          status: "ACTIVE",
        };
        const sysMsg =
          typeof p.systemMessage === "string" && p.systemMessage.trim()
            ? {
                text: p.systemMessage.trim(),
                ts: tdCall.createdAt,
                type: "td_call" as const,
              }
            : base.tdStatusMessage ?? null;
        return withSeq({
          ...base,
          tdCall,
          tdStatusMessage: sysMsg,
        });
      }

      case "td_call_resolved": {
        const ts = typeof p.resolvedAt === "number" ? p.resolvedAt : Date.now();
        const sysMsg =
          typeof p.systemMessage === "string" && p.systemMessage.trim()
            ? {
                text: p.systemMessage.trim(),
                ts,
                type: "td_resolve" as const,
              }
            : base.tdStatusMessage ?? null;
        return withSeq({
          ...base,
          tdCall: null,
          tdStatusMessage: sysMsg,
        });
      }

      case "td_undo_bid": {
        const sysMsg =
          typeof p.systemMessage === "string" && p.systemMessage.trim()
            ? {
                text: p.systemMessage.trim(),
                ts: Date.now(),
                type: "td_undo_bid" as const,
              }
            : base.tdStatusMessage ?? null;
        return withSeq({
          ...base,
          tdStatusMessage: sysMsg,
        });
      }

      case "td_undo_card": {
        const sysMsg =
          typeof p.systemMessage === "string" && p.systemMessage.trim()
            ? {
                text: p.systemMessage.trim(),
                ts: Date.now(),
                type: "td_undo_card" as const,
              }
            : base.tdStatusMessage ?? null;
        return withSeq({
          ...base,
          tdStatusMessage: sysMsg,
        });
      }

      case "td_announcement": {
        const id = typeof p.id === "string" && p.id.trim() ? p.id.trim() : null;
        const text = typeof p.text === "string" ? p.text.trim() : "";
        if (!id || !text) {
          return withSeq(base);
        }
        const ts = typeof p.ts === "number" && Number.isFinite(p.ts) ? p.ts : Date.now();
        const type: TdAnnouncement["type"] = p.type === "restart" ? "restart" : "broadcast";
        return withSeq({
          ...base,
          tdAnnouncement: { id, text, ts, type },
        });
      }

      case "td_announcement_cleared": {
        return withSeq({
          ...base,
          tdAnnouncement: null,
        });
      }

      default:
        return withSeq(base);
    }
  }

  return withSeq(state);
}

const SUIT_ALIASES: Record<string, string> = {
  "♠": "S",
  "♥": "H",
  "♦": "D",
  "♣": "C",
  S: "S",
  H: "H",
  D: "D",
  C: "C",
};

const RANK_ALIASES: Record<string, string> = {
  A: "A",
  K: "K",
  H: "K",
  Q: "Q",
  V: "Q",
  J: "J",
  B: "J",
  T: "10",
};

/**
 * Puur weergave-hulpmiddel: normaliseert kaartcode zoals "SA", "S10", "ST", "♠H", "♣V", "♥B"
 * naar interne sleutels (S/H/D/C en A/K/Q/J/10..2) zonder de originele serverstring te muteren.
 */
export function parseCardCode(card: string): { suit: string; rank: string } {
  const cleaned = card.trim().toUpperCase();
  const rawSuit = cleaned.slice(0, 1);
  const rawRank = cleaned.slice(1);
  return {
    suit: SUIT_ALIASES[rawSuit] ?? rawSuit,
    rank: RANK_ALIASES[rawRank] ?? rawRank,
  };
}

/**
 * Converteert een kaartcode (zoals "SJ", "HK", "DQ", "CT" of al "♠B")
 * naar het interne backend-formaat ("♠B", "♥H", "♦V", "♣10").
 */
export function formatCardCodeToBackend(card: string): string {
  const { suit, rank } = parseCardCode(card);
  const symbol = SUIT_SYMBOLS[suit] ?? suit;
  const nlRank = RANK_LABELS_BY_LANG.nl[rank] ?? rank;
  return `${symbol}${nlRank}`;
}

export interface TableSeatPositions {
  bottom: Seat;
  left: Seat;
  top: Seat;
  right: Seat;
}

export interface HandSortPreferences {
  sorteervolgorde?: 'standaard' | 'kleurlengte' | 'hcp';
  kleurVolgorde?: 'shrk' | 'shkr' | 'khsr';
  kaartRichting?: 'hoog_naar_laag' | 'laag_naar_hoog';
}

const SUIT_LIST_BY_PREFERENCE: Record<'shrk' | 'shkr' | 'khsr', readonly ('S' | 'H' | 'D' | 'C')[]> = {
  shrk: ['S', 'H', 'D', 'C'],
  shkr: ['S', 'H', 'C', 'D'],
  khsr: ['C', 'H', 'S', 'D'],
};

/**
 * Roteert de 4 stoelen met de klok mee (N -> O -> Z -> W) zodat de eigen stoel
 * altijd onderin staat en partner bovenin. Voor kijkers of onbekende rol is Z onderin.
 */
export function getRotatedSeatPositions(role: Role | null | undefined): TableSeatPositions {
  const bottom: Seat =
    role === 'N' || role === 'O' || role === 'Z' || role === 'W' ? role : 'Z';
  const bottomIdx = SEAT_ORDER.indexOf(bottom);
  return {
    bottom,
    left: SEAT_ORDER[(bottomIdx + 1) % 4],
    top: SEAT_ORDER[(bottomIdx + 2) % 4],
    right: SEAT_ORDER[(bottomIdx + 3) % 4],
  };
}

/**
 * Geeft de volledige gelokaliseerde windrichting voor headers en document.title.
 */
export function getFullSeatName(seat: Seat, lang: 'nl' | 'en' | 'fr' = 'nl'): string {
  if (lang === 'en') {
    if (seat === 'N') return 'North';
    if (seat === 'O') return 'East';
    if (seat === 'Z') return 'South';
    return 'West';
  }
  if (lang === 'fr') {
    if (seat === 'N') return 'Nord';
    if (seat === 'O') return 'Est';
    if (seat === 'Z') return 'Sud';
    return 'Ouest';
  }
  if (seat === 'N') return 'Noord';
  if (seat === 'O') return 'Oost';
  if (seat === 'Z') return 'Zuid';
  return 'West';
}

/**
 * Haalt het korte, leesbare tafellabel (bijv. `T1`) op uit een toernooi-gebonden
 * tafel-ID (bijv. `594a402a-9fde-458e-9be5-c8aa3a92395c-T1`).
 * Gewone tafel-ID's (zoals losse netwerktafels `tafel-42`) blijven ongewijzigd.
 */
export function formatDisplayTableId(
  rawTableId: string | null | undefined,
  tournamentId?: string | null
): string {
  const clean = (rawTableId ?? '').trim();
  if (!clean) return '';
  const cleanTid = (tournamentId ?? '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .replace(/^-+|-+$/g, '');
  if (cleanTid && clean.startsWith(`${cleanTid}-`)) {
    const rest = clean.slice(cleanTid.length + 1).trim();
    if (rest) return /^t\d+$/i.test(rest) ? rest.toUpperCase() : rest;
  }
  const trailingScopedMatch = clean.match(/[-_:](T\d+)$/i);
  if (trailingScopedMatch) {
    return trailingScopedMatch[1].toUpperCase();
  }
  const uuidPrefixedMatch = clean.match(
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[-_:](.+)$/i
  );
  if (uuidPrefixedMatch) {
    const rest = uuidPrefixedMatch[1].trim();
    return /^t\d+$/i.test(rest) ? rest.toUpperCase() : rest;
  }
  return clean;
}

/**
 * Bouwt een duidelijke venster-/tabtitel zoals "T1 - Noord (a)" voor multi-venstergebruik.
 */
export function formatLiveTableDocumentTitle(opts: {
  tableId?: string | null;
  role?: Role | null;
  playerName?: string | null;
  lang?: 'nl' | 'en' | 'fr';
  spectatorLabel?: string;
}): string {
  const lang = opts.lang ?? 'nl';
  const tableId = formatDisplayTableId(opts.tableId);
  const playerName = (opts.playerName ?? '').trim();
  const roleLabel =
    opts.role === 'spec'
      ? opts.spectatorLabel || (lang === 'en' ? 'Spectator' : lang === 'fr' ? 'Spectateur' : 'Kijker')
      : opts.role
        ? getFullSeatName(opts.role, lang)
        : '';

  const identity =
    roleLabel && playerName
      ? `${roleLabel} (${playerName})`
      : roleLabel || playerName || '';

  if (tableId && identity) return `${tableId} - ${identity}`;
  if (identity) return identity;
  if (tableId) return tableId;
  return 'MyBridge';
}

/**
 * Sorteert kaarten voor weergave; standaard ♠, ♥, ♦, ♣ en hoog naar laag (A, H, V, B, 10..2).
 * Respecteert optionele spelervoorkeuren (kleurvolgorde, richting, kleurlengte, hcp).
 */
export function sortHandCards(
  cards: readonly string[],
  preferences?: HandSortPreferences
): string[] {
  const suitOrderList = SUIT_LIST_BY_PREFERENCE[preferences?.kleurVolgorde ?? 'shrk'];
  const suitRankMap: Record<string, number> = {
    [suitOrderList[0]]: 0,
    [suitOrderList[1]]: 1,
    [suitOrderList[2]]: 2,
    [suitOrderList[3]]: 3,
  };
  const isAscending = preferences?.kaartRichting === 'laag_naar_hoog';
  const sortMode = preferences?.sorteervolgorde ?? 'standaard';

  const suitCounts: Record<string, number> = {};
  if (sortMode === 'kleurlengte') {
    for (const c of cards) {
      const s = parseCardCode(c).suit;
      suitCounts[s] = (suitCounts[s] ?? 0) + 1;
    }
  }

  return [...cards].sort((a, b) => {
    const pa = parseCardCode(a);
    const pb = parseCardCode(b);

    if (sortMode === 'hcp') {
      const rankDiff = (RANK_ORDER[pb.rank] ?? 0) - (RANK_ORDER[pa.rank] ?? 0);
      if (rankDiff !== 0) return isAscending ? -rankDiff : rankDiff;
      return (suitRankMap[pa.suit] ?? 9) - (suitRankMap[pb.suit] ?? 9);
    }

    if (sortMode === 'kleurlengte') {
      const lenDiff = (suitCounts[pb.suit] ?? 0) - (suitCounts[pa.suit] ?? 0);
      if (lenDiff !== 0) return lenDiff;
    }

    const suitDiff = (suitRankMap[pa.suit] ?? 9) - (suitRankMap[pb.suit] ?? 9);
    if (suitDiff !== 0) return suitDiff;
    const rankDiff = (RANK_ORDER[pb.rank] ?? 0) - (RANK_ORDER[pa.rank] ?? 0);
    return isAscending ? -rankDiff : rankDiff;
  });
}

/**
 * Formatteert een kaartcode naar symbool en gelokaliseerde rang (NL: A/H/V/B, EN: A/K/Q/J, FR: A/R/D/V).
 */
export function formatCardDisplay(
  card: string,
  lang: "nl" | "en" | "fr" = "nl"
): { suitSymbol: string; rankLabel: string; isRed: boolean } {
  const { suit, rank } = parseCardCode(card);
  const suitSymbol = SUIT_SYMBOLS[suit] ?? suit;
  const rankMap = RANK_LABELS_BY_LANG[lang] ?? RANK_LABELS_BY_LANG.nl;
  const rankLabel = rankMap[rank] ?? rank;
  return {
    suitSymbol,
    rankLabel,
    isRed: suit === "H" || suit === "D",
  };
}

/**
 * Groepeert een hand in kleurgroepen (standaard ♠, ♥, ♦, ♣, hoog naar laag).
 * Respecteert optionele spelervoorkeuren voor kleurvolgorde, richting en sorteermodus.
 */
export function groupHandBySuit(
  cards: readonly string[],
  preferences?: HandSortPreferences
): Array<{ suit: string; symbol: string; isRed: boolean; cards: string[] }> {
  const sorted = sortHandCards(cards, preferences);
  if (sorted.length === 0) return [];

  if (preferences?.sorteervolgorde === 'hcp') {
    return [{ suit: 'ALL', symbol: '', isRed: false, cards: sorted }];
  }

  const baseSuitList = SUIT_LIST_BY_PREFERENCE[preferences?.kleurVolgorde ?? 'shrk'];
  const suitCounts: Record<string, number> = {};
  for (const c of sorted) {
    const s = parseCardCode(c).suit;
    suitCounts[s] = (suitCounts[s] ?? 0) + 1;
  }

  const orderedSuits =
    preferences?.sorteervolgorde === 'kleurlengte'
      ? [...baseSuitList].sort((a, b) => (suitCounts[b] ?? 0) - (suitCounts[a] ?? 0))
      : baseSuitList;

  const groups: Array<{ suit: string; symbol: string; isRed: boolean; cards: string[] }> = [];
  for (const suit of orderedSuits) {
    const suitCards = sorted.filter((c) => parseCardCode(c).suit === suit);
    if (suitCards.length > 0) {
      groups.push({
        suit,
        symbol: SUIT_SYMBOLS[suit],
        isRed: suit === "H" || suit === "D",
        cards: suitCards,
      });
    }
  }
  return groups;
}

/**
 * Bouwt een 4-koloms biedverlooptabel (N | O | Z | W) gestart bij de gever (dealer).
 */
export function buildAuctionRows(
  auction: readonly AuctionEntry[],
  dealer: Seat | null
): Array<Array<AuctionEntry | null>> {
  if (auction.length === 0) return [];
  const startOffset = dealer ? Math.max(0, SEAT_ORDER.indexOf(dealer)) : 0;
  const cells: Array<AuctionEntry | null> = [
    ...Array.from({ length: startOffset }, () => null),
    ...auction,
  ];
  const rows: Array<Array<AuctionEntry | null>> = [];
  for (let i = 0; i < cells.length; i += 4) {
    const row = cells.slice(i, i + 4);
    while (row.length < 4) row.push(null);
    rows.push(row);
  }
  return rows;
}
