/**
 * Sessie 379 — Modulaire Eigen Conventies via JSON (Fase 2: Persistente Opslag & Engine-koppeling).
 *
 * Slaat gebruikersconventies (`ConventionDefinition[]`) persistent op in `localStorage` en
 * `persistentStorage` (IndexedDB / web & desktop), valideert en herstelt corrupte opgeslagen data
 * veilig zonder crashes en synchroniseert ingeschakelde conventies automatisch met de biedengine.
 */

import {
  validateConventionJson,
  type ConventionDefinition,
  type ConventionValidationError,
} from '../types/customConventions';
import {
  persistentStorage,
  type PersistentStorageService,
} from '../services/persistentStorage';
import { setActieveCustomConventions } from '../engine/biddingEngine';
import type { OndersteundeTaal } from '../i18n';

export const CUSTOM_CONVENTIONS_STORAGE_KEY = 'mybridge_custom_conventions';

export interface CustomConventionsLoadResult {
  conventies: ConventionDefinition[];
  hersteld: boolean;
  verwijderdeEntries: number;
  melding: string | null;
}

export type CustomConventionImportResult =
  | {
      ok: true;
      conventie: ConventionDefinition;
      overschreven: boolean;
    }
  | {
      ok: false;
      errors: ConventionValidationError[];
    };

export interface CustomConventionsStoreOpties {
  syncEngine?: boolean;
}

let laatstExplicieteStorage: Storage | undefined;
let laatstExplicietePersistentStorage: PersistentStorageService | undefined;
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
    // Negeer onbeschikbare window.localStorage (bijv. strikte privémodus)
  }
  try {
    if (
      typeof globalThis !== 'undefined' &&
      isWerkendeStorage((globalThis as unknown as { localStorage?: Storage }).localStorage)
    ) {
      return (globalThis as unknown as { localStorage: Storage }).localStorage;
    }
  } catch {
    // Negeer onbeschikbare globalThis.localStorage
  }
  if (isWerkendeStorage(laatstExplicieteStorage)) {
    return laatstExplicieteStorage;
  }
  return null;
}

function sorteerOpPrioriteit(conventies: readonly ConventionDefinition[]): ConventionDefinition[] {
  return conventies
    .map((conv, index) => ({ conv, index }))
    .sort((a, b) => {
      if (b.conv.priority !== a.conv.priority) {
        return b.conv.priority - a.conv.priority;
      }
      return a.index - b.index;
    })
    .map((item) => item.conv);
}

function maakHerstelMelding(
  taal: OndersteundeTaal,
  soort: 'parse' | 'structuur' | 'deels',
  aantal: number
): string {
  if (taal === 'en') {
    if (soort === 'parse') {
      return 'Corrupted saved custom convention data could not be read and has been safely reset.';
    }
    if (soort === 'structuur') {
      return 'Saved custom convention data had an invalid structure and has been safely reset.';
    }
    return `${aantal} invalid or corrupted custom convention(s) were skipped during loading; valid conventions were preserved.`;
  }
  if (taal === 'fr') {
    if (soort === 'parse') {
      return 'Les données enregistrées des conventions personnalisées étaient corrompues et ont été réinitialisées en toute sécurité.';
    }
    if (soort === 'structuur') {
      return 'Les données enregistrées des conventions personnalisées avaient un format invalide et ont été réinitialisées en toute sécurité.';
    }
    return `${aantal} convention(s) personnalisée(s) invalide(s) ou corrompue(s) ont été ignorées au chargement ; les conventions valides ont été conservées.`;
  }
  if (soort === 'parse') {
    return 'Beschadigde opgeslagen eigen conventies konden niet worden gelezen en zijn veilig hersteld.';
  }
  if (soort === 'structuur') {
    return 'Opgeslagen eigen conventies hadden een ongeldige structuur en zijn veilig hersteld.';
  }
  return `${aantal} ongeldige of beschadigde eigen conventie(s) zijn overgeslagen bij het laden; geldige conventies zijn behouden.`;
}

export class CustomConventionsStore {
  private readonly explicieteStorage?: Storage;
  private readonly explicietePersistentStorage?: PersistentStorageService;
  private readonly syncEngine: boolean;
  private readonly wijzigingsListeners = new Set<(conventies: ConventionDefinition[]) => void>();

  constructor(
    storage?: Storage,
    persistentStorageService?: PersistentStorageService,
    opties?: CustomConventionsStoreOpties
  ) {
    this.explicieteStorage = storage;
    this.explicietePersistentStorage = persistentStorageService;
    this.syncEngine = opties?.syncEngine ?? true;

    if (storage) {
      laatstExplicieteStorage = storage;
    }
    if (persistentStorageService) {
      laatstExplicietePersistentStorage = persistentStorageService;
    }
  }

