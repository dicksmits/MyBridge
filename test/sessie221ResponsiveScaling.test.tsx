import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { GameTable } from '../src/ui/components/GameTable';
import { PlayTable } from '../src/ui/components/PlayTable';
import { BiddingBox } from '../src/ui/components/BiddingBox';
import { Header } from '../src/ui/Header';
import { Kleur, Rang, type Card } from '../src/types/cards';
import { BodType, Kleur as BiedKleur, type Bid } from '../src/types/bidding';
import {
  berekenResponsiveSpeeltafelLayout,
  valideerViewportGeometrie,
  VERPLICHTE_TEST_VIEWPORTS,
} from '../src/ui/responsiveLayout';

function maakTestHand(kleur: Kleur): Card[] {
  return [
    { kleur, rang: Rang.Aas },
    { kleur, rang: Rang.Heer },
    { kleur, rang: Rang.Vrouw },
    { kleur, rang: Rang.Boer },
    { kleur, rang: Rang.Tien },
    { kleur, rang: Rang.Negen },
    { kleur, rang: Rang.Acht },
    { kleur, rang: Rang.Zeven },
    { kleur, rang: Rang.Zes },
    { kleur, rang: Rang.Vijf },
    { kleur, rang: Rang.Vier },
    { kleur, rang: Rang.Drie },
    { kleur, rang: Rang.Twee },
  ];
}

const testHanden = {
  Noord: maakTestHand(Kleur.Schoppen),
  Oost: maakTestHand(Kleur.Harten),
  Zuid: maakTestHand(Kleur.Ruiten),
  West: maakTestHand(Kleur.Klaveren),
};

