import { describe, it, expect } from 'vitest';
import { Kleur as CardsKleur, Rang, type Hand } from '../src/types/cards';
import { BodType, Kleur as BiedKleur, type BiedContext, type Bieding } from '../src/types/bidding';
import { bepaalBiedContext } from '../src/engine/biddingEngine';
import {
  evaluateHandForTrace,
  kiesBiedingMetTrace,
  formatBiddingHistory,
} from '../src/engine/bridge/tracing';

describe('Sessie 102 — Inspection & Traceability Suite (Biedarchitectuur Fase 1)', () => {
  describe('1. Hand Evaluatie (Feature Extraction)', () => {
    it('evalueert hand correct voor hcp, distribution, longestSuitLength, playTricks en stopper', () => {
      // 15 HCP hand met 4-4-3-2 verdeling
      // ♠ A K 8 2 (4 krt) -> HCP 4+3=7
      // ♥ K Q 9 4 (4 krt) -> HCP 3+2=5
      // ♦ A 6 3 (3 krt) -> HCP 4
      // ♣ 8 2 (2 krt) -> HCP 0
      // Totaal HCP: 16
      const hand: Hand = [
        { kleur: CardsKleur.Schoppen, rang: Rang.Aas },
        { kleur: CardsKleur.Schoppen, rang: Rang.Heer },
        { kleur: CardsKleur.Schoppen, rang: Rang.Acht },
        { kleur: CardsKleur.Schoppen, rang: Rang.Twee },
        { kleur: CardsKleur.Harten, rang: Rang.Heer },
        { kleur: CardsKleur.Harten, rang: Rang.Vrouw },
        { kleur: CardsKleur.Harten, rang: Rang.Negen },
        { kleur: CardsKleur.Harten, rang: Rang.Vier },
        { kleur: CardsKleur.Ruiten, rang: Rang.Aas },
        { kleur: CardsKleur.Ruiten, rang: Rang.Zes },
        { kleur: CardsKleur.Ruiten, rang: Rang.Drie },
        { kleur: CardsKleur.Klaveren, rang: Rang.Acht },
        { kleur: CardsKleur.Klaveren, rang: Rang.Twee },
      ];

      // Context met tegenstander opening 1♥ (opponent suit = Harten)
      const context: BiedContext = {
        isAanBod: true,
        isGedoubleerd: false,
        isRegedoubleerd: false,
        speler: 'east',
        biedverloop: [
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'north' },
        ],
        laatsteBiedingTegenstander: {
          type: BodType.Bod,
          niveau: 1,
          kleur: BiedKleur.Harten,
          speler: 'north',
        },
      };

      const evalResult = evaluateHandForTrace(hand, context);

      expect(evalResult.hcp).toBe(16);
      expect(evalResult.zarPoints).toBe(32); // 16 HCP + 6 controls + (8 + 2 distributie) = 32 ZAR
      expect(evalResult.distribution).toEqual([4, 4, 3, 2]); // Schoppen, Harten, Ruiten, Klaveren
      expect(evalResult.longestSuitLength).toBe(4);
      expect(evalResult.playTricks).toBeGreaterThanOrEqual(4);
      expect(evalResult.hasStopperInOpponentSuit).toBe(true); // KQ94 in Harten heeft stopper
    });

    it('geeft hasStopperInOpponentSuit = false als er geen stop is in vijandelijke kleur', () => {
      const hand: Hand = [
        { kleur: CardsKleur.Schoppen, rang: Rang.Aas },
        { kleur: CardsKleur.Schoppen, rang: Rang.Heer },
        { kleur: CardsKleur.Schoppen, rang: Rang.Acht },
        { kleur: CardsKleur.Schoppen, rang: Rang.Twee },
        { kleur: CardsKleur.Harten, rang: Rang.Zes },
        { kleur: CardsKleur.Harten, rang: Rang.Drie },
        { kleur: CardsKleur.Ruiten, rang: Rang.Aas },
        { kleur: CardsKleur.Ruiten, rang: Rang.Heer },
        { kleur: CardsKleur.Ruiten, rang: Rang.Drie },
        { kleur: CardsKleur.Klaveren, rang: Rang.Aas },
        { kleur: CardsKleur.Klaveren, rang: Rang.Vrouw },
        { kleur: CardsKleur.Klaveren, rang: Rang.Acht },
        { kleur: CardsKleur.Klaveren, rang: Rang.Twee },
      ];

      const context: BiedContext = {
        isAanBod: true,
        isGedoubleerd: false,
        isRegedoubleerd: false,
        speler: 'east',
        biedverloop: [
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'north' },
        ],
      };

      const evalResult = evaluateHandForTrace(hand, context);
      expect(evalResult.hasStopperInOpponentSuit).toBe(false); // Harten 6 3 heeft geen stopper
    });
  });

  describe('2. Bieding History Formatting', () => {
    it('converteert biedverloop naar strings zoals 1♥, Pas, 1SA', () => {
      const verloop: Bieding[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout },
        { type: BodType.Double },
      ];

      const history = formatBiddingHistory(verloop);
      expect(history).toEqual(['1♥', 'Pas', '1SA', 'Doublet']);
    });
  });

  describe('3. kiesBiedingMetTrace & BiddingTrace opbouw', () => {
    it('bouwt een complete trace op bij een 1SA opening (NBB Groen 1 / Standard)', () => {
      // 16 HCP evenwichtig (4-3-3-3): 1SA opening
      // ♠ A J 7 3 (5 HCP)
      // ♥ K 9 4 (3 HCP)
      // ♦ K 8 2 (3 HCP)
      // ♣ A 8 6 2 -> wissel: A(4), J(1) = 5 HCP. Totaal 5+3+3+5 = 16 HCP
      const hand: Hand = [
        { kleur: CardsKleur.Schoppen, rang: Rang.Aas },
        { kleur: CardsKleur.Schoppen, rang: Rang.Boer },
        { kleur: CardsKleur.Schoppen, rang: Rang.Zeven },
        { kleur: CardsKleur.Schoppen, rang: Rang.Drie },
        { kleur: CardsKleur.Harten, rang: Rang.Heer },
        { kleur: CardsKleur.Harten, rang: Rang.Negen },
        { kleur: CardsKleur.Harten, rang: Rang.Vier },
        { kleur: CardsKleur.Ruiten, rang: Rang.Heer },
        { kleur: CardsKleur.Ruiten, rang: Rang.Acht },
        { kleur: CardsKleur.Ruiten, rang: Rang.Twee },
        { kleur: CardsKleur.Klaveren, rang: Rang.Aas },
        { kleur: CardsKleur.Klaveren, rang: Rang.Boer },
        { kleur: CardsKleur.Klaveren, rang: Rang.Zes },
      ];

      const context: BiedContext = {
        isAanBod: true,
        isGedoubleerd: false,
        isRegedoubleerd: false,
        speler: 'south',
        biedverloop: [],
        fase: 'opening',
      };

      const { bid, trace } = kiesBiedingMetTrace(hand, context);

      expect(bid.type).toBe(BodType.Bod);
      expect(bid.niveau).toBe(1);
      expect(bid.kleur).toBe(BiedKleur.SansAtout);

      expect(trace).toBeDefined();
      expect(trace.seat).toBe('South');
      expect(trace.handEvaluation.hcp).toBe(16);
      expect(trace.handEvaluation.distribution).toEqual([4, 3, 3, 3]);
      expect(trace.selectedBid.bid).toBe('1SA');
      expect(trace.selectedBid.triggeringRuleId).toBe('NBB_GROEN_1_OPENING');
      expect(trace.selectedBid.humanExplanation).toContain('1SA');
      expect(trace.consideredRules.length).toBeGreaterThan(0);

      // Verifieer dat NBB_GROEN_1_OPENING matched: true is
      const openingRule = trace.consideredRules.find(r => r.ruleId === 'NBB_GROEN_1_OPENING');
      expect(openingRule).toBeDefined();
      expect(openingRule?.matched).toBe(true);
    });

    it('bouwt een complete trace op bij een Pas onder openingskracht', () => {
      // 5 HCP zwakke hand
      const hand: Hand = [
        { kleur: CardsKleur.Schoppen, rang: Rang.Boer },
        { kleur: CardsKleur.Schoppen, rang: Rang.Zeven },
        { kleur: CardsKleur.Schoppen, rang: Rang.Drie },
        { kleur: CardsKleur.Harten, rang: Rang.Vrouw },
        { kleur: CardsKleur.Harten, rang: Rang.Acht },
        { kleur: CardsKleur.Harten, rang: Rang.Twee },
        { kleur: CardsKleur.Ruiten, rang: Rang.Boer },
        { kleur: CardsKleur.Ruiten, rang: Rang.Zes },
        { kleur: CardsKleur.Ruiten, rang: Rang.Vier },
        { kleur: CardsKleur.Klaveren, rang: Rang.Boer },
        { kleur: CardsKleur.Klaveren, rang: Rang.Acht },
        { kleur: CardsKleur.Klaveren, rang: Rang.Drie },
        { kleur: CardsKleur.Klaveren, rang: Rang.Twee },
      ];

      const context: BiedContext = {
        isAanBod: true,
        isGedoubleerd: false,
        isRegedoubleerd: false,
        speler: 'north',
        biedverloop: [],
        fase: 'opening',
      };

      const { bid, trace } = kiesBiedingMetTrace(hand, context);

      expect(bid.type).toBe(BodType.Pas);
      expect(trace.seat).toBe('North');
      expect(trace.selectedBid.bid).toBe('Pas');
      expect(trace.selectedBid.triggeringRuleId).toBe('STANDARD_PASS');
      expect(trace.handEvaluation.hcp).toBe(5);

      // NBB opening rule moet afgewezen zijn
      const openingRule = trace.consideredRules.find(r => r.ruleId === 'NBB_GROEN_1_OPENING');
      expect(openingRule?.matched).toBe(false);
      expect(openingRule?.rejectionReason).toContain('Onvoldoende');
    });

    it('bouwt trace op bij een informatiedoublet (NBB_GROEN_4_INFODOUBLET)', () => {
      // 14 HCP hand met kortheid in Schoppen (♠ 2), en 4-4-4 in de rest
      const hand: Hand = [
        { kleur: CardsKleur.Schoppen, rang: Rang.Twee },
        { kleur: CardsKleur.Harten, rang: Rang.Aas },
        { kleur: CardsKleur.Harten, rang: Rang.Heer },
        { kleur: CardsKleur.Harten, rang: Rang.Acht },
        { kleur: CardsKleur.Harten, rang: Rang.Drie },
        { kleur: CardsKleur.Ruiten, rang: Rang.Heer },
        { kleur: CardsKleur.Ruiten, rang: Rang.Vrouw },
        { kleur: CardsKleur.Ruiten, rang: Rang.Zeven },
        { kleur: CardsKleur.Ruiten, rang: Rang.Twee },
        { kleur: CardsKleur.Klaveren, rang: Rang.Aas },
        { kleur: CardsKleur.Klaveren, rang: Rang.Boer },
        { kleur: CardsKleur.Klaveren, rang: Rang.Acht },
        { kleur: CardsKleur.Klaveren, rang: Rang.Vier },
      ];

      const context = bepaalBiedContext(
        [{ type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen }],
        { kwetsbaarheid: { wij: false, zij: false } }
      );

      const { bid, trace } = kiesBiedingMetTrace(hand, context);

      expect(bid.type).toBe(BodType.Double);
      expect(trace.selectedBid.bid).toBe('Doublet');
      expect(trace.selectedBid.triggeringRuleId).toBe('NBB_GROEN_4_INFODOUBLET');

      const infoDoubleRule = trace.consideredRules.find(r => r.ruleId === 'NBB_GROEN_4_INFODOUBLET');
      expect(infoDoubleRule?.matched).toBe(true);
    });

    it('bouwt trace op bij een 1SA-volgbod (NBB_GROEN_4_VOLG_NT)', () => {
      // 16 HCP evenwichtig (3-3-4-3) met stop in Harten (♥ K J 5)
      // ♠ A Q 4 (6 HCP)
      // ♥ K J 5 (4 HCP)
      // ♦ A 8 6 2 (4 HCP)
      // ♣ Q 8 4 (2 HCP) -> Totaal 16 HCP, 13 kaarten
      const hand: Hand = [
        { kleur: CardsKleur.Schoppen, rang: Rang.Aas },
        { kleur: CardsKleur.Schoppen, rang: Rang.Vrouw },
        { kleur: CardsKleur.Schoppen, rang: Rang.Vier },
        { kleur: CardsKleur.Harten, rang: Rang.Heer },
        { kleur: CardsKleur.Harten, rang: Rang.Boer },
        { kleur: CardsKleur.Harten, rang: Rang.Vijf },
        { kleur: CardsKleur.Ruiten, rang: Rang.Aas },
        { kleur: CardsKleur.Ruiten, rang: Rang.Acht },
        { kleur: CardsKleur.Ruiten, rang: Rang.Zes },
        { kleur: CardsKleur.Ruiten, rang: Rang.Twee },
        { kleur: CardsKleur.Klaveren, rang: Rang.Vrouw },
        { kleur: CardsKleur.Klaveren, rang: Rang.Acht },
        { kleur: CardsKleur.Klaveren, rang: Rang.Vier },
      ];

      const context = bepaalBiedContext(
        [{ type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten }],
        { kwetsbaarheid: { wij: false, zij: false } }
      );

      const { bid, trace } = kiesBiedingMetTrace(hand, context);

      expect(bid.type).toBe(BodType.Bod);
      expect(bid.niveau).toBe(1);
      expect(bid.kleur).toBe(BiedKleur.SansAtout);
      expect(trace.selectedBid.triggeringRuleId).toBe('NBB_GROEN_4_VOLG_NT');

      const volgNtRule = trace.consideredRules.find(r => r.ruleId === 'NBB_GROEN_4_VOLG_NT');
      expect(volgNtRule?.matched).toBe(true);
    });

    it('koppelt trace aan bid.trace wanneer developerMode of trainerMode actief is', () => {
      const hand: Hand = [
        { kleur: CardsKleur.Schoppen, rang: Rang.Aas },
        { kleur: CardsKleur.Schoppen, rang: Rang.Boer },
        { kleur: CardsKleur.Schoppen, rang: Rang.Zeven },
        { kleur: CardsKleur.Schoppen, rang: Rang.Drie },
        { kleur: CardsKleur.Harten, rang: Rang.Heer },
        { kleur: CardsKleur.Harten, rang: Rang.Negen },
        { kleur: CardsKleur.Harten, rang: Rang.Vier },
        { kleur: CardsKleur.Ruiten, rang: Rang.Heer },
        { kleur: CardsKleur.Ruiten, rang: Rang.Acht },
        { kleur: CardsKleur.Ruiten, rang: Rang.Twee },
        { kleur: CardsKleur.Klaveren, rang: Rang.Aas },
        { kleur: CardsKleur.Klaveren, rang: Rang.Boer },
        { kleur: CardsKleur.Klaveren, rang: Rang.Zes },
      ];

      const context: BiedContext = {
        isAanBod: true,
        isGedoubleerd: false,
        isRegedoubleerd: false,
        speler: 'south',
        biedverloop: [],
        fase: 'opening',
      };

      // Zonder developerMode
      const { bid: normalBid } = kiesBiedingMetTrace(hand, context);
      expect(normalBid.trace).toBeUndefined();

      // Met developerMode
      const { bid: devBid, trace: devTrace } = kiesBiedingMetTrace(
        hand,
        context,
        undefined,
        undefined,
        { developerMode: true }
      );
      expect(devBid.trace).toBeDefined();
      expect(devBid.trace).toBe(devTrace);

      // Met trainerMode
      const { bid: trainerBid, trace: trainerTrace } = kiesBiedingMetTrace(
        hand,
        context,
        undefined,
        undefined,
        { trainerMode: true }
      );
      expect(trainerBid.trace).toBeDefined();
      expect(trainerBid.trace).toBe(trainerTrace);
    });
  });
});
