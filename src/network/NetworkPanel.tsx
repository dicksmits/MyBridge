import { useEffect, useRef, useState, type ReactElement } from 'react';
import {
  AlertTriangle,
  Eye,
  EyeOff,
  Lock,
  Play,
  Plug,
  Radio,
  Send,
  Unplug,
  Users,
  X,
} from 'lucide-react';
import { useTranslation } from '../i18n';
import type { Role, Seat, ServerMessage } from './protocol';
import { RemoteTableTransport } from './RemoteTableTransport';

export const DEFAULT_WS_URL = 'wss://tables.my-bridge.workers.dev/ws';
export const DEFAULT_TABLE_ID = 'demo-table';

const ROLE_OPTIONS: readonly Role[] = ['N', 'O', 'Z', 'W', 'spec'] as const;
const QUICK_CALLS: readonly string[] = ['Pas', '1SA', '2♣', '2♥', '3SA'] as const;

export function leesVerbindingsParamsUitUrl(search: string): { tableId?: string; token?: string } {
  const raw = search.startsWith('?') ? search.slice(1) : search;
  if (!raw) return {};
  const params = new URLSearchParams(raw);
  const tableId = (params.get('table') ?? params.get('tableId') ?? '').trim();
  const token = (params.get('token') ?? '').trim();
  return {
    ...(tableId ? { tableId } : {}),
    ...(token ? { token } : {}),
  };
}

export type ConnectionStatus = 'connecting' | 'connected' | 'disconnected' | 'auth_failed';
type WelcomeMsg = Extract<ServerMessage, { type: 'welcome' }>;
type SnapshotMsg = Extract<ServerMessage, { type: 'snapshot' }>;
type EventMsg = Extract<ServerMessage, { type: 'event' }>;
type ErrorMsg = Extract<ServerMessage, { type: 'error' }>;

export interface NetworkPanelProps {
  onClose?: () => void;
  defaultClientName?: string;
  initialTableId?: string;
  initialToken?: string;
  initialStatus?: ConnectionStatus;
  initialWelcome?: WelcomeMsg | null;
  initialSnapshot?: SnapshotMsg | null;
  initialEvent?: EventMsg | null;
  initialError?: ErrorMsg | null;
}

