import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ALLE_BASIS_REGELS, INGEBOUWDE_JSON_SYSTEMEN } from '../src/data/bidding';
import { bepaalBieding, parseJsonBodNaarBieding } from '../src/engine/biddingEngine';
import type { BiedSysteem } from '../src/engine/biddingSchema';
import { parseHandNaarKaarten } from '../src/engine/pbn';
import {
  BodType,
  Kleur as BiedKleur,
  type BiedContext,
  type Bieding,
  type Speler,
} from '../src/types/bidding';
import type { Hand } from '../src/types/cards';
import type { ConventionDefinition } from '../src/types/customConventions';

const SPELERS: Speler[] = ['north', 'east', 'south', 'west'];

const BRIDGE_TV: BiedSysteem = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, '../examples/bridge-tv/bridge-tv.json'), 'utf8')
);
const PRECISION: BiedSysteem = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, '../examples/precision/precision.json'), 'utf8')
);

const ALLE_SYSTEMEN: BiedSysteem[] = [...INGEBOUWDE_JSON_SYSTEMEN, BRIDGE_TV, PRECISION];

const NBB_HOOG = INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'nbb-standaard-hoog-clubspelers')!;
const NBB_GROEN = INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'nbb-biedermeijer-groen')!;
const ACOL = INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'acol-standaard')!;

