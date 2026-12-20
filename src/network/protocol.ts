export type Seat = "N" | "O" | "Z" | "W";
export type Role = Seat | "spec";

export type ConnectionStatus = "connecting" | "open" | "closed" | "replaced" | "auth_failed";

export type ErrorCode =
  | "BAD_JSON"
  | "UNKNOWN_TYPE"
  | "WRONG_PHASE"
  | "NOT_YOUR_TURN"
  | "ILLEGAL_CARD"
  | "INVALID_TOKEN"
  | "FORBIDDEN"
  | (string & {});

export type TablePhase =
  | "WAITING_FOR_PLAYERS"
  | "READY_FOR_BOARD"
  | "BIDDING"
  | "OPENING_LEAD"
  | "PLAYING"
  | "BOARD_FINISHED"
  | "PAUSED";

export interface SeatInfo {
  seat: Seat;
  connected: boolean;
  name?: string;
  isRobot: boolean;
}

export interface AuctionEntry {
  seat: Seat;
  call: string;
  alert?: boolean;
}

export interface TrickCard {
  seat: Seat;
  card: string;
}

export type LiveEventType =
  | "seat_changed"
  | "board_started"
  | "bid_made"
  | "card_played"
  | "dummy_shown"
  | "trick_won"
  | "board_finished";

export interface ProtocolLogEntry {
  id: number;
  timestamp: string;
  direction: "in" | "out";
  type: string;
  seq?: number;
  payload: unknown;
}

// --- Client -> Server (protocol v1) ---
export type ClientMessage =
  | { v: 1; type: "hello"; token: string; clientName: string; lastSeq: number; reqId?: string }
  | { v: 1; type: "start_mock_board"; reqId?: string }
  | { v: 1; type: "bid"; call: string; alert?: boolean; reqId?: string }
  | { v: 1; type: "play"; card: string; reqId?: string }
  | { v: 1; type: "ping"; reqId?: string };

// --- Server -> Client (protocol v1) ---
export type WelcomeMessage = {
  v: 1;
  seq?: number;
  type: "welcome";
  tableId: string;
  role: Role | null;
  phase: TablePhase;
  seats: SeatInfo[];
};

export type SnapshotMessage = {
  v: 1;
  seq: number;
  type: "snapshot";
  boardNo: number;
  phase: TablePhase;
  dealer: Seat;
  declarer: Seat | null;
  dummySeat: Seat | null;
  turn: Seat | null;
  auction: AuctionEntry[];
  trick: TrickCard[];
  tricksWon: { NS: number; EW: number };
  hand: string[];
  dummy?: string[];
};

export type EventMessage = {
  v: 1;
  seq: number;
  type: "event";
  eventType: LiveEventType;
  payload: Record<string, unknown>;
};

export type ErrorMessage = {
  v: 1;
  seq?: number;
  type: "error";
  code: ErrorCode;
  message: string;
  reqId?: string;
};

export type PongMessage = {
  v: 1;
  seq?: number;
  type: "pong";
  reqId?: string;
};

export type ServerMessage =
  | WelcomeMessage
  | SnapshotMessage
  | EventMessage
  | ErrorMessage
  | PongMessage;
