import { describe, it, expect } from 'vitest';
import { Kaart, Kleur as CardsKleur, Rang, type Hand } from '../src/types/cards';
import { BodType, Kleur as BiedKleur, type Bid } from '../src/types/bidding';
import {
  JACOBY_CONVENTIE,
  isJacobySituation,
  bepaalJacobyBod,
} from '../src/engine/conventions/jacobyConvention';
import { kiesBieding, bepaalBiedContext, STANDAARD_BIEDERMEIJER_ROOD } from '../src/engine/biddingEngine';

function k(kleur: CardsKleur, rang: Rang): Kaart {
  return { kleur, rang };
}

describe('Sessie 69 — Modulaire Jacoby Transfers Conventie (Response Tree Architectuur)', () => {
  // Testkaarten & Handen
  // Bijbieder met 5-kaart Harten (7 HCP)
  const transferHartenHand: Hand = [
    k(CardsKleur.Schoppen, Rang.Acht),
    k(CardsKleur.Schoppen, Rang.Drie),
    k(CardsKleur.Harten, Rang.Heer),
    k(CardsKleur.Harten, Rang.Vrouw),
    k(CardsKleur.Harten, Rang.Boer),
    k(CardsKleur.Harten, Rang.Zeven),
    k(CardsKleur.Harten, Rang.Drie),
    k(CardsKleur.Ruiten, Rang.Negen),
    k(CardsKleur.Ruiten, Rang.Vijf),
    k(CardsKleur.Ruiten, Rang.Twee),
    k(CardsKleur.Klaveren, Rang.Zes),
    k(CardsKleur.Klaveren, Rang.Vier),
    k(CardsKleur.Klaveren, Rang.Twee),
  ];

  // Bijbieder met 5-kaart Schoppen (8 HCP)
  const transferSchoppenHand: Hand = [
    k(CardsKleur.Schoppen, Rang.Aas),
    k(CardsKleur.Schoppen, Rang.Vrouw),
    k(CardsKleur.Schoppen, Rang.Tien),
    k(CardsKleur.Schoppen, Rang.Zes),
    k(CardsKleur.Schoppen, Rang.Drie),
    k(CardsKleur.Harten, Rang.Zes),
    k(CardsKleur.Harten, Rang.Drie),
    k(CardsKleur.Ruiten, Rang.Boer),
    k(CardsKleur.Ruiten, Rang.Acht),
    k(CardsKleur.Ruiten, Rang.Drie),
    k(CardsKleur.Klaveren, Rang.Zes),
    k(CardsKleur.Klaveren, Rang.Vier),
    k(CardsKleur.Klaveren, Rang.Twee),
  ];

  // Bijbieder zonder 5-kaart hoog (bijv. 4-4-3-2)
  const geenTransferHand: Hand = [
    k(CardsKleur.Schoppen, Rang.Heer),
    k(CardsKleur.Schoppen, Rang.Boer),
    k(CardsKleur.Schoppen, Rang.Acht),
    k(CardsKleur.Schoppen, Rang.Twee),
    k(CardsKleur.Harten, Rang.Vrouw),
    k(CardsKleur.Harten, Rang.Acht),
    k(CardsKleur.Harten, Rang.Zes),
    k(CardsKleur.Harten, Rang.Twee),
    k(CardsKleur.Ruiten, Rang.Heer),
    k(CardsKleur.Ruiten, Rang.Vier),
    k(CardsKleur.Ruiten, Rang.Twee),
    k(CardsKleur.Klaveren, Rang.Zes),
    k(CardsKleur.Klaveren, Rang.Twee),
  ];

  // Opener hand (16 HCP)
  const openerHand: Hand = [
    k(CardsKleur.Schoppen, Rang.Aas),
    k(CardsKleur.Schoppen, Rang.Twee),
    k(CardsKleur.Harten, Rang.Heer),
    k(CardsKleur.Harten, Rang.Boer),
    k(CardsKleur.Harten, Rang.Drie),
    k(CardsKleur.Ruiten, Rang.Aas),
    k(CardsKleur.Ruiten, Rang.Vrouw),
    k(CardsKleur.Ruiten, Rang.Zeven),
    k(CardsKleur.Ruiten, Rang.Drie),
    k(CardsKleur.Klaveren, Rang.Heer),
    k(CardsKleur.Klaveren, Rang.Acht),
    k(CardsKleur.Klaveren, Rang.Vier),
    k(CardsKleur.Klaveren, Rang.Twee),
  ];

  describe('1. Trigger / appliesTo van Jacoby Transfers', () => {
    it('detecteert Jacoby situatie bij partner opening 1SA (eerste antwoord)', () => {
      const verloop: Bid[] = [
        { type: BodType.Bod, niveau: 1, isSansAtout: true, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ];
      const context = bepaalBiedContext(verloop, { speler: 'south' });

      expect(isJacobySituation(context)).toBe(true);
      expect(JACOBY_CONVENTIE.appliesTo(context)).toBe(true);
    });

    it('detecteert acceptatie-situatie bij opener na 1SA - Pas - 2♦ - Pas', () => {
      const verloop: Bid[] = [
        { type: BodType.Bod, niveau: 1, isSansAtout: true, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Ruiten, alert: true, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ];
      const context = bepaalBiedContext(verloop, { speler: 'north' });

      expect(isJacobySituation(context)).toBe(true);
      expect(JACOBY_CONVENTIE.appliesTo(context)).toBe(true);
    });

    it('detecteert acceptatie-situatie bij opener na 1SA - Pas - 2♥ - Pas', () => {
      const verloop: Bid[] = [
        { type: BodType.Bod, niveau: 1, isSansAtout: true, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, alert: true, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ];
      const context = bepaalBiedContext(verloop, { speler: 'north' });

      expect(isJacobySituation(context)).toBe(true);
      expect(JACOBY_CONVENTIE.appliesTo(context)).toBe(true);
    });

    it('triggert niet na Stayman 2♣', () => {
      const verloop: Bid[] = [
        { type: BodType.Bod, niveau: 1, isSansAtout: true, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren, alert: true, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ];
      const context = bepaalBiedContext(verloop, { speler: 'north' });

      expect(isJacobySituation(context)).toBe(false);
      expect(JACOBY_CONVENTIE.appliesTo(context)).toBe(false);
    });
  });

  describe('2. Vraagbod Tak (Responder)', () => {
    it('biedt 2♦ (Transfer naar Harten) met een 5-kaart harten', () => {
      const verloop: Bid[] = [
        { type: BodType.Bod, niveau: 1, isSansAtout: true, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ];
      const context = bepaalBiedContext(verloop, { speler: 'south' });

      const bod = bepaalJacobyBod(transferHartenHand, context);
      expect(bod).toBeDefined();
      expect(bod?.type).toBe(BodType.Bod);
      expect(bod?.niveau).toBe(2);
      expect(bod?.kleur).toBe(BiedKleur.Ruiten);
      expect(bod?.alert).toBe(true);
    });

    it('biedt 2♥ (Transfer naar Schoppen) met een 5-kaart schoppen', () => {
      const verloop: Bid[] = [
        { type: BodType.Bod, niveau: 1, isSansAtout: true, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ];
      const context = bepaalBiedContext(verloop, { speler: 'south' });

      const bod = bepaalJacobyBod(transferSchoppenHand, context);
      expect(bod).toBeDefined();
      expect(bod?.type).toBe(BodType.Bod);
      expect(bod?.niveau).toBe(2);
      expect(bod?.kleur).toBe(BiedKleur.Harten);
      expect(bod?.alert).toBe(true);
    });

    it('geeft null terug als er geen 5-kaart hoog is', () => {
      const verloop: Bid[] = [
        { type: BodType.Bod, niveau: 1, isSansAtout: true, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ];
      const context = bepaalBiedContext(verloop, { speler: 'south' });

      const bod = bepaalJacobyBod(geenTransferHand, context);
      expect(bod).toBeNull();
    });
  });

  describe('3. Opener Acceptatie Tak (Response Tree)', () => {
    it('accepteert verplicht de transfer naar harten met 2♥ na 2♦', () => {
      const verloop: Bid[] = [
        { type: BodType.Bod, niveau: 1, isSansAtout: true, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Ruiten, alert: true, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ];
      const context = bepaalBiedContext(verloop, { speler: 'north' });

      const bod = bepaalJacobyBod(openerHand, context);
      expect(bod).toBeDefined();
      expect(bod?.type).toBe(BodType.Bod);
      expect(bod?.niveau).toBe(2);
      expect(bod?.kleur).toBe(BiedKleur.Harten);
      expect(bod?.alert).toBe(false);
    });

    it('accepteert verplicht de transfer naar schoppen met 2♠ na 2♥', () => {
      const verloop: Bid[] = [
        { type: BodType.Bod, niveau: 1, isSansAtout: true, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, alert: true, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ];
      const context = bepaalBiedContext(verloop, { speler: 'north' });

      const bod = bepaalJacobyBod(openerHand, context);
      expect(bod).toBeDefined();
      expect(bod?.type).toBe(BodType.Bod);
      expect(bod?.niveau).toBe(2);
      expect(bod?.kleur).toBe(BiedKleur.Schoppen);
      expect(bod?.alert).toBe(false);
    });
  });

  describe('4. Integratie via kiesBieding', () => {
    it('kiesBieding selecteert autonoom 2♦ transfer voor bijbieder', () => {
      const verloop: Bid[] = [
        { type: BodType.Bod, niveau: 1, isSansAtout: true, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ];
      const context = bepaalBiedContext(verloop, { speler: 'south' });

      const bod = kiesBieding(transferHartenHand, context, undefined, STANDAARD_BIEDERMEIJER_ROOD);
      expect(bod.type).toBe(BodType.Bod);
      expect(bod.niveau).toBe(2);
      expect(bod.kleur).toBe(BiedKleur.Ruiten);
      expect(bod.alert).toBe(true);
    });
  });
});
