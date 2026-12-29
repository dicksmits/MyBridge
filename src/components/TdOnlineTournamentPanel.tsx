import { useState, useEffect, useCallback, useRef, type ReactElement, type ChangeEvent } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  FileJson,
  Layers,
  Link2,
  MessageCircle,
  Play,
  RefreshCw,
  Shield,
  Sparkles,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { useTranslation } from '../i18n';
import {
  OnlineTournamentApiError,
  buildOnlineSeatingSlots,
  buildOnlineTournamentShareUrl,
  buildWhatsAppShareUrl,
  deleteTournamentRegistration,
  fetchOnlineTournamentDetail,
  getOnlineTournamentErrorKey,
  isoToEuropeanDateAndTime,
  parseCustomMovementJson,
  parseEuropeanDateTimeToIso,
  saveOnlineTournamentBoards,
  saveOnlineTournamentMovement,
  saveOnlineTournamentSeating,
  startOnlineTournament,
  updateOnlineTournament,
  updateTournamentRegistration,
  type OnlineAdmissionMode,
  type OnlineMovementSummary,
  type OnlineMovementType,
  type OnlineRegistration,
  type OnlineRegistrationStatus,
  type OnlineSeatingAssignment,
  type OnlineTournamentDetail,
  type OnlineTournamentFormat,
  type OnlineTournamentStatus,
  type OnlineTournamentSummary,
} from '../network/onlineTournamentClient';
import { EuropeanDateTimePicker } from '../ui/components/EuropeanDateTimePicker';

