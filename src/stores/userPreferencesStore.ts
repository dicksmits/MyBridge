import type { BiedSysteemProfiel } from '../engine/biddingSchema';
import { resolveBiedSysteemRegels } from '../data/bidding';
import {
  DEFAULT_BIDDING_SYSTEM_ID,
  getActiefSysteemIdNZ,
  getActiefSysteemIdOW,
  registreerActiefSysteemListener,
  setPaarBiedSystemen,
} from '../engine/biddingEngine';
import { bepaalBrowserTaal, stelActieveTaalIn, type OndersteundeTaal } from '../i18n';
import {
  persistentStorage,
  type PersistentStorageService,
} from '../services/persistentStorage';
import {
  USER_BIDDING_SYSTEMS_STORAGE_KEY,
  UserBiddingSystemStore,
  userBiddingSystemStore,
} from '../storage/userBiddingSystemStore';
import {
  CUSTOM_CONVENTIONS_STORAGE_KEY,
  CustomConventionsStore,
  customConventionsStore,
} from '../storage/customConventionsStore';
import {
  DEFAULT_PREFERENCES,
  getStoredPreferences,
  normaliseerTdWorkerUrl,
  registreerVoorkeurListener,
  savePreferences,
  type PlayerPreferences,
} from '../utils/playerPreferences';
import {
  isDevBiddingTraceEnabled,
  setDevBiddingTraceEnabled,
} from '../utils/devMode';
import {
  getHandHistory,
  isGeldigHandHistoryRecord,
  samenvoegenHandHistoryRecords,
  vervangHandHistoryRecords,
  type HandHistoryRecord,
} from '../utils/handHistory';
import { APP_VERSION } from '../config/version';
import {
  DEFAULT_ROBOT_REKENBUDGET,
  normaliseerRobotRekenBudgetProfiel,
} from '../engine/ai/robotRekenBudget';
import {
  DEFAULT_ROBOT_BIED_AGRESSIVITEIT,
  DEFAULT_ROBOT_SPEELPAUZE,
  normaliseerRobotBiedAgressiviteit,
  normaliseerRobotSpeelPauze,
} from '../engine/ai/robotGedrag';

export const USER_PREFERENCES_STORAGE_KEY = 'mybridge_user_preferences';
export const PLAYER_PREFERENCES_STORAGE_KEY = 'mybridge_player_preferences';
export const ACTIVE_SYSTEM_IDS_STORAGE_KEY = 'mybridge_active_system_ids';

const STANDAard_SYSTEEM_ID = DEFAULT_BIDDING_SYSTEM_ID;

export const DEFAULT_USER_PREFERENCES: PlayerPreferences = {
  ...DEFAULT_PREFERENCES,
  kaartStijl: 'klassiek',
  animatieSnelheid: 'normaal',
  geluidAan: true,
  geluidVolume: 80,
  standaardKwetsbaarheid: 'None',
  standaardSpelerPositie: 'south',
  wedstrijdregels: false,
  theme: 'system',
};

export interface ActieveSysteemIds {
  actiefSysteemId: string;
  systeemIdNZ: string;
  systeemIdOW: string;
}

export type ProfielHerstelModus = 'samenvoegen' | 'overschrijven';

export interface ProfielHerstelSamenvatting {
  aantalSystemenGeimporteerd: number;
  totaalSystemen: number;
  aantalSpellenGeimporteerd: number;
  totaalSpellen: number;
  spelgeschiedenisAanwezig: boolean;
}

export interface MyBridgeProfielBundel {
  versie: 1;
  schemaVersie?: 2;
  appVersie?: string;
  geexporteerdOp: string;
  actiefSysteemId: string;
  systeemIdNZ: string;
  systeemIdOW: string;
  voorkeuren: PlayerPreferences;
  systemen: BiedSysteemProfiel[];
  spelgeschiedenis?: HandHistoryRecord[];
  herstelSamenvatting?: ProfielHerstelSamenvatting;
}

export interface UserPreferencesStoreOpties {
  persistentStorage?: PersistentStorageService;
  biddingSystemStore?: UserBiddingSystemStore;
  customConventionsStore?: CustomConventionsStore;
  debounceMs?: number;
}

function isOndersteundeI18nTaal(taal: string): taal is OndersteundeTaal {
  return taal === 'nl' || taal === 'en' || taal === 'fr';
}

