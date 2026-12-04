import fs from 'node:fs';
import path from 'node:path';
import { createElement } from 'react';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  WEB_STORAGE_CONSENT_KEY,
  WEB_STORAGE_SESSION_ONLY_KEY,
  haalWebStorageToestemmingOp,
  isElectronOmgeving,
  isWebBrowserOmgeving,
  moetWebGebruikersMeldingTonen,
  slaWebStorageToestemmingOp,
  type WebOmgevingOpties,
} from '../src/utils/webStorageConsent';
import { WebUserNoticeModal } from '../src/ui/components/WebUserNoticeModal';
import {
  I18nProvider,
  bepaalBrowserTaal,
  bepaalInitieleAppTaal,
} from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';

function maakMemoryStorage(): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => (store.has(key) ? store.get(key)! : null),
    setItem: (key: string, value: string) => {
      store.set(key, String(value));
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
  };
}

function maakWebEnv(
  overrides?: Partial<WebOmgevingOpties>
): WebOmgevingOpties {
  return {
    hasWindow: true,
    protocol: 'https:',
    userAgent:
      'Mozilla/5.0 (iPad; CPU OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1',
    hasElectronAPI: false,
    hasProcessElectron: false,
    localStorage: maakMemoryStorage(),
    sessionStorage: maakMemoryStorage(),
    ...overrides,
  };
}

