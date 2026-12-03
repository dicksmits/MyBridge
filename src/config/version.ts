/**
 * Centrale versieconfiguratie voor MyBridge (Sessie 250, Grondregel B17).
 */

export const APP_SESSION = 300;
export const APP_VERSION = 'Alpha 0.300';
export const APP_BUILD_DATE = '2026-12-03';

export function getFormattedVersion(lang: 'nl' | 'en' | 'fr' = 'nl'): string {
  switch (lang) {
    case 'en':
      return `Version: ${APP_VERSION} (${APP_BUILD_DATE})`;
    case 'fr':
      return `Version : ${APP_VERSION} (${APP_BUILD_DATE})`;
    case 'nl':
    default:
      return `Versie: ${APP_VERSION} (${APP_BUILD_DATE})`;
  }
}
