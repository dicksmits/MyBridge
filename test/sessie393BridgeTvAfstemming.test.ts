import { describe, expect, it } from 'vitest';
import bridgeTvJsonRaw from '../examples/bridge-tv/bridge-tv.json';
import { ALLE_BASIS_FAMILIES, ALLE_BASIS_REGELS } from '../src/data/bidding';
import { bepaalBiedContext, bepaalBieding } from '../src/engine/biddingEngine';
import {
  normaliseerSysteemUitkomsten,
  resolveBiedTekst,
  type BiedSysteem,
  type BiedSysteemProfiel,
} from '../src/engine/biddingSchema';
import { valideerBiedSysteemData } from '../src/engine/biddingValidator';
import { parseHandNaarKaarten } from '../src/engine/pbn';
import {
  bepaalStandaardUitkomsten,
  detecteerSysteemConflicten,
} from '../src/engine/systemCardHelpers';
import { BodType, Kleur as BiedKleur, type Bieding } from '../src/types/bidding';
import type { Speler } from '../src/types/cards';

type Kwetsbaarheid = 'geen' | 'wij' | 'zij' | 'allen';
type BiedingMetSpeler = Bieding & { speler: Speler };

const BRIDGE_TV = bridgeTvJsonRaw as unknown as BiedSysteem;
const BRIDGE_TV_PROFIEL = bridgeTvJsonRaw as unknown as BiedSysteemProfiel;

const P = (speler: Speler): BiedingMetSpeler => ({ type: BodType.Pas, speler });
const B = (niveau: number, kleur: BiedKleur, speler: Speler): BiedingMetSpeler => ({
  type: BodType.Bod,
  niveau,
  kleur,
  speler,
});

function kwetsbaarheidObject(kw: Kwetsbaarheid): { wij: boolean; zij: boolean } {
  if (kw === 'allen') return { wij: true, zij: true };
  if (kw === 'wij') return { wij: true, zij: false };
  if (kw === 'zij') return { wij: false, zij: true };
  return { wij: false, zij: false };
}

function bied(
  pbn: string,
  calls: BiedingMetSpeler[],
  speler: Speler,
  dealer: Speler = 'north',
  kwetsbaarheid: Kwetsbaarheid = 'geen'
) {
  const hand = parseHandNaarKaarten(pbn);
  const ctx = bepaalBiedContext(calls, {
    speler,
    dealer,
    kwetsbaarheid: kwetsbaarheidObject(kwetsbaarheid),
  });
  return bepaalBieding(hand, ctx, BRIDGE_TV);
}

