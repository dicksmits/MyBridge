import type { Role, TablePhase } from "./protocol";
import type {
  ConnectionStatus,
  ErrorMessage,
  EventMessage,
  ProtocolLogEntry,
  SnapshotMessage,
  WelcomeMessage,
} from "./clientTypes";

export interface RoundChangedMessage {
  type: "round_changed";
  tournamentId?: string;
  round?: number;
  ts?: number;
}

export interface TableTransportEvents {
  onWelcome(msg: WelcomeMessage): void;
  onSnapshot(msg: SnapshotMessage): void;
  onEvent(msg: EventMessage): void;
  onError(msg: ErrorMessage): void;
  onConnectionChange(status: ConnectionStatus): void;
  onRoundChanged?(msg: RoundChangedMessage): void;
  onCloseNotice?(code: number, reason: string): void;
  onMessageLog?(entry: ProtocolLogEntry): void;
  onReadyStateChange?(readyState: number): void;
}

export interface TableConnectOptions {
  url: string;
  token: string;
  clientName: string;
  tableId: string;
  tournamentId?: string;
  role?: Role;
}

export interface TableTransport {
  connect(opts: TableConnectOptions): void;
  reconnect(): void;
  disconnect(): void;
  startMockBoard(reqId?: string, opts?: { boardNo?: number; boardIndex?: number }): void;
  sendBid(call: string, alert?: boolean, reqId?: string, alertText?: string): void;
  sendPlay(card: string, reqId?: string): void;
  sendClaim?(tricks: number, explanation: string, reqId?: string): void;
  sendClaimResponse?(accept: boolean, reqId?: string): void;
  sendRequestExplanation?(bidIndex: number, question?: string, reqId?: string): void;
  sendExplainBid?(bidIndex: number, explanation: string, reqId?: string): void;
  sendChatMessage?(text: string, reqId?: string): void;
  getPhase(): TablePhase | null;
  getLastSeq(): number;
  getReadyState?(): number | null;
}