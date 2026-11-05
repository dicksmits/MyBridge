import { describe, it, expect } from 'vitest';
import {
  BodType,
  Kleur as BiedKleur,
  type Bieding,
  type BiedCall,
} from '../src/types/bidding';
import { Kleur, Rang, type Hand, type Kaart } from '../src/types/cards';
import {
  bepaalBiedContext,
  bepaalAntwoordOpOpening,
  kiesBieding,
} from '../src/engine/biddingEngine';

function k(kleur: Kleur, rang: Rang): Kaart {
  return { kleur, rang };
}

describe('Sessie 51: BiedContext & Volgorde-afhandeling (Reacties op Opening)', () => {
  describe('1. Bepaling van BiedContext en Biedfase', () => {
    it('detecteert fase "opening" bij een lege veiling of na uitsluitend passen', () => {
      const legeVeiling: Bieding[] = [];
      const contextLeeg = bepaalBiedContext(legeVeiling);
      expect(contextLeeg.ronde).toBe('opening');
      expect(contextLeeg.fase).toBe('opening');
      expect(contextLeeg.laatsteBiedingPartner).toBeUndefined();

      const driePassen: Bieding[] = [
        { type: BodType.Pas },
        { type: BodType.Pas },
        { type: BodType.Pas },
      ];
      const contextDriePassen = bepaalBiedContext(driePassen);
      expect(contextDriePassen.ronde).toBe('opening');
    });

    it('detecteert fase "eerste_antwoord" wanneer partner heeft geopend', () => {
      // Partner (index 0 / 2 voor ons) opent 1♥, RHO past
      const verloop: Bieding[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten }, // Partner
        { type: BodType.Pas }, // RHO
      ];

      const context = bepaalBiedContext(verloop);
      expect(context.ronde).toBe('eerste_antwoord');
      expect(context.laatsteBiedingPartner).toEqual({
        type: BodType.Bod,
        niveau: 1,
        kleur: BiedKleur.Harten,
      });
    });

    it('detecteert fase "volgbod" wanneer de tegenstander opende en partner paste', () => {
      const verloop: Bieding[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen }, // RHO opent
      ];

      const context = bepaalBiedContext(verloop);
      expect(context.ronde).toBe('volgbod');
    });

    it('detecteert fase "competitief" wanneer beide partijen hebben geboden', () => {
      const verloop: Bieding[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren }, // Partner
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen }, // RHO volgt
      ];

      const context = bepaalBiedContext(verloop);
      expect(context.ronde).toBe('competitief');
    });

    it('verwerkt ook BiedCall structuren met expliciete bieder posities', () => {
      const verloopCalls: BiedCall[] = [
        { callType: 'pass', bieder: 'north' },
        {
          callType: 'bid',
          bieder: 'east',
          bod: { bieder: 'east', niveau: 1, kleur: 'hearts' },
        },
        { callType: 'pass', bieder: 'south' },
      ];

      // West is nu aan de beurt, partner van East
      const context = bepaalBiedContext(verloopCalls, {
        speler: 'west',
        kwetsbaarheid: { wij: false, zij: true },
      });

      expect(context.ronde).toBe('eerste_antwoord');
      expect(context.laatsteBiedingPartner).toEqual({
        type: BodType.Bod,
        niveau: 1,
        kleur: BiedKleur.Harten,
      });
      expect(context.kwetsbaarheid).toEqual({ wij: false, zij: true });
    });
  });

  describe('2. Respons op Partner Opening 1♠ / 1♥', () => {
    const openingsBodSchoppen: Bieding = {
      type: BodType.Bod,
      niveau: 1,
      kleur: BiedKleur.Schoppen,
    };

    it('past met een zwakke hand (< 6 HCP) op partner’s 1♠ opening (Law 18A)', () => {
      // 4 HCP, 2 Schoppen
      const zwakkeHand: Hand = [
        k(Kleur.Schoppen, Rang.Boer),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Harten, Rang.Vrouw),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Boer),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Vier),
        k(Kleur.Klaveren, Rang.Twee),
        k(Kleur.Klaveren, Rang.Drie),
        k(Kleur.Klaveren, Rang.Vier),
        k(Kleur.Klaveren, Rang.Vijf),
      ];

      const antwoord = bepaalAntwoordOpOpening(zwakkeHand, openingsBodSchoppen);
      expect(antwoord).toEqual({ type: BodType.Pas });
    });

    it('steunt partner naar 2♠ met 6-10 punten en minstens 3-kaart steun', () => {
      // 7 HCP, 3 Schoppen (fit!)
      const steunHand7Hcp: Hand = [
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Schoppen, Rang.Tien),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Boer),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Klaveren, Rang.Twee),
        k(Kleur.Klaveren, Rang.Drie),
        k(Kleur.Klaveren, Rang.Vier),
        k(Kleur.Klaveren, Rang.Vijf),
      ];

      const antwoord = bepaalAntwoordOpOpening(steunHand7Hcp, openingsBodSchoppen);
      expect(antwoord).toEqual({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Schoppen,
      });
    });

    it('biedt 1SA met 6-9 HCP zonder fit in Schoppen en zonder 1-over-1 mogelijkheid', () => {
      // 8 HCP, 2 Schoppen, 3 Harten, 4 Ruiten, 4 Klaveren
      const geenFitHand: Hand = [
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Harten, Rang.Vrouw),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Vier),
        k(Kleur.Klaveren, Rang.Boer),
        k(Kleur.Klaveren, Rang.Twee),
        k(Kleur.Klaveren, Rang.Drie),
        k(Kleur.Klaveren, Rang.Vier),
      ];

      const antwoord = bepaalAntwoordOpOpening(geenFitHand, openingsBodSchoppen);
      expect(antwoord).toEqual({
        type: BodType.Bod,
        niveau: 1,
        kleur: BiedKleur.SansAtout,
      });
    });

    it('biedt 1♠ (1-over-1) op partner’s 1♥ opening met 4+ Schoppen en 6+ HCP', () => {
      const openingsBodHarten: Bieding = {
        type: BodType.Bod,
        niveau: 1,
        kleur: BiedKleur.Harten,
      };

      // 8 HCP, 4 Schoppen, 2 Harten
      const vierKaartSchoppenHand: Hand = [
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Schoppen, Rang.Boer),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Vrouw),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Klaveren, Rang.Twee),
        k(Kleur.Klaveren, Rang.Drie),
        k(Kleur.Klaveren, Rang.Vier),
        k(Kleur.Klaveren, Rang.Vijf),
      ];

      const antwoord = bepaalAntwoordOpOpening(vierKaartSchoppenHand, openingsBodHarten);
      expect(antwoord).toEqual({
        type: BodType.Bod,
        niveau: 1,
        kleur: BiedKleur.Schoppen,
      });
    });

    it('inviterende sprongsteun naar 3♠ met 10-12 punten en 3+ steun', () => {
      // 11 HCP, 4 Schoppen
      const inviterendeHand: Hand = [
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Schoppen, Rang.Tien),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Vier),
        k(Kleur.Klaveren, Rang.Boer),
        k(Kleur.Klaveren, Rang.Twee),
        k(Kleur.Klaveren, Rang.Drie),
      ];

      const antwoord = bepaalAntwoordOpOpening(inviterendeHand, openingsBodSchoppen);
      expect(antwoord).toEqual({
        type: BodType.Bod,
        niveau: 3,
        kleur: BiedKleur.Schoppen,
      });
    });

    it('biedt manche 4♠ direct met 13+ punten en 4+ steun', () => {
      // 14 HCP, 4 Schoppen
      const mancheHand: Hand = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Schoppen, Rang.Tien),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Klaveren, Rang.Boer),
        k(Kleur.Klaveren, Rang.Twee),
        k(Kleur.Klaveren, Rang.Drie),
        k(Kleur.Klaveren, Rang.Vier),
      ];

      const antwoord = bepaalAntwoordOpOpening(mancheHand, openingsBodSchoppen);
      expect(antwoord).toEqual({
        type: BodType.Bod,
        niveau: 4,
        kleur: BiedKleur.Schoppen,
      });
    });
  });

  describe('3. Respons op Partner Opening 1♣ / 1♦', () => {
    const openingsBodKlaveren: Bieding = {
      type: BodType.Bod,
      niveau: 1,
      kleur: BiedKleur.Klaveren,
    };

    it('geeft prioriteit aan 4-kaart hoog (1♥ of 1♠) boven steun aan de lage kleur', () => {
      // 8 HCP, 4 Harten en 5 Klaveren -> Moet eerst 1♥ bieden conform 1-over-1 prioriteit
      const handMetMajorEnMinor: Hand = [
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Harten, Rang.Boer),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Klaveren, Rang.Heer),
        k(Kleur.Klaveren, Rang.Tien),
        k(Kleur.Klaveren, Rang.Twee),
        k(Kleur.Klaveren, Rang.Drie),
        k(Kleur.Klaveren, Rang.Vier),
      ];

      const antwoord = bepaalAntwoordOpOpening(handMetMajorEnMinor, openingsBodKlaveren);
      expect(antwoord).toEqual({
        type: BodType.Bod,
        niveau: 1,
        kleur: BiedKleur.Harten,
      });
    });

    it('steunt 1♣ naar 2♣ met 6-10 HCP en 5-kaart steun zonder 4-kaart hoog', () => {
      // 8 HCP, 5 Klaveren, geen 4-kaart hoog
      const minorSteunHand: Hand = [
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Vrouw),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Klaveren, Rang.Vrouw),
        k(Kleur.Klaveren, Rang.Tien),
        k(Kleur.Klaveren, Rang.Twee),
        k(Kleur.Klaveren, Rang.Drie),
        k(Kleur.Klaveren, Rang.Vier),
      ];

      const antwoord = bepaalAntwoordOpOpening(minorSteunHand, openingsBodKlaveren);
      expect(antwoord).toEqual({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Klaveren,
      });
    });
  });

  describe('4. Respons op Partner Opening 1SA (15-17)', () => {
    const openingsBodSA: Bieding = {
      type: BodType.Bod,
      niveau: 1,
      kleur: BiedKleur.SansAtout,
    };

    it('past met < 8 HCP en evenwichtige verdeling op 1SA', () => {
      // 6 HCP, evenwichtig 4-3-3-3
      const zwakSA: Hand = [
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Harten, Rang.Boer),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Vrouw),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Vier),
        k(Kleur.Klaveren, Rang.Twee),
        k(Kleur.Klaveren, Rang.Drie),
        k(Kleur.Klaveren, Rang.Vier),
      ];

      const antwoord = bepaalAntwoordOpOpening(zwakSA, openingsBodSA);
      expect(antwoord).toEqual({ type: BodType.Pas });
    });

    it('inviteert met 2SA bij 8-9 HCP en evenwichtige verdeling', () => {
      // 9 HCP, evenwichtig 4-3-3-3
      const inviterendSA: Hand = [
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Vier),
        k(Kleur.Klaveren, Rang.Twee),
        k(Kleur.Klaveren, Rang.Drie),
        k(Kleur.Klaveren, Rang.Vier),
      ];

      const antwoord = bepaalAntwoordOpOpening(inviterendSA, openingsBodSA);
      expect(antwoord).toEqual({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.SansAtout,
      });
    });

    it('biedt direct 3SA manche bij 10-15 HCP en evenwichtige verdeling', () => {
      // 12 HCP, evenwichtig
      const mancheSA: Hand = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Vier),
        k(Kleur.Klaveren, Rang.Vrouw),
        k(Kleur.Klaveren, Rang.Twee),
        k(Kleur.Klaveren, Rang.Drie),
      ];

      const antwoord = bepaalAntwoordOpOpening(mancheSA, openingsBodSA);
      expect(antwoord).toEqual({
        type: BodType.Bod,
        niveau: 3,
        kleur: BiedKleur.SansAtout,
      });
    });
  });

  describe('5. Geïntegreerde kiesBieding Functie', () => {
    it('kiest automatisch een opening bij ronde "opening" en een antwoord bij "eerste_antwoord"', () => {
      // Hand met 16 HCP evenwichtig
      const sterkeHand: Hand = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Boer),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Klaveren, Rang.Heer),
        k(Kleur.Klaveren, Rang.Twee),
        k(Kleur.Klaveren, Rang.Drie),
      ];

      // Ronde opening: opent 1SA
      const contextOpening = bepaalBiedContext([]);
      const bodOpening = kiesBieding(sterkeHand, contextOpening);
      expect(bodOpening).toEqual({
        type: BodType.Bod,
        niveau: 1,
        kleur: BiedKleur.SansAtout,
      });

      // Ronde eerste_antwoord na partner's 1♠: met 16 HCP en 4 Schoppen biedt manche 4♠
      const contextAntwoord = bepaalBiedContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
        { type: BodType.Pas },
      ]);
      const bodAntwoord = kiesBieding(sterkeHand, contextAntwoord);
      expect(bodAntwoord).toEqual({
        type: BodType.Bod,
        niveau: 4,
        kleur: BiedKleur.Schoppen,
      });
    });
  });
});
