import { createElement } from 'react';
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import App, { type AppProps } from '../src/App';
import { verzamelAlphaFeedbackContext } from '../src/ui/components/AlphaFeedbackModal';
import { stelActieveTaalIn } from '../src/i18n';
import {
  APP_SESSION,
  APP_VERSION,
  APP_RELEASE_NUMBER,
  APP_BUILD_DATE,
  getFormattedVersion,
} from '../src/config/version';

describe('Sessie 526 — Centrale versieconfiguratie & release-versieweergave (B17, NL/EN/FR)', () => {
  it('definieert geldige sessie en versienummers voor Alpha 2.0.0', () => {
    expect(APP_SESSION).toBe(526);
    expect(APP_VERSION).toBe('Alpha 2.0.0');
    expect(APP_RELEASE_NUMBER).toBe('2.0.0');
    expect(APP_BUILD_DATE).toBe('2027-01-02');
  });

  it('formatteert het schone release-versielabel in alle drie de talen (NL, EN, FR)', () => {
    expect(getFormattedVersion('nl')).toBe('Versie: Alpha 2.0.0 (2027-01-02)');
    expect(getFormattedVersion('en')).toBe('Version: Alpha 2.0.0 (2027-01-02)');
    expect(getFormattedVersion('fr')).toBe('Version : Alpha 2.0.0 (2027-01-02)');
    expect(getFormattedVersion('nl')).toBe(`Versie: ${APP_VERSION} (${APP_BUILD_DATE})`);
  });

  it('toont de schone Alpha 2.0.0 versie op het Over-scherm en behoudt APP_VERSION in feedbackcontext', () => {
    try {
      stelActieveTaalIn('nl');
      const nlHtml = renderToStaticMarkup(createElement<AppProps>(App, { initieleTab: 'over' }));
      expect(nlHtml).toContain('data-testid="app-version-badge"');
      expect(nlHtml).toContain('Versie: Alpha 2.0.0 (2027-01-02)');
      expect(nlHtml).not.toContain('Alpha 2.0.0-dev.');

      stelActieveTaalIn('en');
      const enHtml = renderToStaticMarkup(createElement<AppProps>(App, { initieleTab: 'over' }));
      expect(enHtml).toContain('Version: Alpha 2.0.0 (2027-01-02)');

      stelActieveTaalIn('fr');
      const frHtml = renderToStaticMarkup(createElement<AppProps>(App, { initieleTab: 'over' }));
      expect(frHtml).toContain('Version : Alpha 2.0.0 (2027-01-02)');

      expect(verzamelAlphaFeedbackContext().versie).toBe('Alpha 2.0.0');
    } finally {
      stelActieveTaalIn('nl');
    }
  });
});
