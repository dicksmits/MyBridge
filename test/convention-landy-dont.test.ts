import { describe, it, expect } from 'vitest';
import {
  LANDY_CONVENTIE,
  isLandySituation,
  bepaalLandyBod,
  bepaalLandyAntwoord,
} from '../src/engine/conventions/landyConvention';
import {
  DONT_CONVENTIE,
  isDontSituation,
  bepaalDontBod,
  bepaalDontAntwoord,
} from '../src/engine/conventions/dontConvention';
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

describe('Sessie 75 — Verdedigende Conventies tegen 1SA: Landy & DONT', () => {
  // Test-handen:
  // Hand 1: Landy hand met 5 Schoppen en 4 Harten (10 HCP)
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

  // Hand 2: Responder op Landy met voorkeur voor Harten (4♥, 2♠, 7 HCP)
  const landyResponderHarten: Kaart[] = [
    maakKaart(Kleur.Schoppen, Rang.Acht),
    maakKaart(Kleur.Schoppen, Rang.Drie),
    maakKaart(Kleur.Harten, Rang.Heer),
    maakKaart(Kleur.Harten, Rang.Boer),
    maakKaart(Kleur.Harten, Rang.Acht),
    maakKaart(Kleur.Harten, Rang.Vier),
    maakKaart(Kleur.Ruiten, Rang.Vrouw),
    maakKaart(Kleur.Ruiten, Rang.Tien),
    maakKaart(Kleur.Ruiten, Rang.Vier),
    maakKaart(Kleur.Klaveren, Rang.Acht),
    maakKaart(Kleur.Klaveren, Rang.Zes),
    maakKaart(Kleur.Klaveren, Rang.Vier),
    maakKaart(Kleur.Klaveren, Rang.Twee),
  ];

  // Hand 3: Responder op Landy met voorkeur voor Schoppen (4♠, 2♥, 7 HCP)
  const landyResponderSchoppen: Kaart[] = [
    maakKaart(Kleur.Schoppen, Rang.Heer),
    maakKaart(Kleur.Schoppen, Rang.Vrouw),
    maakKaart(Kleur.Schoppen, Rang.Negen),
    maakKaart(Kleur.Schoppen, Rang.Twee),
    maakKaart(Kleur.Harten, Rang.Zeven),
    maakKaart(Kleur.Harten, Rang.Drie),
    maakKaart(Kleur.Ruiten, Rang.Boer),
    maakKaart(Kleur.Ruiten, Rang.Zes),
    maakKaart(Kleur.Ruiten, Rang.Vier),
    maakKaart(Kleur.Klaveren, Rang.Acht),
    maakKaart(Kleur.Klaveren, Rang.Zes),
    maakKaart(Kleur.Klaveren, Rang.Vier),
    maakKaart(Kleur.Klaveren, Rang.Twee),
  ];

  // Hand 4: DONT hand met 5 Klaveren en 4 Harten (10 HCP)
  const dontKlaverenHarten: Kaart[] = [
    maakKaart(Kleur.Schoppen, Rang.Acht),
    maakKaart(Kleur.Schoppen, Rang.Drie),
    maakKaart(Kleur.Harten, Rang.Heer),
    maakKaart(Kleur.Harten, Rang.Vrouw),
    maakKaart(Kleur.Harten, Rang.Acht),
    maakKaart(Kleur.Harten, Rang.Vier),
    maakKaart(Kleur.Ruiten, Rang.Negen),
    maakKaart(Kleur.Ruiten, Rang.Drie),
    maakKaart(Kleur.Klaveren, Rang.Aas),
    maakKaart(Kleur.Klaveren, Rang.Boer),
    maakKaart(Kleur.Klaveren, Rang.Tien),
    maakKaart(Kleur.Klaveren, Rang.Zeven),
    maakKaart(Kleur.Klaveren, Rang.Twee),
  ];

  // Hand 5: DONT hand met 5 Ruiten en 4 Schoppen (10 HCP)
  const dontRuitenSchoppen: Kaart[] = [
    maakKaart(Kleur.Schoppen, Rang.Heer),
    maakKaart(Kleur.Schoppen, Rang.Vrouw),
    maakKaart(Kleur.Schoppen, Rang.Acht),
    maakKaart(Kleur.Schoppen, Rang.Twee),
    maakKaart(Kleur.Harten, Rang.Negen),
    maakKaart(Kleur.Harten, Rang.Drie),
    maakKaart(Kleur.Ruiten, Rang.Aas),
    maakKaart(Kleur.Ruiten, Rang.Boer),
    maakKaart(Kleur.Ruiten, Rang.Tien),
    maakKaart(Kleur.Ruiten, Rang.Zes),
    maakKaart(Kleur.Ruiten, Rang.Twee),
    maakKaart(Kleur.Klaveren, Rang.Acht),
    maakKaart(Kleur.Klaveren, Rang.Vier),
  ];

  // Hand 6: DONT hand met 5 Harten en 4 Schoppen (10 HCP)
  const dontBeideHogeKleuren: Kaart[] = [
    maakKaart(Kleur.Schoppen, Rang.Heer),
    maakKaart(Kleur.Schoppen, Rang.Boer),
    maakKaart(Kleur.Schoppen, Rang.Negen),
    maakKaart(Kleur.Schoppen, Rang.Twee),
    maakKaart(Kleur.Harten, Rang.Aas),
    maakKaart(Kleur.Harten, Rang.Vrouw),
    maakKaart(Kleur.Harten, Rang.Acht),
    maakKaart(Kleur.Harten, Rang.Zes),
    maakKaart(Kleur.Harten, Rang.Drie),
    maakKaart(Kleur.Ruiten, Rang.Zeven),
    maakKaart(Kleur.Ruiten, Rang.Vier),
    maakKaart(Kleur.Klaveren, Rang.Negen),
    maakKaart(Kleur.Klaveren, Rang.Twee),
  ];

  describe('1. Landy Conventie (2♣ = tweekleurenspel in beide hoge kleuren)', () => {
    it('appliesTo detecteert Landy situatie na vijandelijke 1SA opening', () => {
      const context = maakContext({
        biedverloop: [
          { type: BodType.Bod, niveau: 1, isSansAtout: true, speler: 'east' },
        ],
        ronde: 'volgbod',
      });

      expect(isLandySituation(context)).toBe(true);
      expect(LANDY_CONVENTIE.appliesTo(context)).toBe(true);
    });

    it('bepaalt Landy 2♣ tussenbod met minstens 4-4 in de hoge kleuren', () => {
      const context = maakContext({
        biedverloop: [
          { type: BodType.Bod, niveau: 1, isSansAtout: true, speler: 'east' },
        ],
        ronde: 'volgbod',
      });

      const bod = bepaalLandyBod(landyHand, context);
      expect(bod).not.toBeNull();
      expect(bod?.type).toBe(BodType.Bod);
      expect(bod?.niveau).toBe(2);
      expect(bod?.kleur).toBe(BiedKleur.Klaveren);
      expect(bod?.alert).toBe(true);
      expect(bod?.uitleg).toContain('Landy');
      expect(bod?.uitleg).toContain('hoge kleuren');
    });

    it('responder kiest 2♥ met langere hartenkleur', () => {
      const context = maakContext({
        biedverloop: [
          { type: BodType.Bod, niveau: 1, isSansAtout: true, speler: 'east' },
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren, speler: 'south', alert: true },
          { type: BodType.Pas, speler: 'west' },
        ],
        ronde: 'eerste_antwoord',
      });

      const antwoord = bepaalLandyAntwoord(landyResponderHarten, context);
      expect(antwoord).not.toBeNull();
      expect(antwoord?.type).toBe(BodType.Bod);
      expect(antwoord?.niveau).toBe(2);
      expect(antwoord?.kleur).toBe(BiedKleur.Harten);
    });

    it('responder kiest 2♠ met langere schoppenkleur', () => {
      const context = maakContext({
        biedverloop: [
          { type: BodType.Bod, niveau: 1, isSansAtout: true, speler: 'east' },
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren, speler: 'south', alert: true },
          { type: BodType.Pas, speler: 'west' },
        ],
        ronde: 'eerste_antwoord',
      });

      const antwoord = bepaalLandyAntwoord(landyResponderSchoppen, context);
      expect(antwoord).not.toBeNull();
      expect(antwoord?.type).toBe(BodType.Bod);
      expect(antwoord?.niveau).toBe(2);
      expect(antwoord?.kleur).toBe(BiedKleur.Schoppen);
    });
  });

  describe('2. DONT Conventie (Disturb Opponents Notrump)', () => {
    it('appliesTo detecteert DONT situatie na vijandelijke 1SA opening', () => {
      const context = maakContext({
        biedverloop: [
          { type: BodType.Bod, niveau: 1, isSansAtout: true, speler: 'west' },
        ],
        ronde: 'volgbod',
      });

      expect(isDontSituation(context)).toBe(true);
      expect(DONT_CONVENTIE.appliesTo(context)).toBe(true);
    });

    it('bepaalt DONT 2♣ met Klaveren + een hogere kleur', () => {
      const context = maakContext({
        biedverloop: [
          { type: BodType.Bod, niveau: 1, isSansAtout: true, speler: 'west' },
        ],
        ronde: 'volgbod',
      });

      const bod = bepaalDontBod(dontKlaverenHarten, context);
      expect(bod).not.toBeNull();
      expect(bod?.type).toBe(BodType.Bod);
      expect(bod?.niveau).toBe(2);
      expect(bod?.kleur).toBe(BiedKleur.Klaveren);
      expect(bod?.alert).toBe(true);
      expect(bod?.uitleg).toContain('DONT');
      expect(bod?.uitleg).toContain('Klaveren');
    });

    it('bepaalt DONT 2♦ met Ruiten + een hogere kleur', () => {
      const context = maakContext({
        biedverloop: [
          { type: BodType.Bod, niveau: 1, isSansAtout: true, speler: 'west' },
        ],
        ronde: 'volgbod',
      });

      const bod = bepaalDontBod(dontRuitenSchoppen, context);
      expect(bod).not.toBeNull();
      expect(bod?.type).toBe(BodType.Bod);
      expect(bod?.niveau).toBe(2);
      expect(bod?.kleur).toBe(BiedKleur.Ruiten);
      expect(bod?.alert).toBe(true);
      expect(bod?.uitleg).toContain('DONT');
      expect(bod?.uitleg).toContain('Ruiten');
    });

    it('bepaalt DONT 2♥ met beide hoge kleuren (Harten + Schoppen)', () => {
      const context = maakContext({
        biedverloop: [
          { type: BodType.Bod, niveau: 1, isSansAtout: true, speler: 'west' },
        ],
        ronde: 'volgbod',
      });

      const bod = bepaalDontBod(dontBeideHogeKleuren, context);
      expect(bod).not.toBeNull();
      expect(bod?.type).toBe(BodType.Bod);
      expect(bod?.niveau).toBe(2);
      expect(bod?.kleur).toBe(BiedKleur.Harten);
      expect(bod?.alert).toBe(true);
      expect(bod?.uitleg).toContain('DONT');
      expect(bod?.uitleg).toContain('Harten en Schoppen');
    });

    it('responder antwoordt met 2♦ relais na 2♣ DONT zonder klaverensteun', () => {
      const context = maakContext({
        biedverloop: [
          { type: BodType.Bod, niveau: 1, isSansAtout: true, speler: 'east' },
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren, speler: 'south', alert: true },
          { type: BodType.Pas, speler: 'west' },
        ],
        ronde: 'eerste_antwoord',
      });

      // Hand met korte klaveren (slechts 2 klaveren en 5 ruiten):
      const responderKorteKlaveren: Kaart[] = [
        maakKaart(Kleur.Schoppen, Rang.Acht),
        maakKaart(Kleur.Schoppen, Rang.Drie),
        maakKaart(Kleur.Harten, Rang.Heer),
        maakKaart(Kleur.Harten, Rang.Boer),
        maakKaart(Kleur.Harten, Rang.Acht),
        maakKaart(Kleur.Harten, Rang.Vier),
        maakKaart(Kleur.Ruiten, Rang.Aas),
        maakKaart(Kleur.Ruiten, Rang.Vrouw),
        maakKaart(Kleur.Ruiten, Rang.Tien),
        maakKaart(Kleur.Ruiten, Rang.Vier),
        maakKaart(Kleur.Ruiten, Rang.Twee),
        maakKaart(Kleur.Klaveren, Rang.Acht),
        maakKaart(Kleur.Klaveren, Rang.Zes),
      ];

      // Met korte klaveren vraagt responder via 2♦ relais naar partner's 2e kleur
      const antwoord = bepaalDontAntwoord(responderKorteKlaveren, context);
      expect(antwoord).not.toBeNull();
      expect(antwoord?.type).toBe(BodType.Bod);
      expect(antwoord?.niveau).toBe(2);
      expect(antwoord?.kleur).toBe(BiedKleur.Ruiten);
    });
  });

  describe('3. Integratie in Modulaire Conventielijst & Biedmotor', () => {
    it('bevat LANDY_CONVENTIE en DONT_CONVENTIE in ALLE_MODULAIRE_CONVENTIES', () => {
      const ids = ALLE_MODULAIRE_CONVENTIES.map((c) => c.id);
      expect(ids).toContain('landy');
      expect(ids).toContain('dont');
    });

    it('kiesBieding activeert Landy autonoom na 1SA opening van tegenstander', () => {
      const context = maakContext({
        biedverloop: [
          { type: BodType.Bod, niveau: 1, isSansAtout: true, speler: 'west' },
        ],
        ronde: 'volgbod',
      });

      const bod = kiesBieding(landyHand, context);
      expect(bod.type).toBe(BodType.Bod);
      expect(bod.niveau).toBe(2);
      expect(bod.kleur).toBe(BiedKleur.Klaveren);
      expect(bod.alert).toBe(true);
    });
  });

  describe('Sessie 108 — 1SA-Verdedigingsconventies Strikt op 1SA-Opening', () => {
    it('1SA (opening) - 2♣ → Landy / DONT actief in directe positie', () => {
      const context = maakContext({
        biedverloop: [
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'north' },
        ],
        ronde: 'volgbod',
      });

      expect(isLandySituation(context)).toBe(true);
      expect(isDontSituation(context)).toBe(true);

      const landyBod = bepaalLandyBod(landyHand, context);
      expect(landyBod).not.toBeNull();
      expect(landyBod?.kleur).toBe(BiedKleur.Klaveren);
      expect(landyBod?.uitleg).toContain('Landy');
    });

    it('1SA (opening) - Pas - Pas - 2♣ → Uitpaspositie / balancing actief', () => {
      const context = maakContext({
        biedverloop: [
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'north' },
          { type: BodType.Pas, speler: 'east' },
          { type: BodType.Pas, speler: 'south' },
        ],
        ronde: 'volgbod',
      });

      expect(isLandySituation(context)).toBe(true);
      expect(isDontSituation(context)).toBe(true);

      const landyBod = bepaalLandyBod(landyHand, context);
      expect(landyBod).not.toBeNull();
      expect(landyBod?.kleur).toBe(BiedKleur.Klaveren);
    });

    it('1♣ - Pas - 1♥ - Pas - 1SA - 2♣ → GEEN Landy / DONT op 1SA-herbieding van openaar', () => {
      const context = maakContext({
        biedverloop: [
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren, speler: 'north' },
          { type: BodType.Pas, speler: 'east' },
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'south' },
          { type: BodType.Pas, speler: 'west' },
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'north' },
        ],
        ronde: 'volgbod',
      });

      expect(isLandySituation(context)).toBe(false);
      expect(isDontSituation(context)).toBe(false);

      const landyBod = bepaalLandyBod(landyHand, context);
      expect(landyBod).toBeNull();

      const dontBod = bepaalDontBod(landyHand, context);
      expect(dontBod).toBeNull();

      // kiesBieding mag GEEN Landy 2♣ met alert 'Landy' opleveren
      const gekozenBod = kiesBieding(landyHand, context);
      expect(gekozenBod.uitleg?.includes('Landy')).not.toBe(true);
      expect(gekozenBod.uitleg?.includes('DONT')).not.toBe(true);
    });

    it('1♥ - Pas - 1SA - 2♣ → GEEN Landy / DONT op 1SA-antwoord van bijbieder', () => {
      const context = maakContext({
        biedverloop: [
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'north' },
          { type: BodType.Pas, speler: 'east' },
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'south' },
        ],
        ronde: 'volgbod',
      });

      expect(isLandySituation(context)).toBe(false);
      expect(isDontSituation(context)).toBe(false);

      const landyBod = bepaalLandyBod(landyHand, context);
      expect(landyBod).toBeNull();

      const dontBod = bepaalDontBod(landyHand, context);
      expect(dontBod).toBeNull();

      const gekozenBod = kiesBieding(landyHand, context);
      expect(gekozenBod.uitleg?.includes('Landy')).not.toBe(true);
      expect(gekozenBod.uitleg?.includes('DONT')).not.toBe(true);
    });
  });
});

