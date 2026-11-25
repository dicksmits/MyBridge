/**
 * Standaard Web Worker voor de single-threaded Bo Haglund Double Dummy Solver (DDS).
 *
 * Draait volledig los van de main UI-thread in een standaard `new Worker(..., { type: 'module' })`
 * zonder enige afhankelijkheid van `SharedArrayBuffer`, `Atomics` of `window.crossOriginIsolated`.
 * Werkt hierdoor op iPadOS Safari (ook via http://<ip>:8080 en PWA), Android Firefox/Chrome en Desktop.
 */

import type { DoubleDummyResultaat } from '../../types/double-dummy';
import {
  berekenViaWasm,
  loadSingleThreadedDdsWasmModule,
} from './ddsLoader';

export interface DdsWorkerRequest {
  id: number;
  pbn: string;
}

export interface DdsWorkerResponse {
  id: number;
  pbn: string;
  ok: boolean;
  matrix?: DoubleDummyResultaat;
  error?: string;
}

/**
 * Verwerkt een DDS-berekeningsverzoek met de single-threaded Bo Haglund WASM-module.
 * Kan zowel vanuit de Web Worker `onmessage` handler als rechtstreeks in tests worden aangeroepen.
 */
export async function verwerkDdsWorkerBericht(
  req: DdsWorkerRequest,
  options?: { ignoreNodeCheck?: boolean }
): Promise<DdsWorkerResponse> {
  try {
    const mod = await loadSingleThreadedDdsWasmModule({
      ignoreNodeCheck: options?.ignoreNodeCheck ?? true,
    });
    if (!mod) {
      return {
        id: req.id,
        pbn: req.pbn,
        ok: false,
        error: 'WASM module niet beschikbaar',
      };
    }

    const matrix = berekenViaWasm(mod, req.pbn);
    return {
      id: req.id,
      pbn: req.pbn,
      ok: true,
      matrix,
    };
  } catch (err) {
    return {
      id: req.id,
      pbn: req.pbn,
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

// Registreer de message-listener wanneer dit script als Web Worker wordt geladen
const isWebWorkerScope =
  typeof self !== 'undefined' &&
  typeof window === 'undefined' &&
  typeof (self as unknown as { postMessage?: unknown }).postMessage === 'function' &&
  typeof process === 'undefined';

if (isWebWorkerScope) {
  const workerSelf = self as unknown as {
    onmessage: ((event: MessageEvent<DdsWorkerRequest>) => void) | null;
    postMessage: (message: DdsWorkerResponse) => void;
  };

  workerSelf.onmessage = async (event: MessageEvent<DdsWorkerRequest>) => {
    const data = event.data;
    if (!data || typeof data.id !== 'number' || typeof data.pbn !== 'string') {
      return;
    }
    const response = await verwerkDdsWorkerBericht(data, {
      ignoreNodeCheck: true,
    });
    workerSelf.postMessage(response);
  };
}
