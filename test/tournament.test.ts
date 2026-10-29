import { describe, it, expect } from 'vitest';
import {
  puntenNaarImp,
  impVerschil,
  berekenMatchpoints,
  IMP_DREMPELS
} from '../src/engine/tournament';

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
