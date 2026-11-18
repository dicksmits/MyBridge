import { useMemo, type ReactElement } from 'react';
import {
  BodType,
  Kleur,
  type Bid,
  type BiedContext,
} from '../../types/bidding';
import { checkBiedLegaliteit } from '../../engine/bidding';
import { getActiefJsonSysteem } from '../../engine/biddingEngine';
import { BiddingHistory } from './BiddingHistory';

import type { Hand, Deal } from '../../types/cards';

export interface BiddingBoxProps {
  huidigeBiedingHistorie: readonly Bid[];
  aanDeBeurt: 'Noord' | 'Oost' | 'Zuid' | 'West';
  onDoeBod: (bod: Bid) => void;
  gever?: 'Noord' | 'Oost' | 'Zuid' | 'West';
  isVergrendeld?: boolean;
  handen?: Partial<Record<'Noord' | 'Oost' | 'Zuid' | 'West', Hand>>;
  deal?: Deal;
  onSelectBod?: (bod: Bid, speler: 'Noord' | 'Oost' | 'Zuid' | 'West', index: number) => void;
  onInspectBod?: (bod: Bid, speler: 'Noord' | 'Oost' | 'Zuid' | 'West', index: number) => void;
}

const DENOMINATIES: { kleur: Kleur; label: string; symbool: string; isRood: boolean }[] = [
  { kleur: Kleur.Klaveren, label: 'Klaveren', symbool: '♣', isRood: false },
  { kleur: Kleur.Ruiten, label: 'Ruiten', symbool: '♦', isRood: true },
  { kleur: Kleur.Harten, label: 'Harten', symbool: '♥', isRood: true },
  { kleur: Kleur.Schoppen, label: 'Schoppen', symbool: '♠', isRood: false },
  { kleur: Kleur.SansAtout, label: 'Sans Atout', symbool: 'SA', isRood: false },
];

