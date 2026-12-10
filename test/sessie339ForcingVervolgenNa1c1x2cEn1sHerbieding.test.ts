/**
 * Sessie 339 (na Alpha 0.338) — Test-first regressiesuite (Grondregel B2)
 *
 * A. Forcing / constructieve vervolgbiedingen na 1♣ – 1♦ – 2♣ en 1♣ – 1♥/1♠ – 2♣
 *    (o.a. db3 Bord #10: 6♦/7♦ i.p.v. 2♣ Pas) en kwantitatieve 4SA/6SA na 1x–1y–1SA.
 * B. 1♠-herbieding voor openaar na 1♣ – 1♥ met 4-kaart ♠ (buiten Transfer Walsh & volgbod),
 *    plus slemvervolgen voor sterke 17+ HCP antwoorder na 1♣/1♦ – 1♥ – 1♠ (o.a. db2 Bord #6: 6♠/7♠).
 */

import { describe, expect, it } from 'vitest';
import { bepaalBiedContext, bepaalBieding } from '../src/engine/biddingEngine';
import { simuleerBenchmarkDeal, type BenchmarkDeal } from '../src/engine/biddingBenchmark';
import { parseHandNaarKaarten } from '../src/engine/pbn';
import { BodType, Kleur as BiedKleur, type Bieding } from '../src/types/bidding';
import type { Speler } from '../src/types/cards';

function maakBieding(code: string): Bieding {
  if (code === 'PAS') return { type: BodType.Pas };
  if (code === 'X') return { type: BodType.Double };
  if (code === 'XX') return { type: BodType.Redouble };
  const niveau = Number(code[0]);
  const rest = code.slice(1);
  const kleurMap: Record<string, BiedKleur> = {
    C: BiedKleur.Klaveren,
    D: BiedKleur.Ruiten,
    R: BiedKleur.Ruiten,
    H: BiedKleur.Harten,
    S: BiedKleur.Schoppen,
    SA: BiedKleur.SansAtout,
    NT: BiedKleur.SansAtout,
  };
  return {
    type: BodType.Bod,
    niveau,
    kleur: kleurMap[rest],
  };
}

function bied(
  handPbn: string,
  gever: Speler,
  speler: Speler,
  verloop: string[],
  systeem = 'nbb-standaard-hoog-clubspelers'
) {
  const hand = parseHandNaarKaarten(handPbn);
  const ctx = bepaalBiedContext(verloop.map(maakBieding), {
    speler,
    dealer: gever,
    kwetsbaarheid: 'None',
  });
  return bepaalBieding(hand, ctx, systeem);
}

const DB3_BORD_10: BenchmarkDeal = {
  id: 's339-db3-10',
  categorie: 'slem',
  bron: 'db3 Bord #10',
  pbnDeal: 'N:953.KQJ852.T4.T2 A87.4.A96.AJ9763 QJT64.T73.52.Q84 K2.A96.KQJ873.K5',
  gever: 'E',
  kwetsbaar: 'None',
  verwachting: {
    acceptabeleContracten: ['6D', '7D', '6NT', '7NT'],
    verbodenContracten: ['2C', '3D', '4D', '5D'],
  },
};

const DB2_BORD_6: BenchmarkDeal = {
  id: 's339-db2-6',
  categorie: 'slem',
  bron: 'db2 Bord #6',
  pbnDeal: 'N:J982.KT9.8432.92 KQT7.85.A.KQJT75 4.7643.QJT95.643 A653.AQJ2.K76.A8',
  gever: 'N',
  kwetsbaar: 'None',
  verwachting: {
    acceptabeleContracten: ['6S', '7S', '6NT', '7NT'],
    verbodenContracten: ['2C', '4S'],
  },
};

