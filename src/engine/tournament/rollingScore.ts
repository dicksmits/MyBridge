import type { HistoricalBoard, HistoricalTournament } from './historicalTournament';
import { evaluateScoreAgainstFrequency } from './historicalTournament';
import { formatHandNaarPbn } from '../pbn';
import { haalSpelerPositieVoorBord, type SpelerLijn } from './multiplexClubRotation';
import { berekenMatchpoints, impVerschil } from '../tournament';

export type PlayerCompassSeat = 'N' | 'S' | 'E' | 'W';

export interface BoardPlayResult {
  boardNumber: number;
  scoreNs: number;
  scoreEw: number;
  matchpointPctNs: number;
  matchpointPctEw: number;
  impNs?: number;
  playerSeat?: PlayerCompassSeat;
  playedLine?: SpelerLijn;
  playerScore?: number;
  playerPct?: number;
  playerImp?: number;
  contract?: string;
  declarer?: 'N' | 'S' | 'E' | 'W';
  tricks?: number;
  playedAt?: string;
  rankSummary: string;
}

export interface RollingBoardScoreInput {
  boardNumber: number;
  playerScoreNs: number;
  fieldScoresNs: readonly number[];
  playerSeat?: PlayerCompassSeat;
  playedLine?: SpelerLijn;
  contract?: string;
  declarer?: 'N' | 'S' | 'E' | 'W';
  tricks?: number;
}

export interface RollingBoardEvaluatedRow {
  boardNumber: number;
  playerSeat: PlayerCompassSeat;
  playedLine: SpelerLijn;
  playerScoreNs: number;
  playerScore: number;
  matchpointPctNs: number;
  playerPct: number;
  impNs: number;
  playerImp: number;
  fieldCount: number;
  contract?: string;
  declarer?: 'N' | 'S' | 'E' | 'W';
  tricks?: number;
}

export interface RollingMatchpointStandSummary {
  boards: RollingBoardEvaluatedRow[];
  rollingPercentage: number;
  rollingImpTotal: number;
  rollingImpAverage: number;
}

export interface RollingTournamentStanding {
  tournamentId?: string;
  spelerPaarNummer?: number;
  totalBoards: number;
  playedBoardsCount: number;
  unplayedBoardsCount: number;
  rollingPercentage: number;
  totalMatchpointsPctSum: number;
  results: Record<number, BoardPlayResult>;
  performanceRating: string;
}

function normalizeZero(n: number): number {
  return n === 0 || Object.is(n, -0) ? 0 : n;
}

export function bepaalSpelerStoelVoorBord(
  result: Pick<BoardPlayResult, 'boardNumber' | 'playerSeat' | 'playedLine'>,
  spelerPaarNummer?: number
): PlayerCompassSeat {
  if (result.playerSeat) return result.playerSeat;
  if (result.playedLine) return result.playedLine === 'EW' ? 'W' : 'S';
  if (spelerPaarNummer !== undefined) {
    const pos = haalSpelerPositieVoorBord(spelerPaarNummer, result.boardNumber);
    return pos.lijn === 'EW' ? 'W' : 'S';
  }
  return 'S';
}

function bepaalResultaatLijn(
  result: Pick<BoardPlayResult, 'boardNumber' | 'playerSeat' | 'playedLine'>,
  spelerPaarNummer?: number
): SpelerLijn {
  if (result.playerSeat) {
    return result.playerSeat === 'E' || result.playerSeat === 'W' ? 'EW' : 'NS';
  }
  if (result.playedLine) return result.playedLine;
  if (spelerPaarNummer !== undefined) {
    return haalSpelerPositieVoorBord(spelerPaarNummer, result.boardNumber).lijn;
  }
  return 'NS';
}

/**
 * Berekent per spel de persoonlijke waarden (playerScore, playerPct, playerImp) op basis van playerSeat ('N' | 'S' | 'E' | 'W')
 * en het toernooigemiddelde over de persoonlijke playerPct-waarden per gespeeld spel (nooit achteraf 100 - gemiddelde(pctNZ)).
 * // Law 78A (Matchpoint Scoring) & Law 78B (International Matchpoint Scoring)
 */
