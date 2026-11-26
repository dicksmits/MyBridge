import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  DEFAULT_PREFERENCES,
  getWeergaveSpelerNaam,
  savePreferences,
  getStoredPreferences,
  type PlayerPreferences,
} from '../src/utils/playerPreferences';
import {
  userPreferencesStore,
  exporteerVolledigProfielNaarJson,
  herstelVolledigProfielUitJson,
} from '../src/stores/userPreferencesStore';
import { exportCompletedGameNaarPbn } from '../src/engine/pbn';
import type { CompletedGame } from '../src/types/gameHistory';
import { Kleur, Rang } from '../src/types/cards';
import { PlayerPreferencesModal } from '../src/ui/components/PlayerPreferencesModal';
import { I18nProvider } from '../src/i18n';
import { PlayTable } from '../src/ui/components/PlayTable';

describe('Sessie 241 — Voorkeuren: Eigen Spelersnaam instellen & weergeven', () => {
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

  describe('1. Helper getWeergaveSpelerNaam', () => {
    it('geeft de ingevulde spelersnaam terug in NL, EN en FR', () => {
      const prefs: Partial<PlayerPreferences> = { playerName: 'Dick' };
      expect(getWeergaveSpelerNaam(prefs, 'nl')).toBe('Dick');
      expect(getWeergaveSpelerNaam(prefs, 'en')).toBe('Dick');
      expect(getWeergaveSpelerNaam(prefs, 'fr')).toBe('Dick');
    });

    it('trimmed witruimte rondom de spelersnaam', () => {
      const prefs: Partial<PlayerPreferences> = { playerName: '  Dick  ' };
      expect(getWeergaveSpelerNaam(prefs, 'nl')).toBe('Dick');
    });

    it('valt bij een lege string of witruimte terug op de meertalige fallback (NL/EN/FR)', () => {
      expect(getWeergaveSpelerNaam({ playerName: '' }, 'nl')).toBe('Speler (jij)');
      expect(getWeergaveSpelerNaam({ playerName: '   ' }, 'nl')).toBe('Speler (jij)');
      expect(getWeergaveSpelerNaam(undefined, 'nl')).toBe('Speler (jij)');

      expect(getWeergaveSpelerNaam({ playerName: '' }, 'en')).toBe('Player (you)');
      expect(getWeergaveSpelerNaam(undefined, 'en')).toBe('Player (you)');

      expect(getWeergaveSpelerNaam({ playerName: '' }, 'fr')).toBe('Joueur (vous)');
      expect(getWeergaveSpelerNaam(undefined, 'fr')).toBe('Joueur (vous)');
    });
  });

  describe('2. Opslag, herladen en profiel export/import in userPreferencesStore', () => {
    it('slaat playerName op via savePreferences en herlaadt via getStoredPreferences', () => {
      const nieuwePrefs: PlayerPreferences = {
        ...DEFAULT_PREFERENCES,
        playerName: 'Dick',
      };
      savePreferences(nieuwePrefs);

      const geladen = getStoredPreferences();
      expect(geladen.playerName).toBe('Dick');
    });

    it('neemt playerName mee in exporteerVolledigProfielNaarJson en herstelt via herstelVolledigProfielUitJson', () => {
      userPreferencesStore.werkVoorkeurenBij({ playerName: 'Dick' });
      const json = exporteerVolledigProfielNaarJson();
      expect(json).toContain('"playerName": "Dick"');

      // Reset en herstel
      userPreferencesStore.werkVoorkeurenBij({ playerName: '' });
      expect(userPreferencesStore.haalVoorkeurenOp().playerName).toBe('');

      herstelVolledigProfielUitJson(json, 'overschrijven');
      expect(userPreferencesStore.haalVoorkeurenOp().playerName).toBe('Dick');
    });
  });

  describe('3. PBN-export met eigen spelersnaam', () => {
    it('vult [South "Dick"] en Zuid=Dick (Mens) in bij een ingestelde spelersnaam', () => {
      savePreferences({
        ...DEFAULT_PREFERENCES,
        playerName: 'Dick',
      });

      const game: CompletedGame = {
        id: 'test-game-1',
        timestamp: Date.now(),
        contract: null,
        contractString: '4H',
        leider: 'Zuid',
        tricksMade: 10,
        score: 420,
        vulnerability: 'None',
        isRondgepast: false,
        deal: {
          north: [{ kleur: Kleur.Schoppen, rang: Rang.Aas }],
          east: [{ kleur: Kleur.Harten, rang: Rang.Heer }],
          south: [{ kleur: Kleur.Ruiten, rang: Rang.Vrouw }],
          west: [{ kleur: Kleur.Klaveren, rang: Rang.Boer }],
        },
        biedverloop: [],
        slagen: [],
        gever: 'Zuid',
        mensPositie: 'Zuid',
      };

      const pbn = exportCompletedGameNaarPbn(game);
      expect(pbn).toContain('[South "Dick"]');
      expect(pbn).toContain('Zuid=Dick (Mens)');
    });

    it('valt bij lege spelersnaam terug op Speler (Z) in PBN', () => {
      savePreferences({
        ...DEFAULT_PREFERENCES,
        playerName: '',
      });

      const game: CompletedGame = {
        id: 'test-game-2',
        timestamp: Date.now(),
        contract: null,
        contractString: '4H',
        leider: 'Zuid',
        tricksMade: 10,
        score: 420,
        vulnerability: 'None',
        isRondgepast: false,
        deal: {
          north: [{ kleur: Kleur.Schoppen, rang: Rang.Aas }],
          east: [{ kleur: Kleur.Harten, rang: Rang.Heer }],
          south: [{ kleur: Kleur.Ruiten, rang: Rang.Vrouw }],
          west: [{ kleur: Kleur.Klaveren, rang: Rang.Boer }],
        },
        biedverloop: [],
        slagen: [],
        gever: 'Zuid',
        mensPositie: 'Zuid',
      };

      const pbn = exportCompletedGameNaarPbn(game);
      expect(pbn).toContain('[South "Speler (Z)"]');
      expect(pbn).toContain('Zuid=Speler (Z) (Mens)');
    });
  });

  describe('4. PlayerPreferencesModal — Spelersnaam invoerveld (NL/EN/FR)', () => {
    it('rendert het invoerveld met label en placeholder in NL, EN en FR', () => {
      const talen = [
        {
          taal: 'nl' as const,
          label: 'Spelersnaam',
          placeholder: 'Bijv. Dick (leeg = Speler (jij))',
        },
        {
          taal: 'en' as const,
          label: 'Player name',
          placeholder: 'E.g. Dick (empty = Player (you))',
        },
        {
          taal: 'fr' as const,
          label: 'Nom du joueur',
          placeholder: 'Ex. Dick (vide = Joueur (vous))',
        },
      ];

      for (const { taal, label, placeholder } of talen) {
        const html = renderToStaticMarkup(
          <I18nProvider initieleTaal={taal}>
            <PlayerPreferencesModal
              onClose={() => {}}
              preferences={{ ...DEFAULT_PREFERENCES, taal, playerName: '' }}
              onSave={() => {}}
            />
          </I18nProvider>
        );

        expect(html).toContain('data-testid="voorkeuren-spelersnaam-input"');
        expect(html).toContain(label);
        expect(html).toContain(placeholder);
      }
    });
  });

  describe('5. Speeltafel weergave van spelersnaam bij Zuid', () => {
    it('toont de gekozen spelersnaam in de zitplaatsbadge van Zuid op de Speeltafel', () => {
      savePreferences({
        ...DEFAULT_PREFERENCES,
        playerName: 'Dick',
      });

      const html = renderToStaticMarkup(
        <I18nProvider initieleTaal="nl">
          <PlayTable
            huidigeSlag={[]}
            handSpeler={[{ kleur: Kleur.Schoppen, rang: Rang.Aas }]}
            aanDeBeurt="Zuid"
            onSpeelKaart={() => {}}
            alleHanden={{
              Noord: [],
              Oost: [],
              Zuid: [{ kleur: Kleur.Schoppen, rang: Rang.Aas }],
              West: [],
            }}
            contract="4♥ door Zuid"
            leider="Zuid"
            dummy="Noord"
            mensPositie="Zuid"
            slagenStand={{ nz: 0, ow: 0 }}
          />
        </I18nProvider>
      );

      // De zitplaatsbadge bij Zuid bevat nu 'Dick' in plaats van hardcoded 'Speler (Jij)'
      const zuidSeatHand = html.split('data-testid="zuid-seat-hand"')[0];
      expect(zuidSeatHand).toContain('Dick');
    });
  });
});
