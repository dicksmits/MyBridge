import { useState, type FormEvent, type ReactElement } from 'react';
import {
  ArrowLeft,
  ArrowRightLeft,
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  Mail,
  Plus,
  RefreshCw,
  RotateCcw,
  Shield,
  Trash2,
  X,
} from 'lucide-react';
import { useTranslation } from '../../i18n';
import { getWorkerBaseUrl } from '../../config/network';
import {
  SuperadminApiError,
  buildSafeMailtoUrl,
  clearSuperadminSessionKey,
  createSuperadminTd,
  deleteSuperadminTd,
  deleteSuperadminTournament,
  fetchSuperadminTds,
  fetchSuperadminTournaments,
  generateSecurePassword,
  loadSuperadminSessionKey,
  resetSuperadminTdPassword,
  saveSuperadminSessionKey,
  transferSuperadminTournament,
  type SuperadminTdRecord,
  type SuperadminTournamentRecord,
} from '../../network/superadminClient';
import { cleanupLocalStorageForTournament } from '../../network/onlineTournamentClient';
import {
  SuperadminDeleteTournamentModal,
  type SuperadminDeleteTournamentTarget,
} from './SuperadminDeleteTournamentModal';

export interface SuperadminTdPanelProps {
  initialWorkerUrl?: string;
  initialAdminKey?: string;
  initialTds?: SuperadminTdRecord[];
  initialTournaments?: SuperadminTournamentRecord[];
  fetchImpl?: typeof fetch;
  onExit: () => void;
}

interface OneTimeCredentialNotice {
  tdId: string;
  email: string;
  name: string;
  password: string;
  kind: 'created' | 'reset';
}

