import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import App from '../src/App';
import { GameTable } from '../src/ui/components/GameTable';
import {
  BiddingBox,
  getDesktopBiedPaneelContainerClass,
} from '../src/ui/components/BiddingBox';
import { PlayTable } from '../src/ui/components/PlayTable';
import { berekenDesktopSpeeltafelMaten } from '../src/ui/responsiveLayout';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { DEFAULT_PREFERENCES, savePreferences } from '../src/utils/playerPreferences';
import { userPreferencesStore } from '../src/stores/userPreferencesStore';
import { BodType, Kleur as BiedKleur } from '../src/types/bidding';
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

describe('Sessie 411 — Schermruimte beter benutten & kaarten opschalen (1920×1080+)', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
    savePreferences({ ...DEFAULT_PREFERENCES });
    userPreferencesStore.werkVoorkeurenBij({ ...DEFAULT_PREFERENCES });
  });

  describe('1. Biedscherm: bredere container, grotere handbalk & opgeschaalde biedkaarten', () => {
    it('verruimt de biedpaneelcontainer voor 1920×1080+ met begrensde max-width en behouden wisselrichting', () => {
      const rechts = getDesktopBiedPaneelContainerClass(false, true);
      const links = getDesktopBiedPaneelContainerClass(false, false);
      const compact = getDesktopBiedPaneelContainerClass(true, true);

      expect(rechts).toContain('mx-auto');
      expect(rechts).toContain('2xl:max-w-[1000px]');
      expect(rechts).toContain('lg:grid-cols-[minmax(340px,460px)_minmax(360px,460px)]');
      expect(links).toContain('lg:grid-cols-[minmax(360px,460px)_minmax(340px,460px)]');
      expect(compact).toContain('xl:max-w-[880px]');
    });

    it('schaalt de biedknoppen op hoge 1920×1080+ schermen groter en behoudt vaste balans met veiling links', () => {
      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <BiddingBox
            huidigeBiedingHistorie={[
              { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Harten, alert: true, uitleg: '5+ harten' },
            ]}
            aanDeBeurt="Zuid"
            gever="Zuid"
            onDoeBod={() => {}}
            biedboxWeergave="uitgeklapt"
            viewportBreedte={1920}
            viewportHoogte={1080}
          />
        </I18nProvider>
      );
      const histIdx = html.indexOf('data-testid="bidding-history-table"');
      const ctrlIdx = html.indexOf('data-testid="bidding-box-controls-column"');
      expect(histIdx).toBeGreaterThan(-1);
      expect(ctrlIdx).toBeGreaterThan(histIdx);
      expect(html).toContain('min-width:1800px');
      expect(html).toContain('h-[40px]');
      expect(html).not.toContain('>5+ harten<');
    });

    it('geeft de groene biedhandbalk onderaan meer hoogte met fors opgeschaalde Zuid-kaarten op 1920×1080 en 1536×864', () => {
      const maten1440 = berekenDesktopSpeeltafelMaten(1440, 900);
      const maten1536 = berekenDesktopSpeeltafelMaten(1536, 864);
      const maten1920 = berekenDesktopSpeeltafelMaten(1920, 1080);
      const maten2560 = berekenDesktopSpeeltafelMaten(2560, 1440);

      // 1440×900 baseline blijft exact intact
      expect(maten1440.biddingCardWidthPx).toBe(73);
      expect(maten1440.biddingCardHeightPx).toBe(114);

      // 1536×864 (1920×1080 @ 125%) en 1920×1080 krijgen fors grotere biedkaarten
      expect(maten1536.biddingCardHeightPx).toBeGreaterThanOrEqual(136);
      expect(maten1920.biddingCardHeightPx).toBeGreaterThanOrEqual(200);
      expect(maten2560.biddingCardHeightPx).toBeGreaterThanOrEqual(maten1920.biddingCardHeightPx);

      const html1920 = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <GameTable
            initialHanden={testHanden}
            initialBiedingen={[]}
            gever="Zuid"
            autoStartVeiling={false}
            viewportOverride={{ width: 1920, height: 1080 }}
          />
        </I18nProvider>
      );
      const biedBlok = html1920.split('data-testid="zuid-biedhand-vergroot"')[1]?.slice(0, 2400) ?? '';
      expect(biedBlok).toContain('clamp(');
      expect(html1920).toContain(
        `width:${maten1920.biddingCardWidthPx}px;height:${maten1920.biddingCardHeightPx}px`
      );
    });
  });

  describe('2. Speeltafel & chroom: grotere kaarten, proportionele ruggen, ruimer slagvak & minder loze ruimte', () => {
    it('schaalt speelkaarten, slagvak-gaps en gesloten ruggen proportioneel op 1920×1080 en 2560×1440 met behoud van 1440×900 baseline', () => {
      const m1440 = berekenDesktopSpeeltafelMaten(1440, 900);
      const m1920_1040 = berekenDesktopSpeeltafelMaten(1920, 1040);
      const m1920_1080 = berekenDesktopSpeeltafelMaten(1920, 1080);
      const m2560 = berekenDesktopSpeeltafelMaten(2560, 1440);

      // Baseline 1440×900
      expect(m1440.cardWidthPx).toBe(82);
      expect(m1440.cardHeightPx).toBe(128);
      expect(m1440.geslotenKaartDims).toEqual({ widthPx: 39, heightPx: 60 });

      // 1920×1040 en 1920×1080 fors groter en ruimer slagvak, nog steeds binnen viewport
      expect(m1920_1040.cardHeightPx).toBeGreaterThanOrEqual(170);
      expect(m1920_1040.geschatteTotaleHoogtePx).toBeLessThanOrEqual(1040);
      expect(m1920_1080.cardHeightPx).toBeGreaterThanOrEqual(180);
      expect(m1920_1080.geschatteTotaleHoogtePx).toBeLessThanOrEqual(1080);
      expect(m1920_1080.windroosGapX).toBeGreaterThanOrEqual(22);
      expect(m1920_1080.windroosGapY).toBeGreaterThanOrEqual(14);
      expect(m1920_1080.geslotenKaartDims.heightPx).toBeGreaterThanOrEqual(95);

      // Ultrawide 2560×1440 blijft begrensd en in verhouding
      expect(m2560.cardHeightPx).toBeGreaterThanOrEqual(205);
      expect(m2560.geschatteTotaleHoogtePx).toBeLessThanOrEqual(1440);
      expect(m2560.beschikbareHandBreedtePx).toBeLessThanOrEqual(1880);
    });

    it('laat PlayTable en App-main breder benutten met clamp-lakenhoogte, West/Oost naar buiten en grotere kaartachterkanten', () => {
      const m1920 = berekenDesktopSpeeltafelMaten(1920, 1080, { renderedInsideGameTable: true });
      const htmlPlay = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <PlayTable
            renderedInsideGameTable={true}
            huidigeSlag={[{ speler: 'Noord', kaart: { kleur: Kleur.Schoppen, rang: Rang.Aas } }]}
            handSpeler={testHanden.Zuid}
            aanDeBeurt="Zuid"
            onSpeelKaart={() => {}}
            alleHanden={testHanden}
            contractKort="3SA (Z)"
            leider="Zuid"
            dummy="Noord"
            mensPositie="Zuid"
            isMobielOfTablet={false}
            containerBreedtePx={1920}
            containerHoogtePx={1080}
          />
        </I18nProvider>
      );

      expect(htmlPlay).toContain('2xl:max-w-[1700px]');
      expect(htmlPlay).toContain('min-[2100px]:max-w-[1880px]');
      expect(htmlPlay).toContain('min-h-[clamp(');
      expect(htmlPlay).toContain('2xl:pr-10');
      expect(htmlPlay).toContain('2xl:pl-10');
      expect(htmlPlay).toContain(
        `width:${m1920.geslotenKaartDims.widthPx}px;height:${m1920.geslotenKaartDims.heightPx}px`
      );

      const appHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <App initieleTab="speeltafel" initieleSpeelModus="tafel" />
        </I18nProvider>
      );
      expect(appHtml).toContain('2xl:max-w-[1780px]');
      expect(appHtml).toContain('min-[2100px]:max-w-[1960px]');
    });
  });

  describe('3. Vervolg 411: kaarten schuiven niet naar elkaar toe bij het spelen', () => {
    it('behoudt vaste kaartslots (invisible placeholders) en constante overlap wanneer een kaart uit Zuid, Noord of OW-dummy wordt gespeeld', () => {
      const volledigeDeal = {
        north: testHanden.Noord,
        east: testHanden.Oost,
        south: testHanden.Zuid,
        west: testHanden.West,
      };
      const zuidNaKaart = testHanden.Zuid.slice(1);
      const noordNaKaart = testHanden.Noord.slice(1);
      const gespeeldeZuidKaart = testHanden.Zuid[0];
      const gespeeldeNoordKaart = testHanden.Noord[0];

      const htmlVoor = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <PlayTable
            renderedInsideGameTable={true}
            huidigeSlag={[]}
            handSpeler={testHanden.Zuid}
            aanDeBeurt="Zuid"
            onSpeelKaart={() => {}}
            alleHanden={testHanden}
            deal={volledigeDeal}
            contractKort="3SA (Z)"
            leider="Zuid"
            dummy="Noord"
            isDummyOpen={true}
            mensPositie="Zuid"
            isMobielOfTablet={false}
            containerBreedtePx={1920}
            containerHoogtePx={1080}
          />
        </I18nProvider>
      );

      const htmlNa = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <PlayTable
            renderedInsideGameTable={true}
            huidigeSlag={[
              { speler: 'Zuid', kaart: gespeeldeZuidKaart },
              { speler: 'Noord', kaart: gespeeldeNoordKaart },
            ]}
            handSpeler={zuidNaKaart}
            aanDeBeurt="Oost"
            onSpeelKaart={() => {}}
            alleHanden={{
              ...testHanden,
              Zuid: zuidNaKaart,
              Noord: noordNaKaart,
            }}
            deal={volledigeDeal}
            contractKort="3SA (Z)"
            leider="Zuid"
            dummy="Noord"
            isDummyOpen={true}
            mensPositie="Zuid"
            isMobielOfTablet={false}
            containerBreedtePx={1920}
            containerHoogtePx={1080}
          />
        </I18nProvider>
      );

      const zuidVoor = htmlVoor.split('data-testid="zuid-seat-hand"')[1] ?? '';
      const zuidNa = htmlNa.split('data-testid="zuid-seat-hand"')[1] ?? '';
      expect(zuidVoor).not.toContain('data-kaart-slot-leeg="true"');
      expect(zuidNa).toContain('data-kaart-slot-leeg="true"');
      expect(zuidNa).toContain('invisible pointer-events-none');

      // Zelfde margin-left overlap voor en na het spelen van een kaart (geen herschikking)
      const marginVoor = zuidVoor.match(/margin-left:(-?\d+)px/)?.[1];
      const marginNa = zuidNa.match(/margin-left:(-?\d+)px/)?.[1];
      expect(marginVoor).toBeDefined();
      expect(marginNa).toBe(marginVoor);

      // Noord dummy behoudt ook zijn gespeelde kaartslot
      const noordNa =
        htmlNa.split('data-testid="noord-seat-hand"')[1]?.split('data-seat-positie="links"')[0] ?? '';
      expect(noordNa).toContain('data-kaart-slot-leeg="true"');

      // Card gebruikt geen transition-all meer om ongewenste layout-animaties te voorkomen
      expect(htmlNa).not.toContain('mybridge-touch-card relative inline-flex flex-col items-center justify-between font-bold transition-all');
    });

    it('houdt ook OW-dummy kaartrijen op vaste breedte en overlap met invisible placeholder voor gespeelde kaart', () => {
      const volledigeDeal = {
        north: testHanden.Noord,
        east: testHanden.Oost,
        south: testHanden.Zuid,
        west: testHanden.West,
      };
      const westNaKaart = testHanden.West.slice(1);
      const htmlOw = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <PlayTable
            renderedInsideGameTable={true}
            huidigeSlag={[{ speler: 'West', kaart: testHanden.West[0] }]}
            handSpeler={testHanden.Zuid}
            aanDeBeurt="Noord"
            onSpeelKaart={() => {}}
            alleHanden={{ ...testHanden, West: westNaKaart }}
            deal={volledigeDeal}
            contractKort="3SA (O)"
            leider="Oost"
            dummy="West"
            isDummyOpen={true}
            mensPositie="Zuid"
            isMobielOfTablet={false}
            containerBreedtePx={1920}
            containerHoogtePx={1080}
          />
        </I18nProvider>
      );
      const dummyBlok =
        htmlOw.split('data-testid="ow-dummy-4-rijen"')[1]?.split('data-testid="centrale-slag-box"')[0] ??
        '';
      expect(dummyBlok).toContain('data-kaart-slot-leeg="true"');
      expect(dummyBlok).toContain('invisible pointer-events-none');
    });
  });

  describe('4. Vervolg 411b: compacte veilinghistorie-kolom & OW-speeltafelhoogte binnen viewport', () => {
    it('begrenst de veilinghistorie-kolom expliciet i.p.v. deze via 1fr breed uit te rekken', () => {
      const rechts = getDesktopBiedPaneelContainerClass(false, true);
      const links = getDesktopBiedPaneelContainerClass(false, false);
      const compactRechts = getDesktopBiedPaneelContainerClass(true, true);
      const compactLinks = getDesktopBiedPaneelContainerClass(true, false);

      expect(rechts).toContain('lg:grid-cols-[minmax(340px,460px)_minmax(360px,460px)]');
      expect(links).toContain('lg:grid-cols-[minmax(360px,460px)_minmax(340px,460px)]');
      expect(rechts).toContain('2xl:max-w-[1000px]');
      expect(rechts).not.toContain('2xl:max-w-[1520px]');
      expect(compactRechts).toContain('lg:grid-cols-[minmax(320px,420px)_minmax(320px,400px)]');
      expect(compactLinks).toContain('lg:grid-cols-[minmax(320px,400px)_minmax(320px,420px)]');
      expect(compactRechts).toContain('justify-center');
    });

    it('houdt OW-speeltafels compacter zonder dode pb-8 zij-padding en met strakkere 4-rijen dummy-ruimte', () => {
      const htmlOw = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <PlayTable
            renderedInsideGameTable={true}
            huidigeSlag={[]}
            handSpeler={testHanden.Zuid}
            aanDeBeurt="Zuid"
            onSpeelKaart={() => {}}
            alleHanden={testHanden}
            contractKort="4♥ (O)"
            leider="Oost"
            dummy="West"
            isDummyOpen={true}
            mensPositie="Zuid"
            isMobielOfTablet={false}
            containerBreedtePx={1920}
            containerHoogtePx={1080}
          />
        </I18nProvider>
      );

      const linkerSeatTag =
        htmlOw.match(/<div[^>]*data-seat-positie="links"[^>]*>/)?.[0] ?? '';
      expect(linkerSeatTag).not.toContain('pb-8');

      const dummyContainerTag =
        htmlOw.match(/<div[^>]*data-testid="ow-dummy-4-rijen"[^>]*>/)?.[0] ?? '';
      expect(dummyContainerTag).toContain('space-y-0.5');
      expect(dummyContainerTag).toContain('py-0.5');

      // Reële totale hoogte inclusief header/subbar/HUD/labels/gaps past ruim binnen viewport
      for (const [w, h] of [
        [1280, 720],
        [1440, 900],
        [1536, 864],
        [1636, 1005],
        [1920, 940],
        [1920, 1040],
        [1920, 1080],
        [2560, 1300],
        [2560, 1400],
      ]) {
        const m = berekenDesktopSpeeltafelMaten(w, h, { hasOpenOwDummy: true });
        expect(m.geschatteTotaleHoogtePx, `${w}x${h} est`).toBeLessThanOrEqual(h);
        const realEst = 276 + 5 * m.cardHeightPx + m.geslotenKaartDims.heightPx;
        expect(realEst, `${w}x${h} realEst`).toBeLessThanOrEqual(h - 40);
      }

      // 1920×1080 met OW-dummy mag niet te hoog oplopen (blijft compact <= 128px per kaart)
      const maten1080Ow = berekenDesktopSpeeltafelMaten(1920, 1080, { hasOpenOwDummy: true });
      expect(maten1080Ow.cardHeightPx).toBeLessThanOrEqual(128);
    });
  });
});
