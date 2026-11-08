import { describe, it, expect } from 'vitest';
import {
  LEBENSOHL_CONVENTIE,
  isLebensohlSituation,
  isLebensohlResponderSituation,
  isLebensohlOpenerSituation,
  isLebensohlResponderRebidSituation,
  bepaalLebensohlBod,
} from '../src/engine/conventions/lebensohlConvention';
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

describe('Sessie 77 — Lebensohl Conventie na 1SA-opening (Fase 1)', () => {
  // Hand 1: Zwakke responder met 6-kaart Ruiten en 4 HCP (voor 2NT wachtbod -> afzwaaien in 3♦)
  const zwakMetRuitenHand: Kaart[] = [
    maakKaart(Kleur.Ruiten, Rang.Heer),
    maakKaart(Kleur.Ruiten, Rang.Boer),
    maakKaart(Kleur.Ruiten, Rang.Acht),
    maakKaart(Kleur.Ruiten, Rang.Zes),
    maakKaart(Kleur.Ruiten, Rang.Vier),
    maakKaart(Kleur.Ruiten, Rang.Twee),
    maakKaart(Kleur.Schoppen, Rang.Zeven),
    maakKaart(Kleur.Schoppen, Rang.Drie),
    maakKaart(Kleur.Harten, Rang.Negen),
    maakKaart(Kleur.Harten, Rang.Vier),
    maakKaart(Kleur.Klaveren, Rang.Zes),
    maakKaart(Kleur.Klaveren, Rang.Drie),
    maakKaart(Kleur.Klaveren, Rang.Twee),
  ];

  // Hand 2: Zwakke responder met 6-kaart Klaveren en 4 HCP (voor 2NT wachtbod -> pas op 3♣)
  const zwakMetKlaverenHand: Kaart[] = [
    maakKaart(Kleur.Klaveren, Rang.Heer),
    maakKaart(Kleur.Klaveren, Rang.Boer),
    maakKaart(Kleur.Klaveren, Rang.Acht),
    maakKaart(Kleur.Klaveren, Rang.Zes),
    maakKaart(Kleur.Klaveren, Rang.Vier),
    maakKaart(Kleur.Klaveren, Rang.Twee),
    maakKaart(Kleur.Schoppen, Rang.Zeven),
    maakKaart(Kleur.Schoppen, Rang.Drie),
    maakKaart(Kleur.Harten, Rang.Negen),
    maakKaart(Kleur.Harten, Rang.Vier),
    maakKaart(Kleur.Ruiten, Rang.Zes),
    maakKaart(Kleur.Ruiten, Rang.Drie),
    maakKaart(Kleur.Ruiten, Rang.Twee),
  ];

  // Hand 3: Inviterende responder met 5-kaart Schoppen en 10 HCP (voor direct 3♠ bod)
  const inviterendMetSchoppenHand: Kaart[] = [
    maakKaart(Kleur.Schoppen, Rang.Aas),
    maakKaart(Kleur.Schoppen, Rang.Heer),
    maakKaart(Kleur.Schoppen, Rang.Vrouw),
    maakKaart(Kleur.Schoppen, Rang.Acht),
    maakKaart(Kleur.Schoppen, Rang.Twee),
    maakKaart(Kleur.Harten, Rang.Negen),
    maakKaart(Kleur.Harten, Rang.Vier),
    maakKaart(Kleur.Ruiten, Rang.Boer),
    maakKaart(Kleur.Ruiten, Rang.Zes),
    maakKaart(Kleur.Ruiten, Rang.Vier),
    maakKaart(Kleur.Klaveren, Rang.Zes),
    maakKaart(Kleur.Klaveren, Rang.Drie),
    maakKaart(Kleur.Klaveren, Rang.Twee),
  ];

  // Hand 4: Opener hand (15 HCP 1SA opener)
  const openerHand: Kaart[] = [
    maakKaart(Kleur.Schoppen, Rang.Aas),
    maakKaart(Kleur.Schoppen, Rang.Boer),
    maakKaart(Kleur.Schoppen, Rang.Vier),
    maakKaart(Kleur.Harten, Rang.Heer),
    maakKaart(Kleur.Harten, Rang.Vrouw),
    maakKaart(Kleur.Harten, Rang.Drie),
    maakKaart(Kleur.Ruiten, Rang.Aas),
    maakKaart(Kleur.Ruiten, Rang.Tien),
    maakKaart(Kleur.Ruiten, Rang.Vijf),
    maakKaart(Kleur.Klaveren, Rang.Heer),
    maakKaart(Kleur.Klaveren, Rang.Zeven),
    maakKaart(Kleur.Klaveren, Rang.Vier),
    maakKaart(Kleur.Klaveren, Rang.Twee),
  ];

  describe('1. Triggers & Situatie-detectie', () => {
    it('detecteert Lebensohl situatie na 1SA opening en 2♥ tussenbod van tegenstander', () => {
      const context = maakContext({
        biedverloop: [
          { type: BodType.Bod, niveau: 1, isSansAtout: true, speler: 'north' },
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, speler: 'east' },
        ],
        ronde: 'eerste_antwoord',
        laatsteBiedingPartner: { type: BodType.Bod, niveau: 1, isSansAtout: true },
        laatsteBiedingTegenstander: { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten },
      });

      expect(isLebensohlSituation(context)).toBe(true);
      expect(isLebensohlResponderSituation(context)).toBe(true);
      expect(LEBENSOHL_CONVENTIE.appliesTo(context)).toBe(true);
    });

    it('detecteert Lebensohl opener situatie na 2NT wachtbod van partner', () => {
      const context = maakContext({
        biedverloop: [
          { type: BodType.Bod, niveau: 1, isSansAtout: true, speler: 'south' },
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, speler: 'west' },
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.SansAtout, speler: 'north', alert: true },
          { type: BodType.Pas, speler: 'east' },
        ],
        ronde: 'herbieding',
        eigenVorigBod: { type: BodType.Bod, niveau: 1, isSansAtout: true },
        laatsteBiedingPartner: { type: BodType.Bod, niveau: 2, kleur: BiedKleur.SansAtout },
      });

      expect(isLebensohlSituation(context)).toBe(true);
      expect(isLebensohlOpenerSituation(context)).toBe(true);
    });

    it('detecteert Lebensohl responder her-bieding na 3♣ antwoord van opener', () => {
      const context = maakContext({
        biedverloop: [
          { type: BodType.Bod, niveau: 1, isSansAtout: true, speler: 'south' },
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, speler: 'west' },
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.SansAtout, speler: 'north', alert: true },
          { type: BodType.Pas, speler: 'east' },
          { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Klaveren, speler: 'south', alert: true },
          { type: BodType.Pas, speler: 'west' },
        ],
        ronde: 'herbieding',
        laatsteBiedingPartner: { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Klaveren },
      });

      expect(isLebensohlSituation(context)).toBe(true);
      expect(isLebensohlResponderRebidSituation(context)).toBe(true);
    });
  });

  describe('2. Biedlogica & Antwoordenschema', () => {
    it('responder biedt 2NT wachtbod met zwakke hand (0-7 HCP)', () => {
      const context = maakContext({
        biedverloop: [
          { type: BodType.Bod, niveau: 1, isSansAtout: true, speler: 'south' },
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, speler: 'west' },
        ],
        ronde: 'eerste_antwoord',
        laatsteBiedingPartner: { type: BodType.Bod, niveau: 1, isSansAtout: true },
        laatsteBiedingTegenstander: { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten },
      });

      const bod = bepaalLebensohlBod(zwakMetRuitenHand, context);
      expect(bod).not.toBeNull();
      expect(bod?.type).toBe(BodType.Bod);
      expect(bod?.niveau).toBe(2);
      expect(bod?.kleur).toBe(BiedKleur.SansAtout);
      expect(bod?.alert).toBe(true);
      expect(bod?.uitleg).toContain('Lebensohl 2SA');
    });

    it('opener antwoordt verplicht 3♣ na partner’s 2NT wachtbod', () => {
      const context = maakContext({
        biedverloop: [
          { type: BodType.Bod, niveau: 1, isSansAtout: true, speler: 'south' },
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, speler: 'west' },
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.SansAtout, speler: 'north', alert: true },
          { type: BodType.Pas, speler: 'east' },
        ],
        ronde: 'herbieding',
        eigenVorigBod: { type: BodType.Bod, niveau: 1, isSansAtout: true },
        laatsteBiedingPartner: { type: BodType.Bod, niveau: 2, kleur: BiedKleur.SansAtout },
      });

      const bod = bepaalLebensohlBod(openerHand, context);
      expect(bod).not.toBeNull();
      expect(bod?.type).toBe(BodType.Bod);
      expect(bod?.niveau).toBe(3);
      expect(bod?.kleur).toBe(BiedKleur.Klaveren);
      expect(bod?.alert).toBe(true);
      expect(bod?.uitleg).toContain('verplicht 3♣');
    });

    it('responder corrigeert naar 3♦ (zwak afzwaaien) na opener’s 3♣ antwoord', () => {
      const context = maakContext({
        biedverloop: [
          { type: BodType.Bod, niveau: 1, isSansAtout: true, speler: 'south' },
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, speler: 'west' },
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.SansAtout, speler: 'north', alert: true },
          { type: BodType.Pas, speler: 'east' },
          { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Klaveren, speler: 'south', alert: true },
          { type: BodType.Pas, speler: 'west' },
        ],
        ronde: 'herbieding',
        laatsteBiedingPartner: { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Klaveren },
      });

      const bod = bepaalLebensohlBod(zwakMetRuitenHand, context);
      expect(bod).not.toBeNull();
      expect(bod?.type).toBe(BodType.Bod);
      expect(bod?.niveau).toBe(3);
      expect(bod?.kleur).toBe(BiedKleur.Ruiten);
      expect(bod?.uitleg).toContain('afzwaaien');
    });

    it('responder past op 3♣ als de zwakke kleur Klaveren is', () => {
      const context = maakContext({
        biedverloop: [
          { type: BodType.Bod, niveau: 1, isSansAtout: true, speler: 'south' },
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, speler: 'west' },
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.SansAtout, speler: 'north', alert: true },
          { type: BodType.Pas, speler: 'east' },
          { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Klaveren, speler: 'south', alert: true },
          { type: BodType.Pas, speler: 'west' },
        ],
        ronde: 'herbieding',
        laatsteBiedingPartner: { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Klaveren },
      });

      const bod = bepaalLebensohlBod(zwakMetKlaverenHand, context);
      expect(bod).not.toBeNull();
      expect(bod?.type).toBe(BodType.Pas);
    });

    it('responder biedt direct 3♠ (inviterend 8-11 HCP) zonder 2NT te passeren', () => {
      const context = maakContext({
        biedverloop: [
          { type: BodType.Bod, niveau: 1, isSansAtout: true, speler: 'south' },
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, speler: 'west' },
        ],
        ronde: 'eerste_antwoord',
        laatsteBiedingPartner: { type: BodType.Bod, niveau: 1, isSansAtout: true },
        laatsteBiedingTegenstander: { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten },
      });

      const bod = bepaalLebensohlBod(inviterendMetSchoppenHand, context);
      expect(bod).not.toBeNull();
      expect(bod?.type).toBe(BodType.Bod);
      expect(bod?.niveau).toBe(3);
      expect(bod?.kleur).toBe(BiedKleur.Schoppen);
      expect(bod?.uitleg).toContain('inviterend');
    });

    it('responder biedt direct 3SA met manchekracht (11+ HCP) en stopper in vijandelijke kleur', () => {
      const context = maakContext({
        biedverloop: [
          { type: BodType.Bod, niveau: 1, isSansAtout: true, speler: 'south' },
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, speler: 'west' },
        ],
        ronde: 'eerste_antwoord',
        laatsteBiedingPartner: { type: BodType.Bod, niveau: 1, isSansAtout: true },
        laatsteBiedingTegenstander: { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten },
      });

      // Hand met 11 HCP, 3-3-3-4 verdeling, Aas in Harten (stopper)
      const mancheMetHartenStopper: Kaart[] = [
        maakKaart(Kleur.Schoppen, Rang.Heer),
        maakKaart(Kleur.Schoppen, Rang.Boer),
        maakKaart(Kleur.Schoppen, Rang.Vier),
        maakKaart(Kleur.Harten, Rang.Aas),
        maakKaart(Kleur.Harten, Rang.Zeven),
        maakKaart(Kleur.Harten, Rang.Twee),
        maakKaart(Kleur.Ruiten, Rang.Heer),
        maakKaart(Kleur.Ruiten, Rang.Acht),
        maakKaart(Kleur.Ruiten, Rang.Drie),
        maakKaart(Kleur.Klaveren, Rang.Vrouw),
        maakKaart(Kleur.Klaveren, Rang.Tien),
        maakKaart(Kleur.Klaveren, Rang.Vijf),
        maakKaart(Kleur.Klaveren, Rang.Twee),
      ];

      const bod = bepaalLebensohlBod(mancheMetHartenStopper, context);
      expect(bod).not.toBeNull();
      expect(bod?.type).toBe(BodType.Bod);
      expect(bod?.niveau).toBe(3);
      expect(bod?.kleur).toBe(BiedKleur.SansAtout);
      expect(bod?.uitleg).toContain('3SA');
      expect(bod?.uitleg).toContain('stopper');
    });

    it('responder biedt 3♠ mancheforcing na 2NT -> 3♣ met 12+ HCP, 5-kaart ♠ en stopper', () => {
      const context = maakContext({
        biedverloop: [
          { type: BodType.Bod, niveau: 1, isSansAtout: true, speler: 'south' },
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, speler: 'west' },
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.SansAtout, speler: 'north', alert: true },
          { type: BodType.Pas, speler: 'east' },
          { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Klaveren, speler: 'south', alert: true },
          { type: BodType.Pas, speler: 'west' },
        ],
        ronde: 'herbieding',
        laatsteBiedingPartner: { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Klaveren },
      });

      // Hand met 13 HCP, 5 Schoppen, Harten Aas (stopper)
      const sterkeSchoppenMetStopper: Kaart[] = [
        maakKaart(Kleur.Schoppen, Rang.Aas),
        maakKaart(Kleur.Schoppen, Rang.Heer),
        maakKaart(Kleur.Schoppen, Rang.Vrouw),
        maakKaart(Kleur.Schoppen, Rang.Tien),
        maakKaart(Kleur.Schoppen, Rang.Twee),
        maakKaart(Kleur.Harten, Rang.Aas),
        maakKaart(Kleur.Harten, Rang.Zeven),
        maakKaart(Kleur.Harten, Rang.Twee),
        maakKaart(Kleur.Ruiten, Rang.Boer),
        maakKaart(Kleur.Ruiten, Rang.Drie),
        maakKaart(Kleur.Klaveren, Rang.Boer),
        maakKaart(Kleur.Klaveren, Rang.Zes),
        maakKaart(Kleur.Klaveren, Rang.Twee),
      ];

      const bod = bepaalLebensohlBod(sterkeSchoppenMetStopper, context);
      expect(bod).not.toBeNull();
      expect(bod?.type).toBe(BodType.Bod);
      expect(bod?.niveau).toBe(3);
      expect(bod?.kleur).toBe(BiedKleur.Schoppen);
      expect(bod?.uitleg).toContain('mancheforcing');
      expect(bod?.uitleg).toContain('stopper');
    });
  });

  describe('3. Integratie in Modulaire Conventielijst & Biedmotor', () => {
    it('bevat LEBENSOHL_CONVENTIE in ALLE_MODULAIRE_CONVENTIES', () => {
      const ids = ALLE_MODULAIRE_CONVENTIES.map((c) => c.id);
      expect(ids).toContain('lebensohl');
    });

    it('kiesBieding kiest autonoom Lebensohl 2NT na tussenbod', () => {
      const context = maakContext({
        biedverloop: [
          { type: BodType.Bod, niveau: 1, isSansAtout: true, speler: 'south' },
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, speler: 'west' },
        ],
        ronde: 'eerste_antwoord',
        laatsteBiedingPartner: { type: BodType.Bod, niveau: 1, isSansAtout: true },
        laatsteBiedingTegenstander: { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten },
      });

      const bod = kiesBieding(zwakMetRuitenHand, context);
      expect(bod.type).toBe(BodType.Bod);
      expect(bod.niveau).toBe(2);
      expect(bod.kleur).toBe(BiedKleur.SansAtout);
      expect(bod.alert).toBe(true);
    });
  });
});
