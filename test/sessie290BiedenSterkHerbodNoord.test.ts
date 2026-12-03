import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { bepaalBiedContext, bepaalBieding } from '../src/engine/biddingEngine';
import type { BiedSysteemProfiel } from '../src/engine/biddingSchema';
import { parseHandNaarKaarten } from '../src/engine/pbn';
import { BodType, Kleur as BiedKleur, type BiedCall } from '../src/types/bidding';

const ALLE_STANDAARD_SYSTEMEN = [
  'nbb-biedermeijer-groen',
  'nbb-biedermeijer-blauw',
  'standaard-vijfkaart-hoog',
  'nbb-standaard-hoog-clubspelers',
  'acol-standaard',
] as const;

const BTV_PROFIEL = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, '../examples/bridge-tv/bridge-tv.json'), 'utf8')
) as BiedSysteemProfiel;

/**
 * Exacte PBN-deal uit test/ai-regressie/bieden/004-n-robot-moet-sterke-hand-herbieden.pbn:
 * [Dealer "S"] [Vulnerable "All"]
 * [Deal "N:KQ62.AK963.KQ.97 A7543.T.T65.AT52 JT.J7542.AJ983.3 98.Q8.742.KQJ864"]
 * [Auction "S"] Pass Pass 1H 1S / 2H Pass ?
 */
const PBN004_NOORD_HAND = parseHandNaarKaarten('KQ62.AK963.KQ.97'); // 17 HCP, 5-4-2-2, Zar 34

const PBN004_VEILING: BiedCall[] = [
  { callType: 'pass', bieder: 'south' },
  { callType: 'pass', bieder: 'west' },
  {
    callType: 'bid',
    bieder: 'north',
    bod: { bieder: 'north', kleur: 'hearts', niveau: 1 },
  },
  {
    callType: 'bid',
    bieder: 'east',
    bod: { bieder: 'east', kleur: 'spades', niveau: 1 },
  },
  {
    callType: 'bid',
    bieder: 'south',
    bod: { bieder: 'south', kleur: 'hearts', niveau: 2 },
  },
  { callType: 'pass', bieder: 'west' },
];

