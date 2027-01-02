import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import {
  clearOnlineBoardDdCache,
  ensureOnlineBoardsDdResultsAsync,
  enrichOnlinePbnWithDdResults,
  extractDdResultsFromPbn,
  getCachedOnlineBoardDd,
  type OnlineBoardDdMatrix,
} from '../src/utils/onlineBoardDd';
import {
  formatOnlineBoardsToPbn,
  parseOnlinePbnBoards,
  saveOnlineTournamentBoards,
  fetchOnlineTournamentDetail,
} from '../src/network/onlineTournamentClient';
import { TdOnlineTournamentPanel } from '../src/components/TdOnlineTournamentPanel';
import { Kleur } from '../src/types/cards';
import type { DoubleDummyResultaat } from '../src/types/double-dummy';

const SAMPLE_DEAL_1 = 'N:AKQJ.T98.765.432 9876.AKQ.JT9.876 5432.765.AKQ.AKQ T.J432.8432.JT95';
const SAMPLE_DEAL_2 = 'N:T.J432.8432.JT95 AKQJ.T98.765.432 9876.AKQ.JT9.876 5432.765.AKQ.AKQ';

const SAMPLE_MATRIX_1: OnlineBoardDdMatrix = {
  N: { C: 9, D: 8, H: 7, S: 10, NT: 9 },
  E: { C: 4, D: 5, H: 6, S: 3, NT: 4 },
  S: { C: 9, D: 8, H: 7, S: 10, NT: 9 },
  W: { C: 4, D: 5, H: 6, S: 3, NT: 4 },
};

function matrixToDoubleDummyResultaat(m: OnlineBoardDdMatrix): DoubleDummyResultaat {
  const seat = (s: 'N' | 'E' | 'S' | 'W') => ({
    [Kleur.Klaveren]: m[s].C,
    [Kleur.Ruiten]: m[s].D,
    [Kleur.Harten]: m[s].H,
    [Kleur.Schoppen]: m[s].S,
    sans_atout: m[s].NT,
  });
  return {
    slagen: {
      north: seat('N'),
      east: seat('E'),
      south: seat('S'),
      west: seat('W'),
    },
  };
}

const CUSTOM_PBN_WITH_DD = [
  '[Event "Clubdrive DD Test"]',
  '[Board "1"]',
  '[Dealer "N"]',
  '[Vulnerable "None"]',
  `[Deal "${SAMPLE_DEAL_1}"]`,
  '[OptimumScore "NS 420"]',
  '[OptimumResultTable "Declarer;Denomination;Result"]',
  'N  C  9',
  'N  D  8',
  'N  H  7',
  'N  S 10',
  'N NT  9',
  'E  C  4',
  'E  D  5',
  'E  H  6',
  'E  S  3',
  'E NT  4',
  'S  C  9',
  'S  D  8',
  'S  H  7',
  'S  S 10',
  'S NT  9',
  'W  C  4',
  'W  D  5',
  'W  H  6',
  'W  S  3',
  'W NT  4',
].join('\n');

