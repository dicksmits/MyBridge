import { createElement } from 'react';
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider } from '../src/i18n';
import { TdOnlineTournamentPanel } from '../src/components/TdOnlineTournamentPanel';
import { OnlineTournamentsView } from '../src/ui/components/OnlineTournamentsView';
import type { OnlineTournamentDetail } from '../src/network/onlineTournamentClient';

function makeDetail(maxPairs?: number): OnlineTournamentDetail {
  return {
    id: 't-501',
    title: 'Donderdagavond',
    format: 'MP',
    rounds: 3,
    boardsPerRound: 2,
    ...(maxPairs ? { maxPairs } : {}),
    admissionMode: 'approval',
    requiresJoinCode: false,
    status: 'OPEN',
    approvedCount: 3,
    pendingCount: 2,
    registrations: [
      { id: 'p1', pairId: 'p1', playerName: 'Anna', partnerName: 'Bram', status: 'APPROVED' },
      { id: 'p2', pairId: 'p2', playerName: 'Clara', partnerName: 'Daan', status: 'APPROVED' },
      { id: 'p3', pairId: 'p3', playerName: 'Eva', partnerName: 'Frank', status: 'APPROVED' },
      { id: 'p4', pairId: 'p4', playerName: 'Gert', partnerName: 'Hanna', status: 'PENDING' },
      { id: 'p5', pairId: 'p5', playerName: 'Ivo', partnerName: 'Joke', status: 'PENDING' },
    ],
    boards: [],
    seating: [],
  };
}

describe('Sessie 501 — Aantal ingeschreven paren direct zichtbaar', () => {
  it('toont in TdOnlineTournamentPanel bovenaan het aantal goedgekeurde paren (met en zonder maxPairs)', () => {
    const htmlWithMax = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: 'nl' },
        createElement(TdOnlineTournamentPanel, {
          workerUrl: 'https://worker.example.test',
          tdToken: 'tdk_501',
          tournamentId: 't-501',
          initialDetail: makeDetail(12),
          initialStep: 1,
        })
      )
    );
    expect(htmlWithMax).toContain('data-testid="td-approved-count-badge"');
    expect(htmlWithMax).toContain('3 / 12');

    const htmlNoMax = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: 'nl' },
        createElement(TdOnlineTournamentPanel, {
          workerUrl: 'https://worker.example.test',
          tdToken: 'tdk_501',
          tournamentId: 't-501',
          initialDetail: makeDetail(),
          initialStep: 1,
        })
      )
    );
    expect(htmlNoMax).toContain('data-testid="td-approved-count-badge"');
    expect(htmlNoMax).toContain('3');
  });

  it('toont op de toernooikaart in OnlineTournamentsView ook het aantal wachtende inschrijvingen', () => {
    const html = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: 'nl' },
        createElement(OnlineTournamentsView, {
          workerUrl: 'https://worker.example.test',
          initialTournaments: [
            {
              id: 't-501',
              title: 'Donderdagavond',
              format: 'MP',
              rounds: 3,
              boardsPerRound: 2,
              maxPairs: 12,
              admissionMode: 'approval',
              requiresJoinCode: false,
              status: 'OPEN',
              approvedCount: 3,
              pendingCount: 2,
            },
          ],
        })
      )
    );
    expect(html).toContain('3 / 12');
    expect(html).toContain('data-testid="online-tournament-pending-badge-t-501"');
  });
});
