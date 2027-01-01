import { useState, type FormEvent, type ReactElement } from 'react';
import { Check, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { useTranslation } from '../i18n';
import {
  deleteTdAddressBookPair,
  filterTdAddressBookPairs,
  formatTdAddressBookPairLabel,
  recordTdAddressBookPair,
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
  const [notice, setNotice] = useState<string | null>(null);

  const activePlayers = addressBook.players.filter((pl) => !pl.archived);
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
    if (!pair.id) return;
    setEditingId(pair.id);
    setEditP1(pair.player1Name);
    setEditP2(pair.player2Name ?? '');
    setEditP3(pair.player3Name ?? '');
    setEditLabel(pair.label ?? '');
    setConfirmDeleteId(null);
    setNotice(null);
  };

  const handleSaveEdit = (pairId: string): void => {
    if (!editP1.trim()) return;
    const next = updateTdAddressBookPair(addressBook, {
      id: pairId,
      player1Name: editP1.trim(),
      player2Name: editP2.trim(),
      player3Name: editP3.trim(),
      label: editLabel.trim(),
    });
    saveTdAddressBook(next);
    onAddressBookChange(next);
    setEditingId(null);
    setNotice(t('onlineTournaments.tdAdresboekPaarOpgeslagenMelding'));
  };

  const handleDeletePair = (pairId: string): void => {
    const next = deleteTdAddressBookPair(addressBook, pairId);
    saveTdAddressBook(next);
    onAddressBookChange(next);
    setConfirmDeleteId(null);
    setEditingId(null);
    setNotice(t('onlineTournaments.tdAdresboekPaarVerwijderdMelding'));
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
            const pairId = pair.id ?? formatTdAddressBookPairLabel(pair);
            const isEditing = editingId === pair.id;
            const isConfirmingDelete = confirmDeleteId === pair.id;
            return (
              <div
                key={pairId}
                data-testid={`td-ab-pair-row-${pairId}`}
                className="px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2"
              >
                {isEditing && pair.id ? (
                  <div className="flex flex-wrap items-center gap-1.5 w-full">
                    <input
                      type="text"
                      list="td-ab-players-datalist"
                      data-testid={`td-ab-pair-edit-p1-${pair.id}`}
                      value={editP1}
                      onChange={(e) => setEditP1(e.target.value)}
                      placeholder={t('onlineTournaments.veldSpeler')}
                      className="flex-1 min-w-[100px] px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                    <input
                      type="text"
                      list="td-ab-players-datalist"
                      data-testid={`td-ab-pair-edit-p2-${pair.id}`}
                      value={editP2}
                      onChange={(e) => setEditP2(e.target.value)}
                      placeholder={t('onlineTournaments.veldPartner')}
                      className="flex-1 min-w-[100px] px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                    <input
                      type="text"
                      list="td-ab-players-datalist"
                      data-testid={`td-ab-pair-edit-p3-${pair.id}`}
                      value={editP3}
                      onChange={(e) => setEditP3(e.target.value)}
                      placeholder={t('onlineTournaments.veldDerdeSpeler')}
                      className="flex-1 min-w-[100px] px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                    <input
                      type="text"
                      data-testid={`td-ab-pair-edit-label-${pair.id}`}
                      value={editLabel}
                      onChange={(e) => setEditLabel(e.target.value)}
                      placeholder={t('onlineTournaments.tdAdresboekLabelOptioneel')}
                      className="w-28 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                    <button
                      type="button"
                      data-testid={`td-ab-pair-save-${pair.id}`}
                      onClick={() => handleSaveEdit(pair.id!)}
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
                    </div>
                    {pair.id && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        {isConfirmingDelete ? (
                          <>
                            <button
                              type="button"
                              data-testid={`td-ab-pair-confirm-delete-${pair.id}`}
                              onClick={() => handleDeletePair(pair.id!)}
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
                              data-testid={`td-ab-pair-edit-${pair.id}`}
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
                              data-testid={`td-ab-pair-delete-${pair.id}`}
                              onClick={() => {
                                setEditingId(null);
                                setConfirmDeleteId(pair.id!);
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
                    )}
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
