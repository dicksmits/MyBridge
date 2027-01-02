import { Kleur, Rang, type Hand, type Kaart } from '../types/cards';
import type { SignalSystem } from '../types/cardPlayTracing';
import type { Dealer, Vulnerability } from '../types/dealer';
import { bepaalGeverEnKwetsbaarheidVoorBord } from '../engine/dealer';
import { persistentStorage } from '../services/persistentStorage';
import { bepaalBrowserTaal } from '../i18n';
import { isDevBiddingTraceEnabled, setDevBiddingTraceEnabled } from './devMode';
import {
  DEFAULT_ROBOT_REKENBUDGET,
  normaliseerRobotRekenBudgetProfiel,
  setActiefRobotRekenBudgetProfiel,
  type RobotRekenBudgetProfiel,
} from '../engine/ai/robotRekenBudget';
import {
  DEFAULT_ROBOT_BIED_AGRESSIVITEIT,
  DEFAULT_ROBOT_SPEELPAUZE,
  normaliseerRobotBiedAgressiviteit,
  normaliseerRobotSpeelPauze,
  setActieveRobotAnimatieSnelheid,
  setActieveRobotBiedAgressiviteit,
  setActieveRobotSpeelPauze,
  type RobotBiedAgressiviteit,
  type RobotSpeelPauze,
} from '../engine/ai/robotGedrag';

export type { RobotRekenBudgetProfiel, RobotBiedAgressiviteit, RobotSpeelPauze };

export type SorteerOptie = 'standaard' | 'kleurlengte' | 'hcp';
export type KleurVolgordeOptie = 'shrk' | 'shkr' | 'khsr';
export type KaartRichtingOptie = 'hoog_naar_laag' | 'laag_naar_hoog';
export type TaalOptie = 'nl' | 'en' | 'de' | 'fr';
export type KaartSetOptie = 'set1-2color' | 'set2-4color' | 'set3-2color' | 'set4-4color';
export type KaartStijlOptie = 'klassiek' | 'vierkleuren' | 'groot_contrast';
export type KaartRugOptie = 'blauw_grijs' | 'groen_salie' | 'lila_pastel' | 'terracotta_perzik';
export type SlagDelayModus = 'automatisch' | 'handmatig';
export type AnimatieSnelheidOptie = 'langzaam' | 'normaal' | 'snel' | 'instant';
export type StandaardKwetsbaarheidOptie = 'None' | 'NS' | 'EW' | 'All';
export type StandaardSpelerPositieOptie = 'south' | 'north' | 'east' | 'west';
export type ThemeOptie = 'light' | 'dark' | 'system';

export type InspectieModus = 'off' | 'trainer' | 'developer';
export type AnalyseSidebarModus = 'speler' | 'trainer' | 'developer';
export type BiedboxWeergaveOptie = 'auto' | 'uitgeklapt' | 'compact';
export type BiedboxPositieOptie = 'links' | 'rechts';
export type KaartWeergaveModus = 'gespreid' | 'overlappend';

export interface PlayerPreferences {
  playerName?: string;
  sorteervolgorde: SorteerOptie;
  kleurVolgorde?: KleurVolgordeOptie;
  kaartRichting?: KaartRichtingOptie;
  taal: TaalOptie;
  kaartSet?: KaartSetOptie;
  kaartStijl?: KaartStijlOptie;
  kaartRug?: KaartRugOptie;
  slagDelayModus?: SlagDelayModus;
  inspectieModus?: InspectieModus;
  analyseModus?: AnalyseSidebarModus;
  signalSystem?: SignalSystem;
  animatieSnelheid?: AnimatieSnelheidOptie;
  geluidAan?: boolean;
  geluidVolume?: number;
  standaardKwetsbaarheid?: StandaardKwetsbaarheidOptie;
  standaardSpelerPositie?: StandaardSpelerPositieOptie;
  wedstrijdregels?: boolean;
  theme?: ThemeOptie;
  biedboxWeergave?: BiedboxWeergaveOptie;
  biedboxPositie?: BiedboxPositieOptie;
  speelSingletonAutomatisch?: boolean;
  kaartWeergaveModus?: KaartWeergaveModus;
  robotRekenBudget?: RobotRekenBudgetProfiel;
  robotBiedAgressiviteit?: RobotBiedAgressiviteit;
  robotSpeelPauze?: RobotSpeelPauze;
  tdWorkerUrl?: string;
}

