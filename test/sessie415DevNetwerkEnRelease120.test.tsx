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

  describe('1. Netwerk-testknop en -paneel uitsluitend in developer-modus', () => {
    it('verbergt de netwerk-testknop en blokkeert het netwerkpaneel wanneer developer-modus uitstaat', () => {
      const geslotenHtml = renderToStaticMarkup(<App initieleTab="spelen" />);
      expect(geslotenHtml).not.toContain('data-testid="network-test-toggle-btn"');
      expect(geslotenHtml).not.toContain('Netwerk-test');
      expect(geslotenHtml).not.toContain('data-testid="network-panel"');

      // Ook een directe opening via initieleNetworkPanelOpen mag niets tonen voor reguliere gebruikers
      const geforceerdHtml = renderToStaticMarkup(
        <App initieleTab="spelen" initieleNetworkPanelOpen={true} />
      );
      expect(geforceerdHtml).not.toContain('data-testid="network-test-toggle-btn"');
      expect(geforceerdHtml).not.toContain('data-testid="network-panel"');
    });

    it('toont de netwerk-testknop en opent het netwerkpaneel wanneer developer-modus aanstaat', () => {
      setDevBiddingTraceEnabled(true);
      const geslotenHtml = renderToStaticMarkup(<App initieleTab="spelen" />);
      expect(geslotenHtml).toContain('data-testid="network-test-toggle-btn"');
      expect(geslotenHtml).toContain('Netwerk-test');
      expect(geslotenHtml).not.toContain('data-testid="network-panel"');

      const openHtml = renderToStaticMarkup(
        <App initieleTab="spelen" initieleNetworkPanelOpen={true} />
      );
      expect(openHtml).toContain('data-testid="network-panel"');
    });
  });

  describe('2. Release-notities Alpha 1.2.0 & compacte historie Alpha 1.1.0 (NL / EN / FR)', () => {
    it('stelt versiegegevens in op Alpha 1.2.0 (sessie 415) met 6 highlights en vorige versie Alpha 1.1.0', () => {
      expect(APP_SESSION).toBeGreaterThanOrEqual(415);
      expect(APP_VERSION).toBe('Alpha 1.2.0');
      expect(APP_RELEASE_NUMBER).toBe('1.2.0');
      expect(RELEASE_NOTES.version).toBe('1.2.0');
      expect(RELEASE_NOTES.displayVersion).toBe('Alpha 1.2.0');

      for (const taal of ['nl', 'en', 'fr'] as const) {
        const notes = getReleaseNotes(taal);
        expect(notes.version).toBe('1.2.0');
        expect(notes.displayVersion).toBe('Alpha 1.2.0');
        expect(notes.highlights).toHaveLength(6);
        expect(notes.previousVersions).toContain('Alpha 1.1.0');
      }
    });

    it('toont in Over → Nieuw in 1.2.0 de compacte wijzigingslijst en Alpha 1.1.0 als korte regel zonder oude 1.1.0-highlights', () => {
      const nlHtml = renderToStaticMarkup(
        <App initieleTab="over" initieleOverSubTab="vernieuwingen" />
      );
      expect(nlHtml).toContain('data-testid="over-vernieuwingen-sectie"');
      expect(nlHtml).toContain('Alpha 1.2.0');
      expect(nlHtml).toContain('7×5');
      expect(nlHtml).toContain('clamp()');
      expect(nlHtml).toContain('Fullscreen');
      expect(nlHtml).toContain('.pbn');
      expect(nlHtml).toContain('developer-modus');
      expect(nlHtml).toContain('data-testid="over-versiehistorie"');
      expect(nlHtml).toContain('Alpha 1.1.0');
      // Oude 1.1.0-highlights staan niet langer opgesomd
      expect(nlHtml).not.toContain('Eigen conventies via JSON');
      expect(nlHtml).not.toContain('Biedermeijer Rood');

      // i18n pariteit
      const nlKeysOver = Object.keys(nlVertalingen.overScherm).sort();
      expect(Object.keys(enVertalingen.overScherm ?? {}).sort()).toEqual(nlKeysOver);
      expect(Object.keys(frVertalingen.overScherm ?? {}).sort()).toEqual(nlKeysOver);
    });
  });
});
