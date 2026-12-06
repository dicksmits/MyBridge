/**
 * Fase 7: Externe opslag voor gebruikers-biedsystemen buiten de development tree (`localStorage`).
 * Ingebouwde systemen blijven strikt alleen-lezen sjablonen in `src/data/bidding/`.
 */

import {
  DEFAULT_BIDDING_SYSTEM_ID,
  INGEBOUWDE_JSON_SYSTEMEN,
  resolveBiedSysteemRegels,
} from '../data/bidding';
import type { BiedSysteemProfiel } from '../engine/biddingSchema';
import {
  persistentStorage,
  type PersistentStorageService,
} from '../services/persistentStorage';
import type { OndersteundeTaal } from '../i18n';

export const USER_BIDDING_SYSTEMS_STORAGE_KEY = 'mybridge_user_bidding_systems';

const INGEBOUWDE_IDS = new Set(INGEBOUWDE_JSON_SYSTEMEN.map((s) => s.id));

function maakSlug(naam: string): string {
  const base = naam
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base || 'gebruikerssysteem';
}

let laatstExplicieteStorage: Storage | undefined;
const GEDEELDE_GEHEUGEN_OPSLAG = new Map<string, string>();

function isWerkendeStorage(kandidaat: unknown): kandidaat is Storage {
  return (
    typeof kandidaat === 'object' &&
    kandidaat !== null &&
    typeof (kandidaat as Storage).getItem === 'function' &&
    typeof (kandidaat as Storage).setItem === 'function'
  );
}

function krijgStorage(explicieteStorage?: Storage): Storage | null {
  if (isWerkendeStorage(explicieteStorage)) return explicieteStorage;
  try {
    if (typeof window !== 'undefined' && isWerkendeStorage(window.localStorage)) {
      return window.localStorage;
    }
  } catch {
    // Negeer onbeschikbare window.localStorage
  }
  try {
    if (
      typeof globalThis !== 'undefined' &&
      isWerkendeStorage((globalThis as unknown as { localStorage?: Storage }).localStorage)
    ) {
      return (globalThis as unknown as { localStorage: Storage }).localStorage;
    }
  } catch {
    // Negeer onbeschikbare globalThis.localStorage (bijv. Node zonder --localstorage-file)
  }
  if (isWerkendeStorage(laatstExplicieteStorage)) {
    return laatstExplicieteStorage;
  }
  return null;
}

function isGeldigProfielStructuur(waarde: unknown): waarde is Record<string, unknown> {
  if (!waarde || typeof waarde !== 'object' || Array.isArray(waarde)) {
    return false;
  }
  const obj = waarde as Record<string, unknown>;
  if (typeof obj.naam !== 'string' || obj.naam.trim().length === 0) {
    return false;
  }
  if (
    !obj.actieveFamilies ||
    typeof obj.actieveFamilies !== 'object' ||
    Array.isArray(obj.actieveFamilies)
  ) {
    return false;
  }
  for (const val of Object.values(obj.actieveFamilies as Record<string, unknown>)) {
    if (typeof val !== 'boolean') {
      return false;
    }
  }
  if (obj.disabledRuleIds !== undefined && !Array.isArray(obj.disabledRuleIds)) {
    return false;
  }
  if (obj.customRules !== undefined && !Array.isArray(obj.customRules)) {
    return false;
  }
  if (obj.customRegels !== undefined && !Array.isArray(obj.customRegels)) {
    return false;
  }
  if (obj.customFamilies !== undefined && !Array.isArray(obj.customFamilies)) {
    return false;
  }
  if (
    obj.uitkomenEnSignaleren !== undefined &&
    (typeof obj.uitkomenEnSignaleren !== 'object' ||
      obj.uitkomenEnSignaleren === null ||
      Array.isArray(obj.uitkomenEnSignaleren))
  ) {
    return false;
  }
  if (
    obj.uitkomsten !== undefined &&
    (typeof obj.uitkomsten !== 'object' ||
      obj.uitkomsten === null ||
      Array.isArray(obj.uitkomsten))
  ) {
    return false;
  }
  if (
    obj.tegenspel !== undefined &&
    (typeof obj.tegenspel !== 'object' ||
      obj.tegenspel === null ||
      Array.isArray(obj.tegenspel))
  ) {
    return false;
  }
  if (
    obj.ruleOverrides !== undefined &&
    (typeof obj.ruleOverrides !== 'object' ||
      obj.ruleOverrides === null ||
      Array.isArray(obj.ruleOverrides))
  ) {
    return false;
  }
  return true;
}

