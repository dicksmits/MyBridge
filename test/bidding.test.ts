import { describe, it, expect } from 'vitest';
import {
  BodType,
  Kleur,
  type Bieding,
  type BiedContext,
} from '../src/types/bidding';
import {
  getVolgordeVanKleuren,
  isBodHoogGenoeg,
  checkBiedLegaliteit,
  geefLegaleBiedingen,
} from '../src/engine/bidding';
import type { Speler, FinalContract } from '../src/types/bidding';

describe('Biedmotor & Biedlegaliteit (WBF Laws 18, 19, 36)', () => {
  const bod1C: Bieding = { type: BodType.Bod, niveau: 1, kleur: Kleur.Klaveren };
  const bod1D: Bieding = { type: BodType.Bod, niveau: 1, kleur: Kleur.Ruiten };
  const bod1H: Bieding = { type: BodType.Bod, niveau: 1, kleur: Kleur.Harten };
  const bod1S: Bieding = { type: BodType.Bod, niveau: 1, kleur: Kleur.Schoppen };
  const bod1SA: Bieding = { type: BodType.Bod, niveau: 1, kleur: Kleur.SansAtout };
  const bod2C: Bieding = { type: BodType.Bod, niveau: 2, kleur: Kleur.Klaveren };
  const bod2H: Bieding = { type: BodType.Bod, niveau: 2, kleur: Kleur.Harten };
  const pas: Bieding = { type: BodType.Pas };
  const dbl: Bieding = { type: BodType.Double };
  const rdbl: Bieding = { type: BodType.Redouble };

  // Test a: Bod-volgorde: klaveren < ruiten < harten < schoppen < SA
  it('a) Bod-volgorde: getVolgordeVanKleuren retourneert klaveren < ruiten < harten < schoppen < sans_atout', () => {
    const volgorde = getVolgordeVanKleuren();
    expect(volgorde).toEqual([
      Kleur.Klaveren,
      Kleur.Ruiten,
      Kleur.Harten,
      Kleur.Schoppen,
      Kleur.SansAtout,
    ]);
  });

  // Test b: Niveau-stijging: 2C is hoger dan 1SA
  it('b) Niveau-stijging: 2C is hoger dan 1SA', () => {
    expect(isBodHoogGenoeg(bod2C, bod1SA)).toBe(true);
    expect(isBodHoogGenoeg(bod1SA, bod2C)).toBe(false);
  });

  // Test c: Niveau-stijging: 2H is hoger dan 1S
  it('c) Niveau-stijging: 2H is hoger dan 1S', () => {
    expect(isBodHoogGenoeg(bod2H, bod1S)).toBe(true);
    expect(isBodHoogGenoeg(bod1S, bod2H)).toBe(false);
  });

  // Test d: Kleur-volgorde op zelf niveau: 1H < 1S < 1SA
  it('d) Kleur-volgorde op hetzelfde niveau: 1H < 1S < 1SA', () => {
    expect(isBodHoogGenoeg(bod1S, bod1H)).toBe(true);
    expect(isBodHoogGenoeg(bod1SA, bod1S)).toBe(true);
    expect(isBodHoogGenoeg(bod1H, bod1S)).toBe(false);
    expect(isBodHoogGenoeg(bod1S, bod1SA)).toBe(false);
  });

  // Test e: Doubleer: legaal na tegenstanderbod
  it('e) Doubleer: legaal na tegenstanderbod', () => {
    // Tegenstander opent met 1H
    const context: BiedContext = {
      biedverloop: [bod1H],
      isAanBod: true,
      isGedoubleerd: false,
      isRegedoubleerd: false,
    };
    expect(checkBiedLegaliteit(dbl, context)).toBe('legaal');
  });

  // Test f: Redouble: legaal na eigen doubleer
  it('f) Redouble: legaal na een doubleer door tegenstander', () => {
    // 1H - Double
    const context: BiedContext = {
      biedverloop: [bod1H, dbl],
      isAanBod: true,
      isGedoubleerd: true,
      isRegedoubleerd: false,
    };
    expect(checkBiedLegaliteit(rdbl, context)).toBe('legaal');
  });

  // Test g: Onvoldoende bod: 1C is ONvoldoende na 1H
  it('g) Onvoldoende bod: 1C is ONvoldoende na 1H', () => {
    const context: BiedContext = {
      biedverloop: [bod1H],
      isAanBod: true,
      isGedoubleerd: false,
      isRegedoubleerd: false,
    };
    expect(checkBiedLegaliteit(bod1C, context)).toBe('onvoldoende');
  });

  // Test h: Pas: altijd legaal in juiste context
  it('h) Pas: altijd legaal in geldige biedcontext', () => {
    const contextLeeg: BiedContext = {
      biedverloop: [],
      isAanBod: true,
      isGedoubleerd: false,
      isRegedoubleerd: false,
    };
    const contextNaBod: BiedContext = {
      biedverloop: [bod1H, dbl],
      isAanBod: true,
      isGedoubleerd: true,
      isRegedoubleerd: false,
    };
    expect(checkBiedLegaliteit(pas, contextLeeg)).toBe('legaal');
    expect(checkBiedLegaliteit(pas, contextNaBod)).toBe('legaal');
  });

  // Test i: Redundant: geen dubbele biedingen zonder stijging
  it('i) Redundant: identiek bod herhalen zonder niveau- of kleurstijging is redundant', () => {
    const context: BiedContext = {
      biedverloop: [bod1H],
      isAanBod: true,
      isGedoubleerd: false,
      isRegedoubleerd: false,
    };
    expect(checkBiedLegaliteit(bod1H, context)).toBe('redundant');
  });

  // Test j: Complete veiling: 5 biedingen zijn in stijgende volgorde
  it('j) Complete veiling: 5 opeenvolgende biedingen stijgen conform Law 18B', () => {
    const reeks = [bod1C, bod1D, bod1H, bod1S, bod1SA];

    for (let i = 1; i < reeks.length; i++) {
      expect(isBodHoogGenoeg(reeks[i], reeks[i - 1])).toBe(true);
    }

    // Controleer dat geefLegaleBiedingen na 1H alleen biedingen hoger dan 1H bevat
    const context: BiedContext = {
      biedverloop: [bod1H],
      isAanBod: true,
      isGedoubleerd: false,
      isRegedoubleerd: false,
    };
    const legale = geefLegaleBiedingen(context);
    expect(legale.some((b) => b.type === BodType.Bod && b.niveau === 1 && b.kleur === Kleur.Klaveren)).toBe(false);
    expect(legale.some((b) => b.type === BodType.Bod && b.niveau === 1 && b.kleur === Kleur.Schoppen)).toBe(true);
    expect(legale.some((b) => b.type === BodType.Pas)).toBe(true);
    expect(legale.some((b) => b.type === BodType.Double)).toBe(true);
  });
});

