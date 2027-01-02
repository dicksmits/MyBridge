import { createElement } from 'react';
import { describe, expect, it, vi, afterEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import App, { type AppProps } from '../src/App';
import {
  bouwLiveUitnodigingsUrl,
  heeftDeprecatedQueryToken,
  heeftLiveUrlParams,
  leesVerbindingsParamsUitUrl,
  migreerLegacyQueryTokensNaarHash,
  redactProtocolPayload,
  saniteerTokenUitHash,
} from '../src/network/liveTableState';
import { RemoteTableTransport } from '../src/network/RemoteTableTransport';
import { NetworkPanel } from '../src/network/NetworkPanel';
import { LiveBridgeTable } from '../src/network/LiveBridgeTable';
import { verzamelAlphaFeedbackContext } from '../src/ui/components/AlphaFeedbackModal';
import type { ProtocolLogEntry } from '../src/network/clientTypes';

class MockWebSocket {
  static OPEN = 1;
  static CLOSED = 3;
  static instances: MockWebSocket[] = [];

  url: string;
  readyState = MockWebSocket.OPEN;
  sent: string[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((ev: { data: string }) => void) | null = null;
  onclose: ((ev: { code?: number; reason?: string }) => void) | null = null;
  onerror: (() => void) | null = null;

  constructor(url: string) {
    this.url = url;
    MockWebSocket.instances.push(this);
  }

  send(data: string): void {
    this.sent.push(data);
  }

  close(): void {
    this.readyState = MockWebSocket.CLOSED;
  }
}

describe('Sessie 419 — URL-tokens verplaatsen van ? naar # & token-redactie', () => {
  const originalWebSocket = globalThis.WebSocket;

  afterEach(() => {
    MockWebSocket.instances = [];
    globalThis.WebSocket = originalWebSocket;
    vi.restoreAllMocks();
  });

  it('leest table en token primair uit window.location.hash (#table=...&token=... en #/pad?table=...)', () => {
    const direct = leesVerbindingsParamsUitUrl(
      '?debug=1',
      '#server=https://tables.example.com&table=T1&token=tok_N_secret&name=Jan'
    );
    expect(direct).toEqual({
      serverUrl: 'https://tables.example.com',
      tableId: 'T1',
      token: 'tok_N_secret',
      name: 'Jan',
      debug: true,
    });
    expect(
      heeftDeprecatedQueryToken(
        '?debug=1',
        '#server=https://tables.example.com&table=T1&token=tok_N_secret&name=Jan'
      )
    ).toBe(false);

    const withPath = leesVerbindingsParamsUitUrl(
      '?debug=1',
      '#/live?table=T2&token=tok_O_path'
    );
    expect(withPath).toEqual({
      tableId: 'T2',
      token: 'tok_O_path',
      debug: true,
    });

    const singleHashArg = leesVerbindingsParamsUitUrl('#table=T3&token=tok_Z_only');
    expect(singleHashArg).toEqual({
      tableId: 'T3',
      token: 'tok_Z_only',
    });

    expect(heeftLiveUrlParams('', '#table=T1&token=tok_N_secret')).toBe(true);
    expect(heeftLiveUrlParams('', '#spelen')).toBe(false);
  });

  it('geeft # voorrang boven ? en markeert tijdelijke ?-fallback als deprecated', () => {
    const hashWins = leesVerbindingsParamsUitUrl(
      '?table=LEGACY&token=tok_legacy&debug=1',
      '#table=HASH&token=tok_hash'
    );
    expect(hashWins.tableId).toBe('HASH');
    expect(hashWins.token).toBe('tok_hash');
    expect(hashWins.debug).toBe(true);
    expect(
      heeftDeprecatedQueryToken(
        '?table=LEGACY&token=tok_legacy&debug=1',
        '#table=HASH&token=tok_hash'
      )
    ).toBe(false);

    const fallback = leesVerbindingsParamsUitUrl('?table=OLD1&token=tok_old_1&debug=1', '');
    expect(fallback.tableId).toBe('OLD1');
    expect(fallback.token).toBe('tok_old_1');
    expect(fallback.debug).toBe(true);
    expect(heeftDeprecatedQueryToken('?table=OLD1&token=tok_old_1&debug=1', '')).toBe(true);
  });

  it('bouwt uitnodigings- en QR-links met #table=...&token=... en nooit tokens in ?', () => {
    const invite = bouwLiveUitnodigingsUrl({
      baseUrl: 'https://mybridge.example.com/',
      serverUrl: 'https://tables.example.com',
      tableId: 'T1',
      token: 'tok_N_invite',
      name: 'Noord',
    });
    const parsed = new URL(invite);
    expect(parsed.search).toBe('');
    expect(parsed.hash).toContain('table=T1');
    expect(parsed.hash).toContain('token=tok_N_invite');
    expect(parsed.hash).toContain('server=https%3A%2F%2Ftables.example.com');
    expect(parsed.hash).toContain('name=Noord');

    const withDebug = bouwLiveUitnodigingsUrl({
      baseUrl: 'https://mybridge.example.com/?foo=bar',
      tableId: 'T2',
      token: 'tok_Z_debug',
      debug: true,
    });
    const parsedDebug = new URL(withDebug);
    expect(parsedDebug.searchParams.get('debug')).toBe('1');
    expect(parsedDebug.searchParams.get('foo')).toBe('bar');
    expect(parsedDebug.searchParams.get('token')).toBeNull();
    expect(parsedDebug.searchParams.get('table')).toBeNull();
    expect(parsedDebug.hash).toContain('table=T2');
    expect(parsedDebug.hash).toContain('token=tok_Z_debug');
  });

  it('migreert legacy ?-tokens naar # met behoud van ?debug=1 en zonder nodeloze replaceState', () => {
    const migrated = migreerLegacyQueryTokensNaarHash(
      'https://mybridge.example.com/?debug=1&server=https%3A%2F%2Ftables.example.com&table=T1&token=tok_old'
    );
    expect(migrated).not.toBeNull();
    const u = new URL(migrated!);
    expect(u.search).toBe('?debug=1');
    expect(u.hash).toContain('table=T1');
    expect(u.hash).toContain('token=tok_old');
    expect(u.hash).toContain('server=https%3A%2F%2Ftables.example.com');

    expect(
      migreerLegacyQueryTokensNaarHash('https://mybridge.example.com/?debug=1#table=T1&token=tok_hash')
    ).toBeNull();
  });

  it('stuurt echte token over WebSocket maar redacteert token in protocol-log en debug-overlay', () => {
    globalThis.WebSocket = MockWebSocket as unknown as typeof WebSocket;
    const logs: ProtocolLogEntry[] = [];
    const transport = new RemoteTableTransport({
      onConnectionChange: () => {},
      onWelcome: () => {},
      onSnapshot: () => {},
      onEvent: () => {},
      onError: () => {},
      onMessageLog: (entry) => logs.push(entry),
    });

    transport.connect({
      url: 'https://tables.example.com',
      tableId: 'T1',
      token: 'tok_super_secret_419',
      clientName: 'Speler',
    });

    const ws = MockWebSocket.instances[0];
    expect(ws).toBeDefined();
    ws.onopen?.();

    const sentHello = JSON.parse(ws.sent[0]) as { type: string; token: string };
    expect(sentHello.type).toBe('hello');
    expect(sentHello.token).toBe('tok_super_secret_419');

    expect(logs.length).toBe(1);
    expect(JSON.stringify(logs[0])).not.toContain('tok_super_secret_419');
    expect((logs[0].payload as { token?: string }).token).toBe('[redacted]');

    expect(redactProtocolPayload({ v: 1, token: 'abc', nested: { token: 'def' } })).toEqual({
      v: 1,
      token: '[redacted]',
      nested: { token: '[redacted]' },
    });

    const panelHtml = renderToStaticMarkup(
      createElement(NetworkPanel, {
        isOpen: true,
        messageLog: [
          {
            id: 1,
            timestamp: '12:00:00',
            direction: 'out',
            type: 'hello',
            payload: { v: 1, type: 'hello', token: 'tok_leak_guard', clientName: 'Jan' },
          },
        ],
      })
    );
    expect(panelHtml).not.toContain('tok_leak_guard');
    expect(panelHtml).toContain('[redacted]');
  });

  it('redacteert token uit feedback-route en opent LiveBridgeTable vanuit # met ?debug=1 zonder tokenlek', () => {
    expect(saniteerTokenUitHash('#table=T1&token=tok_fb_secret')).toBe(
      '#table=T1&token=[redacted]'
    );
    expect(saniteerTokenUitHash('#/pad?table=T1&token=tok_fb_secret&foo=bar')).toBe(
      '#/pad?table=T1&token=[redacted]&foo=bar'
    );
    expect(saniteerTokenUitHash('#spelen/tafel')).toBe('#spelen/tafel');

    const ctx = verzamelAlphaFeedbackContext({ route: '#table=T1&token=tok_fb_secret' });
    expect(ctx.route).not.toContain('tok_fb_secret');
    expect(ctx.route).toContain('[redacted]');

    const appHtml = renderToStaticMarkup(
      createElement<AppProps>(App, {
        initieleUrlSearch: '?debug=1',
        initieleUrlHash: '#server=https://tables.example.com&table=T1&token=tok_app_secret',
      })
    );
    expect(appHtml).toContain('data-testid="live-bridge-table"');
    expect(appHtml).toContain('data-testid="network-message-log"');
    expect(appHtml).toContain('type="password" data-testid="network-token-input"');
    const appLogIdx = appHtml.indexOf('data-testid="network-message-log"');
    expect(appHtml.slice(appLogIdx)).not.toContain('tok_app_secret');

    const liveHtml = renderToStaticMarkup(
      createElement(LiveBridgeTable, {
        initialUrlSearch: '?debug=1',
        initialUrlHash: '#server=https://tables.example.com&table=T9&token=tok_live_secret',
      })
    );
    expect(liveHtml).toContain('T9');
    expect(liveHtml).toContain('data-testid="network-message-log"');
    expect(liveHtml).toContain('type="password" data-testid="network-token-input"');
    const liveLogIdx = liveHtml.indexOf('data-testid="network-message-log"');
    expect(liveHtml.slice(liveLogIdx)).not.toContain('tok_live_secret');
  });
});