let laatstExplicietePersistentStorage: PersistentStorageService | undefined;

export class UserBiddingSystemStore {
  private readonly explicieteStorage?: Storage;
  private readonly explicietePersistentStorage?: PersistentStorageService;
  private readonly wijzigingsListeners = new Set<(systemen: BiedSysteemProfiel[]) => void>();
  private volgnummer = 0;

  constructor(storage?: Storage, persistentStorageService?: PersistentStorageService) {
    this.explicieteStorage = storage;
    this.explicietePersistentStorage = persistentStorageService;
    if (storage) {
      laatstExplicieteStorage = storage;
    }
    if (persistentStorageService) {
      laatstExplicietePersistentStorage = persistentStorageService;
    }
  }

  public registreerWijzigingsListener(
    listener: (systemen: BiedSysteemProfiel[]) => void
  ): () => void {
    this.wijzigingsListeners.add(listener);
    return () => {
      this.wijzigingsListeners.delete(listener);
    };
  }

  private krijgPersistentStorage(): PersistentStorageService {
    return (
      this.explicietePersistentStorage ??
      laatstExplicietePersistentStorage ??
      persistentStorage
    );
  }

  private leesRuweWaarde(): string | null {
    const storage = krijgStorage(this.explicieteStorage);
    if (storage) {
      try {
        const uitStorage = storage.getItem(USER_BIDDING_SYSTEMS_STORAGE_KEY);
        if (uitStorage !== null) {
          return uitStorage;
        }
      } catch {
        // Negeer en probeer persistentStorage
      }
    }
    const pStorage = this.krijgPersistentStorage();
    if (
      this.explicietePersistentStorage ||
      laatstExplicietePersistentStorage ||
      pStorage.isGeinitialiseerd()
    ) {
      const uitPersistent = pStorage.leesItemSynchroon<unknown>(USER_BIDDING_SYSTEMS_STORAGE_KEY);
      if (uitPersistent !== undefined) {
        return JSON.stringify(uitPersistent);
      }
    }
    return GEDEELDE_GEHEUGEN_OPSLAG.get(USER_BIDDING_SYSTEMS_STORAGE_KEY) ?? null;
  }

  private schrijfRuweWaarde(payload: string): void {
    const storage = krijgStorage(this.explicieteStorage);
    if (storage) {
      try {
        storage.setItem(USER_BIDDING_SYSTEMS_STORAGE_KEY, payload);
      } catch {
        // Negeer quota-fout op localStorage
      }
    } else {
      GEDEELDE_GEHEUGEN_OPSLAG.set(USER_BIDDING_SYSTEMS_STORAGE_KEY, payload);
    }
  }

  private schrijfLijst(systemen: BiedSysteemProfiel[]): void {
    this.schrijfRuweWaarde(JSON.stringify(systemen));
    const pStorage = this.krijgPersistentStorage();
    pStorage.schrijfItemSynchroon(USER_BIDDING_SYSTEMS_STORAGE_KEY, systemen);
    for (const listener of this.wijzigingsListeners) {
      listener(systemen);
    }
  }

  /**
   * Vervangt de volledige lijst van opgeslagen gebruikerssystemen (gebruikt bij profielherstel).
   */
  public vervangAlleGebruikersSystemen(systemen: BiedSysteemProfiel[]): void {
    const schoongemaakt = systemen
      .filter((s) => s && s.id && !INGEBOUWDE_IDS.has(s.id))
      .map((s) => ({
        ...s,
        ingebouwd: false,
        isStandaard: false,
        isReadOnly: false,
        schemaVersie: s.schemaVersie ?? 1,
      }));
    this.schrijfLijst(schoongemaakt);
  }

