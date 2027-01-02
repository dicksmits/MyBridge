/**
 * Lichte, privacy-vriendelijke apparaat- en focusverlies-helpers voor TD-integriteitssignalen.
 * Slaat nooit ruwe IP-adressen of invasieve fingerprints op; uitsluitend een random
 * per-browser UUID (`mybridge_device_id`) en een korte hash van grove browerkenmerken.
 */

export const DEVICE_ID_STORAGE_KEY = 'mybridge_device_id';
export const FOCUS_LOSS_MIN_COUNT = 3;
export const FOCUS_LOSS_MIN_AWAY_MS = 5000;

export interface DeviceSignatureInput {
  platform: string;
  userAgent: string;
  screenWidth: number;
  screenHeight: number;
  timezone: string;
}

export interface DeviceIntegrityPayload {
  deviceId: string;
  deviceSignature: string;
}

function extractMajorBrowserToken(ua: string): string {
  const match = ua.match(/(Edg|Firefox|Chrome|Safari|OPR)\/(\d+)/i);
  if (match) {
    return `${match[1].toLowerCase()}/${match[2]}`;
  }
  return ua.trim().slice(0, 24).toLowerCase() || 'unknown';
}

export function buildDeviceSignatureInput(input: DeviceSignatureInput): string {
  const platform = input.platform.trim().toLowerCase() || 'unknown';
  const browser = extractMajorBrowserToken(input.userAgent);
  const w = Number.isFinite(input.screenWidth) ? Math.round(input.screenWidth) : 0;
  const h = Number.isFinite(input.screenHeight) ? Math.round(input.screenHeight) : 0;
  const tz = input.timezone.trim().toLowerCase() || 'utc';
  return `${platform}|${browser}|${w}x${h}|${tz}`;
}

/**
 * Compacte, deterministische niet-cryptografische 64-bit hash (16 hex chars)
 * voor synchrone groepering zonder ruwe browerkenmerken over het netwerk te sturen.
 */
export function hashStringShort(value: string): string {
  let h1 = 0xdeadbeef ^ value.length;
  let h2 = 0x41c6ce57 ^ value.length;
  for (let i = 0; i < value.length; i += 1) {
    const ch = value.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 =
    Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^
    Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 =
    Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^
    Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
}

function generateFallbackId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function getOrCreateDeviceId(): string {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const existing = window.localStorage.getItem(DEVICE_ID_STORAGE_KEY)?.trim();
      if (existing) return existing;
      const created = generateFallbackId();
      window.localStorage.setItem(DEVICE_ID_STORAGE_KEY, created);
      return created;
    }
  } catch {
    // Opslag kan geblokkeerd zijn in private browsing / sandbox iframe
  }
  return generateFallbackId();
}

export function getDeviceIntegrityPayload(): DeviceIntegrityPayload {
  const nav = typeof navigator !== 'undefined' ? navigator : undefined;
  const scr = typeof window !== 'undefined' ? window.screen : undefined;
  let tz = 'utc';
  try {
    tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'utc';
  } catch {
    tz = 'utc';
  }
  const raw = buildDeviceSignatureInput({
    platform: nav?.platform ?? 'unknown',
    userAgent: nav?.userAgent ?? 'unknown',
    screenWidth: scr?.width ?? 0,
    screenHeight: scr?.height ?? 0,
    timezone: tz,
  });
  return {
    deviceId: getOrCreateDeviceId(),
    deviceSignature: hashStringShort(raw),
  };
}

/**
 * Anti-spam drempel: pas melden aan TD vanaf 3 keer weggeklikt of >= 5 s focusverlies tijdens een beurt.
 */
export function shouldReportFocusLoss(awayCount: number, awayMs: number): boolean {
  return awayCount >= FOCUS_LOSS_MIN_COUNT || awayMs >= FOCUS_LOSS_MIN_AWAY_MS;
}
