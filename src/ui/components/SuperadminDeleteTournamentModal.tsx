import type { ReactElement } from 'react';
import { AlertTriangle, Trash2, X } from 'lucide-react';
import { useTranslation } from '../../i18n';

export interface SuperadminDeleteTournamentTarget {
  id: string;
  title: string;
  status?: string;
}

export interface SuperadminDeleteTournamentModalProps {
  tournament: SuperadminDeleteTournamentTarget;
  isBusy: boolean;
  errorMsg: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}

export function SuperadminDeleteTournamentModal({
  tournament,
  isBusy,
  errorMsg,
  onCancel,
  onConfirm,
}: SuperadminDeleteTournamentModalProps): ReactElement {
  const { t } = useTranslation();
  const normalizedStatus = (tournament.status ?? '').trim().toUpperCase();
  const isRunning = normalizedStatus === 'RUNNING' || normalizedStatus === 'LOPEND';

  return (
    <div
      data-testid="superadmin-delete-tournament-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="superadmin-delete-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
    >
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl overflow-hidden text-xs">
        <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2 min-w-0">
            <Trash2 className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" aria-hidden="true" />
            <h3
              id="superadmin-delete-modal-title"
              className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate"
            >
              {t('superadmin.verwijderToernooiModalTitel')}
            </h3>
          </div>
          <button
            type="button"
            disabled={isBusy}
            aria-label={t('superadmin.annulerenKnop')}
            onClick={onCancel}
            className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
            {t('superadmin.verwijderToernooiBevestigTekst')}
          </p>

          <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3 py-2.5 space-y-1">
            <div className="font-bold text-slate-900 dark:text-slate-100 truncate">
              {tournament.title}
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-600 dark:text-slate-300">
              <span>
                {t('superadmin.toernooiStatusLabel')}:{' '}
                <strong className="font-semibold">{tournament.status || '—'}</strong>
              </span>
              <span className="font-mono break-all">ID: {tournament.id}</span>
            </div>
          </div>

          {isRunning && (
            <div
              data-testid="superadmin-delete-running-warning"
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-amber-400 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/50 px-3 py-2 text-amber-950 dark:text-amber-100"
            >
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{t('superadmin.verwijderToernooiLopendWaarschuwing')}</span>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              data-testid="superadmin-delete-modal-error"
              className="rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/50 px-3 py-2 text-red-900 dark:text-red-200"
            >
              {errorMsg}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              data-testid="superadmin-delete-cancel-btn"
              disabled={isBusy}
              onClick={onCancel}
              className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
            >
              {t('superadmin.annulerenKnop')}
            </button>
            <button
              type="button"
              data-testid="superadmin-delete-confirm-btn"
              disabled={isBusy}
              onClick={onConfirm}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-red-700 hover:bg-red-800 text-white font-bold cursor-pointer disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t('superadmin.verwijderToernooiDefinitiefKnop')}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
