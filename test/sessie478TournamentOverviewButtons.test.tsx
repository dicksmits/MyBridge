import { createElement } from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import { OnlineTournamentsView } from '../src/ui/components/OnlineTournamentsView';
import {
  saveStoredParticipantToken,
  type OnlineTournamentSummary,
} from '../src/network/onlineTournamentClient';

function installMemoryStorage(): void {
  const store = new Map<string, string>();
  const mockStorage: Storage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
  Object.defineProperty(globalThis, 'window', {
    value: { localStorage: mockStorage, sessionStorage: mockStorage },
    configurable: true,
    writable: true,
  });
  Object.defineProperty(globalThis, 'localStorage', {
    value: mockStorage,
    configurable: true,
    writable: true,
  });
  Object.defineProperty(globalThis, 'sessionStorage', {
    value: mockStorage,
    configurable: true,
    writable: true,
  });
}

function makeTournament(
  id: string,
  status: OnlineTournamentSummary['status']
): OnlineTournamentSummary {
  return {
    id,
    title: `Toernooi ${id}`,
    format: 'MP',
    rounds: 4,
    boardsPerRound: 4,
    admissionMode: 'open',
    requiresJoinCode: false,
    status,
    approvedCount: 8,
  };
}

describe('Sessie 478 — Statusafhankelijke knoppen in het Toernooioverzicht', () => {
  beforeEach(() => {
    installMemoryStorage();
  });

  it('1. OPEN toont Inschrijven + herstelcode-link zonder tafel- of resultatenknop', () => {
    const html = renderToStaticMarkup(
      createElement(I18nProvider, {
        initieleTaal: 'nl',
        children: createElement(OnlineTournamentsView, {
          initialTournaments: [makeTournament('t-open', 'OPEN')],
        }),
      })
    );

    expect(html).toContain('data-testid="online-register-btn-t-open"');
    expect(html).toContain('data-testid="online-recover-link-t-open"');
    expect(html).not.toContain('data-testid="online-go-to-table-btn-t-open"');
    expect(html).not.toContain('data-testid="online-results-btn-t-open"');
    expect(html).not.toContain('data-testid="online-closed-status-t-open"');
  });

  it('2. CLOSED verbergt Inschrijven, Naar mijn tafel en Resultaten en toont alleen status', () => {
    const html = renderToStaticMarkup(
      createElement(I18nProvider, {
        initieleTaal: 'nl',
        children: createElement(OnlineTournamentsView, {
          initialTournaments: [makeTournament('t-closed', 'CLOSED')],
        }),
      })
    );

    expect(html).toContain('data-testid="online-closed-status-t-closed"');
    expect(html).not.toContain('data-testid="online-register-btn-t-closed"');
    expect(html).not.toContain('data-testid="online-go-to-table-btn-t-closed"');
    expect(html).not.toContain('data-testid="online-results-btn-t-closed"');
  });

  it('3. RUNNING toont alleen Naar mijn tafel met token, of een neutrale melding zonder token (geen Inschrijven)', () => {
    saveStoredParticipantToken('t-run-token', 'pt_tok_478');

    const html = renderToStaticMarkup(
      createElement(I18nProvider, {
        initieleTaal: 'nl',
        children: createElement(OnlineTournamentsView, {
          initialTournaments: [
            makeTournament('t-run-token', 'RUNNING'),
            makeTournament('t-run-guest', 'RUNNING'),
          ],
          initialFilter: 'running',
        }),
      })
    );

    expect(html).toContain('data-testid="online-go-to-table-btn-t-run-token"');
    expect(html).not.toContain('data-testid="online-running-no-seat-t-run-token"');
    expect(html).not.toContain('data-testid="online-register-btn-t-run-token"');

    expect(html).not.toContain('data-testid="online-go-to-table-btn-t-run-guest"');
    expect(html).toContain('data-testid="online-running-no-seat-t-run-guest"');
    expect(html).not.toContain('data-testid="online-register-btn-t-run-guest"');
  });

  it('4. FINISHED toont alleen Resultaten (geen Inschrijven of Naar mijn tafel)', () => {
    saveStoredParticipantToken('t-fin', 'pt_fin_478');

    const html = renderToStaticMarkup(
      createElement(I18nProvider, {
        initieleTaal: 'nl',
        children: createElement(OnlineTournamentsView, {
          initialTournaments: [makeTournament('t-fin', 'FINISHED')],
          initialFilter: 'finished',
        }),
      })
    );

    expect(html).toContain('data-testid="online-results-btn-t-fin"');
    expect(html).not.toContain('data-testid="online-register-btn-t-fin"');
    expect(html).not.toContain('data-testid="online-go-to-table-btn-t-fin"');
  });

  it('5. TD-beheerknop staat strikt gescheiden van de speler-CTA zone en i18n is gelijk in NL/EN/FR', () => {
    const html = renderToStaticMarkup(
      createElement(I18nProvider, {
        initieleTaal: 'nl',
        children: createElement(OnlineTournamentsView, {
          initialTournaments: [makeTournament('t-sep', 'RUNNING')],
          initialFilter: 'running',
        }),
      })
    );

    expect(html).toContain('data-testid="online-card-player-actions-t-sep"');
    expect(html).toContain('data-testid="online-card-td-actions-t-sep"');
    expect(html).toContain('data-testid="online-td-btn-t-sep"');

    const nlKeys = Object.keys(nlVertalingen.onlineTournaments).sort();
    const enKeys = Object.keys(enVertalingen.onlineTournaments ?? {}).sort();
    const frKeys = Object.keys(frVertalingen.onlineTournaments ?? {}).sort();
    expect(enKeys).toEqual(nlKeys);
    expect(frKeys).toEqual(nlKeys);
  });
});
