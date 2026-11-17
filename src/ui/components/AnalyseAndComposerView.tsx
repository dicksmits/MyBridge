import { useState, useMemo, type ReactElement } from 'react';
import { Search, Sliders, Layers } from 'lucide-react';
import {
  useGameHistory,
  getActiveGameId,
  setActiveGameId,
} from '../../store/gameHistoryStore';
import type { CompletedGame } from '../../types/gameHistory';
import type { Deal } from '../../types/cards';
import type { Bid } from '../../types/bidding';
import type { BiddingTrace } from '../../engine/bridge/tracing';
import { kiesBiedingMetTrace } from '../../engine/bridge/tracing';
import { bepaalBiedContext, getActiefJsonSysteem } from '../../engine/biddingEngine';
import { BiddingInspector } from './BiddingInspector';
import { HandComposer, type ComposerSessionPayload } from './HandComposer';
import { BoardTable } from '../BoardTable';
import { userPreferencesStore } from '../../stores/userPreferencesStore';

export type AnalyseSubTab = 'inspector' | 'composer' | 'kaartentafel';

export interface AnalyseAndComposerViewProps {
  actieveSubTab?: AnalyseSubTab;
  onSubTabWissel?: (tab: AnalyseSubTab) => void;
  onSpeelAanTafel?: (payload: ComposerSessionPayload) => void;
  geselecteerdSpelId?: string | null;
  huidigeDealFallback?: Deal;
}

