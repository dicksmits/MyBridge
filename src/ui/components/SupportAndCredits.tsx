import { type ReactElement } from 'react';
import { Coffee, HeartHandshake, BookOpen, ExternalLink } from 'lucide-react';
import { KOFI_SUPPORT_URL, isSupportLinkEnabled } from '../../config/support';
import { useTranslation } from '../../i18n';

export interface KofiSupportLinkProps {
  compact?: boolean;
  className?: string;
}

export function KofiSupportLink({
  compact = false,
  className = '',
}: KofiSupportLinkProps): ReactElement | null {
  const { t } = useTranslation();

  if (!isSupportLinkEnabled(KOFI_SUPPORT_URL)) {
    return null;
  }

  const baseClasses = compact
    ? 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100/80 dark:bg-slate-800/80 hover:bg-amber-50 dark:hover:bg-amber-950/40 hover:text-amber-900 dark:hover:text-amber-200 border border-slate-200/80 dark:border-slate-700/80 hover:border-amber-300 dark:hover:border-amber-700/70 transition-colors'
    : 'inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-amber-950 dark:text-amber-100 bg-amber-100/80 dark:bg-amber-950/50 hover:bg-amber-200/80 dark:hover:bg-amber-900/60 border border-amber-300/80 dark:border-amber-700/70 transition-colors shadow-2xs';

  return (
    <a
      data-testid="kofi-support-link"
      href={KOFI_SUPPORT_URL}
      target="_blank"
      rel="noopener noreferrer"
      className={`${baseClasses}${className ? ` ${className}` : ''}`}
    >
      <Coffee className={compact ? 'w-3.5 h-3.5 text-amber-700 dark:text-amber-400' : 'w-4 h-4 text-amber-700 dark:text-amber-400'} />
      <span>{t('steunEnCredits.kofiKnopTekst')}</span>
      <ExternalLink className="w-3 h-3 opacity-60" aria-hidden="true" />
    </a>
  );
}

export function CreditsSection(): ReactElement {
  const { t } = useTranslation();

  return (
    <section
      data-testid="credits-bronnen-sectie"
      className="p-6 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-4"
    >
      <div className="flex items-center gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
        <BookOpen className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
        <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
          {t('steunEnCredits.creditsTitel')}
        </h2>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/70 space-y-1.5">
          <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {t('steunEnCredits.ccWeiNaam')}
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {t('steunEnCredits.ccWeiRol')}
          </p>
        </div>

        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/70 space-y-1.5">
          <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {t('steunEnCredits.koVijnNaam')}
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {t('steunEnCredits.koVijnRol')}
          </p>
        </div>

        <div
          data-testid="credits-kaart-maker"
          className="sm:col-span-2 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/70 space-y-1.5"
        >
          <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {t('steunEnCredits.dickSmitsNaam')}
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {t('steunEnCredits.dickSmitsRol')}
          </p>
        </div>
      </div>

      {isSupportLinkEnabled(KOFI_SUPPORT_URL) && (
        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-slate-600 dark:text-slate-300 flex items-start sm:items-center gap-2 leading-relaxed">
            <HeartHandshake className="w-4 h-4 shrink-0 text-amber-700 dark:text-amber-400 mt-0.5 sm:mt-0" />
            <span>{t('steunEnCredits.kofiBeschrijving')}</span>
          </p>
          <div className="shrink-0">
            <KofiSupportLink />
          </div>
        </div>
      )}
    </section>
  );
}
