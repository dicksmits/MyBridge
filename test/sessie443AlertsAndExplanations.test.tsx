import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider } from '../src/i18n';
import { RemoteTableTransport } from '../src/network/RemoteTableTransport';
import {
  applyLiveServerMessage,
  canViewAlertText,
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

describe('Sessie 443 — Alerts & uitleg op casual netwerktafels', () => {
  beforeEach(() => {
    FakeWebSocket.instances = [];
    vi.stubGlobal('WebSocket', FakeWebSocket);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('1. verstuurt optionele alertText (max. 140 tekens) in bid, en ondersteunt request_explanation / explain_bid', () => {
    const transport = new RemoteTableTransport({
      onConnectionChange: () => undefined,
      onWelcome: () => undefined,
      onSnapshot: () => undefined,
      onEvent: () => undefined,
      onError: () => undefined,
    });
    transport.connect({
      url: 'https://tables.example.com',
      tableId: 'T443',
      token: 'tok-443',
      clientName: 'Noord',
    });
    const ws = FakeWebSocket.instances[0];
    ws.onopen?.();

    const longText = 'A'.repeat(160);
    transport.sendBid('1SA', true, 'req-1', longText);
    transport.sendBid('2♣', true, 'req-2');
    transport.sendBid('Pas', false, 'req-3', 'wordt genegeerd');
    transport.sendRequestExplanation(0, 'Bereik van 1SA?', 'req-4');
    transport.sendExplainBid(0, '12-14 gebalanceerd', 'req-5');

    expect(JSON.parse(ws.sent[1])).toEqual({
      v: 1,
      type: 'bid',
      call: '1SA',
      alert: true,
      alertText: 'A'.repeat(140),
      reqId: 'req-1',
    });
    expect(JSON.parse(ws.sent[2])).toEqual({
      v: 1,
      type: 'bid',
      call: '2♣',
      alert: true,
      reqId: 'req-2',
    });
    expect(JSON.parse(ws.sent[3])).toEqual({
      v: 1,
      type: 'bid',
      call: 'Pas',
      alert: false,
      reqId: 'req-3',
    });
    expect(JSON.parse(ws.sent[4])).toEqual({
      v: 1,
      type: 'request_explanation',
      bidIndex: 0,
      question: 'Bereik van 1SA?',
      reqId: 'req-4',
    });
    expect(JSON.parse(ws.sent[5])).toEqual({
      v: 1,
      type: 'explain_bid',
      bidIndex: 0,
      explanation: '12-14 gebalanceerd',
      reqId: 'req-5',
    });
  });

  it('2. bieder en tegenstanders zien alertText/explanation; partner en spec zien uitsluitend de neutrale vlag', () => {
    expect(canViewAlertText('N', 'N')).toBe(true);
    expect(canViewAlertText('O', 'N')).toBe(true);
    expect(canViewAlertText('W', 'N')).toBe(true);
    expect(canViewAlertText('Z', 'N')).toBe(false);
    expect(canViewAlertText('spec', 'N')).toBe(false);
    expect(canViewAlertText(null, 'N')).toBe(false);

    let state: LiveTableState = {
      ...createInitialLiveTableState('T443'),
      phase: 'BIDDING',
      dealer: 'N',
      turn: 'O',
    };
    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 1,
      type: 'event',
      eventType: 'bid_made',
      payload: {
        seat: 'N',
        call: '1SA',
        bidIndex: 0,
        alert: true,
        alertText: 'Sterk klaveren 16+ HCP',
        nextTurn: 'O',
      },
    });
    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 2,
      type: 'event',
      eventType: 'bid_explanation',
      payload: {
        bidIndex: 0,
        explanation: 'Kan 5-kaart ♥ bevatten',
      },
    });

    expect(state.auction[0]).toEqual({
      seat: 'N',
      call: '1SA',
      alert: true,
      alertText: 'Sterk klaveren 16+ HCP',
      explanation: 'Kan 5-kaart ♥ bevatten',
    });

    const bidderHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable initialState={{ ...state, role: 'N' }} initialConnectionStatus="open" />
      </I18nProvider>
    );
    expect(bidderHtml).toContain('Sterk klaveren 16+ HCP');
    expect(bidderHtml).toContain('Kan 5-kaart ♥ bevatten');

    const oppHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable initialState={{ ...state, role: 'O' }} initialConnectionStatus="open" />
      </I18nProvider>
    );
    expect(oppHtml).toContain('Sterk klaveren 16+ HCP');
    expect(oppHtml).toContain('Kan 5-kaart ♥ bevatten');

    const partnerHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable initialState={{ ...state, role: 'Z' }} initialConnectionStatus="open" />
      </I18nProvider>
    );
    expect(partnerHtml).toContain('>*<');
    expect(partnerHtml).not.toContain('Sterk klaveren 16+ HCP');
    expect(partnerHtml).not.toContain('Kan 5-kaart ♥ bevatten');
    expect(partnerHtml).not.toContain('data-testid="live-opponent-alert-banner"');
    expect(partnerHtml).not.toContain('data-testid="live-bidder-alert-banner"');

    const specHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable initialState={{ ...state, role: 'spec' }} initialConnectionStatus="open" />
      </I18nProvider>
    );
    expect(specHtml).toContain('>*<');
    expect(specHtml).not.toContain('Sterk klaveren 16+ HCP');
    expect(specHtml).not.toContain('Kan 5-kaart ♥ bevatten');
    expect(specHtml).not.toContain('data-testid="live-opponent-alert-banner"');
    expect(specHtml).not.toContain('data-testid="live-bidder-alert-banner"');
  });

  it('3. tegenstander ziet "Uitleg vragen", bieder/partner kan antwoorden op explanation_requested, spec ziet niets', () => {
    let state: LiveTableState = {
      ...createInitialLiveTableState('T443'),
      phase: 'BIDDING',
      dealer: 'N',
      turn: 'O',
      auction: [{ seat: 'N', call: '2♦', alert: true }],
    };

    // Tegenstander (O) mag uitleg vragen
    const oppHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable initialState={{ ...state, role: 'O' }} initialConnectionStatus="open" />
      </I18nProvider>
    );
    expect(oppHtml).toContain('data-testid="live-request-explanation-btn-0"');
    expect(oppHtml).toContain('Uitleg vragen');

    // Spec ziet geen uitleg-knoppen
    const specHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable initialState={{ ...state, role: 'spec' }} initialConnectionStatus="open" />
      </I18nProvider>
    );
    expect(specHtml).not.toContain('data-testid="live-request-explanation-btn-0"');
    expect(specHtml).not.toContain('data-testid="live-explain-bid-panel-0"');
    expect(specHtml).not.toContain('data-testid="live-bidding-box"');

    // Server meldt explanation_requested door O
    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 3,
      type: 'event',
      eventType: 'explanation_requested',
      payload: {
        bidIndex: 0,
        by: 'O',
        question: 'Is dit Multi?',
      },
    });
    expect(state.pendingExplanationRequests).toEqual([
      { bidIndex: 0, by: 'O', question: 'Is dit Multi?' },
    ]);

    // Bieder (N) en partner (Z) zien inline antwoordpaneel
    for (const role of ['N', 'Z'] as const) {
      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <LiveBridgeTable initialState={{ ...state, role }} initialConnectionStatus="open" />
        </I18nProvider>
      );
      expect(html).toContain('data-testid="live-explain-bid-panel-0"');
      expect(html).toContain('data-testid="live-explain-bid-input-0"');
      expect(html).toContain('data-testid="live-explain-bid-submit-0"');
      expect(html).toContain('Is dit Multi?');
    }

    // Na bid_explanation verdwijnt het openstaande verzoek
    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 4,
      type: 'event',
      eventType: 'bid_explanation',
      payload: {
        bidIndex: 0,
        explanation: 'Multi 2♦: zwakke 2 in hoge kleur',
      },
    });
    expect(state.pendingExplanationRequests).toEqual([]);
    expect(state.auction[0].explanation).toBe('Multi 2♦: zwakke 2 in hoge kleur');
  });

  it('4. redactProtocolPayload stript alertText, explanation en question uit debugtraces (Sessie 441-sanitatie)', () => {
    const raw = {
      type: 'event',
      eventType: 'bid_explanation',
      payload: {
        bidIndex: 0,
        alertText: 'Geheime alerttekst',
        explanation: 'Transfer naar harten',
        question: 'Wat is dit?',
      },
    };
    const redacted = redactProtocolPayload(raw) as { payload: Record<string, unknown> };
    expect('alertText' in redacted.payload).toBe(false);
    expect('explanation' in redacted.payload).toBe(false);
    expect('question' in redacted.payload).toBe(false);
    expect(raw.payload.explanation).toBe('Transfer naar harten');
  });
});
