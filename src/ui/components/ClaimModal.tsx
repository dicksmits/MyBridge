import { useState, useEffect, type ReactElement } from 'react';
import { Flag, ShieldCheck, X, Award } from 'lucide-react';

/**
 * // Law 68A (Claim of Tricks): A claim is a statement that a player will win a set number of remaining tricks.
 * Berekent het aantal resterende slagen op basis van de huidige spelstate (reeds voltooide slagen).
 * @param reedsGespeeldeSlagen Aantal reeds voltooide slagen (0 t/m 13) of object met slagenstand { nz, ow }.
 * @returns Aantal resterende slagen in het spel (0 t/m 13).
 */
export function berekenResterendeSlagen(
  reedsGespeeldeSlagen: number | { nz: number; ow: number }
): number {
  const gespeeld =
    typeof reedsGespeeldeSlagen === 'number'
      ? reedsGespeeldeSlagen
      : reedsGespeeldeSlagen.nz + reedsGespeeldeSlagen.ow;
  return Math.max(0, Math.min(13, 13 - gespeeld));
}

export interface ClaimModalProps {
  isOpen: boolean;
  onClose: () => void;
  resterendeSlagenAantal: number;
  onSubmitClaim: (geclaimdeSlagen: number) => void;
  claimendeSpelerNaam?: string;
  contract?: string;
}

export function ClaimModal({
  isOpen,
  onClose,
  resterendeSlagenAantal,
  onSubmitClaim,
  claimendeSpelerNaam = 'Zuid (Jij)',
  contract,
}: ClaimModalProps): ReactElement | null {
  const veiligeResterendeSlagen = Math.max(0, Math.min(13, resterendeSlagenAantal));
  const [geclaimdeSlagen, setGeclaimdeSlagen] = useState<number>(veiligeResterendeSlagen);

  // Synchroniseer geclaimde slagen dynamisch bij openen of wijzigen van het aantal resterende slagen
  useEffect(() => {
    if (isOpen) {
      setGeclaimdeSlagen(veiligeResterendeSlagen);
    }
  }, [isOpen, veiligeResterendeSlagen]);

  if (!isOpen) {
    return null;
  }

  const actueleGeclaimdeSlagen = Math.min(geclaimdeSlagen, veiligeResterendeSlagen);

  const handleDienIn = () => {
    onSubmitClaim(actueleGeclaimdeSlagen);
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
              <div className="flex items-center gap-2">
                <h2 id="claim-modal-title" className="text-base font-bold text-slate-900">
                  Claim of Concedeer Slagen
                </h2>
                <span className="text-[11px] font-semibold bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full">
                  Kaartentafel · claimscherm
                </span>
              </div>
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
          {/* Bridge Jargon & Symbolen Indicatie */}
          <div className="flex items-center justify-between px-3 py-1.5 bg-slate-50 border border-slate-200/80 rounded-lg text-xs">
            <span className="font-semibold text-slate-600">Bridge-symbolen:</span>
            <div className="flex items-center gap-2 font-mono text-sm">
              <span className="text-slate-900 font-bold" title="Schoppen">♠</span>
              <span className="text-rose-600 font-bold" title="Harten">♥</span>
              <span className="text-amber-600 font-bold" title="Ruiten">♦</span>
              <span className="text-emerald-700 font-bold" title="Klaveren">♣</span>
              <span className="text-slate-800 font-bold text-xs" title="Sans Atout">SA</span>
            </div>
            {contract ? (
              <span className="text-xs text-slate-500 font-medium">Contract: {contract}</span>
            ) : null}
          </div>

          <div className="p-3 bg-amber-50/60 border border-amber-200/80 rounded-xl flex items-start gap-2.5 text-xs text-amber-900">
            <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold block mb-0.5">DDS-adjudicatie actief</span>
              <span>
                De Double Dummy Solver beoordeelt de claim op waterdichtheid. Bij betwisting of onzekerheid
                wordt de claim door de adjudicatie afgewezen en speel je regulier verder aan de Kaartentafel.
              </span>
            </div>
          </div>

          {/* Slider sectie */}
          <div className="space-y-2">
            <label htmlFor="claim-range" className="text-xs font-bold text-slate-700 flex justify-between">
              <span>Hoeveel van de resterende {veiligeResterendeSlagen} slagen claimt u?</span>
              <span className="text-amber-700 font-mono text-sm">
                {actueleGeclaimdeSlagen} van de {veiligeResterendeSlagen}
              </span>
            </label>

            <input
              id="claim-range"
              data-testid="claim-slider"
              type="range"
              min={0}
              max={veiligeResterendeSlagen}
              value={actueleGeclaimdeSlagen}
              onChange={(e) =>
                setGeclaimdeSlagen(
                  Math.min(veiligeResterendeSlagen, Math.max(0, parseInt(e.target.value, 10) || 0))
                )
              }
              className="w-full accent-amber-600 cursor-pointer"
              aria-label={`Interactieve slider voor ${veiligeResterendeSlagen} resterende slagen`}
            />

            <div className="flex justify-between text-[11px] text-slate-400 font-mono">
              <span>0 (Concessie - Law 69)</span>
              <span className="text-[10px] text-slate-400 italic">slider: 0 t/m {veiligeResterendeSlagen}</span>
              <span>{veiligeResterendeSlagen} (Alles - Law 68A)</span>
            </div>
          </div>

          <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1 text-xs text-slate-700 font-sans">
            <div className="font-semibold text-slate-900 flex items-center gap-1.5">
              <Award className="w-4 h-4 text-amber-600" />
              <span>Samenvatting voor {claimendeSpelerNaam}:</span>
            </div>
            {actueleGeclaimdeSlagen === 0 ? (
              <p className="text-slate-600 italic">
                Concessie: Je staat alle {veiligeResterendeSlagen} resterende slagen af aan de tegenpartij.
              </p>
            ) : (
              <p className="text-slate-600">
                Je claimt <strong>{actueleGeclaimdeSlagen}</strong> van de {veiligeResterendeSlagen} resterende slagen. De tegenpartij krijgt{' '}
                <strong>{veiligeResterendeSlagen - actueleGeclaimdeSlagen}</strong> slagen.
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