export function AnalyseAndComposerView({
  actieveSubTab = 'inspector',
  onSubTabWissel,
  onSpeelAanTafel,
  geselecteerdSpelId,
  huidigeDealFallback,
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
  const [composedDealVoorInspector, setComposedDealVoorInspector] = useState<Deal | null>(null);

  const actieveBiedingen: readonly Bid[] = useMemo(() => {
    if (actieveGame && actieveGame.biedverloop.length > 0) {
      return actieveGame.biedverloop;
    }
    return [];
  }, [actieveGame]);

  const actieveTrace: BiddingTrace | null = useMemo(() => {
    if (actieveGame?.biddingTraces && actieveGame.biddingTraces[geselecteerdeBodIndex]) {
      return actieveGame.biddingTraces[geselecteerdeBodIndex];
    }
    // Als er geen pre-recorded trace is, simuleer via kiesBiedingMetTrace
    const doelDeal = composedDealVoorInspector ?? actieveGame?.deal ?? huidigeDealFallback;
    if (doelDeal && actieveBiedingen.length > 0) {
      const gever = actieveGame?.gever ?? 'Noord';
      const volgorde: ('Noord' | 'Oost' | 'Zuid' | 'West')[] = ['Noord', 'Oost', 'Zuid', 'West'];
      const geverIdx = volgorde.indexOf(gever);
      const biederNl = volgorde[(geverIdx + geselecteerdeBodIndex) % 4];
      const spelerEnMap = { Noord: 'north', Oost: 'east', Zuid: 'south', West: 'west' } as const;
      const spelerEn = spelerEnMap[biederNl];
      const hand = doelDeal[spelerEn];
      if (hand && hand.length > 0) {
        const context = bepaalBiedContext(actieveBiedingen.slice(0, geselecteerdeBodIndex), {
          speler: spelerEn,
        });
        const actiefSysteem = getActiefJsonSysteem(spelerEn, context);
        return kiesBiedingMetTrace(hand, context, undefined, actiefSysteem).trace;
      }
    }
    return null;
  }, [actieveGame, geselecteerdeBodIndex, actieveBiedingen, composedDealVoorInspector, huidigeDealFallback]);

  const handleTestComposerDealInInspector = (payload: ComposerSessionPayload) => {
    setComposedDealVoorInspector(payload.deal);
    handleKiesSubTab('inspector');
  };

  const preferences = userPreferencesStore.haalVoorkeurenOp();

  return (
    <div
      data-testid="analyse-and-composer-view"
      className="space-y-6 max-w-7xl mx-auto py-2 sm:py-4"
    >
      {/* Sub-navigatie Tabs */}
      <div className="flex items-center justify-between border-b border-slate-200 pb-2">
        <div className="flex items-center gap-2 sm:gap-4">
          <button
            type="button"
            data-testid="tab-bidding-inspector"
            onClick={() => handleKiesSubTab('inspector')}
            className={`inline-flex items-center gap-2 px-3 sm:px-4 py-2 text-xs sm:text-sm font-bold rounded-xl transition-all cursor-pointer ${
              effectieveSubTab === 'inspector'
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 bg-white border border-slate-200'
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
                : 'text-slate-600 hover:text-slate-900 bg-white border border-slate-200'
            }`}
          >
            <Sliders className="w-4 h-4" />
            <span>Scenario Composer (Handenbouwer)</span>
          </button>

          <button
            type="button"
            data-testid="tab-kaartentafel-replay"
            onClick={() => handleKiesSubTab('kaartentafel')}
            className={`inline-flex items-center gap-2 px-3 sm:px-4 py-2 text-xs sm:text-sm font-bold rounded-xl transition-all cursor-pointer ${
              effectieveSubTab === 'kaartentafel'
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 bg-white border border-slate-200'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>Kaartentafel (Replay &amp; DDS)</span>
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
          <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-800 uppercase tracking-wider">
                <Search className="w-4 h-4 text-emerald-700" />
                <span>Biedings- &amp; Regelinspectie</span>
              </div>
              <h2 className="text-xl font-bold tracking-tight text-slate-900">
                {actieveGame ? actieveGame.contractString : 'Voorgeladen Biedingsanalyse'}
              </h2>
              <p className="text-xs text-slate-500">
                {actieveGame
                  ? `Gespeeld op bord ${actieveGame.boardNumber ?? 1} · Gever: ${actieveGame.gever} · Kwetsbaarheid: ${actieveGame.vulnerability} · Score: ${actieveGame.score > 0 ? `+${actieveGame.score}` : actieveGame.score}`
                  : 'Geen eerder spel gevonden; voorgeladen met de huidige actieve tafel of compositie.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {games.length > 1 && (
                <select
                  data-testid="inspector-game-selector"
                  value={actieveGame?.id ?? ''}
                  onChange={(e) => setActiveGameId(e.target.value)}
                  className="px-3 py-1.5 text-xs font-semibold bg-white border border-slate-300 rounded-lg text-slate-800 shadow-2xs"
                >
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
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-xl transition-colors shadow-xs cursor-pointer"
              >
                <Search className="w-3.5 h-3.5" />
                <span>Open Volledige Inspectie</span>
              </button>
            </div>
          </div>

          {/* Biedverloop & Trace Overzicht */}
          {actieveBiedingen.length > 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Biedreeks ({actieveBiedingen.length} biedingen) — Klik op een bod om de regeltrace te inspecteren:
                </span>
                <span className="text-xs text-slate-500 font-mono">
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
                          : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100'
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
                  className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 pb-2">
                    <div className="font-bold text-slate-800">
                      Gekozen Bod:{' '}
                      <span className="text-emerald-700 font-mono text-sm">
                        {actieveTrace.selectedBid.bid}
                      </span>{' '}
                      door {actieveTrace.seat}
                    </div>
                    <div className="text-slate-600">
                      Systeem: <strong>{actieveTrace.systeemNaam ?? 'Biedsysteem'}</strong>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <span className="font-semibold text-slate-700">Triggering Regel:</span>
                      <p className="text-slate-900 font-medium">
                        {actieveTrace.selectedBid.triggeringRuleName ??
                          actieveTrace.selectedBid.triggeringRuleId}
                      </p>
                      <p className="text-slate-500 text-[11px] mt-0.5">
                        Familie: {actieveTrace.selectedBid.familieNaam ?? 'Algemeen'}
                      </p>
                    </div>

                    <div>
                      <span className="font-semibold text-slate-700">Handevaluatie:</span>
                      <p className="text-slate-900 font-mono">
                        {actieveTrace.handEvaluation.hcp} HCP · Verdeling{' '}
                        {actieveTrace.handEvaluation.distribution.join('-')} ·{' '}
                        {actieveTrace.handEvaluation.playTricks} speelslagen
                      </p>
                    </div>
                  </div>

                  <div>
                    <span className="font-semibold text-slate-700">Toelichting:</span>
                    <p className="text-slate-800 italic mt-0.5">
                      {actieveTrace.selectedBid.humanExplanation}
                    </p>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="p-8 text-center text-slate-500 text-xs bg-white rounded-2xl border border-slate-200">
              Nog geen biedingen geregistreerd. Speel een bord aan tafel of genereer een hand in de Scenario Composer om het biedverloop te inspecteren.
            </div>
          )}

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

      {/* Tab 2: Scenario Composer */}
      {effectieveSubTab === 'composer' && (
        <div data-testid="scenario-composer-tab-container">
          <HandComposer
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
    </div>
  );
}
