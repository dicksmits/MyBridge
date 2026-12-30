import { createElement } from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import {
  TD_ADDRESS_BOOK_STORAGE_KEY,
  clearTdAddressBook,
  exportTdAddressBookJson,
  filterTdAddressBookPairs,
  importTdAddressBookJson,
  loadTdAddressBook,
  recordTdAddressBookPair,
  saveTdAddressBook,
} from '../src/storage/tdAddressBook';
import {
  PARTICIPANT_TOKENS_STORAGE_KEY,
  registerPairByTd,
  type OnlineTournamentDetail,
} from '../src/network/onlineTournamentClient';
import { TdOnlineTournamentPanel } from '../src/components/TdOnlineTournamentPanel';
import { TdDashboard } from '../src/components/TdDashboard';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

function makeJsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('Sessie 456 — TD handmatig paren inschrijven (by-td) & lokaal TD-adresboek', () => {
  const origWindow = globalThis.window;

  beforeEach(() => {
    stelActieveTaalIn('nl');
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: {
        localStorage: createMemoryStorage(),
        location: { hash: '', pathname: '/', origin: 'https://mybridge.test', search: '' },
        dispatchEvent: () => true,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      },
    });
  });

  afterEach(() => {
    stelActieveTaalIn('nl');
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: origWindow,
    });
    vi.restoreAllMocks();
  });

  it('1. registerPairByTd stuurt uitsluitend spelernamen naar POST /tournaments/:id/registrations/by-td met X-TD-Token en overschrijft geen lokaal participantToken', async () => {
    const calls: Array<{ url: string; method: string; headers: Record<string, string>; body: Record<string, unknown> }> = [];
    const mockFetch = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      calls.push({
        url: String(url),
        method: init?.method ?? 'GET',
        headers: (init?.headers ?? {}) as Record<string, string>,
        body: init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {},
      });
      return makeJsonResponse({
        ok: true,
        registration: {
          pairId: 'p-td-1',
          player1Name: 'Jan de Vries',
          player2Name: 'Mien Bakker',
          status: 'APPROVED',
        },
        participantToken: 'pt-secret-99',
        recoveryCode: 'REC-1234',
        participantLink: 'https://mybridge.test/?onlineTournament=t-456#pt=pt-secret-99',
      });
    });

    const res = await registerPairByTd(
      't-456',
      { player1Name: ' Jan de Vries ', player2Name: ' Mien Bakker ' },
      'td-tok-1',
      { workerUrl: 'https://worker.test', fetchImpl: mockFetch }
    );

    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe('https://worker.test/tournaments/t-456/registrations/by-td');
    expect(calls[0].method).toBe('POST');
    expect(calls[0].headers['X-TD-Token']).toBe('td-tok-1');
    expect(calls[0].body).toEqual({
      player1Name: 'Jan de Vries',
      player2Name: 'Mien Bakker',
    });

    expect(res.registration.pairId).toBe('p-td-1');
    expect(res.registration.status).toBe('APPROVED');
    expect(res.recoveryCode).toBe('REC-1234');
    expect(res.participantToken).toBe('pt-secret-99');
    expect(res.participantLink).toBe('https://mybridge.test/?onlineTournament=t-456#pt=pt-secret-99');

    // Mag het lokale participantToken van de TD-browser niet overschrijven
    expect(window.localStorage.getItem(PARTICIPANT_TOKENS_STORAGE_KEY)).toBeNull();
  });

  it('2. beheert het lokale TD-adresboek (record, dedupe, filter, export, import, clear) puur in localStorage', () => {
    let book = loadTdAddressBook();
    expect(book.players).toEqual([]);
    expect(book.pairs).toEqual([]);

    book = recordTdAddressBookPair(
      book,
      { player1Name: 'Anna Jansen', player2Name: 'Ben Pieters' },
      '2026-12-28T19:00:00.000Z'
    );
    book = recordTdAddressBookPair(
      book,
      { player1Name: 'anna jansen', player2Name: 'ben pieters' },
      '2026-12-30T20:00:00.000Z'
    );
    book = recordTdAddressBookPair(
      book,
      { player1Name: 'Cora Smit' },
      '2026-12-29T18:00:00.000Z'
    );
    saveTdAddressBook(book);

    const reloaded = loadTdAddressBook();
    expect(reloaded.players).toHaveLength(3);
    expect(reloaded.pairs).toHaveLength(2);
    expect(reloaded.pairs[0].lastUsedIso).toBe('2026-12-30T20:00:00.000Z');
    expect(window.localStorage.getItem(TD_ADDRESS_BOOK_STORAGE_KEY)).toContain('Anna');

    expect(filterTdAddressBookPairs(reloaded.pairs, 'cora')).toHaveLength(1);

    const exported = exportTdAddressBookJson(reloaded);
    clearTdAddressBook();
    expect(loadTdAddressBook().pairs).toHaveLength(0);

    const imported = importTdAddressBookJson(exported);
    expect(imported.players).toHaveLength(3);
    expect(imported.pairs).toHaveLength(2);

    expect(() => importTdAddressBookJson('{not-json')).toThrow();
    expect(() => importTdAddressBookJson('{"foo":1}')).toThrow('INVALID_ADDRESS_BOOK_JSON');
  });

  it('3. rendert "+ Paar toevoegen (door TD)" in Stap 1 & Stap 4 bij OPEN/CLOSED en verbergt het bij RUNNING/FINISHED', () => {
    const baseDetail: OnlineTournamentDetail = {
      id: 't-456',
      title: 'Club Drive',
      format: 'MP',
      rounds: 4,
      boardsPerRound: 4,
      admissionMode: 'open',
      requiresJoinCode: false,
      status: 'OPEN',
      approvedCount: 1,
      role: 'td',
      registrations: [
        { id: 'p-1', pairId: 'p-1', playerName: 'Anna', partnerName: 'Ben', status: 'APPROVED' },
      ],
    };

    const step1OpenHtml = renderToStaticMarkup(
      createElement(I18nProvider, {
        initieleTaal: 'nl',
        children: createElement(TdOnlineTournamentPanel, {
          workerUrl: 'https://worker.test',
          tournamentId: 't-456',
          tdToken: 'td-tok',
          initialDetail: baseDetail,
          initialStep: 1,
        }),
      })
    );
    expect(step1OpenHtml).toContain('data-testid="td-by-td-toggle-btn"');

    const step4ClosedHtml = renderToStaticMarkup(
      createElement(I18nProvider, {
        initieleTaal: 'nl',
        children: createElement(TdOnlineTournamentPanel, {
          workerUrl: 'https://worker.test',
          tournamentId: 't-456',
          tdToken: 'td-tok',
          initialDetail: { ...baseDetail, status: 'CLOSED' },
          initialStep: 4,
        }),
      })
    );
    expect(step4ClosedHtml).toContain('data-testid="td-step4-add-pair-btn"');

    const step1RunningHtml = renderToStaticMarkup(
      createElement(I18nProvider, {
        initieleTaal: 'nl',
        children: createElement(TdOnlineTournamentPanel, {
          workerUrl: 'https://worker.test',
          tournamentId: 't-456',
          tdToken: 'td-tok',
          initialDetail: { ...baseDetail, status: 'RUNNING' },
          initialStep: 1,
        }),
      })
    );
    expect(step1RunningHtml).not.toContain('data-testid="td-by-td-toggle-btn"');

    const step4FinishedHtml = renderToStaticMarkup(
      createElement(I18nProvider, {
        initieleTaal: 'nl',
        children: createElement(TdOnlineTournamentPanel, {
          workerUrl: 'https://worker.test',
          tournamentId: 't-456',
          tdToken: 'td-tok',
          initialDetail: { ...baseDetail, status: 'FINISHED' },
          initialStep: 4,
        }),
      })
    );
    expect(step4FinishedHtml).not.toContain('data-testid="td-step4-add-pair-btn"');
  });

  it('4. toont lokale adresboekbeheerknoppen (export, import, wis) in het dichtgeklapte debug-paneel van TdDashboard', () => {
    const dashHtml = renderToStaticMarkup(
      createElement(I18nProvider, {
        initieleTaal: 'nl',
        children: createElement(TdDashboard, {
          initialWorkerUrl: 'https://worker.test',
          initialTournamentId: 't-456',
          initialTdToken: 'td-tok',
          initialMode: 'online',
          initialStatus: { title: 'Club Drive', status: 'OPEN', mode: 'online' },
        }),
      })
    );
    expect(dashHtml).toContain('data-testid="td-debug-panel"');
    expect(dashHtml).toContain('data-testid="td-addressbook-export-btn"');
    expect(dashHtml).toContain('data-testid="td-addressbook-import-btn"');
    expect(dashHtml).toContain('data-testid="td-addressbook-clear-btn"');
  });

  it('5. houdt 100% NL/EN/FR sleutelpariteit voor alle nieuwe Sessie 456 vertaalsleutels', () => {
    const nlKeys = Object.keys(nlVertalingen.onlineTournaments).sort();
    const enKeys = Object.keys(enVertalingen.onlineTournaments ?? {}).sort();
    const frKeys = Object.keys(frVertalingen.onlineTournaments ?? {}).sort();
    expect(enKeys).toEqual(nlKeys);
    expect(frKeys).toEqual(nlKeys);
    for (const key of [
      'tdPaarToevoegenTitel',
      'tdPaarToevoegenSnelKnop',
      'tdPaarInschrijvenKnop',
      'tdKiesEerderPaarLabel',
      'tdAdresboekTitel',
      'tdAdresboekExporteerKnop',
      'tdAdresboekImporteerKnop',
      'tdAdresboekWisKnop',
      'tdAdresboekWisBevestig',
      'tdByTdAangemeldMelding',
      'tdDeelnemerslinkLabel',
    ]) {
      expect(nlKeys).toContain(key);
    }
  });
});
