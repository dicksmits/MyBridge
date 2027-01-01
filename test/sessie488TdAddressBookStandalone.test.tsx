import { createElement } from 'react';
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider } from '../src/i18n';
import { TdDashboard } from '../src/components/TdDashboard';

describe('Sessie 488 — Lokaal TD-adresboek los van Geavanceerd / Debug', () => {
  it('toont het TD-adresboek als eigen kaart buiten het debug-paneel met alle 4 tabs', () => {
    const html = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: 'nl' },
        createElement(TdDashboard, {
          initialWorkerUrl: 'https://worker.example.test',
          initialTdSession: {
            tdToken: 'tdk_488',
            tdId: 'td-488',
          },
        })
      )
    );

    const abIdx = html.indexOf('data-testid="td-addressbook-panel"');
    const debugIdx = html.indexOf('data-testid="td-debug-panel"');
    expect(abIdx).toBeGreaterThan(-1);
    expect(debugIdx).toBeGreaterThan(-1);
    // Het adresboek staat als eigen sectie VÓÓR (en dus buiten) het debug-paneel
    expect(abIdx).toBeLessThan(debugIdx);

    expect(html).toContain('data-testid="td-addressbook-tab-players"');
    expect(html).toContain('data-testid="td-addressbook-tab-pairs"');
    expect(html).toContain('data-testid="td-addressbook-tab-groups"');
    expect(html).toContain('data-testid="td-addressbook-tab-backup"');
  });
});
