import { describe, it, expect } from 'vitest';
import {
  berekenSpelAnalyses,
  berekenParenEindstand,
} from '../src/engine/pair-scoring';
import type { SpelResultaat } from '../src/types/pair-scoring';

describe('Sessie 26 — Parenwedstrijd-orkestratie (Matchpoints, Frequentiestaten & Percentages)', () => {
  describe('Punt 1 & 4 — Invoer en Validatie', () => {
    it('gooit een RangeError indien de resultatenlijst leeg is bij berekenSpelAnalyses', () => {
      expect(() => berekenSpelAnalyses([])).toThrow(RangeError);
    });

    it('gooit een RangeError indien de resultatenlijst leeg is bij berekenParenEindstand', () => {
      expect(() => berekenParenEindstand([])).toThrow(RangeError);
    });

    it('muteert de invoer-array niet (purity conform B10)', () => {
      const input: readonly SpelResultaat[] = Object.freeze([
        Object.freeze({ spelNummer: 1, tafelNummer: 1, nsPaar: 1, owPaar: 2, scoreNs: 420 }),
        Object.freeze({ spelNummer: 1, tafelNummer: 2, nsPaar: 3, owPaar: 4, scoreNs: -50 }),
      ]);
      const copy = [...input];

      berekenSpelAnalyses(input);
      expect(input).toEqual(copy);

      berekenParenEindstand(input);
      expect(input).toEqual(copy);
    });

    it('levert diep bevroren (immutable) objecten op', () => {
      const input: readonly SpelResultaat[] = [
        { spelNummer: 1, tafelNummer: 1, nsPaar: 1, owPaar: 2, scoreNs: 420 },
        { spelNummer: 1, tafelNummer: 2, nsPaar: 3, owPaar: 4, scoreNs: -50 },
      ];

      const analyses = berekenSpelAnalyses(input);
      expect(Object.isFrozen(analyses)).toBe(true);
      expect(Object.isFrozen(analyses[0])).toBe(true);
      expect(Object.isFrozen(analyses[0].frequenties)).toBe(true);
      expect(Object.isFrozen(analyses[0].frequenties[0])).toBe(true);

      const stand = berekenParenEindstand(input);
      expect(Object.isFrozen(stand)).toBe(true);
      expect(Object.isFrozen(stand[0])).toBe(true);
    });
  });

  describe('Punt 2 — Frequentiestaat per Spel (Law 78A)', () => {
    it('berekent frequentiestaat correct voor 3 tafels met gedeelde topscore', () => {
      // Law 78A (Matchpoint Scoring): 2 MP beat, 1 MP tie, 0 MP lower
      const input: readonly SpelResultaat[] = [
        { spelNummer: 1, tafelNummer: 1, nsPaar: 1, owPaar: 2, scoreNs: 420 },
        { spelNummer: 1, tafelNummer: 2, nsPaar: 3, owPaar: 4, scoreNs: 420 },
        { spelNummer: 1, tafelNummer: 3, nsPaar: 5, owPaar: 6, scoreNs: -50 },
      ];

      const analyses = berekenSpelAnalyses(input);
      expect(analyses).toHaveLength(1);

      const spel1 = analyses[0];
      expect(spel1.spelNummer).toBe(1);
      expect(spel1.aantalTafels).toBe(3);
      expect(spel1.maxMatchpoints).toBe(4); // 2 * (3 - 1) = 4
      expect(spel1.frequenties).toHaveLength(2);

      // Eerste regel: score 420 (frequentie 2)
      const regel420 = spel1.frequenties[0];
      expect(regel420.scoreNs).toBe(420);
      expect(regel420.frequentie).toBe(2);
      expect(regel420.nsParen).toEqual([1, 3]);
      expect(regel420.owParen).toEqual([2, 4]);
      expect(regel420.matchpointsNs).toBe(3); // beats -50 (2) + tie with 420 (1) = 3
      expect(regel420.matchpointsOw).toBe(1); // 4 - 3 = 1

      // Tweede regel: score -50 (frequentie 1)
      const regelMin50 = spel1.frequenties[1];
      expect(regelMin50.scoreNs).toBe(-50);
      expect(regelMin50.frequentie).toBe(1);
      expect(regelMin50.nsParen).toEqual([5]);
      expect(regelMin50.owParen).toEqual([6]);
      expect(regelMin50.matchpointsNs).toBe(0);
      expect(regelMin50.matchpointsOw).toBe(4);

      // Invariant: som van NS MP's = N * (N - 1) = 3 * 2 = 6
      const somNs = regel420.matchpointsNs * regel420.frequentie + regelMin50.matchpointsNs * regelMin50.frequentie;
      expect(somNs).toBe(6);

      // Som van OW MP's = N * (N - 1) = 6
      const somOw = regel420.matchpointsOw * regel420.frequentie + regelMin50.matchpointsOw * regelMin50.frequentie;
      expect(somOw).toBe(6);
    });

    it('berekent frequentiestaat correct bij 4 verschillende scores', () => {
      // Law 78A: 4 tafels, max MP = 2 * (4 - 1) = 6
      const input: readonly SpelResultaat[] = [
        { spelNummer: 1, tafelNummer: 1, nsPaar: 1, owPaar: 2, scoreNs: 650 },
        { spelNummer: 1, tafelNummer: 2, nsPaar: 3, owPaar: 4, scoreNs: 620 },
        { spelNummer: 1, tafelNummer: 3, nsPaar: 5, owPaar: 6, scoreNs: 170 },
        { spelNummer: 1, tafelNummer: 4, nsPaar: 7, owPaar: 8, scoreNs: -100 },
      ];

      const analyses = berekenSpelAnalyses(input);
      const freq = analyses[0].frequenties;
      expect(freq).toHaveLength(4);

      expect(freq[0].matchpointsNs).toBe(6); // 650 beats 3 -> 6
      expect(freq[0].matchpointsOw).toBe(0);

      expect(freq[1].matchpointsNs).toBe(4); // 620 beats 2 -> 4
      expect(freq[1].matchpointsOw).toBe(2);

      expect(freq[2].matchpointsNs).toBe(2); // 170 beats 1 -> 2
      expect(freq[2].matchpointsOw).toBe(4);

      expect(freq[3].matchpointsNs).toBe(0); // -100 beats 0 -> 0
      expect(freq[3].matchpointsOw).toBe(6);

      // Invariant: som NS = 6 + 4 + 2 + 0 = 12 = 4 * 3
      const somNs = freq.reduce((acc, r) => acc + r.matchpointsNs, 0);
      expect(somNs).toBe(12);
    });

    it('berekent gelijke matchpoints wanneer alle scores identiek zijn', () => {
      // 3 tafels, allen score 110: tie with 2 others -> 2 MP each
      const input: readonly SpelResultaat[] = [
        { spelNummer: 10, tafelNummer: 1, nsPaar: 1, owPaar: 2, scoreNs: 110 },
        { spelNummer: 10, tafelNummer: 2, nsPaar: 3, owPaar: 4, scoreNs: 110 },
        { spelNummer: 10, tafelNummer: 3, nsPaar: 5, owPaar: 6, scoreNs: 110 },
      ];

      const analyses = berekenSpelAnalyses(input);
      const spel = analyses[0];
      expect(spel.frequenties).toHaveLength(1);
      expect(spel.frequenties[0].matchpointsNs).toBe(2);
      expect(spel.frequenties[0].matchpointsOw).toBe(2);
      expect(spel.frequenties[0].frequentie).toBe(3);
    });

    it('groepeert meerdere spellen gesorteerd op spelnummer', () => {
      const input: readonly SpelResultaat[] = [
        { spelNummer: 2, tafelNummer: 1, nsPaar: 1, owPaar: 2, scoreNs: 100 },
        { spelNummer: 1, tafelNummer: 1, nsPaar: 1, owPaar: 2, scoreNs: 400 },
        { spelNummer: 2, tafelNummer: 2, nsPaar: 3, owPaar: 4, scoreNs: -50 },
        { spelNummer: 1, tafelNummer: 2, nsPaar: 3, owPaar: 4, scoreNs: 400 },
      ];

      const analyses = berekenSpelAnalyses(input);
      expect(analyses).toHaveLength(2);
      expect(analyses[0].spelNummer).toBe(1);
      expect(analyses[1].spelNummer).toBe(2);
    });
  });

  describe('Punt 3 — Cumulatieve Eindstand per Paar', () => {
    it('berekent eindstand over 2 spellen voor 6 paren met percentages en rangschikking', () => {
      // 2 spellen, 3 tafels (paren 1 t/m 6)
      // Spel 1:
      // T1: NS 1 vs OW 2: 420 -> NS: 3 MP, OW: 1 MP (max 4)
      // T2: NS 3 vs OW 4: 420 -> NS: 3 MP, OW: 1 MP
      // T3: NS 5 vs OW 6: -50 -> NS: 0 MP, OW: 4 MP
      // Spel 2:
      // T1: NS 1 vs OW 4: -100 -> NS: 0 MP, OW: 4 MP
      // T2: NS 3 vs OW 6: 140  -> NS: 2 MP, OW: 2 MP (tie with 140)
      // T3: NS 5 vs OW 2: 140  -> NS: 2 MP, OW: 2 MP
      //
      // Totale MP's over spel 1 en 2 (max MP per spel = 4, totaal max = 8):
      // Paar 3 (NS, NS): 3 + 3 = 6 MP -> 6/8 = 75.00% (140 verslaat -100 [2 MP] + deelt met 140 [1 MP] = 3 MP)
      // Paar 4 (OW, OW): 1 + 4 = 5 MP -> 5/8 = 62.50%
      // Paar 6 (OW, OW): 4 + 1 = 5 MP -> 5/8 = 62.50%
      // Paar 1 (NS, NS): 3 + 0 = 3 MP -> 3/8 = 37.50%
      // Paar 5 (NS, NS): 0 + 3 = 3 MP -> 3/8 = 37.50%
      // Paar 2 (OW, OW): 1 + 1 = 2 MP -> 2/8 = 25.00%
      const input: readonly SpelResultaat[] = [
        { spelNummer: 1, tafelNummer: 1, nsPaar: 1, owPaar: 2, scoreNs: 420 },
        { spelNummer: 1, tafelNummer: 2, nsPaar: 3, owPaar: 4, scoreNs: 420 },
        { spelNummer: 1, tafelNummer: 3, nsPaar: 5, owPaar: 6, scoreNs: -50 },
        { spelNummer: 2, tafelNummer: 1, nsPaar: 1, owPaar: 4, scoreNs: -100 },
        { spelNummer: 2, tafelNummer: 2, nsPaar: 3, owPaar: 6, scoreNs: 140 },
        { spelNummer: 2, tafelNummer: 3, nsPaar: 5, owPaar: 2, scoreNs: 140 },
      ];

      const stand = berekenParenEindstand(input);
      expect(stand).toHaveLength(6);

      // Paar 3 is 1e: 6/8 = 75%
      expect(stand[0].paarNummer).toBe(3);
      expect(stand[0].totaalMatchpoints).toBe(6);
      expect(stand[0].maxMatchpoints).toBe(8);
      expect(stand[0].percentage).toBe(75.00);
      expect(stand[0].ranglijstPositie).toBe(1);

      // Paar 4 en 6 delen de 2e plaats: 5/8 = 62.50%
      expect(stand[1].percentage).toBe(62.50);
      expect(stand[2].percentage).toBe(62.50);
      expect(stand[1].ranglijstPositie).toBe(2);
      expect(stand[2].ranglijstPositie).toBe(2);

      // Paar 1 en 5 delen de 4e plaats: 3/8 = 37.50%
      expect(stand[3].percentage).toBe(37.50);
      expect(stand[4].percentage).toBe(37.50);
      expect(stand[3].ranglijstPositie).toBe(4);
      expect(stand[4].ranglijstPositie).toBe(4);

      // Paar 2 is 6e: 2/8 = 25.00%
      expect(stand[5].paarNummer).toBe(2);
      expect(stand[5].percentage).toBe(25.00);
      expect(stand[5].ranglijstPositie).toBe(6);
    });

    it('ondersteunt paren die zowel NS als OW spelen (zoals bij Howell)', () => {
      // Paar 1 speelt Spel 1 als NS (+400 vs Paar 2) en Spel 2 als OW (-400 vs Paar 3, dus OW krijgt +400!)
      // Spel 1 (2 tafels, max MP = 2):
      // T1: NS 1 vs OW 2: +400 (NS 2 MP, OW 0 MP)
      // T2: NS 3 vs OW 4: -100 (NS 0 MP, OW 2 MP)
      // Spel 2 (2 tafels, max MP = 2):
      // T1: NS 3 vs OW 1: -400 (NS 0 MP, OW 2 MP)
      // T2: NS 2 vs OW 4: +100 (NS 2 MP, OW 0 MP)
      const input: readonly SpelResultaat[] = [
        { spelNummer: 1, tafelNummer: 1, nsPaar: 1, owPaar: 2, scoreNs: 400 },
        { spelNummer: 1, tafelNummer: 2, nsPaar: 3, owPaar: 4, scoreNs: -100 },
        { spelNummer: 2, tafelNummer: 1, nsPaar: 3, owPaar: 1, scoreNs: -400 },
        { spelNummer: 2, tafelNummer: 2, nsPaar: 2, owPaar: 4, scoreNs: 100 },
      ];

      const stand = berekenParenEindstand(input);
      // Paar 1: Spel 1 (NS: 2 MP) + Spel 2 (OW: 2 MP) = 4 MP / 4 = 100%
      const p1 = stand.find(p => p.paarNummer === 1);
      expect(p1).toBeDefined();
      expect(p1!.totaalMatchpoints).toBe(4);
      expect(p1!.maxMatchpoints).toBe(4);
      expect(p1!.percentage).toBe(100.00);
      expect(p1!.ranglijstPositie).toBe(1);
    });

    it('rondt percentages exact af op 2 decimalen', () => {
      // 4 tafels, max MP per spel = 6:
      // Paar 3: 4 MP op 6 -> 4/6 = 66.6666... -> 66.67%
      // Paar 5: 2 MP op 6 -> 2/6 = 33.3333... -> 33.33%
      const input: readonly SpelResultaat[] = [
        { spelNummer: 1, tafelNummer: 1, nsPaar: 1, owPaar: 2, scoreNs: 650 },
        { spelNummer: 1, tafelNummer: 2, nsPaar: 3, owPaar: 4, scoreNs: 620 },
        { spelNummer: 1, tafelNummer: 3, nsPaar: 5, owPaar: 6, scoreNs: 170 },
        { spelNummer: 1, tafelNummer: 4, nsPaar: 7, owPaar: 8, scoreNs: -100 },
      ];
      const stand = berekenParenEindstand(input);
      const p3 = stand.find(p => p.paarNummer === 3)!;
      const p5 = stand.find(p => p.paarNummer === 5)!;
      expect(p3.percentage).toBe(66.67);
      expect(p5.percentage).toBe(33.33);
    });

    it('geeft alle percentages binnen het bereik [0.00, 100.00]', () => {
      const input: readonly SpelResultaat[] = [
        { spelNummer: 1, tafelNummer: 1, nsPaar: 1, owPaar: 2, scoreNs: 100 },
        { spelNummer: 1, tafelNummer: 2, nsPaar: 3, owPaar: 4, scoreNs: 200 },
      ];

      const stand = berekenParenEindstand(input);
      for (const p of stand) {
        expect(p.percentage).toBeGreaterThanOrEqual(0);
        expect(p.percentage).toBeLessThanOrEqual(100);
      }
    });
  });
});
