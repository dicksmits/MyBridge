import { Kleur, Rang, type Card, type Deal, type Speler } from '../../types/cards';
import type { PbnPlayers, PbnScoreTableRow, SpelState } from '../../types/pbn';
import type { BodNiveau, FinalContract } from '../../types/bidding';
import type {
  CompletedGame,
  CompletedTrick,
  SpelerWindrichting,
} from '../../types/gameHistory';
import {
  parseRRS,
  importeerVanRrs,
  type RrsFrequencyRow,
} from '../../utils/importers/rrsImporter';
import {
  parseLIN,
  importeerAlleVanLin,
} from '../../utils/importers/linImporter';
import { importeerAlleVanDlm, importeerVanDlm } from '../../utils/importers/dlmImporter';
import { isDuplimateDlm, parseDuplimateDlm } from '../dlm';
import {
  detecteerBestandsFormaat,
  type BestandsFormaat,
} from '../../utils/importers/detectImporter';
import {
  parsePBN,
  parseHandNaarKaarten,
  berekenScoreUitContractEnSlagen,
  importeerAlleVanPbn,
} from '../pbn';
import { bepaalOptimaalContractVanDeal } from '../ddsOptimalContract';
import { parsePbnBiedreeksNaarBids } from '../composer/pbnWorkshop';
import { detectTournamentSourceFromMetadata } from './bridgePlusAttribution';

export type RankSummaryMeta =
  | {
      kind: 'dds_par' | 'dds_above' | 'dds_below';
      diff: number;
      parScoreNs: number;
      optimumContract: string;
    }
  | {
      kind: 'exact';
      pairCount: number;
      pctNs: number;
    }
  | {
      kind: 'top';
      pctNs: number;
    }
  | {
      kind: 'zero';
      pctNs: number;
    }
  | {
      kind: 'interpolated';
      pctNs: number;
    };

export interface ScoreFrequencyResult {
  scoreNs: number;
  scoreEw: number;
  matchpointPctNs: number; // e.g. 48.1 (%)
  matchpointPctEw: number; // e.g. 51.9 (%)
  matchedRow: RrsFrequencyRow | null;
  rankSummary: string; // e.g. "Gelijk aan 131 paren (48,1% NS)"
  rankSummaryMeta?: RankSummaryMeta;
  nsDimp?: number;
  ewDimp?: number;
  nsPimp?: number;
  ewPimp?: number;
  educationalHint: string;
  isDdsFallback?: boolean;
  ddsParScoreNs?: number;
  ddsOptimumText?: string;
}

export interface RrsMaxResult {
  contract?: string;
  declarer?: 'N' | 'S' | 'E' | 'W';
  parScoreNs?: number;
  overtricks?: string;
  summary: string;
}

export interface HistoricalBoard {
  boardNumber: number;
  deal: Deal;
  dealer: 'N' | 'S' | 'E' | 'W';
  vulnerability: 'None' | 'NS' | 'EW' | 'All';
  bids: string[];
  contract?: string;
  declarer?: 'N' | 'S' | 'E' | 'W';
  tricksMade?: number;
  scoreNs?: number;
  comment?: string;
  commentFr?: string;
  commentNl?: string;
  commentEn?: string;
  recommendedBidding?: string[];
  recommendedLead?: string;
  maxResult?: RrsMaxResult;
  parContract?: string;
  commentary?: string;
  players?: PbnPlayers;
  section?: string;
  tableResults?: PbnScoreTableRow[];
  frequencies: RrsFrequencyRow[];
}

export interface HistoricalTournament {
  id: string;
  title: string;
  event: string;
  date?: string;
  numBoards: number;
  pairsCount?: number;
  sourceFormat?: BestandsFormaat;
  source?: string;
  sourceSite?: string;
  heeftResultaten?: boolean;
  totalResultRows?: number;
  scoringType?: 'matchpoints' | 'butler' | 'imp';
  boards: HistoricalBoard[];
}

export interface GeimporteerdBestandResultaat {
  formaat: BestandsFormaat;
  bestandsnaam?: string;
  heeftResultaten: boolean;
  aantalSpellen: number;
  aantalUitslagen: number;
  eersteSpelState: SpelState;
  alleSpelStates: SpelState[];
  tournament: HistoricalTournament;
}

/**
 * Vertaalt Franse suit-symbolen (!, @, #, $) naar bridge-symbolen (♣, ♦, ♥, ♠)
 * en maakt alinea-overgangen netjes op.
 */
