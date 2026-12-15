export const MYBRIDGE_DB_NAME = 'mybridge_user_data';
export const MYBRIDGE_OBJECT_STORE = 'profiel_en_systemen';
export const MYBRIDGE_DB_VERSION = 1;

export const BEKENDE_OPSLAG_SLEUTELS = [
  'mybridge_user_bidding_systems',
  'mybridge_player_preferences',
  'mybridge_user_preferences',
  'mybridge_active_system_ids',
  'mybridge_custom_conventions',
] as const;

const MIGRATIE_VLAG_SLEUTEL = '__mybridge_localstorage_migrated_v1';

export type StorageBackendType = 'indexeddb' | 'localstorage' | 'memory';

export interface MinimalIDBRequest<T = unknown> {
  result: T;
  error: Error | DOMException | null;
  onsuccess: ((event: unknown) => void) | null;
  onerror: ((event: unknown) => void) | null;
}

export interface MinimalIDBObjectStore {
  get(key: string): MinimalIDBRequest<unknown>;
  put(value: unknown, key?: string): MinimalIDBRequest<unknown>;
  delete(key: string): MinimalIDBRequest<undefined>;
  getAllKeys?(): MinimalIDBRequest<IDBValidKey[]>;
}

export interface MinimalIDBTransaction {
  objectStore(name: string): MinimalIDBObjectStore;
  oncomplete: ((event: unknown) => void) | null;
  onerror: ((event: unknown) => void) | null;
}

export interface MinimalIDBDatabase {
  objectStoreNames: { contains(name: string): boolean };
  createObjectStore(name: string): MinimalIDBObjectStore;
  transaction(
    storeNames: string | string[],
    mode?: 'readonly' | 'readwrite'
  ): MinimalIDBTransaction;
  close(): void;
}

export interface MinimalIDBOpenDBRequest extends MinimalIDBRequest<MinimalIDBDatabase> {
  onupgradeneeded: ((event: unknown) => void) | null;
}

export interface MinimalIDBFactory {
  open(name: string, version?: number): MinimalIDBOpenDBRequest;
}

export interface NavigatorStoragePersistLike {
  persist?: () => Promise<boolean>;
  persisted?: () => Promise<boolean>;
}

export interface PersistentStorageInitOpties {
  indexedDB?: MinimalIDBFactory | IDBFactory | null;
  localStorage?: Storage | null;
  navigatorStorage?: NavigatorStoragePersistLike | null;
  forceerHerinitialisatie?: boolean;
}

export interface PersistentStorageInitResultaat {
  backend: StorageBackendType;
  persistentieToegekend: boolean;
  gemigreerdeSleutels: string[];
}

/**
 * Lichtgewicht, standaardconforme in-memory IndexedDB-implementatie voor Node/Vitest-tests
 * en omgevingen zonder browser-IDB.
 */
