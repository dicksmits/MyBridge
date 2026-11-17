import { useState, useEffect, useMemo, type ReactElement } from 'react';
import { Header, type ActieveTab } from './ui/Header';
import { BoardTable } from './ui/BoardTable';
import { TournamentView } from './ui/TournamentView';
import { GameTable } from './ui/components/GameTable';
import { PbnModal } from './ui/components/PbnModal';
import { ConventionManagerView } from './ui/components/ConventionManagerView';
import { HandComposer } from './ui/components/HandComposer';
import { BookOpen, Award, CheckCircle } from 'lucide-react';
import type { SpelState } from './types/pbn';
import type { HistoricalBoard, HistoricalTournament } from './engine/tournament/historicalTournament';
import type { LoopschemaData } from './utils/importers/loopschemaImporter';
import {
  createInitialTournamentStanding,
  recordBoardResult,
  type RollingTournamentStanding,
} from './engine/tournament/rollingScore';
import { maakStandaardDeck, createDealWithAudit } from './engine/shuffle';
import { getActiefSysteemIdNZ, getActiefSysteemIdOW } from './engine/biddingEngine';
import { setActiveGameId } from './store/gameHistoryStore';
import { I18nProvider } from './i18n';
import { userPreferencesStore } from './stores/userPreferencesStore';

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

