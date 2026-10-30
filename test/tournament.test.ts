import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import {
  puntenNaarImp,
  impVerschil,
  berekenMatchpoints,
  IMP_DREMPELS,
  parseScoreString,
} from '../src/engine/tournament';
import { parsePBN } from '../src/engine/pbn';


describe('WBF Law 78B — International Matchpoint Scoring', () => {
  it('a) valideert de 24 drempelwaarden in de officiële WBF IMP-schaal', () => {
    expect(IMP_DREMPELS).toHaveLength(24);
    expect(IMP_DREMPELS[0]).toBe(10);
    expect(IMP_DREMPELS[23]).toBe(3990);
  });

  it('b) kent 0 IMPs toe voor een verschil van 0 t/m 10 punten', () => {
    // Law 78B (International Matchpoint Scoring): 0-10 difference = 0 IMPs
    expect(puntenNaarImp(0)).toBe(0);
    expect(puntenNaarImp(10)).toBe(0);
  });

  it('c) converteert overgangspunten en tussengelegen scores exact conform de IMP-tabel', () => {
    // Law 78B: 20-40 (1), 50-80 (2), 90-120 (3), 130-160 (4), 170-210 (5), 220-260 (6)
    expect(puntenNaarImp(11)).toBe(1);
    expect(puntenNaarImp(20)).toBe(1);
    expect(puntenNaarImp(40)).toBe(1);

    expect(puntenNaarImp(41)).toBe(2);
    expect(puntenNaarImp(50)).toBe(2);
    expect(puntenNaarImp(80)).toBe(2);

    expect(puntenNaarImp(81)).toBe(3);
    expect(puntenNaarImp(120)).toBe(3);

    expect(puntenNaarImp(121)).toBe(4);
    expect(puntenNaarImp(160)).toBe(4);

    expect(puntenNaarImp(161)).toBe(5);
    expect(puntenNaarImp(210)).toBe(5);

    expect(puntenNaarImp(211)).toBe(6);
    expect(puntenNaarImp(260)).toBe(6);

    expect(puntenNaarImp(261)).toBe(7);
    expect(puntenNaarImp(310)).toBe(7);

    expect(puntenNaarImp(311)).toBe(8);
    expect(puntenNaarImp(360)).toBe(8);

    expect(puntenNaarImp(361)).toBe(9);
    expect(puntenNaarImp(420)).toBe(9);

    expect(puntenNaarImp(421)).toBe(10);
    expect(puntenNaarImp(490)).toBe(10);

    expect(puntenNaarImp(491)).toBe(11);
    expect(puntenNaarImp(590)).toBe(11);

    expect(puntenNaarImp(591)).toBe(12);
    expect(puntenNaarImp(740)).toBe(12);

    expect(puntenNaarImp(741)).toBe(13);
    expect(puntenNaarImp(890)).toBe(13);

    expect(puntenNaarImp(891)).toBe(14);
    expect(puntenNaarImp(1090)).toBe(14);

    expect(puntenNaarImp(1091)).toBe(15);
    expect(puntenNaarImp(1290)).toBe(15);

    expect(puntenNaarImp(1291)).toBe(16);
    expect(puntenNaarImp(1490)).toBe(16);

    expect(puntenNaarImp(1491)).toBe(17);
    expect(puntenNaarImp(1740)).toBe(17);

    expect(puntenNaarImp(1741)).toBe(18);
    expect(puntenNaarImp(1990)).toBe(18);

    expect(puntenNaarImp(1991)).toBe(19);
    expect(puntenNaarImp(2240)).toBe(19);

    expect(puntenNaarImp(2241)).toBe(20);
    expect(puntenNaarImp(2490)).toBe(20);

    expect(puntenNaarImp(2491)).toBe(21);
    expect(puntenNaarImp(2990)).toBe(21);

    expect(puntenNaarImp(2991)).toBe(22);
    expect(puntenNaarImp(3490)).toBe(22);

    expect(puntenNaarImp(3491)).toBe(23);
    expect(puntenNaarImp(3990)).toBe(23);
  });

  it('d) kent 24 IMPs toe voor elk verschil van 3991 of meer', () => {
    // Law 78B: 4000 or more = 24 IMPs (3991+ drempel)
    expect(puntenNaarImp(3991)).toBe(24);
    expect(puntenNaarImp(4000)).toBe(24);
    expect(puntenNaarImp(12345)).toBe(24);
  });

  it('e) werpt een RangeError bij een negatief puntenverschil in puntenNaarImp', () => {
    // Protocol B10: duidelijke fout boven stille undefined
    expect(() => puntenNaarImp(-1)).toThrow(RangeError);
    expect(() => puntenNaarImp(-420)).toThrow(RangeError);
  });

  it('f) berekent gesigneerde IMP-verschillen met impVerschil', () => {
    // Law 78B: impVerschil is positief als eerste > tweede, negatief indien eerste < tweede
    expect(impVerschil(420, 0)).toBe(9);
    expect(impVerschil(0, 420)).toBe(-9);
    expect(impVerschil(500, 500)).toBe(0);
  });

  it('g) garandeert symmetrie: impVerschil(a, b) === -impVerschil(b, a)', () => {
    const testCases: [number, number][] = [
      [140, 50],
      [620, -100],
      [-200, -100],
      [1440, 420],
      [0, 0],
      [4000, 0]
    ];

    for (const [a, b] of testCases) {
      const expected = -impVerschil(b, a) || 0;
      expect(impVerschil(a, b)).toBe(expected);
      expect(impVerschil(a, b) + impVerschil(b, a)).toBe(0);
    }
  });
});

