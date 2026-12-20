import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import { getDesktopBiedPaneelContainerClass } from '../src/ui/components/BiddingBox';
import {
  GameTable,
  FULLSCREEN_TIP_STORAGE_KEY,
  moetFullscreenTipTonen,
} from '../src/ui/components/GameTable';
import { PlayTable } from '../src/ui/components/PlayTable';
import {
  berekenDesktopSpeeltafelMaten,
  berekenGegroepeerdeHandWaaier,
} from '../src/ui/responsiveLayout';
import { BodType, type Bid } from '../src/types/bidding';
import { Kleur, Rang, type Card, type Hand } from '../src/types/cards';
import { DEFAULT_PREFERENCES, savePreferences } from '../src/utils/playerPreferences';
import { userPreferencesStore } from '../src/stores/userPreferencesStore';

const afgerondeVeiling4H: Bid[] = [
  { type: BodType.Bod, niveau: 1, kleur: Kleur.Harten },
  { type: BodType.Pas },
  { type: BodType.Bod, niveau: 4, kleur: Kleur.Harten },
  { type: BodType.Pas },
  { type: BodType.Pas },
  { type: BodType.Pas },
];

function maakHand(seedOffset: number): Hand {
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
  return rangen.map((rang, i) => ({
    kleur: kleuren[(i + seedOffset) % 4],
    rang,
  })) as Card[];
}

const testHanden = {
  Noord: maakHand(0),
  Oost: maakHand(1),
  Zuid: maakHand(2),
  West: maakHand(3),
};

const origDocDesc = Object.getOwnPropertyDescriptor(globalThis, 'document');
const origStorageDesc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');

function mockEnv(fullscreenEnabled: boolean, fullscreenElement: unknown, storageData: Record<string, string> = {}) {
  const store = new Map<string, string>(Object.entries(storageData));
  Object.defineProperty(globalThis, 'document', {
    value: {
      fullscreenEnabled,
      fullscreenElement,
      documentElement: fullscreenEnabled ? { requestFullscreen: () => Promise.resolve() } : {},
      exitFullscreen: () => Promise.resolve(),
      addEventListener: () => {},
      removeEventListener: () => {},
    },
    configurable: true,
    writable: true,
  });
  Object.defineProperty(globalThis, 'localStorage', {
    value: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
      removeItem: (k: string) => store.delete(k),
      clear: () => store.clear(),
    },
    configurable: true,
    writable: true,
  });
}

function herstelEnv() {
  if (origDocDesc) Object.defineProperty(globalThis, 'document', origDocDesc);
  else delete (globalThis as { document?: unknown }).document;
  if (origStorageDesc) Object.defineProperty(globalThis, 'localStorage', origStorageDesc);
  else delete (globalThis as { localStorage?: unknown }).localStorage;
}

