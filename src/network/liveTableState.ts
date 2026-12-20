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
  debug?: boolean;
}

/**
 * Leest serverUrl, tableId, token, optioneel name en debug uit URL-queryparameters.
 */
export function leesVerbindingsParamsUitUrl(search: string): UrlConnectionParams {
  const raw = search.startsWith("?") ? search.slice(1) : search;
  if (!raw) return {};
  const params = new URLSearchParams(raw);
  const serverUrl = (params.get("server") ?? params.get("serverUrl") ?? params.get("wsUrl") ?? "").trim();
  const tableId = (params.get("tableId") ?? params.get("table") ?? "").trim();
  const token = (params.get("token") ?? "").trim();
  const name = (params.get("name") ?? params.get("clientName") ?? "").trim();
  const debugRaw = (params.get("debug") ?? "").trim().toLowerCase();
  const debug = debugRaw === "1" || debugRaw === "true";

  return {
    ...(serverUrl ? { serverUrl } : {}),
    ...(tableId ? { tableId } : {}),
    ...(token ? { token } : {}),
    ...(name ? { name } : {}),
    ...(debug ? { debug: true } : {}),
  };
}

/**
 * Bepaalt of de URL direct de live tafelsessie of debug-verbindingslaag vraagt.
 */
export function heeftLiveUrlParams(search: string): boolean {
  const p = leesVerbindingsParamsUitUrl(search);
  return Boolean(p.serverUrl || p.tableId || p.token || p.debug);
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
 * Visuele knopstatus: dummy-kaarten zijn alleen klikbaar voor de leider wanneer dummy aan de beurt is.
 */
export function canPlayDummyCards(state: LiveTableState): boolean {
  const isPlayPhase = state.phase === "PLAYING" || state.phase === "OPENING_LEAD";
  const isPlayer = state.role !== null && state.role !== "spec";
  return (
    isPlayPhase &&
    isPlayer &&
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
    return withSeq({
      ...state,
      tableId: msg.tableId,
      role: msg.role,
      phase: msg.phase,
      seats: ensureAllSeats(msg.seats),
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
