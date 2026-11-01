import { describe, expect, it } from 'vitest';
import { genereerHowellSchema } from '../src/engine/howell-movements';

describe('Howell Movements (Law 80A1 & Law 80D)', () => {
  describe('3 tafels (6 paren, 5 ronden)', () => {
    it('genereert exact 5 ronden met 3 tafels per ronde', () => {
      const schema = genereerHowellSchema(3);
      expect(schema).toHaveLength(5);
      schema.forEach((ronde, idx) => {
        expect(ronde.rondeNummer).toBe(idx + 1);
        expect(ronde.tafels).toHaveLength(3);
        ronde.tafels.forEach((t, tIdx) => {
          expect(t.tafelNummer).toBe(tIdx + 1);
        });
      });
    });

    it('laat elk paar exact één keer tegen elk ander paar spelen (15 unieke ontmoetingen)', () => {
      const schema = genereerHowellSchema(3);
      const encounters = new Map<string, number>();

      for (const ronde of schema) {
        for (const tafel of ronde.tafels) {
          const p1 = Math.min(tafel.nsPaar, tafel.ewPaar);
          const p2 = Math.max(tafel.nsPaar, tafel.ewPaar);
          const key = `${p1}-${p2}`;
          encounters.set(key, (encounters.get(key) || 0) + 1);
        }
      }

      // Voor 6 paren zijn er 6 * 5 / 2 = 15 unieke parencombinaties
      expect(encounters.size).toBe(15);
      for (let p1 = 1; p1 <= 6; p1++) {
        for (let p2 = p1 + 1; p2 <= 6; p2++) {
          expect(encounters.get(`${p1}-${p2}`)).toBe(1);
        }
      }
    });

    it('zorgt dat in elke ronde alle 3 tafels verschillende spelsets spelen (geen bord-botsing)', () => {
      const schema = genereerHowellSchema(3);
      for (const ronde of schema) {
        const spelSets = ronde.tafels.map((t) => t.spelSetNummer);
        const uniekeSets = new Set(spelSets);
        expect(uniekeSets.size).toBe(3);
      }
    });

    it('bevat alle 6 paren in elke ronde zonder dubbele bezetting', () => {
      const schema = genereerHowellSchema(3);
      for (const ronde of schema) {
        const parenInRonde = new Set<number>();
        for (const tafel of ronde.tafels) {
          expect(tafel.nsPaar).toBeGreaterThanOrEqual(1);
          expect(tafel.nsPaar).toBeLessThanOrEqual(6);
          expect(tafel.ewPaar).toBeGreaterThanOrEqual(1);
          expect(tafel.ewPaar).toBeLessThanOrEqual(6);
          expect(tafel.nsPaar).not.toBe(tafel.ewPaar);
          parenInRonde.add(tafel.nsPaar);
          parenInRonde.add(tafel.ewPaar);
        }
        expect(parenInRonde.size).toBe(6);
      }
    });
  });

  describe('4 tafels (8 paren, 7 ronden)', () => {
    it('genereert exact 7 ronden met 4 tafels per ronde', () => {
      const schema = genereerHowellSchema(4);
      expect(schema).toHaveLength(7);
      schema.forEach((ronde, idx) => {
        expect(ronde.rondeNummer).toBe(idx + 1);
        expect(ronde.tafels).toHaveLength(4);
        ronde.tafels.forEach((t, tIdx) => {
          expect(t.tafelNummer).toBe(tIdx + 1);
        });
      });
    });

    it('laat elk paar exact één keer tegen elk ander paar spelen (28 unieke ontmoetingen)', () => {
      const schema = genereerHowellSchema(4);
      const encounters = new Map<string, number>();

      for (const ronde of schema) {
        for (const tafel of ronde.tafels) {
          const p1 = Math.min(tafel.nsPaar, tafel.ewPaar);
          const p2 = Math.max(tafel.nsPaar, tafel.ewPaar);
          const key = `${p1}-${p2}`;
          encounters.set(key, (encounters.get(key) || 0) + 1);
        }
      }

      // Voor 8 paren zijn er 8 * 7 / 2 = 28 unieke parencombinaties
      expect(encounters.size).toBe(28);
      for (let p1 = 1; p1 <= 8; p1++) {
        for (let p2 = p1 + 1; p2 <= 8; p2++) {
          expect(encounters.get(`${p1}-${p2}`)).toBe(1);
        }
      }
    });

    it('zorgt dat in elke ronde alle 4 tafels verschillende spelsets spelen (geen bord-botsing)', () => {
      const schema = genereerHowellSchema(4);
      for (const ronde of schema) {
        const spelSets = ronde.tafels.map((t) => t.spelSetNummer);
        const uniekeSets = new Set(spelSets);
        expect(uniekeSets.size).toBe(4);
      }
    });

    it('zorgt dat elk van de 8 paren alle 7 spelsets speelt', () => {
      const schema = genereerHowellSchema(4);
      for (let paar = 1; paar <= 8; paar++) {
        const gespeeldeSets = new Set<number>();
        for (const ronde of schema) {
          for (const tafel of ronde.tafels) {
            if (tafel.nsPaar === paar || tafel.ewPaar === paar) {
              gespeeldeSets.add(tafel.spelSetNummer);
            }
          }
        }
        expect(gespeeldeSets.size).toBe(7);
        for (let s = 1; s <= 7; s++) {
          expect(gespeeldeSets.has(s)).toBe(true);
        }
      }
    });
  });

  describe('Foutafhandeling en validatie (B10)', () => {
    it('werpt RangeError bij niet-ondersteunde tafel-aantallen (bv. 2, 5, 0, -1)', () => {
      expect(() => genereerHowellSchema(2)).toThrow(RangeError);
      expect(() => genereerHowellSchema(5)).toThrow(RangeError);
      expect(() => genereerHowellSchema(0)).toThrow(RangeError);
      expect(() => genereerHowellSchema(-1)).toThrow(RangeError);
    });

    it('werpt RangeError bij niet-gehele getallen of NaN', () => {
      expect(() => genereerHowellSchema(3.5)).toThrow(RangeError);
      expect(() => genereerHowellSchema(NaN)).toThrow(RangeError);
    });
  });

  describe('Immutabiliteit en determinisme (B10)', () => {
    it('levert diep bevroren data op (Object.freeze)', () => {
      const schema = genereerHowellSchema(3);
      expect(Object.isFrozen(schema)).toBe(true);
      expect(Object.isFrozen(schema[0])).toBe(true);
      expect(Object.isFrozen(schema[0].tafels)).toBe(true);
      expect(Object.isFrozen(schema[0].tafels[0])).toBe(true);

      // Mutatie poging moet falen in strict mode
      expect(() => {
        // @ts-expect-error mutatietest
        schema[0] = null;
      }).toThrow();
    });

    it('is deterministisch: meervoudige aanroepen leveren identieke output op', () => {
      const schemaA = genereerHowellSchema(4);
      const schemaB = genereerHowellSchema(4);
      expect(schemaA).toEqual(schemaB);
    });
  });
});
