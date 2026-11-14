import { type Deal } from '../../types/cards';
import type { PbnPlayers, SpelState } from '../../types/pbn';
import { berekenScoreUitContractEnSlagen, parseHandNaarKaarten } from '../../engine/pbn';
import { maakStandaardDeck } from '../../engine/shuffle';

export interface LinDealData {
  event?: string;
  board?: number;
  dealer?: 'N' | 'S' | 'E' | 'W';
  vulnerable?: 'None' | 'NS' | 'EW' | 'All';
  vulnerability?: 'None' | 'NS' | 'EW' | 'All';
  deal: Deal;
  bids: string[];
  contract?: string;
  declarer?: 'N' | 'S' | 'E' | 'W';
  tricksMade?: number;
  scoreNs?: number;
  resultCode?: string;
  room?: 'open' | 'closed';
  players?: PbnPlayers;
  playCards?: string[];
}

function parseLinDealer(char: string): 'N' | 'S' | 'E' | 'W' {
  if (char === '1') return 'S';
  if (char === '2') return 'W';
  if (char === '3') return 'N';
  if (char === '4') return 'E';
  return 'N';
}

function parseLinVul(val: string): 'None' | 'NS' | 'EW' | 'All' {
  const v = val.trim().toLowerCase();
  if (v === '0' || v === 'o' || v === 'none' || v === '-') return 'None';
  if (v === 'n' || v === 's' || v === 'ns') return 'NS';
  if (v === 'e' || v === 'w' || v === 'ew') return 'EW';
  if (v === 'b' || v === 'a' || v === 'all' || v === 'both') return 'All';
  return 'None';
}

function parseLinHand(handStr: string): string {
  // Converteer LIN hand string (bijv "SKQJ4HT98D765C43" of "SKQJ4.HT98.D765.C43") naar PBN hand string ("KQJ4.T98.765.43")
  const cleaned = handStr.replace(/10/g, 'T').trim();
  let s = '', h = '', d = '', c = '';
  let currentSuit = '';

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i].toUpperCase();
    if (ch === 'S' || ch === 'H' || ch === 'D' || ch === 'C') {
      currentSuit = ch;
    } else if (ch === '.' || ch === ' ' || ch === ',') {
      continue;
    } else if (currentSuit === 'S') {
      s += ch;
    } else if (currentSuit === 'H') {
      h += ch;
    } else if (currentSuit === 'D') {
      d += ch;
    } else if (currentSuit === 'C') {
      c += ch;
    }
  }

  return `${s}.${h}.${d}.${c}`;
}

function parseLinBid(rawBid: string): string {
  const b = rawBid.replace(/!/g, '').trim().toUpperCase();
  if (b === 'P' || b === 'PASS') return 'Pass';
  if (b === 'D' || b === 'DBL' || b === 'X') return 'X';
  if (b === 'R' || b === 'REDBL' || b === 'XX') return 'XX';
  return b.replace(/N$/i, 'NT').replace(/SA$/i, 'NT');
}

/**
 * Parset een BBO rs|-resultaatcode zoals "3NN=", "4SE+1", "2HX-2", "PASS".
 */
export function parseLinResultCode(rawCode: string): {
  contract?: string;
  declarer?: 'N' | 'S' | 'E' | 'W';
  tricksMade?: number;
} {
  const code = rawCode.trim().toUpperCase();
  if (!code) return {};
  if (code === 'PASS' || code === 'P' || code === 'AP') {
    return { contract: 'Pass', tricksMade: 0 };
  }

  const m = /^([1-7])(NT|N|S|H|D|C)([NSEW])?(XX|X|R|D)?(=|[+-]\d+)?$/i.exec(code);
  if (!m) return {};

  const level = parseInt(m[1], 10);
  const strainRaw = m[2].toUpperCase();
  const strain = strainRaw === 'N' ? 'NT' : strainRaw;
  const declarer = m[3]?.toUpperCase() as 'N' | 'S' | 'E' | 'W' | undefined;
  const dblRaw = (m[4] ?? '').toUpperCase();
  const dblSuffix = dblRaw === 'D' || dblRaw === 'X' ? 'X' : dblRaw === 'R' || dblRaw === 'XX' ? 'XX' : '';
  const outcomeRaw = m[5];

  let tricksMade: number | undefined;
  if (outcomeRaw === '=') {
    tricksMade = level + 6;
  } else if (outcomeRaw && (outcomeRaw.startsWith('+') || outcomeRaw.startsWith('-'))) {
    const delta = parseInt(outcomeRaw, 10);
    if (!Number.isNaN(delta)) {
      tricksMade = Math.max(0, Math.min(13, level + 6 + delta));
    }
  }

  return {
    contract: `${level}${strain}${dblSuffix}`,
    declarer,
    tricksMade,
  };
}

