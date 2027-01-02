import { createElement } from 'react';
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider } from '../src/i18n';
import { TdOnlineTournamentPanel } from '../src/components/TdOnlineTournamentPanel';
import type { OnlineTournamentDetail } from '../src/network/onlineTournamentClient';

function makeDetailWithMorePairsThanMovement(): OnlineTournamentDetail {
  const registrations = Array.from({ length: 16 }, (_, i) => ({
    id: `p${i + 1}`,
    pairId: `p${i + 1}`,
    playerName: `Speler ${i + 1}`,
    partnerName: `Partner ${i + 1}`,
    status: 'APPROVED' as const,
  }));
  const seating = Array.from({ length: 14 }, (_, i) => ({
    pairNo: i + 1,
    pairId: `p${i + 1}`,
  }));
  return {
    id: 't-503',
    title: 'Clubavond',
    format: 'MP',
    rounds: 7,
    boardsPerRound: 2,
    maxPairs: 16,
    admissionMode: 'open',
    requiresJoinCode: false,
    status: 'OPEN',
    approvedCount: 16,
    registrations,
    movement: {
      type: 'MITCHELL',
      pairCount: 14,
      hasBye: false,
      rounds: 7,
      boardsPerRound: 2,
      assignments: [
        { round: 1, tableId: 'T1', nsPairId: '1', ewPairId: '2', boardGroup: 1 },
      ],
    },
    boards: [],
    seating,
  };
}

describe('Sessie 503 — Stap 4 toont alle goedgekeurde paren ook als schema kleiner is', () => {
  it('toont 16 slots in Stap 4 wanneer er 16 goedgekeurde paren zijn bij een schema voor 14 paren', () => {
    const html = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: 'nl' },
        createElement(TdOnlineTournamentPanel, {
          workerUrl: 'https://worker.example.test',
          tdToken: 'tdk_503',
          tournamentId: 't-503',
          initialDetail: makeDetailWithMorePairsThanMovement(),
          initialStep: 4,
        })
      )
    );

    expect(html).toContain('data-testid="td-seating-slot-14"');
    expect(html).toContain('data-testid="td-seating-slot-15"');
    expect(html).toContain('data-testid="td-seating-slot-16"');
    expect(html).toContain('data-testid="td-seating-reshuffle-btn"');
  });
});
