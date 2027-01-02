/**
 * Centrale Worker-URL configuratie voor MyBridge-tables (Sessie 440).
 *
 * Eén bron van waarheid voor lokaal ontwikkelen (.env.local),
 * GitHub Pages (zonder .env.local) en forks via query-parameter of localStorage.
 */

export const DEFAULT_TABLES_WORKER_URL = 'https://tables.my-bridge.workers.dev';
export const WORKER_URL_STORAGE_KEY = 'mybridge_tables_worker_url';

function normalizeWorkerUrl(raw: unknown): string {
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

function getSafeStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
    if (typeof localStorage !== 'undefined') {
      return localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function readWorkerUrlFromQuery(): string {
  try {
    if (typeof window === 'undefined' || !window.location?.search) {
      return '';
    }
    const params = new URLSearchParams(window.location.search);
    return normalizeWorkerUrl(params.get('worker'));
  } catch {
    return '';
  }
}

function readWorkerUrlFromStorage(): string {
  const storage = getSafeStorage();
  if (!storage) return '';
  try {
    return normalizeWorkerUrl(storage.getItem(WORKER_URL_STORAGE_KEY));
  } catch {
    return '';
  }
}

/**
 * Bepaalt de basis-URL (http/https, zonder trailing slash) van de MyBridge-tables Worker
 * met vaste voorrangsorde:
 * 1. Query-parameter `?worker=...`
 * 2. localStorage override (`mybridge_tables_worker_url`)
 * 3. `import.meta.env.VITE_TABLES_WORKER_URL`
 * 4. `DEFAULT_TABLES_WORKER_URL`
 */
export function getWorkerBaseUrl(): string {
  const queryUrl = readWorkerUrlFromQuery();
  if (queryUrl) {
    return queryUrl;
  }

  const storedUrl = readWorkerUrlFromStorage();
  if (storedUrl) {
    return storedUrl;
  }

  const envUrl = normalizeWorkerUrl(import.meta.env.VITE_TABLES_WORKER_URL);
  if (envUrl) {
    return envUrl;
  }

  return DEFAULT_TABLES_WORKER_URL;
}

/**
 * Zet de geconfigureerde Worker-basis-URL om naar `wss://` (of `ws://`)
 * en koppelt het opgegeven pad eraan.
 */
export function getWorkerWsUrl(path: string): string {
  const wsBase = getWorkerBaseUrl()
    .replace(/^https:\/\//i, 'wss://')
    .replace(/^http:\/\//i, 'ws://')
    .replace(/\/+$/, '');
  const trimmedPath = path.trim();
  if (!trimmedPath) {
    return wsBase;
  }
  const normalizedPath = trimmedPath.startsWith('/') ? trimmedPath : `/${trimmedPath}`;
  return `${wsBase}${normalizedPath}`;
}

/**
 * Slaat een handmatige Worker-URL override op in localStorage (`mybridge_tables_worker_url`),
 * of wist die bij `null` of een ongeldige/lege waarde.
 */
export function setWorkerUrlOverride(url: string | null): void {
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    if (url === null) {
      storage.removeItem(WORKER_URL_STORAGE_KEY);
      return;
    }
    const normalized = normalizeWorkerUrl(url);
    if (!normalized) {
      storage.removeItem(WORKER_URL_STORAGE_KEY);
      return;
    }
    storage.setItem(WORKER_URL_STORAGE_KEY, normalized);
  } catch {
    // Negeer storage-fouten in beperkte omgevingen.
  }
}

/**
 * Build-time debug flag voor netwerktraces, tableId-dumps en het debugpaneel (Sessie 441).
 * Alleen actief in Vite DEV of wanneer tijdens de build `VITE_DEBUG_PANEL === "true"` is gezet.
 * Bewust géén runtime-toggle, localStorage-schakelaar of query-param bypass in productie.
 */
export function isNetworkDebugEnabled(): boolean {
  return import.meta.env.DEV === true || import.meta.env.VITE_DEBUG_PANEL === 'true';
}

