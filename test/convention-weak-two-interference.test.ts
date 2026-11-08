import { describe, it, expect } from 'vitest';
import {
  WEAK_TWO_INTERFERENCE_CONVENTIE,
  isWeakTwoInterferenceSituation,
  bepaalWeakTwoInterferenceBod,
} from '../src/engine/conventions/weakTwoInterference';
import {
  ALLE_MODULAIRE_CONVENTIES,
} from '../src/engine/conventions';
import { kiesBieding } from '../src/engine/biddingEngine';
import { BodType, Kleur as BiedKleur, type BiedContext } from '../src/types/bidding';
import { Kleur, Rang, type Kaart } from '../src/types/cards';

function maakKaart(kleur: Kleur, rang: Rang): Kaart {
  return { kleur, rang, id: `${kleur}-${rang}` };
}

function maakContext(overrides: Partial<BiedContext>): BiedContext {
  return {
    biedverloop: [],
    isAanBod: true,
    isGedoubleerd: false,
    isRegedoubleerd: false,
    ...overrides,
  };
}

describe('Sessie 79 — Stoorgedrag en Lebensohl na Zwakke Twee-Openingen (Leaping Lebensohl)', () => {
  // Hand 1: Leaping Lebensohl hand (15 HCP, 5 Klaveren + 5 Schoppen) tegen vijandelijke 2♥ opening
  const leapingLebensohlKlaverenHand: Kaart[] = [
    maakKaart(Kleur.Schoppen, Rang.Aas),
    maakKaart(Kleur.Schoppen, Rang.Heer),
    maakKaart(Kleur.Schoppen, Rang.Vrouw),
    maakKaart(Kleur.Schoppen, Rang.Boer),
    maakKaart(Kleur.Schoppen, Rang.Acht),
    maakKaart(Kleur.Harten, Rang.Zeven),
    maakKaart(Kleur.Harten, Rang.Twee),
    maakKaart(Kleur.Ruiten, Rang.Zes),
    maakKaart(Kleur.Klaveren, Rang.Aas),
    maakKaart(Kleur.Klaveren, Rang.Heer),
    maakKaart(Kleur.Klaveren, Rang.Boer),
    maakKaart(Kleur.Klaveren, Rang.Tien),
    maakKaart(Kleur.Klaveren, Rang.Zes),
  ];

  // Hand 2: Leaping Lebensohl hand (15 HCP, 5 Ruiten + 5 Schoppen) tegen vijandelijke 2♥ opening
  const leapingLebensohlRuitenHand: Kaart[] = [
    maakKaart(Kleur.Schoppen, Rang.Aas),
    maakKaart(Kleur.Schoppen, Rang.Heer),
    maakKaart(Kleur.Schoppen, Rang.Vrouw),
    maakKaart(Kleur.Schoppen, Rang.Boer),
    maakKaart(Kleur.Schoppen, Rang.Acht),
    maakKaart(Kleur.Harten, Rang.Zeven),
    maakKaart(Kleur.Harten, Rang.Twee),
    maakKaart(Kleur.Ruiten, Rang.Aas),
    maakKaart(Kleur.Ruiten, Rang.Heer),
    maakKaart(Kleur.Ruiten, Rang.Boer),
    maakKaart(Kleur.Ruiten, Rang.Tien),
    maakKaart(Kleur.Ruiten, Rang.Zes),
    maakKaart(Kleur.Klaveren, Rang.Zes),
  ];

  // Hand 3: Lebensohl 2NT vraagbod over zwakke 2♥ opening (13 HCP, gebalanceerd met stopper)
  const lebensohl2SaOverZwakke2Hand: Kaart[] = [
    maakKaart(Kleur.Schoppen, Rang.Heer),
    maakKaart(Kleur.Schoppen, Rang.Boer),
    maakKaart(Kleur.Schoppen, Rang.Vier),
    maakKaart(Kleur.Harten, Rang.Aas),
    maakKaart(Kleur.Harten, Rang.Vrouw),
    maakKaart(Kleur.Harten, Rang.Drie),
    maakKaart(Kleur.Ruiten, Rang.Heer),
    maakKaart(Kleur.Ruiten, Rang.Tien),
    maakKaart(Kleur.Ruiten, Rang.Vijf),
    maakKaart(Kleur.Klaveren, Rang.Aas),
    maakKaart(Kleur.Klaveren, Rang.Zeven),
    maakKaart(Kleur.Klaveren, Rang.Vier),
    maakKaart(Kleur.Klaveren, Rang.Twee),
  ];

  describe('1. Triggers & Leaping Lebensohl Evaluation', () => {
    it('appliesTo detecteert zwakke twee situatie na vijandelijke 2♥ opening', () => {
      const context = maakContext({
        biedverloop: [
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, speler: 'east', alert: true },
        ],
        ronde: 'volgbod',
        laatsteBiedingTegenstander: { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten },
      });

      expect(isWeakTwoInterferenceSituation(context)).toBe(true);
      expect(WEAK_TWO_INTERFERENCE_CONVENTIE.appliesTo(context)).toBe(true);
    });

    it('bepaalt 4♣ Leaping Lebensohl met 5x ♣ en 5x ♠ (15 HCP) tegen vijandelijke 2♥ opening', () => {
      const context = maakContext({
        biedverloop: [
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, speler: 'east', alert: true },
        ],
        ronde: 'volgbod',
        laatsteBiedingTegenstander: { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten },
      });

      const bod = bepaalWeakTwoInterferenceBod(leapingLebensohlKlaverenHand, context);
      expect(bod).not.toBeNull();
      expect(bod?.type).toBe(BodType.Bod);
      expect(bod?.niveau).toBe(4);
      expect(bod?.kleur).toBe(BiedKleur.Klaveren);
      expect(bod?.alert).toBe(true);
      expect(bod?.uitleg).toContain('Leaping Lebensohl');
      expect(bod?.uitleg).toContain('tweekleurenspel');
    });

    it('bepaalt 4♦ Leaping Lebensohl met 5x ♦ en 5x ♠ (15 HCP) tegen vijandelijke 2♥ opening', () => {
      const context = maakContext({
        biedverloop: [
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, speler: 'east', alert: true },
        ],
        ronde: 'volgbod',
        laatsteBiedingTegenstander: { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten },
      });

      const bod = bepaalWeakTwoInterferenceBod(leapingLebensohlRuitenHand, context);
      expect(bod).not.toBeNull();
      expect(bod?.type).toBe(BodType.Bod);
      expect(bod?.niveau).toBe(4);
      expect(bod?.kleur).toBe(BiedKleur.Ruiten);
      expect(bod?.alert).toBe(true);
      expect(bod?.uitleg).toContain('Leaping Lebensohl');
    });

    it('bepaalt 2SA vraagbod / Lebensohl over zwakke 2♥ opening', () => {
      const context = maakContext({
        biedverloop: [
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, speler: 'east', alert: true },
        ],
        ronde: 'volgbod',
        laatsteBiedingTegenstander: { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten },
      });

      const bod = bepaalWeakTwoInterferenceBod(lebensohl2SaOverZwakke2Hand, context);
      expect(bod).not.toBeNull();
      expect(bod?.type).toBe(BodType.Bod);
      expect(bod?.niveau).toBe(2);
      expect(bod?.kleur).toBe(BiedKleur.SansAtout);
      expect(bod?.alert).toBe(true);
      expect(bod?.uitleg).toContain('2SA');
    });
  });

  describe('2. Integratie in Modulaire Conventielijst', () => {
    it('bevat WEAK_TWO_INTERFERENCE_CONVENTIE in ALLE_MODULAIRE_CONVENTIES', () => {
      const ids = ALLE_MODULAIRE_CONVENTIES.map((c) => c.id);
      expect(ids).toContain('weak_two_interference');
    });

    it('kiesBieding activeert Leaping Lebensohl autonoom na zwakke 2♥ opening', () => {
      const context = maakContext({
        biedverloop: [
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, speler: 'east', alert: true },
        ],
        ronde: 'volgbod',
        laatsteBiedingTegenstander: { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten },
      });

      const bod = kiesBieding(leapingLebensohlKlaverenHand, context);
      expect(bod.type).toBe(BodType.Bod);
      expect(bod.niveau).toBe(4);
      expect(bod.kleur).toBe(BiedKleur.Klaveren);
      expect(bod.alert).toBe(true);
    });
  });
});
