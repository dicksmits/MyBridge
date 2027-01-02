import { createElement } from 'react';
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider } from '../src/i18n';
import { TdOnlineTournamentPanel } from '../src/components/TdOnlineTournamentPanel';
import type { OnlineTournamentDetail } from '../src/network/onlineTournamentClient';

function makeDetail(status: OnlineTournamentDetail['status'], currentRound: number): OnlineTournamentDetail {
  return {
    id: 't-504',
    title: 'Clubavond',
    format: 'MP',
    rounds: 3,
    boardsPerRound: 2,
    admissionMode: 'open',
    requiresJoinCode: false,
    status,
    currentRound,
    approvedCount: 4,
    registrations: [
      { id: 'p1', pairId: 'p1', playerName: 'A', partnerName: 'B', status: 'APPROVED' },
      { id: 'p2', pairId: 'p2', playerName: 'C', partnerName: 'D', status: 'APPROVED' },
      { id: 'p3', pairId: 'p3', playerName: 'E', partnerName: 'F', status: 'APPROVED' },
      { id: 'p4', pairId: 'p4', playerName: 'G', partnerName: 'H', status: 'APPROVED' },
    ],
    boards: [],
    seating: [
      { pairNo: 1, pairId: 'p1' },
      { pairNo: 2, pairId: 'p2' },
      { pairNo: 3, pairId: 'p3' },
      { pairNo: 4, pairId: 'p4' },
    ],
  };
}

describe('Sessie 504 — Willekeurig indelen zichtbaar bij CLOSED ook na eerdere start', () => {
  it('toont td-seating-reshuffle-btn wanneer status CLOSED is en currentRound > 0', () => {
    const html = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: 'nl' },
        createElement(TdOnlineTournamentPanel, {
          workerUrl: 'https://worker.example.test',
          tdToken: 'tdk_504',
          tournamentId: 't-504',
          initialDetail: makeDetail('CLOSED', 1),
          initialStep: 4,
        })
      )
    );
    expect(html).toContain('data-testid="td-seating-reshuffle-btn"');
  });

  it('verbergt td-seating-reshuffle-btn wanneer status RUNNING of FINISHED is', () => {
    const htmlRunning = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: 'nl' },
        createElement(TdOnlineTournamentPanel, {
          workerUrl: 'https://worker.example.test',
          tdToken: 'tdk_504',
          tournamentId: 't-504',
          initialDetail: makeDetail('RUNNING', 1),
          initialStep: 4,
        })
      )
    );
    expect(htmlRunning).not.toContain('data-testid="td-seating-reshuffle-btn"');
  });
});
