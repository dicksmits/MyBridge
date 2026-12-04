/**
 * Omgevingsdetectie (webbrowser vs. Electron desktop-app) en lokale
 * opslagtoestemming voor webgebruikers van MyBridge (Sessie 305).
 */

export const WEB_STORAGE_CONSENT_KEY = 'mybridge_web_storage_consent';
export const WEB_STORAGE_SESSION_ONLY_KEY = 'mybridge_web_storage_session_only';

export type WebStorageToestemmingStatus = 'accepted' | 'session-only' | 'unset';

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export interface WebOmgevingOpties {
  hasWindow?: boolean;
  protocol?: string;
  userAgent?: string;
  hasElectronAPI?: boolean;
  hasProcessElectron?: boolean;
  localStorage?: StorageLike | null;
  sessionStorage?: StorageLike | null;
}

let inMemorySessieKeuze: WebStorageToestemmingStatus = 'unset';

function haalWindowOp(): (Window & { electronAPI?: unknown; electron?: unknown }) | null {
  if (typeof window === 'undefined') return null;
  return window as Window & { electronAPI?: unknown; electron?: unknown };
}

function haalLocalStorageOp(opties?: WebOmgevingOpties): StorageLike | null {
  if (opties && 'localStorage' in opties) {
    return opties.localStorage ?? null;
  }
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function haalSessionStorageOp(opties?: WebOmgevingOpties): StorageLike | null {
  if (opties && 'sessionStorage' in opties) {
    return opties.sessionStorage ?? null;
  }
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      return window.sessionStorage;
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Controleert of MyBridge draait in de Electron desktop-app.
 * In Electron mag de webgebruikers-melding nooit verschijnen.
 */
export function isElectronOmgeving(opties?: WebOmgevingOpties): boolean {
  const win = haalWindowOp();

  const hasElectronAPI =
    opties?.hasElectronAPI ??
    Boolean(win && ('electronAPI' in win && Boolean(win.electronAPI) || 'electron' in win && Boolean(win.electron)));
  if (hasElectronAPI) {
    return true;
  }

  const hasProcessElectron =
    opties?.hasProcessElectron ??
    Boolean(
      typeof process !== 'undefined' &&
        (process as { versions?: { electron?: string } }).versions?.electron
    );
  if (hasProcessElectron) {
    return true;
  }

  const ua =
    opties?.userAgent ??
    (typeof navigator !== 'undefined' ? navigator.userAgent ?? '' : '');
  if (/Electron/i.test(ua)) {
    return true;
  }

  const protocol =
    opties?.protocol ??
    (win ? win.location?.protocol ?? '' : '');
  if (protocol === 'file:') {
    return true;
  }

  return false;
}

/**
 * Controleert of MyBridge draait in een reguliere webbrowser (niet SSR, niet Electron).
 */
export function isWebBrowserOmgeving(opties?: WebOmgevingOpties): boolean {
  const hasWindow = opties?.hasWindow ?? typeof window !== 'undefined';
  if (!hasWindow) {
    return false;
  }
  if (isElectronOmgeving(opties)) {
    return false;
  }

  const protocol =
    opties?.protocol ??
    (typeof window !== 'undefined' ? window.location?.protocol ?? '' : '');
  return protocol === 'http:' || protocol === 'https:';
}

/**
 * Leest de huidige toestemmingsstatus voor lokale browseropslag uit.
 */
export function haalWebStorageToestemmingOp(
  opties?: WebOmgevingOpties
): WebStorageToestemmingStatus {
  const ls = haalLocalStorageOp(opties);
  if (ls) {
    try {
      if (ls.getItem(WEB_STORAGE_CONSENT_KEY) === 'true') {
        return 'accepted';
      }
    } catch {
      // Toegang tot localStorage geblokkeerd (bijv. strikte privémodus)
    }
  }

  const ss = haalSessionStorageOp(opties);
  if (ss) {
    try {
      if (ss.getItem(WEB_STORAGE_SESSION_ONLY_KEY) === 'true') {
        return 'session-only';
      }
    } catch {
      // Fallback naar in-memory sessiekeuze hieronder
    }
  }

  if (!opties?.localStorage && !opties?.sessionStorage && inMemorySessieKeuze !== 'unset') {
    return inMemorySessieKeuze;
  }

  return 'unset';
}

/**
 * Slaat de keuze van de webgebruiker op:
 * - 'accepted': permanent in localStorage (mybridge_web_storage_consent = "true")
 * - 'session-only': alleen in sessionStorage / geheugen (geen permanente localStorage-toestemming)
 */
export function slaWebStorageToestemmingOp(
  keuze: 'accepted' | 'session-only',
  opties?: WebOmgevingOpties
): void {
  const ls = haalLocalStorageOp(opties);
  const ss = haalSessionStorageOp(opties);

  if (keuze === 'accepted') {
    if (!opties?.localStorage && !opties?.sessionStorage) {
      inMemorySessieKeuze = 'accepted';
    }
    if (ls) {
      try {
        ls.setItem(WEB_STORAGE_CONSENT_KEY, 'true');
      } catch {
        // Negeer als localStorage geblokkeerd is
      }
    }
    if (ss) {
      try {
        ss.removeItem(WEB_STORAGE_SESSION_ONLY_KEY);
      } catch {
        // Negeer
      }
    }
    return;
  }

  if (!opties?.localStorage && !opties?.sessionStorage) {
    inMemorySessieKeuze = 'session-only';
  }
  if (ls) {
    try {
      ls.removeItem(WEB_STORAGE_CONSENT_KEY);
    } catch {
      // Negeer
    }
  }
  if (ss) {
    try {
      ss.setItem(WEB_STORAGE_SESSION_ONLY_KEY, 'true');
    } catch {
      // Negeer
    }
  }
}

/**
 * Bepaalt of de opstartmelding voor webgebruikers getoond moet worden.
 */
export function moetWebGebruikersMeldingTonen(opties?: WebOmgevingOpties): boolean {
  if (!isWebBrowserOmgeving(opties)) {
    return false;
  }
  return haalWebStorageToestemmingOp(opties) === 'unset';
}
