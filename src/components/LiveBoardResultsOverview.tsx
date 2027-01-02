import type { ReactElement } from 'react';
import { CheckCircle2, RefreshCw } from 'lucide-react';
import { useTranslation } from '../i18n';
import {
  formatDisplayTableId,
  type OnlineBoardResultRecord,
  type OnlineMovementAssignment,
  type OnlineRegistration,
  type OnlineSeatingAssignment,
  type OnlineTournamentDetail,
} from '../network/onlineTournamentClient';

export interface BoardResultMatchup {
  nsPairNumber: number | null;
  ewPairNumber: number | null;
  nsLabel: string;
  ewLabel: string;
}

function formatRegistrationPairLabel(
  pairNo: number | null,
  pairId: string | null | undefined,
  seatingLabel: string | undefined,
  registrations: readonly OnlineRegistration[]
): string {
  if (pairId === 'BYE') return 'BYE';
  if (pairId) {
    const reg = registrations.find((r) => r.pairId === pairId);
    if (reg) {
      const names = reg.partnerName
        ? `${reg.playerName} & ${reg.partnerName}`
        : reg.playerName;
      return pairNo !== null ? `#${pairNo} ${names}` : names;
    }
  }
  if (seatingLabel?.trim()) {
    return pairNo !== null ? `#${pairNo} ${seatingLabel.trim()}` : seatingLabel.trim();
  }
  return pairNo !== null ? `#${pairNo}` : (pairId ?? '—');
}

function parseMovementPairNo(token: string): number | null {
  const cleaned = token.trim();
  if (!cleaned || cleaned.toUpperCase() === 'BYE') return null;
  if (/^\d+$/.test(cleaned)) {
    const num = Number.parseInt(cleaned, 10);
    return Number.isFinite(num) && num > 0 ? num : null;
  }
  const prefixed = cleaned.match(/^P(\d+)$/i);
  if (prefixed) {
    const num = Number.parseInt(prefixed[1], 10);
    return Number.isFinite(num) && num > 0 ? num : null;
  }
  return null;
}

/**
 * Berekent het totaal aantal verwachte borduitslagen op basis van movement.assignments
 * (exclusief BYE-tafels), met fallback op rounds × boardsPerRound × floor(approved / 2).
 */
export function computeExpectedTournamentBoards(
  detail: Pick<
    OnlineTournamentDetail,
    'movement' | 'rounds' | 'boardsPerRound' | 'approvedCount' | 'registrations'
  > | null | undefined,
  fallbackRounds = 0,
  fallbackBoardsPerRound = 0
): number {
  if (!detail) return 0;
  const assignments = detail.movement?.assignments ?? [];
  const defaultBoardsPerRound =
    detail.movement?.boardsPerRound ?? (detail.boardsPerRound || fallbackBoardsPerRound || 0);

  if (assignments.length > 0) {
    let activeCount = 0;
    for (const a of assignments) {
      if (
        !a.nsPairId ||
        !a.ewPairId ||
        a.nsPairId.toUpperCase() === 'BYE' ||
        a.ewPairId.toUpperCase() === 'BYE'
      ) {
        continue;
      }
      activeCount += 1;
    }
    return Math.max(0, activeCount * defaultBoardsPerRound);
  }

  const rounds = detail.movement?.rounds ?? (detail.rounds || fallbackRounds || 0);
  const approvedCount =
    detail.registrations?.filter((r) => r.status === 'APPROVED').length ??
    detail.approvedCount ??
    0;
  const activeTables = Math.floor(approvedCount / 2);
  return Math.max(0, rounds * defaultBoardsPerRound * activeTables);
}

/**
 * Koppelt een borduitslag client-side aan `movement.assignments` en `pairSeating`
 * om NZ- en OW-paarnummers en namen op te halen.
 */