export const DEFAULT_PREFERENCES: PlayerPreferences = {
  playerName: '',
  sorteervolgorde: 'standaard',
  kleurVolgorde: 'shrk',
  kaartRichting: 'hoog_naar_laag',
  taal: 'nl',
  kaartSet: 'set1-2color',
  kaartRug: 'blauw_grijs',
  slagDelayModus: 'automatisch',
  inspectieModus: 'off',
  analyseModus: 'speler',
  signalSystem: 'STANDARD_HIGH_LOW',
  wedstrijdregels: false,
  theme: 'system',
  biedboxWeergave: 'auto',
  biedboxPositie: 'rechts',
  speelSingletonAutomatisch: false,
  kaartWeergaveModus: 'overlappend',
  robotRekenBudget: DEFAULT_ROBOT_REKENBUDGET,
  robotBiedAgressiviteit: DEFAULT_ROBOT_BIED_AGRESSIVITEIT,
  robotSpeelPauze: DEFAULT_ROBOT_SPEELPAUZE,
  tdWorkerUrl: '',
};

const STORAGE_KEY = 'mybridge_player_preferences';

const KLEUR_RANG_MAPS: Record<KleurVolgordeOptie, Record<Kleur, number>> = {
  shrk: {
    [Kleur.Schoppen]: 4,
    [Kleur.Harten]: 3,
    [Kleur.Ruiten]: 2,
    [Kleur.Klaveren]: 1,
  },
  shkr: {
    [Kleur.Schoppen]: 4,
    [Kleur.Harten]: 3,
    [Kleur.Klaveren]: 2,
    [Kleur.Ruiten]: 1,
  },
  khsr: {
    [Kleur.Klaveren]: 4,
    [Kleur.Harten]: 3,
    [Kleur.Schoppen]: 2,
    [Kleur.Ruiten]: 1,
  },
};

const RANG_WAARDEN: Record<Rang, number> = {
  [Rang.Aas]: 14,
  [Rang.Heer]: 13,
  [Rang.Vrouw]: 12,
  [Rang.Boer]: 11,
  [Rang.Tien]: 10,
  [Rang.Negen]: 9,
  [Rang.Acht]: 8,
  [Rang.Zeven]: 7,
  [Rang.Zes]: 6,
  [Rang.Vijf]: 5,
  [Rang.Vier]: 4,
  [Rang.Drie]: 3,
  [Rang.Twee]: 2,
};

function getLocalStorage(): Storage | null {
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  if (typeof globalThis !== 'undefined' && (globalThis as unknown as { localStorage?: Storage }).localStorage) {
    return (globalThis as unknown as { localStorage: Storage }).localStorage;
  }
  return null;
}

/**
 * Geeft uitsluitend een expliciet opgeslagen taalvoorkeur terug, of `null`
 * wanneer de gebruiker nog geen voorkeur heeft vastgelegd.
 */
export function getOpgeslagenTaalVoorkeur(): TaalOptie | null {
  const storage = getLocalStorage();
  try {
    const json = storage ? storage.getItem(STORAGE_KEY) : null;
    const parsed: Partial<PlayerPreferences> | undefined = json
      ? (JSON.parse(json) as Partial<PlayerPreferences>)
      : persistentStorage.leesItemSynchroon<Partial<PlayerPreferences>>(STORAGE_KEY);
    if (
      parsed &&
      (parsed.taal === 'nl' ||
        parsed.taal === 'en' ||
        parsed.taal === 'de' ||
        parsed.taal === 'fr')
    ) {
      return parsed.taal;
    }
  } catch {
    // Negeer leesfouten op storage
  }
  return null;
}

/**
 * Normaliseert de optionele TD Worker-URL (wedstrijdserver).
 * Staat uitsluitend een lege string of een geldige http:// / https:// URL toe
 * zonder ingebedde inloggegevens of trailing slash.
 */
export function normaliseerTdWorkerUrl(raw?: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return '';
    }
    if (parsed.username || parsed.password) {
      return '';
    }
    return trimmed.replace(/\/+$/, '');
  } catch {
    return '';
  }
}

