import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  buildTournamentScopedTableId,
  generateOnlineMovementAssignments,
  getOnlineTournamentErrorKey,
  saveOnlineTournamentMovement,
  type OnlineMovementAssignment,
} from '../src/network/onlineTournamentClient';
import {
  buildCasualSeatTokenStorageKey,
  getStoredCasualSeatToken,
  joinCasualTable,
  removeCasualSeatToken,
  saveCasualSeatToken,
} from '../src/network/casualTableClient';
import { buildLastSeqStorageKey } from '../src/network/RemoteTableTransport';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';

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

describe('Sessie 476b — Geen hergebruik van tableId tussen toernooien (TOURNAMENT_ID_MISMATCH)', () => {
  beforeEach(() => {
    installMemoryStorage();
  });

  it('1. buildTournamentScopedTableId scoped op tournamentId, is idempotent en herscopet oude toernooi-IDs', () => {
    expect(buildTournamentScopedTableId('tour-alpha', 'T1')).toBe('tour-alpha-T1');
    expect(buildTournamentScopedTableId('tour-alpha', 'tour-alpha-T1')).toBe('tour-alpha-T1');
    expect(buildTournamentScopedTableId('tour-beta', 'tour-alpha-T1')).toBe('tour-beta-T1');
    expect(buildTournamentScopedTableId('', 'T1')).toBe('T1');
  });

  it('2. generateOnlineMovementAssignments genereert unieke tableIds per tournamentId', () => {
    const a = generateOnlineMovementAssignments({
      type: 'MITCHELL',
      pairCount: 4,
      rounds: 2,
      boardsPerRound: 4,
      tournamentId: 'tour-A',
    });
    const b = generateOnlineMovementAssignments({
      type: 'MITCHELL',
      pairCount: 4,
      rounds: 2,
      boardsPerRound: 4,
      tournamentId: 'tour-B',
    });

    const idsA = new Set(a.map((row) => row.tableId));
    const idsB = new Set(b.map((row) => row.tableId));

    expect(a.every((row) => row.tableId.startsWith('tour-A-'))).toBe(true);
    expect(b.every((row) => row.tableId.startsWith('tour-B-'))).toBe(true);
    for (const id of idsA) {
      expect(idsB.has(id)).toBe(false);
    }
  });

  it('3. saveOnlineTournamentMovement herscopet kale of overgenomen tableIds altijd naar het actieve tournamentId', async () => {
    let sentBody: Record<string, unknown> = {};
    const mockFetch = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      sentBody = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
      return new Response(
        JSON.stringify({
          ok: true,
          movement: {
            type: 'CUSTOM_JSON',
            name: 'Eigen schema',
            totalPairs: 4,
            isOdd: false,
            rounds: 2,
            boardsPerRound: 4,
            assignments: sentBody.assignments,
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });

    await saveOnlineTournamentMovement(
      'tour-new-476',
      {
        type: 'CUSTOM_JSON',
        name: 'Eigen schema',
        pairCount: 4,
        hasBye: false,
        rounds: 2,
        boardsPerRound: 4,
        assignments: [
          { round: 1, tableId: 'T1', nsPairId: '1', ewPairId: '2', boardGroup: 1 },
          { round: 1, tableId: 'tour-old-111-T2', nsPairId: '3', ewPairId: '4', boardGroup: 1 },
        ],
      },
      'tdk_476',
      { workerUrl: 'https://worker.test', fetchImpl: mockFetch as unknown as typeof fetch }
    );

    const assignments = sentBody.assignments as OnlineMovementAssignment[];
    expect(assignments[0].tableId).toBe('tour-new-476-T1');
    expect(assignments[1].tableId).toBe('tour-new-476-T2');
  });

  it('4. casualTableClient namespaced seat-tokens op tournamentId zodat T1 tussen toernooien niet botst', () => {
    expect(buildCasualSeatTokenStorageKey('T1', 'tour-A')).toBe('tour-A::T1');
    expect(buildCasualSeatTokenStorageKey('T1', 'tour-B')).toBe('tour-B::T1');
    expect(buildCasualSeatTokenStorageKey('casual-1')).toBe('casual-1');

    saveCasualSeatToken('T1', { seat: 'N', token: 'tok-A', name: 'Anna' }, Date.now(), 'tour-A');
    saveCasualSeatToken('T1', { seat: 'Z', token: 'tok-B', name: 'Bram' }, Date.now(), 'tour-B');

    expect(getStoredCasualSeatToken('T1', Date.now(), 'tour-A')?.token).toBe('tok-A');
    expect(getStoredCasualSeatToken('T1', Date.now(), 'tour-B')?.token).toBe('tok-B');
    expect(getStoredCasualSeatToken('T1', Date.now(), 'tour-C')).toBeNull();

    removeCasualSeatToken('T1', 'tour-A');
    expect(getStoredCasualSeatToken('T1', Date.now(), 'tour-A')).toBeNull();
    expect(getStoredCasualSeatToken('T1', Date.now(), 'tour-B')?.token).toBe('tok-B');
  });

  it('5. RemoteTableTransport namespaced lastSeq-sleutel op tournamentId', () => {
    expect(buildLastSeqStorageKey('T1', 'tour-A')).toBe('mybridge:lastSeq:tour-A:T1');
    expect(buildLastSeqStorageKey('T1', 'tour-B')).toBe('mybridge:lastSeq:tour-B:T1');
    expect(buildLastSeqStorageKey('casual-9')).toBe('mybridge:lastSeq:casual-9');
  });

  it('6. joinCasualTable wist stale seat-token bij TOURNAMENT_ID_MISMATCH en vertaling bestaat in NL/EN/FR', async () => {
    saveCasualSeatToken('T1', { seat: 'N', token: 'stale-tok', name: 'Anna' }, Date.now(), 'tour-B');

    const mockFetch = vi.fn(async () =>
      new Response(
        JSON.stringify({ ok: false, error: 'TOURNAMENT_ID_MISMATCH', message: 'Mismatch' }),
        { status: 409, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const res = await joinCasualTable(
      'T1',
      { name: 'Anna', seat: 'N', tournamentId: 'tour-B', participantToken: 'pt-B' },
      { workerUrl: 'https://worker.test', fetchImpl: mockFetch as unknown as typeof fetch }
    );

    expect(res.ok).toBe(false);
    expect(getStoredCasualSeatToken('T1', Date.now(), 'tour-B')).toBeNull();

    expect(getOnlineTournamentErrorKey('TOURNAMENT_ID_MISMATCH')).toBe('errorTournamentIdMismatch');
    expect(nlVertalingen.onlineTournaments.errorTournamentIdMismatch).toBeTruthy();
    expect(enVertalingen.onlineTournaments?.errorTournamentIdMismatch).toBeTruthy();
    expect(frVertalingen.onlineTournaments?.errorTournamentIdMismatch).toBeTruthy();
  });
});
