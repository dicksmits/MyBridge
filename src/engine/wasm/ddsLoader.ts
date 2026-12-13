/**
 * Officiële WebAssembly (WASM) loader & Web Worker coördinator voor de
 * single-threaded Bo Haglund Double Dummy Solver (DDS).
 * Bron: dds-bridge/dds (C++ WebAssembly build, geconfigureerd voor single-threaded geheugen).
 *
 * Vereist géén `SharedArrayBuffer`, géén `Atomics` en géén `window.crossOriginIsolated`,
 * zodat DDS werkt op iPadOS Safari (ook via http://<ip>:8080 en PWA), Android Firefox/Chrome
 * en Desktop browsers.
 */

import { Kleur } from '../../types/cards';
import type { DoubleDummyResultaat } from '../../types/double-dummy';
import type { DdsWorkerRequest, DdsWorkerResponse } from './ddsWorker';

export interface DdsWasmModule {
  _malloc: (size: number) => number;
  _free: (ptr: number) => void;
  getValue: (ptr: number, type: string) => number;
  ccall: (
    ident: string,
    returnType: string | null,
    argTypes: string[],
    args: unknown[]
  ) => number;
}

type CreateDdsModuleFn = (args?: {
  wasmBinary?: ArrayBuffer | Uint8Array;
  locateFile?: (path: string, scriptDirectory: string) => string;
}) => Promise<DdsWasmModule>;

let ddsModuleInstance: DdsWasmModule | null = null;
let ddsModuleInitPromise: Promise<DdsWasmModule | null> | null = null;
let wasmEnabled = true;

/**
 * In-memory PBN-cache voor berekende 20-cellen DDS-matrices.
 * Sleutel: genormaliseerde canonieke PBN-dealstring ("N:s.h.d.c s.h.d.c s.h.d.c s.h.d.c").
 */
const ddsMatrixPbnCache = new Map<string, DoubleDummyResultaat>();
const inFlightPbnPromises = new Map<
  string,
  Promise<{
    matrix: DoubleDummyResultaat | null;
    bron: 'cache' | 'wasm-worker' | 'wasm-direct' | null;
  }>
>();

export function normalizeCanonicalPbn(pbn: string): string {
  return pbn.trim().replace(/\s+/g, ' ');
}

function cloneDdsMatrix(matrix: DoubleDummyResultaat): DoubleDummyResultaat {
  return {
    slagen: {
      north: { ...matrix.slagen.north },
      east: { ...matrix.slagen.east },
      south: { ...matrix.slagen.south },
      west: { ...matrix.slagen.west },
    },
  };
}

export function getCachedDdsMatrix(pbn: string): DoubleDummyResultaat | undefined {
  const key = normalizeCanonicalPbn(pbn);
  const hit = ddsMatrixPbnCache.get(key);
  return hit ? cloneDdsMatrix(hit) : undefined;
}

export function setCachedDdsMatrix(
  pbn: string,
  matrix: DoubleDummyResultaat
): void {
  const key = normalizeCanonicalPbn(pbn);
  ddsMatrixPbnCache.set(key, cloneDdsMatrix(matrix));
}

export function clearDdsMatrixCache(): void {
  ddsMatrixPbnCache.clear();
  inFlightPbnPromises.clear();
}

export function getDdsMatrixCacheSize(): number {
  return ddsMatrixPbnCache.size;
}

/**
 * Schakelt WASM DDS in of uit (handig voor testen van fallback-paden).
 */
export function setWasmEnabled(enabled: boolean): void {
  wasmEnabled = enabled;
}

/**
 * Geeft aan of WASM DDS is ingeschakeld.
 */
export function isWasmEnabled(): boolean {
  return wasmEnabled;
}

/**
 * Zorgt ervoor dat de WASM memory-import descriptor in de binaire header op
 * single-threaded / non-shared (`0x01`: maximum aanwezig, géén shared flag `0x02`) staat.
 * Hierdoor accepteert elke browser `new WebAssembly.Memory({ ..., shared: false })`
 * zonder `SharedArrayBuffer` of `crossOriginIsolated`.
 */
