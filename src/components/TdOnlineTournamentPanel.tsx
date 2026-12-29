import { useState, useEffect, useCallback, type ReactElement } from 'react';
import { Check, Copy, Link2, MessageCircle, RefreshCw, Shield, Trash2, X } from 'lucide-react';
import { useTranslation } from '../i18n';
import {
  OnlineTournamentApiError,
  buildOnlineTournamentShareUrl,
  buildWhatsAppShareUrl,
  deleteTournamentRegistration,
  fetchOnlineTournamentDetail,
  getOnlineTournamentErrorKey,
  isoToEuropeanDateAndTime,
  parseEuropeanDateTimeToIso,
  updateOnlineTournament,
  updateTournamentRegistration,
  type OnlineAdmissionMode,
  type OnlineRegistration,
  type OnlineRegistrationStatus,
  type OnlineTournamentDetail,
  type OnlineTournamentFormat,
  type OnlineTournamentStatus,
  type OnlineTournamentSummary,
} from '../network/onlineTournamentClient';
import { EuropeanDateTimePicker } from '../ui/components/EuropeanDateTimePicker';

export interface TdOnlineTournamentPanelProps {
  workerUrl: string;
  tournamentId: string;
  tdToken: string;
  fetchImpl?: typeof fetch;
  initialDetail?: OnlineTournamentDetail;
  createdRecoveryCode?: string | null;
  playerBaseUrl?: string;
  refreshKey?: number;
  onStatusChange?: (status: OnlineTournamentStatus, updated: OnlineTournamentSummary) => void;
}

const STATUS_OPTIONS: readonly OnlineTournamentStatus[] = [
  'OPEN',
  'CLOSED',
  'RUNNING',
  'FINISHED',
] as const;

