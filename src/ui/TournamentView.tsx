import { useState, useMemo, type ReactElement } from 'react';
import { genereerMitchellSchema } from '../engine/pair-movements';
import { genereerHowellSchema } from '../engine/howell-movements';
import { genereerMultiplexNbb93Schema } from '../engine/multiplex-nbb93-movements';
import { verwerkParenToernooi } from '../engine/pair-tournament-orchestration';
import type { RondeInvoerUitslag } from '../types/pair-tournament-orchestration';
import { Trophy, Users, Layers, BookOpen, Sliders } from 'lucide-react';
import { TournamentTraining } from './components/TournamentTraining';
import { createHistoricalTournamentFromRrs } from '../engine/tournament/historicalTournament';
import { DEFAULT_RRS_TOURNAMENT_TEXT } from '../engine/tournament/defaultTournamentData';

import type { HistoricalBoard, HistoricalTournament } from '../engine/tournament/historicalTournament';
import type { RollingTournamentStanding } from '../engine/tournament/rollingScore';

export interface TournamentViewProps {
  tournament?: HistoricalTournament;
  initialBoardCount?: number;
  initialSubTab?: 'training' | 'simulator';
  onOpenAtGameTable?: (board: HistoricalBoard, boardIndex?: number) => void;
  onOpenAtBoardTable?: (board: HistoricalBoard, boardIndex?: number) => void;
  standing?: RollingTournamentStanding;
  onStandingChange?: (standing: RollingTournamentStanding) => void;
  activeBoardIndex?: number;
  onActiveBoardChange?: (index: number) => void;
}

