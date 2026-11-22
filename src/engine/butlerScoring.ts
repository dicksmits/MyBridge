/**
 * Butler-telling (Datumscore & IMP-uitslag) voor Toernooien en Parenzittingen.
 *
 * Grondslag:
 * // Law 78B (International Matchpoint Scoring) — WBF IMP-conversieschaal
 * // Law 78D (Conditions of Contest) — Butler scoring t.o.v. datumscore
 */

import type { HistoricalBoard, HistoricalTournament } from './tournament/historicalTournament';
import type { BoardPlayResult } from './tournament/rollingScore';
import type { SpelResultaat } from '../types/pair-scoring';
import { impVerschil } from './tournament';
import { bepaalOptimaalContractVanDeal } from './ddsOptimalContract';
import { berekenButlerPerBord, berekenCrossImpPerBord } from './team-scoring';
import { haalSpelerPositieVoorBord, type SpelerLijn } from './tournament/multiplexClubRotation';
import { t } from '../i18n';

export { berekenButlerPerBord, berekenCrossImpPerBord };

export type ToernooiTelMethode = 'matchpoints' | 'butler' | 'viertallen';

export interface ButlerOpties {
  /**
   * Laat bij 6 of meer tafels de uiterste top- en bodemscore weg bij het berekenen van de datumscore.
   * Standaard: true.
   */
  readonly trimExtremes?: boolean;
  /**
   * Rond het gemiddelde af op het dichtstbijzijnde tiental (standaard in bridge Butler-telling).
   * Standaard: true.
   */
  readonly roundToTen?: boolean;
  /**
   * Optioneel paarnummer (1..12) voor NBB Multiplex clubrotatie (NZ vs OW per ronde).
   */
  readonly spelerPaarNummer?: number;
}

export interface ButlerSpelEvaluatie {
  readonly datumScore: number;
  readonly eigenScoreNs: number;
  readonly verschil: number;
  readonly imps: number;
  readonly aantalZaalScores: number;
  readonly aantalGetrimd: number;
}

export interface ButlerBoardComparison {
  readonly boardNumber: number;
  readonly isPlayedByUser: boolean;
  readonly playedLine?: SpelerLijn;
  readonly contract?: string;
  readonly declarer?: 'N' | 'S' | 'E' | 'W';
  readonly tricks?: number;
  readonly eigenScoreNs?: number;
  readonly eigenScoreVoorSpeler?: number;
  readonly datumScore: number;
  readonly verschil: number;
  readonly imps: number;
  readonly cumulatiefImps: number;
  readonly aantalZaalScores: number;
  readonly aantalGetrimd: number;
}

export interface ButlerTournamentStanding {
  readonly totalBoards: number;
  readonly playedBoardsCount: number;
  readonly totaalImps: number;
  readonly gemiddeldImpsPerSpel: number;
  readonly boardResults: ButlerBoardComparison[];
}

export interface PaarButlerEindstand {
  readonly paarNummer: number;
  readonly totaalImps: number;
  readonly aantalSpellen: number;
  readonly gemiddeldImpsPerSpel: number;
  readonly ranglijstPositie: number;
}

function normalizeZero(n: number): number {
  return n === 0 || Object.is(n, -0) ? 0 : n;
}

/**
 * Berekent de datumscore (het afgeronde gemiddelde van alle zaalresultaten op dat spel;
 * bij 6 of meer tafels optioneel zonder de uiterste top- en bodemscore).
 *
 * // Law 78D (Conditions of Contest) — datum score calculation
 */
export function berekenDatumScore(
  scores: readonly number[],
  opties?: ButlerOpties
): number {
  const geldigeScores = scores.filter((s) => typeof s === 'number' && Number.isFinite(s));
  const n = geldigeScores.length;
  if (n === 0) {
    return 0;
  }

  const trimExtremes = opties?.trimExtremes ?? true;
  const roundToTen = opties?.roundToTen ?? true;

  const gesorteerd = [...geldigeScores].sort((a, b) => a - b);
  const aantalGetrimd = trimExtremes && n >= 6 ? 1 : 0;
  const selectie =
    aantalGetrimd > 0 ? gesorteerd.slice(aantalGetrimd, n - aantalGetrimd) : gesorteerd;

  const som = selectie.reduce((acc, s) => acc + s, 0);
  const gemiddelde = som / selectie.length;

  const afgerond = roundToTen
    ? Math.round(gemiddelde / 10) * 10
    : Math.round(gemiddelde);

  return normalizeZero(afgerond);
}

/**
 * Berekent voor één spel de datumscore, het puntenverschil en het IMP-resultaat
 * volgens de officiële WBF IMP-schaal (WBF Law 78B).
 */
