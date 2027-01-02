import { useCallback, useEffect, useState, type FormEvent, type ReactElement } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Copy,
  Eye,
  Loader2,
  Plus,
  RefreshCw,
  Users,
  X,
} from 'lucide-react';
import { useTranslation } from '../../i18n';
import {
  CASUAL_SEATS,
  buildCasualShareLink,
  createCasualTable,
  fetchCasualTableDetail,
  fetchOpenCasualTables,
  formatCasualSeatLabel,
  getFirstFreeCasualSeat,
  joinCasualTable,
  loadCasualSeatTokens,
  removeCasualSeatToken,
  resolveCasualShareOrigin,
  resolveWorkerUrl,
  type CasualOpenTable,
  type CasualSeat,
  type CasualSeatsMap,
  type CasualTableDetail,
  type CreateCasualTableResult,
  type LiveSessionLaunchParams,
  type StoredCasualSeatToken,
  type StoredCasualSeatTokensMap,
} from '../../network/casualTableClient';
import { getStoredParticipantToken } from '../../network/onlineTournamentClient';

export type CasualModalView = 'lobby' | 'create' | 'join';

function resolveManagedTournamentJoinContext(
  managedByTournament: boolean | undefined,
  detailTournamentId?: string
): { tournamentId?: string; participantToken?: string } {
  if (!managedByTournament) return {};
  let tournamentId = detailTournamentId?.trim() || '';
  let participantToken = '';
  if (typeof window !== 'undefined' && window.location?.search) {
    try {
      const params = new URLSearchParams(window.location.search);
      const urlTid = params.get('onlineTournament')?.trim() ?? '';
      const urlTok = params.get('token')?.trim() ?? '';
      if (!tournamentId && urlTid) {
        tournamentId = urlTid;
      }
      if (urlTok && (!tournamentId || !urlTid || urlTid === tournamentId)) {
        participantToken = urlTok;
      }
    } catch {
      // Geen geldige URL-context
    }
  }
  if (!participantToken && tournamentId) {
    participantToken = getStoredParticipantToken(tournamentId) ?? '';
  }
  return {
    ...(tournamentId ? { tournamentId } : {}),
    ...(participantToken ? { participantToken } : {}),
  };
}

function resolveCasualErrorText(
  errorCode: string | null | undefined,
  t: (key: string) => string,
  fallbackMessage?: string
): string {
  switch (errorCode) {
    case 'INVALID_URL':
      return t('casualTables.foutInvalidUrl');
    case 'MISSING_TITLE':
      return t('casualTables.foutTitelVerplicht');
    case 'MISSING_NAME':
      return t('casualTables.foutNaamVerplicht');
    case 'TABLE_NOT_FOUND':
    case 'NOT_FOUND':
    case 'HTTP_404':
      return t('casualTables.foutNietGevonden');
    case 'TABLE_FULL':
    case 'NO_FREE_SEAT':
      return t('casualTables.foutTafelVol');
    case 'SEAT_TAKEN':
    case 'SEAT_OCCUPIED':
      return t('casualTables.foutStoelBezet');
    case 'TOURNAMENT_TABLE_FORBIDDEN':
    case 'FORBIDDEN':
    case 'HTTP_403':
      return t('casualTables.foutToernooiTafel');
    case 'INVALID_IS_OPEN':
      return t('casualTables.foutOngeldigeZichtbaarheid');
    case 'UNAUTHORIZED':
    case 'HTTP_401':
      return t('casualTables.foutNietGeautoriseerd');
    case 'SPECTATOR_SEAT_ASSIGNED':
      return t('casualTables.foutMeekijkenStoelToegewezen');
    case 'NETWORK_ERROR':
      return t('casualTables.foutNetwerk');
    case 'INVALID_RESPONSE':
      return t('casualTables.foutOngeldigAntwoord');
    default:
      return fallbackMessage?.trim() || errorCode || t('casualTables.foutOngeldigAntwoord');
  }
}

