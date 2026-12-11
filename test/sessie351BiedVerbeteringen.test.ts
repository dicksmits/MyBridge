import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ALLE_BASIS_REGELS, INGEBOUWDE_JSON_SYSTEMEN } from '../src/data/bidding';
import { bepaalBieding, parseJsonBodNaarBieding } from '../src/engine/biddingEngine';
import { bepaalVastgesteldeTroef } from '../src/engine/jsonBiddingEngine';
import { laadBenchmarkSpellen, simuleerBenchmarkDeal, type BenchmarkDeal } from '../src/engine/biddingBenchmark';
import { parseHandNaarKaarten } from '../src/engine/pbn';
import { BodType, Kleur as BiedKleur, type BiedContext, type Bieding, type Speler } from '../src/types/bidding';
import { Kleur, type Hand } from '../src/types/cards';

const NBB_HOOG = INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'nbb-standaard-hoog-clubspelers')!;
const SPELERS: Speler[] = ['north', 'east', 'south', 'west'];

function maakContext(
  seq: string[],
  opener: Speler = 'north',
  kwetsbaarheid: BiedContext['kwetsbaarheid'] = { wij: false, zij: false }
): BiedContext {
  let idx = SPELERS.indexOf(opener);
  const biedverloop: Bieding[] = seq.map((code) => {
    const speler = SPELERS[idx % 4];
    idx++;
    return { ...parseJsonBodNaarBieding(code), speler };
  });
  return {
    biedverloop,
    isAanBod: true,
    isGedoubleerd: false,
    isRegedoubleerd: false,
    kwetsbaarheid,
    speler: SPELERS[idx % 4],
  };
}

function bodCode(b: Bieding): string {
  if (b.type === BodType.Pas) return 'PAS';
  if (b.type === BodType.Double) return 'X';
  if (b.type === BodType.Redouble) return 'XX';
  if (b.isSansAtout || b.kleur === BiedKleur.SansAtout) return `${b.niveau}SA`;
  const letter: Record<string, string> = {
    klaveren: 'C',
    ruiten: 'D',
    harten: 'H',
    schoppen: 'S',
  };
  return `${b.niveau}${letter[b.kleur!]}`;
}

function vraagBodCode(pbnHand: string, seq: string[], opener: Speler = 'north'): { bod: string; regelId?: string } {
  const hand: Hand = parseHandNaarKaarten(pbnHand);
  const ctx = maakContext(seq, opener);
  const res = bepaalBieding(hand, ctx, NBB_HOOG);
  return { bod: bodCode(res.bod), regelId: res.analyse?.herkomst?.regelId };
}

const BENCHMARK_SPELLEN = laadBenchmarkSpellen(
  fs.readFileSync(path.resolve(__dirname, './fixtures/bidding-benchmark-100.json'), 'utf8')
);
const DEAL_BY_ID = new Map<string, BenchmarkDeal>(BENCHMARK_SPELLEN.map((s) => [s.id, s]));