export function maakInMemoryIndexedDB(): MinimalIDBFactory {
  const databases = new Map<string, Map<string, Map<string, unknown>>>();

  function maakRequest<T>(uitvoerder: () => T): MinimalIDBRequest<T> {
    const req: MinimalIDBRequest<T> = {
      result: undefined as unknown as T,
      error: null,
      onsuccess: null,
      onerror: null,
    };
    queueMicrotask(() => {
      try {
        req.result = uitvoerder();
        req.onsuccess?.({ target: req });
      } catch (err) {
        req.error = err instanceof Error ? err : new Error(String(err));
        req.onerror?.({ target: req });
      }
    });
    return req;
  }

  return {
    open(name: string, _version?: number): MinimalIDBOpenDBRequest {
      const isNieuw = !databases.has(name);
      if (isNieuw) {
        databases.set(name, new Map());
      }
      const dbStores = databases.get(name)!;

      const maakStoreWrapper = (storeMap: Map<string, unknown>): MinimalIDBObjectStore => ({
        get(key: string) {
          return maakRequest(() => {
            const raw = storeMap.get(key);
            return raw === undefined ? undefined : structuredClone(raw);
          });
        },
        put(value: unknown, key?: string) {
          return maakRequest(() => {
            const doelSleutel =
              typeof key === 'string'
                ? key
                : typeof value === 'object' &&
                    value !== null &&
                    'sleutel' in value &&
                    typeof (value as { sleutel: unknown }).sleutel === 'string'
                  ? (value as { sleutel: string }).sleutel
                  : '';
            if (!doelSleutel) {
              throw new Error('Geen geldige sleutel opgegeven voor IndexedDB put().');
            }
            storeMap.set(doelSleutel, structuredClone(value));
            return doelSleutel;
          });
        },
        delete(key: string) {
          return maakRequest(() => {
            storeMap.delete(key);
            return undefined;
          });
        },
        getAllKeys() {
          return maakRequest(() => Array.from(storeMap.keys()));
        },
      });

      const db: MinimalIDBDatabase = {
        objectStoreNames: {
          contains(storeName: string) {
            return dbStores.has(storeName);
          },
        },
        createObjectStore(storeName: string) {
          if (!dbStores.has(storeName)) {
            dbStores.set(storeName, new Map());
          }
          return maakStoreWrapper(dbStores.get(storeName)!);
        },
        transaction(storeNames: string | string[]) {
          const eersteNaam = Array.isArray(storeNames) ? storeNames[0] : storeNames;
          if (!dbStores.has(eersteNaam)) {
            dbStores.set(eersteNaam, new Map());
          }
          const storeMap = dbStores.get(eersteNaam)!;
          const tx: MinimalIDBTransaction = {
            objectStore() {
              return maakStoreWrapper(storeMap);
            },
            oncomplete: null,
            onerror: null,
          };
          queueMicrotask(() => {
            tx.oncomplete?.({ target: tx });
          });
          return tx;
        },
        close() {
          // No-op voor in-memory database
        },
      };

      const openReq: MinimalIDBOpenDBRequest = {
        result: db,
        error: null,
        onupgradeneeded: null,
        onsuccess: null,
        onerror: null,
      };

      queueMicrotask(() => {
        try {
          if (isNieuw || !dbStores.has(MYBRIDGE_OBJECT_STORE)) {
            openReq.onupgradeneeded?.({ target: openReq });
          }
          openReq.onsuccess?.({ target: openReq });
        } catch (err) {
          openReq.error = err instanceof Error ? err : new Error(String(err));
          openReq.onerror?.({ target: openReq });
        }
      });

      return openReq;
    },
  };
}

function haalStandaardIndexedDBOp(): MinimalIDBFactory | null {
  try {
    const doel = typeof window !== 'undefined' ? window : globalThis;
    const idb = (doel as { indexedDB?: MinimalIDBFactory }).indexedDB;
    if (idb && typeof idb.open === 'function') {
      return idb;
    }
  } catch {
    // IndexedDB geblokkeerd door browser-privacyinstellingen
  }
  return null;
}

function haalStandaardLocalStorageOp(): Storage | null {
  try {
    const doel = typeof window !== 'undefined' ? window : globalThis;
    if ('localStorage' in doel && doel.localStorage) {
      return doel.localStorage;
    }
  } catch {
    // localStorage geblokkeerd
  }
  return null;
}

function haalStandaardNavigatorStorageOp(): NavigatorStoragePersistLike | null {
  try {
    if (typeof navigator !== 'undefined' && navigator.storage) {
      return navigator.storage;
    }
  } catch {
    // navigator.storage niet beschikbaar
  }
  return null;
}

/**
 * Browser- en platform-agnostische opslagservice.
 *
 * - Primaire opslag: standaard IndexedDB (`mybridge_user_data` / `profiel_en_systemen`).
 * - Automatische fallback naar `localStorage` (en in-memory) als IndexedDB ontbreekt.
 * - Automatische eenmalige migratie van bestaande `localStorage`-sleutels naar IndexedDB.
 * - Synchrone write-through cache zodat synchrone bellers (`getStoredPreferences`,
 *   `userBiddingSystemStore`) zonder vertraging werken.
 */
