import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { AppShell } from '../src/ui/components/AppShell';
import { GameTable } from '../src/ui/components/GameTable';
import { PlayTable } from '../src/ui/components/PlayTable';
import { Kleur, Rang, type Card } from '../src/types/cards';
import { BodType, Kleur as BiedKleur, type Bid } from '../src/types/bidding';
import {
  berekenResponsiveSpeeltafelLayout,
  valideerViewportGeometrie,
} from '../src/ui/responsiveLayout';

function k(kleur: Kleur, rang: Rang): Card {
  return { kleur, rang };
}

function maakTestHanden(): {
  Noord: Card[];
  Oost: Card[];
  Zuid: Card[];
  West: Card[];
} {
  return {
    Noord: [
      k(Kleur.Schoppen, Rang.Aas),
      k(Kleur.Schoppen, Rang.Vrouw),
      k(Kleur.Schoppen, Rang.Negen),
      k(Kleur.Harten, Rang.Heer),
      k(Kleur.Harten, Rang.Tien),
      k(Kleur.Harten, Rang.Vijf),
      k(Kleur.Ruiten, Rang.Aas),
      k(Kleur.Ruiten, Rang.Boer),
      k(Kleur.Ruiten, Rang.Acht),
      k(Kleur.Ruiten, Rang.Drie),
      k(Kleur.Klaveren, Rang.Vrouw),
      k(Kleur.Klaveren, Rang.Zes),
      k(Kleur.Klaveren, Rang.Twee),
    ],
    Oost: [
      k(Kleur.Schoppen, Rang.Heer),
      k(Kleur.Schoppen, Rang.Tien),
      k(Kleur.Schoppen, Rang.Acht),
      k(Kleur.Schoppen, Rang.Vier),
      k(Kleur.Harten, Rang.Aas),
      k(Kleur.Harten, Rang.Acht),
      k(Kleur.Harten, Rang.Vier),
      k(Kleur.Ruiten, Rang.Vrouw),
      k(Kleur.Ruiten, Rang.Zeven),
      k(Kleur.Ruiten, Rang.Twee),
      k(Kleur.Klaveren, Rang.Aas),
      k(Kleur.Klaveren, Rang.Tien),
      k(Kleur.Klaveren, Rang.Vijf),
    ],
    Zuid: [
      k(Kleur.Schoppen, Rang.Boer),
      k(Kleur.Schoppen, Rang.Zeven),
      k(Kleur.Schoppen, Rang.Twee),
      k(Kleur.Harten, Rang.Vrouw),
      k(Kleur.Harten, Rang.Negen),
      k(Kleur.Harten, Rang.Drie),
      k(Kleur.Ruiten, Rang.Heer),
      k(Kleur.Ruiten, Rang.Tien),
      k(Kleur.Ruiten, Rang.Zes),
      k(Kleur.Ruiten, Rang.Vier),
      k(Kleur.Klaveren, Rang.Heer),
      k(Kleur.Klaveren, Rang.Acht),
      k(Kleur.Klaveren, Rang.Vier),
    ],
    West: [
      k(Kleur.Schoppen, Rang.Zes),
      k(Kleur.Schoppen, Rang.Vijf),
      k(Kleur.Schoppen, Rang.Drie),
      k(Kleur.Harten, Rang.Boer),
      k(Kleur.Harten, Rang.Zeven),
      k(Kleur.Harten, Rang.Zes),
      k(Kleur.Harten, Rang.Twee),
      k(Kleur.Ruiten, Rang.Negen),
      k(Kleur.Ruiten, Rang.Vijf),
      k(Kleur.Klaveren, Rang.Boer),
      k(Kleur.Klaveren, Rang.Negen),
      k(Kleur.Klaveren, Rang.Zeven),
      k(Kleur.Klaveren, Rang.Drie),
    ],
  };
}

const VEILING_4S_WEST: Bid[] = [
  { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'west' },
  { type: BodType.Pas, speler: 'north' },
  { type: BodType.Bod, niveau: 4, kleur: BiedKleur.Schoppen, speler: 'east' },
  { type: BodType.Pas, speler: 'south' },
  { type: BodType.Pas, speler: 'west' },
  { type: BodType.Pas, speler: 'north' },
];

const LANDSCAPE_VIEWPORTS = [
  { naam: 'Smartphone Landscape (iPhone 844×390)', width: 844, height: 390, isMobielOfTablet: true },
  { naam: 'Smartphone Landscape (Pixel 915×412)', width: 915, height: 412, isMobielOfTablet: true },
  { naam: 'Tablet Landscape (iPad 1024×768)', width: 1024, height: 768, isMobielOfTablet: true },
  { naam: 'Tablet Landscape (iPad Air 1180×820)', width: 1180, height: 820, isMobielOfTablet: true },
] as const;

