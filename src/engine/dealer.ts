import type { BoardInfo, Dealer, Vulnerability } from '../types/dealer';

// Law 2: The duplicate boards — markings for dealer and vulnerability
// A duplicate board is marked to show the dealer and vulnerability as follows:
// Boards 1-16, and the same sequence is repeated for boards 17-32 and for each subsequent group of 16 boards.
// Law 6E4: Dealing procedures — each deal must be independent and random

const DEALER_CYCLE: ReadonlyArray<Dealer> = ['N', 'E', 'S', 'W'];

/**
 * Canonieke WBF Law 2 kwetsbaarheidsrotatie (16-board cyclus).
 *
 * Board 1:  None  | Board 9:  EW
 * Board 2:  NS    | Board 10: All
 * Board 3:  EW    | Board 11: None
 * Board 4:  All   | Board 12: NS
 * Board 5:  NS    | Board 13: All
 * Board 6:  EW    | Board 14: None
 * Board 7:  All   | Board 15: NS
 * Board 8:  None  | Board 16: EW
 *
 * Herhaalt voor boards 17-32 en elke volgende groep van 16 boards (Law 2).
 */
const VULNERABILITY_CYCLE_16: ReadonlyArray<Vulnerability> = [
  'None', // Board 1 (en 17, 33...)
  'NS', // Board 2 (en 18...)
  'EW', // Board 3 (en 19...)
  'All', // Board 4 (en 20...)
  'NS', // Board 5 (en 21...)
  'EW', // Board 6 (en 22...)
  'All', // Board 7 (en 23...)
  'None', // Board 8 (en 24...)
  'EW', // Board 9 (en 25...)
  'All', // Board 10 (en 26...)
  'None', // Board 11 (en 27...)
  'NS', // Board 12 (en 28...)
  'All', // Board 13 (en 29...)
  'None', // Board 14 (en 30...)
  'NS', // Board 15 (en 31...)
  'EW', // Board 16 (en 32...)
];

/**
 * Valideert of een boardnummer een geldig positief geheel getal is.
 */
export function validateBoardNumber(boardNumber: number): boolean {
  return Number.isInteger(boardNumber) && boardNumber > 0;
}

/**
 * Berekent de gever (dealer) op basis van het boardnummer conform WBF Law 2.
 * // Law 2: The duplicate boards — Dealer rotation N -> E -> S -> W
 *
 * Formule: ((boardNumber - 1) mod 4) -> index in ['N', 'E', 'S', 'W']
 */
export function dealerForBoard(boardNumber: number): Dealer {
  if (!validateBoardNumber(boardNumber)) {
    throw new RangeError(`Ongeldig boardnummer: ${boardNumber}. Moet groter zijn dan 0.`);
  }
  const index = (boardNumber - 1) % 4;
  return DEALER_CYCLE[index];
}

/**
 * Berekent de kwetsbaarheid op basis van het boardnummer conform WBF Law 2.
 * // Law 2: The duplicate boards — 16-board cycle repeating for 17-32 and beyond
 */
export function vulnerabilityForBoard(boardNumber: number): Vulnerability {
  if (!validateBoardNumber(boardNumber)) {
    throw new RangeError(`Ongeldig boardnummer: ${boardNumber}. Moet groter zijn dan 0.`);
  }
  const index = (boardNumber - 1) % 16;
  return VULNERABILITY_CYCLE_16[index];
}

/**
 * Combineert dealer en kwetsbaarheid in een BoardInfo object.
 */
export function getBoardInfo(boardNumber: number): BoardInfo {
  if (!validateBoardNumber(boardNumber)) {
    throw new RangeError(`Ongeldig boardnummer: ${boardNumber}. Moet groter zijn dan 0.`);
  }
  return {
    dealer: dealerForBoard(boardNumber),
    vulnerability: vulnerabilityForBoard(boardNumber),
    boardNumber,
    standardSet: boardNumber >= 1 && boardNumber <= 32,
  };
}

/**
 * Berekent de gever en kwetsbaarheid voor een gegeven bordnummer op basis van de 16-bords cyclus.
 */
export function bepaalGeverEnKwetsbaarheidVoorBord(bordNummer: number): {
  dealer: Dealer;
  vulnerability: Vulnerability;
} {
  return {
    dealer: dealerForBoard(bordNummer),
    vulnerability: vulnerabilityForBoard(bordNummer),
  };
}

