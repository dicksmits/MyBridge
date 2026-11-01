import { describe, it, expect } from 'vitest';
import type { DeelnemerStand } from '../src/types/swiss';
import type { RondeUitslag } from '../src/types/tournament-orchestration';
import { verwerkRondeEnGenereerVolgende } from '../src/engine/tournament-orchestration';

describe('Sessie 21 — Toernooiverloop-orkestratie (Tournament Orchestration)', () => {
  const maakBasisStand = (ids: readonly string[]): DeelnemerStand[] => {
    return ids.map((id) => ({
      id,
      naam: `Team ${id}`,
      totaalVp: 0,
      totaalImps: 0,
      tegenstanders: [],
      heeftBye: false,
    }));
  };

  // =========================================================================
  // Invarianten (harde eisen)
  // =========================================================================
  describe('Invarianten', () => {
    it('1) VP-totaal per normale wedstrijd is exact 20', () => {
      const stand = maakBasisStand(['A', 'B']);
      const uitslagen: RondeUitslag[] = [
        {
          team1Id: 'A',
          team2Id: 'B',
          impTeam1: 30,
          impTeam2: 12,
          aantalBorden: 12,
        },
      ];

      const res = verwerkRondeEnGenereerVolgende(stand, 1, uitslagen);
      const teamA = res.stand.find((t) => t.id === 'A')!;
      const teamB = res.stand.find((t) => t.id === 'B')!;

      expect(teamA.totaalVp + teamB.totaalVp).toBe(20);
    });

    it('2) No-rematch garantie in de gegenereerde volgende koppelingen', () => {
      const stand = maakBasisStand(['A', 'B', 'C', 'D']);
      const ronde1Uitslagen: RondeUitslag[] = [
        { team1Id: 'A', team2Id: 'B', verschilImps: 10, aantalBorden: 12 },
        { team1Id: 'C', team2Id: 'D', verschilImps: 4, aantalBorden: 12 },
      ];

      const res1 = verwerkRondeEnGenereerVolgende(stand, 1, ronde1Uitslagen);

      // In volgendeKoppelingen mag geen rematch voorkomen
      for (const k of res1.volgendeKoppelingen) {
        if (k.deelnemer2Id !== null) {
          const t1 = res1.stand.find((t) => t.id === k.deelnemer1Id)!;
          expect(t1.tegenstanders).not.toContain(k.deelnemer2Id);
        }
      }
    });

    it('3) Immutabiliteit: invoerobjecten blijven ongewijzigd en uitvoer is bevroren', () => {
      const stand = Object.freeze([
        Object.freeze({
          id: 'A',
          naam: 'Team A',
          totaalVp: 0,
          totaalImps: 0,
          tegenstanders: Object.freeze([]) as readonly string[],
          heeftBye: false,
        }),
        Object.freeze({
          id: 'B',
          naam: 'Team B',
          totaalVp: 0,
          totaalImps: 0,
          tegenstanders: Object.freeze([]) as readonly string[],
          heeftBye: false,
        }),
      ]);

      const uitslagen: readonly RondeUitslag[] = Object.freeze([
        Object.freeze({
          team1Id: 'A',
          team2Id: 'B',
          verschilImps: 15,
          aantalBorden: 12,
        }),
      ]);

      const res = verwerkRondeEnGenereerVolgende(stand, 1, uitslagen);

      // Invoer mag niet veranderd zijn
      expect(stand[0].totaalVp).toBe(0);
      expect(stand[0].tegenstanders).toHaveLength(0);

      // Uitvoer is bevroren
      expect(Object.isFrozen(res)).toBe(true);
      expect(Object.isFrozen(res.stand)).toBe(true);
      expect(Object.isFrozen(res.volgendeKoppelingen)).toBe(true);
    });

    it('4) Determinisme: herhaalde aanroepen leveren exact identieke standen en koppelingen', () => {
      const stand = maakBasisStand(['A', 'B', 'C', 'D']);
      const uitslagen: RondeUitslag[] = [
        { team1Id: 'A', team2Id: 'B', verschilImps: 8, aantalBorden: 12 },
        { team1Id: 'C', team2Id: 'D', verschilImps: -6, aantalBorden: 12 },
      ];

      const res1 = verwerkRondeEnGenereerVolgende(stand, 1, uitslagen);
      const res2 = verwerkRondeEnGenereerVolgende(stand, 1, uitslagen);

      expect(res1).toEqual(res2);
    });
  });

  // =========================================================================
  // Vier verplichte scenario's conform specificatie
  // =========================================================================
  describe('Vier verplichte scenario\'s', () => {
    it('Scenario 1: Ronde 1 uitslagen voor 4 teams met automatische VP-conversie en koppeling koplopers', () => {
      const stand = maakBasisStand(['A', 'B', 'C', 'D']);

      // 12 borden:
      // A vs B: A wint met 14 IMPs (11-12 borden: 12-15 IMPs -> 14-6 VP)
      // C vs D: C wint met 6 IMPs (11-12 borden: 5-7 IMPs -> 12-8 VP)
      const uitslagen: RondeUitslag[] = [
        { team1Id: 'A', team2Id: 'B', verschilImps: 14, aantalBorden: 12 },
        { team1Id: 'C', team2Id: 'D', verschilImps: 6, aantalBorden: 12 },
      ];

      const res = verwerkRondeEnGenereerVolgende(stand, 1, uitslagen);

      expect(res.rondeNummer).toBe(1);

      // Stand moet gesorteerd zijn op totaalVp (aflopend), dan totaalImps (aflopend)
      expect(res.stand[0].id).toBe('A');
      expect(res.stand[0].totaalVp).toBe(14);
      expect(res.stand[0].totaalImps).toBe(14);
      expect(res.stand[0].tegenstanders).toEqual(['B']);

      expect(res.stand[1].id).toBe('C');
      expect(res.stand[1].totaalVp).toBe(12);
      expect(res.stand[1].totaalImps).toBe(6);
      expect(res.stand[1].tegenstanders).toEqual(['D']);

      expect(res.stand[2].id).toBe('D');
      expect(res.stand[2].totaalVp).toBe(8);
      expect(res.stand[2].totaalImps).toBe(-6);
      expect(res.stand[2].tegenstanders).toEqual(['C']);

      expect(res.stand[3].id).toBe('B');
      expect(res.stand[3].totaalVp).toBe(6);
      expect(res.stand[3].totaalImps).toBe(-14);
      expect(res.stand[3].tegenstanders).toEqual(['A']);

      // Koplopers (A en C) moeten in ronde 2 tegen elkaar spelen, en verliezers (D en B) tegen elkaar
      expect(res.volgendeKoppelingen).toEqual([
        { deelnemer1Id: 'A', deelnemer2Id: 'C' },
        { deelnemer1Id: 'D', deelnemer2Id: 'B' },
      ]);
    });

    it('Scenario 2: Bye-verwerking kent reglementair 10 VP toe en markeert heeftBye = true', () => {
      const stand = maakBasisStand(['A', 'B', 'C']);

      // A vs B spelen, C heeft een Bye
      const uitslagen: RondeUitslag[] = [
        { team1Id: 'A', team2Id: 'B', verschilImps: 4, aantalBorden: 12 },
        { team1Id: 'C', team2Id: null, aantalBorden: 12 },
      ];

      const res = verwerkRondeEnGenereerVolgende(stand, 1, uitslagen);

      const teamC = res.stand.find((t) => t.id === 'C')!;
      expect(teamC.totaalVp).toBe(10);
      expect(teamC.totaalImps).toBe(0);
      expect(teamC.heeftBye).toBe(true);
      expect(teamC.tegenstanders).toEqual([]); // Bye levert geen tegenstander op
    });

    it('Scenario 3: Grote IMP-uitslag levert 20-0 VP en correcte stand-update', () => {
      const stand = maakBasisStand(['A', 'B']);

      // 12 borden: verschil >= 47 IMPs is 20-0 VP
      const uitslagen: RondeUitslag[] = [
        { team1Id: 'A', team2Id: 'B', impTeam1: 65, impTeam2: 10, aantalBorden: 12 },
      ];

      const res = verwerkRondeEnGenereerVolgende(stand, 1, uitslagen);

      const teamA = res.stand.find((t) => t.id === 'A')!;
      const teamB = res.stand.find((t) => t.id === 'B')!;

      expect(teamA.totaalVp).toBe(20);
      expect(teamA.totaalImps).toBe(55);
      expect(teamB.totaalVp).toBe(0);
      expect(teamB.totaalImps).toBe(-55);
    });

    it('Scenario 4: Immutabiliteit van diep geneste inputstructuren', () => {
      const stand: readonly DeelnemerStand[] = Object.freeze([
        Object.freeze({
          id: 'T1',
          naam: 'Team 1',
          totaalVp: 15,
          totaalImps: 10,
          tegenstanders: Object.freeze(['T3']),
          heeftBye: false,
        }),
        Object.freeze({
          id: 'T2',
          naam: 'Team 2',
          totaalVp: 5,
          totaalImps: -10,
          tegenstanders: Object.freeze(['T4']),
          heeftBye: false,
        }),
      ]);

      const uitslagen: readonly RondeUitslag[] = Object.freeze([
        Object.freeze({
          team1Id: 'T1',
          team2Id: 'T2',
          impTeam1: 20,
          impTeam2: 20,
          aantalBorden: 12,
        }),
      ]);

      const res = verwerkRondeEnGenereerVolgende(stand, 2, uitslagen);

      // Oude data intact
      expect(stand[0].totaalVp).toBe(15);
      expect(stand[0].tegenstanders).toEqual(['T3']);

      // Nieuwe stand bijgewerkt (gelijkspel: 10-10 VP)
      const t1 = res.stand.find((t) => t.id === 'T1')!;
      expect(t1.totaalVp).toBe(25);
      expect(t1.tegenstanders).toEqual(['T3', 'T2']);
    });
  });

  // =========================================================================
  // Extra specificatie- en randgevallentests
  // =========================================================================
  describe('Specificatie- en randgevallentests', () => {
    it('ondersteunt directe VP-invoer (vpTeam1 en vpTeam2)', () => {
      const stand = maakBasisStand(['A', 'B']);
      const uitslagen: RondeUitslag[] = [
        {
          team1Id: 'A',
          team2Id: 'B',
          vpTeam1: 17,
          vpTeam2: 3,
          verschilImps: 28,
          aantalBorden: 12,
        },
      ];

      const res = verwerkRondeEnGenereerVolgende(stand, 1, uitslagen);
      const teamA = res.stand.find((t) => t.id === 'A')!;
      const teamB = res.stand.find((t) => t.id === 'B')!;

      expect(teamA.totaalVp).toBe(17);
      expect(teamB.totaalVp).toBe(3);
      expect(teamA.totaalImps).toBe(28);
      expect(teamB.totaalImps).toBe(-28);
    });

    it('werpt Error bij onbekende deelnemer-ID in uitslag', () => {
      const stand = maakBasisStand(['A', 'B']);
      const uitslagen: RondeUitslag[] = [
        { team1Id: 'A', team2Id: 'ONBEKEND', verschilImps: 5, aantalBorden: 12 },
      ];

      expect(() => verwerkRondeEnGenereerVolgende(stand, 1, uitslagen)).toThrowError(
        'Onbekende deelnemer in wedstrijduitslag'
      );
    });

    it('werpt RangeError bij minder dan 6 borden bij IMP-conversie', () => {
      const stand = maakBasisStand(['A', 'B']);
      const uitslagen: RondeUitslag[] = [
        { team1Id: 'A', team2Id: 'B', verschilImps: 5, aantalBorden: 4 },
      ];

      expect(() => verwerkRondeEnGenereerVolgende(stand, 1, uitslagen)).toThrowError(RangeError);
    });

    it('handelt complete toernooicyclus over meerdere ronden af tot afronding (volgendeKoppelingen = [])', () => {
      const stand0 = maakBasisStand(['A', 'B', 'C', 'D']);

      // Ronde 1: A vs B (14 VP vs 6 VP), C vs D (12 VP vs 8 VP)
      const u1: RondeUitslag[] = [
        { team1Id: 'A', team2Id: 'B', verschilImps: 14, aantalBorden: 12 },
        { team1Id: 'C', team2Id: 'D', verschilImps: 6, aantalBorden: 12 },
      ];
      const res1 = verwerkRondeEnGenereerVolgende(stand0, 1, u1);
      expect(res1.volgendeKoppelingen).toHaveLength(2);

      // Ronde 2: Koppelingen uit res1: A vs C, D vs B
      const u2: RondeUitslag[] = [
        { team1Id: res1.volgendeKoppelingen[0].deelnemer1Id, team2Id: res1.volgendeKoppelingen[0].deelnemer2Id, verschilImps: 8, aantalBorden: 12 },
        { team1Id: res1.volgendeKoppelingen[1].deelnemer1Id, team2Id: res1.volgendeKoppelingen[1].deelnemer2Id, verschilImps: -4, aantalBorden: 12 },
      ];
      const res2 = verwerkRondeEnGenereerVolgende(res1.stand, 2, u2);
      expect(res2.volgendeKoppelingen).toHaveLength(2);

      // Ronde 3: Laatste overgebleven unieke combinaties
      const u3: RondeUitslag[] = [
        { team1Id: res2.volgendeKoppelingen[0].deelnemer1Id, team2Id: res2.volgendeKoppelingen[0].deelnemer2Id, verschilImps: 2, aantalBorden: 12 },
        { team1Id: res2.volgendeKoppelingen[1].deelnemer1Id, team2Id: res2.volgendeKoppelingen[1].deelnemer2Id, verschilImps: 10, aantalBorden: 12 },
      ];
      const res3 = verwerkRondeEnGenereerVolgende(res2.stand, 3, u3);
      expect(res3.rondeNummer).toBe(3);
      expect(res3.stand).toHaveLength(4);
      // Iedereen heeft nu tegen iedereen gespeeld (3 ronden met 4 teams) -> toernooi klaar
      expect(res3.volgendeKoppelingen).toEqual([]);
    });
  });
});
