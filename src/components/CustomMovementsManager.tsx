import { useRef, useState, type ChangeEvent, type ReactElement } from 'react';
import { Download, Pencil, Save, Trash2, Upload } from 'lucide-react';
import { useTranslation } from '../i18n';
import {
  buildCustomMovementsExportFilename,
  deleteCustomMovement,
  exportCustomMovementsBundleJson,
  importCustomMovementsBundleJson,
  parseCustomMovementInput,
  renameCustomMovement,
  upsertCustomMovement,
  type SavedCustomMovement,
} from '../storage/customMovementsStore';

export interface CustomMovementsManagerProps {
  savedMovements: readonly SavedCustomMovement[];
  selectedId: string;
  editorText: string;
  editorFileName: string | null;
  onSavedMovementsChange: (next: SavedCustomMovement[]) => void;
  onSelectMovement: (record: SavedCustomMovement | null) => void;
  onApplyCanonicalJson: (jsonText: string, name: string) => void;
  onFeedback: (notice: string | null, error: string | null) => void;
}

export function CustomMovementsManager({
  savedMovements,
  selectedId,
  editorText,
  editorFileName,
  onSavedMovementsChange,
  onSelectMovement,
  onApplyCanonicalJson,
  onFeedback,
}: CustomMovementsManagerProps): ReactElement {
  const { t, taal } = useTranslation();
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const [saveOpen, setSaveOpen] = useState<boolean>(false);
  const [saveName, setSaveName] = useState<string>('');
  const [renameOpen, setRenameOpen] = useState<boolean>(false);
  const [renameValue, setRenameValue] = useState<string>('');
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState<boolean>(false);
  const [importMode, setImportMode] = useState<'merge' | 'copy'>('merge');

  const selectedRecord = savedMovements.find((item) => item.id === selectedId) ?? null;

  const handleSelectChange = (nextId: string): void => {
    setSaveOpen(false);
    setRenameOpen(false);
    setConfirmDeleteOpen(false);
    if (!nextId) {
      onSelectMovement(null);
      return;
    }
    const found = savedMovements.find((item) => item.id === nextId) ?? null;
    if (found) {
      onSelectMovement(found);
      onApplyCanonicalJson(JSON.stringify(found.schema, null, 2), found.name);
      onFeedback(null, null);
    }
  };

  const openSaveForm = (): void => {
    setRenameOpen(false);
    setConfirmDeleteOpen(false);
    const trimmed = editorText.trim();
    if (!trimmed) {
      onFeedback(null, t('onlineTournaments.customMovementFoutLeeg'));
      return;
    }
    try {
      const parsed = parseCustomMovementInput(trimmed, editorFileName ?? undefined, taal);
      setSaveName(selectedRecord?.name || parsed.schema.name || '');
      setSaveOpen(true);
      onFeedback(null, null);
    } catch (err) {
      onFeedback(
        null,
        err instanceof Error && err.message
          ? `${t('onlineTournaments.customMovementFoutOngeldig')} (${err.message})`
          : t('onlineTournaments.customMovementFoutOngeldig')
      );
    }
  };

  const confirmSave = (): void => {
    try {
      const parsed = parseCustomMovementInput(editorText, editorFileName ?? undefined, taal);
      const targetName = saveName.trim() || parsed.schema.name;
      const result = upsertCustomMovement(savedMovements, {
        name: targetName,
        schema: { ...parsed.schema, name: targetName },
      });
      onSavedMovementsChange(result.list);
      onSelectMovement(result.record);
      onApplyCanonicalJson(JSON.stringify(result.record.schema, null, 2), result.record.name);
      setSaveOpen(false);
      onFeedback(
        t('onlineTournaments.customMovementOpgeslagenMelding').replace(
          '{name}',
          result.record.name
        ),
        null
      );
    } catch (err) {
      onFeedback(
        null,
        err instanceof Error && err.message
          ? `${t('onlineTournaments.customMovementFoutOngeldig')} (${err.message})`
          : t('onlineTournaments.customMovementFoutOngeldig')
      );
    }
  };

  const openRenameForm = (): void => {
    if (!selectedRecord) return;
    setSaveOpen(false);
    setConfirmDeleteOpen(false);
    setRenameValue(selectedRecord.name);
    setRenameOpen(true);
  };

  const confirmRename = (): void => {
    if (!selectedRecord) return;
    const clean = renameValue.trim();
    if (!clean) return;
    const updatedList = renameCustomMovement(selectedRecord.id, clean);
    onSavedMovementsChange(updatedList);
    const updated = updatedList.find((item) => item.id === selectedRecord.id) ?? null;
    if (updated) {
      onSelectMovement(updated);
      onApplyCanonicalJson(JSON.stringify(updated.schema, null, 2), updated.name);
    }
    setRenameOpen(false);
    onFeedback(t('onlineTournaments.customMovementHernoemdMelding').replace('{name}', clean), null);
  };

  const confirmDelete = (): void => {
    if (!selectedRecord) return;
    const deletedName = selectedRecord.name;
    const nextList = deleteCustomMovement(selectedRecord.id);
    onSavedMovementsChange(nextList);
    onSelectMovement(null);
    setConfirmDeleteOpen(false);
    onFeedback(
      t('onlineTournaments.customMovementVerwijderdMelding').replace('{name}', deletedName),
      null
    );
  };

  const handleExportBundle = (): void => {
    if (savedMovements.length === 0) {
      onFeedback(null, t('onlineTournaments.customMovementGeenOpgeslagen'));
      return;
    }
    const json = exportCustomMovementsBundleJson(savedMovements);
    if (typeof document !== 'undefined' && typeof Blob !== 'undefined') {
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = buildCustomMovementsExportFilename();
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }
    onFeedback(
      t('onlineTournaments.customMovementGeexporteerdMelding').replace(
        '{count}',
        String(savedMovements.length)
      ),
      null
    );
  };

  const handleImportBundle = (e: ChangeEvent<HTMLInputElement>): void => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      try {
        const res = importCustomMovementsBundleJson(reader.result, { mode: importMode });
        onSavedMovementsChange(res.list);
        const total = res.added + res.updated + res.copied;
        onFeedback(
          t('onlineTournaments.customMovementGeimporteerdMelding')
            .replace('{count}', String(total))
            .replace('{added}', String(res.added))
            .replace('{updated}', String(res.updated))
            .replace('{copied}', String(res.copied)),
          null
        );
      } catch (err) {
        onFeedback(
          null,
          err instanceof Error && err.message
            ? `${t('onlineTournaments.customMovementImportFout')} (${err.message})`
            : t('onlineTournaments.customMovementImportFout')
        );
      }
    };
    reader.readAsText(file);
  };

  return (
    <div
      data-testid="td-custom-movements-bar"
      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/50 p-2.5 space-y-2 text-xs"
    >
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-1.5 min-w-0 flex-1">
          <span className="font-semibold text-slate-700 dark:text-slate-300 shrink-0">
            {t('onlineTournaments.customMovementLijstLabel')}
          </span>
          <select
            data-testid="td-custom-movements-select"
            value={selectedId}
            onChange={(e) => handleSelectChange(e.target.value)}
            className="min-w-[160px] flex-1 max-w-xs px-2 py-1 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-xs tabular-nums"
          >
            <option value="">{t('onlineTournaments.customMovementKiesPlaceholder')}</option>
            {savedMovements.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} ({item.schema.totalPairs}p · {item.schema.rounds}×{item.schema.boardsPerRound})
              </option>
            ))}
          </select>
        </label>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            data-testid="td-custom-movement-save-btn"
            onClick={openSaveForm}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-emerald-700 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t('onlineTournaments.customMovementOpslaanAlsKnop')}</span>
          </button>
          <button
            type="button"
            data-testid="td-custom-movement-rename-btn"
            disabled={!selectedRecord}
            onClick={openRenameForm}
            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t('onlineTournaments.customMovementHernoemenKnop')}</span>
          </button>
          <button
            type="button"
            data-testid="td-custom-movement-delete-btn"
            disabled={!selectedRecord}
            onClick={() => {
              setSaveOpen(false);
              setRenameOpen(false);
              setConfirmDeleteOpen(true);
            }}
            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-red-300 dark:border-red-800 text-red-700 dark:text-red-300 bg-white dark:bg-slate-900 hover:bg-red-50 dark:hover:bg-red-950/40 font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t('onlineTournaments.customMovementVerwijderenKnop')}</span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 dark:border-slate-700 pt-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            data-testid="td-custom-movement-export-btn"
            disabled={savedMovements.length === 0}
            onClick={handleExportBundle}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t('onlineTournaments.customMovementExporteerKnop')}</span>
          </button>
          <input
            ref={importInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportBundle}
            className="hidden"
          />
          <button
            type="button"
            data-testid="td-custom-movement-import-btn"
            onClick={() => importInputRef.current?.click()}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t('onlineTournaments.customMovementImporteerKnop')}</span>
          </button>
          <select
            data-testid="td-custom-movement-import-mode-select"
            aria-label={t('onlineTournaments.customMovementImportModusLabel')}
            value={importMode}
            onChange={(e) => setImportMode(e.target.value === 'copy' ? 'copy' : 'merge')}
            className="px-2 py-1 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-[11px]"
          >
            <option value="merge">{t('onlineTournaments.customMovementModusMerge')}</option>
            <option value="copy">{t('onlineTournaments.customMovementModusCopy')}</option>
          </select>
        </div>
        <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
          {t('onlineTournaments.customMovementAantalLabel').replace(
            '{count}',
            String(savedMovements.length)
          )}
        </span>
      </div>

      {saveOpen && (
        <div
          data-testid="td-custom-movement-save-form"
          className="flex flex-wrap items-center gap-1.5 pt-1"
        >
          <input
            type="text"
            data-testid="td-custom-movement-save-name-input"
            value={saveName}
            onChange={(e) => setSaveName(e.target.value)}
            placeholder={t('onlineTournaments.customMovementNaamPlaceholder')}
            className="flex-1 min-w-[180px] px-2.5 py-1 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950"
          />
          <button
            type="button"
            data-testid="td-custom-movement-save-confirm-btn"
            onClick={confirmSave}
            className="px-2.5 py-1 rounded bg-emerald-700 hover:bg-emerald-800 text-white font-semibold cursor-pointer"
          >
            {t('onlineTournaments.opslaanKnop')}
          </button>
          <button
            type="button"
            onClick={() => setSaveOpen(false)}
            className="px-2 py-1 rounded border border-slate-300 dark:border-slate-600 font-semibold cursor-pointer"
          >
            {t('onlineTournaments.annulerenKnop')}
          </button>
        </div>
      )}

      {renameOpen && selectedRecord && (
        <div
          data-testid="td-custom-movement-rename-form"
          className="flex flex-wrap items-center gap-1.5 pt-1"
        >
          <input
            type="text"
            data-testid="td-custom-movement-rename-input"
            value={renameValue}
            onChange={(e) => setRenameValue(e.target.value)}
            className="flex-1 min-w-[180px] px-2.5 py-1 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950"
          />
          <button
            type="button"
            data-testid="td-custom-movement-rename-confirm-btn"
            onClick={confirmRename}
            className="px-2.5 py-1 rounded bg-emerald-700 hover:bg-emerald-800 text-white font-semibold cursor-pointer"
          >
            {t('onlineTournaments.opslaanKnop')}
          </button>
          <button
            type="button"
            onClick={() => setRenameOpen(false)}
            className="px-2 py-1 rounded border border-slate-300 dark:border-slate-600 font-semibold cursor-pointer"
          >
            {t('onlineTournaments.annulerenKnop')}
          </button>
        </div>
      )}

      {confirmDeleteOpen && selectedRecord && (
        <div
          data-testid="td-custom-movement-delete-confirm"
          className="flex flex-wrap items-center gap-2 pt-1 text-[11px] text-red-800 dark:text-red-200"
        >
          <span>
            {t('onlineTournaments.customMovementVerwijderBevestig').replace(
              '{name}',
              selectedRecord.name
            )}
          </span>
          <button
            type="button"
            data-testid="td-custom-movement-delete-confirm-btn"
            onClick={confirmDelete}
            className="px-2.5 py-1 rounded bg-red-700 hover:bg-red-800 text-white font-semibold cursor-pointer"
          >
            {t('onlineTournaments.customMovementVerwijderenKnop')}
          </button>
          <button
            type="button"
            onClick={() => setConfirmDeleteOpen(false)}
            className="px-2 py-1 rounded border border-slate-300 dark:border-slate-600 text-slate-800 dark:text-slate-200 font-semibold cursor-pointer"
          >
            {t('onlineTournaments.annulerenKnop')}
          </button>
        </div>
      )}
    </div>
  );
}
