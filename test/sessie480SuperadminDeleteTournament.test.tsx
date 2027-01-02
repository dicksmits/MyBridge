import { createElement } from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import {
  SUPERADMIN_SESSION_STORAGE_KEY,
  deleteSuperadminTournament,
} from '../src/network/superadminClient';
import {
  cleanupLocalStorageForTournament,
  getStoredParticipantPairId,
  getStoredParticipantPlayerSlot,
  getStoredParticipantToken,
  getStoredTdPairTokensForTournament,
  getStoredTdToken,
  saveStoredParticipantPairId,
  saveStoredParticipantPlayerSlot,
  saveStoredParticipantToken,
  saveStoredTdPairToken,
  saveStoredTdToken,
  type OnlineTournamentSummary,
} from '../src/network/onlineTournamentClient';
import {
  getStoredCasualSeatToken,
  saveCasualSeatToken,
} from '../src/network/casualTableClient';
import { SuperadminTdPanel } from '../src/ui/components/SuperadminTdPanel';
import { OnlineTournamentsView } from '../src/ui/components/OnlineTournamentsView';
import { SuperadminDeleteTournamentModal } from '../src/ui/components/SuperadminDeleteTournamentModal';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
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
}

function installMemoryStorage(): { local: Storage; session: Storage } {
  const local = createMemoryStorage();
  const session = createMemoryStorage();
  Object.defineProperty(globalThis, 'window', {
    value: { localStorage: local, sessionStorage: session },
    configurable: true,
    writable: true,
  });
  Object.defineProperty(globalThis, 'localStorage', {
    value: local,
    configurable: true,
    writable: true,
  });
  Object.defineProperty(globalThis, 'sessionStorage', {
    value: session,
    configurable: true,
    writable: true,
  });
  return { local, session };
}

function makeTournament(
  id: string,
  status: OnlineTournamentSummary['status'] = 'OPEN'
): OnlineTournamentSummary {
  return {
    id,
    title: `Clubdrive ${id}`,
    format: 'MP',
    rounds: 4,
    boardsPerRound: 4,
    admissionMode: 'open',
    requiresJoinCode: false,
    status,
    approvedCount: 8,
  };
}

