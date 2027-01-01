import { createElement } from 'react';
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import {
  TdOnlineTournamentPanel,
  getTdStepPrerequisite,
} from '../src/components/TdOnlineTournamentPanel';
import type { OnlineTournamentDetail } from '../src/network/onlineTournamentClient';

function makeDetail(overrides: Partial<OnlineTournamentDetail> = {}): OnlineTournamentDetail {
  return {
    id: 'tour-491',
    title: 'Clubavond 491',
    date: '2027-01-01T19:30:00Z',
    format: 'MP',
    status: 'OPEN',
    currentRound: 1,
    rounds: 3,
    boardsPerRound: 4,
    boardsCount: 0,
    tables: [],
    flags: [],
    registrations: [],
    admissionMode: 'open',
    approvedCount: 4,
    requiresJoinCode: false,
    ...overrides,
  };
}

describe('Sessie 491 — Begeleide 7-stappen TD-toernooiflow', () => {
  it('berekent exact welke voorgaande stap eerst opgeslagen moet worden', () => {
    // Stap 4 zonder schema -> verwijst naar Stap 2
    expect(
      getTdStepPrerequisite(4, {
        status: 'CLOSED',
        hasMovement: false,
        hasBoards: false,
        hasSeating: false,
      })
    ).toBe(2);

    // Stap 4 mét schema -> klaar om in te delen (null)
    expect(
      getTdStepPrerequisite(4, {
        status: 'CLOSED',
        hasMovement: true,
        hasBoards: false,
        hasSeating: false,
      })
    ).toBeNull();

    // Stap 5 zonder schema -> Stap 2; mét schema zonder spellen -> Stap 3; zonder indeling -> Stap 4
    expect(
      getTdStepPrerequisite(5, {
        status: 'CLOSED',
        hasMovement: false,
        hasBoards: true,
        hasSeating: true,
      })
    ).toBe(2);
    expect(
      getTdStepPrerequisite(5, {
        status: 'CLOSED',
        hasMovement: true,
        hasBoards: false,
        hasSeating: true,
      })
    ).toBe(3);
    expect(
      getTdStepPrerequisite(5, {
        status: 'CLOSED',
        hasMovement: true,
        hasBoards: true,
        hasSeating: false,
      })
    ).toBe(4);
    expect(
      getTdStepPrerequisite(5, {
        status: 'RUNNING',
        hasMovement: false,
        hasBoards: false,
        hasSeating: false,
      })
    ).toBeNull();
  });

  it('toont een duidelijke begeleidingsbanner met knop naar Stap 2 als de TD op Stap 4 staat zonder opgeslagen schema', () => {
    const html = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: 'nl' },
        createElement(TdOnlineTournamentPanel, {
          workerUrl: 'https://worker.example.test',
          tournamentId: 'tour-491',
          tdToken: 'tdk_491',
          initialStep: 4,
          initialDetail: makeDetail({ status: 'CLOSED', movement: undefined }),
        })
      )
    );

    expect(html).toContain('data-testid="td-step-prereq-banner"');
    expect(html).toContain('data-testid="td-step-prereq-goto-2"');
  });

  it('toont geen waarschuwingsbanner op Stap 4 wanneer het schema wel is opgeslagen', () => {
    const html = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: 'nl' },
        createElement(TdOnlineTournamentPanel, {
          workerUrl: 'https://worker.example.test',
          tournamentId: 'tour-491',
          tdToken: 'tdk_491',
          initialStep: 4,
          initialDetail: makeDetail({
            status: 'CLOSED',
            movement: {
              type: 'HOWELL',
              pairCount: 4,
              hasBye: false,
              rounds: 3,
              boardsPerRound: 4,
              tableCount: 2,
            },
          }),
        })
      )
    );

    expect(html).not.toContain('data-testid="td-step-prereq-banner"');
  });

  it('heeft volledige NL/EN/FR-pariteit voor de flow-begeleidingssleutels', () => {
    const keys = [
      'tdStapVereistSchemaMelding',
      'tdStapVereistSpellenMelding',
      'tdStapVereistIndelingMelding',
      'tdStapGaNaarStapKnop',
    ] as const;

    for (const key of keys) {
      expect(nlVertalingen.onlineTournaments?.[key]).toBeTruthy();
      expect(enVertalingen.onlineTournaments?.[key]).toBeTruthy();
      expect(frVertalingen.onlineTournaments?.[key]).toBeTruthy();
    }
  });
});
