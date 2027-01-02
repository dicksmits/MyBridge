import { useEffect, useState, type FormEvent, type ReactElement } from 'react';
import { AlertTriangle, CheckCircle2, Info, Loader2, RefreshCw, Trophy, X } from 'lucide-react';
import { useTranslation } from '../../i18n';
import {
  fetchChallengeBoard,
  formatChallengeContractDisplay,
  formatChallengeDate,
  formatChallengeImp,
  formatChallengeMpPct,
  formatChallengeScoreNs,
  formatChallengeSeatDisplay,
  getDefaultChallengeId,
  getOrCreateChallengePlayerId,
  resolveChallengeFieldSize,
  resolveChallengeWorkerUrl,
  saveChallengePlayerId,
  type ChallengeBoard,
  type ChallengeErrorCode,
  type ChallengeStandingEntry,
} from '../../network/challengeClient';

export type ChallengeSubmitStatus =
  | 'idle'
  | 'submitting'
  | 'submitted'
  | 'duplicate'
  | 'passed_out'
  | 'error';

function resolveChallengeErrorText(
  errorCode: ChallengeErrorCode | null | undefined,
  t: (key: string) => string,
  fallbackMessage?: string
): string {
  switch (errorCode) {
    case 'INVALID_URL':
      return t('challenge.foutInvalidUrl');
    case 'INVALID_BOARD_NO':
      return t('challenge.foutInvalidBoardNo');
    case 'INVALID_BOARD_HASH':
      return t('challenge.foutInvalidBoardHash');
    case 'MISSING_FIELDS':
      return t('challenge.foutMissingFields');
    case 'NETWORK_ERROR':
      return t('challenge.foutNetwerk');
    case 'INVALID_RESPONSE':
      return t('challenge.foutOngeldigAntwoord');
    default:
      return fallbackMessage?.trim() || errorCode || t('challenge.foutOngeldigAntwoord');
  }
}

export interface ChallengeLaunchModalProps {
  isOpen: boolean;
  initialWorkerUrl?: string;
  initialChallengeId?: string;
  initialBoardNo?: number;
  initialPlayerId?: string;
  onClose: () => void;
  onStartBoard: (payload: {
    board: ChallengeBoard;
    workerUrl: string;
    playerId: string;
  }) => void;
}

