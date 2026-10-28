import { describe, it, expect } from 'vitest';
import {
  BodType,
  Kleur,
  type Bieding,
  type BiedContext,
} from '../src/types/bidding';
import {
  getVolgordeVanKleuren,
  isBodHoogGenoeg,
  checkBiedLegaliteit,
  geefLegaleBiedingen,
} from '../src/engine/bidding';

describe('Biedmotor & Biedlegaliteit (WBF Laws 18, 19, 36)', () => {
  const bod1C: Bieding = { type: BodType.Bod, niveau: 1, kleur: Kleur.Klaveren };
  const bod1D: Bieding = { type: BodType.Bod, niveau: 1, kleur: Kleur.Ruiten };
  const bod1H: Bieding = { type: BodType.Bod, niveau: 1, kleur: Kleur.Harten };
  const bod1S: Bieding = { type: BodType.Bod, niveau: 1, kleur: Kleur.Schoppen };
  const bod1SA: Bieding = { type: BodType.Bod, niveau: 1, kleur: Kleur.SansAtout };
  const bod2C: Bieding = { type: BodType.Bod, niveau: 2, kleur: Kleur.Klaveren };
  const bod2H: Bieding = { type: BodType.Bod, niveau: 2, kleur: Kleur.Harten };
  const pas: Bieding = { type: BodType.Pas };
  const dbl: Bieding = { type: BodType.Double };
  const rdbl: Bieding = { type: BodType.Redouble };

  // Test a: Bod-volgorde: klaveren < ruiten < harten < schoppen < SA
  it('a) Bod-volgorde: getVolgordeVanKleuren retourneert klaveren < ruiten < harten < schoppen < sans_atout', () => {
    const volgorde = getVolgordeVanKleuren();
    expect(volgorde).toEqual([
      Kleur.Klaveren,
      Kleur.Ruiten,
      Kleur.Harten,
      Kleur.Schoppen,
      Kleur.SansAtout,
    ]);
  });

  // Test b: Niveau-stijging: 2C is hoger dan 1SA
  it('b) Niveau-stijging: 2C is hoger dan 1SA', () => {
    expect(isBodHoogGenoeg(bod2C, bod1SA)).toBe(true);
    expect(isBodHoogGenoeg(bod1SA, bod2C)).toBe(false);
  });

  // Test c: Niveau-stijging: 2H is hoger dan 1S
  it('c) Niveau-stijging: 2H is hoger dan 1S', () => {
    expect(isBodHoogGenoeg(bod2H, bod1S)).toBe(true);
    expect(isBodHoogGenoeg(bod1S, bod2H)).toBe(false);
  });

  // Test d: Kleur-volgorde op zelf niveau: 1H < 1S < 1SA
  it('d) Kleur-volgorde op hetzelfde niveau: 1H < 1S < 1SA', () => {
    expect(isBodHoogGenoeg(bod1S, bod1H)).toBe(true);
    expect(isBodHoogGenoeg(bod1SA, bod1S)).toBe(true);
    expect(isBodHoogGenoeg(bod1H, bod1S)).toBe(false);
    expect(isBodHoogGenoeg(bod1S, bod1SA)).toBe(false);
  });

  // Test e: Doubleer: legaal na tegenstanderbod
  it('e) Doubleer: legaal na tegenstanderbod', () => {
    // Tegenstander opent met 1H
    const context: BiedContext = {
      biedverloop: [bod1H],
      isAanBod: true,
      isGedoubleerd: false,
      isRegedoubleerd: false,
    };
    expect(checkBiedLegaliteit(dbl, context)).toBe('legaal');
  });

  // Test f: Redouble: legaal na eigen doubleer
  it('f) Redouble: legaal na een doubleer door tegenstander', () => {
    // 1H - Double
    const context: BiedContext = {
      biedverloop: [bod1H, dbl],
      isAanBod: true,
      isGedoubleerd: true,
      isRegedoubleerd: false,
    };
    expect(checkBiedLegaliteit(rdbl, context)).toBe('legaal');
  });

  // Test g: Onvoldoende bod: 1C is ONvoldoende na 1H
  it('g) Onvoldoende bod: 1C is ONvoldoende na 1H', () => {
    const context: BiedContext = {
      biedverloop: [bod1H],
      isAanBod: true,
      isGedoubleerd: false,
      isRegedoubleerd: false,
    };
    expect(checkBiedLegaliteit(bod1C, context)).toBe('onvoldoende');
  });

  // Test h: Pas: altijd legaal in juiste context
  it('h) Pas: altijd legaal in geldige biedcontext', () => {
    const contextLeeg: BiedContext = {
      biedverloop: [],
      isAanBod: true,
      isGedoubleerd: false,
      isRegedoubleerd: false,
    };
    const contextNaBod: BiedContext = {
      biedverloop: [bod1H, dbl],
      isAanBod: true,
      isGedoubleerd: true,
      isRegedoubleerd: false,
    };
    expect(checkBiedLegaliteit(pas, contextLeeg)).toBe('legaal');
    expect(checkBiedLegaliteit(pas, contextNaBod)).toBe('legaal');
  });

  // Test i: Redundant: geen dubbele biedingen zonder stijging
  it('i) Redundant: identiek bod herhalen zonder niveau- of kleurstijging is redundant', () => {
    const context: BiedContext = {
      biedverloop: [bod1H],
      isAanBod: true,
      isGedoubleerd: false,
      isRegedoubleerd: false,
    };
    expect(checkBiedLegaliteit(bod1H, context)).toBe('redundant');
  });

  // Test j: Complete veiling: 5 biedingen zijn in stijgende volgorde
  it('j) Complete veiling: 5 opeenvolgende biedingen stijgen conform Law 18B', () => {
    const reeks = [bod1C, bod1D, bod1H, bod1S, bod1SA];

    for (let i = 1; i < reeks.length; i++) {
      expect(isBodHoogGenoeg(reeks[i], reeks[i - 1])).toBe(true);
    }

    // Controleer dat geefLegaleBiedingen na 1H alleen biedingen hoger dan 1H bevat
    const context: BiedContext = {
      biedverloop: [bod1H],
      isAanBod: true,
      isGedoubleerd: false,
      isRegedoubleerd: false,
    };
    const legale = geefLegaleBiedingen(context);
    expect(legale.some((b) => b.type === BodType.Bod && b.niveau === 1 && b.kleur === Kleur.Klaveren)).toBe(false);
    expect(legale.some((b) => b.type === BodType.Bod && b.niveau === 1 && b.kleur === Kleur.Schoppen)).toBe(true);
    expect(legale.some((b) => b.type === BodType.Pas)).toBe(true);
    expect(legale.some((b) => b.type === BodType.Double)).toBe(true);
  });
});
