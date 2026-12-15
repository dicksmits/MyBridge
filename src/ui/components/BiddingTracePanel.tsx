import { useState, type ReactElement } from 'react';
import {
  Terminal,
  ChevronDown,
  ChevronUp,
  Copy,
  Check,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Sparkles,
  Target,
} from 'lucide-react';
import {
  formatBiddingTraceExplanation,
  formatBiddingTraceText,
  formatBiddingTraceJson,
  type BiddingTrace,
} from '../../engine/bridge/tracing';
import type { SpeelplanTraceOverzicht } from '../../engine/ai/planVanAanpak';
import { Kleur } from '../../types/cards';
import type { Bid } from '../../types/bidding';
import { useTranslation } from '../../i18n';
import { formatBod, formatWindrichting } from '../../i18n/bridgeFormat';

const KLEUR_SYMBOOL_TRACE: Readonly<Record<Kleur, string>> = {
  [Kleur.Schoppen]: '♠',
  [Kleur.Harten]: '♥',
  [Kleur.Ruiten]: '♦',
  [Kleur.Klaveren]: '♣',
};

export interface BiddingTracePanelProps {
  enabled: boolean;
  trace: BiddingTrace | null | undefined;
  bids?: readonly Bid[];
  selectedIndex?: number;
  onSelectBidIndex?: (index: number) => void;
  defaultExpanded?: boolean;
  speelplan?: SpeelplanTraceOverzicht | null;
  panelId?: string;
  isSpelVoltooid?: boolean;
  mensPositie?: 'Noord' | 'Oost' | 'Zuid' | 'West' | 'north' | 'east' | 'south' | 'west' | string;
}

const TRACE_SEAT_TO_EN: Record<BiddingTrace['seat'], 'north' | 'east' | 'south' | 'west'> = {
  North: 'north',
  East: 'east',
  South: 'south',
  West: 'west',
};

