import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  DEFAULT_ROBOT_REKENBUDGET,
  MAX_VEILIGE_PIMC_TIJD_MS,
  MAX_VEILIGE_PIMC_WERELDEN,
  MIN_VEILIGE_PIMC_TIJD_MS,
  MIN_VEILIGE_PIMC_WERELDEN,
  ROBOT_REKENBUDGET_CONFIGS,
  ROBOT_REKENBUDGET_VOLGORDE,
  begrensPimcBudget,
  getActiefRobotRekenBudgetProfiel,
  haalRobotRekenBudgetConfig,
  losEffectiefPimcBudgetOp,
  normaliseerRobotRekenBudgetProfiel,
  resetActiefRobotRekenBudgetProfiel,
  setActiefRobotRekenBudgetProfiel,
  type RobotRekenBudgetProfiel,
} from '../src/engine/ai/robotRekenBudget';
import { bepaalSlemPimcBudget } from '../src/engine/ai/slemAfspel';
import {
  evalueerMetPimc,
  wisPimcEvaluatieCache,
} from '../src/engine/ai/ddsStrategy';
import type { SpeelContext } from '../src/engine/ai/playPipeline';
import { Kleur, Rang, type Deal, type Kaart } from '../src/types/cards';
import {
  DEFAULT_PREFERENCES,
  getStoredPreferences,
  savePreferences,
} from '../src/utils/playerPreferences';
import {
  USER_PREFERENCES_STORAGE_KEY,
  UserPreferencesStore,
} from '../src/stores/userPreferencesStore';
import { PersistentStorageService } from '../src/services/persistentStorage';
import { UserBiddingSystemStore } from '../src/storage/userBiddingSystemStore';
import { CustomConventionsStore } from '../src/storage/customConventionsStore';
import { PlayerPreferencesModal } from '../src/ui/components/PlayerPreferencesModal';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { nlVertalingen as nl } from '../src/i18n/locales/nl';
import { enVertalingen as en } from '../src/i18n/locales/en';
import { frVertalingen as fr } from '../src/i18n/locales/fr';
import { APP_SESSION, APP_VERSION } from '../src/config/version';

function maakMemoryStorage(): Storage {
  let opslag: Record<string, string> = {};
  return {
    getItem: (k: string) => opslag[k] ?? null,
    setItem: (k: string, v: string) => {
      opslag[k] = v;
    },
    removeItem: (k: string) => {
      delete opslag[k];
    },
    clear: () => {
      opslag = {};
    },
    key: (i: number) => Object.keys(opslag)[i] ?? null,
    get length() {
      return Object.keys(opslag).length;
    },
  } as Storage;
}

function k(kleur: Kleur, rang: Rang): Kaart {
  return { kleur, rang };
}

function maakCompactEindspelContext(): SpeelContext {
  const deal: Deal = {
    north: [
      k(Kleur.Schoppen, Rang.Aas),
      k(Kleur.Harten, Rang.Heer),
      k(Kleur.Ruiten, Rang.Aas),
      k(Kleur.Klaveren, Rang.Twee),
    ],
    south: [
      k(Kleur.Schoppen, Rang.Heer),
      k(Kleur.Harten, Rang.Aas),
      k(Kleur.Ruiten, Rang.Vrouw),
      k(Kleur.Klaveren, Rang.Aas),
    ],
    east: [
      k(Kleur.Schoppen, Rang.Vrouw),
      k(Kleur.Harten, Rang.Vrouw),
      k(Kleur.Ruiten, Rang.Heer),
      k(Kleur.Klaveren, Rang.Heer),
    ],
    west: [
      k(Kleur.Schoppen, Rang.Boer),
      k(Kleur.Harten, Rang.Boer),
      k(Kleur.Ruiten, Rang.Boer),
      k(Kleur.Klaveren, Rang.Vrouw),
    ],
  };

  return {
    huidigeSlag: [],
    huidigeSlagSpelers: [],
    legaleKaarten: [...deal.south],
    hand: [...deal.south],
    dummy: [...deal.north],
    deal,
    positie: 'south',
    leiderPositie: 'south',
    dummyPositie: 'north',
    contract: '3SA',
    trickNumber: 10,
    gespeeldeSlagen: [],
  };
}