describe('Sessie 221 — Dynamische Responsieve Schaling: Tablet (Landscape/Portrait) & Smartphone Landscape (NL / EN / FR)', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
  });

  it('1. index.html bevat viewport-fit=cover en src/index.css bevat 100dvh, safe-area-inset, clamp() en @media (max-height: 540px) and (orientation: landscape)', () => {
    const indexHtml = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf-8');
    expect(indexHtml).toContain('viewport-fit=cover');

    const indexCss = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf-8');
    expect(indexCss).toContain('100dvh');
    expect(indexCss).toContain('env(safe-area-inset-top');
    expect(indexCss).toContain('env(safe-area-inset-bottom');
    expect(indexCss).toContain('clamp(');
    expect(indexCss).toContain('--ui-scale');
    expect(indexCss).toMatch(/@media\s*\([^)]*max-height:\s*540px[^)]*\)\s*and\s*\(\s*orientation:\s*landscape\s*\)/i);
  });

  it('2. Geautomatiseerde Viewport-tests: Smartphone Landscape (844×390, 915×412), Tablet Landscape (1024×768, 1180×820) en Tablet Portrait (768×1024) tijdens bieden én afspelen', () => {
    expect(VERPLICHTE_TEST_VIEWPORTS).toEqual([
      { naam: 'Smartphone Landscape (iPhone 14)', width: 844, height: 390 },
      { naam: 'Smartphone Landscape (Pixel 7)', width: 915, height: 412 },
      { naam: 'Tablet Landscape (iPad 1024×768)', width: 1024, height: 768 },
      { naam: 'Tablet Landscape (iPad Air 1180×820)', width: 1180, height: 820 },
      { naam: 'Tablet Portrait (iPad 768×1024)', width: 768, height: 1024 },
    ]);

    for (const vp of VERPLICHTE_TEST_VIEWPORTS) {
      for (const fase of ['bidding', 'playing'] as const) {
        const layout = berekenResponsiveSpeeltafelLayout(vp.width, vp.height, fase);
        const validatie = valideerViewportGeometrie(layout);

        // Geen verticale paginascrollbar (scrollHeight <= clientHeight)
        expect(layout.scrollHeight).toBeLessThanOrEqual(layout.clientHeight);
        expect(validatie.geenVerticaleScroll).toBe(true);

        // Eigen handkaarten (Zuid), dummy/partner (Noord) en Biedbox vallen 100% binnen de viewport
        expect(validatie.binnenViewport).toBe(true);

        // Geen ontoegankelijke overlap tussen Noord, Zuid, Centrale Slag en Biedbox
        expect(validatie.geenOverlap).toBe(true);

        if (vp.height <= 540 && vp.width > vp.height) {
          expect(layout.isCompactLandscape).toBe(true);
          expect(layout.biddingLayout).toBe('side-by-side');
          expect(layout.autoCompactBiddingBox).toBe(true);
        }
      }
    }
  });

  it('3. Speeltafel (GameTable & PlayTable), Header en BiddingBox renderen responsieve schaling, zij-aan-zij biedlayout en touch-vriendelijke laatste-slag-weergave in NL, EN en FR', () => {
    const afgerondeVeiling: Bid[] = [
      { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout, speler: 'north' },
      { type: BodType.Pas, speler: 'east' },
      { type: BodType.Bod, niveau: 3, kleur: BiedKleur.SansAtout, speler: 'south' },
      { type: BodType.Pas, speler: 'west' },
      { type: BodType.Pas, speler: 'north' },
      { type: BodType.Pas, speler: 'east' },
    ];

    for (const taal of ['nl', 'en', 'fr'] as const) {
      stelActieveTaalIn(taal);

      // 1) Biedfase op Smartphone Landscape (844x390)
      const htmlBieden = renderToStaticMarkup(
        <I18nProvider initieleTaal={taal}>
          <Header actieveTab="spelen" onTabWissel={() => {}} />
          <GameTable
            initialHanden={testHanden}
            initialBiedingen={[]}
            gever="Zuid"
            autoStartVeiling={false}
            viewportOverride={{ width: 844, height: 390 }}
          />
        </I18nProvider>
      );

      expect(htmlBieden).toContain('data-testid="gametable-viewport-container"');
      expect(htmlBieden).toContain('data-compact-landscape="true"');
      expect(htmlBieden).toContain('data-bidding-layout="side-by-side"');
      expect(htmlBieden).not.toContain('data-testid="bidding-table-kompas-preview"');
      expect(htmlBieden).toContain('data-testid="bidding-history-meta"');
      expect(htmlBieden).toContain('data-testid="zuid-biedhand-vergroot"');
      expect(htmlBieden).toContain('data-testid="bidding-box-compact"');

      // 2) Afspeelfase op Tablet Landscape (1024x768)
      const htmlSpelen = renderToStaticMarkup(
        <I18nProvider initieleTaal={taal}>
          <GameTable
            initialHanden={testHanden}
            initialBiedingen={afgerondeVeiling}
            gever="Noord"
            autoStartVeiling={false}
            initialBiedingBevestigd={true}
            viewportOverride={{ width: 1024, height: 768 }}
          />
        </I18nProvider>
      );

      expect(htmlSpelen).toContain('data-testid="gametable-viewport-container"');
      expect(htmlSpelen).toContain('data-testid="speeltafel-laken"');
      expect(htmlSpelen).toContain('data-testid="centrale-slag-box"');
      expect(htmlSpelen).toContain('data-testid="windroos-slag"');

      // 3) PlayTable met touch-vriendelijke 1-tik Laatste Slag knop
      const htmlPlayMetVorigeSlag = renderToStaticMarkup(
        <I18nProvider initieleTaal={taal}>
          <PlayTable
            huidigeSlag={[]}
            handSpeler={testHanden.Zuid}
            aanDeBeurt="Zuid"
            onSpeelKaart={() => {}}
            alleHanden={testHanden}
            contract="3SA door Noord"
            leider="Noord"
            dummy="Zuid"
            slagenStand={{ nz: 1, ow: 0 }}
            vorigeSlag={[
              { speler: 'Oost', kaart: { kleur: Kleur.Harten, rang: Rang.Heer } },
              { speler: 'Zuid', kaart: { kleur: Kleur.Harten, rang: Rang.Twee } },
              { speler: 'West', kaart: { kleur: Kleur.Harten, rang: Rang.Vier } },
              { speler: 'Noord', kaart: { kleur: Kleur.Harten, rang: Rang.Aas } },
            ]}
          />
        </I18nProvider>
      );
      expect(htmlPlayMetVorigeSlag).toContain('data-testid="toggle-laatste-slag-btn"');
    }

    // Controleer meertalige labels voor laatste-slag knop
    stelActieveTaalIn('nl');
    const nlPlay = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <PlayTable
          huidigeSlag={[]}
          handSpeler={testHanden.Zuid}
          aanDeBeurt="Zuid"
          onSpeelKaart={() => {}}
          vorigeSlag={[
            { speler: 'Oost', kaart: { kleur: Kleur.Harten, rang: Rang.Heer } },
            { speler: 'Zuid', kaart: { kleur: Kleur.Harten, rang: Rang.Twee } },
            { speler: 'West', kaart: { kleur: Kleur.Harten, rang: Rang.Vier } },
            { speler: 'Noord', kaart: { kleur: Kleur.Harten, rang: Rang.Aas } },
          ]}
        />
      </I18nProvider>
    );
    expect(nlPlay).toContain('Laatste slag');

    stelActieveTaalIn('en');
    const enPlay = renderToStaticMarkup(
      <I18nProvider initieleTaal="en">
        <PlayTable
          huidigeSlag={[]}
          handSpeler={testHanden.Zuid}
          aanDeBeurt="Zuid"
          onSpeelKaart={() => {}}
          vorigeSlag={[
            { speler: 'Oost', kaart: { kleur: Kleur.Harten, rang: Rang.Heer } },
            { speler: 'Zuid', kaart: { kleur: Kleur.Harten, rang: Rang.Twee } },
            { speler: 'West', kaart: { kleur: Kleur.Harten, rang: Rang.Vier } },
            { speler: 'Noord', kaart: { kleur: Kleur.Harten, rang: Rang.Aas } },
          ]}
        />
      </I18nProvider>
    );
    expect(enPlay).toContain('Last trick');

    stelActieveTaalIn('fr');
    const frPlay = renderToStaticMarkup(
      <I18nProvider initieleTaal="fr">
        <PlayTable
          huidigeSlag={[]}
          handSpeler={testHanden.Zuid}
          aanDeBeurt="Zuid"
          onSpeelKaart={() => {}}
          vorigeSlag={[
            { speler: 'Oost', kaart: { kleur: Kleur.Harten, rang: Rang.Heer } },
            { speler: 'Zuid', kaart: { kleur: Kleur.Harten, rang: Rang.Twee } },
            { speler: 'West', kaart: { kleur: Kleur.Harten, rang: Rang.Vier } },
            { speler: 'Noord', kaart: { kleur: Kleur.Harten, rang: Rang.Aas } },
          ]}
        />
      </I18nProvider>
    );
    expect(frPlay).toContain('Dernière levée');

    // Compact landscape activeert automatisch 3-rijen compact modus in BiddingBox
    const htmlCompactLandscapeBox = renderToStaticMarkup(
      <BiddingBox
        huidigeBiedingHistorie={[]}
        aanDeBeurt="Zuid"
        onDoeBod={() => {}}
        isCompactLandscape={true}
      />
    );
    expect(htmlCompactLandscapeBox).toContain('data-testid="bidding-box-compact-rows"');
  });

  it('4. Desktopweergave blijft 100% origineel: full-width stacked BiddingBox boven Zuid-hand, originele kaartgrootte en geen max-height: 100dvh op desktop (voorkomt footer halverwege Analysescherm)', () => {
    const desktopLayout = berekenResponsiveSpeeltafelLayout(1440, 900, 'bidding');
    expect(desktopLayout.profiel).toBe('desktop');
    expect(desktopLayout.isCompactLandscape).toBe(false);
    expect(desktopLayout.biddingLayout).toBe('stacked');
    expect(desktopLayout.uiScale).toBe(1);

    const htmlDesktopBieden = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <GameTable
          initialHanden={testHanden}
          initialBiedingen={[]}
          gever="Zuid"
          autoStartVeiling={false}
          viewportOverride={{ width: 1440, height: 900 }}
        />
      </I18nProvider>
    );

    expect(htmlDesktopBieden).toContain('data-viewport-profiel="desktop"');
    expect(htmlDesktopBieden).toContain('data-compact-landscape="false"');
    expect(htmlDesktopBieden).toContain('data-bidding-layout="stacked"');
    // Op desktop worden Biedbox en Zuid-hand NIET in smalle md:col-span-5 / md:col-span-7 kolommen geperst
    expect(htmlDesktopBieden).not.toContain('md:col-span-7');
    expect(htmlDesktopBieden).not.toContain('md:col-span-5');
    // Op desktop staat BiddingBox zoals oorspronkelijk vóór zuid-biedhand-vergroot
    const posBiddingBox = htmlDesktopBieden.indexOf('data-testid="bidding-box-compact"');
    const posZuidHand = htmlDesktopBieden.indexOf('data-testid="zuid-biedhand-vergroot"');
    expect(posBiddingBox).toBeGreaterThan(-1);
    expect(posZuidHand).toBeGreaterThan(posBiddingBox);

    // Controleer in src/index.css dat .mybridge-speeltafel-viewport buiten de compact-media-query GEEN max-height: 100dvh heeft
    const indexCss = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf-8');
    const [buitenMediaQuery] = indexCss.split('@media');
    expect(buitenMediaQuery).not.toContain('max-height: 100dvh');
    expect(buitenMediaQuery).not.toContain('.mybridge-card-fluid-lg');
  });
});

