import { createElement } from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import {
  TdDashboard,
  buildBoardsDdUploadPayload,
  buildCreateTournamentPayload,
  computeDdResultsFromPbn,
  fetchTdExportPbn,
  generateBoardsAndRefresh,
  parseDdJsonImport,
  parsePbnBoardsForDd,
  parseTournamentBoardsResponse,
  parseTournamentsListResponse,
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

describe('Sessie 431 — TD-toegang, toernooi-modus, spellenbeheer, DD-analyse & PBN-exports', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('1. toont inlogscherm zonder geldig tdToken en bevat nergens X-Admin-Key in de frontend', () => {
    const loginHtml = renderWithLang(
      'nl',
      createElement(TdDashboard, {
        initialWorkerUrl: 'https://worker.example.com',
      })
    );
    expect(loginHtml).toContain('data-testid="td-login-screen"');
    expect(loginHtml).toContain('data-testid="td-login-form"');
    expect(loginHtml).not.toContain('X-Admin-Key');
    expect(loginHtml).not.toContain('td-admin-key-input');
  });

  it('2. buildCreateTournamentPayload en parseTournamentsListResponse ondersteunen mode (online / physical)', () => {
    expect(buildCreateTournamentPayload('club-1', 'Clubavond', 4, 'online')).toEqual({
      tournamentId: 'club-1',
      title: 'Clubavond',
      totalRounds: 4,
      mode: 'online',
    });
    expect(buildCreateTournamentPayload('club-2', 'Fysiek', 6, 'physical')).toEqual({
      tournamentId: 'club-2',
      title: 'Fysiek',
      totalRounds: 6,
      mode: 'physical',
    });

    const parsed = parseTournamentsListResponse({
      tournaments: [
        { tournamentId: 'club-1', title: 'Online Drive', mode: 'online', status: 'active' },
        { tournamentId: 'club-2', title: 'Zaal Drive', mode: 'physical', status: 'active' },
      ],
    });
    expect(parsed[0].mode).toBe('online');
    expect(parsed[1].mode).toBe('physical');
  });

  it('3. generateBoardsAndRefresh roept POST /boards/generate en GET /boards aan met Authorization Bearer header', async () => {
    const calls: Array<{ url: string; method: string; headers: Headers }> = [];
    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      calls.push({ url, method, headers: new Headers(init?.headers) });
      if (url.endsWith('/boards/generate')) {
        return new Response(JSON.stringify({ ok: true, generatedCount: 8 }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(
        JSON.stringify({
          boards: [
            { boardNo: 1, deal: 'N:AKQ.JT9.876.5432 ...' },
            { boardNo: 2, deal: 'E:...' },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });

    const result = await generateBoardsAndRefresh({
      workerUrl: 'https://worker.example.com',
      tdToken: 'td_secret_431',
      tournamentId: 'club-431',
      count: 2,
      fetchImpl: fetchMock,
    });

    expect(result.ok).toBe(true);
    expect(result.boardCount).toBe(2);
    expect(calls.map((c) => `${c.method} ${c.url}`)).toEqual([
      'POST https://worker.example.com/tournaments/club-431/boards/generate',
      'GET https://worker.example.com/tournaments/club-431/boards',
    ]);
    for (const c of calls) {
      expect(c.headers.get('Authorization')).toBe('Bearer td_secret_431');
      expect(c.headers.get('X-Admin-Key')).toBeNull();
      expect(c.url).not.toContain('td_secret_431');
    }
    expect(parseTournamentBoardsResponse({ count: 16 }).count).toBe(16);
  });

  it('4. fetchTdExportPbn, parsePbnBoardsForDd, computeDdResultsFromPbn en uploadBoardsDd werken end-to-end', async () => {
    const samplePbn = [
      '[Event "Test Drive"]',
      '[Board "1"]',
      '[Dealer "N"]',
      '[Vulnerable "None"]',
      '[Deal "N:AKQJT98765432... ..AKQJT98765432. ...AKQJT98765432"]',
      '',
    ].join('\n');

    const boards = parsePbnBoardsForDd(samplePbn);
    expect(boards).toHaveLength(1);
    expect(boards[0].boardNo).toBe(1);
    expect(boards[0].vulnerability).toBe('none');

    // Geldige volledige 52-kaart verdeling
    const validDeal =
      'N:AKQ2.AKQ2.AKQ.32 543.543.543.AKQJ 9876.9876.9876.4 JT.JT.JT2.T98765';
    const validPbn = [
      '[Board "1"]',
      '[Vulnerable "EW"]',
      `[Deal "${validDeal}"]`,
      '',
    ].join('\n');

    const ddResults = computeDdResultsFromPbn(validPbn);
    expect(ddResults).toHaveLength(1);
    expect(ddResults[0].boardNo).toBe(1);
    expect(ddResults[0].tricks.N.NT).toBeGreaterThanOrEqual(0);
    expect(ddResults[0].tricks.N.NT).toBeLessThanOrEqual(13);
    expect(typeof ddResults[0].parScoreNs).toBe('string');

    let capturedUploadBody: unknown = null;
    let capturedHeaders: Headers | undefined;
    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const url = String(input);
      capturedHeaders = new Headers(init?.headers);
      if (url.includes('/exports/session.pbn')) {
        return new Response(validPbn, {
          status: 200,
          headers: { 'Content-Type': 'application/x-chess-pbn' },
        });
      }
      if (url.endsWith('/boards/dd')) {
        capturedUploadBody = JSON.parse(String(init?.body ?? '{}'));
        return new Response(JSON.stringify({ ok: true, updated: 1 }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response('', { status: 404 });
    });

    const pbnRes = await fetchTdExportPbn({
      workerUrl: 'https://worker.example.com',
      path: '/tournaments/club-431/exports/session.pbn',
      tdToken: 'td_secret_431',
      fetchImpl: fetchMock,
    });
    expect(pbnRes.ok).toBe(true);
    expect(pbnRes.text).toContain('[Board "1"]');
    expect(capturedHeaders?.get('Authorization')).toBe('Bearer td_secret_431');
    expect(capturedHeaders?.get('X-Admin-Key')).toBeNull();

    const uploadRes = await uploadBoardsDd({
      workerUrl: 'https://worker.example.com',
      tdToken: 'td_secret_431',
      tournamentId: 'club-431',
      ddResults,
      fetchImpl: fetchMock,
    });
    expect(uploadRes.ok).toBe(true);
    const expectedPayload = buildBoardsDdUploadPayload(ddResults);
    expect(expectedPayload.results['1']).toBeDefined();
    expect(expectedPayload.results['1'].optimumResultTable).toMatchObject({
      NC: ddResults[0].tricks.N.C,
      ND: ddResults[0].tricks.N.D,
      NH: ddResults[0].tricks.N.H,
      NS: ddResults[0].tricks.N.S,
      NNT: ddResults[0].tricks.N.NT,
      WNT: ddResults[0].tricks.W.NT,
    });
    expect(Object.keys(expectedPayload.results['1'].optimumResultTable ?? {})).toHaveLength(20);
    expect(expectedPayload.results['1'].optimumScore).toBe(ddResults[0].parScoreNs);
    expect(expectedPayload.results['1'].engine).toBe('MyBridge-DD');
    expect(capturedUploadBody).toEqual(expectedPayload);
    expect(capturedHeaders?.get('Authorization')).toBe('Bearer td_secret_431');
    expect(capturedHeaders?.get('X-Admin-Key')).toBeNull();
  });

  it('4b. parseDdJsonImport ondersteunt zowel het Worker results-formaat als het legacy array/boards-formaat', () => {
    const workerFormat = JSON.stringify({
      results: {
        '1': {
          optimumResultTable: { NC: 9, NS: 10, NNT: 9 },
          optimumScore: '+420',
          engine: 'dds-test',
        },
        '2': {
          optimumScore: '0',
        },
      },
    });
    const parsedWorker = parseDdJsonImport(workerFormat);
    expect(parsedWorker).not.toBeNull();
    expect(parsedWorker).toHaveLength(2);
    const mappedWorker = buildBoardsDdUploadPayload(parsedWorker!);
    expect(mappedWorker).toEqual({
      results: {
        '1': {
          optimumResultTable: { NC: 9, NS: 10, NNT: 9 },
          optimumScore: '+420',
          engine: 'dds-test',
        },
        '2': {
          optimumScore: '0',
          engine: 'MyBridge-DD',
        },
      },
    });

    const legacyArray = JSON.stringify([
      {
        boardNo: 3,
        tricks: {
          N: { C: 6, D: 7, H: 8, S: 9, NT: 8 },
          E: { C: 7, D: 6, H: 5, S: 4, NT: 5 },
          S: { C: 6, D: 7, H: 8, S: 9, NT: 8 },
          W: { C: 7, D: 6, H: 5, S: 4, NT: 5 },
        },
        parScoreNs: '+140',
      },
    ]);
    const parsedLegacy = parseDdJsonImport(legacyArray);
    expect(parsedLegacy).toHaveLength(1);
    const mappedLegacy = buildBoardsDdUploadPayload(parsedLegacy!);
    expect(mappedLegacy.results['3'].optimumResultTable?.NS).toBe(9);
    expect(mappedLegacy.results['3'].optimumScore).toBe('+140');
    expect(mappedLegacy.results['3'].engine).toBe('MyBridge-DD');

    const legacyWrapped = JSON.stringify({ boards: JSON.parse(legacyArray) });
    expect(parseDdJsonImport(legacyWrapped)).toHaveLength(1);

    // Ongeldige invoer wordt netjes geweigerd
    expect(parseDdJsonImport('{invalid')).toBeNull();
    expect(parseDdJsonImport(JSON.stringify({ results: {} }))).toBeNull();
    expect(parseDdJsonImport(JSON.stringify({ results: { abc: { optimumScore: '0' } } }))).toBeNull();
    expect(parseDdJsonImport(JSON.stringify({ results: { '1': {} } }))).toBeNull();
    expect(parseDdJsonImport(JSON.stringify({ results: { '1': { optimumResultTable: { NC: 14 } } } }))).toBeNull();
  });

  it('5. TdDashboard rendert na login uitlogknop, ownerTdId, mode-selectie, spellen genereren, DD-analyse en PBN-downloadknoppen', () => {
    const html = renderWithLang(
      'nl',
      createElement(TdDashboard, {
        initialWorkerUrl: 'https://worker.example.com',
        initialTournamentId: 'club-431',
        initialTdToken: 'td_secret_431',
        initialTdSession: { tdToken: 'td_secret_431', tdId: 'td_anna', email: 'anna@club.nl' },
        initialStatus: {
          title: 'Zaterdagdrive',
          status: 'active',
          mode: 'online',
          ownerTdId: 'td_anna',
          currentRound: 1,
          totalRounds: 4,
          tableCount: 3,
        },
        initialPairs: [
          { pairKey: 'P-1', player1: 'Alice', player2: 'Bob' },
        ],
        initialBoardCount: 8,
        initialDdCount: 8,
      })
    );

    // Ingelogde sessie & geen X-Admin-Key
    expect(html).toContain('data-testid="td-logout-btn"');
    expect(html).toContain('data-testid="td-status-owner"');
    expect(html).toContain('td_anna');
    expect(html).not.toContain('td-access-panel');
    expect(html).not.toContain('td-admin-key-input');
    expect(html).not.toContain('X-Admin-Key');
    expect(html).not.toContain('td_secret_431');

    // Mode keuze & weergave
    expect(html).toContain('data-testid="td-create-tournament-mode-select"');
    expect(html).toContain('data-testid="td-status-mode"');
    expect(html).toContain('online');

    // Spellen genereren & teller
    expect(html).toContain('data-testid="td-generate-boards-btn"');
    expect(html).toContain('data-testid="td-load-boards-btn"');
    expect(html).toContain('data-testid="td-boards-count"');

    // DD-analyse & PBN-exports
    expect(html).toContain('data-testid="td-analysis-exports-section"');
    expect(html).toContain('data-testid="td-fetch-session-pbn-btn"');
    expect(html).toContain('data-testid="td-compute-dd-btn"');
    expect(html).toContain('data-testid="td-upload-dd-btn"');
    expect(html).toContain('data-testid="td-download-session-pbn-btn"');
    expect(html).toContain('data-testid="td-download-pair-pbn-P-1"');

    // Bestaande kernknoppen blijven behouden
    expect(html).toContain('data-testid="td-pause-all-btn"');
    expect(html).toContain('data-testid="td-resume-all-btn"');
    expect(html).toContain('data-testid="td-finish-tournament-btn"');
    expect(html).toContain('data-testid="td-save-pairs-btn"');
  });

  it('6. Volledige NL/EN/FR sleutelpariteit voor alle nieuwe Sessie 431 sleutels', () => {
    const keys = [
      'tdToegangTitel',
      'sleutelTonenAria',
      'sleutelVerbergenAria',
      'sleutelWissenKnop',
      'sleutelGewistMelding',
      'testVerbindingKnop',
      'verbindingOkMelding',
      'verbinding401Melding',
      'modusLabel',
      'modusOnlineLabel',
      'modusPhysicalLabel',
      'spellenGenererenKnop',
      'spellenVerversenKnop',
      'spellenAantalLabel',
      'spellenGegenereerdMelding',
      'spellenGeladenMelding',
      'analyseExportsTitel',
      'analyseExportsUitleg',
      'haalSessiePbnKnop',
      'berekenDdKnop',
      'uploadDdKnop',
      'downloadSessiePbnKnop',
      'downloadPaarPbnKnop',
      'ddBerekendMelding',
      'ddGeuploadMelding',
      'ddJsonInvoerSamenvatting',
      'ddJsonInvoerKnop',
      'pbnOpgehaaldMelding',
      'foutGeenPbn',
      'foutGeenDd',
      'foutDdJsonOngeldig',
    ] as const;

    for (const key of keys) {
      expect(nlVertalingen.tdDashboard[key]).toBeTruthy();
      expect(enVertalingen.tdDashboard?.[key]).toBeTruthy();
      expect(frVertalingen.tdDashboard?.[key]).toBeTruthy();
    }
  });
});
