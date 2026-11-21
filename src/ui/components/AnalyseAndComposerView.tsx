import { useState, useMemo, useEffect, type ReactElement } from 'react';
import { Search, Sliders, Layers, MessageSquare, History } from 'lucide-react';
import {
  useGameHistory,
  getActiveGameId,
  setActiveGameId,
  addCompletedGame,
} from '../../store/gameHistoryStore';
import type { CompletedGame } from '../../types/gameHistory';
import type { Deal, Speler } from '../../types/cards';
import type { Bid } from '../../types/bidding';
import type { Vulnerability } from '../../types/dealer';
import type { BiddingTrace } from '../../engine/bridge/tracing';
import { kiesBiedingMetTrace } from '../../engine/bridge/tracing';
import { bepaalBiedContext, getActiefJsonSysteem } from '../../engine/biddingEngine';
import { BiddingTracePanel } from './BiddingTracePanel';
import { HandComposer, type ComposerSessionPayload } from './HandComposer';
import { HandHistoryView } from './HandHistoryView';
import { BoardTable } from '../BoardTable';
import { getStoredPreferences } from '../../utils/playerPreferences';
import { userPreferencesStore } from '../../stores/userPreferencesStore';
import { useDevBiddingTraceEnabled } from '../../utils/devMode';
import type { WerkplaatsSpel } from '../../engine/composer/pbnWorkshop';
import {
  handHistoryRecordToCompletedGame,
  handHistoryRecordToWerkplaatsSpel,
  type HandHistoryRecord,
} from '../../utils/handHistory';
import { useTranslation } from '../../i18n';
import { formatBod, formatWindrichting } from '../../i18n/bridgeFormat';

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

const SPELER_NL_NAAR_EN: Record<'Noord' | 'Oost' | 'Zuid' | 'West', Speler> = {
  Noord: 'north',
  Oost: 'east',
  Zuid: 'south',
  West: 'west',
};

const BIEDTABEL_SPELERS: readonly Speler[] = ['north', 'east', 'south', 'west'];

