import { describe, it, expect, vi } from 'vitest';
import { fetchOnlinePairResult } from '../src/network/onlineTournamentClient';

describe('Sessie 516 — fetchOnlinePairResult leest pbnExport.pbnText en result', () => {
  it('extraheert pbn uit data.pbnExport.pbnText en scorevelden uit data.result', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      new Response(
        JSON.stringify({
          ok: true,
          pairId: 'p1',
          result: {
            rank: 1,
            player1Name: 'Anna',
            player2Name: 'Bram',
            totalScore: 24,
            percentage: 62.5,
          },
          pbnExport: {
            source: 'AUTO',
            count: 6,
            pbnText: '[Event "Test"]\n[Board "1"]\n',
          },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      )
    );

    const res = await fetchOnlinePairResult('t-516', 'p1', 'tdk_516', {
      workerUrl: 'https://worker.example.test',
      fetchImpl: fetchMock,
    });

    expect(res.pairId).toBe('p1');
    expect(res.pbn).toBe('[Event "Test"]\n[Board "1"]');
    expect(res.rank).toBe(1);
    expect(res.score).toBe(24);
    expect(res.percentage).toBe(62.5);
    expect(res.pairLabel).toBe('Anna & Bram');
  });
});
