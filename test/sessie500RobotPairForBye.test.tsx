import { createElement } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import {
  normalizeOnlineRegistration,
  registerRobotPairForBye,
  type OnlineTournamentDetail,
} from '../src/network/onlineTournamentClient';
import { TdOnlineTournamentPanel } from '../src/components/TdOnlineTournamentPanel';

function makeDetailWithBye(withRobotPair: boolean): OnlineTournamentDetail {
  const registrations = [
    {
      id: 'p1',
      pairId: 'p1',
      playerName: 'Anna',
      partnerName: 'Bram',
      status: 'APPROVED' as const,
    },
    {
      id: 'p2',
      pairId: 'p2',
      playerName: 'Clara',
      partnerName: 'Daan',
      status: 'APPROVED' as const,
    },
    {
      id: 'p3',
      pairId: 'p3',
      playerName: 'Eva',
      partnerName: 'Frank',
      status: 'APPROVED' as const,
    },
  ];
  if (withRobotPair) {
    registrations.push({
      id: 'robot-1',
      pairId: 'robot-1',
      playerName: 'Robot 1',
      partnerName: 'Robot 2',
      status: 'APPROVED' as const,
      isRobot: true,
    } as (typeof registrations)[number]);
  }
  return {
    id: 't-500',
    title: 'Clubavond',
    format: 'MP',
    rounds: 3,
    boardsPerRound: 2,
    admissionMode: 'open',
    requiresJoinCode: false,
    status: 'OPEN',
    approvedCount: registrations.length,
    registrations,
    movement: {
      type: 'HOWELL',
      pairCount: 4,
      hasBye: true,
      rounds: 3,
      boardsPerRound: 2,
      assignments: [
        { round: 1, tableId: 'T1', nsPairId: '1', ewPairId: '2', boardGroup: 1 },
        { round: 1, tableId: 'T2', nsPairId: '3', ewPairId: '4', boardGroup: 2 },
      ],
    },
    boards: [],
    seating: withRobotPair
      ? [
          { pairNo: 1, pairId: 'p1' },
          { pairNo: 2, pairId: 'p2' },
          { pairNo: 3, pairId: 'p3' },
          { pairNo: 4, pairId: 'robot-1' },
        ]
      : [
          { pairNo: 1, pairId: 'p1' },
          { pairNo: 2, pairId: 'p2' },
          { pairNo: 3, pairId: 'p3' },
          { pairNo: 4, pairId: null },
        ],
  };
}

describe('Sessie 500 — Robotpaar inzetten bij stilzit (BYE), zonder eindstand', () => {
  it('normaliseert isRobot op OnlineRegistration', () => {
    const robot = normalizeOnlineRegistration({
      pairId: 'robot-1',
      player1Name: 'Robot 1',
      player2Name: 'Robot 2',
      status: 'APPROVED',
      isRobot: true,
    });
    expect(robot.isRobot).toBe(true);
    expect(robot.playerName).toBe('Robot 1');
    expect(robot.partnerName).toBe('Robot 2');

    const human = normalizeOnlineRegistration({
      pairId: 'p1',
      player1Name: 'Anna',
      player2Name: 'Bram',
      status: 'APPROVED',
    });
    expect(human.isRobot).toBeUndefined();
  });

  it('roept POST /tournaments/:id/registrations/by-td aan met isRobot: true', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      new Response(
        JSON.stringify({
          ok: true,
          registration: {
            pairId: 'robot-99',
            player1Name: 'Robot 1',
            player2Name: 'Robot 2',
            status: 'APPROVED',
            isRobot: true,
          },
        }),
        { status: 201, headers: { 'content-type': 'application/json' } }
      )
    );

    const reg = await registerRobotPairForBye('t-500', 'tdk_500', {
      workerUrl: 'https://worker.example.test',
      fetchImpl: fetchMock,
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(String(url)).toContain('/tournaments/t-500/registrations/by-td');
    expect(init?.method).toBe('POST');
    expect(JSON.parse(String(init?.body))).toEqual({
      isRobot: true,
      player1Name: 'Robot 1',
      player2Name: 'Robot 2',
    });
    expect(reg.isRobot).toBe(true);
    expect(reg.pairId).toBe('robot-99');
  });

  it('toont in Stap 4 de knop Robotpaar inzetten bij een stilzit en de badge voor een robotpaar', () => {
    const htmlWithBye = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: 'nl' },
        createElement(TdOnlineTournamentPanel, {
          workerUrl: 'https://worker.example.test',
          tdToken: 'tdk_500',
          tournamentId: 't-500',
          initialDetail: makeDetailWithBye(false),
          initialStep: 4,
        })
      )
    );
    expect(htmlWithBye).toContain('data-testid="td-step4-add-robot-bye-btn"');

    const htmlWithRobot = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: 'nl' },
        createElement(TdOnlineTournamentPanel, {
          workerUrl: 'https://worker.example.test',
          tdToken: 'tdk_500',
          tournamentId: 't-500',
          initialDetail: makeDetailWithBye(true),
          initialStep: 4,
        })
      )
    );
    expect(htmlWithRobot).not.toContain('data-testid="td-step4-add-robot-bye-btn"');
    expect(htmlWithRobot).toContain('data-testid="td-robot-pair-badge"');
  });

  it('heeft volledige NL/EN/FR-pariteit voor de robotpaar-sleutels', () => {
    const keys = [
      'robotPaarInzettenStilzitKnop',
      'robotPaarBadge',
      'robotPaarIngezetMelding',
    ] as const;
    for (const key of keys) {
      expect(nlVertalingen.onlineTournaments[key]).toBeTruthy();
      expect(enVertalingen.onlineTournaments?.[key]).toBeTruthy();
      expect(frVertalingen.onlineTournaments?.[key]).toBeTruthy();
    }
  });
});
