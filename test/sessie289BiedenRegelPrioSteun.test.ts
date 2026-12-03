import { describe, expect, it } from 'vitest';
import { bepaalBiedContext, bepaalBieding } from '../src/engine/biddingEngine';
import { createBiddingTrace } from '../src/engine/bridge/tracing';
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
 * Exacte PBN-deal uit test/ai-regressie/bieden/003-verkeerde-biedmotor-regel-prio.pbn:
 * [Dealer "W"] [Vulnerable "None"]
 * [Deal "N:Q8.853.AQ653.KT4 T754.QT9.K8.J765 A32.64.942.AQ983 KJ96.AKJ72.JT7.2"]
 */
const PBN003_OOST_HAND = parseHandNaarKaarten('T754.QT9.K8.J765'); // 6 HCP, 3-kaart ♥, 4-kaart ♠

const PBN003_VEILING: BiedCall[] = [
  {
    callType: 'bid',
    bieder: 'west',
    bod: { bieder: 'west', kleur: 'hearts', niveau: 1 },
  },
  {
    callType: 'bid',
    bieder: 'north',
    bod: { bieder: 'north', kleur: 'diamonds', niveau: 2 },
  },
];

describe('Sessie 289 (Alpha 0.289) — Regelprioriteit & rol-guardrail: partnersteun vóór volgbod (PBN 003)', () => {
  it('1. Reproductie PBN 003: na 1♥ – (2♦) biedt Oost (♠10754 ♥VT9 ♦H8 ♣B765, 6 HCP) 2♥ via partnersteun en NOOIT via een volgbod-regel of NBB_GROEN_3_VOLGBOD', () => {
    const ctx = bepaalBiedContext(PBN003_VEILING, {
      speler: 'east',
      dealer: 'west',
      kwetsbaarheid: 'None',
    });

    for (const systeemId of ALLE_STANDAARD_SYSTEMEN) {
      const res = bepaalBieding(PBN003_OOST_HAND, ctx, systeemId);

      expect(res.bod.type, `Systeem ${systeemId} moet 2♥ bieden`).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(2);
      expect(res.bod.kleur).toBe(BiedKleur.Harten);

      expect(res.analyse?.herkomst.regelId, `Systeem ${systeemId} herkomst`).toBe(
        'competitief-steun-2h-na-tussenbod'
      );
      expect(res.analyse?.herkomst.familieId, `Systeem ${systeemId} familieId`).toBe(
        'herbiedingen'
      );
      expect(res.analyse?.herkomst.familieId).not.toBe('volgbieden');

      const trace = createBiddingTrace(
        PBN003_OOST_HAND,
        ctx,
        res.bod,
        { dealer: 'west', kwetsbaarheid: { wij: false, zij: false } },
        systeemId
      );

      expect(
        trace.selectedBid.triggeringRuleId,
        `Systeem ${systeemId} trace ruleId mag geen volgbod zijn`
      ).toBe('competitief-steun-2h-na-tussenbod');
      expect(trace.selectedBid.humanExplanation).not.toMatch(/volgbod/i);
      expect(trace.selectedBid.humanExplanation).not.toMatch(/regel van twee en drie/i);
      const volgbodConsidered = trace.consideredRules.find(
        (r) => r.ruleId === 'NBB_GROEN_3_VOLGBOD'
      );
      expect(volgbodConsidered?.matched).not.toBe(true);
    }
  });

  it('2. Competitieve hoge-kleursteun (2♠ / 2♥) heeft voorrang op negatief doublet bij 3+ fit en geeft partnersteun-trace', () => {
    const veiling1S2H: BiedCall[] = [
      { callType: 'bid', bieder: 'west', bod: { bieder: 'west', kleur: 'spades', niveau: 1 } },
      { callType: 'bid', bieder: 'north', bod: { bieder: 'north', kleur: 'hearts', niveau: 2 } },
    ];
    const handSteun2S = parseHandNaarKaarten('QT9.854.K87.J765'); // 6 HCP, 3♠
    const ctx1S2H = bepaalBiedContext(veiling1S2H, { speler: 'east', dealer: 'west' });
    const res2S = bepaalBieding(handSteun2S, ctx1S2H, 'nbb-biedermeijer-groen');
    expect(res2S.bod.type).toBe(BodType.Bod);
    expect(res2S.bod.niveau).toBe(2);
    expect(res2S.bod.kleur).toBe(BiedKleur.Schoppen);
    expect(res2S.analyse?.herkomst.regelId).toBe('competitief-steun-2s-na-tussenbod');
    expect(res2S.analyse?.herkomst.familieId).toBe('herbiedingen');

    const trace2S = createBiddingTrace(
      handSteun2S,
      ctx1S2H,
      res2S.bod,
      { dealer: 'west' },
      'nbb-biedermeijer-groen'
    );
    expect(trace2S.selectedBid.triggeringRuleId).toBe('competitief-steun-2s-na-tussenbod');
    expect(trace2S.selectedBid.triggeringRuleId).not.toBe('NBB_GROEN_3_VOLGBOD');

    // Met 9 HCP, 3-kaart ♥ én 4-kaart ♠ na 1♥ – (2♦) kiest antwoorder voor directe ♥-steun (2♥) i.p.v. Negatief Doublet
    const handFitEn4S = parseHandNaarKaarten('KJ84.QT9.74.Q765'); // 9 HCP, 3♥, 4♠
    const ctx1H2D = bepaalBiedContext(PBN003_VEILING, { speler: 'east', dealer: 'west' });
    const resFit = bepaalBieding(handFitEn4S, ctx1H2D, 'standaard-vijfkaart-hoog');
    expect(resFit.bod.type).toBe(BodType.Bod);
    expect(resFit.bod.niveau).toBe(2);
    expect(resFit.bod.kleur).toBe(BiedKleur.Harten);
    expect(resFit.analyse?.herkomst.regelId).toBe('competitief-steun-2h-na-tussenbod');
  });

  it('3. Competitieve lage-kleurensteun (2♦ en 2♣ na tussenbod met 6–10 HCP, 4+ steun en zonder 4-kaart hoog)', () => {
    const veiling1D1S: BiedCall[] = [
      { callType: 'bid', bieder: 'west', bod: { bieder: 'west', kleur: 'diamonds', niveau: 1 } },
      { callType: 'bid', bieder: 'north', bod: { bieder: 'north', kleur: 'spades', niveau: 1 } },
    ];
    const hand4Ruiten7Hcp = parseHandNaarKaarten('T75.J76.QT94.K85'); // 7 HCP, 4♦, geen 4M
    const ctx1D1S = bepaalBiedContext(veiling1D1S, { speler: 'east', dealer: 'west' });

    for (const systeemId of ALLE_STANDAARD_SYSTEMEN) {
      const res1D1S = bepaalBieding(hand4Ruiten7Hcp, ctx1D1S, systeemId);
      expect(res1D1S.bod.type, `Systeem ${systeemId} moet 2♦ bieden na 1♦-(1♠)`).toBe(BodType.Bod);
      expect(res1D1S.bod.niveau).toBe(2);
      expect(res1D1S.bod.kleur).toBe(BiedKleur.Ruiten);
      expect(res1D1S.analyse?.herkomst.familieId).toBe('herbiedingen');

      const trace1D1S = createBiddingTrace(
        hand4Ruiten7Hcp,
        ctx1D1S,
        res1D1S.bod,
        { dealer: 'west' },
        systeemId
      );
      expect(trace1D1S.selectedBid.triggeringRuleId).not.toBe('NBB_GROEN_3_VOLGBOD');
    }

    const veiling1D2C: BiedCall[] = [
      { callType: 'bid', bieder: 'west', bod: { bieder: 'west', kleur: 'diamonds', niveau: 1 } },
      { callType: 'bid', bieder: 'north', bod: { bieder: 'north', kleur: 'clubs', niveau: 2 } },
    ];
    const res1D2C = bepaalBieding(
      hand4Ruiten7Hcp,
      bepaalBiedContext(veiling1D2C, { speler: 'east', dealer: 'west' }),
      'standaard-vijfkaart-hoog'
    );
    expect(res1D2C.bod.type).toBe(BodType.Bod);
    expect(res1D2C.bod.niveau).toBe(2);
    expect(res1D2C.bod.kleur).toBe(BiedKleur.Ruiten);

    const veiling1C1H: BiedCall[] = [
      { callType: 'bid', bieder: 'west', bod: { bieder: 'west', kleur: 'clubs', niveau: 1 } },
      { callType: 'bid', bieder: 'north', bod: { bieder: 'north', kleur: 'hearts', niveau: 1 } },
    ];
    const hand4Klaveren7Hcp = parseHandNaarKaarten('T75.J76.K85.QT94'); // 7 HCP, 4♣, geen 4M
    const res1C1H = bepaalBieding(
      hand4Klaveren7Hcp,
      bepaalBiedContext(veiling1C1H, { speler: 'east', dealer: 'west' }),
      'standaard-vijfkaart-hoog'
    );
    expect(res1C1H.bod.type).toBe(BodType.Bod);
    expect(res1C1H.bod.niveau).toBe(2);
    expect(res1C1H.bod.kleur).toBe(BiedKleur.Klaveren);
    expect(res1C1H.analyse?.herkomst.familieId).toBe('herbiedingen');

    // Guardrail: mét 4-kaart ♠ na 1♣ – (1♥) krijgt Negatief Doublet X voorrang boven 2♣
    const handMet4Schoppen = parseHandNaarKaarten('QJ64.75.K85.KT94'); // 9 HCP, 4♠, 4♣
    const resNegX = bepaalBieding(
      handMet4Schoppen,
      bepaalBiedContext(veiling1C1H, { speler: 'east', dealer: 'west' }),
      'standaard-vijfkaart-hoog'
    );
    expect(resNegX.bod.type).toBe(BodType.Double);
  });

  it('4. Guardrail: echt volgbod na vijandelijke opening blijft wél volgbieden / NBB_GROEN_3_VOLGBOD gebruiken', () => {
    const veilingEchtVolgbod: BiedCall[] = [
      { callType: 'bid', bieder: 'north', bod: { bieder: 'north', kleur: 'spades', niveau: 1 } },
    ];
    const handVolgbod2H = parseHandNaarKaarten('64.AKJ85.QT9.K42'); // 13 HCP, 5♥ met 2+ honneurs
    const ctxVolgbod = bepaalBiedContext(veilingEchtVolgbod, {
      speler: 'east',
      dealer: 'north',
    });

    const res = bepaalBieding(handVolgbod2H, ctxVolgbod, 'nbb-biedermeijer-groen');
    expect(res.bod.type).toBe(BodType.Bod);
    expect(res.bod.niveau).toBe(2);
    expect(res.bod.kleur).toBe(BiedKleur.Harten);
    expect(res.analyse?.herkomst.familieId).toBe('volgbieden');

    const trace = createBiddingTrace(
      handVolgbod2H,
      ctxVolgbod,
      res.bod,
      { dealer: 'north' },
      'nbb-biedermeijer-groen'
    );
    expect(trace.selectedBid.triggeringRuleId).toBe('NBB_GROEN_3_VOLGBOD');
  });
});
