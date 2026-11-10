/**
 * Test suite for Session 89 — Integratie van NBB Biedregels (Herbieding van de Openaar)
 * Conform NBB Biedermeijer Groen 1: De herbieding van de openaar
 * en WBF Laws of Duplicate Bridge 2017: Law 18E (Rank of the Denominations).
 */

import { describe, it, expect } from 'vitest';
import {
  bepaalBiedContext,
  kiesBieding,
} from '../src/engine/biddingEngine';
import {
  genereerBiedAnalyse,
} from '../src/engine/biddingAnalysis';
import { BodType, Kleur as BiedKleur } from '../src/types/bidding';
import { Kleur as CardsKleur, Rang, type Kaart } from '../src/types/cards';

function c(kleur: CardsKleur, rang: Rang): Kaart {
  return { kleur, rang };
}

describe('Sessie 89 — NBB Biedregels (Herbieding van de Openaar)', () => {
  describe('1) Herbieding na 1-over-1 bijbod (12-14 HCP Minimum)', () => {
    it('a) Opener met 12-14 HCP en 4-kaart fit steunt responder naar 2-niveau', () => {
      // Opener opende 1♣. Partner bood 1♥.
      // Opener hand: ♠A32 ♥K984 ♦J65 ♣AQ2 (14 HCP, 4-kaart Harten fit)
      const hand = [
        c(CardsKleur.Schoppen, Rang.Aas), c(CardsKleur.Schoppen, Rang.Drie), c(CardsKleur.Schoppen, Rang.Twee),
        c(CardsKleur.Harten, Rang.Heer), c(CardsKleur.Harten, Rang.Negen), c(CardsKleur.Harten, Rang.Acht), c(CardsKleur.Harten, Rang.Vier),
        c(CardsKleur.Ruiten, Rang.Boer), c(CardsKleur.Ruiten, Rang.Zes), c(CardsKleur.Ruiten, Rang.Vijf),
        c(CardsKleur.Klaveren, Rang.Aas), c(CardsKleur.Klaveren, Rang.Vrouw), c(CardsKleur.Klaveren, Rang.Twee),
      ];

      const context = bepaalBiedContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren }, // Opener (Zuid)
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },   // Responder (Noord)
        { type: BodType.Pas },
      ]);

      const bod = kiesBieding(hand, context);
      expect(bod.type).toBe(BodType.Bod);
      expect(bod.niveau).toBe(2);
      expect(bod.kleur).toBe(BiedKleur.Harten);
    });

    it('b) Opener met 12-14 HCP en evenwichtige hand (geen fit) herbiedt 1SA', () => {
      // Opener opende 1♦. Partner bood 1♠.
      // Opener hand: ♠K32 ♥Q84 ♦AQ65 ♣J32 (13 HCP, evenwichtig, 3 Schoppen)
      const hand = [
        c(CardsKleur.Schoppen, Rang.Heer), c(CardsKleur.Schoppen, Rang.Drie), c(CardsKleur.Schoppen, Rang.Twee),
        c(CardsKleur.Harten, Rang.Vrouw), c(CardsKleur.Harten, Rang.Acht), c(CardsKleur.Harten, Rang.Vier),
        c(CardsKleur.Ruiten, Rang.Aas), c(CardsKleur.Ruiten, Rang.Vrouw), c(CardsKleur.Ruiten, Rang.Zes), c(CardsKleur.Ruiten, Rang.Vijf),
        c(CardsKleur.Klaveren, Rang.Boer), c(CardsKleur.Klaveren, Rang.Drie), c(CardsKleur.Klaveren, Rang.Twee),
      ];

      const context = bepaalBiedContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
        { type: BodType.Pas },
      ]);

      const bod = kiesBieding(hand, context);
      expect(bod.type).toBe(BodType.Bod);
      expect(bod.niveau).toBe(1);
      expect(bod.kleur).toBe(BiedKleur.SansAtout);
    });

    it('c) Opener met 12-14 HCP en eigen 6-kaart herbiedt eigen kleur op 2-niveau', () => {
      // Opener opende 1♥. Partner bood 1♠.
      // Opener hand: ♠32 ♥AQ9874 ♦K65 ♣J2 (12 HCP, 6-kaart Harten)
      const hand = [
        c(CardsKleur.Schoppen, Rang.Drie), c(CardsKleur.Schoppen, Rang.Twee),
        c(CardsKleur.Harten, Rang.Aas), c(CardsKleur.Harten, Rang.Vrouw), c(CardsKleur.Harten, Rang.Negen), c(CardsKleur.Harten, Rang.Acht), c(CardsKleur.Harten, Rang.Zeven), c(CardsKleur.Harten, Rang.Vier),
        c(CardsKleur.Ruiten, Rang.Heer), c(CardsKleur.Ruiten, Rang.Zes), c(CardsKleur.Ruiten, Rang.Vijf),
        c(CardsKleur.Klaveren, Rang.Boer), c(CardsKleur.Klaveren, Rang.Twee),
      ];

      const context = bepaalBiedContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
        { type: BodType.Pas },
      ]);

      const bod = kiesBieding(hand, context);
      expect(bod.type).toBe(BodType.Bod);
      expect(bod.niveau).toBe(2);
      expect(bod.kleur).toBe(BiedKleur.Harten);
    });
  });

  describe('2) Herbieding na 1-over-1 bijbod (15-17 HCP Medium & 18-19 HCP Maximum)', () => {
    it('a) Opener met 15-17 HCP en 4-kaart fit doet een sprongsteun naar 3-niveau', () => {
      // Opener opende 1♣. Partner bood 1♠.
      // Opener hand: ♠KQ54 ♥J83 ♦K65 ♣AQ2 (16 HCP, 4 Schoppen)
      const hand = [
        c(CardsKleur.Schoppen, Rang.Heer), c(CardsKleur.Schoppen, Rang.Vrouw), c(CardsKleur.Schoppen, Rang.Vijf), c(CardsKleur.Schoppen, Rang.Vier),
        c(CardsKleur.Harten, Rang.Boer), c(CardsKleur.Harten, Rang.Acht), c(CardsKleur.Harten, Rang.Drie),
        c(CardsKleur.Ruiten, Rang.Heer), c(CardsKleur.Ruiten, Rang.Zes), c(CardsKleur.Ruiten, Rang.Vijf),
        c(CardsKleur.Klaveren, Rang.Aas), c(CardsKleur.Klaveren, Rang.Vrouw), c(CardsKleur.Klaveren, Rang.Twee),
      ];

      const context = bepaalBiedContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
        { type: BodType.Pas },
      ]);

      const bod = kiesBieding(hand, context);
      expect(bod.type).toBe(BodType.Bod);
      expect(bod.niveau).toBe(3);
      expect(bod.kleur).toBe(BiedKleur.Schoppen);
    });

    it('b) Opener met 18-19 HCP evenwichtig heropent met 2SA', () => {
      // Opener opende 1♦. Partner bood 1♠.
      // Opener hand: ♠A32 ♥K84 ♦AK65 ♣KJ2 (18 HCP, evenwichtig)
      const hand = [
        c(CardsKleur.Schoppen, Rang.Aas), c(CardsKleur.Schoppen, Rang.Drie), c(CardsKleur.Schoppen, Rang.Twee),
        c(CardsKleur.Harten, Rang.Heer), c(CardsKleur.Harten, Rang.Acht), c(CardsKleur.Harten, Rang.Vier),
        c(CardsKleur.Ruiten, Rang.Aas), c(CardsKleur.Ruiten, Rang.Heer), c(CardsKleur.Ruiten, Rang.Zes), c(CardsKleur.Ruiten, Rang.Vijf),
        c(CardsKleur.Klaveren, Rang.Heer), c(CardsKleur.Klaveren, Rang.Boer), c(CardsKleur.Klaveren, Rang.Twee),
      ];

      const context = bepaalBiedContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
        { type: BodType.Pas },
      ]);

      const bod = kiesBieding(hand, context);
      expect(bod.type).toBe(BodType.Bod);
      expect(bod.niveau).toBe(2);
      expect(bod.kleur).toBe(BiedKleur.SansAtout);
    });

    it('c) Reversebod: Opener met 16+ HCP en 5-kaart laag + 4-kaart hoog op 2-niveau', () => {
      // Opener opende 1♦. Partner bood 1♠.
      // Opener hand: ♠K2 ♥AK84 ♦AQ985 ♣J3 (17 HCP, 5 Ruiten, 4 Harten -> 2♥ is Reverse!)
      const hand = [
        c(CardsKleur.Schoppen, Rang.Heer), c(CardsKleur.Schoppen, Rang.Twee),
        c(CardsKleur.Harten, Rang.Aas), c(CardsKleur.Harten, Rang.Heer), c(CardsKleur.Harten, Rang.Acht), c(CardsKleur.Harten, Rang.Vier),
        c(CardsKleur.Ruiten, Rang.Aas), c(CardsKleur.Ruiten, Rang.Vrouw), c(CardsKleur.Ruiten, Rang.Negen), c(CardsKleur.Ruiten, Rang.Acht), c(CardsKleur.Ruiten, Rang.Vijf),
        c(CardsKleur.Klaveren, Rang.Boer), c(CardsKleur.Klaveren, Rang.Drie),
      ];

      const context = bepaalBiedContext([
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
    });
  });

  describe('3) Trialbod (Manche-invitatie na fit)', () => {
    it('Opener met 15-17 HCP doet een trialbod in een nieuwe kleur na fit op 2-niveau', () => {
      // Veiling: 1♥ - Pas - 2♥ - Pas.
      // Opener hand: ♠A3 ♥AK984 ♦KQ65 ♣32 (16 HCP, 5 Harten, 4 Ruiten)
      const hand = [
        c(CardsKleur.Schoppen, Rang.Aas), c(CardsKleur.Schoppen, Rang.Drie),
        c(CardsKleur.Harten, Rang.Aas), c(CardsKleur.Harten, Rang.Heer), c(CardsKleur.Harten, Rang.Negen), c(CardsKleur.Harten, Rang.Acht), c(CardsKleur.Harten, Rang.Vier),
        c(CardsKleur.Ruiten, Rang.Heer), c(CardsKleur.Ruiten, Rang.Vrouw), c(CardsKleur.Ruiten, Rang.Zes), c(CardsKleur.Ruiten, Rang.Vijf),
        c(CardsKleur.Klaveren, Rang.Drie), c(CardsKleur.Klaveren, Rang.Twee),
      ];

      const context = bepaalBiedContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
      ]);

      const bod = kiesBieding(hand, context);
      expect(bod.type).toBe(BodType.Bod);
      expect(bod.niveau).toBe(3);
      expect(bod.kleur).toBe(BiedKleur.Ruiten);
      expect(bod.uitleg).toContain('Trialbod');
    });
  });

  describe('4) Educatieve BiedAnalyse (NBB Biedermeijer Groen 1)', () => {
    it('Genereert NBB educatieve toelichting voor herbieding van de openaar', () => {
      const hand = [
        c(CardsKleur.Schoppen, Rang.Heer), c(CardsKleur.Schoppen, Rang.Twee),
        c(CardsKleur.Harten, Rang.Aas), c(CardsKleur.Harten, Rang.Heer), c(CardsKleur.Harten, Rang.Acht), c(CardsKleur.Harten, Rang.Vier),
        c(CardsKleur.Ruiten, Rang.Aas), c(CardsKleur.Ruiten, Rang.Vrouw), c(CardsKleur.Ruiten, Rang.Negen), c(CardsKleur.Ruiten, Rang.Acht), c(CardsKleur.Ruiten, Rang.Vijf),
        c(CardsKleur.Klaveren, Rang.Boer), c(CardsKleur.Klaveren, Rang.Drie),
      ];

      const context = bepaalBiedContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
        { type: BodType.Pas },
      ]);

      const reverseBod = { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, alert: true };
      const analyse = genereerBiedAnalyse(reverseBod, hand, context, 'Zuid');

      expect(analyse.herkomst.familieNaam).toContain('NBB');
      expect(analyse.uitleg ?? analyse.herkomst.beschrijving).toContain('Reverse');
    });
  });
});
