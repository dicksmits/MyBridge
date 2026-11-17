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
import type { BiddingTrace } from '../../engine/bridge/tracing';
import type { Bid } from '../../types/bidding';
import type { InspectieModus } from '../../utils/playerPreferences';
import {
  getBiddingRuleCatalog,
  getBiddingRuleCatalogStats,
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
}

const CARD_PLAY_CATEGORY_ORDER: readonly PlayRuleCategory[] = [
  'OPENING_LEAD',
  'DEFENSIVE_PLAY',
  'DECLARER_PLAY',
  'SOLVER_HEURISTIC',
];

const CARD_PLAY_CATEGORY_LABELS: Readonly<Record<PlayRuleCategory, string>> = {
  OPENING_LEAD: 'Uitkomsten',
  DEFENSIVE_PLAY: 'Tegenspel & Signalen',
  DECLARER_PLAY: 'Leider & Dummy',
  SOLVER_HEURISTIC: 'Solver & Wettelijke Regels',
};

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
}: BiddingInspectorProps): ReactElement | null {
  const [activeTab, setActiveTab] = useState<'explanation' | 'rules' | 'evaluation' | 'catalog'>(
    initialTab ?? (mode === 'developer' ? 'rules' : 'explanation')
  );
  const [catalogDomain, setCatalogDomain] = useState<'bidding' | 'cardplay'>(initialCatalogDomain);
  const [catalogFilter, setCatalogFilter] = useState<'all' | 'implemented' | 'planned'>('all');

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

  const catalog = useMemo(() => getBiddingRuleCatalog(actiefSysteem), [actiefSysteem]);
  const catalogStats = useMemo(
    () => getBiddingRuleCatalogStats(actiefSysteem),
    [actiefSysteem]
  );
  const cardPlayCatalog = useMemo(() => getCardPlayRuleCatalog(), []);
  const cardPlayCatalogStats = useMemo(() => getCardPlayRuleCatalogStats(), []);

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
      label: CARD_PLAY_CATEGORY_LABELS[cat],
      items: filteredCardPlayCatalog.filter((item) => item.category === cat),
    })).filter((group) => group.items.length > 0);
  }, [filteredCardPlayCatalog]);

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
    const resolved = resolveBiddingRuleAndFamilyInfo(rule.ruleId, actiefSysteem);
    const ruleName =
      rule.ruleName && rule.ruleName !== rule.ruleId
        ? rule.ruleName
        : (resolved?.ruleName ?? rule.ruleName);
    const familieNaam = rule.familieNaam ?? resolved?.familieNaam;
    const familieId = rule.familieId ?? resolved?.familieId;
    const isCustomRule = Boolean(rule.isCustomRule ?? resolved?.isCustomRule);
    return {
      ...rule,
      ruleName,
      familieId,
      familieNaam,
      isCustomRule,
    };
  });

  const selectedRule = enrichedConsideredRules.find(
    (r) => r.ruleId === trace.selectedBid.triggeringRuleId
  );
  const selectedRuleName =
    selectedRule?.ruleName ??
    trace.selectedBid.triggeringRuleName ??
    resolveBiddingRuleAndFamilyInfo(trace.selectedBid.triggeringRuleId, actiefSysteem)?.ruleName;
  const selectedRuleFamilyName =
    selectedRule?.familieNaam ??
    trace.selectedBid.familieNaam ??
    resolveBiddingRuleAndFamilyInfo(trace.selectedBid.triggeringRuleId, actiefSysteem)?.familieNaam;
  const selectedRuleIsCustom = Boolean(
    selectedRule?.isCustomRule ??
      trace.selectedBid.isCustomRule ??
      resolveBiddingRuleAndFamilyInfo(trace.selectedBid.triggeringRuleId, actiefSysteem)?.isCustomRule
  );

  return (
    <div
      data-testid="bidding-inspector-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-200"
    >
      <div className="relative w-full max-w-2xl bg-white border border-slate-200 rounded-2xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-slate-900 text-white border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
              <Search className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-sm tracking-tight">Biedinspector</span>
                <span
                  data-testid="inspector-mode-badge"
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                    isDeveloper
                      ? 'bg-amber-400/20 text-amber-300 border border-amber-400/40'
                      : 'bg-sky-400/20 text-sky-300 border border-sky-400/40'
                  }`}
                >
                  {isDeveloper ? (
                    <>
                      <Code2 className="w-3 h-3" /> Developer Mode
                    </>
                  ) : (
                    <>
                      <GraduationCap className="w-3 h-3" /> Trainer Modus
                    </>
                  )}
                </span>
                <span
                  data-testid="inspector-active-system-badge"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/20 text-emerald-200 border border-emerald-400/40"
                >
                  Actief systeem: {actieveSysteemNaam}
                  {isCustomSysteem && (
                    <span
                      data-testid="inspector-custom-system-badge"
                      className="ml-1 px-1 py-0.2 rounded bg-emerald-400/30 text-emerald-100 uppercase text-[9px] font-bold"
                    >
                      Extern / Custom
                    </span>
                  )}
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Speler: <strong className="text-slate-200">{speler}</strong> · Bod:{' '}
                <strong className="text-emerald-400 font-mono">{trace.selectedBid.bid}</strong>
                {isDeveloper && (
                  <span className="ml-2 font-mono text-[10px] text-amber-300">
                    (triggeringRuleId: {trace.selectedBid.triggeringRuleId})
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onToggleMode && (
              <div className="inline-flex rounded-lg bg-slate-800 p-0.5 border border-slate-700 text-xs">
                <button
                  type="button"
                  data-testid="toggle-mode-trainer"
                  onClick={() => onToggleMode('trainer')}
                  className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors cursor-pointer ${
                    mode === 'trainer'
                      ? 'bg-sky-600 text-white shadow-xs'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Trainer
                </button>
                <button
                  type="button"
                  data-testid="toggle-mode-developer"
                  onClick={() => onToggleMode('developer')}
                  className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors cursor-pointer ${
                    mode === 'developer'
                      ? 'bg-amber-600 text-white shadow-xs'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Developer
                </button>
              </div>
            )}

            <button
              type="button"
              data-testid="close-inspector-btn"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              title="Sluiten"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Bieding Carousel / Navigatie indien meerdere biedingen in historie */}
        {hasHistory && (
          <div className="flex items-center justify-between px-5 py-2 bg-slate-100 border-b border-slate-200 text-xs">
            <button
              type="button"
              data-testid="inspector-prev-bid"
              onClick={handlePrev}
              disabled={actieveIndex <= 0}
              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white border border-slate-200 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer shadow-2xs"
            >
              <ChevronLeft className="w-3.5 h-3.5" /> Vorig bod
            </button>

            <span className="font-mono text-[11px] text-slate-600 font-semibold">
              Bod {actieveIndex + 1}/{biedingen.length}
            </span>

            <button
              type="button"
              data-testid="inspector-next-bid"
              onClick={handleNext}
              disabled={actieveIndex >= biedingen.length - 1}
              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white border border-slate-200 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer shadow-2xs"
            >
              Volgend bod <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Tab Bladen */}
        <div className="flex items-center gap-2 px-5 pt-3 border-b border-slate-200 bg-slate-50/70 text-xs font-semibold">
          <button
            type="button"
            data-testid="tab-explanation"
            onClick={() => setActiveTab('explanation')}
            className={`pb-2 px-2 border-b-2 transition-colors cursor-pointer ${
              activeTab === 'explanation'
                ? 'border-emerald-600 text-emerald-800 font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Educatieve Uitleg
          </button>
          <button
            type="button"
            data-testid="tab-rules"
            onClick={() => setActiveTab('rules')}
            className={`pb-2 px-2 border-b-2 transition-colors cursor-pointer ${
              activeTab === 'rules'
                ? 'border-emerald-600 text-emerald-800 font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Overwogen Regels ({trace.consideredRules.length})
          </button>
          <button
            type="button"
            data-testid="tab-evaluation"
            onClick={() => setActiveTab('evaluation')}
            className={`pb-2 px-2 border-b-2 transition-colors cursor-pointer ${
              activeTab === 'evaluation'
                ? 'border-emerald-600 text-emerald-800 font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Hand-Evaluatie
          </button>
          <button
            type="button"
            data-testid="tab-catalog"
            onClick={() => setActiveTab('catalog')}
            className={`pb-2 px-2 border-b-2 transition-colors cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'catalog'
                ? 'border-emerald-600 text-emerald-800 font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5 text-emerald-600" />
            <span>Regelcatalogus</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-emerald-100 text-emerald-800 font-mono font-bold">
              {catalogStats.implemented}/{catalogStats.total}
            </span>
          </button>
        </div>

        {/* Inhoud */}
        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          {/* Tab 1: Educatieve Uitleg */}
          {activeTab === 'explanation' && (
            <div className="space-y-3">
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950 space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 font-bold text-sm text-emerald-900">
                    <Sparkles className="w-4 h-4 text-emerald-600" />
                    <span>Beslissing van de Robot: {trace.selectedBid.bid}</span>
                  </div>
                  {selectedRuleFamilyName && (
                    <span
                      data-testid="custom-rule-family-badge"
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold ${
                        selectedRuleIsCustom
                          ? 'bg-amber-100 text-amber-900 border border-amber-300'
                          : 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                      }`}
                    >
                      {selectedRuleIsCustom ? `Custom regel · ${selectedRuleFamilyName}` : selectedRuleFamilyName}
                    </span>
                  )}
                </div>
                {selectedRuleName && (
                  <div className="text-xs font-semibold text-emerald-800">
                    Regel: {selectedRuleName}
                  </div>
                )}
                <p className="text-xs leading-relaxed text-emerald-900/90 font-medium">
                  {trace.selectedBid.humanExplanation}
                </p>
                <div className="flex items-center justify-between text-[11px] font-mono text-emerald-700/80 pt-1 border-t border-emerald-200/60 flex-wrap gap-2">
                  <span>
                    Regel-ID: <strong>{trace.selectedBid.triggeringRuleId}</strong>
                  </span>
                  <span>
                    Systeem: <strong>{actieveSysteemNaam}</strong>
                  </span>
                </div>
              </div>

              {/* Samenvatting handkenmerken */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-1">
                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-center">
                  <span className="block text-[10px] text-slate-500 uppercase font-bold">HCP</span>
                  <span className="text-base font-black text-slate-900 font-mono">
                    {trace.handEvaluation.hcp}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-center">
                  <span className="block text-[10px] text-slate-500 uppercase font-bold">ZAR</span>
                  <span className="text-base font-black text-slate-900 font-mono">
                    {trace.handEvaluation.zarPoints}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-center">
                  <span className="block text-[10px] text-slate-500 uppercase font-bold">Verdeling</span>
                  <span className="text-base font-bold text-slate-900 font-mono">
                    {trace.handEvaluation.distribution.join('-')}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-center">
                  <span className="block text-[10px] text-slate-500 uppercase font-bold">Speelslagen</span>
                  <span className="text-base font-bold text-slate-900 font-mono">
                    {trace.handEvaluation.playTricks}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-center">
                  <span className="block text-[10px] text-slate-500 uppercase font-bold">Stop in Vijand</span>
                  <span className="text-xs font-bold font-mono mt-1 block">
                    {trace.handEvaluation.hasStopperInOpponentSuit ? (
                      <span className="text-emerald-700 font-bold">Ja (Dekking)</span>
                    ) : (
                      <span className="text-slate-400">Nee</span>
                    )}
                  </span>
                </div>
              </div>

              {/* Afgewezen alternatieven */}
              {trace.rejectedAlternativeBids.length > 0 && (
                <div className="space-y-1.5 pt-2">
                  <span className="font-semibold text-slate-700">Afgewezen Alternatieven:</span>
                  <div className="space-y-1">
                    {trace.rejectedAlternativeBids.map((alt, i) => (
                      <div
                        key={i}
                        className="p-2 rounded-lg bg-slate-50 border border-slate-200 flex items-start gap-2"
                      >
                        <span className="px-1.5 py-0.5 rounded bg-slate-200 font-mono font-bold text-slate-800 text-[11px]">
                          {alt.bid}
                        </span>
                        <span className="text-slate-600 text-[11px] leading-tight my-auto">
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
              <div className="text-[11px] text-slate-500">
                Hieronder staan de geëvalueerde regels en conventies in volgorde van beoordeling voor{' '}
                <strong className="text-slate-700">{actieveSysteemNaam}</strong>.
              </div>

              <div className="space-y-1.5">
                {enrichedConsideredRules.map((rule, idx) => (
                  <div
                    key={idx}
                    className={`p-3 rounded-xl border flex flex-col gap-1 transition-all ${
                      rule.matched
                        ? 'bg-emerald-50/70 border-emerald-300 ring-1 ring-emerald-500/20'
                        : 'bg-slate-50 border-slate-200 opacity-90'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {rule.matched ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        ) : (
                          <XCircle className="w-4 h-4 text-slate-400 shrink-0" />
                        )}
                        <span
                          className={`font-semibold ${
                            rule.matched ? 'text-emerald-950 font-bold' : 'text-slate-800'
                          }`}
                        >
                          {rule.ruleName}
                        </span>
                        {rule.familieNaam && (
                          <span
                            data-testid="custom-rule-family-badge"
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${
                              rule.isCustomRule
                                ? 'bg-amber-100 text-amber-900 border-amber-300'
                                : 'bg-emerald-100 text-emerald-900 border-emerald-200'
                            }`}
                          >
                            {rule.isCustomRule ? `Custom · ${rule.familieNaam}` : rule.familieNaam}
                          </span>
                        )}
                      </div>

                      <span
                        className={`text-[9px] uppercase font-bold px-1.5 py-0.5 rounded ${
                          rule.category === 'NBB_LESSON'
                            ? 'bg-emerald-200 text-emerald-900'
                            : rule.category === 'DEFENSIVE_CONVENTION'
                            ? 'bg-sky-200 text-sky-900'
                            : rule.category === 'CUSTOM_RULE'
                            ? 'bg-amber-200 text-amber-950'
                            : 'bg-slate-200 text-slate-800'
                        }`}
                      >
                        {rule.category}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 pl-5">
                      <span>ID: {rule.ruleId}</span>
                      {rule.matched && (
                        <span className="text-emerald-700 font-bold uppercase tracking-wider text-[10px]">
                          ✓ Gekozen regel
                        </span>
                      )}
                    </div>

                    {!rule.matched && rule.rejectionReason && (
                      <div className="text-[11px] text-rose-700 bg-rose-50/80 border border-rose-200 rounded px-2 py-1 mt-0.5 pl-2">
                        Reden afwijzing: <em>{rule.rejectionReason}</em>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {isDeveloper && (
                <div className="space-y-3 pt-2 border-t border-slate-200">
                  {trace.rejectedAlternativeBids.length > 0 && (
                    <div className="space-y-1.5">
                      <span className="font-semibold text-slate-700">
                        Afgewezen Alternatieve Biedingen:
                      </span>
                      <div className="space-y-1">
                        {trace.rejectedAlternativeBids.map((alt, i) => (
                          <div
                            key={i}
                            className="p-2 rounded-lg bg-slate-50 border border-slate-200 flex items-start gap-2"
                          >
                            <span className="px-1.5 py-0.5 rounded bg-slate-200 font-mono font-bold text-slate-800 text-[11px]">
                              {alt.bid}
                            </span>
                            <span className="text-slate-600 text-[11px] leading-tight my-auto">
                              {alt.reason}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
                    <span className="font-bold text-slate-900 block text-xs">
                      Feature Extraction (Hand-Evaluatie):
                    </span>
                    <table className="w-full text-left font-mono text-xs border-collapse">
                      <tbody className="divide-y divide-slate-200">
                        <tr>
                          <td className="py-1 text-slate-600">hcp</td>
                          <td className="py-1 font-bold text-slate-900 text-right">
                            {trace.handEvaluation.hcp}
                          </td>
                        </tr>
                        <tr>
                          <td className="py-1 text-slate-600">zarPoints</td>
                          <td className="py-1 font-bold text-slate-900 text-right">
                            {trace.handEvaluation.zarPoints}
                          </td>
                        </tr>
                        <tr>
                          <td className="py-1 text-slate-600">distribution</td>
                          <td className="py-1 font-bold text-slate-900 text-right">
                            [{trace.handEvaluation.distribution.join(', ')}]
                          </td>
                        </tr>
                        <tr>
                          <td className="py-1 text-slate-600">playTricks</td>
                          <td className="py-1 font-bold text-slate-900 text-right">
                            {trace.handEvaluation.playTricks}
                          </td>
                        </tr>
                        <tr>
                          <td className="py-1 text-slate-600">hasStopperInOpponentSuit</td>
                          <td className="py-1 font-bold text-slate-900 text-right">
                            {String(trace.handEvaluation.hasStopperInOpponentSuit)}
                          </td>
                        </tr>
                        <tr>
                          <td className="py-1 text-slate-600">triggeringRuleId</td>
                          <td className="py-1 font-bold text-amber-700 text-right">
                            {trace.selectedBid.triggeringRuleId}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Tab 3: Hand-Evaluatie (Feature Extraction) */}
          {activeTab === 'evaluation' && (
            <div className="space-y-3">
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <span className="font-bold text-slate-900 block text-xs">
                  Geëxtraheerde Handkenmerken (Feature Extraction):
                </span>
                <table className="w-full text-left font-mono text-xs border-collapse">
                  <tbody className="divide-y divide-slate-200">
                    <tr>
                      <td className="py-1 text-slate-600">hcp (High Card Points)</td>
                      <td className="py-1 font-bold text-slate-900 text-right">
                        {trace.handEvaluation.hcp}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-1 text-slate-600">zarPoints (ZAR-punten)</td>
                      <td className="py-1 font-bold text-slate-900 text-right">
                        {trace.handEvaluation.zarPoints}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-1 text-slate-600">distribution [♠, ♥, ♦, ♣]</td>
                      <td className="py-1 font-bold text-slate-900 text-right">
                        [{trace.handEvaluation.distribution.join(', ')}]
                      </td>
                    </tr>
                    <tr>
                      <td className="py-1 text-slate-600">longestSuitLength</td>
                      <td className="py-1 font-bold text-slate-900 text-right">
                        {trace.handEvaluation.longestSuitLength}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-1 text-slate-600">playTricks (Speelslagenkracht)</td>
                      <td className="py-1 font-bold text-slate-900 text-right">
                        {trace.handEvaluation.playTricks}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-1 text-slate-600">hasStopperInOpponentSuit</td>
                      <td className="py-1 font-bold text-slate-900 text-right">
                        {String(trace.handEvaluation.hasStopperInOpponentSuit)}
                      </td>
                    </tr>
                    {isDeveloper && (
                      <tr>
                        <td className="py-1 text-slate-600">triggeringRuleId</td>
                        <td className="py-1 font-bold text-amber-700 text-right">
                          {trace.selectedBid.triggeringRuleId}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Veilinghistorie context */}
              {trace.auctionHistory.length > 0 && (
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                  <span className="font-semibold text-slate-700 block mb-1">
                    Veilingverloop tot aan dit bod:
                  </span>
                  <div className="flex items-center gap-1.5 flex-wrap font-mono">
                    {trace.auctionHistory.map((h, i) => (
                      <span
                        key={i}
                        className="px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-800"
                      >
                        {h}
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
              <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200 gap-1">
                <button
                  type="button"
                  data-testid="catalog-domain-bidding"
                  onClick={() => setCatalogDomain('bidding')}
                  className={`px-3 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    catalogDomain === 'bidding'
                      ? 'bg-slate-900 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Biedregels ({catalogStats.total})
                </button>
                <button
                  type="button"
                  data-testid="catalog-domain-cardplay"
                  onClick={() => setCatalogDomain('cardplay')}
                  className={`px-3 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    catalogDomain === 'cardplay'
                      ? 'bg-emerald-700 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Afspelregels ({cardPlayCatalogStats.total})
                </button>
              </div>

              {(() => {
                const activeStats =
                  catalogDomain === 'cardplay' ? cardPlayCatalogStats : catalogStats;
                return (
                  <>
                    {/* Stats Banner */}
                    <div className="grid grid-cols-3 gap-2.5">
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-center">
                        <span className="block text-[10px] text-slate-500 uppercase font-bold">
                          Totaal Regels
                        </span>
                        <span className="text-base font-black text-slate-900 font-mono">
                          {activeStats.total}
                        </span>
                      </div>
                      <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-center">
                        <span className="text-[10px] text-emerald-700 uppercase font-bold flex items-center justify-center gap-1">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Geïmplementeerd
                        </span>
                        <span className="text-base font-black text-emerald-950 font-mono">
                          {activeStats.implemented} ({activeStats.implementedPercentage}%)
                        </span>
                      </div>
                      <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-center">
                        <span className="block text-[10px] text-amber-700 uppercase font-bold">
                          Gepland / Wensen
                        </span>
                        <span className="text-base font-black text-amber-950 font-mono">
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
                            ? 'bg-slate-900 text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        Alle ({activeStats.total})
                      </button>
                      <button
                        type="button"
                        data-testid="catalog-filter-implemented"
                        onClick={() => setCatalogFilter('implemented')}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer flex items-center gap-1 ${
                          catalogFilter === 'implemented'
                            ? 'bg-emerald-700 text-white'
                            : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                        }`}
                      >
                        <span>✅ Geïmplementeerd ({activeStats.implemented})</span>
                      </button>
                      <button
                        type="button"
                        data-testid="catalog-filter-planned"
                        onClick={() => setCatalogFilter('planned')}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer flex items-center gap-1 ${
                          catalogFilter === 'planned'
                            ? 'bg-amber-700 text-white'
                            : 'bg-amber-50 text-amber-800 hover:bg-amber-100'
                        }`}
                      >
                        <span>⬜ Gepland ({activeStats.planned})</span>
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
                            ? 'bg-emerald-50/50 border-emerald-200'
                            : 'bg-slate-50 border-slate-200 opacity-90'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span
                              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                isImplemented
                                  ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                                  : 'bg-slate-200 text-slate-700 border border-slate-300'
                              }`}
                            >
                              {isImplemented ? '✅ Geïmplementeerd' : '⬜ Gepland / Wensenlijst'}
                            </span>
                            <span className="font-bold text-slate-900 text-xs">
                              {item.name}
                            </span>
                          </div>
                          <span className="text-[9px] uppercase font-bold px-1.5 py-0.5 rounded bg-slate-200 text-slate-800">
                            {item.categoryLabel}
                          </span>
                        </div>

                        <p className="text-[11px] text-slate-600 leading-relaxed mt-0.5">
                          {item.description}
                        </p>

                        <div className="flex items-center justify-between text-[10px] font-mono text-slate-500 pt-1 border-t border-slate-200/50 mt-1">
                          <span>
                            ID: <strong>{item.id}</strong>
                          </span>
                          <span className="text-slate-600">
                            Bron: <em>{item.source}</em>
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
                      <div className="flex items-center justify-between border-b border-slate-200 pb-1">
                        <h4 className="font-bold text-xs uppercase tracking-wider text-slate-700">
                          {group.label}
                        </h4>
                        <span className="text-[11px] font-mono text-slate-500">
                          {group.items.length} regels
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
                                  ? 'bg-emerald-50/50 border-emerald-200'
                                  : 'bg-slate-50 border-slate-200 opacity-90'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <span
                                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                      isImplemented
                                        ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                                        : 'bg-slate-200 text-slate-700 border border-slate-300'
                                    }`}
                                  >
                                    {isImplemented ? '✅ Geïmplementeerd' : '⬜ Gepland'}
                                  </span>
                                  <span className="font-bold text-slate-900 text-xs">
                                    {item.name}
                                  </span>
                                </div>
                                <span className="text-[9px] uppercase font-bold px-1.5 py-0.5 rounded bg-slate-200 text-slate-800">
                                  {item.categoryLabel}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-600 leading-relaxed mt-0.5">
                                {item.description}
                              </p>
                              <div className="flex items-center justify-between text-[10px] font-mono text-slate-500 pt-1 border-t border-slate-200/50 mt-1">
                                <span>
                                  ID: <strong>{item.id}</strong>
                                </span>
                                <span className="text-slate-600">
                                  Bron: <em>{item.source}</em>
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
        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs">
          <span className="text-[11px] text-slate-500 font-mono">
            {isDeveloper ? 'MyBridge Inspection Engine v1.0' : 'MyBridge Biedtrainer'}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-lg shadow-xs transition-colors cursor-pointer"
          >
            Sluiten
          </button>
        </div>
      </div>
    </div>
  );
}
