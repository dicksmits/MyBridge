import { describe, it, expect } from 'vitest';
import { valideerBiedSysteemData } from '../src/engine/biddingValidator';
import { ALLE_BASIS_FAMILIES, ALLE_BASIS_REGELS, INGEBOUWDE_JSON_SYSTEMEN } from '../src/data/bidding';
import { bepaalBieding } from '../src/engine/biddingEngine';
import type { BiedContext } from '../src/types/bidding';
import { BodType, Kleur as BiedKleur } from '../src/types/bidding';
import { Kleur, Rang, type Hand } from '../src/types/cards';

describe('Sessie 125 — Subproject Biedsystemen (Fase 3b): Integratie & Volledige JSON Bibliotheek', () => {
  const context: BiedContext = {
    biedverloop: [],
    isAanBod: true,
    isGedoubleerd: false,
    isRegedoubleerd: false,
    kwetsbaarheid: { wij: false, zij: false },
  };

  it('valideert de volledige uitgebreide JSON-bibliotheek zonder fouten', () => {
    for (const systeem of INGEBOUWDE_JSON_SYSTEMEN) {
      const validatie = valideerBiedSysteemData({
        systeem,
        regels: ALLE_BASIS_REGELS,
        families: ALLE_BASIS_FAMILIES,
      });
      expect(validatie.isGeldig).toBe(true);
      expect(validatie.fouten).toEqual([]);
    }
  });

  it('biddingEngine raadpleegt JSON-engine voor 1SA opening en stuurt trace/metadata mee', () => {
    const hand1sa: Hand = [
      { kleur: Kleur.Schoppen, rang: Rang.Aas },
      { kleur: Kleur.Schoppen, rang: Rang.Heer },
      { kleur: Kleur.Schoppen, rang: Rang.Drie },
      { kleur: Kleur.Schoppen, rang: Rang.Tien },
      { kleur: Kleur.Harten, rang: Rang.Vrouw },
      { kleur: Kleur.Harten, rang: Rang.Boer },
      { kleur: Kleur.Harten, rang: Rang.Drie },
      { kleur: Kleur.Harten, rang: Rang.Tien },
      { kleur: Kleur.Ruiten, rang: Rang.Heer },
      { kleur: Kleur.Ruiten, rang: Rang.Drie },
      { kleur: Kleur.Ruiten, rang: Rang.Tien },
      { kleur: Kleur.Klaveren, rang: Rang.Aas },
      { kleur: Kleur.Klaveren, rang: Rang.Tien },
    ]; // 17 HCP balanced

    const res = bepaalBieding(hand1sa, context, 'nbb-biedermeijer-groen');
    expect(res.bod.type).toBe('bod');
    expect(res.bod.niveau).toBe(1);
    expect(res.bod.kleur).toBe(BiedKleur.SansAtout);
    expect(res.analyse?.herkomst.type).toBe('conventie'); // of json / regel
    expect(res.analyse?.herkomst.regelId).toBeDefined();
  });

  it('ondersteunt Blackwood 4SA slemvraag via JSON', () => {
    const blackwoodContext: BiedContext = {
      ...context,
      biedverloop: [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 4, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
      ],
    };

    const strongHand: Hand = [
      { kleur: Kleur.Schoppen, rang: Rang.Aas },
      { kleur: Kleur.Schoppen, rang: Rang.Heer },
      { kleur: Kleur.Harten, rang: Rang.Aas },
      { kleur: Kleur.Harten, rang: Rang.Heer },
      { kleur: Kleur.Harten, rang: Rang.Vrouw },
      { kleur: Kleur.Harten, rang: Rang.Boer },
      { kleur: Kleur.Harten, rang: Rang.Tien },
      { kleur: Kleur.Ruiten, rang: Rang.Aas },
      { kleur: Kleur.Ruiten, rang: Rang.Heer },
      { kleur: Kleur.Klaveren, rang: Rang.Aas },
      { kleur: Kleur.Klaveren, rang: Rang.Heer },
      { kleur: Kleur.Klaveren, rang: Rang.Vrouw },
      { kleur: Kleur.Klaveren, rang: Rang.Boer },
    ]; // 29 HCP, slem hand

    const res = bepaalBieding(strongHand, blackwoodContext, 'nbb-biedermeijer-groen');
    expect(res.bod.niveau).toBe(4);
    expect(res.bod.kleur).toBe(BiedKleur.SansAtout); // 4SA RKC
  });
});
