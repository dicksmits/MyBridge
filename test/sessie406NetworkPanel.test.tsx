import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import App from '../src/App';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import { setDevBiddingTraceEnabled } from '../src/utils/devMode';
import {
  RemoteTableTransport,
  bouwWebSocketUrl,
} from '../src/network/RemoteTableTransport';
import {
  NetworkPanel,
  leesVerbindingsParamsUitUrl,
} from '../src/network/NetworkPanel';
import type { ServerMessage } from '../src/network/protocol';

const TEST_SERVER_URL = 'https://tables.example.com';

class FakeWebSocket {
  static OPEN = 1;
  static CLOSED = 3;
  readyState = FakeWebSocket.OPEN;
  url: string;
  sent: string[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((ev: { data: string }) => void) | null = null;
  onclose: ((ev?: { code: number }) => void) | null = null;
  onerror: (() => void) | null = null;
  closed = false;

  constructor(url: string) {
    this.url = url;
    FakeWebSocket.instances.push(this);
  }

  send(data: string) {
    this.sent.push(data);
  }

  close() {
    this.closed = true;
    this.readyState = FakeWebSocket.CLOSED;
    this.onclose?.({ code: 1000 });
  }

  static instances: FakeWebSocket[] = [];
}

describe('Sessie 406 (bijgewerkt Sessie 416) — Inklapbaar NetworkPanel & RemoteTableTransport (protocol v1)', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
    FakeWebSocket.instances = [];
  });

  it('1. bouwt correcte WebSocket-URL met tableId en leest server/table/token/name uit queryparameters', () => {
    expect(bouwWebSocketUrl('wss://tables.example.com/ws', 'demo-table')).toBe(
      'wss://tables.example.com/tables/demo-table/ws'
    );
    expect(bouwWebSocketUrl('https://tables.example.com', 'tafel 2')).toBe(
      'wss://tables.example.com/tables/tafel%202/ws'
    );
    expect(bouwWebSocketUrl('http://localhost:8787', 'demo-table')).toBe(
      'ws://localhost:8787/tables/demo-table/ws'
    );

    expect(leesVerbindingsParamsUitUrl('?table=demo-table&token=tok_demo')).toEqual({
      tableId: 'demo-table',
      token: 'tok_demo',
    });
  });

  it('2. RemoteTableTransport verzendt hello (v1 + lastSeq), commando’s en verwerkt welcome/snapshot/event/error en disconnect', () => {
    const originalWs = globalThis.WebSocket;
    (globalThis as unknown as { WebSocket: typeof FakeWebSocket }).WebSocket = FakeWebSocket;

    try {
      const statussen: string[] = [];
      const welcomes: Array<Extract<ServerMessage, { type: 'welcome' }>> = [];
      const snapshots: Array<Extract<ServerMessage, { type: 'snapshot' }>> = [];
      const events: Array<Extract<ServerMessage, { type: 'event' }>> = [];
      const errors: Array<Extract<ServerMessage, { type: 'error' }>> = [];

      const transport = new RemoteTableTransport({
        onConnectionChange: (s) => statussen.push(s),
        onWelcome: (m) => welcomes.push(m),
        onSnapshot: (m) => snapshots.push(m),
        onEvent: (m) => events.push(m),
        onError: (m) => errors.push(m),
      });

      transport.connect({
        url: TEST_SERVER_URL,
        token: 'tok_demo',
        clientName: 'Dick',
        tableId: 'demo-table',
      });

      expect(FakeWebSocket.instances).toHaveLength(1);
      const ws = FakeWebSocket.instances[0];
      expect(ws.url).toBe('wss://tables.example.com/tables/demo-table/ws');

      ws.onopen?.();
      expect(statussen).toEqual(['connecting', 'open']);
      expect(JSON.parse(ws.sent[0])).toEqual({
        v: 1,
        type: 'hello',
        token: 'tok_demo',
        clientName: 'Dick',
        lastSeq: 0,
      });

      // Simuleer server welcome, snapshot, event en error
      ws.onmessage?.({
        data: JSON.stringify({
          v: 1,
          seq: 1,
          type: 'welcome',
          tableId: 'demo-table',
          role: 'Z',
          phase: 'READY_FOR_BOARD',
          seats: [{ seat: 'Z', connected: true, name: 'Dick', isRobot: false }],
        }),
      });
      expect(welcomes).toHaveLength(1);
      expect(transport.getPhase()).toBe('READY_FOR_BOARD');

      ws.onmessage?.({
        data: JSON.stringify({
          v: 1,
          seq: 2,
          type: 'snapshot',
          boardNo: 1,
          phase: 'BIDDING',
          dealer: 'N',
          declarer: null,
          dummySeat: null,
          turn: 'Z',
          auction: [{ seat: 'N', call: 'Pas' }],
          trick: [],
          tricksWon: { NS: 0, EW: 0 },
          hand: ['SA', 'HK'],
        }),
      });
      expect(snapshots).toHaveLength(1);
      expect(transport.getPhase()).toBe('BIDDING');

      ws.onmessage?.({
        data: JSON.stringify({
          v: 1,
          seq: 3,
          type: 'event',
          eventType: 'bid_made',
          payload: { seat: 'Z', call: '1SA' },
        }),
      });
      expect(events).toHaveLength(1);

      ws.onmessage?.({
        data: JSON.stringify({
          v: 1,
          seq: 4,
          type: 'error',
          code: 'NOT_YOUR_TURN',
          message: 'Het is jouw beurt niet.',
        }),
      });
      expect(errors).toHaveLength(1);
      expect(errors[0].code).toBe('NOT_YOUR_TURN');
      expect(transport.getLastSeq()).toBe(4);

      transport.startMockBoard('req-1');
      transport.sendBid('1SA', false, 'req-2');
      transport.sendPlay('SA', 'req-3');

      expect(JSON.parse(ws.sent[1])).toEqual({ v: 1, type: 'start_mock_board', reqId: 'req-1' });
      expect(JSON.parse(ws.sent[2])).toEqual({
        v: 1,
        type: 'bid',
        call: '1SA',
        alert: false,
        reqId: 'req-2',
      });
      expect(JSON.parse(ws.sent[3])).toEqual({ v: 1, type: 'play', card: 'SA', reqId: 'req-3' });

      vi.useFakeTimers();
      transport.disconnect();
      vi.advanceTimersByTime(3000);
      vi.useRealTimers();
      expect(ws.closed).toBe(true);
      expect(FakeWebSocket.instances).toHaveLength(1);
    } finally {
      (globalThis as unknown as { WebSocket: typeof WebSocket }).WebSocket = originalWs;
    }
  });

  it('3. NetworkPanel is standaard ingeklapt en toont uitgeklapt alle v1 verbindingsvelden, log en géén ADMIN_KEY / /reset / oude testknoppen', () => {
    const collapsedHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <NetworkPanel initialTableId="demo-table" initialServerUrl={TEST_SERVER_URL} />
      </I18nProvider>
    );
    expect(collapsedHtml).toContain('data-testid="network-debug-toggle-btn"');
    expect(collapsedHtml).not.toContain('data-testid="network-message-log"');

    const openHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <NetworkPanel
          initialOpen={true}
          initialServerUrl={TEST_SERVER_URL}
          initialTableId="demo-table"
          initialStatus="open"
          initialRole="Z"
          initialSeq={5}
          initialLastSeq={5}
          initialMessageLog={[
            { id: 1, timestamp: '12:00:00', direction: 'in', type: 'snapshot', seq: 5, payload: { v: 1, seq: 5 } },
          ]}
        />
      </I18nProvider>
    );

    expect(openHtml).toContain('data-testid="network-panel"');
    expect(openHtml).toContain('data-testid="network-name-input"');
    expect(openHtml).toContain('data-testid="network-table-input"');
    expect(openHtml).toContain('value="demo-table"');
    expect(openHtml).toContain('data-testid="network-url-input"');
    expect(openHtml).toContain(`value="${TEST_SERVER_URL}"`);
    expect(openHtml).toContain('data-testid="network-connect-btn"');
    expect(openHtml).toContain('data-testid="network-reconnect-btn"');
    expect(openHtml).toContain('data-testid="network-disconnect-btn"');
    expect(openHtml).toContain('data-testid="network-status-badge"');
    expect(openHtml).toContain('data-testid="network-message-log"');

    // Geen ADMIN_KEY, geen /reset, geen verouderde handmatige testknoppen
    expect(openHtml).not.toContain('ADMIN_KEY');
    expect(openHtml).not.toContain('/reset');
    expect(openHtml).not.toContain('network-claim-seat-btn');
    expect(openHtml).not.toContain('network-bid-input');
  });

  it('4. hangt subtiele Netwerk-test toggle uitsluitend in developer-modus zonder de Header te verstoren en opent NetworkPanel', () => {
    setDevBiddingTraceEnabled(false);
    const zonderDevHtml = renderToStaticMarkup(<App initieleTab="spelen" />);
    expect(zonderDevHtml).not.toContain('data-testid="network-test-toggle-btn"');
    expect(zonderDevHtml).not.toContain('data-testid="network-panel"');

    setDevBiddingTraceEnabled(true);
    try {
      const geslotenHtml = renderToStaticMarkup(<App initieleTab="spelen" />);
      expect(geslotenHtml).toContain('data-testid="network-test-toggle-btn"');
      expect(geslotenHtml).toContain('Netwerk-test');
      expect(geslotenHtml).not.toContain('data-testid="network-panel"');

      const openHtml = renderToStaticMarkup(
        <App initieleTab="spelen" initieleNetworkPanelOpen={true} />
      );
      expect(openHtml).toContain('data-testid="network-panel"');
    } finally {
      setDevBiddingTraceEnabled(false);
    }
  });

  it('5. heeft 100% meertalige sleutelpariteit (NL / EN / FR) voor networkPanel', () => {
    const nlKeys = Object.keys(nlVertalingen.networkPanel).sort();
    const enKeys = Object.keys(enVertalingen.networkPanel ?? {}).sort();
    const frKeys = Object.keys(frVertalingen.networkPanel ?? {}).sort();
    expect(nlKeys.length).toBeGreaterThan(15);
    expect(enKeys).toEqual(nlKeys);
    expect(frKeys).toEqual(nlKeys);
  });
});
