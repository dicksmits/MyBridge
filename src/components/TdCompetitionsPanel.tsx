import { useState, type ReactElement } from 'react';
import { Trophy } from 'lucide-react';
import { useTranslation } from '../i18n';
import {
  OnlineTournamentApiError,
  addTournamentToCompetition,
  createOnlineCompetition,
  fetchOnlineCompetitionDetail,
  formatOnlineTournamentApiError,
  type OnlineCompetitionDetail,
  type OnlineTournamentClientOptions,
} from '../network/onlineTournamentClient';

export interface TdCompetitionsPanelProps {
  workerUrl: string;
  tdToken: string;
  tdAuthToken?: string;
  fetchImpl?: typeof fetch;
  initialDetail?: OnlineCompetitionDetail | null;
}

export function TdCompetitionsPanel({
  workerUrl,
  tdToken,
  tdAuthToken,
  fetchImpl,
  initialDetail = null,
}: TdCompetitionsPanelProps): ReactElement {
  const { t, taal } = useTranslation();

  const [newName, setNewName] = useState<string>('');
  const [compIdInput, setCompIdInput] = useState<string>(initialDetail?.competition.id ?? '');
  const [attachTournamentId, setAttachTournamentId] = useState<string>('');
  const [detail, setDetail] = useState<OnlineCompetitionDetail | null>(initialDetail);
  const [isBusy, setIsBusy] = useState<boolean>(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const clientOpts: OnlineTournamentClientOptions = {
    workerUrl,
    ...(tdAuthToken ? { tdAuthToken } : {}),
    ...(fetchImpl ? { fetchImpl } : {}),
  };

  const formatErr = (err: unknown): string => {
    if (err instanceof OnlineTournamentApiError) {
      return formatOnlineTournamentApiError(err, taal);
    }
    return err instanceof Error ? err.message : String(err);
  };

  const handleLoad = async (targetId: string): Promise<void> => {
    const cleanId = targetId.trim();
    if (!cleanId) return;
    setIsBusy(true);
    setError(null);
    setNotice(null);
    try {
      const loaded = await fetchOnlineCompetitionDetail(cleanId, clientOpts);
      setDetail(loaded);
      setCompIdInput(loaded.competition.id);
    } catch (err) {
      setError(formatErr(err));
    } finally {
      setIsBusy(false);
    }
  };

  const handleCreate = async (): Promise<void> => {
    const cleanName = newName.trim();
    if (!cleanName) return;
    setIsBusy(true);
    setError(null);
    setNotice(null);
    try {
      const created = await createOnlineCompetition(cleanName, tdToken, clientOpts);
      setNewName('');
      setCompIdInput(created.id);
      const loaded = await fetchOnlineCompetitionDetail(created.id, clientOpts);
      setDetail(loaded);
    } catch (err) {
      setError(formatErr(err));
    } finally {
      setIsBusy(false);
    }
  };

  const handleAttach = async (): Promise<void> => {
    const cid = (detail?.competition.id || compIdInput).trim();
    const tid = attachTournamentId.trim();
    if (!cid || !tid) return;
    setIsBusy(true);
    setError(null);
    setNotice(null);
    try {
      await addTournamentToCompetition(cid, tid, tdToken, clientOpts);
      setAttachTournamentId('');
      const loaded = await fetchOnlineCompetitionDetail(cid, clientOpts);
      setDetail(loaded);
      setNotice(t('onlineTournaments.tdCompetitiesZittingGekoppeldMelding'));
    } catch (err) {
      setError(formatErr(err));
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <details
      data-testid="td-competitions-panel"
      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 shadow-sm"
    >
      <summary className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-800 dark:text-slate-100 cursor-pointer select-none">
        <span className="inline-flex items-center gap-1.5">
          <Trophy className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
          <span>{t('onlineTournaments.tdCompetitiesTitel')}</span>
        </span>
        {detail && (
          <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400 tabular-nums">
            {detail.competition.name} ·{' '}
            {t('onlineTournaments.tdCompetitiesZittingenAantal').replace(
              '{count}',
              String(detail.tournamentCount)
            )}
          </span>
        )}
      </summary>

      <div className="mt-3 space-y-3 text-xs">
        <p className="text-[11px] text-slate-600 dark:text-slate-400">
          {t('onlineTournaments.tdCompetitiesUitleg')}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div className="flex gap-1.5">
            <input
              type="text"
              data-testid="td-comp-panel-new-name"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={t('onlineTournaments.competitieNieuwPlaceholder')}
              className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
            <button
              type="button"
              disabled={isBusy || !newName.trim()}
              onClick={() => void handleCreate()}
              className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-semibold cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              {t('onlineTournaments.competitieAanmakenKnop')}
            </button>
          </div>
          <div className="flex gap-1.5">
            <input
              type="text"
              data-testid="td-comp-panel-id-input"
              value={compIdInput}
              onChange={(e) => setCompIdInput(e.target.value)}
              placeholder={t('onlineTournaments.competitieBestaandPlaceholder')}
              className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
            />
            <button
              type="button"
              disabled={isBusy || !compIdInput.trim()}
              onClick={() => void handleLoad(compIdInput)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 font-semibold cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              {t('onlineTournaments.competitieLadenKnop')}
            </button>
          </div>
        </div>

        {detail && (
          <div className="flex flex-wrap gap-1.5 items-center">
            <input
              type="text"
              data-testid="td-comp-panel-attach-input"
              value={attachTournamentId}
              onChange={(e) => setAttachTournamentId(e.target.value)}
              placeholder={t('onlineTournaments.tdCompetitiesKoppelZittingPlaceholder')}
              className="flex-1 min-w-[200px] px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
            />
            <button
              type="button"
              disabled={isBusy || !attachTournamentId.trim()}
              onClick={() => void handleAttach()}
              className="px-3 py-1.5 rounded-lg border border-emerald-700 text-emerald-800 dark:text-emerald-200 font-semibold cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              {t('onlineTournaments.competitieToevoegenKnop')}
            </button>
          </div>
        )}

        {error && (
          <div className="px-2.5 py-1.5 rounded border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 text-red-900 dark:text-red-200 text-[11px]">
            {error}
          </div>
        )}
        {notice && (
          <div className="px-2.5 py-1.5 rounded border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 text-[11px]">
            {notice}
          </div>
        )}

        {detail &&
          (detail.standings.length === 0 ? (
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {t('onlineTournaments.tdCompetitiesGeenStandMelding')}
            </p>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <table
                data-testid="td-competition-standings-table"
                className="w-full text-left border-collapse tabular-nums text-xs"
              >
                <thead className="bg-slate-50 dark:bg-slate-800/70 text-[11px] text-slate-600 dark:text-slate-300">
                  <tr>
                    <th className="px-3 py-1.5 font-semibold w-12">#</th>
                    <th className="px-3 py-1.5 font-semibold">{t('onlineTournaments.kolomPaar')}</th>
                    <th className="px-3 py-1.5 font-semibold text-center w-24">
                      {t('onlineTournaments.tdCompetitiesOpkomstKolom')}
                    </th>
                    <th className="px-3 py-1.5 font-semibold text-right w-24">
                      {detail.scoringFormat === 'IMP'
                        ? 'IMP'
                        : t('onlineTournaments.tdCompetitiesGemiddeldKolom')}
                    </th>
                    <th className="px-3 py-1.5 font-semibold text-right w-20">Score</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {detail.standings.map((row) => (
                    <tr key={row.pairId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-3 py-1.5 font-mono font-bold text-slate-500 dark:text-slate-400">
                        #{row.rank}
                      </td>
                      <td className="px-3 py-1.5 font-semibold text-slate-900 dark:text-slate-100">
                        {row.pairLabel}
                      </td>
                      <td className="px-3 py-1.5 font-mono text-center text-slate-600 dark:text-slate-300">
                        {row.tournamentsPlayed}/{Math.max(detail.tournamentCount, row.tournamentsPlayed)}
                      </td>
                      <td className="px-3 py-1.5 font-mono font-bold text-right text-emerald-800 dark:text-emerald-300">
                        {detail.scoringFormat === 'IMP'
                          ? row.impTotal !== undefined
                            ? `${row.impTotal > 0 ? '+' : ''}${row.impTotal}`
                            : '—'
                          : row.averagePercentage !== undefined
                            ? `${row.averagePercentage}%`
                            : '—'}
                      </td>
                      <td className="px-3 py-1.5 font-mono text-right text-slate-700 dark:text-slate-300">
                        {row.totalScore !== undefined ? row.totalScore : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
      </div>
    </details>
  );
}
