import type { ReactElement } from 'react';
import type { CompletedTrick, SpelerWindrichting } from '../../types/gameHistory';
import type { CardPlayTrace, TraceSeatCode } from '../../types/cardPlayTracing';
import type { KaartSetOptie } from '../../utils/playerPreferences';
import { getSuitColorClass, getSuitSymbol } from '../../utils/suitColors';
import { RANG_NEDERLANDS } from '../bridgeConstants';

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

export function AnalyseTrickTable({
  slagen,
  cardPlayTraces,
  kaartSet,
  activeTrickNumber = null,
  activePlayIndex = null,
  activeTraceId = null,
  onSelectPlay,
  emptyMessage = 'Nog geen slagen gespeeld.',
}: AnalyseTrickTableProps): ReactElement {
  if (slagen.length === 0) {
    return (
      <div
        data-testid="analyse-trick-table"
        className="p-4 rounded-xl border border-slate-200 bg-slate-50 text-center text-xs text-slate-500"
      >
        {emptyMessage}
      </div>
    );
  }

  return (
    <div
      data-testid="analyse-trick-table"
      className="border border-slate-200 rounded-xl overflow-hidden bg-white"
    >
      <div className="max-h-72 overflow-y-auto">
        <table className="w-full text-center text-xs border-collapse">
          <thead className="sticky top-0 z-10 bg-slate-100 border-b border-slate-200 text-slate-700 font-semibold">
            <tr>
              <th className="py-2 px-2 w-10 text-center font-mono text-[11px] text-slate-500">
                #
              </th>
              {SEAT_COLUMNS.map((col) => (
                <th
                  key={col.code}
                  className="py-2 px-2 text-center font-sans text-[11px] tracking-wide"
                >
                  {col.code}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {slagen.map((slag) => {
              const uitkomstSpeler = slag.uitkomst ?? slag.kaarten[0]?.speler;
              const isRowActive = activeTrickNumber === slag.slagNummer;

              return (
                <tr
                  key={slag.slagNummer}
                  className={isRowActive ? 'bg-slate-50/90' : 'hover:bg-slate-50/50'}
                >
                  <td className="py-1.5 px-2 font-mono text-[11px] font-semibold text-slate-500 tabular-nums border-r border-slate-100">
                    {slag.slagNummer}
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
                          className="py-1.5 px-1.5 text-slate-300 font-mono select-none"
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
                    const rankLetter =
                      RANG_NEDERLANDS[kaartItem.kaart.rang]?.letter ??
                      String(kaartItem.kaart.rang);

                    return (
                      <td key={col.code} className="p-1">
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
                            `Slag ${slag.slagNummer} · ${col.speler}: ${suitSymbol}${rankLetter}`,
                            isUitkomst ? 'Uitkomst' : '',
                            isWinnaar ? 'Slagwinnaar' : '',
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                          className={`w-full py-1 px-1.5 rounded-md font-mono text-xs inline-flex items-center justify-center gap-0.5 transition-colors cursor-pointer whitespace-nowrap tabular-nums border ${
                            isSelected
                              ? 'ring-2 ring-emerald-600 bg-emerald-100/80 border-emerald-400 font-bold'
                              : isWinnaar
                              ? 'bg-emerald-50 border-emerald-300 font-bold hover:bg-emerald-100/70'
                              : isUitkomst
                              ? 'bg-sky-50/60 border-sky-300 hover:bg-sky-100/60'
                              : 'bg-white border-transparent hover:bg-slate-100 hover:border-slate-200'
                          }`}
                        >
                          {isUitkomst && (
                            <span
                              className="text-[10px] text-sky-700 font-sans leading-none"
                              aria-label="Uitkomst"
                            >
                              ▸
                            </span>
                          )}
                          <span className={suitColorClass}>{suitSymbol}</span>
                          <span className="text-slate-900">{rankLetter}</span>
                          {isWinnaar && (
                            <span
                              className="text-[10px] text-emerald-700 font-sans leading-none ml-0.5"
                              aria-label="Winnaar"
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
      <div className="px-3 py-1.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-600">
        <span className="inline-flex items-center gap-1">
          <span className="text-sky-700 font-bold">▸</span> Uitkomst
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="text-emerald-700 font-bold">✓</span> Slagwinnaar
        </span>
      </div>
    </div>
  );
}