export function berekenPersoonlijkeSpelWaarden(input: {
  scoreNs: number;
  pctNs: number;
  impNs?: number;
  playerSeat?: PlayerCompassSeat;
  playedLine?: SpelerLijn;
}): {
  playerSeat: PlayerCompassSeat;
  playedLine: SpelerLijn;
  isEW: boolean;
  playerScore: number;
  playerPct: number;
  playerImp: number;
} {
  const seat: PlayerCompassSeat =
    input.playerSeat ?? (input.playedLine === 'EW' ? 'W' : 'S');
  const isEW = seat === 'E' || seat === 'W';
  const playedLine: SpelerLijn = isEW ? 'EW' : 'NS';
  const playerScore = normalizeZero(isEW ? -input.scoreNs : input.scoreNs);
  const playerPct = isEW
    ? Number((100 - input.pctNs).toFixed(1))
    : Number(input.pctNs.toFixed(1));
  const rawImpNs = input.impNs ?? 0;
  const playerImp = normalizeZero(
    Number((isEW ? -rawImpNs : rawImpNs).toFixed(2))
  );
  return {
    playerSeat: seat,
    playedLine,
    isEW,
    playerScore,
    playerPct,
    playerImp,
  };
}

/**
 * Berekent de lopende en eindstand over een reeks borden met mogelijk wisselende windrichtingen per ronde.
 * // Law 78A (Matchpoint Scoring) & Law 78B (International Matchpoint Scoring)
 */
export function berekenRollingMatchpointStand(
  inputs: readonly RollingBoardScoreInput[]
): RollingMatchpointStandSummary {
  const boards: RollingBoardEvaluatedRow[] = inputs.map((item) => {
    const mpNs =
      item.fieldScoresNs.length > 0
        ? berekenMatchpoints([item.playerScoreNs, ...item.fieldScoresNs])[0]!
        : { percentage: 50.0 };
    const pctNs = Number(mpNs.percentage.toFixed(1));
    const fieldCount = item.fieldScoresNs.length;
    const rawImpNs =
      fieldCount > 0
        ? item.fieldScoresNs.reduce(
            (sum, refScore) => sum + impVerschil(item.playerScoreNs, refScore),
            0
          ) / fieldCount
        : 0;
    const impNs = normalizeZero(Number(rawImpNs.toFixed(2)));
    const pers = berekenPersoonlijkeSpelWaarden({
      scoreNs: item.playerScoreNs,
      pctNs,
      impNs,
      playerSeat: item.playerSeat,
      playedLine: item.playedLine,
    });

    return {
      boardNumber: item.boardNumber,
      playerSeat: pers.playerSeat,
      playedLine: pers.playedLine,
      playerScoreNs: item.playerScoreNs,
      playerScore: pers.playerScore,
      matchpointPctNs: pctNs,
      playerPct: pers.playerPct,
      impNs,
      playerImp: pers.playerImp,
      fieldCount,
      ...(item.contract ? { contract: item.contract } : {}),
      ...(item.declarer ? { declarer: item.declarer } : {}),
      ...(item.tricks !== undefined ? { tricks: item.tricks } : {}),
    };
  });

  const count = boards.length;
  const sumPlayerPct = boards.reduce((acc, b) => acc + b.playerPct, 0);
  const rollingPercentage =
    count > 0 ? Number((sumPlayerPct / count).toFixed(1)) : 50.0;
  const rollingImpTotal = normalizeZero(
    Number(boards.reduce((acc, b) => acc + b.playerImp, 0).toFixed(2))
  );
  const rollingImpAverage =
    count > 0
      ? normalizeZero(Number((rollingImpTotal / count).toFixed(2)))
      : 0;

  return {
    boards,
    rollingPercentage,
    rollingImpTotal,
    rollingImpAverage,
  };
}

function berekenMatchpointSomVoorStand(
  playedBoards: readonly BoardPlayResult[],
  spelerPaarNummer?: number
): number {
  return playedBoards.reduce((acc, r) => {
    if (typeof r.playerPct === 'number' && Number.isFinite(r.playerPct)) {
      return acc + r.playerPct;
    }
    const lijn = bepaalResultaatLijn(r, spelerPaarNummer);
    return acc + (lijn === 'EW' ? r.matchpointPctEw : r.matchpointPctNs);
  }, 0);
}

function calculatePerformanceRating(playedCount: number, percentage: number): string {
  if (playedCount === 0) {
    return 'Nog geen spellen gespeeld';
  }
  if (percentage >= 60.0) {
    return 'Uitstekend (Boven toernooigemiddelde)';
  }
  if (percentage >= 52.0) {
    return 'Goed (Boven toernooigemiddelde)';
  }
  if (percentage >= 48.0) {
    return 'Gemiddeld (Rond toernooigemiddelde)';
  }
  if (percentage >= 40.0) {
    return 'Matig (Onder toernooigemiddelde)';
  }
  return 'Zwak (Onder toernooigemiddelde)';
}

