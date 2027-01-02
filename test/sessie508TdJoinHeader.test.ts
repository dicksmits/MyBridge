import { describe, it, expect, vi } from 'vitest';
import { joinCasualTable } from '../src/network/casualTableClient';

describe('Sessie 508 — TD-token meesturen op /tables/:id/join', () => {
  it('stuurt X-TD-Token mee wanneer tdToken aan joinCasualTable wordt meegegeven', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      new Response(
        JSON.stringify({
          ok: true,
          tableId: 't-508-T1',
          role: 'spec',
          seatToken: 'spec_token_508',
          token: 'spec_token_508',
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      )
    );

    const res = await joinCasualTable(
      't-508-T1',
      { seat: 'spec', name: 'TD', tournamentId: 't-508' },
      {
        workerUrl: 'https://worker.example.test',
        tdToken: 'tdk_508_secret',
        fetchImpl: fetchMock,
      }
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, init] = fetchMock.mock.calls[0] ?? [];
    const headers = new Headers(init?.headers);
    expect(headers.get('X-TD-Token')).toBe('tdk_508_secret');
    expect(res).toBeDefined();
  });
});
