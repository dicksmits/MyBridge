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
  DEFAULT_TABLE_ID,
  DEFAULT_WS_URL,
  leesVerbindingsParamsUitUrl,
} from '../src/network/NetworkPanel';
import type { ServerMessage } from '../src/network/protocol';

class FakeWebSocket {
  static OPEN = 1;
  static CLOSED = 3;
  readyState = FakeWebSocket.OPEN;
  url: string;
  sent: string[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((ev: { data: string }) => void) | null = null;
  onclose: ((ev?: { code: number }) => void) | null = null;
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

describe('Sessie 406 — Minimaal NetworkPanel & RemoteTableTransport (Fase 2b)', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
    FakeWebSocket.instances = [];
  });

  it('1. bouwt correcte WebSocket-URL met tableId en leest table/token uit queryparameters', () => {
    expect(DEFAULT_WS_URL).toBe('wss://tables.my-bridge.workers.dev/ws');
    expect(DEFAULT_TABLE_ID).toBe('demo-table');

    expect(bouwWebSocketUrl('wss://tables.my-bridge.workers.dev/ws', 'demo-table')).toBe(
      'wss://tables.my-bridge.workers.dev/tables/demo-table/ws'
    );
    expect(bouwWebSocketUrl('wss://tables.my-bridge.workers.dev/ws', 'tafel 2')).toBe(
      'wss://tables.my-bridge.workers.dev/tables/tafel%202/ws'
    );
    expect(bouwWebSocketUrl('wss://tables.my-bridge.workers.dev', 'demo-table')).toBe(
      'wss://tables.my-bridge.workers.dev/tables/demo-table/ws'
    );

    expect(leesVerbindingsParamsUitUrl('?table=demo-table&token=tok_demo')).toEqual({
      tableId: 'demo-table',
      token: 'tok_demo',
    });
  });

  it('2. RemoteTableTransport verzendt hello, commando’s en verwerkt welcome/snapshot/event/error en disconnect', () => {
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
        url: DEFAULT_WS_URL,
        token: 'seat:Z',
        clientName: 'Dick',
        tableId: 'demo-table',
      });

      expect(FakeWebSocket.instances).toHaveLength(1);
      const ws = FakeWebSocket.instances[0];
      expect(ws.url).toBe('wss://tables.my-bridge.workers.dev/tables/demo-table/ws');

      ws.onopen?.();
      expect(statussen).toEqual(['connecting', 'connected']);
      expect(JSON.parse(ws.sent[0])).toEqual({
        v: 1,
        type: 'hello',
        token: 'seat:Z',
        clientName: 'Dick',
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

      transport.startMockBoard('req-1');
      transport.sendBid('1SA', false, 'req-2');
      transport.sendPlay('SA', 'req-3');
      transport.claimSeat('N', 'req-4');

      expect(JSON.parse(ws.sent[1])).toEqual({ v: 1, type: 'start_mock_board', reqId: 'req-1' });
      expect(JSON.parse(ws.sent[2])).toEqual({
        v: 1,
        type: 'bid',
        call: '1SA',
        alert: false,
        reqId: 'req-2',
      });
      expect(JSON.parse(ws.sent[3])).toEqual({ v: 1, type: 'play', card: 'SA', reqId: 'req-3' });
      expect(JSON.parse(ws.sent[4])).toEqual({
        v: 1,
        type: 'seat_claim',
        seat: 'N',
        reqId: 'req-4',
      });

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

  it('3. NetworkPanel rendert alle vereiste velden, knoppen, statussecties en géén /reset-knop', () => {
    const html = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <NetworkPanel
          initialWelcome={{
            v: 1,
            seq: 1,
            type: 'welcome',
            tableId: 'demo-table',
            role: 'Z',
            phase: 'PLAYING',
            seats: [
              { seat: 'N', connected: false, isRobot: true },
              { seat: 'Z', connected: true, name: 'Dick', isRobot: false },
            ],
          }}
          initialSnapshot={{
            v: 1,
            seq: 5,
            type: 'snapshot',
            boardNo: 3,
            phase: 'PLAYING',
            dealer: 'N',
            declarer: 'Z',
            dummySeat: 'N',
            turn: 'Z',
            auction: [
              { seat: 'N', call: 'Pas' },
              { seat: 'O', call: 'Pas' },
              { seat: 'Z', call: '1SA' },
            ],
            trick: [{ seat: 'W', card: 'H4' }],
            tricksWon: { NS: 2, EW: 1 },
            hand: ['SA', 'SK', 'DQ'],
            dummy: ['S2', 'HA', 'CK'],
          }}
          initialError={{
            v: 1,
            seq: 6,
            type: 'error',
            code: 'NOT_YOUR_TURN',
            message: 'Wacht op jouw beurt',
          }}
        />
      </I18nProvider>
    );

    expect(html).toContain('data-testid="network-panel"');
    expect(html).toContain('data-testid="network-name-input"');
    expect(html).toContain('data-testid="network-table-input"');
    expect(html).toContain('value="demo-table"');
    expect(html).toContain('data-testid="network-url-input"');
    expect(html).toContain('value="wss://tables.my-bridge.workers.dev/ws"');
    expect(html).toContain('data-testid="network-seat-select"');
    expect(html).toContain('data-testid="network-connect-btn"');
    expect(html).toContain('Verbinden');
    expect(html).toContain('data-testid="network-disconnect-btn"');
    expect(html).toContain('Verbreek');
    expect(html).toContain('data-testid="network-start-mock-btn"');
    expect(html).toContain('Start mock-bord');
    expect(html).toContain('data-testid="network-bid-input"');
    expect(html).toContain('data-testid="network-bid-btn"');
    expect(html).toContain('Bied');
    expect(html).toContain('data-testid="network-play-input"');
    expect(html).toContain('data-testid="network-play-btn"');
    expect(html).toContain('Speel');
    expect(html).toContain('data-testid="network-status-badge"');
    expect(html).toContain('data-testid="network-error-box"');
    expect(html).toContain('NOT_YOUR_TURN');
    expect(html).toContain('Wacht op jouw beurt');
    expect(html).toContain('data-testid="network-welcome-section"');
    expect(html).toContain('data-testid="network-snapshot-section"');
    expect(html).toContain('SA');
    expect(html).toContain('HA');

    // Strenge beperking: géén /reset-knop in de UI
    expect(html).not.toContain('/reset');
    expect(html.toLowerCase()).not.toContain('reset-table');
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