export function mapBoardResultToMatchup(
  result: OnlineBoardResultRecord,
  assignments: readonly OnlineMovementAssignment[] | undefined,
  seating: readonly OnlineSeatingAssignment[] | undefined,
  registrations: readonly OnlineRegistration[] | undefined
): BoardResultMatchup {
  const normalizedTable = result.tableId.trim().toLowerCase();
  const assignment = (assignments ?? []).find(
    (a) => a.round === result.round && a.tableId.trim().toLowerCase() === normalizedTable
  );

  const seatingList = seating ?? [];
  const regs = registrations ?? [];

  const resolveSide = (
    token: string | undefined
  ): { pairNumber: number | null; label: string } => {
    if (!token) return { pairNumber: null, label: '—' };
    if (token.toUpperCase() === 'BYE') return { pairNumber: null, label: 'BYE' };
    const parsedNo = parseMovementPairNo(token);
    const byNo =
      parsedNo !== null ? seatingList.find((s) => s.pairNo === parsedNo) : undefined;
    const byId = !byNo ? seatingList.find((s) => s.pairId === token) : undefined;
    const seat = byNo ?? byId;
    const pairNumber = seat?.pairNo ?? parsedNo;
    const pairId = seat ? seat.pairId : byNo ? null : token;
    return {
      pairNumber,
      label: formatRegistrationPairLabel(pairNumber, pairId, seat?.label, regs),
    };
  };

  const ns = resolveSide(assignment?.nsPairId);
  const ew = resolveSide(assignment?.ewPairId);

  return {
    nsPairNumber: ns.pairNumber,
    ewPairNumber: ew.pairNumber,
    nsLabel: ns.label,
    ewLabel: ew.label,
  };
}

function formatLocalizedDeclarer(
  declarer: OnlineBoardResultRecord['declarer'],
  lang: 'nl' | 'en' | 'fr'
): string {
  if (!declarer) return '—';
  if (lang === 'en') {
    if (declarer === 'O') return 'E';
    if (declarer === 'Z') return 'S';
    return declarer;
  }
  if (lang === 'fr') {
    if (declarer === 'Z') return 'S';
    if (declarer === 'W') return 'O';
    return declarer;
  }
  return declarer;
}

export interface LiveBoardResultsOverviewProps {
  boardResults: readonly OnlineBoardResultRecord[];
  expectedCount: number;
  isLoading: boolean;
  errorMsg?: string | null;
  assignments?: readonly OnlineMovementAssignment[];
  seating?: readonly OnlineSeatingAssignment[];
  registrations?: readonly OnlineRegistration[];
  onRefresh: () => void;
}

