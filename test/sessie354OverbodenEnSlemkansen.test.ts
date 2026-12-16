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

function simuleerVeiling(
  pbnDeal: string,
  dealer: Speler,
  systeem = NBB_HOOG
): { calls: string[]; regelIds: string[]; laatsteBod: string | null } {
  const parts = pbnDeal.replace(/^N:/, '').trim().split(/\s+/);
  const hands: Record<Speler, Hand> = {
    north: parseHandNaarKaarten(parts[0]!),
    east: parseHandNaarKaarten(parts[1]!),
    south: parseHandNaarKaarten(parts[2]!),
    west: parseHandNaarKaarten(parts[3]!),
  };
  const biedverloop: Bieding[] = [];
  const calls: string[] = [];
  const regelIds: string[] = [];
  let idx = SPELERS.indexOf(dealer);
  let passes = 0;
  let laatsteBod: string | null = null;

  while (biedverloop.length < 36) {
    const speler = SPELERS[idx]!;
    const res = bepaalBieding(
      hands[speler],
      {
        biedverloop,
        isAanBod: true,
        isGedoubleerd: false,
        isRegedoubleerd: false,
        kwetsbaarheid: { wij: false, zij: false },
        speler,
      },
      systeem
    );
    const code = bodCode(res.bod);
    calls.push(code);
    regelIds.push(res.analyse.herkomst?.regelId ?? 'fallback');
    biedverloop.push({ ...res.bod, speler });
    if (res.bod.type === BodType.Pas) {
      passes++;
      if ((biedverloop.length >= 4 && passes >= 3) || passes === 4) break;
    } else {
      passes = 0;
      if (res.bod.type === BodType.Bod) {
        laatsteBod = code;
      }
    }
    idx = (idx + 1) % 4;
  }
  return { calls, regelIds, laatsteBod };
}