export class PersistentStorageService {
  private db: MinimalIDBDatabase | null = null;
  private localStorageRef: Storage | null = null;
  private backend: StorageBackendType = 'memory';
  private syncCache = new Map<string, string>();
  private initPromise: Promise<PersistentStorageInitResultaat> | null = null;
  private laatsteInitResultaat: PersistentStorageInitResultaat | null = null;
  private readonly standaardOpties?: PersistentStorageInitOpties;

  constructor(standaardOpties?: PersistentStorageInitOpties) {
    this.standaardOpties = standaardOpties;
  }

  public async initialiseer(
    opties?: PersistentStorageInitOpties
  ): Promise<PersistentStorageInitResultaat> {
    const samengevoegd: PersistentStorageInitOpties | undefined =
      this.standaardOpties || opties
        ? { ...this.standaardOpties, ...opties }
        : undefined;
    if (this.initPromise && !samengevoegd?.forceerHerinitialisatie) {
      return this.initPromise;
    }

    this.initPromise = this.voerInitialisatieUit(samengevoegd);
    return this.initPromise;
  }

  private async voerInitialisatieUit(
    opties?: PersistentStorageInitOpties
  ): Promise<PersistentStorageInitResultaat> {
    if (opties?.forceerHerinitialisatie && this.db) {
      try {
        this.db.close();
      } catch {
        // Negeer sluitfouten
      }
      this.db = null;
      this.syncCache.clear();
    }

    const idbFactory =
      opties && 'indexedDB' in opties
        ? (opties.indexedDB as MinimalIDBFactory | null)
        : haalStandaardIndexedDBOp();

    this.localStorageRef =
      opties && 'localStorage' in opties
        ? (opties.localStorage ?? null)
        : haalStandaardLocalStorageOp();

    const navStorage =
      opties && 'navigatorStorage' in opties
        ? (opties.navigatorStorage ?? null)
        : haalStandaardNavigatorStorageOp();

    let persistentieToegekend = false;
    if (navStorage && typeof navStorage.persist === 'function') {
      try {
        persistentieToegekend = Boolean(await navStorage.persist());
      } catch {
        persistentieToegekend = false;
      }
    }

    const gemigreerdeSleutels: string[] = [];

    if (idbFactory) {
      try {
        this.db = await this.openIndexedDB(idbFactory);
        this.backend = 'indexeddb';
      } catch {
        this.db = null;
      }
    }

    if (!this.db) {
      this.backend = this.localStorageRef ? 'localstorage' : 'memory';
    }

    // Hydrateer de synchrone cache vanuit IndexedDB (indien beschikbaar)
    if (this.backend === 'indexeddb' && this.db) {
      for (const sleutel of BEKENDE_OPSLAG_SLEUTELS) {
        const waarde = await this.leesUitIndexedDB<unknown>(sleutel);
        if (waarde !== undefined) {
          this.syncCache.set(sleutel, JSON.stringify(waarde));
        }
      }

      // Eenmalige migratie van bestaande localStorage-sleutels naar IndexedDB
      const alGemigreerd = await this.leesUitIndexedDB<boolean>(MIGRATIE_VLAG_SLEUTEL);
      if (this.localStorageRef) {
        for (const sleutel of BEKENDE_OPSLAG_SLEUTELS) {
          const bestaandeInIdb = await this.leesUitIndexedDB<unknown>(sleutel);
          const rawLocal = this.leesRawUitLocalStorage(sleutel);
          if (rawLocal !== null && (bestaandeInIdb === undefined || !alGemigreerd)) {
            const geparseerd = this.parseerVeilig(rawLocal);
            if (geparseerd !== undefined && bestaandeInIdb === undefined) {
              await this.schrijfNaarIndexedDB(sleutel, geparseerd);
              this.syncCache.set(sleutel, JSON.stringify(geparseerd));
              gemigreerdeSleutels.push(sleutel);
            }
          }
        }
      }
      if (!alGemigreerd && gemigreerdeSleutels.length > 0) {
        await this.schrijfNaarIndexedDB(MIGRATIE_VLAG_SLEUTEL, true);
      }
    } else if (this.localStorageRef) {
      for (const sleutel of BEKENDE_OPSLAG_SLEUTELS) {
        const rawLocal = this.leesRawUitLocalStorage(sleutel);
        if (rawLocal !== null) {
          this.syncCache.set(sleutel, rawLocal);
        }
      }
    }

    this.laatsteInitResultaat = {
      backend: this.backend,
      persistentieToegekend,
      gemigreerdeSleutels,
    };
    return this.laatsteInitResultaat;
  }

