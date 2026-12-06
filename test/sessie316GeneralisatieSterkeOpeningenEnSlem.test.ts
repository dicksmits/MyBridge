import { describe, it, expect } from 'vitest';
import { parseDealFromPbn } from '../src/engine/double-dummy';
import { bepaalBiedContext, bepaalBieding } from '../src/engine/biddingEngine';
import { bepaalVastgesteldeTroef } from '../src/engine/jsonBiddingEngine';
import { ALLE_BASIS_REGELS, INGEBOUWDE_JSON_SYSTEMEN } from '../src/data/bidding';
import { BodType, Kleur as BiedKleur, type Bieding } from '../src/types/bidding';
import { Kleur, Rang, type Deal, type Hand, type Kaart, type Speler } from '../src/types/cards';

type BiedingMetSpeler = Bieding & { speler: Speler };

const BOARD11_PBN =
  'N:AKQJ6.98.Q7642.5 982.J52.AT.KJ743 5.AKQT743.8.AQ98 T743.6.KJ953.T62';

const BOARD11_SPIEGEL_SCHOPPEN_PBN =
  'N:98.AKQJ6.Q7642.5 J52.982.AT.KJ743 AKQT743.5.8.AQ98 6.T743.KJ953.T62';

const ALLE_VIJF_SYSTEMEN = [
  'nbb-biedermeijer-groen',
  'nbb-biedermeijer-blauw',
  'standaard-vijfkaart-hoog',
  'nbb-standaard-hoog-clubspelers',
  'acol-standaard',
] as const;

const k = (kleur: Kleur, rang: Rang): Kaart => ({ kleur, rang });

function maakHand(kaarten: Array<[Kleur, Rang]>): Hand {
  return kaarten.map(([kleur, rang]) => k(kleur, rang));
}