/**
 * Creëert een schone, lege toernooistand.
 */
export function createInitialTournamentStanding(
  totalBoards: number,
  tournamentId?: string,
  options?: { spelerPaarNummer?: number }
): RollingTournamentStanding {
  return {
    ...(tournamentId ? { tournamentId } : {}),
    ...(options?.spelerPaarNummer !== undefined
      ? { spelerPaarNummer: options.spelerPaarNummer }
      : {}),
    totalBoards,
    playedBoardsCount: 0,
    unplayedBoardsCount: totalBoards,
    rollingPercentage: 50.0,
    totalMatchpointsPctSum: 0,
    results: {},
    performanceRating: 'Nog geen spellen gespeeld',
  };
}

/**
 * Registreert of overschrijft het resultaat van een gespeeld bord en berekent live het rolling percentage.
 */
export function recordBoardResult(
  standing: RollingTournamentStanding,
  board: HistoricalBoard,
  scoreNs: number,
  details?: {
    contract?: string;
    declarer?: 'N' | 'S' | 'E' | 'W';
    tricks?: number;
    playerSeat?: PlayerCompassSeat;
    playedLine?: SpelerLijn;
  }
): RollingTournamentStanding {
  const evalResult = evaluateScoreAgainstFrequency(board, scoreNs);
  const resolvedSeat: PlayerCompassSeat | undefined =
    details?.playerSeat ??
    (details?.playedLine
      ? details.playedLine === 'EW'
        ? 'W'
        : 'S'
      : standing.spelerPaarNummer !== undefined
        ? haalSpelerPositieVoorBord(standing.spelerPaarNummer, board.boardNumber).lijn === 'EW'
          ? 'W'
          : 'S'
        : undefined);
  const pers = berekenPersoonlijkeSpelWaarden({
    scoreNs,
    pctNs: evalResult.matchpointPctNs,
    playerSeat: resolvedSeat,
    playedLine: details?.playedLine,
  });

  const newResult: BoardPlayResult = {
    boardNumber: board.boardNumber,
    scoreNs,
    scoreEw: normalizeZero(-scoreNs),
    matchpointPctNs: evalResult.matchpointPctNs,
    matchpointPctEw: evalResult.matchpointPctEw,
    playerSeat: pers.playerSeat,
    playedLine: pers.playedLine,
    playerScore: pers.playerScore,
    playerPct: pers.playerPct,
    playerImp: pers.playerImp,
    contract: details?.contract ?? board.contract,
    declarer: details?.declarer ?? board.declarer,
    tricks: details?.tricks,
    playedAt: new Date().toISOString(),
    rankSummary: evalResult.rankSummary,
  };

  const updatedResults: Record<number, BoardPlayResult> = {
    ...standing.results,
    [board.boardNumber]: newResult,
  };

  const playedBoards = Object.values(updatedResults);
  const playedCount = playedBoards.length;
  const sumPct = berekenMatchpointSomVoorStand(playedBoards, standing.spelerPaarNummer);

  const rollingPct =
    playedCount > 0
      ? Math.round((sumPct / playedCount) * 10) / 10
      : 50.0;

  return {
    ...(standing.tournamentId ? { tournamentId: standing.tournamentId } : {}),
    ...(standing.spelerPaarNummer !== undefined
      ? { spelerPaarNummer: standing.spelerPaarNummer }
      : {}),
    totalBoards: standing.totalBoards,
    playedBoardsCount: playedCount,
    unplayedBoardsCount: Math.max(0, standing.totalBoards - playedCount),
    rollingPercentage: rollingPct,
    totalMatchpointsPctSum: Math.round(sumPct * 10) / 10,
    results: updatedResults,
    performanceRating: calculatePerformanceRating(playedCount, rollingPct),
  };
}

/**
 * Verwijdert het resultaat van een specifiek bord en herberekent de accumulatie.
 */
