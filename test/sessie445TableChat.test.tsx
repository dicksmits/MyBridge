import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import { RemoteTableTransport } from '../src/network/RemoteTableTransport';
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
const TABLE_ID = 't-445-casual';

describe('Sessie 445 — Tafelchat op casual netwerktafels', () => {
  beforeEach(() => {
    FakeWebSocket.instances = [];
    vi.stubGlobal('WebSocket', FakeWebSocket);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('1. speler N verstuurt chat_message (trimmed, max 240, geen lege berichten), deduped op id en max 50 in state', () => {
    const transport = new RemoteTableTransport({
      onConnectionChange: () => undefined,
      onWelcome: () => undefined,
      onSnapshot: () => undefined,
      onEvent: () => undefined,
      onError: () => undefined,
    });
    transport.connect({
      url: WORKER,
      tableId: TABLE_ID,
      token: 'tok-N-445',
      clientName: 'Noord',
    });
    const ws = FakeWebSocket.instances[0];
    ws.onopen?.();

    // Lege / whitespace-only berichten worden geblokkeerd
    transport.sendChatMessage?.('   \n\t  ', 'r-empty');
    expect(ws.sent).toHaveLength(1); // alleen hello

    // Bericht wordt getrimd en afgekapt op max. 240 tekens
    const overlong = `  ${'A'.repeat(260)}  `;
    transport.sendChatMessage?.(overlong, 'r-chat-1');
    expect(ws.sent).toHaveLength(2);
    const sentPayload = JSON.parse(ws.sent[1]) as {
      v: number;
      type: string;
      text: string;
      reqId: string;
    };
    expect(sentPayload.v).toBe(1);
    expect(sentPayload.type).toBe('chat_message');
    expect(sentPayload.reqId).toBe('r-chat-1');
    expect(sentPayload.text.length).toBe(240);
    expect(sentPayload.text).toBe('A'.repeat(240));

    // Snapshot met 55 berichten + duplicaat -> dedupe op id en max 50 in state
    const rawChat = Array.from({ length: 55 }, (_, i) => ({
      id: `m-${i + 1}`,
      seat: 'N' as const,
      name: 'Noord',
      text: `Bericht ${i + 1}`,
      ts: 1700000000000 + i * 1000,
    }));
    rawChat.push({ ...rawChat[54] }); // duplicaat van laatste id

    let state: LiveTableState = {
      ...createInitialLiveTableState(TABLE_ID),
      role: 'N',
      managedByTournament: false,
    };
    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 10,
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
      hand: [],
      chat: rawChat,
    });
    expect(state.chat).toHaveLength(50);
    expect(state.chat?.[0].id).toBe('m-6');
    expect(state.chat?.[49].id).toBe('m-55');

    // Zelfde chat_message-event nogmaals -> geen duplicaat
    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 11,
      type: 'event',
      eventType: 'chat_message',
      payload: rawChat[54],
    });
    expect(state.chat).toHaveLength(50);

    // Nieuw chat_message-event -> ringbuffer blijft max 50
    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 12,
      type: 'event',
      eventType: 'chat_message',
      payload: {
        id: 'm-56',
        seat: 'O',
        name: 'Oost',
        text: 'Hoi <script>alert(1)</script>',
        ts: 1700000099000,
      },
    });
    expect(state.chat).toHaveLength(50);
    expect(state.chat?.[0].id).toBe('m-7');
    expect(state.chat?.[49].id).toBe('m-56');

    const html = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable
          initialState={state}
          initialConnectionStatus="open"
          initialChatOpen={true}
        />
      </I18nProvider>
    );
    expect(html).toContain('data-testid="live-chat-panel"');
    expect(html).toContain('data-testid="live-chat-input"');
    expect(html).toContain('data-testid="live-chat-send-btn"');
    expect(html).toContain('maxLength="240"');
    expect(html).toContain('Hoi &lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).not.toContain('<script>');
    expect(html).toContain('Oost');
  });

  it('2. spec ziet de berichtenlijst en alleen-lezen label, maar geen invoerveld of verzendknop', () => {
    const state: LiveTableState = {
      ...createInitialLiveTableState(TABLE_ID),
      role: 'spec',
      managedByTournament: false,
      phase: 'BIDDING',
      chat: [
        {
          id: 'c-1',
          seat: 'Z',
          name: 'Zuid',
          text: 'Veel plezier!',
          ts: 1700000000000,
        },
      ],
    };

    const html = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable
          initialState={state}
          initialConnectionStatus="open"
          initialChatOpen={true}
        />
      </I18nProvider>
    );
    expect(html).toContain('data-testid="live-chat-panel"');
    expect(html).toContain('data-testid="live-chat-messages"');
    expect(html).toContain('Veel plezier!');
    expect(html).toContain('data-testid="live-chat-readonly-notice"');
    expect(html).not.toContain('data-testid="live-chat-input"');
    expect(html).not.toContain('data-testid="live-chat-send-btn"');
  });

  it('3. op een toernooitafel (managedByTournament === true) is het chatpaneel volledig verborgen', () => {
    const state: LiveTableState = {
      ...createInitialLiveTableState(TABLE_ID),
      role: 'N',
      managedByTournament: true,
      phase: 'BIDDING',
      chat: [
        {
          id: 'c-1',
          seat: 'N',
          name: 'Noord',
          text: 'Niet tonen',
          ts: 1700000000000,
        },
      ],
    };

    const html = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable
          initialState={state}
          initialConnectionStatus="open"
          initialChatOpen={true}
        />
      </I18nProvider>
    );
    // Sinds Sessie 484 blijft bestaande TD-chatgeschiedenis read-only zichtbaar op toernooitafels (zonder inputveld).
    expect(html).toContain('data-testid="live-chat-panel"');
    expect(html).toContain('data-testid="live-chat-readonly-notice"');
    expect(html).not.toContain('data-testid="live-chat-input"');
  });

  it('4. chat-foutcodes bestaan in NL/EN/FR en chattekst blijft uit debugtraces', () => {
    for (const locale of [nlVertalingen, enVertalingen, frVertalingen]) {
      const liveTable = locale.liveTable as Record<string, string>;
      expect(liveTable.chatTitel).toBeTruthy();
      expect(liveTable.chatPlaceholder).toBeTruthy();
      expect(liveTable.chatVersturenKnop).toBeTruthy();
      expect(liveTable.chatAlleenLezen).toBeTruthy();
      expect(liveTable.foutChatDisabled).toBeTruthy();
      expect(liveTable.foutSpectatorCannotChat).toBeTruthy();
      expect(liveTable.foutEmptyChatMessage).toBeTruthy();
      expect(liveTable.foutRateLimited).toBeTruthy();
    }

    const redacted = redactProtocolPayload({
      type: 'snapshot',
      chat: [{ id: '1', seat: 'N', name: 'Noord', text: 'Privé', ts: 1 }],
    }) as Record<string, unknown>;
    expect('chat' in redacted).toBe(false);

    const errHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <LiveBridgeTable
          initialState={{
            ...createInitialLiveTableState(TABLE_ID),
            role: 'N',
            managedByTournament: false,
          }}
          initialConnectionStatus="open"
          initialError={{
            v: 1,
            type: 'error',
            code: 'RATE_LIMITED',
            message: 'Too fast',
          }}
        />
      </I18nProvider>
    );
    expect(errHtml).toContain(nlVertalingen.liveTable.foutRateLimited);
  });
});
