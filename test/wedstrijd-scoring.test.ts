import { describe, it, expect, vi } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { parsePBN } from '../src/engine/pbn';
import { parseScoreString, impVerschil } from '../src/engine/tournament';
import { BordImps, WedstrijdResultaat, VpUitslag } from '../src/types/wedstrijd-scoring';
import { berekenWedstrijduitslag, convertImpsToVp, berekenVpUitslag } from '../src/engine/wedstrijd-scoring';

describe('Sessie 17 — Multi-bord aggregatie (berekenWedstrijduitslag)', () => {
  // =========================================================================
  // Invarianten (1 t/m 5)
  // =========================================================================
  describe('Invarianten (harde tests)', () => {
    // 1. Totaal IMP's = 0 bij symmetrische data
    it('1) Totaal IMPs = 0 bij perfecte symmetrie (teamA.totalImps === -teamB.totalImps)', () => {
      const borden: BordImps[] = [
        { bordId: '1', teamA: 'Team A', teamB: 'Team B', impA: 10, impB: -10 },
        { bordId: '2', teamA: 'Team A', teamB: 'Team B', impA: -6, impB: 6 },
        { bordId: '3', teamA: 'Team A', teamB: 'Team B', impA: 3, impB: -3 },
      ];
      const res: WedstrijdResultaat = berekenWedstrijduitslag(borden);
      expect(res.teamA.totalImps + res.teamB.totalImps).toBe(0);
      expect(res.teamA.totalImps).toBe(7);
      expect(res.teamB.totalImps).toBe(-7);
    });

    // 2. Verschil = 2 × teamA bij perfecte symmetrie
    it('2) Verschil = 2 × teamA.totalImps bij perfect symmetrische data', () => {
      const borden: BordImps[] = [
        { bordId: '1', teamA: 'NL', teamB: 'IT', impA: 5, impB: -5 },
        { bordId: '2', teamA: 'NL', teamB: 'IT', impA: 8, impB: -8 },
      ];
      const res = berekenWedstrijduitslag(borden);
      expect(res.verschilImps).toBe(res.teamA.totalImps * 2);
      expect(res.verschilImps).toBe(26);
    });

    // 3. Aantal borden correct
    it('3) Aantal borden is exact gelijk aan borden.length', () => {
      const borden: BordImps[] = [
        { bordId: 'B1', teamA: 'A', teamB: 'B', impA: 1, impB: -1 },
        { bordId: 'B2', teamA: 'A', teamB: 'B', impA: 2, impB: -2 },
        { bordId: 'B3', teamA: 'A', teamB: 'B', impA: 3, impB: -3 },
        { bordId: 'B4', teamA: 'A', teamB: 'B', impA: 4, impB: -4 },
      ];
      const res = berekenWedstrijduitslag(borden);
      expect(res.aantalBorden).toBe(4);
    });

    // 4. Puur: invoerarray wordt niet gemuteerd
    it('4) Puur: invoerarray en objecten worden niet gemuteerd', () => {
      const borden: readonly BordImps[] = Object.freeze([
        Object.freeze({ bordId: '1', teamA: 'Alpha', teamB: 'Beta', impA: 5, impB: -5 }),
        Object.freeze({ bordId: '2', teamA: 'Alpha', teamB: 'Beta', impA: -2, impB: 2 }),
      ]);
      const res = berekenWedstrijduitslag(borden);
      expect(res.aantalBorden).toBe(2);
      expect(borden[0].impA).toBe(5);
    });

    // 5. Determinisme: identieke invoer levert identieke uitvoer
    it('5) Determinisme: meervoudig aanroepen levert byte-identieke resultaten', () => {
      const borden: BordImps[] = [
        { bordId: '1', teamA: 'A', teamB: 'B', impA: 4, impB: -4 },
        { bordId: '2', teamA: 'A', teamB: 'B', impA: -1, impB: 1 },
      ];
      const res1 = berekenWedstrijduitslag(borden);
      const res2 = berekenWedstrijduitslag(borden);
      expect(res1).toEqual(res2);
    });
  });

  // =========================================================================
  // Randgevallen (1 t/m 10)
  // =========================================================================
  describe('Randgevallen (10 tests conform specificatietabel)', () => {
    // 1. N = 0 borden
    it('1) N = 0 borden: totalImps: 0, aantalBorden: 0, geen NaN', () => {
      const res = berekenWedstrijduitslag([]);
      expect(res.teamA.totalImps).toBe(0);
      expect(res.teamB.totalImps).toBe(0);
      expect(res.verschilImps).toBe(0);
      expect(res.aantalBorden).toBe(0);
      expect(Number.isNaN(res.verschilImps)).toBe(false);
    });

    // 2. N = 1 bord
    it('2) N = 1 bord: directe sommatie', () => {
      const borden: BordImps[] = [
        { bordId: '1', teamA: 'Noord', teamB: 'Zuid', impA: 11, impB: -11 },
      ];
      const res = berekenWedstrijduitslag(borden);
      expect(res.teamA.naam).toBe('Noord');
      expect(res.teamB.naam).toBe('Zuid');
      expect(res.teamA.totalImps).toBe(11);
      expect(res.teamB.totalImps).toBe(-11);
      expect(res.verschilImps).toBe(22);
      expect(res.aantalBorden).toBe(1);
    });

    // 3. N = 10 borden, alle IMP's 0
    it('3) N = 10 borden met alle IMPs 0 levert totaal 0 en verschil 0', () => {
      const borden: BordImps[] = Array.from({ length: 10 }, (_, i) => ({
        bordId: `B${i + 1}`,
        teamA: 'Team X',
        teamB: 'Team Y',
        impA: 0,
        impB: 0,
      }));
      const res = berekenWedstrijduitslag(borden);
      expect(res.teamA.totalImps).toBe(0);
      expect(res.teamB.totalImps).toBe(0);
      expect(res.verschilImps).toBe(0);
      expect(res.aantalBorden).toBe(10);
    });

    // 4. N = 10, perfecte symmetrie (impA = -impB)
    it('4) N = 10 met perfecte symmetrie levert teamA.totalImps + teamB.totalImps === 0', () => {
      const imps = [1, -2, 3, -4, 5, -6, 7, -8, 9, -10];
      const borden: BordImps[] = imps.map((val, i) => ({
        bordId: `Bord ${i + 1}`,
        teamA: 'Team 1',
        teamB: 'Team 2',
        impA: val,
        impB: -val,
      }));
      const res = berekenWedstrijduitslag(borden);
      expect(res.teamA.totalImps + res.teamB.totalImps).toBe(0);
      expect(res.aantalBorden).toBe(10);
    });

    // 5. Asymmetrisch (impA !== -impB): Warning loggen, toch sommeren
    it('5) Asymmetrisch (impA !== -impB): console.warn loggen maar toch optellen', () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const borden: BordImps[] = [
        { bordId: '1', teamA: 'A', teamB: 'B', impA: 10, impB: -10 },
        { bordId: '2', teamA: 'A', teamB: 'B', impA: 6, impB: -5 }, // Asymmetrisch!
      ];
      const res = berekenWedstrijduitslag(borden);
      expect(warnSpy).toHaveBeenCalled();
      expect(res.teamA.totalImps).toBe(16);
      expect(res.teamB.totalImps).toBe(-15);
      expect(res.verschilImps).toBe(31);
      warnSpy.mockRestore();
    });

    // 6. Dubbele bord-ID werpt Error
    it('6) Dubbele bord-ID werpt een duidelijke Error', () => {
      const borden: BordImps[] = [
        { bordId: 'Bord-1', teamA: 'A', teamB: 'B', impA: 4, impB: -4 },
        { bordId: 'Bord-2', teamA: 'A', teamB: 'B', impA: 2, impB: -2 },
        { bordId: 'Bord-1', teamA: 'A', teamB: 'B', impA: 5, impB: -5 },
      ];
      expect(() => berekenWedstrijduitslag(borden)).toThrow(/Dubbel bord/i);
    });

    // 7. Verschillende team-namen per team: Warning loggen en eerste naam gebruiken
    it('7) Inconsistente teamnamen: eerste naam wint, warning', () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const borden: BordImps[] = [
        { bordId: '1', teamA: 'Team NL', teamB: 'Team BE', impA: 5, impB: -5 },
        { bordId: '2', teamA: 'team nl', teamB: 'Team BE', impA: 3, impB: -3 }, // Kleine letter variant
      ];
      const res = berekenWedstrijduitslag(borden);
      expect(res.teamA.naam).toBe('Team NL'); // Eerste naam wint
      expect(warnSpy).toHaveBeenCalled();
      expect(warnSpy.mock.calls[0][0]).toContain('inconsistentie');
      warnSpy.mockRestore();
    });

    // 8. Grote som (100 borden, ±50 IMP per bord)
    it('8) Grote som (100 borden, ±50 IMP per bord) zonder overflow', () => {
      const borden: BordImps[] = Array.from({ length: 100 }, (_, i) => ({
        bordId: `Bord-${i + 1}`,
        teamA: 'Marathon A',
        teamB: 'Marathon B',
        impA: 50,
        impB: -50,
      }));
      const res = berekenWedstrijduitslag(borden);
      expect(res.teamA.totalImps).toBe(5000);
      expect(res.teamB.totalImps).toBe(-5000);
      expect(res.verschilImps).toBe(10000);
      expect(res.aantalBorden).toBe(100);
    });

    // 9. Negatief totaal (team A verliest)
    it('9) Negatief totaal (team A verliest) levert negatief totalImps en negatief verschilImps', () => {
      const borden: BordImps[] = [
        { bordId: '1', teamA: 'Verliezer', teamB: 'Winnaar', impA: -12, impB: 12 },
        { bordId: '2', teamA: 'Verliezer', teamB: 'Winnaar', impA: -8, impB: 8 },
      ];
      const res = berekenWedstrijduitslag(borden);
      expect(res.teamA.totalImps).toBe(-20);
      expect(res.teamB.totalImps).toBe(20);
      expect(res.verschilImps).toBe(-40);
    });

    // 10. Mixed sign scores: correcte algebraïsche som
    it('10) Mixed sign scores sommeren algebraïsch correct', () => {
      const borden: BordImps[] = [
        { bordId: '1', teamA: 'T1', teamB: 'T2', impA: 15, impB: -15 },
        { bordId: '2', teamA: 'T1', teamB: 'T2', impA: -10, impB: 10 },
        { bordId: '3', teamA: 'T1', teamB: 'T2', impA: 7, impB: -7 },
        { bordId: '4', teamA: 'T1', teamB: 'T2', impA: -3, impB: 3 },
      ];
      const res = berekenWedstrijduitslag(borden);
      expect(res.teamA.totalImps).toBe(9);
      expect(res.teamB.totalImps).toBe(-9);
      expect(res.verschilImps).toBe(18);
    });

    // 17. Andere tegenstander werpt Error
    it('17) Andere tegenstander werpt Error', () => {
      const borden: BordImps[] = [
        { bordId: '1', teamA: 'Team A', teamB: 'Team B', impA: 5, impB: -5 },
        { bordId: '2', teamA: 'Team A', teamB: 'Team C', impA: 3, impB: -3 }, // Andere tegenstander!
      ];

      expect(() => berekenWedstrijduitslag(borden)).toThrow(/andere tegenstander/);
      expect(() => berekenWedstrijduitslag(borden)).toThrow(/Team A vs Team B/);
    });
  });

  // =========================================================================
  // Integratietest met Corpus: European Youth Teams viertallenwedstrijd
  // =========================================================================
  describe('Integratietest met toernooicorpus (European Youth Teams Round 1)', () => {
    it('aggregeert 20 borden van een echte viertallenwedstrijd (Iceland vs Sweden)', () => {
      const pbnPath = path.resolve(__dirname, 'fixtures/17th European Youth Team Championships.pbn');
      const content = fs.readFileSync(pbnPath, 'latin1');
      const deals = parsePBN(content);

      // Filter alle 20 borden van Round 1
      const round1Deals = deals.filter(
        (d) => d.board !== undefined && d.board >= 1 && d.board <= 20
      );

      // Groepeer per bord (Open room vs Closed room)
      const bordImpsList: BordImps[] = [];

      for (let b = 1; b <= 20; b++) {
        const boardMatches = round1Deals.filter((d) => d.board === b);
        if (boardMatches.length >= 2) {
          const openDeal = boardMatches.find((d) => d.tags.some((t) => t.name === 'ROOM' && t.value === 'Open'));
          const closedDeal = boardMatches.find((d) => d.tags.some((t) => t.name === 'ROOM' && t.value === 'Closed'));

          if (openDeal && closedDeal) {
            const scoreOpenStr = openDeal.tags.find((t) => t.name === 'SCORE')?.value;
            const scoreClosedStr = closedDeal.tags.find((t) => t.name === 'SCORE')?.value;

            if (scoreOpenStr && scoreClosedStr) {
              const scoreOpen = parseScoreString(scoreOpenStr);
              const scoreClosed = parseScoreString(scoreClosedStr);

              // In viertallen: impVerschil(scoreClosed, scoreOpen) voor Sweden (HomeTeam vs VisitTeam)
              const impSweden = impVerschil(scoreClosed, scoreOpen);
              const impIceland = -impSweden;

              bordImpsList.push({
                bordId: `Bord-${b}`,
                teamA: 'Sweden',
                teamB: 'Iceland',
                impA: impSweden,
                impB: impIceland,
              });
            }
          }
        }
      }

      expect(bordImpsList.length).toBe(20);

      const uitslag = berekenWedstrijduitslag(bordImpsList);
      expect(uitslag.aantalBorden).toBe(20);
      expect(uitslag.teamA.naam).toBe('Sweden');
      expect(uitslag.teamB.naam).toBe('Iceland');
      // Symmetrie: Sweden + Iceland = 0
      expect(uitslag.teamA.totalImps + uitslag.teamB.totalImps).toBe(0);
      expect(uitslag.verschilImps).toBe(uitslag.teamA.totalImps - uitslag.teamB.totalImps);
    });
  });
});

