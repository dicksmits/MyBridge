import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import type { ErrorCode, ServerMessage } from '../src/network/protocol';
import { RemoteTableTransport } from '../src/network/RemoteTableTransport';
import {
  NetworkPanel,
  DEFAULT_WS_URL,
  leesVerbindingsParamsUitUrl,
} from '../src/network/NetworkPanel';
import type { TableTransportEvents } from '../src/network/TableTransport';

class FakeWebSocket {
  static OPEN = 1;
  static CLOSED = 3;
  readyState = FakeWebSocket.OPEN;
  url: string;
  sent: string[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((ev: { data: string }) => void) | null = null;
  onclose: ((ev: { code: number }) => void) | null = null;
  closed = false;

  constructor(url: string) {
    this.url = url;
    FakeWebSocket.instances.push(this);
  }

  send(data: string) {
    this.sent.push(data);
  }

  close(code = 1000) {
    this.closed = true;
    this.readyState = FakeWebSocket.CLOSED;
    this.onclose?.({ code });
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

describe('Sessie 408 — Per-tafel token-authenticatie in MyBridge', () => {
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

  it('1. protocol.ts exporteert de expliciete ErrorCode-union op ServerMessage error', () => {
    const alleCodes: ErrorCode[] = [
      'BAD_JSON',
      'UNKNOWN_TYPE',
      'WRONG_PHASE',
      'NOT_YOUR_TURN',
      'ILLEGAL_CARD',
      'INVALID_TOKEN',
      'FORBIDDEN',
    ];
    expect(alleCodes).toHaveLength(7);

    const errMsg: Extract<ServerMessage, { type: 'error' }> = {
      v: 1,
      seq: 1,
      type: 'error',
      code: 'INVALID_TOKEN',
      message: 'Token ongeldig',
    };
    expect(errMsg.code).toBe('INVALID_TOKEN');
  });

  it('2. RemoteTableTransport stuurt lastSeq mee, meldt auth_failed bij INVALID_TOKEN / 4008 en stopt auto-reconnect', () => {
    vi.useFakeTimers();
    const tableId = 'tafel-auth-1';
    sessionStorage.setItem(`mybridge:lastSeq:${tableId}`, '12');

    const statussen: Array<Parameters<TableTransportEvents['onConnectionChange']>[0]> = [];
    const fouten: Array<Extract<ServerMessage, { type: 'error' }>> = [];

    const transport = new RemoteTableTransport({
      onConnectionChange: (s) => statussen.push(s),
      onWelcome: () => undefined,
      onSnapshot: () => undefined,
      onEvent: () => undefined,
      onError: (err) => fouten.push(err),
    });

    transport.connect({
      url: DEFAULT_WS_URL,
      token: 'tok_ongeldig',
      clientName: 'Dick',
      tableId,
    });

    expect(FakeWebSocket.instances).toHaveLength(1);
    const ws = FakeWebSocket.instances[0];
    expect(ws.url).toBe('wss://tables.my-bridge.workers.dev/tables/tafel-auth-1/ws');

    ws.onopen?.();
    expect(JSON.parse(ws.sent[0])).toEqual({
      v: 1,
      type: 'hello',
      token: 'tok_ongeldig',
      clientName: 'Dick',
      lastSeq: 12,
    });

    ws.onmessage?.({
      data: JSON.stringify({
        v: 1,
        seq: 13,
        type: 'error',
        code: 'INVALID_TOKEN',
        message: 'Ongeldige of verlopen toegangstoken.',
      }),
    });
    ws.close(4008);

    expect(fouten).toHaveLength(1);
    expect(fouten[0].code).toBe('INVALID_TOKEN');
    expect(statussen).toContain('auth_failed');
    expect(statussen[statussen.length - 1]).toBe('auth_failed');

    // Geen automatische reconnect na 4008 / INVALID_TOKEN
    vi.advanceTimersByTime(5000);
    expect(FakeWebSocket.instances).toHaveLength(1);

    // Ook bare close-code 4008 zonder voorafgaand INVALID_TOKEN-bericht geeft auth_failed
    const statussen2: Array<Parameters<TableTransportEvents['onConnectionChange']>[0]> = [];
    const transport2 = new RemoteTableTransport({
      onConnectionChange: (s) => statussen2.push(s),
      onWelcome: () => undefined,
      onSnapshot: () => undefined,
      onEvent: () => undefined,
      onError: () => undefined,
    });
    transport2.connect({
      url: DEFAULT_WS_URL,
      token: 'tok_verlopen',
      clientName: 'Dick',
      tableId: 'tafel-auth-2',
    });
    FakeWebSocket.instances[1].onopen?.();
    FakeWebSocket.instances[1].close(4008);
    expect(statussen2[statussen2.length - 1]).toBe('auth_failed');
    vi.advanceTimersByTime(5000);
    expect(FakeWebSocket.instances).toHaveLength(2);
  });

  it('3. RemoteTableTransport houdt sessie open bij FORBIDDEN op seat_claim en geeft fout door', () => {
    vi.useFakeTimers();
    const statussen: Array<Parameters<TableTransportEvents['onConnectionChange']>[0]> = [];
    const fouten: Array<Extract<ServerMessage, { type: 'error' }>> = [];

    const transport = new RemoteTableTransport({
      onConnectionChange: (s) => statussen.push(s),
      onWelcome: () => undefined,
      onSnapshot: () => undefined,
      onEvent: () => undefined,
      onError: (err) => fouten.push(err),
    });

    transport.connect({
      url: DEFAULT_WS_URL,
      token: 'tok_stoel_z',
      clientName: 'Dick',
      tableId: 'tafel-live',
    });

    const ws = FakeWebSocket.instances[0];
    ws.onopen?.();
    transport.claimSeat('N', 'req-seat');
    ws.onmessage?.({
      data: JSON.stringify({
        v: 1,
        seq: 5,
        type: 'error',
        code: 'FORBIDDEN',
        message: 'Stoelwissel is niet toegestaan met deze token.',
        reqId: 'req-seat',
      }),
    });

    expect(fouten).toHaveLength(1);
    expect(fouten[0].code).toBe('FORBIDDEN');
    expect(ws.closed).toBe(false);
    expect(statussen[statussen.length - 1]).toBe('connected');
    expect(statussen).not.toContain('auth_failed');
  });

  it('4. leesVerbindingsParamsUitUrl en NetworkPanel ondersteunen per-tafel token-invoer, auth_failed, FORBIDDEN en vergrendelde stoelkeuze', () => {
    expect(leesVerbindingsParamsUitUrl('?table=club-42&token=tok_abc123')).toEqual({
      tableId: 'club-42',
      token: 'tok_abc123',
    });
    expect(leesVerbindingsParamsUitUrl('?tableId=tafel-2&token=%20tok_xyz%20')).toEqual({
      tableId: 'tafel-2',
      token: 'tok_xyz',
    });
    expect(leesVerbindingsParamsUitUrl('?table=&token=')).toEqual({});
    expect(leesVerbindingsParamsUitUrl('')).toEqual({});

    // Zonder token: verbinden uitgeschakeld, geen seat:Z dev-token preview, geen ADMIN_KEY
    const leegHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <NetworkPanel initialTableId="club-42" initialToken="" />
      </I18nProvider>
    );
    expect(leegHtml).toContain('data-testid="network-token-input"');
    expect(leegHtml).toContain('type="password"');
    expect(leegHtml).toContain('value="club-42"');
    expect(leegHtml).toContain('data-testid="network-token-missing-hint"');
    expect(leegHtml).not.toContain('seat:Z');
    expect(leegHtml).not.toContain('ADMIN_KEY');
    expect(leegHtml).not.toContain('/reset');

    // auth_failed + INVALID_TOKEN melding
    const authFailHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <NetworkPanel
          initialTableId="club-42"
          initialToken="tok_oud"
          initialStatus="auth_failed"
          initialError={{
            v: 1,
            seq: 2,
            type: 'error',
            code: 'INVALID_TOKEN',
            message: 'Ongeldige token',
          }}
        />
      </I18nProvider>
    );
    expect(authFailHtml).toContain('data-testid="network-auth-error"');
    expect(authFailHtml).toContain('auth_failed');
    expect(authFailHtml).toContain('INVALID_TOKEN');

    // FORBIDDEN + verbonden met vaste stoeltoken: stoelwissel vergrendeld + duidelijke uitleg
    const forbiddenHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <NetworkPanel
          initialTableId="club-42"
          initialToken="tok_stoel_z"
          initialStatus="connected"
          initialWelcome={{
            v: 1,
            seq: 1,
            type: 'welcome',
            tableId: 'club-42',
            role: 'Z',
            phase: 'READY_FOR_BOARD',
            seats: [{ seat: 'Z', connected: true, name: 'Dick', isRobot: false }],
          }}
          initialError={{
            v: 1,
            seq: 3,
            type: 'error',
            code: 'FORBIDDEN',
            message: 'Niet toegestaan',
          }}
        />
      </I18nProvider>
    );
    expect(forbiddenHtml).toContain('data-testid="network-forbidden-notice"');
    expect(forbiddenHtml).toContain('data-testid="network-seat-locked-note"');
    expect(forbiddenHtml).toMatch(/data-testid="network-claim-seat-btn"[^>]*disabled=""/);
    expect(forbiddenHtml).toContain('FORBIDDEN');
    expect(forbiddenHtml).toContain('connected');
  });

  it('5. heeft 100% meertalige sleutelpariteit (NL / EN / FR) voor alle nieuwe token-auth sleutels', () => {
    const vereisteSleutels = [
      'statusAuthFailed',
      'tokenLabel',
      'tokenPlaceholder',
      'tokenOntbreektMelding',
      'authFailedMelding',
      'forbiddenMelding',
      'stoelVastMetToken',
      'toonTokenLabel',
      'verbergTokenLabel',
    ];
    for (const sleutel of vereisteSleutels) {
      expect(nlVertalingen.networkPanel).toHaveProperty(sleutel);
      expect(enVertalingen.networkPanel).toHaveProperty(sleutel);
      expect(frVertalingen.networkPanel).toHaveProperty(sleutel);
    }

    const nlKeys = Object.keys(nlVertalingen.networkPanel).sort();
    const enKeys = Object.keys(enVertalingen.networkPanel ?? {}).sort();
    const frKeys = Object.keys(frVertalingen.networkPanel ?? {}).sort();
    expect(enKeys).toEqual(nlKeys);
    expect(frKeys).toEqual(nlKeys);
  });
});
