import { useState, type FormEvent, type ReactElement } from 'react';
import { Check, Pencil, Plus, X } from 'lucide-react';
import { useTranslation } from '../i18n';
import {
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

  const [newName, setNewName] = useState<string>('');
  const [newEmail, setNewEmail] = useState<string>('');
  const [editingPlayerId, setEditingPlayerId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState<string>('');
  const [editingEmail, setEditingEmail] = useState<string>('');
  const [notice, setNotice] = useState<string | null>(null);

  const visiblePlayers = addressBook.players.filter((pl) => !pl.archived);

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