describe('Sessie 354 — Overboden contracten terugdringen & resterende slemkansen benutten', () => {
  describe('1. RKCB 3041/1430 keycard-consistentie: geen 7♠ bij 4 + 0 keycards (db2 #3)', () => {
    it('stopt op db2 #3 in 6♠ (niet 7♠) wanneer vragensteller met 4 keycards in RKCB 3041 een 5♣-antwoord (0 of 3 = 0) krijgt', () => {
      // db2 #3: N:2.KT832.Q9832.32 AKJT7.AQ.K6.AT65 9.9754.AT74.9874 Q86543.J6.J5.KQJ
      const veiling = simuleerVeiling(
        'N:2.KT832.Q9832.32 AKJT7.AQ.K6.AT65 9.9754.AT74.9874 Q86543.J6.J5.KQJ',
        'west'
      );
      expect(veiling.laatsteBod).toBe('6S');
      expect(veiling.calls).not.toContain('7S');
    });

    it('blijft op db2 #6a wel 7♠ bieden wanneer vragensteller met 4 keycards in RKCB 3041 een 5♦-antwoord (1 keycard, samen 5) + 6♣ krijgt', () => {
      const zuidHand = parseHandNaarKaarten('AKJT6.A5.K76.A92');
      const ctx = maakContext(
        ['1SA', 'PAS', '2H', 'PAS', '2S', 'PAS', '4SA', 'PAS', '5D', 'PAS', '5H', 'PAS', '6C', 'PAS'],
        'north'
      );
      const res = bepaalBieding(zuidHand, ctx, NBB_HOOG);
      expect(bodCode(res.bod)).toBe('7S');
      expect(res.analyse?.herkomst?.regelId).toBe('rkcb-7s-na-queen-ask-heer-bevestigd');
    });
  });

  describe('2. Vlakke 5-3-3-2 13 HCP met 7 verliezers past op limit-raise 1♠ – 3♠ (s320 #13 / Bord 19)', () => {
    it('past met AQJ65.Q65.A84.63 (13 HCP, vlak 5-3-3-2, 7 verliezers, Zar 28 door 2 azen) op 1♠ – 3♠', () => {
      const westHand = parseHandNaarKaarten('AQJ65.Q65.A84.63');
      const ctx = maakContext(['PAS', '1S', 'PAS', '3S', 'PAS'], 'south');
      const res = bepaalBieding(westHand, ctx, NBB_HOOG);
      expect(bodCode(res.bod)).toBe('PAS');
      expect(res.analyse.herkomst?.regelId).toBe('rebid-opener-pas-limit-3s');
    });
  });

  describe('3. Vervolg na Negatief Doublet zonder 4-kaart steun & met chicane-acceptatie (db1 #38 & db2 #21)', () => {
    it('biedt op db1 #38 na 1♣ – (1♦) – X – Pas – 1♥ met 13 HCP zonder ♦-stopper 2♦ cuebid waarna opener met KQ4 ♦ 3SA biedt', () => {
      const veiling = simuleerVeiling(
        'N:JT3.JT97.953.K65 74.A653.KQ4.AJT2 Q982.Q8.AT862.73 AK65.K42.J7.Q984',
        'east'
      );
      expect(veiling.laatsteBod).toBe('3SA');
    });

    it('bereikt op db2 #21 na 1♦ – (2♣) – X – Pas – 2♥ – Pas – 3♥ met 13 HCP, ♣-chicane en 4 verliezers slem 6♥ via 4SA RKCB', () => {
      const veiling = simuleerVeiling(
        'N:K832.AT74.AQ763. J.932.K982.AKJT9 AT975.KQJ865.5.6 Q64..JT4.Q875432',
        'north'
      );
      expect(veiling.laatsteBod).toBe('6H');
    });
  });

  describe('4. Slemvervolgen en 5-5 hoog op db1 #13, db1 #18, db1 #20, db3 #16a en db3 #16b', () => {
    it('bereikt op db1 #13 zowel na 1♠ – 2♣ – 2♥ – 3♥ als na 1♣ – 1♠ – 2♥ (reverse) – 3♥ het slem 6♥', () => {
      const deal = 'N:AK7654.AQT5.5.54 T83.3.JT986.KT32 .K764.AKQ4.AJ876 QJ92.J982.732.Q9';
      const veilingNoord = simuleerVeiling(deal, 'north');
      const veilingZuid = simuleerVeiling(deal, 'south');
      expect(veilingNoord.laatsteBod).toBe('6H');
      expect(veilingZuid.laatsteBod).toBe('6H');
    });

    it('initieert op db1 #18 na 2SA – 3♣ – 3♥ met 4-kaart ♥, ♣-chicane en ≤6 verliezers 4SA RKCB naar 6♥', () => {
      const veiling = simuleerVeiling(
        'N:AKQ.AJ93.KQJ2.J4 984..76.KQT98765 7653.K876.A9543. JT2.QT542.T8.A32',
        'north'
      );
      expect(veiling.laatsteBod).toBe('6H');
    });

    it('bereikt op db1 #20 manche na 1♥ – (1♠) – 2♣ via openaars 2♦ en na (1♠) – 2♣ – 2♥ – 3♣ via advancers 4♥', () => {
      const deal = 'N:A764.JT.75.AQ743 982.Q432.432.JT9 5.AK985.KQJT6.65 KQJT3.76.A98.K82';
      const veilingZuid = simuleerVeiling(deal, 'south');
      const veilingWest = simuleerVeiling(deal, 'west');
      expect(veilingZuid.laatsteBod).toBe('3SA');
      expect(veilingWest.laatsteBod).toBe('4H');
    });

    it('inviteert op db3 #16a na 1♠ – 1SA – 2♥ met 8 HCP, 4-kaart ♥ en top-honneurs in ♠+♥ (A9 / K852) naar 3♥ waarna opener 4♥ biedt', () => {
      const veiling = simuleerVeiling(
        'N:872.QT.KQJ7.Q974 A9.K852.T843.JT5 J64.97.A9652.K62 KQT53.AJ643..A83',
        'west'
      );
      expect(veiling.laatsteBod).toBe('4H');
    });

    it('antwoordt op db3 #16b met 5-5 in ♠/♥ eerst 1♠ op 1♣, past met 5 verliezers op 1♠ – 2♣ – 2♥ – 4♠, bereikt via Oosts 3♠-slempoging 6♠ (S389), en vraagt met ≤4 verliezers door met 4SA RKCB', () => {
      const deal = 'N:843.KT97.T974.K9 JT7.Q.AJ.AJ87432 92.432.K8532.QT5 AKQ65.AJ865.Q6.6';
      const westHand = parseHandNaarKaarten('AKQ65.AJ865.Q6.6');
      const antwOp1C = bepaalBieding(westHand, maakContext(['1C', 'PAS'], 'east'), NBB_HOOG);
      expect(bodCode(antwOp1C.bod)).toBe('1S');

      // Met 16 HCP en 5 verliezers past West op 1♠ – 2♣ – 2♥ – 4♠:
      const ctxNa4S = maakContext(['1S', 'PAS', '2C', 'PAS', '2H', 'PAS', '4S', 'PAS'], 'west');
      const resPasOp4S = bepaalBieding(westHand, ctxNa4S, NBB_HOOG);
      expect(bodCode(resPasOp4S.bod)).toBe('PAS');

      // Sinds S389 verkent Oost (13 HCP, 7-kaart ♣, 3-kaart ♠) op dit 12-slagenbord slem via 3♠ -> 6♠:
      const veilingWest = simuleerVeiling(deal, 'west');
      expect(veilingWest.laatsteBod).toBe('6S');

      // Met ≤4 verliezers en 3+ keycards vraagt West wél door met 4SA RKCB:
      const westSlemHand = parseHandNaarKaarten('AKQ65.AK865.Q6.6');
      const ctxSlem = maakContext(['1S', 'PAS', '2C', 'PAS', '2H', 'PAS', '4S', 'PAS'], 'west');
      const resSlem = bepaalBieding(westSlemHand, ctxSlem, NBB_HOOG);
      expect(bodCode(resSlem.bod)).toBe('4SA');
      expect(resSlem.analyse?.herkomst?.regelId).toBe('rebid-opener-4sa-rkcb-na-1s-2m-2h-4s');
    });
  });

  describe('5. Volledige meertaligheid (NL / EN / FR) voor alle nieuwe S354-regels (Protocol B16)', () => {
    const s354Ids = [
      'negatief-doublet-resp-3sa-zonder-fit-na-1h-1s',
      'negatief-doublet-resp-2d-cue-na-1c-1d-x-1hs',
      'negatief-doublet-opener-3sa-na-2d-cue',
      'negatief-doublet-opener-4sa-rkcb-void-na-2h-3h',
      'comp-opener-2d-na-1h-1s-2c',
      'comp-resp-3sa-na-1h-1s-2c-2d',
      'advancer-4h-55-na-2c-2h-3c',
      'rebid-stayman-2sa-na-3h-4sa-void-slem',
      'rebid-stayman-2sa-na-3s-4sa-void-slem',
      'rebid-opener-reverse-4sa-rkcb-na-3h',
      'rebid-opener-4sa-rkcb-na-1s-2m-2h-3h',
      'rebid-opener-4sa-rkcb-na-1s-2m-2h-4s',
    ];

    it('heeft niet-lege NL, EN en FR vertalingen zonder SA-lek in EN', () => {
      for (const id of s354Ids) {
        const regel = ALLE_BASIS_REGELS.find((r) => r.id === id);
        expect(regel, `Regel ${id} ontbreekt`).toBeDefined();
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