// Law 22: Auction concluded — 3 consecutive passes after a call
// Law 19: Doubling and redoubling — affects scoring but not contract
// Law 40: Partnership understandings — declarer determination

import {
  parseCall,
  isContractCompleted,
  getLastBid,
  getLastActionBeforeThreePasses,
  determineDeclarer,
  extractFinalContract,
} from '../src/engine/bidding';
import type { BiedCall } from '../src/types/bidding';

describe('Contract-extractie uit biedverloop (WBF Law 19, 22, 40)', () => {
  const p = (call: string, bieder: 'north' | 'south' | 'east' | 'west'): BiedCall =>
    parseCall(call, bieder);

  // 1. Simple contract: 1♣ opened, 3 passes → contract = 1♣, declarer = opener
  it('1. Simple contract: 1C geopend door North, 3x pas -> contract 1C door North', () => {
    const bids: BiedCall[] = [
      p('1C', 'north'),
      p('Pass', 'east'),
      p('Pass', 'south'),
      p('Pass', 'west'),
    ];
    const contract = extractFinalContract(bids);
    expect(contract.level).toBe(1);
    expect(contract.suit).toBe('clubs');
    expect(contract.declarer).toBe('north');
    expect(contract.isDouble).toBe(false);
    expect(contract.isRedouble).toBe(false);
  });

  // 2. Competitive bidding: 1♣ - 1♥ - 2♣ - 3 passes → contract = 2♣, declarer = clubs bidder
  it('2. Competitive bidding: 1C (N) - 1H (E) - 2C (N) - 3x pas -> contract 2C, declarer = North', () => {
    const bids: BiedCall[] = [
      p('1C', 'north'),
      p('1H', 'east'),
      p('2C', 'north'),
      p('Pass', 'east'),
      p('Pass', 'south'),
      p('Pass', 'west'),
    ];
    const contract = extractFinalContract(bids);
    expect(contract.level).toBe(2);
    expect(contract.suit).toBe('clubs');
    expect(contract.declarer).toBe('north');
  });

  // 3. No-trump contract: 1NT - 2NT - 3 passes → contract = 2NT, declarer = NT bidder
  it('3. No-trump contract: 1NT (S) - 2NT (S) - 3x pas -> contract 2NT', () => {
    const bids: BiedCall[] = [
      p('1NT', 'south'),
      p('Pass', 'west'),
      p('2NT', 'south'),
      p('Pass', 'west'),
      p('Pass', 'north'),
      p('Pass', 'east'),
    ];
    const contract = extractFinalContract(bids);
    expect(contract.level).toBe(2);
    expect(contract.suit).toBe('notrump');
    expect(contract.declarer).toBe('south');
  });

  // 4. Doubled contract: 1♠ - Double - Pass - Pass - Pass → contract = 1♠ doubled
  it('4. Doubled contract: 1S (N) - Double (E) - 3x pas -> contract 1S gedoubleerd', () => {
    const bids: BiedCall[] = [
      p('1S', 'north'),
      p('Double', 'east'),
      p('Pass', 'south'),
      p('Pass', 'west'),
      p('Pass', 'north'),
    ];
    const contract = extractFinalContract(bids);
    expect(contract.level).toBe(1);
    expect(contract.suit).toBe('spades');
    expect(contract.isDouble).toBe(true);
    expect(contract.isRedouble).toBe(false);
  });

  // 5. Redoubled contract: 1♥ - Double - Redouble - Pass - Pass - Pass → contract = 1♥ redoubled
  it('5. Redoubled contract: 1H (S) - Double (W) - Redouble (S) - 3x pas -> contract 1H geredoubleerd', () => {
    const bids: BiedCall[] = [
      p('1H', 'south'),
      p('Double', 'west'),
      p('Redouble', 'south'),
      p('Pass', 'west'),
      p('Pass', 'north'),
      p('Pass', 'east'),
    ];
    const contract = extractFinalContract(bids);
    expect(contract.level).toBe(1);
    expect(contract.suit).toBe('hearts');
    expect(contract.isDouble).toBe(false);
    expect(contract.isRedouble).toBe(true);
  });

  // 6. Higher contract wins: 1♦ - 2♣ - 3♦ - Pass x Pass → contract = 3♦ (not 2♣)
  it('6. Higher contract wins: 1D - 2C - 3D - 3x pas -> contract 3D wint', () => {
    const bids: BiedCall[] = [
      p('1D', 'north'),
      p('2C', 'east'),
      p('3D', 'south'),
      p('Pass', 'west'),
      p('Pass', 'north'),
      p('Pass', 'east'),
    ];
    const contract = extractFinalContract(bids);
    expect(contract.level).toBe(3);
    expect(contract.suit).toBe('diamonds');
  });

  // 7. Declarer NS: NS partnership, South opened 1♥, North raised → declarer = South
  it('7. Declarer NS: NS partnerschap, South opent 1H, North verhoogt naar 2H -> declarer = South (Law 40)', () => {
    const bids: BiedCall[] = [
      p('1H', 'south'),
      p('Pass', 'west'),
      p('2H', 'north'),
      p('Pass', 'east'),
      p('Pass', 'south'),
      p('Pass', 'west'),
    ];
    const contract = extractFinalContract(bids);
    expect(contract.declarer).toBe('south');
    expect(contract.level).toBe(2);
    expect(contract.suit).toBe('hearts');
  });

  // 8. Declarer EW: EW partnership, East opened 1♠, West passed → declarer = East
  it('8. Declarer EW: EW partnerschap, East opent 1S, West past -> declarer = East', () => {
    const bids: BiedCall[] = [
      p('Pass', 'north'),
      p('1S', 'east'),
      p('Pass', 'south'),
      p('Pass', 'west'),
      p('Pass', 'north'),
    ];
    const contract = extractFinalContract(bids);
    expect(contract.declarer).toBe('east');
    expect(contract.level).toBe(1);
    expect(contract.suit).toBe('spades');
  });

  // 9. Last minor suit: 1♣ - 1♦ - 2♣ - 3 passes → declarer = last clubs bidder
  it('9. Last minor suit: 1C - 1D - 2C - 3x pas -> contract 2C', () => {
    const bids: BiedCall[] = [
      p('1C', 'north'),
      p('1D', 'east'),
      p('2C', 'north'),
      p('Pass', 'east'),
      p('Pass', 'south'),
      p('Pass', 'west'),
    ];
    const contract = extractFinalContract(bids);
    expect(contract.level).toBe(2);
    expect(contract.suit).toBe('clubs');
    expect(contract.declarer).toBe('north');
  });

  // 10. No bids: Pass x Pass → throw error (no contract)
  it('10. No bids: 4x pas levert geen contract op en gooit een error', () => {
    const bids: BiedCall[] = [
      p('Pass', 'north'),
      p('Pass', 'east'),
      p('Pass', 'south'),
      p('Pass', 'west'),
    ];
    expect(getLastBid(bids)).toBeNull();
    expect(() => extractFinalContract(bids)).toThrow();
  });

  // 11. Auction not complete: 1♣ - 1♥ - Pass (only 1 pass) → throw error
  it('11. Auction not complete: onvolledige veiling gooit error (Law 22)', () => {
    const bids: BiedCall[] = [
      p('1C', 'north'),
      p('1H', 'east'),
      p('Pass', 'south'),
    ];
    expect(isContractCompleted(bids)).toBe(false);
    expect(() => extractFinalContract(bids)).toThrow();
  });

  // 12. Edge case: 7NT redoubled → level=7, suit=notrump, redouble=true
  it('12. Edge case: 7NT redoubled -> level=7, suit=notrump, isRedouble=true', () => {
    const bids: BiedCall[] = [
      p('7NT', 'north'),
      p('Double', 'east'),
      p('Redouble', 'north'),
      p('Pass', 'east'),
      p('Pass', 'south'),
      p('Pass', 'west'),
    ];
    const contract = extractFinalContract(bids);
    expect(contract.level).toBe(7);
    expect(contract.suit).toBe('notrump');
    expect(contract.isDouble).toBe(false);
    expect(contract.isRedouble).toBe(true);
    expect(contract.declarer).toBe('north');
  });
});