describe('Sessie 381 — Variabele reken-/tijdbudget voor robots (Monte-Carlo / DDS)', () => {
  let memoryStorage: Storage;

  beforeEach(() => {
    memoryStorage = maakMemoryStorage();
    const doel = typeof window !== 'undefined' ? window : globalThis;
    Object.defineProperty(doel, 'localStorage', {
      value: memoryStorage,
      writable: true,
      configurable: true,
    });
    resetActiefRobotRekenBudgetProfiel();
    wisPimcEvaluatieCache();
    stelActieveTaalIn('nl');
  });

  afterEach(() => {
    resetActiefRobotRekenBudgetProfiel();
    stelActieveTaalIn('nl');
  });

  describe('1. Budgetprofielen, monotonie & veilige plafonds', () => {
    it('definieert precies 3 overzichtelijke profielen met wedstrijd als standaard', () => {
      expect(ROBOT_REKENBUDGET_VOLGORDE).toEqual(['vlot', 'wedstrijd', 'doordacht']);
      expect(DEFAULT_ROBOT_REKENBUDGET).toBe('wedstrijd');
      expect(getActiefRobotRekenBudgetProfiel()).toBe('wedstrijd');
    });

    it('schaalt werelden, tijdbudget en slemfactor strikt monotoon onder veilige bovengrenzen', () => {
      const vlot = ROBOT_REKENBUDGET_CONFIGS.vlot;
      const wedstrijd = ROBOT_REKENBUDGET_CONFIGS.wedstrijd;
      const doordacht = ROBOT_REKENBUDGET_CONFIGS.doordacht;

      expect(vlot.hoofdWerelden).toBeLessThan(wedstrijd.hoofdWerelden);
      expect(wedstrijd.hoofdWerelden).toBeLessThan(doordacht.hoofdWerelden);
      expect(vlot.hoofdMaxTijdMs).toBeLessThan(wedstrijd.hoofdMaxTijdMs);
      expect(wedstrijd.hoofdMaxTijdMs).toBeLessThan(doordacht.hoofdMaxTijdMs);

      expect(vlot.tactischWerelden).toBeLessThan(wedstrijd.tactischWerelden);
      expect(wedstrijd.tactischWerelden).toBeLessThan(doordacht.tactischWerelden);
      expect(vlot.tactischMaxTijdMs).toBeLessThan(wedstrijd.tactischMaxTijdMs);
      expect(wedstrijd.tactischMaxTijdMs).toBeLessThan(doordacht.tactischMaxTijdMs);

      expect(vlot.slemSchaalFactor).toBeLessThan(wedstrijd.slemSchaalFactor);
      expect(wedstrijd.slemSchaalFactor).toBeLessThan(doordacht.slemSchaalFactor);
      expect(wedstrijd.slemSchaalFactor).toBe(1);

      for (const profiel of ROBOT_REKENBUDGET_VOLGORDE) {
        const cfg = haalRobotRekenBudgetConfig(profiel);
        expect(cfg.hoofdWerelden).toBeGreaterThanOrEqual(MIN_VEILIGE_PIMC_WERELDEN);
        expect(cfg.hoofdWerelden).toBeLessThanOrEqual(MAX_VEILIGE_PIMC_WERELDEN);
        expect(cfg.hoofdMaxTijdMs).toBeGreaterThanOrEqual(MIN_VEILIGE_PIMC_TIJD_MS);
        expect(cfg.hoofdMaxTijdMs).toBeLessThanOrEqual(MAX_VEILIGE_PIMC_TIJD_MS);
      }
      // Bovengrens blijft bewust compact voor soepele browser-/WASM-responsiviteit
      expect(MAX_VEILIGE_PIMC_TIJD_MS).toBeLessThanOrEqual(300);
      expect(MAX_VEILIGE_PIMC_WERELDEN).toBeLessThanOrEqual(64);
    });

    it('begrenst extreme of ongeldige budget-waarden veilig binnen [MIN, MAX]', () => {
      expect(
        begrensPimcBudget({ aantalWerelden: 99999, maxTijdMs: 60000 })
      ).toEqual({
        aantalWerelden: MAX_VEILIGE_PIMC_WERELDEN,
        maxTijdMs: MAX_VEILIGE_PIMC_TIJD_MS,
      });

      expect(
        begrensPimcBudget({ aantalWerelden: -5, maxTijdMs: 0 })
      ).toEqual({
        aantalWerelden: MIN_VEILIGE_PIMC_WERELDEN,
        maxTijdMs: MIN_VEILIGE_PIMC_TIJD_MS,
      });

      expect(
        begrensPimcBudget({ aantalWerelden: Number.NaN, maxTijdMs: Number.POSITIVE_INFINITY })
      ).toEqual({
        aantalWerelden: ROBOT_REKENBUDGET_CONFIGS.wedstrijd.hoofdWerelden,
        maxTijdMs: MAX_VEILIGE_PIMC_TIJD_MS,
      });

      // In expliciete testmodus mag Infinity doorstromen, maar een eindige extreme waarde wordt alsnog afgekapt
      const testInf = begrensPimcBudget(
        { aantalWerelden: 20, maxTijdMs: Infinity },
        { staOneindigeTijdToe: true }
      );
      expect(testInf.maxTijdMs).toBe(Infinity);
      const testTeHoog = begrensPimcBudget(
        { aantalWerelden: 500, maxTijdMs: 5000 },
        { staOneindigeTijdToe: true }
      );
      expect(testTeHoog).toEqual({
        aantalWerelden: MAX_VEILIGE_PIMC_WERELDEN,
        maxTijdMs: MAX_VEILIGE_PIMC_TIJD_MS,
      });
    });

    it('normaliseert corrupte of verouderde profielwaarden veilig naar wedstrijd', () => {
      expect(normaliseerRobotRekenBudgetProfiel('vlot')).toBe('vlot');
      expect(normaliseerRobotRekenBudgetProfiel('wedstrijd')).toBe('wedstrijd');
      expect(normaliseerRobotRekenBudgetProfiel('doordacht')).toBe('doordacht');
      expect(normaliseerRobotRekenBudgetProfiel('extreem_10000ms')).toBe('wedstrijd');
      expect(normaliseerRobotRekenBudgetProfiel(999)).toBe('wedstrijd');
      expect(normaliseerRobotRekenBudgetProfiel(null)).toBe('wedstrijd');
      expect(normaliseerRobotRekenBudgetProfiel(undefined)).toBe('wedstrijd');
      expect(normaliseerRobotRekenBudgetProfiel({})).toBe('wedstrijd');
    });
  });

  describe('2. Voorkeuren-opslag, synchronisatie & corruptieherstel', () => {
    it('slaat robotRekenBudget op en herstelt ongeldige/verouderde opgeslagen waarden veilig', () => {
      expect(DEFAULT_PREFERENCES.robotRekenBudget).toBe('wedstrijd');

      savePreferences({ ...DEFAULT_PREFERENCES, robotRekenBudget: 'doordacht' });
      expect(getActiefRobotRekenBudgetProfiel()).toBe('doordacht');
      expect(getStoredPreferences().robotRekenBudget).toBe('doordacht');

      // Simuleer corrupte of verouderde opgeslagen waarde
      memoryStorage.setItem(
        'mybridge_player_preferences',
        JSON.stringify({ ...DEFAULT_PREFERENCES, robotRekenBudget: 'onbekend_extreem' })
      );
      const hersteld = getStoredPreferences();
      expect(hersteld.robotRekenBudget).toBe('wedstrijd');
      expect(getActiefRobotRekenBudgetProfiel()).toBe('wedstrijd');
    });

    it('synchroniseert UserPreferencesStore (initialiseer, werkVoorkeurenBij en profiel-backup) met actief budget', async () => {
      const storage = new PersistentStorageService();
      await storage.initialiseer();
      const biddingStore = new UserBiddingSystemStore();
      const customStore = new CustomConventionsStore();

      await storage.schrijfItem(USER_PREFERENCES_STORAGE_KEY, {
        ...DEFAULT_PREFERENCES,
        robotRekenBudget: 'corrupt_legacy_level' as unknown as RobotRekenBudgetProfiel,
      });

      const store = new UserPreferencesStore({
        persistentStorage: storage,
        biddingSystemStore: biddingStore,
        customConventionsStore: customStore,
        debounceMs: 5,
      });
      await store.initialiseer();

      expect(store.haalVoorkeurenOp().robotRekenBudget).toBe('wedstrijd');
      expect(getActiefRobotRekenBudgetProfiel()).toBe('wedstrijd');

      store.werkVoorkeurenBij({ robotRekenBudget: 'vlot' });
      expect(store.haalVoorkeurenOp().robotRekenBudget).toBe('vlot');
      expect(getActiefRobotRekenBudgetProfiel()).toBe('vlot');

      // Export & herstel behouden de keuze
      const backupJson = store.exporteerVolledigProfielNaarJson();
      store.werkVoorkeurenBij({ robotRekenBudget: 'doordacht' });
      expect(getActiefRobotRekenBudgetProfiel()).toBe('doordacht');

      await store.herstelVolledigProfielUitJson(backupJson, 'overschrijven', 'nl');
      expect(store.haalVoorkeurenOp().robotRekenBudget).toBe('vlot');
      expect(getActiefRobotRekenBudgetProfiel()).toBe('vlot');
    });
  });

  describe('3. Doorwerking naar Monte-Carlo (PIMC) & Slem-afspel', () => {
    it('stuurt losEffectiefPimcBudgetOp aan vanuit het actieve profiel zonder de UI te overbelasten', () => {
      setActiefRobotRekenBudgetProfiel('vlot');
      const vlotHoofd = losEffectiefPimcBudgetOp('hoofd', undefined, { isTestEnv: false });
      const vlotTactisch = losEffectiefPimcBudgetOp('tactisch', undefined, { isTestEnv: false });

      setActiefRobotRekenBudgetProfiel('doordacht');
      const doordachtHoofd = losEffectiefPimcBudgetOp('hoofd', undefined, { isTestEnv: false });
      const doordachtTactisch = losEffectiefPimcBudgetOp('tactisch', undefined, {
        isTestEnv: false,
      });

      expect(vlotHoofd.aantalWerelden).toBeLessThan(doordachtHoofd.aantalWerelden);
      expect(vlotHoofd.maxTijdMs).toBeLessThan(doordachtHoofd.maxTijdMs);
      expect(vlotTactisch.aantalWerelden).toBeLessThan(doordachtTactisch.aantalWerelden);
      expect(vlotTactisch.maxTijdMs).toBeLessThan(doordachtTactisch.maxTijdMs);
      expect(doordachtHoofd.maxTijdMs).toBeLessThanOrEqual(MAX_VEILIGE_PIMC_TIJD_MS);
    });

    it('schaalt bepaalSlemPimcBudget met het actieve profiel en behoudt exacte baseline bij wedstrijd', () => {
      setActiefRobotRekenBudgetProfiel('wedstrijd');
      expect(bepaalSlemPimcBudget(5)).toEqual({ aantalWerelden: 10, maxTijdMs: 55 });

      setActiefRobotRekenBudgetProfiel('vlot');
      const slemVlot = bepaalSlemPimcBudget(5);
      expect(slemVlot.aantalWerelden).toBeLessThan(10);
      expect(slemVlot.maxTijdMs).toBeLessThan(55);

      setActiefRobotRekenBudgetProfiel('doordacht');
      const slemDoordacht = bepaalSlemPimcBudget(5);
      expect(slemDoordacht.aantalWerelden).toBeGreaterThan(10);
      expect(slemDoordacht.maxTijdMs).toBeGreaterThan(55);
      expect(slemDoordacht.maxTijdMs).toBeLessThanOrEqual(MAX_VEILIGE_PIMC_TIJD_MS);
    });

    it('past evalueerMetPimc het actieve budgetprofiel toe en kapt extreme overrides veilig af', () => {
      const ctx = maakCompactEindspelContext();

      setActiefRobotRekenBudgetProfiel('vlot');
      const resVlot = evalueerMetPimc(ctx, { seed: 381 });

      setActiefRobotRekenBudgetProfiel('wedstrijd');
      const resWedstrijd = evalueerMetPimc(ctx, { seed: 381 });

      expect(resVlot.aantalWerelden).toBeLessThanOrEqual(
        ROBOT_REKENBUDGET_CONFIGS.vlot.hoofdWerelden
      );
      expect(resWedstrijd.aantalWerelden).toBeGreaterThan(resVlot.aantalWerelden);
      expect(resWedstrijd.aantalWerelden).toBeLessThanOrEqual(
        ROBOT_REKENBUDGET_CONFIGS.wedstrijd.hoofdWerelden
      );

      // Extreme override wordt veilig afgekapt onder MAX_VEILIGE_PIMC_WERELDEN
      const resGekapt = evalueerMetPimc(ctx, {
        seed: 382,
        aantalWerelden: 9999,
      });
      expect(resGekapt.aantalWerelden).toBeLessThanOrEqual(MAX_VEILIGE_PIMC_WERELDEN);
    });
  });

  describe('4. Voorkeuren-UI: Tabblad Robots (gedrag & sterkte) in NL / EN / FR', () => {
    it('toont het tabblad Robots in de tabbalk op stabiele plek tussen Niveau en Backup', () => {
      const html = renderToStaticMarkup(
        <I18nProvider>
          <PlayerPreferencesModal
            preferences={DEFAULT_PREFERENCES}
            onSave={() => {}}
            onClose={() => {}}
          />
        </I18nProvider>
      );

      const posPres = html.indexOf('data-testid="voorkeuren-tab-presentatie"');
      const posSort = html.indexOf('data-testid="voorkeuren-tab-sortering"');
      const posNiv = html.indexOf('data-testid="voorkeuren-tab-niveau"');
      const posRobots = html.indexOf('data-testid="voorkeuren-tab-robots"');
      const posBack = html.indexOf('data-testid="voorkeuren-tab-backup"');

      expect(posPres).toBeGreaterThan(-1);
      expect(posSort).toBeGreaterThan(posPres);
      expect(posNiv).toBeGreaterThan(posSort);
      expect(posRobots).toBeGreaterThan(posNiv);
      expect(posBack).toBeGreaterThan(posRobots);
      expect(html).toContain('Robots (gedrag &amp; sterkte)');
    });

    it('rendert 3 praktische budgetkeuzes zonder ruwe sliders en met Classic Light styling in NL, EN en FR', () => {
      const verwachteTitels: Record<'nl' | 'en' | 'fr', { tab: string; opties: [string, string, string] }> = {
        nl: {
          tab: 'Robots (gedrag &amp; sterkte)',
          opties: ['Vlot', 'Wedstrijd', 'Doordacht'],
        },
        en: {
          tab: 'Robots (behaviour &amp; strength)',
          opties: ['Fast', 'Match', 'Thoughtful'],
        },
        fr: {
          tab: 'Robots (comportement &amp; niveau)',
          opties: ['Rapide', 'Tournoi', 'Réfléchi'],
        },
      };

      for (const taal of ['nl', 'en', 'fr'] as const) {
        stelActieveTaalIn(taal);
        const html = renderToStaticMarkup(
          <I18nProvider>
            <PlayerPreferencesModal
              preferences={{ ...DEFAULT_PREFERENCES, taal, robotRekenBudget: 'wedstrijd' }}
              onSave={() => {}}
              onClose={() => {}}
              initieleTab="robots"
            />
          </I18nProvider>
        );

        expect(html).toContain(verwachteTitels[taal].tab);
        expect(html).toContain('data-testid="voorkeuren-paneel-robots"');
        expect(html).toContain('data-testid="robot-budget-option-vlot"');
        expect(html).toContain('data-testid="robot-budget-option-wedstrijd"');
        expect(html).toContain('data-testid="robot-budget-option-doordacht"');
        expect(html).toContain('data-testid="robot-budget-bieden-toelichting"');
        for (const label of verwachteTitels[taal].opties) {
          expect(html).toContain(label);
        }

        // Geen ruwe ms- of node-sliders in het paneel
        expect(html).not.toContain('type="range"');
        // Classic Light groen accent en tabular-nums
        expect(html).toContain('#1E5631');
        expect(html).toContain('tabular-nums');
      }
    });

    it('heeft 100% sleutelpariteit in NL, EN en FR voor voorkeuren.tabs.robots en voorkeuren.robots', () => {
      expect(nl.voorkeuren.tabs.robots).toBeTruthy();
      expect(en.voorkeuren?.tabs?.robots).toBeTruthy();
      expect(fr.voorkeuren?.tabs?.robots).toBeTruthy();

      const nlKeys = Object.keys(nl.voorkeuren.robots).sort();
      const enKeys = Object.keys(en.voorkeuren?.robots ?? {}).sort();
      const frKeys = Object.keys(fr.voorkeuren?.robots ?? {}).sort();

      expect(enKeys).toEqual(nlKeys);
      expect(frKeys).toEqual(nlKeys);
      expect(nlKeys.length).toBeGreaterThanOrEqual(10);
    });
  });

  describe('5. Versie-integriteit (B17)', () => {
    it('staat op Sessie 381 met behoud van Alpha 1.0.0', () => {
      expect(APP_SESSION).toBeGreaterThanOrEqual(381);
      expect(APP_VERSION).toBe('Alpha 1.1.0');
    });
  });
});
