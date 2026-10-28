import { describe, it, expect } from 'vitest';
import { calculateScore, isDeclarerVulnerable } from '../src/engine/scoring';
import type { FinalContract, BodKleur, Speler } from '../src/types/scoring';

// Helper om snel een FinalContract samen te stellen
function makeContract(
  level: number,
  suit: BodKleur,
  declarer: Speler = 'south',
  isDouble: boolean = false,
  isRedouble: boolean = false
): FinalContract {
  return {
    bod: {
      bieder: declarer,
      niveau: level as 1 | 2 | 3 | 4 | 5 | 6 | 7,
      kleur: suit,
    },
    declarer,
    isDouble,
    isRedouble,
    level,
    suit,
  };
}

describe('Duplicate Bridge Basisscoring (WBF Law 77: Duplicate Bridge Scoring Table)', () => {
  describe('Kwetsbaarheidsbepaling per speler', () => {
    it('berekent kwetsbaarheid voor leider correct bij verschillende toernooikwetsbaarheden', () => {
      expect(isDeclarerVulnerable('north', 'None')).toBe(false);
      expect(isDeclarerVulnerable('south', 'None')).toBe(false);
      expect(isDeclarerVulnerable('east', 'None')).toBe(false);
      expect(isDeclarerVulnerable('west', 'None')).toBe(false);

      expect(isDeclarerVulnerable('north', 'NS')).toBe(true);
      expect(isDeclarerVulnerable('south', 'NS')).toBe(true);
      expect(isDeclarerVulnerable('east', 'NS')).toBe(false);
      expect(isDeclarerVulnerable('west', 'NS')).toBe(false);

      expect(isDeclarerVulnerable('north', 'EW')).toBe(false);
      expect(isDeclarerVulnerable('south', 'EW')).toBe(false);
      expect(isDeclarerVulnerable('east', 'EW')).toBe(true);
      expect(isDeclarerVulnerable('west', 'EW')).toBe(true);

      expect(isDeclarerVulnerable('north', 'All')).toBe(true);
      expect(isDeclarerVulnerable('south', 'All')).toBe(true);
      expect(isDeclarerVulnerable('east', 'All')).toBe(true);
      expect(isDeclarerVulnerable('west', 'All')).toBe(true);
    });
  });

  describe('Deelcontracten (ongedoubleerd, Law 77: partscore bonus = 50)', () => {
    it('1C contract gemaakt (7 slagen, niet-kwetsbaar): 20 + 50 = 70', () => {
      const contract = makeContract(1, 'clubs', 'south');
      const res = calculateScore(contract, 7, false);
      expect(res.contractMade).toBe(true);
      expect(res.breakdown.trickScore).toBe(20);
      expect(res.breakdown.partscoreBonus).toBe(50);
      expect(res.breakdown.gameBonus).toBe(0);
      expect(res.score).toBe(70);
    });

    it('1NT contract gemaakt (7 slagen, niet-kwetsbaar): 40 + 50 = 90', () => {
      const contract = makeContract(1, 'notrump', 'south');
      const res = calculateScore(contract, 7, false);
      expect(res.breakdown.trickScore).toBe(40);
      expect(res.breakdown.partscoreBonus).toBe(50);
      expect(res.score).toBe(90);
    });

    it('1NT contract gemaakt + 1 overslag (8 slagen, niet-kwetsbaar): 40 + 30 + 50 = 120', () => {
      const contract = makeContract(1, 'notrump', 'south');
      const res = calculateScore(contract, 8, false);
      expect(res.breakdown.trickScore).toBe(40);
      expect(res.breakdown.overtrickScore).toBe(30);
      expect(res.breakdown.partscoreBonus).toBe(50);
      expect(res.score).toBe(120);
    });

    it('2S contract gemaakt (8 slagen, kwetsbaar): 60 + 50 = 110', () => {
      const contract = makeContract(2, 'spades', 'south');
      const res = calculateScore(contract, 8, true);
      expect(res.breakdown.trickScore).toBe(60);
      expect(res.breakdown.partscoreBonus).toBe(50);
      expect(res.score).toBe(110);
    });
  });

  describe('Manches (Law 77: trick score >= 100, game bonus = 300 non-vul / 500 vul)', () => {
    it('3NT contract gemaakt (9 slagen, niet-kwetsbaar): 100 + 300 = 400', () => {
      const contract = makeContract(3, 'notrump', 'south');
      const res = calculateScore(contract, 9, false);
      expect(res.breakdown.trickScore).toBe(100);
      expect(res.breakdown.gameBonus).toBe(300);
      expect(res.score).toBe(400);
    });

    it('3NT contract gemaakt (9 slagen, kwetsbaar): 100 + 500 = 600', () => {
      const contract = makeContract(3, 'notrump', 'south');
      const res = calculateScore(contract, 9, true);
      expect(res.breakdown.trickScore).toBe(100);
      expect(res.breakdown.gameBonus).toBe(500);
      expect(res.score).toBe(600);
    });

    it('4S contract gemaakt (10 slagen, niet-kwetsbaar): 120 + 300 = 420', () => {
      const contract = makeContract(4, 'spades', 'south');
      const res = calculateScore(contract, 10, false);
      expect(res.breakdown.trickScore).toBe(120);
      expect(res.breakdown.gameBonus).toBe(300);
      expect(res.score).toBe(420);
    });

    it('4H contract gemaakt + 1 overslag (11 slagen, kwetsbaar): 120 + 30 + 500 = 650', () => {
      const contract = makeContract(4, 'hearts', 'south');
      const res = calculateScore(contract, 11, true);
      expect(res.breakdown.trickScore).toBe(120);
      expect(res.breakdown.overtrickScore).toBe(30);
      expect(res.breakdown.gameBonus).toBe(500);
      expect(res.score).toBe(650);
    });

    it('5D contract gemaakt (11 slagen, kwetsbaar): 100 + 500 = 600', () => {
      const contract = makeContract(5, 'diamonds', 'south');
      const res = calculateScore(contract, 11, true);
      expect(res.breakdown.trickScore).toBe(100);
      expect(res.breakdown.gameBonus).toBe(500);
      expect(res.score).toBe(600);
    });
  });

  describe('Slams (Law 77: klein slem bonus 500/750, groot slem bonus 1000/1500)', () => {
    it('6S klein slem gemaakt (12 slagen, niet-kwetsbaar): 180 + 300 (manche) + 500 (slem) = 980', () => {
      const contract = makeContract(6, 'spades', 'south');
      const res = calculateScore(contract, 12, false);
      expect(res.breakdown.trickScore).toBe(180);
      expect(res.breakdown.gameBonus).toBe(300);
      expect(res.breakdown.slamBonus).toBe(500);
      expect(res.score).toBe(980);
    });

    it('6S klein slem gemaakt (12 slagen, kwetsbaar): 180 + 500 (manche) + 750 (slem) = 1430', () => {
      const contract = makeContract(6, 'spades', 'south');
      const res = calculateScore(contract, 12, true);
      expect(res.breakdown.trickScore).toBe(180);
      expect(res.breakdown.gameBonus).toBe(500);
      expect(res.breakdown.slamBonus).toBe(750);
      expect(res.score).toBe(1430);
    });

    it('7NT groot slem gemaakt (13 slagen, niet-kwetsbaar): 220 + 300 (manche) + 1000 (groot slem) = 1520', () => {
      const contract = makeContract(7, 'notrump', 'south');
      const res = calculateScore(contract, 13, false);
      expect(res.breakdown.trickScore).toBe(220);
      expect(res.breakdown.gameBonus).toBe(300);
      expect(res.breakdown.slamBonus).toBe(1000);
      expect(res.score).toBe(1520);
    });

    it('7NT groot slem gemaakt (13 slagen, kwetsbaar): 220 + 500 (manche) + 1500 (groot slem) = 2220', () => {
      const contract = makeContract(7, 'notrump', 'south');
      const res = calculateScore(contract, 13, true);
      expect(res.breakdown.trickScore).toBe(220);
      expect(res.breakdown.gameBonus).toBe(500);
      expect(res.breakdown.slamBonus).toBe(1500);
      expect(res.score).toBe(2220);
    });
  });

  describe('Gedoubleerde en geredoubleerde contracten (Law 77: verdubbeling en insult bonus)', () => {
    it('2S gedoubleerd gemaakt (8 slagen, niet-kwetsbaar): trick 120 (>=100 = manche!), bonus 300, insult 50 = 470', () => {
      const contract = makeContract(2, 'spades', 'south', true, false);
      const res = calculateScore(contract, 8, false);
      expect(res.breakdown.trickScore).toBe(120);
      expect(res.breakdown.gameBonus).toBe(300);
      expect(res.breakdown.partscoreBonus).toBe(0);
      expect(res.breakdown.insultBonus).toBe(50);
      expect(res.score).toBe(470);
    });

    it('2S gedoubleerd gemaakt + 1 overslag (9 slagen, niet-kwetsbaar): 120 + 300 + 50 + 100 = 570', () => {
      const contract = makeContract(2, 'spades', 'south', true, false);
      const res = calculateScore(contract, 9, false);
      expect(res.breakdown.overtrickScore).toBe(100);
      expect(res.score).toBe(570);
    });

    it('2S gedoubleerd gemaakt + 1 overslag (9 slagen, kwetsbaar): 120 + 500 + 50 + 200 = 870', () => {
      const contract = makeContract(2, 'spades', 'south', true, false);
      const res = calculateScore(contract, 9, true);
      expect(res.breakdown.overtrickScore).toBe(200);
      expect(res.score).toBe(870);
    });

    it('1NT geredoubleerd gemaakt (7 slagen, kwetsbaar): trick 160 (manche!), bonus 500, insult 100 = 760', () => {
      const contract = makeContract(1, 'notrump', 'south', false, true);
      const res = calculateScore(contract, 7, true);
      expect(res.breakdown.trickScore).toBe(160);
      expect(res.breakdown.gameBonus).toBe(500);
      expect(res.breakdown.insultBonus).toBe(100);
      expect(res.score).toBe(760);
    });
  });

  describe('Downslagen / Undertricks (Law 77)', () => {
    it('Ongedoubleerd down: 50 per slag niet-kwetsbaar, 100 per slag kwetsbaar', () => {
      const c = makeContract(4, 'spades', 'south');
      expect(calculateScore(c, 9, false).score).toBe(-50);
      expect(calculateScore(c, 8, false).score).toBe(-100);
      expect(calculateScore(c, 7, false).score).toBe(-150);

      expect(calculateScore(c, 9, true).score).toBe(-100);
      expect(calculateScore(c, 8, true).score).toBe(-200);
      expect(calculateScore(c, 7, true).score).toBe(-300);
    });

    it('Gedoubleerd down niet-kwetsbaar: 1e slag 100, 2e en 3e 200, 4e+ 300', () => {
      const c = makeContract(4, 'spades', 'south', true, false);
      expect(calculateScore(c, 9, false).score).toBe(-100); // down 1: 100
      expect(calculateScore(c, 8, false).score).toBe(-300); // down 2: 100 + 200
      expect(calculateScore(c, 7, false).score).toBe(-500); // down 3: 100 + 200 + 200
      expect(calculateScore(c, 6, false).score).toBe(-800); // down 4: 500 + 300
      expect(calculateScore(c, 5, false).score).toBe(-1100); // down 5: 800 + 300
    });

    it('Gedoubleerd down kwetsbaar: 1e slag 200, 2e+ 300', () => {
      const c = makeContract(4, 'spades', 'south', true, false);
      expect(calculateScore(c, 9, true).score).toBe(-200); // down 1: 200
      expect(calculateScore(c, 8, true).score).toBe(-500); // down 2: 200 + 300
      expect(calculateScore(c, 7, true).score).toBe(-800); // down 3: 500 + 300
      expect(calculateScore(c, 6, true).score).toBe(-1100); // down 4: 800 + 300
    });

    it('Geredoubleerd down: precies 2x gedoubleerde straf', () => {
      const c = makeContract(4, 'spades', 'south', false, true);
      expect(calculateScore(c, 9, false).score).toBe(-200); // down 1: 200
      expect(calculateScore(c, 8, false).score).toBe(-600); // down 2: 600
      expect(calculateScore(c, 7, false).score).toBe(-1000); // down 3: 1000
      expect(calculateScore(c, 6, false).score).toBe(-1600); // down 4: 1600

      expect(calculateScore(c, 9, true).score).toBe(-400); // down 1: 400
      expect(calculateScore(c, 8, true).score).toBe(-1000); // down 2: 1000
    });
  });

  describe('Spelersperspectief en NS/EW toewijzing', () => {
    it('wijst positieve score toe aan NS als South contract maakt, en negatief aan EW', () => {
      const contract = makeContract(4, 'spades', 'south');
      const res = calculateScore(contract, 10, false);
      expect(res.score).toBe(420);
      expect(res.nsScore).toBe(420);
      expect(res.ewScore).toBe(-420);
    });

    it('wijst positieve score toe aan EW als East contract maakt, en negatief aan NS', () => {
      const contract = makeContract(4, 'spades', 'east');
      const res = calculateScore(contract, 10, false);
      expect(res.score).toBe(420);
      expect(res.nsScore).toBe(-420);
      expect(res.ewScore).toBe(420);
    });

    it('wijst positieve score toe aan NS als East down gaat (-100 voor East)', () => {
      const contract = makeContract(4, 'hearts', 'east');
      const res = calculateScore(contract, 8, false); // down 2 niet-kwetsbaar
      expect(res.score).toBe(-100);
      expect(res.ewScore).toBe(-100);
      expect(res.nsScore).toBe(100);
    });

    it('accepteert toernooikwetsbaarheid rechtstreeks als derde argument', () => {
      const contract = makeContract(4, 'spades', 'north');
      // NS is kwetsbaar bij 'NS'
      const resVul = calculateScore(contract, 10, 'NS');
      expect(resVul.score).toBe(620);

      // NS is niet-kwetsbaar bij 'EW'
      const resNonVul = calculateScore(contract, 10, 'EW');
      expect(resNonVul.score).toBe(420);
    });
  });

  describe('Validatie en foutafhandeling (Law 77 & B10)', () => {
    it('werpt RangeError bij ongeldig aantal slagen (< 0 of > 13)', () => {
      const c = makeContract(1, 'spades', 'south');
      expect(() => calculateScore(c, -1, false)).toThrow(RangeError);
      expect(() => calculateScore(c, 14, false)).toThrow(RangeError);
      expect(() => calculateScore(c, 7.5, false)).toThrow();
    });

    it('werpt RangeError bij ongeldig contractniveau (< 1 of > 7)', () => {
      const invalidContract = { ...makeContract(1, 'spades', 'south'), level: 0 };
      expect(() => calculateScore(invalidContract, 7, false)).toThrow(RangeError);
    });
  });
});
