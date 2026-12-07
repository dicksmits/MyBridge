import type { ReactElement } from 'react';
import { ExternalLink, HeartHandshake } from 'lucide-react';
import { BRIDGE_PLUS_URL } from '../../config/support';
import { useTranslation, type OndersteundeTaal } from '../../i18n';

export interface BridgePlusAttributionProps {
  variant: 'overview' | 'tournament';
  taal?: OndersteundeTaal;
  className?: string;
}

export function BridgePlusAttribution({
  variant,
  taal,
  className = '',
}: BridgePlusAttributionProps): ReactElement {
  const { t } = useTranslation(taal);

  if (variant === 'overview') {
    return (
      <aside
        data-testid="bridgeplus-overzicht-attributie"
        aria-label={t('bridgePlusAttributie.overzichtRegioAria')}
        className={`rounded-xl border border-emerald-200/80 dark:border-emerald-800/70 bg-white/95 dark:bg-slate-900/90 px-4 py-3 text-left space-y-1.5 shadow-2xs${
          className ? ` ${className}` : ''
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 min-w-0">
            <HeartHandshake
              className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0"
              aria-hidden="true"
            />
            <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
              {t('bridgePlusAttributie.overzichtTitel')}
            </span>
          </div>
          <a
            data-testid="bridgeplus-overzicht-link"
            href={BRIDGE_PLUS_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t('bridgePlusAttributie.websiteLinkAria')}
            className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0"
          >
            <span>{t('bridgePlusAttributie.websiteLinkLabel')}</span>
            <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
          </a>
        </div>
        <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
          {t('bridgePlusAttributie.overzichtTekst')}
        </p>
      </aside>
    );
  }

  return (
    <aside
      data-testid="bridgeplus-toernooi-attributie"
      aria-label={t('bridgePlusAttributie.toernooiRegioAria')}
      className={`rounded-xl border border-emerald-200/80 dark:border-emerald-800/70 bg-emerald-50/50 dark:bg-emerald-950/30 px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-800 dark:text-slate-200 shadow-2xs${
        className ? ` ${className}` : ''
      }`}
    >
      <div className="flex items-start sm:items-center gap-2 min-w-0">
        <HeartHandshake
          className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5 sm:mt-0"
          aria-hidden="true"
        />
        <p className="leading-relaxed">
          <strong className="font-bold text-slate-900 dark:text-slate-100">
            {t('bridgePlusAttributie.toernooiBronLabel')}
          </strong>
          {' — '}
          <span>{t('bridgePlusAttributie.toernooiDankwoord')}</span>
        </p>
      </div>
      <a
        data-testid="bridgeplus-toernooi-link"
        href={BRIDGE_PLUS_URL}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={t('bridgePlusAttributie.websiteLinkAria')}
        className="inline-flex items-center gap-1 font-semibold text-emerald-800 dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0 self-start sm:self-center"
      >
        <span>{t('bridgePlusAttributie.websiteLinkLabel')}</span>
        <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
      </a>
    </aside>
  );
}
