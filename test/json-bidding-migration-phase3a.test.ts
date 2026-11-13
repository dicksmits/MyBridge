import { describe, it, expect } from 'vitest';
import { valideerBiedSysteemData } from '../src/engine/biddingValidator';
import { bepaalBiedingMetJSON } from '../src/engine/jsonBiddingEngine';
import { ALLE_BASIS_FAMILIES, ALLE_BASIS_REGELS, INGEBOUWDE_JSON_SYSTEMEN } from '../src/data/bidding';
import type { BiedContext } from '../src/types/bidding';
import { Kleur as BiedKleur } from '../src/types/bidding';
import { Kleur, Rang, type Hand } from '../src/types/cards';

describe('Sessie 124 — Subproject Biedsystemen (Fase 3a): JSON Migratie Verificatie', () => {
  const context: BiedContext = {
    biedverloop: [],
    isAanBod: true,
    isGedoubleerd: false,
    isRegedoubleerd: false,
    kwetsbaarheid: { wij: false, zij: false },
  };

  it('valideert alle ingeladen JSON-families, regels en systeemprofielen zonder fouten', () => {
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

  it('kiest correcte 1SA openingen voor Biedermeijer Groen en ACOL', () => {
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
    ]; // 17 HCP

    const groenSys = INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'nbb-biedermeijer-groen');
    const acolSys = INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'acol-standaard');

    expect(groenSys).toBeDefined();
    expect(acolSys).toBeDefined();

    if (groenSys) {
      const resGroen = bepaalBiedingMetJSON(groenSys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, context, hand1sa);
      expect(resGroen.bod).toBe('1SA'); // Groen heeft 15-17 1SA
    }

    if (acolSys) {
      const acolRes = bepaalBiedingMetJSON(acolSys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, context, hand1sa);
      expect(acolRes.bod).not.toBe('1SA'); // Acol 1SA is 12-14, dus 17 HCP opent anders
    }
  });

  it('ondersteunt Stayman en Jacoby Transfer antwoorden op 1SA', () => {
    const transferHand: Hand = [
      { kleur: Kleur.Harten, rang: Rang.Aas },
      { kleur: Kleur.Harten, rang: Rang.Heer },
      { kleur: Kleur.Harten, rang: Rang.Vrouw },
      { kleur: Kleur.Harten, rang: Rang.Boer },
      { kleur: Kleur.Harten, rang: Rang.Tien },
      { kleur: Kleur.Schoppen, rang: Rang.Heer },
      { kleur: Kleur.Ruiten, rang: Rang.Heer },
      { kleur: Kleur.Klaveren, rang: Rang.Tien },
      { kleur: Kleur.Klaveren, rang: Rang.Negen },
      { kleur: Kleur.Klaveren, rang: Rang.Acht },
      { kleur: Kleur.Klaveren, rang: Rang.Zeven },
      { kleur: Kleur.Klaveren, rang: Rang.Zes },
      { kleur: Kleur.Klaveren, rang: Rang.Vijf },
    ];

    const saContext: BiedContext = {
      ...context,
      biedverloop: [{ type: 'bod' as any, niveau: 1, kleur: BiedKleur.SansAtout, isSansAtout: true }],
    };

    const groenSys = INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'nbb-biedermeijer-groen');
    expect(groenSys).toBeDefined();

    if (groenSys) {
      const res = bepaalBiedingMetJSON(groenSys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, saContext, transferHand);
      expect(res.bod).toBe('2D'); // Jacoby transfer naar harten
    }
  });

  it('valt bij uitschakelen van Jacoby-transfers terug op natuurlijk bieden', () => {
    const transferHand: Hand = [
      { kleur: Kleur.Harten, rang: Rang.Aas },
      { kleur: Kleur.Harten, rang: Rang.Heer },
      { kleur: Kleur.Harten, rang: Rang.Vrouw },
      { kleur: Kleur.Harten, rang: Rang.Boer },
      { kleur: Kleur.Harten, rang: Rang.Tien },
      { kleur: Kleur.Schoppen, rang: Rang.Heer },
      { kleur: Kleur.Ruiten, rang: Rang.Heer },
      { kleur: Kleur.Klaveren, rang: Rang.Tien },
      { kleur: Kleur.Klaveren, rang: Rang.Negen },
      { kleur: Kleur.Klaveren, rang: Rang.Acht },
      { kleur: Kleur.Klaveren, rang: Rang.Zeven },
      { kleur: Kleur.Klaveren, rang: Rang.Zes },
      { kleur: Kleur.Klaveren, rang: Rang.Vijf },
    ];

    const saContext: BiedContext = {
      ...context,
      biedverloop: [{ type: 'bod' as any, niveau: 1, kleur: BiedKleur.SansAtout, isSansAtout: true }],
    };

    const groenSysNoJacoby = {
      ...(INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'nbb-biedermeijer-groen')!),
      actieveFamilies: {
        ...(INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'nbb-biedermeijer-groen')!.actieveFamilies),
        'jacoby-transfers': false,
      },
    };

    const res = bepaalBiedingMetJSON(groenSysNoJacoby, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, saContext, transferHand);
    expect(res.bod).not.toBe('2D');
  });
});
