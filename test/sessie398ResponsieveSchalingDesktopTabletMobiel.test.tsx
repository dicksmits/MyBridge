import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Kleur, Rang, type Card } from '../src/types/cards';
import { BodType, Kleur as BiedKleur, type Bid } from '../src/types/bidding';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { GameTable } from '../src/ui/components/GameTable';
import { PlayTable } from '../src/ui/components/PlayTable';
import { BiddingBox } from '../src/ui/components/BiddingBox';
import { Header } from '../src/ui/Header';
import App from '../src/App';
import {
  berekenDesktopSpeeltafelMaten,
  berekenGegroepeerdeHandWaaier,
  berekenMobielTabletBiedKaartBreedte,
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

describe('Sessie 398 — UI-responsiviteit en schaalverdeling op desktop (1920x1080 / 2560x1440), tablet en smartphone', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
  });

  describe('1. Desktop 1920x1080 (met browser-header & taakbalk) en 1440x900 baseline', () => {
    it('behoudt de vertrouwde 82x128px / 73x114px baseline op 1440x900', () => {
      const maten1440 = berekenDesktopSpeeltafelMaten(1440, 900);
      expect(maten1440.cardWidthPx).toBe(82);
      expect(maten1440.cardHeightPx).toBe(128);
      expect(maten1440.biddingCardWidthPx).toBe(73);
      expect(maten1440.biddingCardHeightPx).toBe(114);
      expect(maten1440.geschatteTotaleHoogtePx).toBeLessThanOrEqual(900);
    });

    it('past op 1920x1080 met browser-header en taakbalk (1920x920..960) ruim en zonder kaartverlies', () => {
      for (const vp of [
        { naam: '1920x1080 ruime browser-chrome + taakbalk (1920x920)', width: 1920, height: 920 },
        { naam: '1920x1080 standaard browser + taakbalk (1920x940)', width: 1920, height: 940 },
        { naam: '1920x1080 slanke chrome (1920x960)', width: 1920, height: 960 },
      ]) {
        const maten = berekenDesktopSpeeltafelMaten(vp.width, vp.height);
        expect(maten.geschatteTotaleHoogtePx, vp.naam).toBeLessThanOrEqual(vp.height);
        expect(maten.cardWidthPx, vp.naam).toBeGreaterThanOrEqual(82);
        expect(maten.cardHeightPx, vp.naam).toBeGreaterThanOrEqual(128);
        // Biedkaarten benutten op 1080p desktop meer ruimte dan de oude 73x114px
        expect(maten.biddingCardWidthPx, vp.naam).toBeGreaterThanOrEqual(82);
        expect(maten.biddingCardHeightPx, vp.naam).toBeGreaterThanOrEqual(128);
        // Bredere lakenbreedte voorkomt onnodige horizontale prop bij 13 kaarten
        expect(maten.beschikbareHandBreedtePx, vp.naam).toBeGreaterThanOrEqual(1200);

        const waaier13 = berekenGegroepeerdeHandWaaier(
          maten.beschikbareHandBreedtePx,
          13,
          4,
          maten.biddingCardWidthPx,
          maten.suitGapPx
        );
        expect(waaier13.totaleRijBreedtePx, vp.naam).toBeLessThanOrEqual(
          maten.beschikbareHandBreedtePx
        );
      }
    });

    it('houdt ook met open OW-dummy (6 kaartrijen) op 1920x940 goed leesbare kaarten en ruime zijkolommen binnen het viewport', () => {
      const matenOw = berekenDesktopSpeeltafelMaten(1920, 940, {
        hasOpenOwDummy: true,
      });
      expect(matenOw.geschatteTotaleHoogtePx).toBeLessThanOrEqual(940);
      expect(matenOw.cardWidthPx).toBeGreaterThanOrEqual(66);
      expect(matenOw.cardHeightPx).toBeGreaterThanOrEqual(102);
      expect(matenOw.owDummyMaxRijBreedtePx).toBeGreaterThanOrEqual(360);
    });
  });

  describe('2. Hoge resolutie desktop (2560x1440) inclusief biedscherm en speeltafel', () => {
    it('schaalt speelkaarten én biedkaarten merkbaar groter op 2560x1300 en 2560x1400', () => {
      for (const vp of [
        { naam: '2560x1440 met browser-header en taakbalk (2560x1300)', width: 2560, height: 1300 },
        { naam: '2560x1440 gemaximaliseerd (2560x1400)', width: 2560, height: 1400 },
      ]) {
        const maten = berekenDesktopSpeeltafelMaten(vp.width, vp.height);
        expect(maten.geschatteTotaleHoogtePx, vp.naam).toBeLessThanOrEqual(vp.height);
        expect(maten.cardWidthPx, vp.naam).toBeGreaterThanOrEqual(105);
        expect(maten.cardHeightPx, vp.naam).toBeGreaterThanOrEqual(164);
        expect(maten.biddingCardWidthPx, vp.naam).toBeGreaterThanOrEqual(103);
        expect(maten.biddingCardHeightPx, vp.naam).toBeGreaterThanOrEqual(160);
        expect(maten.beschikbareHandBreedtePx, vp.naam).toBeGreaterThanOrEqual(1400);

        const matenOw = berekenDesktopSpeeltafelMaten(vp.width, vp.height, {
          hasOpenOwDummy: true,
        });
        expect(matenOw.geschatteTotaleHoogtePx, `${vp.naam} (OW-dummy)`).toBeLessThanOrEqual(
          vp.height
        );
        expect(matenOw.cardWidthPx, `${vp.naam} (OW-dummy)`).toBeGreaterThanOrEqual(91);
        expect(matenOw.cardHeightPx, `${vp.naam} (OW-dummy)`).toBeGreaterThanOrEqual(142);
      }
    });

    it('rendert op 2560x1320 daadwerkelijk grotere kaarten in zowel het biedscherm als op de speeltafel', () => {
      const handen = maakTestHanden();
      const maten2560 = berekenDesktopSpeeltafelMaten(2560, 1320);

      const biedHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <GameTable
            initialHanden={handen}
            initialBiedingen={[]}
            gever="Zuid"
            autoStartVeiling={false}
            viewportOverride={{ width: 2560, height: 1320 }}
          />
        </I18nProvider>
      );

      const biedBlok = biedHtml.split('data-testid="zuid-biedhand-vergroot"')[1] ?? '';
      expect(biedBlok).toContain(
        `width:${maten2560.biddingCardWidthPx}px;height:${maten2560.biddingCardHeightPx}px`
      );
      expect(biedBlok).not.toContain('width:80px;height:114px');
      // Biedbox blijft compact op 2xl schermen en biedverloop volgt exact dezelfde hoogte
      expect(biedHtml).toContain('h-[30px]');
      expect(biedHtml).toContain('lg:absolute lg:inset-0');
      expect(biedHtml).toContain('flex-1');

      const speelHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <GameTable
            initialHanden={handen}
            initialBiedingen={VOLTOOIDE_NZ_BIEDINGEN}
            gever="Zuid"
            autoStartVeiling={false}
            initialBiedingBevestigd={true}
            viewportOverride={{ width: 2560, height: 1320 }}
          />
        </I18nProvider>
      );
      expect(speelHtml).toContain(
        `width:${maten2560.cardWidthPx}px;height:${maten2560.cardHeightPx}px`
      );
      expect(speelHtml).toContain('2xl:max-w-[1700px]');
    });
  });

  describe('3. Tablet (landscape & portrait) en smartphone comfort & klik-/tikdoelen', () => {
    it('geeft op tablet landscape en portrait ruimere biedkaarten terwijl smartphone landscape compact blijft', () => {
      const tabletLandscape1024 = berekenMobielTabletBiedKaartBreedte(1024, 768, false);
      const tabletLandscape1180 = berekenMobielTabletBiedKaartBreedte(1180, 820, false);
      const tabletPortrait768 = berekenMobielTabletBiedKaartBreedte(768, 1024, false);
      const phoneLandscape = berekenMobielTabletBiedKaartBreedte(844, 390, true);
      const phonePortrait = berekenMobielTabletBiedKaartBreedte(390, 844, false);

      expect(tabletLandscape1024).toBeGreaterThanOrEqual(74);
      expect(tabletLandscape1180).toBeGreaterThanOrEqual(78);
      expect(tabletPortrait768).toBeGreaterThanOrEqual(74);
      expect(phoneLandscape).toBeLessThanOrEqual(42);
      expect(phoneLandscape).toBeGreaterThanOrEqual(34);
      expect(phonePortrait).toBeGreaterThanOrEqual(56);
    });

    it('gebruikt op smartphone portrait en tablet comfortabele touch-knoppen (h-10) in compacte BiddingBox, en behoudt h-8 op zeer lage smartphone-landscape', () => {
      const portraitHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <BiddingBox
            huidigeBiedingHistorie={[]}
            aanDeBeurt="Zuid"
            gever="Zuid"
            onDoeBod={() => {}}
            isFloatingLaken={true}
            isCompactLandscape={false}
            isLandscapeLayout={false}
          />
        </I18nProvider>
      );
      expect(portraitHtml).toContain('data-testid="bidding-box-compact-rows"');
      expect(portraitHtml).toContain('h-10');
      expect(portraitHtml).toContain('sm:max-w-xl');

      const tabletLandscapeHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <BiddingBox
            huidigeBiedingHistorie={[]}
            aanDeBeurt="Zuid"
            gever="Zuid"
            onDoeBod={() => {}}
            isFloatingLaken={true}
            isCompactLandscape={false}
            isLandscapeLayout={true}
          />
        </I18nProvider>
      );
      expect(tabletLandscapeHtml).toContain('h-10');
      expect(tabletLandscapeHtml).toContain('lg:max-w-4xl');

      const phoneLandscapeHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <BiddingBox
            huidigeBiedingHistorie={[]}
            aanDeBeurt="Zuid"
            gever="Zuid"
            onDoeBod={() => {}}
            isFloatingLaken={true}
            isCompactLandscape={true}
            isLandscapeLayout={true}
          />
        </I18nProvider>
      );
      expect(phoneLandscapeHtml).toContain('h-8');
    });

    it('voorkomt afsnijding van biedknoppen op korte smartphones (375x667) en houdt open OW-dummy binnen smalle smartphone-breedtes (360px / 390px)', () => {
      const handen = maakTestHanden();

      const biedPhoneHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <GameTable
            initialHanden={handen}
            initialBiedingen={[
              {
                type: BodType.Bod,
                niveau: 2,
                kleur: BiedKleur.Klaveren,
                speler: 'north',
                alert: true,
                uitleg: 'Sterke mancheforcing opening',
              },
            ]}
            gever="Noord"
            autoStartVeiling={false}
            viewportOverride={{ width: 375, height: 667 }}
          />
        </I18nProvider>
      );
      const floatingTag =
        biedPhoneHtml.match(/<div[^>]*data-testid="floating-laken-bidding-box"[^>]*>/)?.[0] ?? '';
      expect(floatingTag).toContain('overflow-y-auto');
      expect(biedPhoneHtml).toContain('data-testid="bidding-history-alert-badge"');
      expect(biedPhoneHtml).not.toContain('data-testid="bidding-alerts-tray"');

      // Smartphone portrait met open OW-dummy: windroos + OW-dummy + tegenstander passen binnen 360px en 390px
      for (const vp of [
        { naam: 'Compacte Android portrait (360x740)', width: 360, height: 740 },
        { naam: 'iPhone portrait (390x844)', width: 390, height: 844 },
      ]) {
        const playHtml = renderToStaticMarkup(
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
              isMobielOfTablet={true}
              containerBreedtePx={vp.width}
              containerHoogtePx={vp.height}
            />
          </I18nProvider>
        );
        const windroosMatch = playHtml.match(
          /data-testid="windroos-slag"[^>]*style="width:(\d+)px;height:(\d+)px"/
        );
        expect(windroosMatch, vp.naam).not.toBeNull();
        const windroosBreedtePx = Number(windroosMatch![1]);
        // Windroos laat minimaal 168px over voor open OW-dummy + gesloten Oost-hand + marges
        expect(windroosBreedtePx + 168, vp.naam).toBeLessThanOrEqual(vp.width);
      }

      // Geometrie-validatie op alle nieuwe/bestaande tablet- en smartphone-viewports
      for (const vp of [
        { width: 360, height: 740 },
        { width: 375, height: 667 },
        { width: 390, height: 844 },
        { width: 412, height: 915 },
        { width: 844, height: 390 },
        { width: 768, height: 1024 },
        { width: 1024, height: 768 },
        { width: 1180, height: 820 },
      ]) {
        for (const fase of ['bidding', 'playing', 'scored'] as const) {
          const layout = berekenResponsiveSpeeltafelLayout(vp.width, vp.height, fase);
          const validatie = valideerViewportGeometrie(layout);
          expect(validatie.geenVerticaleScroll).toBe(true);
          expect(validatie.binnenViewport).toBe(true);
          expect(validatie.geenOverlap).toBe(true);
        }
      }
    });
  });

  describe('4. Verfijnde 1920x1080 biedscherm-verhoudingen (compacte chrome, gebalanceerde BiddingBox en ruimere SOUTH-hand)', () => {
    it('verkleint verticale overhead in Header, compacte topbar en footer op de actieve speeltafel zonder overige schermen aan te tasten', () => {
      const speeltafelHeaderHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <Header
            actieveTab="speeltafel"
            onTabWissel={() => {}}
            isSpeeltafelActief={true}
            onNieuwSpel={() => {}}
          />
        </I18nProvider>
      );
      expect(speeltafelHeaderHtml).toContain('py-1');
      expect(speeltafelHeaderHtml).toContain('min-h-[34px]');

      const hubHeaderHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <Header
            actieveTab="spelen"
            onTabWissel={() => {}}
            isStartscherm={true}
          />
        </I18nProvider>
      );
      expect(hubHeaderHtml).toContain('min-h-[40px]');

      const appSpeeltafelHtml = renderToStaticMarkup(
        <App initieleTab="speeltafel" initieleSpeelModus="tafel" />
      );
      expect(appSpeeltafelHtml).toContain('xl:py-1 2xl:py-1');
      const footerTag =
        appSpeeltafelHtml.match(/<footer[^>]*data-testid="app-footer"[^>]*>/)?.[0] ?? '';
      expect(footerTag).toContain('hidden');

      const handen = maakTestHanden();
      const desktopTafelHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <GameTable
            initialHanden={handen}
            initialBiedingen={[]}
            gever="Zuid"
            autoStartVeiling={false}
            viewportOverride={{ width: 1920, height: 960 }}
          />
        </I18nProvider>
      );
      const topbarTag =
        desktopTafelHtml.match(/<div[^>]*data-testid="speeltafel-compact-topbar"[^>]*>/)?.[0] ?? '';
      expect(topbarTag).toContain('xl:h-8');
    });

    it('geeft desktop BiddingBox (kleine & standaard variant) en Auction History compacte, gecentreerde proporties zonder loze ruimte', () => {
      const compactDesktopHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <BiddingBox
            huidigeBiedingHistorie={[]}
            aanDeBeurt="Zuid"
            gever="Zuid"
            onDoeBod={() => {}}
            isFloatingLaken={false}
            biedboxWeergave="compact"
          />
        </I18nProvider>
      );
      const compactBoxTag =
        compactDesktopHtml.match(/<div[^>]*data-testid="bidding-box-compact"[^>]*>/)?.[0] ?? '';
      expect(compactBoxTag).toContain('max-w-[860px]');
      expect(compactBoxTag).toContain('xl:max-w-[880px]');
      expect(compactBoxTag).toContain('mx-auto');
      // Desktop compacte knoppen gebruiken compacte muishoogte (geen 44px touch-knop)
      expect(compactDesktopHtml).toContain('h-8 xl:h-9');
      expect(compactDesktopHtml).not.toContain('sm:h-11');

      const compactScrollTag =
        compactDesktopHtml.match(
          /<div[^>]*data-testid="bidding-history-scroll-container"[^>]*>/
        )?.[0] ?? '';
      expect(compactScrollTag).toContain('h-36');
      expect(compactScrollTag).toContain('sm:h-40');
      expect(compactScrollTag).toContain('max-h-44');

      const standaardDesktopHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <BiddingBox
            huidigeBiedingHistorie={[]}
            aanDeBeurt="Zuid"
            gever="Zuid"
            onDoeBod={() => {}}
            isFloatingLaken={false}
            biedboxWeergave="uitgeklapt"
          />
        </I18nProvider>
      );
      const standaardBoxTag =
        standaardDesktopHtml.match(/<div[^>]*data-testid="bidding-box-compact"[^>]*>/)?.[0] ?? '';
      expect(standaardBoxTag).toContain('max-w-[940px]');
      expect(standaardBoxTag).toContain('2xl:max-w-[1000px]');
      expect(standaardBoxTag).toContain('mx-auto');

      const standaardScrollTag =
        standaardDesktopHtml.match(
          /<div[^>]*data-testid="bidding-history-scroll-container"[^>]*>/
        )?.[0] ?? '';
      expect(standaardScrollTag).toContain('flex-1');
      expect(standaardScrollTag).toContain('min-h-0');
    });

    it('schaalt SOUTH-biedkaarten op 1920x960..1040 en 2560x1320..1400 merkbaar groter met zowel breedte als hoogte, en verwijdert loze groene marge rond het handvak', () => {
      const m1920_920 = berekenDesktopSpeeltafelMaten(1920, 920);
      const m1920_960 = berekenDesktopSpeeltafelMaten(1920, 960);
      const m1920_1040 = berekenDesktopSpeeltafelMaten(1920, 1040);
      const m2560_1320 = berekenDesktopSpeeltafelMaten(2560, 1320);
      const m2560_1400 = berekenDesktopSpeeltafelMaten(2560, 1400);

      // 1920x960 (1080p browser zonder taskbar + met bookmarkbalk) schaalt duidelijk ruimer dan 97px
      expect(m1920_960.biddingCardWidthPx).toBeGreaterThanOrEqual(95);
      expect(m1920_960.biddingCardHeightPx).toBeGreaterThanOrEqual(148);
      expect(m1920_1040.biddingCardWidthPx).toBeGreaterThanOrEqual(m1920_960.biddingCardWidthPx);
      expect(m1920_960.biddingCardWidthPx).toBeGreaterThanOrEqual(m1920_920.biddingCardWidthPx);
      expect(m2560_1320.biddingCardWidthPx).toBeGreaterThanOrEqual(112);
      expect(m2560_1320.biddingCardHeightPx).toBeGreaterThanOrEqual(174);
      expect(m2560_1400.biddingCardWidthPx).toBeGreaterThanOrEqual(m2560_1320.biddingCardWidthPx);

      const handen = maakTestHanden();
      const biedHtml1080 = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <GameTable
            initialHanden={handen}
            initialBiedingen={[]}
            gever="Zuid"
            autoStartVeiling={false}
            viewportOverride={{ width: 1920, height: 960 }}
          />
        </I18nProvider>
      );
      const zuidTag =
        biedHtml1080.match(/<div[^>]*data-testid="zuid-biedhand-vergroot"[^>]*>/)?.[0] ?? '';
      expect(zuidTag).toContain('w-full');
      expect(zuidTag).toContain('max-w-[1700px]');
      expect(zuidTag).toContain('mx-auto');
      expect(zuidTag).not.toContain('p-4 space-y-2.5');
      const biedBlok = biedHtml1080.split('data-testid="zuid-biedhand-vergroot"')[1] ?? '';
      expect(biedBlok).not.toContain('2xl:p-3.5');
      expect(biedBlok).toContain(
        `width:${m1920_960.biddingCardWidthPx}px;height:${m1920_960.biddingCardHeightPx}px`
      );
    });
  });
});
