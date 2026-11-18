import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  bepaalVastgesteldeTroef,
  bepaalBiedingMetJSON,
  evaluerenConditie,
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
  wisselFamilieOptieInProfiel,
} from '../src/engine/systemCardHelpers';
import {
  ConventionManagerView,
  SYSTEEMKAART_FASEN,
  detecteerSysteemConflicten,
  wisselFamilieInProfiel,
} from '../src/ui/components/ConventionManagerView';
import { UserBiddingSystemStore } from '../src/storage/userBiddingSystemStore';
import { setActiefJsonSysteem } from '../src/engine/biddingEngine';
import type { BiedSysteem, BiedRegel } from '../src/engine/biddingSchema';
import { BodType, Kleur as BiedKleur, type BiedContext, type Bieding } from '../src/types/bidding';
import { Kleur, Rang, type Hand, type Kaart } from '../src/types/cards';

function k(kleur: Kleur, rang: Rang): Kaart {
  return { kleur, rang };
}

function maakHand(kaarten: Array<[Kleur, Rang]>): Hand {
  return kaarten.map(([kleur, rang]) => k(kleur, rang));
}

function basisContext(biedverloop: Bieding[] = []): BiedContext {
  return {
    biedverloop,
    isAanBod: true,
    isGedoubleerd: false,
    isRegedoubleerd: false,
    kwetsbaarheid: { wij: false, zij: false },
  };
}

