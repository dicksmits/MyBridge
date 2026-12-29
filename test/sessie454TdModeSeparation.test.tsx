import { createElement } from 'react';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { TdDashboard, type TdTableInvites } from '../src/components/TdDashboard';

const sampleInvites: TdTableInvites = {
  tableId: 'T1',
  invites: {
    N: { tableId: 'T1', role: 'N', token: 'tok_n', name: 'Anna' },
    O: { tableId: 'T1', role: 'O', token: 'tok_o', name: 'Ben' },
    Z: { tableId: 'T1', role: 'Z', token: 'tok_z', name: 'Cora' },
    W: { tableId: 'T1', role: 'W', token: 'tok_w', name: 'Dirk' },
  },
};

describe('Sessie 454 — Strenge scheiding Online flowchart vs. Fysieke zaalmodus (Deel 3/3)', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
  });

  afterEach(() => {
    stelActieveTaalIn('nl');
  });

  it('1. mount in online flowchart-modus geen enkele oude zaalsectie, samenvatting, spellenbalk of QR-card', () => {
    const html = renderToStaticMarkup(
      createElement(I18nProvider, {
        initieleTaal: 'nl',
        children: createElement(TdDashboard, {
          initialWorkerUrl: 'https://worker.test',
          initialTournamentId: 'online-454',
          initialTdToken: 'td-tok-454',
          initialMode: 'online',
          initialStatus: { title: 'Online Drive', status: 'RUNNING', mode: 'online' },
          initialInvites: sampleInvites,
          initialTableInvites: [sampleInvites],
        }),
      })
    );

    expect(html).toContain('data-testid="td-online-tournament-panel"');
    expect(html).toContain('data-testid="td-7step-stepper"');
    expect(html).toContain('data-testid="td-debug-panel"');

    // Geen enkele dubbele/oude zaalsectie of QR-card mag nog in de DOM zitten
    expect(html).not.toContain('data-testid="td-status-movement"');
    expect(html).not.toContain('data-testid="td-boards-count"');
    expect(html).not.toContain('data-testid="td-generate-round-btn"');
    expect(html).not.toContain('data-testid="td-invites-panel"');
    expect(html).not.toContain('data-testid="td-invites-by-table-panel"');
  });

  it('2. houdt de fysieke zaalmodus met QR-codes per tafel/windrichting volledig intact', () => {
    const html = renderToStaticMarkup(
      createElement(I18nProvider, {
        initieleTaal: 'nl',
        children: createElement(TdDashboard, {
          initialWorkerUrl: 'https://worker.test',
          initialTournamentId: 'zaal-454',
          initialTdToken: 'td-tok-454',
          initialMode: 'physical',
          initialStatus: { title: 'Clubavond Zaal', status: 'active', mode: 'physical' },
          initialInvites: sampleInvites,
          initialTableInvites: [sampleInvites],
        }),
      })
    );

    expect(html).toContain('data-testid="td-invites-panel"');
    expect(html).toContain('data-testid="td-invites-by-table-panel"');
    expect(html).toContain('data-testid="td-status-movement"');
    expect(html).toContain('data-testid="td-boards-count"');
    expect(html).not.toContain('data-testid="td-online-tournament-panel"');
    expect(html).not.toContain('data-testid="td-7step-stepper"');
  });

  it('3. lekt nooit fysieke QR-panelen door bij een online status zonder initialMode', () => {
    const html = renderToStaticMarkup(
      createElement(I18nProvider, {
        initieleTaal: 'nl',
        children: createElement(TdDashboard, {
          initialWorkerUrl: 'https://worker.test',
          initialTournamentId: 'online-legacy-454',
          initialTdToken: 'td-tok-454',
          initialStatus: { title: 'Online Legacy', status: 'active', mode: 'online' },
          initialInvites: sampleInvites,
          initialTableInvites: [sampleInvites],
        }),
      })
    );

    expect(html).not.toContain('data-testid="td-invites-panel"');
    expect(html).not.toContain('data-testid="td-invites-by-table-panel"');
  });
});
