import { describe, it, expect } from 'vitest';
import { Kaart, Kleur as CardsKleur, Rang, type Hand } from '../src/types/cards';
import { BodType, Kleur as BiedKleur, type Bid } from '../src/types/bidding';
import {
  BLACKWOOD_CONVENTIE,
  isBlackwoodSituation,
  bepaalBlackwoodBod,
} from '../src/engine/conventions/blackwoodConvention';
import { kiesBieding, bepaalBiedContext, STANDAARD_BIEDERMEIJER_ROOD } from '../src/engine/biddingEngine';

function k(kleur: CardsKleur, rang: Rang): Kaart {
  return { kleur, rang };
}

describe('Sessie 69 — Modulaire RKC Blackwood Conventie (Response Tree Architectuur)', () => {
  // Sterke hand met 16 HCP
  const sterkeSlemHand: Hand = [
    k(CardsKleur.Schoppen, Rang.Aas),
    k(CardsKleur.Schoppen, Rang.Heer),
    k(CardsKleur.Schoppen, Rang.Vrouw),
    k(CardsKleur.Schoppen, Rang.Boer),
    k(CardsKleur.Harten, Rang.Aas),
    k(CardsKleur.Harten, Rang.Heer),
    k(CardsKleur.Harten, Rang.Twee),
    k(CardsKleur.Ruiten, Rang.Heer),
    k(CardsKleur.Ruiten, Rang.Vrouw),
    k(CardsKleur.Ruiten, Rang.Drie),
    k(CardsKleur.Klaveren, Rang.Acht),
    k(CardsKleur.Klaveren, Rang.Vijf),
    k(CardsKleur.Klaveren, Rang.Twee),
  ];

  // Zwakkere hand met 10 HCP
  const zwakkeHand: Hand = [
    k(CardsKleur.Schoppen, Rang.Heer),
    k(CardsKleur.Schoppen, Rang.Boer),
    k(CardsKleur.Schoppen, Rang.Acht),
    k(CardsKleur.Schoppen, Rang.Twee),
    k(CardsKleur.Harten, Rang.Vrouw),
    k(CardsKleur.Harten, Rang.Tien),
    k(CardsKleur.Harten, Rang.Twee),
    k(CardsKleur.Ruiten, Rang.Boer),
    k(CardsKleur.Ruiten, Rang.Acht),
    k(CardsKleur.Ruiten, Rang.Twee),
    k(CardsKleur.Klaveren, Rang.Vrouw),
    k(CardsKleur.Klaveren, Rang.Vier),
    k(CardsKleur.Klaveren, Rang.Twee),
  ];

  describe('1. Trigger / appliesTo van RKC Blackwood', () => {
    it('detecteert Blackwood situatie na partner bod in kleur en min 14 HCP', () => {
      // Verloop: 1♠ - Pas - 2♠ - Pas -> Nu herbieding met 14+ HCP
      const verloop: Bid[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Schoppen, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ];
      const context = bepaalBiedContext(verloop, { speler: 'north' });

      expect(isBlackwoodSituation(context)).toBe(true);
      expect(BLACKWOOD_CONVENTIE.appliesTo(context)).toBe(true);
    });

    it('triggert niet in de openingsronde', () => {
      const verloop: Bid[] = [];
      const context = bepaalBiedContext(verloop, { speler: 'north' });

      expect(isBlackwoodSituation(context)).toBe(false);
      expect(BLACKWOOD_CONVENTIE.appliesTo(context)).toBe(false);
    });
  });

  describe('2. Blackwood Evaluatie & Response Tree', () => {
    it('biedt 4SA RKC Blackwood met sterke hand (16 HCP) na bewezen fit', () => {
      const verloop: Bid[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Schoppen, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ];
      const context = bepaalBiedContext(verloop, { speler: 'north' });

      const bod = bepaalBlackwoodBod(sterkeSlemHand, context);
      expect(bod).toBeDefined();
      expect(bod?.type).toBe(BodType.Bod);
      expect(bod?.niveau).toBe(4);
      expect(bod?.kleur).toBe(BiedKleur.SansAtout);
      expect(bod?.alert).toBe(true);
    });

    it('geeft null voor een zwakke hand (< 14 HCP)', () => {
      const verloop: Bid[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Schoppen, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ];
      const context = bepaalBiedContext(verloop, { speler: 'north' });

      const bod = bepaalBlackwoodBod(zwakkeHand, context);
      expect(bod).toBeNull();
    });
  });

  describe('3. Integratie via kiesBieding', () => {
    it('kiesBieding selecteert autonoom 4SA RKC Blackwood voor slemhand', () => {
      const verloop: Bid[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Schoppen, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ];
      const context = bepaalBiedContext(verloop, { speler: 'north' });

      const bod = kiesBieding(sterkeSlemHand, context, undefined, STANDAARD_BIEDERMEIJER_ROOD);
      expect(bod.type).toBe(BodType.Bod);
      expect(bod.niveau).toBe(4);
      expect(bod.kleur).toBe(BiedKleur.SansAtout);
      expect(bod.alert).toBe(true);
    });
  });
});
