import { describe, it, expect } from 'vitest';
import {
  BodType,
  Kleur as BiedKleur,
  type BiedCall,
} from '../src/types/bidding';
import { Kleur, Rang, type Hand, type Kaart } from '../src/types/cards';
import {
  bepaalBiedContext,
  kiesBieding,
  STANDAARD_BIEDERMEIJER_ROOD,
} from '../src/engine/biddingEngine';

function k(kleur: Kleur, rang: Rang): Kaart {
  return { kleur, rang };
}

describe('Sessie 54 — Competitief Bieden & Tussenbiedingen (LHO/RHO Context)', () => {
  describe('1. LHO / RHO Context & Competitieve Detectie', () => {
    it('leest bodLinkerTegenstander uit en detecteert volgbodfase wanneer LHO opent', () => {
      // Biedverloop met bieder-posities:
      // West (LHO van Zuid) opent 1♦, Noord (partner van Zuid) past, Oost (RHO van Zuid) past.
      // Nu is Zuid aan de beurt.
      const calls: BiedCall[] = [
        {
          callType: 'bid',
          bieder: 'west',
          bod: { bieder: 'west', niveau: 1, kleur: 'diamonds' },
        },
        { callType: 'pass', bieder: 'north' },
        { callType: 'pass', bieder: 'east' },
      ];

      const context = bepaalBiedContext(calls, { speler: 'south' });

      expect(context.bodLinkerTegenstander).toEqual({
        type: BodType.Bod,
        niveau: 1,
        kleur: BiedKleur.Ruiten,
      });
      expect(context.ronde).toBe('volgbod');
      expect(context.isCompetitief).toBe(true);
    });

    it('leest laatsteBiedingTegenstander (RHO) uit wanneer RHO opent', () => {
      // Oost (RHO van Zuid) opent 1♥
      const calls: BiedCall[] = [
        {
          callType: 'bid',
          bieder: 'east',
          bod: { bieder: 'east', niveau: 1, kleur: 'hearts' },
        },
      ];

      const context = bepaalBiedContext(calls, { speler: 'south' });

      expect(context.laatsteBiedingTegenstander).toEqual({
        type: BodType.Bod,
        niveau: 1,
        kleur: BiedKleur.Harten,
      });
      expect(context.ronde).toBe('volgbod');
      expect(context.isCompetitief).toBe(true);
    });

    it('detecteert fase competitief wanneer tegenstander intervenieert na partner opening', () => {
      // Noord (partner) opent 1♥, Oost (RHO van Zuid) overcallt 1♠
      const calls: BiedCall[] = [
        {
          callType: 'bid',
          bieder: 'north',
          bod: { bieder: 'north', niveau: 1, kleur: 'hearts' },
        },
        {
          callType: 'bid',
          bieder: 'east',
          bod: { bieder: 'east', niveau: 1, kleur: 'spades' },
        },
      ];

      const context = bepaalBiedContext(calls, { speler: 'south' });

      expect(context.ronde).toBe('competitief');
      expect(context.isCompetitief).toBe(true);
      expect(context.laatsteBiedingPartner).toEqual({
        type: BodType.Bod,
        niveau: 1,
        kleur: BiedKleur.Harten,
      });
      expect(context.laatsteBiedingTegenstander).toEqual({
        type: BodType.Bod,
        niveau: 1,
        kleur: BiedKleur.Schoppen,
      });
    });

    it('markeert niet-competitief wanneer tegenpartij uitsluitend past', () => {
      const calls: BiedCall[] = [
        {
          callType: 'bid',
          bieder: 'north',
          bod: { bieder: 'north', niveau: 1, kleur: 'hearts' },
        },
        { callType: 'pass', bieder: 'east' },
      ];

      const context = bepaalBiedContext(calls, { speler: 'south' });

      expect(context.ronde).toBe('eerste_antwoord');
      expect(context.isCompetitief).toBe(false);
    });
  });

  describe('2. Basis Volgboden op Niveau 1 (WBF Law 18E)', () => {
    // Hand met 12 HCP en een goede 5-kaart Schoppen
    const volgbodSchoppenHand: Hand = [
      k(Kleur.Schoppen, Rang.Aas),
      k(Kleur.Schoppen, Rang.Vrouw),
      k(Kleur.Schoppen, Rang.Boer),
      k(Kleur.Schoppen, Rang.Tien),
      k(Kleur.Schoppen, Rang.Twee),
      k(Kleur.Harten, Rang.Heer),
      k(Kleur.Harten, Rang.Twee),
      k(Kleur.Ruiten, Rang.Twee),
      k(Kleur.Ruiten, Rang.Drie),
      k(Kleur.Klaveren, Rang.Boer),
      k(Kleur.Klaveren, Rang.Twee),
      k(Kleur.Klaveren, Rang.Drie),
      k(Kleur.Klaveren, Rang.Vier),
    ];

    it('biedt 1♠ als volgbod na 1♦ opening door tegenstander (LHO)', () => {
      // West (LHO) opent 1♦, Noord past, Oost past -> Zuid is aan beurt
      const calls: BiedCall[] = [
        {
          callType: 'bid',
          bieder: 'west',
          bod: { bieder: 'west', niveau: 1, kleur: 'diamonds' },
        },
        { callType: 'pass', bieder: 'north' },
        { callType: 'pass', bieder: 'east' },
      ];
      const context = bepaalBiedContext(calls, { speler: 'south' });

      const bod = kiesBieding(volgbodSchoppenHand, context, undefined, STANDAARD_BIEDERMEIJER_ROOD);

      expect(bod).toEqual({
        type: BodType.Bod,
        niveau: 1,
        kleur: BiedKleur.Schoppen,
      });
    });

    it('biedt 1♥ als volgbod met 5-kaart Harten en 13 HCP na 1♣ opening', () => {
      const volgbodHartenHand: Hand = [
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Harten, Rang.Vrouw),
        k(Kleur.Harten, Rang.Boer),
        k(Kleur.Harten, Rang.Tien),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Klaveren, Rang.Twee),
        k(Kleur.Klaveren, Rang.Drie),
        k(Kleur.Klaveren, Rang.Vier),
        k(Kleur.Klaveren, Rang.Vijf),
      ];

      const calls: BiedCall[] = [
        {
          callType: 'bid',
          bieder: 'east',
          bod: { bieder: 'east', niveau: 1, kleur: 'clubs' },
        },
      ];
      const context = bepaalBiedContext(calls, { speler: 'south' });

      const bod = kiesBieding(volgbodHartenHand, context, undefined, STANDAARD_BIEDERMEIJER_ROOD);

      expect(bod).toEqual({
        type: BodType.Bod,
        niveau: 1,
        kleur: BiedKleur.Harten,
      });
    });
  });

  describe('3. Basis Volgboden op Niveau 2 (WBF Law 18E)', () => {
    // Hand met 13 HCP en 5-kaart Harten na 1♠ opening (1♥ is illegaal, moet 2♥ zijn)
    const volgbodHartenNaSchoppen: Hand = [
      k(Kleur.Schoppen, Rang.Twee),
      k(Kleur.Schoppen, Rang.Drie),
      k(Kleur.Harten, Rang.Aas),
      k(Kleur.Harten, Rang.Heer),
      k(Kleur.Harten, Rang.Boer),
      k(Kleur.Harten, Rang.Tien),
      k(Kleur.Harten, Rang.Twee),
      k(Kleur.Ruiten, Rang.Aas),
      k(Kleur.Ruiten, Rang.Twee),
      k(Kleur.Ruiten, Rang.Drie),
      k(Kleur.Klaveren, Rang.Twee),
      k(Kleur.Klaveren, Rang.Drie),
      k(Kleur.Klaveren, Rang.Vier),
    ];

    it('biedt 2♥ als volgbod na 1♠ opening (kleur lager in rang vereist niveau 2)', () => {
      const calls: BiedCall[] = [
        {
          callType: 'bid',
          bieder: 'west',
          bod: { bieder: 'west', niveau: 1, kleur: 'spades' },
        },
        { callType: 'pass', bieder: 'north' },
        { callType: 'pass', bieder: 'east' },
      ];
      const context = bepaalBiedContext(calls, { speler: 'south' });

      const bod = kiesBieding(volgbodHartenNaSchoppen, context, undefined, STANDAARD_BIEDERMEIJER_ROOD);

      expect(bod).toEqual({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Harten,
      });
    });

    it('biedt 2♣ als volgbod na 1♦ opening met 12 HCP en 5-kaart Klaveren', () => {
      const volgbodKlaverenHand: Hand = [
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Harten, Rang.Vrouw),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Klaveren, Rang.Aas),
        k(Kleur.Klaveren, Rang.Heer),
        k(Kleur.Klaveren, Rang.Boer),
        k(Kleur.Klaveren, Rang.Tien),
        k(Kleur.Klaveren, Rang.Twee),
        k(Kleur.Klaveren, Rang.Drie),
        k(Kleur.Klaveren, Rang.Vier),
      ];

      const calls: BiedCall[] = [
        {
          callType: 'bid',
          bieder: 'west',
          bod: { bieder: 'west', niveau: 1, kleur: 'diamonds' },
        },
        { callType: 'pass', bieder: 'north' },
        { callType: 'pass', bieder: 'east' },
      ];
      const context = bepaalBiedContext(calls, { speler: 'south' });

      const bod = kiesBieding(volgbodKlaverenHand, context, undefined, STANDAARD_BIEDERMEIJER_ROOD);

      expect(bod).toEqual({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Klaveren,
      });
    });
  });

  describe('4. Pas- en Verdedigingslogica (WBF Law 18A)', () => {
    it('past met een te zwakke hand (< 10 HCP) na opening tegenstander', () => {
      // 6 HCP en 5-kaart Schoppen
      const zwakkeHandMetSchoppen: Hand = [
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Schoppen, Rang.Boer),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Schoppen, Rang.Vier),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Boer),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Klaveren, Rang.Twee),
        k(Kleur.Klaveren, Rang.Drie),
        k(Kleur.Klaveren, Rang.Vier),
        k(Kleur.Klaveren, Rang.Vijf),
      ];

      const calls: BiedCall[] = [
        {
          callType: 'bid',
          bieder: 'east',
          bod: { bieder: 'east', niveau: 1, kleur: 'hearts' },
        },
      ];
      const context = bepaalBiedContext(calls, { speler: 'south' });

      const bod = kiesBieding(zwakkeHandMetSchoppen, context, undefined, STANDAARD_BIEDERMEIJER_ROOD);

      expect(bod).toEqual({ type: BodType.Pas });
    });

    it('past met openingskracht (12 HCP) maar zonder fatsoenlijke 5-kaart kleur', () => {
      // 12 HCP, evenwichtige 4-3-3-3 hand
      const vlakkeHandZonderVijfkaart: Hand = [
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Schoppen, Rang.Boer),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Harten, Rang.Vrouw),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Klaveren, Rang.Vrouw),
        k(Kleur.Klaveren, Rang.Twee),
        k(Kleur.Klaveren, Rang.Drie),
      ];

      const calls: BiedCall[] = [
        {
          callType: 'bid',
          bieder: 'east',
          bod: { bieder: 'east', niveau: 1, kleur: 'spades' },
        },
      ];
      const context = bepaalBiedContext(calls, { speler: 'south' });

      const bod = kiesBieding(vlakkeHandZonderVijfkaart, context, undefined, STANDAARD_BIEDERMEIJER_ROOD);

      expect(bod).toEqual({ type: BodType.Pas });
    });
  });

  describe('5. Competitieve Reacties & Steun na Tussenbod', () => {
    it('biedt competitieve steun 2♥ na partner’s 1♥ opening en 1♠ tussenbod met 3+ fit en 8 HCP', () => {
      // 8 HCP, 3-kaart Harten steun aan partner
      const steunHandInCompetitie: Hand = [
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Tien),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Vrouw),
        k(Kleur.Ruiten, Rang.Boer),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Klaveren, Rang.Twee),
        k(Kleur.Klaveren, Rang.Drie),
        k(Kleur.Klaveren, Rang.Vier),
        k(Kleur.Klaveren, Rang.Vijf),
        k(Kleur.Klaveren, Rang.Zes),
      ];

      const calls: BiedCall[] = [
        {
          callType: 'bid',
          bieder: 'north',
          bod: { bieder: 'north', niveau: 1, kleur: 'hearts' },
        },
        {
          callType: 'bid',
          bieder: 'east',
          bod: { bieder: 'east', niveau: 1, kleur: 'spades' },
        },
      ];
      const context = bepaalBiedContext(calls, { speler: 'south' });

      const bod = kiesBieding(steunHandInCompetitie, context, undefined, STANDAARD_BIEDERMEIJER_ROOD);

      expect(bod).toEqual({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Harten,
      });
    });

    it('past in competitieve situatie met te weinig waarden (< 6 punten)', () => {
      const teZwakInCompetitie: Hand = [
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Harten, Rang.Boer),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Boer),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Klaveren, Rang.Twee),
        k(Kleur.Klaveren, Rang.Drie),
        k(Kleur.Klaveren, Rang.Vier),
        k(Kleur.Klaveren, Rang.Vijf),
        k(Kleur.Klaveren, Rang.Zes),
        k(Kleur.Klaveren, Rang.Zeven),
      ];

      const calls: BiedCall[] = [
        {
          callType: 'bid',
          bieder: 'north',
          bod: { bieder: 'north', niveau: 1, kleur: 'hearts' },
        },
        {
          callType: 'bid',
          bieder: 'east',
          bod: { bieder: 'east', niveau: 1, kleur: 'spades' },
        },
      ];
      const context = bepaalBiedContext(calls, { speler: 'south' });

      const bod = kiesBieding(teZwakInCompetitie, context, undefined, STANDAARD_BIEDERMEIJER_ROOD);

      expect(bod).toEqual({ type: BodType.Pas });
    });

    it('steunt partner’s 1♠ volgbod naar 2♠ met 8 HCP en fit', () => {
      // West opent 1♦, partner Noord doet volgbod 1♠, Oost past -> Zuid steunt naar 2♠
      const steunAanVolgbodHand: Hand = [
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Schoppen, Rang.Tien),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Boer),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Klaveren, Rang.Twee),
        k(Kleur.Klaveren, Rang.Drie),
        k(Kleur.Klaveren, Rang.Vier),
        k(Kleur.Klaveren, Rang.Vijf),
        k(Kleur.Klaveren, Rang.Zes),
      ];

      const calls: BiedCall[] = [
        {
          callType: 'bid',
          bieder: 'west',
          bod: { bieder: 'west', niveau: 1, kleur: 'diamonds' },
        },
        {
          callType: 'bid',
          bieder: 'north',
          bod: { bieder: 'north', niveau: 1, kleur: 'spades' },
        },
        { callType: 'pass', bieder: 'east' },
      ];
      const context = bepaalBiedContext(calls, { speler: 'south' });

      const bod = kiesBieding(steunAanVolgbodHand, context, undefined, STANDAARD_BIEDERMEIJER_ROOD);

      expect(bod).toEqual({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Schoppen,
      });
    });
  });
});
