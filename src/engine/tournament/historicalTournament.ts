import type { Deal } from '../../types/cards';
import {
  parseRRS,
  type RrsFrequencyRow,
} from '../../utils/importers/rrsImporter';

export interface ScoreFrequencyResult {
  scoreNs: number;
  scoreEw: number;
  matchpointPctNs: number; // e.g. 48.1 (%)
  matchpointPctEw: number; // e.g. 51.9 (%)
  matchedRow: RrsFrequencyRow | null;
  rankSummary: string; // e.g. "Gelijk aan 131 paren (48,1% NS)"
  nsDimp?: number;
  ewDimp?: number;
  nsPimp?: number;
  ewPimp?: number;
  educationalHint: string;
}

export interface HistoricalBoard {
  boardNumber: number;
  deal: Deal;
  dealer: 'N' | 'S' | 'E' | 'W';
  vulnerability: 'None' | 'NS' | 'EW' | 'All';
  bids: string[];
  contract?: string;
  declarer?: 'N' | 'S' | 'E' | 'W';
  scoreNs?: number;
  commentFr?: string;
  commentNl?: string;
  frequencies: RrsFrequencyRow[];
}

export interface HistoricalTournament {
  id: string;
  title: string;
  event: string;
  date?: string;
  numBoards: number;
  pairsCount?: number;
  boards: HistoricalBoard[];
}

/**
 * Vertaalt Franse suit-symbolen (!, @, #, $) naar bridge-symbolen (♣, ♦, ♥, ♠)
 * en maakt alinea-overgangen netjes op.
 */
