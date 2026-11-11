/**
 * Test suite voor Sessie 99 — Integratie van NBB Biedregels (Volgbiedingen en Antwoorden)
 * Conform NBB Biedermeijer Groen 3 (Volgbiedingen)
 * en WBF Laws of Duplicate Bridge 2017: Law 18A / Law 18E.
 *
 * Bevat tests voor:
 * 1. Volgbod in een kleur op 1-niveau (evaluatie speelslagenkracht & regel van twee en drie).
 * 2. Pas bij onvoldoende speelslagen (ook met 10 HCP als hand vlak is).
 * 3. Kwetsbaarheidsinvloed op regel van twee en drie (NV = 3 down safe, V = 2 down safe).
 * 4. Volgbod in een kleur op 2-niveau (speelslagenkracht en 5+ kaart).
 * 5. Sprongvolgbod (Intermediate: 12-15 HCP en goede 6-kaart).
 * 6. Antwoorden op volgbod:
 *    a) Steun op 2-niveau (6-9 steunpunten met 3+ fit).
 *    b) Inviterende steun op 3-niveau (10-11 punten met 3+ fit).
 *    c) Manche steun op 4-niveau (12+ punten met 3+ fit).
 *    d) 1SA / 2SA antwoord met stopper in openingskleur van tegenpartij.
 *    e) Nieuwe kleur (constructief 8-11 HCP, niet-forcing).
 *    f) Cuebid in kleur van tegenpartij (mancheforcing / sterke vraag).
 * 7. Educatieve component en toelichting in genereerBiedAnalyse (NBB Biedermeijer Groen 3).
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

describe('Sessie 99 — NBB Biedregels (Volgbiedingen en Antwoorden)', () => {
  describe('1) Volgbod 1-niveau en de Regel van Twee en Drie', () => {
    it('a) 1-niveau volgbod met voldoende speelslagenkracht (Niet-kwetsbaar: >= 4 speelslagen)', () => {
      // Veiling: 1♣ - ?
      // Hand: ♠AQJ84 ♥84 ♦65 ♣K82 (12 HCP, 5-kaart ♠ met AQJ84)
      // Speelslagen in ♠: A, Q, J en lengte (~4.5) + ♣K (0.5) >= 5 speelslagen.
      // Regel van 2 en 3 bij NV: 7 - 3 = 4 speelslagen nodig. Voldaan!
      const hand = [
        c(CardsKleur.Schoppen, Rang.Aas), c(CardsKleur.Schoppen, Rang.Vrouw), c(CardsKleur.Schoppen, Rang.Boer), c(CardsKleur.Schoppen, Rang.Acht), c(CardsKleur.Schoppen, Rang.Vier),
        c(CardsKleur.Harten, Rang.Acht), c(CardsKleur.Harten, Rang.Vier),
        c(CardsKleur.Ruiten, Rang.Zes), c(CardsKleur.Ruiten, Rang.Vijf),
        c(CardsKleur.Klaveren, Rang.Heer), c(CardsKleur.Klaveren, Rang.Acht), c(CardsKleur.Klaveren, Rang.Twee), c(CardsKleur.Klaveren, Rang.Drie),
      ];

      const context = bepaalBiedContext(
        [{ type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren }],
        { kwetsbaarheid: { wij: false, zij: false } }
      );

      const bod = kiesBieding(hand, context);
      expect(bod.type).toBe(BodType.Bod);
      expect(bod.niveau).toBe(1);
      expect(bod.kleur).toBe(BiedKleur.Schoppen);
      expect(bod.uitleg?.toLowerCase()).toContain('volgbod');
    });

    it('b) Pas wanneer hand niet voldoet aan de regel van twee en drie ondanks 10 HCP (geen speelslagen)', () => {
      // Veiling: 1♣ - ?
      // Hand: ♠97642 ♥K54 ♦Q82 ♣K6 (10 HCP, 5-kaart ♠ zonder tophonneurs, vlakke spreiding)
      // Speelslagen: ♠97642 (0 slagen) + ♥K (0.5) + ♦Q (0) + ♣K (0.5) = 1.0 speelslag.
      // Zelfs NV heeft men 4 speelslagen nodig. Mag NIET volgen!
      const hand = [
        c(CardsKleur.Schoppen, Rang.Negen), c(CardsKleur.Schoppen, Rang.Zeven), c(CardsKleur.Schoppen, Rang.Zes), c(CardsKleur.Schoppen, Rang.Vier), c(CardsKleur.Schoppen, Rang.Twee),
        c(CardsKleur.Harten, Rang.Heer), c(CardsKleur.Harten, Rang.Vijf), c(CardsKleur.Harten, Rang.Vier),
        c(CardsKleur.Ruiten, Rang.Vrouw), c(CardsKleur.Ruiten, Rang.Acht), c(CardsKleur.Ruiten, Rang.Twee),
        c(CardsKleur.Klaveren, Rang.Heer), c(CardsKleur.Klaveren, Rang.Zes),
      ];

      const context = bepaalBiedContext(
        [{ type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren }],
        { kwetsbaarheid: { wij: false, zij: false } }
      );

      const bod = kiesBieding(hand, context);
      expect(bod.type).toBe(BodType.Pas);
    });

    it('c) Kwetsbaarheid: met 4 speelslagen wel volgbod bij Niet-kwetsbaar, maar Pas bij Kwetsbaar', () => {
      // Veiling: 1♦ - ?
      // Hand: ♠KQ984 ♥A32 ♦85 ♣742 (10 HCP, 5-kaart ♠)
      // Speelslagen in ♠: KQ984 (ca 3 slagen) + ♥A (1 slag) = 4 speelslagen.
      // NV: 7 - 3 = 4 slagen nodig -> 1♠ volgbod.
      // V:  7 - 2 = 5 slagen nodig -> tekort aan speelslagen -> Pas.
      const hand = [
        c(CardsKleur.Schoppen, Rang.Heer), c(CardsKleur.Schoppen, Rang.Vrouw), c(CardsKleur.Schoppen, Rang.Negen), c(CardsKleur.Schoppen, Rang.Acht), c(CardsKleur.Schoppen, Rang.Vier),
        c(CardsKleur.Harten, Rang.Aas), c(CardsKleur.Harten, Rang.Drie), c(CardsKleur.Harten, Rang.Twee),
        c(CardsKleur.Ruiten, Rang.Acht), c(CardsKleur.Ruiten, Rang.Vijf),
        c(CardsKleur.Klaveren, Rang.Zeven), c(CardsKleur.Klaveren, Rang.Vier), c(CardsKleur.Klaveren, Rang.Twee),
      ];

      const contextNV = bepaalBiedContext(
        [{ type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten }],
        { kwetsbaarheid: { wij: false, zij: false } }
      );
      const bodNV = kiesBieding(hand, contextNV);
      expect(bodNV.type).toBe(BodType.Bod);
      expect(bodNV.niveau).toBe(1);
      expect(bodNV.kleur).toBe(BiedKleur.Schoppen);

      const contextV = bepaalBiedContext(
        [{ type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten }],
        { kwetsbaarheid: { wij: true, zij: false } }
      );
      const bodV = kiesBieding(hand, contextV);
      expect(bodV.type).toBe(BodType.Pas);
    });
  });

  describe('2) Volgbod op 2-niveau', () => {
    it('a) 2-niveau volgbod vereist 5 speelslagen (NV: 8 - 3 = 5)', () => {
      // Veiling: 1♠ - ?
      // Hand: ♠6 ♥AKJ852 ♦K75 ♣982 (12 HCP, 6-kaart ♥)
      // Speelslagen in ♥: AKJ852 (~5 slagen) + ♦K (0.5 slag) >= 5 speelslagen.
      const hand = [
        c(CardsKleur.Schoppen, Rang.Zes),
        c(CardsKleur.Harten, Rang.Aas), c(CardsKleur.Harten, Rang.Heer), c(CardsKleur.Harten, Rang.Boer), c(CardsKleur.Harten, Rang.Acht), c(CardsKleur.Harten, Rang.Vijf), c(CardsKleur.Harten, Rang.Twee),
        c(CardsKleur.Ruiten, Rang.Heer), c(CardsKleur.Ruiten, Rang.Zeven), c(CardsKleur.Ruiten, Rang.Vijf),
        c(CardsKleur.Klaveren, Rang.Negen), c(CardsKleur.Klaveren, Rang.Acht), c(CardsKleur.Klaveren, Rang.Twee),
      ];

      const context = bepaalBiedContext(
        [{ type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen }],
        { kwetsbaarheid: { wij: false, zij: false } }
      );

      const bod = kiesBieding(hand, context);
      expect(bod.type).toBe(BodType.Bod);
      expect(bod.niveau).toBe(2);
      expect(bod.kleur).toBe(BiedKleur.Harten);
    });
  });

  describe('3) Sprongvolgbod (Intermediate)', () => {
    it('a) Sprongvolgbod 2♠ na 1♦ opening met 12-15 HCP en goede 6-kaart', () => {
      // Veiling: 1♦ - ?
      // Hand: ♠KQJ952 ♥K4 ♦85 ♣A63 (14 HCP, goede 6-kaart ♠ met KQJ952)
      // Bod moet 2♠ zijn (sprongvolgbod).
      const hand = [
        c(CardsKleur.Schoppen, Rang.Heer), c(CardsKleur.Schoppen, Rang.Vrouw), c(CardsKleur.Schoppen, Rang.Boer), c(CardsKleur.Schoppen, Rang.Negen), c(CardsKleur.Schoppen, Rang.Vijf), c(CardsKleur.Schoppen, Rang.Twee),
        c(CardsKleur.Harten, Rang.Heer), c(CardsKleur.Harten, Rang.Vier),
        c(CardsKleur.Ruiten, Rang.Acht), c(CardsKleur.Ruiten, Rang.Vijf),
        c(CardsKleur.Klaveren, Rang.Aas), c(CardsKleur.Klaveren, Rang.Zes), c(CardsKleur.Klaveren, Rang.Drie),
      ];

      const context = bepaalBiedContext(
        [{ type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten }]
      );

      const bod = kiesBieding(hand, context);
      expect(bod.type).toBe(BodType.Bod);
      expect(bod.niveau).toBe(2);
      expect(bod.kleur).toBe(BiedKleur.Schoppen);
      expect(bod.uitleg?.toLowerCase()).toContain('sprongvolgbod');
    });
  });

  describe('4) Antwoorden op een volgbod (Advancer)', () => {
    it('a) Directe steun op 2-niveau met 6-9 steunpunten en 3+ fit', () => {
      // Veiling: 1♦ - 1♠ - Pas - ?
      // Partner heeft 1♠ gevolgd.
      // Advancer hand: ♠K74 ♥865 ♦J84 ♣Q952 (6 HCP + 3-kaart fit = 6-9 steunpunten)
      // Bod: 2♠
      const hand = [
        c(CardsKleur.Schoppen, Rang.Heer), c(CardsKleur.Schoppen, Rang.Zeven), c(CardsKleur.Schoppen, Rang.Vier),
        c(CardsKleur.Harten, Rang.Acht), c(CardsKleur.Harten, Rang.Zes), c(CardsKleur.Harten, Rang.Vijf),
        c(CardsKleur.Ruiten, Rang.Boer), c(CardsKleur.Ruiten, Rang.Acht), c(CardsKleur.Ruiten, Rang.Vier),
        c(CardsKleur.Klaveren, Rang.Vrouw), c(CardsKleur.Klaveren, Rang.Negen), c(CardsKleur.Klaveren, Rang.Vijf), c(CardsKleur.Klaveren, Rang.Twee),
      ];

      const context = bepaalBiedContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
        { type: BodType.Pas },
      ]);

      const bod = kiesBieding(hand, context);
      expect(bod.type).toBe(BodType.Bod);
      expect(bod.niveau).toBe(2);
      expect(bod.kleur).toBe(BiedKleur.Schoppen);
      expect(bod.uitleg?.toLowerCase()).toContain('steun');
    });

    it('b) Inviterende steun op 3-niveau met 10-11 punten en 3+ fit', () => {
      // Veiling: 1♦ - 1♠ - Pas - ?
      // Advancer hand: ♠K84 ♥A65 ♦J84 ♣Q952 (10 HCP + fit)
      // Bod: 3♠ (invitatie)
      const hand = [
        c(CardsKleur.Schoppen, Rang.Heer), c(CardsKleur.Schoppen, Rang.Acht), c(CardsKleur.Schoppen, Rang.Vier),
        c(CardsKleur.Harten, Rang.Aas), c(CardsKleur.Harten, Rang.Zes), c(CardsKleur.Harten, Rang.Vijf),
        c(CardsKleur.Ruiten, Rang.Boer), c(CardsKleur.Ruiten, Rang.Acht), c(CardsKleur.Ruiten, Rang.Vier),
        c(CardsKleur.Klaveren, Rang.Vrouw), c(CardsKleur.Klaveren, Rang.Negen), c(CardsKleur.Klaveren, Rang.Vijf), c(CardsKleur.Klaveren, Rang.Twee),
      ];

      const context = bepaalBiedContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
        { type: BodType.Pas },
      ]);

      const bod = kiesBieding(hand, context);
      expect(bod.type).toBe(BodType.Bod);
      expect(bod.niveau).toBe(3);
      expect(bod.kleur).toBe(BiedKleur.Schoppen);
    });

    it('c) Manche steun op 4-niveau met 12+ punten en fit', () => {
      // Veiling: 1♦ - 1♠ - Pas - ?
      // Advancer hand: ♠KJ4 ♥AK5 ♦864 ♣Q952 (13 HCP + fit)
      // Bod: 4♠
      const hand = [
        c(CardsKleur.Schoppen, Rang.Heer), c(CardsKleur.Schoppen, Rang.Boer), c(CardsKleur.Schoppen, Rang.Vier),
        c(CardsKleur.Harten, Rang.Aas), c(CardsKleur.Harten, Rang.Heer), c(CardsKleur.Harten, Rang.Vijf),
        c(CardsKleur.Ruiten, Rang.Acht), c(CardsKleur.Ruiten, Rang.Zes), c(CardsKleur.Ruiten, Rang.Vier),
        c(CardsKleur.Klaveren, Rang.Vrouw), c(CardsKleur.Klaveren, Rang.Negen), c(CardsKleur.Klaveren, Rang.Vijf), c(CardsKleur.Klaveren, Rang.Twee),
      ];

      const context = bepaalBiedContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
        { type: BodType.Pas },
      ]);

      const bod = kiesBieding(hand, context);
      expect(bod.type).toBe(BodType.Bod);
      expect(bod.niveau).toBe(4);
      expect(bod.kleur).toBe(BiedKleur.Schoppen);
    });

    it('d) 1SA antwoord met 8-11 HCP en dekking/stop in de geopende kleur van tegenpartij', () => {
      // Veiling: 1♦ - 1♠ - Pas - ?
      // Advancer hand: ♠84 ♥Q85 ♦KJ52 ♣A952 (10 HCP, ♦ stop met KJ52, 2 ♠)
      // Bod: 1SA
      const hand = [
        c(CardsKleur.Schoppen, Rang.Acht), c(CardsKleur.Schoppen, Rang.Vier),
        c(CardsKleur.Harten, Rang.Vrouw), c(CardsKleur.Harten, Rang.Acht), c(CardsKleur.Harten, Rang.Vijf),
        c(CardsKleur.Ruiten, Rang.Heer), c(CardsKleur.Ruiten, Rang.Boer), c(CardsKleur.Ruiten, Rang.Vijf), c(CardsKleur.Ruiten, Rang.Twee),
        c(CardsKleur.Klaveren, Rang.Aas), c(CardsKleur.Klaveren, Rang.Negen), c(CardsKleur.Klaveren, Rang.Vijf), c(CardsKleur.Klaveren, Rang.Twee),
      ];

      const context = bepaalBiedContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
        { type: BodType.Pas },
      ]);

      const bod = kiesBieding(hand, context);
      expect(bod.type).toBe(BodType.Bod);
      expect(bod.niveau).toBe(1);
      expect(bod.kleur).toBe(BiedKleur.SansAtout);
      expect(bod.uitleg?.toLowerCase()).toContain('stop');
    });

    it('e) 2SA antwoord met 12-14 HCP en dekking/stop in de geopende kleur van tegenpartij', () => {
      // Veiling: 1♦ - 1♠ - Pas - ?
      // Advancer hand: ♠84 ♥AJ5 ♦AQ6 ♣K952 (14 HCP, ♦ stop met AQ6, geen ♠ fit)
      // Bod: 2SA (inviterend voor 3SA)
      const hand = [
        c(CardsKleur.Schoppen, Rang.Acht), c(CardsKleur.Schoppen, Rang.Vier),
        c(CardsKleur.Harten, Rang.Aas), c(CardsKleur.Harten, Rang.Boer), c(CardsKleur.Harten, Rang.Vijf),
        c(CardsKleur.Ruiten, Rang.Aas), c(CardsKleur.Ruiten, Rang.Vrouw), c(CardsKleur.Ruiten, Rang.Zes),
        c(CardsKleur.Klaveren, Rang.Heer), c(CardsKleur.Klaveren, Rang.Negen), c(CardsKleur.Klaveren, Rang.Vijf), c(CardsKleur.Klaveren, Rang.Twee),
      ];

      const context = bepaalBiedContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
        { type: BodType.Pas },
      ]);

      const bod = kiesBieding(hand, context);
      expect(bod.type).toBe(BodType.Bod);
      expect(bod.niveau).toBe(2);
      expect(bod.kleur).toBe(BiedKleur.SansAtout);
    });

    it('f) Nieuwe kleur is constructief en niet-forcing (8-11 HCP en 5+ kaart)', () => {
      // Veiling: 1♦ - 1♠ - Pas - ?
      // Advancer hand: ♠8 ♥KQJ75 ♦964 ♣A852 (10 HCP, 5-kaart ♥, geen fit, geen ♦ stop)
      // Bod: 2♥ (niet-forcing, toont constructieve 5-kaart)
      const hand = [
        c(CardsKleur.Schoppen, Rang.Acht),
        c(CardsKleur.Harten, Rang.Heer), c(CardsKleur.Harten, Rang.Vrouw), c(CardsKleur.Harten, Rang.Boer), c(CardsKleur.Harten, Rang.Zeven), c(CardsKleur.Harten, Rang.Vijf),
        c(CardsKleur.Ruiten, Rang.Negen), c(CardsKleur.Ruiten, Rang.Zes), c(CardsKleur.Ruiten, Rang.Vier),
        c(CardsKleur.Klaveren, Rang.Aas), c(CardsKleur.Klaveren, Rang.Acht), c(CardsKleur.Klaveren, Rang.Vijf), c(CardsKleur.Klaveren, Rang.Twee),
      ];

      const context = bepaalBiedContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
        { type: BodType.Pas },
      ]);

      const bod = kiesBieding(hand, context);
      expect(bod.type).toBe(BodType.Bod);
      expect(bod.niveau).toBe(2);
      expect(bod.kleur).toBe(BiedKleur.Harten);
      expect(bod.uitleg?.toLowerCase()).toContain('niet-forcing');
    });

    it('g) Cuebid in kleur van tegenpartij (mancheforcing / sterk vraagbod met 11+ HCP)', () => {
      // Veiling: 1♦ - 1♠ - Pas - ?
      // Advancer hand: ♠Q105 ♥AK6 ♦5 ♣AK9862 (16 HCP, manchekracht met 3-kaart fit en sterke hand)
      // Bod: 2♦ (cuebid in openingskleur tegenpartij)
      const hand = [
        c(CardsKleur.Schoppen, Rang.Vrouw), c(CardsKleur.Schoppen, Rang.Tien), c(CardsKleur.Schoppen, Rang.Vijf),
        c(CardsKleur.Harten, Rang.Aas), c(CardsKleur.Harten, Rang.Heer), c(CardsKleur.Harten, Rang.Zes),
        c(CardsKleur.Ruiten, Rang.Vijf),
        c(CardsKleur.Klaveren, Rang.Aas), c(CardsKleur.Klaveren, Rang.Heer), c(CardsKleur.Klaveren, Rang.Negen), c(CardsKleur.Klaveren, Rang.Acht), c(CardsKleur.Klaveren, Rang.Zes), c(CardsKleur.Klaveren, Rang.Twee),
      ];

      const context = bepaalBiedContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
        { type: BodType.Pas },
      ]);

      const bod = kiesBieding(hand, context);
      expect(bod.type).toBe(BodType.Bod);
      expect(bod.niveau).toBe(2);
      expect(bod.kleur).toBe(BiedKleur.Ruiten);
      expect(bod.uitleg?.toLowerCase()).toContain('cuebid');
    });
  });

  describe('5) Educatieve Biedanalyse (NBB Biedermeijer Groen 3)', () => {
    it('genereerBiedAnalyse classificeert volgbod als NBB Biedermeijer Groen 3 met regel van twee en drie toelichting', () => {
      const hand = [
        c(CardsKleur.Schoppen, Rang.Aas), c(CardsKleur.Schoppen, Rang.Vrouw), c(CardsKleur.Schoppen, Rang.Boer), c(CardsKleur.Schoppen, Rang.Acht), c(CardsKleur.Schoppen, Rang.Vier),
        c(CardsKleur.Harten, Rang.Acht), c(CardsKleur.Harten, Rang.Vier),
        c(CardsKleur.Ruiten, Rang.Zes), c(CardsKleur.Ruiten, Rang.Vijf),
        c(CardsKleur.Klaveren, Rang.Heer), c(CardsKleur.Klaveren, Rang.Acht), c(CardsKleur.Klaveren, Rang.Twee), c(CardsKleur.Klaveren, Rang.Drie),
      ];

      const context = bepaalBiedContext(
        [{ type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren }],
        { kwetsbaarheid: { wij: false, zij: false } }
      );

      const bod = {
        type: BodType.Bod,
        niveau: 1,
        kleur: BiedKleur.Schoppen,
        uitleg: 'Volgbod 1♠ (regel van twee en drie, speelslagenkracht)',
      };

      const analyse = genereerBiedAnalyse(bod, hand, context, 'Noord');
      expect(analyse.herkomst.familieNaam).toBe('NBB Biedermeijer Groen 3');
      expect((analyse.uitleg ?? analyse.herkomst.beschrijving)?.toLowerCase()).toContain('regel van twee en drie');
    });
  });
});
