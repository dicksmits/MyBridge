import { describe, it, expect, vi } from 'vitest';
import { createOnlineFlag } from '../src/network/onlineTournamentClient';

describe('Sessie 506 — createOnlineFlag gebruikt fallback tableId bij algemene vlag', () => {
  it('stuurt tableId "GENERAL" mee wanneer geen tafel geselecteerd is', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      new Response(
        JSON.stringify({
          ok: true,
          flag: {
            id: 'flag-gen',
            tableId: 'GENERAL',
            round: 1,
            reason: 'Algemene TD-notitie',
            status: 'OPEN',
          },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      )
    );

    const created = await createOnlineFlag(
      't-506',
      { reason: 'Algemene TD-notitie' },
      'tdk_506',
      { workerUrl: 'https://worker.example.test', fetchImpl: fetchMock }
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, init] = fetchMock.mock.calls[0] ?? [];
    const sentBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
    expect(sentBody.tableId).toBe('GENERAL');
    expect(sentBody.reason).toBe('Algemene TD-notitie');
    expect(created.flagId).toBe('flag-gen');
    expect(created.tableId).toBe('GENERAL');
  });
});
