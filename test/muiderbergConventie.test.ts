import React from 'react';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  ALLE_BASIS_FAMILIES,
  ALLE_BASIS_REGELS,
  INGEBOUWDE_JSON_SYSTEMEN,
} from '../src/data/bidding';
import { bepaalBiedingMetJSON } from '../src/engine/jsonBiddingEngine';
import { valideerBiedSysteemData } from '../src/engine/biddingValidator';
import { resolveBiedTekst, type BiedSysteem } from '../src/engine/biddingSchema';
import {
  SYSTEEMKAART_HOOFDSTUKKEN,
  berekenSysteemKarakteristiek,
  bouwSysteemkaartPdfData,
} from '../src/engine/systemCardHelpers';
import {
  ConventionManagerView,
  SYSTEEMKAART_FASEN,
  detecteerSysteemConflicten,
  wisselFamilieInProfiel,
} from '../src/ui/components/ConventionManagerView';
import { SysteemkaartPdfView } from '../src/ui/components/convention/SysteemkaartPdfView';
import { UserBiddingSystemStore } from '../src/storage/userBiddingSystemStore';
import { setActiefJsonSysteem } from '../src/engine/biddingEngine';
import { validateAllBiddingSystems } from '../scripts/validate-bidding';
import { haalActieveTaalOp, stelActieveTaalIn } from '../src/i18n';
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

