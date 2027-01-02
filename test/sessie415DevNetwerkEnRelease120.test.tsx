import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import App from '../src/App';
import { stelActieveTaalIn } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import { APP_SESSION, APP_VERSION, APP_RELEASE_NUMBER } from '../src/config/version';
import { RELEASE_NOTES, getReleaseNotes } from '../src/data/releaseNotes';
import { setDevBiddingTraceEnabled } from '../src/utils/devMode';

describe('Sessie 415 — Netwerk-test achter dev-modus & release-notities Alpha 1.2.0', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
    setDevBiddingTraceEnabled(false);
  });

  afterEach(() => {
    stelActieveTaalIn('nl');
    setDevBiddingTraceEnabled(false);
  });

  describe('1. (Sessie 432) Ontkoppelde netwerk-testknop en -modal verwijderd van hoofdscherm', () => {
    it('toont de netwerk-testknop en losse modal nooit wanneer developer-modus uitstaat', () => {
      const geslotenHtml = renderToStaticMarkup(<App initieleTab="spelen" />);
      expect(geslotenHtml).not.toContain('data-testid="network-test-toggle-btn"');
      expect(geslotenHtml).not.toContain('Netwerk-test');
      expect(geslotenHtml).not.toContain('data-testid="network-panel"');
      expect(geslotenHtml).not.toContain('data-testid="footer-td-dashboard-btn"');
    });

    it('toont in developer-modus geen footer TD-knop (Sessie 450) en geen ontkoppelde netwerk-testknop of modal', () => {
      setDevBiddingTraceEnabled(true);
      const devHtml = renderToStaticMarkup(<App initieleTab="spelen" />);
      expect(devHtml).not.toContain('data-testid="network-test-toggle-btn"');
      expect(devHtml).not.toContain('Netwerk-test');
      expect(devHtml).not.toContain('data-testid="network-panel"');
      expect(devHtml).not.toContain('data-testid="footer-td-dashboard-btn"');
    });
  });

  describe('2. Release-notities Alpha 2.0.0 & compacte historie Alpha 1.2.0 / 1.1.0 (NL / EN / FR)', () => {
    it('stelt versiegegevens in op Alpha 2.0.0 (sessie >= 526) en bewaart Alpha 1.2.0 en 1.1.0 als vorige versies', () => {
      expect(APP_SESSION).toBeGreaterThanOrEqual(526);
      expect(APP_VERSION).toBe('Alpha 2.0.0');
      expect(APP_RELEASE_NUMBER).toBe('2.0.0');
      expect(RELEASE_NOTES.version).toBe('2.0.0');
      expect(RELEASE_NOTES.displayVersion).toBe('Alpha 2.0.0');

      for (const taal of ['nl', 'en', 'fr'] as const) {
        const notes = getReleaseNotes(taal);
        expect(notes.version).toBe('2.0.0');
        expect(notes.displayVersion).toBe('Alpha 2.0.0');
        expect(notes.highlights.length).toBeGreaterThanOrEqual(6);
        expect(notes.previousVersions).toContain('Alpha 1.2.0');
        expect(notes.previousVersions).toContain('Alpha 1.1.0');
      }
    });

    it('toont in Over → Nieuw in 2.0.0 de actuele wijzigingslijst en Alpha 1.2.0 als ingeklapte historie', () => {
      const nlHtml = renderToStaticMarkup(
        <App initieleTab="over" initieleOverSubTab="vernieuwingen" />
      );
      expect(nlHtml).toContain('data-testid="over-vernieuwingen-sectie"');
      expect(nlHtml).toContain('Alpha 2.0.0');
      expect(nlHtml).toContain('data-testid="over-versiehistorie"');
      expect(nlHtml).toContain('Alpha 1.2.0');
      expect(nlHtml).toContain('Alpha 1.1.0');

      // i18n pariteit
      const nlKeysOver = Object.keys(nlVertalingen.overScherm).sort();
      expect(Object.keys(enVertalingen.overScherm ?? {}).sort()).toEqual(nlKeysOver);
      expect(Object.keys(frVertalingen.overScherm ?? {}).sort()).toEqual(nlKeysOver);
    });
  });
});
