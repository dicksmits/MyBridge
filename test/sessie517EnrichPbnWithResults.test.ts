import { describe, it, expect } from 'vitest';
import { enrichPbnWithBoardResults } from '../src/utils/onlinePbnExport';
import type { OnlineBoardResultRecord } from '../src/network/onlineTournamentClient';

const SAMPLE_PBN = `[Event "Clubavond"]
[Board "1"]
[Dealer "N"]
[Vulnerable "None"]
[Deal "N:AKQ.AKQ.AKQ.AKQJ ..."]

[Event "Clubavond"]
[Board "2"]
[Dealer "E"]
[Vulnerable "NS"]
[Deal "E:AKQ.AKQ.AKQ.AKQJ ..."]
`;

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
    contract: '3NT',
    declarer: 'Z',
    tricksWon: { NS: 10, EW: 3 },
    vulnerable: 'none',
    scoreNS: 430,
    source: 'tricks',
  },
];

describe('Sessie 517 — Verrijk gedownloade PBN met individuele resultaten en frequentietabel', () => {
  it('voegt een [ScoreTable] en individuele tags toe aan elk bord in de PBN', () => {
    const out = enrichPbnWithBoardResults(SAMPLE_PBN, SAMPLE_RESULTS, {
      scoringFormat: 'MP',
    });

    expect(out).toContain('[Board "1"]');
    expect(out).toContain('[ScoreTable "Table;Round;Contract;Declarer;Score_NS;Pct_NS"]');
    expect(out).toContain('T1;1;4H;N;420;0.0');
    expect(out).toContain('T2;1;3NT;Z;430;100.0');
    // Bord 2 heeft geen uitslagen, blijft netjes intact
    expect(out).toContain('[Board "2"]');
  });

  it('voegt [Contract], [Declarer] en [Score] toe wanneer een paarresultaat meegegeven wordt', () => {
    const out = enrichPbnWithBoardResults(SAMPLE_PBN, SAMPLE_RESULTS, {
      scoringFormat: 'MP',
      pairBoardMatcher: (rec) => rec.tableId === 'T2' && rec.boardNo === 1,
    });

    expect(out).toContain('[Contract "3NT"]');
    expect(out).toContain('[Declarer "S"]');
    expect(out).toContain('[Score "NS 430"]');
  });
});