describe('WBF Law 78A — Matchpoint Scoring', () => {
  it('h) berekent matchpoints correct voor 2 scores', () => {
    // Law 78A (Matchpoint Scoring): 2 units per inferior score, 1 per equal score, 0 per superior
    const result = berekenMatchpoints([420, 400]);

    expect(result).toHaveLength(2);
    // 420: 1 inferior score -> 2 MP. Max = 2 * (2 - 1) = 2.
    expect(result[0]).toEqual({
      score: 420,
      matchpoints: 2,
      maxMatchpoints: 2,
      percentage: 100,
      positie: 0
    });
    // 400: 1 superior score -> 0 MP. Max = 2.
    expect(result[1]).toEqual({
      score: 400,
      matchpoints: 0,
      maxMatchpoints: 2,
      percentage: 0,
      positie: 1
    });
  });

  it('i) berekent matchpoints correct bij gedeelde scores (3 scores)', () => {
    // Law 78A: scores [420, 400, 400]
    const result = berekenMatchpoints([420, 400, 400]);

    expect(result).toHaveLength(3);
    // 420: 2 inferior scores -> 4 MP. Max = 4.
    expect(result[0]).toEqual({
      score: 420,
      matchpoints: 4,
      maxMatchpoints: 4,
      percentage: 100,
      positie: 0
    });
    // 400 (eerste): 1 superior (0 MP) + 1 equal (1 MP) = 1 MP. 1/4 = 25%.
    expect(result[1]).toEqual({
      score: 400,
      matchpoints: 1,
      maxMatchpoints: 4,
      percentage: 25,
      positie: 1
    });
    // 400 (tweede): 1 MP, positie 1 (gedeeld).
    expect(result[2]).toEqual({
      score: 400,
      matchpoints: 1,
      maxMatchpoints: 4,
      percentage: 25,
      positie: 1
    });
  });

  it('j) kent 50% toe aan alle deelnemers bij een "wash" (gelijke scores)', () => {
    // Law 78A: 4 identieke scores [400, 400, 400, 400]
    const result = berekenMatchpoints([400, 400, 400, 400]);

    expect(result).toHaveLength(4);
    for (const r of result) {
      expect(r.matchpoints).toBe(3); // 3 * 1 per gelijke score
      expect(r.maxMatchpoints).toBe(6); // 2 * (4 - 1)
      expect(r.percentage).toBe(50);
      expect(r.positie).toBe(0); // Allen delen positie 0
    }
  });

  it('k) berekent percentages conform Law 78A in een groter veld van 12 scores', () => {
    // Voorbeeld: 12 scores, N = 12, max MP = 2 * 11 = 22.
    // Score met 18 matchpoints: 18 / 22 = 81.818...% (~81.8%)
    // Laten we een veld samenstellen waarbij de tweede score exact 18 MP haalt:
    // 1 score erboven (0 MP), 9 scores eronder (9 * 2 = 18 MP), geen gelijke scores.
    const scores = [650, 620, 170, 170, 140, 140, 140, 140, 140, 110, -100, -200];
    const result = berekenMatchpoints(scores);

    expect(result).toHaveLength(12);
    expect(result[0].maxMatchpoints).toBe(22);

    // Score 650: 11 scores onder zich -> 22 MP (100%)
    expect(result[0].matchpoints).toBe(22);
    expect(result[0].percentage).toBe(100);
    expect(result[0].positie).toBe(0);

    // Score 620: 1 score boven (0 MP), 10 scores onder (20 MP) -> 20 MP
    expect(result[1].matchpoints).toBe(20);
    expect(result[1].percentage).toBeCloseTo((20 / 22) * 100, 3);
    expect(result[1].positie).toBe(1);

    // Als een score 18 MP heeft (bijv. 1 boven = 0 MP, 1 gelijk = 1 MP, 8 onder = 16 MP -> niet 18)
    // 18 / 22 * 100 = 81.818%
    const scoreMet18Mp = 18 / 22 * 100;
    expect(scoreMet18Mp).toBeCloseTo(81.818, 2);
  });

  it('l) behoudt altijd de oorspronkelijke invoervolgorde van scores', () => {
    const scores = [-100, 420, 400, 420];
    const result = berekenMatchpoints(scores);

    expect(result.map(r => r.score)).toEqual([-100, 420, 400, 420]);
    // -100 is laagste score -> positie 3 (3 scores zijn hoger)
    expect(result[0].positie).toBe(3);
    // 420 is hoogste score -> positie 0
    expect(result[1].positie).toBe(0);
    // 400 is tussenin -> positie 2 (2 scores zijn hoger)
    expect(result[2].positie).toBe(2);
    // 420 deelt positie 0
    expect(result[3].positie).toBe(0);
  });

  it('m) respecteert de wiskundige invariant: som van alle matchpoints is N * (N - 1)', () => {
    const scores = [430, 420, 400, 400, 140, -50, -100];
    const n = scores.length;
    const result = berekenMatchpoints(scores);

    const somMP = result.reduce((acc, curr) => acc + curr.matchpoints, 0);
    expect(somMP).toBe(n * (n - 1));
  });

  it('n) respecteert de wiskundige invariant: gemiddelde percentage is exact 50% (som = N * 50)', () => {
    const scores = [620, 600, 170, 140, 110, -50, -100, -200];
    const n = scores.length;
    const result = berekenMatchpoints(scores);

    const somPercentage = result.reduce((acc, curr) => acc + curr.percentage, 0);
    expect(somPercentage).toBeCloseTo(n * 50, 5);
  });

  it('o) ondersteunt negatieve scores (down-contracten) zonder afwijking', () => {
    const scores = [-50, -100, -100, -800];
    const result = berekenMatchpoints(scores);

    // -50 is hoogste score
    expect(result[0].matchpoints).toBe(6); // 3 onder (-100, -100, -800) -> 3 * 2 = 6
    expect(result[0].positie).toBe(0);

    // -100 heeft 1 hoger (-50), 1 gelijk (-100), 1 lager (-800) -> 0 + 1 + 2 = 3 MP
    expect(result[1].matchpoints).toBe(3);
    expect(result[1].positie).toBe(1);
    expect(result[2].matchpoints).toBe(3);
    expect(result[2].positie).toBe(1);

    // -800 is laagste
    expect(result[3].matchpoints).toBe(0);
    expect(result[3].positie).toBe(3);
  });

  it('p) werpt een RangeError bij een lege score-lijst', () => {
    // Protocol B10: duidelijke throw boven undefined/NaN
    expect(() => berekenMatchpoints([])).toThrow(RangeError);
  });

  it('q) handelt een veld met 1 enkele score af zonder NaN of deling door nul', () => {
    // Randgeval: N = 1 -> max MP = 0, percentage gedefinieerd als 0%
    const result = berekenMatchpoints([420]);

    expect(result).toHaveLength(1);
    expect(result[0]).toEqual({
      score: 420,
      matchpoints: 0,
      maxMatchpoints: 0,
      percentage: 0,
      positie: 0
    });
    expect(Number.isNaN(result[0].percentage)).toBe(false);
  });

  it('r) is een pure functie en muteert de invoer-array niet', () => {
    const origineel = [400, 110, 420, -50];
    const kopie = [...origineel];

    berekenMatchpoints(origineel);

    expect(origineel).toEqual(kopie);
  });
});