describe('determineDeclarer', () => {
  const partnerships = { ns: ['north', 'south'] as [Speler, Speler], ew: ['east', 'west'] as [Speler, Speler] };

  it('geeft de eerste speler van het paar die de kleur noemde', () => {
    // North opent 1♥, South verhoogt naar 2♥ → declarer is North, niet South
    const bids: BiedCall[] = [
      { callType: 'bid', bieder: 'north', bod: { bieder: 'north', niveau: 1, kleur: 'hearts' } },
      { callType: 'pass', bieder: 'east' },
      { callType: 'bid', bieder: 'south', bod: { bieder: 'south', niveau: 2, kleur: 'hearts' } },
      { callType: 'pass', bieder: 'west' },
      { callType: 'pass', bieder: 'north' },
      { callType: 'pass', bieder: 'east' },
    ];
    expect(determineDeclarer(bids, 'hearts', partnerships)).toBe('north');
  });

  it('kiest de juiste partner bij een tegengesteld bod', () => {
    // East opent 1♠, West biedt 2♠ → declarer is East
    const bids: BiedCall[] = [
      { callType: 'bid', bieder: 'east', bod: { bieder: 'east', niveau: 1, kleur: 'spades' } },
      { callType: 'pass', bieder: 'south' },
      { callType: 'bid', bieder: 'west', bod: { bieder: 'west', niveau: 2, kleur: 'spades' } },
      { callType: 'pass', bieder: 'north' },
      { callType: 'pass', bieder: 'east' },
      { callType: 'pass', bieder: 'south' },
    ];
    expect(determineDeclarer(bids, 'spades', partnerships)).toBe('east');
  });
});