function normaliseerVoorkeuren(
  bron?: (Partial<PlayerPreferences> & { learningMode?: boolean }) | null,
  basis: PlayerPreferences = DEFAULT_USER_PREFERENCES
): PlayerPreferences {
  if (!bron || typeof bron !== 'object') {
    return { ...basis };
  }

  const wedstrijdregels =
    typeof bron.wedstrijdregels === 'boolean'
      ? bron.wedstrijdregels
      : typeof bron.learningMode === 'boolean'
        ? !bron.learningMode
        : Boolean(basis.wedstrijdregels);

  const kaartSet =
    bron.kaartSet === 'set1-2color' ||
    bron.kaartSet === 'set2-4color' ||
    bron.kaartSet === 'set3-2color' ||
    bron.kaartSet === 'set4-4color'
      ? bron.kaartSet
      : basis.kaartSet ?? 'set1-2color';

  const afgeleideKaartStijl =
    bron.kaartStijl === 'klassiek' ||
    bron.kaartStijl === 'vierkleuren' ||
    bron.kaartStijl === 'groot_contrast'
      ? bron.kaartStijl
      : kaartSet === 'set2-4color' || kaartSet === 'set4-4color'
        ? 'vierkleuren'
        : basis.kaartStijl ?? 'klassiek';

  const theme =
    bron.theme === 'light' || bron.theme === 'dark' || bron.theme === 'system'
      ? bron.theme
      : basis.theme ?? 'system';

  return {
    sorteervolgorde:
      bron.sorteervolgorde === 'standaard' ||
      bron.sorteervolgorde === 'kleurlengte' ||
      bron.sorteervolgorde === 'hcp'
        ? bron.sorteervolgorde
        : basis.sorteervolgorde,
    kleurVolgorde:
      bron.kleurVolgorde === 'shrk' ||
      bron.kleurVolgorde === 'shkr' ||
      bron.kleurVolgorde === 'khsr'
        ? bron.kleurVolgorde
        : basis.kleurVolgorde,
    kaartRichting:
      bron.kaartRichting === 'laag_naar_hoog' || bron.kaartRichting === 'hoog_naar_laag'
        ? bron.kaartRichting
        : basis.kaartRichting,
    taal:
      bron.taal === 'nl' || bron.taal === 'en' || bron.taal === 'de' || bron.taal === 'fr'
        ? bron.taal
        : basis.taal,
    kaartSet,
    kaartStijl: afgeleideKaartStijl,
    kaartRug:
      bron.kaartRug === 'blauw_grijs' ||
      bron.kaartRug === 'groen_salie' ||
      bron.kaartRug === 'lila_pastel' ||
      bron.kaartRug === 'terracotta_perzik'
        ? bron.kaartRug
        : basis.kaartRug,
    slagDelayModus:
      bron.slagDelayModus === 'handmatig' || bron.slagDelayModus === 'automatisch'
        ? bron.slagDelayModus
        : basis.slagDelayModus,
    inspectieModus:
      bron.inspectieModus === 'off' ||
      bron.inspectieModus === 'trainer' ||
      bron.inspectieModus === 'developer'
        ? bron.inspectieModus
        : basis.inspectieModus,
    analyseModus:
      bron.analyseModus === 'speler' ||
      bron.analyseModus === 'trainer' ||
      bron.analyseModus === 'developer'
        ? bron.analyseModus
        : basis.analyseModus,
    signalSystem:
      bron.signalSystem === 'SCHIEDAMS_DISCARD' ||
      bron.signalSystem === 'STANDARD_HIGH_LOW'
        ? bron.signalSystem
        : basis.signalSystem,
    animatieSnelheid:
      bron.animatieSnelheid === 'langzaam' ||
      bron.animatieSnelheid === 'normaal' ||
      bron.animatieSnelheid === 'snel' ||
      bron.animatieSnelheid === 'instant'
        ? bron.animatieSnelheid
        : basis.animatieSnelheid ?? 'normaal',
    geluidAan:
      typeof bron.geluidAan === 'boolean' ? bron.geluidAan : (basis.geluidAan ?? true),
    geluidVolume:
      typeof bron.geluidVolume === 'number' && Number.isFinite(bron.geluidVolume)
        ? Math.max(0, Math.min(100, bron.geluidVolume))
        : (basis.geluidVolume ?? 80),
    standaardKwetsbaarheid:
      bron.standaardKwetsbaarheid === 'None' ||
      bron.standaardKwetsbaarheid === 'NS' ||
      bron.standaardKwetsbaarheid === 'EW' ||
      bron.standaardKwetsbaarheid === 'All'
        ? bron.standaardKwetsbaarheid
        : (basis.standaardKwetsbaarheid ?? 'None'),
    standaardSpelerPositie:
      bron.standaardSpelerPositie === 'south' ||
      bron.standaardSpelerPositie === 'north' ||
      bron.standaardSpelerPositie === 'east' ||
      bron.standaardSpelerPositie === 'west'
        ? bron.standaardSpelerPositie
        : (basis.standaardSpelerPositie ?? 'south'),
    wedstrijdregels,
    theme,
    biedboxWeergave:
      bron.biedboxWeergave === 'uitgeklapt' ||
      bron.biedboxWeergave === 'compact' ||
      bron.biedboxWeergave === 'auto'
        ? bron.biedboxWeergave
        : (basis.biedboxWeergave ?? 'auto'),
    biedboxPositie:
      bron.biedboxPositie === 'rechts' || bron.biedboxPositie === 'links'
        ? bron.biedboxPositie
        : (basis.biedboxPositie ?? 'rechts'),
    speelSingletonAutomatisch:
      typeof bron.speelSingletonAutomatisch === 'boolean'
        ? bron.speelSingletonAutomatisch
        : Boolean(basis.speelSingletonAutomatisch),
    kaartWeergaveModus:
      bron.kaartWeergaveModus === 'overlappend' || bron.kaartWeergaveModus === 'gespreid'
        ? bron.kaartWeergaveModus
        : (basis.kaartWeergaveModus ?? 'overlappend'),
    playerName:
      typeof bron.playerName === 'string'
        ? bron.playerName.trim().slice(0, 28)
        : (basis.playerName ?? ''),
    robotRekenBudget: normaliseerRobotRekenBudgetProfiel(
      bron.robotRekenBudget,
      basis.robotRekenBudget ?? DEFAULT_ROBOT_REKENBUDGET
    ),
    robotBiedAgressiviteit: normaliseerRobotBiedAgressiviteit(
      bron.robotBiedAgressiviteit,
      basis.robotBiedAgressiviteit ?? DEFAULT_ROBOT_BIED_AGRESSIVITEIT
    ),
    robotSpeelPauze: normaliseerRobotSpeelPauze(
      bron.robotSpeelPauze,
      basis.robotSpeelPauze ?? DEFAULT_ROBOT_SPEELPAUZE
    ),
    tdWorkerUrl: normaliseerTdWorkerUrl(bron.tdWorkerUrl ?? basis.tdWorkerUrl),
  };
}

