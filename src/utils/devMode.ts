import { useState, useEffect, useCallback } from 'react';

export const DEV_BIDDING_TRACE_STORAGE_KEY = 'mybridge_dev_bidding_trace_enabled';

const listeners = new Set<() => void>();
let memoryDevBiddingTraceEnabled = false;

function resolveDefaultStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis) {
      const storage = (globalThis as { localStorage?: Storage }).localStorage;
      if (storage && typeof storage.getItem === 'function') {
        return storage;
      }
    }
  } catch {
    return null;
  }
  return null;
}

function resolveDefaultLocationSearch(): string {
  try {
    if (typeof window !== 'undefined' && window.location) {
      return window.location.search ?? '';
    }
  } catch {
    return '';
  }
  return '';
}

function notifyListeners(): void {
  for (const listener of listeners) {
    try {
      listener();
    } catch {
      // Negeer UI-listener fouten
    }
  }
}

/**
 * Leest optionele URL-query override (`?dev=1` / `?dev=true` of `?dev=0` / `?dev=false`).
 */
export function resolveDevBiddingTraceFromLocation(
  locationSearch: string = resolveDefaultLocationSearch()
): boolean | null {
  if (!locationSearch) return null;
  try {
    const query = locationSearch.startsWith('?') ? locationSearch.slice(1) : locationSearch;
    const params = new URLSearchParams(query);
    const devParam = params.get('dev');
    if (devParam === '1' || devParam === 'true') return true;
    if (devParam === '0' || devParam === 'false') return false;
  } catch {
    return null;
  }
  return null;
}

/**
 * Controleert of Developer BiddingTrace-modus actief is (standaard `false`).
 * Volgorde: expliciete URL-parameter (`?dev=1` / `?dev=0`) -> `localStorage` -> in-memory fallback -> `false`.
 */
export function isDevBiddingTraceEnabled(
  storage: Storage | null = resolveDefaultStorage(),
  locationSearch: string = resolveDefaultLocationSearch()
): boolean {
  const fromUrl = resolveDevBiddingTraceFromLocation(locationSearch);
  if (fromUrl !== null) {
    return fromUrl;
  }

  if (!storage) return memoryDevBiddingTraceEnabled;
  try {
    const raw = storage.getItem(DEV_BIDDING_TRACE_STORAGE_KEY);
    if (raw === 'true') return true;
    if (raw === 'false') return false;
    return false;
  } catch {
    return memoryDevBiddingTraceEnabled;
  }
}

/**
 * Stelt de persistente `devBiddingTraceEnabled` vlag in en informeert actieve UI-abonnees.
 */
export function setDevBiddingTraceEnabled(
  enabled: boolean,
  storage: Storage | null = resolveDefaultStorage()
): boolean {
  memoryDevBiddingTraceEnabled = enabled;
  if (storage) {
    try {
      storage.setItem(DEV_BIDDING_TRACE_STORAGE_KEY, enabled ? 'true' : 'false');
    } catch {
      // Negeer opslagfouten in private mode
    }
  }
  notifyListeners();
  return enabled;
}

/**
 * Schakelt Developer BiddingTrace-modus om tussen aan/uit en geeft de nieuwe status terug.
 */
export function toggleDevBiddingTraceEnabled(
  storage: Storage | null = resolveDefaultStorage()
): boolean {
  const nieuw = !isDevBiddingTraceEnabled(storage, '');
  return setDevBiddingTraceEnabled(nieuw, storage);
}

/**
 * Abonneert op wijzigingen in de developer trace-instelling.
 */
export function subscribeDevMode(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * React-hook voor reactieve lezing en wijziging van `devBiddingTraceEnabled`.
 */
export function useDevBiddingTraceEnabled(): [boolean, (enabled: boolean) => void] {
  const [enabled, setEnabledState] = useState<boolean>(() => isDevBiddingTraceEnabled());

  useEffect(() => {
    setEnabledState(isDevBiddingTraceEnabled());
    const unsub = subscribeDevMode(() => {
      setEnabledState(isDevBiddingTraceEnabled());
    });
    const handleStorage = (e: StorageEvent) => {
      if (e.key === null || e.key === DEV_BIDDING_TRACE_STORAGE_KEY) {
        setEnabledState(isDevBiddingTraceEnabled());
      }
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', handleStorage);
    }
    return () => {
      unsub();
      if (typeof window !== 'undefined') {
        window.removeEventListener('storage', handleStorage);
      }
    };
  }, []);

  const update = useCallback((next: boolean) => {
    setDevBiddingTraceEnabled(next);
  }, []);

  return [enabled, update];
}
