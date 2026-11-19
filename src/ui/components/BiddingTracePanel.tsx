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
} from 'lucide-react';
import {
  formatBiddingTraceText,
  formatBiddingTraceJson,
  type BiddingTrace,
} from '../../engine/bridge/tracing';
import type { Bid } from '../../types/bidding';
import { useTranslation } from '../../i18n';
import { formatBod, formatWindrichting } from '../../i18n/bridgeFormat';

export interface BiddingTracePanelProps {
  enabled: boolean;
  trace: BiddingTrace | null | undefined;
  bids?: readonly Bid[];
  selectedIndex?: number;
  onSelectBidIndex?: (index: number) => void;
  defaultExpanded?: boolean;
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
}: BiddingTracePanelProps): ReactElement | null {
  const { t, taal } = useTranslation();
  const [isExpanded, setIsExpanded] = useState<boolean>(defaultExpanded);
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

  return (
    <section
      data-testid="bidding-trace-panel"
      className="rounded-2xl border-2 border-amber-300/90 dark:border-amber-700/80 bg-slate-950 text-slate-100 shadow-lg overflow-hidden"
    >
      {/* Header */}
      <div className="px-4 py-3 bg-slate-900/95 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/40 text-amber-300 text-[11px] font-bold uppercase tracking-wider">
            <Terminal className="w-3.5 h-3.5" />
            <span>DEV</span>
          </span>
          <h3 className="text-sm font-bold tracking-tight text-white">
            {t('biddingTrace.paneelTitel')}
          </h3>
          {trace && (
            <div className="flex items-center gap-1.5 text-[11px] font-mono">
              <span className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-700/70 font-bold">
                {trace.selectedBid.bid}
              </span>
              <span className="text-slate-400">
                {formatWindrichting(TRACE_SEAT_TO_EN[trace.seat], taal)} · {trace.biddingPhase ?? 'opening'}
              </span>
              <span className="px-1.5 py-0.5 rounded bg-emerald-900/60 text-emerald-300 border border-emerald-800">
                {matchedCount} MATCHED
              </span>
              <span className="px-1.5 py-0.5 rounded bg-rose-900/50 text-rose-300 border border-rose-800">
                {rejectedCount} REJECTED
              </span>
            </div>
          )}
        </div>

        <button
          type="button"
          data-testid="bidding-trace-toggle-btn"
          onClick={() => setIsExpanded((prev) => !prev)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold cursor-pointer transition-colors"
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

      {isExpanded && (
        <div className="p-4 space-y-4 text-xs">
          {/* Optionele snelle bod-kiezer */}
          {bids && bids.length > 0 && onSelectBidIndex && (
            <div className="flex items-center gap-1.5 flex-wrap pb-2 border-b border-slate-800">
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
                        ? 'bg-amber-500 text-slate-950 border-amber-400'
                        : 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'
                    }`}
                  >
                    #{idx + 1} {formatBod(bod, taal)}
                  </button>
                );
              })}
            </div>
          )}

          {!trace ? (
            <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 text-slate-400">
              {t('biddingTrace.geenTraceBeschikbaar')}
            </div>
          ) : (
            <>
              {/* Handevaluatie & Winnende Regel */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                {/* Handevaluatie */}
                <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 space-y-2">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                    {t('biddingTrace.handEvaluatieTitel')}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 font-mono text-slate-100">
                    <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 font-bold text-emerald-300">
                      {trace.handEvaluation.hcp} HCP
                    </span>
                    <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700">
                      {trace.handEvaluation.distributionPoints ?? 0} Dist
                    </span>
                    <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 font-bold text-sky-300">
                      {trace.handEvaluation.totalPoints ??
                        trace.handEvaluation.hcp + (trace.handEvaluation.distributionPoints ?? 0)}{' '}
                      Totaal
                    </span>
                    <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700">
                      {trace.handEvaluation.zarPoints} ZAR
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-slate-300 font-mono">
                    <span>
                      ♠{s} ♥{h} ♦{d} ♣{c}
                    </span>
                    <span>·</span>
                    <span>{trace.handEvaluation.playTricks} speelslagen</span>
                    <span>·</span>
                    <span>
                      Stopper: {trace.handEvaluation.hasStopperInOpponentSuit ? 'Ja' : 'Nee'}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Gever: <strong className="text-slate-200">{trace.dealer ? formatWindrichting(TRACE_SEAT_TO_EN[trace.dealer], taal) : '-'}</strong>
                    {' · '}
                    Kwetsbaarheid: <strong className="text-slate-200">{trace.vulnerability ?? 'None'}</strong>
                    {' · '}
                    Systeem: <strong className="text-slate-200">{trace.systeemNaam ?? trace.systeemId ?? '-'}</strong>
                  </div>
                </div>

                {/* Winnende regel */}
                <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 space-y-2">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                    {t('biddingTrace.winnendeRegelTitel')}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-700 font-mono font-bold">
                      {trace.selectedBid.bid}
                    </span>
                    <span className="font-semibold text-white">
                      {trace.selectedBid.triggeringRuleName ?? trace.selectedBid.triggeringRuleId}
                    </span>
                    <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                      {trace.selectedBid.triggeringRuleId}
                    </span>
                    {trace.selectedBid.alert && (
                      <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/50 text-[10px] font-bold uppercase">
                        ALERT
                      </span>
                    )}
                    {trace.selectedBid.forcingStatus && (
                      <span className="px-1.5 py-0.5 rounded bg-sky-900/60 text-sky-300 border border-sky-700 text-[10px] font-mono">
                        {trace.selectedBid.forcingStatus}
                      </span>
                    )}
                  </div>
                  <p className="text-slate-300 leading-relaxed">
                    {trace.selectedBid.humanExplanation}
                  </p>
                  {trace.selectedBid.fallbackReason && (
                    <div className="flex items-start gap-1.5 p-2 rounded-lg bg-amber-950/60 border border-amber-700/70 text-amber-200 text-[11px]">
                      <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0 text-amber-400" />
                      <span>{trace.selectedBid.fallbackReason}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Suggested Bid vergelijking voor menselijke speler */}
              {trace.suggestedBidTrace && (
                <div className="p-3 rounded-xl bg-indigo-950/60 border border-indigo-700/70 space-y-1">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-indigo-300">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{t('biddingTrace.suggestieMotorTitel')}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-indigo-100">
                    <span className="px-2 py-0.5 rounded bg-indigo-900 border border-indigo-600 font-mono font-bold">
                      {trace.suggestedBidTrace.selectedBid.bid}
                    </span>
                    <span className="font-mono text-[11px] text-indigo-300">
                      ({trace.suggestedBidTrace.selectedBid.triggeringRuleId})
                    </span>
                    <span>— {trace.suggestedBidTrace.selectedBid.humanExplanation}</span>
                  </div>
                </div>
              )}

              {/* Geëvalueerde Regels */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                    {t('biddingTrace.regelsTitel')} ({gefilterdeRegels.length})
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      data-testid="bidding-trace-filter-btn"
                      onClick={() => setShowRejectedOnly((prev) => !prev)}
                      className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-[11px] font-semibold cursor-pointer"
                    >
                      {showRejectedOnly
                        ? t('biddingTrace.alleRegels')
                        : t('biddingTrace.alleenAfwijzingen')}
                    </button>
                    <button
                      type="button"
                      data-testid="bidding-trace-copy-text-btn"
                      onClick={() => handleCopy('text')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-[11px] font-bold cursor-pointer"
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
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-[11px] font-bold cursor-pointer"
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
                    className="w-full p-2 rounded-lg bg-slate-900 border border-slate-700 font-mono text-[11px] text-slate-200"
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
                            ? 'bg-emerald-950/50 border-emerald-700/70'
                            : 'bg-slate-900/90 border-slate-800'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            {isMatched ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                            ) : (
                              <XCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                            )}
                            <span
                              className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-bold ${
                                isMatched
                                  ? 'bg-emerald-900 text-emerald-300'
                                  : 'bg-rose-950 text-rose-300 border border-rose-800/70'
                              }`}
                            >
                              {status}
                            </span>
                            <span className="font-semibold text-slate-100 truncate">
                              {rule.ruleName}
                            </span>
                            <span className="font-mono text-[10px] text-slate-400">
                              ({rule.ruleId})
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 font-mono text-[10px] text-slate-400 shrink-0">
                            {rule.bid && (
                              <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-200 border border-slate-700">
                                {rule.bid}
                              </span>
                            )}
                            {rule.priority !== undefined && <span>prio {rule.priority}</span>}
                          </div>
                        </div>
                        {!isMatched && rule.rejectionReason && (
                          <div className="text-[11px] text-rose-300 pl-5">
                            Reden: {rule.rejectionReason}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}
