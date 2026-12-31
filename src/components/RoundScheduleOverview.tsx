import { useMemo, useState, type ReactElement } from 'react';
import { Printer, Table, Users } from 'lucide-react';
import { useTranslation } from '../i18n';
import {
  formatDisplayTableId,
  generateOnlineMovementAssignments,
  type OnlineMovementSummary,
  type OnlineRegistration,
  type OnlineSeatingAssignment,
} from '../network/onlineTournamentClient';

export interface RoundOverviewTableCell {
  ns: number | 'BYE';
  ew: number | 'BYE';
  nsLabel: string;
  ewLabel: string;
  boardRange: string;
  isByeTable: boolean;
}

export interface RoundOverviewPairCell {
  kind: 'play' | 'bye';
  tableId?: string;
  seat?: 'NS' | 'EW';
  opponent?: number;
  opponentLabel?: string;
  boardRange?: string;
}

export interface RoundOverviewPairEntry {
  pairNo: number;
  label: string;
  isBye: boolean;
}

export interface RoundScheduleModel {
  rounds: number[];
  tables: string[];
  hasByeRow: boolean;
  pairs: RoundOverviewPairEntry[];
  tableMatrix: Record<string, Record<number, RoundOverviewTableCell>>;
  byeByRound: Record<number, number | null>;
  pairMatrix: Record<number, Record<number, RoundOverviewPairCell>>;
}

export function formatBoardRange(boardGroup: string | number, boardsPerRound: number): string {
  const bpr = Math.max(1, Math.floor(Number(boardsPerRound) || 1));
  if (typeof boardGroup === 'number' && Number.isInteger(boardGroup) && boardGroup > 0) {
    const start = (boardGroup - 1) * bpr + 1;
    const end = boardGroup * bpr;
    return start === end ? `${start}` : `${start}–${end}`;
  }
  const str = String(boardGroup).trim();
  if (/^\d+$/.test(str)) {
    const groupNo = Number.parseInt(str, 10);
    if (groupNo > 0) {
      const start = (groupNo - 1) * bpr + 1;
      const end = groupNo * bpr;
      return start === end ? `${start}` : `${start}–${end}`;
    }
  }
  return str;
}

function parsePairTokenToNumber(
  token: string,
  pairIdToNo: Map<string, number>
): number | 'BYE' | null {
  const trimmed = token.trim();
  if (!trimmed || trimmed.toUpperCase() === 'BYE') return 'BYE';
  const mapped = pairIdToNo.get(trimmed);
  if (mapped !== undefined) return mapped;
  if (/^\d+$/.test(trimmed)) {
    const num = Number.parseInt(trimmed, 10);
    return num > 0 ? num : null;
  }
  const match = trimmed.match(/^(?:pair[-_]?|p)(\d+)$/i);
  if (match) {
    const num = Number.parseInt(match[1], 10);
    return num > 0 ? num : null;
  }
  return null;
}

function naturalTableCompare(a: string, b: string): number {
  const dispA = formatDisplayTableId(a);
  const dispB = formatDisplayTableId(b);
  const numA = Number.parseInt(dispA.replace(/\D+/g, ''), 10);
  const numB = Number.parseInt(dispB.replace(/\D+/g, ''), 10);
  if (Number.isFinite(numA) && Number.isFinite(numB) && numA !== numB) {
    return numA - numB;
  }
  return dispA.localeCompare(dispB);
}

