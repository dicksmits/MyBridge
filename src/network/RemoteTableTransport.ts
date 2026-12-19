import type { ClientMessage, Role, ServerMessage, TablePhase } from "./protocol";
import type { TableTransport, TableTransportEvents } from "./TableTransport";

function readStoredLastSeq(tableId: string): number {
  try {
    if (typeof sessionStorage === "undefined") return 0;
    return Number(sessionStorage.getItem(`mybridge:lastSeq:${tableId}`) ?? "0") || 0;
  } catch {
    return 0;
  }
}

function writeStoredLastSeq(tableId: string, seq: number): void {
  try {
    if (typeof sessionStorage === "undefined") return;
    sessionStorage.setItem(`mybridge:lastSeq:${tableId}`, String(seq));
  } catch {
    // negeer opslagfouten in private browsing of non-browser omgeving
  }
}

/**
 * Bouwt de WebSocket-URL op voor `/tables/<tableId>/ws`.
 */
export function bouwWebSocketUrl(baseUrl: string, tableId: string): string {
  const trimmedUrl = baseUrl.trim().replace(/\/+$/, "");
  const trimmedTableId = tableId.trim();
  if (!trimmedUrl || !trimmedTableId) return trimmedUrl;

  const encodedId = encodeURIComponent(trimmedTableId);
  try {
    const parsed = new URL(trimmedUrl);
    if (parsed.pathname.endsWith("/ws")) {
      parsed.pathname = parsed.pathname.replace(/\/ws$/, `/tables/${encodedId}/ws`);
    } else if (!parsed.pathname.includes("/tables/")) {
      parsed.pathname = `${parsed.pathname}/tables/${encodedId}/ws`.replace(/\/{2,}/g, "/");
    }
    return parsed.toString();
  } catch {
    if (trimmedUrl.endsWith("/ws")) {
      return `${trimmedUrl.slice(0, -3)}/tables/${encodedId}/ws`;
    }
    return `${trimmedUrl}/tables/${encodedId}/ws`;
  }
}

export class RemoteTableTransport implements TableTransport {
  private ws: WebSocket | null = null;
  private events: TableTransportEvents;
  private phase: TablePhase | null = null;
  private lastSeq = 0;
  private manualClose = false;
  private authBlocked = false;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private currentOpts: { url: string; token: string; clientName: string; tableId: string } | null =
    null;

  constructor(events: TableTransportEvents) {
    this.events = events;
  }

  connect(opts: { url: string; token: string; clientName: string; tableId: string }) {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.manualClose = true;
      this.ws.onclose = null;
      this.ws.onmessage = null;
      this.ws.onopen = null;
      this.ws.close();
      this.ws = null;
    }

    this.currentOpts = opts;
    this.manualClose = false;
    this.authBlocked = false;
    this.lastSeq = readStoredLastSeq(opts.tableId);
    this.openSocket();
  }

  private openSocket() {
    if (!this.currentOpts) return;
    this.events.onConnectionChange("connecting");
    const targetUrl = bouwWebSocketUrl(this.currentOpts.url, this.currentOpts.tableId);
    const ws = new WebSocket(targetUrl);
    this.ws = ws;

    ws.onopen = () => {
      if (this.ws !== ws || !this.currentOpts) return;
      this.events.onConnectionChange("connected");
      const hello: ClientMessage = {
        v: 1,
        type: "hello",
        token: this.currentOpts.token,
        clientName: this.currentOpts.clientName,
        ...(this.lastSeq > 0 ? { lastSeq: this.lastSeq } : {}),
      };
      ws.send(JSON.stringify(hello));
    };

    ws.onmessage = (ev) => {
      if (this.ws !== ws) return;
      let msg: ServerMessage;
      try {
        msg = JSON.parse(String(ev.data)) as ServerMessage;
      } catch {
        return;
      }

      if (typeof msg.seq === "number" && msg.seq > this.lastSeq) {
        this.lastSeq = msg.seq;
        if (this.currentOpts) {
          writeStoredLastSeq(this.currentOpts.tableId, this.lastSeq);
        }
      }

      if (msg.type === "welcome") {
        this.phase = msg.phase;
        this.events.onWelcome(msg);
      } else if (msg.type === "snapshot") {
        this.phase = msg.phase;
        this.events.onSnapshot(msg);
      } else if (msg.type === "event") {
        this.events.onEvent(msg);
      } else if (msg.type === "error") {
        if (msg.code === "INVALID_TOKEN") {
          this.authBlocked = true;
        }
        this.events.onError(msg);
      }
    };

    ws.onclose = (ev) => {
      if (this.ws === ws) {
        this.ws = null;
      }
      if (ev?.code === 4008) {
        this.authBlocked = true;
      }
      this.events.onConnectionChange(this.authBlocked ? "auth_failed" : "disconnected");
      if (!this.manualClose && !this.authBlocked && this.currentOpts) {
        this.reconnectTimer = setTimeout(() => this.openSocket(), 1000);
      }
    };
  }

  disconnect() {
    this.manualClose = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    const activeWs = this.ws;
    this.ws = null;
    if (activeWs) {
      activeWs.close();
    } else {
      this.events.onConnectionChange("disconnected");
    }
  }

  private send(msg: ClientMessage) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  claimSeat(seat: Role, reqId?: string) {
    this.send({ v: 1, type: "seat_claim", seat, ...(reqId !== undefined ? { reqId } : {}) });
  }

  startMockBoard(reqId?: string) {
    this.send({ v: 1, type: "start_mock_board", ...(reqId !== undefined ? { reqId } : {}) });
  }

  sendBid(call: string, alert?: boolean, reqId?: string) {
    this.send({
      v: 1,
      type: "bid",
      call,
      ...(alert !== undefined ? { alert } : {}),
      ...(reqId !== undefined ? { reqId } : {}),
    });
  }

  sendPlay(card: string, reqId?: string) {
    this.send({ v: 1, type: "play", card, ...(reqId !== undefined ? { reqId } : {}) });
  }

  getPhase() {
    return this.phase;
  }
}