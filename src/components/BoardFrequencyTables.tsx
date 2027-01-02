import { useMemo, useState, type ReactElement } from 'react';
import { BarChart3 } from 'lucide-react';
import { useTranslation } from '../i18n';
import type { OnlineBoardResultRecord } from '../network/onlineTournamentClient';

export interface BoardFrequencyRow {
  scoreNS: number;
  count: number;
  contracts: string[];
  declarers: string[];
  mpPercentage: number;
}

/**
 * Groepeert alle borduitslagen van één spel op `scoreNS`, sorteert aflopend
 * en berekent het MP-percentage voor NZ (gelijke scores krijgen half punt).
 */
export function buildFrequencyRowsForBoard(
  boardResults: readonly OnlineBoardResultRecord[]
): BoardFrequencyRow[] {
  const total = boardResults.length;
  if (total === 0) return [];

  const groups = new Map<
    number,
    { count: number; contracts: Set<string>; declarers: Set<string> }
  >();
  for (const rec of boardResults) {
    const score = Number.isFinite(rec.scoreNS) ? rec.scoreNS : 0;
    const entry = groups.get(score) ?? {
      count: 0,
      contracts: new Set<string>(),
      declarers: new Set<string>(),
    };
    entry.count += 1;
    const contractText = `${rec.contract || '—'}${rec.doubled ?? ''}`.trim();
    if (contractText) entry.contracts.add(contractText);
    if (rec.declarer) entry.declarers.add(rec.declarer);
    groups.set(score, entry);
  }

  const sortedScores = Array.from(groups.keys()).sort((a, b) => b - a);
  let strictlyAbove = 0;

  return sortedScores.map((scoreNS) => {
    const g = groups.get(scoreNS)!;
    const strictlyBelow = total - strictlyAbove - g.count;
    const ties = Math.max(0, g.count - 1);
    const maxMatchpoints = Math.max(0, total - 1);
    const mpPercentage =
      maxMatchpoints > 0
        ? ((strictlyBelow + ties * 0.5) / maxMatchpoints) * 100
        : 50;
    strictlyAbove += g.count;

    return {
      scoreNS,
      count: g.count,
      contracts: Array.from(g.contracts),
      declarers: Array.from(g.declarers),
      mpPercentage,
    };
  });
}

export interface BoardFrequencyTablesProps {
  boardResults: readonly OnlineBoardResultRecord[];
  scoringFormat?: 'MP' | 'IMP';
  initialBoardNo?: number;
}

export function BoardFrequencyTables({
  boardResults,
  scoringFormat = 'MP',
  initialBoardNo,
}: BoardFrequencyTablesProps): ReactElement {
  const { t } = useTranslation();

  const boardNumbers = useMemo(() => {
    const set = new Set<number>();
    for (const r of boardResults) {
      if (Number.isInteger(r.boardNo) && r.boardNo >= 1) {
        set.add(r.boardNo);
      }
    }
    return Array.from(set).sort((a, b) => a - b);
  }, [boardResults]);

  const [selectedBoardNo, setSelectedBoardNo] = useState<number | null>(
    initialBoardNo ?? boardNumbers[0] ?? null
  );

  const activeBoardNo =
    selectedBoardNo !== null && boardNumbers.includes(selectedBoardNo)
      ? selectedBoardNo
      : (boardNumbers[0] ?? null);

  const rows = useMemo(() => {
    if (activeBoardNo === null) return [];
    return buildFrequencyRowsForBoard(
      boardResults.filter((r) => r.boardNo === activeBoardNo)
    );
  }, [activeBoardNo, boardResults]);

  return (
    <div
      data-testid="board-frequency-tables"
      className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 space-y-2.5 text-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-100">
          <BarChart3 className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
          <span>{t('onlineTournaments.frequentietabellenTitel')}</span>
        </div>
        {boardNumbers.length > 0 && (
          <div className="flex flex-wrap gap-1 tabular-nums">
            {boardNumbers.map((boardNo) => {
              const active = boardNo === activeBoardNo;
              return (
                <button
                  key={boardNo}
                  type="button"
                  data-testid={`board-freq-btn-${boardNo}`}
                  onClick={() => setSelectedBoardNo(boardNo)}
                  className={`px-2 py-0.5 rounded border text-[11px] font-semibold cursor-pointer tabular-nums ${
                    active
                      ? 'bg-emerald-700 text-white border-emerald-700'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  {t('onlineTournaments.frequentietabelSpelKnop').replace(
                    '{board}',
                    String(boardNo)
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {boardNumbers.length === 0 ? (
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          {t('onlineTournaments.frequentietabelGeenData')}
        </p>
      ) : (
        <div className="overflow-x-auto rounded border border-slate-200 dark:border-slate-800">
          <table className="w-full text-left border-collapse tabular-nums">
            <thead className="bg-slate-50 dark:bg-slate-800/70 text-[11px] text-slate-600 dark:text-slate-300">
              <tr>
                <th className="px-2.5 py-1.5 font-semibold">
                  {t('onlineTournaments.frequentietabelContractKolom')}
                </th>
                <th className="px-2.5 py-1.5 font-semibold">
                  {t('onlineTournaments.frequentietabelLeiderKolom')}
                </th>
                <th className="px-2.5 py-1.5 font-semibold text-right">
                  {t('onlineTournaments.frequentietabelScoreNzKolom')}
                </th>
                <th className="px-2.5 py-1.5 font-semibold text-center">
                  {t('onlineTournaments.frequentietabelAantalKolom')}
                </th>
                {scoringFormat === 'MP' && (
                  <th className="px-2.5 py-1.5 font-semibold text-right">
                    {t('onlineTournaments.frequentietabelPctNzKolom')}
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {rows.map((row) => (
                <tr key={row.scoreNS}>
                  <td className="px-2.5 py-1 font-mono font-semibold text-slate-900 dark:text-slate-100">
                    {row.contracts.join(', ') || '—'}
                  </td>
                  <td className="px-2.5 py-1 text-slate-600 dark:text-slate-300">
                    {row.declarers.join(', ') || '—'}
                  </td>
                  <td className="px-2.5 py-1 font-mono text-right text-slate-900 dark:text-slate-100">
                    {row.scoreNS > 0 ? `+${row.scoreNS}` : String(row.scoreNS)}
                  </td>
                  <td className="px-2.5 py-1 font-mono text-center text-slate-700 dark:text-slate-300">
                    {row.count}×
                  </td>
                  {scoringFormat === 'MP' && (
                    <td className="px-2.5 py-1 font-mono text-right font-semibold text-emerald-800 dark:text-emerald-300">
                      {row.mpPercentage.toFixed(1)}%
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
