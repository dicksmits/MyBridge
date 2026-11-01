import { describe, it, expect } from 'vitest';
import { verwerkParenToernooi } from '../src/engine/pair-tournament-orchestration';
import type {
  ParenToernooiInput,
  RondeInvoerUitslag,
} from '../src/types/pair-tournament-orchestration';

describe('Sessie 27 — End-to-End Integratie van Parenwedstrijden (Beweging & Scoring)', () => {
  describe('Randgeval 1 — Compleet Mitchell-toernooi (3 tafels)', () => {
    it('doorloopt een compleet 3-tafels Mitchell-toernooi en berekent eindpercentages', () => {
      // 3 tafels, 3 ronden = 9 gespeelde tafelresultaten
      // Spellen roteren conform Mitchell: 3 spelsets
      const uitslagen: RondeInvoerUitslag[] = [
        // Ronde 1 (T1: spel 1, T2: spel 2, T3: spel 3)
        { rondeNummer: 1, tafelNummer: 1, scoreNs: 420 },
        { rondeNummer: 1, tafelNummer: 2, scoreNs: 140 },
        { rondeNummer: 1, tafelNummer: 3, scoreNs: -100 },
        // Ronde 2 (T1: spel 2, T2: spel 3, T3: spel 1)
        { rondeNummer: 2, tafelNummer: 1, scoreNs: 140 },
        { rondeNummer: 2, tafelNummer: 2, scoreNs: 110 },
        { rondeNummer: 2, tafelNummer: 3, scoreNs: 420 },
        // Ronde 3 (T1: spel 3, T2: spel 1, T3: spel 2)
        { rondeNummer: 3, tafelNummer: 1, scoreNs: -50 },
        { rondeNummer: 3, tafelNummer: 2, scoreNs: -50 },
        { rondeNummer: 3, tafelNummer: 3, scoreNs: 170 },
      ];

      const input: ParenToernooiInput = {
        bewegingType: 'mitchell',
        aantalTafels: 3,
        uitslagenPerRonde: uitslagen,
      };

      const eindstand = verwerkParenToernooi(input);

      // In een 3-tafels Mitchell spelen 6 paren (3 NZ en 3 OW)
      expect(eindstand).toHaveLength(6);

      // Alle percentages moeten valide zijn binnen [0.00, 100.00]
      for (const stand of eindstand) {
        expect(stand.percentage).toBeGreaterThanOrEqual(0);
        expect(stand.percentage).toBeLessThanOrEqual(100);
        expect(stand.maxMatchpoints).toBeGreaterThan(0);
      }

      // Rangschikking moet monotoon dalend zijn op percentage
      for (let i = 1; i < eindstand.length; i++) {
        expect(eindstand[i - 1].percentage).toBeGreaterThanOrEqual(eindstand[i].percentage);
      }

      // Eerste plaats heeft rang 1
      expect(eindstand[0].ranglijstPositie).toBe(1);
    });
  });

  describe('Randgeval 2 — Compleet Howell-toernooi (3 tafels)', () => {
    it('doorloopt een compleet 3-tafels Howell-toernooi (5 ronden) en berekent eindpercentages', () => {
      // 3 tafels Howell = 6 paren, 5 ronden = 15 gespeelde tafelresultaten
      const uitslagen: RondeInvoerUitslag[] = [
        // Ronde 1 (T1: set 1, T2: set 2, T3: set 3)
        { rondeNummer: 1, tafelNummer: 1, scoreNs: 400 },
        { rondeNummer: 1, tafelNummer: 2, scoreNs: -110 },
        { rondeNummer: 1, tafelNummer: 3, scoreNs: 140 },
        // Ronde 2 (T1: set 2, T2: set 3, T3: set 4)
        { rondeNummer: 2, tafelNummer: 1, scoreNs: 110 },
        { rondeNummer: 2, tafelNummer: 2, scoreNs: -140 },
        { rondeNummer: 2, tafelNummer: 3, scoreNs: 420 },
        // Ronde 3 (T1: set 3, T2: set 4, T3: set 1)
        { rondeNummer: 3, tafelNummer: 1, scoreNs: 140 },
        { rondeNummer: 3, tafelNummer: 2, scoreNs: -50 },
        { rondeNummer: 3, tafelNummer: 3, scoreNs: 400 },
        // Ronde 4 (T1: set 4, T2: set 5, T3: set 2)
        { rondeNummer: 4, tafelNummer: 1, scoreNs: 420 },
        { rondeNummer: 4, tafelNummer: 2, scoreNs: 150 },
        { rondeNummer: 4, tafelNummer: 3, scoreNs: -110 },
        // Ronde 5 (T1: set 5, T2: set 1, T3: set 3)
        { rondeNummer: 5, tafelNummer: 1, scoreNs: 150 },
        { rondeNummer: 5, tafelNummer: 2, scoreNs: -50 },
        { rondeNummer: 5, tafelNummer: 3, scoreNs: 140 },
      ];

      const input: ParenToernooiInput = {
        bewegingType: 'howell',
        aantalTafels: 3,
        uitslagenPerRonde: uitslagen,
      };

      const eindstand = verwerkParenToernooi(input);

      // Bij 3 tafels Howell zijn er 6 paren
      expect(eindstand).toHaveLength(6);

      // Alle 6 paren moeten voorkomen (1 t/m 6)
      const paarNummers = eindstand.map((p) => p.paarNummer).sort((a, b) => a - b);
      expect(paarNummers).toEqual([1, 2, 3, 4, 5, 6]);

      // Validatie van percentages
      for (const stand of eindstand) {
        expect(stand.percentage).toBeGreaterThanOrEqual(0);
        expect(stand.percentage).toBeLessThanOrEqual(100);
      }
    });
  });

  describe('Randgeval 3 — Validatie en Foutafhandeling', () => {
    it('werpt een RangeError bij een ongeldig rondenummer (te hoog of <= 0)', () => {
      const input: ParenToernooiInput = {
        bewegingType: 'mitchell',
        aantalTafels: 3,
        uitslagenPerRonde: [
          { rondeNummer: 4, tafelNummer: 1, scoreNs: 420 }, // Mitchell 3 tafels heeft max 3 ronden
        ],
      };
      expect(() => verwerkParenToernooi(input)).toThrow(RangeError);

      const inputNul: ParenToernooiInput = {
        bewegingType: 'mitchell',
        aantalTafels: 3,
        uitslagenPerRonde: [{ rondeNummer: 0, tafelNummer: 1, scoreNs: 420 }],
      };
      expect(() => verwerkParenToernooi(inputNul)).toThrow(RangeError);
    });

    it('werpt een RangeError bij een ongeldig tafelnummer', () => {
      const input: ParenToernooiInput = {
        bewegingType: 'mitchell',
        aantalTafels: 3,
        uitslagenPerRonde: [
          { rondeNummer: 1, tafelNummer: 4, scoreNs: 420 }, // Slechts 3 tafels
        ],
      };
      expect(() => verwerkParenToernooi(input)).toThrow(RangeError);

      const inputTafelNul: ParenToernooiInput = {
        bewegingType: 'mitchell',
        aantalTafels: 3,
        uitslagenPerRonde: [{ rondeNummer: 1, tafelNummer: 0, scoreNs: 420 }],
      };
      expect(() => verwerkParenToernooi(inputTafelNul)).toThrow(RangeError);
    });

    it('werpt een RangeError bij een dubbele uitslag voor dezelfde ronde en tafel', () => {
      const input: ParenToernooiInput = {
        bewegingType: 'mitchell',
        aantalTafels: 3,
        uitslagenPerRonde: [
          { rondeNummer: 1, tafelNummer: 1, scoreNs: 420 },
          { rondeNummer: 1, tafelNummer: 1, scoreNs: 400 },
        ],
      };
      expect(() => verwerkParenToernooi(input)).toThrow(RangeError);
    });

    it('werpt een RangeError bij een lege uitslagenlijst', () => {
      const input: ParenToernooiInput = {
        bewegingType: 'mitchell',
        aantalTafels: 3,
        uitslagenPerRonde: [],
      };
      expect(() => verwerkParenToernooi(input)).toThrow(RangeError);
    });

    it('werpt een RangeError bij een onbekend bewegingstype of ongeldig aantal tafels', () => {
      const inputVerkeerdType = {
        bewegingType: 'onbekend' as unknown as 'mitchell',
        aantalTafels: 3,
        uitslagenPerRonde: [{ rondeNummer: 1, tafelNummer: 1, scoreNs: 420 }],
      };
      expect(() => verwerkParenToernooi(inputVerkeerdType)).toThrow(RangeError);

      const inputHowell2Tafels: ParenToernooiInput = {
        bewegingType: 'howell',
        aantalTafels: 2, // Howell vereist 3 of 4 tafels
        uitslagenPerRonde: [{ rondeNummer: 1, tafelNummer: 1, scoreNs: 420 }],
      };
      expect(() => verwerkParenToernooi(inputHowell2Tafels)).toThrow(RangeError);
    });
  });

  describe('Randgeval 4 — Immutabiliteit en Purity (B10)', () => {
    it('muteert de invoer-objecten niet en levert een bevroren resultaat op', () => {
      const uitslagen: readonly RondeInvoerUitslag[] = Object.freeze([
        Object.freeze({ rondeNummer: 1, tafelNummer: 1, scoreNs: 420 }),
        Object.freeze({ rondeNummer: 1, tafelNummer: 2, scoreNs: 140 }),
        Object.freeze({ rondeNummer: 1, tafelNummer: 3, scoreNs: -50 }),
      ]);

      const input: ParenToernooiInput = Object.freeze({
        bewegingType: 'mitchell',
        aantalTafels: 3,
        uitslagenPerRonde: uitslagen,
      });

      const copyUitslagen = [...uitslagen];

      const stand = verwerkParenToernooi(input);

      // Invoer blijft ongewijzigd
      expect(input.uitslagenPerRonde).toEqual(copyUitslagen);

      // Resultaat is bevroren
      expect(Object.isFrozen(stand)).toBe(true);
      expect(Object.isFrozen(stand[0])).toBe(true);
    });

    it('levert deterministische resultaten bij identieke invoer', () => {
      const input: ParenToernooiInput = {
        bewegingType: 'mitchell',
        aantalTafels: 3,
        uitslagenPerRonde: [
          { rondeNummer: 1, tafelNummer: 1, scoreNs: 420 },
          { rondeNummer: 1, tafelNummer: 2, scoreNs: 140 },
          { rondeNummer: 1, tafelNummer: 3, scoreNs: -50 },
        ],
      };

      const stand1 = verwerkParenToernooi(input);
      const stand2 = verwerkParenToernooi(input);

      expect(stand1).toEqual(stand2);
    });
  });
});
