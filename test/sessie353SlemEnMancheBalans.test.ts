import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ALLE_BASIS_REGELS, INGEBOUWDE_JSON_SYSTEMEN } from '../src/data/bidding';
import { bepaalBieding, parseJsonBodNaarBieding } from '../src/engine/biddingEngine';
import { parseHandNaarKaarten } from '../src/engine/pbn';
import { BodType, Kleur as BiedKleur, type BiedContext, type Bieding, type Speler } from '../src/types/bidding';
import type { Hand } from '../src/types/cards';

const NBB_HOOG = INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'nbb-standaard-hoog-clubspelers')!;
const SPELERS: Speler[] = ['north', 'east', 'south', 'west'];

function maakContext(
  seq: string[],
  opener: Speler = 'north',
  kwetsbaarheid: BiedContext['kwetsbaarheid'] = { wij: false, zij: false }
): BiedContext {
  let idx = SPELERS.indexOf(opener);
  const biedverloop: Bieding[] = seq.map((code) => {
    const speler = SPELERS[idx % 4]!;
    idx++;
    return { ...parseJsonBodNaarBieding(code), speler };
  });
  return {
    biedverloop,
    isAanBod: true,
    isGedoubleerd: false,
    isRegedoubleerd: false,
    kwetsbaarheid,
    speler: SPELERS[idx % 4]!,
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

function vraagBodCode(
  pbnHand: string,
  seq: string[],
  opener: Speler = 'north',
  systeem = NBB_HOOG
): { bod: string; regelId?: string } {
  const hand: Hand = parseHandNaarKaarten(pbnHand);
  const ctx = maakContext(seq, opener);
  const res = bepaalBieding(hand, ctx, systeem);
  return { bod: bodCode(res.bod), regelId: res.analyse?.herkomst?.regelId };
}

describe('Sessie 353 — Slemzoektocht & balans tussen manches en overboden contracten', () => {
  describe('1. Slemverkenning na 2-over-1 & 1-over-1 hoge-kleursteun (db1 #13, s324 #26)', () => {
    it('verkent slem na 1♠ – 2♥ – 3♥ met 17 HCP en 6♥ (db1 #13) i.p.v. 4♥ sign-off', () => {
      const zuid = vraagBodCode(
        'Q8.K98632.K3.AKQ',
        ['1S', 'PAS', '2H', 'PAS', '3H', 'PAS'],
        'north'
      );
      expect(zuid.bod).not.toBe('4H');
      expect(['3S', '4C', '4D', '4SA']).toContain(zuid.bod);
    });

    it('verkent slem met 14+ HCP en 3+ ♥ na 1♥ – 1♠ – 3♥ via 4SA RKCB (db1 #13) en met 10+ HCP + singleton ♣ na 1♣ – 1♠ – 3♠ via 4♣ cuebid (s324 #31)', () => {
      const westDb1_13 = vraagBodCode(
        'AK952.K93.K7.543',
        ['PAS', '1H', 'PAS', '1S', 'PAS', '3H', 'PAS'],
        'north'
      );
      expect(westDb1_13.bod).toBe('4SA');
      expect(westDb1_13.regelId).toBe('rebid-responder-slem-na-1s-2h-3h');

      const oostS324_31 = vraagBodCode(
        'KJ97.QT5.KJT65.2',
        ['PAS', 'PAS', 'PAS', '1C', 'PAS', '1S', 'PAS', '3S', 'PAS'],
        'north'
      );
      expect(oostS324_31.bod).toBe('4C');
      expect(oostS324_31.regelId).toBe('cuebid-4c-na-major-fit');

      const oostS324_8 = vraagBodCode(
        'AK7.AT532.543.65',
        ['1SA', 'PAS', '2D', 'PAS', '3H', 'PAS'],
        'west'
      );
      expect(oostS324_8.bod).toBe('4SA');
      expect(oostS324_8.regelId).toBe('rebid-jacoby-na-2h-4sa-slem');
    });
  });

  describe('2. Geen pas met 12+ HCP op 1♠ – 2♦ – 2♠ en 1♥ – 1♠ – 2♦ (db1 #17, db2 #14)', () => {
    it('biedt met 15 HCP en 6♦-4♥ na 1♠ – 2♦ – 2♠ (db1 #17) 3♥ of 3♦ i.p.v. PAS en openaar sluit zonder 4♥ af in 3SA', () => {
      const zuid = vraagBodCode(
        '.AQ92.AJ8752.AT8',
        ['1S', 'PAS', '2D', 'PAS', '2S', 'PAS'],
        'north'
      );
      expect(zuid.bod).not.toBe('PAS');
      expect(['3D', '3H']).toContain(zuid.bod);

      const noord = vraagBodCode(
        'AK982.874.KQ4.Q5',
        ['1S', 'PAS', '2D', 'PAS', '2S', 'PAS', '3H', 'PAS'],
        'north'
      );
      expect(noord.bod).toBe('3SA');
      expect(noord.regelId).toBe('rebid-opener-3sa-na-1s-2m-2s-3h');
    });

    it('biedt met 14 HCP, 4♠, 3♦ en 6♣ na 1♥ – 1♠ – 2♦ (db2 #14) 3♣/3♦/3SA i.p.v. PAS en openaar met 3♠ steunt naar 4♠', () => {
      const noord = vraagBodCode(
        'A862..QJ5.AQJ942',
        ['1H', 'PAS', '1S', 'PAS', '2D', 'PAS'],
        'south'
      );
      expect(noord.bod).not.toBe('PAS');
      expect(['3C', '3D', '3SA']).toContain(noord.bod);

      const zuid = vraagBodCode(
        'QJ7.AJT82.AK64.3',
        ['1H', 'PAS', '1S', 'PAS', '2D', 'PAS', '3C', 'PAS'],
        'south'
      );
      expect(zuid.bod).toBe('4S');
      expect(zuid.regelId).toBe('rebid-opener-4s-na-1h-1s-2d-3c');
    });
  });

  describe('3. Opener herbieding 2SA met 15–19 HCP (5332/5422) na 2-over-1 & direct 6♦ op 1SA met 7-kaart ♦ (db2 #9, db1 #20)', () => {
    it('biedt 2SA met 18 HCP 5-2-2-4 na 1♠ – 2♣ én biedt direct 6♦ na 1SA met 14 HCP en 7-kaart ♦ AKQT952 (db2 #9)', () => {
      const noord = vraagBodCode('AKQ85.AQ.63.KT75', ['1S', 'PAS', '2C', 'PAS'], 'north');
      expect(noord.regelId).not.toMatch(/^forcing-vangnet-/);
      expect(noord.bod).toBe('2SA');

      const zuidDb2_9 = vraagBodCode('8.K75.AKQT952.Q5', ['1SA', 'PAS'], 'north');
      expect(zuidDb2_9.bod).toBe('6D');
      expect(zuidDb2_9.regelId).toBe('antw-1sa-6d-slem-lange-ruiten');
    });

    it('biedt 2SA met 16 HCP 5-2-2-4 na 1♠ – 2♥ (db1 #20) i.p.v. forcing-vangnet-sa 3SA', () => {
      const noord = vraagBodCode('A9763.Q2.A5.AQ84', ['1S', 'PAS', '2H', 'PAS'], 'north');
      expect(noord.regelId).not.toMatch(/^forcing-vangnet-/);
      expect(noord.bod).toBe('2SA');
    });
  });

  describe('4. Groot slem 7♠/7SA na RKCB Queen Ask + Herenbevestiging & 2♣–2♦–2SA–3♣–3♦ ruitenslempoging (db2 #6a, db1 #18)', () => {
    it('biedt 7♠ of 7SA na 1SA – 2♥ – 2♠ – 4SA – 5♦ – 5♥ – 6♣ met alle 5 keycards + bevestigde ♠V en ♣H (db2 #6a)', () => {
      const noord = vraagBodCode(
        'AKJT6.A5.K76.A92',
        ['1SA', 'PAS', '2H', 'PAS', '2S', 'PAS', '4SA', 'PAS', '5D', 'PAS', '5H', 'PAS', '6C', 'PAS'],
        'north'
      );
      expect(['7S', '7SA']).toContain(noord.bod);
    });

    it('toont ruitensleminteresse (4♦) met 7 HCP, 5+ ♦ en ♣-renonce na 2♣ – 2♦ – 2SA – 3♣ – 3♦ (db1 #18)', () => {
      const zuid = vraagBodCode(
        '7653.K876.A9543.',
        ['2C', 'PAS', '2D', 'PAS', '2SA', 'PAS', '3C', 'PAS', '3D', 'PAS'],
        'north'
      );
      expect(zuid.bod).toBe('4D');
    });
  });

  describe('5. Opener manche-/slemvervolg na 1♥ – (2♥/2SA) – 3♥, 1♦ – (1SA) – 2♥ en 1♣ – (1♦) – X – Pas – 2♣ (s324 #19, db2 #21)', () => {
    it('verhoogt/verkent na 1♥ – (2♥/2SA) – 3♥ met 6♥-4♠, 3 Azen en ♣-renonce (s324 #19) i.p.v. PAS', () => {
      const noord = vraagBodCode(
        'AT63.AQT542.A74.',
        ['PAS', 'PAS', '1H', '2H', '3H', 'PAS'],
        'east'
      );
      expect(noord.bod).not.toBe('PAS');
      expect(['4C', '4H', '4SA']).toContain(noord.bod);
    });

    it('steunt naar 3♥/4♥ na 1♦ – (1SA) – 2♥ én biedt 2♥ – 4♥ na 1♣ – (1♦) – X – Pas – 2♣ (db2 #21) i.p.v. PAS', () => {
      const noord = vraagBodCode(
        'K832.AT74.AQ763.',
        ['1D', '1SA', '2H', 'PAS'],
        'north'
      );
      expect(noord.bod).not.toBe('PAS');
      expect(['3H', '4H']).toContain(noord.bod);

      const zuidDb2_21 = vraagBodCode(
        'JT74.K87532.A5.2',
        ['1C', '1D', 'X', 'PAS', '2C', 'PAS'],
        'north'
      );
      expect(zuidDb2_21.bod).toBe('2H');

      const noordDb2_21 = vraagBodCode(
        'A85.QT6.7.AK9854',
        ['1C', '1D', 'X', 'PAS', '2C', 'PAS', '2H', 'PAS'],
        'north'
      );
      expect(noordDb2_21.bod).toBe('4H');
    });
  });

  describe('6. Balans tussen manche en overboden contracten (s320 #22, s324 #25)', () => {
    it('past gedisciplineerd op 1♠ – 1SA – 3♠ met een vlakke 8 HCP hand, 2 kleine ♠ en 9 verliezers (s320 #22) en inviteert 3♠ met 9 HCP, 4♠ en singleton (s324 #25)', () => {
      const west = vraagBodCode(
        'T2.643.KJ6.A9753',
        ['1S', 'PAS', '1SA', 'PAS', '3S', 'PAS'],
        'east'
      );
      expect(west.bod).toBe('PAS');

      const zuidS324_25 = vraagBodCode(
        'K632.J53.AJT85.3',
        ['1S', 'PAS'],
        'north'
      );
      expect(zuidS324_25.bod).toBe('3S');
    });
  });

  describe('7. Protocol B16 meertaligheid (NL / EN / FR met NT in EN en SA in NL/FR)', () => {
    it('alle nieuwe en bijgewerkte Sessie-353 regels hebben complete NL, EN en FR vertalingen zonder taallekken', () => {
      const nbbClubJson = JSON.parse(
        fs.readFileSync(
          path.resolve(__dirname, '../bidding-systems/nbb-standaard-hoog-clubspelers.json'),
          'utf8'
        )
      ) as {
        customRules?: Array<{ id: string; naam: unknown; beschrijving: unknown }>;
        ruleOverrides?: Record<string, { naam?: unknown; beschrijving?: unknown }>;
      };
      const allRules = [...ALLE_BASIS_REGELS, ...(nbbClubJson.customRules ?? [])];
      const byId = new Map(allRules.map((r) => [r.id, r]));

      const nieuweRegelIds = [
        'rebid-responder-slem-na-1s-2h-3h',
        'rebid-responder-3h-slem-na-2o1-2h',
        'rebid-responder-3s-slem-na-2o1-2s',
        'rebid-responder-3h-na-1s-2d-2s',
        'rebid-opener-4h-na-1s-2m-2s-3h',
        'rebid-opener-3sa-na-1s-2m-2s-3h',
        'rebid-responder-3d-na-1m-2d-2m',
        'rebid-responder-3c-na-1m-2c-2m',
        'rebid-responder-3c-na-1h-1s-2d',
        'rebid-opener-3sa-na-1h-1s-2d-3c',
        'rebid-opener-4s-na-1h-1s-2d-3c',
        'rebid-opener-2sa-na-2o1',
        'rkcb-7s-na-queen-ask-heer-bevestigd',
        'rebid-2c-2d-2sa-3c-3d-4d-slem',
        'comp-opener-accept-3h-4h-na-unusual-2sa',
        'comp-opener-slem-4sa-na-unusual-2sa-3h',
        'comp-opener-accept-2h-na-overcall-1sa',
        'comp-opener-accept-2s-na-overcall-1sa',
        'rebid-responder-pas-3s-na-1sa-zwak8',
        'rebid-responder-pas-3h-na-1sa-zwak8',
        'antw-1sa-6d-slem-lange-ruiten',
        'antw-1sa-6c-slem-lange-klaveren',
        'negatief-doublet-resp-2h-na-2c',
        'negatief-doublet-opener-4h-na-2c-2h',
        'rebid-opener-jacoby-superaccept-3h',
        'rebid-opener-jacoby-superaccept-3s',
        'rebid-jacoby-na-2h-4sa-slem',
        'rebid-jacoby-na-2s-4sa-slem',
      ];

      for (const id of nieuweRegelIds) {
        const regel = byId.get(id);
        expect(regel, `Regel ${id} moet bestaan`).toBeDefined();
        expect(typeof regel!.naam, `${id}.naam moet object zijn`).toBe('object');
        expect(typeof regel!.beschrijving, `${id}.beschrijving moet object zijn`).toBe('object');
        const naam = regel!.naam as { nl: string; en: string; fr: string };
        const beschr = regel!.beschrijving as { nl: string; en: string; fr: string };
        for (const taal of ['nl', 'en', 'fr'] as const) {
          expect(naam[taal]?.trim().length, `${id}.naam.${taal}`).toBeGreaterThan(0);
          expect(beschr[taal]?.trim().length, `${id}.beschrijving.${taal}`).toBeGreaterThan(0);
        }
        expect(naam.en, `${id}.naam.en mag geen SA bevatten`).not.toMatch(/\b[1-7]?SA\b/);
        expect(beschr.en, `${id}.beschrijving.en mag geen SA bevatten`).not.toMatch(/\b[1-7]?SA\b/);
      }
    });
  });
});
