import { useState, useMemo, type ReactElement } from 'react';
import type { SpelState } from '../../types/pbn';
import {
  analyseerEnParseImportBestand,
  type GeimporteerdBestandResultaat,
  type HistoricalTournament,
} from '../../engine/tournament/historicalTournament';
import { decodeDlmBytes } from '../../engine/dlm';
import {
  isLoopschemaBestand,
  parseLoopschema,
  type LoopschemaData,
} from '../../utils/importers/loopschemaImporter';
import {
  Upload,
  X,
  FileText,
  AlertCircle,
  FolderInput,
  Sparkles,
  Trophy,
  PlayCircle,
  CheckCircle2,
  Layers,
} from 'lucide-react';

export interface PbnModalProps {
  isOpen: boolean;
  onClose: () => void;
  huidigeSpelState?: SpelState;
  initieleImportTekst?: string;
  initieleBestandsnaam?: string;
  onImporteerSpelState: (state: SpelState, alleStates?: SpelState[]) => void;
  onImporteerToernooi?: (tournament: HistoricalTournament) => void;
  onImporteerLoopschema?: (schema: LoopschemaData) => void;
}

export type BestandsFormaat = 'auto' | 'pbn' | 'lin' | 'dlm' | 'rrs' | 'loopschema';

export interface ImportRoutingResultaat {
  actie: 'direct-speeltafel' | 'toon-keuzescherm' | 'open-loopschema';
  analyse?: GeimporteerdBestandResultaat;
  loopschema?: LoopschemaData;
  kiesToernooischerm: () => void;
  kiesSpeeltafel: () => void;
}

/**
 * Pure routeringsfunctie voor het inlezen van een bridgebestand of loopschema:
 * - Loopschema (.json / NBB-rekenprogramma): routeert naar het bewegingsschema in het Toernooischerm.
 * - Scenario 1 (heeftResultaten === false): laadt direct naar de speeltafel.
 * - Scenario 2 (heeftResultaten === true): biedt de keuze tussen Toernooischerm en Speeltafel.
 */
export function routeerImportBestand(
  tekst: string,
  opties: {
    formaat?: BestandsFormaat;
    bestandsnaam?: string;
    onImporteerSpelState: (state: SpelState, alleStates?: SpelState[]) => void;
    onImporteerToernooi?: (tournament: HistoricalTournament) => void;
    onImporteerLoopschema?: (schema: LoopschemaData) => void;
  }
): ImportRoutingResultaat {
  const gekozenFormaat = opties.formaat ?? 'auto';
  if (
    gekozenFormaat === 'loopschema' ||
    (gekozenFormaat === 'auto' && isLoopschemaBestand(tekst))
  ) {
    const loopschema = parseLoopschema(tekst);
    opties.onImporteerLoopschema?.(loopschema);
    return {
      actie: 'open-loopschema',
      loopschema,
      kiesToernooischerm: () => opties.onImporteerLoopschema?.(loopschema),
      kiesSpeeltafel: () => {},
    };
  }

  const analyse = analyseerEnParseImportBestand(tekst, {
    formaat: gekozenFormaat,
    bestandsnaam: opties.bestandsnaam,
  });

  const kiesToernooischerm = () => {
    if (opties.onImporteerToernooi) {
      opties.onImporteerToernooi(analyse.tournament);
    } else {
      opties.onImporteerSpelState(analyse.eersteSpelState, analyse.alleSpelStates);
    }
  };

  const kiesSpeeltafel = () => {
    opties.onImporteerSpelState(analyse.eersteSpelState, analyse.alleSpelStates);
  };

  if (!analyse.heeftResultaten) {
    kiesSpeeltafel();
    return {
      actie: 'direct-speeltafel',
      analyse,
      kiesToernooischerm,
      kiesSpeeltafel,
    };
  }

  return {
    actie: 'toon-keuzescherm',
    analyse,
    kiesToernooischerm,
    kiesSpeeltafel,
  };
}

