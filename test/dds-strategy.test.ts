import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  ddsAnalytischeKiezer,
  evalueerKaartMetDds,
  type DdsStrategieOpties,
} from '../src/engine/ai/ddsStrategy';
import { evalueerSpeelKaartPipeline, type SpeelContext } from '../src/engine/ai/playPipeline';
import { RobotSpeler } from '../src/engine/players/robotPlayer';
import {
  parseDealFromPbn,
  clearDdsStubs,
  setWasmDdsEnabled,
} from '../src/engine/double-dummy';
import { Kaart, Kleur, Rang } from '../src/types/cards';
import type { Deal } from '../src/types/cards';

describe('Sessie 41 — Koppeling WASM DDS-solver aan Laag 3 van de AI-pipeline', () => {
  const s2: Kaart = { kleur: Kleur.Schoppen, rang: Rang.Twee };
  const sK: Kaart = { kleur: Kleur.Schoppen, rang: Rang.Heer };
  const sA: Kaart = { kleur: Kleur.Schoppen, rang: Rang.Aas };

  const hQ: Kaart = { kleur: Kleur.Harten, rang: Rang.Vrouw };
  const hK: Kaart = { kleur: Kleur.Harten, rang: Rang.Heer };
  const hA: Kaart = { kleur: Kleur.Harten, rang: Rang.Aas };

  // Board 1 deal uit optimum_result.pbn
  let testDeal: Deal;

  beforeEach(() => {
    testDeal = parseDealFromPbn(
      'N:4.KJ32.842.AQ743 JT987.Q876.AK5.2 AK532.T.JT6.T985 Q6.A954.Q973.KJ6'
    );
    clearDdsStubs();
    setWasmDdsEnabled(true);
  });

  afterEach(() => {
    clearDdsStubs();
    setWasmDdsEnabled(true);
  });

  describe('Drempel-evaluatie (Smart Thresholds)', () => {
    it('slaagt DDS over en retourneert undefined bij slechts 1 legale kaart', async () => {
      let ddsAangeroepen = false;
      const context: SpeelContext = {
        huidigeSlag: [],
        legaleKaarten: [sA],
        deal: testDeal,
        positie: 'north',
      };
      const opties: DdsStrategieOpties = {
        kandidaatEvaluator: async () => {
          ddsAangeroepen = true;
          return 10;
        },
      };

      const gekozen = await ddsAnalytischeKiezer(context, opties);
      expect(gekozen).toBeUndefined();
      expect(ddsAangeroepen).toBe(false);
    });

    it('retourneert undefined als er geen deal of evaluator beschikbaar is (geruisloze fallback)', async () => {
      const context: SpeelContext = {
        huidigeSlag: [],
        legaleKaarten: [s2, sA],
        positie: 'north',
      };

      const gekozen = await ddsAnalytischeKiezer(context);
      expect(gekozen).toBeUndefined();
    });
  });

  describe('Kandidaat-evaluatie & Maximale slagen (DDS)', () => {
    it('selecteert de kaart met de hoogste opbrengst in slagen', async () => {
      // sA levert 9 slagen op, sK levert 7 slagen op, s2 levert 6 slagen op
      const context: SpeelContext = {
        huidigeSlag: [],
        legaleKaarten: [s2, sK, sA],
        deal: testDeal,
        positie: 'north',
        troef: Kleur.Schoppen,
      };

      const opties: DdsStrategieOpties = {
        kandidaatEvaluator: async (kaart) => {
          if (kaart.rang === Rang.Aas) return 9;
          if (kaart.rang === Rang.Heer) return 7;
          return 6;
        },
      };

      const gekozen = await ddsAnalytischeKiezer(context, opties);
      expect(gekozen).toEqual(sA);
    });

    it('roept berekenDDS aan via een deal-mapper voor kandidaatkaarten', async () => {
      // Registreer twee deals met verschillend aantal slagen
      const dealZwak = parseDealFromPbn(
        'N:4.KJ32.842.AQ743 JT987.Q876.AK5.2 AK532.T.JT6.T985 Q6.A954.Q973.KJ6'
      );
      const dealSterk = parseDealFromPbn(
        'N:32..A954.AQJ9875 KQ86.KQT843.QJ.K T.A975.T873.T432 AJ9754.J62.K62.6'
      );

      const context: SpeelContext = {
        huidigeSlag: [],
        legaleKaarten: [hQ, hK],
        deal: testDeal,
        positie: 'north',
        troef: Kleur.Klaveren,
      };

      const opties: DdsStrategieOpties = {
        kandidaatDealMapper: (kaart) => {
          // hK leidt naar de sterkere positie
          return kaart.rang === Rang.Heer ? dealSterk : dealZwak;
        },
      };

      const gekozen = await ddsAnalytischeKiezer(context, opties);
      expect(gekozen).toEqual(hK);
    });

    it('evalueerKaartMetDds berekent de slagen voor de juiste partij (NS vs EW)', async () => {
      const contextNS: SpeelContext = {
        huidigeSlag: [],
        legaleKaarten: [sA],
        deal: testDeal,
        positie: 'north',
        troef: Kleur.Klaveren,
      };

      const contextEW: SpeelContext = {
        huidigeSlag: [],
        legaleKaarten: [sA],
        deal: testDeal,
        positie: 'east',
        troef: Kleur.Klaveren,
      };

      const slagenNS = await evalueerKaartMetDds(sA, contextNS);
      const slagenEW = await evalueerKaartMetDds(sA, contextEW);

      // In Board 1 klaveren contract: North maakt 9 slagen, East maakt minder
      expect(typeof slagenNS).toBe('number');
      expect(typeof slagenEW).toBe('number');
      expect(slagenNS).toBeGreaterThanOrEqual(slagenEW);
    });
  });

  describe('Punt 1: Transparante Fallback & Fouttolerantie', () => {
    it('valt geruisloos terug naar Laag 2 wanneer de DDS evaluator een fout gooit', async () => {
      const context: SpeelContext = {
        huidigeSlag: [hA], // 2e hand: slag bevat al hA
        legaleKaarten: [hQ, hK],
        deal: testDeal,
        positie: 'east',
        analytischeKiezer: (ctx) =>
          ddsAnalytischeKiezer(ctx, {
            kandidaatEvaluator: async () => {
              throw new Error('WASM Out of Memory');
            },
          }),
      };

      // Mag niet crashen, moet terugvallen op Laag 2 (2e man laag: hQ)
      const gekozen = await evalueerSpeelKaartPipeline(context);
      expect(gekozen).toEqual(hQ);
    });
  });

  describe('Punt 2 & RobotSpeler Integratie', () => {
    it('RobotSpeler gebruikt standaard Laag 3 DDS-optimalisatie bij ingeschakelde optie', async () => {
      const ddsOpties: DdsStrategieOpties = {
        kandidaatEvaluator: async (kaart) => {
          // Geef de voorkeur aan de verrassende zet (hQ levert 10 slagen op ipv hK met 8)
          return kaart.rang === Rang.Vrouw ? 10 : 8;
        },
      };

      const robot = new RobotSpeler('r1', 'DdsBot', 'north', {
        gebruikDds: true,
        ddsOpties,
      });

      // Zonder DDS zou Laag 2 de Heer spelen of anderszins, met DDS kiest hij Vrouw
      const gekozen = await robot.kiesSpeelKaart([], [hQ, hK]);
      expect(gekozen).toEqual(hQ);
    });
  });
});