function maakContext(
  seq: string[],
  dealer: Speler = 'north',
  kwetsbaarheid: BiedContext['kwetsbaarheid'] = { wij: false, zij: false }
): BiedContext {
  let idx = SPELERS.indexOf(dealer);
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

function vraagBod(
  pbnHand: string,
  seq: string[],
  systeem: BiedSysteem = NBB_HOOG,
  dealer: Speler = 'north'
): { bod: string; regelId?: string; familieId?: string } {
  const hand: Hand = parseHandNaarKaarten(pbnHand);
  const ctx = maakContext(seq, dealer);
  const res = bepaalBieding(hand, ctx, systeem);
  return {
    bod: bodCode(res.bod),
    regelId: res.analyse?.herkomst?.regelId,
    familieId: res.analyse?.herkomst?.familieId,
  };
}

// Board 1 — 2026.12.15 (exacte reproductie uit gebruikersmelding)
// Noord (Opener, Bot): ♠ A9 ♥ V743 ♦ HB7 ♣ A1085 (14 HCP, 2-4-3-4, 4-kaart ♥)
const BOARD1_NOORD = 'A9.Q743.KJ7.AT85';

describe('Sessie 382 — Opener-rebid op nieuwe kleur van antwoorder na tussenbod/doublet', () => {
  describe('1. Exacte reproductie Board 1 (1♣ – 1♦ – 1♥ – Pas) over ALLE biedsystemen', () => {
    it.each(ALLE_SYSTEMEN.map((s) => [s.id, s] as const))(
      'Noord (14 HCP, 4-kaart ♥) past NOOIT en biedt 2♥ in %s',
      (_id, systeem) => {
        const res = vraagBod(BOARD1_NOORD, ['1C', '1D', '1H', 'PAS'], systeem, 'north');
        expect(res.bod).toBe('2H');
        expect(res.regelId).not.toBe('law-18a-pas-fallback');
        expect(res.regelId).not.toMatch(/^forcing-vangnet-/);
      }
    );
  });

  describe('2. Fit-steun door openaar na tussenbod of doublet (1-niveau & 2-niveau)', () => {
    it('biedt 2♥ (min), 3♥ (16–18 inv) en 4♥ (19–21 manche) na 1♣ – (1♦) – 1♥ – Pas', () => {
      // 13 HCP, 4-kaart ♥
      expect(vraagBod('A9.Q743.KT7.KJ85', ['1C', '1D', '1H', 'PAS'], NBB_HOOG).bod).toBe('2H');
      // 17 HCP, 4-kaart ♥
      expect(vraagBod('AQ.K743.KJ7.AT85', ['1C', '1D', '1H', 'PAS'], NBB_HOOG).bod).toBe('3H');
      // 19 HCP, 4-kaart ♥
      expect(vraagBod('AK.KQ43.KJ7.AT85', ['1C', '1D', '1H', 'PAS'], NBB_HOOG).bod).toBe('4H');
    });

    it('biedt 2♠ (min), 3♠ (16–18 inv) en 4♠ (19–21 manche) na 1♣/1♦ – (1♦/1♥) – 1♠ – Pas', () => {
      // 1♣ – (1♦) – 1♠ – Pas
      expect(vraagBod('Q743.A9.KJ7.AT85', ['1C', '1D', '1S', 'PAS'], NBB_HOOG).bod).toBe('2S');
      expect(vraagBod('K743.AQ.KJ7.AT85', ['1C', '1D', '1S', 'PAS'], NBB_HOOG).bod).toBe('3S');
      expect(vraagBod('KQ43.AK.KJ7.AT85', ['1C', '1D', '1S', 'PAS'], NBB_HOOG).bod).toBe('4S');
      // 1♦ – (1♥) – 1♠ – Pas
      expect(vraagBod('Q743.A9.AT85.KJ7', ['1D', '1H', '1S', 'PAS'], NBB_GROEN).bod).toBe('2S');
      // 1♣ – (1♥) – 1♠ – Pas
      expect(vraagBod('Q743.A9.KJ7.AT85', ['1C', '1H', '1S', 'PAS'], BRIDGE_TV).bod).toBe('2S');
    });

    it('steunt 2-niveau nieuwe hoge kleur (5+ kaart) met 3+ steun: 3♥ (min) / 4♥ (extra) na 1♦ – (1♠) – 2♥ – Pas en 1♠ – (2♣) – 2♥ – Pas', () => {
      // 1♦ – (1♠) – 2♥ – Pas: 13 HCP, 3-kaart ♥ -> 3♥
      expect(vraagBod('84.K73.AQJ74.K62', ['1D', '1S', '2H', 'PAS'], NBB_HOOG).bod).toBe('3H');
      // 1♦ – (1♠) – 2♥ – Pas: 16 HCP, 3-kaart ♥ -> 4♥
      expect(vraagBod('84.AK3.AQJ74.K62', ['1D', '1S', '2H', 'PAS'], NBB_HOOG).bod).toBe('4H');
      // 1♠ – (2♣) – 2♥ – Pas: 13 HCP, 3-kaart ♥ -> 3♥
      expect(vraagBod('AQJ74.K73.K62.84', ['1S', '2C', '2H', 'PAS'], NBB_HOOG).bod).toBe('3H');
      // 1♠ – (2♣) – 2♥ – Pas: 16 HCP, 3-kaart ♥ -> 4♥
      expect(vraagBod('AQJ74.AK3.K62.84', ['1S', '2C', '2H', 'PAS'], NBB_HOOG).bod).toBe('4H');
    });

    it('steunt na informatiedoublet (1♣ – X – 1♥ – Pas) over alle biedsystemen incl. Precision', () => {
      for (const sys of ALLE_SYSTEMEN) {
        const res = vraagBod(BOARD1_NOORD, ['1C', 'X', '1H', 'PAS'], sys, 'north');
        expect(res.bod, `Systeem ${sys.id}`).toBe('2H');
      }
    });
  });

  describe('3. Herbiedingen zonder fit: 1♠ 4-kaart, SA met stopper, 6-kaart herhaling, 2e kleur & geen-stopper bescherming', () => {
    it('biedt 1♠ met ongeboden 4-kaart ♠ na 1♣ – (1♦) – 1♥ – Pas', () => {
      const res = vraagBod('AQ74.85.KJ7.K842', ['1C', '1D', '1H', 'PAS'], NBB_HOOG);
      expect(res.bod).toBe('1S');
      expect(res.regelId).not.toMatch(/^forcing-vangnet-/);
    });

    it('biedt 1SA (12–14 sterke SA) en 2SA (18–19) met ♦-stopper na 1♣ – (1♦) – 1♥ – Pas (nooit 3SA op 13 HCP)', () => {
      // 13 HCP, 3-2-4-4 met ♦-stopper KJ7 -> 1SA
      const minBal = vraagBod('K74.85.KJ73.AQ82', ['1C', '1D', '1H', 'PAS'], NBB_HOOG);
      expect(minBal.bod).toBe('1SA');
      expect(minBal.regelId).not.toMatch(/^forcing-vangnet-/);

      // 18 HCP, 3-2-4-4 met ♦-stopper AJ7 -> 2SA
      const sterkBal = vraagBod('AQ4.K5.AJ73.KQ82', ['1C', '1D', '1H', 'PAS'], NBB_HOOG);
      expect(sterkBal.bod).toBe('2SA');
    });

    it('respecteert zwakke 1SA-systemen (ACOL): 15–17 HCP gebalanceerd met ♦-stopper herbiedt 1SA', () => {
      const acolBal = vraagBod('AQ4.K5.KJ73.K842', ['1C', '1D', '1H', 'PAS'], ACOL);
      expect(acolBal.bod).toBe('1SA');
    });

    it('herhaalt eigen 6-kaart (2♣ / 2♥ / 3♦) zonder stopper in vijandelijke kleur', () => {
      // 1♣ – (1♦) – 1♥ – Pas zonder ♦-stopper, 6-kaart ♣ -> 2♣ (geen 1SA, geen PAS!)
      const zesKlaver = vraagBod('A74.85.64.KQJ842', ['1C', '1D', '1H', 'PAS'], NBB_HOOG);
      expect(zesKlaver.bod).toBe('2C');

      // 1♥ – (1♠) – 2♣ – Pas zonder ♠-stopper, 6-kaart ♥ -> 2♥
      const zesHarten = vraagBod('64.AQJ842.K74.85', ['1H', '1S', '2C', 'PAS'], NBB_HOOG);
      expect(zesHarten.bod).toBe('2H');

      // 1♦ – (1♠) – 2♥ – Pas zonder ♠-stopper, 6-kaart ♦, 2♥ -> 3♦
      const zesRuiten = vraagBod('64.85.AQJ842.K74', ['1D', '1S', '2H', 'PAS'], NBB_HOOG);
      expect(zesRuiten.bod).toBe('3D');
    });

    it('biedt 2SA (12–14) / 3SA (15–19) met ♠-stopper na 1♦ – (1♠) – 2♥ – Pas', () => {
      const minSa = vraagBod('AQ4.85.KJ74.K842', ['1D', '1S', '2H', 'PAS'], NBB_HOOG);
      expect(minSa.bod).toBe('2SA');

      const sterkSa = vraagBod('AQ4.K5.AJ74.KQ82', ['1D', '1S', '2H', 'PAS'], NBB_HOOG);
      expect(sterkSa.bod).toBe('3SA');
    });

    it('biedt noodbod 2♣ (5+ ♣) zonder ♦-stopper, en past ook bij lastige 3-2-4-4 misfit zónder stopper niet op ongepaste 1♥ (en springt niet naar 3SA)', () => {
      // 5-kaart ♣ zonder ♦-stopper -> 2♣
      const vijfKlaver = vraagBod('K74.85.642.AQJ84', ['1C', '1D', '1H', 'PAS'], NBB_HOOG);
      expect(vijfKlaver.bod).toBe('2C');

      // Ongemakkelijke 3-2-4-4 zonder ♦-stopper, zonder 4♠, zonder ♥-fit, zonder 5♣:
      // 1♥ is forcing-1-ronde van ongepaste hand -> mag NIET passen en mag NIET 3SA bieden!
      const lastigeMisfit = vraagBod('AK4.85.7642.KQ84', ['1C', '1D', '1H', 'PAS'], NBB_HOOG);
      expect(lastigeMisfit.bod).not.toBe('PAS');
      expect(lastigeMisfit.bod).not.toBe('3SA');
    });

    it('biedt 1SA (12–14) na informatiedoublet (1♣ – X – 1♥ – Pas) zonder fit of 4♠', () => {
      const res = vraagBod('K74.85.KJ73.AQ82', ['1C', 'X', '1H', 'PAS'], NBB_HOOG);
      expect(res.bod).toBe('1SA');
    });
  });

  describe('4. Onderscheid gepaste vs. ongepaste antwoorder', () => {
    it('herkent dat een gepaste antwoorder (Pas – Pas – 1♣ – 1♦ – 1♥ – Pas) niet automatisch 1-ronde forcing is bij misfit, maar wél 2♥ biedt met 4-kaart fit', () => {
      // Dealer = South: S=PAS, W=PAS, N=1C, E=1D, S=1H, W=PAS -> N aan bod!
      const metFit = vraagBod(BOARD1_NOORD, ['PAS', 'PAS', '1C', '1D', '1H', 'PAS'], NBB_HOOG, 'south');
      expect(metFit.bod).toBe('2H');

      // Zelfde lastige misfit (3-2-4-4, geen ♦-stopper, geen fit, geen 4♠, geen 5+ kleur):
      // tegenover een GEPASTE hand mag openaar passen (1♥ is niet forcing).
      const gepasteMisfit = vraagBod(
        'AK4.85.7642.KQ84',
        ['PAS', 'PAS', '1C', '1D', '1H', 'PAS'],
        NBB_HOOG,
        'south'
      );
      expect(gepasteMisfit.bod).toBe('PAS');
    });
  });

  describe('5. Interactie met eigen JSON-conventies (customConventions)', () => {
    it('behoudt 2♥ met lege of ongerelateerde customConventions, en respecteert expliciete eigen conventie met hogere prioriteit', () => {
      const ongerelateerd: ConventionDefinition = {
        id: 'test-stayman-custom',
        name: 'Test Stayman',
        description: 'Ongerelateerde Stayman-conventie',
        enabled: true,
        priority: 100,
        rules: [
          {
            id: 'stayman-2c',
            when: { auctionSequence: ['1NT', 'Pass'], hcpMin: 8 },
            then: {
              bid: '2C',
              alert: false,
              explanation: 'Stayman',
            },
          },
        ],
      };

      const metOngerelateerd: BiedSysteem = {
        ...NBB_HOOG,
        customConventions: [ongerelateerd],
      };
      expect(vraagBod(BOARD1_NOORD, ['1C', '1D', '1H', 'PAS'], metOngerelateerd).bod).toBe('2H');

      const eigenOverschrijving: ConventionDefinition = {
        id: 'test-comp-3h',
        name: 'Agressieve 3♥ steun',
        description: 'Eigen afspraak: 3♥ met 14+ HCP en 4+ ♥ na 1♣ – 1♦ – 1♥ – Pas',
        enabled: true,
        priority: 120,
        rules: [
          {
            id: 'comp-3h-override',
            when: {
              auctionSequence: ['1C', '1D', '1H', 'Pass'],
              hcpMin: 14,
              suitLength: { H: { min: 4 } },
            },
            then: {
              bid: '3H',
              alert: false,
              explanation: 'Eigen conventie: agressieve 3♥ steun',
            },
          },
        ],
      };
      const metEigen: BiedSysteem = {
        ...NBB_HOOG,
        customConventions: [eigenOverschrijving],
      };
      expect(vraagBod(BOARD1_NOORD, ['1C', '1D', '1H', 'PAS'], metEigen).bod).toBe('3H');
    });
  });

  describe('6. Protocol B16 meertaligheid (NL / EN / FR met NT in EN en SA in NL/FR)', () => {
    it('alle nieuwe Sessie-382 comp-opener regels hebben volledige NL/EN/FR teksten zonder taallekken', () => {
      const byId = new Map(ALLE_BASIS_REGELS.map((r) => [r.id, r]));
      const nieuweIds = [
        'comp-opener-manchesteun-4h-na-tussenbod',
        'comp-opener-sprongsteun-3h-na-tussenbod',
        'comp-opener-steun-2h-na-tussenbod',
        'comp-opener-manchesteun-4s-na-tussenbod',
        'comp-opener-sprongsteun-3s-na-tussenbod',
        'comp-opener-steun-2s-na-tussenbod',
        'comp-opener-manchesteun-4h-na-2h-tussenbod',
        'comp-opener-steun-3h-na-2h-tussenbod',
        'comp-opener-manchesteun-4s-na-2s-tussenbod',
        'comp-opener-steun-3s-na-2s-tussenbod',
        'comp-opener-1s-na-tussenbod-1h',
        'comp-opener-1sa-stopper-na-1niveau',
        'comp-opener-2sa-stopper-na-1niveau',
        'comp-opener-2sa-stopper-na-2niveau-hoog',
        'comp-opener-3sa-stopper-na-2niveau-hoog',
        'comp-opener-1sa-na-x',
        'comp-opener-2sa-na-x',
        'comp-opener-eigen-2c-na-tussenbod',
        'comp-opener-eigen-2d-na-tussenbod',
        'comp-opener-eigen-2h-na-tussenbod',
        'comp-opener-eigen-2s-na-tussenbod',
        'comp-opener-eigen-3c-na-2niveau-tussenbod',
        'comp-opener-eigen-3d-na-2niveau-tussenbod',
        'comp-opener-eigen-3h-na-2niveau-tussenbod',
        'comp-opener-noodbod-2c-na-tussenbod',
        'comp-opener-noodbod-2d-na-tussenbod',
      ];

      for (const id of nieuweIds) {
        const regel = byId.get(id);
        expect(regel, `Regel ${id} ontbreekt`).toBeDefined();
        const naam = regel!.naam as { nl: string; en: string; fr: string };
        const beschr = regel!.beschrijving as { nl: string; en: string; fr: string };
        for (const lang of ['nl', 'en', 'fr'] as const) {
          expect(naam[lang].trim().length, `${id}.naam.${lang}`).toBeGreaterThan(0);
          expect(beschr[lang].trim().length, `${id}.beschrijving.${lang}`).toBeGreaterThan(0);
        }
        expect(naam.en).not.toMatch(/\b[1-7]?SA\b/);
        expect(beschr.en).not.toMatch(/\b[1-7]?SA\b/);
        expect(naam.nl).not.toMatch(/\b[1-7]?NT\b/);
        expect(naam.fr).not.toMatch(/\b[1-7]?NT\b/);
      }
    });
  });
});