  /**
   * Laadt alle opgeslagen gebruikerssystemen uit localStorage.
   * Corrupte of ongeldige data wordt veilig genegeerd zodat de engine kan terugvallen.
   */
  laadAlleGebruikersSystemen(): BiedSysteemProfiel[] {
    const ruw = this.leesRuweWaarde();
    if (!ruw) return [];

    try {
      const geparseerd = JSON.parse(ruw) as unknown;
      if (!Array.isArray(geparseerd)) return [];

      const geldig: BiedSysteemProfiel[] = [];
      for (const item of geparseerd) {
        if (!isGeldigProfielStructuur(item)) continue;
        const profiel = item as unknown as BiedSysteemProfiel;
        if (!profiel.id || INGEBOUWDE_IDS.has(profiel.id)) continue;
        geldig.push({
          ...profiel,
          ingebouwd: false,
          isStandaard: false,
          isReadOnly: false,
          schemaVersie: profiel.schemaVersie ?? 1,
        });
      }
      return geldig;
    } catch {
      return [];
    }
  }

  /**
   * Zoekt een systeemprofiel op ID in zowel de ingebouwde sjablonen als de gebruikersopslag.
   */
  haalSysteemOp(id: string): BiedSysteemProfiel | undefined {
    const ingebouwd = INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === id);
    if (ingebouwd) return ingebouwd;
    return this.laadAlleGebruikersSystemen().find((s) => s.id === id);
  }

  /**
   * Retourneert alle beschikbare systemen (ingebouwde sjablonen + opgeslagen gebruikerssystemen).
   */
  laadAlleBeschikbareSystemen(): BiedSysteemProfiel[] {
    return [...INGEBOUWDE_JSON_SYSTEMEN, ...this.laadAlleGebruikersSystemen()];
  }

  /**
   * Maakt een bewerkbare kopie van een ingebouwd of bestaand systeem en bewaart deze in localStorage.
   */
  kloneBiedSysteem(
    bronSysteemId: string,
    nieuweNaam: string,
    opties?: { id?: string; nu?: Date }
  ): BiedSysteemProfiel {
    const naamTrimmed = nieuweNaam.trim();
    if (!naamTrimmed) {
      throw new Error('Geef een geldige naam op voor het gekloonde biedsysteem.');
    }

    const bron = this.haalSysteemOp(bronSysteemId);
    if (!bron) {
      throw new Error(`Bronsysteem "${bronSysteemId}" niet gevonden.`);
    }

    const bestaande = this.laadAlleGebruikersSystemen();
    const nuIso = (opties?.nu ?? new Date()).toISOString();
    const basisSlug = maakSlug(naamTrimmed);

    let nieuwId = opties?.id?.trim();
    if (!nieuwId) {
      this.volgnummer += 1;
      nieuwId = `gebruiker-${basisSlug}-${Date.now()}-${this.volgnummer}`;
    }

    if (INGEBOUWDE_IDS.has(nieuwId)) {
      throw new Error(
        `Systeem-ID "${nieuwId}" is gereserveerd voor een ingebouwd standaardsysteem.`
      );
    }

    const gekloondKopie = JSON.parse(JSON.stringify(bron)) as BiedSysteemProfiel;
    delete gekloondKopie.naamI18n;

    const gekloond: BiedSysteemProfiel = {
      ...gekloondKopie,
      id: nieuwId,
      naam: naamTrimmed,
      bronSysteemId: bron.bronSysteemId ?? bron.id,
      ingebouwd: false,
      isStandaard: false,
      isReadOnly: false,
      schemaVersie: bron.schemaVersie ?? 1,
      laatstGewijzigd: nuIso,
    };

    const zonderOud = bestaande.filter((s) => s.id !== gekloond.id);
    this.schrijfLijst([...zonderOud, gekloond]);
    return gekloond;
  }

  /**
   * Slaat een bewerkbaar gebruikerssysteem op in localStorage na strikte schemavalidatie.
   * Blokkeert overschrijven van ingebouwde standaardsystemen.
   */
  slaGebruikersSysteemOp(
    profiel: BiedSysteemProfiel,
    opties?: { nu?: Date }
  ): BiedSysteemProfiel {
    if (
      INGEBOUWDE_IDS.has(profiel.id) ||
      profiel.isStandaard === true ||
      profiel.isReadOnly === true ||
      profiel.ingebouwd === true
    ) {
      throw new Error(
        'Ingebouwde standaardsystemen zijn alleen-lezen en kunnen niet worden overschreven.'
      );
    }

    if (!profiel.id || profiel.id.trim().length === 0) {
      throw new Error('Gebruikerssysteem mist een verplicht "id".');
    }
    if (!profiel.naam || profiel.naam.trim().length === 0) {
      throw new Error('Gebruikerssysteem mist een verplichte "naam".');
    }

    const teBewaren: BiedSysteemProfiel = {
      ...profiel,
      ingebouwd: false,
      isStandaard: false,
      isReadOnly: false,
      schemaVersie: profiel.schemaVersie ?? 1,
      laatstGewijzigd: (opties?.nu ?? new Date()).toISOString(),
    };

    const { validatie } = resolveBiedSysteemRegels(teBewaren);
    if (!validatie.isGeldig) {
      throw new Error(
        `Ongeldig biedsysteem: ${validatie.fouten.join('; ')}`
      );
    }

    const huidige = this.laadAlleGebruikersSystemen();
    const index = huidige.findIndex((s) => s.id === teBewaren.id);
    const nieuw =
      index >= 0
        ? huidige.map((s, idx) => (idx === index ? teBewaren : s))
        : [...huidige, teBewaren];

    this.schrijfLijst(nieuw);
    return teBewaren;
  }

  /**
   * Verwijdert een gebruikerssysteem uit localStorage. Ingebouwde systemen zijn beschermd.
   */
  verwijderGebruikersSysteem(id: string): void {
    if (INGEBOUWDE_IDS.has(id)) {
      throw new Error(
        'Ingebouwde standaardsystemen kunnen niet worden verwijderd.'
      );
    }

    const huidige = this.laadAlleGebruikersSystemen();
    const gefilterd = huidige.filter((s) => s.id !== id);
    this.schrijfLijst(gefilterd);
  }

  /**
   * Zet een gekloond gebruikerssysteem terug naar de oorspronkelijke staat van `bronSysteemId`.
   */
  herstelNaarStandaard(
    id: string,
    opties?: { nu?: Date }
  ): BiedSysteemProfiel {
    if (INGEBOUWDE_IDS.has(id)) {
      throw new Error(
        'Ingebouwde standaardsystemen zijn altijd in standaardstaat en kunnen niet worden gereset.'
      );
    }

    const bestaand = this.laadAlleGebruikersSystemen().find((s) => s.id === id);
    if (!bestaand) {
      throw new Error(`Gebruikerssysteem "${id}" niet gevonden.`);
    }

    const bronId = bestaand.bronSysteemId ?? DEFAULT_BIDDING_SYSTEM_ID;
    const bron = INGEBOUWDE_JSON_SYSTEMEN.find((s) => s.id === bronId);
    if (!bron) {
      throw new Error(
        `Oorspronkelijk standaardsysteem "${bronId}" niet gevonden voor herstel.`
      );
    }

    const hersteld: BiedSysteemProfiel = {
      id: bestaand.id,
      naam: bestaand.naam,
      beschrijving: bron.beschrijving,
      versie: bron.versie,
      auteur: bestaand.auteur ?? bron.auteur,
      ingebouwd: false,
      bronSysteemId: bron.id,
      isStandaard: false,
      isReadOnly: false,
      schemaVersie: 1,
      laatstGewijzigd: (opties?.nu ?? new Date()).toISOString(),
      actieveFamilies: { ...bron.actieveFamilies },
      ...(bron.familieKeuzes ? { familieKeuzes: JSON.parse(JSON.stringify(bron.familieKeuzes)) } : {}),
      ...(bron.disabledRuleIds ? { disabledRuleIds: [...bron.disabledRuleIds] } : {}),
    };

    return this.slaGebruikersSysteemOp(hersteld, opties);
  }

  /**
   * Exporteert een ingebouwd of gebruikerssysteem als geformatteerde JSON-string.
   */
  exporteerSysteemNaarJson(id: string): string {
    const profiel = this.haalSysteemOp(id);
    if (!profiel) {
      throw new Error(`Biedsysteem "${id}" niet gevonden voor export.`);
    }
    return JSON.stringify(profiel, null, 2);
  }

  /**
   * Importeert en valideert een extern JSON-biedsysteem strikt via `valideerBiedSysteemData`.
   */
  importeerSysteemUitJson(
    jsonString: string,
    opties?: { nieuwId?: string; nieuweNaam?: string; nu?: Date; taal?: OndersteundeTaal }
  ): BiedSysteemProfiel {
    const taal = opties?.taal ?? 'nl';
    let geparseerd: unknown;
    try {
      geparseerd = JSON.parse(jsonString);
    } catch {
      if (taal === 'en') {
        throw new Error('Invalid JSON input: unable to parse the file.');
      }
      if (taal === 'fr') {
        throw new Error('Entrée JSON non valide : le fichier n’a pas pu être analysé.');
      }
      throw new Error('Ongeldige JSON-invoer: het bestand kon niet worden geparseerd.');
    }

    if (!isGeldigProfielStructuur(geparseerd)) {
      if (taal === 'en') {
        throw new Error(
          'Invalid system format: "naam" and valid "actieveFamilies" are required.'
        );
      }
      if (taal === 'fr') {
        throw new Error(
          'Format de système non valide : "naam" et des "actieveFamilies" valides sont obligatoires.'
        );
      }
      throw new Error(
        'Ongeldig systeemformaat: "naam" en geldige "actieveFamilies" zijn verplicht.'
      );
    }

    const ruw = geparseerd as unknown as BiedSysteemProfiel;
    const naam = (opties?.nieuweNaam ?? ruw.naam).trim();
    let doelId = (opties?.nieuwId ?? ruw.id ?? '').trim();

    if (!doelId || INGEBOUWDE_IDS.has(doelId)) {
      this.volgnummer += 1;
      doelId = `import-${maakSlug(naam)}-${Date.now()}-${this.volgnummer}`;
    }

    const kandidaat: BiedSysteemProfiel = {
      ...ruw,
      id: doelId,
      naam,
      bronSysteemId:
        ruw.bronSysteemId ?? (INGEBOUWDE_IDS.has(ruw.id) ? ruw.id : undefined),
      ingebouwd: false,
      isStandaard: false,
      isReadOnly: false,
      schemaVersie: typeof ruw.schemaVersie === 'number' ? ruw.schemaVersie : 1,
      laatstGewijzigd: (opties?.nu ?? new Date()).toISOString(),
    };

    const { validatie } = resolveBiedSysteemRegels(kandidaat);
    if (!validatie.isGeldig) {
      if (taal === 'en') {
        throw new Error(
          `Invalid bidding system in JSON file: ${validatie.fouten.join('; ')}`
        );
      }
      if (taal === 'fr') {
        throw new Error(
          `Système d’enchères non valide dans le fichier JSON : ${validatie.fouten.join('; ')}`
        );
      }
      throw new Error(
        `Ongeldig biedsysteem in JSON-bestand: ${validatie.fouten.join('; ')}`
      );
    }

    return this.slaGebruikersSysteemOp(kandidaat, opties);
  }
}

