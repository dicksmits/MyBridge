import { beforeEach, describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { INGEBOUWDE_JSON_SYSTEMEN } from '../src/data/bidding';
import { VOORBEELD_BIEDSYSTEMEN } from '../src/data/examplesRegistry';
import { setActiefJsonSysteem } from '../src/engine/biddingEngine';
import { valideerNbbBscHom2025 } from '../src/engine/bidding/nbbBscHomValidator';
import type { BiedSysteemProfiel } from '../src/engine/biddingSchema';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { userBiddingSystemStore } from '../src/storage/userBiddingSystemStore';
import { ConventionManagerView } from '../src/ui/components/ConventionManagerView';
import { NbbBscHomPanel } from '../src/ui/components/convention/NbbBscHomPanel';

function maakMemoryLocalStorage(): Storage {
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
}

describe('Sessie 296 — Biedsysteem UI: NBB BSC & HOM waarschuwing, badge en uitleg (NL/EN/FR)', () => {
  beforeEach(() => {
    const doel = typeof window !== 'undefined' ? window : globalThis;
    Object.defineProperty(doel, 'localStorage', {
      value: maakMemoryLocalStorage(),
      writable: true,
      configurable: true,
    });
    stelActieveTaalIn('nl');
    setActiefJsonSysteem(INGEBOUWDE_JSON_SYSTEMEN[0]);
  });

  it('toont in het overzicht voor elk standaardsysteem de groene BSC/HOM-vrij badge en het uitlegblok', () => {
    const html = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <ConventionManagerView initieleWeergave="overzicht" />
      </I18nProvider>
    );

    for (const systeem of INGEBOUWDE_JSON_SYSTEMEN) {
      expect(html).toContain(`data-testid="nbb-bsc-hom-badge-${systeem.id}"`);
    }
    expect(html).toContain('BSC/HOM-vrij');
    expect(html).toContain('data-testid="nbb-bsc-hom-overzicht-uitleg"');
    expect(html).toContain('Uitleg NBB BSC &amp; HOM-criteria (1 september 2025)');
    expect(html).toContain('1♣-criterium (wijziging 2025)');
    // Geen fysieke tafelregels of arbitrage in de computerbridge-uitleg
    expect(html.toLowerCase()).not.toContain('arbitrage');
    expect(html.toLowerCase()).not.toContain('notities aan tafel');
  });

  it('toont in detailweergave de niet-blokkerende BSC/HOM-statuskaart en het 2025 1♣-label', () => {
    const html = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <ConventionManagerView initieleWeergave="detail" />
      </I18nProvider>
    );

    expect(html).toContain('data-testid="nbb-bsc-hom-status-card"');
    expect(html).toContain('role="status"');
    expect(html).toContain('BSC/HOM-vrij');
    expect(html).toContain('1♣ natuurlijk (2025-criterium)');
    expect(html).toContain('data-testid="nbb-bsc-hom-uitleg"');
  });

  it('toont een amber waarschuwing met concrete oorzaak en biedafspraak bij een BSC- en HOM-trigger', () => {
    const basis = INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'standaard-vijfkaart-hoog')!;
    const systeemMetBscEnHom: BiedSysteemProfiel = {
      ...basis,
      id: 'gebruiker-test-bsc-hom',
      naam: 'Test Biedsysteem BSC + HOM',
      ingebouwd: false,
      isStandaard: false,
      isReadOnly: false,
      actieveFamilies: {
        ...basis.actieveFamilies,
        'zwakke-twee': false,
        'multi-2d': true,
      },
      familieKeuzes: {
        ...(basis.familieKeuzes ?? {}),
        'multi-2d': {
          alleenZwakkeTweeHoog: 'ja',
          inclusiefSterkeSA: 'nee',
          inclusiefSemiforcingLaag: 'ja',
        },
      },
      customRules: [
        {
          id: 'test-ui-hom-1h',
          naam: 'Zwakke 1♥ (5-8 HCP)',
          beschrijving: 'Zwakke 1♥ opening in 1e/2e hand',
          familieId: 'opening-1-vijfkaart-hoog',
          biedFase: 'opening',
          prioriteit: 95,
          condities: {
            hcp: { min: 5, max: 8 },
            kleurLengte: { harten: { min: 5 } },
            biedverloopPatroon: '^(PAS(-PAS)*)?$',
          },
          bod: '1H',
          standaardActief: true,
        },
      ],
    };

    userBiddingSystemStore.slaGebruikersSysteemOp(systeemMetBscEnHom);

    const htmlOverzicht = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <ConventionManagerView initieleWeergave="overzicht" />
      </I18nProvider>
    );
    expect(htmlOverzicht).toContain('data-testid="nbb-bsc-hom-badge-gebruiker-test-bsc-hom"');
    expect(htmlOverzicht).toContain('BSC &amp; HOM gedetecteerd');

    const html = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <ConventionManagerView
          initieleWeergave="detail"
          geselecteerdJsonSysteemId={systeemMetBscEnHom.id}
        />
      </I18nProvider>
    );

    expect(html).toContain('data-testid="nbb-bsc-hom-status-card"');
    expect(html).toContain('role="alert"');
    expect(html).toContain('BSC &amp; HOM gedetecteerd');
    expect(html).toContain('data-testid="nbb-bsc-hom-item-BSC_MULTI_NIET_ZWAKKE_VARIANT_ONDER_16"');
    expect(html).toContain('data-testid="nbb-bsc-hom-item-HOM_ZWAKKE_1_OPENING"');
    expect(html).toContain('Zwakke 1♥ (5-8 HCP)');
  });

  it('ondersteunt volledige meertaligheid in NL, EN en FR inclusief Precision 1♣-status', () => {
    const precision = VOORBEELD_BIEDSYSTEMEN.find((s) => s.id === 'modern-standard-precision')!.data;

    const htmlEn = renderToStaticMarkup(
      <I18nProvider initieleTaal="en">
        <NbbBscHomPanel rapport={valideerNbbBscHom2025({ systeem: precision, taal: 'en' })} />
      </I18nProvider>
    );
    expect(htmlEn).toContain('NBB Regulation BSC &amp; HUM (effective 1 September 2025)');
    expect(htmlEn).toContain('BSC/HUM-free');
    expect(htmlEn).toContain('1♣ strong artificial (≥ 16 HCP, not HUM; non-natural under 2025 criterion)');
    expect(htmlEn).toContain('3NT stopper');

    const htmlFr = renderToStaticMarkup(
      <I18nProvider initieleTaal="fr">
        <NbbBscHomPanel rapport={valideerNbbBscHom2025({ systeem: precision, taal: 'fr' })} />
      </I18nProvider>
    );
    expect(htmlFr).toContain('Règlement NBB BSC &amp; MHI (à compter du 1er septembre 2025)');
    expect(htmlFr).toContain('Sans BSC/MHI');
    expect(htmlFr).toContain('1♣ fort artificiel (≥ 16 H, hors MHI ; non naturel selon critère 2025)');
    expect(htmlFr).toContain('3SA');
  });
});
