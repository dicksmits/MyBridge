import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import { createHistoricalTournamentFromPbn } from '../src/engine/tournament/historicalTournament';
import { extraheerClubavondOverzicht } from '../src/engine/tournament/clubavondReplay';
import { buildRotatedPbnBoardsForPair } from '../src/network/casualTableClient';
import {
  applyLiveServerMessage,
  createInitialLiveTableState,
  formatPbnBoardResultText,
} from '../src/network/liveTableState';
import { LiveBridgeTable } from '../src/network/LiveBridgeTable';

const SAMPLE_PBN_WITH_SCORE = `% PBN 2.1
[Event "Clubzitting Score"]
[Board "1"]
[Dealer "N"]
[Vulnerable "None"]
[Deal "N:AKQ2.KQ2.32.32 543.543.AKQ.A4 987.987.987.KQ JT6.AJT.JT6.J9"]
[ScoreTable "Table\\1R;PairNS\\2R;PairEW\\2R;Contract\\5L;Declarer\\1C;Result\\2R;ScoreNS\\5R"]
 1  1  2  4S   E  10  -420
`;

describe('Sessie 448 — Clubavond-uitslag (pbnBoardResult) na afloop van een PBN-bord', () => {
  it('heeft volledige NL/EN/FR vertalingen voor pbnBoardResult', () => {
    for (const dict of [nlVertalingen, enVertalingen, frVertalingen]) {
      const lt = dict.liveTable!;
      expect(lt.pbnResultaatLabel).toBeTruthy();
      expect(lt.pbnResultaatDoor).toBeTruthy();
      expect(lt.pbnResultaatOorsprOw).toBeTruthy();
      expect(lt.pbnResultaatOorsprNz).toBeTruthy();
    }
    expect(nlVertalingen.liveTable!.pbnResultaatLabel).toBe('Clubzitting');
    expect(nlVertalingen.liveTable!.pbnResultaatDoor).toBe('door');
    expect(nlVertalingen.liveTable!.pbnResultaatOorsprOw).toBe('oorspr. OW');
    expect(nlVertalingen.liveTable!.pbnResultaatOorsprNz).toBe('oorspr. NZ');
  });

  it('stuurt originalScore mee in buildRotatedPbnBoardsForPair voor zowel NZ als OW', () => {
    const tournament = createHistoricalTournamentFromPbn(SAMPLE_PBN_WITH_SCORE, 'club-s', 'Clubzitting');
    const overview = extraheerClubavondOverzicht(tournament);

    const pairNs = overview.paren.find((p) => p.paarLabel === '1');
    const pairEw = overview.paren.find((p) => p.paarLabel === '2');
    expect(pairNs).toBeDefined();
    expect(pairEw).toBeDefined();

    const nsBoards = buildRotatedPbnBoardsForPair(pairNs!);
    expect(nsBoards[0].originalOrientation).toBe('NS');
    expect(nsBoards[0].originalScore).toBe(-420);

    const ewBoards = buildRotatedPbnBoardsForPair(pairEw!);
    expect(ewBoards[0].originalOrientation).toBe('EW');
    expect(ewBoards[0].originalScore).toBe(420);
  });

  it('synchroniseert pbnBoardResult uit snapshot en board_finished en reset bij board_started of pbn_cleared', () => {
    let state = createInitialLiveTableState('t-448-res');
    const sampleResult = {
      boardNo: 3,
      originalOrientation: 'EW' as const,
      originalContract: '3♥',
      originalDeclarer: 'W' as const,
      originalResult: '-1',
      originalScore: -50,
    };

    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 1,
      type: 'event',
      eventType: 'board_finished',
      payload: {
        boardNo: 3,
        contract: '4♠',
        declarer: 'Z',
        tricksWon: { NS: 10, EW: 3 },
        vulnerable: 'none',
        scoreNS: 420,
        source: 'tricks',
        pbnBoardResult: sampleResult,
      },
    });
    expect(state.phase).toBe('BOARD_FINISHED');
    expect(state.pbnBoardResult).toEqual(sampleResult);

    // Nieuw bord wist pbnBoardResult
    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 2,
      type: 'event',
      eventType: 'board_started',
      payload: { boardNo: 4, dealer: 'N', phase: 'BIDDING', turn: 'N' },
    });
    expect(state.pbnBoardResult).toBeNull();

    // Snapshot in BOARD_FINISHED vult pbnBoardResult
    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 3,
      type: 'snapshot',
      boardNo: 4,
      phase: 'BOARD_FINISHED',
      dealer: 'N',
      declarer: 'W',
      dummySeat: 'O',
      turn: null,
      auction: [],
      trick: [],
      tricksWon: { NS: 7, EW: 6 },
      hand: [],
      pbnBoardResult: { ...sampleResult, boardNo: 4 },
    });
    expect(state.pbnBoardResult).toEqual({ ...sampleResult, boardNo: 4 });

    // pbn_cleared wist pbnBoardResult
    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 4,
      type: 'event',
      eventType: 'pbn_cleared',
      payload: {},
    });
    expect(state.pbnBoardResult).toBeNull();

    // Snapshot in niet-BOARD_FINISHED fase wist pbnBoardResult
    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 5,
      type: 'event',
      eventType: 'board_finished',
      payload: { boardNo: 4, pbnBoardResult: { ...sampleResult, boardNo: 4 } },
    });
    expect(state.pbnBoardResult).not.toBeNull();
    state = applyLiveServerMessage(state, {
      v: 1,
      seq: 6,
      type: 'snapshot',
      boardNo: 4,
      phase: 'PLAYING',
      dealer: 'N',
      declarer: 'W',
      dummySeat: 'O',
      turn: 'N',
      auction: [],
      trick: [],
      tricksWon: { NS: 0, EW: 0 },
      hand: [],
      pbnBoardResult: { ...sampleResult, boardNo: 4 },
    });
    expect(state.pbnBoardResult).toBeNull();
  });

  it('formatteert volledige en gedeeltelijk gevulde pbnBoardResult-objecten netjes zonder undefined of lege haakjes', () => {
    const labels = {
      sessionLabel: 'Clubzitting',
      byLabel: 'door',
      origEwLabel: 'oorspr. OW',
      origNsLabel: 'oorspr. NZ',
      formatSeat: (s: 'N' | 'O' | 'Z' | 'W') => s,
      formatContract: (c: string) => c,
    };

    expect(
      formatPbnBoardResultText(
        {
          boardNo: 1,
          originalContract: '3♥',
          originalDeclarer: 'W',
          originalResult: '-1',
          originalScore: -50,
          originalOrientation: 'EW',
        },
        labels
      )
    ).toBe('Clubzitting: 3♥ door W, -1 (-50) (oorspr. OW)');

    expect(
      formatPbnBoardResultText(
        {
          boardNo: 1,
          originalContract: '4♠',
          originalDeclarer: 'Z',
          originalScore: 420,
          originalOrientation: 'NS',
        },
        labels
      )
    ).toBe('Clubzitting: 4♠ door Z, (+420) (oorspr. NZ)');

    expect(formatPbnBoardResultText({ boardNo: 1, originalContract: '2♦' }, labels)).toBe(
      'Clubzitting: 2♦'
    );
    expect(formatPbnBoardResultText({ boardNo: 1, originalScore: -100 }, labels)).toBe(
      'Clubzitting: (-100)'
    );
    expect(formatPbnBoardResultText({ boardNo: 1, originalOrientation: 'EW' }, labels)).toBe(
      'Clubzitting: (oorspr. OW)'
    );
    expect(formatPbnBoardResultText({ boardNo: 1 }, labels)).toBeNull();
  });

  it('toont pbnBoardResult alleen in BOARD_FINISHED en niet in PLAYING of BIDDING', () => {
    try {
      stelActieveTaalIn('nl');
      const result = {
        boardNo: 3,
        originalOrientation: 'EW' as const,
        originalContract: '3♥',
        originalDeclarer: 'W' as const,
        originalResult: '-1',
        originalScore: -50,
      };

      const finishedHtml = renderToStaticMarkup(
        createElement(
          I18nProvider,
          { initieleTaal: 'nl' },
          createElement(LiveBridgeTable, {
            initialConnectionStatus: 'open',
            initialState: {
              ...createInitialLiveTableState('t-448-ui'),
              role: 'N',
              phase: 'BOARD_FINISHED',
              boardNo: 3,
              tricksWon: { NS: 6, EW: 7 },
              lastBoardResult: {
                boardNo: 3,
                contract: '2♠',
                declarer: 'Z',
                tricksWon: { NS: 6, EW: 7 },
                vulnerable: 'none',
                scoreNS: -100,
                source: 'tricks',
              },
              pbnBoardResult: result,
            },
          })
        )
      );
      expect(finishedHtml).toContain('data-testid="live-board-finished-pbn-result"');
      expect(finishedHtml).toContain('Clubzitting: 3♥ door W, -1 (-50) (oorspr. OW)');

      const playingHtml = renderToStaticMarkup(
        createElement(
          I18nProvider,
          { initieleTaal: 'nl' },
          createElement(LiveBridgeTable, {
            initialConnectionStatus: 'open',
            initialState: {
              ...createInitialLiveTableState('t-448-ui'),
              role: 'N',
              phase: 'PLAYING',
              boardNo: 3,
              pbnBoardResult: result,
            },
          })
        )
      );
      expect(playingHtml).not.toContain('data-testid="live-board-finished-pbn-result"');
    } finally {
      stelActieveTaalIn('nl');
    }
  });
});
