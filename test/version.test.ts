import { createElement } from 'react';
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import App, { type AppProps } from '../src/App';
import { verzamelAlphaFeedbackContext } from '../src/ui/components/AlphaFeedbackModal';
import { stelActieveTaalIn } from '../src/i18n';
import {
  APP_SESSION,
  APP_VERSION,
  APP_BUILD_DATE,
  getFormattedVersion,
} from '../src/config/version';

describe('Sessie 396 — Centrale versieconfiguratie & dev-versieweergave (B17, NL/EN/FR)', () => {
  it('definieert geldige sessie en versienummers zonder APP_VERSION te wijzigen', () => {
    expect(APP_SESSION).toBe(396);
    expect(APP_VERSION).toBe('Alpha 1.0.0');
    expect(APP_BUILD_DATE).toBe('2026-12-17');
  });

  it('formatteert het dev-versielabel met -dev.${APP_SESSION} in alle drie de talen (NL, EN, FR)', () => {
    expect(getFormattedVersion('nl')).toBe('Versie: Alpha 1.0.0-dev.396 (2026-12-17)');
    expect(getFormattedVersion('en')).toBe('Version: Alpha 1.0.0-dev.396 (2026-12-17)');
    expect(getFormattedVersion('fr')).toBe('Version : Alpha 1.0.0-dev.396 (2026-12-17)');
    expect(getFormattedVersion('nl')).toBe(
      `Versie: ${APP_VERSION}-dev.${APP_SESSION} (${APP_BUILD_DATE})`
    );
  });

  it('toont -dev.${APP_SESSION} op het Over-scherm en behoudt APP_VERSION in feedbackcontext', () => {
    try {
      stelActieveTaalIn('nl');
      const nlHtml = renderToStaticMarkup(createElement<AppProps>(App, { initieleTab: 'over' }));
      expect(nlHtml).toContain('data-testid="app-version-badge"');
      expect(nlHtml).toContain('Versie: Alpha 1.0.0-dev.396 (2026-12-17)');

      stelActieveTaalIn('en');
      const enHtml = renderToStaticMarkup(createElement<AppProps>(App, { initieleTab: 'over' }));
      expect(enHtml).toContain('Version: Alpha 1.0.0-dev.396 (2026-12-17)');

      stelActieveTaalIn('fr');
      const frHtml = renderToStaticMarkup(createElement<AppProps>(App, { initieleTab: 'over' }));
      expect(frHtml).toContain('Version : Alpha 1.0.0-dev.396 (2026-12-17)');

      expect(verzamelAlphaFeedbackContext().versie).toBe('Alpha 1.0.0');
    } finally {
      stelActieveTaalIn('nl');
    }
  });
});