export function TournamentView({
  tournament,
  initialBoardCount,
  initialSubTab = 'training',
  onOpenAtGameTable,
  onOpenAtBoardTable,
  standing,
  onStandingChange,
  activeBoardIndex,
  onActiveBoardChange,
}: TournamentViewProps = {}): ReactElement {
  const [activeSubTab, setActiveSubTab] = useState<'training' | 'simulator'>(initialSubTab);
  const [bewegingType, setBewegingType] = useState<'mitchell' | 'howell' | 'multiplex-nbb-93'>('howell');
  const [aantalTafels, setAantalTafels] = useState<number>(3);
  const [spellenPerGroep, setSpellenPerGroep] = useState<number>(4);

  const formatSpelGroepLabel = (
    spelSetNummer: number,
    serieLetter?: 'A' | 'B' | 'C' | 'D' | 'E' | 'F'
  ) => {
    const groepCode = serieLetter || String.fromCharCode(64 + spelSetNummer);
    const startSpel = (spelSetNummer - 1) * spellenPerGroep + 1;
    const eindSpel = spelSetNummer * spellenPerGroep;
    return `Groep ${groepCode} (spellen ${startSpel}–${eindSpel})`;
  };

  // Standaard historisch toernooi laden
  const defaultTournament = useMemo(() => {
    return createHistoricalTournamentFromRrs(DEFAULT_RRS_TOURNAMENT_TEXT, 'simultaan-08', 'Roy René Simultané 08');
  }, []);

  // Gegenereerd bewegingsschema ophalen
  const schema = useMemo(() => {
    if (bewegingType === 'mitchell') return genereerMitchellSchema(aantalTafels);
    if (bewegingType === 'howell') return genereerHowellSchema(aantalTafels);
    return genereerMultiplexNbb93Schema(aantalTafels * 2);
  }, [bewegingType, aantalTafels]);

  // Voorbeeldscores genereren over alle rondes en tafels om de eindstand live te demonstreren
  const uitslagen = useMemo<RondeInvoerUitslag[]>(() => {
    const list: RondeInvoerUitslag[] = [];
    const voorbeeldScores = [420, 140, -50, 400, 110, -100, 450, 170, -110, 150];
    let scoreIdx = 0;

    for (const ronde of schema) {
      for (const tafel of ronde.tafels) {
        if (tafel.isDoorgeeftafel) continue;
        list.push({
          rondeNummer: ronde.rondeNummer,
          tafelNummer: tafel.tafelNummer,
          scoreNs: voorbeeldScores[scoreIdx % voorbeeldScores.length],
        });
        scoreIdx++;
      }
    }
    return list;
  }, [schema]);

  // Bereken de definitieve eindstand via onze end-to-end paren-orkestrator
  const eindstand = useMemo(() => {
    return verwerkParenToernooi({
      bewegingType,
      aantalTafels,
      uitslagenPerRonde: uitslagen,
    });
  }, [bewegingType, aantalTafels, uitslagen]);

  return (
    <div className="space-y-6">
      {/* Sub-tab Navigatie (Historische Trainingsmodus vs Parencompetitie Simulator) */}
      <div className="flex border-b border-slate-200 bg-white rounded-xl p-1.5 shadow-xs gap-2">
        <button
          type="button"
          onClick={() => setActiveSubTab('training')}
          className={`flex-1 py-2.5 px-4 text-xs font-bold uppercase tracking-wider rounded-lg cursor-pointer transition-colors flex items-center justify-center gap-2 ${
            activeSubTab === 'training'
              ? 'bg-emerald-700 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <BookOpen className="w-4 h-4" />
          <span>Historische Toernooien &amp; Frequentiestaten</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('simulator')}
          className={`flex-1 py-2.5 px-4 text-xs font-bold uppercase tracking-wider rounded-lg cursor-pointer transition-colors flex items-center justify-center gap-2 ${
            activeSubTab === 'simulator'
              ? 'bg-emerald-700 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <Sliders className="w-4 h-4" />
          <span>Parencompetitie Simulator (Howell/Mitchell)</span>
        </button>
      </div>

      {activeSubTab === 'training' ? (
        <TournamentTraining
          key={(tournament ?? defaultTournament).id}
          tournament={tournament ?? defaultTournament}
          rawRrsText={!tournament || tournament.sourceFormat === 'rrs' ? DEFAULT_RRS_TOURNAMENT_TEXT : undefined}
          initialBoardCount={initialBoardCount}
          onOpenAtGameTable={onOpenAtGameTable ?? onOpenAtBoardTable}
          onOpenAtBoardTable={onOpenAtBoardTable}
          standing={standing}
          onStandingChange={onStandingChange}
          activeBoardIndex={activeBoardIndex}
          onActiveBoardChange={onActiveBoardChange}
        />
      ) : (
        <div className="space-y-6">
          {/* Header & Schermtitel */}
          <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Sliders className="w-5 h-5 text-emerald-600" />
                <span>Parencompetitie Simulator (Howell, Mitchell &amp; Multiplex NBB '93)</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Simuleer clubavonden en toernooien met officiële loopschema&apos;s en configureerbare spelgroepen.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Spellen / groep:
              </span>
              <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-50">
                {[2, 3, 4, 5].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSpellenPerGroep(s)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      spellenPerGroep === s
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Keuzepaneel voor toernooivorm */}
          <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Bewegingsschema:
              </span>
              <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-50">
                <button
                  type="button"
                  onClick={() => {
                    setBewegingType('howell');
                    setAantalTafels(3);
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    bewegingType === 'howell'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Howell (1 lijn)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBewegingType('mitchell');
                    setAantalTafels(3);
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    bewegingType === 'mitchell'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Mitchell (2 lijnen)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBewegingType('multiplex-nbb-93');
                    setAantalTafels(4);
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    bewegingType === 'multiplex-nbb-93'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Multiplex NBB '93
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Aantal tafels:
              </span>
              <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-50">
                {(bewegingType === 'multiplex-nbb-93' ? [4, 5, 6, 7, 8] : [3, 4]).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setAantalTafels(n)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      aantalTafels === n
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {n} tafels ({n * 2} paren)
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Ronde-indeling / Bewegingsschema */}
            <div className="p-5 bg-white rounded-xl border border-slate-200 shadow-xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2 text-slate-900 font-semibold text-sm">
                  <Layers className="w-4 h-4 text-emerald-600" />
                  <span>Tafelschema (WBF Law 80)</span>
                </div>
                <span className="text-xs text-slate-500 font-mono">
                  {schema.length} ronden · {schema[0]?.tafels.length} tafels
                </span>
              </div>

              <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
                {schema.map((ronde) => (
                  <div
                    key={ronde.rondeNummer}
                    className="p-3 rounded-lg border border-slate-100 bg-slate-50/50 space-y-2 text-xs"
                  >
                    <div className="font-semibold text-slate-800">
                      Ronde {ronde.rondeNummer}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {ronde.tafels.map((t) => (
                        <div
                          key={t.tafelNummer}
                          className="p-2 rounded bg-white border border-slate-200 flex items-center justify-between"
                        >
                          <span className="font-medium text-slate-700">
                            Tafel {t.tafelNummer}:
                          </span>
                          <span className="font-mono text-slate-600">
                            {t.isDoorgeeftafel ? (
                              <span className="text-amber-600 font-semibold">Doorgeeftafel (geen spel)</span>
                            ) : (
                              <>
                                NZ {t.nsPaar} vs OW {t.ewPaar} ({formatSpelGroepLabel(t.spelSetNummer ?? 1, t.serieLetter)})
                              </>
                            )}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* WBF Law 78A Eindstand met Matchpoints & Percentages */}
            <div className="p-5 bg-white rounded-xl border border-slate-200 shadow-xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2 text-slate-900 font-semibold text-sm">
                  <Trophy className="w-4 h-4 text-amber-500" />
                  <span>Eindstand &amp; Percentages (Law 78A)</span>
                </div>
                <span className="text-xs text-slate-500 font-mono">
                  {eindstand.length} deelnemers
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 font-medium">
                      <th className="py-2 px-2">Rang</th>
                      <th className="py-2 px-2">Paar</th>
                      <th className="py-2 px-2 text-right">Behaalde MP</th>
                      <th className="py-2 px-2 text-right">Max MP</th>
                      <th className="py-2 px-2 text-right font-semibold">Percentage</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono">
                    {eindstand.map((stand) => (
                      <tr
                        key={stand.paarNummer}
                        className={`hover:bg-slate-50 transition-colors ${
                          stand.ranglijstPositie === 1 ? 'bg-amber-50/40 font-semibold' : ''
                        }`}
                      >
                        <td className="py-2 px-2">
                          <span
                            className={`inline-flex items-center justify-center w-5 h-5 rounded text-[11px] ${
                              stand.ranglijstPositie === 1
                                ? 'bg-amber-400 text-slate-900 font-bold'
                                : 'text-slate-600'
                            }`}
                          >
                            {stand.ranglijstPositie}
                          </span>
                        </td>
                        <td className="py-2 px-2 font-sans flex items-center gap-1.5">
                          <Users className="w-3.5 h-3.5 text-slate-400" />
                          <span>Paar {stand.paarNummer}</span>
                        </td>
                        <td className="py-2 px-2 text-right">{stand.totaalMatchpoints}</td>
                        <td className="py-2 px-2 text-right text-slate-400">
                          {stand.maxMatchpoints}
                        </td>
                        <td className="py-2 px-2 text-right font-bold text-slate-900">
                          {stand.percentage.toFixed(2)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
