import { useState, useEffect, type ReactElement } from 'react';
import { Flag, ShieldCheck, X, Award } from 'lucide-react';
import { useTranslation } from '../../i18n';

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
  claimendeSpelerNaam,
  contract,
}: ClaimModalProps): ReactElement | null {
  const { t, taal } = useTranslation();
  const effectieveClaimer = claimendeSpelerNaam ?? t('claimModal.standaardClaimer');
  const veiligeResterendeSlagen = Math.max(0, Math.min(13, resterendeSlagenAantal));
  const [geclaimdeSlagen, setGeclaimdeSlagen] = useState<number>(veiligeResterendeSlagen);

  // Synchroniseer geclaimde slagen dynamisch bij openen of wijzigen van het aantal resterende slagen
  useEffect(() => {
    if (isOpen) {
      setGeclaimdeSlagen(veiligeResterendeSlagen);
    }
  }, [isOpen, veiligeResterendeSlagen]);

  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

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
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-md w-full max-h-[90dvh] overflow-y-auto flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3 sm:py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 rounded-lg">
              <Flag className="w-5 h-5" />
            </div>
            <div>
              <h2 id="claim-modal-title" className="text-base font-bold text-slate-900 dark:text-slate-100">
                {t('claimModal.titel')}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t('claimModal.subtitel')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label={t('claimModal.sluitVenster')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 sm:p-6 space-y-4 sm:space-y-5">
          {/* Bridge Jargon & Symbolen Indicatie */}
          <div className="flex items-center justify-between px-3 py-1.5 bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 rounded-lg text-xs">
            <span className="font-semibold text-slate-600 dark:text-slate-300">
              {t('claimModal.bridgeSymbolen')}
            </span>
            <div className="flex items-center gap-2 font-mono text-sm">
              <span className="text-slate-900 dark:text-slate-100 font-bold" title={t('biddingBox.kleurSchoppen')}>♠</span>
              <span className="text-rose-600 dark:text-rose-400 font-bold" title={t('biddingBox.kleurHarten')}>♥</span>
              <span className="text-amber-600 dark:text-amber-400 font-bold" title={t('biddingBox.kleurRuiten')}>♦</span>
              <span className="text-emerald-700 dark:text-emerald-400 font-bold" title={t('biddingBox.kleurKlaveren')}>♣</span>
              <span className="text-slate-800 dark:text-slate-200 font-bold text-xs" title={t('biddingBox.kleurSansAtout')}>
                {taal === 'en' ? 'NT' : 'SA'}
              </span>
            </div>
            {contract ? (
              <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                {t('claimModal.contractPrefix', { contract })}
              </span>
            ) : null}
          </div>

          <div className="p-3 bg-amber-50/60 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/70 rounded-xl flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
            <ShieldCheck className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold block mb-0.5">{t('claimModal.ddsActiefTitel')}</span>
              <span>{t('claimModal.ddsActiefUitleg')}</span>
            </div>
          </div>

          {/* Slider sectie */}
          <div className="space-y-2">
            <label htmlFor="claim-range" className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center justify-between gap-2">
              <span>{t('claimModal.vraagAantal', { aantal: veiligeResterendeSlagen })}</span>
              <span className="text-amber-700 dark:text-amber-400 font-mono text-sm tabular-nums shrink-0">
                {t('claimModal.aantalVan', {
                  geclaimd: actueleGeclaimdeSlagen,
                  totaal: veiligeResterendeSlagen,
                })}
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
              aria-label={t('claimModal.sliderAria', { aantal: veiligeResterendeSlagen })}
            />

            <div
              data-testid="claim-slider-labels"
              className="flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-400 tabular-nums pt-0.5"
            >
              <span>0 ({t('claimModal.concessie')})</span>
              <span>
                {veiligeResterendeSlagen} ({t('claimModal.alles')})
              </span>
            </div>
          </div>

          <div className="p-3 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl space-y-1 text-xs text-slate-700 dark:text-slate-300 font-sans">
            <div className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
              <Award className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              <span>{t('claimModal.samenvattingVoor', { speler: effectieveClaimer })}</span>
            </div>
            {actueleGeclaimdeSlagen === 0 ? (
              <p className="text-slate-600 dark:text-slate-400 italic">
                {t('claimModal.concessieTekst', { aantal: veiligeResterendeSlagen })}
              </p>
            ) : (
              <p className="text-slate-600 dark:text-slate-300">
                {t('claimModal.claimTekstPre')}
                <strong>{actueleGeclaimdeSlagen}</strong>
                {t('claimModal.claimTekstMid', { totaal: veiligeResterendeSlagen })}
                <strong>{veiligeResterendeSlagen - actueleGeclaimdeSlagen}</strong>
                {t('claimModal.claimTekstPost')}
              </p>
            )}
          </div>

          {/* Action buttons */}
          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg text-xs font-semibold cursor-pointer transition-colors"
            >
              {t('claimModal.annuleren')}
            </button>
            <button
              type="button"
              onClick={handleDienIn}
              data-testid="dien-claim-in-btn"
              className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-bold cursor-pointer shadow-xs transition-colors flex items-center gap-1.5"
            >
              <Flag className="w-4 h-4" />
              <span>{t('claimModal.dienClaimIn')}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
