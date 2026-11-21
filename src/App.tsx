import { useState, useEffect, useMemo, type ReactElement } from 'react';
import { Header, type ActieveTab } from './ui/Header';
import { TournamentView } from './ui/TournamentView';
import { GameTable } from './ui/components/GameTable';
import { PbnModal } from './ui/components/PbnModal';
import { ConventionManagerView } from './ui/components/ConventionManagerView';
import { StartHub } from './ui/components/StartHub';
import { AnalyseAndComposerView, type AnalyseSubTab } from './ui/components/AnalyseAndComposerView';
import { PlayerPreferencesModal } from './ui/components/PlayerPreferencesModal';
import { type ComposerSessionPayload } from './ui/components/HandComposer';
import { BookOpen, Award, CheckCircle, ChevronLeft } from 'lucide-react';
import { CreditsSection, KofiSupportLink } from './ui/components/SupportAndCredits';
import type { SpelState } from './types/pbn';
import {
  historicalBoardToCompletedGame,
  type HistoricalBoard,
  type HistoricalTournament,
} from './engine/tournament/historicalTournament';
import type { LoopschemaData } from './utils/importers/loopschemaImporter';
import {
  createInitialTournamentStanding,
  recordBoardResult,
  type RollingTournamentStanding,
} from './engine/tournament/rollingScore';
import { maakStandaardDeck, createDealWithAudit } from './engine/shuffle';
import { getActiefSysteemIdNZ, getActiefSysteemIdOW } from './engine/biddingEngine';
import { addCompletedGame, setActiveGameId, useGameHistory } from './store/gameHistoryStore';
import {
  I18nProvider,
  useTranslation,
  type OndersteundeTaal,
} from './i18n';
import { userPreferencesStore } from './stores/userPreferencesStore';
import { getStoredPreferences } from './utils/playerPreferences';
import { abonneerOpSysteemThema, pasThemaToeOpRoot } from './utils/themeManager';
import { parsePbnBiedreeksNaarBids } from './engine/composer/pbnWorkshop';
import { usePersistentHandHistory } from './utils/handHistory';
import {
  isViertallenTournament,
  haalKamersUitBord,
} from './engine/tournament/teamsImpTournament';

function maakDefaultSpelState(): SpelState {
  const deck = maakStandaardDeck();
  const { deal } = createDealWithAudit(deck);
  return {
    event: 'MyBridge Spel',
    site: 'MyBridge App',
    board: 1,
    dealer: 'N',
    vulnerable: 'None',
    deal: {
      north: deal.slice(0, 13),
      east: deal.slice(13, 26),
      south: deal.slice(26, 39),
      west: deal.slice(39, 52),
    },
  };
}

function naOndersteundeTaal(taal: string | undefined): OndersteundeTaal {
  return taal === 'en' || taal === 'fr' ? taal : 'nl';
}

function I18nPreferencesSync(): null {
  const { setTaal } = useTranslation();

  useEffect(() => {
    const syncVanStore = () => {
      const storeTaal = naOndersteundeTaal(userPreferencesStore.haalVoorkeurenOp().taal);
      setTaal(storeTaal);
    };
    return userPreferencesStore.abonneer(syncVanStore);
  }, [setTaal]);

  return null;
}

export interface AppProps {
  initieleTab?: ActieveTab;
}