export function ChallengeLaunchModal({
  isOpen,
  initialWorkerUrl,
  initialChallengeId,
  initialBoardNo = 1,
  initialPlayerId,
  onClose,
  onStartBoard,
}: ChallengeLaunchModalProps): ReactElement | null {
  const { t } = useTranslation();
  const [workerUrl, setWorkerUrl] = useState<string>(() =>
    initialWorkerUrl?.trim()
      ? resolveChallengeWorkerUrl(initialWorkerUrl)
      : resolveChallengeWorkerUrl()
  );
  const [challengeId, setChallengeId] = useState<string>(
    () => initialChallengeId ?? getDefaultChallengeId()
  );
  const [boardNoInput, setBoardNoInput] = useState<string>(() => String(initialBoardNo));
  const [playerId, setPlayerId] = useState<string>(
    () => initialPlayerId ?? getOrCreateChallengePlayerId()
  );
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setWorkerUrl(
      initialWorkerUrl?.trim()
        ? resolveChallengeWorkerUrl(initialWorkerUrl)
        : resolveChallengeWorkerUrl()
    );
    setChallengeId(initialChallengeId ?? getDefaultChallengeId());
    setBoardNoInput(String(initialBoardNo));
    setPlayerId(initialPlayerId ?? getOrCreateChallengePlayerId());
    setErrorText(null);
    setIsLoading(false);
  }, [isOpen, initialWorkerUrl, initialChallengeId, initialBoardNo, initialPlayerId]);

  if (!isOpen) return null;

  const handleSubmit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (isLoading) return;

    const normalizedUrl = resolveChallengeWorkerUrl(workerUrl);
    if (!normalizedUrl) {
      setErrorText(t('challenge.foutInvalidUrl'));
      return;
    }
    const parsedBoardNo = Number.parseInt(boardNoInput.trim(), 10);
    if (!Number.isInteger(parsedBoardNo) || parsedBoardNo < 1) {
      setErrorText(t('challenge.foutInvalidBoardNo'));
      return;
    }
    const trimmedChallengeId = challengeId.trim();
    const trimmedPlayerId = playerId.trim();
    if (!trimmedChallengeId || !trimmedPlayerId) {
      setErrorText(t('challenge.foutMissingFields'));
      return;
    }

    setIsLoading(true);
    setErrorText(null);
    const result = await fetchChallengeBoard(trimmedChallengeId, parsedBoardNo, {
      workerUrl: normalizedUrl,
    });
    setIsLoading(false);

    if (!result.ok) {
      setErrorText(resolveChallengeErrorText(result.errorCode, t, result.errorMessage));
      return;
    }

    saveChallengePlayerId(trimmedPlayerId);
    onStartBoard({
      board: result.board,
      workerUrl: normalizedUrl,
      playerId: trimmedPlayerId,
    });
  };

  return (
    <div
      data-testid="challenge-launch-modal"
      role="dialog"
      aria-modal="true"
      aria-label={t('challenge.modalTitel')}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
      onClick={(ev) => {
        if (ev.target === ev.currentTarget && !isLoading) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#D4AF37]/20 dark:bg-amber-950/60 flex items-center justify-center text-[#8A6D14] dark:text-amber-300 shrink-0">
              <Trophy className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                {t('challenge.modalTitel')}
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-snug">
                {t('challenge.modalUitleg')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isLoading}
            aria-label={t('algemeen.sluiten')}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(ev) => void handleSubmit(ev)} className="space-y-3">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              {t('challenge.workerUrlLabel')}
            </span>
            <input
              type="url"
              data-testid="challenge-worker-url-input"
              value={workerUrl}
              onChange={(ev) => setWorkerUrl(ev.target.value)}
              placeholder={t('challenge.workerUrlPlaceholder')}
              required
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </label>

          <div className="grid grid-cols-3 gap-2.5">
            <label className="col-span-2 block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                {t('challenge.challengeIdLabel')}
              </span>
              <input
                type="text"
                data-testid="challenge-id-input"
                value={challengeId}
                onChange={(ev) => setChallengeId(ev.target.value)}
                required
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                {t('challenge.bordNummerLabel')}
              </span>
              <input
                type="number"
                min={1}
                step={1}
                data-testid="challenge-board-no-input"
                value={boardNoInput}
                onChange={(ev) => setBoardNoInput(ev.target.value)}
                required
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              {t('challenge.spelerIdLabel')}
            </span>
            <input
              type="text"
              data-testid="challenge-player-id-input"
              value={playerId}
              onChange={(ev) => setPlayerId(ev.target.value)}
              maxLength={48}
              required
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <span className="block text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
              {t('challenge.spelerIdHint')}
            </span>
          </label>

          <div
            data-testid="challenge-launch-error"
            role={errorText ? 'alert' : undefined}
            className={`min-h-[20px] text-xs font-medium text-rose-700 dark:text-rose-400 flex items-center gap-1.5 ${
              errorText ? 'opacity-100' : 'opacity-0 pointer-events-none'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>{errorText ?? '\u00A0'}</span>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
            >
              {t('challenge.annuleerKnop')}
            </button>
            <button
              type="submit"
              data-testid="challenge-start-btn"
              disabled={isLoading}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#1E5631] hover:bg-[#163E23] text-xs font-bold text-white cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed shadow-xs"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                  <span>{t('challenge.ladenBordLabel')}</span>
                </>
              ) : (
                <span>{t('challenge.startKnop')}</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export interface ChallengeStandingsCardProps {
  challengeId: string;
  boardNo: number;
  playerId: string;
  submitStatus: ChallengeSubmitStatus;
  serverScoreNs: number | null;
  submitErrorCode: ChallengeErrorCode | null;
  submitErrorMessage?: string;
  standings: readonly ChallengeStandingEntry[];
  fieldSize?: number | null;
  standingsLoading: boolean;
  standingsErrorCode: ChallengeErrorCode | null;
  standingsErrorMessage?: string;
  onRetrySubmit: () => void;
  onRefreshStandings: () => void;
  onNextBoard?: () => void;
  nextBoardLoading?: boolean;
  nextBoardErrorCode?: ChallengeErrorCode | null;
  nextBoardErrorMessage?: string;
  onExitChallenge?: () => void;
}

export function ChallengeStandingsCard({
  challengeId,
  boardNo,
  playerId,
  submitStatus,
  serverScoreNs,
  submitErrorCode,
  submitErrorMessage,
  standings,
  fieldSize = null,
  standingsLoading,
  standingsErrorCode,
  standingsErrorMessage,
  onRetrySubmit,
  onRefreshStandings,
  onNextBoard,
  nextBoardLoading = false,
  nextBoardErrorCode = null,
  nextBoardErrorMessage,
  onExitChallenge,
}: ChallengeStandingsCardProps): ReactElement {
  const { t, taal } = useTranslation();
  const effectiveFieldSize = resolveChallengeFieldSize(standings, fieldSize ?? undefined);

  return (
    <section
      data-testid="challenge-standings-card"
      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Trophy className="w-4 h-4 text-[#8A6D14] dark:text-amber-300 shrink-0" />
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {t('challenge.resultaatTitel')}
            </h3>
            <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums truncate">
              {challengeId} · {t('challenge.bordKortLabel', { boardNo })}
              {effectiveFieldSize > 0 && (
                <>
                  {' · '}
                  <span data-testid="challenge-field-size">
                    {t('challenge.veldGrootteLabel', { count: effectiveFieldSize })}
                  </span>
                </>
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="challenge-refresh-standings-btn"
            onClick={onRefreshStandings}
            disabled={standingsLoading}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3 h-3 ${standingsLoading ? 'animate-spin' : ''}`} />
            <span>{t('challenge.tussenstandVernieuwen')}</span>
          </button>
          {onNextBoard && (
            <button
              type="button"
              data-testid="challenge-next-board-btn"
              onClick={onNextBoard}
              disabled={nextBoardLoading}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#1E5631] hover:bg-[#163E23] text-[11px] font-bold text-white cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed whitespace-nowrap"
            >
              {nextBoardLoading ? (
                <>
                  <Loader2 className="w-3 h-3 animate-spin" />
                  <span>{t('challenge.volgendBordLaden', { boardNo: boardNo + 1 })}</span>
                </>
              ) : (
                <span>{t('challenge.volgendBordKnop', { boardNo: boardNo + 1 })}</span>
              )}
            </button>
          )}
          {onExitChallenge && (
            <button
              type="button"
              data-testid="challenge-exit-btn"
              onClick={onExitChallenge}
              className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[11px] font-semibold text-slate-800 dark:text-slate-100 cursor-pointer"
            >
              {t('challenge.verlatenKnop')}
            </button>
          )}
        </div>
      </div>

      {/* Submit status + server-side scoreNS (vaste min-hoogte tegen layout shift) */}
      <div className="min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          {submitStatus === 'submitting' && (
            <>
              <Loader2 className="w-4 h-4 animate-spin text-emerald-700 dark:text-emerald-400 shrink-0" />
              <span className="font-medium text-slate-700 dark:text-slate-200">
                {t('challenge.insturenBezig')}
              </span>
            </>
          )}
          {submitStatus === 'submitted' && (
            <>
              <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
              <span className="font-semibold text-emerald-800 dark:text-emerald-300">
                {t('challenge.verzondenMelding')}
              </span>
            </>
          )}
          {submitStatus === 'duplicate' && (
            <>
              <Info className="w-4 h-4 text-indigo-600 dark:text-indigo-300 shrink-0" />
              <span className="font-medium text-indigo-800 dark:text-indigo-200">
                {t('challenge.duplicaatMelding')}
              </span>
            </>
          )}
          {submitStatus === 'passed_out' && (
            <>
              <Info className="w-4 h-4 text-amber-600 dark:text-amber-300 shrink-0" />
              <span className="font-medium text-amber-800 dark:text-amber-200">
                {t('challenge.rondpasMelding')}
              </span>
            </>
          )}
          {submitStatus === 'error' && (
            <>
              <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
              <span className="font-medium text-rose-700 dark:text-rose-300">
                {resolveChallengeErrorText(submitErrorCode, t, submitErrorMessage)}
              </span>
            </>
          )}
          {submitStatus === 'idle' && (
            <button
              type="button"
              data-testid="challenge-submit-btn"
              onClick={onRetrySubmit}
              className="px-3 py-1.5 rounded-lg bg-[#1E5631] hover:bg-[#163E23] text-white font-semibold cursor-pointer"
            >
              {t('challenge.insturenKnop')}
            </button>
          )}
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {submitStatus === 'error' && (
            <button
              type="button"
              data-testid="challenge-retry-submit-btn"
              onClick={onRetrySubmit}
              className="px-3 py-1 rounded-lg bg-[#1E5631] hover:bg-[#163E23] text-white font-semibold cursor-pointer"
            >
              {t('challenge.insturenKnop')}
            </button>
          )}
          {serverScoreNs !== null && (
            <div className="flex items-baseline gap-1.5 tabular-nums">
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                {t('challenge.serverScoreLabel')}:
              </span>
              <span
                data-testid="challenge-server-score"
                className={`text-sm font-mono font-bold ${
                  serverScoreNs > 0
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : serverScoreNs < 0
                      ? 'text-rose-700 dark:text-rose-400'
                      : 'text-slate-800 dark:text-slate-100'
                }`}
              >
                {formatChallengeScoreNs(serverScoreNs)}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Next board error */}
      {nextBoardErrorCode && (
        <div
          role="alert"
          className="text-xs font-medium text-rose-700 dark:text-rose-300 flex items-center gap-1.5"
        >
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>{resolveChallengeErrorText(nextBoardErrorCode, t, nextBoardErrorMessage)}</span>
        </div>
      )}

      {/* Standings table */}
      {standingsErrorCode && (
        <div
          role="alert"
          className="text-xs font-medium text-rose-700 dark:text-rose-300 flex items-center gap-1.5"
        >
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>{resolveChallengeErrorText(standingsErrorCode, t, standingsErrorMessage)}</span>
        </div>
      )}

      {standingsLoading && standings.length === 0 ? (
        <div className="py-4 text-xs text-slate-500 dark:text-slate-400 flex items-center justify-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>{t('challenge.tussenstandLaden')}</span>
        </div>
      ) : standings.length === 0 ? (
        <p className="py-3 text-xs text-center text-slate-500 dark:text-slate-400">
          {t('challenge.tussenstandLeeg')}
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse tabular-nums">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400">
                <th className="py-1.5 px-2 text-left">{t('challenge.kolomPositie')}</th>
                <th className="py-1.5 px-2 text-left">{t('challenge.kolomSpeler')}</th>
                <th className="py-1.5 px-2 text-left whitespace-nowrap">{t('challenge.kolomDatum')}</th>
                <th className="py-1.5 px-2 text-left">{t('challenge.kolomContract')}</th>
                <th className="py-1.5 px-2 text-right">{t('challenge.kolomSlagen')}</th>
                <th className="py-1.5 px-2 text-right">{t('challenge.kolomScore')}</th>
                <th className="py-1.5 px-2 text-right whitespace-nowrap">{t('challenge.kolomMpPct')}</th>
                <th className="py-1.5 px-2 text-right whitespace-nowrap">{t('challenge.kolomImp')}</th>
              </tr>
            </thead>
            <tbody>
              {standings.map((entry, idx) => {
                const isOwn = entry.playerId === playerId;
                const impValue = typeof entry.imp === 'number' && Number.isFinite(entry.imp) ? entry.imp : null;
                return (
                  <tr
                    key={`${entry.playerId}-${entry.submittedAt}-${idx}`}
                    data-is-own-player={isOwn ? 'true' : 'false'}
                    aria-current={isOwn ? 'true' : undefined}
                    className={`border-b border-slate-100 dark:border-slate-800/70 ${
                      isOwn
                        ? 'bg-emerald-50 dark:bg-emerald-950/50 font-semibold text-emerald-950 dark:text-emerald-100'
                        : 'text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    <td className="py-1.5 px-2 font-mono">{idx + 1}</td>
                    <td className="py-1.5 px-2 truncate max-w-[180px]">
                      <span>{entry.playerId}</span>
                      {isOwn && (
                        <span
                          data-testid="challenge-own-player-badge"
                          className="ml-1.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300"
                        >
                          {t('challenge.eigenSpelerBadge')}
                        </span>
                      )}
                    </td>
                    <td className="py-1.5 px-2 font-mono whitespace-nowrap text-slate-600 dark:text-slate-300">
                      {formatChallengeDate(entry.submittedAt, taal)}
                    </td>
                    <td className="py-1.5 px-2 font-mono whitespace-nowrap">
                      {formatChallengeContractDisplay(entry.contract, entry.doubled, taal)}{' '}
                      {formatChallengeSeatDisplay(entry.declarer, taal)}
                      {entry.source === 'claim' && (
                        <span className="ml-1.5 text-[10px] font-sans font-semibold text-amber-700 dark:text-amber-300">
                          {t('challenge.bronClaim')}
                        </span>
                      )}
                    </td>
                    <td className="py-1.5 px-2 text-right font-mono">{entry.tricksWon.NS}</td>
                    <td
                      className={`py-1.5 px-2 text-right font-mono font-bold ${
                        entry.scoreNS > 0
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : entry.scoreNS < 0
                            ? 'text-rose-700 dark:text-rose-400'
                            : ''
                      }`}
                    >
                      {formatChallengeScoreNs(entry.scoreNS)}
                    </td>
                    <td className="py-1.5 px-2 text-right font-mono whitespace-nowrap">
                      {formatChallengeMpPct(entry.mpPct)}
                    </td>
                    <td
                      className={`py-1.5 px-2 text-right font-mono whitespace-nowrap font-semibold ${
                        impValue !== null && impValue > 0
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : impValue !== null && impValue < 0
                            ? 'text-rose-700 dark:text-rose-400'
                            : ''
                      }`}
                    >
                      {formatChallengeImp(entry.imp)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export interface ChallengeCompactOverlayHintProps {
  submitStatus: ChallengeSubmitStatus;
  serverScoreNs: number | null;
  fieldSize?: number | null;
  standings: readonly ChallengeStandingEntry[];
}

export function ChallengeCompactOverlayHint({
  submitStatus,
  serverScoreNs,
  fieldSize = null,
  standings,
}: ChallengeCompactOverlayHintProps): ReactElement {
  const { t } = useTranslation();
  const effectiveFieldSize = resolveChallengeFieldSize(standings, fieldSize ?? undefined);

  return (
    <div
      data-testid="eindscore-challenge-hint"
      className="min-h-[24px] px-2 py-1 rounded-lg bg-amber-50/90 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/70 text-[11px] text-amber-950 dark:text-amber-100 flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 tabular-nums"
    >
      {submitStatus === 'submitting' ? (
        <>
          <Loader2 className="w-3 h-3 animate-spin text-amber-700 dark:text-amber-300 shrink-0" />
          <span className="font-medium">{t('challenge.insturenBezig')}</span>
        </>
      ) : (
        <>
          <Trophy className="w-3 h-3 text-[#8A6D14] dark:text-amber-300 shrink-0" />
          {serverScoreNs !== null && (
            <span className="inline-flex items-baseline gap-1 font-semibold">
              <span>{t('challenge.serverScoreLabel')}:</span>
              <span
                data-testid="eindscore-challenge-server-score"
                className={`font-mono font-bold ${
                  serverScoreNs > 0
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : serverScoreNs < 0
                      ? 'text-rose-700 dark:text-rose-400'
                      : ''
                }`}
              >
                {formatChallengeScoreNs(serverScoreNs)}
              </span>
            </span>
          )}
          {effectiveFieldSize > 0 && (
            <span className="font-mono text-amber-800 dark:text-amber-200">
              {t('challenge.veldGrootteLabel', { count: effectiveFieldSize })}
            </span>
          )}
          <span className="font-medium">{t('challenge.tussenstandMobielHint')}</span>
        </>
      )}
    </div>
  );
}
