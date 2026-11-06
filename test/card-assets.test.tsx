import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Kleur, Rang } from '../src/types/cards';
import {
  type PlayerPreferences,
  DEFAULT_PREFERENCES,
  getStoredPreferences,
  savePreferences,
} from '../src/utils/playerPreferences';
import {
  getCardAssetPath,
  getCardBackPath,
  KAART_SET_NAMES,
  KAART_RUG_NAMES,
} from '../src/utils/cardAssets';
import { PlayerPreferencesModal } from '../src/ui/components/PlayerPreferencesModal';

describe('Sessie 61 — Visuele Kaartset & Kaartrug Selector (cardAssets)', () => {
  // Mock localStorage
  const localStorageMock = (() => {
    let store: Record<string, string> = {};
    return {
      getItem: (key: string) => store[key] ?? null,
      setItem: (key: string, value: string) => {
        store[key] = value.toString();
      },
      clear: () => {
        store = {};
      },
    };
  })();

  beforeEach(() => {
    const targetEnv = typeof window !== 'undefined' ? window : globalThis;
    Object.defineProperty(targetEnv, 'localStorage', {
      value: localStorageMock,
      writable: true,
      configurable: true,
    });
    localStorageMock.clear();
  });

  describe('1. Card Asset Utility (getCardAssetPath & getCardBackPath)', () => {
    it('1a. genereert correct pad voor Set 1 (2-kleuren) en Set 2 (4-kleuren) per taal', () => {
      // Schoppen Aas NL
      expect(
        getCardAssetPath({ kleur: Kleur.Schoppen, rang: Rang.Aas }, 'set1-2color', 'nl')
      ).toBe('/cards/set1-2color/nl/S_A.svg');

      // Harten Heer NL (H_H) vs EN (H_K)
      expect(
        getCardAssetPath({ kleur: Kleur.Harten, rang: Rang.Heer }, 'set1-2color', 'nl')
      ).toBe('/cards/set1-2color/nl/H_H.svg');

      expect(
        getCardAssetPath({ kleur: Kleur.Harten, rang: Rang.Heer }, 'set1-2color', 'en')
      ).toBe('/cards/set1-2color/en/H_K.svg');

      // Ruiten Vrouw FR (D_D)
      expect(
        getCardAssetPath({ kleur: Kleur.Ruiten, rang: Rang.Vrouw }, 'set2-4color', 'fr')
      ).toBe('/cards/set2-4color/fr/D_D.svg');

      // Klaveren Boer DE (C_B)
      expect(
        getCardAssetPath({ kleur: Kleur.Klaveren, rang: Rang.Boer }, 'set2-4color', 'de')
      ).toBe('/cards/set2-4color/de/C_B.svg');
    });

    it('1b. genereert correct pad voor Set 3 (2-kleuren klassiek) en Set 4 (4-kleuren klassiek)', () => {
      expect(
        getCardAssetPath({ kleur: Kleur.Schoppen, rang: Rang.Aas }, 'set3-2color', 'nl')
      ).toBe('/cards/set3-2color/nl/spades_ace.svg');

      expect(
        getCardAssetPath({ kleur: Kleur.Harten, rang: Rang.Heer }, 'set3-2color', 'nl')
      ).toBe('/cards/set3-2color/nl/hearts_king.svg');

      expect(
        getCardAssetPath({ kleur: Kleur.Ruiten, rang: Rang.Vrouw }, 'set4-4color', 'en')
      ).toBe('/cards/set4-4color/en/diamonds_queen.svg');

      expect(
        getCardAssetPath({ kleur: Kleur.Klaveren, rang: Rang.Boer }, 'set4-4color', 'de')
      ).toBe('/cards/set4-4color/de/clubs_jack.svg');
    });

    it('1c. genereert correct pad voor alle 4 kaartruggen', () => {
      expect(getCardBackPath('blauw_grijs')).toBe('/cardbacks/bridgekaart_rug_blauw_grijs.png');
      expect(getCardBackPath('groen_salie')).toBe('/cardbacks/bridgekaart_rug_groen_salie.png');
      expect(getCardBackPath('lila_pastel')).toBe('/cardbacks/bridgekaart_rug_lila_pastel.png');
      expect(getCardBackPath('terracotta_perzik')).toBe('/cardbacks/bridgekaart_rug_terracotta_perzik.png');
    });

    it('1d. bevat canonieke namen voor kaartsets en kaartruggen', () => {
      expect(KAART_SET_NAMES['set1-2color']).toContain('2 Kleuren');
      expect(KAART_SET_NAMES['set2-4color']).toContain('4 Kleuren');
      expect(KAART_RUG_NAMES.blauw_grijs).toBe('Blauw / Grijs');
      expect(KAART_RUG_NAMES.groen_salie).toBe('Groen / Salie');
    });
  });

  describe('2. Speler-Voorkeuren Persistie (kaartSet & kaartRug)', () => {
    it('geeft standaard kaartSet (set1-2color) en kaartRug (blauw_grijs) terug', () => {
      const prefs = getStoredPreferences();
      expect(prefs.kaartSet).toBe('set1-2color');
      expect(prefs.kaartRug).toBe('blauw_grijs');
    });

    it('slaat gewijzigde kaartSet en kaartRug op in localStorage en haalt ze correct op', () => {
      const customPrefs: PlayerPreferences = {
        ...DEFAULT_PREFERENCES,
        kaartSet: 'set4-4color',
        kaartRug: 'terracotta_perzik',
      };

      savePreferences(customPrefs);

      const loaded = getStoredPreferences();
      expect(loaded.kaartSet).toBe('set4-4color');
      expect(loaded.kaartRug).toBe('terracotta_perzik');
    });
  });

  describe('3. Visuele Selector in PlayerPreferencesModal', () => {
    it('rendert de 4 kaartset opties en 4 kaartrug opties in het instellingenmenu', () => {
      const html = renderToStaticMarkup(
        <PlayerPreferencesModal
          preferences={DEFAULT_PREFERENCES}
          onSave={() => {}}
          onClose={() => {}}
        />
      );

      // Kaartset opties
      expect(html).toContain('Kaartset');
      expect(html).toContain('data-testid="kaartset-option-set1-2color"');
      expect(html).toContain('data-testid="kaartset-option-set2-4color"');
      expect(html).toContain('data-testid="kaartset-option-set3-2color"');
      expect(html).toContain('data-testid="kaartset-option-set4-4color"');

      // Kaartrug opties
      expect(html).toContain('Kaartrug');
      expect(html).toContain('data-testid="kaartrug-option-blauw_grijs"');
      expect(html).toContain('data-testid="kaartrug-option-groen_salie"');
      expect(html).toContain('data-testid="kaartrug-option-lila_pastel"');
      expect(html).toContain('data-testid="kaartrug-option-terracotta_perzik"');

      // Afbeeldingen/previews van kaartruggen
      expect(html).toContain('/cardbacks/bridgekaart_rug_blauw_grijs.png');
      expect(html).toContain('/cardbacks/bridgekaart_rug_groen_salie.png');
      expect(html).toContain('/cardbacks/bridgekaart_rug_lila_pastel.png');
      expect(html).toContain('/cardbacks/bridgekaart_rug_terracotta_perzik.png');
    });
  });
});
