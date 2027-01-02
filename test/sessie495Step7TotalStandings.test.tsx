import { createElement } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider } from '../src/i18n';
import {
  fetchOnlineTournamentDetail,
  type OnlineTournamentDetail,
} from '../src/network/onlineTournamentClient';
import { TdOnlineTournamentPanel } from '../src/components/TdOnlineTournamentPanel';

function makeFinishedDetail(): OnlineTournamentDetail {
  return {
    id: 'tour-495',
    title: 'Clubavond 495',
    date: '2027-01-01T19:30:00Z',
    format: 'MP',
    status: 'FINISHED',
    currentRound: 2,
    rounds: 2,
    boardsPerRound: 2,
    boardsCount: 4,
    tables: [],
    flags: [],
    registrations: [],
    admissionMode: 'open',
    approvedCount: 4,
    requiresJoinCode: false,
    standings: [
      {
        rank: 1,
        pairId: 'p-1',
        pairLabel: 'Anna & Bram',
        percentage: 62.5,
        score: 12.5,
      },
      {
        rank: 2,
        pairId: 'p-2',
        pairLabel: 'Clara & Daan',
        percentage: 37.5,
        score: 7.5,
      },
    ],
  };
}

describe('Sessie 495 — Totaalstand in Stap 7 (results.standings)', () => {
  it('leest standings uit data.results.standings van GET /tournaments/:id', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      new Response(
        JSON.stringify({
          ok: true,
          tournament: {
            id: 'tour-495',
            title: 'Clubavond 495',
            status: 'FINISHED',
            format: 'MP',
            rounds: 2,
            boardsPerRound: 2,
            admissionMode: 'open',
            approvedCount: 4,
          },
          results: {
            finalizedAt: 1700000000000,
            standings: [
              {
                rank: 1,
                pairId: 'p-1',
                player1Name: 'Anna',
                player2Name: 'Bram',
                percentage: 62.5,
                totalScore: 12.5,
              },
              {
                rank: 2,
                pairId: 'p-2',
                player1Name: 'Clara',
                player2Name: 'Daan',
                percentage: 37.5,
                totalScore: 7.5,
              },
            ],
          },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      )
    );

    const detail = await fetchOnlineTournamentDetail('tour-495', {
      workerUrl: 'https://worker.example.test',
      tdToken: 'tdk_495',
      fetchImpl: fetchMock,
    });

    expect(detail.standings).toHaveLength(2);
    expect(detail.standings?.[0].rank).toBe(1);
    expect(detail.standings?.[0].pairLabel).toBe('Anna & Bram');
    expect(detail.standings?.[0].percentage).toBe(62.5);
    expect(detail.standings?.[0].score).toBe(12.5);
  });

  it('rendert een echte totaalstand-tabel in Stap 7 met rang, paar en score/percentage', () => {
    const html = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: 'nl' },
        createElement(TdOnlineTournamentPanel, {
          workerUrl: 'https://worker.example.test',
          tournamentId: 'tour-495',
          tdToken: 'tdk_495',
          initialStep: 7,
          initialDetail: makeFinishedDetail(),
        })
      )
    );

    expect(html).toContain('data-testid="td-final-standings-table"');
    expect(html).toContain('Anna &amp; Bram');
    expect(html).toContain('62.5%');
    expect(html).toContain('Clara &amp; Daan');
    expect(html).toContain('37.5%');
  });
});
