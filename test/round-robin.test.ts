import { describe, it, expect } from 'vitest';
import { genereerRoundRobinSchema } from '../src/engine/round-robin';
import type { RondeSchema } from '../src/types/round-robin';

describe('Sessie 22 — Round Robin Toernooi-indeling (Berger-tabellen)', () => {
  // Invariant 1: Unieke Ontmoetingen
  it('Invariant 1: Elke unieke combinatie van twee deelnemers komt exact één keer voor', () => {
    const teams = ['A', 'B', 'C', 'D'];
    const schema = genereerRoundRobinSchema(teams);

    const ontmoetingen = new Set<string>();
    let totaalDirecteWedstrijden = 0;

    for (const ronde of schema) {
      for (const k of ronde.koppelingen) {
        if (k.deelnemer2Id !== null) {
          totaalDirecteWedstrijden++;
          const paarKey = [k.deelnemer1Id, k.deelnemer2Id].sort().join(' vs ');
          expect(ontmoetingen.has(paarKey), `Dubbele ontmoeting gevonden: ${paarKey}`).toBe(false);
          ontmoetingen.add(paarKey);
        }
      }
    }

    // Voor N=4 zijn er 4*3/2 = 6 unieke wedstrijden
    expect(ontmoetingen.size).toBe(6);
    expect(totaalDirecteWedstrijden).toBe(6);
  });

  // Invariant 2: Juist Aantal Rondes (Even vs Oneven)
  it('Invariant 2: Juist aantal rondes: N - 1 bij even, N bij oneven', () => {
    const evenTeams = ['T1', 'T2', 'T3', 'T4', 'T5', 'T6'];
    const schemaEven = genereerRoundRobinSchema(evenTeams);
    expect(schemaEven.length).toBe(5); // 6 - 1 = 5 ronden

    const onevenTeams = ['T1', 'T2', 'T3', 'T4', 'T5'];
    const schemaOneven = genereerRoundRobinSchema(onevenTeams);
    expect(schemaOneven.length).toBe(5); // 5 ronden
  });

  // Invariant 3: Volledige Dekking per Ronde
  it('Invariant 3: In elke ronde worden alle deelnemers exact één keer ingedeeld', () => {
    const teams = ['Alpha', 'Beta', 'Gamma', 'Delta', 'Epsilon']; // N = 5
    const schema = genereerRoundRobinSchema(teams);

    for (const ronde of schema) {
      const deelnemersInRonde = new Set<string>();

      for (const k of ronde.koppelingen) {
        expect(deelnemersInRonde.has(k.deelnemer1Id)).toBe(false);
        deelnemersInRonde.add(k.deelnemer1Id);

        if (k.deelnemer2Id !== null) {
          expect(deelnemersInRonde.has(k.deelnemer2Id)).toBe(false);
          deelnemersInRonde.add(k.deelnemer2Id);
        }
      }

      // Alle 5 teams moeten exact 1x aanwezig zijn in deze ronde
      expect(deelnemersInRonde.size).toBe(5);
      for (const team of teams) {
        expect(deelnemersInRonde.has(team)).toBe(true);
      }
    }
  });

  // Invariant 4: Immutabiliteit & Determinisme
  it('Invariant 4: Input-arrays worden niet gemuteerd, deterministisch en diep bevroren', () => {
    const teams = Object.freeze(['Team1', 'Team2', 'Team3', 'Team4']);
    const copy = [...teams];

    const run1 = genereerRoundRobinSchema(teams);
    const run2 = genereerRoundRobinSchema(teams);

    // Geen mutatie van input
    expect(teams).toEqual(copy);

    // Determinisme
    expect(run1).toEqual(run2);

    // Diepe bevriezing van uitvoer
    expect(Object.isFrozen(run1)).toBe(true);
    for (const ronde of run1) {
      expect(Object.isFrozen(ronde)).toBe(true);
      expect(Object.isFrozen(ronde.koppelingen)).toBe(true);
      for (const k of ronde.koppelingen) {
        expect(Object.isFrozen(k)).toBe(true);
      }
    }
  });

  // Randgeval 1: 2 deelnemers
  it('Randgeval 1: Round Robin met 2 deelnemers levert 1 ronde met 1 koppeling', () => {
    const teams = ['A', 'B'];
    const schema = genereerRoundRobinSchema(teams);

    expect(schema.length).toBe(1);
    expect(schema[0].rondeNummer).toBe(1);
    expect(schema[0].koppelingen.length).toBe(1);

    const k = schema[0].koppelingen[0];
    const pair = [k.deelnemer1Id, k.deelnemer2Id].sort();
    expect(pair).toEqual(['A', 'B']);
  });

  // Randgeval 2: 4 deelnemers (even)
  it('Randgeval 2: Round Robin met 4 deelnemers levert 3 rondes, telkens 2 koppelingen', () => {
    const teams = ['1', '2', '3', '4'];
    const schema = genereerRoundRobinSchema(teams);

    expect(schema.length).toBe(3);
    for (let r = 0; r < schema.length; r++) {
      expect(schema[r].rondeNummer).toBe(r + 1);
      expect(schema[r].koppelingen.length).toBe(2);
      for (const k of schema[r].koppelingen) {
        expect(k.deelnemer2Id).not.toBeNull();
      }
    }
  });

  // Randgeval 3: 3 deelnemers (oneven)
  it('Randgeval 3: Round Robin met 3 deelnemers levert 3 rondes, 1 koppeling en 1 Bye per ronde', () => {
    const teams = ['A', 'B', 'C'];
    const schema = genereerRoundRobinSchema(teams);

    expect(schema.length).toBe(3);

    const byeOntvangers = new Set<string>();

    for (let r = 0; r < schema.length; r++) {
      expect(schema[r].rondeNummer).toBe(r + 1);
      expect(schema[r].koppelingen.length).toBe(2); // 1 echte wedstrijd + 1 Bye

      const byes = schema[r].koppelingen.filter((k) => k.deelnemer2Id === null);
      const wedstrijden = schema[r].koppelingen.filter((k) => k.deelnemer2Id !== null);

      expect(byes.length).toBe(1);
      expect(wedstrijden.length).toBe(1);

      const byeTeam = byes[0].deelnemer1Id;
      expect(byeOntvangers.has(byeTeam)).toBe(false);
      byeOntvangers.add(byeTeam);
    }

    // Elk van de 3 teams heeft exact 1x een Bye gehad
    expect(byeOntvangers.size).toBe(3);
    for (const team of teams) {
      expect(byeOntvangers.has(team)).toBe(true);
    }
  });

  // Randgeval 4: Minder dan 2 deelnemers werpt RangeError
  it('Randgeval 4: Minder dan 2 deelnemers werpt RangeError', () => {
    expect(() => genereerRoundRobinSchema([])).toThrow(RangeError);
    expect(() => genereerRoundRobinSchema(['AlleenIk'])).toThrow(RangeError);
  });

  // Randgeval 5: Unieke ontmoetingen check over alle rondes (geen rematches)
  it('Randgeval 5: Geen enkele opponent ontmoet elkaar tweemaal over alle rondes', () => {
    const groottes = [2, 3, 4, 5, 6, 7, 8];

    for (const n of groottes) {
      const ids = Array.from({ length: n }, (_, i) => `Team_${i + 1}`);
      const schema: readonly RondeSchema[] = genereerRoundRobinSchema(ids);

      const ontmoetingen = new Set<string>();
      const verwachteAantalWedstrijden = (n * (n - 1)) / 2;
      let geteldeWedstrijden = 0;

      for (const ronde of schema) {
        for (const k of ronde.koppelingen) {
          if (k.deelnemer2Id !== null) {
            geteldeWedstrijden++;
            const pairKey = [k.deelnemer1Id, k.deelnemer2Id].sort().join('::');
            expect(ontmoetingen.has(pairKey), `Team ontmoet elkaar tweemaal bij N=${n}: ${pairKey}`).toBe(false);
            ontmoetingen.add(pairKey);
          }
        }
      }

      expect(geteldeWedstrijden).toBe(verwachteAantalWedstrijden);
      expect(ontmoetingen.size).toBe(verwachteAantalWedstrijden);
    }
  });

  // Extra validatie: Dubbele deelnemers-ID's worden afgewezen
  it('Werpt een Error bij duplicate deelnemer-IDs', () => {
    expect(() => genereerRoundRobinSchema(['TeamA', 'TeamB', 'TeamA'])).toThrow(Error);
  });
});
