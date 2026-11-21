import { useState, useMemo, type ReactElement } from 'react';
import {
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
  SignalSystem,
} from '../../types/cardPlayTracing';
import type {
  AnalyseSidebarModus,
  InspectieModus,
  KaartSetOptie,
} from '../../utils/playerPreferences';
import type { AnalyseMoment } from '../../store/analyseStore';
import { AnalyseTrickTable, type TrickPlaySelection } from './AnalyseTrickTable';
import { BiddingHistory } from './BiddingHistory';
import type { Bid } from '../../types/bidding';
import { useTranslation } from '../../i18n';
import { formatBod, formatKaart, formatWindrichting } from '../../i18n/bridgeFormat';
import { useDevBiddingTraceEnabled } from '../../utils/devMode';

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
  signalSystem: _signalSystem = 'STANDARD_HIGH_LOW',
  initialTab,
  allGames = [],
  onSelectGame,
  onExportPbn,
  optimaalSamenvatting = null,
  nzOptimum = null,
  owOptimum = null,
}: AnalyseSidebarProps): ReactElement {
  const { t, taal } = useTranslation();
  const [devBiddingTraceEnabled] = useDevBiddingTraceEnabled();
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

  const isDeveloperTraceActief =
    effectiveMode === 'developer' && devBiddingTraceEnabled;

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
      const localMatch = cardPlayTraces.find((tr) => tr.id === localTraceId);
      if (localMatch) return localMatch;
    }
    if (moment?.actieveCardPlayTrace) {
      return moment.actieveCardPlayTrace;
    }
    return cardPlayTraces[0] ?? null;
  }, [localTraceId, cardPlayTraces, moment?.actieveCardPlayTrace]);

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
            {t('analysetafel.sidebar.titel')}
          </h2>
          <p className="text-[11px] text-slate-300 truncate font-medium">
            {game
              ? `${game.contractString}${
                  game.isRondgepast ? ` (${t('analysetafel.sidebar.rondgepast')})` : ''
                }`
              : t('analysetafel.sidebar.vrijBord')}
          </p>
        </div>

        {/* Drie modi: Speler (standaard) | Trainer | Developer */}
        <div
          role="group"
          aria-label={t('analysetafel.sidebar.modusAria')}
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
            <span>{t('analysetafel.sidebar.speler')}</span>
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
            <span>{t('analysetafel.sidebar.trainer')}</span>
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
            <span>{t('analysetafel.sidebar.developer')}</span>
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
          <span>{t('analysetafel.sidebar.tabSlagen')}</span>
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
          <span>{t('analysetafel.sidebar.tabBieden')}</span>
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
          <span>{t('analysetafel.sidebar.tabOverzicht')}</span>
        </button>
      </div>

      {/* Scrollbare Tab Body */}
      <div className="p-4 space-y-4 text-xs flex-1 min-h-0 overflow-y-auto">
        {/* TAB 1: Slagen & Afspel-trace */}
        {activeTab === 'play' && (
          <div data-testid="slagenverloop-sectie" className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-slate-900 dark:text-slate-100 text-xs">
                {t('analysetafel.sidebar.slagenverloopCount', {
                  count: slagen.length,
                })}
              </span>
              {actieveSlagSamenvatting && (
                <span className="text-[11px] text-emerald-800 dark:text-emerald-400 font-semibold tabular-nums whitespace-nowrap">
                  {t('analysetafel.sidebar.slagWinnaar', {
                    nr: actieveSlagSamenvatting.slagNummer,
                    speler: formatWindrichting(
                      actieveSlagSamenvatting.winnaar,
                      taal,
                      { volledig: true }
                    ),
                  })}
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
                  ? t('analysetafel.sidebar.rondgepastLeeg')
                  : t('analysetafel.sidebar.geenSlagenLeeg')
              }
            />

            {/* Korte Trainermodus afspeelbeslissing (of volledige Developer Trace als zowel Developer als DeveloperTrace aan staan) */}
            {(effectiveMode === 'trainer' || isDeveloperTraceActief) &&
              activeCardPlayTrace && (
                <div
                  data-testid="inline-cardplay-trace"
                  className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 dark:text-slate-100 text-xs">
                        {t('analysetafel.sidebar.slagTitel', {
                          nr: activeCardPlayTrace.context.trickNumber,
                          speler: formatWindrichting(
                            activeCardPlayTrace.context.seat,
                            taal
                          ),
                        })}{' '}
                        <span className="font-mono text-emerald-800 dark:text-emerald-400">
                          {formatKaart(activeCardPlayTrace.chosenCard, taal)}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                        {t(
                          `analysetafel.sidebar.roles.${activeCardPlayTrace.context.dutchRole}`
                        )}
                        {isDeveloperTraceActief && (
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
                  </div>

                  <p className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed bg-white dark:bg-slate-900 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700">
                    {activeCardPlayTrace.trainerExplanation}
                  </p>

                  {(activeCardPlayTrace.signalMeaning !== 'NONE' ||
                    isDeveloperTraceActief) && (
                    <div className="text-[11px] text-sky-900 dark:text-sky-200 font-medium">
                      {isDeveloperTraceActief && (
                        <span className="font-mono mr-1">
                          [{activeCardPlayTrace.signalMeaning}]
                        </span>
                      )}
                      {t(
                        `analysetafel.sidebar.signals.${activeCardPlayTrace.signalMeaning}`
                      )}
                    </div>
                  )}

                  {isDeveloperTraceActief &&
                    activeCardPlayTrace.candidates.length > 0 && (
                      <div className="space-y-1 pt-1 border-t border-slate-200 dark:border-slate-700">
                        {activeCardPlayTrace.candidates.map((cand, idx) => (
                          <div
                            key={`${cand.card}-${idx}`}
                            className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-between gap-2 text-[11px] font-mono"
                          >
                            <span>
                              <strong>{formatKaart(cand.card, taal)}</strong> · {cand.ruleId}
                            </span>
                            <span>
                              {cand.expectedTricks !== undefined
                                ? `${cand.expectedTricks} · `
                                : ''}
                              score {cand.score}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                  {isDeveloperTraceActief &&
                    activeCardPlayTrace.developerSummary && (
                      <div className="px-2.5 py-1.5 rounded bg-slate-900 dark:bg-slate-950 text-slate-200 font-mono text-[10px] border border-slate-800">
                        {activeCardPlayTrace.developerSummary}
                      </div>
                    )}
                </div>
              )}
          </div>
        )}

        {/* TAB 2: Bieden */}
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

            {/* Korte Trainermodus biedbeslissing (of volledige Developer Trace als zowel Developer als DeveloperTrace aan staan) */}
            {(effectiveMode === 'trainer' || isDeveloperTraceActief) &&
              activeBiddingTrace && (
                <div
                  data-testid="inline-bidding-trace"
                  className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 dark:text-slate-100 text-xs">
                        {t('analysetafel.sidebar.bodTitel', {
                          bod: formatBod(activeBiddingTrace.selectedBid.bid, taal),
                          speler: formatWindrichting(
                            activeBiddingTrace.seat,
                            taal,
                            { volledig: true }
                          ),
                        })}
                      </div>
                      {isDeveloperTraceActief && (
                        <div className="text-[11px] font-mono text-slate-600 dark:text-slate-400">
                          {activeBiddingTrace.selectedBid.triggeringRuleId}
                        </div>
                      )}
                    </div>
                    <span className="font-mono text-[11px] text-slate-600 dark:text-slate-400 tabular-nums shrink-0">
                      {t('tafelUi.trainerKorteHandSamenvatting', {
                        hcp: activeBiddingTrace.handEvaluation.hcp,
                        vorm: activeBiddingTrace.handEvaluation.distribution.join(
                          '-'
                        ),
                      })}
                    </span>
                  </div>

                  <p className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed bg-white dark:bg-slate-900 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700">
                    {activeBiddingTrace.selectedBid.humanExplanation}
                  </p>

                  {isDeveloperTraceActief &&
                    activeBiddingTrace.consideredRules.length > 0 && (
                      <div className="space-y-1 pt-1 border-t border-slate-200 dark:border-slate-700">
                        <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                          {t('analysetafel.sidebar.geevalRegels', {
                            count: activeBiddingTrace.consideredRules.length,
                          })}
                        </div>
                        <div className="max-h-36 overflow-y-auto space-y-1">
                          {activeBiddingTrace.consideredRules.map(
                            (rule, idx) => (
                              <div
                                key={`${rule.ruleId}-${idx}`}
                                className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[10px] font-mono flex items-center justify-between gap-2"
                              >
                                <span className="truncate">{rule.ruleId}</span>
                                <span>
                                  {rule.matched
                                    ? 'MATCH'
                                    : t('analysetafel.sidebar.nee')}
                                </span>
                              </div>
                            )
                          )}
                        </div>
                      </div>
                    )}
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
                    {t('analysetafel.leiderLabel')}{' '}
                    <strong className="text-slate-900 dark:text-slate-100">
                      {game.leider
                        ? formatWindrichting(game.leider, taal, {
                            volledig: true,
                          })
                        : '—'}
                    </strong>
                  </div>
                  <div>
                    {t('analysetafel.sidebar.slagenLabel')}{' '}
                    <strong className="text-slate-900 dark:text-slate-100 tabular-nums">
                      {game.tricksMade} / 13
                    </strong>
                  </div>
                  <div>
                    {t('analysetafel.sidebar.geverLabel')}{' '}
                    <strong className="text-slate-900 dark:text-slate-100">
                      {formatWindrichting(game.gever, taal, { volledig: true })}
                    </strong>
                  </div>
                  <div>
                    {t('analysetafel.sidebar.kwetsbaarLabel')}{' '}
                    <strong className="text-slate-900 dark:text-slate-100">
                      {t(
                        `handWerkplaats.kwetsbaarheidOpties.${game.vulnerability}`
                      )}
                    </strong>
                  </div>
                </div>
              </div>
            )}

            {(optimaalSamenvatting || nzOptimum || owOptimum) && (
              <div className="p-3.5 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 space-y-1.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-900 dark:text-emerald-300">
                  {t('analysetafel.sidebar.ddsParKop')}
                </div>
                {optimaalSamenvatting && (
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {optimaalSamenvatting}
                  </div>
                )}
                {nzOptimum && (
                  <div className="text-[11px] text-slate-700 dark:text-slate-300">
                    {t('analysetafel.sidebar.nzKort')} <strong>{nzOptimum}</strong>
                  </div>
                )}
                {owOptimum && (
                  <div className="text-[11px] text-slate-700 dark:text-slate-300">
                    {t('analysetafel.sidebar.owKort')} <strong>{owOptimum}</strong>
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
                <span>{t('analysetafel.sidebar.exporteerPbn')}</span>
              </button>
            )}

            {allGames.length > 0 && onSelectGame && (
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  <History className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                  <span>
                    {t('analysetafel.sidebar.gespeeldeSpellenCount', {
                      count: allGames.length,
                    })}
                  </span>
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
