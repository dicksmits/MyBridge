import { useState, type ReactElement } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Plug,
  RefreshCw,
  Terminal,
  Trash2,
  Unplug,
  X,
} from 'lucide-react';
import { useTranslation } from '../i18n';
import type { Role } from './protocol';
import type { ConnectionStatus, ProtocolLogEntry } from './clientTypes';
import {
  formatDisplayTableId,
  leesVerbindingsParamsUitUrl,
  redactProtocolPayload,
  type UrlConnectionParams,
} from './liveTableState';

export { leesVerbindingsParamsUitUrl, type UrlConnectionParams };

export interface NetworkPanelProps {
  onClose?: () => void;
  /** Controlled open state for collapsible drawer; defaults to false (unless ?debug=1). */
  isOpen?: boolean;
  initialOpen?: boolean;
  onToggleOpen?: () => void;

  /** Connection state */
  status?: ConnectionStatus;
  initialStatus?: ConnectionStatus;
  serverUrl?: string;
  initialServerUrl?: string;
  tableId?: string;
  initialTableId?: string;
  token?: string;
  initialToken?: string;
  clientName?: string;
  defaultClientName?: string;
  role?: Role | null;
  initialRole?: Role | null;
  currentSeq?: number | null;
  initialSeq?: number | null;
  lastSeq?: number;
  initialLastSeq?: number;
  messageLog?: readonly ProtocolLogEntry[];
  initialMessageLog?: readonly ProtocolLogEntry[];

  /** Actions */
  onServerUrlChange?: (val: string) => void;
  onTableIdChange?: (val: string) => void;
  onTokenChange?: (val: string) => void;
  onClientNameChange?: (val: string) => void;
  onConnect?: () => void;
  onReconnect?: () => void;
  onDisconnect?: () => void;
  onClearLog?: () => void;
}

const STATUS_BADGE_CLASSES: Record<ConnectionStatus, string> = {
  open: 'bg-emerald-100 text-emerald-900 border-emerald-300 dark:bg-emerald-950/70 dark:text-emerald-200 dark:border-emerald-700',
  connecting:
    'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/70 dark:text-amber-200 dark:border-amber-700',
  replaced:
    'bg-orange-100 text-orange-900 border-orange-300 dark:bg-orange-950/70 dark:text-orange-200 dark:border-orange-700',
  auth_failed:
    'bg-red-100 text-red-900 border-red-300 dark:bg-red-950/70 dark:text-red-200 dark:border-red-700',
  closed:
    'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
};

const STATUS_DOT_CLASSES: Record<ConnectionStatus, string> = {
  open: 'bg-emerald-500',
  connecting: 'bg-amber-500 animate-pulse',
  replaced: 'bg-orange-500',
  auth_failed: 'bg-red-500',
  closed: 'bg-slate-400',
};

/**
 * Inklapbare debug- en verbindingslaag voor de Cloudflare Durable Object WebSocket-server (protocol v1).
 * Bevat bewust geen ADMIN_KEY, geen POST /tables en geen verouderde mock- of testknoppen.
 */
