/**
 * Sessie 178: Lokale .rrs-bestandslader & parser.
 *
 * Grondslag:
 * // Law 78A (Matchpoint scoring) & Law 78B (International Matchpoint scoring)
 * // Law 2 (The Pack - Rank of Cards and Suits)
 *
 * Ondersteunt robuuste lokale parsing van .rrs toernooibestanden (Roy René Simultané en
 * vergelijkbare clubtoernooien) inclusief automatische tekencodering (UTF-8 vs Windows-1252),
 * paren- en viertallen-/IMP-herkenning en kamerresultaten.
 */

import type { Deal, Card } from '../types/cards';
import type {
  HistoricalBoard,
  HistoricalTournament,
} from './tournament/historicalTournament';
import type { RrsFrequencyRow } from '../utils/importers/rrsImporter';
import type { PbnScoreTableRow } from '../types/pbn';
import {
  parseHandNaarKaarten,
  spelerNaarPbnRichting,
} from './pbn';
import {
  buildRrsMaxResult,
  opmakenEducatiefCommentaar,
} from './tournament/historicalTournament';
import { detectTournamentSourceFromMetadata } from './tournament/bridgePlusAttribution';

/**
 * Decodeert bestandsbytes (ArrayBuffer of Uint8Array) met automatische herkenning
 * van UTF-8 vs. Windows-1252 / ISO-8859-1 (zodat trema's zoals ë, ï, é en accenten
 * nooit verminkt raken).
 */
export function decodeRrsBytes(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);

  // Verwijder optionele UTF-8 BOM indien aanwezig (0xEF, 0xBB, 0xBF)
  let startOffset = 0;
  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    startOffset = 3;
  }

  const effectiveBytes = startOffset > 0 ? bytes.subarray(startOffset) : bytes;

  // Probeer eerst strict UTF-8
  try {
    const utf8Decoder = new TextDecoder('utf-8', { fatal: true });
    return utf8Decoder.decode(effectiveBytes);
  } catch {
    // Val terug op Windows-1252 voor klassieke Europese toernooibestanden
    const winDecoder = new TextDecoder('windows-1252');
    return winDecoder.decode(effectiveBytes);
  }
}

/**
 * Normaliseert kwetsbaarheid uit Nederlandse, Franse of Engelse tekst.
 */
export function parseRrsVulnerability(val?: string): 'None' | 'NS' | 'EW' | 'All' {
  if (!val) return 'None';
  const v = val.trim().toUpperCase();
  if (v === 'NS' || v === 'N-S' || v === 'NZ' || v === 'N-Z') return 'NS';
  if (v === 'EW' || v === 'E-W' || v === 'OW' || v === 'O-W') return 'EW';
  if (v === 'ALL' || v === 'BOTH' || v === 'ALLEN' || v === 'TOUS' || v === 'TOUT') return 'All';
  return 'None';
}

/**
 * Normaliseert windrichting / gever.
 */
export function parseRrsDealer(val?: string): 'N' | 'S' | 'E' | 'W' {
  if (!val) return 'N';
  const v = val.trim().toUpperCase();
  if (v.startsWith('N')) return 'N';
  if (v.startsWith('O') || v.startsWith('E')) return 'E';
  if (v.startsWith('Z') || v.startsWith('S')) return 'S';
  if (v.startsWith('W')) return 'W';
  return 'N';
}

/**
 * Detecteert of een .rrs bestand paren- (matchpoints) of viertallentelling (IMP) gebruikt.
 */
export function detecteerRrsScoringType(content: string): 'matchpoints' | 'imp' {
  // 1. Expliciete scoring- of toernooitags
  if (/^scoring\s*=\s*(imp|viertallen|teams)/mi.test(content)) return 'imp';
  if (/^type\s*=\s*(imp|viertallen|teams)/mi.test(content)) return 'imp';

  // 2. Event- of toernooinaam indicaties
  const eventMatch = /^event\s*=\s*(.*)$/mi.exec(content);
  if (eventMatch) {
    const ev = eventMatch[1].toLowerCase();
    if (ev.includes('viertallen') || ev.includes('imp') || ev.includes('teams') || ev.includes('butler')) {
      return 'imp';
    }
  }

  // 3. Aanwezigheid van Open en Gesloten kamer tags in de spellen
  if (/open_contract/i.test(content) && /closed_contract/i.test(content)) return 'imp';
  if (/open_score/i.test(content) && /closed_score/i.test(content)) return 'imp';
  if (/room\s*=\s*open/i.test(content) && /room\s*=\s*closed/i.test(content)) return 'imp';

  return 'matchpoints';
}