/**
 * Haalt opgeslagen voorkeuren op uit localStorage met veilige fallback op standaarden.
 */
export function getStoredPreferences(): PlayerPreferences {
  const storage = getLocalStorage();
  const standaardTaal = bepaalBrowserTaal();
  try {
    const json = storage ? storage.getItem(STORAGE_KEY) : null;
    const parsed: (Partial<PlayerPreferences> & { learningMode?: boolean }) | undefined =
      json
        ? (JSON.parse(json) as Partial<PlayerPreferences> & { learningMode?: boolean })
        : persistentStorage.leesItemSynchroon<
            Partial<PlayerPreferences> & { learningMode?: boolean }
          >(STORAGE_KEY);
    if (!parsed) {
      return { ...DEFAULT_PREFERENCES, taal: standaardTaal };
    }
    const wedstrijdregels =
      typeof parsed.wedstrijdregels === 'boolean'
        ? parsed.wedstrijdregels
        : typeof parsed.learningMode === 'boolean'
          ? !parsed.learningMode
          : Boolean(DEFAULT_PREFERENCES.wedstrijdregels);
    const result: PlayerPreferences = {
      sorteervolgorde:
        parsed.sorteervolgorde === 'kleurlengte' ||
        parsed.sorteervolgorde === 'hcp' ||
        parsed.sorteervolgorde === 'standaard'
          ? parsed.sorteervolgorde
          : DEFAULT_PREFERENCES.sorteervolgorde,
      kleurVolgorde:
        parsed.kleurVolgorde === 'shkr' ||
        parsed.kleurVolgorde === 'khsr' ||
        parsed.kleurVolgorde === 'shrk'
          ? parsed.kleurVolgorde
          : DEFAULT_PREFERENCES.kleurVolgorde,
      kaartRichting:
        parsed.kaartRichting === 'laag_naar_hoog'
          ? 'laag_naar_hoog'
          : DEFAULT_PREFERENCES.kaartRichting,
      taal:
        parsed.taal === 'nl' ||
        parsed.taal === 'en' ||
        parsed.taal === 'de' ||
        parsed.taal === 'fr'
          ? parsed.taal
          : standaardTaal,
      kaartSet:
        parsed.kaartSet === 'set2-4color' ||
        parsed.kaartSet === 'set3-2color' ||
        parsed.kaartSet === 'set4-4color' ||
        parsed.kaartSet === 'set1-2color'
          ? parsed.kaartSet
          : DEFAULT_PREFERENCES.kaartSet,
      kaartRug:
        parsed.kaartRug === 'groen_salie' ||
        parsed.kaartRug === 'lila_pastel' ||
        parsed.kaartRug === 'terracotta_perzik' ||
        parsed.kaartRug === 'blauw_grijs'
          ? parsed.kaartRug
          : DEFAULT_PREFERENCES.kaartRug,
      slagDelayModus:
        parsed.slagDelayModus === 'handmatig' ? 'handmatig' : 'automatisch',
      inspectieModus:
        parsed.inspectieModus === 'trainer' || parsed.inspectieModus === 'developer'
          ? parsed.inspectieModus
          : 'off',
      analyseModus:
        parsed.analyseModus === 'trainer' || parsed.analyseModus === 'developer'
          ? parsed.analyseModus
          : 'speler',
      signalSystem:
        parsed.signalSystem === 'SCHIEDAMS_DISCARD'
          ? 'SCHIEDAMS_DISCARD'
          : 'STANDARD_HIGH_LOW',
      wedstrijdregels,
      ...(parsed.kaartStijl === 'klassiek' ||
      parsed.kaartStijl === 'vierkleuren' ||
      parsed.kaartStijl === 'groot_contrast'
        ? { kaartStijl: parsed.kaartStijl }
        : {}),
      ...(parsed.animatieSnelheid === 'langzaam' ||
      parsed.animatieSnelheid === 'normaal' ||
      parsed.animatieSnelheid === 'snel' ||
      parsed.animatieSnelheid === 'instant'
        ? { animatieSnelheid: parsed.animatieSnelheid }
        : {}),
      ...(typeof parsed.geluidAan === 'boolean' ? { geluidAan: parsed.geluidAan } : {}),
      ...(typeof parsed.geluidVolume === 'number'
        ? { geluidVolume: Math.max(0, Math.min(100, parsed.geluidVolume)) }
        : {}),
      ...(parsed.standaardKwetsbaarheid === 'None' ||
      parsed.standaardKwetsbaarheid === 'NS' ||
      parsed.standaardKwetsbaarheid === 'EW' ||
      parsed.standaardKwetsbaarheid === 'All'
        ? { standaardKwetsbaarheid: parsed.standaardKwetsbaarheid }
        : {}),
      ...(parsed.standaardSpelerPositie === 'south' ||
      parsed.standaardSpelerPositie === 'north' ||
      parsed.standaardSpelerPositie === 'east' ||
      parsed.standaardSpelerPositie === 'west'
        ? { standaardSpelerPositie: parsed.standaardSpelerPositie }
        : {}),
      playerName:
        typeof parsed.playerName === 'string'
          ? parsed.playerName.trim().slice(0, 28)
          : DEFAULT_PREFERENCES.playerName,
      theme:
        parsed.theme === 'light' || parsed.theme === 'dark' || parsed.theme === 'system'
          ? parsed.theme
          : DEFAULT_PREFERENCES.theme,
      biedboxWeergave:
        parsed.biedboxWeergave === 'uitgeklapt' ||
        parsed.biedboxWeergave === 'compact' ||
        parsed.biedboxWeergave === 'auto'
          ? parsed.biedboxWeergave
          : DEFAULT_PREFERENCES.biedboxWeergave,
      biedboxPositie:
        parsed.biedboxPositie === 'rechts' || parsed.biedboxPositie === 'links'
          ? parsed.biedboxPositie
          : DEFAULT_PREFERENCES.biedboxPositie,
      speelSingletonAutomatisch:
        typeof parsed.speelSingletonAutomatisch === 'boolean'
          ? parsed.speelSingletonAutomatisch
          : Boolean(DEFAULT_PREFERENCES.speelSingletonAutomatisch),
      kaartWeergaveModus:
        parsed.kaartWeergaveModus === 'overlappend' ||
        parsed.kaartWeergaveModus === 'gespreid'
          ? parsed.kaartWeergaveModus
          : DEFAULT_PREFERENCES.kaartWeergaveModus,
      robotRekenBudget: normaliseerRobotRekenBudgetProfiel(
        parsed.robotRekenBudget,
        DEFAULT_ROBOT_REKENBUDGET
      ),
      robotBiedAgressiviteit: normaliseerRobotBiedAgressiviteit(
        parsed.robotBiedAgressiviteit,
        DEFAULT_ROBOT_BIED_AGRESSIVITEIT
      ),
      robotSpeelPauze: normaliseerRobotSpeelPauze(
        parsed.robotSpeelPauze,
        DEFAULT_ROBOT_SPEELPAUZE
      ),
      tdWorkerUrl: normaliseerTdWorkerUrl(parsed.tdWorkerUrl),
    };

    const isDeveloper =
      result.inspectieModus === 'developer' || result.analyseModus === 'developer';
    if (!isDeveloper && isDevBiddingTraceEnabled(storage)) {
      setDevBiddingTraceEnabled(false, storage);
    }

    setActiefRobotRekenBudgetProfiel(result.robotRekenBudget);
    setActieveRobotBiedAgressiviteit(result.robotBiedAgressiviteit);
    setActieveRobotSpeelPauze(result.robotSpeelPauze);
    setActieveRobotAnimatieSnelheid(result.animatieSnelheid);
    return result;
  } catch {
    setActiefRobotRekenBudgetProfiel(DEFAULT_ROBOT_REKENBUDGET);
    setActieveRobotBiedAgressiviteit(DEFAULT_ROBOT_BIED_AGRESSIVITEIT);
    setActieveRobotSpeelPauze(DEFAULT_ROBOT_SPEELPAUZE);
    setActieveRobotAnimatieSnelheid(undefined);
    return { ...DEFAULT_PREFERENCES };
  }
}

