import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  fetchLiveTableInfo,
  getStoredCasualSeatToken,
  joinCasualTable,
  saveCasualSeatToken,
} from '../src/network/casualTableClient';
import {
  joinDirectTournamentSeat,
  saveStoredParticipantToken,
} from '../src/network/onlineTournamentClient';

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

describe('Sessie 482 — Voorkom onnodige join op bezette stoel na herconnect/restart', () => {
  beforeEach(() => {
    const local = createMemoryStorage();
    Object.defineProperty(globalThis, 'localStorage', { value: local, configurable: true });
    Object.defineProperty(globalThis, 'window', {
      value: { localStorage: local, location: { search: '', hash: '' } },
      configurable: true,
    });
  });

  it('stuurt X-Participant-Token altijd mee bij joinCasualTable (ook via <tournamentId>-T<n> en localStorage)', async () => {
    saveStoredParticipantToken('tour-482', 'ptk_owner_482');
    const fetchMock = vi.fn<typeof fetch>(async () =>
      new Response(
        JSON.stringify({
          ok: true,
          tableId: 'tour-482-T1',
          seat: 'N',
          token: 'st_fresh_1',
          managedByTournament: true,
          boardNo: 2,
          seats: {},
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      )
    );

    const res = await joinCasualTable(
      'tour-482-T1',
      { name: 'Anna', seat: 'N' },
      { workerUrl: 'https://worker.example.test', fetchImpl: fetchMock }
    );

    expect(res.ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const headers = fetchMock.mock.calls[0][1]?.headers as Record<string, string>;
    expect(headers['X-Participant-Token']).toBe('ptk_owner_482');
  });

  it('stuurt X-Participant-Token mee bij fetchLiveTableInfo wanneer meegegeven', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      new Response(
        JSON.stringify({
          ok: true,
          tableId: 'tour-482-T1',
          boardNo: 3,
          phase: 'PLAYING',
          seats: [],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      )
    );

    const res = await fetchLiveTableInfo('tour-482-T1', {
      workerUrl: 'https://worker.example.test',
      participantToken: 'ptk_info_482',
      fetchImpl: fetchMock,
    });

    expect(res.ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const headers = fetchMock.mock.calls[0][1]?.headers as Record<string, string>;
    expect(headers['X-Participant-Token']).toBe('ptk_info_482');
  });

  it('herstelt sessie via GET /tables/:tableId/info bij 409 wanneer ptk_-token en opgeslagen stoeltoken aanwezig zijn', async () => {
    saveStoredParticipantToken('tour-482', 'ptk_owner_482');
    saveCasualSeatToken(
      'tour-482-T1',
      { seat: 'Z', token: 'st_saved_z', name: 'Clara' },
      Date.now(),
      'tour-482'
    );

    const fetchMock = vi.fn<typeof fetch>(async (url) => {
      if (String(url).endsWith('/join')) {
        return new Response(
          JSON.stringify({ ok: false, code: 'SEAT_OCCUPIED', message: 'Stoel is al bezet' }),
          { status: 409, headers: { 'content-type': 'application/json' } }
        );
      }
      return new Response(
        JSON.stringify({
          ok: true,
          tableId: 'tour-482-T1',
          managedByTournament: true,
          boardNo: 4,
          phase: 'BIDDING',
          seats: [{ seat: 'Z', connected: false, name: 'Clara', isRobot: false }],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    });

    const res = await joinDirectTournamentSeat({
      tournamentId: 'tour-482',
      participantToken: 'ptk_owner_482',
      tableId: 'tour-482-T1',
      round: 2,
      seat: 'Z',
      playerName: 'Clara',
      workerUrl: 'https://worker.example.test',
      fetchImpl: fetchMock,
    });

    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.launch.tableId).toBe('tour-482-T1');
    expect(res.launch.seat).toBe('Z');
    expect(res.launch.token).toBe('st_saved_z');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(String(fetchMock.mock.calls[1][0])).toBe(
      'https://worker.example.test/tables/tour-482-T1/info'
    );
    expect((fetchMock.mock.calls[1][1]?.headers as Record<string, string>)['X-Participant-Token']).toBe(
      'ptk_owner_482'
    );
  });

  it('herstelt sessie bij 409 met ververst token uit GET /tables/:tableId/info ook zonder lokaal opgeslagen stoeltoken', async () => {
    const fetchMock = vi.fn<typeof fetch>(async (url) => {
      if (String(url).endsWith('/join')) {
        return new Response(
          JSON.stringify({ ok: false, code: 'SEAT_TAKEN', message: 'Seat occupied' }),
          { status: 409, headers: { 'content-type': 'application/json' } }
        );
      }
      return new Response(
        JSON.stringify({
          ok: true,
          tableId: 'tour-482-T2',
          seat: 'O',
          seatToken: 'st_from_info_o',
          managedByTournament: true,
          boardNo: 5,
          phase: 'PLAYING',
          seats: [],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    });

    const res = await joinCasualTable(
      'tour-482-T2',
      { name: 'Bram', seat: 'O', tournamentId: 'tour-482', participantToken: 'ptk_bram' },
      { workerUrl: 'https://worker.example.test', fetchImpl: fetchMock }
    );

    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.token).toBe('st_from_info_o');
    expect(res.seat).toBe('O');
    expect(getStoredCasualSeatToken('tour-482-T2', Date.now(), 'tour-482')?.token).toBe(
      'st_from_info_o'
    );
  });

  it('blijft 409 weigeren wanneer er geen ptk_-token aanwezig is', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      new Response(
        JSON.stringify({ ok: false, code: 'SEAT_OCCUPIED', message: 'Stoel is al bezet' }),
        { status: 409, headers: { 'content-type': 'application/json' } }
      )
    );

    const res = await joinCasualTable(
      'casual-99',
      { name: 'Gerrit', seat: 'N' },
      { workerUrl: 'https://worker.example.test', fetchImpl: fetchMock }
    );

    expect(res.ok).toBe(false);
    if (res.ok) return;
    expect(res.status).toBe(409);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
