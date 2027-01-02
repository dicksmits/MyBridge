import { useState, type FormEvent, type ReactElement } from 'react';
import { Flag, X } from 'lucide-react';
import { useTranslation } from '../i18n';
import {
  TD_CALL_REASON_CODES,
  type TdCallReasonCode,
} from './onlineTournamentClient';

export interface CallTdModalProps {
  open: boolean;
  boardNo: number | null | undefined;
  busy: boolean;
  error: string | null;
  onCancel: () => void;
  onSubmit: (payload: { reasonCode: TdCallReasonCode; reasonLabel: string; note: string }) => void;
}

const REASON_KEY_MAP: Record<TdCallReasonCode, string> = {
  WRONG_BID: 'liveTable.roepTdRedenWrongBid',
  REVOKE: 'liveTable.roepTdRedenRevoke',
  MISEXPLANATION: 'liveTable.roepTdRedenMisexplanation',
  SLOW_PLAY: 'liveTable.roepTdRedenSlowPlay',
  CONNECTION: 'liveTable.roepTdRedenConnection',
  OTHER: 'liveTable.roepTdRedenOther',
};

export function CallTdModal({
  open,
  boardNo,
  busy,
  error,
  onCancel,
  onSubmit,
}: CallTdModalProps): ReactElement | null {
  const { t } = useTranslation();
  const [reasonCode, setReasonCode] = useState<TdCallReasonCode>('WRONG_BID');
  const [note, setNote] = useState<string>('');

  if (!open) return null;

  const handleSubmit = (e: FormEvent): void => {
    e.preventDefault();
    if (busy) return;
    onSubmit({
      reasonCode,
      reasonLabel: t(REASON_KEY_MAP[reasonCode]),
      note: note.trim(),
    });
  };

  return (
    <div
      data-testid="live-call-td-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="live-call-td-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-xl border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xl p-4 sm:p-5 space-y-3"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Flag className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
            <h2
              id="live-call-td-modal-title"
              className="text-sm sm:text-base font-bold truncate"
            >
              {t('liveTable.roepTdModalTitel')}
              {typeof boardNo === 'number' && boardNo > 0 ? ` — #${boardNo}` : ''}
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            aria-label={t('liveTable.roepTdAnnulerenKnop')}
            className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <label className="block space-y-1 text-xs">
          <span className="font-semibold text-slate-700 dark:text-slate-200">
            {t('liveTable.roepTdRedenLabel')}
          </span>
          <select
            data-testid="live-call-td-reason-select"
            value={reasonCode}
            disabled={busy}
            onChange={(e) => setReasonCode(e.target.value as TdCallReasonCode)}
            className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-medium"
          >
            {TD_CALL_REASON_CODES.map((code) => (
              <option key={code} value={code}>
                {t(REASON_KEY_MAP[code])}
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1 text-xs">
          <span className="font-semibold text-slate-700 dark:text-slate-200">
            {t('liveTable.roepTdOpmerkingLabel')}
          </span>
          <textarea
            data-testid="live-call-td-note-input"
            value={note}
            disabled={busy}
            rows={3}
            maxLength={240}
            onChange={(e) => setNote(e.target.value)}
            placeholder={t('liveTable.roepTdOpmerkingPlaceholder')}
            className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs resize-none"
          />
        </label>

        <div className="min-h-[20px]">
          {error && (
            <p
              data-testid="live-call-td-error"
              role="alert"
              className="text-xs font-medium text-red-700 dark:text-red-400"
            >
              {error}
            </p>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            data-testid="live-call-td-cancel-btn"
            disabled={busy}
            onClick={onCancel}
            className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
          >
            {t('liveTable.roepTdAnnulerenKnop')}
          </button>
          <button
            type="submit"
            data-testid="live-call-td-submit-btn"
            disabled={busy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            <Flag className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{t('liveTable.roepTdVersturenKnop')}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
