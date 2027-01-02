import { createElement } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider } from '../src/i18n';
import {
  callTournamentDirector,
  resolveOnlineTableTdCall,
  undoOnlineTableBid,
  undoOnlineTableCard,
} from '../src/network/onlineTournamentClient';
import {
  applyLiveServerMessage,
  createInitialLiveTableState,
  type LiveTableState,
} from '../src/network/liveTableState';
import { LiveBridgeTable } from '../src/network/LiveBridgeTable';
import type { ServerMessage } from '../src/network/protocol';

function makeTournamentTableState(overrides: Partial<LiveTableState> = {}): LiveTableState {
  const base = createInitialLiveTableState();
  return {
    ...base,
    tableId: 'tour-483-T1',
    managedByTournament: true,
    boardNo: 2,
    phase: 'BIDDING',
    role: 'spec',
    dealer: 'N',
    turn: 'N',
    auction: [],
    trick: [],
    tricksWon: { NS: 0, EW: 0 },
    seats: [
      { seat: 'N', connected: true, name: 'Anna', isRobot: false },
      { seat: 'O', connected: true, name: 'Bram', isRobot: false },
      { seat: 'Z', connected: true, name: 'Clara', isRobot: false },
      { seat: 'W', connected: true, name: 'Daan', isRobot: false },
    ],
    ...overrides,
  };
}

function extractButtonDisabled(html: string, testId: string): boolean {
  const idx = html.indexOf(`data-testid="${testId}"`);
  expect(idx).toBeGreaterThan(-1);
  const start = html.lastIndexOf('<button', idx);
  const end = html.indexOf('>', idx);
  const tag = html.slice(start, end + 1);
  return /\bdisabled(?:=""|="disabled"|(?=\s|>))/i.test(tag);
}

