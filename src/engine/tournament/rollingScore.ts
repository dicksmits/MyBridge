import type { HistoricalBoard, HistoricalTournament } from './historicalTournament';
import { evaluateScoreAgainstFrequency } from './historicalTournament';
import { formatHandNaarPbn } from '../pbn';
import { haalSpelerPositieVoorBord, type SpelerLijn } from './multiplexClubRotation';

export interface BoardPlayResult {
  boardNumber: number;
  scoreNs: number;
  scoreEw: number;
  matchpointPctNs: number;
  matchpointPctEw: number;
  playedLine?: SpelerLijn;
  contract?: string;
  declarer?: 'N' | 'S' | 'E' | 'W';
  tricks?: number;
  playedAt?: string;
  rankSummary: string;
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

function bepaalResultaatLijn(
  result: Pick<BoardPlayResult, 'boardNumber' | 'playedLine'>,
  spelerPaarNummer?: number
): SpelerLijn {
  if (result.playedLine) return result.playedLine;
  if (spelerPaarNummer !== undefined) {
    return haalSpelerPositieVoorBord(spelerPaarNummer, result.boardNumber).lijn;
  }
  return 'NS';
}

function berekenMatchpointSomVoorStand(
  playedBoards: readonly BoardPlayResult[],
  spelerPaarNummer?: number
): number {
  return playedBoards.reduce((acc, r) => {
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
    playedLine?: SpelerLijn;
  }
): RollingTournamentStanding {
  const evalResult = evaluateScoreAgainstFrequency(board, scoreNs);
  const resolvedLine =
    details?.playedLine ??
    (standing.spelerPaarNummer !== undefined
      ? haalSpelerPositieVoorBord(standing.spelerPaarNummer, board.boardNumber).lijn
      : undefined);

  const newResult: BoardPlayResult = {
    boardNumber: board.boardNumber,
    scoreNs,
    scoreEw: -scoreNs,
    matchpointPctNs: evalResult.matchpointPctNs,
    matchpointPctEw: evalResult.matchpointPctEw,
    ...(resolvedLine ? { playedLine: resolvedLine } : {}),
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