export function AnalyseAndComposerView({
  actieveSubTab = 'kaartentafel',
  onSubTabWissel,
  onSpeelAanTafel,
  geselecteerdSpelId,
  huidigeDealFallback,
  initialComposedInspectie = null,
}: AnalyseAndComposerViewProps): ReactElement {
  const { t, taal } = useTranslation();
  const [preferences, setPreferences] = useState(() => getStoredPreferences());

  useEffect(() => {
    setPreferences(userPreferencesStore.haalVoorkeurenOp());
    return userPreferencesStore.abonneer(() => {
      setPreferences(userPreferencesStore.haalVoorkeurenOp());
    });
  }, []);

  const isDeveloperModusActief =
    preferences.inspectieModus === 'developer' ||
    preferences.analyseModus === 'developer';

  const [interneSubTab, setInterneSubTab] = useState<AnalyseSubTab>(actieveSubTab);
  const gewensteSubTab = onSubTabWissel ? actieveSubTab : interneSubTab;
  const effectieveSubTab: AnalyseSubTab =
    gewensteSubTab === 'inspector' && !isDeveloperModusActief
      ? 'kaartentafel'
      : gewensteSubTab;

  const handleKiesSubTab = (tab: AnalyseSubTab) => {
    if (tab === 'inspector' && !isDeveloperModusActief) return;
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
  const [devBiddingTraceEnabled] = useDevBiddingTraceEnabled();
  const isDeveloperTraceZichtbaar =
    devBiddingTraceEnabled && isDeveloperModusActief;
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

  const actieveGeverEn: Speler = SPELER_NL_NAAR_EN[actieveGeverNl];
  const leadingEmptyCells = BIEDTABEL_SPELERS.indexOf(actieveGeverEn);

  const formatKwetsbaarheid = (v: Vulnerability | undefined): string => {
    if (v === 'NS') return t('speeltafel.kwetsbaarheid.nz');
    if (v === 'EW') return t('speeltafel.kwetsbaarheid.ow');
    if (v === 'All') return t('speeltafel.kwetsbaarheid.allen');
    return t('speeltafel.kwetsbaarheid.niemand');
  };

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
      const spelerEn = SPELER_NL_NAAR_EN[biederNl];
      const dealerEn = SPELER_NL_NAAR_EN[actieveGeverNl];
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
    handleKiesSubTab(isDeveloperModusActief ? 'inspector' : 'kaartentafel');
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

  return (
    <div
      data-testid="analyse-and-composer-view"
      className="space-y-4 max-w-7xl mx-auto py-2 sm:py-3"
    >
      {/* Sub-navigatie Tabs */}
      <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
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
            <span>{t('analyseView.tabs.analysetafel')}</span>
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
            <span>{t('analyseView.tabs.composer')}</span>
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
            <span>{t('analyseView.tabs.geschiedenis')}</span>
          </button>

          {isDeveloperModusActief && (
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
              <span>{t('analyseView.tabs.inspector')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Tab: Bidding Inspector (alleen in Developer-modus) */}
      {effectieveSubTab === 'inspector' && isDeveloperModusActief && (
        <div
          data-testid="bidding-inspector-container"
          className="space-y-5"
        >
          {/* Spelkiezer & Samenvatting */}
          <div className="p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-800 dark:text-emerald-400 uppercase tracking-wider">
                <Search className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                <span>{t('analyseView.inspector.badge')}</span>
              </div>
              <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                {composedInspectie
                  ? `${t('analyseView.inspector.handwerkplaatsBord', {
                      board: composedInspectie.boardNumber ?? 1,
                    })}${composedInspectie.contract ? ` · ${composedInspectie.contract}` : ''}`
                  : actieveGame
                    ? actieveGame.contractString
                    : t('analyseView.inspector.voorgeladenTitel')}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {composedInspectie
                  ? t('analyseView.inspector.compositiesubtitel', {
                      board: composedInspectie.boardNumber ?? 1,
                      gever: formatWindrichting(actieveGeverEn, taal, { volledig: true }),
                      kwetsbaarheid: formatKwetsbaarheid(composedInspectie.vulnerable),
                    })
                  : actieveGame
                    ? t('analyseView.inspector.spelSubtitel', {
                        board: actieveGame.boardNumber ?? 1,
                        gever: formatWindrichting(actieveGame.gever, taal, { volledig: true }),
                        kwetsbaarheid: formatKwetsbaarheid(actieveGame.vulnerability),
                        score:
                          actieveGame.score > 0
                            ? `+${actieveGame.score}`
                            : String(actieveGame.score),
                      })
                    : t('analyseView.inspector.geenEerderSpel')}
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
                  {composedInspectie && (
                    <option value="">{t('analyseView.inspector.compositieOptie')}</option>
                  )}
                  {games.map((g, idx) => (
                    <option key={g.id} value={g.id}>
                      {t('analyseView.inspector.spelOptie', {
                        nr: idx + 1,
                        contract: g.contractString,
                        score: g.score > 0 ? `+${g.score}` : String(g.score),
                      })}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          {/* 4-Koloms Biedschema & Trace Overzicht */}
          {actieveBiedingen.length > 0 ? (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  {t('analyseView.inspector.biedreeksKop', {
                    aantal: actieveBiedingen.length,
                  })}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                  {t('analyseView.inspector.geselecteerdBod', {
                    nr: geselecteerdeBodIndex + 1,
                  })}
                </span>
              </div>

              <div
                data-testid="inspector-bidding-table"
                className="rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden text-xs max-w-md"
              >
                <div className="grid grid-cols-4 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold text-center py-1.5 border-b border-slate-200 dark:border-slate-700">
                  {BIEDTABEL_SPELERS.map((spelerKey) => {
                    const isGever = spelerKey === actieveGeverEn;
                    return (
                      <span
                        key={spelerKey}
                        className={
                          isGever
                            ? 'text-emerald-700 dark:text-emerald-400 underline'
                            : ''
                        }
                      >
                        {formatWindrichting(spelerKey, taal)}
                      </span>
                    );
                  })}
                </div>
                <div className="grid grid-cols-4 bg-white dark:bg-slate-900">
                  {Array.from({ length: leadingEmptyCells }).map((_, idx) => (
                    <span
                      key={`inspector-leeg-${idx}`}
                      className="py-2 text-center text-slate-300 dark:text-slate-600 font-mono border-t border-slate-100 dark:border-slate-800"
                    >
                      —
                    </span>
                  ))}
                  {actieveBiedingen.map((bod, idx) => {
                    const isGeselecteerd = idx === geselecteerdeBodIndex;
                    const label = formatBod(bod, taal);
                    return (
                      <div
                        key={`bod-${idx}`}
                        className="p-1 flex items-center justify-center border-t border-slate-100 dark:border-slate-800"
                      >
                        <button
                          type="button"
                          data-testid={`inspector-bid-btn-${idx}`}
                          onClick={() => setGeselecteerdeBodIndex(idx)}
                          className={`w-full py-1 px-2 text-xs font-mono font-bold rounded-md border transition-all cursor-pointer ${
                            isGeselecteerd
                              ? 'bg-emerald-700 text-white border-emerald-800 shadow-xs ring-2 ring-emerald-300'
                              : 'bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                          }`}
                        >
                          {label}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {actieveTrace && (
                <div
                  data-testid="bidding-trace-summary"
                  className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 dark:border-slate-700 pb-2">
                    <div className="font-bold text-slate-800 dark:text-slate-100">
                      {t('analyseView.inspector.gekozenBod')}{' '}
                      <span className="text-emerald-700 dark:text-emerald-400 font-mono text-sm">
                        {formatBod(actieveTrace.selectedBid.bid, taal)}
                      </span>{' '}
                      {t('analyseView.inspector.doorSpeler')}{' '}
                      {formatWindrichting(actieveTrace.seat, taal, { volledig: true })}
                    </div>
                    <div className="text-slate-600 dark:text-slate-300">
                      {t('analyseView.inspector.systeemLabel')}{' '}
                      <strong>
                        {actieveTrace.systeemNaam ??
                          t('analyseView.inspector.biedsysteemFallback')}
                      </strong>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <span className="font-semibold text-slate-700 dark:text-slate-300">
                        {t('analyseView.inspector.biedafspraak')}
                      </span>
                      <p className="text-slate-900 dark:text-slate-100 font-medium">
                        {actieveTrace.selectedBid.triggeringRuleName ??
                          actieveTrace.selectedBid.familieNaam ??
                          t('analyseView.inspector.algemeen')}
                      </p>
                    </div>

                    <div>
                      <span className="font-semibold text-slate-700 dark:text-slate-300">
                        {t('analyseView.inspector.handevaluatie')}
                      </span>
                      <p className="text-slate-900 dark:text-slate-100 font-mono">
                        {actieveTrace.handEvaluation.hcp} HCP ·{' '}
                        {t('analyseView.inspector.verdeling')}{' '}
                        {actieveTrace.handEvaluation.distribution.join('-')} ·{' '}
                        {actieveTrace.handEvaluation.playTricks}{' '}
                        {t('analyseView.inspector.speelslagen')}
                      </p>
                    </div>
                  </div>

                  <div>
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      {t('analyseView.inspector.toelichting')}
                    </span>
                    <p className="text-slate-800 dark:text-slate-200 italic mt-0.5">
                      {actieveTrace.selectedBid.humanExplanation}
                    </p>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="p-8 text-center text-slate-500 dark:text-slate-400 text-xs bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
              {t('analyseView.inspector.leeg')}
            </div>
          )}

          {/* Developer Biedmotor Trace Paneel (alleen zichtbaar wanneer zowel Developer-modus als Developer Trace aan staan) */}
          <BiddingTracePanel
            enabled={isDeveloperTraceZichtbaar}
            trace={actieveTrace}
            bids={actieveBiedingen}
            selectedIndex={geselecteerdeBodIndex}
            onSelectBidIndex={setGeselecteerdeBodIndex}
          />
        </div>
      )}

      {/* Tab: Handen & PBN-editor */}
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

      {/* Tab: Analysetafel */}
      {effectieveSubTab === 'kaartentafel' && (
        <div data-testid="kaartentafel-tab-container">
          <BoardTable />
        </div>
      )}

      {/* Tab: Spelgeschiedenis */}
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
