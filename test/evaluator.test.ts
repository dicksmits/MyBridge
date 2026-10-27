import { describe, it, expect } from 'vitest';
import { Kleur, Rang, type Kaart, type Hand } from '../src/types/cards';
import { evaluerenHand } from '../src/engine/evaluator';

function k(kleur: Kleur, rang: Rang, index: number = 0): Kaart {
  return { kleur, rang, id: `${kleur}-${rang}-${index}` };
}

describe('evaluerenHand', () => {
  // Test a: HCP: A-K-Q-J = 10 punten
  it('a) berekent HCP correct voor A-K-Q-J (10 punten)', () => {
    const hand: Hand = [
      k(Kleur.Schoppen, Rang.Aas),
      k(Kleur.Harten, Rang.Heer),
      k(Kleur.Ruiten, Rang.Vrouw),
      k(Kleur.Klaveren, Rang.Boer),
    ];
    const beoordeling = evaluerenHand(hand);
    expect(beoordeling.hcp).toBe(10);
  });

  // Test b: HCP: alleen kleine kaarten = 0 punten
  it('b) berekent 0 HCP voor alleen kleine kaarten', () => {
    const hand: Hand = [
      k(Kleur.Schoppen, Rang.Tien),
      k(Kleur.Schoppen, Rang.Negen),
      k(Kleur.Harten, Rang.Acht),
      k(Kleur.Harten, Rang.Zeven),
      k(Kleur.Ruiten, Rang.Zes),
      k(Kleur.Ruiten, Rang.Vijf),
      k(Kleur.Klaveren, Rang.Vier),
      k(Kleur.Klaveren, Rang.Drie),
      k(Kleur.Klaveren, Rang.Twee),
    ];
    const beoordeling = evaluerenHand(hand);
    expect(beoordeling.hcp).toBe(0);
  });

  // Test c: Lengtepunten: 5-kaart geeft +1
  it('c) kent +1 lengtepunt toe voor een 5-kaart', () => {
    // 5 Schoppen, 3 Harten, 3 Ruiten, 2 Klaveren
    const hand: Hand = [
      k(Kleur.Schoppen, Rang.Twee),
      k(Kleur.Schoppen, Rang.Drie),
      k(Kleur.Schoppen, Rang.Vier),
      k(Kleur.Schoppen, Rang.Vijf),
      k(Kleur.Schoppen, Rang.Zes),
      k(Kleur.Harten, Rang.Twee),
      k(Kleur.Harten, Rang.Drie),
      k(Kleur.Harten, Rang.Vier),
      k(Kleur.Ruiten, Rang.Twee),
      k(Kleur.Ruiten, Rang.Drie),
      k(Kleur.Ruiten, Rang.Vier),
      k(Kleur.Klaveren, Rang.Twee),
      k(Kleur.Klaveren, Rang.Drie),
    ];
    const beoordeling = evaluerenHand(hand);
    expect(beoordeling.lengtepunten).toBe(1);
  });

  // Test d: Lengtepunten: 6-kaart geeft +2
  it('d) kent +2 lengtepunten toe voor een 6-kaart', () => {
    // 6 Schoppen, 3 Harten, 2 Ruiten, 2 Klaveren
    const hand: Hand = [
      k(Kleur.Schoppen, Rang.Twee),
      k(Kleur.Schoppen, Rang.Drie),
      k(Kleur.Schoppen, Rang.Vier),
      k(Kleur.Schoppen, Rang.Vijf),
      k(Kleur.Schoppen, Rang.Zes),
      k(Kleur.Schoppen, Rang.Zeven),
      k(Kleur.Harten, Rang.Twee),
      k(Kleur.Harten, Rang.Drie),
      k(Kleur.Harten, Rang.Vier),
      k(Kleur.Ruiten, Rang.Twee),
      k(Kleur.Ruiten, Rang.Drie),
      k(Kleur.Klaveren, Rang.Twee),
      k(Kleur.Klaveren, Rang.Drie),
    ];
    const beoordeling = evaluerenHand(hand);
    expect(beoordeling.lengtepunten).toBe(2);
  });

  // Test e: Evenwichtig: 4432 = true
  it('e) herkent een 4432 verdeling als evenwichtig', () => {
    // 4 Schoppen, 4 Harten, 3 Ruiten, 2 Klaveren
    const hand: Hand = [
      k(Kleur.Schoppen, Rang.Twee),
      k(Kleur.Schoppen, Rang.Drie),
      k(Kleur.Schoppen, Rang.Vier),
      k(Kleur.Schoppen, Rang.Vijf),
      k(Kleur.Harten, Rang.Twee),
      k(Kleur.Harten, Rang.Drie),
      k(Kleur.Harten, Rang.Vier),
      k(Kleur.Harten, Rang.Vijf),
      k(Kleur.Ruiten, Rang.Twee),
      k(Kleur.Ruiten, Rang.Drie),
      k(Kleur.Ruiten, Rang.Vier),
      k(Kleur.Klaveren, Rang.Twee),
      k(Kleur.Klaveren, Rang.Drie),
    ];
    const beoordeling = evaluerenHand(hand);
    expect(beoordeling.evenwichtig).toBe(true);
  });

  // Test f: Evenwichtig: 5431 = false
  it('f) herkent een 5431 verdeling als onevenwichtig', () => {
    // 5 Schoppen, 4 Harten, 3 Ruiten, 1 Klaveren
    const hand: Hand = [
      k(Kleur.Schoppen, Rang.Twee),
      k(Kleur.Schoppen, Rang.Drie),
      k(Kleur.Schoppen, Rang.Vier),
      k(Kleur.Schoppen, Rang.Vijf),
      k(Kleur.Schoppen, Rang.Zes),
      k(Kleur.Harten, Rang.Twee),
      k(Kleur.Harten, Rang.Drie),
      k(Kleur.Harten, Rang.Vier),
      k(Kleur.Harten, Rang.Vijf),
      k(Kleur.Ruiten, Rang.Twee),
      k(Kleur.Ruiten, Rang.Drie),
      k(Kleur.Ruiten, Rang.Vier),
      k(Kleur.Klaveren, Rang.Twee),
    ];
    const beoordeling = evaluerenHand(hand);
    expect(beoordeling.evenwichtig).toBe(false);
  });

  // Test g: Vorm: 5332 hand retourneert "5332"
  it('g) retourneert "5332" als vorm voor een 5332 verdeling', () => {
    // 5 Schoppen, 3 Harten, 3 Ruiten, 2 Klaveren
    const hand: Hand = [
      k(Kleur.Schoppen, Rang.Twee),
      k(Kleur.Schoppen, Rang.Drie),
      k(Kleur.Schoppen, Rang.Vier),
      k(Kleur.Schoppen, Rang.Vijf),
      k(Kleur.Schoppen, Rang.Zes),
      k(Kleur.Harten, Rang.Twee),
      k(Kleur.Harten, Rang.Drie),
      k(Kleur.Harten, Rang.Vier),
      k(Kleur.Ruiten, Rang.Twee),
      k(Kleur.Ruiten, Rang.Drie),
      k(Kleur.Ruiten, Rang.Vier),
      k(Kleur.Klaveren, Rang.Twee),
      k(Kleur.Klaveren, Rang.Drie),
    ];
    const beoordeling = evaluerenHand(hand);
    expect(beoordeling.vorm).toBe('5332');
  });

  // Test h: Lege hand = 0 HCP, 0 lengtepunten, evenwichtig = true
  it('h) evalueert een lege hand als 0 HCP, 0 lengtepunten, evenwichtig = true', () => {
    const hand: Hand = [];
    const beoordeling = evaluerenHand(hand);
    expect(beoordeling.hcp).toBe(0);
    expect(beoordeling.lengtepunten).toBe(0);
    expect(beoordeling.kortepunten).toBe(0);
    expect(beoordeling.evenwichtig).toBe(true);
    expect(beoordeling.vorm).toBe('0000');
    expect(beoordeling.zarPunten).toBe(0);
  });

  // Test i: ZAR evaluatie handen (extreem en evenwichtig)
  describe('i) ZAR punten evaluatie', () => {
    it('berekent ZAR punten voor een evenwichtige 4333 hand met 10 HCP en 3 controls', () => {
      // 4 Schoppen (A), 3 Harten (K), 3 Ruiten (Q), 3 Klaveren (J)
      // HCP = 4 + 3 + 2 + 1 = 10
      // Controls = A(2) + K(1) = 3
      // Distributie = (4 + 3) + (4 - 3) = 7 + 1 = 8
      // ZAR = 10 + 3 + 8 = 21
      const hand: Hand = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Schoppen, Rang.Vier),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Vrouw),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Klaveren, Rang.Boer),
        k(Kleur.Klaveren, Rang.Twee),
        k(Kleur.Klaveren, Rang.Drie),
      ];
      const beoordeling = evaluerenHand(hand);
      expect(beoordeling.hcp).toBe(10);
      expect(beoordeling.zarPunten).toBe(21);
    });

    it('berekent ZAR punten voor een extreme 7510 hand met 10 HCP en 3 controls', () => {
      // 7 Schoppen (A, K, Q, J, 5, 4, 3) -> HCP = 10, Controls = 3
      // 5 Harten (6, 5, 4, 3, 2)
      // 1 Ruiten (2)
      // 0 Klaveren
      // Distributie = (7 + 5) + (7 - 0) = 12 + 7 = 19
      // ZAR = 10 + 3 + 19 = 32
      const hand: Hand = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Schoppen, Rang.Boer),
        k(Kleur.Schoppen, Rang.Vijf),
        k(Kleur.Schoppen, Rang.Vier),
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Harten, Rang.Zes),
        k(Kleur.Harten, Rang.Vijf),
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Twee),
      ];
      const beoordeling = evaluerenHand(hand);
      expect(beoordeling.hcp).toBe(10);
      expect(beoordeling.vorm).toBe('7510');
      expect(beoordeling.zarPunten).toBe(32);
    });
  });
});
