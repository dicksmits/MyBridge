import { describe, it, expect } from 'vitest';
import { Kaart, Kleur as CardsKleur, Rang, type Hand } from '../src/types/cards';
import { BodType, Kleur as BiedKleur, type Bid } from '../src/types/bidding';
import {
  STAYMAN_CONVENTIE,
  isStaymanSituation,
  bepaalStaymanBod,
} from '../src/engine/conventions/staymanConvention';
import { kiesBieding, bepaalBiedContext, STANDAARD_BIEDERMEIJER_ROOD } from '../src/engine/biddingEngine';

function k(kleur: CardsKleur, rang: Rang): Kaart {
  return { kleur, rang };
}

describe('Sessie 69 — Modulaire Stayman Conventie (Response Tree Architectuur)', () => {
  // Testkaarten & Handen
  // Bijbieder met 9 HCP, 4♠ en 4♥ (Stayman kandidaat)
  const staymanHand: Hand = [
    k(CardsKleur.Schoppen, Rang.Heer),
    k(CardsKleur.Schoppen, Rang.Boer),
    k(CardsKleur.Schoppen, Rang.Acht),
    k(CardsKleur.Schoppen, Rang.Vier),
    k(CardsKleur.Harten, Rang.Vrouw),
    k(CardsKleur.Harten, Rang.Tien),
    k(CardsKleur.Harten, Rang.Zeven),
    k(CardsKleur.Harten, Rang.Twee),
    k(CardsKleur.Ruiten, Rang.Heer),
    k(CardsKleur.Ruiten, Rang.Twee),
    k(CardsKleur.Klaveren, Rang.Acht),
    k(CardsKleur.Klaveren, Rang.Vijf),
    k(CardsKleur.Klaveren, Rang.Twee),
  ];

  // Bijbieder met 6 HCP, 4♠ en 4♥ (Zwak, géén Stayman)
  const zwakkeHand: Hand = [
    k(CardsKleur.Schoppen, Rang.Boer),
    k(CardsKleur.Schoppen, Rang.Acht),
    k(CardsKleur.Schoppen, Rang.Zes),
    k(CardsKleur.Schoppen, Rang.Twee),
    k(CardsKleur.Harten, Rang.Boer),
    k(CardsKleur.Harten, Rang.Acht),
    k(CardsKleur.Harten, Rang.Zes),
    k(CardsKleur.Harten, Rang.Twee),
    k(CardsKleur.Ruiten, Rang.Heer),
    k(CardsKleur.Ruiten, Rang.Drie),
    k(CardsKleur.Klaveren, Rang.Zes),
    k(CardsKleur.Klaveren, Rang.Vier),
    k(CardsKleur.Klaveren, Rang.Twee),
  ];

  // Bijbieder met 9 HCP en 5-kaart ♠ (Jacoby, géén Stayman)
  const vijfKaartHoogHand: Hand = [
    k(CardsKleur.Schoppen, Rang.Aas),
    k(CardsKleur.Schoppen, Rang.Vrouw),
    k(CardsKleur.Schoppen, Rang.Acht),
    k(CardsKleur.Schoppen, Rang.Vijf),
    k(CardsKleur.Schoppen, Rang.Twee),
    k(CardsKleur.Harten, Rang.Heer),
    k(CardsKleur.Harten, Rang.Vier),
    k(CardsKleur.Harten, Rang.Twee),
    k(CardsKleur.Ruiten, Rang.Zeven),
    k(CardsKleur.Ruiten, Rang.Drie),
    k(CardsKleur.Klaveren, Rang.Zes),
    k(CardsKleur.Klaveren, Rang.Vier),
    k(CardsKleur.Klaveren, Rang.Twee),
  ];

  // Opener met 4♥ en 2♠ (16 HCP)
  const openerMetHarten: Hand = [
    k(CardsKleur.Schoppen, Rang.Aas),
    k(CardsKleur.Schoppen, Rang.Twee),
    k(CardsKleur.Harten, Rang.Aas),
    k(CardsKleur.Harten, Rang.Vrouw),
    k(CardsKleur.Harten, Rang.Zeven),
    k(CardsKleur.Harten, Rang.Drie),
    k(CardsKleur.Ruiten, Rang.Heer),
    k(CardsKleur.Ruiten, Rang.Boer),
    k(CardsKleur.Ruiten, Rang.Twee),
    k(CardsKleur.Klaveren, Rang.Heer),
    k(CardsKleur.Klaveren, Rang.Acht),
    k(CardsKleur.Klaveren, Rang.Vier),
    k(CardsKleur.Klaveren, Rang.Twee),
  ];

  // Opener met 4♠ en 3♥ (15 HCP)
  const openerMetSchoppen: Hand = [
    k(CardsKleur.Schoppen, Rang.Heer),
    k(CardsKleur.Schoppen, Rang.Vrouw),
    k(CardsKleur.Schoppen, Rang.Acht),
    k(CardsKleur.Schoppen, Rang.Drie),
    k(CardsKleur.Harten, Rang.Heer),
    k(CardsKleur.Harten, Rang.Zes),
    k(CardsKleur.Harten, Rang.Drie),
    k(CardsKleur.Ruiten, Rang.Aas),
    k(CardsKleur.Ruiten, Rang.Zes),
    k(CardsKleur.Ruiten, Rang.Drie),
    k(CardsKleur.Klaveren, Rang.Vrouw),
    k(CardsKleur.Klaveren, Rang.Vijf),
    k(CardsKleur.Klaveren, Rang.Twee),
  ];

  // Opener zonder 4-kaart hoog: 3-3-4-3 (16 HCP)
  const openerZonderHoog: Hand = [
    k(CardsKleur.Schoppen, Rang.Aas),
    k(CardsKleur.Schoppen, Rang.Zes),
    k(CardsKleur.Schoppen, Rang.Drie),
    k(CardsKleur.Harten, Rang.Heer),
    k(CardsKleur.Harten, Rang.Zes),
    k(CardsKleur.Harten, Rang.Drie),
    k(CardsKleur.Ruiten, Rang.Aas),
    k(CardsKleur.Ruiten, Rang.Vrouw),
    k(CardsKleur.Ruiten, Rang.Zeven),
    k(CardsKleur.Ruiten, Rang.Drie),
    k(CardsKleur.Klaveren, Rang.Heer),
    k(CardsKleur.Klaveren, Rang.Vijf),
    k(CardsKleur.Klaveren, Rang.Twee),
  ];

  describe('1. Trigger / appliesTo van Stayman', () => {
    it('detecteert Stayman-situatie bij partner opening 1SA (eerste antwoord)', () => {
      const verloop: Bid[] = [
        { type: BodType.Bod, niveau: 1, isSansAtout: true, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ];
      const context = bepaalBiedContext(verloop, { speler: 'south' });

      expect(isStaymanSituation(context)).toBe(true);
      expect(STAYMAN_CONVENTIE.appliesTo(context)).toBe(true);
    });

    it('detecteert Stayman-herbieding bij opener na 1SA - Pas - 2♣ - Pas', () => {
      const verloop: Bid[] = [
        { type: BodType.Bod, niveau: 1, isSansAtout: true, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren, alert: true, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ];
      const context = bepaalBiedContext(verloop, { speler: 'north' });

      expect(isStaymanSituation(context)).toBe(true);
      expect(STAYMAN_CONVENTIE.appliesTo(context)).toBe(true);
    });

    it('triggert niet wanneer partner 1♠ heeft geopend of bij een andere opening', () => {
      const verloop: Bid[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ];
      const context = bepaalBiedContext(verloop, { speler: 'south' });

      expect(isStaymanSituation(context)).toBe(false);
      expect(STAYMAN_CONVENTIE.appliesTo(context)).toBe(false);
    });
  });

  describe('2. Vraagbod Tak (Responder)', () => {
    it('biedt 2♣ Stayman met >= 8 HCP en een 4-kaart hoog', () => {
      const verloop: Bid[] = [
        { type: BodType.Bod, niveau: 1, isSansAtout: true, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ];
      const context = bepaalBiedContext(verloop, { speler: 'south' });

      const bod = bepaalStaymanBod(staymanHand, context);
      expect(bod).toBeDefined();
      expect(bod?.type).toBe(BodType.Bod);
      expect(bod?.niveau).toBe(2);
      expect(bod?.kleur).toBe(BiedKleur.Klaveren);
      expect(bod?.alert).toBe(true);
    });

    it('weigert 2♣ Stayman als responder minder dan 8 HCP heeft', () => {
      const verloop: Bid[] = [
        { type: BodType.Bod, niveau: 1, isSansAtout: true, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ];
      const context = bepaalBiedContext(verloop, { speler: 'south' });

      const bod = bepaalStaymanBod(zwakkeHand, context);
      expect(bod).toBeNull();
    });

    it('weigert 2♣ Stayman als responder een 5-kaart hoog bezit (Jacoby Transfer heeft voorrang)', () => {
      const verloop: Bid[] = [
        { type: BodType.Bod, niveau: 1, isSansAtout: true, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ];
      const context = bepaalBiedContext(verloop, { speler: 'south' });

      const bod = bepaalStaymanBod(vijfKaartHoogHand, context);
      expect(bod).toBeNull();
    });
  });

  describe('3. Opener Antwoordenschema (Response Tree)', () => {
    it('antwoordt 2♥ met een 4-kaart harten na 1SA - Pas - 2♣ - Pas', () => {
      const verloop: Bid[] = [
        { type: BodType.Bod, niveau: 1, isSansAtout: true, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren, alert: true, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ];
      const context = bepaalBiedContext(verloop, { speler: 'north' });

      const bod = bepaalStaymanBod(openerMetHarten, context);
      expect(bod).toBeDefined();
      expect(bod?.type).toBe(BodType.Bod);
      expect(bod?.niveau).toBe(2);
      expect(bod?.kleur).toBe(BiedKleur.Harten);
      expect(bod?.alert).toBe(false);
    });

    it('antwoordt 2♠ met een 4-kaart schoppen en geen 4-kaart harten', () => {
      const verloop: Bid[] = [
        { type: BodType.Bod, niveau: 1, isSansAtout: true, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren, alert: true, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ];
      const context = bepaalBiedContext(verloop, { speler: 'north' });

      const bod = bepaalStaymanBod(openerMetSchoppen, context);
      expect(bod).toBeDefined();
      expect(bod?.type).toBe(BodType.Bod);
      expect(bod?.niveau).toBe(2);
      expect(bod?.kleur).toBe(BiedKleur.Schoppen);
      expect(bod?.alert).toBe(false);
    });

    it('antwoordt 2♦ bij gebrek aan een 4-kaart hoog', () => {
      const verloop: Bid[] = [
        { type: BodType.Bod, niveau: 1, isSansAtout: true, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren, alert: true, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ];
      const context = bepaalBiedContext(verloop, { speler: 'north' });

      const bod = bepaalStaymanBod(openerZonderHoog, context);
      expect(bod).toBeDefined();
      expect(bod?.type).toBe(BodType.Bod);
      expect(bod?.niveau).toBe(2);
      expect(bod?.kleur).toBe(BiedKleur.Ruiten);
      expect(bod?.alert).toBe(false);
    });
  });

  describe('4. Integratie via kiesBieding', () => {
    it('kiesBieding selecteert autonoom 2♣ Stayman voor bijbieder', () => {
      const verloop: Bid[] = [
        { type: BodType.Bod, niveau: 1, isSansAtout: true, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ];
      const context = bepaalBiedContext(verloop, { speler: 'south' });

      const bod = kiesBieding(staymanHand, context, undefined, STANDAARD_BIEDERMEIJER_ROOD);
      expect(bod.type).toBe(BodType.Bod);
      expect(bod.niveau).toBe(2);
      expect(bod.kleur).toBe(BiedKleur.Klaveren);
      expect(bod.alert).toBe(true);
    });
  });
});
