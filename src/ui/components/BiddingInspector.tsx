import { useState, useMemo, type ReactElement } from 'react';
import {
  X,
  Search,
  CheckCircle2,
  XCircle,
  ChevronLeft,
  ChevronRight,
  Code2,
  GraduationCap,
  Sparkles,
  BookOpen,
} from 'lucide-react';
import {
  formatBiddingTraceExplanation,
  type BiddingTrace,
} from '../../engine/bridge/tracing';
import type { Bid } from '../../types/bidding';
import type { InspectieModus } from '../../utils/playerPreferences';
import {
  getBiddingRuleCatalog,
  getBiddingRuleCatalogStats,
  localizeBiddingFamilyName,
  resolveBiddingRuleAndFamilyInfo,
  resolveSysteemVoorInspector,
  type BiddingRuleCatalogItem,
} from '../../engine/bridge/biddingRuleCatalog';
import { INGEBOUWDE_JSON_SYSTEMEN } from '../../data/bidding';
import {
  getCardPlayRuleCatalog,
  getCardPlayRuleCatalogStats,
  type CardPlayRuleCatalogItem,
} from '../../engine/play/cardPlayRuleCatalog';
import type { PlayRuleCategory } from '../../types/cardPlayTracing';
import { useTranslation } from '../../i18n';
import { formatBod, formatWindrichting } from '../../i18n/bridgeFormat';

export interface BiddingInspectorProps {
  trace?: BiddingTrace | null;
  bod?: Bid | null;
  speler?: 'Noord' | 'Oost' | 'Zuid' | 'West' | string;
  isOpen: boolean;
  onClose: () => void;
  mode: InspectieModus;
  onToggleMode?: (newMode: InspectieModus) => void;
  biedingen?: readonly Bid[];
  actieveIndex?: number;
  onSelectIndex?: (index: number) => void;
  initialTab?: 'explanation' | 'rules' | 'evaluation' | 'catalog';
  initialCatalogDomain?: 'bidding' | 'cardplay';
  isSpelVoltooid?: boolean;
  isAnalyseTafel?: boolean;
  mensPositie?: 'Noord' | 'Oost' | 'Zuid' | 'West' | 'north' | 'east' | 'south' | 'west' | string;
}

const CARD_PLAY_CATEGORY_ORDER: readonly PlayRuleCategory[] = [
  'OPENING_LEAD',
  'DEFENSIVE_PLAY',
  'DECLARER_PLAY',
  'SOLVER_HEURISTIC',
];

const WINDRICHTING_INPUTS = new Set([
  'north', 'east', 'south', 'west',
  'n', 'e', 's', 'w', 'o',
  'noord', 'oost', 'zuid',
  'nord', 'est', 'sud', 'ouest',
]);

