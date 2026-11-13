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
  DutchPlayRole,
  PlayRuleCategory,
  SignalMeaning,
  SignalSystem,
} from '../../types/cardPlayTracing';
import type { InspectieModus } from '../../utils/playerPreferences';
import {
  getCardPlayRuleById,
  getCardPlayRuleCatalog,
  getCardPlayRuleCatalogStats,
  type CardPlayRuleCatalogItem,
} from '../../engine/play/cardPlayRuleCatalog';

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

const DUTCH_ROLE_LABELS: Readonly<Record<DutchPlayRole, string>> = {
  uitkomst: 'Uitkomst (1e hand)',
  '2e_hand': '2e hand',
  '3e_hand': '3e hand',
  '4e_hand': '4e hand',
  leider: 'Leider',
  dummy: 'Dummy',
};

const SIGNAL_SYSTEM_LABELS: Readonly<Record<SignalSystem, string>> = {
  STANDARD_HIGH_LOW: 'Standaard Hoog-Laag',
  SCHIEDAMS_DISCARD: 'Schiedams seinen',
};

const SIGNAL_MEANING_LABELS: Readonly<Record<SignalMeaning, string>> = {
  ATTITUDE_ENCOURAGE: 'Aan-signaal (aanmoedigend in deze kleur)',
  ATTITUDE_DISCOURAGE: 'Af-signaal (ontmoedigend in deze kleur)',
  COUNT_EVEN: 'Even aantal (hoog-laag)',
  COUNT_ODD: 'Oneven aantal (laag-hoog)',
  SUIT_PREFERENCE_SPADES: 'Kleurvoorkeur: vraagt ♠ Schoppen',
  SUIT_PREFERENCE_HEARTS: 'Kleurvoorkeur: vraagt ♥ Harten',
  SUIT_PREFERENCE_DIAMONDS: 'Kleurvoorkeur: vraagt ♦ Ruiten',
  SUIT_PREFERENCE_CLUBS: 'Kleurvoorkeur: vraagt ♣ Klaveren',
  NEUTRAL_6: 'Neutraal signaal (6 zonder kleurvoorkeur)',
  NONE: 'Geen speciaal signaal',
};

const CATEGORY_ORDER: readonly PlayRuleCategory[] = [
  'OPENING_LEAD',
  'DEFENSIVE_PLAY',
  'DECLARER_PLAY',
  'SOLVER_HEURISTIC',
];

