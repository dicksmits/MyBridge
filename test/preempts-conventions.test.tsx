import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { berekenVerliezers } from '../src/engine/evaluator';
import {
  bepaalBiedingMetJSON,
  isFamilieActiefVoorSysteem,
} from '../src/engine/jsonBiddingEngine';
import {
  ALLE_BASIS_FAMILIES,
  ALLE_BASIS_REGELS,
  INGEBOUWDE_JSON_SYSTEMEN,
  resolveBiedSysteemRegels,
} from '../src/data/bidding';
import {
  SYSTEEMKAART_HOOFDSTUKKEN,
  berekenSysteemKarakteristiek,
} from '../src/engine/systemCardHelpers';
import {
  ConventionManagerView,
  SYSTEEMKAART_FASEN,
  detecteerSysteemConflicten,
  wisselFamilieInProfiel,
} from '../src/ui/components/ConventionManagerView';
import { UserBiddingSystemStore } from '../src/storage/userBiddingSystemStore';
import { setActiefJsonSysteem } from '../src/engine/biddingEngine';
import type { BiedSysteem } from '../src/engine/biddingSchema';
import { BodType, Kleur as BiedKleur, type BiedContext, type Bieding } from '../src/types/bidding';
import { Kleur, Rang, type Hand, type Kaart } from '../src/types/cards';

function k(kleur: Kleur, rang: Rang): Kaart {
  return { kleur, rang };
}

function maakHand(kaarten: Array<[Kleur, Rang]>): Hand {
  return kaarten.map(([kleur, rang]) => k(kleur, rang));
}

function basisContext(
  biedverloop: Bieding[] = [],
  kwetsbaarheid: { wij: boolean; zij: boolean } = { wij: false, zij: false }
): BiedContext {
  return {
    biedverloop,
    isAanBod: true,
    isGedoubleerd: false,
    isRegedoubleerd: false,
    kwetsbaarheid,
  };
}

