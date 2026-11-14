import { type Deal } from '../../types/cards';
import type { SpelState } from '../../types/pbn';
import { parseHandNaarKaarten } from '../../engine/pbn';
import { maakStandaardDeck } from '../../engine/shuffle';

export interface LinDealData {
  board?: number;
  dealer?: 'N' | 'S' | 'E' | 'W';
  vulnerable?: 'None' | 'NS' | 'EW' | 'All';
  vulnerability?: 'None' | 'NS' | 'EW' | 'All';
  deal: Deal;
  bids: string[];
  contract?: string;
  declarer?: 'N' | 'S' | 'E' | 'W';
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
  const b = rawBid.trim().toUpperCase();
  if (b === 'P' || b === 'PASS') return 'Pass';
  if (b === 'D' || b === 'DBL') return 'X';
  if (b === 'R' || b === 'REDBL') return 'XX';
  return b.replace(/N$/i, 'NT').replace(/SA$/i, 'NT');
}

/**
 * Parset een BBO .lin string naar een array van LinDealData objecten.
 */
export function parseLIN(linText: string): LinDealData[] {
  const deals: LinDealData[] = [];
  const tagRegex = /([a-zA-Z0-9_]+)\|([^|]*)\|/g;

  let currentBoard = 1;
  let currentDealer: 'N' | 'S' | 'E' | 'W' = 'N';
  let currentVul: 'None' | 'NS' | 'EW' | 'All' = 'None';
  let currentHands: Deal = { north: [], east: [], south: [], west: [] };
  let currentBids: string[] = [];
  let inDeal = false;

  let match: RegExpExecArray | null;
  while ((match = tagRegex.exec(linText)) !== null) {
    const key = match[1].toLowerCase();
    const val = match[2].trim();

    if (key === 'qx') {
      const boardNum = parseInt(val.replace(/^[ob]/i, ''), 10);
      if (!Number.isNaN(boardNum)) {
        currentBoard = boardNum;
      }
    } else if (key === 'sv') {
      currentVul = parseLinVul(val);
    } else if (key === 'md') {
      if (inDeal) {
        deals.push({
          board: currentBoard,
          dealer: currentDealer,
          vulnerable: currentVul,
          vulnerability: currentVul,
          deal: { ...currentHands },
          bids: [...currentBids],
        });
        currentBids = [];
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
    }
  }

  if (inDeal) {
    deals.push({
      board: currentBoard,
      dealer: currentDealer,
      vulnerable: currentVul,
      vulnerability: currentVul,
      deal: { ...currentHands },
      bids: [...currentBids],
    });
  }

  return deals;
}

/**
 * Converteert BBO .lin tekst naar een MyBridge SpelState.
 */
export function importeerVanLin(linText: string, boardIndex = 0): SpelState {
  const deals = parseLIN(linText);
  if (deals.length === 0) {
    throw new Error('Geen geldige LIN: geen spellen gevonden in BBO-bestand.');
  }

  const idx = Math.max(0, Math.min(boardIndex, deals.length - 1));
  const deal = deals[idx];

  let contract: string | undefined;
  if (deal.bids.length > 0) {
    const nonPasses = deal.bids.filter((b) => b !== 'Pass' && b !== 'X' && b !== 'XX');
    if (nonPasses.length > 0) {
      contract = nonPasses[nonPasses.length - 1];
    }
  }

  return {
    event: 'BBO LIN Import',
    board: deal.board ?? 1,
    dealer: deal.dealer ?? 'N',
    vulnerable: deal.vulnerability ?? 'None',
    deal: deal.deal,
    bids: deal.bids,
    contract,
  };
}
