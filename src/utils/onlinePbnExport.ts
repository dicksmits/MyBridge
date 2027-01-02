import {
  formatDisplayTableId,
  type OnlineBoardResultRecord,
} from '../network/onlineTournamentClient';

export interface EnrichPbnOptions {
  scoringFormat?: 'MP' | 'IMP';
  tournamentId?: string;
  /** Optionele filter om het eigen bordresultaat van een specifiek paar te markeren met `[Contract]`, `[Declarer]` en `[Score]`. */
  pairBoardMatcher?: (rec: OnlineBoardResultRecord) => boolean;
}

function toPbnDeclarer(declarer: OnlineBoardResultRecord['declarer']): string | null {
  if (!declarer) return null;
  if (declarer === 'O') return 'E';
  if (declarer === 'Z') return 'S';
  return declarer;
}

function computeMpPctForBoard(
  allForBoard: readonly OnlineBoardResultRecord[],
  targetScore: number
): number {
  const total = allForBoard.length;
  if (total <= 1) return 50;
  let strictlyBelow = 0;
  let ties = 0;
  for (const r of allForBoard) {
    if (r.scoreNS < targetScore) strictlyBelow += 1;
    else if (r.scoreNS === targetScore) ties += 1;
  }
  const otherTies = Math.max(0, ties - 1);
  return ((strictlyBelow + otherTies * 0.5) / (total - 1)) * 100;
}

/**
 * Verrijkt elk `[Board "N"]`-blok in een PBN-tekst met:
 * - Een `[ScoreTable]` (frequentietabel / traveller met tafel, ronde, contract, leider, score NS en bij MP het percentage).
 * - Optioneel de individuele tags `[Contract]`, `[Declarer]` en `[Score]` voor één specifiek paar (`pairBoardMatcher`).
 */
export function enrichPbnWithBoardResults(
  pbn: string,
  boardResults: readonly OnlineBoardResultRecord[],
  options: EnrichPbnOptions = {}
): string {
  if (!pbn.trim() || boardResults.length === 0) return pbn;
  const scoringFormat = options.scoringFormat ?? 'MP';
  const byBoard = new Map<number, OnlineBoardResultRecord[]>();
  for (const rec of boardResults) {
    if (!Number.isInteger(rec.boardNo) || rec.boardNo < 1) continue;
    const list = byBoard.get(rec.boardNo) ?? [];
    list.push(rec);
    byBoard.set(rec.boardNo, list);
  }

  const blocks = pbn.trim().split(/\r?\n\r?\n+/);
  const enrichedBlocks = blocks.map((block) => {
    const match = block.match(/\[Board\s+"(\d+)"\]/i);
    if (!match) return block;
    const boardNo = Number.parseInt(match[1], 10);
    const records = byBoard.get(boardNo);
    if (!records || records.length === 0) return block;

    const lines: string[] = [block.trim()];

    if (options.pairBoardMatcher) {
      const own = records.find((r) => options.pairBoardMatcher!(r));
      if (own) {
        const contractStr = `${own.contract || 'Pass'}${own.doubled ?? ''}`.trim();
        const pbnDecl = toPbnDeclarer(own.declarer);
        if (!/\[Contract\s+"/i.test(block)) {
          lines.push(`[Contract "${contractStr}"]`);
        }
        if (pbnDecl && !/\[Declarer\s+"/i.test(block)) {
          lines.push(`[Declarer "${pbnDecl}"]`);
        }
        if (!/\[Score\s+"/i.test(block)) {
          lines.push(`[Score "NS ${own.scoreNS}"]`);
        }
      }
    }

    if (!/\[ScoreTable\s+"/i.test(block)) {
      const sorted = [...records].sort((a, b) => b.scoreNS - a.scoreNS);
      if (scoringFormat === 'MP') {
        lines.push('[ScoreTable "Table;Round;Contract;Declarer;Score_NS;Pct_NS"]');
        for (const r of sorted) {
          const tbl = options.tournamentId
            ? formatDisplayTableId(r.tableId, options.tournamentId)
            : r.tableId;
          const contractStr = `${r.contract || 'Pass'}${r.doubled ?? ''}`.trim();
          const pct = computeMpPctForBoard(records, r.scoreNS).toFixed(1);
          lines.push(`${tbl};${r.round};${contractStr};${r.declarer ?? '-'};${r.scoreNS};${pct}`);
        }
      } else {
        lines.push('[ScoreTable "Table;Round;Contract;Declarer;Score_NS"]');
        for (const r of sorted) {
          const tbl = options.tournamentId
            ? formatDisplayTableId(r.tableId, options.tournamentId)
            : r.tableId;
          const contractStr = `${r.contract || 'Pass'}${r.doubled ?? ''}`.trim();
          lines.push(`${tbl};${r.round};${contractStr};${r.declarer ?? '-'};${r.scoreNS}`);
        }
      }
    }

    return lines.join('\n');
  });

  return `${enrichedBlocks.join('\n\n')}\n`;
}