export function SuperadminTdPanel({
  initialWorkerUrl,
  initialAdminKey,
  initialTds,
  initialTournaments,
  fetchImpl,
  onExit,
}: SuperadminTdPanelProps): ReactElement {
  const { t } = useTranslation();

  const [workerUrl, setWorkerUrl] = useState<string>(
    () => (initialWorkerUrl?.trim() || getWorkerBaseUrl()).replace(/\/+$/, '')
  );
  // Alleen sessionStorage / geheugen; nooit localStorage of hardcoded.
  const [adminKeyInput, setAdminKeyInput] = useState<string>(
    () => initialAdminKey?.trim() || loadSuperadminSessionKey()
  );
  const [activeAdminKey, setActiveAdminKey] = useState<string>(
    () => initialAdminKey?.trim() ?? ''
  );
  const [showAdminKey, setShowAdminKey] = useState<boolean>(false);

  const [tds, setTds] = useState<SuperadminTdRecord[]>(() => initialTds ?? []);
  const [tournaments, setTournaments] = useState<SuperadminTournamentRecord[]>(
    () => initialTournaments ?? []
  );
  const [tournamentsLoading, setTournamentsLoading] = useState<boolean>(false);
  const [tournamentsError, setTournamentsError] = useState<string | null>(null);
  const [transferTargets, setTransferTargets] = useState<Record<string, string>>({});
  const [transferBusyId, setTransferBusyId] = useState<string | null>(null);
  const [deleteTournamentTarget, setDeleteTournamentTarget] =
    useState<SuperadminDeleteTournamentTarget | null>(null);
  const [deleteTournamentBusy, setDeleteTournamentBusy] = useState<boolean>(false);
  const [deleteTournamentError, setDeleteTournamentError] = useState<string | null>(null);

  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isBusy, setIsBusy] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  const [newTdId, setNewTdId] = useState<string>('');
  const [newEmail, setNewEmail] = useState<string>('');
  const [newName, setNewName] = useState<string>('');
  const [newPassword, setNewPassword] = useState<string>('');
  const [showNewPassword, setShowNewPassword] = useState<boolean>(false);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmResetId, setConfirmResetId] = useState<string | null>(null);
  const [oneTimeCred, setOneTimeCred] = useState<OneTimeCredentialNotice | null>(null);
  const [copiedPassword, setCopiedPassword] = useState<boolean>(false);

  const isUnlocked = Boolean(activeAdminKey);

  const formatError = (err: unknown): string => {
    if (err instanceof SuperadminApiError) {
      if (err.status === 401 || err.status === 403) {
        return t('superadmin.foutOngeldigeSleutel');
      }
      return `${t('superadmin.foutAlgemeen')} (${err.code})`;
    }
    if (err instanceof Error && err.message) {
      return `${t('superadmin.foutAlgemeen')} (${err.message})`;
    }
    return t('superadmin.foutAlgemeen');
  };

  const loadTournaments = async (keyToUse: string, urlToUse: string): Promise<void> => {
    setTournamentsLoading(true);
    setTournamentsError(null);
    try {
      const list = await fetchSuperadminTournaments({
        workerUrl: urlToUse,
        adminKey: keyToUse,
        ...(fetchImpl ? { fetchImpl } : {}),
      });
      setTournaments(list);
    } catch (err) {
      if (
        err instanceof SuperadminApiError &&
        (err.status === 404 || err.status === 405 || err.status === 501)
      ) {
        setTournamentsError(t('superadmin.toernooienNietBeschikbaarMelding'));
      } else {
        setTournamentsError(formatError(err));
      }
    } finally {
      setTournamentsLoading(false);
    }
  };

  const loadList = async (keyToUse: string, urlToUse: string): Promise<boolean> => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const list = await fetchSuperadminTds({
        workerUrl: urlToUse,
        adminKey: keyToUse,
        ...(fetchImpl ? { fetchImpl } : {}),
      });
      setTds(list);
      return true;
    } catch (err) {
      setErrorMsg(formatError(err));
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const handleRefreshAll = async (keyToUse: string, urlToUse: string): Promise<boolean> => {
    const ok = await loadList(keyToUse, urlToUse);
    if (ok) {
      await loadTournaments(keyToUse, urlToUse);
    }
    return ok;
  };

  const handleUnlockSubmit = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    const cleanKey = adminKeyInput.trim();
    const cleanUrl = workerUrl.trim().replace(/\/+$/, '');
    if (!cleanKey || !cleanUrl) {
      setErrorMsg(t('superadmin.foutSleutelVereist'));
      return;
    }
    setNoticeMsg(null);
    const ok = await handleRefreshAll(cleanKey, cleanUrl);
    if (ok) {
      setActiveAdminKey(cleanKey);
      saveSuperadminSessionKey(cleanKey);
    }
  };

  const handleLock = (): void => {
    clearSuperadminSessionKey();
    setActiveAdminKey('');
    setAdminKeyInput('');
    setTds([]);
    setTournaments([]);
    setTournamentsError(null);
    setTransferTargets({});
    setTransferBusyId(null);
    setOneTimeCred(null);
    setConfirmDeleteId(null);
    setConfirmResetId(null);
    setErrorMsg(null);
    setNoticeMsg(t('superadmin.sleutelGewistMelding'));
  };

  const handleCreateTd = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    if (!activeAdminKey || isBusy) return;
    const tdId = newTdId.trim();
    const email = newEmail.trim();
    const name = newName.trim();
    const password = newPassword || generateSecurePassword(16);
    if (!tdId || !email || !name) {
      setErrorMsg(t('superadmin.foutVeldenVereist'));
      return;
    }
    setIsBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const created = await createSuperadminTd(
        { tdId, email, name, password },
        {
          workerUrl,
          adminKey: activeAdminKey,
          ...(fetchImpl ? { fetchImpl } : {}),
        }
      );
      setOneTimeCred({
        tdId: created.tdId,
        email: created.email || email,
        name: created.name || name,
        password,
        kind: 'created',
      });
      setCopiedPassword(false);
      setNewTdId('');
      setNewEmail('');
      setNewName('');
      setNewPassword('');
      setNoticeMsg(t('superadmin.tdAangemaaktMelding'));
      await loadList(activeAdminKey, workerUrl);
    } catch (err) {
      setErrorMsg(formatError(err));
    } finally {
      setIsBusy(false);
    }
  };

  const handleDeleteTd = async (tdId: string): Promise<void> => {
    if (!activeAdminKey || isBusy) return;
    setIsBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      await deleteSuperadminTd(tdId, {
        workerUrl,
        adminKey: activeAdminKey,
        ...(fetchImpl ? { fetchImpl } : {}),
      });
      setConfirmDeleteId(null);
      if (oneTimeCred?.tdId === tdId) {
        setOneTimeCred(null);
      }
      setNoticeMsg(t('superadmin.tdVerwijderdMelding'));
      await loadList(activeAdminKey, workerUrl);
    } catch (err) {
      setErrorMsg(formatError(err));
    } finally {
      setIsBusy(false);
    }
  };

  const handleResetPassword = async (td: SuperadminTdRecord): Promise<void> => {
    if (!activeAdminKey || isBusy) return;
    const generatedPassword = generateSecurePassword(16);
    setIsBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const res = await resetSuperadminTdPassword(td.tdId, generatedPassword, {
        workerUrl,
        adminKey: activeAdminKey,
        ...(fetchImpl ? { fetchImpl } : {}),
      });
      if (!res.ok) {
        if (res.code === 'ENDPOINT_NOT_AVAILABLE') {
          setErrorMsg(t('superadmin.resetNietBeschikbaarMelding'));
        } else {
          setErrorMsg(`${t('superadmin.foutAlgemeen')} (${res.message})`);
        }
        return;
      }
      setConfirmResetId(null);
      setOneTimeCred({
        tdId: td.tdId,
        email: td.email,
        name: td.name,
        password: res.password ?? generatedPassword,
        kind: 'reset',
      });
      setCopiedPassword(false);
      setNoticeMsg(t('superadmin.wachtwoordGeresetMelding'));
    } catch (err) {
      setErrorMsg(formatError(err));
    } finally {
      setIsBusy(false);
    }
  };

  const handleTransferTournament = async (
    tournament: SuperadminTournamentRecord
  ): Promise<void> => {
    if (!activeAdminKey || isBusy || transferBusyId) return;
    const targetTdId = (transferTargets[tournament.id] ?? '').trim();
    if (!targetTdId || targetTdId === tournament.tdId) return;
    setTransferBusyId(tournament.id);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      await transferSuperadminTournament(tournament.id, targetTdId, {
        workerUrl,
        adminKey: activeAdminKey,
        ...(fetchImpl ? { fetchImpl } : {}),
      });
      const targetTd = tds.find((item) => item.tdId === targetTdId);
      setNoticeMsg(
        t('superadmin.toernooiOvergedragenMelding')
          .replace('{title}', tournament.title)
          .replace('{td}', targetTd ? `${targetTd.name} (${targetTd.tdId})` : targetTdId)
      );
      setTransferTargets((prev) => {
        const next = { ...prev };
        delete next[tournament.id];
        return next;
      });
      await loadTournaments(activeAdminKey, workerUrl);
    } catch (err) {
      setErrorMsg(formatError(err));
    } finally {
      setTransferBusyId(null);
    }
  };

  const handleConfirmDeleteTournament = async (): Promise<void> => {
    if (!deleteTournamentTarget || !activeAdminKey) return;
    setDeleteTournamentBusy(true);
    setDeleteTournamentError(null);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      await deleteSuperadminTournament(deleteTournamentTarget.id, {
        workerUrl,
        adminKey: activeAdminKey,
        fetchImpl,
      });
      cleanupLocalStorageForTournament(deleteTournamentTarget.id);
      setTournaments((prev) => prev.filter((item) => item.id !== deleteTournamentTarget.id));
      setNoticeMsg(
        t('superadmin.toernooiVerwijderdMelding').replace('{title}', deleteTournamentTarget.title)
      );
      setDeleteTournamentTarget(null);
    } catch (err) {
      setDeleteTournamentError(formatError(err));
    } finally {
      setDeleteTournamentBusy(false);
    }
  };

  const resolveCurrentTdLabel = (tournament: SuperadminTournamentRecord): string => {
    const matched = tournament.tdId
      ? tds.find((item) => item.tdId === tournament.tdId)
      : undefined;
    if (matched) return `${matched.name} (${matched.tdId})`;
    if (tournament.tdName && tournament.tdId) {
      return `${tournament.tdName} (${tournament.tdId})`;
    }
    if (tournament.tdName) return tournament.tdName;
    if (tournament.tdEmail) return tournament.tdEmail;
    if (tournament.tdId) return tournament.tdId;
    return '—';
  };

  const formatTournamentDate = (rawDate?: string): string => {
    if (!rawDate) return '—';
    const trimmed = rawDate.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
    const parsed = new Date(trimmed);
    if (Number.isNaN(parsed.getTime())) return trimmed;
    return parsed.toISOString().slice(0, 10);
  };

  const handleCopyOneTimePassword = async (): Promise<void> => {
    if (!oneTimeCred) return;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(oneTimeCred.password);
      }
      setCopiedPassword(true);
      setTimeout(() => setCopiedPassword(false), 2000);
    } catch {
      // Kopieerfout negeren in sandbox iframe
    }
  };

  const oneTimeMailtoUrl = oneTimeCred
    ? buildSafeMailtoUrl({
        to: [oneTimeCred.email],
        subject: t('superadmin.mailOnderwerp'),
        body: t('superadmin.mailBody')
          .replace('{name}', oneTimeCred.name)
          .replace('{tdId}', oneTimeCred.tdId)
          .replace('{email}', oneTimeCred.email)
          .replace('{password}', oneTimeCred.password),
      })
    : null;

  return (
    <div
      data-testid="superadmin-td-panel"
      className="min-h-screen bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 p-4 sm:p-6"
    >
      <div className="max-w-4xl mx-auto space-y-4">
        <header className="flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 shadow-xs">
          <div className="flex items-center gap-2 min-w-0">
            <Shield className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0" aria-hidden="true" />
            <h1 className="text-sm sm:text-base font-bold truncate">{t('superadmin.titel')}</h1>
          </div>
          <div className="flex items-center gap-2">
            {isUnlocked && (
              <button
                type="button"
                data-testid="superadmin-lock-btn"
                onClick={handleLock}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t('superadmin.sleutelWissenKnop')}</span>
              </button>
            )}
            <button
              type="button"
              data-testid="superadmin-back-to-app-btn"
              onClick={onExit}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t('superadmin.terugNaarAppKnop')}</span>
            </button>
          </div>
        </header>

        <div className="min-h-[2.25rem]">
          {errorMsg && (
            <div
              role="alert"
              data-testid="superadmin-error-banner"
              className="px-3 py-2 rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/50 text-xs text-red-900 dark:text-red-200"
            >
              {errorMsg}
            </div>
          )}
          {!errorMsg && noticeMsg && (
            <div
              role="status"
              data-testid="superadmin-notice-banner"
              className="px-3 py-2 rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 text-xs text-emerald-900 dark:text-emerald-200"
            >
              {noticeMsg}
            </div>
          )}
        </div>

        {!isUnlocked ? (
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs max-w-lg mx-auto space-y-4">
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {t('superadmin.sleutelUitleg')}
            </p>
            <form onSubmit={(e) => void handleUnlockSubmit(e)} className="space-y-3">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {t('tdDashboard.workerUrlLabel')}
                </span>
                <input
                  type="url"
                  data-testid="superadmin-worker-url-input"
                  value={workerUrl}
                  onChange={(e) => setWorkerUrl(e.target.value)}
                  required
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {t('superadmin.adminKeyLabel')}
                </span>
                <div className="flex items-center gap-1.5">
                  <input
                    type={showAdminKey ? 'text' : 'password'}
                    data-testid="superadmin-admin-key-input"
                    value={adminKeyInput}
                    onChange={(e) => setAdminKeyInput(e.target.value)}
                    autoComplete="off"
                    required
                    className="flex-1 px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                  <button
                    type="button"
                    onClick={() => setShowAdminKey((prev) => !prev)}
                    aria-label={
                      showAdminKey
                        ? t('tdDashboard.wachtwoordVerbergenAria')
                        : t('tdDashboard.wachtwoordTonenAria')
                    }
                    className="p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    {showAdminKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </label>
              <button
                type="submit"
                data-testid="superadmin-unlock-btn"
                disabled={isLoading}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t('superadmin.openenKnop')}</span>
              </button>
            </form>
          </section>
        ) : (
          <div className="space-y-4">
            {oneTimeCred && (
              <section
                data-testid="superadmin-onetime-password-card"
                className="rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 p-4 space-y-2.5 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-bold text-amber-950 dark:text-amber-100">
                    {oneTimeCred.kind === 'created'
                      ? t('superadmin.eenmaligAangemaaktTitel')
                      : t('superadmin.eenmaligResetTitel')}{' '}
                    — {oneTimeCred.name} ({oneTimeCred.tdId})
                  </div>
                  <button
                    type="button"
                    onClick={() => setOneTimeCred(null)}
                    aria-label={t('onlineTournaments.tdSluitenKnop')}
                    className="p-1 rounded hover:bg-amber-100 dark:hover:bg-amber-900/50 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="text-[11px] text-amber-900 dark:text-amber-200">
                  {t('superadmin.eenmaligWaarschuwing')}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <code
                    data-testid="superadmin-onetime-password-value"
                    className="flex-1 min-w-[180px] px-3 py-1.5 rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-950 font-mono font-bold tracking-wide text-slate-900 dark:text-slate-100"
                  >
                    {oneTimeCred.password}
                  </code>
                  <button
                    type="button"
                    data-testid="superadmin-copy-password-btn"
                    onClick={() => void handleCopyOneTimePassword()}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-700 hover:bg-amber-800 text-white font-semibold cursor-pointer"
                  >
                    {copiedPassword ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>
                      {copiedPassword
                        ? t('onlineTournaments.gekopieerdLabel')
                        : t('onlineTournaments.kopieerKnop')}
                    </span>
                  </button>
                  {oneTimeMailtoUrl ? (
                    <a
                      data-testid="superadmin-mail-td-link"
                      href={oneTimeMailtoUrl}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-amber-400 dark:border-amber-600 bg-white dark:bg-slate-900 hover:bg-amber-100 dark:hover:bg-amber-900/40 text-amber-950 dark:text-amber-100 font-semibold"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>{t('superadmin.mailTdKnop')}</span>
                    </a>
                  ) : (
                    <button
                      type="button"
                      disabled
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-400 cursor-not-allowed"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>{t('superadmin.mailTdKnop')}</span>
                    </button>
                  )}
                </div>
              </section>
            )}

            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300 tabular-nums">
                  {t('superadmin.lijstTitel')} ({tds.length})
                </h2>
                <button
                  type="button"
                  data-testid="superadmin-refresh-btn"
                  disabled={isLoading || isBusy}
                  onClick={() => void handleRefreshAll(activeAdminKey, workerUrl)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
                  <span>{t('onlineTournaments.verversenKnop')}</span>
                </button>
              </div>

              {tds.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t('superadmin.geenTdsMelding')}
                </p>
              ) : (
                <div
                  data-testid="superadmin-td-list"
                  className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg"
                >
                  {tds.map((td) => (
                    <div
                      key={td.tdId}
                      data-testid={`superadmin-td-row-${td.tdId}`}
                      className="p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="font-semibold text-slate-900 dark:text-slate-100">
                          {td.name}{' '}
                          <span className="font-mono text-[11px] font-normal text-slate-500 dark:text-slate-400">
                            ({td.tdId})
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-600 dark:text-slate-400">
                          {td.email}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {confirmResetId === td.tdId ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              data-testid={`superadmin-confirm-reset-btn-${td.tdId}`}
                              disabled={isBusy}
                              onClick={() => void handleResetPassword(td)}
                              className="px-2 py-1 rounded bg-amber-700 hover:bg-amber-800 text-white font-semibold cursor-pointer disabled:opacity-50"
                            >
                              {t('superadmin.bevestigResetKnop')}
                            </button>
                            <button
                              type="button"
                              data-testid={`superadmin-cancel-reset-btn-${td.tdId}`}
                              onClick={() => setConfirmResetId(null)}
                              className="px-2 py-1 rounded border border-slate-300 dark:border-slate-600 font-semibold cursor-pointer"
                            >
                              {t('onlineTournaments.annulerenKnop')}
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            data-testid={`superadmin-reset-btn-${td.tdId}`}
                            disabled={isBusy}
                            onClick={() => {
                              setConfirmDeleteId(null);
                              setConfirmResetId(td.tdId);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 font-semibold cursor-pointer disabled:opacity-50"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>{t('superadmin.resetWachtwoordKnop')}</span>
                          </button>
                        )}
                        {confirmDeleteId === td.tdId ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              data-testid={`superadmin-confirm-delete-btn-${td.tdId}`}
                              disabled={isBusy}
                              onClick={() => void handleDeleteTd(td.tdId)}
                              className="px-2 py-1 rounded bg-red-700 hover:bg-red-800 text-white font-semibold cursor-pointer disabled:opacity-50"
                            >
                              {t('superadmin.bevestigVerwijderenKnop')}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 rounded border border-slate-300 dark:border-slate-600 font-semibold cursor-pointer"
                            >
                              {t('onlineTournaments.annulerenKnop')}
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            data-testid={`superadmin-delete-btn-${td.tdId}`}
                            disabled={isBusy}
                            onClick={() => {
                              setConfirmResetId(null);
                              setConfirmDeleteId(td.tdId);
                            }}
                            aria-label={t('onlineTournaments.tdVerwijderenKnop')}
                            className="p-1.5 rounded border border-red-300 dark:border-red-800 text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer disabled:opacity-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section
              data-testid="superadmin-tournaments-section"
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3 shadow-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300 tabular-nums">
                  {t('superadmin.toernooienTitel')} ({tournaments.length})
                </h2>
                <button
                  type="button"
                  data-testid="superadmin-refresh-tournaments-btn"
                  disabled={tournamentsLoading || isBusy || Boolean(transferBusyId)}
                  onClick={() => void loadTournaments(activeAdminKey, workerUrl)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${tournamentsLoading ? 'animate-spin' : ''}`} />
                  <span>{t('onlineTournaments.verversenKnop')}</span>
                </button>
              </div>

              {tournamentsError ? (
                <p
                  role="alert"
                  data-testid="superadmin-tournaments-error"
                  className="text-xs text-red-700 dark:text-red-300"
                >
                  {tournamentsError}
                </p>
              ) : tournaments.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t('superadmin.geenToernooienMelding')}
                </p>
              ) : (
                <div
                  data-testid="superadmin-tournaments-list"
                  className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg"
                >
                  {tournaments.map((tournament) => {
                    const selectedTdId = transferTargets[tournament.id] ?? '';
                    const isTransferring = transferBusyId === tournament.id;
                    const canTransfer =
                      Boolean(selectedTdId) &&
                      selectedTdId !== tournament.tdId &&
                      !isTransferring &&
                      !isBusy;
                    return (
                      <div
                        key={tournament.id}
                        data-testid={`superadmin-tournament-row-${tournament.id}`}
                        className="p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="font-semibold text-slate-900 dark:text-slate-100">
                            {tournament.title}{' '}
                            <span className="font-mono text-[11px] font-normal text-slate-500 dark:text-slate-400">
                              ({tournament.id})
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                            <span className="tabular-nums">
                              {t('superadmin.toernooiDatumLabel')}: {formatTournamentDate(tournament.date)}
                            </span>
                            <span>
                              {t('superadmin.toernooiStatusLabel')}:{' '}
                              <span className="font-semibold">{tournament.status || '—'}</span>
                            </span>
                            <span>
                              {t('superadmin.toernooiHuidigeTdLabel')}: {resolveCurrentTdLabel(tournament)}
                            </span>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <select
                            data-testid={`superadmin-transfer-select-${tournament.id}`}
                            aria-label={t('superadmin.toernooiKiesTdPlaceholder')}
                            value={selectedTdId}
                            onChange={(e) =>
                              setTransferTargets((prev) => ({
                                ...prev,
                                [tournament.id]: e.target.value,
                              }))
                            }
                            disabled={isTransferring || tds.length === 0}
                            className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs max-w-[200px]"
                          >
                            <option value="">{t('superadmin.toernooiKiesTdPlaceholder')}</option>
                            {tds.map((td) => (
                              <option key={td.tdId} value={td.tdId}>
                                {td.name} ({td.tdId})
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            data-testid={`superadmin-transfer-btn-${tournament.id}`}
                            disabled={!canTransfer}
                            onClick={() => void handleTransferTournament(tournament)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-emerald-700 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            <ArrowRightLeft className="w-3 h-3" aria-hidden="true" />
                            <span>{t('superadmin.draagOverKnop')}</span>
                          </button>
                          <button
                            type="button"
                            data-testid={`superadmin-delete-tournament-btn-${tournament.id}`}
                            disabled={isBusy || deleteTournamentBusy}
                            onClick={() => {
                              setDeleteTournamentError(null);
                              setDeleteTournamentTarget({
                                id: tournament.id,
                                title: tournament.title,
                                status: tournament.status,
                              });
                            }}
                            title={t('superadmin.verwijderToernooiKnop')}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-red-300 dark:border-red-800 bg-white dark:bg-slate-900 text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/50 font-semibold cursor-pointer disabled:opacity-40"
                          >
                            <Trash2 className="w-3 h-3" aria-hidden="true" />
                            <span>{t('superadmin.verwijderToernooiKnop')}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3 shadow-xs">
              <h2 className="text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                {t('superadmin.nieuweTdTitel')}
              </h2>
              <form onSubmit={(e) => void handleCreateTd(e)} className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    {t('superadmin.tdIdLabel')}
                  </span>
                  <input
                    type="text"
                    data-testid="superadmin-new-tdid-input"
                    value={newTdId}
                    onChange={(e) => setNewTdId(e.target.value)}
                    placeholder="td-club-01"
                    required
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    {t('tdDashboard.emailLabel')}
                  </span>
                  <input
                    type="email"
                    data-testid="superadmin-new-email-input"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="td@club.nl"
                    required
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    {t('superadmin.naamLabel')}
                  </span>
                  <input
                    type="text"
                    data-testid="superadmin-new-name-input"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    required
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    {t('tdDashboard.wachtwoordLabel')}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <input
                      type={showNewPassword ? 'text' : 'password'}
                      data-testid="superadmin-new-password-input"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder={t('superadmin.wachtwoordAutoPlaceholder')}
                      autoComplete="new-password"
                      className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword((prev) => !prev)}
                      aria-label={
                        showNewPassword
                          ? t('tdDashboard.wachtwoordVerbergenAria')
                          : t('tdDashboard.wachtwoordTonenAria')
                      }
                      className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      {showNewPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      data-testid="superadmin-generate-password-btn"
                      onClick={() => {
                        setNewPassword(generateSecurePassword(16));
                        setShowNewPassword(true);
                      }}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 font-semibold cursor-pointer shrink-0"
                    >
                      {t('superadmin.genereerKnop')}
                    </button>
                  </div>
                </label>
                <div className="sm:col-span-2 flex justify-end">
                  <button
                    type="submit"
                    data-testid="superadmin-create-td-btn"
                    disabled={isBusy}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold cursor-pointer disabled:opacity-50"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{t('superadmin.tdAanmakenKnop')}</span>
                  </button>
                </div>
              </form>
            </section>
          </div>
        )}
      </div>
      {deleteTournamentTarget && (
        <SuperadminDeleteTournamentModal
          tournament={deleteTournamentTarget}
          isBusy={deleteTournamentBusy}
          errorMsg={deleteTournamentError}
          onCancel={() => {
            if (!deleteTournamentBusy) {
              setDeleteTournamentTarget(null);
              setDeleteTournamentError(null);
            }
          }}
          onConfirm={() => void handleConfirmDeleteTournament()}
        />
      )}
    </div>
  );
}
