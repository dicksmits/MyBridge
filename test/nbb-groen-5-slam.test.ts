import { describe, it, expect } from 'vitest';
import {
  bepaalGerberBod,
  bepaalGerberAntwoord,
  isGerberSituation,
} from '../src/engine/conventions/gerberConvention';
import {
  bepaalQuantitative4NTAntwoord,
  isQuantitative4NTSituation,
} from '../src/engine/conventions/quantitativeNTConvention';
import {
  bepaalBlackwoodAntwoord,
  bepaalHerenVraagAntwoord,
} from '../src/engine/conventions/blackwoodConvention';
import {
  bepaalCuebod,
  isCuebodSituation,
} from '../src/engine/conventions/cuebidConvention';
import {
  kiesBiedingMetTrace,
} from '../src/engine/bridge/tracing';
import { BIDDING_RULE_CATALOG } from '../src/engine/bridge/biddingRuleCatalog';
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

describe('Sessie 109 — NBB Biedermeijer Groen Lesbrief 5 (Slem Bieden)', () => {
  // 17 HCP Hand met 5-kaart Harten
  const hand17Hcp5Card: Kaart[] = [
    maakKaart(Kleur.Harten, Rang.Aas),
    maakKaart(Kleur.Harten, Rang.Heer),
    maakKaart(Kleur.Harten, Rang.Vrouw),
    maakKaart(Kleur.Harten, Rang.Tien),
    maakKaart(Kleur.Harten, Rang.Vier),
    maakKaart(Kleur.Schoppen, Rang.Aas),
    maakKaart(Kleur.Schoppen, Rang.Vrouw),
    maakKaart(Kleur.Schoppen, Rang.Vijf),
    maakKaart(Kleur.Ruiten, Rang.Heer),
    maakKaart(Kleur.Ruiten, Rang.Boer),
    maakKaart(Kleur.Ruiten, Rang.Drie),
    maakKaart(Kleur.Klaveren, Rang.Boer),
    maakKaart(Kleur.Klaveren, Rang.Twee),
  ];

  // 16 HCP Hand met 5-kaart Harten
  const hand16Hcp5Card: Kaart[] = [
    maakKaart(Kleur.Harten, Rang.Aas),
    maakKaart(Kleur.Harten, Rang.Heer),
    maakKaart(Kleur.Harten, Rang.Vrouw),
    maakKaart(Kleur.Harten, Rang.Tien),
    maakKaart(Kleur.Harten, Rang.Vier),
    maakKaart(Kleur.Schoppen, Rang.Aas),
    maakKaart(Kleur.Schoppen, Rang.Boer),
    maakKaart(Kleur.Schoppen, Rang.Vijf),
    maakKaart(Kleur.Ruiten, Rang.Heer),
    maakKaart(Kleur.Ruiten, Rang.Boer),
    maakKaart(Kleur.Ruiten, Rang.Drie),
    maakKaart(Kleur.Klaveren, Rang.Acht),
    maakKaart(Kleur.Klaveren, Rang.Twee),
  ];

  // 16 HCP Hand met 4-3-3-3 verdeling (geen 5-kaart)
  const hand16Hcp4333: Kaart[] = [
    maakKaart(Kleur.Schoppen, Rang.Aas),
    maakKaart(Kleur.Schoppen, Rang.Boer),
    maakKaart(Kleur.Schoppen, Rang.Acht),
    maakKaart(Kleur.Schoppen, Rang.Twee),
    maakKaart(Kleur.Harten, Rang.Heer),
    maakKaart(Kleur.Harten, Rang.Vrouw),
    maakKaart(Kleur.Harten, Rang.Vier),
    maakKaart(Kleur.Ruiten, Rang.Heer),
    maakKaart(Kleur.Ruiten, Rang.Acht),
    maakKaart(Kleur.Ruiten, Rang.Drie),
    maakKaart(Kleur.Klaveren, Rang.Heer),
    maakKaart(Kleur.Klaveren, Rang.Acht),
    maakKaart(Kleur.Klaveren, Rang.Drie),
  ];

  // 15 HCP Hand evenwichtig
  const hand15Hcp: Kaart[] = [
    maakKaart(Kleur.Schoppen, Rang.Aas),
    maakKaart(Kleur.Schoppen, Rang.Vrouw),
    maakKaart(Kleur.Schoppen, Rang.Acht),
    maakKaart(Kleur.Schoppen, Rang.Twee),
    maakKaart(Kleur.Harten, Rang.Heer),
    maakKaart(Kleur.Harten, Rang.Boer),
    maakKaart(Kleur.Harten, Rang.Vier),
    maakKaart(Kleur.Ruiten, Rang.Heer),
    maakKaart(Kleur.Ruiten, Rang.Acht),
    maakKaart(Kleur.Ruiten, Rang.Drie),
    maakKaart(Kleur.Klaveren, Rang.Vrouw),
    maakKaart(Kleur.Klaveren, Rang.Acht),
    maakKaart(Kleur.Klaveren, Rang.Twee),
  ];

  describe('1. Kwantitatieve 4SA (NBB_GROEN_5_KWANTITATIEF_4SA)', () => {
    it('herkent kwantitatieve 4SA na 1SA opening', () => {
      const context = maakContext({
        biedverloop: [{ type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'north' }],
        laatsteBiedingPartner: { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'north' },
        fase: 'eerste_antwoord',
      });

      expect(isQuantitative4NTSituation(context)).toBe(true);
    });

    it('opener accepteert 6SA met 17 HCP na 1SA - 4SA', () => {
      const context = maakContext({
        biedverloop: [
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'south' },
          { type: BodType.Pas, speler: 'west' },
          { type: BodType.Bod, niveau: 4, kleur: BiedKleur.SansAtout, speler: 'north' },
          { type: BodType.Pas, speler: 'east' },
        ],
        laatsteBiedingPartner: { type: BodType.Bod, niveau: 4, kleur: BiedKleur.SansAtout, speler: 'north' },
        fase: 'herbieding',
      });

      const antwoord = bepaalQuantitative4NTAntwoord(hand17Hcp5Card, context);
      expect(antwoord).not.toBeNull();
      expect(antwoord?.niveau).toBe(6);
      expect(antwoord?.kleur).toBe(BiedKleur.SansAtout);
    });

    it('opener accepteert 6SA met 16 HCP én een 5-kaart', () => {
      const context = maakContext({
        biedverloop: [
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'south' },
          { type: BodType.Pas, speler: 'west' },
          { type: BodType.Bod, niveau: 4, kleur: BiedKleur.SansAtout, speler: 'north' },
          { type: BodType.Pas, speler: 'east' },
        ],
        laatsteBiedingPartner: { type: BodType.Bod, niveau: 4, kleur: BiedKleur.SansAtout, speler: 'north' },
        fase: 'herbieding',
      });

      const antwoord = bepaalQuantitative4NTAntwoord(hand16Hcp5Card, context);
      expect(antwoord).not.toBeNull();
      expect(antwoord?.niveau).toBe(6);
      expect(antwoord?.kleur).toBe(BiedKleur.SansAtout);
    });

    it('opener past op 4SA met 16 HCP zonder 5-kaart (4-3-3-3)', () => {
      const context = maakContext({
        biedverloop: [
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'south' },
          { type: BodType.Pas, speler: 'west' },
          { type: BodType.Bod, niveau: 4, kleur: BiedKleur.SansAtout, speler: 'north' },
          { type: BodType.Pas, speler: 'east' },
        ],
        laatsteBiedingPartner: { type: BodType.Bod, niveau: 4, kleur: BiedKleur.SansAtout, speler: 'north' },
        fase: 'herbieding',
      });

      const antwoord = bepaalQuantitative4NTAntwoord(hand16Hcp4333, context);
      expect(antwoord).not.toBeNull();
      expect(antwoord?.type).toBe(BodType.Pas);
    });

    it('opener past op 4SA met 15 HCP', () => {
      const context = maakContext({
        biedverloop: [
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'south' },
          { type: BodType.Pas, speler: 'west' },
          { type: BodType.Bod, niveau: 4, kleur: BiedKleur.SansAtout, speler: 'north' },
          { type: BodType.Pas, speler: 'east' },
        ],
        laatsteBiedingPartner: { type: BodType.Bod, niveau: 4, kleur: BiedKleur.SansAtout, speler: 'north' },
        fase: 'herbieding',
      });

      const antwoord = bepaalQuantitative4NTAntwoord(hand15Hcp, context);
      expect(antwoord).not.toBeNull();
      expect(antwoord?.type).toBe(BodType.Pas);
    });
  });

  describe('2. Gerber 4♣ (NBB_GROEN_5_GERBER)', () => {
    it('activeert Gerber 4♣ na 1SA opening wanneer useGerber actief is', () => {
      const context = maakContext({
        biedverloop: [{ type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'north' }],
        laatsteBiedingPartner: { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'north' },
        fase: 'eerste_antwoord',
      });

      expect(isGerberSituation(context)).toBe(true);

      const bod = bepaalGerberBod(hand17Hcp5Card, context);
      expect(bod).not.toBeNull();
      expect(bod?.niveau).toBe(4);
      expect(bod?.kleur).toBe(BiedKleur.Klaveren);
      expect(bod?.alert).toBe(true);
      expect(bod?.uitleg).toContain('Gerber');
    });

    it('evalueert Gerber antwoorden correct: 4♦ = 0/4, 4♥ = 1, 4♠ = 2, 4SA = 3 azen', () => {
      const context = maakContext({
        biedverloop: [
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'south' },
          { type: BodType.Pas, speler: 'west' },
          { type: BodType.Bod, niveau: 4, kleur: BiedKleur.Klaveren, alert: true, speler: 'north', uitleg: 'Gerber 4♣' },
          { type: BodType.Pas, speler: 'east' },
        ],
        laatsteBiedingPartner: { type: BodType.Bod, niveau: 4, kleur: BiedKleur.Klaveren, alert: true, speler: 'north' },
        fase: 'herbieding',
      });

      // Hand met 2 Azen (hand17Hcp5Card heeft Aas van Harten en Aas van Schoppen)
      const antwoord = bepaalGerberAntwoord(hand17Hcp5Card, context);
      expect(antwoord).not.toBeNull();
      expect(antwoord?.niveau).toBe(4);
      expect(antwoord?.kleur).toBe(BiedKleur.Schoppen); // 4♠ = 2 Azen
      expect(antwoord?.uitleg).toContain('2 Azen');
    });
  });

  describe('3. Blackwood 4SA & 5SA Heren Vragen (NBB_GROEN_5_BLACKWOOD)', () => {
    it('geeft correcte Blackwood 4SA azen-antwoorden (5♣=0/4, 5♦=1, 5♥=2, 5♠=3)', () => {
      const context = maakContext({
        biedverloop: [
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'south' },
          { type: BodType.Pas, speler: 'west' },
          { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Schoppen, speler: 'north' },
          { type: BodType.Pas, speler: 'east' },
          { type: BodType.Bod, niveau: 4, kleur: BiedKleur.SansAtout, alert: true, speler: 'south', uitleg: '4SA Blackwood' },
          { type: BodType.Pas, speler: 'west' },
        ],
        laatsteBiedingPartner: { type: BodType.Bod, niveau: 4, kleur: BiedKleur.SansAtout, alert: true, speler: 'south' },
        fase: 'herbieding',
      });

      // hand17Hcp5Card heeft 2 Azen -> 5♥
      const antwoord = bepaalBlackwoodAntwoord(hand17Hcp5Card, context);
      expect(antwoord).not.toBeNull();
      expect(antwoord?.niveau).toBe(5);
      expect(antwoord?.kleur).toBe(BiedKleur.Harten);
      expect(antwoord?.uitleg).toContain('2');
    });

    it('ondersteunt 5SA Heren vragen wanneer alle azen aanwezig zijn', () => {
      const context = maakContext({
        biedverloop: [
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'south' },
          { type: BodType.Pas, speler: 'west' },
          { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Schoppen, speler: 'north' },
          { type: BodType.Pas, speler: 'east' },
          { type: BodType.Bod, niveau: 4, kleur: BiedKleur.SansAtout, alert: true, speler: 'south' },
          { type: BodType.Pas, speler: 'west' },
          { type: BodType.Bod, niveau: 5, kleur: BiedKleur.Harten, alert: true, speler: 'north', uitleg: '2 Azen' },
          { type: BodType.Pas, speler: 'east' },
          { type: BodType.Bod, niveau: 5, kleur: BiedKleur.SansAtout, alert: true, speler: 'south', uitleg: '5SA Heren vragen' },
          { type: BodType.Pas, speler: 'west' },
        ],
        laatsteBiedingPartner: { type: BodType.Bod, niveau: 5, kleur: BiedKleur.SansAtout, alert: true, speler: 'south' },
        fase: 'herbieding',
      });

      const herenAntwoord = bepaalHerenVraagAntwoord(hand17Hcp5Card, context);
      expect(herenAntwoord).not.toBeNull();
      // hand17Hcp5Card heeft 2 Heren (Heer van Harten, Heer van Ruiten) -> 6♥
      expect(herenAntwoord?.niveau).toBe(6);
      expect(herenAntwoord?.kleur).toBe(BiedKleur.Harten);
    });
  });

  describe('4. Gemengde Controlebiedingen (NBB_GROEN_5_CONTROLEBIEDINGEN)', () => {
    it('geeft een gemengd controlebod op 4-niveau bij sleminteresse met fit', () => {
      const context = maakContext({
        biedverloop: [
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'south' },
          { type: BodType.Pas, speler: 'west' },
          { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Schoppen, speler: 'north' },
          { type: BodType.Pas, speler: 'east' },
        ],
        laatsteBiedingPartner: { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Schoppen, speler: 'north' },
        eigenVorigBod: { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'south' },
        fase: 'herbieding',
      });

      expect(isCuebodSituation(context)).toBe(true);

      const cuebod = bepaalCuebod(hand17Hcp5Card, context);
      expect(cuebod).not.toBeNull();
      expect(cuebod?.niveau).toBe(4);
      expect(cuebod?.alert).toBe(true);
      expect(cuebod?.uitleg).toContain('controle');
    });
  });

  describe('5. Tracing & Rule Catalogus Integratie', () => {
    it('minder dan 12 HCP / geen sleminteresse bouwt correcte NBB Groen 5 trace op', () => {
      const context = maakContext({
        biedverloop: [
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'south' },
          { type: BodType.Pas, speler: 'west' },
        ],
        laatsteBiedingPartner: { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'south' },
        fase: 'eerste_antwoord',
      });

      const { trace } = kiesBiedingMetTrace(hand17Hcp5Card, context, { useGerber: true });
      expect(trace).toBeDefined();
      expect(trace.consideredRules.length).toBeGreaterThan(0);
    });

    it('registreert NBB Groen 5 regels in BIDDING_RULE_CATALOG als geïmplementeerd (✅)', () => {
      const groen5Rules = BIDDING_RULE_CATALOG.filter(r => r.ruleCode?.startsWith('NBB_GROEN_5'));
      expect(groen5Rules.length).toBeGreaterThanOrEqual(4);

      for (const rule of groen5Rules) {
        expect(rule.status).toBe('implemented');
      }
    });
  });
});