export function ensureSingleThreadedWasmBinary(
  binary: Uint8Array
): Uint8Array {
  // Zoek naar "\x03env\x06memory\x02" in de WASM import-sectie (eerste 2048 bytes)
  const pattern = [
    0x03, 0x65, 0x6e, 0x76, 0x06, 0x6d, 0x65, 0x6d, 0x6f, 0x72, 0x79, 0x02,
  ];
  const searchLimit = Math.min(binary.length - pattern.length - 1, 2048);
  for (let i = 0; i <= searchLimit; i++) {
    let match = true;
    for (let j = 0; j < pattern.length; j++) {
      if (binary[i + j] !== pattern[j]) {
        match = false;
        break;
      }
    }
    if (match) {
      const flagIdx = i + pattern.length;
      if (binary[flagIdx] === 0x03) {
        const copy = new Uint8Array(binary.length);
        copy.set(binary);
        copy[flagIdx] = 0x01;
        return copy;
      }
      return binary;
    }
  }
  return binary;
}

/**
 * Controleert of de huidige runtime-omgeving de single-threaded WebAssembly DDS module ondersteunt.
 *
 * Sinds Sessie 234 draait de Bo Haglund WASM-module volledig single-threaded (`shared: false`)
 * in een standaard Web Worker, waardoor `window.crossOriginIsolated === true` en
 * `SharedArrayBuffer` NIET langer vereist zijn. Alleen standaard `WebAssembly` ondersteuning is nodig.
 *
 * In Node.js / Vitest wordt standaard `false` geretourneerd (tenzij `options.ignoreNodeCheck === true`),
 * zodat synchrone unit-tests deterministisch de TypeScript-solver gebruiken.
 */
