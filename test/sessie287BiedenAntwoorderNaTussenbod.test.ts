import { describe, expect, it } from 'vitest';
import { bepaalBiedContext, bepaalBieding } from '../src/engine/biddingEngine';
import { parseHandNaarKaarten } from '../src/engine/pbn';
import { BodType, Kleur as BiedKleur, type BiedCall } from '../src/types/bidding';

const ALLE_STANDAARD_SYSTEMEN = [
  'nbb-biedermeijer-groen',
  'nbb-biedermeijer-blauw',
  'standaard-vijfkaart-hoog',
  'nbb-standaard-hoog-clubspelers',
  'acol-standaard',
] as const;

/**
 * Exacte PBN-deal uit test/ai-regressie/bieden/001-robot-o-biedt-pas-als-antwoorder-met-10-hcp-na-tussenbod.pbn:
 * [Dealer "W"] [Vulnerable "All"]
 * [Deal "N:AK97.AK632.T97.4 64.QT9.AKJ53.652 Q32.J874.642.T93 JT85.5.Q8.AKQJ87"]
 */
const PBN001_OOST_HAND = parseHandNaarKaarten('64.QT9.AKJ53.652'); // 11 HCP, ♥V109 stopper, 5-kaart ♦AHB53

const PBN001_VEILING: BiedCall[] = [
  {
    callType: 'bid',
    bieder: 'west',
    bod: { bieder: 'west', kleur: 'clubs', niveau: 1 },
  },
  {
    callType: 'bid',
    bieder: 'north',
    bod: { bieder: 'north', kleur: 'hearts', niveau: 1 },
  },
];

