import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { ConventionManagerView } from '../src/ui/components/ConventionManagerView';
import { UserBiddingSystemStore } from '../src/storage/userBiddingSystemStore';
import {
  setActiefBiedSysteem,
  setActiefJsonSysteem,
  setActiefSysteemIdNZ,
  setActiefSysteemIdOW,
  STANDAARD_BIEDERMEIJER_ROOD,
} from '../src/engine/biddingEngine';
import {
  haalConventieBibliotheekItems,
  formatteerBiedRegelVoorBibliotheek,
} from '../src/engine/conventieBibliotheekHelpers';
import { ALLE_BASIS_REGELS } from '../src/data/bidding';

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

describe('Sessie 204 — Rustiger Biedsystemen-overzicht + 3e Tabblad Conventies', () => {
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

  it('1. maakt systeemkaarten op Tab 1 compacter met éénregelige samenvatting, Actief (NZ) / Kies & Speel + Openen en ⋮-actiemenu', () => {
    const gekloond = store.kloneBiedSysteem('nbb-biedermeijer-groen', 'Mijn Club Compact');

    const overviewHtml = renderToStaticMarkup(
      <ConventionManagerView initieleWeergave="overzicht" />
    );

    // Compacte éénregelige samenvatting i.p.v. 4-koloms tabel en herhaalde knoppenbalk
    expect(overviewHtml).toContain(
      'data-testid="systeem-kaart-samenvatting-nbb-biedermeijer-groen"'
    );
    expect(overviewHtml).not.toContain('data-testid="systeem-kaart-actiebalk-');

    // Actieve systeem voor NZ toont statusbadge Actief (NZ) i.p.v. Kies & Speel; andere systemen tonen Kies & Speel
    expect(overviewHtml).toContain('data-testid="badge-actief-nz-nbb-biedermeijer-groen"');
    expect(overviewHtml).toContain('Actief (NZ)');
    expect(overviewHtml).not.toContain('data-testid="btn-kies-en-speel-nbb-biedermeijer-groen"');
    expect(overviewHtml).toContain('data-testid="btn-kies-en-speel-nbb-biedermeijer-blauw"');
    expect(overviewHtml).toContain('data-testid="btn-open-systeem-nbb-biedermeijer-groen"');

    // ⋮-knop aanwezig op elke kaart, maar dropdown is standaard gesloten
    expect(overviewHtml).toContain('data-testid="btn-meer-acties-nbb-biedermeijer-groen"');
    expect(overviewHtml).toContain(`data-testid="btn-meer-acties-${gekloond.id}"`);
    expect(overviewHtml).not.toContain('data-testid="btn-pdf-kort-nbb-biedermeijer-groen"');
    expect(overviewHtml).not.toContain('data-testid="btn-exporteer-systeem-nbb-biedermeijer-groen"');

    // Geopend ⋮-menu voor standaardsysteem bevat PDF/Kloon/Exporteer, maar geen Hernoem/Verwijder
    const openStandaardMenuHtml = renderToStaticMarkup(
      <ConventionManagerView
        initieleWeergave="overzicht"
        initieelOpenActiesMenuId="nbb-biedermeijer-groen"
      />
    );
    expect(openStandaardMenuHtml).toContain(
      'data-testid="systeem-acties-menu-nbb-biedermeijer-groen"'
    );
    expect(openStandaardMenuHtml).toContain('data-testid="btn-pdf-kort-nbb-biedermeijer-groen"');
    expect(openStandaardMenuHtml).toContain('data-testid="btn-pdf-systeem-nbb-biedermeijer-groen"');
    expect(openStandaardMenuHtml).toContain('data-testid="btn-kloon-systeem-nbb-biedermeijer-groen"');
    expect(openStandaardMenuHtml).toContain(
      'data-testid="btn-exporteer-systeem-nbb-biedermeijer-groen"'
    );
    expect(openStandaardMenuHtml).not.toContain(
      'data-testid="btn-hernoem-systeem-nbb-biedermeijer-groen"'
    );
    expect(openStandaardMenuHtml).not.toContain(
      'data-testid="btn-verwijder-systeem-nbb-biedermeijer-groen"'
    );

    // Geopend ⋮-menu voor eigen systeem bevat ook Hernoem en Verwijder
    const openEigenMenuHtml = renderToStaticMarkup(
      <ConventionManagerView
        initieleWeergave="overzicht"
        initieelOpenActiesMenuId={gekloond.id}
      />
    );
    expect(openEigenMenuHtml).toContain(`data-testid="btn-hernoem-systeem-${gekloond.id}"`);
    expect(openEigenMenuHtml).toContain(`data-testid="btn-verwijder-systeem-${gekloond.id}"`);
  });

  it('2. toont 3 pill-tabs in de juiste volgorde: Biedsystemen, Conventies, Voorbeeldsystemen', () => {
    const html = renderToStaticMarkup(
      <ConventionManagerView initieleWeergave="overzicht" />
    );

    const posSystemen = html.indexOf('data-testid="overzicht-tab-systemen"');
    const posConventies = html.indexOf('data-testid="overzicht-tab-conventies"');
    const posVoorbeelden = html.indexOf('data-testid="overzicht-tab-voorbeeldsystemen"');

    expect(posSystemen).toBeGreaterThan(-1);
    expect(posConventies).toBeGreaterThan(posSystemen);
    expect(posVoorbeelden).toBeGreaterThan(posConventies);
  });

  it('3. rendert Tab Conventies met master-detail bibliotheek, zoek/categoriefilter, systeem-pills en leesbare biedregels + ruwe JSON toggle', () => {
    const htmlStayman = renderToStaticMarkup(
      <ConventionManagerView
        initieleWeergave="overzicht"
        initieleOverzichtTab="conventies"
        initieleConventieId="stayman-klassiek"
      />
    );

    expect(htmlStayman).toContain('data-testid="sectie-conventies-bibliotheek"');
    expect(htmlStayman).toContain('data-testid="conventie-zoek-input"');
    expect(htmlStayman).toContain('data-testid="conventie-categorie-filter"');
    expect(htmlStayman).toContain('data-testid="conventie-bibliotheek-lijst"');
    expect(htmlStayman).toContain('data-testid="conventie-detail-paneel"');

    // Systeem-pills zichtbaar in conventielijst
    expect(htmlStayman).toContain('NBB Standaard');
    expect(htmlStayman).toContain('Bridge TV');

    // Geselecteerde conventie toont uitleg, geformatteerde biedregels en inklapbare JSON-knop (standaard dicht)
    const tekstStayman = htmlStayman.replace(/<[^>]+>/g, '');
    expect(tekstStayman).toContain('Klassiek Stayman 2♣ na 1SA');
    expect(htmlStayman).toContain('data-testid="conventie-regels-tabel"');
    expect(htmlStayman).toContain('data-testid="btn-toggle-conventie-ruwe-json"');
    expect(htmlStayman).toContain('Bekijk ruwe JSON-regels');
    expect(htmlStayman).not.toContain('data-testid="conventie-ruwe-json"');

    // Selecteren van andere conventie toont direct diens Nederlandse uitleg en biedregels
    const htmlMuiderberg = renderToStaticMarkup(
      <ConventionManagerView
        initieleWeergave="overzicht"
        initieleOverzichtTab="conventies"
        initieleConventieId="muiderberg"
        initieelConventieJsonOpen={true}
      />
    );
    const tekstMuiderberg = htmlMuiderberg.replace(/<[^>]+>/g, '');
    expect(tekstMuiderberg).toContain('Muiderberg Conventie (2♥ / 2♠)');
    expect(tekstMuiderberg).toContain('2SA');
    expect(htmlMuiderberg).toContain('data-testid="conventie-ruwe-json"');
  });

  it('4. formatteert biedverlopen en condities in conventieBibliotheekHelpers leesbaar zonder ruwe regex-ruis', () => {
    const items = haalConventieBibliotheekItems('nl');
    expect(items.length).toBeGreaterThanOrEqual(35);

    const stayman = items.find((i) => i.familie.id === 'stayman-klassiek');
    expect(stayman).toBeDefined();
    expect(stayman!.actieveSysteemBadges).toContain('NBB Standaard');
    expect(stayman!.actieveSysteemBadges).toContain('Bridge TV');

    const xySa = items.find((i) => i.familie.id === 'xy-sa');
    expect(xySa).toBeDefined();
    expect(xySa!.actieveSysteemBadges).toContain('Bridge TV');

    const staymanRegel = ALLE_BASIS_REGELS.find((r) => r.id === 'stayman-2c')!;
    const geformatteerd = formatteerBiedRegelVoorBibliotheek(staymanRegel, 'nl');
    expect(geformatteerd.bodLabel).toBe('2♣');
    expect(geformatteerd.situatie).toContain('1SA');
    expect(geformatteerd.situatie).not.toContain('^(PAS-)*');
    expect(geformatteerd.voorwaarden).toContain('8+ HCP');
  });
});
