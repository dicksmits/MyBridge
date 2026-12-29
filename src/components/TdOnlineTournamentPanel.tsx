import { useState, useEffect, useCallback, type ReactElement } from 'react';
import { Check, Copy, RefreshCw, Shield, Trash2, X } from 'lucide-react';
import { useTranslation } from '../i18n';
import {
  OnlineTournamentApiError,
  deleteTournamentRegistration,
  fetchOnlineTournamentDetail,
  getOnlineTournamentErrorKey,
  updateOnlineTournament,
  updateTournamentRegistration,
  type OnlineAdmissionMode,
  type OnlineRegistration,
  type OnlineRegistrationStatus,
  type OnlineTournamentDetail,
  type OnlineTournamentFormat,
  type OnlineTournamentStatus,
} from '../network/onlineTournamentClient';

export interface TdOnlineTournamentPanelProps {
  workerUrl: string;
  tournamentId: string;
  tdToken: string;
  fetchImpl?: typeof fetch;
  initialDetail?: OnlineTournamentDetail;
  createdRecoveryCode?: string | null;
}

export function TdOnlineTournamentPanel({
  workerUrl,
  tournamentId,
  tdToken,
  fetchImpl,
  initialDetail,
  createdRecoveryCode = null,
}: TdOnlineTournamentPanelProps): ReactElement {
  const { t } = useTranslation();
  const opts = {
    ...(workerUrl ? { workerUrl } : {}),
    ...(fetchImpl ? { fetchImpl } : {}),
  };

  const [detail, setDetail] = useState<OnlineTournamentDetail | null>(initialDetail ?? null);
  const [isLoading, setIsLoading] = useState<boolean>(!initialDetail);
  const [isBusy, setIsBusy] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  // Bewerkbare instellingen
  const [title, setTitle] = useState<string>(initialDetail?.title ?? '');
  const [date, setDate] = useState<string>(initialDetail?.scheduledAt ?? initialDetail?.date ?? '');
  const [format, setFormat] = useState<OnlineTournamentFormat>(initialDetail?.format ?? 'MP');
  const [rounds, setRounds] = useState<string>(String(initialDetail?.rounds ?? 4));
  const [boardsPerRound, setBoardsPerRound] = useState<string>(
    String(initialDetail?.boardsPerRound ?? 4)
  );
  const [maxPairs, setMaxPairs] = useState<string>(
    initialDetail?.maxPairs ? String(initialDetail.maxPairs) : ''
  );
  const [admissionMode, setAdmissionMode] = useState<OnlineAdmissionMode>(
    initialDetail?.admissionMode ?? 'open'
  );
  const [joinCode, setJoinCode] = useState<string>('');
  const [status, setStatus] = useState<OnlineTournamentStatus>(initialDetail?.status ?? 'OPEN');

  // Inline partner bewerken
  const [editingPairId, setEditingPairId] = useState<string | null>(null);
  const [editingPartnerName, setEditingPartnerName] = useState<string>('');
  const [copiedRecovery, setCopiedRecovery] = useState<boolean>(false);

  const translateErr = useCallback(
    (err: unknown): string => {
      if (err instanceof OnlineTournamentApiError) {
        const key = getOnlineTournamentErrorKey(err.code);
        const base = t(`onlineTournaments.${key}` as Parameters<typeof t>[0]);
        if (key === 'errorGeneric' && err.code) {
          return err.message && err.message !== err.code
            ? `${base} (${err.code}: ${err.message})`
            : `${base} (${err.code})`;
        }
        return base;
      }
      if (err instanceof Error && err.message) return err.message;
      return t('onlineTournaments.errorGeneric');
    },
    [t]
  );

  const applyDetail = (d: OnlineTournamentDetail) => {
    setDetail(d);
    setTitle(d.title);
    setDate(d.scheduledAt ?? d.date ?? '');
    setFormat(d.format);
    setRounds(String(d.rounds));
    setBoardsPerRound(String(d.boardsPerRound));
    setMaxPairs(d.maxPairs ? String(d.maxPairs) : '');
    setAdmissionMode(d.admissionMode);
    setStatus(d.status);
  };

  const loadDetail = useCallback(async () => {
    if (!tournamentId || !tdToken) return;
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const loaded = await fetchOnlineTournamentDetail(tournamentId, {
        ...opts,
        tdToken,
      });
      applyDetail(loaded);
    } catch (err) {
      setErrorMsg(translateErr(err));
    } finally {
      setIsLoading(false);
    }
  }, [tournamentId, tdToken, workerUrl, fetchImpl, translateErr]);

  useEffect(() => {
    if (initialDetail) return;
    void loadDetail();
  }, [initialDetail, loadDetail]);

  const handleSaveSettings = async (): Promise<void> => {
    setIsBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const maxPairsNum = maxPairs.trim() ? Number(maxPairs) : null;
      await updateOnlineTournament(
        tournamentId,
        {
          title: title.trim() || undefined,
          ...(date.trim() ? { scheduledAt: date.trim(), date: date.trim() } : {}),
          format,
          rounds: Math.max(1, Number(rounds) || 1),
          boardsPerRound: Math.max(1, Number(boardsPerRound) || 1),
          maxPairs: maxPairsNum && Number.isFinite(maxPairsNum) ? maxPairsNum : null,
          admissionMode,
          ...(joinCode.trim() ? { joinCode: joinCode.trim() } : {}),
          status,
        },
        tdToken,
        opts
      );
      setJoinCode('');
      setNoticeMsg(t('onlineTournaments.tdInstellingenOpgeslagen'));
      await loadDetail();
    } catch (err) {
      setErrorMsg(translateErr(err));
    } finally {
      setIsBusy(false);
    }
  };

  const handleSetRegistrationStatus = async (
    reg: OnlineRegistration,
    nextStatus: OnlineRegistrationStatus
  ): Promise<void> => {
    setIsBusy(true);
    setErrorMsg(null);
    try {
      const updated = await updateTournamentRegistration(
        tournamentId,
        reg.pairId,
        { status: nextStatus },
        tdToken,
        'td',
        opts
      );
      setDetail((prev) =>
        prev
          ? {
              ...prev,
              registrations: prev.registrations.map((r) =>
                r.pairId === reg.pairId ? updated : r
              ),
            }
          : prev
      );
    } catch (err) {
      setErrorMsg(translateErr(err));
    } finally {
      setIsBusy(false);
    }
  };

  const handleSavePartnerEdit = async (reg: OnlineRegistration): Promise<void> => {
    setIsBusy(true);
    setErrorMsg(null);
    try {
      const updated = await updateTournamentRegistration(
        tournamentId,
        reg.pairId,
        { partnerName: editingPartnerName.trim() },
        tdToken,
        'td',
        opts
      );
      setDetail((prev) =>
        prev
          ? {
              ...prev,
              registrations: prev.registrations.map((r) =>
                r.pairId === reg.pairId ? updated : r
              ),
            }
          : prev
      );
      setEditingPairId(null);
      setEditingPartnerName('');
    } catch (err) {
      setErrorMsg(translateErr(err));
    } finally {
      setIsBusy(false);
    }
  };

  const handleDeleteRegistration = async (reg: OnlineRegistration): Promise<void> => {
    setIsBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      await deleteTournamentRegistration(tournamentId, reg.pairId, tdToken, 'td', opts);
      setDetail((prev) =>
        prev
          ? {
              ...prev,
              registrations: prev.registrations.filter((r) => r.pairId !== reg.pairId),
            }
          : prev
      );
      setNoticeMsg(t('onlineTournaments.verwijderdMelding'));
    } catch (err) {
      setErrorMsg(translateErr(err));
    } finally {
      setIsBusy(false);
    }
  };

  const handleCopyRecovery = async (): Promise<void> => {
    if (!createdRecoveryCode) return;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(createdRecoveryCode);
      }
    } catch {
      // Kopieerfout negeren
    }
    setCopiedRecovery(true);
    setTimeout(() => setCopiedRecovery(false), 2000);
  };

  const registrations = detail?.registrations ?? [];
  const pendingCount =
    detail?.pendingCount ?? registrations.filter((r) => r.status === 'PENDING').length;

  return (
    <section
      data-testid="td-online-tournament-panel"
      className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 space-y-4 shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {t('onlineTournaments.tdPaneelTitel')}
          </h3>
          {pendingCount > 0 && (
            <span className="px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700 text-[11px] font-bold text-amber-900 dark:text-amber-200 tabular-nums">
              {t('onlineTournaments.tdWachtendBadge').replace('{count}', String(pendingCount))}
            </span>
          )}
        </div>
        <button
          type="button"
          data-testid="td-online-refresh-btn"
          onClick={() => void loadDetail()}
          disabled={isLoading || isBusy}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-semibold cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          <span>{t('onlineTournaments.verversenKnop')}</span>
        </button>
      </div>

      {createdRecoveryCode && (
        <div
          data-testid="td-panel-recovery-card"
          className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700"
        >
          <div className="text-xs text-amber-950 dark:text-amber-100 space-y-0.5">
            <div className="font-bold">{t('onlineTournaments.tdHerstelTitel')}</div>
            <div className="font-mono text-sm tracking-widest font-extrabold">
              {createdRecoveryCode}
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleCopyRecovery()}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-700 hover:bg-amber-800 text-white text-xs font-semibold cursor-pointer"
          >
            {copiedRecovery ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>
              {copiedRecovery
                ? t('onlineTournaments.gekopieerdLabel')
                : t('onlineTournaments.kopieerKnop')}
            </span>
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="px-3 py-2 rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 text-xs text-red-900 dark:text-red-200">
          {errorMsg}
        </div>
      )}
      {noticeMsg && (
        <div className="px-3 py-2 rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-xs text-emerald-900 dark:text-emerald-200">
          {noticeMsg}
        </div>
      )}

      {/* Instellingen */}
      <div className="space-y-2.5 border-t border-slate-200 dark:border-slate-800 pt-3">
        <h4 className="text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
          {t('onlineTournaments.tdInstellingenTitel')}
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
          <label className="space-y-1">
            <span className="font-semibold text-slate-600 dark:text-slate-300">
              {t('onlineTournaments.veldTitel')}
            </span>
            <input
              type="text"
              data-testid="td-online-title-input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-slate-600 dark:text-slate-300">
              {t('onlineTournaments.tdStatusLabel')}
            </span>
            <select
              data-testid="td-online-status-select"
              value={status}
              onChange={(e) => setStatus(e.target.value as OnlineTournamentStatus)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              <option value="OPEN">{t('onlineTournaments.statusOpen')}</option>
              <option value="CLOSED">{t('onlineTournaments.statusClosed')}</option>
              <option value="RUNNING">{t('onlineTournaments.statusRunning')}</option>
              <option value="FINISHED">{t('onlineTournaments.statusFinished')}</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-slate-600 dark:text-slate-300">
              {t('onlineTournaments.veldToelating')}
            </span>
            <select
              data-testid="td-online-admission-select"
              value={admissionMode}
              onChange={(e) => setAdmissionMode(e.target.value === 'approval' ? 'approval' : 'open')}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              <option value="open">{t('onlineTournaments.toelatingOpen')}</option>
              <option value="approval">{t('onlineTournaments.toelatingGoedkeuring')}</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-slate-600 dark:text-slate-300">
              {t('onlineTournaments.veldJoinCode')}
            </span>
            <input
              type="text"
              data-testid="td-online-join-code-input"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value)}
              placeholder={t('onlineTournaments.tdJoinCodeNieuwPlaceholder')}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
            />
          </label>
        </div>
        <div className="flex flex-wrap items-end justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-end gap-2">
            <label className="space-y-1">
              <span className="font-semibold text-slate-600 dark:text-slate-300">
                {t('onlineTournaments.veldVorm')}
              </span>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value === 'IMP' ? 'IMP' : 'MP')}
                className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="MP">MP</option>
                <option value="IMP">IMP</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-600 dark:text-slate-300">
                {t('onlineTournaments.veldRonden')}
              </span>
              <input
                type="number"
                min={1}
                value={rounds}
                onChange={(e) => setRounds(e.target.value)}
                className="w-20 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 tabular-nums"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-600 dark:text-slate-300">
                {t('onlineTournaments.veldSpellenPerRonde')}
              </span>
              <input
                type="number"
                min={1}
                value={boardsPerRound}
                onChange={(e) => setBoardsPerRound(e.target.value)}
                className="w-20 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 tabular-nums"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-600 dark:text-slate-300">
                {t('onlineTournaments.veldMaxParen')}
              </span>
              <input
                type="number"
                min={2}
                value={maxPairs}
                onChange={(e) => setMaxPairs(e.target.value)}
                className="w-24 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 tabular-nums"
              />
            </label>
          </div>
          <button
            type="button"
            data-testid="td-online-save-settings-btn"
            disabled={isBusy}
            onClick={() => void handleSaveSettings()}
            className="px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold cursor-pointer disabled:opacity-50"
          >
            {t('onlineTournaments.opslaanKnop')}
          </button>
        </div>
      </div>

      {/* Deelnemers / inschrijvingen */}
      <div className="space-y-2 border-t border-slate-200 dark:border-slate-800 pt-3">
        <h4 className="text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
          {t('onlineTournaments.tdDeelnemersTitel')} ({registrations.length})
        </h4>
        {registrations.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t('onlineTournaments.tdGeenDeelnemers')}
          </p>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
            {registrations.map((reg) => {
              const isEditing = editingPairId === reg.pairId;
              return (
                <div
                  key={reg.pairId}
                  data-testid={`td-online-reg-${reg.pairId}`}
                  className="p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0 flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {reg.playerName}
                    </span>
                    <span className="text-slate-400">&amp;</span>
                    {isEditing ? (
                      <span className="inline-flex items-center gap-1">
                        <input
                          type="text"
                          data-testid={`td-online-partner-input-${reg.pairId}`}
                          value={editingPartnerName}
                          onChange={(e) => setEditingPartnerName(e.target.value)}
                          className="px-2 py-0.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                        />
                        <button
                          type="button"
                          data-testid={`td-online-partner-save-${reg.pairId}`}
                          onClick={() => void handleSavePartnerEdit(reg)}
                          className="px-2 py-0.5 rounded bg-emerald-700 text-white font-semibold cursor-pointer"
                        >
                          {t('onlineTournaments.opslaanKnop')}
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingPairId(null)}
                          className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        title={t('onlineTournaments.tdPartnerBewerken')}
                        data-testid={`td-online-partner-edit-${reg.pairId}`}
                        onClick={() => {
                          setEditingPairId(reg.pairId);
                          setEditingPartnerName(reg.partnerName ?? '');
                        }}
                        className="text-slate-700 dark:text-slate-300 hover:underline cursor-pointer"
                      >
                        {reg.partnerName || t('onlineTournaments.geenPartner')}
                      </button>
                    )}
                    <span
                      className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${
                        reg.status === 'APPROVED'
                          ? 'bg-emerald-100 text-emerald-900 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-700'
                          : reg.status === 'PENDING'
                            ? 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-700'
                            : 'bg-red-100 text-red-900 border-red-300 dark:bg-red-950/60 dark:text-red-200 dark:border-red-700'
                      }`}
                    >
                      {reg.status === 'APPROVED'
                        ? t('onlineTournaments.regStatusApproved')
                        : reg.status === 'PENDING'
                          ? t('onlineTournaments.regStatusPending')
                          : t('onlineTournaments.regStatusRejected')}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {reg.status === 'PENDING' && (
                      <>
                        <button
                          type="button"
                          data-testid={`td-online-approve-${reg.pairId}`}
                          disabled={isBusy}
                          onClick={() => void handleSetRegistrationStatus(reg, 'APPROVED')}
                          className="px-2.5 py-1 rounded bg-emerald-700 hover:bg-emerald-800 text-white font-semibold cursor-pointer disabled:opacity-50"
                        >
                          {t('onlineTournaments.tdGoedkeurenKnop')}
                        </button>
                        <button
                          type="button"
                          data-testid={`td-online-reject-${reg.pairId}`}
                          disabled={isBusy}
                          onClick={() => void handleSetRegistrationStatus(reg, 'REJECTED')}
                          className="px-2.5 py-1 rounded bg-amber-700 hover:bg-amber-800 text-white font-semibold cursor-pointer disabled:opacity-50"
                        >
                          {t('onlineTournaments.tdWeigerenKnop')}
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      data-testid={`td-online-delete-${reg.pairId}`}
                      aria-label={t('onlineTournaments.tdVerwijderenKnop')}
                      disabled={isBusy}
                      onClick={() => void handleDeleteRegistration(reg)}
                      className="p-1.5 rounded border border-red-300 dark:border-red-800 text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