/**
 * Geeft de weergavenaam van de menselijke speler terug.
 * Valt bij een lege spelersnaam terug op het vertaalde "Speler (jij)" / "Player (you)" / "Joueur (vous)".
 */
export function getWeergaveSpelerNaam(
  preferences?: Partial<PlayerPreferences> | null,
  taal: TaalOptie | string = 'nl'
): string {
  const custom = preferences?.playerName?.trim();
  if (custom && custom.length > 0) {
    return custom;
  }
  if (taal === 'en') {
    return 'Player (you)';
  }
  if (taal === 'fr') {
    return 'Joueur (vous)';
  }
  return 'Speler (jij)';
}

const voorkeurListeners = new Set<(prefs: PlayerPreferences) => void>();

export function registreerVoorkeurListener(
  listener: (prefs: PlayerPreferences) => void
): () => void {
  voorkeurListeners.add(listener);
  return () => {
    voorkeurListeners.delete(listener);
  };
}

/**
 * Slaat speler-voorkeuren op in localStorage en synchroniseert met persistentStorage.
 */
export function savePreferences(preferences: PlayerPreferences): void {
  const storage = getLocalStorage();
  const genormaliseerdBudget = normaliseerRobotRekenBudgetProfiel(
    preferences.robotRekenBudget,
    DEFAULT_ROBOT_REKENBUDGET
  );
  const genormaliseerdeAgressiviteit = normaliseerRobotBiedAgressiviteit(
    preferences.robotBiedAgressiviteit,
    DEFAULT_ROBOT_BIED_AGRESSIVITEIT
  );
  const genormaliseerdeSpeelPauze = normaliseerRobotSpeelPauze(
    preferences.robotSpeelPauze,
    DEFAULT_ROBOT_SPEELPAUZE
  );
  const opTeSlaan: PlayerPreferences = {
    ...preferences,
    robotRekenBudget: genormaliseerdBudget,
    robotBiedAgressiviteit: genormaliseerdeAgressiviteit,
    robotSpeelPauze: genormaliseerdeSpeelPauze,
    tdWorkerUrl: normaliseerTdWorkerUrl(preferences.tdWorkerUrl),
  };
  setActiefRobotRekenBudgetProfiel(genormaliseerdBudget);
  setActieveRobotBiedAgressiviteit(genormaliseerdeAgressiviteit);
  setActieveRobotSpeelPauze(genormaliseerdeSpeelPauze);
  setActieveRobotAnimatieSnelheid(opTeSlaan.animatieSnelheid);
  const isDeveloper =
    opTeSlaan.inspectieModus === 'developer' ||
    opTeSlaan.analyseModus === 'developer';
  if (!isDeveloper && isDevBiddingTraceEnabled(storage)) {
    setDevBiddingTraceEnabled(false, storage);
  }
  if (storage) {
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(opTeSlaan));
    } catch {
      // Negeer eventuele quota of opslag-fouten
    }
  }
  persistentStorage.schrijfItemSynchroon(STORAGE_KEY, opTeSlaan);
  for (const listener of voorkeurListeners) {
    listener(opTeSlaan);
  }
}

