import { describe, it, expect, afterEach } from 'vitest';
import {
  ALLE_BASIS_FAMILIES,
  ALLE_BASIS_REGELS,
  INGEBOUWDE_JSON_SYSTEMEN,
  resolveBiedSysteemRegels,
} from '../src/data/bidding';
import { valideerBiedSysteemData } from '../src/engine/biddingValidator';
import { bepaalBieding } from '../src/engine/biddingEngine';
import { kiesBiedingMetTrace } from '../src/engine/bridge/tracing';
import type {
  BiedRegel,
  BiedSysteemProfiel,
  MeertaligeBiedTekst,
} from '../src/engine/biddingSchema';
import {
  SYSTEEMKAART_HOOFDSTUKKEN,
  CONVENTIE_CATALOGUS_CATEGORIEEN,
  CONVENTIE_CONFLICT_MATRIX,
  berekenSysteemKarakteristiek,
  detecteerSysteemConflicten,
} from '../src/engine/systemCardHelpers';
import {
  CONVENTIE_CATEGORIEEN,
  haalConventieBibliotheekItems,
} from '../src/engine/conventieBibliotheekHelpers';
import { SYSTEEMKAART_FASEN } from '../src/ui/components/ConventionManagerView';
import { haalActieveTaalOp, stelActieveTaalIn } from '../src/i18n';
import { BodType, Kleur as BiedKleur, type BiedContext, type Bieding } from '../src/types/bidding';
import { Kleur, Rang, type Hand, type Kaart } from '../src/types/cards';

const RANG_MAP: Record<string, Rang> = {
  A: Rang.Aas,
  K: Rang.Heer,
  Q: Rang.Vrouw,
  J: Rang.Boer,
  T: Rang.Tien,
  '9': Rang.Negen,
  '8': Rang.Acht,
  '7': Rang.Zeven,
  '6': Rang.Zes,
  '5': Rang.Vijf,
  '4': Rang.Vier,
  '3': Rang.Drie,
  '2': Rang.Twee,
};

function maakHandVanPbn(pbn: string): Hand {
  const kleuren: Kleur[] = [Kleur.Schoppen, Kleur.Harten, Kleur.Ruiten, Kleur.Klaveren];
  const delen = pbn.split('.');
  if (delen.length !== 4) {
    throw new Error(`Ongeldige PBN hand: ${pbn}`);
  }
  const kaarten: Kaart[] = [];
  delen.forEach((deel, idx) => {
    const kleur = kleuren[idx];
    for (const ch of deel) {
      if (ch === '-') continue;
      const rang = RANG_MAP[ch];
      if (!rang) throw new Error(`Ongeldig kaartteken '${ch}' in ${pbn}`);
      kaarten.push({ kleur, rang });
    }
  });
  if (kaarten.length !== 13) {
    throw new Error(`Hand ${pbn} heeft ${kaarten.length} kaarten i.p.v. 13`);
  }
  return kaarten;
}

function maakContext(
  biedverloop: Bieding[] = [],
  speler: BiedContext['speler'] = 'south'
): BiedContext {
  const laatsteNietPas = [...biedverloop].reverse().find((b) => b.type !== BodType.Pas);
  return {
    biedverloop,
    isAanBod: true,
    isGedoubleerd: laatsteNietPas?.type === BodType.Double,
    isRegedoubleerd: laatsteNietPas?.type === BodType.Redouble,
    kwetsbaarheid: { wij: false, zij: false },
    speler,
  };
}

function bod(niveau: number, kleur: BiedKleur, speler: BiedContext['speler']): Bieding {
  return {
    type: BodType.Bod,
    niveau,
    kleur,
    speler,
    ...(kleur === BiedKleur.SansAtout ? { isSansAtout: true } : {}),
  };
}

function pas(speler: BiedContext['speler']): Bieding {
  return { type: BodType.Pas, speler };
}