export function isDdsEnvironmentSupported(options?: {
  ignoreNodeCheck?: boolean;
}): boolean {
  if (!options?.ignoreNodeCheck) {
    const isBrowserOrWorker =
      typeof window !== 'undefined' ||
      (typeof self !== 'undefined' &&
        typeof (self as unknown as { WorkerGlobalScope?: unknown })
          .WorkerGlobalScope !== 'undefined');
    const isNode =
      typeof process !== 'undefined' && Boolean(process.versions?.node);
    if (!isBrowserOrWorker || isNode) {
      return false;
    }
  }

  try {
    if (
      typeof WebAssembly === 'undefined' ||
      typeof WebAssembly.Memory !== 'function'
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

interface NodeFsModule {
  existsSync: (filePath: string) => boolean;
  readFileSync: (filePath: string) => Uint8Array;
}

interface NodePathModule {
  resolve: (...segments: string[]) => string;
}

export function getWasmAssetUrl(
  fileName = 'dds.wasm',
  overrideBaseUrl?: string
): string {
  if (overrideBaseUrl !== undefined) {
    const base = overrideBaseUrl === '' || overrideBaseUrl === '/' ? './' : overrideBaseUrl;
    const normalized = base.endsWith('/') ? base : `${base}/`;
    return `${normalized}wasm/${fileName}`;
  }

  // Binnen een gebundelde Web Worker in `dist/assets/ddsWorker-*.js` ligt de WASM-map een niveau hoger (`../wasm/`).
  if (
    typeof window === 'undefined' &&
    typeof self !== 'undefined' &&
    typeof self.location?.href === 'string'
  ) {
    const workerHref = self.location.href;
    if (workerHref.includes('/assets/')) {
      try {
        return new URL(`../wasm/${fileName}`, workerHref).href;
      } catch {
        return `../wasm/${fileName}`;
      }
    }
  }

  const metaEnv =
    typeof import.meta !== 'undefined'
      ? (import.meta as { env?: { BASE_URL?: string } }).env
      : undefined;
  const rawBase = metaEnv?.BASE_URL;
  const baseUrl = !rawBase || rawBase === '/' ? './' : rawBase;
  const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  return `${normalizedBase}wasm/${fileName}`;
}

/**
 * Laadt de WASM binaire bytes op een veilige manier afhankelijk van de runtime
 * (browser/worker via fetch vanaf public/wasm/ -> dist/wasm/, of Node/Vitest via dynamische Node-import).
 */
async function loadWasmBinary(): Promise<Uint8Array | null> {
  if (
    (typeof window !== 'undefined' || typeof self !== 'undefined') &&
    typeof fetch === 'function' &&
    !(typeof process !== 'undefined' && process.versions?.node)
  ) {
    try {
      const response = await fetch(getWasmAssetUrl('dds.wasm'));
      if (response.ok) {
        const buffer = await response.arrayBuffer();
        return ensureSingleThreadedWasmBinary(new Uint8Array(buffer));
      }
    } catch {
      // Netwerk of CORS fout
    }
  }

  if (typeof process !== 'undefined' && process.versions?.node) {
    try {
      const fsSpecifier = ['node', 'fs'].join(':');
      const pathSpecifier = ['node', 'path'].join(':');
      const fs = (await import(
        /* @vite-ignore */ fsSpecifier
      )) as unknown as NodeFsModule;
      const path = (await import(
        /* @vite-ignore */ pathSpecifier
      )) as unknown as NodePathModule;
      const publicPath = path.resolve(process.cwd(), 'public/wasm/dds.wasm');
      if (fs.existsSync(publicPath)) {
        const buf = fs.readFileSync(publicPath);
        const bytes = new Uint8Array(
          buf.buffer,
          buf.byteOffset,
          buf.byteLength
        );
        return ensureSingleThreadedWasmBinary(bytes);
      }
    } catch {
      // fs import of leesfout
    }
  }

  return null;
}

/**
 * Laadt en instantieert de single-threaded Bo Haglund DDS WebAssembly-module
 * zonder `SharedArrayBuffer` of `crossOriginIsolated`.
 */
export async function loadSingleThreadedDdsWasmModule(options?: {
  ignoreNodeCheck?: boolean;
}): Promise<DdsWasmModule | null> {
  if (!wasmEnabled) {
    return null;
  }

  if (!isDdsEnvironmentSupported(options)) {
    return null;
  }

  if (ddsModuleInstance) {
    return ddsModuleInstance;
  }

  if (ddsModuleInitPromise) {
    return ddsModuleInitPromise;
  }

  ddsModuleInitPromise = (async () => {
    try {
      if (typeof WebAssembly === 'undefined') {
        return null;
      }

      const wasmBinary = await loadWasmBinary();
      if (!wasmBinary) {
        return null;
      }

      const moduleImport = (await import('./dds_web_wasm.js')) as {
        default?: unknown;
        createDdsModule?: unknown;
      };
      const candidate = moduleImport.default ?? moduleImport.createDdsModule;
      if (typeof candidate !== 'function') {
        return null;
      }
      const createModule = candidate as CreateDdsModuleFn;

      const instance = await createModule({
        wasmBinary,
      });
      if (instance && typeof instance.ccall === 'function') {
        ddsModuleInstance = instance;
        return instance;
      }
      return null;
    } catch {
      return null;
    } finally {
      ddsModuleInitPromise = null;
    }
  })();

  return ddsModuleInitPromise;
}

/**
 * Asynchrone loader voor de officiële DDS WebAssembly module.
 * Faalt nooit met een onbehandelde fout; retourneert null als WASM niet geladen kan worden.
 */
export async function loadDdsWasmModule(options?: {
  ignoreNodeCheck?: boolean;
}): Promise<DdsWasmModule | null> {
  if (!wasmEnabled) {
    console.warn(
      '[DDS Loader] WebAssembly module is uitgeschakeld via instellingen. Schakelt over op TypeScript-fallback.'
    );
    return null;
  }

  if (!isDdsEnvironmentSupported(options)) {
    console.warn(
      '[DDS Loader] WASM niet ondersteund in deze omgeving (of actieve testomgeving). Schakelt over op TypeScript-fallback.'
    );
    return null;
  }

  const mod = await loadSingleThreadedDdsWasmModule(options);
  if (!mod) {
    console.warn(
      '[DDS Loader] WebAssembly module kon niet worden geladen; activering van TypeScript-fallback.'
    );
  }
  return mod;
}

/**
 * Controleert of de WASM DDS solver gereed en beschikbaar is in de huidige omgeving.
 */
export async function isWasmAvailable(options?: {
  ignoreNodeCheck?: boolean;
}): Promise<boolean> {
  if (!wasmEnabled) {
    return false;
  }
  const mod = await loadDdsWasmModule(options);
  return mod !== null;
}

// Singleton standaard Web Worker beheer voor niet-blokkerende UI-berekeningen
let activeWorker: Worker | null = null;
let workerFailed = false;
let nextRequestId = 1;
const pendingWorkerRequests = new Map<
  number,
  {
    resolve: (matrix: DoubleDummyResultaat | null) => void;
  }
>();

function getOrCreateDdsWorker(): Worker | null {
  if (workerFailed) return null;
  if (activeWorker) return activeWorker;
  if (
    typeof window === 'undefined' ||
    typeof Worker === 'undefined' ||
    (typeof process !== 'undefined' && Boolean(process.versions?.node))
  ) {
    return null;
  }

  try {
    const worker = new Worker(new URL('./ddsWorker.ts', import.meta.url), {
      type: 'module',
    });
    worker.onmessage = (event: MessageEvent<DdsWorkerResponse>) => {
      const resp = event.data;
      if (!resp || typeof resp.id !== 'number') return;
      const pending = pendingWorkerRequests.get(resp.id);
      if (pending) {
        pendingWorkerRequests.delete(resp.id);
        pending.resolve(resp.ok && resp.matrix ? resp.matrix : null);
      }
    };
    worker.onerror = () => {
      workerFailed = true;
      for (const [, pending] of pendingWorkerRequests) {
        pending.resolve(null);
      }
      pendingWorkerRequests.clear();
      activeWorker = null;
    };
    activeWorker = worker;
    return worker;
  } catch {
    workerFailed = true;
    return null;
  }
}

/**
 * Geeft de reeds geladen WASM DDS-module synchroon terug (null indien uitgeschakeld of nog niet geladen).
 */
export function getLoadedDdsWasmModuleSync(): DdsWasmModule | null {
  if (!wasmEnabled) {
    return null;
  }
  return ddsModuleInstance;
}

/**
 * Laadt de single-threaded WASM DDS-module vooraf (zonder waarschuwing te loggen in Node tenzij expliciet).
 */
export async function preloadDdsWasmModule(options?: {
  ignoreNodeCheck?: boolean;
}): Promise<DdsWasmModule | null> {
  if (!wasmEnabled) {
    return null;
  }
  return loadSingleThreadedDdsWasmModule(options);
}

/**
 * Berekent een 20-cellen DDS-matrix asynchroon met PBN-caching:
 * 1. Controleert de in-memory PBN-cache (0 ms bij hit).
 * 2. Stuurt in de browser een verzoek naar de standaard Web Worker (`ddsWorker.ts`).
 * 3. Valt bij ontbreken van Worker (of in Node met `allowNodeWasm: true`) terug op directe single-threaded WASM.
 * 4. Retourneert `{ matrix: null, bron: null }` indien WASM uitgeschakeld of niet beschikbaar is,
 *    zodat de aanroeper geruisloos kan terugvallen op `berekenDoubleDummySlagen` (PLAY-002).
 */
export async function berekenViaDdsWorkerAsync(
  pbn: string,
  options?: { allowNodeWasm?: boolean }
): Promise<{
  matrix: DoubleDummyResultaat | null;
  bron: 'cache' | 'wasm-worker' | 'wasm-direct' | null;
}> {
  const normPbn = normalizeCanonicalPbn(pbn);

  const cached = getCachedDdsMatrix(normPbn);
  if (cached) {
    return { matrix: cached, bron: 'cache' };
  }

  if (!wasmEnabled) {
    return { matrix: null, bron: null };
  }

  const existingPromise = inFlightPbnPromises.get(normPbn);
  if (existingPromise) {
    return existingPromise;
  }

  const computePromise = (async (): Promise<{
    matrix: DoubleDummyResultaat | null;
    bron: 'cache' | 'wasm-worker' | 'wasm-direct' | null;
  }> => {
    try {
      // Pad 1: Standaard Web Worker in de browser
      const worker = getOrCreateDdsWorker();
      if (worker) {
        // Warm gelijktijdig de main-thread WASM-module op voor directe synchrone SolveBoard-aanroepen
        if (!ddsModuleInstance && isDdsEnvironmentSupported()) {
          void loadSingleThreadedDdsWasmModule();
        }
        const reqId = nextRequestId++;
        const workerMatrix = await new Promise<DoubleDummyResultaat | null>(
          (resolve) => {
            pendingWorkerRequests.set(reqId, { resolve });
            const msg: DdsWorkerRequest = { id: reqId, pbn: normPbn };
            worker.postMessage(msg);
          }
        );
        if (workerMatrix) {
          setCachedDdsMatrix(normPbn, workerMatrix);
          return { matrix: cloneDdsMatrix(workerMatrix), bron: 'wasm-worker' };
        }
      }

      // Pad 2: Directe single-threaded WASM (bijv. wanneer Worker niet beschikbaar is of allowNodeWasm: true)
      if (
        isDdsEnvironmentSupported({
          ignoreNodeCheck: options?.allowNodeWasm,
        })
      ) {
        const mod = await loadSingleThreadedDdsWasmModule({
          ignoreNodeCheck: options?.allowNodeWasm,
        });
        if (mod) {
          const directMatrix = berekenViaWasm(mod, normPbn);
          setCachedDdsMatrix(normPbn, directMatrix);
          return { matrix: cloneDdsMatrix(directMatrix), bron: 'wasm-direct' };
        }
      }

      return { matrix: null, bron: null };
    } catch {
      return { matrix: null, bron: null };
    } finally {
      inFlightPbnPromises.delete(normPbn);
    }
  })();

  inFlightPbnPromises.set(normPbn, computePromise);
  return computePromise;
}

export interface WasmSolvePlaysCardResult {
  suit: number; // 0=S, 1=H, 2=D, 3=C
  rank: number; // 2..14
  score: number; // exact tricks for side on lead/move
}

export interface WasmSolvePlaysResult {
  ok: boolean;
  statusCode: number;
  cards: WasmSolvePlaysCardResult[];
}

/**
 * Roept Bo Haglunds C++ WASM-functie `dds_web_solve_plays` rechtstreeks aan voor
 * willekeurige mid-play posities (R = 1..13, lopende slag = 0..3 kaarten).
 *
 * Out-buffer layout (40 x i32 = 160 bytes):
 * - int[0]: aantal opgeloste kaarten (count, 0..13)
 * - int[1 + i*3 + 0]: suit (0=S, 1=H, 2=D, 3=C)
 * - int[1 + i*3 + 1]: rank (2..14)
 * - int[1 + i*3 + 2]: score (exacte resterende slagen voor de partij van de speler aan zet)
 */
export function solvePlaysViaWasm(
  module: DdsWasmModule,
  pbn: string,
  trumpIndex: number,
  firstIndex: number,
  currentTrick: ReadonlyArray<{ suit: number; rank: number }> = []
): WasmSolvePlaysResult {
  if (currentTrick.length > 3) {
    throw new RangeError(
      `solvePlaysViaWasm: currentTrick mag maximaal 3 kaarten bevatten, ontvangen: ${currentTrick.length}`
    );
  }
  const s0 = currentTrick[0]?.suit ?? 0;
  const r0 = currentTrick[0]?.rank ?? 0;
  const s1 = currentTrick[1]?.suit ?? 0;
  const r1 = currentTrick[1]?.rank ?? 0;
  const s2 = currentTrick[2]?.suit ?? 0;
  const r2 = currentTrick[2]?.rank ?? 0;

  const outPtr = module._malloc(44 * 4);
  try {
    const rc = module.ccall(
      'dds_web_solve_plays',
      'number',
      [
        'string',
        'number',
        'number',
        'number',
        'number',
        'number',
        'number',
        'number',
        'number',
        'number',
      ],
      [pbn, trumpIndex, firstIndex, s0, r0, s1, r1, s2, r2, outPtr]
    );
    if (rc !== 1) {
      return { ok: false, statusCode: rc, cards: [] };
    }
    const count = Math.max(0, Math.min(13, module.getValue(outPtr, 'i32')));
    const cards: WasmSolvePlaysCardResult[] = [];
    for (let i = 0; i < count; i++) {
      const base = outPtr + (1 + i * 3) * 4;
      cards.push({
        suit: module.getValue(base, 'i32'),
        rank: module.getValue(base + 4, 'i32'),
        score: module.getValue(base + 8, 'i32'),
      });
    }
    return { ok: true, statusCode: rc, cards };
  } finally {
    module._free(outPtr);
  }
}

/**
 * Berekent de volledige Double Dummy slagentabel (5 speelsoorten x 4 spelers = 20 combinaties)
 * via de officiële WebAssembly C++ binary dds_web_calc_table.
 *
 * Mapt de 20 integer resultaten conform Bo Haglund DDS indeling:
 * strain 0..4: Schoppen, Harten, Ruiten, Klaveren, Sans Atout
 * hand 0..3: North, East, South, West
 */
export function berekenViaWasm(
  module: DdsWasmModule,
  pbn: string
): DoubleDummyResultaat {
  const outPtr = module._malloc(20 * 4);
  try {
    const rc = module.ccall(
      'dds_web_calc_table',
      'number',
      ['string', 'number'],
      [pbn, outPtr]
    );

    if (rc !== 1) {
      throw new Error(`DDS WASM fout met statuscode: ${rc}`);
    }

    // Lees de 20 integers uit het geheugen
    // Index = (strain * 4 + hand) * 4 bytes
    const read = (strain: number, hand: number): number => {
      return module.getValue(outPtr + (strain * 4 + hand) * 4, 'i32');
    };

    const strainS = 0;
    const strainH = 1;
    const strainD = 2;
    const strainC = 3;
    const strainNT = 4;

    const handN = 0;
    const handE = 1;
    const handS = 2;
    const handW = 3;

    const resultaat: DoubleDummyResultaat = {
      slagen: {
        north: {
          [Kleur.Schoppen]: read(strainS, handN),
          [Kleur.Harten]: read(strainH, handN),
          [Kleur.Ruiten]: read(strainD, handN),
          [Kleur.Klaveren]: read(strainC, handN),
          sans_atout: read(strainNT, handN),
        },
        east: {
          [Kleur.Schoppen]: read(strainS, handE),
          [Kleur.Harten]: read(strainH, handE),
          [Kleur.Ruiten]: read(strainD, handE),
          [Kleur.Klaveren]: read(strainC, handE),
          sans_atout: read(strainNT, handE),
        },
        south: {
          [Kleur.Schoppen]: read(strainS, handS),
          [Kleur.Harten]: read(strainH, handS),
          [Kleur.Ruiten]: read(strainD, handS),
          [Kleur.Klaveren]: read(strainC, handS),
          sans_atout: read(strainNT, handS),
        },
        west: {
          [Kleur.Schoppen]: read(strainS, handW),
          [Kleur.Harten]: read(strainH, handW),
          [Kleur.Ruiten]: read(strainD, handW),
          [Kleur.Klaveren]: read(strainC, handW),
          sans_atout: read(strainNT, handW),
        },
      },
    };

    setCachedDdsMatrix(pbn, resultaat);
    return resultaat;
  } finally {
    module._free(outPtr);
  }
}
