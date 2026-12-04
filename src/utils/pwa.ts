/**
 * Veilige Service Worker registratie voor browser/PWA-context.
 * Slaat Electron (file://), SSR, testomgevingen en dev-servers over.
 */

export interface ServiceWorkerGuardOptions {
  hasWindow: boolean;
  protocol: string;
  hasServiceWorker: boolean;
  isProd: boolean;
}

export interface RegisterServiceWorkerOptions {
  isProd?: boolean;
  protocol?: string;
  serviceWorker?: {
    register: (scriptUrl: string, options?: { scope?: string }) => Promise<unknown>;
  } | null;
}

export function shouldRegisterServiceWorker(
  options: ServiceWorkerGuardOptions
): boolean {
  if (!options.hasWindow || !options.isProd || !options.hasServiceWorker) {
    return false;
  }
  return options.protocol === 'https:' || options.protocol === 'http:';
}

export async function registerServiceWorker(
  options?: RegisterServiceWorkerOptions
): Promise<boolean> {
  const hasExplicitOverride =
    options?.protocol !== undefined || options?.serviceWorker !== undefined;
  const hasWindow = hasExplicitOverride || typeof window !== 'undefined';
  const protocol =
    options?.protocol ??
    (typeof window !== 'undefined' ? window.location?.protocol ?? '' : '');
  const sw =
    options?.serviceWorker !== undefined
      ? options.serviceWorker
      : typeof navigator !== 'undefined' && 'serviceWorker' in navigator
        ? navigator.serviceWorker
        : null;

  const metaEnv =
    typeof import.meta !== 'undefined'
      ? (import.meta as { env?: { PROD?: boolean } }).env
      : undefined;
  const isProd = options?.isProd ?? Boolean(metaEnv?.PROD);

  if (
    !shouldRegisterServiceWorker({
      hasWindow,
      protocol,
      hasServiceWorker: Boolean(sw && typeof sw.register === 'function'),
      isProd,
    }) ||
    !sw
  ) {
    return false;
  }

  try {
    await sw.register('./sw.js', { scope: './' });
    return true;
  } catch {
    return false;
  }
}
