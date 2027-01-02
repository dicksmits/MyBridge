import { createElement } from 'react';
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import {
  BoardFrequencyTables,
  buildFrequencyRowsForBoard,
} from '../src/components/BoardFrequencyTables';
import type { OnlineBoardResultRecord } from '../src/network/onlineTournamentClient';

const SAMPLE_RESULTS: OnlineBoardResultRecord[] = [
  {
    tableId: 'T1',
    round: 1,
    boardNo: 1,
    contract: '4H',
    declarer: 'N',
    tricksWon: { NS: 10, EW: 3 },
    vulnerable: 'none',
    scoreNS: 420,
    source: 'tricks',
  },
  {
    tableId: 'T2',
    round: 1,
    boardNo: 1,
    contract: '4H',
    declarer: 'Z',
    tricksWon: { NS: 10, EW: 3 },
    vulnerable: 'none',
    scoreNS: 420,
    source: 'tricks',
  },
  {
    tableId: 'T3',
    round: 1,
    boardNo: 1,
    contract: '3NT',
    declarer: 'Z',
    tricksWon: { NS: 10, EW: 3 },
    vulnerable: 'none',
    scoreNS: 430,
    source: 'claim',
  },
  {
    tableId: 'T4',
    round: 1,
    boardNo: 1,
    contract: '2H',
    declarer: 'N',
    tricksWon: { NS: 9, EW: 4 },
    vulnerable: 'none',
    scoreNS: 140,
    source: 'tricks',
  },
  {
    tableId: 'T1',
    round: 1,
    boardNo: 2,
    contract: '3NT',
    declarer: 'O',
    tricksWon: { NS: 4, EW: 9 },
    vulnerable: 'EW',
    scoreNS: -600,
    source: 'tricks',
  },
];

describe('Sessie 513 — Frequentietabellen (travellers) per spel', () => {
  it('groepeert identieke scores op NS, sorteert aflopend en berekent MP %', () => {
    const rows = buildFrequencyRowsForBoard(
      SAMPLE_RESULTS.filter((r) => r.boardNo === 1)
    );
    expect(rows).toHaveLength(3);
    // 430 (1x): wint van 3 andere => 3/3 = 100.0%
    expect(rows[0].scoreNS).toBe(430);
    expect(rows[0].count).toBe(1);
    expect(rows[0].mpPercentage).toBeCloseTo(100, 1);

    // 420 (2x): 1x gelijk (0.5) + 1x beter (1) = 1.5 / 3 = 50.0%
    expect(rows[1].scoreNS).toBe(420);
    expect(rows[1].count).toBe(2);
    expect(rows[1].mpPercentage).toBeCloseTo(50, 1);

    // 140 (1x): 0 / 3 = 0.0%
    expect(rows[2].scoreNS).toBe(140);
    expect(rows[2].count).toBe(1);
    expect(rows[2].mpPercentage).toBeCloseTo(0, 1);
  });

  it('rendert compacte spelknoppen en de frequentietabel voor het gekozen spel', () => {
    const html = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: 'nl' },
        createElement(BoardFrequencyTables, {
          boardResults: SAMPLE_RESULTS,
          scoringFormat: 'MP',
          initialBoardNo: 1,
        })
      )
    );
    expect(html).toContain('data-testid="board-frequency-tables"');
    expect(html).toContain('data-testid="board-freq-btn-1"');
    expect(html).toContain('data-testid="board-freq-btn-2"');
    expect(html).toContain('430');
    expect(html).toContain('420');
    expect(html).toContain('140');
    expect(html).toContain('100.0%');
    expect(html).toContain('50.0%');
    expect(html).toContain('0.0%');
  });

  it('heeft volledige NL/EN/FR-pariteit voor frequentietabel-sleutels', () => {
    const keys = [
      'frequentietabellenTitel',
      'frequentietabelGeenData',
      'frequentietabelSpelKnop',
      'frequentietabelContractKolom',
      'frequentietabelLeiderKolom',
      'frequentietabelScoreNzKolom',
      'frequentietabelAantalKolom',
      'frequentietabelPctNzKolom',
    ] as const;
    for (const key of keys) {
      expect(nlVertalingen.onlineTournaments[key]).toBeTruthy();
      expect(enVertalingen.onlineTournaments?.[key]).toBeTruthy();
      expect(frVertalingen.onlineTournaments?.[key]).toBeTruthy();
    }
  });
});
