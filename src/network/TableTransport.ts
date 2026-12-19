import type { Role, ServerMessage, TablePhase } from "./protocol";

export interface TableTransportEvents {
  onWelcome(msg: Extract<ServerMessage, { type: "welcome" }>): void;
  onSnapshot(msg: Extract<ServerMessage, { type: "snapshot" }>): void;
  onEvent(msg: Extract<ServerMessage, { type: "event" }>): void;
  onError(msg: Extract<ServerMessage, { type: "error" }>): void;
  onConnectionChange(status: "connecting" | "connected" | "disconnected" | "auth_failed"): void;
}

export interface TableTransport {
  connect(opts: {
    url: string;
    token: string;
    clientName: string;
    tableId: string;
  }): void;
  disconnect(): void;
  claimSeat(seat: Role, reqId?: string): void;
  startMockBoard(reqId?: string): void;
  sendBid(call: string, alert?: boolean, reqId?: string): void;
  sendPlay(card: string, reqId?: string): void;
  getPhase(): TablePhase | null;
}