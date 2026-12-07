import type { ReactElement } from 'react';
import { BookOpen, CalendarClock, Play } from 'lucide-react';
import {
  resolveSampleTournamentEntries,
  type SampleTournamentManifestEntry,
  type SampleTournamentType,
} from '../../engine/competition/sampleTournamentsLoader';
import { useTranslation } from '../../i18n';
import { isBridgePlusManifestEntry } from '../../engine/tournament/bridgePlusAttribution';
import { BridgePlusAttribution } from './BridgePlusAttribution';

export interface SampleTournamentsListProps {
  entries: readonly SampleTournamentManifestEntry[];
  isLoadingManifest?: boolean;
  loadingEntryId?: string | null;
  onSelectEntry: (entry: SampleTournamentManifestEntry) => void;
  filterType?: SampleTournamentType | 'all';
}

export function SampleTournamentsList({
  entries,
  isLoadingManifest = false,
  loadingEntryId = null,
  onSelectEntry,
  filterType = 'all',
}: SampleTournamentsListProps): ReactElement {
  const { taal, t } = useTranslation();

  const filteredRaw =
    filterType === 'all' ? entries : entries.filter((e) => e.type === filterType);

  const resolvedEntries = resolveSampleTournamentEntries(
    { version: 1, sets: [...filteredRaw] },
    taal
  );
  const hasBridgePlusEntries = filteredRaw.some((entry) => isBridgePlusManifestEntry(entry));

  return (
    <section
      data-testid="sample-tournaments-list"
      aria-label={t('toernooiSimulator.voorbeeldenSectieTitel')}
      className="text-left rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/80 dark:bg-slate-800/40 p-4 space-y-3"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-0.5 min-w-0">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <span>{t('toernooiSimulator.voorbeeldenSectieTitel')}</span>
            <span className="text-[11px] font-semibold tabular-nums px-1.5 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300">
              {resolvedEntries.length}
            </span>
          </h3>
          <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
            {t('toernooiSimulator.voorbeeldenSectieSubtitel')}
          </p>
        </div>
      </div>

      {isLoadingManifest && resolvedEntries.length === 0 ? (
        <div
          data-testid="sample-tournaments-loading"
          className="min-h-[96px] rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white/70 dark:bg-slate-900/50 flex items-center justify-center text-xs text-slate-600 dark:text-slate-300"
        >
          {t('toernooiSimulator.voorbeeldSetLaden')}
        </div>
      ) : resolvedEntries.length === 0 ? (
        <div
          data-testid="sample-tournaments-empty"
          className="min-h-[56px] rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white/70 dark:bg-slate-900/50 px-3 py-2 flex items-center justify-center text-xs text-slate-600 dark:text-slate-300"
        >
          {t('toernooiSimulator.manifestLeegHint')}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {resolvedEntries.map((item, idx) => {
            const rawEntry = filteredRaw[idx];
            const isClubSession = item.type === 'club_session';
            const isItemLoading = loadingEntryId === item.id;
            const isBusy = loadingEntryId !== null;

            return (
              <div
                key={item.id}
                data-testid={`sample-tournament-card-${item.id}`}
                className="min-h-[104px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-3 flex flex-col justify-between gap-2.5 shadow-2xs"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      data-testid={`sample-tournament-type-${item.id}`}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold border ${
                        isClubSession
                          ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                          : 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800'
                      }`}
                    >
                      {isClubSession ? (
                        <CalendarClock className="w-3 h-3 shrink-0" />
                      ) : (
                        <BookOpen className="w-3 h-3 shrink-0" />
                      )}
                      <span>
                        {isClubSession
                          ? t('toernooiSimulator.typeClubzitting')
                          : t('toernooiSimulator.typeToernooi')}
                      </span>
                    </span>

                    <span className="text-[10px] font-mono font-semibold uppercase px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 shrink-0">
                      {item.formaat}
                    </span>
                  </div>

                  <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 leading-snug">
                    {item.title}
                  </h4>

                  {item.description && (
                    <p className="text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed">
                      {item.description}
                    </p>
                  )}
                </div>

                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    data-testid={`sample-tournament-start-${item.id}`}
                    disabled={isBusy}
                    onClick={() => onSelectEntry(rawEntry)}
                    className="min-w-[136px] min-h-[30px] px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:cursor-not-allowed"
                  >
                    <Play className="w-3 h-3 shrink-0" />
                    <span>
                      {isItemLoading
                        ? t('toernooiSimulator.voorbeeldSetLaden')
                        : t('toernooiSimulator.openenEnStarten')}
                    </span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {hasBridgePlusEntries && <BridgePlusAttribution variant="overview" />}
    </section>
  );
}