export function LiveBoardResultsOverview({
  boardResults,
  expectedCount,
  isLoading,
  errorMsg,
  assignments,
  seating,
  registrations,
  onRefresh,
}: LiveBoardResultsOverviewProps): ReactElement {
  const { t, taal } = useTranslation();

  const sorted = [...boardResults].sort((a, b) => {
    if (a.round !== b.round) return a.round - b.round;
    const tCmp = formatDisplayTableId(a.tableId).localeCompare(
      formatDisplayTableId(b.tableId),
      undefined,
      { numeric: true }
    );
    if (tCmp !== 0) return tCmp;
    return a.boardNo - b.boardNo;
  });

  const submittedCount = sorted.length;
  const missingCount = Math.max(0, expectedCount - submittedCount);
  const isComplete = expectedCount > 0 && missingCount === 0;

  return (
    <section
      data-testid="td-live-board-results"
      className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30 p-3 space-y-2.5 text-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <h4 className="font-bold text-slate-900 dark:text-slate-100">
            {t('onlineTournaments.liveBorduitslagenTitel')}
          </h4>
          <span
            data-testid="td-live-board-results-count"
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-mono font-semibold tabular-nums text-[11px] ${
              isComplete
                ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200'
                : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
            }`}
          >
            {isComplete && <CheckCircle2 className="w-3 h-3" aria-hidden="true" />}
            <span>
              {t('onlineTournaments.liveBorduitslagenTeller')
                .replace('{submitted}', String(submittedCount))
                .replace('{expected}', String(expectedCount))}
            </span>
          </span>
        </div>

        <button
          type="button"
          data-testid="td-live-board-results-refresh-btn"
          disabled={isLoading}
          onClick={onRefresh}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold cursor-pointer disabled:opacity-50"
        >
          <RefreshCw
            className={`w-3 h-3 ${isLoading ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>{t('onlineTournaments.liveBorduitslagenVernieuwenKnop')}</span>
        </button>
      </div>

      {/* Vaste statusregel (Zero Layout Shift) */}
      <div className="min-h-[18px] text-[11px] tabular-nums">
        {errorMsg ? (
          <span className="text-red-700 dark:text-red-300 font-medium">{errorMsg}</span>
        ) : expectedCount > 0 ? (
          <span
            className={
              isComplete
                ? 'text-emerald-700 dark:text-emerald-300 font-medium'
                : 'text-amber-800 dark:text-amber-300 font-medium'
            }
          >
            {isComplete
              ? t('onlineTournaments.liveBorduitslagenCompleetMelding')
              : t('onlineTournaments.liveBorduitslagenOnvolledigMelding').replace(
                  '{missing}',
                  String(missingCount)
                )}
          </span>
        ) : (
          <span className="invisible">{'\u00A0'}</span>
        )}
      </div>

      <div className="overflow-x-auto rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        {sorted.length === 0 ? (
          <div className="p-2.5 text-slate-500 dark:text-slate-400">
            {t('onlineTournaments.liveBorduitslagenLeegMelding')}
          </div>
        ) : (
          <table className="w-full text-left border-collapse tabular-nums">
            <thead className="bg-slate-50 dark:bg-slate-800/70 text-[10px] uppercase text-slate-600 dark:text-slate-300">
              <tr>
                <th className="px-2 py-1.5 font-semibold">
                  {t('onlineTournaments.liveBorduitslagenKolRonde')}
                </th>
                <th className="px-2 py-1.5 font-semibold">
                  {t('onlineTournaments.liveBorduitslagenKolTafel')}
                </th>
                <th className="px-2 py-1.5 font-semibold">
                  {t('onlineTournaments.liveBorduitslagenKolSpel')}
                </th>
                <th className="px-2 py-1.5 font-semibold">
                  {t('onlineTournaments.liveBorduitslagenKolParen')}
                </th>
                <th className="px-2 py-1.5 font-semibold">
                  {t('onlineTournaments.liveBorduitslagenKolContract')}
                </th>
                <th className="px-2 py-1.5 font-semibold">
                  {t('onlineTournaments.liveBorduitslagenKolLeider')}
                </th>
                <th className="px-2 py-1.5 font-semibold text-right">
                  {t('onlineTournaments.liveBorduitslagenKolSlagen')}
                </th>
                <th className="px-2 py-1.5 font-semibold text-right">
                  {t('onlineTournaments.liveBorduitslagenKolScoreNz')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {sorted.map((row) => {
                const matchup = mapBoardResultToMatchup(row, assignments, seating, registrations);
                const contractLabel = row.doubled ? `${row.contract} ${row.doubled}` : row.contract;
                return (
                  <tr
                    key={`${row.round}:${row.tableId}:${row.boardNo}`}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                  >
                    <td className="px-2 py-1.5 font-mono">{row.round}</td>
                    <td className="px-2 py-1.5 font-mono font-semibold">
                      {formatDisplayTableId(row.tableId)}
                    </td>
                    <td className="px-2 py-1.5 font-mono">{row.boardNo}</td>
                    <td className="px-2 py-1.5 whitespace-nowrap">
                      <span className="font-medium text-sky-800 dark:text-sky-300">
                        {matchup.nsLabel}
                      </span>{' '}
                      <span className="text-slate-400">vs</span>{' '}
                      <span className="font-medium text-emerald-800 dark:text-emerald-300">
                        {matchup.ewLabel}
                      </span>
                    </td>
                    <td className="px-2 py-1.5 font-mono font-semibold whitespace-nowrap">
                      {contractLabel}
                    </td>
                    <td className="px-2 py-1.5 font-mono">
                      {formatLocalizedDeclarer(row.declarer, taal)}
                    </td>
                    <td className="px-2 py-1.5 font-mono text-right whitespace-nowrap">
                      {row.tricksWon.NS}/{row.tricksWon.EW}
                    </td>
                    <td className="px-2 py-1.5 font-mono font-semibold text-right whitespace-nowrap">
                      {row.scoreNS > 0 ? `+${row.scoreNS}` : String(row.scoreNS)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