function simuleerVolledigeVeiling(
  deal: Deal,
  dealer: Speler,
  systeemId: string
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

describe('Sessie 316 — Generaliseren van sterke openingen, herbiedingen & slem-evaluatie (Board 11)', () => {
  describe('1. Board 11 (2♣ -> 6♥ door Zuid) en symmetrische ♠-spiegelhand over alle 5 systemen', () => {
    it.each(ALLE_VIJF_SYSTEMEN)(
      'bereikt op Board 11 zonder forcing-vangnet-herhaling het contract 6♥ door Zuid (%s)',
      (systeemId) => {
        const deal = parseDealFromPbn(BOARD11_PBN);
        const res = simuleerVolledigeVeiling(deal, 'south', systeemId);

        expect(res.contract).toEqual({
          niveau: 6,
          kleur: BiedKleur.Harten,
          leider: 'south',
        });

        // Eerste biedingen: Zuid 2♣, Noord 2♠
        const biedingen = res.calls.filter((c) => c.type === BodType.Bod);
        expect(biedingen[0]).toMatchObject({ speler: 'south', niveau: 2, kleur: BiedKleur.Klaveren });
        expect(biedingen[1]).toMatchObject({ speler: 'north', niveau: 2, kleur: BiedKleur.Schoppen });

        // Geen forcing-vangnet bij NS-biedingen
        const nsVangnetRegels = res.calls
          .map((c, idx) => ({ c, regelId: res.regelIds[idx] ?? '' }))
          .filter(
            ({ c, regelId }) =>
              (c.speler === 'south' || c.speler === 'north') &&
              c.type === BodType.Bod &&
              regelId.startsWith('forcing-vangnet')
          );
        expect(nsVangnetRegels).toEqual([]);

        // Als 4SA is geboden, moet bepaalVastgesteldeTroef direct vóór 4SA naar ♥ wijzen (nooit ♠)
        const idx4sa = res.calls.findIndex(
          (c) => c.type === BodType.Bod && c.niveau === 4 && c.kleur === BiedKleur.SansAtout
        );
        if (idx4sa !== -1) {
          const bieder4sa = res.calls[idx4sa]!.speler;
          const ctxVoor4sa = bepaalBiedContext(res.calls.slice(0, idx4sa), {
            speler: bieder4sa,
            dealer: 'south',
          });
          expect(bepaalVastgesteldeTroef(ctxVoor4sa)).toBe(Kleur.Harten);
        }
      }
    );

    it.each(ALLE_VIJF_SYSTEMEN)(
      'bereikt op de symmetrische ♠-spiegelhand van Board 11 het contract 6♠ door Zuid (%s)',
      (systeemId) => {
        const deal = parseDealFromPbn(BOARD11_SPIEGEL_SCHOPPEN_PBN);
        const res = simuleerVolledigeVeiling(deal, 'south', systeemId);

        expect(res.contract).toEqual({
          niveau: 6,
          kleur: BiedKleur.Schoppen,
          leider: 'south',
        });

        const nsVangnetRegels = res.calls
          .map((c, idx) => ({ c, regelId: res.regelIds[idx] ?? '' }))
          .filter(
            ({ c, regelId }) =>
              (c.speler === 'south' || c.speler === 'north') &&
              c.type === BodType.Bod &&
              regelId.startsWith('forcing-vangnet')
          );
        expect(nsVangnetRegels).toEqual([]);

        const idx4sa = res.calls.findIndex(
          (c) => c.type === BodType.Bod && c.niveau === 4 && c.kleur === BiedKleur.SansAtout
        );
        if (idx4sa !== -1) {
          const bieder4sa = res.calls[idx4sa]!.speler;
          const ctxVoor4sa = bepaalBiedContext(res.calls.slice(0, idx4sa), {
            speler: bieder4sa,
            dealer: 'south',
          });
          expect(bepaalVastgesteldeTroef(ctxVoor4sa)).toBe(Kleur.Schoppen);
        }
      }
    );
  });

  describe('2. Generalisatie sterke 2♣-opening (6-5 tweekleuren & 7+ lage kleur met speelkracht, plus guardrails)', () => {
    const sterke65Hand = maakHand([
      [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Vrouw],
      [Kleur.Schoppen, Rang.Tien], [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Vijf],
      [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Boer],
      [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Vier],
      [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Twee],
    ]); // 15 HCP, 2 Azen, 9.5+ speelslagen, 2-3 verliezers, 6-5 hoge kleuren

    const sterke7KaartRuiten = maakHand([
      [Kleur.Schoppen, Rang.Vier],
      [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Vijf],
      [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Vrouw],
      [Kleur.Ruiten, Rang.Tien], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Zes],
      [Kleur.Ruiten, Rang.Drie],
      [Kleur.Klaveren, Rang.Aas], [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Twee],
    ]); // 15 HCP, 3 Azen, 9+ speelslagen, 3 verliezers, 7-kaart ♦

    const gewone15Met6Schoppen = maakHand([
      [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Tien],
      [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Zes], [Kleur.Schoppen, Rang.Vijf],
      [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Vier],
      [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Vijf],
      [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Twee],
    ]); // 15 HCP, slechts 1 Aas, 6 verliezers -> moet 1♠ openen

    const gewone18Met5Schoppen = maakHand([
      [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Vrouw],
      [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vijf],
      [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Vier],
      [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Zeven], [Kleur.Ruiten, Rang.Twee],
      [Kleur.Klaveren, Rang.Acht], [Kleur.Klaveren, Rang.Vier],
    ]); // 18 HCP, 5332 -> moet 1♠ openen

    it.each(ALLE_VIJF_SYSTEMEN)(
      'opent sterke 6-5 en 7+♦ hand met 2♣, maar houdt gewone 15-18 HCP handen op 1♠ (%s)',
      (systeemId) => {
        const ctx = bepaalBiedContext([], { speler: 'south', dealer: 'south' });

        const open65 = bepaalBieding(sterke65Hand, ctx, systeemId);
        expect(open65.bod.niveau).toBe(2);
        expect(open65.bod.kleur).toBe(BiedKleur.Klaveren);
        expect(open65.analyse.herkomst.regelId).toBe('opening-2c-sterk');

        const open7d = bepaalBieding(sterke7KaartRuiten, ctx, systeemId);
        expect(open7d.bod.niveau).toBe(2);
        expect(open7d.bod.kleur).toBe(BiedKleur.Klaveren);
        expect(open7d.analyse.herkomst.regelId).toBe('opening-2c-sterk');

        const open15 = bepaalBieding(gewone15Met6Schoppen, ctx, systeemId);
        expect(open15.bod.niveau).toBe(1);
        expect(open15.bod.kleur).toBe(BiedKleur.Schoppen);

        const open18 = bepaalBieding(gewone18Met5Schoppen, ctx, systeemId);
        expect(open18.bod.niveau).toBe(1);
        expect(open18.bod.kleur).toBe(BiedKleur.Schoppen);
      }
    );
  });

  describe('3. Generalisatie 1-niveau sprongherbiedingen (1♥ – 1♠, 1♠ – 1SA, 1♠ – 2♦) + minimum-guardrail', () => {
    const deal11 = parseDealFromPbn(BOARD11_PBN);

    const sterke6HartenDistributioneel = maakHand([
      [Kleur.Schoppen, Rang.Vijf],
      [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Vrouw],
      [Kleur.Harten, Rang.Tien], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Vier],
      [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Drie],
      [Kleur.Klaveren, Rang.Aas], [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Vier],
    ]); // 15 HCP, 6 ♥ (AKQT84), 4 verliezers, 8 speelslagen, 35 Zar -> sprong 3♥ na 1♥ - 1♠ / 1SA

    const sterke6SchoppenDistributioneel = maakHand([
      [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Vrouw],
      [Kleur.Schoppen, Rang.Tien], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vier],
      [Kleur.Harten, Rang.Vijf],
      [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Drie],
      [Kleur.Klaveren, Rang.Aas], [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Vier],
    ]); // 15 HCP, 6 ♠ -> sprong 3♠ na 1♠ - 1SA / 2♦

    const minimum6Harten = maakHand([
      [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Acht],
      [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Negen],
      [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Vijf], [Kleur.Harten, Rang.Twee],
      [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Zes], [Kleur.Ruiten, Rang.Vier],
      [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Drie],
    ]); // 13 HCP, 6+ verliezers -> blijft gewoon 2♥

    it.each(ALLE_VIJF_SYSTEMEN)(
      'maakt op 1♥ – 1♠ met Board-11-Zuid en met sterke 6-kaart ♥ een sprongherbieding (nooit passief 2♥) (%s)',
      (systeemId) => {
        const verloop1h1s: BiedingMetSpeler[] = [
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'south' },
          { type: BodType.Pas, speler: 'west' },
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'north' },
          { type: BodType.Pas, speler: 'east' },
        ];
        const ctx1h1s = bepaalBiedContext(verloop1h1s, { speler: 'south', dealer: 'south' });

        const rebidBoard11 = bepaalBieding(deal11.south, ctx1h1s, systeemId);
        expect(rebidBoard11.bod.type).toBe(BodType.Bod);
        expect(rebidBoard11.bod.kleur).toBe(BiedKleur.Harten);
        expect(rebidBoard11.bod.niveau).toBeGreaterThanOrEqual(3);
        expect(rebidBoard11.analyse.herkomst.regelId).not.toBe('rebid-opener-eigen-2h');

        const rebid6h = bepaalBieding(sterke6HartenDistributioneel, ctx1h1s, systeemId);
        expect(rebid6h.bod.niveau).toBe(3);
        expect(rebid6h.bod.kleur).toBe(BiedKleur.Harten);

        const rebidMin = bepaalBieding(minimum6Harten, ctx1h1s, systeemId);
        expect(rebidMin.bod.niveau).toBe(2);
        expect(rebidMin.bod.kleur).toBe(BiedKleur.Harten);
        expect(rebidMin.analyse.herkomst.regelId).toBe('rebid-opener-eigen-2h');

        // Ook na 1♠ - 1SA / 1♠ - 2♦ springt sterke 6-kaart ♠ naar 3♠
        const verloop1s1sa: BiedingMetSpeler[] = [
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'south' },
          { type: BodType.Pas, speler: 'west' },
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'north' },
          { type: BodType.Pas, speler: 'east' },
        ];
        const ctx1s1sa = bepaalBiedContext(verloop1s1sa, { speler: 'south', dealer: 'south' });
        const rebid6s = bepaalBieding(sterke6SchoppenDistributioneel, ctx1s1sa, systeemId);
        expect(rebid6s.bod.niveau).toBe(3);
        expect(rebid6s.bod.kleur).toBe(BiedKleur.Schoppen);
      }
    );
  });

  describe('4. Generalisatie slem-evaluatie: symmetrische 1♠-splinters & 5SA Herenvraag voor ♥', () => {
    it('reageert na 1♠ – 4♣ splinter actief met een controlebod (♦A) zonder verspilde ♣-honneurs, en zwaait af met ♣HV', () => {
      const openerZonderVerspilling = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Boer],
        [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Zes], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Vijf],
      ]); // 14 HCP, Zar >= 30, 6 ♠, ♦A + ♥K, singleton ♣ -> 4♦ cuebid!

      const openerMetVerspildeKlaveren = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Vrouw],
        [Kleur.Schoppen, Rang.Tien], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Drie], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Vrouw],
      ]); // 14 HCP met ♣HV verspild -> 4♠

      const verloop: BiedingMetSpeler[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Bod, niveau: 4, kleur: BiedKleur.Klaveren, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ];
      const ctx = bepaalBiedContext(verloop, { speler: 'south', dealer: 'south' });

      const cue = bepaalBieding(openerZonderVerspilling, ctx, 'nbb-standaard-hoog-clubspelers');
      expect(cue.bod.niveau).toBe(4);
      expect(cue.bod.kleur).toBe(BiedKleur.Ruiten);

      const signoff = bepaalBieding(openerMetVerspildeKlaveren, ctx, 'nbb-standaard-hoog-clubspelers');
      expect(signoff.bod.niveau).toBe(4);
      expect(signoff.bod.kleur).toBe(BiedKleur.Schoppen);
    });

    it('ondersteunt 5SA Herenvraag (alle 5 keycards + ♥V) symmetrisch voor ♥ net als voor ♠', () => {
      const openerHartenAlleKc = maakHand([
        [Kleur.Schoppen, Rang.Aas],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Vrouw],
        [Kleur.Harten, Rang.Tien], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Vijf],
        [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Aas], [Kleur.Klaveren, Rang.Acht], [Kleur.Klaveren, Rang.Vier], [Kleur.Klaveren, Rang.Twee],
      ]); // 18 HCP, 6 ♥, <=4 verliezers, >=8.5 speelslagen, 4 keycards in ♥ + ♥V

      const verloop: BiedingMetSpeler[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Harten, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 4, kleur: BiedKleur.Klaveren, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Bod, niveau: 4, kleur: BiedKleur.Ruiten, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
        { type: BodType.Bod, niveau: 4, kleur: BiedKleur.SansAtout, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Bod, niveau: 5, kleur: BiedKleur.Schoppen, speler: 'north' }, // 0314/1430: 2/5 + ♥V -> nu 5 eigen/partner alle 5 kc
        { type: BodType.Pas, speler: 'east' },
      ];
      const ctx = bepaalBiedContext(verloop, { speler: 'south', dealer: 'south' });
      const res = bepaalBieding(openerHartenAlleKc, ctx, 'nbb-standaard-hoog-clubspelers');
      expect(res.bod.niveau).toBe(5);
      expect(res.bod.kleur).toBe(BiedKleur.SansAtout);
      expect(res.analyse.herkomst.regelId).toBe('rkcb-5sa-herenvraag-alle-keycards');
    });
  });

  describe('5. Volledige meertaligheid (NL / EN / FR) op alle gebruikte en nieuwe regels (B16)', () => {
    it('alle regels in sterke-2klaver, gemengde-cuebids en major-raises-standaard hebben NL/EN/FR labels en systeem-IDs zijn geldig', () => {
      expect(INGEBOUWDE_JSON_SYSTEMEN.map((s) => s.id)).toEqual(
        expect.arrayContaining([...ALLE_VIJF_SYSTEMEN])
      );

      const gecontroleerdeRegels = ALLE_BASIS_REGELS.filter(
        (r) =>
          r.id.startsWith('rebid-2c-') ||
          r.id.startsWith('major-splinter-') ||
          r.id === 'opening-2c-sterk' ||
          r.id === 'rkcb-5sa-herenvraag-alle-keycards' ||
          r.id.startsWith('rebid-opener-eigen-')
      );

      expect(gecontroleerdeRegels.length).toBeGreaterThan(10);
      for (const regel of gecontroleerdeRegels) {
        expect(typeof regel.naam === 'object' && regel.naam !== null).toBe(true);
        const naam = regel.naam as { nl?: string; en?: string; fr?: string };
        expect(naam.nl?.trim().length).toBeGreaterThan(0);
        expect(naam.en?.trim().length).toBeGreaterThan(0);
        expect(naam.fr?.trim().length).toBeGreaterThan(0);
        if (regel.beschrijving) {
          expect(typeof regel.beschrijving === 'object').toBe(true);
          const beschr = regel.beschrijving as { nl?: string; en?: string; fr?: string };
          expect(beschr.nl?.trim().length).toBeGreaterThan(0);
          expect(beschr.en?.trim().length).toBeGreaterThan(0);
          expect(beschr.fr?.trim().length).toBeGreaterThan(0);
        }
      }
    });
  });
});
