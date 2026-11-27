import { describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  bepaalBiedContext,
  bepaalBieding,
} from '../src/engine/biddingEngine';
import {
  berekenEffectieveHcp,
  evaluerenHand,
} from '../src/engine/evaluator';
import { BodType, Kleur as BiedKleur } from '../src/types/bidding';
import { Kleur, Rang, type Hand, type Kaart } from '../src/types/cards';

function k(kleur: Kleur, rang: Rang): Kaart {
  return { kleur, rang };
}

function maakLegeOpeningsContext() {
  return bepaalBiedContext([], { speler: 'north', kwetsbaarheid: 'None' });
}

describe('Zar-punten Weging & Distributionele Slem-/Manche-afweging', () => {
  describe('1. Evaluator & berekenEffectieveHcp eenheidstests', () => {
    it('promoveert ongebalanceerde handen met >= 11 HCP en >= 28 Zar naar 12+ effectieve HCP', () => {
      // ♠AKJ964 ♥KT875 ♦4 ♣3 -> 11 HCP, 4 controls (♠A, ♠H, ♥H), L1=6, L2=5, L4=1 -> 11+4+11+5 = 31 Zar
      const hand65: Hand = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Schoppen, Rang.Boer),
        k(Kleur.Schoppen, Rang.Negen),
        k(Kleur.Schoppen, Rang.Zes),
        k(Kleur.Schoppen, Rang.Vier),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Tien),
        k(Kleur.Harten, Rang.Acht),
        k(Kleur.Harten, Rang.Zeven),
        k(Kleur.Harten, Rang.Vijf),
        k(Kleur.Ruiten, Rang.Vier),
        k(Kleur.Klaveren, Rang.Drie),
      ];
      const beoord = evaluerenHand(hand65);
      expect(beoord.hcp).toBe(11);
      expect(beoord.zarPunten).toBe(31);
      expect(berekenEffectieveHcp(beoord)).toBeGreaterThanOrEqual(13);
    });

    it('houdt vangrails intact voor 11 HCP 5-4-3-1 (Zar 27), 9 HCP 6-kaart en evenwichtige 15-17 HCP handen', () => {
      // ♠AQ543 ♥KT93 ♦6 ♣Q82 -> 11 HCP, 3 controls, 5-4-3-1 -> 11+3+9+4 = 27 Zar
      const hand11Hcp5431: Hand = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Schoppen, Rang.Vijf),
        k(Kleur.Schoppen, Rang.Vier),
        k(Kleur.Schoppen, Rang.Drie),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Tien),
        k(Kleur.Harten, Rang.Negen),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Zes),
        k(Kleur.Klaveren, Rang.Vrouw),
        k(Kleur.Klaveren, Rang.Acht),
        k(Kleur.Klaveren, Rang.Twee),
      ];
      const b11 = evaluerenHand(hand11Hcp5431);
      expect(b11.hcp).toBe(11);
      expect(b11.zarPunten).toBe(27);
      expect(berekenEffectieveHcp(b11)).toBe(11);

      // Evenwichtige 16 HCP hand (5-3-3-2): nooit promoten boven 17 HCP
      const hand16Sa: Hand = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Schoppen, Rang.Negen),
        k(Kleur.Schoppen, Rang.Vijf),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Harten, Rang.Boer),
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Acht),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Klaveren, Rang.Heer),
        k(Kleur.Klaveren, Rang.Zeven),
      ];
      const bSa = evaluerenHand(hand16Sa);
      expect(bSa.evenwichtig).toBe(true);
      expect(bSa.hcp).toBe(17);
      expect(berekenEffectieveHcp(bSa)).toBe(17);
    });
  });

  describe('2. Openingen met Zar >= 28 en vangrails op 1-niveau & 1SA', () => {
    it('opent 1♠ met een 11 HCP 6-5 distributiehand (31 Zar) in zowel NBB als 2/1', () => {
      const hand65: Hand = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Schoppen, Rang.Boer),
        k(Kleur.Schoppen, Rang.Negen),
        k(Kleur.Schoppen, Rang.Zes),
        k(Kleur.Schoppen, Rang.Vier),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Tien),
        k(Kleur.Harten, Rang.Acht),
        k(Kleur.Harten, Rang.Zeven),
        k(Kleur.Harten, Rang.Vijf),
        k(Kleur.Ruiten, Rang.Vier),
        k(Kleur.Klaveren, Rang.Drie),
      ];
      const ctx = maakLegeOpeningsContext();
      const resNbb = bepaalBieding(hand65, ctx, 'nbb-biedermeijer-groen');
      const res2o1 = bepaalBieding(hand65, ctx, 'standaard-vijfkaart-hoog');

      expect(resNbb.bod.type).toBe(BodType.Bod);
      expect(resNbb.bod.niveau).toBe(1);
      expect(resNbb.bod.kleur).toBe(BiedKleur.Schoppen);

      expect(res2o1.bod.type).toBe(BodType.Bod);
      expect(res2o1.bod.niveau).toBe(1);
      expect(res2o1.bod.kleur).toBe(BiedKleur.Schoppen);
    });

    it('opent 1♥ met een 11 HCP 6-4-3-0 renoncehand (28 Zar)', () => {
      // ♠A94 ♥AK9762 ♦T843 ♣- -> 11 HCP, 5 controls, 6-4-3-0 -> 11+5+10+6 = 32 Zar
      const hand6430: Hand = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Negen),
        k(Kleur.Schoppen, Rang.Vier),
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Harten, Rang.Heer),
        k(Kleur.Harten, Rang.Negen),
        k(Kleur.Harten, Rang.Zeven),
        k(Kleur.Harten, Rang.Zes),
        k(Kleur.Harten, Rang.Twee),
        k(Kleur.Ruiten, Rang.Tien),
        k(Kleur.Ruiten, Rang.Acht),
        k(Kleur.Ruiten, Rang.Vier),
        k(Kleur.Ruiten, Rang.Drie),
      ];
      const res = bepaalBieding(hand6430, maakLegeOpeningsContext(), 'nbb-biedermeijer-groen');
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(1);
      expect(res.bod.kleur).toBe(BiedKleur.Harten);
    });

    it('opent 1SA (en nooit 2SA) met een 16 HCP 5-3-3-2 hand', () => {
      const hand16Sa: Hand = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Schoppen, Rang.Negen),
        k(Kleur.Schoppen, Rang.Vijf),
        k(Kleur.Schoppen, Rang.Twee),
        k(Kleur.Harten, Rang.Aas),
        k(Kleur.Harten, Rang.Boer),
        k(Kleur.Harten, Rang.Vier),
        k(Kleur.Ruiten, Rang.Heer),
        k(Kleur.Ruiten, Rang.Acht),
        k(Kleur.Ruiten, Rang.Drie),
        k(Kleur.Klaveren, Rang.Heer),
        k(Kleur.Klaveren, Rang.Zeven),
      ];
      const res = bepaalBieding(hand16Sa, maakLegeOpeningsContext(), 'nbb-biedermeijer-groen');
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(1);
      expect(res.bod.kleur).toBe(BiedKleur.SansAtout);
    });

    it('opent Zwakke 2♠ met een 9 HCP 6-kaart schoppen (geen 1♠ opening)', () => {
      // ♠KQJ964 ♥73 ♦Q84 ♣72 -> 9 HCP, 1 control, 6-3-2-2 -> 9+1+9+4 = 23 Zar
      const zwakke2S: Hand = [
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Schoppen, Rang.Vrouw),
        k(Kleur.Schoppen, Rang.Boer),
        k(Kleur.Schoppen, Rang.Negen),
        k(Kleur.Schoppen, Rang.Zes),
        k(Kleur.Schoppen, Rang.Vier),
        k(Kleur.Harten, Rang.Zeven),
        k(Kleur.Harten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Vrouw),
        k(Kleur.Ruiten, Rang.Acht),
        k(Kleur.Ruiten, Rang.Vier),
        k(Kleur.Klaveren, Rang.Zeven),
        k(Kleur.Klaveren, Rang.Twee),
      ];
      const res = bepaalBieding(zwakke2S, maakLegeOpeningsContext(), 'nbb-biedermeijer-groen');
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(2);
      expect(res.bod.kleur).toBe(BiedKleur.Schoppen);
    });
  });

  describe('3. Distributionele slems & cuebids na vastgestelde troef-fit (Zar >= 31)', () => {
    it('doet een 4♣ controlebod (cuebid) na 1♠ - 3♠ met 13 HCP en 32 Zar (6-5 met ♣A)', () => {
      // ♠AKJ964 ♥QT875 ♦4 ♣A -> 13 HCP, 5 controls (♠A, ♠H, ♣A), 6-5-1-1 -> 13+5+11+5 = 34 Zar
      const slemHand13Hcp: Hand = [
        k(Kleur.Schoppen, Rang.Aas),
        k(Kleur.Schoppen, Rang.Heer),
        k(Kleur.Schoppen, Rang.Boer),
        k(Kleur.Schoppen, Rang.Negen),
        k(Kleur.Schoppen, Rang.Zes),
        k(Kleur.Schoppen, Rang.Vier),
        k(Kleur.Harten, Rang.Vrouw),
        k(Kleur.Harten, Rang.Tien),
        k(Kleur.Harten, Rang.Acht),
        k(Kleur.Harten, Rang.Zeven),
        k(Kleur.Harten, Rang.Vijf),
        k(Kleur.Ruiten, Rang.Vier),
        k(Kleur.Klaveren, Rang.Aas),
      ];
      const b = evaluerenHand(slemHand13Hcp);
      expect(b.hcp).toBe(14);
      expect(b.zarPunten).toBe(35);

      const verloopNa1s3s = [
        { type: BodType.Bod, niveau: 1 as const, kleur: BiedKleur.Schoppen, speler: 'north' as const },
        { type: BodType.Pas, speler: 'east' as const },
        { type: BodType.Bod, niveau: 3 as const, kleur: BiedKleur.Schoppen, speler: 'south' as const },
        { type: BodType.Pas, speler: 'west' as const },
      ];
      const ctx = bepaalBiedContext(verloopNa1s3s, { speler: 'north', kwetsbaarheid: 'None' });
      const res = bepaalBieding(slemHand13Hcp, ctx, 'nbb-biedermeijer-groen');

      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(4);
      expect(res.bod.kleur).toBe(BiedKleur.Klaveren);
      expect(res.analyse?.herkomst.regelId).toBe('cuebid-4c-na-major-fit');
    });

    it('houdt de 4♣ cuebid-regels in preempts-and-slam.json drietalig (NL / EN / FR — Grondregel B16)', () => {
      const slamPad = path.resolve(__dirname, '../src/data/bidding/rules/preempts-and-slam.json');
      const regels = JSON.parse(fs.readFileSync(slamPad, 'utf8'));
      for (const id of ['cuebid-4c-na-major-fit', 'cuebid-4d-na-major-fit', 'cuebid-4h-na-schoppen-fit']) {
        const regel = regels.find((r: any) => r.id === id);
        expect(regel).toBeDefined();
        expect(typeof regel.naam).toBe('object');
        expect(regel.naam.nl.length).toBeGreaterThan(3);
        expect(regel.naam.en.length).toBeGreaterThan(3);
        expect(regel.naam.fr.length).toBeGreaterThan(3);
        expect(typeof regel.beschrijving).toBe('object');
        expect(regel.beschrijving.nl.length).toBeGreaterThan(10);
        expect(regel.beschrijving.en.length).toBeGreaterThan(10);
        expect(regel.beschrijving.fr.length).toBeGreaterThan(10);
      }
    });
  });
});
