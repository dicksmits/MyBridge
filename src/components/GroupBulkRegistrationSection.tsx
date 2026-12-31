import { useMemo, useState, type ReactElement } from 'react';
import { CheckSquare, FolderPlus, Layers, Square, Users } from 'lucide-react';
import { useTranslation } from '../i18n';
import {
  registerPairByTd,
  saveStoredTdPairToken,
  type OnlineRegistration,
  type OnlineTournamentClientOptions,
} from '../network/onlineTournamentClient';
import {
  addPairsToTdAddressBookGroup,
  buildBackendPartnerName,
  formatTdAddressBookPairLabel,
  resolveGroupPairs,
  saveTdAddressBook,
  upsertTdAddressBookGroup,
  type TdAddressBookData,
  type TdAddressBookPair,
} from '../storage/tdAddressBook';

export function isPairAlreadyRegistered(
  pair: TdAddressBookPair,
  registrations: readonly OnlineRegistration[]
): boolean {
  const norm = (value: string | undefined): string =>
    (value ?? '').trim().replace(/\s+/g, ' ').toLowerCase();

  const pairP1 = norm(pair.player1Name);
  const pairP2 = norm(pair.player2Name);
  if (!pairP1) return false;

  const pairSet = pairP2 ? [pairP1, pairP2].sort().join('||') : `${pairP1}||`;

  for (const reg of registrations) {
    const r1 = norm(reg.playerName);
    const r2 = norm(reg.partnerName);
    if (!r1) continue;
    const regSet = r2 ? [r1, r2].sort().join('||') : `${r1}||`;
    if (regSet === pairSet) return true;
  }
  return false;
}

export interface GroupBulkRegistrationSectionProps {
  tournamentId: string;
  tdToken: string;
  clientOpts?: OnlineTournamentClientOptions;
  addressBook: TdAddressBookData;
  registrations: readonly OnlineRegistration[];
  disabled?: boolean;
  onAddressBookChange: (next: TdAddressBookData) => void;
  onPairTokenSaved: (pairId: string, token: string) => void;
  onCompleted: () => Promise<void> | void;
  translateError: (err: unknown) => string;
}

interface BulkSummary {
  enrolled: number;
  skipped: number;
  errors: number;
  firstError?: string;
}

