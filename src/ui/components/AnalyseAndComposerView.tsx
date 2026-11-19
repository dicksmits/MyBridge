import { useState, useMemo, type ReactElement } from 'react';
import { Search, Sliders, Layers, MessageSquare, History } from 'lucide-react';
import {
  useGameHistory,
  getActiveGameId,
  setActiveGameId,
  addCompletedGame,
} from '../../store/gameHistoryStore';
import type { CompletedGame } from '../../types/gameHistory';
import type { Deal } from '../../types/cards';
import type { Bid } from '../../types/bidding';
import type { Vulnerability } from '../../types/dealer';
import type { BiddingTrace } from '../../engine/bridge/tracing';
import { kiesBiedingMetTrace } from '../../engine/bridge/tracing';
import { bepaalBiedContext, getActiefJsonSysteem } from '../../engine/biddingEngine';
import { BiddingInspector } from './BiddingInspector';
import { BiddingTracePanel } from './BiddingTracePanel';
import { HandComposer, type ComposerSessionPayload } from './HandComposer';
import { HandHistoryView } from './HandHistoryView';
import { BoardTable } from '../BoardTable';
import { userPreferencesStore } from '../../stores/userPreferencesStore';
import { useDevBiddingTraceEnabled } from '../../utils/devMode';
import type { WerkplaatsSpel } from '../../engine/composer/pbnWorkshop';
import {
  handHistoryRecordToCompletedGame,
  handHistoryRecordToWerkplaatsSpel,
  type HandHistoryRecord,
} from '../../utils/handHistory';

export type AnalyseSubTab = 'inspector' | 'composer' | 'kaartentafel' | 'geschiedenis';

export interface ComposedInspectieData {
  deal: Deal;
  boardNumber?: number;
  dealer?: 'N' | 'E' | 'S' | 'W';
  vulnerable?: Vulnerability;
  bids?: Bid[];
  comment?: string;
  contract?: string;
  declarer?: 'N' | 'E' | 'S' | 'W';
}

export interface AnalyseAndComposerViewProps {
  actieveSubTab?: AnalyseSubTab;
  onSubTabWissel?: (tab: AnalyseSubTab) => void;
  onSpeelAanTafel?: (payload: ComposerSessionPayload) => void;
  geselecteerdSpelId?: string | null;
  huidigeDealFallback?: Deal;
  initialComposedInspectie?: ComposedInspectieData | null;
}

const PBN_RICHTING_NAAR_NL: Record<'N' | 'E' | 'S' | 'W', 'Noord' | 'Oost' | 'Zuid' | 'West'> = {
  N: 'Noord',
  E: 'Oost',
  S: 'Zuid',
  W: 'West',
};

