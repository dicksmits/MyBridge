import { describe, it, expect } from 'vitest';
import {
  berekenDDSSync,
  berekenDoubleDummySlagen,
  parseDealFromPbn,
} from '../src/engine/double-dummy';
import { Kleur, type Deal } from '../src/types/cards';
import type { Denominatie } from '../src/types/double-dummy';

const REFERENTIE_PBN =
  'N:KT6.T9.8765.A864 AQJ532.A6.KT32.K 94.KQ832.Q.QT975 87.J754.AJ94.J32';

const GRAND_SLAM_PBN =
  'N:AKQJ.AKQ.AKQ.AKQ T987.T98.T98.T98 654.765.765.7654 32.J432.J432.J32';

const ZERO_NS_PBN =
  'N:T987.T98.T98.T98 654.765.765.7654 32.J432.J432.J32 AKQJ.AKQ.AKQ.AKQ';

const SYMMETRIC_NT_PBN =
  'N:AK2.QJ3.T84.K952 985.T84.KQ72.Q74 QJ4.AK6.963.AJT3 T763.9752.AJ5.86';

const TRUMP_LOSER_PBN =
  'N:T852.K94.K83.KQ4 6.A853.Q974.9852 AKJ9.QJ2.652.AJ3 Q743.T76.AJT.T76';

function roteerDeal90Graden(deal: Deal): Deal {
  return {
    north: deal.west,
    east: deal.north,
    south: deal.east,
    west: deal.south,
  };
}

describe('Sessie 231 — DDS Bugfix & Validatie: Exacte Slagentelling, Team-perspectief & Symmetrie', () => {
  it('1) Referentiespel: Zuid haalt in SA maximaal 6 slagen (< 8) en in Klaveren maximaal 8 slagen (< 9)', () => {
    const deal = parseDealFromPbn(REFERENTIE_PBN);

    const ddsNt = berekenDDSSync(deal, 'sans_atout');
    expect(ddsNt.slagen.south).toBeLessThanOrEqual(6);
    expect(ddsNt.slagen.south).toBeLessThan(8);
    expect(ddsNt.slagen.north).toBeLessThanOrEqual(6);
    // Exacte Double-Dummy waarheid: OW hebben ♦ABH10, ♥A, ♠AV532 -> 11 slagen voor OW, 2 voor NZ
    expect(ddsNt.slagen.south).toBe(2);
    expect(ddsNt.slagen.east).toBe(11);
    expect(ddsNt.slagen.west).toBe(11);

    const ddsClubs = berekenDDSSync(deal, Kleur.Klaveren);
    expect(ddsClubs.slagen.south).toBeLessThanOrEqual(8);
    expect(ddsClubs.slagen.south).toBeLessThan(9);
    expect(ddsClubs.slagen.north).toBeLessThanOrEqual(8);
    expect(ddsClubs.slagen.south).toBe(8);
    expect(ddsClubs.slagen.north).toBe(8);
    expect(ddsClubs.slagen.east).toBe(5);
    expect(ddsClubs.slagen.west).toBe(5);
  });

  it('2) Controle-deal A: 13-slagen Grand Slam levert exact 13 slagen voor NZ en 0 voor OW in SA, Schoppen en Klaveren', () => {
    const deal = parseDealFromPbn(GRAND_SLAM_PBN);
    const matrix = berekenDoubleDummySlagen(deal);

    for (const denom of ['sans_atout', Kleur.Schoppen, Kleur.Klaveren] as const) {
      expect(matrix.slagen.north[denom]).toBe(13);
      expect(matrix.slagen.south[denom]).toBe(13);
      expect(matrix.slagen.east[denom]).toBe(0);
      expect(matrix.slagen.west[denom]).toBe(0);
    }
    expect(matrix.slagen.north[Kleur.Harten]).toBe(12);
    expect(matrix.slagen.south[Kleur.Harten]).toBe(12);
  });

  it('3) Controle-deal B: 0-slagen verdeling levert exact 0 slagen voor NZ en 13 voor OW in SA, Schoppen en Klaveren', () => {
    const deal = parseDealFromPbn(ZERO_NS_PBN);
    const matrix = berekenDoubleDummySlagen(deal);

    for (const denom of ['sans_atout', Kleur.Schoppen, Kleur.Klaveren] as const) {
      expect(matrix.slagen.north[denom]).toBe(0);
      expect(matrix.slagen.south[denom]).toBe(0);
      expect(matrix.slagen.east[denom]).toBe(13);
      expect(matrix.slagen.west[denom]).toBe(13);
    }
  });

  it('4) Controle-deal C: Symmetrische SA-deal levert exact 9 slagen voor NZ en 3 voor OW in SA', () => {
    const deal = parseDealFromPbn(SYMMETRIC_NT_PBN);
    const ddsNt = berekenDDSSync(deal, 'sans_atout');

    expect(ddsNt.slagen.north).toBe(9);
    expect(ddsNt.slagen.south).toBe(9);
    expect(ddsNt.slagen.east).toBe(3);
    expect(ddsNt.slagen.west).toBe(3);
  });

  it('5) Controle-deal D: Troefdeal met onvermijdelijke troefverliezer (♠V743 bij West achter ♠AB9/10852) levert exact 9 slagen in Schoppen', () => {
    const deal = parseDealFromPbn(TRUMP_LOSER_PBN);
    const ddsSpades = berekenDDSSync(deal, Kleur.Schoppen);

    expect(ddsSpades.slagen.north).toBe(9);
    expect(ddsSpades.slagen.south).toBe(9);
    expect(ddsSpades.slagen.east).toBe(4);
    expect(ddsSpades.slagen.west).toBe(4);
  });

  it('6) Symmetrie- en rotatiecheck: 90-graden rotatie van deal roteert slagenmatrix exact en N+O in dezelfde verdeling blijft consistent', () => {
    const orig = parseDealFromPbn(REFERENTIE_PBN);
    const geroteerd = roteerDeal90Graden(orig);

    const mOrig = berekenDoubleDummySlagen(orig);
    const mRot = berekenDoubleDummySlagen(geroteerd);

    const denoms: Denominatie[] = [
      Kleur.Schoppen,
      Kleur.Harten,
      Kleur.Ruiten,
      Kleur.Klaveren,
      'sans_atout',
    ];

    for (const d of denoms) {
      expect(mRot.slagen.east[d]).toBe(mOrig.slagen.north[d]);
      expect(mRot.slagen.south[d]).toBe(mOrig.slagen.east[d]);
      expect(mRot.slagen.west[d]).toBe(mOrig.slagen.south[d]);
      expect(mRot.slagen.north[d]).toBe(mOrig.slagen.west[d]);

      // In het referentiespel wint de uitkomende partij altijd de complementaire slagen (N + O <= 13 bij O/W-dominantie of exact 13 in SA/C)
      expect(mOrig.slagen.north[d] + mOrig.slagen.east[d]).toBeLessThanOrEqual(13);
    }
    expect(mOrig.slagen.north['sans_atout'] + mOrig.slagen.east['sans_atout']).toBe(13);
    expect(mOrig.slagen.north[Kleur.Klaveren] + mOrig.slagen.east[Kleur.Klaveren]).toBe(13);
  });
});