const CATEGORY_LABELS: Readonly<Record<PlayRuleCategory, string>> = {
  OPENING_LEAD: 'Uitkomsten',
  DEFENSIVE_PLAY: 'Tegenspel & Signalen',
  DECLARER_PLAY: 'Leider & Dummy',
  SOLVER_HEURISTIC: 'Solver & Wettelijke Regels',
};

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

  const catalog = useMemo(() => getCardPlayRuleCatalog(), []);
  const catalogStats = useMemo(() => getCardPlayRuleCatalogStats(), []);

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
      label: CATEGORY_LABELS[category],
      items: filteredCatalog.filter((item) => item.category === category),
    })).filter((group) => group.items.length > 0);
  }, [filteredCatalog]);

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

  const matchedRule = activeTrace ? getCardPlayRuleById(activeTrace.matchedRuleId) : undefined;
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
      <div className="relative w-full max-w-3xl bg-white border border-slate-200 rounded-2xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-slate-900 text-white border-b border-slate-800 gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-1.5 rounded-lg bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 shrink-0">
              <Search className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-sm tracking-tight">Afspel Inspector</span>
                <span
                  data-testid="cardplay-inspector-mode-badge"
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider shrink-0 ${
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
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-800 text-emerald-300 border border-slate-700 shrink-0">
                  <Radio className="w-3 h-3" />
                  {SIGNAL_SYSTEM_LABELS[activeSignalConvention]}
                </span>
              </div>
              {activeTrace ? (
                <p className="text-[11px] text-slate-400 mt-0.5 truncate">
                  Slag <strong className="text-slate-200 tabular-nums">{activeTrace.context.trickNumber}</strong>
                  {' · '}
                  Zitplaats <strong className="text-slate-200">{activeTrace.context.seat}</strong>
                  {' ('}
                  <span>{DUTCH_ROLE_LABELS[activeTrace.context.dutchRole]}</span>
                  {') · Kaart: '}
                  <strong className="text-emerald-400 font-mono">{activeTrace.chosenCard}</strong>
                  {isDeveloper && (
                    <span className="ml-2 font-mono text-[10px] text-amber-300">
                      [{activeTrace.matchedRuleId}]
                    </span>
                  )}
                </p>
              ) : (
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Nog geen afspel-traces geregistreerd voor dit spel — bekijk wel alvast de Afspel-Regelcatalogus.
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onToggleMode && (
              <div className="inline-flex rounded-lg bg-slate-800 p-0.5 border border-slate-700 text-xs">
                <button
                  type="button"
                  data-testid="cardplay-toggle-mode-trainer"
                  onClick={() => onToggleMode('trainer')}
                  className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    mode === 'trainer'
                      ? 'bg-sky-600 text-white shadow-xs'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Trainer
                </button>
                <button
                  type="button"
                  data-testid="cardplay-toggle-mode-developer"
                  onClick={() => onToggleMode('developer')}
                  className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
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
              data-testid="close-cardplay-inspector-btn"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              title="Sluiten"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Slag-selector (Slag 1 t/m 13) + Navigatie */}
        <div className="px-5 py-2.5 bg-slate-100 border-b border-slate-200 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
              Slagen (1 t/m 13)
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                data-testid="cardplay-prev-btn"
                onClick={handlePrevPlay}
                disabled={currentGlobalIndex <= 0}
                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white border border-slate-200 text-[11px] font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap shrink-0"
              >
                <ChevronLeft className="w-3.5 h-3.5" /> Vorige kaart
              </button>
              <span className="font-mono text-[11px] text-slate-600 font-semibold tabular-nums px-1">
                {traces.length > 0 && currentGlobalIndex >= 0
                  ? `${currentGlobalIndex + 1}/${traces.length}`
                  : '0/0'}
              </span>
              <button
                type="button"
                data-testid="cardplay-next-btn"
                onClick={handleNextPlay}
                disabled={currentGlobalIndex < 0 || currentGlobalIndex >= traces.length - 1}
                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white border border-slate-200 text-[11px] font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap shrink-0"
              >
                Volgende kaart <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
            {Array.from({ length: 13 }, (_, idx) => idx + 1).map((trickNum) => {
              const hasTraces = traces.some((t) => t.context.trickNumber === trickNum);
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
                      ? 'bg-white text-slate-800 border-slate-300 hover:bg-emerald-50 hover:border-emerald-400'
                      : 'bg-slate-200/70 text-slate-400 border-slate-200 hover:bg-slate-200'
                  }`}
                  title={hasTraces ? `Slag ${trickNum} bekijken` : `Slag ${trickNum} (nog niet gespeeld)`}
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
                        ? 'bg-emerald-50 border-emerald-500 ring-1 ring-emerald-500/20 text-emerald-950'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        {tr.context.seat} · {tr.context.dutchRole.replace('_', ' ')}
                      </div>
                      <div className="text-xs font-black font-mono text-slate-900">
                        {tr.chosenCard}
                      </div>
                    </div>
                    <span className="text-[10px] font-mono text-slate-500 shrink-0 tabular-nums">
                      #{tr.context.playIndexInTrick}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Tab Bladen */}
        <div className="flex items-center gap-2 px-5 pt-3 border-b border-slate-200 bg-slate-50/70 text-xs font-semibold overflow-x-auto">
          <button
            type="button"
            data-testid="cardplay-tab-explanation"
            onClick={() => setActiveTab('explanation')}
            className={`pb-2 px-2 border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'explanation'
                ? 'border-emerald-600 text-emerald-800 font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Uitleg &amp; Signaal
          </button>
          <button
            type="button"
            data-testid="cardplay-tab-candidates"
            onClick={() => setActiveTab('candidates')}
            className={`pb-2 px-2 border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'candidates'
                ? 'border-emerald-600 text-emerald-800 font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Kandidaten &amp; Trace ({activeTrace?.candidates.length ?? 0})
          </button>
          <button
            type="button"
            data-testid="cardplay-tab-catalog"
            onClick={() => setActiveTab('catalog')}
            className={`pb-2 px-2 border-b-2 transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === 'catalog'
                ? 'border-emerald-600 text-emerald-800 font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5 text-emerald-600" />
            <span>Afspel-Regelcatalogus</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-emerald-100 text-emerald-800 font-mono font-bold tabular-nums">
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
                  <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950 space-y-2">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2 font-bold text-sm text-emerald-900">
                        <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>Gespeelde Kaart: {activeTrace.chosenCard}</span>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-white border border-emerald-300 text-[11px] font-bold text-emerald-900">
                        {DUTCH_ROLE_LABELS[activeTrace.context.dutchRole]}
                      </span>
                    </div>

                    {matchedRule && (
                      <div className="space-y-0.5">
                        <div className="text-xs font-bold text-emerald-900">
                          Regel: {matchedRule.name}
                        </div>
                        <p className="text-[11px] text-emerald-900/80 leading-relaxed">
                          {matchedRule.description}
                        </p>
                      </div>
                    )}

                    <p className="text-xs leading-relaxed text-emerald-950 font-medium pt-1 border-t border-emerald-200/70">
                      {activeTrace.trainerExplanation}
                    </p>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-emerald-800 pt-1 border-t border-emerald-200/60">
                      <span>
                        Regel-ID: <strong>{activeTrace.matchedRuleId}</strong>
                      </span>
                      <span>
                        Bron: <strong>{activeTrace.decisionSource}</strong>
                      </span>
                    </div>
                  </div>

                  {/* Context & Signaalbetekenis */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                      <span className="text-[10px] uppercase font-bold tracking-wider text-slate-500 block">
                        Spelcontext
                      </span>
                      <div className="space-y-1 text-[11px] text-slate-700">
                        <div className="flex justify-between">
                          <span className="text-slate-500">Contract</span>
                          <strong className="font-mono text-slate-900">{activeTrace.context.contract}</strong>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Troef / Voorgespeeld</span>
                          <strong className="font-mono text-slate-900">
                            {activeTrace.context.trumpSuit ?? 'SA'} / {activeTrace.context.ledSuit ?? 'Uitkomst'}
                          </strong>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Actief signaleersysteem</span>
                          <strong className="text-slate-900">
                            {SIGNAL_SYSTEM_LABELS[activeTrace.context.activeSignalSystem]}
                          </strong>
                        </div>
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-sky-50/70 border border-sky-200 space-y-1.5">
                      <span className="text-[10px] uppercase font-bold tracking-wider text-sky-800 block">
                        Signaalbetekenis (SignalMeaning)
                      </span>
                      <div className="font-bold text-xs text-sky-950">
                        {SIGNAL_MEANING_LABELS[activeTrace.signalMeaning]}
                      </div>
                      <div className="font-mono text-[10px] text-sky-800/80">
                        Code: {activeTrace.signalMeaning}
                      </div>
                    </div>
                  </div>

                  {/* Overwogen Alternatieve Kaarten */}
                  {activeTrace.candidates.length > 0 && (
                    <div className="space-y-1.5">
                      <span className="font-semibold text-slate-700 block">
                        Overwogen Kaarten &amp; Alternatieven:
                      </span>
                      <div className="space-y-1">
                        {activeTrace.candidates.map((cand, idx) => (
                          <div
                            key={`${cand.card}-${idx}`}
                            className={`p-2 rounded-lg border flex items-center justify-between gap-2 ${
                              cand.card === activeTrace.chosenCard
                                ? 'bg-emerald-50/70 border-emerald-300'
                                : 'bg-slate-50 border-slate-200'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="px-1.5 py-0.5 rounded bg-white border border-slate-200 font-mono font-bold text-slate-900 text-[11px] shrink-0">
                                {cand.card}
                              </span>
                              <span className="text-slate-700 text-[11px] truncate">
                                {cand.reason}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 font-mono text-[10px] text-slate-500 shrink-0 tabular-nums">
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
                <div className="p-6 rounded-xl bg-slate-50 border border-slate-200 text-center text-slate-500">
                  Er zijn nog geen afgespeelde kaarten met traces in deze slag. Speel eerst een kaart of open de Afspel-Regelcatalogus.
                </div>
              )}
            </>
          )}

          {/* Tab 2: Kandidaten & Developer Trace */}
          {activeTab === 'candidates' && (
            <>
              {activeTrace ? (
                <div className="space-y-4">
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <span className="font-bold text-slate-900 block text-xs">
                      Technische Trace Samenvatting
                    </span>
                    <p className="font-mono text-[11px] text-slate-800 bg-white p-2.5 rounded-lg border border-slate-200">
                      {activeTrace.developerSummary}
                    </p>
                    {activeTrace.simulationSummary && (
                      <p className="font-mono text-[11px] text-amber-900 bg-amber-50 p-2 rounded-lg border border-amber-200">
                        {activeTrace.simulationSummary}
                      </p>
                    )}
                    <table className="w-full text-left font-mono text-xs border-collapse">
                      <tbody className="divide-y divide-slate-200">
                        <tr>
                          <td className="py-1 text-slate-600">traceId</td>
                          <td className="py-1 font-bold text-slate-900 text-right">{activeTrace.id}</td>
                        </tr>
                        <tr>
                          <td className="py-1 text-slate-600">matchedRuleId</td>
                          <td className="py-1 font-bold text-amber-700 text-right">{activeTrace.matchedRuleId}</td>
                        </tr>
                        <tr>
                          <td className="py-1 text-slate-600">decisionSource</td>
                          <td className="py-1 font-bold text-slate-900 text-right">{activeTrace.decisionSource}</td>
                        </tr>
                        <tr>
                          <td className="py-1 text-slate-600">activeSignalSystem</td>
                          <td className="py-1 font-bold text-slate-900 text-right">{activeTrace.context.activeSignalSystem}</td>
                        </tr>
                        <tr>
                          <td className="py-1 text-slate-600">signalMeaning</td>
                          <td className="py-1 font-bold text-sky-800 text-right">{activeTrace.signalMeaning}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  <div className="space-y-1.5">
                    <span className="font-bold text-slate-900 block text-xs">
                      Kandidaat-kaarten ({activeTrace.candidates.length})
                    </span>
                    <div className="overflow-x-auto border border-slate-200 rounded-xl">
                      <table className="w-full text-left text-[11px] border-collapse">
                        <thead className="bg-slate-100 text-slate-600 uppercase text-[10px]">
                          <tr>
                            <th className="py-2 px-3">Kaart</th>
                            <th className="py-2 px-3">Score</th>
                            <th className="py-2 px-3">Regel-ID</th>
                            <th className="py-2 px-3">Onderbouwing</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 bg-white">
                          {activeTrace.candidates.map((cand, idx) => (
                            <tr
                              key={`${cand.card}-${idx}`}
                              className={cand.card === activeTrace.chosenCard ? 'bg-emerald-50/70' : ''}
                            >
                              <td className="py-2 px-3 font-mono font-bold text-slate-900">
                                {cand.card}
                              </td>
                              <td className="py-2 px-3 font-mono tabular-nums text-slate-700">
                                {cand.score}
                                {cand.expectedTricks !== undefined && (
                                  <span className="ml-1 text-amber-700">({cand.expectedTricks} sl.)</span>
                                )}
                              </td>
                              <td className="py-2 px-3 font-mono text-slate-600">
                                {cand.ruleId ?? '—'}
                              </td>
                              <td className="py-2 px-3 text-slate-700">{cand.reason}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-6 rounded-xl bg-slate-50 border border-slate-200 text-center text-slate-500">
                  Nog geen kaartselectie-trace beschikbaar voor deze slag.
                </div>
              )}
            </>
          )}

          {/* Tab 3: Afspel-Regelcatalogus (gegroepeerd op categorie) */}
          {activeTab === 'catalog' && (
            <div className="space-y-4">
              {/* NBB Groen 9 — Afspel van SA-contracten */}
              <div className="p-4 rounded-xl bg-gradient-to-br from-emerald-50 to-teal-50 border border-emerald-200 text-emerald-950 space-y-2">
                <div className="flex items-center gap-2 font-bold text-xs uppercase tracking-wider text-emerald-900">
                  <BookOpen className="w-4 h-4 text-emerald-700" />
                  <span>Afspel van SA-contracten (NBB Groen 9)</span>
                </div>
                <p className="text-[11px] text-emerald-900 leading-relaxed">
                  Het 7-stappen SA-speelplan: (1) Vaste slagen tellen, (2) Slagentekort berekenen, (3) Werkkleur opsporen, (4) Werkkleur ontwikkelen, (5) Gevaren herkennen &amp; ophouden (hold-up), (6) Entrees beheren en vaste slagen laten wachten, (7) Oogsten. Belangrijke technieken: snijden, dubbele snit, honneurs van de korte kant eerst, en duiken bij beperkte entrees.
                </p>
              </div>

              {/* Stats Banner */}
              <div className="grid grid-cols-3 gap-2.5">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-center">
                  <span className="block text-[10px] text-slate-500 uppercase font-bold">
                    Totaal Afspelregels
                  </span>
                  <span className="text-base font-black text-slate-900 font-mono tabular-nums">
                    {catalogStats.total}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-center">
                  <span className="text-[10px] text-emerald-700 uppercase font-bold flex items-center justify-center gap-1">
                    <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Geïmplementeerd
                  </span>
                  <span className="text-base font-black text-emerald-950 font-mono tabular-nums">
                    {catalogStats.implemented} ({catalogStats.implementedPercentage}%)
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-center">
                  <span className="block text-[10px] text-amber-700 uppercase font-bold">
                    Gepland / Roadmap
                  </span>
                  <span className="text-base font-black text-amber-950 font-mono tabular-nums">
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
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  Alle ({catalogStats.total})
                </button>
                <button
                  type="button"
                  data-testid="cardplay-catalog-filter-implemented"
                  onClick={() => setCatalogFilter('implemented')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    catalogFilter === 'implemented'
                      ? 'bg-emerald-700 text-white'
                      : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                  }`}
                >
                  ✅ Geïmplementeerd ({catalogStats.implemented})
                </button>
                <button
                  type="button"
                  data-testid="cardplay-catalog-filter-planned"
                  onClick={() => setCatalogFilter('planned')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    catalogFilter === 'planned'
                      ? 'bg-amber-700 text-white'
                      : 'bg-amber-50 text-amber-800 hover:bg-amber-100'
                  }`}
                >
                  ⬜ Gepland ({catalogStats.planned})
                </button>
              </div>

              {/* Gegroepeerd per Categorie */}
              <div className="space-y-4">
                {groupedCatalog.map((group) => (
                  <div key={group.category} className="space-y-2">
                    <div className="flex items-center justify-between border-b border-slate-200 pb-1">
                      <h4 className="font-bold text-xs uppercase tracking-wider text-slate-700">
                        {group.label}
                      </h4>
                      <span className="text-[11px] font-mono text-slate-500 tabular-nums">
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
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <div className="flex items-center gap-2 min-w-0">
                                <span
                                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 ${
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
                              <span className="text-[10px] font-mono text-slate-500 shrink-0">
                                {item.id}
                              </span>
                            </div>

                            <p className="text-[11px] text-slate-600 leading-relaxed">
                              {item.description}
                            </p>

                            <div className="text-[10px] font-mono text-slate-500 pt-1 border-t border-slate-200/50 flex items-center justify-between">
                              <span>Bron: <em>{item.source}</em></span>
                              {item.implementedSession && (
                                <span>Sessie {item.implementedSession}</span>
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
        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs shrink-0">
          <span className="text-[11px] text-slate-500 font-mono">
            {isDeveloper ? 'MyBridge Afspel Trace Engine' : 'MyBridge Afspeltrainer'}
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
