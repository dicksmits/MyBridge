import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import {
  fetchCasualTableSummary,
  type CasualTableSummary,
} from '../src/network/casualTableClient';
import { createInitialLiveTableState } from '../src/network/liveTableState';
import { LiveBridgeTable } from '../src/network/LiveBridgeTable';

const SAMPLE_SUMMARY: CasualTableSummary = {
  tableId: 't-449',
  pbnLabel: 'Clubzitting Dinsdag',
  totalBoardsPlayed: 3,
  totalNsScore: 370,
  boards: [
    {
      boardNo: 1,
      dealer: 'N',
      vulnerable: 'none',
      contract: null,
      declarer: null,
      tricksWon: { NS: 0, EW: 0 },
      result: 'Rondpas',
      nsScore: 0,
      finishedAt: 1700000000000,
    },
    {
      boardNo: 2,
      dealer: 'O',
      vulnerable: 'NS',
      contract: '4♠',
      declarer: 'Z',
      tricksWon: { NS: 10, EW: 3 },
      result: '=',
      nsScore: 420,
      finishedAt: 1700000060000,
    },
    {
      boardNo: 3,
      dealer: 'Z',
      vulnerable: 'EW',
      contract: '3♥',
      declarer: 'W',
      tricksWon: { NS: 5, EW: 8 },
      result: '-1',
      nsScore: -50,
      finishedAt: 1700000120000,
      pbnBoardResult: {
        boardNo: 3,
        originalOrientation: 'EW',
        originalContract: '3♥',
        originalDeclarer: 'W',
        originalResult: '-1',
        originalScore: -50,
      },
    },
  ],
};

