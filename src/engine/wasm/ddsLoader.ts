/**
 * Officiële WebAssembly (WASM) loader voor de Bo Haglund Double Dummy Solver (DDS).
 * Bron: dds-bridge/dds (C++ WebAssembly build).
 *
 * Beheert initialisatie, data-marshalling en geheugentoewijzing via Emscripten.
 */

import { Kleur } from '../../types/cards';
import type { DoubleDummyResultaat } from '../../types/double-dummy';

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
 * Controleert of de huidige runtime-omgeving (browser of Node.js) voldoet aan de
 * vereisten voor de multi-threaded WebAssembly DDS module (SharedArrayBuffer + cross-origin isolation).
 *
 * In browsers vereisen WebAssembly pthreads (zoals gebruikt in de officiële C++ DDS build):
 * 1. WebAssembly API ondersteuning
 * 2. SharedArrayBuffer ondersteuning
 * 3. crossOriginIsolated === true (vereist Cross-Origin-Opener-Policy & Cross-Origin-Embedder-Policy headers)
 * 4. Web Worker API ondersteuning
 *
 * In omgevingen zoals embedded iframes (bijv. AI Studio preview) waar crossOriginIsolated false is,
 * zal postMessage van een SharedArrayBuffer resulteren in een fatale DataCloneError.
 * Door dit vooraf te controleren voorkomt de loader ongecontroleerde browser excepties
 * en kan direct worden teruggevallen op de pure TypeScript solver.
 */
export function isDdsEnvironmentSupported(): boolean {
  // 1. Check op Node.js / testomgeving (Vitest) - dwing bewuste veilige fallback af om worker crashes te voorkomen
  if (typeof window === 'undefined' || (typeof process !== 'undefined' && process.versions?.node)) {
    return false;
  }

  // 2. Check op browser-specifieke threading vereisten (SharedArrayBuffer & crossOriginIsolated & Worker)
  try {
    // WebAssembly moet ondersteund zijn
    if (typeof WebAssembly === 'undefined' || typeof WebAssembly.Memory !== 'function') {
      return false;
    }

    const hasSharedBuffer = typeof SharedArrayBuffer !== 'undefined';
    const win = window as unknown as { crossOriginIsolated?: boolean };
    const isIsolated = typeof win.crossOriginIsolated === 'boolean' ? win.crossOriginIsolated : false;
    const hasWorker = typeof Worker !== 'undefined';

    return hasSharedBuffer && isIsolated && hasWorker;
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

function getWasmAssetUrl(fileName = 'dds.wasm'): string {
  const metaEnv =
    typeof import.meta !== 'undefined'
      ? (import.meta as { env?: { BASE_URL?: string } }).env
      : undefined;
  const baseUrl = metaEnv?.BASE_URL || '/';
  const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  return `${normalizedBase}wasm/${fileName}`;
}

/**
 * Laadt de WASM binaire bytes op een veilige manier afhankelijk van de runtime
 * (browser via fetch vanaf public/wasm/ -> dist/wasm/, of Node/Vitest via dynamische Node-import).
 */
async function loadWasmBinary(): Promise<Uint8Array | null> {
  // Browser omgeving
  if (typeof window !== 'undefined' && typeof fetch === 'function') {
    try {
      const response = await fetch(getWasmAssetUrl('dds.wasm'));
      if (response.ok) {
        const buffer = await response.arrayBuffer();
        return new Uint8Array(buffer);
      }
    } catch {
      // Netwerk of CORS fout
    }
  }

  // Node.js / SSR / Vitest omgeving (dynamische specifier zodat Vite/Rollup fs & path niet bundelt)
  if (typeof process !== 'undefined' && process.versions?.node) {
    try {
      const fsSpecifier = ['node', 'fs'].join(':');
      const pathSpecifier = ['node', 'path'].join(':');
      const fs = (await import(/* @vite-ignore */ fsSpecifier)) as unknown as NodeFsModule;
      const path = (await import(/* @vite-ignore */ pathSpecifier)) as unknown as NodePathModule;
      const publicPath = path.resolve(process.cwd(), 'public/wasm/dds.wasm');
      if (fs.existsSync(publicPath)) {
        const buf = fs.readFileSync(publicPath);
        return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
      }
    } catch {
      // fs import of leesfout
    }
  }

  return null;
}

/**
 * Asynchrone loader voor de officiële DDS WebAssembly module.
 * Faalt nooit met een onbehandelde fout; retourneert null als WASM niet geladen kan worden.
 */
export async function loadDdsWasmModule(): Promise<DdsWasmModule | null> {
  if (!wasmEnabled) {
    console.warn('[DDS Loader] WebAssembly module is uitgeschakeld via instellingen. Schakelt over op TypeScript-fallback.');
    return null;
  }

  // Controleer vooraf of de runtime-omgeving SharedArrayBuffer / pthreads aankan
  if (!isDdsEnvironmentSupported()) {
    console.warn('[DDS Loader] WASM niet ondersteund in deze omgeving (of actieve testomgeving). Schakelt over op TypeScript-fallback.');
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
      // Controleer of WebAssembly ondersteund wordt
      if (typeof WebAssembly === 'undefined') {
        console.warn('[DDS Loader] WebAssembly runtime API ontbreekt; activering van TypeScript-fallback.');
        return null;
      }

      const wasmBinary = await loadWasmBinary();
      if (!wasmBinary) {
        console.warn('[DDS Loader] WebAssembly binaire bytes (dds.wasm) konden niet worden geladen; activering van TypeScript-fallback.');
        return null;
      }

      // Dynamische import van de Emscripten JS-glue module
      const moduleImport = (await import('./dds_web_wasm.js')) as {
        default?: unknown;
        createDdsModule?: unknown;
      };
      const candidate = moduleImport.default ?? moduleImport.createDdsModule;
      if (typeof candidate !== 'function') {
        console.warn('[DDS Loader] createDdsModule factory functie ontbreekt in glue-script; activering van TypeScript-fallback.');
        return null;
      }
      const createModule = candidate as CreateDdsModuleFn;

      const instance = await createModule({
        wasmBinary,
        locateFile: (fileName) => getWasmAssetUrl(fileName),
      });
      if (instance && typeof instance.ccall === 'function') {
        ddsModuleInstance = instance;
        return instance;
      }
      console.warn('[DDS Loader] WebAssembly instantie ontbreekt geldige ccall export; activering van TypeScript-fallback.');
      return null;
    } catch (error) {
      console.warn('[DDS Loader] Fout bij laden WASM module, terugval op TypeScript fallback:', error);
      return null;
    } finally {
      ddsModuleInitPromise = null;
    }
  })();

  return ddsModuleInitPromise;
}

/**
 * Controleert of de WASM DDS solver gereed en beschikbaar is in de huidige omgeving.
 */
export async function isWasmAvailable(): Promise<boolean> {
  if (!wasmEnabled) {
    return false;
  }
  const mod = await loadDdsWasmModule();
  return mod !== null;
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

    return {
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
  } finally {
    module._free(outPtr);
  }
}
