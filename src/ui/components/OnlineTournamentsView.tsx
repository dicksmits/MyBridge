import { useState, useEffect, useCallback, type ReactElement } from 'react';
import {
  BarChart3,
  CalendarClock,
  Check,
  Copy,
  KeyRound,
  Link2,
  Lock,
  Play,
  Plus,
  RefreshCw,
  Shield,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useTranslation } from '../../i18n';
import {
  OnlineTournamentApiError,
  buildOnlineTournamentShareUrl,
  cleanupLocalStorageForTournament,
  clearStoredParticipantPlayerSlot,
  createOnlineTournament,
  deleteTournamentRegistration,
  evaluateDirectTournamentJoin,
  fetchOnlineTournamentDetail,
  fetchOnlineTournaments,
  formatDisplayTableId,
  formatEuropeanDateTime,
  generateJoinCode,
  getBoardResults,
  getOnlineTournamentErrorKey,
  getStoredParticipantPairId,
  getStoredParticipantPlayerSlot,
  getStoredParticipantToken,
  getStoredTdToken,
  isTournamentTdToken,
  joinDirectTournamentSeat,
  parseEuropeanDateTimeToIso,
  recoverTournamentToken,
  registerForOnlineTournament,
  resolveParticipantTableForRound,
  resolveSeatForPlayerSlot,
  resolveTdDisplayNameFallback,
  resolveTdOpenTarget,
  saveStoredParticipantPairId,
  saveStoredParticipantPlayerSlot,
  saveStoredParticipantToken,
  saveStoredTdToken,
  updateTournamentRegistration,
  type DirectTournamentJoinDiagnostic,
  type OnlineAdmissionMode,
  type OnlineBoardResultRecord,
  type OnlineParticipantResult,
  type OnlineRecoveryRole,
  type OnlineRegistration,
  type OnlineSeatCode,
  type OnlineTournamentDetail,
  type OnlineTournamentFormat,
  type OnlineTournamentStatus,
  type OnlineTournamentSummary,
  type ParticipantPlayerSlot,
} from '../../network/onlineTournamentClient';
import type { LiveSessionLaunchParams } from '../../network/casualTableClient';
import { getWorkerBaseUrl } from '../../config/network';
import {
  tdLoginRequest,
  tdLogoutRequest,
  type TdSession,
} from '../../components/TdDashboard';
import {
  SuperadminApiError,
  deleteSuperadminTournament,
  loadSuperadminSessionKey,
} from '../../network/superadminClient';
import { SuperadminDeleteTournamentModal } from './SuperadminDeleteTournamentModal';
import { EuropeanDateTimePicker } from './EuropeanDateTimePicker';
import { BoardFrequencyTables } from '../../components/BoardFrequencyTables';

export type OnlineTournamentFilter = 'open' | 'running' | 'finished';

export interface ParticipantSeatBannerData {
  tournamentId: string;
  tournamentTitle: string;
  participantToken?: string;
  player1Name?: string;
  player2Name?: string;
  pairLabel: string;
  pairId?: string | null;
  round?: number | null;
  tableId?: string | null;
  direction?: 'NS' | 'EW' | 'BYE' | null;
  pairNo?: number | null;
  seatingCount?: number;
  assignmentsCount?: number;
  selectedPlayerSlot?: ParticipantPlayerSlot | null;
}

export interface OnlineTournamentsViewProps {
  workerUrl?: string;
  fetchImpl?: typeof fetch;
  initialTournaments?: readonly OnlineTournamentSummary[];
  initialFilter?: OnlineTournamentFilter;
  initialUrlSearch?: string;
  initialParticipantSeat?: ParticipantSeatBannerData | null;
  refreshKey?: number;
  tdSession?: TdSession | null;
  onTdLoginSuccess?: (session: TdSession) => void;
  onTdLogout?: () => void;
  onOpenTdForTournament?: (tournamentId: string, tdToken: string) => void;
  onGoToPlayerTable?: (tournament: OnlineTournamentSummary) => void;
  onLaunchTournamentTable?: (params: LiveSessionLaunchParams) => void;
}

function formatStatusBadgeClass(status: OnlineTournamentStatus): string {
  switch (status) {
    case 'OPEN':
      return 'bg-emerald-100 text-emerald-900 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-700';
    case 'CLOSED':
      return 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-700';
    case 'RUNNING':
      return 'bg-sky-100 text-sky-900 border-sky-300 dark:bg-sky-950/60 dark:text-sky-200 dark:border-sky-700';
    case 'FINISHED':
      return 'bg-slate-200 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
  }
}

function matchesFilter(status: OnlineTournamentStatus, filter: OnlineTournamentFilter): boolean {
  if (filter === 'open') return status === 'OPEN' || status === 'CLOSED';
  if (filter === 'running') return status === 'RUNNING';
  return status === 'FINISHED';
}

function formatScheduledLabel(raw?: string): string {
  return formatEuropeanDateTime(raw);
}

