import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  ConventionManagerView,
  SYSTEEMKAART_FASEN,
  SYSTEEMKAART_HOOFDSTUKKEN,
  berekenSysteemKarakteristiek,
  detecteerSysteemConflicten,
  wisselFamilieOptieInProfiel,
} from '../src/ui/components/ConventionManagerView';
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
import { wisselFamilieInProfiel } from '../src/ui/components/ConventionManagerView';
import { UserBiddingSystemStore } from '../src/storage/userBiddingSystemStore';
import type { BiedSysteem, BiedSysteemProfiel } from '../src/engine/biddingSchema';
import { BodType, Kleur as BiedKleur, type BiedContext, type Bieding } from '../src/types/bidding';
import { Kleur, Rang, type Hand } from '../src/types/cards';

function maakHand(kaarten: Array<[Kleur, Rang]>): Hand {
  return kaarten.map(([kleur, rang]) => ({ kleur, rang }));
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

function groenBasis(): BiedSysteem {
  return JSON.parse(
    JSON.stringify(INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'nbb-biedermeijer-groen')!)
  ) as BiedSysteem;
}

function blauwBasis(): BiedSysteem {
  return JSON.parse(
    JSON.stringify(INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'nbb-biedermeijer-blauw')!)
  ) as BiedSysteem;
}

function acolBasis(): BiedSysteem {
  return JSON.parse(
    JSON.stringify(INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'acol-standaard')!)
  ) as BiedSysteem;
}