describe('Sessie 145 — Vier universele slem-conventies (RKCB, Klassiek Blackwood, Avarelli, Gerber)', () => {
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

  describe('1. Engine-helpers: bepaalVastgesteldeTroef, evaluerenConditie & backwards-compatibility', () => {
    it('bepaalt de vastgestelde troefkleur uit het biedverloop vóór 4SA/5SA', () => {
      const ctxHarten = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
      ]);
      expect(bepaalVastgesteldeTroef(ctxHarten)).toBe(Kleur.Harten);

      // 5D keycard-antwoord na 4SA mag de eerder vastgestelde harten-troef niet overschrijven
      const ctxNa4sa5d = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 4, kleur: BiedKleur.SansAtout },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 5, kleur: BiedKleur.Ruiten },
        { type: BodType.Pas },
      ]);
      expect(bepaalVastgesteldeTroef(ctxNa4sa5d)).toBe(Kleur.Harten);

      // Zonder fit (bijv. 1SA - 4SA) is er geen vastgestelde troefkleur
      const ctxSa = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout },
        { type: BodType.Pas },
      ]);
      expect(bepaalVastgesteldeTroef(ctxSa)).toBeNull();
    });

    it('evalueert familieOptie, keycards, heeftTroefHeer en heeftTroefVrouw correct', () => {
      const handMetTroefHeerEnVrouw = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Drie], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Tien], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Twee],
      ]); // 2 Azen + ♥H => 3 keycards in ♥, ♥V aanwezig

      const ctxHarten = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
      ]);

      expect(
        evaluerenConditie(
          { keycards: { min: 3, max: 3 }, heeftTroefHeer: true, heeftTroefVrouw: true },
          ctxHarten,
          handMetTroefHeerEnVrouw
        )
      ).toBe(true);

      expect(
        evaluerenConditie(
          { keycards: { min: 2, max: 2 } },
          ctxHarten,
          handMetTroefHeerEnVrouw
        )
      ).toBe(false);

      const dummyRegel: BiedRegel = {
        id: 'test-rkcb-optie',
        naam: 'Test',
        familieId: 'rkcb',
        biedFase: 'slem',
        prioriteit: 90,
        condities: { familieOptie: { variant: '3041' } },
        bod: '5C',
        standaardActief: true,
      };
      const sysDefault = blauwBasis(); // variant 1430
      const sys3041: BiedSysteem = {
        ...sysDefault,
        familieKeuzes: { rkcb: { variant: '3041' } },
      };

      expect(
        evaluerenConditie(dummyRegel.condities, ctxHarten, handMetTroefHeerEnVrouw, undefined, {
          systeem: sysDefault,
          regel: dummyRegel,
          basisFamilies: ALLE_BASIS_FAMILIES,
        })
      ).toBe(false);

      expect(
        evaluerenConditie(dummyRegel.condities, ctxHarten, handMetTroefHeerEnVrouw, undefined, {
          systeem: sys3041,
          regel: dummyRegel,
          basisFamilies: ALLE_BASIS_FAMILIES,
        })
      ).toBe(true);
    });

    it('behandelt een oud profiel met alleen actieveFamilies["blackwood-rkc"]: true backwards-compatible als rkcb', () => {
      const legacyProfiel: BiedSysteem = {
        id: 'oud-profiel',
        naam: 'Oud Gebruikersprofiel',
        ingebouwd: false,
        actieveFamilies: {
          'opening-1-kleur': true,
          'blackwood-rkc': true,
          gerber: true,
        },
      };

      const { regels } = resolveBiedSysteemRegels(legacyProfiel);
      expect(regels.some((r) => r.familieId === 'rkcb')).toBe(true);
      expect(regels.some((r) => r.familieId === 'klassiek-blackwood')).toBe(false);
      expect(regels.some((r) => r.familieId === 'avarelli')).toBe(false);
    });
  });

  describe('2. RKCB 4SA (1430 en 3041), Queen Ask en 5SA King Ask', () => {
    const hand1KcZonderVrouw = maakHand([
      [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Vier], [Kleur.Schoppen, Rang.Twee],
      [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Tien], [Kleur.Harten, Rang.Vijf], [Kleur.Harten, Rang.Drie],
      [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Zes],
      [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Twee],
    ]); // 1 keycard in ♥ (♠A), 2 Heren (♦H, ♣H), geen ♥H/♥V

    const hand2KcMetVrouw = maakHand([
      [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Twee],
      [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Vijf], [Kleur.Harten, Rang.Drie],
      [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Vier], [Kleur.Ruiten, Rang.Twee],
      [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Twee],
    ]); // 2 keycards in ♥ (♠A, ♦A) + ♥V, 2 Heren buiten troef (♠H, ♣H)

    const ctxNa4saHarten = basisContext([
      { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
      { type: BodType.Pas },
      { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Harten },
      { type: BodType.Pas },
      { type: BodType.Bod, niveau: 4, kleur: BiedKleur.SansAtout },
      { type: BodType.Pas },
    ]);

    it('beantwoordt 4SA volgens 1430 (standaard) en 3041, en toont troef-Vrouw bij 2 keycards', () => {
      const sys1430 = blauwBasis();
      const res1430 = bepaalBiedingMetJSON(
        sys1430,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctxNa4saHarten,
        hand1KcZonderVrouw
      );
      expect(res1430.bod).toBe('5C'); // 1430: 1 of 4 keycards

      const sys3041: BiedSysteem = {
        ...blauwBasis(),
        familieKeuzes: { rkcb: { variant: '3041' } },
      };
      const res3041 = bepaalBiedingMetJSON(
        sys3041,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctxNa4saHarten,
        hand1KcZonderVrouw
      );
      expect(res3041.bod).toBe('5D'); // 3041: 1 of 4 keycards

      // 2 keycards + ♥V -> 5S in zowel 1430 als 3041
      const res2MetVrouw = bepaalBiedingMetJSON(
        sys1430,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctxNa4saHarten,
        hand2KcMetVrouw
      );
      expect(res2MetVrouw.bod).toBe('5S');
    });

    it('ondersteunt RKCB Queen Ask en 5SA King Ask (buitentroef-Heren)', () => {
      const sys1430 = blauwBasis();
      const askerZonderVrouw = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Tien], [Kleur.Harten, Rang.Negen],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Aas], [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Drie],
      ]); // 19 HCP, geen ♥V -> stelt Queen Ask na 5C/5D

      const ctxNa5c = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 4, kleur: BiedKleur.SansAtout },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 5, kleur: BiedKleur.Klaveren },
        { type: BodType.Pas },
      ]);
      const queenAsk = bepaalBiedingMetJSON(
        sys1430,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctxNa5c,
        askerZonderVrouw
      );
      expect(queenAsk.bod).toBe('5D'); // Queen Ask in ♥-veiling

      // Antwoord op Queen Ask zonder ♥V -> 5H (signoff)
      const ctxNaQueenAsk = basisContext([
        ...ctxNa5c.biedverloop,
        { type: BodType.Bod, niveau: 5, kleur: BiedKleur.Ruiten },
        { type: BodType.Pas },
      ]);
      const respZonderVrouw = bepaalBiedingMetJSON(
        sys1430,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctxNaQueenAsk,
        hand1KcZonderVrouw
      );
      expect(respZonderVrouw.bod).toBe('5H');

      // 5SA King Ask na 5S -> telt Heren EXCLUSIEF troef-Heer
      const ctxNa5sa = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 4, kleur: BiedKleur.SansAtout },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 5, kleur: BiedKleur.Schoppen },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 5, kleur: BiedKleur.SansAtout },
        { type: BodType.Pas },
      ]);
      // hand2KcMetVrouw heeft 2 Heren (♠H, ♣H), geen ♥H => 2 buitentroef-Heren -> 6H
      const resp2BuitenHeren = bepaalBiedingMetJSON(
        sys1430,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctxNa5sa,
        hand2KcMetVrouw
      );
      expect(resp2BuitenHeren.bod).toBe('6H');

      // Hand met 2 Heren waarvan 1 troef-Heer (♥H + ♠H) => 1 buitentroef-Heer -> 6D
      const handMetTroefHeerEn1Buiten = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Vier], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Vijf], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Vier], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Twee],
      ]);
      const resp1BuitenHeer = bepaalBiedingMetJSON(
        sys1430,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctxNa5sa,
        handMetTroefHeerEn1Buiten
      );
      expect(resp1BuitenHeer.bod).toBe('6D');
    });
  });

  describe('3. Klassiek Blackwood & Avarelli 4SA (3041 / 1430)', () => {
    it('beantwoordt 4SA en 5SA volgens Klassiek Blackwood', () => {
      const groen = INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'nbb-biedermeijer-groen')!;
      const hand2Azen1Heer = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Vier], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Vijf], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Vier], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Twee],
      ]); // 2 Azen, 1 Heer

      const ctxNa4sa = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 4, kleur: BiedKleur.SansAtout },
        { type: BodType.Pas },
      ]);
      expect(
        bepaalBiedingMetJSON(groen, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa4sa, hand2Azen1Heer)
          .bod
      ).toBe('5H');

      const ctxNa5sa = basisContext([
        ...ctxNa4sa.biedverloop,
        { type: BodType.Bod, niveau: 5, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 5, kleur: BiedKleur.SansAtout },
        { type: BodType.Pas },
      ]);
      expect(
        bepaalBiedingMetJSON(groen, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa5sa, hand2Azen1Heer)
          .bod
      ).toBe('6D'); // 1 Heer
    });

    it('ondersteunt Avarelli 4SA & 5SA met variant 3041 (standaard) en 1430, inclusief troef-Heer bij 2 Azen', () => {
      const avarelli3041: BiedSysteem = {
        ...blauwBasis(),
        actieveFamilies: {
          ...blauwBasis().actieveFamilies,
          rkcb: false,
          'klassiek-blackwood': false,
          avarelli: true,
        },
        familieKeuzes: { avarelli: { variant: '3041' } },
      };
      const avarelli1430: BiedSysteem = {
        ...avarelli3041,
        familieKeuzes: { avarelli: { variant: '1430' } },
      };

      const hand1Aas3Heren = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Vijf], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Vier], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Twee],
      ]); // 1 Aas, 3 Heren

      const hand2AzenZonderTroefHeer = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Vijf], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Vier], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Twee],
      ]); // 2 Azen, geen ♥H, 2 Heren

      const hand2AzenMetTroefHeer = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Vijf], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Vijf], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Vier], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Twee],
      ]); // 2 Azen mét ♥H, 1 Heer

      const ctxNa4sa = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 4, kleur: BiedKleur.SansAtout },
        { type: BodType.Pas },
      ]);

      expect(
        bepaalBiedingMetJSON(avarelli3041, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa4sa, hand1Aas3Heren)
          .bod
      ).toBe('5D'); // 3041: 1/4 Azen -> 5D
      expect(
        bepaalBiedingMetJSON(avarelli1430, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa4sa, hand1Aas3Heren)
          .bod
      ).toBe('5C'); // 1430: 1/4 Azen -> 5C

      expect(
        bepaalBiedingMetJSON(
          avarelli3041,
          ALLE_BASIS_REGELS,
          ALLE_BASIS_FAMILIES,
          ctxNa4sa,
          hand2AzenZonderTroefHeer
        ).bod
      ).toBe('5H'); // 2 Azen zonder troef-Heer -> 5H
      expect(
        bepaalBiedingMetJSON(
          avarelli3041,
          ALLE_BASIS_REGELS,
          ALLE_BASIS_FAMILIES,
          ctxNa4sa,
          hand2AzenMetTroefHeer
        ).bod
      ).toBe('5S'); // 2 Azen mét troef-Heer -> 5S

      const ctxNa5sa = basisContext([
        ...ctxNa4sa.biedverloop,
        { type: BodType.Bod, niveau: 5, kleur: BiedKleur.Ruiten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 5, kleur: BiedKleur.SansAtout },
        { type: BodType.Pas },
      ]);

      expect(
        bepaalBiedingMetJSON(avarelli3041, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa5sa, hand1Aas3Heren)
          .bod
      ).toBe('6C'); // 3041: 0/3 Heren -> 6C
      expect(
        bepaalBiedingMetJSON(avarelli1430, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa5sa, hand1Aas3Heren)
          .bod
      ).toBe('6D'); // 1430: 0/3 Heren -> 6D
      expect(
        bepaalBiedingMetJSON(
          avarelli3041,
          ALLE_BASIS_REGELS,
          ALLE_BASIS_FAMILIES,
          ctxNa5sa,
          hand2AzenZonderTroefHeer
        ).bod
      ).toBe('6H'); // 2 Heren -> 6H
    });
  });

  describe('4. Gerber 4♣/5♣ onafhankelijk naast RKCB, Klassiek Blackwood of Avarelli', () => {
    it('ondersteunt Gerber 4♣ Azen en 5♣ Heren na 1SA/2SA opening én SA-herbieding', () => {
      const avarelliMetGerber: BiedSysteem = {
        ...blauwBasis(),
        actieveFamilies: {
          ...blauwBasis().actieveFamilies,
          rkcb: false,
          'klassiek-blackwood': false,
          avarelli: true,
          gerber: true,
        },
      };

      const sterkeHand = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Vrouw],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Drie], [Kleur.Klaveren, Rang.Twee],
      ]); // 23 HCP, 3 Azen, 3 Heren

      // Na SA-herbieding (1C - PAS - 1H - PAS - 1SA - PAS) -> Gerber 4♣
      const ctxSaHerbieding = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout },
        { type: BodType.Pas },
      ]);
      expect(
        bepaalBiedingMetJSON(
          avarelliMetGerber,
          ALLE_BASIS_REGELS,
          ALLE_BASIS_FAMILIES,
          ctxSaHerbieding,
          sterkeHand
        ).bod
      ).toBe('4C');

      // Na Gerber 4♣ -> 4SA (3 Azen) -> Gerber 5♣ Heren-vraag -> 5SA (3 Heren)
      const ctxNa4c = basisContext([
        ...ctxSaHerbieding.biedverloop,
        { type: BodType.Bod, niveau: 4, kleur: BiedKleur.Klaveren },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 4, kleur: BiedKleur.SansAtout },
        { type: BodType.Pas },
      ]);
      expect(
        bepaalBiedingMetJSON(
          avarelliMetGerber,
          ALLE_BASIS_REGELS,
          ALLE_BASIS_FAMILIES,
          ctxNa4c,
          sterkeHand
        ).bod
      ).toBe('5C');

      const ctxNa5c = basisContext([
        ...ctxNa4c.biedverloop,
        { type: BodType.Bod, niveau: 5, kleur: BiedKleur.Klaveren },
        { type: BodType.Pas },
      ]);
      expect(
        bepaalBiedingMetJSON(
          avarelliMetGerber,
          ALLE_BASIS_REGELS,
          ALLE_BASIS_FAMILIES,
          ctxNa5c,
          sterkeHand
        ).bod
      ).toBe('5SA');
    });
  });

  describe('5. Systeemkaart, wederzijdse uitsluiting, conflictwaarschuwing en UI-variantkiezer', () => {
    it('werkt hoofdstuk slem-bieden, fase slembieden en karakteristiek bij', () => {
      const slemHoofdstuk = SYSTEEMKAART_HOOFDSTUKKEN.find((h) => h.id === 'slem-bieden')!;
      expect(slemHoofdstuk.familieIds).toEqual(
        expect.arrayContaining(['rkcb', 'klassiek-blackwood', 'avarelli', 'gerber'])
      );
      expect(slemHoofdstuk.familieIds).not.toContain('blackwood-rkc');

      const slemFase = SYSTEEMKAART_FASEN.find((f) => f.id === 'slembieden')!;
      expect(slemFase.familieIds).toEqual(
        expect.arrayContaining(['rkcb', 'klassiek-blackwood', 'avarelli', 'gerber'])
      );

      const blauw = INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'nbb-biedermeijer-blauw')!;
      const groen = INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'nbb-biedermeijer-groen')!;
      expect(berekenSysteemKarakteristiek(blauw, 'nl').belangrijksteConventies).toContain('RKCB 1430');
      expect(berekenSysteemKarakteristiek(groen, 'nl').belangrijksteConventies).toContain(
        'Klassiek Blackwood'
      );
    });

    it('schakelt conflicterende azen-vragen families automatisch uit in wisselFamilieInProfiel en waarschuwt bij dubbeling', () => {
      const kloon = store.kloneBiedSysteem('nbb-biedermeijer-blauw', 'Avarelli Paar');
      const metAvarelli = wisselFamilieInProfiel(kloon, 'avarelli', true, store);
      expect(metAvarelli.actieveFamilies['avarelli']).toBe(true);
      expect(metAvarelli.actieveFamilies['rkcb']).toBe(false);
      expect(metAvarelli.actieveFamilies['klassiek-blackwood']).toBe(false);
      expect(detecteerSysteemConflicten(metAvarelli)).toEqual([]);

      // Handmatige / geimporteerde situatie met meerdere azen-vragen actief geeft conflict
      const handmatigConflict: BiedSysteem = {
        ...kloon,
        actieveFamilies: {
          ...kloon.actieveFamilies,
          rkcb: true,
          avarelli: true,
        },
      };
      const conflicten = detecteerSysteemConflicten(handmatigConflict);
      expect(conflicten.some((c) => c.betrokkenFamilies.includes('rkcb') && c.betrokkenFamilies.includes('avarelli'))).toBe(
        true
      );
    });

    it('rendert variant-selector (1430/3041) op familiekaarten en werkt familieKeuzes bij', () => {
      const kloon = store.kloneBiedSysteem('nbb-biedermeijer-blauw', 'RKCB 3041 Club');
      const met3041 = wisselFamilieOptieInProfiel(kloon, 'rkcb', 'variant', '3041', store);
      expect(met3041.familieKeuzes?.['rkcb']?.variant).toBe('3041');
      expect(berekenSysteemKarakteristiek(met3041, 'nl').belangrijksteConventies).toContain(
        'RKCB 3041'
      );

      const html = renderToStaticMarkup(
        <ConventionManagerView
          initieleWeergave="detail"
          geselecteerdJsonSysteemId={met3041.id}
          initieelDetailTab="slem-bieden"
        />
      );
      expect(html).toContain('data-testid="json-familie-rkcb"');
      expect(html).toContain('data-testid="json-familie-optie-rkcb-variant"');
      expect(html).toContain('3041');
    });

    it('laat de 1430/3041 variant-selector ook kiezen bij een ingebouwd standaardsysteem (niet disabled)', () => {
      const htmlDetail = renderToStaticMarkup(
        <ConventionManagerView
          initieleWeergave="detail"
          geselecteerdJsonSysteemId="nbb-biedermeijer-blauw"
          initieelDetailTab="slem-bieden"
        />
      );
      const detailRkcbSelect = htmlDetail.match(
        /<select[^>]*data-testid="json-familie-optie-rkcb-variant"[^>]*>/
      )?.[0];
      expect(detailRkcbSelect).toBeTruthy();
      expect(detailRkcbSelect).not.toMatch(/\bdisabled\b/);

      const htmlVolledig = renderToStaticMarkup(
        <ConventionManagerView
          initieleWeergave="volledig"
          geselecteerdJsonSysteemId="nbb-biedermeijer-blauw"
        />
      );
      const volledigRkcbSelect = htmlVolledig.match(
        /<select[^>]*data-testid="json-familie-optie-rkcb-variant"[^>]*>/
      )?.[0];
      const volledigAvarelliSelect = htmlVolledig.match(
        /<select[^>]*data-testid="json-familie-optie-avarelli-variant"[^>]*>/
      )?.[0];
      expect(volledigRkcbSelect).toBeTruthy();
      expect(volledigRkcbSelect).not.toMatch(/\bdisabled\b/);
      expect(volledigAvarelliSelect).toBeTruthy();
      expect(volledigAvarelliSelect).not.toMatch(/\bdisabled\b/);

      const blauw = INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'nbb-biedermeijer-blauw')!;
      const bijgewerkt = wisselFamilieOptieInProfiel(blauw, 'rkcb', 'variant', '3041', store);
      expect(bijgewerkt.familieKeuzes?.['rkcb']?.variant).toBe('3041');
    });
  });
});