export function buildRoundScheduleModel(params: {
  movement?: OnlineMovementSummary | null;
  seating: readonly OnlineSeatingAssignment[];
  registrations: readonly OnlineRegistration[];
  fallbackRounds?: number;
  fallbackBoardsPerRound?: number;
}): RoundScheduleModel {
  const { movement, seating, registrations } = params;
  const regById = new Map<string, OnlineRegistration>();
  for (const reg of registrations) {
    regById.set(reg.pairId, reg);
  }

  const pairLabelByNo = new Map<number, string>();
  const pairIdToNo = new Map<string, number>();
  const byePairNumbers = new Set<number>();

  for (const slot of seating) {
    if (slot.pairId) {
      pairIdToNo.set(slot.pairId, slot.pairNo);
      const reg = regById.get(slot.pairId);
      const regLabel = reg
        ? reg.partnerName
          ? `${reg.playerName} & ${reg.partnerName}`
          : reg.playerName
        : undefined;
      pairLabelByNo.set(slot.pairNo, regLabel ?? slot.label ?? `#${slot.pairNo}`);
    } else {
      byePairNumbers.add(slot.pairNo);
      pairLabelByNo.set(slot.pairNo, 'BYE');
    }
  }

  const activeSeatingCount = seating.filter((s) => s.pairId !== null).length;
  const pairCount = Math.max(
    2,
    movement?.pairCount ?? (activeSeatingCount > 0 ? activeSeatingCount : seating.length)
  );
  const totalRounds = Math.max(1, movement?.rounds ?? params.fallbackRounds ?? 1);
  const boardsPerRound = Math.max(
    1,
    movement?.boardsPerRound ?? params.fallbackBoardsPerRound ?? 4
  );

  const assignments =
    movement?.assignments && movement.assignments.length > 0
      ? movement.assignments
      : generateOnlineMovementAssignments({
          type: movement?.type ?? 'HOWELL',
          pairCount,
          rounds: totalRounds,
          boardsPerRound,
        });

  const roundSet = new Set<number>();
  for (let r = 1; r <= totalRounds; r += 1) roundSet.add(r);
  const tableSet = new Set<string>();
  const playingPairSet = new Set<number>();
  const tableMatrix: Record<string, Record<number, RoundOverviewTableCell>> = {};
  const byeByRound: Record<number, number | null> = {};
  const pairMatrix: Record<number, Record<number, RoundOverviewPairCell>> = {};
  let hasByeRow = Boolean(movement?.hasBye) || pairCount % 2 === 1;

  for (const a of assignments) {
    roundSet.add(a.round);
    const nsRaw = parsePairTokenToNumber(String(a.nsPairId), pairIdToNo);
    const ewRaw = parsePairTokenToNumber(String(a.ewPairId), pairIdToNo);
    const ns: number | 'BYE' =
      nsRaw === null || (typeof nsRaw === 'number' && byePairNumbers.has(nsRaw)) ? 'BYE' : nsRaw;
    const ew: number | 'BYE' =
      ewRaw === null || (typeof ewRaw === 'number' && byePairNumbers.has(ewRaw)) ? 'BYE' : ewRaw;
    const boardRange = formatBoardRange(a.boardGroup, boardsPerRound);

    if (ns === 'BYE' && ew === 'BYE') {
      hasByeRow = true;
      continue;
    }

    if (ns === 'BYE' && typeof ew === 'number') {
      hasByeRow = true;
      playingPairSet.add(ew);
      byeByRound[a.round] = ew;
      pairMatrix[ew] = pairMatrix[ew] ?? {};
      pairMatrix[ew][a.round] = { kind: 'bye' };
      continue;
    }

    if (ew === 'BYE' && typeof ns === 'number') {
      hasByeRow = true;
      playingPairSet.add(ns);
      byeByRound[a.round] = ns;
      pairMatrix[ns] = pairMatrix[ns] ?? {};
      pairMatrix[ns][a.round] = { kind: 'bye' };
      continue;
    }

    if (typeof ns === 'number' && typeof ew === 'number') {
      tableSet.add(a.tableId);
      playingPairSet.add(ns);
      playingPairSet.add(ew);
      const nsLabel = pairLabelByNo.get(ns) ?? `#${ns}`;
      const ewLabel = pairLabelByNo.get(ew) ?? `#${ew}`;

      tableMatrix[a.tableId] = tableMatrix[a.tableId] ?? {};
      tableMatrix[a.tableId][a.round] = {
        ns,
        ew,
        nsLabel,
        ewLabel,
        boardRange,
        isByeTable: false,
      };

      pairMatrix[ns] = pairMatrix[ns] ?? {};
      pairMatrix[ns][a.round] = {
        kind: 'play',
        tableId: a.tableId,
        seat: 'NS',
        opponent: ew,
        opponentLabel: ewLabel,
        boardRange,
      };

      pairMatrix[ew] = pairMatrix[ew] ?? {};
      pairMatrix[ew][a.round] = {
        kind: 'play',
        tableId: a.tableId,
        seat: 'EW',
        opponent: ns,
        opponentLabel: nsLabel,
        boardRange,
      };
    }
  }

  const rounds = Array.from(roundSet).sort((a, b) => a - b);
  const tables = Array.from(tableSet).sort(naturalTableCompare);
  for (const r of rounds) {
    if (byeByRound[r] === undefined) {
      byeByRound[r] = null;
    }
  }

  const allPairNos = new Set<number>(playingPairSet);
  for (const slot of seating) {
    if (slot.pairId !== null) allPairNos.add(slot.pairNo);
  }
  const pairs: RoundOverviewPairEntry[] = Array.from(allPairNos)
    .sort((a, b) => a - b)
    .map((pairNo) => ({
      pairNo,
      label: pairLabelByNo.get(pairNo) ?? `#${pairNo}`,
      isBye: byePairNumbers.has(pairNo),
    }));

  return {
    rounds,
    tables,
    hasByeRow,
    pairs,
    tableMatrix,
    byeByRound,
    pairMatrix,
  };
}

