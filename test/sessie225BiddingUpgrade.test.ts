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

describe('Sessie 225 — Competitief Bieden, Doubletten (X/XX/Negatief) & Preëmpt-verdediging', () => {
  describe('1. Doublet-spellen (splinter-regex, RKCB-afscherming, heropeningsdoublet, uitbalanceren & negatief doublet)', () => {
    it('BM-056: verwart 1♥ – (3♠) niet met een splinter en vindt 4♦ via heropeningsdoublet in beide systemen', () => {
      const ctxNa1H3S = basisContext(
        [
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'south' },
          { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Schoppen, speler: 'west' },
        ],
        'north'
      );
      const noordHand = handVanPbn('J75.AK.Q9854.T75');
      expect(bepaalBieding(noordHand, ctxNa1H3S, SVH_PROFIEL).bod.type).toBe(BodType.Pas);
      expect(bepaalBieding(noordHand, ctxNa1H3S, BTV_PROFIEL).bod.type).toBe(BodType.Pas);

      const bm056 = DEAL_BY_ID.get('BM-056')!;
      const resNbb = simuleerBenchmarkDeal(bm056, 'NBB Standaard Hoog');
      const resBtv = simuleerBenchmarkDeal(bm056, '5-kaart Hoog / 2/1');

      expect(resNbb.gebodenContract).toBe('4D');
      expect(resNbb.onbedoeldeFallbacks).toEqual([]);
      expect(resBtv.gebodenContract).toBe('4D');
      expect(resBtv.onbedoeldeFallbacks).toEqual([]);
    });

    it('BM-054 & BM-055: speelt 4♥ uit na informatiedoublet zonder onbedoelde RKCB-afslag of forcing-vangnet', () => {
      for (const id of ['BM-054', 'BM-055']) {
        const deal = DEAL_BY_ID.get(id)!;
        const resNbb = simuleerBenchmarkDeal(deal, 'NBB Standaard Hoog');
        const resBtv = simuleerBenchmarkDeal(deal, '5-kaart Hoog / 2/1');

        expect(resNbb.gebodenContract).toBe('4H');
        expect(resNbb.onbedoeldeFallbacks).toEqual([]);
        expect(resBtv.gebodenContract).toBe('4H');
        expect(resBtv.onbedoeldeFallbacks).toEqual([]);
      }
    });

    it('BM-016, BM-017, BM-053 & BM-058: biedt competitief uit na doublet/volgbod/uitbalanceren en voorkomt fallbacks', () => {
      const verwachtingen: Array<[string, string[]]> = [
        ['BM-016', ['3S']],
        ['BM-017', ['3NT']],
        ['BM-053', ['3H']],
        ['BM-058', ['4H']],
      ];
      for (const [id, acceptabel] of verwachtingen) {
        const deal = DEAL_BY_ID.get(id)!;
        const resNbb = simuleerBenchmarkDeal(deal, 'NBB Standaard Hoog');
        const resBtv = simuleerBenchmarkDeal(deal, '5-kaart Hoog / 2/1');

        expect(acceptabel).toContain(resNbb.gebodenContract);
        expect(resNbb.onbedoeldeFallbacks).toEqual([]);
        expect(acceptabel).toContain(resBtv.gebodenContract);
        expect(resBtv.onbedoeldeFallbacks).toEqual([]);
      }
    });
  });

  describe('2. Preëmpt-verdediging, System-On na (1SA)-volgbod & Sterke 2♣/Live-correcties (preempt)', () => {
    it('BM-039, BM-041, BM-042, BM-045, BM-047 & BM-050: haalt het juiste contract zonder onbedoelde fallbacks', () => {
      const verwachtingen: Array<[string, string[]]> = [
        ['BM-039', ['4S']],
        ['BM-041', ['2H']],
        ['BM-042', ['4H']],
        ['BM-045', ['3C']],
        ['BM-047', ['3C']],
        ['BM-050', ['5CX']],
      ];
      for (const [id, acceptabel] of verwachtingen) {
        const deal = DEAL_BY_ID.get(id)!;
        const resNbb = simuleerBenchmarkDeal(deal, 'NBB Standaard Hoog');
        const resBtv = simuleerBenchmarkDeal(deal, '5-kaart Hoog / 2/1');

        expect(acceptabel).toContain(resNbb.gebodenContract);
        expect(resNbb.onbedoeldeFallbacks).toEqual([]);
        expect(acceptabel).toContain(resBtv.gebodenContract);
        expect(resBtv.onbedoeldeFallbacks).toEqual([]);
      }
    });
  });

  describe('3. Competitieve 2-Kleurenspellen, Advancer Cuebid-vervolg & 2SA-invite zonder overbieden', () => {
    it('BM-005, BM-014, BM-021, BM-022, BM-023, BM-024, BM-025 & BM-090 slagen in beide systemen zonder fallback', () => {
      const verwachtingen: Array<[string, string[]]> = [
        ['BM-005', ['3NT']],
        ['BM-014', ['2NT']],
        ['BM-021', ['5D']],
        ['BM-022', ['4S']],
        ['BM-023', ['4S']],
        ['BM-024', ['4S']],
        ['BM-025', ['5D']],
        ['BM-090', ['5C']],
      ];
      for (const [id, acceptabel] of verwachtingen) {
        const deal = DEAL_BY_ID.get(id)!;
        const resNbb = simuleerBenchmarkDeal(deal, 'NBB Standaard Hoog');
        const resBtv = simuleerBenchmarkDeal(deal, '5-kaart Hoog / 2/1');

        expect(acceptabel).toContain(resNbb.gebodenContract);
        expect(resNbb.onbedoeldeFallbacks).toEqual([]);
        expect(acceptabel).toContain(resBtv.gebodenContract);
        expect(resBtv.onbedoeldeFallbacks).toEqual([]);
      }
    });
  });

  describe('4. Benchmark-sprong (doublet, preempt, tweekleuren, fit_hoog, totaalscore) & Fallback-reductie', () => {
    it('verhoogt de scores op doublet, preempt, tweekleuren en fit_hoog sterk en elimineert onbedoelde fallbacks', () => {
      const nbb = draaiBiedBenchmark(BENCHMARK_SPELLEN, 'NBB Standaard Hoog');
      const btv = draaiBiedBenchmark(BENCHMARK_SPELLEN, '5-kaart Hoog / 2/1');

      expect(nbb.perCategorie['doublet'].geslaagd).toBeGreaterThanOrEqual(7);
      expect(btv.perCategorie['doublet'].geslaagd).toBeGreaterThanOrEqual(7);

      expect(nbb.perCategorie['preempt'].geslaagd).toBeGreaterThanOrEqual(11);
      expect(btv.perCategorie['preempt'].geslaagd).toBeGreaterThanOrEqual(11);

      expect(nbb.perCategorie['tweekleuren'].geslaagd).toBeGreaterThanOrEqual(10);
      expect(btv.perCategorie['tweekleuren'].geslaagd).toBeGreaterThanOrEqual(10);

      expect(nbb.perCategorie['fit_hoog'].geslaagd).toBeGreaterThanOrEqual(7);
      expect(btv.perCategorie['fit_hoog'].geslaagd).toBeGreaterThanOrEqual(7);

      // Eliminatie van de resterende 7 onbedoelde fallbacks
      expect(nbb.aantalMetOnbedoeldeFallback).toBe(0);
      expect(btv.aantalMetOnbedoeldeFallback).toBe(0);

      // Totale benchmarkscore springt naar >= 79/90 in beide systemen
      expect(nbb.geslaagdAantal).toBeGreaterThanOrEqual(79);
      expect(btv.geslaagdAantal).toBeGreaterThanOrEqual(79);
    }, 15000);
  });

  describe('5. Grondregel B16 — Alle nieuwe en gewijzigde regels volledig meertalig (NL / EN / FR)', () => {
    it('bevat voor alle nieuwe/aangepaste basis- en Bridge TV-regels NL, EN (NT) en FR (SA) vertalingen', () => {
      const basisIds = [
        'major-splinter-opener-4sa-na-1h',
        'major-splinter-opener-4h-na-1h',
        'major-splinter-opener-4sa-na-1s',
        'major-splinter-opener-4s-na-1s',
        'rebid-opener-min-2h-na-2c',
        'rebid-responder-3c-na-2c-2h',
        'rebid-2c-2d-2h-pas-bust',
        'negatief-doublet-resp-3s-invite-na-2s',
        'negatief-doublet-opener-accept-3s-4s',
        'negatief-doublet-opener-pas-3s',
        'negatief-doublet-opener-rebid-3s-na-3x',
        'negatief-doublet-opener-rebid-4m-na-3x',
        'negatief-doublet-opener-rebid-3sa-na-3x',
        'negatief-doublet-resp-5m-na-4m',
        'negatief-doublet-resp-4s-na-3s',
        'comp-3s-na-1m-3h',
        'comp-opener-4c-na-3s-vrije',
        'comp-resp-5c-na-4c',
        'overcall-rebid-na-cuebid-3sa',
        'overcall-rebid-na-cuebid-2sa',
        'overcall-rebid-na-cuebid-min',
        'advancer-vrij-3s-invite-na-x',
        'advancer-vrij-3h-invite-na-x',
        'advancer-vrij-2s-na-x',
        'advancer-steun-3c-na-2c',
        'advancer-steun-3d-na-2d',
        'advancer-steun-4s-preempt-na-1s',
        'volg-1sa-systemon-2d',
        'volg-1sa-systemon-2h',
        'volg-1sa-systemon-2c',
        'volg-1sa-systemon-rebid-2h',
        'volg-1sa-systemon-rebid-2s',
        'volg-1sa-systemon-resp-4h',
        'volg-1sa-systemon-resp-4s',
        'comp-opener-7kaart-4s',
        'comp-opener-7kaart-4h',
        'comp-opener-tweekleur-5c-na-4s',
        'comp-resp-5d-na-5c',
        'comp-opener-tweekleur-3c-na-2s',
        'comp-advancer-4s-na-3c',
        'comp-resp-5c-na-4s',
        'comp-straf-x-na-5c',
        'comp-pas-na-straf-x',
        'overcall-uitbal-1s-sterk',
        'overcall-uitbal-1h-sterk',
        'comp-resp-2h-escape-na-uitbal',
        'comp-opener-3h-na-escape',
        'comp-advancer-2s-na-uitbal-escape',
        'heropenings-doublet-na-3niveau',
        'heropenings-doublet-resp-na-3niveau',
        'preempt-resp-5m-fit-kortheid',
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

      const btvRegels = new Map((BTV_PROFIEL.customRules ?? []).map((r) => [r.id, r]));
      for (const id of [
        'btv-rebid-accept-2sa-3sa',
        'btv-rebid-pas-2sa-min',
        'btv-volg-1sa-systemon-rebid-2h',
        'btv-volg-1sa-systemon-rebid-2s',
        'btv-volg-1sa-systemon-resp-4h',
        'btv-volg-1sa-systemon-resp-4s',
        'btv-volg-rebid-na-cuebid-3sa',
        'btv-comp-rebid-na-cuebid-4m',
        'btv-comp-rebid-na-cuebid-3m',
        'btv-comp-rebid-2h-na-x',
        'btv-antw-4h-na-1h-x-2c-2h',
        'btv-comp-opener-4h-na-1h-x-2sa',
        'btv-volg-2h-sterk-live',
      ]) {
        const regel = btvRegels.get(id);
        expect(regel, `Bridge TV regel ${id} ontbreekt`).toBeDefined();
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
    });
  });
});