export function PbnModal({
  isOpen,
  onClose,
  initieleImportTekst = '',
  initieleBestandsnaam,
  onImporteerSpelState,
  onImporteerToernooi,
  onImporteerLoopschema,
}: PbnModalProps): ReactElement | null {
  const [actiefFormaat, setActiefFormaat] = useState<BestandsFormaat>('auto');
  const [importTekst, setImportTekst] = useState<string>(initieleImportTekst);
  const [bestandsnaam, setBestandsnaam] = useState<string | undefined>(initieleBestandsnaam);
  const [foutmelding, setFoutmelding] = useState<string | null>(null);

  const gedetecteerdLoopschema = useMemo<LoopschemaData | null>(() => {
    if (!importTekst || importTekst.trim().length === 0) return null;
    if (
      actiefFormaat !== 'loopschema' &&
      !(actiefFormaat === 'auto' && isLoopschemaBestand(importTekst))
    ) {
      return null;
    }
    try {
      return parseLoopschema(importTekst);
    } catch {
      return null;
    }
  }, [importTekst, actiefFormaat]);

  const geanalyseerd = useMemo<GeimporteerdBestandResultaat | null>(() => {
    if (!importTekst || importTekst.trim().length === 0 || gedetecteerdLoopschema) {
      return null;
    }
    if (actiefFormaat === 'loopschema') return null;
    try {
      return analyseerEnParseImportBestand(importTekst, {
        formaat: actiefFormaat,
        bestandsnaam,
      });
    } catch {
      return null;
    }
  }, [importTekst, actiefFormaat, bestandsnaam, gedetecteerdLoopschema]);

  if (!isOpen) {
    return null;
  }

  const handleOpenLoopschema = () => {
    setFoutmelding(null);
    try {
      const schema = gedetecteerdLoopschema ?? parseLoopschema(importTekst);
      onImporteerLoopschema?.(schema);
      onClose();
    } catch (err) {
      setFoutmelding(
        err instanceof Error ? err.message : 'Fout bij het inlezen van het loopschema.'
      );
    }
  };

  const handleOpenInToernooischerm = () => {
    setFoutmelding(null);
    if (!importTekst || importTekst.trim().length === 0) {
      setFoutmelding('Voer a.u.b. een bestand in of plak tekst in het invoerveld.');
      return;
    }

    try {
      if (gedetecteerdLoopschema || actiefFormaat === 'loopschema') {
        handleOpenLoopschema();
        return;
      }
      const analyse =
        geanalyseerd ??
        analyseerEnParseImportBestand(importTekst, {
          formaat: actiefFormaat,
          bestandsnaam,
        });
      if (onImporteerToernooi) {
        onImporteerToernooi(analyse.tournament);
      } else {
        onImporteerSpelState(analyse.eersteSpelState, analyse.alleSpelStates);
      }
      onClose();
    } catch (err) {
      setFoutmelding(
        err instanceof Error ? err.message : 'Fout bij het importeren van het toernooi.'
      );
    }
  };

  const handleSpeelAanSpeeltafel = (overrideTekst?: string, overrideNaam?: string) => {
    setFoutmelding(null);
    const tekst = overrideTekst ?? importTekst;
    if (!tekst || tekst.trim().length === 0) {
      setFoutmelding('Voer a.u.b. een bestand in of plak tekst in het invoerveld.');
      return;
    }

    try {
      if (
        actiefFormaat === 'loopschema' ||
        (actiefFormaat === 'auto' && isLoopschemaBestand(tekst))
      ) {
        const schema = parseLoopschema(tekst);
        onImporteerLoopschema?.(schema);
        onClose();
        return;
      }
      const analyse =
        overrideTekst === undefined && geanalyseerd
          ? geanalyseerd
          : analyseerEnParseImportBestand(tekst, {
              formaat: actiefFormaat,
              bestandsnaam: overrideNaam ?? bestandsnaam,
            });
      onImporteerSpelState(analyse.eersteSpelState, analyse.alleSpelStates);
      onClose();
    } catch (err) {
      setFoutmelding(
        err instanceof Error ? err.message : 'Fout bij het importeren van het bestand.'
      );
    }
  };

  const handleBestandUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const bestand = e.target.files?.[0];
    if (!bestand) return;

    const extensie = bestand.name.split('.').pop()?.toLowerCase();
    let gedetecteerdFormaat: BestandsFormaat = 'auto';
    if (extensie === 'rrs') gedetecteerdFormaat = 'rrs';
    else if (extensie === 'lin') gedetecteerdFormaat = 'lin';
    else if (extensie === 'dlm') gedetecteerdFormaat = 'dlm';
    else if (extensie === 'pbn') gedetecteerdFormaat = 'pbn';
    else if (extensie === 'json') gedetecteerdFormaat = 'loopschema';

    setActiefFormaat(gedetecteerdFormaat);
    setBestandsnaam(bestand.name);
    setFoutmelding(null);

    const lezer = new FileReader();
    lezer.onload = (event) => {
      const rawResult = event.target?.result;
      if (!rawResult) return;
      const inhoud =
        typeof rawResult === 'string'
          ? rawResult
          : decodeDlmBytes(rawResult);
      if (!inhoud) return;
      setImportTekst(inhoud);
      try {
        const resultaat = routeerImportBestand(inhoud, {
          formaat: gedetecteerdFormaat,
          bestandsnaam: bestand.name,
          onImporteerSpelState,
          onImporteerToernooi,
          onImporteerLoopschema,
        });
        if (resultaat.actie === 'direct-speeltafel' || resultaat.actie === 'open-loopschema') {
          onClose();
        }
      } catch (err) {
        setFoutmelding(
          err instanceof Error ? err.message : 'Fout bij het inlezen van het bestand.'
        );
      }
    };
    if (typeof lezer.readAsArrayBuffer === 'function') {
      lezer.readAsArrayBuffer(bestand);
    } else {
      lezer.readAsText(bestand);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pbn-modal-title"
    >
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-2xl w-full overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/60">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 rounded-lg">
              <FolderInput className="w-5 h-5" />
            </div>
            <div>
              <h2 id="pbn-modal-title" className="text-base font-bold text-slate-900 dark:text-slate-100">
                Bestandsuitlezer &amp; ImportHub
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Universele import van bridge-bestanden (PBN, LIN, DLM, RRS)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Sluit venster"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Formaten Selector Tabs (Auto, PBN, LIN, DLM, RRS) */}
        <div className="flex border-b border-slate-200 dark:border-slate-800 px-6 bg-slate-50/30 dark:bg-slate-950/40 gap-2 pt-2 overflow-x-auto">
          <button
            type="button"
            onClick={() => {
              setActiefFormaat('auto');
              setFoutmelding(null);
            }}
            className={`py-2.5 px-3 text-xs font-bold uppercase tracking-wider border-b-2 cursor-pointer transition-colors flex items-center gap-1.5 whitespace-nowrap ${
              actiefFormaat === 'auto'
                ? 'border-emerald-700 dark:border-emerald-500 text-slate-900 dark:text-slate-100 font-bold'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Auto Detectie</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiefFormaat('pbn');
              setFoutmelding(null);
            }}
            className={`py-2.5 px-3 text-xs font-bold uppercase tracking-wider border-b-2 cursor-pointer transition-colors flex items-center gap-1.5 whitespace-nowrap ${
              actiefFormaat === 'pbn'
                ? 'border-emerald-700 dark:border-emerald-500 text-slate-900 dark:text-slate-100 font-bold'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
            }`}
          >
            <FileText className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>PBN</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiefFormaat('lin');
              setFoutmelding(null);
            }}
            className={`py-2.5 px-3 text-xs font-bold uppercase tracking-wider border-b-2 cursor-pointer transition-colors flex items-center gap-1.5 whitespace-nowrap ${
              actiefFormaat === 'lin'
                ? 'border-emerald-700 dark:border-emerald-500 text-slate-900 dark:text-slate-100 font-bold'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
            }`}
          >
            <span>LIN (BBO)</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiefFormaat('dlm');
              setFoutmelding(null);
            }}
            className={`py-2.5 px-3 text-xs font-bold uppercase tracking-wider border-b-2 cursor-pointer transition-colors flex items-center gap-1.5 whitespace-nowrap ${
              actiefFormaat === 'dlm'
                ? 'border-emerald-700 dark:border-emerald-500 text-slate-900 dark:text-slate-100 font-bold'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
            }`}
          >
            <span>DLM (Dealmaster)</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiefFormaat('rrs');
              setFoutmelding(null);
            }}
            className={`py-2.5 px-3 text-xs font-bold uppercase tracking-wider border-b-2 cursor-pointer transition-colors flex items-center gap-1.5 whitespace-nowrap ${
              actiefFormaat === 'rrs'
                ? 'border-emerald-700 dark:border-emerald-500 text-slate-900 dark:text-slate-100 font-bold'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
            }`}
          >
            <span>RRS (Simultaan)</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiefFormaat('loopschema');
              setFoutmelding(null);
            }}
            className={`py-2.5 px-3 text-xs font-bold uppercase tracking-wider border-b-2 cursor-pointer transition-colors flex items-center gap-1.5 whitespace-nowrap ${
              actiefFormaat === 'loopschema'
                ? 'border-emerald-700 dark:border-emerald-500 text-slate-900 dark:text-slate-100 font-bold'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
            }`}
          >
            <Layers className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Loopschema (NBB/JSON)</span>
          </button>
        </div>

        {/* Inhoud */}
        <div className="p-6 overflow-y-auto flex-1 space-y-4">
          {foutmelding && (
            <div className="p-3 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/70 rounded-xl flex items-start gap-2.5 text-red-800 dark:text-red-200 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-600 dark:text-red-400 mt-0.5" />
              <span>{foutmelding}</span>
            </div>
          )}

          {/* Loopschema gedetecteerd: directe doorklik naar het Toernooischerm */}
          {gedetecteerdLoopschema && (
            <div
              data-testid="import-loopschema-info"
              className="p-4 bg-slate-900 text-white rounded-2xl border border-slate-800 shadow-lg space-y-3"
            >
              <div className="space-y-1">
                <div className="text-[11px] font-mono uppercase tracking-wider text-emerald-400 font-bold">
                  Loopschema Gedetecteerd ({gedetecteerdLoopschema.metadata?.bronFormaat?.toUpperCase() ?? 'SCHEMA'})
                </div>
                <h3 className="text-sm font-bold text-white">{gedetecteerdLoopschema.naam}</h3>
                <div className="text-xs text-slate-300 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono">
                  <span>{gedetecteerdLoopschema.aantalTafels} tafels</span>
                  <span aria-hidden="true">·</span>
                  <span>{gedetecteerdLoopschema.aantalRonden} ronden</span>
                  <span aria-hidden="true">·</span>
                  <span>{gedetecteerdLoopschema.aantalParen} paren</span>
                  <span aria-hidden="true">·</span>
                  <span>{gedetecteerdLoopschema.spellenPerRonde} spellen / ronde</span>
                </div>
              </div>

              <button
                type="button"
                data-testid="open-loopschema-toernooischerm-btn"
                onClick={handleOpenLoopschema}
                className="w-full px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-sm"
              >
                <Layers className="w-4 h-4 text-emerald-200 shrink-0" />
                <span>Open Loopschema in Toernooischerm</span>
              </button>
            </div>
          )}

          {/* Scenario 2: Keuzescherm wanneer het bestand handen én resultaten bevat */}
          {geanalyseerd && geanalyseerd.heeftResultaten && (
            <div
              data-testid="import-keuzescherm"
              className="p-4 bg-slate-900 text-white rounded-2xl border border-slate-800 shadow-lg space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-emerald-400 font-bold">
                    Toernooi- &amp; Uitslagendata Gedetecteerd
                  </div>
                  <h3 className="text-sm font-bold text-white">
                    {geanalyseerd.bestandsnaam ?? geanalyseerd.tournament.title}
                  </h3>
                  <div className="text-xs text-slate-300 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono">
                    <span>Formaat: {geanalyseerd.formaat.toUpperCase()}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {geanalyseerd.aantalSpellen}{' '}
                      {geanalyseerd.aantalSpellen === 1 ? 'spel' : 'spellen'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {geanalyseerd.aantalUitslagen}{' '}
                      {geanalyseerd.aantalUitslagen === 1 ? 'uitslag' : 'uitslagen'}
                    </span>
                  </div>
                </div>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed">
                Dit bestand bevat naast de kaartverdelingen ook gespeelde resultaten. Kies hoe je dit bestand wilt openen:
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  data-testid="keuze-open-toernooischerm-btn"
                  onClick={handleOpenInToernooischerm}
                  className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                >
                  <Trophy className="w-4 h-4 text-amber-300 shrink-0" />
                  <span>Open in Toernooischerm</span>
                </button>

                <button
                  type="button"
                  data-testid="keuze-speel-speeltafel-btn"
                  onClick={() => handleSpeelAanSpeeltafel()}
                  className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <PlayCircle className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Speel aan Speeltafel</span>
                </button>
              </div>
            </div>
          )}

          {/* Scenario 1 bevestiging: Alleen handen gedetecteerd */}
          {geanalyseerd && !geanalyseerd.heeftResultaten && (
            <div
              data-testid="import-alleen-handen-info"
              className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 rounded-xl flex items-center justify-between text-xs text-emerald-950 dark:text-emerald-200"
            >
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>
                  Handenbestand herkend (<strong>{geanalyseerd.formaat.toUpperCase()}</strong> ·{' '}
                  <strong>
                    {geanalyseerd.aantalSpellen}{' '}
                    {geanalyseerd.aantalSpellen === 1 ? 'spel' : 'spellen'}
                  </strong>{' '}
                  zonder uitslagen) — wordt direct als speelserie aan de Speeltafel geladen.
                </span>
              </div>
            </div>
          )}

          <div className="space-y-4">
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Selecteer een bridge-bestand (<code>.pbn</code>, <code>.lin</code>, <code>.dlm</code>, <code>.rrs</code>) of plak de brontekst direct in het invoerveld. Het spel wordt direct ingeladen in MyBridge.
            </p>

            {/* Drag & Drop Upload Zone */}
            <div className="p-5 border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-xl bg-slate-50/50 dark:bg-slate-800/50 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex flex-col items-center justify-center text-center space-y-2">
              <Upload className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
              <label className="cursor-pointer">
                <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-emerald-300">
                  Selecteer een .pbn, .lin, .dlm of .rrs bestand
                </span>
                <input
                  type="file"
                  accept=".pbn,.lin,.rrs,.dlm,.txt"
                  onChange={handleBestandUpload}
                  className="sr-only"
                />
              </label>
              <span className="text-[11px] text-slate-400">
                Ondersteunt PBN 2.1, BBO LIN, Duplimate / Dealmaster Pro DLM en RRS Simultaan bestanden
              </span>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="pbn-paste-area"
                className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center justify-between"
              >
                <span>Plak hier PBN, LIN, DLM of RRS tekst:</span>
                <span className="text-[11px] font-normal text-slate-400 font-mono">
                  Formaat: {actiefFormaat === 'auto' ? 'AUTO DETECT' : actiefFormaat.toUpperCase()}
                </span>
              </label>
              <textarea
                id="pbn-paste-area"
                value={importTekst}
                onChange={(e) => setImportTekst(e.target.value)}
                placeholder="Plak hier PBN, LIN, DLM of RRS tekst..."
                className="w-full h-44 p-3.5 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono text-xs rounded-xl border border-slate-300 dark:border-slate-700 focus:border-emerald-600 focus:bg-white dark:focus:bg-slate-900 focus:outline-hidden resize-none"
              />
            </div>

            <div className="p-3 bg-emerald-50/60 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800/70 rounded-xl flex items-center justify-between text-xs text-emerald-900 dark:text-emerald-200">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>
                  Tip: Export van volledige spellen inclusief slagenverloop vindt nu plaats vanaf de <strong>Kaartentafel</strong>.
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              {geanalyseerd && !geanalyseerd.heeftResultaten && onImporteerToernooi && (
                <button
                  type="button"
                  data-testid="importeer-nieuw-toernooi-btn"
                  onClick={handleOpenInToernooischerm}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-xs font-semibold cursor-pointer shadow-xs transition-colors bg-slate-800 hover:bg-slate-700 text-white"
                >
                  <Trophy className="w-4 h-4 text-amber-300" />
                  <span>Open als Toernooi</span>
                </button>
              )}
              <button
                type="button"
                data-testid="importeer-direct-speeltafel-btn"
                onClick={() => handleSpeelAanSpeeltafel(importTekst)}
                disabled={importTekst.trim().length === 0}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg text-xs font-semibold cursor-pointer shadow-xs transition-colors bg-emerald-700 hover:bg-emerald-800 text-white"
              >
                <Upload className="w-4 h-4" />
                <span>
                  {geanalyseerd && geanalyseerd.aantalSpellen > 1
                    ? `Speel aan Speeltafel (${geanalyseerd.aantalSpellen} spellen)`
                    : 'Importeer en Start Spel'}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
