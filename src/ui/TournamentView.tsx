import { useState, useMemo, useRef, type ReactElement, type ChangeEvent } from 'react';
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
  FileUp,
  FileText,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import { TournamentTraining } from './components/TournamentTraining';
import {
  analyseerEnParseImportBestand,
  createHistoricalTournamentFromPbn,
  type HistoricalBoard,
  type HistoricalTournament,
} from '../engine/tournament/historicalTournament';
import {
  parseRrsTournament,
} from '../engine/rrsParser';
import { decodeDlmBytes } from '../engine/dlm';
import {
  haalVoorbeeldToernooi,
  downloadVoorbeeldBestand,
} from '../data/examplesRegistry';
import {
  converteerStandaardBewegingNaarLoopschema,
  genereerPaarLoopbriefje,
  parseLoopschema,
  exporteerLoopschemaNaarJson,
  exporteerLoopschemaNaarNbbTekst,
  type LoopschemaData,
} from '../utils/importers/loopschemaImporter';
import type { RollingTournamentStanding } from '../engine/tournament/rollingScore';

export function bepaalActiefToernooi({
  propTournament,
  loadedTournament,
  closedPropTournamentId,
}: {
  propTournament?: HistoricalTournament;
  loadedTournament: HistoricalTournament | null;
  closedPropTournamentId: string | null;
}): HistoricalTournament | null {
  if (loadedTournament) {
    return loadedTournament;
  }
  if (propTournament && propTournament.id !== closedPropTournamentId) {
    return propTournament;
  }
  return null;
}

export interface TournamentViewProps {
  tournament?: HistoricalTournament;
  initialBoardCount?: number;
  initialSubTab?: 'training' | 'simulator';
  importedLoopschema?: LoopschemaData | null;
  initialSelectedPaar?: number;
  onImportLoopschema?: (schema: LoopschemaData) => void;
  onLoadTournament?: (tournament: HistoricalTournament) => void;
  onCloseTournament?: () => void;
  onOpenAtGameTable?: (board: HistoricalBoard, boardIndex?: number) => void;
  onOpenAtBoardTable?: (board: HistoricalBoard, boardIndex?: number) => void;
  onReplayBoardInAnalysetafel?: (board: HistoricalBoard, boardIndex?: number) => void;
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
  onLoadTournament,
  onCloseTournament,
  onOpenAtGameTable,
  onOpenAtBoardTable,
  onReplayBoardInAnalysetafel,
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

  const [loadedTournament, setLoadedTournament] = useState<HistoricalTournament | null>(null);
  const [closedPropTournamentId, setClosedPropTournamentId] = useState<string | null>(null);
  const [importFout, setImportFout] = useState<string | null>(null);
  const bestandInputRef = useRef<HTMLInputElement | null>(null);
  const activeTournament = bepaalActiefToernooi({
    propTournament: tournament,
    loadedTournament,
    closedPropTournamentId,
  });

  const [rrsBevestiging, setRrsBevestiging] = useState<{
    titel: string;
    numBoards: number;
    tellingLabel: string;
  } | null>(null);

  const rrsFileInputRef = useRef<HTMLInputElement>(null);

  const handleSluitToernooi = () => {
    setLoadedTournament(null);
    if (tournament) {
      setClosedPropTournamentId(tournament.id);
    }
    setImportFout(null);
    setRrsBevestiging(null);
    onCloseTournament?.();
  };

  const handleLaadVoorbeeldToernooi = (type: 'paren' | 'viertallen' = 'paren') => {
    setImportFout(null);
    try {
      const voorbeeld = haalVoorbeeldToernooi(type);
      if (!voorbeeld) {
        throw new Error(`Voorbeeldtoernooi voor '${type}' niet gevonden.`);
      }
      const parsed = createHistoricalTournamentFromPbn(voorbeeld.pbnRaw, voorbeeld.id);
      setClosedPropTournamentId(null);
      setLoadedTournament(parsed);
      onLoadTournament?.(parsed);
    } catch (err) {
      setImportFout(
        err instanceof Error ? err.message : 'Voorbeeldtoernooi kon niet worden geladen.'
      );
    }
  };

