export type Seat = "N" | "O" | "Z" | "W";
export type Role = Seat | "spec";
export type Vulnerability = "none" | "NS" | "EW" | "both";

// In snapshot / tafel-meta:
export type RobotExecutorMap = Partial<Record<Seat, Seat>>; // robotSeat -> menselijke executorSeat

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

export interface TrickCard {
  seat: Seat;
  card: string;
}

export interface ChatMessage {
  id: string;
  seat: Seat | "TD";
  name: string;
  text: string;
  ts: number;
}

export interface InactivityTimeoutConfig {
  enabled: boolean;
  timeoutSeconds: number;
  warnSeconds?: number;
  action?: "bot_takeover";
}

export interface PbnBoard {
  boardNo: number;
  dealer: Seat;
  vulnerable: Vulnerability;
  hands: Record<Seat, string[]>;
  originalOrientation?: "NS" | "EW";
  originalContract?: string;
  originalDeclarer?: Seat;
  originalResult?: string;
  originalScore?: number;
}

export interface PbnBoardResult {
  boardNo: number;
  originalOrientation?: "NS" | "EW";
  originalContract?: string;
  originalDeclarer?: Seat;
  originalResult?: string;
  originalScore?: number;
}

export interface PbnMeta {
  label?: string;
  totalBoards: number;
  currentBoardIndex: number; // 0-based
  boardNumbers: number[];
}

export interface CompletedBoardSummary {
  boardNo: number;
  dealer: "N" | "O" | "Z" | "W";
  vulnerable: "none" | "NS" | "EW" | "both";
  contract: string | null; // null bij rondpas
  declarer: "N" | "O" | "Z" | "W" | null;
  tricksWon: { NS: number; EW: number };
  result: string; // bijv. "=", "+1", "-2", of "Rondpas"
  nsScore: number; // vanuit NZ-perspectief
  finishedAt: number;
  pbnBoardResult?: PbnBoardResult;
}

export interface TdCallState {
  id: string;
  reason: string;
  note?: string;
  seat: Seat;
  board: number;
  round: number;
  createdAt: number;
  status: "ACTIVE" | "RESOLVED";
  resolvedAt?: number;
  resolution?: string;
}

export interface TdStatusMessage {
  text: string;
  ts: number;
  type: "td_call" | "td_resolve" | "td_undo_bid" | "td_undo_card";
}

export interface TdAnnouncement {
  id: string;
  text: string;
  ts: number;
  type: "broadcast" | "restart";
}

export interface StoredEvent {
  seq: number;
  eventType:
    | "seat_changed"
    | "board_started"
    | "bid_made"
    | "dummy_shown"
    | "card_played"
    | "trick_won"
    | "board_finished"
    | "claim_proposed"
    | "claim_response"
    | "claim_resolved"
    | "explanation_requested"
    | "bid_explanation"
    | "turn_timeout_warning"
    | "turn_timeout"
    | "chat_message"
    | "pbn_loaded"
    | "pbn_cleared"
    | "td_call_created"
    | "td_call_resolved"
    | "td_undo_bid"
    | "td_undo_card"
    | "td_announcement"
    | "td_announcement_cleared";
  payload: Record<string, unknown>;
}

export interface BoardResultPayload {
  boardNo: number;
  contract: string | null;       // bijv. "4♠", "3SA", of null (rondpas)
  declarer: Seat | null;
  doubled?: "X" | "XX";
  tricksWon: { NS: number; EW: number };
  vulnerable: Vulnerability;
  scoreNS: number;               // + voor NZ, - voor OW
  source: "tricks" | "claim";
}

export interface SnapshotRobotMeta {
  executors: RobotExecutorMap; // bijv. { O: "N", W: "Z" }
  epoch: number;                 // verhoogt bij elke herverdeling / failover
}

// --- Client -> Server (commando's) ---
export type ClientMessage =
  | { v: 1; type: "hello"; token: string; lastSeq?: number; clientName?: string; reqId?: string }
  | { v: 1; type: "seat_claim"; seat: Role; reqId?: string }
  | { v: 1; type: "start_mock_board"; boardNo?: number; boardIndex?: number; reqId?: string }
  | { v: 1; type: "start_board"; boardNo?: number; boardIndex?: number; reqId?: string }
  | { v: 1; type: "bid"; call: string; alert?: boolean; alertText?: string; actingSeat?: Seat; reqId?: string }
  | { v: 1; type: "play"; card: string; actingSeat?: Seat; reqId?: string }
  | { v: 1; type: "ping"; reqId?: string }
  | { v: 1; type: "claim"; tricks: number; explanation: string; actingSeat?: Seat; reqId?: string }
  | { v: 1; type: "claim_response"; accept: boolean; actingSeat?: Seat; reqId?: string }
  | { v: 1; type: "request_explanation"; bidIndex: number; question?: string; actingSeat?: Seat; reqId?: string }
  | { v: 1; type: "explain_bid"; bidIndex: number; explanation: string; actingSeat?: Seat; reqId?: string }
  | { v: 1; type: "chat_message"; text: string; reqId?: string };

export type ErrorCode =
  | "BAD_JSON"
  | "UNKNOWN_TYPE"
  | "WRONG_PHASE"
  | "NOT_YOUR_TURN"
  | "ILLEGAL_CARD"
  | "INVALID_TOKEN"
  | "FORBIDDEN"
  | "NOT_ROBOT_EXECUTOR"
  | "CHAT_DISABLED"
  | "SPECTATOR_CANNOT_CHAT"
  | "EMPTY_CHAT_MESSAGE"
  | "RATE_LIMITED"
  | "DUPLICATE_REQUEST"
  | "INTERNAL_ERROR";

// --- Server -> Client (events & sync) ---
export type ServerMessage =
  | {
      v: 1;
      seq: number;
      type: "welcome";
      tableId: string;
      role: Role | null;
      phase: TablePhase;
      seats: SeatInfo[];
    }
  | {
      v: 1;
      seq: number;
      type: "snapshot";
      boardNo: number;
      phase: TablePhase;
      dealer: Seat;
      declarer: Seat | null;
      dummySeat: Seat | null;
      turn: Seat | null;
      auction: Array<{ seat: Seat; call: string; alert?: boolean; alertText?: string; explanation?: string }>;
      trick: TrickCard[];
      tricksWon: { NS: number; EW: number };
      hand: string[]; // alleen eigen kaarten
      dummy?: string[];
      declarerHand?: string[]; // pas zichtbaar zodra dummy open ligt
      vulnerable?: Vulnerability;
      seats?: SeatInfo[];
      robotMeta?: SnapshotRobotMeta;
      executorHands?: Partial<Record<Seat, string[]>>; // handen van toegewezen robotstoel(en) bij phase !== WAITING_FOR_PLAYERS
      turnStartedAt?: number | null;
      turnTimeoutAt?: number | null;
      chat?: ChatMessage[];
      pbnMeta?: PbnMeta;
      pbnBoardResult?: PbnBoardResult;
      tdCall?: TdCallState;
      tdStatusMessage?: TdStatusMessage;
      tdAnnouncement?: TdAnnouncement;
    }
  | {
      v: 1;
      seq: number;
      type: "event";
      eventType: StoredEvent["eventType"];
      payload: Record<string, unknown>;
    }
  | {
      v: 1;
      seq: number;
      type: "error";
      code: ErrorCode;
      message: string;
      reqId?: string;
    }
  | { v: 1; seq: number; type: "pong"; reqId?: string };