/**
 * Sorteert een hand volgens de gekozen spelervoorkeur.
 */
export function sorteerHand(
  hand: Hand,
  voorkeur: PlayerPreferences = DEFAULT_PREFERENCES
): Hand {
  const kopiie: Kaart[] = [...hand];
  const kleurMap = KLEUR_RANG_MAPS[voorkeur.kleurVolgorde ?? 'shrk'];
  const isLaagNaarHoog = voorkeur.kaartRichting === 'laag_naar_hoog';

  if (voorkeur.sorteervolgorde === 'hcp') {
    // Sorteer primair op kaartrang (Aas eerst of Twee eerst afhankelijk van kaartRichting), secundair op kleur
    kopiie.sort((a, b) => {
      const wa = RANG_WAARDEN[a.rang] ?? 0;
      const wb = RANG_WAARDEN[b.rang] ?? 0;
      if (wa !== wb) {
        return isLaagNaarHoog ? wa - wb : wb - wa;
      }
      const ka = kleurMap[a.kleur] ?? 0;
      const kb = kleurMap[b.kleur] ?? 0;
      return kb - ka;
    });
    return kopiie;
  }

  if (voorkeur.sorteervolgorde === 'kleurlengte') {
    // Bepaal kleurlengte per kleur
    const kleurlengtes: Record<Kleur, number> = {
      [Kleur.Schoppen]: 0,
      [Kleur.Harten]: 0,
      [Kleur.Ruiten]: 0,
      [Kleur.Klaveren]: 0,
    };
    for (const k of hand) {
      kleurlengtes[k.kleur] += 1;
    }

    kopiie.sort((a, b) => {
      const la = kleurlengtes[a.kleur] ?? 0;
      const lb = kleurlengtes[b.kleur] ?? 0;
      if (la !== lb) {
        return lb - la; // Langste kleur eerst
      }
      // Bij gelijke lengte: volgens gekozen kleurvolgorde
      const ka = kleurMap[a.kleur] ?? 0;
      const kb = kleurMap[b.kleur] ?? 0;
      if (ka !== kb) {
        return kb - ka;
      }
      // Binnen de kleur: hoog naar laag of laag naar hoog
      const wa = RANG_WAARDEN[a.rang] ?? 0;
      const wb = RANG_WAARDEN[b.rang] ?? 0;
      return isLaagNaarHoog ? wa - wb : wb - wa;
    });

    return kopiie;
  }

  // Standaard sortering volgens gekozen kleurvolgorde en kaartrichting
  kopiie.sort((a, b) => {
    const ka = kleurMap[a.kleur] ?? 0;
    const kb = kleurMap[b.kleur] ?? 0;
    if (ka !== kb) {
      return kb - ka;
    }
    const wa = RANG_WAARDEN[a.rang] ?? 0;
    const wb = RANG_WAARDEN[b.rang] ?? 0;
    return isLaagNaarHoog ? wa - wb : wb - wa;
  });

  return kopiie;
}