export function BiddingBox({
  huidigeBiedingHistorie,
  aanDeBeurt,
  onDoeBod,
  gever = 'Noord',
  isVergrendeld = false,
  handen,
  deal,
  onSelectBod,
  onInspectBod,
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

  // Speciale acties legaliteit via pure engine (volledig uitgeschakeld bij vergrendeling)
  const pasBod: Bid = { type: BodType.Pas };
  const dblBod: Bid = { type: BodType.Double };
  const rdblBod: Bid = { type: BodType.Redouble };

  const spelerEn =
    aanDeBeurt === 'Oost'
      ? 'east'
      : aanDeBeurt === 'West'
      ? 'west'
      : aanDeBeurt === 'Zuid'
      ? 'south'
      : 'north';
  const isPasLegaal = !isVergrendeld && checkBiedLegaliteit(pasBod, context) === 'legaal';
  const isDblLegaal = !isVergrendeld && checkBiedLegaliteit(dblBod, context) === 'legaal';
  const isRdblLegaal = !isVergrendeld && checkBiedLegaliteit(rdblBod, context) === 'legaal';
  const actiefJsonSysteem = getActiefJsonSysteem(spelerEn);

  const laatsteBodMetRegel = useMemo(() => {
    for (let i = huidigeBiedingHistorie.length - 1; i >= 0; i--) {
      const b = huidigeBiedingHistorie[i];
      if (b.analyse?.herkomst?.regelId || b.analyse?.herkomst?.regelNaam) {
        return b;
      }
    }
    return undefined;
  }, [huidigeBiedingHistorie]);

  return (
    <div
      data-testid="bidding-box-compact"
      className="grid grid-cols-1 lg:grid-cols-12 gap-5 bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs"
    >
      {/* Linker kolom: Biedbox Matrix (Niveaus 1 t/m 7 x 5 kleuren + Actieknoppen) */}
      <div className="lg:col-span-7 space-y-3">
        <div className="flex items-center justify-between pb-1.5 border-b border-slate-100 dark:border-slate-800 gap-2 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs sm:text-sm font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Biedbox (WBF Law 18)
            </span>
            <span className="text-xs text-slate-400">·</span>
            <span className="text-xs text-slate-600 dark:text-slate-300">
              Aan de beurt:{' '}
              <strong className="text-emerald-700 dark:text-emerald-400 font-semibold">{aanDeBeurt}</strong>
            </span>
            {isVergrendeld && (
              <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 animate-pulse">
                Biedbox vergrendeld (robot aan de beurt)
              </span>
            )}
          </div>
          <span
            data-testid="actief-biedsysteem-badge"
            className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700"
            title={`Actief biedsysteem (${actiefJsonSysteem.id})`}
          >
            Systeem: {actiefJsonSysteem.naam}
          </span>
        </div>

        {laatsteBodMetRegel?.analyse && (
          <div
            data-testid="laatste-bod-regel-badge"
            className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/50 border border-emerald-200/80 dark:border-emerald-800 text-[11px] text-emerald-950 dark:text-emerald-200"
          >
            <span className="truncate">
              Laatste regel: <strong>{laatsteBodMetRegel.analyse.herkomst.regelNaam ?? 'Biedregel'}</strong>
            </span>
            {laatsteBodMetRegel.analyse.herkomst.regelId && (
              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-white dark:bg-slate-900 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-700 shrink-0">
                {laatsteBodMetRegel.analyse.herkomst.regelId}
              </span>
            )}
          </div>
        )}

        {/* Actieknoppen: Pas, X (Double), XX (Redouble) */}
        <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => onDoeBod(pasBod)}
            disabled={!isPasLegaal}
            className="h-8 sm:h-9 px-3 rounded-lg font-bold text-xs uppercase tracking-wide transition-all shadow-xs bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer active:scale-95"
          >
            Pas
          </button>
          <button
            type="button"
            onClick={() => onDoeBod(dblBod)}
            disabled={!isDblLegaal}
            className="h-8 sm:h-9 px-3 rounded-lg font-bold text-xs uppercase tracking-wide transition-all shadow-xs bg-red-600 hover:bg-red-700 text-white disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer active:scale-95"
          >
            X
          </button>
          <button
            type="button"
            onClick={() => onDoeBod(rdblBod)}
            disabled={!isRdblLegaal}
            className="h-8 sm:h-9 px-3 rounded-lg font-bold text-xs uppercase tracking-wide transition-all shadow-xs bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer active:scale-95"
          >
            XX
          </button>
        </div>

        {/* Biedmatrix: 7 rijen (niveaus 1 t/m 7) over 5 kolommen (♣, ♦, ♥, ♠, SA) */}
        <div className="space-y-1 font-mono">
          {[1, 2, 3, 4, 5, 6, 7].map((niveau) => (
            <div key={niveau} className="grid grid-cols-5 gap-1">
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
                    className={`h-7 sm:h-8 px-1 text-center font-bold text-xs sm:text-sm rounded-md border transition-all ${
                      denom.isRood
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-slate-900 dark:text-slate-100'
                    } ${
                      isLegaal
                        ? 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-700 hover:border-slate-400 dark:hover:border-slate-500 hover:shadow-xs active:translate-y-0 cursor-pointer'
                        : 'bg-slate-100/50 dark:bg-slate-800/30 border-slate-200/50 dark:border-slate-800 opacity-30 cursor-not-allowed'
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

      {/* Rechter kolom: Biedhistorie (Veilingverloop per Windrichting via BiddingHistory) */}
      <div className="lg:col-span-5 border-t lg:border-t-0 lg:border-l border-slate-100 dark:border-slate-800 lg:pl-5">
        <BiddingHistory
          biedingen={huidigeBiedingHistorie}
          gever={gever}
          aanDeBeurt={aanDeBeurt}
          isCompact={true}
          handen={handen}
          deal={deal}
          onSelectBod={onSelectBod}
          onInspectBod={onInspectBod}
        />
      </div>
    </div>
  );
}