export function NetworkPanel({
  onClose,
  isOpen,
  initialOpen = false,
  onToggleOpen,
  status: controlledStatus,
  initialStatus = 'closed',
  serverUrl: controlledServerUrl,
  initialServerUrl,
  tableId: controlledTableId,
  initialTableId,
  token: controlledToken,
  initialToken,
  clientName: controlledClientName,
  defaultClientName = '',
  role: controlledRole,
  initialRole = null,
  currentSeq: controlledSeq,
  initialSeq = null,
  lastSeq: controlledLastSeq,
  initialLastSeq = 0,
  messageLog: controlledLog,
  initialMessageLog = [],
  onServerUrlChange,
  onTableIdChange,
  onTokenChange,
  onClientNameChange,
  onConnect,
  onReconnect,
  onDisconnect,
  onClearLog,
}: NetworkPanelProps): ReactElement {
  const { t } = useTranslation();

  const [urlParams] = useState<UrlConnectionParams>(() =>
    typeof window !== 'undefined'
      ? leesVerbindingsParamsUitUrl(window.location.search, window.location.hash)
      : {}
  );

  const [localOpen, setLocalOpen] = useState<boolean>(initialOpen || Boolean(urlParams.debug));
  const [localServerUrl, setLocalServerUrl] = useState<string>(
    initialServerUrl ?? urlParams.serverUrl ?? ''
  );
  const [localTableId, setLocalTableId] = useState<string>(
    initialTableId ?? urlParams.tableId ?? ''
  );
  const [localToken, setLocalToken] = useState<string>(initialToken ?? urlParams.token ?? '');
  const [localClientName, setLocalClientName] = useState<string>(
    defaultClientName || urlParams.name || ''
  );
  const [showToken, setShowToken] = useState<boolean>(false);

  const open = isOpen !== undefined ? isOpen : localOpen;
  const status = controlledStatus ?? initialStatus;
  const serverUrl = controlledServerUrl !== undefined ? controlledServerUrl : localServerUrl;
  const tableId = controlledTableId !== undefined ? controlledTableId : localTableId;
  const token = controlledToken !== undefined ? controlledToken : localToken;
  const clientName =
    controlledClientName !== undefined ? controlledClientName : localClientName;
  const role = controlledRole !== undefined ? controlledRole : initialRole;
  const currentSeq = controlledSeq !== undefined ? controlledSeq : initialSeq;
  const lastSeq = controlledLastSeq !== undefined ? controlledLastSeq : initialLastSeq;
  const messageLog = controlledLog ?? initialMessageLog;

  const handleToggle = () => {
    if (onToggleOpen) {
      onToggleOpen();
    } else {
      setLocalOpen((prev) => !prev);
    }
  };

  const handleServerChange = (val: string) => {
    if (onServerUrlChange) onServerUrlChange(val);
    else setLocalServerUrl(val);
  };

  const handleTableChange = (val: string) => {
    if (onTableIdChange) onTableIdChange(val);
    else setLocalTableId(val);
  };

  const handleTokenChange = (val: string) => {
    if (onTokenChange) onTokenChange(val);
    else setLocalToken(val);
  };

  const handleNameChange = (val: string) => {
    if (onClientNameChange) onClientNameChange(val);
    else setLocalClientName(val);
  };

  const canConnect =
    serverUrl.trim().length > 0 && tableId.trim().length > 0 && token.trim().length > 0;

  const statusText =
    status === 'open'
      ? t('networkPanel.statusOpen')
      : status === 'connecting'
        ? t('networkPanel.statusConnecting')
        : status === 'replaced'
          ? t('networkPanel.statusReplaced')
          : status === 'auth_failed'
            ? t('networkPanel.statusAuthFailed')
            : t('networkPanel.statusClosed');

  return (
    <section
      data-testid="network-panel"
      className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm text-left text-slate-900 dark:text-slate-100 overflow-hidden"
    >
      {/* Compacte inklapbare kopbalk */}
      <div className="px-3 py-2 bg-slate-50 dark:bg-slate-800/80 flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          data-testid="network-debug-toggle-btn"
          aria-expanded={open}
          onClick={handleToggle}
          className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:text-emerald-700 dark:hover:text-emerald-300 cursor-pointer"
        >
          <Terminal className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" aria-hidden="true" />
          <span>{t('networkPanel.titel')}</span>
          <span
            data-testid="network-status-badge"
            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[11px] font-mono font-semibold tabular-nums ${STATUS_BADGE_CLASSES[status]}`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${STATUS_DOT_CLASSES[status]}`} aria-hidden="true" />
            {statusText}
          </span>
          {open ? (
            <ChevronUp className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
          )}
        </button>

        <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-300">
          <span data-testid="network-role-display">
            {t('networkPanel.rolLabel')}: <strong className="text-slate-900 dark:text-white">{role ?? t('networkPanel.leegWaarde')}</strong>
          </span>
          <span data-testid="network-seq-display">
            seq: <strong className="text-slate-900 dark:text-white">{currentSeq ?? t('networkPanel.leegWaarde')}</strong> / lastSeq:{' '}
            <strong className="text-slate-900 dark:text-white">{lastSeq}</strong>
          </span>
          {onClose && (
            <button
              type="button"
              data-testid="network-panel-close-btn"
              aria-label={t('networkPanel.sluitenKnop')}
              onClick={onClose}
              className="p-1 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-700 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {open && (
        <div className="p-3 sm:p-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
          {/* Statussamenvatting */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono tabular-nums">
            <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 min-w-0">
              <div className="text-[10px] font-sans text-slate-500 dark:text-slate-400">
                {t('networkPanel.wsUrlLabel')}
              </div>
              <div className="truncate font-semibold" title={serverUrl}>
                {serverUrl || t('networkPanel.leegWaarde')}
              </div>
            </div>
            <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 min-w-0">
              <div className="text-[10px] font-sans text-slate-500 dark:text-slate-400">
                {t('networkPanel.tafelIdLabel')}
              </div>
              <div className="truncate font-semibold" title={tableId || undefined}>
                {formatDisplayTableId(tableId) || t('networkPanel.leegWaarde')}
              </div>
            </div>
            <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70">
              <div className="text-[10px] font-sans text-slate-500 dark:text-slate-400">
                {t('networkPanel.rolLabel')}
              </div>
              <div className="font-semibold">{role ?? t('networkPanel.leegWaarde')}</div>
            </div>
            <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70">
              <div className="text-[10px] font-sans text-slate-500 dark:text-slate-400">
                {t('networkPanel.seqLabel')}
              </div>
              <div className="font-semibold">
                {currentSeq ?? t('networkPanel.leegWaarde')} / {lastSeq}
              </div>
            </div>
          </div>

          {/* Verbindingsinvoervelden */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                {t('networkPanel.wsUrlLabel')}
              </span>
              <input
                type="text"
                data-testid="network-url-input"
                value={serverUrl}
                onChange={(e) => handleServerChange(e.target.value)}
                placeholder="https://..."
                className="w-full px-2.5 py-1.5 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                {t('networkPanel.tafelIdLabel')}
              </span>
              <input
                type="text"
                data-testid="network-table-input"
                value={tableId}
                onChange={(e) => handleTableChange(e.target.value)}
                placeholder="table-id"
                className="w-full px-2.5 py-1.5 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                {t('networkPanel.tokenLabel')}
              </span>
              <div className="flex items-center gap-1">
                <input
                  type={showToken ? 'text' : 'password'}
                  data-testid="network-token-input"
                  value={token}
                  autoComplete="off"
                  spellCheck={false}
                  onChange={(e) => handleTokenChange(e.target.value)}
                  placeholder={t('networkPanel.tokenPlaceholder')}
                  className="w-full min-w-0 px-2.5 py-1.5 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
                <button
                  type="button"
                  aria-label={
                    showToken
                      ? t('networkPanel.verbergTokenLabel')
                      : t('networkPanel.toonTokenLabel')
                  }
                  onClick={() => setShowToken((prev) => !prev)}
                  className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 cursor-pointer"
                >
                  {showToken ? (
                    <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                </button>
              </div>
            </label>

            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                {t('networkPanel.naamLabel')}
              </span>
              <input
                type="text"
                data-testid="network-name-input"
                value={clientName}
                onChange={(e) => handleNameChange(e.target.value)}
                placeholder={t('networkPanel.naamPlaceholder')}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </label>
          </div>

          {/* Verbindingsacties */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="network-connect-btn"
              onClick={onConnect}
              disabled={!canConnect || !onConnect}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Plug className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{t('networkPanel.verbindenKnop')}</span>
            </button>

            <button
              type="button"
              data-testid="network-reconnect-btn"
              onClick={onReconnect ?? onConnect}
              disabled={!canConnect || (!onReconnect && !onConnect)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{t('networkPanel.reconnectKnop')}</span>
            </button>

            <button
              type="button"
              data-testid="network-disconnect-btn"
              onClick={onDisconnect}
              disabled={status === 'closed' || !onDisconnect}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Unplug className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{t('networkPanel.verbreekKnop')}</span>
            </button>

            {!token.trim() && (
              <span
                data-testid="network-token-missing-hint"
                className="text-[11px] text-amber-800 dark:text-amber-300"
              >
                {t('networkPanel.tokenOntbreektMelding')}
              </span>
            )}
          </div>

          {status === 'replaced' && (
            <div
              data-testid="network-replaced-error"
              className="px-3 py-2 rounded-lg border border-orange-300 dark:border-orange-700 bg-orange-50 dark:bg-orange-950/50 text-xs text-orange-900 dark:text-orange-200"
            >
              {t('networkPanel.replacedMelding')}
            </div>
          )}

          {status === 'auth_failed' && (
            <div
              data-testid="network-auth-error"
              className="px-3 py-2 rounded-lg border border-red-300 dark:border-red-700 bg-red-50 dark:bg-red-950/50 text-xs text-red-900 dark:text-red-200"
            >
              {t('networkPanel.authFailedMelding')}
            </div>
          )}

          {/* Compacte log van de laatste inkomende/uitgaande v1-berichten */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[11px] font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                {t('networkPanel.logTitel')} ({messageLog.length})
              </h3>
              {onClearLog && messageLog.length > 0 && (
                <button
                  type="button"
                  onClick={onClearLog}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" aria-hidden="true" />
                  <span>{t('networkPanel.wisLogKnop')}</span>
                </button>
              )}
            </div>

            <div
              data-testid="network-message-log"
              className="max-h-44 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-950 text-slate-100 font-mono text-[11px] p-2 space-y-1 tabular-nums"
            >
              {messageLog.length === 0 ? (
                <div className="text-slate-400 italic">{t('networkPanel.logLeeg')}</div>
              ) : (
                messageLog.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-start gap-2 border-b border-slate-800/70 last:border-b-0 pb-1 last:pb-0"
                  >
                    <span className="text-slate-500 shrink-0">{entry.timestamp}</span>
                    <span
                      className={`font-bold shrink-0 ${
                        entry.direction === 'out' ? 'text-amber-300' : 'text-emerald-300'
                      }`}
                    >
                      {entry.direction === 'out' ? '→' : '←'}
                    </span>
                    <span className="text-sky-300 font-semibold shrink-0">
                      {entry.type}
                      {typeof entry.seq === 'number' ? `#${entry.seq}` : ''}
                    </span>
                    <span className="text-slate-300 break-all min-w-0">
                      {JSON.stringify(redactProtocolPayload(entry.payload))}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