describe('Sessie 148: Modulair SA-Complex, Exclusieve Keuzegroepen & Secundaire ACOL-presentatie', () => {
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
  });

  afterEach(() => {
    localStorageMock.clear();
  });

  describe('1. Presentatie van Systemen & ACOL als secundair/internationaal', () => {
    it('markeert acol-standaard als internationaal/secundair en toont NBB Biedermeijer Groen & Blauw eerst in het overzicht', () => {
      const acol = acolBasis();
      expect(acol.categorie).toBe('internationaal');
      expect(acol.secundair).toBe(true);

      const eigen = store.kloneBiedSysteem('nbb-biedermeijer-groen', 'Eigen Club SA');
      const html = renderToStaticMarkup(<ConventionManagerView initieleWeergave="overzicht" />);

      expect(html).toContain('data-testid="sectie-primaire-systemen"');
      expect(html).toContain('data-testid="sectie-internationale-systemen"');
      expect(html).toContain('Overige / Internationale standaardsystemen');

      const posGroen = html.indexOf('systeem-overzicht-kaart-nbb-biedermeijer-groen');
      const posBlauw = html.indexOf('systeem-overzicht-kaart-nbb-biedermeijer-blauw');
      const posEigen = html.indexOf(`systeem-overzicht-kaart-${eigen.id}`);
      const posSubkop = html.indexOf('Overige / Internationale standaardsystemen');
      const posAcol = html.indexOf('systeem-overzicht-kaart-acol-standaard');

      expect(posGroen).toBeGreaterThan(-1);
      expect(posBlauw).toBeGreaterThan(-1);
      expect(posEigen).toBeGreaterThan(-1);
      expect(posSubkop).toBeGreaterThan(-1);
      expect(posAcol).toBeGreaterThan(posSubkop);
      expect(posGroen).toBeLessThan(posSubkop);
      expect(posBlauw).toBeLessThan(posSubkop);
      expect(posEigen).toBeLessThan(posSubkop);
    });

    it('bevat geen verouderde disabledRuleIds-hacks voor opening-1sa-12-14 of opening-1sa-15-17 in standaardsystemen', () => {
      const groen = groenBasis();
      const blauw = blauwBasis();
      const acol = acolBasis();

      expect(groen.disabledRuleIds ?? []).not.toContain('opening-1sa-12-14');
      expect(blauw.disabledRuleIds ?? []).not.toContain('opening-1sa-12-14');
      expect(acol.disabledRuleIds ?? []).not.toContain('opening-1sa-15-17');
    });
  });

  describe('2. 1SA-Opening (15-17 met vijfKaartHoog optie vs 12-14)', () => {
    it('ondersteunt vijfKaartHoog = "ja" (standaard) vs "nee" op opening-1sa-15-17', () => {
      const hand16Met5H = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Zes], [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Vijf],
      ]); // 16 HCP, 5-3-3-2 (5♥)

      const blauwMet5H = blauwBasis();
      const resJa = bepaalBiedingMetJSON(
        blauwMet5H,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        basisContext(),
        hand16Met5H
      );
      expect(resJa.bod).toBe('1SA');

      const eigen = store.kloneBiedSysteem('nbb-biedermeijer-blauw', 'Zonder 5-krt Hoog in 1SA');
      const zonder5H = wisselFamilieOptieInProfiel(
        eigen,
        'opening-1sa-15-17',
        'vijfKaartHoog',
        'nee',
        store
      );
      const resNee = bepaalBiedingMetJSON(
        zonder5H,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        basisContext(),
        hand16Met5H
      );
      expect(resNee.bod).toBe('1H');
    });

    it('opent zwakke 1SA (12-14 HCP) onder opening-1sa-12-14 zonder dat 15-17 actief is', () => {
      const hand13Evenwichtig = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Tien], [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Twee],
      ]); // 13 HCP, 3-3-3-4

      const acol = acolBasis();
      const resAcol = bepaalBiedingMetJSON(
        acol,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        basisContext(),
        hand13Evenwichtig
      );
      expect(resAcol.bod).toBe('1SA');
      expect(resAcol.gekozenRegel?.id).toBe('opening-1sa-12-14');
    });
  });

  describe('3. Puppet Stayman na 1SA vs Klassiek Stayman', () => {
    it('speelt Puppet Stayman 2♣ -> 2♦ (alert) met antwoorder-vervolgen 2♥ (4♠), 2♠ (4♥), 3♦ (beide 4M) en 3SA (geen 4M)', () => {
      const eigen = store.kloneBiedSysteem('nbb-biedermeijer-blauw', 'Blauw Puppet 1SA');
      const metPuppet = wisselFamilieInProfiel(eigen, 'puppet-stayman-1sa', true, store);
      expect(metPuppet.actieveFamilies['stayman-klassiek']).toBe(false);
      expect(metPuppet.actieveFamilies['puppet-stayman-1sa']).toBe(true);

      // Antwoorder vraagt 2♣ met 11 HCP en 4♠-3♥
      const antw4Spades = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Vijf],
        [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Vier], [Kleur.Klaveren, Rang.Twee],
      ]);
      const ctxNa1SA = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, isSansAtout: true },
        { type: BodType.Pas },
      ]);
      const res2C = bepaalBiedingMetJSON(
        metPuppet,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctxNa1SA,
        antw4Spades
      );
      expect(res2C.bod).toBe('2C');
      expect(res2C.gekozenRegel?.alert).toBe(true);

      const ctxNa2C = basisContext([
        ...ctxNa1SA.biedverloop,
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren },
        { type: BodType.Pas },
      ]);

      // Openaar met 4♥ en 3♠ -> 2♦ (alert)
      const opener4H = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Twee],
      ]);
      const res2D = bepaalBiedingMetJSON(
        metPuppet,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctxNa2C,
        opener4H
      );
      expect(res2D.bod).toBe('2D');
      expect(res2D.gekozenRegel?.alert).toBe(true);

      // Openaar met 5♥ -> 2♥
      const opener5H = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Vier], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Zes], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Vijf],
      ]);
      expect(
        bepaalBiedingMetJSON(metPuppet, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa2C, opener5H).bod
      ).toBe('2H');

      // Openaar zonder 4- of 5-kaart hoog -> 2SA
      const openerGeenHoog = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Tien], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Zes], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Vijf],
      ]);
      expect(
        bepaalBiedingMetJSON(metPuppet, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa2C, openerGeenHoog).bod
      ).toBe('2SA');

      // Antwoorder vervolg na 1SA - 2♣ - 2♦
      const ctxNa2D = basisContext([
        ...ctxNa2C.biedverloop,
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Ruiten },
        { type: BodType.Pas },
      ]);

      // 4♠ (geen 4♥) -> 2♥ (alert)
      const resNa2D4S = bepaalBiedingMetJSON(
        metPuppet,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctxNa2D,
        antw4Spades
      );
      expect(resNa2D4S.bod).toBe('2H');
      expect(resNa2D4S.gekozenRegel?.alert).toBe(true);

      // 4♥ (geen 4♠) -> 2♠ (alert)
      const antw4Hearts = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Zeven], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Vijf],
        [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Vier], [Kleur.Klaveren, Rang.Twee],
      ]);
      const resNa2D4H = bepaalBiedingMetJSON(
        metPuppet,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctxNa2D,
        antw4Hearts
      );
      expect(resNa2D4H.bod).toBe('2S');
      expect(resNa2D4H.gekozenRegel?.alert).toBe(true);

      // Beide 4-kaarten hoog -> 3♦ (alert)
      const antwBeide4M = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Vijf], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Twee],
      ]);
      const resNa2DBeide = bepaalBiedingMetJSON(
        metPuppet,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctxNa2D,
        antwBeide4M
      );
      expect(resNa2DBeide.bod).toBe('3D');
      expect(resNa2DBeide.gekozenRegel?.alert).toBe(true);
    });
  });

  describe('4. 2SA-Opening, Klassiek 2SA Stayman & Niemeijer 3♣', () => {
    it('opent 2SA met 20-22 HCP evenwichtig en verwerkt 3♦/3♥ transfers na 2SA', () => {
      const hand21 = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Vijf],
      ]); // 21 HCP, 3-3-4-3
      const blauw = blauwBasis();
      expect(
        bepaalBiedingMetJSON(blauw, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, basisContext(), hand21).bod
      ).toBe('2SA');

      // 22 HCP evenwichtig opent ook 2SA boven 2♣
      const hand22 = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Boer],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Vijf],
      ]); // 22 HCP, 3-3-4-3
      expect(
        bepaalBiedingMetJSON(blauw, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, basisContext(), hand22).bod
      ).toBe('2SA');

      // Transfer 3♦ -> 3♥ na 2SA
      const antw5H = maakHand([
        [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Vijf], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Zes], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Vier], [Kleur.Klaveren, Rang.Twee],
      ]); // 3 HCP, 5♥
      const ctxNa2SA = basisContext([
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.SansAtout, isSansAtout: true },
        { type: BodType.Pas },
      ]);
      const res3D = bepaalBiedingMetJSON(blauw, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa2SA, antw5H);
      expect(res3D.bod).toBe('3D');
      expect(res3D.gekozenRegel?.alert).toBe(true);
    });

    it('ondersteunt Niemeijer 3♣ na 2SA met 3♦ (alert) en antwoorder-vervolgen 3♥/3♠/4♦/3SA', () => {
      const eigen = store.kloneBiedSysteem('nbb-biedermeijer-blauw', 'Blauw Niemeijer');
      const metNiemeijer = wisselFamilieInProfiel(eigen, 'niemeijer-2sa', true, store);
      expect(metNiemeijer.actieveFamilies['stayman-2sa-klassiek']).toBe(false);
      expect(metNiemeijer.actieveFamilies['niemeijer-2sa']).toBe(true);
      expect(metNiemeijer.actieveFamilies['opening-2sa']).toBe(true);

      const ctxNa2SA = basisContext([
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.SansAtout, isSansAtout: true },
        { type: BodType.Pas },
      ]);

      const antw4S = maakHand([
        [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Zes], [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Vier], [Kleur.Klaveren, Rang.Drie],
      ]); // 6 HCP, 4♠
      const res3C = bepaalBiedingMetJSON(
        metNiemeijer,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctxNa2SA,
        antw4S
      );
      expect(res3C.bod).toBe('3C');
      expect(res3C.gekozenRegel?.alert).toBe(true);

      const ctxNa3C = basisContext([
        ...ctxNa2SA.biedverloop,
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Klaveren },
        { type: BodType.Pas },
      ]);
      const opener4H = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Twee],
      ]); // 21 HCP, 4♥
      const res3D = bepaalBiedingMetJSON(
        metNiemeijer,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctxNa3C,
        opener4H
      );
      expect(res3D.bod).toBe('3D');
      expect(res3D.gekozenRegel?.alert).toBe(true);

      const ctxNa3D = basisContext([
        ...ctxNa3C.biedverloop,
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Ruiten },
        { type: BodType.Pas },
      ]);
      expect(
        bepaalBiedingMetJSON(metNiemeijer, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa3D, antw4S).bod
      ).toBe('3H');

      const antw4H = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Zes], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Vier], [Kleur.Klaveren, Rang.Drie],
      ]);
      expect(
        bepaalBiedingMetJSON(metNiemeijer, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa3D, antw4H).bod
      ).toBe('3S');

      const antwBeide4M = maakHand([
        [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Vier],
      ]);
      const res4D = bepaalBiedingMetJSON(
        metNiemeijer,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctxNa3D,
        antwBeide4M
      );
      expect(res4D.bod).toBe('4D');
      expect(res4D.gekozenRegel?.alert).toBe(true);
    });
  });

  describe('5. Minor Transfers (2♠→3♣ / 3♣→3♦ vs Four-Suit) & Jacoby Super-Accept & Texas', () => {
    it('ondersteunt zowel minor-transfers-2s-3c als minor-transfers-four-suit na 1SA', () => {
      const ctxNa1SA = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, isSansAtout: true },
        { type: BodType.Pas },
      ]);

      const zwakkeKlaver = maakHand([
        [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Zeven], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Acht], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Drie],
      ]); // 3 HCP, 6♣

      const zwakkeRuiten = maakHand([
        [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Tien], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Zes], [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Twee],
      ]); // 3 HCP, 6♦

      const invite2SAHand = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Vier], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Drie],
      ]); // 8 HCP, 3-3-4-3

      const eigen1 = store.kloneBiedSysteem('nbb-biedermeijer-blauw', 'Blauw Minor 2S/3C');
      const met2s3c = wisselFamilieInProfiel(eigen1, 'minor-transfers-2s-3c', true, store);
      expect(met2s3c.actieveFamilies['minor-transfers-uit']).toBe(false);

      const res2sKlaver = bepaalBiedingMetJSON(
        met2s3c,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctxNa1SA,
        zwakkeKlaver
      );
      expect(res2sKlaver.bod).toBe('2S');
      expect(res2sKlaver.gekozenRegel?.alert).toBe(true);

      const res3cRuiten = bepaalBiedingMetJSON(
        met2s3c,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctxNa1SA,
        zwakkeRuiten
      );
      expect(res3cRuiten.bod).toBe('3C');
      expect(res3cRuiten.gekozenRegel?.alert).toBe(true);

      // 2SA blijft natuurlijk inviterend onder 2♠→3♣ / 3♣→3♦
      expect(
        bepaalBiedingMetJSON(met2s3c, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa1SA, invite2SAHand).bod
      ).toBe('2SA');

      // Four-Suit Transfers: 2♠ -> 3♣, 2SA -> 3♦
      const eigen2 = store.kloneBiedSysteem('nbb-biedermeijer-blauw', 'Blauw Four-Suit');
      const metFourSuit = wisselFamilieInProfiel(eigen2, 'minor-transfers-four-suit', true, store);
      expect(metFourSuit.actieveFamilies['minor-transfers-2s-3c']).toBe(false);

      expect(
        bepaalBiedingMetJSON(metFourSuit, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa1SA, zwakkeKlaver).bod
      ).toBe('2S');
      const res2saRuiten = bepaalBiedingMetJSON(
        metFourSuit,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctxNa1SA,
        zwakkeRuiten
      );
      expect(res2saRuiten.bod).toBe('2SA');
      expect(res2saRuiten.gekozenRegel?.alert).toBe(true);
    });

    it('ondersteunt Jacoby super-accept (4-krt steun + 17 HCP) en optionele Texas Transfers 4♦/4♥', () => {
      const blauw = blauwBasis();
      const ctxNa2DTransfer = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, isSansAtout: true },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Ruiten },
        { type: BodType.Pas },
      ]);

      const opener17Exact = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Zes], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Vijf],
      ]); // A(4)+K(3)+Q(2)+J(1)+A(4)+K(3) = 17 HCP, 4♥
      expect(opener17Exact.length).toBe(13);
      expect(
        bepaalBiedingMetJSON(blauw, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa2DTransfer, opener17Exact).bod
      ).toBe('3H');

      // Texas transfers uitgeschakeld standaard, aan te zetten via toggle
      const eigen = store.kloneBiedSysteem('nbb-biedermeijer-blauw', 'Blauw met Texas');
      const metTexas = wisselFamilieInProfiel(eigen, 'texas-transfers', true, store);
      const hand6SManche = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Tien], [Kleur.Schoppen, Rang.Zeven], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Vier],
      ]); // 12 HCP, 6♠

      const ctxNa1SA = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, isSansAtout: true },
        { type: BodType.Pas },
      ]);
      const resTexas1SA = bepaalBiedingMetJSON(
        metTexas,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctxNa1SA,
        hand6SManche
      );
      expect(resTexas1SA.bod).toBe('4H');
      expect(resTexas1SA.gekozenRegel?.alert).toBe(true);

      const ctxNa2SA = basisContext([
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.SansAtout, isSansAtout: true },
        { type: BodType.Pas },
      ]);
      const hand6HZonder = maakHand([
        [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Vijf], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Tien], [Kleur.Ruiten, Rang.Vier], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Acht], [Kleur.Klaveren, Rang.Drie],
      ]); // 6 HCP, 6♥
      expect(
        bepaalBiedingMetJSON(metTexas, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa2SA, hand6HZonder).bod
      ).toBe('4D');
    });
  });

  describe('6. Backwards-Compatibility, Conflictdetectie & Systeemkaart-koppeling', () => {
    it('migreert oude profielen met "opening-1sa" en "stayman" transparant naar opening-1sa-15-17 en stayman-klassiek', () => {
      const oudProfiel: BiedSysteemProfiel = {
        ...groenBasis(),
        id: 'oud-profiel-sa',
        naam: 'Oud Profiel SA',
        ingebouwd: false,
        actieveFamilies: {
          'opening-1-kleur': true,
          'opening-1sa': true,
          stayman: true,
          'jacoby-transfers': true,
        },
      };

      expect(isFamilieActiefVoorSysteem(oudProfiel, 'opening-1sa-15-17', ALLE_BASIS_FAMILIES)).toBe(true);
      expect(isFamilieActiefVoorSysteem(oudProfiel, 'opening-1sa-12-14', ALLE_BASIS_FAMILIES)).toBe(false);
      expect(isFamilieActiefVoorSysteem(oudProfiel, 'stayman-klassiek', ALLE_BASIS_FAMILIES)).toBe(true);
      expect(isFamilieActiefVoorSysteem(oudProfiel, 'puppet-stayman-1sa', ALLE_BASIS_FAMILIES)).toBe(false);

      const { validatie, regels } = resolveBiedSysteemRegels(oudProfiel);
      expect(validatie.isGeldig).toBe(true);
      expect(regels.some((r) => r.id === 'opening-1sa-15-17')).toBe(true);
      expect(regels.some((r) => r.id === 'stayman-2c')).toBe(true);
    });

    it('detecteert conflicten binnen elke exclusieve SA-keuzegroep en dekt alle families in hoofdstuk sa-systeem en SYSTEEMKAART_FASEN', () => {
      const conflictProfiel: BiedSysteemProfiel = {
        ...blauwBasis(),
        id: 'conflict-sa-test',
        ingebouwd: false,
        actieveFamilies: {
          ...blauwBasis().actieveFamilies,
          'opening-1sa-15-17': true,
          'opening-1sa-12-14': true,
          'stayman-klassiek': true,
          'puppet-stayman-1sa': true,
          'stayman-2sa-klassiek': true,
          'niemeijer-2sa': true,
          'minor-transfers-uit': true,
          'minor-transfers-2s-3c': true,
        },
      };
      const conflicten = detecteerSysteemConflicten(conflictProfiel);
      expect(conflicten.some((c) => c.id === 'conflict-1sa-ranges')).toBe(true);
      expect(conflicten.some((c) => c.id === 'conflict-stayman-1sa')).toBe(true);
      expect(conflicten.some((c) => c.id === 'conflict-stayman-2sa')).toBe(true);
      expect(conflicten.some((c) => c.id === 'conflict-minor-transfers-1sa')).toBe(true);

      const alleFasenIds = SYSTEEMKAART_FASEN.flatMap((f) => f.familieIds);
      for (const fam of ALLE_BASIS_FAMILIES) {
        expect(alleFasenIds).toContain(fam.id);
      }

      const saHoofdstuk = SYSTEEMKAART_HOOFDSTUKKEN.find((h) => h.id === 'sa-systeem')!;
      expect(saHoofdstuk.familieIds).toEqual(
        expect.arrayContaining([
          'opening-1sa-15-17',
          'opening-1sa-12-14',
          'stayman-klassiek',
          'puppet-stayman-1sa',
          'opening-2sa',
          'stayman-2sa-klassiek',
          'niemeijer-2sa',
          'jacoby-transfers',
          'texas-transfers',
          'minor-transfers-uit',
          'minor-transfers-2s-3c',
          'minor-transfers-four-suit',
          'kwantitatief-4sa',
        ])
      );

      const metAlles = {
        ...blauwBasis(),
        actieveFamilies: {
          ...blauwBasis().actieveFamilies,
          'stayman-klassiek': false,
          'puppet-stayman-1sa': true,
          'stayman-2sa-klassiek': false,
          'niemeijer-2sa': true,
          'texas-transfers': true,
          'minor-transfers-uit': false,
          'minor-transfers-four-suit': true,
        },
      };
      const kar = berekenSysteemKarakteristiek(metAlles, 'nl');
      expect(kar.belangrijksteConventies).toContain('Puppet Stayman 1SA');
      expect(kar.belangrijksteConventies).toContain('Niemeijer 2SA');
      expect(kar.belangrijksteConventies).toContain('Texas');
      expect(kar.belangrijksteConventies).toContain('Four-Suit Transfers');
    });
  });
});
