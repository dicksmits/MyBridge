import { describe, it, expect, vi } from 'vitest';
import {
  fetchOnlineCompetition,
  fetchOnlineCompetitionDetail,
} from '../src/network/onlineTournamentClient';

function makeCompetitionResponse(id: string) {
  return new Response(
    JSON.stringify({
      ok: true,
      competition: {
        id,
        name: 'Voorjaarscompetitie',
        scoringFormat: 'MP',
        tournamentIds: [],
      },
      standings: [],
    }),
    { status: 200, headers: { 'content-type': 'application/json' } }
  );
}

describe('Sessie 499 — Auth-headers op GET /competitions/:id', () => {
  it('stuurt Authorization: Bearer mee in fetchOnlineCompetitionDetail', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => makeCompetitionResponse('comp-1'));

    await fetchOnlineCompetitionDetail('comp-1', {
      workerUrl: 'https://worker.example.test',
      tdAuthToken: 'td_secret_session_token',
      fetchImpl: fetchMock,
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const init = fetchMock.mock.calls[0]?.[1];
    const headers = new Headers(init?.headers);
    expect(headers.get('Authorization')).toBe('Bearer td_secret_session_token');
  });

  it('stuurt Authorization: Bearer en X-Admin-Key mee in fetchOnlineCompetition', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => makeCompetitionResponse('comp-2'));

    await fetchOnlineCompetition('comp-2', {
      workerUrl: 'https://worker.example.test',
      tdAuthToken: 'td_secret_session_token',
      adminKey: 'admin_key_test',
      fetchImpl: fetchMock,
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const init = fetchMock.mock.calls[0]?.[1];
    const headers = new Headers(init?.headers);
    expect(headers.get('Authorization')).toBe('Bearer td_secret_session_token');
    expect(headers.get('X-Admin-Key')).toBe('admin_key_test');
  });
});
