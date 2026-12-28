import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { stelActieveTaalIn } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import { createHistoricalTournamentFromPbn } from '../src/engine/tournament/historicalTournament';
import { extraheerClubavondOverzicht } from '../src/engine/tournament/clubavondReplay';
import {
  buildRotatedPbnBoardsForPair,
  clearCasualTablePbn,
  uploadCasualTablePbn,
} from '../src/network/casualTableClient';
import {
  applyLiveServerMessage,
  createInitialLiveTableState,
} from '../src/network/liveTableState';
import { LiveBridgeTable } from '../src/network/LiveBridgeTable';

const SAMPLE_PBN_STANDARD = `% PBN 2.1
[Event "Clubzitting Test"]
[Board "3"]
[Dealer "W"]
[Vulnerable "NS"]
[Deal "N:AKQ2.KQ2.32.32 543.543.AKQ.A4 987.987.987.KQ JT6.AJT.JT6.J9"]
[Contract "4S"]
[Declarer "E"]
[Result "10"]
[ScoreTable "Table\\1R;PairNS\\2R;PairEW\\2R;Contract\\5L;Declarer\\1C;Result\\2R"]
 1  1  2  4S   E  10
`;

describe('Sessie 448 — Clubzitting-PBN met paarselectie en rotatie naar NZ op casual netwerktafels', () => {
  it('heeft volledige NL/EN/FR vertalingen voor PBN laden, wissen, bordkeuze en foutcodes', () => {
    for (const dict of [nlVertalingen, enVertalingen, frVertalingen]) {
      expect(dict.liveTable).toBeDefined();
      const lt = dict.liveTable!;
      expect(lt.pbnLadenKnop).toBeTruthy();
      expect(lt.pbnWissenKnop).toBeTruthy();
      expect(lt.pbnKiesBordLabel).toBeTruthy();
      expect(lt.pbnStatusRegel).toContain('{board}');
      expect(lt.pbnStatusRegel).toContain('{total}');
      expect(lt.pbnFoutInvalid).toBeTruthy();
      expect(lt.pbnFoutSpectatorForbidden).toBeTruthy();
      expect(lt.pbnFoutTournamentForbidden).toBeTruthy();
    }
    expect(nlVertalingen.liveTable!.pbnLadenKnop).toBe('PBN laden');
    expect(nlVertalingen.liveTable!.pbnWissenKnop).toBe('PBN wissen');
    expect(nlVertalingen.liveTable!.pbnKiesBordLabel).toBe('Kies bord');
    expect(frVertalingen.liveTable!.pbnLadenKnop).toBeTruthy();
    expect(enVertalingen.liveTable!.pbnWissenKnop).toBeTruthy();
  });

  it('roteert een OW-bord consistent 90 graden tegen de klok in naar NZ en stuurt via POST /tables/:tableId/pbn met X-Seat-Token', async () => {
    const tournament = createHistoricalTournamentFromPbn(SAMPLE_PBN_STANDARD, 'club-1', 'Clubzitting');
    const overview = extraheerClubavondOverzicht(tournament);
    const pairEw = overview.paren.find((p) => p.paarLabel === '2');
    expect(pairEw).toBeDefined();

    const boards = buildRotatedPbnBoardsForPair(pairEw!);
    expect(boards).toHaveLength(1);
    const b = boards[0];

    // Oorspronkelijk: Pair 2 zat OW -> roteer 90° CCW (O->N, W->Z, N->W, Z->O)
    expect(b.boardNo).toBe(3);
    expect(b.originalOrientation).toBe('EW');
    expect(b.dealer).toBe('Z'); // W -> Z
    expect(b.vulnerable).toBe('EW'); // NS <-> EW
    expect(b.originalContract).toBe('4S');
    expect(b.originalDeclarer).toBe('N'); // E/O -> N
    expect(b.originalResult).toBe('10');

    // Handen consistent geroteerd in backend-formaat (♠/♥/♦/♣ + A/H/V/B/10..2):
    expect(b.hands.N).toEqual(['♠5', '♠4', '♠3', '♥5', '♥4', '♥3', '♦A', '♦H', '♦V', '♣A', '♣4']); // oud O
    expect(b.hands.Z).toEqual(['♠B', '♠10', '♠6', '♥A', '♥B', '♥10', '♦B', '♦10', '♦6', '♣B', '♣9']); // oud W
    expect(b.hands.W).toEqual(['♠A', '♠H', '♠V', '♠2', '♥H', '♥V', '♥2', '♦3', '♦2', '♣3', '♣2']); // oud N
    expect(b.hands.O).toEqual(['♠9', '♠8', '♠7', '♥9', '♥8', '♥7', '♦9', '♦8', '♦7', '♣H', '♣V']); // oud Z

    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      expect(url).toBe('https://worker.example.com/tables/t-42/pbn');
      expect(init?.method).toBe('POST');
      const headers = init?.headers as Record<string, string>;
      expect(headers['X-Seat-Token']).toBe('tok-n');
      const parsedBody = JSON.parse(String(init?.body)) as { label?: string; boards: unknown[] };
      expect(parsedBody.label).toBe('Clubzitting');
      expect(parsedBody.boards).toEqual(boards);
      return new Response(
        JSON.stringify({
          ok: true,
          pbnMeta: {
            label: 'Clubzitting',
            totalBoards: 1,
            currentBoardIndex: 0,
            boardNumbers: [3],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });

    const res = await uploadCasualTablePbn(
      't-42',
      { label: 'Clubzitting', boards },
      'tok-n',
      { workerUrl: 'https://worker.example.com', fetchImpl: fetchMock as typeof fetch }
    );
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.pbnMeta).toEqual({
        label: 'Clubzitting',
        totalBoards: 1,
        currentBoardIndex: 0,
        boardNumbers: [3],
      });
    }

    const deleteMock = vi.fn(async (url: string, init?: RequestInit) => {
      expect(url).toBe('https://worker.example.com/tables/t-42/pbn');
      expect(init?.method).toBe('DELETE');
      const headers = init?.headers as Record<string, string>;
      expect(headers['X-Seat-Token']).toBe('tok-n');
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    const clearRes = await clearCasualTablePbn('t-42', 'tok-n', {
      workerUrl: 'https://worker.example.com',
      fetchImpl: deleteMock as typeof fetch,
    });
    expect(clearRes.ok).toBe(true);
  });

  it('synchroniseert pbnMeta uit snapshot, pbn_loaded, board_started en pbn_cleared', () => {
    let state = createInitialLiveTableState('t-42');
    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 1,
      type: 'snapshot',
      boardNo: 3,
      phase: 'READY_FOR_BOARD',
      dealer: 'Z',
      declarer: null,
      dummySeat: null,
      turn: null,
      auction: [],
      trick: [],
      tricksWon: { NS: 0, EW: 0 },
      hand: [],
      pbnMeta: {
        label: 'Clubzitting',
        totalBoards: 2,
        currentBoardIndex: 0,
        boardNumbers: [3, 7],
      },
    });
    expect(state.pbnMeta).toEqual({
      label: 'Clubzitting',
      totalBoards: 2,
      currentBoardIndex: 0,
      boardNumbers: [3, 7],
    });

    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 2,
      type: 'event',
      eventType: 'board_started',
      payload: { boardNo: 7, dealer: 'N', phase: 'BIDDING', turn: 'N' },
    });
    expect(state.pbnMeta?.currentBoardIndex).toBe(1);

    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 3,
      type: 'event',
      eventType: 'pbn_cleared',
      payload: {},
    });
    expect(state.pbnMeta).toBeNull();

    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 4,
      type: 'event',
      eventType: 'pbn_loaded',
      payload: {
        pbnMeta: {
          label: 'Avond 2',
          totalBoards: 3,
          currentBoardIndex: 0,
          boardNumbers: [1, 2, 3],
        },
      },
    });
    expect(state.pbnMeta).toEqual({
      label: 'Avond 2',
      totalBoards: 3,
      currentBoardIndex: 0,
      boardNumbers: [1, 2, 3],
    });
  });

  it('toont PBN laden en statusregel alleen voor spelers op casual tafels, verborgen voor spec en toernooitafels', () => {
    try {
      stelActieveTaalIn('nl');
      const baseCasual = {
        ...createInitialLiveTableState('t-42'),
        phase: 'READY_FOR_BOARD' as const,
        managedByTournament: false,
        pbnMeta: {
          label: 'Clubzitting',
          totalBoards: 24,
          currentBoardIndex: 2,
          boardNumbers: Array.from({ length: 24 }, (_, i) => i + 1),
        },
      };

      const playerHtml = renderToStaticMarkup(
        createElement(LiveBridgeTable, {
          initialUrlSearch: '',
          initialUrlHash: '#server=https://worker.example.com&table=t-42&token=tok-n&role=N',
          initialConnectionStatus: 'open',
          initialState: { ...baseCasual, role: 'N' },
        })
      );
      expect(playerHtml).toContain('data-testid="live-pbn-load-btn"');
      expect(playerHtml).toContain('data-testid="live-pbn-clear-btn"');
      expect(playerHtml).toContain('data-testid="live-pbn-board-select"');
      expect(playerHtml).toContain('data-testid="live-pbn-status"');
      expect(playerHtml).toContain('Clubzitting');
      expect(playerHtml).toContain('Bord 3 van 24');

      const specHtml = renderToStaticMarkup(
        createElement(LiveBridgeTable, {
          initialUrlSearch: '',
          initialUrlHash: '#server=https://worker.example.com&table=t-42&token=tok-spec&role=spec',
          initialConnectionStatus: 'open',
          initialState: { ...baseCasual, role: 'spec' },
        })
      );
      expect(specHtml).not.toContain('data-testid="live-pbn-load-btn"');
      expect(specHtml).not.toContain('data-testid="live-pbn-clear-btn"');
      expect(specHtml).not.toContain('data-testid="live-pbn-board-select"');

      const tournamentHtml = renderToStaticMarkup(
        createElement(LiveBridgeTable, {
          initialUrlSearch: '',
          initialUrlHash: '#server=https://worker.example.com&table=t-42&token=tok-n&role=N&tournament=tr-1',
          initialConnectionStatus: 'open',
          initialState: { ...baseCasual, role: 'N', managedByTournament: true },
        })
      );
      expect(tournamentHtml).not.toContain('data-testid="live-pbn-load-btn"');
      expect(tournamentHtml).not.toContain('data-testid="live-pbn-clear-btn"');
      expect(tournamentHtml).not.toContain('data-testid="live-pbn-board-select"');
    } finally {
      stelActieveTaalIn('nl');
    }
  });

  it('converteert SJ, HK, DQ en CT naar ♠B, ♥H, ♦V en ♣10 bij POST /tables/:tableId/pbn', async () => {
    const capturedBodies: Array<{ boards: Array<{ hands: Record<'N' | 'O' | 'Z' | 'W', string[]> }> }> = [];
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      expect(url).toBe('https://worker.example.com/tables/t-99/pbn');
      expect(init?.method).toBe('POST');
      capturedBodies.push(JSON.parse(String(init?.body)) as (typeof capturedBodies)[number]);
      return new Response(
        JSON.stringify({
          ok: true,
          pbnMeta: { totalBoards: 1, currentBoardIndex: 0, boardNumbers: [1] },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });

    const res = await uploadCasualTablePbn(
      't-99',
      {
        boards: [
          {
            boardNo: 1,
            dealer: 'N',
            vulnerable: 'none',
            hands: {
              N: ['SJ', 'HK', 'DQ', 'CT'],
              O: ['SA', '♠B'],
              Z: ['H2', '♥H'],
              W: ['C10', '♦V'],
            },
          },
        ],
      },
      'tok-n',
      { workerUrl: 'https://worker.example.com', fetchImpl: fetchMock as typeof fetch }
    );

    expect(res.ok).toBe(true);
    expect(capturedBodies).toHaveLength(1);
    expect(capturedBodies[0].boards[0].hands).toEqual({
      N: ['♠B', '♥H', '♦V', '♣10'],
      O: ['♠A', '♠B'],
      Z: ['♥2', '♥H'],
      W: ['♣10', '♦V'],
    });
  });
});
