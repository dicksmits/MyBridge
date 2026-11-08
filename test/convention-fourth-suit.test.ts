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
  VIERDE_KLEUR_CONVENTIE,
  isFourthSuitSituation,
  isFourthSuitResponseSituation,
  bepaalVierdeKleurKleur,
} from '../src/engine/conventions/fourthSuitConvention';
import { bepaalBiedContext, kiesBieding } from '../src/engine/biddingEngine';

function c(kleur: CardsKleur, rang: Rang): Kaart {
  return { kleur, rang };
}

describe('Sessie 70 — Modulaire Conventie: De Vierde Kleur (WBF Law 40 / Biedermeijer Blauw Lesbrief 2)', () => {
  // Contextopbouw helper:
  // Veiling: 1♦ (Zuid) - Pas (West) - 1♥ (Noord) - Pas (Oost) - 2♣ (Zuid) - Pas (West)
  // Kleuren geboden: Ruiten, Harten, Klaveren. Vierde kleur: Schoppen.
  const verloop3Kleuren = [
    { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten },
    { type: BodType.Pas },
    { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
    { type: BodType.Pas },
    { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren },
    { type: BodType.Pas },
  ];
  const context3KleurenVoorResponder: BiedContext = bepaalBiedContext(verloop3Kleuren);

  // Na het 4e-kleurbod door Noord (2♠): Opener Zuid is weer aan beurt
  // Veiling: 1♦ - Pas - 1♥ - Pas - 2♣ - Pas - 2♠ - Pas
  const verloopNaVierdeKleur = [
    ...verloop3Kleuren,
    { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Schoppen, alert: true },
    { type: BodType.Pas },
  ];
  const contextVoorOpenerNaVierdeKleur: BiedContext = bepaalBiedContext(verloopNaVierdeKleur);

  describe('Trigger-detectie en identificatie van de vierde kleur', () => {
    it('identificeert correct de vierde ongeboden kleur uit 3 geboden kleuren', () => {
      const vierde = bepaalVierdeKleurKleur(context3KleurenVoorResponder);
      expect(vierde).toMatchObject({
        biedKleur: BiedKleur.Schoppen,
        cardsKleur: CardsKleur.Schoppen,
        laagsteNiveau: 2,
        eersteKleurResponder: BiedKleur.Harten,
        eersteKleurCards: CardsKleur.Harten,
      });
    });

    it('activeert appliesTo voor de responder na 3 geboden kleuren', () => {
      expect(isFourthSuitSituation(context3KleurenVoorResponder)).toBe(true);
      expect(VIERDE_KLEUR_CONVENTIE.appliesTo(context3KleurenVoorResponder)).toBe(true);
    });

    it('activeert appliesTo voor de opener na het 4e kleurbod van responder', () => {
      expect(isFourthSuitResponseSituation(contextVoorOpenerNaVierdeKleur)).toBe(true);
      expect(VIERDE_KLEUR_CONVENTIE.appliesTo(contextVoorOpenerNaVierdeKleur)).toBe(true);
    });

    it('activeert NIET als er nog geen 3 kleuren geboden zijn of als SA al geboden is', () => {
      const contextMetSA = bepaalBiedContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout },
        { type: BodType.Pas },
      ]);
      expect(VIERDE_KLEUR_CONVENTIE.appliesTo(contextMetSA)).toBe(false);

      const contextSlechts2Kleuren = bepaalBiedContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Ruiten },
        { type: BodType.Pas },
      ]);
      expect(VIERDE_KLEUR_CONVENTIE.appliesTo(contextSlechts2Kleuren)).toBe(false);
    });

    it('activeert NIET als tegenstander tussengeboden heeft (geen natuurlijk ongestoord verloop)', () => {
      const contextMetVolgbod = bepaalBiedContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Klaveren },
        { type: BodType.Pas },
      ]);
      expect(VIERDE_KLEUR_CONVENTIE.appliesTo(contextMetVolgbod)).toBe(false);
    });
  });

  describe('Responder biedt de Vierde Kleur (Mancheforcing Wachtbod)', () => {
    it('biedt de vierde kleur (2♠) met manchekracht (>= 11 HCP) als wachtbod', () => {
      // 11 HCP hand zonder fit in ruiten/klaveren en zonder zekere dekking in schoppen
      const hand: Hand = [
        c(CardsKleur.Schoppen, Rang.Acht),
        c(CardsKleur.Schoppen, Rang.Vier),
        c(CardsKleur.Harten, Rang.Aas),
        c(CardsKleur.Harten, Rang.Vrouw),
        c(CardsKleur.Harten, Rang.Boer),
        c(CardsKleur.Harten, Rang.Tien),
        c(CardsKleur.Harten, Rang.Twee),
        c(CardsKleur.Ruiten, Rang.Heer),
        c(CardsKleur.Ruiten, Rang.Negen),
        c(CardsKleur.Klaveren, Rang.Boer),
        c(CardsKleur.Klaveren, Rang.Zeven),
        c(CardsKleur.Klaveren, Rang.Vier),
        c(CardsKleur.Klaveren, Rang.Twee),
      ];

      const bod = VIERDE_KLEUR_CONVENTIE.evaluate(hand, context3KleurenVoorResponder);
      expect(bod).not.toBeNull();
      expect(bod).toEqual({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Schoppen,
        alert: true,
        uitleg: 'Vierde kleur: mancheforcing wachtbod',
      });
    });

    it('biedt GEEN vierde kleur als responder te zwak is (< 10 HCP)', () => {
      const zwakkeHand: Hand = [
        c(CardsKleur.Schoppen, Rang.Acht),
        c(CardsKleur.Schoppen, Rang.Vier),
        c(CardsKleur.Harten, Rang.Boer),
        c(CardsKleur.Harten, Rang.Tien),
        c(CardsKleur.Harten, Rang.Zeven),
        c(CardsKleur.Harten, Rang.Vier),
        c(CardsKleur.Harten, Rang.Twee),
        c(CardsKleur.Ruiten, Rang.Vrouw),
        c(CardsKleur.Ruiten, Rang.Negen),
        c(CardsKleur.Klaveren, Rang.Boer),
        c(CardsKleur.Klaveren, Rang.Zeven),
        c(CardsKleur.Klaveren, Rang.Vier),
        c(CardsKleur.Klaveren, Rang.Twee),
      ];
      const bod = VIERDE_KLEUR_CONVENTIE.evaluate(zwakkeHand, context3KleurenVoorResponder);
      expect(bod).toBeNull();
    });
  });

  describe('Opener reactie via Response Tree na de Vierde Kleur', () => {
    it('Prioriteit 1: Toont driekaart steun in responder’s eerste kleur (3♥ na 2♠, of 2♠ na 2♥ conform Law 18E)', () => {
      // Opener heeft geopend met 1♦, daarna 2♣ geboden.
      // Responder bood 2♠ (4e kleur). Harten heeft lagere rang dan Schoppen (Law 18E),
      // dus steun moet op 3-hoogte (3♥) worden geboden.
      const openerHandMet3krtHarten: Hand = [
        c(CardsKleur.Schoppen, Rang.Twee),
        c(CardsKleur.Harten, Rang.Aas),
        c(CardsKleur.Harten, Rang.Acht),
        c(CardsKleur.Harten, Rang.Drie),
        c(CardsKleur.Ruiten, Rang.Aas),
        c(CardsKleur.Ruiten, Rang.Heer),
        c(CardsKleur.Ruiten, Rang.Tien),
        c(CardsKleur.Ruiten, Rang.Vier),
        c(CardsKleur.Ruiten, Rang.Twee),
        c(CardsKleur.Klaveren, Rang.Heer),
        c(CardsKleur.Klaveren, Rang.Vrouw),
        c(CardsKleur.Klaveren, Rang.Zes),
        c(CardsKleur.Klaveren, Rang.Twee),
      ];

      const bod = VIERDE_KLEUR_CONVENTIE.evaluate(openerHandMet3krtHarten, contextVoorOpenerNaVierdeKleur);
      expect(bod).not.toBeNull();
      expect(bod?.type).toBe(BodType.Bod);
      expect(bod?.kleur).toBe(BiedKleur.Harten);
      expect(bod?.niveau).toBe(3);
      expect(bod?.uitleg).toContain('3-kaart steun');

      // Variant waarbij responder eerst 1♠ bood en 4e kleur 2♥ is:
      // Veiling: 1♦ - Pas - 1♠ - Pas - 2♣ - Pas - 2♥ - Pas
      // Omdat Schoppen hoger is dan Harten (Law 18E), kan 2♠ op niveau 2!
      const contextMet2HartenVierdeKleur = bepaalBiedContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, alert: true },
        { type: BodType.Pas },
      ]);

      const openerHandMet3krtSchoppen: Hand = [
        c(CardsKleur.Schoppen, Rang.Aas),
        c(CardsKleur.Schoppen, Rang.Acht),
        c(CardsKleur.Schoppen, Rang.Drie),
        c(CardsKleur.Harten, Rang.Twee),
        c(CardsKleur.Ruiten, Rang.Aas),
        c(CardsKleur.Ruiten, Rang.Heer),
        c(CardsKleur.Ruiten, Rang.Tien),
        c(CardsKleur.Ruiten, Rang.Vier),
        c(CardsKleur.Ruiten, Rang.Twee),
        c(CardsKleur.Klaveren, Rang.Heer),
        c(CardsKleur.Klaveren, Rang.Vrouw),
        c(CardsKleur.Klaveren, Rang.Zes),
        c(CardsKleur.Klaveren, Rang.Twee),
      ];

      const bod2 = VIERDE_KLEUR_CONVENTIE.evaluate(openerHandMet3krtSchoppen, contextMet2HartenVierdeKleur);
      expect(bod2).not.toBeNull();
      expect(bod2?.type).toBe(BodType.Bod);
      expect(bod2?.kleur).toBe(BiedKleur.Schoppen);
      expect(bod2?.niveau).toBe(2);
      expect(bod2?.uitleg).toContain('3-kaart steun');
    });

    it('Prioriteit 2: Biedt Sans Atout (2SA) met stopper in de vierde kleur (♠) zonder 3-kaart ♥', () => {
      // Opener heeft 2 harten (geen 3-kaart) en een stopper in ♠ (bijv. Kxx of Ax)
      const openerHandMetStopperInVierdeKleur: Hand = [
        c(CardsKleur.Schoppen, Rang.Heer),
        c(CardsKleur.Schoppen, Rang.Boer),
        c(CardsKleur.Schoppen, Rang.Zeven),
        c(CardsKleur.Harten, Rang.Acht),
        c(CardsKleur.Harten, Rang.Drie),
        c(CardsKleur.Ruiten, Rang.Aas),
        c(CardsKleur.Ruiten, Rang.Heer),
        c(CardsKleur.Ruiten, Rang.Tien),
        c(CardsKleur.Ruiten, Rang.Vier),
        c(CardsKleur.Ruiten, Rang.Twee),
        c(CardsKleur.Klaveren, Rang.Vrouw),
        c(CardsKleur.Klaveren, Rang.Zes),
        c(CardsKleur.Klaveren, Rang.Twee),
      ];

      const bod = VIERDE_KLEUR_CONVENTIE.evaluate(openerHandMetStopperInVierdeKleur, contextVoorOpenerNaVierdeKleur);
      expect(bod).not.toBeNull();
      expect(bod?.type).toBe(BodType.Bod);
      expect(bod?.kleur).toBe(BiedKleur.SansAtout);
      expect(bod?.niveau).toBe(2);
      expect(bod?.uitleg).toContain('stopper in vierde kleur');
    });

    it('Prioriteit 3: Herhaalt eigen kleur (3♦) met extra lengte (6-kaart) als geen 3-kaart ♥ en geen stopper ♠', () => {
      // 6 ruiten, 4 klaveren, 2 harten, 1 schoppen (waardeloos)
      const openerHandMetExtraLengte: Hand = [
        c(CardsKleur.Schoppen, Rang.Drie),
        c(CardsKleur.Harten, Rang.Acht),
        c(CardsKleur.Harten, Rang.Twee),
        c(CardsKleur.Ruiten, Rang.Aas),
        c(CardsKleur.Ruiten, Rang.Heer),
        c(CardsKleur.Ruiten, Rang.Boer),
        c(CardsKleur.Ruiten, Rang.Tien),
        c(CardsKleur.Ruiten, Rang.Vier),
        c(CardsKleur.Ruiten, Rang.Twee),
        c(CardsKleur.Klaveren, Rang.Heer),
        c(CardsKleur.Klaveren, Rang.Vrouw),
        c(CardsKleur.Klaveren, Rang.Zes),
        c(CardsKleur.Klaveren, Rang.Twee),
      ];

      const bod = VIERDE_KLEUR_CONVENTIE.evaluate(openerHandMetExtraLengte, contextVoorOpenerNaVierdeKleur);
      expect(bod).not.toBeNull();
      expect(bod?.type).toBe(BodType.Bod);
      expect(bod?.kleur).toBe(BiedKleur.Ruiten);
      expect(bod?.niveau).toBe(3);
      expect(bod?.uitleg).toContain('extra lengte');
    });
  });

  describe('Integratie met kiesBieding', () => {
    it('kiesBieding kiest autonoom het 4e-kleurbod voor de responder', () => {
      const responderHand: Hand = [
        c(CardsKleur.Schoppen, Rang.Acht),
        c(CardsKleur.Schoppen, Rang.Vier),
        c(CardsKleur.Harten, Rang.Aas),
        c(CardsKleur.Harten, Rang.Vrouw),
        c(CardsKleur.Harten, Rang.Boer),
        c(CardsKleur.Harten, Rang.Tien),
        c(CardsKleur.Harten, Rang.Twee),
        c(CardsKleur.Ruiten, Rang.Heer),
        c(CardsKleur.Ruiten, Rang.Negen),
        c(CardsKleur.Klaveren, Rang.Boer),
        c(CardsKleur.Klaveren, Rang.Zeven),
        c(CardsKleur.Klaveren, Rang.Vier),
        c(CardsKleur.Klaveren, Rang.Twee),
      ];

      const gekozen = kiesBieding(responderHand, context3KleurenVoorResponder);
      expect(gekozen.type).toBe(BodType.Bod);
      expect(gekozen.kleur).toBe(BiedKleur.Schoppen);
      expect(gekozen.niveau).toBe(2);
      expect(gekozen.alert).toBe(true);
    });
  });
});