  const handleRrsBestandSelectie = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportFout(null);
    try {
      const buffer = await file.arrayBuffer();
      const parsed = parseRrsTournament(buffer, {
        id: `rrs-${Date.now()}`,
        title: file.name.replace(/\.[^/.]+$/, ''),
      });
      setClosedPropTournamentId(null);
      setRrsBevestiging({
        titel: parsed.title,
        numBoards: parsed.boards.length,
        tellingLabel: parsed.scoringType === 'imp' ? 'Viertallen IMP' : 'Paren (Matchpoints)',
      });
      setLoadedTournament(parsed);
      onLoadTournament?.(parsed);
    } catch (err) {
      setImportFout(
        err instanceof Error ? err.message : 'Het gekozen .rrs-bestand kon niet worden ingelezen.'
      );
    }
  };

  const handleBestandSelectie = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportFout(null);
    try {
      if (file.name.toLowerCase().endsWith('.rrs')) {
        const buffer = await file.arrayBuffer();
        const parsed = parseRrsTournament(buffer, {
          id: `rrs-${Date.now()}`,
          title: file.name.replace(/\.[^/.]+$/, ''),
        });
        setClosedPropTournamentId(null);
        setRrsBevestiging({
          titel: parsed.title,
          numBoards: parsed.boards.length,
          tellingLabel: parsed.scoringType === 'imp' ? 'Viertallen IMP' : 'Paren (Matchpoints)',
        });
        setLoadedTournament(parsed);
        onLoadTournament?.(parsed);
      } else {
        const tekst =
          typeof file.arrayBuffer === 'function'
            ? decodeDlmBytes(await file.arrayBuffer())
            : await file.text();
        const res = analyseerEnParseImportBestand(tekst, { bestandsnaam: file.name });
        setClosedPropTournamentId(null);
        setLoadedTournament(res.tournament);
        onLoadTournament?.(res.tournament);
      }
    } catch (err) {
      setImportFout(
        err instanceof Error ? err.message : 'Het gekozen toernooibestand kon niet worden ingelezen.'
      );
    }
  };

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
      <div className="flex border-b border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 rounded-xl p-1.5 shadow-xs gap-2">
        <button
          type="button"
          onClick={() => setActiveSubTab('training')}
          className={`flex-1 py-2.5 px-4 text-xs font-bold uppercase tracking-wider rounded-lg cursor-pointer transition-colors flex items-center justify-center gap-2 ${
            activeSubTab === 'training'
              ? 'bg-emerald-700 text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800'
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
              : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800'
          }`}
        >
          <Sliders className="w-4 h-4" />
          <span>Parencompetitie Simulator &amp; Loopschema&apos;s</span>
        </button>
      </div>

      {activeSubTab === 'training' ? (
        <div className="space-y-4">
          {rrsBevestiging && (
            <div
              data-testid="rrs-import-bevestiging"
              className="p-3.5 bg-purple-50 dark:bg-purple-950/70 border border-purple-200 dark:border-purple-800 rounded-2xl text-xs text-purple-900 dark:text-purple-200 flex items-center justify-between gap-3 shadow-xs"
            >
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-purple-600 dark:text-purple-400 shrink-0" />
                <span>
                  Toernooi succesvol geladen: <strong>{rrsBevestiging.titel}</strong> ({rrsBevestiging.numBoards} spellen) · Telling: <strong className="px-1.5 py-0.5 rounded bg-purple-200/60 dark:bg-purple-900/60">{rrsBevestiging.tellingLabel}</strong>
                </span>
              </div>
              <button
                type="button"
                onClick={() => setRrsBevestiging(null)}
                className="text-purple-500 hover:text-purple-700 dark:hover:text-purple-300 font-bold px-2 py-0.5 cursor-pointer text-sm"
                title="Sluit melding"
              >
                ✕
              </button>
            </div>
          )}

          {activeTournament ? (
            <TournamentTraining
              key={activeTournament.id}
              tournament={activeTournament}
              initialBoardCount={initialBoardCount}
              onOpenAtGameTable={onOpenAtGameTable ?? onOpenAtBoardTable}
              onOpenAtBoardTable={onOpenAtBoardTable}
              onReplayBoardInAnalysetafel={onReplayBoardInAnalysetafel}
              onCloseTournament={handleSluitToernooi}
              standing={standing}
              onStandingChange={onStandingChange}
              activeBoardIndex={activeBoardIndex}
              onActiveBoardChange={onActiveBoardChange}
            />
          ) : (
            <div
              data-testid="toernooi-lege-staat"
              className="p-8 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs text-center space-y-6"
            >
              <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center text-emerald-700 dark:text-emerald-400">
                <Trophy className="w-7 h-7" />
              </div>
              <div className="space-y-2 max-w-lg mx-auto">
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  Geen actief toernooi geladen
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Start een nieuw toernooi door een lokaal .rrs-bestand te laden, een ander toernooibestand (.pbn, .lin) te selecteren,
                  een kant-en-klaar voorbeeldtoernooi te openen, of een loopschema te maken in de simulator.
                </p>
              </div>

              {importFout && (
                <div className="max-w-md mx-auto p-3 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 rounded-xl text-xs text-red-800 dark:text-red-200 flex items-center justify-center gap-2">
                  <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
                  <span>{importFout}</span>
                </div>
              )}

              <input
                ref={rrsFileInputRef}
                type="file"
                accept=".rrs,.txt"
                data-testid="rrs-file-input"
                onChange={handleRrsBestandSelectie}
                className="hidden"
              />

              <input
                ref={bestandInputRef}
                type="file"
                accept=".pbn,.lin,.rrs,.dlm,.txt"
                onChange={handleBestandSelectie}
                className="hidden"
              />

              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  data-testid="btn-laad-rrs-bestand"
                  onClick={() => rrsFileInputRef.current?.click()}
                  className="px-4 py-2.5 bg-purple-700 hover:bg-purple-600 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-2 shadow-xs"
                  title="Laad een lokaal .rrs bestand van schijf (automatische UTF-8/Windows-1252 herkenning)"
                >
                  <FileText className="w-4 h-4" />
                  <span>Laad .rrs-bestand van schijf</span>
                </button>

                <button
                  type="button"
                  data-testid="btn-laad-toernooibestand"
                  onClick={() => bestandInputRef.current?.click()}
                  className="px-4 py-2.5 bg-emerald-700 hover:bg-emerald-600 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-2 shadow-xs"
                >
                  <FileUp className="w-4 h-4" />
                  <span>Toernooibestand laden (.pbn / .lin / .rrs / .dlm)</span>
                </button>

              <div className="inline-flex items-center rounded-xl shadow-xs overflow-hidden border border-slate-900 dark:border-slate-700">
                <button
                  type="button"
                  data-testid="btn-laad-voorbeeldtoernooi"
                  onClick={() => handleLaadVoorbeeldToernooi('paren')}
                  className="px-4 py-2.5 bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 dark:hover:bg-slate-600 text-white text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-2"
                >
                  <Sparkles className="w-4 h-4 text-amber-400" />
                  <span>Voorbeeldtoernooi laden (Paren)</span>
                </button>
                <button
                  type="button"
                  data-testid="btn-download-voorbeeld-paren"
                  onClick={() => {
                    const ex = haalVoorbeeldToernooi('paren');
                    if (ex) downloadVoorbeeldBestand(ex.pbnRaw, ex.bestandsnaam, 'text/plain;charset=utf-8');
                  }}
                  title="Download voorbeeld-paren-clubavond.pbn"
                  className="px-2.5 py-2.5 bg-slate-800 dark:bg-slate-800 hover:bg-slate-700 dark:hover:bg-slate-600 text-slate-300 border-l border-slate-700 text-xs transition-colors cursor-pointer flex items-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span className="text-[10px] hidden sm:inline">PBN</span>
                </button>
              </div>

              <div className="inline-flex items-center rounded-xl shadow-xs overflow-hidden border border-slate-300 dark:border-slate-600">
                <button
                  type="button"
                  data-testid="btn-laad-voorbeeld-viertallen"
                  onClick={() => handleLaadVoorbeeldToernooi('viertallen')}
                  className="px-4 py-2.5 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-2"
                >
                  <Layers className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                  <span>Voorbeeld Viertallen (IMP)</span>
                </button>
                <button
                  type="button"
                  data-testid="btn-download-voorbeeld-viertallen"
                  onClick={() => {
                    const ex = haalVoorbeeldToernooi('viertallen');
                    if (ex) downloadVoorbeeldBestand(ex.pbnRaw, ex.bestandsnaam, 'text/plain;charset=utf-8');
                  }}
                  title="Download voorbeeld-viertallen-imp.pbn"
                  className="px-2.5 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border-l border-slate-300 dark:border-slate-600 text-xs transition-colors cursor-pointer flex items-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span className="text-[10px] hidden sm:inline">PBN</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setActiveSubTab('simulator')}
                className="px-4 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-2"
              >
                <Sliders className="w-4 h-4" />
                <span>Naar Loopschema Simulator</span>
              </button>
            </div>
          </div>
        )}
        </div>
      ) : (
        <div className="space-y-6">
          {/* Header & Schermtitel */}
          <div className="p-4 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Sliders className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                <span>
                  {bewegingType === 'geimporteerd' && actiefGeimporteerdSchema
                    ? `Geïmporteerd Loopschema: ${actiefGeimporteerdSchema.naam}`
                    : "Parencompetitie Simulator (Howell, Mitchell & Multiplex NBB '93)"}
                </span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Simuleer clubavonden en toernooien met officiële loopschema&apos;s, NBB/JSON-import en persoonlijke paar-loopbriefjes.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Spellen / groep:
              </span>
              <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-50 dark:bg-slate-800">
                {[2, 3, 4, 5].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSpellenPerGroep(s)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      spellenPerGroep === s
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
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
            className="p-4 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Bewegingsschema:
                </span>
                <div className="inline-flex flex-wrap rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-50 dark:bg-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      setBewegingType('howell');
                      setAantalTafels(3);
                    }}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      bewegingType === 'howell'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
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
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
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
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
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
                          : 'text-emerald-700 dark:text-emerald-400 hover:text-emerald-900 dark:hover:text-emerald-300'
                      }`}
                    >
                      {actiefGeimporteerdSchema.naam}
                    </button>
                  )}
                </div>
              </div>

              {bewegingType !== 'geimporteerd' && (
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Aantal tafels:
                  </span>
                  <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-50 dark:bg-slate-800">
                    {(bewegingType === 'multiplex-nbb-93' ? [4, 5, 6, 7, 8] : [3, 4]).map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setAantalTafels(n)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                          aantalTafels === n
                            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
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
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-950 transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Loopschema Importeren (NBB / JSON)</span>
                </button>
              </div>
            </div>

            {toonLoopschemaInvoer && (
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-3">
                {loopschemaFout && (
                  <div className="p-2.5 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 rounded-lg text-xs text-red-800 dark:text-red-200 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
                    <span>{loopschemaFout}</span>
                  </div>
                )}
                <textarea
                  data-testid="loopschema-invoer-textarea"
                  value={loopschemaTekst}
                  onChange={(e) => setLoopschemaTekst(e.target.value)}
                  placeholder="Plak hier een NBB-rekenprogramma loopschema of JSON-loopschema..."
                  className="w-full h-32 p-3 text-xs font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg focus:border-emerald-600 focus:outline-hidden"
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
            className="p-5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Loopbriefje voor Paar {selectedPaar}
                  {actiefLoopschema.lijn ? ` (Lijn ${actiefLoopschema.lijn})` : ''}
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 mr-1">Kies jouw paar:</span>
                {Array.from({ length: actiefLoopschema.aantalParen }, (_, i) => i + 1).map((pNr) => (
                  <button
                    key={pNr}
                    type="button"
                    data-testid={`select-paar-${pNr}`}
                    onClick={() => setSelectedPaar(pNr)}
                    className={`px-2.5 py-1 text-xs font-mono font-semibold rounded-md transition-colors cursor-pointer ${
                      selectedPaar === pNr
                        ? 'bg-emerald-700 text-white shadow-xs'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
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
                  className="p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/70 flex flex-col justify-between gap-1"
                >
                  <div className="flex items-center justify-between font-semibold text-slate-800 dark:text-slate-100">
                    <span>Ronde {regel.rondeNummer}</span>
                    <span className="font-mono text-emerald-700 dark:text-emerald-400">
                      {regel.tafelNummer !== null ? `Tafel ${regel.tafelNummer} (${regel.richting})` : 'Stilzit'}
                    </span>
                  </div>
                  <div className="text-slate-600 dark:text-slate-300 font-mono">
                    {regel.tegenstanderPaar !== null
                      ? `${regel.richting} tegen Paar ${regel.tegenstanderPaar}`
                      : 'Geen tegenstander (stilzitronde)'}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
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
            <div className="p-5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2 text-slate-900 dark:text-slate-100 font-semibold text-sm">
                  <Layers className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Tafelschema (WBF Law 80)</span>
                </div>
                <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                  {schema.length} ronden · {schema[0]?.tafels.length} tafels
                </span>
              </div>

              <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
                {schema.map((ronde) => (
                  <div
                    key={ronde.rondeNummer}
                    className="p-3 rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/50 space-y-2 text-xs"
                  >
                    <div className="font-semibold text-slate-800 dark:text-slate-100">
                      Ronde {ronde.rondeNummer}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {ronde.tafels.map((t) => (
                        <div
                          key={t.tafelNummer}
                          className="p-2 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-between"
                        >
                          <span className="font-medium text-slate-700 dark:text-slate-200">
                            Tafel {t.tafelNummer}:
                          </span>
                          <span className="font-mono text-slate-600 dark:text-slate-300">
                            {t.isDoorgeeftafel ? (
                              <span className="text-amber-600 dark:text-amber-400 font-semibold">Doorgeeftafel (geen spel)</span>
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
            <div className="p-5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2 text-slate-900 dark:text-slate-100 font-semibold text-sm">
                  <Trophy className="w-4 h-4 text-amber-500" />
                  <span>Eindstand &amp; Percentages (Law 78A)</span>
                </div>
                <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                  {eindstand.length} deelnemers
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 font-medium">
                      <th className="py-2 px-2">Rang</th>
                      <th className="py-2 px-2">Paar</th>
                      <th className="py-2 px-2 text-right">Behaalde MP</th>
                      <th className="py-2 px-2 text-right">Max MP</th>
                      <th className="py-2 px-2 text-right font-semibold">Percentage</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono text-slate-800 dark:text-slate-200">
                    {eindstand.map((stand) => (
                      <tr
                        key={stand.paarNummer}
                        className={`hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors ${
                          stand.ranglijstPositie === 1 ? 'bg-amber-50/40 dark:bg-amber-950/30 font-semibold' : ''
                        }`}
                      >
                        <td className="py-2 px-2">
                          <span
                            className={`inline-flex items-center justify-center w-5 h-5 rounded text-[11px] ${
                              stand.ranglijstPositie === 1
                                ? 'bg-amber-400 text-slate-900 font-bold'
                                : 'text-slate-600 dark:text-slate-400'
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
                        <td className="py-2 px-2 text-right font-bold text-slate-900 dark:text-slate-100">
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
