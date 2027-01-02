import { describe, it, expect, vi } from 'vitest';
import { fetchOnlineTournamentDetail } from '../src/network/onlineTournamentClient';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';

describe('Sessie 523 — runtime.tables object-map normaliseren & tafelKolom i18n', () => {
  it('normaliseert runtime.tables als Record<tableId, state> naar OnlineRuntimeTable[]', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      new Response(
        JSON.stringify({
          ok: true,
          tournament: {
            id: 't-523',
            title: 'Clubavond',
            scoringFormat: 'MP',
            rounds: 6,
            boardsPerRound: 4,
            status: 'RUNNING',
          },
          runtime: {
            currentRound: 1,
            pausedAll: false,
            tables: {
              't-523-T2': { status: 'READY', currentBoard: 1 },
              't-523-T1': { status: 'PLAYING', currentBoard: 2 },
            },
          },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      )
    );

    const detail = await fetchOnlineTournamentDetail('t-523', {
      workerUrl: 'https://worker.example.test',
      tdToken: 'tdk_523',
      fetchImpl: fetchMock,
    });

    expect(detail.tables).toHaveLength(2);
    expect(detail.tables?.[0].tableId).toBe('t-523-T1');
    expect(detail.tables?.[0].status).toBe('PLAYING');
    expect(detail.tables?.[1].tableId).toBe('t-523-T2');
    expect(detail.tables?.[1].status).toBe('READY');
  });

  it('heeft onlineTournaments.tafelKolom in NL, EN en FR', () => {
    expect((nlVertalingen.onlineTournaments as Record<string, string>).tafelKolom).toBeTruthy();
    expect((enVertalingen.onlineTournaments as Record<string, string>).tafelKolom).toBeTruthy();
    expect((frVertalingen.onlineTournaments as Record<string, string>).tafelKolom).toBeTruthy();
  });
});
