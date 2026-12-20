import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import {
  RemoteTableTransport,
  bouwWebSocketUrl,
} from '../src/network/RemoteTableTransport';
import {
  leesVerbindingsParamsUitUrl,
  NetworkPanel,
} from '../src/network/NetworkPanel';
import {
  createInitialLiveTableState,
  applyLiveServerMessage,
  parseCardCode,
  sortHandCards,
  groupHandBySuit,
  formatCardDisplay,
  buildAuctionRows,
} from '../src/network/liveTableState';
import { LiveBridgeTable } from '../src/network/LiveBridgeTable';
import App from '../src/App';

class FakeWebSocket {
  static OPEN = 1;
  static CLOSED = 3;
  readyState = FakeWebSocket.OPEN;
  url: string;
  sent: string[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((ev: { data: string }) => void) | null = null;
  onclose: ((ev: { code: number; reason?: string }) => void) | null = null;
  onerror: (() => void) | null = null;
  closed = false;

  constructor(url: string) {
    this.url = url;
    FakeWebSocket.instances.push(this);
  }

  send(data: string) {
    this.sent.push(data);
  }

  close(code = 1000, reason = '') {
    this.closed = true;
    this.readyState = FakeWebSocket.CLOSED;
    this.onclose?.({ code, reason });
  }

  static instances: FakeWebSocket[] = [];
}

class MemorySessionStorage {
  private store = new Map<string, string>();
  getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.store.set(key, String(value));
  }
  removeItem(key: string): void {
    this.store.delete(key);
  }
  clear(): void {
    this.store.clear();
  }
}