function kloonStandaardVijfkaartHoog(
  overrides: Partial<BiedSysteemProfiel> = {}
): BiedSysteemProfiel {
  const basis = INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'standaard-vijfkaart-hoog');
  if (!basis) {
    throw new Error('standaard-vijfkaart-hoog niet gevonden');
  }
  const gekloond = JSON.parse(JSON.stringify(basis)) as BiedSysteemProfiel;
  return {
    ...gekloond,
    ingebouwd: false,
    isReadOnly: false,
    isStandaard: false,
    ...overrides,
    actieveFamilies: {
      ...gekloond.actieveFamilies,
      ...(overrides.actieveFamilies ?? {}),
    },
    familieKeuzes: {
      ...(gekloond.familieKeuzes ?? {}),
      ...(overrides.familieKeuzes ?? {}),
    },
  };
}

function assertMeertaligEnSaNt(
  tekst: MeertaligeBiedTekst | string | undefined,
  context: string
): void {
  expect(tekst, `Ontbrekende tekst bij ${context}`).toBeDefined();
  expect(typeof tekst, `Tekst bij ${context} moet een {nl, en, fr} object zijn`).toBe('object');
  if (tekst && typeof tekst === 'object') {
    expect(tekst.nl?.trim().length, `Lege nl bij ${context}`).toBeGreaterThan(0);
    expect(tekst.en?.trim().length, `Lege en bij ${context}`).toBeGreaterThan(0);
    expect(tekst.fr?.trim().length, `Lege fr bij ${context}`).toBeGreaterThan(0);
    expect(tekst.nl).not.toMatch(/\b[1-7]NT\b/);
    expect(tekst.fr).not.toMatch(/\b[1-7]NT\b/);
    expect(tekst.en).not.toMatch(/\b[1-7]SA\b/);
  }
}

const NIEUWE_FAMILIES = [
  'sef-sterke-opening',
  'roudi',
  'derde-kleur-forcing',
  'benji-2c-2d',
] as const;

