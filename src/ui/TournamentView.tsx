import { useState, useMemo, type ReactElement } from 'react';
import { genereerMitchellSchema } from '../engine/pair-movements';
import { genereerHowellSchema } from '../engine/howell-movements';
import { genereerMultiplexNbb93Schema } from '../engine/multiplex-nbb93-movements';
import { verwerkParenToernooi } from '../engine/pair-tournament-orchestration';
import { berekenParenEindstand } from '../engine/pair-scoring';
import type { SpelResultaat } from '../types/pair-scoring';
import type { RondeInvoerUitslag } from '../types/pair-tournament-orchestration';
import {
  Trophy,
  Users,
  Layers,
  BookOpen,
  Sliders,
  Upload,
  Download,
  AlertCircle,
} from 'lucide-react';
import { TournamentTraining } from './components/TournamentTraining';
import { createHistoricalTournamentFromRrs } from '../engine/tournament/historicalTournament';
import { DEFAULT_RRS_TOURNAMENT_TEXT } from '../engine/tournament/defaultTournamentData';
import {
  converteerStandaardBewegingNaarLoopschema,
  genereerPaarLoopbriefje,
  parseLoopschema,
  exporteerLoopschemaNaarJson,
  exporteerLoopschemaNaarNbbTekst,
  type LoopschemaData,
} from '../utils/importers/loopschemaImporter';

import type { HistoricalBoard, HistoricalTournament } from '../engine/tournament/historicalTournament';
import type { RollingTournamentStanding } from '../engine/tournament/rollingScore';

