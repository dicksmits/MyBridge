import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { Kleur, Rang, type Card, type Deal } from '../src/types/cards';
import { BodType, Kleur as BiedKleur, type Bid } from '../src/types/bidding';
import { GameTable } from '../src/ui/components/GameTable';
import { PlayTable } from '../src/ui/components/PlayTable';
import { HandView } from '../src/ui/HandView';
import { BoardTable } from '../src/ui/BoardTable';
import { App } from '../src/App';
import {
  berekenIdealeKaartBreedte,
  berekenResponsiveSpeeltafelLayout,
  SESSIE_227_MOBIELE_VIEWPORTS,
  valideerViewportGeometrie,
  VERPLICHTE_TEST_VIEWPORTS,
} from '../src/ui/responsiveLayout';
import {
  bouwtHashVoorSnapshot,
  duwBrowserHistorie,
  isGeldigeNavigatieSnapshot,
  maakNavigatieSnapshot,
  parseSnapshotUitHash,
  vervangBrowserHistorie,
  zijnNavigatieSnapshotsGelijk,
  type NavigatieSnapshot,
} from '../src/utils/navigationHistory';

function maakHandVoorKleur(kleur: Kleur): Card[] {
  const rangen = [
    Rang.Aas,
    Rang.Heer,
    Rang.Vrouw,
    Rang.Boer,
    Rang.Tien,
    Rang.Negen,
    Rang.Acht,
    Rang.Zeven,
    Rang.Zes,
    Rang.Vijf,
    Rang.Vier,
    Rang.Drie,
    Rang.Twee,
  ];
  return rangen.map((rang) => ({ kleur, rang }));
}

function maakTestHanden(): {
  Noord: Card[];
  Oost: Card[];
  Zuid: Card[];
  West: Card[];
} {
  return {
    Noord: maakHandVoorKleur(Kleur.Schoppen),
    Oost: maakHandVoorKleur(Kleur.Harten),
    Zuid: maakHandVoorKleur(Kleur.Ruiten),
    West: maakHandVoorKleur(Kleur.Klaveren),
  };
}

function maakTestDeal(): Deal {
  const handen = maakTestHanden();
  return {
    north: handen.Noord,
    east: handen.Oost,
    south: handen.Zuid,
    west: handen.West,
  };
}

const VOLTOOIDE_BIEDINGEN: Bid[] = [
  { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'south' },
  { type: BodType.Pas, speler: 'west' },
  { type: BodType.Bod, niveau: 4, kleur: BiedKleur.Harten, speler: 'north' },
  { type: BodType.Pas, speler: 'east' },
  { type: BodType.Pas, speler: 'south' },
  { type: BodType.Pas, speler: 'west' },
];