export interface RoundScheduleOverviewProps {
  movement?: OnlineMovementSummary | null;
  seating: readonly OnlineSeatingAssignment[];
  registrations: readonly OnlineRegistration[];
  fallbackRounds?: number;
  fallbackBoardsPerRound?: number;
  activeRound?: number;
  initialViewMode?: 'table' | 'pair';
  initialHighlightedPair?: number | null;
}

export function RoundScheduleOverview({
  movement,
  seating,
  registrations,
  fallbackRounds,
  fallbackBoardsPerRound,
  activeRound,
  initialViewMode = 'table',
  initialHighlightedPair = null,
}: RoundScheduleOverviewProps): ReactElement {
  const { t } = useTranslation();
  const [viewMode, setViewMode] = useState<'table' | 'pair'>(initialViewMode);
  const [highlightedPair, setHighlightedPair] = useState<number | null>(initialHighlightedPair);
  const [showNames, setShowNames] = useState<boolean>(false);

  const model = useMemo(
    () =>
      buildRoundScheduleModel({
        movement,
        seating,
        registrations,
        fallbackRounds,
        fallbackBoardsPerRound,
      }),
    [movement, seating, registrations, fallbackRounds, fallbackBoardsPerRound]
  );

  const handleTogglePair = (pairNo: number): void => {
    setHighlightedPair((prev) => (prev === pairNo ? null : pairNo));
  };

  const handlePrint = (): void => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const nzCode = t('onlineTournaments.overzichtRichtNz');
  const owCode = t('onlineTournaments.overzichtRichtOw');
  const boardsPrefix = t('onlineTournaments.overzichtSpellenKort');

  return (
    <div
      data-testid="td-round-overview"
      className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 p-3 space-y-2.5 text-xs print:border-slate-400 print:bg-white print:p-2"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="font-bold text-slate-800 dark:text-slate-100">
          {t('onlineTournaments.overzichtRondenTitel')}
        </div>

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <div className="inline-flex rounded-lg border border-slate-300 dark:border-slate-700 overflow-hidden bg-white dark:bg-slate-900">
            <button
              type="button"
              data-testid="td-round-view-table-btn"
              aria-pressed={viewMode === 'table'}
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 font-semibold cursor-pointer transition-colors ${
                viewMode === 'table'
                  ? 'bg-emerald-700 text-white'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Table className="w-3 h-3" aria-hidden="true" />
              <span>{t('onlineTournaments.overzichtTabTafelmatrix')}</span>
            </button>
            <button
              type="button"
              data-testid="td-round-view-pair-btn"
              aria-pressed={viewMode === 'pair'}
              onClick={() => setViewMode('pair')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 font-semibold cursor-pointer transition-colors ${
                viewMode === 'pair'
                  ? 'bg-emerald-700 text-white'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Users className="w-3 h-3" aria-hidden="true" />
              <span>{t('onlineTournaments.overzichtTabPerPaar')}</span>
            </button>
          </div>

          <select
            data-testid="td-round-highlight-select"
            aria-label={t('onlineTournaments.overzichtMarkeerPaar')}
            value={highlightedPair === null ? '' : String(highlightedPair)}
            onChange={(e) => {
              const v = e.target.value;
              setHighlightedPair(v ? Number.parseInt(v, 10) : null);
            }}
            className="px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 tabular-nums"
          >
            <option value="">{t('onlineTournaments.overzichtGeenMarkering')}</option>
            {model.pairs.map((p) => (
              <option key={p.pairNo} value={String(p.pairNo)}>
                #{p.pairNo} — {p.label}
              </option>
            ))}
          </select>

          <label className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300 cursor-pointer select-none">
            <input
              type="checkbox"
              data-testid="td-round-show-names-checkbox"
              checked={showNames}
              onChange={(e) => setShowNames(e.target.checked)}
              className="rounded border-slate-300 dark:border-slate-600 text-emerald-700"
            />
            <span>{t('onlineTournaments.overzichtToonNamen')}</span>
          </label>

          <button
            type="button"
            data-testid="td-round-print-btn"
            onClick={handlePrint}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold cursor-pointer"
          >
            <Printer className="w-3 h-3" aria-hidden="true" />
            <span>{t('onlineTournaments.overzichtPrintKnop')}</span>
          </button>
        </div>
      </div>

      {viewMode === 'table' ? (
        <div
          data-testid="td-round-table-matrix"
          className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
        >
          <table className="w-full text-center border-collapse tabular-nums">
            <thead className="bg-slate-50 dark:bg-slate-800/70 text-[11px] text-slate-600 dark:text-slate-300">
              <tr>
                <th className="px-2.5 py-1.5 text-left font-semibold border-b border-r border-slate-200 dark:border-slate-800 min-w-[76px]">
                  {t('onlineTournaments.tafelKolom')}
                </th>
                {model.rounds.map((r) => (
                  <th
                    key={r}
                    className={`px-2 py-1.5 font-semibold border-b border-slate-200 dark:border-slate-800 min-w-[84px] ${
                      activeRound === r
                        ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-900 dark:text-emerald-200'
                        : ''
                    }`}
                  >
                    R{r}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {model.tables.map((tableId) => (
                <tr key={tableId}>
                  <td className="px-2.5 py-1.5 text-left font-mono font-bold text-slate-800 dark:text-slate-100 border-r border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40">
                    {formatDisplayTableId(tableId)}
                  </td>
                  {model.rounds.map((r) => {
                    const cell = model.tableMatrix[tableId]?.[r];
                    if (!cell) {
                      return (
                        <td key={r} className="px-2 py-1.5 text-slate-400">
                          —
                        </td>
                      );
                    }
                    const isNsHit =
                      highlightedPair !== null && cell.ns === highlightedPair;
                    const isEwHit =
                      highlightedPair !== null && cell.ew === highlightedPair;
                    const highlightCls = isNsHit
                      ? 'ring-2 ring-inset ring-sky-500 bg-sky-50 dark:bg-sky-950/50'
                      : isEwHit
                        ? 'ring-2 ring-inset ring-emerald-500 bg-emerald-50 dark:bg-emerald-950/50'
                        : activeRound === r
                          ? 'bg-emerald-50/40 dark:bg-emerald-950/20'
                          : '';
                    return (
                      <td
                        key={r}
                        title={`${nzCode}: ${cell.nsLabel} | ${owCode}: ${cell.ewLabel}`}
                        className={`px-2 py-1.5 align-top transition-colors ${highlightCls}`}
                      >
                        <div className="inline-flex items-center justify-center gap-0.5 font-bold text-slate-900 dark:text-slate-100">
                          {typeof cell.ns === 'number' ? (
                            <button
                              type="button"
                              onClick={() => handleTogglePair(cell.ns as number)}
                              className="hover:underline cursor-pointer"
                            >
                              {cell.ns}
                            </button>
                          ) : (
                            <span>{cell.ns}</span>
                          )}
                          <span className="text-slate-400 font-normal">–</span>
                          {typeof cell.ew === 'number' ? (
                            <button
                              type="button"
                              onClick={() => handleTogglePair(cell.ew as number)}
                              className="hover:underline cursor-pointer"
                            >
                              {cell.ew}
                            </button>
                          ) : (
                            <span>{cell.ew}</span>
                          )}
                        </div>
                        {showNames && (
                          <div className="text-[10px] leading-tight text-slate-600 dark:text-slate-400 truncate max-w-[120px] mx-auto">
                            {cell.nsLabel} / {cell.ewLabel}
                          </div>
                        )}
                        <div className="text-[10px] text-slate-500 dark:text-slate-400">
                          {boardsPrefix} {cell.boardRange}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
              {model.hasByeRow && (
                <tr data-testid="td-round-bye-row">
                  <td className="px-2.5 py-1.5 text-left font-semibold text-amber-900 dark:text-amber-200 border-r border-slate-200 dark:border-slate-800 bg-amber-50/70 dark:bg-amber-950/30">
                    {t('onlineTournaments.overzichtStilzitRij')}
                  </td>
                  {model.rounds.map((r) => {
                    const byePair = model.byeByRound[r];
                    const isByeHit = highlightedPair !== null && byePair === highlightedPair;
                    const byeLabel =
                      byePair !== null
                        ? model.pairs.find((p) => p.pairNo === byePair)?.label ?? `#${byePair}`
                        : '';
                    return (
                      <td
                        key={r}
                        title={byeLabel || undefined}
                        className={`px-2 py-1.5 transition-colors ${
                          isByeHit
                            ? 'ring-2 ring-inset ring-slate-400 bg-slate-200/80 dark:bg-slate-800 font-bold'
                            : 'bg-amber-50/30 dark:bg-amber-950/15'
                        }`}
                      >
                        {byePair !== null ? (
                          <button
                            type="button"
                            onClick={() => handleTogglePair(byePair)}
                            className="font-semibold text-amber-900 dark:text-amber-200 hover:underline cursor-pointer"
                          >
                            #{byePair}
                            {showNames ? ` ${byeLabel}` : ''}
                          </button>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div
          data-testid="td-round-pair-matrix"
          className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
        >
          <table className="w-full text-center border-collapse tabular-nums">
            <thead className="bg-slate-50 dark:bg-slate-800/70 text-[11px] text-slate-600 dark:text-slate-300">
              <tr>
                <th className="px-2.5 py-1.5 text-left font-semibold border-b border-r border-slate-200 dark:border-slate-800 min-w-[110px]">
                  #
                </th>
                {model.rounds.map((r) => (
                  <th
                    key={r}
                    className={`px-2 py-1.5 font-semibold border-b border-slate-200 dark:border-slate-800 min-w-[100px] ${
                      activeRound === r
                        ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-900 dark:text-emerald-200'
                        : ''
                    }`}
                  >
                    R{r}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {model.pairs.map((pair) => {
                const isRowSelected = highlightedPair === pair.pairNo;
                return (
                  <tr key={pair.pairNo}>
                    <td className="px-2.5 py-1.5 text-left border-r border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40">
                      <button
                        type="button"
                        onClick={() => handleTogglePair(pair.pairNo)}
                        className="font-bold text-slate-800 dark:text-slate-100 hover:underline cursor-pointer text-left"
                      >
                        #{pair.pairNo}
                        {showNames ? (
                          <span className="ml-1 font-normal text-[10px] text-slate-600 dark:text-slate-400">
                            {pair.label}
                          </span>
                        ) : null}
                      </button>
                    </td>
                    {model.rounds.map((r) => {
                      const cell = model.pairMatrix[pair.pairNo]?.[r];
                      if (!cell) {
                        return (
                          <td key={r} className="px-2 py-1.5 text-slate-400">
                            —
                          </td>
                        );
                      }
                      if (cell.kind === 'bye') {
                        return (
                          <td
                            key={r}
                            className={`px-2 py-1.5 ${
                              isRowSelected
                                ? 'ring-2 ring-inset ring-slate-400 bg-slate-200/80 dark:bg-slate-800'
                                : 'bg-amber-50/40 dark:bg-amber-950/20'
                            }`}
                          >
                            <span className="font-bold text-amber-900 dark:text-amber-200">
                              {t('onlineTournaments.byeLabel')}
                            </span>
                          </td>
                        );
                      }
                      const seatLabel = cell.seat === 'NS' ? nzCode : owCode;
                      const cellHighlight = isRowSelected
                        ? cell.seat === 'NS'
                          ? 'ring-2 ring-inset ring-sky-500 bg-sky-50 dark:bg-sky-950/50'
                          : 'ring-2 ring-inset ring-emerald-500 bg-emerald-50 dark:bg-emerald-950/50'
                        : '';
                      return (
                        <td
                          key={r}
                          title={cell.opponentLabel}
                          className={`px-2 py-1.5 align-top ${cellHighlight}`}
                        >
                          <div className="font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                            {formatDisplayTableId(cell.tableId)} · {seatLabel} vs {cell.opponent}
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400">
                            {boardsPrefix} {cell.boardRange}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
