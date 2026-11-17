import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  ALLE_BASIS_FAMILIES,
  ALLE_BASIS_REGELS,
  INGEBOUWDE_JSON_SYSTEMEN,
  resolveBiedSysteemRegels,
} from '../src/data/bidding';
import {
  bepaalBiedingMetJSON,
  isFamilieActiefVoorSysteem,
} from '../src/engine/jsonBiddingEngine';
import {
  SYSTEEMKAART_HOOFDSTUKKEN,
  berekenSysteemKarakteristiek,
} from '../src/engine/systemCardHelpers';
import { berekenHcp, berekenZarPunten } from '../src/engine/evaluator';
import type { BiedSysteem, BiedSysteemProfiel } from '../src/engine/biddingSchema';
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

function basisContext(biedverloop: BiedContext['biedverloop'] = []): BiedContext {
  return {
    biedverloop,
    isAanBod: true,
    isGedoubleerd: false,
    isRegedoubleerd: false,
    kwetsbaarheid: { wij: false, zij: false },
    speler: 'south',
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
  return JSON.parse(
    JSON.stringify(INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'nbb-biedermeijer-blauw')!)
  ) as BiedSysteemProfiel;
}

function groenBasis(): BiedSysteemProfiel {
  return JSON.parse(
    JSON.stringify(INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'nbb-biedermeijer-groen')!)
  ) as BiedSysteemProfiel;
}

function acolBasis(): BiedSysteemProfiel {
  return JSON.parse(
    JSON.stringify(INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'acol-standaard')!)
  ) as BiedSysteemProfiel;
}

