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
} from '../src/engine/jsonBiddingEngine';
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
  maakOfBewerkCustomFamilieInProfiel,
  maakOfBewerkCustomRegelInProfiel,
  wisselFamilieInProfiel,
  wisselFamilieOptieInProfiel,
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

describe('Sessie 150: Modulaire Doublet-conventies & Strafdoublet tegen 1SA', () => {
  let memoryStorage: InMemoryStorage;
  let store: UserBiddingSystemStore;

  beforeEach(() => {
    memoryStorage = new InMemoryStorage();
    store = new UserBiddingSystemStore(memoryStorage);
  });

  afterEach(() => {
    memoryStorage.clear();
  });

  describe('1. Standaardsystemen & Validatie', () => {
    it('activeert alle 6 doublet-conventies in Blauw en alleen negatief + heropeningsdoublet in Groen/Acol', () => {
      const blauw = blauwBasis();
      const groen = groenBasis();
      const acol = acolBasis();

      expect(blauw.actieveFamilies['negatief-doublet']).toBe(true);
      expect(blauw.actieveFamilies['steun-doublet']).toBe(true);
      expect(blauw.actieveFamilies['responsief-doublet']).toBe(true);
      expect(blauw.actieveFamilies['heropenings-doublet']).toBe(true);
      expect(blauw.actieveFamilies['maximaal-doublet']).toBe(true);
      expect(blauw.actieveFamilies['lightner-doublet']).toBe(true);
      expect(blauw.actieveFamilies['multi-landy']).toBe(true);
      expect(blauw.actieveFamilies['strafdoublet-1sa']).toBe(false);

      for (const sys of [groen, acol]) {
        expect(sys.actieveFamilies['negatief-doublet']).toBe(true);
        expect(sys.actieveFamilies['heropenings-doublet']).toBe(true);
        expect(sys.actieveFamilies['steun-doublet']).toBe(false);
        expect(sys.actieveFamilies['responsief-doublet']).toBe(false);
        expect(sys.actieveFamilies['maximaal-doublet']).toBe(false);
        expect(sys.actieveFamilies['lightner-doublet']).toBe(false);
        expect(sys.actieveFamilies['strafdoublet-1sa']).toBe(true);
      }

      expect(resolveBiedSysteemRegels(blauw).validatie.isGeldig).toBe(true);
      expect(resolveBiedSysteemRegels(groen).validatie.isGeldig).toBe(true);
      expect(resolveBiedSysteemRegels(acol).validatie.isGeldig).toBe(true);
    });
  });

  describe('2. Negatief Doublet (negatief-doublet)', () => {
    it('geeft X na 1♣ – (1♦) met 4♥/4♠, en na 1♣ – (1♥) met exact 4♠ (5+♠ -> 1♠)', () => {
      const blauw = blauwBasis();

      // 1♣ (partner) - 1♦ (rho) -> Zuid met 4♥ + 4♠ en 8 HCP -> X (alert)
      const ctx1C1D = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten },
      ]);
      const hand44M = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Vijf], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Vier], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Zes],
        [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Twee],
      ]); // 8 HCP, 4♠-4♥
      const res1C1D = bepaalBiedingMetJSON(blauw, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctx1C1D, hand44M);
      expect(res1C1D.bod).toBe('X');
      expect(res1C1D.gekozenRegel?.alert).toBe(true);
      expect(res1C1D.gekozenRegel?.familieId).toBe('negatief-doublet');

      // Ook met actief opening-1-montreal-4432 geeft 1♣ - (1♦) met 4-krt hoog zonder 5+ hoog X
      const montreal = wisselFamilieInProfiel(
        store.kloneBiedSysteem('nbb-biedermeijer-blauw', 'Montreal Neg X'),
        'opening-1-montreal-4432',
        true,
        store
      );
      const resMontreal = bepaalBiedingMetJSON(montreal, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctx1C1D, hand44M);
      expect(resMontreal.bod).toBe('X');

      // 1♣ - (1♥): exact 4♠ -> X; 5+♠ -> 1♠
      const ctx1C1H = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
      ]);
      const hand4S = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Zes], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Twee],
      ]); // 8 HCP, 4♠
      const res4S = bepaalBiedingMetJSON(blauw, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctx1C1H, hand4S);
      expect(res4S.bod).toBe('X');

      const hand5S = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Zes], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Twee],
      ]); // 8 HCP, 5♠
      expect(
        bepaalBiedingMetJSON(blauw, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctx1C1H, hand5S).bod
      ).toBe('1S');
    });

    it('ondersteunt antwoorden van openaar op het Negatief Doublet en respecteert totEnMetNiveau', () => {
      const blauw = blauwBasis();

      // Openaar rebid na 1♣ (eigen) - 1♦ (lho) - X (partner) - Pas (rho)
      const ctxOpenerRebid = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten },
        { type: BodType.Double },
        { type: BodType.Pas },
      ]);
      const opener13Met4H = maakHand([
        [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Vijf], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Zeven], [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Aas], [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Zes],
      ]); // 12 HCP, 4♥
      expect(
        bepaalBiedingMetJSON(blauw, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxOpenerRebid, opener13Met4H).bod
      ).toBe('1H');

      // 16-18 HCP met 4♥ -> sprong naar 2♥
      const opener17Met4H = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Vijf], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Zeven], [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Aas], [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Zes],
      ]); // 17 HCP, 4♥
      expect(
        bepaalBiedingMetJSON(blauw, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxOpenerRebid, opener17Met4H).bod
      ).toBe('2H');

      // Met stopper in ♦ en zonder 4M -> 1SA (12-14 HCP)
      const openerStop1SA = maakHand([
        [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Vijf], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Tien], [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Aas], [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Twee],
      ]); // 13 HCP, ♦-stopper, geen 4M
      expect(
        bepaalBiedingMetJSON(blauw, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxOpenerRebid, openerStop1SA).bod
      ).toBe('1SA');

      // totEnMetNiveau = 2S sluit 1♥ - (3♦) - X uit; standaard 3S laat dit wel toe
      const ctx1H3D = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Ruiten },
      ]);
      const hand11Met4S = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Vijf],
        [Kleur.Ruiten, Rang.Vier], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Drie],
      ]); // 11 HCP, 4♠
      expect(
        bepaalBiedingMetJSON(blauw, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctx1H3D, hand11Met4S).bod
      ).toBe('X');

      const eigen2S = wisselFamilieOptieInProfiel(
        store.kloneBiedSysteem('nbb-biedermeijer-blauw', 'Neg X tot 2S'),
        'negatief-doublet',
        'totEnMetNiveau',
        '2S',
        store
      );
      expect(
        bepaalBiedingMetJSON(eigen2S, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctx1H3D, hand11Met4S).bod
      ).not.toBe('X');
    });
  });

  describe('3. Steundoublet & Redoublet (steun-doublet)', () => {
    it('geeft Steundoublet (X) na tussenbod en Steunredoublet (XX) na X met exact 3-kaart steun', () => {
      const blauw = blauwBasis();

      const openerMet3H = maakHand([
        [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Vijf],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Tien], [Kleur.Ruiten, Rang.Zes], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Drie],
      ]); // 13 HCP, 3♥, 4♦-4♣

      // 1♦ (eigen) - Pas (lho) - 1♥ (partner) - 2♣ (rho) -> X (alert)
      const ctxSteunX = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren },
      ]);
      const resX = bepaalBiedingMetJSON(blauw, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxSteunX, openerMet3H);
      expect(resX.bod).toBe('X');
      expect(resX.gekozenRegel?.alert).toBe(true);
      expect(resX.gekozenRegel?.familieId).toBe('steun-doublet');

      // 1♦ - Pas - 1♥ - X -> XX (alert)
      const ctxSteunXX = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
        { type: BodType.Double },
      ]);
      const resXX = bepaalBiedingMetJSON(blauw, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxSteunXX, openerMet3H);
      expect(resXX.bod).toBe('XX');
      expect(resXX.gekozenRegel?.alert).toBe(true);

      // Antwoorder vervolgt na 1♦ - Pas - 1♥ - 2♣ - X - Pas met 10-11 HCP -> 3♥
      const ctxAntwNaSteun = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren },
        { type: BodType.Double },
        { type: BodType.Pas },
      ]);
      const antw10Met5H = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Vijf],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Zes], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Vier], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Drie],
      ]); // 10 HCP, 5♥
      expect(
        bepaalBiedingMetJSON(blauw, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxAntwNaSteun, antw10Met5H).bod
      ).toBe('3H');
    });
  });

  describe('4. Responsief Doublet (responsief-doublet)', () => {
    it('geeft Responsief Doublet (X) na 1♦ – X – (2♦) met 4-4 hoog en 7-11 HCP, en doubleerder vervolgt', () => {
      const blauw = blauwBasis();

      // West: 1♦ (lho), Noord: X (partner), Oost: 2♦ (rho), Zuid: ?
      const ctxRespX = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten },
        { type: BodType.Double },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Ruiten },
      ]);
      const advancer44M = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Vijf], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Tien], [Kleur.Harten, Rang.Zes], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Drie],
      ]); // 9 HCP, 4♠-4♥
      const resResp = bepaalBiedingMetJSON(blauw, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxRespX, advancer44M);
      expect(resResp.bod).toBe('X');
      expect(resResp.gekozenRegel?.alert).toBe(true);
      expect(resResp.gekozenRegel?.familieId).toBe('responsief-doublet');

      // Doubleerder vervolgt na 1♦ (rho) - X (eigen) - 2♦ (lho) - X (partner) - Pas (rho)
      const ctxDoublerRebid = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten },
        { type: BodType.Double },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Ruiten },
        { type: BodType.Double },
        { type: BodType.Pas },
      ]);
      const doubler13Met4S = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Zes], [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Vijf],
        [Kleur.Klaveren, Rang.Aas], [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Vier], [Kleur.Klaveren, Rang.Twee],
      ]); // 13 HCP, 4♠
      expect(
        bepaalBiedingMetJSON(blauw, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxDoublerRebid, doubler13Met4S).bod
      ).toBe('2S');
    });
  });

  describe('5. Heropeningsdoublet in 4e hand (heropenings-doublet)', () => {
    it('geeft X in 4e hand na 1♥ – Pas – Pas – ? vanaf 8-11 HCP en partner biedt of past voor straf', () => {
      const groen = groenBasis();

      // 1♥ (lho) - Pas (partner) - Pas (rho) -> Zuid met 9 HCP, kort in ♥, 3+ overige kleuren
      const ctxHeropen = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Pas },
      ]);
      const heropener9Hcp = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Zes],
        [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Vier],
      ]); // 9 HCP, 4♠-1♥-4♦-4♣
      const resHeropen = bepaalBiedingMetJSON(groen, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxHeropen, heropener9Hcp);
      expect(resHeropen.bod).toBe('X');
      expect(resHeropen.gekozenRegel?.familieId).toBe('heropenings-doublet');

      // Partner na 1♥ - Pas - Pas - X - Pas met sterke ♥-lengte past voor straf
      const ctxNaHeropen = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Pas },
        { type: BodType.Double },
        { type: BodType.Pas },
      ]);
      const strafTrapHarten = maakHand([
        [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Tien], [Kleur.Harten, Rang.Vijf],
        [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Zes], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Acht], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Drie],
      ]); // 10 HCP, 5 sterke ♥
      expect(
        bepaalBiedingMetJSON(groen, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNaHeropen, strafTrapHarten).bod
      ).toBe('PAS');
    });
  });

  describe('6. Maximaal Doublet (maximaal-doublet)', () => {
    it('geeft Maximaal Doublet (X, alert) na 1♠ – (2♥) – 2♠ – (3♥) en antwoorder accepteert of tekent af', () => {
      const blauw = blauwBasis();

      const ctxMax = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Schoppen },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Harten },
      ]);
      const opener16Hcp = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Drie],
      ]); // 16 HCP, 5♠
      const resMax = bepaalBiedingMetJSON(blauw, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxMax, opener16Hcp);
      expect(resMax.bod).toBe('X');
      expect(resMax.gekozenRegel?.alert).toBe(true);
      expect(resMax.gekozenRegel?.familieId).toBe('maximaal-doublet');

      // Antwoorder na 1♠ - 2♥ - 2♠ - 3♥ - X - Pas: maximum (9 HCP) -> 4♠; minimum (6 HCP) -> 3♠
      const ctxAntwMax = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Schoppen },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Harten },
        { type: BodType.Double },
        { type: BodType.Pas },
      ]);
      const antwMax9 = maakHand([
        [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Tien], [Kleur.Schoppen, Rang.Zes],
        [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Vijf], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Zeven], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Aas], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Twee],
      ]); // 9 HCP, 3♠
      expect(
        bepaalBiedingMetJSON(blauw, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxAntwMax, antwMax9).bod
      ).toBe('4S');

      const antwMin6 = maakHand([
        [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Tien], [Kleur.Schoppen, Rang.Zes],
        [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Vijf], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Zeven], [Kleur.Ruiten, Rang.Vier], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Twee],
      ]); // 6 HCP, 3♠
      expect(
        bepaalBiedingMetJSON(blauw, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxAntwMax, antwMin6).bod
      ).toBe('3S');
    });
  });

  describe('7. Lightner Doublet (lightner-doublet)', () => {
    it('geeft Lightner Doublet (X, alert) tegen vijandelijk 6-slem met renonce in zijkleur', () => {
      const blauw = blauwBasis();

      // West (lho) opent 1♠, Oost (rho) naar 6♠; Zuid heeft renonce in ♦
      const ctxSlem = basisContext([
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Schoppen },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 4, kleur: BiedKleur.SansAtout },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 5, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 6, kleur: BiedKleur.Schoppen },
      ]);
      const handMetRuitenRenonce = maakHand([
        [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Zes], [Kleur.Harten, Rang.Drie], [Kleur.Harten, Rang.Twee],
        [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Tien], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Drie],
      ]); // 10 HCP, 0♦!
      const resLightner = bepaalBiedingMetJSON(
        blauw,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctxSlem,
        handMetRuitenRenonce
      );
      expect(resLightner.bod).toBe('X');
      expect(resLightner.gekozenRegel?.alert).toBe(true);
      expect(resLightner.gekozenRegel?.familieId).toBe('lightner-doublet');

      // Uitgeschakeld in Groen
      expect(
        bepaalBiedingMetJSON(groenBasis(), ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxSlem, handMetRuitenRenonce).bod
      ).not.toBe('X');
    });
  });

  describe('8. Verdediging tegen 1SA: Strafdoublet-1SA (exclusieveGroep: "verdediging-1sa") & Conflictdetectie', () => {
    it('schakelt bij aanzetten van strafdoublet-1sa automatisch dont (en multi-landy) uit op false', () => {
      const eigen = store.kloneBiedSysteem('nbb-biedermeijer-blauw', 'DONT -> Strafdoublet');
      const metDont = wisselFamilieInProfiel(eigen, 'dont', true, store);
      expect(metDont.actieveFamilies['dont']).toBe(true);
      expect(metDont.actieveFamilies['multi-landy']).toBe(false);
      expect(metDont.actieveFamilies['strafdoublet-1sa']).toBe(false);

      const metStraf = wisselFamilieInProfiel(metDont, 'strafdoublet-1sa', true, store);
      expect(metStraf.actieveFamilies['strafdoublet-1sa']).toBe(true);
      expect(metStraf.actieveFamilies['dont']).toBe(false);
      expect(metStraf.actieveFamilies['multi-landy']).toBe(false);

      // 16 HCP strafdoublet na vijandelijke 1SA
      const ctxNa1SA = basisContext([{ type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'west' }]);
      const hand16Hcp = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Acht],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Vijf],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Vier],
        [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Drie], [Kleur.Klaveren, Rang.Twee],
      ]);
      const resStraf = bepaalBiedingMetJSON(metStraf, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa1SA, hand16Hcp);
      expect(resStraf.bod).toBe('X');
      expect(resStraf.gekozenRegel?.familieId).toBe('strafdoublet-1sa');
    });

    it('detecteert conflict wanneer custom strafdoublet tegen 1SA wordt gecombineerd met DONT', () => {
      const eigen = store.kloneBiedSysteem('nbb-biedermeijer-blauw', 'Custom Straf + DONT');
      const metDont = wisselFamilieInProfiel(eigen, 'dont', true, store);
      const metEigenFam = maakOfBewerkCustomFamilieInProfiel(
        metDont,
        {
          id: 'eigen-verdediging',
          naam: 'Eigen 1SA-verdediging',
          categorie: 'verdediging',
          standaardActief: true,
        },
        store
      );
      const metCustomStraf = maakOfBewerkCustomRegelInProfiel(
        metEigenFam,
        {
          id: 'custom-straf-1sa',
          naam: 'Eigen Strafdoublet tegen 1SA',
          beschrijving: 'Strafdoublet 15+ HCP direct na 1SA',
          familieId: 'eigen-verdediging',
          biedFase: 'volgbod',
          bod: 'X',
          prioriteit: 95,
          minHcp: 15,
          biedverloopPatroon: '^(PAS-)*1SA$',
        },
        store
      );

      const conflicten = detecteerSysteemConflicten(metCustomStraf);
      expect(conflicten.some((c) => c.id === 'conflict-custom-strafdoublet-dont')).toBe(true);
    });

    it('neemt alle 7 nieuwe families op in hoofdstukken, fasen, karakteristiek en UI', () => {
      const nieuweIds = [
        'negatief-doublet',
        'steun-doublet',
        'responsief-doublet',
        'heropenings-doublet',
        'maximaal-doublet',
        'lightner-doublet',
        'strafdoublet-1sa',
      ];

      const alleFasenIds = SYSTEEMKAART_FASEN.flatMap((f) => f.familieIds);
      for (const fam of ALLE_BASIS_FAMILIES) {
        expect(alleFasenIds).toContain(fam.id);
      }
      for (const id of nieuweIds) {
        expect(alleFasenIds).toContain(id);
      }

      const h4 = SYSTEEMKAART_HOOFDSTUKKEN.find((h) => h.id === 'speciale-conventies-tussenbieden')!;
      expect(h4.familieIds).toEqual(
        expect.arrayContaining([
          'negatief-doublet',
          'steun-doublet',
          'responsief-doublet',
          'heropenings-doublet',
          'maximaal-doublet',
          'strafdoublet-1sa',
        ])
      );
      const h5 = SYSTEEMKAART_HOOFDSTUKKEN.find((h) => h.id === 'slem-bieden')!;
      expect(h5.familieIds).toContain('lightner-doublet');

      const kar = berekenSysteemKarakteristiek(blauwBasis(), 'nl');
      expect(kar.belangrijksteConventies).toEqual(
        expect.arrayContaining(['Negatief Doublet', 'Steundoublet', 'Lightner Doublet'])
      );

      const html = renderToStaticMarkup(<ConventionManagerView />);
      for (const id of nieuweIds) {
        expect(html).toContain(`data-testid="json-familie-${id}"`);
      }
    });
  });
});
