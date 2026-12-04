import { useState, type ReactElement } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Info,
  ShieldCheck,
  Tablet,
} from 'lucide-react';
import { useTranslation } from '../../i18n';
import {
  moetWebGebruikersMeldingTonen,
  slaWebStorageToestemmingOp,
  type WebOmgevingOpties,
} from '../../utils/webStorageConsent';

export interface WebUserNoticeModalProps {
  /** Optionele omgevings-override voor deterministische tests */
  omgevingOpties?: WebOmgevingOpties;
  /** Of het inklapbare tablet-icoon-advies standaard uitgeklapt is (standaard: true) */
  standaardTabletHintOpen?: boolean;
  /** Optionele callback nadat de gebruiker een keuze heeft bevestigd */
  onKeuzeBevestigd?: (keuze: 'accepted' | 'session-only') => void;
}

/**
 * Compacte opstartmelding uitsluitend voor webgebruikers (nooit in de Electron desktop-app).
 * Vraagt toestemming voor lokale browser-opslag (`localStorage`) en biedt een korte
 * instructie om een MyBridge-icoon op het beginscherm van een tablet te plaatsen.
 *
 * Gebruikt een vaste modal-overlay (`fixed inset-0 z-50`) voor Zero Layout Shift.
 */
export function WebUserNoticeModal({
  omgevingOpties,
  standaardTabletHintOpen = true,
  onKeuzeBevestigd,
}: WebUserNoticeModalProps): ReactElement | null {
  const { t } = useTranslation();
  const [isZichtbaar, setIsZichtbaar] = useState<boolean>(() =>
    moetWebGebruikersMeldingTonen(omgevingOpties)
  );
  const [isTabletHintOpen, setIsTabletHintOpen] = useState<boolean>(
    standaardTabletHintOpen
  );

  if (!isZichtbaar) {
    return null;
  }

  const bevestigKeuze = (keuze: 'accepted' | 'session-only') => {
    slaWebStorageToestemmingOp(keuze, omgevingOpties);
    setIsZichtbaar(false);
    onKeuzeBevestigd?.(keuze);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="web-user-notice-title"
      data-testid="web-user-notice-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-4"
    >
      <div className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 border border-emerald-200/80 dark:border-emerald-800/70 shadow-2xl text-left">
        {/* Kopbalk in het MyBridge-groene thema */}
        <div className="px-5 py-4 bg-gradient-to-r from-emerald-800 to-emerald-900 text-white rounded-t-2xl flex items-start gap-3">
          <div className="p-2 rounded-xl bg-white/10 shrink-0 mt-0.5">
            <ShieldCheck className="w-5 h-5 text-emerald-200" />
          </div>
          <div className="min-w-0">
            <span className="inline-block text-[11px] font-semibold uppercase tracking-wider text-emerald-200">
              {t('webMelding.badge')}
            </span>
            <h2
              id="web-user-notice-title"
              className="text-base font-bold leading-snug text-white mt-0.5"
            >
              {t('webMelding.titel')}
            </h2>
          </div>
        </div>

        {/* Inhoud */}
        <div className="p-5 space-y-4">
          <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
            {t('webMelding.opslagUitleg')}
          </p>

          <div className="rounded-xl bg-amber-50/90 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/50 px-3.5 py-2.5 flex items-start gap-2.5">
            <Info className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
            <p className="text-xs text-amber-950 dark:text-amber-200 leading-relaxed">
              {t('webMelding.opslagHint')}
            </p>
          </div>

          {/* Uitklapbare hint: Icoon op tablet maken */}
          <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-900/70 bg-emerald-50/50 dark:bg-emerald-950/30 overflow-hidden">
            <button
              type="button"
              data-testid="web-notice-tablet-toggle"
              aria-expanded={isTabletHintOpen}
              onClick={() => setIsTabletHintOpen((prev) => !prev)}
              className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left text-xs font-semibold text-emerald-900 dark:text-emerald-200 hover:bg-emerald-100/60 dark:hover:bg-emerald-900/40 transition-colors cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <Tablet className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                <span>{t('webMelding.tabletIcoonTitel')}</span>
              </span>
              {isTabletHintOpen ? (
                <ChevronUp className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
              )}
            </button>

            {isTabletHintOpen && (
              <div
                data-testid="web-notice-tablet-steps"
                className="px-3.5 pb-3 pt-1 space-y-1.5 text-xs text-slate-700 dark:text-slate-300 border-t border-emerald-200/60 dark:border-emerald-900/60"
              >
                <p className="leading-relaxed">
                  <strong className="font-semibold text-slate-900 dark:text-slate-100">
                    {t('webMelding.ipadLabel')}
                  </strong>{' '}
                  {t('webMelding.ipadStappen')}
                </p>
                <p className="leading-relaxed">
                  <strong className="font-semibold text-slate-900 dark:text-slate-100">
                    {t('webMelding.androidLabel')}
                  </strong>{' '}
                  {t('webMelding.androidStappen')}
                </p>
              </div>
            )}
          </div>

          {/* Actieknoppen */}
          <div className="pt-1 space-y-2.5">
            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                data-testid="web-notice-accept-btn"
                onClick={() => bevestigKeuze('accepted')}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-emerald-700 hover:bg-emerald-800 text-white shadow-xs transition-colors cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{t('webMelding.akkoordKnop')}</span>
              </button>

              <button
                type="button"
                data-testid="web-notice-session-btn"
                onClick={() => bevestigKeuze('session-only')}
                className="sm:w-auto inline-flex items-center justify-center px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
              >
                {t('webMelding.sessieKnop')}
              </button>
            </div>

            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              {t('webMelding.sessieHint')}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