describe('Sessie 393 — Laatste afstemming Bridge TV (v1.12) tegen brondocument', () => {
  describe('1. GAMBLING_3NT_OPEN_C zonder aantalAzen: 1 / aantalHeren: 1', () => {
    it('drukt dichte 7+ m zonder zij-Aas of zij-Heer expliciet uit zonder aantalAzen/aantalHeren en sluit zij-A/H uit', () => {
      const override = BRIDGE_TV.ruleOverrides?.['GAMBLING_3NT_OPEN_C'];
      expect(override).toBeDefined();
      expect(override?.condities?.aantalAzen).toBeUndefined();
      expect(override?.condities?.aantalHeren).toBeUndefined();

      // Dichte 7+ ♣ zonder zij-Aas of zij-Heer -> 3SA (alert)
      expect(bied('84.97.Q6.AKQJ842', [], 'north', 'north').bod).toMatchObject({
        type: BodType.Bod,
        niveau: 3,
        kleur: BiedKleur.SansAtout,
        alert: true,
      });
      // Dichte 7+ ♦ zonder zij-Aas of zij-Heer -> 3SA (alert)
      expect(bied('84.97.AKQJ842.Q6', [], 'north', 'north').bod).toMatchObject({
        type: BodType.Bod,
        niveau: 3,
        kleur: BiedKleur.SansAtout,
        alert: true,
      });
      // Met zij-Aas of zij-Heer (in ♠, ♥ of andere lage kleur) -> GEEN 3SA
      expect(bied('A4.97.86.AKQJ842', [], 'north', 'north').bod).not.toMatchObject({
        niveau: 3,
        kleur: BiedKleur.SansAtout,
      });
      expect(bied('84.K7.86.AKQJ842', [], 'north', 'north').bod).not.toMatchObject({
        niveau: 3,
        kleur: BiedKleur.SansAtout,
      });
      expect(bied('84.97.AKQJ842.K6', [], 'north', 'north').bod).not.toMatchObject({
        niveau: 3,
        kleur: BiedKleur.SansAtout,
      });
    });
  });

  describe('2. Signaleren distributie = "laag-even"', () => {
    it('stelt uitkomsten.signaleren.distributie in op "laag-even" conform Bridge TV v1.12', () => {
      expect(BRIDGE_TV.uitkomsten?.signaleren.distributie).toBe('laag-even');
      const uitkomsten = bepaalStandaardUitkomsten(BRIDGE_TV_PROFIEL);
      expect(uitkomsten.signaleren.distributie).toBe('laag-even');
      expect(uitkomsten.signaleren.aanAf).toBe('laag-aan');

      // Normalisatie ondersteunt zowel laag-even als bestaande waarden zonder regressie
      expect(
        normaliseerSysteemUitkomsten({ signaleren: { aanAf: 'laag-aan', distributie: 'laag-even' } }).signaleren
          .distributie
      ).toBe('laag-even');
      expect(
        normaliseerSysteemUitkomsten({ signaleren: { aanAf: 'hoog-aan', distributie: 'hoog-laag-even' } }).signaleren
          .distributie
      ).toBe('hoog-laag-even');
    });
  });

  describe('3. Beschrijving Amersfoort 1♦ (btv-antw-1c-1d)', () => {
    it('beschrijft 1♦ in NL/EN/FR als 4+ ♥ vergelijkbaar met een transfer over 1SA zonder mancheforcing/gelimiteerd', () => {
      const regel = BRIDGE_TV.customRules?.find((r) => r.id === 'btv-antw-1c-1d');
      expect(regel).toBeDefined();
      const nl = resolveBiedTekst(regel!.beschrijving, 'nl');
      const en = resolveBiedTekst(regel!.beschrijving, 'en');
      const fr = resolveBiedTekst(regel!.beschrijving, 'fr');

      expect(nl).toMatch(/4-kaart|4\+/i);
      expect(nl).toMatch(/1SA/i);
      expect(nl).not.toMatch(/mancheforcing|gelimiteerd/i);

      expect(en).toMatch(/4\+/i);
      expect(en).toMatch(/1NT/i);
      expect(en).not.toMatch(/game forcing|limited/i);

      expect(fr).toMatch(/4\+/i);
      expect(fr).toMatch(/1SA/i);
      expect(fr).not.toMatch(/forcing de manche|limité/i);
    });
  });

  describe('4. Opsplitsing van btv-verdediging-competitief in losse herkenbare conventies/families', () => {
    it('plaatst Landy, Michaels, Lebensohl, Negatief Doublet en Volgbieden in hun eigen herkenbare families', () => {
      const rules = BRIDGE_TV.customRules ?? [];
      const famVan = (id: string) => rules.find((r) => r.id === id)?.familieId;

      expect(famVan('btv-landy-x-eigen-1sa')).toBe('landy');
      expect(famVan('btv-landy-2d-echt')).toBe('landy');
      expect(famVan('btv-landy-2h-echt')).toBe('landy');
      expect(famVan('btv-landy-2s-echt')).toBe('landy');

      expect(famVan('btv-michaels-1d-3d')).toBe('michaels-unusual-2sa');
      expect(famVan('btv-michaels-1d-3d-3s')).toBe('michaels-unusual-2sa');
      expect(famVan('btv-michaels-1d-3d-4c')).toBe('michaels-unusual-2sa');
      expect(famVan('btv-michaels-1d-3d-4s')).toBe('michaels-unusual-2sa');

      expect(famVan('btv-zw2-lebensohl-2sa')).toBe('lebensohl');
      expect(famVan('btv-zw2-lebensohl-direct-3c')).toBe('lebensohl');

      expect(famVan('btv-comp-neg-x-na-1sa-tussenbod')).toBe('negatief-doublet');

      expect(famVan('btv-volg-2sa-niemeijer-3c')).toBe('volgbieden');
      expect(famVan('btv-volg-1sa-systemon-rebid-2h')).toBe('volgbieden');
      expect(famVan('btv-volg-rebid-na-cuebid-3sa')).toBe('volgbieden');
      expect(famVan('btv-volg-2h-sterk-live')).toBe('volgbieden');

      // De resterende btv-verdediging-competitief bundel is slank (alleen competitief na eigen opening)
      const restRegels = rules.filter((r) => r.familieId === 'btv-verdediging-competitief');
      expect(restRegels.length).toBeGreaterThan(0);
      expect(restRegels.length).toBeLessThanOrEqual(12);
      const famMeta = BRIDGE_TV.customFamilies?.find((f) => f.id === 'btv-verdediging-competitief');
      expect(famMeta).toBeDefined();
      expect(resolveBiedTekst(famMeta!.naam, 'nl')).not.toMatch(/Landy|Michaels|Lebensohl/i);
    });
  });

  describe('5. Ontbrekende vervolgen uit Bridge TV (v1.12)', () => {
    it('Stayman 1SA–2♣–2♦: expliciete Smolen (3♥/3♠ MF) en 2SA-invite (8–9 evenwichtig) met juiste vervolgen', () => {
      // Expliciete Bridge TV overrides in bridge-tv.json (NL/EN/FR)
      for (const id of ['stayman-smolen-3h-na-2d', 'stayman-smolen-3s-na-2d', 'rebid-stayman-na-2d-2sa']) {
        const ov = BRIDGE_TV.ruleOverrides?.[id];
        expect(ov, `override ${id}`).toBeDefined();
        expect(resolveBiedTekst(ov!.naam!, 'nl').length).toBeGreaterThan(5);
        expect(resolveBiedTekst(ov!.naam!, 'en').length).toBeGreaterThan(5);
        expect(resolveBiedTekst(ov!.naam!, 'fr').length).toBeGreaterThan(5);
      }

      const c2d = [
        B(1, BiedKleur.SansAtout, 'north'),
        P('east'),
        B(2, BiedKleur.Klaveren, 'south'),
        P('west'),
        B(2, BiedKleur.Ruiten, 'north'),
        P('east'),
      ];
      // Smolen 3♥ (5♠-4♥, 10+ HCP) -> opener 4♠ (3♠) of 3SA (2♠)
      expect(bied('KQ852.AJ84.73.84', c2d, 'south').bod).toMatchObject({
        niveau: 3,
        kleur: BiedKleur.Harten,
        alert: true,
      });
      const cSmolen3h = [...c2d, B(3, BiedKleur.Harten, 'south'), P('west')];
      expect(bied('AJ7.Q73.AK84.952', cSmolen3h, 'north').bod).toMatchObject({
        niveau: 4,
        kleur: BiedKleur.Schoppen,
      });
      expect(bied('A7.Q73.AK84.K952', cSmolen3h, 'north').bod).toMatchObject({
        niveau: 3,
        kleur: BiedKleur.SansAtout,
      });

      // Smolen 3♠ (5♥-4♠, 10+ HCP) -> opener 4♥ (3♥) of 3SA (2♥)
      expect(bied('AJ84.KQ852.73.84', c2d, 'south').bod).toMatchObject({
        niveau: 3,
        kleur: BiedKleur.Schoppen,
        alert: true,
      });
      const cSmolen3s = [...c2d, B(3, BiedKleur.Schoppen, 'south'), P('west')];
      expect(bied('Q73.AJ7.AK84.952', cSmolen3s, 'north').bod).toMatchObject({
        niveau: 4,
        kleur: BiedKleur.Harten,
      });
      expect(bied('Q73.A7.AK84.K952', cSmolen3s, 'north').bod).toMatchObject({
        niveau: 3,
        kleur: BiedKleur.SansAtout,
      });

      // 2SA-invite (8–9 HCP evenwichtig) -> opener past met 15 min, biedt 3SA met 17 max
      expect(bied('852.AJ84.K84.763', c2d, 'south').bod).toMatchObject({
        niveau: 2,
        kleur: BiedKleur.SansAtout,
      });
      const c2saInv = [...c2d, B(2, BiedKleur.SansAtout, 'south'), P('west')];
      expect(bied('AK7.Q73.AJ84.952', c2saInv, 'north').bod.type).toBe(BodType.Pas);
      expect(bied('AK7.Q73.AK84.Q52', c2saInv, 'north').bod).toMatchObject({
        niveau: 3,
        kleur: BiedKleur.SansAtout,
      });
    });

    it('Sterke 2♣ (20+ HCP onevenwichtig / 23+ evenwichtig / 9+ slagen) en Niemeijer-vervolgen na 2♣–2♦–2SA', () => {
      // 20 HCP onevenwichtig (6♠, 20 HCP) -> opent 2♣ (alert)
      expect(bied('AKQ974.AK6.KJ4.7', [], 'north').bod).toMatchObject({
        niveau: 2,
        kleur: BiedKleur.Klaveren,
        alert: true,
      });
      // 9+ speelslagen (< 20 HCP, bijv. 17 HCP met dichte 7♠ + ♥AH) -> opent 2♣ (alert)
      expect(bied('AKQJT84.AK6.94.7', [], 'north').bod).toMatchObject({
        niveau: 2,
        kleur: BiedKleur.Klaveren,
        alert: true,
      });
      // 20–22 HCP evenwichtig -> blijft 2SA!
      expect(bied('AK7.AQ84.KJ7.K84', [], 'north').bod).toMatchObject({
        niveau: 2,
        kleur: BiedKleur.SansAtout,
      });
      // 23+ HCP evenwichtig -> opent 2♣
      expect(bied('AK7.AQ84.AKJ.K84', [], 'north').bod).toMatchObject({
        niveau: 2,
        kleur: BiedKleur.Klaveren,
        alert: true,
      });

      // Na 2♣–2♦–2SA (23–24 bal): 0–1 HCP past, 2–7 vlak biedt 3SA, 2+ HCP met 3+ hoog biedt Niemeijer 3♣
      const c2c2d2sa = [
        B(2, BiedKleur.Klaveren, 'north'),
        P('east'),
        B(2, BiedKleur.Ruiten, 'south'),
        P('west'),
        B(2, BiedKleur.SansAtout, 'north'),
        P('east'),
      ];
      expect(bied('863.742.9852.742', c2c2d2sa, 'south').bod.type).toBe(BodType.Pas);
      expect(bied('86.74.Q985.76432', c2c2d2sa, 'south').bod).toMatchObject({
        niveau: 3,
        kleur: BiedKleur.SansAtout,
      });
      expect(bied('863.Q742.985.742', c2c2d2sa, 'south').bod).toMatchObject({
        niveau: 3,
        kleur: BiedKleur.Klaveren,
        alert: true,
      });

      // Opener beantwoordt Niemeijer 3♣ na 2♣–2♦–2SA met 3♦ (4M), 3♥ (5♥), 3♠ (5♠) of 3SA (geen 4/5M)
      const c2c2d2sa3c = [...c2c2d2sa, B(3, BiedKleur.Klaveren, 'south'), P('west')];
      expect(bied('AK7.AQ84.AKJ.K84', c2c2d2sa3c, 'north').bod).toMatchObject({
        niveau: 3,
        kleur: BiedKleur.Ruiten,
        alert: true,
      });
      expect(bied('AK7.AKJ84.AKJ.84', c2c2d2sa3c, 'north').bod).toMatchObject({
        niveau: 3,
        kleur: BiedKleur.Harten,
      });
      expect(bied('AK7.AQ8.AKJ4.K84', c2c2d2sa3c, 'north').bod).toMatchObject({
        niveau: 3,
        kleur: BiedKleur.SansAtout,
      });

      // Na 2♣–2♦–2♥ past antwoorder NIET met 0–3 HCP (biedt 3♣ 2e negatief)
      const c2c2d2h = [
        B(2, BiedKleur.Klaveren, 'north'),
        P('east'),
        B(2, BiedKleur.Ruiten, 'south'),
        P('west'),
        B(2, BiedKleur.Harten, 'north'),
        P('east'),
      ];
      expect(bied('842.7.9862.J8742', c2c2d2h, 'south').bod).toMatchObject({
        niveau: 3,
        kleur: BiedKleur.Klaveren,
      });
    });

    it('2SA (20–22 HCP): Niemeijer 3♣-boom en 22 HCP + 4-kaart Jacoby super-accepts (4♥/4♠)', () => {
      // Niemeijer 2SA–3♣–3♦–3♥ (toont 4♠, ontkent 4♥) -> opener 4♠ (met 4♠) of 3SA (zonder 4♠)
      const c2sa3c3d = [
        B(2, BiedKleur.SansAtout, 'north'),
        P('east'),
        B(3, BiedKleur.Klaveren, 'south'),
        P('west'),
        B(3, BiedKleur.Ruiten, 'north'),
        P('east'),
      ];
      expect(bied('KJ84.73.Q962.853', c2sa3c3d, 'south').bod).toMatchObject({
        niveau: 3,
        kleur: BiedKleur.Harten,
        alert: true,
      });
      const c2sa3c3d3h = [...c2sa3c3d, B(3, BiedKleur.Harten, 'south'), P('west')];
      expect(bied('AKQ7.A73.KQ8.K94', c2sa3c3d3h, 'north').bod).toMatchObject({
        niveau: 4,
        kleur: BiedKleur.Schoppen,
      });
      expect(bied('AK7.AQ84.KQ8.K94', c2sa3c3d3h, 'north').bod).toMatchObject({
        niveau: 3,
        kleur: BiedKleur.SansAtout,
      });

      // Jacoby 2SA–3♦ (→ ♥): 22 HCP met 4♥ super-accepteert naar 4♥; 20 HCP met 4♥ biedt rustig 3♥
      const c2sa3d = [
        B(2, BiedKleur.SansAtout, 'north'),
        P('east'),
        B(3, BiedKleur.Ruiten, 'south'),
        P('west'),
      ];
      expect(bied('AK7.AQJ4.AK8.K94', c2sa3d, 'north').bod).toMatchObject({
        niveau: 4,
        kleur: BiedKleur.Harten,
      });
      expect(bied('AK7.AQ84.KJ8.K94', c2sa3d, 'north').bod).toMatchObject({
        niveau: 3,
        kleur: BiedKleur.Harten,
      });

      // Jacoby 2SA–3♥ (→ ♠): 22 HCP met 4♠ super-accepteert naar 4♠; 20 HCP met 4♠ biedt rustig 3♠
      const c2sa3h = [
        B(2, BiedKleur.SansAtout, 'north'),
        P('east'),
        B(3, BiedKleur.Harten, 'south'),
        P('west'),
      ];
      expect(bied('AKJ7.AQ4.AK8.K94', c2sa3h, 'north').bod).toMatchObject({
        niveau: 4,
        kleur: BiedKleur.Schoppen,
      });
      expect(bied('AK87.AQ4.KJ8.K94', c2sa3h, 'north').bod).toMatchObject({
        niveau: 3,
        kleur: BiedKleur.Schoppen,
      });
    });

    it('blijft structureel geldig, conflictvrij en onder de 120 customRules', () => {
      const validatie = valideerBiedSysteemData({
        systeem: BRIDGE_TV,
        regels: ALLE_BASIS_REGELS,
        families: ALLE_BASIS_FAMILIES,
      });
      expect(validatie.isGeldig, validatie.fouten.join('; ')).toBe(true);
      expect(detecteerSysteemConflicten(BRIDGE_TV_PROFIEL)).toEqual([]);
      expect((BRIDGE_TV.customRules ?? []).length).toBeLessThan(120);
    });
  });
});