export function TdOnlineTournamentPanel({
  workerUrl,
  tournamentId,
  tdToken,
  fetchImpl,
  initialDetail,
  createdRecoveryCode = null,
  playerBaseUrl,
  refreshKey = 0,
  onStatusChange,
}: TdOnlineTournamentPanelProps): ReactElement {
  const { t } = useTranslation();
  const opts = {
    ...(workerUrl ? { workerUrl } : {}),
    ...(fetchImpl ? { fetchImpl } : {}),
  };

  const initialParts = isoToEuropeanDateAndTime(initialDetail?.scheduledAt ?? initialDetail?.date);

  const [detail, setDetail] = useState<OnlineTournamentDetail | null>(initialDetail ?? null);
  const [isLoading, setIsLoading] = useState<boolean>(!initialDetail);
  const [isBusy, setIsBusy] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  // Bewerkbare instellingen
  const [title, setTitle] = useState<string>(initialDetail?.title ?? '');
  const [dateStr, setDateStr] = useState<string>(initialParts.date);
  const [timeStr, setTimeStr] = useState<string>(initialParts.time);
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

  // Inline partner bewerken & kopieer-feedback
  const [editingPairId, setEditingPairId] = useState<string | null>(null);
  const [editingPartnerName, setEditingPartnerName] = useState<string>('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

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

  const applyDetail = useCallback((d: OnlineTournamentDetail) => {
    const parts = isoToEuropeanDateAndTime(d.scheduledAt ?? d.date);
    setDetail(d);
    setTitle(d.title);
    setDateStr(parts.date);
    setTimeStr(parts.time);
    setFormat(d.format);
    setRounds(String(d.rounds));
    setBoardsPerRound(String(d.boardsPerRound));
    setMaxPairs(d.maxPairs ? String(d.maxPairs) : '');
    setAdmissionMode(d.admissionMode);
    setStatus(d.status);
  }, []);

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
  }, [tournamentId, tdToken, workerUrl, fetchImpl, applyDetail, translateErr]);

  useEffect(() => {
    if (initialDetail && refreshKey === 0) return;
    void loadDetail();
  }, [initialDetail, refreshKey, loadDetail]);

  const handleCopyText = async (value: string, key: string): Promise<void> => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
      }
    } catch {
      // Kopieerfout negeren in sandbox iframe
    }
    setCopiedKey(key);
    setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 2000);
  };

  const statusLabelFor = (s: OnlineTournamentStatus): string => {
    switch (s) {
      case 'OPEN':
        return t('onlineTournaments.statusOpen');
      case 'CLOSED':
        return t('onlineTournaments.statusClosed');
      case 'RUNNING':
        return t('onlineTournaments.statusRunning');
      case 'FINISHED':
        return t('onlineTournaments.statusFinished');
    }
  };

  const statusHelpFor = (s: OnlineTournamentStatus): string => {
    switch (s) {
      case 'OPEN':
        return t('onlineTournaments.statusUitlegOpen');
      case 'CLOSED':
        return t('onlineTournaments.statusUitlegClosed');
      case 'RUNNING':
        return t('onlineTournaments.statusUitlegRunning');
      case 'FINISHED':
        return t('onlineTournaments.statusUitlegFinished');
    }
  };

  const handleImmediateStatusChange = async (nextStatus: OnlineTournamentStatus): Promise<void> => {
    if (isBusy) return;
    setIsBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const updated = await updateOnlineTournament(
        tournamentId,
        { status: nextStatus },
        tdToken,
        opts
      );
      setStatus(updated.status);
      setDetail((prev) => (prev ? { ...prev, ...updated } : prev));
      onStatusChange?.(updated.status, updated);
      setNoticeMsg(
        t('onlineTournaments.tdStatusBijgewerkt').replace('{status}', statusLabelFor(updated.status))
      );
      await loadDetail();
    } catch (err) {
      setErrorMsg(translateErr(err));
    } finally {
      setIsBusy(false);
    }
  };

  const handleSaveSettings = async (): Promise<void> => {
    let scheduledIso: string | undefined;
    if (dateStr.trim()) {
      const parsedIso = parseEuropeanDateTimeToIso(dateStr, timeStr || '19:30');
      if (!parsedIso) {
        setErrorMsg(t('onlineTournaments.foutOngeldigeDatumTijd'));
        return;
      }
      scheduledIso = parsedIso;
    }

    setIsBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const maxPairsNum = maxPairs.trim() ? Number(maxPairs) : null;
      const updated = await updateOnlineTournament(
        tournamentId,
        {
          title: title.trim() || undefined,
          ...(scheduledIso ? { scheduledAt: scheduledIso, date: scheduledIso } : {}),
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
      onStatusChange?.(updated.status, updated);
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
      const trimmedPartner = editingPartnerName.trim();
      const updated = await updateTournamentRegistration(
        tournamentId,
        reg.pairId,
        {
          playerName: reg.playerName,
          ...(trimmedPartner ? { partnerName: trimmedPartner } : {}),
        },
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

  const shareUrl = buildOnlineTournamentShareUrl(tournamentId, playerBaseUrl);
  const tournamentShareText = `${title || detail?.title || tournamentId} — ${shareUrl}`;
  const tournamentWaUrl = buildWhatsAppShareUrl(tournamentShareText);

  const registrations = detail?.registrations ?? [];
  const pendingCount =
    detail?.pendingCount ?? registrations.filter((r) => r.status === 'PENDING').length;

  return (
    <section
      data-testid="td-online-tournament-panel"
      className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 space-y-4 shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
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
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            data-testid="td-online-copy-tournament-link-btn"
            onClick={() => void handleCopyText(shareUrl, 'tourney-link')}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold cursor-pointer"
          >
            {copiedKey === 'tourney-link' ? (
              <Check className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
            ) : (
              <Link2 className="w-3.5 h-3.5" />
            )}
            <span>
              {copiedKey === 'tourney-link'
                ? t('onlineTournaments.gekopieerdLabel')
                : t('onlineTournaments.kopieerLinkKnop')}
            </span>
          </button>
          <a
            data-testid="td-online-whatsapp-tournament-link"
            href={tournamentWaUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-900 dark:text-emerald-200 text-xs font-semibold"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>{t('onlineTournaments.deelViaWhatsAppKnop')}</span>
          </a>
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
      </div>

      {/* Directe statusknoppen (PATCH /tournaments/:id met X-TD-Token) */}
      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 p-3 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
            {t('onlineTournaments.tdStatusLabel')}
          </span>
          <span className="text-[11px] text-slate-600 dark:text-slate-400">
            {statusHelpFor(status)}
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {STATUS_OPTIONS.map((opt) => {
            const active = status === opt;
            const activeClass =
              opt === 'OPEN'
                ? 'bg-emerald-700 text-white border-emerald-700'
                : opt === 'CLOSED'
                  ? 'bg-amber-700 text-white border-amber-700'
                  : opt === 'RUNNING'
                    ? 'bg-sky-700 text-white border-sky-700'
                    : 'bg-slate-700 text-white border-slate-700';
            return (
              <button
                key={opt}
                type="button"
                data-testid={`td-online-status-btn-${opt}`}
                aria-pressed={active}
                disabled={isBusy}
                onClick={() => void handleImmediateStatusChange(opt)}
                className={`px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer transition-colors disabled:opacity-60 ${
                  active
                    ? `${activeClass} ring-2 ring-offset-1 ring-slate-400/40 dark:ring-offset-slate-900`
                    : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {statusLabelFor(opt)}
              </button>
            );
          })}
        </div>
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
            onClick={() => void handleCopyText(createdRecoveryCode, 'td-recovery')}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-700 hover:bg-amber-800 text-white text-xs font-semibold cursor-pointer"
          >
            {copiedKey === 'td-recovery' ? (
              <Check className="w-3.5 h-3.5" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            <span>
              {copiedKey === 'td-recovery'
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
      <div className="space-y-3 border-t border-slate-200 dark:border-slate-800 pt-3">
        <h4 className="text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
          {t('onlineTournaments.tdInstellingenTitel')}
        </h4>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <label className="space-y-1 sm:col-span-2">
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
          <div className="space-y-2">
            <EuropeanDateTimePicker
              dateValue={dateStr}
              timeValue={timeStr}
              onDateChange={setDateStr}
              onTimeChange={setTimeStr}
              dateTestId="td-online-date-input"
              timeTestId="td-online-time-input"
              calendarButtonTestId="td-online-date-calendar-btn"
              compact
            />
          </div>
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
              const pairLabel = reg.partnerName
                ? `${reg.playerName} & ${reg.partnerName}`
                : reg.playerName;
              const pairWaUrl = buildWhatsAppShareUrl(
                `${title || detail?.title || tournamentId} (${pairLabel}) — ${shareUrl}`
              );
              const pairCopyKey = `pair-link-${reg.pairId}`;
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

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      data-testid={`td-online-copy-link-${reg.pairId}`}
                      onClick={() => void handleCopyText(shareUrl, pairCopyKey)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold cursor-pointer"
                    >
                      {copiedKey === pairCopyKey ? (
                        <Check className="w-3 h-3 text-emerald-700 dark:text-emerald-400" />
                      ) : (
                        <Link2 className="w-3 h-3" />
                      )}
                      <span>
                        {copiedKey === pairCopyKey
                          ? t('onlineTournaments.gekopieerdLabel')
                          : t('onlineTournaments.kopieerLinkKnop')}
                      </span>
                    </button>
                    <a
                      data-testid={`td-online-whatsapp-link-${reg.pairId}`}
                      href={pairWaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={t('onlineTournaments.deelViaWhatsAppKnop')}
                      title={t('onlineTournaments.deelViaWhatsAppKnop')}
                      className="inline-flex items-center justify-center p-1.5 rounded border border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                    </a>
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
