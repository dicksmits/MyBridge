import { createElement } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import {
  createOnlineCompetition,
  fetchOnlineCompetitionDetail,
  updateOnlineCompetitionRules,
} from '../src/network/onlineTournamentClient';
import { TdCompetitionsPanel } from '../src/components/TdCompetitionsPanel';

describe('Sessie 497 — Competitieregels, driemanschappen (teams) en buiten mededinging', () => {
  it('stuurt minSessionsForRanking, missedSessionPercentage en teams mee bij create en PATCH', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      new Response(
        JSON.stringify({
          ok: true,
          competition: {
            id: 'comp-497',
            name: 'Maandagcompetitie',
            scoringFormat: 'MP',
            minSessionsForRanking: 3,
            missedSessionPercentage: 45,
            teams: [
              { id: 't-abc', label: 'Anna / Bram / Clara', members: ['Anna', 'Bram', 'Clara'] },
            ],
            tournamentIds: [],
          },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      )
    );

    const created = await createOnlineCompetition(
      'Maandagcompetitie',
      'tdk_497',
      { workerUrl: 'https://worker.example.test', fetchImpl: fetchMock },
      { minSessionsForRanking: 3, missedSessionPercentage: 45 }
    );
    expect(created.id).toBe('comp-497');
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toMatchObject({
      name: 'Maandagcompetitie',
      scoringFormat: 'MP',
      minSessionsForRanking: 3,
      missedSessionPercentage: 45,
    });

    await updateOnlineCompetitionRules(
      'comp-497',
      {
        minSessionsForRanking: 3,
        missedSessionPercentage: 45,
        teams: [
          { id: 't-abc', label: 'Anna / Bram / Clara', members: ['Anna', 'Bram', 'Clara'] },
        ],
      },
      'tdk_497',
      { workerUrl: 'https://worker.example.test', fetchImpl: fetchMock }
    );
    expect(String(fetchMock.mock.calls[1][0])).toBe(
      'https://worker.example.test/competitions/comp-497'
    );
    expect(fetchMock.mock.calls[1][1]?.method).toBe('PATCH');
  });

  it('normaliseert qualified: false en rank: null uit GET /competitions/:id', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      new Response(
        JSON.stringify({
          ok: true,
          competition: {
            id: 'comp-497',
            name: 'Maandagcompetitie',
            scoringFormat: 'MP',
            minSessionsForRanking: 3,
            missedSessionPercentage: 45,
            tournamentIds: ['t1', 't2', 't3', 't4'],
          },
          standings: [
            {
              rank: 1,
              pairId: 'p1',
              player1Name: 'Anna',
              player2Name: 'Bram',
              tournamentsPlayed: 4,
              averagePercentage: 58,
              qualified: true,
            },
            {
              rank: null,
              pairId: 'p2',
              player1Name: 'Clara',
              player2Name: 'Daan',
              tournamentsPlayed: 2,
              averagePercentage: 62,
              qualified: false,
            },
          ],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      )
    );

    const detail = await fetchOnlineCompetitionDetail('comp-497', {
      workerUrl: 'https://worker.example.test',
      fetchImpl: fetchMock,
    });
    expect(detail.standings[0].qualified).toBe(true);
    expect(detail.standings[0].rank).toBe(1);
    expect(detail.standings[1].qualified).toBe(false);
    expect(detail.standings[1].rank).toBeNull();
  });

  it('rendert regelvelden, driemanschap-sectie en badge buiten mededinging in TdCompetitionsPanel', () => {
    const html = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: 'nl' },
        createElement(TdCompetitionsPanel, {
          workerUrl: 'https://worker.example.test',
          tdToken: 'tdk_497',
          initialDetail: {
            competition: {
              id: 'comp-497',
              name: 'Maandagcompetitie',
              minSessionsForRanking: 3,
              missedSessionPercentage: 45,
              teams: [
                { id: 't-abc', label: 'Anna / Bram / Clara', members: ['Anna', 'Bram', 'Clara'] },
              ],
              tournamentIds: ['t1', 't2', 't3', 't4'],
            },
            scoringFormat: 'MP',
            tournamentCount: 4,
            standings: [
              {
                rank: 1,
                pairId: 'team:t-abc',
                pairLabel: 'Anna / Bram / Clara',
                tournamentsPlayed: 4,
                averagePercentage: 58,
                qualified: true,
              },
              {
                rank: null,
                pairId: 'p2',
                pairLabel: 'Clara & Daan',
                tournamentsPlayed: 2,
                averagePercentage: 62,
                qualified: false,
              },
            ],
          },
        })
      )
    );

    expect(html).toContain('data-testid="td-comp-min-sessions-input"');
    expect(html).toContain('data-testid="td-comp-missed-pct-input"');
    expect(html).toContain('data-testid="td-comp-teams-section"');
    expect(html).toContain('Anna / Bram / Clara');
    expect(html).toContain('buiten mededinging');
  });

  it('heeft volledige NL/EN/FR-pariteit voor de nieuwe competitieregels-sleutels', () => {
    const keys = [
      'tdCompetitiesMinZittingenLabel',
      'tdCompetitiesAfwezigPctLabel',
      'tdCompetitiesRegelsOpslaanKnop',
      'tdCompetitiesRegelsOpgeslagenMelding',
      'tdCompetitiesTeamsTitel',
      'tdCompetitiesBuitenMededingingLabel',
    ] as const;

    for (const k of keys) {
      expect(nlVertalingen.onlineTournaments?.[k]).toBeTruthy();
      expect(enVertalingen.onlineTournaments?.[k]).toBeTruthy();
      expect(frVertalingen.onlineTournaments?.[k]).toBeTruthy();
    }
  });
});
