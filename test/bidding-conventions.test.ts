import { describe, it, expect } from 'vitest';
import {
  BodType,
  Kleur as BiedKleur,
  type Bieding,
} from '../src/types/bidding';
import { Kleur, Rang, type Hand, type Kaart } from '../src/types/cards';
import {
  bepaalBiedContext,
  kiesBieding,
  STANDAARD_BIEDERMEIJER_ROOD,
} from '../src/engine/biddingEngine';
import {
  STAYMAN_VRAAGBOD_REGEL,
  STAYMAN_OPENER_ANTWOORD_REGELS,
} from '../src/engine/conventions/staymanRules';
import {
  JACOBY_TRANSFER_VRAAGBOD_REGELS,
  JACOBY_OPENER_ACCEPT_REGELS,
} from '../src/engine/conventions/jacobyRules';

function k(kleur: Kleur, rang: Rang): Kaart {
  return { kleur, rang };
}

describe('Sessie 53 — Essentiële Conventies: Stayman 2♣ & Jacoby Transfers (2♦ / 2♥)', () => {
  describe('1. Atomaire regels bestaan en zijn gedefinieerd', () => {
    it('definieert STAYMAN_VRAAGBOD_REGEL en STAYMAN_OPENER_ANTWOORD_REGELS', () => {
      expect(STAYMAN_VRAAGBOD_REGEL).toBeDefined();
      expect(STAYMAN_VRAAGBOD_REGEL.id).toBe('stayman_2c');
      expect(STAYMAN_VRAAGBOD_REGEL.alert).toBe(true);

      expect(STAYMAN_OPENER_ANTWOORD_REGELS).toHaveLength(3);
      const ids = STAYMAN_OPENER_ANTWOORD_REGELS.map((r) => r.id);
      expect(ids).toContain('stayman_antwoord_geen_hoog');
      expect(ids).toContain('stayman_antwoord_harten');
      expect(ids).toContain('stayman_antwoord_schoppen');
    });

    it('definieert JACOBY_TRANSFER_VRAAGBOD_REGELS en JACOBY_OPENER_ACCEPT_REGELS', () => {
      expect(JACOBY_TRANSFER_VRAAGBOD_REGELS).toHaveLength(2);
      expect(JACOBY_OPENER_ACCEPT_REGELS).toHaveLength(2);

      const vraagIds = JACOBY_TRANSFER_VRAAGBOD_REGELS.map((r) => r.id);
      expect(vraagIds).toContain('jacoby_transfer_harten');
      expect(vraagIds).toContain('jacoby_transfer_schoppen');

      const acceptIds = JACOBY_OPENER_ACCEPT_REGELS.map((r) => r.id);
      expect(acceptIds).toContain('jacoby_accept_harten');
      expect(acceptIds).toContain('jacoby_accept_schoppen');
    });
  });

  describe('2. Stayman 2♣ Vraagbod & Antwoorden', () => {
    // Hand van bijbieder: 9 HCP met 4♠ en 4♥ (Stayman kandidaat)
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

    it('bijbieder biedt 2♣ Stayman na partner’s 1SA opening', () => {
      const verloop: Bieding[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout },
        { type: BodType.Pas },
      ];
      const context = bepaalBiedContext(verloop);
      const bod = kiesBieding(staymanHand, context, undefined, STANDAARD_BIEDERMEIJER_ROOD);

      expect(bod).toEqual({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Klaveren,
        alert: true,
      });
    });

    it('opener antwoordt 2♥ op 2♣ met een 4-kaart harten', () => {
      // Opener hand: 16 HCP met 4♥ en 2♠
      const openerMetHarten: Hand = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Harten, Rang.Vrouw),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Boer),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Klaveren, Rang.Heer),
        k(Kleur.Klaveren, Rang.Twee),
        k(Kleur.Klaveren, Rang.Drie),
        k(Kleur.Klaveren, Rang.Vier),
      ];

      // Verloop: 1SA - Pas - 2♣ - Pas -> Nu herbieding opener
      const verloop: Bieding[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren, alert: true },
        { type: BodType.Pas },
      ];
      const context = bepaalBiedContext(verloop);
      const bod = kiesBieding(openerMetHarten, context, undefined, STANDAARD_BIEDERMEIJER_ROOD);

      expect(bod).toEqual({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Harten,
        alert: false,
      });
    });

    it('opener antwoordt 2♠ op 2♣ met een 4-kaart schoppen en geen 4-kaart harten', () => {
      // Opener hand: 15 HCP met 4♠ en 3♥
      const openerMetSchoppen: Hand = [
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Klaveren, Rang.Vrouw),
        k(Kleur.Klaveren, Rang.Twee),
        k(Kleur.Klaveren, Rang.Drie),
      ];

      const verloop: Bieding[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren, alert: true },
        { type: BodType.Pas },
      ];
      const context = bepaalBiedContext(verloop);
      const bod = kiesBieding(openerMetSchoppen, context, undefined, STANDAARD_BIEDERMEIJER_ROOD);

      expect(bod).toEqual({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Schoppen,
        alert: false,
      });
    });

    it('opener antwoordt 2♦ op 2♣ wanneer opener geen 4-kaart hoog bezit', () => {
      // Opener hand: 16 HCP, verdeling 3-3-4-3 (geen 4-krt hoog)
      const openerZonderHoog: Hand = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Vrouw),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Klaveren, Rang.Heer),
        k(Kleur.Klaveren, Rang.Twee),
        k(Kleur.Klaveren, Rang.Drie),
      ];

      const verloop: Bieding[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren, alert: true },
        { type: BodType.Pas },
      ];
      const context = bepaalBiedContext(verloop);
      const bod = kiesBieding(openerZonderHoog, context, undefined, STANDAARD_BIEDERMEIJER_ROOD);

      expect(bod).toEqual({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Ruiten,
        alert: false,
      });
    });
  });

  describe('3. Jacoby Transfers Vraagbiedingen & Acceptatie', () => {
    // Hand van bijbieder: 5-kaart Harten met 7 HCP
    const transferHartenHand: Hand = [
      k(Kleur.Schoppen, Rang.Twee),
      k(Kleur.Schoppen, Rang.Drie),
      k(Kleur.Harten, Rang.Heer),
      k(Kleur.Harten, Rang.Vrouw),
      k(Kleur.Harten, Rang.Boer),
      k(Kleur.Harten, Rang.Twee),
      k(Kleur.Harten, Rang.Drie),
      k(Kleur.Ruiten, Rang.Twee),
      k(Kleur.Ruiten, Rang.Drie),
      k(Kleur.Ruiten, Rang.Vier),
      k(Kleur.Klaveren, Rang.Twee),
      k(Kleur.Klaveren, Rang.Drie),
      k(Kleur.Klaveren, Rang.Vier),
    ];

    // Hand van bijbieder: 5-kaart Schoppen met 8 HCP
    const transferSchoppenHand: Hand = [
      k(Kleur.Schoppen, Rang.Aas),
      k(Kleur.Schoppen, Rang.Vrouw),
      k(Kleur.Schoppen, Rang.Tien),
      k(Kleur.Schoppen, Rang.Twee),
      k(Kleur.Schoppen, Rang.Drie),
      k(Kleur.Harten, Rang.Twee),
      k(Kleur.Harten, Rang.Drie),
      k(Kleur.Ruiten, Rang.Boer),
      k(Kleur.Ruiten, Rang.Twee),
      k(Kleur.Ruiten, Rang.Drie),
      k(Kleur.Klaveren, Rang.Twee),
      k(Kleur.Klaveren, Rang.Drie),
      k(Kleur.Klaveren, Rang.Vier),
    ];

    it('bijbieder biedt 2♦ (Transfer naar Harten) met een 5-kaart harten na 1SA', () => {
      const verloop: Bieding[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout },
        { type: BodType.Pas },
      ];
      const context = bepaalBiedContext(verloop);
      const bod = kiesBieding(transferHartenHand, context, undefined, STANDAARD_BIEDERMEIJER_ROOD);

      expect(bod).toEqual({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Ruiten,
        alert: true,
      });
    });

    it('bijbieder biedt 2♥ (Transfer naar Schoppen) met een 5-kaart schoppen na 1SA', () => {
      const verloop: Bieding[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout },
        { type: BodType.Pas },
      ];
      const context = bepaalBiedContext(verloop);
      const bod = kiesBieding(transferSchoppenHand, context, undefined, STANDAARD_BIEDERMEIJER_ROOD);

      expect(bod).toEqual({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Harten,
        alert: true,
      });
    });

    it('opener accepteert verplicht de transfer met 2♥ na 2♦', () => {
      const openerHand: Hand = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Vrouw),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Klaveren, Rang.Heer),
        k(Kleur.Klaveren, Rang.Twee),
        k(Kleur.Klaveren, Rang.Drie),
      ];

      // Verloop: 1SA - Pas - 2♦ - Pas -> Opener moet 2♥ accepteren
      const verloop: Bieding[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Ruiten, alert: true },
        { type: BodType.Pas },
      ];
      const context = bepaalBiedContext(verloop);
      const bod = kiesBieding(openerHand, context, undefined, STANDAARD_BIEDERMEIJER_ROOD);

      expect(bod).toEqual({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Harten,
        alert: false,
      });
    });

    it('opener accepteert verplicht de transfer met 2♠ na 2♥', () => {
      const openerHand: Hand = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Vrouw),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Klaveren, Rang.Heer),
        k(Kleur.Klaveren, Rang.Twee),
        k(Kleur.Klaveren, Rang.Drie),
      ];

      // Verloop: 1SA - Pas - 2♥ - Pas -> Opener moet 2♠ accepteren
      const verloop: Bieding[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, alert: true },
        { type: BodType.Pas },
      ];
      const context = bepaalBiedContext(verloop);
      const bod = kiesBieding(openerHand, context, undefined, STANDAARD_BIEDERMEIJER_ROOD);

      expect(bod).toEqual({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Schoppen,
        alert: false,
      });
    });
  });
});
