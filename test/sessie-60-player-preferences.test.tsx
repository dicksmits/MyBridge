import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Kleur, Rang, type Hand } from '../src/types/cards';
import {
  type PlayerPreferences,
  DEFAULT_PREFERENCES,
  getStoredPreferences,
  savePreferences,
  sorteerHand,
} from '../src/utils/playerPreferences';
import { PlayerPreferencesModal } from '../src/ui/components/PlayerPreferencesModal';
import { stelActieveTaalIn } from '../src/i18n';

describe('Sessie 60 — Voorkeuren, Taal & Sorteervolgorde (Player Preferences)', () => {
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
    stelActieveTaalIn('nl');
  });

  // Voorbeeldhand: 13 kaarten met diverse lengtes
  // 5x Schoppen (A, K, 8, 4, 2), 2x Harten (Q, 3), 4x Ruiten (J, 10, 7, 5), 2x Klaveren (A, 6)
  const testHand: Hand = [
    { kleur: Kleur.Schoppen, rang: Rang.Aas },
    { kleur: Kleur.Schoppen, rang: Rang.Heer },
    { kleur: Kleur.Schoppen, rang: Rang.Acht },
    { kleur: Kleur.Schoppen, rang: Rang.Vier },
    { kleur: Kleur.Schoppen, rang: Rang.Twee },
    { kleur: Kleur.Harten, rang: Rang.Vrouw },
    { kleur: Kleur.Harten, rang: Rang.Drie },
    { kleur: Kleur.Ruiten, rang: Rang.Boer },
    { kleur: Kleur.Ruiten, rang: Rang.Tien },
    { kleur: Kleur.Ruiten, rang: Rang.Zeven },
    { kleur: Kleur.Ruiten, rang: Rang.Vijf },
    { kleur: Kleur.Klaveren, rang: Rang.Aas },
    { kleur: Kleur.Klaveren, rang: Rang.Zes },
  ];

  describe('1. Hand-sortering (sorteerHand)', () => {
    it('1a. sorteert op kleurvolgorde "schoppen, harten, ruiten, klaveren" (shrk)', () => {
      const gesorteerd = sorteerHand(testHand, {
        ...DEFAULT_PREFERENCES,
        kleurVolgorde: 'shrk',
        kaartRichting: 'hoog_naar_laag',
      });

      expect(gesorteerd[0].kleur).toBe(Kleur.Schoppen);
      const hartenIdx = gesorteerd.findIndex((k) => k.kleur === Kleur.Harten);
      const ruitenIdx = gesorteerd.findIndex((k) => k.kleur === Kleur.Ruiten);
      const klaverenIdx = gesorteerd.findIndex((k) => k.kleur === Kleur.Klaveren);

      expect(hartenIdx).toBeLessThan(ruitenIdx);
      expect(ruitenIdx).toBeLessThan(klaverenIdx);
    });

    it('1b. sorteert op kleurvolgorde "schoppen, harten, klaveren, ruiten" (shkr)', () => {
      const gesorteerd = sorteerHand(testHand, {
        ...DEFAULT_PREFERENCES,
        kleurVolgorde: 'shkr',
        kaartRichting: 'hoog_naar_laag',
      });

      expect(gesorteerd[0].kleur).toBe(Kleur.Schoppen);
      const hartenIdx = gesorteerd.findIndex((k) => k.kleur === Kleur.Harten);
      const klaverenIdx = gesorteerd.findIndex((k) => k.kleur === Kleur.Klaveren);
      const ruitenIdx = gesorteerd.findIndex((k) => k.kleur === Kleur.Ruiten);

      expect(hartenIdx).toBeLessThan(klaverenIdx);
      expect(klaverenIdx).toBeLessThan(ruitenIdx);
    });

    it('1c. sorteert op kleurvolgorde "klaveren, harten, schoppen, ruiten" (khsr)', () => {
      const gesorteerd = sorteerHand(testHand, {
        ...DEFAULT_PREFERENCES,
        kleurVolgorde: 'khsr',
        kaartRichting: 'hoog_naar_laag',
      });

      expect(gesorteerd[0].kleur).toBe(Kleur.Klaveren);
      const hartenIdx = gesorteerd.findIndex((k) => k.kleur === Kleur.Harten);
      const schoppenIdx = gesorteerd.findIndex((k) => k.kleur === Kleur.Schoppen);
      const ruitenIdx = gesorteerd.findIndex((k) => k.kleur === Kleur.Ruiten);

      expect(hartenIdx).toBeLessThan(schoppenIdx);
      expect(schoppenIdx).toBeLessThan(ruitenIdx);
    });

    it('2a. sorteert binnen een kleur van "laag naar hoog" (2 t/m Aas)', () => {
      const gesorteerd = sorteerHand(testHand, {
        ...DEFAULT_PREFERENCES,
        kleurVolgorde: 'shrk',
        kaartRichting: 'laag_naar_hoog',
      });

      // Schoppen kaarten moeten van Twee naar Aas staan
      const schoppenKaarten = gesorteerd.filter((k) => k.kleur === Kleur.Schoppen);
      expect(schoppenKaarten[0].rang).toBe(Rang.Twee);
      expect(schoppenKaarten[schoppenKaarten.length - 1].rang).toBe(Rang.Aas);
    });

    it('2b. sorteert binnen een kleur van "hoog naar laag" (Aas t/m 2)', () => {
      const gesorteerd = sorteerHand(testHand, {
        ...DEFAULT_PREFERENCES,
        kleurVolgorde: 'shrk',
        kaartRichting: 'hoog_naar_laag',
      });

      // Schoppen kaarten moeten van Aas naar Twee staan
      const schoppenKaarten = gesorteerd.filter((k) => k.kleur === Kleur.Schoppen);
      expect(schoppenKaarten[0].rang).toBe(Rang.Aas);
      expect(schoppenKaarten[schoppenKaarten.length - 1].rang).toBe(Rang.Twee);
    });

    it('sorteert op "kleurlengte" (langste kleur eerst: 5x Schoppen, 4x Ruiten, 2x Harten, 2x Klaveren)', () => {
      const gesorteerd = sorteerHand(testHand, {
        ...DEFAULT_PREFERENCES,
        sorteervolgorde: 'kleurlengte',
      });

      // Eerste 5 kaarten moeten Schoppen zijn (lengte 5)
      expect(gesorteerd.slice(0, 5).every((k) => k.kleur === Kleur.Schoppen)).toBe(true);

      // Volgende 4 kaarten moeten Ruiten zijn (lengte 4)
      expect(gesorteerd.slice(5, 9).every((k) => k.kleur === Kleur.Ruiten)).toBe(true);
    });

    it('sorteert op "hcp" (hoogste Milton Work HCP kaarten eerst over de hele hand)', () => {
      const gesorteerd = sorteerHand(testHand, {
        ...DEFAULT_PREFERENCES,
        sorteervolgorde: 'hcp',
      });

      // Azen (4 HCP) moeten als eerste staan
      expect(gesorteerd[0].rang).toBe(Rang.Aas);
      expect(gesorteerd[1].rang).toBe(Rang.Aas);
      // Heer (3 HCP) daarna
      expect(gesorteerd[2].rang).toBe(Rang.Heer);
      // Vrouw (2 HCP) daarna
      expect(gesorteerd[3].rang).toBe(Rang.Vrouw);
    });
  });

  describe('2. LocalStorage Persistie (getStoredPreferences & savePreferences)', () => {
    it('geeft DEFAULT_PREFERENCES terug wanneer er niks opgeslagen is', () => {
      const prefs = getStoredPreferences();
      expect(prefs).toEqual(DEFAULT_PREFERENCES);
      expect(prefs.sorteervolgorde).toBe('standaard');
      expect(prefs.taal).toBe('nl');
    });

    it('slaat voorkeuren op en haalt ze correct op uit localStorage', () => {
      const nieuweVoorkeuren: PlayerPreferences = {
        sorteervolgorde: 'kleurlengte',
        taal: 'en',
      };

      savePreferences(nieuweVoorkeuren);

      const opgeslagen = getStoredPreferences();
      expect(opgeslagen.sorteervolgorde).toBe('kleurlengte');
      expect(opgeslagen.taal).toBe('en');
    });
  });

  describe('3. UI Component (PlayerPreferencesModal)', () => {
    it('rendert het instellingenmenu met keuzes voor taal (Tab 1) en sorteervolgorde zonder HCP (Tab 2)', () => {
      const dummyOnSave = vi.fn();
      const dummyOnClose = vi.fn();

      const tab1Html = renderToStaticMarkup(
        <PlayerPreferencesModal
          preferences={DEFAULT_PREFERENCES}
          onSave={dummyOnSave}
          onClose={dummyOnClose}
        />
      );

      // Container marker & Tab 1 (Taal)
      expect(tab1Html).toContain('data-testid="player-preferences-modal"');
      expect(tab1Html).toContain('Taal');
      expect(tab1Html).toContain('Nederlands');
      expect(tab1Html).toContain('English');
      expect(tab1Html).toContain('Français');

      // Tab 2 (Sortering & Spelverloop)
      const tab2Html = renderToStaticMarkup(
        <PlayerPreferencesModal
          preferences={DEFAULT_PREFERENCES}
          onSave={dummyOnSave}
          onClose={dummyOnClose}
          initieleTab="sortering"
        />
      );
      expect(tab2Html).toContain('Sorteervolgorde');
      expect(tab2Html).toContain('Standaard (♠ ♥ ♦ ♣)');
      expect(tab2Html).toContain('Op Kleurlengte');
      expect(tab2Html).not.toContain('Op HCP-waarde');

      // Knoppen
      expect(tab1Html).toContain('data-testid="save-preferences-btn"');
      expect(tab1Html).toContain('data-testid="close-preferences-btn"');
    });
  });
});