describe('Sessie 147 — Preëmpts: Normaal vs. Agressief (exclusieveGroep "preempts")', () => {
  const localStorageMock = (() => {
    let opslag: Record<string, string> = {};
    return {
      getItem: (sleutel: string) => opslag[sleutel] ?? null,
      setItem: (sleutel: string, waarde: string) => {
        opslag[sleutel] = waarde;
      },
      removeItem: (sleutel: string) => {
        delete opslag[sleutel];
      },
      clear: () => {
        opslag = {};
      },
      key: (index: number) => Object.keys(opslag)[index] ?? null,
      get length() {
        return Object.keys(opslag).length;
      },
    } as Storage;
  })();

  let store: UserBiddingSystemStore;

  beforeEach(() => {
    const doel = typeof window !== 'undefined' ? window : globalThis;
    Object.defineProperty(doel, 'localStorage', {
      value: localStorageMock,
      writable: true,
      configurable: true,
    });
    localStorageMock.clear();
    store = new UserBiddingSystemStore(localStorageMock);
    setActiefJsonSysteem('nbb-biedermeijer-blauw');
  });

  afterEach(() => {
    localStorageMock.clear();
    setActiefJsonSysteem('nbb-biedermeijer-groen');
  });

  const blauwBasis = (): BiedSysteem =>
    JSON.parse(
      JSON.stringify(INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'nbb-biedermeijer-blauw')!)
    ) as BiedSysteem;

  const agressiefSysteem = (): BiedSysteem => {
    const base = blauwBasis();
    return {
      ...base,
      actieveFamilies: {
        ...base.actieveFamilies,
        'preempts-normaal': false,
        'preempts-agressief': true,
      },
    };
  };

  describe('1. Normale Preëmpts (preempts-normaal.json): 3- en 4-openingen & antwoorden', () => {
    it('opent 3♥/3♣ met 7+ kaart (6-10 HCP) met behoud van legacy regel-IDs, en 4♠/4♦ met 8+ kaart (6-10 HCP)', () => {
      const sys = blauwBasis();

      const hand3H = maakHand([
        [Kleur.Schoppen, Rang.Vier], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Tien],
        [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Vijf], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Zes],
        [Kleur.Klaveren, Rang.Acht], [Kleur.Klaveren, Rang.Drie],
      ]); // 7 HCP, 7♥
      const res3H = bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, basisContext(), hand3H);
      expect(res3H.bod).toBe('3H');
      expect(res3H.gekozenRegel?.id).toBe('preempt-3h-harten');

      const hand3C = maakHand([
        [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Vijf],
        [Kleur.Klaveren, Rang.Aas], [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Tien],
        [Kleur.Klaveren, Rang.Acht], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Vier], [Kleur.Klaveren, Rang.Twee],
      ]); // 8 HCP, 7♣
      const res3C = bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, basisContext(), hand3C);
      expect(res3C.bod).toBe('3C');
      expect(res3C.gekozenRegel?.id).toBe('preempt-3c-klaveren');

      const hand4S = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Boer],
        [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Zeven], [Kleur.Schoppen, Rang.Vijf],
        [Kleur.Schoppen, Rang.Drie], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Vijf],
      ]); // 6 HCP, 8♠
      expect(bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, basisContext(), hand4S).bod).toBe('4S');

      const hand4D = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Tien],
        [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Zes],
        [Kleur.Ruiten, Rang.Vier], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Vijf],
      ]); // 9 HCP, 8♦ (Zar > 25) -> moet toch 4♦ openen
      expect(bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, basisContext(), hand4D).bod).toBe('4D');
    });

    it('ondersteunt steun (4♣ preëmptief, 4♥/5♣ manche), 3SA met stoppers, forcing nieuwe kleur (15+ HCP), 4SA slemvraag en PAS', () => {
      const sys = blauwBasis();

      const ctxNa3C = basisContext([
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Klaveren },
        { type: BodType.Pas },
      ]);

      // 4♣ preëmptieve steun (< 13 HCP, 4+ ♣)
      const steun4C = maakHand([
        [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Vijf], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Zeven], [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Drie],
      ]); // 8 HCP, 4♣
      expect(bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa3C, steun4C).bod).toBe('4C');

      // 5♣ manche met 3+ ♣, 15 HCP en singleton ♥ (geen 3SA)
      const manche5C = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Vijf],
        [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Acht], [Kleur.Klaveren, Rang.Vier],
      ]); // 15 HCP, 4♣, singleton ♥
      expect(bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa3C, manche5C).bod).toBe('5C');

      // 3SA na 3♣ met 15-19 HCP en stoppers in de overige 3 kleuren
      const hand3SANa3C = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Acht], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Drie],
      ]); // 15 HCP, stoppers ♠/♥/♦
      expect(bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa3C, hand3SANa3C).bod).toBe('3SA');

      const ctxNa3H = basisContext([
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
      ]);

      // 4♥ met 3+ ♥ en 14 HCP
      const hand4H14 = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Vier],
      ]); // 14 HCP, 3♥
      expect(bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa3H, hand4H14).bod).toBe('4H');

      // 4♥ blokkade met 4+ ♥ en 6 HCP
      const hand4HBlok = maakHand([
        [Kleur.Schoppen, Rang.Zeven], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Zes], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Vier],
      ]); // 6 HCP, 4♥
      expect(bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa3H, hand4HBlok).bod).toBe('4H');

      // 3SA na 3♥ met 16-19 HCP evenwichtig en stoppers in de overige 3 kleuren
      const hand3SANa3H = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Aas], [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Vier],
      ]); // 16 HCP, 4432, stoppers ♠/♦/♣
      expect(bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa3H, hand3SANa3H).bod).toBe('3SA');

      // Nieuwe kleur 3♠ na 3♥ (15+ HCP, goede 5+ ♠, forcing 1 ronde)
      const handNieuw3S = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Vrouw],
        [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Vijf],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Zes], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Drie],
      ]); // 17 HCP, 5♠
      const res3S = bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa3H, handNieuw3S);
      expect(res3S.bod).toBe('3S');
      expect(res3S.gekozenRegel?.forcingStatus).toBe('forcing-1-ronde');

      // 4SA slemvraag na 3♥ (18-20+ HCP met snelle controles)
      const hand4SA = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Vier],
      ]); // 20 HCP, 2 Azen + 3 Heren
      const res4SA = bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa3H, hand4SA);
      expect(res4SA.bod).toBe('4SA');

      // PAS op zwakke misfit-hand
      const handPas = maakHand([
        [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Vijf],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Zeven], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Zes],
        [Kleur.Klaveren, Rang.Vier], [Kleur.Klaveren, Rang.Twee],
      ]); // 6 HCP, 1♥
      expect(bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa3H, handPas).bod).toBe('PAS');
    });
  });

  describe('2. Agressieve Preëmpts (preempts-agressief.json): kwetsbaarheid & +2 HCP partner-kalibratie', () => {
    it('opent niet-kwetsbaar met 6-kaart (5-9 HCP, max 6 verliezers) en past kwetsbaar met dezelfde hand', () => {
      const sys = agressiefSysteem();

      const hand6Kaart5Hcp6Ltc = maakHand([
        [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Negen],
        [Kleur.Schoppen, Rang.Zeven], [Kleur.Schoppen, Rang.Vier], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Vier],
        [Kleur.Harten, Rang.Drie], [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Zes],
      ]); // 5 HCP, 6♠, 6 verliezers (2+2+1+1)
      expect(berekenVerliezers(hand6Kaart5Hcp6Ltc)).toBe(6);

      expect(
        bepaalBiedingMetJSON(
          sys,
          ALLE_BASIS_REGELS,
          ALLE_BASIS_FAMILIES,
          basisContext([], { wij: false, zij: false }),
          hand6Kaart5Hcp6Ltc
        ).bod
      ).toBe('3S');

      expect(
        bepaalBiedingMetJSON(
          sys,
          ALLE_BASIS_REGELS,
          ALLE_BASIS_FAMILIES,
          basisContext([], { wij: true, zij: false }),
          hand6Kaart5Hcp6Ltc
        ).bod
      ).toBe('PAS');
    });

    it('opent kwetsbaar 3♥ met degelijke 7-kaart (6-10 HCP, max 5 verliezers) en 4♠ (NV 7/8-kaart 5-10 HCP vs V 8-kaart 6-10 HCP)', () => {
      const sys = agressiefSysteem();

      const hand7Harten5Ltc = maakHand([
        [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Negen],
        [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Vijf], [Kleur.Harten, Rang.Drie], [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Vier], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Zes],
      ]); // 9 HCP, 7♥, 5 verliezers (1+1+2+1)
      expect(berekenVerliezers(hand7Harten5Ltc)).toBe(5);
      expect(
        bepaalBiedingMetJSON(
          sys,
          ALLE_BASIS_REGELS,
          ALLE_BASIS_FAMILIES,
          basisContext([], { wij: true, zij: true }),
          hand7Harten5Ltc
        ).bod
      ).toBe('3H');

      // 8-kaart 5 HCP opent wel 4♠ niet-kwetsbaar, niet kwetsbaar
      const hand8Schoppen5Hcp = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Tien],
        [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Zeven], [Kleur.Schoppen, Rang.Vijf],
        [Kleur.Schoppen, Rang.Drie], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Zes],
        [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Drie],
      ]); // 5 HCP, 8♠
      expect(
        bepaalBiedingMetJSON(
          sys,
          ALLE_BASIS_REGELS,
          ALLE_BASIS_FAMILIES,
          basisContext([], { wij: false, zij: true }),
          hand8Schoppen5Hcp
        ).bod
      ).toBe('4S');
      expect(
        bepaalBiedingMetJSON(
          sys,
          ALLE_BASIS_REGELS,
          ALLE_BASIS_FAMILIES,
          basisContext([], { wij: true, zij: false }),
          hand8Schoppen5Hcp
        ).bod
      ).toBe('PAS');

      // 7-kaart 10 HCP niet-kwetsbaar -> 4♠ in agressief
      const hand7Schoppen10Hcp = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Negen],
        [Kleur.Schoppen, Rang.Zeven], [Kleur.Schoppen, Rang.Vijf], [Kleur.Schoppen, Rang.Drie], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Zes], [Kleur.Ruiten, Rang.Drie], [Kleur.Ruiten, Rang.Twee],
      ]); // 10 HCP, 7♠, 5 verliezers (1+2+2+0)
      expect(
        bepaalBiedingMetJSON(
          sys,
          ALLE_BASIS_REGELS,
          ALLE_BASIS_FAMILIES,
          basisContext([], { wij: false, zij: false }),
          hand7Schoppen10Hcp
        ).bod
      ).toBe('4S');
    });

    it('kalibreert partner-antwoorden +2 HCP zwaarder voor de manche na een niet-kwetsbare 3-opening (14 HCP past NV, 16 HCP biedt 4♥ NV; 14 HCP biedt 4♥ V)', () => {
      const sys = agressiefSysteem();
      const verloop3H: Bieding[] = [
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
      ];

      const hand14Hcp3H = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Vier],
      ]); // 14 HCP, 3♥

      // Niet-kwetsbaar: 14 HCP met 3-kaart steun is niet genoeg voor 4♥ (+2 HCP drempel = 16+)
      expect(
        bepaalBiedingMetJSON(
          sys,
          ALLE_BASIS_REGELS,
          ALLE_BASIS_FAMILIES,
          basisContext(verloop3H, { wij: false, zij: false }),
          hand14Hcp3H
        ).bod
      ).toBe('PAS');

      // Kwetsbaar: 14 HCP met 3-kaart steun biedt wel 4♥
      expect(
        bepaalBiedingMetJSON(
          sys,
          ALLE_BASIS_REGELS,
          ALLE_BASIS_FAMILIES,
          basisContext(verloop3H, { wij: true, zij: true }),
          hand14Hcp3H
        ).bod
      ).toBe('4H');

      // Niet-kwetsbaar met 16 HCP en 3♥: biedt wel 4♥
      const hand16Hcp3HExact = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Vier],
      ]); // 4 + 3 + 7 + 2 = 16 HCP, 3♥
      expect(
        bepaalBiedingMetJSON(
          sys,
          ALLE_BASIS_REGELS,
          ALLE_BASIS_FAMILIES,
          basisContext(verloop3H, { wij: false, zij: false }),
          hand16Hcp3HExact
        ).bod
      ).toBe('4H');
    });
  });

  describe('3. Backwards-compatibility, exclusieveGroep "preempts", systeemkaart & conflictwaarschuwing', () => {
    it('migreert een oud profiel met actieveFamilies["preempts"]: true transparant naar preempts-normaal', () => {
      const legacyProfiel: BiedSysteem = {
        ...blauwBasis(),
        actieveFamilies: {
          'opening-1-kleur': true,
          'opening-1sa': true,
          preempts: true,
        },
      };
      delete legacyProfiel.actieveFamilies['preempts-normaal'];
      delete legacyProfiel.actieveFamilies['preempts-agressief'];

      expect(isFamilieActiefVoorSysteem(legacyProfiel, 'preempts-normaal', ALLE_BASIS_FAMILIES)).toBe(true);
      expect(isFamilieActiefVoorSysteem(legacyProfiel, 'preempts-agressief', ALLE_BASIS_FAMILIES)).toBe(false);

      const { validatie, regels } = resolveBiedSysteemRegels(legacyProfiel);
      expect(validatie.isGeldig).toBe(true);
      expect(regels.some((r) => r.id === 'preempt-3h-harten')).toBe(true);
      expect(regels.some((r) => r.familieId === 'preempts-agressief')).toBe(false);
    });

    it('dwingt wederzijdse uitsluiting af binnen exclusieveGroep "preempts", waarschuwt bij dubbele activatie en rendert in UI', () => {
      const kloon = store.kloneBiedSysteem('nbb-biedermeijer-blauw', 'Agressieve Preempt Test');
      expect(kloon.actieveFamilies['preempts-normaal']).toBe(true);
      expect(kloon.actieveFamilies['preempts-agressief']).toBe(false);

      const metAgressief = wisselFamilieInProfiel(kloon, 'preempts-agressief', true, store);
      expect(metAgressief.actieveFamilies['preempts-agressief']).toBe(true);
      expect(metAgressief.actieveFamilies['preempts-normaal']).toBe(false);
      expect(detecteerSysteemConflicten(metAgressief)).toEqual([]);

      const conflictProfiel: BiedSysteem = {
        ...kloon,
        actieveFamilies: {
          ...kloon.actieveFamilies,
          'preempts-normaal': true,
          'preempts-agressief': true,
        },
      };
      const conflicten = detecteerSysteemConflicten(conflictProfiel);
      expect(conflicten.some((c) => c.id === 'conflict-preempts')).toBe(true);

      const h2 = SYSTEEMKAART_HOOFDSTUKKEN.find((h) => h.id === '2-niveau-preemptief')!;
      expect(h2.familieIds).toContain('preempts-normaal');
      expect(h2.familieIds).toContain('preempts-agressief');
      expect(h2.familieIds).not.toContain('preempts');

      const f3 = SYSTEEMKAART_FASEN.find((f) => f.id === 'volgbiedingen-preempts')!;
      expect(f3.familieIds).toContain('preempts-normaal');
      expect(f3.familieIds).toContain('preempts-agressief');
      expect(f3.familieIds).not.toContain('preempts');

      expect(berekenSysteemKarakteristiek(metAgressief, 'nl').belangrijksteConventies).toContain(
        'Agressieve preëmpts'
      );

      const html = renderToStaticMarkup(
        <ConventionManagerView
          initieleWeergave="detail"
          geselecteerdJsonSysteemId={metAgressief.id}
          initieelDetailTab="2-niveau-preemptief"
        />
      );
      expect(html).toContain('data-testid="json-familie-preempts-normaal"');
      expect(html).toContain('data-testid="json-familie-preempts-agressief"');
    });
  });
});
