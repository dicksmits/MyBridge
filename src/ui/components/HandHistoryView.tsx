import { useState, useMemo, type ReactElement } from 'react';
import {
  History,
  Flag,
  Copy,
  Check,
  Trash2,
  Layers,
  Sliders,
  MessageSquarePlus,
  Filter,
  AlertTriangle,
} from 'lucide-react';
import {
  usePersistentHandHistory,
  updateHandHistoryNote,
  toggleHandHistoryDebugMarkering,
  deleteHandHistoryRecord,
  clearHandHistoryStorage,
  formatCompactContractResult,
  formatHandHistoryDebugReport,
  type HandHistoryRecord,
} from '../../utils/handHistory';
import { useDevBiddingTraceEnabled } from '../../utils/devMode';
import { useTranslation } from '../../i18n';
import { formatKaart } from '../../i18n/bridgeFormat';

export interface HandHistoryViewProps {
  onOpenInAnalysetafel: (record: HandHistoryRecord) => void;
  onOpenInHandwerkplaats: (record: HandHistoryRecord) => void;
  recordsOverride?: readonly HandHistoryRecord[];
  initialFilter?: 'alles' | 'debug';
}

function formatDatumKort(timestamp: number): string {
  try {
    const d = new Date(timestamp);
    const dag = String(d.getDate()).padStart(2, '0');
    const mnd = String(d.getMonth() + 1).padStart(2, '0');
    const uur = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${dag}-${mnd} ${uur}:${min}`;
  } catch {
    return '-';
  }
}

export function HandHistoryView({
  onOpenInAnalysetafel,
  onOpenInHandwerkplaats,
  recordsOverride,
  initialFilter = 'alles',
}: HandHistoryViewProps): ReactElement {
  const { t, taal } = useTranslation();
  const persistedRecords = usePersistentHandHistory();
  const records = recordsOverride ?? persistedRecords;
  const [devBiddingTraceEnabled] = useDevBiddingTraceEnabled();

  const [filterModus, setFilterModus] = useState<'alles' | 'debug'>(initialFilter);
  const [gekopieerdId, setGekopieerdId] = useState<string | null>(null);
  const [bewerkNotitieId, setBewerkNotitieId] = useState<string | null>(null);
  const [notitieInvoer, setNotitieInvoer] = useState<string>('');
  const [bevestigWissen, setBevestigWissen] = useState<boolean>(false);
  const [kopieerFoutId, setKopieerFoutId] = useState<string | null>(null);

  const aantalGemarkeerd = useMemo(
    () => records.filter((r) => Boolean(r.gemarkeerdVoorDebug) || Boolean(r.notitie?.trim())).length,
    [records]
  );

  const gefilterdeRecords = useMemo(() => {
    if (filterModus === 'debug') {
      return records.filter((r) => Boolean(r.gemarkeerdVoorDebug) || Boolean(r.notitie?.trim()));
    }
    return records;
  }, [records, filterModus]);

  const handleStartBewerkNotitie = (rec: HandHistoryRecord) => {
    setBewerkNotitieId(rec.id);
    setNotitieInvoer(rec.notitie ?? '');
  };

  const handleOpslaanNotitie = (id: string) => {
    updateHandHistoryNote(id, notitieInvoer);
    setBewerkNotitieId(null);
    setNotitieInvoer('');
  };

  const handleKopieerRapport = async (rec: HandHistoryRecord) => {
    const rapport = formatHandHistoryDebugReport(rec, {
      includeBiddingTrace: devBiddingTraceEnabled,
    });
    setKopieerFoutId(null);
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(rapport);
        setGekopieerdId(rec.id);
        setTimeout(() => {
          setGekopieerdId((prev) => (prev === rec.id ? null : prev));
        }, 2500);
      } else {
        setKopieerFoutId(rec.id);
      }
    } catch {
      setKopieerFoutId(rec.id);
    }
  };

  return (
    <div data-testid="hand-history-view" className="space-y-4">
      {/* Header & Filterbalk */}
      <div className="p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-bold text-emerald-800 dark:text-emerald-400 uppercase tracking-wider">
            <History className="w-4 h-4" />
            <span>{t('spelgeschiedenis.badge')}</span>
          </div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {t('spelgeschiedenis.titel', { count: records.length })}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t('spelgeschiedenis.subtitel')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Filter knoppen */}
          <div className="inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-1">
            <button
              type="button"
              data-testid="history-filter-alles"
              onClick={() => setFilterModus('alles')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                filterModus === 'alles'
                  ? 'bg-emerald-700 text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Filter className="w-3.5 h-3.5" />
              <span>{t('spelgeschiedenis.filterAlles', { count: records.length })}</span>
            </button>
            <button
              type="button"
              data-testid="history-filter-debug"
              onClick={() => setFilterModus('debug')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                filterModus === 'debug'
                  ? 'bg-amber-600 text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Flag className="w-3.5 h-3.5" />
              <span>
                {t('spelgeschiedenis.filterDebug', { count: aantalGemarkeerd })}
              </span>
            </button>
          </div>

          {/* Geschiedenis wissen */}
          {records.length > 0 && !bevestigWissen && (
            <button
              type="button"
              data-testid="history-clear-btn"
              onClick={() => setBevestigWissen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/60 border border-rose-200 dark:border-rose-800 rounded-xl transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{t('spelgeschiedenis.geschiedenisWissen')}</span>
            </button>
          )}

          {bevestigWissen && (
            <div className="inline-flex items-center gap-1.5 bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-700 rounded-xl px-2.5 py-1">
              <AlertTriangle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
              <span className="text-xs font-semibold text-rose-800 dark:text-rose-200">
                {t('spelgeschiedenis.allesWissen')}
              </span>
              <button
                type="button"
                data-testid="history-clear-confirm-btn"
                onClick={() => {
                  clearHandHistoryStorage();
                  setBevestigWissen(false);
                }}
                className="px-2 py-1 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-lg cursor-pointer"
              >
                {t('spelgeschiedenis.jaWis')}
              </button>
              <button
                type="button"
                onClick={() => setBevestigWissen(false)}
                className="px-2 py-1 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 cursor-pointer"
              >
                {t('spelgeschiedenis.annuleer')}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Lege staat */}
      {gefilterdeRecords.length === 0 ? (
        <div
          data-testid="history-empty-state"
          className="p-8 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 space-y-2"
        >
          <p className="font-semibold text-slate-700 dark:text-slate-300">
            {filterModus === 'debug'
              ? t('spelgeschiedenis.leegDebugTitel')
              : t('spelgeschiedenis.leegAllesTitel')}
          </p>
          <p>
            {filterModus === 'debug'
              ? t('spelgeschiedenis.leegDebugSub')
              : t('spelgeschiedenis.leegAllesSub')}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {gefilterdeRecords.map((rec) => {
            const isDebug = Boolean(rec.gemarkeerdVoorDebug) || Boolean(rec.notitie?.trim());
            const resultaatTekst = formatCompactContractResult(rec, taal);

            return (
              <div
                key={rec.id}
                data-testid={`history-row-${rec.id}`}
                className={`p-3.5 sm:p-4 bg-white dark:bg-slate-900 rounded-xl border transition-all space-y-2.5 shadow-2xs ${
                  isDebug
                    ? 'border-amber-300 dark:border-amber-700/80 bg-amber-50/30 dark:bg-amber-950/10'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                {/* Compacte hoofdregel */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                    <span className="font-mono text-slate-500 dark:text-slate-400">
                      {formatDatumKort(rec.timestamp)}
                    </span>
                    <span className="px-2 py-0.5 rounded-md font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                      {(() => {
                        const modusStr = rec.modus as string;
                        if (modusStr === 'Vrij spel') return t('spelgeschiedenis.modusLabels.vrijSpel');
                        if (modusStr === 'Paren') return t('spelgeschiedenis.modusLabels.paren');
                        if (
                          modusStr === 'Viertallen IMP' ||
                          modusStr === 'Viertallen' ||
                          modusStr === 'Viertallen (IMP)'
                        ) {
                          return t('spelgeschiedenis.modusLabels.viertallenImp');
                        }
                        if (modusStr === 'Butler' || modusStr === 'Butler (IMP)') {
                          return t('spelgeschiedenis.modusLabels.butlerImp');
                        }
                        return rec.modus;
                      })()}{' '}
                      · {t('spelgeschiedenis.bordKort', { nr: rec.boardNumber })}
                    </span>
                    <span className="font-mono font-bold text-sm text-slate-900 dark:text-white">
                      {resultaatTekst}
                    </span>
                    {rec.uitkomstKaart && (
                      <span className="text-slate-600 dark:text-slate-300">
                        {t('spelgeschiedenis.uitkomstLabel')}{' '}
                        <strong>{formatKaart(rec.uitkomstKaart, taal)}</strong>
                      </span>
                    )}
                    <span className="text-slate-600 dark:text-slate-300">
                      {t('spelgeschiedenis.systeemLabel')}{' '}
                      <strong>{rec.systeemNZ.naam}</strong>
                      {rec.systeemOW.id !== rec.systeemNZ.id ? ` / ${rec.systeemOW.naam}` : ''}
                    </span>
                    {rec.notitie && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-900/60 text-amber-900 dark:text-amber-200 font-semibold">
                        <Flag className="w-3 h-3" />
                        <span>{rec.notitie}</span>
                      </span>
                    )}
                  </div>

                  {/* 1-Klik Actieknoppen */}
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      data-testid={`history-flag-btn-${rec.id}`}
                      onClick={() => toggleHandHistoryDebugMarkering(rec.id)}
                      title={
                        isDebug
                          ? t('spelgeschiedenis.debugVlagVerwijderen')
                          : t('spelgeschiedenis.debugVlagToevoegen')
                      }
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                        isDebug
                          ? 'bg-amber-100 dark:bg-amber-900/60 border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200'
                          : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                      }`}
                    >
                      <Flag className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      data-testid={`history-note-btn-${rec.id}`}
                      onClick={() => handleStartBewerkNotitie(rec)}
                      title={t('spelgeschiedenis.notitieTitle')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                    >
                      <MessageSquarePlus className="w-3.5 h-3.5" />
                      <span>{t('spelgeschiedenis.notitieKnop')}</span>
                    </button>

                    <button
                      type="button"
                      data-testid={`history-open-analysetafel-${rec.id}`}
                      onClick={() => onOpenInAnalysetafel(rec)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors cursor-pointer shadow-2xs"
                    >
                      <Layers className="w-3.5 h-3.5" />
                      <span>{t('spelgeschiedenis.openInAnalysetafel')}</span>
                    </button>

                    <button
                      type="button"
                      data-testid={`history-open-handwerkplaats-${rec.id}`}
                      onClick={() => onOpenInHandwerkplaats(rec)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-slate-800 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 rounded-lg transition-colors cursor-pointer"
                    >
                      <Sliders className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                      <span>{t('spelgeschiedenis.openInHandwerkplaats')}</span>
                    </button>

                    <button
                      type="button"
                      data-testid={`history-copy-debug-${rec.id}`}
                      onClick={() => {
                        void handleKopieerRapport(rec);
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg border transition-colors cursor-pointer ${
                        gekopieerdId === rec.id
                          ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-400 text-emerald-800 dark:text-emerald-300'
                          : 'bg-slate-900 dark:bg-slate-800 border-slate-900 dark:border-slate-700 text-white hover:bg-slate-800'
                      }`}
                    >
                      {gekopieerdId === rec.id ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>{t('spelgeschiedenis.gekopieerd')}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>{t('spelgeschiedenis.kopieerDebugRapport')}</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      data-testid={`history-delete-btn-${rec.id}`}
                      onClick={() => deleteHandHistoryRecord(rec.id)}
                      title={t('spelgeschiedenis.verwijderSpelTitle')}
                      className="inline-flex items-center p-1.5 text-xs text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Inline notitie editor */}
                {bewerkNotitieId === rec.id && (
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <input
                      type="text"
                      data-testid={`history-note-input-${rec.id}`}
                      value={notitieInvoer}
                      onChange={(e) => setNotitieInvoer(e.target.value)}
                      placeholder={t('spelgeschiedenis.notitiePlaceholder')}
                      className="flex-1 min-w-[220px] px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                    <button
                      type="button"
                      data-testid={`history-note-save-${rec.id}`}
                      onClick={() => handleOpslaanNotitie(rec.id)}
                      className="px-3 py-1.5 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
                    >
                      {t('spelgeschiedenis.opslaan')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setBewerkNotitieId(null)}
                      className="px-3 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 cursor-pointer"
                    >
                      {t('spelgeschiedenis.annuleer')}
                    </button>
                  </div>
                )}

                {/* Fallback tekstvak indien klembord-API niet beschikbaar is */}
                {kopieerFoutId === rec.id && (
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1">
                    <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                      {t('spelgeschiedenis.klembordFallback')}
                    </p>
                    <textarea
                      readOnly
                      rows={5}
                      value={formatHandHistoryDebugReport(rec, {
                        includeBiddingTrace: devBiddingTraceEnabled,
                      })}
                      className="w-full p-2 text-[11px] font-mono bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200"
                    />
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
