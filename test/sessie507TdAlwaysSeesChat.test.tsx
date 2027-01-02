import { createElement } from 'react';
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider } from '../src/i18n';
import { LiveBridgeTable } from '../src/network/LiveBridgeTable';

describe('Sessie 507 — TD ziet chat altijd bij openen van toernooitafel', () => {
  it('toont de chat-sectie voor de TD zelfs wanneer openTdCall nog niet gezet is', () => {
    const html = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: 'nl' },
        createElement(LiveBridgeTable, {
          initialUrlSearch:
            '?table=t-507-T1&server=wss://worker.example.test&tournamentId=t-507&role=spec',
          tdToken: 'tdk_507',
          initialOpenTdCall: null,
        })
      )
    );
    expect(html).toContain('data-testid="live-chat-toggle-btn"');
  });

  it('klapt de chat direct open bij een actieve initialOpenTdCall', () => {
    const html = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: 'nl' },
        createElement(LiveBridgeTable, {
          initialUrlSearch:
            '?table=t-507-T1&server=wss://worker.example.test&tournamentId=t-507&role=spec',
          tdToken: 'tdk_507',
          initialOpenTdCall: {
            flagId: 'flag-507',
            tableId: 't-507-T1',
            boardNo: 3,
            reason: 'Verzaking',
            status: 'OPEN',
          },
        })
      )
    );
    expect(html).toContain('data-testid="live-chat-panel"');
  });
});