export function OnlineTournamentsView({
  workerUrl,
  fetchImpl,
  initialTournaments,
  initialFilter = 'open',
  initialUrlSearch,
  initialParticipantSeat = null,
  refreshKey = 0,
  tdSession = null,
  onTdLoginSuccess,
  onTdLogout,
  onOpenTdForTournament,
  onGoToPlayerTable,
  onLaunchTournamentTable,
}: OnlineTournamentsViewProps): ReactElement {
  const { t } = useTranslation();
  const effectiveWorkerUrl = (workerUrl ?? getWorkerBaseUrl()).trim();
  const clientOpts = {
    ...(workerUrl ? { workerUrl } : {}),
    ...(fetchImpl ? { fetchImpl } : {}),
  };
  const [localTdSession, setLocalTdSession] = useState<TdSession | null>(tdSession);
  const activeTdSession = tdSession ?? localTdSession;
  const isTdAuthorized = Boolean(activeTdSession?.tdToken?.trim());
  const superadminKey = loadSuperadminSessionKey();
  const [deleteTarget, setDeleteTarget] = useState<OnlineTournamentSummary | null>(null);
  const [isDeletingTournament, setIsDeletingTournament] = useState<boolean>(false);
  const [deleteTournamentError, setDeleteTournamentError] = useState<string | null>(null);

  const [tournaments, setTournaments] = useState<OnlineTournamentSummary[]>(
    () => (initialTournaments ? [...initialTournaments] : [])
  );
  const [filter, setFilter] = useState<OnlineTournamentFilter>(initialFilter);
  const [isLoading, setIsLoading] = useState<boolean>(!initialTournaments);
  const [listError, setListError] = useState<string | null>(null);
  const [participantSeatBanner, setParticipantSeatBanner] =
    useState<ParticipantSeatBannerData | null>(initialParticipantSeat);
  const [isJoiningDirectSeat, setIsJoiningDirectSeat] = useState<boolean>(false);
  const [directJoinError, setDirectJoinError] = useState<string | null>(null);
  const [cardJoinError, setCardJoinError] = useState<{
    tournamentId: string;
    message: string;
  } | null>(null);

  // Nieuw toernooi modal
  const [isCreateOpen, setIsCreateOpen] = useState<boolean>(false);
  const [createTitle, setCreateTitle] = useState<string>('');
  const [createDate, setCreateDate] = useState<string>('');
  const [createTime, setCreateTime] = useState<string>('19:30');
  const [createFormat, setCreateFormat] = useState<OnlineTournamentFormat>('MP');
  const [createRounds, setCreateRounds] = useState<string>('4');
  const [createBoards, setCreateBoards] = useState<string>('4');
  const [createMaxPairs, setCreateMaxPairs] = useState<string>('');
  const [createTdName, setCreateTdName] = useState<string>('');
  const [createAdmission, setCreateAdmission] = useState<OnlineAdmissionMode>('open');
  const [createJoinCode, setCreateJoinCode] = useState<string>('');
  const [createError, setCreateError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState<boolean>(false);
  const [createdResult, setCreatedResult] = useState<{
    tournament: OnlineTournamentSummary;
    tdToken: string;
    tdRecoveryCode: string;
  } | null>(null);

  // Inschrijven / Mijn inschrijving modal
  const [activeRegisterTournament, setActiveRegisterTournament] =
    useState<OnlineTournamentSummary | null>(null);
  const [regMode, setRegMode] = useState<'create' | 'manage'>('create');
  const [regPlayerName, setRegPlayerName] = useState<string>('');
  const [regPartnerName, setRegPartnerName] = useState<string>('');
  const [regJoinCode, setRegJoinCode] = useState<string>('');
  const [regPairId, setRegPairId] = useState<string | null>(null);
  const [regStatus, setRegStatus] = useState<OnlineRegistration['status'] | null>(null);
  const [regApprovedList, setRegApprovedList] = useState<OnlineRegistration[]>([]);
  const [regMyResult, setRegMyResult] = useState<OnlineParticipantResult | null>(null);
  const [regBoardResults, setRegBoardResults] = useState<OnlineBoardResultRecord[]>([]);
  const [regError, setRegError] = useState<string | null>(null);
  const [regNotice, setRegNotice] = useState<string | null>(null);
  const [isRegBusy, setIsRegBusy] = useState<boolean>(false);
  const [regRecoveryCode, setRegRecoveryCode] = useState<string | null>(null);

  // Herstelcode modal (participant of td)
  const [recoveryTarget, setRecoveryTarget] = useState<{
    tournament: OnlineTournamentSummary;
    role: OnlineRecoveryRole;
  } | null>(null);
  const [recoveryInput, setRecoveryInput] = useState<string>('');
  const [recoveryError, setRecoveryError] = useState<string | null>(null);
  const [isRecovering, setIsRecovering] = useState<boolean>(false);

  // TD-inlog modal (voor "+ Nieuw toernooi")
  const [isTdLoginOpen, setIsTdLoginOpen] = useState<boolean>(false);
  const [tdLoginEmail, setTdLoginEmail] = useState<string>('');
  const [tdLoginPassword, setTdLoginPassword] = useState<string>('');
  const [tdLoginError, setTdLoginError] = useState<string | null>(null);
  const [isTdLoggingIn, setIsTdLoggingIn] = useState<boolean>(false);

  // Kopieer-feedback
  const [copiedCodeKey, setCopiedCodeKey] = useState<string | null>(null);

  const translateApiError = useCallback(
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
      if (err instanceof Error && err.message) {
        return err.message;
      }
      return t('onlineTournaments.errorGeneric');
    },
    [t]
  );

  const statusLabel = (status: OnlineTournamentStatus): string => {
    switch (status) {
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

  const activeTdAuthToken = activeTdSession?.tdToken?.trim() ?? '';

  const loadTournaments = useCallback(async () => {
    setIsLoading(true);
    setListError(null);
    try {
      const list = await fetchOnlineTournaments({
        ...clientOpts,
        ...(activeTdAuthToken ? { tdAuthToken: activeTdAuthToken } : {}),
      });
      setTournaments(list);
    } catch (err) {
      setListError(translateApiError(err));
    } finally {
      setIsLoading(false);
    }
  }, [workerUrl, fetchImpl, activeTdAuthToken, translateApiError]);

  useEffect(() => {
    if (initialTournaments && refreshKey === 0) return;
    void loadTournaments();
  }, [initialTournaments, refreshKey, loadTournaments]);

  const formatDirectJoinDiagnosticError = useCallback(
    (diag: DirectTournamentJoinDiagnostic): string => {
      switch (diag.reason) {
        case 'MISSING_PARTICIPANT_TOKEN':
          return t('onlineTournaments.directTafelGeenTokenFout');
        case 'MISSING_PLAYER_SLOT':
          return t('onlineTournaments.directTafelKiesSpelerFout');
        case 'BYE_ROUND':
          return t('onlineTournaments.directTafelByeFout').replace(
            '{round}',
            String(diag.currentRound ?? 1)
          );
        case 'MISSING_SEATING_OR_ASSIGNMENT':
          return t('onlineTournaments.directTafelGeenToewijzingFout').replace(
            '{round}',
            String(diag.currentRound ?? 1)
          );
        case 'JOIN_API_ERROR':
          return diag.errorCode === 'SEAT_TAKEN'
            ? t('onlineTournaments.directTafelStoelBezetFout')
            : diag.errorMessage || t('onlineTournaments.directTafelVerbindenFout');
        case 'MISSING_TOURNAMENT_ID':
        case 'MISSING_LAUNCH_HANDLER':
        default:
          return t('onlineTournaments.directTafelVerbindenFout');
      }
    },
    [t]
  );

  const getParticipantTokenFromUrl = useCallback(
    (tournamentId: string): string | null => {
      const cleanId = tournamentId.trim();
      const rawSearch =
        initialUrlSearch ?? (typeof window !== 'undefined' ? window.location.search : '');
      if (!cleanId || !rawSearch) return null;
      try {
        const params = new URLSearchParams(rawSearch);
        const urlTid = params.get('onlineTournament')?.trim() ?? '';
        const urlTok = params.get('token')?.trim() ?? '';
        return urlTid === cleanId && urlTok ? urlTok : null;
      } catch {
        return null;
      }
    },
    [initialUrlSearch]
  );

  const buildBannerFromDetail = useCallback(
    (
      detail: OnlineTournamentDetail,
      tok: string,
      storedSlot: ParticipantPlayerSlot | null
    ): {
      banner: ParticipantSeatBannerData;
      resolved: ReturnType<typeof resolveParticipantTableForRound>;
    } => {
      const cleanTok = tok.trim();
      if (cleanTok) {
        saveStoredParticipantToken(detail.id, cleanTok);
      }
      const myReg = detail.myRegistration;
      const effectivePairId =
        myReg?.pairId?.trim() || getStoredParticipantPairId(detail.id) || undefined;
      if (myReg?.pairId?.trim()) {
        saveStoredParticipantPairId(detail.id, myReg.pairId.trim());
      }
      const resolved = resolveParticipantTableForRound(detail, {
        ...(effectivePairId ? { pairId: effectivePairId } : {}),
      });
      const p1 = myReg?.playerName?.trim() || '';
      const p2 = myReg?.partnerName?.trim() || '';
      const pairLabel = myReg
        ? p2
          ? `${p1} & ${p2}`
          : p1
        : resolved
          ? `#${resolved.pairNo}`
          : detail.title;
      const banner: ParticipantSeatBannerData = {
        tournamentId: detail.id,
        tournamentTitle: detail.title,
        participantToken: tok,
        ...(p1 ? { player1Name: p1 } : {}),
        ...(p2 ? { player2Name: p2 } : {}),
        pairLabel,
        pairId: effectivePairId ?? null,
        round: resolved?.round ?? detail.currentAssignment?.round ?? detail.currentRound ?? null,
        tableId: resolved?.tableId ?? null,
        direction: resolved?.direction ?? null,
        pairNo: resolved?.pairNo ?? null,
        seatingCount:
          (detail.seating?.length ?? 0) ||
          (detail.approvedRegistrations?.filter((r) => r.pairNumber !== undefined).length ?? 0),
        assignmentsCount:
          (detail.movement?.assignments?.length ?? 0) || (detail.currentAssignment ? 1 : 0),
        selectedPlayerSlot: storedSlot,
      };
      return { banner, resolved };
    },
    []
  );

  const launchDirectTournamentSeat = useCallback(
    async (
      target: ParticipantSeatBannerData,
      slot: ParticipantPlayerSlot | null,
      opts?: {
        preloadedDetail?: OnlineTournamentDetail;
        cardTournamentId?: string;
      }
    ): Promise<void> => {
      const reportBlocked = (diag: DirectTournamentJoinDiagnostic): void => {
        console.warn('[MyBridge] Go to my table blocked:', diag);
        const message = formatDirectJoinDiagnosticError(diag);
        setDirectJoinError(message);
        if (opts?.cardTournamentId) {
          setCardJoinError({ tournamentId: opts.cardTournamentId, message });
        }
      };

      setIsJoiningDirectSeat(true);
      setDirectJoinError(null);
      if (opts?.cardTournamentId) {
        setCardJoinError(null);
      }

      try {
        const tok =
          target.participantToken?.trim() ||
          getStoredParticipantToken(target.tournamentId) ||
          getParticipantTokenFromUrl(target.tournamentId) ||
          '';

        let effectiveTarget: ParticipantSeatBannerData = target;
        let detailForDiag: OnlineTournamentDetail | undefined = opts?.preloadedDetail;

        // Ververs toernooi-detail wanneer tafel/richting nog ontbreken (bijv. TD startte net het toernooi)
        if ((!effectiveTarget.tableId || !effectiveTarget.direction) && tok && !detailForDiag) {
          try {
            const refreshed = await fetchOnlineTournamentDetail(target.tournamentId, {
              ...(workerUrl ? { workerUrl } : {}),
              ...(fetchImpl ? { fetchImpl } : {}),
              participantToken: tok,
            });
            detailForDiag = refreshed;
            const rebuilt = buildBannerFromDetail(
              refreshed,
              tok,
              slot ?? target.selectedPlayerSlot ?? getStoredParticipantPlayerSlot(refreshed.id, tok)
            );
            effectiveTarget = rebuilt.banner;
            setParticipantSeatBanner(rebuilt.banner);
          } catch (refreshErr) {
            console.error('[MyBridge] Go to my table detail refresh failed:', {
              tournamentId: target.tournamentId,
              error: refreshErr,
            });
            const msg = translateApiError(refreshErr);
            setDirectJoinError(msg);
            if (opts?.cardTournamentId) {
              setCardJoinError({ tournamentId: opts.cardTournamentId, message: msg });
            }
            return;
          }
        }

        const evalResult = evaluateDirectTournamentJoin({
          tournamentId: effectiveTarget.tournamentId,
          participantToken: tok,
          selectedMember: slot,
          currentRound:
            effectiveTarget.round ??
            detailForDiag?.currentAssignment?.round ??
            detailForDiag?.currentRound ??
            1,
          pairId:
            effectiveTarget.pairId ??
            detailForDiag?.myRegistration?.pairId ??
            getStoredParticipantPairId(effectiveTarget.tournamentId),
          pairNo: effectiveTarget.pairNo ?? null,
          tableId: effectiveTarget.tableId ?? null,
          direction: effectiveTarget.direction ?? null,
          player1Name: effectiveTarget.player1Name ?? null,
          player2Name: effectiveTarget.player2Name ?? null,
          pairLabel: effectiveTarget.pairLabel,
          seatingCount:
            effectiveTarget.seatingCount ??
            ((detailForDiag?.seating?.length ?? 0) ||
              (detailForDiag?.approvedRegistrations?.filter((r) => r.pairNumber !== undefined)
                .length ?? 0)),
          assignmentsCount:
            effectiveTarget.assignmentsCount ??
            ((detailForDiag?.movement?.assignments?.length ?? 0) ||
              (detailForDiag?.currentAssignment ? 1 : 0)),
          hasLaunchHandler: Boolean(onLaunchTournamentTable),
        });

        if (!evalResult.ok) {
          reportBlocked(evalResult.diagnostic);
          return;
        }

        const { plan } = evalResult;
        const res = await joinDirectTournamentSeat({
          tournamentId: plan.tournamentId,
          participantToken: plan.participantToken,
          tableId: plan.tableId,
          round: plan.round,
          seat: plan.seat,
          playerName: plan.playerName,
          workerUrl: effectiveWorkerUrl,
          ...(fetchImpl ? { fetchImpl } : {}),
        });
        if (!res.ok) {
          reportBlocked({
            reason: 'JOIN_API_ERROR',
            tournamentId: plan.tournamentId,
            hasParticipantToken: true,
            selectedMember: slot,
            currentRound: plan.round,
            pairId:
              effectiveTarget.pairId ??
              getStoredParticipantPairId(effectiveTarget.tournamentId) ??
              null,
            pairNo: effectiveTarget.pairNo ?? null,
            tableId: plan.tableId,
            direction: plan.direction,
            seatingCount: effectiveTarget.seatingCount ?? detailForDiag?.seating?.length ?? 0,
            assignmentsCount:
              effectiveTarget.assignmentsCount ??
              detailForDiag?.movement?.assignments?.length ??
              0,
            errorCode: res.errorCode,
            errorMessage: res.errorMessage,
          });
          return;
        }
        onLaunchTournamentTable?.(res.launch);
      } catch (err) {
        console.error('[MyBridge] Go to my table unexpected error:', {
          tournamentId: target.tournamentId,
          slot,
          error: err,
        });
        const msg = translateApiError(err);
        setDirectJoinError(msg);
        if (opts?.cardTournamentId) {
          setCardJoinError({ tournamentId: opts.cardTournamentId, message: msg });
        }
      } finally {
        setIsJoiningDirectSeat(false);
      }
    },
    [
      buildBannerFromDetail,
      effectiveWorkerUrl,
      fetchImpl,
      formatDirectJoinDiagnosticError,
      getParticipantTokenFromUrl,
      onLaunchTournamentTable,
      translateApiError,
      workerUrl,
    ]
  );

  useEffect(() => {
    const rawSearch =
      initialUrlSearch ?? (typeof window !== 'undefined' ? window.location.search : '');
    if (!rawSearch) return;
    const params = new URLSearchParams(rawSearch);
    const tid = params.get('onlineTournament')?.trim() ?? '';
    const tok = params.get('token')?.trim() ?? '';
    if (!tid || !tok) return;

    saveStoredParticipantToken(tid, tok);
    let cancelled = false;
    void (async () => {
      try {
        const detail = await fetchOnlineTournamentDetail(tid, {
          ...clientOpts,
          participantToken: tok,
        });
        if (cancelled) return;
        const storedSlot = getStoredParticipantPlayerSlot(detail.id, tok);
        const { banner, resolved } = buildBannerFromDetail(detail, tok, storedSlot);
        if (resolved || detail.myRegistration) {
          setParticipantSeatBanner(banner);
          if (storedSlot && resolved && resolved.direction !== 'BYE' && onLaunchTournamentTable) {
            void launchDirectTournamentSeat(banner, storedSlot, { preloadedDetail: detail });
          }
        }
      } catch (err) {
        console.warn('[MyBridge] Deep-link detail ophalen mislukt:', {
          tournamentId: tid,
          error: err,
        });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [
    buildBannerFromDetail,
    initialUrlSearch,
    workerUrl,
    fetchImpl,
    launchDirectTournamentSeat,
    onLaunchTournamentTable,
  ]);

  const handleSelectPlayerSlot = (slot: ParticipantPlayerSlot): void => {
    setDirectJoinError(null);
    setCardJoinError(null);
    let updatedBanner: ParticipantSeatBannerData | null = null;
    setParticipantSeatBanner((prev) => {
      if (!prev) return prev;
      if (prev.participantToken) {
        saveStoredParticipantPlayerSlot(prev.tournamentId, prev.participantToken, slot);
      }
      updatedBanner = { ...prev, selectedPlayerSlot: slot };
      return updatedBanner;
    });
    const current =
      updatedBanner ??
      (participantSeatBanner ? { ...participantSeatBanner, selectedPlayerSlot: slot } : null);
    if (current && onLaunchTournamentTable) {
      void launchDirectTournamentSeat(current, slot);
    }
  };

  const handleSwitchPlayerSlot = (): void => {
    setDirectJoinError(null);
    setCardJoinError(null);
    setParticipantSeatBanner((prev) => {
      if (!prev) return prev;
      if (prev.participantToken) {
        clearStoredParticipantPlayerSlot(prev.tournamentId, prev.participantToken);
      }
      return { ...prev, selectedPlayerSlot: null };
    });
  };

  const handleOpenTournamentSeatForCard = async (item: OnlineTournamentSummary): Promise<void> => {
    const tok = getStoredParticipantToken(item.id) || getParticipantTokenFromUrl(item.id);
    if (!onLaunchTournamentTable) {
      onGoToPlayerTable?.(item);
      return;
    }
    if (!tok) {
      const diag: DirectTournamentJoinDiagnostic = {
        reason: 'MISSING_PARTICIPANT_TOKEN',
        tournamentId: item.id,
        hasParticipantToken: false,
        selectedMember: null,
        currentRound: null,
        pairId: getStoredParticipantPairId(item.id),
        pairNo: null,
        tableId: null,
        direction: null,
        seatingCount: 0,
        assignmentsCount: 0,
      };
      console.warn('[MyBridge] Go to my table blocked (card):', diag);
      const msg = formatDirectJoinDiagnosticError(diag);
      setCardJoinError({ tournamentId: item.id, message: msg });
      setDirectJoinError(msg);
      return;
    }
    setDirectJoinError(null);
    setCardJoinError(null);
    try {
      const detail = await fetchOnlineTournamentDetail(item.id, {
        ...clientOpts,
        participantToken: tok,
      });
      const storedSlot = getStoredParticipantPlayerSlot(detail.id, tok);
      const { banner } = buildBannerFromDetail(detail, tok, storedSlot);
      setParticipantSeatBanner(banner);
      if (!storedSlot) {
        const diag: DirectTournamentJoinDiagnostic = {
          reason: 'MISSING_PLAYER_SLOT',
          tournamentId: detail.id,
          hasParticipantToken: true,
          selectedMember: null,
          currentRound: banner.round ?? detail.currentRound ?? 1,
          pairId: banner.pairId ?? null,
          pairNo: banner.pairNo ?? null,
          tableId: banner.tableId ?? null,
          direction: banner.direction ?? null,
          seatingCount: detail.seating?.length ?? 0,
          assignmentsCount: detail.movement?.assignments?.length ?? 0,
        };
        console.warn('[MyBridge] Go to my table wacht op spelerkeuze:', diag);
        setCardJoinError({
          tournamentId: item.id,
          message: formatDirectJoinDiagnosticError(diag),
        });
        if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
        return;
      }
      await launchDirectTournamentSeat(banner, storedSlot, {
        preloadedDetail: detail,
        cardTournamentId: item.id,
      });
    } catch (err) {
      console.error('[MyBridge] Go to my table detail fetch failed (card):', {
        tournamentId: item.id,
        error: err,
      });
      const msg = translateApiError(err);
      setDirectJoinError(msg);
      setCardJoinError({ tournamentId: item.id, message: msg });
    }
  };

  const localizedSeatLabel = (seat: OnlineSeatCode): string => {
    switch (seat) {
      case 'N':
        return t('onlineTournaments.deelnemerStoelNoord');
      case 'E':
        return t('onlineTournaments.deelnemerStoelOost');
      case 'S':
        return t('onlineTournaments.deelnemerStoelZuid');
      case 'W':
        return t('onlineTournaments.deelnemerStoelWest');
    }
  };

  const handleCopyCode = async (code: string, key: string): Promise<void> => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(code);
      }
    } catch {
      // Kopieerfout negeren in beperkte iframe-omgeving
    }
    setCopiedCodeKey(key);
    setTimeout(() => {
      setCopiedCodeKey((prev) => (prev === key ? null : prev));
    }, 2000);
  };

  const resetCreateForm = () => {
    setCreateTitle('');
    setCreateDate('');
    setCreateTime('19:30');
    setCreateFormat('MP');
    setCreateRounds('4');
    setCreateBoards('4');
    setCreateMaxPairs('');
    setCreateTdName('');
    setCreateAdmission('open');
    setCreateJoinCode('');
    setCreateError(null);
    setCreatedResult(null);
  };

  const handleTdLoginSubmit = async (): Promise<void> => {
    if (!tdLoginEmail.trim() || !tdLoginPassword) {
      setTdLoginError(t('onlineTournaments.tdLoginFoutOngeldig'));
      return;
    }
    setIsTdLoggingIn(true);
    setTdLoginError(null);
    try {
      const res = await tdLoginRequest({
        workerUrl: effectiveWorkerUrl,
        email: tdLoginEmail.trim(),
        password: tdLoginPassword,
        ...(fetchImpl ? { fetchImpl } : {}),
      });
      if (!res.ok || !res.session) {
        setTdLoginError(t('onlineTournaments.tdLoginFoutOngeldig'));
        return;
      }
      setLocalTdSession(res.session);
      onTdLoginSuccess?.(res.session);
      setTdLoginPassword('');
      setIsTdLoginOpen(false);
    } finally {
      setIsTdLoggingIn(false);
    }
  };

  const handleTdLogoutClick = async (): Promise<void> => {
    const token = activeTdSession?.tdToken?.trim();
    if (token) {
      await tdLogoutRequest({
        workerUrl: effectiveWorkerUrl,
        tdToken: token,
        ...(fetchImpl ? { fetchImpl } : {}),
      });
    }
    setLocalTdSession(null);
    setIsCreateOpen(false);
    onTdLogout?.();
  };

  const handleCreateSubmit = async (): Promise<void> => {
    const tdAuthToken = activeTdSession?.tdToken?.trim() ?? '';
    if (!tdAuthToken) {
      setCreateError(t('onlineTournaments.errorTdAuthRequired'));
      setIsCreateOpen(false);
      setIsTdLoginOpen(true);
      return;
    }
    if (!createTitle.trim()) {
      setCreateError(t('onlineTournaments.foutTitelVerplicht'));
      return;
    }
    let scheduledIso: string | undefined;
    if (createDate.trim()) {
      const parsedIso = parseEuropeanDateTimeToIso(createDate, createTime || '19:30');
      if (!parsedIso) {
        setCreateError(t('onlineTournaments.foutOngeldigeDatumTijd'));
        return;
      }
      scheduledIso = parsedIso;
    }
    setIsCreating(true);
    setCreateError(null);
    try {
      const maxPairsNum = createMaxPairs.trim() ? Number(createMaxPairs) : undefined;
      const resolvedTdName = resolveTdDisplayNameFallback({
        tdName: createTdName,
        sessionDisplayName: activeTdSession?.displayName,
        accountEmail: activeTdSession?.email,
      });
      const res = await createOnlineTournament(
        {
          title: createTitle.trim(),
          ...(scheduledIso ? { scheduledAt: scheduledIso } : {}),
          format: createFormat,
          rounds: Math.max(1, Number(createRounds) || 1),
          boardsPerRound: Math.max(1, Number(createBoards) || 1),
          ...(maxPairsNum && Number.isFinite(maxPairsNum) && maxPairsNum > 0
            ? { maxPairs: maxPairsNum }
            : {}),
          tdName: resolvedTdName,
          admissionMode: createAdmission,
          ...(createJoinCode.trim() ? { joinCode: createJoinCode.trim() } : {}),
        },
        {
          ...clientOpts,
          tdAuthToken,
          tdDisplayName: activeTdSession?.displayName,
          tdEmail: activeTdSession?.email,
        }
      );
      if (res.tournament.id && res.tdToken) {
        saveStoredTdToken(res.tournament.id, res.tdToken);
      }
      setCreatedResult(res);
      setTournaments((prev) => [res.tournament, ...prev.filter((item) => item.id !== res.tournament.id)]);
    } catch (err) {
      if (
        err instanceof OnlineTournamentApiError &&
        (err.status === 401 || err.status === 403 || err.code === 'UNAUTHORIZED')
      ) {
        setLocalTdSession(null);
        onTdLogout?.();
        setCreateError(t('onlineTournaments.errorTdAuthRequired'));
      } else {
        setCreateError(translateApiError(err));
      }
    } finally {
      setIsCreating(false);
    }
  };

  const openRegisterModal = async (tournament: OnlineTournamentSummary): Promise<void> => {
    setActiveRegisterTournament(tournament);
    setRegError(null);
    setRegNotice(null);
    setRegRecoveryCode(null);
    setRegJoinCode('');

    const existingToken = getStoredParticipantToken(tournament.id);
    const existingPairId = getStoredParticipantPairId(tournament.id);
    setRegApprovedList([]);
    setRegMyResult(null);
    setRegBoardResults([]);
    if (tournament.status === 'FINISHED') {
      void getBoardResults(
        tournament.id,
        existingToken ? { participantToken: existingToken } : {},
        clientOpts
      )
        .then((res) => setRegBoardResults(res.boardResults))
        .catch(() => undefined);
    }
    if (existingToken) {
      setRegMode('manage');
      setRegPairId(existingPairId);
      setRegPlayerName('');
      setRegPartnerName('');
      setRegStatus(null);
      try {
        const detail = await fetchOnlineTournamentDetail(tournament.id, {
          ...clientOpts,
          participantToken: existingToken,
        });
        const match =
          detail.myRegistration ??
          (existingPairId
            ? detail.registrations.find((r) => r.pairId === existingPairId)
            : undefined);
        if (match) {
          setRegPlayerName(match.playerName);
          setRegPartnerName(match.partnerName ?? '');
          setRegStatus(match.status);
          setRegPairId(match.pairId);
        }
        setRegApprovedList(
          detail.approvedRegistrations ??
            detail.registrations.filter((r) => r.status === 'APPROVED')
        );
        setRegMyResult(detail.myResult ?? null);
      } catch {
        // Detail niet kritisch bij openen van beheer-modal
      }
    } else {
      setRegMode('create');
      setRegPairId(null);
      setRegPlayerName('');
      setRegPartnerName('');
      setRegStatus(null);
    }
  };

  const handleRegisterSubmit = async (): Promise<void> => {
    if (!activeRegisterTournament) return;
    if (!regPlayerName.trim()) {
      setRegError(t('onlineTournaments.foutNaamVerplicht'));
      return;
    }
    if (activeRegisterTournament.requiresJoinCode && !regJoinCode.trim()) {
      setRegError(t('onlineTournaments.foutJoinCodeVerplicht'));
      return;
    }
    setIsRegBusy(true);
    setRegError(null);
    setRegNotice(null);
    try {
      const res = await registerForOnlineTournament(
        activeRegisterTournament.id,
        {
          playerName: regPlayerName.trim(),
          ...(regPartnerName.trim() ? { partnerName: regPartnerName.trim() } : {}),
          ...(regJoinCode.trim() ? { joinCode: regJoinCode.trim() } : {}),
        },
        clientOpts
      );
      setRegPairId(res.registration.pairId);
      setRegStatus(res.registration.status);
      setRegRecoveryCode(res.recoveryCode);
      setRegMode('manage');
      void loadTournaments();
    } catch (err) {
      setRegError(translateApiError(err));
    } finally {
      setIsRegBusy(false);
    }
  };

  const handleUpdateRegistration = async (): Promise<void> => {
    if (!activeRegisterTournament || !regPairId) return;
    const token = getStoredParticipantToken(activeRegisterTournament.id);
    if (!token) return;
    if (!regPlayerName.trim()) {
      setRegError(t('onlineTournaments.foutNaamVerplicht'));
      return;
    }
    setIsRegBusy(true);
    setRegError(null);
    setRegNotice(null);
    try {
      const trimmedPartner = regPartnerName.trim();
      const updated = await updateTournamentRegistration(
        activeRegisterTournament.id,
        regPairId,
        {
          playerName: regPlayerName.trim(),
          ...(trimmedPartner ? { partnerName: trimmedPartner } : {}),
        },
        token,
        'participant',
        clientOpts
      );
      setRegStatus(updated.status);
      setRegNotice(t('onlineTournaments.opgeslagenMelding'));
      void loadTournaments();
    } catch (err) {
      setRegError(translateApiError(err));
    } finally {
      setIsRegBusy(false);
    }
  };

  const handleWithdrawRegistration = async (): Promise<void> => {
    if (!activeRegisterTournament || !regPairId) return;
    const token = getStoredParticipantToken(activeRegisterTournament.id);
    if (!token) return;
    setIsRegBusy(true);
    setRegError(null);
    setRegNotice(null);
    try {
      await deleteTournamentRegistration(
        activeRegisterTournament.id,
        regPairId,
        token,
        'participant',
        clientOpts
      );
      setActiveRegisterTournament(null);
      void loadTournaments();
    } catch (err) {
      setRegError(translateApiError(err));
    } finally {
      setIsRegBusy(false);
    }
  };

  const handleOpenTd = (tournament: OnlineTournamentSummary): void => {
    const resolution = resolveTdOpenTarget(
      tournament,
      activeTdSession,
      getStoredTdToken(tournament.id)
    );
    if (resolution.action === 'open') {
      onOpenTdForTournament?.(tournament.id, resolution.token);
      return;
    }
    setRecoveryTarget({ tournament, role: 'td' });
    setRecoveryInput('');
    setRecoveryError(null);
  };

  const handleRecoverySubmit = async (): Promise<void> => {
    if (!recoveryTarget) return;
    if (!recoveryInput.trim()) {
      setRecoveryError(t('onlineTournaments.foutHerstelcodeVerplicht'));
      return;
    }
    setIsRecovering(true);
    setRecoveryError(null);
    try {
      const res = await recoverTournamentToken(
        recoveryTarget.tournament.id,
        recoveryTarget.role,
        recoveryInput.trim(),
        clientOpts
      );
      const targetTournament = recoveryTarget.tournament;
      const role = recoveryTarget.role;
      setRecoveryTarget(null);
      setRecoveryInput('');
      if (role === 'td') {
        onOpenTdForTournament?.(targetTournament.id, res.token);
      } else {
        await openRegisterModal(targetTournament);
      }
    } catch (err) {
      setRecoveryError(translateApiError(err));
    } finally {
      setIsRecovering(false);
    }
  };

  const filtered = tournaments.filter((item) => matchesFilter(item.status, filter));

  return (
    <div data-testid="online-tournaments-view" className="space-y-4">
      {participantSeatBanner && participantSeatBanner.selectedPlayerSlot === null && (
        <div
          data-testid="online-participant-who-are-you-card"
          className="rounded-xl border border-emerald-300 dark:border-emerald-700 bg-emerald-50/80 dark:bg-emerald-950/40 px-4 py-3.5 space-y-2.5 text-xs text-slate-900 dark:text-slate-100"
        >
          <div className="space-y-0.5">
            <div className="text-sm font-bold text-emerald-950 dark:text-emerald-100">
              {t('onlineTournaments.wieBenJijTitel')}
            </div>
            <div className="text-[11px] text-slate-600 dark:text-slate-300">
              {participantSeatBanner.tournamentTitle} — {participantSeatBanner.pairLabel}
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              data-testid="online-choose-player1-btn"
              onClick={() => handleSelectPlayerSlot('player1')}
              className="px-3 py-2.5 rounded-lg border border-emerald-400 dark:border-emerald-600 bg-white dark:bg-slate-900 hover:bg-emerald-100/70 dark:hover:bg-emerald-900/50 text-left font-semibold text-emerald-950 dark:text-emerald-100 cursor-pointer transition-colors"
            >
              {t('onlineTournaments.wieBenJijSpeler1Knop').replace(
                '{name}',
                participantSeatBanner.player1Name || t('onlineTournaments.veldSpeler')
              )}
            </button>
            <button
              type="button"
              data-testid="online-choose-player2-btn"
              onClick={() => handleSelectPlayerSlot('player2')}
              className="px-3 py-2.5 rounded-lg border border-emerald-400 dark:border-emerald-600 bg-white dark:bg-slate-900 hover:bg-emerald-100/70 dark:hover:bg-emerald-900/50 text-left font-semibold text-emerald-950 dark:text-emerald-100 cursor-pointer transition-colors"
            >
              {t('onlineTournaments.wieBenJijSpeler2Knop').replace(
                '{name}',
                participantSeatBanner.player2Name || t('onlineTournaments.veldPartner')
              )}
            </button>
          </div>
        </div>
      )}
      {participantSeatBanner && participantSeatBanner.selectedPlayerSlot !== null && (() => {
        const chosenSlot = participantSeatBanner.selectedPlayerSlot;
        const activePlayerName =
          chosenSlot === 'player1'
            ? participantSeatBanner.player1Name
            : chosenSlot === 'player2'
              ? participantSeatBanner.player2Name
              : undefined;
        const resolvedSeat =
          chosenSlot && participantSeatBanner.direction
            ? resolveSeatForPlayerSlot(participantSeatBanner.direction, chosenSlot)
            : null;
        return (
          <div
            data-testid="online-participant-seat-banner"
            className="rounded-xl border border-sky-300 dark:border-sky-700 bg-sky-50 dark:bg-sky-950/40 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-sky-950 dark:text-sky-100 tabular-nums"
          >
            <div className="space-y-0.5">
              <div className="flex flex-wrap items-center gap-2 font-bold">
                <span>
                  {t('onlineTournaments.deelnemerTafelBannerTitel')} — {participantSeatBanner.tournamentTitle}
                </span>
                {activePlayerName && (
                  <span className="px-1.5 py-0.5 rounded bg-sky-200/70 dark:bg-sky-900/70 text-[11px] font-semibold">
                    {activePlayerName}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-sky-900 dark:text-sky-200">
                <span className="font-semibold">{participantSeatBanner.pairLabel}</span>
                {typeof participantSeatBanner.round === 'number' && (
                  <>
                    <span>·</span>
                    <span>R{participantSeatBanner.round}</span>
                  </>
                )}
                {participantSeatBanner.tableId && (
                  <>
                    <span>·</span>
                    <span className="font-mono font-bold">
                      {formatDisplayTableId(
                        participantSeatBanner.tableId,
                        participantSeatBanner.tournamentId
                      )}
                    </span>
                  </>
                )}
                {participantSeatBanner.direction && (
                  <>
                    <span>·</span>
                    <span className="font-bold">
                      {participantSeatBanner.direction === 'NS'
                        ? t('onlineTournaments.deelnemerRichtingNz')
                        : participantSeatBanner.direction === 'EW'
                          ? t('onlineTournaments.deelnemerRichtingOw')
                          : t('onlineTournaments.deelnemerRichtingBye')}
                    </span>
                  </>
                )}
                {resolvedSeat && (
                  <>
                    <span>·</span>
                    <span
                      data-testid="online-participant-resolved-seat"
                      className="font-bold text-emerald-900 dark:text-emerald-200"
                    >
                      {t('onlineTournaments.deelnemerStoelLabel').replace(
                        '{seat}',
                        localizedSeatLabel(resolvedSeat)
                      )}
                    </span>
                  </>
                )}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {(chosenSlot === 'player1' || chosenSlot === 'player2') && (
                <button
                  type="button"
                  data-testid="online-switch-player-btn"
                  onClick={handleSwitchPlayerSlot}
                  className="px-2.5 py-1.5 rounded-lg border border-sky-300 dark:border-sky-700 bg-white/80 dark:bg-slate-900/70 hover:bg-sky-100 dark:hover:bg-sky-900/60 text-[11px] font-semibold text-sky-900 dark:text-sky-200 cursor-pointer"
                >
                  {t('onlineTournaments.wisselSpelerKnop')}
                </button>
              )}
              {(onLaunchTournamentTable || onGoToPlayerTable) && (
                <button
                  type="button"
                  data-testid="online-banner-go-to-table-btn"
                  disabled={isJoiningDirectSeat}
                  onClick={() => {
                    if (onLaunchTournamentTable) {
                      void launchDirectTournamentSeat(participantSeatBanner, chosenSlot ?? null);
                      return;
                    }
                    const match = tournaments.find(
                      (item) => item.id === participantSeatBanner.tournamentId
                    );
                    if (match) {
                      onGoToPlayerTable?.(match);
                    } else {
                      console.warn('[MyBridge] Go to my table blocked (no launch handler / no matching tournament):', {
                        tournamentId: participantSeatBanner.tournamentId,
                        chosenSlot,
                      });
                      setDirectJoinError(t('onlineTournaments.directTafelVerbindenFout'));
                    }
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-sky-700 hover:bg-sky-800 text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  <Play className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {isJoiningDirectSeat
                      ? t('onlineTournaments.directTafelVerbindenBezig')
                      : t('onlineTournaments.gaNaarMijnTafelKnop')}
                  </span>
                </button>
              )}
            </div>
            {directJoinError && (
              <div
                data-testid="online-direct-join-error"
                role="alert"
                className="w-full px-2.5 py-1.5 rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 text-[11px] text-red-900 dark:text-red-200"
              >
                {directJoinError}
              </div>
            )}
          </div>
        );
      })()}
      {/* Kop & primaire acties */}
      <div className="bg-white dark:bg-slate-900 border border-slate-300/90 dark:border-slate-700 rounded-xl p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            {t('onlineTournaments.titel')}
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            {t('onlineTournaments.ondertitel')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="online-tournaments-refresh-btn"
            onClick={() => void loadTournaments()}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>{t('onlineTournaments.verversenKnop')}</span>
          </button>
          {isTdAuthorized ? (
            <>
              <span
                data-testid="online-td-session-badge"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200"
              >
                <Shield className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {t('onlineTournaments.tdIngelogdAls').replace(
                    '{name}',
                    activeTdSession?.displayName || activeTdSession?.email || activeTdSession?.tdId || 'TD'
                  )}
                </span>
              </span>
              <button
                type="button"
                data-testid="online-td-logout-btn"
                onClick={() => void handleTdLogoutClick()}
                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                {t('onlineTournaments.tdUitlogKnop')}
              </button>
              <button
                type="button"
                data-testid="online-tournaments-new-btn"
                onClick={() => {
                  resetCreateForm();
                  setIsCreateOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold bg-emerald-700 hover:bg-emerald-800 text-white cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t('onlineTournaments.nieuwToernooiKnop').replace(/^\+\s*/, '')}</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              data-testid="online-td-login-btn"
              onClick={() => {
                setTdLoginError(null);
                setIsTdLoginOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/60 cursor-pointer whitespace-nowrap"
            >
              <Shield className="w-3.5 h-3.5 shrink-0" />
              <span>{t('onlineTournaments.tdLoginKnop')}</span>
            </button>
          )}
        </div>
      </div>

      {/* 3 Statusfilters */}
      <div
        role="tablist"
        aria-label={t('onlineTournaments.titel')}
        className="inline-flex flex-wrap items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg border border-slate-200 dark:border-slate-700"
      >
        {(
          [
            ['open', t('onlineTournaments.filterOpen')],
            ['running', t('onlineTournaments.filterLopend')],
            ['finished', t('onlineTournaments.filterAfgerond')],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={filter === value}
            data-testid={`online-filter-${value}`}
            onClick={() => setFilter(value)}
            className={`px-3 py-1 rounded-md text-xs font-bold cursor-pointer transition-colors ${
              filter === value
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Korte contextuele speler-help */}
      <details
        data-testid="online-player-help"
        className="rounded-lg border border-sky-200 dark:border-sky-800 bg-sky-50/60 dark:bg-sky-950/30 px-3 py-2 text-xs text-sky-950 dark:text-sky-100"
      >
        <summary className="font-semibold cursor-pointer select-none">
          ? {t('onlineTournaments.helpOnlineSpelerTitel')}
        </summary>
        <p className="mt-1 leading-relaxed">{t('onlineTournaments.helpOnlineSpelerTekst')}</p>
      </details>

      {/* Foutmelding */}
      <div className="min-h-[20px]">
        {listError && (
          <div
            data-testid="online-tournaments-error"
            className="px-3 py-2 rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 text-xs text-red-900 dark:text-red-200"
          >
            {listError}
          </div>
        )}
      </div>

      {/* Lijst */}
      {isLoading ? (
        <div className="min-h-[120px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs text-slate-500 dark:text-slate-400">
          {t('onlineTournaments.laden')}
        </div>
      ) : filtered.length === 0 ? (
        <div
          data-testid="online-tournaments-empty"
          className="min-h-[120px] flex items-center justify-center rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white/70 dark:bg-slate-900/60 text-xs text-slate-500 dark:text-slate-400"
        >
          {t('onlineTournaments.leegFilter')}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filtered.map((item) => {
            const hasParticipantToken = Boolean(getStoredParticipantToken(item.id));
            const pairsText =
              item.maxPairs && item.maxPairs > 0
                ? t('onlineTournaments.parenTellerMetMax')
                    .replace('{count}', String(item.approvedCount))
                    .replace('{max}', String(item.maxPairs))
                : t('onlineTournaments.parenTeller').replace('{count}', String(item.approvedCount));
            const roundsText = t('onlineTournaments.rondenEnSpellen')
              .replace('{rounds}', String(item.rounds))
              .replace('{boards}', String(item.boardsPerRound));
            return (
              <article
                key={item.id}
                data-testid={`online-tournament-card-${item.id}`}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-4 shadow-xs flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                        {item.title}
                      </h3>
                      <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                        <CalendarClock className="w-3.5 h-3.5 shrink-0" />
                        <span className="tabular-nums">{formatScheduledLabel(item.scheduledAt ?? item.date)}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {item.requiresJoinCode && (
                        <span
                          title={t('onlineTournaments.codeVereistLabel')}
                          aria-label={t('onlineTournaments.codeVereistLabel')}
                          data-testid={`online-tournament-lock-${item.id}`}
                          className="inline-flex items-center justify-center w-6 h-6 rounded border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200"
                        >
                          <Lock className="w-3.5 h-3.5" />
                        </span>
                      )}
                      <span
                        className={`px-2 py-0.5 rounded border text-[11px] font-bold ${formatStatusBadgeClass(item.status)}`}
                      >
                        {statusLabel(item.status)}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                    <span className="font-mono font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100">
                      {item.format}
                    </span>
                    <span>{roundsText}</span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                      <span>{pairsText}</span>
                    </span>
                    {typeof item.pendingCount === 'number' && item.pendingCount > 0 && (
                      <span
                        data-testid={`online-tournament-pending-badge-${item.id}`}
                        className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700 text-[10px] font-bold text-amber-900 dark:text-amber-200 tabular-nums"
                      >
                        {t('onlineTournaments.tdWachtendBadge').replace(
                          '{count}',
                          String(item.pendingCount)
                        )}
                      </span>
                    )}
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <div
                    data-testid={`online-card-player-actions-${item.id}`}
                    className="flex flex-wrap items-center gap-2 min-w-0 flex-1"
                  >
                    {item.status === 'OPEN' && (
                      <>
                        <button
                          type="button"
                          data-testid={`online-register-btn-${item.id}`}
                          onClick={() => void openRegisterModal(item)}
                          className="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-700 hover:bg-emerald-800 text-white cursor-pointer"
                        >
                          {hasParticipantToken
                            ? t('onlineTournaments.mijnInschrijvingKnop')
                            : t('onlineTournaments.inschrijvenKnop')}
                        </button>
                        <button
                          type="button"
                          data-testid={`online-recover-link-${item.id}`}
                          onClick={() => {
                            setRecoveryTarget({ tournament: item, role: 'participant' });
                            setRecoveryInput('');
                            setRecoveryError(null);
                          }}
                          className="text-[11px] font-medium text-emerald-800 dark:text-emerald-300 hover:underline cursor-pointer"
                        >
                          {t('onlineTournaments.herstelcodeLink')}
                        </button>
                      </>
                    )}

                    {item.status === 'CLOSED' && (
                      <span
                        data-testid={`online-closed-status-${item.id}`}
                        className="text-xs font-medium text-slate-600 dark:text-slate-400"
                      >
                        {t('onlineTournaments.inschrijfGeslotenKort')}
                      </span>
                    )}

                    {item.status === 'RUNNING' &&
                      (hasParticipantToken ? (
                        <button
                          type="button"
                          data-testid={`online-go-to-table-btn-${item.id}`}
                          disabled={isJoiningDirectSeat}
                          onClick={() => void handleOpenTournamentSeatForCard(item)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-sky-700 hover:bg-sky-800 text-white cursor-pointer disabled:opacity-50"
                        >
                          <Play className="w-3.5 h-3.5" />
                          <span>{t('onlineTournaments.gaNaarMijnTafelKnop')}</span>
                        </button>
                      ) : (
                        <span
                          data-testid={`online-running-no-seat-${item.id}`}
                          className="text-xs font-medium text-slate-600 dark:text-slate-400"
                        >
                          {t('onlineTournaments.lopendGeenTafelMelding')}
                        </span>
                      ))}

                    {item.status === 'FINISHED' && (
                      <button
                        type="button"
                        data-testid={`online-results-btn-${item.id}`}
                        onClick={() => void openRegisterModal(item)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-800 hover:bg-slate-900 dark:bg-slate-200 dark:hover:bg-white text-white dark:text-slate-900 cursor-pointer"
                      >
                        <BarChart3 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{t('onlineTournaments.resultatenKnop')}</span>
                      </button>
                    )}
                  </div>

                  <div
                    data-testid={`online-card-td-actions-${item.id}`}
                    className="pl-2.5 border-l border-slate-200 dark:border-slate-700 shrink-0 flex items-center gap-1.5"
                  >
                    <button
                      type="button"
                      data-testid={`online-td-btn-${item.id}`}
                      onClick={() => handleOpenTd(item)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                    >
                      <Shield className="w-3.5 h-3.5 shrink-0" />
                      <span>{t('onlineTournaments.tdKnop')}</span>
                    </button>
                    {superadminKey && (
                      <button
                        type="button"
                        data-testid={`online-superadmin-delete-btn-${item.id}`}
                        title={t('superadmin.verwijderToernooiKnop')}
                        aria-label={t('superadmin.verwijderToernooiKnop')}
                        onClick={() => {
                          setDeleteTournamentError(null);
                          setDeleteTarget(item);
                        }}
                        className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-semibold border border-red-300 dark:border-red-800 bg-white dark:bg-slate-900 text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span className="hidden sm:inline">{t('superadmin.verwijderToernooiKnop')}</span>
                      </button>
                    )}
                  </div>
                </div>
                {cardJoinError && cardJoinError.tournamentId === item.id && (
                  <div
                    data-testid={`online-card-join-error-${item.id}`}
                    role="alert"
                    className="px-2.5 py-1.5 rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 text-[11px] text-red-900 dark:text-red-200"
                  >
                    {cardJoinError.message}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Modal: Nieuw toernooi */}
      {isCreateOpen && (
        <div
          data-testid="online-create-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
        >
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {createdResult
                  ? t('onlineTournaments.tdHerstelTitel')
                  : t('onlineTournaments.maakTitel')}
              </h3>
              <button
                type="button"
                aria-label={t('onlineTournaments.sluitenKnop')}
                onClick={() => setIsCreateOpen(false)}
                className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {createdResult ? (
              <div data-testid="online-create-recovery-card" className="p-4 space-y-4">
                <p className="text-xs text-slate-700 dark:text-slate-300">
                  {t('onlineTournaments.tdHerstelWaarschuwing')}
                </p>
                <div className="flex items-center justify-between gap-2 px-4 py-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700">
                  <span
                    data-testid="online-td-recovery-code"
                    className="font-mono text-lg font-extrabold tracking-widest text-amber-950 dark:text-amber-100"
                  >
                    {createdResult.tdRecoveryCode}
                  </span>
                  <button
                    type="button"
                    data-testid="online-td-recovery-copy-btn"
                    onClick={() => void handleCopyCode(createdResult.tdRecoveryCode, 'td-create')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-700 hover:bg-amber-800 text-white cursor-pointer"
                  >
                    {copiedCodeKey === 'td-create' ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>{t('onlineTournaments.gekopieerdLabel')}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>{t('onlineTournaments.kopieerKnop')}</span>
                      </>
                    )}
                  </button>
                </div>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsCreateOpen(false)}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-600 cursor-pointer"
                  >
                    {t('onlineTournaments.sluitenKnop')}
                  </button>
                  {onOpenTdForTournament &&
                    createdResult.tournament.id &&
                    (createdResult.tdToken || activeTdSession?.tdToken) && (
                    <button
                      type="button"
                      data-testid="online-open-created-td-btn"
                      onClick={() => {
                        const tokToPass =
                          createdResult.tdToken && isTournamentTdToken(createdResult.tdToken)
                            ? createdResult.tdToken.trim()
                            : getStoredTdToken(createdResult.tournament.id) ??
                              createdResult.tdToken ??
                              '';
                        if (createdResult.tournament.id && tokToPass && isTournamentTdToken(tokToPass)) {
                          saveStoredTdToken(createdResult.tournament.id, tokToPass);
                        }
                        setIsCreateOpen(false);
                        onOpenTdForTournament(createdResult.tournament.id, tokToPass);
                      }}
                      className="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-emerald-700 hover:bg-emerald-800 text-white cursor-pointer"
                    >
                      {t('onlineTournaments.openTdPaneelKnop')}
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="p-4 space-y-3 text-xs">
                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    {t('onlineTournaments.veldTitel')}
                  </span>
                  <input
                    type="text"
                    data-testid="online-create-title"
                    value={createTitle}
                    onChange={(e) => setCreateTitle(e.target.value)}
                    placeholder={t('onlineTournaments.veldTitelPlaceholder')}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </label>

                <div className="space-y-3">
                  <EuropeanDateTimePicker
                    dateValue={createDate}
                    timeValue={createTime}
                    onDateChange={setCreateDate}
                    onTimeChange={setCreateTime}
                    dateTestId="online-create-date"
                    timeTestId="online-create-time"
                    calendarButtonTestId="online-create-date-calendar-btn"
                  />
                  <label className="block space-y-1">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      {t('onlineTournaments.veldVorm')}
                    </span>
                    <select
                      data-testid="online-create-format"
                      value={createFormat}
                      onChange={(e) => setCreateFormat(e.target.value === 'IMP' ? 'IMP' : 'MP')}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    >
                      <option value="MP">MP</option>
                      <option value="IMP">IMP</option>
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <label className="block space-y-1">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      {t('onlineTournaments.veldRonden')}
                    </span>
                    <input
                      type="number"
                      min={1}
                      data-testid="online-create-rounds"
                      value={createRounds}
                      onChange={(e) => setCreateRounds(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 tabular-nums"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      {t('onlineTournaments.veldSpellenPerRonde')}
                    </span>
                    <input
                      type="number"
                      min={1}
                      data-testid="online-create-boards"
                      value={createBoards}
                      onChange={(e) => setCreateBoards(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 tabular-nums"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      {t('onlineTournaments.veldMaxParen')}
                    </span>
                    <input
                      type="number"
                      min={2}
                      data-testid="online-create-max-pairs"
                      value={createMaxPairs}
                      onChange={(e) => setCreateMaxPairs(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 tabular-nums"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      {t('onlineTournaments.veldTdNaam')}
                    </span>
                    <input
                      type="text"
                      data-testid="online-create-td-name"
                      value={createTdName}
                      placeholder={resolveTdDisplayNameFallback({
                        sessionDisplayName: activeTdSession?.displayName,
                        accountEmail: activeTdSession?.email,
                      })}
                      onChange={(e) => setCreateTdName(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      {t('onlineTournaments.veldToelating')}
                    </span>
                    <select
                      data-testid="online-create-admission"
                      value={createAdmission}
                      onChange={(e) =>
                        setCreateAdmission(e.target.value === 'approval' ? 'approval' : 'open')
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    >
                      <option value="open">{t('onlineTournaments.toelatingOpen')}</option>
                      <option value="approval">{t('onlineTournaments.toelatingGoedkeuring')}</option>
                    </select>
                  </label>
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="online-create-join-code-input"
                    className="block font-semibold text-slate-700 dark:text-slate-300"
                  >
                    {t('onlineTournaments.veldJoinCode')}
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id="online-create-join-code-input"
                      type="text"
                      data-testid="online-create-join-code"
                      value={createJoinCode}
                      onChange={(e) => setCreateJoinCode(e.target.value)}
                      placeholder={t('onlineTournaments.veldJoinCodePlaceholder')}
                      className="flex-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                    />
                    <button
                      type="button"
                      data-testid="online-create-generate-join-code-btn"
                      onClick={() => setCreateJoinCode(generateJoinCode())}
                      className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 font-semibold text-slate-800 dark:text-slate-200 cursor-pointer whitespace-nowrap"
                    >
                      {t('onlineTournaments.genereerCodeKnop')}
                    </button>
                  </div>
                </div>

                {createError && (
                  <div className="px-3 py-2 rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 text-red-900 dark:text-red-200">
                    {createError}
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsCreateOpen(false)}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 font-semibold cursor-pointer"
                  >
                    {t('onlineTournaments.annulerenKnop')}
                  </button>
                  <button
                    type="button"
                    data-testid="online-create-submit-btn"
                    disabled={isCreating}
                    onClick={() => void handleCreateSubmit()}
                    className="px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold cursor-pointer disabled:opacity-50"
                  >
                    {t('onlineTournaments.aanmakenKnop')}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal: Inschrijven / Mijn inschrijving */}
      {activeRegisterTournament && (
        <div
          data-testid="online-register-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
        >
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800">
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                  {regRecoveryCode
                    ? t('onlineTournaments.inschrijfHerstelTitel')
                    : activeRegisterTournament.status === 'FINISHED'
                      ? t('onlineTournaments.resultatenKnop')
                      : regMode === 'manage'
                        ? t('onlineTournaments.mijnInschrijfTitel')
                        : t('onlineTournaments.inschrijfTitel')}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {activeRegisterTournament.title}
                </p>
              </div>
              <button
                type="button"
                aria-label={t('onlineTournaments.sluitenKnop')}
                onClick={() => setActiveRegisterTournament(null)}
                className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {regRecoveryCode ? (
              <div data-testid="online-register-recovery-card" className="p-4 space-y-4">
                <p className="text-xs text-slate-700 dark:text-slate-300">
                  {t('onlineTournaments.inschrijfHerstelWaarschuwing')}
                </p>
                <div className="flex items-center justify-between gap-2 px-4 py-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700">
                  <span
                    data-testid="online-player-recovery-code"
                    className="font-mono text-lg font-extrabold tracking-widest text-emerald-950 dark:text-emerald-100"
                  >
                    {regRecoveryCode}
                  </span>
                  <button
                    type="button"
                    data-testid="online-player-recovery-copy-btn"
                    onClick={() => void handleCopyCode(regRecoveryCode, 'player-reg')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white cursor-pointer"
                  >
                    {copiedCodeKey === 'player-reg' ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>{t('onlineTournaments.gekopieerdLabel')}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>{t('onlineTournaments.kopieerKnop')}</span>
                      </>
                    )}
                  </button>
                </div>
                <div className="space-y-1">
                  <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    {t('onlineTournaments.toernooiLinkLabel')}
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      data-testid="online-player-tournament-link"
                      value={buildOnlineTournamentShareUrl(activeRegisterTournament.id)}
                      className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-[11px] font-mono text-slate-700 dark:text-slate-200"
                    />
                    <button
                      type="button"
                      data-testid="online-player-link-copy-btn"
                      onClick={() =>
                        void handleCopyCode(
                          buildOnlineTournamentShareUrl(activeRegisterTournament.id),
                          'player-link'
                        )
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      {copiedCodeKey === 'player-link' ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                          <span>{t('onlineTournaments.gekopieerdLabel')}</span>
                        </>
                      ) : (
                        <>
                          <Link2 className="w-3.5 h-3.5" />
                          <span>{t('onlineTournaments.kopieerLinkKnop')}</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setActiveRegisterTournament(null)}
                    className="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-emerald-700 hover:bg-emerald-800 text-white cursor-pointer"
                  >
                    {t('onlineTournaments.sluitenKnop')}
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-4 space-y-3 text-xs">
                {regMode === 'manage' && activeRegisterTournament.status === 'RUNNING' && (
                  <button
                    type="button"
                    data-testid="online-modal-go-to-table-btn"
                    disabled={isJoiningDirectSeat}
                    onClick={() => {
                      const target = activeRegisterTournament;
                      setActiveRegisterTournament(null);
                      void handleOpenTournamentSeatForCard(target);
                    }}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold bg-sky-700 hover:bg-sky-800 text-white cursor-pointer disabled:opacity-50"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>{t('onlineTournaments.gaNaarMijnTafelKnop')}</span>
                  </button>
                )}
                {activeRegisterTournament.status === 'FINISHED' ? (
                  <div className="space-y-3">
                    {regMyResult ? (
                      <div
                        data-testid="online-participant-result-card"
                        className="rounded-lg border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-2.5 space-y-1 tabular-nums"
                      >
                        <div className="font-bold text-emerald-950 dark:text-emerald-100">
                          {t('onlineTournaments.mijnResultaatTitel')}
                        </div>
                        <div className="flex flex-wrap gap-3 text-emerald-900 dark:text-emerald-200 font-semibold">
                          {regMyResult.rank !== undefined && <span>#{regMyResult.rank}</span>}
                          {regMyResult.percentage !== undefined && (
                            <span>{regMyResult.percentage.toFixed(1)}%</span>
                          )}
                          {regMyResult.imps !== undefined && <span>{regMyResult.imps} IMP</span>}
                          {regMyResult.score !== undefined && <span>{regMyResult.score}</span>}
                          {regMyResult.summary && <span>{regMyResult.summary}</span>}
                        </div>
                      </div>
                    ) : (
                      <div className="px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300">
                        {t('onlineTournaments.geenResultatenBeschikbaarMelding')}
                      </div>
                    )}
                    <div data-testid="online-player-frequency-tables">
                      <BoardFrequencyTables
                        boardResults={regBoardResults}
                        scoringFormat={activeRegisterTournament.format}
                      />
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => setActiveRegisterTournament(null)}
                        className="px-3.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 font-semibold cursor-pointer"
                      >
                        {t('onlineTournaments.sluitenKnop')}
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    {activeRegisterTournament.status !== 'OPEN' && (
                      <div
                        data-testid="online-registration-closed-banner"
                        className="px-3 py-2 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 font-medium"
                      >
                        {t('onlineTournaments.inschrijfGeslotenMelding')}
                      </div>
                    )}

                {regStatus && (
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded border border-slate-300 dark:border-slate-600 text-[11px] font-semibold">
                      {regStatus === 'APPROVED'
                        ? t('onlineTournaments.regStatusApproved')
                        : regStatus === 'PENDING'
                          ? t('onlineTournaments.regStatusPending')
                          : t('onlineTournaments.regStatusRejected')}
                    </span>
                  </div>
                )}

                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    {t('onlineTournaments.veldEigenNaam')}
                  </span>
                  <input
                    type="text"
                    data-testid="online-register-player-name"
                    disabled={activeRegisterTournament.status !== 'OPEN' || isRegBusy}
                    value={regPlayerName}
                    onChange={(e) => setRegPlayerName(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 disabled:opacity-60"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    {t('onlineTournaments.veldPartnerNaam')}
                  </span>
                  <input
                    type="text"
                    data-testid="online-register-partner-name"
                    disabled={activeRegisterTournament.status !== 'OPEN' || isRegBusy}
                    value={regPartnerName}
                    onChange={(e) => setRegPartnerName(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 disabled:opacity-60"
                  />
                </label>

                {regMode === 'create' && activeRegisterTournament.requiresJoinCode && (
                  <label className="block space-y-1">
                    <span className="font-semibold text-slate-700 dark:text-slate-300 inline-flex items-center gap-1">
                      <Lock className="w-3.5 h-3.5" />
                      <span>{t('onlineTournaments.veldToegangscode')}</span>
                    </span>
                    <input
                      type="text"
                      data-testid="online-register-join-code"
                      disabled={activeRegisterTournament.status !== 'OPEN' || isRegBusy}
                      value={regJoinCode}
                      onChange={(e) => setRegJoinCode(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono disabled:opacity-60"
                    />
                  </label>
                )}

                {regError && (
                  <div
                    data-testid="online-register-error"
                    className="px-3 py-2 rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 text-red-900 dark:text-red-200"
                  >
                    {regError}
                  </div>
                )}

                {regNotice && (
                  <div className="px-3 py-2 rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200">
                    {regNotice}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                  {regMode === 'manage' && regPairId ? (
                    <button
                      type="button"
                      data-testid="online-register-withdraw-btn"
                      disabled={activeRegisterTournament.status !== 'OPEN' || isRegBusy}
                      onClick={() => void handleWithdrawRegistration()}
                      className="px-3 py-1.5 rounded-lg border border-red-300 dark:border-red-800 text-red-700 dark:text-red-300 font-semibold cursor-pointer disabled:opacity-40"
                    >
                      {t('onlineTournaments.uitschrijvenKnop')}
                    </button>
                  ) : (
                    <span />
                  )}

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveRegisterTournament(null)}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 font-semibold cursor-pointer"
                    >
                      {t('onlineTournaments.sluitenKnop')}
                    </button>
                    {regMode === 'manage' ? (
                      <button
                        type="button"
                        data-testid="online-register-save-btn"
                        disabled={activeRegisterTournament.status !== 'OPEN' || isRegBusy || !regPairId}
                        onClick={() => void handleUpdateRegistration()}
                        className="px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold cursor-pointer disabled:opacity-40"
                      >
                        {t('onlineTournaments.wijzigingOpslaan')}
                      </button>
                    ) : (
                      <button
                        type="button"
                        data-testid="online-register-submit-btn"
                        disabled={activeRegisterTournament.status !== 'OPEN' || isRegBusy}
                        onClick={() => void handleRegisterSubmit()}
                        className="px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold cursor-pointer disabled:opacity-40"
                      >
                        {t('onlineTournaments.inschrijvingBevestigen')}
                      </button>
                    )}
                  </div>
                </div>

                {regMode === 'manage' && regApprovedList.length > 0 && (
                  <div
                    data-testid="online-approved-pairs-list"
                    className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-1.5"
                  >
                    <div className="text-[11px] font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300 tabular-nums">
                      {t('onlineTournaments.goedgekeurdeParenTitel')} ({regApprovedList.length})
                    </div>
                    <ul className="max-h-36 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 rounded-lg border border-slate-200 dark:border-slate-800">
                      {regApprovedList.map((pair) => (
                        <li
                          key={pair.pairId}
                          className="px-2.5 py-1.5 text-[11px] text-slate-700 dark:text-slate-200"
                        >
                          {pair.partnerName
                            ? `${pair.playerName} & ${pair.partnerName}`
                            : pair.playerName}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal: Herstelcode (speler of TD) */}
      {recoveryTarget && (
        <div
          data-testid="online-recovery-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 inline-flex items-center gap-1.5">
                <KeyRound className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                <span>
                  {recoveryTarget.role === 'td'
                    ? t('onlineTournaments.herstelTitelTd')
                    : t('onlineTournaments.herstelTitelSpeler')}
                </span>
              </h3>
              <button
                type="button"
                aria-label={t('onlineTournaments.sluitenKnop')}
                onClick={() => setRecoveryTarget(null)}
                className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-3 text-xs">
              <p className="text-slate-600 dark:text-slate-300">
                {recoveryTarget.role === 'td'
                  ? t('onlineTournaments.herstelUitlegTd')
                  : t('onlineTournaments.herstelUitlegSpeler')}
              </p>
              <label className="block space-y-1">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  {t('onlineTournaments.veldHerstelcode')}
                </span>
                <input
                  type="text"
                  data-testid="online-recovery-code-input"
                  value={recoveryInput}
                  onChange={(e) => setRecoveryInput(e.target.value.toUpperCase())}
                  placeholder="ABC123"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono uppercase tracking-widest"
                />
              </label>
              {recoveryError && (
                <div
                  data-testid="online-recovery-error"
                  className="px-3 py-2 rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 text-red-900 dark:text-red-200"
                >
                  {recoveryError}
                </div>
              )}
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setRecoveryTarget(null)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 font-semibold cursor-pointer"
                >
                  {t('onlineTournaments.annulerenKnop')}
                </button>
                <button
                  type="button"
                  data-testid="online-recovery-submit-btn"
                  disabled={isRecovering}
                  onClick={() => void handleRecoverySubmit()}
                  className="px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  {t('onlineTournaments.herstelKnop')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: TD-inlog (vereist voor "+ Nieuw toernooi") */}
      {isTdLoginOpen && (
        <div
          data-testid="online-td-login-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 inline-flex items-center gap-1.5">
                <Shield className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                <span>{t('onlineTournaments.tdLoginModalTitel')}</span>
              </h3>
              <button
                type="button"
                aria-label={t('onlineTournaments.sluitenKnop')}
                onClick={() => setIsTdLoginOpen(false)}
                className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              className="p-4 space-y-3 text-xs"
              onSubmit={(e) => {
                e.preventDefault();
                void handleTdLoginSubmit();
              }}
            >
              <p className="text-slate-600 dark:text-slate-300">
                {t('onlineTournaments.tdLoginModalUitleg')}
              </p>
              <label className="block space-y-1">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  {t('tdDashboard.emailLabel')}
                </span>
                <input
                  type="email"
                  data-testid="online-td-login-email"
                  autoComplete="username"
                  value={tdLoginEmail}
                  onChange={(e) => setTdLoginEmail(e.target.value)}
                  placeholder="td@club.nl"
                  required
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  {t('tdDashboard.wachtwoordLabel')}
                </span>
                <input
                  type="password"
                  data-testid="online-td-login-password"
                  autoComplete="current-password"
                  value={tdLoginPassword}
                  onChange={(e) => setTdLoginPassword(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </label>
              <p
                data-testid="online-td-forgot-password-note"
                className="text-[11px] text-slate-600 dark:text-slate-400"
              >
                {t('tdDashboard.wachtwoordKwijtMelding')}
              </p>
              {tdLoginError && (
                <div
                  data-testid="online-td-login-error"
                  className="px-3 py-2 rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 text-red-900 dark:text-red-200"
                >
                  {tdLoginError}
                </div>
              )}
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setIsTdLoginOpen(false)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 font-semibold cursor-pointer"
                >
                  {t('onlineTournaments.annulerenKnop')}
                </button>
                <button
                  type="submit"
                  data-testid="online-td-login-submit"
                  disabled={isTdLoggingIn}
                  className="px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  {isTdLoggingIn
                    ? t('onlineTournaments.tdLoginBezig')
                    : t('onlineTournaments.tdLoginKnop')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {deleteTarget && (
        <SuperadminDeleteTournamentModal
          tournament={{
            id: deleteTarget.id,
            title: deleteTarget.title,
            status: deleteTarget.status,
          }}
          isBusy={isDeletingTournament}
          errorMsg={deleteTournamentError}
          onCancel={() => {
            if (!isDeletingTournament) {
              setDeleteTarget(null);
              setDeleteTournamentError(null);
            }
          }}
          onConfirm={() => {
            void (async () => {
              if (!deleteTarget || !superadminKey) return;
              setIsDeletingTournament(true);
              setDeleteTournamentError(null);
              try {
                await deleteSuperadminTournament(deleteTarget.id, {
                  workerUrl: effectiveWorkerUrl,
                  adminKey: superadminKey,
                  fetchImpl,
                });
                cleanupLocalStorageForTournament(deleteTarget.id);
                setTournaments((prev) => prev.filter((item) => item.id !== deleteTarget.id));
                setDeleteTarget(null);
              } catch (err) {
                setDeleteTournamentError(
                  err instanceof SuperadminApiError
                    ? err.message
                    : t('superadmin.foutAlgemeen')
                );
              } finally {
                setIsDeletingTournament(false);
              }
            })();
          }}
        />
      )}
    </div>
  );
}
