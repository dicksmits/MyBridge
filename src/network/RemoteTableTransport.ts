import type {
  ClientMessage,
  Role,
  Seat,
  ServerMessage,
  TablePhase,
} from "./protocol";
import type { ConnectionStatus, ProtocolLogEntry } from "./clientTypes";
import type {
  RoundChangedMessage,
  TableConnectOptions,
  TableTransport,
  TableTransportEvents,
} from "./TableTransport";
import { redactProtocolPayload } from "./liveTableState";

type HelloJoinPayload = Extract<ClientMessage, { type: "hello" }> & {
  table?: string;
  tournament?: string;
  role?: Role;
};

const AUTH_REJECT_ERROR_CODES = new Set([
  "INVALID_TOKEN",
  "UNAUTHORIZED",
  "AUTH_FAILED",
  "TOKEN_EXPIRED",
  "SEAT_TAKEN",
]);

export const CLOSE_CODE_REPLACED = 4001;
export const CLOSE_CODE_LEFT = 4002;
export const CLOSE_CODE_TABLE_EXPIRED = 4004;
export const CLOSE_CODE_AUTH_FAILED = 4008;
const RECONNECT_DELAY_MS = 1000;

export function buildLastSeqStorageKey(tableId: string, tournamentId?: string): string {
  const cleanTableId = tableId.trim();
  const cleanTournamentId = tournamentId?.trim() ?? '';
  return cleanTournamentId
    ? `mybridge:lastSeq:${cleanTournamentId}:${cleanTableId}`
    : `mybridge:lastSeq:${cleanTableId}`;
}

function readStoredLastSeq(tableId: string, tournamentId?: string): number {
  try {
    if (typeof sessionStorage === "undefined") return 0;
    const raw = Number(sessionStorage.getItem(buildLastSeqStorageKey(tableId, tournamentId)) ?? "0");
    return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 0;
  } catch {
    return 0;
  }
}

function writeStoredLastSeq(tableId: string, seq: number, tournamentId?: string): void {
  try {
    if (typeof sessionStorage === "undefined") return;
    sessionStorage.setItem(buildLastSeqStorageKey(tableId, tournamentId), String(seq));
  } catch {
    // negeer opslagfouten in private browsing of non-browser omgeving
  }
}

function formatLogTime(): string {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  const ss = String(now.getSeconds()).padStart(2, "0");
  return `${hh}:${mm}:${ss}`;
}

/**
 * Bouwt de WebSocket-URL op als `{serverUrl}/tables/{tableId}/ws` (http -> ws, https -> wss).
 */