function parseRrsBidToken(rawToken: string): string {
  const token = rawToken.trim().toUpperCase();
  if (token === '' || token === 'P' || token === 'PASS' || token === '-') {
    return 'Pass';
  }
  if (token === 'X' || token === 'DBL') {
    return 'X';
  }
  if (token === 'XX' || token === 'REDBL') {
    return 'XX';
  }
  return token.replace(/SA$/i, 'NT');
}

function parseRrsBidding(biddingStr: string): string[] {
  if (!biddingStr) return [];
  const parts = biddingStr.split('^').map((p) => p.trim()).filter((p) => p.length > 0);
  return parts.map(parseRrsBidToken);
}

function parseFrequencyRow(line: string): RrsFrequencyRow | null {
  const parts = line.split('^').map((p) => p.trim());
  if (parts.length < 5) return null;

  const freq = parseInt(parts[0], 10);
  const rawNs = parseInt(parts[1], 10);
  const rawEw = parseInt(parts[2], 10);
  const pctNs = parseFloat(parts[3].replace(',', '.'));
  const pctEw = parseFloat(parts[4].replace(',', '.'));

  if (Number.isNaN(freq) || Number.isNaN(pctNs)) return null;

  const scoreNs = !Number.isNaN(rawNs) && rawNs !== 0 ? rawNs : (!Number.isNaN(rawEw) && rawEw !== 0 ? -rawEw : 0);
  const scoreEw = -scoreNs;

  const row: RrsFrequencyRow = {
    freq,
    scoreNs,
    scoreEw,
    pctNs,
    pctEw,
  };

  if (parts[5]) row.nsDimp = parseInt(parts[5], 10);
  if (parts[6]) row.ewDimp = parseInt(parts[6], 10);
  if (parts[7]) row.nsPimp = parseInt(parts[7], 10);
  if (parts[8]) row.ewPimp = parseInt(parts[8], 10);

  return row;
}

interface RawRrsBoardData {
  boardNumber: number;
  deal?: Deal;
  dealer?: 'N' | 'S' | 'E' | 'W';
  vulnerability?: 'None' | 'NS' | 'EW' | 'All';
  biddingRaw?: string;
  contract?: string;
  declarer?: 'N' | 'S' | 'E' | 'W';
  nrTricks?: number;
  scoreNs?: number;
  comment?: string;
  commentFr?: string;
  commentNl?: string;
  commentEn?: string;
  recommendedLead?: string;
  parScoreNs?: number;
  parResult?: string;
  parContract?: string;
  maxResRaw?: string;
  frequencies: RrsFrequencyRow[];
  openContract?: string;
  openDeclarer?: 'N' | 'S' | 'E' | 'W';
  openScoreNs?: number;
  openTricks?: number;
  closedContract?: string;
  closedDeclarer?: 'N' | 'S' | 'E' | 'W';
  closedScoreNs?: number;
  closedTricks?: number;
}

/**
 * Parset een .rrs bestand (string of ArrayBuffer/Uint8Array) naar een HistoricalTournament model.
 */
