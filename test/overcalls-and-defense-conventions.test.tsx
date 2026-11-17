import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  ALLE_BASIS_FAMILIES,
  ALLE_BASIS_REGELS,
  INGEBOUWDE_JSON_SYSTEMEN,
  resolveBiedSysteemRegels,
} from '../src/data/bidding';
import { bepaalBiedingMetJSON } from '../src/engine/jsonBiddingEngine';
import {
  SYSTEEMKAART_HOOFDSTUKKEN,
  berekenSysteemKarakteristiek,
} from '../src/engine/systemCardHelpers';
import type { BiedSysteemProfiel } from '../src/engine/biddingSchema';
import { BodType, Kleur as BiedKleur, type BiedContext } from '../src/types/bidding';
import { Kleur, Rang, type Hand, type Kaart } from '../src/types/cards';
import { UserBiddingSystemStore } from '../src/storage/userBiddingSystemStore';
import {
  ConventionManagerView,
  SYSTEEMKAART_FASEN,
  detecteerSysteemConflicten,
  wisselFamilieInProfiel,
} from '../src/ui/components/ConventionManagerView';

function k(kleur: Kleur, rang: Rang): Kaart {
  return { kleur, rang };
}

function maakHand(kaarten: Array<[Kleur, Rang]>): Hand {
  return kaarten.map(([kleur, rang]) => k(kleur, rang));
}

function basisContext(
  biedverloop: BiedContext['biedverloop'] = [],
  overrides: Partial<BiedContext> = {}
): BiedContext {
  return {
    biedverloop,
    isAanBod: true,
    isGedoubleerd: false,
    isRegedoubleerd: false,
    kwetsbaarheid: { wij: false, zij: false },
    speler: 'south',
    ...overrides,
  };
}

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

function blauwBasis(): BiedSysteemProfiel {
  return INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'nbb-biedermeijer-blauw')!;
}

function groenBasis(): BiedSysteemProfiel {
  return INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'nbb-biedermeijer-groen')!;
}

function acolBasis(): BiedSysteemProfiel {
  return INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'acol-standaard')!;
}

