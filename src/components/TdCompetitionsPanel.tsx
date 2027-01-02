import { useState, type ReactElement } from 'react';
import { Plus, Trash2, Trophy } from 'lucide-react';
import { useTranslation } from '../i18n';
import {
  OnlineTournamentApiError,
  addTournamentToCompetition,
  createOnlineCompetition,
  fetchOnlineCompetitionDetail,
  formatOnlineTournamentApiError,
  getOnlineTournamentErrorKey,
  updateOnlineCompetitionRules,
  type OnlineCompetitionDetail,
  type OnlineCompetitionTeam,
  type OnlineTournamentClientOptions,
} from '../network/onlineTournamentClient';
import { loadTdAddressBook } from '../storage/tdAddressBook';

export interface TdCompetitionsPanelProps {
  workerUrl: string;
  tdToken: string;
  tdAuthToken?: string;
  fetchImpl?: typeof fetch;
  initialDetail?: OnlineCompetitionDetail | null;
}

export function formatCompetitionApiError(
  err: unknown,
  translate: (key: string) => string
): string {
  if (err instanceof OnlineTournamentApiError) {
    const key = getOnlineTournamentErrorKey(err.code);
    const base = translate(`onlineTournaments.${key}`);
    if (key === 'errorGeneric' || err.status === 400) {
      return formatOnlineTournamentApiError(err, base);
    }
    return base;
  }
  if (err instanceof Error && err.message) return err.message;
  return translate('onlineTournaments.errorGeneric');
}

