import { describe, it, expect } from 'vitest';
import { Kleur, Rang, type Card, type Hand } from '../src/types/cards';
import {
  evaluerenHand,
  berekenHcp,
  berekenControls,
  berekenGorenFitPunten,
  berekenZarPunten,
} from '../src/engine/evaluator';
import {
  bepaalNatuurlijkeOpening,
  kanOpenen,
  berekenAgressieModifier,
  bepaalPreemptOpening,
  type NatuurlijkBiedOpties,
} from '../src/engine/biddingEngine';
import { BodType, Kleur as BiedKleur } from '../src/types/bidding';

function k(kleur: Kleur, rang: Rang): Card {
  return { kleur, rang };
}

describe('Sessie 50 — Hand-Evaluatie & Natuurlijke Basisbiedingen', () => {
  describe('1. Hand-Evaluator: Goren Fit-Distributie & Zar-elementen', () => {
    it('berekent Milton Work HCP en controls correct', () => {
      const hand: Hand = [
        k(Kleur.Schoppen, Rang.Aas),   // 4 HCP, 2 controls
        k(Kleur.Harten, Rang.Heer),    // 3 HCP, 1 control
        k(Kleur.Ruiten, Rang.Vrouw),   // 2 HCP, 0 controls
        k(Kleur.Klaveren, Rang.Boer),  // 1 HCP, 0 controls
      ];

      expect(berekenHcp(hand)).toBe(10);
      expect(berekenControls(hand)).toBe(3);
    });

    it('berekent Goren distributiepunten bij een fit: doubleton=+1, singleton=+2, renonce=+3', () => {
      // Fit in Schoppen (4 schoppen)
      // Harten: 1 kaart (singleton) -> +2
      // Ruiten: 2 kaarten (doubleton) -> +1
      // Klaveren: 0 kaarten (renonce / chicane) -> +3
      // Schoppen: 10 kaarten (de fit-kleur zelf telt NIET mee voor kortepunten)
      // Totaal Goren kortepunten bij schoppenfit = 2 + 1 + 3 = 6
      const hand: Hand = [
        // 10 Schoppen
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Schoppen, Rang.Boer),
        k(Kleur.Schoppen, Rang.Tien),
        k(Kleur.Schoppen, Rang.Negen),
        k(Kleur.Schoppen, Rang.Acht),
        k(Kleur.Schoppen, Rang.Zeven),
        k(Kleur.Schoppen, Rang.Zes),
        k(Kleur.Schoppen, Rang.Vijf),
        // 1 Harten (singleton)
        k(Kleur.Harten, Rang.Twee),
        // 2 Ruiten (doubleton)
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Vier),
        // 0 Klaveren (renonce)
      ];

      const gorenKortePunten = berekenGorenFitPunten(hand, Kleur.Schoppen);
      expect(gorenKortePunten).toBe(6);

      const beoordeling = evaluerenHand(hand, { fitKleur: Kleur.Schoppen });
      expect(beoordeling.kortepunten).toBe(6);
      expect(beoordeling.gorenPunten).toBe(beoordeling.hcp + 6);
    });

    it('berekent Zar-punten inclusief lengtes en controles', () => {
      // 5-4-3-1 met Aas in Schoppen (4 HCP, 2 controls), Heer in Harten (3 HCP, 1 control), rest klein (0 HCP)
      // HCP = 7, Controls = 3
      // L1 = 5, L2 = 4, L4 = 1
      // Zar distributie = (5 + 4) + (5 - 1) = 9 + 4 = 13
      // Zar totaal = 7 + 3 + 13 = 23
      const hand: Hand = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Schoppen, Rang.Vier),
        k(Kleur.Schoppen, Rang.Vijf),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Vier),
        k(Kleur.Klaveren, Rang.Twee),
      ];

      expect(berekenZarPunten(hand)).toBe(23);
      const beoordeling = evaluerenHand(hand);
      expect(beoordeling.zarPunten).toBe(23);
      expect(beoordeling.controls).toBe(3);
    });
  });

  describe('2. Openingsdrempel (HCP en Zar)', () => {
    it('past met een hand onder 12 HCP en onder 26 Zar', () => {
      // 10 HCP evenwichtig (4333), Zar = 21
      const zwakkeHand: Hand = [
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Schoppen, Rang.Boer),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Harten, Rang.Vrouw),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Klaveren, Rang.Boer),
        k(Kleur.Klaveren, Rang.Twee),
        k(Kleur.Klaveren, Rang.Drie),
      ];

      expect(kanOpenen(zwakkeHand)).toBe(false);
      const bod = bepaalNatuurlijkeOpening(zwakkeHand);
      expect(bod.type).toBe(BodType.Pas);
    });

    it('opent met 12+ HCP', () => {
      // 12 HCP met een 5-kaart schoppen
      const openingsHand: Hand = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Schoppen, Rang.Vier),
        k(Kleur.Harten, Rang.Vrouw),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Klaveren, Rang.Twee),
        k(Kleur.Klaveren, Rang.Drie),
      ];

      expect(berekenHcp(openingsHand)).toBe(12);
      expect(kanOpenen(openingsHand)).toBe(true);
      const bod = bepaalNatuurlijkeOpening(openingsHand);
      expect(bod.type).toBe(BodType.Bod);
      expect(bod.niveau).toBe(1);
    });

    it('opent met lichte hand (bijv. 11 HCP) bij een zeer sterke Zar-distributie (Zar >= 26)', () => {
      // 6-5-2-0 hand met 11 HCP (Aas, Heer, Vrouw)
      // HCP = 11, Controls = A(2) + K(1) = 3
      // L1 = 6, L2 = 5, L4 = 0
      // Zar distributie = (6 + 5) + (6 - 0) = 11 + 6 = 17
      // Zar totaal = 11 + 3 + 17 = 31 (ruim boven 26)
      const distributieveHand: Hand = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Schoppen, Rang.Tien),
        k(Kleur.Schoppen, Rang.Negen),
        k(Kleur.Schoppen, Rang.Acht),
        k(Kleur.Schoppen, Rang.Zeven),
        k(Kleur.Harten, Rang.Vrouw),
        k(Kleur.Harten, Rang.Tien),
        k(Kleur.Harten, Rang.Negen),
        k(Kleur.Harten, Rang.Acht),
        k(Kleur.Harten, Rang.Zeven),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Drie),
      ];

      expect(berekenHcp(distributieveHand)).toBe(9);
      expect(berekenZarPunten(distributieveHand)).toBeGreaterThanOrEqual(26);
      expect(kanOpenen(distributieveHand)).toBe(true);
    });
  });

  describe('3. Natuurlijke Kleurkeuze en 1SA Opening', () => {
    it('opent 1SA bij een evenwichtige hand met 15-17 HCP', () => {
      // 4-3-3-3 met 16 HCP
      const saHand: Hand = [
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

      expect(berekenHcp(saHand)).toBe(16);
      const bod = bepaalNatuurlijkeOpening(saHand);
      expect(bod).toEqual({
        type: BodType.Bod,
        niveau: 1,
        kleur: BiedKleur.SansAtout,
      });
    });

    it('opent 1♠ bij een 5-kaart Schoppen met openingskracht', () => {
      const schoppenHand: Hand = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Schoppen, Rang.Boer),
        k(Kleur.Schoppen, Rang.Tien),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Klaveren, Rang.Aas),
        k(Kleur.Klaveren, Rang.Twee),
        k(Kleur.Klaveren, Rang.Drie),
      ];

      const bod = bepaalNatuurlijkeOpening(schoppenHand);
      expect(bod).toEqual({
        type: BodType.Bod,
        niveau: 1,
        kleur: BiedKleur.Schoppen,
      });
    });

    it('opent bij twee 5-kaarten hoog (5♠ en 5♥) met de hoogste kleur (1♠)', () => {
      const tweeHogeKleurenHand: Hand = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Schoppen, Rang.Vier),
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Klaveren, Rang.Twee),
      ];

      const bod = bepaalNatuurlijkeOpening(tweeHogeKleurenHand);
      expect(bod).toEqual({
        type: BodType.Bod,
        niveau: 1,
        kleur: BiedKleur.Schoppen,
      });
    });

    it('opent bij geen 5-kaart hoog de langste minor (1♦ of 1♣)', () => {
      // 4 Schoppen, 3 Harten, 5 Ruiten, 1 Klaveren met 13 HCP
      const ruitenHand: Hand = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Schoppen, Rang.Vier),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Vier),
        k(Kleur.Klaveren, Rang.Twee),
      ];

      const bod = bepaalNatuurlijkeOpening(ruitenHand);
      expect(bod).toEqual({
        type: BodType.Bod,
        niveau: 1,
        kleur: BiedKleur.Ruiten,
      });
    });

    it('opent 1♦ bij 4-4 in de lage kleuren en 1♣ bij 3-3 in de lage kleuren', () => {
      // 4-4 in minors (2 Schoppen, 3 Harten, 4 Ruiten, 4 Klaveren, 13 HCP)
      const hand44Minors: Hand = [
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Harten, Rang.Vrouw),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Aas),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Klaveren, Rang.Aas),
        k(Kleur.Klaveren, Rang.Twee),
        k(Kleur.Klaveren, Rang.Drie),
        k(Kleur.Klaveren, Rang.Vier),
      ];

      const bod44 = bepaalNatuurlijkeOpening(hand44Minors);
      expect(bod44).toEqual({
        type: BodType.Bod,
        niveau: 1,
        kleur: BiedKleur.Ruiten,
      });

      // 3-3 in minors (4-3-3-3 verdeling, maar met 13 HCP -> onder SA-bereik van 15-17)
      const hand33Minors: Hand = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Harten, Rang.Vrouw),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Boer),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Klaveren, Rang.Heer),
        k(Kleur.Klaveren, Rang.Twee),
        k(Kleur.Klaveren, Rang.Drie),
      ];

      const bod33 = bepaalNatuurlijkeOpening(hand33Minors);
      expect(bod33).toEqual({
        type: BodType.Bod,
        niveau: 1,
        kleur: BiedKleur.Klaveren,
      });
    });

    it('ondersteunt configureerbare opties zoals 4-kaart hoog', () => {
      // 4 Schoppen, 4 Harten, 3 Ruiten, 2 Klaveren met 13 HCP
      const hand44Hoog: Hand = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Schoppen, Rang.Vier),
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Vier),
        k(Kleur.Klaveren, Rang.Twee),
        k(Kleur.Klaveren, Rang.Drie),
      ];

      const opties4Krt: NatuurlijkBiedOpties = { vierKaartHoog: true };
      const bod = bepaalNatuurlijkeOpening(hand44Hoog, opties4Krt);
      // Bij vierKaartHoog: true kan een 4-kaart hoog geopend worden (bij 4-4 hoog: 1♥ conform Acol/Biedermeijer 4-krt)
      expect(bod.type).toBe(BodType.Bod);
      expect(bod.niveau).toBe(1);
      expect(bod.kleur).toBe(BiedKleur.Harten);
    });
  });

  describe('4. Kwetsbaarheidstactiek & Preëmpts (Spec 03 / S164 herstel)', () => {
    it('geeft agressiemodifier -2 bij gunstige kwetsbaarheid, +1 bij ongunstige en 0 bij neutraal', () => {
      expect(berekenAgressieModifier({ wij: false, zij: true })).toBe(-2);
      expect(berekenAgressieModifier({ wij: true, zij: false })).toBe(1);
      expect(berekenAgressieModifier({ wij: false, zij: false })).toBe(0);
      expect(berekenAgressieModifier({ wij: true, zij: true })).toBe(0);
      expect(berekenAgressieModifier(undefined)).toBe(0);
    });

    it('past preëmpt-HCP-drempel aan o.b.v. kwetsbaarheid (5-10 gunstig, 6-10 neutraal, 7-11 ongunstig)', () => {
      // 7-kaart ♠, 5 HCP (♠ H V 6 5 4 3 2, ♥ 5 4, ♦ 4 3, ♣ 3 2 -> 5 HCP)
      const vijfHcpPreempt: Hand = [
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Schoppen, Rang.Zes),
        k(Kleur.Schoppen, Rang.Vijf),
        k(Kleur.Schoppen, Rang.Vier),
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Harten, Rang.Vijf),
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Ruiten, Rang.Vier),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Klaveren, Rang.Drie),
        k(Kleur.Klaveren, Rang.Twee),
      ];

      expect(bepaalPreemptOpening(vijfHcpPreempt, { wij: false, zij: true })).toEqual({
        type: BodType.Bod,
        niveau: 3,
        kleur: BiedKleur.Schoppen,
      });
      expect(bepaalPreemptOpening(vijfHcpPreempt, { wij: false, zij: false })).toBeUndefined();

      // 6 HCP: neutraal wel 3♠, ongunstig niet
      const zesHcpPreempt: Hand = [
        ...vijfHcpPreempt.slice(0, 7),
        k(Kleur.Harten, Rang.Aas), // 4+5=9? Wacht: Aas=4. Laat V=2 -> 4-2? Nee, vervang 5 door B(1) -> 5+1=6 HCP
        ...vijfHcpPreempt.slice(8),
      ];
      zesHcpPreempt[7] = k(Kleur.Harten, Rang.Boer);
      expect(bepaalPreemptOpening(zesHcpPreempt, { wij: false, zij: false })).toEqual({
        type: BodType.Bod,
        niveau: 3,
        kleur: BiedKleur.Schoppen,
      });
      expect(bepaalPreemptOpening(zesHcpPreempt, { wij: true, zij: false })).toBeUndefined();

      // 11 HCP: ongunstig mag 7-11 HCP nog 3-hoog openen (Spec 03 §2)
      const elfHcpPreempt: Hand = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Schoppen, Rang.Boer), // 10 HCP
        k(Kleur.Schoppen, Rang.Zes),
        k(Kleur.Schoppen, Rang.Vijf),
        k(Kleur.Schoppen, Rang.Vier),
        k(Kleur.Harten, Rang.Boer), // +1 = 11 HCP
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Ruiten, Rang.Vier),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Klaveren, Rang.Drie),
        k(Kleur.Klaveren, Rang.Twee),
      ];
      expect(bepaalPreemptOpening(elfHcpPreempt, { wij: true, zij: false })).toEqual({
        type: BodType.Bod,
        niveau: 3,
        kleur: BiedKleur.Schoppen,
      });
      expect(bepaalPreemptOpening(elfHcpPreempt, { wij: false, zij: false })).toBeUndefined();
    });

    it('opent geen preëmpt als de hand een 4-kaart in een andere hoge kleur heeft (Spec 03 §3)', () => {
      // 7-kaart ♣, 7 HCP, en een 4-kaart ♥
      const metVierkaartHoog: Hand = [
        k(Kleur.Klaveren, Rang.Heer),
        k(Kleur.Klaveren, Rang.Vrouw),
        k(Kleur.Klaveren, Rang.Boer),
        k(Kleur.Klaveren, Rang.Zes),
        k(Kleur.Klaveren, Rang.Vijf),
        k(Kleur.Klaveren, Rang.Vier),
        k(Kleur.Klaveren, Rang.Drie),
        k(Kleur.Harten, Rang.Boer),
        k(Kleur.Harten, Rang.Vijf),
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Ruiten, Rang.Twee),
      ];
      expect(bepaalPreemptOpening(metVierkaartHoog, { wij: false, zij: false })).toBeUndefined();
    });
  });
});

