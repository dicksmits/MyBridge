import { describe, expect, it } from 'vitest';
import { bepaalBiedContext, bepaalBieding } from '../src/engine/biddingEngine';
import { createBiddingTrace } from '../src/engine/bridge/tracing';
import { resolveBiddingRuleAndFamilyInfo } from '../src/engine/bridge/biddingRuleCatalog';
import { parseHandNaarKaarten } from '../src/engine/pbn';
import { BodType, Kleur as BiedKleur, type BiedCall } from '../src/types/bidding';
import { Kleur, Rang, type Hand, type Kaart } from '../src/types/cards';

function k(kleur: Kleur, rang: Rang): Kaart {
  return { kleur, rang };
}

/**
 * Exacte PBN-deal uit docs/backlog/BUGS.md (2026-11-22):
 * [Dealer "N"] [Vulnerable "None"]
 * [Deal "N:987.52.AKQ6.8652 2.AJT7643.84.AQ3 AKQT.KQ9.2.JT974 J6543.8.JT9753.K"]
 */
const NOORD_BUG_HAND: Hand = parseHandNaarKaarten('987.52.AKQ6.8652');

const VEILING_NA_ZUID_DOUBLET: BiedCall[] = [
  { callType: 'pass', bieder: 'north' },
  {
    callType: 'bid',
    bieder: 'east',
    bod: { bieder: 'east', kleur: 'hearts', niveau: 1 },
  },
  { callType: 'double', bieder: 'south' },
  { callType: 'pass', bieder: 'west' },
];

