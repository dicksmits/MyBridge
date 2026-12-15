import type { ReactElement } from 'react';
import type { CompletedTrick, SpelerWindrichting } from '../../types/gameHistory';
import type { CardPlayTrace, TraceSeatCode } from '../../types/cardPlayTracing';
import type { KaartSetOptie } from '../../utils/playerPreferences';
import { getSuitColorClass, getSuitSymbol } from '../../utils/suitColors';
import { useTranslation } from '../../i18n';
import { formatHonneur, formatWindrichting } from '../../i18n/bridgeFormat';

export interface TrickPlaySelection {
  slagNummer: number;
  zetInSlag: 1 | 2 | 3 | 4;
  speler: SpelerWindrichting;
  traceId: string | null;
}

export interface AnalyseTrickTableProps {
  slagen: readonly CompletedTrick[];
  cardPlayTraces?: readonly CardPlayTrace[];
  kaartSet?: KaartSetOptie;
  activeTrickNumber?: number | null;
  activePlayIndex?: number | null;
  activeTraceId?: string | null;
  onSelectPlay?: (selection: TrickPlaySelection) => void;
  emptyMessage?: string;
  hideHeader?: boolean;
}

const SEAT_COLUMNS: readonly {
  speler: SpelerWindrichting;
  code: TraceSeatCode;
}[] = [
  { speler: 'Noord', code: 'N' },
  { speler: 'Oost', code: 'O' },
  { speler: 'Zuid', code: 'Z' },
  { speler: 'West', code: 'W' },
];

const SPELER_NAAR_SEAT: Readonly<Record<SpelerWindrichting, TraceSeatCode>> = {
  Noord: 'N',
  Oost: 'O',
  Zuid: 'Z',
  West: 'W',
};

function vindTraceVoorZet(
  traces: readonly CardPlayTrace[] | undefined,
  slagNummer: number,
  zetInSlag: number,
  speler: SpelerWindrichting
): CardPlayTrace | undefined {
  if (!traces || traces.length === 0) return undefined;
  const seat = SPELER_NAAR_SEAT[speler];
  return (
    traces.find(
      (t) =>
        t.context.trickNumber === slagNummer &&
        t.context.playIndexInTrick === zetInSlag &&
        t.context.seat === seat
    ) ??
    traces.find(
      (t) => t.context.trickNumber === slagNummer && t.context.seat === seat
    )
  );
}

const VOLLEDIGE_RANG_NAAM: Readonly<
  Record<'nl' | 'en' | 'fr', Readonly<Record<string, string>>>
> = {
  nl: { A: 'Aas', K: 'Heer', Q: 'Vrouw', J: 'Boer', T: '10', '10': '10' },
  en: { A: 'Ace', K: 'King', Q: 'Queen', J: 'Jack', T: '10', '10': '10' },
  fr: { A: 'As', K: 'Roi', Q: 'Dame', J: 'Valet', T: '10', '10': '10' },
};

function formatVolledigeRangNaam(rang: string, taal: 'nl' | 'en' | 'fr'): string {
  const code = String(rang).trim().toUpperCase();
  return VOLLEDIGE_RANG_NAAM[taal]?.[code] ?? code;
}