export function opmakenEducatiefCommentaar(
  rawComment?: string,
  taal: 'nl' | 'en' | 'fr' = 'nl'
): string {
  if (!rawComment || rawComment.trim() === '') {
    if (taal === 'en') return 'No educational commentary available for this board.';
    if (taal === 'fr') return 'Aucun commentaire pédagogique disponible pour cette donne.';
    return 'Geen educatief commentaar beschikbaar voor dit bord.';
  }

  const formatted = rawComment
    .replace(/\$/g, '♠')
    .replace(/#/g, '♥')
    .replace(/@/g, '♦')
    .replace(/!/g, '♣')
    .replace(/\^\^/g, '\n\n')
    .replace(/\^/g, '\n');

  return formatted.trim();
}

function eersteNietLegeTekst(...kandidaten: Array<string | undefined>): string | undefined {
  for (const k of kandidaten) {
    if (typeof k === 'string' && k.trim().length > 0) {
      return k;
    }
  }
  return undefined;
}

/**
 * Bepaalt het educatieve commentaar in de juiste taal op basis van de ingestelde app-taal (nl, en, fr)
 * met automatische fallbacks conform specificatie.
 */
export function bepaalEducatiefCommentaarVoorTaal(
  board: {
    comment?: string;
    commentFr?: string;
    commentNl?: string;
    commentEn?: string;
    commentary?: string;
  },
  taal: 'nl' | 'en' | 'fr' = 'nl'
): string {
  let raw: string | undefined;
  if (taal === 'nl') {
    raw = eersteNietLegeTekst(
      board.commentNl,
      board.comment,
      board.commentFr,
      board.commentEn,
      board.commentary
    );
  } else if (taal === 'en') {
    raw = eersteNietLegeTekst(
      board.commentEn,
      board.comment,
      board.commentNl,
      board.commentFr,
      board.commentary
    );
  } else {
    raw = eersteNietLegeTekst(
      board.commentFr,
      board.comment,
      board.commentNl,
      board.commentEn,
      board.commentary
    );
  }
  return opmakenEducatiefCommentaar(raw, taal);
}

/**
 * Formatteert een PBN/RRS contract- of bodtoken naar gelokaliseerde notatie (NL: SA/Pas, EN: NT/Pass, FR: SA/Passe) met kaartsymbolen (♠, ♥, ♦, ♣).
 */
export function formatRrsContractVoorTaal(
  contract?: string,
  taal: 'nl' | 'en' | 'fr' = 'nl'
): string {
  if (!contract) return '';
  const clean = contract.trim().toUpperCase();
  if (clean === 'PASS' || clean === 'P' || clean === 'PAS' || clean === 'PASSE') {
    return taal === 'en' ? 'Pass' : taal === 'fr' ? 'Passe' : 'Pas';
  }
  if (clean === 'X' || clean === 'XX') return clean;

  const ntLabel = taal === 'en' ? 'NT' : 'SA';
  const m = /^([1-7])(NT|SA|N|S|H|D|C|♠|♥|♦|♣)(X{0,2})$/.exec(clean);
  if (!m) {
    return contract
      .replace(/NT|SA/gi, ntLabel)
      .replace(/([1-7])S/g, '$1♠')
      .replace(/([1-7])H/g, '$1♥')
      .replace(/([1-7])D/g, '$1♦')
      .replace(/([1-7])C/g, '$1♣');
  }
  const [, niv, strain, dbl] = m;
  const suitSym =
    strain === 'NT' || strain === 'SA' || strain === 'N'
      ? ntLabel
      : strain === 'S' || strain === '♠'
      ? '♠'
      : strain === 'H' || strain === '♥'
      ? '♥'
      : strain === 'D' || strain === '♦'
      ? '♦'
      : '♣';
  return `${niv}${suitSym}${dbl}`;
}

/**
 * Formatteert een PBN/RRS contract- of bodtoken naar Nederlandse notatie met kaartsymbolen (♠, ♥, ♦, ♣, SA).
 */
export function formatRrsContractNl(contract?: string): string {
  return formatRrsContractVoorTaal(contract, 'nl');
}

/**
 * Formatteert een RRS-biedreeks naar gelokaliseerde tokens.
 */
export function formatRrsBiddingTokensVoorTaal(
  bids?: readonly string[],
  taal: 'nl' | 'en' | 'fr' = 'nl'
): string[] {
  if (!bids || bids.length === 0) return [];
  return bids.map((b) => formatRrsContractVoorTaal(b, taal));
}

/**
 * Formatteert een RRS-biedreeks naar Nederlandse tokens met ♠, ♥, ♦, ♣ en SA.
 */
export function formatRrsBiddingTokensNl(bids?: readonly string[]): string[] {
  return formatRrsBiddingTokensVoorTaal(bids, 'nl');
}

/**
 * Bouwt een klassieke 4-koloms bridge-biedtabel ([N, E, S, W]) met '—' voor lege posities vóór de gever.
 */
export function bouwVierKolomsBiedTabel(
  bids?: readonly string[],
  dealer: 'N' | 'E' | 'S' | 'W' = 'N',
  taal: 'nl' | 'en' | 'fr' = 'nl'
): string[][] {
  if (!bids || bids.length === 0) return [];
  const dealerOffset = dealer === 'N' ? 0 : dealer === 'E' ? 1 : dealer === 'S' ? 2 : 3;
  const cells: string[] = [];
  for (let i = 0; i < dealerOffset; i++) {
    cells.push('—');
  }
  for (const bid of bids) {
    cells.push(formatRrsContractVoorTaal(bid, taal));
  }
  const rows: string[][] = [];
  for (let i = 0; i < cells.length; i += 4) {
    rows.push([
      cells[i] ?? '',
      cells[i + 1] ?? '',
      cells[i + 2] ?? '',
      cells[i + 3] ?? '',
    ]);
  }
  return rows;
}

/**
 * Formatteert een RRS uitkomstkaart (bijv. CQ, HA, SK, DJ, HT) naar gelokaliseerde notatie:
 * - NL: A, H, V, B, 10
 * - EN: A, K, Q, J, 10
 * - FR: A, R, D, V, 10
 */
export function formatRrsLeadVoorTaal(
  leadCode?: string,
  taal: 'nl' | 'en' | 'fr' = 'nl'
): string {
  if (!leadCode) return '-';
  const raw = leadCode.trim().toUpperCase();
  if (!raw) return '-';

  let suitChar = raw[0];
  let rankPart = raw.slice(1);

  // Ondersteun eventuele omgekeerde notatie (Rank+Suit zoals QC)
  if (!'SHDC♠♥♦♣'.includes(suitChar) && raw.length >= 2) {
    const last = raw[raw.length - 1];
    if ('SHDC♠♥♦♣'.includes(last)) {
      suitChar = last;
      rankPart = raw.slice(0, -1);
    }
  }

  const suitSym =
    suitChar === 'S' || suitChar === '♠'
      ? '♠'
      : suitChar === 'H' || suitChar === '♥'
      ? '♥'
      : suitChar === 'D' || suitChar === '♦'
      ? '♦'
      : suitChar === 'C' || suitChar === '♣'
      ? '♣'
      : suitChar;

  const rankMapNl: Readonly<Record<string, string>> = {
    A: 'A',
    K: 'H',
    R: 'H',
    Q: 'V',
    D: 'V',
    J: 'B',
    B: 'B',
    T: '10',
    '10': '10',
  };
  const rankMapEn: Readonly<Record<string, string>> = {
    A: 'A',
    K: 'K',
    R: 'K',
    Q: 'Q',
    D: 'Q',
    J: 'J',
    B: 'J',
    T: '10',
    '10': '10',
  };
  const rankMapFr: Readonly<Record<string, string>> = {
    A: 'A',
    K: 'R',
    R: 'R',
    Q: 'D',
    D: 'D',
    J: 'V',
    B: 'V',
    T: '10',
    '10': '10',
  };
  const map = taal === 'en' ? rankMapEn : taal === 'fr' ? rankMapFr : rankMapNl;
  const rankFormatted = map[rankPart] ?? rankPart;
  return `${suitSym}${rankFormatted}`;
}

/**
 * Formatteert een RRS uitkomstkaart (bijv. CQ, HA, SK, DJ, HT) naar Nederlandse notatie (♣V, ♥A, ♠H, ♦B, ♥10).
 */
export function formatRrsLeadNl(leadCode?: string): string {
  return formatRrsLeadVoorTaal(leadCode, 'nl');
}

/**
 * Bouwt gestructureerd maximaal resultaat & parContract uit RRS-velden.
 */
export function buildRrsMaxResult(params: {
  contract?: string;
  declarer?: 'N' | 'S' | 'E' | 'W';
  parScoreNs?: number;
  scoreNs?: number;
  parResult?: string;
  parContract?: string;
  maxResRaw?: string;
}): { maxResult?: RrsMaxResult; parContract?: string } {
  const effectiveParContract = params.parContract ?? params.contract;
  const effectiveParScoreNs = params.parScoreNs ?? params.scoreNs;

  if (!effectiveParContract && !params.maxResRaw && effectiveParScoreNs === undefined) {
    return {};
  }

  let summary: string;
  if (params.maxResRaw && params.maxResRaw.trim().length > 0) {
    summary = params.maxResRaw.trim();
  } else if (effectiveParContract) {
    const contractNl = formatRrsContractNl(effectiveParContract);
    const overtricksStr =
      params.parResult && params.parResult.trim() !== '' && params.parResult.trim() !== '--'
        ? ` (${params.parResult.trim()})`
        : '';
    const scoreStr =
      effectiveParScoreNs !== undefined
        ? ` · ${effectiveParScoreNs > 0 ? `+${effectiveParScoreNs}` : effectiveParScoreNs}`
        : '';
    summary = `${contractNl}${overtricksStr}${scoreStr}`;
  } else {
    summary =
      effectiveParScoreNs !== undefined
        ? `${effectiveParScoreNs > 0 ? `+${effectiveParScoreNs}` : effectiveParScoreNs}`
        : '-';
  }

  return {
    parContract: effectiveParContract ?? params.maxResRaw,
    maxResult: {
      contract: effectiveParContract,
      declarer: params.declarer,
      parScoreNs: effectiveParScoreNs,
      overtricks: params.parResult,
      summary,
    },
  };
}

function parseRrsCardCode(code?: string): Card | null {
  if (!code) return null;
  const raw = code.trim().toUpperCase();
  if (raw.length < 2) return null;

  let suitChar = raw[0];
  let rankPart = raw.slice(1);
  if (!'SHDC♠♥♦♣'.includes(suitChar)) {
    const last = raw[raw.length - 1];
    if ('SHDC♠♥♦♣'.includes(last)) {
      suitChar = last;
      rankPart = raw.slice(0, -1);
    }
  }

  const kleurMap: Readonly<Record<string, Kleur>> = {
    S: Kleur.Schoppen,
    '♠': Kleur.Schoppen,
    H: Kleur.Harten,
    '♥': Kleur.Harten,
    D: Kleur.Ruiten,
    '♦': Kleur.Ruiten,
    C: Kleur.Klaveren,
    '♣': Kleur.Klaveren,
  };
  const rangMap: Readonly<Record<string, Rang>> = {
    A: Rang.Aas,
    K: Rang.Heer,
    R: Rang.Heer,
    Q: Rang.Vrouw,
    D: Rang.Vrouw,
    J: Rang.Boer,
    B: Rang.Boer,
    T: Rang.Tien,
    '10': Rang.Tien,
    '9': Rang.Negen,
    '8': Rang.Acht,
    '7': Rang.Zeven,
    '6': Rang.Zes,
    '5': Rang.Vijf,
    '4': Rang.Vier,
    '3': Rang.Drie,
    '2': Rang.Twee,
  };

  const kleur = kleurMap[suitChar];
  const rang = rangMap[rankPart];
  if (!kleur || !rang) return null;
  return { kleur, rang };
}

function parseRrsFinalContract(
  contractStr?: string,
  declarer?: 'N' | 'S' | 'E' | 'W'
): FinalContract | null {
  if (!contractStr) return null;
  const clean = contractStr.trim().toUpperCase();
  if (!clean || clean === 'PASS' || clean === 'AP') return null;

  const m = /^([1-7])(NT|SA|N|S|H|D|C|♠|♥|♦|♣)(X{0,2})/.exec(clean);
  if (!m) return null;
  const strain = m[2];
  const dbl = m[3];

  const suit: FinalContract['suit'] =
    strain === 'NT' || strain === 'SA' || strain === 'N'
      ? 'notrump'
      : strain === 'S' || strain === '♠'
      ? 'spades'
      : strain === 'H' || strain === '♥'
      ? 'hearts'
      : strain === 'D' || strain === '♦'
      ? 'diamonds'
      : 'clubs';

  const declarerMap: Readonly<Record<'N' | 'S' | 'E' | 'W', Speler>> = {
    N: 'north',
    E: 'east',
    S: 'south',
    W: 'west',
  };

  const resolvedDeclarer: Speler = declarer ? declarerMap[declarer] : 'south';
  const resolvedLevel = Number(m[1]) as BodNiveau;

  return {
    bod: {
      bieder: resolvedDeclarer,
      niveau: resolvedLevel,
      kleur: suit,
    },
    level: resolvedLevel,
    suit,
    isDouble: dbl === 'X',
    isRedouble: dbl === 'XX',
    declarer: resolvedDeclarer,
  };
}

/**
 * Converteert een HistoricalBoard (incl. RRS-aanbevelingen) naar een CompletedGame
 * zodat deze direct heropend kan worden in de Analysetafel (Kaartentafel / Replay & DDS).
 */
export function historicalBoardToCompletedGame(
  board: HistoricalBoard,
  tournamentTitle?: string
): CompletedGame {
  const pbnToNl: Readonly<Record<'N' | 'E' | 'S' | 'W', SpelerWindrichting>> = {
    N: 'Noord',
    E: 'Oost',
    S: 'Zuid',
    W: 'West',
  };
  const nextDealer: Readonly<Record<'N' | 'E' | 'S' | 'W', 'N' | 'E' | 'S' | 'W'>> = {
    N: 'E',
    E: 'S',
    S: 'W',
    W: 'N',
  };

  const biddingTokens =
    board.recommendedBidding && board.recommendedBidding.length > 0
      ? board.recommendedBidding
      : board.bids;
  const biedverloop =
    biddingTokens && biddingTokens.length > 0
      ? parsePbnBiedreeksNaarBids(biddingTokens, board.dealer)
      : [];

  const contractPbn = board.maxResult?.contract ?? board.parContract ?? board.contract;
  const declarerPbn = board.maxResult?.declarer ?? board.declarer;
  const parsedContract = parseRrsFinalContract(contractPbn, declarerPbn);
  const leider: SpelerWindrichting | null = declarerPbn ? pbnToNl[declarerPbn] : null;
  const gever = pbnToNl[board.dealer];
  const isRondgepast = parsedContract === null && biedverloop.length >= 4;

  const contractString = parsedContract
    ? `${formatRrsContractNl(contractPbn)}${leider ? ` (${leider})` : ''}`
    : isRondgepast
    ? 'Rondgepast'
    : 'Vrij spel';

  // Als de aanbevolen uitkomstkaart geldig is en in de hand van de uitkomer zit,
  // voegen we slag 1 met alleen die uitkomstkaart toe zodat de Analysetafel ermee kan starten.
  const slagen: CompletedTrick[] = [];
  const leadCard = parseRrsCardCode(board.recommendedLead);
  if (leadCard && declarerPbn) {
    const openingLeaderPbn = nextDealer[declarerPbn];
    const openingLeaderNl = pbnToNl[openingLeaderPbn];
    const leaderKey: Speler =
      openingLeaderPbn === 'N'
        ? 'north'
        : openingLeaderPbn === 'E'
        ? 'east'
        : openingLeaderPbn === 'S'
        ? 'south'
        : 'west';
    const hasLeadCard = board.deal[leaderKey]?.some(
      (c) => c.kleur === leadCard.kleur && String(c.rang) === String(leadCard.rang)
    );
    if (hasLeadCard) {
      const troefKleur: Kleur | null =
        parsedContract && parsedContract.suit !== 'notrump'
          ? (parsedContract.suit === 'spades'
              ? Kleur.Schoppen
              : parsedContract.suit === 'hearts'
              ? Kleur.Harten
              : parsedContract.suit === 'diamonds'
              ? Kleur.Ruiten
              : Kleur.Klaveren)
          : null;
      slagen.push({
        slagNummer: 1,
        leadKleur: leadCard.kleur,
        troefKleur,
        winnaar: openingLeaderNl,
        uitkomst: openingLeaderNl,
        kaarten: [
          {
            speler: openingLeaderNl,
            kaart: leadCard,
          },
        ],
      });
    }
  }

  const tricksMade =
    board.tricksMade ?? (parsedContract ? parsedContract.level + 6 : 0);
  const score = board.scoreNs ?? board.maxResult?.parScoreNs ?? 0;

  return {
    id: `rrs-replay-b${board.boardNumber}-${Date.now()}`,
    timestamp: Date.now(),
    boardNumber: board.boardNumber,
    contract: parsedContract,
    contractString,
    leider,
    tricksMade,
    score,
    vulnerability: board.vulnerability,
    isRondgepast,
    deal: {
      north: [...board.deal.north],
      east: [...board.deal.east],
      south: [...board.deal.south],
      west: [...board.deal.west],
    },
    biedverloop,
    slagen,
    gever,
    toernooiNaam: tournamentTitle,
  };
}

function parseMultiplicity(rij: PbnScoreTableRow): number {
  const raw = rij.rawColumns?.Multiplicity;
  if (!raw) return 1;
  const parsed = parseInt(raw.trim(), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
}

/**
 * Bouwt een RrsFrequencyRow-lijst op basis van zaalresultaten (bijv. uit PBN [ScoreTable] of BBO .lin).
 * Gebruikt de opgegeven Percentage_NS indien aanwezig, of berekent exacte matchpoint-percentages conform WBF Law 78A.
 */
export function bouwFrequentiestaatUitZaalResultaten(
  rows: readonly PbnScoreTableRow[]
): RrsFrequencyRow[] {
  const geldigeRijen = rows.filter((r): r is PbnScoreTableRow & { scoreNs: number } =>
    typeof r.scoreNs === 'number' && !Number.isNaN(r.scoreNs)
  );
  if (geldigeRijen.length === 0) return [];

  const mults = geldigeRijen.map(parseMultiplicity);
  const totaalAantal = mults.reduce((acc, m) => acc + m, 0);
  // Law 78A (Matchpoint Scoring): maxMatchpoints = 2 * (n - 1)
  const maxMp = 2 * (totaalAantal - 1);

  interface Groep {
    scoreNs: number;
    freq: number;
    explicietePctSum: number;
    explicietePctWeight: number;
  }

  const groepen = new Map<number, Groep>();
  for (let i = 0; i < geldigeRijen.length; i++) {
    const rij = geldigeRijen[i];
    const mult = mults[i];

    const bestaand = groepen.get(rij.scoreNs);
    if (bestaand) {
      bestaand.freq += mult;
      if (rij.percentageNs !== undefined) {
        bestaand.explicietePctSum += rij.percentageNs * mult;
        bestaand.explicietePctWeight += mult;
      }
    } else {
      groepen.set(rij.scoreNs, {
        scoreNs: rij.scoreNs,
        freq: mult,
        explicietePctSum: rij.percentageNs !== undefined ? rij.percentageNs * mult : 0,
        explicietePctWeight: rij.percentageNs !== undefined ? mult : 0,
      });
    }
  }

  const gesorteerd = Array.from(groepen.values()).sort((a, b) => b.scoreNs - a.scoreNs);
  let cumulatieveLagereFreq = totaalAantal;

  return gesorteerd.map((g) => {
    cumulatieveLagereFreq -= g.freq;
    const mpPerPaar = 2 * cumulatieveLagereFreq + (g.freq - 1);
    const berekendPctNs =
      maxMp > 0 ? Math.round((mpPerPaar / maxMp) * 1000) / 10 : 50.0;

    const pctNs =
      g.explicietePctWeight > 0
        ? Math.round((g.explicietePctSum / g.explicietePctWeight) * 10) / 10
        : berekendPctNs;
    const pctEw = Math.round((100 - pctNs) * 10) / 10;

    return {
      freq: g.freq,
      scoreNs: g.scoreNs,
      scoreEw: -g.scoreNs,
      pctNs,
      pctEw,
    };
  });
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

  const boards: HistoricalBoard[] = tourData.boards.map((b) => {
    const commentary = opmakenEducatiefCommentaar(b.commentNl ?? b.commentFr ?? b.comment);
    const { maxResult, parContract } = buildRrsMaxResult({
      contract: b.contract,
      declarer: b.declarer,
      parScoreNs: b.parScoreNs,
      scoreNs: b.scoreNs,
      parResult: b.parResult,
      parContract: b.parContract,
      maxResRaw: b.maxResRaw,
    });
    return {
      boardNumber: b.boardNumber,
      deal: b.deal,
      dealer: b.dealer,
      vulnerability: b.vulnerability,
      bids: b.bids,
      contract: b.contract,
      declarer: b.declarer,
      tricksMade: b.nrTricks,
      scoreNs: b.scoreNs,
      comment: b.comment,
      commentFr: b.commentFr ?? b.comment,
      commentNl: b.commentNl ?? commentary,
      commentEn: b.commentEn,
      recommendedBidding: b.bids,
      recommendedLead: b.recommendedLead,
      maxResult,
      parContract,
      commentary,
      frequencies: b.frequencies,
    };
  });

  const totalResultRows = boards.reduce(
    (sum, b) =>
      sum +
      (b.frequencies.length > 0
        ? b.frequencies.reduce((acc, f) => acc + f.freq, 0)
        : b.scoreNs !== undefined || b.contract
        ? 1
        : 0),
    0
  );
  const heeftResultaten = totalResultRows > 0;

  const resolvedTitle = title ?? tourData.event ?? 'Historisch Toernooi';
  const source = detectTournamentSourceFromMetadata({
    phpFrdon: tourData.phpFrdon,
    event: tourData.event,
    title: resolvedTitle,
  });

  return {
    id,
    title: resolvedTitle,
    event: tourData.event ?? 'Simultaan Toernooi',
    date: tourData.date,
    numBoards: tourData.numBoards ?? boards.length,
    pairsCount: tourData.pairs,
    sourceFormat: 'rrs',
    source,
    sourceSite: tourData.phpFrdon,
    heeftResultaten,
    totalResultRows,
    boards,
  };
}

/**
 * Converteert een PBN tekst-bestand naar een HistoricalTournament model.
 * Ondersteunt zowel pure PBN-handenbestanden als PBN-bestanden met [ScoreTable] en resultaattags.
 */
export function createHistoricalTournamentFromPbn(
  pbnText: string,
  id = 'pbn-toernooi',
  title?: string
): HistoricalTournament {
  const rawDeals = parsePBN(pbnText);
  const deals = rawDeals.filter(
    (d) => d.hands.north || d.hands.east || d.hands.south || d.hands.west
  );
  if (deals.length === 0) {
    throw new Error('Geen geldige PBN-tekst ontvangen of geen deals gevonden.');
  }

  let totalResultRows = 0;

  const boards: HistoricalBoard[] = deals.map((d, index) => {
    const getTag = (name: string): string | undefined =>
      d.tags.find((t) => t.name.toUpperCase() === name.toUpperCase())?.value;

    const boardNumber = d.board ?? (getTag('BOARD') ? parseInt(getTag('BOARD')!, 10) : index + 1);
    const dealer = (d.dealer ?? getTag('DEALER')?.[0]?.toUpperCase() ?? 'N') as 'N' | 'S' | 'E' | 'W';
    const vulnerability = (d.vulnerable ?? getTag('VULNERABLE') ?? 'None') as 'None' | 'NS' | 'EW' | 'All';

    const deal: Deal = {
      north: parseHandNaarKaarten(d.hands.north ?? ''),
      east: parseHandNaarKaarten(d.hands.east ?? ''),
      south: parseHandNaarKaarten(d.hands.south ?? ''),
      west: parseHandNaarKaarten(d.hands.west ?? ''),
    };

    const rawContractTag = getTag('CONTRACT');
    const rawResultTag = getTag('RESULT') ?? d.result;
    const rawDeclarerTag = (getTag('DECLARER')?.[0]?.toUpperCase() as 'N' | 'S' | 'E' | 'W') ?? undefined;
    const scoreNsTag = getTag('SCORE');

    let scoreNs: number | undefined;
    if (scoreNsTag) {
      const match = scoreNsTag.match(/NS\s*([+-]?\d+)/i) || scoreNsTag.match(/([+-]?\d+)/);
      if (match) {
        scoreNs = parseInt(match[1], 10);
      }
    }

    const parsedTricks =
      rawResultTag && /^\d+$/.test(rawResultTag.trim())
        ? parseInt(rawResultTag.trim(), 10)
        : undefined;

    if (scoreNs === undefined && rawContractTag && rawContractTag !== '-') {
      scoreNs = berekenScoreUitContractEnSlagen(
        rawContractTag,
        rawDeclarerTag,
        parsedTricks,
        vulnerability
      );
    }

    const tableResults = d.scoreTable && d.scoreTable.length > 0 ? [...d.scoreTable] : undefined;
    const frequencies = tableResults ? bouwFrequentiestaatUitZaalResultaten(tableResults) : [];

    const hoofdRij = tableResults?.[0];
    const contract =
      (rawContractTag && rawContractTag !== '-' ? rawContractTag : undefined) ??
      hoofdRij?.contract;
    const declarer = rawDeclarerTag ?? hoofdRij?.declarer;
    const effectieveScoreNs = scoreNs ?? frequencies[0]?.scoreNs ?? hoofdRij?.scoreNs;
    const tricksMade = parsedTricks ?? hoofdRij?.result;

    if (frequencies.length > 0) {
      totalResultRows += frequencies.reduce((acc, f) => acc + f.freq, 0);
    } else if (tableResults && tableResults.length > 0) {
      totalResultRows += tableResults.length;
    } else if (
      (rawContractTag && rawContractTag !== '-') ||
      (rawResultTag && rawResultTag !== '-') ||
      scoreNs !== undefined
    ) {
      totalResultRows += 1;
    }

    // PBN 2.1 kent geen taalspecifieke [Comment_NL]/[Comment_EN]/[Comment_FR]-tags;
    // alleen standaard PBN-commentaar ({...} / [Note "..."], verzameld in d.comment) wordt ingelezen.
    // Taalspecifieke commentaartags (comment_NL/EN/FR) zijn voorbehouden aan .rrs-bestanden.
    const standaardPbnCommentaar = d.comment?.trim() || undefined;
    const comment = standaardPbnCommentaar
      ? opmakenEducatiefCommentaar(standaardPbnCommentaar, 'nl')
      : undefined;
    const commentFr = standaardPbnCommentaar
      ? opmakenEducatiefCommentaar(standaardPbnCommentaar, 'fr')
      : undefined;

    const sectionTag = getTag('SECTION') ?? getTag('LIJN') ?? getTag('LINE');
    const cleanSection =
      sectionTag && sectionTag.trim() !== '' && sectionTag.trim() !== '-' && sectionTag.trim() !== '#'
        ? sectionTag.trim()
        : undefined;

    return {
      boardNumber,
      deal,
      dealer,
      vulnerability,
      bids: d.bids ?? [],
      contract,
      declarer,
      tricksMade,
      scoreNs: effectieveScoreNs,
      comment,
      commentFr,
      players: d.players,
      section: cleanSection,
      tableResults,
      frequencies,
    };
  });

  const firstEvent =
    deals[0]?.tags.find((t) => t.name.toUpperCase() === 'EVENT')?.value ??
    rawDeals[0]?.tags.find((t) => t.name.toUpperCase() === 'EVENT')?.value;
  const firstDate =
    deals[0]?.tags.find((t) => t.name.toUpperCase() === 'DATE')?.value ??
    rawDeals[0]?.tags.find((t) => t.name.toUpperCase() === 'DATE')?.value;
  const firstScoring =
    deals[0]?.tags.find((t) => t.name.toUpperCase() === 'SCORING')?.value ??
    rawDeals[0]?.tags.find((t) => t.name.toUpperCase() === 'SCORING')?.value;

  const scoringType: 'matchpoints' | 'imp' | undefined =
    firstScoring?.toUpperCase() === 'IMP' ||
    id.toLowerCase().includes('imp') ||
    id.toLowerCase().includes('viertallen') ||
    firstEvent?.toLowerCase().includes('imp') ||
    firstEvent?.toLowerCase().includes('viertallen')
      ? 'imp'
      : undefined;

  const firstSite =
    deals[0]?.tags.find((t) => t.name.toUpperCase() === 'SITE')?.value ??
    rawDeals[0]?.tags.find((t) => t.name.toUpperCase() === 'SITE')?.value;
  const resolvedTitle = title ?? firstEvent ?? 'PBN Toernooi';
  const source = detectTournamentSourceFromMetadata({
    site: firstSite,
    event: firstEvent,
    title: resolvedTitle,
  });

  return {
    id,
    title: resolvedTitle,
    event: firstEvent ?? 'PBN Handenbestand',
    date: firstDate,
    numBoards: boards.length,
    sourceFormat: 'pbn',
    source,
    sourceSite: firstSite,
    heeftResultaten: totalResultRows > 0,
    totalResultRows,
    scoringType,
    boards,
  };
}

/**
 * Converteert een BBO .lin tekst naar een HistoricalTournament model.
 */
export function createHistoricalTournamentFromLin(
  linText: string,
  id = 'lin-toernooi',
  title?: string
): HistoricalTournament {
  const linDeals = parseLIN(linText);
  if (linDeals.length === 0) {
    throw new Error('Geen geldige LIN: geen spellen gevonden in BBO-bestand.');
  }

  // Groepeer op spelnummer zodat Open/Closed kamer of meerdere tafels per spel gecombineerd worden
  const perBord = new Map<number, typeof linDeals>();
  for (let i = 0; i < linDeals.length; i++) {
    const ld = linDeals[i];
    const bNum = ld.board ?? i + 1;
    const lijst = perBord.get(bNum);
    if (lijst) {
      lijst.push(ld);
    } else {
      perBord.set(bNum, [ld]);
    }
  }

  let totalResultRows = 0;
  const boards: HistoricalBoard[] = [];

  for (const [boardNumber, groep] of perBord.entries()) {
    const eerste = groep[0];
    const tableResults: PbnScoreTableRow[] = [];

    for (let idx = 0; idx < groep.length; idx++) {
      const item = groep[idx];
      const heeftUitslag =
        item.scoreNs !== undefined ||
        item.tricksMade !== undefined ||
        Boolean(item.resultCode);

      if (heeftUitslag) {
        tableResults.push({
          table: idx + 1,
          pairNs: item.room === 'open' ? 'Open NZ' : item.room === 'closed' ? 'Gesloten NZ' : `Tafel ${idx + 1} NZ`,
          pairEw: item.room === 'open' ? 'Open OW' : item.room === 'closed' ? 'Gesloten OW' : `Tafel ${idx + 1} OW`,
          namesNs:
            item.players?.north && item.players?.south
              ? `${item.players.north} - ${item.players.south}`
              : undefined,
          namesEw:
            item.players?.east && item.players?.west
              ? `${item.players.east} - ${item.players.west}`
              : undefined,
          contract: item.contract,
          declarer: item.declarer,
          result: item.tricksMade,
          scoreNs: item.scoreNs,
          scoreEw: item.scoreNs !== undefined ? -item.scoreNs : undefined,
        });
      }
    }

    totalResultRows += tableResults.length;
    const frequencies = bouwFrequentiestaatUitZaalResultaten(tableResults);

    boards.push({
      boardNumber,
      deal: eerste.deal,
      dealer: eerste.dealer ?? 'N',
      vulnerability: eerste.vulnerability ?? 'None',
      bids: eerste.bids,
      contract: eerste.contract,
      declarer: eerste.declarer,
      tricksMade: eerste.tricksMade,
      scoreNs: eerste.scoreNs,
      players: eerste.players,
      tableResults: tableResults.length > 0 ? tableResults : undefined,
      frequencies,
    });
  }

  const eventName = linDeals[0]?.event ?? 'BBO LIN Toernooi';

  return {
    id,
    title: title ?? eventName,
    event: eventName,
    numBoards: boards.length,
    sourceFormat: 'lin',
    heeftResultaten: totalResultRows > 0,
    totalResultRows,
    boards,
  };
}

/**
 * Converteert een Duplimate of Dealmaster Pro `.dlm` tekst naar een HistoricalTournament model.
 */
export function createHistoricalTournamentFromDlm(
  dlmText: string,
  id = 'dlm-toernooi',
  title?: string
): HistoricalTournament {
  if (isDuplimateDlm(dlmText)) {
    const doc = parseDuplimateDlm(dlmText);
    const boards: HistoricalBoard[] = doc.boards.map((b) => ({
      boardNumber: b.boardNumber,
      deal: b.deal,
      dealer: b.dealer,
      vulnerability: b.vulnerable,
      bids: [],
      frequencies: [],
    }));

    return {
      id,
      title: title ?? doc.title,
      event: doc.eventName,
      numBoards: boards.length,
      sourceFormat: 'dlm',
      heeftResultaten: false,
      totalResultRows: 0,
      boards,
    };
  }

  const eersteSpelState = importeerVanDlm(dlmText);
  const heeftRes = Boolean(eersteSpelState.contract);
  return {
    id,
    title: title ?? eersteSpelState.event ?? 'Dealmaster Pro Spel',
    event: eersteSpelState.event ?? 'Dealmaster Pro',
    numBoards: 1,
    sourceFormat: 'dlm',
    heeftResultaten: heeftRes,
    totalResultRows: heeftRes ? 1 : 0,
    boards: [
      {
        boardNumber: eersteSpelState.board ?? 1,
        deal: eersteSpelState.deal,
        dealer: eersteSpelState.dealer ?? 'N',
        vulnerability: eersteSpelState.vulnerable ?? 'None',
        bids: eersteSpelState.bids ?? [],
        contract: eersteSpelState.contract,
        declarer: eersteSpelState.declarer,
        frequencies: [],
      },
    ],
  };
}

function maakImportToernooiId(formaat: BestandsFormaat, tekst: string, bestandsnaam?: string): string {
  let hash = 2166136261;
  for (let i = 0; i < tekst.length; i++) {
    hash ^= tekst.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const hexHash = (hash >>> 0).toString(16);
  const schoneNaam = bestandsnaam
    ? bestandsnaam
        .replace(/\.[^.]+$/, '')
        .toLowerCase()
        .replace(/[^a-z0-9-_]+/g, '-')
        .replace(/^-+|-+$/g, '')
    : formaat;
  return `${formaat}-${schoneNaam || formaat}-${hexHash}`;
}

/**
 * Uniforme detectie en parsing voor PBN, LIN, RRS en DLM bestanden.
 * Bepaalt eenduidig of een bestand uitslagen bevat (`heeftResultaten: boolean`) en levert zowel
 * de Speeltafel-states als het HistoricalTournament-model op.
 */
export function analyseerEnParseImportBestand(
  tekst: string,
  opties?: { formaat?: 'auto' | BestandsFormaat; bestandsnaam?: string }
): GeimporteerdBestandResultaat {
  if (!tekst || tekst.trim() === '') {
    throw new Error('Voer a.u.b. een bestand in of plak tekst in het invoerveld.');
  }

  const gekozenFormaat = opties?.formaat ?? 'auto';
  const formaat: BestandsFormaat =
    gekozenFormaat === 'auto' ? detecteerBestandsFormaat(tekst) : gekozenFormaat;
  const uniekId = maakImportToernooiId(formaat, tekst, opties?.bestandsnaam);

  if (formaat === 'rrs') {
    const tournament = createHistoricalTournamentFromRrs(tekst, uniekId);
    if (tournament.boards.length === 0) {
      throw new Error('Geen geldige RRS: geen spellen gevonden in het bestand.');
    }
    const alleSpelStates: SpelState[] = tournament.boards.map((_, idx) =>
      importeerVanRrs(tekst, idx)
    );
    return {
      formaat: 'rrs',
      bestandsnaam: opties?.bestandsnaam,
      heeftResultaten: tournament.heeftResultaten ?? true,
      aantalSpellen: tournament.boards.length,
      aantalUitslagen: tournament.totalResultRows ?? tournament.boards.length,
      eersteSpelState: alleSpelStates[0],
      alleSpelStates,
      tournament,
    };
  }

  if (formaat === 'lin') {
    const alleSpelStates = importeerAlleVanLin(tekst);
    const tournament = createHistoricalTournamentFromLin(tekst, uniekId);
    return {
      formaat: 'lin',
      bestandsnaam: opties?.bestandsnaam,
      heeftResultaten: tournament.heeftResultaten ?? false,
      aantalSpellen: tournament.boards.length,
      aantalUitslagen: tournament.totalResultRows ?? 0,
      eersteSpelState: alleSpelStates[0],
      alleSpelStates,
      tournament,
    };
  }

  if (formaat === 'dlm') {
    const tournament = createHistoricalTournamentFromDlm(tekst, uniekId);
    const alleSpelStates = importeerAlleVanDlm(tekst);
    const eersteSpelState = alleSpelStates[0];
    return {
      formaat: 'dlm',
      bestandsnaam: opties?.bestandsnaam,
      heeftResultaten: tournament.heeftResultaten ?? false,
      aantalSpellen: tournament.boards.length,
      aantalUitslagen: tournament.totalResultRows ?? 0,
      eersteSpelState,
      alleSpelStates,
      tournament,
    };
  }

  // Standaard: PBN
  const alleSpelStates = importeerAlleVanPbn(tekst);
  const tournament = createHistoricalTournamentFromPbn(tekst, uniekId);
  return {
    formaat: 'pbn',
    bestandsnaam: opties?.bestandsnaam,
    heeftResultaten: tournament.heeftResultaten ?? false,
    aantalSpellen: tournament.boards.length,
    aantalUitslagen: tournament.totalResultRows ?? 0,
    eersteSpelState: alleSpelStates[0],
    alleSpelStates,
    tournament,
  };
}

/**
 * Vergelijkt een behaalde score (score NS) met de frequentiestaat van een bord.
 * Bij afwezigheid van RRS-frequentiestaten schakelt de motor automatisch over naar de DDS-benchmark.
 */
export function evaluateScoreAgainstFrequency(
  board: HistoricalBoard,
  scoreNs: number
): ScoreFrequencyResult {
  const scoreEw = -scoreNs;
  const freqs = board.frequencies;

  // ALS er GEEN frequentiestaten zijn (bijv. PBN import), activeer automatisch de DDS-benchmark
  if (!freqs || freqs.length === 0) {
    const ddsOptimum = bepaalOptimaalContractVanDeal(board.deal, board.vulnerability);
    const optimum = ddsOptimum.algemeenOptimum;

    // Bereken par-score vanuit Noord-Zuid perspectief
    let parScoreNs = 0;
    if (optimum.partij === 'Noord-Zuid') {
      parScoreNs = optimum.score;
    } else if (optimum.partij === 'Oost-West') {
      parScoreNs = -optimum.score;
    }

    const diff = scoreNs - parScoreNs;
    let matchpointPctNs = 50.0;

    let rankSummary = '';
    if (diff === 0) {
      matchpointPctNs = 60.0;
      rankSummary = `DDS-Benchmark: Par-score behaald (${parScoreNs >= 0 ? '+' : ''}${parScoreNs} pt | Optimum: ${optimum.contractTekst})`;
    } else if (diff > 0) {
      matchpointPctNs = Math.min(100.0, Math.round((60.0 + Math.min(40.0, diff / 10)) * 10) / 10);
      rankSummary = `DDS-Benchmark: Par-score overtroffen (+${diff} pt vs Par ${parScoreNs >= 0 ? '+' : ''}${parScoreNs} pt | Optimum: ${optimum.contractTekst})`;
    } else {
      matchpointPctNs = Math.max(0.0, Math.round(Math.max(0.0, 60.0 + diff / 10) * 10) / 10);
      rankSummary = `DDS-Benchmark: Onder Par-score (${diff} pt vs Par ${parScoreNs >= 0 ? '+' : ''}${parScoreNs} pt | Optimum: ${optimum.contractTekst})`;
    }

    const matchpointPctEw = Math.round((100.0 - matchpointPctNs) * 10) / 10;

    const educationalHint =
      board.commentNl && board.commentNl !== 'Geen educatief commentaar beschikbaar voor dit bord.'
        ? board.commentNl
        : `DDS-Analyse: Het mathematisch optimale contract op dit spel is ${optimum.contractTekst} (${optimum.samenvatting}).`;

    return {
      scoreNs,
      scoreEw,
      matchpointPctNs,
      matchpointPctEw,
      matchedRow: null,
      rankSummary,
      rankSummaryMeta: {
        kind: diff === 0 ? 'dds_par' : diff > 0 ? 'dds_above' : 'dds_below',
        diff,
        parScoreNs,
        optimumContract: optimum.contractTekst,
      },
      educationalHint,
      isDdsFallback: true,
      ddsParScoreNs: parScoreNs,
      ddsOptimumText: optimum.contractTekst,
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
      rankSummaryMeta: {
        kind: 'exact',
        pairCount: exactMatch.freq,
        pctNs: exactMatch.pctNs,
      },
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
      rankSummaryMeta: {
        kind: 'top',
        pctNs: 100.0,
      },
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
      rankSummaryMeta: {
        kind: 'zero',
        pctNs: 0.0,
      },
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
    rankSummaryMeta: {
      kind: 'interpolated',
      pctNs: interpolatedPctNs,
    },
    educationalHint: board.commentNl ?? 'Geen toelichting beschikbaar.',
  };
}
