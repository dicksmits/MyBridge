/**
 * Test suite voor Sessie 100 — Integratie van NBB Biedregels (Informatiedoublet & Volg-SA)
 * Conform NBB Biedermeijer Groen 4: Het informatiedoublet en het 1SA-volgbod
 * en WBF Laws of Duplicate Bridge 2017: Law 18B & Law 40B.
 *
 * Bevat tests voor:
 * 1. Het Informatiedoublet:
 *    a) Plaatsen van informatiedoublet met openingskracht (13+ punten), kortheid in openingskleur en tolerantie voor ongeboden kleuren.
 *    b) Geen doublet zonder kortheid in de openingskleur (bv. 4-kaart in openingskleur).
 *    c) Geen doublet met een goede eigen 5+-kaart (dan natuurlijk volgbod).
 * 2. Antwoorden van de partner op het informatiedoublet (Advancer):
 *    a) Zwak (0-7 punten): verplicht antwoorden op laagste legale niveau in beste ongeboden kleur.
 *    b) Inviterend (8-11 punten): sprongbod in beste ongeboden kleur.
 *    c) Evenwichtig met stop (6-9 punten): 1SA.
 *    d) Evenwichtig met stop (10-12 punten): 2SA.
 *    e) Cuebod (11+ / 12+ punten, mancheforcing / sterk vraagbod).
 * 3. Het 1SA-volgbod:
 *    a) 15-17 HCP, evenwichtig, met stop in de geopende kleur van tegenpartij.
 *    b) Geen 1SA-volgbod zonder dekking / stop in de geopende kleur.
 * 4. Reacties op het 1SA-volgbod:
 *    a) Cuebod als Stayman na 1SA-volgbod (bv. 2♥ na 1♥ - 1SA).
 *    b) 2SA invitatie na 1SA-volgbod.
 * 5. Educatieve component en toelichting in genereerBiedAnalyse (NBB Biedermeijer Groen 4).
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

describe('Sessie 100 — NBB Biedregels (Informatiedoublet & Volg-SA)', () => {
  describe('1) Het Informatiedoublet plaatsen', () => {
    it('a) Plaatst een informatiedoublet met 13+ punten, kortheid in tegenstanders kleur en tolerantie', () => {
      // Veiling: 1♥ - ?
      // Hand: ♠KJ84 ♥6 ♦AQ82 ♣KJ94 (14 HCP, singleton ♥, 4-4-4-1 verdeling met tolerantie voor ♠, ♦, ♣)
      const hand = [
        c(CardsKleur.Schoppen, Rang.Heer), c(CardsKleur.Schoppen, Rang.Boer), c(CardsKleur.Schoppen, Rang.Acht), c(CardsKleur.Schoppen, Rang.Vier),
        c(CardsKleur.Harten, Rang.Zes),
        c(CardsKleur.Ruiten, Rang.Aas), c(CardsKleur.Ruiten, Rang.Vrouw), c(CardsKleur.Ruiten, Rang.Acht), c(CardsKleur.Ruiten, Rang.Twee),
        c(CardsKleur.Klaveren, Rang.Heer), c(CardsKleur.Klaveren, Rang.Boer), c(CardsKleur.Klaveren, Rang.Negen), c(CardsKleur.Klaveren, Rang.Vier),
      ];

      const context = bepaalBiedContext(
        [{ type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten }],
        { kwetsbaarheid: { wij: false, zij: false } }
      );

      const bod = kiesBieding(hand, context);
      expect(bod.type).toBe(BodType.Double);
      expect(bod.uitleg?.toLowerCase()).toContain('informatiedoublet');
    });

    it('b) Geen doublet zonder kortheid in de openingskleur (bv. 4-kaart in geopende kleur)', () => {
      // Veiling: 1♥ - ?
      // Hand: ♠82 ♥KJ84 ♦AQ82 ♣K94 (13 HCP, 4 harten -> geen kortheid in openingskleur)
      const hand = [
        c(CardsKleur.Schoppen, Rang.Acht), c(CardsKleur.Schoppen, Rang.Twee),
        c(CardsKleur.Harten, Rang.Heer), c(CardsKleur.Harten, Rang.Boer), c(CardsKleur.Harten, Rang.Acht), c(CardsKleur.Harten, Rang.Vier),
        c(CardsKleur.Ruiten, Rang.Aas), c(CardsKleur.Ruiten, Rang.Vrouw), c(CardsKleur.Ruiten, Rang.Acht), c(CardsKleur.Ruiten, Rang.Twee),
        c(CardsKleur.Klaveren, Rang.Heer), c(CardsKleur.Klaveren, Rang.Negen), c(CardsKleur.Klaveren, Rang.Vier),
      ];

      const context = bepaalBiedContext(
        [{ type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten }],
        { kwetsbaarheid: { wij: false, zij: false } }
      );

      const bod = kiesBieding(hand, context);
      expect(bod.type).not.toBe(BodType.Double);
      expect(bod.type).toBe(BodType.Pas);
    });

    it('c) Geen doublet met een goede eigen 5+-kaart: kiest natuurlijk volgbod', () => {
      // Veiling: 1♣ - ?
      // Hand: ♠AQJ84 ♥84 ♦KJ6 ♣842 (13 HCP, mooie 5-kaart ♠ met AQJ84)
      const hand = [
        c(CardsKleur.Schoppen, Rang.Aas), c(CardsKleur.Schoppen, Rang.Vrouw), c(CardsKleur.Schoppen, Rang.Boer), c(CardsKleur.Schoppen, Rang.Acht), c(CardsKleur.Schoppen, Rang.Vier),
        c(CardsKleur.Harten, Rang.Acht), c(CardsKleur.Harten, Rang.Vier),
        c(CardsKleur.Ruiten, Rang.Heer), c(CardsKleur.Ruiten, Rang.Boer), c(CardsKleur.Ruiten, Rang.Zes),
        c(CardsKleur.Klaveren, Rang.Acht), c(CardsKleur.Klaveren, Rang.Vier), c(CardsKleur.Klaveren, Rang.Twee),
      ];

      const context = bepaalBiedContext(
        [{ type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren }],
        { kwetsbaarheid: { wij: false, zij: false } }
      );

      const bod = kiesBieding(hand, context);
      expect(bod.type).toBe(BodType.Bod);
      expect(bod.niveau).toBe(1);
      expect(bod.kleur).toBe(BiedKleur.Schoppen);
    });
  });

  describe('2) Antwoorden van partner op het informatiedoublet (Advancer)', () => {
    it('a) Zwak (0-7 punten): verplicht antwoorden op laagste niveau in beste ongeboden kleur (geen pas)', () => {
      // Veiling: 1♥ - Double - Pas - ?
      // Hand: ♠9754 ♥84 ♦J652 ♣842 (1 HCP, 4 ♠)
      // Partner heeft gedoubleerd -> NIET passen, maar 1♠ bieden!
      const hand = [
        c(CardsKleur.Schoppen, Rang.Negen), c(CardsKleur.Schoppen, Rang.Zeven), c(CardsKleur.Schoppen, Rang.Vijf), c(CardsKleur.Schoppen, Rang.Vier),
        c(CardsKleur.Harten, Rang.Acht), c(CardsKleur.Harten, Rang.Vier),
        c(CardsKleur.Ruiten, Rang.Boer), c(CardsKleur.Ruiten, Rang.Zes), c(CardsKleur.Ruiten, Rang.Vijf), c(CardsKleur.Ruiten, Rang.Twee),
        c(CardsKleur.Klaveren, Rang.Acht), c(CardsKleur.Klaveren, Rang.Vier), c(CardsKleur.Klaveren, Rang.Twee),
      ];

      const context = bepaalBiedContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
        { type: BodType.Double },
        { type: BodType.Pas },
      ]);

      const bod = kiesBieding(hand, context);
      expect(bod.type).toBe(BodType.Bod);
      expect(bod.niveau).toBe(1);
      expect(bod.kleur).toBe(BiedKleur.Schoppen);
    });

    it('b) Inviterend (8-11 punten): sprongbod in beste ongeboden kleur', () => {
      // Veiling: 1♥ - Double - Pas - ?
      // Hand: ♠KJ85 ♥84 ♦Q652 ♣Q42 (8 HCP: ♠KJ=4, ♦Q=2, ♣Q=2, 4 ♠)
      // Bod: 2♠ (sprongbod, inviterend)
      const hand = [
        c(CardsKleur.Schoppen, Rang.Heer), c(CardsKleur.Schoppen, Rang.Boer), c(CardsKleur.Schoppen, Rang.Acht), c(CardsKleur.Schoppen, Rang.Vijf),
        c(CardsKleur.Harten, Rang.Acht), c(CardsKleur.Harten, Rang.Vier),
        c(CardsKleur.Ruiten, Rang.Vrouw), c(CardsKleur.Ruiten, Rang.Zes), c(CardsKleur.Ruiten, Rang.Vijf), c(CardsKleur.Ruiten, Rang.Twee),
        c(CardsKleur.Klaveren, Rang.Vrouw), c(CardsKleur.Klaveren, Rang.Vier), c(CardsKleur.Klaveren, Rang.Twee),
      ];

      const context = bepaalBiedContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
        { type: BodType.Double },
        { type: BodType.Pas },
      ]);

      const bod = kiesBieding(hand, context);
      expect(bod.type).toBe(BodType.Bod);
      expect(bod.niveau).toBe(2);
      expect(bod.kleur).toBe(BiedKleur.Schoppen);
      expect(bod.uitleg?.toLowerCase()).toContain('inviterend');
    });

    it('c) Evenwichtig met stop (6-9 punten): 1SA', () => {
      // Veiling: 1♠ - Double - Pas - ?
      // Hand: ♠KJ5 ♥864 ♦Q852 ♣842 (7 HCP, ♠ stop met KJ5, geen 4-kaart hoog)
      // Bod: 1SA
      const hand = [
        c(CardsKleur.Schoppen, Rang.Heer), c(CardsKleur.Schoppen, Rang.Boer), c(CardsKleur.Schoppen, Rang.Vijf),
        c(CardsKleur.Harten, Rang.Acht), c(CardsKleur.Harten, Rang.Zes), c(CardsKleur.Harten, Rang.Vier),
        c(CardsKleur.Ruiten, Rang.Vrouw), c(CardsKleur.Ruiten, Rang.Acht), c(CardsKleur.Ruiten, Rang.Vijf), c(CardsKleur.Ruiten, Rang.Twee),
        c(CardsKleur.Klaveren, Rang.Acht), c(CardsKleur.Klaveren, Rang.Vier), c(CardsKleur.Klaveren, Rang.Twee),
      ];

      const context = bepaalBiedContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
        { type: BodType.Double },
        { type: BodType.Pas },
      ]);

      const bod = kiesBieding(hand, context);
      expect(bod.type).toBe(BodType.Bod);
      expect(bod.niveau).toBe(1);
      expect(bod.kleur).toBe(BiedKleur.SansAtout);
    });

    it('d) Evenwichtig met stop (10-12 punten): 2SA', () => {
      // Veiling: 1♠ - Double - Pas - ?
      // Hand: ♠AQ5 ♥864 ♦KJ52 ♣942 (11 HCP, ♠ stop met AQ5)
      // Bod: 2SA
      const hand = [
        c(CardsKleur.Schoppen, Rang.Aas), c(CardsKleur.Schoppen, Rang.Vrouw), c(CardsKleur.Schoppen, Rang.Vijf),
        c(CardsKleur.Harten, Rang.Acht), c(CardsKleur.Harten, Rang.Zes), c(CardsKleur.Harten, Rang.Vier),
        c(CardsKleur.Ruiten, Rang.Heer), c(CardsKleur.Ruiten, Rang.Boer), c(CardsKleur.Ruiten, Rang.Vijf), c(CardsKleur.Ruiten, Rang.Twee),
        c(CardsKleur.Klaveren, Rang.Negen), c(CardsKleur.Klaveren, Rang.Vier), c(CardsKleur.Klaveren, Rang.Twee),
      ];

      const context = bepaalBiedContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
        { type: BodType.Double },
        { type: BodType.Pas },
      ]);

      const bod = kiesBieding(hand, context);
      expect(bod.type).toBe(BodType.Bod);
      expect(bod.niveau).toBe(2);
      expect(bod.kleur).toBe(BiedKleur.SansAtout);
    });

    it('e) Cuebod in de openingskleur van tegenpartij (11+ / 12+ punten, mancheforcing / sterk vraagbod)', () => {
      // Veiling: 1♥ - Double - Pas - ?
      // Hand: ♠AQ84 ♥95 ♦AK82 ♣A94 (17 HCP, manchekracht)
      // Bod: 2♥ (cuebod in de openingskleur van de tegenpartij)
      const hand = [
        c(CardsKleur.Schoppen, Rang.Aas), c(CardsKleur.Schoppen, Rang.Vrouw), c(CardsKleur.Schoppen, Rang.Acht), c(CardsKleur.Schoppen, Rang.Vier),
        c(CardsKleur.Harten, Rang.Negen), c(CardsKleur.Harten, Rang.Vijf),
        c(CardsKleur.Ruiten, Rang.Aas), c(CardsKleur.Ruiten, Rang.Heer), c(CardsKleur.Ruiten, Rang.Acht), c(CardsKleur.Ruiten, Rang.Twee),
        c(CardsKleur.Klaveren, Rang.Aas), c(CardsKleur.Klaveren, Rang.Negen), c(CardsKleur.Klaveren, Rang.Vier),
      ];

      const context = bepaalBiedContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
        { type: BodType.Double },
        { type: BodType.Pas },
      ]);

      const bod = kiesBieding(hand, context);
      expect(bod.type).toBe(BodType.Bod);
      expect(bod.niveau).toBe(2);
      expect(bod.kleur).toBe(BiedKleur.Harten);
      expect(bod.uitleg?.toLowerCase()).toContain('cuebod');
    });
  });

  describe('3) Het 1SA-volgbod', () => {
    it('a) Plaatst een 1SA-volgbod met 15-17 HCP, evenwichtige hand en dekking (stop)', () => {
      // Veiling: 1♥ - ?
      // Hand: ♠AQ4 ♥KJ5 ♦A862 ♣Q84 (16 HCP, evenwichtig 4-3-4-2, stop in ♥ met KJ5)
      // Bod: 1SA
      const hand = [
        c(CardsKleur.Schoppen, Rang.Aas), c(CardsKleur.Schoppen, Rang.Vrouw), c(CardsKleur.Schoppen, Rang.Vier),
        c(CardsKleur.Harten, Rang.Heer), c(CardsKleur.Harten, Rang.Boer), c(CardsKleur.Harten, Rang.Vijf),
        c(CardsKleur.Ruiten, Rang.Aas), c(CardsKleur.Ruiten, Rang.Acht), c(CardsKleur.Ruiten, Rang.Zes), c(CardsKleur.Ruiten, Rang.Twee),
        c(CardsKleur.Klaveren, Rang.Vrouw), c(CardsKleur.Klaveren, Rang.Acht), c(CardsKleur.Klaveren, Rang.Vier),
      ];

      const context = bepaalBiedContext(
        [{ type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten }],
        { kwetsbaarheid: { wij: false, zij: false } }
      );

      const bod = kiesBieding(hand, context);
      expect(bod.type).toBe(BodType.Bod);
      expect(bod.niveau).toBe(1);
      expect(bod.kleur).toBe(BiedKleur.SansAtout);
      expect(bod.uitleg?.toLowerCase()).toContain('1sa-volgbod');
    });

    it('b) Geen 1SA-volgbod zonder dekking / stop in de geopende kleur', () => {
      // Veiling: 1♥ - ?
      // Hand: ♠AQ4 ♥865 ♦AK82 ♣KJ4 (16 HCP, evenwichtig, maar GEEN ♥ stop)
      // Mag geen 1SA bieden!
      const hand = [
        c(CardsKleur.Schoppen, Rang.Aas), c(CardsKleur.Schoppen, Rang.Vrouw), c(CardsKleur.Schoppen, Rang.Vier),
        c(CardsKleur.Harten, Rang.Acht), c(CardsKleur.Harten, Rang.Zes), c(CardsKleur.Harten, Rang.Vijf),
        c(CardsKleur.Ruiten, Rang.Aas), c(CardsKleur.Ruiten, Rang.Heer), c(CardsKleur.Ruiten, Rang.Acht), c(CardsKleur.Ruiten, Rang.Twee),
        c(CardsKleur.Klaveren, Rang.Heer), c(CardsKleur.Klaveren, Rang.Boer), c(CardsKleur.Klaveren, Rang.Vier),
      ];

      const context = bepaalBiedContext(
        [{ type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten }],
        { kwetsbaarheid: { wij: false, zij: false } }
      );

      const bod = kiesBieding(hand, context);
      expect(bod.kleur).not.toBe(BiedKleur.SansAtout);
    });
  });

  describe('4) Reacties op het 1SA-volgbod', () => {
    it('a) Cuebod fungeert als Stayman na een 1SA-volgbod', () => {
      // Veiling: 1♥ - 1SA - Pas - ?
      // Partner bood 1SA na vijandelijke 1♥ opening.
      // Advancer hand: ♠KJ84 ♥84 ♦Q852 ♣Q42 (8 HCP: ♠KJ=4, ♦Q=2, ♣Q=2, 4-kaart ♠)
      // Bod: 2♥ (cuebod = Stayman vraagbod)
      const hand = [
        c(CardsKleur.Schoppen, Rang.Heer), c(CardsKleur.Schoppen, Rang.Boer), c(CardsKleur.Schoppen, Rang.Acht), c(CardsKleur.Schoppen, Rang.Vier),
        c(CardsKleur.Harten, Rang.Acht), c(CardsKleur.Harten, Rang.Vier),
        c(CardsKleur.Ruiten, Rang.Vrouw), c(CardsKleur.Ruiten, Rang.Acht), c(CardsKleur.Ruiten, Rang.Vijf), c(CardsKleur.Ruiten, Rang.Twee),
        c(CardsKleur.Klaveren, Rang.Vrouw), c(CardsKleur.Klaveren, Rang.Vier), c(CardsKleur.Klaveren, Rang.Twee),
      ];

      const context = bepaalBiedContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout },
        { type: BodType.Pas },
      ]);

      const bod = kiesBieding(hand, context);
      expect(bod.type).toBe(BodType.Bod);
      expect(bod.niveau).toBe(2);
      expect(bod.kleur).toBe(BiedKleur.Harten);
      expect(bod.uitleg?.toLowerCase()).toContain('stayman');
    });

    it('b) 2SA invitatie na een 1SA-volgbod met 8-9 HCP', () => {
      // Veiling: 1♥ - 1SA - Pas - ?
      // Advancer hand: ♠Q4 ♥842 ♦KJ52 ♣Q842 (8 HCP: ♠Q=2, ♦KJ=4, ♣Q=2, evenwichtig)
      // Bod: 2SA (inviterend voor 3SA)
      const hand = [
        c(CardsKleur.Schoppen, Rang.Vrouw), c(CardsKleur.Schoppen, Rang.Vier),
        c(CardsKleur.Harten, Rang.Acht), c(CardsKleur.Harten, Rang.Vier), c(CardsKleur.Harten, Rang.Twee),
        c(CardsKleur.Ruiten, Rang.Heer), c(CardsKleur.Ruiten, Rang.Boer), c(CardsKleur.Ruiten, Rang.Vijf), c(CardsKleur.Ruiten, Rang.Twee),
        c(CardsKleur.Klaveren, Rang.Vrouw), c(CardsKleur.Klaveren, Rang.Acht), c(CardsKleur.Klaveren, Rang.Vier), c(CardsKleur.Klaveren, Rang.Twee),
      ];

      const context = bepaalBiedContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout },
        { type: BodType.Pas },
      ]);

      const bod = kiesBieding(hand, context);
      expect(bod.type).toBe(BodType.Bod);
      expect(bod.niveau).toBe(2);
      expect(bod.kleur).toBe(BiedKleur.SansAtout);
    });
  });

  describe('5) Educatieve Biedanalyse (NBB Biedermeijer Groen 4)', () => {
    it('genereerBiedAnalyse classificeert informatiedoublet als NBB Biedermeijer Groen 4', () => {
      const hand = [
        c(CardsKleur.Schoppen, Rang.Heer), c(CardsKleur.Schoppen, Rang.Boer), c(CardsKleur.Schoppen, Rang.Acht), c(CardsKleur.Schoppen, Rang.Vier),
        c(CardsKleur.Harten, Rang.Zes),
        c(CardsKleur.Ruiten, Rang.Aas), c(CardsKleur.Ruiten, Rang.Vrouw), c(CardsKleur.Ruiten, Rang.Acht), c(CardsKleur.Ruiten, Rang.Twee),
        c(CardsKleur.Klaveren, Rang.Heer), c(CardsKleur.Klaveren, Rang.Boer), c(CardsKleur.Klaveren, Rang.Negen), c(CardsKleur.Klaveren, Rang.Vier),
      ];

      const context = bepaalBiedContext(
        [{ type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten }],
        { kwetsbaarheid: { wij: false, zij: false } }
      );

      const dblBod = {
        type: BodType.Double,
        uitleg: 'Informatiedoublet (13+ punten, openingskracht, kort in harten, tolerantie)',
      };

      const analyse = genereerBiedAnalyse(dblBod, hand, context, 'Noord');
      expect(analyse.herkomst.familieNaam).toBe('NBB Biedermeijer Groen 4');
      expect((analyse.uitleg ?? analyse.herkomst.beschrijving)?.toLowerCase()).toContain('informatiedoublet');
    });

    it('genereerBiedAnalyse classificeert 1SA-volgbod als NBB Biedermeijer Groen 4', () => {
      const hand = [
        c(CardsKleur.Schoppen, Rang.Aas), c(CardsKleur.Schoppen, Rang.Vrouw), c(CardsKleur.Schoppen, Rang.Vier),
        c(CardsKleur.Harten, Rang.Heer), c(CardsKleur.Harten, Rang.Boer), c(CardsKleur.Harten, Rang.Vijf),
        c(CardsKleur.Ruiten, Rang.Aas), c(CardsKleur.Ruiten, Rang.Acht), c(CardsKleur.Ruiten, Rang.Zes), c(CardsKleur.Ruiten, Rang.Twee),
        c(CardsKleur.Klaveren, Rang.Vrouw), c(CardsKleur.Klaveren, Rang.Acht), c(CardsKleur.Klaveren, Rang.Vier),
      ];

      const context = bepaalBiedContext(
        [{ type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten }],
        { kwetsbaarheid: { wij: false, zij: false } }
      );

      const saBod = {
        type: BodType.Bod,
        niveau: 1,
        kleur: BiedKleur.SansAtout,
        uitleg: '1SA-volgbod (15-17 HCP, evenwichtig, met stop in de geopende kleur)',
      };

      const analyse = genereerBiedAnalyse(saBod, hand, context, 'Noord');
      expect(analyse.herkomst.familieNaam).toBe('NBB Biedermeijer Groen 4');
      expect((analyse.uitleg ?? analyse.herkomst.beschrijving)?.toLowerCase()).toContain('1sa-volgbod');
    });
  });
});
