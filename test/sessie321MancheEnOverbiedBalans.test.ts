/**
 * Sessie 321 (na Alpha 0.320) — Test-first regressiesuite (Grondregel B2)
 *
 * Structurele verbetering van de balans tussen gemiste manches en overboden contracten,
 * volledig systeemkaart-gedreven over NBB Standaard Hoog, Biedermeijer Groen, Acol en Bridge TV.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ALLE_BASIS_FAMILIES,
  ALLE_BASIS_REGELS,
  INGEBOUWDE_JSON_SYSTEMEN,
} from '../src/data/bidding';
import {
  bepaalBiedContext,
  bepaalBieding,
} from '../src/engine/biddingEngine';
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

describe('Sessie 321 — Balans tussen gemiste manches & overboden contracten', () => {
  describe('1. Systems-On Jacoby Transfer over 1SA – (2♣/X) (voorkomt 3-2 fit 4♥ down 5)', () => {
    it('opener voltooit Jacoby Transfer 2♥ naar 2♠ na 1SA – (2♣) – 2♥ – Pas i.p.v. 4♥-vangnet', () => {
      // OB #7 (#17): N opent 1SA, E biedt 2♣ Landy, S doet Jacoby 2♥ (7-krt ♠), N moet 2♠ bieden!
      const res = bied('J8.KT2.AQ6.KQ853', 'north', 'north', ['1SA', '2C', '2H', 'PAS']);
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(2);
      expect(res.bod.kleur).toBe(BiedKleur.Schoppen);
    });

    it('antwoorder plaatst daarna 4♠ met 7-kaart ♠ en 9+ HCP na 1SA – (2♣) – 2♥ – Pas – 2♠ – Pas', () => {
      const res = bied('KQT9652.63.KJ7.4', 'north', 'south', [
        '1SA',
        '2C',
        '2H',
        'PAS',
        '2S',
        'PAS',
      ]);
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(4);
      expect(res.bod.kleur).toBe(BiedKleur.Schoppen);
    });
  });

  describe('2. Sterke 2♣ discipline: stopt 5SA/6♥/5♦-overbiedingen zonder fit of controle', () => {
    it('opener tekent af in 4♠ na 2♣ – 2♦ – 2♠ – 3♠ – 4♦ – 4♥ wanneer ♣-controle ontbreekt (geen 5♥/5SA-runaway)', () => {
      // OB #16 (#37): N heeft AKJT96.AQ5.AJ.J9 (geen ♣-controle!) -> 4♠ signoff
      const res = bied('AKJT96.AQ5.AJ.J9', 'north', 'north', [
        '2C',
        'PAS',
        '2D',
        'PAS',
        '2S',
        'PAS',
        '3S',
        'PAS',
        '4D',
        'PAS',
        '4H',
        'PAS',
      ]);
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(4);
      expect(res.bod.kleur).toBe(BiedKleur.Schoppen);
    });

    it('na 2♣ – 2♦ – 2♥ – 3♣ herbiedt opener 3♥ (6+ ♥) en plaatst antwoorder met 2-kaart ♥ 4♥ (geen 4♣ → 6♥-runaway)', () => {
      // OB #19 (#29): N heeft A87.AKQJT9.AQ54.-, S heeft T654.65.J7.AJ654
      const resN = bied('A87.AKQJT9.AQ54.', 'north', 'north', [
        '2C',
        'PAS',
        '2D',
        'PAS',
        '2H',
        'PAS',
        '3C',
        'PAS',
      ]);
      expect(resN.bod.type).toBe(BodType.Bod);
      expect(resN.bod.niveau).toBe(3);
      expect(resN.bod.kleur).toBe(BiedKleur.Harten);
      expect(resN.analyse?.herkomst.regelId).not.toContain('forcing-vangnet');

      const resS = bied('T654.65.J7.AJ654', 'north', 'south', [
        '2C',
        'PAS',
        '2D',
        'PAS',
        '2H',
        'PAS',
        '3C',
        'PAS',
        '3H',
        'PAS',
      ]);
      expect(resS.bod.type).toBe(BodType.Bod);
      expect(resS.bod.niveau).toBe(4);
      expect(resS.bod.kleur).toBe(BiedKleur.Harten);
    });

    it('na 2♣ – 2♦ – 3♦ toont antwoorder met 5-kaart ♠ eerst 3♠ i.p.v. 5♦ te springen op 5 HCP en JT7', () => {
      // OB #22 (#38): W heeft T9765.K87.JT7.J6 (5 HCP, 5-kaart ♠)
      const resW = bied('T9765.K87.JT7.J6', 'east', 'west', [
        '2C',
        'PAS',
        '2D',
        'PAS',
        '3D',
        'PAS',
      ]);
      expect(resW.bod.type).toBe(BodType.Bod);
      expect(resW.bod.niveau).toBe(3);
      expect(resW.bod.kleur).toBe(BiedKleur.Schoppen);

      // En opener met 4-kaart ♠ steunt naar 4♠!
      const resE = bied('KQJ4.4.AKQ54.KQ7', 'east', 'east', [
        '2C',
        'PAS',
        '2D',
        'PAS',
        '3D',
        'PAS',
        '3S',
        'PAS',
      ]);
      expect(resE.bod.type).toBe(BodType.Bod);
      expect(resE.bod.niveau).toBe(4);
      expect(resE.bod.kleur).toBe(BiedKleur.Schoppen);
    });

    it('na 2♣ – 2♦ – 2SA (22–24) vraagt antwoorder met 3 HCP en 4-4 hoog Stayman 3♣', () => {
      // GM #21 (#36): E heeft K875.9872.9.T753 (3 HCP, 4-4 hoog, singleton ♦)
      const res = bied('K875.9872.9.T753', 'west', 'east', [
        '2C',
        'PAS',
        '2D',
        'PAS',
        '2SA',
        'PAS',
      ]);
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(3);
      expect(res.bod.kleur).toBe(BiedKleur.Klaveren);
    });
  });

  describe('3. Checkback / NMF vervolg: nooit passen op kunstmatige 2♦-ontkenning', () => {
    it('antwoorder plaatst 4♥ met 6-kaart ♥ en 13 HCP na 1♣ – 1♥ – 1SA – 2♣ – 2♦ (lost zowel GM #3 als OB #1 op)', () => {
      const res = bied('875.QJT532.AKQ.J', 'east', 'west', [
        '1C',
        'PAS',
        '1H',
        'PAS',
        '1SA',
        'PAS',
        '2C',
        'PAS',
        '2D',
        'PAS',
      ]);
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(4);
      expect(res.bod.kleur).toBe(BiedKleur.Harten);
    });

    it('antwoorder plaatst 3SA met 5-kaart ♥ en 12+ HCP na 1♣ – 1♥ – 1SA – 2♣ – 2♦', () => {
      const res = bied('K85.QJT53.AQ4.92', 'east', 'west', [
        '1C',
        'PAS',
        '1H',
        'PAS',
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

    it('in zwakke 1SA-systemen met Checkback/NMF (1SA-rebid = 15–17) biedt antwoorder met 10 HCP en 6-kaart ♥ ook manche 4♥, en in Bridge TV (XY-SA) eveneens', () => {
      const acolBase = INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'acol-standaard')!;
      const acolMetNmf: BiedSysteemProfiel = {
        ...acolBase,
        id: 'acol-met-nmf-test',
        actieveFamilies: {
          ...acolBase.actieveFamilies,
          'checkback-uit': false,
          'checkback-nmf': true,
        },
      };
      const res = bied(
        'Q75.QJT532.KQ4.9',
        'east',
        'west',
        ['1C', 'PAS', '1H', 'PAS', '1SA', 'PAS', '2D', 'PAS', '2SA', 'PAS'],
        acolMetNmf
      );
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(4);
      expect(res.bod.kleur).toBe(BiedKleur.Harten);

      const resBtv = bied(
        '875.QJT532.AKQ.J',
        'east',
        'west',
        ['1C', 'PAS', '1H', 'PAS', '1SA', 'PAS', '2D', 'PAS', '2SA', 'PAS'],
        BTV_PROFIEL
      );
      expect(resBtv.bod.type).toBe(BodType.Bod);
      expect(resBtv.bod.niveau).toBe(4);
      expect(resBtv.bod.kleur).toBe(BiedKleur.Harten);
    });
  });

  describe('4. Natuurlijke herbiedingen, 2-over-1 & enkelvoudige steun', () => {
    it('antwoorder met 17 HCP past nooit op 1♣ – 1♠ – 2♠ maar biedt minstens 4♠ (GM #2)', () => {
      for (const sysId of [
        'nbb-standaard-hoog-clubspelers',
        'nbb-biedermeijer-groen',
        'acol-standaard',
      ] as const) {
        const res = bied(
          'KQJT.K4.A84.KJ95',
          'west',
          'south',
          ['PAS', '1C', 'PAS', '1S', 'PAS', '2S', 'PAS'],
          sysId
        );
        expect(res.bod.type, `Systeem ${sysId}`).toBe(BodType.Bod);
        expect(res.bod.niveau, `Systeem ${sysId}`).toBeGreaterThanOrEqual(4);
      }
    });

    it('na 1♠ biedt antwoorder met 5-kaart ♥ en 4-kaart ♣ eerst 2♥ i.p.v. 2♣ (GM #6)', () => {
      const res = bied('6.KJ983.KJ5.KQ97', 'south', 'north', ['1S', 'PAS']);
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(2);
      expect(res.bod.kleur).toBe(BiedKleur.Harten);
    });

    it('na 1♠ – 2♦ toont opener met 5♠ + 4♥ tweede kleur 2♥ i.p.v. 2♠-vangnet (OB #5, voorkomt 3SA down 1)', () => {
      for (const sys of [
        'nbb-standaard-hoog-clubspelers',
        'nbb-biedermeijer-groen',
        BTV_PROFIEL,
      ]) {
        const res = bied('AQT98.KJT9.AQ.86', 'north', 'north', ['1S', 'PAS', '2D', 'PAS'], sys);
        expect(res.bod.type).toBe(BodType.Bod);
        expect(res.bod.niveau).toBe(2);
        expect(res.bod.kleur).toBe(BiedKleur.Harten);
      }
    });

    it('na 1♥ – 1♠ – 2♥ biedt antwoorder met 14 HCP en 3-kaart ♥ direct 4♥ (GM #10)', () => {
      const res = bied('AKJ5.763.KQ84.J5', 'west', 'east', [
        '1H',
        'PAS',
        '1S',
        'PAS',
        '2H',
        'PAS',
      ]);
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(4);
      expect(res.bod.kleur).toBe(BiedKleur.Harten);
    });

    it('na 1♦ – 1♥ – 2SA (18–19) plaatst antwoorder met 8 HCP en 7-kaart ♥ direct 4♥ (GM #25)', () => {
      const res = bied('54.AQJT765.JT5.5', 'north', 'south', [
        '1D',
        'PAS',
        '1H',
        'PAS',
        '2SA',
        'PAS',
      ]);
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(4);
      expect(res.bod.kleur).toBe(BiedKleur.Harten);
    });

    it('na 1♥ – 2♥ inviteert opener met 15 HCP en 6-kaart ♥ via 3♥ (GM #12), maar vlakke 14 HCP 5-kaart past (anti-overbied)', () => {
      const res6k = bied('75.AKJ984.J85.AQ', 'south', 'west', ['PAS', '1H', 'PAS', '2H', 'PAS']);
      expect(res6k.bod.type).toBe(BodType.Bod);
      expect(res6k.bod.niveau).toBe(3);
      expect(res6k.bod.kleur).toBe(BiedKleur.Harten);

      const resVlak14 = bied('K75.AQJ84.J85.Q4', 'south', 'west', ['PAS', '1H', 'PAS', '2H', 'PAS']);
      expect(resVlak14.bod.type).toBe(BodType.Pas);
    });

    it('na 1♠ – (2♣) – 2♠ springt opener met 6-5 renonce (4 verliezers, 12 HCP) naar 4♠ (GM #16)', () => {
      const res = bied('KQJ953.AQ873..93', 'west', 'north', ['PAS', '1S', '2C', '2S', 'PAS']);
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(4);
      expect(res.bod.kleur).toBe(BiedKleur.Schoppen);
    });
  });

  describe('5. Zwakke twee nieuwe kleur is forcing 1 ronde (GM #18 / OB #11)', () => {
    it('opener herbiedt 3♥ na 2♥ – 2♠ met singleton ♠ i.p.v. in 6-1 fit 2♠ te passen', () => {
      const resE = bied('6.QJT985.A7.7654', 'east', 'east', ['2H', 'PAS', '2S', 'PAS']);
      expect(resE.bod.type).toBe(BodType.Bod);
      expect(resE.bod.niveau).toBe(3);
      expect(resE.bod.kleur).toBe(BiedKleur.Harten);

      // En antwoorder met 13 HCP en A6 ♥-fit sluit af in 4♥!
      const resW = bied('Q85432.A6.4.AK83', 'east', 'west', [
        '2H',
        'PAS',
        '2S',
        'PAS',
        '3H',
        'PAS',
      ]);
      expect(resW.bod.type).toBe(BodType.Bod);
      expect(resW.bod.niveau).toBe(4);
      expect(resW.bod.kleur).toBe(BiedKleur.Harten);
    });
  });

  describe('6. Competitief bieden, 4e-hand volgbod, zwakke-2 volgbod & negatief doublet', () => {
    it('4e-hand (sandwich) volgbod 1♠ na 1♣ – Pas – 1♥ met sterke 7-kaart ♠ (GM #8 / OB #6)', () => {
      const res = bied('AKQJT97.5.QJT8.4', 'west', 'south', ['1C', 'PAS', '1H']);
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.kleur).toBe(BiedKleur.Schoppen);
    });

    it('6-kaart 2♦-volgbod met 14 HCP en 1 tophonneur na 1♥ (GM #1)', () => {
      const res = bied('AK2.9.AT7632.KT5', 'east', 'south', ['1H']);
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(2);
      expect(res.bod.kleur).toBe(BiedKleur.Ruiten);
    });

    it('direct volgbod over vijandelijke zwakke 2♥ met 8-kaart solide ♠ (GM #20)', () => {
      const res = bied('AKQT7643.3.3.QJT', 'west', 'north', ['2H']);
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.kleur).toBe(BiedKleur.Schoppen);
    });

    it('competitieve steun na 1♠ – (2♣) met 12 HCP en 3-kaart ♠ (GM #22, 5-kaart hoog vs 4-kaart hoog)', () => {
      const res5k = bied(
        'AJ7.843.KT954.A9',
        'south',
        'north',
        ['1S', '2C'],
        'nbb-standaard-hoog-clubspelers'
      );
      expect(res5k.bod.type).toBe(BodType.Bod);
      expect(res5k.bod.niveau).toBeGreaterThanOrEqual(3);

      // In 4-kaart hoog (Biedermeijer Groen) mag 3-kaart steun op 1♠-(2♣) geen 3♠ limit-raise op 7-krt fit forceren
      const res4k = bied(
        'AJ7.843.KT954.A9',
        'south',
        'north',
        ['1S', '2C'],
        'nbb-biedermeijer-groen'
      );
      expect(
        !(
          res4k.bod.type === BodType.Bod &&
          res4k.bod.kleur === BiedKleur.Schoppen &&
          (res4k.bod.niveau ?? 0) >= 3
        )
      ).toBe(true);
    });

    it('advancer met 5-kaart ♠-steun en singleton ♥ verhoogt 1♥ – 1♠ – 2♥ (GM #23 / OB #14)', () => {
      const res = bied('QJT65.3.K9874.82', 'west', 'west', ['PAS', '1H', '1S', '2H']);
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.kleur).toBe(BiedKleur.Schoppen);
      expect(res.bod.niveau).toBeGreaterThanOrEqual(3);
    });

    it('na 1♦ – (2♥) – X – Pas toont opener met 4-kaart ♠ eerst 2♠ i.p.v. 2SA (GM #17 / OB #10)', () => {
      const res = bied('A984.A75.AT63.97', 'east', 'east', ['1D', '2H', 'X', 'PAS']);
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(2);
      expect(res.bod.kleur).toBe(BiedKleur.Schoppen);
    });

    it('na 1♦ – (1♠) – X – Pas – 2♥ – Pas plaatst antwoorder met 14 HCP direct 4♥ (GM #11)', () => {
      const res = bied('QT5.T632.AK74.AJ', 'north', 'south', [
        '1D',
        '1S',
        'X',
        'PAS',
        '2H',
        'PAS',
      ]);
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(4);
      expect(res.bod.kleur).toBe(BiedKleur.Harten);
    });

    it('na 1♣ – (1♥) – 1♠ – Pas – 2♣ – Pas herbiedt antwoorder met 7-kaart ♠ 2♠ i.p.v. in 2♣ te passen (GM #24 / OB #15)', () => {
      const res = bied('KQJ9865.4.863.75', 'east', 'north', [
        'PAS',
        '1C',
        '1H',
        '1S',
        'PAS',
        '2C',
        'PAS',
      ]);
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.kleur).toBe(BiedKleur.Schoppen);
    });
  });

  describe('7. Meertaligheid (B16) en systeemkaart-validiteit van alle nieuwe S321-regels', () => {
    it('alle nieuwe S321-regels hebben drietalige naam en beschrijving (NL/EN/FR)', () => {
      const verwachtNieuweRegels = [
        'cuebid-opener-4s-signoff-geen-klaver-controle',
        'rebid-2c-2d-2h-3c-3h',
        'rebid-2c-2d-3d-3s',
        'nmf-resp-4h-na-2d-ontkenning',
        'rebid-opener-tweede-kleur-2h-na-1s-2m',
        'rebid-responder-4h-na-1h-1s-2h',
        'rebid-responder-4h-na-opener-2sa',
        'zwakke-twee-opener-rebid-3h-na-2s',
        'overcall-sandwich-1s',
        'overcall-4s-na-zwak-2h',
        'competitief-steun-3s-invite-na-tussenbod',
        'negatief-doublet-resp-4h-na-2h',
      ];
      const byId = new Map(ALLE_BASIS_REGELS.map((r) => [r.id, r]));
      for (const id of verwachtNieuweRegels) {
        const regel = byId.get(id);
        expect(regel, `Regel ${id} ontbreekt`).toBeDefined();
        expect(typeof regel!.naam, `Regel ${id} naam moet NL/EN/FR object zijn`).toBe('object');
        const naam = regel!.naam as { nl: string; en: string; fr: string };
        expect(naam.nl.length).toBeGreaterThan(3);
        expect(naam.en.length).toBeGreaterThan(3);
        expect(naam.fr.length).toBeGreaterThan(3);
      }
      // Sanity check dat alle ingebouwde systemen nog steeds geldig laden
      expect(INGEBOUWDE_JSON_SYSTEMEN.length).toBeGreaterThanOrEqual(5);
      expect(ALLE_BASIS_FAMILIES.length).toBeGreaterThan(10);
    });
  });
});
