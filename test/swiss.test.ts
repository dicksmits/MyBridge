import { describe, it, expect } from 'vitest';
import type { DeelnemerStand } from '../src/types/swiss';
import { genereerEersteRonde, genereerVolgendeRonde } from '../src/engine/swiss';

describe('Sessie 20 — Zwitsers Systeem (Swiss Pairing Engine)', () => {
  describe('Punt 6 — Validatie & Error handling', () => {
    it('werpt RangeError bij minder dan 2 deelnemers in ronde 1', () => {
      expect(() => genereerEersteRonde([])).toThrowError(RangeError);
      expect(() => genereerEersteRonde([])).toThrowError('Minimaal 2 deelnemers vereist voor toernooi-indeling');

      expect(() => genereerEersteRonde(['Team A'])).toThrowError(RangeError);
    });

    it('werpt RangeError bij minder dan 2 deelnemers in volgende ronden', () => {
      expect(() => genereerVolgendeRonde([])).toThrowError(RangeError);
      expect(() => genereerVolgendeRonde([])).toThrowError('Minimaal 2 deelnemers vereist voor toernooi-indeling');

      const enkeleStand: DeelnemerStand = {
        id: '1',
        naam: 'Team 1',
        totaalVp: 20,
        totaalImps: 15,
        tegenstanders: [],
        heeftBye: false,
      };
      expect(() => genereerVolgendeRonde([enkeleStand])).toThrowError(RangeError);
    });

    it('werpt Error wanneer er geen geldige indeling mogelijk is zonder rematches', () => {
      // 4 teams die allemaal al tegen elkaar gespeeld hebben
      const vastgelopenStand: readonly DeelnemerStand[] = [
        { id: 'A', naam: 'Team A', totaalVp: 50, totaalImps: 30, tegenstanders: ['B', 'C', 'D'], heeftBye: false },
        { id: 'B', naam: 'Team B', totaalVp: 40, totaalImps: 10, tegenstanders: ['A', 'C', 'D'], heeftBye: false },
        { id: 'C', naam: 'Team C', totaalVp: 30, totaalImps: -10, tegenstanders: ['A', 'B', 'D'], heeftBye: false },
        { id: 'D', naam: 'Team D', totaalVp: 20, totaalImps: -30, tegenstanders: ['A', 'B', 'C'], heeftBye: false },
      ];

      expect(() => genereerVolgendeRonde(vastgelopenStand)).toThrowError(
        'Geen geldige Swiss-indeling mogelijk zonder rematches'
      );
    });

    it('muteert de invoerarrays niet (immutabiliteit conform B10)', () => {
      const ids = Object.freeze(['T1', 'T2', 'T3', 'T4']);
      expect(() => genereerEersteRonde(ids)).not.toThrow();

      const stand: readonly DeelnemerStand[] = Object.freeze([
        Object.freeze({ id: 'T1', naam: 'T1', totaalVp: 20, totaalImps: 10, tegenstanders: Object.freeze([]), heeftBye: false }),
        Object.freeze({ id: 'T2', naam: 'T2', totaalVp: 10, totaalImps: -10, tegenstanders: Object.freeze([]), heeftBye: false }),
      ]);
      expect(() => genereerVolgendeRonde(stand)).not.toThrow();
    });
  });

  describe('Punt 1 & 4 — Ronde 1 (Loting & Bye)', () => {
    it('deelt een even aantal deelnemers paarsgewijs in zonder Byes', () => {
      const deelnemers = ['A', 'B', 'C', 'D'];
      const koppelingen = genereerEersteRonde(deelnemers);

      expect(koppelingen).toHaveLength(2);
      for (const k of koppelingen) {
        expect(k.deelnemer1Id).toBeTruthy();
        expect(k.deelnemer2Id).not.toBeNull();
        expect(k.deelnemer1Id).not.toBe(k.deelnemer2Id);
      }

      const alleGekoppeld = koppelingen.flatMap((k) => [k.deelnemer1Id, k.deelnemer2Id]);
      expect(new Set(alleGekoppeld).size).toBe(4);
    });

    it('wijst bij een oneven aantal deelnemers in ronde 1 een Bye toe aan 1 deelnemer', () => {
      const deelnemers = ['A', 'B', 'C', 'D', 'E'];
      const koppelingen = genereerEersteRonde(deelnemers);

      expect(koppelingen).toHaveLength(3);
      const byes = koppelingen.filter((k) => k.deelnemer2Id === null);
      expect(byes).toHaveLength(1);

      const normaleWedstrijden = koppelingen.filter((k) => k.deelnemer2Id !== null);
      expect(normaleWedstrijden).toHaveLength(2);

      const alleGekoppeld = [
        ...normaleWedstrijden.flatMap((k) => [k.deelnemer1Id, k.deelnemer2Id]),
        byes[0].deelnemer1Id,
      ];
      expect(new Set(alleGekoppeld).size).toBe(5);
    });

    it('gebruikt geïnjecteerde randomFn voor deterministische loting in tests', () => {
      const deelnemers = ['T1', 'T2', 'T3', 'T4'];
      // Deterministic reverse shuffle mock (geen willekeur)
      let counter = 0;
      const deterministicRandom = () => {
        counter += 0.25;
        return (counter % 1);
      };

      const k1 = genereerEersteRonde(deelnemers, deterministicRandom);
      counter = 0;
      const k2 = genereerEersteRonde(deelnemers, deterministicRandom);
      expect(k1).toEqual(k2);
    });
  });

  describe('Punt 2 & 3 — Volgende Ronden (Koppeling op Stand & No-Rematch)', () => {
    it('koppelt op actuele stand (1 vs 2, 3 vs 4) wanneer er nog geen eerdere ontmoetingen zijn', () => {
      const stand: readonly DeelnemerStand[] = [
        { id: 'A', naam: 'Team A', totaalVp: 40, totaalImps: 30, tegenstanders: [], heeftBye: false },
        { id: 'B', naam: 'Team B', totaalVp: 35, totaalImps: 20, tegenstanders: [], heeftBye: false },
        { id: 'C', naam: 'Team C', totaalVp: 25, totaalImps: -5, tegenstanders: [], heeftBye: false },
        { id: 'D', naam: 'Team D', totaalVp: 10, totaalImps: -25, tegenstanders: [], heeftBye: false },
      ];

      const koppelingen = genereerVolgendeRonde(stand);

      expect(koppelingen).toEqual([
        { deelnemer1Id: 'A', deelnemer2Id: 'B' },
        { deelnemer1Id: 'C', deelnemer2Id: 'D' },
      ]);
    });

    it('sorteert ongeordende stand automatisch op totaalVp en totaalImps aflopend', () => {
      const stand: readonly DeelnemerStand[] = [
        { id: 'D', naam: 'Team D', totaalVp: 10, totaalImps: -25, tegenstanders: [], heeftBye: false },
        { id: 'A', naam: 'Team A', totaalVp: 40, totaalImps: 30, tegenstanders: [], heeftBye: false },
        { id: 'B2', naam: 'Team B2', totaalVp: 35, totaalImps: 15, tegenstanders: [], heeftBye: false },
        { id: 'B1', naam: 'Team B1', totaalVp: 35, totaalImps: 20, tegenstanders: [], heeftBye: false }, // hogere IMPs dan B2
      ];

      const koppelingen = genereerVolgendeRonde(stand);

      // A (40 VP) vs B1 (35 VP, 20 IMP)
      // B2 (35 VP, 15 IMP) vs D (10 VP)
      expect(koppelingen).toEqual([
        { deelnemer1Id: 'A', deelnemer2Id: 'B1' },
        { deelnemer1Id: 'B2', deelnemer2Id: 'D' },
      ]);
    });

    it('vermijdt rematches strikt conform de Swiss-regel (Punt 3)', () => {
      // Ronde 3 situatie:
      // A (40 VP) en B (38 VP) hebben in ronde 1 al tegen elkaar gespeeld!
      // C (30 VP) en D (28 VP) hebben in ronde 1 ook al tegen elkaar gespeeld!
      const stand: readonly DeelnemerStand[] = [
        { id: 'A', naam: 'Team A', totaalVp: 40, totaalImps: 25, tegenstanders: ['B'], heeftBye: false },
        { id: 'B', naam: 'Team B', totaalVp: 38, totaalImps: 20, tegenstanders: ['A'], heeftBye: false },
        { id: 'C', naam: 'Team C', totaalVp: 30, totaalImps: -10, tegenstanders: ['D'], heeftBye: false },
        { id: 'D', naam: 'Team D', totaalVp: 28, totaalImps: -15, tegenstanders: ['C'], heeftBye: false },
      ];

      const koppelingen = genereerVolgendeRonde(stand);

      // A mag niet tegen B, dus A koppelt tegen eerstvolgende: C
      // B blijft over voor D (en B en D hebben nog niet tegen elkaar gespeeld)
      expect(koppelingen).toEqual([
        { deelnemer1Id: 'A', deelnemer2Id: 'C' },
        { deelnemer1Id: 'B', deelnemer2Id: 'D' },
      ]);
    });

    it('lost traps op via backtracking wanneer een vroege koppeling een latere deelnemer blokkeert', () => {
      // 6 teams: A (top), B, C, D, E, F
      // Als A koppelt met B, blijft er een onmogelijke situatie over voor de rest.
      // Backtracking moet terugkeren en A met een andere tegenstander koppelen zodat iedereen kan spelen.
      const stand: readonly DeelnemerStand[] = [
        { id: 'A', naam: 'Team A', totaalVp: 60, totaalImps: 40, tegenstanders: [], heeftBye: false },
        { id: 'B', naam: 'Team B', totaalVp: 50, totaalImps: 20, tegenstanders: ['C', 'D', 'E'], heeftBye: false },
        { id: 'C', naam: 'Team C', totaalVp: 40, totaalImps: 10, tegenstanders: ['B', 'E', 'F'], heeftBye: false },
        { id: 'D', naam: 'Team D', totaalVp: 30, totaalImps: 0, tegenstanders: ['B', 'F'], heeftBye: false },
        { id: 'E', naam: 'Team E', totaalVp: 20, totaalImps: -10, tegenstanders: ['B', 'C'], heeftBye: false },
        { id: 'F', naam: 'Team F', totaalVp: 10, totaalImps: -20, tegenstanders: ['C', 'D'], heeftBye: false },
      ];

      const koppelingen = genereerVolgendeRonde(stand);
      expect(koppelingen).toHaveLength(3);

      // Verifieer dat er nergens een rematch voorkomt
      for (const k of koppelingen) {
        expect(k.deelnemer2Id).not.toBeNull();
        const p1 = stand.find((s) => s.id === k.deelnemer1Id)!;
        const p2 = stand.find((s) => s.id === k.deelnemer2Id)!;
        expect(p1.tegenstanders).not.toContain(p2.id);
        expect(p2.tegenstanders).not.toContain(p1.id);
      }
    });
  });

  describe('Punt 4 — Bye-toekenning bij oneven veld in volgende ronden', () => {
    it('wijst de Bye toe aan de laagst geklasseerde deelnemer die nog geen Bye heeft gehad', () => {
      const stand: readonly DeelnemerStand[] = [
        { id: 'A', naam: 'Team A', totaalVp: 50, totaalImps: 30, tegenstanders: ['B'], heeftBye: false },
        { id: 'B', naam: 'Team B', totaalVp: 40, totaalImps: 15, tegenstanders: ['A'], heeftBye: false },
        { id: 'C', naam: 'Team C', totaalVp: 30, totaalImps: 0, tegenstanders: ['D'], heeftBye: false },
        { id: 'D', naam: 'Team D', totaalVp: 20, totaalImps: -15, tegenstanders: ['C'], heeftBye: false },
        { id: 'E', naam: 'Team E', totaalVp: 10, totaalImps: -30, tegenstanders: [], heeftBye: false }, // Laagste, geen Bye
      ];

      const koppelingen = genereerVolgendeRonde(stand);
      expect(koppelingen).toHaveLength(3);

      // E moet de Bye krijgen
      const byeKoppeling = koppelingen.find((k) => k.deelnemer2Id === null);
      expect(byeKoppeling).toBeDefined();
      expect(byeKoppeling?.deelnemer1Id).toBe('E');
    });

    it('slaat een laagste deelnemer over voor een Bye als deze al een Bye heeft gehad', () => {
      const stand: readonly DeelnemerStand[] = [
        { id: 'A', naam: 'Team A', totaalVp: 50, totaalImps: 30, tegenstanders: ['B'], heeftBye: false },
        { id: 'B', naam: 'Team B', totaalVp: 40, totaalImps: 15, tegenstanders: ['A'], heeftBye: false },
        { id: 'C', naam: 'Team C', totaalVp: 30, totaalImps: 0, tegenstanders: ['D'], heeftBye: false },
        { id: 'D', naam: 'Team D', totaalVp: 20, totaalImps: -15, tegenstanders: ['C'], heeftBye: false }, // Laagste ZONDER Bye
        { id: 'E', naam: 'Team E', totaalVp: 10, totaalImps: -30, tegenstanders: [], heeftBye: true }, // Al een Bye gehad!
      ];

      const koppelingen = genereerVolgendeRonde(stand);
      expect(koppelingen).toHaveLength(3);

      // E heeft al een Bye gehad, dus D (volgende laagste) moet de Bye krijgen
      const byeKoppeling = koppelingen.find((k) => k.deelnemer2Id === null);
      expect(byeKoppeling).toBeDefined();
      expect(byeKoppeling?.deelnemer1Id).toBe('D');

      // E moet normaal gekoppeld worden
      const eKoppeling = koppelingen.find(
        (k) => k.deelnemer1Id === 'E' || k.deelnemer2Id === 'E'
      );
      expect(eKoppeling).toBeDefined();
      expect(eKoppeling?.deelnemer2Id).not.toBeNull();
    });

    it('werpt Error als alle deelnemers in een oneven veld al een Bye hebben gehad', () => {
      const stand: readonly DeelnemerStand[] = [
        { id: 'A', naam: 'Team A', totaalVp: 30, totaalImps: 10, tegenstanders: [], heeftBye: true },
        { id: 'B', naam: 'Team B', totaalVp: 20, totaalImps: 0, tegenstanders: [], heeftBye: true },
        { id: 'C', naam: 'Team C', totaalVp: 10, totaalImps: -10, tegenstanders: [], heeftBye: true },
      ];

      expect(() => genereerVolgendeRonde(stand)).toThrowError(
        'Geen geldige Swiss-indeling mogelijk: geen kandidaat voor Bye'
      );
    });
  });
});
