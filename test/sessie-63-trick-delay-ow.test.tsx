import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  getStoredPreferences,
  savePreferences,
  DEFAULT_PREFERENCES,
} from '../src/utils/playerPreferences';
import { PlayerPreferencesModal } from '../src/ui/components/PlayerPreferencesModal';
import { PlayTable } from '../src/ui/components/PlayTable';
import { Kleur, Rang, type Card } from '../src/types/cards';

// Mock simple localStorage for node test environment if needed
const mockStorage: Record<string, string> = {};
if (typeof globalThis.localStorage === 'undefined') {
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    getItem: (key: string) => mockStorage[key] ?? null,
    setItem: (key: string, val: string) => { mockStorage[key] = val; },
    removeItem: (key: string) => { delete mockStorage[key]; },
    clear: () => { Object.keys(mockStorage).forEach((k) => delete mockStorage[k]); },
    length: 0,
    key: () => null,
  };
}

describe('Sessie 63 — Ergonomie: Slagdelay & OW-spel Weergave', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  describe('1. Speler Voorkeuren - Slagdelay Modus', () => {
    it('geeft standaard slagDelayModus: "automatisch" terug', () => {
      const prefs = getStoredPreferences();
      expect(prefs.slagDelayModus).toBe('automatisch');
    });

    it('bewaart en haalt slagDelayModus: "handmatig" correct op uit localStorage', () => {
      savePreferences({ ...DEFAULT_PREFERENCES, slagDelayModus: 'handmatig' });
      const prefs = getStoredPreferences();
      expect(prefs.slagDelayModus).toBe('handmatig');
    });

    it('rendert de slagdelay opties in PlayerPreferencesModal met data-testid', () => {
      const html = renderToStaticMarkup(
        <PlayerPreferencesModal
          preferences={DEFAULT_PREFERENCES}
          onSave={() => {}}
          onClose={() => {}}
          initieleTab="sortering"
        />
      );

      expect(html).toContain('data-testid="slagdelay-option-automatisch"');
      expect(html).toContain('data-testid="slagdelay-option-handmatig"');
    });
  });

  describe('2. PlayTable - Handmatige Slagdelay ("Volgende Slag" Bevestiging)', () => {
    const sampleSlag = [
      { speler: 'Noord', kaart: { kleur: Kleur.Schoppen, rang: Rang.Aas } },
      { speler: 'Oost', kaart: { kleur: Kleur.Schoppen, rang: Rang.Heer } },
      { speler: 'Zuid', kaart: { kleur: Kleur.Schoppen, rang: Rang.Vrouw } },
      { speler: 'West', kaart: { kleur: Kleur.Schoppen, rang: Rang.Boer } },
    ];

    it('rendert "Volgende Slag" knop bij een voltooide slag in handmatige modus', () => {
      const html = renderToStaticMarkup(
        <PlayTable
          huidigeSlag={sampleSlag}
          handSpeler={[]}
          aanDeBeurt="Noord"
          onSpeelKaart={() => {}}
          onVolgendeSlag={() => {}}
          slagDelayModus="handmatig"
        />
      );

      expect(html).toContain('data-testid="volgende-slag-btn"');
      expect(html).toContain('Volgende Slag');
    });
  });

  describe('3. OW-Spel Weergave - Dummy in 4 rijen (♠, ♥, ♦, ♣)', () => {
    const dummyKaarten: Card[] = [
      { kleur: Kleur.Schoppen, rang: Rang.Aas },
      { kleur: Kleur.Schoppen, rang: Rang.Tien },
      { kleur: Kleur.Harten, rang: Rang.Heer },
      { kleur: Kleur.Ruiten, rang: Rang.Vrouw },
      { kleur: Kleur.Klaveren, rang: Rang.Boer },
    ];

    it('rendert de OW-dummy kaarten in 4 gescheiden rijen van boven naar beneden', () => {
      const html = renderToStaticMarkup(
        <PlayTable
          huidigeSlag={[]}
          handSpeler={[]}
          aanDeBeurt="Oost"
          onSpeelKaart={() => {}}
          leider="Oost"
          dummy="West"
          isDummyOpen={true}
          alleHanden={{
            Noord: [],
            Oost: [{ kleur: Kleur.Schoppen, rang: Rang.Vijf }],
            Zuid: [],
            West: dummyKaarten,
          }}
          mensPositie="Zuid"
        />
      );

      expect(html).toContain('data-testid="ow-dummy-4-rijen"');
      expect(html).toContain('data-testid="ow-dummy-rij-Schoppen"');
      expect(html).toContain('data-testid="ow-dummy-rij-Harten"');
      expect(html).toContain('data-testid="ow-dummy-rij-Ruiten"');
      expect(html).toContain('data-testid="ow-dummy-rij-Klaveren"');
    });
  });

  describe('4. OW-Spel Weergave - Leider (Gesloten) in 4 rijen met willekeurige herschikking', () => {
    it('rendert de gesloten OW-leider als compacte gedekte kaartstapel met kaartteller (Sessie 261)', () => {
      const leiderKaarten: Card[] = Array.from({ length: 13 }, (_, i) => ({
        kleur: i < 4 ? Kleur.Schoppen : i < 7 ? Kleur.Harten : i < 10 ? Kleur.Ruiten : Kleur.Klaveren,
        rang: Rang.Twee,
      }));

      const html = renderToStaticMarkup(
        <PlayTable
          huidigeSlag={[]}
          handSpeler={[]}
          aanDeBeurt="Oost"
          onSpeelKaart={() => {}}
          leider="Oost"
          dummy="West"
          isDummyOpen={true}
          alleHanden={{
            Noord: [],
            Oost: leiderKaarten,
            Zuid: [],
            West: [],
          }}
          mensPositie="Zuid"
        />
      );

      expect(html).toContain('data-testid="gesloten-hand-stapel-oost"');
      expect(html).toContain('data-testid="gesloten-hand-teller-oost"');
      expect(html).toContain('tabular-nums');
    });
  });
});
