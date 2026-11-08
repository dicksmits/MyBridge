import { useState, useMemo, type ReactElement } from 'react';
import type {
  HistoricalTournament,
  HistoricalBoard,
  ScoreFrequencyResult,
} from '../../engine/tournament/historicalTournament';
import { evaluateScoreAgainstFrequency } from '../../engine/tournament/historicalTournament';
import { HandView } from '../HandView';
import {
  Trophy,
  BookOpen,
  BarChart3,
  Award,
  RefreshCw,
  Layers,
} from 'lucide-react';

export interface TournamentTrainingProps {
  tournament: HistoricalTournament;
  initialBoardIndex?: number;
  onSelectBoard?: (boardNumber: number) => void;
}

export function TournamentTraining({
  tournament,
  initialBoardIndex = 0,
}: TournamentTrainingProps): ReactElement {
  const [activeBoardIdx, setActiveBoardIdx] = useState<number>(
    Math.max(0, Math.min(initialBoardIndex, tournament.boards.length - 1))
  );

  // Bewaar aangepaste of gespeelde scores per bordnummer
  const [userScores, setUserScores] = useState<Record<number, number>>({});

  // Active board
  const currentBoard: HistoricalBoard = tournament.boards[activeBoardIdx];

  // Huidige score voor het actieve bord (gebruikersinvoer of historische target score)
  const activeScoreNs = userScores[currentBoard.boardNumber] ?? currentBoard.scoreNs ?? 0;

  // Evalueer huidige score tegen de frequentiestaat van het bord
  const freqResult: ScoreFrequencyResult = useMemo(() => {
    return evaluateScoreAgainstFrequency(currentBoard, activeScoreNs);
  }, [currentBoard, activeScoreNs]);

  // Gemiddelde matchpoint score over alle reeds gespeelde/ingevoerde borden
  const totalStats = useMemo(() => {
    const scores = Object.keys(userScores).map(Number);
    if (scores.length === 0) {
      const defaultEvaluations = tournament.boards.map((b) =>
        evaluateScoreAgainstFrequency(b, b.scoreNs ?? 0)
      );
      const avg =
        defaultEvaluations.reduce((acc, r) => acc + r.matchpointPctNs, 0) /
        (defaultEvaluations.length || 1);
      return {
        completedCount: 0,
        averagePct: Math.round(avg * 10) / 10,
      };
    }

    let sumPct = 0;
    for (const b of tournament.boards) {
      const score = userScores[b.boardNumber] ?? b.scoreNs ?? 0;
      const res = evaluateScoreAgainstFrequency(b, score);
      sumPct += res.matchpointPctNs;
    }
    const avg = sumPct / (tournament.boards.length || 1);

    return {
      completedCount: scores.length,
      averagePct: Math.round(avg * 10) / 10,
    };
  }, [userScores, tournament]);

  const handleScoreChange = (newScore: number) => {
    setUserScores((prev) => ({
      ...prev,
      [currentBoard.boardNumber]: newScore,
    }));
  };

  const handleResetScore = () => {
    setUserScores((prev) => {
      const copy = { ...prev };
      delete copy[currentBoard.boardNumber];
      return copy;
    });
  };

  return (
    <div data-testid="toernooi-trainingsmodus" className="space-y-6">
      {/* Header & Toernooi Metadata Banner */}
      <div className="p-6 bg-slate-900 border border-slate-800 rounded-2xl text-white shadow-xl flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded text-[11px] font-semibold uppercase tracking-wider bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <Trophy className="w-3.5 h-3.5 text-emerald-400" />
            <span>Historische Toernooimodus</span>
          </div>
          <h2 className="text-xl font-bold tracking-tight text-white">
            {tournament.title}
          </h2>
          <div className="text-xs text-slate-300 flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>
              Evenement: <strong className="text-white">{tournament.event}</strong>
            </span>
            {tournament.date && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  Datum: <strong className="text-white">{tournament.date}</strong>
                </span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span>
              Aantal spellen: <strong className="text-white">{tournament.numBoards}</strong>
            </span>
            {tournament.pairsCount && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  Parenveld: <strong className="text-white">{tournament.pairsCount} paren</strong>
                </span>
              </>
            )}
          </div>
        </div>

        {/* Totaalscore Widget */}
        <div className="flex items-center gap-3">
          <div className="p-3 bg-slate-800 border border-slate-700 rounded-xl text-center space-y-0.5">
            <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider">
              Gemiddelde MP Score
            </span>
            <div className="text-lg font-bold font-mono text-emerald-400">
              {totalStats.averagePct.toFixed(1).replace('.', ',')}%
            </div>
          </div>
        </div>
      </div>

      {/* Bord Selector Grid */}
      <div data-testid="bord-selector-grid" className="p-4 bg-white border border-slate-200 rounded-2xl shadow-xs space-y-3">
        <div className="flex items-center justify-between pb-2 border-b border-slate-100">
          <span className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
            <Layers className="w-4 h-4 text-emerald-700" />
            <span>Selecteer Bord ({tournament.boards.length} beschikbaar)</span>
          </span>
          <span className="text-xs text-slate-500 font-mono">
            Bord {activeBoardIdx + 1} van {tournament.boards.length}
          </span>
        </div>

        <div className="grid grid-cols-5 sm:grid-cols-8 md:grid-cols-10 gap-2">
          {tournament.boards.map((b, idx) => {
            const isSelected = idx === activeBoardIdx;
            const hasUserScore = userScores[b.boardNumber] !== undefined;
            const score = userScores[b.boardNumber] ?? b.scoreNs ?? 0;
            const evalRes = evaluateScoreAgainstFrequency(b, score);

            return (
              <button
                key={b.boardNumber}
                type="button"
                onClick={() => setActiveBoardIdx(idx)}
                className={`p-2 rounded-xl text-center border transition-all cursor-pointer flex flex-col items-center justify-center space-y-0.5 ${
                  isSelected
                    ? 'bg-emerald-700 text-white border-emerald-800 shadow-md ring-2 ring-emerald-500/30 font-bold'
                    : hasUserScore
                    ? 'bg-emerald-50 text-emerald-900 border-emerald-300 hover:bg-emerald-100'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <span className="text-xs font-mono font-bold">Bord {b.boardNumber}</span>
                <span
                  className={`text-[10px] font-mono ${
                    isSelected
                      ? 'text-emerald-100'
                      : evalRes.matchpointPctNs >= 50
                      ? 'text-emerald-700 font-semibold'
                      : 'text-amber-700 font-semibold'
                  }`}
                >
                  {evalRes.matchpointPctNs.toFixed(1).replace('.', ',')}%
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Actief Bord Trainings-Arena */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Kolom 1 & 2: Handverdeling & Score Simulator */}
        <div className="lg:col-span-2 space-y-6">
          {/* Bord Detail Card */}
          <div className="p-5 bg-slate-900 border border-slate-800 rounded-2xl text-white shadow-xl space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-1 bg-emerald-600 font-mono font-bold text-xs rounded-lg text-white">
                  Bord #{currentBoard.boardNumber}
                </span>
                <span className="text-xs text-slate-300">
                  Gever: <strong className="text-white">{currentBoard.dealer}</strong> · Kwetsbaarheid:{' '}
                  <strong className="text-white">{currentBoard.vulnerability}</strong>
                </span>
              </div>

              {currentBoard.contract && (
                <div className="text-xs font-mono font-bold text-emerald-400 bg-emerald-950/80 border border-emerald-500/40 px-3 py-1 rounded-lg">
                  Toernooiuitslag: {currentBoard.contract} door {currentBoard.declarer ?? 'Onbekend'}
                </div>
              )}
            </div>

            {/* 4 Handen Weergave */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
              <div className="md:col-start-2">
                <HandView hand={currentBoard.deal.north} windrichting="Noord" actief={false} />
              </div>
              <div className="md:col-start-1 md:row-start-2">
                <HandView hand={currentBoard.deal.west} windrichting="West" actief={false} />
              </div>
              <div className="md:col-start-2 md:row-start-2 flex justify-center py-2">
                <div className="w-36 p-3 rounded-xl bg-slate-800 border border-slate-700 text-center">
                  <div className="text-[10px] font-mono text-slate-400 uppercase">Board {currentBoard.boardNumber}</div>
                  <div className="text-sm font-bold text-white my-1">{currentBoard.contract ?? 'Vrij spel'}</div>
                  <div className="text-[10px] text-emerald-400 font-mono">Gever: {currentBoard.dealer}</div>
                </div>
              </div>
              <div className="md:col-start-3 md:row-start-2">
                <HandView hand={currentBoard.deal.east} windrichting="Oost" actief={false} />
              </div>
              <div className="md:col-start-2 md:row-start-3">
                <HandView hand={currentBoard.deal.south} windrichting="Zuid" actief={false} />
              </div>
            </div>
          </div>

          {/* Score Simulator & Vergelijker */}
          <div className="p-5 bg-white border border-slate-200 rounded-2xl shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-emerald-700" />
                <h3 className="text-sm font-bold text-slate-900 tracking-tight">
                  Score Vergelijker &amp; Resultaat Input
                </h3>
              </div>
              <button
                type="button"
                onClick={handleResetScore}
                className="text-xs font-semibold text-slate-500 hover:text-slate-800 flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Herstel Toernooiscore</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <span className="text-xs font-semibold text-slate-600 uppercase tracking-wider block">
                  Actuele Score voor dit Bord:
                </span>
                <div className="flex items-center gap-3">
                  <input
                    type="number"
                    value={activeScoreNs}
                    onChange={(e) => handleScoreChange(Number(e.target.value))}
                    className="w-32 px-3 py-2 text-sm font-mono font-bold bg-white border border-slate-300 rounded-lg focus:border-emerald-600 focus:outline-hidden text-slate-900"
                    placeholder="Score NS"
                  />
                  <span className="text-xs text-slate-500 font-mono">
                    pt NS ({activeScoreNs >= 0 ? `+${activeScoreNs}` : activeScoreNs})
                  </span>
                </div>
              </div>

              {/* Matchpoint Resultaat Badge */}
              <div className="p-4 bg-emerald-50/80 border border-emerald-200 rounded-xl flex items-center gap-3">
                <Award className="w-8 h-8 text-emerald-700 shrink-0" />
                <div>
                  <div className="text-base font-bold font-mono text-emerald-950">
                    {freqResult.matchpointPctNs.toFixed(1).replace('.', ',')}% NS
                  </div>
                  <div className="text-xs text-emerald-800 font-medium">
                    {freqResult.rankSummary}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Kolom 3: Frequentiestaat & Educatief Commentaar */}
        <div className="space-y-6">
          {/* Frequentiestaat Tabel Sectie */}
          <div data-testid="frequentiestaat-sectie" className="p-5 bg-white border border-slate-200 rounded-2xl shadow-xs space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900 tracking-tight flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-emerald-700" />
                <span>Officiële Frequentiestaat</span>
              </h3>
              <span className="text-xs text-slate-500 font-mono">
                {currentBoard.frequencies.length} Rijen
              </span>
            </div>

            <div className="border border-slate-200 rounded-xl overflow-hidden bg-white max-h-72 overflow-y-auto">
              <table className="w-full text-center text-xs border-collapse">
                <thead className="sticky top-0 bg-slate-100 border-b border-slate-200 font-semibold text-slate-700">
                  <tr>
                    <th className="py-2 px-2">Freq.</th>
                    <th className="py-2 px-2">Score NS</th>
                    <th className="py-2 px-2">Score EW</th>
                    <th className="py-2 px-2">% NS</th>
                    <th className="py-2 px-2">% EW</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono">
                  {currentBoard.frequencies.map((row, idx) => {
                    const isMatched = freqResult.matchedRow === row || row.scoreNs === activeScoreNs;

                    return (
                      <tr
                        key={idx}
                        onClick={() => handleScoreChange(row.scoreNs)}
                        className={`hover:bg-slate-50 cursor-pointer transition-colors ${
                          isMatched ? 'bg-emerald-100/80 font-bold text-emerald-950' : 'text-slate-800'
                        }`}
                      >
                        <td className="py-1.5 px-2 font-semibold">{row.freq}</td>
                        <td className="py-1.5 px-2 font-bold">{row.scoreNs >= 0 ? `+${row.scoreNs}` : row.scoreNs}</td>
                        <td className="py-1.5 px-2 text-slate-600">{row.scoreEw >= 0 ? `+${row.scoreEw}` : row.scoreEw}</td>
                        <td className="py-1.5 px-2 text-emerald-700 font-bold">{row.pctNs.toFixed(1).replace('.', ',')}%</td>
                        <td className="py-1.5 px-2 text-slate-600">{row.pctEw.toFixed(1).replace('.', ',')}%</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Educatief Commentaar Sectie */}
          <div data-testid="educatief-commentaar-sectie" className="p-5 bg-white border border-slate-200 rounded-2xl shadow-xs space-y-3">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
              <BookOpen className="w-4 h-4 text-emerald-700" />
              <h3 className="text-sm font-bold text-slate-900 tracking-tight">
                Educatief Commentaar &amp; Tips
              </h3>
            </div>

            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3 text-xs text-slate-700 leading-relaxed font-sans whitespace-pre-line">
              {currentBoard.commentNl}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