export const FREE_PLAY_BOARD_NUMBER_KEY = 'mybridge_free_play_board_number';

const DEALER_EN_NAAR_NL: Readonly<Record<Dealer, 'Noord' | 'Oost' | 'Zuid' | 'West'>> = {
  N: 'Noord',
  E: 'Oost',
  S: 'Zuid',
  W: 'West',
};

export interface VrijSpelBordConfiguratie {
  boardNumber: number;
  dealer: Dealer;
  geverNl: 'Noord' | 'Oost' | 'Zuid' | 'West';
  vulnerability: Vulnerability;
}

export function getFreePlayBoardNumber(): number {
  const storage = getLocalStorage();
  try {
    const raw = storage ? storage.getItem(FREE_PLAY_BOARD_NUMBER_KEY) : null;
    if (raw !== null) {
      const parsed = Number.parseInt(raw, 10);
      if (Number.isInteger(parsed) && parsed >= 1) {
        return parsed;
      }
    }
  } catch {
    // Fallback op bord 1
  }
  return 1;
}

export function setFreePlayBoardNumber(boardNumber: number): number {
  const genormaliseerd =
    Number.isFinite(boardNumber) && Math.floor(boardNumber) >= 1
      ? Math.floor(boardNumber)
      : 1;
  const storage = getLocalStorage();
  if (storage) {
    try {
      storage.setItem(FREE_PLAY_BOARD_NUMBER_KEY, String(genormaliseerd));
    } catch {
      // Negeer opslagfouten
    }
  }
  return genormaliseerd;
}

export function incrementFreePlayBoardNumber(currentBoardNumber?: number): number {
  const basis =
    typeof currentBoardNumber === 'number' &&
    Number.isInteger(currentBoardNumber) &&
    currentBoardNumber >= 1
      ? currentBoardNumber
      : getFreePlayBoardNumber();
  return setFreePlayBoardNumber(basis + 1);
}

export function resetFreePlayBoardNumber(): number {
  return setFreePlayBoardNumber(1);
}

export function bepaalVrijSpelBordConfiguratie(
  boardNumber?: number
): VrijSpelBordConfiguratie {
  const actiefBord =
    typeof boardNumber === 'number' && Number.isInteger(boardNumber) && boardNumber >= 1
      ? boardNumber
      : getFreePlayBoardNumber();
  const { dealer, vulnerability } = bepaalGeverEnKwetsbaarheidVoorBord(actiefBord);
  return {
    boardNumber: actiefBord,
    dealer,
    geverNl: DEALER_EN_NAAR_NL[dealer],
    vulnerability,
  };
}