export function AnalyseTrickTable({
  slagen,
  cardPlayTraces,
  kaartSet,
  activeTrickNumber = null,
  activePlayIndex = null,
  activeTraceId = null,
  onSelectPlay,
  emptyMessage,
  hideHeader = false,
}: AnalyseTrickTableProps): ReactElement {
  const { t, taal } = useTranslation();
  const resolvedEmptyMessage = emptyMessage ?? t('analysetafel.trickTable.leeg');

  if (slagen.length === 0) {
    return (
      <div
        data-testid="analyse-trick-table"
        className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-center text-xs text-slate-500 dark:text-slate-400"
      >
        {resolvedEmptyMessage}
      </div>
    );
  }

  return (
    <div
      data-testid="analyse-trick-table"
      className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden bg-white dark:bg-slate-900"
    >
      {!hideHeader && (
        <div className="px-3 py-1.5 bg-slate-50 dark:bg-slate-800/90 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between text-[11px]">
          <span className="font-bold text-slate-800 dark:text-slate-100">
            {t('analysetafel.trickTable.kop', { count: slagen.length })}
          </span>
          <span className="text-slate-500 dark:text-slate-400">
            {t('analysetafel.trickTable.klikTip')}
          </span>
        </div>
      )}
      <div className="max-h-72 overflow-y-auto">
        <table className="w-full table-fixed text-center text-xs border-collapse">
          <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold">
            <tr>
              <th className="py-2 px-1.5 w-11 text-center font-mono text-[11px] text-slate-500 dark:text-slate-400">
                #
              </th>
              {SEAT_COLUMNS.map((col) => (
                <th
                  key={col.code}
                  className="py-2 px-1.5 text-center font-sans text-[11px] tracking-wide"
                >
                  {formatWindrichting(col.speler, taal)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800 bg-white dark:bg-slate-900">
            {slagen.map((slag) => {
              const uitkomstSpeler = slag.uitkomst ?? slag.kaarten[0]?.speler;
              const isRowActive = activeTrickNumber === slag.slagNummer;

              const handleSpringNaarSlag = () => {
                if (!onSelectPlay) return;
                const laatsteIdx = Math.max(0, slag.kaarten.length - 1);
                const laatsteKaart = slag.kaarten[laatsteIdx];
                const zetInSlag = Math.max(1, Math.min(4, slag.kaarten.length || 1)) as 1 | 2 | 3 | 4;
                const speler = laatsteKaart?.speler ?? slag.winnaar;
                const matchingTrace = vindTraceVoorZet(
                  cardPlayTraces,
                  slag.slagNummer,
                  zetInSlag,
                  speler
                );
                onSelectPlay({
                  slagNummer: slag.slagNummer,
                  zetInSlag,
                  speler,
                  traceId: matchingTrace?.id ?? null,
                });
              };

              return (
                <tr
                  key={slag.slagNummer}
                  data-testid={`trick-row-${slag.slagNummer}`}
                  className={
                    isRowActive
                      ? 'bg-emerald-50/50 dark:bg-slate-800/80'
                      : 'even:bg-slate-50/60 dark:even:bg-slate-800/30 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }
                >
                  <td className="py-1 px-1 font-mono text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums border-r border-slate-100 dark:border-slate-800">
                    <button
                      type="button"
                      data-testid={`trick-jump-btn-${slag.slagNummer}`}
                      onClick={handleSpringNaarSlag}
                      title={t('analysetafel.trickTable.springNaarSlag', {
                        nr: slag.slagNummer,
                      })}
                      className={`min-w-[34px] min-h-[40px] px-1.5 py-1 rounded font-mono text-xs font-bold tabular-nums transition-colors cursor-pointer ${
                        isRowActive
                          ? 'bg-[#1E5631] text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-emerald-100 dark:hover:bg-emerald-900/50'
                      }`}
                    >
                      {slag.slagNummer}
                    </button>
                  </td>

                  {SEAT_COLUMNS.map((col) => {
                    const idxInTrick = slag.kaarten.findIndex(
                      (item) => item.speler === col.speler
                    );

                    if (idxInTrick < 0) {
                      return (
                        <td
                          key={col.code}
                          data-testid={`trick-cell-${slag.slagNummer}-${col.code}`}
                          className="py-1.5 px-1.5 text-slate-300 dark:text-slate-600 font-mono select-none"
                        >
                          —
                        </td>
                      );
                    }

                    const kaartItem = slag.kaarten[idxInTrick];
                    const zetInSlag = (idxInTrick + 1) as 1 | 2 | 3 | 4;
                    const isUitkomst = kaartItem.speler === uitkomstSpeler;
                    const isWinnaar = kaartItem.speler === slag.winnaar;
                    const matchingTrace = vindTraceVoorZet(
                      cardPlayTraces,
                      slag.slagNummer,
                      zetInSlag,
                      col.speler
                    );

                    const isSelected =
                      (activeTraceId !== null &&
                        matchingTrace !== undefined &&
                        matchingTrace.id === activeTraceId) ||
                      (activeTrickNumber === slag.slagNummer &&
                        activePlayIndex === zetInSlag);

                    const suitColorClass = getSuitColorClass(
                      kaartItem.kaart.kleur,
                      kaartSet
                    );
                    const suitSymbol = getSuitSymbol(kaartItem.kaart.kleur);
                    const rankLetter = formatHonneur(kaartItem.kaart.rang, taal);
                    const rankVolledig = formatVolledigeRangNaam(
                      kaartItem.kaart.rang,
                      taal
                    );
                    const spelerVolledig = formatWindrichting(col.speler, taal, {
                      volledig: true,
                    });

                    return (
                      <td key={col.code} className="p-0.5">
                        <button
                          type="button"
                          data-testid={`trick-cell-${slag.slagNummer}-${col.code}`}
                          data-uitkomst={isUitkomst ? 'true' : undefined}
                          data-winnaar={isWinnaar ? 'true' : undefined}
                          onClick={() =>
                            onSelectPlay?.({
                              slagNummer: slag.slagNummer,
                              zetInSlag,
                              speler: col.speler,
                              traceId: matchingTrace?.id ?? null,
                            })
                          }
                          title={[
                            `${t('analysetafel.slagKnop')} ${slag.slagNummer} · ${spelerVolledig}: ${suitSymbol} ${rankVolledig}`,
                            isUitkomst ? t('analysetafel.trickTable.uitkomst') : '',
                            isWinnaar ? t('analysetafel.trickTable.slagwinnaar') : '',
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                          aria-label={`${spelerVolledig}: ${suitSymbol} ${rankVolledig}`}
                          className={`w-full min-h-[40px] py-1.5 px-1.5 rounded-md font-mono text-xs inline-flex items-center justify-center gap-0.5 transition-colors cursor-pointer whitespace-nowrap tabular-nums border ${
                            isSelected
                              ? 'ring-2 ring-emerald-600 dark:ring-emerald-500 bg-emerald-100/80 dark:bg-emerald-950/70 border-emerald-400 dark:border-emerald-600 font-bold'
                              : isWinnaar
                              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-700 font-bold hover:bg-emerald-100/70 dark:hover:bg-emerald-950/60'
                              : isUitkomst
                              ? 'bg-sky-50/60 dark:bg-sky-950/40 border-sky-300 dark:border-sky-700 hover:bg-sky-100/60 dark:hover:bg-sky-950/60'
                              : 'bg-white dark:bg-slate-800/80 border-transparent hover:bg-slate-100 dark:hover:bg-slate-700 hover:border-slate-200 dark:hover:border-slate-600'
                          }`}
                        >
                          {isUitkomst && (
                            <span
                              className="text-[10px] text-sky-700 dark:text-sky-400 font-sans leading-none"
                              aria-label={t('analysetafel.trickTable.uitkomst')}
                            >
                              ▸
                            </span>
                          )}
                          <span className={suitColorClass}>{suitSymbol}</span>
                          <span className="text-slate-900 dark:text-slate-100">{rankLetter}</span>
                          {isWinnaar && (
                            <span
                              className="text-[10px] text-emerald-700 dark:text-emerald-400 font-sans leading-none ml-0.5"
                              aria-label={t('analysetafel.trickTable.winnaarAria')}
                            >
                              ✓
                            </span>
                          )}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Compacte legenda voor uitkomst en slagwinnaar */}
      <div className="px-2.5 py-1 bg-slate-50 dark:bg-slate-800/80 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between text-[10px] text-slate-600 dark:text-slate-300">
        <span className="inline-flex items-center gap-1">
          <span className="text-sky-700 dark:text-sky-400 font-bold">▸</span>{' '}
          {t('analysetafel.trickTable.uitkomst')}
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="text-[#1E5631] dark:text-emerald-400 font-bold">✓</span>{' '}
          {t('analysetafel.trickTable.slagwinnaar')}
        </span>
      </div>
    </div>
  );
}