describe('Sessie 339 — Forcing vervolgen na 1♣–1x–2♣ & 1♠-herbieding na 1♣–1♥', () => {
  describe('A. Forcing / constructieve vervolgen na 1♣ – 1♦ – 2♣ en 1♣ – 1♥/1♠ – 2♣', () => {
    it('db3 Bord #10: antwoorder (16 HCP, 6♦) past niet op 1♣ – 1♦ – 2♣ maar biedt forcing 2♥', () => {
      const res = bied('K2.A96.KQJ873.K5', 'east', 'west', ['1C', 'PAS', '1D', 'PAS', '2C', 'PAS']);
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(2);
      expect(res.bod.kleur).toBe(BiedKleur.Harten);
    });

    it('db3 Bord #10: openaar met 3-kaart ♦ (A96) steunt naar 3♦ na 1♣ – 1♦ – 2♣ – 2♥', () => {
      const res = bied('A87.4.A96.AJ9763', 'east', 'east', [
        '1C',
        'PAS',
        '1D',
        'PAS',
        '2C',
        'PAS',
        '2H',
        'PAS',
      ]);
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(3);
      expect(res.bod.kleur).toBe(BiedKleur.Ruiten);
    });

    it('db3 Bord #10: volledige 4-bots veiling bereikt ruitenslem (6♦/7♦) in clubspelers én 5-kaart hoog', () => {
      for (const sys of ['nbb-standaard-hoog-clubspelers', 'standaard-vijfkaart-hoog']) {
        const res = simuleerBenchmarkDeal(DB3_BORD_10, sys);
        expect(['6D', '7D', '6NT', '7NT']).toContain(res.gebodenContract);
        expect(res.gebodenContract).not.toBe('2C');
      }
    });

    it('antwoorder met 18 HCP (4432) past niet op 1♣ – 1♥ – 2♣ maar biedt forcing 2♦', () => {
      const res = bied('A653.AQJ2.K76.A8', 'north', 'west', [
        'PAS',
        '1C',
        'PAS',
        '1H',
        'PAS',
        '2C',
        'PAS',
      ]);
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(2);
      expect(res.bod.kleur).toBe(BiedKleur.Ruiten);
    });

    it('antwoorder met 14 HCP, 5-kaart ♥ en ontbrekende ♦-dekking na 1♣ – 1♥ – 2♣ biedt forcing 2♦', () => {
      const res = bied('A65.AQJ82.764.K8', 'east', 'west', ['1C', 'PAS', '1H', 'PAS', '2C', 'PAS']);
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(2);
      expect(res.bod.kleur).toBe(BiedKleur.Ruiten);
    });

    it('kwantitatieve 4SA (18–19 HCP) en 6SA (20+ HCP) na 1m/1♥ – 1x – 1SA (12–14 HCP)', () => {
      const res4sa = bied('AK4.KQ6.K852.K94', 'east', 'west', ['1C', 'PAS', '1D', 'PAS', '1SA', 'PAS']);
      expect(res4sa.bod.type).toBe(BodType.Bod);
      expect(res4sa.bod.niveau).toBe(4);
      expect(res4sa.bod.kleur).toBe(BiedKleur.SansAtout);

      const res6sa = bied('AK4.AK6.K852.K94', 'east', 'west', ['1C', 'PAS', '1D', 'PAS', '1SA', 'PAS']);
      expect(res6sa.bod.type).toBe(BodType.Bod);
      expect(res6sa.bod.niveau).toBe(6);
      expect(res6sa.bod.kleur).toBe(BiedKleur.SansAtout);
    });

    it('guardrail: zwakke hand (6–9 HCP) past op 1♣ – 1♦ – 2♣ en inviterend (10–11 HCP, 6♦) biedt 3♦', () => {
      const zwak = bied('K43.96.QT8763.95', 'east', 'west', ['1C', 'PAS', '1D', 'PAS', '2C', 'PAS']);
      expect(zwak.bod.type).toBe(BodType.Pas);

      const invite = bied('KJ3.A6.QT8763.95', 'east', 'west', ['1C', 'PAS', '1D', 'PAS', '2C', 'PAS']);
      expect(invite.bod.type).toBe(BodType.Bod);
      expect(invite.bod.niveau).toBe(3);
      expect(invite.bod.kleur).toBe(BiedKleur.Ruiten);
    });

    it('guardrail: 12–15 HCP met dekkingen in ♥ en ♠ na 1♣ – 1♦ – 2♣ kiest direct 3SA (niet onnodig 2♥)', () => {
      const res = bied('AQ3.K96.KQ8763.5', 'east', 'west', ['1C', 'PAS', '1D', 'PAS', '2C', 'PAS']);
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(3);
      expect(res.bod.kleur).toBe(BiedKleur.SansAtout);
    });
  });

  describe('B. 1♠-herbieding na 1♣ – 1♥ & slemvervolg na 1m – 1♥ – 1♠', () => {
    it('db2 Bord #6: openaar met 4-kaart ♠ biedt 1♠ (niet 2♣) na 1♣ – 1♥', () => {
      const res = bied('KQT7.85.A.KQJT75', 'north', 'east', ['PAS', '1C', 'PAS', '1H', 'PAS']);
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(1);
      expect(res.bod.kleur).toBe(BiedKleur.Schoppen);
    });

    it('db2 Bord #6: sterke antwoorder (18 HCP, 4♠) na 1♣ – 1♥ – 1♠ stopt niet in 4♠ maar start 2♦ (4e kleur)', () => {
      const res = bied('A653.AQJ2.K76.A8', 'north', 'west', [
        'PAS',
        '1C',
        'PAS',
        '1H',
        'PAS',
        '1S',
        'PAS',
      ]);
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(2);
      expect(res.bod.kleur).toBe(BiedKleur.Ruiten);
    });

    it('db2 Bord #6: volledige 4-bots veiling bereikt schoppenslem (6♠/7♠) in clubspelers én 5-kaart hoog', () => {
      for (const sys of ['nbb-standaard-hoog-clubspelers', 'standaard-vijfkaart-hoog']) {
        const res = simuleerBenchmarkDeal(DB2_BORD_6, sys);
        expect(['6S', '7S', '6NT', '7NT']).toContain(res.gebodenContract);
        expect(res.gebodenContract).not.toBe('2C');
        expect(res.gebodenContract).not.toBe('4S');
      }
    });

    it('guardrail: na 1♣ – (1♥) volgbod (zonder partners bod) triggert 1♠-herbiedingsregel niet als opener', () => {
      // North opent 1♣, East volgt 1♥, South heeft 14 HCP en 4♠ -> moet negatief doublet X zijn (geen herbieding)
      const south = bied('KQT7.85.A96.K752', 'north', 'south', ['1C', '1H']);
      expect(south.bod.type).toBe(BodType.Double);
    });

    it('guardrail: 13–15 HCP met 4-kaart ♠ na 1♣ – 1♥ – 1♠ blijft direct 4♠ bieden', () => {
      const res = bied('K853.AQJ2.976.K8', 'north', 'west', [
        'PAS',
        '1C',
        'PAS',
        '1H',
        'PAS',
        '1S',
        'PAS',
      ]);
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(4);
      expect(res.bod.kleur).toBe(BiedKleur.Schoppen);
    });

    it('guardrail: minimum 12 HCP openaar + 14 HCP antwoorder met 4-4 ♠-fit eindigt niet in slem', () => {
      const dealMin: BenchmarkDeal = {
        id: 's339-guard-4s-min',
        categorie: 'manche',
        bron: 'guardrail',
        pbnDeal: 'N:982.KT9.8432.962 KQT7.85.96.KQJ75 4.7643.AJT95.T43 AJ53.KQ42.J7.K84',
        gever: 'N',
        kwetsbaar: 'None',
        verwachting: {
          acceptabeleContracten: ['4S'],
        },
      };
      const res = simuleerBenchmarkDeal(dealMin, 'nbb-standaard-hoog-clubspelers');
      expect(res.gebodenContract).toBe('4S');
    });

    it('regressie: Queen Ask na 4♣ cuebid in ♠-slemveiling (1♣–1♥–1♠–2♦–3♣–3♠–4♣–4SA–5♦–5♥) bevestigt ♠V naar 6♠', () => {
      const dealQueenAsk: BenchmarkDeal = {
        id: 's339-queen-ask-4c-cue',
        categorie: 'slem',
        bron: 'regressie',
        pbnDeal: 'N:982.KT9.8432.962 KQT7.85.Q6.KQJ75 4.7643.JT95.T432 AJ53.AQJ2.K7.A84',
        gever: 'N',
        kwetsbaar: 'None',
        verwachting: {
          acceptabeleContracten: ['6S', '6NT'],
        },
      };
      const res = simuleerBenchmarkDeal(dealQueenAsk, 'nbb-standaard-hoog-clubspelers');
      expect(['6S', '6NT']).toContain(res.gebodenContract);
    });
  });
});
