import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  DEFAULT_ROBOT_BIED_AGRESSIVITEIT,
  DEFAULT_ROBOT_SPEELPAUZE,
  ROBOT_BIED_AGRESSIVITEIT_VOLGORDE,
  ROBOT_SPEELPAUZE_CONFIGS,
  ROBOT_SPEELPAUZE_VOLGORDE,
  bepaalRobotActieVertragingMs,
  getActieveRobotBiedAgressiviteit,
  getActieveRobotSpeelPauze,
  isGeldigeRobotBiedAgressiviteit,
  isGeldigeRobotSpeelPauze,
  normaliseerRobotBiedAgressiviteit,
  normaliseerRobotSpeelPauze,
  resetActiefRobotGedrag,
  setActieveRobotBiedAgressiviteit,
  setActieveRobotSpeelPauze,
  type RobotBiedAgressiviteit,
  type RobotSpeelPauze,
} from '../src/engine/ai/robotGedrag';
import {
  DEFAULT_PREFERENCES,
  getStoredPreferences,
  savePreferences,
} from '../src/utils/playerPreferences';
import {
  DEFAULT_USER_PREFERENCES,
  UserPreferencesStore,
} from '../src/stores/userPreferencesStore';
import { PersistentStorageService } from '../src/services/persistentStorage';
import {
  ThreeStepSlider,
  berekenSliderStapUitRatio,
  berekenSliderStapUitToets,
} from '../src/ui/components/ThreeStepSlider';
import { PlayerPreferencesModal } from '../src/ui/components/PlayerPreferencesModal';
import { stelActieveTaalIn } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import { bepaalBieding } from '../src/engine/biddingEngine';
import { BodType, Kleur as BiedKleur, type BiedContext } from '../src/types/bidding';
import { Kleur, Rang, type Hand, type Kaart } from '../src/types/cards';
import { RobotSpeler } from '../src/engine/players/robotPlayer';
import { APP_SESSION, APP_VERSION } from '../src/config/version';

function maakKaart(kleur: Kleur, rang: Rang): Kaart {
  return { kleur, rang };
}

function maakHand(def: { s: Rang[]; h: Rang[]; d: Rang[]; c: Rang[] }): Hand {
  return [
    ...def.s.map((r) => maakKaart(Kleur.Schoppen, r)),
    ...def.h.map((r) => maakKaart(Kleur.Harten, r)),
    ...def.d.map((r) => maakKaart(Kleur.Ruiten, r)),
    ...def.c.map((r) => maakKaart(Kleur.Klaveren, r)),
  ];
}

function maakGeheugenLocalStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear() {
      data.clear();
    },
    getItem(key: string) {
      return data.has(key) ? data.get(key)! : null;
    },
    key(index: number) {
      return Array.from(data.keys())[index] ?? null;
    },
    removeItem(key: string) {
      data.delete(key);
    },
    setItem(key: string, value: string) {
      data.set(key, String(value));
    },
  };
}

