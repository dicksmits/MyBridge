import { describe, it, expect } from 'vitest';
import { parseDealFromPbn } from '../src/engine/double-dummy';
import { bepaalBiedContext, bepaalBieding } from '../src/engine/biddingEngine';
import { ALLE_BASIS_REGELS } from '../src/data/bidding';
import { BodType, Kleur as BiedKleur, type Bieding } from '../src/types/bidding';
import { Kleur, Rang, type Deal, type Hand, type Kaart, type Speler } from '../src/types/cards';

type BiedingMetSpeler = Bieding & { speler: Speler };

const SYSTEEM_ID = 'nbb-standaard-hoog-clubspelers';

const k = (kleur: Kleur, rang: Rang): Kaart => ({ kleur, rang });

function maakHand(kaarten: Array<[Kleur, Rang]>): Hand {
  return kaarten.map(([kleur, rang]) => k(kleur, rang));
}

function simuleerVolledigeVeiling(
  deal: Deal,
  dealer: Speler,
  systeemId = SYSTEEM_ID
): {
  calls: BiedingMetSpeler[];
  regelIds: string[];
  contract: { niveau: number; kleur: BiedKleur; leider: Speler } | null;
} {
  const volgorde: Speler[] = ['north', 'east', 'south', 'west'];
  const startIdx = volgorde.indexOf(dealer);
  const calls: BiedingMetSpeler[] = [];
  const regelIds: string[] = [];
  let pasStreak = 0;
  let heeftBod = false;

  for (let stap = 0; stap < 48; stap++) {
    const sp = volgorde[(startIdx + stap) % 4]!;
    const ctx = bepaalBiedContext(calls, { speler: sp, dealer });
    const res = bepaalBieding(deal[sp], ctx, systeemId);
    calls.push({ ...res.bod, speler: sp });
    regelIds.push(res.analyse.herkomst.regelId ?? '');
    if (res.bod.type === BodType.Pas) {
      pasStreak++;
      if ((heeftBod && pasStreak >= 3) || (!heeftBod && pasStreak >= 4)) break;
    } else {
      heeftBod = true;
      pasStreak = 0;
    }
  }

  let laatsteBod: { niveau: number; kleur: BiedKleur; speler: Speler } | null = null;
  for (const c of calls) {
    if (c.type === BodType.Bod && c.niveau !== undefined && c.kleur !== undefined) {
      laatsteBod = { niveau: c.niveau, kleur: c.kleur, speler: c.speler };
    }
  }
  if (!laatsteBod) return { calls, regelIds, contract: null };

  const isNs = laatsteBod.speler === 'north' || laatsteBod.speler === 'south';
  const eersteInKleur = calls.find(
    (c) =>
      c.type === BodType.Bod &&
      c.kleur === laatsteBod.kleur &&
      (c.speler === 'north' || c.speler === 'south') === isNs
  );

  return {
    calls,
    regelIds,
    contract: {
      niveau: laatsteBod.niveau,
      kleur: laatsteBod.kleur,
      leider: eersteInKleur?.speler ?? laatsteBod.speler,
    },
  };
}

