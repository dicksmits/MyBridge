import { useState, useMemo, type ReactElement } from 'react';
import {
  Radio,
  Code2,
  GraduationCap,
  User,
  Download,
  History,
  Layers,
  MessageSquareText,
  BarChart2,
} from 'lucide-react';
import type { CompletedGame } from '../../types/gameHistory';
import type { BiddingTrace } from '../../engine/bridge/tracing';
import type {
  CardPlayTrace,
  DutchPlayRole,
  SignalMeaning,
  SignalSystem,
} from '../../types/cardPlayTracing';
import type {
  AnalyseSidebarModus,
  InspectieModus,
  KaartSetOptie,
} from '../../utils/playerPreferences';
import type { AnalyseMoment } from '../../store/analyseStore';
import { getCardPlayRuleById } from '../../engine/play/cardPlayRuleCatalog';
import { AnalyseTrickTable, type TrickPlaySelection } from './AnalyseTrickTable';
import { BiddingHistory } from './BiddingHistory';
import type { Bid } from '../../types/bidding';

export type AnalyseSidebarTab = 'bidding' | 'play' | 'overview';

export interface AnalyseSidebarProps {
  game: CompletedGame | null;
  moment?: AnalyseMoment | null;
  biddingTraces?: readonly BiddingTrace[];
  cardPlayTraces?: readonly CardPlayTrace[];
  activeBidIndex?: number | null;
  onSelectBidIndex?: (index: number) => void;
  onSelectPlay?: (selection: TrickPlaySelection) => void;
  mode?: AnalyseSidebarModus | InspectieModus;
  onToggleMode?: (mode: AnalyseSidebarModus) => void;
  kaartSet?: KaartSetOptie;
  signalSystem?: SignalSystem;
  initialTab?: AnalyseSidebarTab;
  allGames?: readonly CompletedGame[];
  onSelectGame?: (gameId: string) => void;
  onExportPbn?: () => void;
  optimaalSamenvatting?: string | null;
  nzOptimum?: string | null;
  owOptimum?: string | null;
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

const SIGNAL_MEANING_SPELER_LABELS: Readonly<Record<SignalMeaning, string>> = {
  ATTITUDE_ENCOURAGE: 'Partner aanmoedigen in deze kleur',
  ATTITUDE_DISCOURAGE: 'Partner ontmoedigen in deze kleur',
  COUNT_EVEN: 'Even aantal kaarten tonen (hoog-laag)',
  COUNT_ODD: 'Oneven aantal kaarten tonen (laag-hoog)',
  SUIT_PREFERENCE_SPADES: 'Voorkeur aangeven voor ♠ Schoppen',
  SUIT_PREFERENCE_HEARTS: 'Voorkeur aangeven voor ♥ Harten',
  SUIT_PREFERENCE_DIAMONDS: 'Voorkeur aangeven voor ♦ Ruiten',
  SUIT_PREFERENCE_CLUBS: 'Voorkeur aangeven voor ♣ Klaveren',
  NEUTRAL_6: 'Neutraal signaal (geen duidelijke voorkeur)',
  NONE: 'Geen speciaal signaal',
};

export function AnalyseSidebar({
  game,
  moment = null,
  biddingTraces: propBiddingTraces,
  cardPlayTraces: propCardPlayTraces,
  activeBidIndex: propActiveBidIndex,
  onSelectBidIndex,
  onSelectPlay,
  mode = 'speler',
  onToggleMode,
  kaartSet,
  signalSystem = 'STANDARD_HIGH_LOW',
  initialTab,
  allGames = [],
  onSelectGame,
  onExportPbn,
  optimaalSamenvatting = null,
  nzOptimum = null,
  owOptimum = null,
}: AnalyseSidebarProps): ReactElement {
  const defaultTab: AnalyseSidebarTab =
    initialTab ??
    (game && game.slagen.length > 0 && !game.isRondgepast ? 'play' : 'bidding');

  const [activeTab, setActiveTab] = useState<AnalyseSidebarTab>(defaultTab);
  const [localBidIndex, setLocalBidIndex] = useState<number | null>(
    propActiveBidIndex ?? null
  );
  const [localTraceId, setLocalTraceId] = useState<string | null>(null);
  const [localMode, setLocalMode] = useState<AnalyseSidebarModus | null>(null);

  const effectiveMode: AnalyseSidebarModus =
    localMode ??
    (mode === 'developer'
      ? 'developer'
      : mode === 'trainer'
        ? 'trainer'
        : 'speler');

  const handleSelectMode = (nextMode: AnalyseSidebarModus) => {
    if (!onToggleMode) {
      setLocalMode(nextMode);
    }
    onToggleMode?.(nextMode);
  };

  const biddingTraces = useMemo(
    () => propBiddingTraces ?? game?.biddingTraces ?? [],
    [propBiddingTraces, game?.biddingTraces]
  );

  const cardPlayTraces = useMemo(
    () => propCardPlayTraces ?? game?.cardPlayTraces ?? [],
    [propCardPlayTraces, game?.cardPlayTraces]
  );

  const resolvedBidIndex =
    propActiveBidIndex !== undefined
      ? propActiveBidIndex
      : localBidIndex ?? (biddingTraces.length > 0 ? 0 : null);

  const activeBiddingTrace: BiddingTrace | null =
    moment?.actieveBiddingTrace ??
    (resolvedBidIndex !== null &&
    resolvedBidIndex >= 0 &&
    resolvedBidIndex < biddingTraces.length
      ? biddingTraces[resolvedBidIndex]
      : null);

  const activeCardPlayTrace: CardPlayTrace | null = useMemo(() => {
    if (localTraceId) {
      const localMatch = cardPlayTraces.find((t) => t.id === localTraceId);
      if (localMatch) return localMatch;
    }
    if (moment?.actieveCardPlayTrace) {
      return moment.actieveCardPlayTrace;
    }
    return cardPlayTraces[0] ?? null;
  }, [localTraceId, cardPlayTraces, moment?.actieveCardPlayTrace]);

  const matchedPlayRule = activeCardPlayTrace
    ? getCardPlayRuleById(activeCardPlayTrace.matchedRuleId)
    : undefined;

  const activeSignalConvention: SignalSystem =
    activeCardPlayTrace?.context.activeSignalSystem ?? signalSystem;

  const matchedBiddingRuleName = useMemo(() => {
    if (!activeBiddingTrace) return null;
    const matched = activeBiddingTrace.consideredRules.find(
      (r) => r.ruleId === activeBiddingTrace.selectedBid.triggeringRuleId
    );
    return matched?.ruleName ?? null;
  }, [activeBiddingTrace]);

  const handleSelectBid = (
    _bod: Bid,
    _speler: 'Noord' | 'Oost' | 'Zuid' | 'West',
    index: number
  ) => {
    setLocalBidIndex(index);
    onSelectBidIndex?.(index);
  };

  const handleSelectTrickPlay = (selection: TrickPlaySelection) => {
    setLocalTraceId(selection.traceId);
    onSelectPlay?.(selection);
  };

  const slagen = game?.slagen ?? [];
  const activeTrickNum =
    moment && moment.replayCursor > 0
      ? moment.slagNummer
      : activeCardPlayTrace?.context.trickNumber ?? (slagen[0]?.slagNummer ?? null);
  const activePlayIdx =
    moment && moment.replayCursor > 0
      ? moment.zetInSlag
      : activeCardPlayTrace?.context.playIndexInTrick ?? null;

  const actieveSlagSamenvatting =
    slagen.find((s) => s.slagNummer === activeTrickNum) ?? slagen[0] ?? null;

  return (
    <aside
      data-testid="analyse-sidebar"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-xs flex flex-col overflow-hidden lg:max-h-[calc(100vh-5.5rem)]"
    >
      {/* Sidebar Header */}
      <div className="px-4 py-3 bg-slate-900 text-white space-y-2 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold tracking-tight truncate">
            Analyse-sidebar
          </h2>
          <p className="text-[11px] text-slate-300 truncate font-medium">
            {game
              ? `${game.contractString}${game.isRondgepast ? ' (Rondgepast)' : ''}`
              : 'Vrij bord'}
          </p>
        </div>

        {/* Drie modi: Speler (standaard) | Trainer | Developer */}
        <div
          role="group"
          aria-label="Analyseweergave modus"
          className="grid grid-cols-3 rounded-lg bg-slate-800 p-0.5 border border-slate-700 gap-0.5"
        >
          <button
            type="button"
            data-testid="sidebar-mode-speler"
            onClick={() => handleSelectMode('speler')}
            className={`inline-flex items-center justify-center gap-1 px-2 py-1 rounded text-[11px] font-semibold cursor-pointer whitespace-nowrap transition-colors ${
              effectiveMode === 'speler'
                ? 'bg-emerald-700 text-white shadow-2xs'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <User className="w-3 h-3 shrink-0" />
            <span>Speler</span>
          </button>

          <button
            type="button"
            data-testid="sidebar-mode-trainer"
            onClick={() => handleSelectMode('trainer')}
            className={`inline-flex items-center justify-center gap-1 px-2 py-1 rounded text-[11px] font-semibold cursor-pointer whitespace-nowrap transition-colors ${
              effectiveMode === 'trainer'
                ? 'bg-sky-700 text-white shadow-2xs'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <GraduationCap className="w-3 h-3 shrink-0" />
            <span>Trainer</span>
          </button>

          <button
            type="button"
            data-testid="sidebar-mode-developer"
            onClick={() => handleSelectMode('developer')}
            className={`inline-flex items-center justify-center gap-1 px-2 py-1 rounded text-[11px] font-semibold cursor-pointer whitespace-nowrap transition-colors ${
              effectiveMode === 'developer'
                ? 'bg-amber-600 text-white shadow-2xs'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Code2 className="w-3 h-3 shrink-0" />
            <span>Developer</span>
          </button>
        </div>
      </div>

      {/* Tab strip */}
      <div className="flex border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 pt-2 gap-3 text-xs font-semibold overflow-x-auto shrink-0">
        <button
          type="button"
          data-testid="analyse-tab-play"
          onClick={() => setActiveTab('play')}
          className={`pb-2 px-1 border-b-2 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
            activeTab === 'play'
              ? 'border-emerald-700 text-emerald-900 dark:text-emerald-400 font-bold'
              : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>Slagen &amp; Uitleg</span>
        </button>

        <button
          type="button"
          data-testid="analyse-tab-bidding"
          onClick={() => setActiveTab('bidding')}
          className={`pb-2 px-1 border-b-2 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
            activeTab === 'bidding'
              ? 'border-emerald-700 text-emerald-900 dark:text-emerald-400 font-bold'
              : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
          }`}
        >
          <MessageSquareText className="w-3.5 h-3.5" />
          <span>Bieden</span>
        </button>

        <button
          type="button"
          data-testid="analyse-tab-overview"
          onClick={() => setActiveTab('overview')}
          className={`pb-2 px-1 border-b-2 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
            activeTab === 'overview'
              ? 'border-emerald-700 text-emerald-900 dark:text-emerald-400 font-bold'
              : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
          }`}
        >
          <BarChart2 className="w-3.5 h-3.5" />
          <span>Overzicht</span>
        </button>
      </div>

      {/* Scrollbare Tab Body */}
      <div className="p-4 space-y-4 text-xs flex-1 min-h-0 overflow-y-auto">
        {/* TAB 1: Slagen & Afspel-trace */}
        {activeTab === 'play' && (
          <div data-testid="slagenverloop-sectie" className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-slate-900 dark:text-slate-100 text-xs">
                Slagenverloop ({slagen.length} slagen)
              </span>
              {actieveSlagSamenvatting && (
                <span className="text-[11px] text-emerald-800 dark:text-emerald-400 font-semibold tabular-nums whitespace-nowrap">
                  Slag {actieveSlagSamenvatting.slagNummer} · Winnaar:{' '}
                  {actieveSlagSamenvatting.winnaar}
                </span>
              )}
            </div>

            <AnalyseTrickTable
              slagen={slagen}
              cardPlayTraces={cardPlayTraces}
              kaartSet={kaartSet}
              activeTrickNumber={activeTrickNum}
              activePlayIndex={activePlayIdx}
              activeTraceId={activeCardPlayTrace?.id ?? null}
              onSelectPlay={handleSelectTrickPlay}
              emptyMessage={
                game?.isRondgepast
                  ? 'Dit spel is rondgepast (4x Pas). Er is geen slagenspel gespeeld.'
                  : 'Nog geen slagen geregistreerd.'
              }
            />

            {/* Inline CardPlayTrace Detail */}
            {activeCardPlayTrace ? (
              <div
                data-testid="inline-cardplay-trace"
                className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 dark:text-slate-100 text-xs">
                      Slag {activeCardPlayTrace.context.trickNumber} ·{' '}
                      {activeCardPlayTrace.context.seat}:{' '}
                      <span className="font-mono text-emerald-800 dark:text-emerald-400">
                        {activeCardPlayTrace.chosenCard}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                      {DUTCH_ROLE_LABELS[activeCardPlayTrace.context.dutchRole]}
                      {effectiveMode === 'developer' && (
                        <>
                          {' · '}
                          <span className="font-mono text-slate-700 dark:text-slate-300">
                            {activeCardPlayTrace.matchedRuleId}
                          </span>
                          {' · '}
                          <span className="font-mono text-slate-500 dark:text-slate-400">
                            {activeCardPlayTrace.decisionSource}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  {effectiveMode !== 'speler' && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[10px] font-semibold text-slate-700 dark:text-slate-200 shrink-0 whitespace-nowrap">
                      <Radio className="w-3 h-3 text-emerald-700 dark:text-emerald-400" />
                      {SIGNAL_SYSTEM_LABELS[activeSignalConvention]}
                    </span>
                  )}
                </div>

                {/* Spelervriendelijke uitleg in alle modi */}
                <div className="space-y-1">
                  <div className="text-[11px] font-bold text-slate-900 dark:text-slate-100">
                    Waarom deze kaart?
                  </div>
                  <p className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed bg-white dark:bg-slate-900 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700">
                    {activeCardPlayTrace.trainerExplanation}
                  </p>
                </div>

                {/* Trainer & Dev: leesbare regelnaam & toelichting */}
                {effectiveMode !== 'speler' && matchedPlayRule && (
                  <div className="text-[11px] text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700">
                    <strong className="text-slate-900 dark:text-slate-100">
                      Conventie: {matchedPlayRule.name}
                    </strong>
                    <div className="text-slate-600 dark:text-slate-400 mt-0.5">
                      {matchedPlayRule.description}
                    </div>
                  </div>
                )}

                {/* Signaal & DDS-notities */}
                <div className="grid grid-cols-1 gap-2">
                  {(activeCardPlayTrace.signalMeaning !== 'NONE' ||
                    effectiveMode === 'developer') && (
                    <div className="p-2.5 rounded-lg bg-sky-50/70 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-sky-900 dark:text-sky-300">
                        {effectiveMode === 'developer'
                          ? `Signaalbetekenis (${activeCardPlayTrace.signalMeaning})`
                          : 'Signaal aan partner'}
                      </div>
                      <div className="text-[11px] text-sky-950 dark:text-sky-100 font-medium mt-0.5">
                        {
                          SIGNAL_MEANING_SPELER_LABELS[
                            activeCardPlayTrace.signalMeaning
                          ]
                        }
                      </div>
                    </div>
                  )}

                  {((activeCardPlayTrace.notes &&
                    activeCardPlayTrace.notes.length > 0) ||
                    (effectiveMode === 'developer' &&
                      activeCardPlayTrace.ddsOptimalCards &&
                      activeCardPlayTrace.ddsOptimalCards.length > 0)) && (
                    <div className="p-2.5 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 space-y-1">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-900 dark:text-emerald-300">
                        Effect op het resultaat
                      </div>
                      {activeCardPlayTrace.notes &&
                        activeCardPlayTrace.notes.map((note, idx) => (
                          <div key={idx} className="text-[11px] text-emerald-950 dark:text-emerald-100">
                            {note}
                          </div>
                        ))}
                      {effectiveMode === 'developer' &&
                        activeCardPlayTrace.ddsOptimalCards &&
                        activeCardPlayTrace.ddsOptimalCards.length > 0 && (
                          <div className="text-[11px] font-mono text-emerald-900 dark:text-emerald-200">
                            DDS optimaal:{' '}
                            <strong>
                              {activeCardPlayTrace.ddsOptimalCards.join(', ')}
                            </strong>
                          </div>
                        )}
                    </div>
                  )}
                </div>

                {/* Trainer & Dev: Alternatieve speelwijzen */}
                {effectiveMode !== 'speler' &&
                  activeCardPlayTrace.candidates.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                        Alternatieve speelwijzen (
                        {activeCardPlayTrace.candidates.length})
                      </div>
                      <div className="space-y-1">
                        {activeCardPlayTrace.candidates.map((cand, idx) => (
                          <div
                            key={`${cand.card}-${idx}`}
                            className={`px-2.5 py-1.5 rounded-lg border flex items-center justify-between gap-2 ${
                              cand.card === activeCardPlayTrace.chosenCard
                                ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 dark:border-emerald-700'
                                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="font-mono font-bold text-slate-900 dark:text-slate-100 shrink-0">
                                {cand.card}
                              </span>
                              <span className="text-[11px] text-slate-700 dark:text-slate-300 truncate">
                                {cand.reason}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 font-mono text-[10px] text-slate-600 dark:text-slate-400 shrink-0 tabular-nums">
                              {cand.expectedTricks !== undefined && (
                                <span className="font-semibold text-emerald-800 dark:text-emerald-400">
                                  {cand.expectedTricks} sl.
                                </span>
                              )}
                              {effectiveMode === 'developer' && (
                                <span>score {cand.score}</span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                {effectiveMode === 'developer' &&
                  activeCardPlayTrace.developerSummary && (
                    <div className="px-2.5 py-1.5 rounded bg-slate-900 dark:bg-slate-950 text-slate-200 font-mono text-[10px] border border-slate-800">
                      {activeCardPlayTrace.developerSummary}
                    </div>
                  )}
              </div>
            ) : (
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-center text-slate-500 dark:text-slate-400 text-xs">
                Klik een kaart in de slagentabel of stap door de replay om de
                uitleg te bekijken.
              </div>
            )}
          </div>
        )}

        {/* TAB 2: Bieden & Trace */}
        {activeTab === 'bidding' && (
          <div className="space-y-4">
            <BiddingHistory
              biedingen={game?.biedverloop ?? []}
              gever={game?.gever ?? 'Noord'}
              deal={game?.deal}
              kaartSet={kaartSet}
              inlineSelectionMode={true}
              selectedBidIndex={resolvedBidIndex}
              onSelectBod={handleSelectBid}
            />

            {activeBiddingTrace ? (
              <div
                data-testid="inline-bidding-trace"
                className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 dark:text-slate-100 text-xs">
                      Bod: {activeBiddingTrace.selectedBid.bid} (
                      {activeBiddingTrace.seat})
                    </div>
                    {effectiveMode === 'trainer' && matchedBiddingRuleName && (
                      <div className="text-[11px] text-slate-600 dark:text-slate-300">
                        Biedafspraak: {matchedBiddingRuleName}
                      </div>
                    )}
                    {effectiveMode === 'developer' && (
                      <div className="text-[11px] font-mono text-slate-600 dark:text-slate-400">
                        {activeBiddingTrace.selectedBid.triggeringRuleId}
                      </div>
                    )}
                  </div>
                  <span className="font-mono text-[11px] text-slate-600 dark:text-slate-400 tabular-nums shrink-0">
                    Bod {(resolvedBidIndex ?? 0) + 1}/{biddingTraces.length}
                  </span>
                </div>

                <div className="space-y-1">
                  <div className="text-[11px] font-bold text-slate-900 dark:text-slate-100">
                    Waarom dit bod?
                  </div>
                  <p className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed bg-white dark:bg-slate-900 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700">
                    {activeBiddingTrace.selectedBid.humanExplanation}
                  </p>
                </div>

                {/* Hand-evaluatie */}
                <div className="grid grid-cols-4 gap-1.5 text-center">
                  <div className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold">
                      HCP
                    </div>
                    <div className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                      {activeBiddingTrace.handEvaluation.hcp}
                    </div>
                  </div>
                  <div className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold">
                      ZAR
                    </div>
                    <div className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                      {activeBiddingTrace.handEvaluation.zarPoints}
                    </div>
                  </div>
                  <div className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold">
                      Vorm
                    </div>
                    <div className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                      {activeBiddingTrace.handEvaluation.distribution.join('-')}
                    </div>
                  </div>
                  <div className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold">
                      Slagen
                    </div>
                    <div className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                      {activeBiddingTrace.handEvaluation.playTricks}
                    </div>
                  </div>
                </div>

                {effectiveMode !== 'speler' &&
                  activeBiddingTrace.rejectedAlternativeBids.length > 0 && (
                    <div className="space-y-1">
                      <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                        Afgewezen alternatieven
                      </div>
                      {activeBiddingTrace.rejectedAlternativeBids.map(
                        (alt, i) => (
                          <div
                            key={i}
                            className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-start gap-2 text-[11px]"
                          >
                            <span className="font-mono font-bold text-slate-900 dark:text-slate-100 shrink-0">
                              {alt.bid}
                            </span>
                            <span className="text-slate-600 dark:text-slate-300">{alt.reason}</span>
                          </div>
                        )
                      )}
                    </div>
                  )}

                {effectiveMode === 'developer' &&
                  activeBiddingTrace.consideredRules.length > 0 && (
                    <div className="space-y-1 pt-1 border-t border-slate-200 dark:border-slate-700">
                      <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                        Geëvalueerde regels (
                        {activeBiddingTrace.consideredRules.length})
                      </div>
                      <div className="max-h-36 overflow-y-auto space-y-1">
                        {activeBiddingTrace.consideredRules.map((rule, idx) => (
                          <div
                            key={`${rule.ruleId}-${idx}`}
                            className={`px-2 py-1 rounded border text-[10px] font-mono flex items-center justify-between gap-2 ${
                              rule.matched
                                ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 dark:border-emerald-700 text-emerald-950 dark:text-emerald-200 font-bold'
                                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            <span className="truncate">{rule.ruleId}</span>
                            <span>{rule.matched ? 'MATCH' : 'nee'}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
              </div>
            ) : (
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-center text-slate-500 dark:text-slate-400 text-xs">
                Klik op een bod in de veilingtabel hierboven om de uitleg te
                bekijken.
              </div>
            )}
          </div>
        )}

        {/* TAB 3: Overzicht & Spellen */}
        {activeTab === 'overview' && (
          <div className="space-y-4">
            {game && (
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900 dark:text-slate-100">
                    {game.contractString}
                  </span>
                  <span
                    className={`font-mono font-bold tabular-nums ${
                      game.score >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'
                    }`}
                  >
                    {game.score >= 0 ? `+${game.score}` : game.score}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                  <div>
                    Leider:{' '}
                    <strong className="text-slate-900 dark:text-slate-100">
                      {game.leider ?? '—'}
                    </strong>
                  </div>
                  <div>
                    Slagen:{' '}
                    <strong className="text-slate-900 dark:text-slate-100 tabular-nums">
                      {game.tricksMade} / 13
                    </strong>
                  </div>
                  <div>
                    Gever:{' '}
                    <strong className="text-slate-900 dark:text-slate-100">{game.gever}</strong>
                  </div>
                  <div>
                    Kwetsbaar:{' '}
                    <strong className="text-slate-900 dark:text-slate-100">
                      {game.vulnerability}
                    </strong>
                  </div>
                </div>
              </div>
            )}

            {(optimaalSamenvatting || nzOptimum || owOptimum) && (
              <div className="p-3.5 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 space-y-1.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-900 dark:text-emerald-300">
                  DDS Optimum (Par)
                </div>
                {optimaalSamenvatting && (
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {optimaalSamenvatting}
                  </div>
                )}
                {nzOptimum && (
                  <div className="text-[11px] text-slate-700 dark:text-slate-300">
                    NZ: <strong>{nzOptimum}</strong>
                  </div>
                )}
                {owOptimum && (
                  <div className="text-[11px] text-slate-700 dark:text-slate-300">
                    OW: <strong>{owOptimum}</strong>
                  </div>
                )}
              </div>
            )}

            {onExportPbn && (
              <button
                type="button"
                onClick={onExportPbn}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                <span>Exporteer naar PBN</span>
              </button>
            )}

            {allGames.length > 0 && onSelectGame && (
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  <History className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                  <span>Gespeelde Spellen ({allGames.length})</span>
                </div>
                <div className="space-y-1.5 max-h-56 overflow-y-auto">
                  {allGames.map((g, idx) => {
                    const isActive = g.id === game?.id;
                    return (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => onSelectGame(g.id)}
                        className={`w-full text-left px-3 py-2 rounded-lg border text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                          isActive
                            ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-400 dark:border-emerald-600 text-emerald-950 dark:text-emerald-200 font-semibold'
                            : 'bg-white dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        <span className="truncate">
                          #{allGames.length - idx} · {g.contractString}
                        </span>
                        <span className="font-mono tabular-nums shrink-0">
                          {g.score >= 0 ? `+${g.score}` : g.score}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