describe('Sessie 150: Modulaire 1-Openingsstijlen, Montreal 4432, Zar-herbiedingen & Vervolg-keuzegroepen', () => {
  let memoryStorage: InMemoryStorage;
  let store: UserBiddingSystemStore;

  beforeEach(() => {
    memoryStorage = new InMemoryStorage();
    store = new UserBiddingSystemStore(memoryStorage);
  });

  afterEach(() => {
    memoryStorage.clear();
  });

  describe('1. Keuzegroep 1-Openingsstijl (opening-1-stijl) & Standaardsystemen', () => {
    it('koppelt vijfkaart-hoog aan Blauw en vierkaart-hoog aan Groen/Acol met onderlinge uitsluiting', () => {
      const blauw = blauwBasis();
      const groen = groenBasis();
      const acol = acolBasis();

      expect(blauw.actieveFamilies['opening-1-vijfkaart-hoog']).toBe(true);
      expect(blauw.actieveFamilies['opening-1-vierkaart-hoog']).toBe(false);
      expect(blauw.actieveFamilies['opening-1-montreal-4432']).toBe(false);
      expect(blauw.disabledRuleIds ?? []).not.toContain('opening-1s-4krt');
      expect(blauw.disabledRuleIds ?? []).not.toContain('opening-1h-4krt');

      expect(groen.actieveFamilies['opening-1-vierkaart-hoog']).toBe(true);
      expect(acol.actieveFamilies['opening-1-vierkaart-hoog']).toBe(true);

      const eigen = store.kloneBiedSysteem('nbb-biedermeijer-blauw', 'Mijn Montreal');
      const metMontreal = wisselFamilieInProfiel(eigen, 'opening-1-montreal-4432', true, store);
      expect(metMontreal.actieveFamilies['opening-1-montreal-4432']).toBe(true);
      expect(metMontreal.actieveFamilies['opening-1-vijfkaart-hoog']).toBe(false);
      expect(metMontreal.actieveFamilies['opening-1-vierkaart-hoog']).toBe(false);
    });

    it('opent met vijfkaart-hoog (4♦-3♣ -> 1♦, 3♦-4♣ -> 1♣, 3-3 -> 1♣) vs vierkaart-hoog (1♥ met 4-kaart)', () => {
      const blauw = blauwBasis();
      const groen = groenBasis();

      // 18 HCP, 4♠-2♥-4♦-3♣ (buiten zowel 12-14 1SA in Groen als 15-17 1SA in Blauw)
      const hand4d3c = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Zeven],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Drie],
      ]); // 18 HCP, 4♠-2♥-4♦-3♣
      expect(
        bepaalBiedingMetJSON(blauw, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, basisContext(), hand4d3c).bod
      ).toBe('1D');
      expect(
        bepaalBiedingMetJSON(groen, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, basisContext(), hand4d3c).bod
      ).toBe('1S');

      const hand3d4c = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Acht],
        [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Zes], [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Aas], [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Twee],
      ]); // 14 HCP, 3♠-3♥-3♦-4♣
      expect(
        bepaalBiedingMetJSON(blauw, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, basisContext(), hand3d4c).bod
      ).toBe('1C');
    });
  });

  describe('2. Montreal 4432 (openingen, 1♣-antwoorden, 1♦-relais herbiedingen en tussenbieden)', () => {
    function maakMontrealSysteem(): BiedSysteemProfiel {
      const eigen = store.kloneBiedSysteem('nbb-biedermeijer-blauw', 'Montreal 4432');
      return wisselFamilieInProfiel(eigen, 'opening-1-montreal-4432', true, store);
    }

    it('opent elke 4-4-3-2 verdeling (zelfs met 4♦-2♣) met 1♣ en reserveert 1♦ voor 5+♦ of onevenwichtige 4+♦', () => {
      const montreal = maakMontrealSysteem();

      const hand4432Met4Ruiten = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Zes], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Vijf],
      ]); // 13 HCP, 4♠-3♥-4♦-2♣ (4432)
      expect(
        bepaalBiedingMetJSON(montreal, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, basisContext(), hand4432Met4Ruiten).bod
      ).toBe('1C');

      const hand5Ruiten = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Zes],
      ]); // 14 HCP, 3♠-3♥-5♦-2♣
      expect(
        bepaalBiedingMetJSON(montreal, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, basisContext(), hand5Ruiten).bod
      ).toBe('1D');

      const hand4441Met4Ruiten = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vier], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Vijf], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Zes],
        [Kleur.Klaveren, Rang.Boer],
      ]); // 14 HCP, 4♠-4♥-4♦-1♣
      expect(
        bepaalBiedingMetJSON(montreal, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, basisContext(), hand4441Met4Ruiten).bod
      ).toBe('1D');
    });

    it('opent alle 4432-varianten (4-4-3-2 met 2♣ en 4-4-2-3 met 2♦, 12-14, 18-19 en Zar >= 26) met 1♣', () => {
      const montreal = maakMontrealSysteem();

      // ♠AHxx ♥HVxx ♦Vxx ♣xx (4-4-3-2, 14 HCP) -> 1♣
      const hand4432 = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Zes], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Vijf],
      ]);
      expect(berekenHcp(hand4432)).toBe(14);
      expect(
        bepaalBiedingMetJSON(montreal, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, basisContext(), hand4432).bod
      ).toBe('1C');

      // ♠AHxx ♥HVxx ♦xx ♣Vxx (4-4-2-3, 14 HCP) -> 1♣
      const hand4423 = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Vijf],
        [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Twee],
      ]);
      expect(berekenHcp(hand4423)).toBe(14);
      expect(
        bepaalBiedingMetJSON(montreal, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, basisContext(), hand4423).bod
      ).toBe('1C');

      // 4-4-2-3 met 18 HCP -> 1♣
      const hand4423Sterk = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Vijf],
        [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Twee],
      ]);
      expect(berekenHcp(hand4423Sterk)).toBe(18);
      expect(
        bepaalBiedingMetJSON(montreal, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, basisContext(), hand4423Sterk).bod
      ).toBe('1C');

      // 4-4-3-2 met 11 HCP en Zar >= 26 -> 1♣
      const hand4432Zar = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vijf], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Vier], [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Zes],
        [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Vijf],
      ]);
      expect(berekenHcp(hand4432Zar)).toBe(11);
      expect(berekenZarPunten(hand4432Zar)).toBeGreaterThanOrEqual(26);
      expect(
        bepaalBiedingMetJSON(montreal, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, basisContext(), hand4432Zar).bod
      ).toBe('1C');

      // 2-3-4-4 (4-kaarten in beide lage kleuren, 12 HCP) -> 1♣
      const hand2344 = maakHand([
        [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Vijf], [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Zeven], [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Twee],
      ]);
      expect(berekenHcp(hand2344)).toBe(12);
      expect(
        bepaalBiedingMetJSON(montreal, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, basisContext(), hand2344).bod
      ).toBe('1C');
    });

    it('verwerkt Montreal 1♣ antwoorden: 1♦ relais (alert), 1♥/1♠ (5+ hoog), 1SA (6-10 ook met 5♦) en 2SA', () => {
      const montreal = maakMontrealSysteem();
      const ctxNa1C = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren },
        { type: BodType.Pas },
      ]);

      // 8 HCP met 4♥ -> 1♦ (alert)
      const antw4H = maakHand([
        [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Vier], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Vijf],
        [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Twee],
      ]);
      const res1D = bepaalBiedingMetJSON(montreal, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa1C, antw4H);
      expect(res1D.bod).toBe('1D');
      expect(res1D.gekozenRegel?.alert).toBe(true);

      // 8 HCP met 5♥ -> 1♥
      const antw5H = maakHand([
        [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Vijf], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Vijf],
        [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Twee],
      ]);
      expect(
        bepaalBiedingMetJSON(montreal, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa1C, antw5H).bod
      ).toBe('1H');

      // 8 HCP met 5♠ -> 1♠
      const antw5S = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Vier], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Vijf],
        [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Twee],
      ]);
      expect(
        bepaalBiedingMetJSON(montreal, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa1C, antw5S).bod
      ).toBe('1S');

      // 8 HCP met 5♦ en geen 4-kaart hoog -> 1SA (ook met lange ♦!)
      const antw5DGeenHoog = maakHand([
        [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Vier], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Tien], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Vijf],
        [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Twee],
      ]);
      expect(
        bepaalBiedingMetJSON(montreal, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa1C, antw5DGeenHoog).bod
      ).toBe('1SA');

      // 11 HCP zonder 4-kaart hoog evenwichtig -> 2SA
      const antw11Bal = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Vijf],
        [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Twee],
      ]);
      expect(
        bepaalBiedingMetJSON(montreal, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa1C, antw11Bal).bod
      ).toBe('2SA');
    });

    it('herbiedt na 1♣ – 1♦ correct 1♥ (ook bij 4♥+4♠), 1♠, 1SA, 2♣ en 2SA (18-19 ook met 4M)', () => {
      const montreal = maakMontrealSysteem();
      const ctxNa1C1D = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten },
        { type: BodType.Pas },
      ]);

      // 13 HCP, 4♥ + 4♠ -> 1♥
      const opener44M = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Zes], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Vijf],
        [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Vier],
      ]);
      expect(
        bepaalBiedingMetJSON(montreal, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa1C1D, opener44M).bod
      ).toBe('1H');

      // 13 HCP, 4♠ zonder 4♥ -> 1♠
      const opener4S = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Zes], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Vijf],
        [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Vier],
      ]);
      expect(
        bepaalBiedingMetJSON(montreal, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa1C1D, opener4S).bod
      ).toBe('1S');

      // 13 HCP zonder 4-krt hoog en <6♣ -> 1SA
      const opener13Bal = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Zes], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Vijf],
        [Kleur.Klaveren, Rang.Aas], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Vier], [Kleur.Klaveren, Rang.Twee],
      ]);
      expect(
        bepaalBiedingMetJSON(montreal, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa1C1D, opener13Bal).bod
      ).toBe('1SA');

      // 13 HCP met 6♣ zonder 4-krt hoog -> 2♣
      const opener6C = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Vijf],
        [Kleur.Klaveren, Rang.Aas], [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Acht], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Vier], [Kleur.Klaveren, Rang.Twee],
      ]);
      expect(
        bepaalBiedingMetJSON(montreal, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa1C1D, opener6C).bod
      ).toBe('2C');

      // 18 HCP gebalanceerd mét 4♥ -> 2SA!
      const opener18Met4H = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Vijf],
        [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Vier],
      ]); // 19 HCP, 3-4-3-3
      expect(
        bepaalBiedingMetJSON(montreal, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa1C1D, opener18Met4H).bod
      ).toBe('2SA');
    });

    it('ondersteunt competitieve antwoorden na tussenbod op Montreal 1♣: 1♣-(1♦)-X, 1♣-(1♥)-X, 1♣-(1♠)-X', () => {
      const montreal = maakMontrealSysteem();

      const hand4H = maakHand([
        [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Vier], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Vijf],
        [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Twee],
      ]); // 8 HCP, 4♥

      const hand4S = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Zeven], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Vier], [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Vijf],
        [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Twee],
      ]); // 8 HCP, 4♠

      const ctxNa1C1D = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren, speler: 'north' },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten, speler: 'east' },
      ]);
      const resX1D = bepaalBiedingMetJSON(montreal, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa1C1D, hand4H);
      expect(resX1D.bod).toBe('X');
      expect(resX1D.gekozenRegel?.alert).toBe(true);

      const ctxNa1C1H = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren, speler: 'north' },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'east' },
      ]);
      const resX1H = bepaalBiedingMetJSON(montreal, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa1C1H, hand4S);
      expect(resX1H.bod).toBe('X');
      expect(resX1H.gekozenRegel?.alert).toBe(true);

      const ctxNa1C1S = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren, speler: 'north' },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'east' },
      ]);
      const resX1S = bepaalBiedingMetJSON(montreal, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa1C1S, hand4H);
      expect(resX1S.bod).toBe('X');
      expect(resX1S.gekozenRegel?.alert).toBe(true);
    });
  });

  describe('3. Zar >= 26 & Forcing-bewaking in herbiedingen (incl. voorpas & 2SA -> 3SA)', () => {
    it('voorkomt dat een Zar-openaar (10 HCP, Zar >= 26) ooit past op forcing 1♦ en speelt Pas – Pas – 1♣ – Pas – 1♦ – Pas – herbieding – 2SA – 3SA', () => {
      const blauw = blauwBasis();

      // Antwoorder (Zuid): voorgepast met 10 HCP, 4♦-3♥-3♠-3♣ (Zar = 23 < 26)
      const zuidVoorpasHand = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Zes], [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Twee],
      ]); // 10 HCP (K+Q+A+J), 3-3-4-3, controls=3, Zar=10+3+7+1=21
      expect(berekenHcp(zuidVoorpasHand)).toBe(10);
      expect(berekenZarPunten(zuidVoorpasHand)).toBeLessThan(26);
      expect(
        bepaalBiedingMetJSON(blauw, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, basisContext(), zuidVoorpasHand).bod
      ).toBe('PAS');

      // Openaar (Noord, 3e hand): 10 HCP, 5♣-4♦-2♥-2♠ (Zar = 26: 10 HCP + 4 controls [A,K,K] + 9 + 3 = 26)
      const noordZar26Hand = maakHand([
        [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Aas], [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Twee],
      ]); // A♣(4,2) + K♣(3,1) + K♦(3,1) = 10 HCP, 4 controls, 5-4-2-2 -> 10+4+9+3 = 26
      expect(berekenHcp(noordZar26Hand)).toBe(10);
      expect(berekenZarPunten(noordZar26Hand)).toBe(26);

      // Openaar (Noord, 3e hand) met 10 HCP en Zar 27 (6♣-3♦-2♥-2♠: 10+4+(6+3)+(6-2) = 27)
      const noordZar27Hand = maakHand([
        [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Aas], [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Twee],
      ]); // 10 HCP, 4 controls, 6-3-2-2 -> 10+4+9+4 = 27
      expect(berekenHcp(noordZar27Hand)).toBe(10);
      expect(berekenZarPunten(noordZar27Hand)).toBe(27);

      // Ook 11 HCP balanced (5♣-3♦-3♥-2♠, A+A+K = 11 HCP, 5 ctrl -> Zar 27) voor 1SA herbieding
      const noordZar27Bal = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Acht], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Twee],
      ]); // 11 HCP, 5 controls, 5-3-3-2 -> 11+5+8+3 = 27
      expect(berekenZarPunten(noordZar27Bal)).toBe(27);

      const ctx3eHand = basisContext([
        { type: BodType.Pas, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ]);
      expect(
        bepaalBiedingMetJSON(blauw, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, { ...ctx3eHand, speler: 'north' }, noordZar26Hand).bod
      ).toBe('1C');
      expect(
        bepaalBiedingMetJSON(blauw, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, { ...ctx3eHand, speler: 'north' }, noordZar27Hand).bod
      ).toBe('1C');

      const ctxNa1C = basisContext([
        { type: BodType.Pas, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ]);
      expect(
        bepaalBiedingMetJSON(blauw, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, { ...ctxNa1C, speler: 'south' }, zuidVoorpasHand).bod
      ).toBe('1D');

      const ctxNa1C1D = basisContext([
        ...ctxNa1C.biedverloop,
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ]);
      const rebid26 = bepaalBiedingMetJSON(blauw, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, { ...ctxNa1C1D, speler: 'north' }, noordZar26Hand);
      expect(rebid26.bod).not.toBe('PAS');

      const rebid27 = bepaalBiedingMetJSON(blauw, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, { ...ctxNa1C1D, speler: 'north' }, noordZar27Hand);
      expect(rebid27.bod).toBe('2C');

      const rebidBal = bepaalBiedingMetJSON(blauw, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, { ...ctxNa1C1D, speler: 'north' }, noordZar27Bal);
      expect(rebidBal.bod).toBe('1SA');

      // Antwoorder (voorgepast met 10 HCP) biedt inviterend 2SA na 1SA of 2♣
      const ctxNa1SA = basisContext([
        ...ctxNa1C1D.biedverloop,
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, isSansAtout: true, speler: 'north' },
        { type: BodType.Pas, speler: 'east' },
      ]);
      expect(
        bepaalBiedingMetJSON(blauw, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, { ...ctxNa1SA, speler: 'south' }, zuidVoorpasHand).bod
      ).toBe('2SA');

      // Openaar met Zar >= 27 (of 14 HCP) neemt 2SA aan naar 3SA!
      const ctxNa2SA = basisContext([
        ...ctxNa1SA.biedverloop,
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.SansAtout, isSansAtout: true, speler: 'south' },
        { type: BodType.Pas, speler: 'west' },
      ]);
      expect(
        bepaalBiedingMetJSON(blauw, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, { ...ctxNa2SA, speler: 'north' }, noordZar27Bal).bod
      ).toBe('3SA');
    });

    it('laat openaar 4-kaart ♥/♠ op 1-niveau herbieden na 1♣ – 1♦ (vijfkaart-hoog) en 4-kaart ♠ na 1♦ – 1♥', () => {
      const blauw = blauwBasis();
      const opener4H = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Vijf],
        [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Vier],
      ]); // 14 HCP, 3-4-2-4
      const ctx1C1D = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten },
        { type: BodType.Pas },
      ]);
      expect(
        bepaalBiedingMetJSON(blauw, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctx1C1D, opener4H).bod
      ).toBe('1H');

      const opener4S = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Zeven],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Vier],
      ]); // 13 HCP, 4♠-2♥-5♦-2♣
      const ctx1D1H = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
      ]);
      expect(
        bepaalBiedingMetJSON(blauw, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctx1D1H, opener4S).bod
      ).toBe('1S');
    });
  });

  describe('4. Vervolg-keuzegroepen: Inverted Minors, Bergen Raises + Jacoby 2SA, NMF & XY-SA', () => {
    it('ondersteunt Inverted Minors (2♣/2♦ = 10+ forcing alert, 3♣/3♦ = zwak 5-8 alert)', () => {
      const eigen = store.kloneBiedSysteem('nbb-biedermeijer-blauw', 'Inverted Minors');
      const metInverted = wisselFamilieInProfiel(eigen, 'inverted-minors', true, store);
      expect(metInverted.actieveFamilies['minor-raises-natuurlijk']).toBe(false);

      const ctxNa1C = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren },
        { type: BodType.Pas },
      ]);
      const sterk5C = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Aas], [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Drie],
      ]); // 14 HCP, 5♣, geen 4M
      const res2C = bepaalBiedingMetJSON(metInverted, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa1C, sterk5C);
      expect(res2C.bod).toBe('2C');
      expect(res2C.gekozenRegel?.alert).toBe(true);
      expect(res2C.gekozenRegel?.forcingStatus).toBe('forcing-1-ronde');

      const zwak5C = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Zeven], [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Acht], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Drie],
      ]); // 6 HCP, 5♣, geen 4M
      const res3C = bepaalBiedingMetJSON(metInverted, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa1C, zwak5C);
      expect(res3C.bod).toBe('3C');
      expect(res3C.gekozenRegel?.alert).toBe(true);
    });

    it('ondersteunt Bergen Raises (2♥ 3-krt, 3♣ zwak 4-krt, 3♦ inv 4-krt, 3♥ preëmptief, 2SA Jacoby MF)', () => {
      const eigen = store.kloneBiedSysteem('nbb-biedermeijer-blauw', 'Bergen + Jacoby');
      const metBergen = wisselFamilieInProfiel(eigen, 'bergen-raises', true, store);
      expect(metBergen.actieveFamilies['major-raises-standaard']).toBe(false);

      const ctxNa1H = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
      ]);

      const steun3H7Hcp = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Vijf],
        [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Zes], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Vier], [Kleur.Klaveren, Rang.Twee],
      ]); // 7 HCP, 3♥
      expect(
        bepaalBiedingMetJSON(metBergen, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa1H, steun3H7Hcp).bod
      ).toBe('2H');

      const bergenZwak8Hcp = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Vijf], [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Zes], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Vier],
      ]); // 8 HCP, 4♥
      const res3C = bepaalBiedingMetJSON(metBergen, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa1H, bergenZwak8Hcp);
      expect(res3C.bod).toBe('3C');
      expect(res3C.gekozenRegel?.alert).toBe(true);

      const bergenInv11Hcp = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Vijf], [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Zes], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Vier],
      ]); // 11 HCP, 4♥
      const res3D = bepaalBiedingMetJSON(metBergen, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa1H, bergenInv11Hcp);
      expect(res3D.bod).toBe('3D');
      expect(res3D.gekozenRegel?.alert).toBe(true);

      const bergenPreempt4Hcp = maakHand([
        [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Vijf], [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Zes], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Vier],
      ]); // 4 HCP, 4♥
      expect(
        bepaalBiedingMetJSON(metBergen, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa1H, bergenPreempt4Hcp).bod
      ).toBe('3H');

      const jacoby14Hcp = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Vijf], [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Zes], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Vier],
      ]); // 14 HCP, 4♥
      const res2SA = bepaalBiedingMetJSON(metBergen, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa1H, jacoby14Hcp);
      expect(res2SA.bod).toBe('2SA');
      expect(res2SA.gekozenRegel?.alert).toBe(true);
    });

    it('ondersteunt Checkback NMF en XY-SA (2♣ relais -> 2♦ / 2♦ MF)', () => {
      const eigenNmf = store.kloneBiedSysteem('nbb-biedermeijer-blauw', 'Blauw NMF');
      const metNmf = wisselFamilieInProfiel(eigenNmf, 'checkback-nmf', true, store);
      expect(metNmf.actieveFamilies['checkback-uit']).toBe(false);

      const antw5S12Hcp = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Vijf], [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Zes], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Vier],
      ]); // 12 HCP, 5♠

      const ctx1C1S1SA = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, isSansAtout: true },
        { type: BodType.Pas },
      ]);
      const resNmf = bepaalBiedingMetJSON(metNmf, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctx1C1S1SA, antw5S12Hcp);
      expect(resNmf.bod).toBe('2D');
      expect(resNmf.gekozenRegel?.alert).toBe(true);

      // Opener toont 3-kaart ♠-steun op NMF 2♦
      const opener3S = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Vijf],
        [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Twee],
      ]); // 13 HCP, 3♠
      const ctxNaNmf = basisContext([
        ...ctx1C1S1SA.biedverloop,
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Ruiten },
        { type: BodType.Pas },
      ]);
      expect(
        bepaalBiedingMetJSON(metNmf, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNaNmf, opener3S).bod
      ).toBe('2S');

      // XY-SA: 2♣ relais (inviterend / ♦ sign-off) en 2♦ kunstmatig MF
      const eigenXy = store.kloneBiedSysteem('nbb-biedermeijer-blauw', 'Blauw XY-SA');
      const metXy = wisselFamilieInProfiel(eigenXy, 'xy-sa', true, store);
      expect(metXy.actieveFamilies['checkback-nmf']).toBe(false);

      const antw5S11Inv = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Vijf], [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Zes], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Vier],
      ]); // 10 HCP, 5♠
      const resXy2C = bepaalBiedingMetJSON(metXy, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctx1C1S1SA, antw5S11Inv);
      expect(resXy2C.bod).toBe('2C');
      expect(resXy2C.gekozenRegel?.alert).toBe(true);

      const resXy2D = bepaalBiedingMetJSON(metXy, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctx1C1S1SA, antw5S12Hcp);
      expect(resXy2D.bod).toBe('2D');
      expect(resXy2D.gekozenRegel?.alert).toBe(true);
    });
  });

  describe('5. Backwards-Compatibility, Conflictdetectie & Systeemkaart-integratie', () => {
    it('migreert oude profielen met "opening-1-kleur": true transparant naar 4- of 5-kaart hoog', () => {
      const oudGroen: BiedSysteem = {
        ...groenBasis(),
        id: 'oud-groen',
        actieveFamilies: {
          'opening-1-kleur': true,
          'opening-1sa': true,
          stayman: true,
          herbiedingen: true,
        },
      };
      expect(isFamilieActiefVoorSysteem(oudGroen, 'opening-1-vierkaart-hoog', ALLE_BASIS_FAMILIES)).toBe(true);
      expect(isFamilieActiefVoorSysteem(oudGroen, 'opening-1-vijfkaart-hoog', ALLE_BASIS_FAMILIES)).toBe(false);

      const oudBlauw: BiedSysteem = {
        ...blauwBasis(),
        id: 'oud-blauw',
        actieveFamilies: {
          'opening-1-kleur': true,
          'opening-1sa': true,
          stayman: true,
          herbiedingen: true,
        },
        disabledRuleIds: ['opening-1h-4krt', 'opening-1s-4krt'],
      };
      expect(isFamilieActiefVoorSysteem(oudBlauw, 'opening-1-vijfkaart-hoog', ALLE_BASIS_FAMILIES)).toBe(true);
      expect(isFamilieActiefVoorSysteem(oudBlauw, 'opening-1-vierkaart-hoog', ALLE_BASIS_FAMILIES)).toBe(false);

      const { validatie } = resolveBiedSysteemRegels(oudBlauw);
      expect(validatie.isGeldig).toBe(true);
    });

    it('detecteert conflicten binnen alle nieuwe keuzegroepen en toont Montreal in hoofdkarakteristiek & UI', () => {
      const conflictProfiel: BiedSysteemProfiel = {
        ...blauwBasis(),
        id: 'conflict-1-stijl',
        ingebouwd: false,
        actieveFamilies: {
          ...blauwBasis().actieveFamilies,
          'opening-1-vijfkaart-hoog': true,
          'opening-1-montreal-4432': true,
          'minor-raises-natuurlijk': true,
          'inverted-minors': true,
          'major-raises-standaard': true,
          'bergen-raises': true,
          'checkback-nmf': true,
          'xy-sa': true,
        },
      };
      const conflicten = detecteerSysteemConflicten(conflictProfiel);
      expect(conflicten.some((c) => c.id === 'conflict-1-openingsstijl')).toBe(true);
      expect(conflicten.some((c) => c.id === 'conflict-minor-raises')).toBe(true);
      expect(conflicten.some((c) => c.id === 'conflict-major-raises')).toBe(true);
      expect(conflicten.some((c) => c.id === 'conflict-checkback-1sa')).toBe(true);

      const alleFasenIds = SYSTEEMKAART_FASEN.flatMap((f) => f.familieIds);
      for (const fam of ALLE_BASIS_FAMILIES) {
        expect(alleFasenIds).toContain(fam.id);
      }

      const h1 = SYSTEEMKAART_HOOFDSTUKKEN.find((h) => h.id === '1-niveau-antwoorden')!;
      expect(h1.familieIds).toEqual(
        expect.arrayContaining([
          'opening-1-vijfkaart-hoog',
          'opening-1-montreal-4432',
          'opening-1-vierkaart-hoog',
          'minor-raises-natuurlijk',
          'inverted-minors',
          'major-raises-standaard',
          'bergen-raises',
          'checkback-uit',
          'checkback-nmf',
          'xy-sa',
          'herbiedingen',
        ])
      );

      const eigen = store.kloneBiedSysteem('nbb-biedermeijer-blauw', 'Montreal Karakteristiek');
      const metMontreal = wisselFamilieInProfiel(eigen, 'opening-1-montreal-4432', true, store);
      const kar = berekenSysteemKarakteristiek(metMontreal, 'nl');
      expect(kar.belangrijksteConventies).toContain('Montreal (1♦ = 4+)');

      const html = renderToStaticMarkup(<ConventionManagerView />);
      expect(html).toContain('data-testid="json-familie-opening-1-montreal-4432"');
      expect(html).toContain('data-testid="json-familie-inverted-minors"');
      expect(html).toContain('data-testid="json-familie-bergen-raises"');
      expect(html).toContain('data-testid="json-familie-xy-sa"');
    });
  });
});
