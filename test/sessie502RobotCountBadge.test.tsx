import { createElement } from 'react';
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import { TdOnlineTournamentPanel } from '../src/components/TdOnlineTournamentPanel';
import type { OnlineTournamentDetail } from '../src/network/onlineTournamentClient';

function makeDetailWithRobot(): OnlineTournamentDetail {
  const humanRegs = Array.from({ length: 3 }, (_, i) => ({
    id: `p${i + 1}`,
    pairId: `p${i + 1}`,
    playerName: `Speler ${i + 1}`,
    partnerName: `Partner ${i + 1}`,
    status: 'APPROVED' as const,
  }));
  const robotReg = {
    id: 'robot-1',
    pairId: 'robot-1',
    playerName: 'Robot 1',
    partnerName: 'Robot 2',
    status: 'APPROVED' as const,
    isRobot: true,
  };
  return {
    id: 't-502',
    title: 'Clubavond',
    format: 'MP',
    rounds: 3,
    boardsPerRound: 2,
    maxPairs: 4,
    admissionMode: 'open',
    requiresJoinCode: false,
    status: 'OPEN',
    approvedCount: 4,
    registrations: [...humanRegs, robotReg],
    boards: [],
    seating: [
      { pairNo: 1, pairId: 'p1' },
      { pairNo: 2, pairId: 'p2' },
      { pairNo: 3, pairId: 'p3' },
      { pairNo: 4, pairId: 'robot-1' },
    ],
  };
}

describe('Sessie 502 — Onderscheid echte paren en robotparen in tellers', () => {
  it('telt robotparen apart in de bovenbalk-badge (3 / 4 i.p.v. 4 / 4) en toont +1 robot badge', () => {
    const html = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: 'nl' },
        createElement(TdOnlineTournamentPanel, {
          workerUrl: 'https://worker.example.test',
          tdToken: 'tdk_502',
          tournamentId: 't-502',
          initialDetail: makeDetailWithRobot(),
          initialStep: 4,
        })
      )
    );

    expect(html).toContain('data-testid="td-approved-count-badge"');
    expect(html).toContain('3 / 4');
    expect(html).not.toContain('4 / 4');
    expect(html).toContain('data-testid="td-robot-count-badge"');
    expect(html).toContain('+1 robot');
    expect(html).toContain('data-testid="td-remove-robot-pair-btn"');
  });

  it('heeft volledige NL/EN/FR-pariteit voor de nieuwe robotsleutels', () => {
    const keys = ['robotAantalBadge', 'robotPaarVerwijderenKnop'] as const;
    for (const key of keys) {
      expect(nlVertalingen.onlineTournaments[key]).toBeTruthy();
      expect(enVertalingen.onlineTournaments?.[key]).toBeTruthy();
      expect(frVertalingen.onlineTournaments?.[key]).toBeTruthy();
    }
  });
});