export function AnalyseAndComposerView({
  actieveSubTab = 'inspector',
  onSubTabWissel,
  onSpeelAanTafel,
  geselecteerdSpelId,
  huidigeDealFallback,
  initialComposedInspectie = null,
}: AnalyseAndComposerViewProps): ReactElement {
  const [interneSubTab, setInterneSubTab] = useState<AnalyseSubTab>(actieveSubTab);
  const effectieveSubTab = onSubTabWissel ? actieveSubTab : interneSubTab;

  const handleKiesSubTab = (tab: AnalyseSubTab) => {
    setInterneSubTab(tab);
    onSubTabWissel?.(tab);
  };

  const { games } = useGameHistory();
  const actieveId = geselecteerdSpelId ?? getActiveGameId();

  // Selecteer standaard het meest recente spel (games[0])
  const actieveGame: CompletedGame | null = useMemo(() => {
    if (actieveId) {
      const found = games.find((g) => g.id === actieveId);
      if (found) return found;
    }
    return games.length > 0 ? games[0] : null;
  }, [games, actieveId]);

  const [geselecteerdeBodIndex, setGeselecteerdeBodIndex] = useState<number>(0);
  const [isInspectorModalOpen, setIsInspectorModalOpen] = useState<boolean>(false);
  const [devBiddingTraceEnabled] = useDevBiddingTraceEnabled();
  const [composedInspectie, setComposedInspectie] = useState<ComposedInspectieData | null>(
    initialComposedInspectie
  );
  const [composerSpelOverride, setComposerSpelOverride] = useState<WerkplaatsSpel | null>(null);
  const [composerRefreshCounter, setComposerRefreshCounter] = useState<number>(0);

  const actieveBiedingen: readonly Bid[] = useMemo(() => {
    if (composedInspectie?.bids && composedInspectie.bids.length > 0) {
      return composedInspectie.bids;
    }
    if (actieveGame && actieveGame.biedverloop.length > 0) {
      return actieveGame.biedverloop;
    }
    return [];
  }, [composedInspectie, actieveGame]);

  const actieveGeverNl: 'Noord' | 'Oost' | 'Zuid' | 'West' = useMemo(() => {
    if (composedInspectie?.dealer) {
      return PBN_RICHTING_NAAR_NL[composedInspectie.dealer];
    }
    return actieveGame?.gever ?? 'Noord';
  }, [composedInspectie, actieveGame]);

  const actieveTrace: BiddingTrace | null = useMemo(() => {
    if (
      !composedInspectie &&
      actieveGame?.biddingTraces &&
      actieveGame.biddingTraces[geselecteerdeBodIndex]
    ) {
      return actieveGame.biddingTraces[geselecteerdeBodIndex];
    }
    const doelDeal = composedInspectie?.deal ?? actieveGame?.deal ?? huidigeDealFallback;
    if (doelDeal && actieveBiedingen.length > 0) {
      const volgorde: ('Noord' | 'Oost' | 'Zuid' | 'West')[] = ['Noord', 'Oost', 'Zuid', 'West'];
      const geverIdx = volgorde.indexOf(actieveGeverNl);
      const biederNl = volgorde[(geverIdx + geselecteerdeBodIndex) % 4];
      const spelerEnMap = { Noord: 'north', Oost: 'east', Zuid: 'south', West: 'west' } as const;
      const spelerEn = spelerEnMap[biederNl];
      const dealerEn = spelerEnMap[actieveGeverNl];
      const hand = doelDeal[spelerEn];
      if (hand && hand.length > 0) {
        const context = bepaalBiedContext(actieveBiedingen.slice(0, geselecteerdeBodIndex), {
          speler: spelerEn,
          dealer: dealerEn,
        });
        const actiefSysteem = getActiefJsonSysteem(spelerEn, context);
        return kiesBiedingMetTrace(hand, context, undefined, actiefSysteem).trace;
      }
    }
    return null;
  }, [
    composedInspectie,
    actieveGame,
    geselecteerdeBodIndex,
    actieveBiedingen,
    actieveGeverNl,
    huidigeDealFallback,
  ]);

  const handleTestComposerDealInInspector = (payload: ComposerSessionPayload) => {
    setComposedInspectie({
      deal: payload.deal,
      boardNumber: payload.boardNumber,
      dealer: payload.dealer,
      vulnerable: payload.vulnerable,
      bids: payload.bids,
      comment: payload.comment,
      contract: payload.contract,
      declarer: payload.declarer,
    });
    setGeselecteerdeBodIndex(0);
    handleKiesSubTab('inspector');
  };

  const handleOpenHistoryInAnalysetafel = (record: HandHistoryRecord) => {
    const completed = handHistoryRecordToCompletedGame(record);
    setComposedInspectie(null);
    setGeselecteerdeBodIndex(0);
    addCompletedGame(completed);
    handleKiesSubTab('kaartentafel');
  };

  const handleOpenHistoryInHandwerkplaats = (record: HandHistoryRecord) => {
    const werkplaatsSpel = handHistoryRecordToWerkplaatsSpel(record);
    setComposerSpelOverride(werkplaatsSpel);
    setComposerRefreshCounter((prev) => prev + 1);
    handleKiesSubTab('composer');
  };

  const preferences = userPreferencesStore.haalVoorkeurenOp();

  return (
    <div
      data-testid="analyse-and-composer-view"
      className="space-y-6 max-w-7xl mx-auto py-2 sm:py-4"
    >
      {/* Sub-navigatie Tabs */}
      <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
        <div className="flex flex-wrap items-center gap-2 sm:gap-4">
          <button
            type="button"
            data-testid="tab-bidding-inspector"
            onClick={() => handleKiesSubTab('inspector')}
            className={`inline-flex items-center gap-2 px-3 sm:px-4 py-2 text-xs sm:text-sm font-bold rounded-xl transition-all cursor-pointer ${
              effectieveSubTab === 'inspector'
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700'
            }`}
          >
            <Search className="w-4 h-4" />
            <span>Bidding Inspector (Traceability)</span>
          </button>

          <button
            type="button"
            data-testid="tab-scenario-composer"
            onClick={() => handleKiesSubTab('composer')}
            className={`inline-flex items-center gap-2 px-3 sm:px-4 py-2 text-xs sm:text-sm font-bold rounded-xl transition-all cursor-pointer ${
              effectieveSubTab === 'composer'
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700'
            }`}
          >
            <Sliders className="w-4 h-4" />
            <span>Handwerkplaats &amp; PBN-Editor</span>
          </button>

          <button
            type="button"
            data-testid="tab-kaartentafel-replay"
            onClick={() => handleKiesSubTab('kaartentafel')}
            className={`inline-flex items-center gap-2 px-3 sm:px-4 py-2 text-xs sm:text-sm font-bold rounded-xl transition-all cursor-pointer ${
              effectieveSubTab === 'kaartentafel'
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>Kaartentafel (Replay &amp; DDS)</span>
          </button>

          <button
            type="button"
            data-testid="tab-spelgeschiedenis"
            onClick={() => handleKiesSubTab('geschiedenis')}
            className={`inline-flex items-center gap-2 px-3 sm:px-4 py-2 text-xs sm:text-sm font-bold rounded-xl transition-all cursor-pointer ${
              effectieveSubTab === 'geschiedenis'
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700'
            }`}
          >
            <History className="w-4 h-4" />
            <span>Spelgeschiedenis</span>
          </button>
        </div>
      </div>

      {/* Tab 1: Bidding Inspector */}
      {effectieveSubTab === 'inspector' && (
        <div
          data-testid="bidding-inspector-container"
          className="space-y-6"
        >
          {/* Spelkiezer & Samenvatting */}
          <div className="p-6 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-800 dark:text-emerald-400 uppercase tracking-wider">
                <Search className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                <span>Biedings- &amp; Regelinspectie</span>
              </div>
              <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                {composedInspectie
                  ? `Handwerkplaats Bord ${composedInspectie.boardNumber ?? 1}${
                      composedInspectie.contract ? ` · ${composedInspectie.contract}` : ''
                    }`
                  : actieveGame
                  ? actieveGame.contractString
                  : 'Voorgeladen Biedingsanalyse'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {composedInspectie
                  ? `Bord ${composedInspectie.boardNumber ?? 1} · Gever: ${actieveGeverNl} · Kwetsbaarheid: ${composedInspectie.vulnerable ?? 'None'}`
                  : actieveGame
                  ? `Gespeeld op bord ${actieveGame.boardNumber ?? 1} · Gever: ${actieveGame.gever} · Kwetsbaarheid: ${actieveGame.vulnerability} · Score: ${actieveGame.score > 0 ? `+${actieveGame.score}` : actieveGame.score}`
                  : 'Geen eerder spel gevonden; voorgeladen met de huidige actieve tafel of compositie.'}
              </p>
              {composedInspectie?.comment && (
                <div className="mt-2 inline-flex items-start gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-900 dark:text-emerald-200">
                  <MessageSquare className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                  <span>{composedInspectie.comment}</span>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {games.length > 1 && (
                <select
                  data-testid="inspector-game-selector"
                  value={composedInspectie ? '' : actieveGame?.id ?? ''}
                  onChange={(e) => {
                    if (e.target.value) {
                      setComposedInspectie(null);
                      setGeselecteerdeBodIndex(0);
                      setActiveGameId(e.target.value);
                    }
                  }}
                  className="px-3 py-1.5 text-xs font-semibold bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 shadow-2xs"
                >
                  {composedInspectie && <option value="">Handwerkplaats-compositie</option>}
                  {games.map((g, idx) => (
                    <option key={g.id} value={g.id}>
                      Spel #{idx + 1}: {g.contractString} ({g.score > 0 ? `+${g.score}` : g.score})
                    </option>
                  ))}
                </select>
              )}

              <button
                type="button"
                data-testid="open-full-inspector-btn"
                onClick={() => setIsInspectorModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-slate-900 dark:bg-emerald-700 hover:bg-slate-800 dark:hover:bg-emerald-800 rounded-xl transition-colors shadow-xs cursor-pointer"
              >
                <Search className="w-3.5 h-3.5" />
                <span>Open Volledige Inspectie</span>
              </button>
            </div>
          </div>

          {/* Biedverloop & Trace Overzicht */}
          {actieveBiedingen.length > 0 ? (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Biedreeks ({actieveBiedingen.length} biedingen) — Klik op een bod om de regeltrace te inspecteren:
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                  Geselecteerd bod: #{geselecteerdeBodIndex + 1}
                </span>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {actieveBiedingen.map((bod, idx) => {
                  const isGeselecteerd = idx === geselecteerdeBodIndex;
                  const label =
                    bod.type === 'pas'
                      ? 'Pas'
                      : bod.type === 'double'
                      ? 'X'
                      : bod.type === 'redouble'
                      ? 'XX'
                      : `${bod.niveau}${bod.kleur ? (bod.kleur === 'sans_atout' ? 'SA' : bod.kleur[0].toUpperCase()) : 'SA'}`;
                  return (
                    <button
                      key={`bod-${idx}`}
                      type="button"
                      data-testid={`inspector-bid-btn-${idx}`}
                      onClick={() => setGeselecteerdeBodIndex(idx)}
                      className={`px-3 py-1.5 text-xs font-mono font-bold rounded-lg border transition-all cursor-pointer ${
                        isGeselecteerd
                          ? 'bg-emerald-700 text-white border-emerald-800 shadow-sm ring-2 ring-emerald-300'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>

              {actieveTrace && (
                <div
                  data-testid="bidding-trace-summary"
                  className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 dark:border-slate-700 pb-2">
                    <div className="font-bold text-slate-800 dark:text-slate-100">
                      Gekozen Bod:{' '}
                      <span className="text-emerald-700 dark:text-emerald-400 font-mono text-sm">
                        {actieveTrace.selectedBid.bid}
                      </span>{' '}
                      door {actieveTrace.seat}
                    </div>
                    <div className="text-slate-600 dark:text-slate-300">
                      Systeem: <strong>{actieveTrace.systeemNaam ?? 'Biedsysteem'}</strong>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <span className="font-semibold text-slate-700 dark:text-slate-300">Triggering Regel:</span>
                      <p className="text-slate-900 dark:text-slate-100 font-medium">
                        {actieveTrace.selectedBid.triggeringRuleName ??
                          actieveTrace.selectedBid.triggeringRuleId}
                      </p>
                      <p className="text-slate-500 dark:text-slate-400 text-[11px] mt-0.5">
                        Familie: {actieveTrace.selectedBid.familieNaam ?? 'Algemeen'}
                      </p>
                    </div>

                    <div>
                      <span className="font-semibold text-slate-700 dark:text-slate-300">Handevaluatie:</span>
                      <p className="text-slate-900 dark:text-slate-100 font-mono">
                        {actieveTrace.handEvaluation.hcp} HCP · Verdeling{' '}
                        {actieveTrace.handEvaluation.distribution.join('-')} ·{' '}
                        {actieveTrace.handEvaluation.playTricks} speelslagen
                      </p>
                    </div>
                  </div>

                  <div>
                    <span className="font-semibold text-slate-700 dark:text-slate-300">Toelichting:</span>
                    <p className="text-slate-800 dark:text-slate-200 italic mt-0.5">
                      {actieveTrace.selectedBid.humanExplanation}
                    </p>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="p-8 text-center text-slate-500 dark:text-slate-400 text-xs bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
              Nog geen biedingen geregistreerd. Speel een bord aan tafel of stel een spel samen in de Handwerkplaats &amp; PBN-Editor om het biedverloop te inspecteren.
            </div>
          )}

          {/* Developer Biedmotor Trace Paneel (alleen zichtbaar wanneer devBiddingTraceEnabled aan staat) */}
          <BiddingTracePanel
            enabled={devBiddingTraceEnabled}
            trace={actieveTrace}
            bids={actieveBiedingen}
            selectedIndex={geselecteerdeBodIndex}
            onSelectBidIndex={setGeselecteerdeBodIndex}
          />

          {/* Modal BiddingInspector (indien geopend) */}
          <BiddingInspector
            isOpen={isInspectorModalOpen}
            onClose={() => setIsInspectorModalOpen(false)}
            trace={actieveTrace}
            bod={actieveBiedingen[geselecteerdeBodIndex]}
            biedingen={actieveBiedingen}
            actieveIndex={geselecteerdeBodIndex}
            onSelectIndex={setGeselecteerdeBodIndex}
            mode={preferences.inspectieModus ?? 'trainer'}
          />
        </div>
      )}

      {/* Tab 2: Handwerkplaats & PBN-Editor */}
      {effectieveSubTab === 'composer' && (
        <div data-testid="scenario-composer-tab-container">
          <HandComposer
            key={composerSpelOverride ? `${composerSpelOverride.id}-${composerRefreshCounter}` : 'default'}
            initialWerkplaatsSpellen={composerSpelOverride ? [composerSpelOverride] : undefined}
            onSpeelAanTafel={onSpeelAanTafel}
            onStartSessieWithDeal={onSpeelAanTafel}
            onTestBiedverloopInInspector={handleTestComposerDealInInspector}
          />
        </div>
      )}

      {/* Tab 3: Kaartentafel (Replay & DDS) */}
      {effectieveSubTab === 'kaartentafel' && (
        <div data-testid="kaartentafel-tab-container">
          <BoardTable />
        </div>
      )}

      {/* Tab 4: Spelgeschiedenis (Hand History & 1-Klik Debug-Export) */}
      {effectieveSubTab === 'geschiedenis' && (
        <div data-testid="spelgeschiedenis-tab-container">
          <HandHistoryView
            onOpenInAnalysetafel={handleOpenHistoryInAnalysetafel}
            onOpenInHandwerkplaats={handleOpenHistoryInHandwerkplaats}
          />
        </div>
      )}
    </div>
  );
}