export function BiddingInspector({
  trace,
  bod: _bod,
  speler = 'Oost',
  isOpen,
  onClose,
  mode,
  onToggleMode,
  biedingen,
  actieveIndex = 0,
  onSelectIndex,
  initialTab,
  initialCatalogDomain = 'bidding',
  isSpelVoltooid,
  isAnalyseTafel,
  mensPositie,
}: BiddingInspectorProps): ReactElement | null {
  const { t, taal } = useTranslation();
  const [activeTab, setActiveTab] = useState<'explanation' | 'rules' | 'evaluation' | 'catalog'>(
    initialTab ?? (mode === 'developer' ? 'rules' : 'explanation')
  );
  const [catalogDomain, setCatalogDomain] = useState<'bidding' | 'cardplay'>(initialCatalogDomain);
  const [catalogFilter, setCatalogFilter] = useState<'all' | 'implemented' | 'planned'>('all');

  const isActiefSpel = isSpelVoltooid === false && !isAnalyseTafel;
  const mensPositieNorm = (mensPositie ?? 'Zuid').trim().toLowerCase();
  const isMensNZ = ['noord', 'zuid', 'north', 'south', 'n', 's'].includes(mensPositieNorm);
  const spelerNorm = speler.trim().toLowerCase();
  const isSpelerNZ = ['noord', 'zuid', 'north', 'south', 'n', 's'].includes(spelerNorm);
  const isTegenstander = isMensNZ ? !isSpelerNZ : isSpelerNZ;

  const actiefSysteem = useMemo(
    () =>
      resolveSysteemVoorInspector(
        trace?.systeemId ?? _bod?.analyse?.herkomst.systeemId
      ),
    [trace?.systeemId, _bod?.analyse?.herkomst.systeemId]
  );

  const actieveSysteemNaam =
    trace?.systeemNaam ??
    _bod?.analyse?.herkomst.systeemNaam ??
    actiefSysteem.naam;

  const isCustomSysteem =
    trace?.isCustomSysteem ??
    (!INGEBOUWDE_JSON_SYSTEMEN.some((s) => s.id === actiefSysteem.id) ||
      Boolean(
        (actiefSysteem.customRules?.length ?? 0) > 0 ||
          (actiefSysteem.customRegels?.length ?? 0) > 0 ||
          (actiefSysteem.customFamilies?.length ?? 0) > 0
      ));

  const catalog = useMemo(
    () => getBiddingRuleCatalog(actiefSysteem, taal),
    [actiefSysteem, taal]
  );
  const catalogStats = useMemo(
    () => getBiddingRuleCatalogStats(actiefSysteem, taal),
    [actiefSysteem, taal]
  );
  const cardPlayCatalog = useMemo(() => getCardPlayRuleCatalog(taal), [taal]);
  const cardPlayCatalogStats = useMemo(() => getCardPlayRuleCatalogStats(taal), [taal]);

  const filteredCatalog = useMemo<readonly BiddingRuleCatalogItem[]>(() => {
    if (catalogFilter === 'implemented') {
      return catalog.filter((r) => r.status === 'implemented');
    }
    if (catalogFilter === 'planned') {
      return catalog.filter((r) => r.status === 'planned');
    }
    return catalog;
  }, [catalog, catalogFilter]);

  const filteredCardPlayCatalog = useMemo<readonly CardPlayRuleCatalogItem[]>(() => {
    if (catalogFilter === 'implemented') {
      return cardPlayCatalog.filter((r) => r.status === 'implemented');
    }
    if (catalogFilter === 'planned') {
      return cardPlayCatalog.filter((r) => r.status === 'planned');
    }
    return cardPlayCatalog;
  }, [cardPlayCatalog, catalogFilter]);

  const groupedCardPlayCatalog = useMemo(() => {
    return CARD_PLAY_CATEGORY_ORDER.map((cat) => ({
      category: cat,
      label: t(`afspelInspector.categorieen.${cat}`),
      items: filteredCardPlayCatalog.filter((item) => item.category === cat),
    })).filter((group) => group.items.length > 0);
  }, [filteredCardPlayCatalog, t]);

  if (!isOpen || mode === 'off' || !trace) {
    return null;
  }

  const isDeveloper = mode === 'developer';
  const hasHistory = biedingen && biedingen.length > 0;

  const handlePrev = () => {
    if (onSelectIndex && actieveIndex > 0) {
      onSelectIndex(actieveIndex - 1);
    }
  };

  const handleNext = () => {
    if (onSelectIndex && biedingen && actieveIndex < biedingen.length - 1) {
      onSelectIndex(actieveIndex + 1);
    }
  };

  const enrichedConsideredRules = trace.consideredRules.map((rule) => {
    const resolved = resolveBiddingRuleAndFamilyInfo(rule.ruleId, actiefSysteem, taal);
    const ruleName =
      taal === 'nl'
        ? rule.ruleName && rule.ruleName !== rule.ruleId
          ? rule.ruleName
          : (resolved?.ruleName ?? rule.ruleName)
        : (resolved?.ruleName ?? rule.ruleName);
    const familieNaam =
      taal === 'nl'
        ? (rule.familieNaam ?? resolved?.familieNaam)
        : (resolved?.familieNaam ??
          (rule.familieNaam ? localizeBiddingFamilyName(rule.familieNaam, taal) : undefined));
    const familieId = rule.familieId ?? resolved?.familieId;
    const isCustomRule = Boolean(rule.isCustomRule ?? resolved?.isCustomRule);
    return {
      ...rule,
      ruleName,
      familieId,
      familieNaam,
      isCustomRule,
      resolvedDescription: resolved?.description,
    };
  });

  const resolvedTriggeringRule = resolveBiddingRuleAndFamilyInfo(
    trace.selectedBid.triggeringRuleId,
    actiefSysteem,
    taal
  );
  const selectedRule = enrichedConsideredRules.find(
    (r) => r.ruleId === trace.selectedBid.triggeringRuleId
  );
  const selectedRuleName =
    taal === 'nl'
      ? (selectedRule?.ruleName ??
        trace.selectedBid.triggeringRuleName ??
        resolvedTriggeringRule?.ruleName)
      : (resolvedTriggeringRule?.ruleName ??
        selectedRule?.ruleName ??
        trace.selectedBid.triggeringRuleName);
  const selectedRuleFamilyName =
    taal === 'nl'
      ? (selectedRule?.familieNaam ??
        trace.selectedBid.familieNaam ??
        resolvedTriggeringRule?.familieNaam)
      : (resolvedTriggeringRule?.familieNaam ??
        selectedRule?.familieNaam ??
        (trace.selectedBid.familieNaam
          ? localizeBiddingFamilyName(trace.selectedBid.familieNaam, taal)
          : undefined));
  const selectedRuleIsCustom = Boolean(
    selectedRule?.isCustomRule ??
      trace.selectedBid.isCustomRule ??
      resolvedTriggeringRule?.isCustomRule
  );
  const selectedBidDisplay =
    taal === 'nl' ? trace.selectedBid.bid : formatBod(trace.selectedBid.bid, taal);
  const selectedHumanExplanation =
    taal === 'nl'
      ? trace.selectedBid.humanExplanation
      : (selectedRule?.resolvedDescription ??
        resolvedTriggeringRule?.description ??
        formatBiddingTraceExplanation(trace, taal, actiefSysteem));

  return (
    <div
      data-testid="bidding-inspector-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-200"
    >
      <div className="relative w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-emerald-100 dark:bg-emerald-500/20 text-[#1E5631] dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/30">
              <Search className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-sm tracking-tight">{t('biedInspector.titel')}</span>
                <span
                  data-testid="inspector-mode-badge"
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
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
                <span
                  data-testid="inspector-active-system-badge"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-100 dark:bg-emerald-500/20 text-[#1E5631] dark:text-emerald-200 border border-emerald-300 dark:border-emerald-400/40"
                >
                  {t('biedInspector.actiefSysteem', { naam: actieveSysteemNaam })}
                  {isCustomSysteem && (
                    <span
                      data-testid="inspector-custom-system-badge"
                      className="ml-1 px-1 py-0.2 rounded bg-emerald-200 dark:bg-emerald-400/30 text-emerald-900 dark:text-emerald-100 uppercase text-[9px] font-bold"
                    >
                      {t('biedInspector.externCustom')}
                    </span>
                  )}
                </span>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-400">
                {t('biedInspector.spelerLabel')}{' '}
                <strong className="text-slate-900 dark:text-slate-200">
                  {WINDRICHTING_INPUTS.has(speler.trim().toLowerCase())
                    ? formatWindrichting(speler, taal, { volledig: true })
                    : speler}
                </strong>{' '}
                · {t('biedInspector.bodLabel')}{' '}
                <strong className="text-[#1E5631] dark:text-emerald-400 font-mono">{selectedBidDisplay}</strong>
                {isDeveloper && (
                  <span className="ml-2 font-mono text-[10px] text-amber-700 dark:text-amber-300">
                    (triggeringRuleId: {trace.selectedBid.triggeringRuleId})
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onToggleMode && (
              <div className="inline-flex rounded-lg bg-slate-200/70 dark:bg-slate-800 p-0.5 border border-slate-300 dark:border-slate-700 text-xs">
                <button
                  type="button"
                  data-testid="toggle-mode-trainer"
                  onClick={() => onToggleMode('trainer')}
                  className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors cursor-pointer ${
                    mode === 'trainer'
                      ? 'bg-sky-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {t('biedInspector.trainerKnop')}
                </button>
                <button
                  type="button"
                  data-testid="toggle-mode-developer"
                  onClick={() => onToggleMode('developer')}
                  className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors cursor-pointer ${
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
              data-testid="close-inspector-btn"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              title={t('biedInspector.sluiten')}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Bieding Carousel / Navigatie indien meerdere biedingen in historie */}
        {hasHistory && (
          <div className="flex items-center justify-between px-5 py-2 bg-slate-100 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800 text-xs">
            <button
              type="button"
              data-testid="inspector-prev-bid"
              onClick={handlePrev}
              disabled={actieveIndex <= 0}
              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer shadow-2xs"
            >
              <ChevronLeft className="w-3.5 h-3.5" /> {t('biedInspector.vorigBod')}
            </button>

            <span className="font-mono text-[11px] text-slate-600 dark:text-slate-300 font-semibold">
              {t('biedInspector.bodTeller', { huidig: actieveIndex + 1, totaal: biedingen.length })}
            </span>

            <button
              type="button"
              data-testid="inspector-next-bid"
              onClick={handleNext}
              disabled={actieveIndex >= biedingen.length - 1}
              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer shadow-2xs"
            >
              {t('biedInspector.volgendBod')} <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Tab Bladen */}
        <div className="flex items-center gap-2 px-5 pt-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 text-xs font-semibold overflow-x-auto">
          <button
            type="button"
            data-testid="tab-explanation"
            onClick={() => setActiveTab('explanation')}
            className={`pb-2 px-2 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'explanation'
                ? 'border-emerald-600 text-emerald-800 dark:text-emerald-400 font-bold'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            {t('biedInspector.tabUitleg')}
          </button>
          <button
            type="button"
            data-testid="tab-rules"
            onClick={() => setActiveTab('rules')}
            className={`pb-2 px-2 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'rules'
                ? 'border-emerald-600 text-emerald-800 dark:text-emerald-400 font-bold'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            {t('biedInspector.tabOverwogenRegels', { count: trace.consideredRules.length })}
          </button>
          <button
            type="button"
            data-testid="tab-evaluation"
            onClick={() => setActiveTab('evaluation')}
            className={`pb-2 px-2 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'evaluation'
                ? 'border-emerald-600 text-emerald-800 dark:text-emerald-400 font-bold'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            {t('biedInspector.tabHandEvaluatie')}
          </button>
          <button
            type="button"
            data-testid="tab-catalog"
            onClick={() => setActiveTab('catalog')}
            className={`pb-2 px-2 border-b-2 transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'catalog'
                ? 'border-emerald-600 text-emerald-800 dark:text-emerald-400 font-bold'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>{t('biedInspector.tabRegelcatalogus')}</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 font-mono font-bold">
              {catalogStats.implemented}/{catalogStats.total}
            </span>
          </button>
        </div>

        {/* Inhoud */}
        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          {/* Tab 1: Educatieve Uitleg */}
          {activeTab === 'explanation' && (
            <div className="space-y-3">
              {isActiefSpel && !isTegenstander ? (
                <div className="p-4 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 space-y-2">
                  <div className="font-bold text-sm text-slate-800 dark:text-slate-200">
                    {t('biedAnalyseModal.eigenPartijTitel')}
                  </div>
                  <p className="text-xs leading-relaxed">
                    {t('biedInspector.partnerGeenUitlegTijdensSpel')}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 italic">
                    {t('biedAnalyseModal.werkelijkeHandBeschikbaarNaAfloop')}
                  </p>
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 text-emerald-950 dark:text-emerald-100 space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 font-bold text-sm text-emerald-900 dark:text-emerald-200">
                      <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      <span>{t('biedInspector.beslissingRobot', { bod: selectedBidDisplay })}</span>
                    </div>
                    {selectedRuleFamilyName && (
                      <span
                        data-testid="custom-rule-family-badge"
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold ${
                          selectedRuleIsCustom
                            ? 'bg-amber-100 dark:bg-amber-950/70 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-700'
                            : 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-900 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-700'
                        }`}
                      >
                        {selectedRuleIsCustom
                          ? t('biedInspector.customRegelPrefix', { familie: selectedRuleFamilyName })
                          : selectedRuleFamilyName}
                      </span>
                    )}
                  </div>
                  {selectedRuleName && (
                    <div className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                      {t('biedInspector.regelPrefix', { naam: selectedRuleName })}
                    </div>
                  )}
                  <p className="text-xs leading-relaxed text-emerald-900/90 dark:text-emerald-100/90 font-medium">
                    {selectedHumanExplanation}
                  </p>
                  <div className="flex items-center justify-between text-[11px] font-mono text-emerald-700/80 dark:text-emerald-300/80 pt-1 border-t border-emerald-200/60 dark:border-emerald-800/60 flex-wrap gap-2">
                    <span>
                      {t('biedInspector.regelIdPrefix')} <strong>{trace.selectedBid.triggeringRuleId}</strong>
                    </span>
                    <span>
                      {t('biedInspector.systeemPrefix')} <strong>{actieveSysteemNaam}</strong>
                    </span>
                  </div>
                </div>
              )}

              {/* Samenvatting handkenmerken */}
              {isActiefSpel ? (
                <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 rounded-xl text-amber-900 dark:text-amber-200 text-xs space-y-1">
                  <span className="font-semibold block">{t('biedInspector.handVerborgenTijdensSpel')}</span>
                  <span className="text-[11px] text-amber-700/80 dark:text-amber-300/80 block">{t('biedAnalyseModal.werkelijkeHandBeschikbaarNaAfloop')}</span>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-1">
                  <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-center">
                    <span className="block text-[10px] text-slate-500 dark:text-slate-400 uppercase font-bold">HCP</span>
                    <span className="text-base font-black text-slate-900 dark:text-slate-100 font-mono">
                      {trace.handEvaluation.hcp}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-center">
                    <span className="block text-[10px] text-slate-500 dark:text-slate-400 uppercase font-bold">ZAR</span>
                    <span className="text-base font-black text-slate-900 dark:text-slate-100 font-mono">
                      {trace.handEvaluation.zarPoints}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-center">
                    <span className="block text-[10px] text-slate-500 dark:text-slate-400 uppercase font-bold">{t('biedInspector.verdeling')}</span>
                    <span className="text-base font-bold text-slate-900 dark:text-slate-100 font-mono">
                      {trace.handEvaluation.distribution.join('-')}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-center">
                    <span className="block text-[10px] text-slate-500 dark:text-slate-400 uppercase font-bold">{t('biedInspector.speelslagen')}</span>
                    <span className="text-base font-bold text-slate-900 dark:text-slate-100 font-mono">
                      {trace.handEvaluation.playTricks}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-center">
                    <span className="block text-[10px] text-slate-500 dark:text-slate-400 uppercase font-bold">{t('biedInspector.stopInVijand')}</span>
                    <span className="text-xs font-bold font-mono mt-1 block">
                      {trace.handEvaluation.hasStopperInOpponentSuit ? (
                        <span className="text-emerald-700 dark:text-emerald-400 font-bold">{t('biedInspector.jaDekking')}</span>
                      ) : (
                        <span className="text-slate-400">{t('biedInspector.nee')}</span>
                      )}
                    </span>
                  </div>
                </div>
              )}

              {/* Afgewezen alternatieven */}
              {(trace.rejectedAlternativeBids?.length ?? 0) > 0 && (
                <div className="space-y-1.5 pt-2">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">{t('biedInspector.afgewezenAlternatieven')}</span>
                  <div className="space-y-1">
                    {trace.rejectedAlternativeBids.map((alt, i) => (
                      <div
                        key={i}
                        className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex items-start gap-2"
                      >
                        <span className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 font-mono font-bold text-slate-800 dark:text-slate-100 text-[11px]">
                          {taal === 'nl' ? alt.bid : formatBod(alt.bid, taal)}
                        </span>
                        <span className="text-slate-600 dark:text-slate-300 text-[11px] leading-tight my-auto">
                          {alt.reason}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Tab 2: Overwogen Regels (Rule Matching) */}
          {activeTab === 'rules' && (
            <div className="space-y-4">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {t('biedInspector.geevalRegelsIntro')}{' '}
                <strong className="text-slate-700 dark:text-slate-200">{actieveSysteemNaam}</strong>.
              </div>

              <div className="space-y-1.5">
                {enrichedConsideredRules.map((rule, idx) => (
                  <div
                    key={idx}
                    className={`p-3 rounded-xl border flex flex-col gap-1 transition-all ${
                      rule.matched
                        ? 'bg-emerald-50/70 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-700 ring-1 ring-emerald-500/20'
                        : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 opacity-90'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {rule.matched ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        ) : (
                          <XCircle className="w-4 h-4 text-slate-400 shrink-0" />
                        )}
                        <span
                          className={`font-semibold ${
                            rule.matched ? 'text-emerald-950 dark:text-emerald-200 font-bold' : 'text-slate-800 dark:text-slate-200'
                          }`}
                        >
                          {rule.ruleName}
                        </span>
                        {rule.familieNaam && (
                          <span
                            data-testid="custom-rule-family-badge"
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${
                              rule.isCustomRule
                                ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 border-amber-300 dark:border-amber-700'
                                : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800'
                            }`}
                          >
                            {rule.isCustomRule ? `Custom · ${rule.familieNaam}` : rule.familieNaam}
                          </span>
                        )}
                      </div>

                      <span
                        className={`text-[9px] uppercase font-bold px-1.5 py-0.5 rounded ${
                          rule.category === 'NBB_LESSON'
                            ? 'bg-emerald-200 dark:bg-emerald-900/70 text-emerald-900 dark:text-emerald-200'
                            : rule.category === 'DEFENSIVE_CONVENTION'
                            ? 'bg-sky-200 dark:bg-sky-900/70 text-sky-900 dark:text-sky-200'
                            : rule.category === 'CUSTOM_RULE'
                            ? 'bg-amber-200 dark:bg-amber-900/70 text-amber-950 dark:text-amber-200'
                            : 'bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200'
                        }`}
                      >
                        {rule.category}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400 pl-5">
                      <span>ID: {rule.ruleId}</span>
                      {rule.matched && (
                        <span className="text-emerald-700 dark:text-emerald-400 font-bold uppercase tracking-wider text-[10px]">
                          {t('biedInspector.gekozenRegelBadge')}
                        </span>
                      )}
                    </div>

                    {!rule.matched && rule.rejectionReason && (
                      <div className="text-[11px] text-rose-700 dark:text-rose-300 bg-rose-50/80 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/70 rounded px-2 py-1 mt-0.5 pl-2">
                        {t('biedInspector.redenAfwijzing')} <em>{rule.rejectionReason}</em>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {isDeveloper && (
                <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                  {(trace.rejectedAlternativeBids?.length ?? 0) > 0 && (
                    <div className="space-y-1.5">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">
                        {t('biedInspector.afgewezenAlternatieveBiedingen')}
                      </span>
                      <div className="space-y-1">
                        {trace.rejectedAlternativeBids.map((alt, i) => (
                          <div
                            key={i}
                            className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex items-start gap-2"
                          >
                            <span className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 font-mono font-bold text-slate-800 dark:text-slate-100 text-[11px]">
                              {taal === 'nl' ? alt.bid : formatBod(alt.bid, taal)}
                            </span>
                            <span className="text-slate-600 dark:text-slate-300 text-[11px] leading-tight my-auto">
                              {alt.reason}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="p-3 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl space-y-1.5">
                    <span className="font-bold text-slate-900 dark:text-slate-100 block text-xs">
                      {t('biedInspector.featureExtractionRules')}
                    </span>
                    {isActiefSpel ? (
                      <div className="p-2 rounded bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 text-amber-900 dark:text-amber-200 text-xs">
                        {t('biedInspector.handVerborgenTijdensSpel')}
                      </div>
                    ) : (
                      <table className="w-full text-left font-mono text-xs border-collapse">
                        <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                          <tr>
                            <td className="py-1 text-slate-600 dark:text-slate-400">hcp</td>
                            <td className="py-1 font-bold text-slate-900 dark:text-slate-100 text-right">
                              {trace.handEvaluation.hcp}
                            </td>
                          </tr>
                          <tr>
                            <td className="py-1 text-slate-600 dark:text-slate-400">zarPoints</td>
                            <td className="py-1 font-bold text-slate-900 dark:text-slate-100 text-right">
                              {trace.handEvaluation.zarPoints}
                            </td>
                          </tr>
                          <tr>
                            <td className="py-1 text-slate-600 dark:text-slate-400">distribution</td>
                            <td className="py-1 font-bold text-slate-900 dark:text-slate-100 text-right">
                              [{trace.handEvaluation.distribution.join(', ')}]
                            </td>
                          </tr>
                          <tr>
                            <td className="py-1 text-slate-600 dark:text-slate-400">playTricks</td>
                            <td className="py-1 font-bold text-slate-900 dark:text-slate-100 text-right">
                              {trace.handEvaluation.playTricks}
                            </td>
                          </tr>
                          <tr>
                            <td className="py-1 text-slate-600 dark:text-slate-400">hasStopperInOpponentSuit</td>
                            <td className="py-1 font-bold text-slate-900 dark:text-slate-100 text-right">
                              {String(trace.handEvaluation.hasStopperInOpponentSuit)}
                            </td>
                          </tr>
                          <tr>
                            <td className="py-1 text-slate-600 dark:text-slate-400">triggeringRuleId</td>
                            <td className="py-1 font-bold text-amber-700 dark:text-amber-400 text-right">
                              {trace.selectedBid.triggeringRuleId}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Tab 3: Hand-Evaluatie (Feature Extraction) */}
          {activeTab === 'evaluation' && (
            <div className="space-y-3">
              {isActiefSpel ? (
                <div className="p-4 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 rounded-xl text-amber-900 dark:text-amber-200 text-xs space-y-1.5">
                  <span className="font-bold block">{t('biedInspector.handVerborgenTijdensSpel')}</span>
                  <span className="text-[11px] text-amber-700/80 dark:text-amber-300/80 block">
                    {t('biedAnalyseModal.werkelijkeHandBeschikbaarNaAfloop')}
                  </span>
                </div>
              ) : (
                <div className="p-3.5 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl space-y-2">
                  <span className="font-bold text-slate-900 dark:text-slate-100 block text-xs">
                    {t('biedInspector.featureExtractionEval')}
                  </span>
                  <table className="w-full text-left font-mono text-xs border-collapse">
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                      <tr>
                        <td className="py-1 text-slate-600 dark:text-slate-400">hcp (High Card Points)</td>
                        <td className="py-1 font-bold text-slate-900 dark:text-slate-100 text-right">
                          {trace.handEvaluation.hcp}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-1 text-slate-600 dark:text-slate-400">{t('biedInspector.zarLabel')}</td>
                        <td className="py-1 font-bold text-slate-900 dark:text-slate-100 text-right">
                          {trace.handEvaluation.zarPoints}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-1 text-slate-600 dark:text-slate-400">distribution [♠, ♥, ♦, ♣]</td>
                        <td className="py-1 font-bold text-slate-900 dark:text-slate-100 text-right">
                          [{trace.handEvaluation.distribution.join(', ')}]
                        </td>
                      </tr>
                      <tr>
                        <td className="py-1 text-slate-600 dark:text-slate-400">longestSuitLength</td>
                        <td className="py-1 font-bold text-slate-900 dark:text-slate-100 text-right">
                          {trace.handEvaluation.longestSuitLength}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-1 text-slate-600 dark:text-slate-400">{t('biedInspector.playTricksLabel')}</td>
                        <td className="py-1 font-bold text-slate-900 dark:text-slate-100 text-right">
                          {trace.handEvaluation.playTricks}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-1 text-slate-600 dark:text-slate-400">hasStopperInOpponentSuit</td>
                        <td className="py-1 font-bold text-slate-900 dark:text-slate-100 text-right">
                          {String(trace.handEvaluation.hasStopperInOpponentSuit)}
                        </td>
                      </tr>
                      {isDeveloper && (
                        <tr>
                          <td className="py-1 text-slate-600 dark:text-slate-400">triggeringRuleId</td>
                          <td className="py-1 font-bold text-amber-700 dark:text-amber-400 text-right">
                            {trace.selectedBid.triggeringRuleId}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Veilinghistorie context */}
              {trace.auctionHistory.length > 0 && (
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                    {t('biedInspector.veilingverloopTotBod')}
                  </span>
                  <div className="flex items-center gap-1.5 flex-wrap font-mono">
                    {trace.auctionHistory.map((h, i) => (
                      <span
                        key={i}
                        className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200"
                      >
                        {taal === 'nl' ? h : formatBod(h, taal)}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Tab 4: Regelcatalogus & Status-vinkjes */}
          {activeTab === 'catalog' && (
            <div className="space-y-4">
              {/* Domein-schakelaar: Biedregels vs Afspelregels */}
              <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1 border border-slate-200 dark:border-slate-700 gap-1">
                <button
                  type="button"
                  data-testid="catalog-domain-bidding"
                  onClick={() => setCatalogDomain('bidding')}
                  className={`px-3 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    catalogDomain === 'bidding'
                      ? 'bg-[#1E5631] dark:bg-emerald-700 text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {t('biedInspector.biedregelsKnop', { count: catalogStats.total })}
                </button>
                <button
                  type="button"
                  data-testid="catalog-domain-cardplay"
                  onClick={() => setCatalogDomain('cardplay')}
                  className={`px-3 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    catalogDomain === 'cardplay'
                      ? 'bg-emerald-700 text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {t('biedInspector.afspelregelsKnop', { count: cardPlayCatalogStats.total })}
                </button>
              </div>

              {(() => {
                const activeStats =
                  catalogDomain === 'cardplay' ? cardPlayCatalogStats : catalogStats;
                return (
                  <>
                    {/* Stats Banner */}
                    <div className="grid grid-cols-3 gap-2.5">
                      <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-center">
                        <span className="block text-[10px] text-slate-500 dark:text-slate-400 uppercase font-bold">
                          {t('biedInspector.totaalRegels')}
                        </span>
                        <span className="text-base font-black text-slate-900 dark:text-slate-100 font-mono">
                          {activeStats.total}
                        </span>
                      </div>
                      <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 text-center">
                        <span className="text-[10px] text-emerald-700 dark:text-emerald-400 uppercase font-bold flex items-center justify-center gap-1">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" /> {t('biedInspector.geimplementeerd')}
                        </span>
                        <span className="text-base font-black text-emerald-950 dark:text-emerald-200 font-mono">
                          {activeStats.implemented} ({activeStats.implementedPercentage}%)
                        </span>
                      </div>
                      <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 text-center">
                        <span className="block text-[10px] text-amber-700 dark:text-amber-400 uppercase font-bold">
                          {t('biedInspector.geplandWensen')}
                        </span>
                        <span className="text-base font-black text-amber-950 dark:text-amber-200 font-mono">
                          {activeStats.planned}
                        </span>
                      </div>
                    </div>

                    {/* Filter Buttons */}
                    <div className="flex items-center gap-1.5 pt-1">
                      <button
                        type="button"
                        data-testid="catalog-filter-all"
                        onClick={() => setCatalogFilter('all')}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                          catalogFilter === 'all'
                            ? 'bg-[#1E5631] dark:bg-slate-700 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                        }`}
                      >
                        {t('biedInspector.alleFilter', { count: activeStats.total })}
                      </button>
                      <button
                        type="button"
                        data-testid="catalog-filter-implemented"
                        onClick={() => setCatalogFilter('implemented')}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer flex items-center gap-1 ${
                          catalogFilter === 'implemented'
                            ? 'bg-emerald-700 text-white'
                            : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-950/70'
                        }`}
                      >
                        <span>{t('biedInspector.geimplementeerdFilter', { count: activeStats.implemented })}</span>
                      </button>
                      <button
                        type="button"
                        data-testid="catalog-filter-planned"
                        onClick={() => setCatalogFilter('planned')}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer flex items-center gap-1 ${
                          catalogFilter === 'planned'
                            ? 'bg-amber-700 text-white'
                            : 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-950/70'
                        }`}
                      >
                        <span>{t('biedInspector.geplandFilter', { count: activeStats.planned })}</span>
                      </button>
                    </div>
                  </>
                );
              })()}

              {/* Catalog Lijst */}
              {catalogDomain === 'bidding' ? (
                <div className="space-y-2">
                  {filteredCatalog.map((item) => {
                    const isImplemented = item.status === 'implemented';
                    return (
                      <div
                        key={item.id}
                        className={`p-3 rounded-xl border flex flex-col gap-1 transition-all ${
                          isImplemented
                            ? 'bg-emerald-50/50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/60'
                            : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 opacity-90'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span
                              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                isImplemented
                                  ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-900 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-700'
                                  : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-600'
                              }`}
                            >
                              {isImplemented
                                ? t('biedInspector.statusGeimplementeerd')
                                : t('biedInspector.statusGeplandWensenlijst')}
                            </span>
                            <span className="font-bold text-slate-900 dark:text-slate-100 text-xs">
                              {item.name}
                            </span>
                          </div>
                          <span className="text-[9px] uppercase font-bold px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200">
                            {item.categoryLabel}
                          </span>
                        </div>

                        <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed mt-0.5">
                          {item.description}
                        </p>

                        <div className="flex items-center justify-between text-[10px] font-mono text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-200/50 dark:border-slate-700/50 mt-1">
                          <span>
                            ID: <strong>{item.id}</strong>
                          </span>
                          <span className="text-slate-600 dark:text-slate-400">
                            {t('biedInspector.bronPrefix')} <em>{item.source}</em>
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="space-y-4">
                  {groupedCardPlayCatalog.map((group) => (
                    <div key={group.category} className="space-y-2">
                      <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-700 pb-1">
                        <h4 className="font-bold text-xs uppercase tracking-wider text-slate-700 dark:text-slate-300">
                          {group.label}
                        </h4>
                        <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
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
                                  ? 'bg-emerald-50/50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/60'
                                  : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 opacity-90'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <span
                                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                      isImplemented
                                        ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-900 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-700'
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
                                <span className="text-[9px] uppercase font-bold px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200">
                                  {item.categoryLabel}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed mt-0.5">
                                {item.description}
                              </p>
                              <div className="flex items-center justify-between text-[10px] font-mono text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-200/50 dark:border-slate-700/50 mt-1">
                                <span>
                                  ID: <strong>{item.id}</strong>
                                </span>
                                <span className="text-slate-600 dark:text-slate-400">
                                  {t('biedInspector.bronPrefix')} <em>{item.source}</em>
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
          <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
            {isDeveloper ? t('biedInspector.footerDeveloper') : t('biedInspector.footerTrainer')}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 bg-[#1E5631] hover:bg-[#163E23] dark:bg-slate-800 dark:hover:bg-slate-700 text-white font-semibold rounded-lg shadow-xs transition-colors cursor-pointer"
          >
            {t('biedInspector.sluiten')}
          </button>
        </div>
      </div>
    </div>
  );
}
