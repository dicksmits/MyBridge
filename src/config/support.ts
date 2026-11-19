/**
 * Centrale configuratie voor de optionele steunlink van MyBridge.
 * Pas deze URL aan of maak leeg ('') om de steunknop centraal uit te schakelen.
 */
export const KOFI_SUPPORT_URL: string = 'https://ko-fi.com/mybridge';

export function isSupportLinkEnabled(url: string | null | undefined = KOFI_SUPPORT_URL): url is string {
  return typeof url === 'string' && url.trim().length > 0;
}