  public haalBackendTypeOp(): StorageBackendType {
    return this.backend;
  }

  public isGeinitialiseerd(): boolean {
    return this.laatsteInitResultaat !== null;
  }

  /**
   * Synchrone leesactie vanuit de write-through cache (met fallback naar localStorage).
   */
  public leesItemSynchroon<T>(sleutel: string): T | undefined {
    const gecachet = this.syncCache.get(sleutel);
    if (gecachet !== undefined) {
      return this.parseerVeilig<T>(gecachet);
    }
    const rawLocal = this.leesRawUitLocalStorage(sleutel);
    if (rawLocal !== null) {
      this.syncCache.set(sleutel, rawLocal);
      return this.parseerVeilig<T>(rawLocal);
    }
    return undefined;
  }

  /**
   * Synchrone schrijfactie naar de write-through cache en localStorage-spiegel,
   * gevolgd door een asynchrone doorzetting naar IndexedDB.
   */
  public schrijfItemSynchroon<T>(sleutel: string, waarde: T): void {
    const json = JSON.stringify(waarde);
    this.syncCache.set(sleutel, json);
    this.schrijfRawNaarLocalStorage(sleutel, json);
    if (this.backend === 'indexeddb' && this.db) {
      void this.schrijfNaarIndexedDB(sleutel, waarde).catch(() => {
        // Fallback op localStorage/syncCache blijft behouden
      });
    }
  }

  /**
   * Asynchrone leesactie die rechtstreeks uit IndexedDB leest (of terugvalt op localStorage/memory).
   */
  public async leesItem<T>(sleutel: string): Promise<T | undefined> {
    if (this.backend === 'indexeddb' && this.db) {
      try {
        const idbWaarde = await this.leesUitIndexedDB<T>(sleutel);
        if (idbWaarde !== undefined) {
          this.syncCache.set(sleutel, JSON.stringify(idbWaarde));
          return idbWaarde;
        }
      } catch {
        // Val terug op localStorage / syncCache
      }
    }

    const rawLocal = this.leesRawUitLocalStorage(sleutel);
    if (rawLocal !== null) {
      this.syncCache.set(sleutel, rawLocal);
      return this.parseerVeilig<T>(rawLocal);
    }

    const gecachet = this.syncCache.get(sleutel);
    if (gecachet !== undefined) {
      return this.parseerVeilig<T>(gecachet);
    }

    return undefined;
  }

  /**
   * Asynchrone schrijfactie naar IndexedDB (en synchrone cache + localStorage fallback).
   */
  public async schrijfItem<T>(sleutel: string, waarde: T): Promise<void> {
    const json = JSON.stringify(waarde);
    this.syncCache.set(sleutel, json);
    this.schrijfRawNaarLocalStorage(sleutel, json);

    if (this.backend === 'indexeddb' && this.db) {
      await this.schrijfNaarIndexedDB(sleutel, waarde);
    }
  }

  public async verwijderItem(sleutel: string): Promise<void> {
    this.syncCache.delete(sleutel);
    try {
      const opslag = this.localStorageRef ?? haalStandaardLocalStorageOp();
      opslag?.removeItem(sleutel);
    } catch {
      // Negeer fouten
    }

    if (this.backend === 'indexeddb' && this.db) {
      await this.verwijderUitIndexedDB(sleutel);
    }
  }

