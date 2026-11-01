import { describe, it, expect } from 'vitest';
import { genereerMitchellSchema } from '../src/engine/pair-movements';
import type { MitchellRondeSchema } from '../src/types/pair-movements';

describe('Mitchell-beweging (WBF Law 80A1 & Law 80D)', () => {
  it('1. Mitchell schema met 3 tafels: exact 3 rondes, alle OW-paren ontmoeten alle NZ-paren', () => {
    const aantalTafels = 3;
    const schema: MitchellRondeSchema[] = genereerMitchellSchema(aantalTafels);

    expect(schema).toHaveLength(3);

    // Elke ronde heeft 3 tafels
    schema.forEach((ronde, idx) => {
      expect(ronde.rondeNummer).toBe(idx + 1);
      expect(ronde.tafels).toHaveLength(3);
    });

    // Controleer alle ontmoetingen tussen NZ en OW
    const ontmoetingen = new Set<string>();
    for (const ronde of schema) {
      for (const t of ronde.tafels) {
        const key = `NZ${t.nsPaar}-OW${t.ewPaar}`;
        expect(ontmoetingen.has(key)).toBe(false); // Mag maar 1x voorkomen
        ontmoetingen.add(key);
      }
    }

    // In totaal 3 * 3 = 9 unieke ontmoetingen
    expect(ontmoetingen.size).toBe(9);
  });

  it('2. Mitchell schema met 5 tafels: rotatie van spelsets en OW-paren conform clubformule', () => {
    const aantalTafels = 5;
    const schema = genereerMitchellSchema(aantalTafels);

    expect(schema).toHaveLength(5);

    // Ronde 1: Tafel T heeft NZ=T, OW=T, SpelSet=T
    const ronde1 = schema[0];
    for (let t = 1; t <= 5; t++) {
      const tafel = ronde1.tafels.find((tk) => tk.tafelNummer === t);
      expect(tafel).toBeDefined();
      expect(tafel?.nsPaar).toBe(t);
      expect(tafel?.ewPaar).toBe(t);
      expect(tafel?.spelSetNummer).toBe(t);
    }

    // Ronde 2: OW schuift 1 plaats door (OW 1 naar tafel 2) -> tafel 2 heeft OW 1
    // Spellenset reist tegenovergesteld -> tafel 1 krijgt set 2, tafel 5 krijgt set 1
    const ronde2 = schema[1];
    const tafel2Ronde2 = ronde2.tafels.find((tk) => tk.tafelNummer === 2);
    expect(tafel2Ronde2?.nsPaar).toBe(2);
    expect(tafel2Ronde2?.ewPaar).toBe(1); // OW 1 is doorgeschoven naar tafel 2
    expect(tafel2Ronde2?.spelSetNummer).toBe(3); // Set = (2 + 2 - 2) % 5 + 1 = 3

    const tafel1Ronde2 = ronde2.tafels.find((tk) => tk.tafelNummer === 1);
    expect(tafel1Ronde2?.nsPaar).toBe(1);
    expect(tafel1Ronde2?.ewPaar).toBe(5); // OW 5 is doorgeschoven naar tafel 1
    expect(tafel1Ronde2?.spelSetNummer).toBe(2); // Set komt van tafel 2
  });

  it('3. Geen dubbele spellen per ronde (elke set exact 1x per ronde gespeeld)', () => {
    const aantalTafels = 4;
    const schema = genereerMitchellSchema(aantalTafels);

    for (const ronde of schema) {
      const setsInRonde = ronde.tafels.map((t) => t.spelSetNummer);
      const uniekeSets = new Set(setsInRonde);
      expect(uniekeSets.size).toBe(aantalTafels);
      expect(setsInRonde.sort((a, b) => a - b)).toEqual([1, 2, 3, 4]);
    }
  });

  it('4. Geen dubbele paren per ronde (geen enkel paar speelt aan twee tafels tegelijk)', () => {
    const aantalTafels = 6;
    const schema = genereerMitchellSchema(aantalTafels);

    for (const ronde of schema) {
      const nsParen = ronde.tafels.map((t) => t.nsPaar);
      const ewParen = ronde.tafels.map((t) => t.ewPaar);
      expect(new Set(nsParen).size).toBe(aantalTafels);
      expect(new Set(ewParen).size).toBe(aantalTafels);
    }
  });

  it('5. Randgeval: 1 tafel of minder werpt RangeError', () => {
    expect(() => genereerMitchellSchema(1)).toThrow(RangeError);
    expect(() => genereerMitchellSchema(0)).toThrow(RangeError);
    expect(() => genereerMitchellSchema(-3)).toThrow(RangeError);
  });

  it('6. Niet-gehele getallen werpen RangeError of TypeError', () => {
    expect(() => genereerMitchellSchema(3.5)).toThrow();
    expect(() => genereerMitchellSchema(NaN)).toThrow();
  });

  it('7. Immutabiliteitscheck: schema en koppelingen zijn bevroren / niet gemuteerd', () => {
    const schema = genereerMitchellSchema(3);
    expect(Object.isFrozen(schema)).toBe(true);
    expect(Object.isFrozen(schema[0])).toBe(true);
    expect(Object.isFrozen(schema[0].tafels)).toBe(true);
    expect(Object.isFrozen(schema[0].tafels[0])).toBe(true);

    // Poging tot mutatie gooit fout in strict mode
    expect(() => {
      // @ts-expect-error mutatietest
      schema[0].rondeNummer = 99;
    }).toThrow();
  });

  it('8. Determinisme: meervoudige aanroepen leveren identieke gegevens op', () => {
    const schema1 = genereerMitchellSchema(4);
    const schema2 = genereerMitchellSchema(4);
    expect(schema1).toEqual(schema2);
  });
});
