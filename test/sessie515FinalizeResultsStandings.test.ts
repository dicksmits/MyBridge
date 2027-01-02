import { describe, it, expect, vi } from 'vitest';
import { finalizeOnlineTournament } from '../src/network/onlineTournamentClient';

describe('Sessie 515 — finalizeOnlineTournament leest results.standings', () => {
  it('extraheert standings uit data.results.standings in de response van POST /finalize', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      new Response(
        JSON.stringify({
          ok: true,
          tournament: { id: 't-515', status: 'FINISHED' },
          results: {
            finalizedAt: 1700000000000,
            standings: [
              {
                pairId: 'p1',
                pairNumber: 1,
                player1Name: 'Anna',
                player2Name: 'Bram',
                totalScore: 24,
                percentage: 60.0,
                rank: 1,
              },
              {
                pairId: 'p2',
                pairNumber: 2,
                player1Name: 'Clara',
                player2Name: 'Daan',
                totalScore: 16,
                percentage: 40.0,
                rank: 2,
              },
            ],
          },
          expiresAt: 1705000000000,
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      )
    );

    const res = await finalizeOnlineTournament('t-515', 'tdk_515', {
      workerUrl: 'https://worker.example.test',
      fetchImpl: fetchMock,
    });

    expect(res.status).toBe('FINISHED');
    expect(res.standings).toHaveLength(2);
    expect(res.standings[0].pairLabel).toBe('Anna & Bram');
    expect(res.standings[0].percentage).toBe(60);
    expect(res.standings[1].rank).toBe(2);
  });
});