describe('Sessie 239 — Speeltafel Ruimte, Grote Kaarten, Analysetafel & Browser-navigatie', () => {
  afterEach(() => {
    stelActieveTaalIn('nl');
    vi.restoreAllMocks();
  });

  describe('1. Browser-navigatie (History API — Web, iPad Safari, Electron/Tauri)', () => {
    it('maakt, vergelijkt en valideert navigatie-snapshots en rondt URL-hashes foutloos af', () => {
      const snapHub = maakNavigatieSnapshot({
        actieveTab: 'spelen',
        speelModus: 'hub',
        analyseSubTab: 'kaartentafel',
        toernooiSubTab: 'training',
        bordActief: null,
      });
      const snapTafel = maakNavigatieSnapshot({
        actieveTab: 'spelen',
        speelModus: 'tafel',
        analyseSubTab: 'kaartentafel',
        toernooiSubTab: 'training',
        bordActief: 'vrij',
      });
      const snapAnalyse = maakNavigatieSnapshot({
        actieveTab: 'analyse',
        speelModus: 'hub',
        analyseSubTab: 'geschiedenis',
        toernooiSubTab: 'training',
        bordActief: null,
      });
      const snapClub = maakNavigatieSnapshot({
        actieveTab: 'spelen',
        speelModus: 'toernooi',
        analyseSubTab: 'kaartentafel',
        toernooiSubTab: 'clubcompetitie',
        bordActief: null,
      });

      expect(isGeldigeNavigatieSnapshot(snapHub)).toBe(true);
      expect(isGeldigeNavigatieSnapshot({ onbekend: true })).toBe(false);
      expect(zijnNavigatieSnapshotsGelijk(snapHub, { ...snapHub })).toBe(true);
      expect(zijnNavigatieSnapshotsGelijk(snapHub, snapTafel)).toBe(false);

      expect(bouwtHashVoorSnapshot(snapHub)).toBe('#spelen');
      expect(bouwtHashVoorSnapshot(snapTafel)).toBe('#spelen/tafel');
      expect(bouwtHashVoorSnapshot(snapAnalyse)).toBe('#analyse/geschiedenis');
      expect(bouwtHashVoorSnapshot(snapClub)).toBe('#spelen/toernooi/clubcompetitie');

      expect(parseSnapshotUitHash('#spelen/tafel')?.speelModus).toBe('tafel');
      expect(parseSnapshotUitHash('#analyse/geschiedenis')?.analyseSubTab).toBe('geschiedenis');
      expect(parseSnapshotUitHash('#spelen/toernooi/clubcompetitie')?.toernooiSubTab).toBe(
        'clubcompetitie'
      );
      expect(parseSnapshotUitHash('#biedsystemen')?.actieveTab).toBe('biedsystemen');
      expect(parseSnapshotUitHash('#voorkeuren')?.actieveTab).toBe('voorkeuren');
      expect(parseSnapshotUitHash('#over')?.actieveTab).toBe('over');
    });

    it('duwt geen dubbele historie-items en werkt veilig onder file:// of falende pushState', () => {
      const states: NavigatieSnapshot[] = [];
      const urls: Array<string | URL | null | undefined> = [];
      let currentState: unknown = null;

      const mockHistory = {
        get state() {
          return currentState;
        },
        pushState(data: NavigatieSnapshot, _title: string, url?: string | URL | null) {
          currentState = data;
          states.push(data);
          urls.push(url);
        },
        replaceState(data: NavigatieSnapshot, _title: string, url?: string | URL | null) {
          currentState = data;
          states[Math.max(0, states.length - 1)] = data;
          urls[Math.max(0, urls.length - 1)] = url;
        },
      };

      const snap1 = maakNavigatieSnapshot({
        actieveTab: 'spelen',
        speelModus: 'hub',
        analyseSubTab: 'kaartentafel',
        toernooiSubTab: 'training',
        bordActief: null,
      });
      const snap2 = maakNavigatieSnapshot({
        actieveTab: 'analyse',
        speelModus: 'hub',
        analyseSubTab: 'kaartentafel',
        toernooiSubTab: 'training',
        bordActief: null,
      });

      vervangBrowserHistorie(snap1, mockHistory, { protocol: 'https:' });
      expect(states).toHaveLength(1);
      expect(urls[0]).toBe('#spelen');

      // Zelfde snapshot opnieuw duwen mag geen extra history entry toevoegen
      duwBrowserHistorie(snap1, mockHistory, { protocol: 'https:' });
      expect(states).toHaveLength(1);

      duwBrowserHistorie(snap2, mockHistory, { protocol: 'https:' });
      expect(states).toHaveLength(2);
      expect(urls[1]).toBe('#analyse/kaartentafel');

      // Onder file:// (Electron/Tauri) wordt geen hash-URL meegegeven die security errors kan veroorzaken
      const fileUrls: Array<string | URL | null | undefined> = [];
      const fileHistory = {
        state: null as unknown,
        pushState(_data: NavigatieSnapshot, _title: string, url?: string | URL | null) {
          fileUrls.push(url);
        },
        replaceState() {},
      };
      duwBrowserHistorie(snap2, fileHistory, { protocol: 'file:' });
      expect(fileUrls[0]).toBeUndefined();

      // Fout in history.pushState mag nooit crashen
      const brokenHistory = {
        state: null,
        pushState() {
          throw new Error('SecurityError');
        },
        replaceState() {
          throw new Error('SecurityError');
        },
      };
      expect(() =>
        duwBrowserHistorie(snap2, brokenHistory, { protocol: 'https:' })
      ).not.toThrow();
    });
  });

  describe('2. Speeltafel — 1 slanke werkbalk, geïntegreerde hoek-slagen & compacte transparante slag-arena (NL/EN/FR)', () => {
    it.each([
      {
        taal: 'nl' as const,
        verwachtHoekBadge: 'NZ: 4 | OW: 2',
        verbodenKop: 'Actieve slag',
        verwachtTerug: 'Terug',
      },
      {
        taal: 'en' as const,
        verwachtHoekBadge: 'NS: 4 | EW: 2',
        verbodenKop: 'Current trick',
        verwachtTerug: 'Back',
      },
      {
        taal: 'fr' as const,
        verwachtHoekBadge: 'NS: 4 | EO: 2',
        verbodenKop: 'Levée en cours',
        verwachtTerug: 'Retour',
      },
    ])(
      'toont op Desktop ($taal) slechts 1 compacte werkbalk, geen dubbele Wedstrijdregels-knop, geïntegreerde slagentelling en transparant slag-kruis',
      ({ taal, verwachtHoekBadge, verbodenKop, verwachtTerug }) => {
        stelActieveTaalIn(taal);
        const handen = maakTestHanden();

        const html = renderToStaticMarkup(
          <I18nProvider initieleTaal={taal}>
            <GameTable
              initialHanden={handen}
              initialBiedingen={VOLTOOIDE_BIEDINGEN}
              gever="Zuid"
              mensPositie="Zuid"
              autoStartVeiling={false}
              initialBiedingBevestigd={true}
              initialSlagenStand={{ nz: 4, ow: 2 }}
              viewportOverride={{ width: 1440, height: 900 }}
            />
          </I18nProvider>
        );

        // Eén enkele compacte werkbalk boven het groene laken
        const topbarMatches = html.match(/data-testid="speeltafel-compact-topbar"/g) ?? [];
        expect(topbarMatches).toHaveLength(1);
        expect(html).toContain('data-testid="speeltafel-terug-btn"');
        expect(html).toContain(verwachtTerug);
        expect(html).toContain('data-testid="claim-btn"');

        // Geen dubbele Wedstrijdregels-knop zichtbaar in de GameTable-werkbalk (zit in Header + tandwiel-drawer)
        const zichtbareWerkbalk = html
          .split('data-testid="speeltafel-compact-topbar"')[1]
          .split('data-testid="speeltafel-tandwiel-menu"')[0];
        expect(zichtbareWerkbalk).not.toContain('data-testid="toggle-wedstrijdregels-btn"');

        // Geen losse zwarte WBF-slagenbalk of losse witte PlayTable-balk meer boven het laken
        expect(html).not.toContain('data-testid="wbf-art-65-slagen"');
        expect(html).not.toContain('data-testid="open-biedverloop-hud-btn"');

        // Geïntegreerde slagentelling in de hoek van het groene laken
        expect(html).toContain('data-testid="laken-hoek-slagen-badge"');
        expect(html).toContain(verwachtHoekBadge);

        // Compacte transparante slag-arena zonder grote donkere box, ACTIEVE SLAG-kop, 0/4-cirkel of Uitkomst-voettekst
        const slagBoxDeel = html
          .split('data-testid="centrale-slag-box"')[1]
          .split('data-seat-positie="rechts"')[0];
        expect(slagBoxDeel).toContain('bg-transparent');
        expect(slagBoxDeel).not.toContain('h-[320px]');
        expect(slagBoxDeel).not.toContain(verbodenKop);
        expect(slagBoxDeel).not.toContain('0/4');
        expect(slagBoxDeel).not.toContain('Uitkomst door');
        expect(slagBoxDeel).not.toContain('Opening lead by');
        expect(slagBoxDeel).not.toContain('Entame par');
      }
    );

    it('laat Desktop App in speeltafel-modus zonder extra TopTerugBalk erboven zien', () => {
      const appHubHtml = renderToStaticMarkup(<App />);
      expect(appHubHtml).toContain('data-testid="appshell-container"');

      const appTafelHtml = renderToStaticMarkup(
        <App initieleTab="spelen" initieleSpeelModus="tafel" />
      );
      expect(appTafelHtml).toContain('data-testid="speeltafel-compact-topbar"');
      expect(appTafelHtml).not.toContain('data-testid="top-terug-balk"');
    });

    it('toont bij 4 gespeelde kaarten op PlayTable nog steeds slagwinnaar en volgende-slag actieknop', () => {
      const handen = maakTestHanden();
      const html = renderToStaticMarkup(
        <PlayTable
          renderedInsideGameTable={true}
          huidigeSlag={[
            { speler: 'West', kaart: { kleur: Kleur.Harten, rang: Rang.Twee } },
            { speler: 'Noord', kaart: { kleur: Kleur.Harten, rang: Rang.Drie } },
            { speler: 'Oost', kaart: { kleur: Kleur.Harten, rang: Rang.Aas } },
            { speler: 'Zuid', kaart: { kleur: Kleur.Harten, rang: Rang.Vier } },
          ]}
          handSpeler={handen.Zuid}
          aanDeBeurt="Oost"
          onSpeelKaart={() => {}}
          troef={Kleur.Schoppen}
          alleHanden={handen}
          slagenStand={{ nz: 0, ow: 1 }}
          contract="4♥"
          leider="Zuid"
          dummy="Noord"
          isDummyOpen={true}
          onVolgendeSlag={() => {}}
          onClaimClick={() => {}}
          isMobielOfTablet={false}
        />
      );

      expect(html).toContain('data-testid="windroos-slag"');
      expect(html).toContain('data-slag-winnaar="true"');
      expect(html).toContain('data-testid="volgende-slag-btn"');
      expect(html).not.toContain('data-testid="wbf-art-65-slagen"');
    });
  });

  describe('3. Aanzienlijk grotere kaarten op de Speeltafel (Desktop, iPad L&P, Smartphone)', () => {
    it('vergroot kaartafmetingen op Desktop, Tablet en Smartphone met geldige 100dvh viewport-geometrie', () => {
      const desktopLayout = berekenResponsiveSpeeltafelLayout(1440, 900, 'playing');
      expect(desktopLayout.cardDimensions.widthPx).toBeGreaterThanOrEqual(62);
      expect(desktopLayout.cardDimensions.heightPx).toBeGreaterThanOrEqual(88);

      const desktopValidatie = valideerViewportGeometrie(desktopLayout);
      expect(desktopValidatie.geenVerticaleScroll).toBe(true);
      expect(desktopValidatie.binnenViewport).toBe(true);
      expect(desktopValidatie.geenOverlap).toBe(true);

      expect(berekenIdealeKaartBreedte(768, false, 1024)).toBeGreaterThanOrEqual(66);
      expect(berekenIdealeKaartBreedte(1024, false, 768)).toBeGreaterThanOrEqual(64);
      expect(berekenIdealeKaartBreedte(390, false, 844)).toBeGreaterThanOrEqual(50);
      expect(berekenIdealeKaartBreedte(844, true, 390)).toBeGreaterThanOrEqual(36);

      for (const vp of [...VERPLICHTE_TEST_VIEWPORTS, ...SESSIE_227_MOBIELE_VIEWPORTS]) {
        for (const fase of ['bidding', 'playing'] as const) {
          const layout = berekenResponsiveSpeeltafelLayout(vp.width, vp.height, fase);
          const validatie = valideerViewportGeometrie(layout);
          expect(
            validatie.geenVerticaleScroll,
            `${vp.naam} (${fase}): ${validatie.fouten.join('; ')}`
          ).toBe(true);
          expect(validatie.binnenViewport, `${vp.naam} (${fase})`).toBe(true);
          expect(validatie.geenOverlap, `${vp.naam} (${fase})`).toBe(true);
        }
      }
    });

    it('rendert merkbaar grotere kaarten in PlayTable en GameTable (Desktop bieden & spelen)', () => {
      const handen = maakTestHanden();

      const biedHtml = renderToStaticMarkup(
        <GameTable
          initialHanden={handen}
          initialBiedingen={[]}
          gever="Zuid"
          autoStartVeiling={false}
          viewportOverride={{ width: 1440, height: 900 }}
        />
      );
      const biedBlok = biedHtml.split('data-testid="zuid-biedhand-vergroot"')[1];
      expect(biedBlok).toContain('width:73px;height:114px');

      const speelHtml = renderToStaticMarkup(
        <GameTable
          initialHanden={handen}
          initialBiedingen={VOLTOOIDE_BIEDINGEN}
          gever="Zuid"
          autoStartVeiling={false}
          initialBiedingBevestigd={true}
          viewportOverride={{ width: 1440, height: 900 }}
        />
      );
      const zuidSpeelBlok = speelHtml.split('data-testid="zuid-seat-hand"')[1];
      expect(zuidSpeelBlok).toContain('width:82px;height:128px');
      expect(zuidSpeelBlok).not.toContain('w-10 h-14');

      // Trick cards in PlayTable hebben op Desktop exact dezelfde ruime kaartmaat als de hand (82x128)
      const slagHtml = renderToStaticMarkup(
        <PlayTable
          renderedInsideGameTable={true}
          huidigeSlag={[{ speler: 'Zuid', kaart: { kleur: Kleur.Ruiten, rang: Rang.Aas } }]}
          handSpeler={handen.Zuid}
          aanDeBeurt="West"
          onSpeelKaart={() => {}}
          alleHanden={handen}
          isMobielOfTablet={false}
        />
      );
      const windroosBlok = slagHtml
        .split('data-testid="windroos-slag"')[1]
        .split('data-seat-positie="rechts"')[0];
      expect(windroosBlok).toContain('width:82px;height:128px');
    });
  });

  describe('4. Analysetafel (Kaartentafel) — Grotere kaarten & compacte tabs onder 1280px (NL/EN/FR)', () => {
    it('rendert grotere kaarten in HandView en BoardTable slag-arena', () => {
      const handen = maakTestHanden();
      const handHtml = renderToStaticMarkup(
        <HandView hand={handen.Zuid} windrichting="Zuid" opEenRij={true} />
      );
      expect(handHtml).toContain('w-[37px] h-[58px]');
      expect(handHtml).toContain('sm:w-[55px] sm:h-[86px]');
      expect(handHtml).not.toContain('w-9 h-13');

      const boardHtml = renderToStaticMarkup(<BoardTable initialDeal={maakTestDeal()} />);
      const arenaDeel = boardHtml
        .split('data-testid="actieve-slag-arena"')[1]
        .split('data-testid="kaartentafel-hand-east"')[0];
      expect(arenaDeel).toContain('w-10 h-14');
      expect(arenaDeel).not.toContain('w-7 h-10');
    });

    it.each([
      {
        taal: 'nl' as const,
        tabs: ['Bieden', 'Slagen', 'Uitleg &amp; DD'],
      },
      {
        taal: 'en' as const,
        tabs: ['Bidding', 'Tricks', 'Notes &amp; DD'],
      },
      {
        taal: 'fr' as const,
        tabs: ['Enchères', 'Levées', 'Explications &amp; DD'],
      },
    ])(
      'rendert verenigde AnalyseSidebar-tabs ($taal) met DDS-sectie & responsive grid zonder dubbele mobiele tabstrook',
      ({ taal, tabs }) => {
        stelActieveTaalIn(taal);
        const boardHtml = renderToStaticMarkup(
          <I18nProvider initieleTaal={taal}>
            <BoardTable initialDeal={maakTestDeal()} initialAnalyseModus="trainer" />
          </I18nProvider>
        );

        expect(boardHtml).not.toContain('data-testid="analysetafel-mobiele-tabs"');
        expect(boardHtml).toContain('data-testid="analyse-layout-grid"');
        expect(boardHtml).toContain('data-testid="analyse-sidebar"');
        const sidebarBlok = boardHtml.split('data-testid="analyse-sidebar"')[1];
        for (const tabLabel of tabs) {
          expect(sidebarBlok).toContain(tabLabel);
        }

        expect(boardHtml).toContain('data-testid="dds-optimaal-contract-sectie"');
        expect(boardHtml).toContain('xl:grid-cols-[minmax(0,1.65fr)_minmax(420px,450px)]');
      }
    );
  });
});
