import { describe, it, expect, vi, afterEach } from 'vitest';
import { RemoteTableTransport } from '../src/network/RemoteTableTransport';
import type { RoundChangedMessage } from '../src/network/TableTransport';
import { hasPlayerSeatChanged } from '../src/network/liveTableState';
import type { ConnectionStatus, ProtocolLogEntry } from '../src/network/clientTypes';

interface MockWsInstance {
  url: string;
  readyState: number;
  onopen: ((ev: Event) => void) | null;
  onmessage: ((ev: MessageEvent) => void) | null;
  onclose: ((ev: CloseEvent) => void) | null;
  onerror: ((ev: Event) => void) | null;
  sent: string[];
  send: (data: string) => void;
  close: () => void;
}

describe('Sessie 430 — Automatisch doorschuiven op WebSocket-event round_changed', () => {
  const originalWebSocket = globalThis.WebSocket;

  afterEach(() => {
    globalThis.WebSocket = originalWebSocket;
    vi.restoreAllMocks();
  });

  function installMockWebSocket(): MockWsInstance[] {
    const instances: MockWsInstance[] = [];
    class FakeWebSocket {
      static CONNECTING = 0;
      static OPEN = 1;
      static CLOSING = 2;
      static CLOSED = 3;
      url: string;
      readyState = 0;
      onopen: ((ev: Event) => void) | null = null;
      onmessage: ((ev: MessageEvent) => void) | null = null;
      onclose: ((ev: CloseEvent) => void) | null = null;
      onerror: ((ev: Event) => void) | null = null;
      sent: string[] = [];

      constructor(url: string) {
        this.url = url;
        instances.push(this);
      }

      send(data: string) {
        this.sent.push(data);
      }

      close() {
        this.readyState = 3;
      }
    }
    globalThis.WebSocket = FakeWebSocket as unknown as typeof WebSocket;
    return instances;
  }

  it('1. RemoteTableTransport levert top-level round_changed (ook zonder v: 1) af aan onRoundChanged en logt het bericht', () => {
    const sockets = installMockWebSocket();
    const received: RoundChangedMessage[] = [];
    const logs: ProtocolLogEntry[] = [];
    const statuses: ConnectionStatus[] = [];

    const transport = new RemoteTableTransport({
      onWelcome: vi.fn(),
      onSnapshot: vi.fn(),
      onEvent: vi.fn(),
      onError: vi.fn(),
      onRoundChanged: (msg) => received.push(msg),
      onConnectionChange: (s) => statuses.push(s),
      onMessageLog: (entry) => logs.push(entry),
    });

    transport.connect({
      url: 'https://worker.example.com',
      tableId: 'T1',
      token: 'tok_O_1',
      clientName: 'Alice',
      tournamentId: 'test-2312-1',
      role: 'O',
    });

    expect(sockets).toHaveLength(1);
    const ws = sockets[0];
    ws.readyState = 1;
    ws.onopen?.(new Event('open'));

    ws.onmessage?.(
      new MessageEvent('message', {
        data: JSON.stringify({
          type: 'round_changed',
          tournamentId: 'test-2312-1',
          round: 2,
          ts: 1734956520000,
        }),
      })
    );

    expect(received).toHaveLength(1);
    expect(received[0]).toEqual({
      type: 'round_changed',
      tournamentId: 'test-2312-1',
      round: 2,
      ts: 1734956520000,
    });
    expect(logs.some((l) => l.direction === 'in' && l.type === 'round_changed')).toBe(true);
    expect(statuses).toContain('open');
  });

  it('2. RemoteTableTransport negeert ongeldige berichten zonder v: 1 behalve round_changed', () => {
    const sockets = installMockWebSocket();
    const onRoundChanged = vi.fn();
    const onEvent = vi.fn();

    const transport = new RemoteTableTransport({
      onWelcome: vi.fn(),
      onSnapshot: vi.fn(),
      onEvent,
      onError: vi.fn(),
      onRoundChanged,
      onConnectionChange: vi.fn(),
    });

    transport.connect({
      url: 'https://worker.example.com',
      tableId: 'T1',
      token: 'tok_O_1',
      clientName: 'Alice',
      tournamentId: 'test-2312-1',
      role: 'O',
    });

    const ws = sockets[0];
    ws.readyState = 1;
    ws.onmessage?.(
      new MessageEvent('message', {
        data: JSON.stringify({ type: 'unknown_msg', round: 2 }),
      })
    );

    expect(onRoundChanged).not.toHaveBeenCalled();
    expect(onEvent).not.toHaveBeenCalled();
  });

  it('3. hasPlayerSeatChanged detecteert wijzigingen in round, tableId en status maar blijft false bij identieke indeling', () => {
    const current = {
      round: 1,
      tableId: 'T1',
      seat: 'O' as const,
      tableToken: 'tok_O_r1',
      status: 'assigned' as const,
    };

    expect(
      hasPlayerSeatChanged(current, {
        tournamentId: 'test-2312-1',
        round: 1,
        tableId: 'T1',
        seat: 'O',
        tableToken: 'tok_O_r1',
        status: 'assigned',
      })
    ).toBe(false);

    expect(
      hasPlayerSeatChanged(current, {
        tournamentId: 'test-2312-1',
        round: 2,
        tableId: 'T1',
        seat: 'O',
        tableToken: 'tok_O_r1',
        status: 'assigned',
      })
    ).toBe(true);

    expect(
      hasPlayerSeatChanged(current, {
        tournamentId: 'test-2312-1',
        round: 1,
        tableId: 'T2',
        seat: 'O',
        tableToken: 'tok_O_r1',
        status: 'assigned',
      })
    ).toBe(true);

    expect(
      hasPlayerSeatChanged(current, {
        tournamentId: 'test-2312-1',
        round: 2,
        tableId: null,
        seat: null,
        tableToken: null,
        status: 'waiting',
      })
    ).toBe(true);

    expect(
      hasPlayerSeatChanged(current, {
        tournamentId: 'test-2312-1',
        round: 4,
        tableId: null,
        seat: null,
        tableToken: null,
        status: 'completed',
      })
    ).toBe(true);
  });

  it('4. RemoteTableTransport accepteert round_changed ook zonder optionele tournamentId/round velden', () => {
    const sockets = installMockWebSocket();
    const received: RoundChangedMessage[] = [];

    const transport = new RemoteTableTransport({
      onWelcome: vi.fn(),
      onSnapshot: vi.fn(),
      onEvent: vi.fn(),
      onError: vi.fn(),
      onRoundChanged: (msg) => received.push(msg),
      onConnectionChange: vi.fn(),
    });

    transport.connect({
      url: 'https://worker.example.com',
      tableId: 'T1',
      token: 'tok_O_1',
      clientName: 'Alice',
    });

    const ws = sockets[0];
    ws.readyState = 1;
    ws.onmessage?.(
      new MessageEvent('message', {
        data: JSON.stringify({ type: 'round_changed', ts: 123 }),
      })
    );

    expect(received).toEqual([{ type: 'round_changed', ts: 123 }]);
  });
});
