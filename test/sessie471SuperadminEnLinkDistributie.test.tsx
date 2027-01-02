import { createElement } from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import App, { type AppProps } from '../src/App';
import { stelActieveTaalIn } from '../src/i18n';
import {
  buildPairLinksOverviewText,
  buildSafeMailtoUrl,
  createSuperadminTd,
  deleteSuperadminTd,
  fetchSuperadminTds,
  generateSecurePassword,
  isSuperadminQueryActive,
  removeSuperadminFromSearch,
  resetSuperadminTdPassword,
  resolvePairEmailsFromAddressBook,
} from '../src/network/superadminClient';
import { SuperadminTdPanel } from '../src/ui/components/SuperadminTdPanel';
import { TdDashboard } from '../src/components/TdDashboard';
import { TdOnlineTournamentPanel } from '../src/components/TdOnlineTournamentPanel';
import { TdAddressBookPlayersSection } from '../src/components/TdAddressBookPlayersSection';
import {
  TD_ADDRESS_BOOK_STORAGE_KEY,
  createEmptyTdAddressBook,
  exportTdAddressBookJson,
  importTdAddressBookJson,
  upsertTdAddressBookPlayer,
} from '../src/storage/tdAddressBook';

describe('Sessie 471 — Superadmin TD-beheer (?superadmin=1) & distributie van paar-links', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
    if (typeof window !== 'undefined') {
      try {
        window.localStorage?.clear();
        window.sessionStorage?.clear();
      } catch {
        // Ignore in SSR/node environment
      }
    }
  });

  it('1. detecteert ?superadmin=1 strikt en verwijdert de parameter netjes bij terugkeer', () => {
    expect(isSuperadminQueryActive('?superadmin=1')).toBe(true);
    expect(isSuperadminQueryActive('?foo=bar&superadmin=1')).toBe(true);
    expect(isSuperadminQueryActive('?superadmin=0')).toBe(false);
    expect(isSuperadminQueryActive('?superadmin=true')).toBe(false);
    expect(isSuperadminQueryActive('')).toBe(false);
    expect(removeSuperadminFromSearch('?superadmin=1')).toBe('');
    expect(removeSuperadminFromSearch('?foo=1&superadmin=1&bar=2')).toBe('?foo=1&bar=2');
  });

  it('2. opent SuperadminTdPanel alleen via ?superadmin=1 zonder zichtbare navigatieknop in normale app', () => {
    const normalHtml = renderToStaticMarkup(createElement<AppProps>(App, { initieleTab: 'spelen' }));
    expect(normalHtml).not.toContain('data-testid="superadmin-td-panel"');
    expect(normalHtml).not.toContain('superadmin=1');

    const superHtml = renderToStaticMarkup(
      createElement<AppProps>(App, { initieleUrlSearch: '?superadmin=1' })
    );
    expect(superHtml).toContain('data-testid="superadmin-td-panel"');
    expect(superHtml).toContain('data-testid="superadmin-admin-key-input"');
    expect(superHtml).toContain('data-testid="superadmin-back-to-app-btn"');
    expect(superHtml).not.toContain('data-testid="superadmin-td-list"');
  });

  it('3. fetchSuperadminTds, createSuperadminTd en deleteSuperadminTd sturen X-Admin-Key mee', async () => {
    const calls: Array<{ url: string; method: string; adminKey: string | null; body?: unknown }> = [];
    const mockFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      const url = String(input);
      const method = init?.method ?? 'GET';
      calls.push({
        url,
        method,
        adminKey: headers.get('X-Admin-Key'),
        body: init?.body ? JSON.parse(String(init.body)) : undefined,
      });
      if (method === 'GET') {
        return new Response(
          JSON.stringify({
            ok: true,
            tds: [{ tdId: 'td-1', email: 'td1@club.nl', name: 'Piet TD' }],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (method === 'POST') {
        return new Response(
          JSON.stringify({
            ok: true,
            td: { tdId: 'td-2', email: 'td2@club.nl', name: 'Marie TD' },
          }),
          { status: 201, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    const list = await fetchSuperadminTds({
      workerUrl: 'https://worker.test',
      adminKey: 'secret-admin',
      fetchImpl: mockFetch as unknown as typeof fetch,
    });
    expect(list).toHaveLength(1);
    expect(list[0].tdId).toBe('td-1');

    const created = await createSuperadminTd(
      { tdId: 'td-2', email: 'td2@club.nl', name: 'Marie TD', password: 'TempPassword!23' },
      {
        workerUrl: 'https://worker.test',
        adminKey: 'secret-admin',
        fetchImpl: mockFetch as unknown as typeof fetch,
      }
    );
    expect(created.tdId).toBe('td-2');

    await deleteSuperadminTd('td-2', {
      workerUrl: 'https://worker.test',
      adminKey: 'secret-admin',
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    expect(calls).toEqual([
      { url: 'https://worker.test/superadmin/tds', method: 'GET', adminKey: 'secret-admin', body: undefined },
      {
        url: 'https://worker.test/superadmin/tds',
        method: 'POST',
        adminKey: 'secret-admin',
        body: { tdId: 'td-2', email: 'td2@club.nl', name: 'Marie TD', password: 'TempPassword!23' },
      },
      {
        url: 'https://worker.test/superadmin/tds/td-2',
        method: 'DELETE',
        adminKey: 'secret-admin',
        body: undefined,
      },
    ]);
  });

  it('4. resetSuperadminTdPassword meldt ENDPOINT_NOT_AVAILABLE netjes bij 404/501', async () => {
    const mockFetch = vi.fn(
      async () => new Response(JSON.stringify({ error: 'Not found' }), { status: 404 })
    );
    const res = await resetSuperadminTdPassword('td-1', 'NewPass!99', {
      workerUrl: 'https://worker.test',
      adminKey: 'secret-admin',
      fetchImpl: mockFetch as unknown as typeof fetch,
    });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.code).toBe('ENDPOINT_NOT_AVAILABLE');
    }
  });

  it('5. generateSecurePassword maakt sterke wachtwoorden zonder verwarrende tekens', () => {
    const pw = generateSecurePassword(16);
    expect(pw.length).toBe(16);
    expect(/[0O1lI]/.test(pw)).toBe(false);
  });

  it('6. buildSafeMailtoUrl codeert subject/body veilig en weigert CRLF-injectie', () => {
    const url = buildSafeMailtoUrl({
      to: ['anna@club.nl', 'jan@club.nl'],
      subject: 'Link\r\nBcc: evil@x.com',
      body: 'Open https://example.test/?onlineTournament=t1&token=abc',
    });
    expect(url).toContain('mailto:anna%40club.nl,jan%40club.nl?subject=');
    expect(url).not.toContain('%0D');
    expect(url).not.toContain('%0A');
    expect(url).toContain(encodeURIComponent('https://example.test/?onlineTournament=t1&token=abc'));
    expect(buildSafeMailtoUrl({ to: [''], subject: 'Hi', body: 'Test' })).toBeNull();
  });

  it('7. resolvePairEmailsFromAddressBook vindt unieke e-mails voor beide spelers en driemanschappen', () => {
    const emails = resolvePairEmailsFromAddressBook(
      {
        version: 2,
        players: [
          { id: 'p1', name: 'Anna Vries', email: 'anna@club.nl', lastUsedIso: '2026-12-30T10:00:00.000Z' },
          { id: 'p2', name: 'Bram Bakker', email: 'bram@club.nl', lastUsedIso: '2026-12-30T10:00:00.000Z' },
          { id: 'p3', name: 'Cor Smit', email: 'ANNA@club.nl', lastUsedIso: '2026-12-30T10:00:00.000Z' },
        ],
        pairs: [],
        groups: [],
      },
      'anna vries',
      'Bram Bakker / Cor Smit'
    );
    expect(emails).toEqual(['anna@club.nl', 'bram@club.nl']);
  });

  it('8. buildPairLinksOverviewText maakt platte tekst met paarnummer, namen en link', () => {
    const text = buildPairLinksOverviewText({
      title: 'Clubavond Maandag',
      pairs: [
        { pairNumber: 1, names: 'Anna & Bram', link: 'https://app.test/?onlineTournament=t1&token=tok1' },
        { pairNumber: 2, names: 'Cees & Daan', link: 'https://app.test/?onlineTournament=t1&token=tok2' },
      ],
    });
    expect(text).toContain('Clubavond Maandag');
    expect(text).toContain('#1 — Anna & Bram: https://app.test/?onlineTournament=t1&token=tok1');
    expect(text).toContain('#2 — Cees & Daan: https://app.test/?onlineTournament=t1&token=tok2');
  });

  it('9. toont "Wachtwoord vergeten?" melding op het TD-inlogscherm (NL/EN/FR)', () => {
    stelActieveTaalIn('nl');
    const nlHtml = renderToStaticMarkup(createElement(TdDashboard));
    expect(nlHtml).toContain('data-testid="td-forgot-password-note"');
    expect(nlHtml).toContain('Wachtwoord vergeten? Neem contact op met de beheerder voor een nieuwe code.');

    stelActieveTaalIn('en');
    const enHtml = renderToStaticMarkup(createElement(TdDashboard));
    expect(enHtml).toContain('Forgot your password?');

    stelActieveTaalIn('fr');
    const frHtml = renderToStaticMarkup(createElement(TdDashboard));
    expect(frHtml).toContain('Mot de passe oublié');
  });

  it('10. TdOnlineTournamentPanel toont Mail paar, Kopieer overzicht en deelwaarschuwing in Stap 1', () => {
    const originalWindow = (globalThis as { window?: unknown }).window;
    const storageMap = new Map<string, string>();
    storageMap.set(
      TD_ADDRESS_BOOK_STORAGE_KEY,
      JSON.stringify({
        version: 2,
        players: [
          { id: 'p1', name: 'Anna', email: 'anna@club.nl', lastUsedIso: '2026-12-30T10:00:00.000Z' },
        ],
        pairs: [],
        groups: [],
      })
    );
    (globalThis as { window?: unknown }).window = {
      localStorage: {
        getItem: (k: string) => storageMap.get(k) ?? null,
        setItem: (k: string, v: string) => storageMap.set(k, v),
        removeItem: (k: string) => storageMap.delete(k),
        clear: () => storageMap.clear(),
      },
      location: { origin: 'https://mybridge.test', pathname: '/', search: '', hash: '' },
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => true,
    };
    try {
      const html = renderToStaticMarkup(
        createElement(TdOnlineTournamentPanel, {
          tournamentId: 't-471',
          tdToken: 'td-tok-471',
          workerUrl: 'https://worker.test',
          playerBaseUrl: 'https://mybridge.test',
          initialDetail: {
            id: 't-471',
            title: 'Testavond 471',
            format: 'MP',
            rounds: 3,
            boardsPerRound: 4,
            admissionMode: 'open',
            requiresJoinCode: false,
            status: 'OPEN',
            approvedCount: 2,
            registrations: [
              {
                id: 'pair-with-mail',
                pairId: 'pair-with-mail',
                playerName: 'Anna',
                partnerName: 'Bram',
                status: 'APPROVED',
              },
              {
                id: 'pair-no-mail',
                pairId: 'pair-no-mail',
                playerName: 'Zonder',
                partnerName: 'Mail',
                status: 'APPROVED',
              },
            ],
          },
        })
      );
      expect(html).toContain('data-testid="td-online-copy-all-pair-links-btn"');
      expect(html).toContain('data-testid="td-online-pair-links-warning"');
      expect(html).toContain('data-testid="td-online-mail-link-pair-with-mail"');
      expect(html).toContain('mailto:anna%40club.nl');
      expect(html).toContain('data-testid="td-online-mail-link-pair-no-mail"');
      expect(html).toMatch(/data-testid="td-online-mail-link-pair-no-mail"[^>]*disabled=""/);
    } finally {
      (globalThis as { window?: unknown }).window = originalWindow;
    }
  });

  it('11. SuperadminTdPanel rendert veilig zonder opgeslagen wachtwoord en ondersteunt NL/EN/FR', () => {
    stelActieveTaalIn('nl');
    const nlHtml = renderToStaticMarkup(
      createElement(SuperadminTdPanel, { onExit: () => {} })
    );
    expect(nlHtml).toContain('data-testid="superadmin-admin-key-input"');
    expect(nlHtml).toContain('X-Admin-Key');
    expect(nlHtml).toContain('Terug naar app');

    stelActieveTaalIn('en');
    const enHtml = renderToStaticMarkup(
      createElement(SuperadminTdPanel, { onExit: () => {} })
    );
    expect(enHtml).toContain('Back to app');

    stelActieveTaalIn('fr');
    const frHtml = renderToStaticMarkup(
      createElement(SuperadminTdPanel, { onExit: () => {} })
    );
    expect(frHtml).toContain('Retour à l’application');
  });

  it('12. upsertTdAddressBookPlayer bewaart, wijzigt en wist optioneel e-mailadres met JSON round-trip', () => {
    let book = createEmptyTdAddressBook();
    book = upsertTdAddressBookPlayer(book, { name: 'Piet Jansen', email: 'piet@club.nl' });
    book = upsertTdAddressBookPlayer(book, { name: 'Klaas Zonder' });
    expect(book.players.find((p) => p.name === 'Piet Jansen')?.email).toBe('piet@club.nl');
    expect(book.players.find((p) => p.name === 'Klaas Zonder')?.email).toBeUndefined();

    const piet = book.players.find((p) => p.name === 'Piet Jansen');
    book = upsertTdAddressBookPlayer(book, {
      id: piet?.id,
      name: 'Piet Jansen',
      email: 'nieuw@club.nl',
    });
    expect(book.players.find((p) => p.id === piet?.id)?.email).toBe('nieuw@club.nl');

    const json = exportTdAddressBookJson(book);
    const reimported = importTdAddressBookJson(json);
    expect(reimported.players.find((p) => p.name === 'Piet Jansen')?.email).toBe('nieuw@club.nl');
    expect(reimported.players.find((p) => p.name === 'Klaas Zonder')?.email).toBeUndefined();

    book = upsertTdAddressBookPlayer(book, {
      id: piet?.id,
      name: 'Piet Jansen',
      email: '',
    });
    expect(book.players.find((p) => p.id === piet?.id)?.email).toBeUndefined();
  });

  it('13. resolvePairEmailsFromAddressBook ondersteunt opzoeken op speler-ID naast naam', () => {
    const emails = resolvePairEmailsFromAddressBook(
      {
        version: 2,
        players: [
          { id: 'pl-1', name: 'A. Speler', email: 'a@b.nl', lastUsedIso: '2026-12-31T00:00:00.000Z' },
          { id: 'pl-2', name: 'C. Partner', email: 'c@d.nl', lastUsedIso: '2026-12-31T00:00:00.000Z' },
        ],
        pairs: [],
        groups: [],
      },
      'Andere Spelling',
      undefined,
      ['pl-1', 'pl-2']
    );
    expect(emails).toEqual(['a@b.nl', 'c@d.nl']);
  });

  it('14. TdAddressBookPlayersSection toont optioneel e-mailveld bij aanmaken en bewerken in NL/EN/FR', () => {
    const sampleBook = {
      version: 2 as const,
      players: [
        { id: 'pl-1', name: 'Anna Vries', email: 'anna@club.nl', lastUsedIso: '2026-12-31T00:00:00.000Z' },
        { id: 'pl-2', name: 'Bram Bakker', lastUsedIso: '2026-12-31T00:00:00.000Z' },
      ],
      pairs: [],
      groups: [],
    };
    stelActieveTaalIn('nl');
    const nlHtml = renderToStaticMarkup(
      createElement(TdAddressBookPlayersSection, {
        addressBook: sampleBook,
        onAddressBookChange: () => {},
      })
    );
    expect(nlHtml).toContain('data-testid="td-ab-player-name-input"');
    expect(nlHtml).toContain('data-testid="td-ab-player-email-input"');
    expect(nlHtml).toContain('E-mailadres');
    expect(nlHtml).toContain('anna@club.nl');
    expect(nlHtml).toContain('data-testid="td-ab-player-edit-pl-1"');

    stelActieveTaalIn('en');
    const enHtml = renderToStaticMarkup(
      createElement(TdAddressBookPlayersSection, {
        addressBook: sampleBook,
        onAddressBookChange: () => {},
      })
    );
    expect(enHtml).toContain('Email address');

    stelActieveTaalIn('fr');
    const frHtml = renderToStaticMarkup(
      createElement(TdAddressBookPlayersSection, {
        addressBook: sampleBook,
        onAddressBookChange: () => {},
      })
    );
    expect(frHtml).toContain('Adresse e-mail');
  });

  it('15. TdAddressBookPlayersSection koppelt live met Mail paar via buildSafeMailtoUrl', () => {
    let book = createEmptyTdAddressBook();
    book = upsertTdAddressBookPlayer(book, { name: 'Lisa', email: 'lisa@club.nl' });
    book = upsertTdAddressBookPlayer(book, { name: 'Mark', email: 'mark@club.nl' });
    const emails = resolvePairEmailsFromAddressBook(book, 'Lisa', 'Mark');
    const url = buildSafeMailtoUrl({
      to: emails,
      subject: 'Link',
      body: 'https://mybridge.test/?onlineTournament=t1&token=abc',
    });
    expect(url).toContain('mailto:lisa%40club.nl,mark%40club.nl?subject=');
  });
});
