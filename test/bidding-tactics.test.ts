import { describe, it, expect } from 'vitest';
import {
  BodType,
  Kleur as BiedKleur,
  type BiedCall,
  type PartijKwetsbaarheid,
} from '../src/types/bidding';
import { Kleur, Rang, type Hand, type Kaart } from '../src/types/cards';
import {
  bepaalBiedContext,
  kiesBieding,
  STANDAARD_BIEDERMEIJER_ROOD,
} from '../src/engine/biddingEngine';
import {
  bepaalKwetsbaarheidSituatie,
  berekenAgressieModifier,
} from '../src/engine/biddingTactics';

function k(kleur: Kleur, rang: Rang): Kaart {
  return { kleur, rang };
}

describe('Sessie 55 — Tactische Heuristieken (Kwetsbaarheidstactiek & Preempts)', () => {
  describe('1. Kwetsbaarheidstactiek & Situatie-evaluatie', () => {
    it('herkent gunstige, ongunstige en neutrale kwetsbaarheid correct', () => {
      const gunstig: PartijKwetsbaarheid = { wij: false, zij: true };
      const ongunstig: PartijKwetsbaarheid = { wij: true, zij: false };
      const beideNiet: PartijKwetsbaarheid = { wij: false, zij: false };
      const beideWel: PartijKwetsbaarheid = { wij: true, zij: true };

      expect(bepaalKwetsbaarheidSituatie(gunstig)).toBe('gunstig');
      expect(bepaalKwetsbaarheidSituatie(ongunstig)).toBe('ongunstig');
      expect(bepaalKwetsbaarheidSituatie(beideNiet)).toBe('neutraal');
      expect(bepaalKwetsbaarheidSituatie(beideWel)).toBe('neutraal');
    });

    it('berekent agressiemodifiers voor drempelverlaging of verhoging', () => {
      // Gunstig (groen tegen rood): verlaagt drempel met 2 à 3 punten
      expect(berekenAgressieModifier({ wij: false, zij: true })).toBeLessThanOrEqual(-2);

      // Ongunstig (rood tegen groen): verhoogt drempel (+1 of +2)
      expect(berekenAgressieModifier({ wij: true, zij: false })).toBeGreaterThanOrEqual(1);

      // Neutraal: geen aanpassing (0)
      expect(berekenAgressieModifier({ wij: false, zij: false })).toBe(0);
      expect(berekenAgressieModifier({ wij: true, zij: true })).toBe(0);
    });
  });

  describe('2. Preëmptieve Openingen op 3-hoogte (Blokboden)', () => {
    // 7-kaart Schoppen met 7 HCP (A-V-x-x-x-x-x), geen opening van 12 HCP maar klassieke 3♠ preempt
    const preemptSchoppenHand: Hand = [
      k(Kleur.Schoppen, Rang.Aas),
      k(Kleur.Schoppen, Rang.Vrouw),
      k(Kleur.Schoppen, Rang.Tien),
      k(Kleur.Schoppen, Rang.Vier),
      k(Kleur.Schoppen, Rang.Drie),
      k(Kleur.Schoppen, Rang.Twee),
      k(Kleur.Schoppen, Rang.Vijf),
      k(Kleur.Harten, Rang.Twee),
      k(Kleur.Harten, Rang.Drie),
      k(Kleur.Ruiten, Rang.Twee),
      k(Kleur.Ruiten, Rang.Drie),
      k(Kleur.Klaveren, Rang.Boer),
      k(Kleur.Klaveren, Rang.Twee),
    ];

    it('opent met 3♠ als preëmptief blokbod met een 7-kaart schoppen en 7 HCP', () => {
      const calls: BiedCall[] = [];
      const context = bepaalBiedContext(calls, { speler: 'south' });

      const bod = kiesBieding(preemptSchoppenHand, context, undefined, STANDAARD_BIEDERMEIJER_ROOD);

      expect(bod).toEqual({
        type: BodType.Bod,
        niveau: 3,
        kleur: BiedKleur.Schoppen,
      });
    });

    // 7-kaart Harten met 8 HCP (H-V-B-x-x-x-x)
    const preemptHartenHand: Hand = [
      k(Kleur.Schoppen, Rang.Twee),
      k(Kleur.Harten, Rang.Heer),
      k(Kleur.Harten, Rang.Vrouw),
      k(Kleur.Harten, Rang.Boer),
      k(Kleur.Harten, Rang.Zes),
      k(Kleur.Harten, Rang.Vier),
      k(Kleur.Harten, Rang.Drie),
      k(Kleur.Harten, Rang.Twee),
      k(Kleur.Ruiten, Rang.Twee),
      k(Kleur.Ruiten, Rang.Drie),
      k(Kleur.Ruiten, Rang.Vier),
      k(Kleur.Klaveren, Rang.Boer),
      k(Kleur.Klaveren, Rang.Twee),
    ];

    it('opent met 3♥ als preëmptief blokbod met een 7-kaart harten en 8 HCP', () => {
      const calls: BiedCall[] = [];
      const context = bepaalBiedContext(calls, { speler: 'south' });

      const bod = kiesBieding(preemptHartenHand, context, undefined, STANDAARD_BIEDERMEIJER_ROOD);

      expect(bod).toEqual({
        type: BodType.Bod,
        niveau: 3,
        kleur: BiedKleur.Harten,
      });
    });

    // 7-kaart Ruiten met 7 HCP
    const preemptRuitenHand: Hand = [
      k(Kleur.Schoppen, Rang.Twee),
      k(Kleur.Harten, Rang.Twee),
      k(Kleur.Harten, Rang.Drie),
      k(Kleur.Ruiten, Rang.Heer),
      k(Kleur.Ruiten, Rang.Vrouw),
      k(Kleur.Ruiten, Rang.Acht),
      k(Kleur.Ruiten, Rang.Zes),
      k(Kleur.Ruiten, Rang.Vier),
      k(Kleur.Ruiten, Rang.Drie),
      k(Kleur.Ruiten, Rang.Twee),
      k(Kleur.Klaveren, Rang.Boer),
      k(Kleur.Klaveren, Rang.Drie),
      k(Kleur.Klaveren, Rang.Twee),
    ];

    it('opent met 3♦ als preëmptief blokbod met een 7-kaart ruiten en 7 HCP', () => {
      const calls: BiedCall[] = [];
      const context = bepaalBiedContext(calls, { speler: 'south' });

      const bod = kiesBieding(preemptRuitenHand, context, undefined, STANDAARD_BIEDERMEIJER_ROOD);

      expect(bod).toEqual({
        type: BodType.Bod,
        niveau: 3,
        kleur: BiedKleur.Ruiten,
      });
    });
  });

  describe('3. Kwetsbaarheid Invloed op Preempts en Lichte Volgboden', () => {
    // Zeer lichte 7-kaart Schoppen met slechts 5 HCP (V-B-T-x-x-x-x + V)
    const lichtePreemptHand: Hand = [
      k(Kleur.Schoppen, Rang.Vrouw),
      k(Kleur.Schoppen, Rang.Boer),
      k(Kleur.Schoppen, Rang.Tien),
      k(Kleur.Schoppen, Rang.Zes),
      k(Kleur.Schoppen, Rang.Vier),
      k(Kleur.Schoppen, Rang.Drie),
      k(Kleur.Schoppen, Rang.Twee),
      k(Kleur.Harten, Rang.Vrouw),
      k(Kleur.Harten, Rang.Drie),
      k(Kleur.Ruiten, Rang.Twee),
      k(Kleur.Ruiten, Rang.Drie),
      k(Kleur.Klaveren, Rang.Twee),
      k(Kleur.Klaveren, Rang.Drie),
    ];

    it('opent agressief 3♠ bij gunstige kwetsbaarheid (niet kwetsbaar tegen wel)', () => {
      const calls: BiedCall[] = [];
      const context = bepaalBiedContext(calls, {
        speler: 'south',
        kwetsbaarheid: { wij: false, zij: true },
      });

      const bod = kiesBieding(lichtePreemptHand, context, undefined, STANDAARD_BIEDERMEIJER_ROOD);

      expect(bod).toEqual({
        type: BodType.Bod,
        niveau: 3,
        kleur: BiedKleur.Schoppen,
      });
    });

    it('past met dezelfde lichte 5 HCP hand bij ongunstige kwetsbaarheid (wel kwetsbaar tegen niet)', () => {
      const calls: BiedCall[] = [];
      const context = bepaalBiedContext(calls, {
        speler: 'south',
        kwetsbaarheid: { wij: true, zij: false },
      });

      const bod = kiesBieding(lichtePreemptHand, context, undefined, STANDAARD_BIEDERMEIJER_ROOD);

      expect(bod).toEqual({ type: BodType.Pas });
    });

    // Hand met 8 HCP en 5-kaart Schoppen (A-V-x-x-x + B + B): normaal vereist volgbod 10+ HCP
    const lichteVolgbodHand: Hand = [
      k(Kleur.Schoppen, Rang.Aas),
      k(Kleur.Schoppen, Rang.Vrouw),
      k(Kleur.Schoppen, Rang.Acht),
      k(Kleur.Schoppen, Rang.Vier),
      k(Kleur.Schoppen, Rang.Twee),
      k(Kleur.Harten, Rang.Boer),
      k(Kleur.Harten, Rang.Twee),
      k(Kleur.Ruiten, Rang.Boer),
      k(Kleur.Ruiten, Rang.Drie),
      k(Kleur.Klaveren, Rang.Twee),
      k(Kleur.Klaveren, Rang.Drie),
      k(Kleur.Klaveren, Rang.Vier),
      k(Kleur.Klaveren, Rang.Vijf),
    ];

    it('doet een licht volgbod 1♠ met 8 HCP bij gunstige kwetsbaarheid na 1♦ opening tegenstander', () => {
      const calls: BiedCall[] = [
        {
          callType: 'bid',
          bieder: 'west',
          bod: { bieder: 'west', niveau: 1, kleur: 'diamonds' },
        },
        { callType: 'pass', bieder: 'north' },
        { callType: 'pass', bieder: 'east' },
      ];
      const context = bepaalBiedContext(calls, {
        speler: 'south',
        kwetsbaarheid: { wij: false, zij: true },
      });

      const bod = kiesBieding(lichteVolgbodHand, context, undefined, STANDAARD_BIEDERMEIJER_ROOD);

      expect(bod).toEqual({
        type: BodType.Bod,
        niveau: 1,
        kleur: BiedKleur.Schoppen,
      });
    });

    it('past met 8 HCP bij ongunstige kwetsbaarheid (te gevaarlijk voor een kwetsbaar volgbod)', () => {
      const calls: BiedCall[] = [
        {
          callType: 'bid',
          bieder: 'west',
          bod: { bieder: 'west', niveau: 1, kleur: 'diamonds' },
        },
        { callType: 'pass', bieder: 'north' },
        { callType: 'pass', bieder: 'east' },
      ];
      const context = bepaalBiedContext(calls, {
        speler: 'south',
        kwetsbaarheid: { wij: true, zij: false },
      });

      const bod = kiesBieding(lichteVolgbodHand, context, undefined, STANDAARD_BIEDERMEIJER_ROOD);

      expect(bod).toEqual({ type: BodType.Pas });
    });
  });

  describe('4. De Wet van de Totale Slagen (Law of Total Tricks in Competitie)', () => {
    // 7 HCP en 4-kaart Schoppen fit (samen met partner's 5-kaart = 9 troeven)
    const fit9TroevenHand: Hand = [
      k(Kleur.Schoppen, Rang.Heer),
      k(Kleur.Schoppen, Rang.Tien),
      k(Kleur.Schoppen, Rang.Vier),
      k(Kleur.Schoppen, Rang.Twee),
      k(Kleur.Harten, Rang.Boer),
      k(Kleur.Harten, Rang.Twee),
      k(Kleur.Ruiten, Rang.Vrouw),
      k(Kleur.Ruiten, Rang.Twee),
      k(Kleur.Klaveren, Rang.Twee),
      k(Kleur.Klaveren, Rang.Drie),
      k(Kleur.Klaveren, Rang.Vier),
      k(Kleur.Klaveren, Rang.Vijf),
      k(Kleur.Klaveren, Rang.Zes),
    ];

    it('biedt competitief 3♠ conform de Wet van Totale Slagen bij een 9-kaart fit over 2♥ tussenbod', () => {
      // Partner Noord opent 1♠, Oost overcallt 2♥ -> Zuid heeft 4-kaart ♠ fit (9 troeven!)
      const calls: BiedCall[] = [
        {
          callType: 'bid',
          bieder: 'north',
          bod: { bieder: 'north', niveau: 1, kleur: 'spades' },
        },
        {
          callType: 'bid',
          bieder: 'east',
          bod: { bieder: 'east', niveau: 2, kleur: 'hearts' },
        },
      ];
      const context = bepaalBiedContext(calls, { speler: 'south' });

      const bod = kiesBieding(fit9TroevenHand, context, undefined, STANDAARD_BIEDERMEIJER_ROOD);

      // Met 9 troeven rechtvaardigt de Wet van Totale Slagen steun tot niveau 3 (9 slagen)!
      expect(bod).toEqual({
        type: BodType.Bod,
        niveau: 3,
        kleur: BiedKleur.Schoppen,
      });
    });

    // 7 HCP en 3-kaart Schoppen fit (samen met partner's 5-kaart = 8 troeven)
    const fit8TroevenHand: Hand = [
      k(Kleur.Schoppen, Rang.Heer),
      k(Kleur.Schoppen, Rang.Tien),
      k(Kleur.Schoppen, Rang.Twee),
      k(Kleur.Harten, Rang.Boer),
      k(Kleur.Harten, Rang.Twee),
      k(Kleur.Harten, Rang.Drie),
      k(Kleur.Ruiten, Rang.Vrouw),
      k(Kleur.Ruiten, Rang.Twee),
      k(Kleur.Klaveren, Rang.Twee),
      k(Kleur.Klaveren, Rang.Drie),
      k(Kleur.Klaveren, Rang.Vier),
      k(Kleur.Klaveren, Rang.Vijf),
      k(Kleur.Klaveren, Rang.Zes),
    ];

    it('biedt competitief 2♠ bij een 8-kaart fit over 2♥ tussenbod (8 troeven = niveau 2)', () => {
      const calls: BiedCall[] = [
        {
          callType: 'bid',
          bieder: 'north',
          bod: { bieder: 'north', niveau: 1, kleur: 'spades' },
        },
        {
          callType: 'bid',
          bieder: 'east',
          bod: { bieder: 'east', niveau: 1, kleur: 'hearts' },
        },
      ];
      const context = bepaalBiedContext(calls, { speler: 'south' });

      const bod = kiesBieding(fit8TroevenHand, context, undefined, STANDAARD_BIEDERMEIJER_ROOD);

      expect(bod).toEqual({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Schoppen,
      });
    });
  });
});
