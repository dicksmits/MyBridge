import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  berekenSpeelslagen,
  berekenVerliezers,
} from '../src/engine/evaluator';
import {
  bepaalBiedingMetJSON,
  evaluerenConditie,
} from '../src/engine/jsonBiddingEngine';
import { valideerBiedSysteemData } from '../src/engine/biddingValidator';
import {
  ALLE_BASIS_FAMILIES,
  ALLE_BASIS_REGELS,
  INGEBOUWDE_JSON_SYSTEMEN,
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

describe('Sessie 146 — 2-Openingen (Zwakke Twee, Zwakke Twee 5/6 + Semiforcing 2♦ + Ogust, Muiderberg)', () => {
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

  const ogustSysteem = (): BiedSysteem => {
    const base = blauwBasis();
    return {
      ...base,
      actieveFamilies: {
        ...base.actieveFamilies,
        'zwakke-twee': false,
        muiderberg: false,
        'zwakke-twee-5-6-ogust': true,
      },
    };
  };

  describe('1. Evaluator & Validator: berekenVerliezers en berekenSpeelslagen', () => {
    it('berekent verliezers (LTC) en speelslagen (playing tricks) zuiver en valideert bereiken', () => {
      // ♠ AKQJ94 (0 LTC, 6 tricks), ♥ AK3 (1 LTC, 2 tricks), ♦ K5 (1 LTC, 0.5 tricks), ♣ 42 (2 LTC, 0 tricks)
      const hand8HalfTricks = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Vrouw],
        [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Vijf],
        [Kleur.Klaveren, Rang.Vier], [Kleur.Klaveren, Rang.Twee],
      ]);
      expect(berekenVerliezers(hand8HalfTricks)).toBe(4);
      expect(berekenSpeelslagen(hand8HalfTricks)).toBe(8.5);

      expect(
        evaluerenConditie(
          { speelslagen: { min: 8, max: 9 }, verliezers: { max: 5 } },
          basisContext(),
          hand8HalfTricks
        )
      ).toBe(true);

      expect(
        evaluerenConditie(
          { speelslagen: { min: 9, max: 10 } },
          basisContext(),
          hand8HalfTricks
        )
      ).toBe(false);

      const invalideValidatie = valideerBiedSysteemData({
        families: ALLE_BASIS_FAMILIES,
        regels: [
          {
            id: 'test-invalid-range',
            naam: 'Invalid',
            familieId: 'zwakke-twee',
            biedFase: 'opening',
            prioriteit: 50,
            condities: {
              speelslagen: { min: 9, max: 7 },
              verliezers: { min: 6, max: 4 },
            },
            bod: '2H',
            standaardActief: true,
          },
        ],
      });
      expect(invalideValidatie.isGeldig).toBe(false);
      expect(invalideValidatie.fouten.some((f) => f.includes('speelslagen'))).toBe(true);
      expect(invalideValidatie.fouten.some((f) => f.includes('verliezers'))).toBe(true);
    });
  });

  describe('2. Klassieke Zwakke Twee (zwakke-twee.json): openingen en volledige antwoorden', () => {
    const zwakke2HHand = maakHand([
      [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Vier],
      [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Tien],
      [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Vijf], [Kleur.Harten, Rang.Twee],
      [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Zeven], [Kleur.Ruiten, Rang.Drie],
      [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Zes],
    ]); // 8 HCP, 6♥

    it('opent 2♥, ondersteunt directe steun 3♥/4♥, nieuwe kleur op 2/3-niveau (12+ HCP) en 2SA vraagbod + antwoorden', () => {
      const sys = blauwBasis();
      expect(bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, basisContext(), zwakke2HHand).bod).toBe('2H');

      const ctxNa2H = basisContext([
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
      ]);

      // Preemptieve steun 3♥ (3+ troef, 7 HCP)
      const handSteun3H = maakHand([
        [Kleur.Schoppen, Rang.Zeven], [Kleur.Schoppen, Rang.Vier], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Zes], [Kleur.Ruiten, Rang.Vier], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Acht], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Drie],
      ]); // 7 HCP, 3♥
      expect(bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa2H, handSteun3H).bod).toBe('3H');

      // 4♥ met 4+ troef (8 HCP)
      const handSteun4H = maakHand([
        [Kleur.Schoppen, Rang.Zeven], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Zes], [Kleur.Ruiten, Rang.Vier], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Acht], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Drie],
      ]); // 8 HCP, 4♥
      expect(bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa2H, handSteun4H).bod).toBe('4H');

      // Natuurlijke nieuwe kleur 2♠ (13 HCP, 5+ ♠, forcing 1 ronde)
      const handNieuw2S = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Vier], [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Zes], [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Twee],
      ]); // 13 HCP, 5♠
      const res2S = bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa2H, handNieuw2S);
      expect(res2S.bod).toBe('2S');
      expect(res2S.gekozenRegel?.forcingStatus).toBe('forcing-1-ronde');

      // 2SA forcing vraagbod (16 HCP)
      const hand2SA = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Zes], [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Twee],
      ]); // 17 HCP
      const res2SA = bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa2H, hand2SA);
      expect(res2SA.bod).toBe('2SA');
      expect(res2SA.gekozenRegel?.alert).toBe(true);

      // Antwoord van openaar na 2SA: minimum (6-7 HCP) herhaalt 3♥; maximum met ♦A/K toont 3♦ feature
      const ctxNa2SA = basisContext([
        ...ctxNa2H.biedverloop,
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.SansAtout },
        { type: BodType.Pas },
      ]);
      const openerMin = maakHand([
        [Kleur.Schoppen, Rang.Zes], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Tien],
        [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Vijf], [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Zeven], [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Zes],
      ]); // 6 HCP
      expect(bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa2SA, openerMin).bod).toBe('3H');

      const openerMaxFeatureRuiten = maakHand([
        [Kleur.Schoppen, Rang.Zes], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Tien],
        [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Vijf], [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Zeven], [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Zes],
      ]); // 9 HCP met ♦A feature
      expect(bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa2SA, openerMaxFeatureRuiten).bod).toBe('3D');
    });
  });

  describe('3. Zwakke Twee 5/6 + Semiforcing 2♦ + Ogust (zwakke-twee-5-6-ogust.json)', () => {
    it('opent semiforcing 2♦ met 8-9 speelslagen, gebruikt 2♥ relais (0-7 HCP) en positieve antwoorden (8+ HCP)', () => {
      const sys = ogustSysteem();

      const semi2D_8Tricks_Harten = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Vrouw],
        [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Zes], [Kleur.Ruiten, Rang.Vijf],
        [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Twee],
      ]); // 15 HCP, 6♥, 8 speelslagen

      const semi2D_9Tricks_Schoppen = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Vrouw],
        [Kleur.Schoppen, Rang.Tien], [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Vijf],
        [Kleur.Klaveren, Rang.Vier], [Kleur.Klaveren, Rang.Twee],
      ]); // 20 HCP, 6♠, 9 speelslagen

      expect(bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, basisContext(), semi2D_8Tricks_Harten).bod).toBe('2D');
      expect(bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, basisContext(), semi2D_9Tricks_Schoppen).bod).toBe('2D');

      const ctxNa2D = basisContext([
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Ruiten },
        { type: BodType.Pas },
      ]);

      // 0-7 HCP -> 2♥ relais
      const zwakkeAntwoorder = maakHand([
        [Kleur.Schoppen, Rang.Zeven], [Kleur.Schoppen, Rang.Vier], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Vijf], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Vier], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Drie],
      ]); // 3 HCP
      const relayRes = bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa2D, zwakkeAntwoorder);
      expect(relayRes.bod).toBe('2H');
      expect(relayRes.gekozenRegel?.alert).toBe(true);

      // 8+ HCP positief -> 2SA (evenwichtig) / 3♣ (5+ ♣) / 3♦ (5+ ♦)
      const pos2SA = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Vier], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Zeven], [Kleur.Ruiten, Rang.Vier], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Drie],
      ]); // 9 HCP evenwichtig
      expect(bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa2D, pos2SA).bod).toBe('2SA');

      const pos3C = maakHand([
        [Kleur.Schoppen, Rang.Vier], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Zeven], [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Aas], [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Acht], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Twee],
      ]); // 10 HCP, 5♣
      expect(bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa2D, pos3C).bod).toBe('3C');

      // Na 2♦ - 2♥ herbiedt openaar: 3♥ (8 slagen ♥), 4♠ (9 slagen ♠ -> manche forceren) en 2♠ (8 slagen ♠ -> pasbaar)
      const ctxNa2HRelais = basisContext([
        ...ctxNa2D.biedverloop,
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
      ]);
      expect(bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa2HRelais, semi2D_8Tricks_Harten).bod).toBe('3H');
      expect(bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa2HRelais, semi2D_9Tricks_Schoppen).bod).toBe('4S');

      const semi2D_8Tricks_Schoppen = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Vrouw],
        [Kleur.Schoppen, Rang.Tien], [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Zes], [Kleur.Ruiten, Rang.Vijf],
        [Kleur.Klaveren, Rang.Vier], [Kleur.Klaveren, Rang.Twee],
      ]); // 16 HCP, 6♠, 8 speelslagen
      expect(bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa2HRelais, semi2D_8Tricks_Schoppen).bod).toBe('2S');

      // Antwoorder mag passen na 2♦ - 2♥ - 2♠ met bust
      const ctxNa2S = basisContext([
        ...ctxNa2HRelais.biedverloop,
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Schoppen },
        { type: BodType.Pas },
      ]);
      expect(bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa2S, zwakkeAntwoorder).bod).toBe('PAS');
    });

    it('opent zwakke 2♥/2♠ met 5- of 6-kaart (5-9 HCP) conform Regel van 2 en 3 (max 6 NV / max 5 V)', () => {
      const sys = ogustSysteem();

      // 6 verliezers (6-4-2-1, 8 HCP): wel 2♠ niet-kwetsbaar, PAS kwetsbaar
      const hand6Verliezers = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Negen],
        [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vier], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Vier], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Twee],
      ]);
      expect(berekenVerliezers(hand6Verliezers)).toBe(6);
      expect(
        bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, basisContext([], { wij: false, zij: false }), hand6Verliezers).bod
      ).toBe('2S');
      expect(
        bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, basisContext([], { wij: true, zij: false }), hand6Verliezers).bod
      ).toBe('PAS');

      // 5 verliezers (5-kaart ♥ + 5-4-4-0 / 6-4-3-0, 9 HCP): opent ook kwetsbaar
      const hand5Verliezers5Krt = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Vier], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Drie], [Kleur.Klaveren, Rang.Twee],
      ]); // 0♥ (0), ♠ KQxxx (1), ♦ Qxxx (2), ♣ Qxxx (2) = 5 losers, 5♠, 9 HCP
      expect(berekenVerliezers(hand5Verliezers5Krt)).toBe(5);
      expect(
        bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, basisContext([], { wij: true, zij: true }), hand5Verliezers5Krt).bod
      ).toBe('2S');
    });

    it('ondersteunt 2SA Ogust vraagbod, alle vijf antwoorden (3♣/3♦/3♥/3♠/3SA) en vervolgbiedingen van de 2SA-vrager', () => {
      const sys = ogustSysteem();
      const ctxNa2S = basisContext([
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Schoppen },
        { type: BodType.Pas },
      ]);

      const vrager16 = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Tien], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Vijf],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Twee],
      ]); // 18 HCP, 3♠
      const res2SA = bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa2S, vrager16);
      expect(res2SA.bod).toBe('2SA');
      expect(res2SA.gekozenRegel?.alert).toBe(true);

      const ctxNa2SA = basisContext([
        ...ctxNa2S.biedverloop,
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.SansAtout },
        { type: BodType.Pas },
      ]);

      // 3♣ = 5-kaart + 5-7 HCP
      const h5Zwak = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Vier], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Drie], [Kleur.Klaveren, Rang.Twee],
      ]); // 6 HCP, 5♠
      expect(bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa2SA, h5Zwak).bod).toBe('3C');

      // 3♦ = 6-kaart + 5-7 HCP
      const h6Zwak = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vier], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Drie], [Kleur.Klaveren, Rang.Twee],
      ]); // 6 HCP, 6♠
      expect(bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa2SA, h6Zwak).bod).toBe('3D');

      // 3♥ = 5-kaart + 8-9 HCP
      const h5Sterk = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Vier], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Drie], [Kleur.Klaveren, Rang.Twee],
      ]); // 8 HCP, 5♠
      expect(bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa2SA, h5Sterk).bod).toBe('3H');

      // 3♠ = 6-kaart + 8-9 HCP (niet AKV)
      const h6Sterk = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vier], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Drie], [Kleur.Klaveren, Rang.Twee],
      ]); // 8 HCP, 6♠
      expect(bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa2SA, h6Sterk).bod).toBe('3S');

      // 3SA = solide 6-kaart met A, K, V + 9 HCP (hogere prioriteit dan 3♠)
      const h6SolideAKQ = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Vrouw],
        [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vier], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Zes], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Vier], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Twee],
      ]); // 9 HCP, 6♠ met A-K-Q
      expect(bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa2SA, h6SolideAKQ).bod).toBe('3SA');

      // Vervolgbieding van de 2SA-vrager na 3♣ (15-17 HCP -> 3♠ signoff) en na 3♠ (18 HCP -> 4♠)
      const vrager15 = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Tien], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Vijf],
        [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Twee],
      ]); // 16 HCP, 3♠
      const ctxNa3C = basisContext([
        ...ctxNa2SA.biedverloop,
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Klaveren },
        { type: BodType.Pas },
      ]);
      expect(bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa3C, vrager15).bod).toBe('3S');

      const ctxNa3S = basisContext([
        ...ctxNa2SA.biedverloop,
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Schoppen },
        { type: BodType.Pas },
      ]);
      expect(bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa3S, vrager16).bod).toBe('4S');
    });
  });

  describe('4. Exclusieve groep twee-openingen, sterke-2klaver onafhankelijk, systeemkaart & conflictwaarschuwing', () => {
    it('dwingt wederzijdse uitsluiting af binnen twee-openingen en laat sterke-2klaver ongemoeid', () => {
      const kloon = store.kloneBiedSysteem('nbb-biedermeijer-blauw', 'Ogust Test Systeem');
      const metOgust = wisselFamilieInProfiel(kloon, 'zwakke-twee-5-6-ogust', true, store);
      expect(metOgust.actieveFamilies['zwakke-twee-5-6-ogust']).toBe(true);
      expect(metOgust.actieveFamilies['zwakke-twee']).toBe(false);
      expect(metOgust.actieveFamilies['muiderberg']).toBe(false);
      expect(metOgust.actieveFamilies['sterke-2klaver']).toBe(true);
      expect(detecteerSysteemConflicten(metOgust)).toEqual([]);

      const metMuiderberg = wisselFamilieInProfiel(metOgust, 'muiderberg', true, store);
      expect(metMuiderberg.actieveFamilies['muiderberg']).toBe(true);
      expect(metMuiderberg.actieveFamilies['zwakke-twee-5-6-ogust']).toBe(false);
      expect(metMuiderberg.actieveFamilies['zwakke-twee']).toBe(false);
      expect(metMuiderberg.actieveFamilies['sterke-2klaver']).toBe(true);

      // Handmatige dubbeling binnen twee-openingen triggert conflict-2-openingen
      const conflictProfiel: BiedSysteem = {
        ...kloon,
        actieveFamilies: {
          ...kloon.actieveFamilies,
          'zwakke-twee': true,
          'zwakke-twee-5-6-ogust': true,
        },
      };
      const conflicten = detecteerSysteemConflicten(conflictProfiel);
      expect(conflicten.some((c) => c.id === 'conflict-2-openingen')).toBe(true);

      // Systeemkaart hoofdstuk & fasen & karakteristiek & UI
      const h2 = SYSTEEMKAART_HOOFDSTUKKEN.find((h) => h.id === '2-niveau-preemptief')!;
      expect(h2.familieIds).toContain('zwakke-twee-5-6-ogust');
      const f3 = SYSTEEMKAART_FASEN.find((f) => f.id === 'volgbiedingen-preempts')!;
      expect(f3.familieIds).toContain('zwakke-twee-5-6-ogust');
      expect(berekenSysteemKarakteristiek(metOgust, 'nl').tweeOpeningen).toContain('Ogust');

      const html = renderToStaticMarkup(
        <ConventionManagerView
          initieleWeergave="detail"
          geselecteerdJsonSysteemId={metOgust.id}
          initieelDetailTab="2-niveau-preemptief"
        />
      );
      expect(html).toContain('data-testid="json-familie-zwakke-twee-5-6-ogust"');
    });
  });

  describe('5. RKCB Queen Ask vervolg: nieuwe kleur = wel Vrouw + die Heer, 5SA = wel Vrouw zonder Heer', () => {
    it('onderscheidt 5SA (wel ♥V zonder buitenheer) en nieuwe kleur 5♠ (wel ♥V + ♠H) na Queen Ask 5♦', () => {
      const sys = blauwBasis();
      const ctxNaQueenAsk5D = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 4, kleur: BiedKleur.SansAtout },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 5, kleur: BiedKleur.Klaveren },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 5, kleur: BiedKleur.Ruiten },
        { type: BodType.Pas },
      ]);

      const metVrouwZonderHeer = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Vijf], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Twee],
      ]); // ♥V, geen enkele Heer -> 5SA
      expect(bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNaQueenAsk5D, metVrouwZonderHeer).bod).toBe('5SA');

      const metVrouwEnSchoppenHeer = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Vijf], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Twee],
      ]); // ♥V + ♠H -> 5♠
      expect(bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNaQueenAsk5D, metVrouwEnSchoppenHeer).bod).toBe('5S');
    });
  });
});