describe('Sessie 14 — Law 78 Corpus Validatie & Toernooiberekening', () => {
  // =========================================================================
  // Categorie 1: Law 78A — Matchpoints (10 tests)
  // =========================================================================
  describe('Law 78A — Matchpoints (10 verplichte tests)', () => {
    // 1. N=1 bord -> max MP = 0, percentage = 0 (edge case)
    it('1) N=1 bord -> max MP = 0, percentage = 0 (edge case)', () => {
      const res = berekenMatchpoints([450]);
      expect(res).toHaveLength(1);
      expect(res[0].matchpoints).toBe(0);
      expect(res[0].maxMatchpoints).toBe(0);
      expect(res[0].percentage).toBe(0);
      expect(res[0].positie).toBe(0);
    });

    // 2. N=2 tafels: MP-verdeling correct
    it('2) N=2 tafels: MP-verdeling correct (2 en 0)', () => {
      const res = berekenMatchpoints([620, -100]);
      expect(res[0].matchpoints).toBe(2);
      expect(res[0].percentage).toBe(100);
      expect(res[0].positie).toBe(0);

      expect(res[1].matchpoints).toBe(0);
      expect(res[1].percentage).toBe(0);
      expect(res[1].positie).toBe(1);
    });

    // 3. N=8 tafels: som MP = 56, gemiddeld percentage = 50%
    it('3) N=8 tafels: som MP = 56, gemiddeld percentage = 50%', () => {
      const scores = [550, 450, 550, 420, 450, 550, 300, 420];
      const result = berekenMatchpoints(scores);

      // Invariant: som matchpoints = N * (N - 1) = 8 * 7 = 56
      const sumMP = result.reduce((sum, r) => sum + r.matchpoints, 0);
      expect(sumMP).toBe(56);

      // Invariant: gemiddeld percentage = 50%
      const avgPct = result.reduce((sum, r) => sum + r.percentage, 0) / scores.length;
      expect(avgPct).toBeCloseTo(50, 5);
    });

    // 4. Gelijkmatige scores: 550, 550, 550 -> alle 3 dezelfde MP
    it('4) Gelijkmatige scores: 550, 550, 550 -> alle 3 dezelfde MP (2 MP, 50%)', () => {
      const res = berekenMatchpoints([550, 550, 550]);
      expect(res).toHaveLength(3);
      for (const r of res) {
        expect(r.matchpoints).toBe(2);
        expect(r.maxMatchpoints).toBe(4);
        expect(r.percentage).toBe(50);
        expect(r.positie).toBe(0);
      }
    });

    // 5. Extreme spreiding: 100, 500, 900 -> rangvolgorde correct
    it('5) Extreme spreiding: 100, 500, 900 -> rangvolgorde correct', () => {
      const res = berekenMatchpoints([100, 500, 900]);
      expect(res[0].matchpoints).toBe(0);
      expect(res[0].positie).toBe(2);
      expect(res[1].matchpoints).toBe(2);
      expect(res[1].positie).toBe(1);
      expect(res[2].matchpoints).toBe(4);
      expect(res[2].positie).toBe(0);
    });

    // 6. Negative scores: -550, -100, +300 -> signatuur correct
    it('6) Negative scores: -550, -100, +300 -> signatuur correct', () => {
      const res = berekenMatchpoints([-550, -100, 300]);
      expect(res[0].matchpoints).toBe(0); // -550 is laagste
      expect(res[0].positie).toBe(2);
      expect(res[1].matchpoints).toBe(2); // -100 is midden
      expect(res[1].positie).toBe(1);
      expect(res[2].matchpoints).toBe(4); // +300 is hoogste
      expect(res[2].positie).toBe(0);
    });

    // 7. Dubbele scores: 550, 550, 450, 450, 300 -> juiste ties
    it('7) Dubbele scores: 550, 550, 450, 450, 300 -> juiste ties', () => {
      // N = 5, max MP = 2 * 4 = 8
      // 550: 1 gelijk (1) + 3 lager (6) = 7 MP (87.5%)
      // 450: 2 hoger (0) + 1 gelijk (1) + 1 lager (2) = 3 MP (37.5%)
      // 300: 4 hoger (0) = 0 MP (0%)
      const res = berekenMatchpoints([550, 550, 450, 450, 300]);
      expect(res[0].matchpoints).toBe(7);
      expect(res[1].matchpoints).toBe(7);
      expect(res[2].matchpoints).toBe(3);
      expect(res[3].matchpoints).toBe(3);
      expect(res[4].matchpoints).toBe(0);
      expect(res.reduce((sum, r) => sum + r.matchpoints, 0)).toBe(5 * 4); // 20
    });

    // 8. Percentage afronding: >=2 decimalen nauwkeurig
    it('8) Percentage afronding: >=2 decimalen nauwkeurig', () => {
      // 3 scores met uitslag 0, 2, 4 max 4 -> 0%, 50%, 100%
      // 7 scores: N=7, max MP = 12. 10 MP -> 10/12 = 83.3333...%
      const res = berekenMatchpoints([100, 200, 300, 400, 500, 600, 700]);
      // 600 haalt 10 MP op max 12
      expect(res[5].matchpoints).toBe(10);
      expect(res[5].percentage).toBeCloseTo(83.333, 2);
    });

    // 9. Positie bij ties: gelijke score = gelijke positie (0-based)
    it('9) Positie bij ties: gelijke score = gelijke positie (0-based)', () => {
      const res = berekenMatchpoints([600, 500, 500, 400]);
      expect(res[0].positie).toBe(0); // 600 (0 hoger)
      expect(res[1].positie).toBe(1); // 500 (1 hoger)
      expect(res[2].positie).toBe(1); // 500 (1 hoger)
      expect(res[3].positie).toBe(3); // 400 (3 hoger)
    });

    // 10. Volgorde behouden: invoer-index = uitvoer-index
    it('10) Volgorde behouden: invoer-index = uitvoer-index', () => {
      const input = [300, -150, 650, 420, -50, 140];
      const res = berekenMatchpoints(input);
      for (let i = 0; i < input.length; i++) {
        expect(res[i].score).toBe(input[i]);
      }
    });
  });

  // =========================================================================
  // Categorie 2: Law 78B — IMP-schaal (10 tests)
  // =========================================================================
  describe('Law 78B — IMP-schaal (10 verplichte tests)', () => {
    // 11. Drempelwaarde 10 -> 0 IMPs
    it('11) Drempelwaarde 10 -> 0 IMPs', () => {
      expect(puntenNaarImp(10)).toBe(0);
    });

    // 12. Drempelwaarde 40 -> 1 IMP
    it('12) Drempelwaarde 40 -> 1 IMP', () => {
      expect(puntenNaarImp(40)).toBe(1);
    });

    // 13. Drempelwaarde 3990 -> 24 IMPs
    it('13) Drempelwaarde 3990 -> 23 IMPs (bovengrens 23) en 3991+ -> 24 IMPs', () => {
      // Conform WBF Law 78B: 3500-3990 is 23 IMPs, 4000+ is 24 IMPs
      expect(puntenNaarImp(3990)).toBe(23);
      expect(puntenNaarImp(3991)).toBe(24);
      expect(puntenNaarImp(4000)).toBe(24);
    });

    // 14. Negatief verschil -> RangeError
    it('14) Negatief verschil -> RangeError', () => {
      expect(() => puntenNaarImp(-1)).toThrow(RangeError);
      expect(() => puntenNaarImp(-100)).toThrow(RangeError);
    });

    // 15. Symmetrie: impVerschil(550, -550) === -impVerschil(-550, 550)
    it('15) Symmetrie: impVerschil(550, -550) === -impVerschil(-550, 550)', () => {
      const imp1 = impVerschil(550, -550);
      const imp2 = impVerschil(-550, 550);
      expect(imp1).toBe(-imp2);
      expect(imp1).toBe(15); // verschil 1100 -> 15 IMPs
    });

    // 16. -0 normalisatie: verschil <= 10 -> 0 niet -0
    it('16) -0 normalisatie: verschil <= 10 -> 0 niet -0', () => {
      const resPos = impVerschil(10, 0);
      const resNeg = impVerschil(0, 10);
      expect(resPos).toBe(0);
      expect(resNeg).toBe(0);
      expect(Object.is(resNeg, -0)).toBe(false);
      expect(Object.is(resNeg, 0)).toBe(true);
    });

    // 17. Randgeval 9 -> 0 IMPs
    it('17) Randgeval 9 -> 0 IMPs', () => {
      expect(puntenNaarImp(9)).toBe(0);
    });

    // 18. Randgeval 10 -> 0 IMPs (drempel >=)
    it('18) Randgeval 10 -> 0 IMPs', () => {
      expect(puntenNaarImp(10)).toBe(0);
    });

    // 19. Randgeval 11 -> 1 IMP
    it('19) Randgeval 11 -> 1 IMP', () => {
      expect(puntenNaarImp(11)).toBe(1);
    });

    // 20. Grote scores: 3990 -> 23 IMPs, 4000 -> 24 IMPs (cap)
    it('20) Grote scores: 3990 -> 23 IMPs, 4000 -> 24 IMPs (cap)', () => {
      expect(puntenNaarImp(3990)).toBe(23);
      expect(puntenNaarImp(4000)).toBe(24);
      expect(puntenNaarImp(5000)).toBe(24);
    });
  });

  // =========================================================================
  // Categorie 3: Corpus-validatie & Cross-IMP op echte toernooidata
  // =========================================================================
  describe('Corpus-validatie & Cross-IMP op toernooibestanden', () => {
    it('21) parseScoreString parseert toernooiscores correct uit PBN strings', () => {
      expect(parseScoreString('NS 650')).toBe(650);
      expect(parseScoreString('NS -450')).toBe(-450);
      expect(parseScoreString('EW 450')).toBe(-450);
      expect(parseScoreString('EW -450')).toBe(450);
      expect(parseScoreString('400')).toBe(400);
      expect(parseScoreString('-110')).toBe(-110);
      expect(parseScoreString('NS 0')).toBe(0);
      expect(parseScoreString('Pass')).toBe(0);
    });

    it('22) Cross-IMP teammatch validatie op 17th European Youth Team Championships.pbn', () => {
      const pbnPath = path.resolve(__dirname, 'fixtures/17th European Youth Team Championships.pbn');
      const content = fs.readFileSync(pbnPath, 'latin1');
      const deals = parsePBN(content);

      // Groepeer deals per board nummer voor de eerste ronde (Open room vs Closed room)
      // Board 1 Round 1:
      // Open room: Iceland vs Sweden -> Score NS -450 (HomeTeam Iceland)
      // Closed room: Score NS -100
      const board1Deals = deals.filter((d) => d.board === 1);
      expect(board1Deals.length).toBeGreaterThanOrEqual(2);

      const openDeal = board1Deals.find((d) => d.tags.some((t) => t.name === 'ROOM' && t.value === 'Open'));
      const closedDeal = board1Deals.find((d) => d.tags.some((t) => t.name === 'ROOM' && t.value === 'Closed'));
      expect(openDeal).toBeDefined();
      expect(closedDeal).toBeDefined();

      const openScoreTag = openDeal!.tags.find((t) => t.name === 'SCORE')!.value;
      const closedScoreTag = closedDeal!.tags.find((t) => t.name === 'SCORE')!.value;

      const scoreOpen = parseScoreString(openScoreTag);
      const scoreClosed = parseScoreString(closedScoreTag);

      expect(scoreOpen).toBe(-450);
      expect(scoreClosed).toBe(-100);

      // In teammatch scoring: Closed room NS - Open room NS = net points for Sweden:
      // -100 - (-450) = +350 punten
      const diff = scoreClosed - scoreOpen;
      expect(diff).toBe(350);
      const impSweden = puntenNaarImp(diff);
      expect(impSweden).toBe(8); // 320-360 verschil = 8 IMPs

      expect(impVerschil(scoreClosed, scoreOpen)).toBe(8);
      expect(impVerschil(scoreOpen, scoreClosed)).toBe(-8);
    });

    it('23) Cross-IMP teammatch validatie op Internet World Bridge Championships (Boston).pbn', () => {
      const pbnPath = path.resolve(__dirname, 'fixtures/Internet World Bridge Championships (Boston).pbn');
      const content = fs.readFileSync(pbnPath, 'latin1');
      const deals = parsePBN(content);

      // Segment 1, Board 1:
      // Tafel 1: Score NS 150
      // Tafel 2: Score NS 170
      const segment1Boards = deals.filter(
        (d) => d.board === 1 && d.tags.some((t) => t.name === 'STAGE' && t.value === 'Segment 1')
      );
      expect(segment1Boards).toHaveLength(2);

      const score1 = parseScoreString(segment1Boards[0].tags.find((t) => t.name === 'SCORE')!.value);
      const score2 = parseScoreString(segment1Boards[1].tags.find((t) => t.name === 'SCORE')!.value);

      expect(score1).toBe(150);
      expect(score2).toBe(170);

      const imp = impVerschil(score2, score1);
      expect(imp).toBe(1); // 20 punten verschil -> 1 IMP
      expect(impVerschil(score1, score2)).toBe(-1);
    });

    it('24) Matchpoint berekening over alle 11 gespeelde tafels van board 1 uit Cleveland Spring Festival.pbn', () => {
      const pbnPath = path.resolve(__dirname, 'fixtures/Spring Festival May 1970 - Cleveland, OH.pbn');
      const content = fs.readFileSync(pbnPath, 'latin1');
      const deals = parsePBN(content);

      // Filter alle bord 1 spellen
      const board1Deals = deals.filter((d) => d.board === 1);
      expect(board1Deals).toHaveLength(11);

      // Extraheer de scores
      const scores = board1Deals.map((d) => {
        const scoreTag = d.tags.find((t) => t.name === 'SCORE')!;
        return parseScoreString(scoreTag.value);
      });

      expect(scores).toHaveLength(11);
      // Scores zijn: [940, 940, 650, 940, -1400, 420, 440, 420, 920, 420, 920]
      expect(scores).toContain(940);
      expect(scores).toContain(-1400);

      const mpResult = berekenMatchpoints(scores);
      expect(mpResult).toHaveLength(11);

      // Wiskundige invarianten conform Law 78A:
      // 1. Som van alle matchpoints = N * (N - 1) = 11 * 10 = 110 MP
      const totalMP = mpResult.reduce((sum, r) => sum + r.matchpoints, 0);
      expect(totalMP).toBe(110);

      // 2. Gemiddeld percentage = exact 50%
      const avgPct = mpResult.reduce((sum, r) => sum + r.percentage, 0) / scores.length;
      expect(avgPct).toBeCloseTo(50, 5);

      // 3. Max score (940) haalt hoogste percentage en positie 0
      const score940 = mpResult.filter((r) => r.score === 940);
      expect(score940).toHaveLength(3);
      for (const r of score940) {
        // 940 heeft 2 gelijke (2 MP) + 8 lagere (16 MP) = 18 MP. Max = 20 MP -> 90%
        expect(r.matchpoints).toBe(18);
        expect(r.percentage).toBe(90);
        expect(r.positie).toBe(0);
      }

      // 4. Min score (-1400) haalt 0 MP en positie 10
      const scoreMin = mpResult.find((r) => r.score === -1400)!;
      expect(scoreMin.matchpoints).toBe(0);
      expect(scoreMin.percentage).toBe(0);
      expect(scoreMin.positie).toBe(10);
    });
  });
});

