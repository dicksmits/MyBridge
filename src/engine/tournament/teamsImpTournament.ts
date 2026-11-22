/**
 * Sessie 177: Viertallen (IMP-Telling) & Kamervergelijking.
 *
 * Grondslag:
 * // Law 78B (International Matchpoint Scoring) — IMP-conversieschaal en scorevergelijking
 * // Law 78D (Conditions of Contest) — team scoring (Open Kamer vs. Gesloten Kamer)
 *
 * Beheert de vergelijking tussen de Open Kamer (waar de menselijke speler meespeelt)
 * en de Gesloten Kamer (vaste referentie), inclusief het tonen van de originele
 * Open Kamer-prestatie als referentiemateriaal.
 */

import type {
  HistoricalBoard,
  HistoricalTournament,
} from './historicalTournament';
import type { BoardPlayResult } from './rollingScore';
import { impVerschil } from '../tournament';
import { convertImpsToVp } from '../wedstrijd-scoring';
import { haalSpelerPositieVoorBord, type SpelerLijn } from './multiplexClubRotation';

export interface TeamsBoardRoomResult {
  contract?: string;
  declarer?: 'N' | 'S' | 'E' | 'W';
  tricks?: number;
  scoreNs?: number;
  scoreEw?: number;
  pairNs?: number | string;
  pairEw?: number | string;
}

export interface TeamsBoardComparison {
  boardNumber: number;
  isPlayedByUser: boolean;
  playedLine?: SpelerLijn;
  userOpen?: TeamsBoardRoomResult;
  origOpen?: TeamsBoardRoomResult;
  closedRoom?: TeamsBoardRoomResult;
  effectieveScoreNs?: number;
  geslotenScoreNs?: number;
  puntenVerschil: number;
  imps: number;
  isReferentie: boolean;
}

export interface TeamsMatchStanding {
  isViertallen: boolean;
  totalBoards: number;
  playedBoardsCount: number;
  jouwTeamImps: number;
  tegenstanderImps: number;
  saldoImps: number;
  origOpenImps: number;
  origTegenstanderImps: number;
  origSaldoImps: number;
  deltaTovOrigineel: number;
  vpJouwTeam?: number;
  vpTegenstanders?: number;
  boardComparisons: TeamsBoardComparison[];
}

/**
 * Berekent het puntenverschil en de gesigneerde IMP-uitslag tussen de Open en Gesloten Kamer.
 * Law 78B (International Matchpoint Scoring):
 * Puntenverschil = Open Kamer (NZ) minus Gesloten Kamer (NZ).
 */
export function berekenTeamsImpVoorBord(
  openScoreNs: number,
  geslotenScoreNs: number
): { puntenVerschil: number; imps: number } {
  const puntenVerschil = openScoreNs - geslotenScoreNs;
  const imps = impVerschil(openScoreNs, geslotenScoreNs);
  return { puntenVerschil, imps };
}

/**
 * Controleert of een toernooi een Viertallen/IMP-toernooi is.
 */
export function isViertallenTournament(tournament: HistoricalTournament): boolean {
  if (tournament.scoringType === 'imp') return true;
  const idLower = (tournament.id || '').toLowerCase();
  const eventLower = (tournament.event || '').toLowerCase();
  const titleLower = (tournament.title || '').toLowerCase();

  return (
    idLower.includes('viertallen') ||
    idLower.includes('imp') ||
    eventLower.includes('viertallen') ||
    eventLower.includes('imp') ||
    titleLower.includes('viertallen') ||
    titleLower.includes('imp')
  );
}

/**
 * Extraheert de Open en Gesloten kamergegevens uit een historisch toernooibord.
 */
export function haalKamersUitBord(board: HistoricalBoard): {
  origOpen: TeamsBoardRoomResult;
  closedRoom: TeamsBoardRoomResult;
} {
  const tables = board.tableResults;

  if (tables && tables.length >= 2) {
    const t0 = tables[0];
    const t1 = tables[1];
    return {
      origOpen: {
        contract: t0.contract,
        declarer: t0.declarer,
        tricks: t0.result,
        scoreNs: t0.scoreNs,
        scoreEw: t0.scoreEw,
        pairNs: t0.pairNs,
        pairEw: t0.pairEw,
      },
      closedRoom: {
        contract: t1.contract,
        declarer: t1.declarer,
        tricks: t1.result,
        scoreNs: t1.scoreNs,
        scoreEw: t1.scoreEw,
        pairNs: t1.pairNs,
        pairEw: t1.pairEw,
      },
    };
  }

  // Fallback indien ScoreTable 1 rij of afwezig is
  const hoofdScore = board.scoreNs ?? 0;
  return {
    origOpen: {
      contract: board.contract,
      declarer: board.declarer,
      tricks: board.tricksMade,
      scoreNs: hoofdScore,
      scoreEw: -hoofdScore,
    },
    closedRoom: {
      contract: board.contract,
      declarer: board.declarer,
      tricks: board.tricksMade,
      scoreNs: hoofdScore,
      scoreEw: -hoofdScore,
    },
  };
}

