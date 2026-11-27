import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ALLE_BASIS_FAMILIES,
  ALLE_BASIS_REGELS,
  resolveBiedSysteemRegels,
} from '../src/data/bidding';
import type { BiedSysteem, MeertaligeBiedTekst } from '../src/engine/biddingSchema';
import { valideerBiedSysteemData } from '../src/engine/biddingValidator';
import { voegSysteemRegelsSamen } from '../src/engine/jsonBiddingEngine';
import {
  detecteerSysteemConflicten,
  genereerConventieCatalogusMarkdown,
} from '../src/engine/systemCardHelpers';

const SYSTEEM_BESTANDEN: ReadonlyArray<{ id: string; relPad: string }> = [
  { id: 'nbb-biedermeijer-groen', relPad: 'src/data/bidding/systems/nbb-biedermeijer-groen.json' },
  { id: 'nbb-biedermeijer-blauw', relPad: 'src/data/bidding/systems/nbb-biedermeijer-blauw.json' },
  { id: 'standaard-vijfkaart-hoog', relPad: 'bidding-systems/standaard-vijfkaart-hoog.json' },
  {
    id: 'nbb-standaard-hoog-clubspelers',
    relPad: 'bidding-systems/nbb-standaard-hoog-clubspelers.json',
  },
  { id: 'acol-standaard', relPad: 'src/data/bidding/systems/acol-standaard.json' },
  { id: 'modern-standard-precision', relPad: 'examples/precision/precision.json' },
  { id: 'bridge-tv-v1-12', relPad: 'examples/bridge-tv/bridge-tv.json' },
];

function laadRuweSysteemJson(relPad: string): Record<string, unknown> & BiedSysteem {
  const absPad = path.resolve(process.cwd(), relPad);
  expect(fs.existsSync(absPad), `Bestand ontbreekt: ${relPad}`).toBe(true);
  return JSON.parse(fs.readFileSync(absPad, 'utf8')) as Record<string, unknown> & BiedSysteem;
}

function assertMeertaligB16(veld: unknown, context: string): void {
  expect(veld, `Ontbrekende tekst bij ${context}`).toBeDefined();
  expect(typeof veld, `${context} moet een { nl, en, fr } object zijn`).toBe('object');
  const t = veld as MeertaligeBiedTekst;
  expect(t.nl?.trim().length, `Lege nl bij ${context}`).toBeGreaterThan(0);
  expect(t.en?.trim().length, `Lege en bij ${context}`).toBeGreaterThan(0);
  expect(t.fr?.trim().length, `Lege fr bij ${context}`).toBeGreaterThan(0);
  expect(t.en, `EN gebruikt SA i.p.v. NT bij ${context}`).not.toMatch(/\b[1-7]?SA\b/);
  expect(t.nl, `NL gebruikt NT i.p.v. SA bij ${context}`).not.toMatch(/\b[1-7]?NT\b/);
  expect(t.fr, `FR gebruikt NT i.p.v. SA bij ${context}`).not.toMatch(/\b[1-7]?NT\b/);
}

