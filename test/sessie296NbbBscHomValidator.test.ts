import { describe, expect, it } from 'vitest';
import {
  ALLE_BASIS_FAMILIES,
  INGEBOUWDE_JSON_SYSTEMEN,
} from '../src/data/bidding';
import { VOORBEELD_BIEDSYSTEMEN } from '../src/data/examplesRegistry';
import type { BiedRegel, BiedSysteemProfiel } from '../src/engine/biddingSchema';
import { valideerNbbBscHom2025 } from '../src/engine/bidding/nbbBscHomValidator';

function getIngebouwdSysteem(id: string): BiedSysteemProfiel {
  const gevonden = INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === id);
  if (!gevonden) {
    throw new Error(`Ingebouwd systeem niet gevonden: ${id}`);
  }
  return gevonden;
}

function kloonSysteem(basis: BiedSysteemProfiel, extra: Partial<BiedSysteemProfiel> = {}): BiedSysteemProfiel {
  return {
    ...basis,
    id: `test-${basis.id}`,
    ingebouwd: false,
    isStandaard: false,
    isReadOnly: false,
    actieveFamilies: { ...basis.actieveFamilies, ...(extra.actieveFamilies ?? {}) },
    familieKeuzes: { ...(basis.familieKeuzes ?? {}), ...(extra.familieKeuzes ?? {}) },
    customRules: [...(basis.customRules ?? []), ...(extra.customRules ?? [])],
    disabledRuleIds: [...(basis.disabledRuleIds ?? []), ...(extra.disabledRuleIds ?? [])],
  };
}

