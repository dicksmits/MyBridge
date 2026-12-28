import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_TABLES_WORKER_URL,
  WORKER_URL_STORAGE_KEY,
  getWorkerBaseUrl,
  getWorkerWsUrl,
  setWorkerUrlOverride,
} from '../src/config/network';

function installMemoryWindow(search = '') {
  const store = new Map<string, string>();
  const mockLocalStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, String(value));
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
  };
  vi.stubGlobal('window', {
    location: { search },
    localStorage: mockLocalStorage,
  });
  vi.stubGlobal('localStorage', mockLocalStorage);
  return { store, mockLocalStorage };
}

describe('Sessie 440 — Centrale Worker-URL configuratie (src/config/network.ts)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('1. definieert DEFAULT_TABLES_WORKER_URL en exacte sleutelnaam voor localStorage', () => {
    expect(DEFAULT_TABLES_WORKER_URL).toBe('https://tables.my-bridge.workers.dev');
    expect(WORKER_URL_STORAGE_KEY).toBe('mybridge_tables_worker_url');
  });

  it('2. past de vaste voorrangsorde toe: ?worker= -> localStorage -> VITE_TABLES_WORKER_URL -> default', () => {
    // 4. Default zonder query, storage en env
    installMemoryWindow('');
    vi.stubEnv('VITE_TABLES_WORKER_URL', '');
    expect(getWorkerBaseUrl()).toBe('https://tables.my-bridge.workers.dev');

    // 3. Env wint van default (stript trailing slash)
    vi.stubEnv('VITE_TABLES_WORKER_URL', 'https://env.example.workers.dev///');
    expect(getWorkerBaseUrl()).toBe('https://env.example.workers.dev');

    // 2. localStorage override wint van env
    setWorkerUrlOverride('https://override.example.workers.dev/');
    expect(getWorkerBaseUrl()).toBe('https://override.example.workers.dev');

    // 1. ?worker= query-parameter wint van localStorage en env (stript trailing slash)
    const winWithQuery = installMemoryWindow('?debug=1&worker=https%3A%2F%2Fquery.example.workers.dev%2F');
    winWithQuery.store.set(WORKER_URL_STORAGE_KEY, 'https://override.example.workers.dev');
    expect(getWorkerBaseUrl()).toBe('https://query.example.workers.dev');

    // Override wissen valt terug op env
    installMemoryWindow('');
    setWorkerUrlOverride('https://override.example.workers.dev');
    setWorkerUrlOverride(null);
    expect(getWorkerBaseUrl()).toBe('https://env.example.workers.dev');
  });

  it('3. negeert ongeldige URL-waarden en ondersteunt http:// en https:// zonder credentials', () => {
    installMemoryWindow('?worker=javascript%3Aalert(1)');
    vi.stubEnv('VITE_TABLES_WORKER_URL', '');
    expect(getWorkerBaseUrl()).toBe(DEFAULT_TABLES_WORKER_URL);

    setWorkerUrlOverride('https://user:pass@tables.example.workers.dev');
    expect(getWorkerBaseUrl()).toBe(DEFAULT_TABLES_WORKER_URL);

    setWorkerUrlOverride('http://localhost:8787/');
    expect(getWorkerBaseUrl()).toBe('http://localhost:8787');

    setWorkerUrlOverride('   ');
    expect(getWorkerBaseUrl()).toBe(DEFAULT_TABLES_WORKER_URL);
  });

  it('4. zet https:// om naar wss:// en http:// naar ws:// in getWorkerWsUrl', () => {
    installMemoryWindow('');
    vi.stubEnv('VITE_TABLES_WORKER_URL', '');
    expect(getWorkerWsUrl('/tables/abc/ws')).toBe(
      'wss://tables.my-bridge.workers.dev/tables/abc/ws'
    );
    expect(getWorkerWsUrl('tables/abc/ws')).toBe(
      'wss://tables.my-bridge.workers.dev/tables/abc/ws'
    );

    setWorkerUrlOverride('http://localhost:8787/');
    expect(getWorkerWsUrl('/tables/demo/ws')).toBe('ws://localhost:8787/tables/demo/ws');
    expect(getWorkerWsUrl('')).toBe('ws://localhost:8787');
  });

  it('5. centraliseert VITE_TABLES_WORKER_URL uitsluitend in src/config/network.ts', () => {
    const networkSrc = readFileSync('src/config/network.ts', 'utf8');
    const clientSrc = readFileSync('src/network/casualTableClient.ts', 'utf8');

    expect(networkSrc).toContain('import.meta.env.VITE_TABLES_WORKER_URL');
    expect(clientSrc).toContain('getWorkerBaseUrl');
    expect(clientSrc).not.toContain('import.meta.env.VITE_TABLES_WORKER_URL');
  });
});