export function berekenButlerVoorSpel(
  eigenScoreNs: number,
  zaalScores: readonly number[],
  opties?: ButlerOpties
): ButlerSpelEvaluatie {
  const geldigeScores = zaalScores.filter((s) => typeof s === 'number' && Number.isFinite(s));
  const trimExtremes = opties?.trimExtremes ?? true;
  const aantalGetrimd = trimExtremes && geldigeScores.length >= 6 ? 1 : 0;
  const datumScore = berekenDatumScore(geldigeScores, opties);
  const verschil = normalizeZero(eigenScoreNs - datumScore);
  // Law 78B (International Matchpoint Scoring): convert difference to IMPs
  const imps = normalizeZero(impVerschil(eigenScoreNs, datumScore));

  return {
    datumScore,
    eigenScoreNs,
    verschil,
    imps,
    aantalZaalScores: geldigeScores.length,
    aantalGetrimd,
  };
}

/**
 * Extraheert alle zaalscores (NZ-perspectief) uit een historisch toernooibord
 * (.rrs frequentiestaat, .pbn [ScoreTable], .lin tafels, of DDS-par fallback).
 */
export function haalZaalScoresUitBord(board: HistoricalBoard): number[] {
  if (board.tableResults && board.tableResults.length > 0) {
    const tafelScores = board.tableResults
      .map((r) => r.scoreNs)
      .filter((s): s is number => typeof s === 'number' && Number.isFinite(s));
    if (tafelScores.length > 0) {
      return tafelScores;
    }
  }

  if (board.frequencies && board.frequencies.length > 0) {
    const uitgerold: number[] = [];
    for (const row of board.frequencies) {
      const aantal = Math.max(1, Math.round(row.freq || 1));
      for (let i = 0; i < aantal; i++) {
        uitgerold.push(row.scoreNs);
      }
    }
    if (uitgerold.length > 0) {
      return uitgerold;
    }
  }

  if (typeof board.scoreNs === 'number' && Number.isFinite(board.scoreNs)) {
    return [board.scoreNs];
  }

  if (
    typeof board.maxResult?.parScoreNs === 'number' &&
    Number.isFinite(board.maxResult.parScoreNs)
  ) {
    return [board.maxResult.parScoreNs];
  }

  const heeftVolledigSpel =
    board.deal &&
    board.deal.north?.length === 13 &&
    board.deal.east?.length === 13 &&
    board.deal.south?.length === 13 &&
    board.deal.west?.length === 13;

  if (!heeftVolledigSpel) {
    return [0];
  }

  const ddsOpt = bepaalOptimaalContractVanDeal(board.deal, board.vulnerability);
  const opt = ddsOpt.algemeenOptimum;
  const parScoreNs =
    opt.partij === 'Noord-Zuid'
      ? opt.score
      : opt.partij === 'Oost-West'
      ? -opt.score
      : 0;
  return [parScoreNs];
}

/**
 * Berekent voor een volledig toernooi de Butler-uitslag per spel én de cumulatieve totaalstand (IMP).
 */
export function berekenButlerToernooiStand(
  tournament: HistoricalTournament,
  results: Record<number, BoardPlayResult> = {},
  opties?: ButlerOpties
): ButlerTournamentStanding {
  let playedBoardsCount = 0;
  let totaalImps = 0;

  const boardResults: ButlerBoardComparison[] = tournament.boards.map((board) => {
    const zaalScores = haalZaalScoresUitBord(board);
    const trimExtremes = opties?.trimExtremes ?? true;
    const aantalGetrimd = trimExtremes && zaalScores.length >= 6 ? 1 : 0;
    const datumScoreNs = berekenDatumScore(zaalScores, opties);

    const userRes = results[board.boardNumber];
    const bordLijn: SpelerLijn =
      userRes?.playedLine ??
      (opties?.spelerPaarNummer !== undefined
        ? haalSpelerPositieVoorBord(opties.spelerPaarNummer, board.boardNumber).lijn
        : 'NS');
    const isEw = bordLijn === 'EW';

    if (userRes !== undefined) {
      playedBoardsCount++;
      const evalSpel = berekenButlerVoorSpel(userRes.scoreNs, zaalScores, opties);
      const datumVoorLijn = isEw ? normalizeZero(-evalSpel.datumScore) : evalSpel.datumScore;
      const verschilVoorLijn = isEw ? normalizeZero(-evalSpel.verschil) : evalSpel.verschil;
      const impsVoorLijn = isEw ? normalizeZero(-evalSpel.imps) : evalSpel.imps;
      totaalImps = normalizeZero(totaalImps + impsVoorLijn);

      return {
        boardNumber: board.boardNumber,
        isPlayedByUser: true,
        playedLine: bordLijn,
        contract: userRes.contract ?? board.contract,
        declarer: userRes.declarer ?? board.declarer,
        tricks: userRes.tricks,
        eigenScoreNs: userRes.scoreNs,
        eigenScoreVoorSpeler: isEw ? normalizeZero(-userRes.scoreNs) : userRes.scoreNs,
        datumScore: datumVoorLijn,
        verschil: verschilVoorLijn,
        imps: impsVoorLijn,
        cumulatiefImps: totaalImps,
        aantalZaalScores: evalSpel.aantalZaalScores,
        aantalGetrimd: evalSpel.aantalGetrimd,
      };
    }

    return {
      boardNumber: board.boardNumber,
      isPlayedByUser: false,
      playedLine: bordLijn,
      datumScore: isEw ? normalizeZero(-datumScoreNs) : datumScoreNs,
      verschil: 0,
      imps: 0,
      cumulatiefImps: totaalImps,
      aantalZaalScores: zaalScores.length,
      aantalGetrimd,
    };
  });

  const gemiddeldImpsPerSpel =
    playedBoardsCount > 0
      ? normalizeZero(Math.round((totaalImps / playedBoardsCount) * 100) / 100)
      : 0;

  return {
    totalBoards: tournament.boards.length,
    playedBoardsCount,
    totaalImps,
    gemiddeldImpsPerSpel,
    boardResults,
  };
}

