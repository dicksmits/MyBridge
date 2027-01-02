import { describe, it, expect, vi } from 'vitest';
import {
  createOnlineTournament,
  resolveTdDisplayNameFallback,
} from '../src/network/onlineTournamentClient';

describe('Sessie 479 — Fallback voor optionele TD-weergavenaam bij aanmaken toernooi', () => {
  it('1. resolveTdDisplayNameFallback volgt exact de prioriteit: invoer -> sessionDisplayName -> deel voor @ -> Wedstrijdleider', () => {
    expect(
      resolveTdDisplayNameFallback({
        tdName: '  Pieter de Wit  ',
        sessionDisplayName: 'Session TD',
        accountEmail: 'td@club.nl',
      })
    ).toBe('Pieter de Wit');

    expect(
      resolveTdDisplayNameFallback({
        tdName: '   ',
        sessionDisplayName: '  Anna Bakker ',
        accountEmail: 'anna@club.nl',
      })
    ).toBe('Anna Bakker');

    expect(
      resolveTdDisplayNameFallback({
        tdName: '',
        sessionDisplayName: '   ',
        accountEmail: 'b.smits@bridgeclub.nl',
      })
    ).toBe('b.smits');

    expect(
      resolveTdDisplayNameFallback({
        tdName: '   ',
        sessionDisplayName: '',
        accountEmail: '@ongeldig.nl',
      })
    ).toBe('Wedstrijdleider');

    expect(resolveTdDisplayNameFallback({})).toBe('Wedstrijdleider');
  });

  it('2. createOnlineTournament stuurt altijd een niet-lege tdDisplayName mee bij lege of ontbrekende tdName', async () => {
    const sentBodies: Array<Record<string, unknown>> = [];
    const mockFetch = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      sentBodies.push(JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>);
      return new Response(
        JSON.stringify({
          ok: true,
          tournament: {
            id: 'tour-479',
            title: 'Clubavond',
            dateIso: '2026-12-31T19:30:00.000Z',
            scoringFormat: 'MP',
            rounds: 4,
            boardsPerRound: 4,
            admissionMode: 'OPEN',
            status: 'OPEN',
            tdDisplayName: sentBodies[sentBodies.length - 1].tdDisplayName,
          },
          tdToken: 'tdk_479',
          tdRecoveryCode: 'ABCD-1234',
        }),
        { status: 201, headers: { 'Content-Type': 'application/json' } }
      );
    });

    await createOnlineTournament(
      {
        title: 'Clubavond 1',
        format: 'MP',
        rounds: 4,
        boardsPerRound: 4,
        tdName: '   ',
      },
      {
        workerUrl: 'https://worker.test',
        tdAuthToken: 'sess_479',
        fetchImpl: mockFetch as unknown as typeof fetch,
      }
    );

    await createOnlineTournament(
      {
        title: 'Clubavond 2',
        format: 'MP',
        rounds: 4,
        boardsPerRound: 4,
      },
      {
        workerUrl: 'https://worker.test',
        tdAuthToken: 'sess_479',
        tdDisplayName: 'Karel TD',
        fetchImpl: mockFetch as unknown as typeof fetch,
      }
    );

    await createOnlineTournament(
      {
        title: 'Clubavond 3',
        format: 'MP',
        rounds: 4,
        boardsPerRound: 4,
      },
      {
        workerUrl: 'https://worker.test',
        tdAuthToken: 'sess_479',
        tdEmail: 'leider.noord@bridge.nl',
        fetchImpl: mockFetch as unknown as typeof fetch,
      }
    );

    expect(sentBodies[0].tdDisplayName).toBe('Wedstrijdleider');
    expect(sentBodies[1].tdDisplayName).toBe('Karel TD');
    expect(sentBodies[2].tdDisplayName).toBe('leider.noord');
  });
});