export default function App({ initieleTab = 'spelen' }: AppProps = {}): ReactElement {
  const [actieveTab, setActieveTab] = useState<ActieveTab>(initieleTab);
  const [speelModus, setSpeelModus] = useState<'hub' | 'tafel' | 'toernooi'>('hub');
  const [analyseSubTab, setAnalyseSubTab] = useState<AnalyseSubTab>('kaartentafel');
  const [refreshKey, setRefreshKey] = useState<number>(0);
  const [actueleSpelState, setActueleSpelState] = useState<SpelState>(() => maakDefaultSpelState());
  const [isPbnModalOpen, setIsPbnModalOpen] = useState<boolean>(false);

  const { games } = useGameHistory();
  const persistedHistory = usePersistentHandHistory();

  useEffect(() => {
    let actief = true;
    const pasHuidigeThemaToe = () => {
      const prefs = userPreferencesStore.haalVoorkeurenOp();
      pasThemaToeOpRoot(prefs.theme);
    };

    pasHuidigeThemaToe();
    const unsubscribePrefs = userPreferencesStore.abonneer(pasHuidigeThemaToe);
    const unsubscribeOs = abonneerOpSysteemThema(() => {
      if ((userPreferencesStore.haalVoorkeurenOp().theme ?? 'system') === 'system') {
        pasHuidigeThemaToe();
      }
    });

    void userPreferencesStore.initialiseer().then(() => {
      if (actief) {
        pasHuidigeThemaToe();
        setRefreshKey((prev) => prev + 1);
      }
    });
    return () => {
      actief = false;
      unsubscribePrefs();
      unsubscribeOs();
    };
  }, []);

  const [importedTournament, setImportedTournament] = useState<HistoricalTournament | null>(null);
  const [importedLoopschema, setImportedLoopschema] = useState<LoopschemaData | null>(null);
  const [tournamentSessionKey, setTournamentSessionKey] = useState<number>(0);
  const [tournamentStanding, setTournamentStanding] = useState<
    RollingTournamentStanding | undefined
  >(undefined);
  const [activeTournamentBoardIndex, setActiveTournamentBoardIndex] = useState<number>(0);
  const [activeTournamentBoard, setActiveTournamentBoard] = useState<HistoricalBoard | null>(null);

  const handleNieuwSpel = () => {
    setActiveTournamentBoard(null);
    setActueleSpelState(maakDefaultSpelState());
    setSpeelModus('tafel');
    setActieveTab('spelen');
    setRefreshKey((prev) => prev + 1);
  };

  const handleImporteerSpelState = (state: SpelState) => {
    setActiveTournamentBoard(null);
    setActueleSpelState(state);
    setActieveTab('spelen');
    setSpeelModus('tafel');
    setRefreshKey((prev) => prev + 1);
  };

  const handleImporteerToernooi = (tournament: HistoricalTournament) => {
    const initialCount = Math.min(24, Math.max(1, tournament.boards.length));
    setImportedTournament(tournament);
    setTournamentStanding(createInitialTournamentStanding(initialCount, tournament.id));
    setActiveTournamentBoardIndex(0);
    setActiveTournamentBoard(null);
    setTournamentSessionKey((prev) => prev + 1);
    setActieveTab('spelen');
    setSpeelModus('toernooi');
  };

  const handleSluitToernooi = () => {
    setImportedTournament(null);
    setTournamentStanding(undefined);
    setActiveTournamentBoardIndex(0);
    setActiveTournamentBoard(null);
    setTournamentSessionKey((prev) => prev + 1);
  };

  const handleImporteerLoopschema = (schema: LoopschemaData) => {
    setImportedLoopschema(schema);
    setTournamentSessionKey((prev) => prev + 1);
    setActieveTab('spelen');
    setSpeelModus('toernooi');
  };

  const handleBekijkAnalyse = (gameId: string) => {
    const prefs = userPreferencesStore.haalVoorkeurenOp();
    const isDev =
      prefs.inspectieModus === 'developer' || prefs.analyseModus === 'developer';
    setActiveGameId(gameId);
    setActieveTab('analyse');
    setAnalyseSubTab(isDev ? 'inspector' : 'kaartentafel');
  };

  const handleSpeelHistorischBord = (board: HistoricalBoard, boardIndex?: number) => {
    setActiveTournamentBoard(board);
    if (boardIndex !== undefined) {
      setActiveTournamentBoardIndex(boardIndex);
    }
    setActueleSpelState({
      event: importedTournament?.title || 'Historisch Toernooi',
      site: 'MyBridge App',
      board: board.boardNumber,
      dealer: board.dealer,
      vulnerable: board.vulnerability,
      deal: board.deal,
      // In toernooimodus moet het spel volledig door de speler gespeeld worden:
      // Geen vooraf ingevulde biedingen of contracten!
    });
    setActieveTab('spelen');
    setSpeelModus('tafel');
    setRefreshKey((prev) => prev + 1);
  };

  const handleSpelVoltooid = (result: {
    scoreNs: number;
    contract?: string;
    declarer?: 'N' | 'S' | 'E' | 'W';
    tricks?: number;
  }) => {
    if (activeTournamentBoard) {
      const activeTourId = importedTournament?.id ?? 'simultaan-08';
      const defaultCount = importedTournament
        ? Math.min(24, Math.max(1, importedTournament.boards.length))
        : 24;
      setTournamentStanding((prev) => {
        const baseStanding =
          prev && (!prev.tournamentId || prev.tournamentId === activeTourId)
            ? prev
            : createInitialTournamentStanding(defaultCount, activeTourId);
        return recordBoardResult(baseStanding, activeTournamentBoard, result.scoreNs, {
          contract: result.contract,
          declarer: result.declarer,
          tricks: result.tricks,
        });
      });
    }
  };

  const handleTerugNaarToernooi = () => {
    setActieveTab('spelen');
    setSpeelModus('toernooi');
  };

  const handleReplayBoardInAnalysetafel = (board: HistoricalBoard, boardIndex?: number) => {
    if (boardIndex !== undefined) {
      setActiveTournamentBoardIndex(boardIndex);
    }
    const completed = historicalBoardToCompletedGame(board, importedTournament?.title);
    addCompletedGame(completed);
    setActiveGameId(completed.id);
    setActieveTab('analyse');
    setAnalyseSubTab('kaartentafel');
    setRefreshKey((prev) => prev + 1);
  };

  const handleSpeelComposerDealAanTafel = (payload: ComposerSessionPayload) => {
    setActiveTournamentBoard(null);
    setActueleSpelState({
      event: 'Handwerkplaats Spel',
      site: 'MyBridge App',
      board: payload.boardNumber ?? 1,
      dealer: payload.dealer ?? 'N',
      vulnerable: payload.vulnerable ?? 'None',
      deal: payload.deal,
      bids: payload.pbnBids && payload.pbnBids.length > 0 ? payload.pbnBids : undefined,
      contract: payload.contract,
      declarer: payload.declarer,
      comment: payload.comment,
    });
    setActieveTab('spelen');
    setSpeelModus('tafel');
    setRefreshKey((prev) => prev + 1);
  };

  const handleTabWissel = (tab: ActieveTab) => {
    if (tab === 'speeltafel') {
      setActieveTab('spelen');
      setSpeelModus('tafel');
      return;
    }
    if (tab === 'toernooien') {
      setActieveTab('spelen');
      setSpeelModus('toernooi');
      return;
    }
    if (tab === 'composer') {
      setActieveTab('analyse');
      setAnalyseSubTab('composer');
      return;
    }
    if (tab === 'kaartentafel') {
      setActieveTab('analyse');
      setAnalyseSubTab('kaartentafel');
      return;
    }
    setActieveTab(tab);
  };

  const geverNl = useMemo<'Noord' | 'Oost' | 'Zuid' | 'West'>(() => {
    return {
      N: 'Noord' as const,
      E: 'Oost' as const,
      S: 'Zuid' as const,
      W: 'West' as const,
    }[actueleSpelState.dealer ?? 'N'];
  }, [actueleSpelState.dealer]);

  const initieleAppTaal = naOndersteundeTaal(getStoredPreferences().taal);

  return (
    <I18nProvider initieleTaal={initieleAppTaal}>
      <I18nPreferencesSync />
      <div className="min-h-screen bg-slate-100/70 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col font-sans transition-colors">
        <Header
          actieveTab={actieveTab}
          onTabWissel={handleTabWissel}
          onNieuwSpel={handleNieuwSpel}
          onOpenPbn={() => setIsPbnModalOpen(true)}
        />

        <PbnModal
          isOpen={isPbnModalOpen}
          onClose={() => setIsPbnModalOpen(false)}
          huidigeSpelState={actueleSpelState}
          onImporteerSpelState={handleImporteerSpelState}
          onImporteerToernooi={handleImporteerToernooi}
          onImporteerLoopschema={handleImporteerLoopschema}
        />

        <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8">
          {/* Pijler 1: Spelen (Start-Hub, Speeltafel of Toernooien) */}
          {(actieveTab === 'spelen' || actieveTab === 'speeltafel' || actieveTab === 'toernooien') && (
            <div>
              {speelModus === 'hub' && (
                <StartHub
                  onStartVrijSpel={() => {
                    setActiveTournamentBoard(null);
                    setActueleSpelState(maakDefaultSpelState());
                    setSpeelModus('tafel');
                    setRefreshKey((prev) => prev + 1);
                  }}
                  onOpenToernooien={() => {
                    setSpeelModus('toernooi');
                  }}
                  onOpenInspectorMetSpel={(gameId) => {
                    const prefs = userPreferencesStore.haalVoorkeurenOp();
                    const isDev =
                      prefs.inspectieModus === 'developer' ||
                      prefs.analyseModus === 'developer';
                    if (gameId) setActiveGameId(gameId);
                    setActieveTab('analyse');
                    setAnalyseSubTab(isDev ? 'inspector' : 'kaartentafel');
                  }}
                  onOpenGeschiedenis={() => {
                    setActieveTab('analyse');
                    setAnalyseSubTab('geschiedenis');
                  }}
                  aantalGeschiedenisSpellen={persistedHistory.length}
                  onHervatTafel={() => {
                    setSpeelModus('tafel');
                  }}
                  heeftLopendSpel={Boolean(actueleSpelState)}
                  laatsteSpel={games.length > 0 ? games[0] : null}
                  onOpenOver={() => setActieveTab('over')}
                />
              )}

              {speelModus === 'tafel' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
                    <button
                      type="button"
                      data-testid="terug-naar-start-hub-btn"
                      onClick={() => setSpeelModus('hub')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shadow-2xs cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      <span>Terug naar Start-Hub</span>
                    </button>
                    <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">Speeltafel Actief</span>
                  </div>

                  <GameTable
                    key={refreshKey}
                    initialHanden={{
                      Noord: actueleSpelState.deal.north,
                      Oost: actueleSpelState.deal.east,
                      Zuid: actueleSpelState.deal.south,
                      West: actueleSpelState.deal.west,
                    }}
                    initialBiedingen={
                      activeTournamentBoard === null &&
                      actueleSpelState.bids &&
                      actueleSpelState.bids.length > 0
                        ? parsePbnBiedreeksNaarBids(
                            actueleSpelState.bids,
                            actueleSpelState.dealer ?? 'N'
                          )
                        : undefined
                    }
                    autoStartMetInitialBiedingen={Boolean(
                      activeTournamentBoard === null &&
                        actueleSpelState.bids &&
                        actueleSpelState.bids.length > 0
                    )}
                    gever={geverNl}
                    vulnerability={actueleSpelState.vulnerable}
                    systeemIdNZ={getActiefSysteemIdNZ()}
                    systeemIdOW={getActiefSysteemIdOW()}
                    boardNumber={actueleSpelState.board ?? 1}
                    spelModus={
                      activeTournamentBoard !== null
                        ? importedTournament && isViertallenTournament(importedTournament)
                          ? 'Viertallen IMP'
                          : 'Paren'
                        : 'Vrij spel'
                    }
                    toernooiNaam={
                      activeTournamentBoard !== null ? importedTournament?.title : undefined
                    }
                    closedRoomScoreNs={
                      activeTournamentBoard !== null &&
                      importedTournament &&
                      isViertallenTournament(importedTournament)
                        ? haalKamersUitBord(activeTournamentBoard).closedRoom.scoreNs
                        : undefined
                    }
                    onBekijkAnalyse={handleBekijkAnalyse}
                    onSpelVoltooid={handleSpelVoltooid}
                    isToernooiModus={activeTournamentBoard !== null}
                    onTerugNaarToernooi={activeTournamentBoard !== null ? handleTerugNaarToernooi : undefined}
                  />
                </div>
              )}

              {speelModus === 'toernooi' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
                    <button
                      type="button"
                      data-testid="terug-naar-start-hub-btn"
                      onClick={() => setSpeelModus('hub')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shadow-2xs cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      <span>Terug naar Start-Hub</span>
                    </button>
                    <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">Toernooimodus</span>
                  </div>

                  <TournamentView
                    key={`tour-${importedTournament?.id ?? 'default'}-${importedLoopschema?.id ?? 'std'}-${tournamentSessionKey}`}
                    tournament={importedTournament ?? undefined}
                    importedLoopschema={importedLoopschema}
                    onImportLoopschema={setImportedLoopschema}
                    onLoadTournament={handleImporteerToernooi}
                    onCloseTournament={handleSluitToernooi}
                    standing={tournamentStanding}
                    onStandingChange={setTournamentStanding}
                    activeBoardIndex={activeTournamentBoardIndex}
                    onActiveBoardChange={setActiveTournamentBoardIndex}
                    onOpenAtGameTable={handleSpeelHistorischBord}
                    onOpenAtBoardTable={handleSpeelHistorischBord}
                    onReplayBoardInAnalysetafel={handleReplayBoardInAnalysetafel}
                  />
                </div>
              )}
            </div>
          )}

          {/* Pijler 2: Analyse & Handwerkplaats */}
          {(actieveTab === 'analyse' || actieveTab === 'composer' || actieveTab === 'kaartentafel') && (
            <AnalyseAndComposerView
              key={refreshKey}
              actieveSubTab={analyseSubTab}
              onSubTabWissel={setAnalyseSubTab}
              onSpeelAanTafel={handleSpeelComposerDealAanTafel}
              huidigeDealFallback={actueleSpelState.deal}
            />
          )}

          {/* Pijler 3: Biedsysteem */}
          {actieveTab === 'biedsystemen' && (
            <ConventionManagerView
              initieleWeergave="overzicht"
              onGaNaarSpeeltafel={() => {
                setActieveTab('spelen');
                setSpeelModus('tafel');
                setRefreshKey((prev) => prev + 1);
              }}
              onSysteemWissel={() => {
                setActieveTab('spelen');
                setSpeelModus('tafel');
                setRefreshKey((prev) => prev + 1);
              }}
            />
          )}

          {/* Pijler 4: Voorkeuren */}
          {actieveTab === 'voorkeuren' && (
            <div className="max-w-4xl mx-auto space-y-6">
              <PlayerPreferencesModal
                preferences={userPreferencesStore.haalVoorkeurenOp()}
                onSave={(newPrefs) => {
                  userPreferencesStore.werkVoorkeurenBij(newPrefs);
                  setRefreshKey((prev) => prev + 1);
                }}
                onClose={() => setActieveTab('spelen')}
              />
            </div>
          )}

          {/* Secundair: Over & Spelregels */}
          {actieveTab === 'over' && (
            <div className="max-w-3xl mx-auto space-y-6">
              <div className="p-6 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
                <div className="flex items-center gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <BookOpen className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
                  <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
                    WBF Laws of Duplicate Bridge 2017 &amp; Architectuur
                  </h2>
                </div>

                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  <strong>MyBridge</strong> is gebouwd met een strikte scheiding tussen
                  een 100% pure TypeScript engine en een moderne React frontend. Alle
                  berekeningen, schudprocedures, en toernooischema&apos;s zijn wiskundig
                  gegrondvest in de officiële internationale bridge-reglementen.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                  <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/70 space-y-1">
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-100">
                      <CheckCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      <span>WBF Law 2 &amp; 6E4</span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      16-board duplicate cyclus voor gever &amp; kwetsbaarheid. Fisher-Yates CSPRNG
                      shuffle met volledige audit trail (BigDeal v2.0 compliant).
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/70 space-y-1">
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-100">
                      <CheckCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      <span>WBF Law 44 &amp; DDS</span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Slagenspel en strikte bekentoets. Double Dummy Solver met alpha-beta
                      pruning voor optimaal tegenspel en contractevaluatie.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/70 space-y-1">
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-100">
                      <CheckCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      <span>WBF Law 78A &amp; 78B</span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Matchpoint scoring per bord (2 MP verslagen, 1 MP gelijk), frequentiestaten
                      en officiële WBF 24-drempel IMP-schaal.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/70 space-y-1">
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-100">
                      <CheckCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      <span>WBF Law 80 &amp; Bewegingen</span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Berger-tabellen (Round Robin), Zwitsers systeem (VP-indeling),
                      Mitchell- en Howell-bewegingsschema&apos;s met end-to-end orkestratie.
                    </p>
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/50 dark:bg-emerald-950/30 space-y-2">
                  <div className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                    Voorbeeldsysteem &quot;Modern Standard Precision&quot; (Sterke 1♣) — Attributie C.C. Wei (1969)
                  </div>
                  <div className="space-y-1 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    <p>
                      <strong className="text-slate-800 dark:text-slate-100">NL:</strong>{' '}
                      Geïnspireerd op het Precision Club-systeem bedacht door <strong>C.C. Wei (1969)</strong>. Zelfstandige moderne standaardimplementatie voor educatief en recreatief gebruik in MyBridge.
                    </p>
                    <p>
                      <strong className="text-slate-800 dark:text-slate-100">EN:</strong>{' '}
                      Inspired by the Precision Club system invented by <strong>C.C. Wei (1969)</strong>. Independent modern standard implementation for educational and recreational use in MyBridge.
                    </p>
                    <p>
                      <strong className="text-slate-800 dark:text-slate-100">FR:</strong>{' '}
                      Inspiré du système Trèfle Précision conçu par <strong>C.C. Wei (1969)</strong>. Implémentation standard moderne et indépendante à usage éducatif et récréatif dans MyBridge.
                    </p>
                  </div>
                </div>

                <div className="pt-2 text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between">
                  <span>Status: Engine gereed (1129 tests groen)</span>
                  <span className="flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                    <Award className="w-4 h-4" />
                    Gecertificeerde spelregelmotoren
                  </span>
                </div>
              </div>

              <CreditsSection />
            </div>
          )}
        </main>

        <footer className="mt-auto border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-4 px-6 text-xs text-slate-500 dark:text-slate-400 transition-colors">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span>MyBridge Engine &amp; Platform</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-slate-400">
                <span className="text-slate-900 dark:text-slate-100">♠</span>{' '}
                <span className="text-red-600 dark:text-red-400">♥</span>{' '}
                <span className="text-red-600 dark:text-red-400">♦</span>{' '}
                <span className="text-slate-900 dark:text-slate-100">♣</span>
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <span>Laws of Duplicate Bridge 2017 compliant</span>
              <KofiSupportLink compact />
            </div>
          </div>
        </footer>
      </div>
    </I18nProvider>
  );
}
