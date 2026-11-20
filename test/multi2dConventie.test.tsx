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
  voegSysteemRegelsSamen,
} from '../src/engine/jsonBiddingEngine';
import { valideerBiedSysteemData } from '../src/engine/biddingValidator';
import { resolveBiedTekst, type BiedSysteem } from '../src/engine/biddingSchema';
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
import { validateAllBiddingSystems } from '../scripts/validate-bidding';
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

describe('Opdracht 196 — Modulaire Conventie Multi 2♦ & Instelbare Sub-Opties (Biedermeijer Rood 2)', () => {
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

  const multiSysteem = (multiOpties?: Record<string, string>): BiedSysteem => {
    const base = blauwBasis();
    return {
      ...base,
      id: 'test-multi-2d',
      ingebouwd: false,
      isReadOnly: false,
      isStandaard: false,
      actieveFamilies: {
        ...base.actieveFamilies,
        'zwakke-twee': false,
        'zwakke-twee-5-6-ogust': false,
        muiderberg: false,
        'multi-2d': true,
      },
      familieKeuzes: {
        ...(base.familieKeuzes ?? {}),
        ...(multiOpties ? { 'multi-2d': multiOpties } : {}),
      },
    };
  };

  describe('1. Registratie, Standaard-instellingen & Wederzijdse Sub-Optiekoppeling', () => {
    it('registreert Multi 2♦ met hoofdvariant als standaard en optionele sub-opties uitgeschakeld', () => {
      const fam = ALLE_BASIS_FAMILIES.find((f) => f.id === 'multi-2d');
      expect(fam).toBeDefined();
      expect(fam?.exclusieveGroep).toBe('twee-openingen');
      expect(fam?.standaardActief).toBe(false);

      expect(fam?.opties?.alleenZwakkeTweeHoog?.standaard).toBe('ja');
      expect(fam?.opties?.inclusiefSterkeSA?.standaard).toBe('nee');
      expect(fam?.opties?.inclusiefSemiforcingLaag?.standaard).toBe('nee');
      expect(fam?.opties?.relais2saSchema?.standaard).toBe('standaard');
      expect(fam?.opties?.vierKlaverRuitenAntwoord?.standaard).toBe('converteerbaar');

      // Meertaligheid nl/en/fr aanwezig
      expect(resolveBiedTekst(fam?.naam, 'nl')).toContain('Multi');
      expect(resolveBiedTekst(fam?.naam, 'en')).toContain('Multi');
      expect(resolveBiedTekst(fam?.naam, 'fr')).toContain('Multi');

      // Standaard ingebouwde systemen hebben multi-2d standaard uit
      for (const sys of INGEBOUWDE_JSON_SYSTEMEN) {
        expect(isFamilieActiefVoorSysteem(sys, 'multi-2d', ALLE_BASIS_FAMILIES)).toBe(false);
      }

      // Valideer hele systeemcatalogus
      const cliRes = validateAllBiddingSystems();
      expect(cliRes.isGeldig, cliRes.fouten.join('; ')).toBe(true);
    });

    it('schakelt hoofdvariant automatisch uit bij activeren van Sterke SA of Semiforcing Laag en weer terug bij uitschakelen', () => {
      const kloon = store.kloneBiedSysteem('nbb-biedermeijer-blauw', 'Multi Opties Test');
      let profiel = wisselFamilieInProfiel(kloon, 'multi-2d', true, store);

      // 1. Activeer Sterke SA -> alleenZwakkeTweeHoog wordt automatisch 'nee'
      profiel = wisselFamilieOptieInProfiel(profiel, 'multi-2d', 'inclusiefSterkeSA', 'ja', store);
      expect(profiel.familieKeuzes?.['multi-2d']?.inclusiefSterkeSA).toBe('ja');
      expect(profiel.familieKeuzes?.['multi-2d']?.alleenZwakkeTweeHoog).toBe('nee');

      // 2. Zet Sterke SA weer uit (en Semiforcing Laag staat ook uit) -> alleenZwakkeTweeHoog wordt weer 'ja'
      profiel = wisselFamilieOptieInProfiel(profiel, 'multi-2d', 'inclusiefSterkeSA', 'nee', store);
      expect(profiel.familieKeuzes?.['multi-2d']?.inclusiefSterkeSA).toBe('nee');
      expect(profiel.familieKeuzes?.['multi-2d']?.alleenZwakkeTweeHoog).toBe('ja');

      // 3. Activeer Semiforcing Laag -> alleenZwakkeTweeHoog wordt 'nee'
      profiel = wisselFamilieOptieInProfiel(
        profiel,
        'multi-2d',
        'inclusiefSemiforcingLaag',
        'ja',
        store
      );
      expect(profiel.familieKeuzes?.['multi-2d']?.inclusiefSemiforcingLaag).toBe('ja');
      expect(profiel.familieKeuzes?.['multi-2d']?.alleenZwakkeTweeHoog).toBe('nee');

      // 4. Zet hoofdvariant weer op 'ja' -> schakelt beide uitgebreide varianten uit
      profiel = wisselFamilieOptieInProfiel(profiel, 'multi-2d', 'inclusiefSterkeSA', 'ja', store);
      profiel = wisselFamilieOptieInProfiel(profiel, 'multi-2d', 'alleenZwakkeTweeHoog', 'ja', store);
      expect(profiel.familieKeuzes?.['multi-2d']?.alleenZwakkeTweeHoog).toBe('ja');
      expect(profiel.familieKeuzes?.['multi-2d']?.inclusiefSterkeSA).toBe('nee');
      expect(profiel.familieKeuzes?.['multi-2d']?.inclusiefSemiforcingLaag).toBe('nee');
    });
  });

  describe('2. Wederzijdse Uitsluiting, Conflictdetectie & Systeemkaart-UI', () => {
    it('sluit Zwakke 2♦/2♥/2♠ en Muiderberg wederzijds uit en detecteert conflicten met zwakke 2♦', () => {
      const kloon = store.kloneBiedSysteem('nbb-biedermeijer-blauw', 'Multi Conflict Test');
      const metMulti = wisselFamilieInProfiel(kloon, 'multi-2d', true, store);
      expect(metMulti.actieveFamilies['multi-2d']).toBe(true);
      expect(metMulti.actieveFamilies['zwakke-twee']).toBe(false);
      expect(metMulti.actieveFamilies['zwakke-twee-5-6-ogust']).toBe(false);
      expect(metMulti.actieveFamilies['muiderberg']).toBe(false);
      expect(metMulti.actieveFamilies['sterke-2klaver']).toBe(true);
      expect(detecteerSysteemConflicten(metMulti)).toEqual([]);

      // Handmatige activering van zowel Multi 2♦ als Zwakke Twee geeft conflict-2-openingen
      const conflictProfiel: BiedSysteem = {
        ...kloon,
        actieveFamilies: {
          ...kloon.actieveFamilies,
          'multi-2d': true,
          'zwakke-twee': true,
        },
      };
      const conflicten = detecteerSysteemConflicten(conflictProfiel);
      expect(conflicten.some((c) => c.id === 'conflict-2-openingen')).toBe(true);

      // Eigen/custom zwakke 2♦-regel botst ook met Multi 2♦
      const customZwakke2dProfiel: BiedSysteem = {
        ...metMulti,
        customRules: [
          ...(metMulti.customRules ?? []),
          {
            id: 'custom-zwakke-2d-test',
            naam: 'Eigen Zwakke 2♦',
            familieId: 'eigen-twee',
            biedFase: 'opening',
            prioriteit: 88,
            condities: {
              hcp: { min: 6, max: 10 },
              kleurLengte: { ruiten: { min: 6, max: 6 } },
              biedverloopPatroon: '^(PAS(-PAS)*)?$',
            },
            bod: '2D',
            standaardActief: true,
          },
        ],
      };
      const customConflicten = detecteerSysteemConflicten(customZwakke2dProfiel);
      expect(customConflicten.length).toBeGreaterThan(0);
      expect(customConflicten.some((c) => c.betrokkenFamilies.includes('multi-2d'))).toBe(true);

      // Systeemkaart hoofdstuk, fasen, karakteristiek en UI-rendering
      const h2 = SYSTEEMKAART_HOOFDSTUKKEN.find((h) => h.id === '2-niveau-preemptief')!;
      expect(h2.familieIds).toContain('multi-2d');
      const f3 = SYSTEEMKAART_FASEN.find((f) => f.id === 'volgbiedingen-preempts')!;
      expect(f3.familieIds).toContain('multi-2d');
      expect(berekenSysteemKarakteristiek(metMulti, 'nl').tweeOpeningen).toContain('Multi');

      const html = renderToStaticMarkup(
        <ConventionManagerView
          initieleWeergave="detail"
          geselecteerdJsonSysteemId={metMulti.id}
          initieelDetailTab="2-niveau-preemptief"
        />
      );
      expect(html).toContain('data-testid="json-familie-multi-2d"');
      expect(html).toContain('data-testid="json-familie-optie-multi-2d-alleenZwakkeTweeHoog"');
      expect(html).toContain('data-testid="json-familie-optie-multi-2d-inclusiefSterkeSA"');
      expect(html).toContain('data-testid="json-familie-optie-multi-2d-inclusiefSemiforcingLaag"');
      expect(html).toContain('data-testid="json-familie-optie-multi-2d-relais2saSchema"');
      expect(html).toContain('data-testid="json-familie-optie-multi-2d-vierKlaverRuitenAntwoord"');
    });
  });

  describe('3. Biedverlopen: Zwakke 2♥/2♠, 2♥/2♠-relais, 2SA F-relay (Standaard & Omgedraaid) en 3♥/4♣/4♥', () => {
    const zwakke2HMin = maakHand([
      [Kleur.Schoppen, Rang.Vier], [Kleur.Schoppen, Rang.Twee],
      [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Negen], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Vijf], [Kleur.Harten, Rang.Drie],
      [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Twee],
      [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Vier],
    ]); // 6 HCP, 6♥

    const zwakke2HMax = maakHand([
      [Kleur.Schoppen, Rang.Vijf], [Kleur.Schoppen, Rang.Twee],
      [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Tien], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Zes], [Kleur.Harten, Rang.Vier],
      [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Vier],
      [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Drie],
    ]); // 9 HCP, 6♥

    const zwakke2SMin = maakHand([
      [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Zes], [Kleur.Schoppen, Rang.Vier], [Kleur.Schoppen, Rang.Twee],
      [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Drie],
      [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Vier], [Kleur.Ruiten, Rang.Twee],
      [Kleur.Klaveren, Rang.Acht], [Kleur.Klaveren, Rang.Vijf],
    ]); // 6 HCP, 6♠

    const zwakke2SMax = maakHand([
      [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Acht], [Kleur.Schoppen, Rang.Vijf], [Kleur.Schoppen, Rang.Drie],
      [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Vier],
      [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Drie],
      [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Twee],
    ]); // 10 HCP, 6♠

    it('opent Multi 2♦ met Alert op zowel zwakke 6-kaart ♥ als zwakke 6-kaart ♠', () => {
      const sys = multiSysteem();

      const resH = bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, basisContext(), zwakke2HMax);
      expect(resH.bod).toBe('2D');
      expect(resH.gekozenRegel?.alert).toBe(true);

      const resS = bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, basisContext(), zwakke2SMax);
      expect(resS.bod).toBe('2D');
      expect(resS.gekozenRegel?.alert).toBe(true);
    });

    it('handelt 2♦ - 2♥ (pas met ♥, 2♠ met ♠) en 2♦ - 2♠ (pas met ♠, 3♥/4♥ met min/max ♥) correct af', () => {
      const sys = multiSysteem();
      const ctxNa2D = basisContext([
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Ruiten },
        { type: BodType.Pas },
      ]);

      // Zwakke hand antwoordt 2♥ (Alert)
      const zwakkeAntw = maakHand([
        [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Zes], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Zeven], [Kleur.Harten, Rang.Twee],
        [Kleur.Ruiten, Rang.Vijf], [Kleur.Ruiten, Rang.Vier], [Kleur.Ruiten, Rang.Twee],
        [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Acht], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Drie],
      ]); // 5 HCP
      const resp2H = bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa2D, zwakkeAntw);
      expect(resp2H.bod).toBe('2H');
      expect(resp2H.gekozenRegel?.alert).toBe(true);

      // Invite met 3+ ♥ (11 HCP) antwoordt 2♠ (Alert)
      const inviteH = maakHand([
        [Kleur.Schoppen, Rang.Zeven], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Tien], [Kleur.Harten, Rang.Zes],
        [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Negen], [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Acht], [Kleur.Klaveren, Rang.Vijf], [Kleur.Klaveren, Rang.Twee],
      ]); // 11 HCP, 3♥
      const resp2S = bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa2D, inviteH);
      expect(resp2S.bod).toBe('2S');
      expect(resp2S.gekozenRegel?.alert).toBe(true);

      // Na 2♦ - 2♥: openaar past met ♥ en biedt 2♠ met ♠
      const ctxNa2D2H = basisContext([
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Ruiten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
      ]);
      expect(bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa2D2H, zwakke2HMin).bod).toBe('PAS');
      expect(bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa2D2H, zwakke2SMin).bod).toBe('2S');

      // Na 2♦ - 2♠: openaar past met ♠, biedt 3♥ met min ♥ en 4♥ met max ♥
      const ctxNa2D2S = basisContext([
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Ruiten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Schoppen },
        { type: BodType.Pas },
      ]);
      expect(bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa2D2S, zwakke2SMax).bod).toBe('PAS');
      expect(bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa2D2S, zwakke2HMin).bod).toBe('3H');
      expect(bepaalBiedingMetJSON(sys, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa2D2S, zwakke2HMax).bod).toBe('4H');
    });

    it('ondersteunt 2SA F-relay voor zowel Standaard (3♣=max ♥, 3♦=max ♠, 3♥=min ♥, 3♠=min ♠) als Omgedraaid schema', () => {
      const sysStandaard = multiSysteem({ relais2saSchema: 'standaard' });
      const sysOmgedraaid = multiSysteem({ relais2saSchema: 'omgedraaid' });

      const ctxNa2D = basisContext([
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Ruiten },
        { type: BodType.Pas },
      ]);
      const sterkeAntw = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Vrouw], [Kleur.Schoppen, Rang.Vier],
        [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Vijf],
        [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Tien], [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Twee],
      ]); // 17 HCP, 3♠-3♥
      const resp2SA = bepaalBiedingMetJSON(sysStandaard, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa2D, sterkeAntw);
      expect(resp2SA.bod).toBe('2SA');
      expect(resp2SA.gekozenRegel?.alert).toBe(true);

      const ctxNa2D2SA = basisContext([
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Ruiten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.SansAtout },
        { type: BodType.Pas },
      ]);

      // Standaard schema
      expect(bepaalBiedingMetJSON(sysStandaard, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa2D2SA, zwakke2HMax).bod).toBe('3C');
      expect(bepaalBiedingMetJSON(sysStandaard, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa2D2SA, zwakke2SMax).bod).toBe('3D');
      expect(bepaalBiedingMetJSON(sysStandaard, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa2D2SA, zwakke2HMin).bod).toBe('3H');
      expect(bepaalBiedingMetJSON(sysStandaard, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa2D2SA, zwakke2SMin).bod).toBe('3S');

      // Omgedraaid schema
      expect(bepaalBiedingMetJSON(sysOmgedraaid, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa2D2SA, zwakke2HMin).bod).toBe('3C');
      expect(bepaalBiedingMetJSON(sysOmgedraaid, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa2D2SA, zwakke2SMin).bod).toBe('3D');
      expect(bepaalBiedingMetJSON(sysOmgedraaid, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa2D2SA, zwakke2HMax).bod).toBe('3H');
      expect(bepaalBiedingMetJSON(sysOmgedraaid, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa2D2SA, zwakke2SMax).bod).toBe('3S');
    });

    it('ondersteunt converteerbare 3♥/3♠ en 4♣ vs direct eindbod 4♥/4♠', () => {
      const sysConv = multiSysteem({ vierKlaverRuitenAntwoord: 'converteerbaar' });
      const sysDirect = multiSysteem({ vierKlaverRuitenAntwoord: 'direct-eindbod' });
      const ctxNa2D = basisContext([
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Ruiten },
        { type: BodType.Pas },
      ]);

      // Zwakke hand met fit in beide hoge kleuren (0-6 HCP, 3+ ♥ en 3+ ♠) -> 3♥ converteerbaar
      const zwakBeideHoog = maakHand([
        [Kleur.Schoppen, Rang.Boer], [Kleur.Schoppen, Rang.Negen], [Kleur.Schoppen, Rang.Vier], [Kleur.Schoppen, Rang.Twee],
        [Kleur.Harten, Rang.Vrouw], [Kleur.Harten, Rang.Tien], [Kleur.Harten, Rang.Vijf],
        [Kleur.Ruiten, Rang.Acht], [Kleur.Ruiten, Rang.Drie],
        [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Vier], [Kleur.Klaveren, Rang.Twee],
      ]); // 3 HCP, 4♠-3♥
      const resp3H = bepaalBiedingMetJSON(sysConv, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa2D, zwakBeideHoog);
      expect(resp3H.bod).toBe('3H');
      expect(resp3H.gekozenRegel?.alert).toBe(true);

      const ctxNa2D3H = basisContext([
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Ruiten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 3, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
      ]);
      expect(bepaalBiedingMetJSON(sysConv, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa2D3H, zwakke2HMin).bod).toBe('PAS');
      expect(bepaalBiedingMetJSON(sysConv, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa2D3H, zwakke2SMin).bod).toBe('3S');

      // Hand met 11-13 HCP en 4-4 ♥/♠ -> 4♣ (converteerbaar) vs 4♥/4♠ (direct-eindbod)
      const mancheFitBeideHoog = maakHand([
        [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Tien], [Kleur.Schoppen, Rang.Zes], [Kleur.Schoppen, Rang.Drie],
        [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Boer], [Kleur.Harten, Rang.Acht], [Kleur.Harten, Rang.Vier],
        [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Vijf],
        [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Zeven], [Kleur.Klaveren, Rang.Twee],
      ]); // 12 HCP, 4♠-4♥
      const resp4C = bepaalBiedingMetJSON(sysConv, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa2D, mancheFitBeideHoog);
      expect(resp4C.bod).toBe('4C');
      expect(resp4C.gekozenRegel?.alert).toBe(true);

      const ctxNa2D4C = basisContext([
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Ruiten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 4, kleur: BiedKleur.Klaveren },
        { type: BodType.Pas },
      ]);
      expect(bepaalBiedingMetJSON(sysConv, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa2D4C, zwakke2HMin).bod).toBe('4H');
      expect(bepaalBiedingMetJSON(sysConv, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa2D4C, zwakke2SMin).bod).toBe('4S');

      const respDirect = bepaalBiedingMetJSON(sysDirect, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa2D, mancheFitBeideHoog);
      expect(['4H', '4S']).toContain(respDirect.bod);
    });
  });

  describe('4. Optionele Variant-Uitbreidingen: Sterke SA (23–24 HCP) & Semiforcing Lage Kleur (♣/♦)', () => {
    const hand23Sa = maakHand([
      [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Heer], [Kleur.Schoppen, Rang.Vrouw],
      [Kleur.Harten, Rang.Aas], [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Vijf],
      [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Boer], [Kleur.Ruiten, Rang.Vier],
      [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Boer], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Twee],
    ]); // 23 HCP, 3334 gebalanceerd

    const handSemiforcingC = maakHand([
      [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Vijf],
      [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Drie],
      [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Vier], [Kleur.Ruiten, Rang.Twee],
      [Kleur.Klaveren, Rang.Aas], [Kleur.Klaveren, Rang.Heer], [Kleur.Klaveren, Rang.Vrouw], [Kleur.Klaveren, Rang.Negen], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Drie],
    ]); // 20 HCP, 6♣ (AKQ963 -> 6 slagen + 2 azen + 0.5 Heer = 8.5 speelslagen)

    const handSemiforcingD = maakHand([
      [Kleur.Schoppen, Rang.Aas], [Kleur.Schoppen, Rang.Drie],
      [Kleur.Harten, Rang.Heer], [Kleur.Harten, Rang.Vier],
      [Kleur.Ruiten, Rang.Aas], [Kleur.Ruiten, Rang.Heer], [Kleur.Ruiten, Rang.Vrouw], [Kleur.Ruiten, Rang.Tien], [Kleur.Ruiten, Rang.Zeven], [Kleur.Ruiten, Rang.Twee],
      [Kleur.Klaveren, Rang.Aas], [Kleur.Klaveren, Rang.Zes], [Kleur.Klaveren, Rang.Twee],
    ]); // 20 HCP, 6♦ (8.5 speelslagen)

    it('opent 23–24 SA als 2♦ alleen wanneer inclusiefSterkeSA = ja (anders 2♣) en heriedt 2SA/3SA', () => {
      const sysUit = multiSysteem({ alleenZwakkeTweeHoog: 'ja', inclusiefSterkeSA: 'nee' });
      const sysAan = multiSysteem({ alleenZwakkeTweeHoog: 'nee', inclusiefSterkeSA: 'ja' });

      // Uit: 23 HCP opent gewoon 2♣ sterk
      expect(bepaalBiedingMetJSON(sysUit, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, basisContext(), hand23Sa).bod).toBe('2C');

      // Aan: 23 HCP opent 2♦ Multi
      const openAan = bepaalBiedingMetJSON(sysAan, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, basisContext(), hand23Sa);
      expect(openAan.bod).toBe('2D');
      expect(openAan.gekozenRegel?.alert).toBe(true);

      // Na 2♦ - 2♥ heriedt openaar 2SA
      const ctxNa2D2H = basisContext([
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Ruiten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
      ]);
      expect(bepaalBiedingMetJSON(sysAan, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa2D2H, hand23Sa).bod).toBe('2SA');

      // Na 2♦ - 2SA heriedt openaar 3SA
      const ctxNa2D2SA = basisContext([
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Ruiten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.SansAtout },
        { type: BodType.Pas },
      ]);
      expect(bepaalBiedingMetJSON(sysAan, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa2D2SA, hand23Sa).bod).toBe('3SA');
    });

    it('opent semiforcing ♣/♦ als 2♦ alleen wanneer inclusiefSemiforcingLaag = ja (anders 1♣/1♦) en herbiedt 3♣/3♦ of 4♣/4♦', () => {
      const sysUit = multiSysteem({ alleenZwakkeTweeHoog: 'ja', inclusiefSemiforcingLaag: 'nee' });
      const sysAan = multiSysteem({ alleenZwakkeTweeHoog: 'nee', inclusiefSemiforcingLaag: 'ja' });

      // Uit: opent natuurlijk 1♣ resp. 1♦
      expect(bepaalBiedingMetJSON(sysUit, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, basisContext(), handSemiforcingC).bod).toBe('1C');
      expect(bepaalBiedingMetJSON(sysUit, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, basisContext(), handSemiforcingD).bod).toBe('1D');

      // Aan: opent 2♦ Multi
      expect(bepaalBiedingMetJSON(sysAan, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, basisContext(), handSemiforcingC).bod).toBe('2D');
      expect(bepaalBiedingMetJSON(sysAan, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, basisContext(), handSemiforcingD).bod).toBe('2D');

      // Na 2♦ - 2♥: herbiedt 3♣ resp. 3♦
      const ctxNa2D2H = basisContext([
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Ruiten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten },
        { type: BodType.Pas },
      ]);
      expect(bepaalBiedingMetJSON(sysAan, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa2D2H, handSemiforcingC).bod).toBe('3C');
      expect(bepaalBiedingMetJSON(sysAan, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa2D2H, handSemiforcingD).bod).toBe('3D');

      // Na 2♦ - 2SA: herbiedt 4♣ resp. 4♦
      const ctxNa2D2SA = basisContext([
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Ruiten },
        { type: BodType.Pas },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.SansAtout },
        { type: BodType.Pas },
      ]);
      expect(bepaalBiedingMetJSON(sysAan, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa2D2SA, handSemiforcingC).bod).toBe('4C');
      expect(bepaalBiedingMetJSON(sysAan, ALLE_BASIS_REGELS, ALLE_BASIS_FAMILIES, ctxNa2D2SA, handSemiforcingD).bod).toBe('4D');
    });
  });

  describe('5. Schema-validatie & Integriteit met alle basisregels', () => {
    it('valideert multi-2d probleemloos via valideerBiedSysteemData en resolveBiedSysteemRegels', () => {
      const sys = multiSysteem();
      const { samengevoegdeBasis } = voegSysteemRegelsSamen(sys, ALLE_BASIS_REGELS);
      const val = valideerBiedSysteemData({
        systeem: sys,
        regels: samengevoegdeBasis,
        families: ALLE_BASIS_FAMILIES,
      });
      expect(val.isGeldig, val.fouten.join('; ')).toBe(true);

      const resolved = resolveBiedSysteemRegels(sys);
      expect(resolved.validatie.isGeldig).toBe(true);
      expect(resolved.regels.some((r) => r.familieId === 'multi-2d')).toBe(true);
    });
  });
});