export function resetBoardResult(
  standing: RollingTournamentStanding,
  boardNumber: number
): RollingTournamentStanding {
  if (!standing.results[boardNumber]) {
    return standing;
  }

  const updatedResults = { ...standing.results };
  delete updatedResults[boardNumber];

  const playedBoards = Object.values(updatedResults);
  const playedCount = playedBoards.length;
  const sumPct = berekenMatchpointSomVoorStand(playedBoards, standing.spelerPaarNummer);

  const rollingPct =
    playedCount > 0
      ? Math.round((sumPct / playedCount) * 10) / 10
      : 50.0;

  return {
    ...(standing.tournamentId ? { tournamentId: standing.tournamentId } : {}),
    ...(standing.spelerPaarNummer !== undefined
      ? { spelerPaarNummer: standing.spelerPaarNummer }
      : {}),
    totalBoards: standing.totalBoards,
    playedBoardsCount: playedCount,
    unplayedBoardsCount: Math.max(0, standing.totalBoards - playedCount),
    rollingPercentage: rollingPct,
    totalMatchpointsPctSum: Math.round(sumPct * 10) / 10,
    results: updatedResults,
    performanceRating: calculatePerformanceRating(playedCount, rollingPct),
  };
}

/**
 * Wist alle gespeelde scores en reset de toernooistand naar de beginstaat.
 */
export function resetAllResults(
  totalBoards: number,
  tournamentId?: string,
  options?: { spelerPaarNummer?: number }
): RollingTournamentStanding {
  return createInitialTournamentStanding(totalBoards, tournamentId, options);
}

/**
 * Exporteert de volledige toernooigegevens inclusief gespeelde resultaten en rolling percentage naar JSON.
 */
export function exportTournamentResultsAsJson(
  tournament: HistoricalTournament,
  standing: RollingTournamentStanding
): string {
  const exportData = {
    tournamentId: tournament.id,
    title: tournament.title,
    event: tournament.event,
    date: tournament.date,
    ...(standing.spelerPaarNummer !== undefined
      ? { spelerPaarNummer: standing.spelerPaarNummer }
      : {}),
    totalBoards: tournament.numBoards,
    pairsCount: tournament.pairsCount,
    playedBoardsCount: standing.playedBoardsCount,
    rollingPercentage: standing.rollingPercentage,
    performanceRating: standing.performanceRating,
    results: Object.values(standing.results).sort((a, b) => a.boardNumber - b.boardNumber),
    exportedAt: new Date().toISOString(),
  };

  return JSON.stringify(exportData, null, 2);
}

/**
 * Exporteert het toernooi inclusief gespeelde resultaten naar multi-board PBN 2.1 formaat.
 */
export function exportTournamentResultsAsPbn(
  tournament: HistoricalTournament,
  standing: RollingTournamentStanding
): string {
  const blocks: string[] = [];

  for (const board of tournament.boards) {
    const playResult = standing.results[board.boardNumber];
    const contract = playResult?.contract ?? board.contract ?? '';
    const declarer = playResult?.declarer ?? board.declarer ?? '';
    const scoreNs = playResult?.scoreNs ?? board.scoreNs;
    const lijn = playResult
      ? bepaalResultaatLijn(playResult, standing.spelerPaarNummer)
      : standing.spelerPaarNummer !== undefined
      ? haalSpelerPositieVoorBord(standing.spelerPaarNummer, board.boardNumber).lijn
      : 'NS';

    const dealTag = `N:${formatHandNaarPbn(board.deal.north)} ${formatHandNaarPbn(
      board.deal.east
    )} ${formatHandNaarPbn(board.deal.south)} ${formatHandNaarPbn(board.deal.west)}`;

    const lines: string[] = [
      `[Event "${tournament.event}"]`,
      `[Site "MyBridge"]`,
      `[Date "${tournament.date ?? ''}"]`,
      `[Board "${board.boardNumber}"]`,
      `[West "${lijn === 'EW' ? 'Mens (West)' : 'Robot'}"]`,
      `[North "Robot"]`,
      `[East "Robot"]`,
      `[South "${lijn === 'NS' ? 'Mens (Zuid)' : 'Robot'}"]`,
      `[Dealer "${board.dealer}"]`,
      `[Vulnerable "${board.vulnerability}"]`,
      `[Deal "${dealTag}"]`,
    ];

    if (declarer) {
      lines.push(`[Declarer "${declarer}"]`);
    }
    if (contract) {
      lines.push(`[Contract "${contract}"]`);
    }
    if (scoreNs !== undefined) {
      lines.push(`[Score "NS ${scoreNs >= 0 ? `+${scoreNs}` : scoreNs}"]`);
    }

    blocks.push(lines.join('\n'));
  }

  return blocks.join('\n\n') + '\n';
}
