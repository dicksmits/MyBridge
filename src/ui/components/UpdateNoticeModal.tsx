import { useEffect, useState, type ReactElement } from 'react';
import { ArrowRight, CheckCircle2, Sparkles, X } from 'lucide-react';
import { useTranslation } from '../../i18n';
import { APP_RELEASE_NUMBER } from '../../config/version';
import { getReleaseNotes } from '../../data/releaseNotes';
import {
  evalueerUpdateNoticeBijOpstart,
  markeerUpdateNoticeGezien,
  type StorageLike,
} from '../../utils/updateNotice';

export interface UpdateNoticeModalProps {
  /** Optionele storage-override voor deterministische unit/UI-tests */
  storage?: StorageLike | null;
  /** Callback wanneer de gebruiker op "Bekijk in Over & Credits" klikt */
  onBekijkOver?: () => void;
}

/**
 * Compacte, eenmalige update-melding voor bestaande gebruikers bij overgang naar een nieuwe versie.
 * Nieuwe gebruikers (zonder opgeslagen versie) zien deze popup niet en krijgen direct 1.1.0 opgeslagen.
 */
export function UpdateNoticeModal({
  storage,
  onBekijkOver,
}: UpdateNoticeModalProps): ReactElement | null {
  const { t, taal } = useTranslation();
  const [isZichtbaar, setIsZichtbaar] = useState<boolean>(() =>
    evalueerUpdateNoticeBijOpstart(APP_RELEASE_NUMBER, storage)
  );

  const sluitMelding = () => {
    markeerUpdateNoticeGezien(APP_RELEASE_NUMBER, storage);
    setIsZichtbaar(false);
  };

  const bekijkInOver = () => {
    markeerUpdateNoticeGezien(APP_RELEASE_NUMBER, storage);
    setIsZichtbaar(false);
    onBekijkOver?.();
  };

  useEffect(() => {
    if (!isZichtbaar || typeof window === 'undefined') {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        markeerUpdateNoticeGezien(APP_RELEASE_NUMBER, storage);
        setIsZichtbaar(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isZichtbaar, storage]);

  if (!isZichtbaar) {
    return null;
  }

  const releaseNotes = getReleaseNotes(taal);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="update-notice-title"
      data-testid="update-notice-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-4"
    >
      <div className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 border border-emerald-200/80 dark:border-emerald-800/70 shadow-2xl text-left">
        <div className="px-5 py-4 bg-gradient-to-r from-emerald-800 to-emerald-900 text-white rounded-t-2xl flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="p-2 rounded-xl bg-white/10 shrink-0 mt-0.5">
              <Sparkles className="w-5 h-5 text-emerald-200" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <span className="inline-block text-[11px] font-semibold uppercase tracking-wider text-emerald-200 tabular-nums">
                {t('updateMelding.badge', { versie: releaseNotes.version })}
              </span>
              <h2
                id="update-notice-title"
                className="text-base font-bold leading-snug text-white mt-0.5"
              >
                {t('updateMelding.titel', { versie: releaseNotes.version })}
              </h2>
            </div>
          </div>

          <button
            type="button"
            aria-label={t('updateMelding.sluitenKnop')}
            onClick={sluitMelding}
            className="p-1.5 rounded-lg text-emerald-100 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            {t('updateMelding.subtitel')}
          </p>

          <ul className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40">
            {releaseNotes.highlights.map((item) => (
              <li key={item.id} className="px-3.5 py-2.5 flex items-start gap-2.5">
                <CheckCircle2
                  className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="min-w-0 text-xs leading-relaxed">
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {item.title}:
                  </span>{' '}
                  <span className="text-slate-700 dark:text-slate-300">{item.description}</span>
                </div>
              </li>
            ))}
          </ul>

          <div className="pt-1 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
            <button
              type="button"
              data-testid="update-notice-close-btn"
              onClick={sluitMelding}
              className="inline-flex items-center justify-center px-4 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
            >
              {t('updateMelding.sluitenKnop')}
            </button>

            <button
              type="button"
              data-testid="update-notice-view-over-btn"
              onClick={bekijkInOver}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white shadow-xs transition-colors cursor-pointer"
            >
              <span>{t('updateMelding.bekijkOverKnop')}</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
