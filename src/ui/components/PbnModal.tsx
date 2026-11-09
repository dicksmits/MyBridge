import { useState, useMemo, type ReactElement } from 'react';
import { importeerVanPbn } from '../../engine/pbn';
import type { SpelState } from '../../types/pbn';
import {
  importeerVanRrs,
  importeerVanLin,
  importeerVanDlm,
  detecteerBestandsFormaat,
} from '../../utils/importers';
import {
  createHistoricalTournamentFromPbn,
  createHistoricalTournamentFromRrs,
  type HistoricalTournament,
} from '../../engine/tournament/historicalTournament';
import {
  Upload,
  X,
  FileText,
  AlertCircle,
  FolderInput,
  Sparkles,
  Trophy,
} from 'lucide-react';

export interface PbnModalProps {
  isOpen: boolean;
  onClose: () => void;
  huidigeSpelState?: SpelState;
  onImporteerSpelState: (state: SpelState) => void;
  onImporteerToernooi?: (tournament: HistoricalTournament) => void;
}

export type BestandsFormaat = 'auto' | 'pbn' | 'lin' | 'dlm' | 'rrs';

export function PbnModal({
  isOpen,
  onClose,
  onImporteerSpelState,
  onImporteerToernooi,
}: PbnModalProps): ReactElement | null {
  const [actiefFormaat, setActiefFormaat] = useState<BestandsFormaat>('auto');
  const [importTekst, setImportTekst] = useState<string>('');
  const [foutmelding, setFoutmelding] = useState<string | null>(null);

  const parsedTournamentInfo = useMemo<{
    tournament: HistoricalTournament | null;
    numBoards: number;
  }>(() => {
    if (!importTekst || importTekst.trim().length === 0) {
      return { tournament: null, numBoards: 0 };
    }
    try {
      let formaatToUse = actiefFormaat;
      if (formaatToUse === 'auto') {
        formaatToUse = detecteerBestandsFormaat(importTekst);
      }
      if (formaatToUse === 'rrs') {
        const tour = createHistoricalTournamentFromRrs(importTekst);
        return { tournament: tour, numBoards: tour.boards.length };
      } else {
        const tour = createHistoricalTournamentFromPbn(importTekst);
        return { tournament: tour, numBoards: tour.boards.length };
      }
    } catch {
      return { tournament: null, numBoards: 0 };
    }
  }, [importTekst, actiefFormaat]);

  if (!isOpen) {
    return null;
  }

  const handleImporteerAlsToernooi = (overrideTekst?: string) => {
    setFoutmelding(null);
    const tekst = overrideTekst ?? importTekst;
    if (!tekst || tekst.trim().length === 0) {
      setFoutmelding('Voer a.u.b. een bestand in of plak tekst in het invoerveld.');
      return;
    }

    try {
      let tour = overrideTekst ? null : parsedTournamentInfo.tournament;
      if (!tour) {
        let formaatToUse = actiefFormaat;
        if (formaatToUse === 'auto') {
          formaatToUse = detecteerBestandsFormaat(tekst);
        }
        if (formaatToUse === 'rrs') {
          tour = createHistoricalTournamentFromRrs(tekst);
        } else {
          tour = createHistoricalTournamentFromPbn(tekst);
        }
      }

      if (onImporteerToernooi && tour) {
        onImporteerToernooi(tour);
        onClose();
      } else {
        handleVerwerkImport(tekst);
      }
    } catch (err) {
      if (err instanceof Error) {
        setFoutmelding(err.message);
      } else {
        setFoutmelding('Fout bij het importeren van het toernooi.');
      }
    }
  };

  const handleVerwerkImport = (tekst: string) => {
    setFoutmelding(null);
    if (!tekst || tekst.trim().length === 0) {
      setFoutmelding('Voer a.u.b. een bestand in of plak tekst in het invoerveld.');
      return;
    }

    try {
      let formaatToUse = actiefFormaat;
      if (formaatToUse === 'auto') {
        formaatToUse = detecteerBestandsFormaat(tekst);
      }

      let state: SpelState;
      if (formaatToUse === 'rrs') {
        state = importeerVanRrs(tekst, 0);
      } else if (formaatToUse === 'lin') {
        state = importeerVanLin(tekst, 0);
      } else if (formaatToUse === 'dlm') {
        state = importeerVanDlm(tekst);
      } else {
        state = importeerVanPbn(tekst);
      }

      onImporteerSpelState(state);
      onClose();
    } catch (err) {
      if (err instanceof Error) {
        setFoutmelding(err.message);
      } else {
        setFoutmelding('Fout bij het importeren van het bestand.');
      }
    }
  };

  const handleBestandUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const bestand = e.target.files?.[0];
    if (!bestand) return;

    const extensie = bestand.name.split('.').pop()?.toLowerCase();
    if (extensie === 'rrs') setActiefFormaat('rrs');
    else if (extensie === 'lin') setActiefFormaat('lin');
    else if (extensie === 'dlm') setActiefFormaat('dlm');
    else if (extensie === 'pbn') setActiefFormaat('pbn');
    else setActiefFormaat('auto');

    const lezer = new FileReader();
    lezer.onload = (event) => {
      const inhoud = event.target?.result as string;
      if (inhoud) {
        setImportTekst(inhoud);
        handleVerwerkImport(inhoud);
      }
    };
    lezer.readAsText(bestand);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pbn-modal-title"
    >
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-2xl w-full overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/50">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-emerald-50 text-emerald-700 rounded-lg">
              <FolderInput className="w-5 h-5" />
            </div>
            <div>
              <h2 id="pbn-modal-title" className="text-base font-bold text-slate-900">
                Bestandsuitlezer &amp; ImportHub
              </h2>
              <p className="text-xs text-slate-500">
                Universele import van bridge-bestanden (PBN, LIN, DLM, RRS)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label="Sluit venster"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Formaten Selector Tabs (Auto, PBN, LIN, DLM, RRS) */}
        <div className="flex border-b border-slate-200 px-6 bg-slate-50/30 gap-2 pt-2 overflow-x-auto">
          <button
            type="button"
            onClick={() => {
              setActiefFormaat('auto');
              setFoutmelding(null);
            }}
            className={`py-2.5 px-3 text-xs font-bold uppercase tracking-wider border-b-2 cursor-pointer transition-colors flex items-center gap-1.5 whitespace-nowrap ${
              actiefFormaat === 'auto'
                ? 'border-emerald-700 text-slate-900 font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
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
                ? 'border-emerald-700 text-slate-900 font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <FileText className="w-3.5 h-3.5 text-emerald-600" />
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
                ? 'border-emerald-700 text-slate-900 font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-700'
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
                ? 'border-emerald-700 text-slate-900 font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-700'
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
                ? 'border-emerald-700 text-slate-900 font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <span>RRS (Simultaan)</span>
          </button>
        </div>

        {/* Inhoud */}
        <div className="p-6 overflow-y-auto flex-1 space-y-4">
          {foutmelding && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2.5 text-red-800 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-600 mt-0.5" />
              <span>{foutmelding}</span>
            </div>
          )}

          <div className="space-y-4">
            <p className="text-xs text-slate-600">
              Selecteer een bridge-bestand (<code>.pbn</code>, <code>.lin</code>, <code>.dlm</code>, <code>.rrs</code>) of plak de brontekst direct in het invoerveld. Het spel wordt direct ingeladen in MyBridge.
            </p>

            {/* Drag & Drop Upload Zone */}
            <div className="p-5 border-2 border-dashed border-slate-200 rounded-xl bg-slate-50/50 hover:bg-slate-50 transition-colors flex flex-col items-center justify-center text-center space-y-2">
              <Upload className="w-6 h-6 text-emerald-600" />
              <label className="cursor-pointer">
                <span className="text-xs font-semibold text-emerald-700 hover:text-emerald-800">
                  Selecteer een .pbn, .lin, .dlm of .rrs bestand
                </span>
                <input
                  type="file"
                  accept=".pbn,.lin,.dlm,.rrs,.txt"
                  onChange={handleBestandUpload}
                  className="sr-only"
                />
              </label>
              <span className="text-[11px] text-slate-400">
                Ondersteunt PBN 2.1, BBO LIN, Dealmaster Pro en RRS Simultaan bestanden
              </span>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="pbn-paste-area"
                className="text-xs font-semibold text-slate-700 flex items-center justify-between"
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
                className="w-full h-44 p-3.5 bg-slate-50 text-slate-900 font-mono text-xs rounded-xl border border-slate-300 focus:border-emerald-600 focus:bg-white focus:outline-hidden resize-none"
              />
            </div>

            <div className="p-3 bg-emerald-50/60 border border-emerald-200/80 rounded-xl flex items-center justify-between text-xs text-emerald-900">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  Tip: Export van volledige spellen inclusief slagenverloop vindt nu plaats vanaf de <strong>Kaartentafel</strong>.
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              {parsedTournamentInfo.numBoards > 1 && onImporteerToernooi && (
                <button
                  type="button"
                  onClick={() => handleImporteerAlsToernooi()}
                  disabled={importTekst.trim().length === 0}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg text-xs font-semibold cursor-pointer shadow-xs transition-colors"
                >
                  <Trophy className="w-4 h-4 text-amber-300" />
                  <span>Open in Toernooimodus ({parsedTournamentInfo.numBoards} spellen)</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => handleVerwerkImport(importTekst)}
                disabled={importTekst.trim().length === 0}
                className={`inline-flex items-center gap-1.5 px-4 py-2.5 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg text-xs font-semibold cursor-pointer shadow-xs transition-colors ${
                  parsedTournamentInfo.numBoards > 1 && onImporteerToernooi
                    ? 'bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300'
                    : 'bg-emerald-700 hover:bg-emerald-800 text-white'
                }`}
              >
                <Upload className="w-4 h-4" />
                <span>
                  {parsedTournamentInfo.numBoards > 1
                    ? 'Speel Bord 1 aan Speeltafel'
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
