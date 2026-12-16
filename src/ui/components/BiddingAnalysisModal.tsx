import type { ReactElement } from 'react';
import { X, AlertCircle, Award, Shield, Compass, Lock, Info } from 'lucide-react';
import {
  BodType,
  Kleur as BiedKleur,
  type Bid,
  type BiedAnalyse,
} from '../../types/bidding';
import { Kleur as CardsKleur, type Kaart } from '../../types/cards';
import { useTranslation, type OndersteundeTaal } from '../../i18n';
import { formatBod, formatHonneur, formatWindrichting } from '../../i18n/bridgeFormat';
import type { BiddingTrace } from '../../engine/bridge/tracing';

export interface BiddingAnalysisModalProps {
  analyse: BiedAnalyse;
  bod: Bid;
  onClose: () => void;
  isSpelVoltooid?: boolean;
  isAnalyseTafel?: boolean;
  wedstrijdregels?: boolean;
  mensPositie?: 'Noord' | 'Oost' | 'Zuid' | 'West' | 'north' | 'east' | 'south' | 'west' | string;
  tegenstandersSysteemNaam?: string;
  eigenSysteemNaam?: string;
}

const WINDRICHTING_INPUTS = new Set([
  'north', 'east', 'south', 'west',
  'n', 'e', 's', 'w', 'o',
  'noord', 'oost', 'zuid',
  'nord', 'est', 'sud', 'ouest',
]);

