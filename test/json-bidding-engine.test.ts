import { describe, it, expect } from 'vitest';
import { evalueerConditie, bepaalBiedingMetJSON } from '../src/engine/jsonBiddingEngine';
import { valideerBiedSysteemData } from '../src/engine/biddingValidator';
import type { BiedConditie, BiedRegel, BiedFamilie, BiedSysteem } from '../src/engine/biddingSchema';
import type { BiedContext } from '../src/types/bidding';
import { Kleur, Rang, type Hand } from '../src/types/cards';
import { evaluerenHand } from '../src/engine/evaluator';

describe('Sessie 123 — JSON Bidding Engine, Evaluator & Validator', () => {
  const sampleHand: Hand = [
    // Spades (4 cards, 7 HCP: A, K)
    { kleur: Kleur.Schoppen, rang: Rang.Aas },
    { kleur: Kleur.Schoppen, rang: Rang.Heer },
    { kleur: Kleur.Schoppen, rang: Rang.Drie },
    { kleur: Kleur.Schoppen, rang: Rang.Twee },
    // Hearts (4 cards, 3 HCP: Q, J)
    { kleur: Kleur.Harten, rang: Rang.Vrouw },
    { kleur: Kleur.Harten, rang: Rang.Boer },
    { kleur: Kleur.Harten, rang: Rang.Drie },
    { kleur: Kleur.Harten, rang: Rang.Tien },
    // Diamonds (3 cards, 3 HCP: K)
    { kleur: Kleur.Ruiten, rang: Rang.Heer },
    { kleur: Kleur.Ruiten, rang: Rang.Drie },
    { kleur: Kleur.Ruiten, rang: Rang.Tien },
    // Clubs (2 cards, 4 HCP: A)
    { kleur: Kleur.Klaveren, rang: Rang.Aas },
    { kleur: Kleur.Klaveren, rang: Rang.Tien },
  ]; // Total 17 HCP, balanced 4432 distribution

  const context: BiedContext = {
    biedverloop: [],
    isAanBod: true,
    isGedoubleerd: false,
    isRegedoubleerd: false,
    kwetsbaarheid: { wij: false, zij: false },
  };

  it('evalueert HCP condities correct', () => {
    const conditie: BiedConditie = { hcp: { min: 10, max: 14 } };
    const beoordeling = evaluerenHand(sampleHand);
    expect(evalueerConditie(conditie, context, sampleHand, beoordeling)).toBe(false);

    const conditie2: BiedConditie = { hcp: { min: 15, max: 17 } };
    expect(evalueerConditie(conditie2, context, sampleHand, beoordeling)).toBe(true);
  });

  it('evalueert verdeling en kleurLengte condities correct', () => {
    const conditie: BiedConditie = {
      verdeling: ['4432', '4333'],
      kleurLengte: {
        [Kleur.Schoppen]: { min: 4, max: 4 },
        [Kleur.Harten]: { min: 4, max: 4 },
      },
    };
    const beoordeling = evaluerenHand(sampleHand);
    expect(evalueerConditie(conditie, context, sampleHand, beoordeling)).toBe(true);
  });

  it('evalueert samengestelde condities (allOf, anyOf, not)', () => {
    const conditie: BiedConditie = {
      allOf: [
        { hcp: { min: 15, max: 17 } },
        { anyOf: [
          { verdeling: ['4432'] },
          { verdeling: ['5332'] }
        ]}
      ],
      not: {
        hcp: { min: 20, max: 25 }
      }
    };
    const beoordeling = evaluerenHand(sampleHand);
    expect(evalueerConditie(conditie, context, sampleHand, beoordeling)).toBe(true);
  });

  it('resolveert de hoogste prioriteit regel en valt terug op PAS bij geen match', () => {
    const families: BiedFamilie[] = [
      { id: 'opening', naam: 'Opening', standaardActief: true }
    ];
    const regels: BiedRegel[] = [
      {
        id: 'regel-1',
        naam: 'Zwakke opening',
        familieId: 'opening',
        biedFase: 'opening',
        prioriteit: 10,
        condities: { hcp: { min: 6, max: 10 } },
        bod: '1C',
        standaardActief: true,
      },
      {
        id: 'regel-2',
        naam: '1SA opening',
        familieId: 'opening',
        biedFase: 'opening',
        prioriteit: 50,
        condities: { hcp: { min: 15, max: 17 } },
        bod: '1SA',
        standaardActief: true,
      }
    ];
    const systeem: BiedSysteem = {
      id: 'test-sys',
      naam: 'Test Systeem',
      ingebouwd: false,
      actieveFamilies: { opening: true },
    };

    const res = bepaalBiedingMetJSON(systeem, regels, families, context, sampleHand);
    expect(res.bod).toBe('1SA');
    expect(res.gekozenRegel?.id).toBe('regel-2');

    const weakHand: Hand = [
      { kleur: Kleur.Schoppen, rang: Rang.Tien },
    ];
    const resPas = bepaalBiedingMetJSON(systeem, regels, families, context, weakHand);
    expect(resPas.bod).toBe('PAS');
    expect(resPas.reden).toContain('Geen actieve biedregel');
  });

  it('valideert biedsysteem data en detecteert ongeldige bereiken en dubbele IDs', () => {
    const systeem: BiedSysteem = {
      id: 'sys-1',
      naam: 'Sys 1',
      ingebouwd: true,
      actieveFamilies: { opening: true },
    };
    const families: BiedFamilie[] = [
      { id: 'opening', naam: 'Opening', standaardActief: true }
    ];
    const regels: BiedRegel[] = [
      {
        id: 'r1',
        naam: 'Regel 1',
        familieId: 'opening',
        biedFase: 'opening',
        prioriteit: 10,
        condities: { hcp: { min: 20, max: 10 } },
        bod: '1SA',
        standaardActief: true,
      },
      {
        id: 'r1',
        naam: 'Regel 1 dup',
        familieId: 'onbekend',
        biedFase: 'opening',
        prioriteit: 10,
        condities: { hcp: { min: 10, max: 12 } },
        bod: '1H',
        standaardActief: true,
      }
    ];

    const validatie = valideerBiedSysteemData({ systeem, regels, families });
    expect(validatie.isGeldig).toBe(false);
    expect(validatie.fouten.length).toBeGreaterThan(0);
    expect(validatie.fouten.some(f => f.includes('min > max'))).toBe(true);
    expect(validatie.fouten.some(f => f.includes('dubbel'))).toBe(true);
    expect(validatie.fouten.some(f => f.includes('onbekende familie'))).toBe(true);
  });
});