describe('Sessie 248 — Conventiebibliotheek completeren voor Frans SEF & Engels Benji/Acol', () => {
  const oorspronkelijkeTaal = haalActieveTaalOp();

  afterEach(() => {
    stelActieveTaalIn(oorspronkelijkeTaal);
  });

  describe('1. Registratie, meertaligheid (B16), exclusiviteit en standaard-uit status', () => {
    it('registreert sef-sterke-opening, roudi, derde-kleur-forcing en benji-2c-2d met volledige NL/EN(NT)/FR(SA) teksten', () => {
      for (const famId of NIEUWE_FAMILIES) {
        const fam = ALLE_BASIS_FAMILIES.find((f) => f.id === famId);
        expect(fam, `Familie ${famId} ontbreekt in ALLE_BASIS_FAMILIES`).toBeDefined();
        expect(fam!.standaardActief).toBe(false);
        assertMeertaligEnSaNt(fam!.naam, `familie ${famId} naam`);
        assertMeertaligEnSaNt(fam!.beschrijving, `familie ${famId} beschrijving`);

        const regels: BiedRegel[] = ALLE_BASIS_REGELS.filter((r) => r.familieId === famId);
        expect(regels.length, `Regels ontbreken voor ${famId}`).toBeGreaterThan(0);
        for (const r of regels) {
          assertMeertaligEnSaNt(r.naam, `regel ${r.id} naam`);
          assertMeertaligEnSaNt(r.beschrijving, `regel ${r.id} beschrijving`);
        }
      }

      // twee-over-een-gf optie kracht ('manche-forcing' | '1-ronde-forcing')
      const gfFam = ALLE_BASIS_FAMILIES.find((f) => f.id === 'twee-over-een-gf')!;
      expect(gfFam.opties?.kracht).toBeDefined();
      expect(gfFam.opties?.kracht.keuzes).toEqual(['manche-forcing', '1-ronde-forcing']);
      expect(gfFam.opties?.kracht.standaard).toBe('manche-forcing');
      assertMeertaligEnSaNt(gfFam.opties?.kracht.label, 'twee-over-een-gf optie kracht');

      for (const sys of INGEBOUWDE_JSON_SYSTEMEN) {
        const validatie = valideerBiedSysteemData({
          systeem: sys,
          regels: ALLE_BASIS_REGELS,
          families: ALLE_BASIS_FAMILIES,
        });
        expect(validatie.isGeldig, `Validatiefout in ${sys.id}: ${validatie.fouten.join('; ')}`).toBe(
          true
        );
        expect(detecteerSysteemConflicten(sys)).toEqual([]);
      }
    });

    it('houdt de 4 nieuwe families standaard UIT op ingebouwde NBB/Acol-systemen', () => {
      for (const sys of INGEBOUWDE_JSON_SYSTEMEN) {
        if (sys.id === 'le-sef') continue;
        const { regels } = resolveBiedSysteemRegels(sys);
        for (const famId of NIEUWE_FAMILIES) {
          expect(regels.some((r) => r.familieId === famId)).toBe(false);
        }
      }
    });

    it('koppelt families aan systeemkaart-hoofdstukken, fasen, catalogus, conflictmatrix en CONVENTIE_CATEGORIEEN (NL/EN/FR)', () => {
      const h1 = SYSTEEMKAART_HOOFDSTUKKEN.find((h) => h.id === '1-niveau-antwoorden')!;
      const h2 = SYSTEEMKAART_HOOFDSTUKKEN.find((h) => h.id === '2-niveau-preemptief')!;
      expect(h2.familieIds).toContain('sef-sterke-opening');
      expect(h2.familieIds).toContain('benji-2c-2d');
      expect(h1.familieIds).toContain('roudi');
      expect(h1.familieIds).toContain('derde-kleur-forcing');

      const fase1 = SYSTEEMKAART_FASEN.find((f) => f.id === 'algemeen-openingen')!;
      const fase2 = SYSTEEMKAART_FASEN.find((f) => f.id === 'bijbiedingen-herbiedingen')!;
      expect(fase1.familieIds).toContain('sef-sterke-opening');
      expect(fase1.familieIds).toContain('benji-2c-2d');
      expect(fase2.familieIds).toContain('roudi');
      expect(fase2.familieIds).toContain('derde-kleur-forcing');

      const cat1 = CONVENTIE_CATALOGUS_CATEGORIEEN.find((c) => c.id === 'openingen')!;
      const cat2 = CONVENTIE_CATALOGUS_CATEGORIEEN.find((c) => c.id === 'antwoorden-herbiedingen')!;
      expect(cat1.familieIds).toContain('sef-sterke-opening');
      expect(cat1.familieIds).toContain('benji-2c-2d');
      expect(cat2.familieIds).toContain('roudi');
      expect(cat2.familieIds).toContain('derde-kleur-forcing');

      const checkbackConflict = CONVENTIE_CONFLICT_MATRIX.find(
        (g) => g.exclusieveGroep === 'checkback-1sa'
      )!;
      expect(checkbackConflict.familieIds).toContain('roudi');

      for (const taal of ['nl', 'en', 'fr'] as const) {
        expect(CONVENTIE_CATEGORIEEN[taal].length).toBeGreaterThan(0);
        const items = haalConventieBibliotheekItems(taal);
        for (const famId of NIEUWE_FAMILIES) {
          const item = items.find((i) => i.familie.id === famId);
          expect(item, `${famId} ontbreekt in bibliotheek (${taal})`).toBeDefined();
          expect(item!.regels.length).toBeGreaterThan(0);
        }
      }

      const sefProfiel = kloonStandaardVijfkaartHoog({
        actieveFamilies: {
          'sterke-2klaver': false,
          'sef-sterke-opening': true,
          'checkback-uit': false,
          roudi: true,
          'derde-kleur-forcing': true,
        },
      });
      const kar = berekenSysteemKarakteristiek(sefProfiel, 'nl');
      expect(kar.belangrijksteConventies.some((c) => c.includes('Roudi'))).toBe(true);
      expect(kar.belangrijksteConventies.some((c) => c.includes('3e Kleur'))).toBe(true);
    });
  });

  describe('2. Frans SEF: sef-sterke-opening (2♣ Fort indéterminé & 2♦ Forcing de Manche)', () => {
    const sefProfiel = () =>
      kloonStandaardVijfkaartHoog({
        actieveFamilies: {
          'sterke-2klaver': false,
          'zwakke-twee': false,
          'sef-sterke-opening': true,
        },
      });

    it('biedt SEF 2♣ (22 HCP bal) → 2♦ relais → 2SA', () => {
      const profiel = sefProfiel();
      const hand22Bal = maakHandVanPbn('AK42.AK4.KQ3.QJ2');
      const openRes = kiesBiedingMetTrace(hand22Bal, maakContext([], 'north'), undefined, profiel);
      expect(openRes.bid).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Klaveren,
        alert: true,
      });
      expect(openRes.trace.selectedBid.triggeringRuleId).toBe('sef-2c-fort-indetermine');

      const respRes = kiesBiedingMetTrace(
        maakHandVanPbn('Q854.J94.T863.72'),
        maakContext([bod(2, BiedKleur.Klaveren, 'north'), pas('east')], 'south'),
        undefined,
        profiel
      );
      expect(respRes.bid).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Ruiten,
        alert: true,
      });
      expect(respRes.trace.selectedBid.triggeringRuleId).toBe('sef-2c-antw-2d-relais');

      const rebidRes = kiesBiedingMetTrace(
        hand22Bal,
        maakContext(
          [
            bod(2, BiedKleur.Klaveren, 'north'),
            pas('east'),
            bod(2, BiedKleur.Ruiten, 'south'),
            pas('west'),
          ],
          'north'
        ),
        undefined,
        profiel
      );
      expect(rebidRes.bid).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.SansAtout,
      });
      expect(rebidRes.trace.selectedBid.triggeringRuleId).toBe('sef-2c-rebid-2sa-22-23');
    });

    it('biedt SEF 2♦ (25 HCP, mancheforcing) → 2♥ relais', () => {
      const profiel = sefProfiel();
      const hand25 = maakHandVanPbn('AKQ2.AK4.KJ3.KQ2');
      const openRes = kiesBiedingMetTrace(hand25, maakContext([], 'north'), undefined, profiel);
      expect(openRes.bid).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Ruiten,
        alert: true,
      });
      expect(openRes.trace.selectedBid.triggeringRuleId).toBe('sef-2d-forcing-manche');
      expect(openRes.trace.selectedBid.forcingStatus).toBe('manche-forcing');

      const respRes = kiesBiedingMetTrace(
        maakHandVanPbn('Q854.J94.T863.72'),
        maakContext([bod(2, BiedKleur.Ruiten, 'north'), pas('east')], 'south'),
        undefined,
        profiel
      );
      expect(respRes.bid).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Harten,
        alert: true,
      });
      expect(respRes.trace.selectedBid.triggeringRuleId).toBe('sef-2d-antw-2h-relais');
    });
  });

  describe('3. Frans SEF: Roudi (2♣ checkback na 1x – 1y – 1SA)', () => {
    const roudiProfiel = () =>
      kloonStandaardVijfkaartHoog({
        actieveFamilies: {
          'checkback-uit': false,
          roudi: true,
        },
      });

    it('biedt 1♣ – Pas – 1♥ – Pas – 1SA – Pas – 2♣ en openaar toont 2♥ (min + 3-kaart ♥), 2♦ (min, geen fit) of 2♠ (max + fit)', () => {
      const profiel = roudiProfiel();
      const ctxVraag = maakContext(
        [
          bod(1, BiedKleur.Klaveren, 'north'),
          pas('east'),
          bod(1, BiedKleur.Harten, 'south'),
          pas('west'),
          bod(1, BiedKleur.SansAtout, 'north'),
          pas('east'),
        ],
        'south'
      );
      const resVraag = kiesBiedingMetTrace(
        maakHandVanPbn('K84.AJ952.KQ2.83'),
        ctxVraag,
        undefined,
        profiel
      );
      expect(resVraag.bid).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Klaveren,
        alert: true,
      });
      expect(resVraag.trace.selectedBid.triggeringRuleId).toBe('roudi-2c-vraag');

      const ctxAntw = maakContext(
        [
          bod(1, BiedKleur.Klaveren, 'north'),
          pas('east'),
          bod(1, BiedKleur.Harten, 'south'),
          pas('west'),
          bod(1, BiedKleur.SansAtout, 'north'),
          pas('east'),
          bod(2, BiedKleur.Klaveren, 'south'),
          pas('west'),
        ],
        'north'
      );

      // Min (13 HCP) + 3-kaart ♥ -> 2♥
      const resMinFit = kiesBiedingMetTrace(
        maakHandVanPbn('Q84.KJ4.AT63.K92'),
        ctxAntw,
        undefined,
        profiel
      );
      expect(resMinFit.bid).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Harten,
        alert: true,
      });
      expect(resMinFit.trace.selectedBid.triggeringRuleId).toBe('roudi-opener-2h-min-fit');

      // Min (12 HCP), geen 3-kaart ♥ -> 2♦
      expect(
        kiesBiedingMetTrace(maakHandVanPbn('Q84.K4.AT63.K952'), ctxAntw, undefined, profiel).trace
          .selectedBid.triggeringRuleId
      ).toBe('roudi-opener-2d-min-geen-fit');

      // Max (14 HCP) + 3-kaart ♥ -> 2♠
      expect(
        kiesBiedingMetTrace(maakHandVanPbn('J84.KJ4.AQ63.K92'), ctxAntw, undefined, profiel).trace
          .selectedBid.triggeringRuleId
      ).toBe('roudi-opener-2s-max-fit');
    });
  });

  describe('4. 3e Kleur Forcing (derde-kleur-forcing)', () => {
    const derdeKleurProfiel = () =>
      kloonStandaardVijfkaartHoog({
        actieveFamilies: {
          'vierde-kleur': false,
          'derde-kleur-forcing': true,
        },
      });

    it('biedt 2♦ (3e kleur forcing, 1 ronde) na 1♣ – 1♥ – 2♣ en openaar toont 3-krt steun (2♥) of stop (2SA)', () => {
      const profiel = derdeKleurProfiel();
      const ctx3k = maakContext(
        [
          bod(1, BiedKleur.Klaveren, 'north'),
          pas('east'),
          bod(1, BiedKleur.Harten, 'south'),
          pas('west'),
          bod(2, BiedKleur.Klaveren, 'north'),
          pas('east'),
        ],
        'south'
      );

      const res2D = kiesBiedingMetTrace(
        maakHandVanPbn('94.AK984.KQ62.83'),
        ctx3k,
        undefined,
        profiel
      );
      expect(res2D.bid).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Ruiten,
        alert: true,
      });
      expect(res2D.trace.selectedBid.forcingStatus).toBe('forcing-1-ronde');

      const ctxOpener = maakContext(
        [
          bod(1, BiedKleur.Klaveren, 'north'),
          pas('east'),
          bod(1, BiedKleur.Harten, 'south'),
          pas('west'),
          bod(2, BiedKleur.Klaveren, 'north'),
          pas('east'),
          bod(2, BiedKleur.Ruiten, 'south'),
          pas('west'),
        ],
        'north'
      );

      expect(
        bepaalBieding(maakHandVanPbn('K84.Q73.J62.AK85'), ctxOpener, profiel).bod
      ).toMatchObject({ type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten });

      expect(
        bepaalBieding(maakHandVanPbn('Q84.73.AK62.KQ85'), ctxOpener, profiel).bod
      ).toMatchObject({ type: BodType.Bod, niveau: 2, kleur: BiedKleur.SansAtout });
    });
  });

  describe('5. Engels Benji Acol (benji-2c-2d) & schakelbare Acol 2-over-1 (10+ HCP, F1R)', () => {
    const benjiProfiel = () =>
      kloonStandaardVijfkaartHoog({
        actieveFamilies: {
          'sterke-2klaver': false,
          'zwakke-twee': false,
          'benji-2c-2d': true,
        },
      });

    it('biedt Benji 2♣ (8,5 speelslagen) → 2♦ relais, en Benji 2♦ (mancheforcing, 24 HCP) → 2♥ relais', () => {
      const profiel = benjiProfiel();

      // 8,5 speelslagen -> 2♣ (1-ronde forcing)
      const hand85Slagen = maakHandVanPbn('AKQ876.AKJ.432.2');
      const res2C = kiesBiedingMetTrace(hand85Slagen, maakContext([], 'north'), undefined, profiel);
      expect(res2C.bid).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Klaveren,
        alert: true,
      });
      expect(res2C.trace.selectedBid.triggeringRuleId).toBe('benji-2c-sterk');
      expect(res2C.trace.selectedBid.forcingStatus).toBe('forcing-1-ronde');

      const resp2D = kiesBiedingMetTrace(
        maakHandVanPbn('Q854.J94.T863.72'),
        maakContext([bod(2, BiedKleur.Klaveren, 'north'), pas('east')], 'south'),
        undefined,
        profiel
      );
      expect(resp2D.bid).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Ruiten,
        alert: true,
      });
      expect(resp2D.trace.selectedBid.triggeringRuleId).toBe('benji-2c-antw-2d-relais');

      // 24 HCP -> 2♦ (mancheforcing)
      const hand24 = maakHandVanPbn('AKQ2.AK4.K73.KQ2');
      const res2D = kiesBiedingMetTrace(hand24, maakContext([], 'north'), undefined, profiel);
      expect(res2D.bid).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Ruiten,
        alert: true,
      });
      expect(res2D.trace.selectedBid.triggeringRuleId).toBe('benji-2d-mancheforcing');
      expect(res2D.trace.selectedBid.forcingStatus).toBe('manche-forcing');

      const resp2H = kiesBiedingMetTrace(
        maakHandVanPbn('Q854.J94.T863.72'),
        maakContext([bod(2, BiedKleur.Ruiten, 'north'), pas('east')], 'south'),
        undefined,
        profiel
      );
      expect(resp2H.bid).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Harten,
        alert: true,
      });
      expect(resp2H.trace.selectedBid.triggeringRuleId).toBe('benji-2d-antw-2h-relais');
    });

    it('laat twee-over-een-gf schakelen tussen manche-forcing (12+ HCP) en 1-ronde-forcing (10+ HCP Acol) zonder dubbele regels', () => {
      const aantalRegelsVoor = ALLE_BASIS_REGELS.filter(
        (r) => r.familieId === 'twee-over-een-gf'
      ).length;
      expect(aantalRegelsVoor).toBe(16);

      const acol2o1Profiel = kloonStandaardVijfkaartHoog({
        actieveFamilies: {
          'twee-over-een-gf': true,
        },
        familieKeuzes: {
          'twee-over-een-gf': {
            kracht: '1-ronde-forcing',
            eenSaAntwoord: 'semi-forcing',
          },
        },
      });

      const ctx = maakContext([bod(1, BiedKleur.Schoppen, 'north'), pas('east')], 'south');
      // 10 HCP, 5-kaart ♣ -> in Acol 1-ronde-forcing wel 2♣ (forcing-1-ronde), in MF niet 2o1-1s-2c-gf
      const hand10Hcp = maakHandVanPbn('94.J94.Q73.AK852');
      const resAcol = kiesBiedingMetTrace(hand10Hcp, ctx, undefined, acol2o1Profiel);
      expect(resAcol.bid).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Klaveren,
      });
      expect(resAcol.trace.selectedBid.triggeringRuleId).toBe('2o1-1s-2c-gf');
      expect(resAcol.trace.selectedBid.forcingStatus).toBe('forcing-1-ronde');

      const gfProfiel = kloonStandaardVijfkaartHoog({
        actieveFamilies: {
          'twee-over-een-gf': true,
        },
        familieKeuzes: {
          'twee-over-een-gf': {
            kracht: 'manche-forcing',
            eenSaAntwoord: 'semi-forcing',
          },
        },
      });
      const resGf = kiesBiedingMetTrace(hand10Hcp, ctx, undefined, gfProfiel);
      expect(resGf.trace.selectedBid.triggeringRuleId).not.toBe('2o1-1s-2c-gf');
    });
  });
});
