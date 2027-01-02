import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import {
  RemoteTableTransport,
  CLOSE_CODE_TABLE_EXPIRED,
} from '../src/network/RemoteTableTransport';
import {
  createInitialLiveTableState,
  canPlayDummyCards,
  canPlayOwnHandCards,
} from '../src/network/liveTableState';
import { LiveBridgeTable } from '../src/network/LiveBridgeTable';

class FakeWebSocket {
  static OPEN = 1;
  static CLOSED = 3;
  static instances: FakeWebSocket[] = [];
  readyState = FakeWebSocket.OPEN;
  url: string;
  sent: string[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((ev: { data: string }) => void) | null = null;
  onclose: ((ev: { code: number; reason?: string }) => void) | null = null;
  onerror: (() => void) | null = null;

  constructor(url: string) {
    this.url = url;
    FakeWebSocket.instances.push(this);
  }

  send(data: string) {
    this.sent.push(data);
  }

  close(code = 1000, reason = '') {
    this.readyState = FakeWebSocket.CLOSED;
    this.onclose?.({ code, reason });
  }
}

describe('Sessie 420 — UI-upgrade van LiveBridgeTable.tsx (PAUSED, 4001/4004, stoelbalk, alert *, NZ/OW)', () => {
  const originalWs = globalThis.WebSocket;

  beforeEach(() => {
    stelActieveTaalIn('nl');
    FakeWebSocket.instances = [];
    (globalThis as unknown as { WebSocket: typeof FakeWebSocket }).WebSocket = FakeWebSocket;
  });

  afterEach(() => {
    vi.useRealTimers();
    (globalThis as unknown as { WebSocket: typeof WebSocket }).WebSocket = originalWs;
  });

  it('1. toont PAUSED-banner en schakelt start-, bied- en kaartknoppen uit in phase PAUSED', () => {
    const pausedState = {
      ...createInitialLiveTableState('t-paused'),
      role: 'N' as const,
      phase: 'PAUSED' as const,
      boardNo: 3,
      dealer: 'N' as const,
      declarer: 'N' as const,
      dummySeat: 'Z' as const,
      turn: 'N' as const,
      hand: ['♠A', '♥H'],
      dummy: ['♦V', '♣B'],
    };

    expect(canPlayOwnHandCards(pausedState)).toBe(false);
    expect(canPlayDummyCards({ ...pausedState, turn: 'Z' })).toBe(false);

    const html = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable initialState={pausedState} initialConnectionStatus="open" />
      </I18nProvider>
    );

    expect(html).toContain('data-testid="live-paused-banner"');
    expect(html).toContain('De tafel is gepauzeerd door de wedstrijdleider');
    expect(html).toMatch(/data-testid="live-start-board-btn"[^>]*disabled=""/);
    expect(html).toMatch(/data-testid="live-own-card-♠A"[^>]*disabled=""/);
    expect(html).toMatch(/data-testid="live-dummy-card-♦V"[^>]*disabled=""/);
  });

  it('2. stopt automatische reconnect bij sluitcode 4001 en 4004 en geeft closeNotice door', () => {
    vi.useFakeTimers();
    const notices: Array<{ code: number; reason: string }> = [];
    const statuses: string[] = [];

    const transport = new RemoteTableTransport({
      onConnectionChange: (s) => statuses.push(s),
      onWelcome: () => undefined,
      onSnapshot: () => undefined,
      onEvent: () => undefined,
      onError: () => undefined,
      onCloseNotice: (code, reason) => notices.push({ code, reason }),
    });

    transport.connect({
      url: 'https://tables.example.com',
      tableId: 't-420',
      token: 'tok_secret_420',
      clientName: 'Noord',
    });

    expect(CLOSE_CODE_TABLE_EXPIRED).toBe(4004);
    const ws1 = FakeWebSocket.instances[0];
    ws1.onopen?.();
    ws1.close(4004, 'TABLE_EXPIRED');

    expect(notices).toEqual([{ code: 4004, reason: 'TABLE_EXPIRED' }]);
    expect(statuses[statuses.length - 1]).toBe('closed');
    vi.advanceTimersByTime(5000);
    expect(FakeWebSocket.instances).toHaveLength(1);

    // 4001 REPLACED geeft ook closeNotice zonder reconnect-loop
    transport.reconnect();
    const ws2 = FakeWebSocket.instances[1];
    ws2.onopen?.();
    ws2.close(4001, 'REPLACED');
    expect(notices).toEqual([
      { code: 4004, reason: 'TABLE_EXPIRED' },
      { code: 4001, reason: 'REPLACED' },
    ]);
    expect(statuses[statuses.length - 1]).toBe('replaced');
    vi.advanceTimersByTime(5000);
    expect(FakeWebSocket.instances).toHaveLength(2);
  });

  it('3. rendert closeNotice-banners (4001 & 4004) en duidelijke foutteksten voor WRONG_PHASE, NOT_YOUR_TURN, ILLEGAL_CARD en FORBIDDEN', () => {
    const html4004 = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable
          initialState={{ ...createInitialLiveTableState('t-exp'), role: 'N' }}
          initialConnectionStatus="closed"
          initialCloseNotice={{ code: 4004, reason: 'TABLE_EXPIRED' }}
        />
      </I18nProvider>
    );
    expect(html4004).toContain('data-testid="live-close-notice-4004"');
    expect(html4004).toContain('verlopen');

    const html4001 = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable
          initialState={{ ...createInitialLiveTableState('t-rep'), role: 'N' }}
          initialConnectionStatus="replaced"
          initialCloseNotice={{ code: 4001, reason: 'REPLACED' }}
        />
      </I18nProvider>
    );
    expect(html4001).toContain('data-testid="live-replaced-banner"');
    expect(html4001).toContain('wedstrijdleider');

    for (const code of ['WRONG_PHASE', 'NOT_YOUR_TURN', 'ILLEGAL_CARD', 'FORBIDDEN'] as const) {
      const errHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <LiveBridgeTable
            initialState={{ ...createInitialLiveTableState('t-err'), role: 'Z', phase: 'PLAYING' }}
            initialConnectionStatus="open"
            initialError={{ v: 1, type: 'error', code, message: 'Server detail' }}
          />
        </I18nProvider>
      );
      expect(errHtml).toContain('data-testid="live-error-banner"');
      expect(errHtml).toContain(code);
    }
  });

  it('4. toont compacte stoelbalk, Kijker-rol, alert-markering (*), NZ/OW-stand, K/RK en blokkeert dummy-spel zonder dummyRevealed', () => {
    const noDummyRevealed = {
      ...createInitialLiveTableState('t-nodummy'),
      role: 'N' as const,
      phase: 'PLAYING' as const,
      declarer: 'N' as const,
      dummySeat: 'Z' as const,
      turn: 'Z' as const,
      hand: ['♠A'],
      dummy: null,
    };
    expect(canPlayDummyCards(noDummyRevealed)).toBe(false);

    const specHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable
          initialState={{
            ...createInitialLiveTableState('t-spec'),
            role: 'spec',
            phase: 'BIDDING',
            boardNo: 4,
            dealer: 'N',
            turn: 'N',
            seats: [
              { seat: 'N', connected: true, name: 'Anja', isRobot: false },
              { seat: 'O', connected: false, isRobot: true },
              { seat: 'Z', connected: false, isRobot: false },
              { seat: 'W', connected: true, name: 'Bert', isRobot: false },
            ],
            auction: [{ seat: 'N', call: '2♣', alert: true }],
            tricksWon: { NS: 3, EW: 2 },
          }}
          initialConnectionStatus="open"
        />
      </I18nProvider>
    );

    expect(specHtml).toContain('data-testid="live-seat-strip"');
    expect(specHtml).toContain('data-testid="live-role-badge"');
    expect(specHtml).toContain('Kijker');
    expect(specHtml).toContain('Anja');
    expect(specHtml).toContain('Vrije stoel');
    expect(specHtml).toContain('NZ 3 / OW 2');
    expect(specHtml).toContain('>*<');
    expect(specHtml).not.toContain('data-testid="live-bidding-box"');

    const playerBiddingHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable
          initialState={{
            ...createInitialLiveTableState('t-player'),
            role: 'N',
            phase: 'BIDDING',
            boardNo: 4,
            dealer: 'N',
            turn: 'N',
          }}
          initialConnectionStatus="open"
        />
      </I18nProvider>
    );
    expect(playerBiddingHtml).toContain('>X<');
    expect(playerBiddingHtml).toContain('>XX<');
    expect(playerBiddingHtml).not.toContain('Dbl (K)');
    expect(playerBiddingHtml).not.toContain('Rdbl (RK)');
  });
});
