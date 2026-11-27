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
  berekenSysteemKarakteristiek,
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

function assertMeertaligEnSaNt(tekst: MeertaligeBiedTekst | string | undefined, context: string): void {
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

describe('Sessie 247 — Conventiebibliotheek afronden met 2/1 GF, Transfer Walsh (1♣) & Niemeijer-uitbreiding', () => {
  const oorspronkelijkeTaal = haalActieveTaalOp();

  afterEach(() => {
    stelActieveTaalIn(oorspronkelijkeTaal);
  });

  describe('1. Registratie, meertaligheid (B16) en standaard-uit status', () => {
    it('registreert transfer-walsh-1c, twee-over-een-gf en uitgebreide niemeijer-2sa met NL/EN(NT)/FR(SA) teksten', () => {
      for (const famId of ['transfer-walsh-1c', 'twee-over-een-gf'] as const) {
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

      const tw1cRegels = ALLE_BASIS_REGELS.filter((r) => r.familieId === 'transfer-walsh-1c');
      expect(tw1cRegels.length).toBeGreaterThanOrEqual(11);

      const gfFam = ALLE_BASIS_FAMILIES.find((f) => f.id === 'twee-over-een-gf')!;
      expect(gfFam.opties?.eenSaAntwoord).toBeDefined();
      expect(gfFam.opties?.eenSaAntwoord.keuzes).toEqual(['semi-forcing', 'forcing']);
      expect(gfFam.opties?.eenSaAntwoord.standaard).toBe('semi-forcing');
      assertMeertaligEnSaNt(gfFam.opties?.eenSaAntwoord.label, 'twee-over-een-gf optie eenSaAntwoord');

      const niemeijerFam = ALLE_BASIS_FAMILIES.find((f) => f.id === 'niemeijer-2sa')!;
      expect(niemeijerFam).toBeDefined();
      assertMeertaligEnSaNt(niemeijerFam.naam, 'niemeijer-2sa naam');
      assertMeertaligEnSaNt(niemeijerFam.beschrijving, 'niemeijer-2sa beschrijving');

      const nieuweNiemeijerIds = [
        'niemeijer-3s-beide-laag',
        'niemeijer-4c-transfer-h',
        'niemeijer-na-4c-4d',
        'niemeijer-4d-transfer-s',
        'niemeijer-na-4d-4h',
      ];
      for (const id of nieuweNiemeijerIds) {
        const regel = ALLE_BASIS_REGELS.find((r) => r.id === id);
        expect(regel, `Niemeijer-regel ${id} ontbreekt`).toBeDefined();
        assertMeertaligEnSaNt(regel!.naam, `regel ${id} naam`);
        assertMeertaligEnSaNt(regel!.beschrijving, `regel ${id} beschrijving`);
      }

      for (const sys of INGEBOUWDE_JSON_SYSTEMEN) {
        const validatie = valideerBiedSysteemData({
          systeem: sys,
          regels: ALLE_BASIS_REGELS,
          families: ALLE_BASIS_FAMILIES,
        });
        expect(validatie.isGeldig, `Validatiefout in ${sys.id}: ${validatie.fouten.join('; ')}`).toBe(
          true
        );
      }
    });

    it('houdt transfer-walsh-1c en twee-over-een-gf standaard UIT in ingebouwde NBB/Acol-systemen', () => {
      for (const sys of INGEBOUWDE_JSON_SYSTEMEN) {
        const { regels } = resolveBiedSysteemRegels(sys);
        expect(regels.some((r) => r.familieId === 'transfer-walsh-1c')).toBe(false);
        expect(regels.some((r) => r.familieId === 'twee-over-een-gf')).toBe(false);
      }
    });

    it('koppelt de families in systeemkaart-hoofdstukken, fasen, catalogus en CONVENTIE_CATEGORIEEN (NL/EN/FR)', () => {
      const h1 = SYSTEEMKAART_HOOFDSTUKKEN.find((h) => h.id === '1-niveau-antwoorden')!;
      const h3 = SYSTEEMKAART_HOOFDSTUKKEN.find((h) => h.id === 'sa-systeem')!;
      expect(h1.familieIds).toContain('transfer-walsh-1c');
      expect(h1.familieIds).toContain('twee-over-een-gf');
      expect(h3.familieIds).toContain('niemeijer-2sa');

      expect(SYSTEEMKAART_FASEN).toHaveLength(5);
      const fase2 = SYSTEEMKAART_FASEN.find((f) => f.id === 'bijbiedingen-herbiedingen')!;
      expect(fase2.familieIds).toContain('transfer-walsh-1c');
      expect(fase2.familieIds).toContain('twee-over-een-gf');
      expect(fase2.familieIds).toContain('niemeijer-2sa');

      const cat2 = CONVENTIE_CATALOGUS_CATEGORIEEN.find((c) => c.id === 'antwoorden-herbiedingen')!;
      expect(cat2.familieIds).toContain('transfer-walsh-1c');
      expect(cat2.familieIds).toContain('twee-over-een-gf');
      expect(cat2.familieIds).toContain('niemeijer-2sa');

      for (const taal of ['nl', 'en', 'fr'] as const) {
        expect(CONVENTIE_CATEGORIEEN[taal].some((c) => c.id === '1-niveau')).toBe(true);
        expect(CONVENTIE_CATEGORIEEN[taal].some((c) => c.id === 'sa-systeem')).toBe(true);
        const items = haalConventieBibliotheekItems(taal);
        for (const famId of ['transfer-walsh-1c', 'twee-over-een-gf', 'niemeijer-2sa'] as const) {
          const item = items.find((i) => i.familie.id === famId);
          expect(item, `${famId} ontbreekt in bibliotheek (${taal})`).toBeDefined();
          expect(item!.regels.length).toBeGreaterThan(0);
        }
        const gfItem = items.find((i) => i.familie.id === 'twee-over-een-gf')!;
        const nieItem = items.find((i) => i.familie.id === 'niemeijer-2sa')!;
        if (taal === 'en') {
          expect(gfItem.beschrijving).toContain('NT');
          expect(nieItem.naam).toContain('NT');
        } else {
          expect(gfItem.beschrijving).toContain('SA');
          expect(nieItem.naam).toContain('SA');
        }
      }

      const profielMetNieuw = kloonStandaardVijfkaartHoog({
        actieveFamilies: {
          'transfer-walsh-1c': true,
          'twee-over-een-gf': true,
        },
      });
      const kar = berekenSysteemKarakteristiek(profielMetNieuw, 'nl');
      expect(kar.belangrijksteConventies.some((c) => c.includes('Transfer Walsh'))).toBe(true);
      expect(kar.belangrijksteConventies.some((c) => c.includes('2/1'))).toBe(true);
    });
  });

  describe('2. Transfer Walsh (1♣)', () => {
    const twProfiel = () =>
      kloonStandaardVijfkaartHoog({
        actieveFamilies: {
          'transfer-walsh-1c': true,
        },
      });

    it('biedt 1♦ (transfer ♥), 1♥ (transfer ♠) en 1♠ (geen 4-krt hoog) na 1♣ – Pas', () => {
      const profiel = twProfiel();
      const ctx = maakContext([bod(1, BiedKleur.Klaveren, 'north'), pas('east')], 'south');

      // 4-kaart ♥, 9 HCP -> 1♦ (alert)
      const res1D = kiesBiedingMetTrace(
        maakHandVanPbn('94.AK84.QT63.852'),
        ctx,
        undefined,
        profiel
      );
      expect(res1D.bid).toMatchObject({
        type: BodType.Bod,
        niveau: 1,
        kleur: BiedKleur.Ruiten,
        alert: true,
      });
      expect(res1D.trace.selectedBid.triggeringRuleId).toBe('tw1c-antw-1d-transfer-h');

      // 4-kaart ♠, <4 ♥, 8 HCP -> 1♥ (alert)
      const res1H = kiesBiedingMetTrace(
        maakHandVanPbn('KQ84.94.QJ63.852'),
        ctx,
        undefined,
        profiel
      );
      expect(res1H.bid).toMatchObject({
        type: BodType.Bod,
        niveau: 1,
        kleur: BiedKleur.Harten,
        alert: true,
      });
      expect(res1H.trace.selectedBid.triggeringRuleId).toBe('tw1c-antw-1h-transfer-s');

      // Geen 4-kaart hoog, 8 HCP -> 1♠ (alert)
      const res1S = kiesBiedingMetTrace(
        maakHandVanPbn('942.Q84.KJ63.Q82'),
        ctx,
        undefined,
        profiel
      );
      expect(res1S.bid).toMatchObject({
        type: BodType.Bod,
        niveau: 1,
        kleur: BiedKleur.Schoppen,
        alert: true,
      });
      expect(res1S.trace.selectedBid.triggeringRuleId).toBe('tw1c-antw-1s-geen-hoog');
    });

    it('handelt opener-rebids na 1♣ – 1♦ af: 1♥ acceptatie (13 HCP, 2/3 ♥) en 1SA (18 HCP bal)', () => {
      const profiel = twProfiel();
      const ctx = maakContext(
        [
          bod(1, BiedKleur.Klaveren, 'north'),
          pas('east'),
          bod(1, BiedKleur.Ruiten, 'south'),
          pas('west'),
        ],
        'north'
      );

      const res1H = kiesBiedingMetTrace(
        maakHandVanPbn('A94.K84.Q62.KJ85'),
        ctx,
        undefined,
        profiel
      );
      expect(res1H.bid).toMatchObject({
        type: BodType.Bod,
        niveau: 1,
        kleur: BiedKleur.Harten,
      });
      expect(res1H.trace.selectedBid.triggeringRuleId).toBe('tw1c-rebid-1d-1h-accept');

      const res1SA = kiesBiedingMetTrace(
        maakHandVanPbn('AK4.Q84.KQ6.KJ85'),
        ctx,
        undefined,
        profiel
      );
      expect(res1SA.bid).toMatchObject({
        type: BodType.Bod,
        niveau: 1,
        kleur: BiedKleur.SansAtout,
        alert: true,
      });
      expect(res1SA.trace.selectedBid.triggeringRuleId).toBe('tw1c-rebid-1d-1sa-18-19');

      // 4-kaart ♥ fit: 2♥ (13 HCP) en 3♥ (16 HCP)
      expect(
        bepaalBieding(maakHandVanPbn('A94.KQ84.762.KJ5'), ctx, profiel).bod
      ).toMatchObject({ type: BodType.Bod, niveau: 2, kleur: BiedKleur.Harten });
      expect(
        bepaalBieding(maakHandVanPbn('AK4.KQ84.762.KJ5'), ctx, profiel).bod
      ).toMatchObject({ type: BodType.Bod, niveau: 3, kleur: BiedKleur.Harten });
    });

    it('handelt opener-rebids na 1♣ – 1♥ af: 1♠ acceptatie en 1SA (18 HCP bal)', () => {
      const profiel = twProfiel();
      const ctx = maakContext(
        [
          bod(1, BiedKleur.Klaveren, 'north'),
          pas('east'),
          bod(1, BiedKleur.Harten, 'south'),
          pas('west'),
        ],
        'north'
      );

      expect(
        kiesBiedingMetTrace(maakHandVanPbn('K84.A94.Q62.KJ85'), ctx, undefined, profiel).trace
          .selectedBid.triggeringRuleId
      ).toBe('tw1c-rebid-1h-1s-accept');
      expect(
        kiesBiedingMetTrace(maakHandVanPbn('Q84.AK4.KQ6.KJ85'), ctx, undefined, profiel).trace
          .selectedBid.triggeringRuleId
      ).toBe('tw1c-rebid-1h-1sa-18-19');
    });
  });

  describe('3. 2/1 Mancheforcing & Jacoby 2SA', () => {
    const gfProfiel = (eenSaKeuze: 'semi-forcing' | 'forcing' = 'semi-forcing') =>
      kloonStandaardVijfkaartHoog({
        actieveFamilies: {
          'twee-over-een-gf': true,
        },
        familieKeuzes: {
          'twee-over-een-gf': { eenSaAntwoord: eenSaKeuze },
        },
      });

    it('biedt 1♠ – Pas – 2♣ (mancheforcing) met 12+ HCP en 5-kaart ♣', () => {
      const profiel = gfProfiel();
      const ctx = maakContext([bod(1, BiedKleur.Schoppen, 'north'), pas('east')], 'south');
      const res = kiesBiedingMetTrace(
        maakHandVanPbn('94.KJ4.Q73.AKJ85'),
        ctx,
        undefined,
        profiel
      );
      expect(res.bid).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Klaveren,
      });
      expect(res.trace.selectedBid.triggeringRuleId).toBe('2o1-1s-2c-gf');
      expect(res.trace.selectedBid.forcingStatus).toBe('manche-forcing');
    });

    it('biedt 1♥ – Pas – 2SA Jacoby (4+ ♥, 13 HCP, alert, MF) en opener rebids 4♥ (min) vs 3♣ (singleton ♣) vs 3♥ (extra)', () => {
      const profiel = gfProfiel();
      const ctxAntw = maakContext([bod(1, BiedKleur.Harten, 'north'), pas('east')], 'south');
      const resJacoby = kiesBiedingMetTrace(
        maakHandVanPbn('K84.AJ94.KQ6.732'),
        ctxAntw,
        undefined,
        profiel
      );
      expect(resJacoby.bid).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.SansAtout,
        alert: true,
      });
      expect(resJacoby.trace.selectedBid.triggeringRuleId).toBe('2o1-1hs-2sa-jacoby');
      expect(resJacoby.trace.selectedBid.forcingStatus).toBe('manche-forcing');

      const ctxRebid = maakContext(
        [
          bod(1, BiedKleur.Harten, 'north'),
          pas('east'),
          bod(2, BiedKleur.SansAtout, 'south'),
          pas('west'),
        ],
        'north'
      );

      // Minimum zonder kortheid -> 4♥
      const res4H = kiesBiedingMetTrace(
        maakHandVanPbn('K84.AK984.Q62.Q3'),
        ctxRebid,
        undefined,
        profiel
      );
      expect(res4H.bid).toMatchObject({
        type: BodType.Bod,
        niveau: 4,
        kleur: BiedKleur.Harten,
      });
      expect(res4H.trace.selectedBid.triggeringRuleId).toBe('2o1-jacoby-rebid-4h-min');

      // Singleton ♣ -> 3♣ (alert)
      const res3C = kiesBiedingMetTrace(
        maakHandVanPbn('K84.AK984.Q632.3'),
        ctxRebid,
        undefined,
        profiel
      );
      expect(res3C.bid).toMatchObject({
        type: BodType.Bod,
        niveau: 3,
        kleur: BiedKleur.Klaveren,
        alert: true,
      });
      expect(res3C.trace.selectedBid.triggeringRuleId).toBe('2o1-jacoby-rebid-3c-kort');

      // Extra kracht (16 HCP) zonder kortheid -> 3♥
      const res3H = kiesBiedingMetTrace(
        maakHandVanPbn('AK4.AK984.Q62.Q3'),
        ctxRebid,
        undefined,
        profiel
      );
      expect(res3H.bid).toMatchObject({
        type: BodType.Bod,
        niveau: 3,
        kleur: BiedKleur.Harten,
      });
      expect(res3H.trace.selectedBid.triggeringRuleId).toBe('2o1-jacoby-rebid-3h-extra');
    });

    it('past 1SA-antwoord op 1♥/1♠ aan op familieKeuze eenSaAntwoord (forcing vs semi-forcing)', () => {
      const ctx = maakContext([bod(1, BiedKleur.Harten, 'north'), pas('east')], 'south');
      const hand = maakHandVanPbn('942.84.KJ63.KQ82');

      const resForcing = kiesBiedingMetTrace(hand, ctx, undefined, gfProfiel('forcing'));
      expect(resForcing.bid).toMatchObject({
        type: BodType.Bod,
        niveau: 1,
        kleur: BiedKleur.SansAtout,
        alert: true,
      });
      expect(resForcing.trace.selectedBid.triggeringRuleId).toBe('2o1-1hs-1sa');
      expect(resForcing.trace.selectedBid.forcingStatus).toBe('forcing-1-ronde');

      const resSemi = kiesBiedingMetTrace(hand, ctx, undefined, gfProfiel('semi-forcing'));
      expect(resSemi.bid).toMatchObject({
        type: BodType.Bod,
        niveau: 1,
        kleur: BiedKleur.SansAtout,
      });
      expect(resSemi.trace.selectedBid.triggeringRuleId).toBe('2o1-1hs-1sa-semi');
      expect(resSemi.trace.selectedBid.forcingStatus).toBe('non-forcing');
    });
  });

  describe('4. Niemeijer-2SA uitbreiding (3♠ beide laag & 4♣/4♦ South African Texas)', () => {
    const niemeijerProfiel = () =>
      kloonStandaardVijfkaartHoog({
        actieveFamilies: {
          'stayman-2sa-klassiek': false,
          'niemeijer-2sa': true,
        },
      });

    it('biedt 2SA – Pas – 3♠ met 5-5 lage kleuren en 10+ HCP (alert, MF)', () => {
      const profiel = niemeijerProfiel();
      const ctx = maakContext([bod(2, BiedKleur.SansAtout, 'north'), pas('east')], 'south');
      const res = kiesBiedingMetTrace(
        maakHandVanPbn('84.7.AK853.KQ742'),
        ctx,
        undefined,
        profiel
      );
      expect(res.bid).toMatchObject({
        type: BodType.Bod,
        niveau: 3,
        kleur: BiedKleur.Schoppen,
        alert: true,
      });
      expect(res.trace.selectedBid.triggeringRuleId).toBe('niemeijer-3s-beide-laag');
    });

    it('biedt 2SA – Pas – 4♣ (→ 4♦) en 2SA – Pas – 4♦ (→ 4♥) als South African Texas transfers', () => {
      const profiel = niemeijerProfiel();
      const ctxAntw = maakContext([bod(2, BiedKleur.SansAtout, 'north'), pas('east')], 'south');

      const res4C = kiesBiedingMetTrace(
        maakHandVanPbn('84.KQT974.Q62.73'),
        ctxAntw,
        undefined,
        profiel
      );
      expect(res4C.bid).toMatchObject({
        type: BodType.Bod,
        niveau: 4,
        kleur: BiedKleur.Klaveren,
        alert: true,
      });
      expect(res4C.trace.selectedBid.triggeringRuleId).toBe('niemeijer-4c-transfer-h');

      const ctxNa4C = maakContext(
        [
          bod(2, BiedKleur.SansAtout, 'north'),
          pas('east'),
          bod(4, BiedKleur.Klaveren, 'south'),
          pas('west'),
        ],
        'north'
      );
      const res4DAccept = kiesBiedingMetTrace(
        maakHandVanPbn('AK4.QJ2.AK85.KT4'),
        ctxNa4C,
        undefined,
        profiel
      );
      expect(res4DAccept.bid).toMatchObject({
        type: BodType.Bod,
        niveau: 4,
        kleur: BiedKleur.Ruiten,
      });
      expect(res4DAccept.trace.selectedBid.triggeringRuleId).toBe('niemeijer-na-4c-4d');

      const res4D = kiesBiedingMetTrace(
        maakHandVanPbn('KQT974.84.Q62.73'),
        ctxAntw,
        undefined,
        profiel
      );
      expect(res4D.bid).toMatchObject({
        type: BodType.Bod,
        niveau: 4,
        kleur: BiedKleur.Ruiten,
        alert: true,
      });
      expect(res4D.trace.selectedBid.triggeringRuleId).toBe('niemeijer-4d-transfer-s');

      const ctxNa4D = maakContext(
        [
          bod(2, BiedKleur.SansAtout, 'north'),
          pas('east'),
          bod(4, BiedKleur.Ruiten, 'south'),
          pas('west'),
        ],
        'north'
      );
      const res4HAccept = kiesBiedingMetTrace(
        maakHandVanPbn('AK4.QJ2.AK85.KT4'),
        ctxNa4D,
        undefined,
        profiel
      );
      expect(res4HAccept.bid).toMatchObject({
        type: BodType.Bod,
        niveau: 4,
        kleur: BiedKleur.Harten,
      });
      expect(res4HAccept.trace.selectedBid.triggeringRuleId).toBe('niemeijer-na-4d-4h');
    });
  });
});