describe('Sessie 351 — Fundamentele Biedfixes (NL / EN / FR)', () => {
  describe('1. isMancheOfHoger & RKCB signoff / Queen Ask / 5SA King Ask bewaking', () => {
    it('stopt in 5♠ na 1♥ – 1♠ – 3♣ – 3♠ – 4SA – 5♦ – 5♥ – 5♠ (geen gedwongen 5SA door === check)', () => {
      const noord = 'A86.AQJ75.6.AKJ6';
      const handNoord = parseHandNaarKaarten(noord);
      const res3C = bepaalBieding(handNoord, maakContext(['1H', 'PAS', '1S', 'PAS']), NBB_HOOG);
      const ctx = maakContext([
        '1H', 'PAS', '1S', 'PAS', '3C', 'PAS', '3S', 'PAS',
        '4SA', 'PAS', '5D', 'PAS', '5H', 'PAS', '5S', 'PAS',
      ]);
      ctx.biedverloop[4] = { ...ctx.biedverloop[4], analyse: res3C.analyse };
      const res = bepaalBieding(handNoord, ctx, NBB_HOOG);
      expect(bodCode(res.bod)).toBe('PAS');
    });

    it('slaat na 4SA – 5♥ (2 zonder ♠V) af in 5♠ i.p.v. te passen op 5♥', () => {
      const zuid = 'AJ982.Q854.7.AK3'; // 2 keycards (♠A, ♣A), mist ♠V
      const res = vraagBodCode(zuid, [
        'PAS', 'PAS', '1S', 'PAS', '3S', 'PAS', '4C', 'PAS',
        '4D', 'PAS', '4SA', 'PAS', '5H', 'PAS',
      ]);
      expect(res.bod).toBe('5S');
    });

    it('slaat na 4SA – 5♣ (0/3 in 3041) met 3 eigen keycards (s325 #23) direct af in 5♠ zonder 5♦ Queen Ask', () => {
      const zuid = 'KJ95.A4.Q6.AQJT5'; // 3 keycards in ♠: ♠K, ♥A, ♣A -> 3+0=3/5
      const res = vraagBodCode(zuid, [
        '1C', 'PAS', '1H', 'PAS', '1S', 'PAS', '3S', 'PAS',
        '4SA', 'PAS', '5C', 'PAS',
      ]);
      expect(res.bod).toBe('5S');
    });

    it('stelt geen blinde 5SA Herenvraag met 19+ HCP wanneer keycards of troef-Vrouw ontbreken', () => {
      const metVrouwNa5c = 'AKQ87.AK4.Q5.K92'; // 22 HCP, 2 keycards + ♠V -> 5C kan 0 zijn
      expect(vraagBodCode(metVrouwNa5c, ['1S', 'PAS', '3S', 'PAS', '4SA', 'PAS', '5C', 'PAS']).bod).not.toBe('5SA');

      const zonderVrouwNa5h = 'AK987.AK4.Q5.K92'; // 20 HCP, 3 keycards zonder ♠V
      expect(vraagBodCode(zonderVrouwNa5h, ['1S', 'PAS', '3S', 'PAS', '4SA', 'PAS', '5H', 'PAS']).bod).toBe('5S');
    });
  });

  describe('2. 1SA, Stayman & Jacoby hiaten (ongebalanceerde 3SA, 7SA, 5422, 16–17 HCP)', () => {
    it('biedt 3SA na 1SA met 13 HCP ongebalanceerd (3-3-1-6, s321 #16) en 7SA met 22+ HCP', () => {
      expect(vraagBodCode('Q87.AT8.4.KQJ874', ['1SA', 'PAS']).bod).toBe('3SA');
      expect(vraagBodCode('AK4.KQ6.KQ4.AJ53', ['1SA', 'PAS']).bod).toBe('7SA');
    });

    it('past nooit met 16+ HCP na Stayman 1SA – 2♣ – 2♦ / 2♥ / 2♠ zonder fit', () => {
      const hand16 = 'AQ82.74.AKJ85.62'; // 16 HCP, 4-2-5-2
      expect(vraagBodCode(hand16, ['1SA', 'PAS', '2C', 'PAS', '2D', 'PAS']).bod).toBe('3SA');
      expect(vraagBodCode(hand16, ['1SA', 'PAS', '2C', 'PAS', '2H', 'PAS']).bod).toBe('3SA');
      expect(vraagBodCode('74.AQ82.AKJ85.62', ['1SA', 'PAS', '2C', 'PAS', '2S', 'PAS']).bod).toBe('3SA');
    });

    it('past nooit met 16–17 HCP na Jacoby Transfer 1SA – 2♦ – 2♥ of 1SA – 2♥ – 2♠', () => {
      expect(vraagBodCode('Q4.AKJ74.AK6.952', ['1SA', 'PAS', '2D', 'PAS', '2H', 'PAS']).bod).toBe('3SA');
      expect(vraagBodCode('Q4.AKJ742.AK6.95', ['1SA', 'PAS', '2D', 'PAS', '2H', 'PAS']).bod).toBe('4H');
      expect(vraagBodCode('AKJ74.Q4.AK6.952', ['1SA', 'PAS', '2H', 'PAS', '2S', 'PAS']).bod).toBe('3SA');
      expect(vraagBodCode('AKJ742.Q4.AK6.95', ['1SA', 'PAS', '2H', 'PAS', '2S', 'PAS']).bod).toBe('4S');
    });
  });

  describe('3. Zwakke Twee 2M – 2SA – Feature: troeffit boven 3SA & BM-069 slem', () => {
    it('bereikt 6♠ op BM-069 via 4SA RKCB na 2♠ – 2SA – 3♦', () => {
      const bm069 = DEAL_BY_ID.get('BM-069')!;
      const res = simuleerBenchmarkDeal(bm069, 'NBB Standaard Hoog');
      expect(res.gebodenContract).toBe('6S');
      expect(res.heeftFallback).toBe(false);
    });

    it('kiest 4♥/4♠ met 3+ troeven boven 3SA na 2M – 2SA – feature (s325 #11 & #25)', () => {
      expect(vraagBodCode('QJ86.A54.AKQJ.83', ['2H', 'PAS', '2SA', 'PAS', '3S', 'PAS']).bod).toBe('4H');
      expect(vraagBodCode('AK72.KQ53.A3.875', ['2S', 'PAS', '2SA', 'PAS', '3C', 'PAS']).bod).toBe('4S');
    });

    it('bepaalt na 2♥ – 2SA – 3♠ – 4SA de juiste troefkleur ♥ (niet feature ♠)', () => {
      const ctx = maakContext(['2H', 'PAS', '2SA', 'PAS', '3S', 'PAS', '4SA', 'PAS']);
      expect(bepaalVastgesteldeTroef(ctx)).toBe(Kleur.Harten);
    });
  });

  describe('4. Informatiedoublet, Heropeningsdoublet & Uitbalanceer-vervolg', () => {
    it('toont 5+ hoge kleur na 2♠ – X – Pas – 2SA (s325 #30) zodat paar 4♥ bereikt', () => {
      const zuid = 'A6.AQT76.75.AKT4';
      const noord = '74.K85.AQ83.9853';
      const bodZ = vraagBodCode(zuid, ['2S', 'X', 'PAS', '2SA', 'PAS']);
      expect(bodZ.bod).toBe('3H');
      const bodN = vraagBodCode(noord, ['2S', 'X', 'PAS', '2SA', 'PAS', '3H', 'PAS']);
      expect(bodN.bod).toBe('4H');
    });

    it('herbiedt als sterke doubleerder na 1♦ – X – Pas – 1♥ (s324 #24) en na heropeningsdoublet', () => {
      const sterkMetFit = 'AK6.KJT4.963.KQJ'; // 18 HCP, 4♥
      expect(vraagBodCode(sterkMetFit, ['1D', 'X', 'PAS', '1H', 'PAS']).bod).toBe('3H');

      const heropenMet3krt = 'KJT95.AK9.AK.962'; // 18 HCP, 3♥
      expect(vraagBodCode(heropenMet3krt, ['1C', 'PAS', 'PAS', 'X', 'PAS', '1H', 'PAS']).bod).toBe('2H');
    });

    it('verhoogt als sterke advancer na uitbalanceer-1♥ – 2♣ – 2♥ (14+ HCP, 3+ ♥) naar 4♥', () => {
      const advancer = 'KQ4.KT8.AQ63.952'; // 14 HCP, 3♥
      expect(vraagBodCode(advancer, ['1C', 'PAS', 'PAS', '1H', 'PAS', '2C', 'PAS', '2H', 'PAS']).bod).toBe('4H');
    });
  });

  describe('5. Checkback NMF & Antwoorder/Opener Herbiedingen', () => {
    it('vraagt 2♦ NMF met 10 HCP, 5-kaart ♠ en singleton ♥ (s325 #37)', () => {
      expect(vraagBodCode('AT764.8.KQJ9.652', ['PAS', 'PAS', '1C', 'PAS', '1S', 'PAS', '1SA', 'PAS']).bod).toBe('2D');
    });

    it('accepteert 2SA-invite naar 4♠ met 6+ ♠ (s321 #31)', () => {
      expect(vraagBodCode('AKQJT5.72.64.K73', ['PAS', '1S', 'PAS', '2H', 'PAS', '2S', 'PAS', '2SA', 'PAS']).bod).toBe('4S');
    });

    it('laat antwoorder met 12+ HCP en met 10–11 HCP niet passen op openaars 1♥/1♠-herbieding (1♣ – 1♦ – 1♥/1♠)', () => {
      expect(vraagBodCode('K982.QT4.KJ98.A4', ['1C', 'PAS', '1D', 'PAS', '1H', 'PAS']).bod).toBe('3SA');
      expect(vraagBodCode('K98.QT4.KJ98.J94', ['1C', 'PAS', '1D', 'PAS', '1S', 'PAS']).bod).toBe('2SA');
    });
  });

  describe('6. Grondregel B16 — Volledige meertaligheid (NL / EN / FR) op alle nieuwe en aangepaste regels', () => {
    it('heeft { nl, en, fr } naam en beschrijving zonder SA in EN op alle Session 351-regels', () => {
      const verwachteIds = [
        'rkcb-5sa-heren-vraag',
        'rkcb-5s-signoff-na-5cdh',
        'rkcb-5h-signoff-na-5cd',
        'rkcb-6h-signoff-na-5s',
        'antw-1sa-3sa-ongebalanceerd',
        'antw-1sa-7sa-groot-slem',
        'rebid-stayman-na-2d-3sa-ongebalanceerd',
        'rebid-stayman-na-2h-3sa',
        'rebid-stayman-na-2s-3sa',
        'rebid-stayman-na-2h-3sa-hoog',
        'rebid-stayman-na-2s-3sa-hoog',
        'zwakke-twee-resp-na-feature-4sa-rkcb',
        'zwakke-twee-resp-na-feature-4h',
        'zwakke-twee-resp-na-feature-4s',
        'zwakke-twee-resp-na-feature-4h-fallback',
        'zwakke-twee-resp-na-feature-4s-fallback',
        'info-double-opener-3h-na-2x-2sa',
        'info-double-opener-3s-na-2x-2sa',
        'info-double-resp-4h-na-2x-2sa-3h',
        'info-double-resp-3sa-na-2x-2sa-3h',
        'info-double-resp-4s-na-2x-2sa-3s',
        'info-double-resp-3sa-na-2x-2sa-3s',
        'info-double-rebid-4h-na-1m-1h',
        'info-double-rebid-3h-na-1m-1h',
        'info-double-rebid-2h-na-1m-1h',
        'info-double-rebid-4s-na-1x-1s',
        'info-double-rebid-3s-na-1x-1s',
        'info-double-rebid-2s-na-1x-1s',
        'info-double-rebid-2sa-na-1x-1y',
        'info-double-resp-accept-4h',
        'info-double-resp-accept-4s',
        'info-double-resp-accept-4h-na-2h',
        'info-double-resp-accept-4s-na-2s',
        'heropenings-doublet-rebid-3h-na-1m-1h',
        'heropenings-doublet-rebid-2h-na-1m-1h',
        'heropenings-doublet-rebid-3s-na-1x-1s',
        'heropenings-doublet-rebid-2s-na-1x-1s',
        'advancer-4h-na-uitbal-cuebid-2h',
        'advancer-3h-na-uitbal-cuebid-2h',
        'advancer-4s-na-uitbal-cuebid-2s',
        'advancer-3s-na-uitbal-cuebid-2s',
        'rebid-opener-accept-2sa-4s',
        'rebid-opener-accept-2sa-4h',
        'rebid-responder-manche-3sa',
        'rebid-responder-2sa-invite',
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
        expect(naam.en).not.toMatch(/\b[1-7]?SA\b/);
        expect(beschr.en).not.toMatch(/\b[1-7]?SA\b/);
      }
    });
  });
});
