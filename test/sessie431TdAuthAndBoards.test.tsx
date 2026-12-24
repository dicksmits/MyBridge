import { createElement } from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import {
  TdDashboard,
  fetchTdExportPbn,
  formatLocalizedCardLegend,
  formatLocalizedPbnHand,
  generateBoardsAndRefresh,
  parseTournamentBoardsResponse,
  parseTournamentsListResponse,
  tdAdminRequest,
  tdLoginRequest,
  tdLogoutRequest,
  uploadBoardsDd,
} from '../src/components/TdDashboard';

function renderWithLang(
  lang: 'nl' | 'en' | 'fr',
  element: ReturnType<typeof createElement>
): string {
  stelActieveTaalIn(lang);
  try {
    return renderToStaticMarkup(createElement(I18nProvider, { initieleTaal: lang }, element));
  } finally {
    stelActieveTaalIn('nl');
  }
}

describe('Sessie 431 vervolg — TD-login (Bearer tdToken), geen X-Admin-Key, ownerTdId, verificationHash & meertalige kaarten', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('1. tdLoginRequest en tdLogoutRequest werken via POST /td/login en POST /td/logout zonder X-Admin-Key', async () => {
    const calls: Array<{ url: string; method: string; headers: Headers; body: string }> = [];
    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      const headers = new Headers(init?.headers);
      calls.push({ url, method, headers, body: String(init?.body ?? '') });
      if (url.endsWith('/td/login')) {
        return new Response(
          JSON.stringify({
            tdToken: 'td_live_token_abc',
            tdId: 'td_01',
            email: 'td@club.nl',
            displayName: 'Hoofdleider',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.endsWith('/td/logout')) {
        return new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response('', { status: 404 });
    });

    const loginRes = await tdLoginRequest({
      workerUrl: 'https://worker.example.com/',
      email: 'td@club.nl',
      password: 'geheim-wachtwoord',
      fetchImpl: fetchMock,
    });
    expect(loginRes.ok).toBe(true);
    expect(loginRes.session?.tdToken).toBe('td_live_token_abc');
    expect(loginRes.session?.tdId).toBe('td_01');
    expect(loginRes.session?.email).toBe('td@club.nl');
    expect(calls[0].method).toBe('POST');
    expect(calls[0].url).toBe('https://worker.example.com/td/login');
    expect(calls[0].headers.has('X-Admin-Key')).toBe(false);
    expect(JSON.parse(calls[0].body)).toEqual({
      email: 'td@club.nl',
      password: 'geheim-wachtwoord',
    });

    const logoutRes = await tdLogoutRequest({
      workerUrl: 'https://worker.example.com',
      tdToken: 'td_live_token_abc',
      fetchImpl: fetchMock,
    });
    expect(logoutRes.ok).toBe(true);
    expect(calls[1].method).toBe('POST');
    expect(calls[1].url).toBe('https://worker.example.com/td/logout');
    expect(calls[1].headers.get('Authorization')).toBe('Bearer td_live_token_abc');
    expect(calls[1].headers.has('X-Admin-Key')).toBe(false);
  });

  it('2. alle TD-aanroepen sturen Authorization: Bearer <tdToken> en nooit X-Admin-Key', async () => {
    const calls: Array<{ url: string; headers: Headers }> = [];
    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      calls.push({ url: String(input), headers: new Headers(init?.headers) });
      if (String(input).endsWith('/exports/session.pbn')) {
        return new Response('[Board "1"]\n', { status: 200 });
      }
      return new Response(JSON.stringify({ ok: true, boards: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    await tdAdminRequest({
      workerUrl: 'https://worker.example.com',
      path: '/tournaments',
      method: 'GET',
      tdToken: 'td_bearer_431',
      fetchImpl: fetchMock,
    });
    await generateBoardsAndRefresh({
      workerUrl: 'https://worker.example.com',
      tdToken: 'td_bearer_431',
      tournamentId: 'club-431',
      count: 4,
      fetchImpl: fetchMock,
    });
    await fetchTdExportPbn({
      workerUrl: 'https://worker.example.com',
      path: '/tournaments/club-431/exports/session.pbn',
      tdToken: 'td_bearer_431',
      fetchImpl: fetchMock,
    });
    await uploadBoardsDd({
      workerUrl: 'https://worker.example.com',
      tdToken: 'td_bearer_431',
      tournamentId: 'club-431',
      ddResults: [],
      fetchImpl: fetchMock,
    });

    expect(calls.length).toBe(5);
    for (const c of calls) {
      expect(c.headers.get('Authorization')).toBe('Bearer td_bearer_431');
      expect(c.headers.has('X-Admin-Key')).toBe(false);
      expect(c.url).not.toContain('td_bearer_431');
    }
  });

  it('3. parset ownerTdId, verificationHash en audit-info uit toernooi- en bordenrespons', () => {
    const tournaments = parseTournamentsListResponse({
      tournaments: [
        {
          tournamentId: 'club-431',
          title: 'Zaterdagdrive',
          mode: 'online',
          status: 'active',
          ownerTdId: 'td_anna',
        },
      ],
    });
    expect(tournaments[0].ownerTdId).toBe('td_anna');

    const boardsRes = parseTournamentBoardsResponse({
      count: 1,
      boards: [
        {
          boardNo: 1,
          dealer: 'N',
          vulnerability: 'None',
          deal: 'N:AKQJ.T98.765.432 54.AKQJ.T98.7654 ...',
          verificationHash: 'sha256:abcdef123456',
          generatedAt: '2026-12-23T12:00:00Z',
          generatedBy: 'td_anna',
          hasDd: true,
          parScoreNs: '+420',
        },
      ],
    });
    expect(boardsRes.boards[0].verificationHash).toBe('sha256:abcdef123456');
    expect(boardsRes.boards[0].generatedBy).toBe('td_anna');
    expect(boardsRes.boards[0].generatedAt).toBe('2026-12-23T12:00:00Z');
    expect(boardsRes.boards[0].hasDd).toBe(true);
    expect(boardsRes.boards[0].parScoreNs).toBe('+420');
  });

  it('4. toont inlogscherm zonder tdToken en volledig dashboard met Uitloggen, ownerTdId en bord-hash met tdToken', () => {
    const loginHtml = renderWithLang(
      'nl',
      createElement(TdDashboard, {
        initialWorkerUrl: 'https://worker.example.com',
      })
    );
    expect(loginHtml).toContain('data-testid="td-login-screen"');
    expect(loginHtml).toContain('data-testid="td-login-form"');
    expect(loginHtml).toContain('data-testid="td-login-email-input"');
    expect(loginHtml).toContain('data-testid="td-login-password-input"');
    expect(loginHtml).toContain('data-testid="td-login-submit-btn"');
    expect(loginHtml).not.toContain('X-Admin-Key');
    expect(loginHtml).not.toContain('td-admin-key-input');

    const authedHtml = renderWithLang(
      'nl',
      createElement(TdDashboard, {
        initialWorkerUrl: 'https://worker.example.com',
        initialTournamentId: 'club-431',
        initialTdToken: 'td_session_xyz',
        initialTdSession: {
          tdToken: 'td_session_xyz',
          tdId: 'td_anna',
          email: 'anna@club.nl',
        },
        initialStatus: {
          title: 'Zaterdagdrive',
          status: 'active',
          mode: 'online',
          ownerTdId: 'td_anna',
          currentRound: 1,
          totalRounds: 4,
          tableCount: 2,
        },
        initialBoards: [
          {
            boardNo: 1,
            dealer: 'N',
            vulnerability: 'None',
            deal: 'N:AKQJ.T98.765.432 543.AKQJ.T98.765 987.543.AKQJ.T98 T62.762.432.AKQJ',
            verificationHash: 'sha256:99887766',
            generatedBy: 'td_anna',
            generatedAt: '2026-12-23T12:00:00Z',
          },
        ],
        initialPairs: [{ pairKey: 'P-1', player1: 'Alice', player2: 'Bob' }],
      })
    );
    expect(authedHtml).toContain('data-testid="td-logout-btn"');
    expect(authedHtml).toContain('anna@club.nl');
    expect(authedHtml).toContain('data-testid="td-status-owner"');
    expect(authedHtml).toContain('td_anna');
    expect(authedHtml).toContain('data-testid="td-boards-list"');
    expect(authedHtml).toContain('data-testid="td-board-hash-1"');
    expect(authedHtml).toContain('sha256:99887766');
    expect(authedHtml).toContain('Heer');
    expect(authedHtml).toContain('Vrouw');
    expect(authedHtml).toContain('Boer');
    expect(authedHtml).toContain('♠');
    expect(authedHtml).toContain('♥');
    expect(authedHtml).toContain('♦');
    expect(authedHtml).toContain('♣');
    expect(authedHtml).not.toContain('X-Admin-Key');
    expect(authedHtml).not.toContain('td_session_xyz');
  });

  it('5. formatteert kaartnamen en symbolen correct in NL, EN en FR', () => {
    expect(formatLocalizedCardLegend('nl')).toContain('Heer');
    expect(formatLocalizedCardLegend('nl')).toContain('Vrouw');
    expect(formatLocalizedCardLegend('nl')).toContain('Boer');
    expect(formatLocalizedCardLegend('en')).toContain('King');
    expect(formatLocalizedCardLegend('en')).toContain('Queen');
    expect(formatLocalizedCardLegend('en')).toContain('Jack');
    expect(formatLocalizedCardLegend('fr')).toContain('Roi');
    expect(formatLocalizedCardLegend('fr')).toContain('Dame');
    expect(formatLocalizedCardLegend('fr')).toContain('Valet');

    expect(formatLocalizedPbnHand('AKQJ.T9.87.65', 'nl')).toBe('♠ AHVB · ♥ 109 · ♦ 87 · ♣ 65');
    expect(formatLocalizedPbnHand('AKQJ.T9.87.65', 'en')).toBe('♠ AKQJ · ♥ 109 · ♦ 87 · ♣ 65');
    expect(formatLocalizedPbnHand('AKQJ.T9.87.65', 'fr')).toBe('♠ ARDV · ♥ 109 · ♦ 87 · ♣ 65');
  });

  it('6. volledige NL/EN/FR sleutelpariteit voor alle nieuwe TD-login en bordaudit sleutels', () => {
    const keys = [
      'loginTitel',
      'loginUitleg',
      'emailLabel',
      'wachtwoordLabel',
      'wachtwoordTonenAria',
      'wachtwoordVerbergenAria',
      'inloggenKnop',
      'uitloggenKnop',
      'ingelogdAlsLabel',
      'uitgelogdMelding',
      'sessieVerlopen401Melding',
      'foutLoginVeldenOntbreken',
      'foutLoginMislukt',
      'foutTokenOntbreekt',
      'eigenaarLabel',
      'spellenOverzichtTitel',
      'verificatieHashLabel',
      'auditGegenereerdDoorLabel',
      'auditTijdstipLabel',
      'auditDdStatusLabel',
    ] as const;
    for (const key of keys) {
      expect(nlVertalingen.tdDashboard[key]).toBeTruthy();
      expect(enVertalingen.tdDashboard?.[key]).toBeTruthy();
      expect(frVertalingen.tdDashboard?.[key]).toBeTruthy();
    }
  });
});
