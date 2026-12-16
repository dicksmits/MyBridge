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
import { haalConventieBibliotheekItems } from '../src/engine/conventieBibliotheekHelpers';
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
    // Grondregel B16: NL en FR gebruiken SA (geen NT), EN gebruikt NT (geen SA)
    expect(tekst.nl).not.toMatch(/\b[1-7]NT\b/);
    expect(tekst.fr).not.toMatch(/\b[1-7]NT\b/);
    expect(tekst.en).not.toMatch(/\b[1-7]SA\b/);
  }
}

describe('Sessie 246 — Conventiebibliotheek uitbreiden met Landy, Cappelletti & Drury', () => {
  const oorspronkelijkeTaal = haalActieveTaalOp();

  afterEach(() => {
    stelActieveTaalIn(oorspronkelijkeTaal);
  });

  describe('1. Registratie, meertaligheid (B16) en standaard-uit status', () => {
    const nieuweFamilieIds = ['landy', 'cappelletti', 'drury'] as const;

    it('registreert landy, cappelletti en drury in ALLE_BASIS_FAMILIES en ALLE_BASIS_REGELS zonder validatiefouten', () => {
      for (const famId of nieuweFamilieIds) {
        const fam = ALLE_BASIS_FAMILIES.find((f) => f.id === famId);
        expect(fam, `Familie ${famId} ontbreekt in ALLE_BASIS_FAMILIES`).toBeDefined();
        expect(fam!.standaardActief).toBe(false);
        assertMeertaligEnSaNt(fam!.naam, `familie ${famId} naam`);
        assertMeertaligEnSaNt(fam!.beschrijving, `familie ${famId} beschrijving`);

        const regels: BiedRegel[] = ALLE_BASIS_REGELS.filter((r) => r.familieId === famId);
        expect(regels.length, `Regels ontbreken voor familie ${famId}`).toBeGreaterThan(0);
        for (const r of regels) {
          assertMeertaligEnSaNt(r.naam, `regel ${r.id} naam`);
          assertMeertaligEnSaNt(r.beschrijving, `regel ${r.id} beschrijving`);
        }
      }

      const druryFam = ALLE_BASIS_FAMILIES.find((f) => f.id === 'drury')!;
      expect(druryFam.opties?.variant).toBeDefined();
      expect(druryFam.opties?.variant.keuzes).toEqual(['enkelvoudig', 'two-way']);
      expect(druryFam.opties?.variant.standaard).toBe('two-way');
      assertMeertaligEnSaNt(druryFam.opties?.variant.label, 'drury optie variant');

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

    it('houdt landy, cappelletti en drury standaard UIT in alle ingebouwde NBB/Acol-systemen', () => {
      for (const sys of INGEBOUWDE_JSON_SYSTEMEN) {
        if (sys.id === 'le-sef') continue;
        const { regels } = resolveBiedSysteemRegels(sys);
        for (const famId of nieuweFamilieIds) {
          expect(
            regels.some((r) => r.familieId === famId),
            `${famId} mag standaard niet actief zijn in ${sys.id}`
          ).toBe(false);
        }
      }
    });

    it('koppelt de 3 conventies in systeemkaart-hoofdstukken, fasen, catalogus, conflictmatrix en bibliotheek (NL/EN/FR)', () => {
      const h1 = SYSTEEMKAART_HOOFDSTUKKEN.find((h) => h.id === '1-niveau-antwoorden')!;
      const h4 = SYSTEEMKAART_HOOFDSTUKKEN.find(
        (h) => h.id === 'speciale-conventies-tussenbieden'
      )!;
      expect(h1.familieIds).toContain('drury');
      expect(h4.familieIds).toContain('landy');
      expect(h4.familieIds).toContain('cappelletti');

      expect(SYSTEEMKAART_FASEN).toHaveLength(5);
      const fase2 = SYSTEEMKAART_FASEN.find((f) => f.id === 'bijbiedingen-herbiedingen')!;
      const fase4 = SYSTEEMKAART_FASEN.find((f) => f.id === 'verdediging-1sa')!;
      expect(fase2.familieIds).toContain('drury');
      expect(fase4.familieIds).toContain('landy');
      expect(fase4.familieIds).toContain('cappelletti');

      const cat2 = CONVENTIE_CATALOGUS_CATEGORIEEN.find((c) => c.id === 'antwoorden-herbiedingen')!;
      const cat3 = CONVENTIE_CATALOGUS_CATEGORIEEN.find((c) => c.id === 'competitief-verdediging')!;
      expect(cat2.familieIds).toContain('drury');
      expect(cat3.familieIds).toContain('landy');
      expect(cat3.familieIds).toContain('cappelletti');

      const groep1Sa = CONVENTIE_CONFLICT_MATRIX.find(
        (g) => g.exclusieveGroep === 'verdediging-1sa'
      )!;
      expect(groep1Sa.familieIds).toContain('landy');
      expect(groep1Sa.familieIds).toContain('cappelletti');

      const conflictProfiel = kloonStandaardVijfkaartHoog({
        actieveFamilies: {
          'multi-landy': true,
          landy: true,
        },
      });
      expect(
        detecteerSysteemConflicten(conflictProfiel).some((c) => c.id === 'conflict-1sa-verdediging')
      ).toBe(true);

      for (const taal of ['nl', 'en', 'fr'] as const) {
        const items = haalConventieBibliotheekItems(taal);
        for (const famId of nieuweFamilieIds) {
          const item = items.find((i) => i.familie.id === famId);
          expect(item, `${famId} ontbreekt in bibliotheek (${taal})`).toBeDefined();
          expect(item!.regels.length).toBeGreaterThan(0);
        }
        const landyItem = items.find((i) => i.familie.id === 'landy')!;
        if (taal === 'en') {
          expect(landyItem.naam).toContain('1NT');
          expect(landyItem.naam).not.toContain('1SA');
        } else {
          expect(landyItem.naam).toContain('1SA');
          expect(landyItem.naam).not.toContain('1NT');
        }
      }

      const druryProfiel = kloonStandaardVijfkaartHoog({
        actieveFamilies: {
          landy: true,
          'multi-landy': false,
          drury: true,
        },
      });
      const karNl = berekenSysteemKarakteristiek(druryProfiel, 'nl');
      expect(karNl.belangrijksteConventies).toContain('Landy');
      expect(karNl.belangrijksteConventies.some((c) => c.includes('Drury'))).toBe(true);
    });
  });

  describe('2. Landy verdediging tegen 1SA', () => {
    const landyProfiel = () =>
      kloonStandaardVijfkaartHoog({
        actieveFamilies: {
          'multi-landy': false,
          dont: false,
          'strafdoublet-1sa': false,
          landy: true,
        },
      });

    it('biedt Landy 2♣ (gealerteerd) met 5♠-4♥ en 10 HCP na (1SA)', () => {
      const hand = maakHandVanPbn('KQT98.KQ87.64.93');
      const ctx = maakContext([bod(1, BiedKleur.SansAtout, 'west')], 'north');
      const { bid, trace } = kiesBiedingMetTrace(hand, ctx, undefined, landyProfiel());
      expect(bid).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Klaveren,
        alert: true,
      });
      expect(trace.selectedBid.triggeringRuleId).toBe('landy-2c');
    });

    it('handelt partnerantwoorden na (1SA) – 2♣ – (Pas) correct af: 2♦ relais, 2♥/2♠ voorkeur en 2SA invite', () => {
      const profiel = landyProfiel();
      const verloop: Bieding[] = [
        bod(1, BiedKleur.SansAtout, 'west'),
        bod(2, BiedKleur.Klaveren, 'north'),
        pas('east'),
      ];
      const ctx = maakContext(verloop, 'south');

      // 3-3 majors -> 2♦ relais (gealerteerd)
      const resRelais = kiesBiedingMetTrace(
        maakHandVanPbn('T94.J83.K972.864'),
        ctx,
        undefined,
        profiel
      );
      expect(resRelais.bid).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Ruiten,
        alert: true,
      });
      expect(resRelais.trace.selectedBid.triggeringRuleId).toBe('landy-antw-2d-relais');

      // 4♥-2♠ -> 2♥ voorkeur
      const resHarten = kiesBiedingMetTrace(
        maakHandVanPbn('84.K972.Q853.764'),
        ctx,
        undefined,
        profiel
      );
      expect(resHarten.bid).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Harten,
      });
      expect(resHarten.trace.selectedBid.triggeringRuleId).toBe('landy-antw-2h');

      // 4♠-2♥ -> 2♠ voorkeur
      const resSchoppen = kiesBiedingMetTrace(
        maakHandVanPbn('K972.84.Q853.764'),
        ctx,
        undefined,
        profiel
      );
      expect(resSchoppen.bid).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Schoppen,
      });
      expect(resSchoppen.trace.selectedBid.triggeringRuleId).toBe('landy-antw-2s');

      // 11 HCP met 3-3 majors -> 2SA invite
      const resInvite = kiesBiedingMetTrace(
        maakHandVanPbn('KJ7.AJ4.Q853.864'),
        ctx,
        undefined,
        profiel
      );
      expect(resInvite.bid).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.SansAtout,
      });
      expect(resInvite.trace.selectedBid.triggeringRuleId).toBe('landy-antw-2sa-invite');
    });

    it('biedt natuurlijke 2♦/2♥/2♠ (6+ kaart), 2SA (5-5 laag, alert) en strafdoublet X (16+ HCP)', () => {
      const profiel = landyProfiel();
      const ctx = maakContext([bod(1, BiedKleur.SansAtout, 'west')], 'north');

      expect(
        kiesBiedingMetTrace(maakHandVanPbn('84.93.AKJ972.Q84'), ctx, undefined, profiel).trace
          .selectedBid.triggeringRuleId
      ).toBe('landy-2d');
      expect(
        kiesBiedingMetTrace(maakHandVanPbn('84.AKJ972.93.Q84'), ctx, undefined, profiel).trace
          .selectedBid.triggeringRuleId
      ).toBe('landy-2h');
      expect(
        kiesBiedingMetTrace(maakHandVanPbn('AKJ972.84.93.Q84'), ctx, undefined, profiel).trace
          .selectedBid.triggeringRuleId
      ).toBe('landy-2s');

      const res2Sa = kiesBiedingMetTrace(
        maakHandVanPbn('84.9.KJ972.AQT84'),
        ctx,
        undefined,
        profiel
      );
      expect(res2Sa.bid).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.SansAtout,
        alert: true,
      });
      expect(res2Sa.trace.selectedBid.triggeringRuleId).toBe('landy-2sa');

      const resStraf = kiesBiedingMetTrace(
        maakHandVanPbn('AK4.QJ8.K972.K84'),
        ctx,
        undefined,
        profiel
      );
      expect(resStraf.bid.type).toBe(BodType.Double);
      expect(resStraf.trace.selectedBid.triggeringRuleId).toBe('landy-x-straf');
    });
  });

  describe('3. Cappelletti verdediging tegen 1SA', () => {
    const cappellettiProfiel = () =>
      kloonStandaardVijfkaartHoog({
        actieveFamilies: {
          'multi-landy': false,
          dont: false,
          'strafdoublet-1sa': false,
          cappelletti: true,
        },
      });

    it('biedt Cappelletti 2♣ (onbekende 6+ 1-suiter, alert) én partner 2♦ relais', () => {
      const profiel = cappellettiProfiel();
      const ctxVolg = maakContext([bod(1, BiedKleur.SansAtout, 'west')], 'north');
      const res2C = kiesBiedingMetTrace(
        maakHandVanPbn('42.93.AKQT84.762'),
        ctxVolg,
        undefined,
        profiel
      );
      expect(res2C.bid).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Klaveren,
        alert: true,
      });
      expect(res2C.trace.selectedBid.triggeringRuleId).toBe('cappelletti-2c');

      const ctxRelais = maakContext(
        [
          bod(1, BiedKleur.SansAtout, 'west'),
          bod(2, BiedKleur.Klaveren, 'north'),
          pas('east'),
        ],
        'south'
      );
      const res2D = kiesBiedingMetTrace(
        maakHandVanPbn('974.853.J62.9843'),
        ctxRelais,
        undefined,
        profiel
      );
      expect(res2D.bid).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Ruiten,
        alert: true,
      });
      expect(res2D.trace.selectedBid.triggeringRuleId).toBe('cappelletti-antw-2d-relais');
    });

    it('biedt Cappelletti 2♦ (5-4+ hoog), 2♥/2♠ (5 hoog + 4+ laag), 2SA (5-5 laag) en X (16+ straf)', () => {
      const profiel = cappellettiProfiel();
      const ctx = maakContext([bod(1, BiedKleur.SansAtout, 'west')], 'north');

      const res2D = kiesBiedingMetTrace(
        maakHandVanPbn('KQT98.KQ87.64.93'),
        ctx,
        undefined,
        profiel
      );
      expect(res2D.bid).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Ruiten,
        alert: true,
      });
      expect(res2D.trace.selectedBid.triggeringRuleId).toBe('cappelletti-2d');

      const res2H = kiesBiedingMetTrace(
        maakHandVanPbn('84.KQ972.AJ84.73'),
        ctx,
        undefined,
        profiel
      );
      expect(res2H.bid).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Harten,
        alert: true,
      });
      expect(res2H.trace.selectedBid.triggeringRuleId).toBe('cappelletti-2h');

      const res2S = kiesBiedingMetTrace(
        maakHandVanPbn('KQ972.84.73.AJ84'),
        ctx,
        undefined,
        profiel
      );
      expect(res2S.bid).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Schoppen,
        alert: true,
      });
      expect(res2S.trace.selectedBid.triggeringRuleId).toBe('cappelletti-2s');

      const res2Sa = kiesBiedingMetTrace(
        maakHandVanPbn('84.9.KJ972.AQT84'),
        ctx,
        undefined,
        profiel
      );
      expect(res2Sa.bid).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.SansAtout,
        alert: true,
      });
      expect(res2Sa.trace.selectedBid.triggeringRuleId).toBe('cappelletti-2sa');

      const resX = kiesBiedingMetTrace(
        maakHandVanPbn('AK4.QJ8.K972.K84'),
        ctx,
        undefined,
        profiel
      );
      expect(resX.bid.type).toBe(BodType.Double);
      expect(resX.trace.selectedBid.triggeringRuleId).toBe('cappelletti-x-straf');
    });
  });

  describe('4. Drury (Two-Way standaard & Enkelvoudig) na 3e/4e-hand 1♥ / 1♠', () => {
    const druryTwoWayProfiel = () =>
      kloonStandaardVijfkaartHoog({
        actieveFamilies: {
          drury: true,
        },
      });

    const druryEnkelProfiel = () =>
      kloonStandaardVijfkaartHoog({
        actieveFamilies: {
          drury: true,
        },
        familieKeuzes: {
          drury: { variant: 'enkelvoudig' },
        },
      });

    it('gebruikt in Two-Way Drury 2♣ voor 3-kaart fit en 2♦ voor 4+ kaart fit (10–11 HCP gepast)', () => {
      const profiel = druryTwoWayProfiel();
      const verloop3e1S: Bieding[] = [
        pas('south'),
        pas('west'),
        bod(1, BiedKleur.Schoppen, 'north'),
        pas('east'),
      ];
      const ctx3e1S = maakContext(verloop3e1S, 'south');

      // 3-kaart ♠ fit, 10 HCP -> 2♣ (gealerteerd)
      const res3krt = kiesBiedingMetTrace(
        maakHandVanPbn('K94.QJ4.KT83.J72'),
        ctx3e1S,
        undefined,
        profiel
      );
      expect(res3krt.bid).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Klaveren,
        alert: true,
      });
      expect(res3krt.trace.selectedBid.triggeringRuleId).toBe('drury-2c-two-way-3krt');

      // 4-kaart ♠ fit, 10 HCP -> 2♦ (gealerteerd)
      const res4krt = kiesBiedingMetTrace(
        maakHandVanPbn('KT94.QJ4.KT83.J2'),
        ctx3e1S,
        undefined,
        profiel
      );
      expect(res4krt.bid).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Ruiten,
        alert: true,
      });
      expect(res4krt.trace.selectedBid.triggeringRuleId).toBe('drury-2d-two-way-4krt');

      // Ook op 4e-hand 1♥ opening
      const verloop4e1H: Bieding[] = [
        pas('south'),
        pas('west'),
        pas('north'),
        bod(1, BiedKleur.Harten, 'east'),
        pas('south'),
      ];
      const ctx4e1H = maakContext(verloop4e1H, 'west');
      const res1H = kiesBiedingMetTrace(
        maakHandVanPbn('QJ4.K94.KT83.J72'),
        ctx4e1H,
        undefined,
        profiel
      );
      expect(res1H.bid).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Klaveren,
        alert: true,
      });
    });

    it('triggert Drury NIET in 1e/2e hand of wanneer Drury is uitgeschakeld', () => {
      const hand4krt = maakHandVanPbn('KT94.QJ4.KT83.J2');

      // 1e hand 1♠ – Pas: met Drury actief toch geen Drury, maar gewone 3♠ limit raise
      const ctx1eHand = maakContext(
        [bod(1, BiedKleur.Schoppen, 'north'), pas('east')],
        'south'
      );
      const res1e = bepaalBieding(hand4krt, ctx1eHand, druryTwoWayProfiel());
      expect(res1e.bod).toMatchObject({
        type: BodType.Bod,
        niveau: 3,
        kleur: BiedKleur.Schoppen,
      });

      // Standaard 5-kaart Hoog (Drury uit) in 3e hand: gewone 3♠ limit raise
      const standaardProfiel = kloonStandaardVijfkaartHoog();
      const ctx3eHand = maakContext(
        [pas('south'), pas('west'), bod(1, BiedKleur.Schoppen, 'north'), pas('east')],
        'south'
      );
      const resStandaard = bepaalBieding(hand4krt, ctx3eHand, standaardProfiel);
      expect(resStandaard.bod).toMatchObject({
        type: BodType.Bod,
        niveau: 3,
        kleur: BiedKleur.Schoppen,
      });
    });

    it('laat openaar na Drury correct herbieden: 2♥/2♠ minimum (10–12 HCP, alert) of 4♥/4♠ manche (13+ HCP)', () => {
      const profiel = druryTwoWayProfiel();

      const ctxNa2C: BiedContext = maakContext(
        [
          pas('south'),
          pas('west'),
          bod(1, BiedKleur.Schoppen, 'north'),
          pas('east'),
          bod(2, BiedKleur.Klaveren, 'south'),
          pas('west'),
        ],
        'north'
      );
      const minOpenaarS = maakHandVanPbn('AK985.Q64.Q42.73');
      const resMin = kiesBiedingMetTrace(minOpenaarS, ctxNa2C, undefined, profiel);
      expect(resMin.bid).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Schoppen,
        alert: true,
      });
      expect(resMin.trace.selectedBid.triggeringRuleId).toBe('drury-opener-2s-min');

      const acceptOpenaarS = maakHandVanPbn('AKQ85.KJ4.Q73.82');
      const resAccept = kiesBiedingMetTrace(acceptOpenaarS, ctxNa2C, undefined, profiel);
      expect(resAccept.bid).toMatchObject({
        type: BodType.Bod,
        niveau: 4,
        kleur: BiedKleur.Schoppen,
      });
      expect(resAccept.trace.selectedBid.triggeringRuleId).toBe('drury-opener-4s-accept');

      const ctxNa2DHarten: BiedContext = maakContext(
        [
          pas('south'),
          pas('west'),
          bod(1, BiedKleur.Harten, 'north'),
          pas('east'),
          bod(2, BiedKleur.Ruiten, 'south'),
          pas('west'),
        ],
        'north'
      );
      const minOpenaarH = maakHandVanPbn('Q64.AK985.Q42.73');
      const resMinH = kiesBiedingMetTrace(minOpenaarH, ctxNa2DHarten, undefined, profiel);
      expect(resMinH.bid).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Harten,
        alert: true,
      });
      expect(resMinH.trace.selectedBid.triggeringRuleId).toBe('drury-opener-2h-min');
    });

    it('gebruikt bij Enkelvoudige Drury altijd 2♣ voor zowel 3- als 4-kaart fit', () => {
      const profiel = druryEnkelProfiel();
      const ctx = maakContext(
        [pas('south'), pas('west'), bod(1, BiedKleur.Schoppen, 'north'), pas('east')],
        'south'
      );
      const res4krt = kiesBiedingMetTrace(
        maakHandVanPbn('KT94.QJ4.KT83.J2'),
        ctx,
        undefined,
        profiel
      );
      expect(res4krt.bid).toMatchObject({
        type: BodType.Bod,
        niveau: 2,
        kleur: BiedKleur.Klaveren,
        alert: true,
      });
      expect(res4krt.trace.selectedBid.triggeringRuleId).toBe('drury-2c-enkelvoudig');
    });
  });
});