export class UserPreferencesStore {
  private readonly storage: PersistentStorageService;
  private readonly biddingStore: UserBiddingSystemStore;
  private readonly customConventionsStore: CustomConventionsStore;
  private readonly debounceMs: number;

  private voorkeuren: PlayerPreferences = {
    ...DEFAULT_USER_PREFERENCES,
    taal: bepaalBrowserTaal(),
  };
  private actiefSysteemId: string = STANDAard_SYSTEEM_ID;
  private systeemIdNZ: string = STANDAard_SYSTEEM_ID;
  private systeemIdOW: string = STANDAard_SYSTEEM_ID;
  private debounceTimer: ReturnType<typeof setTimeout> | null = null;
  private bezigMetInterneSync = false;
  private listeners = new Set<() => void>();

  constructor(
    opties?: UserPreferencesStoreOpties | PersistentStorageService,
    debounceMsOverride?: number
  ) {
    const isDirectStorage =
      opties !== undefined &&
      typeof (opties as PersistentStorageService).leesItem === 'function';
    const genormaliseerdeOpties: UserPreferencesStoreOpties = isDirectStorage
      ? {
          persistentStorage: opties as PersistentStorageService,
          debounceMs: debounceMsOverride,
        }
      : ((opties as UserPreferencesStoreOpties | undefined) ?? {});

    this.storage = genormaliseerdeOpties.persistentStorage ?? persistentStorage;
    this.biddingStore = genormaliseerdeOpties.biddingSystemStore ?? userBiddingSystemStore;
    this.customConventionsStore =
      genormaliseerdeOpties.customConventionsStore ?? customConventionsStore;
    this.debounceMs = genormaliseerdeOpties.debounceMs ?? debounceMsOverride ?? 250;

    // Koppel wijzigingen vanuit de gebruikerssysteemopslag
    this.biddingStore.registreerWijzigingsListener(() => {
      if (!this.bezigMetInterneSync) {
        this.planDebouncedOpslag();
      }
    });
  }