export function TdCompetitionsPanel({
  workerUrl,
  tdToken,
  tdAuthToken,
  fetchImpl,
  initialDetail = null,
}: TdCompetitionsPanelProps): ReactElement {
  const { t } = useTranslation();

  const [newName, setNewName] = useState<string>('');
  const [newScoringFormat, setNewScoringFormat] = useState<'MP' | 'IMP'>('MP');
  const [compIdInput, setCompIdInput] = useState<string>(initialDetail?.competition.id ?? '');
  const [attachTournamentId, setAttachTournamentId] = useState<string>('');
  const [minSessions, setMinSessions] = useState<string>(
    initialDetail?.competition.minSessionsForRanking !== undefined
      ? String(initialDetail.competition.minSessionsForRanking)
      : ''
  );
  const [missedPct, setMissedPct] = useState<string>(
    initialDetail?.competition.missedSessionPercentage !== undefined
      ? String(initialDetail.competition.missedSessionPercentage)
      : ''
  );
  const [teams, setTeams] = useState<OnlineCompetitionTeam[]>(
    initialDetail?.competition.teams ?? []
  );
  const [detail, setDetail] = useState<OnlineCompetitionDetail | null>(initialDetail);
  const [isBusy, setIsBusy] = useState<boolean>(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const clientOpts: OnlineTournamentClientOptions = {
    workerUrl,
    ...(tdAuthToken ? { tdAuthToken } : {}),
    ...(fetchImpl ? { fetchImpl } : {}),
  };

  const formatErr = (err: unknown): string =>
    formatCompetitionApiError(err, (key) => t(key as Parameters<typeof t>[0]));

  const syncFormFromDetail = (loaded: OnlineCompetitionDetail): void => {
    setDetail(loaded);
    setCompIdInput(loaded.competition.id);
    setMinSessions(
      loaded.competition.minSessionsForRanking !== undefined
        ? String(loaded.competition.minSessionsForRanking)
        : ''
    );
    setMissedPct(
      loaded.competition.missedSessionPercentage !== undefined
        ? String(loaded.competition.missedSessionPercentage)
        : ''
    );
    setTeams(loaded.competition.teams ?? []);
  };

  const parseRuleValues = (): {
    minSessionsForRanking: number | null;
    missedSessionPercentage: number | null;
  } => {
    const minVal = minSessions.trim() ? Number.parseInt(minSessions.trim(), 10) : null;
    const pctVal = missedPct.trim() ? Number.parseFloat(missedPct.trim().replace(',', '.')) : null;
    return {
      minSessionsForRanking: minVal !== null && Number.isFinite(minVal) && minVal >= 1 ? minVal : null,
      missedSessionPercentage:
        pctVal !== null && Number.isFinite(pctVal) && pctVal >= 0 && pctVal <= 100 ? pctVal : null,
    };
  };

  const handleLoad = async (targetId: string): Promise<void> => {
    const cleanId = targetId.trim();
    if (!cleanId) return;
    setIsBusy(true);
    setError(null);
    setNotice(null);
    try {
      const loaded = await fetchOnlineCompetitionDetail(cleanId, clientOpts);
      syncFormFromDetail(loaded);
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
      const parsedRules = parseRuleValues();
      const created = await createOnlineCompetition(cleanName, tdToken, clientOpts, {
        scoringFormat: newScoringFormat,
        ...(parsedRules.minSessionsForRanking !== null
          ? { minSessionsForRanking: parsedRules.minSessionsForRanking }
          : {}),
        ...(parsedRules.missedSessionPercentage !== null
          ? { missedSessionPercentage: parsedRules.missedSessionPercentage }
          : {}),
        ...(teams.length > 0 ? { teams } : {}),
      });
      setNewName('');
      const loaded = await fetchOnlineCompetitionDetail(created.id, clientOpts);
      syncFormFromDetail(loaded);
    } catch (err) {
      setError(formatErr(err));
    } finally {
      setIsBusy(false);
    }
  };

  const handleSaveRules = async (): Promise<void> => {
    const cid = (detail?.competition.id || compIdInput).trim();
    if (!cid) return;
    setIsBusy(true);
    setError(null);
    setNotice(null);
    try {
      const parsedRules = parseRuleValues();
      await updateOnlineCompetitionRules(
        cid,
        {
          minSessionsForRanking: parsedRules.minSessionsForRanking,
          missedSessionPercentage: parsedRules.missedSessionPercentage,
          teams: teams.length > 0 ? teams : null,
        },
        tdToken,
        clientOpts
      );
      const loaded = await fetchOnlineCompetitionDetail(cid, clientOpts);
      syncFormFromDetail(loaded);
      setNotice(t('onlineTournaments.tdCompetitiesRegelsOpgeslagenMelding'));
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
      syncFormFromDetail(loaded);
      setNotice(t('onlineTournaments.tdCompetitiesZittingGekoppeldMelding'));
    } catch (err) {
      setError(formatErr(err));
    } finally {
      setIsBusy(false);
    }
  };

  const addressBookTrios = loadTdAddressBook().pairs.filter(
    (pair) => !pair.archived && Boolean(pair.player3Name?.trim())
  );

  const handleAddTrioFromBook = (pairId: string): void => {
    const found = addressBookTrios.find((p) => (p.id ?? p.player1Name) === pairId);
    if (!found) return;
    const members = [found.player1Name, found.player2Name, found.player3Name]
      .filter((n): n is string => Boolean(n && n.trim()))
      .map((n) => n.trim());
    if (members.length < 2) return;
    const id = found.id ?? `team-${Date.now()}`;
    if (teams.some((tm) => tm.id === id)) return;
    setTeams((prev) => [...prev, { id, label: members.join(' / '), members }]);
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
        <details
          data-testid="td-competitions-help"
          className="rounded-lg border border-sky-200 dark:border-sky-800 bg-sky-50/60 dark:bg-sky-950/30 px-2.5 py-1.5 text-[11px] text-sky-950 dark:text-sky-100"
        >
          <summary className="font-semibold cursor-pointer select-none">
            ? {t('onlineTournaments.helpCompetitiesTitel')}
          </summary>
          <p className="mt-1 leading-relaxed">{t('onlineTournaments.helpCompetitiesTekst')}</p>
        </details>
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
            <select
              data-testid="td-comp-panel-format-select"
              value={newScoringFormat}
              onChange={(e) => setNewScoringFormat(e.target.value === 'IMP' ? 'IMP' : 'MP')}
              aria-label="Scoring format"
              className="px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-semibold"
            >
              <option value="MP">MP</option>
              <option value="IMP">IMP</option>
            </select>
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

        {/* Regels voor eindstand & afwezigheid */}
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2 items-end">
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              {t('onlineTournaments.tdCompetitiesMinZittingenLabel')}
            </span>
            <input
              type="number"
              min={1}
              data-testid="td-comp-min-sessions-input"
              value={minSessions}
              onChange={(e) => setMinSessions(e.target.value)}
              className="w-full px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 tabular-nums"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              {t('onlineTournaments.tdCompetitiesAfwezigPctLabel')}
            </span>
            <input
              type="number"
              min={0}
              max={100}
              step="0.5"
              data-testid="td-comp-missed-pct-input"
              value={missedPct}
              onChange={(e) => setMissedPct(e.target.value)}
              className="w-full px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 tabular-nums"
            />
          </label>
          {detail && (
            <button
              type="button"
              data-testid="td-comp-save-rules-btn"
              disabled={isBusy}
              onClick={() => void handleSaveRules()}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-900 dark:bg-slate-200 dark:hover:bg-white dark:text-slate-900 text-white font-semibold cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              {t('onlineTournaments.tdCompetitiesRegelsOpslaanKnop')}
            </button>
          )}
        </div>

        {/* Driemanschappen / teams gekoppeld aan deze competitie */}
        <div
          data-testid="td-comp-teams-section"
          className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-2.5 space-y-2"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
              {t('onlineTournaments.tdCompetitiesTeamsTitel')}
            </span>
            {addressBookTrios.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {addressBookTrios.map((trio) => {
                  const trioKey = trio.id ?? trio.player1Name;
                  return (
                    <button
                      key={trioKey}
                      type="button"
                      onClick={() => handleAddTrioFromBook(trioKey)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-emerald-300 dark:border-emerald-800 bg-white dark:bg-slate-900 text-[11px] font-medium cursor-pointer"
                    >
                      <Plus className="w-3 h-3 text-emerald-700" aria-hidden="true" />
                      <span>
                        {[trio.player1Name, trio.player2Name, trio.player3Name]
                          .filter(Boolean)
                          .join(' / ')}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
          {teams.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {teams.map((tm) => (
                <span
                  key={tm.id}
                  className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-800 text-emerald-950 dark:text-emerald-100 text-[11px] font-semibold"
                >
                  <span>{tm.label}</span>
                  <button
                    type="button"
                    onClick={() => setTeams((prev) => prev.filter((item) => item.id !== tm.id))}
                    className="text-red-700 dark:text-red-300 cursor-pointer"
                    aria-label={t('onlineTournaments.tdAdresboekVerwijderenKnop')}
                  >
                    <Trash2 className="w-3 h-3" aria-hidden="true" />
                  </button>
                </span>
              ))}
            </div>
          )}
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
                  {detail.standings.map((row) => {
                    const isUnranked = row.qualified === false || row.rank === null;
                    return (
                      <tr
                        key={row.pairId}
                        className={`hover:bg-slate-50/70 dark:hover:bg-slate-800/40 ${
                          isUnranked ? 'opacity-70' : ''
                        }`}
                      >
                        <td className="px-3 py-1.5 font-mono font-bold text-slate-500 dark:text-slate-400">
                          {isUnranked ? '—' : `#${row.rank}`}
                        </td>
                        <td className="px-3 py-1.5 font-semibold text-slate-900 dark:text-slate-100">
                          <span>{row.pairLabel}</span>
                          {isUnranked && (
                            <span className="ml-2 px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-normal text-slate-600 dark:text-slate-300">
                              {t('onlineTournaments.tdCompetitiesBuitenMededingingLabel')}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-1.5 font-mono text-center text-slate-600 dark:text-slate-300">
                          {row.tournamentsPlayed}/
                          {Math.max(detail.tournamentCount, row.tournamentsPlayed)}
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
                    );
                  })}
                </tbody>
              </table>
            </div>
          ))}
      </div>
    </details>
  );
}
