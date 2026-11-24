import { describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  bepaalBiedContext,
  bepaalBieding,
} from '../src/engine/biddingEngine';
import {
  draaiBiedBenchmark,
  laadBenchmarkSpellen,
  simuleerBenchmarkDeal,
} from '../src/engine/biddingBenchmark';
import { resolveBiddingRuleAndFamilyInfo } from '../src/engine/bridge/biddingRuleCatalog';
import type { BiedSysteem } from '../src/engine/biddingSchema';
import { BodType, Kleur as BiedKleur } from '../src/types/bidding';
import { Kleur, Rang, type Hand, type Kaart } from '../src/types/cards';

const BENCHMARK_FIXTURE_PAD = path.resolve(
  __dirname,
  './fixtures/bidding-benchmark-100.json'
);

function k(kleur: Kleur, rang: Rang): Kaart {
  return { kleur, rang };
}

describe('Sessie 223: Bied-engine Upgrade — Forcing-vangnet, Sterke 2♣-rebids, 2-Kleurenspellen & Slemonderzoek', () => {
  const alleDeals = laadBenchmarkSpellen(fs.readFileSync(BENCHMARK_FIXTURE_PAD, 'utf8'));
  const vindDeal = (id: string) => {
    const deal = alleDeals.find((d) => d.id === id);
    if (!deal) throw new Error(`Benchmark deal ${id} niet gevonden`);
    return deal;
  };

  describe('1. Structureel Forcing-vangnet (nooit law-18a-pas-fallback op forcing bod van partner)', () => {
    const minimaalForcingSysteem: BiedSysteem = {
      id: 'test-forcing-vangnet-sys',
      naam: 'Test Forcing Vangnet',
      beschrijving: 'Minimaal testsysteem met alleen een forcing bod en geen vervolgregel',
      categorie: 'vijfkaart-hoog',
      versie: '1.0',
      auteur: 'Test',
      ingebouwd: false,
      isStandaard: false,
      schemaVersie: 1,
      actieveFamilies: {
        'test-forcing-fam': true,
      },
      customFamilies: [
        {
          id: 'test-forcing-fam',
          naam: { nl: 'Test Forcing Familie', en: 'Test Forcing Family', fr: 'Famille Forcing Test' },
          beschrijving: { nl: 'Test', en: 'Test', fr: 'Test' },
          categorie: 'openingen',
          standaardActief: true,
        },
      ],
      customRegels: [
        {
          id: 'test-forcing-1h',
          naam: { nl: '1♥ Opening', en: '1♥ Opening', fr: 'Ouverture 1♥' },
          beschrijving: { nl: '1♥ opening', en: '1♥ opening', fr: 'Ouverture 1♥' },
          familieId: 'test-forcing-fam',
          biedFase: 'opening',
          prioriteit: 90,
          condities: {
            biedverloopPatroon: '^$',
          },
          bod: '1H',
          forcingStatus: 'non-forcing',
          standaardActief: true,
        },
        {
          id: 'test-forcing-2c-mf',
          naam: { nl: '2♣ Mancheforcing', en: '2♣ Game Forcing', fr: '2♣ Forcing de Manche' },
          beschrijving: { nl: '2♣ mancheforcing', en: '2♣ game forcing', fr: '2♣ forcing de manche' },
          familieId: 'test-forcing-fam',
          biedFase: 'antwoord',
          prioriteit: 90,
          condities: {
            biedverloopPatroon: '^1H-PAS$',
          },
          bod: '2C',
          forcingStatus: 'manche-forcing',
          standaardActief: true,
        },
      ],
    };

    it('valt nooit terug op law-18a-pas-fallback wanneer partner een forcing bod deed zonder RHO-tussenbod', () => {
      const handMetSteun: Hand = [
        k(Kleur.Schoppen, Rang.Acht), k(Kleur.Schoppen, Rang.Vijf),
        k(Kleur.Harten, Rang.Aas), k(Kleur.Harten, Rang.Heer), k(Kleur.Harten, Rang.Vrouw), k(Kleur.Harten, Rang.Zeven), k(Kleur.Harten, Rang.Drie),
        k(Kleur.Ruiten, Rang.Heer), k(Kleur.Ruiten, Rang.Acht), k(Kleur.Ruiten, Rang.Twee),
        k(Kleur.Klaveren, Rang.Vrouw), k(Kleur.Klaveren, Rang.Negen), k(Kleur.Klaveren, Rang.Vier),
      ];

      const ctx = bepaalBiedContext(
        [
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'north' },
          { type: BodType.Pas, speler: 'east' },
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren, speler: 'south' },
          { type: BodType.Pas, speler: 'west' },
        ],
        { speler: 'north', dealer: 'north' }
      );

      const beslissing = bepaalBieding(handMetSteun, ctx, minimaalForcingSysteem);
      expect(beslissing.bod.type).toBe(BodType.Bod);
      expect(beslissing.analyse.herkomst.regelId).not.toBe('law-18a-pas-fallback');
      expect(beslissing.analyse.herkomst.regelId).toMatch(/^forcing-vangnet-/);

      // Meertalige catalogus-resolutie (NL / EN / FR)
      for (const locale of ['nl', 'en', 'fr'] as const) {
        const info = resolveBiddingRuleAndFamilyInfo(
          beslissing.analyse.herkomst.regelId!,
          minimaalForcingSysteem,
          locale
        );
        expect(info).not.toBeNull();
        expect(info!.ruleName.length).toBeGreaterThan(5);
        expect(info!.description.length).toBeGreaterThan(10);
      }
    });
  });

  describe('2. Sterke 2♣-openingen, rebids & vervolgbiedingen (sterk)', () => {
    it.each([
      ['BM-031', '6NT'],
      ['BM-032', '4H'],
      ['BM-033', '6NT'],
      ['BM-034', '6H'],
      ['BM-035', '3NT'],
      ['BM-036', '4S'],
      ['BM-037', '7D'],
      ['BM-038', '6NT'],
    ])('biedt %s correct uit naar %s in zowel NBB Standaard Hoog als 5-kaart Hoog / 2/1 zonder fallback', (dealId, verwacht) => {
      const deal = vindDeal(dealId);
      const resNbb = simuleerBenchmarkDeal(deal, 'standaard-vijfkaart-hoog');
      const res2o1 = simuleerBenchmarkDeal(deal, 'bridge-tv-v1-12');

      expect(resNbb.gebodenContract).toBe(verwacht);
      expect(resNbb.onbedoeldeFallbacks).toEqual([]);

      expect(res2o1.gebodenContract).toBe(verwacht);
      expect(res2o1.onbedoeldeFallbacks).toEqual([]);
    });
  });

  describe('3. 2-Kleurenspellen, Reverses, Jump Shifts & 4e Kleur Forcing (tweekleuren)', () => {
    it.each([
      ['BM-019', '6C'],
      ['BM-020', '4H'],
      ['BM-026', '6D'],
      ['BM-028', '6S'],
      ['BM-029', '4S'],
      ['BM-086', '5D'],
    ])('biedt %s correct uit naar %s in zowel NBB Standaard Hoog als 5-kaart Hoog / 2/1 zonder fallback', (dealId, verwacht) => {
      const deal = vindDeal(dealId);
      const resNbb = simuleerBenchmarkDeal(deal, 'standaard-vijfkaart-hoog');
      const res2o1 = simuleerBenchmarkDeal(deal, 'bridge-tv-v1-12');

      expect(resNbb.gebodenContract).toBe(verwacht);
      expect(resNbb.onbedoeldeFallbacks).toEqual([]);

      expect(res2o1.gebodenContract).toBe(verwacht);
      expect(res2o1.onbedoeldeFallbacks).toEqual([]);
    });
  });

  describe('4. Slemonderzoek, RKCB 1430 afronding & Kwantitatief 4SA/6SA (slem)', () => {
    it.each([
      ['BM-059', '6S'],
      ['BM-060', '7NT'],
      ['BM-061', '6H'],
      ['BM-062', '6NT'],
      ['BM-063', '6NT'],
      ['BM-064', '6C'],
      ['BM-065', '6NT'],
      ['BM-066', '6S'],
      ['BM-067', '6NT'],
      ['BM-068', '6H'],
      ['BM-070', '7D'],
    ])('biedt slemspel %s uit naar %s in zowel NBB Standaard Hoog als 5-kaart Hoog / 2/1 zonder fallback', (dealId, verwacht) => {
      const deal = vindDeal(dealId);
      const resNbb = simuleerBenchmarkDeal(deal, 'standaard-vijfkaart-hoog');
      const res2o1 = simuleerBenchmarkDeal(deal, 'bridge-tv-v1-12');

      expect(resNbb.gebodenContract).toBe(verwacht);
      expect(resNbb.onbedoeldeFallbacks).toEqual([]);

      expect(res2o1.gebodenContract).toBe(verwacht);
      expect(res2o1.onbedoeldeFallbacks).toEqual([]);
    });
  });

  describe('5. Benchmark-sprong ten opzichte van nulmeting (Sessie 222 -> Sessie 223)', () => {
    it('laat een sterke sprong zien in sterk, tweekleuren en slem en halveert onbedoelde fallbacks', () => {
      const nbb = draaiBiedBenchmark(alleDeals, 'standaard-vijfkaart-hoog');
      const btv = draaiBiedBenchmark(alleDeals, 'bridge-tv-v1-12');

      // Sterke sprong per doelcategorie (nulmeting was: sterk 0/9, slem 0/12, tweekleuren 1/11 resp. 0/11)
      expect(nbb.perCategorie['sterk'].geslaagd).toBeGreaterThanOrEqual(8);
      expect(btv.perCategorie['sterk'].geslaagd).toBeGreaterThanOrEqual(8);

      expect(nbb.perCategorie['slem'].geslaagd).toBeGreaterThanOrEqual(10);
      expect(btv.perCategorie['slem'].geslaagd).toBeGreaterThanOrEqual(10);

      expect(nbb.perCategorie['tweekleuren'].geslaagd).toBeGreaterThanOrEqual(6);
      expect(btv.perCategorie['tweekleuren'].geslaagd).toBeGreaterThanOrEqual(6);

      // Drastische daling onbedoelde fallbacks (nulmeting was 27 resp. 34)
      expect(nbb.aantalMetOnbedoeldeFallback).toBeLessThanOrEqual(10);
      expect(btv.aantalMetOnbedoeldeFallback).toBeLessThanOrEqual(12);

      // Totaalscore stijgt flink boven de nulmeting (17/90 en 22/90)
      expect(nbb.geslaagdAantal).toBeGreaterThanOrEqual(41);
      expect(btv.geslaagdAantal).toBeGreaterThanOrEqual(45);
    }, 15000);
  });
});
