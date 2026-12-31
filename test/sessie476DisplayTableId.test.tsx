import { createElement } from 'react';
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider } from '../src/i18n';
import {
  formatDisplayTableId,
  formatLiveTableDocumentTitle,
} from '../src/network/liveTableState';
import {
  formatDisplayTableId as reexportedFormatDisplayTableId,
  type OnlineBoardResultRecord,
} from '../src/network/onlineTournamentClient';
import {
  RoundScheduleOverview,
  buildRoundScheduleModel,
} from '../src/components/RoundScheduleOverview';
import { LiveBoardResultsOverview } from '../src/components/LiveBoardResultsOverview';
import { NetworkPanel } from '../src/network/NetworkPanel';

const UUID_TOUR_ID = '594a402a-9fde-458e-9be5-c8aa3a92395c';

describe('Sessie 476c — Korte tafelweergave (T1 i.p.v. <tournamentId>-T1)', () => {
  it('1. formatDisplayTableId haalt korte tafellabels op en laat losse tafel-IDs ongemoeid', () => {
    expect(reexportedFormatDisplayTableId).toBe(formatDisplayTableId);
    expect(formatDisplayTableId(`${UUID_TOUR_ID}-T1`)).toBe('T1');
    expect(formatDisplayTableId(`${UUID_TOUR_ID}-t12`)).toBe('T12');
    expect(formatDisplayTableId('tour-alpha-T2')).toBe('T2');
    expect(formatDisplayTableId('tour-alpha-custom', 'tour-alpha')).toBe('custom');
    expect(formatDisplayTableId(`${UUID_TOUR_ID}-tafel-3`)).toBe('tafel-3');
    expect(formatDisplayTableId('T1')).toBe('T1');
    expect(formatDisplayTableId('tafel-42')).toBe('tafel-42');
    expect(formatDisplayTableId('club-lobby-1')).toBe('club-lobby-1');
    expect(formatDisplayTableId('')).toBe('');
    expect(formatDisplayTableId(null)).toBe('');
    expect(formatDisplayTableId(undefined)).toBe('');
  });

  it('2. formatLiveTableDocumentTitle toont T1 zonder toernooi-UUID prefix', () => {
    expect(
      formatLiveTableDocumentTitle({
        tableId: `${UUID_TOUR_ID}-T1`,
        role: 'N',
        playerName: 'Anna',
        lang: 'nl',
      })
    ).toBe('T1 - Noord (Anna)');
    expect(
      formatLiveTableDocumentTitle({
        tableId: `${UUID_TOUR_ID}-T2`,
        role: null,
        playerName: '',
        lang: 'nl',
      })
    ).toBe('T2');
  });

  it('3. RoundScheduleOverview toont en sorteert T1, T2, T10 zonder UUID-prefix', () => {
    const model = buildRoundScheduleModel({
      movement: {
        type: 'CUSTOM_JSON',
        pairCount: 6,
        hasBye: false,
        rounds: 1,
        boardsPerRound: 4,
        assignments: [
          { round: 1, tableId: `${UUID_TOUR_ID}-T10`, nsPairId: '5', ewPairId: '6', boardGroup: 1 },
          { round: 1, tableId: `${UUID_TOUR_ID}-T2`, nsPairId: '3', ewPairId: '4', boardGroup: 1 },
          { round: 1, tableId: `${UUID_TOUR_ID}-T1`, nsPairId: '1', ewPairId: '2', boardGroup: 1 },
        ],
      },
      seating: [
        { pairNo: 1, pairId: 'p1', label: 'A & B' },
        { pairNo: 2, pairId: 'p2', label: 'C & D' },
        { pairNo: 3, pairId: 'p3', label: 'E & F' },
        { pairNo: 4, pairId: 'p4', label: 'G & H' },
        { pairNo: 5, pairId: 'p5', label: 'I & J' },
        { pairNo: 6, pairId: 'p6', label: 'K & L' },
      ],
      registrations: [],
    });

    expect(model.tables).toEqual([
      `${UUID_TOUR_ID}-T1`,
      `${UUID_TOUR_ID}-T2`,
      `${UUID_TOUR_ID}-T10`,
    ]);

    const html = renderToStaticMarkup(
      createElement(I18nProvider, {
        initieleTaal: 'nl',
        children: createElement(RoundScheduleOverview, {
          movement: {
            type: 'CUSTOM_JSON',
            pairCount: 6,
            hasBye: false,
            rounds: 1,
            boardsPerRound: 4,
            assignments: [
              { round: 1, tableId: `${UUID_TOUR_ID}-T1`, nsPairId: '1', ewPairId: '2', boardGroup: 1 },
              { round: 1, tableId: `${UUID_TOUR_ID}-T2`, nsPairId: '3', ewPairId: '4', boardGroup: 1 },
            ],
          },
          seating: [
            { pairNo: 1, pairId: 'p1', label: 'A & B' },
            { pairNo: 2, pairId: 'p2', label: 'C & D' },
            { pairNo: 3, pairId: 'p3', label: 'E & F' },
            { pairNo: 4, pairId: 'p4', label: 'G & H' },
          ],
          registrations: [],
        }),
      })
    );

    expect(html).toContain('>T1<');
    expect(html).toContain('>T2<');
    expect(html).not.toContain(UUID_TOUR_ID);
  });

  it('4. LiveBoardResultsOverview toont T1 zonder UUID-prefix en matcht op volledige tableId', () => {
    const boardResults: OnlineBoardResultRecord[] = [
      {
        round: 1,
        tableId: `${UUID_TOUR_ID}-T1`,
        boardNo: 1,
        contract: '4H',
        declarer: 'N',
        tricksWon: { NS: 10, EW: 3 },
        vulnerable: 'none',
        scoreNS: 420,
        source: 'tricks',
      },
    ];

    const html = renderToStaticMarkup(
      createElement(I18nProvider, {
        initieleTaal: 'nl',
        children: createElement(LiveBoardResultsOverview, {
          boardResults,
          expectedCount: 1,
          isLoading: false,
          errorMsg: null,
          assignments: [
            { round: 1, tableId: `${UUID_TOUR_ID}-T1`, nsPairId: '1', ewPairId: '2', boardGroup: 1 },
          ],
          seating: [
            { pairNo: 1, pairId: 'p1', label: 'Anna & Ben' },
            { pairNo: 2, pairId: 'p2', label: 'Cora & Dirk' },
          ],
          registrations: [],
          onRefresh: () => undefined,
        }),
      })
    );

    expect(html).toContain('>T1<');
    expect(html).not.toContain(UUID_TOUR_ID);
    expect(html).toContain('Anna &amp; Ben');
  });

  it('5. NetworkPanel toont korte T1 in de samenvatting bij een toernooi-gebonden tableId', () => {
    const html = renderToStaticMarkup(
      createElement(I18nProvider, {
        initieleTaal: 'nl',
        children: createElement(NetworkPanel, {
          serverUrl: 'wss://worker.test/ws',
          tableId: `${UUID_TOUR_ID}-T1`,
          token: 'tok-123',
          role: 'N',
          status: 'open',
          currentSeq: 1,
          lastSeq: 1,
          messageLog: [],
          onConnect: () => undefined,
          onDisconnect: () => undefined,
          onReconnect: () => undefined,
          onClearLog: () => undefined,
          initialOpen: true,
        }),
      })
    );

    expect(html).toContain('>T1<');
    expect(html).not.toContain(`>${UUID_TOUR_ID}-T1<`);
  });
});
