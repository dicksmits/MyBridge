import { useMemo, type ReactElement } from 'react';
import {
  BodType,
  Kleur,
  type Bid,
  type BiedContext,
} from '../../types/bidding';
import { checkBiedLegaliteit } from '../../engine/bidding';

export interface BiddingBoxProps {
  huidigeBiedingHistorie: readonly Bid[];
  aanDeBeurt: 'Noord' | 'Oost' | 'Zuid' | 'West';
  onDoeBod: (bod: Bid) => void;
  gever?: 'Noord' | 'Oost' | 'Zuid' | 'West';
  isVergrendeld?: boolean;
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

function formatteerBod(bod: Bid): { tekst: string; isRood: boolean; kleurCode?: string } {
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

export function BiddingBox({
  huidigeBiedingHistorie,
  aanDeBeurt,
  onDoeBod,
  gever = 'Noord',
  isVergrendeld = false,
}: BiddingBoxProps): ReactElement {
  // Construeer de BiedContext op basis van het verloop (exclusief voor engine-validatie)
  const context = useMemo<BiedContext>(() => {
    let isGedoubleerd = false;
    let isRegedoubleerd = false;

    // Bepaal de double/redouble status uit het actuele verloop
    for (let i = huidigeBiedingHistorie.length - 1; i >= 0; i--) {
      const b = huidigeBiedingHistorie[i];
      if (b.type === BodType.Bod) {
        break;
      }
      if (b.type === BodType.Double) {
        isGedoubleerd = true;
        break;
      }
      if (b.type === BodType.Redouble) {
        isGedoubleerd = true;
        isRegedoubleerd = true;
        break;
      }
    }

    return {
      biedverloop: [...huidigeBiedingHistorie],
      isAanBod: true,
      isGedoubleerd,
      isRegedoubleerd,
    };
  }, [huidigeBiedingHistorie]);

  // Bouw de veilingtabel per windrichting
  const veilingRijen = useMemo(() => {
    const startIdx = WINDRICHTINGEN.indexOf(gever);
    const slots: (Bid | null)[] = [];

    // Vul eventuele lege plekken vóór de gever aan
    for (let i = 0; i < startIdx; i++) {
      slots.push(null);
    }

    for (const bod of huidigeBiedingHistorie) {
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
  }, [huidigeBiedingHistorie, gever]);

  // Verzamel alle gealerteerde biedingen met hun bieder (berekend via gever offset)
  const gealerteerdeBiedingen = useMemo(() => {
    const startIdx = WINDRICHTINGEN.indexOf(gever);
    return huidigeBiedingHistorie
      .map((bod, idx) => {
        const speler = WINDRICHTINGEN[(startIdx + idx) % 4];
        return { bod, speler };
      })
      .filter((item) => item.bod.alert || Boolean(item.bod.uitleg));
  }, [huidigeBiedingHistorie, gever]);

  // Speciale acties legaliteit via pure engine (volledig uitgeschakeld bij vergrendeling)
  const pasBod: Bid = { type: BodType.Pas };
  const dblBod: Bid = { type: BodType.Double };
  const rdblBod: Bid = { type: BodType.Redouble };

  const isPasLegaal = !isVergrendeld && checkBiedLegaliteit(pasBod, context) === 'legaal';
  const isDblLegaal = !isVergrendeld && checkBiedLegaliteit(dblBod, context) === 'legaal';
  const isRdblLegaal = !isVergrendeld && checkBiedLegaliteit(rdblBod, context) === 'legaal';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
      {/* Linker kolom: Biedbox Matrix (Niveaus 1 t/m 7 x 5 kleuren + Actieknoppen) */}
      <div className="lg:col-span-8 space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-slate-100">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-bold tracking-tight text-slate-900">
              Biedbox (WBF Law 18)
            </span>
            <span className="text-xs text-slate-400">·</span>
            <span className="text-xs text-slate-600">
              Aan de beurt:{' '}
              <strong className="text-emerald-700 font-semibold">{aanDeBeurt}</strong>
            </span>
            {isVergrendeld && (
              <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200 animate-pulse">
                Biedbox vergrendeld (robot aan de beurt)
              </span>
            )}
          </div>
        </div>

        {/* Actieknoppen: Pas, X (Double), XX (Redouble) */}
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => onDoeBod(pasBod)}
            disabled={!isPasLegaal}
            className="py-2.5 px-3 rounded-lg font-bold text-xs uppercase tracking-wide transition-all shadow-xs bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer active:scale-95"
          >
            Pas
          </button>
          <button
            type="button"
            onClick={() => onDoeBod(dblBod)}
            disabled={!isDblLegaal}
            className="py-2.5 px-3 rounded-lg font-bold text-xs uppercase tracking-wide transition-all shadow-xs bg-red-600 hover:bg-red-700 text-white disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer active:scale-95"
          >
            X
          </button>
          <button
            type="button"
            onClick={() => onDoeBod(rdblBod)}
            disabled={!isRdblLegaal}
            className="py-2.5 px-3 rounded-lg font-bold text-xs uppercase tracking-wide transition-all shadow-xs bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer active:scale-95"
          >
            XX
          </button>
        </div>

        {/* Biedmatrix: 7 rijen (niveaus 1 t/m 7) over 5 kolommen (♣, ♦, ♥, ♠, SA) */}
        <div className="space-y-1.5 font-mono">
          {[1, 2, 3, 4, 5, 6, 7].map((niveau) => (
            <div key={niveau} className="grid grid-cols-5 gap-1.5">
              {DENOMINATIES.map((denom) => {
                const kandidaatBod: Bid = {
                  type: BodType.Bod,
                  niveau,
                  kleur: denom.kleur,
                };

                // Legaliteitscheck via pure engine functie
                const isLegaal = !isVergrendeld && checkBiedLegaliteit(kandidaatBod, context) === 'legaal';
                const bodLabel = `${niveau}${denom.symbool}`;

                return (
                  <button
                    key={`${niveau}-${denom.kleur}`}
                    type="button"
                    onClick={() => onDoeBod(kandidaatBod)}
                    disabled={!isLegaal}
                    title={`${niveau} ${denom.label}`}
                    className={`py-2 px-1 text-center font-bold text-sm rounded-lg border transition-all ${
                      denom.isRood ? 'text-red-600' : 'text-slate-900'
                    } ${
                      isLegaal
                        ? 'bg-slate-50 border-slate-200 hover:bg-white hover:border-slate-400 hover:shadow-xs hover:-translate-y-0.5 active:translate-y-0 cursor-pointer'
                        : 'bg-slate-100/50 border-slate-200/50 opacity-30 cursor-not-allowed'
                    }`}
                  >
                    {bodLabel}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Rechter kolom: Biedhistorie (Veilingverloop per Windrichting) */}
      <div className="lg:col-span-4 border-t lg:border-t-0 lg:border-l border-slate-100 lg:pl-6 space-y-3">
        <div className="flex items-center justify-between pb-2 border-b border-slate-100">
          <span className="text-sm font-bold tracking-tight text-slate-900">
            Veilinghistorie
          </span>
          <span className="text-xs text-slate-400 font-mono">
            Gever: {gever}
          </span>
        </div>

        <div className="border border-slate-200 rounded-xl overflow-hidden bg-slate-50/50">
          <table className="w-full text-center text-xs border-collapse">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-200 font-semibold text-slate-700">
                {WINDRICHTINGEN.map((w) => (
                  <th
                    key={w}
                    className={`py-2 px-1 font-sans ${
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
                    className="py-6 text-slate-400 italic text-xs font-sans"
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
                            className="py-2 px-1 text-slate-300 select-none"
                          >
                            —
                          </td>
                        );
                      }
                      const info = formatteerBod(slot);
                      return (
                        <td
                          key={sIdx}
                          className={`py-2 px-1 font-semibold ${info.kleurCode ?? ''}`}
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
          <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl space-y-2 text-xs">
            <div className="flex items-center gap-1.5 font-bold text-amber-900">
              <span className="w-4 h-4 rounded-full bg-amber-500 text-white flex items-center justify-center text-[10px] font-bold">
                !
              </span>
              <span>Alerts &amp; Conventies (WBF Law 40)</span>
            </div>
            <ul className="divide-y divide-amber-200/50">
              {gealerteerdeBiedingen.map((item, idx) => (
                <li key={idx} className="py-1.5 flex flex-col gap-0.5">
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
    </div>
  );
}
