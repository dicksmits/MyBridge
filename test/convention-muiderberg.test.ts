import { describe, it, expect } from 'vitest';
import { Kaart, Kleur as CardsKleur, Rang, type Hand } from '../src/types/cards';
import { BodType, Kleur as BiedKleur, type Bid } from '../src/types/bidding';
import {
  MUIDERBERG_CONVENTIE,
  isMuiderbergSituation,
  isMuiderbergResponseSituation,
  isMuiderbergOpenerRebidSituation,
  bepaalMuiderbergBod,
  bepaalMuiderbergAntwoord,
  bepaalMuiderbergOpenerHerbieding,
} from '../src/engine/conventions/muiderbergConvention';
import { kiesBieding, bepaalBiedContext, STANDAARD_BIEDERMEIJER_ROOD } from '../src/engine/biddingEngine';

function k(kleur: CardsKleur, rang: Rang): Kaart {
  return { kleur, rang };
}

describe('Sessie 71 — De Muiderbergse 2♥- en 2♠-Opening & Response Trees (WBF Law 40 / Biedermeijer Rood Lesbrief 1)', () => {
  // Handen voor Muiderberg Opening:
  // Muiderberg 2♥: 7 HCP, 5-kaart Harten, 4-kaart Klaveren (5-2-2-4)
  const muiderbergHartenHandMetKlaveren: Hand = [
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

  // Muiderberg 2♥: 8 HCP, 5-kaart Harten, 4-kaart Ruiten (2-5-4-2)
  const muiderbergHartenHandMetRuiten: Hand = [
    k(CardsKleur.Schoppen, Rang.Zeven),
    k(CardsKleur.Schoppen, Rang.Drie),
    k(CardsKleur.Harten, Rang.Vrouw),
    k(CardsKleur.Harten, Rang.Boer),
    k(CardsKleur.Harten, Rang.Acht),
    k(CardsKleur.Harten, Rang.Vijf),
    k(CardsKleur.Harten, Rang.Twee),
    k(CardsKleur.Ruiten, Rang.Heer),
    k(CardsKleur.Ruiten, Rang.Acht),
    k(CardsKleur.Ruiten, Rang.Vijf),
    k(CardsKleur.Ruiten, Rang.Twee),
    k(CardsKleur.Klaveren, Rang.Zes),
    k(CardsKleur.Klaveren, Rang.Twee),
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

  // Handen voor Responder:
  // Sterk 16 HCP voor 2SA vraagbod (mancheforcing)
  const responder2SAHand: Hand = [
    k(CardsKleur.Schoppen, Rang.Aas),
    k(CardsKleur.Schoppen, Rang.Heer),
    k(CardsKleur.Harten, Rang.Heer),
    k(CardsKleur.Harten, Rang.Vrouw),
    k(CardsKleur.Ruiten, Rang.Aas),
    k(CardsKleur.Ruiten, Rang.Boer),
    k(CardsKleur.Ruiten, Rang.Drie),
    k(CardsKleur.Klaveren, Rang.Aas),
    k(CardsKleur.Klaveren, Rang.Tien),
    k(CardsKleur.Klaveren, Rang.Zeven),
    k(CardsKleur.Klaveren, Rang.Vier),
    k(CardsKleur.Klaveren, Rang.Drie),
    k(CardsKleur.Klaveren, Rang.Twee),
  ];

  // Barrage hand met 4-kaart fit en 5 HCP (voor 3♥ barrage)
  const responderBarrageHand: Hand = [
    k(CardsKleur.Schoppen, Rang.Twee),
    k(CardsKleur.Schoppen, Rang.Drie),
    k(CardsKleur.Harten, Rang.Tien),
    k(CardsKleur.Harten, Rang.Acht),
    k(CardsKleur.Harten, Rang.Zes),
    k(CardsKleur.Harten, Rang.Drie),
    k(CardsKleur.Ruiten, Rang.Boer),
    k(CardsKleur.Ruiten, Rang.Acht),
    k(CardsKleur.Ruiten, Rang.Drie),
    k(CardsKleur.Klaveren, Rang.Vrouw),
    k(CardsKleur.Klaveren, Rang.Zes),
    k(CardsKleur.Klaveren, Rang.Vier),
    k(CardsKleur.Klaveren, Rang.Twee),
  ];

  // Manchebod hand met 4-kaart fit en 13 HCP (voor 4♥)
  const responderMancheHand: Hand = [
    k(CardsKleur.Schoppen, Rang.Aas),
    k(CardsKleur.Schoppen, Rang.Drie),
    k(CardsKleur.Harten, Rang.Heer),
    k(CardsKleur.Harten, Rang.Tien),
    k(CardsKleur.Harten, Rang.Acht),
    k(CardsKleur.Harten, Rang.Drie),
    k(CardsKleur.Ruiten, Rang.Heer),
    k(CardsKleur.Ruiten, Rang.Vrouw),
    k(CardsKleur.Ruiten, Rang.Drie),
    k(CardsKleur.Klaveren, Rang.Boer),
    k(CardsKleur.Klaveren, Rang.Zes),
    k(CardsKleur.Klaveren, Rang.Vier),
    k(CardsKleur.Klaveren, Rang.Twee),
  ];

  // Converterend bod: 8 HCP, steun voor beide minors (bijv. 3-3 of 4-3 in minor), geen fit in harten (voor 3♣ pass of corrigeer)
  const responderConverterendHand: Hand = [
    k(CardsKleur.Schoppen, Rang.Boer),
    k(CardsKleur.Schoppen, Rang.Acht),
    k(CardsKleur.Harten, Rang.Twee),
    k(CardsKleur.Ruiten, Rang.Vrouw),
    k(CardsKleur.Ruiten, Rang.Tien),
    k(CardsKleur.Ruiten, Rang.Zes),
    k(CardsKleur.Ruiten, Rang.Drie),
    k(CardsKleur.Klaveren, Rang.Heer),
    k(CardsKleur.Klaveren, Rang.Negen),
    k(CardsKleur.Klaveren, Rang.Zeven),
    k(CardsKleur.Klaveren, Rang.Vier),
    k(CardsKleur.Klaveren, Rang.Drie),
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

    it('triggert niet wanneer er al een bod is gedaan dat geen Muiderberg is', () => {
      const verloop: Bid[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren, speler: 'north' },
      ];
      const context = bepaalBiedContext(verloop, { speler: 'east' });

      expect(isMuiderbergSituation(context)).toBe(false);
      expect(MUIDERBERG_CONVENTIE.appliesTo(context)).toBe(false);
    });

    it('activeert isMuiderbergResponseSituation voor partner na 2♥/2♠ opening en pas', () => {
      const verloopNa2H = [
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, alert: true },
        { type: BodType.Pas },
      ];
      const context = bepaalBiedContext(verloopNa2H);
      expect(isMuiderbergResponseSituation(context)).toBe(true);
      expect(MUIDERBERG_CONVENTIE.appliesTo(context)).toBe(true);
    });

    it('activeert isMuiderbergOpenerRebidSituation voor opener na 2♥ - Pas - 2SA - Pas', () => {
      const verloopNa2SA = [
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, alert: true },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.SansAtout, alert: true },
        { type: BodType.Pas },
      ];
      const context = bepaalBiedContext(verloopNa2SA);
      expect(isMuiderbergOpenerRebidSituation(context)).toBe(true);
      expect(MUIDERBERG_CONVENTIE.appliesTo(context)).toBe(true);
    });
  });

  describe('2. Muiderberg Opening Evaluatie', () => {
    it('opent 2♥ Muiderberg met 5-kaart harten + 4-kaart minor en 6-10 HCP', () => {
      const verloop: Bid[] = [];
      const context = bepaalBiedContext(verloop, { speler: 'north' });

      const bod = bepaalMuiderbergBod(muiderbergHartenHandMetKlaveren, context);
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

  describe('3. Response Tree: Antwoorden van de Partner na Muiderberg', () => {
    const contextNa2H = bepaalBiedContext([
      { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, alert: true },
      { type: BodType.Pas },
    ]);

    it('Partner biedt 2SA (Mancheforcing vraagbod) met sterke hand (>= 15 HCP)', () => {
      const bod = bepaalMuiderbergAntwoord(responder2SAHand, contextNa2H);
      expect(bod).not.toBeNull();
      expect(bod).toEqual({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.SansAtout,
        alert: true,
        uitleg: '2SA: Mancheforcing vraagbod naar de lage kleur van Muiderberg opener',
      });
    });

    it('Partner biedt 3♥ (Barrage / Preëmptief) met troeffit en zwakke hand (< 10 HCP)', () => {
      const bod = bepaalMuiderbergAntwoord(responderBarrageHand, contextNa2H);
      expect(bod).not.toBeNull();
      expect(bod).toEqual({
        type: BodType.Bod,
        niveau: 3,
        kleur: BiedKleur.Harten,
        uitleg: '3♥: Barrage/preëmptieve verhoging na Muiderberg',
      });
    });

    it('Partner biedt 4♥ (Direct manchebod / Eindbod) met 4-kaart fit en manchekracht (>= 11 HCP)', () => {
      const bod = bepaalMuiderbergAntwoord(responderMancheHand, contextNa2H);
      expect(bod).not.toBeNull();
      expect(bod).toEqual({
        type: BodType.Bod,
        niveau: 4,
        kleur: BiedKleur.Harten,
        uitleg: '4♥: Direct manchebod (eindbod) na Muiderberg',
      });
    });

    it('Partner biedt 3♣ (Pass of corrigeer) met steun voor de minors en zonder hoge fit', () => {
      const bod = bepaalMuiderbergAntwoord(responderConverterendHand, contextNa2H);
      expect(bod).not.toBeNull();
      expect(bod).toEqual({
        type: BodType.Bod,
        niveau: 3,
        kleur: BiedKleur.Klaveren,
        alert: true,
        uitleg: '3♣: Pass of corrigeer (steun voor de lage kleuren)',
      });
    });
  });

  describe('4. Opener Herbieding na Response', () => {
    it('Opener toont 3♣ (klaveren minor) na partner’s 2SA vraagbod', () => {
      const contextNa2SA = bepaalBiedContext([
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, alert: true },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.SansAtout, alert: true },
        { type: BodType.Pas },
      ]);

      const bod = bepaalMuiderbergOpenerHerbieding(muiderbergHartenHandMetKlaveren, contextNa2SA);
      expect(bod).not.toBeNull();
      expect(bod).toEqual({
        type: BodType.Bod,
        niveau: 3,
        kleur: BiedKleur.Klaveren,
        uitleg: '3♣: Toont 4+-kaart klaveren als tweede kleur',
      });
    });

    it('Opener toont 3♦ (ruiten minor) na partner’s 2SA vraagbod', () => {
      const contextNa2SA = bepaalBiedContext([
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, alert: true },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.SansAtout, alert: true },
        { type: BodType.Pas },
      ]);

      const bod = bepaalMuiderbergOpenerHerbieding(muiderbergHartenHandMetRuiten, contextNa2SA);
      expect(bod).not.toBeNull();
      expect(bod).toEqual({
        type: BodType.Bod,
        niveau: 3,
        kleur: BiedKleur.Ruiten,
        uitleg: '3♦: Toont 4+-kaart ruiten als tweede kleur',
      });
    });

    it('Opener past na 3♣ converterend als zijn minor klaveren is', () => {
      const contextNa3C = bepaalBiedContext([
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, alert: true },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Klaveren, alert: true },
        { type: BodType.Pas },
      ]);

      const bod = bepaalMuiderbergOpenerHerbieding(muiderbergHartenHandMetKlaveren, contextNa3C);
      expect(bod).not.toBeNull();
      expect(bod?.type).toBe(BodType.Pas);
      expect(bod?.uitleg).toContain('Pas op 3♣ (klaveren is tweede kleur)');
    });

    it('Opener corrigeert naar 3♦ na 3♣ converterend als zijn minor ruiten is', () => {
      const contextNa3C = bepaalBiedContext([
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, alert: true },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Klaveren, alert: true },
        { type: BodType.Pas },
      ]);

      const bod = bepaalMuiderbergOpenerHerbieding(muiderbergHartenHandMetRuiten, contextNa3C);
      expect(bod).not.toBeNull();
      expect(bod).toEqual({
        type: BodType.Bod,
        niveau: 3,
        kleur: BiedKleur.Ruiten,
        uitleg: '3♦: Correctie naar ruiten (tweede kleur van opener)',
      });
    });
  });

  describe('5. Autonome Integratie via kiesBieding', () => {
    it('kiesBieding kiest autonoom 2♥ Muiderberg als opener', () => {
      const verloop: Bid[] = [];
      const context = bepaalBiedContext(verloop, { speler: 'north' });

      const bod = kiesBieding(muiderbergHartenHandMetKlaveren, context, undefined, STANDAARD_BIEDERMEIJER_ROOD);
      expect(bod.type).toBe(BodType.Bod);
      expect(bod.niveau).toBe(2);
      expect(bod.kleur).toBe(BiedKleur.Harten);
      expect(bod.alert).toBe(true);
    });

    it('kiesBieding kiest autonoom 2SA vraagbod als partner van Muiderberg opener', () => {
      const contextNa2H = bepaalBiedContext([
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, alert: true },
        { type: BodType.Pas },
      ]);

      const bod = kiesBieding(responder2SAHand, contextNa2H, undefined, STANDAARD_BIEDERMEIJER_ROOD);
      expect(bod.type).toBe(BodType.Bod);
      expect(bod.niveau).toBe(2);
      expect(bod.kleur).toBe(BiedKleur.SansAtout);
      expect(bod.alert).toBe(true);
    });

    it('kiesBieding kiest autonoom 3♣ (toont klaveren minor) als opener na 2SA vraagbod', () => {
      const contextNa2SA = bepaalBiedContext([
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, alert: true },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.SansAtout, alert: true },
        { type: BodType.Pas },
      ]);

      const bod = kiesBieding(muiderbergHartenHandMetKlaveren, contextNa2SA, undefined, STANDAARD_BIEDERMEIJER_ROOD);
      expect(bod.type).toBe(BodType.Bod);
      expect(bod.niveau).toBe(3);
      expect(bod.kleur).toBe(BiedKleur.Klaveren);
    });
  });
});