export interface TournamentViewProps {
  tournament?: HistoricalTournament;
  initialBoardCount?: number;
  initialSubTab?: 'training' | 'simulator';
  importedLoopschema?: LoopschemaData | null;
  initialSelectedPaar?: number;
  onImportLoopschema?: (schema: LoopschemaData) => void;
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
  importedLoopschema = null,
  initialSelectedPaar = 1,
  onImportLoopschema,
  onOpenAtGameTable,
  onOpenAtBoardTable,
  standing,
  onStandingChange,
  activeBoardIndex,
  onActiveBoardChange,
}: TournamentViewProps = {}): ReactElement {
  const [activeSubTab, setActiveSubTab] = useState<'training' | 'simulator'>(
    importedLoopschema ? 'simulator' : initialSubTab
  );
  const [bewegingType, setBewegingType] = useState<
    'mitchell' | 'howell' | 'multiplex-nbb-93' | 'geimporteerd'
  >(importedLoopschema ? 'geimporteerd' : 'howell');
  const [aantalTafels, setAantalTafels] = useState<number>(3);
  const [spellenPerGroep, setSpellenPerGroep] = useState<number>(
    importedLoopschema?.spellenPerRonde ?? 4
  );
  const [customLoopschema, setCustomLoopschema] = useState<LoopschemaData | null>(
    importedLoopschema
  );
  const [selectedPaar, setSelectedPaar] = useState<number>(initialSelectedPaar);
  const [loopschemaTekst, setLoopschemaTekst] = useState<string>('');
  const [loopschemaFout, setLoopschemaFout] = useState<string | null>(null);
  const [toonLoopschemaInvoer, setToonLoopschemaInvoer] = useState<boolean>(false);

  const actiefGeimporteerdSchema = importedLoopschema ?? customLoopschema;

  const formatSpelGroepLabel = (
    spelSetNummer: number,
    serieLetter?: string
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

  // Actief LoopschemaData object (geïmporteerd of geconverteerd standaardschema)
  const actiefLoopschema = useMemo<LoopschemaData>(() => {
    if (bewegingType === 'geimporteerd' && actiefGeimporteerdSchema) {
      return actiefGeimporteerdSchema;
    }
    const stdType = bewegingType === 'geimporteerd' ? 'howell' : bewegingType;
    return converteerStandaardBewegingNaarLoopschema(stdType, aantalTafels, spellenPerGroep);
  }, [bewegingType, actiefGeimporteerdSchema, aantalTafels, spellenPerGroep]);

  // Persoonlijk loopbriefje voor het geselecteerde paar
  const paarLoopbriefje = useMemo(() => {
    return genereerPaarLoopbriefje(actiefLoopschema, selectedPaar);
  }, [actiefLoopschema, selectedPaar]);

  // Gegenereerd bewegingsschema ophalen voor standaard-orkestrator
  const schema = useMemo(() => {
    if (bewegingType === 'geimporteerd' && actiefGeimporteerdSchema) {
      return actiefGeimporteerdSchema.ronden.map((r) => ({
        rondeNummer: r.rondeNummer,
        tafels: r.tafels.map((t) => ({
          tafelNummer: t.tafelNummer,
          nsPaar: t.nsPaar ?? undefined,
          ewPaar: t.ewPaar ?? undefined,
          spelSetNummer: t.spelSetNummer ?? undefined,
          serieLetter: t.serieLetter as 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | undefined,
          spellenLabel: t.spellenLabel,
          isDoorgeeftafel: t.isDoorgeeftafel,
        })),
      }));
    }
    if (bewegingType === 'mitchell') return genereerMitchellSchema(aantalTafels);
    if (bewegingType === 'howell') return genereerHowellSchema(aantalTafels);
    return genereerMultiplexNbb93Schema(aantalTafels * 2);
  }, [bewegingType, actiefGeimporteerdSchema, aantalTafels]);

  // Voorbeeldscores genereren over alle rondes en tafels om de eindstand live te demonstreren
  const uitslagen = useMemo<RondeInvoerUitslag[]>(() => {
    const list: RondeInvoerUitslag[] = [];
    const voorbeeldScores = [420, 140, -50, 400, 110, -100, 450, 170, -110, 150];
    let scoreIdx = 0;

    for (const ronde of schema) {
      for (const tafel of ronde.tafels) {
        if (tafel.isDoorgeeftafel || tafel.nsPaar === undefined || tafel.ewPaar === undefined) {
          continue;
        }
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

  // Bereken de definitieve eindstand via onze end-to-end paren-orkestrator (of rechtstreeks via Law 78A voor aangepaste loopschema's)
  const eindstand = useMemo(() => {
    if (bewegingType === 'geimporteerd' && actiefGeimporteerdSchema) {
      const spelResultaten: SpelResultaat[] = [];
      let scoreIdx = 0;
      const voorbeeldScores = [420, 140, -50, 400, 110, -100, 450, 170, -110, 150];
      for (const ronde of actiefGeimporteerdSchema.ronden) {
        for (const tafel of ronde.tafels) {
          if (
            tafel.isDoorgeeftafel ||
            tafel.nsPaar === null ||
            tafel.ewPaar === null
          ) {
            continue;
          }
          spelResultaten.push({
            spelNummer: tafel.spelSetNummer ?? ronde.rondeNummer,
            tafelNummer: tafel.tafelNummer,
            nsPaar: tafel.nsPaar,
            owPaar:
              actiefGeimporteerdSchema.type === 'mitchell'
                ? actiefGeimporteerdSchema.aantalTafels + tafel.ewPaar
                : tafel.ewPaar,
            scoreNs: voorbeeldScores[scoreIdx % voorbeeldScores.length],
          });
          scoreIdx++;
        }
      }
      return spelResultaten.length > 0 ? berekenParenEindstand(spelResultaten) : [];
    }

    const stdType = bewegingType === 'geimporteerd' ? 'howell' : bewegingType;
    return verwerkParenToernooi({
      bewegingType: stdType,
      aantalTafels,
      uitslagenPerRonde: uitslagen,
    });
  }, [bewegingType, actiefGeimporteerdSchema, aantalTafels, uitslagen]);

  const handleLaadLoopschemaTekst = () => {
    setLoopschemaFout(null);
    try {
      const geparseerd = parseLoopschema(loopschemaTekst);
      setCustomLoopschema(geparseerd);
      setBewegingType('geimporteerd');
      setSpellenPerGroep(geparseerd.spellenPerRonde);
      setSelectedPaar(1);
      setToonLoopschemaInvoer(false);
      onImportLoopschema?.(geparseerd);
    } catch (err) {
      setLoopschemaFout(
        err instanceof Error ? err.message : 'Fout bij het inlezen van het loopschema.'
      );
    }
  };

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
          <span>Parencompetitie Simulator &amp; Loopschema&apos;s</span>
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
                <span>
                  {bewegingType === 'geimporteerd' && actiefGeimporteerdSchema
                    ? `Geïmporteerd Loopschema: ${actiefGeimporteerdSchema.naam}`
                    : "Parencompetitie Simulator (Howell, Mitchell & Multiplex NBB '93)"}
                </span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Simuleer clubavonden en toernooien met officiële loopschema&apos;s, NBB/JSON-import en persoonlijke paar-loopbriefjes.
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

          {/* Keuzepaneel voor toernooivorm + Loopschema-Importer */}
          <div
            data-testid="loopschema-importer-paneel"
            className="p-4 bg-white rounded-xl border border-slate-200 shadow-xs space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Bewegingsschema:
                </span>
                <div className="inline-flex flex-wrap rounded-lg border border-slate-200 p-0.5 bg-slate-50">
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
                    Multiplex NBB &apos;93
                  </button>
                  {actiefGeimporteerdSchema && (
                    <button
                      type="button"
                      data-testid="beweging-geimporteerd-btn"
                      onClick={() => setBewegingType('geimporteerd')}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                        bewegingType === 'geimporteerd'
                          ? 'bg-emerald-700 text-white shadow-xs'
                          : 'text-emerald-700 hover:text-emerald-900'
                      }`}
                    >
                      {actiefGeimporteerdSchema.naam}
                    </button>
                  )}
                </div>
              </div>

              {bewegingType !== 'geimporteerd' && (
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
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  data-testid="toggle-loopschema-import-btn"
                  onClick={() => setToonLoopschemaInvoer((prev) => !prev)}
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Loopschema Importeren (NBB / JSON)</span>
                </button>
              </div>
            </div>

            {toonLoopschemaInvoer && (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                {loopschemaFout && (
                  <div className="p-2.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                    <span>{loopschemaFout}</span>
                  </div>
                )}
                <textarea
                  data-testid="loopschema-invoer-textarea"
                  value={loopschemaTekst}
                  onChange={(e) => setLoopschemaTekst(e.target.value)}
                  placeholder="Plak hier een NBB-rekenprogramma loopschema of JSON-loopschema..."
                  className="w-full h-32 p-3 text-xs font-mono bg-white border border-slate-300 rounded-lg focus:border-emerald-600 focus:outline-hidden"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    data-testid="laad-loopschema-btn"
                    onClick={handleLaadLoopschemaTekst}
                    className="px-3.5 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    Laad Loopschema
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Persoonlijk Loopbriefje per Paar */}
          <div
            data-testid="paar-loopbriefje-sectie"
            className="p-5 bg-white rounded-xl border border-slate-200 shadow-xs space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-emerald-600" />
                <h3 className="text-sm font-bold text-slate-900">
                  Loopbriefje voor Paar {selectedPaar}
                  {actiefLoopschema.lijn ? ` (Lijn ${actiefLoopschema.lijn})` : ''}
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-semibold text-slate-500 mr-1">Kies jouw paar:</span>
                {Array.from({ length: actiefLoopschema.aantalParen }, (_, i) => i + 1).map((pNr) => (
                  <button
                    key={pNr}
                    type="button"
                    data-testid={`select-paar-${pNr}`}
                    onClick={() => setSelectedPaar(pNr)}
                    className={`px-2.5 py-1 text-xs font-mono font-semibold rounded-md transition-colors cursor-pointer ${
                      selectedPaar === pNr
                        ? 'bg-emerald-700 text-white shadow-xs'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    Paar {pNr}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 text-xs">
              {paarLoopbriefje.map((regel) => (
                <div
                  key={regel.rondeNummer}
                  className="p-3 rounded-lg border border-slate-200 bg-slate-50/70 flex flex-col justify-between gap-1"
                >
                  <div className="flex items-center justify-between font-semibold text-slate-800">
                    <span>Ronde {regel.rondeNummer}</span>
                    <span className="font-mono text-emerald-700">
                      {regel.tafelNummer !== null ? `Tafel ${regel.tafelNummer} (${regel.richting})` : 'Stilzit'}
                    </span>
                  </div>
                  <div className="text-slate-600 font-mono">
                    {regel.tegenstanderPaar !== null
                      ? `${regel.richting} tegen Paar ${regel.tegenstanderPaar}`
                      : 'Geen tegenstander (stilzitronde)'}
                  </div>
                  <div className="text-[11px] text-slate-500 font-medium">
                    {regel.spellenLabel}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1 text-[11px] text-slate-400 font-mono">
              <Download className="w-3.5 h-3.5 text-slate-400" />
              <span>
                Exporteerbaar als JSON ({exporteerLoopschemaNaarJson(actiefLoopschema).length} bytes) of NBB-formaat ({exporteerLoopschemaNaarNbbTekst(actiefLoopschema).split('\n').length - 1} regels)
              </span>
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
