import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  ConventionManagerView,
  InfoTooltip,
} from '../src/ui/components/ConventionManagerView';
import { SysteemkaartPdfView } from '../src/ui/components/convention/SysteemkaartPdfView';
import { PlayerPreferencesModal } from '../src/ui/components/PlayerPreferencesModal';
import { UserBiddingSystemStore } from '../src/storage/userBiddingSystemStore';
import { INGEBOUWDE_JSON_SYSTEMEN } from '../src/data/bidding';
import {
  setActiefBiedSysteem,
  setActiefJsonSysteem,
  setActiefSysteemIdNZ,
  setActiefSysteemIdOW,
  STANDAARD_BIEDERMEIJER_ROOD,
} from '../src/engine/biddingEngine';
import { VOORBEELD_BIEDSYSTEMEN } from '../src/data/examplesRegistry';
import { DEFAULT_PREFERENCES } from '../src/utils/playerPreferences';

function maakMemoryStorage(): Storage {
  let opslag: Record<string, string> = {};
  return {
    getItem: (k: string) => opslag[k] ?? null,
    setItem: (k: string, v: string) => {
      opslag[k] = v;
    },
    removeItem: (k: string) => {
      delete opslag[k];
    },
    clear: () => {
      opslag = {};
    },
    key: (i: number) => Object.keys(opslag)[i] ?? null,
    get length() {
      return Object.keys(opslag).length;
    },
  } as Storage;
}

