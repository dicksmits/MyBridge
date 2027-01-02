import { useState, type FormEvent, type ReactElement } from 'react';
import { Check, FolderInput, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { useTranslation } from '../i18n';
import {
  addPairsToTdAddressBookGroup,
  deleteTdAddressBookPair,
  filterTdAddressBookPairs,
  formatTdAddressBookPairLabel,
  getPairGroups,
  getTdAddressBookPairKey,
  recordTdAddressBookPair,
  removePairFromTdAddressBookGroup,
  saveTdAddressBook,
  updateTdAddressBookPair,
  type TdAddressBookData,
  type TdAddressBookPair,
} from '../storage/tdAddressBook';

export interface TdAddressBookPairsSectionProps {
  addressBook: TdAddressBookData;
  onAddressBookChange: (next: TdAddressBookData) => void;
}

export function TdAddressBookPairsSection({
  addressBook,
  onAddressBookChange,
}: TdAddressBookPairsSectionProps): ReactElement {
  const { t } = useTranslation();

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [newP1, setNewP1] = useState<string>('');
  const [newP2, setNewP2] = useState<string>('');
  const [newP3, setNewP3] = useState<string>('');
  const [newLabel, setNewLabel] = useState<string>('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editP1, setEditP1] = useState<string>('');
  const [editP2, setEditP2] = useState<string>('');
  const [editP3, setEditP3] = useState<string>('');
  const [editLabel, setEditLabel] = useState<string>('');

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [groupMenuPairKey, setGroupMenuPairKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const activePlayers = addressBook.players.filter((pl) => !pl.archived);
  const activeGroups = (addressBook.groups ?? []).filter((gr) => !gr.archived);
  const visiblePairs = filterTdAddressBookPairs(
    addressBook.pairs.filter((pr) => !pr.archived),
    searchQuery
  );

  const handleAddPair = (e: FormEvent): void => {
    e.preventDefault();
    if (!newP1.trim()) return;
    const next = recordTdAddressBookPair(addressBook, {
      player1Name: newP1.trim(),
      ...(newP2.trim() ? { player2Name: newP2.trim() } : {}),
      ...(newP3.trim() ? { player3Name: newP3.trim() } : {}),
      ...(newLabel.trim() ? { label: newLabel.trim() } : {}),
    });
    saveTdAddressBook(next);
    onAddressBookChange(next);
    setNewP1('');
    setNewP2('');
    setNewP3('');
    setNewLabel('');
    setNotice(t('onlineTournaments.tdAdresboekPaarOpgeslagenMelding'));
  };

  const handleStartEdit = (pair: TdAddressBookPair): void => {
    const key = getTdAddressBookPairKey(pair);
    setEditingId(key);
    setEditP1(pair.player1Name);
    setEditP2(pair.player2Name ?? '');
    setEditP3(pair.player3Name ?? '');
    setEditLabel(pair.label ?? '');
    setConfirmDeleteId(null);
    setGroupMenuPairKey(null);
    setNotice(null);
  };

  const handleSaveEdit = (pair: TdAddressBookPair): void => {
    if (!editP1.trim()) return;
    const next = pair.id
      ? updateTdAddressBookPair(addressBook, {
          id: pair.id,
          player1Name: editP1.trim(),
          player2Name: editP2.trim(),
          player3Name: editP3.trim(),
          label: editLabel.trim(),
        })
      : recordTdAddressBookPair(deleteTdAddressBookPair(addressBook, getTdAddressBookPairKey(pair)), {
          player1Name: editP1.trim(),
          ...(editP2.trim() ? { player2Name: editP2.trim() } : {}),
          ...(editP3.trim() ? { player3Name: editP3.trim() } : {}),
          ...(editLabel.trim() ? { label: editLabel.trim() } : {}),
        });
    saveTdAddressBook(next);
    onAddressBookChange(next);
    setEditingId(null);
    setNotice(t('onlineTournaments.tdAdresboekPaarOpgeslagenMelding'));
  };

  const handleDeletePair = (pairKey: string): void => {
    const next = deleteTdAddressBookPair(addressBook, pairKey);
    saveTdAddressBook(next);
    onAddressBookChange(next);
    setConfirmDeleteId(null);
    setEditingId(null);
    setGroupMenuPairKey(null);
    setNotice(t('onlineTournaments.tdAdresboekPaarVerwijderdMelding'));
  };

  const handleTogglePairGroup = (pairId: string, groupId: string, isMember: boolean): void => {
    const next = isMember
      ? removePairFromTdAddressBookGroup(addressBook, groupId, pairId)
      : addPairsToTdAddressBookGroup(addressBook, groupId, [pairId]);
    saveTdAddressBook(next);
    onAddressBookChange(next);
  };

  return (
    <div data-testid="td-ab-pairs-section" className="space-y-2.5 text-xs">
      <datalist id="td-ab-players-datalist" data-testid="td-ab-players-datalist">
        {activePlayers.map((pl) => (
          <option key={pl.id ?? pl.name} value={pl.name} />
        ))}
      </datalist>
      <form onSubmit={handleAddPair} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 items-end">
        <label className="space-y-1">
          <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
            {t('onlineTournaments.veldSpeler')} *
          </span>
          <input
            type="text"
            list="td-ab-players-datalist"
            data-testid="td-ab-pair-p1-input"
            value={newP1}
            onChange={(e) => setNewP1(e.target.value)}
            required
            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
        </label>
        <label className="space-y-1">
          <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
            {t('onlineTournaments.veldPartner')}
          </span>
          <input
            type="text"
            list="td-ab-players-datalist"
            data-testid="td-ab-pair-p2-input"
            value={newP2}
            onChange={(e) => setNewP2(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
        </label>
        <label className="space-y-1">
          <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
            {t('onlineTournaments.veldDerdeSpeler')}
          </span>
          <input
            type="text"
            list="td-ab-players-datalist"
            data-testid="td-ab-pair-p3-input"
            value={newP3}
            onChange={(e) => setNewP3(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
        </label>
        <label className="space-y-1">
          <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
            {t('onlineTournaments.tdAdresboekLabelOptioneel')}
          </span>
          <input
            type="text"
            data-testid="td-ab-pair-label-input"
            value={newLabel}
            onChange={(e) => setNewLabel(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
        </label>
        <button
          type="submit"
          data-testid="td-ab-pair-add-btn"
          disabled={!newP1.trim()}
          className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-semibold cursor-pointer disabled:opacity-50 shrink-0"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t('onlineTournaments.tdAdresboekPaarToevoegenKnop')}</span>
        </button>
      </form>

      <div className="relative">
        <Search
          className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        />
        <input
          type="search"
          data-testid="td-ab-pair-search-input"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={t('onlineTournaments.tdAdresboekZoekPlaceholder')}
          className="w-full pl-8 pr-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-[11px]"
        />
      </div>

      {notice && (
        <div
          role="status"
          data-testid="td-ab-pair-notice"
          className="px-2.5 py-1 rounded border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 text-[11px]"
        >
          {notice}
        </div>
      )}

      {visiblePairs.length === 0 ? (
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          {t('onlineTournaments.tdAdresboekGeenParenMelding')}
        </p>
      ) : (
        <div
          data-testid="td-ab-pairs-list"
          className="max-h-56 overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
        >
          {visiblePairs.map((pair) => {
            const pairKey = getTdAddressBookPairKey(pair);
            const pairGroups = pair.id ? getPairGroups(addressBook, pair.id) : [];
            const isEditing = editingId === pairKey;
            const isConfirmingDelete = confirmDeleteId === pairKey;
            const isGroupMenuOpen = groupMenuPairKey === pairKey;
            return (
              <div
                key={pairKey}
                data-testid={`td-ab-pair-row-${pairKey}`}
                className="px-2.5 py-1.5 space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                {isEditing ? (
                  <div className="flex flex-wrap items-center gap-1.5 w-full">
                    <input
                      type="text"
                      list="td-ab-players-datalist"
                      data-testid={`td-ab-pair-edit-p1-${pairKey}`}
                      value={editP1}
                      onChange={(e) => setEditP1(e.target.value)}
                      placeholder={t('onlineTournaments.veldSpeler')}
                      className="flex-1 min-w-[100px] px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                    <input
                      type="text"
                      list="td-ab-players-datalist"
                      data-testid={`td-ab-pair-edit-p2-${pairKey}`}
                      value={editP2}
                      onChange={(e) => setEditP2(e.target.value)}
                      placeholder={t('onlineTournaments.veldPartner')}
                      className="flex-1 min-w-[100px] px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                    <input
                      type="text"
                      list="td-ab-players-datalist"
                      data-testid={`td-ab-pair-edit-p3-${pairKey}`}
                      value={editP3}
                      onChange={(e) => setEditP3(e.target.value)}
                      placeholder={t('onlineTournaments.veldDerdeSpeler')}
                      className="flex-1 min-w-[100px] px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                    <input
                      type="text"
                      data-testid={`td-ab-pair-edit-label-${pairKey}`}
                      value={editLabel}
                      onChange={(e) => setEditLabel(e.target.value)}
                      placeholder={t('onlineTournaments.tdAdresboekLabelOptioneel')}
                      className="w-28 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                    <button
                      type="button"
                      data-testid={`td-ab-pair-save-${pairKey}`}
                      onClick={() => handleSaveEdit(pair)}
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
                    <div className="min-w-0 flex flex-wrap items-center gap-1.5">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {formatTdAddressBookPairLabel(pair)}
                      </span>
                      {pair.player3Name && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 text-[10px] font-semibold">
                          3-speler
                        </span>
                      )}
                      {pair.label && (
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          {pair.label}
                        </span>
                      )}
                      {pairGroups.map((gr) => (
                        <span
                          key={gr.id}
                          className="px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 text-[10px] font-semibold"
                        >
                          {gr.name}
                        </span>
                      ))}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {isConfirmingDelete ? (
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          {pairGroups.length > 0 && (
                            <span className="text-[11px] font-medium text-amber-800 dark:text-amber-200">
                              {t('onlineTournaments.tdAdresboekPaarInGroepenWaarschuwing').replace(
                                '{groups}',
                                pairGroups.map((g) => g.name).join(', ')
                              )}
                            </span>
                          )}
                          <button
                            type="button"
                            data-testid={`td-ab-pair-confirm-delete-${pairKey}`}
                            onClick={() => handleDeletePair(pairKey)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-600 hover:bg-red-700 text-white text-[11px] font-semibold cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" aria-hidden="true" />
                            <span>
                              {pairGroups.length > 0
                                ? t('onlineTournaments.tdAdresboekPaarCascadeVerwijderKnop')
                                : t('onlineTournaments.tdAdresboekVerwijderBevestigKnop')}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            aria-label={t('onlineTournaments.tdSluitenKnop')}
                            className="p-1 rounded border border-slate-300 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <X className="w-3 h-3" aria-hidden="true" />
                          </button>
                        </div>
                      ) : (
                        <>
                          {pair.id && activeGroups.length > 0 && (
                            <button
                              type="button"
                              data-testid={`td-ab-pair-groups-btn-${pairKey}`}
                              aria-expanded={isGroupMenuOpen}
                              onClick={() => {
                                setEditingId(null);
                                setConfirmDeleteId(null);
                                setGroupMenuPairKey(isGroupMenuOpen ? null : pairKey);
                              }}
                              title={t('onlineTournaments.tdAdresboekGroepenKnop')}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 text-emerald-900 dark:text-emerald-200 text-[11px] font-semibold cursor-pointer"
                            >
                              <FolderInput className="w-3 h-3" aria-hidden="true" />
                              <span>{t('onlineTournaments.tdAdresboekGroepenKnop')}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            data-testid={`td-ab-pair-edit-${pairKey}`}
                            onClick={() => handleStartEdit(pair)}
                            aria-label={t('onlineTournaments.tdAdresboekSpelerBewerkenKnop')}
                            title={t('onlineTournaments.tdAdresboekSpelerBewerkenKnop')}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-[11px] font-semibold cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" aria-hidden="true" />
                            <span>{t('onlineTournaments.tdAdresboekSpelerBewerkenKnop')}</span>
                          </button>
                          <button
                            type="button"
                            data-testid={`td-ab-pair-delete-${pairKey}`}
                            onClick={() => {
                              setEditingId(null);
                              setGroupMenuPairKey(null);
                              setConfirmDeleteId(pairKey);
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
                {isGroupMenuOpen && pair.id && activeGroups.length > 0 && (
                  <div className="pt-1 pl-1 flex flex-wrap items-center gap-2 border-t border-slate-100 dark:border-slate-800">
                    {activeGroups.map((gr) => {
                      const isMember = gr.pairIds.includes(pair.id!);
                      return (
                        <label
                          key={gr.id}
                          className="inline-flex items-center gap-1.5 text-[11px] cursor-pointer text-slate-700 dark:text-slate-200"
                        >
                          <input
                            type="checkbox"
                            checked={isMember}
                            onChange={() => handleTogglePairGroup(pair.id!, gr.id, isMember)}
                            className="rounded border-slate-300 dark:border-slate-600 accent-emerald-700"
                          />
                          <span>{gr.name}</span>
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
