import { describe, it, expect } from 'vitest';
import {
  parsePBN,
  parseHand,
  validatePbnDeal,
  exportNaarPbn,
  importeerVanPbn,
} from '../src/engine/pbn';
import type { PbnDeal, SpelState } from '../src/types/pbn';
import { Kleur, Rang, type Deal } from '../src/types/cards';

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

describe('Sessie 38 — PBN-bestand Import & Export Interface', () => {
  function maakVoorbeeldDeal(): Deal {
    return {
      north: [
        { kleur: Kleur.Schoppen, rang: Rang.Aas },
        { kleur: Kleur.Schoppen, rang: Rang.Heer },
        { kleur: Kleur.Schoppen, rang: Rang.Vrouw },
        { kleur: Kleur.Schoppen, rang: Rang.Boer },
        { kleur: Kleur.Harten, rang: Rang.Tien },
        { kleur: Kleur.Harten, rang: Rang.Negen },
        { kleur: Kleur.Harten, rang: Rang.Acht },
        { kleur: Kleur.Ruiten, rang: Rang.Zeven },
        { kleur: Kleur.Ruiten, rang: Rang.Zes },
        { kleur: Kleur.Ruiten, rang: Rang.Vijf },
        { kleur: Kleur.Klaveren, rang: Rang.Vier },
        { kleur: Kleur.Klaveren, rang: Rang.Drie },
        { kleur: Kleur.Klaveren, rang: Rang.Twee },
      ],
      east: [
        { kleur: Kleur.Schoppen, rang: Rang.Tien },
        { kleur: Kleur.Schoppen, rang: Rang.Negen },
        { kleur: Kleur.Schoppen, rang: Rang.Acht },
        { kleur: Kleur.Harten, rang: Rang.Aas },
        { kleur: Kleur.Harten, rang: Rang.Heer },
        { kleur: Kleur.Harten, rang: Rang.Vrouw },
        { kleur: Kleur.Harten, rang: Rang.Boer },
        { kleur: Kleur.Ruiten, rang: Rang.Vier },
        { kleur: Kleur.Ruiten, rang: Rang.Drie },
        { kleur: Kleur.Ruiten, rang: Rang.Twee },
        { kleur: Kleur.Klaveren, rang: Rang.Zeven },
        { kleur: Kleur.Klaveren, rang: Rang.Zes },
        { kleur: Kleur.Klaveren, rang: Rang.Vijf },
      ],
      south: [
        { kleur: Kleur.Schoppen, rang: Rang.Zeven },
        { kleur: Kleur.Schoppen, rang: Rang.Zes },
        { kleur: Kleur.Schoppen, rang: Rang.Vijf },
        { kleur: Kleur.Harten, rang: Rang.Zeven },
        { kleur: Kleur.Harten, rang: Rang.Zes },
        { kleur: Kleur.Harten, rang: Rang.Vijf },
        { kleur: Kleur.Ruiten, rang: Rang.Aas },
        { kleur: Kleur.Ruiten, rang: Rang.Heer },
        { kleur: Kleur.Ruiten, rang: Rang.Vrouw },
        { kleur: Kleur.Ruiten, rang: Rang.Boer },
        { kleur: Kleur.Klaveren, rang: Rang.Tien },
        { kleur: Kleur.Klaveren, rang: Rang.Negen },
        { kleur: Kleur.Klaveren, rang: Rang.Acht },
      ],
      west: [
        { kleur: Kleur.Schoppen, rang: Rang.Vier },
        { kleur: Kleur.Schoppen, rang: Rang.Drie },
        { kleur: Kleur.Schoppen, rang: Rang.Twee },
        { kleur: Kleur.Harten, rang: Rang.Vier },
        { kleur: Kleur.Harten, rang: Rang.Drie },
        { kleur: Kleur.Harten, rang: Rang.Twee },
        { kleur: Kleur.Ruiten, rang: Rang.Tien },
        { kleur: Kleur.Ruiten, rang: Rang.Negen },
        { kleur: Kleur.Ruiten, rang: Rang.Acht },
        { kleur: Kleur.Klaveren, rang: Rang.Aas },
        { kleur: Kleur.Klaveren, rang: Rang.Heer },
        { kleur: Kleur.Klaveren, rang: Rang.Vrouw },
        { kleur: Kleur.Klaveren, rang: Rang.Boer },
      ],
    };
  }

  it('1) exportNaarPbn genereert conforme PBN-string met tags en [Deal "N:..."]', () => {
    const deal = maakVoorbeeldDeal();
    const state: SpelState = {
      event: 'MyBridge Test Match',
      site: 'Utrecht',
      date: '2026.11.03',
      board: 1,
      dealer: 'N',
      vulnerable: 'None',
      deal,
      declarer: 'N',
      contract: '4S',
      result: '10',
      bids: ['1S', 'Pass', '2S', 'Pass', '4S', 'Pass', 'Pass', 'Pass'],
    };

    const pbnString = exportNaarPbn(state);
    expect(typeof pbnString).toBe('string');
    expect(pbnString).toContain('[Event "MyBridge Test Match"]');
    expect(pbnString).toContain('[Dealer "N"]');
    expect(pbnString).toContain('[Vulnerable "None"]');
    expect(pbnString).toContain('[Contract "4S"]');
    expect(pbnString).toContain('[Declarer "N"]');
    expect(pbnString).toContain('[Deal "N:AKQJ.T98.765.432 T98.AKQJ.432.765 765.765.AKQJ.T98 432.432.T98.AKQJ"]');
    expect(pbnString).toContain('[Auction "N"]');
    expect(pbnString).toContain('1S Pass 2S Pass');
  });

  it('2) importeerVanPbn parset PBN-string naar gestructureerde SpelState', () => {
    const rawPbn = `
[Event "WBF Championship"]
[Site "Lyon"]
[Date "2026.11.03"]
[Board "4"]
[Dealer "W"]
[Vulnerable "All"]
[Deal "N:AKQJ.T98.765.432 T98.AKQJ.432.765 765.765.AKQJ.T98 432.432.T98.AKQJ"]
[Declarer "S"]
[Contract "3NT"]
[Result "9"]
[Auction "W"]
Pass 1NT Pass 3NT
Pass Pass Pass
`;
    const state = importeerVanPbn(rawPbn);
    expect(state).toBeDefined();
    expect(state.event).toBe('WBF Championship');
    expect(state.dealer).toBe('W');
    expect(state.vulnerable).toBe('All');
    expect(state.board).toBe(4);
    expect(state.contract).toBe('3NT');
    expect(state.declarer).toBe('S');
    expect(state.bids).toEqual(['Pass', '1NT', 'Pass', '3NT', 'Pass', 'Pass', 'Pass']);

    // Handen moeten 13 kaarten per richting bevatten
    expect(state.deal.north).toHaveLength(13);
    expect(state.deal.east).toHaveLength(13);
    expect(state.deal.south).toHaveLength(13);
    expect(state.deal.west).toHaveLength(13);

    // Noord heeft Schoppen A, K, Q, J
    const northSpades = state.deal.north
      .filter((k) => k.kleur === Kleur.Schoppen)
      .map((k) => k.rang);
    expect(northSpades).toEqual([Rang.Aas, Rang.Heer, Rang.Vrouw, Rang.Boer]);
  });

  it('3) Round-trip validatie: exportNaarPbn -> importeerVanPbn reproduceert identieke data', () => {
    const deal = maakVoorbeeldDeal();
    const origineel: SpelState = {
      event: 'Round Trip Challenge',
      site: 'Amsterdam',
      date: '2026.11.03',
      board: 7,
      dealer: 'S',
      vulnerable: 'EW',
      deal,
      declarer: 'N',
      contract: '6NT',
      result: '12',
      bids: ['1C', 'Pass', '1H', 'Pass', '6NT', 'Pass', 'Pass', 'Pass'],
    };

    const geexporteerd = exportNaarPbn(origineel);
    const geimporteerd = importeerVanPbn(geexporteerd);

    expect(geimporteerd.event).toBe(origineel.event);
    expect(geimporteerd.board).toBe(origineel.board);
    expect(geimporteerd.dealer).toBe(origineel.dealer);
    expect(geimporteerd.vulnerable).toBe(origineel.vulnerable);
    expect(geimporteerd.contract).toBe(origineel.contract);
    expect(geimporteerd.declarer).toBe(origineel.declarer);
    expect(geimporteerd.bids).toEqual(origineel.bids);

    // Verifieer identieke kaarten in alle 4 de handen
    for (const speler of ['north', 'east', 'south', 'west'] as const) {
      expect(geimporteerd.deal[speler]).toHaveLength(13);
      for (let i = 0; i < 13; i++) {
        expect(geimporteerd.deal[speler][i].kleur).toBe(origineel.deal[speler][i].kleur);
        expect(geimporteerd.deal[speler][i].rang).toBe(origineel.deal[speler][i].rang);
      }
    }
  });

  it('4) Kleursortering en canonieke PBN-ordening (S.H.D.C en rang hoog naar laag)', () => {
    const ongeordendeDeal: Deal = {
      north: [
        { kleur: Kleur.Klaveren, rang: Rang.Twee },
        { kleur: Kleur.Schoppen, rang: Rang.Aas },
        { kleur: Kleur.Ruiten, rang: Rang.Zes },
        { kleur: Kleur.Harten, rang: Rang.Tien },
        { kleur: Kleur.Schoppen, rang: Rang.Boer },
        { kleur: Kleur.Harten, rang: Rang.Aas },
        { kleur: Kleur.Ruiten, rang: Rang.Aas },
        { kleur: Kleur.Klaveren, rang: Rang.Aas },
        { kleur: Kleur.Schoppen, rang: Rang.Tien },
        { kleur: Kleur.Harten, rang: Rang.Twee },
        { kleur: Kleur.Ruiten, rang: Rang.Twee },
        { kleur: Kleur.Klaveren, rang: Rang.Heer },
        { kleur: Kleur.Schoppen, rang: Rang.Twee },
      ],
      east: maakVoorbeeldDeal().east,
      south: maakVoorbeeldDeal().south,
      west: maakVoorbeeldDeal().west,
    };

    const pbn = exportNaarPbn({ deal: ongeordendeDeal, dealer: 'N' });
    // Schoppen: A, J, 10, 2 -> AJT2
    // Harten: A, 10, 2 -> AT2
    // Ruiten: A, 6, 2 -> A62
    // Klaveren: A, K, 2 -> AK2
    expect(pbn).toContain('AJT2.AT2.A62.AK2');
  });

  it('5) importeerVanPbn werpt duidelijke Error bij lege of ongeldige PBN-tekst', () => {
    expect(() => importeerVanPbn('')).toThrow(/Geen geldige PBN/);
    expect(() => importeerVanPbn('   ; alleen commentaar   ')).toThrow(/Geen geldige PBN/);
    expect(() => importeerVanPbn('[Event "Test"]\n[Board "1"]')).toThrow(/ontbreekt Deal-tag of kaarten/);
  });

  it('6) exportNaarPbn en importeerVanPbn ondersteunen optionele speelhistorie ([Play "..."])', () => {
    const deal = maakVoorbeeldDeal();
    const stateMetSpel: SpelState = {
      deal,
      dealer: 'N',
      contract: '4S',
      play: {
        leader: 'E',
        lines: ['HA H5 H2 H8', 'HK H6 H3 H9'],
      },
    };

    const pbn = exportNaarPbn(stateMetSpel);
    expect(pbn).toContain('[Play "E"]');
    expect(pbn).toContain('HA H5 H2 H8');
    expect(pbn).toContain('HK H6 H3 H9');

    const imported = importeerVanPbn(pbn);
    expect(imported.play).toBeDefined();
    expect(imported.play?.leader).toBe('E');
    expect(imported.play?.lines).toEqual(['HA H5 H2 H8', 'HK H6 H3 H9']);
  });
});