describe('Sessie 203 — Herontwerp & Opschoning Biedsystemen-scherm + Backup naar Voorkeuren', () => {
  let storageMock: Storage;
  let store: UserBiddingSystemStore;

  beforeEach(() => {
    storageMock = maakMemoryStorage();
    const doel = typeof window !== 'undefined' ? window : globalThis;
    Object.defineProperty(doel, 'localStorage', {
      value: storageMock,
      writable: true,
      configurable: true,
    });
    storageMock.clear();
    store = new UserBiddingSystemStore(storageMock);
    setActiefBiedSysteem(STANDAARD_BIEDERMEIJER_ROOD);
    setActiefJsonSysteem('nbb-biedermeijer-groen');
    setActiefSysteemIdNZ('nbb-biedermeijer-groen');
    setActiefSysteemIdOW('nbb-biedermeijer-groen');
  });

  afterEach(() => {
    storageMock.clear();
    setActiefBiedSysteem(STANDAARD_BIEDERMEIJER_ROOD);
    setActiefJsonSysteem('nbb-biedermeijer-groen');
    setActiefSysteemIdNZ('nbb-biedermeijer-groen');
    setActiefSysteemIdOW('nbb-biedermeijer-groen');
  });

  it('1. verplaatst Backup & Restore van Biedsystemen naar Voorkeuren (PlayerPreferencesModal)', () => {
    const overviewHtml = renderToStaticMarkup(
      <ConventionManagerView initieleWeergave="overzicht" />
    );
    expect(overviewHtml).not.toContain('data-testid="sectie-profiel-backup"');
    expect(overviewHtml).not.toContain('data-testid="btn-exporteer-volledig-profiel"');
    expect(overviewHtml).not.toContain('data-testid="btn-herstel-volledig-profiel"');

    const prefsHtml = renderToStaticMarkup(
      <PlayerPreferencesModal
        preferences={DEFAULT_PREFERENCES}
        onSave={() => {}}
        onClose={() => {}}
        initieleTab="backup"
      />
    );
    expect(prefsHtml).toContain('data-testid="sectie-profiel-backup"');
    expect(prefsHtml).toContain('data-testid="btn-exporteer-volledig-profiel"');
    expect(prefsHtml).toContain('data-testid="select-herstel-modus"');
    expect(prefsHtml).toContain('data-testid="input-herstel-volledig-profiel"');
    expect(prefsHtml).toContain('data-testid="btn-herstel-volledig-profiel"');
    expect(prefsHtml).toContain('Backup opslaan (.json)');
    expect(prefsHtml).toContain('Backup terugzetten (.json)');
  });

  it('2. introduceert pill-tabs op Biedsystemen-overzicht (Tab 1: Biedsystemen, Tab 2: Voorbeeldsystemen)', () => {
    const tab1Html = renderToStaticMarkup(
      <ConventionManagerView initieleWeergave="overzicht" />
    );
    expect(tab1Html).toContain('data-testid="overzicht-tab-systemen"');
    expect(tab1Html).toContain('data-testid="overzicht-tab-voorbeeldsystemen"');
    expect(tab1Html).toContain('data-testid="select-systeem-nz"');
    expect(tab1Html).toContain('data-testid="select-systeem-ow"');
    expect(tab1Html).toContain('data-testid="btn-importeer-json"');
    expect(tab1Html).not.toContain('data-testid="sectie-voorbeeldsystemen"');

    const tab2Html = renderToStaticMarkup(
      <ConventionManagerView
        initieleWeergave="overzicht"
        initieleOverzichtTab="voorbeeldsystemen"
      />
    );
    expect(tab2Html).toContain('data-testid="sectie-voorbeeldsystemen"');
    expect(tab2Html).toContain('data-testid="btn-laad-voorbeeld-precision"');
    expect(tab2Html).toContain('data-testid="btn-laad-voorbeeld-bridge-tv"');
    expect(tab2Html).toContain('data-testid="btn-download-voorbeeld-precision"');
    expect(tab2Html).toContain('data-testid="btn-download-voorbeeld-bridge-tv"');
    expect(tab2Html).toContain('+ Toevoegen');
    expect(tab2Html).not.toContain('data-testid="select-systeem-nz"');
    expect(tab2Html).not.toContain('data-testid="sectie-primaire-systemen"');
  });

  it('3. scheidt Eigen & Geïmporteerde systemen (bovenin, met Eigen/Geïmporteerd badge + hernoem/verwijder) van Standaardsystemen (onderin)', () => {
    const gekloond = store.kloneBiedSysteem('nbb-biedermeijer-groen', 'Mijn Eigen Club');
    const precisionVoorbeeld = VOORBEELD_BIEDSYSTEMEN.find(
      (v) => v.id === 'modern-standard-precision'
    )!;
    const geimporteerd = store.importeerSysteemUitJson(
      JSON.stringify(precisionVoorbeeld.data)
    );

    const html = renderToStaticMarkup(
      <ConventionManagerView initieleWeergave="overzicht" />
    );

    expect(html).toContain('data-testid="sectie-eigen-systemen"');
    expect(html).toContain('Eigen &amp; Geïmporteerde systemen');
    expect(html).toContain('data-testid="sectie-primaire-systemen"');
    expect(html).toContain('Standaardsystemen');

    // Eigen & Geïmporteerde systemen staan vóór Standaardsystemen
    const posEigenSectie = html.indexOf('data-testid="sectie-eigen-systemen"');
    const posStandaardSectie = html.indexOf('data-testid="sectie-primaire-systemen"');
    expect(posEigenSectie).toBeGreaterThan(-1);
    expect(posStandaardSectie).toBeGreaterThan(posEigenSectie);

    // Distincte badges
    expect(html).toContain(`data-testid="badge-systeem-eigen-${gekloond.id}"`);
    expect(html).toContain(`data-testid="badge-systeem-geimporteerd-${geimporteerd.id}"`);
    expect(html).toContain('data-testid="badge-systeem-standaard-nbb-biedermeijer-groen"');

    // Hernoemen & verwijderen beschikbaar in het ⋮-menu voor eigen/geïmporteerde systemen, niet voor standaardsystemen
    const htmlMenuGekloond = renderToStaticMarkup(
      <ConventionManagerView initieleWeergave="overzicht" initieelOpenActiesMenuId={gekloond.id} />
    );
    const htmlMenuGeimporteerd = renderToStaticMarkup(
      <ConventionManagerView
        initieleWeergave="overzicht"
        initieelOpenActiesMenuId={geimporteerd.id}
      />
    );
    const htmlMenuStandaard = renderToStaticMarkup(
      <ConventionManagerView
        initieleWeergave="overzicht"
        initieelOpenActiesMenuId="nbb-biedermeijer-groen"
      />
    );
    expect(htmlMenuGekloond).toContain(`data-testid="btn-hernoem-systeem-${gekloond.id}"`);
    expect(htmlMenuGekloond).toContain(`data-testid="btn-verwijder-systeem-${gekloond.id}"`);
    expect(htmlMenuGeimporteerd).toContain(`data-testid="btn-hernoem-systeem-${geimporteerd.id}"`);
    expect(htmlMenuGeimporteerd).toContain(`data-testid="btn-verwijder-systeem-${geimporteerd.id}"`);
    expect(htmlMenuStandaard).not.toContain('data-testid="btn-hernoem-systeem-nbb-biedermeijer-groen"');
    expect(htmlMenuStandaard).not.toContain('data-testid="btn-verwijder-systeem-nbb-biedermeijer-groen"');
  });

  it('4. vervangt lange meerregelige uitlegteksten door compacte ? tooltips op overzicht en detail/bewerkingscherm', () => {
    const gekloond = store.kloneBiedSysteem('nbb-biedermeijer-groen', 'Compact Test Systeem');

    // Overzichtskaarten verbergen lange beschrijving/attributie achter ?-tooltip
    const overviewHtml = renderToStaticMarkup(
      <ConventionManagerView initieleWeergave="overzicht" />
    );
    expect(overviewHtml).toContain('data-testid="info-tooltip-systeem-nbb-biedermeijer-groen"');
    expect(overviewHtml).not.toContain('data-testid="systeem-attributie-');

    // Detailweergave standaardsysteem: varianten gebruiken ?-tooltips i.p.v. inline subregels
    const standaardDetailHtml = renderToStaticMarkup(
      <ConventionManagerView
        initieleWeergave="detail"
        geselecteerdJsonSysteemId="nbb-biedermeijer-blauw"
      />
    );
    expect(standaardDetailHtml).toContain('data-testid="info-tooltip-variant-vijfkaart-hoog"');
    expect(standaardDetailHtml).toContain('data-testid="info-tooltip-variant-rkcb"');
    expect(standaardDetailHtml).not.toContain('1SA (15–17 HCP) ook met 5-kaart ♥ of ♠ openen');
    expect(standaardDetailHtml).not.toContain('5♣/5♦ antwoordvolgorde (1430 of 3041)');

    // Detailweergave eigen systeem (hoofdstuk 1): familiekaarten gebruiken ?-tooltips i.p.v. lange uitlegblokken
    const eigenDetailHtml = renderToStaticMarkup(
      <ConventionManagerView
        initieleWeergave="detail"
        geselecteerdJsonSysteemId={gekloond.id}
        initieelDetailTab="1-niveau-antwoorden"
      />
    );
    expect(eigenDetailHtml).toContain('data-testid="info-tooltip-familie-inverted-minors"');
    expect(eigenDetailHtml).toContain('data-testid="info-tooltip-familie-bergen-raises"');

    // InfoTooltip rendert de uitlegtekst wanneer geopend (toegankelijk op hover/klik)
    const openTooltipHtml = renderToStaticMarkup(
      <InfoTooltip
        titel="Inverted Minors"
        tekst="2♣ op 1♣ en 2♦ op 1♦ zijn sterk en forcing."
        testId="info-tooltip-demo"
        initieelOpen={true}
      />
    );
    expect(openTooltipHtml).toContain('role="tooltip"');
    expect(openTooltipHtml).toContain('2♣ op 1♣ en 2♦ op 1♦ zijn sterk en forcing.');
  });

  it('5. verwijdert NZ/OW systeemregels en de rechterbovenhoek-omschrijving uit de PDF-systeemkaart', () => {
    const groen = INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'nbb-biedermeijer-groen')!;

    for (const variant of ['kort', 'uitgebreid'] as const) {
      const pdfHtml = renderToStaticMarkup(
        <SysteemkaartPdfView
          profiel={groen}
          systeemNaamNZ="NBB Biedermeijer Blauw"
          systeemNaamOW="NBB Biedermeijer Groen"
          initieleVariant={variant}
        />
      );
      expect(pdfHtml).not.toContain('Wij (NZ)');
      expect(pdfHtml).not.toContain('Zij (OW)');
      expect(pdfHtml).not.toContain('NBB Biedermeijer Blauw');
      expect(pdfHtml).not.toContain('sm:text-right');
      expect(pdfHtml).not.toContain('1SA-bereik:</strong> 15–17 HCP ·');
    }

    const volledigPrintHtml = renderToStaticMarkup(
      <ConventionManagerView
        initieleWeergave="volledig"
        geselecteerdJsonSysteemId="nbb-biedermeijer-groen"
        toonPrintWeergaveStandaard={true}
      />
    );
    expect(volledigPrintHtml).not.toContain('Paar NZ:');
    expect(volledigPrintHtml).not.toContain('Paar OW:');
  });
});