describe('Sessie 296 — NBB BSC & HOM (september 2025) computerbridge-validator', () => {
  it('beoordeelt alle 5 ingebouwde standaardsystemen als BSC/HOM-vrij met natuurlijke 1♣ (2025)', () => {
    expect(INGEBOUWDE_JSON_SYSTEMEN.length).toBeGreaterThanOrEqual(5);

    for (const systeem of INGEBOUWDE_JSON_SYSTEMEN) {
      const rapport = valideerNbbBscHom2025({ systeem, families: ALLE_BASIS_FAMILIES });
      expect(rapport.isVrij, `Systeem ${systeem.id} onterecht gemarkeerd`).toBe(true);
      expect(rapport.heeftHom).toBe(false);
      expect(rapport.heeftBsc).toBe(false);
      expect(rapport.status).toBe('vrij');
      expect(rapport.eenKlaver2025.heeftEenKlaverOpening).toBe(true);
      expect(rapport.eenKlaver2025.isNatuurlijk2025).toBe(true);
      expect(rapport.eenKlaver2025.redenCode).toBe('natuurlijk');
    }
  });

  it('beoordeelt voorbeeldsystemen (Bridge TV en Precision) correct incl. 1♣-criterium 2025', () => {
    const bridgeTv = VOORBEELD_BIEDSYSTEMEN.find((s) => s.id === 'bridge-tv-v1-12');
    expect(bridgeTv).toBeDefined();
    const btvRapport = valideerNbbBscHom2025({ systeem: bridgeTv!.data });
    expect(btvRapport.isVrij).toBe(true);
    expect(btvRapport.heeftHom).toBe(false);
    expect(btvRapport.heeftBsc).toBe(false);
    expect(btvRapport.eenKlaver2025.isNatuurlijk2025).toBe(true);

    const precision = VOORBEELD_BIEDSYSTEMEN.find((s) => s.id === 'modern-standard-precision');
    expect(precision).toBeDefined();
    const precRapport = valideerNbbBscHom2025({ systeem: precision!.data });
    // Sterke 1♣ (16+ HCP) is expliciet uitgezonderd van HOM, maar geldt onder het 2025-criterium als niet-natuurlijk
    expect(precRapport.isVrij).toBe(true);
    expect(precRapport.heeftHom).toBe(false);
    expect(precRapport.heeftBsc).toBe(false);
    expect(precRapport.eenKlaver2025.heeftEenKlaverOpening).toBe(true);
    expect(precRapport.eenKlaver2025.isSterkKunstmatig).toBe(true);
    expect(precRapport.eenKlaver2025.isNatuurlijk2025).toBe(false);
    expect(precRapport.eenKlaver2025.redenCode).toBe('sterk_kunstmatig');
  });

  describe('HOM-criteria', () => {
    const basis = getIngebouwdSysteem('standaard-vijfkaart-hoog');

    it('detecteert een sterke pas als HOM (HOM_STERKE_PAS)', () => {
      const sterkePasRegel: BiedRegel = {
        id: 'test-sterke-pas',
        naam: 'Sterke Pas Opening (13+ HCP)',
        beschrijving: 'Kunstmatige sterke pas in 1e/2e hand',
        familieId: 'opening-1-vijfkaart-hoog',
        biedFase: 'opening',
        prioriteit: 99,
        condities: {
          hcp: { min: 13, max: 37 },
          biedverloopPatroon: '^(PAS(-PAS)*)?$',
        },
        bod: 'PAS',
        alert: true,
        standaardActief: true,
      };
      const rapport = valideerNbbBscHom2025({
        systeem: kloonSysteem(basis, { customRules: [sterkePasRegel] }),
      });
      expect(rapport.heeftHom).toBe(true);
      expect(rapport.status).toBe('hom');
      expect(rapport.homBevindingen.some((b) => b.code === 'HOM_STERKE_PAS')).toBe(true);
    });

    it('detecteert een 1-opening < 8 HCP in 1e/2e hand als HOM, maar niet als die uitsluitend 3e/4e hand is', () => {
      const zwakke1Opening: BiedRegel = {
        id: 'test-zwakke-1h',
        naam: 'Zwakke 1♥ Opening (5-9 HCP)',
        beschrijving: 'Zwakke 1-opening op 5-9 HCP',
        familieId: 'opening-1-vijfkaart-hoog',
        biedFase: 'opening',
        prioriteit: 90,
        condities: {
          hcp: { min: 5, max: 9 },
          kleurLengte: { harten: { min: 5 } },
          biedverloopPatroon: '^(PAS(-PAS)*)?$',
        },
        bod: '1H',
        standaardActief: true,
      };
      const rapport12 = valideerNbbBscHom2025({
        systeem: kloonSysteem(basis, { customRules: [zwakke1Opening] }),
      });
      expect(rapport12.heeftHom).toBe(true);
      expect(rapport12.homBevindingen.some((b) => b.code === 'HOM_ZWAKKE_1_OPENING')).toBe(true);

      const derdeVierdeHandRegel: BiedRegel = {
        ...zwakke1Opening,
        id: 'test-lichte-3e-4e-1h',
        condities: {
          ...zwakke1Opening.condities,
          positie: ['3e', '4e'],
        },
      };
      const rapport34 = valideerNbbBscHom2025({
        systeem: kloonSysteem(basis, { customRules: [derdeVierdeHandRegel] }),
      });
      expect(rapport34.heeftHom).toBe(false);
    });

    it('detecteert een 1-opening met óf-óf kleur of kortheid zonder natuurlijke kleur als HOM', () => {
      const ofOfEenRuiten: BiedRegel = {
        id: 'test-hom-1d-of-of',
        naam: 'Kunstmatige 1♦ (óf 5+ ♥ óf 5+ ♠, 10–15 HCP)',
        beschrijving: '1♦ toont óf een 5-kaart harten óf een 5-kaart schoppen',
        familieId: 'opening-1-vijfkaart-hoog',
        biedFase: 'opening',
        prioriteit: 95,
        condities: {
          hcp: { min: 10, max: 15 },
          biedverloopPatroon: '^(PAS(-PAS)*)?$',
          anyOf: [
            { kleurLengte: { harten: { min: 5 } } },
            { kleurLengte: { schoppen: { min: 5 } } },
          ],
        },
        bod: '1D',
        alert: true,
        standaardActief: true,
      };
      const rapportOfOf = valideerNbbBscHom2025({
        systeem: kloonSysteem(basis, { customRules: [ofOfEenRuiten] }),
      });
      expect(rapportOfOf.heeftHom).toBe(true);
      expect(rapportOfOf.homBevindingen.some((b) => b.code === 'HOM_ONBEKENDE_1_OPENING')).toBe(true);

      const kortheidEenRuiten: BiedRegel = {
        id: 'test-hom-1d-kortheid',
        naam: 'Kortheid 1♦ (singleton/renonce ♥, 10–15 HCP)',
        beschrijving: '1♦ belooft kortheid in harten zonder natuurlijke ruiten',
        familieId: 'opening-1-vijfkaart-hoog',
        biedFase: 'opening',
        prioriteit: 95,
        condities: {
          hcp: { min: 10, max: 15 },
          kleurLengte: { harten: { max: 1 } },
          biedverloopPatroon: '^(PAS(-PAS)*)?$',
        },
        bod: '1D',
        alert: true,
        standaardActief: true,
      };
      const rapportKort = valideerNbbBscHom2025({
        systeem: kloonSysteem(basis, { customRules: [kortheidEenRuiten] }),
      });
      expect(rapportKort.heeftHom).toBe(true);
      expect(rapportKort.homBevindingen.some((b) => b.code === 'HOM_ONBEKENDE_1_OPENING')).toBe(true);
    });
  });

  describe('BSC-criteria en uitzonderingen', () => {
    const basis = getIngebouwdSysteem('standaard-vijfkaart-hoog');

    it('past de Multi 2♦/2♥-uitzondering correct toe (BSC-vrij bij sterke varianten >= 16 HCP, BSC bij < 16 HCP)', () => {
      // 1. Multi 2♦ met alleen zwakke 6-kaart ♥/♠ (standaard keuzes) → uitgezonderd (BSC-vrij)
      const multiAlleenZwak = kloonSysteem(basis, {
        actieveFamilies: {
          'zwakke-twee': false,
          'multi-2d': true,
        },
        familieKeuzes: {
          'multi-2d': {
            alleenZwakkeTweeHoog: 'ja',
            inclusiefSterkeSA: 'nee',
            inclusiefSemiforcingLaag: 'nee',
          },
        },
      });
      expect(valideerNbbBscHom2025({ systeem: multiAlleenZwak }).heeftBsc).toBe(false);

      // 2. Multi 2♦ met sterke SA (23–24 HCP >= 16 HCP) → nog steeds uitgezonderd (BSC-vrij)
      const multiMetSterkeSA = kloonSysteem(basis, {
        actieveFamilies: {
          'zwakke-twee': false,
          'multi-2d': true,
        },
        familieKeuzes: {
          'multi-2d': {
            alleenZwakkeTweeHoog: 'ja',
            inclusiefSterkeSA: 'ja',
            inclusiefSemiforcingLaag: 'nee',
          },
        },
      });
      expect(valideerNbbBscHom2025({ systeem: multiMetSterkeSA }).heeftBsc).toBe(false);

      // 3. Multi 2♦ met semiforcing lage kleur (11–21 HCP < 16 HCP) → uitzondering vervalt → BSC!
      const multiMetSemiforcingLaag = kloonSysteem(basis, {
        actieveFamilies: {
          'zwakke-twee': false,
          'multi-2d': true,
        },
        familieKeuzes: {
          'multi-2d': {
            alleenZwakkeTweeHoog: 'ja',
            inclusiefSterkeSA: 'nee',
            inclusiefSemiforcingLaag: 'ja',
          },
        },
      });
      const rapportSemi = valideerNbbBscHom2025({ systeem: multiMetSemiforcingLaag });
      expect(rapportSemi.heeftBsc).toBe(true);
      expect(rapportSemi.status).toBe('bsc');
      expect(
        rapportSemi.bscBevindingen.some((b) => b.code === 'BSC_MULTI_NIET_ZWAKKE_VARIANT_ONDER_16')
      ).toBe(true);
    });

    it('detecteert een zwakke 2♣- of 3♣-opening zonder bekende 4+-kaart als BSC', () => {
      const zwakkeMulti2C: BiedRegel = {
        id: 'test-zwakke-2c-onbekend',
        naam: 'Zwakke 2♣ Multi (6-kaart ♥ of ♠, 6–10 HCP)',
        beschrijving: 'Zwakke twee in onbekende hoge kleur op 2♣',
        familieId: 'zwakke-twee',
        biedFase: 'opening',
        prioriteit: 88,
        condities: {
          hcp: { min: 6, max: 10 },
          biedverloopPatroon: '^(PAS(-PAS)*)?$',
          anyOf: [
            { kleurLengte: { harten: { min: 6 } } },
            { kleurLengte: { schoppen: { min: 6 } } },
          ],
        },
        bod: '2C',
        alert: true,
        standaardActief: true,
      };
      const rapport = valideerNbbBscHom2025({
        systeem: kloonSysteem(basis, { customRules: [zwakkeMulti2C] }),
      });
      expect(rapport.heeftBsc).toBe(true);
      expect(
        rapport.bscBevindingen.some((b) => b.code === 'BSC_ZWAKKE_2_3_ZONDER_BEKENDE_4KAART')
      ).toBe(true);
    });

    it('onderscheidt standaard Muiderberg (5+4+ = BSC-vrij) van zwakke tweekleuren met <= 3 kaart (= BSC)', () => {
      const metMuiderberg = kloonSysteem(basis, {
        actieveFamilies: {
          'zwakke-twee': false,
          muiderberg: true,
        },
      });
      expect(valideerNbbBscHom2025({ systeem: metMuiderberg }).heeftBsc).toBe(false);

      const zwakkeTweekleurenDrieKaart: BiedRegel = {
        id: 'test-muiderberg-3krt',
        naam: 'Agressieve Muiderberg 2♥ (5♥ + 3+ laag, 6–10 HCP)',
        beschrijving: 'Zwakke tweekleuren-opening die ook met een 3-kaart nevenkleur wordt gedaan',
        familieId: 'muiderberg',
        biedFase: 'opening',
        prioriteit: 90,
        condities: {
          hcp: { min: 6, max: 10 },
          kleurLengte: { harten: { min: 5, max: 5 } },
          biedverloopPatroon: '^(PAS(-PAS)*)?$',
          anyOf: [
            { kleurLengte: { klaveren: { min: 3 } } },
            { kleurLengte: { ruiten: { min: 3 } } },
          ],
        },
        bod: '2H',
        alert: true,
        standaardActief: true,
      };
      const rapport3 = valideerNbbBscHom2025({
        systeem: kloonSysteem(basis, {
          actieveFamilies: { 'zwakke-twee': false, muiderberg: true },
          customRules: [zwakkeTweekleurenDrieKaart],
        }),
      });
      expect(rapport3.heeftBsc).toBe(true);
      expect(
        rapport3.bscBevindingen.some((b) => b.code === 'BSC_ZWAKKE_TWEEKLEUREN_DRIEKAART')
      ).toBe(true);
    });

    it('detecteert volgbod na natuurlijke 1-kleuropening zonder bekende 4+-kaart als BSC en respecteert uitzonderingen', () => {
      // BSC-volgbod: kunstmatige 2♣ na 1♦ toont óf 5+ ♥ óf 5+ ♠ (8–14 HCP)
      const bscVolgbod: BiedRegel = {
        id: 'test-bsc-volgbod-2c-na-1d',
        naam: 'Kunstmatig 2♣ volgbod na 1♦ (óf 5+ ♥ óf 5+ ♠)',
        beschrijving: 'Onbekende hoge kleur na 1♦',
        familieId: 'volgbieden',
        biedFase: 'volgbod',
        prioriteit: 95,
        condities: {
          hcp: { min: 8, max: 14 },
          biedverloopPatroon: '^(PAS-)*1D$',
          anyOf: [
            { kleurLengte: { harten: { min: 5 } } },
            { kleurLengte: { schoppen: { min: 5 } } },
          ],
        },
        bod: '2C',
        alert: true,
        standaardActief: true,
      };
      const rapportBsc = valideerNbbBscHom2025({
        systeem: kloonSysteem(basis, { customRules: [bscVolgbod] }),
      });
      expect(rapportBsc.heeftBsc).toBe(true);
      expect(
        rapportBsc.bscBevindingen.some((b) => b.code === 'BSC_VOLGBOD_ZONDER_BEKENDE_4KAART')
      ).toBe(true);

      // Uitzondering: sterke cuebid >= 16 HCP in kleur van de tegenpartij + sprong-cuebid voor 3SA-stopper + 1SA-verdediging (Cappelletti)
      const sterkeCuebid: BiedRegel = {
        id: 'test-sterke-cuebid-2d-na-1d',
        naam: 'Sterke 2♦ Cuebid na 1♦ (16+ HCP)',
        beschrijving: 'Sterke kunstmatige hand (16+ HCP) in kleur van tegenstander',
        familieId: 'volgbieden',
        biedFase: 'volgbod',
        prioriteit: 95,
        condities: {
          hcp: { min: 16, max: 37 },
          biedverloopPatroon: '^(PAS-)*1D$',
        },
        bod: '2D',
        alert: true,
        standaardActief: true,
      };
      const sprongCuebid: BiedRegel = {
        id: 'test-sprong-cuebid-3d-na-1d',
        naam: 'Sprong-cuebid 3♦ na 1♦ (vraagt 3SA-stopper)',
        beschrijving: 'Solide kleur en vraagt ruitenstopper voor 3SA',
        familieId: 'volgbieden',
        biedFase: 'volgbod',
        prioriteit: 94,
        condities: {
          hcp: { min: 12, max: 18 },
          biedverloopPatroon: '^(PAS-)*1D$',
        },
        bod: '3D',
        alert: true,
        standaardActief: true,
      };
      const rapportUitz = valideerNbbBscHom2025({
        systeem: kloonSysteem(basis, {
          actieveFamilies: { 'multi-landy': false, cappelletti: true, ghestem: true, 'michaels-unusual-2sa': false },
          customRules: [sterkeCuebid, sprongCuebid],
        }),
      });
      expect(rapportUitz.heeftBsc).toBe(false);
    });
  });

  describe('2025 1♣-criterium en gecombineerde status', () => {
    const basis = getIngebouwdSysteem('standaard-vijfkaart-hoog');

    it('herkent een niet-natuurlijke 1♣-opening met 5+-kaart ruiten zonder even lange klaveren', () => {
      const eenKlaverMetVijfRuiten: BiedRegel = {
        id: 'test-1c-met-5d-2c',
        naam: '1♣ Gebalanceerd 12–14 (incl. 5♦-3-3-2)',
        beschrijving: 'Opent 1♣ met elke gebalanceerde 12–14 hand, ook met 5-kaart ruiten en 2-kaart klaveren',
        familieId: 'opening-1-vijfkaart-hoog',
        biedFase: 'opening',
        prioriteit: 92,
        condities: {
          hcp: { min: 12, max: 14 },
          verdeling: ['4333', '4432', '5332'],
          kleurLengte: {
            harten: { max: 4 },
            schoppen: { max: 4 },
            klaveren: { min: 2 },
          },
          biedverloopPatroon: '^(PAS(-PAS)*)?$',
        },
        bod: '1C',
        alert: true,
        standaardActief: true,
      };
      const rapport = valideerNbbBscHom2025({
        systeem: kloonSysteem(basis, { customRules: [eenKlaverMetVijfRuiten] }),
      });
      expect(rapport.eenKlaver2025.heeftEenKlaverOpening).toBe(true);
      expect(rapport.eenKlaver2025.isNatuurlijk2025).toBe(false);
      expect(rapport.eenKlaver2025.isSterkKunstmatig).toBe(false);
      expect(rapport.eenKlaver2025.redenCode).toBe('vijfkaart_andere_kleur');
      expect(rapport.eenKlaver2025.triggerRegelIds).toContain('test-1c-met-5d-2c');
    });

    it('combineert HOM en BSC tot status bsc_en_hom met meertalige uitleg (NL/EN/FR)', () => {
      const systeem = kloonSysteem(basis, {
        actieveFamilies: { 'zwakke-twee': false, 'multi-2d': true },
        familieKeuzes: { 'multi-2d': { inclusiefSemiforcingLaag: 'ja' } },
        customRules: [
          {
            id: 'test-hom-zwakke-1c',
            naam: 'Zwakke 1♣ (4–7 HCP)',
            beschrijving: 'Zwakke 1♣ in 1e/2e hand',
            familieId: 'opening-1-vijfkaart-hoog',
            biedFase: 'opening',
            prioriteit: 95,
            condities: {
              hcp: { min: 4, max: 7 },
              kleurLengte: { klaveren: { min: 5 } },
              biedverloopPatroon: '^(PAS(-PAS)*)?$',
            },
            bod: '1C',
            standaardActief: true,
          },
        ],
      });
      const rapport = valideerNbbBscHom2025({ systeem });
      expect(rapport.status).toBe('bsc_en_hom');
      expect(rapport.heeftHom).toBe(true);
      expect(rapport.heeftBsc).toBe(true);
      expect(rapport.isVrij).toBe(false);
      for (const bevinding of rapport.bevindingen) {
        expect(bevinding.uitleg.nl.length).toBeGreaterThan(10);
        expect(bevinding.uitleg.en.length).toBeGreaterThan(10);
        expect(bevinding.uitleg.fr.length).toBeGreaterThan(10);
      }
    });
  });
});
