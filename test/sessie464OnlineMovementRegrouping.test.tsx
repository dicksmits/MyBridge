import { createElement } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import {
  generateOnlineMovementAssignmentsWithStatus,
  regroupOnlineMovementAssignmentsForOnline,
  saveOnlineTournamentMovement,
  type OnlineMovementAssignment,
  type OnlineTournamentDetail,
} from '../src/network/onlineTournamentClient';
import { TdOnlineTournamentPanel } from '../src/components/TdOnlineTournamentPanel';

function makeJsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('Sessie 464 — Conflict-vrije spelgroep-herberekening in online 7-stappen flowchart', () => {
  it('1. groepeert een conflict-vrij schema per spelgroep zodat alle tafels in elke ronde dezelfde spelgroep spelen', () => {
    const raw: OnlineMovementAssignment[] = [
      { round: 1, tableId: 'T1', nsPairId: '1', ewPairId: '4', boardGroup: 1 },
      { round: 1, tableId: 'T2', nsPairId: '2', ewPairId: '5', boardGroup: 2 },
      { round: 1, tableId: 'T3', nsPairId: '3', ewPairId: 'BYE', boardGroup: 3 },
      { round: 2, tableId: 'T1', nsPairId: '1', ewPairId: 'BYE', boardGroup: 2 },
      { round: 2, tableId: 'T2', nsPairId: '2', ewPairId: '4', boardGroup: 3 },
      { round: 2, tableId: 'T3', nsPairId: '3', ewPairId: '5', boardGroup: 1 },
      { round: 3, tableId: 'T1', nsPairId: '1', ewPairId: '5', boardGroup: 3 },
      { round: 3, tableId: 'T2', nsPairId: '2', ewPairId: 'BYE', boardGroup: 1 },
      { round: 3, tableId: 'T3', nsPairId: '3', ewPairId: '4', boardGroup: 2 },
    ];

    const res = regroupOnlineMovementAssignmentsForOnline(raw, {
      type: 'MITCHELL',
      pairCount: 5,
      rounds: 3,
    });

    expect(res.groupedByBoardGroup).toBe(true);
    expect(res.conflictReason).toBeUndefined();
    expect(res.assignments).toHaveLength(9);

    for (const roundNo of [1, 2, 3]) {
      const roundRows = res.assignments.filter((a) => a.round === roundNo);
      expect(roundRows).toHaveLength(3);
      const uniqueGroups = new Set(roundRows.map((a) => String(a.boardGroup)));
      expect(uniqueGroups.size).toBe(1);
      expect(uniqueGroups.has(String(roundNo))).toBe(true);
    }

    // Odd Mitchell 5 paren (3 tafels, 3 ronden) via generateOnlineMovementAssignmentsWithStatus
    const oddMitchell = generateOnlineMovementAssignmentsWithStatus({
      type: 'MITCHELL',
      pairCount: 5,
      rounds: 3,
      boardsPerRound: 4,
    });
    expect(oddMitchell.groupedByBoardGroup).toBe(true);
    for (const roundNo of [1, 2, 3]) {
      const roundRows = oddMitchell.assignments.filter((a) => a.round === roundNo);
      const uniqueGroups = new Set(roundRows.map((a) => String(a.boardGroup)));
      expect(uniqueGroups.size).toBe(1);
    }
  });

  it('2. behoudt originele volgorde en meldt conflictReason bij botsingen of letter-spelgroepen met te weinig rondes', () => {
    // Conflict: paar 1 speelt tweemaal in spelgroep A
    const conflicting: OnlineMovementAssignment[] = [
      { round: 1, tableId: 'T1', nsPairId: '1', ewPairId: '2', boardGroup: 'A' },
      { round: 1, tableId: 'T2', nsPairId: '3', ewPairId: '4', boardGroup: 'B' },
      { round: 2, tableId: 'T1', nsPairId: '1', ewPairId: '3', boardGroup: 'A' },
      { round: 2, tableId: 'T2', nsPairId: '2', ewPairId: '4', boardGroup: 'B' },
    ];
    const conflictRes = regroupOnlineMovementAssignmentsForOnline(conflicting, {
      type: 'CUSTOM_JSON',
      pairCount: 4,
      rounds: 2,
    });
    expect(conflictRes.groupedByBoardGroup).toBe(false);
    expect(typeof conflictRes.conflictReason).toBe('string');
    expect(conflictRes.assignments).toEqual(conflicting);

    // Multiplex met te weinig rondes (3 rondes gekozen terwijl er meer spelgroepen zijn): rondenaantal mag niet stilzwijgend veranderen
    const partialRes = regroupOnlineMovementAssignmentsForOnline(
      [
        { round: 1, tableId: 'T1', nsPairId: '1', ewPairId: '2', boardGroup: 'A' },
        { round: 1, tableId: 'T2', nsPairId: '3', ewPairId: '4', boardGroup: 'B' },
        { round: 2, tableId: 'T1', nsPairId: '5', ewPairId: '6', boardGroup: 'C' },
        { round: 2, tableId: 'T2', nsPairId: '7', ewPairId: '8', boardGroup: 'D' },
      ],
      { type: 'MULTIPLEX', pairCount: 8, rounds: 2 }
    );
    expect(partialRes.groupedByBoardGroup).toBe(false);
    expect(typeof partialRes.conflictReason).toBe('string');
    expect(new Set(partialRes.assignments.map((a) => a.round)).size).toBe(2);
  });

  it('3. behandelt meerdere BYE-slots binnen dezelfde spelgroep niet als een dubbel-paarconflict', () => {
    const doubleByeSameGroup: OnlineMovementAssignment[] = [
      { round: 1, tableId: 'T1', nsPairId: '1', ewPairId: 'BYE', boardGroup: 'A' },
      { round: 1, tableId: 'T2', nsPairId: '2', ewPairId: '3', boardGroup: 'B' },
      { round: 2, tableId: 'T1', nsPairId: '4', ewPairId: 'BYE', boardGroup: 'A' },
      { round: 2, tableId: 'T2', nsPairId: '5', ewPairId: '6', boardGroup: 'B' },
    ];
    const res = regroupOnlineMovementAssignmentsForOnline(doubleByeSameGroup, {
      type: 'CUSTOM_JSON',
      pairCount: 6,
      rounds: 2,
    });
    expect(res.groupedByBoardGroup).toBe(true);
    expect(res.assignments.filter((a) => a.round === 1).every((a) => a.boardGroup === 'A')).toBe(
      true
    );
    expect(res.assignments.filter((a) => a.round === 2).every((a) => a.boardGroup === 'B')).toBe(
      true
    );
  });

  it('4. lekt geen interne groeperingsvelden in PUT /tournaments/:id/movement', async () => {
    let sentBody: Record<string, unknown> = {};
    const mockFetch = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      sentBody = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
      return makeJsonResponse({
        ok: true,
        movement: {
          type: 'MITCHELL',
          name: 'Mitchell 5 (3x4)',
          totalPairs: 5,
          isOdd: true,
          rounds: 3,
          boardsPerRound: 4,
          assignments: sentBody.assignments,
        },
      });
    });

    await saveOnlineTournamentMovement(
      'tour-464',
      {
        type: 'MITCHELL',
        name: 'Mitchell 5 (3x4)',
        pairCount: 5,
        hasBye: true,
        rounds: 3,
        boardsPerRound: 4,
      },
      'td-tok',
      { workerUrl: 'https://worker.test', fetchImpl: mockFetch }
    );

    expect(Object.keys(sentBody).sort()).toEqual([
      'assignments',
      'boardsPerRound',
      'isOdd',
      'name',
      'rounds',
      'totalPairs',
      'type',
    ]);
    const rows = sentBody.assignments as OnlineMovementAssignment[];
    // Alle tafels in ronde 1 spelen dezelfde spelgroep na herberekening
    expect(new Set(rows.filter((r) => r.round === 1).map((r) => String(r.boardGroup))).size).toBe(
      1
    );
  });

  it('5. toont in Stap 2 de gelokaliseerde statusmelding (NL/EN/FR) voor gesorteerd of conflicterend schema', () => {
    const baseDetail: OnlineTournamentDetail = {
      id: 't-464',
      title: 'Spelgroep drive',
      format: 'MP',
      rounds: 3,
      boardsPerRound: 4,
      admissionMode: 'open',
      requiresJoinCode: false,
      status: 'CLOSED',
      approvedCount: 5,
      role: 'td',
      registrations: [],
    };

    const sortedDetail: OnlineTournamentDetail = {
      ...baseDetail,
      movement: { type: 'MITCHELL', pairCount: 5, hasBye: true, rounds: 3, boardsPerRound: 4 },
    };

    const nlSortedHtml = renderToStaticMarkup(
      createElement(I18nProvider, {
        initieleTaal: 'nl',
        children: createElement(TdOnlineTournamentPanel, {
          workerUrl: 'https://worker.test',
          tournamentId: 't-464',
          tdToken: 'tok',
          initialDetail: sortedDetail,
          initialStep: 2,
        }),
      })
    );
    expect(nlSortedHtml).toContain('data-testid="td-movement-group-status"');
    expect(nlSortedHtml).toContain(nlVertalingen.tdDashboard.onlineSchemaGesorteerdMelding);

    const enSortedHtml = renderToStaticMarkup(
      createElement(I18nProvider, {
        initieleTaal: 'en',
        children: createElement(TdOnlineTournamentPanel, {
          workerUrl: 'https://worker.test',
          tournamentId: 't-464',
          tdToken: 'tok',
          initialDetail: sortedDetail,
          initialStep: 2,
        }),
      })
    );
    expect(enSortedHtml).toContain(enVertalingen.tdDashboard?.onlineSchemaGesorteerdMelding ?? '');

    const frSortedHtml = renderToStaticMarkup(
      createElement(I18nProvider, {
        initieleTaal: 'fr',
        children: createElement(TdOnlineTournamentPanel, {
          workerUrl: 'https://worker.test',
          tournamentId: 't-464',
          tdToken: 'tok',
          initialDetail: sortedDetail,
          initialStep: 2,
        }),
      })
    );
    expect(frSortedHtml).toContain(frVertalingen.tdDashboard?.onlineSchemaGesorteerdMelding ?? '');

    // Conflict-melding (bijv. Howell 6 paren / 5 rondes kan niet alle tafels op 1 spelgroep zetten)
    const conflictDetail: OnlineTournamentDetail = {
      ...baseDetail,
      rounds: 5,
      approvedCount: 6,
      movement: { type: 'HOWELL', pairCount: 6, hasBye: false, rounds: 5, boardsPerRound: 4 },
    };
    const conflictHtml = renderToStaticMarkup(
      createElement(I18nProvider, {
        initieleTaal: 'nl',
        children: createElement(TdOnlineTournamentPanel, {
          workerUrl: 'https://worker.test',
          tournamentId: 't-464',
          tdToken: 'tok',
          initialDetail: conflictDetail,
          initialStep: 2,
        }),
      })
    );
    expect(conflictHtml).toContain('data-testid="td-movement-group-status"');
    expect(conflictHtml).toContain(nlVertalingen.tdDashboard.onlineSchemaConflictMelding);
  });
});