describe('Sessie 449 — Sessieoverzicht-modal voor casual netwerktafels', () => {
  it('heeft volledige NL/EN/FR vertalingen voor alle overzichtslabels', () => {
    for (const dict of [nlVertalingen, enVertalingen, frVertalingen]) {
      const lt = dict.liveTable!;
      expect(lt.overzichtKnop).toBeTruthy();
      expect(lt.overzichtTitel).toBeTruthy();
      expect(lt.overzichtBordKolom).toBeTruthy();
      expect(lt.overzichtContractKolom).toBeTruthy();
      expect(lt.overzichtDoorKolom).toBeTruthy();
      expect(lt.overzichtResultaatKolom).toBeTruthy();
      expect(lt.overzichtScoreNsKolom).toBeTruthy();
      expect(lt.overzichtClubzittingKolom).toBeTruthy();
      expect(lt.overzichtTotaalLabel).toBeTruthy();
      expect(lt.overzichtGeenBorden).toBeTruthy();
    }
    expect(nlVertalingen.liveTable!.overzichtKnop).toBe('Overzicht');
    expect(nlVertalingen.liveTable!.overzichtScoreNsKolom).toBe('Score (NZ)');
    expect(nlVertalingen.liveTable!.overzichtGeenBorden).toBe('Nog geen afgeronde borden');
  });

  it('haalt GET /tables/:tableId/summary op met X-Seat-Token en normaliseert borden', async () => {
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      expect(url).toBe('https://worker.example.com/tables/t-449/summary');
      expect(init?.method).toBe('GET');
      const headers = init?.headers as Record<string, string>;
      expect(headers['X-Seat-Token']).toBe('tok-spec');
      return new Response(JSON.stringify({ ok: true, ...SAMPLE_SUMMARY }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    const res = await fetchCasualTableSummary('t-449', 'tok-spec', {
      workerUrl: 'https://worker.example.com',
      fetchImpl: fetchMock as typeof fetch,
    });

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.summary.tableId).toBe('t-449');
      expect(res.summary.pbnLabel).toBe('Clubzitting Dinsdag');
      expect(res.summary.totalBoardsPlayed).toBe(3);
      expect(res.summary.totalNsScore).toBe(370);
      expect(res.summary.boards).toHaveLength(3);
      expect(res.summary.boards[0].contract).toBeNull();
      expect(res.summary.boards[2].pbnBoardResult?.originalScore).toBe(-50);
    }
  });

  it('toont Overzicht-knop voor spelers en spec op casual tafels, verborgen op toernooitafels', () => {
    try {
      stelActieveTaalIn('nl');
      const casualBase = {
        ...createInitialLiveTableState('t-449'),
        phase: 'PLAYING' as const,
        managedByTournament: false,
      };

      const playerHtml = renderToStaticMarkup(
        createElement(
          I18nProvider,
          { initieleTaal: 'nl' },
          createElement(LiveBridgeTable, {
            initialUrlHash: '#server=https://worker.example.com&table=t-449&token=tok-n&role=N',
            initialConnectionStatus: 'open',
            initialState: { ...casualBase, role: 'N' },
          })
        )
      );
      expect(playerHtml).toContain('data-testid="live-summary-btn"');

      const specHtml = renderToStaticMarkup(
        createElement(
          I18nProvider,
          { initieleTaal: 'nl' },
          createElement(LiveBridgeTable, {
            initialUrlHash: '#server=https://worker.example.com&table=t-449&token=tok-spec&role=spec',
            initialConnectionStatus: 'open',
            initialState: { ...casualBase, role: 'spec' },
          })
        )
      );
      expect(specHtml).toContain('data-testid="live-summary-btn"');

      const tournamentHtml = renderToStaticMarkup(
        createElement(
          I18nProvider,
          { initieleTaal: 'nl' },
          createElement(LiveBridgeTable, {
            initialUrlHash: '#server=https://worker.example.com&table=t-449&token=tok-n&role=N&tournament=tr-1',
            initialConnectionStatus: 'open',
            initialState: { ...casualBase, role: 'N', managedByTournament: true },
          })
        )
      );
      expect(tournamentHtml).not.toContain('data-testid="live-summary-btn"');
    } finally {
      stelActieveTaalIn('nl');
    }
  });

  it('rendert rondpas, gewoon bord en PBN-bord met Clubzitting-kolom en lege staat', () => {
    try {
      stelActieveTaalIn('nl');
      const baseState = {
        ...createInitialLiveTableState('t-449'),
        role: 'N' as const,
        phase: 'PLAYING' as const,
        managedByTournament: false,
      };

      // Met 3 borden inclusief pbnBoardResult -> Clubzitting-kolom zichtbaar
      const fullHtml = renderToStaticMarkup(
        createElement(
          I18nProvider,
          { initieleTaal: 'nl' },
          createElement(LiveBridgeTable, {
            initialUrlHash: '#server=https://worker.example.com&table=t-449&token=tok-n&role=N',
            initialConnectionStatus: 'open',
            initialState: baseState,
            initialSummaryOpen: true,
            initialSummaryData: SAMPLE_SUMMARY,
          })
        )
      );
      expect(fullHtml).toContain('data-testid="live-summary-modal"');
      expect(fullHtml).toContain('Clubzitting Dinsdag');
      expect(fullHtml).toContain('+370');
      expect(fullHtml).toContain('Rondpas');
      expect(fullHtml).toContain('4♠');
      expect(fullHtml).toContain('+420');
      expect(fullHtml).toContain('Clubzitting');
      expect(fullHtml).toContain('3♥ door W, -1 (-50) (oorspr. OW)');
      expect(fullHtml).toContain('Totaal');

      // Zonder pbnBoardResult -> Clubzitting-kolom verborgen
      const plainSummary: CasualTableSummary = {
        tableId: 't-449',
        totalBoardsPlayed: 1,
        totalNsScore: 420,
        boards: [SAMPLE_SUMMARY.boards[1]],
      };
      const plainHtml = renderToStaticMarkup(
        createElement(
          I18nProvider,
          { initieleTaal: 'nl' },
          createElement(LiveBridgeTable, {
            initialUrlHash: '#server=https://worker.example.com&table=t-449&token=tok-n&role=N',
            initialConnectionStatus: 'open',
            initialState: baseState,
            initialSummaryOpen: true,
            initialSummaryData: plainSummary,
          })
        )
      );
      expect(plainHtml).not.toContain('data-testid="live-summary-col-pbn"');

      // Lege staat
      const emptyHtml = renderToStaticMarkup(
        createElement(
          I18nProvider,
          { initieleTaal: 'nl' },
          createElement(LiveBridgeTable, {
            initialUrlHash: '#server=https://worker.example.com&table=t-449&token=tok-n&role=N',
            initialConnectionStatus: 'open',
            initialState: baseState,
            initialSummaryOpen: true,
            initialSummaryData: {
              tableId: 't-449',
              totalBoardsPlayed: 0,
              totalNsScore: 0,
              boards: [],
            },
          })
        )
      );
      expect(emptyHtml).toContain('Nog geen afgeronde borden');
    } finally {
      stelActieveTaalIn('nl');
    }
  });
});