function bepaalContractEnLeiderUitBiedverloop(
  bids: string[],
  dealer: 'N' | 'S' | 'E' | 'W'
): { contract?: string; declarer?: 'N' | 'S' | 'E' | 'W' } {
  if (bids.length === 0) return {};
  const richtingen: Array<'N' | 'E' | 'S' | 'W'> = ['N', 'E', 'S', 'W'];
  const startIdx = richtingen.indexOf(dealer);

  let laatsteBodIdx = -1;
  let laatsteBod = '';
  let dblSuffix = '';

  for (let i = 0; i < bids.length; i++) {
    const b = bids[i];
    if (b !== 'Pass' && b !== 'X' && b !== 'XX') {
      laatsteBodIdx = i;
      laatsteBod = b;
      dblSuffix = '';
    } else if (b === 'X' && laatsteBod) {
      dblSuffix = 'X';
    } else if (b === 'XX' && laatsteBod) {
      dblSuffix = 'XX';
    }
  }

  if (laatsteBodIdx === -1) {
    if (bids.length >= 4 && bids.every((b) => b === 'Pass')) {
      return { contract: 'Pass' };
    }
    return {};
  }

  const strain = laatsteBod.slice(1);
  const winnendeLijn = laatsteBodIdx % 2; // 0 = gever/partner, 1 = tegenpartij
  let declarer: 'N' | 'S' | 'E' | 'W' = richtingen[(startIdx + laatsteBodIdx) % 4];

  for (let i = 0; i <= laatsteBodIdx; i++) {
    if (i % 2 === winnendeLijn) {
      const b = bids[i];
      if (b !== 'Pass' && b !== 'X' && b !== 'XX' && b.slice(1) === strain) {
        declarer = richtingen[(startIdx + i) % 4];
        break;
      }
    }
  }

  return {
    contract: `${laatsteBod}${dblSuffix}`,
    declarer,
  };
}

/**
 * Parset een BBO .lin string naar een array van LinDealData objecten.
 */