export function bouwWebSocketUrl(
  baseUrl: string,
  tableId: string,
  tournamentId?: string
): string {
  const trimmedUrl = baseUrl.trim().replace(/\/+$/, "");
  const trimmedTableId = tableId.trim();
  if (!trimmedUrl || !trimmedTableId) return trimmedUrl;
  const trimmedTournamentId = tournamentId?.trim() ?? "";

  const normalizedScheme = trimmedUrl
    .replace(/^http:\/\//i, "ws://")
    .replace(/^https:\/\//i, "wss://");

  const encodedId = encodeURIComponent(trimmedTableId);
  try {
    const parsed = new URL(normalizedScheme);
    if (parsed.protocol === "http:") parsed.protocol = "ws:";
    if (parsed.protocol === "https:") parsed.protocol = "wss:";

    if (parsed.pathname.endsWith("/ws")) {
      parsed.pathname = parsed.pathname.replace(/\/ws$/, `/tables/${encodedId}/ws`);
    } else if (!parsed.pathname.includes("/tables/")) {
      parsed.pathname = `${parsed.pathname}/tables/${encodedId}/ws`.replace(/\/{2,}/g, "/");
    }
    if (trimmedTournamentId) {
      parsed.searchParams.set("tournament", trimmedTournamentId);
    }
    return parsed.toString();
  } catch {
    const base = normalizedScheme.endsWith("/ws")
      ? `${normalizedScheme.slice(0, -3)}/tables/${encodedId}/ws`
      : `${normalizedScheme}/tables/${encodedId}/ws`;
    return trimmedTournamentId
      ? `${base}?tournament=${encodeURIComponent(trimmedTournamentId)}`
      : base;
  }
}

/**
 * Geeft de doel-WebSocket-URL voor UI-weergave zonder gevoelige query-parameters zoals token of adminKey.
 * Geeft een lege string terug als er geen server-URL geconfigureerd is (valt nooit terug op Vite origin).
 */
export function formatWsTargetHost(
  serverUrl: string,
  tableId: string,
  tournamentId?: string
): string {
  const trimmedServer = serverUrl.trim();
  if (!trimmedServer) return "";
  const rawWs = tableId.trim()
    ? bouwWebSocketUrl(trimmedServer, tableId, tournamentId)
    : trimmedServer.replace(/^http:\/\//i, "ws://").replace(/^https:\/\//i, "wss://");
  try {
    const parsed = new URL(rawWs);
    for (const key of Array.from(parsed.searchParams.keys())) {
      const lower = key.toLowerCase();
      if (lower === "token" || lower === "adminkey" || lower === "x-admin-key") {
        parsed.searchParams.delete(key);
      }
    }
    return parsed.toString();
  } catch {
    return rawWs.replace(/([?&](?:token|adminkey|x-admin-key)=)[^&#]*/gi, "$1[redacted]");
  }
}

export class RemoteTableTransport implements TableTransport {
  private ws: WebSocket | null = null;
  private events: TableTransportEvents;
  private phase: TablePhase | null = null;
  private boardNo: number | null = null;
  private lastSeq = 0;
  private manualClose = false;
  private stopReason: "none" | "replaced" | "auth_failed" | "expired" | "left" = "none";
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private currentOpts: TableConnectOptions | null = null;
  private logCounter = 0;

  constructor(events: TableTransportEvents) {
    this.events = events;
  }

  private emitStatus(status: ConnectionStatus): void {
    this.events.onConnectionChange(status);
  }

  private emitLog(direction: "in" | "out", type: string, payload: unknown, seq?: number): void {
    if (!this.events.onMessageLog) return;
    this.logCounter += 1;
    const entry: ProtocolLogEntry = {
      id: this.logCounter,
      timestamp: formatLogTime(),
      direction,
      type,
      ...(typeof seq === "number" ? { seq } : {}),
      payload: redactProtocolPayload(payload),
    };
    this.events.onMessageLog(entry);
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private detachSocket(): void {
    if (!this.ws) return;
    const oldWs = this.ws;
    this.ws = null;
    oldWs.onopen = null;
    oldWs.onmessage = null;
    oldWs.onclose = null;
    oldWs.onerror = null;
    try {
      oldWs.close();
    } catch {
      // negeer sluitfouten
    }
  }

  connect(opts: TableConnectOptions): void {
    this.clearReconnectTimer();
    this.detachSocket();

    const trimmedTournamentId = opts.tournamentId?.trim();
    const role = opts.role;
    this.currentOpts = {
      url: opts.url.trim(),
      token: opts.token.trim(),
      clientName: opts.clientName.trim() || "Speler",
      tableId: opts.tableId.trim(),
      ...(trimmedTournamentId ? { tournamentId: trimmedTournamentId } : {}),
      ...(role ? { role } : {}),
    };
    this.manualClose = false;
    this.stopReason = "none";
    this.lastSeq = readStoredLastSeq(this.currentOpts.tableId, this.currentOpts.tournamentId);
    this.openSocket();
  }

  reconnect(): void {
    if (!this.currentOpts) return;
    this.clearReconnectTimer();
    this.detachSocket();
    this.manualClose = false;
    this.stopReason = "none";
    this.openSocket();
  }

  private openSocket(): void {
    if (!this.currentOpts) return;
    this.emitStatus("connecting");
    const targetUrl = bouwWebSocketUrl(
      this.currentOpts.url,
      this.currentOpts.tableId,
      this.currentOpts.tournamentId
    );
    const ws = new WebSocket(targetUrl);
    this.ws = ws;
    this.events.onReadyStateChange?.(ws.readyState);

    ws.onopen = () => {
      if (this.ws !== ws || !this.currentOpts) return;
      this.events.onReadyStateChange?.(ws.readyState);
      this.emitStatus("open");
      const hasJoinContext = Boolean(this.currentOpts.tournamentId || this.currentOpts.role);
      const hello: HelloJoinPayload = {
        v: 1,
        type: "hello",
        token: this.currentOpts.token,
        clientName: this.currentOpts.clientName || "Speler",
        lastSeq: this.lastSeq,
        ...(hasJoinContext
          ? {
              table: this.currentOpts.tableId,
              ...(this.currentOpts.tournamentId
                ? { tournament: this.currentOpts.tournamentId }
                : {}),
              ...(this.currentOpts.role ? { role: this.currentOpts.role } : {}),
            }
          : {}),
      };
      this.emitLog("out", hello.type, hello);
      ws.send(JSON.stringify(hello));
    };

    ws.onmessage = (ev) => {
      if (this.ws !== ws) return;
      let raw: unknown;
      try {
        raw = JSON.parse(String(ev.data));
      } catch {
        return;
      }

      if (raw && typeof raw === "object" && (raw as { type?: unknown }).type === "round_changed") {
        const obj = raw as { tournamentId?: unknown; round?: unknown; ts?: unknown };
        const roundChangedMsg: RoundChangedMessage = {
          type: "round_changed",
          ...(typeof obj.tournamentId === "string" && obj.tournamentId.trim()
            ? { tournamentId: obj.tournamentId.trim() }
            : {}),
          ...(typeof obj.round === "number" && Number.isFinite(obj.round)
            ? { round: Math.floor(obj.round) }
            : {}),
          ...(typeof obj.ts === "number" && Number.isFinite(obj.ts) ? { ts: obj.ts } : {}),
        };
        this.emitLog("in", "round_changed", roundChangedMsg);
        this.events.onRoundChanged?.(roundChangedMsg);
        return;
      }

      const msg = raw as ServerMessage;
      if (msg.v !== 1 || typeof msg.type !== "string") {
        return;
      }

      const isNewBoardEvent =
        msg.type === "event" &&
        msg.eventType === "board_started" &&
        typeof msg.payload?.boardNo === "number" &&
        msg.payload.boardNo !== this.boardNo;

      if (msg.type === "snapshot") {
        this.boardNo = msg.boardNo;
      } else if (isNewBoardEvent && msg.type === "event") {
        this.boardNo = msg.payload.boardNo as number;
      }

      if (typeof msg.seq === "number" && Number.isFinite(msg.seq)) {
        const shouldResetSeq = msg.type === "snapshot" || isNewBoardEvent;
        if (shouldResetSeq || msg.seq >= this.lastSeq) {
          this.lastSeq = msg.seq;
          if (this.currentOpts) {
            writeStoredLastSeq(
              this.currentOpts.tableId,
              this.lastSeq,
              this.currentOpts.tournamentId
            );
          }
        }
      }

      this.emitLog("in", msg.type, msg, typeof msg.seq === "number" ? msg.seq : undefined);

      if (msg.type === "welcome") {
        this.phase = msg.phase;
        this.events.onWelcome(msg);
      } else if (msg.type === "snapshot") {
        this.phase = msg.phase;
        this.events.onSnapshot(msg);
      } else if (msg.type === "event") {
        this.events.onEvent(msg);
      } else if (msg.type === "error") {
        if (AUTH_REJECT_ERROR_CODES.has(msg.code)) {
          this.stopReason = "auth_failed";
        }
        this.events.onError(msg);
      }
    };

    ws.onerror = () => {
      // Eventuele sluiting en reconnect worden in onclose afgehandeld.
    };

    ws.onclose = (ev) => {
      if (this.ws === ws) {
        this.ws = null;
      }
      const closeCode = typeof ev?.code === "number" ? ev.code : 1006;
      const closeReason = ev?.reason || "";
      if (closeCode === CLOSE_CODE_REPLACED) {
        this.stopReason = "replaced";
        this.events.onCloseNotice?.(CLOSE_CODE_REPLACED, closeReason || "REPLACED");
      } else if (closeCode === CLOSE_CODE_LEFT) {
        this.stopReason = "left";
        this.events.onCloseNotice?.(CLOSE_CODE_LEFT, closeReason || "LEFT");
      } else if (closeCode === CLOSE_CODE_TABLE_EXPIRED) {
        this.stopReason = "expired";
        this.events.onCloseNotice?.(CLOSE_CODE_TABLE_EXPIRED, closeReason || "TABLE_EXPIRED");
      } else if (closeCode === CLOSE_CODE_AUTH_FAILED) {
        this.stopReason = "auth_failed";
        this.events.onCloseNotice?.(CLOSE_CODE_AUTH_FAILED, closeReason || "AUTH_FAILED");
      } else if (!this.manualClose) {
        this.events.onCloseNotice?.(closeCode, closeReason);
      }

      const nextStatus: ConnectionStatus =
        this.stopReason === "replaced"
          ? "replaced"
          : this.stopReason === "auth_failed"
            ? "auth_failed"
            : "closed";

      this.emitStatus(nextStatus);
      this.events.onReadyStateChange?.(3);

      if (!this.manualClose && this.stopReason === "none" && this.currentOpts) {
        this.clearReconnectTimer();
        this.reconnectTimer = setTimeout(() => this.openSocket(), RECONNECT_DELAY_MS);
      }
    };
  }

  disconnect(): void {
    this.manualClose = true;
    this.clearReconnectTimer();
    const activeWs = this.ws;
    this.ws = null;
    if (activeWs) {
      activeWs.close();
    } else {
      this.emitStatus("closed");
      this.events.onReadyStateChange?.(3);
    }
  }

  private send(msg: ClientMessage): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.emitLog("out", msg.type, msg);
      this.ws.send(JSON.stringify(msg));
    }
  }

  startMockBoard(reqId?: string, opts?: { boardNo?: number; boardIndex?: number }): void {
    this.send({
      v: 1,
      type: "start_mock_board",
      ...(opts?.boardNo !== undefined ? { boardNo: opts.boardNo } : {}),
      ...(opts?.boardIndex !== undefined ? { boardIndex: opts.boardIndex } : {}),
      ...(reqId !== undefined ? { reqId } : {}),
    });
  }

  sendBid(
    call: string,
    alert?: boolean,
    reqId?: string,
    alertText?: string,
    actingSeat?: Seat
  ): void {
    const trimmedAlertText =
      alert && typeof alertText === "string" ? alertText.trim().slice(0, 140) : "";
    this.send({
      v: 1,
      type: "bid",
      call,
      ...(alert !== undefined ? { alert } : {}),
      ...(trimmedAlertText ? { alertText: trimmedAlertText } : {}),
      ...(actingSeat !== undefined ? { actingSeat } : {}),
      ...(reqId !== undefined ? { reqId } : {}),
    });
  }

  sendPlay(card: string, reqId?: string, actingSeat?: Seat): void {
    this.send({
      v: 1,
      type: "play",
      card,
      ...(actingSeat !== undefined ? { actingSeat } : {}),
      ...(reqId !== undefined ? { reqId } : {}),
    });
  }

  sendClaim(tricks: number, explanation: string, reqId?: string, actingSeat?: Seat): void {
    this.send({
      v: 1,
      type: "claim",
      tricks: Math.max(0, Math.min(13, Math.floor(tricks))),
      explanation: explanation.trim(),
      ...(actingSeat !== undefined ? { actingSeat } : {}),
      ...(reqId !== undefined ? { reqId } : {}),
    });
  }

  sendClaimResponse(accept: boolean, reqId?: string, actingSeat?: Seat): void {
    this.send({
      v: 1,
      type: "claim_response",
      accept,
      ...(actingSeat !== undefined ? { actingSeat } : {}),
      ...(reqId !== undefined ? { reqId } : {}),
    });
  }

  sendRequestExplanation(
    bidIndex: number,
    question?: string,
    reqId?: string,
    actingSeat?: Seat
  ): void {
    const trimmedQuestion =
      typeof question === "string" ? question.trim().slice(0, 140) : "";
    this.send({
      v: 1,
      type: "request_explanation",
      bidIndex: Math.max(0, Math.floor(bidIndex)),
      ...(trimmedQuestion ? { question: trimmedQuestion } : {}),
      ...(actingSeat !== undefined ? { actingSeat } : {}),
      ...(reqId !== undefined ? { reqId } : {}),
    });
  }

  sendExplainBid(
    bidIndex: number,
    explanation: string,
    reqId?: string,
    actingSeat?: Seat
  ): void {
    const trimmedExplanation = explanation.trim().slice(0, 140);
    if (!trimmedExplanation) return;
    this.send({
      v: 1,
      type: "explain_bid",
      bidIndex: Math.max(0, Math.floor(bidIndex)),
      explanation: trimmedExplanation,
      ...(actingSeat !== undefined ? { actingSeat } : {}),
      ...(reqId !== undefined ? { reqId } : {}),
    });
  }

  sendChatMessage(text: string, reqId?: string): void {
    const trimmedText = text.trim().slice(0, 240);
    if (!trimmedText) return;
    this.send({
      v: 1,
      type: "chat_message",
      text: trimmedText,
      ...(reqId !== undefined ? { reqId } : {}),
    });
  }

  getPhase(): TablePhase | null {
    return this.phase;
  }

  getLastSeq(): number {
    return this.lastSeq;
  }

  getReadyState(): number | null {
    return this.ws ? this.ws.readyState : null;
  }
}