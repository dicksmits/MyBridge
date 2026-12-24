import { createElement } from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import App, { type AppProps } from '../src/App';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import { setDevBiddingTraceEnabled } from '../src/utils/devMode';
import {
  TdDashboard,
  uploadBoardsDdAndRefreshPbn,
  type TdBoardDdPayload,
} from '../src/components/TdDashboard';

function renderTd(lang: 'nl' | 'en' | 'fr') {
  stelActieveTaalIn(lang);
  try {
    return renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: lang },
        createElement(TdDashboard, {
          initialWorkerUrl: 'https://worker.example.com',
          initialTournamentId: 'club-432',
          initialTdToken: 'td_token_432',
          initialPairs: [
            { pairKey: 'NZ-1', player1: 'Anna', player2: 'Bram' },
            { pairKey: 'OW-3', player1: 'Clara', player2: 'Daan' },
          ],
        })
      )
    );
  } finally {
    stelActieveTaalIn('nl');
  }
}

const sampleDd: TdBoardDdPayload[] = [
  {
    boardNo: 1,
    tricks: {
      N: { C: 7, D: 7, H: 7, S: 7, NT: 7 },
      E: { C: 6, D: 6, H: 6, S: 6, NT: 6 },
      S: { C: 7, D: 7, H: 7, S: 7, NT: 7 },
      W: { C: 6, D: 6, H: 6, S: 6, NT: 6 },
    },
    parScoreNs: '0',
    engine: 'MyBridge-DD',
  },
];

describe('Sessie 432 — DD cache-invalidatie, dode netwerk-modal weg & paar-PBN labels', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    stelActieveTaalIn('nl');
    setDevBiddingTraceEnabled(false);
  });

  it('1. uploadBoardsDdAndRefreshPbn invalideert cache en haalt na succesvolle upload direct verse session.pbn op', async () => {
    const calls: string[] = [];
    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const url = String(input);
      calls.push(`${init?.method ?? 'GET'} ${url}`);
      if (url.endsWith('/boards/dd')) {
        return new Response(JSON.stringify({ ok: true, updated: 1 }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.endsWith('/exports/session.pbn')) {
        return new Response('[Board "1"]\n[OptimumScore "NS 0"]\n', {
          status: 200,
          headers: { 'Content-Type': 'application/x-chess-pbn' },
        });
      }
      return new Response('', { status: 404 });
    });

    const res = await uploadBoardsDdAndRefreshPbn({
      workerUrl: 'https://worker.example.com',
      tdToken: 'td_token_432',
      tournamentId: 'club-432',
      ddResults: sampleDd,
      fetchImpl: fetchMock,
    });

    expect(res.ok).toBe(true);
    expect(res.cacheInvalidated).toBe(true);
    expect(res.refreshedPbnText).toContain('[OptimumScore "NS 0"]');
    expect(calls).toEqual([
      'POST https://worker.example.com/tournaments/club-432/boards/dd',
      'GET https://worker.example.com/tournaments/club-432/exports/session.pbn',
    ]);
  });

  it('2. uploadBoardsDdAndRefreshPbn bewaart 401 bij upload én bij verversen en wist cache als verversen faalt', async () => {
    const unauthUploadFetch = vi.fn<typeof fetch>(
      async () => new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 })
    );
    const unauthUploadRes = await uploadBoardsDdAndRefreshPbn({
      workerUrl: 'https://worker.example.com',
      tdToken: 'expired',
      tournamentId: 'club-432',
      ddResults: sampleDd,
      fetchImpl: unauthUploadFetch,
    });
    expect(unauthUploadRes.ok).toBe(false);
    expect(unauthUploadRes.unauthorized).toBe(true);
    expect(unauthUploadRes.cacheInvalidated).toBe(false);

    const failRefreshFetch = vi.fn<typeof fetch>(async (input) => {
      if (String(input).endsWith('/boards/dd')) {
        return new Response(JSON.stringify({ ok: true, updated: 1 }), { status: 200 });
      }
      return new Response('Server busy', { status: 503 });
    });
    const failRefreshRes = await uploadBoardsDdAndRefreshPbn({
      workerUrl: 'https://worker.example.com',
      tdToken: 'td_token_432',
      tournamentId: 'club-432',
      ddResults: sampleDd,
      fetchImpl: failRefreshFetch,
    });
    expect(failRefreshRes.ok).toBe(true);
    expect(failRefreshRes.cacheInvalidated).toBe(true);
    expect(failRefreshRes.refreshedPbnText).toBeNull();
    expect(failRefreshRes.unauthorized).toBe(false);

    const unauthRefreshFetch = vi.fn<typeof fetch>(async (input) => {
      if (String(input).endsWith('/boards/dd')) {
        return new Response(JSON.stringify({ ok: true, updated: 1 }), { status: 200 });
      }
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 });
    });
    const unauthRefreshRes = await uploadBoardsDdAndRefreshPbn({
      workerUrl: 'https://worker.example.com',
      tdToken: 'td_token_432',
      tournamentId: 'club-432',
      ddResults: sampleDd,
      fetchImpl: unauthRefreshFetch,
    });
    expect(unauthRefreshRes.ok).toBe(true);
    expect(unauthRefreshRes.cacheInvalidated).toBe(true);
    expect(unauthRefreshRes.unauthorized).toBe(true);
  });

  it('3. verwijdert de losse netwerk-testknop en dode modal op het hoofdscherm maar behoudt de TD-knop in developer-modus', () => {
    setDevBiddingTraceEnabled(false);
    const regularHtml = renderToStaticMarkup(createElement<AppProps>(App, { initieleTab: 'spelen' }));
    expect(regularHtml).not.toContain('data-testid="network-test-toggle-btn"');
    expect(regularHtml).not.toContain('data-testid="network-panel"');
    expect(regularHtml).not.toContain('data-testid="footer-td-dashboard-btn"');

    setDevBiddingTraceEnabled(true);
    const devHtml = renderToStaticMarkup(createElement<AppProps>(App, { initieleTab: 'spelen' }));
    expect(devHtml).not.toContain('data-testid="network-test-toggle-btn"');
    expect(devHtml).not.toContain('Netwerk-test');
    expect(devHtml).not.toContain('data-testid="network-panel"');
    expect(devHtml).toContain('data-testid="footer-td-dashboard-btn"');
  });

  it('4. verduidelijkt per-paar PBN-labels in NL, EN en FR zonder markdown-asterisks', () => {
    const nlHtml = renderTd('nl');
    expect(nlHtml).toContain('data-testid="td-pair-pbn-hint"');
    expect(nlHtml).toContain('hand-records');
    expect(nlHtml).toContain('zonder gespeelde biedingen of kaarten');
    expect(nlHtml).not.toContain('**');

    const enHtml = renderTd('en');
    expect(enHtml).toContain('data-testid="td-pair-pbn-hint"');
    expect(enHtml).toContain('hand records');
    expect(enHtml).toContain('without played auctions or cards');
    expect(enHtml).not.toContain('**');

    const frHtml = renderTd('fr');
    expect(frHtml).toContain('data-testid="td-pair-pbn-hint"');
    expect(frHtml).toContain('sans enchères ni cartes jouées');
    expect(frHtml).not.toContain('**');

    expect(nlVertalingen.tdDashboard.paarPbnUitleg).toBeTruthy();
    expect(enVertalingen.tdDashboard?.paarPbnUitleg).toBeTruthy();
    expect(frVertalingen.tdDashboard?.paarPbnUitleg).toBeTruthy();
  });
});