export function GroupBulkRegistrationSection({
  tournamentId,
  tdToken,
  clientOpts,
  addressBook,
  registrations,
  disabled = false,
  onAddressBookChange,
  onPairTokenSaved,
  onCompleted,
  translateError,
}: GroupBulkRegistrationSectionProps): ReactElement {
  const { t } = useTranslation();

  const activeGroups = useMemo(
    () => (addressBook.groups ?? []).filter((g) => !g.archived),
    [addressBook.groups]
  );

  const [selectedGroupId, setSelectedGroupId] = useState<string>(() => activeGroups[0]?.id ?? '');
  const [selectedPairIds, setSelectedPairIds] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [summary, setSummary] = useState<BulkSummary | null>(null);

  // Compact inline nieuwe groep aanmaken
  const [isCreatingGroup, setIsCreatingGroup] = useState<boolean>(false);
  const [newGroupName, setNewGroupName] = useState<string>('');
  const [newGroupPairIds, setNewGroupPairIds] = useState<string[]>([]);

  const effectiveGroupId = useMemo(() => {
    if (selectedGroupId && activeGroups.some((g) => g.id === selectedGroupId)) {
      return selectedGroupId;
    }
    return activeGroups[0]?.id ?? '';
  }, [selectedGroupId, activeGroups]);

  const groupPairs = useMemo(
    () => (effectiveGroupId ? resolveGroupPairs(addressBook, effectiveGroupId) : []),
    [addressBook, effectiveGroupId]
  );

  const selectablePairs = useMemo(
    () => groupPairs.filter((pair) => pair.id && !isPairAlreadyRegistered(pair, registrations)),
    [groupPairs, registrations]
  );

  const effectiveSelectedIds = useMemo(() => {
    const allowed = new Set(selectablePairs.map((p) => p.id as string));
    return selectedPairIds.filter((id) => allowed.has(id));
  }, [selectedPairIds, selectablePairs]);

  const handleGroupChange = (nextGroupId: string): void => {
    setSelectedGroupId(nextGroupId);
    setSelectedPairIds([]);
    setSummary(null);
    setProgress(null);
  };

  const handleTogglePair = (pairId: string): void => {
    setSelectedPairIds((prev) =>
      prev.includes(pairId) ? prev.filter((id) => id !== pairId) : [...prev, pairId]
    );
  };

  const handleSelectAll = (): void => {
    setSelectedPairIds(selectablePairs.map((p) => p.id as string));
  };

  const handleClearSelection = (): void => {
    setSelectedPairIds([]);
  };

  const handleSaveNewGroup = (): void => {
    const trimmed = newGroupName.trim();
    if (!trimmed) return;
    let next = upsertTdAddressBookGroup(addressBook, {
      name: trimmed,
      pairIds: newGroupPairIds,
    });
    const created = next.groups.find((g) => g.name.toLowerCase() === trimmed.toLowerCase());
    if (created && newGroupPairIds.length > 0) {
      next = addPairsToTdAddressBookGroup(next, created.id, newGroupPairIds);
    }
    saveTdAddressBook(next);
    onAddressBookChange(next);
    if (created) {
      setSelectedGroupId(created.id);
    }
    setNewGroupName('');
    setNewGroupPairIds([]);
    setIsCreatingGroup(false);
    setSummary(null);
  };

  const trimmedTournamentId = tournamentId.trim();

  const handleBulkSubmit = async (): Promise<void> => {
    if (isSubmitting || disabled || !trimmedTournamentId || effectiveSelectedIds.length === 0) return;
    const toEnroll = selectablePairs.filter((p) => p.id && effectiveSelectedIds.includes(p.id));
    if (toEnroll.length === 0) return;

    setIsSubmitting(true);
    setSummary(null);
    setProgress({ done: 0, total: toEnroll.length });

    let enrolled = 0;
    let skipped = 0;
    let errors = 0;
    let firstError: string | undefined;

    for (let i = 0; i < toEnroll.length; i += 1) {
      const pair = toEnroll[i];
      if (isPairAlreadyRegistered(pair, registrations)) {
        skipped += 1;
        setProgress({ done: i + 1, total: toEnroll.length });
        continue;
      }
      const partnerName = buildBackendPartnerName(pair.player2Name, pair.player3Name);
      try {
        const res = await registerPairByTd(
          trimmedTournamentId,
          {
            player1Name: pair.player1Name,
            ...(partnerName ? { player2Name: partnerName } : {}),
          },
          tdToken,
          clientOpts
        );
        if (res.participantToken) {
          saveStoredTdPairToken(trimmedTournamentId, res.registration.pairId, res.participantToken);
          onPairTokenSaved(res.registration.pairId, res.participantToken);
        }
        enrolled += 1;
      } catch (err) {
        errors += 1;
        if (!firstError) {
          firstError = translateError(err);
        }
      }
      setProgress({ done: i + 1, total: toEnroll.length });
    }

    setSelectedPairIds([]);
    setSummary({ enrolled, skipped, errors, ...(firstError ? { firstError } : {}) });
    setIsSubmitting(false);
    await onCompleted();
  };

  const availableAddressBookPairs = addressBook.pairs.filter((p) => !p.archived && p.id);

  return (
    <div
      data-testid="td-group-bulk-section"
      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/40 p-3 space-y-2.5 text-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-100">
          <Users className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
          <span>{t('onlineTournaments.tdGroepInschrijvenTitel')}</span>
        </div>
        <button
          type="button"
          data-testid="td-group-new-toggle-btn"
          disabled={disabled || isSubmitting}
          onClick={() => setIsCreatingGroup((prev) => !prev)}
          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold text-slate-700 dark:text-slate-200 cursor-pointer disabled:opacity-50"
        >
          <FolderPlus className="w-3 h-3" aria-hidden="true" />
          <span>{t('onlineTournaments.tdGroepNieuweKnop')}</span>
        </button>
      </div>

      {isCreatingGroup && (
        <div className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-white dark:bg-slate-900 p-2.5 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              data-testid="td-group-new-name-input"
              value={newGroupName}
              onChange={(e) => setNewGroupName(e.target.value)}
              placeholder={t('onlineTournaments.tdGroepNaamPlaceholder')}
              className="flex-1 min-w-[160px] px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
            <button
              type="button"
              data-testid="td-group-new-save-btn"
              disabled={!newGroupName.trim()}
              onClick={handleSaveNewGroup}
              className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-semibold cursor-pointer disabled:opacity-50"
            >
              {t('onlineTournaments.tdGroepOpslaanKnop')}
            </button>
          </div>
          {availableAddressBookPairs.length > 0 && (
            <div className="max-h-32 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1 pt-1">
              {availableAddressBookPairs.map((pair) => {
                const pid = pair.id as string;
                const checked = newGroupPairIds.includes(pid);
                return (
                  <label
                    key={pid}
                    className="inline-flex items-center gap-1.5 px-1.5 py-0.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setNewGroupPairIds((prev) =>
                          prev.includes(pid) ? prev.filter((id) => id !== pid) : [...prev, pid]
                        )
                      }
                      className="rounded border-slate-300 dark:border-slate-600 text-emerald-700"
                    />
                    <span className="truncate">{formatTdAddressBookPairLabel(pair)}</span>
                  </label>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeGroups.length === 0 ? (
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          {t('onlineTournaments.tdGroepGeenGroepenMelding')}
        </p>
      ) : (
        <div className="space-y-2">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <label className="space-y-1 flex-1 min-w-[180px]">
              <span className="font-semibold text-slate-600 dark:text-slate-300 inline-flex items-center gap-1">
                <Layers className="w-3 h-3" aria-hidden="true" />
                <span>{t('onlineTournaments.tdGroepKiesLabel')}</span>
              </span>
              <select
                data-testid="td-group-select"
                value={effectiveGroupId}
                disabled={isSubmitting}
                onChange={(e) => handleGroupChange(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                {activeGroups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name} ({g.pairIds.length})
                  </option>
                ))}
              </select>
            </label>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                data-testid="td-group-select-all-btn"
                disabled={disabled || isSubmitting || selectablePairs.length === 0}
                onClick={handleSelectAll}
                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold cursor-pointer disabled:opacity-50"
              >
                <CheckSquare className="w-3 h-3" aria-hidden="true" />
                <span>{t('onlineTournaments.tdGroepAllesSelecterenKnop')}</span>
              </button>
              <button
                type="button"
                data-testid="td-group-clear-btn"
                disabled={disabled || isSubmitting || effectiveSelectedIds.length === 0}
                onClick={handleClearSelection}
                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold cursor-pointer disabled:opacity-50"
              >
                <Square className="w-3 h-3" aria-hidden="true" />
                <span>{t('onlineTournaments.tdGroepWissenKnop')}</span>
              </button>
            </div>
          </div>

          <div className="max-h-48 overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            {groupPairs.map((pair) => {
              const pid = pair.id ?? `${pair.player1Name}-${pair.player2Name ?? ''}`;
              const alreadyRegistered = isPairAlreadyRegistered(pair, registrations);
              const checked = !alreadyRegistered && Boolean(pair.id && effectiveSelectedIds.includes(pair.id));
              return (
                <label
                  key={pid}
                  data-testid={`td-group-pair-row-${pid}`}
                  className={`flex items-center justify-between gap-2 px-2.5 py-1.5 ${
                    alreadyRegistered
                      ? 'opacity-60 cursor-not-allowed'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer'
                  }`}
                >
                  <span className="inline-flex items-center gap-2 min-w-0">
                    <input
                      type="checkbox"
                      disabled={alreadyRegistered || disabled || isSubmitting || !pair.id}
                      checked={checked}
                      onChange={() => pair.id && handleTogglePair(pair.id)}
                      className="rounded border-slate-300 dark:border-slate-600 text-emerald-700"
                    />
                    <span className="truncate font-medium text-slate-900 dark:text-slate-100">
                      {pair.label ? `${pair.label} (${formatTdAddressBookPairLabel(pair)})` : formatTdAddressBookPairLabel(pair)}
                    </span>
                  </span>
                  {alreadyRegistered && (
                    <span className="shrink-0 px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                      {t('onlineTournaments.tdGroepAlIngeschrevenLabel')}
                    </span>
                  )}
                </label>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 min-h-[28px]">
            <div className="min-h-[20px] text-[11px] tabular-nums text-slate-600 dark:text-slate-300">
              {progress && isSubmitting && (
                <span>
                  {t('onlineTournaments.tdGroepVoortgangTekst')
                    .replace('{done}', String(progress.done))
                    .replace('{total}', String(progress.total))}
                </span>
              )}
              {!isSubmitting && summary && (
                <span data-testid="td-group-bulk-summary">
                  {t('onlineTournaments.tdGroepSamenvattingTekst')
                    .replace('{enrolled}', String(summary.enrolled))
                    .replace('{skipped}', String(summary.skipped))
                    .replace('{errors}', String(summary.errors))}
                  {summary.firstError ? ` — ${summary.firstError}` : ''}
                </span>
              )}
            </div>
            <button
              type="button"
              data-testid="td-group-bulk-submit-btn"
              disabled={disabled || isSubmitting || !trimmedTournamentId || effectiveSelectedIds.length === 0}
              onClick={() => void handleBulkSubmit()}
              className="px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold cursor-pointer disabled:opacity-50 tabular-nums whitespace-nowrap"
            >
              {t('onlineTournaments.tdGroepBulkSubmitKnop').replace(
                '{count}',
                String(effectiveSelectedIds.length)
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