describe('Sessie 416 — Dunne Cloudflare Durable Object WebSocket-client (protocol v1)', () => {
  const originalWs = globalThis.WebSocket;
  const originalSessionStorage = (globalThis as { sessionStorage?: Storage }).sessionStorage;

  beforeEach(() => {
    stelActieveTaalIn('nl');
    FakeWebSocket.instances = [];
    (globalThis as unknown as { WebSocket: typeof FakeWebSocket }).WebSocket = FakeWebSocket;
    (globalThis as unknown as { sessionStorage: MemorySessionStorage }).sessionStorage =
      new MemorySessionStorage();
  });

  afterEach(() => {
    vi.useRealTimers();
    (globalThis as unknown as { WebSocket: typeof WebSocket }).WebSocket = originalWs;
    if (originalSessionStorage) {
      (globalThis as unknown as { sessionStorage: Storage }).sessionStorage = originalSessionStorage;
    } else {
      delete (globalThis as { sessionStorage?: Storage }).sessionStorage;
    }
  });

  it('1. bouwt WS-URL met http->ws / https->wss en leest server/tableId/token/name/debug uit URL-params', () => {
    expect(bouwWebSocketUrl('https://tables.example.com', 'tafel-1')).toBe(
      'wss://tables.example.com/tables/tafel-1/ws'
    );
    expect(bouwWebSocketUrl('http://localhost:8787/', 'demo 2')).toBe(
      'ws://localhost:8787/tables/demo%202/ws'
    );
    expect(bouwWebSocketUrl('wss://tables.example.com/ws', 'abc')).toBe(
      'wss://tables.example.com/tables/abc/ws'
    );

    expect(
      leesVerbindingsParamsUitUrl(
        '?server=https%3A%2F%2Ftables.example.com&tableId=t1&token=tok_1&name=Jan&debug=1'
      )
    ).toEqual({
      serverUrl: 'https://tables.example.com',
      tableId: 't1',
      token: 'tok_1',
      name: 'Jan',
      debug: true,
    });
  });

  it('2. stuurt hello met lastSeq, stopt auto-reconnect bij close 4001 (replaced) en reconnectt bij overige disconnects', () => {
    vi.useFakeTimers();
    const statuses: string[] = [];
    const logged: Array<{ direction: 'in' | 'out'; payload: unknown }> = [];

    const transport = new RemoteTableTransport({
      onConnectionChange: (s) => statuses.push(s),
      onWelcome: () => undefined,
      onSnapshot: () => undefined,
      onEvent: () => undefined,
      onError: () => undefined,
      onMessageLog: (entry) => logged.push({ direction: entry.direction, payload: entry.payload }),
    });

    transport.connect({
      url: 'https://tables.example.com',
      token: 'tok_z',
      clientName: '',
      tableId: 't-repl',
    });

    const ws1 = FakeWebSocket.instances[0];
    expect(ws1.url).toBe('wss://tables.example.com/tables/t-repl/ws');
    ws1.onopen?.();

    expect(statuses).toEqual(['connecting', 'open']);
    expect(JSON.parse(ws1.sent[0])).toEqual({
      v: 1,
      type: 'hello',
      token: 'tok_z',
      clientName: 'Speler',
      lastSeq: 0,
    });

    // Ontvang bericht met seq = 7
    ws1.onmessage?.({
      data: JSON.stringify({
        v: 1,
        seq: 7,
        type: 'event',
        eventType: 'bid_made',
        payload: { seat: 'N', call: '1SA' },
      }),
    });
    expect(logged.some((l) => l.direction === 'out')).toBe(true);
    expect(logged.some((l) => l.direction === 'in')).toBe(true);

    // Normale disconnect -> auto-reconnect met lastSeq: 7
    ws1.close(1006);
    expect(statuses[statuses.length - 1]).toBe('closed');
    vi.advanceTimersByTime(1100);
    expect(FakeWebSocket.instances).toHaveLength(2);

    const ws2 = FakeWebSocket.instances[1];
    ws2.onopen?.();
    expect(JSON.parse(ws2.sent[0])).toEqual({
      v: 1,
      type: 'hello',
      token: 'tok_z',
      clientName: 'Speler',
      lastSeq: 7,
    });

    // Close 4001 ("REPLACED") -> status "replaced" en GEEN auto-reconnect
    ws2.close(4001, 'REPLACED');
    expect(statuses[statuses.length - 1]).toBe('replaced');
    vi.advanceTimersByTime(5000);
    expect(FakeWebSocket.instances).toHaveLength(2);
  });

  it('3. reduceert alle protocol v1 events zonder bridge-spelregels en sorteert/formatteert kaarten (A, H, V, B, 10..2)', () => {
    let state = createInitialLiveTableState();
    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 1,
      type: 'welcome',
      tableId: 't-1',
      role: 'Z',
      phase: 'READY_FOR_BOARD',
      seats: [
        { seat: 'N', connected: true, name: 'Noord', isRobot: false },
        { seat: 'O', connected: false, name: 'Robot O', isRobot: true },
        { seat: 'Z', connected: true, name: 'Zuid', isRobot: false },
        { seat: 'W', connected: false, name: 'Robot W', isRobot: true },
      ],
    });
    expect(state.role).toBe('Z');
    expect(state.lastSeq).toBe(1);

    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 2,
      type: 'snapshot',
      boardNo: 4,
      phase: 'BIDDING',
      dealer: 'O',
      declarer: null,
      dummySeat: null,
      turn: 'Z',
      auction: [{ seat: 'O', call: '1SA', alert: true }],
      trick: [],
      tricksWon: { NS: 0, EW: 0 },
      hand: ['C2', 'HA', 'SK', 'DQ', 'SJ', 'S10', 'D9'],
    });
    expect(state.boardNo).toBe(4);
    expect(state.lastSeq).toBe(2);

    const rows = buildAuctionRows(state.auction, 'O');
    expect(rows[0]).toEqual([null, { seat: 'O', call: '1SA', alert: true }, null, null]);

    // Sortering op ♠, ♥, ♦, ♣ en A, H, V, B, 10..2
    const sorted = sortHandCards(state.hand);
    expect(sorted).toEqual(['SK', 'SJ', 'S10', 'HA', 'DQ', 'D9', 'C2']);
    expect(formatCardDisplay('SK', 'nl')).toEqual({ suitSymbol: '♠', rankLabel: 'H', isRed: false });
    expect(formatCardDisplay('DQ', 'nl')).toEqual({ suitSymbol: '♦', rankLabel: 'V', isRed: true });
    expect(formatCardDisplay('HJ', 'nl')).toEqual({ suitSymbol: '♥', rankLabel: 'B', isRed: true });

    // seat_changed, bid_made, dummy_shown, card_played, trick_won, board_finished
    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 3,
      type: 'event',
      eventType: 'seat_changed',
      payload: { seat: 'O', connected: true, name: 'Piet', isRobot: false },
    });
    expect(state.seats.find((s) => s.seat === 'O')?.connected).toBe(true);

    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 4,
      type: 'event',
      eventType: 'bid_made',
      payload: { seat: 'Z', call: '2♣', alert: true, turn: 'W' },
    });
    expect(state.auction).toHaveLength(2);
    expect(state.turn).toBe('W');

    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 5,
      type: 'event',
      eventType: 'dummy_shown',
      payload: { dummySeat: 'N', dummy: ['SA', 'H2'] },
    });
    expect(state.dummySeat).toBe('N');
    expect(state.dummy).toEqual(['SA', 'H2']);

    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 6,
      type: 'event',
      eventType: 'card_played',
      payload: { seat: 'N', card: 'SA', turn: 'O' },
    });
    expect(state.trick).toEqual([{ seat: 'N', card: 'SA' }]);
    expect(state.dummy).toEqual(['H2']);

    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 7,
      type: 'event',
      eventType: 'trick_won',
      payload: { winner: 'N', tricksWon: { NS: 1, EW: 0 } },
    });
    expect(state.tricksWon).toEqual({ NS: 1, EW: 0 });
    expect(state.trick).toEqual([]);
    expect(state.turn).toBe('N');

    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 8,
      type: 'event',
      eventType: 'board_finished',
      payload: { tricksWon: { NS: 9, EW: 4 }, score: 400 },
    });
    expect(state.phase).toBe('BOARD_FINISHED');
    expect(state.lastSeq).toBe(8);
  });

  it('4. rendert responsieve LiveBridgeTable met 4 windrichtingen, biedbox, dummy, verbergen Start bord voor spec en zonder ADMIN_KEY / oude testknoppen', () => {
    const biddingHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable
          initialState={{
            ...createInitialLiveTableState(),
            tableId: 'club-1',
            role: 'Z',
            phase: 'BIDDING',
            boardNo: 2,
            dealer: 'N',
            turn: 'Z',
            seats: [
              { seat: 'N', connected: true, name: 'Noord', isRobot: false },
              { seat: 'O', connected: false, name: 'Oost', isRobot: true },
              { seat: 'Z', connected: true, name: 'Zuid', isRobot: false },
              { seat: 'W', connected: true, name: 'West', isRobot: false },
            ],
            auction: [{ seat: 'N', call: '1♥' }],
            hand: ['SA', 'SK', 'HQ', 'DJ'],
          }}
          initialConnectionStatus="open"
          initialError={{
            v: 1,
            seq: 9,
            type: 'error',
            code: 'ILLEGAL_CARD',
            message: 'Kaart is niet toegestaan',
          }}
        />
      </I18nProvider>
    );

    expect(biddingHtml).toContain('data-testid="live-bridge-table"');
    expect(biddingHtml).toContain('data-testid="live-bidding-box"');
    expect(biddingHtml).toContain('data-testid="live-auction-table"');
    expect(biddingHtml).toContain('data-testid="live-start-board-btn"');
    expect(biddingHtml).toContain('data-testid="live-error-banner"');
    expect(biddingHtml).toContain('ILLEGAL_CARD');
    expect(biddingHtml).toContain('7SA');
    expect(biddingHtml).toContain('Rdbl');
    expect(biddingHtml).not.toContain('ADMIN_KEY');
    expect(biddingHtml).not.toContain('POST /tables');

    // Debug drawer is standaard ingeklapt
    expect(biddingHtml).toContain('data-testid="network-debug-toggle-btn"');
    expect(biddingHtml).not.toContain('data-testid="network-message-log"');

    // Spectator ziet géén "Start bord" knop
    const specHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable
          initialState={{
            ...createInitialLiveTableState(),
            role: 'spec',
            phase: 'READY_FOR_BOARD',
          }}
          initialConnectionStatus="open"
        />
      </I18nProvider>
    );
    expect(specHtml).not.toContain('data-testid="live-start-board-btn"');

    // NetworkPanel uitgeklapt: toont status, seq/lastSeq, reconnect, invoervelden en berichtenlog; géén oude claim/bid/play knoppen of ADMIN_KEY
    const panelHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <NetworkPanel
          initialStatus="replaced"
          initialSeq={12}
          initialLastSeq={12}
          initialRole="Z"
          initialOpen={true}
          initialMessageLog={[
            { id: 1, timestamp: '12:00:00', direction: 'in', type: 'welcome', seq: 1, payload: { v: 1, type: 'welcome' } },
          ]}
        />
      </I18nProvider>
    );
    expect(panelHtml).toContain('replaced');
    expect(panelHtml).toContain('data-testid="network-reconnect-btn"');
    expect(panelHtml).toContain('data-testid="network-message-log"');
    expect(panelHtml).toContain('data-testid="network-seq-display"');
    expect(panelHtml).not.toContain('network-claim-seat-btn');
    expect(panelHtml).not.toContain('network-bid-input');
    expect(panelHtml).not.toContain('ADMIN_KEY');
  });

  it('5. heeft 100% drietalige sleutelpariteit (NL / EN / FR) voor networkPanel en liveTable', () => {
    const nlNet = Object.keys(nlVertalingen.networkPanel).sort();
    expect(Object.keys(enVertalingen.networkPanel ?? {}).sort()).toEqual(nlNet);
    expect(Object.keys(frVertalingen.networkPanel ?? {}).sort()).toEqual(nlNet);

    expect(nlVertalingen.liveTable).toBeDefined();
    const nlLive = Object.keys(nlVertalingen.liveTable ?? {}).sort();
    expect(Object.keys(enVertalingen.liveTable ?? {}).sort()).toEqual(nlLive);
    expect(Object.keys(frVertalingen.liveTable ?? {}).sort()).toEqual(nlLive);
  });

  it('6. App opent live tafel direct bij aanwezigheid van server/tableId/token of debug URL-params', () => {
    const html = renderToStaticMarkup(
      <App initieleUrlSearch="?server=https://tables.example.com&tableId=t1&token=tok_1&debug=1" />
    );
    expect(html).toContain('data-testid="live-bridge-table"');
    expect(html).toContain('data-testid="network-message-log"');
  });

  it('7. parseert, sorteert, groepeert en rendert Unicode/NL-kaartnotatie (♠/♥/♦/♣ + H/V/B/10) met behoud van originele serverstring', () => {
    const serverHand = ['♠A', '♠H', '♠2', '♥A', '♥B', '♦H', '♦3', '♣V', '♣9', '♣4', '♣3', '♣2', '♦2'];
    expect(parseCardCode('♠H')).toEqual({ suit: 'S', rank: 'K' });
    expect(parseCardCode('♣V')).toEqual({ suit: 'C', rank: 'Q' });
    expect(parseCardCode('♥B')).toEqual({ suit: 'H', rank: 'J' });
    expect(parseCardCode('♦10')).toEqual({ suit: 'D', rank: '10' });
    expect(parseCardCode('♦T')).toEqual({ suit: 'D', rank: '10' });

    const sorted = sortHandCards(['♣2', '♦2', '♠H', '♠A', '♦H', '♣V', '♥B', '♠2', '♥A']);
    expect(sorted).toEqual(['♠A', '♠H', '♠2', '♥A', '♥B', '♦H', '♦2', '♣V', '♣2']);

    const groups = groupHandBySuit(serverHand);
    expect(groups.map((g) => [g.suit, g.cards.length])).toEqual([
      ['S', 3],
      ['H', 2],
      ['D', 3],
      ['C', 5],
    ]);

    expect(formatCardDisplay('♠H', 'nl')).toEqual({ suitSymbol: '♠', rankLabel: 'H', isRed: false });
    expect(formatCardDisplay('♠H', 'en')).toEqual({ suitSymbol: '♠', rankLabel: 'K', isRed: false });
    expect(formatCardDisplay('♣V', 'fr')).toEqual({ suitSymbol: '♣', rankLabel: 'D', isRed: false });
    expect(formatCardDisplay('♥B', 'nl')).toEqual({ suitSymbol: '♥', rankLabel: 'B', isRed: true });

    const html = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable
          initialState={{
            ...createInitialLiveTableState('t-unicode'),
            role: 'N',
            phase: 'BIDDING',
            boardNo: 1,
            dealer: 'N',
            turn: 'N',
            hand: serverHand,
          }}
          initialConnectionStatus="open"
        />
      </I18nProvider>
    );
    expect(html).toContain('data-testid="live-own-card-♠A"');
    expect(html).toContain('data-testid="live-own-card-♥B"');
    expect(html).toContain('data-testid="live-own-card-♣V"');
    expect(html).not.toContain('Nog geen kaarten ontvangen.');
  });

  it('8. accepteert seq-reset van de server bij board_started en nieuwe snapshot (seq 1 na seq 10)', () => {
    vi.useFakeTimers();
    let state = createInitialLiveTableState('t-reset');
    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 10,
      type: 'snapshot',
      boardNo: 0,
      phase: 'WAITING_FOR_PLAYERS',
      dealer: 'N',
      declarer: null,
      dummySeat: null,
      turn: null,
      auction: [],
      trick: [],
      tricksWon: { NS: 0, EW: 0 },
      hand: ['♠A', '♠H'],
    });
    expect(state.lastSeq).toBe(10);
    expect(state.phase).toBe('WAITING_FOR_PLAYERS');

    // Server reset seq naar 1 bij board_started + snapshot voor bord 1
    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 1,
      type: 'event',
      eventType: 'board_started',
      payload: { boardNo: 1, dealer: 'N' },
    });
    expect(state.boardNo).toBe(1);
    expect(state.phase).toBe('BIDDING');
    expect(state.lastSeq).toBe(1);

    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 1,
      type: 'snapshot',
      boardNo: 1,
      phase: 'BIDDING',
      dealer: 'N',
      declarer: null,
      dummySeat: null,
      turn: 'N',
      auction: [],
      trick: [],
      tricksWon: { NS: 0, EW: 0 },
      hand: ['♠A', '♥B', '♦H', '♣V'],
    });
    expect(state.boardNo).toBe(1);
    expect(state.phase).toBe('BIDDING');
    expect(state.turn).toBe('N');
    expect(state.hand).toEqual(['♠A', '♥B', '♦H', '♣V']);
    expect(state.lastSeq).toBe(1);

    // Zelfde seq-reset in RemoteTableTransport: reconnect stuurt bijgewerkte lastSeq=1
    const transport = new RemoteTableTransport({
      onConnectionChange: () => undefined,
      onWelcome: () => undefined,
      onSnapshot: () => undefined,
      onEvent: () => undefined,
      onError: () => undefined,
    });
    transport.connect({
      url: 'https://tables.example.com',
      token: 'tok_n',
      clientName: 'Noord',
      tableId: 't-reset-ws',
    });
    const ws1 = FakeWebSocket.instances[0];
    ws1.onopen?.();
    ws1.onmessage?.({
      data: JSON.stringify({
        v: 1,
        seq: 10,
        type: 'snapshot',
        boardNo: 0,
        phase: 'WAITING_FOR_PLAYERS',
        dealer: 'N',
        declarer: null,
        dummySeat: null,
        turn: null,
        auction: [],
        trick: [],
        tricksWon: { NS: 0, EW: 0 },
        hand: ['♠A'],
      }),
    });
    expect(transport.getLastSeq()).toBe(10);

    ws1.onmessage?.({
      data: JSON.stringify({
        v: 1,
        seq: 1,
        type: 'snapshot',
        boardNo: 1,
        phase: 'BIDDING',
        dealer: 'N',
        declarer: null,
        dummySeat: null,
        turn: 'N',
        auction: [],
        trick: [],
        tricksWon: { NS: 0, EW: 0 },
        hand: ['♠A', '♥B'],
      }),
    });
    expect(transport.getLastSeq()).toBe(1);

    ws1.close(1006);
    vi.advanceTimersByTime(1100);
    const ws2 = FakeWebSocket.instances[1];
    ws2.onopen?.();
    expect(JSON.parse(ws2.sent[0]).lastSeq).toBe(1);
  });
});
