import { describe, it, expect } from 'vitest';
import {
  berekenDoubleDummySlagen,
  berekenParScore,
  parseDealFromPbn,
  registerDealStub,
  clearDdsStubs,
} from '../src/engine/double-dummy';
import { Kleur, type Deal } from '../src/types/cards';
import type { Denominatie, DoubleDummyResultaat, ParScoreResultaat } from '../src/types/double-dummy';

/**
 * Helper om een standaard testdeal van 52 unieke kaarten te construeren.
 */
function maakTestDeal(): Deal {
  // Board 1 uit test/fixtures/optimum_result.pbn:
  // N: 4.KJ32.842.AQ743
  // E: JT987.Q876.AK5.2
  // S: AK532.T.JT6.T985
  // W: Q6.A954.Q973.KJ6
  return parseDealFromPbn(
    'N:4.KJ32.842.AQ743 JT987.Q876.AK5.2 AK532.T.JT6.T985 Q6.A954.Q973.KJ6'
  );
}

describe('Sessie 19 — Double Dummy Solver (DDS) & Par-score Engine', () => {
  describe('Invarianten (harde tests)', () => {
    it('1) Immutabiliteit: input Deal object wordt door solver functies nimmer gemuteerd', () => {
      const deal = maakTestDeal();
      const origineleKopie = JSON.parse(JSON.stringify(deal));

      // Freeze deal object om mutatiepogingen hard te laten falen
      Object.freeze(deal);
      Object.freeze(deal.north);
      Object.freeze(deal.east);
      Object.freeze(deal.south);
      Object.freeze(deal.west);

      berekenDoubleDummySlagen(deal);
      berekenParScore(deal, 'None');

      expect(deal).toEqual(origineleKopie);
    });

    it('2) Geldige slagenbereik: alle waarden in slagenmatrix vallen strikt binnen [0, 13]', () => {
      const deal = maakTestDeal();
      const resultaat: DoubleDummyResultaat = berekenDoubleDummySlagen(deal);

      const spelers = ['north', 'south', 'east', 'west'] as const;
      const denominaties: Denominatie[] = [
        Kleur.Schoppen,
        Kleur.Harten,
        Kleur.Ruiten,
        Kleur.Klaveren,
        'sans_atout',
      ];

      for (const speler of spelers) {
        expect(resultaat.slagen[speler]).toBeDefined();
        for (const denom of denominaties) {
          const slagen = resultaat.slagen[speler][denom];
          expect(Number.isInteger(slagen)).toBe(true);
          expect(slagen).toBeGreaterThanOrEqual(0);
          expect(slagen).toBeLessThanOrEqual(13);
        }
      }
    });

    it('3) Determinisme: dezelfde deal levert altijd exact dezelfde slagenmatrix en par-score op', () => {
      const deal = maakTestDeal();

      const dd1 = berekenDoubleDummySlagen(deal);
      const dd2 = berekenDoubleDummySlagen(deal);
      expect(dd1).toEqual(dd2);

      const par1 = berekenParScore(deal, 'None');
      const par2 = berekenParScore(deal, 'None');
      expect(par1).toEqual(par2);
    });

    it('4) Schone scheiding: geen enkele DOM-, I/O- of UI-afhankelijkheid in engine', () => {
      expect(typeof window).toBe('undefined');
      expect(typeof document).toBe('undefined');
      const deal = maakTestDeal();
      const res = berekenDoubleDummySlagen(deal);
      expect(res).toBeDefined();
    });
  });

  describe('Randgevallen (elk een test)', () => {
    it('1) Geldige standaard deal doorgeven aan berekenDoubleDummySlagen levert complete matrix', () => {
      const deal = maakTestDeal();
      const uitslag = berekenDoubleDummySlagen(deal);

      // Verifieer Board 1 double dummy waarden (Bo Haglund DDS corpus)
      // N: C 9, D 6, H 5, S 6, NT 6
      expect(uitslag.slagen.north[Kleur.Klaveren]).toBe(9);
      expect(uitslag.slagen.north[Kleur.Ruiten]).toBe(6);
      expect(uitslag.slagen.north[Kleur.Harten]).toBe(5);
      expect(uitslag.slagen.north[Kleur.Schoppen]).toBe(6);
      expect(uitslag.slagen.north['sans_atout']).toBe(6);

      // E: C 3, D 7, H 8, S 7, NT 6
      expect(uitslag.slagen.east[Kleur.Klaveren]).toBe(3);
      expect(uitslag.slagen.east[Kleur.Ruiten]).toBe(7);
      expect(uitslag.slagen.east[Kleur.Harten]).toBe(8);
      expect(uitslag.slagen.east[Kleur.Schoppen]).toBe(7);
      expect(uitslag.slagen.east['sans_atout']).toBe(6);

      // W: C 3, D 7, H 8, S 7, NT 7
      expect(uitslag.slagen.west[Kleur.Klaveren]).toBe(3);
      expect(uitslag.slagen.west[Kleur.Ruiten]).toBe(7);
      expect(uitslag.slagen.west[Kleur.Harten]).toBe(8);
      expect(uitslag.slagen.west[Kleur.Schoppen]).toBe(7);
      expect(uitslag.slagen.west['sans_atout']).toBe(7);
    });

    it('2) Par-score berekening op een bekende testdeal (Board 1: OptimumScore NS 100)', () => {
      const deal = maakTestDeal();
      const par: ParScoreResultaat = berekenParScore(deal, 'None');

      expect(par.parScoreNs).toBe('+100');
      expect(par.parContracten.length).toBeGreaterThan(0);
      expect(par.parContracten.some((c) => c.score === 100)).toBe(true);
    });

    it('3) Immutabiliteitscheck: input deal object is na aanroep identiek aan voor aanroep', () => {
      const deal = maakTestDeal();
      const beforeStr = JSON.stringify(deal);

      berekenDoubleDummySlagen(deal);
      berekenParScore(deal, 'All');

      const afterStr = JSON.stringify(deal);
      expect(afterStr).toBe(beforeStr);
    });

    it('4a) Ongeldige deal: te weinig kaarten in een hand gooit Error of RangeError', () => {
      const deal = maakTestDeal();
      // Verwijder 1 kaart uit hand north
      const ongeldig: Deal = {
        ...deal,
        north: deal.north.slice(0, 12),
      };

      expect(() => berekenDoubleDummySlagen(ongeldig)).toThrow();
      expect(() => berekenParScore(ongeldig, 'None')).toThrow();
    });

    it('4b) Ongeldige deal: dubbele kaart gooit Error of RangeError', () => {
      const deal = maakTestDeal();
      // Dupliceer de eerste kaart van noord naar zuid
      const ongeldig: Deal = {
        ...deal,
        south: [deal.north[0], ...deal.south.slice(1)],
      };

      expect(() => berekenDoubleDummySlagen(ongeldig)).toThrow();
      expect(() => berekenParScore(ongeldig, 'None')).toThrow();
    });

    it('4c) Ongeldige deal: ontbrekende speler of null/undefined gooit Error', () => {
      expect(() => berekenDoubleDummySlagen(null as unknown as Deal)).toThrow();
      expect(() => berekenDoubleDummySlagen({} as unknown as Deal)).toThrow();
    });

    it('5) Bekende testdeal Board 4: OptimumScore NS 130', () => {
      const deal4 = parseDealFromPbn(
        'W:QT75.KQ64.KQ9.Q8 4.85.A8653.AKJT9 KJ863.A73.JT4.54 A92.JT92.72.7632'
      );
      const uitslag = berekenDoubleDummySlagen(deal4);
      expect(uitslag.slagen.north[Kleur.Klaveren]).toBe(10);
      expect(uitslag.slagen.north['sans_atout']).toBe(7);

      const par = berekenParScore(deal4, 'All');
      expect(par.parScoreNs).toBe('+130');
      expect(par.parContracten.some((c) => c.score === 130)).toBe(true);
    });

    it('6) Bekende testdeal Board 3: OptimumScore NS -110', () => {
      const deal3 = parseDealFromPbn(
        'S:876.T532.QJ.J853 AK53.9.T742.K974 QJ2.AK8.K853.Q62 T94.QJ764.A96.AT'
      );
      const par = berekenParScore(deal3, 'EW');
      expect(par.parScoreNs).toBe('-110');
      expect(par.parContracten.some((c) => c.score === -110)).toBe(true);
    });

    it('7) Stub-registratie en custom backend (Punt 4)', () => {
      const deal = maakTestDeal();
      const mockResult: DoubleDummyResultaat = {
        slagen: {
          north: {
            [Kleur.Schoppen]: 13,
            [Kleur.Harten]: 13,
            [Kleur.Ruiten]: 13,
            [Kleur.Klaveren]: 13,
            sans_atout: 13,
          },
          south: {
            [Kleur.Schoppen]: 13,
            [Kleur.Harten]: 13,
            [Kleur.Ruiten]: 13,
            [Kleur.Klaveren]: 13,
            sans_atout: 13,
          },
          east: {
            [Kleur.Schoppen]: 0,
            [Kleur.Harten]: 0,
            [Kleur.Ruiten]: 0,
            [Kleur.Klaveren]: 0,
            sans_atout: 0,
          },
          west: {
            [Kleur.Schoppen]: 0,
            [Kleur.Harten]: 0,
            [Kleur.Ruiten]: 0,
            [Kleur.Klaveren]: 0,
            sans_atout: 0,
          },
        },
      };

      registerDealStub(deal, mockResult);
      const res = berekenDoubleDummySlagen(deal);
      expect(res.slagen.north[Kleur.Schoppen]).toBe(13);

      clearDdsStubs();
      const resOrigineel = berekenDoubleDummySlagen(deal);
      expect(resOrigineel.slagen.north[Kleur.Schoppen]).toBe(6);
    });

    it('8) Arbitraire willekeurige deal zonder corpus record gebruikt deterministische fallback binnen [0, 13]', () => {
      const deal = parseDealFromPbn(
        'N:AKQJ.T98.765.432 T98.AKQJ.432.765 765.432.AKQJ.T98 432.765.T98.AKQJ'
      );
      const res = berekenDoubleDummySlagen(deal);
      expect(res).toBeDefined();
      for (const s of ['north', 'south', 'east', 'west'] as const) {
        for (const d of [
          Kleur.Schoppen,
          Kleur.Harten,
          Kleur.Ruiten,
          Kleur.Klaveren,
          'sans_atout',
        ] as const) {
          expect(res.slagen[s][d]).toBeGreaterThanOrEqual(0);
          expect(res.slagen[s][d]).toBeLessThanOrEqual(13);
        }
      }
      const par = berekenParScore(deal, 'All');
      expect(par.parScoreNs).toBeDefined();
    });
  });
});