describe('Sessie 290 (Alpha 0.290) — Sterk herbod van opener (Noord) met 17 HCP na volgbod (PBN 004)', () => {
  it('1. Reproductie PBN 004: na Pas – Pas – 1♥ – (1♠) – 2♥ – Pas biedt Noord (17 HCP: ♠KV62 ♥AH963 ♦HV ♣97) 3♥ in alle standaardsystemen en Bridge TV (geen Pas / 2♥)', () => {
    const ctx = bepaalBiedContext(PBN004_VEILING, {
      speler: 'north',
      dealer: 'south',
      kwetsbaarheid: 'All',
    });

    for (const systeemId of ALLE_STANDAARD_SYSTEMEN) {
      const res = bepaalBieding(PBN004_NOORD_HAND, ctx, systeemId);

      expect(res.bod.type, `Systeem ${systeemId} mag niet passen met 17 HCP`).toBe(BodType.Bod);
      expect(res.bod.niveau, `Systeem ${systeemId} moet 3♥ bieden`).toBe(3);
      expect(res.bod.kleur).toBe(BiedKleur.Harten);
      expect(res.analyse?.herkomst.regelId).toBe('rebid-opener-invite-3h-na-2h');
    }

    const resBtv = bepaalBieding(PBN004_NOORD_HAND, ctx, BTV_PROFIEL);
    expect(resBtv.bod.type, 'Bridge TV mag niet passen met 17 HCP').toBe(BodType.Bod);
    expect(resBtv.bod.niveau).toBe(3);
    expect(resBtv.bod.kleur).toBe(BiedKleur.Harten);
  });

  it('2. Sterke opener-herbiedingen na competitieve steun werken ook voor 18+ HCP (4♥), 16–17 HCP 6+♥ kortheid (4♥) en 1♠ – (2♥) – 2♠ → 3♠ / 4♠', () => {
    const ctx1H = bepaalBiedContext(PBN004_VEILING, {
      speler: 'north',
      dealer: 'south',
      kwetsbaarheid: 'None',
    });

    const hand19Hcp = parseHandNaarKaarten('AQ62.AKQ63.KQ.97'); // 19 HCP -> 4♥
    const res4H = bepaalBieding(hand19Hcp, ctx1H, 'standaard-vijfkaart-hoog');
    expect(res4H.bod.type).toBe(BodType.Bod);
    expect(res4H.bod.niveau).toBe(4);
    expect(res4H.bod.kleur).toBe(BiedKleur.Harten);
    expect(res4H.analyse?.herkomst.regelId).toBe('rebid-opener-trial-manche-4h');

    const hand16Hcp6HKort = parseHandNaarKaarten('KQ6.AK9632.KQ2.7'); // 16 HCP, 6♥, singleton ♣ -> 4♥
    const res4HKort = bepaalBieding(hand16Hcp6HKort, ctx1H, 'standaard-vijfkaart-hoog');
    expect(res4HKort.bod.type).toBe(BodType.Bod);
    expect(res4HKort.bod.niveau).toBe(4);
    expect(res4HKort.bod.kleur).toBe(BiedKleur.Harten);
    expect(res4HKort.analyse?.herkomst.regelId).toBe('rebid-opener-1h-2h-4h-kort');

    const veiling1S2H2S: BiedCall[] = [
      { callType: 'bid', bieder: 'north', bod: { bieder: 'north', kleur: 'spades', niveau: 1 } },
      { callType: 'bid', bieder: 'east', bod: { bieder: 'east', kleur: 'hearts', niveau: 2 } },
      { callType: 'bid', bieder: 'south', bod: { bieder: 'south', kleur: 'spades', niveau: 2 } },
      { callType: 'pass', bieder: 'west' },
    ];
    const ctx1S = bepaalBiedContext(veiling1S2H2S, { speler: 'north', dealer: 'north' });
    const hand17HcpSpades = parseHandNaarKaarten('AK963.KQ62.KQ.97'); // 17 HCP -> 3♠
    const res3S = bepaalBieding(hand17HcpSpades, ctx1S, 'standaard-vijfkaart-hoog');
    expect(res3S.bod.type).toBe(BodType.Bod);
    expect(res3S.bod.niveau).toBe(3);
    expect(res3S.bod.kleur).toBe(BiedKleur.Schoppen);
    expect(res3S.analyse?.herkomst.regelId).toBe('rebid-opener-invite-3s-na-2s');
  });

  it('3. Responder-vervolg na competitieve 3♥/3♠-invite: 8–9 HCP accepteert naar 4♥/4♠, 6–7 HCP past', () => {
    const veilingNa3H: BiedCall[] = [
      ...PBN004_VEILING,
      { callType: 'bid', bieder: 'north', bod: { bieder: 'north', kleur: 'hearts', niveau: 3 } },
      { callType: 'pass', bieder: 'east' },
    ];
    const ctxZuid = bepaalBiedContext(veilingNa3H, {
      speler: 'south',
      dealer: 'south',
      kwetsbaarheid: 'All',
    });

    const handMaxSteun9Hcp = parseHandNaarKaarten('85.QJ74.A983.J64'); // 9 HCP -> 4♥
    const resAccept = bepaalBieding(handMaxSteun9Hcp, ctxZuid, 'standaard-vijfkaart-hoog');
    expect(resAccept.bod.type).toBe(BodType.Bod);
    expect(resAccept.bod.niveau).toBe(4);
    expect(resAccept.bod.kleur).toBe(BiedKleur.Harten);
    expect(resAccept.analyse?.herkomst.regelId).toBe('rebid-responder-accept-3h-4h');

    const handMinSteun6Hcp = parseHandNaarKaarten('85.Q742.K983.764'); // 6 HCP -> Pas
    const resMin = bepaalBieding(handMinSteun6Hcp, ctxZuid, 'standaard-vijfkaart-hoog');
    expect(resMin.bod.type).toBe(BodType.Pas);
    expect(resMin.analyse?.herkomst.regelId).toBe('rebid-responder-pas-3h-min');
  });

  it('4. Guardrail: minimale 1♥-opening (12–13 HCP) na 1♥ – (1♠) – 2♥ – Pas past en biedt géén 3♥', () => {
    const minimaleHand13Hcp = parseHandNaarKaarten('Q642.AK963.K7.97'); // 13 HCP, 5-4-2-2
    const ctx = bepaalBiedContext(PBN004_VEILING, {
      speler: 'north',
      dealer: 'south',
      kwetsbaarheid: 'All',
    });

    for (const systeemId of ALLE_STANDAARD_SYSTEMEN) {
      const res = bepaalBieding(minimaleHand13Hcp, ctx, systeemId);
      expect(res.bod.type, `Systeem ${systeemId} moet passen met minimale 13 HCP`).toBe(
        BodType.Pas
      );
    }
  });
});