describe('Opdracht 197 — Audit & Modernisering Muiderberg-conventie (2♥ / 2♠)', () => {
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
  const oorspronkelijkeTaal = haalActieveTaalOp();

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
    stelActieveTaalIn('nl');
  });

  afterEach(() => {
    localStorageMock.clear();
    setActiefJsonSysteem('nbb-biedermeijer-groen');
    stelActieveTaalIn(oorspronkelijkeTaal);
  });

  const blauwBasis = (): BiedSysteem =>
    JSON.parse(
      JSON.stringify(INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'nbb-biedermeijer-blauw')!)
    ) as BiedSysteem;

  const muiderbergSysteem = (): BiedSysteem => {
    const base = blauwBasis();
    return {
      ...base,
      id: 'test-muiderberg',
      ingebouwd: false,
      isReadOnly: false,
      isStandaard: false,
      actieveFamilies: {
        ...base.actieveFamilies,
        'zwakke-twee': false,
        'zwakke-twee-5-6-ogust': false,
        'multi-2d': false,
        muiderberg: true,
      },
    };
  };

  describe('1. Registratie, i18n (nl/en/fr) en Schema-validatie', () => {
    it('heeft muiderberg-familie en alle Muiderberg-regels meertalig (nl, en, fr) gedefinieerd', () => {
      const fam = ALLE_BASIS_FAMILIES.find((f) => f.id === 'muiderberg');
      expect(fam).toBeDefined();
      expect(fam?.categorie).toBe('openings');
      expect(fam?.exclusieveGroep).toBe('twee-openingen');
      expect(fam?.standaardActief).toBe(false);

      expect(typeof fam?.naam).toBe('object');
      expect(typeof fam?.beschrijving).toBe('object');
      expect(resolveBiedTekst(fam?.naam, 'nl')).toContain('Muiderberg');
      expect(resolveBiedTekst(fam?.naam, 'en')).toContain('Muiderberg');
      expect(resolveBiedTekst(fam?.naam, 'fr')).toContain('Muiderberg');
      expect(resolveBiedTekst(fam?.beschrijving, 'en')).not.toBe(
        resolveBiedTekst(fam?.beschrijving, 'nl')
      );
      expect(resolveBiedTekst(fam?.beschrijving, 'fr')).not.toBe(
        resolveBiedTekst(fam?.beschrijving, 'nl')
      );

      const muiderbergRegels = ALLE_BASIS_REGELS.filter((r) => r.familieId === 'muiderberg');
      expect(muiderbergRegels.length).toBeGreaterThanOrEqual(12);
      for (const regel of muiderbergRegels) {
        expect(typeof regel.naam).toBe('object');
        expect(typeof regel.beschrijving).toBe('object');
        expect(resolveBiedTekst(regel.naam, 'nl').length).toBeGreaterThan(0);
        expect(resolveBiedTekst(regel.naam, 'en').length).toBeGreaterThan(0);
        expect(resolveBiedTekst(regel.naam, 'fr').length).toBeGreaterThan(0);
        expect(resolveBiedTekst(regel.beschrijving, 'en')).not.toBe(
          resolveBiedTekst(regel.beschrijving, 'nl')
        );
        expect(resolveBiedTekst(regel.beschrijving, 'fr')).not.toBe(
          resolveBiedTekst(regel.beschrijving, 'nl')
        );
      }

      const validatie = valideerBiedSysteemData({
        systeem: muiderbergSysteem(),
        regels: ALLE_BASIS_REGELS,
        families: ALLE_BASIS_FAMILIES,
      });
      expect(validatie.isGeldig).toBe(true);
      expect(validatie.fouten).toEqual([]);

      const cliCheck = validateAllBiddingSystems();
      expect(cliCheck.isGeldig).toBe(true);
      expect(cliCheck.fouten).toEqual([]);
    });
  });

  describe('2. Wederzijdse Uitsluiting & Conflictdetectie met Zwakke 2♥/2♠', () => {
    it('sluit zwakke-twee, Ogust en Multi 2♦ uit en detecteert conflicten met (custom) zwakke 2♥/2♠', () => {
      const kloon = store.kloneBiedSysteem('nbb-biedermeijer-blauw', 'Muiderberg Test Systeem');
      const metMuiderberg = wisselFamilieInProfiel(kloon, 'muiderberg', true, store);
      expect(metMuiderberg.actieveFamilies['muiderberg']).toBe(true);
      expect(metMuiderberg.actieveFamilies['zwakke-twee']).toBe(false);
      expect(metMuiderberg.actieveFamilies['zwakke-twee-5-6-ogust']).toBe(false);
      expect(metMuiderberg.actieveFamilies['multi-2d']).toBe(false);
      expect(metMuiderberg.actieveFamilies['sterke-2klaver']).toBe(true);
      expect(detecteerSysteemConflicten(metMuiderberg)).toEqual([]);

      // Handmatige dubbele activering van muiderberg + zwakke-twee
      const conflictProfiel: BiedSysteem = {
        ...kloon,
        actieveFamilies: {
          ...kloon.actieveFamilies,
          muiderberg: true,
          'zwakke-twee': true,
        },
      };
      const conflicten = detecteerSysteemConflicten(conflictProfiel);
      expect(conflicten.some((c) => c.id === 'conflict-2-openingen')).toBe(true);

      // Eigen custom zwakke 2♥ of 2♠ regel botst met Muiderberg
      const customZwakke2HsProfiel: BiedSysteem = {
        ...metMuiderberg,
        customFamilies: [
          ...(metMuiderberg.customFamilies ?? []),
          {
            id: 'eigen-twee',
            naam: 'Eigen Zwakke Twee',
            categorie: '2-niveau',
            standaardActief: true,
          },
        ],
        customRules: [
          ...(metMuiderberg.customRules ?? []),
          {
            id: 'custom-zwakke-2h-test',
            naam: 'Eigen Zwakke 2♥',
            familieId: 'eigen-twee',
            biedFase: 'opening',
            prioriteit: 88,
            condities: {
              hcp: { min: 6, max: 10 },
              kleurLengte: { harten: { min: 6, max: 6 } },
              biedverloopPatroon: '^(PAS(-PAS)*)?$',
            },
            bod: '2H',
            standaardActief: true,
          },
        ],
      };
      const customConflicten = detecteerSysteemConflicten(customZwakke2HsProfiel);
      expect(customConflicten.some((c) => c.id === 'conflict-custom-zwakke-2hs-muiderberg')).toBe(
        true
      );
      expect(customConflicten.some((c) => c.betrokkenFamilies.includes('muiderberg'))).toBe(true);

      const htmlConflict = renderToStaticMarkup(
        React.createElement(ConventionManagerView, {
          geselecteerdJsonSysteemId: store.slaGebruikersSysteemOp(customZwakke2HsProfiel).id,
        })
      );
      expect(htmlConflict).toContain('data-testid="systeem-conflict-waarschuwing"');

      // Systeemkaart hoofdstuk + fasen + toggle
      const h2 = SYSTEEMKAART_HOOFDSTUKKEN.find((h) => h.id === '2-niveau-preemptief')!;
      expect(h2.familieIds).toContain('muiderberg');
      const f3 = SYSTEEMKAART_FASEN.find((f) => f.id === 'volgbiedingen-preempts')!;
      expect(f3.familieIds).toContain('muiderberg');
      expect(berekenSysteemKarakteristiek(metMuiderberg, 'nl').tweeOpeningen).toContain(
        'Muiderberg 2♥/2♠'
      );

      const htmlDetail = renderToStaticMarkup(
        React.createElement(ConventionManagerView, {
          initieleWeergave: 'detail',
          geselecteerdJsonSysteemId: metMuiderberg.id,
          initieelDetailTab: '2-niveau-preemptief',
        })
      );
      expect(htmlDetail).toContain('data-testid="json-familie-muiderberg"');
    });
  });

  describe('3. Officiële NBB-Definitie 2♥ / 2♠ Opening (Alert)', () => {
    it('opent 2♥ (Alert) en 2♠ (Alert) met 5M + 4+ minor, 6–10 HCP, Zar ≤ 25', () => {
      const sys = muiderbergSysteem();

      const hand2H = maakHand([
        [Kleur.Schoppen, Rang.Zeven], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Tien], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Zes], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Aas], [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Drie],
      ]); // 10 HCP, 5♥ + 4♣, Zar = 10 + 3 + 9 + 3 = 25
      const res2H = bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, basisContext(), hand2H);
      expect(res2H.bod).toBe('2H');
      expect(res2H.gekozenRegel?.id).toBe('muiderberg_2h');
      expect(res2H.gekozenRegel?.alert).toBe(true);

      const hand2S = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vier], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Drie], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Twee],
      ]); // 8 HCP, 5♠ + 4♦, Zar <= 25
      const res2S = bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, basisContext(), hand2S);
      expect(res2S.bod).toBe('2S');
      expect(res2S.gekozenRegel?.id).toBe('muiderberg_2s');
      expect(res2S.gekozenRegel?.alert).toBe(true);
    });

    it('opent GEEN Muiderberg bij 6-kaart hoog, 5-3-3-2 zonder 4+ minor, < 6 HCP, of Zar ≥ 26', () => {
      const sys = muiderbergSysteem();

      // 6-kaart ♥ (geen 5-kaart, mag geen Muiderberg zijn)
      const zesKaartH = maakHand([
        [Kleur.Schoppen, Rang.Vier], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Vijf], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Drie], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Zeven],
      ]);
      expect(
        bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, basisContext(), zesKaartH).bod
      ).toBe('PAS');

      // 5-3-3-2 met 10 HCP (geen 4+ minor)
      const vijf332 = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vier], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Twee],
      ]);
      expect(
        bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, basisContext(), vijf332).bod
      ).toBe('PAS');

      // 10 HCP met 5♠-5♦-3-0 en veel controles (Zar >= 26) -> opent 1♠ i.p.v. Muiderberg 2♠
      const zar26Hand = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Tien], [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Vijf], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Tien], [Kleur.Ruiten, Rang.Zeven], [Kleur.Ruiten, Rang.Vier], [Kleur.Ruiten, Rang.Twee],
      ]); // 10 HCP, 4 controls, 5+5 + (5-0) = 15 -> 29 Zar!
      const resZar = bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, basisContext(), zar26Hand);
      expect(resZar.bod).toBe('1S');
    });
  });

  describe('4. 2SA Forcing Vraagbod (Schema A: 3♣ min / 3♦ max ♦ / 3♥ max ♣) & Vervolgbiedingen', () => {
    const ctxNa2H: BiedContext = basisContext([
      { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten },
      { type: BodType.Pas },
    ]);
    const ctxNa2S: BiedContext = basisContext([
      { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Schoppen },
      { type: BodType.Pas },
    ]);
    const ctx2H_2SA: BiedContext = basisContext([
      { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten },
      { type: BodType.Pas },
      { type: BodType.Bod, niveau: 2, kleur: BiedKleur.SansAtout },
      { type: BodType.Pas },
    ]);
    const ctx2S_2SA: BiedContext = basisContext([
      { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Schoppen },
      { type: BodType.Pas },
      { type: BodType.Bod, niveau: 2, kleur: BiedKleur.SansAtout },
      { type: BodType.Pas },
    ]);

    it('antwoorder biedt 2SA (Alert, MF) met 15+ HCP na 2♥ en 2♠', () => {
      const sys = muiderbergSysteem();
      const sterkeHand = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Vijf],
        [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Vier],
      ]); // 17 HCP

      const r2H = bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa2H, sterkeHand);
      expect(r2H.bod).toBe('2SA');
      expect(r2H.gekozenRegel?.alert).toBe(true);
      expect(r2H.gekozenRegel?.forcingStatus).toBe('manche-forcing');

      const r2S = bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa2S, sterkeHand);
      expect(r2S.bod).toBe('2SA');
      expect(r2S.gekozenRegel?.alert).toBe(true);
    });

    it('openaar toont na 2SA: 3♣ (min 6–7), 3♦ (max 8–10 + ♦), 3♥ (max 8–10 + ♣, ook na 2♠) en bij 4-4 sterkste minor / gelijk=♦', () => {
      const sys = muiderbergSysteem();

      // 1) Minimum (6–7 HCP) -> 3♣ (onbekende lage kleur), zowel met ♦ als met ♣
      const minMetRuiten = maakHand([
        [Kleur.Schoppen, Rang.Zeven], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Vijf], [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Vier], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Drie],
      ]); // 6 HCP, 5♥ + 4♦
      const rMin = bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctx2H_2SA, minMetRuiten);
      expect(rMin.bod).toBe('3C');
      expect(rMin.gekozenRegel?.alert).toBe(true);

      // 2) Maximum (8–10 HCP) met 4+ ♦ -> 3♦
      const maxMetRuiten = maakHand([
        [Kleur.Schoppen, Rang.Zeven], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Vijf], [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Vier], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Drie],
      ]); // 9 HCP, 5♥ + 4♦
      const rMaxD = bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctx2H_2SA, maxMetRuiten);
      expect(rMaxD.bod).toBe('3D');
      expect(rMaxD.gekozenRegel?.alert).toBe(true);

      // 3) Maximum (8–10 HCP) met 4+ ♣ -> 3♥, OOK na 2♠ opening!
      const max2sMetKlaveren = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Vijf], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Zes], [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Vier], [Kleur.Klaveren, Rang.Twee],
      ]); // 10 HCP, 5♠ + 4♣
      const rMaxCna2S = bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctx2S_2SA, max2sMetKlaveren);
      expect(rMaxCna2S.bod).toBe('3H');
      expect(rMaxCna2S.gekozenRegel?.alert).toBe(true);

      // 4) 4-4 in ♣/♦ (8–10 HCP) met sterkere ♣ (♣ AKxx vs ♦ xxxx) -> toont ♣ = 3♥
      const max44SterkereC = maakHand([
        [Kleur.Schoppen, Rang.Acht],
        [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Tien], [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Vijf], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Zes], [Kleur.Ruiten, Rang.Vier], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Aas], [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Drie],
      ]); // 8 HCP, 5♥ + 4♦ + 4♣, ♣ = 7 HCP > ♦ = 0 HCP
      expect(
        bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctx2H_2SA, max44SterkereC).bod
      ).toBe('3H');

      // 5) 4-4 in ♣/♦ (8–10 HCP) met gelijke sterkte (♣ Kxxx vs ♦ Kxxx) -> ♦ gaat voor = 3♦
      const max44Gelijk = maakHand([
        [Kleur.Schoppen, Rang.Acht],
        [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Vijf], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Zes], [Kleur.Ruiten, Rang.Vier], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Drie],
      ]); // 9 HCP, 5♥ + 4♦(3HCP) + 4♣(3HCP) -> ♦ wint
      expect(
        bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctx2H_2SA, max44Gelijk).bod
      ).toBe('3D');
    });

    it('ondersteunt vervolg na 2SA–3♣ (3♦ vraag -> 3♥/3♠; 3♥/3♠ sign-off) én eindboden/steun na 3♦/3♥', () => {
      const sys = muiderbergSysteem();

      // A. Na 2♥ – 2SA – 3♣ (min):
      // 1) Antwoorder 15 HCP met 3♥ fit -> niet-forcing 3♥ sign-off
      const ctxNa3C = basisContext([
        ...ctx2H_2SA.biedverloop,
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Klaveren },
        { type: BodType.Pas },
      ]);
      const resp15Fit = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Tien], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Aas], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Vier], [Kleur.Klaveren, Rang.Twee],
      ]); // 16 HCP, 3♥
      const res3HSignoff = bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa3C, resp15Fit);
      expect(res3HSignoff.bod).toBe('3H');
      expect(res3HSignoff.gekozenRegel?.forcingStatus).toBe('non-forcing');

      // 2) Antwoorder 15+ zonder 3♥ fit vraagt alsnog met 3♦ (Alert, forcing)
      const resp16ZonderFit = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Tien], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Acht], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Twee],
      ]); // 16 HCP, 2♥
      const res3DVraag = bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa3C, resp16ZonderFit);
      expect(res3DVraag.bod).toBe('3D');
      expect(res3DVraag.gekozenRegel?.alert).toBe(true);

      // 3) Openaar antwoordt op 3♦-vraag met 3♥ (♣) of 3♠ (♦)
      const ctxNa3DVraag = basisContext([
        ...ctxNa3C.biedverloop,
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Ruiten },
        { type: BodType.Pas },
      ]);
      const minMetC = maakHand([
        [Kleur.Schoppen, Rang.Zeven], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Vijf], [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Zes], [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Acht], [Kleur.Klaveren, Rang.Vier], [Kleur.Klaveren, Rang.Twee],
      ]); // 6 HCP, 5♥ + 4♣
      expect(
        bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa3DVraag, minMetC).bod
      ).toBe('3H');

      const minMetD = maakHand([
        [Kleur.Schoppen, Rang.Zeven], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Vijf], [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Vier], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Drie],
      ]); // 6 HCP, 5♥ + 4♦
      expect(
        bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa3DVraag, minMetD).bod
      ).toBe('3S');

      // B. Na 2♥ – 2SA – 3♦ (max ♦): antwoorder met 3+ ♥ naar 4♥; met stoppers zonder fit -> 3SA
      const ctxNaMax3D = basisContext([
        ...ctx2H_2SA.biedverloop,
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Ruiten },
        { type: BodType.Pas },
      ]);
      expect(
        bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNaMax3D, resp15Fit).bod
      ).toBe('4H');
      expect(
        bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNaMax3D, resp16ZonderFit).bod
      ).toBe('3SA');

      // C. Na 2♠ – 2SA – 3♥ (max ♣): antwoorder met 3+ ♠ naar 4♠; zonder fit met stoppers -> 3SA; met ♣-steun zonder stoppers -> 4♣
      const ctx2S_3H = basisContext([
        ...ctx2S_2SA.biedverloop,
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
      ]);
      const resp16MetSpades = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Tien], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Twee],
      ]); // 16 HCP, 3♠
      expect(
        bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctx2S_3H, resp16MetSpades).bod
      ).toBe('4S');

      const resp16MetKlaverSteunGeenStop = maakHand([
        [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Zes], [Kleur.Ruiten, Rang.Vier], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Aas], [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Vijf],
      ]); // 17 HCP, 2♠, geen ♦-stop, 5♣
      const r4C = bepaalBiedingMetJSON(
        sys,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctx2S_3H,
        resp16MetKlaverSteunGeenStop
      );
      expect(r4C.bod).toBe('4C');
      expect(r4C.gekozenRegel?.forcingStatus).toBe('non-forcing');
    });
  });

  describe('5. Overige Antwoorden na 2♥ / 2♠ (incl. 10 HCP-gat, 3♣ pass-of-corrigeer & nieuwe kleur)', () => {
    const ctxNa2H: BiedContext = basisContext([
      { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten },
      { type: BodType.Pas },
    ]);
    const ctxNa2S: BiedContext = basisContext([
      { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Schoppen },
      { type: BodType.Pas },
    ]);

    it('dicht het 10 HCP-gat met 3♥/3♠ (0–10 HCP, 3-kaart steun) en ondersteunt 4♥/4♠ (11–14 HCP)', () => {
      const sys = muiderbergSysteem();

      // Exact 10 HCP met 3♥ steun -> 3♥ (non-forcing)
      const resp10Hcp = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Drie],
      ]); // 10 HCP, 3♥
      const r3H = bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa2H, resp10Hcp);
      expect(r3H.bod).toBe('3H');
      expect(r3H.gekozenRegel?.forcingStatus).toBe('non-forcing');

      // 12 HCP met 3♠ steun -> 4♠
      const resp12HcpSpades = maakHand([
        [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Vijf],
        [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Vier], [Kleur.Klaveren, Rang.Twee],
      ]); // 12 HCP, 3♠
      expect(
        bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa2S, resp12HcpSpades).bod
      ).toBe('4S');
    });

    it('ondersteunt 3♣ pass-of-corrigeer (Alert) inclusief 4-4 tie-breaker van openaar', () => {
      const sys = muiderbergSysteem();

      const resp3C = maakHand([
        [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Vijf], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Vier], [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Zes], [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Twee],
      ]); // 5 HCP, 2♥, 4♦ + 4♣
      const r3C = bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa2H, resp3C);
      expect(r3C.bod).toBe('3C');
      expect(r3C.gekozenRegel?.alert).toBe(true);

      const ctxNa3C = basisContext([
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Klaveren },
        { type: BodType.Pas },
      ]);

      // 4-4 met sterkere ♣ -> PAS
      const opener44C = maakHand([
        [Kleur.Schoppen, Rang.Acht],
        [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Tien], [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Vijf], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Zes], [Kleur.Ruiten, Rang.Vier], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Aas], [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Drie],
      ]);
      expect(
        bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa3C, opener44C).bod
      ).toBe('PAS');

      // 4-4 gelijke sterkte -> 3♦ (♦ gaat voor ♣)
      const opener44Gelijk = maakHand([
        [Kleur.Schoppen, Rang.Acht],
        [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Vijf], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Zes], [Kleur.Ruiten, Rang.Vier], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Drie],
      ]);
      expect(
        bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa3C, opener44Gelijk).bod
      ).toBe('3D');
    });

    it('ondersteunt niet-forcing nieuwe kleur op 3-niveau (3♦ en 3♠/3♥ met goede 6+ kaart)', () => {
      const sys = muiderbergSysteem();

      const goedeZesRuiten = maakHand([
        [Kleur.Schoppen, Rang.Zeven], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Vier], [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Acht], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Twee],
      ]); // 8 HCP, 6♦ met A-K-J, 2♥
      const r3D = bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa2H, goedeZesRuiten);
      expect(r3D.bod).toBe('3D');
      expect(r3D.gekozenRegel?.forcingStatus).toBe('non-forcing');

      const goedeZesSchoppen = maakHand([
        [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Tien], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vijf], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Vijf],
        [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Twee],
      ]); // 8 HCP, 6♠ met K-Q, 1♥
      const r3S = bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa2H, goedeZesSchoppen);
      expect(r3S.bod).toBe('3S');
      expect(r3S.gekozenRegel?.forcingStatus).toBe('non-forcing');

      const goedeZesHartenNa2S = maakHand([
        [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Tien], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Vijf], [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Vijf],
        [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Twee],
      ]); // 7 HCP, 6♥ met A-Q, 1♠
      const r3Hna2S = bepaalBiedingMetJSON(
        sys,
        ALLE_BASIS_REGELS,
        ALLE_BASIS_FAMILIES,
        ctxNa2S,
        goedeZesHartenNa2S
      );
      expect(r3Hna2S.bod).toBe('3H');
      expect(r3Hna2S.gekozenRegel?.forcingStatus).toBe('non-forcing');

      // Zwakke misfit zonder 3-3 minors -> PAS
      const zwakkeMisfitGeenMinors = maakHand([
        [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Zes], [Kleur.Schoppen, Rang.Vijf], [Kleur.Schoppen, Rang.Vier], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Drie],
        [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Vier], [Kleur.Ruiten, Rang.Twee], [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Aas], [Kleur.Klaveren, Rang.Twee],
      ]); // 5 HCP, 1♥, 5♦-2♣
      expect(
        bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa2H, zwakkeMisfitGeenMinors).bod
      ).toBe('PAS');
    });
  });

  describe('6. Systeemkaart & PDF-export (kort en uitgebreid) in NL, EN en FR', () => {
    it('rendert Muiderberg overzichtelijk op korte & uitgebreide systeemkaart PDF in nl, en en fr', () => {
      const sys = muiderbergSysteem();

      for (const taal of ['nl', 'en', 'fr'] as const) {
        stelActieveTaalIn(taal);
        const pdfData = bouwSysteemkaartPdfData(sys, { taal });
        const h2 = pdfData.hoofdstukken.find((h) => h.id === '2-niveau-preemptief');
        expect(h2).toBeDefined();
        const famItem = h2?.families.find((f) => f.id === 'muiderberg');
        expect(famItem?.actief).toBe(true);
        expect(famItem?.regels.length).toBeGreaterThanOrEqual(10);

        const htmlKort = renderToStaticMarkup(
          React.createElement(SysteemkaartPdfView, {
            profiel: sys,
            initieleVariant: 'kort',
          })
        );
        expect(htmlKort).toContain('data-testid="systeemkaart-pdf-kort"');
        expect(htmlKort).toContain('Muiderberg');

        const htmlUitgebreid = renderToStaticMarkup(
          React.createElement(SysteemkaartPdfView, {
            profiel: sys,
            initieleVariant: 'uitgebreid',
          })
        );
        expect(htmlUitgebreid).toContain('data-testid="systeemkaart-pdf-uitgebreid"');
        expect(htmlUitgebreid).toContain('Muiderberg');
        expect(htmlUitgebreid).toContain('[A]');
      }
    });
  });
});
