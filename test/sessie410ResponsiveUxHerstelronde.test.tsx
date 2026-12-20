import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import App from '../src/App';
import { GameTable } from '../src/ui/components/GameTable';
import {
  BiddingBox,
  getDesktopBiedPaneelContainerClass,
} from '../src/ui/components/BiddingBox';
import { BiddingHistory } from '../src/ui/components/BiddingHistory';
import { PlayTable, DichteKaart } from '../src/ui/components/PlayTable';
import { Card } from '../src/ui/Card';
import {
  berekenIntraSuitKaartOverlapPx,
  berekenDummyRijOverlap,
  berekenDesktopSpeeltafelMaten,
} from '../src/ui/responsiveLayout';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { DEFAULT_PREFERENCES, savePreferences } from '../src/utils/playerPreferences';
import { userPreferencesStore } from '../src/stores/userPreferencesStore';
import { BodType, Kleur as BiedKleur, type Bid } from '../src/types/bidding';
import { Kleur, Rang, type Kaart } from '../src/types/cards';

const maakHand = (offset: number): Kaart[] => {
  const kleuren = [Kleur.Schoppen, Kleur.Harten, Kleur.Ruiten, Kleur.Klaveren];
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
  const alle: Kaart[] = [];
  for (const r of rangen) {
    for (const k of kleuren) {
      alle.push({ kleur: k, rang: r });
    }
  }
  return alle.slice(offset * 13, (offset + 1) * 13);
};

const testHanden = {
  Noord: maakHand(0),
  Oost: maakHand(1),
  Zuid: maakHand(2),
  West: maakHand(3),
};