describe('Sessie 218 — Robotpartner (Advancer) reageert altijd op Informatiedoublet (ook als Passed Hand)', () => {
  it('1. Reproductie BUGS.md (2026-11-22): Noord (9 HCP, ♠987 ♥52 ♦AKV6 ♣8652, passed hand) past NIET op Zuid zijn informatiedoublet maar biedt 2♦ in alle biedsystemen', () => {
    const ctx = bepaalBiedContext(VEILING_NA_ZUID_DOUBLET, {
      speler: 'north',
      dealer: 'north',
      kwetsbaarheid: 'None',
    });

    const systemen = [
      'nbb-biedermeijer-groen',
      'nbb-biedermeijer-blauw',
      'standaard-vijfkaart-hoog',
      'nbb-standaard-hoog-clubspelers',
      'acol-standaard',
    ] as const;

    for (const systeemId of systemen) {
      const res = bepaalBieding(NOORD_BUG_HAND, ctx, systeemId);

      expect(res.bod.type, `Systeem ${systeemId} mag niet passen`).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(2);
      expect(res.bod.kleur).toBe(BiedKleur.Ruiten);
      expect(res.analyse.herkomst.regelId).toBe('info-double-antwoord-2d');
      expect(res.analyse.herkomst.familieId).toBe('informatiedoublet');

      const trace = createBiddingTrace(NOORD_BUG_HAND, ctx, res.bod, undefined, systeemId);
      expect(trace.selectedBid.triggeringRuleId).toBe('info-double-antwoord-2d');
      expect(trace.selectedBid.bid).toBe('2♦');
    }
  });

  it('2. Advancer met 0-7 HCP of 8-10 HCP (passed of unpassed hand) en 4-kaart lage kleur biedt 2♣ of 2♦ na 1♥ - X - Pas', () => {
    // 5 HCP met 4-kaart klaveren en 3-kaart ruiten -> 2♣
    const hand4Klaveren5Hcp: Hand = [
      k(Kleur.Schoppen, Rang.Negen),
      k(Kleur.Schoppen, Rang.Acht),
      k(Kleur.Schoppen, Rang.Zeven),
      k(Kleur.Harten, Rang.Zes),
      k(Kleur.Harten, Rang.Vijf),
      k(Kleur.Harten, Rang.Twee),
      k(Kleur.Ruiten, Rang.Vrouw),
      k(Kleur.Ruiten, Rang.Acht),
      k(Kleur.Ruiten, Rang.Vier),
      k(Kleur.Klaveren, Rang.Heer),
      k(Kleur.Klaveren, Rang.Negen),
      k(Kleur.Klaveren, Rang.Zes),
      k(Kleur.Klaveren, Rang.Twee),
    ];

    const veilingOngepast: BiedCall[] = [
      {
        callType: 'bid',
        bieder: 'east',
        bod: { bieder: 'east', kleur: 'hearts', niveau: 1 },
      },
      { callType: 'double', bieder: 'south' },
      { callType: 'pass', bieder: 'west' },
    ];
    const ctxOngepast = bepaalBiedContext(veilingOngepast, { speler: 'north' });

    const resKlaveren = bepaalBieding(hand4Klaveren5Hcp, ctxOngepast, 'nbb-biedermeijer-groen');
    expect(resKlaveren.bod.type).toBe(BodType.Bod);
    expect(resKlaveren.bod.niveau).toBe(2);
    expect(resKlaveren.bod.kleur).toBe(BiedKleur.Klaveren);
    expect(resKlaveren.analyse.herkomst.regelId).toBe('info-double-antwoord-2c');

    // 4-4 in de lage kleuren waarbij klaveren sterker is (♣AH84 ♦9652, 7 HCP) -> 2♣
    const hand44MinorsKlaverenSterker: Hand = parseHandNaarKaarten('987.52.9652.AK84');
    const ctxGepast = bepaalBiedContext(VEILING_NA_ZUID_DOUBLET, { speler: 'north' });

    const resKlaverenSterker = bepaalBieding(
      hand44MinorsKlaverenSterker,
      ctxGepast,
      'nbb-biedermeijer-groen',
    );
    expect(resKlaverenSterker.bod.type).toBe(BodType.Bod);
    expect(resKlaverenSterker.bod.niveau).toBe(2);
    expect(resKlaverenSterker.bod.kleur).toBe(BiedKleur.Klaveren);
    expect(resKlaverenSterker.analyse.herkomst.regelId).toBe('info-double-antwoord-2c');
  });

  it('3. Sluitende advancer-fallbackregel: zonder 4-kaart ongeboden kleur en zonder SA-stopper kiest advancer een 3-kaart kleur op het laagste niveau (nooit fallback-Pas)', () => {
    // Advancer heeft 4 kleine harten (vijandelijke kleur zonder stopper) en 3-3-3 in ♠/♦/♣ (5 HCP)
    // ♠H84 ♥9742 ♦V83 ♣852 na 1♥ - X - Pas -> moet 1♠ bieden als gedwongen 3-kaart kleur
    const hand4333ZonderStopper: Hand = parseHandNaarKaarten('K84.9742.Q83.852');
    const ctxNa1H = bepaalBiedContext(VEILING_NA_ZUID_DOUBLET, { speler: 'north' });

    const resNa1H = bepaalBieding(hand4333ZonderStopper, ctxNa1H, 'nbb-biedermeijer-groen');
    expect(resNa1H.bod.type).toBe(BodType.Bod);
    expect(resNa1H.bod.niveau).toBe(1);
    expect(resNa1H.bod.kleur).toBe(BiedKleur.Schoppen);
    expect(resNa1H.analyse.herkomst.regelId).toBe('info-double-antwoord-fallback-1s');

    // En na 1♠ - X - Pas met 4 kleine schoppen en 3-3-3 in ♥/♦/♣ (4 HCP: ♠9742 ♥V84 ♦B83 ♣852) -> 2♣ (of 2♥) maar nooit Pas
    const hand4Schoppen333: Hand = parseHandNaarKaarten('9742.Q84.J83.852');
    const veilingNa1S: BiedCall[] = [
      { callType: 'pass', bieder: 'north' },
      {
        callType: 'bid',
        bieder: 'east',
        bod: { bieder: 'east', kleur: 'spades', niveau: 1 },
      },
      { callType: 'double', bieder: 'south' },
      { callType: 'pass', bieder: 'west' },
    ];
    const ctxNa1S = bepaalBiedContext(veilingNa1S, { speler: 'north' });
    const resNa1S = bepaalBieding(hand4Schoppen333, ctxNa1S, 'nbb-biedermeijer-groen');
    expect(resNa1S.bod.type).toBe(BodType.Bod);
  });

  it('4. Echte strafpas alleen bij 10+ HCP en sterke 5+ kaart met 2+ honneurs in de vijandelijke troefkleur', () => {
    // ♠84 ♥AHB94 ♦H83 ♣852 (11 HCP, 5-kaart ♥ met 3 honneurs) na 1♥ - X - Pas -> Strafpas
    const handStrafPas1H: Hand = parseHandNaarKaarten('84.AKJ94.K83.852');
    const ctx = bepaalBiedContext(VEILING_NA_ZUID_DOUBLET, { speler: 'north' });

    const res = bepaalBieding(handStrafPas1H, ctx, 'nbb-biedermeijer-groen');
    expect(res.bod.type).toBe(BodType.Pas);
    expect(res.analyse.herkomst.regelId).toBe('info-double-antwoord-straf-pas-1h');
  });

  it('5. Grondregel B16: Nieuwe en bijgewerkte advancer-biedregels zijn volledig meertalig (NL / EN / FR) in de Biedinspector-catalogus', () => {
    const ctx = bepaalBiedContext(VEILING_NA_ZUID_DOUBLET, { speler: 'north' });
    const res = bepaalBieding(NOORD_BUG_HAND, ctx, 'nbb-biedermeijer-groen');
    const trace = createBiddingTrace(
      NOORD_BUG_HAND,
      ctx,
      res.bod,
      undefined,
      'nbb-biedermeijer-groen',
    );

    const ruleId = trace.selectedBid.triggeringRuleId;
    expect(ruleId).toBe('info-double-antwoord-2d');

    const nlInfo = resolveBiddingRuleAndFamilyInfo(ruleId, undefined, 'nl');
    const enInfo = resolveBiddingRuleAndFamilyInfo(ruleId, undefined, 'en');
    const frInfo = resolveBiddingRuleAndFamilyInfo(ruleId, undefined, 'fr');

    expect(nlInfo).not.toBeNull();
    expect(enInfo).not.toBeNull();
    expect(frInfo).not.toBeNull();

    expect(nlInfo!.ruleName).toContain('2♦');
    expect(enInfo!.ruleName).toContain('2♦');
    expect(frInfo!.ruleName).toContain('2♦');

    expect(nlInfo!.description).not.toBe(enInfo!.description);
    expect(enInfo!.description).not.toBe(frInfo!.description);
    expect(enInfo!.description.toLowerCase()).toContain('takeout double');
    expect(frInfo!.description.toLowerCase()).toContain('contre');
  });
});
