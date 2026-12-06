/**
 * Sessie 324 (na Alpha 0.323) — Test-first regressiesuite (Grondregel B2)
 *
 * Structurele verbetering van het bieden op resterende gemiste manches en
 * overboden contracten in balans, volledig systeemkaart-gedreven over
 * NBB Standaard Hoog, Biedermeijer Groen, Acol en Bridge TV.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ALLE_BASIS_REGELS } from '../src/data/bidding';
import { bepaalBiedContext, bepaalBieding } from '../src/engine/biddingEngine';
import type { BiedSysteemProfiel } from '../src/engine/biddingSchema';
import { parseHandNaarKaarten } from '../src/engine/pbn';
import { BodType, Kleur as BiedKleur, type BiedCall } from '../src/types/bidding';
import type { Speler } from '../src/types/cards';

const BTV_PROFIEL = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, '../examples/bridge-tv/bridge-tv.json'), 'utf8')
) as BiedSysteemProfiel;

function maakCall(bieder: Speler, code: string): BiedCall {
  if (code === 'PAS') return { callType: 'pass', bieder };
  if (code === 'X') return { callType: 'double', bieder };
  if (code === 'XX') return { callType: 'redouble', bieder };
  const niveau = Number(code[0]) as 1 | 2 | 3 | 4 | 5 | 6 | 7;
  const rest = code.slice(1);
  const kleurMap: Record<string, 'clubs' | 'diamonds' | 'hearts' | 'spades' | 'notrump'> = {
    C: 'clubs',
    D: 'diamonds',
    R: 'diamonds',
    H: 'hearts',
    S: 'spades',
    SA: 'notrump',
    NT: 'notrump',
  };
  return {
    callType: 'bid',
    bieder,
    bod: { bieder, niveau, kleur: kleurMap[rest] },
  };
}

function bouwVeiling(gever: Speler, codes: string[]): BiedCall[] {
  const volgorde: Speler[] = ['north', 'east', 'south', 'west'];
  const start = volgorde.indexOf(gever);
  return codes.map((c, i) => maakCall(volgorde[(start + i) % 4], c));
}

function bied(
  handPbn: string,
  gever: Speler,
  speler: Speler,
  verloop: string[],
  systeem: string | BiedSysteemProfiel = 'nbb-standaard-hoog-clubspelers'
) {
  const hand = parseHandNaarKaarten(handPbn);
  const ctx = bepaalBiedContext(bouwVeiling(gever, verloop), {
    speler,
    dealer: gever,
    kwetsbaarheid: 'None',
  });
  return bepaalBieding(hand, ctx, systeem);
}

describe('Sessie 324 — Structurele biedbalans: gemiste manches & overboden contracten', () => {
  describe('1. Forcing-vangnet & competitieve openersteun na 1m – (X) – 1M (stopt 4M-sprong met 12 HCP)', () => {
    it('opener met 12 HCP en 4-kaart ♥ biedt 2♥ (niet 4♥) na 1♣ – (X) – 1♥ – Pas', () => {
      // OB #20 (#15): S heeft J762.AQ97.3.AJT4 (12 HCP, 4♥) -> moet 2♥ bieden, niet 4♥
      const res = bied('J762.AQ97.3.AJT4', 'south', 'south', ['1C', 'X', '1H', 'PAS']);
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(2);
      expect(res.bod.kleur).toBe(BiedKleur.Harten);
    });

    it('opener met 17 HCP en 4-kaart ♥ biedt inviterend 3♥ na 1♣ – (X) – 1♥ – Pas', () => {
      const res = bied('AK2.KQ97.A3.JT94', 'south', 'south', ['1C', 'X', '1H', 'PAS']);
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(3);
      expect(res.bod.kleur).toBe(BiedKleur.Harten);
    });
  });

  describe('2. System-On 2♣ Stayman na 1SA-volgbod (herbiedingen & manchevervolgen)', () => {
    it('volgbieder toont 4-kaart ♥ (2♥) op partners Stayman 2♣ na 1♦ – 1SA – Pas – 2♣ – Pas', () => {
      // MISS #24 (#27) / OB #19: N heeft AJ7.A432.K4.K932 (15 HCP, 4♥)
      const res = bied('AJ7.A432.K4.K932', 'west', 'north', ['1D', '1SA', 'PAS', '2C', 'PAS']);
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(2);
      expect(res.bod.kleur).toBe(BiedKleur.Harten);
    });

    it('volgbieder toont 4-kaart ♠ (2♠) zonder 4♥ op Stayman 2♣ na 1♦ – 1SA – Pas – 2♣ – Pas', () => {
      const res = bied('AJ72.432.AK.K932', 'west', 'north', ['1D', '1SA', 'PAS', '2C', 'PAS']);
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(2);
      expect(res.bod.kleur).toBe(BiedKleur.Schoppen);
    });

    it('volgbieder ontkent 4-kaart hoog met 2♦ op Stayman 2♣ na 1♦ – 1SA – Pas – 2♣ – Pas', () => {
      const res = bied('AJ7.K43.K94.K932', 'west', 'north', ['1D', '1SA', 'PAS', '2C', 'PAS']);
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(2);
      expect(res.bod.kleur).toBe(BiedKleur.Ruiten);
    });

    it('advancer plaatst 4♥ met 11 HCP en 4-kaart ♥ na 1♦ – 1SA – Pas – 2♣ – Pas – 2♥ – Pas', () => {
      const res = bied('K652.9865.A65.A4', 'west', 'south', [
        '1D',
        '1SA',
        'PAS',
        '2C',
        'PAS',
        '2H',
        'PAS',
      ]);
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(4);
      expect(res.bod.kleur).toBe(BiedKleur.Harten);
    });

    it('advancer plaatst 3SA met 11 HCP na ontkennend 2♦ na 1♦ – 1SA – Pas – 2♣ – Pas – 2♦ – Pas', () => {
      const res = bied('K652.9865.A65.A4', 'west', 'south', [
        '1D',
        '1SA',
        'PAS',
        '2C',
        'PAS',
        '2D',
        'PAS',
      ]);
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(3);
      expect(res.bod.kleur).toBe(BiedKleur.SansAtout);
    });
  });

  describe('3. Opener 19+ HCP manchesteun in 4-4 hoge fit & 2-over-1 6-2 steun boven 3SA zonder stop', () => {
    it('opener met 19 HCP evenwichtig en 4♠ biedt 4♠ (niet 2SA) na 1♣ – 1♠', () => {
      // OB #10 (#3): N heeft AK96.AKQ4.J95.Q6 (19 HCP, 4432, 4♠)
      const res = bied('AK96.AKQ4.J95.Q6', 'north', 'north', ['1C', 'PAS', '1S', 'PAS']);
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(4);
      expect(res.bod.kleur).toBe(BiedKleur.Schoppen);
    });

    it('opener met 19 HCP evenwichtig en 4♥ biedt 4♥ (niet 2SA) na 1♣ – 1♥', () => {
      const res = bied('AKQ4.AK96.J95.Q6', 'north', 'north', ['1C', 'PAS', '1H', 'PAS']);
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(4);
      expect(res.bod.kleur).toBe(BiedKleur.Harten);
    });

    it('2-over-1: antwoorder met Q7 ♠ en ongedekte ♥ (654) biedt 4♠ (niet 3SA) na 1♠ – 2♦ – 2♠', () => {
      // OB #21 (#14): W heeft Q7.654.KQT65.AQ6 (13 HCP, Q7 ♠, geen ♥-stop)
      const res = bied('Q7.654.KQT65.AQ6', 'east', 'west', ['1S', 'PAS', '2D', 'PAS', '2S', 'PAS']);
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(4);
      expect(res.bod.kleur).toBe(BiedKleur.Schoppen);
    });

    it('2-over-1: antwoorder met Q7 ♥ en ongedekte ♠ (654) biedt 4♥ (niet 3SA) na 1♥ – 2♣ – 2♥', () => {
      const res = bied('654.Q7.AQ6.KQT65', 'east', 'west', ['1H', 'PAS', '2C', 'PAS', '2H', 'PAS']);
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(4);
      expect(res.bod.kleur).toBe(BiedKleur.Harten);
    });
  });

  describe('4. Limit-raise discipline: vlak 5332 minimum (Zar <= 27) past op 3♠, distributioneel 12–13 HCP accepteert', () => {
    it('opener met vlak 5-3-3-2, 13 HCP en Zar 26 past op 1♠ – 3♠', () => {
      // Vlak 5332 met QJ/K zonder azen (13 HCP, 5332, Zar 26 <= 27)
      const res = bied('KQJ65.Q65.K84.63', 'west', 'west', ['1S', 'PAS', '3S', 'PAS']);
      expect(res.bod.type).toBe(BodType.Pas);
    });

    it('opener met distributionele 5-4-3-1, 13 HCP en ≤6 verliezers accepteert 1♠ – 3♠ naar 4♠', () => {
      const res = bied('AQJ65.Q652.A84.6', 'west', 'west', ['1S', 'PAS', '3S', 'PAS']);
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(4);
      expect(res.bod.kleur).toBe(BiedKleur.Schoppen);
    });
  });

  describe('5. Herbiedingen na 1♣/1♦ – 1♥ – 1♠ en 4e-hand uitbalanceringen', () => {
    it('antwoorder met 11 HCP en 4-kaart ♠ biedt inviterend 3♠ na 1♦ – 1♥ – 1♠', () => {
      // MISS #21 (#19): W heeft QJT7.A7632.87.A6 (11 HCP, 4♠)
      const res = bied('QJT7.A7632.87.A6', 'east', 'west', ['1D', 'PAS', '1H', 'PAS', '1S', 'PAS']);
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(3);
      expect(res.bod.kleur).toBe(BiedKleur.Schoppen);
    });

    it('opener accepteert 3♠ naar 4♠ na 1♦ – 1♥ – 1♠ – 3♠ met 14+ HCP', () => {
      const res = bied('AK98.K5.K6432.J4', 'east', 'east', [
        '1D',
        'PAS',
        '1H',
        'PAS',
        '1S',
        'PAS',
        '3S',
        'PAS',
      ]);
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(4);
      expect(res.bod.kleur).toBe(BiedKleur.Schoppen);
    });

    it('4e hand uitbalanceer-volgbod 1♠ (8–14 HCP, 5+ ♠) na 1♥ – Pas – Pas', () => {
      // MISS #22 (#7): O heeft AQJT52.75.K76.Q4 (12 HCP, 6♠)
      const res = bied('AQJT52.75.K76.Q4', 'south', 'east', ['1H', 'PAS', 'PAS']);
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(1);
      expect(res.bod.kleur).toBe(BiedKleur.Schoppen);
    });

    it('advancer na uitbalanceer-1♠ cuebidt 2♥ met 11+ HCP en 3+ ♠, waarna uitbalanceerder 4♠ biedt met 12+ HCP en 6+ ♠', () => {
      const adv = bied('986.K43.A942.KJT', 'south', 'west', ['1H', 'PAS', 'PAS', '1S', 'PAS']);
      expect(adv.bod.type).toBe(BodType.Bod);
      expect(adv.bod.niveau).toBe(2);
      expect(adv.bod.kleur).toBe(BiedKleur.Harten);

      const reb = bied('AQJT52.75.K76.Q4', 'south', 'east', [
        '1H',
        'PAS',
        'PAS',
        '1S',
        'PAS',
        '2H',
        'PAS',
      ]);
      expect(reb.bod.type).toBe(BodType.Bod);
      expect(reb.bod.niveau).toBe(4);
      expect(reb.bod.kleur).toBe(BiedKleur.Schoppen);
    });
  });

  describe('6. Competitieve vervolgen, sandwich-advancer, steundoublet-advancer, 2-niveau volgbod, Michaels & 15 HCP invite', () => {
    it('antwoorder accepteert openaars 3♠-steun na vrijbod 2♠ (1♥ – 2♦ – 2♠ – 3♠ → 4♠)', () => {
      // MISS #2 (#37): N heeft AKQ865.T.753.653 (9 HCP, 6♠ AKQ + singleton ♥)
      const res = bied('AKQ865.T.753.653', 'south', 'north', ['1H', '2D', '2S', 'PAS', '3S', 'PAS']);
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(4);
      expect(res.bod.kleur).toBe(BiedKleur.Schoppen);
    });

    it('opener biedt 4♥ met 18 HCP en 4-kaart ♥ na 1♦ – Pas – 1♥ – (1♠ sandwich)', () => {
      // MISS #11 (#5) / OB #6: N heeft 765.AQ76.AKJ5.A4 (18 HCP, 4♥)
      const res = bied('765.AQ76.AKJ5.A4', 'north', 'north', ['1D', 'PAS', '1H', '1S']);
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(4);
      expect(res.bod.kleur).toBe(BiedKleur.Harten);
    });

    it('advancer verhoogt partners sandwich-1♠ na tegenpartijs X (1♦ – Pas – 1♥ – 1♠ – X – ?) met 5-kaart ♠ en kortheid', () => {
      // MISS #6 (#30): S heeft AT964.KT6.9643.T (7 HCP, 5♠, singleton ♣)
      const res = bied('AT964.KT6.9643.T', 'east', 'south', ['1D', 'PAS', '1H', '1S', 'X']);
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.kleur).toBe(BiedKleur.Schoppen);
      expect(res.bod.niveau).toBeGreaterThanOrEqual(2);
    });

    it('advancer steunt partners sandwich-1♠ met 5-kaart ♠ na 1♣ – Pas – 1♥ – 1♠ – Pas', () => {
      // MISS #8 (#35): S heeft T7654.A93.Q3.T75 (6 HCP, 5♠)
      const res = bied('T7654.A93.Q3.T75', 'east', 'south', ['1C', 'PAS', '1H', '1S', 'PAS']);
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.kleur).toBe(BiedKleur.Schoppen);
      expect(res.bod.niveau).toBeGreaterThanOrEqual(2);
    });

    it('2-niveau volgbieder steunt advancers 2♥ naar 3♥ (11–13 HCP, 3+ ♥), en advancer accepteert naar 4♥', () => {
      // MISS #13 (#25): E heeft KT8.T75.AQJ985.J, W heeft J6.AKJ94.72.KT65
      const reb = bied('KT8.T75.AQJ985.J', 'north', 'east', ['1S', '2D', 'PAS', '2H', 'PAS']);
      expect(reb.bod.type).toBe(BodType.Bod);
      expect(reb.bod.niveau).toBe(3);
      expect(reb.bod.kleur).toBe(BiedKleur.Harten);

      const adv = bied('J6.AKJ94.72.KT65', 'north', 'west', [
        '1S',
        '2D',
        'PAS',
        '2H',
        'PAS',
        '3H',
        'PAS',
      ]);
      expect(adv.bod.type).toBe(BodType.Bod);
      expect(adv.bod.niveau).toBe(4);
      expect(adv.bod.kleur).toBe(BiedKleur.Harten);
    });

    it('2♥-volgbieder na 1♠ – (2♥) – Pas – 3♥ verhoogt naar 4♥ met 6-kaart ♥, ≤5 verliezers en 12+ HCP', () => {
      // MISS #25 (#15): W heeft 63.AJT984.KQJ4.J (12 HCP, 6♥-4♦, 5 verliezers)
      const res = bied('63.AJT984.KQJ4.J', 'south', 'west', ['1S', '2H', 'PAS', '3H', 'PAS']);
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(4);
      expect(res.bod.kleur).toBe(BiedKleur.Harten);
    });

    it('2-niveau volgbieder steunt advancers 6-kaart 2♠ naar 3♠ met 13+ HCP en 2-kaart tophonneur (geen 3♣-herhaling)', () => {
      // MISS #17 (#10) / OB #14: W heeft AQ.K7.K74.J98654 (13 HCP, AQ ♠)
      const reb = bied('AQ.K7.K74.J98654', 'south', 'west', ['1D', '2C', 'PAS', '2S', 'PAS']);
      expect(reb.bod.type).toBe(BodType.Bod);
      expect(reb.bod.niveau).toBe(3);
      expect(reb.bod.kleur).toBe(BiedKleur.Schoppen);

      const adv = bied('KJT9865.Q65.Q65.', 'south', 'east', [
        '1D',
        '2C',
        'PAS',
        '2S',
        'PAS',
        '3S',
        'PAS',
      ]);
      expect(adv.bod.type).toBe(BodType.Bod);
      expect(adv.bod.niveau).toBe(4);
      expect(adv.bod.kleur).toBe(BiedKleur.Schoppen);
    });

    it('advancer na 1♣ – (1♥) toont inviterende waarde (2♣/3♥) met 9 HCP, 4♥, 6♠ en renonce', () => {
      // MISS #14 (#16): W heeft KQ8743.J732..KT4 (9 HCP, 4♥, renonce ♦, 6 verliezers)
      const res = bied('KQ8743.J732..KT4', 'north', 'west', ['1C', '1H', 'PAS']);
      expect(res.bod.type).toBe(BodType.Bod);
      const isInviteOfCue =
        (res.bod.niveau === 2 && res.bod.kleur === BiedKleur.Klaveren) ||
        (res.bod.niveau === 3 && res.bod.kleur === BiedKleur.Harten);
      expect(isInviteOfCue).toBe(true);
    });

    it('tegenpartijs Michaels 1♠ – (2♠): partner steunt naar 3♠ met 7–10 HCP en 3+ ♠, opener verhoogt naar 4♠ met 18+ HCP', () => {
      // MISS #3 (#39) / OB #3: E heeft AT3.75.A875.J764 (9 HCP, 3♠), W heeft KQJ86.AKJ6.Q6.Q5 (18 HCP)
      const resp = bied('AT3.75.A875.J764', 'west', 'east', ['1S', '2S']);
      expect(resp.bod.type).toBe(BodType.Bod);
      expect(resp.bod.niveau).toBe(3);
      expect(resp.bod.kleur).toBe(BiedKleur.Schoppen);

      const op = bied('KQJ86.AKJ6.Q6.Q5', 'west', 'west', ['1S', '2S', '3S', 'PAS']);
      expect(op.bod.type).toBe(BodType.Bod);
      expect(op.bod.niveau).toBe(4);
      expect(op.bod.kleur).toBe(BiedKleur.Schoppen);
    });

    it('opener met 15 HCP, 5-4-2-2 (Zar ≥ 29, ≤6 verliezers) inviteert 3♠ na 1♠ – (2♥) – 2♠', () => {
      // MISS #23 (#25): N heeft AQ843.82.KJ74.AJ (15 HCP, 5422, Zar 32, 6 verliezers)
      const res = bied('AQ843.82.KJ74.AJ', 'north', 'north', ['1S', '2H', '2S', 'PAS']);
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(3);
      expect(res.bod.kleur).toBe(BiedKleur.Schoppen);
    });

    it('opener na 1♣ – (1♥) – 1♠ – (P) – 2♣ – (P) – 2♠ verhoogt naar 4♠ met 16+ HCP en singleton ♠', () => {
      // MISS #12 (#2): S heeft A.765.AQ54.AKT96 (17 HCP) na 1♣ – 1♥ – 1♠ – 2♣ – 2♠
      const res = bied('A.765.AQ54.AKT96', 'south', 'south', [
        '1C',
        '1H',
        '1S',
        'PAS',
        '2C',
        'PAS',
        '2S',
        'PAS',
      ]);
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(4);
      expect(res.bod.kleur).toBe(BiedKleur.Schoppen);
    });

    it('opener heropent met X na 1♥ – (2♦) – Pas – Pas met 16 HCP, 6♥-4♠ en singleton ♣', () => {
      // MISS #1 (#6): E heeft QJT5.AKJT53.KQ.8 (16 HCP, 4♠, kort ♣)
      const res = bied('QJT5.AKJT53.KQ.8', 'east', 'east', ['1H', '2D', 'PAS', 'PAS']);
      expect(res.bod.type).toBe(BodType.Double);
    });

    it('antwoorder na Zwakke 2♠ – (X) biedt direct 4♠ met 15+ HCP en 3-kaart ♠, en openaar past op XX', () => {
      // OB #23 (#1): S heeft 642.J76.AKQ.AK53 (16 HCP, 3♠) na N:2♠ – E:X
      const res = bied('642.J76.AKQ.AK53', 'north', 'south', ['2S', 'X']);
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(4);
      expect(res.bod.kleur).toBe(BiedKleur.Schoppen);

      const pasNaXx = bied('AKT987.54.763.82', 'north', 'north', ['2S', 'X', 'XX', 'PAS']);
      expect(pasNaXx.bod.type).toBe(BodType.Pas);
    });

    it('na 1♠ – (2♦) – X – Pas – 2♠ biedt antwoorder 4♥ met 7-kaart ♥ en 9 HCP', () => {
      // MISS #8: W heeft Q9.AQJ9832.7.T42 (9 HCP, 7♥)
      const res = bied('Q9.AQJ9832.7.T42', 'east', 'west', ['1S', '2D', 'X', 'PAS', '2S', 'PAS']);
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(4);
      expect(res.bod.kleur).toBe(BiedKleur.Harten);
    });
  });

  describe('7. Cross-systeem onafhankelijkheid & meertaligheid (Grondregel B16)', () => {
    it('System-On Stayman herbiedingen werken over NBB Standaard Hoog, Biedermeijer Groen, Acol en Bridge TV', () => {
      for (const sys of [
        'nbb-standaard-hoog-clubspelers',
        'nbb-biedermeijer-groen',
        'acol-standaard',
        BTV_PROFIEL,
      ]) {
        const reb = bied('AJ7.A432.K4.K932', 'west', 'north', ['1D', '1SA', 'PAS', '2C', 'PAS'], sys);
        expect(reb.bod.type).toBe(BodType.Bod);
        expect(reb.bod.niveau).toBe(2);
        expect(reb.bod.kleur).toBe(BiedKleur.Harten);
      }
    });

    it('alle nieuwe Sessie-324 basisregels hebben volledige drietalige naam en beschrijving (NL/EN/FR)', () => {
      const verwachteIds = [
        'volg-1sa-systemon-rebid-stayman-2h',
        'volg-1sa-systemon-rebid-stayman-2s',
        'volg-1sa-systemon-rebid-stayman-2d',
        'volg-1sa-systemon-resp-stayman-4h',
        'volg-1sa-systemon-resp-stayman-3sa',
        'rebid-opener-manchesteun-4s',
        'rebid-opener-manchesteun-4h',
        'rebid-responder-2o1-4s-2kaart-steun',
        'rebid-responder-2o1-4h-2kaart-steun',
        'rebid-responder-3s-na-1m-1h-1s',
        'rebid-opener-accept-3s-4s-na-1m-1h-1s',
        'overcall-uitbal-1s',
        'comp-resp-4s-na-3s-vrij',
        'comp-opener-4h-na-1m-1h-tussenbod',
        'overcall-rebid-3h-na-advancer-2h',
        'overcall-rebid-3s-2kaart-top-na-advancer-2s',
        'comp-resp-3s-na-michaels-2s',
        'zwakke-twee-resp-4s-na-x',
        'zwakke-twee-opener-pas-na-xx',
        'negatief-doublet-resp-4h-eigen-7kaart-na-2s',
      ];
      const byId = new Map(ALLE_BASIS_REGELS.map((r) => [r.id, r]));
      for (const id of verwachteIds) {
        const regel = byId.get(id);
        expect(regel, `Regel ${id} ontbreekt in ALLE_BASIS_REGELS`).toBeDefined();
        expect(typeof regel!.naam).toBe('object');
        expect(typeof regel!.beschrijving).toBe('object');
        const naam = regel!.naam as { nl?: string; en?: string; fr?: string };
        const beschr = regel!.beschrijving as { nl?: string; en?: string; fr?: string };
        expect(naam.nl?.trim().length).toBeGreaterThan(0);
        expect(naam.en?.trim().length).toBeGreaterThan(0);
        expect(naam.fr?.trim().length).toBeGreaterThan(0);
        expect(beschr.nl?.trim().length).toBeGreaterThan(0);
        expect(beschr.en?.trim().length).toBeGreaterThan(0);
        expect(beschr.fr?.trim().length).toBeGreaterThan(0);
        expect(naam.en).not.toMatch(/\b[1-7]?SA\b/);
        expect(beschr.en).not.toMatch(/\b[1-7]?SA\b/);
      }
    });
  });
});
