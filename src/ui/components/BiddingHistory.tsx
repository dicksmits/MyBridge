import { useMemo, type ReactElement } from 'react';
import {
  BodType,
  Kleur,
  type Bid,
} from '../../types/bidding';

export interface BiddingHistoryProps {
  biedingen: readonly Bid[];
  gever?: 'Noord' | 'Oost' | 'Zuid' | 'West';
  aanDeBeurt?: 'Noord' | 'Oost' | 'Zuid' | 'West';
  isCompact?: boolean;
}

const DENOMINATIES: { kleur: Kleur; label: string; symbool: string; isRood: boolean }[] = [
  { kleur: Kleur.Klaveren, label: 'Klaveren', symbool: '♣', isRood: false },
  { kleur: Kleur.Ruiten, label: 'Ruiten', symbool: '♦', isRood: true },
  { kleur: Kleur.Harten, label: 'Harten', symbool: '♥', isRood: true },
  { kleur: Kleur.Schoppen, label: 'Schoppen', symbool: '♠', isRood: false },
  { kleur: Kleur.SansAtout, label: 'Sans Atout', symbool: 'SA', isRood: false },
];

const WINDRICHTINGEN: ('Noord' | 'Oost' | 'Zuid' | 'West')[] = [
  'Noord',
  'Oost',
  'Zuid',
  'West',
];

export function formatteerBod(bod: Bid): { tekst: string; isRood: boolean; kleurCode?: string } {
  if (bod.type === BodType.Pas) {
    return { tekst: 'Pas', isRood: false, kleurCode: 'text-emerald-700' };
  }
  if (bod.type === BodType.Double) {
    return { tekst: 'X', isRood: true, kleurCode: 'text-red-600 font-bold' };
  }
  if (bod.type === BodType.Redouble) {
    return { tekst: 'XX', isRood: false, kleurCode: 'text-blue-600 font-bold' };
  }
  const denom = DENOMINATIES.find((d) => d.kleur === bod.kleur);
  const symbool = denom ? denom.symbool : '';
  const isRood = denom ? denom.isRood : false;
  return {
    tekst: `${bod.niveau}${symbool}`,
    isRood,
    kleurCode: isRood ? 'text-red-600' : 'text-slate-900',
  };
}

export function BiddingHistory({
  biedingen,
  gever = 'Noord',
  aanDeBeurt,
  isCompact = true,
}: BiddingHistoryProps): ReactElement {
  const cellPadding = isCompact ? 'py-1 px-1.5' : 'py-2 px-2';
  // Bouw de veilingtabel per windrichting
  const veilingRijen = useMemo(() => {
    const startIdx = WINDRICHTINGEN.indexOf(gever);
    const slots: (Bid | null)[] = [];

    // Vul eventuele lege plekken vóór de gever aan
    for (let i = 0; i < startIdx; i++) {
      slots.push(null);
    }

    for (const bod of biedingen) {
      slots.push(bod);
    }

    // Verdeel in rijen van 4 (Noord, Oost, Zuid, West)
    const rijen: (Bid | null)[][] = [];
    for (let i = 0; i < slots.length; i += 4) {
      const rij = slots.slice(i, i + 4);
      while (rij.length < 4) {
        rij.push(null);
      }
      rijen.push(rij);
    }
    return rijen;
  }, [biedingen, gever]);

  // Verzamel alle gealerteerde biedingen met hun bieder (berekend via gever offset)
  const gealerteerdeBiedingen = useMemo(() => {
    const startIdx = WINDRICHTINGEN.indexOf(gever);
    return biedingen
      .map((bod, idx) => {
        const speler = WINDRICHTINGEN[(startIdx + idx) % 4];
        return { bod, speler };
      })
      .filter((item) => item.bod.alert || Boolean(item.bod.uitleg));
  }, [biedingen, gever]);

  return (
    <div
      data-testid="bidding-history-table"
      className="flex flex-col gap-2.5 w-full"
    >
      <div className="flex items-center justify-between pb-1.5 border-b border-slate-100">
        <span className="text-xs sm:text-sm font-bold tracking-tight text-slate-900">
          Veilinghistorie
        </span>
        <span className="text-[11px] text-slate-400 font-mono">
          Gever: {gever}
        </span>
      </div>

      {/* Scrollbare overzichtscontainer voor langere veilingen */}
      <div className="border border-slate-200 rounded-xl overflow-hidden bg-slate-50/50 max-h-52 overflow-y-auto">
        <table className="w-full text-center text-xs border-collapse">
          <thead className="sticky top-0 z-10">
            <tr className="bg-slate-100 border-b border-slate-200 font-semibold text-slate-700">
              {WINDRICHTINGEN.map((w) => (
                <th
                  key={w}
                  className={`py-1.5 px-1 font-sans text-[11px] ${
                    aanDeBeurt === w
                      ? 'bg-emerald-100 text-emerald-900 font-bold'
                      : ''
                  }`}
                >
                  {w}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white font-mono">
            {veilingRijen.length === 0 ? (
              <tr>
                <td
                  colSpan={4}
                  className="py-5 text-slate-400 italic text-xs font-sans"
                >
                  Nog geen biedingen geplaatst
                </td>
              </tr>
            ) : (
              veilingRijen.map((rij, rIdx) => (
                <tr key={rIdx} className="hover:bg-slate-50/50">
                  {rij.map((slot, sIdx) => {
                    if (!slot) {
                      return (
                        <td
                          key={sIdx}
                          className={`${cellPadding} text-slate-300 select-none text-xs`}
                        >
                          —
                        </td>
                      );
                    }
                    const info = formatteerBod(slot);
                    return (
                      <td
                        key={sIdx}
                        className={`${cellPadding} font-semibold text-xs ${info.kleurCode ?? ''}`}
                      >
                        <span className="inline-flex items-center justify-center gap-1">
                          {info.tekst}
                          {slot.alert && (
                            <span
                              className="inline-flex items-center justify-center w-3.5 h-3.5 text-[10px] font-bold bg-amber-500 text-white rounded-full shadow-xs"
                              title={slot.uitleg ?? 'Conventioneel bod (Alert conform WBF Law 40)'}
                            >
                              !
                            </span>
                          )}
                        </span>
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Alerts & Uitleg Tray (WBF Law 40) */}
      {gealerteerdeBiedingen.length > 0 && (
        <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-xl space-y-1.5 text-xs">
          <div className="flex items-center gap-1.5 font-bold text-amber-900">
            <span className="w-4 h-4 rounded-full bg-amber-500 text-white flex items-center justify-center text-[10px] font-bold">
              !
            </span>
            <span>Alerts &amp; Conventies (WBF Law 40)</span>
          </div>
          <ul className="divide-y divide-amber-200/50 max-h-28 overflow-y-auto">
            {gealerteerdeBiedingen.map((item, idx) => (
              <li key={idx} className="py-1 flex flex-col gap-0.5">
                <div className="flex items-center justify-between font-semibold text-slate-800">
                  <span className="font-mono">
                    {formatteerBod(item.bod).tekst}
                  </span>
                  <span className="text-slate-500 text-[11px]">{item.speler}</span>
                </div>
                {item.bod.uitleg && (
                  <div className="text-amber-900 text-[11px] italic">
                    {item.bod.uitleg}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