/**
 * Berekent het Butler-klassement (cumulatief IMP-totaal per paar) over een reeks zaalresultaten.
 */
export function berekenButlerEindstandVoorParen(
  resultaten: readonly SpelResultaat[],
  opties?: ButlerOpties
): PaarButlerEindstand[] {
  if (resultaten.length === 0) {
    return [];
  }

  const perSpel = new Map<number, SpelResultaat[]>();
  for (const r of resultaten) {
    const lijst = perSpel.get(r.spelNummer);
    if (lijst) {
      lijst.push(r);
    } else {
      perSpel.set(r.spelNummer, [r]);
    }
  }

  const paarStatistiek = new Map<number, { imps: number; spellen: number }>();
  const voegToe = (paar: number, impDelta: number) => {
    const huidig = paarStatistiek.get(paar) ?? { imps: 0, spellen: 0 };
    paarStatistiek.set(paar, {
      imps: normalizeZero(huidig.imps + impDelta),
      spellen: huidig.spellen + 1,
    });
  };

  for (const [, spelRijen] of perSpel.entries()) {
    const zaalScores = spelRijen.map((r) => r.scoreNs);
    const datum = berekenDatumScore(zaalScores, opties);

    for (const r of spelRijen) {
      // Law 78B: NZ-perspectief t.o.v. datumscore, OW krijgt het tegengestelde IMP-saldo
      const impNs = normalizeZero(impVerschil(r.scoreNs, datum));
      const impOw = normalizeZero(-impNs);
      voegToe(r.nsPaar, impNs);
      voegToe(r.owPaar, impOw);
    }
  }

  const ongesorteerd = Array.from(paarStatistiek.entries()).map(([paarNummer, stat]) => ({
    paarNummer,
    totaalImps: stat.imps,
    aantalSpellen: stat.spellen,
    gemiddeldImpsPerSpel:
      stat.spellen > 0 ? normalizeZero(Math.round((stat.imps / stat.spellen) * 100) / 100) : 0,
  }));

  ongesorteerd.sort((a, b) =>
    b.totaalImps !== a.totaalImps ? b.totaalImps - a.totaalImps : a.paarNummer - b.paarNummer
  );

  let huidigeRang = 1;
  return ongesorteerd.map((item, idx) => {
    if (idx > 0 && item.totaalImps < ongesorteerd[idx - 1].totaalImps) {
      huidigeRang = idx + 1;
    }
    return {
      ...item,
      ranglijstPositie: huidigeRang,
    };
  });
}

/**
 * Formatteert een datumscore als bijv. "Datum: +420", "Datum: -50" of "Datum: 0" via i18n.
 */
export function formatDatumScore(datumScore: number): string {
  const clean = normalizeZero(datumScore);
  const scoreTekst = clean > 0 ? `+${clean}` : `${clean}`;
  return t('toernooiTelling.datumPrefix', { score: scoreTekst });
}

/**
 * Formatteert een IMP-saldo als bijv. "+6 IMP", "-2 IMP" of "0 IMP".
 */
export function formatButlerImp(imps: number): string {
  const clean = normalizeZero(imps);
  return clean > 0 ? `+${clean} IMP` : `${clean} IMP`;
}