describe('Sessie 319 — Structurele manche-evaluatie en -bieding (NBB Standaard Hoog)', () => {
  describe('1. 2-over-1 vervolgbiedingen na tweede kleur en lage-kleursteun', () => {
    it('Board #35: na 1♠ – 2♣ – 2♦ steunt antwoorder met 3+ ♠ en 16 HCP naar 4♠', () => {
      const deal = parseDealFromPbn(
        'N:862.AKT7.AT.AJ43 T.Q865.QJ74.QT82 AJ943.J9.K963.K5 KQ75.432.852.976'
      );
      const res = simuleerVolledigeVeiling(deal, 'south');
      expect(res.contract?.niveau).toBe(4);
      expect(res.contract?.kleur).toBe(BiedKleur.Schoppen);
      expect(['north', 'south']).toContain(res.contract?.leider);
    });

    it('Board #39: na 1♦ – 2♣ – 2♦ biedt antwoorder met 13 HCP evenwichtig 3SA', () => {
      const deal = parseDealFromPbn(
        'N:AJ2.QT82.A2.9732 K76.A65.Q98.KJT5 QT983.J97.643.84 54.K43.KJT75.AQ6'
      );
      const res = simuleerVolledigeVeiling(deal, 'south');
      expect(res.contract?.niveau).toBe(3);
      expect(res.contract?.kleur).toBe(BiedKleur.SansAtout);
      expect(['east', 'west']).toContain(res.contract?.leider);
      expect(res.regelIds).not.toContain('forcing-vangnet-herhaling');
    });

    it('Board #3: na 1♦ – 2♣ – 3♣ blijft Noord (15 HCP, 6♣) niet hangen in 3♣ maar bereikt manche of slem in ♣', () => {
      const deal = parseDealFromPbn(
        'N:65.KJT.A2.AQJ986 QJT974.985.63.32 2.AQ3.KJ875.KT75 AK83.7642.QT94.4'
      );
      const res = simuleerVolledigeVeiling(deal, 'south');
      expect(res.contract).not.toBeNull();
      expect(res.contract!.kleur).toBe(BiedKleur.Klaveren);
      expect(res.contract!.niveau).toBeGreaterThanOrEqual(5);
      expect(['north', 'south']).toContain(res.contract!.leider);
    });
  });

  describe('2. Limit-raise acceptatie (1♥–3♥ / 1♠–3♠) met verdeling en speelkracht + anti-overbied-guard', () => {
    it('Board #12: openaar met 12 HCP en 7-kaart ♠ (KQJT975) accepteert 1♠ – 3♠ naar 4♠', () => {
      const deal = parseDealFromPbn(
        'N:A.J962.QJT64.JT4 862.A43.AK5.9653 43.KT75.972.KQ82 KQJT975.Q8.83.A7'
      );
      const res = simuleerVolledigeVeiling(deal, 'west');
      expect(res.contract?.niveau).toBe(4);
      expect(res.contract?.kleur).toBe(BiedKleur.Schoppen);
      expect(['east', 'west']).toContain(res.contract?.leider);
    });

    it('Symmetrisch: openaar met 12 HCP en 6-kaart ♥ + singleton accepteert 1♥ – 3♥ naar 4♥', () => {
      const hand = maakHand([
        [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Heer],
        [Kleur.Harten, Rang.Vrouw],
        [Kleur.Harten, Rang.Boer],
        [Kleur.Harten, Rang.Tien],
        [Kleur.Harten, Rang.Acht],
        [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Aas],
        [Kleur.Ruiten, Rang.Negen],
        [Kleur.Ruiten, Rang.Zes],
        [Kleur.Klaveren, Rang.Vrouw],
        [Kleur.Klaveren, Rang.Zeven],
        [Kleur.Klaveren, Rang.Drie],
      ]);
      const calls: BiedingMetSpeler[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Harten, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ];
      const ctx = bepaalBiedContext(calls, { speler: 'south', dealer: 'south' });
      const res = bepaalBieding(hand, ctx, SYSTEEM_ID);
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(4);
      expect(res.bod.kleur).toBe(BiedKleur.Harten);
    });

    it('Anti-overbied-guard: vlakke minimum 12 HCP 5-3-3-2 past op 1♠ – 3♠', () => {
      const vlakMin = maakHand([
        [Kleur.Schoppen, Rang.Heer],
        [Kleur.Schoppen, Rang.Vrouw],
        [Kleur.Schoppen, Rang.Boer],
        [Kleur.Schoppen, Rang.Vijf],
        [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Vrouw],
        [Kleur.Harten, Rang.Acht],
        [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Heer],
        [Kleur.Ruiten, Rang.Zeven],
        [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Acht],
        [Kleur.Klaveren, Rang.Vier],
      ]);
      const calls: BiedingMetSpeler[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Schoppen, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ];
      const ctx = bepaalBiedContext(calls, { speler: 'south', dealer: 'south' });
      const res = bepaalBieding(vlakMin, ctx, SYSTEEM_ID);
      expect(res.bod.type).toBe(BodType.Pas);
    });
  });

  describe('3. Competitief volgbod + cuebid en 2-niveau vrij bod', () => {
    it('Board #20: na 1♣/1♦ – 1♠ – Pas – 2♣/2♦ bereikt NZ met 6♠+singleton tegenover 13 HCP de manche 4♠', () => {
      const deal = parseDealFromPbn(
        'N:AKT964.A873.2.73 875.Q4.T9875.984 QJ2.652.AQ6.A652 3.KJT9.KJ43.KQJT'
      );
      const res = simuleerVolledigeVeiling(deal, 'west');
      expect(res.contract?.niveau).toBe(4);
      expect(res.contract?.kleur).toBe(BiedKleur.Schoppen);
      expect(['north', 'south']).toContain(res.contract?.leider);
    });

    it('Board #6: na 1♦ – 2♣ – Pas – 2♦ toont Zuid (14 HCP, 6♣-4♠) zijn 4-kaart ♠ (geen forcing-vangnet) en bereikt NZ manche', () => {
      const deal = parseDealFromPbn(
        'N:QJ9.AJ32.87.KT92 765.KQ87.AKJ65.6 AK32.65.3.AQJ875 T84.T94.QT942.43'
      );
      const res = simuleerVolledigeVeiling(deal, 'east');
      expect(res.regelIds).not.toContain('forcing-vangnet-herhaling');
      expect(res.contract).not.toBeNull();
      expect(['north', 'south']).toContain(res.contract!.leider);
      const isManche =
        (res.contract!.kleur === BiedKleur.Klaveren && res.contract!.niveau >= 5) ||
        (res.contract!.kleur === BiedKleur.Schoppen && res.contract!.niveau >= 4);
      expect(isManche).toBe(true);
    });

    it('Board #14: na 1♣ – (1♥) – 2♦ bereikt OW met ♥-dekking en 14 HCP tegenover 12 HCP de manche 3SA', () => {
      const deal = parseDealFromPbn(
        'N:J8643.82.7643.96 QT52.AQ3.2.KJT84 97.KJT97.AK.Q753 AK.654.QJT985.A2'
      );
      const res = simuleerVolledigeVeiling(deal, 'east');
      expect(res.contract?.niveau).toBe(3);
      expect(res.contract?.kleur).toBe(BiedKleur.SansAtout);
      expect(['east', 'west']).toContain(res.contract?.leider);
    });
  });

  describe('4. Herbieding na Negatief Doublet met sterke hand zonder stopper', () => {
    it('Board #29: na 1♣ – (1♠) – X – Pas biedt Zuid (18 HCP, geen ♠-stopper) geen 1SA-fallback en bereikt NZ 3SA', () => {
      const deal = parseDealFromPbn(
        'N:KT2.KJ72.94.KT54 75.T843.J532.876 863.A6.AK87.AQJ2 AQJ94.Q95.QT6.93'
      );
      const res = simuleerVolledigeVeiling(deal, 'north');
      expect(res.regelIds).not.toContain('forcing-vangnet-preference');
      expect(res.contract).not.toBeNull();
      expect(['north', 'south']).toContain(res.contract!.leider);
      const isMancheOfSlem =
        (res.contract!.kleur === BiedKleur.SansAtout && res.contract!.niveau >= 3) ||
        (res.contract!.kleur === BiedKleur.Klaveren && res.contract!.niveau >= 5);
      expect(isMancheOfSlem).toBe(true);
    });
  });

  describe('5. Competitief tegen Zwakke Twee en Zwakke Sprongvolgbiedingen', () => {
    it('Board #5: tegen 2♠-opening doubleert Oost (15 HCP, 2♠, 4♥, 4♣) informatief en bereikt OW 3SA of 3♣ (geen pas-out in 2♠)', () => {
      const deal = parseDealFromPbn(
        'N:AKT986.T.T82.763 Q5.AJ97.J75.AK94 72.Q6432.AK93.82 J43.K85.Q64.QJT5'
      );
      const res = simuleerVolledigeVeiling(deal, 'north');
      // Eerste actie van Oost na 2♠ moet informatiedoublet zijn
      expect(res.calls[1]?.type).toBe(BodType.Double);
      expect(['east', 'west']).toContain(res.contract?.leider);
      expect(res.contract?.niveau).toBeGreaterThanOrEqual(3);
    });

    it('Anti-overbied-guard: zwakke 10 HCP hand past op een vijandelijke 2♠-opening', () => {
      const zwak = maakHand([
        [Kleur.Schoppen, Rang.Zeven],
        [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Heer],
        [Kleur.Harten, Rang.Vrouw],
        [Kleur.Harten, Rang.Zes],
        [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Boer],
        [Kleur.Ruiten, Rang.Acht],
        [Kleur.Ruiten, Rang.Vijf],
        [Kleur.Klaveren, Rang.Aas],
        [Kleur.Klaveren, Rang.Negen],
        [Kleur.Klaveren, Rang.Vier],
        [Kleur.Klaveren, Rang.Twee],
      ]);
      const calls: BiedingMetSpeler[] = [
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Schoppen, speler: 'north' },
      ];
      const ctx = bepaalBiedContext(calls, { speler: 'east', dealer: 'north' });
      const res = bepaalBieding(zwak, ctx, SYSTEEM_ID);
      expect(res.bod.type).toBe(BodType.Pas);
    });

    it('Board #24: na 1♦ – (2♠) biedt Oost (14 HCP, 7♣) forcing 3♣ en bereikt OW de manche 5♣', () => {
      const deal = parseDealFromPbn(
        'N:AKJT86.875.532.9 3.KJ9.KT.AQJT874 Q975.A6432.74.65 42.QT.AQJ986.K32'
      );
      const res = simuleerVolledigeVeiling(deal, 'west');
      expect(res.contract?.niveau).toBe(5);
      expect(res.contract?.kleur).toBe(BiedKleur.Klaveren);
      expect(['east', 'west']).toContain(res.contract?.leider);
    });

    it('Board #26: na 1♦ – (2♥) – Pas springt advancer met 4-kaart ♥-steun (10-kaart fit) naar 4♥', () => {
      const deal = parseDealFromPbn(
        'N:QJ9873.Q986.A.T4 AK54.3.KQT74.AQ6 T6.AKJT75.6532.2 2.42.J98.KJ98753'
      );
      const calls: BiedingMetSpeler[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten, speler: 'east' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ];
      const ctx = bepaalBiedContext(calls, { speler: 'north', dealer: 'east' });
      const res = bepaalBieding(deal.north, ctx, SYSTEEM_ID);
      expect(res.bod.type).toBe(BodType.Bod);
      expect(res.bod.niveau).toBe(4);
      expect(res.bod.kleur).toBe(BiedKleur.Harten);
    });
  });

  describe('6. Meertaligheid (Grondregel B16): alle nieuwe Sessie 319-regels hebben NL/EN/FR', () => {
    it('elke regel in ALLE_BASIS_REGELS met Sessie-319-IDs heeft volledige meertalige naam en beschrijving', () => {
      const verwachteIds = [
        'rebid-opener-accept-limit-4s',
        'rebid-opener-accept-limit-4h',
        'rebid-opener-pas-limit-3s',
        'rebid-opener-pas-limit-3h',
        'takeout-double-na-2s',
        'takeout-double-na-2h',
        'takeout-double-na-2d',
      ];
      for (const id of verwachteIds) {
        const regel = ALLE_BASIS_REGELS.find((r) => r.id === id);
        expect(regel, `Regel ${id} ontbreekt`).toBeDefined();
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
      }
    });
  });
});
