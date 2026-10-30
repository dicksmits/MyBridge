import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { parsePBN } from '../src/engine/pbn';
import { parseScoreString, impVerschil } from '../src/engine/tournament';
import { DeelnemerScore } from '../src/types/team-scoring';
import { berekenCrossImpPerBord } from '../src/engine/team-scoring';

describe('Sessie 15 — Cross-IMP per bord', () => {
  // =========================================================================
  // Invarianten (1 t/m 10)
  // =========================================================================
  describe('Invarianten (harde tests 1 t/m 10)', () => {
    // 1. Som totaalImp = 0 (exact)
    it('1) Som totaalImp = 0 exact over alle deelnemers', () => {
      const scores: DeelnemerScore[] = [
        { deelnemer: 'Paar 1', score: 620 },
        { deelnemer: 'Paar 2', score: 170 },
        { deelnemer: 'Paar 3', score: -100 },
        { deelnemer: 'Paar 4', score: -200 },
        { deelnemer: 'Paar 5', score: 650 },
      ];
      const res = berekenCrossImpPerBord(scores);
      const somTotaal = res.reduce((acc, curr) => acc + curr.totaalImp, 0);
      expect(somTotaal).toBe(0);
    });

    // 2. Som crossImp ≈ 0 (binnen afrondingstolerantie)
    it('2) Som crossImp ≈ 0 binnen afrondingstolerantie', () => {
      const scores: DeelnemerScore[] = [
        { deelnemer: 'Paar 1', score: 400 },
        { deelnemer: 'Paar 2', score: 430 },
        { deelnemer: 'Paar 3', score: -50 },
        { deelnemer: 'Paar 4', score: -100 },
      ];
      const res = berekenCrossImpPerBord(scores);
      const somCross = res.reduce((acc, curr) => acc + curr.crossImp, 0);
      expect(somCross).toBeCloseTo(0, 2);
    });

    // 3. Volgorde behouden
    it('3) Volgorde behouden: uitvoer[i].deelnemer === invoer[i].deelnemer', () => {
      const scores: DeelnemerScore[] = [
        { deelnemer: 'Z', score: -100 },
        { deelnemer: 'A', score: 600 },
        { deelnemer: 'M', score: 140 },
      ];
      const res = berekenCrossImpPerBord(scores);
      expect(res.map((r) => r.deelnemer)).toEqual(['Z', 'A', 'M']);
    });

    // 4. Puur: geen mutatie van invoer
    it('4) Puur: invoerarray en objecten worden niet gewijzigd', () => {
      const scores: readonly DeelnemerScore[] = Object.freeze([
        Object.freeze({ deelnemer: 'P1', score: 420 }),
        Object.freeze({ deelnemer: 'P2', score: -50 }),
      ]);
      const res = berekenCrossImpPerBord(scores);
      expect(res).toHaveLength(2);
      expect(scores[0].score).toBe(420);
    });

    // 5. Symmetrie: verwissel twee scores van plaats -> resultaten verwisselen mee
    it('5) Symmetrie: verwisselen van scores verwisselt de uitslagen', () => {
      const s1: DeelnemerScore[] = [
        { deelnemer: 'A', score: 620 },
        { deelnemer: 'B', score: -100 },
        { deelnemer: 'C', score: 140 },
      ];
      const s2: DeelnemerScore[] = [
        { deelnemer: 'B', score: -100 },
        { deelnemer: 'A', score: 620 },
        { deelnemer: 'C', score: 140 },
      ];
      const res1 = berekenCrossImpPerBord(s1);
      const res2 = berekenCrossImpPerBord(s2);
      expect(res1[0].crossImp).toBe(res2[1].crossImp);
      expect(res1[1].crossImp).toBe(res2[0].crossImp);
      expect(res1[2].crossImp).toBe(res2[2].crossImp);
    });

    // 6. N = 1: alle velden 0, aantalVergelijkingen 0, geen NaN of deling door nul
    it('6) N = 1: alle velden 0, aantalVergelijkingen 0', () => {
      const res = berekenCrossImpPerBord([{ deelnemer: 'Solo', score: 420 }]);
      expect(res).toEqual([
        {
          deelnemer: 'Solo',
          totaalImp: 0,
          crossImp: 0,
          aantalVergelijkingen: 0,
        },
      ]);
      expect(Number.isNaN(res[0].crossImp)).toBe(false);
    });

    // 7. N = 0: RangeError met duidelijke melding
    it('7) N = 0: RangeError gooien bij lege lijst', () => {
      expect(() => berekenCrossImpPerBord([])).toThrow(RangeError);
    });

    // 8. Geen -0: geen enkel veld is -0
    it('8) Geen -0: normalizeZero voorkomt negatieve nul', () => {
      const scores: DeelnemerScore[] = [
        { deelnemer: 'P1', score: 100 },
        { deelnemer: 'P2', score: 100 },
      ];
      const res = berekenCrossImpPerBord(scores);
      expect(Object.is(res[0].totaalImp, -0)).toBe(false);
      expect(Object.is(res[0].crossImp, -0)).toBe(false);
      expect(res[0].totaalImp).toBe(0);
      expect(res[0].crossImp).toBe(0);
    });

    // 9. Determinisme: identieke invoer levert identieke uitvoer
    it('9) Determinisme: meervoudig aanroepen levert identieke resultaten', () => {
      const scores: DeelnemerScore[] = [
        { deelnemer: 'A', score: 300 },
        { deelnemer: 'B', score: -100 },
        { deelnemer: 'C', score: 140 },
      ];
      const res1 = berekenCrossImpPerBord(scores);
      const res2 = berekenCrossImpPerBord(scores);
      expect(res1).toEqual(res2);
    });

    // 10. N = 2-reductie: bij N = 2 is crossImp === impVerschil(scoreA, scoreB)
    it('10) N = 2-reductie: bij N = 2 is crossImp exact gelijk aan impVerschil', () => {
      const scores: DeelnemerScore[] = [
        { deelnemer: 'Tafel1', score: 450 },
        { deelnemer: 'Tafel2', score: 170 },
      ];
      const res = berekenCrossImpPerBord(scores);
      const expectedImp = impVerschil(450, 170); // 280 diff -> 7 IMPs
      expect(res[0].crossImp).toBe(expectedImp);
      expect(res[1].crossImp).toBe(-expectedImp);
      expect(res[0].totaalImp).toBe(expectedImp);
      expect(res[0].aantalVergelijkingen).toBe(1);
    });
  });

  // =========================================================================
  // Randgevallen (11 t/m 20)
  // =========================================================================
  describe('Randgevallen (11 t/m 20)', () => {
    // 11. N = 2, scores +550 / -550 -> beiden ±15 IMP (diff 1100)
    it('11) N = 2, scores +550 / -550 -> beiden ±15 IMP', () => {
      const res = berekenCrossImpPerBord([
        { deelnemer: 'A', score: 550 },
        { deelnemer: 'B', score: -550 },
      ]);
      expect(res[0].crossImp).toBe(15);
      expect(res[1].crossImp).toBe(-15);
    });

    // 12. N = 2, gelijke scores -> beiden 0
    it('12) N = 2, gelijke scores -> beiden 0', () => {
      const res = berekenCrossImpPerBord([
        { deelnemer: 'A', score: 400 },
        { deelnemer: 'B', score: 400 },
      ]);
      expect(res[0].crossImp).toBe(0);
      expect(res[1].crossImp).toBe(0);
    });

    // 13. N = 8, gemengde scores -> som totaalImp = 0
    it('13) N = 8, gemengde scores -> som totaalImp = 0', () => {
      const scores: DeelnemerScore[] = [
        { deelnemer: '1', score: 450 },
        { deelnemer: '2', score: 420 },
        { deelnemer: '3', score: 170 },
        { deelnemer: '4', score: 140 },
        { deelnemer: '5', score: -50 },
        { deelnemer: '6', score: -100 },
        { deelnemer: '7', score: -300 },
        { deelnemer: '8', score: 500 },
      ];
      const res = berekenCrossImpPerBord(scores);
      expect(res).toHaveLength(8);
      const som = res.reduce((acc, curr) => acc + curr.totaalImp, 0);
      expect(som).toBe(0);
    });

    // 14. Scores met tegengesteld teken (-550, +300) -> diff 850 -> 13 IMP
    it('14) Scores met tegengesteld teken (-550, +300) -> diff 850 -> 13 IMP', () => {
      const res = berekenCrossImpPerBord([
        { deelnemer: 'A', score: -550 },
        { deelnemer: 'B', score: 300 },
      ]);
      expect(res[0].crossImp).toBe(-13);
      expect(res[1].crossImp).toBe(13);
    });

    // 15. Duplicaat deelnemer -> Error (B10)
    it('15) Duplicaat deelnemer werpt Error', () => {
      expect(() =>
        berekenCrossImpPerBord([
          { deelnemer: 'Paar 1', score: 100 },
          { deelnemer: 'Paar 1', score: 200 },
        ])
      ).toThrow(Error);
    });

    // 16. Lege deelnemer -> Error (B10)
    it('16) Lege deelnemer werpt Error', () => {
      expect(() =>
        berekenCrossImpPerBord([
          { deelnemer: '', score: 100 },
          { deelnemer: 'Paar 2', score: 200 },
        ])
      ).toThrow(Error);
      expect(() =>
        berekenCrossImpPerBord([
          { deelnemer: '   ', score: 100 },
          { deelnemer: 'Paar 2', score: 200 },
        ])
      ).toThrow(Error);
    });

    // 17. Niet-geheel getal als score -> RangeError (B10)
    it('17) Niet-geheel getal als score werpt RangeError', () => {
      expect(() =>
        berekenCrossImpPerBord([
          { deelnemer: 'Paar 1', score: 100.5 },
          { deelnemer: 'Paar 2', score: 200 },
        ])
      ).toThrow(RangeError);
    });

    // 18. Verschil <= 10 -> 0 IMP, niet -0
    it('18) Verschil <= 10 levert 0 IMP, niet -0', () => {
      const res = berekenCrossImpPerBord([
        { deelnemer: 'A', score: 110 },
        { deelnemer: 'B', score: 100 },
      ]);
      expect(res[0].crossImp).toBe(0);
      expect(res[1].crossImp).toBe(0);
      expect(Object.is(res[1].crossImp, -0)).toBe(false);
    });

    // 19. Grote spreiding (bijv. 2210) -> correcte schaalband uit Law 78B
    it('19) Grote spreiding (bijv. 2210 verschil -> band 2000-2240 = 19 IMP)', () => {
      const res = berekenCrossImpPerBord([
        { deelnemer: 'Top', score: 2210 },
        { deelnemer: 'Bottom', score: 0 },
      ]);
      expect(res[0].crossImp).toBe(19);
      expect(res[1].crossImp).toBe(-19);
    });

    // 20. Alle scores gelijk, N = 5 -> allen 0
    it('20) Alle scores gelijk bij N = 5 -> allen 0', () => {
      const res = berekenCrossImpPerBord([
        { deelnemer: 'A', score: 620 },
        { deelnemer: 'B', score: 620 },
        { deelnemer: 'C', score: 620 },
        { deelnemer: 'D', score: 620 },
        { deelnemer: 'E', score: 620 },
      ]);
      expect(res).toHaveLength(5);
      for (const r of res) {
        expect(r.totaalImp).toBe(0);
        expect(r.crossImp).toBe(0);
        expect(r.aantalVergelijkingen).toBe(4);
      }
    });
  });

  // =========================================================================
  // Corpus-integratie op meertafel-deals (N >= 3 en N = 2)
  // =========================================================================
  describe('Corpus-integratie op toernooideals (groepering op [Deal])', () => {
    it('21) Cross-IMP op Cleveland Board 1 (N = 11 tafels met identieke [Deal])', () => {
      const pbnPath = path.resolve(__dirname, 'fixtures/Spring Festival May 1970 - Cleveland, OH.pbn');
      const content = fs.readFileSync(pbnPath, 'latin1');
      const deals = parsePBN(content);

      // Selecteer alle deals met de [Deal] tag van het eerste spel
      const getDealTag = (d: typeof deals[0]) =>
        d.tags.find((t) => t.name.toUpperCase() === 'DEAL')?.value;

      const dealStringBoard1 = getDealTag(deals[0]);
      expect(dealStringBoard1).toBeDefined();
      const board1Deals = deals.filter((d) => getDealTag(d) === dealStringBoard1);
      expect(board1Deals).toHaveLength(11);

      // Verzamel de scores van alle 11 tafels (NS perspectief)
      const scores: DeelnemerScore[] = board1Deals.map((d, idx) => {
        const scoreTag = d.tags.find((t) => t.name === 'SCORE');
        const scoreVal = scoreTag ? parseScoreString(scoreTag.value) : 0;
        return {
          deelnemer: `Tafel ${idx + 1}`,
          score: scoreVal,
        };
      });

      const res = berekenCrossImpPerBord(scores);
      expect(res).toHaveLength(11);

      // Invariant: som totaalImp is exact 0
      const somTotaal = res.reduce((acc, curr) => acc + curr.totaalImp, 0);
      expect(somTotaal).toBe(0);

      // Invariant: som crossImp ≈ 0
      const somCross = res.reduce((acc, curr) => acc + curr.crossImp, 0);
      expect(somCross).toBeCloseTo(0, 1);

      // Elke uitslag heeft 10 vergelijkingen (11 - 1)
      for (const r of res) {
        expect(r.aantalVergelijkingen).toBe(10);
      }
    });

    it('22) Cross-IMP op European Youth Teams (N = 2, Open vs Closed room)', () => {
      const pbnPath = path.resolve(__dirname, 'fixtures/17th European Youth Team Championships.pbn');
      const content = fs.readFileSync(pbnPath, 'latin1');
      const deals = parsePBN(content);

      const getDealTag = (d: typeof deals[0]) =>
        d.tags.find((t) => t.name.toUpperCase() === 'DEAL')?.value;

      const firstDealStr = getDealTag(deals[0]);
      expect(firstDealStr).toBeDefined();
      const matchDeals = deals.filter((d) => getDealTag(d) === firstDealStr);
      expect(matchDeals).toHaveLength(2);

      const scoreOpen = parseScoreString(matchDeals[0].tags.find((t) => t.name === 'SCORE')!.value);
      const scoreClosed = parseScoreString(matchDeals[1].tags.find((t) => t.name === 'SCORE')!.value);

      const scores: DeelnemerScore[] = [
        { deelnemer: 'Open Room', score: scoreOpen },
        { deelnemer: 'Closed Room', score: scoreClosed },
      ];

      const res = berekenCrossImpPerBord(scores);
      expect(res).toHaveLength(2);
      expect(res[0].aantalVergelijkingen).toBe(1);
      expect(res[1].aantalVergelijkingen).toBe(1);
      expect(res[0].crossImp).toBe(-res[1].crossImp);
      expect(res[0].totaalImp + res[1].totaalImp).toBe(0);
    });

    it('23) Cross-IMP op Boston IWBC (N = 2 segment tafels)', () => {
      const pbnPath = path.resolve(__dirname, 'fixtures/Internet World Bridge Championships (Boston).pbn');
      const content = fs.readFileSync(pbnPath, 'latin1');
      const deals = parsePBN(content);

      const getDealTag = (d: typeof deals[0]) =>
        d.tags.find((t) => t.name.toUpperCase() === 'DEAL')?.value;

      const firstDealStr = getDealTag(deals[0]);
      expect(firstDealStr).toBeDefined();
      const matchDeals = deals.filter((d) => getDealTag(d) === firstDealStr);
      expect(matchDeals).toHaveLength(2);

      const score1 = parseScoreString(matchDeals[0].tags.find((t) => t.name === 'SCORE')!.value);
      const score2 = parseScoreString(matchDeals[1].tags.find((t) => t.name === 'SCORE')!.value);

      const scores: DeelnemerScore[] = [
        { deelnemer: 'Tafel 1', score: score1 },
        { deelnemer: 'Tafel 2', score: score2 },
      ];

      const res = berekenCrossImpPerBord(scores);
      expect(res).toHaveLength(2);
      expect(res[0].crossImp).toBe(-res[1].crossImp);
      expect(res[0].totaalImp + res[1].totaalImp).toBe(0);
    });
  });
});
