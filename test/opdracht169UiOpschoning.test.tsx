import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  UserPreferencesStore,
  userPreferencesStore,
  DEFAULT_USER_PREFERENCES,
} from '../src/stores/userPreferencesStore';
import {
  getStoredPreferences,
  savePreferences,
  DEFAULT_PREFERENCES,
} from '../src/utils/playerPreferences';
import {
  maakInMemoryIndexedDB,
  PersistentStorageService,
} from '../src/services/persistentStorage';
import {
  UserBiddingSystemStore,
} from '../src/storage/userBiddingSystemStore';
import { setActiefJsonSysteem } from '../src/engine/biddingEngine';
import { INGEBOUWDE_JSON_SYSTEMEN } from '../src/data/bidding';
import { Header } from '../src/ui/Header';
import { StartHub } from '../src/ui/components/StartHub';
import { PlayerPreferencesModal } from '../src/ui/components/PlayerPreferencesModal';
import { ConventionManagerView } from '../src/ui/components/ConventionManagerView';
import { SysteemkaartPdfView } from '../src/ui/components/convention/SysteemkaartPdfView';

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

describe('Opdracht 169 — Wedstrijdregels, Vaste vs. Gekloonde Systemen & Korte/Lange Systeemkaart PDF', () => {
  let localStorageMock: Storage;
  let store: UserBiddingSystemStore;

  beforeEach(() => {
    localStorageMock = maakMemoryLocalStorage();
    const doel = typeof window !== 'undefined' ? window : globalThis;
    Object.defineProperty(doel, 'localStorage', {
      value: localStorageMock,
      writable: true,
      configurable: true,
    });
    store = new UserBiddingSystemStore(localStorageMock);
    setActiefJsonSysteem('nbb-biedermeijer-groen');
    userPreferencesStore.stelWedstrijdregelsIn(false);
  });

  afterEach(() => {
    localStorageMock.clear();
  });

  describe('1. Wedstrijdregels aan/uit & backwards-compatible migratie vanuit learningMode', () => {
    it('heeft standaard wedstrijdregels = false (oefenmodus) in DEFAULT_PREFERENCES en UserPreferencesStore', () => {
      expect(DEFAULT_PREFERENCES.wedstrijdregels).toBe(false);
      expect(DEFAULT_USER_PREFERENCES.wedstrijdregels).toBe(false);
      expect(userPreferencesStore.isWedstrijdregelsActief()).toBe(false);
    });

    it('migreert een opgeslagen profiel met legacy learningMode automatisch naar wedstrijdregels = !learningMode', async () => {
      // 1a. Via localStorage (getStoredPreferences)
      localStorageMock.setItem(
        'mybridge_player_preferences',
        JSON.stringify({ sorteervolgorde: 'standaard', taal: 'nl', learningMode: false })
      );
      expect(getStoredPreferences().wedstrijdregels).toBe(true);

      localStorageMock.setItem(
        'mybridge_player_preferences',
        JSON.stringify({ sorteervolgorde: 'standaard', taal: 'nl', learningMode: true })
      );
      expect(getStoredPreferences().wedstrijdregels).toBe(false);

      // 1b. Via UserPreferencesStore / IndexedDB & JSON-backup herstel
      const idb = maakInMemoryIndexedDB();
      const storage = new PersistentStorageService({ indexedDB: idb });
      await storage.initialiseer();
      await storage.schrijfItem('mybridge_user_preferences', {
        sorteervolgorde: 'standaard',
        taal: 'nl',
        learningMode: false,
      });

      const prefStore = new UserPreferencesStore(storage, 10);
      await prefStore.initialiseer();
      expect(prefStore.isWedstrijdregelsActief()).toBe(true);
      expect(prefStore.haalVoorkeurenOp().wedstrijdregels).toBe(true);

      const legacyBackup = JSON.stringify({
        versie: 1,
        geexporteerdOp: '2026-11-18T10:00:00.000Z',
        actiefSysteemId: 'nbb-biedermeijer-groen',
        systeemIdNZ: 'nbb-biedermeijer-groen',
        systeemIdOW: 'nbb-biedermeijer-groen',
        voorkeuren: { sorteervolgorde: 'standaard', taal: 'nl', learningMode: true },
        systemen: [],
      });
      await prefStore.herstelVolledigProfielUitJson(legacyBackup, 'samenvoegen');
      expect(prefStore.isWedstrijdregelsActief()).toBe(false);
      expect(prefStore.haalVoorkeurenOp().wedstrijdregels).toBe(false);
    });

    it('toont "Wedstrijdregels: Aan/Uit" in Header, StartHub en PlayerPreferencesModal', () => {
      const headerUit = renderToStaticMarkup(
        <Header actieveTab="spelen" onTabWissel={() => {}} wedstrijdregels={false} />
      );
      expect(headerUit).toContain('data-testid="nav-wedstrijdregels-toggle"');
      expect(headerUit).toContain('Wedstrijdregels: Uit');

      const headerAan = renderToStaticMarkup(
        <Header actieveTab="spelen" onTabWissel={() => {}} wedstrijdregels={true} />
      );
      expect(headerAan).toContain('Wedstrijdregels: Aan');

      userPreferencesStore.stelWedstrijdregelsIn(true);
      const startHubAan = renderToStaticMarkup(
        <StartHub
          onStartVrijSpel={() => {}}
          onOpenToernooien={() => {}}
          onOpenInspectorMetSpel={() => {}}
        />
      );
      expect(startHubAan).toContain('Wedstrijdregels');
      expect(startHubAan).toContain('Aan');

      const modalHtml = renderToStaticMarkup(
        <PlayerPreferencesModal
          preferences={{ ...getStoredPreferences(), wedstrijdregels: true }}
          onSave={() => {}}
          onClose={() => {}}
          initieleTab="sortering"
        />
      );
      expect(modalHtml).toContain('data-testid="wedstrijdregels-option-on"');
      expect(modalHtml).toContain('data-testid="wedstrijdregels-option-off"');
      expect(modalHtml).toContain('Wedstrijdregels');
      savePreferences({ ...getStoredPreferences(), wedstrijdregels: false });
    });
  });

  describe('2. Biedsystemen & Systeemkaarten: Vaste Systemen vs. Gekloonde/Eigen Systemen', () => {
    it('verbergt bij de 3 vaste standaardsystemen de uitgebreide conventieboom en toont uitsluitend een heldere samenvatting, toegestane varianten en de kloonknop', () => {
      for (const standaardId of [
        'nbb-biedermeijer-groen',
        'nbb-biedermeijer-blauw',
        'acol-standaard',
      ]) {
        const html = renderToStaticMarkup(
          <ConventionManagerView
            initieleWeergave="detail"
            geselecteerdJsonSysteemId={standaardId}
          />
        );

        expect(html).toContain('data-testid="vast-systeem-samenvatting"');
        expect(html).toContain('data-testid="vaste-systeem-varianten"');
        expect(html).toContain('data-testid="btn-kloon-om-aan-te-passen"');
        expect(html).toContain('Kloon dit systeem om alle keuzes aan te passen');

        // De uitgebreide boom met tabbladen en tientallen vergrendelde conventie-toggles is verborgen
        expect(html).not.toContain('data-testid="detail-tab-1-niveau-antwoorden"');
        expect(html).not.toContain('data-testid="detail-tab-editor"');
        expect(html).not.toContain('data-testid="json-familie-toggle-stayman-klassiek"');
        expect(html).not.toContain('data-testid="json-familie-toggle-multi-landy"');

        if (standaardId !== 'acol-standaard') {
          expect(html).toContain(
            'data-testid="json-familie-optie-opening-1sa-15-17-vijfKaartHoog"'
          );
          expect(html).toContain('1SA openen met 5-kaart hoog');
        }
      }
    });

    it('klapt na klonen én bij geïmporteerde eigen systemen (zoals Bridge TV) alle hoofdstukken, toggles, parameters en customRules volledig open', () => {
      const gekloond = store.kloneBiedSysteem('nbb-biedermeijer-groen', 'Mijn Eigen Groen');
      const htmlGekloond = renderToStaticMarkup(
        <ConventionManagerView
          initieleWeergave="detail"
          geselecteerdJsonSysteemId={gekloond.id}
          initieelDetailTab="1-niveau-antwoorden"
        />
      );
      expect(htmlGekloond).not.toContain('data-testid="vast-systeem-samenvatting"');
      expect(htmlGekloond).toContain('data-testid="detail-tab-1-niveau-antwoorden"');
      expect(htmlGekloond).toContain('data-testid="detail-tab-editor"');
      expect(htmlGekloond).toContain('data-testid="json-familie-toggle-opening-1-vijfkaart-hoog"');

      // Ook bij geïmporteerd systeem Bridge TV v1.12 volledig bewerkbaar
      const btvPad = path.resolve(process.cwd(), 'examples/bridge-tv/bridge-tv.json');
      const btvRaw = fs.readFileSync(btvPad, 'utf-8');
      const btv = store.importeerSysteemUitJson(btvRaw);

      const htmlBtv = renderToStaticMarkup(
        <ConventionManagerView
          initieleWeergave="detail"
          geselecteerdJsonSysteemId={btv.id}
          initieelDetailTab="editor"
        />
      );
      expect(htmlBtv).not.toContain('data-testid="vast-systeem-samenvatting"');
      expect(htmlBtv).toContain('data-testid="detail-tab-editor"');
      expect(htmlBtv).toContain('data-testid="custom-regel-formulier"');
    });
  });

  describe('3. Systeemkaart PDF-Export: Korte Versie & Uitgebreide Versie', () => {
    it('biedt op systeemoverzicht (via ⋮-menu) en detailscherm aparte knoppen voor Korte systeemkaart (PDF) en Uitgebreide systeemkaart (PDF)', () => {
      const overviewHtml = renderToStaticMarkup(
        <ConventionManagerView
          initieleWeergave="overzicht"
          initieelOpenActiesMenuId="nbb-biedermeijer-groen"
        />
      );
      expect(overviewHtml).toContain('data-testid="btn-pdf-kort-nbb-biedermeijer-groen"');
      expect(overviewHtml).toContain('Korte systeemkaart (PDF)');
      expect(overviewHtml).toContain('data-testid="btn-pdf-systeem-nbb-biedermeijer-groen"');
      expect(overviewHtml).toContain('Uitgebreide systeemkaart (PDF)');

      const detailHtml = renderToStaticMarkup(
        <ConventionManagerView
          initieleWeergave="detail"
          geselecteerdJsonSysteemId="nbb-biedermeijer-groen"
        />
      );
      expect(detailHtml).toContain('data-testid="btn-pdf-kort-detail"');
      expect(detailHtml).toContain('data-testid="btn-print-systeemkaart"');
    });

    it('rendert in SysteemkaartPdfView een compacte korte versie (hoofdkopjes zonder regeldetail) en een volledige uitgebreide versie', () => {
      const blauw = INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === 'nbb-biedermeijer-blauw')!;

      const kortHtml = renderToStaticMarkup(
        <SysteemkaartPdfView
          profiel={blauw}
          systeemNaamNZ="NBB Biedermeijer Blauw"
          systeemNaamOW="NBB Biedermeijer Groen"
          initieleVariant="kort"
        />
      );
      expect(kortHtml).toContain('data-testid="select-pdf-variant"');
      expect(kortHtml).toContain('<option value="kort"');
      expect(kortHtml).toContain('<option value="uitgebreid"');
      expect(kortHtml).toContain('data-testid="systeemkaart-pdf-kort"');
      expect(kortHtml).not.toContain('data-testid="systeemkaart-pdf-uitgebreid"');
      expect(kortHtml).toContain('NBB Biedermeijer Blauw');
      expect(kortHtml).toContain('15–17 HCP');
      expect(kortHtml).toContain('Uitkomen &amp; Signaleren');
      // Korte versie toont geen gedetailleerde losse biedregels zoals RKCB 5♣ antwoordregel
      expect(kortHtml).not.toContain('antw-1sa-3sa-manche');

      const langHtml = renderToStaticMarkup(
        <SysteemkaartPdfView
          profiel={blauw}
          systeemNaamNZ="NBB Biedermeijer Blauw"
          systeemNaamOW="NBB Biedermeijer Groen"
          initieleVariant="uitgebreid"
        />
      );
      expect(langHtml).toContain('data-testid="systeemkaart-pdf-uitgebreid"');
      expect(langHtml).not.toContain('data-testid="systeemkaart-pdf-kort"');
      expect(langHtml).toContain('data-testid="pdf-hoofdstuk-1"');
      expect(langHtml).toContain('data-testid="pdf-hoofdstuk-6"');
      expect(langHtml).toContain('RKCB');
    });

    it('houdt de overzichtskaart van standaard biedsystemen compact met éénregelige samenvatting, maximaal 2 primaire acties en gebundeld ⋮-menu', () => {
      const overviewHtml = renderToStaticMarkup(
        <ConventionManagerView
          initieleWeergave="overzicht"
          initieelOpenActiesMenuId="nbb-biedermeijer-groen"
        />
      );

      const kaartMatch = overviewHtml.match(
        /<article[^>]*data-testid="systeem-overzicht-kaart-nbb-biedermeijer-groen"[\s\S]*?<\/article>/
      )?.[0];
      expect(kaartMatch).toBeTruthy();

      expect(kaartMatch).toContain('data-testid="systeem-kaart-kop-nbb-biedermeijer-groen"');
      expect(kaartMatch).toContain('data-testid="systeem-kaart-samenvatting-nbb-biedermeijer-groen"');
      expect(kaartMatch).toContain('data-testid="systeem-acties-menu-nbb-biedermeijer-groen"');

      // In de bovenste koprij staan uitsluitend de primaire acties naast de tekstkolom (secundaire acties zitten in het ⋮-menu)
      const kopBlok = kaartMatch!.match(
        /<div[^>]*data-testid="systeem-kaart-kop-nbb-biedermeijer-groen"[\s\S]*?(?=data-testid="systeem-acties-menu-nbb-biedermeijer-groen")/
      )?.[0];
      expect(kopBlok).toBeTruthy();
      expect(kopBlok).toContain('flex-1');
      expect(kopBlok).toContain('badge-actief-nz-nbb-biedermeijer-groen');
      expect(kopBlok).toContain('btn-open-systeem-nbb-biedermeijer-groen');
      expect(kopBlok).toContain('btn-meer-acties-nbb-biedermeijer-groen');
      expect(kopBlok).not.toContain('btn-pdf-kort-nbb-biedermeijer-groen');
      expect(kopBlok).not.toContain('btn-exporteer-systeem-nbb-biedermeijer-groen');
    });
  });
});