describe('Sessie 413 — Fijnslijpen biedscherm, grotere kaarten & fullscreen-tip', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
    savePreferences({ ...DEFAULT_PREFERENCES });
    userPreferencesStore.werkVoorkeurenBij({ ...DEFAULT_PREFERENCES });
  });

  afterEach(() => {
    herstelEnv();
    stelActieveTaalIn('nl');
  });

  describe('1. Breedteverhouding veilinghistorie vs. biedbox', () => {
    it('versmalt de biedbox en geeft de veilinghistorie een ruimer, gebalanceerd aandeel in beide richtingen', () => {
      const rechts = getDesktopBiedPaneelContainerClass(false, true);
      const links = getDesktopBiedPaneelContainerClass(false, false);
      const compactRechts = getDesktopBiedPaneelContainerClass(true, true);
      const compactLinks = getDesktopBiedPaneelContainerClass(true, false);

      expect(rechts).toContain('lg:grid-cols-[minmax(340px,460px)_minmax(360px,460px)]');
      expect(links).toContain('lg:grid-cols-[minmax(360px,460px)_minmax(340px,460px)]');
      expect(rechts).toContain('2xl:max-w-[1000px]');
      expect(rechts).toContain('justify-center');
      expect(compactRechts).toContain('lg:grid-cols-[minmax(320px,420px)_minmax(320px,400px)]');
      expect(compactLinks).toContain('lg:grid-cols-[minmax(320px,400px)_minmax(320px,420px)]');
    });
  });

  describe('2. Grotere kaarten in de handbalk van Zuid (geen overflow)', () => {
    it('schaalt Zuid-biedkaarten merkbaar groter op 1536×864, 1920×1080 en 2560×1400 met behoud van 1440×900 baseline', () => {
      const m1440 = berekenDesktopSpeeltafelMaten(1440, 900);
      const m1536 = berekenDesktopSpeeltafelMaten(1536, 864);
      const m1920 = berekenDesktopSpeeltafelMaten(1920, 1080);
      const m2560 = berekenDesktopSpeeltafelMaten(2560, 1400);

      expect(m1440.biddingCardWidthPx).toBe(73);
      expect(m1440.biddingCardHeightPx).toBe(114);
      expect(m1536.biddingCardHeightPx).toBeGreaterThanOrEqual(160);
      expect(m1920.biddingCardHeightPx).toBeGreaterThanOrEqual(220);
      expect(m2560.biddingCardHeightPx).toBeGreaterThanOrEqual(264);

      for (const m of [m1440, m1536, m1920, m2560]) {
        const waaier = berekenGegroepeerdeHandWaaier(
          m.beschikbareHandBreedtePx,
          13,
          4,
          m.biddingCardWidthPx,
          m.suitGapPx
        );
        expect(waaier.totaleRijBreedtePx).toBeLessThanOrEqual(m.beschikbareHandBreedtePx);
      }

      const html1920 = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <GameTable
            initialHanden={testHanden}
            gever="Zuid"
            autoStartVeiling={false}
            viewportOverride={{ width: 1920, height: 1080 }}
          />
        </I18nProvider>
      );
      expect(html1920).toContain('min-h-[clamp(152px,24vh,288px)]');
    });
  });

  describe('3. Eenmalige fullscreen-tip op desktop (≤ 1920×1080)', () => {
    it('heeft volledige NL/EN/FR vertalingen (B16)', () => {
      expect(nlVertalingen.speeltafel.fullscreenTipTekst).toContain('volledig scherm');
      expect(nlVertalingen.speeltafel.fullscreenTipKnop).toBe('Volledig scherm');
      expect(enVertalingen.speeltafel?.fullscreenTipTekst).toContain('fullscreen');
      expect(enVertalingen.speeltafel?.fullscreenTipKnop).toBe('Fullscreen');
      expect(frVertalingen.speeltafel?.fullscreenTipTekst).toContain('plein écran');
      expect(frVertalingen.speeltafel?.fullscreenTipKnop).toBe('Plein écran');
    });

    it('bepaalt nauwkeurig wanneer de tip getoond mag worden', () => {
      const base = {
        isMobielOfTablet: false,
        viewportWidth: 1920,
        viewportHeight: 1080,
        isFullscreenSupported: true,
        isFullscreen: false,
        isDismissed: false,
      };
      expect(moetFullscreenTipTonen(base)).toBe(true);
      expect(moetFullscreenTipTonen({ ...base, viewportWidth: 1536, viewportHeight: 864 })).toBe(true);
      expect(moetFullscreenTipTonen({ ...base, viewportWidth: 2560, viewportHeight: 1440 })).toBe(false);
      expect(moetFullscreenTipTonen({ ...base, isMobielOfTablet: true })).toBe(false);
      expect(moetFullscreenTipTonen({ ...base, isFullscreen: true })).toBe(false);
      expect(moetFullscreenTipTonen({ ...base, isFullscreenSupported: false })).toBe(false);
      expect(moetFullscreenTipTonen({ ...base, isDismissed: true })).toBe(false);
    });

    it('rendert de tip op desktop ≤ 1920×1080 buiten fullscreen en verbergt hem na opslag of in fullscreen', () => {
      mockEnv(true, null, {});
      const htmlMetTip = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <GameTable
            initialHanden={testHanden}
            gever="Zuid"
            autoStartVeiling={false}
            viewportOverride={{ width: 1920, height: 1080 }}
          />
        </I18nProvider>
      );
      expect(htmlMetTip).toContain('data-testid="fullscreen-tip-banner"');
      expect(htmlMetTip).toContain('data-testid="fullscreen-tip-activate-btn"');
      expect(htmlMetTip).toContain('data-testid="fullscreen-tip-close-btn"');

      // Na wegklikken (localStorage) niet meer zichtbaar
      mockEnv(true, null, { [FULLSCREEN_TIP_STORAGE_KEY]: '1' });
      const htmlDismissed = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <GameTable
            initialHanden={testHanden}
            gever="Zuid"
            autoStartVeiling={false}
            viewportOverride={{ width: 1920, height: 1080 }}
          />
        </I18nProvider>
      );
      expect(htmlDismissed).not.toContain('data-testid="fullscreen-tip-banner"');

      // Op 2560×1440 ook niet zichtbaar
      mockEnv(true, null, {});
      const htmlBreed = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <GameTable
            initialHanden={testHanden}
            gever="Zuid"
            autoStartVeiling={false}
            viewportOverride={{ width: 2560, height: 1440 }}
          />
        </I18nProvider>
      );
      expect(htmlBreed).not.toContain('data-testid="fullscreen-tip-banner"');
    });
  });

  describe('4. Eindcontract-bevestiging: kolomvolgorde & exacte hoogte gelijk aan biedfase', () => {
    it('toont standaard veilinghistorie links en contractbevestiging rechts (en draait mee bij biedboxPositie=links)', () => {
      for (const vp of [
        { width: 1920, height: 1080 },
        { width: 1440, height: 900 },
        { width: 844, height: 390 },
      ]) {
        const htmlRechts = renderToStaticMarkup(
          <I18nProvider initieleTaal="nl">
            <GameTable
              initialHanden={testHanden}
              initialBiedingen={afgerondeVeiling4H}
              gever="Zuid"
              mensPositie="Zuid"
              autoStartVeiling={false}
              viewportOverride={vp}
            />
          </I18nProvider>
        );
        const histIdxR = htmlRechts.indexOf('data-testid="bidding-history-table"');
        const btnIdxR = htmlRechts.indexOf('data-testid="bevestig-start-afspelen-btn"');
        expect(histIdxR).toBeGreaterThan(-1);
        expect(btnIdxR).toBeGreaterThan(-1);
        expect(histIdxR).toBeLessThan(btnIdxR);

        savePreferences({ ...DEFAULT_PREFERENCES, biedboxPositie: 'links' });
        userPreferencesStore.werkVoorkeurenBij({ ...DEFAULT_PREFERENCES, biedboxPositie: 'links' });
        const htmlLinks = renderToStaticMarkup(
          <I18nProvider initieleTaal="nl">
            <GameTable
              initialHanden={testHanden}
              initialBiedingen={afgerondeVeiling4H}
              gever="Zuid"
              mensPositie="Zuid"
              autoStartVeiling={false}
              viewportOverride={vp}
            />
          </I18nProvider>
        );
        const histIdxL = htmlLinks.indexOf('data-testid="bidding-history-table"');
        const btnIdxL = htmlLinks.indexOf('data-testid="bevestig-start-afspelen-btn"');
        expect(btnIdxL).toBeGreaterThan(-1);
        expect(histIdxL).toBeGreaterThan(-1);
        expect(btnIdxL).toBeLessThan(histIdxL);

        savePreferences({ ...DEFAULT_PREFERENCES, biedboxPositie: 'rechts' });
        userPreferencesStore.werkVoorkeurenBij({ ...DEFAULT_PREFERENCES, biedboxPositie: 'rechts' });
      }
    });

    it('houdt exact dezelfde boxhoogte en padding als BiddingBox (uitgeklapt vast, compact min-hoogte zodat langere historie mag groeien)', () => {
      const htmlUitgeklapt = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <GameTable
            initialHanden={testHanden}
            initialBiedingen={afgerondeVeiling4H}
            gever="Zuid"
            mensPositie="Zuid"
            autoStartVeiling={false}
            viewportOverride={{ width: 1920, height: 1080 }}
          />
        </I18nProvider>
      );
      const outerUitgeklapt =
        htmlUitgeklapt.match(/<div[^>]*data-testid="bieding-eindcontract-bevestiging"[^>]*>/)?.[0] ?? '';
      expect(outerUitgeklapt).toContain('p-2 sm:p-2.5');
      expect(outerUitgeklapt).toMatch(/\bborder\b/);
      expect(outerUitgeklapt).not.toContain('border-2');
      expect(htmlUitgeklapt).toContain('lg:h-[301px] xl:h-[303px]');
      expect(htmlUitgeklapt).toContain('[@media(min-width:1536px)_and_(min-height:940px)]:h-[349px]');
      expect(htmlUitgeklapt).toContain('[@media(min-width:1800px)_and_(min-height:1020px)]:h-[381px]');
      expect(htmlUitgeklapt).toContain('lg:absolute lg:inset-0');

      savePreferences({ ...DEFAULT_PREFERENCES, biedboxWeergave: 'compact' });
      userPreferencesStore.werkVoorkeurenBij({ ...DEFAULT_PREFERENCES, biedboxWeergave: 'compact' });
      const htmlCompact = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <GameTable
            initialHanden={testHanden}
            initialBiedingen={afgerondeVeiling4H}
            gever="Zuid"
            mensPositie="Zuid"
            autoStartVeiling={false}
            viewportOverride={{ width: 1920, height: 1080 }}
          />
        </I18nProvider>
      );
      expect(htmlCompact).toContain('lg:min-h-[151px] xl:min-h-[163px]');
      expect(htmlCompact).not.toContain('lg:h-[301px]');
      expect(htmlCompact).not.toContain('lg:absolute lg:inset-0');
    });
  });

  describe('5. Speeltafel hoogte reserveren voor OW-dummy (Zero Layout Shift)', () => {
    it('behoudt vaste laken-hoogte en reserveert 4-rijen dummy-hoogte vóór en ná uitkomst op desktop', () => {
      for (const vp of [
        { width: 1920, height: 1080 },
        { width: 1536, height: 864 },
        { width: 1440, height: 900 },
      ]) {
        const owMaten = berekenDesktopSpeeltafelMaten(vp.width, vp.height, {
          hasOpenOwDummy: true,
          renderedInsideGameTable: true,
        });
        const verwachteMinHoogte = owMaten.cardHeightPx * 4 + 38;

        const htmlVoorUitkomst = renderToStaticMarkup(
          <I18nProvider initieleTaal="nl">
            <PlayTable
              huidigeSlag={[]}
              handSpeler={testHanden.Zuid}
              aanDeBeurt="Zuid"
              onSpeelKaart={() => {}}
              alleHanden={testHanden}
              contract="4♠ door Oost"
              leider="Oost"
              dummy="West"
              isDummyOpen={false}
              mensPositie="Zuid"
              slagenStand={{ nz: 0, ow: 0 }}
              containerBreedtePx={vp.width}
              containerHoogtePx={vp.height}
              renderedInsideGameTable={true}
            />
          </I18nProvider>
        );
        const htmlNaUitkomst = renderToStaticMarkup(
          <I18nProvider initieleTaal="nl">
            <PlayTable
              huidigeSlag={[]}
              handSpeler={testHanden.Zuid}
              aanDeBeurt="Oost"
              onSpeelKaart={() => {}}
              alleHanden={testHanden}
              contract="4♠ door Oost"
              leider="Oost"
              dummy="West"
              isDummyOpen={true}
              mensPositie="Zuid"
              slagenStand={{ nz: 0, ow: 0 }}
              containerBreedtePx={vp.width}
              containerHoogtePx={vp.height}
              renderedInsideGameTable={true}
            />
          </I18nProvider>
        );

        for (const html of [htmlVoorUitkomst, htmlNaUitkomst]) {
          const lakenTag =
            html.match(/<div[^>]*data-testid="speeltafel-laken"[^>]*>/)?.[0] ?? '';
          const gridTag =
            html.match(/<div[^>]*data-testid="midden-symmetrie-grid"[^>]*>/)?.[0] ?? '';
          expect(lakenTag).toContain('min-h-[clamp(540px,calc(100dvh-104px),960px)]');
          expect(lakenTag).toContain('flex flex-col justify-between');
          expect(gridTag).toContain(`min-height:${verwachteMinHoogte}px`);
        }
      }
    });
  });

  describe('6. Tegenstanders: korte klikbare tooltip "Uitkomen & signaleren" (NL/EN/FR)', () => {
    it('toont kort klikbaar label op hover en verbergt de volledige uitleg totdat er geklikt wordt', () => {
      const talen: Array<{ taal: 'nl' | 'en' | 'fr'; kortLabel: string }> = [
        { taal: 'nl', kortLabel: 'Uitkomen & signaleren' },
        { taal: 'en', kortLabel: 'Leads & signals' },
        { taal: 'fr', kortLabel: 'Entames et signaux' },
      ];

      expect(nlVertalingen.speeltafel.uitkomenEnSignaleren).toBe('Uitkomen & signaleren');
      expect(enVertalingen.speeltafel?.uitkomenEnSignaleren).toBe('Leads & signals');
      expect(frVertalingen.speeltafel?.uitkomenEnSignaleren).toBe('Entames et signaux');

      for (const { taal, kortLabel } of talen) {
        stelActieveTaalIn(taal);
        const html = renderToStaticMarkup(
          <I18nProvider initieleTaal={taal}>
            <PlayTable
              huidigeSlag={[]}
              handSpeler={testHanden.Zuid}
              aanDeBeurt="Zuid"
              onSpeelKaart={() => {}}
              alleHanden={testHanden}
              contract="3SA door Zuid"
              leider="Zuid"
              dummy="Noord"
              isDummyOpen={true}
              mensPositie="Zuid"
              slagenStand={{ nz: 0, ow: 0 }}
              containerBreedtePx={1920}
              containerHoogtePx={1080}
              renderedInsideGameTable={true}
            />
          </I18nProvider>
        );

        const westTrigger =
          html.match(/<button[^>]*data-testid="tegenstander-systeemkaart-trigger-west"[^>]*>/)?.[0] ?? '';
        const westPopover =
          html
            .split('data-testid="bot-systeemkaart-popover-west"')[1]
            ?.split('data-testid="centrale-slag-box"')[0] ?? '';
        const westDetailTag =
          html.match(/<div[^>]*data-testid="bot-systeemkaart-detail-west"[^>]*>/)?.[0] ?? '';

        expect(westTrigger).toContain(`title="${kortLabel.replace(/&/g, '&amp;')}"`);
        expect(westPopover).toContain(kortLabel.replace(/&/g, '&amp;'));
        expect(westPopover).toContain('data-testid="bot-systeemkaart-short-btn-west"');
        expect(westDetailTag).toContain('invisible');
        expect(westDetailTag).toContain('opacity-0');
        expect(westDetailTag).not.toContain('group-hover:opacity-100');
      }
    });
  });
});
