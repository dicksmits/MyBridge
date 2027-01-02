import { describe, it, expect, vi } from 'vitest';
import { createOnlineFlag } from '../src/network/onlineTournamentClient';

describe('Sessie 505 — createOnlineFlag stuurt board-veld volgens backendcontract', () => {
  it('stuurt board in plaats van boardNo naar POST /tournaments/:id/flags', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      new Response(
        JSON.stringify({
          ok: true,
          flag: {
            id: 'flag-1',
            tableId: 'T1',
            board: 5,
            reason: 'Verzaking gemeld',
            status: 'OPEN',
          },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      )
    );

    const created = await createOnlineFlag(
      't-505',
      { tableId: 'T1', boardNo: 5, reason: 'Verzaking gemeld' },
      'tdk_505',
      { workerUrl: 'https://worker.example.test', fetchImpl: fetchMock }
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, init] = fetchMock.mock.calls[0] ?? [];
    const sentBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
    expect(sentBody.board).toBe(5);
    expect(sentBody.boardNo).toBeUndefined();
    expect(sentBody.tableId).toBe('T1');
    expect(sentBody.reason).toBe('Verzaking gemeld');
    expect(created.flagId).toBe('flag-1');
    expect(created.boardNo).toBe(5);
  });
});
