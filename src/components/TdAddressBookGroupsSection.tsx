import { useState, type FormEvent, type ReactElement } from 'react';
import { Check, Pencil, Plus, Trash2, Users, X } from 'lucide-react';
import { useTranslation } from '../i18n';
import {
  addPairsToTdAddressBookGroup,
  deleteTdAddressBookGroup,
  formatTdAddressBookPairLabel,
  removePairFromTdAddressBookGroup,
  saveTdAddressBook,
  upsertTdAddressBookGroup,
  type TdAddressBookData,
  type TdAddressBookGroup,
} from '../storage/tdAddressBook';

export interface TdAddressBookGroupsSectionProps {
  addressBook: TdAddressBookData;
  onAddressBookChange: (next: TdAddressBookData) => void;
}

export function TdAddressBookGroupsSection({
  addressBook,
  onAddressBookChange,
}: TdAddressBookGroupsSectionProps): ReactElement {
  const { t } = useTranslation();

  const [newGroupName, setNewGroupName] = useState<string>('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState<string>('');
  const [expandedGroupId, setExpandedGroupId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const activeGroups = (addressBook.groups ?? []).filter((g) => !g.archived);
  const activePairs = addressBook.pairs.filter((p) => !p.archived && Boolean(p.id));

  const handleAddGroup = (e: FormEvent): void => {
    e.preventDefault();
    const cleanName = newGroupName.trim();
    if (!cleanName) return;
    const next = upsertTdAddressBookGroup(addressBook, { name: cleanName });
    saveTdAddressBook(next);
    onAddressBookChange(next);
    setNewGroupName('');
    setNotice(t('onlineTournaments.tdAdresboekGroepOpgeslagenMelding'));
  };

  const handleStartEdit = (group: TdAddressBookGroup): void => {
    setEditingId(group.id);
    setEditName(group.name);
    setConfirmDeleteId(null);
    setNotice(null);
  };

  const handleSaveEdit = (group: TdAddressBookGroup): void => {
    const cleanName = editName.trim();
    if (!cleanName) return;
    const next = upsertTdAddressBookGroup(addressBook, {
      id: group.id,
      name: cleanName,
      pairIds: group.pairIds,
    });
    saveTdAddressBook(next);
    onAddressBookChange(next);
    setEditingId(null);
    setNotice(t('onlineTournaments.tdAdresboekGroepOpgeslagenMelding'));
  };

  const handleDeleteGroup = (groupId: string): void => {
    const next = deleteTdAddressBookGroup(addressBook, groupId);
    saveTdAddressBook(next);
    onAddressBookChange(next);
    setConfirmDeleteId(null);
    setEditingId(null);
    if (expandedGroupId === groupId) setExpandedGroupId(null);
    setNotice(t('onlineTournaments.tdAdresboekGroepVerwijderdMelding'));
  };

  const handleToggleMember = (group: TdAddressBookGroup, pairId: string): void => {
    const isMember = group.pairIds.includes(pairId);
    const next = isMember
      ? removePairFromTdAddressBookGroup(addressBook, group.id, pairId)
      : addPairsToTdAddressBookGroup(addressBook, group.id, [pairId]);
    saveTdAddressBook(next);
    onAddressBookChange(next);
  };

  return (
    <div data-testid="td-ab-groups-section" className="space-y-2.5 text-xs">
      <form onSubmit={handleAddGroup} className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2 items-end">
        <label className="space-y-1">
          <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
            {t('onlineTournaments.tdAdresboekGroepNaamLabel')} *
          </span>
          <input
            type="text"
            data-testid="td-ab-group-name-input"
            value={newGroupName}
            onChange={(e) => setNewGroupName(e.target.value)}
            required
            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
        </label>
        <button
          type="submit"
          data-testid="td-ab-group-add-btn"
          disabled={!newGroupName.trim()}
          className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-semibold cursor-pointer disabled:opacity-50 shrink-0"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t('onlineTournaments.tdAdresboekGroepToevoegenKnop')}</span>
        </button>
      </form>

      {notice && (
        <div
          role="status"
          data-testid="td-ab-group-notice"
          className="px-2.5 py-1 rounded border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 text-[11px]"
        >
          {notice}
        </div>
      )}

      {activeGroups.length === 0 ? (
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          {t('onlineTournaments.tdAdresboekGeenGroepenMelding')}
        </p>
      ) : (
        <div
          data-testid="td-ab-groups-list"
          className="max-h-64 overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
        >
          {activeGroups.map((group) => {
            const isEditing = editingId === group.id;
            const isConfirmingDelete = confirmDeleteId === group.id;
            const isExpanded = expandedGroupId === group.id;
            const memberCount = group.pairIds.filter((pid) =>
              activePairs.some((p) => p.id === pid)
            ).length;
            return (
              <div
                key={group.id}
                data-testid={`td-ab-group-row-${group.id}`}
                className="px-2.5 py-1.5 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {isEditing ? (
                    <div className="flex flex-wrap items-center gap-1.5 w-full">
                      <input
                        type="text"
                        data-testid={`td-ab-group-edit-name-${group.id}`}
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="flex-1 min-w-[140px] px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                      />
                      <button
                        type="button"
                        data-testid={`td-ab-group-save-${group.id}`}
                        onClick={() => handleSaveEdit(group)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-700 hover:bg-emerald-800 text-white font-semibold cursor-pointer"
                      >
                        <Check className="w-3 h-3" aria-hidden="true" />
                        <span>{t('onlineTournaments.opslaanKnop')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        aria-label={t('onlineTournaments.tdSluitenKnop')}
                        className="p-1 rounded border border-slate-300 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <X className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="min-w-0 flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {group.name}
                        </span>
                        <button
                          type="button"
                          data-testid={`td-ab-group-members-toggle-${group.id}`}
                          aria-expanded={isExpanded}
                          onClick={() => setExpandedGroupId(isExpanded ? null : group.id)}
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-[11px] tabular-nums cursor-pointer"
                        >
                          <Users className="w-3 h-3" aria-hidden="true" />
                          <span>
                            {t('onlineTournaments.tdAdresboekGroepLedenKnop').replace(
                              '{count}',
                              String(memberCount)
                            )}
                          </span>
                        </button>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {isConfirmingDelete ? (
                          <>
                            <button
                              type="button"
                              data-testid={`td-ab-group-confirm-delete-${group.id}`}
                              onClick={() => handleDeleteGroup(group.id)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-600 hover:bg-red-700 text-white text-[11px] font-semibold cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" aria-hidden="true" />
                              <span>{t('onlineTournaments.tdAdresboekVerwijderBevestigKnop')}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              aria-label={t('onlineTournaments.tdSluitenKnop')}
                              className="p-1 rounded border border-slate-300 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              <X className="w-3 h-3" aria-hidden="true" />
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              data-testid={`td-ab-group-edit-${group.id}`}
                              onClick={() => handleStartEdit(group)}
                              aria-label={t('onlineTournaments.tdAdresboekSpelerBewerkenKnop')}
                              title={t('onlineTournaments.tdAdresboekSpelerBewerkenKnop')}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-[11px] font-semibold cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" aria-hidden="true" />
                              <span>{t('onlineTournaments.tdAdresboekSpelerBewerkenKnop')}</span>
                            </button>
                            <button
                              type="button"
                              data-testid={`td-ab-group-delete-${group.id}`}
                              onClick={() => {
                                setEditingId(null);
                                setConfirmDeleteId(group.id);
                              }}
                              aria-label={t('onlineTournaments.tdAdresboekVerwijderenKnop')}
                              title={t('onlineTournaments.tdAdresboekVerwijderenKnop')}
                              className="p-1 rounded border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/60 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" aria-hidden="true" />
                            </button>
                          </>
                        )}
                      </div>
                    </>
                  )}
                </div>

                {isExpanded && activePairs.length > 0 && (
                  <div className="pt-1 pl-1 grid grid-cols-1 sm:grid-cols-2 gap-1 border-t border-slate-100 dark:border-slate-800">
                    {activePairs.map((pair) => {
                      const pid = pair.id!;
                      const checked = group.pairIds.includes(pid);
                      return (
                        <label
                          key={pid}
                          className="inline-flex items-center gap-1.5 text-[11px] cursor-pointer text-slate-700 dark:text-slate-200"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => handleToggleMember(group, pid)}
                            className="rounded border-slate-300 dark:border-slate-600 accent-emerald-700"
                          />
                          <span className="truncate">{formatTdAddressBookPairLabel(pair)}</span>
                        </label>
                      );
                    })}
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
