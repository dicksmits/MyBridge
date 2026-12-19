/**
 * Centrale versieconfiguratie voor MyBridge (Sessie 250, Grondregel B17).
 */

export const APP_SESSION = 407;
export const APP_VERSION = 'Alpha 1.1.0';
export const APP_RELEASE_NUMBER = '1.1.0';
export const APP_BUILD_DATE = '2026-12-18';

export function getFormattedVersion(lang: 'nl' | 'en' | 'fr' = 'nl'): string {
  const displayVersion = APP_VERSION;
  switch (lang) {
    case 'en':
      return `Version: ${displayVersion} (${APP_BUILD_DATE})`;
    case 'fr':
      return `Version : ${displayVersion} (${APP_BUILD_DATE})`;
    case 'nl':
    default:
      return `Versie: ${displayVersion} (${APP_BUILD_DATE})`;
  }
}