function formatteerBodBadge(
  bod: Bid,
  taal: OndersteundeTaal
): { label: string; badgeClass: string } {
  const label = formatBod(bod, taal);
  if (bod.type === BodType.Pas) {
    return { label, badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-300' };
  }
  if (bod.type === BodType.Double) {
    return { label, badgeClass: 'bg-red-100 text-red-800 border-red-300' };
  }
  if (bod.type === BodType.Redouble) {
    return { label, badgeClass: 'bg-blue-100 text-blue-800 border-blue-300' };
  }
  const isRood = bod.kleur === BiedKleur.Harten || bod.kleur === BiedKleur.Ruiten;
  return {
    label,
    badgeClass: isRood
      ? 'bg-rose-50 text-rose-700 border-rose-300'
      : 'bg-slate-100 text-slate-900 border-slate-300',
  };
}

export function BiddingAnalysisModal({
  analyse,
  bod,
  onClose,
  isSpelVoltooid,
  isAnalyseTafel,
  wedstrijdregels = true,
  mensPositie,
  tegenstandersSysteemNaam,
  eigenSysteemNaam,
}: BiddingAnalysisModalProps): ReactElement {
  const { t, taal } = useTranslation();
  const bodInfo = formatteerBodBadge(bod, taal);
  const { beoordeling, herkomst, hand, speler, alert, uitleg } = analyse;
  const spelerLabel = WINDRICHTING_INPUTS.has(speler.trim().toLowerCase())
    ? formatWindrichting(speler, taal, { volledig: true })
    : speler;

  // Law 40B2(a): Tijdens actief spel op de Speeltafel (of bij wedstrijdmodus AAN) geen geheugensteun
  // voor eigen partij en strikt verbergen van werkelijke handkaarten; in oefenmodus (wedstrijdregels === false)
  // mag de systeemkaart-betekenis van partner wél getoond worden (zonder verborgen handkaarten).
  const isActiefSpel = isSpelVoltooid === false && !isAnalyseTafel;
  const normWindKort = (w: string): 'n' | 'e' | 's' | 'w' => {
    const s = w.trim().toLowerCase();
    if (s === 'oost' || s === 'east' || s === 'est' || s === 'e' || s === 'o') return 'e';
    if (s === 'zuid' || s === 'south' || s === 'sud' || s === 's' || s === 'z') return 's';
    if (s === 'west' || s === 'ouest' || s === 'w') return 'w';
    return 'n';
  };
  const mensKort = normWindKort(mensPositie ?? 'Zuid');
  const spelerKort = normWindKort(speler);
  const isMensNZ = mensKort === 'n' || mensKort === 's';
  const isSpelerNZ = spelerKort === 'n' || spelerKort === 's';
  const isTegenstander = isMensNZ ? !isSpelerNZ : isSpelerNZ;
  const isPartner = !isTegenstander && spelerKort !== mensKort;
  const toonSysteemUitlegTijdensSpel = isTegenstander || (isPartner && !wedstrijdregels);

  // Sorteer hand per kleur: ♠, ♥, ♦, ♣ (alleen gebruikt wanneer hand openbaar is)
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

  for (const k of Object.values(CardsKleur)) {
    kaartenPerKleur[k].sort(
      (a, b) => (rangVolgorde[b.rang] ?? 0) - (rangVolgorde[a.rang] ?? 0)
    );
  }

  const trace = (bod.trace && typeof bod.trace === 'object' ? bod.trace : undefined) as BiddingTrace | undefined;

  // Systeemnaam afhankelijk van tegenstander vs. eigen partij
  const actieveSysteemNaam =
    (isTegenstander ? tegenstandersSysteemNaam : eigenSysteemNaam) ??
    trace?.systeemNaam ??
    herkomst.systeemNaam ??
    'NBB Standaard Hoog';

  const actieveRegelNaam =
    trace?.selectedBid?.triggeringRuleName ??
    herkomst.regelNaam ??
    herkomst.familieNaam ??
    t('biedAnalyseModal.basisregelFallback');

  // Schoon eventuele gelekte exacte handstatistieken op uit de generieke fallback
  let publiekeBetekenis =
    trace?.selectedBid?.humanExplanation ??
    bod.uitleg ??
    uitleg ??
    herkomst.beschrijving ??
    '';

  if (publiekeBetekenis.includes(' — ') && publiekeBetekenis.includes('HCP')) {
    publiekeBetekenis = publiekeBetekenis.split(' — ')[0];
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
        <div className="flex items-center justify-between px-6 py-4 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <span className="p-2 rounded-xl bg-emerald-100 dark:bg-slate-800 border border-emerald-200 dark:border-slate-700 text-[#1E5631] dark:text-emerald-400">
              {isActiefSpel ? (
                toonSysteemUitlegTijdensSpel ? (
                  <Compass className="w-5 h-5" />
                ) : (
                  <Shield className="w-5 h-5 text-sky-600 dark:text-sky-400" />
                )
              ) : (
                <Compass className="w-5 h-5" />
              )}
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold tracking-tight">
                  {isActiefSpel
                    ? isTegenstander
                      ? t('biedAnalyseModal.tegenstanderTitel')
                      : isPartner && !wedstrijdregels
                        ? t('biedAnalyseModal.partnerTitel')
                        : t('biedAnalyseModal.eigenPartijTitel')
                    : t('biedAnalyseModal.titel')}
                </h3>
                <span className="px-2 py-0.5 rounded-md text-xs font-semibold bg-emerald-100 dark:bg-emerald-500/20 text-[#1E5631] dark:text-emerald-300 border border-emerald-300 dark:border-emerald-500/30">
                  {spelerLabel}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-md text-xs font-mono font-bold border ${bodInfo.badgeClass}`}
                >
                  {bodInfo.label}
                </span>
                {alert && (
                  <span
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-bold bg-amber-500 text-white shadow-xs"
                    title={t('biedAnalyseModal.alertBadge')}
                  >
                    <span>!</span>
                    <span>{t('biedAnalyseModal.alertBadge')}</span>
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {isActiefSpel
                  ? isTegenstander
                    ? t('biedAnalyseModal.tegenstanderSubtitel')
                    : isPartner && !wedstrijdregels
                      ? t('biedAnalyseModal.partnerSubtitel')
                      : t('biedAnalyseModal.eigenPartijTitel')
                  : t('biedAnalyseModal.subtitel')}
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="close-analysis-modal"
            onClick={onClose}
            className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            title={t('biedAnalyseModal.sluiten')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Inhoud (Scrollbaar) */}
        <div className="p-6 space-y-5 overflow-y-auto font-sans">
          {isActiefSpel ? (
            !toonSysteemUitlegTijdensSpel ? (
              /* Actief spel: Eigen partij (wedstrijdregels AAN, of eigen bod) — Law 40B2(a) */
              <div className="space-y-4">
                <div
                  data-testid="partner-geen-uitleg-banner"
                  className="p-4 bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 rounded-xl space-y-2 text-xs"
                >
                  <div className="flex items-center gap-2 font-bold text-sky-900 dark:text-sky-200 text-sm">
                    <Shield className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                    <span>{t('biedAnalyseModal.eigenPartijTitel')}</span>
                  </div>
                  <p className="text-sky-900 dark:text-sky-200 leading-relaxed">
                    {t('biedAnalyseModal.partnerGeenUitlegTijdensSpel')}
                  </p>
                </div>

                <div className="p-3 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl flex items-center gap-2.5 text-xs text-slate-600 dark:text-slate-300">
                  <Info className="w-4 h-4 text-slate-400 shrink-0" />
                  <span>{t('biedAnalyseModal.werkelijkeHandBeschikbaarNaAfloop')}</span>
                </div>
              </div>
            ) : (
              /* Actief spel: Tegenstander (altijd) of Partner (wanneer wedstrijdmodus UIT staat) — systeemuitleg zonder verborgen handkaarten */
              <div className="space-y-4">
                <div
                  data-testid={
                    isTegenstander
                      ? 'tegenstander-publieke-uitleg-card'
                      : 'partner-publieke-uitleg-card'
                  }
                  className="p-4 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl space-y-3 text-xs"
                >
                  <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-700 flex-wrap gap-2">
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">
                        {t('biedAnalyseModal.systeemLabel')}
                      </span>
                      <strong className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        {actieveSysteemNaam}
                      </strong>
                    </div>

                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">
                        {t('biedAnalyseModal.alerteringLabel')}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-semibold text-xs ${
                          alert
                            ? 'bg-amber-100 dark:bg-amber-950/70 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-700 font-bold'
                            : 'bg-slate-200/70 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {alert ? t('biedAnalyseModal.alertBadge') : t('biedAnalyseModal.geenAlertNodig')}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">
                      {t('biedAnalyseModal.conventieLabel')}
                    </span>
                    <div className="font-semibold text-slate-900 dark:text-slate-100 text-sm">
                      {actieveRegelNaam}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">
                      {t('biedAnalyseModal.uitlegLabel')}
                    </span>
                    <div className="leading-relaxed bg-white dark:bg-slate-900 p-3 rounded-lg border border-slate-200/80 dark:border-slate-700 text-slate-800 dark:text-slate-200">
                      {publiekeBetekenis || t('biedAnalyseModal.geenVoorwaarden')}
                    </div>
                  </div>
                </div>

                {/* Waarschuwing: Geheime handkaarten en waardering verborgen */}
                <div
                  data-testid="tegenstander-hand-verborgen-notice"
                  className="p-3.5 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 rounded-xl space-y-1 text-xs"
                >
                  <div className="flex items-center gap-2 font-bold text-amber-900 dark:text-amber-200">
                    <Lock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                    <span>{t('biedAnalyseModal.werkelijkeHandVerborgenTijdensSpel')}</span>
                  </div>
                  <p className="text-amber-800 dark:text-amber-300 pl-6 text-[11px]">
                    {t('biedAnalyseModal.werkelijkeHandBeschikbaarNaAfloop')}
                  </p>
                </div>
              </div>
            )
          ) : (
            /* Voltooid spel of Analysetafel: Volledige weergave voor alle 4 de spelers */
            <>
              {/* Sectie 1: Handoverzicht van de speler */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t('biedAnalyseModal.handVanKaarten', { speler: spelerLabel, count: hand.length })}
                  </span>
                  <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                    {t('biedAnalyseModal.vormLabel')}{' '}
                    <strong className="text-slate-800 dark:text-slate-200">{beoordeling.vorm}</strong> (
                    {beoordeling.evenwichtig ? t('biedAnalyseModal.evenwichtig') : t('biedAnalyseModal.onevenwichtig')})
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-[#1b4d29] p-3 rounded-xl border border-[#2d733e] text-white">
                  {/* Schoppen */}
                  <div className="flex items-center gap-1.5 bg-[#143d20] px-2.5 py-2 rounded-lg border border-[#2d733e]/50 font-mono text-xs">
                    <span className="text-sm font-bold text-slate-200">♠</span>
                    <span className="font-semibold tracking-wider">
                      {kaartenPerKleur[CardsKleur.Schoppen].map((k) => formatHonneur(k.rang, taal)).join(' ') || '—'}
                    </span>
                  </div>

                  {/* Harten */}
                  <div className="flex items-center gap-1.5 bg-[#143d20] px-2.5 py-2 rounded-lg border border-[#2d733e]/50 font-mono text-xs">
                    <span className="text-sm font-bold text-red-400">♥</span>
                    <span className="font-semibold tracking-wider text-red-200">
                      {kaartenPerKleur[CardsKleur.Harten].map((k) => formatHonneur(k.rang, taal)).join(' ') || '—'}
                    </span>
                  </div>

                  {/* Ruiten */}
                  <div className="flex items-center gap-1.5 bg-[#143d20] px-2.5 py-2 rounded-lg border border-[#2d733e]/50 font-mono text-xs">
                    <span className="text-sm font-bold text-red-400">♦</span>
                    <span className="font-semibold tracking-wider text-red-200">
                      {kaartenPerKleur[CardsKleur.Ruiten].map((k) => formatHonneur(k.rang, taal)).join(' ') || '—'}
                    </span>
                  </div>

                  {/* Klaveren */}
                  <div className="flex items-center gap-1.5 bg-[#143d20] px-2.5 py-2 rounded-lg border border-[#2d733e]/50 font-mono text-xs">
                    <span className="text-sm font-bold text-slate-200">♣</span>
                    <span className="font-semibold tracking-wider">
                      {kaartenPerKleur[CardsKleur.Klaveren].map((k) => formatHonneur(k.rang, taal)).join(' ') || '—'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Sectie 2: Hand-evaluatie Scorekaart */}
              <div className="space-y-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Award className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  {t('biedAnalyseModal.scorekaartTitel')}
                </span>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {/* Milton Work HCP */}
                  <div className="p-3 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl space-y-1">
                    <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                      {t('biedAnalyseModal.miltonWorkHcp')}
                    </span>
                    <div className="flex items-baseline gap-1">
                      <span className="text-xl font-mono font-bold text-slate-900 dark:text-slate-100">
                        {beoordeling.hcp}
                      </span>
                      <span className="text-xs text-slate-400">{t('biedAnalyseModal.ptnEenheid')}</span>
                    </div>
                    <span className="text-[10px] text-slate-400 block">
                      {`${formatHonneur('A', taal)}=4, ${formatHonneur('K', taal)}=3, ${formatHonneur('Q', taal)}=2, ${formatHonneur('J', taal)}=1`}
                    </span>
                  </div>

                  {/* Zar-score */}
                  <div className="p-3 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl space-y-1">
                    <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                      {t('biedAnalyseModal.zarScore')}
                    </span>
                    <div className="flex items-baseline gap-1">
                      <span className="text-xl font-mono font-bold text-slate-900 dark:text-slate-100">
                        {beoordeling.zarPunten}
                      </span>
                      <span className="text-xs text-slate-400">/ 26</span>
                    </div>
                    <span className="text-[10px] text-slate-400 block">{t('biedAnalyseModal.zarFormule')}</span>
                  </div>

                  {/* Controles */}
                  <div className="p-3 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl space-y-1">
                    <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                      {t('biedAnalyseModal.controles')}
                    </span>
                    <div className="flex items-baseline gap-1">
                      <span className="text-xl font-mono font-bold text-slate-900 dark:text-slate-100">
                        {beoordeling.controls ?? 0}
                      </span>
                      <span className="text-xs text-slate-400">{t('biedAnalyseModal.ctrlEenheid')}</span>
                    </div>
                    <span className="text-[10px] text-slate-400 block">{t('biedAnalyseModal.controlesFormule')}</span>
                  </div>

                  {/* Goren Fit / Distributie */}
                  <div className="p-3 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl space-y-1">
                    <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                      {t('biedAnalyseModal.gorenDistributie')}
                    </span>
                    <div className="flex items-baseline gap-1">
                      <span className="text-xl font-mono font-bold text-slate-900 dark:text-slate-100">
                        {beoordeling.gorenPunten ?? beoordeling.distributiepunten ?? beoordeling.kortepunten ?? 0}
                      </span>
                      <span className="text-xs text-slate-400">{t('biedAnalyseModal.ptnEenheid')}</span>
                    </div>
                    <span className="text-[10px] text-slate-400 block">{t('biedAnalyseModal.gorenFormule')}</span>
                  </div>
                </div>
              </div>

              {/* Sectie 3: Besluitvorming (3-Laags Hiërarchie) */}
              <div className="space-y-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Shield className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  {t('biedAnalyseModal.besluitvormingTitel')}
                </span>

                <div className="p-4 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl space-y-3 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pb-2 border-b border-slate-200 dark:border-slate-700">
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">
                        {t('biedAnalyseModal.niveau1Label')}
                      </span>
                      <span className="font-semibold text-slate-800 dark:text-slate-100 block">
                        {herkomst.regelNaam ?? t('biedAnalyseModal.basisregelFallback')}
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
                        {t('biedAnalyseModal.niveau2Label')}
                      </span>
                      <span className="font-semibold text-slate-800 dark:text-slate-100">
                        {herkomst.familieNaam ?? t('biedAnalyseModal.natuurlijkeSystemenFallback')}
                      </span>
                    </div>

                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">
                        {t('biedAnalyseModal.niveau3Label')}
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
                        {taal === 'en'
                          ? herkomst.type === 'natuurlijk'
                            ? 'natural'
                            : herkomst.type === 'conventie'
                              ? 'convention'
                              : herkomst.type === 'tactisch'
                                ? 'tactical'
                                : 'pass'
                          : taal === 'fr'
                            ? herkomst.type === 'natuurlijk'
                              ? 'naturel'
                              : herkomst.type === 'conventie'
                                ? 'convention'
                                : herkomst.type === 'tactisch'
                                  ? 'tactique'
                                  : 'passe'
                            : herkomst.type}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1 text-slate-700 dark:text-slate-300">
                    <span className="text-[11px] font-bold text-slate-900 dark:text-slate-100 block">
                      {t('biedAnalyseModal.regellogicaTitel')}
                    </span>
                    <p className="leading-relaxed bg-white dark:bg-slate-900 p-2.5 rounded-lg border border-slate-200/80 dark:border-slate-700">
                      {herkomst.beschrijving ?? t('biedAnalyseModal.geenVoorwaarden')}
                    </p>
                  </div>
                </div>
              </div>

              {/* Sectie 4: Alerts */}
              {(alert || uitleg) && (
                <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl space-y-1.5 text-xs">
                  <div className="flex items-center gap-1.5 font-bold text-amber-900 dark:text-amber-300">
                    <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                    <span>{t('biedAnalyseModal.alertEnToelichting')}</span>
                  </div>
                  {uitleg && (
                    <p className="text-amber-800 dark:text-amber-200 italic pl-5">
                      &ldquo;{uitleg}&rdquo;
                    </p>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 bg-slate-50 dark:bg-slate-800/80 border-t border-slate-200 dark:border-slate-700 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shadow-xs cursor-pointer"
          >
            {t('biedAnalyseModal.sluiten')}
          </button>
        </div>
      </div>
    </div>
  );
}
