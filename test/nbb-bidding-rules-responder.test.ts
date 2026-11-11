/**
 * Test suite for Session 98 — Integratie van NBB Biedregels (Herbieding van de Antwoordende Hand)
 * Conform NBB Biedermeijer Groen 2: Het tweede bijbod van de antwoordende hand
 * en WBF Laws of Duplicate Bridge 2017: Law 18E (Rank of the Denominations) & Law 40B.
 *
 * Bevat tests voor:
 * 1. Voorkeur en Valse Voorkeur (met doubleton) na twee kleuren van opener.
 * 2. Inviterende (10-11 HCP) vs Manchespecifieke (12+ HCP) biedingen.
 * 3. De Vierde Kleur conventie als temporiserend/rondeforcing bod.
 * 4. Reacties na 1SA-herbieding van opener (pas, herhaling, nieuwe lagere kleur).
 * 5. Reacties na een Reversebod van opener (rondeforcing, minimum vs manche).
 * 6. Reacties op een Trialbod van opener (afwijzen 3H vs accepteren 4H).
 * 7. Educatieve component en toelichting in genereerBiedAnalyse.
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

describe('Sessie 98 — NBB Biedregels (Herbieding van de Antwoordende Hand)', () => {
  describe('1) Voorkeur en Valse Voorkeur na 2e kleur van opener', () => {
    it('a) Valse voorkeur: Antwoorder met minimum (6-9 HCP) en doubleton in openers 1e kleur kiest 2-niveau van 1e kleur', () => {
      // Veiling: 1♥ - Pas - 1♠ - Pas - 2♣ - Pas - ?
      // Responder hand: ♠K8754 ♥84 ♦J65 ♣982 (6 HCP, 5 Schoppen, 2 Harten, 3 Klaveren, 3 Ruiten)
      // Fit in ♣ is er niet (3-kaart tegen 4-kaart), ♠ herhalen vereist 6-kaart.
      // Juiste NBB Groen 2 bod: 2♥ (Valse Voorkeur met doubleton).
      const hand = [
        c(CardsKleur.Schoppen, Rang.Heer), c(CardsKleur.Schoppen, Rang.Acht), c(CardsKleur.Schoppen, Rang.Zeven), c(CardsKleur.Schoppen, Rang.Vijf), c(CardsKleur.Schoppen, Rang.Vier),
        c(CardsKleur.Harten, Rang.Acht), c(CardsKleur.Harten, Rang.Vier),
        c(CardsKleur.Ruiten, Rang.Boer), c(CardsKleur.Ruiten, Rang.Zes), c(CardsKleur.Ruiten, Rang.Vijf),
        c(CardsKleur.Klaveren, Rang.Negen), c(CardsKleur.Klaveren, Rang.Acht), c(CardsKleur.Klaveren, Rang.Twee),
      ];

      const context = bepaalBiedContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },   // Opener (Zuid)
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen }, // Responder (Noord, 1e beurt)
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren }, // Opener (Zuid, herbieding 2e kleur)
        { type: BodType.Pas },
      ]);

      const bod = kiesBieding(hand, context);
      expect(bod.type).toBe(BodType.Bod);
      expect(bod.niveau).toBe(2);
      expect(bod.kleur).toBe(BiedKleur.Harten);
      expect(bod.uitleg).toContain('voorkeur');
    });

    it('b) Echte voorkeur: Antwoorder met minimum (6-9 HCP) en 3-kaart steun geeft voorkeur aan 1e kleur', () => {
      // Veiling: 1♥ - Pas - 1♠ - Pas - 2♣ - Pas - ?
      // Responder hand: ♠Q8754 ♥984 ♦65 ♣J82 (6 HCP, 5 Schoppen, 3 Harten fit, 3 Klaveren)
      const hand = [
        c(CardsKleur.Schoppen, Rang.Vrouw), c(CardsKleur.Schoppen, Rang.Acht), c(CardsKleur.Schoppen, Rang.Zeven), c(CardsKleur.Schoppen, Rang.Vijf), c(CardsKleur.Schoppen, Rang.Vier),
        c(CardsKleur.Harten, Rang.Negen), c(CardsKleur.Harten, Rang.Acht), c(CardsKleur.Harten, Rang.Vier),
        c(CardsKleur.Ruiten, Rang.Zes), c(CardsKleur.Ruiten, Rang.Vijf),
        c(CardsKleur.Klaveren, Rang.Boer), c(CardsKleur.Klaveren, Rang.Acht), c(CardsKleur.Klaveren, Rang.Twee),
      ];

      const context = bepaalBiedContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren },
        { type: BodType.Pas },
      ]);

      const bod = kiesBieding(hand, context);
      expect(bod.type).toBe(BodType.Bod);
      expect(bod.niveau).toBe(2);
      expect(bod.kleur).toBe(BiedKleur.Harten);
    });

    it('c) Pas op 2e kleur: Antwoorder met minimum (6-9 HCP) en 4-kaart fit in openers 2e kleur past', () => {
      // Veiling: 1♥ - Pas - 1♠ - Pas - 2♣ - Pas - ?
      // Responder hand: ♠J8754 ♥4 ♦J65 ♣K872 (7 HCP, 1 Harten, 4 Klaveren fit)
      const hand = [
        c(CardsKleur.Schoppen, Rang.Boer), c(CardsKleur.Schoppen, Rang.Acht), c(CardsKleur.Schoppen, Rang.Zeven), c(CardsKleur.Schoppen, Rang.Vijf), c(CardsKleur.Schoppen, Rang.Vier),
        c(CardsKleur.Harten, Rang.Vier),
        c(CardsKleur.Ruiten, Rang.Boer), c(CardsKleur.Ruiten, Rang.Zes), c(CardsKleur.Ruiten, Rang.Vijf),
        c(CardsKleur.Klaveren, Rang.Heer), c(CardsKleur.Klaveren, Rang.Acht), c(CardsKleur.Klaveren, Rang.Zeven), c(CardsKleur.Klaveren, Rang.Twee),
      ];

      const context = bepaalBiedContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren },
        { type: BodType.Pas },
      ]);

      const bod = kiesBieding(hand, context);
      expect(bod.type).toBe(BodType.Pas);
    });
  });

  describe('2) Inviterende (10-11 HCP) en Manchespecifieke Biedingen', () => {
    it('a) Antwoorder met 10-11 HCP en dekking in ongeboden kleuren inviteert met 2SA', () => {
      // Veiling: 1♥ - Pas - 1♠ - Pas - 2♣ - Pas - ?
      // Responder hand: ♠KJ85 ♥84 ♦KJ52 ♣Q32 (11 HCP, Ruiten gestopt)
      const hand = [
        c(CardsKleur.Schoppen, Rang.Heer), c(CardsKleur.Schoppen, Rang.Boer), c(CardsKleur.Schoppen, Rang.Acht), c(CardsKleur.Schoppen, Rang.Vijf),
        c(CardsKleur.Harten, Rang.Acht), c(CardsKleur.Harten, Rang.Vier),
        c(CardsKleur.Ruiten, Rang.Heer), c(CardsKleur.Ruiten, Rang.Boer), c(CardsKleur.Ruiten, Rang.Vijf), c(CardsKleur.Ruiten, Rang.Twee),
        c(CardsKleur.Klaveren, Rang.Vrouw), c(CardsKleur.Klaveren, Rang.Drie), c(CardsKleur.Klaveren, Rang.Twee),
      ];

      const context = bepaalBiedContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren },
        { type: BodType.Pas },
      ]);

      const bod = kiesBieding(hand, context);
      expect(bod.type).toBe(BodType.Bod);
      expect(bod.niveau).toBe(2);
      expect(bod.kleur).toBe(BiedKleur.SansAtout);
    });

    it('b) Antwoorder met 10-11 HCP en 3-kaart fit in openers 1e kleur springt naar 3-niveau (invitatie)', () => {
      // Veiling: 1♥ - Pas - 1♠ - Pas - 2♣ - Pas - ?
      // Responder hand: ♠K8754 ♥K84 ♦A65 ♣32 (10 HCP, 3 Harten fit)
      const hand = [
        c(CardsKleur.Schoppen, Rang.Heer), c(CardsKleur.Schoppen, Rang.Acht), c(CardsKleur.Schoppen, Rang.Zeven), c(CardsKleur.Schoppen, Rang.Vijf), c(CardsKleur.Schoppen, Rang.Vier),
        c(CardsKleur.Harten, Rang.Heer), c(CardsKleur.Harten, Rang.Acht), c(CardsKleur.Harten, Rang.Vier),
        c(CardsKleur.Ruiten, Rang.Aas), c(CardsKleur.Ruiten, Rang.Zes), c(CardsKleur.Ruiten, Rang.Vijf),
        c(CardsKleur.Klaveren, Rang.Drie), c(CardsKleur.Klaveren, Rang.Twee),
      ];

      const context = bepaalBiedContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren },
        { type: BodType.Pas },
      ]);

      const bod = kiesBieding(hand, context);
      expect(bod.type).toBe(BodType.Bod);
      expect(bod.niveau).toBe(3);
      expect(bod.kleur).toBe(BiedKleur.Harten);
    });

    it('c) Antwoorder met 12-15 HCP en fit biedt direct de manche 4♥', () => {
      // Veiling: 1♥ - Pas - 1♠ - Pas - 2♣ - Pas - ?
      // Responder hand: ♠AJ854 ♥K84 ♦A65 ♣32 (13 HCP, 3 Harten fit)
      const hand = [
        c(CardsKleur.Schoppen, Rang.Aas), c(CardsKleur.Schoppen, Rang.Boer), c(CardsKleur.Schoppen, Rang.Acht), c(CardsKleur.Schoppen, Rang.Vijf), c(CardsKleur.Schoppen, Rang.Vier),
        c(CardsKleur.Harten, Rang.Heer), c(CardsKleur.Harten, Rang.Acht), c(CardsKleur.Harten, Rang.Vier),
        c(CardsKleur.Ruiten, Rang.Aas), c(CardsKleur.Ruiten, Rang.Zes), c(CardsKleur.Ruiten, Rang.Vijf),
        c(CardsKleur.Klaveren, Rang.Drie), c(CardsKleur.Klaveren, Rang.Twee),
      ];

      const context = bepaalBiedContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren },
        { type: BodType.Pas },
      ]);

      const bod = kiesBieding(hand, context);
      expect(bod.type).toBe(BodType.Bod);
      expect(bod.niveau).toBe(4);
      expect(bod.kleur).toBe(BiedKleur.Harten);
    });
  });

  describe('3) De Vierde Kleur Conventie', () => {
    it('Antwoorder met 10+ HCP zonder SA-stopper of duidelijke fit biedt de 4e kleur als temporiserend bod', () => {
      // Veiling: 1♥ - Pas - 1♠ - Pas - 2♣ - Pas - ? (Geboden: ♥, ♠, ♣ -> 4e kleur is ♦)
      // Responder hand: ♠KQ854 ♥8 ♦964 ♣AJ2 (12 HCP, geen fit, geen Ruiten stopper voor 2SA/3SA)
      const hand = [
        c(CardsKleur.Schoppen, Rang.Heer), c(CardsKleur.Schoppen, Rang.Vrouw), c(CardsKleur.Schoppen, Rang.Acht), c(CardsKleur.Schoppen, Rang.Vijf), c(CardsKleur.Schoppen, Rang.Vier),
        c(CardsKleur.Harten, Rang.Acht),
        c(CardsKleur.Ruiten, Rang.Negen), c(CardsKleur.Ruiten, Rang.Zes), c(CardsKleur.Ruiten, Rang.Vier),
        c(CardsKleur.Klaveren, Rang.Aas), c(CardsKleur.Klaveren, Rang.Boer), c(CardsKleur.Klaveren, Rang.Twee),
      ];

      const context = bepaalBiedContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren },
        { type: BodType.Pas },
      ]);

      const bod = kiesBieding(hand, context);
      expect(bod.type).toBe(BodType.Bod);
      expect(bod.niveau).toBe(2);
      expect(bod.kleur).toBe(BiedKleur.Ruiten); // 4e kleur!
      expect(bod.alert).toBe(true);
    });
  });

  describe('4) Reacties na 1SA-herbieding van opener (12-14 HCP evenwichtig)', () => {
    it('a) Antwoorder met 6-9 HCP evenwichtig past op 1SA', () => {
      // Veiling: 1♦ - Pas - 1♠ - Pas - 1SA - Pas - ?
      // Responder hand: ♠K875 ♥J64 ♦852 ♣K92 (8 HCP, evenwichtig)
      const hand = [
        c(CardsKleur.Schoppen, Rang.Heer), c(CardsKleur.Schoppen, Rang.Acht), c(CardsKleur.Schoppen, Rang.Zeven), c(CardsKleur.Schoppen, Rang.Vijf),
        c(CardsKleur.Harten, Rang.Boer), c(CardsKleur.Harten, Rang.Zes), c(CardsKleur.Harten, Rang.Vier),
        c(CardsKleur.Ruiten, Rang.Acht), c(CardsKleur.Ruiten, Rang.Vijf), c(CardsKleur.Ruiten, Rang.Twee),
        c(CardsKleur.Klaveren, Rang.Heer), c(CardsKleur.Klaveren, Rang.Negen), c(CardsKleur.Klaveren, Rang.Twee),
      ];

      const context = bepaalBiedContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout },
        { type: BodType.Pas },
      ]);

      const bod = kiesBieding(hand, context);
      expect(bod.type).toBe(BodType.Pas);
    });

    it('b) Antwoorder met 6-9 HCP en eigen 6-kaart herbiedt eigen kleur op 2-niveau (sign-off)', () => {
      // Veiling: 1♦ - Pas - 1♠ - Pas - 1SA - Pas - ?
      // Responder hand: ♠Q98764 ♥84 ♦K52 ♣32 (6 HCP, 6-kaart Schoppen)
      const hand = [
        c(CardsKleur.Schoppen, Rang.Vrouw), c(CardsKleur.Schoppen, Rang.Negen), c(CardsKleur.Schoppen, Rang.Acht), c(CardsKleur.Schoppen, Rang.Zeven), c(CardsKleur.Schoppen, Rang.Zes), c(CardsKleur.Schoppen, Rang.Vier),
        c(CardsKleur.Harten, Rang.Acht), c(CardsKleur.Harten, Rang.Vier),
        c(CardsKleur.Ruiten, Rang.Heer), c(CardsKleur.Ruiten, Rang.Vijf), c(CardsKleur.Ruiten, Rang.Twee),
        c(CardsKleur.Klaveren, Rang.Drie), c(CardsKleur.Klaveren, Rang.Twee),
      ];

      const context = bepaalBiedContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout },
        { type: BodType.Pas },
      ]);

      const bod = kiesBieding(hand, context);
      expect(bod.type).toBe(BodType.Bod);
      expect(bod.niveau).toBe(2);
      expect(bod.kleur).toBe(BiedKleur.Schoppen);
    });

    it('c) Antwoorder met 6-9 HCP en 5-4 tweekleurenspel biedt nieuwe lagere kleur op 2-niveau (niet-forcing)', () => {
      // Veiling: 1♦ - Pas - 1♠ - Pas - 1SA - Pas - ?
      // Responder hand: ♠J9875 ♥4 ♦65 ♣K9842 (6 HCP, 5 Schoppen en 5 Klaveren -> 2♣ is lagere kleur!)
      const hand = [
        c(CardsKleur.Schoppen, Rang.Boer), c(CardsKleur.Schoppen, Rang.Negen), c(CardsKleur.Schoppen, Rang.Acht), c(CardsKleur.Schoppen, Rang.Zeven), c(CardsKleur.Schoppen, Rang.Vijf),
        c(CardsKleur.Harten, Rang.Vier),
        c(CardsKleur.Ruiten, Rang.Zes), c(CardsKleur.Ruiten, Rang.Vijf),
        c(CardsKleur.Klaveren, Rang.Heer), c(CardsKleur.Klaveren, Rang.Negen), c(CardsKleur.Klaveren, Rang.Acht), c(CardsKleur.Klaveren, Rang.Vier), c(CardsKleur.Klaveren, Rang.Twee),
      ];

      const context = bepaalBiedContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout },
        { type: BodType.Pas },
      ]);

      const bod = kiesBieding(hand, context);
      expect(bod.type).toBe(BodType.Bod);
      expect(bod.niveau).toBe(2);
      expect(bod.kleur).toBe(BiedKleur.Klaveren);
    });
  });

  describe('5) Reacties na een Reversebod van opener (16+ HCP, 1 ronde forcing)', () => {
    it('a) Antwoorder mag NOOIT passen op een reverse en biedt 3 in 1e kleur met minimum (6-7 HCP)', () => {
      // Veiling: 1♦ - Pas - 1♠ - Pas - 2♥ (Reverse!) - Pas - ?
      // Responder hand: ♠J8754 ♥6 ♦965 ♣K842 (6 HCP, minimum)
      const hand = [
        c(CardsKleur.Schoppen, Rang.Boer), c(CardsKleur.Schoppen, Rang.Acht), c(CardsKleur.Schoppen, Rang.Zeven), c(CardsKleur.Schoppen, Rang.Vijf), c(CardsKleur.Schoppen, Rang.Vier),
        c(CardsKleur.Harten, Rang.Zes),
        c(CardsKleur.Ruiten, Rang.Negen), c(CardsKleur.Ruiten, Rang.Zes), c(CardsKleur.Ruiten, Rang.Vijf),
        c(CardsKleur.Klaveren, Rang.Heer), c(CardsKleur.Klaveren, Rang.Acht), c(CardsKleur.Klaveren, Rang.Vier), c(CardsKleur.Klaveren, Rang.Twee),
      ];

      const context = bepaalBiedContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, alert: true }, // Reverse!
        { type: BodType.Pas },
      ]);

      const bod = kiesBieding(hand, context);
      expect(bod.type).toBe(BodType.Bod);
      expect(bod.niveau).toBe(3);
      expect(bod.kleur).toBe(BiedKleur.Ruiten); // Goedkoopste voorkeur naar 1e kleur
    });

    it('b) Antwoorder met 8+ HCP en 4-kaart fit in 2e kleur biedt direct de manche 4♥', () => {
      // Veiling: 1♦ - Pas - 1♠ - Pas - 2♥ (Reverse!) - Pas - ?
      // Responder hand: ♠KJ85 ♥Q984 ♦65 ♣J32 (9 HCP, 4 Harten fit!)
      const hand = [
        c(CardsKleur.Schoppen, Rang.Heer), c(CardsKleur.Schoppen, Rang.Boer), c(CardsKleur.Schoppen, Rang.Acht), c(CardsKleur.Schoppen, Rang.Vijf),
        c(CardsKleur.Harten, Rang.Heer), c(CardsKleur.Harten, Rang.Vrouw), c(CardsKleur.Harten, Rang.Acht), c(CardsKleur.Harten, Rang.Vier),
        c(CardsKleur.Ruiten, Rang.Zes), c(CardsKleur.Ruiten, Rang.Vijf),
        c(CardsKleur.Klaveren, Rang.Boer), c(CardsKleur.Klaveren, Rang.Drie), c(CardsKleur.Klaveren, Rang.Twee),
      ];

      const context = bepaalBiedContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, alert: true },
        { type: BodType.Pas },
      ]);

      const bod = kiesBieding(hand, context);
      expect(bod.type).toBe(BodType.Bod);
      expect(bod.niveau).toBe(4);
      expect(bod.kleur).toBe(BiedKleur.Harten);
    });
  });

  describe('6) Reacties op een Trialbod van opener (15-17 HCP na fit op 2-niveau)', () => {
    it('a) Antwoorder met minimum (6-7 HCP) en geen hulp in trialbod-kleur wijst af met 3♥', () => {
      // Veiling: 1♥ - Pas - 2♥ - Pas - 3♦ (Trialbod) - Pas - ?
      // Responder hand: ♠854 ♥K842 ♦753 ♣J82 (6 HCP, geen hulp in ♦)
      const hand = [
        c(CardsKleur.Schoppen, Rang.Acht), c(CardsKleur.Schoppen, Rang.Vijf), c(CardsKleur.Schoppen, Rang.Vier),
        c(CardsKleur.Harten, Rang.Heer), c(CardsKleur.Harten, Rang.Acht), c(CardsKleur.Harten, Rang.Vier), c(CardsKleur.Harten, Rang.Twee),
        c(CardsKleur.Ruiten, Rang.Zeven), c(CardsKleur.Ruiten, Rang.Vijf), c(CardsKleur.Ruiten, Rang.Drie),
        c(CardsKleur.Klaveren, Rang.Boer), c(CardsKleur.Klaveren, Rang.Acht), c(CardsKleur.Klaveren, Rang.Twee),
      ];

      const context = bepaalBiedContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Ruiten }, // Trialbod
        { type: BodType.Pas },
      ]);

      const bod = kiesBieding(hand, context);
      expect(bod.type).toBe(BodType.Bod);
      expect(bod.niveau).toBe(3);
      expect(bod.kleur).toBe(BiedKleur.Harten); // Afwijzing
    });

    it('b) Antwoorder met maximum (8-9 HCP) of duidelijke hulp accepteert trialbod met 4♥', () => {
      // Veiling: 1♥ - Pas - 2♥ - Pas - 3♦ (Trialbod) - Pas - ?
      // Responder hand: ♠854 ♥K842 ♦A53 ♣J82 (8 HCP, Aas in ♦ = maximale hulp!)
      const hand = [
        c(CardsKleur.Schoppen, Rang.Acht), c(CardsKleur.Schoppen, Rang.Vijf), c(CardsKleur.Schoppen, Rang.Vier),
        c(CardsKleur.Harten, Rang.Heer), c(CardsKleur.Harten, Rang.Acht), c(CardsKleur.Harten, Rang.Vier), c(CardsKleur.Harten, Rang.Twee),
        c(CardsKleur.Ruiten, Rang.Aas), c(CardsKleur.Ruiten, Rang.Vijf), c(CardsKleur.Ruiten, Rang.Drie),
        c(CardsKleur.Klaveren, Rang.Boer), c(CardsKleur.Klaveren, Rang.Acht), c(CardsKleur.Klaveren, Rang.Twee),
      ];

      const context = bepaalBiedContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Ruiten },
        { type: BodType.Pas },
      ]);

      const bod = kiesBieding(hand, context);
      expect(bod.type).toBe(BodType.Bod);
      expect(bod.niveau).toBe(4);
      expect(bod.kleur).toBe(BiedKleur.Harten); // Acceptatie manche
    });
  });

  describe('7) Educatieve BiedAnalyse (NBB Biedermeijer Groen 2)', () => {
    it('Genereert NBB Groen 2 educatieve toelichting voor het tweede bijbod van de antwoordende hand', () => {
      const hand = [
        c(CardsKleur.Schoppen, Rang.Heer), c(CardsKleur.Schoppen, Rang.Acht), c(CardsKleur.Schoppen, Rang.Zeven), c(CardsKleur.Schoppen, Rang.Vijf), c(CardsKleur.Schoppen, Rang.Vier),
        c(CardsKleur.Harten, Rang.Acht), c(CardsKleur.Harten, Rang.Vier),
        c(CardsKleur.Ruiten, Rang.Boer), c(CardsKleur.Ruiten, Rang.Zes), c(CardsKleur.Ruiten, Rang.Vijf),
        c(CardsKleur.Klaveren, Rang.Negen), c(CardsKleur.Klaveren, Rang.Acht), c(CardsKleur.Klaveren, Rang.Twee),
      ];

      const context = bepaalBiedContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren },
        { type: BodType.Pas },
      ]);

      const valseVoorkeurBod = { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten };
      const analyse = genereerBiedAnalyse(valseVoorkeurBod, hand, context, 'Noord');

      expect(analyse.herkomst.familieNaam).toContain('NBB');
      expect(analyse.herkomst.familieNaam).toContain('Groen 2');
      expect(analyse.uitleg ?? analyse.herkomst.beschrijving).toContain('voorkeur');
    });
  });
});