describe('Sessie 303 — Tablet & Smartphone Landscape Speeltafel Symmetrie & Volle Breedte', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
  });

  it('1. Houdt midden-symmetrie-grid symmetrisch (gelijke 1fr zijkolommen) en centreert centrale-slag-box op alle landscape-viewports, ook bij open OW-dummy (Oost of West)', () => {
    const handen = maakTestHanden();

    for (const vp of LANDSCAPE_VIEWPORTS) {
      for (const scenario of [
        { naam: 'Oost open dummy (West leider)', leider: 'West' as const, dummy: 'Oost' as const, contract: '4♠ door West' },
        { naam: 'West open dummy (Oost leider)', leider: 'Oost' as const, dummy: 'West' as const, contract: '4♠ door Oost' },
        { naam: 'Gesloten zijhanden (Zuid leider)', leider: 'Zuid' as const, dummy: 'Noord' as const, contract: '3SA door Zuid' },
      ]) {
        const html = renderToStaticMarkup(
          <I18nProvider initieleTaal="nl">
            <PlayTable
              huidigeSlag={[]}
              handSpeler={handen.Zuid}
              aanDeBeurt="Zuid"
              onSpeelKaart={() => {}}
              alleHanden={handen}
              contract={scenario.contract}
              leider={scenario.leider}
              dummy={scenario.dummy}
              isDummyOpen={true}
              mensPositie="Zuid"
              slagenStand={{ nz: 0, ow: 0 }}
              renderedInsideGameTable={true}
              isMobielOfTablet={vp.isMobielOfTablet}
              containerBreedtePx={vp.width}
              containerHoogtePx={vp.height}
            />
          </I18nProvider>
        );

        const middenGridTag = html.match(/<div[^>]*data-testid="midden-symmetrie-grid"[^>]*>/)?.[0] ?? '';
        const slagBoxTag = html.match(/<div[^>]*data-testid="centrale-slag-box"[^>]*>/)?.[0] ?? '';
        const windroosTag = html.match(/<div[^>]*data-testid="windroos-slag"[^>]*>/)?.[0] ?? '';
        const linksTag = html.match(/<div[^>]*data-seat-positie="links"[^>]*>/)?.[0] ?? '';
        const rechtsTag = html.match(/<div[^>]*data-seat-positie="rechts"[^>]*>/)?.[0] ?? '';

        // Nooit een asymmetrisch 1fr-grid op landscape (>= 640px / tablet / smartphone landscape)
        expect(middenGridTag, `${vp.naam} · ${scenario.naam}`).toContain(
          'grid-cols-[minmax(60px,1fr)_auto_minmax(60px,1fr)]'
        );
        expect(middenGridTag, `${vp.naam} · ${scenario.naam}`).not.toContain('grid-cols-[auto_auto_minmax(0,1fr)]');
        expect(middenGridTag, `${vp.naam} · ${scenario.naam}`).not.toContain('grid-cols-[minmax(0,1fr)_auto_auto]');

        // Centrale slagbox en windroos altijd expliciet gecentreerd (mx-auto + justify-self-center)
        expect(slagBoxTag, `${vp.naam} · ${scenario.naam}`).toContain('mx-auto');
        expect(slagBoxTag, `${vp.naam} · ${scenario.naam}`).toContain('justify-self-center');
        expect(windroosTag, `${vp.naam} · ${scenario.naam}`).toContain('mx-auto');

        // Beide zij-seats gecentreerd zodat open OW-dummy niet aan één kant blijft plakken
        expect(linksTag, `${vp.naam} · ${scenario.naam}`).toContain('items-center');
        expect(rechtsTag, `${vp.naam} · ${scenario.naam}`).toContain('items-center');

        if (scenario.dummy === 'West' || scenario.dummy === 'Oost') {
          const dummyTag = html.match(/<div[^>]*data-testid="ow-dummy-4-rijen"[^>]*>/)?.[0] ?? '';
          expect(dummyTag, `${vp.naam} · ${scenario.naam}`).toContain('w-fit');
          expect(dummyTag, `${vp.naam} · ${scenario.naam}`).not.toMatch(/["\s]w-full["\s]/);
        }
      }
    }
  });

  it('propageert w-full min-w-0 door de hele keten AppShell -> GameTable (speeltafel-stage-wrapper) -> PlayTable (speeltafel-laken, boven/onder handen) tegen WebKit/iOS inkrimping', () => {
    const handen = maakTestHanden();

    const appShellHtml = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <AppShell actieveTab="spelen" onTabWissel={() => {}} isSpeeltafelActief={true}>
          <div>Tafel</div>
        </AppShell>
      </I18nProvider>
    );
    const appShellTag = appShellHtml.match(/<div[^>]*data-testid="appshell-container"[^>]*>/)?.[0] ?? '';
    expect(appShellTag).toContain('w-full');
    expect(appShellTag).toContain('min-w-0');

    for (const vp of LANDSCAPE_VIEWPORTS) {
      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <GameTable
            initialHanden={handen}
            initialBiedingen={VEILING_4S_WEST}
            initialBiedingBevestigd={true}
            gever="West"
            boardNumber={1}
            vulnerability="None"
            viewportOverride={{ width: vp.width, height: vp.height }}
          />
        </I18nProvider>
      );

      const viewportTag = html.match(/<div[^>]*data-testid="gametable-viewport-container"[^>]*>/)?.[0] ?? '';
      const stageTag = html.match(/<div[^>]*data-testid="speeltafel-stage-wrapper"[^>]*>/)?.[0] ?? '';
      const lakenTag = html.match(/<div[^>]*data-testid="speeltafel-laken"[^>]*>/)?.[0] ?? '';
      const zuidFanTag =
        html.split('data-testid="zuid-seat-hand"')[1]?.match(/<div[^>]*mybridge-hand-fan[^>]*>/)?.[0] ?? '';

      expect(viewportTag, vp.naam).toContain('w-full');
      expect(viewportTag, vp.naam).toContain('min-w-0');
      expect(stageTag, vp.naam).toContain('w-full');
      expect(stageTag, vp.naam).toContain('min-w-0');
      expect(lakenTag, vp.naam).toContain('w-full');
      expect(lakenTag, vp.naam).toContain('min-w-0');
      expect(zuidFanTag, vp.naam).toContain('w-full');
      expect(zuidFanTag, vp.naam).toContain('min-w-0');
    }
  });

  it('past 4 gestapelde OW-dummy rijen op Smartphone Landscape (844×390) verticaal binnen het middengebied zonder clipping in overflow-hidden', () => {
    const handen = maakTestHanden();
    const html = renderToStaticMarkup(
      <I18nProvider initieleTaal="nl">
        <PlayTable
          huidigeSlag={[]}
          handSpeler={handen.Zuid}
          aanDeBeurt="Zuid"
          onSpeelKaart={() => {}}
          alleHanden={handen}
          contract="4♠ door West"
          leider="West"
          dummy="Oost"
          isDummyOpen={true}
          mensPositie="Zuid"
          slagenStand={{ nz: 0, ow: 0 }}
          renderedInsideGameTable={true}
          isMobielOfTablet={true}
          containerBreedtePx={844}
          containerHoogtePx={390}
        />
      </I18nProvider>
    );

    const dummyBlok = html.split('data-testid="ow-dummy-4-rijen"')[1]?.split('data-seat-positie="onder"')[0] ?? '';
    const rijMatch = dummyBlok.match(/data-testid="ow-dummy-rij-Schoppen"[^>]*style="[^"]*height:(\d+)px/);
    expect(rijMatch).not.toBeNull();
    const rijHoogtePx = Number(rijMatch![1]);
    // Op 390px totaal (minus ~46px topbar, ~40px laken/hud, ~136px boven+onder) blijft ~168px middenruimte;
    // 4 rijen + gaps + seat-label (28px) moeten <= 165px blijven.
    expect(rijHoogtePx * 4 + 28).toBeLessThanOrEqual(165);
  });

  it('valideert gecentreerde slaggeometrie, volledige landscape-CSS regels en vertraagde iOS orientationchange-sync', () => {
    for (const vp of [
      { width: 667, height: 375 },
      { width: 844, height: 390 },
      { width: 915, height: 412 },
      { width: 1024, height: 768 },
      { width: 1180, height: 820 },
    ]) {
      for (const fase of ['bidding', 'playing', 'scored'] as const) {
        const layout = berekenResponsiveSpeeltafelLayout(vp.width, vp.height, fase);
        const validatie = valideerViewportGeometrie(layout);
        expect(validatie.geenVerticaleScroll).toBe(true);
        expect(validatie.binnenViewport).toBe(true);
        expect(validatie.geenOverlap).toBe(true);

        if (fase !== 'bidding') {
          const middenSlag = layout.boxes.centraleSlag.left + layout.boxes.centraleSlag.width / 2;
          expect(Math.abs(middenSlag - vp.width / 2)).toBeLessThanOrEqual(2);
        }
      }
    }

    const indexCss = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf-8');
    expect(indexCss).toMatch(/\.mybridge-speeltafel-viewport\s*\{[^}]*width:\s*100%/s);
    expect(indexCss).toMatch(/\.mybridge-slag-box-fluid\s*\{[^}]*margin-left:\s*auto/s);

    const responsiveSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/ui/responsiveLayout.ts'),
      'utf-8'
    );
    expect(responsiveSrc).toContain('handleOrientationChange');
  });
});
