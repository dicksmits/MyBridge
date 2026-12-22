import type {
  AuctionEntry,
  Role,
  Seat,
  SeatInfo,
  ServerMessage,
  TablePhase,
  TrickCard,
} from "./protocol";

export const SEAT_ORDER: readonly Seat[] = ["N", "O", "Z", "W"] as const;

const SUIT_ORDER: Record<string, number> = {
  S: 0,
  H: 1,
  D: 2,
  C: 3,
};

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
  return Boolean(p.serverUrl || p.tableId || p.token || p.debug);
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
  return hash.replace(/([#&?]token=)[^&#]*/gi, "$1[redacted]");
}

/**
 * Redacteert gevoelige `token`-velden uit protocol-payloads voor debug-logs en overlays.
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
    if (key.toLowerCase() === "token" && typeof value === "string" && value.length > 0) {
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
  tricksWon: { NS: number; EW: number };
  hand: string[];
  dummy: string[] | null;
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
    tricksWon: { NS: 0, EW: 0 },
    hand: [],
    dummy: null,
    lastSeq: 0,
    currentSeq: null,
    lastEventType: null,
    lastBoardResult: null,
  };
}

function isSeat(val: unknown): val is Seat {
  return val === "N" || val === "O" || val === "Z" || val === "W";
}

function isRole(val: unknown): val is Role {
  return isSeat(val) || val === "spec";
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
 * Visuele knopstatus: eigen handkaarten zijn alleen speelbaar in OPENING_LEAD/PLAYING (niet PAUSED)
 * wanneer de speler zelf aan de beurt is en niet als blinde speelt.
 */
export function canPlayOwnHandCards(state: LiveTableState): boolean {
  const isPlayPhase = state.phase === "PLAYING" || state.phase === "OPENING_LEAD";
  const isPlayer = state.role !== null && state.role !== "spec";
  return (
    isPlayPhase &&
    isPlayer &&
    state.turn === state.role &&
    state.role !== state.dummySeat
  );
}

/**
 * Visuele knopstatus: dummy-kaarten zijn alleen klikbaar voor de leider wanneer de dummy open ligt,
 * de leider aan zet is via de dummy, en de tafel niet gepauzeerd is.
 */
export function canPlayDummyCards(state: LiveTableState): boolean {
  const isPlayPhase = state.phase === "PLAYING" || state.phase === "OPENING_LEAD";
  const isPlayer = state.role !== null && state.role !== "spec";
  return (
    isPlayPhase &&
    isPlayer &&
    isDummyRevealed(state) &&
    state.role === state.declarer &&
    state.dummySeat !== null &&
    state.turn === state.dummySeat
  );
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
    return {
      ...state,
      boardNo: msg.boardNo,
      phase: msg.phase,
      dealer: msg.dealer,
      declarer: msg.declarer,
      dummySeat: msg.dummySeat,
      turn: msg.turn,
      auction: [...msg.auction],
      trick: [...msg.trick],
      tricksWon: { NS: msg.tricksWon.NS, EW: msg.tricksWon.EW },
      hand: [...msg.hand],
      dummy: Array.isArray(msg.dummy) ? [...msg.dummy] : null,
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

    // Idempotent: negeer events die al verwerkt zijn, behalve bij nieuw bord (server seq-reset).
    if (!isNewBoardStarted && incomingSeq !== null && incomingSeq <= state.lastSeq) {
      return state;
    }

    const base: LiveTableState = {
      ...state,
      lastEventType: msg.eventType,
    };

    switch (msg.eventType) {
      case "seat_changed": {
        if (isSeatInfoArray(p.seats)) {
          return withSeq({ ...base, seats: ensureAllSeats(p.seats) });
        }
        if (isSeat(p.seat)) {
          const nextSeats = state.seats.map((s) =>
            s.seat === p.seat
              ? {
                  seat: s.seat,
                  connected: typeof p.connected === "boolean" ? p.connected : s.connected,
                  name: typeof p.name === "string" ? p.name : s.name,
                  isRobot: typeof p.isRobot === "boolean" ? p.isRobot : s.isRobot,
                }
              : s
          );
          return withSeq({ ...base, seats: nextSeats });
        }
        return withSeq(base);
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
          tricksWon: { NS: 0, EW: 0 },
          dummy: null,
          lastBoardResult: null,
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
        const entry: AuctionEntry | null =
          isSeat(p.seat) && typeof p.call === "string"
            ? {
                seat: p.seat,
                call: p.call,
                ...(typeof p.alert === "boolean" ? { alert: p.alert } : {}),
              }
            : null;
        return withSeq({
          ...base,
          auction: entry ? [...base.auction, entry] : base.auction,
          turn: resolveNextTurn(p, base.turn),
          phase: typeof p.phase === "string" ? (p.phase as TablePhase) : base.phase,
          declarer: isSeat(p.declarer) || p.declarer === null ? (p.declarer as Seat | null) : base.declarer,
          dummySeat: isSeat(p.dummySeat) || p.dummySeat === null ? (p.dummySeat as Seat | null) : base.dummySeat,
        });
      }

      case "dummy_shown": {
        const dummyCards = isStringArray(p.dummy)
          ? [...p.dummy]
          : isStringArray(p.cards)
            ? [...p.cards]
            : base.dummy;
        const nextDeclarer = isSeat(p.declarer) ? p.declarer : base.declarer;
        const nextDummySeat = isSeat(p.dummySeat)
          ? p.dummySeat
          : base.dummySeat ?? (nextDeclarer ? getPartnerSeat(nextDeclarer) : null);
        return withSeq({
          ...base,
          dummy: dummyCards,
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
        const nextDummy =
          seat && card && base.dummy && seat === base.dummySeat
            ? base.dummy.filter((c) => c !== card)
            : base.dummy;
        return withSeq({
          ...base,
          trick: nextTrick,
          hand: nextHand,
          dummy: nextDummy,
          turn: resolveNextTurn(p, base.turn),
          phase: typeof p.phase === "string" ? (p.phase as TablePhase) : base.phase,
        });
      }

      case "trick_won": {
        const nextTurn = resolveNextTurn(p, isSeat(p.winner) ? p.winner : base.turn);
        return withSeq({
          ...base,
          trick: [],
          tricksWon: isTricksWon(p.tricksWon)
            ? { NS: p.tricksWon.NS, EW: p.tricksWon.EW }
            : base.tricksWon,
          turn: nextTurn,
        });
      }

      case "board_finished": {
        return withSeq({
          ...base,
          phase: "BOARD_FINISHED",
          turn: null,
          tricksWon: isTricksWon(p.tricksWon)
            ? { NS: p.tricksWon.NS, EW: p.tricksWon.EW }
            : base.tricksWon,
          lastBoardResult: { ...p },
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
 * Sorteert kaarten voor weergave op ♠, ♥, ♦, ♣ en waarde A, H, V, B, 10..2.
 */
export function sortHandCards(cards: readonly string[]): string[] {
  return [...cards].sort((a, b) => {
    const pa = parseCardCode(a);
    const pb = parseCardCode(b);
    const suitDiff = (SUIT_ORDER[pa.suit] ?? 9) - (SUIT_ORDER[pb.suit] ?? 9);
    if (suitDiff !== 0) return suitDiff;
    return (RANK_ORDER[pb.rank] ?? 0) - (RANK_ORDER[pa.rank] ?? 0);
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
 * Groepeert een hand in 4 kleurgroepen (♠, ♥, ♦, ♣), elke groep gesorteerd van hoog naar laag.
 */
export function groupHandBySuit(cards: readonly string[]): Array<{ suit: string; symbol: string; isRed: boolean; cards: string[] }> {
  const sorted = sortHandCards(cards);
  const groups: Array<{ suit: string; symbol: string; isRed: boolean; cards: string[] }> = [];
  for (const suit of ["S", "H", "D", "C"] as const) {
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
