import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import { GameTable, isFullscreenOndersteund } from '../src/ui/components/GameTable';
import { Kleur, Rang, type Card, type Hand } from '../src/types/cards';
import { DEFAULT_PREFERENCES, savePreferences } from '../src/utils/playerPreferences';
import { userPreferencesStore } from '../src/stores/userPreferencesStore';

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
  const kaarten: Card[] = [];
  for (let i = 0; i < 13; i++) {
    kaarten.push({
      kleur: kleuren[(i + seedOffset) % 4],
      rang: rangen[i],
    });
  }
  return kaarten;
}

const testHanden = {
  Noord: maakHand(0),
  Oost: maakHand(1),
  Zuid: maakHand(2),
  West: maakHand(3),
};

const origineleDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');

function zetMockDocument(mockDoc: unknown): void {
  Object.defineProperty(globalThis, 'document', {
    value: mockDoc,
    configurable: true,
    writable: true,
  });
}

function herstelDocument(): void {
  if (origineleDocument) {
    Object.defineProperty(globalThis, 'document', origineleDocument);
  } else {
    delete (globalThis as { document?: unknown }).document;
  }
}

describe('Sessie 412 — Fullscreen-optie & hint-overlay op de speeltafel', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
    savePreferences({ ...DEFAULT_PREFERENCES, wedstrijdregels: false });
    userPreferencesStore.werkVoorkeurenBij({ ...DEFAULT_PREFERENCES, wedstrijdregels: false });
  });

  afterEach(() => {
    herstelDocument();
    stelActieveTaalIn('nl');
  });

  describe('1. Volledig scherm knop in de actiebalk (#spelen/tafel) in NL/EN/FR', () => {
    it('heeft volledige NL/EN/FR vertalingen voor fullscreen-acties (B16)', () => {
      expect(nlVertalingen.speeltafel.volledigScherm).toBe('Volledig scherm (F11)');
      expect(nlVertalingen.speeltafel.volledigSchermVerlaten).toBe('Volledig scherm verlaten');
      expect(enVertalingen.speeltafel?.volledigScherm).toBe('Fullscreen (F11)');
      expect(enVertalingen.speeltafel?.volledigSchermVerlaten).toBe('Exit fullscreen');
      expect(frVertalingen.speeltafel?.volledigScherm).toBe('Plein écran (F11)');
      expect(frVertalingen.speeltafel?.volledigSchermVerlaten).toBe('Quitter le plein écran');
    });

    it('detecteert fullscreen-ondersteuning veilig zonder te crashen', () => {
      expect(isFullscreenOndersteund(null)).toBe(false);
      expect(isFullscreenOndersteund({ fullscreenEnabled: false })).toBe(false);
      expect(
        isFullscreenOndersteund({
          fullscreenEnabled: true,
          documentElement: {},
        })
      ).toBe(false);
      expect(
        isFullscreenOndersteund({
          fullscreenEnabled: true,
          documentElement: { requestFullscreen: () => Promise.resolve() },
        })
      ).toBe(true);
    });

    it('plaatst de fullscreen-knop direct rechts naast het tandwiel-icoon en toont de juiste staat/taal', () => {
      zetMockDocument({
        fullscreenEnabled: true,
        fullscreenElement: null,
        documentElement: { requestFullscreen: () => Promise.resolve() },
        exitFullscreen: () => Promise.resolve(),
        addEventListener: () => {},
        removeEventListener: () => {},
      });

      const nlHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <GameTable
            initialHanden={testHanden}
            gever="Zuid"
            autoStartVeiling={false}
            viewportOverride={{ width: 1920, height: 1080 }}
          />
        </I18nProvider>
      );

      const tandwielIdx = nlHtml.indexOf('data-testid="speeltafel-tandwiel-btn"');
      const fullscreenIdx = nlHtml.indexOf('data-testid="speeltafel-fullscreen-btn"');
      expect(tandwielIdx).toBeGreaterThan(-1);
      expect(fullscreenIdx).toBeGreaterThan(tandwielIdx);

      const fsBtnTag =
        nlHtml.match(/<button[^>]*data-testid="speeltafel-fullscreen-btn"[^>]*>/)?.[0] ?? '';
      expect(fsBtnTag).toContain('aria-pressed="false"');
      expect(fsBtnTag).toContain('title="Volledig scherm (F11)"');
      expect(fsBtnTag).toContain('aria-label="Volledig scherm (F11)"');
      expect(nlHtml).toContain('lucide-maximize-2');

      // Active fullscreen state in EN
      zetMockDocument({
        fullscreenEnabled: true,
        fullscreenElement: {},
        documentElement: { requestFullscreen: () => Promise.resolve() },
        exitFullscreen: () => Promise.resolve(),
        addEventListener: () => {},
        removeEventListener: () => {},
      });

      const enHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="en">
          <GameTable
            initialHanden={testHanden}
            gever="Zuid"
            autoStartVeiling={false}
            viewportOverride={{ width: 1920, height: 1080 }}
          />
        </I18nProvider>
      );

      const enFsTag =
        enHtml.match(/<button[^>]*data-testid="speeltafel-fullscreen-btn"[^>]*>/)?.[0] ?? '';
      expect(enFsTag).toContain('aria-pressed="true"');
      expect(enFsTag).toContain('title="Exit fullscreen"');
      expect(enHtml).toContain('lucide-minimize-2');

      // Fallback: verborgen als document.fullscreenEnabled === false
      zetMockDocument({
        fullscreenEnabled: false,
        fullscreenElement: null,
        documentElement: {},
        addEventListener: () => {},
        removeEventListener: () => {},
      });

      const disabledHtml = renderToStaticMarkup(
        <I18nProvider initieleTaal="fr">
          <GameTable
            initialHanden={testHanden}
            gever="Zuid"
            autoStartVeiling={false}
            viewportOverride={{ width: 1920, height: 1080 }}
          />
        </I18nProvider>
      );
      expect(disabledHtml).not.toContain('data-testid="speeltafel-fullscreen-btn"');
    });
  });

  describe('2. Speelkaart-hint als overlay buiten de eigen hand (geen layout-shift)', () => {
    it('rendert de desktop speelkaart-hint als absolute overlay binnen speeltafel-stage-wrapper met ×-sluitknop', () => {
      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <GameTable
            initialHanden={testHanden}
            gever="Zuid"
            mensPositie="Zuid"
            autoStartVeiling={false}
            initialFinalContract={{
              level: 4,
              suit: 'hearts',
              declarer: 'south',
              isDouble: false,
              isRedouble: false,
              bod: {
                bieder: 'south',
                niveau: 4,
                kleur: 'hearts',
              },
            }}
            initialHuidigeSlag={[{ speler: 'West', kaart: { kleur: Kleur.Schoppen, rang: Rang.Zeven } }]}
            initialLearningHintOpen={true}
            viewportOverride={{ width: 1920, height: 1080 }}
          />
        </I18nProvider>
      );

      const wrapperIdx = html.indexOf('data-testid="speeltafel-stage-wrapper"');
      const hintIdx = html.indexOf('data-testid="learning-play-hint-card"');
      const lakenIdx = html.indexOf('data-testid="speeltafel-laken"');
      expect(wrapperIdx).toBeGreaterThan(-1);
      expect(hintIdx).toBeGreaterThan(wrapperIdx);
      expect(hintIdx).toBeLessThan(lakenIdx);

      const hintTag =
        html.match(/<div[^>]*data-testid="learning-play-hint-card"[^>]*>/)?.[0] ?? '';
      expect(hintTag).toContain('absolute');
      expect(hintTag).toContain('z-30');
      expect(hintTag).toContain('top-');
      expect(hintTag).toContain('right-');

      expect(html).toContain('data-testid="learning-close-play-hint-btn"');
      expect(html).toContain('data-testid="learning-apply-play-hint-btn"');
      expect(html).toContain('data-testid="learning-hinted-card"');
    });
  });
});
