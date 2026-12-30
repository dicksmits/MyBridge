import { createElement } from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider, stelActieveTaalIn } from '../src/i18n';
import { nlVertalingen } from '../src/i18n/locales/nl';
import { enVertalingen } from '../src/i18n/locales/en';
import { frVertalingen } from '../src/i18n/locales/fr';
import {
  postBoardResult,
  type OnlineBoardResultRecord,
  type OnlineTournamentDetail,
} from '../src/network/onlineTournamentClient';
import {
  buildTournamentBoardResultSubmission,
  LiveBridgeTable,
} from '../src/network/LiveBridgeTable';
import { createInitialLiveTableState } from '../src/network/liveTableState';
import {
  computeExpectedTournamentBoards,
  mapBoardResultToMatchup,
} from '../src/components/LiveBoardResultsOverview';
import { TdOnlineTournamentPanel } from '../src/components/TdOnlineTournamentPanel';

function makeJsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('Sessie 468 — board-results UI aansluiten (LiveBridgeTable & TdOnlineTournamentPanel)', () => {
  beforeEach(() => {
    stelActieveTaalIn('nl');
  });

  afterEach(() => {
    stelActieveTaalIn('nl');
    vi.restoreAllMocks();
  });

  it('1. postBoardResult stuurt optioneel doubled ("X" | "XX") alleen mee wanneer aanwezig', async () => {
    const bodies: Array<Record<string, unknown>> = [];
    const mockFetch = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      const parsed = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
      bodies.push(parsed);
      return makeJsonResponse({ ok: true, deduplicated: false, boardResult: parsed });
    });

    await postBoardResult(
      't-468',
      {
        tableId: 'T1',
        round: 1,
        boardNo: 1,
        contract: '4H',
        declarer: 'Z',
        doubled: 'X',
        tricksWon: { NS: 10, EW: 3 },
        vulnerable: 'NS',
        scoreNS: 790,
        source: 'tricks',
      },
      { 'X-Participant-Token': 'pt-1' },
      { workerUrl: 'https://worker.test', fetchImpl: mockFetch }
    );

    await postBoardResult(
      't-468',
      {
        tableId: 'T1',
        round: 1,
        boardNo: 2,
        contract: '3NT',
        declarer: 'N',
        tricksWon: { NS: 9, EW: 4 },
        vulnerable: 'none',
        scoreNS: 400,
        source: 'claim',
      },
      { 'X-TD-Token': 'td-1' },
      { workerUrl: 'https://worker.test', fetchImpl: mockFetch }
    );

    expect(bodies[0].doubled).toBe('X');
    expect('doubled' in bodies[1]).toBe(false);
  });

  it('2. buildTournamentBoardResultSubmission kiest X-Participant-Token boven X-TD-Token en bouwt exact Idempotency-Key', () => {
    const state = createInitialLiveTableState('T2');
    state.phase = 'BOARD_FINISHED';
    state.boardNo = 5;
    state.vulnerable = 'EW';
    state.tricksWon = { NS: 8, EW: 5 };
    state.lastBoardResult = {
      boardNo: 5,
      contract: '2S',
      declarer: 'O',
      doubled: 'XX',
      tricksWon: { NS: 8, EW: 5 },
      vulnerable: 'EW',
      scoreNS: 200,
      source: 'claim',
    };

    const withParticipant = buildTournamentBoardResultSubmission({
      tournamentId: 'tour-468',
      tableId: 'T2',
      round: 2,
      tableState: state,
      participantToken: 'pt-468',
      tdToken: 'td-468',
    });

    expect(withParticipant).not.toBeNull();
    expect(withParticipant?.auth).toEqual({ 'X-Participant-Token': 'pt-468' });
    expect(withParticipant?.payload).toEqual({
      tableId: 'T2',
      round: 2,
      boardNo: 5,
      contract: '2S',
      declarer: 'O',
      doubled: 'XX',
      tricksWon: { NS: 8, EW: 5 },
      vulnerable: 'EW',
      scoreNS: 200,
      source: 'claim',
      idempotencyKey: 'T2:2:5',
    });

    const withTdFallback = buildTournamentBoardResultSubmission({
      tournamentId: 'tour-468',
      tableId: 'T2',
      round: 2,
      tableState: state,
      tdToken: 'td-468',
    });
    expect(withTdFallback?.auth).toEqual({ 'X-TD-Token': 'td-468' });

    const withoutAuth = buildTournamentBoardResultSubmission({
      tournamentId: 'tour-468',
      tableId: 'T2',
      round: 2,
      tableState: state,
    });
    expect(withoutAuth).toBeNull();

    const invalidTricks = { ...state, tricksWon: { NS: 4, EW: 4 }, lastBoardResult: { ...state.lastBoardResult, tricksWon: { NS: 4, EW: 4 } } };
    expect(
      buildTournamentBoardResultSubmission({
        tournamentId: 'tour-468',
        tableId: 'T2',
        round: 2,
        tableState: invalidTricks,
        participantToken: 'pt-468',
      })
    ).toBeNull();
  });

  it('3. LiveBridgeTable toont subtiele melding met retry-knop zonder de tafel te blokkeren bij fout op board-result sync', () => {
    const state = createInitialLiveTableState('T1');
    state.phase = 'BOARD_FINISHED';
    state.boardNo = 1;
    state.vulnerable = 'none';
    state.tricksWon = { NS: 9, EW: 4 };
    state.lastBoardResult = {
      boardNo: 1,
      contract: '3NT',
      declarer: 'N',
      tricksWon: { NS: 9, EW: 4 },
      vulnerable: 'none',
      scoreNS: 400,
      source: 'tricks',
    };

    const html = renderToStaticMarkup(
      createElement(
        I18nProvider,
        null,
        createElement(LiveBridgeTable, {
          initialUrlSearch: '',
          initialUrlHash: '#tournament=tour-468&table=T1&token=seat-tok',
          initialState: state,
          initialConnectionStatus: 'open',
          initialBoardResultSyncState: 'error',
          initialBoardResultSyncError: 'Network error',
        })
      )
    );

    expect(html).toContain('data-testid="live-board-finished"');
    expect(html).toContain('data-testid="live-board-result-sync"');
    expect(html).toContain('data-testid="live-board-result-retry-btn"');
    expect(html).toContain('Opnieuw proberen');
  });

  it('4. computeExpectedTournamentBoards & mapBoardResultToMatchup koppelen uitslagen aan movement.assignments en pairSeating', () => {
    const detail: OnlineTournamentDetail = {
      id: 'tour-468',
      title: 'Clubavond 468',
      format: 'MP',
      rounds: 2,
      boardsPerRound: 2,
      admissionMode: 'open',
      requiresJoinCode: false,
      status: 'RUNNING',
      approvedCount: 4,
      role: 'td',
      registrations: [
        { id: 'r-1', pairId: 'p-1', playerName: 'Anna', partnerName: 'Ben', status: 'APPROVED' },
        { id: 'r-2', pairId: 'p-2', playerName: 'Clara', partnerName: 'Daan', status: 'APPROVED' },
        { id: 'r-3', pairId: 'p-3', playerName: 'Eva', partnerName: 'Finn', status: 'APPROVED' },
        { id: 'r-4', pairId: 'p-4', playerName: 'Gert', partnerName: 'Hanna', status: 'APPROVED' },
      ],
      movement: {
        type: 'HOWELL',
        pairCount: 4,
        hasBye: false,
        rounds: 2,
        boardsPerRound: 2,
        assignments: [
          { round: 1, tableId: 'T1', nsPairId: '1', ewPairId: '2', boardGroup: 1 },
          { round: 1, tableId: 'T2', nsPairId: '3', ewPairId: '4', boardGroup: 1 },
          { round: 2, tableId: 'T1', nsPairId: '1', ewPairId: '3', boardGroup: 2 },
          { round: 2, tableId: 'T2', nsPairId: '2', ewPairId: '4', boardGroup: 2 },
        ],
      },
      seating: [
        { pairNo: 1, pairId: 'p-1' },
        { pairNo: 2, pairId: 'p-2' },
        { pairNo: 3, pairId: 'p-3' },
        { pairNo: 4, pairId: 'p-4' },
      ],
    };

    expect(computeExpectedTournamentBoards(detail)).toBe(8);

    const record: OnlineBoardResultRecord = {
      tableId: 'T1',
      round: 1,
      boardNo: 2,
      contract: '4H',
      declarer: 'Z',
      doubled: 'X',
      tricksWon: { NS: 10, EW: 3 },
      vulnerable: 'NS',
      scoreNS: 790,
      source: 'tricks',
    };

    const matchup = mapBoardResultToMatchup(
      record,
      detail.movement?.assignments,
      detail.seating,
      detail.registrations
    );
    expect(matchup.nsPairNumber).toBe(1);
    expect(matchup.ewPairNumber).toBe(2);
    expect(matchup.nsLabel).toContain('Anna & Ben');
    expect(matchup.ewLabel).toContain('Clara & Daan');

    const step6Html = renderToStaticMarkup(
      createElement(
        I18nProvider,
        null,
        createElement(TdOnlineTournamentPanel, {
          workerUrl: 'https://worker.test',
          tournamentId: 'tour-468',
          tdToken: 'td-tok',
          initialDetail: detail,
          initialStep: 6,
          initialBoardResults: [record],
        })
      )
    );

    expect(step6Html).toContain('data-testid="td-live-board-results"');
    expect(step6Html).toContain('1 / 8');
    expect(step6Html).toContain('Anna &amp; Ben');
    expect(step6Html).toContain('Clara &amp; Daan');
    expect(step6Html).toContain('4H X');
    expect(step6Html).toContain('790');
  });

  it('5. houdt NL/EN/FR sleutels voor borduitslagen-sync & live borduitslagen in pariteit', () => {
    const liveKeys = [
      'bordResultaatBezig',
      'bordResultaatOpgeslagen',
      'bordResultaatFoutMelding',
      'bordResultaatOpnieuwKnop',
    ] as const;

    for (const k of liveKeys) {
      expect(nlVertalingen.liveTable[k]).toBeTruthy();
      expect(enVertalingen.liveTable?.[k]).toBeTruthy();
      expect(frVertalingen.liveTable?.[k]).toBeTruthy();
    }

    const tdKeys = [
      'liveBorduitslagenTitel',
      'liveBorduitslagenVernieuwenKnop',
      'liveBorduitslagenTeller',
      'liveBorduitslagenCompleetMelding',
      'liveBorduitslagenOnvolledigMelding',
      'liveBorduitslagenLeegMelding',
      'liveBorduitslagenKolRonde',
      'liveBorduitslagenKolTafel',
      'liveBorduitslagenKolSpel',
      'liveBorduitslagenKolParen',
      'liveBorduitslagenKolContract',
      'liveBorduitslagenKolLeider',
      'liveBorduitslagenKolSlagen',
      'liveBorduitslagenKolScoreNz',
    ] as const;

    for (const k of tdKeys) {
      expect(nlVertalingen.onlineTournaments[k]).toBeTruthy();
      expect(enVertalingen.onlineTournaments?.[k]).toBeTruthy();
      expect(frVertalingen.onlineTournaments?.[k]).toBeTruthy();
    }
  });
});