  private openIndexedDB(idbFactory: MinimalIDBFactory): Promise<MinimalIDBDatabase> {
    return new Promise((resolve, reject) => {
      let req: MinimalIDBOpenDBRequest;
      try {
        req = idbFactory.open(MYBRIDGE_DB_NAME, MYBRIDGE_DB_VERSION);
      } catch (err) {
        reject(err instanceof Error ? err : new Error(String(err)));
        return;
      }

      req.onupgradeneeded = () => {
        try {
          const db = req.result;
          if (!db.objectStoreNames.contains(MYBRIDGE_OBJECT_STORE)) {
            db.createObjectStore(MYBRIDGE_OBJECT_STORE);
          }
        } catch (err) {
          reject(err instanceof Error ? err : new Error(String(err)));
        }
      };

      req.onsuccess = () => {
        resolve(req.result);
      };

      req.onerror = () => {
        reject(req.error ?? new Error('Kon IndexedDB niet openen.'));
      };
    });
  }

  private leesUitIndexedDB<T>(sleutel: string): Promise<T | undefined> {
    return new Promise((resolve, reject) => {
      if (!this.db) {
        resolve(undefined);
        return;
      }
      try {
        const tx = this.db.transaction(MYBRIDGE_OBJECT_STORE, 'readonly');
        const store = tx.objectStore(MYBRIDGE_OBJECT_STORE);
        const req = store.get(sleutel);
        req.onsuccess = () => {
          resolve(req.result as T | undefined);
        };
        req.onerror = () => {
          reject(req.error ?? new Error(`Fout bij lezen van sleutel "${sleutel}" uit IndexedDB.`));
        };
      } catch (err) {
        reject(err instanceof Error ? err : new Error(String(err)));
      }
    });
  }

  private schrijfNaarIndexedDB<T>(sleutel: string, waarde: T): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!this.db) {
        resolve();
        return;
      }
      try {
        const tx = this.db.transaction(MYBRIDGE_OBJECT_STORE, 'readwrite');
        const store = tx.objectStore(MYBRIDGE_OBJECT_STORE);
        const req = store.put(waarde, sleutel);
        req.onsuccess = () => {
          resolve();
        };
        req.onerror = () => {
          reject(
            req.error ?? new Error(`Fout bij schrijven van sleutel "${sleutel}" naar IndexedDB.`)
          );
        };
      } catch (err) {
        reject(err instanceof Error ? err : new Error(String(err)));
      }
    });
  }

  private verwijderUitIndexedDB(sleutel: string): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!this.db) {
        resolve();
        return;
      }
      try {
        const tx = this.db.transaction(MYBRIDGE_OBJECT_STORE, 'readwrite');
        const store = tx.objectStore(MYBRIDGE_OBJECT_STORE);
        const req = store.delete(sleutel);
        req.onsuccess = () => {
          resolve();
        };
        req.onerror = () => {
          reject(
            req.error ?? new Error(`Fout bij verwijderen van sleutel "${sleutel}" uit IndexedDB.`)
          );
        };
      } catch (err) {
        reject(err instanceof Error ? err : new Error(String(err)));
      }
    });
  }

  private leesRawUitLocalStorage(sleutel: string): string | null {
    try {
      const opslag = this.localStorageRef ?? haalStandaardLocalStorageOp();
      if (!opslag) return null;
      return opslag.getItem(sleutel);
    } catch {
      return null;
    }
  }

  private schrijfRawNaarLocalStorage(sleutel: string, jsonWaarde: string): void {
    try {
      const opslag = this.localStorageRef ?? haalStandaardLocalStorageOp();
      opslag?.setItem(sleutel, jsonWaarde);
    } catch {
      // Negeer QuotaExceededError op localStorage — IndexedDB en syncCache zijn leidend
    }
  }

  private parseerVeilig<T>(raw: string): T | undefined {
    try {
      return JSON.parse(raw) as T;
    } catch {
      return undefined;
    }
  }
}

export const persistentStorage = new PersistentStorageService();
