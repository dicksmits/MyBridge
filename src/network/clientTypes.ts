import type { ErrorCode, Seat, ServerMessage } from "./protocol";

/**
 * Frontend-specifieke hulptypes die bewust buiten `protocol.ts` blijven,
 * zodat `src/network/protocol.ts` 1-op-1 gelijk blijft aan de backend-versie.
 */
export type ConnectionStatus = "connecting" | "open" | "closed" | "replaced" | "auth_failed";

export interface ProtocolLogEntry {
  id: number;
  timestamp: string;
  direction: "in" | "out";
  type: string;
  seq?: number;
  payload: unknown;
}

export interface AuctionEntry {
  seat: Seat;
  call: string;
  alert?: boolean;
  alertText?: string;
  explanation?: string;
}

export interface PendingExplanationRequest {
  bidIndex: number;
  by: Seat;
  question?: string;
}

export interface PendingClaim {
  claimId?: string;
  by: Seat;
  tricks: number;
  reason: string;
  responses: Partial<Record<Seat, "accept" | "reject">>;
}

export type ExtendedErrorCode = ErrorCode | (string & {});

export type WelcomeMessage = Extract<ServerMessage, { type: "welcome" }>;
export type SnapshotMessage = Extract<ServerMessage, { type: "snapshot" }>;
export type EventMessage = Extract<ServerMessage, { type: "event" }>;
export type ErrorMessage = Extract<ServerMessage, { type: "error" }>;
export type OptionalSeqErrorMessage = Omit<ErrorMessage, "seq" | "code"> & {
  seq?: number;
  code: ExtendedErrorCode;
};
