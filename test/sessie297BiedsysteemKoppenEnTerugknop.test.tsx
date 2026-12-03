import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import App from '../src/App';
import { INGEBOUWDE_JSON_SYSTEMEN } from '../src/data/bidding';
import {
  setActiefBiedSysteem,
  setActiefJsonSysteem,
  setActiefSysteemIdNZ,
  setActiefSysteemIdOW,
  STANDAARD_BIEDERMEIJER_ROOD,
} from '../src/engine/biddingEngine';
import type { BiedSysteemProfiel } from '../src/engine/biddingSchema';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { UserBiddingSystemStore } from '../src/storage/userBiddingSystemStore';
import { Header } from '../src/ui/Header';
import { AppShell } from '../src/ui/components/AppShell';
import { ConventionManagerView } from '../src/ui/components/ConventionManagerView';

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

describe('Sessie 297 — Biedsysteem-overzicht & detailschermen: koppen, doublures en terugknop', () => {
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
    stelActieveTaalIn('nl');
    setActiefBiedSysteem(STANDAARD_BIEDERMEIJER_ROOD);
    setActiefJsonSysteem('nbb-biedermeijer-groen');
    setActiefSysteemIdNZ('nbb-biedermeijer-groen');
    setActiefSysteemIdOW('nbb-biedermeijer-groen');
  });

  afterEach(() => {
    storageMock.clear();
    stelActieveTaalIn('nl');
    setActiefBiedSysteem(STANDAARD_BIEDERMEIJER_ROOD);
    setActiefJsonSysteem('nbb-biedermeijer-groen');
    setActiefSysteemIdNZ('nbb-biedermeijer-groen');
    setActiefSysteemIdOW('nbb-biedermeijer-groen');
  });

  it('1. lijnt TopTerugBalk uit op dezelfde max-w-5xl breedte en verwijdert de dubbele Biedsystemen-kop boven de tabs', () => {
    const appHtml = renderToStaticMarkup(<App initieleTab="biedsystemen" />);

    expect(appHtml).toContain('data-testid="biedsystemen-pagina-container"');
    expect(appHtml).toMatch(/data-testid="biedsystemen-pagina-container"[^>]*max-w-5xl mx-auto/);
    expect(appHtml).toContain('data-testid="top-terug-balk"');
    expect(appHtml).toContain('data-testid="terug-naar-start-hub-btn"');

    // Geen dubbele <h2>Biedsystemen</h2> kop meer direct boven het tabblad Biedsystemen
    const overviewHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <ConventionManagerView initieleWeergave="overzicht" />
      </I18nProvider>
    );
    expect(overviewHtml).not.toMatch(/<h2[^>]*>Biedsystemen<\/h2>/);
    expect(overviewHtml).toContain('data-testid="biedsysteem-overzicht-tabbalk"');
    expect(overviewHtml).toContain('data-testid="overzicht-tab-systemen"');
    expect(overviewHtml).toContain('data-testid="overzicht-tab-conventies"');
    expect(overviewHtml).toContain('data-testid="overzicht-tab-voorbeeldsystemen"');
    expect(overviewHtml).toContain('data-testid="info-tooltip-overzicht"');

    // Rustige underline-tabstijl (gelijk aan Analysetafel/AnalyseAndComposerView) i.p.v. gevulde groene pill-knoppen
    const systemenTabMatch = overviewHtml.match(
      /<button[^>]*data-testid="overzicht-tab-systemen"[^>]*>/
    );
    expect(systemenTabMatch?.[0]).toContain('border-b-2');
    expect(systemenTabMatch?.[0]).not.toContain('bg-emerald-600');
  });

  it('2. houdt overzichtskaarten rustig zonder gestapelde badge-kaders bij BSC/HOM-vrij, maar behoudt opvallende amber waarschuwing bij BSC/HOM', () => {
    const basis = INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'standaard-vijfkaart-hoog')!;
    const metHom: BiedSysteemProfiel = {
      ...basis,
      id: 'gebruiker-s297-hom',
      naam: 'Test HOM Systeem',
      ingebouwd: false,
      isStandaard: false,
      isReadOnly: false,
      customRules: [
        {
          id: 's297-hom-1h',
          naam: 'Zwakke 1♥ (5-8 HCP)',
          beschrijving: 'Zwakke opening',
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
    store.slaGebruikersSysteemOp(metHom);

    const html = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <ConventionManagerView initieleWeergave="overzicht" />
      </I18nProvider>
    );

    // BSC/HOM-vrij op overzichtskaart is rustige inline-status zonder druk groen kader
    const vrijBadgeMatch = html.match(
      /<span[^>]*data-testid="nbb-bsc-hom-badge-nbb-biedermeijer-groen"[^>]*>/
    );
    expect(vrijBadgeMatch?.[0]).toBeTruthy();
    expect(vrijBadgeMatch?.[0]).not.toContain('border-emerald-300');

    // HOM-waarschuwing behoudt duidelijk amber waarschuwingskader
    const homBadgeMatch = html.match(
      /<span[^>]*data-testid="nbb-bsc-hom-badge-gebruiker-s297-hom"[^>]*>/
    );
    expect(homBadgeMatch?.[0]).toContain('bg-amber-50');
    expect(homBadgeMatch?.[0]).toContain('border-amber-300');

    // Voorbeeldsystemen-tab herhaalt geen grote <h3>Voorbeeldsystemen laden</h3> kop onder het tabblad
    const voorbeeldenHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <ConventionManagerView
          initieleWeergave="overzicht"
          initieleOverzichtTab="voorbeeldsystemen"
        />
      </I18nProvider>
    );
    expect(voorbeeldenHtml).not.toMatch(/<h3[^>]*>Voorbeeldsystemen laden<\/h3>/);
    expect(voorbeeldenHtml).toContain('data-testid="info-tooltip-voorbeeldsystemen"');
  });

  it('3. gebruikt de uniforme MyBridge-terugknop (ChevronLeft) en verwijdert dubbele samenvatting/tooltip in detailweergave van standaardsystemen', () => {
    const html = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <ConventionManagerView
          initieleWeergave="detail"
          geselecteerdJsonSysteemId="nbb-biedermeijer-groen"
        />
      </I18nProvider>
    );

    // Terugknop gebruikt ChevronLeft en exacte TopTerugBalk-stijl
    const terugBtnMatch = html.match(
      /<button[^>]*data-testid="btn-terug-naar-overzicht"[\s\S]*?<\/button>/
    );
    expect(terugBtnMatch?.[0]).toBeTruthy();
    expect(terugBtnMatch?.[0]).toContain('bg-white');
    expect(terugBtnMatch?.[0]).toContain('font-semibold');
    expect(terugBtnMatch?.[0]).toContain('shadow-2xs');
    expect(terugBtnMatch?.[0]).toContain('lucide-chevron-left');
    expect(terugBtnMatch?.[0]).not.toContain('lucide-arrow-left');

    // Geen dubbele ?-tooltip voor dezelfde systeembeschrijving
    expect(html).toContain('data-testid="info-tooltip-detail-systeem"');
    expect(html).not.toContain('data-testid="info-tooltip-vaste-samenvatting"');

    // Geen dubbele SA-bereik/Hoge-kleuren-samenvatting zowel in header als in de 4 kaarten eronder
    const headerMatch = html.match(/<header[\s\S]*?<\/header>/);
    expect(headerMatch?.[0]).toBeTruthy();
    expect(headerMatch?.[0]).not.toContain('5-kaart hoog');
    expect(html).toContain('data-testid="vast-systeem-samenvatting"');
    expect(html).toContain('data-testid="nbb-bsc-hom-status-card"');
  });

  it('4. gebruikt uniforme underline-tabs in detailweergave van eigen systemen en herhaalt tabtitels niet als dubbele h3-kop', () => {
    const gekloond = store.kloneBiedSysteem('nbb-biedermeijer-groen', 'Mijn Rustige Systeem');

    const h1Html = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <ConventionManagerView
          initieleWeergave="detail"
          geselecteerdJsonSysteemId={gekloond.id}
          initieelDetailTab="1-niveau-antwoorden"
        />
      </I18nProvider>
    );

    const tab1Match = h1Html.match(
      /<button[^>]*data-testid="detail-tab-1-niveau-antwoorden"[^>]*>/
    );
    expect(tab1Match?.[0]).toContain('border-b-2');
    expect(tab1Match?.[0]).not.toContain('bg-emerald-600');

    // Geen dubbele <h3>1. ...</h3> direct onder het geselecteerde tabblad 1
    expect(h1Html).not.toMatch(/<h3[^>]*>1\.\s*[^<]+<\/h3>/);
    expect(h1Html).toContain('data-testid="info-tooltip-hoofdstuk-1"');

    // Ook hoofdstuk 6 herhaalt geen <h3>6. Uitkomen & Signaleren</h3> onder het tabblad
    const h6Html = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <ConventionManagerView
          initieleWeergave="detail"
          geselecteerdJsonSysteemId={gekloond.id}
          initieelDetailTab="uitkomen-signaleren"
        />
      </I18nProvider>
    );
    expect(h6Html).not.toMatch(/<h3[^>]*>6\.\s*[^<]+<\/h3>/);
    expect(h6Html).toContain('data-testid="info-tooltip-hoofdstuk-6"');
  });

  it('5. ondersteunt NL, EN en FR zonder dubbele koppen en met gelokaliseerde terugknop', () => {
    const gevallen = [
      { taal: 'nl' as const, terug: 'Terug naar overzicht', tab1: 'Biedsystemen' },
      { taal: 'en' as const, terug: 'Back to overview', tab1: 'Bidding Systems' },
      { taal: 'fr' as const, terug: 'Retour à l&#x27;aperçu', tab1: 'Systèmes d&#x27;enchères' },
    ];

    for (const g of gevallen) {
      stelActieveTaalIn(g.taal);
      const overzicht = renderToStaticMarkup(
        <I18nProvider initieleTaal={g.taal}>
          <ConventionManagerView initieleWeergave="overzicht" />
        </I18nProvider>
      );
      expect(overzicht).toContain(g.tab1);
      expect(overzicht).not.toMatch(new RegExp(`<h2[^>]*>${g.tab1}</h2>`));

      const detail = renderToStaticMarkup(
        <I18nProvider initieleTaal={g.taal}>
          <ConventionManagerView
            initieleWeergave="detail"
            geselecteerdJsonSysteemId="nbb-biedermeijer-groen"
          />
        </I18nProvider>
      );
      expect(detail).toContain(g.terug);
      expect(detail).toContain('lucide-chevron-left');
    }
  });

  it('6. verbergt systeem-pil, wedstrijdregels, Over-knop, Importeer Spel en Nieuwe Deal uit de kop op alle Biedsystemen-schermen (NL/EN/FR, Desktop & Tablet/Mobile)', () => {
    const gevallen = [
      {
        taal: 'nl' as const,
        systeemPrefix: 'Systeem:',
        wedstrijdregels: 'Wedstrijdregels',
        over: 'Over MyBridge &amp; Credits',
        importeer: 'Importeer Spel',
        nieuweDeal: 'Nieuwe Deal',
      },
      {
        taal: 'en' as const,
        systeemPrefix: 'System:',
        wedstrijdregels: 'Competition Rules',
        over: 'About MyBridge &amp; Credits',
        importeer: 'Import Deal',
        nieuweDeal: 'New Deal',
      },
      {
        taal: 'fr' as const,
        systeemPrefix: 'Système:',
        wedstrijdregels: 'Règles de tournoi',
        over: 'À propos de MyBridge &amp; Crédits',
        importeer: 'Importer donne',
        nieuweDeal: 'Nouvelle donne',
      },
    ];

    for (const g of gevallen) {
      stelActieveTaalIn(g.taal);

      const headerHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal={g.taal}>
          <Header
            actieveTab="biedsystemen"
            onTabWissel={() => {}}
            onNieuwSpel={() => {}}
            onOpenPbn={() => {}}
            actiefSysteemNaam="NBB Biedermeijer Groen"
            wedstrijdregels={false}
          />
        </I18nProvider>
      );

      // 4 hoofdpijlers blijven aanwezig
      expect(headerHtml).toContain('data-testid="nav-spelen-btn"');
      expect(headerHtml).toContain('data-testid="nav-analyse-btn"');
      expect(headerHtml).toContain('data-testid="nav-biedsystemen-btn"');
      expect(headerHtml).toContain('data-testid="nav-voorkeuren-btn"');

      // Alle 5 overbodige kop-onderdelen zijn verwijderd
      expect(headerHtml).not.toContain('data-testid="nav-active-system-pill"');
      expect(headerHtml).not.toContain('data-testid="nav-wedstrijdregels-toggle"');
      expect(headerHtml).not.toContain('data-testid="nav-info-over-btn"');
      expect(headerHtml).not.toContain('data-testid="global-import-btn"');
      expect(headerHtml).not.toContain(g.systeemPrefix);
      expect(headerHtml).not.toContain(g.wedstrijdregels);
      expect(headerHtml).not.toContain(g.over);
      expect(headerHtml).not.toContain(g.importeer);
      expect(headerHtml).not.toContain(g.nieuweDeal);

      // Ook op Tablet/Mobile AppShell topbar worden deze knoppen verborgen
      const shellHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal={g.taal}>
          <AppShell
            actieveTab="biedsystemen"
            onTabWissel={() => {}}
            isSpeeltafelActief={false}
            isStartscherm={false}
            onNieuwSpel={() => {}}
            onOpenPbn={() => {}}
          >
            <div>Biedsysteem-inhoud</div>
          </AppShell>
        </I18nProvider>
      );
      const topbar =
        shellHtml.match(/<div[^>]*data-testid="appshell-topbar"[\s\S]*?<\/div>\s*<div/)?.[0] ?? '';
      expect(topbar).toContain('MyBridge');
      expect(topbar).not.toContain(g.over);
      expect(topbar).not.toContain(g.importeer);
      expect(topbar).not.toContain(g.nieuweDeal);
    }

    // Volledige App-render op Biedsystemen heeft geen van de 5 knoppen in Header of AppShell-topbar
    stelActieveTaalIn('nl');
    const appHtml = renderToStaticMarkup(<App initieleTab="biedsystemen" />);
    expect(appHtml).not.toContain('data-testid="nav-active-system-pill"');
    expect(appHtml).not.toContain('data-testid="nav-wedstrijdregels-toggle"');
    expect(appHtml).not.toContain('data-testid="nav-info-over-btn"');
    expect(appHtml).not.toContain('data-testid="global-import-btn"');
    expect(appHtml).not.toContain('Nieuwe Deal');
  });
});
