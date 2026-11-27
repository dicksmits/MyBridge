/**
 * Centrale versieconfiguratie voor MyBridge (Sessie 245, Grondregel B17).
 */

export const APP_SESSION = 245;
export const APP_VERSION = 'Alpha 0.245';
export const APP_BUILD_DATE = '2026-11-27';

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