  public abonneer(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private meldListeners(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }

  public async initialiseer(): Promise<void> {
    if (!this.storage.isGeinitialiseerd()) {
      await this.storage.initialiseer();
    }

    this.bezigMetInterneSync = true;
    try {
      // 1. Hydrateer opgeslagen gebruikerssystemen vanuit IndexedDB / persistentStorage
      const opgeslagenSystemen = await this.storage.leesItem<BiedSysteemProfiel[]>(
        USER_BIDDING_SYSTEMS_STORAGE_KEY
      );
      if (Array.isArray(opgeslagenSystemen) && opgeslagenSystemen.length > 0) {
        this.biddingStore.vervangAlleGebruikersSystemen(opgeslagenSystemen);
      }

      // 1b. Hydrateer modulaire eigen JSON-conventies en koppel ze direct aan de biedengine
      const opgeslagenConventies = await this.storage.leesItem<unknown[]>(
        CUSTOM_CONVENTIONS_STORAGE_KEY
      );
      if (Array.isArray(opgeslagenConventies)) {
        this.customConventionsStore.vervangAlleConventies(opgeslagenConventies);
      } else {
        this.customConventionsStore.synchroniseerMetBiedEngine();
      }

      // 2. Hydrateer persoonlijke voorkeuren
      const uitUserPrefs = await this.storage.leesItem<Partial<PlayerPreferences>>(
        USER_PREFERENCES_STORAGE_KEY
      );
      const uitPlayerPrefs = await this.storage.leesItem<Partial<PlayerPreferences>>(
        PLAYER_PREFERENCES_STORAGE_KEY
      );
      const bronVoorkeuren = uitUserPrefs ?? uitPlayerPrefs ?? getStoredPreferences();
      this.voorkeuren = normaliseerVoorkeuren(bronVoorkeuren, {
        ...DEFAULT_USER_PREFERENCES,
        taal: bepaalBrowserTaal(),
      });

      const isDeveloper =
        this.voorkeuren.inspectieModus === 'developer' ||
        this.voorkeuren.analyseModus === 'developer';
      if (!isDeveloper && isDevBiddingTraceEnabled()) {
        setDevBiddingTraceEnabled(false);
      }

      savePreferences(this.voorkeuren);
      if (isOndersteundeI18nTaal(this.voorkeuren.taal)) {
        stelActieveTaalIn(this.voorkeuren.taal);
      }

      // 3. Hydrateer laatst actieve biedsysteem (algemeen + NZ + OW)
      const opgeslagenSysteemIds = await this.storage.leesItem<Partial<ActieveSysteemIds>>(
        ACTIVE_SYSTEM_IDS_STORAGE_KEY
      );
      const kandidaatActief =
        opgeslagenSysteemIds?.actiefSysteemId ?? getActiefSysteemIdNZ() ?? STANDAard_SYSTEEM_ID;
      const kandidaatNZ = opgeslagenSysteemIds?.systeemIdNZ ?? kandidaatActief;
      const kandidaatOW =
        opgeslagenSysteemIds?.systeemIdOW ??
        (opgeslagenSysteemIds?.actiefSysteemId ? kandidaatActief : getActiefSysteemIdOW());

      const geldigActief = this.biddingStore.haalSysteemOp(kandidaatActief)
        ? kandidaatActief
        : STANDAard_SYSTEEM_ID;
      const geldigNZ = this.biddingStore.haalSysteemOp(kandidaatNZ)
        ? kandidaatNZ
        : geldigActief;
      const geldigOW = this.biddingStore.haalSysteemOp(kandidaatOW)
        ? kandidaatOW
        : geldigActief;

      this.actiefSysteemId = geldigActief;
      this.systeemIdNZ = geldigNZ;
      this.systeemIdOW = geldigOW;

      setPaarBiedSystemen({
        systeemIdNZ: geldigNZ,
        systeemIdOW: geldigOW,
      });
    } finally {
      this.bezigMetInterneSync = false;
    }

    this.meldListeners();
  }

  public haalVoorkeurenOp(): PlayerPreferences {
    return { ...this.voorkeuren };
  }

  public isWedstrijdregelsActief(): boolean {
    return Boolean(this.voorkeuren.wedstrijdregels);
  }

  public stelWedstrijdregelsIn(actief: boolean): PlayerPreferences {
    return this.werkVoorkeurenBij({ wedstrijdregels: Boolean(actief) });
  }

  public werkVoorkeurenBij(patch: Partial<PlayerPreferences>): PlayerPreferences {
    this.voorkeuren = normaliseerVoorkeuren(
      { ...this.voorkeuren, ...patch },
      this.voorkeuren
    );

    const isDeveloper =
      this.voorkeuren.inspectieModus === 'developer' ||
      this.voorkeuren.analyseModus === 'developer';
    if (!isDeveloper && isDevBiddingTraceEnabled()) {
      setDevBiddingTraceEnabled(false);
    }

    this.bezigMetInterneSync = true;
    try {
      savePreferences(this.voorkeuren);
      if (patch.taal && isOndersteundeI18nTaal(this.voorkeuren.taal)) {
        stelActieveTaalIn(this.voorkeuren.taal);
      }
    } finally {
      this.bezigMetInterneSync = false;
    }

    this.planDebouncedOpslag();
    this.meldListeners();
    return { ...this.voorkeuren };
  }

  public haalActiefSysteemIdOp(): string {
    return this.actiefSysteemId;
  }

  public haalActieveSysteemIdsOp(): ActieveSysteemIds {
    return {
      actiefSysteemId: this.actiefSysteemId,
      systeemIdNZ: this.systeemIdNZ,
      systeemIdOW: this.systeemIdOW,
    };
  }

  public stelActiefSysteemIn(
    systeemId: string,
    paarOpties?: { nz?: string; ow?: string }
  ): void {
    const geldigHoofd = this.biddingStore.haalSysteemOp(systeemId)
      ? systeemId
      : STANDAard_SYSTEEM_ID;
    const gewenstNZ = paarOpties?.nz ?? geldigHoofd;
    const gewenstOW = paarOpties?.ow ?? geldigHoofd;

    this.actiefSysteemId = geldigHoofd;
    this.systeemIdNZ = this.biddingStore.haalSysteemOp(gewenstNZ)
      ? gewenstNZ
      : geldigHoofd;
    this.systeemIdOW = this.biddingStore.haalSysteemOp(gewenstOW)
      ? gewenstOW
      : geldigHoofd;

    this.bezigMetInterneSync = true;
    try {
      setPaarBiedSystemen({
        systeemIdNZ: this.systeemIdNZ,
        systeemIdOW: this.systeemIdOW,
      });
    } finally {
      this.bezigMetInterneSync = false;
    }

    this.planDebouncedOpslag();
    this.meldListeners();
  }

  private planDebouncedOpslag(): void {
    // Schrijf direct naar de synchrone cache zodat directe reads altijd actueel zijn
    this.storage.schrijfItemSynchroon(USER_PREFERENCES_STORAGE_KEY, this.voorkeuren);
    this.storage.schrijfItemSynchroon(PLAYER_PREFERENCES_STORAGE_KEY, this.voorkeuren);
    this.storage.schrijfItemSynchroon(ACTIVE_SYSTEM_IDS_STORAGE_KEY, {
      actiefSysteemId: this.actiefSysteemId,
      systeemIdNZ: this.systeemIdNZ,
      systeemIdOW: this.systeemIdOW,
    });

    if (this.debounceTimer !== null) {
      clearTimeout(this.debounceTimer);
    }
    this.debounceTimer = setTimeout(() => {
      this.debounceTimer = null;
      void this.schrijfAllesNaarOpslag();
    }, this.debounceMs);
  }

  public async flush(): Promise<void> {
    if (this.debounceTimer !== null) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
    await this.schrijfAllesNaarOpslag();
  }

  private async schrijfAllesNaarOpslag(): Promise<void> {
    const systemen = this.biddingStore.laadAlleGebruikersSystemen();
    await this.storage.schrijfItem(USER_BIDDING_SYSTEMS_STORAGE_KEY, systemen);
    await this.storage.schrijfItem(USER_PREFERENCES_STORAGE_KEY, this.voorkeuren);
    await this.storage.schrijfItem(PLAYER_PREFERENCES_STORAGE_KEY, this.voorkeuren);
    await this.storage.schrijfItem(ACTIVE_SYSTEM_IDS_STORAGE_KEY, {
      actiefSysteemId: this.actiefSysteemId,
      systeemIdNZ: this.systeemIdNZ,
      systeemIdOW: this.systeemIdOW,
    });
  }

  public exporteerVolledigProfielNaarJson(nu: Date = new Date()): string {
    const systemen = this.biddingStore.laadAlleGebruikersSystemen();
    const spelgeschiedenis = getHandHistory();
    const bundel: MyBridgeProfielBundel = {
      versie: 1,
      schemaVersie: 2,
      appVersie: APP_VERSION,
      geexporteerdOp: nu.toISOString(),
      actiefSysteemId: this.actiefSysteemId,
      systeemIdNZ: this.systeemIdNZ,
      systeemIdOW: this.systeemIdOW,
      voorkeuren: { ...this.voorkeuren },
      systemen,
      spelgeschiedenis,
    };
    return JSON.stringify(bundel, null, 2);
  }

  public async herstelVolledigProfielUitJson(
    jsonString: string,
    modus: ProfielHerstelModus = 'samenvoegen',
    taal: OndersteundeTaal = 'nl'
  ): Promise<MyBridgeProfielBundel> {
    let ruw: unknown;
    try {
      ruw = JSON.parse(jsonString);
    } catch {
      if (taal === 'en') {
        throw new Error('Invalid JSON file: unable to parse the profile file.');
      }
      if (taal === 'fr') {
        throw new Error('Fichier JSON non valide : impossible d’analyser le fichier de profil.');
      }
      throw new Error('Ongeldig JSON-bestand: kan het profielbestand niet parseren.');
    }

    if (!ruw || typeof ruw !== 'object' || Array.isArray(ruw)) {
      if (taal === 'en') {
        throw new Error('Invalid profile file: root structure must be a JSON object.');
      }
      if (taal === 'fr') {
        throw new Error('Fichier de profil non valide : la structure principale doit être un objet JSON.');
      }
      throw new Error('Ongeldig profielbestand: hoofdstructuur moet een JSON-object zijn.');
    }

    const obj = ruw as Record<string, unknown>;
    if (obj.versie !== 1 && obj.versie !== 2) {
      if (taal === 'en') {
        throw new Error(
          `Invalid profile file: unsupported profile version "${String(obj.versie)}".`
        );
      }
      if (taal === 'fr') {
        throw new Error(
          `Fichier de profil non valide : version de profil non prise en charge "${String(obj.versie)}".`
        );
      }
      throw new Error(
        `Ongeldig profielbestand: niet-ondersteunde profielversie "${String(obj.versie)}".`
      );
    }

    if (
      !obj.voorkeuren ||
      typeof obj.voorkeuren !== 'object' ||
      Array.isArray(obj.voorkeuren)
    ) {
      if (taal === 'en') {
        throw new Error('Invalid profile file: section "voorkeuren" is missing or invalid.');
      }
      if (taal === 'fr') {
        throw new Error('Fichier de profil non valide : la section "voorkeuren" est manquante ou non valide.');
      }
      throw new Error('Ongeldig profielbestand: sectie "voorkeuren" ontbreekt of is ongeldig.');
    }

    if (!Array.isArray(obj.systemen)) {
      if (taal === 'en') {
        throw new Error('Invalid profile file: section "systemen" must be an array.');
      }
      if (taal === 'fr') {
        throw new Error('Fichier de profil non valide : la section "systemen" doit être une liste.');
      }
      throw new Error('Ongeldig profielbestand: sectie "systemen" moet een lijst zijn.');
    }

    const spelgeschiedenisAanwezig = obj.spelgeschiedenis !== undefined;
    const gevalideerdeSpellen: HandHistoryRecord[] = [];
    if (spelgeschiedenisAanwezig) {
      if (!Array.isArray(obj.spelgeschiedenis)) {
        if (taal === 'en') {
          throw new Error(
            'Invalid backup file: section "spelgeschiedenis" (hand history) must be a list.'
          );
        }
        if (taal === 'fr') {
          throw new Error(
            'Fichier de sauvegarde non valide : la section "spelgeschiedenis" (historique des donnes) doit être une liste.'
          );
        }
        throw new Error(
          'Ongeldig back-upbestand: sectie "spelgeschiedenis" moet een lijst zijn.'
        );
      }
      for (const item of obj.spelgeschiedenis) {
        if (!isGeldigHandHistoryRecord(item)) {
          if (taal === 'en') {
            throw new Error(
              'Invalid backup file: one of the hand history records ("spelgeschiedenis") is invalid.'
            );
          }
          if (taal === 'fr') {
            throw new Error(
              'Fichier de sauvegarde non valide : l’une des donnes de l’historique ("spelgeschiedenis") est non valide.'
            );
          }
          throw new Error(
            'Ongeldig back-upbestand: een van de spellen in "spelgeschiedenis" is ongeldig.'
          );
        }
        gevalideerdeSpellen.push(item);
      }
    }

    const gevalideerdeSystemen: BiedSysteemProfiel[] = [];
    for (const item of obj.systemen) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        if (taal === 'en') {
          throw new Error('Invalid profile file: one of the bidding systems is not a valid object.');
        }
        if (taal === 'fr') {
          throw new Error('Fichier de profil non valide : l’un des systèmes d’enchères n’est pas un objet valide.');
        }
        throw new Error('Ongeldig profielbestand: een van de biedsystemen is geen geldig object.');
      }
      const kandidaat = item as BiedSysteemProfiel;
      if (typeof kandidaat.id !== 'string' || !kandidaat.id.trim()) {
        if (taal === 'en') {
          throw new Error('Invalid profile file: bidding system is missing a valid "id".');
        }
        if (taal === 'fr') {
          throw new Error('Fichier de profil non valide : le système d’enchères n’a pas d’"id" valide.');
        }
        throw new Error('Ongeldig profielbestand: biedsysteem mist een geldig "id".');
      }
      if (typeof kandidaat.naam !== 'string' || !kandidaat.naam.trim()) {
        if (taal === 'en') {
          throw new Error(
            `Invalid profile file: bidding system "${kandidaat.id}" is missing a valid name.`
          );
        }
        if (taal === 'fr') {
          throw new Error(
            `Fichier de profil non valide : le système d’enchères "${kandidaat.id}" n’a pas de nom valide.`
          );
        }
        throw new Error(
          `Ongeldig profielbestand: biedsysteem "${kandidaat.id}" mist een geldige naam.`
        );
      }
      const { validatie } = resolveBiedSysteemRegels(kandidaat);
      if (!validatie.isGeldig) {
        if (taal === 'en') {
          throw new Error(
            `Invalid bidding system "${kandidaat.naam}" in profile file: ${validatie.fouten.join('; ')}`
          );
        }
        if (taal === 'fr') {
          throw new Error(
            `Système d’enchères non valide "${kandidaat.naam}" dans le fichier de profil : ${validatie.fouten.join('; ')}`
          );
        }
        throw new Error(
          `Ongeldig biedsysteem "${kandidaat.naam}" in profielbestand: ${validatie.fouten.join('; ')}`
        );
      }
      gevalideerdeSystemen.push({
        ...kandidaat,
        ingebouwd: false,
        isStandaard: false,
        isReadOnly: false,
        schemaVersie: kandidaat.schemaVersie ?? 1,
      });
    }

