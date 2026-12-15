import { useState, useMemo, useEffect, useRef, type ReactElement } from 'react';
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
  ChevronDown,
  Mail,
  PlayCircle,
} from 'lucide-react';
import {
  usePersistentHandHistory,
  updateHandHistoryNote,
  toggleHandHistoryDebugMarkering,
  deleteHandHistoryRecord,
  clearHandHistoryStorage,
  formatCompactContractResult,
  formatHandHistoryDebugReport,
  bepaalAlphaFeedbackActieVoorRecord,
  type AlphaFeedbackSpelPayload,
  type HandHistoryRecord,
} from '../../utils/handHistory';
import { useDevBiddingTraceEnabled } from '../../utils/devMode';
import { useTranslation } from '../../i18n';
import { formatKaart } from '../../i18n/bridgeFormat';
import { AlphaFeedbackModal } from './AlphaFeedbackModal';

export interface HandHistoryViewProps {
  onOpenInAnalysetafel: (record: HandHistoryRecord) => void;
  onOpenInHandwerkplaats: (record: HandHistoryRecord) => void;
  onSpeelOpnieuwAanTafel?: (record: HandHistoryRecord) => void;
  recordsOverride?: readonly HandHistoryRecord[];
  initialFilter?: 'alles' | 'debug';
  initieelOpenKeuzeMenuId?: string;
  initieelNotitieVereistVoorAlphaId?: string;
  initieelAlphaFeedbackRecordId?: string;
  onVerstuurAlphaFeedback?: (payload: AlphaFeedbackSpelPayload) => void;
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
  onSpeelOpnieuwAanTafel,
  recordsOverride,
  initialFilter = 'alles',
  initieelOpenKeuzeMenuId,
  initieelNotitieVereistVoorAlphaId,
  initieelAlphaFeedbackRecordId,
  onVerstuurAlphaFeedback,
}: HandHistoryViewProps): ReactElement {
  const { t, taal } = useTranslation();
  const persistedRecords = usePersistentHandHistory();
  const records = recordsOverride ?? persistedRecords;
  const [devBiddingTraceEnabled] = useDevBiddingTraceEnabled();

  const [filterModus, setFilterModus] = useState<'alles' | 'debug'>(initialFilter);
  const [gekopieerdId, setGekopieerdId] = useState<string | null>(null);
  const [bewerkNotitieId, setBewerkNotitieId] = useState<string | null>(
    initieelNotitieVereistVoorAlphaId ?? null
  );
  const [notitieVoorAlphaFeedbackId, setNotitieVoorAlphaFeedbackId] = useState<string | null>(
    initieelNotitieVereistVoorAlphaId ?? null
  );
  const [notitieInvoer, setNotitieInvoer] = useState<string>(() => {
    if (!initieelNotitieVereistVoorAlphaId) return '';
    const match = records.find((r) => r.id === initieelNotitieVereistVoorAlphaId);
    return match?.notitie ?? '';
  });
  const [bevestigWissen, setBevestigWissen] = useState<boolean>(false);
  const [kopieerFoutId, setKopieerFoutId] = useState<string | null>(null);
  const [openKeuzeMenuId, setOpenKeuzeMenuId] = useState<string | null>(
    initieelOpenKeuzeMenuId ?? null
  );
  const [alphaFeedbackPayload, setAlphaFeedbackPayload] =
    useState<AlphaFeedbackSpelPayload | null>(() => {
      if (!initieelAlphaFeedbackRecordId) return null;
      const target = records.find((r) => r.id === initieelAlphaFeedbackRecordId);
      if (!target) return null;
      const controle = bepaalAlphaFeedbackActieVoorRecord(target, { taal });
      if (!controle.toegestaan) return null;
      return {
        record: target,
        notitie: controle.notitie,
        pbn: controle.pbn,
        categorie: controle.categorie,
        omschrijving: controle.omschrijving,
      };
    });
  const [alphaFeedbackStatusBoardNr, setAlphaFeedbackStatusBoardNr] = useState<number | null>(
    null
  );

  const openMenuContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!openKeuzeMenuId) return;
    const handleOutsideMouseDown = (event: MouseEvent) => {
      if (
        openMenuContainerRef.current &&
        event.target instanceof Node &&
        !openMenuContainerRef.current.contains(event.target)
      ) {
        setOpenKeuzeMenuId(null);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenKeuzeMenuId(null);
      }
    };
    document.addEventListener('mousedown', handleOutsideMouseDown);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideMouseDown);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [openKeuzeMenuId]);

  const aantalGemarkeerd = useMemo(
    () =>
      records.filter((r) => Boolean(r.gemarkeerdVoorDebug) || Boolean(r.notitie?.trim()))
        .length,
    [records]
  );

  const gefilterdeRecords = useMemo(() => {
    if (filterModus === 'debug') {
      return records.filter(
        (r) => Boolean(r.gemarkeerdVoorDebug) || Boolean(r.notitie?.trim())
      );
    }
    return records;
  }, [records, filterModus]);

  const handleStartBewerkNotitie = (rec: HandHistoryRecord) => {
    setBewerkNotitieId(rec.id);
    setNotitieVoorAlphaFeedbackId(null);
    setNotitieInvoer(rec.notitie ?? '');
    setOpenKeuzeMenuId(null);
  };

  const handleOpslaanNotitie = (id: string) => {
    updateHandHistoryNote(id, notitieInvoer);
    setBewerkNotitieId(null);
    setNotitieVoorAlphaFeedbackId(null);
    setNotitieInvoer('');
  };

  const openAlphaFeedbackVoorPayload = (payload: AlphaFeedbackSpelPayload) => {
    setAlphaFeedbackPayload(payload);
    setAlphaFeedbackStatusBoardNr(payload.record.boardNumber);
    onVerstuurAlphaFeedback?.(payload);
  };

  const handleStartAlphaFeedback = (rec: HandHistoryRecord) => {
    setOpenKeuzeMenuId(null);
    const controle = bepaalAlphaFeedbackActieVoorRecord(rec, { taal });
    if (!controle.toegestaan) {
      setBewerkNotitieId(rec.id);
      setNotitieVoorAlphaFeedbackId(rec.id);
      setNotitieInvoer(rec.notitie ?? '');
      return;
    }
    setBewerkNotitieId(null);
    setNotitieVoorAlphaFeedbackId(null);
    openAlphaFeedbackVoorPayload({
      record: rec,
      notitie: controle.notitie,
      pbn: controle.pbn,
      categorie: controle.categorie,
      omschrijving: controle.omschrijving,
    });
  };

  const handleOpslaanEnVerstuurAlphaFeedback = (rec: HandHistoryRecord) => {
    const controle = bepaalAlphaFeedbackActieVoorRecord(rec, {
      notitieOverride: notitieInvoer,
      taal,
    });
    if (!controle.toegestaan) {
      setBewerkNotitieId(rec.id);
      setNotitieVoorAlphaFeedbackId(rec.id);
      return;
    }
    updateHandHistoryNote(rec.id, notitieInvoer);
    const bijgewerktRecord: HandHistoryRecord = {
      ...rec,
      notitie: notitieInvoer,
      gemarkeerdVoorDebug: true,
    };
    setBewerkNotitieId(null);
    setNotitieVoorAlphaFeedbackId(null);
    setNotitieInvoer('');
    openAlphaFeedbackVoorPayload({
      record: bijgewerktRecord,
      notitie: controle.notitie,
      pbn: controle.pbn,
      categorie: controle.categorie,
      omschrijving: controle.omschrijving,
    });
  };

  const handleKopieerRapport = async (rec: HandHistoryRecord) => {
    setOpenKeuzeMenuId(null);
    const rapport = formatHandHistoryDebugReport(rec, {
      includeBiddingTrace: devBiddingTraceEnabled,
      taal,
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
    <div data-testid="hand-history-view" className="space-y-3">
      {/* Compacte Header & Filterbalk */}
      <div className="px-4 py-3 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-2.5">
        <div className="space-y-0.5 min-w-0">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-800 dark:text-emerald-400 uppercase tracking-wider">
            <History className="w-3.5 h-3.5 shrink-0" />
            <span>{t('spelgeschiedenis.badge')}</span>
          </div>
          <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-snug">
            {t('spelgeschiedenis.titel', { count: records.length })}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t('spelgeschiedenis.subtitel')}
          </p>
          <p
            data-testid="hand-history-opslag-toelichting"
            className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums"
          >
            {t('spelgeschiedenis.opslagLimietToelichting')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {/* Filter knoppen */}
          <div className="inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-0.5">
            <button
              type="button"
              data-testid="history-filter-alles"
              onClick={() => setFilterModus('alles')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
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
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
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
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-rose-700 dark:text-rose-300 bg-rose-50/70 dark:bg-rose-950/30 hover:bg-rose-100/80 dark:hover:bg-rose-900/50 border border-rose-200/80 dark:border-rose-800/80 rounded-xl transition-colors cursor-pointer"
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
                className="px-2 py-0.5 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-lg cursor-pointer"
              >
                {t('spelgeschiedenis.jaWis')}
              </button>
              <button
                type="button"
                onClick={() => setBevestigWissen(false)}
                className="px-2 py-0.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 cursor-pointer"
              >
                {t('spelgeschiedenis.annuleer')}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Vaste-hoogte statusregel voor Alpha feedback (Zero Layout Shift) */}
      <div
        data-testid="history-alpha-feedback-status"
        aria-live="polite"
        className={`min-h-[18px] px-1 text-xs font-semibold transition-opacity ${
          alphaFeedbackStatusBoardNr === null
            ? 'opacity-0 pointer-events-none select-none'
            : 'opacity-100 text-emerald-700 dark:text-emerald-400'
        }`}
      >
        {alphaFeedbackStatusBoardNr !== null
          ? t('spelgeschiedenis.alphaFeedbackVoorbereid', { nr: alphaFeedbackStatusBoardNr })
          : ''}
      </div>

      {/* Lege staat */}
      {gefilterdeRecords.length === 0 ? (
        <div
          data-testid="history-empty-state"
          className="p-6 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 space-y-1.5"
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
        <div className="space-y-1.5">
          {gefilterdeRecords.map((rec) => {
            const isDebug = Boolean(rec.gemarkeerdVoorDebug) || Boolean(rec.notitie?.trim());
            const resultaatTekst = formatCompactContractResult(rec, taal);
            const isKeuzeMenuOpen = openKeuzeMenuId === rec.id;
            const vereistNotitieVoorAlpha = notitieVoorAlphaFeedbackId === rec.id;

            return (
              <div
                key={rec.id}
                data-testid={`history-row-${rec.id}`}
                className={`px-3 py-2 bg-white dark:bg-slate-900 rounded-xl border transition-colors space-y-1.5 ${
                  isDebug
                    ? 'border-amber-200/90 dark:border-amber-800/70 bg-amber-50/25 dark:bg-amber-950/10'
                    : 'border-slate-200/90 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                {/* Compacte hoofdregel */}
                <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs min-w-0">
                    <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                      {formatDatumKort(rec.timestamp)}
                    </span>
                    <span className="px-1.5 py-0.5 rounded-md text-[11px] font-medium bg-slate-100/90 dark:bg-slate-800 text-slate-700 dark:text-slate-200 tabular-nums shrink-0">
                      {(() => {
                        const modusStr = rec.modus as string;
                        if (modusStr === 'Vrij spel')
                          return t('spelgeschiedenis.modusLabels.vrijSpel');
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
                    <span className="font-mono font-bold text-xs sm:text-sm text-slate-900 dark:text-slate-100 tabular-nums shrink-0">
                      {resultaatTekst}
                    </span>
                    {rec.uitkomstKaart && (
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                        {t('spelgeschiedenis.uitkomstLabel')}{' '}
                        <strong className="font-semibold text-slate-700 dark:text-slate-200">
                          {formatKaart(rec.uitkomstKaart, taal)}
                        </strong>
                      </span>
                    )}
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[260px]">
                      {t('spelgeschiedenis.systeemLabel')}{' '}
                      <strong className="font-medium text-slate-700 dark:text-slate-200">
                        {rec.systeemNZ.naam}
                      </strong>
                      {rec.systeemOW.id !== rec.systeemNZ.id ? ` / ${rec.systeemOW.naam}` : ''}
                    </span>
                    {rec.notitie && (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[11px] bg-amber-100/80 dark:bg-amber-900/50 text-amber-900 dark:text-amber-200 font-medium">
                        <Flag className="w-3 h-3 shrink-0" />
                        <span>{rec.notitie}</span>
                      </span>
                    )}
                  </div>

                  {/* Rustige, compacte 1-klik acties */}
                  <div className="flex flex-wrap items-center gap-1 shrink-0">
                    <button
                      type="button"
                      data-testid={`history-open-analysetafel-${rec.id}`}
                      onClick={() => onOpenInAnalysetafel(rec)}
                      title={t('spelgeschiedenis.openInAnalysetafel')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-white bg-emerald-700/95 hover:bg-emerald-700 rounded-lg transition-colors cursor-pointer"
                    >
                      <Layers className="w-3.5 h-3.5 shrink-0" />
                      <span>{t('spelgeschiedenis.openInAnalysetafel')}</span>
                    </button>

                    {onSpeelOpnieuwAanTafel && (
                      <button
                        type="button"
                        data-testid={`history-speel-opnieuw-${rec.id}`}
                        onClick={() => onSpeelOpnieuwAanTafel(rec)}
                        title={t('spelgeschiedenis.speelOpnieuw')}
                        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors cursor-pointer"
                      >
                        <PlayCircle className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                        <span>{t('spelgeschiedenis.speelOpnieuw')}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      data-testid={`history-open-handwerkplaats-${rec.id}`}
                      onClick={() => onOpenInHandwerkplaats(rec)}
                      title={t('spelgeschiedenis.openInHandwerkplaats')}
                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors cursor-pointer"
                    >
                      <Sliders className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                      <span>{t('spelgeschiedenis.openInHandwerkplaats')}</span>
                    </button>

                    <button
                      type="button"
                      data-testid={`history-note-btn-${rec.id}`}
                      onClick={() => handleStartBewerkNotitie(rec)}
                      title={t('spelgeschiedenis.notitieTitle')}
                      aria-label={t('spelgeschiedenis.notitieTitle')}
                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-lg border border-slate-200/80 dark:border-slate-700/80 bg-transparent text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      <MessageSquarePlus className="w-3.5 h-3.5 shrink-0" />
                      <span>{t('spelgeschiedenis.notitieKnop')}</span>
                    </button>

                    <button
                      type="button"
                      data-testid={`history-flag-btn-${rec.id}`}
                      onClick={() => toggleHandHistoryDebugMarkering(rec.id)}
                      aria-pressed={isDebug}
                      aria-label={
                        isDebug
                          ? t('spelgeschiedenis.debugVlagVerwijderen')
                          : t('spelgeschiedenis.debugVlagToevoegen')
                      }
                      title={
                        isDebug
                          ? t('spelgeschiedenis.debugVlagVerwijderen')
                          : t('spelgeschiedenis.debugVlagToevoegen')
                      }
                      className={`inline-flex items-center justify-center p-1.5 text-[11px] font-medium rounded-lg border transition-colors cursor-pointer ${
                        isDebug
                          ? 'bg-amber-50 dark:bg-amber-900/40 border-amber-300/90 dark:border-amber-700 text-amber-800 dark:text-amber-200'
                          : 'bg-transparent border-slate-200/80 dark:border-slate-700/80 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700'
                      }`}
                    >
                      <Flag className="w-3.5 h-3.5" />
                    </button>

                    {/* Rustige subtiele keuzeknop: Kopieer Debug-Rapport / Verstuur via Alpha feedback */}
                    <div
                      ref={isKeuzeMenuOpen ? openMenuContainerRef : null}
                      className="relative inline-flex items-stretch rounded-lg"
                    >
                      <button
                        type="button"
                        data-testid={`history-copy-debug-${rec.id}`}
                        title={t('spelgeschiedenis.kopieerDebugRapport')}
                        aria-label={t('spelgeschiedenis.kopieerDebugRapport')}
                        onClick={() => {
                          void handleKopieerRapport(rec);
                        }}
                        className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-l-lg border transition-colors cursor-pointer ${
                          gekopieerdId === rec.id
                            ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-300'
                            : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200/90 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/80 hover:text-slate-800 dark:hover:text-slate-100'
                        }`}
                      >
                        {gekopieerdId === rec.id ? (
                          <>
                            <Check className="w-3.5 h-3.5 shrink-0" />
                            <span>{t('spelgeschiedenis.gekopieerd')}</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5 shrink-0 text-slate-500 dark:text-slate-400" />
                            <span>{t('spelgeschiedenis.kopieerDebugRapport')}</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        data-testid={`history-debug-keuze-toggle-${rec.id}`}
                        aria-haspopup="menu"
                        aria-expanded={isKeuzeMenuOpen}
                        aria-label={t('spelgeschiedenis.debugKeuzeMenuLabel')}
                        title={t('spelgeschiedenis.debugKeuzeMenuLabel')}
                        onClick={() =>
                          setOpenKeuzeMenuId((prev) => (prev === rec.id ? null : rec.id))
                        }
                        className={`inline-flex items-center justify-center px-1.5 py-1 text-[11px] font-medium rounded-r-lg border-y border-r transition-colors cursor-pointer ${
                          gekopieerdId === rec.id
                            ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-300'
                            : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200/90 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700/80 hover:text-slate-800 dark:hover:text-slate-100'
                        }`}
                      >
                        <ChevronDown className="w-3.5 h-3.5" />
                      </button>

                      {isKeuzeMenuOpen && (
                        <div
                          role="menu"
                          data-testid={`history-debug-keuze-menu-${rec.id}`}
                          className="absolute right-0 top-full mt-1 z-30 min-w-[235px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg py-1"
                        >
                          <button
                            type="button"
                            role="menuitem"
                            data-testid={`history-menu-copy-debug-${rec.id}`}
                            onClick={() => {
                              void handleKopieerRapport(rec);
                            }}
                            className="w-full flex items-center gap-2 px-3 py-2 text-left text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                            <span>{t('spelgeschiedenis.kopieerDebugRapport')}</span>
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            data-testid={`history-menu-alpha-feedback-${rec.id}`}
                            onClick={() => handleStartAlphaFeedback(rec)}
                            className="w-full flex items-center gap-2 px-3 py-2 text-left text-xs font-semibold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 cursor-pointer"
                          >
                            <Mail className="w-3.5 h-3.5 shrink-0" />
                            <span>{t('spelgeschiedenis.verstuurViaAlphaFeedback')}</span>
                          </button>
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      data-testid={`history-delete-btn-${rec.id}`}
                      onClick={() => deleteHandHistoryRecord(rec.id)}
                      title={t('spelgeschiedenis.verwijderSpelTitle')}
                      aria-label={t('spelgeschiedenis.verwijderSpelTitle')}
                      className="inline-flex items-center justify-center p-1.5 text-[11px] text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Inline notitie editor */}
                {bewerkNotitieId === rec.id && (
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
                    {vereistNotitieVoorAlpha && (
                      <p
                        data-testid={`history-note-alpha-required-${rec.id}`}
                        className="text-xs font-semibold text-amber-800 dark:text-amber-300"
                      >
                        {t('spelgeschiedenis.alphaFeedbackNotitieVereist')}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        data-testid={`history-note-input-${rec.id}`}
                        value={notitieInvoer}
                        onChange={(e) => setNotitieInvoer(e.target.value)}
                        placeholder={t('spelgeschiedenis.notitiePlaceholder')}
                        className="flex-1 min-w-[220px] px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                      {vereistNotitieVoorAlpha ? (
                        <button
                          type="button"
                          data-testid={`history-note-save-and-feedback-${rec.id}`}
                          onClick={() => handleOpslaanEnVerstuurAlphaFeedback(rec)}
                          disabled={notitieInvoer.trim().length === 0}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg cursor-pointer"
                        >
                          <Mail className="w-3.5 h-3.5" />
                          <span>{t('spelgeschiedenis.opslaanEnVerstuurAlphaFeedback')}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          data-testid={`history-note-save-${rec.id}`}
                          onClick={() => handleOpslaanNotitie(rec.id)}
                          className="px-3 py-1.5 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
                        >
                          {t('spelgeschiedenis.opslaan')}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setBewerkNotitieId(null);
                          setNotitieVoorAlphaFeedbackId(null);
                        }}
                        className="px-3 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 cursor-pointer"
                      >
                        {t('spelgeschiedenis.annuleer')}
                      </button>
                    </div>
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
                        taal,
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

      {/* Alpha feedback modal vooringevuld met PBN + { notitie } */}
      {alphaFeedbackPayload && (
        <AlphaFeedbackModal
          isOpen={true}
          onClose={() => setAlphaFeedbackPayload(null)}
          initieleCategorie={alphaFeedbackPayload.categorie}
          initieleOmschrijving={alphaFeedbackPayload.omschrijving}
          onVerstuurd={() => {
            setAlphaFeedbackStatusBoardNr(alphaFeedbackPayload.record.boardNumber);
          }}
        />
      )}
    </div>
  );
}
