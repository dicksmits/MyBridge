import { createElement } from 'react';
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider } from '../src/i18n';
import App, { type AppProps } from '../src/App';
import { APP_VERSION, APP_RELEASE_NUMBER, APP_SESSION } from '../src/config/version';
import { getLocalizedReleaseNotes } from '../src/data/releaseNotes';
import { TdCompetitionsPanel } from '../src/components/TdCompetitionsPanel';

describe('Sessie 526 — Alpha 2.0.0 release, Over & Credits en contextuele helps', () => {
  it('heeft APP_VERSION Alpha 2.0.0 en bewaart Alpha 1.2.0 als ingeklapte changelog', () => {
    expect(APP_SESSION).toBe(526);
    expect(APP_VERSION).toBe('Alpha 2.0.0');
    expect(APP_RELEASE_NUMBER).toBe('2.0.0');

    const nl = getLocalizedReleaseNotes('nl');
    expect(nl.previousVersions).toContain('Alpha 1.2.0');
    expect(nl.archivedChangelogs.some((a) => a.version === 'Alpha 1.2.0')).toBe(true);
    expect(nl.highlights.some((h) => h.id === 'online-tournaments-td')).toBe(true);
  });

  it('toont Alpha 2.0.0 en de ingeklapte eerdere changelog op het Over-scherm', () => {
    const html = renderToStaticMarkup(
      createElement<AppProps>(App, {
        initieleTab: 'over',
        initieleOverSubTab: 'vernieuwingen',
      })
    );
    expect(html).toContain('Alpha 2.0.0');
    expect(html).toContain('data-testid="over-archived-changelog-alpha-1.2.0"');
  });

  it('toont compacte ?-help in TdCompetitionsPanel', () => {
    const html = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: 'nl' },
        createElement(TdCompetitionsPanel, {
          workerUrl: 'https://worker.example.test',
          tdToken: 'tdk_526',
        })
      )
    );
    expect(html).toContain('data-testid="td-competitions-help"');
  });
});
