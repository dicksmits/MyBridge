import { describe, it, expect } from 'vitest';
import {
  parsePBN,
  parseHand,
  validatePbnDeal,
} from '../src/engine/pbn';
import type { PbnDeal } from '../src/types/pbn';

describe('PBN 2.1 Parser (PBN 2.1 Specification)', () => {
  // Test a: Single deal: parse one deal with all tags
  it('a) Single deal: parset een complete deal met alle tags correct', () => {
    const pbn = `
[Event "Club Game"]
[Site "Amsterdam"]
[Date "2026.10.28"]
[Dealer "N"]
[Vulnerable "None"]
[Board "1"]
[North ""]
[South ""]
[East ""]
[West ""]
`;
    const deals = parsePBN(pbn);
    expect(deals).toHaveLength(1);

    const deal = deals[0];
    expect(deal.dealer).toBe('N');
    expect(deal.vulnerable).toBe('None');
    expect(deal.board).toBe(1);
    expect(deal.tags.some((t) => t.name === 'EVENT' && t.value === 'Club Game')).toBe(true);
    expect(deal.tags.some((t) => t.name === 'SITE' && t.value === 'Amsterdam')).toBe(true);
  });

  // Test b: Multiple deals: parse two deals separated by newline
  it('b) Multiple deals: parset twee opeenvolgende deals gescheiden door witregels', () => {
    const pbn = `
[Dealer "N"] [Vulnerable "NS"] [Board "1"] [North "-"] [South "-"] [East "-"] [West "-"]

[Dealer "E"] [Vulnerable "All"] [Board "2"] [North "-"] [South "-"] [East "-"] [West "-"]
`;
    const deals = parsePBN(pbn);
    expect(deals).toHaveLength(2);

    expect(deals[0].board).toBe(1);
    expect(deals[0].dealer).toBe('N');
    expect(deals[0].vulnerable).toBe('NS');

    expect(deals[1].board).toBe(2);
    expect(deals[1].dealer).toBe('E');
    expect(deals[1].vulnerable).toBe('All');
  });

  // Test c: Hand parsing: "SK.SQ.HA.HK.DA.CA" → parsed correctly
  it('c) Hand parsing: "SK.SQ.HA.HK.DA.CA" wordt correct gesplitst naar kleuren s, h, d, c', () => {
    const hand = parseHand('SK.SQ.HA.HK.DA.CA');
    expect(hand.s).toBe('KQ');
    expect(hand.h).toBe('AK');
    expect(hand.d).toBe('A');
    expect(hand.c).toBe('A');
  });

  // Test d: Empty hand: "-" or "" returns empty strings
  it('d) Empty hand: "-" of "" retourneert lege strings voor alle vier de kleuren', () => {
    const emptyDash = parseHand('-');
    expect(emptyDash).toEqual({ s: '', h: '', d: '', c: '' });

    const emptyStr = parseHand('');
    expect(emptyStr).toEqual({ s: '', h: '', d: '', c: '' });
  });

  // Test e: Validation: duplicate card error detected
  it('e) Validation: detecteert dubbele kaarten binnen dezelfde deal', () => {
    const invalidDeal: PbnDeal = {
      tags: [],
      dealer: 'N',
      vulnerable: 'None',
      board: 1,
      hands: {
        north: 'SA SK SQ SJ ST HA HK HQ HJ DA DK DQ CT',
        south: 'SA CK CJ S9 S8 S7 S6 S5 S4 S3 S2 H9 H8', // SA is dubbel met North!
        east: 'HT H7 H6 H5 H4 H3 H2 D10 D9 D8 D7 D6 D5',
        west: 'D4 D3 D2 C10 C9 C8 C7 C6 C5 C4 C3 C2',
      },
    };

    const errors = validatePbnDeal(invalidDeal);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.some((err) => err.includes('SA') || err.toLowerCase().includes('duplicate'))).toBe(true);
  });

  // Test f: Comment handling: lines starting with ";" are ignored
  it('f) Comment handling: regels beginnend met ";" worden genegeerd', () => {
    const pbnMetComments = `
; Dit is een commentaarregel
[Dealer "S"]
; Nog een commentaarregel
[Vulnerable "EW"]
[Board "3"]
[North "-"] [South "-"] [East "-"] [West "-"]
`;
    const deals = parsePBN(pbnMetComments);
    expect(deals).toHaveLength(1);
    expect(deals[0].dealer).toBe('S');
    expect(deals[0].vulnerable).toBe('EW');
    expect(deals[0].board).toBe(3);
  });
});