describe('Sessie 483 — Sync TD-arbiter endpoints, protocol en fases met MyBridge-tables', () => {
  it('stuurt speler-TD-oproep naar POST /tables/:tableId/td-call en normaliseert korte T1-id', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      new Response(
        JSON.stringify({
          ok: true,
          tdCall: {
            id: 'call-483',
            reason: 'Verzaking',
            note: 'Klaver 4',
            seat: 'Z',
            board: 2,
            round: 1,
            createdAt: 1700000000000,
            status: 'ACTIVE',
          },
          systemMessage: 'Arbiter opgeroepen door Z (bord 2): Verzaking',
          seq: 12,
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      )
    );

    const created = await callTournamentDirector(
      'tour-483',
      { tableId: 'T1', boardNo: 2, reason: 'Verzaking', note: 'Klaver 4' },
      { participantToken: 'ptk_483' },
      { workerUrl: 'https://worker.example.test', fetchImpl: fetchMock }
    );

    expect(created.flagId).toBe('call-483');
    expect(created.tableId).toBe('tour-483-T1');
    expect(created.status).toBe('OPEN');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe('https://worker.example.test/tables/tour-483-T1/td-call');
    expect(init?.method).toBe('POST');
    expect((init?.headers as Record<string, string>)['X-Participant-Token']).toBe('ptk_483');
  });

  it('stuurt resolve, undo-bid en undo-card naar de juiste /tables/:tableId/td-* endpoints met X-TD-Token', async () => {
    const fetchMock = vi.fn<typeof fetch>(
      async () => new Response(JSON.stringify({ ok: true }), { status: 200 })
    );

    await resolveOnlineTableTdCall(
      'tour-483',
      'T1',
      'tdk_483',
      { flagId: 'call-483', resolution: 'Bod hersteld' },
      { workerUrl: 'https://worker.example.test', fetchImpl: fetchMock }
    );
    await undoOnlineTableBid('tour-483', 'T1', 'tdk_483', {
      workerUrl: 'https://worker.example.test',
      fetchImpl: fetchMock,
    });
    await undoOnlineTableCard('tour-483', 'tour-483-T1', 'tdk_483', {
      workerUrl: 'https://worker.example.test',
      fetchImpl: fetchMock,
    });

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(String(fetchMock.mock.calls[0][0])).toBe(
      'https://worker.example.test/tables/tour-483-T1/td-call/resolve'
    );
    expect((fetchMock.mock.calls[0][1]?.headers as Record<string, string>)['X-TD-Token']).toBe(
      'tdk_483'
    );
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual({
      flagId: 'call-483',
      resolution: 'Bod hersteld',
    });

    expect(String(fetchMock.mock.calls[1][0])).toBe(
      'https://worker.example.test/tables/tour-483-T1/td-undo-bid'
    );
    expect((fetchMock.mock.calls[1][1]?.headers as Record<string, string>)['X-TD-Token']).toBe(
      'tdk_483'
    );

    expect(String(fetchMock.mock.calls[2][0])).toBe(
      'https://worker.example.test/tables/tour-483-T1/td-undo-card'
    );
    expect((fetchMock.mock.calls[2][1]?.headers as Record<string, string>)['X-TD-Token']).toBe(
      'tdk_483'
    );
  });

  it('verwerkt tdCall, tdStatusMessage en td_*-events uit snapshots en events in liveTableState', () => {
    const initial = createInitialLiveTableState('tour-483-T1');
    const snap: ServerMessage = {
      v: 1,
      seq: 5,
      type: 'snapshot',
      boardNo: 2,
      phase: 'BIDDING',
      dealer: 'N',
      declarer: null,
      dummySeat: null,
      turn: 'O',
      auction: [{ seat: 'N', call: '1♣' }],
      trick: [],
      tricksWon: { NS: 0, EW: 0 },
      hand: [],
      tdCall: {
        id: 'call-1',
        reason: 'Misbieding',
        note: 'Verkeerde kaart gepakt',
        seat: 'N',
        board: 2,
        round: 1,
        createdAt: 1700000001000,
        status: 'ACTIVE',
      },
      tdStatusMessage: {
        text: 'Arbiter opgeroepen door N (bord 2): Misbieding',
        ts: 1700000001000,
        type: 'td_call',
      },
    };

    const afterSnap = applyLiveServerMessage(initial, snap);
    expect(afterSnap.tdCall?.id).toBe('call-1');
    expect(afterSnap.tdCall?.status).toBe('ACTIVE');
    expect(afterSnap.tdStatusMessage?.text).toContain('Arbiter opgeroepen');

    const afterUndoBid = applyLiveServerMessage(afterSnap, {
      v: 1,
      seq: 6,
      type: 'event',
      eventType: 'td_undo_bid',
      payload: {
        seat: 'N',
        call: '1♣',
        board: 2,
        round: 1,
        nextTurn: 'N',
        phase: 'BIDDING',
        systemMessage: 'TD heeft laatste bod (N: 1♣) teruggenomen',
      },
    });
    expect(afterUndoBid.tdStatusMessage?.type).toBe('td_undo_bid');
    expect(afterUndoBid.tdStatusMessage?.text).toContain('teruggenomen');

    const afterResolve = applyLiveServerMessage(afterUndoBid, {
      v: 1,
      seq: 7,
      type: 'event',
      eventType: 'td_call_resolved',
      payload: {
        id: 'call-1',
        status: 'RESOLVED',
        resolvedAt: 1700000002000,
        systemMessage: 'Arbiteroproep afgehandeld',
      },
    });
    expect(afterResolve.tdCall).toBeNull();
    expect(afterResolve.tdStatusMessage?.type).toBe('td_resolve');

    const afterCreated = applyLiveServerMessage(afterResolve, {
      v: 1,
      seq: 8,
      type: 'event',
      eventType: 'td_call_created',
      payload: {
        id: 'call-2',
        seat: 'W',
        board: 2,
        round: 1,
        reason: 'Langzaam spel',
        status: 'ACTIVE',
        createdAt: 1700000003000,
        systemMessage: 'Arbiter opgeroepen door W (bord 2): Langzaam spel',
      },
    });
    expect(afterCreated.tdCall?.id).toBe('call-2');
    expect(afterCreated.tdCall?.reason).toBe('Langzaam spel');
  });

  it('staat undo-bid toe bij OPENING_LEAD (0 kaarten) en rondpas, en undo-card bij BOARD_FINISHED met kaarten', () => {
    const openingLeadHtml = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: 'nl' },
        createElement(LiveBridgeTable, {
          initialUrlHash: '#table=tour-483-T1&tournament=tour-483&role=spec',
          initialState: makeTournamentTableState({
            phase: 'OPENING_LEAD',
            auction: [
              { seat: 'N', call: '1♥' },
              { seat: 'O', call: 'P' },
              { seat: 'Z', call: 'P' },
              { seat: 'W', call: 'P' },
            ],
            trick: [],
            tricksWon: { NS: 0, EW: 0 },
          }),
          initialConnectionStatus: 'open',
          tdToken: 'tdk_483',
        })
      )
    );
    expect(extractButtonDisabled(openingLeadHtml, 'live-td-undo-bid-btn')).toBe(false);
    expect(extractButtonDisabled(openingLeadHtml, 'live-td-undo-card-btn')).toBe(true);

    const passedOutHtml = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: 'nl' },
        createElement(LiveBridgeTable, {
          initialUrlHash: '#table=tour-483-T1&tournament=tour-483&role=spec',
          initialState: makeTournamentTableState({
            phase: 'BOARD_FINISHED',
            declarer: null,
            auction: [
              { seat: 'N', call: 'P' },
              { seat: 'O', call: 'P' },
              { seat: 'Z', call: 'P' },
              { seat: 'W', call: 'P' },
            ],
            trick: [],
            tricksWon: { NS: 0, EW: 0 },
          }),
          initialConnectionStatus: 'open',
          tdToken: 'tdk_483',
        })
      )
    );
    expect(extractButtonDisabled(passedOutHtml, 'live-td-undo-bid-btn')).toBe(false);
    expect(extractButtonDisabled(passedOutHtml, 'live-td-undo-card-btn')).toBe(true);

    const finishedWithCardsHtml = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: 'nl' },
        createElement(LiveBridgeTable, {
          initialUrlHash: '#table=tour-483-T1&tournament=tour-483&role=spec',
          initialState: makeTournamentTableState({
            phase: 'BOARD_FINISHED',
            declarer: 'N',
            auction: [
              { seat: 'N', call: '1♥' },
              { seat: 'O', call: 'P' },
              { seat: 'Z', call: 'P' },
              { seat: 'W', call: 'P' },
            ],
            trick: [],
            tricksWon: { NS: 9, EW: 4 },
          }),
          initialConnectionStatus: 'open',
          tdToken: 'tdk_483',
        })
      )
    );
    expect(extractButtonDisabled(finishedWithCardsHtml, 'live-td-undo-bid-btn')).toBe(true);
    expect(extractButtonDisabled(finishedWithCardsHtml, 'live-td-undo-card-btn')).toBe(false);
  });

  it('toont actieve tdCall uit tableState in de banner en schakelt Oproep afhandelen in', () => {
    const html = renderToStaticMarkup(
      createElement(
        I18nProvider,
        { initieleTaal: 'nl' },
        createElement(LiveBridgeTable, {
          initialUrlHash: '#table=tour-483-T1&tournament=tour-483&role=spec',
          initialState: makeTournamentTableState({
            tdCall: {
              id: 'call-live-1',
              reason: 'Verzaking',
              seat: 'O',
              board: 2,
              round: 1,
              createdAt: 1700000005000,
              status: 'ACTIVE',
            },
            tdStatusMessage: {
              text: 'Arbiter opgeroepen door O (bord 2): Verzaking',
              ts: 1700000005000,
              type: 'td_call',
            },
          }),
          initialConnectionStatus: 'open',
          tdToken: 'tdk_483',
        })
      )
    );
    expect(html).toContain('data-testid="live-td-call-banner"');
    expect(html).toContain('Verzaking');
    expect(html).toContain('data-testid="live-td-status-message"');
    expect(extractButtonDisabled(html, 'live-td-resolve-call-btn')).toBe(false);
  });
});
