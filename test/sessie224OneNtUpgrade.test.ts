import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ALLE_BASIS_REGELS, INGEBOUWDE_JSON_SYSTEMEN } from '../src/data/bidding';
import { bepaalBieding } from '../src/engine/biddingEngine';
import {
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

describe('Sessie 224 — 1SA / 2SA Biedlijn, Stayman/Jacoby-vervolg & Realistisch Tussenbieden op 1SA', () => {
  describe('1. Strikte, realistische tussenbiedingen op 1SA (strafdoublet, natuurlijk 2-niveau, Landy)', () => {
    it('straft 1SA niet af met 15 HCP (BM-075 past in beide systemen) en doubleert wél met 16+ HCP', () => {
      const bm075 = DEAL_BY_ID.get('BM-075')!;
      const resNbb = simuleerBenchmarkDeal(bm075, 'NBB Standaard Hoog');
      const resBtv = simuleerBenchmarkDeal(bm075, '5-kaart Hoog / 2/1');

      expect(resNbb.gebodenContract).toBe('1NT');
      expect(resBtv.gebodenContract).toBe('1NT');

      const hand16 = handVanPbn('AQ84.KJ5.AT3.KQ6'); // 19 HCP
      const ctxNa1SA = basisContext(
        [{ type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'west' }],
        'north'
      );
      expect(bepaalBieding(hand16, ctxNa1SA, SVH_PROFIEL).bod.type).toBe(BodType.Double);
      expect(bepaalBieding(hand16, ctxNa1SA, BTV_PROFIEL).bod.type).toBe(BodType.Double);
    });

    it('voorkomt te lichte 5-kaart tussenbiedingen op 1SA (BM-009, BM-010, BM-011) en vereist solide 6-kaart (10-15 HCP, kwetsbaar 2+ honneurs)', () => {
      for (const id of ['BM-009', 'BM-010', 'BM-011']) {
        const deal = DEAL_BY_ID.get(id)!;
        const resNbb = simuleerBenchmarkDeal(deal, 'NBB Standaard Hoog');
        expect(resNbb.gebodenContract).toBe('1NT');
      }

      const ctxNa1SA_NV = basisContext(
        [{ type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'north' }],
        'east',
        { wij: false, zij: false }
      );
      const ctxNa1SA_Vul = basisContext(
        [{ type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'north' }],
        'east',
        { wij: true, zij: true }
      );

      // 11 HCP met magere 6-kaart ♥ (Q98652, 1 honneur): NV mag, kwetsbaar past
      const mager6H_11 = handVanPbn('A4.Q98652.KJ3.74');
      expect(bepaalBieding(mager6H_11, ctxNa1SA_NV, SVH_PROFIEL).bod).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Harten,
      });
      expect(bepaalBieding(mager6H_11, ctxNa1SA_Vul, SVH_PROFIEL).bod.type).toBe(BodType.Pas);

      // 11 HCP met solide 6-kaart ♠ (KQJ962, 3 honneurs): kwetsbaar wél 2♠
      const solide6S_11 = handVanPbn('KQJ962.A4.983.74');
      expect(bepaalBieding(solide6S_11, ctxNa1SA_Vul, SVH_PROFIEL).bod).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Schoppen,
      });
    });
  });

  describe('2. Directe 1SA-antwoorden (5422, kwantitatief 4SA/6SA) & blokkering onterecht 4SA na 1SA-3SA', () => {
    it('biedt 3NT op BM-004 (5422 met 10 HCP zonder 4M) en vermijdt 4NT op BM-006, BM-071, BM-073', () => {
      for (const id of ['BM-004', 'BM-006', 'BM-071', 'BM-073']) {
        const deal = DEAL_BY_ID.get(id)!;
        const resNbb = simuleerBenchmarkDeal(deal, 'NBB Standaard Hoog');
        const resBtv = simuleerBenchmarkDeal(deal, '5-kaart Hoog / 2/1');
        expect(resNbb.gebodenContract).toBe('3NT');
        expect(resBtv.gebodenContract).toBe('3NT');
      }
    });

    it('biedt direct 6SA met 18-19 HCP gebalanceerd na 1SA en beantwoordt kwantitatieve 4SA (16-17 HCP) correct', () => {
      const ctxNa1SA = basisContext(
        [
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'north' },
          { type: BodType.Pas, speler: 'east' },
        ],
        'south'
      );

      // 18 HCP 4-3-3-3 zonder 4M -> direct 6SA
      const bal18 = handVanPbn('AK4.KQ2.KJ3.Q864');
      expect(bepaalBieding(bal18, ctxNa1SA, SVH_PROFIEL).bod).toMatchObject({
        niveau: 6,
        kleur: BiedKleur.SansAtout,
      });
      expect(bepaalBieding(bal18, ctxNa1SA, BTV_PROFIEL).bod).toMatchObject({
        niveau: 6,
        kleur: BiedKleur.SansAtout,
      });

      // 16 HCP 4-3-3-3 zonder 4M -> kwantitatief 4SA
      const bal16 = handVanPbn('KQ4.AK2.KJ3.9864');
      expect(bepaalBieding(bal16, ctxNa1SA, SVH_PROFIEL).bod).toMatchObject({
        niveau: 4,
        kleur: BiedKleur.SansAtout,
      });

      const ctxNa1sa4sa = basisContext(
        [
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'north' },
          { type: BodType.Pas, speler: 'east' },
          { type: BodType.Bod, niveau: 4, kleur: BiedKleur.SansAtout, speler: 'south' },
          { type: BodType.Pas, speler: 'west' },
        ],
        'north'
      );
      const opener15 = handVanPbn('AJ4.K83.K942.A73');
      const opener17 = handVanPbn('AQ4.K83.AQ42.Q73');
      expect(bepaalBieding(opener15, ctxNa1sa4sa, SVH_PROFIEL).bod.type).toBe(BodType.Pas);
      expect(bepaalBieding(opener17, ctxNa1sa4sa, SVH_PROFIEL).bod).toMatchObject({
        niveau: 6,
        kleur: BiedKleur.SansAtout,
      });
    });
  });

  describe('3. Volledige Stayman- en Jacoby-doorbiedingen voor openaar en antwoorder', () => {
    it('laat openaar correct kiezen na Stayman-invite 1SA – 2♣ – 2♥/2♠ – 3♥/3♠ en 1SA – 2♣ – 2x – 2SA', () => {
      const ctxNa3H = basisContext(
        [
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'north' },
          { type: BodType.Pas, speler: 'east' },
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren, speler: 'south' },
          { type: BodType.Pas, speler: 'west' },
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, speler: 'north' },
          { type: BodType.Pas, speler: 'east' },
          { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Harten, speler: 'south' },
          { type: BodType.Pas, speler: 'west' },
        ],
        'north'
      );
      const opener15H = handVanPbn('KJ3.AQ64.K94.Q72');
      const opener17H = handVanPbn('AK3.KQ64.K94.Q72');

      expect(bepaalBieding(opener15H, ctxNa3H, SVH_PROFIEL).bod.type).toBe(BodType.Pas);
      expect(bepaalBieding(opener17H, ctxNa3H, SVH_PROFIEL).bod).toMatchObject({
        niveau: 4,
        kleur: BiedKleur.Harten,
      });
      expect(bepaalBieding(opener15H, ctxNa3H, BTV_PROFIEL).bod.type).toBe(BodType.Pas);
      expect(bepaalBieding(opener17H, ctxNa3H, BTV_PROFIEL).bod).toMatchObject({
        niveau: 4,
        kleur: BiedKleur.Harten,
      });

      const ctxNa2SA = basisContext(
        [
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'north' },
          { type: BodType.Pas, speler: 'east' },
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren, speler: 'south' },
          { type: BodType.Pas, speler: 'west' },
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Ruiten, speler: 'north' },
          { type: BodType.Pas, speler: 'east' },
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.SansAtout, speler: 'south' },
          { type: BodType.Pas, speler: 'west' },
        ],
        'north'
      );
      const opener15Bal = handVanPbn('AJ4.K83.K942.A73');
      const opener17Bal = handVanPbn('AQ4.K83.AQ42.Q73');
      expect(bepaalBieding(opener15Bal, ctxNa2SA, SVH_PROFIEL).bod.type).toBe(BodType.Pas);
      expect(bepaalBieding(opener17Bal, ctxNa2SA, SVH_PROFIEL).bod).toMatchObject({
        niveau: 3,
        kleur: BiedKleur.SansAtout,
      });
      expect(bepaalBieding(opener15Bal, ctxNa2SA, BTV_PROFIEL).bod.type).toBe(BodType.Pas);
      expect(bepaalBieding(opener17Bal, ctxNa2SA, BTV_PROFIEL).bod).toMatchObject({
        niveau: 3,
        kleur: BiedKleur.SansAtout,
      });
    });

    it('ondersteunt Stayman 4SA RKCB slemonderzoek bij 16+ HCP met 4-4 fit', () => {
      const ctxNa2H = basisContext(
        [
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'north' },
          { type: BodType.Pas, speler: 'east' },
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren, speler: 'south' },
          { type: BodType.Pas, speler: 'west' },
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, speler: 'north' },
          { type: BodType.Pas, speler: 'east' },
        ],
        'south'
      );
      const resp16FitH = handVanPbn('AQ3.KQ84.A94.K72');
      expect(bepaalBieding(resp16FitH, ctxNa2H, SVH_PROFIEL).bod).toMatchObject({
        niveau: 4,
        kleur: BiedKleur.SansAtout,
        alert: true,
      });
      expect(bepaalBieding(resp16FitH, ctxNa2H, BTV_PROFIEL).bod).toMatchObject({
        niveau: 4,
        kleur: BiedKleur.SansAtout,
        alert: true,
      });
    });

    it('laat openaar na Jacoby 1SA – 2♦ – 2♥ – 3SA/2SA/3♥ (en ♠-variant) kiezen tussen kleur en SA op basis van 3+ vs 2 steun en HCP', () => {
      const ctxNa3SA_H = basisContext(
        [
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'north' },
          { type: BodType.Pas, speler: 'east' },
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Ruiten, speler: 'south' },
          { type: BodType.Pas, speler: 'west' },
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, speler: 'north' },
          { type: BodType.Pas, speler: 'east' },
          { type: BodType.Bod, niveau: 3, kleur: BiedKleur.SansAtout, speler: 'south' },
          { type: BodType.Pas, speler: 'west' },
        ],
        'north'
      );
      const opener3H = handVanPbn('AJ4.K83.K942.A73'); // 15 HCP, 3♥
      const opener2H = handVanPbn('AJ42.K8.K942.A73'); // 15 HCP, 2♥

      expect(bepaalBieding(opener3H, ctxNa3SA_H, SVH_PROFIEL).bod).toMatchObject({
        niveau: 4,
        kleur: BiedKleur.Harten,
      });
      expect(bepaalBieding(opener2H, ctxNa3SA_H, SVH_PROFIEL).bod.type).toBe(BodType.Pas);
      expect(bepaalBieding(opener3H, ctxNa3SA_H, BTV_PROFIEL).bod).toMatchObject({
        niveau: 4,
        kleur: BiedKleur.Harten,
      });
      expect(bepaalBieding(opener2H, ctxNa3SA_H, BTV_PROFIEL).bod.type).toBe(BodType.Pas);

      const ctxNa2SA_S = basisContext(
        [
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'north' },
          { type: BodType.Pas, speler: 'east' },
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, speler: 'south' },
          { type: BodType.Pas, speler: 'west' },
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Schoppen, speler: 'north' },
          { type: BodType.Pas, speler: 'east' },
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.SansAtout, speler: 'south' },
          { type: BodType.Pas, speler: 'west' },
        ],
        'north'
      );
      const opener15_3S = handVanPbn('K83.AJ4.K942.A73'); // 15 HCP, 3♠
      const opener17_3S = handVanPbn('K83.AQ4.AQ42.Q73'); // 17 HCP, 3♠
      const opener15_2S = handVanPbn('K8.AJ42.K942.A73'); // 15 HCP, 2♠
      const opener17_2S = handVanPbn('K8.AQ42.AQ42.Q73'); // 17 HCP, 2♠

      expect(bepaalBieding(opener15_3S, ctxNa2SA_S, SVH_PROFIEL).bod).toMatchObject({
        niveau: 3,
        kleur: BiedKleur.Schoppen,
      });
      expect(bepaalBieding(opener17_3S, ctxNa2SA_S, SVH_PROFIEL).bod).toMatchObject({
        niveau: 4,
        kleur: BiedKleur.Schoppen,
      });
      expect(bepaalBieding(opener15_2S, ctxNa2SA_S, SVH_PROFIEL).bod.type).toBe(BodType.Pas);
      expect(bepaalBieding(opener17_2S, ctxNa2SA_S, SVH_PROFIEL).bod).toMatchObject({
        niveau: 3,
        kleur: BiedKleur.SansAtout,
      });

      const ctxNa3H_Inv = basisContext(
        [
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'north' },
          { type: BodType.Pas, speler: 'east' },
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Ruiten, speler: 'south' },
          { type: BodType.Pas, speler: 'west' },
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, speler: 'north' },
          { type: BodType.Pas, speler: 'east' },
          { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Harten, speler: 'south' },
          { type: BodType.Pas, speler: 'west' },
        ],
        'north'
      );
      const opener17_2H = handVanPbn('AQ42.K8.AQ42.Q73'); // 17 HCP, 2♥
      expect(bepaalBieding(opener2H, ctxNa3H_Inv, SVH_PROFIEL).bod.type).toBe(BodType.Pas);
      expect(bepaalBieding(opener17_2H, ctxNa3H_Inv, SVH_PROFIEL).bod).toMatchObject({
        niveau: 4,
        kleur: BiedKleur.Harten,
      });
    });
  });

  describe('4. Overige 1sa-benchmark spellen (Zwakke 2 + 2SA, 1♦–1SA–2SA–3SA, Negatief X–2SA–3SA, 1♣–1♥–3♣)', () => {
    it('biedt BM-001, BM-002, BM-007, BM-072 en BM-074 uit naar 3NT in beide referentiesystemen', () => {
      for (const id of ['BM-001', 'BM-002', 'BM-007', 'BM-072', 'BM-074']) {
        const deal = DEAL_BY_ID.get(id)!;
        const resNbb = simuleerBenchmarkDeal(deal, 'NBB Standaard Hoog');
        const resBtv = simuleerBenchmarkDeal(deal, '5-kaart Hoog / 2/1');
        expect(resNbb.gebodenContract).toBe('3NT');
        expect(resBtv.gebodenContract).toBe('3NT');
      }
    });

    it('herbiedt 3♣ (16-18 HCP, 6+ ♣) na 1♣ – 1♥ op BM-076 zonder forcing-vangnet-sa', () => {
      const bm076 = DEAL_BY_ID.get('BM-076')!;
      const resNbb = simuleerBenchmarkDeal(bm076, 'NBB Standaard Hoog');
      expect(resNbb.gebodenContract).toBe('3C');
      expect(resNbb.heeftFallback).toBe(false);
    });
  });

  describe('5. Grondregel B16 — Volledige meertaligheid (NL / EN / FR) voor alle nieuwe en aangepaste regels', () => {
    it('heeft { nl, en, fr } naam en beschrijving op alle aangepaste en nieuwe 1SA- en volgbodregels', () => {
      const verwachteIds = [
        'strafdoublet-1sa-x',
        'strafdoublet-1sa-2s',
        'strafdoublet-1sa-2h',
        'strafdoublet-1sa-2d',
        'strafdoublet-1sa-2c',
        'multi-landy-x-straf',
        'antw-1sa-3sa-manche',
        'antw-1sa-6sa-slem',
        'rebid-stayman-na-3h-pas',
        'rebid-stayman-na-3h-4h',
        'rebid-stayman-na-3s-pas',
        'rebid-stayman-na-3s-4s',
        'rebid-stayman-na-2sa-pas',
        'rebid-stayman-na-2sa-3sa',
        'rebid-stayman-na-2h-4sa-rkcb',
        'rebid-stayman-na-2s-4sa-rkcb',
        'rebid-opener-jacoby-na-3sa-4h',
        'rebid-opener-jacoby-na-3sa-pas-h',
        'rebid-opener-jacoby-na-3sa-4s',
        'rebid-opener-jacoby-na-3sa-pas-s',
        'rebid-opener-jacoby-na-2sa-3h',
        'rebid-opener-jacoby-na-2sa-4h',
        'rebid-opener-jacoby-na-2sa-pas-h',
        'rebid-opener-jacoby-na-2sa-3sa-h',
        'rebid-opener-jacoby-na-2sa-3s',
        'rebid-opener-jacoby-na-2sa-4s',
        'rebid-opener-jacoby-na-2sa-pas-s',
        'rebid-opener-jacoby-na-2sa-3sa-s',
        'rebid-opener-jacoby-na-3h-pas',
        'rebid-opener-jacoby-na-3h-4h',
        'rebid-opener-jacoby-na-3s-pas',
        'rebid-opener-jacoby-na-3s-4s',
        'antw-1sa-5sa-groot-slem',
        'rebid-1sa-na-5sa-7sa',
        'rebid-1sa-na-5sa-6sa',
        'antw-1sa-12-14-3sa-manche',
        'kwantitatief-6sa-accept',
        'kwantitatief-4sa-pas',
        'rebid-stayman-na-2d-4sa-kwant',
        'rebid-stayman-na-2d-6sa-slem',
        'rebid-stayman-na-2h-6sa-slem',
        'rebid-stayman-na-2s-6sa-slem',
        'rkcb-4sa-vraag-vervolg',
        'rkcb-1430-5c',
        'rkcb-1430-5d',
        'rkcb-3041-5c',
        'rkcb-3041-5d',
        'rkcb-5h-zonder-vrouw',
        'rkcb-5s-met-vrouw',
        'zwakke-twee-resp-na-min-3sa',
        'zwakke-twee-resp-na-feature-3sa',
        'zwakke-twee-resp-na-min-pas',
        'zwakke-twee-resp-na-3sa-pas',
        'negatief-doublet-resp-3sa-na-2sa',
        'negatief-doublet-resp-pas-na-2sa',
        'rebid-opener-sprong-3c',
        'rebid-opener-sprong-3d',
        'rebid-responder-3sa-na-1x-1sa-2sa',
        'rebid-responder-pas-na-1x-1sa-2sa',
      ];

      const regelMap = new Map(ALLE_BASIS_REGELS.map((r) => [r.id, r]));
      for (const id of verwachteIds) {
        const regel = regelMap.get(id);
        expect(regel, `Regel ${id} ontbreekt in ALLE_BASIS_REGELS`).toBeDefined();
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
        // Grondregel B16: EN gebruikt NT i.p.v. SA, NL/FR gebruiken SA
        expect(naam.en).not.toMatch(/\b[1-7]?SA\b/);
        expect(beschr.en).not.toMatch(/\b[1-7]?SA\b/);
      }

      // Controleer dat ook Bridge TV custom regels B16 volgen voor aangepaste/nieuwe 1SA-regels
      const btvRegels = new Map((BTV_PROFIEL.customRules ?? []).map((r) => [r.id, r]));
      for (const id of [
        'btv-landy-x-eigen-1sa',
        'btv-landy-2d-echt',
        'btv-landy-2h-echt',
        'btv-landy-2s-echt',
        'btv-slem-kwant-4sa-na-3sa',
        'btv-rebid-1d-1sa-2sa',
        'btv-antw-na-1d-1sa-2sa-3sa',
        'btv-antw-na-1d-1sa-2sa-pas',
        'btv-zw2-resp-na-min-3sa',
        'btv-zw2-resp-na-min-pas',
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