  public registreerWijzigingsListener(
    listener: (conventies: ConventionDefinition[]) => void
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
        const uitStorage = storage.getItem(CUSTOM_CONVENTIONS_STORAGE_KEY);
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
      const uitPersistent = pStorage.leesItemSynchroon<unknown>(CUSTOM_CONVENTIONS_STORAGE_KEY);
      if (uitPersistent !== undefined) {
        return JSON.stringify(uitPersistent);
      }
    }
    return GEDEELDE_GEHEUGEN_OPSLAG.get(CUSTOM_CONVENTIONS_STORAGE_KEY) ?? null;
  }

  private schrijfRuweWaarde(payload: string): void {
    const storage = krijgStorage(this.explicieteStorage);
    if (storage) {
      try {
        storage.setItem(CUSTOM_CONVENTIONS_STORAGE_KEY, payload);
      } catch {
        // Negeer quota-fout op localStorage
      }
    } else {
      GEDEELDE_GEHEUGEN_OPSLAG.set(CUSTOM_CONVENTIONS_STORAGE_KEY, payload);
    }
  }

  private schrijfLijst(conventies: readonly ConventionDefinition[]): ConventionDefinition[] {
    const gesorteerd = sorteerOpPrioriteit(conventies);
    this.schrijfRuweWaarde(JSON.stringify(gesorteerd));
    const pStorage = this.krijgPersistentStorage();
    pStorage.schrijfItemSynchroon(CUSTOM_CONVENTIONS_STORAGE_KEY, gesorteerd);

    if (this.syncEngine) {
      setActieveCustomConventions(gesorteerd.filter((c) => c.enabled));
    }

    for (const listener of this.wijzigingsListeners) {
      listener(gesorteerd);
    }
    return gesorteerd;
  }

  /**
   * Synchroniseert alle ingeschakelde opgeslagen conventies direct met de biedengine.
   */
  public synchroniseerMetBiedEngine(): ConventionDefinition[] {
    const ingeschakeld = this.laadIngeschakeldeConventies();
    setActieveCustomConventions(ingeschakeld);
    return ingeschakeld;
  }

  /**
   * Laadt alle opgeslagen conventies en herstelt corrupte of handmatig beschadigde opslag veilig.
   */
  public laadConventiesMetStatus(taal: OndersteundeTaal = 'nl'): CustomConventionsLoadResult {
    const ruw = this.leesRuweWaarde();
    if (ruw === null || ruw.trim().length === 0) {
      return {
        conventies: [],
        hersteld: false,
        verwijderdeEntries: 0,
        melding: null,
      };
    }

    let geparseerd: unknown;
    try {
      geparseerd = JSON.parse(ruw);
    } catch {
      this.schrijfLijst([]);
      return {
        conventies: [],
        hersteld: true,
        verwijderdeEntries: 1,
        melding: maakHerstelMelding(taal, 'parse', 1),
      };
    }

    if (!Array.isArray(geparseerd)) {
      this.schrijfLijst([]);
      return {
        conventies: [],
        hersteld: true,
        verwijderdeEntries: 1,
        melding: maakHerstelMelding(taal, 'structuur', 1),
      };
    }

    const geldig: ConventionDefinition[] = [];
    const gezieneIds = new Set<string>();
    let ongeldigeEntries = 0;

    for (const item of geparseerd) {
      const check = validateConventionJson(item, taal);
      if (!check.valid) {
        ongeldigeEntries += 1;
        continue;
      }
      if (gezieneIds.has(check.convention.id)) {
        ongeldigeEntries += 1;
        continue;
      }
      gezieneIds.add(check.convention.id);
      geldig.push(check.convention);
    }

    const gesorteerd = sorteerOpPrioriteit(geldig);
    if (ongeldigeEntries > 0) {
      this.schrijfLijst(gesorteerd);
      return {
        conventies: gesorteerd,
        hersteld: true,
        verwijderdeEntries: ongeldigeEntries,
        melding: maakHerstelMelding(taal, 'deels', ongeldigeEntries),
      };
    }

    return {
      conventies: gesorteerd,
      hersteld: false,
      verwijderdeEntries: 0,
      melding: null,
    };
  }

  public laadAlleConventies(taal: OndersteundeTaal = 'nl'): ConventionDefinition[] {
    return this.laadConventiesMetStatus(taal).conventies;
  }

  public laadIngeschakeldeConventies(taal: OndersteundeTaal = 'nl'): ConventionDefinition[] {
    return this.laadAlleConventies(taal).filter((c) => c.enabled);
  }

  public haalConventieOp(id: string): ConventionDefinition | undefined {
    return this.laadAlleConventies().find((c) => c.id === id);
  }

  /**
   * Valideert en bewaart een conventie (voegt toe of werkt bestaande op ID bij).
   */
  public slaConventieOp(
    conventie: ConventionDefinition,
    taal: OndersteundeTaal = 'nl'
  ): ConventionDefinition {
    const validatie = validateConventionJson(conventie, taal);
    if (!validatie.valid) {
      throw new Error(validatie.errors.map((e) => `${e.path}: ${e.message}`).join('; '));
    }

    const huidige = this.laadAlleConventies(taal);
    const zonderBestaand = huidige.filter((c) => c.id !== validatie.convention.id);
    this.schrijfLijst([...zonderBestaand, validatie.convention]);
    return validatie.convention;
  }

  /**
   * Valideert rauwe JSON-invoer via `validateConventionJson` en slaat de conventie op indien geldig.
   */
  public importeerUitJson(
    jsonInput: string,
    taal: OndersteundeTaal = 'nl'
  ): CustomConventionImportResult {
    const validatie = validateConventionJson(jsonInput, taal);
    if (!validatie.valid) {
      return {
        ok: false,
        errors: validatie.errors,
      };
    }

    const huidige = this.laadAlleConventies(taal);
    const overschreven = huidige.some((c) => c.id === validatie.convention.id);
    const zonderBestaand = huidige.filter((c) => c.id !== validatie.convention.id);
    this.schrijfLijst([...zonderBestaand, validatie.convention]);

    return {
      ok: true,
      conventie: validatie.convention,
      overschreven,
    };
  }

  /**
   * Schakelt een opgeslagen conventie in of uit en werkt de actieve biedengine direct bij.
   */
  public zetIngeschakeld(id: string, enabled: boolean): ConventionDefinition | null {
    const huidige = this.laadAlleConventies();
    let gevonden: ConventionDefinition | null = null;
    const bijgewerkt = huidige.map((c) => {
      if (c.id !== id) return c;
      gevonden = { ...c, enabled };
      return gevonden;
    });
    if (!gevonden) return null;
    this.schrijfLijst(bijgewerkt);
    return gevonden;
  }

  /**
   * Verwijdert een conventie op ID en retourneert het verwijderde object (voor veilige Undo).
   */
  public verwijderConventie(id: string): ConventionDefinition | null {
    const huidige = this.laadAlleConventies();
    const teVerwijderen = huidige.find((c) => c.id === id) ?? null;
    if (!teVerwijderen) return null;
    const overig = huidige.filter((c) => c.id !== id);
    this.schrijfLijst(overig);
    return teVerwijderen;
  }

  /**
   * Herstelt een eerder verwijderde conventie (Undo).
   */
  public herstelConventie(
    conventie: ConventionDefinition,
    taal: OndersteundeTaal = 'nl'
  ): ConventionDefinition {
    return this.slaConventieOp(conventie, taal);
  }

  /**
   * Vervangt alle conventies na validatie (gebruikt bij hydratatie vanuit persistentStorage).
   */
  public vervangAlleConventies(
    kandidaten: readonly unknown[],
    taal: OndersteundeTaal = 'nl'
  ): CustomConventionsLoadResult {
    const geldig: ConventionDefinition[] = [];
    const gezieneIds = new Set<string>();
    let ongeldigeEntries = 0;

    for (const item of kandidaten) {
      const check = validateConventionJson(item, taal);
      if (!check.valid || gezieneIds.has(check.convention.id)) {
        ongeldigeEntries += 1;
        continue;
      }
      gezieneIds.add(check.convention.id);
      geldig.push(check.convention);
    }

    const opgeslagen = this.schrijfLijst(geldig);
    return {
      conventies: opgeslagen,
      hersteld: ongeldigeEntries > 0,
      verwijderdeEntries: ongeldigeEntries,
      melding:
        ongeldigeEntries > 0 ? maakHerstelMelding(taal, 'deels', ongeldigeEntries) : null,
    };
  }

  /**
   * Exporteert een opgeslagen conventie als geformatteerde JSON-string.
   */
  public exporteerNaarJson(id: string): string {
    const conventie = this.haalConventieOp(id);
    if (!conventie) {
      throw new Error(`Eigen conventie "${id}" niet gevonden voor export.`);
    }
    return JSON.stringify(conventie, null, 2);
  }
}

export const customConventionsStore = new CustomConventionsStore();

// Synchroniseer reeds opgeslagen eigen conventies direct bij laden van de applicatie
customConventionsStore.synchroniseerMetBiedEngine();

export function synchroniseerCustomConventionsMetEngine(): ConventionDefinition[] {
  return customConventionsStore.synchroniseerMetBiedEngine();
}
