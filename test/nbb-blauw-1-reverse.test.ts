import { describe, it, expect } from 'vitest';
import {
  BodType,
  Kleur as BiedKleur,
  type BiedContext,
} from '../src/types/bidding';
import {
  Kleur as CardsKleur,
  Rang,
  type Hand,
  type Kaart,
} from '../src/types/cards';
import {
  bepaalBiedContext,
  kiesBieding,
} from '../src/engine/biddingEngine';
import {
  isCuebodSituation,
  bepaalCuebod,
} from '../src/engine/conventions/cuebidConvention';

function c(kleur: CardsKleur, rang: Rang): Kaart {
  return { kleur, rang };
}

describe('Sessie 110 — NBB Biedregels (NBB Blauw Lesbrief 1: Reverse Bieden)', () => {
  describe('1) Opener Reverse (Verdelings- en Krachtvereiste 16-19 HCP 1-over-1 / 15+ 2-over-1)', () => {
    it('opener met 17 HCP en 5♦ + 4♥ biedt reverse 2♥ na 1♦ - 1♠', () => {
      // Hand opener: ♠AK5 ♥AKJ4 ♦QJ984 ♣6 (18 HCP, 5♦ + 4♥)
      const hand: Hand = [
        c(CardsKleur.Schoppen, Rang.Aas), c(CardsKleur.Schoppen, Rang.Heer), c(CardsKleur.Schoppen, Rang.Vijf),
        c(CardsKleur.Harten, Rang.Aas), c(CardsKleur.Harten, Rang.Heer), c(CardsKleur.Harten, Rang.Boer), c(CardsKleur.Harten, Rang.Vier),
        c(CardsKleur.Ruiten, Rang.Vrouw), c(CardsKleur.Ruiten, Rang.Boer), c(CardsKleur.Ruiten, Rang.Negen), c(CardsKleur.Ruiten, Rang.Acht), c(CardsKleur.Ruiten, Rang.Vier),
        c(CardsKleur.Klaveren, Rang.Zes),
      ];

      const context: BiedContext = bepaalBiedContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
        { type: BodType.Pas },
      ]);

      const bod = kiesBieding(hand, context);
      expect(bod.type).toBe(BodType.Bod);
      expect(bod.niveau).toBe(2);
      expect(bod.kleur).toBe(BiedKleur.Harten);
      expect(bod.alert).toBe(true);
      expect(bod.uitleg).toContain('Reversebod');
    });

    it('opener met 13 HCP en 5♦ + 4♥ mag GEEN reverse bieden na 1♦ - 1♠ en herbiedt 2♦', () => {
      // Hand opener: ♠85 ♥QJ42 ♦AKJ94 ♣63 (13 HCP)
      const hand: Hand = [
        c(CardsKleur.Schoppen, Rang.Acht), c(CardsKleur.Schoppen, Rang.Vijf),
        c(CardsKleur.Harten, Rang.Vrouw), c(CardsKleur.Harten, Rang.Boer), c(CardsKleur.Harten, Rang.Vier), c(CardsKleur.Harten, Rang.Twee),
        c(CardsKleur.Ruiten, Rang.Aas), c(CardsKleur.Ruiten, Rang.Heer), c(CardsKleur.Ruiten, Rang.Boer), c(CardsKleur.Ruiten, Rang.Negen), c(CardsKleur.Ruiten, Rang.Vier),
        c(CardsKleur.Klaveren, Rang.Zes), c(CardsKleur.Klaveren, Rang.Drie),
      ];

      const context: BiedContext = bepaalBiedContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
        { type: BodType.Pas },
      ]);

      const bod = kiesBieding(hand, context);
      expect(bod.type).toBe(BodType.Bod);
      expect(bod.kleur).not.toBe(BiedKleur.Harten); // Geen reverse!
      expect(bod.kleur).toBe(BiedKleur.Ruiten); // Herhaling eigen 5/6-kaart
    });

    it('opener met 15 HCP en 5♦ + 4♥ biedt reverse 2♥ na 2-over-1 antwoord 1♦ - 2♣', () => {
      // Hand opener: ♠65 ♥AKJ4 ♦AQ984 ♣63 (15 HCP, 5♦ + 4♥)
      const hand: Hand = [
        c(CardsKleur.Schoppen, Rang.Boer), c(CardsKleur.Schoppen, Rang.Vijf),
        c(CardsKleur.Harten, Rang.Aas), c(CardsKleur.Harten, Rang.Heer), c(CardsKleur.Harten, Rang.Boer), c(CardsKleur.Harten, Rang.Vier),
        c(CardsKleur.Ruiten, Rang.Aas), c(CardsKleur.Ruiten, Rang.Vrouw), c(CardsKleur.Ruiten, Rang.Negen), c(CardsKleur.Ruiten, Rang.Acht), c(CardsKleur.Ruiten, Rang.Vier),
        c(CardsKleur.Klaveren, Rang.Zes), c(CardsKleur.Klaveren, Rang.Drie),
      ];

      const context: BiedContext = bepaalBiedContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren },
        { type: BodType.Pas },
      ]);

      const bod = kiesBieding(hand, context);
      expect(bod.type).toBe(BodType.Bod);
      expect(bod.niveau).toBe(2);
      expect(bod.kleur).toBe(BiedKleur.Harten);
      expect(bod.alert).toBe(true);
      expect(bod.uitleg).toContain('Reversebod');
    });
  });

  describe('2) Vervolg van Antwoorder na Openaar Reverse (1♦ - 1♠ - 2♥ - Pas - ?)', () => {
    it('a) Antwoorder met 6-7 HCP (zwak) geeft voorkeur met 3♦ (niet-forcing)', () => {
      // Hand antwoorder: ♠J8542 ♥64 ♦J85 ♣J32 (6 HCP, 3♦ voorkeur)
      const hand: Hand = [
        c(CardsKleur.Schoppen, Rang.Boer), c(CardsKleur.Schoppen, Rang.Acht), c(CardsKleur.Schoppen, Rang.Vijf), c(CardsKleur.Schoppen, Rang.Vier), c(CardsKleur.Schoppen, Rang.Twee),
        c(CardsKleur.Harten, Rang.Zes), c(CardsKleur.Harten, Rang.Vier),
        c(CardsKleur.Ruiten, Rang.Boer), c(CardsKleur.Ruiten, Rang.Acht), c(CardsKleur.Ruiten, Rang.Vijf),
        c(CardsKleur.Klaveren, Rang.Boer), c(CardsKleur.Klaveren, Rang.Drie), c(CardsKleur.Klaveren, Rang.Twee),
      ];

      const context: BiedContext = bepaalBiedContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, alert: true },
        { type: BodType.Pas },
      ]);

      const bod = kiesBieding(hand, context);
      expect(bod.type).toBe(BodType.Bod);
      expect(bod.niveau).toBe(3);
      expect(bod.kleur).toBe(BiedKleur.Ruiten);
    });

    it('b) Antwoorder met 8-9 HCP en 4-kaart Harten biedt het limietbod 3♥ (inviterend)', () => {
      // Hand antwoorder: ♠J854 ♥KQ94 ♦65 ♣K32 (9 HCP, 4-kaart Harten fit!)
      const hand: Hand = [
        c(CardsKleur.Schoppen, Rang.Boer), c(CardsKleur.Schoppen, Rang.Acht), c(CardsKleur.Schoppen, Rang.Vijf), c(CardsKleur.Schoppen, Rang.Vier),
        c(CardsKleur.Harten, Rang.Heer), c(CardsKleur.Harten, Rang.Vrouw), c(CardsKleur.Harten, Rang.Negen), c(CardsKleur.Harten, Rang.Vier),
        c(CardsKleur.Ruiten, Rang.Zes), c(CardsKleur.Ruiten, Rang.Vijf),
        c(CardsKleur.Klaveren, Rang.Heer), c(CardsKleur.Klaveren, Rang.Drie), c(CardsKleur.Klaveren, Rang.Twee),
      ];

      const context: BiedContext = bepaalBiedContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, alert: true },
        { type: BodType.Pas },
      ]);

      const bod = kiesBieding(hand, context);
      expect(bod.type).toBe(BodType.Bod);
      expect(bod.niveau).toBe(3);
      expect(bod.kleur).toBe(BiedKleur.Harten);
      expect(bod.uitleg).toContain('Limietbod');
    });

    it('c) Openaar met minimum reverse (16 HCP) past op het limietbod 3♥', () => {
      // Hand opener: ♠65 ♥AQJ4 ♦KJ984 ♣K3 (16 HCP)
      const hand: Hand = [
        c(CardsKleur.Schoppen, Rang.Zes), c(CardsKleur.Schoppen, Rang.Vijf),
        c(CardsKleur.Harten, Rang.Aas), c(CardsKleur.Harten, Rang.Vrouw), c(CardsKleur.Harten, Rang.Boer), c(CardsKleur.Harten, Rang.Vier),
        c(CardsKleur.Ruiten, Rang.Heer), c(CardsKleur.Ruiten, Rang.Boer), c(CardsKleur.Ruiten, Rang.Negen), c(CardsKleur.Ruiten, Rang.Acht), c(CardsKleur.Ruiten, Rang.Vier),
        c(CardsKleur.Klaveren, Rang.Heer), c(CardsKleur.Klaveren, Rang.Drie),
      ];

      const context: BiedContext = bepaalBiedContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, alert: true },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
      ]);

      const bod = kiesBieding(hand, context);
      expect(bod.type).toBe(BodType.Pas);
    });

    it('d) Openaar met maximum reverse (18 HCP) biedt de manche 4♥ na het limietbod 3♥', () => {
      // Hand opener: ♠K5 ♥AKJ4 ♦AKJ94 ♣63 (19 HCP)
      const hand: Hand = [
        c(CardsKleur.Schoppen, Rang.Heer), c(CardsKleur.Schoppen, Rang.Vijf),
        c(CardsKleur.Harten, Rang.Aas), c(CardsKleur.Harten, Rang.Heer), c(CardsKleur.Harten, Rang.Boer), c(CardsKleur.Harten, Rang.Vier),
        c(CardsKleur.Ruiten, Rang.Aas), c(CardsKleur.Ruiten, Rang.Heer), c(CardsKleur.Ruiten, Rang.Boer), c(CardsKleur.Ruiten, Rang.Negen), c(CardsKleur.Ruiten, Rang.Vier),
        c(CardsKleur.Klaveren, Rang.Zes), c(CardsKleur.Klaveren, Rang.Drie),
      ];

      const context: BiedContext = bepaalBiedContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, alert: true },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
      ]);

      const bod = kiesBieding(hand, context);
      expect(bod.type).toBe(BodType.Bod);
      expect(bod.niveau).toBe(4);
      expect(bod.kleur).toBe(BiedKleur.Harten);
    });

    it('e) Cuebid-conventie triggert NIET na opener reverse + limietbod 3♥ (geen 4♦ cuebid)', () => {
      const hand: Hand = [
        c(CardsKleur.Schoppen, Rang.Heer), c(CardsKleur.Schoppen, Rang.Vijf),
        c(CardsKleur.Harten, Rang.Aas), c(CardsKleur.Harten, Rang.Heer), c(CardsKleur.Harten, Rang.Boer), c(CardsKleur.Harten, Rang.Vier),
        c(CardsKleur.Ruiten, Rang.Aas), c(CardsKleur.Ruiten, Rang.Heer), c(CardsKleur.Ruiten, Rang.Boer), c(CardsKleur.Ruiten, Rang.Negen), c(CardsKleur.Ruiten, Rang.Vier),
        c(CardsKleur.Klaveren, Rang.Zes), c(CardsKleur.Klaveren, Rang.Drie),
      ];

      const context: BiedContext = bepaalBiedContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, alert: true },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
      ]);

      expect(isCuebodSituation(context)).toBe(false);
      expect(bepaalCuebod(hand, context)).toBeNull();
    });
  });

  describe('3) Antwoorder Reverse & Preventieregel (NBB Blauw 1)', () => {
    it('antwoorder met 13 HCP en 5♥ + 4♠ biedt antwoorder reverse 2♠ na 1♣ - 1♥ - 1SA', () => {
      // Hand antwoorder: ♠AKJ4 ♥Q9842 ♦65 ♣J3 (13 HCP, 5♥ + 4♠)
      const hand: Hand = [
        c(CardsKleur.Schoppen, Rang.Aas), c(CardsKleur.Schoppen, Rang.Heer), c(CardsKleur.Schoppen, Rang.Boer), c(CardsKleur.Schoppen, Rang.Vier),
        c(CardsKleur.Harten, Rang.Aas), c(CardsKleur.Harten, Rang.Negen), c(CardsKleur.Harten, Rang.Acht), c(CardsKleur.Harten, Rang.Vier), c(CardsKleur.Harten, Rang.Twee),
        c(CardsKleur.Ruiten, Rang.Zes), c(CardsKleur.Ruiten, Rang.Vijf),
        c(CardsKleur.Klaveren, Rang.Boer), c(CardsKleur.Klaveren, Rang.Drie),
      ];

      const context: BiedContext = bepaalBiedContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout },
        { type: BodType.Pas },
      ]);

      const bod = kiesBieding(hand, context);
      expect(bod.type).toBe(BodType.Bod);
      expect(bod.niveau).toBe(2);
      expect(bod.kleur).toBe(BiedKleur.Schoppen);
      expect(bod.alert).toBe(true);
      expect(bod.uitleg).toContain('Antwoorder reverse');
    });

    it('preventieregel: antwoorder met 8 HCP, 5♣ + 4♠ op 1♦ opening biedt direct 1♠ in plaats van 2♣', () => {
      // Hand antwoorder: ♠AKJ85 ♥64 ♦85 ♣J843 (8 HCP)
      const hand: Hand = [
        c(CardsKleur.Schoppen, Rang.Aas), c(CardsKleur.Schoppen, Rang.Heer), c(CardsKleur.Schoppen, Rang.Boer), c(CardsKleur.Schoppen, Rang.Acht), c(CardsKleur.Schoppen, Rang.Vijf),
        c(CardsKleur.Harten, Rang.Zes), c(CardsKleur.Harten, Rang.Vier),
        c(CardsKleur.Ruiten, Rang.Acht), c(CardsKleur.Ruiten, Rang.Vijf),
        c(CardsKleur.Klaveren, Rang.Boer), c(CardsKleur.Klaveren, Rang.Acht), c(CardsKleur.Klaveren, Rang.Vier), c(CardsKleur.Klaveren, Rang.Drie),
      ];

      const context: BiedContext = bepaalBiedContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten },
        { type: BodType.Pas },
      ]);

      const bod = kiesBieding(hand, context);
      expect(bod.type).toBe(BodType.Bod);
      expect(bod.niveau).toBe(1);
      expect(bod.kleur).toBe(BiedKleur.Schoppen); // Preventieregel: 1♠ over 1♦!
    });
  });
});