    this.bezigMetInterneSync = true;
    try {
      if (modus === 'overschrijven') {
        this.biddingStore.vervangAlleGebruikersSystemen(gevalideerdeSystemen);
      } else {
        const bestaande = this.biddingStore.laadAlleGebruikersSystemen();
        const samengevoegdMap = new Map<string, BiedSysteemProfiel>();
        for (const s of bestaande) {
          samengevoegdMap.set(s.id, s);
        }
        for (const s of gevalideerdeSystemen) {
          samengevoegdMap.set(s.id, s);
        }
        this.biddingStore.vervangAlleGebruikersSystemen(Array.from(samengevoegdMap.values()));
      }

      this.voorkeuren = normaliseerVoorkeuren(
        obj.voorkeuren as Partial<PlayerPreferences>,
        DEFAULT_USER_PREFERENCES
      );
      savePreferences(this.voorkeuren);
      if (isOndersteundeI18nTaal(this.voorkeuren.taal)) {
        stelActieveTaalIn(this.voorkeuren.taal);
      }

      const gewenstActief =
        typeof obj.actiefSysteemId === 'string' && obj.actiefSysteemId
          ? obj.actiefSysteemId
          : STANDAard_SYSTEEM_ID;
      const gewenstNZ =
        typeof obj.systeemIdNZ === 'string' && obj.systeemIdNZ
          ? obj.systeemIdNZ
          : gewenstActief;
      const gewenstOW =
        typeof obj.systeemIdOW === 'string' && obj.systeemIdOW
          ? obj.systeemIdOW
          : gewenstActief;

      this.stelActiefSysteemIn(gewenstActief, { nz: gewenstNZ, ow: gewenstOW });

      if (spelgeschiedenisAanwezig) {
        if (modus === 'overschrijven') {
          vervangHandHistoryRecords(gevalideerdeSpellen);
        } else {
          const bestaandeSpellen = getHandHistory();
          vervangHandHistoryRecords(
            samenvoegenHandHistoryRecords(bestaandeSpellen, gevalideerdeSpellen)
          );
        }
      }
    } finally {
      this.bezigMetInterneSync = false;
    }