describe('Sessie 151 — Volgbiedingen, Zwakke Sprongvolgbiedingen, Michaels/Ghestem & Volledige Lebensohl', () => {
  let memoryStorage: InMemoryStorage;
  let store: UserBiddingSystemStore;

  beforeEach(() => {
    memoryStorage = new InMemoryStorage();
    store = new UserBiddingSystemStore(memoryStorage);
  });

  afterEach(() => {
    memoryStorage.clear();
  });

  describe('1. Systeemstandaarden & Registratie', () => {
    it('activeert standaardafspraken in Blauw, Groen en ACOL en valideert alle regels', () => {
      const blauw = blauwBasis();
      const groen = groenBasis();
      const acol = acolBasis();

      expect(blauw.actieveFamilies['volgbieden']).toBe(true);
      expect(blauw.actieveFamilies['zwakke-sprongvolgbiedingen']).toBe(true);
      expect(blauw.actieveFamilies['intermediate-sprongvolgbiedingen']).toBe(false);
      expect(blauw.actieveFamilies['michaels-unusual-2sa']).toBe(true);
      expect(blauw.actieveFamilies['ghestem']).toBe(false);
      expect(blauw.actieveFamilies['lebensohl']).toBe(true);

      for (const sys of [groen, acol]) {
        expect(sys.actieveFamilies['volgbieden']).toBe(true);
        expect(sys.actieveFamilies['zwakke-sprongvolgbiedingen']).toBe(true);
        expect(sys.actieveFamilies['intermediate-sprongvolgbiedingen']).toBe(false);
        expect(sys.actieveFamilies['michaels-unusual-2sa']).toBe(false);
        expect(sys.actieveFamilies['ghestem']).toBe(false);
        expect(sys.actieveFamilies['lebensohl']).toBe(false);
      }

      for (const sys of INGEBOUWDE_JSON_SYSTEMEN) {
        const res = resolveBiedSysteemRegels(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES);
        expect(res.validatie.isGeldig).toBe(true);
      }
    });
  });

  describe('2. Uitgebreide Kleurvolgbiedingen & Antwoorden van Partner (volgbieden)', () => {
    it('biedt 1SA volgbod (15-17 HCP met stopper) en 2♣/2♦/2♥ volgbod', () => {
      const hand15Stopper = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Tien], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Vijf],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Acht], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Twee],
      ]); // 16 HCP, 3-3-3-4 met ♥ stopper
      const res1sa = bepaalBiedingMetJSON(
        groenBasis(),
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        basisContext([{ type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'west' }]),
        hand15Stopper
      );
      expect(res1sa.bod).toBe('1SA');
      expect(res1sa.gekozenRegel?.familieId).toBe('volgbieden');

      const hand2c = maakHand([
        [Kleur.Schoppen, Rang.Zeven], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Vijf],
        [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Aas], [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Acht], [Kleur.Klaveren, Rang.Vier], [Kleur.Klaveren, Rang.Drie],
      ]); // 13 HCP, 6♣
      const res2c = bepaalBiedingMetJSON(
        groenBasis(),
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        basisContext([{ type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten, speler: 'west' }]),
        hand2c
      );
      expect(res2c.bod).toBe('2C');
    });

    it('ondersteunt enkelvoudige steun, preëmptieve sprongsteun, cuebid-steun, nieuwe kleur en SA-antwoorden van partner', () => {
      const ctxNa1s = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'east' },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'north' },
        { type: BodType.Pas, speler: 'west' },
      ]);

      // Enkelvoudige steun: 7 HCP, 3♠
      const steun3Krt = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Vijf], [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Zeven], [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Twee],
      ]); // 7 HCP, 3♠
      expect(bepaalBiedingMetJSON(blauwBasis(), ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa1s, steun3Krt).bod).toBe('2S');

      // Preëmptieve sprongsteun: 6 HCP, 4♠
      const pree4Krt = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Vijf], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Zes], [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Twee],
      ]); // 6 HCP, 4♠
      expect(bepaalBiedingMetJSON(blauwBasis(), ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa1s, pree4Krt).bod).toBe('3S');

      // Cuebid 2♥ (alert): 11 HCP, 3+ ♠
      const cuebidHand = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Tien], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Drie],
      ]); // 11 HCP, 3♠
      const resCue = bepaalBiedingMetJSON(blauwBasis(), ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa1s, cuebidHand);
      expect(resCue.bod).toBe('2H');
      expect(resCue.gekozenRegel?.alert).toBe(true);

      // Nieuwe kleur (zonder steun): 10 HCP, 5+ ♦
      const nieuweKleur = maakHand([
        [Kleur.Schoppen, Rang.Zes], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Vijf],
      ]); // 11 HCP, 5♦, 2♠
      expect(bepaalBiedingMetJSON(blauwBasis(), ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa1s, nieuweKleur).bod).toBe('2D');

      // 2SA antwoord met stopper in ♥: 11 HCP, 2♠, geen 5-krt nieuwe kleur
      const saAntw = maakHand([
        [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Vijf],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Tien], [Kleur.Ruiten, Rang.Zes], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Acht], [Kleur.Klaveren, Rang.Drie],
      ]); // 11 HCP, ♥ AJ5 stopper
      expect(bepaalBiedingMetJSON(blauwBasis(), ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa1s, saAntw).bod).toBe('2SA');
    });
  });

  describe('3. Zwakke Sprongvolgbiedingen (2- en 3-niveau)', () => {
    it('biedt 2♠ met goede 6-kaart (6-10 HCP) en 3♦ met 7-kaart (6-10 HCP), en valt bij uitschakelen terug', () => {
      const zwakke6s = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Boer],
        [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Zes], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Zeven], [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Vijf],
      ]); // 8 HCP, 6♠ KQJ962
      const ctxNa1h = basisContext([{ type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'west' }]);

      const res2s = bepaalBiedingMetJSON(blauwBasis(), ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa1h, zwakke6s);
      expect(res2s.bod).toBe('2S');
      expect(res2s.gekozenRegel?.familieId).toBe('zwakke-sprongvolgbiedingen');

      const eigen = store.kloneBiedSysteem('nbb-biedermeijer-blauw', 'Zonder Zwak Sprongvolgbod');
      const zonderSprong = wisselFamilieInProfiel(eigen, 'zwakke-sprongvolgbiedingen', false, store);
      expect(bepaalBiedingMetJSON(zonderSprong, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa1h, zwakke6s).bod).toBe('1S');

      const zwakke7d = maakHand([
        [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Zes], [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Tien],
        [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Vier], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Drie],
      ]); // 7 HCP, 7♦ AQT8542
      const res3d = bepaalBiedingMetJSON(blauwBasis(), ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa1h, zwakke7d);
      expect(res3d.bod).toBe('3D');
      expect(res3d.gekozenRegel?.familieId).toBe('zwakke-sprongvolgbiedingen');
    });

    it('ondersteunt intermediate sprongvolgbiedingen (11-14 HCP of Zar >= 26), partnerantwoorden en exclusieveGroep "sprongvolgbiedingen"', () => {
      const eigen = store.kloneBiedSysteem('nbb-biedermeijer-blauw', 'Met Intermediate Sprongvolgbod');
      const metIntermediate = wisselFamilieInProfiel(
        eigen,
        'intermediate-sprongvolgbiedingen',
        true,
        store
      );
      expect(metIntermediate.actieveFamilies['intermediate-sprongvolgbiedingen']).toBe(true);
      expect(metIntermediate.actieveFamilies['zwakke-sprongvolgbiedingen']).toBe(false);

      const ctxNa1h = basisContext([{ type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'west' }]);

      // 1) 12 HCP, goede 6-kaart ♠ -> 2♠ (intermediate)
      const hand12hcp = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Boer],
        [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Vijf], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Zeven], [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Zes],
      ]); // 12 HCP, 6♠ AQB952
      const res12 = bepaalBiedingMetJSON(metIntermediate, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa1h, hand12hcp);
      expect(res12.bod).toBe('2S');
      expect(res12.gekozenRegel?.familieId).toBe('intermediate-sprongvolgbiedingen');

      // 2) 10 HCP maar Zar >= 26 (6-4-2-1 met A+K controles: 10 + 3 + (6+4) + (6-1) = 28) -> 2♠ (intermediate)
      const handZar26 = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Tien],
        [Kleur.Schoppen, Rang.Zeven], [Kleur.Schoppen, Rang.Vijf], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Zes],
      ]); // 10 HCP, Zar = 28
      const resZar = bepaalBiedingMetJSON(metIntermediate, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa1h, handZar26);
      expect(resZar.bod).toBe('2S');
      expect(resZar.gekozenRegel?.familieId).toBe('intermediate-sprongvolgbiedingen');

      // 3) Zwakke hand (8 HCP, Zar 21, 6♠) mag GEEN intermediate 2♠ bieden -> eenvoudig 1♠ volgbod
      const zwakke6s = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Boer],
        [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Zes], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Zeven], [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Vijf],
      ]); // 8 HCP, Zar = 21
      expect(bepaalBiedingMetJSON(metIntermediate, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa1h, zwakke6s).bod).toBe('1S');

      // 4) Partnerantwoord: 10+ HCP met 2+ troef -> 4♠ manche na intermediate 2♠
      const ctxPartnerNa2s = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'east' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Schoppen, speler: 'north' },
        { type: BodType.Pas, speler: 'west' },
      ]);
      const partnerManche = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Vijf], [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Zeven], [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Acht], [Kleur.Klaveren, Rang.Vier],
      ]); // 13 HCP, 2♠
      expect(bepaalBiedingMetJSON(metIntermediate, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxPartnerNa2s, partnerManche).bod).toBe('4S');

      // 5) Conflictdetectie bij dubbele activatie van zwakke + intermediate sprongvolgbiedingen
      const metConflict: BiedSysteemProfiel = {
        ...metIntermediate,
        actieveFamilies: {
          ...metIntermediate.actieveFamilies,
          'zwakke-sprongvolgbiedingen': true,
          'intermediate-sprongvolgbiedingen': true,
        },
      };
      const conflicten = detecteerSysteemConflicten(metConflict);
      expect(conflicten.some((c) => c.id === 'conflict-sprongvolgbiedingen')).toBe(true);
    });
  });

  describe('4. Michaels Cuebid & Unusual 2SA (exclusieveGroep: "tweekleuren-volgbiedingen")', () => {
    it('biedt 2♣ (beide hoge), 2♥ met 2SA-relais naar lage kleur, en Unusual 2SA (twee laagste)', () => {
      // 1♣ -> 2♣ (5♥ + 5♠)
      const handHS = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Vijf], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Zes], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Zeven], [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Vier],
      ]); // 10 HCP, 5♠-5♥
      const res2c = bepaalBiedingMetJSON(
        blauwBasis(),
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        basisContext([{ type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren, speler: 'west' }]),
        handHS
      );
      expect(res2c.bod).toBe('2C');
      expect(res2c.gekozenRegel?.alert).toBe(true);
      expect(res2c.gekozenRegel?.familieId).toBe('michaels-unusual-2sa');

      // 1♥ -> 2♥ (5♠ + 5♦) -> PAS -> 2SA relais van partner -> 3♦ herbieding
      const handSD = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Vijf], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Zes], [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Twee],
      ]); // 10 HCP, 5♠-5♦
      const res2h = bepaalBiedingMetJSON(
        blauwBasis(),
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        basisContext([{ type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'west' }]),
        handSD
      );
      expect(res2h.bod).toBe('2H');
      expect(res2h.gekozenRegel?.alert).toBe(true);

      const partnerGeenSpade = maakHand([
        [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Zes], [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Vier], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Acht], [Kleur.Klaveren, Rang.Vijf],
      ]); // 2♠, vraagt lage kleur via 2SA
      const resRelais = bepaalBiedingMetJSON(
        blauwBasis(),
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        basisContext([
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'east' },
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, speler: 'north' },
          { type: BodType.Pas, speler: 'west' },
        ]),
        partnerGeenSpade
      );
      expect(resRelais.bod).toBe('2SA');
      expect(resRelais.gekozenRegel?.alert).toBe(true);

      const resRebid3d = bepaalBiedingMetJSON(
        blauwBasis(),
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        basisContext([
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'west' },
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, speler: 'south' },
          { type: BodType.Pas, speler: 'east' },
          { type: BodType.Bod, niveau: 2, kleur: BiedKleur.SansAtout, speler: 'north' },
          { type: BodType.Pas, speler: 'west' },
        ]),
        handSD
      );
      expect(resRebid3d.bod).toBe('3D');

      // Unusual 2SA: 1♠ -> 2SA (5♣ + 5♦)
      const handCD = maakHand([
        [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Acht], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Twee],
      ]); // 10 HCP, 5♦-5♣
      const res2sa = bepaalBiedingMetJSON(
        blauwBasis(),
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        basisContext([{ type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'west' }]),
        handCD
      );
      expect(res2sa.bod).toBe('2SA');
      expect(res2sa.gekozenRegel?.alert).toBe(true);
      expect(res2sa.gekozenRegel?.familieId).toBe('michaels-unusual-2sa');
    });
  });

  describe('5. Ghestem & Exclusieve Groep "tweekleuren-volgbiedingen"', () => {
    it('kiest Ghestem 2SA (2 laagste), 2x cuebid (2 hoogste) en 3♣ (uiterste twee) en sluit Michaels uit', () => {
      const eigen = store.kloneBiedSysteem('nbb-biedermeijer-blauw', 'Met Ghestem');
      const metGhestem = wisselFamilieInProfiel(eigen, 'ghestem', true, store);
      expect(metGhestem.actieveFamilies['ghestem']).toBe(true);
      expect(metGhestem.actieveFamilies['michaels-unusual-2sa']).toBe(false);

      // 1♥ -> 2♥ = twee hoogste ongeboden (♦ + ♠)
      const handSD = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Vijf], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Zes], [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Twee],
      ]);
      const res2h = bepaalBiedingMetJSON(
        metGhestem,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        basisContext([{ type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'west' }]),
        handSD
      );
      expect(res2h.bod).toBe('2H');
      expect(res2h.gekozenRegel?.familieId).toBe('ghestem');

      // 1♥ -> 3♣ = uiterste twee ongeboden (♣ + ♠)
      const handCS = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Vijf], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Zeven], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Acht], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Drie],
      ]);
      const res3c = bepaalBiedingMetJSON(
        metGhestem,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        basisContext([{ type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'west' }]),
        handCS
      );
      expect(res3c.bod).toBe('3C');
      expect(res3c.gekozenRegel?.alert).toBe(true);
      expect(res3c.gekozenRegel?.familieId).toBe('ghestem');

      // 1♠ -> 2SA = twee laagste ongeboden (♣ + ♦)
      const handCD = maakHand([
        [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Acht], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Twee],
      ]);
      const res2sa = bepaalBiedingMetJSON(
        metGhestem,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        basisContext([{ type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'west' }]),
        handCD
      );
      expect(res2sa.bod).toBe('2SA');
      expect(res2sa.gekozenRegel?.familieId).toBe('ghestem');

      // Conflictdetectie bij dubbele activatie
      const metConflict: BiedSysteemProfiel = {
        ...metGhestem,
        actieveFamilies: {
          ...metGhestem.actieveFamilies,
          'michaels-unusual-2sa': true,
          ghestem: true,
        },
      };
      const conflicten = detecteerSysteemConflicten(metConflict);
      expect(conflicten.some((c) => c.id === 'conflict-tweekleuren-volgbiedingen')).toBe(true);
    });
  });

  describe('6. Volledige Lebensohl na 1SA – (2♦/2♥/2♠)', () => {
    it('onderscheidt direct 3SA (fast denies stopper) vs. 2SA->3♣->3SA (slow shows stopper) en cuebid Stayman', () => {
      const ctx1sa2h = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'north' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, speler: 'east' },
      ]);
      const ctxNa3cNa2h = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'north' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten, speler: 'east' },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.SansAtout, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Klaveren, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ]);

      // 1) Fast denies stopper: zonder ♥ stopper -> direct 3SA
      const zonderStopper = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Twee],
      ]); // 13 HCP, geen 4♠, geen ♥ stopper
      expect(bepaalBiedingMetJSON(blauwBasis(), ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctx1sa2h, zonderStopper).bod).toBe('3SA');

      // 2) Slow shows stopper: mét ♥ stopper -> 2SA -> 3♣ -> 3SA
      const metStopper = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Twee],
      ]); // 13 HCP, geen 4♠, wel Axx ♥ stopper
      const resSlow2sa = bepaalBiedingMetJSON(blauwBasis(), ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctx1sa2h, metStopper);
      expect(resSlow2sa.bod).toBe('2SA');
      expect(resSlow2sa.gekozenRegel?.alert).toBe(true);
      expect(bepaalBiedingMetJSON(blauwBasis(), ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa3cNa2h, metStopper).bod).toBe('3SA');

      // 3) Cuebid Stayman (4-kaart ♠ na 1SA-(2♥)): direct 3♥ zonder stopper, 2SA->3♣->3♥ mét stopper
      const staymanZonderStopper = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Zes], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Twee],
      ]); // 12 HCP, 4♠, geen ♥ stopper
      const resCueFast = bepaalBiedingMetJSON(blauwBasis(), ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctx1sa2h, staymanZonderStopper);
      expect(resCueFast.bod).toBe('3H');
      expect(resCueFast.gekozenRegel?.alert).toBe(true);

      const staymanMetStopper = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Zes], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Vijf],
      ]); // 12 HCP, 4♠, wel ♥ stopper
      expect(bepaalBiedingMetJSON(blauwBasis(), ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctx1sa2h, staymanMetStopper).bod).toBe('2SA');
      const resCueSlow = bepaalBiedingMetJSON(blauwBasis(), ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa3cNa2h, staymanMetStopper);
      expect(resCueSlow.bod).toBe('3H');
      expect(resCueSlow.gekozenRegel?.alert).toBe(true);
    });
  });

  describe('7. Hoofdstuk 4, Fasen, Karakteristiek & UI-dekking', () => {
    it('neemt de nieuwe families op in SYSTEEMKAART_HOOFDSTUKKEN, SYSTEEMKAART_FASEN, karakteristiek en UI', () => {
      const nieuweIds = [
        'zwakke-sprongvolgbiedingen',
        'intermediate-sprongvolgbiedingen',
        'michaels-unusual-2sa',
        'ghestem',
      ];

      const alleFasenIds = SYSTEEMKAART_FASEN.flatMap((f) => f.familieIds);
      for (const fam of ALLE_BASIS_FAMILIES) {
        expect(alleFasenIds).toContain(fam.id);
      }
      for (const id of nieuweIds) {
        expect(alleFasenIds).toContain(id);
      }

      const h4 = SYSTEEMKAART_HOOFDSTUKKEN.find((h) => h.id === 'speciale-conventies-tussenbieden')!;
      expect(h4.familieIds).toEqual(expect.arrayContaining(nieuweIds));

      const kar = berekenSysteemKarakteristiek(blauwBasis(), 'nl');
      expect(kar.belangrijksteConventies).toEqual(
        expect.arrayContaining(['Zwakke sprongvolgbiedingen', 'Michaels & Unusual 2SA'])
      );

      const html = renderToStaticMarkup(<ConventionManagerView />);
      for (const id of nieuweIds) {
        expect(html).toContain(`data-testid="json-familie-${id}"`);
      }
    });
  });
});