describe('Sessie 475 — Frontend DD-berekening, cache, PBN round-trip & PUT /boards', () => {
  beforeEach(() => {
    clearOnlineBoardDdCache();
    stelActieveTaalIn('nl');
  });

  it('1. berekent ontbrekende DD-resultaten asynchroon (matrix, optimumScore, optimumResultTable) en cached ze', async () => {
    let computeCalls = 0;
    const boards = [
      { boardNo: 1, dealer: 'N' as const, vulnerable: 'None' as const, deal: SAMPLE_DEAL_1 },
      { boardNo: 2, dealer: 'E' as const, vulnerable: 'NS' as const, deal: SAMPLE_DEAL_2 },
    ];

    const first = await ensureOnlineBoardsDdResultsAsync(boards, {
      computeMatrix: async () => {
        computeCalls += 1;
        return {
          matrix: matrixToDoubleDummyResultaat(SAMPLE_MATRIX_1),
          bron: 'wasm-worker',
        };
      },
    });

    expect(computeCalls).toBe(2);
    expect(first.computedCount).toBe(2);
    expect(first.ddResults['1']).toBeDefined();
    expect(first.ddResults['1'].matrix).toEqual(SAMPLE_MATRIX_1);
    expect(first.ddResults['1'].optimumResultTable).toMatchObject({
      NC: 9,
      NS: 10,
      NNT: 9,
      EC: 4,
      WNT: 4,
    });
    expect(Object.keys(first.ddResults['1'].optimumResultTable ?? {})).toHaveLength(20);
    expect(first.ddResults['1'].optimumScore).toMatch(/^(NS|EW)\s+[+-]?\d+$/);

    // Cache hit bij tweede aanroep zonder herberekening
    const cached1 = getCachedOnlineBoardDd(SAMPLE_DEAL_1, 'None');
    expect(cached1?.optimumScore).toBe(first.ddResults['1'].optimumScore);

    const second = await ensureOnlineBoardsDdResultsAsync(boards, {
      computeMatrix: async () => {
        computeCalls += 1;
        return {
          matrix: matrixToDoubleDummyResultaat(SAMPLE_MATRIX_1),
          bron: 'wasm-worker',
        };
      },
    });

    expect(computeCalls).toBe(2);
    expect(second.cachedCount).toBe(2);
    expect(second.computedCount).toBe(0);
    expect(second.ddResults['1'].optimumResultTable).toEqual(
      first.ddResults['1'].optimumResultTable
    );
  });

  it('2. schrijft [OptimumScore] en [OptimumResultTable "Declarer;Denomination;Result"] in pbnText en leest ze bij import weer in', () => {
    const baseBoards = [
      { boardNo: 1, dealer: 'N' as const, vulnerable: 'None' as const, deal: SAMPLE_DEAL_1 },
    ];
    const ddMap = {
      '1': {
        matrix: SAMPLE_MATRIX_1,
        optimumScore: 'NS 420',
        optimumResultTable: {
          NC: 9, ND: 8, NH: 7, NS: 10, NNT: 9,
          EC: 4, ED: 5, EH: 6, ES: 3, ENT: 4,
          SC: 9, SD: 8, SH: 7, SS: 10, SNT: 9,
          WC: 4, WD: 5, WH: 6, WS: 3, WNT: 4,
        },
      },
    };

    const pbn = formatOnlineBoardsToPbn(baseBoards, ddMap);
    expect(pbn).toContain('[OptimumScore "NS 420"]');
    expect(pbn).toContain('[OptimumResultTable "Declarer;Denomination;Result"]');
    expect(pbn).toContain('N  S 10');
    expect(pbn).toContain('W NT  4');

    // Round-trip via extract & parseOnlinePbnBoards
    const extracted = extractDdResultsFromPbn(pbn);
    expect(extracted['1']?.optimumScore).toBe('NS 420');
    expect(extracted['1']?.optimumResultTable?.NS).toBe(10);
    expect(extracted['1']?.matrix).toEqual(SAMPLE_MATRIX_1);

    const parsed = parseOnlinePbnBoards(pbn);
    expect(parsed).toHaveLength(1);
    expect(parsed[0].dd).toMatchObject({
      optimumScore: 'NS 420',
      optimumResultTable: ddMap['1'].optimumResultTable,
    });

    // Idempotent enrichment behoudt eigen tags zoals [Event "..."]
    const enrichedTwice = enrichOnlinePbnWithDdResults(
      enrichOnlinePbnWithDdResults(CUSTOM_PBN_WITH_DD, ddMap),
      ddMap
    );
    expect(enrichedTwice).toContain('[Event "Clubdrive DD Test"]');
    expect(enrichedTwice.match(/\[OptimumScore\b/g)).toHaveLength(1);
    expect(enrichedTwice.match(/\[OptimumResultTable\b/g)).toHaveLength(1);
  });

  it('3. hergebruikt geïmporteerde DD-data uit eigen pbnText zonder overschrijven en stuurt ddResults mee bij PUT /boards', async () => {
    let computeCalls = 0;
    const boards = parseOnlinePbnBoards(CUSTOM_PBN_WITH_DD);
    const ddRes = await ensureOnlineBoardsDdResultsAsync(boards, {
      pbnText: CUSTOM_PBN_WITH_DD,
      computeMatrix: async () => {
        computeCalls += 1;
        return {
          matrix: matrixToDoubleDummyResultaat(SAMPLE_MATRIX_1),
          bron: 'wasm-worker',
        };
      },
    });

    expect(computeCalls).toBe(0);
    expect(ddRes.importedCount).toBe(1);
    expect(ddRes.ddResults['1'].optimumScore).toBe('NS 420');

    let capturedBody: Record<string, unknown> = {};
    const mockFetch: typeof fetch = async (_input, init) => {
      capturedBody = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
      return new Response(
        JSON.stringify({
          ok: true,
          boards: {
            source: 'PBN_IMPORT',
            count: 1,
            pbnText: String(capturedBody.pbnText ?? ''),
            ddResults: capturedBody.ddResults,
            updatedAt: '2026-12-31T10:00:00.000Z',
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    };

    const enrichedPbn = enrichOnlinePbnWithDdResults(CUSTOM_PBN_WITH_DD, ddRes.ddResults);
    const saved = await saveOnlineTournamentBoards(
      't-475',
      {
        mode: 'pbn',
        pbn: enrichedPbn,
        ddResults: ddRes.ddResults,
      },
      'td-tok-475',
      { workerUrl: 'https://worker.test', fetchImpl: mockFetch }
    );

    expect(capturedBody.pbnText).toContain('[OptimumScore "NS 420"]');
    expect(capturedBody.pbnText).toContain('[OptimumResultTable "Declarer;Denomination;Result"]');
    expect((capturedBody.ddResults as Record<string, { optimumScore?: string }>)['1'].optimumScore).toBe('NS 420');
    expect(saved.storedBoards?.ddResults).toEqual(ddRes.ddResults);
  });

  it('4. behoudt na een refresh zowel de UI-weergave als de geëxporteerde PBN met OptimumScore en OptimumResultTable', async () => {
    const mockFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          id: 't-475-refresh',
          title: 'DD Refresh Drive',
          format: 'MP',
          rounds: 1,
          boardsPerRound: 1,
          status: 'CLOSED',
          role: 'td',
          boards: {
            source: 'PBN_IMPORT',
            count: 1,
            pbnText: CUSTOM_PBN_WITH_DD,
            updatedAt: '2026-12-31T10:05:00.000Z',
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );

    // Refresh via GET /tournaments/:id (zelfs als de backend alleen pbnText terugstuurt)
    const detailAfterRefresh = await fetchOnlineTournamentDetail('t-475-refresh', {
      workerUrl: 'https://worker.test',
      tdToken: 'td-tok-475',
      fetchImpl: mockFetch,
    });

    expect(detailAfterRefresh.storedBoards?.pbnText).toContain('[OptimumScore "NS 420"]');
    expect(detailAfterRefresh.storedBoards?.pbnText).toContain(
      '[OptimumResultTable "Declarer;Denomination;Result"]'
    );

    const html = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <TdOnlineTournamentPanel
          tournamentId="t-475-refresh"
          tdToken="td-tok-475"
          workerUrl="https://worker.test"
          initialDetail={detailAfterRefresh}
          initialStep={3}
        />
      </I18nProvider>
    );

    expect(html).toContain('data-testid="td-step3-download-pbn-btn"');
    expect(html).toContain('data-testid="td-dd-analysis-panel"');
    expect(html).toContain('NS 420');
    expect(html).toContain('data-testid="td-dd-board-matrix-1"');
  });
});