export function parseLIN(linText: string): LinDealData[] {
  const deals: LinDealData[] = [];
  const tagRegex = /([a-zA-Z0-9_]+)\|([^|]*)\|/g;

  let eventName: string | undefined;
  let rsCodes: string[] = [];
  let globalPlayers: PbnPlayers | undefined;

  let currentBoard = 1;
  let currentRoom: 'open' | 'closed' | undefined;
  let currentDealer: 'N' | 'S' | 'E' | 'W' = 'N';
  let currentVul: 'None' | 'NS' | 'EW' | 'All' = 'None';
  let currentHands: Deal = { north: [], east: [], south: [], west: [] };
  let currentBids: string[] = [];
  let currentPlayCards: string[] = [];
  let currentClaimTricks: number | undefined;
  let currentExplicitScoreNs: number | undefined;
  let inDeal = false;

  function sluitHuidigeLinDealAf(): void {
    if (!inDeal) return;

    const dealIndex = deals.length;
    const rsCode = rsCodes[dealIndex];
    const parsedRs = rsCode ? parseLinResultCode(rsCode) : {};
    const vanVeiling = bepaalContractEnLeiderUitBiedverloop(currentBids, currentDealer);

    const contract = parsedRs.contract ?? vanVeiling.contract;
    const declarer = parsedRs.declarer ?? vanVeiling.declarer;
    const tricksMade =
      currentClaimTricks ??
      parsedRs.tricksMade;

    let scoreNs = currentExplicitScoreNs;
    if (scoreNs === undefined && contract) {
      scoreNs = berekenScoreUitContractEnSlagen(
        contract,
        declarer,
        tricksMade,
        currentVul
      );
    }

    deals.push({
      event: eventName,
      board: currentBoard,
      dealer: currentDealer,
      vulnerable: currentVul,
      vulnerability: currentVul,
      deal: { ...currentHands },
      bids: [...currentBids],
      contract,
      declarer,
      tricksMade,
      scoreNs,
      resultCode: rsCode,
      room: currentRoom,
      players: globalPlayers ? { ...globalPlayers } : undefined,
      playCards: currentPlayCards.length > 0 ? [...currentPlayCards] : undefined,
    });

    currentBids = [];
    currentPlayCards = [];
    currentClaimTricks = undefined;
    currentExplicitScoreNs = undefined;
  }

  let match: RegExpExecArray | null;
  while ((match = tagRegex.exec(linText)) !== null) {
    const key = match[1].toLowerCase();
    const val = match[2].trim();

    if (key === 'vg') {
      const parts = val.split(',').map((p) => p.trim());
      if (parts[0]) {
        eventName = parts[0];
      }
    } else if (key === 'rs') {
      rsCodes = val.split(',').map((s) => s.trim());
    } else if (key === 'pn') {
      const names = val.split(',').map((n) => n.trim());
      if (names.length >= 4) {
        // BBO pn| volgorde: South, West, North, East
        globalPlayers = {
          south: names[0] || undefined,
          west: names[1] || undefined,
          north: names[2] || undefined,
          east: names[3] || undefined,
        };
      }
    } else if (key === 'qx') {
      if (inDeal) {
        sluitHuidigeLinDealAf();
        inDeal = false;
      }
      const roomChar = val[0]?.toLowerCase();
      if (roomChar === 'o') currentRoom = 'open';
      else if (roomChar === 'c') currentRoom = 'closed';
      else currentRoom = undefined;

      const boardNum = parseInt(val.replace(/^[obc]/i, ''), 10);
      if (!Number.isNaN(boardNum)) {
        currentBoard = boardNum;
      }
    } else if (key === 'ah') {
      const mBoard = /board\s+(\d+)/i.exec(val);
      if (mBoard) {
        currentBoard = parseInt(mBoard[1], 10);
      }
    } else if (key === 'sv') {
      currentVul = parseLinVul(val);
    } else if (key === 'md') {
      if (inDeal) {
        sluitHuidigeLinDealAf();
      }

      inDeal = true;
      currentDealer = parseLinDealer(val[0]);
      const handStrings = val.slice(1).split(',');

      const players: Array<'south' | 'west' | 'north' | 'east'> = [
        'south',
        'west',
        'north',
        'east',
      ];
      const startIdx = players.indexOf(
        currentDealer === 'S'
          ? 'south'
          : currentDealer === 'W'
          ? 'west'
          : currentDealer === 'N'
          ? 'north'
          : 'east'
      );

      currentHands = { north: [], east: [], south: [], west: [] };
      for (let h = 0; h < handStrings.length && h < 4; h++) {
        const target = players[(startIdx + h) % 4];
        const pbnHand = parseLinHand(handStrings[h]);
        currentHands[target] = parseHandNaarKaarten(pbnHand);
      }

      // BBO .lin laat de 4e hand vaak leeg; leid die af uit de resterende 13 kaarten
      const emptyDirs = players.filter((p) => currentHands[p].length === 0);
      const nonEmptyDirs = players.filter((p) => currentHands[p].length === 13);
      if (emptyDirs.length === 1 && nonEmptyDirs.length === 3) {
        const usedKeys = new Set(
          nonEmptyDirs.flatMap((p) => currentHands[p].map((c) => `${c.kleur}:${c.rang}`))
        );
        const remaining = maakStandaardDeck()
          .filter((c) => !usedKeys.has(`${c.kleur}:${c.rang}`))
          .map(({ kleur, rang }) => ({ kleur, rang }));
        if (remaining.length === 13) {
          currentHands[emptyDirs[0]] = remaining;
        }
      }
    } else if (key === 'mb') {
      currentBids.push(parseLinBid(val));
    } else if (key === 'pc') {
      if (val) currentPlayCards.push(val.toUpperCase());
    } else if (key === 'mc') {
      const claimed = parseInt(val, 10);
      if (!Number.isNaN(claimed)) {
        currentClaimTricks = claimed;
      }
    } else if (key === 'sc' || key === 'score') {
      const numScore = parseInt(val.replace(/^NS\s*/i, ''), 10);
      if (!Number.isNaN(numScore)) {
        currentExplicitScoreNs = numScore;
      }
    }
  }

  if (inDeal) {
    sluitHuidigeLinDealAf();
  }

  return deals;
}

/**
 * Converteert alle spellen uit een BBO .lin tekst naar een array van SpelState.
 */
export function importeerAlleVanLin(linText: string): SpelState[] {
  const deals = parseLIN(linText);
  if (deals.length === 0) {
    throw new Error('Geen geldige LIN: geen spellen gevonden in BBO-bestand.');
  }

  return deals.map((deal) => ({
    event: deal.event ?? 'BBO LIN Import',
    board: deal.board ?? 1,
    dealer: deal.dealer ?? 'N',
    vulnerable: deal.vulnerability ?? 'None',
    deal: deal.deal,
    players: deal.players,
    bids: deal.bids,
    contract: deal.contract,
    declarer: deal.declarer,
    result: deal.tricksMade !== undefined ? String(deal.tricksMade) : undefined,
  }));
}

/**
 * Converteert BBO .lin tekst naar een MyBridge SpelState.
 */
export function importeerVanLin(linText: string, boardIndex = 0): SpelState {
  const states = importeerAlleVanLin(linText);
  const idx = Math.max(0, Math.min(boardIndex, states.length - 1));
  return states[idx];
}
