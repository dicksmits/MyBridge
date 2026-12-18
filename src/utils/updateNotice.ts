/**
 * Logica voor de eenmalige update-melding bij een nieuwe MyBridge-versie (Sessie 405).
 *
 * Regels:
 * - Nieuwe gebruiker (nog geen `mybridge_last_seen_version` opgeslagen):
 *   zet direct `1.1.0` in localStorage en toon géén update-melding.
 * - Bestaande gebruiker (wel een oudere opgeslagen versie aanwezig, bijv. `1.0.0` of `Alpha 1.0.0`):
 *   toon eenmalig de compacte update-melding; bij sluiten of doorklikken wordt `1.1.0` opgeslagen.
 * - Gebruiker die `1.1.0` (of nieuwer) al heeft gezien: toon géén update-melding.
 */

import { APP_RELEASE_NUMBER } from '../config/version';

export const LAST_SEEN_VERSION_STORAGE_KEY = 'mybridge_last_seen_version';

export interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}

function getBrowserLocalStorage(): StorageLike | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return null;
    }
    return window.localStorage;
  } catch {
    return null;
  }
}

/**
 * Extraheert [major, minor, patch] uit versiestrings zoals:
 * - "1.1.0"
 * - "Alpha 1.0.0"
 * - "Alpha 1.0.0-dev.403"
 * - "0.372"
 */
export function parseVersieComponenten(versie: string | null | undefined): [number, number, number] | null {
  if (typeof versie !== 'string') return null;
  const match = versie.trim().match(/(\d+)\.(\d+)(?:\.(\d+))?/);
  if (!match) return null;
  const major = Number.parseInt(match[1], 10);
  const minor = Number.parseInt(match[2], 10);
  const patch = match[3] ? Number.parseInt(match[3], 10) : 0;
  if (!Number.isFinite(major) || !Number.isFinite(minor) || !Number.isFinite(patch)) {
    return null;
  }
  return [major, minor, patch];
}

export function isOudereVersieDan(
  opgeslagenVersie: string | null | undefined,
  doelVersie: string = APP_RELEASE_NUMBER
): boolean {
  const opgeslagen = parseVersieComponenten(opgeslagenVersie);
  const doel = parseVersieComponenten(doelVersie);
  if (!opgeslagen || !doel) {
    return false;
  }
  for (let i = 0; i < 3; i++) {
    if (opgeslagen[i] < doel[i]) return true;
    if (opgeslagen[i] > doel[i]) return false;
  }
  return false;
}

export function evalueerUpdateNoticeBijOpstart(
  doelVersie: string = APP_RELEASE_NUMBER,
  storageOverride?: StorageLike | null
): boolean {
  const storage = storageOverride === undefined ? getBrowserLocalStorage() : storageOverride;
  if (!storage) {
    return false;
  }
  try {
    const opgeslagen = storage.getItem(LAST_SEEN_VERSION_STORAGE_KEY)?.trim() ?? '';
    if (!opgeslagen) {
      storage.setItem(LAST_SEEN_VERSION_STORAGE_KEY, doelVersie);
      return false;
    }
    return isOudereVersieDan(opgeslagen, doelVersie);
  } catch {
    return false;
  }
}

export function markeerUpdateNoticeGezien(
  doelVersie: string = APP_RELEASE_NUMBER,
  storageOverride?: StorageLike | null
): void {
  const storage = storageOverride === undefined ? getBrowserLocalStorage() : storageOverride;
  if (!storage) return;
  try {
    storage.setItem(LAST_SEEN_VERSION_STORAGE_KEY, doelVersie);
  } catch {
    // negeer storage-quota of private-mode fouten veilig
  }
}