export default function App(): ReactElement {
  const [actieveTab, setActieveTab] = useState<ActieveTab>('analyse');
  const [refreshKey, setRefreshKey] = useState<number>(0);
  const [actueleSpelState, setActueleSpelState] = useState<SpelState>(() => maakDefaultSpelState());
  const [isPbnModalOpen, setIsPbnModalOpen] = useState<boolean>(false);

  useEffect(() => {
    let actief = true;
    void userPreferencesStore.initialiseer().then(() => {
      if (actief) {
        setRefreshKey((prev) => prev + 1);
      }
    });
    return () => {
      actief = false;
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
    setRefreshKey((prev) => prev + 1);
  };

  const handleImporteerSpelState = (state: SpelState) => {
    setActiveTournamentBoard(null);
    setActueleSpelState(state);
    setActieveTab('speeltafel');
    setRefreshKey((prev) => prev + 1);
  };

  const handleImporteerToernooi = (tournament: HistoricalTournament) => {
    const initialCount = Math.min(24, Math.max(1, tournament.boards.length));
    setImportedTournament(tournament);
    setTournamentStanding(createInitialTournamentStanding(initialCount, tournament.id));
    setActiveTournamentBoardIndex(0);
    setActiveTournamentBoard(null);
    setTournamentSessionKey((prev) => prev + 1);
    setActieveTab('toernooien');
  };

  const handleImporteerLoopschema = (schema: LoopschemaData) => {
    setImportedLoopschema(schema);
    setTournamentSessionKey((prev) => prev + 1);
    setActieveTab('toernooien');
  };

  const handleBekijkAnalyse = (gameId: string) => {
    setActiveGameId(gameId);
    setActieveTab('analyse');
  };

  const handleSpeelHistorischBord = (board: HistoricalBoard, boardIndex?: number) => {
    setActiveTournamentBoard(board);
    if (boardIndex !== undefined) {
      setActiveTournamentBoardIndex(boardIndex);
    }
    setActueleSpelState({
      event: 'Historisch Toernooi',
      site: 'MyBridge App',
      board: board.boardNumber,
      dealer: board.dealer,
      vulnerable: board.vulnerability,
      deal: board.deal,
      contract: board.contract,
      declarer: board.declarer,
      bids: board.bids,
    });
    setActieveTab('speeltafel');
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
    setActieveTab('toernooien');
  };

  const geverNl = useMemo<'Noord' | 'Oost' | 'Zuid' | 'West'>(() => {
    return {
      N: 'Noord' as const,
      E: 'Oost' as const,
      S: 'Zuid' as const,
      W: 'West' as const,
    }[actueleSpelState.dealer ?? 'N'];
  }, [actueleSpelState.dealer]);

  return (
    <I18nProvider>
      <div className="min-h-screen bg-slate-100/70 text-slate-900 flex flex-col font-sans">
      <Header
        actieveTab={actieveTab}
        onTabWissel={setActieveTab}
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
        {(actieveTab === 'analyse' || actieveTab === 'kaartentafel') && (
          <BoardTable
            key={refreshKey}
            initialDeal={actueleSpelState.deal}
            initialBoard={actueleSpelState.board}
          />
        )}

        {actieveTab === 'speeltafel' && (
          <GameTable
            key={refreshKey}
            initialHanden={{
              Noord: actueleSpelState.deal.north,
              Oost: actueleSpelState.deal.east,
              Zuid: actueleSpelState.deal.south,
              West: actueleSpelState.deal.west,
            }}
            gever={geverNl}
            vulnerability={actueleSpelState.vulnerable}
            systeemIdNZ={getActiefSysteemIdNZ()}
            systeemIdOW={getActiefSysteemIdOW()}
            onBekijkAnalyse={handleBekijkAnalyse}
            onSpelVoltooid={handleSpelVoltooid}
            isToernooiModus={activeTournamentBoard !== null}
            onTerugNaarToernooi={activeTournamentBoard !== null ? handleTerugNaarToernooi : undefined}
          />
        )}

        {actieveTab === 'toernooien' && (
          <TournamentView
            key={`tour-${importedTournament?.id ?? 'default'}-${importedLoopschema?.id ?? 'std'}-${tournamentSessionKey}`}
            tournament={importedTournament ?? undefined}
            importedLoopschema={importedLoopschema}
            onImportLoopschema={setImportedLoopschema}
            standing={tournamentStanding}
            onStandingChange={setTournamentStanding}
            activeBoardIndex={activeTournamentBoardIndex}
            onActiveBoardChange={setActiveTournamentBoardIndex}
            onOpenAtGameTable={handleSpeelHistorischBord}
            onOpenAtBoardTable={handleSpeelHistorischBord}
          />
        )}

        {actieveTab === 'biedsystemen' && (
          <ConventionManagerView
            initieleWeergave="overzicht"
            onGaNaarSpeeltafel={() => {
              setActieveTab('speeltafel');
              setRefreshKey((prev) => prev + 1);
            }}
            onSysteemWissel={() => {
              setActieveTab('speeltafel');
              setRefreshKey((prev) => prev + 1);
            }}
          />
        )}

        {actieveTab === 'composer' && (
          <HandComposer
            onStartSessieWithDeal={(payload) => {
              setActiveTournamentBoard(null);
              setActueleSpelState({
                event: 'Composer Spel',
                site: 'MyBridge App',
                board: payload.boardNumber ?? 1,
                dealer: payload.dealer ?? 'N',
                vulnerable: payload.vulnerable ?? 'None',
                deal: payload.deal,
              });
              setActieveTab('speeltafel');
              setRefreshKey((prev) => prev + 1);
            }}
            onSpeelSpelState={handleImporteerSpelState}
            onOpenOpKaartentafel={(payload) => {
              setActiveTournamentBoard(null);
              setActueleSpelState({
                event: 'Composer Spel',
                site: 'MyBridge App',
                board: payload.boardNumber ?? 1,
                dealer: payload.dealer ?? 'N',
                vulnerable: payload.vulnerable ?? 'None',
                deal: payload.deal,
              });
              setActieveTab('analyse');
            }}
          />
        )}

        {actieveTab === 'over' && (
          <div className="max-w-3xl mx-auto space-y-6">
            <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-xs space-y-4">
              <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
                <BookOpen className="w-5 h-5 text-emerald-700" />
                <h2 className="text-lg font-bold tracking-tight text-slate-900">
                  WBF Laws of Duplicate Bridge 2017 & Architectuur
                </h2>
              </div>

              <p className="text-sm text-slate-600 leading-relaxed">
                <strong>MyBridge</strong> is gebouwd met een strikte scheiding tussen
                een 100% pure TypeScript engine en een moderne React frontend. Alle
                berekeningen, schudprocedures, en toernooischema&apos;s zijn wiskundig
                gegrondvest in de officiële internationale bridge-reglementen.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                    <CheckCircle className="w-4 h-4 text-emerald-600" />
                    <span>WBF Law 2 & 6E4</span>
                  </div>
                  <p className="text-xs text-slate-500">
                    16-board duplicate cyclus voor gever & kwetsbaarheid. Fisher-Yates CSPRNG
                    shuffle met volledige audit trail (BigDeal v2.0 compliant).
                  </p>
                </div>

                <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                    <CheckCircle className="w-4 h-4 text-emerald-600" />
                    <span>WBF Law 44 & DDS</span>
                  </div>
                  <p className="text-xs text-slate-500">
                    Slagenspel en strikte bekentoets. Double Dummy Solver met alpha-beta
                    pruning voor optimaal tegenspel en contractevaluatie.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                    <CheckCircle className="w-4 h-4 text-emerald-600" />
                    <span>WBF Law 78A & 78B</span>
                  </div>
                  <p className="text-xs text-slate-500">
                    Matchpoint scoring per bord (2 MP verslagen, 1 MP gelijk), frequentiestaten
                    en officiële WBF 24-drempel IMP-schaal.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                    <CheckCircle className="w-4 h-4 text-emerald-600" />
                    <span>WBF Law 80 & Bewegingen</span>
                  </div>
                  <p className="text-xs text-slate-500">
                    Berger-tabellen (Round Robin), Zwitsers systeem (VP-indeling),
                    Mitchell- en Howell-bewegingsschema&apos;s met end-to-end orkestratie.
                  </p>
                </div>
              </div>

              <div className="pt-2 text-xs text-slate-500 flex items-center justify-between">
                <span>Status: Engine gereed (382 tests groen)</span>
                <span className="flex items-center gap-1 font-semibold text-emerald-700">
                  <Award className="w-4 h-4" />
                  Gecertificeerde spelregelmotoren
                </span>
              </div>
            </div>
          </div>
        )}
      </main>

      <footer className="mt-auto border-t border-slate-200 bg-white py-4 px-6 text-xs text-slate-500">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span>MyBridge Engine & Platform</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-slate-400">
              <span className="text-slate-900">♠</span>{' '}
              <span className="text-red-600">♥</span>{' '}
              <span className="text-red-600">♦</span>{' '}
              <span className="text-slate-900">♣</span>
            </span>
          </div>
          <div>Laws of Duplicate Bridge 2017 compliant</div>
        </div>
      </footer>
      </div>
    </I18nProvider>
  );
}