describe('Sessie 387 — Robot-voorkeuren als 3-staps sliders (Denkniveau, Biedagressiviteit & Speelpauze)', () => {
  const origineleWindow = globalThis.window;

  beforeEach(() => {
    resetActiefRobotGedrag();
    savePreferences({ ...DEFAULT_PREFERENCES });
    stelActieveTaalIn('nl');
  });

  afterEach(() => {
    resetActiefRobotGedrag();
    savePreferences({ ...DEFAULT_PREFERENCES });
    stelActieveTaalIn('nl');
    if (origineleWindow === undefined) {
      // @ts-expect-error test cleanup
      delete globalThis.window;
    } else {
      globalThis.window = origineleWindow;
    }
  });

  describe('1. Robotgedrag defaults, normalisatie en voorkeuren-persistentie', () => {
    it('heeft veilige defaults en exact 3 geordende standen voor biedagressiviteit en speelpauze', () => {
      expect(DEFAULT_ROBOT_BIED_AGRESSIVITEIT).toBe('normal');
      expect(DEFAULT_ROBOT_SPEELPAUZE).toBe('normal');
      expect(ROBOT_BIED_AGRESSIVITEIT_VOLGORDE).toEqual(['defensive', 'normal', 'aggressive']);
      expect(ROBOT_SPEELPAUZE_VOLGORDE).toEqual(['fast', 'normal', 'relaxed']);

      expect(isGeldigeRobotBiedAgressiviteit('defensive')).toBe(true);
      expect(isGeldigeRobotBiedAgressiviteit('normal')).toBe(true);
      expect(isGeldigeRobotBiedAgressiviteit('aggressive')).toBe(true);
      expect(isGeldigeRobotBiedAgressiviteit('wild')).toBe(false);

      expect(isGeldigeRobotSpeelPauze('fast')).toBe(true);
      expect(isGeldigeRobotSpeelPauze('normal')).toBe(true);
      expect(isGeldigeRobotSpeelPauze('relaxed')).toBe(true);
      expect(isGeldigeRobotSpeelPauze('traag')).toBe(false);

      expect(normaliseerRobotBiedAgressiviteit('onbekend')).toBe('normal');
      expect(normaliseerRobotSpeelPauze(null)).toBe('normal');

      expect(DEFAULT_PREFERENCES.robotBiedAgressiviteit).toBe('normal');
      expect(DEFAULT_PREFERENCES.robotSpeelPauze).toBe('normal');
      expect(DEFAULT_USER_PREFERENCES.robotBiedAgressiviteit).toBe('normal');
      expect(DEFAULT_USER_PREFERENCES.robotSpeelPauze).toBe('normal');
    });

    it('migreert oudere localStorage-voorkeuren zonder nieuwe velden veilig naar normal en bewaart opgeslagen keuzes', () => {
      const storage = maakGeheugenLocalStorage();
      // @ts-expect-error lichtgewicht window stub voor localStorage
      globalThis.window = { localStorage: storage };

      storage.setItem(
        'mybridge_player_preferences',
        JSON.stringify({ taal: 'nl', robotRekenBudget: 'vlot' })
      );

      const gemigreerd = getStoredPreferences();
      expect(gemigreerd.robotBiedAgressiviteit).toBe('normal');
      expect(gemigreerd.robotSpeelPauze).toBe('normal');

      savePreferences({
        ...gemigreerd,
        robotBiedAgressiviteit: 'aggressive',
        robotSpeelPauze: 'relaxed',
      });
      expect(getActieveRobotBiedAgressiviteit()).toBe('aggressive');
      expect(getActieveRobotSpeelPauze()).toBe('relaxed');

      const herladen = getStoredPreferences();
      expect(herladen.robotBiedAgressiviteit).toBe('aggressive');
      expect(herladen.robotSpeelPauze).toBe('relaxed');
    });

    it('bewaart en herstelt biedagressiviteit en speelpauze via UserPreferencesStore en profielback-up', async () => {
      const memStorage = new PersistentStorageService({
        indexedDB: null,
        localStorage: maakGeheugenLocalStorage(),
      });
      const store = new UserPreferencesStore({ persistentStorage: memStorage, debounceMs: 5 });
      await store.initialiseer();

      expect(store.haalVoorkeurenOp().robotBiedAgressiviteit).toBe('normal');
      expect(store.haalVoorkeurenOp().robotSpeelPauze).toBe('normal');

      store.werkVoorkeurenBij({
        robotBiedAgressiviteit: 'defensive',
        robotSpeelPauze: 'fast',
      });
      await store.flush();

      expect(getActieveRobotBiedAgressiviteit()).toBe('defensive');
      expect(getActieveRobotSpeelPauze()).toBe('fast');

      const backupJson = store.exporteerVolledigProfielNaarJson(new Date('2026-12-16T10:00:00Z'));

      const store2 = new UserPreferencesStore({
        persistentStorage: new PersistentStorageService({
          indexedDB: null,
          localStorage: maakGeheugenLocalStorage(),
        }),
        debounceMs: 5,
      });
      await store2.initialiseer();
      await store2.herstelVolledigProfielUitJson(backupJson, 'overschrijven', 'nl');

      expect(store2.haalVoorkeurenOp().robotBiedAgressiviteit).toBe('defensive');
      expect(store2.haalVoorkeurenOp().robotSpeelPauze).toBe('fast');
    });
  });

  describe('2. Herbruikbare 3-staps slidercomponent & Robot-voorkeuren UI (NL/EN/FR)', () => {
    it('rekent klik-/sleep-ratio en toetsenbordnavigatie exact om naar stap 0, 1 of 2', () => {
      expect(berekenSliderStapUitRatio(-0.2)).toBe(0);
      expect(berekenSliderStapUitRatio(0.0)).toBe(0);
      expect(berekenSliderStapUitRatio(0.24)).toBe(0);
      expect(berekenSliderStapUitRatio(0.26)).toBe(1);
      expect(berekenSliderStapUitRatio(0.5)).toBe(1);
      expect(berekenSliderStapUitRatio(0.74)).toBe(1);
      expect(berekenSliderStapUitRatio(0.76)).toBe(2);
      expect(berekenSliderStapUitRatio(1.4)).toBe(2);

      expect(berekenSliderStapUitToets(0, 'ArrowRight')).toBe(1);
      expect(berekenSliderStapUitToets(1, 'ArrowUp')).toBe(2);
      expect(berekenSliderStapUitToets(2, 'ArrowRight')).toBe(2);
      expect(berekenSliderStapUitToets(2, 'ArrowLeft')).toBe(1);
      expect(berekenSliderStapUitToets(1, 'ArrowDown')).toBe(0);
      expect(berekenSliderStapUitToets(0, 'ArrowLeft')).toBe(0);
      expect(berekenSliderStapUitToets(2, 'Home')).toBe(0);
      expect(berekenSliderStapUitToets(0, 'End')).toBe(2);
      expect(berekenSliderStapUitToets(1, 'Enter')).toBeNull();
    });

    it('rendert ThreeStepSlider met toegankelijke ARIA-attributen, 3 stappen en Zero-Layout-Shift opbouw', () => {
      const html = renderToStaticMarkup(
        <ThreeStepSlider<'defensive' | 'normal' | 'aggressive'>
          id="test-slider"
          testId="slider-test"
          label="Biedagressiviteit"
          value="normal"
          onChange={() => {}}
          options={[
            {
              value: 'defensive',
              label: 'Verdedigend',
              description: 'Terughoudender op grensgevallen.',
              testId: 'opt-defensive',
            },
            {
              value: 'normal',
              label: 'Normaal',
              badge: 'Standaard',
              description: 'Standaard systeemkaart-biedgedrag.',
              testId: 'opt-normal',
            },
            {
              value: 'aggressive',
              label: 'Agressief',
              description: 'Ondernemender op grensgevallen.',
              testId: 'opt-aggressive',
            },
          ]}
        />
      );

      expect(html).toContain('role="slider"');
      expect(html).toContain('aria-valuemin="0"');
      expect(html).toContain('aria-valuemax="2"');
      expect(html).toContain('aria-valuenow="1"');
      expect(html).toContain('aria-valuetext="Normaal"');
      expect(html).toContain('data-testid="opt-defensive"');
      expect(html).toContain('data-testid="opt-normal"');
      expect(html).toContain('data-testid="opt-aggressive"');
      expect(html).toContain('min-h-');
      expect(html).toContain('#1E5631');
    });

    it('toont alle 3 robot-sliders (Denkniveau, Biedagressiviteit, Speelpauze) in NL, EN en FR met 100% sleutelpariteit', () => {
      const nlKeys = Object.keys(nlVertalingen.voorkeuren.robots).sort();
      const enKeys = Object.keys(enVertalingen.voorkeuren?.robots ?? {}).sort();
      const frKeys = Object.keys(frVertalingen.voorkeuren?.robots ?? {}).sort();
      expect(enKeys).toEqual(nlKeys);
      expect(frKeys).toEqual(nlKeys);

      const verwachteLabelsPerTaal: Array<{
        taal: 'nl' | 'en' | 'fr';
        woorden: string[];
      }> = [
        {
          taal: 'nl',
          woorden: ['Vlot', 'Wedstrijd', 'Doordacht', 'Verdedigend', 'Normaal', 'Agressief', 'Snel', 'Rustig'],
        },
        {
          taal: 'en',
          woorden: ['Fast', 'Match', 'Thoughtful', 'Defensive', 'Normal', 'Aggressive', 'Relaxed'],
        },
        {
          taal: 'fr',
          woorden: ['Rapide', 'Tournoi', 'Réfléchi', 'Prudent', 'Normal', 'Agressif', 'Calme'],
        },
      ];

      for (const { taal, woorden } of verwachteLabelsPerTaal) {
        stelActieveTaalIn(taal);
        const html = renderToStaticMarkup(
          <PlayerPreferencesModal
            preferences={{
              ...DEFAULT_PREFERENCES,
              taal,
              robotRekenBudget: 'wedstrijd',
              robotBiedAgressiviteit: 'normal',
              robotSpeelPauze: 'normal',
            }}
            initieleTab="robots"
            onSave={() => {}}
            onClose={() => {}}
          />
        );

        expect(html).toContain('data-testid="voorkeuren-paneel-robots"');
        expect(html).toContain('data-testid="slider-robot-rekenbudget"');
        expect(html).toContain('data-testid="slider-robot-bied-agressiviteit"');
        expect(html).toContain('data-testid="slider-robot-speelpauze"');
        expect(html).toContain('data-testid="robot-budget-option-vlot"');
        expect(html).toContain('data-testid="robot-budget-option-wedstrijd"');
        expect(html).toContain('data-testid="robot-budget-option-doordacht"');
        expect(html).toContain('data-testid="robot-agressiviteit-option-defensive"');
        expect(html).toContain('data-testid="robot-agressiviteit-option-normal"');
        expect(html).toContain('data-testid="robot-agressiviteit-option-aggressive"');
        expect(html).toContain('data-testid="robot-speelpauze-option-fast"');
        expect(html).toContain('data-testid="robot-speelpauze-option-normal"');
        expect(html).toContain('data-testid="robot-speelpauze-option-relaxed"');
        for (const woord of woorden) {
          expect(html).toContain(woord);
        }
      }
    });
  });

  describe('3. Biedagressiviteit in de biedmotor (grensgevallen zonder regressies bij normal)', () => {
    it('houdt duidelijke handen en normal-modus 100% gelijk aan het huidige biedgedrag', () => {
      const openingContext: BiedContext = {
        biedverloop: [],
        kwetsbaarheid: { wij: false, zij: false },
        isGedoubleerd: false,
        isRegedoubleerd: false,
        speler: 'south',
        isAanBod: true,
      };

      const duidelijke1SaHand = maakHand({
        s: [Rang.Aas, Rang.Vrouw, Rang.Vier, Rang.Twee],
        h: [Rang.Heer, Rang.Boer, Rang.Vijf],
        d: [Rang.Aas, Rang.Tien, Rang.Drie],
        c: [Rang.Heer, Rang.Acht, Rang.Zes],
      }); // 16 HCP 4-3-3-3

      for (const stand of ['defensive', 'normal', 'aggressive'] as RobotBiedAgressiviteit[]) {
        const res = bepaalBieding(duidelijke1SaHand, openingContext, 'nbb-standaard-hoog', {
          biedAgressiviteit: stand,
        });
        expect(res.bod.type).toBe(BodType.Bod);
        expect(res.bod.niveau).toBe(1);
        expect(res.bod.kleur).toBe(BiedKleur.SansAtout);
      }

      const normale1SHand = maakHand({
        s: [Rang.Aas, Rang.Heer, Rang.Tien, Rang.Zes, Rang.Drie],
        h: [Rang.Heer, Rang.Boer, Rang.Vier],
        d: [Rang.Vrouw, Rang.Acht, Rang.Twee],
        c: [Rang.Negen, Rang.Vijf],
      }); // 13 HCP 5-3-3-2

      const basisZonderOptie = bepaalBieding(normale1SHand, openingContext, 'nbb-standaard-hoog');
      const metNormal = bepaalBieding(normale1SHand, openingContext, 'nbb-standaard-hoog', {
        biedAgressiviteit: 'normal',
      });
      expect(metNormal.bod.type).toBe(basisZonderOptie.bod.type);
      expect(metNormal.bod.niveau).toBe(basisZonderOptie.bod.niveau);
      expect(metNormal.bod.kleur).toBe(basisZonderOptie.bod.kleur);
    });

    it('maakt aantoonbaar verschil op grensgevallen bij lichte openingen (11–12 HCP)', () => {
      const openingContext: BiedContext = {
        biedverloop: [],
        kwetsbaarheid: { wij: false, zij: false },
        isGedoubleerd: false,
        isRegedoubleerd: false,
        speler: 'south',
        isAanBod: true,
      };

      // Grensgeval 11 HCP met degelijke 5-kaart ♠ (AKQ + Q = 11 HCP, 5-3-3-2):
      // normal en defensive passen; aggressive opent 1♠
      const lichte11HcpHand = maakHand({
        s: [Rang.Aas, Rang.Heer, Rang.Vrouw, Rang.Zeven, Rang.Vier],
        h: [Rang.Vrouw, Rang.Acht, Rang.Drie],
        d: [Rang.Negen, Rang.Zes, Rang.Vier],
        c: [Rang.Zeven, Rang.Twee],
      });

      const def11 = bepaalBieding(lichte11HcpHand, openingContext, 'nbb-standaard-hoog', {
        biedAgressiviteit: 'defensive',
      });
      const norm11 = bepaalBieding(lichte11HcpHand, openingContext, 'nbb-standaard-hoog', {
        biedAgressiviteit: 'normal',
      });
      const agg11 = bepaalBieding(lichte11HcpHand, openingContext, 'nbb-standaard-hoog', {
        biedAgressiviteit: 'aggressive',
      });

      expect(def11.bod.type).toBe(BodType.Pas);
      expect(norm11.bod.type).toBe(BodType.Pas);
      expect(agg11.bod.type).toBe(BodType.Bod);
      expect(agg11.bod.niveau).toBe(1);
      expect(agg11.bod.kleur).toBe(BiedKleur.Schoppen);

      // Grensgeval vlakke 12 HCP (KQJ74 / KJ3 / Q94 / 82 = 12 HCP, Zar 25):
      // defensive past; normal en aggressive openen 1♠
      const vlakke12HcpHand = maakHand({
        s: [Rang.Heer, Rang.Vrouw, Rang.Boer, Rang.Zeven, Rang.Vier],
        h: [Rang.Heer, Rang.Boer, Rang.Drie],
        d: [Rang.Vrouw, Rang.Negen, Rang.Vier],
        c: [Rang.Acht, Rang.Twee],
      });

      const def12 = bepaalBieding(vlakke12HcpHand, openingContext, 'nbb-standaard-hoog', {
        biedAgressiviteit: 'defensive',
      });
      const norm12 = bepaalBieding(vlakke12HcpHand, openingContext, 'nbb-standaard-hoog', {
        biedAgressiviteit: 'normal',
      });
      const agg12 = bepaalBieding(vlakke12HcpHand, openingContext, 'nbb-standaard-hoog', {
        biedAgressiviteit: 'aggressive',
      });

      expect(def12.bod.type).toBe(BodType.Pas);
      expect(norm12.bod.type).toBe(BodType.Bod);
      expect(norm12.bod.kleur).toBe(BiedKleur.Schoppen);
      expect(agg12.bod.type).toBe(BodType.Bod);
      expect(agg12.bod.kleur).toBe(BiedKleur.Schoppen);
    });

    it('maakt aantoonbaar verschil bij krappe 1- en 2-niveau volgbiedingen', () => {
      // Krappe 1♠-volgbod (8 HCP met KQ in 5-kaart ♠) na 1♦: defensive past, normal/aggressive volgen 1♠
      const overcall1Context: BiedContext = {
        biedverloop: [{ type: BodType.Bod, niveau: 1, kleur: BiedKleur.Ruiten, speler: 'east' }],
        kwetsbaarheid: { wij: false, zij: false },
        isGedoubleerd: false,
        isRegedoubleerd: false,
        speler: 'south',
        isAanBod: true,
      };
      const krappe1SHand = maakHand({
        s: [Rang.Heer, Rang.Vrouw, Rang.Negen, Rang.Zeven, Rang.Vier],
        h: [Rang.Boer, Rang.Acht, Rang.Drie],
        d: [Rang.Zes, Rang.Vier],
        c: [Rang.Vrouw, Rang.Negen, Rang.Twee],
      }); // 8 HCP

      expect(
        bepaalBieding(krappe1SHand, overcall1Context, 'nbb-standaard-hoog', {
          biedAgressiviteit: 'defensive',
        }).bod.type
      ).toBe(BodType.Pas);
      const norm1S = bepaalBieding(krappe1SHand, overcall1Context, 'nbb-standaard-hoog', {
        biedAgressiviteit: 'normal',
      });
      expect(norm1S.bod.type).toBe(BodType.Bod);
      expect(norm1S.bod.kleur).toBe(BiedKleur.Schoppen);

      // Krappe 2♥-volgbod (9 HCP met AK in 5-kaart ♥) na 1♠: defensive & normal passen, aggressive volgt 2♥
      const overcall2Context: BiedContext = {
        biedverloop: [{ type: BodType.Bod, niveau: 1, kleur: BiedKleur.Schoppen, speler: 'east' }],
        kwetsbaarheid: { wij: false, zij: false },
        isGedoubleerd: false,
        isRegedoubleerd: false,
        speler: 'south',
        isAanBod: true,
      };
      const krappe2HHand = maakHand({
        s: [Rang.Zes, Rang.Vier],
        h: [Rang.Aas, Rang.Heer, Rang.Negen, Rang.Zeven, Rang.Vier],
        d: [Rang.Vrouw, Rang.Negen, Rang.Drie],
        c: [Rang.Acht, Rang.Zeven, Rang.Twee],
      }); // 9 HCP

      expect(
        bepaalBieding(krappe2HHand, overcall2Context, 'nbb-standaard-hoog', {
          biedAgressiviteit: 'defensive',
        }).bod.type
      ).toBe(BodType.Pas);
      expect(
        bepaalBieding(krappe2HHand, overcall2Context, 'nbb-standaard-hoog', {
          biedAgressiviteit: 'normal',
        }).bod.type
      ).toBe(BodType.Pas);
      const agg2H = bepaalBieding(krappe2HHand, overcall2Context, 'nbb-standaard-hoog', {
        biedAgressiviteit: 'aggressive',
      });
      expect(agg2H.bod.type).toBe(BodType.Bod);
      expect(agg2H.bod.niveau).toBe(2);
      expect(agg2H.bod.kleur).toBe(BiedKleur.Harten);
    });

    it('maakt aantoonbaar verschil bij heropenen in de uitpaspositie (balans)', () => {
      const balansContext: BiedContext = {
        biedverloop: [
          { type: BodType.Bod, niveau: 1, kleur: BiedKleur.Klaveren, speler: 'west' },
          { type: BodType.Pas, speler: 'north' },
          { type: BodType.Pas, speler: 'east' },
        ],
        kwetsbaarheid: { wij: false, zij: false },
        isGedoubleerd: false,
        isRegedoubleerd: false,
        speler: 'south',
        isAanBod: true,
      };

      // 8 HCP 4-4-4-1 (kort ♣): defensive past, normal en aggressive heropenen met X
      const balans8Hcp = maakHand({
        s: [Rang.Heer, Rang.Vrouw, Rang.Acht, Rang.Vier],
        h: [Rang.Boer, Rang.Negen, Rang.Zeven, Rang.Drie],
        d: [Rang.Vrouw, Rang.Acht, Rang.Vier, Rang.Twee],
        c: [Rang.Zes],
      });

      expect(
        bepaalBieding(balans8Hcp, balansContext, 'nbb-standaard-hoog', {
          biedAgressiviteit: 'defensive',
        }).bod.type
      ).toBe(BodType.Pas);
      expect(
        bepaalBieding(balans8Hcp, balansContext, 'nbb-standaard-hoog', {
          biedAgressiviteit: 'normal',
        }).bod.type
      ).toBe(BodType.Double);

      // 7 HCP 4-4-4-1 (kort ♣): normal & defensive passen, aggressive heropent met X
      const balans7Hcp = maakHand({
        s: [Rang.Heer, Rang.Vrouw, Rang.Acht, Rang.Vier],
        h: [Rang.Boer, Rang.Negen, Rang.Zeven, Rang.Drie],
        d: [Rang.Boer, Rang.Acht, Rang.Vier, Rang.Twee],
        c: [Rang.Zes],
      });

      expect(
        bepaalBieding(balans7Hcp, balansContext, 'nbb-standaard-hoog', {
          biedAgressiviteit: 'normal',
        }).bod.type
      ).toBe(BodType.Pas);
      expect(
        bepaalBieding(balans7Hcp, balansContext, 'nbb-standaard-hoog', {
          biedAgressiviteit: 'aggressive',
        }).bod.type
      ).toBe(BodType.Double);

      // Gebruikt ook de actieve runtime-instelling als opties niet expliciet worden meegegeven
      setActieveRobotBiedAgressiviteit('aggressive');
      expect(bepaalBieding(balans7Hcp, balansContext, 'nbb-standaard-hoog').bod.type).toBe(
        BodType.Double
      );
    });
  });

  describe('4. Speelpauze robots bij bieden en kaartspel (incl. instant- & test-bypass)', () => {
    it('levert realistische oplopende vertragingen voor fast < normal < relaxed en 0 bij instant of testomgeving', () => {
      const fastMs = bepaalRobotActieVertragingMs({ speelPauze: 'fast', isTestEnv: false });
      const normalMs = bepaalRobotActieVertragingMs({ speelPauze: 'normal', isTestEnv: false });
      const relaxedMs = bepaalRobotActieVertragingMs({ speelPauze: 'relaxed', isTestEnv: false });

      expect(fastMs).toBe(ROBOT_SPEELPAUZE_CONFIGS.fast.actieVertragingMs);
      expect(normalMs).toBe(ROBOT_SPEELPAUZE_CONFIGS.normal.actieVertragingMs);
      expect(relaxedMs).toBe(ROBOT_SPEELPAUZE_CONFIGS.relaxed.actieVertragingMs);
      expect(fastMs).toBeGreaterThan(0);
      expect(fastMs).toBeLessThan(normalMs);
      expect(normalMs).toBeLessThan(relaxedMs);

      expect(
        bepaalRobotActieVertragingMs({
          speelPauze: 'relaxed',
          animatieSnelheid: 'instant',
          isTestEnv: false,
        })
      ).toBe(0);

      expect(
        bepaalRobotActieVertragingMs({
          speelPauze: 'relaxed',
          isTestEnv: true,
        })
      ).toBe(0);

      // Actieve runtime-keuze wordt gelezen als speelPauze niet expliciet is meegegeven
      setActieveRobotSpeelPauze('relaxed');
      expect(bepaalRobotActieVertragingMs({ isTestEnv: false })).toBe(relaxedMs);
    });

    it('past de geconfigureerde robotpauze toe tijdens zowel bieden als kaartspelen (en blijft direct bij 0 ms)', async () => {
      const wachttijden: number[] = [];
      const hand = maakHand({
        s: [Rang.Aas, Rang.Heer, Rang.Vrouw, Rang.Twee],
        h: [Rang.Aas, Rang.Vijf, Rang.Vier],
        d: [Rang.Heer, Rang.Zes, Rang.Drie],
        c: [Rang.Vrouw, Rang.Zeven, Rang.Twee],
      });

      const bot = new RobotSpeler('bot-test', 'Robot Test', 'north', {
        hand,
        gebruikActieveSpeelPauze: true,
        negeerTestEnvPauzeBypass: true,
        wachtFunctie: async (ms: number) => {
          wachttijden.push(ms);
        },
        slaBiedTraceOver: true,
      });

      const standen: RobotSpeelPauze[] = ['fast', 'normal', 'relaxed'];
      for (const stand of standen) {
        wachttijden.length = 0;
        setActieveRobotSpeelPauze(stand);
        await bot.kiesBod([], undefined, {
          biedverloop: [],
          kwetsbaarheid: { wij: false, zij: false },
        isGedoubleerd: false,
        isRegedoubleerd: false,
          speler: 'north',
          isAanBod: true,
        });
        await bot.kiesSpeelKaart([], [hand[0], hand[1]], {
          positie: 'north',
          trickNumber: 1,
        });
        expect(wachttijden).toHaveLength(2);
        const verwacht = ROBOT_SPEELPAUZE_CONFIGS[stand].actieVertragingMs;
        expect(wachttijden[0]).toBeGreaterThan(0);
        expect(wachttijden[0]).toBeLessThanOrEqual(verwacht);
        expect(wachttijden[1]).toBeGreaterThan(0);
        expect(wachttijden[1]).toBeLessThanOrEqual(verwacht);
      }

      // Met expliciete thinkingDelayMs: 0 of in standaard testomgeving (zonder negeerTestEnvPauzeBypass) -> geen pauze
      wachttijden.length = 0;
      const instantBot = new RobotSpeler('bot-instant', 'Robot Instant', 'north', {
        hand,
        gebruikActieveSpeelPauze: true,
        wachtFunctie: async (ms: number) => {
          wachttijden.push(ms);
        },
        slaBiedTraceOver: true,
      });
      setActieveRobotSpeelPauze('relaxed');
      await instantBot.kiesBod([], undefined, {
        biedverloop: [],
        kwetsbaarheid: { wij: false, zij: false },
        isGedoubleerd: false,
        isRegedoubleerd: false,
        speler: 'north',
        isAanBod: true,
      });
      await instantBot.kiesSpeelKaart([], [hand[0], hand[1]], {
        positie: 'north',
        trickNumber: 1,
      });
      expect(wachttijden).toHaveLength(0);
    });
  });

  describe('5. Versienummer (B17)', () => {
    it('houdt APP_VERSION op Alpha 1.0.0 en APP_SESSION op minstens 387', () => {
      expect(APP_VERSION).toBe('Alpha 1.1.0');
      expect(APP_SESSION).toBeGreaterThanOrEqual(387);
    });
  });
});