export function opmakenEducatiefCommentaar(rawComment?: string): string {
  if (!rawComment) return 'Geen educatief commentaar beschikbaar voor dit bord.';

  const formatted = rawComment
    .replace(/\$/g, '♠')
    .replace(/#/g, '♥')
    .replace(/@/g, '♦')
    .replace(/!/g, '♣')
    .replace(/\^/g, '\n\n');

  return formatted.trim();
}

/**
 * Converteert een RRS tour datastructuur naar een HistoricalTournament model.
 */
export function createHistoricalTournamentFromRrs(
  rrsText: string,
  id = 'rrs-simultaan',
  title?: string
): HistoricalTournament {
  const tourData = parseRRS(rrsText);

  const boards: HistoricalBoard[] = tourData.boards.map((b) => ({
    boardNumber: b.boardNumber,
    deal: b.deal,
    dealer: b.dealer,
    vulnerability: b.vulnerability,
    bids: b.bids,
    contract: b.contract,
    declarer: b.declarer,
    scoreNs: b.scoreNs,
    commentFr: b.commentFr ?? b.comment,
    commentNl: opmakenEducatiefCommentaar(b.commentFr ?? b.comment),
    frequencies: b.frequencies,
  }));

  return {
    id,
    title: title ?? tourData.event ?? 'Historisch Toernooi',
    event: tourData.event ?? 'Simultaan Toernooi',
    date: tourData.date,
    numBoards: tourData.numBoards ?? boards.length,
    pairsCount: tourData.pairs,
    boards,
  };
}

/**
 * Vergelijkt een behaalde score (score NS) met de frequentiestaat van een bord
 * en berekent het exacte of geïnterpoleerde Matchpoint-percentage (% NS / % EW).
 */
export function evaluateScoreAgainstFrequency(
  board: HistoricalBoard,
  scoreNs: number
): ScoreFrequencyResult {
  const scoreEw = -scoreNs;
  const freqs = board.frequencies;

  if (!freqs || freqs.length === 0) {
    return {
      scoreNs,
      scoreEw,
      matchpointPctNs: 50.0,
      matchpointPctEw: 50.0,
      matchedRow: null,
      rankSummary: 'Geen frequentiestaat beschikbaar voor dit bord (standaard 50.0%)',
      educationalHint: board.commentNl ?? 'Geen toelichting beschikbaar.',
    };
  }

  // Sorteer frequentiestaat van hoogste score NS naar laagste score NS
  const sortedFreqs = [...freqs].sort((a, b) => b.scoreNs - a.scoreNs);

  // 1) Directe exacte match
  const exactMatch = sortedFreqs.find((r) => r.scoreNs === scoreNs);
  if (exactMatch) {
    return {
      scoreNs,
      scoreEw,
      matchpointPctNs: exactMatch.pctNs,
      matchpointPctEw: exactMatch.pctEw,
      matchedRow: exactMatch,
      rankSummary: `Gelijk aan ${exactMatch.freq} ${exactMatch.freq === 1 ? 'paar' : 'paren'} in de uitslag (${exactMatch.pctNs.toFixed(1).replace('.', ',')}% NS)`,
      nsDimp: exactMatch.nsDimp,
      ewDimp: exactMatch.ewDimp,
      nsPimp: exactMatch.nsPimp,
      ewPimp: exactMatch.ewPimp,
      educationalHint: board.commentNl ?? 'Geen toelichting beschikbaar.',
    };
  }

  // 2) Boven hoogste score in de frequentiestaat (Topscore)
  const highestRow = sortedFreqs[0];
  if (scoreNs > highestRow.scoreNs) {
    return {
      scoreNs,
      scoreEw,
      matchpointPctNs: 100.0,
      matchpointPctEw: 0.0,
      matchedRow: highestRow,
      rankSummary: `Topscore! Beter dan het gehele toernooiveld (100.0% NS)`,
      nsDimp: highestRow.nsDimp,
      ewDimp: highestRow.ewDimp,
      nsPimp: highestRow.nsPimp,
      ewPimp: highestRow.ewPimp,
      educationalHint: board.commentNl ?? 'Uitstekende speellijn!',
    };
  }

  // 3) Onder laagste score in de frequentiestaat (Nulscore)
  const lowestRow = sortedFreqs[sortedFreqs.length - 1];
  if (scoreNs < lowestRow.scoreNs) {
    return {
      scoreNs,
      scoreEw,
      matchpointPctNs: 0.0,
      matchpointPctEw: 100.0,
      matchedRow: lowestRow,
      rankSummary: `Nulscore (0.0% NS)`,
      nsDimp: lowestRow.nsDimp,
      ewDimp: lowestRow.ewDimp,
      nsPimp: lowestRow.nsPimp,
      ewPimp: lowestRow.ewPimp,
      educationalHint: board.commentNl ?? 'Onderzoek alternatieve speellijnen in de analysehub.',
    };
  }

  // 4) Tussenliggende score: Lineaire interpolatie tussen omliggende rijen
  let upperRow = sortedFreqs[0];
  let lowerRow = sortedFreqs[sortedFreqs.length - 1];

  for (let i = 0; i < sortedFreqs.length - 1; i++) {
    if (scoreNs <= sortedFreqs[i].scoreNs && scoreNs >= sortedFreqs[i + 1].scoreNs) {
      upperRow = sortedFreqs[i];
      lowerRow = sortedFreqs[i + 1];
      break;
    }
  }

  const scoreDiff = upperRow.scoreNs - lowerRow.scoreNs;
  let interpolatedPctNs = upperRow.pctNs;

  if (scoreDiff !== 0) {
    const fraction = (scoreNs - lowerRow.scoreNs) / scoreDiff;
    interpolatedPctNs = lowerRow.pctNs + fraction * (upperRow.pctNs - lowerRow.pctNs);
  }

  interpolatedPctNs = Math.max(0, Math.min(100, Math.round(interpolatedPctNs * 10) / 10));
  const interpolatedPctEw = Math.round((100 - interpolatedPctNs) * 10) / 10;

  return {
    scoreNs,
    scoreEw,
    matchpointPctNs: interpolatedPctNs,
    matchpointPctEw: interpolatedPctEw,
    matchedRow: upperRow,
    rankSummary: `Geïnterpoleerd resultaat: ${interpolatedPctNs.toFixed(1).replace('.', ',')}% NS`,
    educationalHint: board.commentNl ?? 'Geen toelichting beschikbaar.',
  };
}
