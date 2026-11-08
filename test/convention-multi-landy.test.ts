import { describe, it, expect } from 'vitest';
import {
  MULTI_LANDY_CONVENTIE,
  isMultiLandySituation,
  isMultiLandyOvercallSituation,
  isMultiLandyResponseSituation,
  bepaalMultiLandyBod,
  bepaalMultiLandyAntwoord,
} from '../src/engine/conventions/multiLandyConvention';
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

describe('Sessie 76 — Multi Landy Conventie tegen een 1SA-Opening', () => {
  // Hand 1: 2♣ Landy (5 ♠, 4 ♥, 10 HCP)
  const landyHand: Kaart[] = [
    maakKaart(Kleur.Schoppen, Rang.Heer),
    maakKaart(Kleur.Schoppen, Rang.Boer),
    maakKaart(Kleur.Schoppen, Rang.Tien),
    maakKaart(Kleur.Schoppen, Rang.Acht),
    maakKaart(Kleur.Schoppen, Rang.Vier),
    maakKaart(Kleur.Harten, Rang.Aas),
    maakKaart(Kleur.Harten, Rang.Vrouw),
    maakKaart(Kleur.Harten, Rang.Zes),
    maakKaart(Kleur.Harten, Rang.Twee),
    maakKaart(Kleur.Ruiten, Rang.Negen),
    maakKaart(Kleur.Ruiten, Rang.Drie),
    maakKaart(Kleur.Klaveren, Rang.Zeven),
    maakKaart(Kleur.Klaveren, Rang.Twee),
  ];

  // Hand 2: 2♦ Multi 2♦ (6-kaart Harten, 7 HCP)
  const multi2DartenHand: Kaart[] = [
    maakKaart(Kleur.Harten, Rang.Heer),
    maakKaart(Kleur.Harten, Rang.Vrouw),
    maakKaart(Kleur.Harten, Rang.Tien),
    maakKaart(Kleur.Harten, Rang.Zeven),
    maakKaart(Kleur.Harten, Rang.Vier),
    maakKaart(Kleur.Harten, Rang.Twee),
    maakKaart(Kleur.Schoppen, Rang.Negen),
    maakKaart(Kleur.Schoppen, Rang.Drie),
    maakKaart(Kleur.Ruiten, Rang.Boer),
    maakKaart(Kleur.Ruiten, Rang.Acht),
    maakKaart(Kleur.Ruiten, Rang.Vier),
    maakKaart(Kleur.Klaveren, Rang.Zes),
    maakKaart(Kleur.Klaveren, Rang.Drie),
  ];

  // Hand 3: 2♦ Multi 2♦ (6-kaart Schoppen, 7 HCP)
  const multi2DSchoppenHand: Kaart[] = [
    maakKaart(Kleur.Schoppen, Rang.Heer),
    maakKaart(Kleur.Schoppen, Rang.Vrouw),
    maakKaart(Kleur.Schoppen, Rang.Tien),
    maakKaart(Kleur.Schoppen, Rang.Zeven),
    maakKaart(Kleur.Schoppen, Rang.Vier),
    maakKaart(Kleur.Schoppen, Rang.Twee),
    maakKaart(Kleur.Harten, Rang.Negen),
    maakKaart(Kleur.Harten, Rang.Drie),
    maakKaart(Kleur.Ruiten, Rang.Boer),
    maakKaart(Kleur.Ruiten, Rang.Acht),
    maakKaart(Kleur.Ruiten, Rang.Vier),
    maakKaart(Kleur.Klaveren, Rang.Zes),
    maakKaart(Kleur.Klaveren, Rang.Drie),
  ];

  // Hand 4: 2♥ Muiderberg (5-kaart Harten + 4-kaart Klaveren, 8 HCP)
  const muiderbergHartenHand: Kaart[] = [
    maakKaart(Kleur.Harten, Rang.Heer),
    maakKaart(Kleur.Harten, Rang.Vrouw),
    maakKaart(Kleur.Harten, Rang.Boer),
    maakKaart(Kleur.Harten, Rang.Zeven),
    maakKaart(Kleur.Harten, Rang.Drie),
    maakKaart(Kleur.Klaveren, Rang.Aas),
    maakKaart(Kleur.Klaveren, Rang.Zes),
    maakKaart(Kleur.Klaveren, Rang.Vier),
    maakKaart(Kleur.Klaveren, Rang.Twee),
    maakKaart(Kleur.Schoppen, Rang.Negen),
    maakKaart(Kleur.Schoppen, Rang.Twee),
    maakKaart(Kleur.Ruiten, Rang.Acht),
    maakKaart(Kleur.Ruiten, Rang.Drie),
  ];

  // Hand 5: 2♠ Muiderberg (5-kaart Schoppen + 4-kaart Ruiten, 8 HCP)
  const muiderbergSchoppenHand: Kaart[] = [
    maakKaart(Kleur.Schoppen, Rang.Heer),
    maakKaart(Kleur.Schoppen, Rang.Vrouw),
    maakKaart(Kleur.Schoppen, Rang.Boer),
    maakKaart(Kleur.Schoppen, Rang.Zeven),
    maakKaart(Kleur.Schoppen, Rang.Drie),
    maakKaart(Kleur.Ruiten, Rang.Aas),
    maakKaart(Kleur.Ruiten, Rang.Zes),
    maakKaart(Kleur.Ruiten, Rang.Vier),
    maakKaart(Kleur.Ruiten, Rang.Twee),
    maakKaart(Kleur.Harten, Rang.Negen),
    maakKaart(Kleur.Harten, Rang.Twee),
    maakKaart(Kleur.Klaveren, Rang.Acht),
    maakKaart(Kleur.Klaveren, Rang.Drie),
  ];

  // Hand 6: 2SA Unusual 2SA (5-5 minors, 9 HCP)
  const unusual2SaHand: Kaart[] = [
    maakKaart(Kleur.Klaveren, Rang.Heer),
    maakKaart(Kleur.Klaveren, Rang.Vrouw),
    maakKaart(Kleur.Klaveren, Rang.Tien),
    maakKaart(Kleur.Klaveren, Rang.Zes),
    maakKaart(Kleur.Klaveren, Rang.Drie),
    maakKaart(Kleur.Ruiten, Rang.Aas),
    maakKaart(Kleur.Ruiten, Rang.Boer),
    maakKaart(Kleur.Ruiten, Rang.Zeven),
    maakKaart(Kleur.Ruiten, Rang.Vier),
    maakKaart(Kleur.Ruiten, Rang.Twee),
    maakKaart(Kleur.Schoppen, Rang.Negen),
    maakKaart(Kleur.Schoppen, Rang.Zes),
    maakKaart(Kleur.Harten, Rang.Vier),
  ];

  describe('1. Triggers & Overcall evaluatie', () => {
    it('appliesTo detecteert Multi Landy situatie na 1SA opening', () => {
      const context = maakContext({
        biedverloop: [
          { type: BodType.Bod, niveau: 1, isSansAtout: true, speler: 'east' },
        ],
        ronde: 'volgbod',
      });

      expect(isMultiLandySituation(context)).toBe(true);
      expect(isMultiLandyOvercallSituation(context)).toBe(true);
      expect(MULTI_LANDY_CONVENTIE.appliesTo(context)).toBe(true);
    });

    it('detecteert Multi Landy response situatie', () => {
      const context = maakContext({
        biedverloop: [
          { type: BodType.Bod, niveau: 1, isSansAtout: true, speler: 'east' },
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren, speler: 'south', alert: true },
          { type: BodType.Pas, speler: 'west' },
        ],
        ronde: 'eerste_antwoord',
      });

      expect(isMultiLandyResponseSituation(context)).toBe(true);
    });

    it('bepaalt 2♣ Landy met minstens 4-4 in de hoge kleuren', () => {
      const context = maakContext({
        biedverloop: [
          { type: BodType.Bod, niveau: 1, isSansAtout: true, speler: 'east' },
        ],
        ronde: 'volgbod',
      });

      const bod = bepaalMultiLandyBod(landyHand, context);
      expect(bod).not.toBeNull();
      expect(bod?.type).toBe(BodType.Bod);
      expect(bod?.niveau).toBe(2);
      expect(bod?.kleur).toBe(BiedKleur.Klaveren);
      expect(bod?.alert).toBe(true);
      expect(bod?.uitleg).toContain('Multi Landy');
      expect(bod?.uitleg).toContain('2♣');

      // Test ook met kiesBieding
      const autBod = kiesBieding(landyHand, context);
      expect(autBod.niveau).toBe(2);
      expect(autBod.kleur).toBe(BiedKleur.Klaveren);
    });

    it('bepaalt 2♦ Multi met een 6-kaart in Harten of Schoppen', () => {
      const context = maakContext({
        biedverloop: [
          { type: BodType.Bod, niveau: 1, isSansAtout: true, speler: 'east' },
        ],
        ronde: 'volgbod',
      });

      const bodHarten = bepaalMultiLandyBod(multi2DartenHand, context);
      expect(bodHarten?.kleur).toBe(BiedKleur.Ruiten);

      const bodSchoppen = bepaalMultiLandyBod(multi2DSchoppenHand, context);
      expect(bodSchoppen?.kleur).toBe(BiedKleur.Ruiten);
    });

    it('bepaalt 2♥ Muiderberg met 5-kaart ♥ en 4-kaart minor', () => {
      const context = maakContext({
        biedverloop: [
          { type: BodType.Bod, niveau: 1, isSansAtout: true, speler: 'east' },
        ],
        ronde: 'volgbod',
      });

      const bod = bepaalMultiLandyBod(muiderbergHartenHand, context);
      expect(bod).not.toBeNull();
      expect(bod?.type).toBe(BodType.Bod);
      expect(bod?.niveau).toBe(2);
      expect(bod?.kleur).toBe(BiedKleur.Harten);
      expect(bod?.alert).toBe(true);
      expect(bod?.uitleg).toContain('Muiderberg');
    });

    it('bepaalt 2♠ Muiderberg met 5-kaart ♠ en 4-kaart minor', () => {
      const context = maakContext({
        biedverloop: [
          { type: BodType.Bod, niveau: 1, isSansAtout: true, speler: 'east' },
        ],
        ronde: 'volgbod',
      });

      const bod = bepaalMultiLandyBod(muiderbergSchoppenHand, context);
      expect(bod).not.toBeNull();
      expect(bod?.type).toBe(BodType.Bod);
      expect(bod?.niveau).toBe(2);
      expect(bod?.kleur).toBe(BiedKleur.Schoppen);
      expect(bod?.alert).toBe(true);
      expect(bod?.uitleg).toContain('Muiderberg');
    });

    it('bepaalt 2SA Unusual met 5-5 in de lage kleuren', () => {
      const context = maakContext({
        biedverloop: [
          { type: BodType.Bod, niveau: 1, isSansAtout: true, speler: 'east' },
        ],
        ronde: 'volgbod',
      });

      const bod = bepaalMultiLandyBod(unusual2SaHand, context);
      expect(bod).not.toBeNull();
      expect(bod?.type).toBe(BodType.Bod);
      expect(bod?.niveau).toBe(2);
      expect(bod?.kleur).toBe(BiedKleur.SansAtout);
      expect(bod?.alert).toBe(true);
      expect(bod?.uitleg).toContain('Unusual 2SA');
    });
  });

  describe('2. Responder Antwoorden', () => {
    it('responder kiest 2♥ (pas of corrigeer) na 2♦ Multi 2♦', () => {
      const context = maakContext({
        biedverloop: [
          { type: BodType.Bod, niveau: 1, isSansAtout: true, speler: 'east' },
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Ruiten, speler: 'south', alert: true },
          { type: BodType.Pas, speler: 'west' },
        ],
        ronde: 'eerste_antwoord',
      });

      const responderHand: Kaart[] = [
        maakKaart(Kleur.Schoppen, Rang.Tien),
        maakKaart(Kleur.Schoppen, Rang.Acht),
        maakKaart(Kleur.Harten, Rang.Vrouw),
        maakKaart(Kleur.Harten, Rang.Zes),
        maakKaart(Kleur.Harten, Rang.Vier),
        maakKaart(Kleur.Ruiten, Rang.Heer),
        maakKaart(Kleur.Ruiten, Rang.Zeven),
        maakKaart(Kleur.Ruiten, Rang.Drie),
        maakKaart(Kleur.Klaveren, Rang.Boer),
        maakKaart(Kleur.Klaveren, Rang.Acht),
        maakKaart(Kleur.Klaveren, Rang.Vijf),
        maakKaart(Kleur.Klaveren, Rang.Twee),
        maakKaart(Kleur.Klaveren, Rang.Drie),
      ];

      const antwoord = bepaalMultiLandyAntwoord(responderHand, context);
      expect(antwoord).not.toBeNull();
      expect(antwoord?.type).toBe(BodType.Bod);
      expect(antwoord?.niveau).toBe(2);
      expect(antwoord?.kleur).toBe(BiedKleur.Harten);
      expect(antwoord?.uitleg).toContain('pas-of-corrigeer');
    });

    it('responder antwoordt 2SA op 2♥ Muiderberg om minor op te vragen', () => {
      const context = maakContext({
        biedverloop: [
          { type: BodType.Bod, niveau: 1, isSansAtout: true, speler: 'east' },
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, speler: 'south', alert: true },
          { type: BodType.Pas, speler: 'west' },
        ],
        ronde: 'eerste_antwoord',
      });

      const responderSterk: Kaart[] = [
        maakKaart(Kleur.Schoppen, Rang.Aas),
        maakKaart(Kleur.Schoppen, Rang.Heer),
        maakKaart(Kleur.Schoppen, Rang.Vrouw),
        maakKaart(Kleur.Harten, Rang.Aas),
        maakKaart(Kleur.Harten, Rang.Heer),
        maakKaart(Kleur.Ruiten, Rang.Heer),
        maakKaart(Kleur.Ruiten, Rang.Vrouw),
        maakKaart(Kleur.Ruiten, Rang.Tien),
        maakKaart(Kleur.Klaveren, Rang.Aas),
        maakKaart(Kleur.Klaveren, Rang.Heer),
        maakKaart(Kleur.Klaveren, Rang.Tien),
        maakKaart(Kleur.Klaveren, Rang.Vier),
        maakKaart(Kleur.Klaveren, Rang.Drie),
      ];

      const antwoord = bepaalMultiLandyAntwoord(responderSterk, context);
      expect(antwoord).not.toBeNull();
      expect(antwoord?.type).toBe(BodType.Bod);
      expect(antwoord?.niveau).toBe(2);
      expect(antwoord?.kleur).toBe(BiedKleur.SansAtout);
    });
  });

  describe('3. Integratie in Modulaire Conventielijst', () => {
    it('bevat MULTI_LANDY_CONVENTIE in ALLE_MODULAIRE_CONVENTIES', () => {
      const ids = ALLE_MODULAIRE_CONVENTIES.map((c) => c.id);
      expect(ids).toContain('multi_landy');
    });
  });
});
