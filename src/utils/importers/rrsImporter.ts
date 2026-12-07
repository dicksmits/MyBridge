import { type Deal } from '../../types/cards';
import type { SpelState } from '../../types/pbn';
import { parseHandNaarKaarten, spelerNaarPbnRichting } from '../../engine/pbn';

export interface RrsFrequencyRow {
  freq: number;
  scoreNs: number;
  scoreEw: number;
  pctNs: number;
  pctEw: number;
  nsDimp?: number;
  ewDimp?: number;
  nsPimp?: number;
  ewPimp?: number;
}

export interface RrsBoard {
  boardNumber: number;
  deal: Deal;
  dealer: 'N' | 'S' | 'E' | 'W';
  vulnerability: 'None' | 'NS' | 'EW' | 'All';
  biddingRaw?: string;
  bids: string[];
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
}

export interface RrsTourData {
  event?: string;
  date?: string;
  numBoards?: number;
  pairs?: number;
  phpFrdon?: string;
  boards: RrsBoard[];
}

function parseVulnab(val?: string): 'None' | 'NS' | 'EW' | 'All' {
  if (!val) return 'None';
  const v = val.trim().toUpperCase();
  if (v === 'NS' || v === 'N-S') return 'NS';
  if (v === 'EW' || v === 'E-W') return 'EW';
  if (v === 'ALL' || v === 'BOTH') return 'All';
  return 'None';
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

  // Netto score voor Noord-Zuid (bijv. scoreEw=430 -> netto scoreNs=-430)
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

/**
 * Parset een volledige Franse Simultaan .rrs bestandsinhoud naar RrsTourData.
 */
export function parseRRS(rrsText: string): RrsTourData {
  const lines = rrsText.split(/\r?\n/);

  let event: string | undefined;
  let date: string | undefined;
  let numBoards: number | undefined;
  let pairs: number | undefined;
  let phpFrdon: string | undefined;

  const boards: RrsBoard[] = [];
  let currentBoardNum: number | null = null;
  let currentBoardData: Partial<RrsBoard> = {};
  let currentFreqs: RrsFrequencyRow[] = [];

  function sluitBoardAf(): void {
    if (currentBoardNum === null) return;

    const dealer = spelerNaarPbnRichting(currentBoardData.dealer);
    const vulnerability = currentBoardData.vulnerability ?? 'None';
    const bids = currentBoardData.biddingRaw
      ? parseRrsBidding(currentBoardData.biddingRaw)
      : [];

    const deal: Deal = currentBoardData.deal ?? {
      north: [],
      east: [],
      south: [],
      west: [],
    };

    boards.push({
      boardNumber: currentBoardNum,
      deal,
      dealer,
      vulnerability,
      biddingRaw: currentBoardData.biddingRaw,
      bids,
      contract: currentBoardData.contract,
      declarer: currentBoardData.declarer,
      nrTricks: currentBoardData.nrTricks,
      scoreNs: currentBoardData.scoreNs,
      comment: currentBoardData.comment,
      commentFr: currentBoardData.commentFr,
      commentNl: currentBoardData.commentNl,
      commentEn: currentBoardData.commentEn,
      recommendedLead: currentBoardData.recommendedLead,
      parScoreNs: currentBoardData.parScoreNs,
      parResult: currentBoardData.parResult,
      parContract: currentBoardData.parContract,
      maxResRaw: currentBoardData.maxResRaw,
      frequencies: [...currentFreqs],
    });

    currentBoardNum = null;
    currentBoardData = {};
    currentFreqs = [];
  }

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('.=.')) continue;

    // Board header: [Board 1]
    const boardMatch = /^\[Board\s+(\d+)\]$/i.exec(line);
    if (boardMatch) {
      sluitBoardAf();
      currentBoardNum = parseInt(boardMatch[1], 10);
      continue;
    }

    // Key=Value parsing
    const eqIdx = line.indexOf('=');
    if (eqIdx !== -1) {
      const key = line.slice(0, eqIdx).trim();
      const val = line.slice(eqIdx + 1).trim();

      if (currentBoardNum === null) {
        // [Tour] header metadata
        if (key.toLowerCase() === 'event') event = val;
        else if (key.toLowerCase() === 'date') date = val;
        else if (key.toLowerCase() === 'num board' || key.toLowerCase() === 'numboard') {
          numBoards = parseInt(val, 10);
        } else if (key.toLowerCase() === 'pairs') pairs = parseInt(val, 10);
        else if (key.toLowerCase() === 'php_frdon') phpFrdon = val;
      } else {
        // Board data
        const k = key.toLowerCase();
        if (k === 'deal') {
          // deal=N:J9.643.KJT9.7642 AKQ2.K85.763.A95 T863.QT2.54.QJT8 754.AJ97.AQ82.K3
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
            currentBoardData.deal = hands;
          }
        } else if (k === 'dealer') {
          currentBoardData.dealer = spelerNaarPbnRichting(val);
        } else if (k === 'vulnab') {
          currentBoardData.vulnerability = parseVulnab(val);
        } else if (k === 'bidding') {
          currentBoardData.biddingRaw = val;
        } else if (k === 'contract') {
          currentBoardData.contract = val;
        } else if (k === 'declarer') {
          currentBoardData.declarer = spelerNaarPbnRichting(val);
        } else if (k === 'nrtricks') {
          currentBoardData.nrTricks = parseInt(val, 10);
        } else if (k === 'datescorns') {
          currentBoardData.scoreNs = parseInt(val, 10);
        } else if (k === 'comment') {
          currentBoardData.comment = val;
        } else if (k === 'comment_fr') {
          currentBoardData.commentFr = val;
        } else if (k === 'comment_nl') {
          currentBoardData.commentNl = val;
        } else if (k === 'comment_en') {
          currentBoardData.commentEn = val;
        } else if (k === 'lead' || k === 'entame') {
          currentBoardData.recommendedLead = val;
        } else if (k === 'parscns') {
          const parsedPar = parseInt(val, 10);
          if (!Number.isNaN(parsedPar)) {
            currentBoardData.parScoreNs = parsedPar;
          }
        } else if (k === 'parresult') {
          currentBoardData.parResult = val;
        } else if (k === 'parcontract') {
          currentBoardData.parContract = val;
        } else if (k === 'maxres' || k === 'maxresult' || k === 'max_result') {
          currentBoardData.maxResRaw = val;
        } else if (k.startsWith('fr') && k !== 'fnr' && !k.startsWith('fr0')) {
          const freqRow = parseFrequencyRow(val);
          if (freqRow) currentFreqs.push(freqRow);
        }
      }
    }
  }

  sluitBoardAf();

  return {
    event,
    date,
    numBoards,
    pairs,
    phpFrdon,
    boards,
  };
}

/**
 * Converteert een RRS bestand (of specifiek board daarin) naar een MyBridge SpelState.
 */
export function importeerVanRrs(rrsText: string, boardIndex = 0): SpelState {
  const tour = parseRRS(rrsText);
  if (tour.boards.length === 0) {
    throw new Error('Geen geldige RRS: geen spellen gevonden in het bestand.');
  }

  const bIdx = Math.max(0, Math.min(boardIndex, tour.boards.length - 1));
  const board = tour.boards[bIdx];

  return {
    event: tour.event ?? 'Roy René Simultané',
    date: tour.date,
    board: board.boardNumber,
    dealer: board.dealer,
    vulnerable: board.vulnerability,
    deal: board.deal,
    contract: board.contract,
    declarer: board.declarer,
    bids: board.bids,
    comment: board.comment,
    commentFr: board.commentFr,
    commentNl: board.commentNl,
    commentEn: board.commentEn,
  };
}
