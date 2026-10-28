import { describe, it, expect } from 'vitest';
import {
  dealerForBoard,
  vulnerabilityForBoard,
  getBoardInfo,
  validateBoardNumber,
} from '../src/engine/dealer';

// Law 2: The duplicate boards — markings for dealer and vulnerability
// A duplicate board is marked to show the dealer and vulnerability as follows:
// Boards 1-16, and the same sequence is repeated for boards 17-32 and for each subsequent group of 16 boards.
// Law 6E4: Dealing procedures — each deal must be independent and random
// Bron: WBF Laws of Duplicate Bridge 2017, Law 2

describe('Dealer-rotatie & Kwetsbaarheid (WBF Law 2 & Law 6E4)', () => {
  // Test a: Board 1: Dealer = N, Vulnerable = None
  it('a) Board 1: Dealer = N, Vulnerable = None', () => {
    expect(dealerForBoard(1)).toBe('N');
    expect(vulnerabilityForBoard(1)).toBe('None');
    const info = getBoardInfo(1);
    expect(info.dealer).toBe('N');
    expect(info.vulnerability).toBe('None');
    expect(info.boardNumber).toBe(1);
    expect(info.standardSet).toBe(true);
  });

  // Test b: Board 2: Dealer = E, Vulnerable = NS
  it('b) Board 2: Dealer = E, Vulnerable = NS', () => {
    expect(dealerForBoard(2)).toBe('E');
    expect(vulnerabilityForBoard(2)).toBe('NS');
    const info = getBoardInfo(2);
    expect(info.dealer).toBe('E');
    expect(info.vulnerability).toBe('NS');
  });

  // Test c: Board 3: Dealer = S, Vulnerable = EW
  it('c) Board 3: Dealer = S, Vulnerable = EW', () => {
    expect(dealerForBoard(3)).toBe('S');
    expect(vulnerabilityForBoard(3)).toBe('EW');
    const info = getBoardInfo(3);
    expect(info.dealer).toBe('S');
    expect(info.vulnerability).toBe('EW');
  });

  // Test d: Board 4: Dealer = W, Vulnerable = All
  it('d) Board 4: Dealer = W, Vulnerable = All', () => {
    expect(dealerForBoard(4)).toBe('W');
    expect(vulnerabilityForBoard(4)).toBe('All');
    const info = getBoardInfo(4);
    expect(info.dealer).toBe('W');
    expect(info.vulnerability).toBe('All');
  });

  // Test e: Board 5: Dealer = N, Vulnerable = NS
  it('e) Board 5: Dealer = N, Vulnerable = NS', () => {
    expect(dealerForBoard(5)).toBe('N');
    expect(vulnerabilityForBoard(5)).toBe('NS');
    const info = getBoardInfo(5);
    expect(info.dealer).toBe('N');
    expect(info.vulnerability).toBe('NS');
  });

  // Test f: Boards 25-28 (Law 2: herhaalt boards 9-12 met EW, All, None, NS)
  it('f) Boards 25-28: Law 2 rotatie (EW, All, None, NS)', () => {
    // Board 25 = Board 9 (N, EW)
    expect(dealerForBoard(25)).toBe('N');
    expect(vulnerabilityForBoard(25)).toBe('EW');

    // Board 26 = Board 10 (E, All)
    expect(dealerForBoard(26)).toBe('E');
    expect(vulnerabilityForBoard(26)).toBe('All');

    // Board 27 = Board 11 (S, None)
    expect(dealerForBoard(27)).toBe('S');
    expect(vulnerabilityForBoard(27)).toBe('None');

    // Board 28 = Board 12 (W, NS)
    expect(dealerForBoard(28)).toBe('W');
    expect(vulnerabilityForBoard(28)).toBe('NS');
    const info28 = getBoardInfo(28);
    expect(info28.dealer).toBe('W');
    expect(info28.vulnerability).toBe('NS');
    expect(info28.standardSet).toBe(true);
  });

  // Test g: Board 32 en Board 33 (Law 2: 16-board cyclus herhaling)
  it('g) Board 32 en Board 33: cyclus herhaalt na 16/32 borden', () => {
    // Board 32 = Board 16 (W, EW)
    expect(dealerForBoard(32)).toBe('W');
    expect(vulnerabilityForBoard(32)).toBe('EW');

    // Board 33 = Board 1 (N, None - nieuwe cyclus)
    expect(dealerForBoard(33)).toBe('N');
    expect(vulnerabilityForBoard(33)).toBe('None');
    const info33 = getBoardInfo(33);
    expect(info33.dealer).toBe('N');
    expect(info33.vulnerability).toBe('None');
    expect(info33.boardNumber).toBe(33);
  });

  // Test h: Ongeldig board: boardNumber <= 0 → error of false
  it('h) Ongeldig board: boardNumber <= 0 levert false bij validate en gooit error bij opvragen', () => {
    expect(validateBoardNumber(0)).toBe(false);
    expect(validateBoardNumber(-1)).toBe(false);
    expect(validateBoardNumber(1)).toBe(true);

    expect(() => dealerForBoard(0)).toThrow();
    expect(() => vulnerabilityForBoard(0)).toThrow();
    expect(() => getBoardInfo(0)).toThrow();
  });
});
