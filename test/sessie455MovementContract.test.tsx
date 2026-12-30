import { describe, it, expect, vi } from 'vitest';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import {
  OnlineTournamentApiError,
  formatOnlineTournamentApiError,
  generateOnlineMovementAssignments,
  getOnlineTournamentErrorKey,
  parseCustomMovementJson,
  saveOnlineTournamentMovement,
  fetchOnlineTournamentDetail,
} from '../src/network/onlineTournamentClient';

function makeJsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('Sessie 455 — PUT /tournaments/:id/movement backend-contract & foutdetails (INVALID_MOVEMENT)', () => {
  it('1. stuurt exact het backend-contract { type, name, totalPairs, isOdd, rounds, boardsPerRound, assignments } zonder oude keys', async () => {
    const calls: Array<{ url: string; method: string; body: Record<string, unknown> }> = [];
    const mockFetch = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      calls.push({
        url: String(url),
        method: init?.method ?? 'GET',
        body: init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {},
      });
      return makeJsonResponse({
        ok: true,
        movement: {
          type: 'MITCHELL',
          name: 'Club Mitchell 7 paren',
          totalPairs: 7,
          isOdd: true,
          rounds: 4,
          boardsPerRound: 4,
          assignments: [
            { round: 1, tableId: 'T1', nsPairId: '1', ewPairId: '5', boardGroup: 1 },
          ],
        },
      });
    });

    const saved = await saveOnlineTournamentMovement(
      'tour-455',
      {
        type: 'MITCHELL',
        name: 'Club Mitchell 7 paren',
        pairCount: 7,
        hasBye: true,
        rounds: 4,
        boardsPerRound: 4,
      },
      'td-secret',
      { workerUrl: 'https://worker.test', fetchImpl: mockFetch }
    );

    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe('https://worker.test/tournaments/tour-455/movement');
    expect(calls[0].method).toBe('PUT');

    const body = calls[0].body;
    expect(body.type).toBe('MITCHELL');
    expect(body.name).toBe('Club Mitchell 7 paren');
    expect(body.totalPairs).toBe(7);
    expect(body.isOdd).toBe(true);
    expect(body.rounds).toBe(4);
    expect(body.boardsPerRound).toBe(4);
    expect(Array.isArray(body.assignments)).toBe(true);
    const assignments = body.assignments as Array<Record<string, unknown>>;
    expect(assignments.length).toBeGreaterThan(0);
    expect(assignments.some((a) => a.nsPairId === 'BYE' || a.ewPairId === 'BYE')).toBe(true);
    for (const a of assignments) {
      expect(typeof a.round).toBe('number');
      expect(typeof a.tableId).toBe('string');
      expect(typeof a.nsPairId).toBe('string');
      expect(typeof a.ewPairId).toBe('string');
      expect(a.boardGroup !== undefined).toBe(true);
    }

    // Oude niet-contractkeys mogen niet meer verstuurd worden
    expect('pairCount' in body).toBe(false);
    expect('hasBye' in body).toBe(false);
    expect('customSchema' in body).toBe(false);

    // Backend response met totalPairs / isOdd / assignments wordt correct teruggelezen
    expect(saved.pairCount).toBe(7);
    expect(saved.hasBye).toBe(true);
    expect(saved.name).toBe('Club Mitchell 7 paren');
    expect(saved.assignments).toHaveLength(1);
  });

  it('2. genereert geldige non-empty assignments voor HOWELL, MITCHELL en MULTIPLEX (even en oneven paren)', () => {
    const cases: Array<{
      type: 'HOWELL' | 'MITCHELL' | 'MULTIPLEX';
      pairCount: number;
      rounds: number;
      boardsPerRound: number;
    }> = [
      { type: 'HOWELL', pairCount: 6, rounds: 5, boardsPerRound: 4 },
      { type: 'HOWELL', pairCount: 5, rounds: 5, boardsPerRound: 4 },
      { type: 'HOWELL', pairCount: 8, rounds: 7, boardsPerRound: 3 },
      { type: 'HOWELL', pairCount: 10, rounds: 4, boardsPerRound: 4 },
      { type: 'MITCHELL', pairCount: 8, rounds: 4, boardsPerRound: 4 },
      { type: 'MULTIPLEX', pairCount: 12, rounds: 6, boardsPerRound: 4 },
      { type: 'MULTIPLEX', pairCount: 10, rounds: 6, boardsPerRound: 4 },
      { type: 'MULTIPLEX', pairCount: 9, rounds: 6, boardsPerRound: 4 },
    ];

    for (const c of cases) {
      const assignments = generateOnlineMovementAssignments(c);
      expect(assignments.length).toBeGreaterThan(0);
      const uniqueRounds = new Set(assignments.map((a) => a.round));
      expect(uniqueRounds.size).toBe(c.rounds);
      if (c.pairCount % 2 === 1) {
        expect(assignments.some((a) => a.nsPairId === 'BYE' || a.ewPairId === 'BYE')).toBe(true);
      }
      for (const a of assignments) {
        expect(a.nsPairId).not.toBe(a.ewPairId);
        expect(a.tableId.length).toBeGreaterThan(0);
      }
    }
  });

  it('3. parst CUSTOM_JSON met expliciete assignments, NBB ronden/tafels en metadata-only (fallback-generatie)', () => {
    const explicit = parseCustomMovementJson(
      JSON.stringify({
        type: 'CUSTOM_JSON',
        name: 'Eigen schema',
        totalPairs: 4,
        isOdd: false,
        rounds: 2,
        boardsPerRound: 4,
        assignments: [
          { round: 1, tableId: 'T1', nsPairId: '1', ewPairId: '2', boardGroup: 'A' },
          { round: 1, tableId: 'T2', nsPairId: '3', ewPairId: '4', boardGroup: 'B' },
          { round: 2, tableId: 'T1', nsPairId: '1', ewPairId: '3', boardGroup: 'A' },
          { round: 2, tableId: 'T2', nsPairId: '2', ewPairId: '4', boardGroup: 'B' },
        ],
      })
    );
    expect(explicit.name).toBe('Eigen schema');
    expect(explicit.pairCount).toBe(4);
    expect(explicit.hasBye).toBe(false);
    expect(explicit.assignments).toHaveLength(4);
    expect(explicit.assignments?.[0]).toEqual({
      round: 1,
      tableId: 'T1',
      nsPairId: '1',
      ewPairId: '2',
      boardGroup: 'A',
    });

    const nbb = parseCustomMovementJson(
      JSON.stringify({
        naam: 'NBB Import',
        aantalParen: 5,
        spellenPerRonde: 4,
        ronden: [
          {
            rondeNummer: 1,
            tafels: [
              { tafelNummer: 1, nsPaar: 1, ewPaar: 2, spelSetNummer: 1 },
              { tafelNummer: 2, nsPaar: 3, ewPaar: 6, spelSetNummer: 2 },
            ],
          },
        ],
      })
    );
    expect(nbb.name).toBe('NBB Import');
    expect(nbb.pairCount).toBe(5);
    expect(nbb.hasBye).toBe(true);
    expect(nbb.assignments).toHaveLength(2);
    expect(nbb.assignments?.[1].ewPairId).toBe('BYE');

    const metaOnly = parseCustomMovementJson(
      JSON.stringify({
        type: 'CUSTOM_JSON',
        pairCount: 5,
        hasBye: true,
        rounds: 5,
        boardsPerRound: 4,
      }),
      'club-import.json'
    );
    expect(metaOnly.name).toBe('club-import.json');
    expect(metaOnly.assignments && metaOnly.assignments.length > 0).toBe(true);
  });

  it('4. leest INVALID_MOVEMENT met details/message uit 400-response en formatteert fouttekst met code en details', async () => {
    const mockFetch = vi.fn(async () =>
      makeJsonResponse(
        {
          ok: false,
          error: 'INVALID_MOVEMENT',
          message: 'assignments array is required',
          details: ['totalPairs must be >= 2', 'assignments must not be empty'],
        },
        400
      )
    );

    let caught: unknown;
    try {
      await saveOnlineTournamentMovement(
        't-err',
        { type: 'HOWELL', pairCount: 4, hasBye: false, rounds: 3, boardsPerRound: 4 },
        'td-tok',
        { workerUrl: 'https://worker.test', fetchImpl: mockFetch }
      );
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(OnlineTournamentApiError);
    const apiErr = caught as OnlineTournamentApiError;
    expect(apiErr.status).toBe(400);
    expect(apiErr.code).toBe('INVALID_MOVEMENT');
    expect(apiErr.message).toBe('assignments array is required');
    expect(apiErr.details).toContain('totalPairs must be >= 2');

    expect(getOnlineTournamentErrorKey('INVALID_MOVEMENT')).toBe('errorInvalidMovement');
    const formatted = formatOnlineTournamentApiError(apiErr, nlVertalingen.onlineTournaments.errorInvalidMovement);
    expect(formatted).toContain('INVALID_MOVEMENT');
    expect(formatted).toContain('assignments array is required');
    expect(formatted).toContain('totalPairs must be >= 2');
  });

  it('5. leest backend movement met totalPairs/isOdd in fetchOnlineTournamentDetail en houdt NL/EN/FR in pariteit', async () => {
    const mockFetch = vi.fn(async () =>
      makeJsonResponse({
        ok: true,
        role: 'td',
        tournament: {
          id: 't-detail',
          title: 'Drive',
          scoringFormat: 'MP',
          rounds: 3,
          boardsPerRound: 4,
          status: 'CLOSED',
          approvedCount: 4,
        },
        movement: {
          type: 'HOWELL',
          name: 'Howell 4 paren',
          totalPairs: 4,
          isOdd: false,
          rounds: 3,
          boardsPerRound: 4,
          assignments: [{ round: 1, tableId: 'T1', nsPairId: '4', ewPairId: '1', boardGroup: 1 }],
        },
      })
    );

    const detail = await fetchOnlineTournamentDetail('t-detail', {
      workerUrl: 'https://worker.test',
      tdToken: 'td-tok',
      fetchImpl: mockFetch,
    });
    expect(detail.movement?.pairCount).toBe(4);
    expect(detail.movement?.hasBye).toBe(false);
    expect(detail.movement?.name).toBe('Howell 4 paren');
    expect(detail.movement?.assignments).toHaveLength(1);

    const nlKeys = Object.keys(nlVertalingen.onlineTournaments).sort();
    const enKeys = Object.keys(enVertalingen.onlineTournaments ?? {}).sort();
    const frKeys = Object.keys(frVertalingen.onlineTournaments ?? {}).sort();
    expect(enKeys).toEqual(nlKeys);
    expect(frKeys).toEqual(nlKeys);
    expect(nlKeys).toContain('errorInvalidMovement');
  });
});