describe('Sessie 305 (na alpha v0.302.0) — Webgebruikers-melding & WEB_GEBRUIKERS.md', () => {
  it('1. WEB_GEBRUIKERS.md bestaat in de root met uitleg over webversie, localStorage en tablet-icoon (iPad & Android)', () => {
    const docPad = path.resolve(process.cwd(), 'WEB_GEBRUIKERS.md');
    expect(fs.existsSync(docPad)).toBe(true);

    const inhoud = fs.readFileSync(docPad, 'utf8');
    expect(inhoud).toContain('Electron');
    expect(inhoud).toContain('localStorage');
    expect(inhoud.toLowerCase()).toMatch(/priv[eé]|incognito/);
    expect(inhoud).toContain('iPad');
    expect(inhoud).toContain('Safari');
    expect(inhoud).toContain('Zet op beginscherm');
    expect(inhoud).toContain('Android');
    expect(inhoud).toContain('Chrome');
    expect(inhoud).toMatch(/Toevoegen aan startscherm|App installeren/);
  });

  it('2. Detecteert web vs. Electron betrouwbaar (userAgent, file:-protocol, electronAPI en process.versions.electron)', () => {
    const webEnv = maakWebEnv();
    expect(isElectronOmgeving(webEnv)).toBe(false);
    expect(isWebBrowserOmgeving(webEnv)).toBe(true);
    expect(moetWebGebruikersMeldingTonen(webEnv)).toBe(true);

    // Electron via userAgent
    const electronUa = maakWebEnv({
      userAgent: 'Mozilla/5.0 MyBridge/0.305 Electron/33.0.0 Chrome/130.0.0.0 Safari/537.36',
    });
    expect(isElectronOmgeving(electronUa)).toBe(true);
    expect(isWebBrowserOmgeving(electronUa)).toBe(false);
    expect(moetWebGebruikersMeldingTonen(electronUa)).toBe(false);

    // Electron via file:// protocol
    const electronFile = maakWebEnv({ protocol: 'file:' });
    expect(isElectronOmgeving(electronFile)).toBe(true);
    expect(moetWebGebruikersMeldingTonen(electronFile)).toBe(false);

    // Electron via window.electronAPI
    const electronApi = maakWebEnv({ hasElectronAPI: true });
    expect(isElectronOmgeving(electronApi)).toBe(true);
    expect(moetWebGebruikersMeldingTonen(electronApi)).toBe(false);

    // Electron via process.versions.electron
    const electronProc = maakWebEnv({ hasProcessElectron: true });
    expect(isElectronOmgeving(electronProc)).toBe(true);
    expect(moetWebGebruikersMeldingTonen(electronProc)).toBe(false);
  });

  it('3. Akkoord slaat consent permanent op in localStorage; Alleen deze sessie schrijft niet naar localStorage', () => {
    const ls = maakMemoryStorage();
    const ss = maakMemoryStorage();
    const env = maakWebEnv({ localStorage: ls, sessionStorage: ss });

    expect(haalWebStorageToestemmingOp(env)).toBe('unset');
    expect(moetWebGebruikersMeldingTonen(env)).toBe(true);

    // Keuze: Alleen deze sessie
    slaWebStorageToestemmingOp('session-only', env);
    expect(ls.getItem(WEB_STORAGE_CONSENT_KEY)).toBeNull();
    expect(ss.getItem(WEB_STORAGE_SESSION_ONLY_KEY)).toBe('true');
    expect(haalWebStorageToestemmingOp(env)).toBe('session-only');
    expect(moetWebGebruikersMeldingTonen(env)).toBe(false);

    // Nieuwe sessie (lege sessionStorage) toont de melding opnieuw
    const nieuweSessieEnv = maakWebEnv({
      localStorage: ls,
      sessionStorage: maakMemoryStorage(),
    });
    expect(moetWebGebruikersMeldingTonen(nieuweSessieEnv)).toBe(true);

    // Keuze: Akkoord & opslaan toestaan
    slaWebStorageToestemmingOp('accepted', nieuweSessieEnv);
    expect(ls.getItem(WEB_STORAGE_CONSENT_KEY)).toBe('true');
    expect(haalWebStorageToestemmingOp(nieuweSessieEnv)).toBe('accepted');
    expect(moetWebGebruikersMeldingTonen(nieuweSessieEnv)).toBe(false);

    // Volgend bezoek met dezelfde localStorage: melding blijft verborgen
    const volgendBezoekEnv = maakWebEnv({
      localStorage: ls,
      sessionStorage: maakMemoryStorage(),
    });
    expect(moetWebGebruikersMeldingTonen(volgendBezoekEnv)).toBe(false);
  });

  it('4. Component WebUserNoticeModal rendert in webmodus (zonder consent) met localStorage-uitleg, knoppen en tablet-icoon-hint', () => {
    const webEnv = maakWebEnv();
    const html = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: 'nl' },
        createElement(WebUserNoticeModal, { omgevingOpties: webEnv })
      )
    );

    expect(html).toContain('data-testid="web-user-notice-modal"');
    expect(html).toContain('localStorage');
    expect(html).toContain('data-testid="web-notice-accept-btn"');
    expect(html).toContain('data-testid="web-notice-session-btn"');
    expect(html).toContain('iPad (Safari)');
    expect(html).toContain('Zet op beginscherm');
    expect(html).toContain('Android');
    expect(html).toContain('Chrome');
  });

  it('5. Component WebUserNoticeModal rendert NOOIT in Electron-modus en niet na eerdere toestemming', () => {
    const electronEnv = maakWebEnv({
      userAgent: 'Mozilla/5.0 Electron/33.0.0',
      protocol: 'file:',
      hasElectronAPI: true,
    });
    const electronHtml = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: 'nl' },
        createElement(WebUserNoticeModal, { omgevingOpties: electronEnv })
      )
    );
    expect(electronHtml).toBe('');

    const lsMetConsent = maakMemoryStorage();
    lsMetConsent.setItem(WEB_STORAGE_CONSENT_KEY, 'true');
    const consentedEnv = maakWebEnv({ localStorage: lsMetConsent });
    const consentedHtml = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: 'nl' },
        createElement(WebUserNoticeModal, { omgevingOpties: consentedEnv })
      )
    );
    expect(consentedHtml).toBe('');
  });

  it('6. Volledige meertaligheid (B16): webMelding-sleutels zijn compleet in NL, EN en FR', () => {
    const vereisteSleutels = [
      'badge',
      'titel',
      'opslagUitleg',
      'opslagHint',
      'akkoordKnop',
      'sessieKnop',
      'sessieHint',
      'tabletIcoonTitel',
      'ipadLabel',
      'ipadStappen',
      'androidLabel',
      'androidStappen',
    ] as const;

    for (const taalObj of [nlVertalingen, enVertalingen, frVertalingen]) {
      const sectie = (taalObj as Record<string, Record<string, string> | undefined>).webMelding;
      expect(sectie).toBeDefined();
      for (const sleutel of vereisteSleutels) {
        expect(sectie?.[sleutel]?.trim().length ?? 0, `webMelding.${sleutel}`).toBeGreaterThan(0);
      }
    }

    // Controleer dat EN en FR echt vertaald renderen
    const webEnv = maakWebEnv();
    const enHtml = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: 'en' },
        createElement(WebUserNoticeModal, { omgevingOpties: webEnv })
      )
    );
    expect(enHtml).toContain('Add to Home Screen');

    const frHtml = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: 'fr' },
        createElement(WebUserNoticeModal, { omgevingOpties: webEnv })
      )
    );
    expect(frHtml).toContain('écran d’accueil');
  });

  it('7. Browsertaal-detectie: NL voor NL-browsers, FR voor Franstalige browsers en EN voor alle overige talen', () => {
    // Nederlands
    expect(bepaalBrowserTaal({ hasWindow: true, language: 'nl' })).toBe('nl');
    expect(bepaalBrowserTaal({ hasWindow: true, language: 'nl-NL' })).toBe('nl');
    expect(bepaalBrowserTaal({ hasWindow: true, language: 'nl-BE' })).toBe('nl');
    expect(bepaalBrowserTaal({ hasWindow: true, languages: ['NL-nl', 'en-US'] })).toBe('nl');

    // Frans
    expect(bepaalBrowserTaal({ hasWindow: true, language: 'fr' })).toBe('fr');
    expect(bepaalBrowserTaal({ hasWindow: true, language: 'fr-FR' })).toBe('fr');
    expect(bepaalBrowserTaal({ hasWindow: true, language: 'fr-BE' })).toBe('fr');
    expect(bepaalBrowserTaal({ hasWindow: true, language: 'fr-CA' })).toBe('fr');
    expect(bepaalBrowserTaal({ hasWindow: true, languages: ['fr-CH', 'de-CH'] })).toBe('fr');

    // Overige talen -> EN
    expect(bepaalBrowserTaal({ hasWindow: true, language: 'en-US' })).toBe('en');
    expect(bepaalBrowserTaal({ hasWindow: true, language: 'en-GB' })).toBe('en');
    expect(bepaalBrowserTaal({ hasWindow: true, language: 'de-DE' })).toBe('en');
    expect(bepaalBrowserTaal({ hasWindow: true, language: 'es-ES' })).toBe('en');
    expect(bepaalBrowserTaal({ hasWindow: true, language: 'it-IT' })).toBe('en');
    expect(bepaalBrowserTaal({ hasWindow: true, language: 'ja' })).toBe('en');
    expect(bepaalBrowserTaal({ hasWindow: true, languages: ['de-DE', 'nl-NL'] })).toBe('en');
    expect(bepaalBrowserTaal({ hasWindow: true, language: '' })).toBe('en');

    // SSR / Node zonder window valt veilig terug op standaardtaal 'nl'
    expect(bepaalBrowserTaal({ hasWindow: false })).toBe('nl');
  });

  it('8. Initiele taal van het beginscherm & webmelding volgt browsertaal zonder voorkeur, maar respecteert opgeslagen voorkeur', () => {
    // Zonder opgeslagen voorkeur in browser -> browsertaal (NL / FR / EN)
    expect(
      bepaalInitieleAppTaal({
        opgeslagenTaal: null,
        browserOpties: { hasWindow: true, language: 'nl-NL' },
      })
    ).toBe('nl');
    expect(
      bepaalInitieleAppTaal({
        opgeslagenTaal: null,
        browserOpties: { hasWindow: true, language: 'fr-FR' },
      })
    ).toBe('fr');
    expect(
      bepaalInitieleAppTaal({
        opgeslagenTaal: null,
        browserOpties: { hasWindow: true, language: 'de-DE' },
      })
    ).toBe('en');

    // Met expliciete opgeslagen voorkeur -> opgeslagen voorkeur wint altijd
    expect(
      bepaalInitieleAppTaal({
        opgeslagenTaal: 'nl',
        browserOpties: { hasWindow: true, language: 'en-US' },
      })
    ).toBe('nl');
    expect(
      bepaalInitieleAppTaal({
        opgeslagenTaal: 'fr',
        browserOpties: { hasWindow: true, language: 'nl-NL' },
      })
    ).toBe('fr');

    // WebUserNoticeModal rendert via I18nProvider in gedetecteerde taal (bijv. Duitse browser -> EN)
    const duitseBrowserTaal = bepaalInitieleAppTaal({
      opgeslagenTaal: null,
      browserOpties: { hasWindow: true, language: 'de-DE' },
    });
    const htmlDe = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: duitseBrowserTaal },
        createElement(WebUserNoticeModal, { omgevingOpties: maakWebEnv() })
      )
    );
    expect(htmlDe).toContain(enVertalingen.webMelding?.titel ?? '');
    expect(htmlDe).toContain(
      (enVertalingen.webMelding?.akkoordKnop ?? '').replace(/&/g, '&amp;')
    );

    const franseBrowserTaal = bepaalInitieleAppTaal({
      opgeslagenTaal: null,
      browserOpties: { hasWindow: true, language: 'fr-FR' },
    });
    const htmlFr = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: franseBrowserTaal },
        createElement(WebUserNoticeModal, { omgevingOpties: maakWebEnv() })
      )
    );
    expect(htmlFr).toContain(frVertalingen.webMelding?.titel ?? '');
  });
});