export function BiddingTracePanel({
  enabled,
  trace,
  bids,
  selectedIndex,
  onSelectBidIndex,
  defaultExpanded = true,
  speelplan,
  panelId = 'bidding-and-playplan-trace-panel',
  isSpelVoltooid,
  mensPositie,
}: BiddingTracePanelProps): ReactElement | null {
  const { t, taal } = useTranslation();
  const [isExpanded, setIsExpanded] = useState<boolean>(defaultExpanded);
  const [viewFilter, setViewFilter] = useState<'all' | 'bidding' | 'speelplan'>('all');
  const [showRejectedOnly, setShowRejectedOnly] = useState<boolean>(false);
  const [copiedMode, setCopiedMode] = useState<'text' | 'json' | null>(null);
  const [copyFallbackText, setCopyFallbackText] = useState<string | null>(null);

  if (!enabled) {
    return null;
  }

  const matchedCount =
    trace?.consideredRules.filter((r) => (r.status ?? (r.matched ? 'MATCHED' : 'REJECTED')) === 'MATCHED')
      .length ?? 0;
  const rejectedCount =
    trace?.consideredRules.filter((r) => (r.status ?? (r.matched ? 'MATCHED' : 'REJECTED')) === 'REJECTED')
      .length ?? 0;

  const gefilterdeRegels = (trace?.consideredRules ?? []).filter((r) => {
    const status = r.status ?? (r.matched ? 'MATCHED' : 'REJECTED');
    return showRejectedOnly ? status === 'REJECTED' : true;
  });

  const handleCopy = async (mode: 'text' | 'json') => {
    if (!trace) return;
    const inhoud = mode === 'json' ? formatBiddingTraceJson(trace) : formatBiddingTraceText(trace, taal);
    setCopyFallbackText(null);
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(inhoud);
        setCopiedMode(mode);
        setTimeout(() => {
          setCopiedMode((prev) => (prev === mode ? null : prev));
        }, 2500);
        return;
      }
    } catch {
      // Gebruik inline fallback weergave als klembord niet beschikbaar is
    }
    setCopyFallbackText(inhoud);
  };

  const [s, h, d, c] = trace?.handEvaluation.distribution ?? [0, 0, 0, 0];
  const toonSpeelplanSectie = Boolean(speelplan) && viewFilter !== 'bidding';
  const toonBiedTraceSectie = viewFilter !== 'speelplan';

  return (
    <section
      id={panelId}
      data-testid="bidding-trace-panel"
      className="rounded-2xl border-2 border-amber-300/90 dark:border-amber-700/80 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-lg overflow-hidden"
    >
      {/* Header */}
      <div className="px-4 py-3 bg-slate-50 dark:bg-slate-900/95 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-500/20 border border-amber-300 dark:border-amber-400/40 text-amber-800 dark:text-amber-300 text-[11px] font-bold uppercase tracking-wider">
            <Terminal className="w-3.5 h-3.5" />
            <span>DEV</span>
          </span>
          <h3 className="text-sm font-bold tracking-tight text-slate-900 dark:text-white">
            {speelplan
              ? t('biddingTrace.biedEnSpeelplanTitel')
              : t('biddingTrace.paneelTitel')}
          </h3>
          {trace && (
            <div className="flex items-center gap-1.5 text-[11px] font-mono">
              <span className="px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-[#1E5631] dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700/70 font-bold">
                {trace.selectedBid.bid}
              </span>
              <span className="text-slate-600 dark:text-slate-400">
                {formatWindrichting(TRACE_SEAT_TO_EN[trace.seat], taal)} · {trace.biddingPhase ?? 'opening'}
              </span>
              <span className="px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
                {matchedCount} MATCHED
              </span>
              <span className="px-1.5 py-0.5 rounded bg-rose-50 dark:bg-rose-900/50 text-rose-800 dark:text-rose-300 border border-rose-300 dark:border-rose-800">
                {rejectedCount} REJECTED
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {speelplan && (
            <div className="inline-flex rounded-lg bg-slate-200/70 dark:bg-slate-800/90 border border-slate-300 dark:border-slate-700 p-0.5 text-[11px]">
              {(['all', 'speelplan', 'bidding'] as const).map((modus) => {
                const actief = viewFilter === modus;
                const label =
                  modus === 'all'
                    ? t('biddingTrace.tabAlle')
                    : modus === 'speelplan'
                      ? t('biddingTrace.tabSpeelplan')
                      : t('biddingTrace.tabBieden');
                return (
                  <button
                    key={modus}
                    type="button"
                    data-testid={`trace-view-tab-${modus}`}
                    onClick={() => setViewFilter(modus)}
                    className={`px-2 py-0.5 rounded-md font-semibold cursor-pointer transition-colors ${
                      actief
                        ? 'bg-[#1E5631] dark:bg-amber-500 text-white dark:text-slate-950'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          )}

          <button
            type="button"
            data-testid="bidding-trace-toggle-btn"
            onClick={() => setIsExpanded((prev) => !prev)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer transition-colors"
          >
            {isExpanded ? (
              <>
                <ChevronUp className="w-3.5 h-3.5" />
                <span>{t('biddingTrace.inklappen')}</span>
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5" />
                <span>{t('biddingTrace.uitklappen')}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {isExpanded && (
        <div className="p-4 space-y-4 text-xs">
          {/* Actueel Dynamisch Speelplan (alleen wanneer contract/spelen actief is) */}
          {toonSpeelplanSectie && speelplan && (
            <div
              data-testid="speelplan-trace-overzicht"
              className="p-3.5 rounded-xl bg-emerald-50/50 dark:bg-slate-900/95 border border-emerald-200 dark:border-emerald-700/70 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-emerald-200/80 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <Target className="w-4 h-4 text-[#1E5631] dark:text-emerald-400 shrink-0" />
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#1E5631] dark:text-emerald-300">
                    {t('speelplanTrace.titel')}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-[#1E5631] dark:text-emerald-200 border border-emerald-300 dark:border-emerald-700/70 font-mono font-bold">
                    {speelplan.contractOmschrijving}
                  </span>
                </div>
                <span className="px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-500/40 font-semibold text-[11px]">
                  {t(`speelplanTrace.doelen.${speelplan.doelCode}`)}
                </span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
                {/* Doel & Strategie */}
                <div className="p-2.5 rounded-lg bg-white dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 space-y-1">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t('speelplanTrace.doelEnStrategie')}
                  </div>
                  <p className="text-slate-800 dark:text-slate-200 leading-relaxed">
                    {speelplan.strategieSamenvatting}
                  </p>
                </div>

                {/* Slagentelling */}
                <div className="p-2.5 rounded-lg bg-white dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 space-y-1.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t('speelplanTrace.slagentelling')}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 font-mono tabular-nums">
                    <div className="px-2 py-1 rounded bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                      <span className="text-slate-600 dark:text-slate-400">{t('speelplanTrace.benodigd')}</span>
                      <strong className="text-slate-900 dark:text-slate-100">{speelplan.benodigdeSlagen}</strong>
                    </div>
                    <div className="px-2 py-1 rounded bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                      <span className="text-slate-600 dark:text-slate-400">{t('speelplanTrace.behaald')}</span>
                      <strong data-testid="speelplan-behaalde-slagen" className="text-sky-700 dark:text-sky-300">{speelplan.reedsBehaaldeSlagen}</strong>
                    </div>
                    <div className="px-2 py-1 rounded bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                      <span className="text-slate-600 dark:text-slate-400">{t('speelplanTrace.vasteSlagen')}</span>
                      <strong data-testid="speelplan-vaste-slagen" className="text-[#1E5631] dark:text-emerald-300">{speelplan.vasteSlagen}</strong>
                    </div>
                    <div className="px-2 py-1 rounded bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                      <span className="text-slate-600 dark:text-slate-400">{t('speelplanTrace.tekort')}</span>
                      <strong data-testid="speelplan-tekort" className={speelplan.tekort === 0 ? 'text-[#1E5631] dark:text-emerald-300' : 'text-amber-700 dark:text-amber-300'}>{speelplan.tekort}</strong>
                    </div>
                  </div>
                </div>

                {/* Troefstatus & Actiepunten */}
                <div className="p-2.5 rounded-lg bg-white dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 space-y-1.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t('speelplanTrace.troefstatus')}
                  </div>
                  {speelplan.isSansAtout ? (
                    <div className="text-slate-700 dark:text-slate-300">{t('speelplanTrace.geenTroefSa')}</div>
                  ) : (
                    <div className="space-y-1 text-slate-800 dark:text-slate-200">
                      <div className="flex items-center justify-between font-mono tabular-nums">
                        <span className="text-slate-600 dark:text-slate-400">{t('speelplanTrace.uitstaandeTroeven')}</span>
                        <strong>{speelplan.remainingTrumpsEstimate ?? 0}</strong>
                      </div>
                      <div className="flex items-center justify-between font-mono">
                        <span className="text-slate-600 dark:text-slate-400">{t('speelplanTrace.troefTrekkenNodig')}</span>
                        <strong className={speelplan.troefTrekkenNodig ? 'text-amber-700 dark:text-amber-300' : 'text-[#1E5631] dark:text-emerald-300'}>
                          {speelplan.troefTrekkenNodig ? t('speelplanTrace.ja') : t('speelplanTrace.nee')}
                        </strong>
                      </div>
                      {speelplan.stopWegensMeesterTroef && (
                        <div className="px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700/70 text-amber-800 dark:text-amber-200 text-[11px]">
                          {t('speelplanTrace.gestoptMeesterTroef')}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="pt-1 border-t border-slate-200 dark:border-slate-800 space-y-1">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {t('speelplanTrace.actiepunten')}
                    </div>
                    {speelplan.teOntwikkelenKleuren.length === 0 &&
                    speelplan.snitKansen.length === 0 &&
                    speelplan.holdUpKleuren.length === 0 ? (
                      <div className="text-[#1E5631] dark:text-emerald-300/90 text-[11px]">
                        {t('speelplanTrace.geenActiepunten')}
                      </div>
                    ) : (
                      <div className="space-y-1 text-[11px] text-slate-800 dark:text-slate-200">
                        {speelplan.teOntwikkelenKleuren.length > 0 && (
                          <div>
                            <span className="text-slate-600 dark:text-slate-400">{t('speelplanTrace.teOntwikkelenKleuren')}: </span>
                            <strong className="font-mono">
                              {speelplan.teOntwikkelenKleuren.map((k) => KLEUR_SYMBOOL_TRACE[k]).join(', ')}
                            </strong>
                          </div>
                        )}
                        {speelplan.snitKansen.length > 0 && (
                          <div>
                            <span className="text-slate-600 dark:text-slate-400">{t('speelplanTrace.snitKansen')}: </span>
                            <span>
                              {speelplan.snitKansen.map((sk) => `${KLEUR_SYMBOOL_TRACE[sk.kleur]} (${sk.omschrijving})`).join('; ')}
                            </span>
                          </div>
                        )}
                        {speelplan.holdUpKleuren.length > 0 && (
                          <div>
                            <span className="text-slate-600 dark:text-slate-400">{t('speelplanTrace.holdUpAdvies')}: </span>
                            <strong className="font-mono text-amber-700 dark:text-amber-300">
                              {speelplan.holdUpKleuren.map((k) => KLEUR_SYMBOOL_TRACE[k]).join(', ')}
                            </strong>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {toonBiedTraceSectie && (
            <>
              {speelplan && (
                <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300 pt-1">
                  {t('biddingTrace.paneelTitel')}
                </div>
              )}
              {/* Optionele snelle bod-kiezer */}
              {bids && bids.length > 0 && onSelectBidIndex && (
                <div className="flex items-center gap-1.5 flex-wrap pb-2 border-b border-slate-200 dark:border-slate-800">
                  {bids.map((bod, idx) => {
                    const actief = idx === selectedIndex;
                    return (
                      <button
                        key={`trace-bid-pill-${idx}`}
                        type="button"
                        data-testid={`bidding-trace-bid-chip-${idx}`}
                        onClick={() => onSelectBidIndex(idx)}
                        className={`px-2 py-1 rounded font-mono font-bold text-[11px] border cursor-pointer transition-colors ${
                          actief
                            ? 'bg-[#1E5631] dark:bg-amber-500 text-white dark:text-slate-950 border-[#1E5631] dark:border-amber-400'
                            : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        #{idx + 1} {formatBod(bod, taal)}
                      </button>
                    );
                  })}
                </div>
              )}

              {!trace ? (
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400">
                  {t('biddingTrace.geenTraceBeschikbaar')}
                </div>
              ) : (
                <>
              {/* Handevaluatie & Winnende Regel */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                {/* Handevaluatie */}
                {(() => {
                  const isActiefSpel = isSpelVoltooid === false;
                  const mensPositieNorm = (mensPositie ?? 'Zuid').trim().toLowerCase();
                  const isMensNZ = ['noord', 'zuid', 'north', 'south', 'n', 's'].includes(mensPositieNorm);
                  const traceSeatNorm = (trace.seat ?? 'East').trim().toLowerCase();
                  const isTraceNZ = ['north', 'south', 'noord', 'zuid', 'n', 's'].includes(traceSeatNorm);
                  const isTraceTegenstander = isMensNZ ? !isTraceNZ : isTraceNZ;

                  if (isActiefSpel) {
                    if (!isTraceTegenstander) {
                      return (
                        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 space-y-2">
                          <div className="text-[11px] font-bold uppercase tracking-wider text-sky-700 dark:text-sky-400">
                            {t('biedAnalyseModal.eigenPartijTitel')}
                          </div>
                          <p className="text-slate-700 dark:text-slate-300 text-xs leading-relaxed">
                            {t('biddingTrace.partnerGeenUitlegTijdensSpel')}
                          </p>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {t('biedAnalyseModal.werkelijkeHandBeschikbaarNaAfloop')}
                          </div>
                        </div>
                      );
                    }
                    return (
                      <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 space-y-2">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                          {t('biddingTrace.handEvaluatieTitel')}
                        </div>
                        <div className="p-2.5 rounded-lg bg-white dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 text-amber-800 dark:text-amber-300/90 text-xs space-y-1">
                          <div className="font-semibold">{t('biddingTrace.handVerborgenTijdensSpel')}</div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {t('biedAnalyseModal.werkelijkeHandBeschikbaarNaAfloop')}
                          </div>
                        </div>
                        <div className="text-[11px] text-slate-600 dark:text-slate-400">
                          {t('biddingTrace.systeemLabel')}{' '}
                          <strong className="text-slate-900 dark:text-slate-200">
                            {trace.systeemNaam ?? trace.systeemId ?? '-'}
                          </strong>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 space-y-2">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                        {t('biddingTrace.handEvaluatieTitel')}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 font-mono tabular-nums text-slate-900 dark:text-slate-100">
                        <span className="px-2 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-bold text-[#1E5631] dark:text-emerald-300">
                          {trace.handEvaluation.hcp} HCP
                        </span>
                        <span className="px-2 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700">
                          {trace.handEvaluation.distributionPoints ?? 0} Dist
                        </span>
                        <span className="px-2 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-bold text-sky-700 dark:text-sky-300">
                          {trace.handEvaluation.totalPoints ??
                            trace.handEvaluation.hcp + (trace.handEvaluation.distributionPoints ?? 0)}{' '}
                          {t('biddingTrace.totaalEenheid')}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700">
                          {trace.handEvaluation.zarPoints} ZAR
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-slate-700 dark:text-slate-300 font-mono tabular-nums">
                        <span>
                          ♠{s} ♥{h} ♦{d} ♣{c}
                        </span>
                        <span>·</span>
                        <span>
                          {t('biddingTrace.speelslagenTekst', {
                            count: trace.handEvaluation.playTricks,
                          })}
                        </span>
                        <span>·</span>
                        <span>
                          {t('biddingTrace.stopperStatus', {
                            status: trace.handEvaluation.hasStopperInOpponentSuit
                              ? t('algemeen.ja')
                              : t('algemeen.nee'),
                          })}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-400">
                        {t('biddingTrace.geverLabel')}{' '}
                        <strong className="text-slate-900 dark:text-slate-200">
                          {trace.dealer ? formatWindrichting(TRACE_SEAT_TO_EN[trace.dealer], taal) : '-'}
                        </strong>
                        {' · '}
                        {t('biddingTrace.kwetsbaarheidLabel')}{' '}
                        <strong className="text-slate-900 dark:text-slate-200">
                          {t(`handWerkplaats.kwetsbaarheidOpties.${trace.vulnerability ?? 'None'}`)}
                        </strong>
                        {' · '}
                        {t('biddingTrace.systeemLabel')}{' '}
                        <strong className="text-slate-900 dark:text-slate-200">
                          {trace.systeemNaam ?? trace.systeemId ?? '-'}
                        </strong>
                      </div>
                    </div>
                  );
                })()}

                {/* Winnende regel */}
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#1E5631] dark:text-emerald-300">
                    {t('biddingTrace.winnendeRegelTitel')}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-[#1E5631] dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 font-mono font-bold">
                      {trace.selectedBid.bid}
                    </span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {trace.selectedBid.triggeringRuleName ?? trace.selectedBid.triggeringRuleId}
                    </span>
                    <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700">
                      {trace.selectedBid.triggeringRuleId}
                    </span>
                    {trace.selectedBid.alert && (
                      <span className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-500/50 text-[10px] font-bold uppercase">
                        ALERT
                      </span>
                    )}
                    {trace.selectedBid.forcingStatus && (
                      <span className="px-1.5 py-0.5 rounded bg-sky-100 dark:bg-sky-900/60 text-sky-800 dark:text-sky-300 border border-sky-300 dark:border-sky-700 text-[10px] font-mono">
                        {trace.selectedBid.forcingStatus}
                      </span>
                    )}
                  </div>
                  <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                    {formatBiddingTraceExplanation(trace, taal)}
                  </p>
                  {trace.selectedBid.fallbackReason && (
                    <div className="flex items-start gap-1.5 p-2 rounded-lg bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700/70 text-amber-900 dark:text-amber-200 text-[11px]">
                      <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" />
                      <span>{trace.selectedBid.fallbackReason}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Suggested Bid vergelijking voor menselijke speler */}
              {trace.suggestedBidTrace && (
                <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-indigo-950/60 border border-emerald-200 dark:border-indigo-700/70 space-y-1">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#1E5631] dark:text-indigo-300">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{t('biddingTrace.suggestieMotorTitel')}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-slate-800 dark:text-indigo-100">
                    <span className="px-2 py-0.5 rounded bg-white dark:bg-indigo-900 border border-emerald-300 dark:border-indigo-600 font-mono font-bold text-[#1E5631] dark:text-indigo-100">
                      {formatBod(trace.suggestedBidTrace.selectedBid.bid, taal)}
                    </span>
                    <span className="font-mono text-[11px] text-emerald-700 dark:text-indigo-300">
                      ({trace.suggestedBidTrace.selectedBid.triggeringRuleId})
                    </span>
                    <span>— {formatBiddingTraceExplanation(trace.suggestedBidTrace, taal)}</span>
                  </div>
                </div>
              )}

              {/* Geëvalueerde Regels */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    {t('biddingTrace.regelsTitel')} ({gefilterdeRegels.length})
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      data-testid="bidding-trace-filter-btn"
                      onClick={() => setShowRejectedOnly((prev) => !prev)}
                      className="px-2.5 py-1 rounded-lg bg-white hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 text-[11px] font-semibold cursor-pointer"
                    >
                      {showRejectedOnly
                        ? t('biddingTrace.alleRegels')
                        : t('biddingTrace.alleenAfwijzingen')}
                    </button>
                    <button
                      type="button"
                      data-testid="bidding-trace-copy-text-btn"
                      onClick={() => handleCopy('text')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#1E5631] hover:bg-[#163E23] dark:bg-emerald-700 dark:hover:bg-emerald-600 text-white text-[11px] font-bold cursor-pointer"
                    >
                      {copiedMode === 'text' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      <span>
                        {copiedMode === 'text'
                          ? t('biddingTrace.gekopieerdMelding')
                          : t('biddingTrace.kopieerTekstKnop')}
                      </span>
                    </button>
                    <button
                      type="button"
                      data-testid="bidding-trace-copy-json-btn"
                      onClick={() => handleCopy('json')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 border border-slate-300 dark:border-slate-600 text-[11px] font-bold cursor-pointer"
                    >
                      {copiedMode === 'json' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      <span>
                        {copiedMode === 'json'
                          ? t('biddingTrace.gekopieerdMelding')
                          : t('biddingTrace.kopieerJsonKnop')}
                      </span>
                    </button>
                  </div>
                </div>

                {copyFallbackText && (
                  <textarea
                    readOnly
                    value={copyFallbackText}
                    rows={5}
                    className="w-full p-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 font-mono text-[11px] text-slate-800 dark:text-slate-200"
                  />
                )}

                <div className="max-h-64 overflow-y-auto space-y-1.5 pr-1">
                  {gefilterdeRegels.map((rule, idx) => {
                    const status = rule.status ?? (rule.matched ? 'MATCHED' : 'REJECTED');
                    const isMatched = status === 'MATCHED';
                    return (
                      <div
                        key={`${rule.ruleId}-${idx}`}
                        className={`p-2 rounded-lg border flex flex-col gap-1 ${
                          isMatched
                            ? 'bg-emerald-50/70 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-700/70'
                            : 'bg-slate-50 dark:bg-slate-900/90 border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            {isMatched ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-[#1E5631] dark:text-emerald-400 shrink-0" />
                            ) : (
                              <XCircle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
                            )}
                            <span
                              className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-bold ${
                                isMatched
                                  ? 'bg-emerald-100 dark:bg-emerald-900 text-[#1E5631] dark:text-emerald-300'
                                  : 'bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300 border border-rose-300 dark:border-rose-800/70'
                              }`}
                            >
                              {status}
                            </span>
                            <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {rule.ruleName}
                            </span>
                            <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                              ({rule.ruleId})
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 font-mono text-[10px] text-slate-500 dark:text-slate-400 shrink-0">
                            {rule.bid && (
                              <span className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700">
                                {rule.bid}
                              </span>
                            )}
                            {rule.priority !== undefined && <span>prio {rule.priority}</span>}
                          </div>
                        </div>
                        {!isMatched && rule.rejectionReason && (
                          <div className="text-[11px] text-rose-700 dark:text-rose-300 pl-5">
                            {t('biddingTrace.redenPrefix')} {rule.rejectionReason}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
                </>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}