describe('getLastActionBeforeThreePasses', () => {
  it('geeft het laatste bod vóór drie opeenvolgende passes', () => {
    const bids: BiedCall[] = [
      { callType: 'bid', bieder: 'north', bod: { bieder: 'north', niveau: 1, kleur: 'clubs' } },
      { callType: 'pass', bieder: 'east' },
      { callType: 'pass', bieder: 'south' },
      { callType: 'pass', bieder: 'west' },
    ];
    expect(getLastActionBeforeThreePasses(bids)?.callType).toBe('bid');
  });

  it('geeft double als het contract gedoubleerd werd', () => {
    const bids: BiedCall[] = [
      { callType: 'bid', bieder: 'north', bod: { bieder: 'north', niveau: 1, kleur: 'spades' } },
      { callType: 'double', bieder: 'east' },
      { callType: 'pass', bieder: 'south' },
      { callType: 'pass', bieder: 'west' },
      { callType: 'pass', bieder: 'north' },
    ];
    expect(getLastActionBeforeThreePasses(bids)?.callType).toBe('double');
  });
});

describe('extractFinalContract', () => {
  it('geeft een compleet contract met declarer en doubling-status', () => {
    const bids: BiedCall[] = [
      { callType: 'bid', bieder: 'north', bod: { bieder: 'north', niveau: 1, kleur: 'hearts' } },
      { callType: 'pass', bieder: 'east' },
      { callType: 'bid', bieder: 'south', bod: { bieder: 'south', niveau: 2, kleur: 'hearts' } },
      { callType: 'pass', bieder: 'west' },
      { callType: 'pass', bieder: 'north' },
      { callType: 'pass', bieder: 'east' },
    ];

    const contract: FinalContract = extractFinalContract(bids);

    expect(contract.level).toBe(2);
    expect(contract.suit).toBe('hearts');
    expect(contract.declarer).toBe('north');
    expect(contract.isDouble).toBe(false);
    expect(contract.isRedouble).toBe(false);
  });
});
