import { describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { bepaalBiedContext, bepaalBieding } from '../src/engine/biddingEngine';
import { parseHandNaarKaarten } from '../src/engine/pbn';
import { UserBiddingSystemStore } from '../src/storage/userBiddingSystemStore';
import { BodType, Kleur as BiedKleur, type BiedCall } from '../src/types/bidding';

const REVERSE_ACTIEVE_SYSTEMEN = [
  'nbb-biedermeijer-blauw',
  'standaard-vijfkaart-hoog',
  'nbb-standaard-hoog-clubspelers',
  'acol-standaard',
] as const;

class InMemoryStorage implements Storage {
  private map = new Map<string, string>();
  get length(): number {
    return this.map.size;
  }
  key(index: number): string | null {
    return Array.from(this.map.keys())[index] ?? null;
  }
  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
  clear(): void {
    this.map.clear();
  }
}

function laadBridgeTvSysteem() {
  const store = new UserBiddingSystemStore(new InMemoryStorage());
  const pad = path.resolve(process.cwd(), 'examples/bridge-tv/bridge-tv.json');
  return store.importeerSysteemUitJson(fs.readFileSync(pad, 'utf8'));
}

/**
 * Exacte PBN-deal uit test/ai-regressie/bieden/002-biedmotor-weigert-reverse-te-bieden.pbn:
 * [Dealer "S"] [Vulnerable "All"]
 * [Deal "N:J52.T63.AK8754.A 863.A2.JT9.QJ874 AKQT.KQ984.Q63.3 974.J75.2.KT9652"]
 */
const PBN002_ZUID_HAND = parseHandNaarKaarten('AKQT.KQ984.Q63.3'); // 16 HCP, 4♠-5♥-3♦-1♣

const PBN002_VEILING: BiedCall[] = [
  { callType: 'bid', bieder: 'south', bod: { bieder: 'south', kleur: 'hearts', niveau: 1 } },
  { callType: 'pass', bieder: 'west' },
  { callType: 'bid', bieder: 'north', bod: { bieder: 'north', kleur: 'diamonds', niveau: 2 } },
  { callType: 'pass', bieder: 'east' },
];

describe('Sessie 288 (Alpha 0.288) — Reverse bieden (2♠ na 1♥ – 2♦) bij 16+ HCP (PBN 002)', () => {
  it('1. Reproductie PBN 002: na 1♥ – Pas – 2♦ – Pas kiest Zuid (16 HCP: ♠AKQT ♥KQ984 ♦Q63 ♣3) reverse 2♠ en nooit 2♥ of 2SA', () => {
    const ctx = bepaalBiedContext(PBN002_VEILING, {
      speler: 'south',
      dealer: 'south',
      kwetsbaarheid: 'All',
    });

    for (const systeemId of REVERSE_ACTIEVE_SYSTEMEN) {
      const res = bepaalBieding(PBN002_ZUID_HAND, ctx, systeemId);
      expect(res.bod.type, `Systeem ${systeemId} moet een bod doen`).toBe(BodType.Bod);
      expect(res.bod.niveau, `Systeem ${systeemId} moet 2♠ bieden i.p.v. ${res.bod.niveau}${res.bod.kleur}`).toBe(2);
      expect(res.bod.kleur, `Systeem ${systeemId} moet 2♠ bieden i.p.v. ${res.bod.niveau}${res.bod.kleur}`).toBe(BiedKleur.Schoppen);
    }

    const btv = laadBridgeTvSysteem();
    const resBtv = bepaalBieding(PBN002_ZUID_HAND, ctx, btv);
    expect(resBtv.bod.type).toBe(BodType.Bod);
    expect(resBtv.bod.niveau).toBe(2);
    expect(resBtv.bod.kleur).toBe(BiedKleur.Schoppen);
  });

  it('2. Consistente 16+ HCP reverse na 2-over-1: 1♥ – 2♣ → 2♠, 1♦ – 2♣ → 2♠ en 1♦ – 2♣ → 2♥', () => {
    const veiling1H2C: BiedCall[] = [
      { callType: 'bid', bieder: 'south', bod: { bieder: 'south', kleur: 'hearts', niveau: 1 } },
      { callType: 'pass', bieder: 'west' },
      { callType: 'bid', bieder: 'north', bod: { bieder: 'north', kleur: 'clubs', niveau: 2 } },
      { callType: 'pass', bieder: 'east' },
    ];
    const ctx1H2C = bepaalBiedContext(veiling1H2C, { speler: 'south', dealer: 'south' });

    const veiling1D2C: BiedCall[] = [
      { callType: 'bid', bieder: 'south', bod: { bieder: 'south', kleur: 'diamonds', niveau: 1 } },
      { callType: 'pass', bieder: 'west' },
      { callType: 'bid', bieder: 'north', bod: { bieder: 'north', kleur: 'clubs', niveau: 2 } },
      { callType: 'pass', bieder: 'east' },
    ];
    const ctx1D2C = bepaalBiedContext(veiling1D2C, { speler: 'south', dealer: 'south' });

    const hand16_5D4S = parseHandNaarKaarten('AKQT.Q63.KQ984.3'); // 16 HCP, 4♠-3♥-5♦-1♣
    const hand16_5D4H = parseHandNaarKaarten('Q63.AKQT.KQ984.3'); // 16 HCP, 3♠-4♥-5♦-1♣

    for (const systeemId of ['nbb-biedermeijer-blauw', 'standaard-vijfkaart-hoog'] as const) {
      const r1h2c = bepaalBieding(PBN002_ZUID_HAND, ctx1H2C, systeemId);
      expect(r1h2c.bod.niveau).toBe(2);
      expect(r1h2c.bod.kleur).toBe(BiedKleur.Schoppen);

      const r1d2c2s = bepaalBieding(hand16_5D4S, ctx1D2C, systeemId);
      expect(r1d2c2s.bod.niveau).toBe(2);
      expect(r1d2c2s.bod.kleur).toBe(BiedKleur.Schoppen);

      const r1d2c2h = bepaalBieding(hand16_5D4H, ctx1D2C, systeemId);
      expect(r1d2c2h.bod.niveau).toBe(2);
      expect(r1d2c2h.bod.kleur).toBe(BiedKleur.Harten);
    }
  });

  it('3. Ook met 5-4-2-2 (16 HCP) reverseert openaar 2♠ na 1♥ – 2♦', () => {
    const hand5422 = parseHandNaarKaarten('AKQT.KQ984.Q6.32'); // 16 HCP, 4♠-5♥-2♦-2♣
    const ctx = bepaalBiedContext(PBN002_VEILING, {
      speler: 'south',
      dealer: 'south',
      kwetsbaarheid: 'None',
    });

    for (const systeemId of ['nbb-biedermeijer-blauw', 'standaard-vijfkaart-hoog'] as const) {
      const res = bepaalBieding(hand5422, ctx, systeemId);
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(2);
      expect(res.bod.kleur).toBe(BiedKleur.Schoppen);
    }
  });

  it('4. Guardrail: minimale hand (12–14 HCP, 5♥ + 4♠) biedt GEEN reverse 2♠ na 1♥ – 2♦, en Groen schakelt reverse uit', () => {
    const ctx = bepaalBiedContext(PBN002_VEILING, {
      speler: 'south',
      dealer: 'south',
      kwetsbaarheid: 'All',
    });
    const hand12 = parseHandNaarKaarten('KQT2.KQ984.Q63.3'); // 12 HCP
    const hand14 = parseHandNaarKaarten('KQT2.AK984.Q63.3'); // 14 HCP

    for (const systeemId of REVERSE_ACTIEVE_SYSTEMEN) {
      for (const minHand of [hand12, hand14]) {
        const res = bepaalBieding(minHand, ctx, systeemId);
        expect(res.analyse.herkomst.familieId).not.toBe('reverse');
        expect(
          res.bod.type === BodType.Bod &&
            res.bod.niveau === 2 &&
            res.bod.kleur === BiedKleur.Schoppen,
          `Systeem ${systeemId} mag met ${minHand === hand12 ? 12 : 14} HCP niet 2♠ reversen`
        ).toBe(false);
      }
    }

    const resGroen = bepaalBieding(PBN002_ZUID_HAND, ctx, 'nbb-biedermeijer-groen');
    expect(resGroen.analyse.herkomst.familieId).not.toBe('reverse');
  });
});