describe('Sessie 410 — Responsive UX-herstelronde (biedscherm, speeltafel & chroom)', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
    savePreferences({ ...DEFAULT_PREFERENCES });
    userPreferencesStore.werkVoorkeurenBij({ ...DEFAULT_PREFERENCES });
  });

  describe('1. Biedscherm: begrensde kolombreedtes, balans, compacte 7×5-raster & on-demand alerts', () => {
    it('begrenst desktop biedpaneelbreedte op gecentreerde container zonder eindeloos oprekken', () => {
      const compactCls = getDesktopBiedPaneelContainerClass(true);
      const standaardCls = getDesktopBiedPaneelContainerClass(false);

      expect(compactCls).toContain('mx-auto');
      expect(standaardCls).toContain('mx-auto');
      expect(standaardCls).toContain('max-w-[940px]');
      expect(standaardCls).toContain('2xl:max-w-[1000px]');
      expect(standaardCls).not.toContain('xl:max-w-6xl');
      expect(standaardCls).toContain('lg:grid-cols-[minmax(340px,460px)_minmax(360px,460px)]');
    });

    it('houdt veilinghistorie links en biedbox rechts als fallback ook in GameTable', () => {
      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <GameTable
            initialHanden={testHanden}
            initialBiedingen={[{ type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout }]}
            gever="Zuid"
            autoStartVeiling={false}
            viewportOverride={{ width: 1536, height: 864 }}
          />
        </I18nProvider>
      );
      const histIdx = html.indexOf('data-testid="bidding-history-table"');
      const ctrlIdx = html.indexOf('data-testid="bidding-box-controls-column"');
      expect(histIdx).toBeGreaterThan(-1);
      expect(ctrlIdx).toBeGreaterThan(histIdx);
      expect(html).toContain('data-testid="biedbox-wissel-positie-btn"');
    });

    it('geeft het 7×5-raster compacte rijhoogtes (h-[30px]) en lijnt PAS/X/XX strak op één lijn uit', () => {
      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <BiddingBox
            huidigeBiedingHistorie={[]}
            aanDeBeurt="Zuid"
            gever="Zuid"
            onDoeBod={() => {}}
            biedboxWeergave="uitgeklapt"
            viewportBreedte={1536}
            viewportHoogte={864}
          />
        </I18nProvider>
      );
      expect(html).toContain('h-[30px]');
      expect(html).toContain('data-testid="bidding-box-actierij"');
    });

    it('behoudt alert-markering met vaste 1/4-kolommen in veilinghistorie zonder blijvende alert-tekst', () => {
      const biedingen: Bid[] = [
        { type: BodType.Bod, niveau: 1, kleur: BiedKleur.SansAtout },
        { type: BodType.Bod, niveau: 2, kleur: BiedKleur.Klaveren, alert: true, uitleg: 'Stayman conventie' },
      ];
      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <BiddingHistory biedingen={biedingen} gever="Noord" aanDeBeurt="Zuid" />
        </I18nProvider>
      );
      expect(html).toContain('table-fixed');
      expect(html).toContain('w-1/4');
      expect(html).toContain('data-testid="bidding-history-alert-badge"');
      expect(html).not.toContain('data-testid="bidding-alerts-tray"');
      expect(html).not.toContain('>Stayman conventie<');
    });
  });

  describe('2. Kaarten, overlap zonder afgesneden indices, rustig slagvak & card-backs', () => {
    it('houdt voldoende zichtbare indexstrook bij overlap (desktop >= 36% kaartbreedte) en in dummy', () => {
      const overlap82 = berekenIntraSuitKaartOverlapPx({
        kaartWeergaveModus: 'overlappend',
        cardWidthPx: 82,
        waaierOverlapPx: -18,
        standaardDesktopOverlapPx: -22,
        isMobielOfTablet: false,
      });
      const zichtbaar82 = 82 + overlap82;
      expect(zichtbaar82).toBeGreaterThanOrEqual(30);

      // Ook bij bredere kaart (110px op 2560px) blijft >= 36% zichtbaar
      const overlap110 = berekenIntraSuitKaartOverlapPx({
        kaartWeergaveModus: 'overlappend',
        cardWidthPx: 110,
        waaierOverlapPx: -20,
        standaardDesktopOverlapPx: -20,
        isMobielOfTablet: false,
      });
      expect(110 + overlap110).toBeGreaterThanOrEqual(Math.round(110 * 0.36));

      // Dummy-rij overlap respecteert leesbare indexstrook als breedte het toelaat
      const dummyOverlap = berekenDummyRijOverlap(360, 5, 73);
      expect(73 + dummyOverlap).toBeGreaterThanOrEqual(25);
    });

    it('geeft SVG-kaarten dieper contrast en vettere fallback-indices', () => {
      const cardHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <Card kaart={{ kleur: Kleur.Harten, rang: Rang.Heer }} customDimensions={{ widthPx: 82, heightPx: 128 }} />
        </I18nProvider>
      );
      expect(cardHtml).toContain('contrast-[1.06]');
      expect(cardHtml).toContain('saturate-[1.12]');
      expect(cardHtml).toContain('font-black');
    });

    it('vervangt stippellijnen in het centrale slagvak door een subtiel, rustig kader', () => {
      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <PlayTable
            huidigeSlag={[{ speler: 'Noord', kaart: { kleur: Kleur.Schoppen, rang: Rang.Aas } }]}
            handSpeler={testHanden.Zuid}
            aanDeBeurt="Zuid"
            onSpeelKaart={() => {}}
            alleHanden={testHanden}
            contractKort="3SA (Z)"
            boardNumber={1}
            vulnerability="None"
            isMobielOfTablet={false}
          />
        </I18nProvider>
      );
      const windroosBlok =
        html.split('data-testid="windroos-slag"')[1]?.split('data-testid="centrale-slag-actiestrook"')[0] ?? '';
      expect(windroosBlok).not.toContain('border-dashed');
      expect(windroosBlok).toContain('ring-white/15');
      expect(html).toContain('data-testid="laken-hoek-slagen-badge"');
    });

    it('maakt kaartachterkanten (DichteKaart) rustiger met duidelijk randcontrast', () => {
      const rugHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <DichteKaart size="sm" customDimensions={{ widthPx: 50, heightPx: 77 }} />
        </I18nProvider>
      );
      expect(rugHtml).toContain('ring-1');
      expect(rugHtml).toContain('saturate-[0.82]');
    });
  });

  describe('3. Chroom & schaling op #spelen/tafel (compacte subbalk, verborgen footer & extra ruimte)', () => {
    it('verbergt de footerbalk op de actieve tafelweergave (#spelen/tafel) maar toont hem op overige schermen', () => {
      const tafelHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <App initieleTab="speeltafel" initieleSpeelModus="tafel" />
        </I18nProvider>
      );
      const tafelFooterTag =
        tafelHtml.match(/<footer[^>]*data-testid="app-footer"[^>]*>/)?.[0] ?? '';
      expect(tafelFooterTag).toContain('hidden');

      const startHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <App initieleTab="spelen" initieleSpeelModus="hub" />
        </I18nProvider>
      );
      const startFooterTag =
        startHtml.match(/<footer[^>]*data-testid="app-footer"[^>]*>/)?.[0] ?? '';
      expect(startFooterTag).not.toMatch(/(?:^|\s)hidden(?:\s|"|$)/);
    });

    it('maakt de subbalk compacter op desktop (xl:h-8) en rekent op de vrijgekomen footer-ruimte', () => {
      const desktopTafelHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <GameTable
            initialHanden={testHanden}
            initialBiedingen={[]}
            gever="Zuid"
            autoStartVeiling={false}
            viewportOverride={{ width: 1536, height: 864 }}
          />
        </I18nProvider>
      );
      const topbarTag =
        desktopTafelHtml.match(/<div[^>]*data-testid="speeltafel-compact-topbar"[^>]*>/)?.[0] ?? '';
      expect(topbarTag).toContain('xl:h-8');

      // Ultrawide 2560px blijft gecentreerd met begrensde kaart/container-proporties
      const maten2560 = berekenDesktopSpeeltafelMaten(2560, 1440, { renderedInsideGameTable: true });
      const maten1536 = berekenDesktopSpeeltafelMaten(1536, 864, { renderedInsideGameTable: true });
      expect(maten1536.biddingCardHeightPx).toBeGreaterThanOrEqual(96);
      expect(maten2560.beschikbareHandBreedtePx).toBeLessThanOrEqual(1880);
    });
  });
});
