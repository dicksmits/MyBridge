import { useState, type FormEvent, type ReactElement } from 'react';
import { Check, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { useTranslation } from '../i18n';
import {
  deleteTdAddressBookPlayer,
  deleteTdAddressBookPlayerCascade,
  formatTdAddressBookPairLabel,
  getPlayerPairs,
  saveTdAddressBook,
  upsertTdAddressBookPlayer,
  type TdAddressBookData,
  type TdAddressBookPlayer,
} from '../storage/tdAddressBook';

export interface TdAddressBookPlayersSectionProps {
  addressBook: TdAddressBookData;
  onAddressBookChange: (next: TdAddressBookData) => void;
}

export function TdAddressBookPlayersSection({
  addressBook,
  onAddressBookChange,
}: TdAddressBookPlayersSectionProps): ReactElement {
  const { t } = useTranslation();

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [newName, setNewName] = useState<string>('');
  const [newEmail, setNewEmail] = useState<string>('');
  const [editingPlayerId, setEditingPlayerId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState<string>('');
  const [editingEmail, setEditingEmail] = useState<string>('');
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const needle = searchQuery.trim().toLowerCase();
  const visiblePlayers = addressBook.players.filter((pl) => {
    if (pl.archived) return false;
    if (!needle) return true;
    return `${pl.name} ${pl.email ?? ''}`.toLowerCase().includes(needle);
  });

  const handleAddPlayer = (e: FormEvent): void => {
    e.preventDefault();
    const cleanName = newName.trim();
    if (!cleanName) return;
    const next = upsertTdAddressBookPlayer(addressBook, {
      name: cleanName,
      email: newEmail.trim(),
    });
    saveTdAddressBook(next);
    onAddressBookChange(next);
    setNewName('');
    setNewEmail('');
    setNotice(t('onlineTournaments.tdAdresboekSpelerOpgeslagenMelding'));
  };

  const handleStartEdit = (player: TdAddressBookPlayer): void => {
    setEditingPlayerId(player.id ?? player.name);
    setEditingName(player.name);
    setEditingEmail(player.email ?? '');
    setConfirmDeleteKey(null);
    setNotice(null);
  };

  const handleSaveEdit = (player: TdAddressBookPlayer): void => {
    const cleanName = editingName.trim();
    if (!cleanName) return;
    const next = upsertTdAddressBookPlayer(addressBook, {
      ...(player.id ? { id: player.id } : {}),
      name: cleanName,
      email: editingEmail.trim(),
    });
    saveTdAddressBook(next);
    onAddressBookChange(next);
    setEditingPlayerId(null);
    setNotice(t('onlineTournaments.tdAdresboekSpelerOpgeslagenMelding'));
  };

  const handleDeletePlayer = (player: TdAddressBookPlayer, cascade: boolean): void => {
    const target = player.id ?? player.name;
    const next = cascade
      ? deleteTdAddressBookPlayerCascade(addressBook, target)
      : deleteTdAddressBookPlayer(addressBook, target);
    saveTdAddressBook(next);
    onAddressBookChange(next);
    setConfirmDeleteKey(null);
    setEditingPlayerId(null);
    setNotice(t('onlineTournaments.tdAdresboekSpelerVerwijderdMelding'));
  };

  return (
    <div data-testid="td-ab-players-section" className="space-y-2.5 text-xs">
      <form
        onSubmit={handleAddPlayer}
        className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2 items-end"
      >
        <label className="space-y-1">
          <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
            {t('onlineTournaments.veldSpeler')} *
          </span>
          <input
            type="text"
            data-testid="td-ab-player-name-input"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            required
            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
        </label>
        <label className="space-y-1">
          <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
            {t('onlineTournaments.tdAdresboekEmailLabel')}
          </span>
          <input
            type="email"
            data-testid="td-ab-player-email-input"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            placeholder={t('onlineTournaments.tdAdresboekEmailPlaceholder')}
            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
        </label>
        <button
          type="submit"
          data-testid="td-ab-player-add-btn"
          disabled={!newName.trim()}
          className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-semibold cursor-pointer disabled:opacity-50 shrink-0"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t('onlineTournaments.tdAdresboekSpelerToevoegenKnop')}</span>
        </button>
      </form>

      <div className="relative">
        <Search
          className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        />
        <input
          type="search"
          data-testid="td-ab-player-search-input"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={t('onlineTournaments.tdAdresboekZoekPlaceholder')}
          className="w-full pl-8 pr-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-[11px]"
        />
      </div>

      {notice && (
        <div
          role="status"
          data-testid="td-ab-player-notice"
          className="px-2.5 py-1 rounded border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 text-[11px]"
        >
          {notice}
        </div>
      )}

      {visiblePlayers.length === 0 ? (
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          {t('onlineTournaments.tdAdresboekGeenSpelersMelding')}
        </p>
      ) : (
        <div
          data-testid="td-ab-players-list"
          className="max-h-56 overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
        >
          {visiblePlayers.map((pl) => {
            const key = pl.id ?? pl.name;
            const isEditing = editingPlayerId === key;
            const isConfirmingDelete = confirmDeleteKey === key;
            return (
              <div
                key={key}
                data-testid={`td-ab-player-row-${key}`}
                className="px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2"
              >
                {isEditing ? (
                  <div className="flex flex-wrap items-center gap-1.5 w-full">
                    <input
                      type="text"
                      data-testid={`td-ab-player-edit-name-${key}`}
                      value={editingName}
                      onChange={(e) => setEditingName(e.target.value)}
                      className="flex-1 min-w-[120px] px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                    <input
                      type="email"
                      data-testid={`td-ab-player-edit-email-${key}`}
                      value={editingEmail}
                      onChange={(e) => setEditingEmail(e.target.value)}
                      placeholder={t('onlineTournaments.tdAdresboekEmailPlaceholder')}
                      className="flex-1 min-w-[160px] px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                    <button
                      type="button"
                      data-testid={`td-ab-player-save-${key}`}
                      onClick={() => handleSaveEdit(pl)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-700 hover:bg-emerald-800 text-white font-semibold cursor-pointer"
                    >
                      <Check className="w-3 h-3" aria-hidden="true" />
                      <span>{t('onlineTournaments.opslaanKnop')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingPlayerId(null)}
                      aria-label={t('onlineTournaments.tdSluitenKnop')}
                      className="p-1 rounded border border-slate-300 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <X className="w-3 h-3" aria-hidden="true" />
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="min-w-0 flex flex-wrap items-baseline gap-2">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {pl.name}
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        {pl.email || '—'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {isConfirmingDelete ? (() => {
                        const depPairs = getPlayerPairs(addressBook, key);
                        const hasDeps = depPairs.length > 0;
                        return (
                          <div className="flex flex-wrap items-center justify-end gap-1.5">
                            {hasDeps && (
                              <span className="text-[11px] font-medium text-amber-800 dark:text-amber-200">
                                {t('onlineTournaments.tdAdresboekSpelerInParenWaarschuwing').replace(
                                  '{pairs}',
                                  depPairs.map((p) => formatTdAddressBookPairLabel(p)).join(', ')
                                )}
                              </span>
                            )}
                            <button
                              type="button"
                              data-testid={`td-ab-player-confirm-delete-${key}`}
                              onClick={() => handleDeletePlayer(pl, hasDeps)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-600 hover:bg-red-700 text-white text-[11px] font-semibold cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" aria-hidden="true" />
                              <span>
                                {hasDeps
                                  ? t('onlineTournaments.tdAdresboekSpelerCascadeVerwijderKnop')
                                  : t('onlineTournaments.tdAdresboekVerwijderBevestigKnop')}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteKey(null)}
                              aria-label={t('onlineTournaments.tdSluitenKnop')}
                              className="p-1 rounded border border-slate-300 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              <X className="w-3 h-3" aria-hidden="true" />
                            </button>
                          </div>
                        );
                      })() : (
                        <>
                          <button
                            type="button"
                            data-testid={`td-ab-player-edit-${key}`}
                            onClick={() => handleStartEdit(pl)}
                            aria-label={t('onlineTournaments.tdAdresboekSpelerBewerkenKnop')}
                            title={t('onlineTournaments.tdAdresboekSpelerBewerkenKnop')}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-[11px] font-semibold cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" aria-hidden="true" />
                            <span>{t('onlineTournaments.tdAdresboekSpelerBewerkenKnop')}</span>
                          </button>
                          <button
                            type="button"
                            data-testid={`td-ab-player-delete-${key}`}
                            onClick={() => {
                              setEditingPlayerId(null);
                              setConfirmDeleteKey(key);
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
            );
          })}
        </div>
      )}
    </div>
  );
}
