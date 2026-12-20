import fs from 'node:fs';
import path from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it } from 'vitest';
import { Kleur, Rang, type Card } from '../src/types/cards';
import { BodType, Kleur as BiedKleur, type Bid } from '../src/types/bidding';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { GameTable } from '../src/ui/components/GameTable';
import { PlayTable } from '../src/ui/components/PlayTable';
import {
  berekenDesktopSpeeltafelMaten,
  berekenGegroepeerdeHandWaaier,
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
      k(Kleur.Klaveren, Rang.Drie),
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
      k(Kleur.Schoppen, Rang.Tien),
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
    ],
  };
}

const VOLTOOIDE_NZ_BIEDINGEN: Bid[] = [
  { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, speler: 'south' },
  { type: BodType.Pas, speler: 'west' },
  { type: BodType.Bod, niveau: 4, kleur: BiedKleur.Harten, speler: 'north' },
  { type: BodType.Pas, speler: 'east' },
  { type: BodType.Pas, speler: 'south' },
  { type: BodType.Pas, speler: 'west' },
];

describe('Sessie 284 — Herstel speeltafel-scaling op 1920x1080, tweede monitor & vensterresize', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
  });

  describe('1. Pure desktop speeltafel-schaling (berekenDesktopSpeeltafelMaten)', () => {
    it('behoudt de 82x128px / 73x114px baseline op 1440x900 en schaalt ruimer mee op 1920x1040 en 2560x1400', () => {
      const maten1440 = berekenDesktopSpeeltafelMaten(1440, 900);
      expect(maten1440.cardWidthPx).toBe(82);
      expect(maten1440.cardHeightPx).toBe(128);
      expect(maten1440.biddingCardWidthPx).toBe(73);
      expect(maten1440.biddingCardHeightPx).toBe(114);
      expect(maten1440.geschatteTotaleHoogtePx).toBeLessThanOrEqual(900);

      for (const vp of [
        { width: 1920, height: 1040 },
        { width: 2560, height: 1400 },
      ]) {
        const maten = berekenDesktopSpeeltafelMaten(vp.width, vp.height);
        expect(maten.cardWidthPx).toBeGreaterThan(82);
        expect(maten.cardHeightPx).toBeGreaterThan(128);
        expect(maten.biddingCardWidthPx).toBeGreaterThan(73);
        expect(maten.biddingCardHeightPx).toBeGreaterThan(114);
        expect(maten.geschatteTotaleHoogtePx).toBeLessThanOrEqual(vp.height);
      }
    });

    it('schaalt speelkaarten, windroos en handbreedte proportioneel mee op krappe 1080p/geschaalde/geresizede desktopvensters', () => {
      const scenarios = [
        { naam: '1920x1080 bij 125% Linux-scaling (1536x832)', width: 1536, height: 832, verwachtCompact: false },
        { naam: '1920x1080 geresized venster (1440x800)', width: 1440, height: 800, verwachtCompact: true },
        { naam: 'Laptop 1366x768 met taakbalk (1366x728)', width: 1366, height: 728, verwachtCompact: true },
        { naam: '1920x1080 bij 150% scaling (1280x720)', width: 1280, height: 720, verwachtCompact: true },
        { naam: 'Electron minimumhoogte desktop (1280x680)', width: 1280, height: 680, verwachtCompact: true },
      ];

      for (const s of scenarios) {
        const maten = berekenDesktopSpeeltafelMaten(s.width, s.height);
        // Sessie 410: door verborgen footer en xl:h-8 subbalk passen volle 82x128-kaarten op 1536x832
        expect(maten.isCompactDesktop, s.naam).toBe(s.verwachtCompact);
        if (s.verwachtCompact) {
          expect(maten.cardHeightPx, s.naam).toBeLessThan(128);
        } else {
          expect(maten.cardHeightPx, s.naam).toBeLessThanOrEqual(128);
        }
        expect(maten.cardWidthPx, s.naam).toBeLessThanOrEqual(82);
        expect(maten.cardWidthPx, s.naam).toBeGreaterThanOrEqual(50);
        expect(maten.geschatteTotaleHoogtePx, s.naam).toBeLessThanOrEqual(s.height);

        // 13 kaarten in 4 kleurgroepen passen volledig binnen de beschikbare lakenbreedte
        const stap = maten.cardWidthPx + maten.intraSuitOverlapPx;
        const totaleHandBreedte =
          4 * maten.cardWidthPx + 9 * stap + 3 * maten.suitGapPx;
        expect(totaleHandBreedte, s.naam).toBeLessThanOrEqual(maten.beschikbareHandBreedtePx);

        // Windroos + 2 zij-kolommen passen binnen de lakenbreedte
        expect(
          maten.windroosBreedtePx + 2 * maten.owDummyMaxRijBreedtePx,
          s.naam
        ).toBeLessThanOrEqual(maten.beschikbareHandBreedtePx + 32);
      }
    });

    it('schaalt ook een OW-dummy speeltafel (6 kaartrijen hoog) netjes binnen 1920x1080 en lagere vensters', () => {
      for (const vp of [
        { naam: '1920x1080 werkhoogte (1920x1040)', width: 1920, height: 1040 },
        { naam: '1920x1080 Electron 0.88 zoom (1636x1005)', width: 1636, height: 1005 },
        { naam: 'Desktop venster (1440x900)', width: 1440, height: 900 },
        { naam: 'Compact desktop venster (1280x720)', width: 1280, height: 720 },
      ]) {
        const maten = berekenDesktopSpeeltafelMaten(vp.width, vp.height, {
          hasOpenOwDummy: true,
        });
        expect(maten.geschatteTotaleHoogtePx, vp.naam).toBeLessThanOrEqual(vp.height);
        expect(maten.cardHeightPx, vp.naam).toBeLessThan(128);
        expect(maten.cardWidthPx, vp.naam).toBeGreaterThanOrEqual(41);
      }
    });
  });

  describe('2. PlayTable & GameTable renderen geschaalde bounds zonder transform: scale()-clipping', () => {
    it('schaalt PlayTable op desktop 1280x720 en 1440x800 zonder op hardgecodeerde 90x128px te blijven hangen', () => {
      const handen = maakTestHanden();
      const html720 = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <GameTable
            initialHanden={handen}
            initialBiedingen={VOLTOOIDE_NZ_BIEDINGEN}
            gever="Zuid"
            autoStartVeiling={false}
            initialBiedingBevestigd={true}
            viewportOverride={{ width: 1280, height: 720 }}
          />
        </I18nProvider>
      );

      const verwachteMaten = berekenDesktopSpeeltafelMaten(1280, 720);
      expect(html720).not.toContain('transform:scale(');
      expect(html720).not.toContain('width:90px;height:128px');
      expect(html720).toContain(
        `width:${verwachteMaten.cardWidthPx}px;height:${verwachteMaten.cardHeightPx}px`
      );

      // Ook op de windroos dezelfde geschaalde maat (uniform en zonder clipping)
      const windroosBlok =
        html720.split('data-testid="windroos-slag"')[1]?.split('data-seat-positie="rechts"')[0] ??
        '';
      expect(windroosBlok).toContain(
        `width:${verwachteMaten.windroosBreedtePx}px;height:${verwachteMaten.windroosHoogtePx}px`
      );
    });

    it('schaalt OW-dummy en Zuid identiek omlaag op 1920x1005 zodat de tafel niet van het scherm valt', () => {
      const handen = maakTestHanden();
      const htmlOw = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <PlayTable
            renderedInsideGameTable={true}
            huidigeSlag={[]}
            handSpeler={handen.Zuid}
            aanDeBeurt="Zuid"
            onSpeelKaart={() => {}}
            troef={Kleur.Schoppen}
            alleHanden={handen}
            contract="4♠ door Oost"
            leider="Oost"
            dummy="West"
            isDummyOpen={true}
            mensPositie="Zuid"
            isMobielOfTablet={false}
            containerBreedtePx={1636}
            containerHoogtePx={1005}
          />
        </I18nProvider>
      );

      const verwachteMaten = berekenDesktopSpeeltafelMaten(1636, 1005, {
        hasOpenOwDummy: true,
        renderedInsideGameTable: true,
      });
      const dummyBlok =
        htmlOw.split('data-testid="ow-dummy-4-rijen"')[1]?.split('data-testid="centrale-slag-box"')[0] ??
        '';
      const zuidBlok = htmlOw.split('data-testid="zuid-seat-hand"')[1] ?? '';
      expect(dummyBlok).toContain(
        `width:${verwachteMaten.cardWidthPx}px;height:${verwachteMaten.cardHeightPx}px`
      );
      expect(zuidBlok).toContain(
        `width:${verwachteMaten.cardWidthPx}px;height:${verwachteMaten.cardHeightPx}px`
      );
      expect(verwachteMaten.geschatteTotaleHoogtePx).toBeLessThanOrEqual(1005);
    });

    it('houdt de desktop biedhand op 1 enkele niet-wrappende rij en schaalt bij lagere vensterhoogte (1280x720)', () => {
      const handen = maakTestHanden();
      const htmlBieden720 = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <GameTable
            initialHanden={handen}
            initialBiedingen={[]}
            gever="Zuid"
            autoStartVeiling={false}
            viewportOverride={{ width: 1280, height: 720 }}
          />
        </I18nProvider>
      );

      const biedBlok = htmlBieden720.split('data-testid="zuid-biedhand-vergroot"')[1] ?? '';
      const verwachteMaten = berekenDesktopSpeeltafelMaten(1280, 720);
      expect(biedBlok).toContain('flex-nowrap');
      expect(biedBlok).toContain(
        `width:${verwachteMaten.biddingCardWidthPx}px;height:${verwachteMaten.biddingCardHeightPx}px`
      );
      expect(verwachteMaten.biddingCardHeightPx).toBeLessThan(114);
    });

    it('voorkomt verticale clipping op een versmald desktopvenster (< 1280px, bijv. 1150x600 en 1024x680 met OW-dummy)', () => {
      const handen = maakTestHanden();
      const htmlSmal = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <PlayTable
            renderedInsideGameTable={true}
            huidigeSlag={[]}
            handSpeler={handen.Zuid}
            aanDeBeurt="Zuid"
            onSpeelKaart={() => {}}
            troef={Kleur.Harten}
            alleHanden={handen}
            contract="4♥ door Zuid"
            leider="Zuid"
            dummy="Noord"
            isDummyOpen={true}
            mensPositie="Zuid"
            isMobielOfTablet={true}
            containerBreedtePx={1150}
            containerHoogtePx={600}
          />
        </I18nProvider>
      );

      const match = htmlSmal.match(/data-testid="zuid-seat-hand"[\s\S]*?width:(\d+)px;height:(\d+)px/);
      expect(match).not.toBeNull();
      const cardHeightPx = Number(match![2]);
      // Op 600px hoogte met 100dvh overflow-hidden moet 4 * cardHeightPx + vaste chrome (~284px) passen
      expect(cardHeightPx * 4 + 280).toBeLessThanOrEqual(600);

      // Ook de 13-kaarts waaier blijft binnen de lakenbreedte
      const waaier = berekenGegroepeerdeHandWaaier(1102, 13, 4, Number(match![1]), 10);
      expect(waaier.totaleRijBreedtePx).toBeLessThanOrEqual(1102);
    });
  });

  describe('3. Electron tweede monitor, vensterresize & display-metrics synchronisatie', () => {
    it('synchroniseert zoomFactor in electron/main.cjs bij moved, resized, maximize, unmaximize en display-metrics-changed', () => {
      const mainSrc = fs.readFileSync(path.resolve(process.cwd(), 'electron/main.cjs'), 'utf8');
      expect(mainSrc).toContain("win.on('moved'");
      expect(mainSrc).toContain("win.on('resized'");
      expect(mainSrc).toContain("win.on('maximize'");
      expect(mainSrc).toContain("win.on('unmaximize'");
      expect(mainSrc).toContain('display-metrics-changed');
    });

    it('luistert in useResponsiveSpeeltafelLayout ook op visualViewport resize voor directe reactie op zoomFactor-wijziging', () => {
      const layoutSrc = fs.readFileSync(
        path.resolve(process.cwd(), 'src/ui/responsiveLayout.ts'),
        'utf8'
      );
      expect(layoutSrc).toContain('visualViewport');
    });
  });
});