export type TdFlowStep = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export interface TdOnlineTournamentPanelProps {
  workerUrl: string;
  tournamentId: string;
  tdToken: string;
  fetchImpl?: typeof fetch;
  initialDetail?: OnlineTournamentDetail;
  initialStep?: TdFlowStep;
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

const MOVEMENT_TYPES: readonly OnlineMovementType[] = [
  'HOWELL',
  'MITCHELL',
  'MULTIPLEX',
  'CUSTOM_JSON',
] as const;

const STEP_NUMBERS: readonly TdFlowStep[] = [1, 2, 3, 4, 5, 6, 7] as const;

function countPbnDeals(rawPbn: string): number {
  const matches = rawPbn.match(/\[Deal\s+"[^"]+"\]/gi);
  return matches ? matches.length : 0;
}

export function TdOnlineTournamentPanel({
  workerUrl,
  tournamentId,
  tdToken,
  fetchImpl,
  initialDetail,
  initialStep = 1,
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
  const initialApproved = (initialDetail?.registrations ?? []).filter((r) => r.status === 'APPROVED');

  const [detail, setDetail] = useState<OnlineTournamentDetail | null>(initialDetail ?? null);
  const [activeStep, setActiveStep] = useState<TdFlowStep>(initialStep);
  const [isLoading, setIsLoading] = useState<boolean>(!initialDetail);
  const [isBusy, setIsBusy] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  // Stap 1: Bewerkbare instellingen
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

  // Stap 1: Inline partner bewerken & kopieer-feedback
  const [editingPairId, setEditingPairId] = useState<string | null>(null);
  const [editingPartnerName, setEditingPartnerName] = useState<string>('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Stap 2: Schema
  const [movementType, setMovementType] = useState<OnlineMovementType>(
    initialDetail?.movement?.type ?? 'HOWELL'
  );
  const [movementPairCount, setMovementPairCount] = useState<string>(
    String(initialDetail?.movement?.pairCount ?? Math.max(4, initialApproved.length))
  );
  const [movementRounds, setMovementRounds] = useState<string>(
    String(initialDetail?.movement?.rounds ?? initialDetail?.rounds ?? 4)
  );
  const [movementBoardsPerRound, setMovementBoardsPerRound] = useState<string>(
    String(initialDetail?.movement?.boardsPerRound ?? initialDetail?.boardsPerRound ?? 4)
  );
  const [customJsonText, setCustomJsonText] = useState<string>('');
  const customJsonInputRef = useRef<HTMLInputElement | null>(null);

  // Stap 3: Spellen
  const [boardsMode, setBoardsMode] = useState<'generate' | 'pbn'>('generate');
  const [boardsCountInput, setBoardsCountInput] = useState<string>(
    String(
      initialDetail?.boardsCount ??
        Math.max(4, (initialDetail?.rounds ?? 4) * (initialDetail?.boardsPerRound ?? 4))
    )
  );
  const [pbnText, setPbnText] = useState<string>('');
  const pbnInputRef = useRef<HTMLInputElement | null>(null);

  // Stap 4: Indeling (incl. BYE / stilzit)
  const [seatingDraft, setSeatingDraft] = useState<OnlineSeatingAssignment[]>(() => {
    if (initialDetail?.seating && initialDetail.seating.length > 0) {
      return initialDetail.seating;
    }
    return buildOnlineSeatingSlots(
      initialApproved,
      initialDetail?.movement?.pairCount ?? initialApproved.length
    );
  });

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

    const approved = d.registrations.filter((r) => r.status === 'APPROVED');
    if (d.movement) {
      setMovementType(d.movement.type);
      setMovementPairCount(String(d.movement.pairCount));
      setMovementRounds(String(d.movement.rounds));
      setMovementBoardsPerRound(String(d.movement.boardsPerRound));
    } else {
      setMovementPairCount(String(Math.max(4, approved.length)));
      setMovementRounds(String(d.rounds));
      setMovementBoardsPerRound(String(d.boardsPerRound));
    }

    if (typeof d.boardsCount === 'number' && d.boardsCount > 0) {
      setBoardsCountInput(String(d.boardsCount));
    } else {
      setBoardsCountInput(String(Math.max(4, d.rounds * d.boardsPerRound)));
    }

    if (d.seating && d.seating.length > 0) {
      setSeatingDraft(d.seating);
    } else {
      setSeatingDraft(buildOnlineSeatingSlots(approved, d.movement?.pairCount ?? approved.length));
    }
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

  const stepLabelFor = (s: TdFlowStep): string => {
    switch (s) {
      case 1:
        return t('onlineTournaments.step1Label');
      case 2:
        return t('onlineTournaments.step2Label');
      case 3:
        return t('onlineTournaments.step3Label');
      case 4:
        return t('onlineTournaments.step4Label');
      case 5:
        return t('onlineTournaments.step5Label');
      case 6:
        return t('onlineTournaments.step6Label');
      case 7:
        return t('onlineTournaments.step7Label');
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
      if (nextStatus === 'FINISHED') {
        setActiveStep(7);
      }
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

  const handleCustomJsonUpload = (e: ChangeEvent<HTMLInputElement>): void => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCustomJsonText(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleSaveMovement = async (): Promise<void> => {
    setIsBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      let payload: OnlineMovementSummary;
      if (movementType === 'CUSTOM_JSON') {
        payload = parseCustomMovementJson(customJsonText);
      } else {
        const pairCountNum = Math.max(2, Number(movementPairCount) || 4);
        const roundsNum = Math.max(1, Number(movementRounds) || 1);
        const boardsNum = Math.max(1, Number(movementBoardsPerRound) || 4);
        payload = {
          type: movementType,
          pairCount: pairCountNum,
          hasBye: pairCountNum % 2 === 1,
          rounds: roundsNum,
          boardsPerRound: boardsNum,
        };
      }
      const saved = await saveOnlineTournamentMovement(tournamentId, payload, tdToken, opts);
      setDetail((prev) => (prev ? { ...prev, movement: saved } : prev));
      const approved = (detail?.registrations ?? []).filter((r) => r.status === 'APPROVED');
      setSeatingDraft(buildOnlineSeatingSlots(approved, saved.pairCount));
      setNoticeMsg(t('onlineTournaments.schemaOpgeslagenMelding'));
    } catch (err) {
      setErrorMsg(translateErr(err));
    } finally {
      setIsBusy(false);
    }
  };

  const handlePbnFileUpload = (e: ChangeEvent<HTMLInputElement>): void => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPbnText(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleSaveBoards = async (): Promise<void> => {
    setIsBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const result =
        boardsMode === 'generate'
          ? await saveOnlineTournamentBoards(
              tournamentId,
              { mode: 'generate', count: Math.max(1, Number(boardsCountInput) || 4) },
              tdToken,
              opts
            )
          : await saveOnlineTournamentBoards(
              tournamentId,
              { mode: 'pbn', pbn: pbnText.trim() },
              tdToken,
              opts
            );
      setDetail((prev) =>
        prev ? { ...prev, boardsCount: result.boardsCount, boards: result.boards } : prev
      );
      setNoticeMsg(
        t('onlineTournaments.spellenGereedStatus').replace('{count}', String(result.boardsCount))
      );
    } catch (err) {
      setErrorMsg(translateErr(err));
    } finally {
      setIsBusy(false);
    }
  };

  const handleSeatingChange = (pairNo: number, pairId: string): void => {
    const nextPairId = pairId === '__BYE__' ? null : pairId;
    setSeatingDraft((prev) =>
      prev.map((slot) => (slot.pairNo === pairNo ? { ...slot, pairId: nextPairId } : slot))
    );
  };

  const handleAutoAssignSeating = (): void => {
    const approved = (detail?.registrations ?? []).filter((r) => r.status === 'APPROVED');
    setSeatingDraft(
      buildOnlineSeatingSlots(approved, detail?.movement?.pairCount ?? approved.length)
    );
  };

  const handleSaveSeating = async (): Promise<void> => {
    setIsBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const saved = await saveOnlineTournamentSeating(tournamentId, seatingDraft, tdToken, opts);
      setSeatingDraft(saved);
      setDetail((prev) => (prev ? { ...prev, seating: saved } : prev));
      setNoticeMsg(t('onlineTournaments.indelingOpgeslagenMelding'));
    } catch (err) {
      setErrorMsg(translateErr(err));
    } finally {
      setIsBusy(false);
    }
  };

  const handleStartTournament = async (): Promise<void> => {
    setIsBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const res = await startOnlineTournament(tournamentId, tdToken, opts);
      setStatus(res.status);
      setDetail((prev) =>
        prev ? { ...prev, status: res.status, currentRound: res.currentRound } : prev
      );
      onStatusChange?.(res.status, {
        ...(detail ?? {
          id: tournamentId,
          title,
          format,
          rounds: Number(rounds) || 4,
          boardsPerRound: Number(boardsPerRound) || 4,
          admissionMode,
          requiresJoinCode: false,
          status: res.status,
          approvedCount: 0,
        }),
        status: res.status,
      });
      setActiveStep(5);
      setNoticeMsg(t('onlineTournaments.toernooiGestartMelding'));
      await loadDetail();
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
  const approvedRegistrations = registrations.filter((r) => r.status === 'APPROVED');
  const pendingCount =
    detail?.pendingCount ?? registrations.filter((r) => r.status === 'PENDING').length;

  const boardsCountReady = detail?.boardsCount ?? detail?.boards?.length ?? 0;
  const effectiveSeating =
    seatingDraft.length > 0
      ? seatingDraft
      : buildOnlineSeatingSlots(
          approvedRegistrations,
          detail?.movement?.pairCount ?? approvedRegistrations.length
        );

  const isStepCompleted = (s: TdFlowStep): boolean => {
    switch (s) {
      case 1:
        return status !== 'OPEN';
      case 2:
        return Boolean(detail?.movement);
      case 3:
        return boardsCountReady > 0;
      case 4:
        return (
          (detail?.seating?.length ?? 0) > 0 || status === 'RUNNING' || status === 'FINISHED'
        );
      case 5:
        return status === 'FINISHED';
      case 6:
        return status === 'FINISHED';
      case 7:
        return status === 'FINISHED';
    }
  };

  const pbnDealCount = countPbnDeals(pbnText);

  return (
    <section
      data-testid="td-online-tournament-panel"
      className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 space-y-4 shadow-xs"
    >
      {/* Compacte paneelbalk */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Shield className="w-4 h-4 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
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
          <RefreshCw
            className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>{t('onlineTournaments.verversenKnop')}</span>
        </button>
      </div>

      {/* Horizontale 7-stappen stepper */}
      <nav
        data-testid="td-7step-stepper"
        aria-label={t('onlineTournaments.tdPaneelTitel')}
        className="overflow-x-auto pb-1"
      >
        <ol className="flex items-stretch gap-1.5 min-w-max">
          {STEP_NUMBERS.map((stepNum) => {
            const active = activeStep === stepNum;
            const done = isStepCompleted(stepNum);
            return (
              <li key={stepNum} className="flex items-center gap-1.5">
                <button
                  type="button"
                  data-testid={`td-step-btn-${stepNum}`}
                  aria-current={active ? 'step' : undefined}
                  onClick={() => {
                    setActiveStep(stepNum);
                    setErrorMsg(null);
                    setNoticeMsg(null);
                  }}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors tabular-nums ${
                    active
                      ? 'bg-emerald-700 text-white border-emerald-700 ring-2 ring-emerald-500/25'
                      : done
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 border-emerald-300 dark:border-emerald-700 hover:bg-emerald-100 dark:hover:bg-emerald-900/50'
                        : 'bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <span
                    className={`inline-flex items-center justify-center w-5 h-5 rounded-full text-[11px] font-bold shrink-0 ${
                      active
                        ? 'bg-white/20 text-white'
                        : done
                          ? 'bg-emerald-700 text-white'
                          : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {done && !active ? <Check className="w-3 h-3" aria-hidden="true" /> : stepNum}
                  </span>
                  <span>{stepLabelFor(stepNum)}</span>
                </button>
                {stepNum < 7 && (
                  <ArrowRight
                    className="w-3 h-3 text-slate-300 dark:text-slate-600 shrink-0"
                    aria-hidden="true"
                  />
                )}
              </li>
            );
          })}
        </ol>
      </nav>

      {/* Meldingen met gereserveerde min-hoogte */}
      {(errorMsg || noticeMsg) && (
        <div className="space-y-1.5">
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
        </div>
      )}

      {/* STAP 1: Plannen & Inschrijven */}
      {activeStep === 1 && (
        <div
          data-testid="td-step-panel-1"
          className="space-y-4 border-t border-slate-200 dark:border-slate-800 pt-3"
        >
          {/* Acties: uitnodigingslink & inschrijving sluiten */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="td-online-copy-tournament-link-btn"
                onClick={() => void handleCopyText(shareUrl, 'tourney-link')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold cursor-pointer"
              >
                {copiedKey === 'tourney-link' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                ) : (
                  <Link2 className="w-3.5 h-3.5" />
                )}
                <span>
                  {copiedKey === 'tourney-link'
                    ? t('onlineTournaments.gekopieerdLabel')
                    : t('onlineTournaments.kopieerUitnodigingslinkKnop')}
                </span>
              </button>
              <a
                data-testid="td-online-whatsapp-tournament-link"
                href={tournamentWaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-900 dark:text-emerald-200 text-xs font-semibold"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>{t('onlineTournaments.deelViaWhatsAppKnop')}</span>
              </a>
            </div>
            <button
              type="button"
              data-testid="td-close-registration-btn"
              disabled={isBusy || status === 'CLOSED'}
              onClick={() => void handleImmediateStatusChange('CLOSED')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              <span>{t('onlineTournaments.sluitInschrijvingKnop')}</span>
            </button>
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
                    onChange={(e) =>
                      setAdmissionMode(e.target.value === 'approval' ? 'approval' : 'open')
                    }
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
            <h4 className="text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300 tabular-nums">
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
        </div>
      )}

      {/* STAP 2: Schema kiezen & inlezen (zonder QR-codes in Online modus) */}
      {activeStep === 2 && (
        <div
          data-testid="td-step-panel-2"
          className="space-y-4 border-t border-slate-200 dark:border-slate-800 pt-3 text-xs"
        >
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {MOVEMENT_TYPES.map((mt) => {
              const selected = movementType === mt;
              return (
                <button
                  key={mt}
                  type="button"
                  data-testid={`td-movement-type-${mt}`}
                  aria-pressed={selected}
                  onClick={() => setMovementType(mt)}
                  className={`px-3 py-2 rounded-lg border font-bold cursor-pointer transition-colors ${
                    selected
                      ? 'bg-emerald-700 text-white border-emerald-700 ring-2 ring-emerald-500/25'
                      : 'bg-slate-50 dark:bg-slate-800 border-slate-300 dark:border-slate-600 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  {mt === 'CUSTOM_JSON' ? t('onlineTournaments.customJsonLabel') : mt}
                </button>
              );
            })}
          </div>

          {movementType === 'CUSTOM_JSON' ? (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <FileJson className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                  <span>{t('onlineTournaments.customJsonLabel')}</span>
                </label>
                <div>
                  <input
                    ref={customJsonInputRef}
                    type="file"
                    accept=".json,application/json"
                    onChange={handleCustomJsonUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => customJsonInputRef.current?.click()}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 font-semibold cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t('onlineTournaments.importeerBestandKnop')}</span>
                  </button>
                </div>
              </div>
              <textarea
                rows={6}
                data-testid="td-movement-json-input"
                value={customJsonText}
                onChange={(e) => setCustomJsonText(e.target.value)}
                placeholder='{"type":"CUSTOM_JSON","pairCount":5,"hasBye":true,"rounds":5,"boardsPerRound":4}'
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-[11px]"
              />
            </div>
          ) : (
            <div className="flex flex-wrap items-end gap-3">
              <label className="space-y-1">
                <span className="font-semibold text-slate-600 dark:text-slate-300">
                  {t('onlineTournaments.schemaParenLabel')}
                </span>
                <input
                  type="number"
                  min={2}
                  data-testid="td-movement-pairs-input"
                  value={movementPairCount}
                  onChange={(e) => setMovementPairCount(e.target.value)}
                  className="w-24 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 tabular-nums"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-600 dark:text-slate-300">
                  {t('onlineTournaments.veldRonden')}
                </span>
                <input
                  type="number"
                  min={1}
                  data-testid="td-movement-rounds-input"
                  value={movementRounds}
                  onChange={(e) => setMovementRounds(e.target.value)}
                  className="w-24 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 tabular-nums"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-600 dark:text-slate-300">
                  {t('onlineTournaments.veldSpellenPerRonde')}
                </span>
                <input
                  type="number"
                  min={1}
                  data-testid="td-movement-boards-input"
                  value={movementBoardsPerRound}
                  onChange={(e) => setMovementBoardsPerRound(e.target.value)}
                  className="w-24 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 tabular-nums"
                />
              </label>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              data-testid="td-movement-save-btn"
              disabled={isBusy}
              onClick={() => void handleSaveMovement()}
              className="px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold cursor-pointer disabled:opacity-50"
            >
              {t('onlineTournaments.schemaOpslaanKnop')}
            </button>
          </div>

          <div
            data-testid="td-movement-summary"
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/40 p-3 grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums"
          >
            <div>
              <div className="text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400">
                {t('onlineTournaments.schemaTypeLabel')}
              </div>
              <div className="font-mono font-bold text-slate-900 dark:text-slate-100">
                {detail?.movement?.type ?? '—'}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400">
                {t('onlineTournaments.schemaParenLabel')}
              </div>
              <div className="font-mono font-bold text-slate-900 dark:text-slate-100">
                {detail?.movement?.pairCount ?? '—'}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400">
                {t('onlineTournaments.byeLabel')}
              </div>
              <div className="font-bold text-slate-900 dark:text-slate-100">
                {detail?.movement
                  ? detail.movement.hasBye
                    ? t('onlineTournaments.jaLabel')
                    : t('onlineTournaments.neeLabel')
                  : '—'}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400">
                {t('onlineTournaments.veldRonden')}
              </div>
              <div className="font-mono font-bold text-slate-900 dark:text-slate-100">
                {detail?.movement
                  ? `${detail.movement.rounds} × ${detail.movement.boardsPerRound}`
                  : '—'}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* STAP 3: Spellen maken / laden */}
      {activeStep === 3 && (
        <div
          data-testid="td-step-panel-3"
          className="space-y-4 border-t border-slate-200 dark:border-slate-800 pt-3 text-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-lg border border-slate-300 dark:border-slate-600 p-0.5 bg-slate-100 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setBoardsMode('generate')}
                className={`px-3 py-1 rounded-md font-semibold cursor-pointer ${
                  boardsMode === 'generate'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {t('onlineTournaments.spellenGenererenKnop')}
              </button>
              <button
                type="button"
                onClick={() => setBoardsMode('pbn')}
                className={`px-3 py-1 rounded-md font-semibold cursor-pointer ${
                  boardsMode === 'pbn'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {t('onlineTournaments.importeerPbnKnop')}
              </button>
            </div>

            <div
              data-testid="td-boards-ready-status"
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 font-bold tabular-nums"
            >
              <Layers className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {t('onlineTournaments.spellenGereedStatus').replace(
                  '{count}',
                  String(boardsCountReady)
                )}
              </span>
            </div>
          </div>

          {boardsMode === 'generate' ? (
            <div className="flex flex-wrap items-end gap-3">
              <label className="space-y-1">
                <span className="font-semibold text-slate-600 dark:text-slate-300">
                  {t('onlineTournaments.aantalSpellenLabel')}
                </span>
                <input
                  type="number"
                  min={1}
                  max={64}
                  data-testid="td-boards-count-input"
                  value={boardsCountInput}
                  onChange={(e) => setBoardsCountInput(e.target.value)}
                  className="w-24 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 tabular-nums"
                />
              </label>
              <button
                type="button"
                data-testid="td-boards-generate-btn"
                disabled={isBusy}
                onClick={() => void handleSaveBoards()}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold cursor-pointer disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t('onlineTournaments.spellenGenererenKnop')}</span>
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                  {t('onlineTournaments.importeerPbnKnop')} ({pbnDealCount})
                </span>
                <div>
                  <input
                    ref={pbnInputRef}
                    type="file"
                    accept=".pbn,text/plain"
                    onChange={handlePbnFileUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => pbnInputRef.current?.click()}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 font-semibold cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t('onlineTournaments.importeerBestandKnop')}</span>
                  </button>
                </div>
              </div>
              <textarea
                rows={6}
                data-testid="td-boards-pbn-input"
                value={pbnText}
                onChange={(e) => setPbnText(e.target.value)}
                placeholder='[Board "1"]\n[Dealer "N"]\n[Vulnerable "None"]\n[Deal "N:..."]'
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-[11px]"
              />
              <button
                type="button"
                data-testid="td-boards-pbn-save-btn"
                disabled={isBusy || !pbnText.trim()}
                onClick={() => void handleSaveBoards()}
                className="px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold cursor-pointer disabled:opacity-50"
              >
                {t('onlineTournaments.opslaanKnop')}
              </button>
            </div>
          )}

          {/* Optionele DD-analyse in dichtgeklapt subpaneel */}
          <details
            data-testid="td-dd-analysis-panel"
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-950/40 px-3 py-2"
          >
            <summary className="font-semibold text-slate-700 dark:text-slate-200 cursor-pointer select-none">
              {t('onlineTournaments.ddAnalyseSubpaneelTitel')}
            </summary>
            <p className="mt-2 text-slate-600 dark:text-slate-400">
              {t('onlineTournaments.ddAnalyseUitleg')}
            </p>
          </details>
        </div>
      )}

      {/* STAP 4: Paren definitief indelen (incl. oneven / BYE) & starten */}
      {activeStep === 4 && (
        <div
          data-testid="td-step-panel-4"
          className="space-y-4 border-t border-slate-200 dark:border-slate-800 pt-3 text-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
              <Users className="w-4 h-4 text-emerald-700" aria-hidden="true" />
              <span>
                {t('onlineTournaments.goedgekeurdeParenTitel')} ({approvedRegistrations.length})
              </span>
            </div>
            <button
              type="button"
              onClick={handleAutoAssignSeating}
              className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 font-semibold cursor-pointer"
            >
              {t('onlineTournaments.automatischIndelenKnop')}
            </button>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
            {effectiveSeating.map((slot) => (
              <div
                key={slot.pairNo}
                data-testid={`td-seating-slot-${slot.pairNo}`}
                className="px-3 py-2 flex flex-wrap items-center justify-between gap-2"
              >
                <span className="font-mono font-bold text-slate-800 dark:text-slate-100 tabular-nums min-w-[72px]">
                  #{slot.pairNo}
                </span>
                <select
                  aria-label={`#${slot.pairNo}`}
                  value={slot.pairId ?? '__BYE__'}
                  onChange={(e) => handleSeatingChange(slot.pairNo, e.target.value)}
                  className="flex-1 min-w-[200px] px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  <option value="__BYE__">{t('onlineTournaments.byeLabel')}</option>
                  {approvedRegistrations.map((reg) => (
                    <option key={reg.pairId} value={reg.pairId}>
                      {reg.partnerName ? `${reg.playerName} & ${reg.partnerName}` : reg.playerName}
                    </option>
                  ))}
                </select>
                {slot.pairId === null && (
                  <span className="px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700 text-[10px] font-bold text-amber-900 dark:text-amber-200">
                    {t('onlineTournaments.byeLabel')}
                  </span>
                )}
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              data-testid="td-seating-save-btn"
              disabled={isBusy}
              onClick={() => void handleSaveSeating()}
              className="px-3.5 py-1.5 rounded-lg border border-emerald-700 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 font-bold cursor-pointer disabled:opacity-50"
            >
              {t('onlineTournaments.indelingOpslaanKnop')}
            </button>
            <button
              type="button"
              data-testid="td-start-tournament-btn"
              disabled={isBusy}
              onClick={() => void handleStartTournament()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold cursor-pointer disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t('onlineTournaments.toernooiStartenKnop')}</span>
            </button>
          </div>
        </div>
      )}

      {/* STAP 5: Spelen (Deel 2/3) */}
      {activeStep === 5 && (
        <div
          data-testid="td-step-panel-5"
          className="space-y-3 border-t border-slate-200 dark:border-slate-800 pt-3 text-xs"
        >
          <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/40 p-4 flex flex-wrap items-center justify-between gap-3 tabular-nums">
            <div className="space-y-1">
              <div className="font-bold text-sm text-slate-900 dark:text-slate-100">
                {t('onlineTournaments.step5Label')}
              </div>
              <div className="text-slate-600 dark:text-slate-300">
                {t('onlineTournaments.rondeStatusLabel')
                  .replace('{current}', String(detail?.currentRound ?? (status === 'RUNNING' ? 1 : 0)))
                  .replace('{total}', String(detail?.rounds ?? rounds))}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActiveStep(6)}
              className="px-3 py-1.5 rounded-lg bg-slate-800 dark:bg-slate-200 text-white dark:text-slate-900 font-semibold cursor-pointer"
            >
              {t('onlineTournaments.step6Label')}
            </button>
          </div>
        </div>
      )}

      {/* STAP 6: Afsluiten & Stand (Deel 3/3) */}
      {activeStep === 6 && (
        <div
          data-testid="td-step-panel-6"
          className="space-y-3 border-t border-slate-200 dark:border-slate-800 pt-3 text-xs"
        >
          <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/40 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="font-bold text-sm text-slate-900 dark:text-slate-100">
                {t('onlineTournaments.step6Label')}
              </div>
              <div className="text-slate-600 dark:text-slate-300">
                {statusHelpFor(status)}
              </div>
            </div>
            <button
              type="button"
              data-testid="td-step6-finish-btn"
              disabled={isBusy || status === 'FINISHED'}
              onClick={() => void handleImmediateStatusChange('FINISHED')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-red-700 hover:bg-red-800 text-white font-bold cursor-pointer disabled:opacity-50"
            >
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t('onlineTournaments.definitiefAfrondenKnop')}</span>
            </button>
          </div>
        </div>
      )}

      {/* STAP 7: Resultaten */}
      {activeStep === 7 && (
        <div
          data-testid="td-step-panel-7"
          className="space-y-3 border-t border-slate-200 dark:border-slate-800 pt-3 text-xs"
        >
          <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/40 p-4 space-y-2 tabular-nums">
            <div className="font-bold text-sm text-slate-900 dark:text-slate-100">
              {t('onlineTournaments.step7Label')}
            </div>
            <div className="flex flex-wrap gap-4 text-slate-700 dark:text-slate-300">
              <span>{statusLabelFor(status)}</span>
              <span>{detail?.format ?? format}</span>
              <span>
                {t('onlineTournaments.rondenEnSpellen')
                  .replace('{rounds}', String(detail?.rounds ?? rounds))
                  .replace('{boards}', String(detail?.boardsPerRound ?? boardsPerRound))}
              </span>
              <span>
                {t('onlineTournaments.parenTeller').replace(
                  '{count}',
                  String(approvedRegistrations.length)
                )}
              </span>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
