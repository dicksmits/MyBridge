import { useState, useMemo, type ReactElement } from 'react';
import { exportNaarPbn, importeerVanPbn } from '../../engine/pbn';
import type { SpelState } from '../../types/pbn';
import {
  Download,
  Upload,
  Copy,
  Check,
  X,
  FileText,
  AlertCircle,
} from 'lucide-react';

export interface PbnModalProps {
  isOpen: boolean;
  onClose: () => void;
  huidigeSpelState: SpelState;
  onImporteerSpelState: (state: SpelState) => void;
}

export function PbnModal({
  isOpen,
  onClose,
  huidigeSpelState,
  onImporteerSpelState,
}: PbnModalProps): ReactElement | null {
  const [actieveTab, setActieveTab] = useState<'export' | 'import'>('export');
  const [importTekst, setImportTekst] = useState<string>('');
  const [foutmelding, setFoutmelding] = useState<string | null>(null);
  const [isGekopieerd, setIsGekopieerd] = useState<boolean>(false);

  // Genereer actuele PBN string voor export
  const geexporteerdePbn = useMemo(() => {
    try {
      return exportNaarPbn(huidigeSpelState);
    } catch {
      return '';
    }
  }, [huidigeSpelState]);

  if (!isOpen) {
    return null;
  }

  const handleDownload = () => {
    const boardNum = huidigeSpelState.board ?? 1;
    const bestandsnaam = `mybridge-board-${boardNum}.pbn`;
    const blob = new Blob([geexporteerdePbn], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = bestandsnaam;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleKopieer = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(geexporteerdePbn);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = geexporteerdePbn;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setIsGekopieerd(true);
      setTimeout(() => setIsGekopieerd(false), 2000);
    } catch {
      setFoutmelding('Kopiëren naar klembord mislukt');
    }
  };

  const handleVerwerkImport = (tekst: string) => {
    setFoutmelding(null);
    try {
      const state = importeerVanPbn(tekst);
      onImporteerSpelState(state);
      onClose();
    } catch (err) {
      if (err instanceof Error) {
        setFoutmelding(err.message);
      } else {
        setFoutmelding('Fout bij het importeren van het PBN-bestand.');
      }
    }
  };

  const handleBestandUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const bestand = e.target.files?.[0];
    if (!bestand) return;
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
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h2 id="pbn-modal-title" className="text-base font-bold text-slate-900">
                PBN Interface (Portable Bridge Notation)
              </h2>
              <p className="text-xs text-slate-500">
                Standaard PBN 2.1 import & export voor spellen en toernooien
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

        {/* Tab navigatie */}
        <div className="flex border-b border-slate-200 px-6 bg-slate-50/30">
          <button
            type="button"
            onClick={() => {
              setActieveTab('export');
              setFoutmelding(null);
            }}
            className={`py-3 px-4 text-xs font-bold uppercase tracking-wider border-b-2 cursor-pointer transition-colors ${
              actieveTab === 'export'
                ? 'border-emerald-700 text-slate-900 font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            Exporteer PBN
          </button>
          <button
            type="button"
            onClick={() => {
              setActieveTab('import');
              setFoutmelding(null);
            }}
            className={`py-3 px-4 text-xs font-bold uppercase tracking-wider border-b-2 cursor-pointer transition-colors ${
              actieveTab === 'import'
                ? 'border-emerald-700 text-slate-900 font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            Importeer PBN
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

          {actieveTab === 'export' && (
            <div className="space-y-4">
              <p className="text-xs text-slate-600">
                De huidige actieve deal, bordmetadata, contract en eventuele biedingen
                worden geëxporteerd in officiële PBN 2.1 notatie:
              </p>

              <textarea
                readOnly
                value={geexporteerdePbn}
                className="w-full h-64 p-3.5 bg-slate-900 text-slate-100 font-mono text-xs rounded-xl border border-slate-800 focus:outline-hidden resize-none selection:bg-emerald-700 selection:text-white"
              />

              <div className="flex items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleKopieer}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 rounded-lg text-xs font-semibold cursor-pointer shadow-xs transition-colors"
                >
                  {isGekopieerd ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-600" />
                      Gekopieerd!
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4 text-slate-600" />
                      Kopieer PBN
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleDownload}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold cursor-pointer shadow-xs transition-colors"
                >
                  <Download className="w-4 h-4" />
                  Download .pbn bestand
                </button>
              </div>
            </div>
          )}

          {actieveTab === 'import' && (
            <div className="space-y-4">
              <p className="text-xs text-slate-600">
                Laad een bridge-spel vanuit een <code>.pbn</code> bestand of plak de PBN-tekst
                direct in het onderstaande venster. Het spel wordt direct op tafel gelegd.
              </p>

              {/* Bestandsselectie */}
              <div className="p-4 border-2 border-dashed border-slate-200 rounded-xl bg-slate-50/50 hover:bg-slate-50 transition-colors flex flex-col items-center justify-center text-center space-y-2">
                <Upload className="w-6 h-6 text-slate-400" />
                <label className="cursor-pointer">
                  <span className="text-xs font-semibold text-emerald-700 hover:text-emerald-800">
                    Kies een .pbn bestand
                  </span>
                  <input
                    type="file"
                    accept=".pbn,.txt"
                    onChange={handleBestandUpload}
                    className="sr-only"
                  />
                </label>
                <span className="text-[11px] text-slate-400">
                  of sleep het bestand hierheen
                </span>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="pbn-paste-area"
                  className="text-xs font-semibold text-slate-700"
                >
                  Of plak PBN tekst:
                </label>
                <textarea
                  id="pbn-paste-area"
                  value={importTekst}
                  onChange={(e) => setImportTekst(e.target.value)}
                  placeholder={`[Event "Voorbeeld"]\n[Dealer "N"]\n[Deal "N:AKQJ.T98.765.432 ..."]`}
                  className="w-full h-44 p-3.5 bg-slate-50 text-slate-900 font-mono text-xs rounded-xl border border-slate-300 focus:border-emerald-600 focus:bg-white focus:outline-hidden resize-none"
                />
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={() => handleVerwerkImport(importTekst)}
                  disabled={importTekst.trim().length === 0}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg text-xs font-semibold cursor-pointer shadow-xs transition-colors"
                >
                  <Upload className="w-4 h-4" />
                  Importeer en Start Spel
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
