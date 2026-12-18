/**
 * Sessie 400 (na Alpha 1.0.0) — Algemene smartphone-regel (portrait & landscape) zonder apart pad
 *
 * Test-first (Protocol B2) verificatie voor:
 * 1. Algemene smartphone-detectie & -maatberekening op basis van viewport-breedte én -hoogte
 *    (incl. dvh / Firefox-adresbalk vanaf 240–310px landscape-hoogte), binnen één gedeeld pad.
 * 2. Portrait-speeltafel: geen overlap van OOST (DUMMY) over ZUID, geen aanraking/afsnijding aan
 *    de rechterrand, ademruimte rond de centrale slag en gelijke kaartgroottes voor zijhanden.
 * 3. Landscape-hoogtereddingsplan: verborgen footer op speeltafel bij smartphones/lage viewports,
 *    compactere 34px sub-balk, geen harde 240px min-height in CSS, en volledige zichtbaarheid
 *    van Noord, slag, West/Oost en Zuid bij 300–390px hoogte.
 * 4. Compacte biedbox en begrensde Auction History op smalle smartphone-viewports.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider } from '../src/i18n';
import App from '../src/App';
import { GameTable } from '../src/ui/components/GameTable';
import { PlayTable } from '../src/ui/components/PlayTable';
import {
  berekenResponsiveSpeeltafelLayout,
  valideerViewportGeometrie,
  isSmartphoneViewport,
  berekenSmartphoneSpeeltafelMaten,
} from '../src/ui/responsiveLayout';
import { Kleur as KaartKleur, Rang, type Card } from '../src/types/cards';
import { BodType, Kleur as BodKleur, type Bid } from '../src/types/bidding';

function maakKaart(kleur: KaartKleur, rang: Rang): Card {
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
      maakKaart(KaartKleur.Schoppen, Rang.Vrouw),
      maakKaart(KaartKleur.Schoppen, Rang.Acht),
      maakKaart(KaartKleur.Schoppen, Rang.Vier),
      maakKaart(KaartKleur.Harten, Rang.Aas),
      maakKaart(KaartKleur.Harten, Rang.Negen),
      maakKaart(KaartKleur.Harten, Rang.Vijf),
      maakKaart(KaartKleur.Ruiten, Rang.Heer),
      maakKaart(KaartKleur.Ruiten, Rang.Zeven),
      maakKaart(KaartKleur.Ruiten, Rang.Drie),
      maakKaart(KaartKleur.Klaveren, Rang.Boer),
      maakKaart(KaartKleur.Klaveren, Rang.Acht),
      maakKaart(KaartKleur.Klaveren, Rang.Vijf),
      maakKaart(KaartKleur.Klaveren, Rang.Twee),
    ],
    Oost: [
      maakKaart(KaartKleur.Schoppen, Rang.Aas),
      maakKaart(KaartKleur.Schoppen, Rang.Heer),
      maakKaart(KaartKleur.Schoppen, Rang.Tien),
      maakKaart(KaartKleur.Schoppen, Rang.Zeven),
      maakKaart(KaartKleur.Schoppen, Rang.Drie),
      maakKaart(KaartKleur.Harten, Rang.Heer),
      maakKaart(KaartKleur.Harten, Rang.Boer),
      maakKaart(KaartKleur.Harten, Rang.Vier),
      maakKaart(KaartKleur.Ruiten, Rang.Aas),
      maakKaart(KaartKleur.Ruiten, Rang.Acht),
      maakKaart(KaartKleur.Ruiten, Rang.Twee),
      maakKaart(KaartKleur.Klaveren, Rang.Heer),
      maakKaart(KaartKleur.Klaveren, Rang.Zes),
    ],
    Zuid: [
      maakKaart(KaartKleur.Schoppen, Rang.Boer),
      maakKaart(KaartKleur.Schoppen, Rang.Negen),
      maakKaart(KaartKleur.Schoppen, Rang.Twee),
      maakKaart(KaartKleur.Harten, Rang.Vrouw),
      maakKaart(KaartKleur.Harten, Rang.Tien),
      maakKaart(KaartKleur.Harten, Rang.Zes),
      maakKaart(KaartKleur.Harten, Rang.Twee),
      maakKaart(KaartKleur.Ruiten, Rang.Vrouw),
      maakKaart(KaartKleur.Ruiten, Rang.Negen),
      maakKaart(KaartKleur.Ruiten, Rang.Vier),
      maakKaart(KaartKleur.Klaveren, Rang.Aas),
      maakKaart(KaartKleur.Klaveren, Rang.Negen),
      maakKaart(KaartKleur.Klaveren, Rang.Drie),
    ],
    West: [
      maakKaart(KaartKleur.Schoppen, Rang.Zes),
      maakKaart(KaartKleur.Schoppen, Rang.Vijf),
      maakKaart(KaartKleur.Harten, Rang.Acht),
      maakKaart(KaartKleur.Harten, Rang.Zeven),
      maakKaart(KaartKleur.Harten, Rang.Drie),
      maakKaart(KaartKleur.Ruiten, Rang.Boer),
      maakKaart(KaartKleur.Ruiten, Rang.Tien),
      maakKaart(KaartKleur.Ruiten, Rang.Zes),
      maakKaart(KaartKleur.Ruiten, Rang.Vijf),
      maakKaart(KaartKleur.Klaveren, Rang.Vrouw),
      maakKaart(KaartKleur.Klaveren, Rang.Tien),
      maakKaart(KaartKleur.Klaveren, Rang.Zeven),
      maakKaart(KaartKleur.Klaveren, Rang.Vier),
    ],
  };
}

const VEILING_4S_WEST: Bid[] = [
  { speler: 'west', type: BodType.Bod, niveau: 1, kleur: BodKleur.Schoppen },
  { speler: 'north', type: BodType.Pas },
  { speler: 'east', type: BodType.Bod, niveau: 4, kleur: BodKleur.Schoppen },
  { speler: 'south', type: BodType.Pas },
  { speler: 'west', type: BodType.Pas },
  { speler: 'north', type: BodType.Pas },
];

describe('Sessie 400 — Algemene smartphone-regel (portrait & landscape) zonder apart pad', () => {
  describe('1. Algemene smartphone-detectie en hoogte-budget (incl. lage Firefox dvh-hoogtes)', () => {
    it('herkent smartphone portrait en lage landscape viewports op basis van breedte én hoogte', () => {
      // Smartphones portrait & landscape (incl. Firefox met adresbalk)
      expect(isSmartphoneViewport(360, 640)).toBe(true);
      expect(isSmartphoneViewport(375, 667)).toBe(true);
      expect(isSmartphoneViewport(390, 700)).toBe(true);
      expect(isSmartphoneViewport(390, 844)).toBe(true);
      expect(isSmartphoneViewport(667, 300)).toBe(true);
      expect(isSmartphoneViewport(844, 310)).toBe(true);
      expect(isSmartphoneViewport(844, 390)).toBe(true);
      expect(isSmartphoneViewport(915, 340)).toBe(true);

      // Tablet & Desktop
      expect(isSmartphoneViewport(768, 1024)).toBe(false);
      expect(isSmartphoneViewport(1024, 768)).toBe(false);
      expect(isSmartphoneViewport(1920, 1080)).toBe(false);
      expect(isSmartphoneViewport(2560, 1440)).toBe(false);
    });

    it('behoudt echte lage landscape-hoogtes onder 320px zonder opwaartse clamp en valideert geometrie foutloos', () => {
      const lageViewports = [
        { width: 667, height: 290 },
        { width: 667, height: 300 },
        { width: 844, height: 310 },
        { width: 915, height: 340 },
        { width: 360, height: 640 },
        { width: 390, height: 700 },
      ];

      for (const vp of lageViewports) {
        for (const fase of ['bidding', 'playing', 'scored'] as const) {
          const layout = berekenResponsiveSpeeltafelLayout(vp.width, vp.height, fase);
          expect(layout.height).toBe(vp.height);
          const validatie = valideerViewportGeometrie(layout);
          expect(validatie.geenVerticaleScroll).toBe(true);
          expect(validatie.binnenViewport).toBe(true);
          expect(validatie.geenOverlap).toBe(true);
        }
      }
    });
  });

  describe('2. Smartphone Portrait: geen overlap van OOST (DUMMY) over ZUID en geen rechterrand-botsing', () => {
    it('houdt verticale stapel én horizontale middenrij strikt binnen het groene laken op 360×640, 375×667, 390×700 en 390×844', () => {
      const portraitViewports = [
        { width: 360, height: 640 },
        { width: 375, height: 667 },
        { width: 390, height: 700 },
        { width: 390, height: 844 },
        { width: 412, height: 750 },
      ];

      for (const vp of portraitViewports) {
        const maten = berekenSmartphoneSpeeltafelMaten({
          width: vp.width,
          height: vp.height,
          heeftOpenZijHand: true,
          beideZijHandenOpen: false,
        });

        expect(maten.isSmartphonePortrait).toBe(true);
        expect(maten.verbergFooterOpSpeeltafel).toBe(true);
        expect(maten.sideSeatBottomPadPx).toBe(0);
        expect(maten.middenGridGapPx).toBeGreaterThanOrEqual(6);

        // Verticaal: 6 kaartrijen + chroom passen strikt binnen de viewport-hoogte
        expect(maten.geschatteTotaleHoogtePx).toBeLessThanOrEqual(vp.height);

        // Horizontaal: linker stoel + gaps + windroos + dummy-rij + padding passen strikt binnen het laken
        const binnenLakenBreedte = vp.width - 24;
        expect(maten.geschatteMiddenBreedtePx).toBeLessThanOrEqual(binnenLakenBreedte);

        // Ook bij alle 4 handen open (eindscore/open kaart) geen horizontale overflow
        const matenOpen = berekenSmartphoneSpeeltafelMaten({
          width: vp.width,
          height: vp.height,
          heeftOpenZijHand: true,
          beideZijHandenOpen: true,
        });
        expect(matenOpen.geschatteTotaleHoogtePx).toBeLessThanOrEqual(vp.height);
        expect(matenOpen.geschatteMiddenBreedtePx).toBeLessThanOrEqual(binnenLakenBreedte);
      }
    });

    it('rendert PlayTable in smartphone portrait zonder pb-8 op open zijhanden, met strakke dummy-uitlijning, gelijke kaartmaten en gap rond de slag', () => {
      const handen = maakTestHanden();
      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <PlayTable
            huidigeSlag={[
              { speler: 'Noord', kaart: maakKaart(KaartKleur.Harten, Rang.Aas) },
              { speler: 'Oost', kaart: maakKaart(KaartKleur.Harten, Rang.Vier) },
            ]}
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
            containerBreedtePx={390}
            containerHoogtePx={700}
          />
        </I18nProvider>
      );

      // Middengrid heeft ademruimte (gap-1.5) en overflow-hidden tegen buiten-laken bloeden
      const middenGridTag =
        html.match(/<div[^>]*data-testid="midden-symmetrie-grid"[^>]*>/)?.[0] ?? '';
      expect(middenGridTag).toContain('gap-1.5');
      expect(middenGridTag).toContain('overflow-hidden');

      // Geen verspilde pb-8 op open zijhand in smartphone portrait
      const rechtsTag = html.match(/<div[^>]*data-seat-positie="rechts"[^>]*>/)?.[0] ?? '';
      expect(rechtsTag).not.toContain('pb-8');

      // Dummy-blok blijft strak uitgelijnd met gelijke kaartmaten als Zuid
      const dummyBlockTag =
        html.match(/<div[^>]*data-testid="ow-dummy-aligned-block"[^>]*>/)?.[0] ?? '';
      expect(dummyBlockTag).toContain('items-start');

      const zuidSectie = html.split('data-testid="zuid-seat-hand"')[1] ?? '';
      const zuidDim = zuidSectie.match(/style="width:(\d+)px;height:(\d+)px"/) ?? [];
      expect(zuidDim.length).toBeGreaterThanOrEqual(3);
      const zuidW = Number(zuidDim[1]);
      const zuidH = Number(zuidDim[2]);

      const dummySectie =
        html.split('data-testid="ow-dummy-aligned-block"')[1]?.split('data-seat-positie="onder"')[0] ??
        '';
      expect(dummySectie).toContain(`width:${zuidW}px;height:${zuidH}px`);

      // Dummy-rijbreedte overschrijdt de werkelijke kolomruimte niet
      const rijBreedtes = [...dummySectie.matchAll(/data-testid="ow-dummy-rij-[^"]+"[^>]*style="[^"]*width:(\d+)px/g)].map(
        (m) => Number(m[1])
      );
      expect(rijBreedtes.length).toBeGreaterThan(0);
      const windroosMatch = html.match(/data-testid="windroos-slag"[^>]*style="[^"]*width:(\d+)px/);
      expect(windroosMatch).not.toBeNull();
      const windroosBreedte = Number(windroosMatch![1]);
      const maxDummyRijBreedte = Math.max(...rijBreedtes);
      // 54px West + 12px gaps + windroos + maxDummyRijBreedte + 8px padding <= 366px (binnen-laken bij 390px)
      expect(54 + 12 + windroosBreedte + maxDummyRijBreedte + 8).toBeLessThanOrEqual(366);
    });
  });

  describe('3. Smartphone Landscape: footer verborgen, compacte 34px sub-balk en volledige hoogte-verdeling', () => {
    it('verbergt de app-footer op smartphones en lage viewports wanneer de speeltafel actief is, maar behoudt de footer op overige schermen', () => {
      const speeltafelHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <App initieleTab="speeltafel" initieleSpeelModus="tafel" />
        </I18nProvider>
      );
      const speeltafelFooterTag =
        speeltafelHtml.match(/<footer[^>]*data-testid="app-footer"[^>]*>/)?.[0] ?? '';
      expect(speeltafelFooterTag).toContain('max-md:hidden');
      expect(speeltafelFooterTag).toContain('[@media(max-height:560px)]:hidden');

      const startHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <App initieleTab="spelen" initieleSpeelModus="hub" />
        </I18nProvider>
      );
      const startFooterTag =
        startHtml.match(/<footer[^>]*data-testid="app-footer"[^>]*>/)?.[0] ?? '';
      expect(startFooterTag).not.toContain('max-md:hidden');
      expect(startFooterTag).not.toContain('[@media(max-height:560px)]:hidden');
    });

    it('gebruikt een compacte 34px sub-balk en houdt alle 4 windrichtingen en slag binnen 300–340px Firefox landscape-hoogte', () => {
      const handen = maakTestHanden();
      for (const vp of [
        { width: 667, height: 300 },
        { width: 844, height: 310 },
        { width: 915, height: 340 },
      ]) {
        const maten = berekenSmartphoneSpeeltafelMaten({
          width: vp.width,
          height: vp.height,
          heeftOpenZijHand: true,
        });
        expect(maten.isCompactLandscape).toBe(true);
        expect(maten.topbarHoogtePx).toBe(34);
        expect(maten.verbergFooterOpSpeeltafel).toBe(true);
        expect(maten.geschatteTotaleHoogtePx).toBeLessThanOrEqual(vp.height);

        const html = renderToStaticMarkup(
          <I18nProvider initieleTaal="nl">
            <GameTable
              initialHanden={handen}
              initialBiedingen={VEILING_4S_WEST}
              initialBiedingBevestigd={true}
              gever="West"
              boardNumber={2}
              vulnerability="None"
              viewportOverride={vp}
            />
          </I18nProvider>
        );

        const containerTag =
          html.match(/<div[^>]*data-testid="gametable-viewport-container"[^>]*>/)?.[0] ?? '';
        expect(containerTag).toContain('grid-rows-[34px_minmax(0,1fr)]');

        const topbarTag =
          html.match(/<div[^>]*data-testid="speeltafel-compact-topbar"[^>]*>/)?.[0] ?? '';
        expect(topbarTag).toContain('h-[34px]');

        // Alle 4 stoelen + slag blijven aanwezig zonder pb-6/pb-8 verspilling
        expect(html).toContain('data-seat-positie="boven"');
        expect(html).toContain('data-seat-positie="links"');
        expect(html).toContain('data-seat-positie="rechts"');
        expect(html).toContain('data-seat-positie="onder"');
        expect(html).toContain('data-testid="windroos-slag"');

        const linksTag = html.match(/<div[^>]*data-seat-positie="links"[^>]*>/)?.[0] ?? '';
        expect(linksTag).not.toContain('pb-6');
        expect(linksTag).not.toContain('pb-8');
      }

      // CSS forceert geen 240px min-height in lage landscape-viewports
      const indexCss = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf-8');
      const landscapeBlok =
        indexCss.split('@media (max-height: 540px) and (orientation: landscape)')[1]?.split('/*')[0] ??
        '';
      expect(landscapeBlok).not.toContain('min-height: 240px');
    });
  });

  describe('4. Gedeeld biedpad op smartphones: compacte biedbox + begrensde Auction History', () => {
    it('rendert compacte biedbox, begrensde scrollbare Auction History en volledige ZUID-hand op smartphone portrait en landscape', () => {
      const handen = maakTestHanden();
      for (const vp of [
        { width: 360, height: 640 },
        { width: 390, height: 700 },
        { width: 844, height: 310 },
      ]) {
        const html = renderToStaticMarkup(
          <I18nProvider initieleTaal="nl">
            <GameTable
              initialHanden={handen}
              gever="Zuid"
              boardNumber={1}
              vulnerability="None"
              viewportOverride={vp}
            />
          </I18nProvider>
        );

        expect(html).toContain('data-testid="bidding-box-compact-rows"');
        expect(html).toContain('data-testid="bidding-history-scroll-container"');
        expect(html).toContain('data-single-row-fan="true"');
      }
    });
  });
});
