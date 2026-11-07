import { describe, it, expect } from 'vitest';
import { Kaart, Kleur as CardsKleur, Rang } from '../src/types/cards';
import { BodType, Kleur as BiedKleur, type Bid } from '../src/types/bidding';
import {
  INFORMATIEDOUBLET_CONVENTIE,
  isInformationalDoubleSituation,
  bepaalInformatiedoubletAntwoord,
} from '../src/engine/conventions/informationalDouble';
import { kiesBieding, bepaalBiedContext } from '../src/engine/biddingEngine';

describe('Sessie 68 — Modulaire Biedconventies & Het Informatiedoublet (Response Tree)', () => {
  // Testkaarten
  const sA: Kaart = { kleur: CardsKleur.Schoppen, rang: Rang.Aas };
  const sK: Kaart = { kleur: CardsKleur.Schoppen, rang: Rang.Heer };
  const sQ: Kaart = { kleur: CardsKleur.Schoppen, rang: Rang.Vrouw };
  const sJ: Kaart = { kleur: CardsKleur.Schoppen, rang: Rang.Boer };
  const s9: Kaart = { kleur: CardsKleur.Schoppen, rang: Rang.Negen };
  const s8: Kaart = { kleur: CardsKleur.Schoppen, rang: Rang.Acht };
  const s7: Kaart = { kleur: CardsKleur.Schoppen, rang: Rang.Zeven };
  const s5: Kaart = { kleur: CardsKleur.Schoppen, rang: Rang.Vijf };
  const s4: Kaart = { kleur: CardsKleur.Schoppen, rang: Rang.Vier };
  const s3: Kaart = { kleur: CardsKleur.Schoppen, rang: Rang.Drie };
  const s2: Kaart = { kleur: CardsKleur.Schoppen, rang: Rang.Twee };

  const hA: Kaart = { kleur: CardsKleur.Harten, rang: Rang.Aas };
  const hK: Kaart = { kleur: CardsKleur.Harten, rang: Rang.Heer };
  const hQ: Kaart = { kleur: CardsKleur.Harten, rang: Rang.Vrouw };
  const h10: Kaart = { kleur: CardsKleur.Harten, rang: Rang.Tien };
  const h8: Kaart = { kleur: CardsKleur.Harten, rang: Rang.Acht };
  const h7: Kaart = { kleur: CardsKleur.Harten, rang: Rang.Zeven };
  const h6: Kaart = { kleur: CardsKleur.Harten, rang: Rang.Zes };
  const h4: Kaart = { kleur: CardsKleur.Harten, rang: Rang.Vier };
  const h3: Kaart = { kleur: CardsKleur.Harten, rang: Rang.Drie };
  const h2: Kaart = { kleur: CardsKleur.Harten, rang: Rang.Twee };

  const dA: Kaart = { kleur: CardsKleur.Ruiten, rang: Rang.Aas };
  const dK: Kaart = { kleur: CardsKleur.Ruiten, rang: Rang.Heer };
  const dJ: Kaart = { kleur: CardsKleur.Ruiten, rang: Rang.Boer };
  const d9: Kaart = { kleur: CardsKleur.Ruiten, rang: Rang.Negen };
  const d8: Kaart = { kleur: CardsKleur.Ruiten, rang: Rang.Acht };
  const d7: Kaart = { kleur: CardsKleur.Ruiten, rang: Rang.Zeven };
  const d6: Kaart = { kleur: CardsKleur.Ruiten, rang: Rang.Zes };
  const d5: Kaart = { kleur: CardsKleur.Ruiten, rang: Rang.Vijf };
  const d4: Kaart = { kleur: CardsKleur.Ruiten, rang: Rang.Vier };
  const d3: Kaart = { kleur: CardsKleur.Ruiten, rang: Rang.Drie };
  const d2: Kaart = { kleur: CardsKleur.Ruiten, rang: Rang.Twee };

  const cK: Kaart = { kleur: CardsKleur.Klaveren, rang: Rang.Heer };
  const c9: Kaart = { kleur: CardsKleur.Klaveren, rang: Rang.Negen };
  const c8: Kaart = { kleur: CardsKleur.Klaveren, rang: Rang.Acht };
  const c7: Kaart = { kleur: CardsKleur.Klaveren, rang: Rang.Zeven };
  const c6: Kaart = { kleur: CardsKleur.Klaveren, rang: Rang.Zes };
  const c5: Kaart = { kleur: CardsKleur.Klaveren, rang: Rang.Vijf };
  const c4: Kaart = { kleur: CardsKleur.Klaveren, rang: Rang.Vier };
  const c3: Kaart = { kleur: CardsKleur.Klaveren, rang: Rang.Drie };
  const c2: Kaart = { kleur: CardsKleur.Klaveren, rang: Rang.Twee };

  describe('1. Trigger / appliesTo van het Informatiedoublet', () => {
    it('detecteert correct een actieve informatiedoublet situatie: 1♥ - X - Pas - ?', () => {
      const biedverloop: Bid[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'west' }, // LHO opent 1♥
        { type: BodType.Double, speler: 'north' }, // Partner doubleert (X)
        { type: BodType.Pas, speler: 'east' }, // RHO past
      ];

      const context = bepaalBiedContext(biedverloop, { speler: 'south' });
      expect(isInformationalDoubleSituation(context)).toBe(true);
      expect(INFORMATIEDOUBLET_CONVENTIE.appliesTo(context)).toBe(true);
    });

    it('activeert niet wanneer partner niet gedoubleerd heeft of na een 1SA opening', () => {
      const biedverloop: Bid[] = [
        { type: BodType.Bod, niveau: 1, isSansAtout: true, speler: 'west' },
        { type: BodType.Pas, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ];

      const context = bepaalBiedContext(biedverloop, { speler: 'south' });
      expect(isInformationalDoubleSituation(context)).toBe(false);
      expect(INFORMATIEDOUBLET_CONVENTIE.appliesTo(context)).toBe(false);
    });
  });

  describe('2. Antwoordenschema (Response Tree): Zwak (0–8 HCP)', () => {
    it('biedt met een zwakke hand (4 HCP) de langste ongeboden kleur op het 1-niveau (1♠ na 1♥)', () => {
      // Hand van Zuid: 4 HCP, 4-kaart ♠ [s8, s7, s5, s2], 2x ♥ [h4, h3], 4x ♦ [d9, d6, d5, d2], 3x ♣ [c7, c6, c2]
      const hand: Kaart[] = [s8, s7, s5, s2, h4, h3, d9, d6, d5, d2, c7, c6, c2];
      const biedverloop: Bid[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'west' },
        { type: BodType.Double, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ];
      const context = bepaalBiedContext(biedverloop, { speler: 'south' });

      const bod = bepaalInformatiedoubletAntwoord(hand, context);
      expect(bod).toBeDefined();
      expect(bod?.type).toBe(BodType.Bod);
      expect(bod?.niveau).toBe(1);
      expect(bod?.kleur).toBe(BiedKleur.Schoppen);
      expect(bod?.uitleg).toContain('0-8 HCP');
    });

    it('biedt met een zwakke hand (5 HCP) de langste ongeboden kleur op niveau 2 als niveau 1 niet meer kan (2♦ na 1♠)', () => {
      // Hand van Zuid: 5 HCP, 5-kaart ♦ [dK, d7, d6, d4, d2], 2x ♠ [s4, s3], 2x ♥ [h8, h6], 4x ♣ [c8, c5, c3, c2]
      const hand: Kaart[] = [s4, s3, h8, h6, dK, d7, d6, d4, d2, c8, c5, c3, c2];
      const biedverloop: Bid[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'west' },
        { type: BodType.Double, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ];
      const context = bepaalBiedContext(biedverloop, { speler: 'south' });

      const bod = bepaalInformatiedoubletAntwoord(hand, context);
      expect(bod).toBeDefined();
      expect(bod?.type).toBe(BodType.Bod);
      expect(bod?.niveau).toBe(2);
      expect(bod?.kleur).toBe(BiedKleur.Ruiten);
    });
  });

  describe('3. Antwoordenschema (Response Tree): Constructief / Inviterend (9–11 HCP)', () => {
    it('springt met een 4-kaart hoog en 10 HCP naar het 2-niveau (2♠ sprongbod na 1♥)', () => {
      // Hand: 10 HCP (sK: 3, sJ: 1, dK: 3, cK: 3), 4-kaart ♠ [sK, sJ, s8, s4], 2x ♥ [h7, h2], 4x ♦ [dK, d8, d6, d3], 3x ♣ [cK, c5, c2]
      const hand: Kaart[] = [sK, sJ, s8, s4, h7, h2, dK, d8, d6, d3, cK, c5, c2];
      const biedverloop: Bid[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'west' },
        { type: BodType.Double, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ];
      const context = bepaalBiedContext(biedverloop, { speler: 'south' });

      const bod = bepaalInformatiedoubletAntwoord(hand, context);
      expect(bod).toBeDefined();
      expect(bod?.type).toBe(BodType.Bod);
      expect(bod?.niveau).toBe(2); // Sprongbod over 1-niveau (1♠ zou zwak zijn)
      expect(bod?.kleur).toBe(BiedKleur.Schoppen);
      expect(bod?.uitleg).toContain('9-11 HCP');
    });

    it('biedt 1SA of 2SA met stopper in tegenstanders kleur en evenwichtige 10 HCP hand zonder 4-kaart major', () => {
      // Hand: 10 HCP (hK: 3, dA: 4, cK: 3), [s9, s4], [hK, h10, h4] (stopper in ♥), [dA, d8, d6, d3], [cK, c8, c5, c2]
      const hand: Kaart[] = [s9, s4, hK, h10, h4, dA, d8, d6, d3, cK, c8, c5, c2];
      const biedverloop: Bid[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'west' },
        { type: BodType.Double, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ];
      const context = bepaalBiedContext(biedverloop, { speler: 'south' });

      const bod = bepaalInformatiedoubletAntwoord(hand, context);
      expect(bod).toBeDefined();
      expect(bod?.type).toBe(BodType.Bod);
      expect(bod?.kleur).toBe(BiedKleur.SansAtout);
      expect(bod?.niveau).toBeGreaterThanOrEqual(1);
    });
  });

  describe('4. Antwoordenschema (Response Tree): Sterk (12+ HCP)', () => {
    it('biedt direct de manche 4♠ met 13 HCP en een 4-kaart hoog', () => {
      // Hand: 13 HCP, [sA, sQ, s9, s4], [h8, h2], [dK, dJ, d8, d3], [cK, c4, c2]
      const hand: Kaart[] = [sA, sQ, s9, s4, h8, h2, dK, dJ, d8, d3, cK, c4, c2];
      const biedverloop: Bid[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'west' },
        { type: BodType.Double, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ];
      const context = bepaalBiedContext(biedverloop, { speler: 'south' });

      const bod = bepaalInformatiedoubletAntwoord(hand, context);
      expect(bod).toBeDefined();
      expect(bod?.type).toBe(BodType.Bod);
      expect(bod?.niveau).toBe(4);
      expect(bod?.kleur).toBe(BiedKleur.Schoppen);
      expect(bod?.uitleg).toContain('12+ HCP');
    });

    it('biedt direct 3SA met 13 HCP evenwichtig en stopper in tegenstanders kleur', () => {
      // Hand: 13 HCP (sK: 3, hA: 4, hQ: 2, dK: 3, dJ: 1), [sK, s4, s2], [hA, hQ, h3] (dubbele stopper in ♥), [dK, dJ, d4, d2], [c9, c8, c2]
      const hand: Kaart[] = [sK, s4, s2, hA, hQ, h3, dK, dJ, d4, d2, c9, c8, c2];
      const biedverloop: Bid[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'west' },
        { type: BodType.Double, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ];
      const context = bepaalBiedContext(biedverloop, { speler: 'south' });

      const bod = bepaalInformatiedoubletAntwoord(hand, context);
      expect(bod).toBeDefined();
      expect(bod?.type).toBe(BodType.Bod);
      expect(bod?.niveau).toBe(3);
      expect(bod?.kleur).toBe(BiedKleur.SansAtout);
      expect(bod?.uitleg).toContain('3SA');
    });
  });

  describe('5. Integratie in de Biedmotor (kiesBieding)', () => {
    it('kiesBieding selecteert autonoom het informatiedoublet antwoord via het actieve biedsysteem', () => {
      // Hand: 10 HCP met 4-kaart ♠
      const hand: Kaart[] = [sK, sJ, s8, s4, h7, h2, dK, d8, d6, d3, cK, c5, c2];
      const biedverloop: Bid[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'west' },
        { type: BodType.Double, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ];
      const context = bepaalBiedContext(biedverloop, { speler: 'south' });

      const gekozen = kiesBieding(hand, context);
      expect(gekozen.type).toBe(BodType.Bod);
      expect(gekozen.kleur).toBe(BiedKleur.Schoppen);
      expect(gekozen.niveau).toBe(2);
    });
  });
});