describe('Sessie 287 (Alpha 0.287) — Antwoorder biedt door met 10+ HCP na tussenbod (PBN 001)', () => {
  it('1. Reproductie PBN 001: na 1♣ – (1♥) past Oost (11 HCP: ♠64 ♥QT9 ♦AKJ53 ♣652) NOOIT maar biedt 2♦ of 1SA in alle standaardsystemen', () => {
    const ctx = bepaalBiedContext(PBN001_VEILING, {
      speler: 'east',
      dealer: 'west',
      kwetsbaarheid: 'All',
    });

    for (const systeemId of ALLE_STANDAARD_SYSTEMEN) {
      const res = bepaalBieding(PBN001_OOST_HAND, ctx, systeemId);

      expect(res.bod.type, `Systeem ${systeemId} mag niet passen`).toBe(BodType.Bod);
      const is2Ruiten = res.bod.niveau === 2 && res.bod.kleur === BiedKleur.Ruiten;
      const is1Sa =
        res.bod.niveau === 1 &&
        (res.bod.kleur === BiedKleur.SansAtout || Boolean(res.bod.isSansAtout));

      expect(
        is2Ruiten || is1Sa,
        `Systeem ${systeemId} koos ${res.bod.niveau}${res.bod.kleur} i.p.v. 2♦ of 1SA`
      ).toBe(true);
    }
  });

  it('2. Competitief 1SA na 1♣ – (1♥): met 8–10 HCP en ♥-dekking zonder 4♠ of 5-kaart biedt antwoorder 1SA', () => {
    const hand9HcpMetStopper = parseHandNaarKaarten('964.KT8.K742.Q83'); // 9 HCP, ♥KT8 stopper, geen 4♠
    const ctx = bepaalBiedContext(PBN001_VEILING, {
      speler: 'east',
      dealer: 'west',
      kwetsbaarheid: 'None',
    });

    for (const systeemId of ALLE_STANDAARD_SYSTEMEN) {
      const res = bepaalBieding(hand9HcpMetStopper, ctx, systeemId);
      expect(res.bod.type, `Systeem ${systeemId} moet 1SA bieden`).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(1);
      expect(res.bod.kleur).toBe(BiedKleur.SansAtout);
    }
  });

  it('3. Competitieve 2-niveau nieuwe kleur (10+ HCP, 5+ kaart) werkt ook op 1♦ – (1♥) → 2♣, 1♣ – (1♠) → 2♦ en 1♥ – (1♠) → 2♦', () => {
    const veiling1D1H: BiedCall[] = [
      { callType: 'bid', bieder: 'west', bod: { bieder: 'west', kleur: 'diamonds', niveau: 1 } },
      { callType: 'bid', bieder: 'north', bod: { bieder: 'north', kleur: 'hearts', niveau: 1 } },
    ];
    const hand5Klaveren11Hcp = parseHandNaarKaarten('64.T92.K62.AKJ53');
    const res1D1H = bepaalBieding(
      hand5Klaveren11Hcp,
      bepaalBiedContext(veiling1D1H, { speler: 'east', dealer: 'west' }),
      'standaard-vijfkaart-hoog'
    );
    expect(res1D1H.bod.type).toBe(BodType.Bod);
    expect(res1D1H.bod.niveau).toBe(2);
    expect(res1D1H.bod.kleur).toBe(BiedKleur.Klaveren);

    const veiling1C1S: BiedCall[] = [
      { callType: 'bid', bieder: 'west', bod: { bieder: 'west', kleur: 'clubs', niveau: 1 } },
      { callType: 'bid', bieder: 'north', bod: { bieder: 'north', kleur: 'spades', niveau: 1 } },
    ];
    const hand5Ruiten12Hcp = parseHandNaarKaarten('64.Q82.AKJ53.K62');
    const res1C1S = bepaalBieding(
      hand5Ruiten12Hcp,
      bepaalBiedContext(veiling1C1S, { speler: 'east', dealer: 'west' }),
      'standaard-vijfkaart-hoog'
    );
    expect(res1C1S.bod.type).toBe(BodType.Bod);
    expect(res1C1S.bod.niveau).toBe(2);
    expect(res1C1S.bod.kleur).toBe(BiedKleur.Ruiten);

    const veiling1H1S: BiedCall[] = [
      { callType: 'bid', bieder: 'west', bod: { bieder: 'west', kleur: 'hearts', niveau: 1 } },
      { callType: 'bid', bieder: 'north', bod: { bieder: 'north', kleur: 'spades', niveau: 1 } },
    ];
    const hand5Ruiten11Hcp = parseHandNaarKaarten('64.92.AKJ53.K652');
    const res1H1S = bepaalBieding(
      hand5Ruiten11Hcp,
      bepaalBiedContext(veiling1H1S, { speler: 'east', dealer: 'west' }),
      'standaard-vijfkaart-hoog'
    );
    expect(res1H1S.bod.type).toBe(BodType.Bod);
    expect(res1H1S.bod.niveau).toBe(2);
    expect(res1H1S.bod.kleur).toBe(BiedKleur.Ruiten);
  });

  it('4. Competitieve 2SA (11–12 HCP) en 3SA (13+ HCP) met stopper in de volgbodkleur zonder 4-kaart hoge kleur of 5-kaart nieuwe kleur', () => {
    const ctx = bepaalBiedContext(PBN001_VEILING, {
      speler: 'east',
      dealer: 'west',
      kwetsbaarheid: 'None',
    });

    const hand2SA = parseHandNaarKaarten('K64.QT9.KJ53.Q82'); // 11 HCP, ♥QT9 stopper
    const res2SA = bepaalBieding(hand2SA, ctx, 'standaard-vijfkaart-hoog');
    expect(res2SA.bod.type).toBe(BodType.Bod);
    expect(res2SA.bod.niveau).toBe(2);
    expect(res2SA.bod.kleur).toBe(BiedKleur.SansAtout);

    const hand3SA = parseHandNaarKaarten('A64.KQ9.KJ53.Q82'); // 15 HCP, ♥KQ9 stopper
    const res3SA = bepaalBieding(hand3SA, ctx, 'standaard-vijfkaart-hoog');
    expect(res3SA.bod.type).toBe(BodType.Bod);
    expect(res3SA.bod.niveau).toBe(3);
    expect(res3SA.bod.kleur).toBe(BiedKleur.SansAtout);
  });

  it('5. Guardrails: zwakke hand (4 HCP) en hand zonder ♥-dekking (9 HCP) passen na 1♣ – (1♥); 4-kaart ♠ geeft voorrang aan Negatief Doublet X', () => {
    const ctx = bepaalBiedContext(PBN001_VEILING, {
      speler: 'east',
      dealer: 'west',
      kwetsbaarheid: 'None',
    });

    const zwakkeHand = parseHandNaarKaarten('842.753.J642.T93'); // 1 HCP -> Pas
    const resZwak = bepaalBieding(zwakkeHand, ctx, 'standaard-vijfkaart-hoog');
    expect(resZwak.bod.type).toBe(BodType.Pas);

    const zonderStopper9Hcp = parseHandNaarKaarten('964.753.KQ42.Q83'); // 9 HCP, ♥753 -> geen 1SA
    const resZonderStopper = bepaalBieding(zonderStopper9Hcp, ctx, 'standaard-vijfkaart-hoog');
    expect(resZonderStopper.bod.type).toBe(BodType.Pas);

    const handMet4Schoppen = parseHandNaarKaarten('QJ64.T9.KQ53.852'); // 10 HCP, 4♠ -> Negatief Doublet X
    const resDoublet = bepaalBieding(handMet4Schoppen, ctx, 'standaard-vijfkaart-hoog');
    expect(resDoublet.bod.type).toBe(BodType.Double);
  });
});
