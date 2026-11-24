import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ALLE_BASIS_REGELS, INGEBOUWDE_JSON_SYSTEMEN } from '../src/data/bidding';
import { bepaalBieding } from '../src/engine/biddingEngine';
import {
  draaiBiedBenchmark,
  laadBenchmarkSpellen,
  simuleerBenchmarkDeal,
  type BenchmarkDeal,
} from '../src/engine/biddingBenchmark';
import type { BiedSysteemProfiel } from '../src/engine/biddingSchema';
import { BodType, Kleur as BiedKleur, type BiedContext, type Speler } from '../src/types/bidding';
import type { Hand } from '../src/types/cards';
import { parseHandNaarKaarten } from '../src/engine/pbn';

function handVanPbn(pbn: string): Hand {
  return parseHandNaarKaarten(pbn);
}

function basisContext(
  biedverloop: BiedContext['biedverloop'] = [],
  speler: Speler = 'south',
  kwetsbaarheid: BiedContext['kwetsbaarheid'] = { wij: false, zij: false }
): BiedContext {
  return {
    biedverloop,
    isAanBod: true,
    isGedoubleerd: false,
    isRegedoubleerd: false,
    kwetsbaarheid,
    speler,
  };
}

const SVH_PROFIEL = INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'standaard-vijfkaart-hoog')!;
const BTV_PROFIEL = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, '../examples/bridge-tv/bridge-tv.json'), 'utf8')
) as BiedSysteemProfiel;
const BENCHMARK_SPELLEN = laadBenchmarkSpellen(
  fs.readFileSync(path.resolve(__dirname, './fixtures/bidding-benchmark-100.json'), 'utf8')
);
const DEAL_BY_ID = new Map<string, BenchmarkDeal>(BENCHMARK_SPELLEN.map((s) => [s.id, s]));