/**
 * Berekent de complete viertallenstand en alle bordvergelijkingen (Open vs. Gesloten Kamer).
 */
export function berekenTeamsMatchStanding(
  tournament: HistoricalTournament,
  results: Record<number, BoardPlayResult> = {},
  opties?: { spelerPaarNummer?: number }
): TeamsMatchStanding {
  const isViertallen = isViertallenTournament(tournament);
  const totalBoards = tournament.boards.length;

  let playedBoardsCount = 0;
  let jouwTeamImps = 0;
  let tegenstanderImps = 0;

  let origOpenImps = 0;
  let origTegenstanderImps = 0;
  let origSaldoOpGespeeldeBorden = 0;

  const boardComparisons: TeamsBoardComparison[] = tournament.boards.map((board) => {
    const { origOpen, closedRoom } = haalKamersUitBord(board);
    const userResult = results[board.boardNumber];
    const isPlayedByUser = userResult !== undefined;
    const bordLijn: SpelerLijn =
      userResult?.playedLine ??
      (opties?.spelerPaarNummer !== undefined
        ? haalSpelerPositieVoorBord(opties.spelerPaarNummer, board.boardNumber).lijn
        : 'NS');
    const isEw = bordLijn === 'EW';

    if (isPlayedByUser) {
      playedBoardsCount++;
      const origOpenScore = origOpen.scoreNs ?? 0;
      const closedScore = closedRoom.scoreNs ?? 0;
      const userScore = userResult.scoreNs;
      // Bij EW vergelijken we Open Kamer EW (-scoreNs) met Gesloten Kamer EW (-closedScore)
      const userCalc = isEw
        ? berekenTeamsImpVoorBord(-userScore, -closedScore)
        : berekenTeamsImpVoorBord(userScore, closedScore);

      if (userCalc.imps > 0) {
        jouwTeamImps += userCalc.imps;
      } else if (userCalc.imps < 0) {
        tegenstanderImps += Math.abs(userCalc.imps);
      }

      // Originele referentie op ditzelfde gespeelde bord (Law 78B / 78D)
      const origCalc = isEw
        ? berekenTeamsImpVoorBord(-origOpenScore, -closedScore)
        : berekenTeamsImpVoorBord(origOpenScore, closedScore);
      if (origCalc.imps > 0) {
        origOpenImps += origCalc.imps;
      } else if (origCalc.imps < 0) {
        origTegenstanderImps += Math.abs(origCalc.imps);
      }
      origSaldoOpGespeeldeBorden += origCalc.imps;

      const userOpen: TeamsBoardRoomResult = {
        contract: userResult.contract ?? board.contract,
        declarer: userResult.declarer ?? board.declarer,
        tricks: userResult.tricks,
        scoreNs: userScore,
        scoreEw: -userScore,
      };

      return {
        boardNumber: board.boardNumber,
        isPlayedByUser: true,
        playedLine: bordLijn,
        userOpen,
        origOpen,
        closedRoom,
        effectieveScoreNs: userScore,
        geslotenScoreNs: closedScore,
        puntenVerschil: userCalc.puntenVerschil,
        imps: userCalc.imps,
        isReferentie: false,
      };
    }

    // Nog niet gespeeld door de gebruiker: geen contracten/scores lekken
    return {
      boardNumber: board.boardNumber,
      isPlayedByUser: false,
      playedLine: bordLijn,
      effectieveScoreNs: undefined,
      geslotenScoreNs: undefined,
      puntenVerschil: 0,
      imps: 0,
      isReferentie: false,
    };
  });

  const saldoImps = jouwTeamImps - tegenstanderImps;
  const origSaldoImps = origOpenImps - origTegenstanderImps;
  const deltaTovOrigineel = playedBoardsCount > 0 ? saldoImps - origSaldoOpGespeeldeBorden : 0;

  // VP-berekening indien toernooilengte >= 6 borden
  let vpJouwTeam: number | undefined;
  let vpTegenstanders: number | undefined;

  if (totalBoards >= 6) {
    try {
      const { vpWinnaar, vpVerliezer } = convertImpsToVp(Math.abs(saldoImps), totalBoards);
      if (saldoImps >= 0) {
        vpJouwTeam = vpWinnaar;
        vpTegenstanders = vpVerliezer;
      } else {
        vpJouwTeam = vpVerliezer;
        vpTegenstanders = vpWinnaar;
      }
    } catch {
      // VP lookup fallback
    }
  }

  return {
    isViertallen,
    totalBoards,
    playedBoardsCount,
    jouwTeamImps,
    tegenstanderImps,
    saldoImps,
    origOpenImps,
    origTegenstanderImps,
    origSaldoImps,
    deltaTovOrigineel,
    vpJouwTeam,
    vpTegenstanders,
    boardComparisons,
  };
}
