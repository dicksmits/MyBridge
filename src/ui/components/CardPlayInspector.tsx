import { useState, useMemo, type ReactElement } from 'react';
import {
  X,
  Search,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Code2,
  GraduationCap,
  Sparkles,
  BookOpen,
  Radio,
} from 'lucide-react';
import type {
  CardPlayTrace,
  PlayRuleCategory,
  SignalSystem,
} from '../../types/cardPlayTracing';
import type { InspectieModus } from '../../utils/playerPreferences';
import {
  getCardPlayRuleById,
  getCardPlayRuleCatalog,
  getCardPlayRuleCatalogStats,
  type CardPlayRuleCatalogItem,
} from '../../engine/play/cardPlayRuleCatalog';
import { useTranslation, type OndersteundeTaal } from '../../i18n';
import { formatBod, formatKaart, formatWindrichting } from '../../i18n/bridgeFormat';

export interface CardPlayInspectorProps {
  traces: readonly CardPlayTrace[];
  isOpen: boolean;
  onClose: () => void;
  mode: InspectieModus;
  onToggleMode?: (newMode: InspectieModus) => void;
  activeTrickNumber?: number;
  onSelectTrick?: (trickNumber: number) => void;
  activeTraceId?: string | null;
  onSelectTraceId?: (traceId: string) => void;
  initialTab?: 'explanation' | 'candidates' | 'catalog';
  signalSystem?: SignalSystem;
}

const CATEGORY_ORDER: readonly PlayRuleCategory[] = [
  'OPENING_LEAD',
  'DEFENSIVE_PLAY',
  'DECLARER_PLAY',
  'SOLVER_HEURISTIC',
];

function formatTrainerExplanationForLanguage(
  trace: CardPlayTrace,
  matchedRule: CardPlayRuleCatalogItem | undefined,
  taal: OndersteundeTaal
): string {
  if (taal === 'nl') {
    return trace.trainerExplanation;
  }
  const seatName = formatWindrichting(trace.context.seat, taal, { volledig: true });
  const cardLabel = formatKaart(trace.chosenCard, taal);
  if (taal === 'en') {
    return matchedRule
      ? `${seatName} plays ${cardLabel} — ${matchedRule.name}.`
      : `${seatName} plays ${cardLabel}.`;
  }
  return matchedRule
    ? `${seatName} joue ${cardLabel} — ${matchedRule.name}.`
    : `${seatName} joue ${cardLabel}.`;
}

function formatCandidateReasonForLanguage(
  cand: CardPlayTrace['candidates'][number],
  taal: OndersteundeTaal
): string {
  if (taal === 'nl') {
    return cand.reason;
  }
  if (cand.ruleId) {
    const rule = getCardPlayRuleById(cand.ruleId, taal);
    if (rule) return rule.name;
  }
  const cardLabel = formatKaart(cand.card, taal);
  if (taal === 'en') {
    return cand.reason === 'Alternatieve legale kaart'
      ? 'Alternative legal card'
      : `Legal candidate (${cardLabel})`;
  }
  return cand.reason === 'Alternatieve legale kaart'
    ? 'Carte légale alternative'
    : `Carte candidate (${cardLabel})`;
}