describe('Sessie 480 — Superadmin "Verwijder toernooi" in overzicht', () => {
  beforeEach(() => {
    installMemoryStorage();
  });

  it('1. deleteSuperadminTournament stuurt DELETE met X-Admin-Key en valideert vereiste velden', async () => {
    await expect(
      deleteSuperadminTournament('t-del-1', {
        workerUrl: 'https://worker.test',
        adminKey: '   ',
      })
    ).rejects.toThrow(/X-Admin-Key/i);

    let capturedUrl = '';
    let capturedMethod = '';
    let capturedAdminKey = '';
    const mockFetch = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      capturedUrl = String(url);
      capturedMethod = init?.method ?? 'GET';
      const headers = new Headers(init?.headers);
      capturedAdminKey = headers.get('X-Admin-Key') ?? '';
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    await deleteSuperadminTournament('tour-del/480', {
      workerUrl: 'https://worker.test',
      adminKey: 'adm_secret_480',
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    expect(capturedUrl).toBe('https://worker.test/superadmin/tournaments/tour-del%2F480');
    expect(capturedMethod).toBe('DELETE');
    expect(capturedAdminKey).toBe('adm_secret_480');
  });

  it('2. cleanupLocalStorageForTournament wist alleen data van het verwijderde tournamentId', () => {
    const { session } = installMemoryStorage();

    saveStoredTdToken('tour-del', 'tdk_del');
    saveStoredTdToken('tour-keep', 'tdk_keep');
    saveStoredParticipantToken('tour-del', 'pt_del');
    saveStoredParticipantToken('tour-keep', 'pt_keep');
    saveStoredParticipantPairId('tour-del', 'pair-del');
    saveStoredParticipantPairId('tour-keep', 'pair-keep');
    saveStoredTdPairToken('tour-del', 'pair-1', 'pt_pair_del');
    saveStoredTdPairToken('tour-keep', 'pair-1', 'pt_pair_keep');
    saveStoredParticipantPlayerSlot('tour-del', 'pt_del', 'player1');
    saveStoredParticipantPlayerSlot('tour-keep', 'pt_keep', 'player2');
    saveCasualSeatToken('T1', { seat: 'N', token: 'seat-del', name: 'A' }, Date.now(), 'tour-del');
    saveCasualSeatToken('T1', { seat: 'Z', token: 'seat-keep', name: 'B' }, Date.now(), 'tour-keep');
    saveCasualSeatToken('casual-42', { seat: 'O', token: 'seat-cas', name: 'C' }, Date.now());
    session.setItem('mybridge:lastSeq:tour-del:T1', '12');
    session.setItem('mybridge:lastSeq:tour-keep:T1', '9');

    cleanupLocalStorageForTournament('tour-del');

    expect(getStoredTdToken('tour-del')).toBeNull();
    expect(getStoredParticipantToken('tour-del')).toBeNull();
    expect(getStoredParticipantPairId('tour-del')).toBeNull();
    expect(getStoredTdPairTokensForTournament('tour-del')).toEqual({});
    expect(getStoredParticipantPlayerSlot('tour-del', 'pt_del')).toBeNull();
    expect(getStoredCasualSeatToken('T1', Date.now(), 'tour-del')).toBeNull();
    expect(session.getItem('mybridge:lastSeq:tour-del:T1')).toBeNull();

    // Andere toernooien en losse tafels blijven intact
    expect(getStoredTdToken('tour-keep')).toBe('tdk_keep');
    expect(getStoredParticipantToken('tour-keep')).toBe('pt_keep');
    expect(getStoredParticipantPairId('tour-keep')).toBe('pair-keep');
    expect(getStoredTdPairTokensForTournament('tour-keep')).toEqual({ 'pair-1': 'pt_pair_keep' });
    expect(getStoredParticipantPlayerSlot('tour-keep', 'pt_keep')).toBe('player2');
    expect(getStoredCasualSeatToken('T1', Date.now(), 'tour-keep')?.token).toBe('seat-keep');
    expect(getStoredCasualSeatToken('casual-42', Date.now())?.token).toBe('seat-cas');
    expect(session.getItem('mybridge:lastSeq:tour-keep:T1')).toBe('9');
  });

  it('3. SuperadminTdPanel toont verwijderknop bij elk toernooi', () => {
    const html = renderToStaticMarkup(
      createElement(I18nProvider, {
        initieleTaal: 'nl',
        children: createElement(SuperadminTdPanel, {
          initialWorkerUrl: 'https://worker.test',
          initialAdminKey: 'adm_key',
          initialTds: [],
          initialTournaments: [{ id: 't-480', title: 'Testdrive 480', status: 'OPEN' }],
          onExit: () => undefined,
        }),
      })
    );

    expect(html).toContain('data-testid="superadmin-delete-tournament-btn-t-480"');
  });

  it('4. OnlineTournamentsView verbergt verwijderknop zonder Superadmin-sessie en toont deze mét Superadmin-sessie', () => {
    const { session } = installMemoryStorage();

    const guestHtml = renderToStaticMarkup(
      createElement(I18nProvider, {
        initieleTaal: 'nl',
        children: createElement(OnlineTournamentsView, {
          initialTournaments: [makeTournament('t-vis', 'OPEN')],
        }),
      })
    );
    expect(guestHtml).not.toContain('data-testid="online-superadmin-delete-btn-t-vis"');

    session.setItem(SUPERADMIN_SESSION_STORAGE_KEY, 'adm_session_480');
    const adminHtml = renderToStaticMarkup(
      createElement(I18nProvider, {
        initieleTaal: 'nl',
        children: createElement(OnlineTournamentsView, {
          initialTournaments: [makeTournament('t-vis', 'OPEN')],
        }),
      })
    );
    expect(adminHtml).toContain('data-testid="online-superadmin-delete-btn-t-vis"');
  });

  it('5. SuperadminDeleteTournamentModal toont naam, status, ID en extra waarschuwing bij RUNNING', () => {
    const openModalHtml = renderToStaticMarkup(
      createElement(I18nProvider, {
        initieleTaal: 'nl',
        children: createElement(SuperadminDeleteTournamentModal, {
          tournament: { id: 'tour-open-1', title: 'Zomerdrive', status: 'OPEN' },
          isBusy: false,
          errorMsg: null,
          onCancel: () => undefined,
          onConfirm: () => undefined,
        }),
      })
    );
    expect(openModalHtml).toContain('Zomerdrive');
    expect(openModalHtml).toContain('OPEN');
    expect(openModalHtml).toContain('tour-open-1');
    expect(openModalHtml).not.toContain('data-testid="superadmin-delete-running-warning"');

    const runningModalHtml = renderToStaticMarkup(
      createElement(I18nProvider, {
        initieleTaal: 'nl',
        children: createElement(SuperadminDeleteTournamentModal, {
          tournament: { id: 'tour-run-1', title: 'Actieve Drive', status: 'RUNNING' },
          isBusy: false,
          errorMsg: null,
          onCancel: () => undefined,
          onConfirm: () => undefined,
        }),
      })
    );
    expect(runningModalHtml).toContain('Actieve Drive');
    expect(runningModalHtml).toContain('RUNNING');
    expect(runningModalHtml).toContain('tour-run-1');
    expect(runningModalHtml).toContain('data-testid="superadmin-delete-running-warning"');
  });

  it('6. NL/EN/FR superadmin vertalingen hebben 100% sleutelpariteit', () => {
    const nlKeys = Object.keys(nlVertalingen.superadmin).sort();
    const enKeys = Object.keys(enVertalingen.superadmin ?? {}).sort();
    const frKeys = Object.keys(frVertalingen.superadmin ?? {}).sort();
    expect(enKeys).toEqual(nlKeys);
    expect(frKeys).toEqual(nlKeys);
  });
});
