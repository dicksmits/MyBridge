/**
 * Centrale configuratie voor de optionele steunlink van MyBridge.
 * Pas deze URL aan of maak leeg ('') om de steunknop centraal uit te schakelen.
 */
export const KOFI_SUPPORT_URL: string = 'https://ko-fi.com/mybridge';
export const BRIDGEWIJS_URL: string = 'https://www.bridgewijs.nl/';
export const ADRIAN_KENNARD_CARDS_URL: string = 'https://www.me.uk/cards/';
export const BRIDGE_PLUS_URL: string = 'https://www.bridgeplus.com';
export const GITHUB_RELEASES_URL: string = 'https://github.com/dicksmits/MyBridge/releases';

export function isSupportLinkEnabled(url: string | null | undefined = KOFI_SUPPORT_URL): url is string {
  return typeof url === 'string' && url.trim().length > 0;
}
