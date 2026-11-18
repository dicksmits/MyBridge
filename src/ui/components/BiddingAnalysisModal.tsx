import type { ReactElement } from 'react';
import { X, AlertCircle, Award, Shield, Compass, BookOpen } from 'lucide-react';
import {
  BodType,
  Kleur as BiedKleur,
  type Bid,
  type BiedAnalyse,
} from '../../types/bidding';
import { Kleur as CardsKleur, type Kaart } from '../../types/cards';

export interface BiddingAnalysisModalProps {
  analyse: BiedAnalyse;
  bod: Bid;
  onClose: () => void;
}

const DENOMINATIES: Record<BiedKleur, { label: string; symbool: string; isRood: boolean }> = {
  [BiedKleur.Klaveren]: { label: 'Klaveren', symbool: '♣', isRood: false },
  [BiedKleur.Ruiten]: { label: 'Ruiten', symbool: '♦', isRood: true },
  [BiedKleur.Harten]: { label: 'Harten', symbool: '♥', isRood: true },
  [BiedKleur.Schoppen]: { label: 'Schoppen', symbool: '♠', isRood: false },
  [BiedKleur.SansAtout]: { label: 'Sans Atout', symbool: 'SA', isRood: false },
};

function formatteerBodTekst(bod: Bid): { label: string; isRood: boolean; badgeClass: string } {
  if (bod.type === BodType.Pas) {
    return { label: 'Pas', isRood: false, badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-300' };
  }
  if (bod.type === BodType.Double) {
    return { label: 'X', isRood: true, badgeClass: 'bg-red-100 text-red-800 border-red-300' };
  }
  if (bod.type === BodType.Redouble) {
    return { label: 'XX', isRood: false, badgeClass: 'bg-blue-100 text-blue-800 border-blue-300' };
  }
  const denom = bod.kleur ? DENOMINATIES[bod.kleur] : null;
  const symbool = denom ? denom.symbool : '';
  const isRood = denom ? denom.isRood : false;
  return {
    label: `${bod.niveau}${symbool}`,
    isRood,
    badgeClass: isRood
      ? 'bg-rose-50 text-rose-700 border-rose-300'
      : 'bg-slate-100 text-slate-900 border-slate-300',
  };
}

export function BiddingAnalysisModal({
  analyse,
  bod,
  onClose,
}: BiddingAnalysisModalProps): ReactElement {
  const bodInfo = formatteerBodTekst(bod);
  const { beoordeling, herkomst, hand, speler, alert, uitleg } = analyse;

  // Sorteer hand per kleur: ♠, ♥, ♦, ♣
  const kaartenPerKleur: Record<CardsKleur, Kaart[]> = {
    [CardsKleur.Schoppen]: [],
    [CardsKleur.Harten]: [],
    [CardsKleur.Ruiten]: [],
    [CardsKleur.Klaveren]: [],
  };

  const rangVolgorde: Record<string, number> = {
    A: 14,
    K: 13,
    Q: 12,
    J: 11,
    '10': 10,
    '9': 9,
    '8': 8,
    '7': 7,
    '6': 6,
    '5': 5,
    '4': 4,
    '3': 3,
    '2': 2,
  };

  for (const k of hand) {
    kaartenPerKleur[k.kleur]?.push(k);
  }

  // Sorteer van hoog naar laag binnen elke kleur
  for (const k of Object.values(CardsKleur)) {
    kaartenPerKleur[k].sort(
      (a, b) => (rangVolgorde[b.rang] ?? 0) - (rangVolgorde[a.rang] ?? 0)
    );
  }

  return (
    <div
      data-testid="bidding-analysis-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="relative w-full max-w-2xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-slate-900 text-white">
          <div className="flex items-center gap-3">
            <span className="p-2 rounded-xl bg-slate-800 border border-slate-700 text-emerald-400">
              <Compass className="w-5 h-5" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold tracking-tight">
                  Bied-Analyse
                </h3>
                <span className="px-2 py-0.5 rounded-md text-xs font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  {speler}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-md text-xs font-mono font-bold border ${bodInfo.badgeClass}`}
                >
                  {bodInfo.label}
                </span>
                {alert && (
                  <span
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-bold bg-amber-500 text-white shadow-xs"
                    title="Alert conform WBF Law 40"
                  >
                    <span>!</span>
                    <span>Alert</span>
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Gedetailleerde hand-evaluatie en 3-laags herkomstbesluit
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="close-analysis-modal"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
            title="Sluiten"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Inhoud (Scrollbaar) */}
        <div className="p-6 space-y-5 overflow-y-auto font-sans">
          {/* Sectie 1: Handoverzicht van de speler */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Hand van {speler} ({hand.length} kaarten)
              </span>
              <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                Vorm: <strong className="text-slate-800 dark:text-slate-200">{beoordeling.vorm}</strong> (
                {beoordeling.evenwichtig ? 'Evenwichtig' : 'Onevenwichtig'})
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-[#1b4d29] p-3 rounded-xl border border-[#2d733e] text-white">
              {/* Schoppen */}
              <div className="flex items-center gap-1.5 bg-[#143d20] px-2.5 py-2 rounded-lg border border-[#2d733e]/50 font-mono text-xs">
                <span className="text-sm font-bold text-slate-200">♠</span>
                <span className="font-semibold tracking-wider">
                  {kaartenPerKleur[CardsKleur.Schoppen].map((k) => k.rang).join(' ') || '—'}
                </span>
              </div>

              {/* Harten */}
              <div className="flex items-center gap-1.5 bg-[#143d20] px-2.5 py-2 rounded-lg border border-[#2d733e]/50 font-mono text-xs">
                <span className="text-sm font-bold text-red-400">♥</span>
                <span className="font-semibold tracking-wider text-red-200">
                  {kaartenPerKleur[CardsKleur.Harten].map((k) => k.rang).join(' ') || '—'}
                </span>
              </div>

              {/* Ruiten */}
              <div className="flex items-center gap-1.5 bg-[#143d20] px-2.5 py-2 rounded-lg border border-[#2d733e]/50 font-mono text-xs">
                <span className="text-sm font-bold text-red-400">♦</span>
                <span className="font-semibold tracking-wider text-red-200">
                  {kaartenPerKleur[CardsKleur.Ruiten].map((k) => k.rang).join(' ') || '—'}
                </span>
              </div>

              {/* Klaveren */}
              <div className="flex items-center gap-1.5 bg-[#143d20] px-2.5 py-2 rounded-lg border border-[#2d733e]/50 font-mono text-xs">
                <span className="text-sm font-bold text-slate-200">♣</span>
                <span className="font-semibold tracking-wider">
                  {kaartenPerKleur[CardsKleur.Klaveren].map((k) => k.rang).join(' ') || '—'}
                </span>
              </div>
            </div>
          </div>

          {/* Sectie 2: Hand-evaluatie Scorekaart */}
          <div className="space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Award className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              Hand-Evaluatie Scorekaart
            </span>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {/* Milton Work HCP */}
              <div className="p-3 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl space-y-1">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                  Milton Work HCP
                </span>
                <div className="flex items-baseline gap-1">
                  <span className="text-xl font-mono font-bold text-slate-900 dark:text-slate-100">
                    {beoordeling.hcp}
                  </span>
                  <span className="text-xs text-slate-400">ptn</span>
                </div>
                <span className="text-[10px] text-slate-400 block">A=4, K=3, Q=2, J=1</span>
              </div>

              {/* Zar-score */}
              <div className="p-3 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl space-y-1">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                  Zar-score
                </span>
                <div className="flex items-baseline gap-1">
                  <span className="text-xl font-mono font-bold text-slate-900 dark:text-slate-100">
                    {beoordeling.zarPunten}
                  </span>
                  <span className="text-xs text-slate-400">/ 26</span>
                </div>
                <span className="text-[10px] text-slate-400 block">HCP+Controls+Distr.</span>
              </div>

              {/* Controles */}
              <div className="p-3 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl space-y-1">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                  Controles
                </span>
                <div className="flex items-baseline gap-1">
                  <span className="text-xl font-mono font-bold text-slate-900 dark:text-slate-100">
                    {beoordeling.controls ?? 0}
                  </span>
                  <span className="text-xs text-slate-400">ctrl</span>
                </div>
                <span className="text-[10px] text-slate-400 block">Aas = 2, Heer = 1</span>
              </div>

              {/* Goren Fit / Distributie */}
              <div className="p-3 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl space-y-1">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                  Goren Distributie
                </span>
                <div className="flex items-baseline gap-1">
                  <span className="text-xl font-mono font-bold text-slate-900 dark:text-slate-100">
                    {beoordeling.gorenPunten ?? beoordeling.distributiepunten ?? beoordeling.kortepunten ?? 0}
                  </span>
                  <span className="text-xs text-slate-400">ptn</span>
                </div>
                <span className="text-[10px] text-slate-400 block">Ren=3, Sing=2, Dub=1</span>
              </div>
            </div>
          </div>

          {/* Sectie 3: Besluitvorming (3-Laags Hiërarchie) */}
          <div className="space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Shield className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              Besluitvorming (3-Laags Architectuur)
            </span>

            <div className="p-4 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pb-2 border-b border-slate-200 dark:border-slate-700">
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">
                    Niveau 1: Atomaire Regel
                  </span>
                  <span className="font-semibold text-slate-800 dark:text-slate-100 block">
                    {herkomst.regelNaam ?? 'Basisregel'}
                  </span>
                  {herkomst.regelId && (
                    <span
                      data-testid="analyse-regel-id"
                      className="inline-block mt-0.5 px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-mono text-[10px]"
                    >
                      {herkomst.regelId}
                    </span>
                  )}
                </div>

                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">
                    Niveau 2: Conventiefamilie
                  </span>
                  <span className="font-semibold text-slate-800 dark:text-slate-100">
                    {herkomst.familieNaam ?? 'Natuurlijke Systemen'}
                  </span>
                </div>

                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">
                    Niveau 3: Systeem &amp; Status
                  </span>
                  {herkomst.systeemNaam && (
                    <span
                      data-testid="analyse-systeem-naam"
                      className="font-semibold text-slate-800 dark:text-slate-100 block"
                    >
                      {herkomst.systeemNaam}
                    </span>
                  )}
                  <span className="font-semibold text-emerald-700 dark:text-emerald-400 capitalize">
                    {herkomst.type}
                  </span>
                </div>
              </div>

              <div className="space-y-1 text-slate-700 dark:text-slate-300">
                <span className="text-[11px] font-bold text-slate-900 dark:text-slate-100 block">
                  Regellogica &amp; Voorwaarden:
                </span>
                <p className="leading-relaxed bg-white dark:bg-slate-900 p-2.5 rounded-lg border border-slate-200/80 dark:border-slate-700">
                  {herkomst.beschrijving ?? 'Geen specifieke voorwaarden geregistreerd.'}
                </p>
              </div>
            </div>
          </div>

          {/* Sectie 4: WBF Reglement & Alerts */}
          {(alert || uitleg) && (
            <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl space-y-1.5 text-xs">
              <div className="flex items-center gap-1.5 font-bold text-amber-900 dark:text-amber-300">
                <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                <span>Alert &amp; Toelichting (WBF Law 40)</span>
              </div>
              {uitleg && (
                <p className="text-amber-800 dark:text-amber-200 italic pl-5">
                  &ldquo;{uitleg}&rdquo;
                </p>
              )}
            </div>
          )}

          {/* Wetreferentie */}
          <div className="flex items-center gap-1.5 text-[11px] text-slate-400 pt-1 border-t border-slate-100 dark:border-slate-800">
            <BookOpen className="w-3.5 h-3.5" />
            <span>
              Conform WBF Laws of Duplicate Bridge 2017 (Law 18, Law 18E, Law 40).
            </span>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3 bg-slate-50 dark:bg-slate-800/80 border-t border-slate-200 dark:border-slate-700 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shadow-xs cursor-pointer"
          >
            Sluiten
          </button>
        </div>
      </div>
    </div>
  );
}