describe('Sessie 249 (Alpha 0.249) — Harmonisatie & Modularisatie van alle Biedsystemen (NBB, Acol, Precision & Bridge TV)', () => {
  it('1. Alle 7 biedsysteem-JSONs hebben schemaVersie: 1, gebruiken uitsluitend customRules (geen customRegels) en valideren met 0 fouten, 0 waarschuwingen en 0 conflicten', () => {
    for (const { id, relPad } of SYSTEEM_BESTANDEN) {
      const raw = laadRuweSysteemJson(relPad);
      expect(raw.id, `Onjuist id in ${relPad}`).toBe(id);
      expect(raw.schemaVersie, `schemaVersie !== 1 in ${relPad}`).toBe(1);
      expect(
        'customRegels' in raw,
        `Verouderd veld customRegels nog aanwezig in ${relPad}`
      ).toBe(false);

      const { samengevoegdeBasis } = voegSysteemRegelsSamen(raw, ALLE_BASIS_REGELS);
      const directeValidatie = valideerBiedSysteemData({
        systeem: raw,
        regels: samengevoegdeBasis,
        families: ALLE_BASIS_FAMILIES,
      });
      expect(
        directeValidatie.isGeldig,
        `Validatiefout in ${relPad}: ${directeValidatie.fouten.join('; ')}`
      ).toBe(true);
      expect(directeValidatie.fouten, `Fouten in ${relPad}`).toEqual([]);
      expect(directeValidatie.waarschuwingen, `Waarschuwingen in ${relPad}`).toEqual([]);

      const { validatie, regels } = resolveBiedSysteemRegels(raw);
      expect(validatie.isGeldig, `Resolve-validatiefout in ${relPad}`).toBe(true);
      expect(validatie.fouten).toEqual([]);
      expect(validatie.waarschuwingen).toEqual([]);
      expect(regels.length, `Geen regels opgelost voor ${id}`).toBeGreaterThan(40);
      expect(detecteerSysteemConflicten(raw), `Conflicten in ${id}`).toEqual([]);
    }
  });

  it('2. NBB Standaard Hoog & Clubspelers hebben geen custom families svh-smolen, club-checkback-stayman of club-truscott meer en draaien op de officiële bibliotheekfamilies', () => {
    const svh = laadRuweSysteemJson('bidding-systems/standaard-vijfkaart-hoog.json');
    expect(svh.actieveFamilies['svh-smolen']).toBeUndefined();
    expect((svh.customFamilies ?? []).some((f) => f.id === 'svh-smolen')).toBe(false);
    expect(svh.actieveFamilies['stayman-klassiek']).toBe(true);
    expect(Array.isArray(svh.customRules)).toBe(true);
    expect((svh.customRules ?? []).some((r) => r.familieId === 'svh-smolen')).toBe(false);
    // Zar-overrides blijven behouden
    expect(svh.ruleOverrides?.['vkh-opening-1h']).toBeDefined();
    expect(svh.ruleOverrides?.['preempt-3s-schoppen']).toBeDefined();
    expect(svh.ruleOverrides?.['opening-zwakke-2s']).toBeDefined();

    const club = laadRuweSysteemJson('bidding-systems/nbb-standaard-hoog-clubspelers.json');
    for (const verwijderdeFam of ['svh-smolen', 'club-checkback-stayman', 'club-truscott']) {
      expect(club.actieveFamilies[verwijderdeFam]).toBeUndefined();
      expect((club.customFamilies ?? []).some((f) => f.id === verwijderdeFam)).toBe(false);
      expect((club.customRules ?? []).some((r) => r.familieId === verwijderdeFam)).toBe(false);
    }
    expect(club.actieveFamilies['checkback-nmf']).toBe(true);
    expect(club.actieveFamilies['truscott-jordan-2sa']).toBe(true);
    expect(club.actieveFamilies['stayman-klassiek']).toBe(true);
    expect(Array.isArray(club.customRules)).toBe(true);
    expect((club.customRules ?? []).length).toBeGreaterThan(0);
    // Sessie 245 Zar-overrides op cuebids blijven behouden
    expect(club.ruleOverrides?.['cuebid-4c-na-major-fit']).toBeDefined();
  });

  it('3. Modern Standard Precision gebruikt customRules zodat alle 78 Precision-regels worden ingeladen en alle 7 customFamilies voldoen aan Grondregel B16', () => {
    const prec = laadRuweSysteemJson('examples/precision/precision.json');
    expect('customRegels' in prec).toBe(false);
    expect(Array.isArray(prec.customRules)).toBe(true);
    expect(prec.customRules).toHaveLength(78);

    const verwachteFamilies = [
      'prec-1c-sterk',
      'prec-1d-nebulous',
      'prec-1h-1s-begrensd',
      'prec-1sa-14-16',
      'prec-2c-natuurlijk',
      'prec-2d-driekleuren',
      'prec-zwakke-twee-2h-2s',
    ];
    expect((prec.customFamilies ?? []).map((f) => f.id)).toEqual(verwachteFamilies);
    for (const fam of prec.customFamilies ?? []) {
      assertMeertaligB16(fam.naam, `Precision familie ${fam.id}.naam`);
      assertMeertaligB16(fam.beschrijving, `Precision familie ${fam.id}.beschrijving`);
    }

    const { regels } = resolveBiedSysteemRegels(prec);
    const actievePrecRegels = regels.filter((r) => r.id.startsWith('prec-'));
    expect(actievePrecRegels).toHaveLength(78);
  });

  it('4. Bridge TV (v1.12) activeert de nieuwe bibliotheekfamilies, zet gerber: false, verwijdert de 7 overbodige customFamilies, houdt < 120 customRules over en fixeert btv-rev-1c-1h-2d-3d-3s & catalogusbeschrijving', () => {
    const btv = laadRuweSysteemJson('examples/bridge-tv/bridge-tv.json');
    expect(btv.actieveFamilies['gerber']).toBe(false);

    const verplichteBibliotheekFamilies = [
      'transfer-walsh-1c',
      'twee-over-een-gf',
      'niemeijer-2sa',
      'landy',
      'inverted-minors',
      'xy-sa',
      'lebensohl',
      'michaels-unusual-2sa',
      'zwakke-twee',
      'preempts-normaal',
      'gambling-3sa',
      'minor-transfers-2s-3c',
      'rkcb',
      'kwantitatief-4sa',
      'gemengde-cuebids',
      'negatief-doublet',
      'informatiedoublet',
      'heropenings-doublet',
    ];
    for (const famId of verplichteBibliotheekFamilies) {
      expect(btv.actieveFamilies[famId], `Familie ${famId} moet actief zijn in Bridge TV`).toBe(
        true
      );
    }
    expect(btv.actieveFamilies['multi-landy']).toBe(false);
    expect(btv.familieKeuzes?.['twee-over-een-gf']).toEqual({
      eenSaAntwoord: 'semi-forcing',
      kracht: 'manche-forcing',
    });
    expect(btv.familieKeuzes?.['rkcb']?.variant).toBe('1430');
    expect(btv.familieKeuzes?.['negatief-doublet']?.totEnMetNiveau).toBe('4H');

    const verwijderdeCustomFamilies = [
      'btv-inverted-minors',
      'btv-majors-2over1',
      'btv-2over1-vervolgen',
      'btv-checkback-lebensohl',
      'btv-1sa-vervolgen',
      'btv-2sa-vervolgen',
      'btv-preempts-gambling',
    ];
    for (const oudId of verwijderdeCustomFamilies) {
      expect(btv.actieveFamilies[oudId], `${oudId} moet uit actieveFamilies`).toBeUndefined();
      expect(
        (btv.customFamilies ?? []).some((f) => f.id === oudId),
        `${oudId} moet uit customFamilies`
      ).toBe(false);
    }

    expect(Array.isArray(btv.customRules)).toBe(true);
    expect((btv.customRules ?? []).length).toBeLessThan(120);

    const rev3sRegel = (btv.customRules ?? []).find((r) => r.id === 'btv-rev-1c-1h-2d-3d-3s');
    expect(rev3sRegel).toBeDefined();
    expect(rev3sRegel?.bod).toBe('3S');

    const catalogusMd = genereerConventieCatalogusMarkdown('nl');
    expect(catalogusMd).toContain('zwakke `2♦`/`2♥`/`2♠`');
    expect(catalogusMd).not.toContain('Muiderberg `2♥`/`2♠`');
  });
});
