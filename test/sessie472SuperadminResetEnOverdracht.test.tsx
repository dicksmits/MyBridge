import { createElement } from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { stelActieveTaalIn } from '../src/i18n';
import {
  fetchSuperadminTournaments,
  resetSuperadminTdPassword,
  transferSuperadminTournament,
} from '../src/network/superadminClient';
import { SuperadminTdPanel } from '../src/ui/components/SuperadminTdPanel';
import { TdDashboard } from '../src/components/TdDashboard';

describe('Sessie 472 — Superadmin wachtwoord-reset & toernooi-overdracht', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
  });

  it('1. resetSuperadminTdPassword ondersteunt zowel server-gegenereerd als client-verzonden wachtwoord', async () => {
    const calls: Array<{ url: string; method: string; adminKey: string | null; body: unknown }> = [];
    const mockFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      calls.push({
        url: String(input),
        method: init?.method ?? 'GET',
        adminKey: headers.get('X-Admin-Key'),
        body: init?.body ? JSON.parse(String(init.body)) : undefined,
      });
      return new Response(
        JSON.stringify({ ok: true, temporaryPassword: 'ServerReset!42' }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });

    const res = await resetSuperadminTdPassword('td-alpha', 'ClientPass!99', {
      workerUrl: 'https://worker.test',
      adminKey: 'admin-key-472',
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    expect(res).toEqual({ ok: true, password: 'ServerReset!42' });
    expect(calls).toEqual([
      {
        url: 'https://worker.test/superadmin/tds/td-alpha/reset-password',
        method: 'POST',
        adminKey: 'admin-key-472',
        body: { password: 'ClientPass!99' },
      },
    ]);
  });

  it('2. fetchSuperadminTournaments haalt toernooien op met X-Admin-Key en normaliseert velden', async () => {
    const calls: Array<{ url: string; method: string; adminKey: string | null }> = [];
    const mockFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      calls.push({
        url: String(input),
        method: init?.method ?? 'GET',
        adminKey: headers.get('X-Admin-Key'),
      });
      return new Response(
        JSON.stringify({
          ok: true,
          tournaments: [
            {
              id: 't-100',
              title: 'Clubavond Noord',
              date: '2026-12-31',
              status: 'OPEN',
              tdId: 'td-1',
              tdName: 'Piet TD',
            },
            {
              tournamentId: 't-101',
              name: 'Zaterdag Drive',
              createdAt: '2026-12-30T19:00:00.000Z',
              status: 'RUNNING',
              owner: { tdId: 'td-2', name: 'Marie TD', email: 'marie@club.nl' },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });

    const list = await fetchSuperadminTournaments({
      workerUrl: 'https://worker.test',
      adminKey: 'admin-key-472',
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    expect(calls).toEqual([
      {
        url: 'https://worker.test/superadmin/tournaments',
        method: 'GET',
        adminKey: 'admin-key-472',
      },
    ]);
    expect(list).toHaveLength(2);
    expect(list[0]).toMatchObject({
      id: 't-100',
      title: 'Clubavond Noord',
      date: '2026-12-31',
      status: 'OPEN',
      tdId: 'td-1',
      tdName: 'Piet TD',
    });
    expect(list[1]).toMatchObject({
      id: 't-101',
      title: 'Zaterdag Drive',
      date: '2026-12-30T19:00:00.000Z',
      status: 'RUNNING',
      tdId: 'td-2',
      tdName: 'Marie TD',
      tdEmail: 'marie@club.nl',
    });
  });

  it('3. transferSuperadminTournament verstuurt POST /superadmin/tournaments/:id/transfer met { newTdId }', async () => {
    const calls: Array<{ url: string; method: string; adminKey: string | null; body: unknown }> = [];
    const mockFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      calls.push({
        url: String(input),
        method: init?.method ?? 'GET',
        adminKey: headers.get('X-Admin-Key'),
        body: init?.body ? JSON.parse(String(init.body)) : undefined,
      });
      return new Response(
        JSON.stringify({
          ok: true,
          tournament: { id: 't-100', title: 'Clubavond Noord', status: 'OPEN', tdId: 'td-2' },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });

    const result = await transferSuperadminTournament('t-100', 'td-2', {
      workerUrl: 'https://worker.test',
      adminKey: 'admin-key-472',
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    expect(result.ok).toBe(true);
    expect(result.tournament?.tdId).toBe('td-2');
    expect(calls).toEqual([
      {
        url: 'https://worker.test/superadmin/tournaments/t-100/transfer',
        method: 'POST',
        adminKey: 'admin-key-472',
        body: { newTdId: 'td-2' },
      },
    ]);
  });

  it('4. TD-inlogscherm toont de subtiele wachtwoord-vergeten melding direct onder het wachtwoordveld (NL/EN/FR)', () => {
    stelActieveTaalIn('nl');
    const nlHtml = renderToStaticMarkup(createElement(TdDashboard));
    expect(nlHtml).toContain('data-testid="td-forgot-password-note"');
    expect(nlHtml).toContain('Wachtwoord vergeten? Neem contact op met de beheerder voor een nieuwe code.');
    const pwIndex = nlHtml.indexOf('data-testid="td-login-password-input"');
    const noteIndex = nlHtml.indexOf('data-testid="td-forgot-password-note"');
    const submitIndex = nlHtml.indexOf('data-testid="td-login-submit-btn"');
    expect(pwIndex).toBeGreaterThan(-1);
    expect(noteIndex).toBeGreaterThan(pwIndex);
    expect(noteIndex).toBeLessThan(submitIndex);

    stelActieveTaalIn('en');
    const enHtml = renderToStaticMarkup(createElement(TdDashboard));
    expect(enHtml).toContain('Forgot your password?');

    stelActieveTaalIn('fr');
    const frHtml = renderToStaticMarkup(createElement(TdDashboard));
    expect(frHtml).toContain('Mot de passe oublié');
  });

  it('5. SuperadminTdPanel ondersteunt een blok voor toernooi-overdracht met dropdown en Draag over knop (NL/EN/FR)', () => {
    const initialTds = [
      { tdId: 'td-1', email: 'piet@club.nl', name: 'Piet TD' },
      { tdId: 'td-2', email: 'marie@club.nl', name: 'Marie TD' },
    ];
    const initialTournaments = [
      {
        id: 't-100',
        title: 'Clubavond Noord',
        date: '2026-12-31',
        status: 'OPEN',
        tdId: 'td-1',
        tdName: 'Piet TD',
      },
    ];

    stelActieveTaalIn('nl');
    const nlHtml = renderToStaticMarkup(
      createElement(SuperadminTdPanel, {
        onExit: () => {},
        initialAdminKey: 'unlocked-test-key',
        initialTds,
        initialTournaments,
      })
    );
    expect(nlHtml).toContain('data-testid="superadmin-reset-btn-td-1"');
    expect(nlHtml).toContain('Reset wachtwoord');
    expect(nlHtml).toContain('data-testid="superadmin-tournaments-section"');
    expect(nlHtml).toContain('Toernooien beheren / overdragen');
    expect(nlHtml).toContain('Clubavond Noord');
    expect(nlHtml).toContain('2026-12-31');
    expect(nlHtml).toContain('OPEN');
    expect(nlHtml).toContain('Piet TD');
    expect(nlHtml).toContain('data-testid="superadmin-transfer-select-t-100"');
    expect(nlHtml).toContain('data-testid="superadmin-transfer-btn-t-100"');
    expect(nlHtml).toContain('Draag over');

    stelActieveTaalIn('en');
    const enHtml = renderToStaticMarkup(
      createElement(SuperadminTdPanel, {
        onExit: () => {},
        initialAdminKey: 'unlocked-test-key',
        initialTds,
        initialTournaments,
      })
    );
    expect(enHtml).toContain('Manage / transfer tournaments');
    expect(enHtml).toContain('Transfer');

    stelActieveTaalIn('fr');
    const frHtml = renderToStaticMarkup(
      createElement(SuperadminTdPanel, {
        onExit: () => {},
        initialAdminKey: 'unlocked-test-key',
        initialTds,
        initialTournaments,
      })
    );
    expect(frHtml).toContain('Gérer / transférer les tournois');
    expect(frHtml).toContain('Transférer');
  });
});