describe('Sessie 18 — VP-conversie (convertImpsToVp & berekenVpUitslag)', () => {
  // =========================================================================
  // Invarianten (harde tests)
  // =========================================================================
  describe('Invarianten (harde tests)', () => {
    // 1. Som VP = 20
    it('1) Som VP = 20: vpWinnaar + vpVerliezer === 20 voor alle bordaantallen en IMP-verschillen', () => {
      const testBorden = [6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 17, 18, 20, 21, 22, 25, 26, 29, 30, 32, 40];
      const testImps = [0, 1, 2, 4, 7, 11, 15, 19, 25, 33, 45, 55, 75, 100];

      for (const borden of testBorden) {
        for (const imps of testImps) {
          const res = convertImpsToVp(imps, borden);
          expect(res.vpWinnaar + res.vpVerliezer).toBe(20);
          expect(res.vpWinnaar).toBeGreaterThanOrEqual(10);
          expect(res.vpWinnaar).toBeLessThanOrEqual(20);
          expect(res.vpVerliezer).toBeGreaterThanOrEqual(0);
          expect(res.vpVerliezer).toBeLessThanOrEqual(10);
        }
      }
    });

    // 2. Monotoniteit
    it('2) Monotoniteit: hogere IMPs levert hogere of gelijke winnaar-VP (non-decreasing)', () => {
      for (const borden of [6, 8, 12, 16, 20, 24, 28, 32]) {
        let prevVp = 10;
        for (let imps = 0; imps <= 100; imps++) {
          const res = convertImpsToVp(imps, borden);
          expect(res.vpWinnaar).toBeGreaterThanOrEqual(prevVp);
          prevVp = res.vpWinnaar;
        }
      }
    });

    // 3. Determinisme
    it('3) Determinisme: identieke invoer levert identieke uitvoer', () => {
      const res1 = convertImpsToVp(14, 16);
      const res2 = convertImpsToVp(14, 16);
      expect(res1).toEqual(res2);
    });

    // 4. < 6 borden -> RangeError
    it('4) < 6 borden werpt RangeError', () => {
      expect(() => convertImpsToVp(0, 5)).toThrow(RangeError);
      expect(() => convertImpsToVp(10, 0)).toThrow(RangeError);
      expect(() => convertImpsToVp(5, -1)).toThrow(RangeError);
    });

    // 5. Negatief IMP-verschil direct in convertImpsToVp -> RangeError
    it('5) Negatief IMP-verschil in convertImpsToVp werpt RangeError', () => {
      expect(() => convertImpsToVp(-1, 8)).toThrow(RangeError);
      expect(() => convertImpsToVp(-25, 16)).toThrow(RangeError);
    });

    // 6. >= 30 borden -> gebruikt kolom 30-32
    it('6) >= 30 borden gebruikt kolom 30-32 (met Infinity bovengrens voor 20-0)', () => {
      const res30 = convertImpsToVp(77, 30);
      const res32 = convertImpsToVp(77, 32);
      const res48 = convertImpsToVp(77, 48);
      expect(res30).toEqual({ vpWinnaar: 20, vpVerliezer: 0 });
      expect(res32).toEqual({ vpWinnaar: 20, vpVerliezer: 0 });
      expect(res48).toEqual({ vpWinnaar: 20, vpVerliezer: 0 });

      // Bij 0-2 IMP levert N=30, 32 en 48 telkens 10-10
      expect(convertImpsToVp(2, 30)).toEqual({ vpWinnaar: 10, vpVerliezer: 10 });
      expect(convertImpsToVp(2, 48)).toEqual({ vpWinnaar: 10, vpVerliezer: 10 });
    });
  });

  // =========================================================================
  // Randgevallen (conform specificatietabel)
  // =========================================================================
  describe('Randgevallen', () => {
    // 1. N = 6 borden, 0 IMP verschil -> 10-10
    it('1) N = 6 borden, 0 IMP verschil levert 10-10', () => {
      expect(convertImpsToVp(0, 6)).toEqual({ vpWinnaar: 10, vpVerliezer: 10 });
    });

    // 2. N = 6, 1 IMP verschil -> 11-9
    it('2) N = 6, 1 IMP verschil levert 11-9 (band 1-2)', () => {
      expect(convertImpsToVp(1, 6)).toEqual({ vpWinnaar: 11, vpVerliezer: 9 });
      expect(convertImpsToVp(2, 6)).toEqual({ vpWinnaar: 11, vpVerliezer: 9 });
    });

    // 3. N = 6, 33+ IMP verschil -> 20-0
    it('3) N = 6, 33+ IMP verschil levert 20-0', () => {
      expect(convertImpsToVp(33, 6)).toEqual({ vpWinnaar: 20, vpVerliezer: 0 });
      expect(convertImpsToVp(50, 6)).toEqual({ vpWinnaar: 20, vpVerliezer: 0 });
    });

    // 4. N = 12, 0 IMP verschil -> 10-10
    it('4) N = 12, 0 IMP verschil levert 10-10 (band 0-1)', () => {
      expect(convertImpsToVp(0, 12)).toEqual({ vpWinnaar: 10, vpVerliezer: 10 });
      expect(convertImpsToVp(1, 12)).toEqual({ vpWinnaar: 10, vpVerliezer: 10 });
    });

    // 5. N = 12, 17 IMP verschil -> 15-5 (band 16-19)
    it('5) N = 12, 17 IMP verschil levert 15-5 (band 16-19)', () => {
      expect(convertImpsToVp(17, 12)).toEqual({ vpWinnaar: 15, vpVerliezer: 5 });
    });

    // 6. N = 32, 77+ IMP verschil -> 20-0
    it('6) N = 32, 77+ IMP verschil levert 20-0', () => {
      expect(convertImpsToVp(77, 32)).toEqual({ vpWinnaar: 20, vpVerliezer: 0 });
      expect(convertImpsToVp(100, 32)).toEqual({ vpWinnaar: 20, vpVerliezer: 0 });
    });

    // 7. N = 5 -> RangeError
    it('7) N = 5 borden werpt RangeError', () => {
      expect(() => convertImpsToVp(10, 5)).toThrow(RangeError);
    });

    // 8. Gelijkspel (verschil 0) is altijd 10-10
    it('8) Gelijkspel (verschil 0) is altijd 10-10 voor alle geldige N', () => {
      for (const n of [6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 18, 22, 26, 30, 35]) {
        expect(convertImpsToVp(0, n)).toEqual({ vpWinnaar: 10, vpVerliezer: 10 });
      }
    });

    // 9. berekenVpUitslag met negatief verschilImps (Team A verliest)
    it('9) berekenVpUitslag met negatief verschilImps: Team A verliest, Team B wint', () => {
      const wedstrijd: WedstrijdResultaat = {
        teamA: { naam: 'Team A', totalImps: 15 },
        teamB: { naam: 'Team B', totalImps: 32 },
        verschilImps: -17,
        aantalBorden: 12,
      };
      const vpRes: VpUitslag = berekenVpUitslag(wedstrijd);
      // N = 12, 17 IMP verschil levert 15-5
      expect(vpRes.teamA.vp).toBe(5); // Verliezer krijgt 5
      expect(vpRes.teamB.vp).toBe(15); // Winnaar krijgt 15
      expect(vpRes.teamA.naam).toBe('Team A');
      expect(vpRes.teamB.naam).toBe('Team B');
      expect(vpRes.verschilImps).toBe(-17);
      expect(vpRes.aantalBorden).toBe(12);
    });

    // 10. Negatief IMP-verschil direct in convertImpsToVp -> RangeError
    it('10) Negatief IMP-verschil direct in convertImpsToVp werpt RangeError', () => {
      expect(() => convertImpsToVp(-5, 12)).toThrow(RangeError);
    });

    // 11. berekenVpUitslag met positief verschilImps (Team A wint)
    it('11) berekenVpUitslag met positief verschilImps: Team A wint, Team B verliest', () => {
      const wedstrijd: WedstrijdResultaat = {
        teamA: { naam: 'Team A', totalImps: 32 },
        teamB: { naam: 'Team B', totalImps: 15 },
        verschilImps: 17,
        aantalBorden: 12,
      };
      const vpRes = berekenVpUitslag(wedstrijd);
      expect(vpRes.teamA.vp).toBe(15);
      expect(vpRes.teamB.vp).toBe(5);
    });

    // 12. berekenVpUitslag met 0 verschil (Gelijkspel)
    it('12) berekenVpUitslag met verschil 0: beide teams krijgen 10 VP', () => {
      const wedstrijd: WedstrijdResultaat = {
        teamA: { naam: 'Team A', totalImps: 20 },
        teamB: { naam: 'Team B', totalImps: 20 },
        verschilImps: 0,
        aantalBorden: 16,
      };
      const vpRes = berekenVpUitslag(wedstrijd);
      expect(vpRes.teamA.vp).toBe(10);
      expect(vpRes.teamB.vp).toBe(10);
    });

    // 13. Exact op bandgrens (19 IMP bij N=12) -> 15-5
    it('13) Exact op bovengrens van band (19 IMP bij N=12 in 16-19 band) levert 15-5', () => {
      expect(convertImpsToVp(19, 12)).toEqual({ vpWinnaar: 15, vpVerliezer: 5 });
    });

    // 14. Net boven bandgrens (20 IMP bij N=12) -> 16-4 (band 20-24)
    it('14) Net boven bandgrens (20 IMP bij N=12 in 20-24 band) levert 16-4', () => {
      expect(convertImpsToVp(20, 12)).toEqual({ vpWinnaar: 16, vpVerliezer: 4 });
    });

    // 15. Extreem groot aantal borden (N = 48) met 80 IMPs -> 20-0
    it('15) N = 48 borden met 80 IMPs valt in kolom 30-32 (77+) en levert 20-0', () => {
      expect(convertImpsToVp(80, 48)).toEqual({ vpWinnaar: 20, vpVerliezer: 0 });
    });
  });

  // =========================================================================
  // Integratietest met European Youth Teams (Round 1, 20 borden)
  // =========================================================================
  describe('Integratietest met toernooicorpus (European Youth Teams VP-berekening)', () => {
    it('converteert de 20-borden uitslag Sweden vs Iceland naar officiële VPs (kolom 18-21)', () => {
      // 20 borden valt in kolom 18-21 (kolom 7)
      // Stel Sweden wint met bijv. 28 IMPs
      const wedstrijd: WedstrijdResultaat = {
        teamA: { naam: 'Sweden', totalImps: 45 },
        teamB: { naam: 'Iceland', totalImps: 17 },
        verschilImps: 28,
        aantalBorden: 20,
      };

      const vpRes = berekenVpUitslag(wedstrijd);
      // In kolom 18-21:
      // 16-4 is band 26-31
      // 28 IMP valt in band 26-31 -> 16-4
      expect(vpRes.teamA.vp).toBe(16);
      expect(vpRes.teamB.vp).toBe(4);
      expect(vpRes.teamA.vp + vpRes.teamB.vp).toBe(20);
      expect(vpRes.aantalBorden).toBe(20);
    });
  });
});