    await this.flush();
    this.meldListeners();

    const hersteldeSystemen = this.biddingStore.laadAlleGebruikersSystemen();
    const hersteldeSpellen = getHandHistory();

    return {
      versie: 1,
      schemaVersie: 2,
      appVersie:
        typeof obj.appVersie === 'string' && obj.appVersie.trim().length > 0
          ? obj.appVersie
          : APP_VERSION,
      geexporteerdOp:
        typeof obj.geexporteerdOp === 'string'
          ? obj.geexporteerdOp
          : new Date().toISOString(),
      actiefSysteemId: this.actiefSysteemId,
      systeemIdNZ: this.systeemIdNZ,
      systeemIdOW: this.systeemIdOW,
      voorkeuren: { ...this.voorkeuren },
      systemen: hersteldeSystemen,
      spelgeschiedenis: hersteldeSpellen,
      herstelSamenvatting: {
        aantalSystemenGeimporteerd: gevalideerdeSystemen.length,
        totaalSystemen: hersteldeSystemen.length,
        aantalSpellenGeimporteerd: gevalideerdeSpellen.length,
        totaalSpellen: hersteldeSpellen.length,
        spelgeschiedenisAanwezig,
      },
    };
  }
}

export const userPreferencesStore = new UserPreferencesStore();