export function CardPlayInspector({
  traces,
  isOpen,
  onClose,
  mode,
  onToggleMode,
  activeTrickNumber: controlledTrickNumber,
  onSelectTrick,
  activeTraceId: controlledTraceId,
  onSelectTraceId,
  initialTab,
  signalSystem,
}: CardPlayInspectorProps): ReactElement | null {
  const { t, taal } = useTranslation();
  const [activeTab, setActiveTab] = useState<'explanation' | 'candidates' | 'catalog'>(
    initialTab ?? (mode === 'developer' ? 'candidates' : 'explanation')
  );
  const [catalogFilter, setCatalogFilter] = useState<'all' | 'implemented' | 'planned'>('all');
  const [internalTrickNumber, setInternalTrickNumber] = useState<number>(() => {
    if (controlledTrickNumber) return controlledTrickNumber;
    return traces[0]?.context.trickNumber ?? 1;
  });
  const [internalTraceId, setInternalTraceId] = useState<string | null>(() => {
    if (controlledTraceId !== undefined) return controlledTraceId;
    return traces[0]?.id ?? null;
  });

  const catalog = useMemo(() => getCardPlayRuleCatalog(taal), [taal]);
  const catalogStats = useMemo(() => getCardPlayRuleCatalogStats(taal), [taal]);

  const filteredCatalog = useMemo<readonly CardPlayRuleCatalogItem[]>(() => {
    if (catalogFilter === 'implemented') {
      return catalog.filter((r) => r.status === 'implemented');
    }
    if (catalogFilter === 'planned') {
      return catalog.filter((r) => r.status === 'planned');
    }
    return catalog;
  }, [catalog, catalogFilter]);

  const groupedCatalog = useMemo(() => {
    return CATEGORY_ORDER.map((category) => ({
      category,
      label: t(`afspelInspector.categorieen.${category}`),
      items: filteredCatalog.filter((item) => item.category === category),
    })).filter((group) => group.items.length > 0);
  }, [filteredCatalog, t]);

  if (!isOpen || mode === 'off') {
    return null;
  }

  const isDeveloper = mode === 'developer';
  const currentTrickNumber = controlledTrickNumber ?? internalTrickNumber;

  const trickTraces = traces.filter((t) => t.context.trickNumber === currentTrickNumber);
  const effectiveTraceId = controlledTraceId ?? internalTraceId;
  const activeTrace =
    trickTraces.find((t) => t.id === effectiveTraceId) ??
    traces.find((t) => t.id === effectiveTraceId) ??
    trickTraces[0] ??
    traces[0] ??
    null;

  const handleTrickSelect = (trickNum: number) => {
    setInternalTrickNumber(trickNum);
    onSelectTrick?.(trickNum);
    const firstInTrick = traces.find((t) => t.context.trickNumber === trickNum);
    if (firstInTrick) {
      setInternalTraceId(firstInTrick.id);
      onSelectTraceId?.(firstInTrick.id);
    }
  };

  const handleTraceSelect = (trace: CardPlayTrace) => {
    setInternalTrickNumber(trace.context.trickNumber);
    setInternalTraceId(trace.id);
    onSelectTrick?.(trace.context.trickNumber);
    onSelectTraceId?.(trace.id);
  };

  const matchedRule = activeTrace
    ? getCardPlayRuleById(activeTrace.matchedRuleId, taal)
    : undefined;
  const activeSignalConvention: SignalSystem =
    activeTrace?.context.activeSignalSystem ?? signalSystem ?? 'STANDARD_HIGH_LOW';

  const currentGlobalIndex = activeTrace
    ? traces.findIndex((t) => t.id === activeTrace.id)
    : -1;

  const handlePrevPlay = () => {
    if (currentGlobalIndex > 0) {
      handleTraceSelect(traces[currentGlobalIndex - 1]);
    }
  };

  const handleNextPlay = () => {
    if (currentGlobalIndex >= 0 && currentGlobalIndex < traces.length - 1) {
      handleTraceSelect(traces[currentGlobalIndex + 1]);
    }
  };

  return (
    <div
      data-testid="cardplay-inspector-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="relative w-full max-w-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white border-b border-slate-200 dark:border-slate-800 gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-1.5 rounded-lg bg-emerald-100 dark:bg-emerald-500/20 text-[#1E5631] dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/30 shrink-0">
              <Search className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-sm tracking-tight">{t('afspelInspector.titel')}</span>
                <span
                  data-testid="cardplay-inspector-mode-badge"
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider shrink-0 ${
                    isDeveloper
                      ? 'bg-amber-100 dark:bg-amber-400/20 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-400/40'
                      : 'bg-sky-100 dark:bg-sky-400/20 text-sky-800 dark:text-sky-300 border border-sky-300 dark:border-sky-400/40'
                  }`}
                >
                  {isDeveloper ? (
                    <>
                      <Code2 className="w-3 h-3" /> {t('biedInspector.developerMode')}
                    </>
                  ) : (
                    <>
                      <GraduationCap className="w-3 h-3" /> {t('biedInspector.trainerModus')}
                    </>
                  )}
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-white dark:bg-slate-800 text-[#1E5631] dark:text-emerald-300 border border-emerald-300 dark:border-slate-700 shrink-0">
                  <Radio className="w-3 h-3" />
                  {t(`afspelInspector.signaalSystemen.${activeSignalConvention}`)}
                </span>
              </div>
              {activeTrace ? (
                <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 truncate">
                  {t('afspelInspector.slagPrefix')} <strong className="text-slate-900 dark:text-slate-200 tabular-nums">{activeTrace.context.trickNumber}</strong>
                  {' · '}
                  {t('afspelInspector.zitplaatsPrefix')} <strong className="text-slate-900 dark:text-slate-200">{formatWindrichting(activeTrace.context.seat, taal)}</strong>
                  {' ('}
                  <span>{t(`afspelInspector.rollen.${activeTrace.context.dutchRole}`)}</span>
                  {`) · ${t('afspelInspector.kaartPrefix')} `}
                  <strong className="text-[#1E5631] dark:text-emerald-400 font-mono">{formatKaart(activeTrace.chosenCard, taal)}</strong>
                  {isDeveloper && (
                    <span className="ml-2 font-mono text-[10px] text-amber-700 dark:text-amber-300">
                      [{activeTrace.matchedRuleId}]
                    </span>
                  )}
                </p>
              ) : (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {t('afspelInspector.geenTracesSub')}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onToggleMode && (
              <div className="inline-flex rounded-lg bg-slate-200/70 dark:bg-slate-800 p-0.5 border border-slate-300 dark:border-slate-700 text-xs">
                <button
                  type="button"
                  data-testid="cardplay-toggle-mode-trainer"
                  onClick={() => onToggleMode('trainer')}
                  className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    mode === 'trainer'
                      ? 'bg-sky-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {t('biedInspector.trainerKnop')}
                </button>
                <button
                  type="button"
                  data-testid="cardplay-toggle-mode-developer"
                  onClick={() => onToggleMode('developer')}
                  className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    mode === 'developer'
                      ? 'bg-amber-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {t('biedInspector.developerKnop')}
                </button>
              </div>
            )}

            <button
              type="button"
              data-testid="close-cardplay-inspector-btn"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              title={t('biedInspector.sluiten')}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Slag-selector (Slag 1 t/m 13) + Navigatie */}
        <div className="px-5 py-2.5 bg-slate-100 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              {t('afspelInspector.slagenBereik')}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                data-testid="cardplay-prev-btn"
                onClick={handlePrevPlay}
                disabled={currentGlobalIndex <= 0}
                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap shrink-0"
              >
                <ChevronLeft className="w-3.5 h-3.5" /> {t('afspelInspector.vorigeKaart')}
              </button>
              <span className="font-mono text-[11px] text-slate-600 dark:text-slate-300 font-semibold tabular-nums px-1">
                {traces.length > 0 && currentGlobalIndex >= 0
                  ? `${currentGlobalIndex + 1}/${traces.length}`
                  : '0/0'}
              </span>
              <button
                type="button"
                data-testid="cardplay-next-btn"
                onClick={handleNextPlay}
                disabled={currentGlobalIndex < 0 || currentGlobalIndex >= traces.length - 1}
                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap shrink-0"
              >
                {t('afspelInspector.volgendeKaart')} <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
            {Array.from({ length: 13 }, (_, idx) => idx + 1).map((trickNum) => {
              const hasTraces = traces.some((tItem) => tItem.context.trickNumber === trickNum);
              const isSelected = currentTrickNumber === trickNum;
              return (
                <button
                  key={trickNum}
                  type="button"
                  data-testid={`trick-selector-${trickNum}`}
                  onClick={() => handleTrickSelect(trickNum)}
                  className={`px-2 py-1 rounded-md text-[11px] font-mono font-bold tabular-nums transition-colors cursor-pointer whitespace-nowrap shrink-0 border ${
                    isSelected
                      ? 'bg-emerald-700 text-white border-emerald-700 shadow-2xs'
                      : hasTraces
                      ? 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 border-slate-300 dark:border-slate-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 hover:border-emerald-400'
                      : 'bg-slate-200/70 dark:bg-slate-800/50 text-slate-400 dark:text-slate-500 border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-800'
                  }`}
                  title={
                    hasTraces
                      ? t('afspelInspector.slagBekijkenTitle', { nr: trickNum })
                      : t('afspelInspector.slagNietGespeeldTitle', { nr: trickNum })
                  }
                >
                  S{trickNum}
                </button>
              );
            })}
          </div>

          {/* Kaarten binnen geselecteerde slag */}
          {trickTraces.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-1">
              {trickTraces.map((tr) => {
                const isCardSelected = activeTrace?.id === tr.id;
                return (
                  <button
                    key={tr.id}
                    type="button"
                    data-testid={`trace-seat-${tr.context.seat}-trick-${tr.context.trickNumber}`}
                    onClick={() => handleTraceSelect(tr)}
                    className={`px-2.5 py-1.5 rounded-lg border text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
                      isCardSelected
                        ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-500 ring-1 ring-emerald-500/20 text-emerald-950 dark:text-emerald-200'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        {formatWindrichting(tr.context.seat, taal)} · {t(`afspelInspector.rollen.${tr.context.dutchRole}`)}
                      </div>
                      <div className="text-xs font-black font-mono text-slate-900 dark:text-white">
                        {formatKaart(tr.chosenCard, taal)}
                      </div>
                    </div>
                    <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 shrink-0 tabular-nums">
                      #{tr.context.playIndexInTrick}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Tab Bladen */}
        <div className="flex items-center gap-2 px-5 pt-3 border-b border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 text-xs font-semibold overflow-x-auto">
          <button
            type="button"
            data-testid="cardplay-tab-explanation"
            onClick={() => setActiveTab('explanation')}
            className={`pb-2 px-2 border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'explanation'
                ? 'border-emerald-600 text-emerald-800 dark:text-emerald-400 font-bold'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            {t('afspelInspector.tabUitlegSignaal')}
          </button>
          <button
            type="button"
            data-testid="cardplay-tab-candidates"
            onClick={() => setActiveTab('candidates')}
            className={`pb-2 px-2 border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'candidates'
                ? 'border-emerald-600 text-emerald-800 dark:text-emerald-400 font-bold'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            {t('afspelInspector.tabKandidatenTrace', { count: activeTrace?.candidates.length ?? 0 })}
          </button>
          <button
            type="button"
            data-testid="cardplay-tab-catalog"
            onClick={() => setActiveTab('catalog')}
            className={`pb-2 px-2 border-b-2 transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === 'catalog'
                ? 'border-emerald-600 text-emerald-800 dark:text-emerald-400 font-bold'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>{t('afspelInspector.tabCatalogus')}</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 font-mono font-bold tabular-nums">
              {catalogStats.implemented}/{catalogStats.total}
            </span>
          </button>
        </div>

        {/* Inhoud */}
        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          {/* Tab 1: Uitleg & Signaal */}
          {activeTab === 'explanation' && (
            <>
              {activeTrace ? (
                <div className="space-y-4">
                  {/* Beslissing & Educatieve uitleg */}
                  <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-950 dark:text-emerald-100 space-y-2">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2 font-bold text-sm text-emerald-900 dark:text-emerald-300">
                        <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span>{t('afspelInspector.gespeeldeKaartTitel', { kaart: formatKaart(activeTrace.chosenCard, taal) })}</span>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 text-[11px] font-bold text-emerald-900 dark:text-emerald-300">
                        {t(`afspelInspector.rollen.${activeTrace.context.dutchRole}`)}
                      </span>
                    </div>

                    {matchedRule && (
                      <div className="space-y-0.5">
                        <div className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                          {t('biedInspector.regelPrefix', { naam: matchedRule.name })}
                        </div>
                        <p className="text-[11px] text-emerald-900/80 dark:text-emerald-200/80 leading-relaxed">
                          {matchedRule.description}
                        </p>
                      </div>
                    )}

                    <p className="text-xs leading-relaxed text-emerald-950 dark:text-emerald-100 font-medium pt-1 border-t border-emerald-200/70 dark:border-emerald-800/70">
                      {formatTrainerExplanationForLanguage(activeTrace, matchedRule, taal)}
                    </p>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-emerald-800 dark:text-emerald-300 pt-1 border-t border-emerald-200/60 dark:border-emerald-800/60">
                      <span>
                        {t('biedInspector.regelIdPrefix')} <strong>{activeTrace.matchedRuleId}</strong>
                      </span>
                      <span>
                        {t('biedInspector.bronPrefix')} <strong>{activeTrace.decisionSource}</strong>
                      </span>
                    </div>
                  </div>

                  {/* Context & Signaalbetekenis */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-1.5">
                      <span className="text-[10px] uppercase font-bold tracking-wider text-slate-500 dark:text-slate-400 block">
                        {t('afspelInspector.spelcontextTitel')}
                      </span>
                      <div className="space-y-1 text-[11px] text-slate-700 dark:text-slate-300">
                        <div className="flex justify-between">
                          <span className="text-slate-500 dark:text-slate-400">{t('afspelInspector.contractLabel')}</span>
                          <strong className="font-mono text-slate-900 dark:text-slate-100">
                            {formatBod(activeTrace.context.contract, taal)}
                          </strong>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500 dark:text-slate-400">{t('afspelInspector.troefVoorgespeeldLabel')}</span>
                          <strong className="font-mono text-slate-900 dark:text-slate-100">
                            {activeTrace.context.trumpSuit ?? (taal === 'en' ? 'NT' : 'SA')} / {activeTrace.context.ledSuit ?? t('afspelInspector.uitkomstTekst')}
                          </strong>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500 dark:text-slate-400">{t('afspelInspector.actiefSignaleersysteem')}</span>
                          <strong className="text-slate-900 dark:text-slate-100">
                            {t(`afspelInspector.signaalSystemen.${activeTrace.context.activeSignalSystem}`)}
                          </strong>
                        </div>
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-sky-50/70 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 space-y-1.5">
                      <span className="text-[10px] uppercase font-bold tracking-wider text-sky-800 dark:text-sky-300 block">
                        {t('afspelInspector.signaalbetekenisTitel')}
                      </span>
                      <div className="font-bold text-xs text-sky-950 dark:text-sky-100">
                        {t(`afspelInspector.signaalBetekenissen.${activeTrace.signalMeaning}`)}
                      </div>
                      <div className="font-mono text-[10px] text-sky-800/80 dark:text-sky-300/80">
                        {t('afspelInspector.codePrefix')} {activeTrace.signalMeaning}
                      </div>
                    </div>
                  </div>

                  {/* Overwogen Alternatieve Kaarten */}
                  {activeTrace.candidates.length > 0 && (
                    <div className="space-y-1.5">
                      <span className="font-semibold text-slate-700 dark:text-slate-200 block">
                        {t('afspelInspector.overwogenKaarten')}
                      </span>
                      <div className="space-y-1">
                        {activeTrace.candidates.map((cand, idx) => (
                          <div
                            key={`${cand.card}-${idx}`}
                            className={`p-2 rounded-lg border flex items-center justify-between gap-2 ${
                              cand.card === activeTrace.chosenCard
                                ? 'bg-emerald-50/70 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-700'
                                : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono font-bold text-slate-900 dark:text-slate-100 text-[11px] shrink-0">
                                {formatKaart(cand.card, taal)}
                              </span>
                              <span className="text-slate-700 dark:text-slate-300 text-[11px] truncate">
                                {formatCandidateReasonForLanguage(cand, taal)}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 font-mono text-[10px] text-slate-500 dark:text-slate-400 shrink-0 tabular-nums">
                              {cand.ruleId && <span>{cand.ruleId}</span>}
                              {isDeveloper && <strong>score: {cand.score}</strong>}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-6 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-center text-slate-500 dark:text-slate-400">
                  {t('afspelInspector.geenTracesInSlag')}
                </div>
              )}
            </>
          )}

          {/* Tab 2: Kandidaten & Developer Trace */}
          {activeTab === 'candidates' && (
            <>
              {activeTrace ? (
                <div className="space-y-4">
                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2">
                    <span className="font-bold text-slate-900 dark:text-slate-100 block text-xs">
                      {t('afspelInspector.technischeTraceSamenvatting')}
                    </span>
                    <p className="font-mono text-[11px] text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-900 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700">
                      {activeTrace.developerSummary}
                    </p>
                    {activeTrace.simulationSummary && (
                      <p className="font-mono text-[11px] text-amber-900 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/50 p-2 rounded-lg border border-amber-200 dark:border-amber-800">
                        {activeTrace.simulationSummary}
                      </p>
                    )}
                    <table className="w-full text-left font-mono text-xs border-collapse">
                      <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                        <tr>
                          <td className="py-1 text-slate-600 dark:text-slate-400">traceId</td>
                          <td className="py-1 font-bold text-slate-900 dark:text-slate-100 text-right">{activeTrace.id}</td>
                        </tr>
                        <tr>
                          <td className="py-1 text-slate-600 dark:text-slate-400">matchedRuleId</td>
                          <td className="py-1 font-bold text-amber-700 dark:text-amber-400 text-right">{activeTrace.matchedRuleId}</td>
                        </tr>
                        <tr>
                          <td className="py-1 text-slate-600 dark:text-slate-400">decisionSource</td>
                          <td className="py-1 font-bold text-slate-900 dark:text-slate-100 text-right">{activeTrace.decisionSource}</td>
                        </tr>
                        <tr>
                          <td className="py-1 text-slate-600 dark:text-slate-400">activeSignalSystem</td>
                          <td className="py-1 font-bold text-slate-900 dark:text-slate-100 text-right">{activeTrace.context.activeSignalSystem}</td>
                        </tr>
                        <tr>
                          <td className="py-1 text-slate-600 dark:text-slate-400">signalMeaning</td>
                          <td className="py-1 font-bold text-sky-800 dark:text-sky-300 text-right">{activeTrace.signalMeaning}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  <div className="space-y-1.5">
                    <span className="font-bold text-slate-900 dark:text-slate-100 block text-xs">
                      {t('afspelInspector.kandidaatKaartenTitel', { count: activeTrace.candidates.length })}
                    </span>
                    <div className="overflow-x-auto border border-slate-200 dark:border-slate-700 rounded-xl">
                      <table className="w-full text-left text-[11px] border-collapse">
                        <thead className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 uppercase text-[10px]">
                          <tr>
                            <th className="py-2 px-3">{t('afspelInspector.kolomKaart')}</th>
                            <th className="py-2 px-3">{t('afspelInspector.kolomScore')}</th>
                            <th className="py-2 px-3">{t('afspelInspector.kolomRegelId')}</th>
                            <th className="py-2 px-3">{t('afspelInspector.kolomOnderbouwing')}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 dark:divide-slate-700 bg-white dark:bg-slate-900">
                          {activeTrace.candidates.map((cand, idx) => (
                            <tr
                              key={`${cand.card}-${idx}`}
                              className={cand.card === activeTrace.chosenCard ? 'bg-emerald-50/70 dark:bg-emerald-950/40' : ''}
                            >
                              <td className="py-2 px-3 font-mono font-bold text-slate-900 dark:text-slate-100">
                                {formatKaart(cand.card, taal)}
                              </td>
                              <td className="py-2 px-3 font-mono tabular-nums text-slate-700 dark:text-slate-300">
                                {cand.score}
                                {cand.expectedTricks !== undefined && (
                                  <span className="ml-1 text-amber-700 dark:text-amber-400">
                                    ({cand.expectedTricks} {t('afspelInspector.slagenKort')})
                                  </span>
                                )}
                              </td>
                              <td className="py-2 px-3 font-mono text-slate-600 dark:text-slate-400">
                                {cand.ruleId ?? '—'}
                              </td>
                              <td className="py-2 px-3 text-slate-700 dark:text-slate-300">
                                {formatCandidateReasonForLanguage(cand, taal)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-6 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-center text-slate-500 dark:text-slate-400">
                  {t('afspelInspector.geenTraceBeschikbaar')}
                </div>
              )}
            </>
          )}

          {/* Tab 3: Afspel-Regelcatalogus (gegroepeerd op categorie) */}
          {activeTab === 'catalog' && (
            <div className="space-y-4">
              {/* NBB Groen 9 — Afspel van SA-contracten */}
              <div className="p-4 rounded-xl bg-gradient-to-br from-emerald-50 to-teal-50 dark:from-emerald-950/60 dark:to-teal-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-950 dark:text-emerald-100 space-y-2">
                <div className="flex items-center gap-2 font-bold text-xs uppercase tracking-wider text-emerald-900 dark:text-emerald-300">
                  <BookOpen className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                  <span>{t('afspelInspector.nbbGroen9Titel')}</span>
                </div>
                <p className="text-[11px] text-emerald-900 dark:text-emerald-200 leading-relaxed">
                  {t('afspelInspector.nbbGroen9Tekst')}
                </p>
              </div>

              {/* Stats Banner */}
              <div className="grid grid-cols-3 gap-2.5">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-center">
                  <span className="block text-[10px] text-slate-500 dark:text-slate-400 uppercase font-bold">
                    {t('afspelInspector.totaalAfspelregels')}
                  </span>
                  <span className="text-base font-black text-slate-900 dark:text-slate-100 font-mono tabular-nums">
                    {catalogStats.total}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-center">
                  <span className="text-[10px] text-emerald-700 dark:text-emerald-300 uppercase font-bold flex items-center justify-center gap-1">
                    <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" /> {t('biedInspector.geimplementeerd')}
                  </span>
                  <span className="text-base font-black text-emerald-950 dark:text-emerald-100 font-mono tabular-nums">
                    {catalogStats.implemented} ({catalogStats.implementedPercentage}%)
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-center">
                  <span className="block text-[10px] text-amber-700 dark:text-amber-300 uppercase font-bold">
                    {t('afspelInspector.geplandRoadmap')}
                  </span>
                  <span className="text-base font-black text-amber-950 dark:text-amber-100 font-mono tabular-nums">
                    {catalogStats.planned}
                  </span>
                </div>
              </div>

              {/* Filter Buttons */}
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  data-testid="cardplay-catalog-filter-all"
                  onClick={() => setCatalogFilter('all')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    catalogFilter === 'all'
                      ? 'bg-[#1E5631] dark:bg-slate-100 text-white dark:text-slate-900'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {t('biedInspector.alleFilter', { count: catalogStats.total })}
                </button>
                <button
                  type="button"
                  data-testid="cardplay-catalog-filter-implemented"
                  onClick={() => setCatalogFilter('implemented')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    catalogFilter === 'implemented'
                      ? 'bg-emerald-700 text-white'
                      : 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-950'
                  }`}
                >
                  {t('biedInspector.geimplementeerdFilter', { count: catalogStats.implemented })}
                </button>
                <button
                  type="button"
                  data-testid="cardplay-catalog-filter-planned"
                  onClick={() => setCatalogFilter('planned')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    catalogFilter === 'planned'
                      ? 'bg-amber-700 text-white'
                      : 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-950'
                  }`}
                >
                  {t('biedInspector.geplandFilter', { count: catalogStats.planned })}
                </button>
              </div>

              {/* Gegroepeerd per Categorie */}
              <div className="space-y-4">
                {groupedCatalog.map((group) => (
                  <div key={group.category} className="space-y-2">
                    <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-700 pb-1">
                      <h4 className="font-bold text-xs uppercase tracking-wider text-slate-700 dark:text-slate-200">
                        {group.label}
                      </h4>
                      <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                        {t('biedInspector.aantalRegels', { count: group.items.length })}
                      </span>
                    </div>

                    <div className="space-y-2">
                      {group.items.map((item) => {
                        const isImplemented = item.status === 'implemented';
                        return (
                          <div
                            key={item.id}
                            className={`p-3 rounded-xl border flex flex-col gap-1 transition-all ${
                              isImplemented
                                ? 'bg-emerald-50/50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800'
                                : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 opacity-90'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <div className="flex items-center gap-2 min-w-0">
                                <span
                                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                                    isImplemented
                                      ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-900 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700'
                                      : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-600'
                                  }`}
                                >
                                  {isImplemented
                                    ? t('biedInspector.statusGeimplementeerd')
                                    : t('biedInspector.statusGepland')}
                                </span>
                                <span className="font-bold text-slate-900 dark:text-slate-100 text-xs">
                                  {item.name}
                                </span>
                              </div>
                              <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 shrink-0">
                                {item.id}
                              </span>
                            </div>

                            <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                              {item.description}
                            </p>

                            <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-200/50 dark:border-slate-700/60 flex items-center justify-between">
                              <span>{t('biedInspector.bronPrefix')} <em>{item.source}</em></span>
                              {item.implementedSession && (
                                <span>{t('afspelInspector.sessiePrefix', { nr: item.implementedSession })}</span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-slate-50 dark:bg-slate-800/80 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between text-xs shrink-0">
          <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
            {isDeveloper ? t('afspelInspector.footerDeveloper') : t('afspelInspector.footerTrainer')}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 bg-[#1E5631] hover:bg-[#163E23] dark:bg-slate-700 dark:hover:bg-slate-600 text-white font-semibold rounded-lg shadow-xs transition-colors cursor-pointer"
          >
            {t('biedInspector.sluiten')}
          </button>
        </div>
      </div>
    </div>
  );
}
