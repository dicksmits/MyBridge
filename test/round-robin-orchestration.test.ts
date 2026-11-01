import { describe, it, expect } from 'vitest';
import {
  initialiseerRoundRobinToernooi,
  verwerkRoundRobinRonde,
  berekenRoundRobinRanglijst,
  sorteerRoundRobinStandings,
} from '../src/engine/round-robin-orchestration';
import type { RondeUitslag } from '../src/types/tournament-orchestration';
import type { RoundRobinDeelnemerStatistiek } from '../src/types/round-robin-orchestration';

describe('Round Robin Toernooi-orkestratie (Sessie 23)', () => {
  // Testdeelnemers voor 4 teams
  const vierDeelnemers = [
    { id: 'team-1', naam: 'Team 1' },
    { id: 'team-2', naam: 'Team 2' },
    { id: 'team-3', naam: 'Team 3' },
    { id: 'team-4', naam: 'Team 4' },
  ] as const;

  // Testdeelnemers voor 3 teams (oneven)
  const drieDeelnemers = [
    { id: 'team-a', naam: 'Team A' },
    { id: 'team-b', naam: 'Team B' },
    { id: 'team-c', naam: 'Team C' },
  ] as const;

  describe('Randgevallen conform specificatie', () => {
    // Randgeval 1: Initialisatie van een 4-team toernooi
    it('Randgeval 1: Initialisatie van een 4-team toernooi levert correcte Berger-schema en lege statistieken', () => {
      const staat = initialiseerRoundRobinToernooi(vierDeelnemers);

      expect(staat.deelnemersIds).toEqual(['team-1', 'team-2', 'team-3', 'team-4']);
      expect(staat.schema).toHaveLength(3); // 4 teams -> 3 ronden
      expect(staat.gespeeldeRondes).toEqual([]);

      for (const d of vierDeelnemers) {
        const stat = staat.statistieken[d.id];
        expect(stat).toBeDefined();
        expect(stat.id).toBe(d.id);
        expect(stat.naam).toBe(d.naam);
        expect(stat.gespeeld).toBe(0);
        expect(stat.gewonnen).toBe(0);
        expect(stat.gelijk).toBe(0);
        expect(stat.verloren).toBe(0);
        expect(stat.totaalVp).toBe(0);
        expect(stat.totaalImpsVoor).toBe(0);
        expect(stat.totaalImpsTegen).toBe(0);
        expect(stat.impSaldo).toBe(0);
      }
    });

    // Randgeval 2: Verwerken van ronde 1 uitslagen
    it('Randgeval 2: Verwerken van ronde 1 uitslagen werkt statistieken correct bij', () => {
      const staat = initialiseerRoundRobinToernooi(vierDeelnemers);

      // Ronde 1: team-1 vs team-4 (+17 IMP voor team-1 bij 12 borden -> 15-5 VP)
      //          team-2 vs team-3 (+6 IMP voor team-3 bij 12 borden -> 8-12 VP)
      const uitslagenRonde1: RondeUitslag[] = [
        {
          team1Id: 'team-1',
          team2Id: 'team-4',
          impTeam1: 30,
          impTeam2: 13,
          aantalBorden: 12,
        },
        {
          team1Id: 'team-2',
          team2Id: 'team-3',
          impTeam1: 10,
          impTeam2: 16,
          aantalBorden: 12,
        },
      ];

      const nieuweStaat = verwerkRoundRobinRonde(staat, 1, uitslagenRonde1);

      expect(nieuweStaat.gespeeldeRondes).toEqual([1]);

      const stat1 = nieuweStaat.statistieken['team-1'];
      expect(stat1.gespeeld).toBe(1);
      expect(stat1.gewonnen).toBe(1);
      expect(stat1.gelijk).toBe(0);
      expect(stat1.verloren).toBe(0);
      expect(stat1.totaalVp).toBe(15);
      expect(stat1.totaalImpsVoor).toBe(30);
      expect(stat1.totaalImpsTegen).toBe(13);
      expect(stat1.impSaldo).toBe(17);

      const stat4 = nieuweStaat.statistieken['team-4'];
      expect(stat4.gespeeld).toBe(1);
      expect(stat4.gewonnen).toBe(0);
      expect(stat4.verloren).toBe(1);
      expect(stat4.totaalVp).toBe(5);
      expect(stat4.impSaldo).toBe(-17);

      const stat3 = nieuweStaat.statistieken['team-3'];
      expect(stat3.gespeeld).toBe(1);
      expect(stat3.gewonnen).toBe(1);
      expect(stat3.totaalVp).toBe(12);
      expect(stat3.impSaldo).toBe(6);

      const stat2 = nieuweStaat.statistieken['team-2'];
      expect(stat2.gespeeld).toBe(1);
      expect(stat2.verloren).toBe(1);
      expect(stat2.totaalVp).toBe(8);
      expect(stat2.impSaldo).toBe(-6);
    });

    // Randgeval 3: Verwerken van een Bye in een Round Robin poule met oneven aantal
    it('Randgeval 3: Verwerken van een Bye in een Round Robin poule met oneven aantal geeft correcte rustronde-status', () => {
      const staat = initialiseerRoundRobinToernooi(drieDeelnemers);

      // In het 3-deelnemer Berger schema heeft één team per ronde een Bye (team2Id: null).
      // In ronde 1: volgens Berger schema heeft één team een rustronde.
      // Ronde 1 heeft koppelingen: laten we de schema-koppeling controleren
      const ronde1Koppelingen = staat.schema[0].koppelingen;
      const byeKoppeling = ronde1Koppelingen.find((k) => k.deelnemer2Id === null);
      expect(byeKoppeling).toBeDefined();
      const byeTeamId = byeKoppeling!.deelnemer1Id;

      // De andere twee teams spelen tegen elkaar
      const wedstrijdKoppeling = ronde1Koppelingen.find((k) => k.deelnemer2Id !== null)!;

      const uitslagen: RondeUitslag[] = [
        {
          team1Id: wedstrijdKoppeling.deelnemer1Id,
          team2Id: wedstrijdKoppeling.deelnemer2Id,
          verschilImps: 0,
          aantalBorden: 12,
        },
        {
          team1Id: byeTeamId,
          team2Id: null,
          aantalBorden: 12,
        },
      ];

      const nieuweStaat = verwerkRoundRobinRonde(staat, 1, uitslagen);

      const byeStat = nieuweStaat.statistieken[byeTeamId];
      expect(byeStat.gespeeld).toBe(1);
      expect(byeStat.totaalVp).toBe(10);
      expect(byeStat.totaalImpsVoor).toBe(0);
      expect(byeStat.totaalImpsTegen).toBe(0);
      expect(byeStat.impSaldo).toBe(0);
      expect(byeStat.gelijk).toBe(1);
      expect(byeStat.gewonnen).toBe(0);
      expect(byeStat.verloren).toBe(0);
    });

    // Randgeval 4: Ranglijst sortering op VP en IMP-saldo
    it('Randgeval 4: Ranglijst sortering op VP en IMP-saldo rangschikt teams correct bij gelijke VP', () => {
      const statistieken: Record<string, RoundRobinDeelnemerStatistiek> = {
        'team-a': {
          id: 'team-a',
          naam: 'Team A',
          gespeeld: 2,
          gewonnen: 1,
          gelijk: 0,
          verloren: 1,
          totaalVp: 25,
          totaalImpsVoor: 40,
          totaalImpsTegen: 30,
          impSaldo: 10,
        },
        'team-b': {
          id: 'team-b',
          naam: 'Team B',
          gespeeld: 2,
          gewonnen: 1,
          gelijk: 0,
          verloren: 1,
          totaalVp: 25,
          totaalImpsVoor: 55,
          totaalImpsTegen: 35,
          impSaldo: 20, // Hoger IMP-saldo dan team-a bij gelijke VP!
        },
        'team-c': {
          id: 'team-c',
          naam: 'Team C',
          gespeeld: 2,
          gewonnen: 2,
          gelijk: 0,
          verloren: 0,
          totaalVp: 30, // Hoogste VP
          totaalImpsVoor: 50,
          totaalImpsTegen: 20,
          impSaldo: 30,
        },
        'team-d': {
          id: 'team-d',
          naam: 'Team D',
          gespeeld: 2,
          gewonnen: 0,
          gelijk: 0,
          verloren: 2,
          totaalVp: 10,
          totaalImpsVoor: 15,
          totaalImpsTegen: 45,
          impSaldo: -30,
        },
      };

      const ranglijst = berekenRoundRobinRanglijst(statistieken);

      expect(ranglijst.map((r) => r.id)).toEqual(['team-c', 'team-b', 'team-a', 'team-d']);
      expect(sorteerRoundRobinStandings(statistieken).map((r) => r.id)).toEqual([
        'team-c',
        'team-b',
        'team-a',
        'team-d',
      ]);
    });

    // Randgeval 5: Immutabiliteitscheck
    it('Randgeval 5: Immutabiliteitscheck toont dat input-staat onaangetast blijft', () => {
      const staat = initialiseerRoundRobinToernooi(vierDeelnemers);

      const uitslagen: RondeUitslag[] = [
        {
          team1Id: 'team-1',
          team2Id: 'team-4',
          impTeam1: 20,
          impTeam2: 5,
          aantalBorden: 12,
        },
        {
          team1Id: 'team-2',
          team2Id: 'team-3',
          impTeam1: 15,
          impTeam2: 15,
          aantalBorden: 12,
        },
      ];

      const copyStaat = JSON.parse(JSON.stringify(staat));
      const nieuweStaat = verwerkRoundRobinRonde(staat, 1, uitslagen);

      // Oude staat moet exact ongewijzigd zijn
      expect(staat.gespeeldeRondes).toEqual([]);
      expect(staat.statistieken['team-1'].gespeeld).toBe(0);
      expect(staat.statistieken['team-1'].totaalVp).toBe(0);
      expect(JSON.parse(JSON.stringify(staat))).toEqual(copyStaat);

      // Nieuwe staat bevat de update
      expect(nieuweStaat.gespeeldeRondes).toEqual([1]);
      expect(nieuweStaat.statistieken['team-1'].gespeeld).toBe(1);

      // Object.isFrozen checks
      expect(Object.isFrozen(nieuweStaat)).toBe(true);
      expect(Object.isFrozen(nieuweStaat.gespeeldeRondes)).toBe(true);
      expect(Object.isFrozen(nieuweStaat.statistieken)).toBe(true);
      expect(Object.isFrozen(nieuweStaat.statistieken['team-1'])).toBe(true);
    });
  });

  describe('Invarianten conform specificatie', () => {
    // Invariant 1: Behoud van Wedstrijden
    it('Invariant 1: Behoud van Wedstrijden: alle teams ontmoeten elkaar exact één keer', () => {
      const staat = initialiseerRoundRobinToernooi(vierDeelnemers);
      const alleParen = new Set<string>();

      for (const ronde of staat.schema) {
        for (const k of ronde.koppelingen) {
          if (k.deelnemer2Id !== null) {
            const pairKey = [k.deelnemer1Id, k.deelnemer2Id].sort().join(':');
            expect(alleParen.has(pairKey)).toBe(false);
            alleParen.add(pairKey);
          }
        }
      }

      // Bij 4 teams zijn er 4 * 3 / 2 = 6 unieke wedstrijden
      expect(alleParen.size).toBe(6);
    });

    // Invariant 2: Cumulatieve Correctheid over meerdere rondes
    it('Invariant 2: Cumulatieve Correctheid over een compleet toernooi (3 ronden)', () => {
      let staat = initialiseerRoundRobinToernooi(vierDeelnemers);

      // Ronde 1:
      // team-1 vs team-4 (15-5 VP, +17 IMP)
      // team-2 vs team-3 (10-10 VP, 0 IMP)
      staat = verwerkRoundRobinRonde(staat, 1, [
        { team1Id: 'team-1', team2Id: 'team-4', impTeam1: 25, impTeam2: 8, aantalBorden: 12 },
        { team1Id: 'team-2', team2Id: 'team-3', impTeam1: 12, impTeam2: 12, aantalBorden: 12 },
      ]);

      // Ronde 2:
      // team-1 vs team-3 (13-7 VP, +9 IMP)
      // team-4 vs team-2 (6-14 VP, -13 IMP)
      staat = verwerkRoundRobinRonde(staat, 2, [
        { team1Id: 'team-1', team2Id: 'team-3', impTeam1: 19, impTeam2: 10, aantalBorden: 12 },
        { team1Id: 'team-4', team2Id: 'team-2', impTeam1: 5, impTeam2: 18, aantalBorden: 12 },
      ]);

      // Ronde 3:
      // team-1 vs team-2 (12-8 VP, +6 IMP)
      // team-3 vs team-4 (16-4 VP, +20 IMP)
      staat = verwerkRoundRobinRonde(staat, 3, [
        { team1Id: 'team-1', team2Id: 'team-2', impTeam1: 16, impTeam2: 10, aantalBorden: 12 },
        { team1Id: 'team-3', team2Id: 'team-4', impTeam1: 30, impTeam2: 10, aantalBorden: 12 },
      ]);

      expect(staat.gespeeldeRondes).toEqual([1, 2, 3]);

      // Totaal VP's over alle 4 teams moet 3 ronden * 2 wedstrijden * 20 VP = 120 VP zijn!
      const totaalVpToernooi = Object.values(staat.statistieken).reduce(
        (sum, s) => sum + s.totaalVp,
        0
      );
      expect(totaalVpToernooi).toBe(120);

      // Totaal IMP-saldo over alle teams moet exact 0 zijn!
      const totaalSaldoToernooi = Object.values(staat.statistieken).reduce(
        (sum, s) => sum + s.impSaldo,
        0
      );
      expect(totaalSaldoToernooi).toBe(0);

      // Alle teams hebben exact 3 wedstrijden gespeeld
      for (const d of vierDeelnemers) {
        expect(staat.statistieken[d.id].gespeeld).toBe(3);
        expect(
          staat.statistieken[d.id].gewonnen +
            staat.statistieken[d.id].gelijk +
            staat.statistieken[d.id].verloren
        ).toBe(3);
      }

      // Ranglijst inspectie
      const ranglijst = berekenRoundRobinRanglijst(staat);
      expect(ranglijst[0].id).toBe('team-1'); // Won all 3 matches: 15 + 13 + 12 = 40 VP
      expect(ranglijst[0].totaalVp).toBe(40);
      expect(ranglijst[0].gewonnen).toBe(3);
    });

    // Invariant 3: Determinisme
    it('Invariant 3: Determinisme: identieke invoerreeks levert identieke staat en ranglijst', () => {
      const staat1 = initialiseerRoundRobinToernooi(vierDeelnemers);
      const staat2 = initialiseerRoundRobinToernooi(vierDeelnemers);

      const uitslagen: RondeUitslag[] = [
        { team1Id: 'team-1', team2Id: 'team-4', impTeam1: 25, impTeam2: 8, aantalBorden: 12 },
        { team1Id: 'team-2', team2Id: 'team-3', impTeam1: 12, impTeam2: 12, aantalBorden: 12 },
      ];

      const res1 = verwerkRoundRobinRonde(staat1, 1, uitslagen);
      const res2 = verwerkRoundRobinRonde(staat2, 1, uitslagen);

      expect(res1).toEqual(res2);
      expect(berekenRoundRobinRanglijst(res1)).toEqual(berekenRoundRobinRanglijst(res2));
    });
  });

  describe('Validaties en Foutafhandeling', () => {
    it('werpt RangeError bij minder dan 2 deelnemers bij initialisatie', () => {
      expect(() => initialiseerRoundRobinToernooi([])).toThrow(RangeError);
      expect(() => initialiseerRoundRobinToernooi([{ id: '1', naam: 'Een' }])).toThrow(RangeError);
    });

    it('werpt Error bij niet-unieke deelnemer-IDs', () => {
      expect(() =>
        initialiseerRoundRobinToernooi([
          { id: 'dup', naam: 'Team 1' },
          { id: 'dup', naam: 'Team 2' },
        ])
      ).toThrow(Error);
    });

    it('werpt RangeError bij ongeldig rondenummer (< 1 of > schema.length)', () => {
      const staat = initialiseerRoundRobinToernooi(vierDeelnemers);
      expect(() => verwerkRoundRobinRonde(staat, 0, [])).toThrow(RangeError);
      expect(() => verwerkRoundRobinRonde(staat, 4, [])).toThrow(RangeError);
    });

    it('werpt Error wanneer rondes niet in chronologische volgorde worden verwerkt', () => {
      const staat = initialiseerRoundRobinToernooi(vierDeelnemers);
      expect(() => verwerkRoundRobinRonde(staat, 2, [])).toThrow(Error);
    });

    it('werpt Error wanneer een ronde dubbel wordt verwerkt', () => {
      const staat = initialiseerRoundRobinToernooi(vierDeelnemers);
      const ronde1 = verwerkRoundRobinRonde(staat, 1, [
        { team1Id: 'team-1', team2Id: 'team-4', impTeam1: 10, impTeam2: 10, aantalBorden: 12 },
        { team1Id: 'team-2', team2Id: 'team-3', impTeam1: 10, impTeam2: 10, aantalBorden: 12 },
      ]);
      expect(() =>
        verwerkRoundRobinRonde(ronde1, 1, [
          { team1Id: 'team-1', team2Id: 'team-4', impTeam1: 10, impTeam2: 10, aantalBorden: 12 },
          { team1Id: 'team-2', team2Id: 'team-3', impTeam1: 10, impTeam2: 10, aantalBorden: 12 },
        ])
      ).toThrow(Error);
    });

    it('werpt Error bij een onbekende deelnemer in de uitslagen', () => {
      const staat = initialiseerRoundRobinToernooi(vierDeelnemers);
      expect(() =>
        verwerkRoundRobinRonde(staat, 1, [
          { team1Id: 'onbekend-team', team2Id: 'team-4', impTeam1: 10, impTeam2: 10, aantalBorden: 12 },
        ])
      ).toThrow(Error);
    });

    it('ondersteunt directe VP-invoer zonder IMP-conversie', () => {
      const staat = initialiseerRoundRobinToernooi(vierDeelnemers);
      const res = verwerkRoundRobinRonde(staat, 1, [
        {
          team1Id: 'team-1',
          team2Id: 'team-4',
          vpTeam1: 14,
          vpTeam2: 6,
          verschilImps: 11,
          aantalBorden: 12,
        },
        {
          team1Id: 'team-2',
          team2Id: 'team-3',
          vpTeam1: 10,
          vpTeam2: 10,
          verschilImps: 0,
          aantalBorden: 12,
        },
      ]);

      expect(res.statistieken['team-1'].totaalVp).toBe(14);
      expect(res.statistieken['team-4'].totaalVp).toBe(6);
      expect(res.statistieken['team-1'].gewonnen).toBe(1);
      expect(res.statistieken['team-4'].verloren).toBe(1);
    });
  });
});
