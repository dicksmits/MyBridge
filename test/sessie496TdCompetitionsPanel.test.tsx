import { createElement } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import { fetchOnlineCompetitionDetail } from '../src/network/onlineTournamentClient';
import { TdCompetitionsPanel } from '../src/components/TdCompetitionsPanel';

describe('Sessie 496 — Zelfstandige Competities-kaart in TD-dashboard', () => {
  it('normaliseert GET /competitions/:id inclusief totaalstand en opkomst (tournamentsPlayed)', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      new Response(
        JSON.stringify({
          ok: true,
          competition: {
            id: 'comp-najaar',
            name: 'Najaarscompetitie',
            scoringFormat: 'MP',
            tournamentIds: ['t1', 't2'],
          },
          standings: [
            {
              rank: 1,
              pairKey: 'anna|bram',
              pairId: 'p1',
              player1Name: 'Anna',
              player2Name: 'Bram',
              tournamentsPlayed: 2,
              totalScore: 25,
              averagePercentage: 58.4,
            },
            {
              rank: 2,
              pairKey: 'clara|daan',
              pairId: 'p2',
              player1Name: 'Clara',
              player2Name: 'Daan',
              tournamentsPlayed: 1,
              totalScore: 11,
              averagePercentage: 52.0,
            },
          ],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      )
    );

    const detail = await fetchOnlineCompetitionDetail('comp-najaar', {
      workerUrl: 'https://worker.example.test',
      fetchImpl: fetchMock,
    });

    expect(detail.competition.id).toBe('comp-najaar');
    expect(detail.scoringFormat).toBe('MP');
    expect(detail.tournamentCount).toBe(2);
    expect(detail.standings).toHaveLength(2);
    expect(detail.standings[0].pairLabel).toBe('Anna & Bram');
    expect(detail.standings[0].tournamentsPlayed).toBe(2);
    expect(detail.standings[0].averagePercentage).toBe(58.4);
    expect(detail.standings[1].tournamentsPlayed).toBe(1);
  });

  it('rendert de zelfstandige Competities-kaart met totaalstand-tabel en opkomstkolom', () => {
    const html = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: 'nl' },
        createElement(TdCompetitionsPanel, {
          workerUrl: 'https://worker.example.test',
          tdToken: 'tdk_496',
          initialDetail: {
            competition: {
              id: 'comp-najaar',
              name: 'Najaarscompetitie',
              tournamentIds: ['t1', 't2'],
            },
            scoringFormat: 'MP',
            tournamentCount: 2,
            standings: [
              {
                rank: 1,
                pairId: 'p1',
                pairLabel: 'Anna & Bram',
                tournamentsPlayed: 2,
                totalScore: 25,
                averagePercentage: 58.4,
              },
              {
                rank: 2,
                pairId: 'p2',
                pairLabel: 'Clara & Daan',
                tournamentsPlayed: 1,
                totalScore: 11,
                averagePercentage: 52.0,
              },
            ],
          },
        })
      )
    );

    expect(html).toContain('data-testid="td-competitions-panel"');
    expect(html).toContain('data-testid="td-competition-standings-table"');
    expect(html).toContain('Najaarscompetitie');
    expect(html).toContain('Anna &amp; Bram');
    expect(html).toContain('58.4%');
    expect(html).toContain('1/2');
  });

  it('heeft volledige NL/EN/FR-pariteit voor de nieuwe competitiesleutels', () => {
    const keys = [
      'tdCompetitiesTitel',
      'tdCompetitiesUitleg',
      'tdCompetitiesZittingenAantal',
      'tdCompetitiesOpkomstKolom',
      'tdCompetitiesGemiddeldKolom',
      'tdCompetitiesKoppelZittingPlaceholder',
      'tdCompetitiesGeenStandMelding',
      'tdCompetitiesZittingGekoppeldMelding',
    ] as const;

    for (const k of keys) {
      expect(nlVertalingen.onlineTournaments?.[k]).toBeTruthy();
      expect(enVertalingen.onlineTournaments?.[k]).toBeTruthy();
      expect(frVertalingen.onlineTournaments?.[k]).toBeTruthy();
    }
  });
});