export function NetworkPanel({
  onClose,
  defaultClientName = 'Dick',
  initialTableId,
  initialToken,
  initialStatus = 'disconnected',
  initialWelcome = null,
  initialSnapshot = null,
  initialEvent = null,
  initialError = null,
}: NetworkPanelProps): ReactElement {
  const { t } = useTranslation();

  const [urlParams] = useState<{ tableId?: string; token?: string }>(() =>
    typeof window !== 'undefined' ? leesVerbindingsParamsUitUrl(window.location.search) : {}
  );

  const [clientName, setClientName] = useState<string>(defaultClientName);
  const [tableId, setTableId] = useState<string>(
    initialTableId ?? urlParams.tableId ?? DEFAULT_TABLE_ID
  );
  const [wsUrl, setWsUrl] = useState<string>(DEFAULT_WS_URL);
  const [token, setToken] = useState<string>(initialToken ?? urlParams.token ?? '');
  const [showToken, setShowToken] = useState<boolean>(false);
  const [selectedRole, setSelectedRole] = useState<Role>('Z');

  const [status, setStatus] = useState<ConnectionStatus>(initialStatus);
  const [lastWelcome, setLastWelcome] = useState<WelcomeMsg | null>(initialWelcome);
  const [lastSnapshot, setLastSnapshot] = useState<SnapshotMsg | null>(initialSnapshot);
  const [lastEvent, setLastEvent] = useState<EventMsg | null>(initialEvent);
  const [lastError, setLastError] = useState<ErrorMsg | null>(initialError);

  const [bidCall, setBidCall] = useState<string>('1SA');
  const [bidAlert, setBidAlert] = useState<boolean>(false);
  const [playCard, setPlayCard] = useState<string>('');

  const transportRef = useRef<RemoteTableTransport | null>(null);
  const reqCounterRef = useRef<number>(0);

  const nextReqId = (): string => {
    reqCounterRef.current += 1;
    return `ui-${reqCounterRef.current}`;
  };

  useEffect(() => {
    return () => {
      transportRef.current?.disconnect();
      transportRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!onClose || typeof window === 'undefined') return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  const handleConnect = () => {
    const trimmedToken = token.trim();
    if (!trimmedToken) return;

    transportRef.current?.disconnect();
    setLastError(null);

    const transport = new RemoteTableTransport({
      onConnectionChange: (nextStatus) => {
        setStatus(nextStatus);
      },
      onWelcome: (msg) => {
        setLastWelcome(msg);
        if (msg.role) {
          setSelectedRole(msg.role);
        }
      },
      onSnapshot: (msg) => {
        setLastSnapshot(msg);
      },
      onEvent: (msg) => {
        setLastEvent(msg);
      },
      onError: (msg) => {
        setLastError(msg);
        if (msg.code === 'INVALID_TOKEN') {
          setStatus('auth_failed');
        }
      },
    });

    transportRef.current = transport;
    transport.connect({
      url: wsUrl.trim() || DEFAULT_WS_URL,
      token: trimmedToken,
      clientName: clientName.trim() || 'Speler',
      tableId: tableId.trim() || DEFAULT_TABLE_ID,
    });
  };

  const handleDisconnect = () => {
    transportRef.current?.disconnect();
    transportRef.current = null;
  };

  const handleClaimSeat = () => {
    transportRef.current?.claimSeat(selectedRole, nextReqId());
  };

  const handleStartMockBoard = () => {
    setLastError(null);
    transportRef.current?.startMockBoard(nextReqId());
  };

  const handleSendBid = (callOverride?: string) => {
    const call = (callOverride ?? bidCall).trim();
    if (!call) return;
    setLastError(null);
    transportRef.current?.sendBid(call, bidAlert, nextReqId());
  };

  const handleSendPlay = (cardOverride?: string) => {
    const card = (cardOverride ?? playCard).trim().toUpperCase();
    if (!card) return;
    setLastError(null);
    transportRef.current?.sendPlay(card, nextReqId());
  };

  const hasToken = token.trim().length > 0;
  const isConnected = status === 'connected';
  const isAuthFailed = status === 'auth_failed' || lastError?.code === 'INVALID_TOKEN';
  const isForbidden = lastError?.code === 'FORBIDDEN';
  const isSeatLocked =
    isForbidden || (isConnected && hasToken && Boolean(lastWelcome?.role));

  const statusBadgeClass =
    status === 'connected'
      ? 'bg-emerald-100 text-emerald-900 border-emerald-300 dark:bg-emerald-950/70 dark:text-emerald-200 dark:border-emerald-700'
      : status === 'connecting'
        ? 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/70 dark:text-amber-200 dark:border-amber-700'
        : status === 'auth_failed'
          ? 'bg-red-100 text-red-900 border-red-300 dark:bg-red-950/70 dark:text-red-200 dark:border-red-700'
          : 'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';

  const statusText =
    status === 'connected'
      ? t('networkPanel.statusConnected')
      : status === 'connecting'
        ? t('networkPanel.statusConnecting')
        : status === 'auth_failed'
          ? t('networkPanel.statusAuthFailed')
          : t('networkPanel.statusDisconnected');

  const formatSeat = (seat: Seat | Role | null | undefined): string =>
    seat ? seat : t('networkPanel.leegWaarde');

  return (
    <div
      data-testid="network-panel"
      className="w-full max-w-4xl max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl text-left text-slate-900 dark:text-slate-100"
    >
      {/* Kopbalk */}
      <div className="px-5 py-3.5 bg-gradient-to-r from-[#163E23] to-emerald-900 text-white rounded-t-2xl flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="p-2 rounded-xl bg-white/10 shrink-0 mt-0.5">
            <Radio className="w-4 h-4 text-emerald-200" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-bold leading-snug text-white">
              {t('networkPanel.titel')}
            </h2>
            <p className="text-xs text-emerald-100/85 mt-0.5">{t('networkPanel.subtitel')}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span
            data-testid="network-status-badge"
            className={`px-2.5 py-1 rounded-lg border text-xs font-mono font-semibold tabular-nums ${statusBadgeClass}`}
          >
            {statusText}
          </span>
          {onClose && (
            <button
              type="button"
              data-testid="network-panel-close-btn"
              aria-label={t('networkPanel.sluitenKnop')}
              onClick={onClose}
              className="p-1.5 rounded-lg text-emerald-100 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <div className="p-4 sm:p-5 space-y-4">
        {/* Verbindingsinstellingen */}
        <section className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                {t('networkPanel.naamLabel')}
              </span>
              <input
                type="text"
                data-testid="network-name-input"
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder={t('networkPanel.naamPlaceholder')}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                {t('networkPanel.tafelIdLabel')}
              </span>
              <input
                type="text"
                data-testid="network-table-input"
                value={tableId}
                onChange={(e) => setTableId(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              />
            </label>

            <label className="block space-y-1 sm:col-span-2 lg:col-span-1">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                {t('networkPanel.stoelLabel')}
              </span>
              <select
                data-testid="network-seat-select"
                value={selectedRole}
                disabled={isSeatLocked}
                onChange={(e) => setSelectedRole(e.target.value as Role)}
                className="w-full px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 disabled:opacity-60"
              >
                {ROLE_OPTIONS.map((rol) => (
                  <option key={rol} value={rol}>
                    {rol === 'spec' ? t('networkPanel.stoelSpec') : rol}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1 sm:col-span-2 lg:col-span-1">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                {t('networkPanel.tokenLabel')}
              </span>
              <div className="flex items-center gap-1">
                <input
                  type={showToken ? 'text' : 'password'}
                  data-testid="network-token-input"
                  value={token}
                  autoComplete="off"
                  spellCheck={false}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder={t('networkPanel.tokenPlaceholder')}
                  className="w-full min-w-0 px-2.5 py-1.5 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
                <button
                  type="button"
                  aria-label={
                    showToken
                      ? t('networkPanel.verbergTokenLabel')
                      : t('networkPanel.toonTokenLabel')
                  }
                  onClick={() => setShowToken((prev) => !prev)}
                  className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 cursor-pointer"
                >
                  {showToken ? (
                    <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                </button>
              </div>
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
              {t('networkPanel.wsUrlLabel')}
            </span>
            <input
              type="text"
              data-testid="network-url-input"
              value={wsUrl}
              onChange={(e) => setWsUrl(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
            />
          </label>

          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <button
              type="button"
              data-testid="network-connect-btn"
              onClick={handleConnect}
              disabled={!hasToken}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Plug className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{t('networkPanel.verbindenKnop')}</span>
            </button>

            <button
              type="button"
              data-testid="network-disconnect-btn"
              onClick={handleDisconnect}
              disabled={status === 'disconnected' || status === 'auth_failed'}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Unplug className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{t('networkPanel.verbreekKnop')}</span>
            </button>

            <button
              type="button"
              data-testid="network-claim-seat-btn"
              onClick={handleClaimSeat}
              disabled={!isConnected || isSeatLocked}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Users className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{t('networkPanel.claimStoelKnop')}</span>
            </button>

            <button
              type="button"
              data-testid="network-start-mock-btn"
              onClick={handleStartMockBoard}
              disabled={!isConnected}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 hover:bg-slate-800 dark:bg-emerald-900 dark:hover:bg-emerald-800 text-white disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{t('networkPanel.startMockBordKnop')}</span>
            </button>
          </div>

          <div className="min-h-[20px] flex flex-wrap items-center gap-3 text-[11px]">
            {!hasToken && (
              <span
                data-testid="network-token-missing-hint"
                className="text-amber-800 dark:text-amber-300"
              >
                {t('networkPanel.tokenOntbreektMelding')}
              </span>
            )}
            {isSeatLocked && (
              <span
                data-testid="network-seat-locked-note"
                className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300"
              >
                <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>{t('networkPanel.stoelVastMetToken')}</span>
              </span>
            )}
          </div>
        </section>

        {/* Foutmelding (vaste containerhoogte voor Zero Layout Shift) */}
        <section
          data-testid="network-error-box"
          className={`min-h-[56px] px-3.5 py-2.5 rounded-xl border flex items-start gap-2.5 text-xs ${
            lastError || isAuthFailed
              ? 'bg-red-50 dark:bg-red-950/40 border-red-300 dark:border-red-800 text-red-900 dark:text-red-200'
              : 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400'
          }`}
        >
          <AlertTriangle
            className={`w-4 h-4 shrink-0 mt-0.5 ${
              lastError || isAuthFailed
                ? 'text-red-600 dark:text-red-400'
                : 'text-slate-400 dark:text-slate-500'
            }`}
            aria-hidden="true"
          />
          <div className="min-w-0 flex-1 space-y-1">
            <div>
              <span className="font-semibold">{t('networkPanel.foutTitel')}: </span>
              {lastError ? (
                <>
                  <span className="font-mono font-bold">{lastError.code}</span>
                  <span> — {lastError.message}</span>
                </>
              ) : (
                <span>{t('networkPanel.geenFout')}</span>
              )}
            </div>
            {isAuthFailed && (
              <p
                data-testid="network-auth-error"
                className="font-medium text-red-800 dark:text-red-200"
              >
                {t('networkPanel.authFailedMelding')}
              </p>
            )}
            {isForbidden && (
              <p
                data-testid="network-forbidden-notice"
                className="font-medium text-amber-900 dark:text-amber-200"
              >
                {t('networkPanel.forbiddenMelding')}
              </p>
            )}
          </div>
        </section>

        {/* Testacties: Bied & Speel */}
        <section className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
            {t('networkPanel.actiesTitel')}
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* Bieden */}
            <div className="space-y-2">
              <div className="flex items-end gap-2">
                <label className="flex-1 block space-y-1">
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                    {t('networkPanel.bodLabel')}
                  </span>
                  <input
                    type="text"
                    data-testid="network-bid-input"
                    value={bidCall}
                    onChange={(e) => setBidCall(e.target.value)}
                    placeholder={t('networkPanel.bodPlaceholder')}
                    className="w-full px-2.5 py-1.5 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                  />
                </label>

                <label className="inline-flex items-center gap-1.5 pb-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={bidAlert}
                    onChange={(e) => setBidAlert(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <span>{t('networkPanel.alertLabel')}</span>
                </label>

                <button
                  type="button"
                  data-testid="network-bid-btn"
                  onClick={() => handleSendBid()}
                  disabled={!isConnected}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white disabled:opacity-50 transition-colors cursor-pointer shrink-0"
                >
                  <Send className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{t('networkPanel.biedKnop')}</span>
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {QUICK_CALLS.map((call) => (
                  <button
                    key={call}
                    type="button"
                    onClick={() => {
                      setBidCall(call);
                      if (isConnected) handleSendBid(call);
                    }}
                    className="px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 cursor-pointer"
                  >
                    {call}
                  </button>
                ))}
              </div>
            </div>

            {/* Kaart spelen */}
            <div className="space-y-2">
              <div className="flex items-end gap-2">
                <label className="flex-1 block space-y-1">
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                    {t('networkPanel.kaartLabel')}
                  </span>
                  <input
                    type="text"
                    data-testid="network-play-input"
                    value={playCard}
                    onChange={(e) => setPlayCard(e.target.value)}
                    placeholder={t('networkPanel.kaartPlaceholder')}
                    className="w-full px-2.5 py-1.5 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                  />
                </label>

                <button
                  type="button"
                  data-testid="network-play-btn"
                  onClick={() => handleSendPlay()}
                  disabled={!isConnected}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white disabled:opacity-50 transition-colors cursor-pointer shrink-0"
                >
                  <Send className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{t('networkPanel.speelKnop')}</span>
                </button>
              </div>
              {lastEvent && (
                <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                  {t('networkPanel.laatsteEventLabel')}: #{lastEvent.seq} {lastEvent.eventType}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Statusoverzicht: Welcome + Snapshot naast elkaar */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
          {/* Welcome status */}
          <section
            data-testid="network-welcome-section"
            className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2.5"
          >
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300 border-b border-slate-100 dark:border-slate-800 pb-1.5">
              {t('networkPanel.welcomeTitel')}
            </h3>

            {lastWelcome ? (
              <div className="space-y-2.5 text-xs">
                <div className="grid grid-cols-3 gap-2 tabular-nums">
                  <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/70">
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">
                      {t('networkPanel.tafelLabel')}
                    </div>
                    <div className="font-mono font-semibold truncate">{lastWelcome.tableId}</div>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/70">
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">
                      {t('networkPanel.rolLabel')}
                    </div>
                    <div className="font-mono font-semibold">{formatSeat(lastWelcome.role)}</div>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/70">
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">
                      {t('networkPanel.faseLabel')}
                    </div>
                    <div className="font-mono font-semibold truncate">{lastWelcome.phase}</div>
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    {t('networkPanel.stoelenLabel')}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {lastWelcome.seats.map((seatInfo) => (
                      <div
                        key={seatInfo.seat}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="font-mono font-bold">{seatInfo.seat}</span>
                        <span className="truncate text-slate-700 dark:text-slate-200">
                          {seatInfo.name ||
                            (seatInfo.isRobot
                              ? t('networkPanel.robotTag')
                              : t('networkPanel.openStoel'))}
                        </span>
                        <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                          {seatInfo.connected ? '●' : '○'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t('networkPanel.geenWelcome')}
              </p>
            )}
          </section>

          {/* Snapshot status */}
          <section
            data-testid="network-snapshot-section"
            className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2.5"
          >
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300 border-b border-slate-100 dark:border-slate-800 pb-1.5">
              {t('networkPanel.snapshotTitel')}
            </h3>

            {lastSnapshot ? (
              <div className="space-y-2.5 text-xs">
                <div className="grid grid-cols-3 gap-2 tabular-nums">
                  <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/70">
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">
                      {t('networkPanel.bordLabel')}
                    </div>
                    <div className="font-mono font-semibold">#{lastSnapshot.boardNo}</div>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/70">
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">
                      {t('networkPanel.faseLabel')}
                    </div>
                    <div className="font-mono font-semibold truncate">{lastSnapshot.phase}</div>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/70">
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">
                      {t('networkPanel.beurtLabel')}
                    </div>
                    <div className="font-mono font-semibold">{formatSeat(lastSnapshot.turn)}</div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-300">
                  <span>
                    {t('networkPanel.geverLabel')}: {formatSeat(lastSnapshot.dealer)}
                  </span>
                  <span>
                    {t('networkPanel.leiderLabel')}: {formatSeat(lastSnapshot.declarer)}
                  </span>
                  <span>
                    {t('networkPanel.dummyStoelLabel')}: {formatSeat(lastSnapshot.dummySeat)}
                  </span>
                  <span>
                    {t('networkPanel.slagenLabel')}: NS {lastSnapshot.tricksWon.NS} / EW{' '}
                    {lastSnapshot.tricksWon.EW}
                  </span>
                </div>

                <div>
                  <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    {t('networkPanel.veilingLabel')}
                  </div>
                  <div className="font-mono text-xs p-2 rounded-lg bg-slate-50 dark:bg-slate-800/70 break-words">
                    {lastSnapshot.auction.length > 0
                      ? lastSnapshot.auction
                          .map((a) => `${a.seat}:${a.call}${a.alert ? '*' : ''}`)
                          .join(' · ')
                      : t('networkPanel.leegWaarde')}
                  </div>
                </div>

                {lastSnapshot.trick.length > 0 && (
                  <div>
                    <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      {t('networkPanel.huidigeSlagLabel')}
                    </div>
                    <div className="font-mono text-xs p-2 rounded-lg bg-slate-50 dark:bg-slate-800/70">
                      {lastSnapshot.trick.map((tr) => `${tr.seat}:${tr.card}`).join(' · ')}
                    </div>
                  </div>
                )}

                <div>
                  <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    {t('networkPanel.eigenHandLabel')} ({lastSnapshot.hand.length})
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {lastSnapshot.hand.length > 0 ? (
                      lastSnapshot.hand.map((card) => (
                        <button
                          key={card}
                          type="button"
                          onClick={() => setPlayCard(card)}
                          className="px-2 py-0.5 rounded-md font-mono text-xs font-semibold border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 cursor-pointer"
                        >
                          {card}
                        </button>
                      ))
                    ) : (
                      <span className="text-slate-500 dark:text-slate-400">
                        {t('networkPanel.leegWaarde')}
                      </span>
                    )}
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    {t('networkPanel.dummyHandLabel')}
                    {lastSnapshot.dummy ? ` (${lastSnapshot.dummy.length})` : ''}
                  </div>
                  {lastSnapshot.dummy && lastSnapshot.dummy.length > 0 ? (
                    <div className="flex flex-wrap gap-1">
                      {lastSnapshot.dummy.map((card) => (
                        <button
                          key={card}
                          type="button"
                          onClick={() => setPlayCard(card)}
                          className="px-2 py-0.5 rounded-md font-mono text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                        >
                          {card}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <span className="text-slate-500 dark:text-slate-400">
                      {t('networkPanel.dummyVerborgen')}
                    </span>
                  )}
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t('networkPanel.geenSnapshot')}
              </p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
