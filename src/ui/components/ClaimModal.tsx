import { useState, type ReactElement } from 'react';
import { Flag, ShieldCheck, X, Award } from 'lucide-react';

export interface ClaimModalProps {
  isOpen: boolean;
  onClose: () => void;
  resterendeSlagenAantal: number;
  onSubmitClaim: (geclaimdeSlagen: number) => void;
  claimendeSpelerNaam?: string;
}

export function ClaimModal({
  isOpen,
  onClose,
  resterendeSlagenAantal,
  onSubmitClaim,
  claimendeSpelerNaam = 'Zuid (Jij)',
}: ClaimModalProps): ReactElement | null {
  const [geclaimdeSlagen, setGeclaimdeSlagen] = useState<number>(resterendeSlagenAantal);

  if (!isOpen) {
    return null;
  }

  const handleDienIn = () => {
    onSubmitClaim(geclaimdeSlagen);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="claim-modal-title"
    >
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/80">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-amber-50 text-amber-700 rounded-lg">
              <Flag className="w-5 h-5" />
            </div>
            <div>
              <h2 id="claim-modal-title" className="text-base font-bold text-slate-900">
                Claim of Concedeer Slagen
              </h2>
              <p className="text-xs text-slate-500">
                WBF Law 68–71 · DDS Wedstrijdleider Adjudicatie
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

        {/* Content */}
        <div className="p-6 space-y-5">
          <div className="p-3 bg-amber-50/60 border border-amber-200/80 rounded-xl flex items-start gap-2.5 text-xs text-amber-900">
            <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold block mb-0.5">DDS-Adjudicator actief</span>
              <span>
                De Double Dummy Solver beoordeelt de claim op waterdichtheid. Bij twijfel of
                onzekerheid wordt de claim afgewezen en speel je regulier verder.
              </span>
            </div>
          </div>

          <div className="space-y-2">
            <label htmlFor="claim-range" className="text-xs font-bold text-slate-700 flex justify-between">
              <span>Hoeveel van de resterende slagen claim je?</span>
              <span className="text-amber-700 font-mono text-sm">
                {geclaimdeSlagen} van de {resterendeSlagenAantal}
              </span>
            </label>

            <input
              id="claim-range"
              type="range"
              min={0}
              max={resterendeSlagenAantal}
              value={geclaimdeSlagen}
              onChange={(e) => setGeclaimdeSlagen(parseInt(e.target.value, 10))}
              className="w-full accent-amber-600 cursor-pointer"
            />

            <div className="flex justify-between text-[11px] text-slate-400 font-mono">
              <span>0 (Concessie - Law 69)</span>
              <span>{resterendeSlagenAantal} (Alles - Law 68A)</span>
            </div>
          </div>

          <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1 text-xs text-slate-700 font-sans">
            <div className="font-semibold text-slate-900 flex items-center gap-1.5">
              <Award className="w-4 h-4 text-amber-600" />
              <span>Samenvatting voor {claimendeSpelerNaam}:</span>
            </div>
            {geclaimdeSlagen === 0 ? (
              <p className="text-slate-600 italic">
                Concessie: Je staat alle {resterendeSlagenAantal} resterende slagen af aan de tegenpartij.
              </p>
            ) : (
              <p className="text-slate-600">
                Je claimt <strong>{geclaimdeSlagen}</strong> slagen. De tegenpartij krijgt{' '}
                <strong>{resterendeSlagenAantal - geclaimdeSlagen}</strong> slagen.
              </p>
            )}
          </div>

          {/* Action buttons */}
          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold cursor-pointer transition-colors"
            >
              Annuleren
            </button>
            <button
              type="button"
              onClick={handleDienIn}
              data-testid="dien-claim-in-btn"
              className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-bold cursor-pointer shadow-xs transition-colors flex items-center gap-1.5"
            >
              <Flag className="w-4 h-4" />
              <span>Dien Claim In</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
