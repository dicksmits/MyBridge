import { describe, it, expect } from 'vitest';
import { Kaart, Kleur as CardsKleur, Rang, type Hand } from '../src/types/cards';
import { BodType, Kleur as BiedKleur, type Bid } from '../src/types/bidding';
import {
  MUIDERBERG_CONVENTIE,
  isMuiderbergSituation,
  bepaalMuiderbergBod,
} from '../src/engine/conventions/muiderbergConvention';
import { kiesBieding, bepaalBiedContext, STANDAARD_BIEDERMEIJER_ROOD } from '../src/engine/biddingEngine';

function k(kleur: CardsKleur, rang: Rang): Kaart {
  return { kleur, rang };
}

describe('Sessie 69 — Modulaire Muiderberg Conventie (Response Tree Architectuur)', () => {
  // Handen:
  // Muiderberg 2♥: 7 HCP, 5-kaart Harten, 4-kaart Klaveren (5-2-2-4)
  const muiderbergHartenHand: Hand = [
    k(CardsKleur.Harten, Rang.Vrouw),
    k(CardsKleur.Harten, Rang.Boer),
    k(CardsKleur.Harten, Rang.Acht),
    k(CardsKleur.Harten, Rang.Vijf),
    k(CardsKleur.Harten, Rang.Twee),
    k(CardsKleur.Klaveren, Rang.Heer),
    k(CardsKleur.Klaveren, Rang.Zes),
    k(CardsKleur.Klaveren, Rang.Vier),
    k(CardsKleur.Klaveren, Rang.Twee),
    k(CardsKleur.Schoppen, Rang.Zeven),
    k(CardsKleur.Schoppen, Rang.Drie),
    k(CardsKleur.Ruiten, Rang.Acht),
    k(CardsKleur.Ruiten, Rang.Twee),
  ];

  // Muiderberg 2♠: 8 HCP, 5-kaart Schoppen, 4-kaart Ruiten (5-2-4-2)
  const muiderbergSchoppenHand: Hand = [
    k(CardsKleur.Schoppen, Rang.Heer),
    k(CardsKleur.Schoppen, Rang.Boer),
    k(CardsKleur.Schoppen, Rang.Zeven),
    k(CardsKleur.Schoppen, Rang.Vier),
    k(CardsKleur.Schoppen, Rang.Twee),
    k(CardsKleur.Ruiten, Rang.Vrouw),
    k(CardsKleur.Ruiten, Rang.Acht),
    k(CardsKleur.Ruiten, Rang.Vijf),
    k(CardsKleur.Ruiten, Rang.Twee),
    k(CardsKleur.Harten, Rang.Boer),
    k(CardsKleur.Harten, Rang.Twee),
    k(CardsKleur.Klaveren, Rang.Zes),
    k(CardsKleur.Klaveren, Rang.Twee),
  ];

  // Geen Muiderberg: 12 HCP (te sterk voor Muiderberg)
  const sterkeHand: Hand = [
    k(CardsKleur.Harten, Rang.Aas),
    k(CardsKleur.Harten, Rang.Heer),
    k(CardsKleur.Harten, Rang.Boer),
    k(CardsKleur.Harten, Rang.Vijf),
    k(CardsKleur.Harten, Rang.Twee),
    k(CardsKleur.Klaveren, Rang.Heer),
    k(CardsKleur.Klaveren, Rang.Boer),
    k(CardsKleur.Klaveren, Rang.Vier),
    k(CardsKleur.Klaveren, Rang.Twee),
    k(CardsKleur.Schoppen, Rang.Zeven),
    k(CardsKleur.Schoppen, Rang.Drie),
    k(CardsKleur.Ruiten, Rang.Acht),
    k(CardsKleur.Ruiten, Rang.Twee),
  ];

  // Geen Muiderberg: 5-kaart Harten, maar geen 4-kaart minor (5-3-3-2)
  const zonderMinorHand: Hand = [
    k(CardsKleur.Harten, Rang.Vrouw),
    k(CardsKleur.Harten, Rang.Boer),
    k(CardsKleur.Harten, Rang.Acht),
    k(CardsKleur.Harten, Rang.Vijf),
    k(CardsKleur.Harten, Rang.Twee),
    k(CardsKleur.Schoppen, Rang.Heer),
    k(CardsKleur.Schoppen, Rang.Zes),
    k(CardsKleur.Schoppen, Rang.Twee),
    k(CardsKleur.Ruiten, Rang.Vrouw),
    k(CardsKleur.Ruiten, Rang.Zes),
    k(CardsKleur.Ruiten, Rang.Twee),
    k(CardsKleur.Klaveren, Rang.Acht),
    k(CardsKleur.Klaveren, Rang.Twee),
  ];

  describe('1. Trigger / appliesTo van Muiderberg', () => {
    it('detecteert openingsfase zonder voorafgaande biedingen', () => {
      const verloop: Bid[] = [];
      const context = bepaalBiedContext(verloop, { speler: 'north' });

      expect(isMuiderbergSituation(context)).toBe(true);
      expect(MUIDERBERG_CONVENTIE.appliesTo(context)).toBe(true);
    });

    it('detecteert openingsfase na gepaste voorgangers', () => {
      const verloop: Bid[] = [
        { type: BodType.Pas, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ];
      const context = bepaalBiedContext(verloop, { speler: 'south' });

      expect(isMuiderbergSituation(context)).toBe(true);
      expect(MUIDERBERG_CONVENTIE.appliesTo(context)).toBe(true);
    });

    it('triggert niet wanneer er al een bod is gedaan', () => {
      const verloop: Bid[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren, speler: 'north' },
      ];
      const context = bepaalBiedContext(verloop, { speler: 'east' });

      expect(isMuiderbergSituation(context)).toBe(false);
      expect(MUIDERBERG_CONVENTIE.appliesTo(context)).toBe(false);
    });
  });

  describe('2. Muiderberg Evaluatie & Response Tree', () => {
    it('opent 2♥ Muiderberg met 5-kaart harten + 4-kaart minor en 6-10 HCP', () => {
      const verloop: Bid[] = [];
      const context = bepaalBiedContext(verloop, { speler: 'north' });

      const bod = bepaalMuiderbergBod(muiderbergHartenHand, context);
      expect(bod).toBeDefined();
      expect(bod?.type).toBe(BodType.Bod);
      expect(bod?.niveau).toBe(2);
      expect(bod?.kleur).toBe(BiedKleur.Harten);
      expect(bod?.alert).toBe(true);
    });

    it('opent 2♠ Muiderberg met 5-kaart schoppen + 4-kaart minor en 6-10 HCP', () => {
      const verloop: Bid[] = [];
      const context = bepaalBiedContext(verloop, { speler: 'north' });

      const bod = bepaalMuiderbergBod(muiderbergSchoppenHand, context);
      expect(bod).toBeDefined();
      expect(bod?.type).toBe(BodType.Bod);
      expect(bod?.niveau).toBe(2);
      expect(bod?.kleur).toBe(BiedKleur.Schoppen);
      expect(bod?.alert).toBe(true);
    });

    it('geeft null voor een sterke hand (12 HCP)', () => {
      const verloop: Bid[] = [];
      const context = bepaalBiedContext(verloop, { speler: 'north' });

      const bod = bepaalMuiderbergBod(sterkeHand, context);
      expect(bod).toBeNull();
    });

    it('geeft null voor een hand zonder 4-kaart minor', () => {
      const verloop: Bid[] = [];
      const context = bepaalBiedContext(verloop, { speler: 'north' });

      const bod = bepaalMuiderbergBod(zonderMinorHand, context);
      expect(bod).toBeNull();
    });
  });

  describe('3. Integratie via kiesBieding', () => {
    it('kiesBieding selecteert autonoom 2♥ Muiderberg', () => {
      const verloop: Bid[] = [];
      const context = bepaalBiedContext(verloop, { speler: 'north' });

      const bod = kiesBieding(muiderbergHartenHand, context, undefined, STANDAARD_BIEDERMEIJER_ROOD);
      expect(bod.type).toBe(BodType.Bod);
      expect(bod.niveau).toBe(2);
      expect(bod.kleur).toBe(BiedKleur.Harten);
      expect(bod.alert).toBe(true);
    });
  });
});