export const userBiddingSystemStore = new UserBiddingSystemStore();

export function kloneBiedSysteem(
  bronSysteemId: string,
  nieuweNaam: string,
  opties?: { id?: string; nu?: Date }
): BiedSysteemProfiel {
  return userBiddingSystemStore.kloneBiedSysteem(bronSysteemId, nieuweNaam, opties);
}

export function slaGebruikersSysteemOp(
  profiel: BiedSysteemProfiel,
  opties?: { nu?: Date }
): BiedSysteemProfiel {
  return userBiddingSystemStore.slaGebruikersSysteemOp(profiel, opties);
}

export function verwijderGebruikersSysteem(id: string): void {
  userBiddingSystemStore.verwijderGebruikersSysteem(id);
}

export function herstelNaarStandaard(
  id: string,
  opties?: { nu?: Date }
): BiedSysteemProfiel {
  return userBiddingSystemStore.herstelNaarStandaard(id, opties);
}

export function exporteerSysteemNaarJson(id: string): string {
  return userBiddingSystemStore.exporteerSysteemNaarJson(id);
}

export function importeerSysteemUitJson(
  jsonString: string,
  opties?: { nieuwId?: string; nieuweNaam?: string; nu?: Date; taal?: OndersteundeTaal }
): BiedSysteemProfiel {
  return userBiddingSystemStore.importeerSysteemUitJson(jsonString, opties);
}
