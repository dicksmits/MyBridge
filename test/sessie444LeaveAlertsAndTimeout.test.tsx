import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import {
  CLOSE_CODE_LEFT,
  RemoteTableTransport,
} from '../src/network/RemoteTableTransport';
import {
  CASUAL_SEAT_TOKENS_STORAGE_KEY,
  leaveCasualTable,
  saveCasualSeatToken,
} from '../src/network/casualTableClient';
import {
  applyLiveServerMessage,
  createInitialLiveTableState,
  redactProtocolPayload,
  type LiveTableState,
} from '../src/network/liveTableState';
import { LiveBridgeTable } from '../src/network/LiveBridgeTable';

class FakeWebSocket {
  static OPEN = 1;
  static instances: FakeWebSocket[] = [];
  readyState = FakeWebSocket.OPEN;
  sent: string[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((ev: { data: string }) => void) | null = null;
  onclose: ((ev: { code: number; reason: string }) => void) | null = null;
  onerror: (() => void) | null = null;

  constructor(public url: string) {
    FakeWebSocket.instances.push(this);
  }

  send(data: string): void {
    this.sent.push(data);
  }

  close(): void {
    this.readyState = 3;
    this.onclose?.({ code: 1000, reason: '' });
  }
}

const WORKER = 'https://tables.example.workers.dev';
const TABLE_ID = 't-444-casual';

describe('Sessie 444 — Alerts & uitleg fixes, POST /leave en timeout-banners', () => {
  beforeEach(() => {
    FakeWebSocket.instances = [];
    vi.stubGlobal('WebSocket', FakeWebSocket);
    if (typeof localStorage !== 'undefined') {
      localStorage.clear();
    }
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    if (typeof localStorage !== 'undefined') {
      localStorage.clear();
    }
  });

  it('1. networkPanel.alertLabel bestaat in NL, EN en FR', () => {
    expect((nlVertalingen.networkPanel as Record<string, string>).alertLabel).toBe('Alert');
    expect((enVertalingen.networkPanel as Record<string, string>).alertLabel).toBe('Alert');
    expect((frVertalingen.networkPanel as Record<string, string>).alertLabel).toBe('Alerte');
  });

  it('2. →bid bevat alert: true + alertText, tweede gerichte bid_made (met bidIndex & zelfde seq) werkt auction[bidIndex].alertText bij en trace blijft geschoond', () => {
    const logged: unknown[] = [];
    const transport = new RemoteTableTransport({
      onConnectionChange: () => undefined,
      onWelcome: () => undefined,
      onSnapshot: () => undefined,
      onEvent: () => undefined,
      onError: () => undefined,
      onMessageLog: (entry) => logged.push(entry.payload),
    });
    transport.connect({
      url: WORKER,
      tableId: TABLE_ID,
      token: 'tok-N-444',
      clientName: 'Noord',
    });
    const ws = FakeWebSocket.instances[0];
    ws.onopen?.();
    transport.sendBid('2♣', true, 'r-alert', '  Stayman 4k hoge kleur  ');

    const sentPayload = JSON.parse(ws.sent[1]);
    expect(sentPayload).toEqual({
      v: 1,
      type: 'bid',
      call: '2♣',
      alert: true,
      alertText: 'Stayman 4k hoge kleur',
      reqId: 'r-alert',
    });

    // Debugtrace bevat geen alertText
    const redactedLog = logged[1] as Record<string, unknown>;
    expect('alertText' in redactedLog).toBe(false);
    expect('explanation' in (redactProtocolPayload({ explanation: 'x' }) as Record<string, unknown>)).toBe(false);

    // Broadcast bid_made (seq 5, zonder alertText) gevolgd door gericht tweede bid_made (zelfde seq 5, met bidIndex + alertText)
    let state: LiveTableState = {
      ...createInitialLiveTableState(TABLE_ID),
      role: 'O',
      phase: 'BIDDING',
      dealer: 'N',
      turn: 'O',
    };
    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 5,
      type: 'event',
      eventType: 'bid_made',
      payload: { seat: 'N', call: '2♣', alert: true, nextTurn: 'O' },
    });
    expect(state.auction).toHaveLength(1);
    expect(state.auction[0].alertText).toBeUndefined();

    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 5,
      type: 'event',
      eventType: 'bid_made',
      payload: {
        bidIndex: 0,
        seat: 'N',
        call: '2♣',
        alert: true,
        alertText: 'Stayman 4k hoge kleur',
        nextTurn: 'O',
      },
    });
    expect(state.auction).toHaveLength(1);
    expect(state.auction[0]).toEqual({
      seat: 'N',
      call: '2♣',
      alert: true,
      alertText: 'Stayman 4k hoge kleur',
    });
  });

  it('3. explanation_requested met { bidIndex, bidSeat, requestedBy } toont invoerveld voor bieder/partner en wachtstatus voor aanvrager', () => {
    let state: LiveTableState = {
      ...createInitialLiveTableState(TABLE_ID),
      phase: 'BIDDING',
      dealer: 'N',
      turn: 'O',
      auction: [{ seat: 'N', call: '2♦', alert: true }],
    };

    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 10,
      type: 'event',
      eventType: 'explanation_requested',
      payload: {
        bidIndex: 0,
        bidSeat: 'N',
        requestedBy: 'O',
        question: 'Is dit Multi?',
      },
    });
    expect(state.pendingExplanationRequests).toEqual([
      { bidIndex: 0, by: 'O', question: 'Is dit Multi?' },
    ]);

    // Bieder (N) en partner (Z) zien invoerveld
    for (const role of ['N', 'Z'] as const) {
      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <LiveBridgeTable initialState={{ ...state, role }} initialConnectionStatus="open" />
        </I18nProvider>
      );
      expect(html).toContain('data-testid="live-explain-bid-panel-0"');
      expect(html).toContain('data-testid="live-explain-bid-input-0"');
      expect(html).toContain('data-testid="live-explain-bid-submit-0"');
    }

    // Aanvrager (O) ziet korte wachtstatus
    const requesterHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable initialState={{ ...state, role: 'O' }} initialConnectionStatus="open" />
      </I18nProvider>
    );
    expect(requesterHtml).toContain('data-testid="live-explanation-waiting-0"');
    expect(requesterHtml).toContain('Uitleg gevraagd');
  });

  it('4. POST /tables/:tableId/leave stuurt X-Seat-Token, wist localStorage-token bij 200 OK en close code 4002 triggert geen reconnect', async () => {
    vi.useFakeTimers();
    saveCasualSeatToken(TABLE_ID, { seat: 'N', token: 'tok-N-444', name: 'Noord' });
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      new Response(JSON.stringify({ ok: true, mode: 'replaced_by_bot' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    const res = await leaveCasualTable(TABLE_ID, 'tok-N-444', {
      workerUrl: WORKER,
      fetchImpl: fetchMock,
    });
    expect(res).toEqual({ ok: true, mode: 'replaced_by_bot' });
    expect(fetchMock.mock.calls[0][0]).toBe(`${WORKER}/tables/${TABLE_ID}/leave`);
    expect(fetchMock.mock.calls[0][1]?.method).toBe('POST');
    expect((fetchMock.mock.calls[0][1]?.headers as Record<string, string>)['X-Seat-Token']).toBe(
      'tok-N-444'
    );
    if (typeof localStorage !== 'undefined') {
      const saved = localStorage.getItem(CASUAL_SEAT_TOKENS_STORAGE_KEY);
      expect(saved === null || !saved.includes(TABLE_ID)).toBe(true);
    }

    // Close code 4002 ("LEFT") mag geen reconnect starten
    const notices: Array<{ code: number; reason: string }> = [];
    const transport = new RemoteTableTransport({
      onConnectionChange: () => undefined,
      onWelcome: () => undefined,
      onSnapshot: () => undefined,
      onEvent: () => undefined,
      onError: () => undefined,
      onCloseNotice: (code, reason) => notices.push({ code, reason }),
    });
    transport.connect({
      url: WORKER,
      tableId: TABLE_ID,
      token: 'tok-N-444',
      clientName: 'Noord',
    });
    expect(FakeWebSocket.instances).toHaveLength(1);
    FakeWebSocket.instances[0].onclose?.({ code: CLOSE_CODE_LEFT, reason: 'LEFT' });
    vi.advanceTimersByTime(5000);
    expect(FakeWebSocket.instances).toHaveLength(1);
    expect(notices[0]).toEqual({ code: 4002, reason: 'LEFT' });
    vi.useRealTimers();

    // Knop zichtbaar op casual tafel, verborgen op toernooitafel
    const casualHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable
          initialUrlHash={`#server=${WORKER}&table=${TABLE_ID}&token=tok-N-444&role=N`}
          initialState={{
            ...createInitialLiveTableState(TABLE_ID),
            role: 'N',
            managedByTournament: false,
          }}
          initialConnectionStatus="open"
        />
      </I18nProvider>
    );
    expect(casualHtml).toContain('data-testid="live-leave-table-btn"');

    const tournHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable
          initialUrlHash={`#server=${WORKER}&table=${TABLE_ID}&token=tok-N-444&role=N`}
          initialState={{
            ...createInitialLiveTableState(TABLE_ID),
            role: 'N',
            managedByTournament: true,
          }}
          initialConnectionStatus="open"
        />
      </I18nProvider>
    );
    expect(tournHtml).not.toContain('data-testid="live-leave-table-btn"');
  });

  it('5. turn_timeout_warning en turn_timeout renderen duidelijke meldingen zonder fouten', () => {
    let state: LiveTableState = {
      ...createInitialLiveTableState(TABLE_ID),
      role: 'O',
      phase: 'BIDDING',
      dealer: 'N',
      turn: 'O',
    };

    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 20,
      type: 'event',
      eventType: 'turn_timeout_warning',
      payload: { seat: 'O', deadlineAt: Date.now() + 15000, remainingMs: 15000 },
    });
    const warnHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable initialState={state} initialConnectionStatus="open" />
      </I18nProvider>
    );
    expect(warnHtml).toContain('data-testid="live-timeout-warning-banner"');
    expect(warnHtml).toContain('15');

    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 21,
      type: 'event',
      eventType: 'turn_timeout',
      payload: { seat: 'O', action: 'bot_takeover' },
    });
    const timeoutHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable initialState={state} initialConnectionStatus="open" />
      </I18nProvider>
    );
    expect(timeoutHtml).toContain('data-testid="live-timeout-banner"');
    expect(timeoutHtml).not.toContain('data-testid="live-timeout-warning-banner"');
  });
});