// Koppel globale wijzigingen in playerPreferences en biddingEngine aan de centrale store
registreerVoorkeurListener((nieuwePrefs) => {
  const huidige = userPreferencesStore.haalVoorkeurenOp();
  if (JSON.stringify(huidige) !== JSON.stringify(nieuwePrefs)) {
    userPreferencesStore.werkVoorkeurenBij(nieuwePrefs);
  }
});

registreerActiefSysteemListener(({ actiefSysteemId, systeemIdNZ, systeemIdOW }) => {
  const huidige = userPreferencesStore.haalActieveSysteemIdsOp();
  if (
    huidige.actiefSysteemId !== actiefSysteemId ||
    huidige.systeemIdNZ !== systeemIdNZ ||
    huidige.systeemIdOW !== systeemIdOW
  ) {
    userPreferencesStore.stelActiefSysteemIn(actiefSysteemId, {
      nz: systeemIdNZ,
      ow: systeemIdOW,
    });
  }
});

export function exporteerVolledigProfielNaarJson(nu?: Date): string {
  return userPreferencesStore.exporteerVolledigProfielNaarJson(nu);
}

export function herstelVolledigProfielUitJson(
  jsonString: string,
  modus: ProfielHerstelModus = 'samenvoegen',
  taal: OndersteundeTaal = 'nl'
): Promise<MyBridgeProfielBundel> {
  return userPreferencesStore.herstelVolledigProfielUitJson(jsonString, modus, taal);
}