function SeatStatusGrid({
  seats,
  taal,
}: {
  seats: CasualSeatsMap;
  taal: 'nl' | 'en' | 'fr';
}): ReactElement {
  const { t } = useTranslation();
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 tabular-nums">
      {CASUAL_SEATS.map((seat) => {
        const info = seats[seat];
        const isOccupied = info.occupied;
        return (
          <div
            key={seat}
            className={`px-2 py-1 rounded-lg border text-[11px] flex items-center justify-between gap-1 min-w-0 ${
              isOccupied
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/70 text-emerald-900 dark:text-emerald-200'
                : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
            }`}
          >
            <span className="font-mono font-bold shrink-0">{formatCasualSeatLabel(seat, taal)}</span>
            <span className="truncate">
              {isOccupied ? info.name || t('casualTables.stoelBezet') : t('casualTables.stoelVrij')}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export interface CasualLobbyPanelProps {
  tables: readonly CasualOpenTable[];
  isLoading: boolean;
  errorCode: string | null;
  errorMessage?: string;
  shareOrigin?: string;
  savedTokens?: StoredCasualSeatTokensMap;
  watchingTableId?: string | null;
  onRefresh: () => void;
  onSelectTable: (tableId: string) => void;
  onWatchTable?: (table: CasualOpenTable) => void;
  onReturnToSeat?: (table: CasualOpenTable, saved: StoredCasualSeatToken) => void;
}

export function CasualLobbyPanel({
  tables,
  isLoading,
  errorCode,
  errorMessage,
  shareOrigin,
  savedTokens,
  watchingTableId = null,
  onRefresh,
  onSelectTable,
  onWatchTable,
  onReturnToSeat,
}: CasualLobbyPanelProps): ReactElement {
  const { t, taal } = useTranslation();
  const [copiedTableId, setCopiedTableId] = useState<string | null>(null);
  const effectiveShareOrigin = shareOrigin ?? resolveCasualShareOrigin();

  const handleCopyTableLink = async (tableId: string) => {
    const link = buildCasualShareLink(effectiveShareOrigin, tableId);
    try {
      await navigator.clipboard.writeText(link);
      setCopiedTableId(tableId);
      window.setTimeout(() => {
        setCopiedTableId((prev) => (prev === tableId ? null : prev));
      }, 2000);
    } catch {
      setCopiedTableId(null);
    }
  };

  return (
    <div className="space-y-3" data-testid="casual-lobby-panel">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
          {t('casualTables.tabLobby')} ({tables.length})
        </span>
        <button
          type="button"
          data-testid="casual-lobby-refresh-btn"
          onClick={onRefresh}
          disabled={isLoading}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3 h-3 ${isLoading ? 'animate-spin' : ''}`} />
          <span>{t('casualTables.vernieuwenKnop')}</span>
        </button>
      </div>

      {errorCode && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 px-3 py-2 text-xs text-rose-800 dark:text-rose-200 flex items-center gap-2"
        >
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{resolveCasualErrorText(errorCode, t, errorMessage)}</span>
        </div>
      )}

      {isLoading && tables.length === 0 ? (
        <div className="py-8 flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>{t('casualTables.ladenLobby')}</span>
        </div>
      ) : tables.length === 0 ? (
        <p className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
          {t('casualTables.lobbyLeeg')}
        </p>
      ) : (
        <div className="space-y-2.5 max-h-[52vh] overflow-y-auto pr-0.5">
          {tables.map((table) => {
            const saved = savedTokens?.[table.tableId];
            const isTournament = table.managedByTournament === true;
            const canWatch = table.isOpen === true && !isTournament && Boolean(onWatchTable);
            const isWatching = watchingTableId === table.tableId;
            return (
              <div
                key={table.tableId}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-[#1E5631] dark:hover:border-emerald-500 p-3 space-y-2 transition-colors"
              >
                {isTournament ? (
                  <div className="w-full text-left space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                        {table.title}
                      </span>
                      <span className="flex items-center gap-2 shrink-0">
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 border border-amber-300/80 dark:border-amber-700/70">
                          {t('casualTables.toernooiTafelBadge')}
                        </span>
                        <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap tabular-nums">
                          {t('casualTables.bordLabel', { boardNo: table.boardNo })}
                        </span>
                      </span>
                    </div>
                    <SeatStatusGrid seats={table.seats} taal={taal} />
                  </div>
                ) : (
                  <button
                    type="button"
                    data-testid={`casual-lobby-table-${table.tableId}`}
                    onClick={() => onSelectTable(table.tableId)}
                    className="w-full text-left space-y-2 cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                        {table.title}
                      </span>
                      <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap tabular-nums">
                        {t('casualTables.bordLabel', { boardNo: table.boardNo })}
                      </span>
                    </div>
                    <SeatStatusGrid seats={table.seats} taal={taal} />
                  </button>
                )}
                {!isTournament && (
                  <div className="pt-1 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        data-testid={`casual-lobby-copy-link-btn-${table.tableId}`}
                        onClick={() => void handleCopyTableLink(table.tableId)}
                        className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 min-w-[104px] rounded-lg border border-slate-300 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        {copiedTableId === table.tableId ? (
                          <Check className="w-3 h-3 text-emerald-600 shrink-0" />
                        ) : (
                          <Copy className="w-3 h-3 shrink-0" />
                        )}
                        <span>
                          {copiedTableId === table.tableId
                            ? t('casualTables.gekopieerdLabel')
                            : t('casualTables.kopieerLinkKnop')}
                        </span>
                      </button>
                      {canWatch && onWatchTable && (
                        <button
                          type="button"
                          data-testid={`casual-lobby-watch-btn-${table.tableId}`}
                          disabled={watchingTableId !== null}
                          onClick={() => onWatchTable(table)}
                          className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg border border-sky-300 dark:border-sky-700 bg-sky-50 dark:bg-sky-950/50 text-[11px] font-semibold text-sky-900 dark:text-sky-200 hover:bg-sky-100 dark:hover:bg-sky-900/60 cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
                        >
                          {isWatching ? (
                            <Loader2 className="w-3 h-3 animate-spin shrink-0" />
                          ) : (
                            <Eye className="w-3 h-3 shrink-0" />
                          )}
                          <span>
                            {isWatching
                              ? t('casualTables.kijkenBezig')
                              : t('casualTables.kijkenKnop')}
                          </span>
                        </button>
                      )}
                    </div>
                    {saved && onReturnToSeat && (
                      <div className="flex items-center gap-2 min-w-0 ml-auto">
                        <span className="hidden sm:inline text-[11px] text-emerald-700 dark:text-emerald-300 truncate">
                          {t('casualTables.opgeslagenStoelHint', {
                            seat: formatCasualSeatLabel(saved.seat, taal),
                          })}
                        </span>
                        <button
                          type="button"
                          data-testid={`casual-return-seat-btn-${table.tableId}`}
                          onClick={() => onReturnToSeat(table, saved)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1E5631] hover:bg-[#163E23] text-white text-[11px] font-bold cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <Users className="w-3 h-3" />
                          <span>
                            {t('casualTables.terugNaarStoelKnop', {
                              seat: formatCasualSeatLabel(saved.seat, taal),
                            })}
                          </span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export interface CasualCreatePanelProps {
  initialPlayerName: string;
  workerUrl: string;
  shareOrigin: string;
  createdTable?: Extract<CreateCasualTableResult, { ok: true }> | null;
  onCreated?: (res: Extract<CreateCasualTableResult, { ok: true }>, hostName: string) => void;
  onEnterAsHost: (params: LiveSessionLaunchParams) => void;
}

export function CasualCreatePanel({
  initialPlayerName,
  workerUrl,
  shareOrigin,
  createdTable: controlledCreated = null,
  onCreated,
  onEnterAsHost,
}: CasualCreatePanelProps): ReactElement {
  const { t, taal } = useTranslation();
  const [title, setTitle] = useState<string>('');
  const [hostName, setHostName] = useState<string>(initialPlayerName);
  const [isOpen, setIsOpen] = useState<boolean>(true);
  const [startBoardNo, setStartBoardNo] = useState<string>('1');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | undefined>(undefined);
  const [localCreated, setLocalCreated] = useState<Extract<
    CreateCasualTableResult,
    { ok: true }
  > | null>(controlledCreated);
  const [copied, setCopied] = useState<boolean>(false);

  const created = controlledCreated ?? localCreated;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorCode(null);
    setErrorMessage(undefined);
    const parsedBoard = Number.parseInt(startBoardNo, 10);
    setIsSubmitting(true);
    try {
      const res = await createCasualTable(
        {
          title,
          isOpen,
          startBoardNo: Number.isInteger(parsedBoard) && parsedBoard >= 1 ? parsedBoard : 1,
          seats: { N: { name: hostName } },
        },
        { workerUrl }
      );
      if (!res.ok) {
        setErrorCode(res.errorCode);
        setErrorMessage(res.errorMessage);
        return;
      }
      setLocalCreated(res);
      onCreated?.(res, hostName.trim());
    } finally {
      setIsSubmitting(false);
    }
  };

  if (created) {
    const shareLink = buildCasualShareLink(shareOrigin, created.tableId);
    const effectiveHostName = hostName.trim() || initialPlayerName.trim() || 'Host';
    const handleCopy = async () => {
      try {
        await navigator.clipboard.writeText(shareLink);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
      } catch {
        setCopied(false);
      }
    };

    return (
      <div className="space-y-4" data-testid="casual-created-panel">
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 p-3 space-y-1">
          <h3 className="text-sm font-bold text-emerald-900 dark:text-emerald-200">
            {t('casualTables.aangemaaktTitel')}
          </h3>
          <p className="text-xs text-emerald-800 dark:text-emerald-300 tabular-nums">
            {created.title} · {t('casualTables.bordLabel', { boardNo: created.boardNo })}
          </p>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            {t('casualTables.deelLinkLabel')}
          </label>
          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={shareLink}
              data-testid="casual-share-link-input"
              className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono text-slate-800 dark:text-slate-100"
            />
            <button
              type="button"
              data-testid="casual-copy-link-btn"
              onClick={() => void handleCopy()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? t('casualTables.gekopieerdLabel') : t('casualTables.kopieerLinkKnop')}</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
          <button
            type="button"
            data-testid="casual-enter-host-btn"
            onClick={() =>
              onEnterAsHost({
                serverUrl: workerUrl,
                tableId: created.tableId,
                token: created.tokens.N,
                seat: 'N',
                name: effectiveHostName,
              })
            }
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1E5631] hover:bg-[#163E23] text-white text-xs font-bold cursor-pointer"
          >
            <Users className="w-3.5 h-3.5" />
            <span>
              {t('casualTables.directSpelenHostKnop').replace('{seat}', formatCasualSeatLabel('N', taal))}
            </span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3" data-testid="casual-create-form">
      <label className="block space-y-1">
        <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
          {t('casualTables.tafelNaamLabel')}
        </span>
        <input
          type="text"
          maxLength={60}
          required
          data-testid="casual-title-input"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={t('casualTables.tafelNaamPlaceholder')}
          className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
        />
      </label>

      <label className="block space-y-1">
        <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
          {t('casualTables.jouwNaamLabel')}
        </span>
        <input
          type="text"
          maxLength={40}
          required
          data-testid="casual-host-name-input"
          value={hostName}
          onChange={(e) => setHostName(e.target.value)}
          placeholder={t('casualTables.jouwNaamPlaceholder')}
          className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
        />
      </label>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
        <label className="block space-y-1">
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            {t('casualTables.startBordLabel')}
          </span>
          <input
            type="number"
            min={1}
            data-testid="casual-start-board-input"
            value={startBoardNo}
            onChange={(e) => setStartBoardNo(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
          />
        </label>

        <label className="flex items-center gap-2 pt-4 sm:pt-5 cursor-pointer select-none">
          <input
            type="checkbox"
            data-testid="casual-is-open-checkbox"
            checked={isOpen}
            onChange={(e) => setIsOpen(e.target.checked)}
            className="w-4 h-4 rounded accent-[#1E5631]"
          />
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            {t('casualTables.openbaarLabel')}
          </span>
        </label>
      </div>

      {errorCode && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 px-3 py-2 text-xs text-rose-800 dark:text-rose-200 flex items-center gap-2"
        >
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{resolveCasualErrorText(errorCode, t, errorMessage)}</span>
        </div>
      )}

      <div className="flex items-center justify-end gap-2 pt-1">
        <button
          type="submit"
          data-testid="casual-create-submit-btn"
          disabled={isSubmitting}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1E5631] hover:bg-[#163E23] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
        >
          {isSubmitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
          <span>{isSubmitting ? t('casualTables.aanmakenBezig') : t('casualTables.aanmakenKnop')}</span>
        </button>
      </div>
    </form>
  );
}

export interface CasualJoinPanelProps {
  tableId: string;
  detail: CasualTableDetail | null;
  isLoading: boolean;
  isJoining: boolean;
  errorCode: string | null;
  errorMessage?: string;
  initialPlayerName: string;
  shareOrigin?: string;
  savedToken?: StoredCasualSeatToken | null;
  onBackToLobby?: () => void;
  onRefresh?: () => void;
  onJoin: (payload: { name: string; seat?: CasualSeat }) => void;
  onWatch?: () => void;
  onReturnToSeat?: (saved: StoredCasualSeatToken) => void;
  onLeaveStoredSeat?: () => void;
}

export function CasualJoinPanel({
  tableId,
  detail,
  isLoading,
  isJoining,
  errorCode,
  errorMessage,
  initialPlayerName,
  shareOrigin,
  savedToken = null,
  onBackToLobby,
  onRefresh,
  onJoin,
  onWatch,
  onReturnToSeat,
  onLeaveStoredSeat,
}: CasualJoinPanelProps): ReactElement {
  const { t, taal } = useTranslation();
  const [name, setName] = useState<string>(initialPlayerName);
  const [selectedSeat, setSelectedSeat] = useState<CasualSeat | 'auto'>('auto');
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const effectiveShareOrigin = shareOrigin ?? resolveCasualShareOrigin();

  const handleCopyLink = async () => {
    if (!tableId.trim()) return;
    const link = buildCasualShareLink(effectiveShareOrigin, tableId);
    try {
      await navigator.clipboard.writeText(link);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setCopiedLink(false);
    }
  };

  const isFull = detail ? getFirstFreeCasualSeat(detail.seats) === null : false;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (isJoining || isFull || !name.trim()) return;
    onJoin(
      selectedSeat === 'auto'
        ? { name: name.trim() }
        : { name: name.trim(), seat: selectedSeat }
    );
  };

  return (
    <div className="space-y-3" data-testid="casual-join-panel">
      <div className="flex items-center justify-between gap-2">
        {onBackToLobby ? (
          <button
            type="button"
            onClick={onBackToLobby}
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{t('casualTables.terugNaarLobby')}</span>
          </button>
        ) : (
          <span className="text-[11px] font-mono text-slate-500 truncate">{tableId}</span>
        )}
        <div className="flex items-center gap-1.5">
          {tableId.trim() && (
            <button
              type="button"
              data-testid="casual-join-copy-link-btn"
              onClick={() => void handleCopyLink()}
              className="inline-flex items-center justify-center gap-1 px-2 py-1 min-w-[100px] rounded-lg border border-slate-300 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
            >
              {copiedLink ? (
                <Check className="w-3 h-3 text-emerald-600 shrink-0" />
              ) : (
                <Copy className="w-3 h-3 shrink-0" />
              )}
              <span>
                {copiedLink
                  ? t('casualTables.gekopieerdLabel')
                  : t('casualTables.kopieerLinkKnop')}
              </span>
            </button>
          )}
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={isLoading}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3 h-3 ${isLoading ? 'animate-spin' : ''}`} />
              <span>{t('casualTables.vernieuwenKnop')}</span>
            </button>
          )}
        </div>
      </div>

      {isLoading && !detail ? (
        <div className="py-8 flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>{t('casualTables.ladenTafel')}</span>
        </div>
      ) : null}

      {errorCode && (
        <div
          role="alert"
          data-testid="casual-join-error"
          className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 px-3 py-2 text-xs text-rose-800 dark:text-rose-200 flex items-center gap-2"
        >
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{resolveCasualErrorText(errorCode, t, errorMessage)}</span>
        </div>
      )}

      {savedToken && onReturnToSeat && (
        <div
          data-testid="casual-saved-seat-banner"
          className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 p-3 space-y-2.5"
        >
          <p className="text-xs font-semibold text-emerald-900 dark:text-emerald-200">
            {t('casualTables.opgeslagenStoelHint', {
              seat: formatCasualSeatLabel(savedToken.seat, taal),
            })}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="casual-join-return-seat-btn"
              onClick={() => onReturnToSeat(savedToken)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1E5631] hover:bg-[#163E23] text-white text-xs font-bold cursor-pointer"
            >
              <Users className="w-3.5 h-3.5" />
              <span>
                {t('casualTables.terugNaarStoelKnop', {
                  seat: formatCasualSeatLabel(savedToken.seat, taal),
                })}
              </span>
            </button>
            {onLeaveStoredSeat && (
              <button
                type="button"
                data-testid="casual-leave-seat-btn"
                onClick={onLeaveStoredSeat}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                {t('casualTables.stoelVerlatenKnop')}
              </button>
            )}
          </div>
        </div>
      )}

      {detail && (
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
          <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 p-3 space-y-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {detail.title}
              </h3>
              <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                {t('casualTables.bordLabel', { boardNo: detail.boardNo })} · {t('casualTables.faseLabel')}: {detail.phase}
              </span>
            </div>
            <SeatStatusGrid seats={detail.seats} taal={taal} />
          </div>

          {detail.managedByTournament === true ? (
            <div
              role="alert"
              data-testid="casual-tournament-table-notice"
              className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 px-3 py-2 text-xs font-medium text-amber-900 dark:text-amber-200 flex items-center gap-2"
            >
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{t('casualTables.foutToernooiTafel')}</span>
            </div>
          ) : isFull ? (
            <div className="space-y-2.5">
              <div
                role="alert"
                data-testid="casual-table-full-alert"
                className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 px-3 py-2 text-xs font-medium text-amber-900 dark:text-amber-200 flex items-center gap-2"
              >
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{t('casualTables.foutTafelVol')}</span>
              </div>
              {detail.isOpen === true && onWatch && (
                <button
                  type="button"
                  data-testid="casual-join-watch-btn"
                  disabled={isJoining}
                  onClick={onWatch}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-sky-300 dark:border-sky-700 bg-sky-50 dark:bg-sky-950/50 text-xs font-bold text-sky-900 dark:text-sky-200 hover:bg-sky-100 dark:hover:bg-sky-900/60 cursor-pointer disabled:opacity-60"
                >
                  <Eye className="w-3.5 h-3.5 shrink-0" />
                  <span>{t('casualTables.kijkenKnop')}</span>
                </button>
              )}
            </div>
          ) : (
            <>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {t('casualTables.jouwNaamLabel')}
                </span>
                <input
                  type="text"
                  maxLength={40}
                  required
                  data-testid="casual-join-name-input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t('casualTables.jouwNaamPlaceholder')}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
                />
              </label>

              <div className="space-y-1.5">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {t('casualTables.kiesStoelLabel')}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    data-testid="casual-seat-auto"
                    onClick={() => setSelectedSeat('auto')}
                    className={`px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                      selectedSeat === 'auto'
                        ? 'bg-[#1E5631] border-[#1E5631] text-white'
                        : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {t('casualTables.eersteVrijeStoel')}
                  </button>
                  {CASUAL_SEATS.map((seat) => {
                    const occupied = detail.seats[seat].occupied;
                    return (
                      <button
                        key={seat}
                        type="button"
                        disabled={occupied}
                        data-testid={`casual-seat-${seat}`}
                        onClick={() => setSelectedSeat(seat)}
                        className={`px-3 py-1.5 rounded-xl border text-xs font-mono font-bold transition-colors ${
                          occupied
                            ? 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-400 cursor-not-allowed'
                            : selectedSeat === seat
                              ? 'bg-[#1E5631] border-[#1E5631] text-white cursor-pointer'
                              : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 cursor-pointer hover:border-[#1E5631]'
                        }`}
                      >
                        {formatCasualSeatLabel(seat, taal)}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="submit"
                  data-testid="casual-join-submit-btn"
                  disabled={isJoining || !name.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1E5631] hover:bg-[#163E23] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  {isJoining ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Users className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {isJoining ? t('casualTables.deelnemenBezig') : t('casualTables.deelnemenKnop')}
                  </span>
                </button>
              </div>
            </>
          )}
        </form>
      )}
    </div>
  );
}

export interface CasualTableModalProps {
  isOpen: boolean;
  initialView?: CasualModalView;
  initialTableId?: string | null;
  initialPlayerName?: string;
  initialWorkerUrl?: string;
  onClose: () => void;
  onEnterLiveTable: (params: LiveSessionLaunchParams) => void;
}

export function CasualTableModal({
  isOpen,
  initialView = 'lobby',
  initialTableId = null,
  initialPlayerName = '',
  initialWorkerUrl,
  onClose,
  onEnterLiveTable,
}: CasualTableModalProps): ReactElement | null {
  const { t } = useTranslation();
  const [view, setView] = useState<CasualModalView>(initialTableId ? 'join' : initialView);
  const [activeTableId, setActiveTableId] = useState<string | null>(initialTableId);

  const [lobbyTables, setLobbyTables] = useState<CasualOpenTable[]>([]);
  const [lobbyLoading, setLobbyLoading] = useState<boolean>(false);
  const [lobbyError, setLobbyError] = useState<{ code: string; message?: string } | null>(null);

  const [joinDetail, setJoinDetail] = useState<CasualTableDetail | null>(null);
  const [joinLoading, setJoinLoading] = useState<boolean>(false);
  const [joinSubmitting, setJoinSubmitting] = useState<boolean>(false);
  const [joinError, setJoinError] = useState<{ code: string; message?: string } | null>(null);
  const [watchingTableId, setWatchingTableId] = useState<string | null>(null);
  const [savedTokens, setSavedTokens] = useState<StoredCasualSeatTokensMap>(() =>
    loadCasualSeatTokens()
  );

  const workerUrl = resolveWorkerUrl(initialWorkerUrl);
  const shareOrigin = resolveCasualShareOrigin();

  useEffect(() => {
    if (!isOpen) return;
    setSavedTokens(loadCasualSeatTokens());
    if (initialTableId) {
      setActiveTableId(initialTableId);
      setView('join');
    } else {
      setView(initialView);
    }
  }, [isOpen, initialTableId, initialView]);

  const loadLobby = useCallback(async () => {
    if (!workerUrl) {
      setLobbyError({ code: 'INVALID_URL' });
      return;
    }
    setLobbyLoading(true);
    setLobbyError(null);
    try {
      const res = await fetchOpenCasualTables({ workerUrl });
      if (!res.ok) {
        setLobbyError({ code: res.errorCode, message: res.errorMessage });
        return;
      }
      setLobbyTables(res.tables);
    } finally {
      setLobbyLoading(false);
    }
  }, [workerUrl]);

  const loadTableDetail = useCallback(
    async (tableId: string) => {
      if (!workerUrl) {
        setJoinError({ code: 'INVALID_URL' });
        return;
      }
      setJoinLoading(true);
      setJoinError(null);
      setJoinDetail(null);
      try {
        const res = await fetchCasualTableDetail(tableId, { workerUrl });
        if (!res.ok) {
          if (res.status === 404 || res.errorCode === 'TABLE_NOT_FOUND') {
            removeCasualSeatToken(tableId);
            setSavedTokens(loadCasualSeatTokens());
          }
          setJoinError({ code: res.errorCode, message: res.errorMessage });
          return;
        }
        setJoinDetail(res.table);
      } finally {
        setJoinLoading(false);
      }
    },
    [workerUrl]
  );

  useEffect(() => {
    if (!isOpen) return;
    if (view === 'lobby') {
      void loadLobby();
    } else if (view === 'join' && activeTableId) {
      void loadTableDetail(activeTableId);
    }
  }, [isOpen, view, activeTableId, loadLobby, loadTableDetail]);

  if (!isOpen) return null;

  const handleJoinConfirm = async (payload: { name: string; seat?: CasualSeat }) => {
    if (!activeTableId || joinSubmitting) return;
    setJoinSubmitting(true);
    setJoinError(null);
    try {
      const tournamentCtx = resolveManagedTournamentJoinContext(
        joinDetail?.managedByTournament,
        joinDetail?.tournamentId
      );
      const res = await joinCasualTable(
        activeTableId,
        {
          ...payload,
          ...(tournamentCtx.tournamentId ? { tournamentId: tournamentCtx.tournamentId } : {}),
        },
        {
          workerUrl,
          ...(tournamentCtx.participantToken
            ? { participantToken: tournamentCtx.participantToken }
            : {}),
        }
      );
      if (!res.ok) {
        setJoinError({ code: res.errorCode, message: res.errorMessage });
        return;
      }
      onEnterLiveTable({
        serverUrl: workerUrl,
        tableId: res.tableId,
        token: res.token,
        seat: res.seat,
        name: payload.name,
        ...(tournamentCtx.tournamentId ? { tournamentId: tournamentCtx.tournamentId } : {}),
        ...(tournamentCtx.participantToken
          ? { participantToken: tournamentCtx.participantToken }
          : {}),
      });
    } finally {
      setJoinSubmitting(false);
    }
  };

  const handleWatchTable = async (targetTableId: string) => {
    if (!targetTableId || watchingTableId) return;
    setWatchingTableId(targetTableId);
    setLobbyError(null);
    setJoinError(null);
    try {
      const viewerName = initialPlayerName.trim() || t('liveTable.kijkerLabel');
      const isActiveManagedTournament =
        targetTableId === activeTableId && joinDetail?.managedByTournament === true;
      const tournamentCtx = resolveManagedTournamentJoinContext(
        isActiveManagedTournament,
        joinDetail?.tournamentId
      );
      const res = await joinCasualTable(
        targetTableId,
        {
          name: viewerName,
          seat: 'spec',
          ...(tournamentCtx.tournamentId ? { tournamentId: tournamentCtx.tournamentId } : {}),
        },
        {
          workerUrl,
          ...(tournamentCtx.participantToken
            ? { participantToken: tournamentCtx.participantToken }
            : {}),
        }
      );
      if (!res.ok) {
        const errObj = { code: res.errorCode, message: res.errorMessage };
        if (view === 'lobby') {
          setLobbyError(errObj);
        } else {
          setJoinError(errObj);
        }
        return;
      }
      if (res.seat !== 'spec') {
        const errObj = { code: 'SPECTATOR_SEAT_ASSIGNED' };
        if (view === 'lobby') {
          setLobbyError(errObj);
        } else {
          setJoinError(errObj);
        }
        return;
      }
      onEnterLiveTable({
        serverUrl: workerUrl,
        tableId: res.tableId,
        token: res.token,
        seat: 'spec',
        name: viewerName,
        ...(tournamentCtx.tournamentId ? { tournamentId: tournamentCtx.tournamentId } : {}),
        ...(tournamentCtx.participantToken
          ? { participantToken: tournamentCtx.participantToken }
          : {}),
      });
    } finally {
      setWatchingTableId(null);
    }
  };

  return (
    <div
      data-testid="casual-table-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t('casualTables.modalTitel')}
    >
      <div className="w-full max-w-xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Users className="w-4 h-4 text-[#1E5631] dark:text-emerald-400 shrink-0" />
            <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 truncate">
              {t('casualTables.modalTitel')}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('casualTables.sluitenKnop')}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-4 pt-3 flex items-center gap-1.5 border-b border-slate-100 dark:border-slate-800">
          <button
            type="button"
            data-testid="casual-tab-lobby"
            onClick={() => setView('lobby')}
            className={`px-3 py-2 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
              view === 'lobby'
                ? 'border-[#1E5631] text-[#1E5631] dark:border-emerald-400 dark:text-emerald-300'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            {t('casualTables.tabLobby')}
          </button>
          <button
            type="button"
            data-testid="casual-tab-create"
            onClick={() => setView('create')}
            className={`px-3 py-2 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
              view === 'create'
                ? 'border-[#1E5631] text-[#1E5631] dark:border-emerald-400 dark:text-emerald-300'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            {t('casualTables.tabAanmaken')}
          </button>
          {view === 'join' && activeTableId && (
            <span className="px-3 py-2 text-xs font-bold border-b-2 border-[#1E5631] text-[#1E5631] dark:border-emerald-400 dark:text-emerald-300">
              {t('casualTables.tabDeelnemen')}
            </span>
          )}
        </div>

        <div className="p-4">
          {!workerUrl ? (
            <div
              role="alert"
              className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 px-3 py-2 text-xs text-amber-900 dark:text-amber-200 flex items-center gap-2"
            >
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{t('casualTables.workerOntbreekt')}</span>
            </div>
          ) : view === 'lobby' ? (
            <CasualLobbyPanel
              tables={lobbyTables}
              isLoading={lobbyLoading}
              errorCode={lobbyError?.code ?? null}
              errorMessage={lobbyError?.message}
              shareOrigin={shareOrigin}
              savedTokens={savedTokens}
              watchingTableId={watchingTableId}
              onRefresh={() => {
                setSavedTokens(loadCasualSeatTokens());
                void loadLobby();
              }}
              onSelectTable={(id) => {
                setSavedTokens(loadCasualSeatTokens());
                setActiveTableId(id);
                setView('join');
              }}
              onWatchTable={(table) => {
                void handleWatchTable(table.tableId);
              }}
              onReturnToSeat={(table, saved) => {
                onEnterLiveTable({
                  serverUrl: workerUrl,
                  tableId: table.tableId,
                  token: saved.token,
                  seat: saved.seat,
                  name: saved.name || initialPlayerName,
                });
              }}
            />
          ) : view === 'create' ? (
            <CasualCreatePanel
              initialPlayerName={initialPlayerName}
              workerUrl={workerUrl}
              shareOrigin={shareOrigin}
              onCreated={() => setSavedTokens(loadCasualSeatTokens())}
              onEnterAsHost={onEnterLiveTable}
            />
          ) : (
            <CasualJoinPanel
              tableId={activeTableId ?? ''}
              detail={joinDetail}
              isLoading={joinLoading}
              isJoining={joinSubmitting}
              errorCode={joinError?.code ?? null}
              errorMessage={joinError?.message}
              initialPlayerName={initialPlayerName}
              shareOrigin={shareOrigin}
              savedToken={activeTableId ? savedTokens[activeTableId] ?? null : null}
              onBackToLobby={() => {
                setSavedTokens(loadCasualSeatTokens());
                setView('lobby');
              }}
              onRefresh={activeTableId ? () => void loadTableDetail(activeTableId) : undefined}
              onJoin={(payload) => void handleJoinConfirm(payload)}
              onWatch={activeTableId ? () => void handleWatchTable(activeTableId) : undefined}
              onReturnToSeat={(saved) => {
                if (!activeTableId) return;
                onEnterLiveTable({
                  serverUrl: workerUrl,
                  tableId: activeTableId,
                  token: saved.token,
                  seat: saved.seat,
                  name: saved.name || initialPlayerName,
                });
              }}
              onLeaveStoredSeat={() => {
                if (!activeTableId) return;
                removeCasualSeatToken(activeTableId);
                setSavedTokens(loadCasualSeatTokens());
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}