describe('Sessie 226 — Afsluitende 1SA Fijnslijping & Benchmark-afronding (90%+)', () => {
  describe('1. Perspectiefafscherming, Zwakke 2 Zar-gat & 1SA Jacoby/Stayman/Invite-consistentie', () => {
    it('voorkomt dat antwoorder rebid-opener-1s-na-1d-1h afvuurt na 1♦ – (1♥) en doubleert negatief (X)', () => {
      const ctxNa1D1H = basisContext(
        [
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten, speler: 'south' },
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'west' },
        ],
        'north'
      );
      const noordMet4S = handVanPbn('A732.2.KT.JT9852');
      const resNbb = bepaalBieding(noordMet4S, ctxNa1D1H, SVH_PROFIEL);
      const resBtv = bepaalBieding(noordMet4S, ctxNa1D1H, BTV_PROFIEL);

      expect(resNbb.bod.type).toBe(BodType.Double);
      expect(resNbb.analyse.herkomst.regelId).not.toBe('rebid-opener-1s-na-1d-1h');
      expect(resBtv.bod.type).toBe(BodType.Double);
      expect(resBtv.analyse.herkomst.regelId).not.toBe('rebid-opener-1s-na-1d-1h');
    });

    it('opent Zwakke 2♠ met 9 HCP goede 6-kaart (Zar 26) in NBB Standaard Hoog zonder dood punt', () => {
      const oost9Hcp6S = handVanPbn('AKJT87.654.J54.2');
      const res = bepaalBieding(oost9Hcp6S, basisContext([], 'east'), SVH_PROFIEL);

      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(2);
      expect(res.bod.kleur).toBe(BiedKleur.Schoppen);
      expect(res.analyse.herkomst.regelId).toBe('opening-zwakke-2s');
    });

    it('handhaaft 1SA-keuzes: Jacoby 3SA -> 4♥ (3+ ♥) vs Pas (2 ♥), en 15 HCP past op 2SA terwijl 16 HCP accepteert', () => {
      const ctxNaJacoby3SA = basisContext(
        [
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'south' },
          { type: BodType.Pas, speler: 'west' },
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Ruiten, speler: 'north' },
          { type: BodType.Pas, speler: 'east' },
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, speler: 'south' },
          { type: BodType.Pas, speler: 'west' },
          { type: BodType.Bod, niveau: 3, kleur: BiedKleur.SansAtout, speler: 'north' },
          { type: BodType.Pas, speler: 'east' },
        ],
        'south'
      );
      const openaar3H = handVanPbn('KJ4.KQ8.A973.Q84');
      const openaar2H = handVanPbn('KJ42.KQ.A973.Q84');

      expect(bepaalBieding(openaar3H, ctxNaJacoby3SA, SVH_PROFIEL).bod.niveau).toBe(4);
      expect(bepaalBieding(openaar2H, ctxNaJacoby3SA, SVH_PROFIEL).bod.type).toBe(BodType.Pas);

      const ctxNa2SAInvite = basisContext(
        [
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'south' },
          { type: BodType.Pas, speler: 'west' },
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.SansAtout, speler: 'north' },
          { type: BodType.Pas, speler: 'east' },
        ],
        'south'
      );
      const min15 = handVanPbn('KQ4.JT8.AJ52.Q84');
      const max16 = handVanPbn('KQ4.AT8.AJ52.Q84');
      expect(bepaalBieding(min15, ctxNa2SAInvite, SVH_PROFIEL).bod.type).toBe(BodType.Pas);
      expect(bepaalBieding(max16, ctxNa2SAInvite, SVH_PROFIEL).bod.niveau).toBe(3);
    });
  });

  describe('2. Resterende categorie-1sa deals (BM-078, BM-079, BM-081, BM-085, BM-087, BM-089)', () => {
    it('bereikt het verwachte contract in zowel NBB Standaard Hoog als 5-kaart Hoog / 2/1 zonder fallbacks', () => {
      const verwachtingen: Array<[string, string[]]> = [
        ['BM-078', ['3C']],
        ['BM-079', ['4C']],
        ['BM-081', ['3D']],
        ['BM-085', ['5D']],
        ['BM-087', ['5C']],
        ['BM-089', ['5C']],
      ];
      for (const [id, acceptabel] of verwachtingen) {
        const deal = DEAL_BY_ID.get(id)!;
        const resNbb = simuleerBenchmarkDeal(deal, 'NBB Standaard Hoog');
        const resBtv = simuleerBenchmarkDeal(deal, '5-kaart Hoog / 2/1');

        expect(acceptabel, `${id} NBB kreeg ${resNbb.gebodenContract}`).toContain(resNbb.gebodenContract);
        expect(resNbb.onbedoeldeFallbacks, `${id} NBB fallbacks`).toEqual([]);
        expect(acceptabel, `${id} 2/1 kreeg ${resBtv.gebodenContract}`).toContain(resBtv.gebodenContract);
        expect(resBtv.onbedoeldeFallbacks, `${id} 2/1 fallbacks`).toEqual([]);
      }
    });
  });

  describe('3. Benchmark-sprong naar 90%+ totaal (85+ / 90) & 0 onbedoelde fallbacks', () => {
    it('verhoogt categorie 1sa naar >= 27/31 en totaalscore naar >= 85/90 in beide referentiesystemen', () => {
      const nbb = draaiBiedBenchmark(BENCHMARK_SPELLEN, 'NBB Standaard Hoog');
      const btv = draaiBiedBenchmark(BENCHMARK_SPELLEN, '5-kaart Hoog / 2/1');

      expect(nbb.perCategorie['1sa'].geslaagd).toBeGreaterThanOrEqual(27);
      expect(btv.perCategorie['1sa'].geslaagd).toBeGreaterThanOrEqual(27);

      expect(nbb.aantalMetOnbedoeldeFallback).toBe(0);
      expect(btv.aantalMetOnbedoeldeFallback).toBe(0);

      expect(nbb.geslaagdAantal).toBeGreaterThanOrEqual(85);
      expect(btv.geslaagdAantal).toBeGreaterThanOrEqual(86);
    }, 15000);
  });

  describe('4. Grondregel B16 — Alle nieuwe en gewijzigde regels volledig meertalig (NL / EN / FR)', () => {
    it('bevat voor alle nieuwe Sessie 226-regels geldige NL, EN (NT) en FR (SA) vertalingen', () => {
      const basisIds = [
        'negatief-doublet-resp-2c-na-1sa',
        'negatief-doublet-resp-3c-na-1sa',
        'overcall-3c-na-2dhs',
        'overcall-3d-na-2hs',
        'overcall-3h-na-2s',
        'overcall-4c-na-3s',
        'zwakke-twee-resp-3s-comp',
        'advancer-steun-4c-na-3c-comp',
        'overcall-2h-na-1x-pas-1s',
        'comp-opener-3d-na-1d-1s-2h',
        'comp-opener-5d-na-4s',
        'comp-resp-4h-preempt-na-x',
        'comp-4sa-minors-na-1h-x-4h',
        'comp-info-5c-na-4sa-minors',
        'advancer-sprongsteun-3h-na-x',
        'comp-opener-4c-na-1d-1h-x-3h',
        'comp-resp-5c-na-1d-1h-x-3h-4c',
        'advancer-nieuwe-kleur-3c-na-2s',
        'comp-opener-3s-na-1s-2h-2s-3c',
        'overcall-rebid-5c-na-3c-3s',
      ];

      const regelMap = new Map(ALLE_BASIS_REGELS.map((r) => [r.id, r]));
      for (const id of basisIds) {
        const regel = regelMap.get(id);
        expect(regel, `Basisregel ${id} ontbreekt in ALLE_BASIS_REGELS`).toBeDefined();
        expect(typeof regel!.naam).toBe('object');
        expect(typeof regel!.beschrijving).toBe('object');
        const naam = regel!.naam as { nl: string; en: string; fr: string };
        const beschr = regel!.beschrijving as { nl: string; en: string; fr: string };
        expect(naam.nl.trim().length).toBeGreaterThan(0);
        expect(naam.en.trim().length).toBeGreaterThan(0);
        expect(naam.fr.trim().length).toBeGreaterThan(0);
        expect(beschr.nl.trim().length).toBeGreaterThan(0);
        expect(beschr.en.trim().length).toBeGreaterThan(0);
        expect(beschr.fr.trim().length).toBeGreaterThan(0);
        expect(naam.en).not.toMatch(/\b[1-7]?SA\b/);
        expect(beschr.en).not.toMatch(/\b[1-7]?SA\b/);
      }

      const svhOverrides = SVH_PROFIEL.ruleOverrides ?? {};
      for (const id of ['opening-zwakke-2s', 'opening-zwakke-2h', 'opening-zwakke-2d']) {
        const ov = svhOverrides[id];
        expect(ov, `Override ${id} ontbreekt in standaard-vijfkaart-hoog.json`).toBeDefined();
        expect(typeof ov!.naam).toBe('object');
        expect(typeof ov!.beschrijving).toBe('object');
        const naam = ov!.naam as { nl: string; en: string; fr: string };
        const beschr = ov!.beschrijving as { nl: string; en: string; fr: string };
        expect(naam.nl.trim().length).toBeGreaterThan(0);
        expect(naam.en.trim().length).toBeGreaterThan(0);
        expect(naam.fr.trim().length).toBeGreaterThan(0);
        expect(beschr.nl.trim().length).toBeGreaterThan(0);
        expect(beschr.en.trim().length).toBeGreaterThan(0);
        expect(beschr.fr.trim().length).toBeGreaterThan(0);
        expect(naam.en).not.toMatch(/\b[1-7]?SA\b/);
        expect(beschr.en).not.toMatch(/\b[1-7]?SA\b/);
      }
    });
  });
});
