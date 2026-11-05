import { describe, it, expect } from 'vitest';
import {
  BodType,
  Kleur as BiedKleur,
  type Bieding,
  type EnkeleBiedRegel,
  type ConventieFamilie,
  type BiedSysteemDefinitie,
} from '../src/types/bidding';
import { Kleur, Rang, type Hand, type Kaart } from '../src/types/cards';
import {
  bepaalBiedContext,
  kiesBieding,
  evalueerBiedSysteem,
  STANDAARD_BIEDERMEIJER_ROOD,
  maakBiedSysteem,
} from '../src/engine/biddingEngine';

function k(kleur: Kleur, rang: Rang): Kaart {
  return { kleur, rang };
}

describe('Sessie 52: De 3-Laags Datastructuur & Conventie-evaluatie', () => {
  describe('1. 3-Laags Datastructuur Integriteit', () => {
    it('definieert Niveau 1, 2 en 3 structuren correct', () => {
      const staymanRegel: EnkeleBiedRegel = {
        id: 'stayman_2c',
        naam: 'Stayman 2♣',
        beschrijving: 'Vraagt naar een 4-kaart hoog na partner 1SA opening',
        prioriteit: 100,
        voorwaarden: {
          ronde: 'eerste_antwoord',
          minHcp: 8,
          partnerBod: {
            niveau: 1,
            kleur: BiedKleur.SansAtout,
          },
        },
        bod: {
          type: BodType.Bod,
          niveau: 2,
          kleur: BiedKleur.Klaveren,
          alert: true,
        },
        alert: true,
        uitleg: 'Stayman, vraagt naar 4-kaart hoog',
      };

      const saFamilie: ConventieFamilie = {
        id: '1sa_antwoorden',
        naam: '1SA-Behandeling',
        beschrijving: 'Stayman en Jacoby Transfers op 1SA opening',
        categorie: 'sa_antwoorden',
        ingeschakeld: true,
        regels: [staymanRegel],
      };

      const systeem: BiedSysteemDefinitie = {
        id: 'test_systeem',
        naam: 'Test Systeem',
        beschrijving: 'Systeem voor unit tests',
        basisParameters: {
          vierKaartHoog: false,
          saMinHcp: 15,
          saMaxHcp: 17,
          minHcpVoorOpening: 12,
        },
        families: [saFamilie],
      };

      expect(systeem.families[0].regels[0].id).toBe('stayman_2c');
      expect(systeem.basisParameters.vierKaartHoog).toBe(false);
    });

    it('levert een compleet STANDAARD_BIEDERMEIJER_ROOD profiel', () => {
      expect(STANDAARD_BIEDERMEIJER_ROOD.id).toBe('biedermeijer_rood');
      expect(STANDAARD_BIEDERMEIJER_ROOD.basisParameters.vierKaartHoog).toBe(false);
      expect(STANDAARD_BIEDERMEIJER_ROOD.basisParameters.saMinHcp).toBe(15);
      expect(STANDAARD_BIEDERMEIJER_ROOD.basisParameters.saMaxHcp).toBe(17);
      expect(STANDAARD_BIEDERMEIJER_ROOD.families.length).toBeGreaterThan(0);
    });
  });

  describe('2. Biedmotor Evaluatie & Conventie-prioriteit', () => {
    // Hand met 9 HCP en een 4-kaart Schoppen en 4-kaart Harten
    const staymanHand: Hand = [
      k(Kleur.Schoppen, Rang.Heer),
      k(Kleur.Schoppen, Rang.Boer),
      k(Kleur.Schoppen, Rang.Twee),
      k(Kleur.Schoppen, Rang.Drie),
      k(Kleur.Harten, Rang.Vrouw),
      k(Kleur.Harten, Rang.Tien),
      k(Kleur.Harten, Rang.Twee),
      k(Kleur.Harten, Rang.Drie),
      k(Kleur.Ruiten, Rang.Heer),
      k(Kleur.Ruiten, Rang.Twee),
      k(Kleur.Klaveren, Rang.Twee),
      k(Kleur.Klaveren, Rang.Drie),
      k(Kleur.Klaveren, Rang.Vier),
    ];

    it('biedt conventioneel 2♣ (Stayman) wanneer de familie is ingeschakeld', () => {
      const verloop: Bieding[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout },
        { type: BodType.Pas },
      ];
      const context = bepaalBiedContext(verloop);

      // Met actief Biedermeijer Rood systeem (Stayman ingeschakeld)
      const bod = kiesBieding(staymanHand, context, undefined, STANDAARD_BIEDERMEIJER_ROOD);

      expect(bod).toEqual({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Klaveren,
        alert: true,
      });
    });

    it('negeert de conventie en valt terug op natuurlijk bod (2SA) wanneer de familie is uitgeschakeld', () => {
      const verloop: Bieding[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout },
        { type: BodType.Pas },
      ];
      const context = bepaalBiedContext(verloop);

      // Schakel de 1SA-antwoorden familie uit
      const aangepastSysteem = maakBiedSysteem(STANDAARD_BIEDERMEIJER_ROOD, {
        uitgeschakeldeFamilies: ['1sa_antwoorden'],
      });

      // Motor moet Stayman negeren en natuurlijk 2SA bieden (met 9 HCP inviterend)
      const bod = kiesBieding(staymanHand, context, undefined, aangepastSysteem);

      expect(bod).toEqual({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.SansAtout,
      });
    });

    it('evalueerBiedSysteem retourneert null als geen enkele actieve regel matcht', () => {
      // Hand met 4 HCP
      const zwakkeHand: Hand = [
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Boer),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Vier),
        k(Kleur.Klaveren, Rang.Heer),
        k(Kleur.Klaveren, Rang.Twee),
        k(Kleur.Klaveren, Rang.Drie),
        k(Kleur.Klaveren, Rang.Vier),
        k(Kleur.Klaveren, Rang.Vijf),
      ];
      const verloop: Bieding[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout },
        { type: BodType.Pas },
      ];
      const context = bepaalBiedContext(verloop);

      const conventieBod = evalueerBiedSysteem(zwakkeHand, context, STANDAARD_BIEDERMEIJER_ROOD);
      expect(conventieBod).toBeNull();
    });
  });
});