export function parseRrsTournament(
  input: string | ArrayBuffer | Uint8Array,
  options?: { id?: string; title?: string }
): HistoricalTournament {
  const rrsText = typeof input === 'string' ? input : decodeRrsBytes(input);

  if (!rrsText || rrsText.trim() === '') {
    throw new Error('Geen geldige .rrs inhoud: geen spellen gevonden.');
  }

  const scoringType = detecteerRrsScoringType(rrsText);
  const lines = rrsText.split(/\r?\n/);

  let event: string | undefined;
  let date: string | undefined;
  let numBoards: number | undefined;
  let pairsCount: number | undefined;
  let phpFrdon: string | undefined;

  const boards: HistoricalBoard[] = [];
  let currentBoardNum: number | null = null;
  let currentBoard: Partial<RawRrsBoardData> = {};
  let currentFreqs: RrsFrequencyRow[] = [];

  function sluitBoardAf(): void {
    if (currentBoardNum === null) return;

    const dealer = currentBoard.dealer ?? 'N';
    const vulnerability = currentBoard.vulnerability ?? 'None';
    const bids = currentBoard.biddingRaw ? parseRrsBidding(currentBoard.biddingRaw) : [];

    const deal: Deal = currentBoard.deal ?? {
      north: [] as Card[],
      east: [] as Card[],
      south: [] as Card[],
      west: [] as Card[],
    };

    // Stel eventuele kamerresultaten (Open vs Gesloten) op voor viertallen
    let tableResults: PbnScoreTableRow[] | undefined;
    const hasOpenRoom = Boolean(currentBoard.openContract || currentBoard.openScoreNs !== undefined);
    const hasClosedRoom = Boolean(currentBoard.closedContract || currentBoard.closedScoreNs !== undefined);

    if (hasOpenRoom || hasClosedRoom) {
      const openRes: PbnScoreTableRow = {
        table: 1,
        pairNs: '1',
        pairEw: '2',
        contract: currentBoard.openContract ?? currentBoard.contract,
        declarer: currentBoard.openDeclarer ?? currentBoard.declarer,
        scoreNs: currentBoard.openScoreNs ?? currentBoard.scoreNs ?? 0,
        scoreEw: -(currentBoard.openScoreNs ?? currentBoard.scoreNs ?? 0),
        result: currentBoard.openTricks ?? currentBoard.nrTricks,
      };

      const closedRes: PbnScoreTableRow = {
        table: 2,
        pairNs: '3',
        pairEw: '4',
        contract: currentBoard.closedContract ?? currentBoard.contract,
        declarer: currentBoard.closedDeclarer ?? currentBoard.declarer,
        scoreNs: currentBoard.closedScoreNs ?? currentBoard.scoreNs ?? 0,
        scoreEw: -(currentBoard.closedScoreNs ?? currentBoard.scoreNs ?? 0),
        result: currentBoard.closedTricks ?? currentBoard.nrTricks,
      };

      tableResults = [openRes, closedRes];
    }

    const effectiveContract = currentBoard.contract ?? (tableResults ? tableResults[0].contract : undefined);
    const effectiveDeclarer = currentBoard.declarer ?? (tableResults ? tableResults[0].declarer : undefined);
    const effectiveScoreNs = currentBoard.scoreNs ?? (tableResults ? tableResults[0].scoreNs : undefined);
    const commentary =
      currentBoard.commentNl ??
      opmakenEducatiefCommentaar(currentBoard.commentFr ?? currentBoard.comment);
    const { maxResult, parContract } = buildRrsMaxResult({
      contract: effectiveContract,
      declarer: effectiveDeclarer,
      parScoreNs: currentBoard.parScoreNs,
      scoreNs: effectiveScoreNs,
      parResult: currentBoard.parResult,
      parContract: currentBoard.parContract,
      maxResRaw: currentBoard.maxResRaw,
    });

    boards.push({
      boardNumber: currentBoardNum,
      deal,
      dealer,
      vulnerability,
      bids,
      contract: effectiveContract,
      declarer: effectiveDeclarer,
      tricksMade: currentBoard.nrTricks ?? (tableResults ? tableResults[0].result : undefined),
      scoreNs: effectiveScoreNs,
      comment: currentBoard.comment,
      commentFr: currentBoard.commentFr ?? currentBoard.comment,
      commentNl: currentBoard.commentNl ?? commentary,
      commentEn: currentBoard.commentEn,
      recommendedBidding: bids,
      recommendedLead: currentBoard.recommendedLead,
      maxResult,
      parContract,
      commentary,
      frequencies: [...currentFreqs],
      tableResults,
    });

    currentBoardNum = null;
    currentBoard = {};
    currentFreqs = [];
  }

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('.=.')) continue;

    // Board header: [Board 1] of Board 1
    const boardMatch = /^\[?Board\s+(\d+)\]?$/i.exec(line);
    if (boardMatch) {
      sluitBoardAf();
      currentBoardNum = parseInt(boardMatch[1], 10);
      continue;
    }

    const eqIdx = line.indexOf('=');
    if (eqIdx !== -1) {
      const key = line.slice(0, eqIdx).trim();
      const val = line.slice(eqIdx + 1).trim();
      const k = key.toLowerCase();

      if (currentBoardNum === null) {
        // [Tour] header metadata
        if (k === 'event') event = val;
        else if (k === 'date') date = val;
        else if (k === 'num board' || k === 'numboard') numBoards = parseInt(val, 10);
        else if (k === 'pairs') pairsCount = parseInt(val, 10);
        else if (k === 'php_frdon') phpFrdon = val;
      } else {
        // Board data
        if (k === 'deal') {
          const colonIdx = val.indexOf(':');
          if (colonIdx !== -1) {
            const firstPlayer = val.slice(0, colonIdx).toUpperCase();
            const rest = val.slice(colonIdx + 1).trim();
            const handStrings = rest.split(/\s+/).filter(Boolean);

            const players: Array<'north' | 'east' | 'south' | 'west'> = [
              'north',
              'east',
              'south',
              'west',
            ];
            const startIdx = players.findIndex(
              (p) => p[0].toUpperCase() === firstPlayer
            );
            const hands = { north: [], east: [], south: [], west: [] } as Deal;

            if (startIdx !== -1) {
              for (let i = 0; i < handStrings.length && i < 4; i++) {
                const target = players[(startIdx + i) % 4];
                hands[target] = parseHandNaarKaarten(handStrings[i]);
              }
            }
            currentBoard.deal = hands;
          }
        } else if (k === 'dealer') {
          currentBoard.dealer = parseRrsDealer(val);
        } else if (k === 'vulnab' || k === 'vulnerability') {
          currentBoard.vulnerability = parseRrsVulnerability(val);
        } else if (k === 'bidding') {
          currentBoard.biddingRaw = val;
        } else if (k === 'contract') {
          currentBoard.contract = val;
        } else if (k === 'declarer') {
          currentBoard.declarer = spelerNaarPbnRichting(val);
        } else if (k === 'nrtricks') {
          currentBoard.nrTricks = parseInt(val, 10);
        } else if (k === 'datescorns') {
          currentBoard.scoreNs = parseInt(val, 10);
        } else if (k === 'comment') {
          currentBoard.comment = val;
        } else if (k === 'comment_fr') {
          currentBoard.commentFr = val;
        } else if (k === 'comment_nl') {
          currentBoard.commentNl = val;
        } else if (k === 'comment_en') {
          currentBoard.commentEn = val;
        } else if (k === 'lead' || k === 'entame') {
          currentBoard.recommendedLead = val;
        } else if (k === 'parscns') {
          const parsedPar = parseInt(val, 10);
          if (!Number.isNaN(parsedPar)) currentBoard.parScoreNs = parsedPar;
        } else if (k === 'parresult') {
          currentBoard.parResult = val;
        } else if (k === 'parcontract') {
          currentBoard.parContract = val;
        } else if (k === 'maxres' || k === 'maxresult' || k === 'max_result') {
          currentBoard.maxResRaw = val;
        } else if (k === 'open_contract') {
          currentBoard.openContract = val;
        } else if (k === 'open_declarer') {
          currentBoard.openDeclarer = spelerNaarPbnRichting(val);
        } else if (k === 'open_scorens' || k === 'open_score') {
          currentBoard.openScoreNs = parseInt(val, 10);
        } else if (k === 'open_tricks') {
          currentBoard.openTricks = parseInt(val, 10);
        } else if (k === 'closed_contract') {
          currentBoard.closedContract = val;
        } else if (k === 'closed_declarer') {
          currentBoard.closedDeclarer = spelerNaarPbnRichting(val);
        } else if (k === 'closed_scorens' || k === 'closed_score') {
          currentBoard.closedScoreNs = parseInt(val, 10);
        } else if (k === 'closed_tricks') {
          currentBoard.closedTricks = parseInt(val, 10);
        } else if (k.startsWith('fr') && k !== 'fnr' && !k.startsWith('fr0')) {
          const freqRow = parseFrequencyRow(val);
          if (freqRow) currentFreqs.push(freqRow);
        }
      }
    }
  }

  sluitBoardAf();

  if (boards.length === 0) {
    throw new Error('Geen geldige .rrs inhoud: geen spellen gevonden.');
  }

  const totalResultRows = boards.reduce(
    (sum, b) =>
      sum +
      (b.tableResults && b.tableResults.length > 0
        ? b.tableResults.length
        : b.frequencies.length > 0
        ? b.frequencies.reduce((acc, f) => acc + f.freq, 0)
        : b.scoreNs !== undefined || b.contract
        ? 1
        : 0),
    0
  );

  const resolvedTitle = options?.title ?? event ?? 'Historisch Toernooi';
  const source = detectTournamentSourceFromMetadata({
    phpFrdon,
    event,
    title: resolvedTitle,
  });

  return {
    id: options?.id ?? 'rrs-toernooi',
    title: resolvedTitle,
    event: event ?? 'Simultaan Toernooi',
    date,
    numBoards: numBoards ?? boards.length,
    pairsCount,
    sourceFormat: 'rrs',
    source,
    sourceSite: phpFrdon,
    scoringType,
    heeftResultaten: totalResultRows > 0,
    totalResultRows,
    boards,
  };
}
